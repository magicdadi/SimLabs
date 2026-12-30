import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,readdirSync,mkdirSync,existsSync,writeFileSync } from 'node:fs';
import { join,resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { SimulationService } from '../src/core/service.mjs';
import { normalizeResult } from '../src/core/results.mjs';
import { validateEquipment } from '../src/core/gear.mjs';
import { validateEngine } from '../src/updater/manager.mjs';
import {itemVariant} from '../src/core/item-options.mjs';
import{dropSelectionKey,selectDrops,dropSources}from'../src/core/drop-selection.mjs';
import {createTestScratch} from './test-scratch.mjs';
import {PreviewWorker} from '../src/main/preview.mjs';

const resourcesDir=resolve('resources'),manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json')));
const engine={...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)};
const profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8');
const scratch=createTestScratch('integration'),dataDir=scratch.path;
const settings={threads:1,maxJobs:1,batchSize:1,timeoutMinutes:2};
const service=new SimulationService({dataDir,resourcesDir,getEngine:()=>engine,getSettings:()=>settings,onChange:()=>{}});

test('Droptimizer can compare custom items after excluding a complete valid source',async()=>{
 const dropConfig={category:'raid',instance:'The Tidebound Grotto',difficulty:'Mythic'};
 const request={type:'droptimizer',profile,options,dropConfig,engineCommit:engine.commit};
 dropConfig.excludedIds=service.dropCandidates(request).map(dropSelectionKey);
 assert.deepEqual(service.dropCandidates(request),[]);
 assert.throws(()=>service.prepareRequest(request),/No loot applicable/);
 request.drops=[{id:249619,slot:'back',source:'Custom item list',line:'back=,id=249619,ilevel=292'}];
 const worker=new PreviewWorker(resourcesDir);
 try{
  const preview=await worker.preview(request,join(resourcesDir,'data/loot.json'));
  assert.equal(preview.count,1);
  const job=await run('droptimizer',request);
  assert.equal(job.result.comparisons.length,1);
  assert.equal(job.result.comparisons[0].source,'Custom item list');
  assert.equal(job.result.comparisons[0].id,249619);
 }finally{await worker.close();}
});

test('Native PvP candidates compare vendor and crafted equipment at their PvE levels',async()=>{
 const cases=[
  [{category:'pvp-1'},270602,292,344,/bonus_id=12833/,2],
  [{category:'pvp-2',itemLevel:'max'},270347,295,331,/bonus_id=12830/,1],
  [{category:'pvp-3'},270468,263,331,/bonus_id=13650/,1],
  [{category:'pvp-0',recipeTier:'combatant',craftStats:'36/49'},237901,243,318,/13763\/12497/,1],
  [{category:'pvp-0',recipeTier:'aspirant'},237901,263,331,/13765\/12497/,1],
  [{category:'pvp-0',recipeTier:'gladiator'},237901,292,344,/13766\/12497/,1]
 ];
 const worker=new PreviewWorker(resourcesDir);
 try{
  for(const [config,id,level,scaling,bonus,count] of cases){
   const request={type:'droptimizer',profile,options,dropConfig:config,engineCommit:engine.commit};
   const pool=service.dropCandidates(request);
   const candidate=pool.find(row=>row.id===id);
   assert.equal(candidate.pvpLevel,scaling);
   assert.match(candidate.line,bonus);
   request.dropConfig={...config,excludedIds:pool.filter(row=>row.id!==id).map(dropSelectionKey)};
   assert.equal((await worker.preview(request,join(resourcesDir,'data/loot.json'))).count,count);
   const job=await run('droptimizer',request);
   assert.equal(job.result.comparisons.length,count);
   for(const row of job.result.comparisons){
    assert.equal(row.id,id);
    assert.match(row.overrides,bonus);
    const details=await service.inspectGear(profile,row.overrides);
    assert.equal(details.gear[row.slot].ilevel,level);
   }
  }
 }finally{await worker.close();}
});

test('Workshop Droptimizer selections match native Catalyst and profession candidates',async()=>{
 const workshopProfile=profile.replace(/^chest=.*$/m,'chest=,id=268222,ilevel=331,bonus_id=12853');
 const cases=[
  [{category:'catalyst'},271459,331,/redirected_base_stats=268222/],
  [{category:'epic',recipeTier:'myth',craftStats:'36/49'},237834,331,/crafted_stats=36\/49/],
  [{category:'rare',recipeTier:'adventurer'},237921,279,/bonus_id=13849\/12497/],
  [{category:'rare',recipeTier:'veteran'},237921,292,/bonus_id=13850\/12497/]
 ];
 const worker=new PreviewWorker(resourcesDir);
 try{
  for(const [config,id,level,directive] of cases){
   const request={type:'droptimizer',profile:workshopProfile,options,dropConfig:config,engineCommit:engine.commit};
   const pool=service.dropCandidates(request);
   const selected=pool.find(row=>row.id===id);
   assert.ok(selected,`Missing ${config.category} item ${id}`);
   assert.match(selected.line,directive);
   request.dropConfig={...config,excludedIds:pool.filter(row=>row!==selected).map(dropSelectionKey)};
   const preview=await worker.preview(request,join(resourcesDir,'data/loot.json'));
   assert.equal(preview.count,1);
   const job=await run('droptimizer',request);
   assert.equal(job.result.comparisons.length,1);
   const [result]=job.result.comparisons;
   assert.equal(result.id,id);
   assert.match(result.overrides,directive);
   const inspected=await service.inspectGear(workshopProfile,result.overrides);
   assert.equal(inspected.gear[result.slot].ilevel,level);
  }
 }finally{await worker.close();}
});

