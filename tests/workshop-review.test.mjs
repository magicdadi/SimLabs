import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {talentGraph} from '../src/core/talent-graph.mjs';
import {recipeDetails,craftedDirective} from '../src/core/crafting.mjs';
import {comparisonPlan,countPlan} from '../src/core/gear.mjs';
import {parseProfile} from '../src/core/profile.mjs';
import {craftedItem,maximumUpgradeBudgets} from '../src/core/workshop.mjs';
import {folioSpell} from '../src/core/folio.mjs';
const load=name=>JSON.parse(readFileSync('resources/'+name+'.json'));
const catalog=load('data/customization'),metadata=load('data/items');
catalog.season=load('data/season');
const profile=readFileSync('resources/examples/warrior.simc','utf8');
test('Live talent graph reads class, spec, hero and choice ranks',()=>{
 const ch=parseProfile(profile,metadata),tree=talentGraph(ch.talents,ch);
 assert.equal(tree.hero,'Slayer');
 assert.deepEqual([1,2,3].map(t=>tree.nodes.filter(n=>n.tree===t&&n.rank).length),[31,28,14]);
 assert.equal(talentGraph(ch.talents.slice(0,-5),ch),null);
 assert.equal(talentGraph(ch.talents,{...ch,spec:'arms'}),null);
 assert.ok(tree.edges.length>100);
 const icons=load('icons/catalog');
 for(const rune of catalog.season.omniumFolio.rows.flatMap(r=>r.choices))assert.ok(icons.spells[folioSpell(rune.entry)]);
});
test('All 235 recipe eligibility groups, Spark counts and optional slots',()=>{
 const recipes=catalog.recipePresets;
 for(const [tier,n] of [['myth',98],['veteran',74],['gladiator',63]])
   assert.equal(recipes.itemIds.filter(i=>recipeDetails(metadata[i],tier,recipes).allowed).length,n);
 assert.deepEqual(recipeDetails(metadata[237842],'myth',recipes).costs,{274476:4,3446:80,3445:0,280562:0});
 assert.equal(recipeDetails(metadata[237834],'hero',recipes).costs[3445],80);
 assert.equal(recipeDetails(metadata[237834],'tidal',recipes).costs[274476],2);
 const spec={recipeTier:'myth',quality:5,slot:'wrist',stats:'32/36'};
 assert.throws(()=>craftedDirective(metadata[237834],{...spec,embellishment:'darkmoon_hunt'},catalog.season,recipes),/not supported/);
 assert.throws(()=>craftedDirective(metadata[237901],spec,catalog.season,recipes),/does not accept/);
 assert.equal(craftedDirective(metadata[237901],{...spec,recipeTier:'gladiator'},catalog.season,recipes).level,292);
});
test('Paired Max does not charge for the same ring twice',()=>{
 const p=profile.replace(/^finger1=.*$/m,'finger1=,id=159459,bonus_id=12849,ilevel=318');
 const ch=parseProfile(p,metadata),request={type:'topgear',profile:p};
 const normal=maximumUpgradeBudgets(ch,request,metadata,catalog);
 assert.ok(normal[3446]>0);
 assert.deepEqual(maximumUpgradeBudgets(ch,{...request,groupPairs:true},metadata,catalog),normal);
});
test('Equivalent custom consumables and picker combinations are measured once',async()=>{
 const request={type:'topgear',profile,selectionSemantics:'reference',consumableChoices:{food:['arcano_cutlets','felkissed_filet'],potion:['liquid_luster_2']},consumableVariants:['potion=liquid_luster_2;food=arcano_cutlets','food=disabled','food=disabled']};
 const plan=comparisonPlan(request,metadata,catalog.season.omniumFolio,catalog);
 assert.equal(await countPlan(plan),3);
 assert.equal([...plan.generate()].length,3);
});
test('Crest Max includes shared recipe costs only with material limits enabled',()=>{
 const ch=parseProfile(profile,metadata);
 const spec={itemId:237834,slot:'wrist',stats:'32/36',recipeTier:'myth',quality:5,token:'test'};
 const request={type:'topgear',profile,selection:{wrist:['crafted-test']}};
 const item=craftedItem(ch,spec,metadata,catalog);
 ch.items.push(item);
 const base=maximumUpgradeBudgets(ch,request,metadata,catalog);
 const max=maximumUpgradeBudgets(ch,{...request,craftPolicy:{enabled:true}},metadata,catalog);
 assert.equal(max[3446],(base[3446]||0)+80);
});

