import { readFileSync, writeFileSync } from 'node:fs';
import { engineItems } from './vendor/engine-items.mjs';
import { parseCsv } from './vendor/csv.mjs';
import assert from 'node:assert/strict';

const {gameVersion}=JSON.parse(readFileSync('resources/engine/manifest.json'));
const source=readFileSync('upstream/simc/engine/dbc/generated/item_data.inc','utf8');
assert.ok(readFileSync('upstream/simc/engine/dbc/generated/client_data_version.inc','utf8').includes('"'+gameVersion+'"'));
const items=engineItems(source);
const load=(name,cols)=>parseCsv(readFileSync('upstream/wago/'+name+'-'+gameVersion+'.csv','utf8'),cols);
const limits=new Map(load('ItemLimitCategory').map(row=>[+row.ID,row]));
for(const row of load('ItemSparse',['ID','LimitCategory','ExpansionID'])){
  const item=items[row.ID];
  if(!item)continue;
  const limit=limits.get(+row.LimitCategory);
  Object.assign(item,{expansion:+row.ExpansionID||null,limitCategory:+row.LimitCategory||null,limitCount:+limit?.Quantity||null,limitFlags:+limit?.Flags||null});
}
assert.equal(items[275264].expansion,11);
writeFileSync('resources/data/items.json',JSON.stringify(items));