test('Native Droptimizer resolves Lair, keystone, Delve and Prey reward variants',async()=>{
 const dataset=JSON.parse(readFileSync(join(resourcesDir,'data/loot.json')));
 const season=JSON.parse(readFileSync(join(resourcesDir,'data/season.json')));
 const cases=[
  [{category:'raid',instance:'The Tidebound Grotto',difficulty:'LFR'},268226,279],
  [{category:'mythic',instance:'Ruby Life Pools',reward:'vault',keystone:14},193763,318],
  [{category:'delves',delveChannel:'coffer',delveTier:4},249619,276],
  [{category:'delves',delveChannel:'trove',delveTier:11},249619,305],
  [{category:'prey',reward:'preyBonus'},275491,305],
  [{category:'prey',reward:'venomforged',difficulty:'Heroic'},275530,328]
 ];
 for(const [config,id,level] of cases){
  const pool=selectDrops(config,dataset,season);
  const dropConfig={...config,excludedIds:pool.filter(row=>row.id!==id).map(dropSelectionKey)};
  const job=await run('droptimizer',{dropConfig});
  assert.equal(job.result.comparisons.length,1);
  const [row]=job.result.comparisons;
  assert.equal(row.id,id);
  const inspected=await service.inspectGear(profile,row.overrides);
  assert.equal(inspected.gear[row.slot].ilevel,level);
 }
});
const options={iterations:60,targetError:0,fightLength:30,varyCombatLength:0,threads:1,seed:76543};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function finish(job){const start=Date.now();while(Date.now()-start<120000){const current=service.getJob(job.id);if(['completed','failed','cancelled'].includes(current.status))return current;await sleep(25);}throw Error('Test simulation timed out');}
async function run(type,extra={}){const job=await finish(await service.submit({type,profile,options,...extra}));assert.equal(job.status,'completed',job.error);assert.ok(job.result.dps>0);return job;}
async function direct(job){const invocation=JSON.parse(readFileSync(join(job.batches[0].directory,'invocation.json')));const directory=join(dataDir,`direct-${job.id}`);mkdirSync(directory,{recursive:true});const args=invocation.args.map(arg=>arg.startsWith('json2=')?`json2=${join(directory,'result.json')}`:arg.startsWith('html=')?`html=${join(directory,'report.html')}`:arg.startsWith('output=')?`output=${join(directory,'native.txt')}`:arg);await new Promise((res,rej)=>{const child=spawn(engine.path,args,{cwd:directory,windowsHide:true,stdio:['ignore','ignore','pipe']});let error='';child.stderr.on('data',d=>error+=d);child.on('error',rej);child.on('close',code=>code===0?res():rej(Error(error)));});return normalizeResult(JSON.parse(readFileSync(join(directory,'result.json'))));}

