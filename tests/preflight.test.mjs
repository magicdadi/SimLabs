import test from'node:test';import assert from'node:assert/strict';import{readFileSync,mkdirSync,readdirSync}from'node:fs';import{resolve,join}from'node:path';
import{selectionPreflight}from'../src/core/preflight.mjs';import{SimulationService}from'../src/core/service.mjs';import{PreviewWorker}from'../src/main/preview.mjs';
import {parseProfile} from '../src/core/profile.mjs';
import {comparisonPlan} from '../src/core/gear.mjs';
import {enchantClassConflict,enchantItemLevelConflict,enchantProfessionRequirement} from '../src/core/enchant-eligibility.mjs';
import {itemTooltipModel} from '../src/core/item-tooltip.mjs';
import {itemVariant} from '../src/core/item-options.mjs';
const root=resolve('resources'),read=f=>JSON.parse(readFileSync(join(root,f))),metadata=read('data/items.json'),catalog=read('data/customization.json'),folio=read('data/season.json').omniumFolio,manifest=read('engine/manifest.json'),profile=readFileSync(join(root,'examples/warrior.simc'),'utf8');catalog.season=read('data/season.json');
test('Known unsupported food, bad gem IDs and conflicting Folio choices fail preflight',()=>{
 const check=extra=>selectionPreflight({type:'topgear',profile,...extra},metadata,catalog,folio);
 assert.match(check({consumableChoices:{food:['hearty_fel_kissed_filet']}}).errors.join(' '),/cannot initialize/);
 assert.match(check({gemChoices:{all:[25]}}).errors.join(' '),/not a gem/);
 assert.match(check({enchantChoices:{finger:['-5']}}).errors.join(' '),/non-negative integer/);
 assert.match(check({profile:profile.replace(/omnium_talents=.*/, 'omnium_talents=136814:1/136824:1')}).errors.join(' '),/multiple active runes/);
 assert.match(check({folioChoices:{1:[136814]}}).errors.join(' '),/not a supported choice/);
 assert.match(check({enchantChoices:{head:[7965]}}).errors.join(' '),/cannot be used on/);
 const unknown=check({options:{consumables:{food:'unknown_future_food'}}});assert.equal(unknown.errors.length,0);assert.match(unknown.warnings.join(' '),/native engine will validate/);
 assert.equal(check({options:{ptr:true,consumables:{food:'fel_kissed_filet'}},folioChoices:{5:[141200]}}).errors.length,0);
 assert.deepEqual(selectionPreflight({type:'advanced',profile:'arbitrary raw input'},metadata,catalog,folio),{errors:[],warnings:[]});
});
test('Invalid selections create no queued jobs; corrected aliases still execute natively',async()=>{
 const dataDir=resolve('.test-output/preflight-'+Date.now()),service=new SimulationService({dataDir,resourcesDir:root,getEngine:()=>({...manifest,path:join(root,'engine',manifest.entrypoint)}),getSettings:()=>({threads:1,maxJobs:1,batchSize:50,timeoutMinutes:2})});
 try{await assert.rejects(service.submit({type:'quick',profile,options:{consumables:{food:'hearty_felkissed_filet'}}}),/Fix these selections/);assert.equal(service.listJobs().length,0);assert.deepEqual(readdirSync(join(dataDir,'jobs')),[]);
 const job=await service.submit({type:'quick',profile,options:{ptr:true,consumables:{food:'fel_kissed_filet'},iterations:3,targetError:0,fightLength:5,threads:1}});let saved;for(let n=0;n<1200;n++){saved=service.getJob(job.id);if(['completed','failed'].includes(saved.status))break;await new Promise(r=>setTimeout(r,25));}assert.equal(saved.status,'completed',saved.error);assert.ok(saved.result.dps>0);
 }finally{await service.shutdown();}
});
test('Imported permanent enchants are checked against the actual item before preview and queuing',async()=>{
 const invalid=profile.replace(/^(main_hand=.*)enchant_id=\d+/m,'$1enchant_id=3607');
 assert.notEqual(invalid,profile);
 const request={type:'quick',profile:invalid};
 const message=/Sun Scope.*cannot be used on Maze-roa, Warlord's Fury \(main_hand\)/;
 assert.match(selectionPreflight(request,metadata,catalog,folio).errors.join(' '),message);
 const sameSlotBow='hunter="Audit"\nspec=marksmanship\nmain_hand=,id=268207,enchant_id=3607';
 assert.deepEqual(selectionPreflight({...request,profile:sameSlotBow},metadata,catalog,folio).errors,[]);
 const bagProfile=profile+'\n### Gear from Bags\n# main_hand=,id=251181,enchant_id=3607';
 const bag=parseProfile(bagProfile,metadata).items.at(-1);
 assert.deepEqual(selectionPreflight({...request,type:'topgear',profile:bagProfile},metadata,catalog,folio).errors,[]);
 const selectedBag=selectionPreflight({...request,type:'topgear',profile:bagProfile,selection:{main_hand:[bag.key]}},metadata,catalog,folio);
 assert.match(selectedBag.errors.join(' '),/Sun Scope.*cannot be used on Pruning Lance/);
 const fallback=selectionPreflight({...request,engineCommit:'different-engine'},metadata,catalog,folio);
 assert.deepEqual(fallback.errors,[]);
 assert.match(fallback.warnings.join(' '),/different engine build/);
 const unknown=selectionPreflight({...request,profile:invalid.replace('enchant_id=3607','enchant_id=999999')},metadata,catalog,folio);
 assert.deepEqual(unknown.errors,[]);
 assert.match(unknown.warnings.join(' '),/missing from the installed catalog/);

 const dataDir=resolve('.test-output/enchant-preflight-'+Date.now());
 const service=new SimulationService({dataDir,resourcesDir:root,getEngine:()=>({...manifest,path:join(root,'engine',manifest.entrypoint)})});
 const worker=new PreviewWorker(root);
 try{
  await assert.rejects(worker.preview(request,resolve('resources/data/loot.json')),message);
  await assert.rejects(service.submit(request),message);
  assert.equal(service.listJobs().length,0);
 }finally{await Promise.all([worker.close(),service.shutdown()]);}
});
test('Preview cache revalidates changed consumables but reuses precision-only changes',async()=>{
 const worker=new PreviewWorker(root),request={type:'quick',profile,options:{consumables:{food:'felkissed_filet'}}};try{
 const a=await worker.preview(request,resolve('resources/data/loot.json'));assert.equal(a.count,0);
 await assert.rejects(worker.preview({...request,options:{consumables:{food:'hearty_felkissed_filet'}}},resolve('resources/data/loot.json')),/cannot initialize/);
 const b=await worker.preview({...request,options:{...request.options,iterations:10000}},resolve('resources/data/loot.json'));assert.deepEqual(b,a);
 }finally{await worker.close();}
});

