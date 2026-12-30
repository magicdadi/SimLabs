import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {join,resolve} from 'node:path';
import {gemLoadouts} from '../src/core/gem-combinations.mjs';import {comparisonPlan,countPlan} from '../src/core/gear.mjs';import {SimulationService} from '../src/core/service.mjs';import {runtimeEstimate} from '../src/core/runtime.mjs';
const root=resolve('resources'),read=p=>JSON.parse(readFileSync(join(root,p))),metadata=read('data/items.json'),catalog=read('data/customization.json');catalog.season=read('data/season.json');
const manifest=read('engine/manifest.json'),source=readFileSync(join(root,'examples/warrior.simc'),'utf8'),colors=[240890,240898,240904],diamond=240967;
const profile=source.replace(/,gem_id=[^,\r\n]+/g,'').replace(/,bonus_id=[^,\r\n]+/g,',ilevel=334').replace(/^neck=(.*)$/m,'neck=$1,gem_id=0/0').replace(/^finger1=(.*)$/m,'finger1=$1,gem_id=0').replace(/^finger2=(.*)$/m,'finger2=$1,gem_id=0');
const service=new SimulationService({dataDir:resolve('.test-output/gem-counts-'+Date.now()),resourcesDir:root,getEngine:()=>({...manifest,path:join(root,'engine',manifest.entrypoint)}),getSettings:()=>({threads:1,maxJobs:1,batchSize:5,timeoutMinutes:2})});
test('Four sockets with one required meta compare ten colored multisets instead of socket permutations',()=>{const request={type:'topgear',profile,gemChoices:{all:[...colors,diamond]},enhancementPolicy:{replaceExisting:true,alwaysUse:true}},rows=[...comparisonPlan(request,metadata,catalog.season.omniumFolio,catalog).generate()];assert.equal(rows.length,10);const bags=rows.map(r=>r.items.flatMap(i=>i.gemDetails||[]).map(g=>g.id));assert.ok(bags.every(ids=>ids.length===4&&ids.filter(id=>id===diamond).length===1));assert.equal(new Set(bags.map(ids=>ids.sort((a,b)=>a-b).join('/'))).size,10);});
test('A fixed imported meta consumes one socket and remains in place',()=>{const p=profile.replace('gem_id=0/0','gem_id=240967/0'),request={type:'topgear',profile:p,gemChoices:{all:colors},enhancementPolicy:{replaceExisting:false}},plan=comparisonPlan(request,metadata,catalog.season.omniumFolio,catalog),rows=[...plan.generate()];assert.equal(rows.length,10);assert.ok(rows.every(r=>!r.overrides.includes('gem_id=0/')));});
test('Only Max Colors counts the sockets available beside a fixed meta',()=>{
 const p=profile.replace('gem_id=0/0','gem_id=240967/0');
 const request={type:'topgear',profile:p,gemChoices:{all:[240879,240871,240855,240863,diamond]},
  enhancementPolicy:{replaceExisting:false,alwaysUse:true,onlyMaxColors:true}};
 const rows=[...comparisonPlan(request,metadata,catalog.season.omniumFolio,catalog).generate()];
 assert.equal(rows.length,4);
 const combinations=rows.map(row=>{
  assert.ok(row.items.find(item=>item.slot==='neck').gems.startsWith(diamond+'/'));
  const gems=row.items.flatMap(item=>item.gemDetails).map(gem=>gem.id).filter(id=>id!==diamond);
  assert.equal(new Set(gems).size,3);
  return gems.sort((a,b)=>a-b).join('/');
 });
 assert.equal(new Set(combinations).size,4);
});
test('Early gem requirements match exhaustive filtering across per-slot pools',()=>{
 const character=service.parseProfile(profile);
 const equipped=Object.fromEntries(character.items.filter(item=>item.section==='Equipped').map(item=>[item.slot,item]));
 const gemChoices={neck:[colors[0],colors[1],diamond],finger1:[colors[0]],finger2:[colors[2],diamond]};
 const plain={gemChoices,enhancementPolicy:{replaceExisting:true}};
 const required={gemChoices,enhancementPolicy:{replaceExisting:true,alwaysUse:true,alwaysUseGem:colors[1]}};
 const ids=eq=>Object.values(eq).flatMap(item=>item.gemDetails||[]).map(gem=>gem.id);
 const lines=eq=>Object.values(eq).map(item=>item.line).join('\n');
 const expected=[...gemLoadouts(equipped,plain,character,metadata)].filter(eq=>[diamond,colors[1]].every(id=>ids(eq).includes(id))).map(lines);
 const actual=[...gemLoadouts(equipped,required,character,metadata)].map(lines);
 assert.ok(expected.length>0);
 assert.deepEqual(actual,expected);
 const impossible={...required,enhancementPolicy:{...required.enhancementPolicy,alwaysUseGem:240914}};
 assert.equal([...gemLoadouts(equipped,impossible,character,metadata)].length,0);
 const fixedProfile=profile.replace('gem_id=0/0','gem_id=240967/0');
 const fixedCharacter=service.parseProfile(fixedProfile);
 const fixed=Object.fromEntries(fixedCharacter.items.filter(item=>item.section==='Equipped').map(item=>[item.slot,item]));
 const fromFixed={...required,enhancementPolicy:{...required.enhancementPolicy,replaceExisting:false}};
 const fixedRows=[...gemLoadouts(fixed,fromFixed,fixedCharacter,metadata)];
 assert.ok(fixedRows.length>0);
 assert.ok(fixedRows.every(eq=>eq.neck.gems.startsWith(diamond+'/')&&ids(eq).filter(id=>id===diamond).length===1&&ids(eq).includes(colors[1])));
});
test('Per-slot gem restrictions and placement-sensitive sockets are retained',()=>{const character=service.parseProfile(profile),eq=Object.fromEntries(character.items.filter(i=>i.section==='Equipped').map(i=>[i.slot,i]));const request={gemChoices:{neck:[colors[0]],finger1:[colors[1]],finger2:[colors[2]]},enhancementPolicy:{replaceExisting:true}};const rows=[...gemLoadouts(eq,request,character,metadata)];assert.equal(rows.length,1);assert.equal(rows[0].neck.gems,`${colors[0]}/${colors[0]}`);assert.equal(rows[0].finger1.gems,String(colors[1]));const sensitive={...eq,finger1:{...eq.finger1,gemPlacementSensitive:true},finger2:{...eq.finger2,gemPlacementSensitive:true}};const placements=[...gemLoadouts(sensitive,{gemChoices:{finger1:colors.slice(0,2),finger2:colors.slice(0,2)},enhancementPolicy:{replaceExisting:true}},character,metadata)];assert.equal(placements.length,4);});
test('Mixed prismatic and singing sockets submit only matching Citrine placements',async()=>{
 const p=profile.replace(/^finger1=.*$/m,'finger1=,id=228411,ilevel=190');
 const gemChoices={all:[240879,228634,228638,228636,228635]};
 const request={type:'topgear',profile:p,gemChoices,enhancementPolicy:{replaceExisting:true},
  options:{iterations:30,targetError:0,fightLength:20,threads:1}};
 const plan=comparisonPlan(request,metadata,catalog.season.omniumFolio,catalog);
 const rows=[...plan.generate()];
 assert.equal(rows.length,2);
 assert.deepEqual(rows.map(row=>row.items.find(item=>item.slot==='finger1').gems),[
  '228634/228636/228635','228638/228636/228635'
 ]);
 assert.ok(rows.every(row=>row.items.find(item=>item.slot==='neck').gems==='240879/240879'));
 const preview=await service.preview(request);
 assert.equal(preview.count,2);
 const submitted=await service.submit(request);
 let job;
 for(let i=0;i<1500;i++){
  job=service.getJob(submitted.id);
  if(['completed','failed'].includes(job.status)&&job.duration!=null)break;
  await new Promise(resolve=>setTimeout(resolve,20));
 }
 assert.equal(job.status,'completed',job.error);
 assert.equal(job.result.comparisons.length,2);
 assert.ok(job.result.comparisons.every(row=>row.dps>0));
});

