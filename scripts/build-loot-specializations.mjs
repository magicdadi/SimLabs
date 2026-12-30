import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {CLASS_IDS} from '../src/core/loot-filter.mjs';
import {parseCsv} from './vendor/csv.mjs';

const root=resolve(import.meta.dirname,'..');
const data='resources/data/';
const read=path=>readFileSync(join(root,path),'utf8');
const dataset=JSON.parse(read(data+'loot.json'));
const manifest=JSON.parse(read('resources/engine/manifest.json'));
assert.equal(dataset.build,'12.1.5.70575');
assert.equal(dataset.engineCommit,manifest.commit);
const overridePath=`upstream/wago/ItemSpecOverride-${dataset.build}.csv`;
const specPath='upstream/simc/engine/dbc/generated/sc_specialization_data.inc';
const overrides=read(overridePath),specSource=read(specPath);
const playerSpec=new RegExp(`^(?:${Object.keys(CLASS_IDS).join('|')})_`);
const specKeys=new Map();
for(const [,rawName,id] of specSource.matchAll(/^\s*([A-Z_]+)\s*=\s*(\d+),$/gm)){
  const name=rawName.toLowerCase().replace(/^death_knight_/,'deathknight_').replace(/^demon_hunter_/,'demonhunter_');
  if(playerSpec.test(name))specKeys.set(Number(id),name);
}
assert.equal(specKeys.size,40);
const itemIds=new Set([...dataset.items,...(dataset.standardDungeonLoot||[])].map(item=>item.id));
const byItem=new Map(),unmappedSpecIds=new Set();
for(const row of parseCsv(overrides,['ItemID','SpecID'])){
  const id=Number(row.ItemID),specId=Number(row.SpecID);
  if(!itemIds.has(id))continue;
  const key=specKeys.get(specId);
  if(!key){unmappedSpecIds.add(specId);continue;}
  if(!byItem.has(id))byItem.set(id,new Set());
  byItem.get(id).add(key);
}
assert.ok(byItem.get(270160)?.has('warrior_protection')&&!byItem.get(270160)?.has('warrior_fury'));
const lootSpecOverrides=Object.fromEntries([...byItem].map(([id,specs])=>[id,[...specs].sort()]));
const sha256=text=>createHash('sha256').update(text).digest('hex');
const lootSpecProvenance={build:dataset.build,engineCommit:manifest.commit,
  url:`https://wago.tools/db2/ItemSpecOverride/csv?build=${dataset.build}`,
  sources:{[overridePath]:sha256(overrides),[specPath]:sha256(specSource)},
  itemCount:byItem.size,unmappedSpecIds:[...unmappedSpecIds].sort((a,b)=>a-b)};
const version=dataset.standardDungeonLoot?.length?dataset.version:`${dataset.build}-${manifest.commit.slice(0,7)}-6`;
writeFileSync(join(root,data+'loot.json'),JSON.stringify({...dataset,version,lootSpecOverrides}));
const provenance=JSON.parse(read(data+'provenance.json'));
writeFileSync(join(root,data+'provenance.json'),JSON.stringify({...provenance,version,lootSpecProvenance},null,2)+'\n');
console.log(`Recorded loot specialization overrides for ${byItem.size} journal items.`);
