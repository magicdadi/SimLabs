import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dropSelectionKey,selectDrops} from '../src/core/drop-selection.mjs';
import {applicableDropSlots} from '../src/core/loot-filter.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../resources/data/'+name,import.meta.url)));
const loot=read('loot.json'),season=read('season.json');
const choose=config=>selectDrops({category:'raids',difficulty:'Mythic',reward:'drop',...config},loot,season);
test('PvP vendor pools use PvE rewards and keep battlefield scaling out of native inputs',()=>{
 for(const [category,count,level,cap,scaling,bonus] of [
  ['pvp-1',289,292,308,344,12833],['pvp-2',64,279,295,331,12825],['pvp-3',106,263,263,331,13650]
 ]){
  const rows=choose({category});
  assert.equal(rows.length,count);
  assert.equal(new Set(rows.map(row=>row.id)).size,count);
  assert.ok(rows.every(row=>row.ilvl===level&&row.pvpLevel===scaling&&row.upgradeCap===cap&&row.line.endsWith(`bonus_id=${bonus},ilevel=${level}`)));
  assert.ok(choose({category,itemLevel:344}).every(row=>row.ilvl===cap));
  const excluded=rows[0].id;
  assert.ok(!choose({category,excludedIds:[excluded]}).some(row=>row.id===excluded));
 }
 const fury={class:'warrior',spec:'fury'};
 const cloth=choose({category:'pvp-3'}).find(row=>row.classId===4&&row.subclassId===1);
 assert.deepEqual(applicableDropSlots(cloth,fury,{includeOffSpec:true}),[]);
 assert.ok(choose({category:'pvp-1'}).some(row=>row.lootSpecs?.length));
});
test('Delve reward tiers use separate Coffer, Trove and weekly Vault levels',()=>{
 const cfg={category:'delves'};
 for(const [delveChannel,rows] of [
  ['coffer',[[1,266,282],[4,276,282],[5,279,295],[6,282,295],[7,292,308],[11,295,308]]],
  ['trove',[[4,282,295],[6,295,308],[7,302,308],[8,305,321],[11,305,321]]]
 ]){
  for(const [delveTier,level,cap] of rows){
   const options={...cfg,delveTier,delveChannel};
   assert.ok(choose(options).every(row=>row.ilvl===level&&row.upgradeCap===cap&&row.line.includes('bonus_id=')&&!row.boss));
   assert.ok(choose({...options,itemLevel:'max'}).every(row=>row.ilvl===cap));
  }
 }
 assert.throws(()=>choose({...cfg,delveChannel:'trove',delveTier:3}),/available Delve reward and tier/);
 assert.deepEqual(choose({...cfg,delveTrack:'Champion'}),choose({...cfg,delveChannel:'coffer',delveTier:8}));
 assert.ok(choose({...cfg,reward:'vault',worldTier:4,delveChannel:'trove',delveTier:11}).every(row=>row.ilvl===289));
});
test('Nightmare Prey distinguishes the Hero Chest, Voidcore rewards and Venomforging',()=>{
 const cfg={category:'prey',preyDifficulty:'Nightmare'};
 const chest=choose({...cfg,reward:'heroChest'});
 const bonus=choose({...cfg,reward:'preyBonus'});
 assert.deepEqual(bonus.map(row=>row.id),chest.map(row=>row.id));
 assert.ok(chest.every(row=>row.ilvl===305&&!row.bonusRoll));
 assert.ok(bonus.every(row=>row.ilvl===305&&row.bonusRoll&&row.rewardSource==='Nightmare Prey bonus roll'));
 assert.throws(()=>choose({...cfg,preyDifficulty:'Hard',reward:'preyBonus'}),/Nightmare hunt/);
 assert.throws(()=>choose({...cfg,reward:'venomforged'}),/Hero-track/);
 const forged=choose({...cfg,reward:'venomforged',difficulty:'Heroic',itemLevel:344});
 assert.ok(forged.some(row=>row.id===275530));
 assert.ok(forged.every(row=>row.ilvl===328&&row.upgradeCap===328&&row.venomforged&&row.line.endsWith('bonus_id=12848,ilevel=328')));
 assert.ok(forged.every(row=>['neck','main_hand','off_hand','trinket1'].includes(row.slot)));
});
test('Tidebound Grotto uses the published World and raid difficulty rewards',()=>{
 const config={category:'raid',instance:'The Tidebound Grotto'};
 for(const [difficulty,level,bonus] of [['LFR',279,12825],['Normal',292,12833],['Heroic',305,12841],['Mythic',318,12849]]){
  const rows=choose({...config,difficulty});
  assert.equal(rows.length,12);
  assert.ok(rows.every(row=>row.ilvl===level&&row.line.endsWith(`bonus_id=${bonus},ilevel=${level}`)));
  assert.ok(rows.every(row=>row.difficulty===(difficulty==='LFR'?'World':difficulty)));
 }
 assert.ok(choose({...config,difficulty:'LFR',reward:'vault'}).every(row=>row.ilvl===292));
 assert.ok(choose({...config,difficulty:'Mythic',reward:'vault'}).every(row=>row.ilvl===334));
});
test('Dungeon reward rules distinguish Mythic 0, keystones and weekly Vault rewards',()=>{
 const config={category:'mythic',instance:'Ruby Life Pools'};
 const mythic=choose({...config,keystone:0});
 assert.ok(mythic.every(row=>row.difficulty==='Mythic 0'&&row.ilvl===292&&row.upgradeCap===308));
 assert.throws(()=>choose({...config,category:'bonus',keystone:0}),/require a Mythic\+ keystone/);
 assert.ok(choose({category:'bonus',keystone:0}).every(row=>row.sourceKind==='raid'));
 for(const [keystone,direct,vault] of [[2,295,305],[5,302,308],[7,305,315],[10,311,318],[18,311,318]]){
  assert.ok(choose({...config,keystone}).every(row=>row.ilvl===direct));
  const weekly=choose({...config,keystone,reward:'vault'});
  assert.ok(weekly.every(row=>row.ilvl===vault&&row.rewardSource==='Great Vault'&&!row.boss));
  assert.ok(choose({...config,category:'bonus',keystone}).every(row=>row.ilvl===vault&&!row.setId));
 }
 const base=loot.items.find(row=>row.source===config.instance);
 const socketed={...base,line:base.line+',bonus_id=12833/6652'};
 const row=selectDrops({...config,keystone:10,reward:'vault'},{...loot,items:[socketed]},season).find(row=>row.id===base.id);
 assert.match(row.line,/bonus_id=6652\/12849,ilevel=318$/);
});
test('Explicit client loot specs filter known journal items and older datasets use equip rules',()=>{
 const fury={class:'warrior',spec:'fury'},protection={...fury,spec:'protection'};
 const config={category:'raid',instance:'The Venomous Abyss',difficulty:'Mythic'};
 for(const reward of ['drop','vault']){
  const shell=choose({...config,reward}).find(row=>row.id===270160);
  assert.ok(shell.lootSpecs.includes('warrior_protection'));
  assert.deepEqual(applicableDropSlots(shell,fury),[]);
  assert.deepEqual(applicableDropSlots(shell,protection),['trinket1','trinket2']);
  assert.deepEqual(applicableDropSlots(shell,fury,{includeOffSpec:true}),['trinket1','trinket2']);
 }
 const bonusShell=choose({...config,category:'bonus'}).find(row=>row.id===270160);
 assert.deepEqual(applicableDropSlots(bonusShell,fury),[]);
 const legacy=selectDrops(config,{...loot,lootSpecOverrides:undefined},season).find(row=>row.id===270160);
 assert.deepEqual(applicableDropSlots(legacy,fury),['trinket1','trinket2']);
 const healer=choose(config).find(row=>row.id===270162);
 assert.deepEqual(applicableDropSlots(healer,fury,{includeOffSpec:true}),[]);
});
test('Direct Venomous Abyss tier tokens resolve the actual class piece and token track',()=>{
 const config={category:'raid',instance:'The Venomous Abyss'},warrior={class:'warrior',spec:'fury'};
 const tier=options=>choose({...config,...options}).filter(row=>row.tierToken&&!row.tierToken.exchangeVendor);
 const rows=tier({});
 assert.equal(rows.length,65);
 const eligible=rows.filter(row=>applicableDropSlots(row,warrior).length);
 assert.equal(eligible.length,5);
 const gloves=eligible.find(row=>row.id===271457);
 assert.equal(gloves.boss,'Entombed Sentinels');
 assert.equal(gloves.tierToken.id,270913);
 assert.equal(gloves.ilvl,321);
 assert.equal(gloves.upgradeCap,334);
 assert.equal(eligible.find(row=>row.id===271456).ilvl,324);
 assert.equal(tier({difficulty:'Heroic'}).find(row=>row.id===271457).ilvl,308);
 assert.equal(tier({itemLevel:344}).find(row=>row.id===271457).ilvl,334);
});
test('Raid Great Vault and bonus rolls offer fixed-slot tier armor on the reward track',()=>{
 const config={category:'raid',instance:'The Venomous Abyss'};
 const fury={class:'warrior',spec:'fury'};
 for(const [difficulty,ilvl,track,bonus] of [['LFR',292,'Champion',12833],['Normal',305,'Hero',12841],['Heroic',318,'Myth',12849],['Mythic',334,'Myth',12854]]){
  const vault=choose({...config,difficulty,reward:'vault'}).filter(row=>row.rewardSource==='Great Vault');
  const rolled=choose({...config,difficulty,category:'bonus'}).filter(row=>row.tierToken);
  assert.equal(vault.length,65);
  assert.deepEqual(vault.map(row=>row.id),rolled.map(row=>row.id));
  assert.equal(vault.filter(row=>applicableDropSlots(row,fury).length).length,5);
  for(const row of [...vault,...rolled]){
   assert.equal(row.ilvl,ilvl);
   assert.equal(row.upgradeTrack,track);
   assert.match(row.line,new RegExp(`bonus_id=${bonus},ilevel=${ilvl}$`));
   assert.ok(!row.elevated);
  }
  assert.ok(vault.every(row=>!row.boss&&!row.tierToken));
  assert.ok(rolled.every(row=>row.boss&&row.tierToken.id!==270909&&row.bonusRoll));
 }
 const vaultGloves=choose({...config,reward:'vault',itemLevel:344}).find(row=>row.id===271457);
 assert.equal(vaultGloves.ilvl,334);
 assert.equal(choose({...config,reward:'vault',excludedIds:[271457]}).some(row=>row.id===271457),false);
});
test('Dungeon and World Vault reward tier gear once at the selected track',()=>{
 const tier=rows=>rows.filter(row=>row.rewardSource==='Great Vault'&&row.setId);
 const dungeon={category:'mythic',reward:'vault',keystone:10};
 const all=tier(choose({...dungeon,instance:'all'}));
 const one=tier(choose({...dungeon,instance:'Ruby Life Pools'}));
 assert.equal(all.length,65);
 assert.deepEqual(all,one);
 assert.equal(new Set(all.map(row=>row.id)).size,65);
 assert.ok(all.every(row=>row.ilvl===318&&row.upgradeCap===334&&row.source==='Dungeon'&&!row.boss&&!row.tierToken&&row.line.endsWith('bonus_id=12849,ilevel=318')));
 assert.equal(tier(choose({...dungeon,keystone:5}))[0].upgradeCap,321);
 assert.equal(tier(choose({...dungeon,reward:'drop'})).length,0);
 assert.equal(tier(choose({...dungeon,category:'bonus',instance:'Ruby Life Pools'})).length,0);
 assert.throws(()=>choose({...dungeon,instance:'Previous dungeon'}),/No loot/);
 const world={category:'delves',reward:'vault'};
 for(const [worldTier,level,track,cap] of [[1,279,'Veteran',295],[5,292,'Champion',308],[8,305,'Hero',321],[11,305,'Hero',321]]){
  const rows=tier(choose({...world,worldTier}));
  assert.equal(rows.length,65);
  assert.ok(rows.every(row=>row.ilvl===level&&row.upgradeTrack===track&&row.upgradeCap===cap&&row.source==='World'&&!row.boss&&!row.tierToken));
  assert.ok(tier(choose({...world,worldTier,itemLevel:344})).every(row=>row.ilvl===cap));
 }
 assert.equal(tier(choose({...world,reward:'drop'})).length,0);
 assert.equal(tier(choose({...world,excludedIds:[271457]})).some(row=>row.id===271457),false);
 assert.throws(()=>choose({...world,worldTier:12}),/World Vault Delve tier/);
});
test('Prey chests, Field Accolade caches and World Vault use their separate rewards',()=>{
 for(const [preyDifficulty,level,cap,bonus] of [['Normal',266,282,12817],['Hard',279,295,12825],['Nightmare',292,308,12833]]){
  const rows=choose({category:'prey',preyDifficulty});
  assert.equal(rows.length,59);
  assert.ok(rows.every(row=>row.sourceKind==='prey'&&row.ilvl===level&&row.upgradeCap===cap&&row.line.includes(`bonus_id=${bonus}`)));
 }
 const hero=choose({category:'prey',reward:'heroChest'});
 assert.equal(hero.length,59);
 assert.ok(hero.every(row=>row.ilvl===305&&row.upgradeCap===321));
 for(const [ritualCache,level,cap] of [['Adventurer',266,282],['Veteran',279,295]]){
  const rows=choose({category:'ritual',ritualCache});
  assert.equal(rows.length,160);
  assert.ok(rows.every(row=>row.source==='Field Accolade caches'&&row.ilvl===level&&row.upgradeCap===cap));
 }
 const preyVault=choose({category:'prey',reward:'vault',preyDifficulty:'Nightmare'});
 const delveVault=choose({category:'delves',reward:'vault',worldTier:8});
 assert.deepEqual(preyVault.map(row=>row.id),delveVault.map(row=>row.id));
 assert.ok(preyVault.every(row=>row.ilvl===305&&row.source==='World'&&row.rewardSource==='Great Vault'));
 assert.ok(preyVault.some(row=>row.id===275491)&&preyVault.some(row=>row.id===271457));
 const ritualVault=choose({category:'ritual',reward:'vault',ritualTier:6,itemLevel:'max'});
 assert.ok(ritualVault.every(row=>row.upgradeTrack==='Champion'&&row.ilvl===308));
 assert.ok(!ritualVault.some(row=>row.id===263923));
 assert.throws(()=>choose({category:'ritual',reward:'vault',ritualTier:7}),/Ritual Site tier/);
});
test('Raid encounter selection scopes direct loot and bonus rolls to one boss',()=>{
 const config={category:'raid',instance:'The Venomous Abyss',boss:'Entombed Sentinels'};
 for(const category of ['raid','bonus']){
  const rows=choose({...config,category});
  assert.ok(rows.length>0&&rows.every(row=>row.boss===config.boss));
  assert.ok(rows.some(row=>row.id===271457&&row.tierToken.id===270913));
 }
 const final=choose({...config,boss:"Ula'tek"});
 assert.ok(final.some(row=>row.tierToken?.id===270909));
 assert.ok(choose({...config,category:'bonus',boss:"Ula'tek"}).every(row=>!row.tierToken));
 assert.deepEqual(choose({...config,reward:'vault'}),choose({...config,reward:'vault',boss:''}));
 assert.deepEqual(choose({...config,category:'bonus',instance:"Kings' Rest"}),choose({...config,category:'bonus',instance:"Kings' Rest",boss:''}));
 assert.throws(()=>choose({...config,boss:'Unknown boss'}),/No loot/);
});
test('Normal and Heroic dungeon pools have separate availability and upgrade caps',()=>{
 const config={category:'normal',instance:'all'};
 const normal=choose({...config,itemLevel:344});
 assert.equal(new Set(normal.map(row=>row.source)).size,9);
 assert.ok(normal.every(row=>row.ilvl===259&&row.upgradeCap===259&&!row.upgradeTrack&&!row.line.includes('bonus_id=')));
 assert.ok(normal.some(row=>row.source==='Windrunner Spire'));
 assert.ok(normal.every(row=>row.source!=="Kings' Rest"));
 const heroic=choose({...config,dungeonDifficulty:'Heroic'});
 assert.deepEqual(new Set(heroic.map(row=>row.source)),new Set(season.droptimizer.mythicPlusDungeons));
 assert.ok(heroic.every(row=>row.ilvl===276&&row.upgradeCap===282&&row.upgradeTrack==='Adventurer'&&row.line.includes('bonus_id=12820')));
 assert.ok(choose({...config,dungeonDifficulty:'Heroic',itemLevel:'max'}).every(row=>row.ilvl===282&&row.line.includes('bonus_id=12822')));
 assert.throws(()=>choose({...config,dungeonDifficulty:'Heroic',instance:'Windrunner Spire'}),/No loot/);
 assert.throws(()=>choose({...config,reward:'vault'}),/Normal or Heroic dungeon drops/);
});
test('Heroic Great Vault combines the full season pool and tier at Veteran 4/6',()=>{
 const config={category:'normal',dungeonDifficulty:'Heroic',reward:'vault'};
 const rows=choose(config);
 assert.deepEqual(choose({...config,instance:'Altar of Fangs'}),rows);
 assert.equal(rows.length,278);
 assert.equal(new Set(rows.map(row=>row.id)).size,rows.length);
 assert.equal(rows.filter(row=>row.source==='Dungeon'&&row.setId).length,65);
 assert.ok(rows.some(row=>row.source==='Altar of Fangs'&&row.id===273777));
 assert.ok(rows.every(row=>row.ilvl===289&&row.upgradeCap===295&&row.upgradeTrack==='Veteran'&&
  row.line.endsWith('bonus_id=12828,ilevel=289')&&row.rewardSource==='Great Vault'&&!row.boss&&!row.tierToken));
 assert.ok(choose({...config,itemLevel:344}).every(row=>row.ilvl===295&&row.line.endsWith('bonus_id=12830,ilevel=295')));
 assert.ok(choose({...config,itemLevel:276}).every(row=>row.ilvl===289));
 assert.deepEqual(choose({...config,excludedIds:[271457,273777]}).map(row=>row.id),rows.map(row=>row.id).filter(id=>id!==271457&&id!==273777));
});
test('Seasonal dungeon pools include gated drops and suppress replaced Azerite variants',()=>{
 const normal={category:'normal'};
 const normalIds=choose(normal).map(row=>row.id);
 assert.ok(normalIds.includes(271680)&&normalIds.includes(271681)&&!normalIds.includes(273649));
 const heroic={...normal,dungeonDifficulty:'Heroic'};
 for(const config of [heroic,{...heroic,reward:'vault'},{category:'mythic'},
  {category:'mythic',reward:'vault'},{category:'bonus'},{category:'mythic',reward:'venomforged'}]){
  const rows=choose(config);
  assert.ok(rows.some(row=>row.id===273649&&row.source==="Kings' Rest"));
  assert.ok(rows.every(row=>!loot.seasonalDungeonExcludedKeys.includes(row.key)));
  if(config.reward!=='venomforged'){
   assert.ok(rows.some(row=>row.id===239050)&&rows.some(row=>row.id===239031));
   assert.equal(rows.filter(row=>row.id===239050).length,1);
  }
 }
 assert.ok(choose({category:'mythic',instance:'Temple of Sethraliss'}).some(row=>row.id===159437));
 assert.equal(choose({...heroic,instance:'Temple of Sethraliss'}).filter(row=>row.id===159437).length,1);
});
test('Curio choices preserve slot-token levels and can be selected independently',()=>{
 const config={category:'raid',instance:'The Venomous Abyss'};
 const exchange=rows=>rows.filter(row=>row.tierToken?.exchangeVendor);
 for(const [difficulty,lower,higher] of [['LFR',282,285],['Normal',295,298],['Heroic',308,311],['Mythic',321,324]]){
  const rows=choose({...config,difficulty}),redeemed=exchange(rows);
  assert.equal(redeemed.length,65);
  assert.ok(redeemed.every(row=>row.boss==="Ula'tek"&&row.tierToken.id===270909&&!row.elevated));
  for(const row of redeemed){
   const original=rows.find(i=>i.id===row.id&&i.tierToken?.id===row.tierToken.redeemedTokenId);
   assert.equal(row.ilvl,['hands','shoulder'].includes(row.slot)?lower:higher);
   assert.equal(row.line,original.line);
  }
 }
 const rows=choose({...config,itemLevel:344});
 assert.ok(exchange(rows).every(row=>row.ilvl===334&&row.upgradeCap===334));
 assert.ok(rows.some(row=>row.boss==="Ula'tek"&&row.elevated&&row.ilvl===344));
 const gloves=exchange(rows).find(row=>row.id===271457);
 const withoutCurio=choose({...config,excludedIds:[dropSelectionKey(gloves)]});
 assert.ok(withoutCurio.some(row=>row.id===271457&&row.tierToken.id===270913));
 assert.ok(!exchange(withoutCurio).some(row=>row.id===271457));
 const withoutDirect=choose({...config,excludedIds:[271457]});
 assert.deepEqual(withoutDirect.filter(row=>row.id===271457).map(row=>row.tierToken.id),[270909]);
 assert.equal(exchange(choose({...config,reward:'vault'})).length,0);
 assert.equal(exchange(choose({...config,category:'bonus'})).length,0);
});
test('Seasonal selectors exclude old instances and cosmetic journal entries',()=>{
 const pastDungeon={...loot.items.find(i=>i.source==='Ruby Life Pools'),source:'Previous dungeon'};
 const cosmetic={...loot.items.find(i=>i.source==='The Venomous Abyss'&&i.difficulty==='Mythic'),id:275937,classId:4,subclassId:5};
 const snapshot={...loot,items:[...loot.items,pastDungeon,cosmetic]};
 const select=config=>selectDrops({difficulty:'Mythic',keystone:10,...config},snapshot,season);
 const dungeons=select({category:'mythic',instance:'all'});
 assert.deepEqual([...new Set(dungeons.map(row=>row.source))].sort(),[...season.droptimizer.mythicPlusDungeons].sort());
 assert.throws(()=>select({category:'mythic',instance:'Previous dungeon'}),/No loot/);
 assert.throws(()=>select({category:'bonus',instance:'The Voidspire'}),/No loot/);
 assert.ok(select({category:'raid',instance:'The Voidspire'}).length);
 assert.ok(select({category:'bonus',instance:'all'}).every(row=>row.id!==275937&&row.source!=='Previous dungeon'&&row.source!=='The Voidspire'));
});
test('Mythic bonus rolls retain elevated 344 rewards and ordinary Myth 6/6 rewards',()=>{
 const rows=choose({category:'bonus',instance:'The Venomous Abyss'});
 const elevated=rows.filter(i=>season.droptimizer.rewardPolicy.elevatedMythBosses.includes(i.boss));
 assert.ok(elevated.length);assert.ok(elevated.every(i=>i.ilvl===344&&i.line.includes('bonus_id=13848')&&i.line.includes('ilevel=344')));
 assert.ok(rows.some(i=>i.ilvl===334&&i.line.includes('bonus_id=12854')));
 assert.ok(choose({category:'bonus',instance:'The Venomous Abyss',difficulty:'Heroic'}).every(i=>i.ilvl===318));
 assert.ok(choose({category:'bonus',instance:"The Unbinding of Kith'ix"}).every(i=>i.ilvl===334));
 const plainArmor=rows.find(i=>i.id===268259);assert.ok(plainArmor);assert.equal(plainArmor.ilvl,344,'Coiled Altar ordinary armor is elevated too');
});
test('Venomforged selects only eligible slots, excludes elevated drops and uses native forging bonuses',()=>{
 for(const [difficulty,level,bonus]of [['Heroic',328,12848],['Mythic',341,12856]]){
  const rows=choose({difficulty,reward:'venomforged'});assert.ok(rows.length);
  assert.ok(rows.every(i=>['neck','main_hand','off_hand','trinket1','trinket2'].includes(i.slot)&&i.ilvl===level&&i.line.includes('bonus_id='+bonus)));
  if(difficulty==='Mythic')assert.ok(rows.every(i=>!season.droptimizer.rewardPolicy.elevatedMythBosses.includes(i.boss)));
 }
 const dungeon=choose({category:'mythic',instance:'Ruby Life Pools',keystone:10,reward:'venomforged'});
 assert.ok(dungeon.length);assert.ok(dungeon.every(i=>i.ilvl===341));
});
test('Dungeon bonus rolls use Vault rewards; Mythic Vault never downgrades elevated 344 items',()=>{
 assert.ok(choose({category:'bonus',instance:'Ruby Life Pools',keystone:10}).every(i=>i.ilvl===318));
 assert.ok(choose({reward:'vault'}).filter(i=>season.droptimizer.rewardPolicy.elevatedMythBosses.includes(i.boss)).every(i=>i.ilvl===344));
});

