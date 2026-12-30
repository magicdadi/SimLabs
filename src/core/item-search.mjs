import{createHash}from'node:crypto';
import{usableSlots,CLASS_IDS}from'./loot-filter.mjs';
import{craftedItem,seasonalCraftLevels}from'./workshop.mjs';
import{craftedDirective,hasSelectableCraftStats,validateCraftCosts}from'./crafting.mjs';
const equipmentSlots=new Set([1,2,3,5,6,7,8,9,10,11,12,13,14,15,16,17,20,21,22,23,26]);
const indexes=new WeakMap();
const normalize=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function searchableEquipment(item){return item&&[2,4].includes(item.classId)&&equipmentSlots.has(item.invType);}
export function itemSearchSlots(item,character){if(!character?.class)return[];return usableSlots({...item,curated:true,stats:item.stats||[],allowableClass:item.allowableClass??-1},CLASS_IDS[character.class],`${character.class}_${character.spec}`,false)||[];}
export function searchEquipment(metadata,{query='',character,onlyUsable=true,craftedOnly=false,catalog={},inventoryTypes=[],offset=0,limit=60}={}){
 let index=indexes.get(metadata);if(!index){index=Object.values(metadata).filter(searchableEquipment).map(item=>({item,name:normalize(item.name)}));indexes.set(metadata,index);}
 const needle=normalize(query),words=needle.split(' ').filter(Boolean),id=/^\d+$/.test(String(query).trim())?Number(query):0;
 const craftedIds=craftedOnly?new Set([...(catalog.craftableItemIds||[]),...(catalog.crafted||[]).map(item=>item.id)]):null;
 const types=new Set(Array.isArray(inventoryTypes)?inventoryTypes:[]);
 if(needle.length<2&&(!craftedOnly||String(query).trim()))return{items:[],total:0,equipmentCount:index.length,definitionCount:Object.keys(metadata).length};
 const matched=index.filter(row=>(!craftedIds||craftedIds.has(row.item.id))&&(!types.size||types.has(row.item.invType))&&(id?row.item.id===id:words.every(word=>row.name.includes(word)))&&(!onlyUsable||!character?.class||itemSearchSlots(row.item,character).length));
 matched.sort((a,b)=>Number(b.item.expansion||0)-Number(a.item.expansion||0)||a.item.name.localeCompare(b.item.name)||b.item.id-a.item.id);
 offset=Math.max(0,Math.floor(Number(offset)||0));limit=Math.max(1,Math.min(100,Math.floor(Number(limit)||60)));
 return{items:matched.slice(offset,offset+limit).map(row=>row.item),total:matched.length,offset,limit,equipmentCount:index.length,definitionCount:Object.keys(metadata).length};
}
export function seasonalEquipmentLevels(season={}){return[...new Set([...Object.values(season.tracks||{}).flat(),...seasonalCraftLevels(season),season.maxIlvl,season.voidcore?.heroIlvl,season.voidcore?.mythIlvl,season.voidcore?.craftedIlvl].filter(Number.isInteger))].sort((a,b)=>a-b);}
export function searchedItem(character,spec,metadata,catalog){
 const id=Number(spec.itemId),definition=metadata[id],craftable=catalog.craftableItemIds?.includes(id)||catalog.crafted?.some(i=>i.id===id);
 if(spec.recipeTier&&!craftable)throw Error('This item has no verified recipe preset. Use a manual item level.');
 if(spec.recipeTier&&!itemSearchSlots(definition,character).includes(String(spec.slot)))throw Error('This item cannot be equipped by the current character in this slot.');
 if(spec.recipeTier)return{...craftedItem(character,spec,metadata,catalog),createdSearchItem:true,curated:true};
 if(craftable&&hasSelectableCraftStats(definition))return{...craftedItem(character,spec,metadata,catalog),createdSearchItem:true,curated:true};
 if(!searchableEquipment(definition))throw Error('Choose an equipment item from the installed engine catalog.');
 const slot=String(spec.slot),level=Number(spec.ilvl);
 if(!Number.isInteger(level)||level<1||level>2000)throw Error('Item level must be an integer between 1 and 2000.');
 if(spec.seasonalOnly&&!seasonalEquipmentLevels(catalog.season).includes(level))throw Error('Choose a seasonal item level or disable Only Seasonal Item Levels.');
 if(!itemSearchSlots(definition,character).includes(slot))throw Error('This item cannot be equipped by the current character in this slot.');
 if(spec.embellishment&&!craftable)throw Error('Embellishments can only be selected for crafted items.');
 const quality=Number(spec.quality||5);if(craftable&&(!Number.isInteger(quality)||quality<1||quality>5))throw Error('Invalid crafting quality.');
 const {line,bonusIds:bonus}=craftable
  ?craftedDirective(definition,{...spec,slot,ilvl:level,quality},catalog.season,catalog.recipePresets)
  :{line:`${slot}=,id=${id},ilevel=${level}`,bonusIds:null};
 const token=String(spec.token||createHash('sha256').update(line).digest('hex').slice(0,16));if(!/^[\w-]{1,80}$/.test(token))throw Error('Invalid search item identity.');
 const key='crafted-'+token;return{...definition,key,physicalKey:key,sourceKey:key,slot,line,ilvl:level,crafted:!!craftable,createdCrafted:!!craftable,craftCosts:craftable?validateCraftCosts(spec.craftCosts):null,createdSearchItem:true,curated:true,craftSpec:{...spec,token},section:craftable?'Crafted':'Item Search',gems:null,enchant:null,bonusIds:bonus};
}