import {recraftSource,resolveRecraft} from '../src/core/crafting.mjs';
import {itemVariant,reviseItemVariant} from '../src/core/item-options.mjs';
import {SimulationService} from '../src/core/service.mjs';
import {createTestScratch} from './test-scratch.mjs';
import {resolve,join} from 'node:path';
const recraftProfile=profile.replace(/^wrists?=.*$/m,'wrist=,id=237834,gem_id=240900,bonus_id=12214/13695/12497/13751/14001/8960/12384/8793/13835/13696,crafted_stats=32/36,crafting_quality=5');
const character=parseProfile(recraftProfile,metadata);
const source=character.items.find(i=>i.slot==='wrist');
const proposal={sourceKey:source.key,itemId:source.id,recraft:{tier:'myth',quality:5,effect:'sunfire'},changes:{crafted_stats:'36/49'}};
test('Recrafting keeps sockets, identity and unrelated bonuses, replacing tier and optional lining',()=>{
 const copy=itemVariant(character,proposal,metadata,catalog);
 assert.equal(copy.physicalKey,source.key);
 assert.equal(copy.ilvl,331);
 assert.equal(copy.gems,'240900');
 assert.deepEqual(copy.craftCosts,{274476:0,3445:0,3446:80,280562:0});
 assert.deepEqual(copy.bonusIds.split('/').map(Number).sort(),[12214,13695,12497,13751,14001,8960,12385,8793,13836,13696].sort());
 assert.equal(recraftSource(source,catalog,true),null);
 assert.equal(recraftSource({...source,bonusIds:source.bonusIds+'/13836'},catalog),null);
 const regem=reviseItemVariant(character,copy,{...copy.changes,gem_id:'240890'},metadata,catalog);
 assert.deepEqual(regem.craftCosts,copy.craftCosts);
 assert.equal(regem.ilvl,331);
 assert.equal(regem.bonusIds,copy.bonusIds);
 assert.throws(()=>resolveRecraft(source,{...proposal.recraft,effect:'darkmoon_hunt'},catalog),/not available/);
 assert.throws(()=>resolveRecraft(source,{...proposal.recraft,costs:{3446:-1}},catalog),/whole numbers/);
 assert.throws(()=>resolveRecraft(source,{...proposal.recraft,tier:'tidal'},catalog),/tier and quality/);
});
test('Recraft budget distinguishes retained, replaced and prior-season materials',()=>{
 const keep=resolveRecraft(source,{tier:'hero',quality:5},catalog);
 assert.equal(keep.bonusIds,source.bonusIds);
 assert.equal(Object.values(keep.costs).reduce((a,b)=>a+b),0);
 const old={...source,bonusIds:source.bonusIds.replace('13751','12066').replace('13835','13621')};
 const updated=resolveRecraft(old,proposal.recraft,catalog);
 assert.equal(updated.costs[274476],2);
 assert.equal(updated.costs[3446],80);
 assert.doesNotMatch(updated.bonusIds,/12066|13621/);
 const copy=itemVariant(character,proposal,metadata,catalog);
 for(const n of [79,80]){
   const req={type:'topgear',profile:recraftProfile,compareCraftedStats:true,itemVariants:[proposal],selection:{wrist:[copy.key]},craftPolicy:{enabled:true},upgradePolicy:{budgets:{3446:n}}};
   const rows=[...comparisonPlan(req,metadata,catalog.season.omniumFolio,catalog).generate()];
   assert.equal(rows.length,n===79?0:36);
   // The fixture also carries a customizable off-hand, so each wrist pair
   // appears alongside all six independent off-hand combinations.
   if(n===80)assert.equal(new Set(rows.map(r=>r.items.find(i=>i.slot==='wrist').line)).size,6);
   assert.ok(rows.every(row=>row.craftCosts[3446]===80&&row.overrides.includes('13836')));
 }
});
test('Bundled engine resolves recrafted bracers at level 331',async t=>{
 const tmp=createTestScratch('recraft-native'),resourcesDir=resolve('resources'),manifest=load('engine/manifest');
 const service=new SimulationService({resourcesDir,dataDir:tmp.path,getEngine:()=>({...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)}),getSettings:()=>({threads:1,maxJobs:1,batchSize:100,timeoutMinutes:2})});
 t.after(async()=>{await service.shutdown();tmp.remove()});
 const copy=itemVariant(character,proposal,metadata,catalog);
 const native=await service.inspectGear(recraftProfile,copy.line);
 assert.equal(native.gear.wrist.ilevel,331);
 const job=await service.submit({type:'topgear',profile:recraftProfile,
   options:{iterations:25,targetError:0,fightLength:20,threads:1},
   itemVariants:[proposal],selection:{wrist:[copy.key]},
   craftPolicy:{enabled:true},upgradePolicy:{budgets:{3446:80}}});
 for(let i=0;i<1500;i++){
   const current=service.getJob(job.id);
   if(['completed','failed','cancelled'].includes(current.status)){
     assert.equal(current.status,'completed',current.error);
     const rows=current.result.comparisons;
     assert.equal(rows.length,1);
     assert.match(rows[0].overrides,/13836/);
     assert.match(rows[0].overrides,/crafted_stats=36\/49/);
     return;
   }
   await new Promise(r=>setTimeout(r,20));
 }
 assert.fail('Timed out waiting for recraft result');
});
test('All Live Spark recipes retain Tidal Sparks and replace Radiance Sparks',()=>{
 const recipes=catalog.recipePresets;
 let checked=0;
 for(const id of recipes.itemIds){
   const rule=recipeDetails(metadata[id],'myth',recipes);
   if(!rule.allowed)continue;
   for(const spark of [13751,12066]){
     const item={...metadata[id],bonusIds:spark+'/12497'};
     const result=resolveRecraft(item,{tier:'myth',quality:5},catalog);
     assert.equal(result.costs[274476],spark===13751?0:rule.sparks);
     assert.equal(result.costs[3446],rule.crests);
     assert.ok(result.bonusIds.split('/').includes('13836'));
   }
   checked++;
 }
 assert.equal(checked,98);
});