test('Droptimizer inherits enchants only for compatible equipment and item levels',()=>{
 const drop=(id,ilvl)=>({id,slot:'main_hand',ilvl});
 const request={type:'droptimizer',profile:'hunter="Audit"\nspec=survival\nmain_hand=,id=268207,ilevel=120,enchant_id=3607',drops:[drop(248562,334),drop(248559,120),drop(248559,121)]};
 const plan=comparisonPlan(request,metadata,folio,catalog);
 const rows=[...plan.generate()];
 assert.equal(rows.length,3);
 assert.doesNotMatch(rows[0].overrides,/enchant_id=/);
 assert.match(rows[1].overrides,/enchant_id=3607/);
 assert.doesNotMatch(rows[2].overrides,/enchant_id=/);
 assert.match(plan.warnings.join(' '),/Stonebough Spear \(main_hand\) is simulated without Sun Scope/);
 assert.match(plan.warnings.join(' '),/Stonebough Bow.*without Sun Scope.*Item Level 10–120.*Item Level 121/);
 const explicit={...request.drops[0],line:'main_hand=,id=248562,enchant_id=3607'};
 assert.throws(()=>[...comparisonPlan({...request,drops:[explicit]},metadata,folio,catalog).generate()],/Correct the enchant in the custom loot input/);
});

