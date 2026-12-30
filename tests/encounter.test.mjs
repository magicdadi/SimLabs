import test from'node:test';import assert from'node:assert/strict';
import{readFileSync,writeFileSync,mkdirSync}from'node:fs';import{resolve,join}from'node:path';import{spawnSync}from'node:child_process';
import{buildInput,normalizeOptions,RAID_BUFFS,CONSUMABLES}from'../src/core/profile.mjs';
import{FIGHT_STYLES,simulationDefaults,effectiveEncounter}from'../src/core/encounter.mjs';
import{selectionPreflight}from'../src/core/preflight.mjs';import{SimulationService}from'../src/core/service.mjs';
test('Encounter defaults are isolated and scripted controls agree with the pinned engine',()=>{
 const a=simulationDefaults(),b=simulationDefaults(6);a.buffs.bleeding=false;assert.equal(b.buffs.bleeding,true);assert.equal(b.threads,6);assert.equal(b.fightLength,300);assert.equal(b.numEnemies,1);assert.equal(b.varyCombatLength,.2);
 const slice=normalizeOptions({...b,fightStyle:'DungeonSlice',fightLength:90,numEnemies:8});assert.equal(slice.fightLength,360);assert.equal(slice.numEnemies,1);assert.equal(b.fightLength,300);
 assert.equal(normalizeOptions({...b,fightStyle:'HecticAddCleave',numEnemies:4}).numEnemies,4);
 const dummy=normalizeOptions({...b,fightStyle:'TargetDummy',consumables:{food:'arcano_cutlets'}});assert.equal(dummy.fightStyle,'Dummy');assert.ok(RAID_BUFFS.every(k=>dummy.buffs[k]===false));assert.ok(CONSUMABLES.every(k=>dummy.consumables[k]===false));assert.equal(effectiveEncounter({dummyMode:true}).dummy,true);
});
test('Form buff and timing choices win over imports; Advanced retains every byte',()=>{
 const p='warrior="Options"\nlevel=90\noverride.bloodlust=0\noverride.bleeding=1\nfixed_time=0\nmax_time=77\nenemy_fixed_health_percentage=100\n';
 const generated=buildInput(p,{...simulationDefaults(),buffs:{bloodlust:true,bleeding:false}});
 assert.ok(generated.lastIndexOf('override.bloodlust=1')>generated.indexOf('warrior='));assert.ok(generated.lastIndexOf('override.bleeding=0')>generated.indexOf('override.bleeding=1'));assert.match(generated,/fixed_time=1/);assert.ok(!generated.includes('fixed_time=0')&&!generated.includes('max_time=77')&&!generated.includes('enemy_fixed_health_percentage=100'));
 assert.match(buildInput(p,{}),/override.bloodlust=0/);assert.equal(buildInput(p,simulationDefaults(),'advanced'),p);
 assert.match(buildInput(p,{...simulationDefaults(),buffs:Object.fromEntries(RAID_BUFFS.map(k=>[k,false]))}),/optimal_raid=0/);
 assert.throws(()=>buildInput(p,{powerInfusionTimes:'1/-2'}),/Power Infusion times/);
 assert.throws(()=>buildInput(p+'\nwarrior="Second"\n',{powerInfusionTimes:'0'}),/one player profile/);
 assert.doesNotMatch(buildInput(p+'\nexternal_buffs.power_infusion=5\n',{fightStyle:'Dummy'}),/external_buffs.power_infusion/);
 const invalid=selectionPreflight({type:'topgear',profile:p,options:{fightStyle:'Dummy'},consumableChoices:{food:['arcano_cutlets']}});assert.ok(invalid.errors.some(e=>/Target Dummy disables consumables/.test(e)));
});
test('All encounter forms match independently written native CLI inputs',async()=>{
 const resourcesDir=resolve('resources'),manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json'))),engine={...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)},profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8'),dir=resolve('.test-output/encounters-'+Date.now());mkdirSync(dir,{recursive:true});
 const service=new SimulationService({dataDir:join(dir,'jobs'),resourcesDir,getEngine:()=>engine,getSettings:()=>({threads:1,maxJobs:1,batchSize:100,timeoutMinutes:2})}),evidence=[];
 // Explicit hand-written native names/settings; no call to buildInput for the reference.
 const buffs=['bloodlust','arcane_intellect','battle_shout','mark_of_the_wild','power_word_fortitude','mystic_touch','chaos_brand','skyfury','hunters_mark','bleeding'];
 const consumables=['flask','food','potion','augmentation','temporary_enchant'];
 const cases=[['Patchwerk','Patchwerk',30,2],['DungeonSlice','DungeonSlice',360,1],['Dummy','Patchwerk',30,3],['ExecutePatchwerk','Patchwerk',30,2],['HecticAddCleave','HecticAddCleave',30,2],['LightMovement','LightMovement',30,2],['HeavyMovement','HeavyMovement',30,2],['CastingPatchwerk','CastingPatchwerk',30,2],['CleaveAdd','CleaveAdd',30,2],['beastlord','beastlord',90,2],['TimedBuffs','Patchwerk',90,1],['NoBuffs','Patchwerk',30,1]];
 assert.ok(FIGHT_STYLES.every(f=>cases.some(([style])=>style===f.value)));
 try{for(const[style,nativeStyle,duration,targets]of cases){
  const noBuffs=['Dummy','NoBuffs'].includes(style),options={...simulationDefaults(1),buffs:Object.fromEntries(buffs.map(k=>[k,!noBuffs])),fightStyle:['NoBuffs','TimedBuffs'].includes(style)?'Patchwerk':style,...(style==='TimedBuffs'?{bloodlustTime:12,powerInfusionTimes:'40/5/5'}:{}),fightLength:duration,numEnemies:style==='DungeonSlice'?8:targets,iterations:6,targetError:0,varyCombatLength:0,seed:90211,consumables:Object.fromEntries(consumables.map(k=>[k,false]))};
  const imported=profile+'\nfixed_time=0\nmax_time=9\nvary_combat_length=.9\ndesired_targets=9\noverride.arcane_intellect=0\noverride.bloodlust=0\n';
  const created=await service.submit({type:'quick',profile:imported,options});let job;for(let i=0;i<4800;i++){job=service.getJob(created.id);if(['completed','failed'].includes(job.status))break;await new Promise(r=>setTimeout(r,25));}assert.equal(job.status,'completed',style+': '+job.error);assert.equal(service.artifact(job.id,'original'),imported);
  const lines=['ptr=0','item_db_source=local',`fight_style=${nativeStyle}`,`max_time=${duration}`,'fixed_time=1','vary_combat_length=0',`desired_targets=${targets}`,'iterations=6','target_error=0','seed=90211',`optimal_raid=${noBuffs?0:1}`,profile,...buffs.map(k=>`override.${k}=${noBuffs?0:1}`),...consumables.map(k=>`${k}=disabled`)];
  if(style==='TimedBuffs')lines.push('bloodlust_time=12','bloodlust_percent=0','external_buffs.power_infusion=5/40');
  if(style==='Dummy')lines.push('enemy="Target Dummy"','enemy_fixed_health_percentage=100');if(style==='ExecutePatchwerk')lines.push('enemy="Execute Range"','enemy_initial_health_percentage=20');
  const input=join(dir,style+'.simc'),json=join(dir,style+'.json');writeFileSync(input,lines.join('\n')+'\n');
  const run=spawnSync(engine.path,[input,'threads=1','report_details=1',`json2=${json}`,`output=${join(dir,style+'.log')}`],{cwd:dir,encoding:'utf8',timeout:120000,windowsHide:true});assert.equal(run.status,0,style+': '+run.stderr+run.stdout);
  const direct=JSON.parse(readFileSync(json)),actual=JSON.parse(service.artifact(job.id,'json')),player=direct.sim.players[0];
  assert.equal(job.result.dps,player.collected_data.dps.mean,style+' DPS');assert.equal(job.result.error,player.collected_data.dps.mean_std_dev*direct.sim.options.confidence_estimator,style+' error');assert.equal(actual.sim.options.max_time,duration);assert.equal(actual.sim.options.desired_targets,targets);assert.equal(actual.sim.options.fixed_time,true);
  assert.deepEqual(actual.sim.overrides,direct.sim.overrides,style+' native buff overrides');for(const buff of buffs)if(Object.hasOwn(actual.sim.overrides,buff))assert.equal(!!actual.sim.overrides[buff],!noBuffs,style+' '+buff);
  for(const kind of consumables)assert.ok(!actual.sim.players[0][kind]||actual.sim.players[0][kind]==='disabled',style+' '+kind);
  assert.equal(actual.sim.targets.length,direct.sim.targets.length);if(style==='Dummy')assert.match(service.artifact(job.id,'input'),/enemy_fixed_health_percentage=100/);if(style==='ExecutePatchwerk')assert.match(service.artifact(job.id,'input'),/enemy="Execute Range"\nenemy_initial_health_percentage=20/);
  if(style==='TimedBuffs'){
   for(const name of ['bloodlust','power_infusion']){
    const observed=actual.sim.players[0].buffs.find(buff=>buff.name===name);
    assert.ok(observed?.uptime>0, name+' must be recorded as active');
   }
   assert.equal(actual.sim.players[0].buffs.find(buff=>buff.name==='power_infusion').start_count,2);
   assert.match(service.artifact(job.id,'input'),/^external_buffs.power_infusion=5\/40$/m);
  }
  evidence.push({style,passed:true,dps:job.result.dps,duration,targets,nativeTargets:actual.sim.targets.length,jobId:job.id});
 }}finally{await service.shutdown();}
 writeFileSync(join(dir,'result.json'),JSON.stringify({passed:true,independentNativeInputs:true,cases:evidence},null,2));console.log('Encounter native acceptance: '+dir);
});