test('Early embellishment pruning allows a later replacement and matches the setup count',async()=>{
 const base=parseProfile(profile,metadata);
 const off=base.items.find(i=>i.slot==='off_hand'&&i.section==='Equipped');
 const plain={sourceKey:off.key,itemId:off.id,changes:{bonus_id:off.bonusIds.split('/').filter(n=>!['8960','13771'].includes(n)).join('/')}};
 const replacement=itemVariant(base,plain,metadata,catalog);
 const head={itemId:237832,slot:'head',stats:'32/36',recipeTier:'myth',quality:5,embellishment:'sunfire',token:'helm'};
 const request={type:'topgear',profile,craftedItems:[head],itemVariants:[plain],
   selection:{head:['crafted-helm'],off_hand:[off.key,replacement.key]}};
 const plan=comparisonPlan(request,metadata,catalog.season.omniumFolio,catalog);
 const rows=[...plan.generate()];
 assert.equal(rows.length,1);
 assert.equal(await countPlan(plan),1);
 assert.match(rows[0].overrides,/12385/);
 assert.match(rows[0].overrides,/off_hand=/);
 const blocked=comparisonPlan({...request,selection:{head:['crafted-helm']}},metadata,catalog.season.omniumFolio,catalog);
 assert.equal([...blocked.generate()].length,0);
});

test('Crest Max excludes over-limit crafts and respects the Catalyst charge slider',()=>{
 const ch=parseProfile(profile,metadata);
 const helm=ch.items.find(i=>i.slot==='head'&&i.section==='Equipped');
 const spec={itemId:237832,slot:'head',stats:'32/36',recipeTier:'myth',quality:5,embellishment:'sunfire',token:'expensive'};
 const extra=craftedItem(ch,spec,metadata,catalog);
 const tier={...helm,key:'converted',physicalKey:helm.key,catalystCost:1,craftCosts:{3446:555}};
 ch.items.push(extra,tier);
 const req={type:'topgear',profile,craftPolicy:{enabled:true}};
 const max=options=>maximumUpgradeBudgets(ch,{...req,...options},metadata,catalog);
 const original=max({});
 assert.deepEqual(max({selection:{head:[helm.key,extra.key]}}),original);
 const selection={head:[helm.key,tier.key]};
 assert.deepEqual(max({selection,catalystCharges:0}),original);
 assert.equal(max({selection,catalystCharges:1})[3446],(original[3446]||0)+555);
});

test('Eight embellished crafts are rejected before expansion of their 6^8 stat pairs',()=>{
 const request={type:'topgear',profile,selection:{},craftedItems:[],compareCraftedStats:true};
 const pieces={feet:237828,chest:237829,waist:237830,head:237832,legs:237833,wrist:237834,shoulder:237835,hands:237836};
 for(const [slot,itemId] of Object.entries(pieces)){
   request.craftedItems.push({slot,itemId,token:slot,stats:'32/36',quality:5,recipeTier:'myth',embellishment:'sunfire'});
   request.selection[slot]=['crafted-'+slot];
 }
 const plan=comparisonPlan(request,metadata,catalog.season.omniumFolio,catalog);
 let visits=0;
 const rows=[...plan.generate({checkpoint:()=>{
   assert.ok(++visits<1000,'Exceeded early rejection threshold');
   return false;
 }})];
 assert.equal(rows.length,0);
 assert.ok(visits>0);
});