test('Item-level requirements distinguish imports, new enchants and unresolved levels',()=>{
 const bow=level=>`hunter="Audit"\nspec=marksmanship\nmain_hand=,id=268207,ilevel=${level}`;
 const imported=selectionPreflight({type:'quick',profile:bow(121)+',enchant_id=3607'},metadata,catalog,folio);
 assert.deepEqual(imported.errors,[]);
 assert.match(imported.warnings.join(' '),/Sun Scope requires Item Level 10–120/);
 assert.equal(itemTooltipModel(parseProfile(bow(121)+',enchant_id=3607',metadata).items[0],catalog).enchant.requirement,'Item Level 10–120');
 for(const ptr of [false,true]){
  assert.equal(enchantItemLevelConflict(catalog,3607,120,ptr),'');
  assert.match(enchantItemLevelConflict(catalog,3607,9,ptr),/10–120/);
  assert.equal(enchantItemLevelConflict(catalog,3607,null,ptr),'');
  assert.equal(enchantItemLevelConflict(catalog,3607,121,ptr,'another-engine'),'');
 }
 const request={type:'topgear',profile:bow(121),enchantChoices:{main_hand:[3607]}};
 const plan=comparisonPlan(request,metadata,folio,catalog);
 assert.deepEqual([...plan.generate()],[]);
 assert.match(plan.warnings.join(' '),/Sun Scope.*was skipped/);
 const boundary=comparisonPlan({...request,profile:bow(120)},metadata,folio,catalog);
 assert.match([...boundary.generate()][0].overrides,/enchant_id=3607/);
 const character=parseProfile(bow(121),metadata);
 assert.throws(()=>itemVariant(character,{sourceKey:character.items[0].key,changes:{enchant_id:3607}},metadata,catalog),/Sun Scope requires Item Level 10–120/);
});

test('Runeforges require a Death Knight across imported gear, item edits, Top Gear and custom drops',()=>{
 const frost='deathknight="Audit"\nspec=frost\nmain_hand=,id=268213,ilevel=334';
 const warrior='warrior="Audit"\nspec=arms\nmain_hand=,id=268213,ilevel=334';
 const rune=/Rune of the Fallen Crusader requires a Death Knight/;
 for(const ptr of [false,true]){
  for(const id of [3368,3370,3847,6241,6242,6244,6245]){
   assert.match(enchantClassConflict(catalog,id,'warrior',ptr),/Death Knight/);
   assert.equal(enchantClassConflict(catalog,id,'deathknight',ptr),'');
  }
  for(const directive of [',enchant_id=3368',',enchant=rune_of_the_fallen_crusader']){
   const check=profile=>selectionPreflight({type:'quick',profile:profile+directive,options:{ptr}},metadata,catalog,folio);
   assert.match(check(warrior).errors.join(' '),rune);
   assert.deepEqual(check(frost).errors,[]);
  }
 }
 assert.equal(enchantClassConflict(catalog,3368,'warrior',false,'another-engine'),'');
 assert.deepEqual(selectionPreflight({type:'quick',profile:warrior+'\n'+frost+',enchant_id=3368'},metadata,catalog,folio).errors,[]);
 const plan=profile=>comparisonPlan({type:'topgear',profile,enchantChoices:{main_hand:[3368]}},metadata,folio,catalog);
 const stale=plan(warrior);
 assert.deepEqual([...stale.generate()],[]);
 assert.match(stale.warnings.join(' '),/requires a Death Knight.*skipped/);
 assert.match([...plan(frost).generate()][0].overrides,/enchant_id=3368/);
 const character=parseProfile(warrior,metadata);
 assert.throws(()=>itemVariant(character,{sourceKey:character.items[0].key,changes:{enchant_id:3368}},metadata,catalog),rune);
 const drop={id:268213,slot:'main_hand',line:'main_hand=,id=268213,ilevel=334,enchant=rune_of_the_fallen_crusader'};
 assert.throws(()=>[...comparisonPlan({type:'droptimizer',profile:warrior,drops:[drop]},metadata,folio,catalog).generate()],rune);
 const item=parseProfile(frost+',enchant=rune_of_the_fallen_crusader',metadata).items[0];
 assert.equal(itemTooltipModel(item,catalog).enchant.requirement,'Requires Death Knight');
 const named=frost+',enchant=rune_of_the_fallen_crusader';
 const preserved=comparisonPlan({type:'topgear',profile:named,enchantChoices:{main_hand:[3370]},enhancementPolicy:{replaceExisting:false}},metadata,folio,catalog);
 assert.deepEqual([...preserved.generate()],[]);
 const replaced=comparisonPlan({type:'topgear',profile:named,enchantChoices:{main_hand:[3370]},enhancementPolicy:{replaceExisting:true}},metadata,folio,catalog);
 const replacement=[...replaced.generate()][0].overrides;
 assert.match(replacement,/enchant_id=3370/);
 assert.doesNotMatch(replacement,/,enchant=/);
});

