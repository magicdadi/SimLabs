import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {parseCsv} from './vendor/csv.mjs';

const root=resolve(import.meta.dirname,'..');
const data='resources/data/';
const read=path=>readFileSync(join(root,path),'utf8');
const dataset=JSON.parse(read(data+'loot.json'));
const manifest=JSON.parse(read('resources/engine/manifest.json'));
assert.equal(dataset.build,'12.1.5.70575');
assert.equal(dataset.engineCommit,manifest.commit);

const paths=['upstream/wago/ItemXBonusTree.csv','upstream/wago/ItemBonusTreeNode.csv'];
const sources=Object.fromEntries(paths.map(path=>[path,createHash('sha256').update(read(path)).digest('hex')]));
const tierItems=new Set(dataset.tierTokenDrops.filter(row=>!row.tierToken.exchangeVendor).map(row=>row.id));
const trees=Object.groupBy(parseCsv(read(paths[0])).filter(row=>tierItems.has(+row.ItemID)),row=>row.ItemID);
const nodes=Object.groupBy(parseCsv(read(paths[1])),row=>row.ParentItemBonusTreeID);
const dungeonContext=35,worldContext=108;
const vaultTierPools={dungeon:[],world:[]};
for(const id of tierItems){
  const seen=new Set(),contexts=new Set();
  function visit(tree){
    if(seen.has(tree))return;
    seen.add(tree);
    for(const node of nodes[tree]||[]){
      if(+node.ChildItemBonusListGroupID)contexts.add(+node.ItemContext);
      if(+node.ChildItemBonusTreeID)visit(node.ChildItemBonusTreeID);
    }
  }
  for(const tree of trees[id]||[])visit(tree.ItemBonusTreeID);
  if(contexts.has(dungeonContext))vaultTierPools.dungeon.push(id);
  if(contexts.has(worldContext))vaultTierPools.world.push(id);
}
assert.equal(vaultTierPools.dungeon.length,65);
assert.equal(vaultTierPools.world.length,65);
const version=`${dataset.build}-${manifest.commit.slice(0,7)}-7`;
writeFileSync(join(root,data+'loot.json'),JSON.stringify({...dataset,version,vaultTierPools}));
const provenance=JSON.parse(read(data+'provenance.json'));
const vaultTierProvenance={build:dataset.build,sources,dungeonContext,worldContext,dungeonItems:65,worldItems:65};
writeFileSync(join(root,data+'provenance.json'),JSON.stringify({...provenance,version,vaultTierProvenance},null,2)+'\n');
console.log('Verified 65 set pieces with both Dungeon and World Vault reward contexts.');
