import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {parseCsv} from './vendor/csv.mjs';

const data='resources/data/';
const json=path=>JSON.parse(readFileSync(path,'utf8'));
const loot=json(data+'loot.json'),metadata=json(data+'items.json'),manifest=json('resources/engine/manifest.json');
assert.equal(loot.build,'12.1.5.70575');
assert.equal(loot.engineCommit,manifest.commit);
const files=['upstream/wago/ItemXBonusTree.csv','upstream/wago/ItemBonusTreeNode.csv',
  'upstream/wago/ItemBonusListGroupEntry.csv','upstream/wago/bonuses.json'];
const inputs=files.map(path=>readFileSync(path,'utf8'));
const links=Object.groupBy(parseCsv(inputs[0]),row=>row.ItemBonusTreeID);
const nodes=Object.groupBy(parseCsv(inputs[1]),row=>row.ParentItemBonusTreeID);
const groups=Object.groupBy(parseCsv(inputs[2]),row=>row.ItemBonusListGroupID);
const bonuses=JSON.parse(inputs[3]);
const pools=[
  {kind:'pvp-1',source:'Conquest',name:"Venomous Gladiator's",tree:5927,scalingTree:5929},
  {kind:'pvp-2',source:'Bloody Tokens',name:"Venomous Warmonger's",tree:5930,scalingTree:5931},
  {kind:'pvp-3',source:'Honor',name:"Venomous Aspirant's",tree:5914,scalingTree:5926},
];
const slots={1:'head',2:'neck',3:'shoulder',5:'chest',6:'waist',7:'legs',8:'feet',9:'wrist',10:'hands',11:'finger1',
  12:'trinket1',13:'main_hand',14:'off_hand',15:'main_hand',16:'back',17:'main_hand',20:'chest',
  21:'main_hand',22:'off_hand',23:'off_hand',26:'main_hand'};
const eligible=(item,source)=>item?.name.startsWith(source.name+' ')&&item.stats.length&&slots[item.invType]&&
  (item.classId===2||item.classId===4&&item.subclassId!==5);
const counts={};
const vendorLoot=pools.flatMap(pool=>{
  const vendor=nodes[pool.tree].find(row=>+row.ItemContext===14);
  const rank=groups[vendor.ChildItemBonusListGroupID]?.find(row=>+row.SequenceValue===1);
  const bonusId=Number(rank?.ItemBonusListID||vendor.ChildItemBonusListID);
  const reward=bonuses[bonusId];
  const pvpLevel=bonuses[nodes[pool.scalingTree][0].ChildItemBonusListID]?.pvp_level;
  assert.ok(reward?.itemLevel?.amount&&pvpLevel);
  const members=new Set(links[pool.scalingTree].map(row=>row.ItemID));
  const equipment=links[pool.tree].filter(row=>members.has(row.ItemID)).map(row=>metadata[row.ItemID]).filter(item=>eligible(item,pool));
  counts[pool.source]=equipment.length;
  return equipment.map(item=>{
    const slot=slots[item.invType];
    return {...item,slot,key:`${pool.kind}:${item.id}`,source:pool.source,sourceKind:pool.kind,
      boss:null,baseIlvl:item.ilvl,ilvl:reward.itemLevel.amount,bonusId,pvpLevel,
      line:`${slot}=,id=${item.id},bonus_id=${bonusId}`,upgradeTrack:reward.upgrade?.name||null};
  });
});
assert.deepEqual(counts,{Conquest:289,'Bloody Tokens':64,Honor:106});
const kinds=new Set(pools.map(pool=>pool.kind));
const version=`${loot.build}-${loot.engineCommit.slice(0,7)}-11`;
writeFileSync(data+'loot.json',JSON.stringify({...loot,version,items:[...loot.items.filter(row=>!kinds.has(row.sourceKind)),...vendorLoot]}));
const provenance=json(data+'provenance.json');
const sources=Object.fromEntries(files.map((file,index)=>[file,createHash('sha256').update(inputs[index]).digest('hex')]));
writeFileSync(data+'provenance.json',JSON.stringify({...provenance,version,pvpLootProvenance:{sources,counts,pools}},null,2)+'\n');
console.log(JSON.stringify(counts));