test('Kithix cantrip gear uses its current normal Myth track rather than initial PTR 344 levels',()=>{
 const config={category:'raid',instance:"The Unbinding of Kith'ix"};
 const direct=choose(config);assert.ok(direct.length);assert.ok(direct.every(i=>i.ilvl===324));
 assert.ok(choose({...config,reward:'vault'}).every(i=>i.ilvl===334));
 assert.ok(choose({...config,reward:'venomforged'}).every(i=>i.ilvl===341));
});

test('Upgrade presets enforce individual reward caps in mixed Mythic raid and Vault lists',()=>{
 for(const reward of ['drop','vault'])for(const itemLevel of ['344','341','max']){
  const rows=choose({reward,itemLevel});const ordinary=rows.filter(i=>!i.elevated),elevated=rows.filter(i=>i.elevated);
  assert.ok(ordinary.length&&elevated.length);assert.ok(ordinary.every(i=>i.ilvl===334&&i.upgradeCap===334&&i.line.includes('bonus_id=12854')&&!i.line.includes('ilevel=344')));
  assert.ok(elevated.every(i=>i.ilvl===344&&i.upgradeCap===344&&i.line.includes('bonus_id=13848')));
 }
});
test('First-boss gear cannot use arbitrary or persisted 344 overrides; forging remains separate',()=>{
 const first=choose({itemLevel:2000}).filter(i=>i.boss==="Nek'zali the Soulcoiler");assert.ok(first.length);assert.ok(first.every(i=>i.ilvl===334));
 const forged=choose({reward:'venomforged',itemLevel:344});assert.ok(forged.length);assert.ok(forged.every(i=>i.ilvl===341));
 const heroic=choose({difficulty:'Heroic',itemLevel:344});assert.ok(heroic.every(i=>i.ilvl===321));
 const heroicVault=choose({difficulty:'Heroic',reward:'vault',itemLevel:'max'});assert.ok(heroicVault.every(i=>i.ilvl===334));
});