test('Bundled engine validates its identity, patch, and real DPS',async()=>{const result=await validateEngine(engine.path,{resourcesDir,validationDir:join(dataDir,'health'),expectedCommit:manifest.commit,expectedPatch:manifest.patch});assert.ok(result.dps>0);assert.equal(result.version,manifest.version);});
test('Quick Sim matches direct CLI execution with identical input, seed and settings',async()=>{const job=await run('quick');const cli=await direct(job);assert.equal(job.result.dps,cli.dps);assert.equal(job.result.error,cli.error);assert.ok(job.result.abilities.length>0);assert.ok(existsSync(job.artifacts.html));});
test('Target dummy and multiple targets are real engine settings',async()=>{const dummy=await run('quick',{options:{...options,fightStyle:'Dummy',numEnemies:3}});const json=JSON.parse(service.artifact(dummy.id,'json'));assert.equal(json.sim.targets.length,3);assert.ok(service.artifact(dummy.id,'input').includes('enemy_fixed_health_percentage=100'));assert.equal(dummy.result.dps,(await direct(dummy)).dps);});
test('Advanced custom APL remains verbatim and generates a native report',async()=>{const custom=profile.replace(/^actions(?:\.[\w]+)?\+?=.*\r?\n/gm,'')+'\nactions=auto_attack\nactions+=/bloodthirst\niterations=80\nmax_time=20\nseed=3321\n';const job=await run('advanced',{profile:custom});assert.equal(service.artifact(job.id,'input'),custom);assert.equal(job.result.dps,(await direct(job)).dps);assert.ok(existsSync(job.artifacts.html));});
test('Top Gear compares two legal gear alternatives with native profile sets and batches',async()=>{const p=profile+'\n### Gear from Bags\n# Voodoo Band (320)\n# finger1=,id=249621,ilevel=320\n# Spiritseal Ring (331)\n# finger1=,id=249622,ilevel=331\n';const c=service.parseProfile(p);const selection={finger1:c.items.filter(i=>i.slot==='finger1').map(i=>i.key)};const preview=await service.preview({type:'topgear',profile:p,options,selection});assert.equal(preview.count,2);const job=await run('topgear',{profile:p,selection});assert.equal(job.result.comparisons.length,2);assert.equal(job.batches.length,2);for(const row of job.result.comparisons)assert.ok(row.dps>0&&row.overrides.includes('finger1='));});
test('Top Gear uses the final equipped directive just as the native engine does',async()=>{
 const revised=profile+'\nfinger1=,id=249622,ilevel=331\n';
 const character=service.parseProfile(revised);
 assert.deepEqual(character.items.filter(item=>item.section==='Equipped'&&item.slot==='finger1').map(item=>item.id),[249622]);
 const preview=await service.preview({type:'topgear',profile:revised,options});
 assert.equal(preview.count,0);
 const native=await run('quick',{profile:revised});
 assert.match(native.result.equipment.finger1.encoded_item,/id=249622(?:,|$)/);
 assert.equal(service.artifact(native.id,'original'),revised);
});
test('Two-stage Top Gear uses the preview budget in native screening and preserves final results',async()=>{
 const request={type:'topgear',profile,options,consumableChoices:{food:['arcano_cutlets','harandar_celebration'],potion:['lights_potential_2','liquid_luster_2']},strategy:{screen:true,screenIterations:30.9,finalists:1}};
 const preview=await service.preview(request);
 const phases=new Set(),onChange=service.onChange;
 service.onChange=()=>{for(const job of service.listJobs())if(job.status==='running')phases.add(job.progress.phase);};
 try{
  const job=await run('topgear',request);
  assert.ok(phases.has('Pass 1 of 2 · Screening')&&phases.has('Pass 2 of 2 · Final precision'));
  assert.equal(job.screening.evaluated,preview.count);
  assert.ok(job.screening.retained>=preview.execution.minimumFinalists);
  assert.equal(job.result.comparisonCount,job.screening.retained);
  assert.ok(job.result.comparisons.every(r=>r.stage==='final'));
  for(const batch of job.batches){
   const native=JSON.parse(readFileSync(join(batch.directory,'result.json'),'utf8')).sim;
   const expected=batch.stage==='screen'?preview.execution.screenIterations:options.iterations;
   assert.equal(native.options.iterations,expected);
   assert.equal(native.options.target_error,0);
   assert.ok(native.profilesets.results.every(row=>row.iterations===expected));
  }
 }finally{service.onChange=onChange;}
});
test('Droptimizer produces actual replacement DPS and preserves enchant policy',async()=>{const job=await run('droptimizer',{drops:[{id:249621,name:'Voodoo Band',slot:'finger1',line:'finger1=,id=249621,ilevel=331',source:'Pinned delve pool'}]});assert.ok(job.result.comparisons.length>=1);assert.ok(job.result.comparisons.every(r=>Number.isFinite(r.delta)&&r.overrides.includes('enchant_id=')));});
test('Stat weights run native scale factor calculations',async()=>{const job=await run('statweights');assert.ok(job.result.scaleFactors.length>=4);assert.ok(job.result.scaleFactors.some(s=>s.value!==null));});
test('Invalid profiles and invalid APL produce real engine errors',async()=>{await assert.rejects(service.submit({type:'quick',profile:'broken',options}),/No player/);const job=await finish(await service.submit({type:'advanced',profile:profile+'\nactions=not_a_real_ability\niterations=20\n',options}));assert.equal(job.status,'failed');assert.match(job.error,/not_a_real_ability|initialize|action|spell/i);});
test('Cancellation terminates a long simulation and the queue stays usable',async()=>{const job=await service.submit({type:'quick',profile,options:{...options,iterations:10000000,fightLength:600}});while(service.getJob(job.id).status==='queued'||service.getJob(job.id).status==='preparing')await sleep(10);await service.cancel(job.id);const result=await finish(job);assert.equal(result.status,'cancelled');assert.equal(service.processes.size,0);await run('quick');});
test('Cancelling Top Gear preparation releases the request even before any legal setup is generated',async()=>{
 const equippedHead=service.parseProfile(profile).items.find(item=>item.slot==='head');
 const alternatives=Array.from({length:1200},(_,i)=>`# head=,id=${equippedHead.id},ilevel=${i+200}`);
 const expanded=profile+'\n### Gear from Bags\n'+alternatives.join('\n');
 const head=service.parseProfile(expanded).items.filter(item=>item.slot==='head').map(item=>item.key);
 const before=readdirSync(join(dataDir,'jobs')).sort();
 const preparationId='sparse-topgear-test';
 const pending=service.submit({type:'topgear',profile:expanded,options,selection:{head},minimumSetBonuses:{999999:2}},{preparationId});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(service.cancelPreparation(preparationId),true);
 assert.equal(await pending,null);
 assert.equal(service.cancelPreparation(preparationId),false);
 assert.deepEqual(readdirSync(join(dataDir,'jobs')).sort(),before);
 const retry=await run('quick');
 assert.equal(retry.status,'completed');
});
test('Gear rules reject duplicate unique items and non-Fury two-handed offhands',()=>{const c=service.parseProfile(profile);const two=c.items.find(i=>i.slot==='off_hand');assert.equal(two.invType,17);const base={main_hand:{...two,key:'a',line:`main_hand=,id=${two.id}`,section:'Equipped'},off_hand:{...two,key:'b',line:`off_hand=,id=${two.id}`,section:'Equipped'}};assert.equal(validateEquipment(base,c).length,0);assert.ok(validateEquipment(base,{...c,spec:'arms'}).some(e=>/two-handed|two-handed weapon/i.test(e)));const ring={id:1,invType:11,quality:4,key:'x',name:'Unique ring',slot:'finger1',line:'finger1=,id=1',uniqueEquipped:true};assert.ok(validateEquipment({finger1:ring,finger2:{...ring,key:'y'}},c).some(e=>e.includes('Unique-equipped')));});
test('History survives service restart and preserves original input and reports',async()=>{const job=await run('quick');const second=new SimulationService({dataDir,resourcesDir,getEngine:()=>engine,getSettings:()=>settings});assert.equal(second.getJob(job.id).result.dps,job.result.dps);assert.equal(second.artifact(job.id,'original'),profile);await second.shutdown();});
test('Top Gear crosses consumable variants with equipment and measures each profileset',async()=>{const job=await run('topgear',{selection:{},consumableVariants:['potion=disabled','food=disabled;potion=disabled']});assert.equal(job.result.comparisons.length,2);assert.ok(job.result.comparisons.every(r=>r.overrides.includes('potion=disabled')&&r.dps>0));});
test('Dataset activation and rollback refresh item restrictions without retaining stale metadata',async()=>{const c=service.parseProfile(profile),item=c.items.find(i=>i.id),changed=join(dataDir,'updated-data.json');writeFileSync(changed,JSON.stringify({items:[],itemDefinitions:{[item.id]:{...service.metadata[item.id],name:'Updated definition',uniqueEquipped:true}}}));let active=changed;const local=new SimulationService({dataDir:join(dataDir,'metadata-test'),resourcesDir,getEngine:()=>engine,getSettings:()=>settings,getDataPath:()=>active});assert.equal(local.parseProfile(profile).items.find(i=>i.id===item.id).uniqueEquipped,true);active=join(resourcesDir,'data','loot.json');local.parseProfile(profile);assert.equal(local.metadata[item.id].uniqueEquipped,service.metadata[item.id].uniqueEquipped);assert.ok(Object.keys(local.metadata).length>100000);await local.shutdown();});
test('Modified item gems, enchant and level run through native Top Gear and resolve exact hover stats',async()=>{const c=service.parseProfile(profile),ring=c.items.find(i=>i.slot==='finger1'),variant={sourceKey:ring.key,changes:{ilevel:'330',gem_id:'240858',enchant_id:'7967'}};const modified=itemVariant(c,variant,service.metadata);const job=await run('topgear',{itemVariants:[variant],selection:{finger1:[ring.key,modified.key]}});assert.equal(job.result.comparisons.length,1);assert.ok(job.result.comparisons[0].overrides.includes('gem_id=240858'));const preview=await service.inspectGear(profile,modified.line);assert.equal(preview.gear.finger1.ilevel,330);assert.ok(preview.gear.finger1.encoded_item.includes('enchant_id=7967'));assert.ok(Object.values(preview.gear.finger1).some(v=>typeof v==='number'&&v>0));assert.ok(validateEquipment({finger1:modified,finger2:{...modified,key:'another-variant'}},c).some(e=>e.includes('physical item')));const uniqueGem=itemVariant(c,{sourceKey:ring.key,changes:{gem_id:'240967'}},service.metadata);assert.ok(validateEquipment({head:c.items.find(i=>i.slot==='head'),finger1:uniqueGem},c).some(e=>e.includes('limit category')));});
test('Tier conversion uses a real compatible set item and clears source bonuses',async()=>{const c=service.parseProfile(profile),head=c.items.find(i=>i.slot==='head'),target=Object.values(service.metadata).find(i=>i.id!==head.id&&i.invType===head.invType&&i.subclassId===head.subclassId&&i.setId&&i.expansion===11&&(i.allowableClass&1));assert.ok(target);const v={sourceKey:head.key,itemId:target.id,changes:{ilevel:'334',bonus_id:''}},item=itemVariant(c,v,service.metadata);assert.equal(item.setId,target.setId);assert.ok(!item.line.includes('bonus_id='));const preview=await service.inspectGear(profile,item.line);assert.equal(preview.gear.head.ilevel,334);assert.ok(preview.gear.head.encoded_item.includes('id='+target.id));});
test('Quick Sim accepts explicit flask, food, potion and weapon enhancement types',async()=>{const consumables={flask:'flask_of_the_blood_knights_2',food:'arcano_cutlets',potion:'potion_of_recklessness_2',temporary_enchant:'main_hand:thalassian_phoenix_oil_2/off_hand:thalassian_phoenix_oil_2'};const job=await run('quick',{options:{...options,consumables}});const input=service.artifact(job.id,'input');for(const[k,v]of Object.entries(consumables))assert.ok(input.includes(`${k}=${v}`));assert.equal(job.result.dps,(await direct(job)).dps);});
test('Top Gear crosses multiple flask and food choices with native profilesets',async()=>{const job=await run('topgear',{consumableChoices:{flask:['flask_of_the_shattered_sun_2','flask_of_the_blood_knights_2'],food:['royal_roast','arcano_cutlets']}});assert.equal(job.result.comparisons.length,8);assert.ok(job.result.comparisons.every(r=>r.dps>0&&r.overrides));});
test('Top Gear enumerates gem and enchant choices together without duplicate physical items',async()=>{const job=await run('topgear',{gemChoices:{finger1:[240858,240860]},enchantChoices:{finger1:[7965,7967]}});assert.equal(job.result.comparisons.length,5);assert.ok(job.result.comparisons.some(r=>r.overrides.includes('gem_id=240858')&&r.overrides.includes('enchant_id=7965')));});
test('Omnium Folio rune comparisons use native omnium_talents overrides',async()=>{const job=await run('topgear',{folioChoices:{1:[136825]}});assert.equal(job.result.comparisons.length,1);assert.ok(job.result.comparisons[0].overrides.includes('omnium_talents='));assert.ok(job.result.comparisons[0].overrides.includes('136825:1'));});
test('Ruby Whelp training and Crucible protocol configurations execute in the real engine',async()=>{const whelp=await run('topgear',{profile:profile.replace(/^trinket1=.*$/m,'trinket1=,id=193757,ilevel=330'),whelpChoices:[{training:'fire_shot:6'},{training:'lobbing_fire_nova:6'}]});assert.equal(whelp.result.comparisons.length,2);assert.ok(whelp.result.comparisons.every(r=>r.overrides.includes('dragonflight.player.ruby_whelp_shell_training=')));const crucible=await run('topgear',{profile:profile.replace(/^trinket1=.*$/m,'trinket1=,id=264507,ilevel=330'),crucibleChoices:[{violence:true,sustenance:false,predation:false},{violence:true,sustenance:true,predation:true}]});assert.equal(crucible.result.comparisons.length,2);assert.ok(crucible.result.comparisons.every(r=>r.overrides.includes('midnight.crucible_of_erratic_energies_')));});
test('Droptimizer source configuration selects actual Season 2 loot and native replacements',async()=>{const dataset=JSON.parse(readFileSync(join(resourcesDir,'data/loot.json'))),season=JSON.parse(readFileSync(join(resourcesDir,'data/season.json')));assert.ok(dropSources(dataset,season).some(s=>s.name==='The Venomous Abyss'&&s.kind==='raid'&&s.current));const rows=selectDrops({category:'raid',instance:'The Venomous Abyss',difficulty:'Mythic',reward:'drop'},dataset,season);const ring=rows.find(i=>i.slot==='finger1');assert.ok(ring);const dropConfig={category:'raid',instance:'The Venomous Abyss',difficulty:'Mythic',reward:'drop',excludedIds:rows.filter(i=>i.id!==ring.id).map(dropSelectionKey)};const job=await run('droptimizer',{dropConfig});assert.ok(job.result.comparisons.length);assert.ok(job.result.comparisons.every(r=>r.source==='The Venomous Abyss'&&r.dps>0));const bonus=selectDrops({...dropConfig,category:'bonus'},dataset,season);assert.ok(bonus.every(i=>i.bonusRoll));const dungeon=selectDrops({category:'mythic',instance:'Ruby Life Pools',keystone:10,reward:'vault'},dataset,season);assert.ok(dungeon.every(i=>i.line.includes('ilevel='+season.droptimizer.mythicPlus.vault['10'])));});
test('Droptimizer measures the tier piece redeemed from a raid token',async()=>{
 const dataset=JSON.parse(readFileSync(join(resourcesDir,'data/loot.json'))),season=JSON.parse(readFileSync(join(resourcesDir,'data/season.json')));
 const config={category:'raid',instance:'The Venomous Abyss',difficulty:'Mythic',reward:'drop'};
 const rows=selectDrops(config,dataset,season);
 const job=await run('droptimizer',{dropConfig:{...config,excludedIds:rows.filter(row=>row.id!==271457).map(dropSelectionKey)}});
 assert.equal(job.result.comparisons.length,2);
 const direct=job.result.comparisons.find(row=>row.tierToken.id===270913);
 const exchange=job.result.comparisons.find(row=>row.tierToken.id===270909);
 assert.equal(direct.boss,'Entombed Sentinels');
 assert.equal(exchange.boss,"Ula'tek");
 assert.match(direct.overrides,/hands=.*,id=271457.*ilevel=321/);
 assert.equal(exchange.overrides,direct.overrides);
 assert.ok(direct.dps>0&&exchange.dps>0);
});
test('Droptimizer simulates Vault and bonus roll tier armor with the correct report source',async()=>{
 const dataset=JSON.parse(readFileSync(join(resourcesDir,'data/loot.json'))),season=JSON.parse(readFileSync(join(resourcesDir,'data/season.json')));
 const config={instance:'The Venomous Abyss',difficulty:'Mythic'};
 for(const mode of [{category:'raid',reward:'vault'},{category:'bonus',reward:'drop'}]){
  const dropConfig={...config,...mode};
  const rows=selectDrops(dropConfig,dataset,season);
  const job=await run('droptimizer',{dropConfig:{...dropConfig,excludedIds:rows.filter(row=>row.id!==271457).map(dropSelectionKey)}});
  assert.equal(job.result.comparisons.length,1);
  const [gloves]=job.result.comparisons;
  const source=mode.reward==='vault'?'Great Vault':'Entombed Sentinels';
  assert.equal(gloves.boss||gloves.rewardSource,source);
  assert.match(gloves.overrides,/hands=.*,id=271457.*ilevel=334/);
  assert.ok(gloves.dps>0);
  const page=await service.rankingPage(job.id,{group:JSON.stringify([config.instance,source]),filter:source});
  assert.equal(page.total,1);
 }
});
test('Droptimizer applies loot specialization to preview and native profilesets',async()=>{
 const dataset=JSON.parse(readFileSync(join(resourcesDir,'data/loot.json'))),season=JSON.parse(readFileSync(join(resourcesDir,'data/season.json')));
 const config={category:'raid',instance:'The Venomous Abyss',difficulty:'Mythic',reward:'drop'};
 const allowed=new Set([270160,270162,270168]);
 const excludedIds=selectDrops(config,dataset,season).filter(row=>!allowed.has(row.id)).map(dropSelectionKey);
 const worker=new PreviewWorker(resourcesDir);
 try{
  for(const includeOffSpec of [false,true]){
   const dropConfig={...config,excludedIds,includeOffSpec};
   const preview=await worker.preview({type:'droptimizer',profile,options,dropConfig},join(resourcesDir,'data/loot.json'));
   assert.equal(preview.count,includeOffSpec?4:2);
   const job=await run('droptimizer',{dropConfig});
   assert.equal(job.result.comparisons.length,preview.count);
   assert.deepEqual(new Set(job.result.comparisons.map(row=>row.id)),new Set(includeOffSpec?[270160,270168]:[270168]));
  }
 }finally{await worker.close();}
});
test('Dungeon and World Vault tier gear use native item levels and report grouping',async()=>{
 const dataset=JSON.parse(readFileSync(join(resourcesDir,'data/loot.json'))),season=JSON.parse(readFileSync(join(resourcesDir,'data/season.json')));
 const configs=[
  [{category:'mythic',instance:'all',keystone:10,reward:'vault'},'Dungeon',318],
  [{category:'delves',worldTier:11,reward:'vault'},'World',305],
 ];
 for(const [config,source,level] of configs){
  const available=selectDrops(config,dataset,season);
  const excludedIds=available.filter(row=>row.id!==271457).map(dropSelectionKey);
  const job=await run('droptimizer',{dropConfig:{...config,excludedIds}});
  assert.equal(job.result.comparisons.length,1);
  const [gloves]=job.result.comparisons;
  assert.equal(gloves.source,source);
  assert.equal(gloves.rewardSource,'Great Vault');
  assert.match(gloves.overrides,new RegExp(`hands=.*,id=271457.*ilevel=${level}`));
  assert.ok(gloves.dps>0);
  const page=await service.rankingPage(job.id,{group:JSON.stringify([source,'Great Vault'])});
  assert.equal(page.total,1);
 }
});
test('SimulationCraft runs Prey chest, Ritual cache and Ritual Vault candidates',async()=>{
 const dataset=JSON.parse(readFileSync(join(resourcesDir,'data/loot.json'))),season=JSON.parse(readFileSync(join(resourcesDir,'data/season.json')));
 for(const [config,id,level,source] of [
  [{category:'prey',preyDifficulty:'Nightmare'},275491,292,'Nightmare hunt chest'],
  [{category:'ritual',ritualCache:'Veteran'},263743,279,'Veteran cache'],
  [{category:'ritual',reward:'vault',ritualTier:6},271457,298,'Great Vault'],
 ]){
  const excludedIds=selectDrops(config,dataset,season).filter(row=>row.id!==id).map(dropSelectionKey);
  const job=await run('droptimizer',{dropConfig:{...config,excludedIds}});
  assert.equal(job.result.comparisons.length,1);
  const [row]=job.result.comparisons;
  assert.equal(row.rewardSource,source);
  assert.match(row.overrides,new RegExp(`id=${id}.*ilevel=${level}`));
  assert.ok(row.dps>0);
 }
});
test('One raid encounter queues only its selected gear at the bonus roll level',async()=>{
 const dataset=JSON.parse(readFileSync(join(resourcesDir,'data/loot.json'))),season=JSON.parse(readFileSync(join(resourcesDir,'data/season.json')));
 const dropConfig={category:'bonus',instance:'The Venomous Abyss',difficulty:'Mythic',boss:'Entombed Sentinels'};
 dropConfig.excludedIds=selectDrops(dropConfig,dataset,season).filter(row=>row.id!==271457).map(dropSelectionKey);
 const worker=new PreviewWorker(resourcesDir);
 try{
  const preview=await worker.preview({type:'droptimizer',profile,options,dropConfig},join(resourcesDir,'data/loot.json'));
  const job=await run('droptimizer',{dropConfig});
  assert.equal(preview.count,1);
  assert.equal(job.result.comparisons.length,preview.count);
  const [row]=job.result.comparisons;
  assert.equal(row.boss,dropConfig.boss);
  assert.equal(row.id,271457);
  assert.match(row.overrides,/ilevel=334/);
 }finally{await worker.close();}
});
test('Native dungeon comparisons resolve Normal, Heroic and Heroic Great Vault item levels',async()=>{
 const dataset=JSON.parse(readFileSync(join(resourcesDir,'data/loot.json'))),season=JSON.parse(readFileSync(join(resourcesDir,'data/season.json')));
 for(const [instance,dungeonDifficulty,id,level,reward='drop',itemLevel] of [
  ['Windrunner Spire','Normal',251096,259],['Altar of Fangs','Heroic',273777,276],
  ['Altar of Fangs','Heroic',273777,289,'vault'],['Dungeon','Heroic',271457,295,'vault','max'],
  ["Kings' Rest",'Heroic',239050,276]
 ]){
  const dropConfig={category:'normal',instance,dungeonDifficulty,reward,itemLevel};
  dropConfig.excludedIds=selectDrops(dropConfig,dataset,season).filter(row=>row.id!==id).map(dropSelectionKey);
  const job=await run('droptimizer',{dropConfig});
  assert.equal(job.result.comparisons.length,1);
  const [row]=job.result.comparisons;
  assert.equal(row.source,instance);
  assert.equal(row.id,id);
  if(reward==='vault')assert.equal(row.rewardSource,'Great Vault');
  const details=await service.inspectGear(profile,row.overrides);
  assert.equal(details.gear[row.slot].ilevel,level);
 }
});
test.after(async()=>{
 try{
  await service.shutdown();
  await service.rankings.close();
  writeFileSync(resolve('.test-output','integration-test-metadata.json'),JSON.stringify({engine,completedAt:new Date().toISOString()},null,2));
 }finally{scratch.remove();}
});

