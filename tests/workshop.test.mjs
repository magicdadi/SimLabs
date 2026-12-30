import{craftedDirective}from'../src/core/crafting.mjs';
import{catalystChargeLimit,catalystTarget,exportedCatalystCharges}from'../src/core/catalyst.mjs';
import{searchedItem}from'../src/core/item-search.mjs';
import test from'node:test';import assert from'node:assert/strict';
import{readFileSync}from'node:fs';import{resolve,join}from'node:path';
import{SimulationService}from'../src/core/service.mjs';
import{craftedItem,gemRules,statDistributions,parseUpgradeExport,maximumUpgradeBudgets,upgradeAlternatives}from'../src/core/workshop.mjs';
import{comparisonPlan,validateEquipment}from'../src/core/gear.mjs';
import{itemVariant}from'../src/core/item-options.mjs';
import{expandEnchants}from'../src/core/enhancement-options.mjs';
import{itemTooltipModel}from'../src/core/item-tooltip.mjs';
import{usableSlots,CLASS_IDS}from'../src/core/loot-filter.mjs';
import{PreviewWorker}from'../src/main/preview.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8')),resourcesDir=resolve('resources'),manifest=read('resources/engine/manifest.json'),engine={...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)};
const catalog=read('resources/data/customization.json');catalog.season=read('resources/data/season.json');
const profile=readFileSync('resources/examples/warrior.simc','utf8'),settings={threads:1,maxJobs:1,batchSize:100,timeoutMinutes:2},options={iterations:60,targetError:0,fightLength:30,threads:1,varyCombatLength:0,seed:76543};
const service=new SimulationService({dataDir:resolve('.test-output/workshop-'+Date.now()),resourcesDir,getEngine:()=>engine,getSettings:()=>settings});

test('Verified Spellthread and Armor Kit scroll ranks reach native variants and item tooltips',async()=>{
  const verified=catalog.enchantScrollVerification;
  assert.equal(verified.build,manifest.gameVersion);
  assert.equal(verified.engineCommit,manifest.commit);
  assert.deepEqual(Object.entries(verified.verified).map(([id,row])=>[+id,row.itemId,row.rank]),[
    [7934,240094,1],[7935,240133,2],[7936,240154,1],[7937,240155,2],
    [8158,244640,1],[8159,244641,2],[8160,244644,1],[8161,244645,2],
    [8162,244642,1],[8163,244643,2],
  ]);
  const imported=profile.replace(/^(legs=.*),enchant_id=\d+/m,'$1');
  const ids=Object.keys(verified.verified).map(Number);
  const job=await run({type:'topgear',profile:imported,enhancementPolicy:{replaceExisting:true},enchantChoices:{legs:ids}});
  assert.equal(job.result.comparisons.length,10);
  assert.deepEqual(new Set(job.result.comparisons.map(row=>Number(row.items.find(item=>item.slot==='legs')?.enchant))),new Set(ids));
  for(const row of job.result.comparisons){
    const legs=row.items.find(item=>item.slot==='legs');
    const proof=verified.verified[legs.enchant];
    const tooltip=itemTooltipModel(legs,catalog);
    assert.equal(tooltip.enchant.itemId,proof.itemId);
    assert.equal(tooltip.enchant.rank,proof.rank);
    assert.equal(catalog.enchants.find(enchant=>enchant.id===proof.enchantId).exactScrollRank,true);
  }
});