test('Expansion-specific enchant requirements are advisory for imports, comparisons and custom drops',()=>{
 const base='warrior="Audit"\nspec=arms\nhead=,id=271456,ilevel=334';
 for(const ptr of [false,true]){
  const mode=ptr?'ptr':'live';
  assert.equal(Object.keys(catalog.enchantRequirements[mode].professions).length,26);
  assert.equal(enchantProfessionRequirement(catalog,4913,ptr),'Pandaria Inscription (50)');
  assert.equal(enchantProfessionRequirement(catalog,8702,ptr),'Midnight Engineering (1)');
  assert.equal(enchantProfessionRequirement(catalog,3368,ptr),'');
  const imported=base+',enchant=r0cky\nprofessions=engineering=100';
  const result=selectionPreflight({type:'quick',profile:imported,options:{ptr}},metadata,catalog,folio);
  assert.deepEqual(result.errors,[]);
  assert.match(result.warnings.join(' '),/R0CKY requires Midnight Engineering \(1\) in game/);
  const tip=itemTooltipModel(parseProfile(imported,metadata).items[0],catalog,null,ptr);
  assert.match(tip.enchant.requirement,/Requires Midnight Engineering \(1\)/);
 }
 assert.equal(enchantProfessionRequirement(catalog,8702,false,'another-engine'),'');
 const plan=comparisonPlan({type:'topgear',profile:base,enchantChoices:{head:[8702]}},metadata,folio,catalog);
 assert.equal([...plan.generate()].length,1);
 assert.match(plan.warnings.join(' '),/Midnight Engineering/);
 const drop={id:271456,slot:'head',line:'head=,id=271456,ilevel=334,enchant_id=8702'};
 const drops=comparisonPlan({type:'droptimizer',profile:base,drops:[drop]},metadata,folio,catalog);
 assert.equal([...drops.generate()].length,1);
 assert.match(drops.warnings.join(' '),/Midnight Engineering/);
});

test('Consumable preflight uses the selected mode and preserves conditional weapon imports',()=>{
 const modeCatalog={...catalog,consumables:[...catalog.consumables,{token:'ptr_fixture',name:'PTR-only fixture',kind:'flask',engineSupport:{live:false,ptr:true}}]};
 const options={consumables:{flask:'ptr_fixture'}};
 const check=(options,engineCommit=manifest.commit,source=profile)=>selectionPreflight({type:'quick',profile:source,options,engineCommit},metadata,modeCatalog,folio);
 assert.match(check(options).errors.join(' '),/live/);
 assert.equal(check({...options,ptr:true}).errors.length,0);
 assert.equal(check(options,'different-engine').errors.length,0);
 assert.match(check({},manifest.commit,profile+'\n food = hearty_fel_kissed_filet \n').errors.join(' '),/cannot initialize/);
 assert.equal(check({},manifest.commit,profile+'\ntemporary_enchant=main_hand:oil_of_dawn_2,if=1\n').errors.length,0);
 assert.match(check({consumables:{temporary_enchant:'oil_of_dawn_2'}}).errors.join(' '),/require a hand/);
});