test('A global ordinary gem pool preserves a fixed Fiber and leaves other special sockets empty',()=>{
 const p=profile.replace(/^back=.*$/m,'back=,id=235499,ilevel=190,gem_id=238037')
  .replace(/^finger1=.*$/m,'finger1=,id=228411,ilevel=190');
 const character=service.parseProfile(p);
 const eq=Object.fromEntries(character.items.filter(item=>item.section==='Equipped').map(item=>[item.slot,item]));
 const request={gemChoices:{all:[240879]},enhancementPolicy:{replaceExisting:true}};
 const rows=[...gemLoadouts(eq,request,character,metadata,catalog)];
 assert.equal(rows.length,1);
 assert.equal(rows[0].back.gems,'238037');
 assert.equal(rows[0].finger1.gems,null);
 assert.equal(rows[0].finger2.gems,'240879');
 const onlySpecial=p.replace(/,gem_id=0(?:\/0)?(?=\r?$)/gm,'');
 const gearPlan=comparisonPlan({...request,type:'topgear',profile:onlySpecial,gemChoices:{finger1:[240879],back:[240879]}},metadata,catalog.season.omniumFolio,catalog);
 assert.equal([...gearPlan.generate()].length,0);
});
test('Counting no longer rejects the old 50,000 or million-permutation limits',async()=>{const plan={upperBound:10n**30n,generate:function*(){for(let i=0;i<60001;i++)yield i;}};assert.equal(await countPlan(plan),60001);});
test('Runtime amortizes measured startup per batch rather than per candidate fight',()=>{const request={type:'topgear',options:{iterations:100,targetError:0}},sample={seconds:10,iterations:20,work:20,startupSeconds:9,secondsPerIteration:.001};const estimate=runtimeEstimate(request,100,sample,{batchSize:100});assert.ok(estimate.highSeconds<40);assert.equal(estimate.screening,false);assert.equal(runtimeEstimate({...request,mode:'casual'},1000,sample,{batchSize:100}).screening,false);});
test('Distinct meta/colored multisets execute as actual native profilesets across batches',async()=>{const request={type:'topgear',profile,options:{iterations:30,targetError:0,fightLength:20,threads:1},gemChoices:{all:[...colors,diamond]},enhancementPolicy:{replaceExisting:true,alwaysUse:true}},preview=await service.preview(request);assert.equal(preview.count,10);const created=await service.submit(request);let job;for(let i=0;i<2000;i++){job=service.getJob(created.id);if(['completed','failed'].includes(job.status)&&job.duration!=null)break;await new Promise(r=>setTimeout(r,20));}assert.equal(job.status,'completed',job.error);assert.equal(job.result.comparisons.length,10);assert.equal(job.batches.length,2);assert.ok(job.result.comparisons.every(r=>r.dps>0));});
test.after(()=>service.shutdown());
test('Seven sockets preserve every color and rating vector with one diamond and twelve consumable combinations',async()=>{
 const seven=profile.replace(/^(head|waist|wrists)=(.*)$/gm,'$1=$2,gem_id=0');
 const ids=[240916,240914,240918,240906,240908,240910,240890,240892,240894,240898,240900,240902,240983,240967];
 const request={type:'topgear',profile:seven,gemChoices:{all:ids},enhancementPolicy:{replaceExisting:true,alwaysUse:true,onlyMaxColors:true},selectionSemantics:'reference'};
 const plan=req=>comparisonPlan(req,metadata,catalog.season.omniumFolio,catalog);
 const variants={food:['amani_cornucopia','harandar_celebration'],potion:['liquid_luster_2','potion_of_recklessness_2'],flask:['flask_of_the_blood_knights_2','flask_of_the_magisters_2','flask_of_thalassian_resistance_2']};
 assert.equal(await countPlan(plan({...request,consumableChoices:variants})),17472);
 const data=new Map(catalog.gems.map(g=>[g.id,g]));
 function vectors(p){
   const unique=new Set();let count=0;
   for(const setup of p.generate()){
     const gems=setup.items.flatMap(i=>i.gemDetails||[]).map(g=>data.get(g.id));
     const meta=gems.filter(g=>!g.color);
     assert.equal(meta.length,1);
     const colors=['Amethyst','Garnet','Lapis','Peridot'].map(c=>gems.filter(g=>g.color===c).length);
     assert.ok(colors.every(n=>n>0));
     const stats=['Crit','Haste','Mast','Vers'].map(k=>gems.reduce((n,g)=>n+Number(g.statLabel.match(new RegExp('(\\d+) '+k))?.[1]||0),0));
     unique.add([meta[0].id,...colors,...stats].join('/'));count++;
   }
   return {count,unique};
 }
 const compact=vectors(plan(request));
 const full=vectors(plan({...request,enhancementPolicy:{...request.enhancementPolicy,mergeEquivalent:false}}));
 assert.equal(full.count,6048);assert.equal(compact.count,1456);
 assert.deepEqual(compact.unique,full.unique);
});
test('Changing a ring with seven sockets counts the same setups the generator emits',async()=>{
 const p=profile.replace(/^(head|waist|wrists)=(.*)$/gm,'$1=$2,gem_id=0')+'\n### Gear from Bags\n# Voodoo Band (320)\n# finger1=,id=249621,ilevel=320,gem_id=0\n';
 const ids=[240914,240906,240898,240967,240892,240900,240908,240916];
 const selection={finger1:service.parseProfile(p).items.filter(i=>i.slot==='finger1').map(i=>i.key)};
 assert.equal(selection.finger1.length,2);
 const request={type:'topgear',profile:p,selection,selectionSemantics:'reference',gemChoices:{all:ids},enhancementPolicy:{replaceExisting:true,alwaysUse:true,onlyMaxColors:true}};
 for(const consumableChoices of [{},{food:['amani_cornucopia','harandar_celebration']}]){
   const plan=comparisonPlan({...request,consumableChoices},metadata,catalog.season.omniumFolio,catalog);
   const count=await countPlan(plan);
   assert.equal(count,194*(consumableChoices.food?.length||1));
   assert.equal(count,[...plan.generate()].length);
 }
});
test('Ring enchants multiply compact gem counts without enumerating every preview row',async()=>{
 const seven=profile.replace(/^(head|waist|wrists)=(.*)$/gm,'$1=$2,gem_id=0');
 const request={type:'topgear',profile:seven,selectionSemantics:'reference',
   gemChoices:{all:[240916,240914,240918,240906,240908,240910,240890,240892,240894,240898,240900,240902,240983,240967]},
   enhancementPolicy:{replaceExisting:true,alwaysUse:true,onlyMaxColors:true},
   enchantChoices:{finger:[7965,7967]}};
 const plan=comparisonPlan(request,metadata,catalog.season.omniumFolio,catalog);
 assert.deepEqual([...plan.generate({countOnly:true})],[1456,1456,1456,1456]);
 const inputs=new Set();
 for(const row of plan.generate())inputs.add(row.overrides);
 assert.equal(inputs.size,5824);
 assert.equal(await countPlan(plan),inputs.size);
});
test('Progressive shortlist isolates each native pass and preserves final precision',async()=>{
 const request={type:'topgear',profile,options:{iterations:120,targetError:0,fightLength:10,threads:1},gemChoices:{all:[...colors,diamond]},enhancementPolicy:{replaceExisting:true,alwaysUse:true},strategy:{screen:true,shortlist:true,progressive:true,screenIterations:80,finalists:1}};
 const saved=await service.submit(request);
 let job;
 for(let i=0;i<1500;i++){
   job=service.getJob(saved.id);
   if(['completed','failed'].includes(job.status)&&job.duration!=null)break;
   await new Promise(r=>setTimeout(r,25));
 }
 assert.equal(job.status,'completed',job.error);
 assert.deepEqual(job.batches.map(b=>[b.stage,b.sets.length,Number([...readFileSync(join(b.directory,'input.simc'),'utf8').matchAll(/^iterations=(\d+)/gm)].at(-1)[1])]),[['scout',5,20],['scout',5,20],['screen',4,80],['final',1,120]]);
 assert.equal(job.result.comparisons.length,1);
 assert.equal(job.result.comparisons[0].name,job.screening.rows[0].name);
 assert.equal(job.result.comparisons[0].stage,'final');
});
test('Grouped rings preserve equipped positions and compare each pair once',async()=>{
 const p=profile+'\n### Gear from Bags\n# Voodoo Band (320)\n# finger1=,id=249621,ilevel=320\n# Spiritseal Ring (331)\n# finger1=,id=249622,ilevel=331\n';
 const keys=service.parseProfile(p).items.filter(i=>i.slot.startsWith('finger')).map(i=>i.key);
 assert.equal(keys.length,4);
 const plan=comparisonPlan({type:'topgear',profile:p,groupPairs:true,selection:{finger1:keys,finger2:keys}},metadata,catalog.season.omniumFolio,catalog);
 const rows=[...plan.generate()];
 assert.equal(rows.length,5);
 assert.equal(await countPlan(plan),5);
 assert.equal(rows.filter(r=>r.items.length===1).length,4);
 assert.equal(new Set(rows.map(r=>r.overrides)).size,5);
});
test('Always Use rejects an empty diamond selection before queueing',()=>{
 assert.throws(()=>comparisonPlan({type:'topgear',profile,gemChoices:{all:colors},enhancementPolicy:{alwaysUse:true}},metadata,catalog.season.omniumFolio,catalog),/Please select a meta gem/);
});