test('Enchant comparisons use compatible item classes and subclasses and validate explicit edits',async()=>{
  const character=service.parseProfile(profile);
  const weapon=character.items.find(item=>item.slot==='main_hand');
  const request={type:'topgear',profile,enhancementPolicy:{replaceExisting:true},enchantChoices:{main_hand:[3607,8688]}};
  const plan=comparisonPlan(request,service.metadata,catalog.season.omniumFolio,catalog);
  const rows=[...plan.generate()];
  assert.equal(rows.length,1);
  assert.match(rows[0].overrides,/enchant_id=8688/);
  assert.doesNotMatch(rows[0].overrides,/enchant_id=3607/);
  assert.throws(()=>itemVariant(character,{sourceKey:weapon.key,changes:{enchant_id:'3607'}},service.metadata,catalog),/cannot be used on/);
  const bow={...service.metadata[268207],key:'bow',slot:'main_hand',ilvl:120,line:'main_hand=,id=268207,ilevel=120'};
  const hunter={class:'hunter',spec:'marksmanship',items:[bow]};
  const ranged=expandEnchants(bow,'main_hand',{...request,enchantChoices:{main_hand:[3607]}},hunter,service.metadata,catalog);
  assert.equal(ranged.length,1);
  assert.equal(ranged[0].enchant,'3607');
  assert.deepEqual(expandEnchants(weapon,'main_hand',{...request,enchantChoices:{main_hand:[3607]}},character,service.metadata,catalog),[weapon]);
  const job=await run(request);
  assert.equal(job.result.comparisons.length,1);
  assert.match(job.result.comparisons[0].overrides,/enchant_id=8688/);
});

test('Weapon watermarks use the proven pair in both hands and preserve one shared crest budget',async()=>{
  const oneHand=profile.replace(/^main_hand=.*$/m,'main_hand=,id=268208,bonus_id=12849,ilevel=318')
    .replace(/^off_hand=.*$/m,'off_hand=,id=251218,bonus_id=12849,ilevel=318');
  const p=oneHand+'\n# slot_high_watermarks=14:334:334/15:324:334\n';
  const request={type:'topgear',profile:p,upgradePolicy:{enabled:true,budgets:{3446:20}}};
  const job=await run(request);
  const rows=job.result.comparisons;
  assert.equal(rows.length,14);
  for(const slot of ['main_hand','off_hand']){
    assert.ok(rows.some(row=>row.items.length===1&&row.items[0].slot===slot&&row.items[0].ilvl===324&&row.upgradeCosts[3446]===0));
    assert.ok(rows.some(row=>row.items.length===1&&row.items[0].slot===slot&&row.items[0].ilvl===328&&row.upgradeCosts[3446]===20));
  }
  assert.ok(rows.every(row=>row.upgradeCosts[3446]<=20&&row.items.filter(item=>item.ilvl===328).length<=1));
  const count=(marks,budgets={})=>[...comparisonPlan({...request,profile:oneHand+'\n# slot_high_watermarks='+marks+'\n',
    upgradePolicy:{enabled:true,budgets}},service.metadata,catalog.season.omniumFolio,catalog).generate()].length;
  assert.equal(count('14:334:334'),0);
  assert.equal(count('14:334:334/15:0:334'),0);
  assert.equal(count('12:331:334/14:334:334'),24);
  assert.equal(count('13:331:334/16:324:334'),8);
  assert.equal(count('14:334:334/15:334:334'),35);
});

test('Main-hand-only weapons and shields use their own marks; a one-hand pair does not make a two-hander free',()=>{
  const p=profile.replace(/^spec=fury$/m,'spec=protection')
    .replace(/^main_hand=.*$/m,'main_hand=,id=268209,bonus_id=12849,ilevel=318')
    .replace(/^off_hand=.*$/m,'off_hand=,id=268262,bonus_id=12849,ilevel=318')
    +'\n# slot_high_watermarks=12:0:334/13:328:334/14:334:334/15:321:334/16:324:334\n';
  const character=service.parseProfile(p);
  const request={profile:p,upgradePolicy:{enabled:true,budgets:{}}};
  const upgrades=(ch,slot)=>upgradeAlternatives(ch.items.find(item=>item.slot===slot),slot,request,ch,service.metadata,catalog).map(item=>item.ilvl);
  assert.deepEqual(upgrades(character,'main_hand'),[318,321,324,328]);
  assert.deepEqual(upgrades(character,'off_hand'),[318,321,324]);
  const twoHand=service.parseProfile(p.replace(/^main_hand=.*$/m,'main_hand=,id=268198,bonus_id=12849,ilevel=318'));
  assert.deepEqual(upgrades(twoHand,'main_hand'),[318]);
  const generic=service.parseProfile(p.replace(/^main_hand=.*$/m,'main_hand=,id=268208,bonus_id=12849,ilevel=318'));
  assert.deepEqual(upgrades(generic,'main_hand'),[318,321,324,328,331,334]);
});

