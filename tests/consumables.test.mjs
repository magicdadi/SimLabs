import test from'node:test';import assert from'node:assert/strict';
import{readFileSync,writeFileSync,mkdirSync}from'node:fs';import{resolve,join}from'node:path';import{spawnSync}from'node:child_process';
import{consumableToken,normalizeConsumableValue,normalizeConsumableDirectives}from'../src/core/consumables.mjs';
import{buildInput}from'../src/core/profile.mjs';import{profilesetInput}from'../src/core/gear.mjs';import{normalizeResult}from'../src/core/results.mjs';import{SimulationService}from'../src/core/service.mjs';
const resourcesDir=resolve('resources'),catalog=JSON.parse(readFileSync(join(resourcesDir,'data/customization.json'))),season=JSON.parse(readFileSync(join(resourcesDir,'data/season.json'))),manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json'))),profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8'),dir=resolve('.test-output/consumable-'+Date.now());mkdirSync(dir,{recursive:true});
test('Catalog consumables use native punctuation rules and preserve old selection aliases',()=>{
 assert.equal(consumableToken('Fel-Kissed Filet'),'felkissed_filet');assert.equal(consumableToken('Void-Kissed Fish Rolls'),'voidkissed_fish_rolls');assert.equal(consumableToken('K.R.E.'),'k.r.e.');
 for(const food of catalog.consumables.filter(c=>c.id&&['potion','flask','food'].includes(c.kind)))assert.equal(food.token,consumableToken(food.name,food.rank),food.name);
 for(const [old,value]of [['fel_kissed_filet','felkissed_filet'],['void_kissed_fish_rolls','voidkissed_fish_rolls'],['hearty_fel_kissed_filet','hearty_felkissed_filet']])assert.equal(normalizeConsumableValue(old),value);
 const text='food=fel_kissed_filet\nprofileset."Food"+=food=void_kissed_fish_rolls\n# food=fel_kissed_filet\nactions+=/test,if=variable.fel_kissed_filet';
 assert.equal(normalizeConsumableDirectives(text),'food=felkissed_filet\nprofileset."Food"+=food=voidkissed_fish_rolls\n# food=fel_kissed_filet\nactions+=/test,if=variable.fel_kissed_filet');assert.equal(buildInput(text,{},'advanced'),text);
 for(const choice of season.consumableOptions.food)assert.ok(catalog.consumables.some(c=>c.kind==='food'&&c.token===choice.value&&c.engineSupport.live&&c.engineSupport.ptr));
 const hearty=catalog.consumables.find(c=>c.id===242758);assert.deepEqual(hearty.engineSupport,{live:false,ptr:false});
});
test('Every food marked supported for the current season initializes in live and PTR native profilesets',()=>{
 for(const ptr of [false,true]){
  const foods=catalog.consumables.filter(c=>c.kind==='food'&&c.expansion===catalog.maxExpansion&&c.engineSupport?.[ptr?'ptr':'live']),sets=foods.map((c,i)=>({name:'Food '+i,overrides:'food='+c.token}));assert.ok(sets.length>=season.consumableOptions.food.length);
  const file=join(dir,`foods-${ptr}.simc`),json=join(dir,`foods-${ptr}.json`);writeFileSync(file,profilesetInput(buildInput(profile,{ptr,iterations:3,targetError:0,fightLength:5,threads:1,consumables:{food:false}},'quick'),sets));
  const run=spawnSync(join(resourcesDir,'engine',manifest.entrypoint),[file,'threads=1','profileset_work_threads=1',`json2=${json}`],{cwd:dir,encoding:'utf8',timeout:60000,windowsHide:true});assert.equal(run.status,0,run.stderr+run.stdout);
  const result=normalizeResult(JSON.parse(readFileSync(json)),sets);assert.equal(result.comparisons.length,sets.length);assert.ok(result.comparisons.every(r=>r.dps>0));
 }
});
test('Mixed Top Gear consumable categories run natively and deduplicate old food aliases',async()=>{
 const service=new SimulationService({dataDir:join(dir,'service'),resourcesDir,getEngine:()=>({...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)}),getSettings:()=>({threads:1,maxJobs:1,batchSize:100,timeoutMinutes:2})});
 const original=profile+'\nfood=fel_kissed_filet\n';try{
  const job=await service.submit({type:'topgear',profile:original,selectionSemantics:'reference',consumableChoices:{food:['fel_kissed_filet','felkissed_filet','void_kissed_fish_rolls'],flask:['flask_of_the_magisters_2'],potion:['liquid_luster_2'],augmentation:['void_touched'],temporary_enchant:['main_hand:oil_of_dawn_2','main_hand:thalassian_phoenix_oil_2/off_hand:oil_of_dawn_2']},options:{iterations:5,targetError:0,fightLength:5,threads:1}});let saved;
  for(let n=0;n<1200;n++){saved=service.getJob(job.id);if(['completed','failed'].includes(saved.status))break;await new Promise(r=>setTimeout(r,25));}
  assert.equal(saved.status,'completed',saved.error);assert.equal(saved.result.comparisons.length,4);assert.ok(saved.result.comparisons.every(r=>r.dps>0));assert.equal(service.artifact(job.id,'original'),original);const input=service.artifact(job.id,'input');assert.ok(input.includes('food=felkissed_filet')&&input.includes('food=voidkissed_fish_rolls'));assert.ok(!input.includes('food=fel_kissed_filet')&&!input.includes('food=void_kissed_fish_rolls'));
 }finally{await service.shutdown();}
});

test('Seasonal consumable compatibility and packaged defaults are covered by the pinned engine audit',()=>{
 const audit=JSON.parse(readFileSync(join(resourcesDir,'data/consumable-support.json')));
 assert.equal(audit.engineCommit,manifest.commit);
 assert.equal(audit.engineSha256,manifest.sha256);
 for(const item of catalog.consumables.filter(item=>item.expansion===catalog.maxExpansion)){
  const support=audit.tokens[item.kind+':'+item.token];
  assert.equal(typeof support?.live,'boolean',item.token);
  assert.equal(typeof support?.ptr,'boolean',item.token);
  assert.deepEqual(item.engineSupport,support);
 }
 assert.deepEqual(Object.keys(audit.defaults).sort(),Object.keys(catalog.defaults).sort());
 for(const support of Object.values(audit.defaults))assert.deepEqual(support,{live:true,ptr:true});
});