test('Native tooltip stats are base item stats; gems and enchants are not silently added twice',async()=>{
 const ring=service.parseProfile(profile).items.find(i=>i.slot==='finger1'&&i.section==='Equipped');
 const bare=ring.line.replace(/,(?:gem_id|enchant_id)=[^,]*/g,''),enhanced=bare+',gem_id=240900,enchant_id=7967';
 const first=(await service.inspectGear(profile,bare)).gear.finger1,second=(await service.inspectGear(profile,enhanced)).gear.finger1;
 assert.deepEqual(Object.fromEntries(Object.entries(first).filter(([key])=>!['name','encoded_item','enchantStats'].includes(key))),Object.fromEntries(Object.entries(second).filter(([key])=>!['name','encoded_item','enchantStats'].includes(key))));assert.match(second.encoded_item,/gem_id=240900/);
 assert.equal(second.enchantStats,undefined);
 const profileGear=service.parseProfile(profile).items.find(item=>item.slot==='legs'&&item.section==='Equipped');
 const rank2=(await service.inspectGear(profile,profileGear.line)).gear.legs;
 const rank1=(await service.inspectGear(profile,profileGear.line.replace('enchant_id=8163','enchant_id=8162'))).gear.legs;
 assert.deepEqual(rank2.enchantStats,[{name:'Bonus Armor',value:27},{name:'Strength or Agility',value:41}]);
 assert.ok(rank1.enchantStats.every((stat,i)=>stat.value<rank2.enchantStats[i].value));
 const report=await run('quick');
 assert.deepEqual(report.result.equipment.legs.enchantStats,rank2.enchantStats);
 assert.deepEqual(report.result.equipment.trinket1.itemEffects.map(({label,id})=>[label,id]),[['Equip',1297760],['Use',1297761]]);
 assert.ok(report.result.equipment.trinket1.itemObservations.some(obs=>obs.id===1297761&&obs.kind==='uptime'&&obs.value>0));
 assert.ok(report.result.equipment.trinket2.itemObservations.some(obs=>obs.id===1306624&&obs.kind==='dps'&&obs.value>0));
 const neck=service.parseProfile(profile).items.find(item=>item.slot==='neck');
 const altered=(await service.inspectGear(profile,neck.line.replace('/13987',''))).gear.neck;
 assert.match(altered.encoded_item,/id=268265/);
 assert.deepEqual(altered.itemEffects.map(effect=>effect.name),['Ward of the Uncoiled']);
 assert.equal(JSON.parse(service.artifact(report.id,'json')).sim.players[0].gear.legs.enchantStats,undefined);
 assert.equal(JSON.parse(service.artifact(report.id,'json')).sim.players[0].gear.trinket1.itemEffects,undefined);
});
test('Historical variant inspection refuses missing or changed recorded engines',async()=>{
 const id='tooltip-engine-fixture';service.jobs.set(id,{id,engine:{...engine,sha256:'0'.repeat(64),path:join(dataDir,'missing-engine.exe')}});
 await assert.rejects(service.inspectGear(profile,'',false,id),/engine used for this report is unavailable/);
 service.jobs.set(id,{id,engine:{...engine,sha256:'0'.repeat(64)}});await assert.rejects(service.inspectGear(profile,'',false,id),/engine used for this report is unavailable/);
 service.jobs.set(id,{id,engine:{...engine,sha256:null}});await assert.rejects(service.inspectGear(profile,'',false,id),/no verified engine fingerprint/);service.jobs.delete(id);
});