test('Mixed addon balances and distinct crest watermarks feed the same Top Gear budget',()=>{
  const exported=[
    '# upgrade_currencies=c:3446:20/i:274476:3/i:280562:12/i:3446:99/c:280562:99',
    '# slot_high_watermarks=0:321:334/9::334/10:328:331/17:334:334',
    '# upgrade_achievements=62416/0'
  ].join('\r\n');
  const p=profile.replace(/^head=.*$/m,'head=,id=271456,bonus_id=12849,ilevel=318')+'\r\n'+exported;
  const balances=parseUpgradeExport(p);
  assert.deepEqual(balances.balances,{3446:20,274476:3,280562:12});
  assert.equal(balances.watermarks.head,321);
  assert.equal(balances.accountWatermarks.head,334);
  assert.equal(balances.watermarks.finger2,undefined);
  assert.equal(balances.accountWatermarks.finger2,334);
  assert.equal(balances.rawWatermarks[17],undefined);
  assert.deepEqual([...balances.achievements],[62416]);
  const request={type:'topgear',profile:p,upgradePolicy:{enabled:true}};
  const rows=[...comparisonPlan(request,service.metadata,catalog.season.omniumFolio,catalog).generate()];
  assert.deepEqual(rows.map(row=>[row.items[0].ilvl,row.upgradeCosts[3446]]),[[321,0],[324,10],[328,20]]);
  const noAchievement=p.replace(/^# upgrade_achievements=.*$/m,'');
  const noDiscount=[...comparisonPlan({...request,profile:noAchievement},service.metadata,catalog.season.omniumFolio,catalog).generate()];
  assert.deepEqual(noDiscount.map(row=>[row.items[0].ilvl,row.upgradeCosts[3446]]),[[321,0],[324,20]]);
  const rings=profile.replace(/^finger1=.*$/m,'finger1=,id=159459,bonus_id=12849,ilevel=318')
    .replace(/^finger2=.*$/m,'finger2=,id=252258,bonus_id=12849,ilevel=318')
    +'\n# slot_high_watermarks=9:328:334\n';
  const ringRows=[...comparisonPlan({...request,profile:rings,upgradePolicy:{enabled:true,budgets:{}}},service.metadata,catalog.season.omniumFolio,catalog).generate()];
  assert.equal(ringRows.length,15);
  assert.ok(ringRows.some(row=>row.items.length===2));
  assert.ok(ringRows.every(row=>row.upgradeCosts[3446]===0&&row.items.every(item=>item.ilvl<=328)));
  const ranks=Object.values(catalog.upgrades).filter(rank=>rank.level>1);
  assert.equal(ranks.length,25);
  for(const rank of ranks){
    const id=catalog.season.upgradeCrests[rank.name];
    assert.ok(rank.costs.length===1&&rank.costs[0].mask_inv_type===0&&rank.costs[0].flags===0);
    assert.deepEqual(rank.costs[0].amounts.map(cost=>[cost.currencyId,cost.amount]),[[id,20]]);
    assert.ok(rank.highWatermarkDiscounts.some(discount=>discount.id===id&&discount.scaling===0&&!discount.accountWide));
  }
});

test('Max All includes an upgradeable selection in a previously empty slot',async()=>{
  const p=profile.replace(/^head=.*\r?\n/m,'')+'\n### Gear from Bags\n# head=,id=271456,bonus_id=12849,ilevel=318\n';
  const character=service.parseProfile(p);
  assert.equal(character.equipped.head,undefined);
  const head=character.items.find(item=>item.slot==='head');
  const request={type:'topgear',profile:p,selection:{head:[head.key]}};
  const budgets=maximumUpgradeBudgets(character,request,service.metadata,catalog);
  assert.equal(budgets[3446],100);
  const result=await run({...request,upgradePolicy:{enabled:true,budgets}});
  assert.equal(result.result.comparisons.length,6);
  assert.ok(result.result.comparisons.some(row=>row.upgradeCosts[3446]===100&&row.overrides.includes('ilevel=334')));
});

test('Catalyst alternatives preserve native source stats, upgrades and supported cantrip bonuses',async()=>{
  const p=profile.replace(/^chest=.*$/m,'chest=,id=268222,ilevel=331,bonus_id=12853')+'\n# catalyst_currencies=3465:1\n';
  const character=service.parseProfile(p);
  const chest=character.items.find(item=>item.slot==='chest');
  const legs=character.items.find(item=>item.slot==='legs');
  const chestSpec={sourceKey:chest.key,itemId:271459,catalyst:true,changes:{}};
  const legsSpec={sourceKey:legs.key,itemId:271455,catalyst:true,changes:{}};
  const copy=spec=>itemVariant(character,spec,service.metadata,catalog);
  const convertedChest=copy(chestSpec);
  const convertedLegs=copy(legsSpec);
  assert.equal(convertedChest.ilvl,331);
  assert.equal(convertedChest.catalystCost,1);
  assert.match(convertedChest.line,/redirected_base_stats=268222/);
  assert.equal(convertedLegs.enchant,legs.enchant);
  assert.equal(convertedLegs.ilvl,344);
  assert.equal(convertedLegs.bonusIds,legs.bonusIds);
  assert.deepEqual(catalystTarget(legs,character,catalog),{target:271455,level:344});
  assert.equal(catalystTarget({...legs,bonusIds:legs.bonusIds+'/13709'},character,catalog),null);
  assert.equal(catalystTarget({...legs,variant:true},character,catalog),null);
  assert.throws(()=>copy({...chestSpec,itemId:249955}),/no supported Catalyst conversion/);
  assert.throws(()=>itemVariant(character,chestSpec,service.metadata,catalog,true),/no supported Catalyst conversion/);
  for(const [original,converted] of [[chest,convertedChest],[legs,convertedLegs]]){
    const source=(await service.inspectGear(p,original.line)).gear[original.slot];
    const target=(await service.inspectGear(p,converted.line)).gear[original.slot];
    const stats=({name,encoded_item,...stats})=>stats;
    assert.deepEqual(stats(target),stats(source));
  }
  const request={type:'topgear',profile:p,itemVariants:[chestSpec,legsSpec],
    upgradePolicy:{enabled:true,budgets:{3446:20}},
    enchantChoices:{chest:[7987]},
    selection:{chest:[chest.key,convertedChest.key],legs:[legs.key,convertedLegs.key]}};
  const result=await run(request);
  const alternatives=result.result.comparisons;
  assert.ok(alternatives.some(row=>row.overrides.includes('id=271459,ilevel=334,bonus_id=12854')
    &&row.overrides.includes('redirected_base_stats=268222')));
  assert.ok(alternatives.some(row=>row.overrides.includes('id=271455,bonus_id=13335/13708/13848')
    &&row.overrides.includes('redirected_base_stats=271878')));
  assert.ok(alternatives.some(row=>row.overrides.includes('redirected_base_stats=268222,enchant_id=7987')));
  assert.ok(alternatives.every(row=>row.items.filter(item=>item.catalyst).length<=1));
});

test('Top Gear applies the current exported Catalyst balance with a manual override',()=>{
  const exportWith=value=>profile+'\n# catalyst_currencies=3269:5/3465:'+value+'\n';
  assert.equal(catalystChargeLimit(catalog.season),8);
  assert.equal(exportedCatalystCharges(exportWith(0),catalog.season),0);
  assert.equal(exportedCatalystCharges(exportWith(8),catalog.season),8);
  assert.equal(exportedCatalystCharges(exportWith(9),catalog.season),null);
  assert.equal(exportedCatalystCharges(profile+'\n# catalyst_currencies=3269:5\n',catalog.season),null);
  const origin=service.metadata[268222];
  assert.ok(origin&&!origin.setId);
  const withChest=value=>exportWith(value).replace(/^chest=.*$/m,'chest=,id=268222,ilevel=334');
  const p=withChest(8);
  const source=service.parseProfile(p).items.find(item=>item.slot==='chest');
  const spec={sourceKey:source.key,itemId:271459,changes:{ilevel:'334'}};
  const alternative=itemVariant(service.parseProfile(p),spec,service.metadata);
  const request={type:'topgear',profile:p,itemVariants:[spec],selection:{chest:[source.key,alternative.key]}};
  const sets=request=>[...comparisonPlan(request,service.metadata,catalog.season.omniumFolio,catalog).generate()];
  assert.equal(sets(request).length,1);
  assert.equal(sets({...request,catalystCharges:8}).length,1);
  assert.equal(sets({...request,catalystCharges:0}).length,0);
  assert.equal(sets({...request,profile:withChest(0)}).length,0);
  assert.throws(()=>sets({...request,catalystCharges:9}),/between 0 and 8/);
});
async function run(request){const job=await service.submit({profile,options,...request});for(let i=0;i<4000;i++){const current=service.getJob(job.id);if(['completed','failed','cancelled'].includes(current.status)){assert.equal(current.status,'completed',current.error);return current;}await new Promise(r=>setTimeout(r,25));}throw Error('Timed out');}
test('Crafted catalog contains real recipes with slot, armor and weapon restrictions',()=>{assert.equal(catalog.crafted.length,106);const cloth=catalog.crafted.find(i=>i.classId===4&&i.subclassId===1&&[5,20].includes(i.invType));assert.equal(usableSlots(cloth,CLASS_IDS.warrior,'warrior_fury'),null);assert.ok(usableSlots(cloth,CLASS_IDS.mage,'mage_frost').includes('chest'));const c=service.parseProfile(profile);assert.throws(()=>craftedItem(c,{itemId:cloth.id,slot:'chest',stats:'32/36',ilvl:331,quality:5},service.metadata,catalog),/cannot be equipped/);});
test('Created crafted piece and named recraft stats resolve real native item ratings',async()=>{const c=service.parseProfile(profile),spec={itemId:237834,slot:'wrist',stats:'32/40',ilvl:331,quality:5,token:'acceptance-crafted'};const item=craftedItem(c,spec,service.metadata,catalog);const job=await run({type:'topgear',craftedItems:[spec],selection:{wrist:[item.key]}});assert.equal(job.result.comparisons.length,1);assert.match(job.result.comparisons[0].overrides,/crafted_stats=32\/40/);const stats=await service.inspectGear(profile,item.line);assert.ok(stats.gear.wrist.crit_rating>0&&stats.gear.wrist.versatility_rating>0);c.items.push(item);const recraft=itemVariant(c,{sourceKey:item.key,itemId:item.id,changes:{crafted_stats:'36/49'}},service.metadata);const changed=await service.inspectGear(profile,recraft.line);assert.ok(changed.gear.wrist.haste_rating>0&&changed.gear.wrist.mastery_rating>0);assert.equal(changed.gear.wrist.crit_rating||0,0);});
test('Crafted stat comparisons expand supported pieces and preserve physical identities',()=>{const plan=comparisonPlan({type:'topgear',profile,compareCraftedStats:true},service.metadata,catalog.season.omniumFolio,catalog),rows=[...plan.generate()];assert.ok(rows.length>=5);assert.ok(rows.some(r=>r.overrides.includes('crafted_stats=32/40')));for(const row of rows){const keys=row.items.map(i=>i.physicalKey||i.key);assert.equal(new Set(keys).size,keys.length);}});
const tracked=profile.replace(/^head=.*$/m,'head=,id=271456,bonus_id=12849,ilevel=318').replace(/^chest=.*$/m,'chest=,id=271459,bonus_id=12849,ilevel=318');
test('Crest planning measures affordable combinations and never spends a shared budget twice',async()=>{const job=await run({type:'topgear',profile:tracked,upgradePolicy:{enabled:true,budgets:{3446:20}}});assert.equal(job.result.comparisons.length,2);for(const row of job.result.comparisons){assert.equal(row.upgradeCosts[3446],20);assert.equal(row.items.length,1);assert.match(row.overrides,/ilevel=321/);assert.match(row.overrides,/12850/);}});
test('Exported balances, character watermarks and earned discounts affect upgrade feasibility',()=>{const p=tracked+'\n# upgrade_currencies=c:3446:10\n# upgrade_achievements=62416\n';const rows=[...comparisonPlan({type:'topgear',profile:p,upgradePolicy:{enabled:true}},service.metadata,catalog.season.omniumFolio,catalog).generate()];assert.equal(rows.length,2);assert.ok(rows.every(r=>r.upgradeCosts[3446]===10));const free=tracked+'\n# slot_high_watermarks=0:334:334\n';const freeRows=[...comparisonPlan({type:'topgear',profile:free,upgradePolicy:{enabled:true,budgets:{}}},service.metadata,catalog.season.omniumFolio,catalog).generate()];assert.equal(freeRows.length,5);assert.ok(freeRows.every(r=>r.upgradeCosts[3446]===0));assert.equal(parseUpgradeExport(p).balances[3446],10);});
test('Diamond Always Use and Only Max Colors enforce feasible distinct gem colors',()=>{const ids=[240967,240890,240898],metadata=service.metadata,original={key:'ring',gems:'0/0/0'},character={items:[original]},request={gemChoices:{all:ids},enhancementPolicy:{replaceExisting:true,alwaysUse:true,onlyMaxColors:true}};const eq=gemIds=>({finger1:{key:'modified',sourceKey:'ring',gems:gemIds.join('/'),gemDetails:gemIds.map(id=>metadata[id])}});assert.equal(gemRules(eq([240967,240890,240890]),request,character,metadata),false);assert.equal(gemRules(eq([240967,240890,240898]),request,character,metadata),true);assert.equal(gemRules(eq([240890,240898,240898]),request,character,metadata),false);});
test('Stat grids preserve the total rating and reject runaway or invalid searches',()=>{const rows=statDistributions({total:300,step:100});assert.equal(rows.length,20);assert.ok(rows.every(row=>Object.values(row).reduce((a,b)=>a+b,0)===300));assert.throws(()=>statDistributions({total:10000,step:1}),/5,000/);assert.throws(()=>statDistributions({total:100,step:10,minimum:{crit:101}}),/exceed/);});
test('Stat optimizer executes every rating distribution as a native profileset, including zero ratings',async()=>{const job=await run({type:'optimize',statSearch:{total:300,step:100}});assert.equal(job.result.comparisons.length,20);assert.ok(job.result.comparisons.every(r=>r.dps>0&&Object.values(r.statDistribution).reduce((a,b)=>a+b,0)===300));assert.ok(job.result.comparisons.some(r=>r.overrides.includes('gear_crit_rating=0')));assert.ok(job.result.gearRatings.crit>0);});
test('Runtime predictions use a real local calibration and scale with configuration count',async()=>{const request={type:'topgear',profile:profile+'\n# unique runtime acceptance\n',options};const a=await service.estimate(request,5),b=await service.estimate(request,50);assert.ok(a.lowSeconds>0&&a.highSeconds>=a.lowSeconds);assert.ok(b.highSeconds>a.highSeconds);assert.equal(a.source,'Short calibration on this computer');assert.equal(service.inspectProcesses.size,0);});
test('Preflight worker returns exact counts and reuses the selection when only precision changes',async()=>{const worker=new PreviewWorker(resourcesDir);try{const request={type:'topgear',profile,options,selectionSemantics:'reference',consumableChoices:{flask:['flask_of_the_shattered_sun_2','flask_of_the_magisters_2']}};const a=await worker.preview(request,resolve('resources/data/loot.json'));assert.equal(a.count,2);const b=await worker.preview({...request,options:{...options,iterations:10000}},resolve('resources/data/loot.json'));assert.deepEqual(a,b);assert.equal(worker.pending.size,0);}finally{await worker.close();}});
test('Gem stat labels, ranked enchant scrolls and native action icons are bundled',()=>{assert.equal(catalog.gems.find(g=>g.id===240890).statLabel,'16 Haste & 7 Crit');assert.equal(catalog.enchants.find(e=>e.id===8039).itemId,244029);const icons=read('resources/icons/spells.json');assert.ok(Object.keys(icons.ids).length>300);assert.ok(icons.ids[icons.names.bloodthirst]);});


test('Currency Max supplies the full selected-gear upgrade cost and all ranks remain native comparisons',async()=>{const character=service.parseProfile(tracked),request={type:'topgear',profile:tracked},maximum=maximumUpgradeBudgets(character,request,service.metadata,catalog);assert.equal(maximum[3446],200);const job=await run({...request,upgradePolicy:{enabled:true,budgets:maximum}});assert.equal(job.result.comparisons.length,35);assert.ok(job.result.comparisons.some(r=>r.upgradeCosts[3446]===200));});
test('Seasonal search levels and catalyst charge selections constrain actual candidate generation',()=>{const character=service.parseProfile(profile);assert.throws(()=>craftedItem(character,{itemId:237834,slot:'wrist',stats:'32/36',ilvl:320,quality:5,seasonalOnly:true},service.metadata,catalog),/seasonal/);const base=Object.values(service.metadata).find(i=>i.classId===4&&i.subclassId===4&&i.invType===1&&i.expansion===11&&i.quality>=3&&!i.setId);assert.ok(base);const p=profile.replace(/^head=.*$/m,`head=,id=${base.id},ilevel=318`),c=service.parseProfile(p),original=c.items.find(i=>i.slot==='head'),spec={sourceKey:original.key,itemId:271456,changes:{ilevel:'318'}},variant=itemVariant(c,spec,service.metadata);assert.equal(variant.catalystCost,1);const request={type:'topgear',profile:p,itemVariants:[spec],selection:{head:[original.key,variant.key]}};assert.equal([...comparisonPlan({...request,catalystCharges:0},service.metadata,catalog.season.omniumFolio,catalog).generate()].length,0);assert.equal([...comparisonPlan({...request,catalystCharges:1},service.metadata,catalog.season.omniumFolio,catalog).generate()].length,1);});

test('Crafted previews use the same quality, stat pair and effect as the native candidate',async()=>{
 const character=service.parseProfile(profile),metadata=service.metadata;
 const spec={itemId:237834,slot:'wrist',stats:'32/40',ilvl:331,quality:5,embellishment:'arcanoweave',token:'effect-acceptance'};
 const preview=craftedDirective(metadata[spec.itemId],spec,catalog.season);
 const candidate=searchedItem(character,spec,metadata,catalog);
 assert.equal(candidate.line,preview.line);
 assert.match(candidate.line,/crafting_quality=5,crafted_stats=32\/40,bonus_id=8960\/12384/);
 const report=await run({type:'topgear',craftedItems:[spec],selection:{wrist:[candidate.key]}});
 assert.equal(report.result.comparisons.length,1);
 assert.ok(report.result.comparisons[0].overrides.includes(candidate.line));
 assert.throws(()=>itemVariant(character,{sourceKey:character.items.find(item=>item.slot==='head').key,changes:{crafted_stats:'32/40'}},metadata),/fixed stats/);
});

test('Native recipe bonus tiers resolve the selected quality and item level',async()=>{
 const character=service.parseProfile(profile),metadata=service.metadata;
 const rows=[['tidal',1,292],['hero',3,311],['myth',5,331]].map(([recipeTier,quality,level])=>{
  const spec={itemId:237834,slot:'wrist',stats:'32/40',recipeTier,quality,seasonalOnly:true,token:'recipe-'+recipeTier};
  const candidate=searchedItem(character,spec,metadata,catalog);
  assert.equal(candidate.ilvl,level);
  assert.doesNotMatch(candidate.line,/,ilevel=/);
  return {spec,candidate,level};
 });
 for(const {candidate,level} of rows){
  const native=await service.inspectGear(profile,candidate.line);
  assert.equal(native.gear.wrist.ilevel,level);
 }
 const job=await run({type:'topgear',craftedItems:rows.map(row=>row.spec),selection:{wrist:rows.map(row=>row.candidate.key)}});
 assert.equal(job.result.comparisons.length,3);
 assert.ok(rows.every(({candidate})=>job.result.comparisons.some(row=>row.overrides.includes(candidate.line))));
 assert.throws(()=>searchedItem(character,{...rows[0].spec,ptr:true},metadata,catalog),/Live catalog/);
 assert.throws(()=>searchedItem(character,{...rows[0].spec,itemId:251126,slot:'head'},metadata,catalog),/no verified recipe preset/);
});

test('Crafts share the available Spark, Venomstone and crest pools across the complete setup',async()=>{
 const base=profile.replace(/^head=.*$/m,'head=,id=271456,bonus_id=12849,ilevel=318');
 const character=service.parseProfile(base),metadata=service.metadata;
 const costs={274476:1,3445:0,3446:20,280562:1};
 const craftedItems=[
  {itemId:237834,slot:'wrist',stats:'32/40',ilvl:331,quality:5,token:'budget-wrist',craftCosts:costs},
  {itemId:237828,slot:'feet',stats:'36/49',ilvl:331,quality:5,token:'budget-feet',craftCosts:costs},
 ];
 const selection=Object.fromEntries(craftedItems.map(spec=>[spec.slot,[character.items.find(item=>item.slot===spec.slot).key,'crafted-'+spec.token]]));
 const request={type:'topgear',profile:base,craftedItems,selection,craftPolicy:{enabled:true},upgradePolicy:{enabled:true,budgets:costs}};
 const planned=[...comparisonPlan(request,metadata,catalog.season.omniumFolio,catalog).generate()];
 assert.equal(planned.length,3);
 assert.equal(planned.filter(row=>row.craftCosts[274476]===1).length,2);
 assert.equal(planned.filter(row=>row.upgradeCosts[3446]===20).length,1);
 assert.ok(planned.every(row=>(row.upgradeCosts[3446]||0)+(row.craftCosts[3446]||0)<=20));
 for(const id of [274476,280562]){
  const short={...request,upgradePolicy:{enabled:true,budgets:{...costs,[id]:0}}};
  assert.equal([...comparisonPlan(short,metadata,catalog.season.omniumFolio,catalog).generate()].length,1);
 }
 const unknown={...request,craftedItems:craftedItems.map(({craftCosts,...spec})=>spec)};
 assert.equal([...comparisonPlan(unknown,metadata,catalog.season.omniumFolio,catalog).generate()].length,1);
 const job=await run(request);
 assert.equal(job.result.comparisons.length,3);
 assert.equal(job.result.comparisons.filter(row=>row.craftCosts[274476]===1).length,2);
});

test('Ordinary and outdoor embellishments have separate caps without counting the same category twice',()=>{
 const character=service.parseProfile(profile),base={};
 for(const slot of ['head','chest','legs','feet','hands']){
  base[slot]={...character.items.find(item=>item.slot===slot),bonusIds:''};
 }
 base.head.bonusIds='8960';
 base.head.limitCategory=512;
 base.head.limitCount=2;
 base.chest.bonusIds='8960';
 base.legs.bonusIds='13555';
 assert.deepEqual(validateEquipment(base,character),[]);
 base.feet.bonusIds='13555';
 assert.match(validateEquipment(base,character).join(' '),/one outdoor embellished/);
 base.hands.bonusIds='8960';
 assert.match(validateEquipment(base,character).join(' '),/two embellished/);
});
