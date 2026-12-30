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
const items=JSON.parse(read(data+'items.json'));
const treePath='upstream/wago/ItemXBonusTree.csv',treeCsv=read(treePath);
const sparsePath='upstream/wago/ItemSparse.csv',sparseCsv=read(sparsePath);
const entries=Object.groupBy(parseCsv(treeCsv),row=>row.ItemBonusTreeID);
const slots={1:'head',2:'neck',3:'shoulder',5:'chest',6:'waist',7:'legs',8:'feet',9:'wrist',10:'hands',11:'finger1',12:'trinket1',13:'main_hand',14:'off_hand',15:'main_hand',16:'back',17:'main_hand',20:'chest',21:'main_hand',22:'off_hand',23:'off_hand',26:'main_hand'};
const pools=[
  {tree:6060,sourceKind:'prey',source:'Prey',count:59,example:275531},
  {tree:5886,sourceKind:'ritual',source:'Field Accolade caches',count:160,example:263923},
];
const outdoorItems=pools.flatMap(({tree,sourceKind,source,count,example})=>{
  // The tree defines the equipment family. Containers, cosmetics and nongear
  // records do not have usable equipment stats in the pinned SimC catalog.
  const pool=entries[tree].map(row=>items[row.ItemID]).filter(item=>item?.stats.length&&slots[item.invType]&&(item.classId===2||item.classId===4)&&!(item.classId===4&&item.subclassId===5));
  assert.equal(pool.length,count);
  assert.ok(pool.some(item=>item.id===example));
  return pool.map(item=>{
    const slot=slots[item.invType];
    return {...item,slot,source,sourceKind,boss:null,key:`${sourceKind}:${item.id}`,baseIlvl:item.ilvl,line:`${slot}=,id=${item.id}`};
  });
});
const containerIds=new Set([275726,275822,275918,279574,280131,281429]);
const containers=parseCsv(sparseCsv,['ID','Display_lang','Description_lang']).filter(row=>containerIds.has(+row.ID));
assert.equal(containers.length,containerIds.size);
assert.match(containers.find(row=>+row.ID===279574).Description_lang,/shares a list of rewards with Nebulous Voidcache: Prey/);
const sha256=text=>createHash('sha256').update(text).digest('hex');
const version=`${dataset.build}-${manifest.commit.slice(0,7)}-8`;
const outdoorLootProvenance={build:dataset.build,pools,containers,sources:{[treePath]:sha256(treeCsv),[sparsePath]:sha256(sparseCsv)}};
const base=dataset.items.filter(row=>!pools.some(pool=>pool.sourceKind===row.sourceKind));
writeFileSync(join(root,data+'loot.json'),JSON.stringify({...dataset,version,items:[...base,...outdoorItems]}));
const provenance=JSON.parse(read(data+'provenance.json'));
writeFileSync(join(root,data+'provenance.json'),JSON.stringify({...provenance,version,outdoorLootProvenance},null,2)+'\n');
console.log(`Added ${outdoorItems.length} outdoor equipment candidates from the two pinned item families.`);
