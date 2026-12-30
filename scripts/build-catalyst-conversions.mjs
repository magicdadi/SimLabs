import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';

const read=path=>readFileSync(path,'utf8');
const json=path=>JSON.parse(read(path));
const digest=value=>createHash('sha256').update(value).digest('hex');
const root='resources/data/';
const path=root+'customization.json';
const catalog=json(path);
const items=json(root+'items.json');
const loot=json(root+'loot.json');
const season=json(root+'season.json');
const bonuses=read('upstream/wago/bonuses.json');
const bonusData=JSON.parse(bonuses);
const sets=read('upstream/simc/engine/dbc/generated/item_set_bonus.inc');
const effects=read('upstream/simc/engine/dbc/generated/item_effect.inc');
const engine=json('resources/engine/manifest.json');
assert.equal(engine.commit,catalog.engineCommit);
// The curated journal snapshot supplies IDs only. The current engine supplies
// slot, class, tier and effect checks for each conversion below.
if(engine.commit!==loot.engineCommit){
  assert.equal(loot.engineCommit,'710c2408bfd3ae4df71b8cd55cdf01f63fd6c926');
  assert.equal(engine.commit,'1b05a8134b08ca7ca6eb504fb2b7c8676ed0ce3c');
  assert.equal(loot.season,'Midnight Season 2 (12.1)');
  for(const item of loot.items.filter(row=>row.sourceKind==='raid'||row.sourceKind==='dungeon'||row.sourceKind==='delves'))
    assert.ok(items[item.id], 'Missing journal item '+item.id);
}
assert.ok(effects.startsWith('// Item effects, wow build '+engine.gameVersion));
assert.equal(season.upgradeSeasonId,37);
const slots={1:'head',3:'shoulder',5:'chest',20:'chest',10:'hands',7:'legs'};
const targets={};
for(const match of sets.matchAll(/\{\s*"[^"]+"\s*,\s*"midnight_season_2"\s*,\s*"MID2"\s*,\s*\d+\s*,\s*(\d+)\s*,\s*[24]\s*,\s*(\d+)\s*,[^\r\n]*?\{([\d, ]+)\}/g)){
  const [,set,classId,list]=match;
  const pieces=Object.fromEntries(list.split(',').map(Number).filter(Boolean).map(id=>{
    const item=items[id];
    assert.ok(item&&slots[item.invType]);
    assert.equal(item.setId,Number(set));
    assert.ok(item.allowableClass&(1<<(Number(classId)-1)));
    return [slots[item.invType],id];
  }));
  assert.equal(Object.keys(pieces).length,5);
  if(targets[classId])assert.deepEqual(targets[classId],pieces);
  targets[classId]=pieces;
}
assert.equal(Object.keys(targets).length,13);
const effectsByItem=new Set([...effects.matchAll(/^\s*\{\s*\d+\s*,\s*\d+\s*,\s*(\d+)\s*,/gm)].map(match=>Number(match[1])));
const crafted=new Set(catalog.craftableItemIds);
const sourceIds=[...new Set(loot.items.filter(item=>{
  const source=items[item.id];
  return ['raid','dungeon','delves'].includes(item.sourceKind)&&source?.classId===4&&slots[source.invType]
    &&!source.setId&&!crafted.has(source.id)&&!effectsByItem.has(source.id);
}).map(item=>item.id))].sort((a,b)=>a-b);
assert.ok(sourceIds.includes(268222)&&sourceIds.includes(271878));
assert.equal(bonusData[13708]?.effect?.spell?.id,1307906);
assert.equal(bonusData[13848]?.itemLevel?.amount,344);
catalog.catalystConversions={
  seasonId:37,build:engine.gameVersion,targets,sourceIds,
  sourceEffects:{271878:[13708]},
  elevated:{271878:{bonus:13848,level:344,contextBonus:13335}},
  knownBonuses:Object.keys(bonusData).map(Number),
  otherEffectBonuses:Object.values(bonusData).filter(bonus=>bonus.effect).map(bonus=>bonus.id),
  provenance:{loot:digest(read(root+'loot.json')),sets:digest(sets),effects:digest(effects),bonuses:digest(bonuses)},
};
writeFileSync(path,JSON.stringify(catalog));
console.log(`Verified ${Object.keys(targets).length*5} tier targets and classified ${sourceIds.length} seasonal source items.`);
