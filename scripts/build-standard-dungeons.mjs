import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {parseCsv} from './vendor/csv.mjs';

const root=resolve(import.meta.dirname,'..'),data='resources/data/';
const read=path=>readFileSync(join(root,path),'utf8');
const dataset=JSON.parse(read(data+'loot.json'));
assert.equal(dataset.build,'12.1.5.70575');
const items=JSON.parse(read(data+'items.json'));
const season=JSON.parse(read(data+'season.json'));
const sources={};
function csv(filename){
  const path=`upstream/wago/${filename}.csv`,content=read(path);
  sources[path]=createHash('sha256').update(content).digest('hex');
  return parseCsv(content);
}
const midnight=new Set(csv('Map').filter(row=>+row.InstanceType===1&&+row.ExpansionID===11).map(row=>row.ID));
const difficulties=Object.groupBy(csv(`MapDifficulty-${dataset.build}`),row=>row.MapID);
const rotation=new Set(season.droptimizer.mythicPlusDungeons);
const instances=new Map();
for(const row of csv('JournalInstance')){
  const modes=difficulties[row.MapID]||[];
  const normal=midnight.has(row.MapID)&&modes.some(mode=>+mode.DifficultyID===1);
  const heroic=rotation.has(row.Name_lang)&&modes.some(mode=>+mode.DifficultyID===2);
  if(normal||heroic)instances.set(row.ID,{name:row.Name_lang,normal,heroic});
}
const encounters=new Map(csv('JournalEncounter').filter(row=>instances.has(row.JournalInstanceID)).map(row=>[row.ID,row]));
const slots={1:'head',2:'neck',3:'shoulder',5:'chest',6:'waist',7:'legs',8:'feet',9:'wrist',10:'hands',11:'finger1',12:'trinket1',13:'main_hand',14:'off_hand',15:'main_hand',16:'back',17:'main_hand',20:'chest',21:'main_hand',22:'off_hand',23:'off_hand',26:'main_hand'};
const seasonRows=csv('WorldStateExpression-'+dataset.build).filter(row=>['52104','52105'].includes(row.ID));
const expressions=Object.fromEntries(seasonRows.map(row=>[row.ID,row.Expression]));
// These opposite client gates distinguish the seasonal entries from their
// legacy counterparts. Verify the pinned expressions before applying the rule.
const seasonalGate=52104,legacyGate=52105;
assert.equal(expressions[seasonalGate],'01032600000001D30A000000000101000000000000');
assert.equal(expressions[legacyGate],'01032600000001D30A000000000101010000000000');
const journal=csv('JournalEncounterItem');
const eligible=journal.filter(row=>{
  const item=items[row.ItemID];
  return encounters.has(row.JournalEncounterID)&&item?.stats.length&&slots[item.invType]&&item.quality>=3&&
    !(item.classId===4&&item.subclassId===5);
});
const namedEncounterItem=row=>JSON.stringify([row.JournalEncounterID,items[row.ItemID].name]);
const seasonalNames=new Set(eligible.filter(row=>+row.WorldStateExpressionID===seasonalGate).map(namedEncounterItem));
const replaced=eligible.filter(row=>+row.WorldStateExpressionID===legacyGate&&seasonalNames.has(namedEncounterItem(row)));
const seasonalDungeonExcludedKeys=replaced.map(row=>`${row.ItemID}:${row.JournalEncounterID}:Base item (choose level)`).sort();
const installedKeys=new Set(dataset.items.map(row=>row.key));
assert.equal(seasonalDungeonExcludedKeys.length,14);
assert.ok(seasonalDungeonExcludedKeys.every(key=>installedKeys.has(key)));
const rows=new Map();
for(const row of eligible){
  const boss=encounters.get(row.JournalEncounterID),item=items[row.ItemID];
  const {name,normal,heroic}=instances.get(boss.JournalInstanceID);
  if(![0,seasonalGate].includes(+row.WorldStateExpressionID))continue;
  const modes=[...(normal&&+row.DifficultyMask===-1?['Normal']:[]),...(heroic?['Heroic']:[])];
  if(!modes.length)continue;
  const slot=slots[item.invType],key=`dungeon:${row.JournalEncounterID}:${item.id}`;
  const previous=rows.get(key);
  rows.set(key,{...item,slot,key,source:name,sourceKind:'dungeon',instanceId:+boss.JournalInstanceID,boss:boss.Name_lang,
    dungeonDifficulties:[...new Set([...(previous?.dungeonDifficulties||[]),...modes])],line:`${slot}=,id=${item.id}`});
}
const standardDungeonLoot=[...rows.values()];
const counts=Object.fromEntries(['Normal','Heroic'].map(mode=>[mode,new Set(standardDungeonLoot.filter(row=>row.dungeonDifficulties.includes(mode)).map(row=>row.source)).size]));
assert.deepEqual(counts,{Normal:9,Heroic:8});
const version=`${dataset.build}-${dataset.engineCommit.slice(0,7)}-10`;
writeFileSync(join(root,data+'loot.json'),JSON.stringify({...dataset,version,standardDungeonLoot,seasonalDungeonExcludedKeys}));
const provenance=JSON.parse(read(data+'provenance.json'));
const guardedDrops={seasonalGate,legacyGate,replaced:seasonalDungeonExcludedKeys,
  unresolved:eligible.filter(row=>+row.WorldStateExpressionID===legacyGate&&!seasonalNames.has(namedEncounterItem(row))).map(row=>+row.ItemID)};
writeFileSync(join(root,data+'provenance.json'),JSON.stringify({...provenance,version,standardDungeonProvenance:{sources,counts,guardedDrops}},null,2)+'\n');
console.log(`Recorded ${standardDungeonLoot.length} journal rows across nine Normal and eight Heroic dungeons.`);
