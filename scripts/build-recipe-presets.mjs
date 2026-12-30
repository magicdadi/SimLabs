const gameBuild=JSON.parse(readFileSync('resources/engine/manifest.json','utf8')).gameVersion;
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {parseCsv} from './vendor/csv.mjs';

const inputs={
  recipes:'upstream/wago/CraftingData-'+gameBuild+'.csv',
  items:'upstream/wago/ItemXBonusTree.csv',
  trees:'upstream/wago/ItemBonusTreeNode.csv',
  groups:'upstream/wago/ItemBonusListGroupEntry.csv',
  bonuses:'upstream/wago/bonuses.json',
};
const text=Object.fromEntries(Object.entries(inputs).map(([key,path])=>[key,readFileSync(path,'utf8')]));
const recipes=parseCsv(text.recipes,['CraftedItemID','ItemBonusTreeID']);
const nodes=parseCsv(text.trees,['ParentItemBonusTreeID','ChildItemBonusListGroupID','ChildItemBonusListID']);
const entries=parseCsv(text.groups,['ItemBonusListGroupID','ItemBonusListID','SequenceValue']);
const bonuses=JSON.parse(text.bonuses);
const path='resources/data/customization.json';
const catalog=JSON.parse(readFileSync(path,'utf8'));
const manifest=JSON.parse(readFileSync('resources/engine/manifest.json','utf8'));
if(catalog.workshopProvenance?.build!==manifest.gameVersion)throw Error('Recipe tables and native build must match.');

const tree=5274;
const group=Number(nodes.find(row=>Number(row.ParentItemBonusTreeID)===tree)?.ChildItemBonusListGroupID);
if(group!==591)throw Error('The Midnight craft quality group changed.');
const ranks=entries.filter(row=>Number(row.ItemBonusListGroupID)===group).map(row=>{
  const quality=Number(row.SequenceValue);
  const bonusId=Number(row.ItemBonusListID);
  const effect=bonuses[bonusId]?.levelOffset;
  if(effect?.craftingQuality!==quality-1)throw Error('Craft quality does not match its bonus ID.');
  return {quality,bonusId,offset:effect.amount};
}).sort((a,b)=>a.quality-b.quality);
if(ranks.length!==5)throw Error('Expected five Midnight crafting qualities.');

const tiers=[
  {id:'tidal',name:'Tidal crafting',bonusIds:[13751],baseLevel:292},
  {id:'hero',name:'Hero crafting',bonusIds:[13751,13835],baseLevel:305},
  {id:'myth',name:'Myth crafting',bonusIds:[13751,13836],baseLevel:318},
];
const rareTiers=[
  {id:'adventurer',name:'Adventurer crafting',bonusIds:[13849],baseLevel:266},
  {id:'veteran',name:'Veteran crafting',bonusIds:[13850],baseLevel:279},
];
for(const tier of [...tiers,...rareTiers])if(bonuses[tier.bonusIds.at(-1)]?.itemLevel?.amount!==tier.baseLevel){
  throw Error('Craft tier does not match its level bonus.');
}

const definitions=JSON.parse(readFileSync('resources/data/items.json','utf8'));
const ids=new Set(recipes.filter(row=>Number(row.ItemBonusTreeID)===tree).map(row=>Number(row.CraftedItemID)));
const itemIds=catalog.craftableItemIds.filter(id=>ids.has(id)&&definitions[id]?.expansion===catalog.maxExpansion).sort((a,b)=>a-b);
const pvpItemIds=parseCsv(text.items,['ItemBonusTreeID','ItemID']).filter(row=>+row.ItemBonusTreeID===5168)
  .map(row=>+row.ItemID).filter(id=>itemIds.includes(id)).sort((a,b)=>a-b);
if(pvpItemIds.length!==63)throw Error('The pinned PvP recipe family changed.');
const pvpTiers=[[6054,'combatant'],[6056,'aspirant'],[6057,'gladiator']].map(([treeId,id])=>{
  const entries=nodes.filter(row=>+row.ParentItemBonusTreeID===treeId).map(row=>bonuses[row.ChildItemBonusListID]);
  const base=entries.find(entry=>entry?.itemLevel);
  const scaling=entries.find(entry=>entry?.pvp_level);
  if(!base||!scaling)throw Error('PvP heraldry data is missing a level bonus.');
  return {id,name:id[0].toUpperCase()+id.slice(1)+' Heraldry',bonusIds:[base.id],
    baseLevel:base.itemLevel.amount,pvpLevel:scaling.pvp_level,quality:base.quality};
});
catalog.recipePresets={
  build:manifest.gameVersion,tree,group,itemIds,ranks,tiers,rareTiers,pvpItemIds,pvpTiers,
  sources:Object.fromEntries(Object.entries(text).map(([key,content])=>[key,{
    file:inputs[key],sha256:createHash('sha256').update(content).digest('hex'),
  }])),
};
writeFileSync(path,JSON.stringify(catalog));
console.log('Verified recipe tier data for '+itemIds.length+' Midnight equipment IDs.');