test('Reference Top Gear consumable choices replace the search pool and keep a separate equipped baseline',async()=>{
 const p=profile+'\n### Gear from Bags\n# Voodoo Band (320)\n# finger1=,id=249621,ilevel=320\n';const c=service.parseProfile(p);
 const selection={finger1:c.items.filter(i=>i.slot==='finger1').map(i=>i.key)};
 const job=await run('topgear',{profile:p,selection,selectionSemantics:'reference',consumableChoices:{flask:['flask_of_the_shattered_sun_2','flask_of_the_magisters_2']}});
 assert.equal(job.result.comparisons.length,4);assert.ok(job.result.comparisons.every(r=>/flask=/.test(r.overrides)));assert.ok(job.result.dps>0);
 const none=await service.preview({type:'topgear',profile:p,options,selection,selectionSemantics:'reference',consumableChoices:{flask:[]}});assert.equal(none.count,1);
});
test('Reference enhancement defaults preserve existing gems and enchants',async()=>{
 const preview=await service.preview({type:'topgear',profile,options,enhancementPolicy:{replaceExisting:false},gemChoices:{finger1:[240858]},enchantChoices:{finger1:[7965]}});assert.equal(preview.count,0);
});
test('Reference shared ring enchant and global gems execute explicit replacement choices',async()=>{
 const job=await run('topgear',{enhancementPolicy:{replaceExisting:true},gemChoices:{all:[240858]},enchantChoices:{finger:[7965]}});
 assert.equal(job.result.comparisons.length,1);const lines=job.result.comparisons[0].overrides;
 assert.match(lines,/finger1=.*enchant_id=7965/);assert.match(lines,/finger2=.*enchant_id=7965/);assert.match(lines,/gem_id=240858/);
});
test('Minimum set bonus filters reject impossible candidates and invalid thresholds',async()=>{
 const preview=await service.preview({type:'topgear',profile,options,minimumSetBonuses:{999999:4},consumableChoices:{flask:['disabled']}});assert.equal(preview.count,0);
 await assert.rejects(service.preview({type:'topgear',profile,options,minimumSetBonuses:{123:3}}),/0, 2 or 4/);
});
test('Execute, Casting Patchwerk and Cleave Add encounter choices run native simulations',async()=>{
 for(const fightStyle of ['ExecutePatchwerk','CastingPatchwerk','CleaveAdd']){const job=await run('quick',{options:{...options,fightStyle}});assert.ok(job.result.dps>0);if(fightStyle==='ExecutePatchwerk')assert.match(service.artifact(job.id,'input'),/enemy_initial_health_percentage=20/);}
});
