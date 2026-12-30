import {catalystTarget} from './catalyst.mjs';
import {craftedDirective,validateCraftStats} from './crafting.mjs';
import {dropSelectionKey} from './drop-selection.mjs';
import {itemSearchSlots} from './item-search.mjs';
import {itemVariant} from './item-options.mjs';
import {applicableDropSlots} from './loot-filter.mjs';

export const isWorkshopDropSource=category=>['catalyst','epic','rare','pvp-0'].includes(category);

export function workshopDrops(config,character,metadata,catalog,{ptr=false,engineCommit}={}){
  if(ptr||!catalog?.engineCommit||engineCommit!==catalog.engineCommit){
    throw Error('This source requires the matching Live engine and workshop catalog.');
  }
  const rows=config.category==='catalyst'
    ?catalystDrops(character,metadata,catalog):professionDrops(config,character,metadata,catalog);
  const excluded=new Set((config.excludedIds||[]).map(String));
  return rows.filter(row=>!excluded.has(dropSelectionKey(row))&&applicableDropSlots(row,character,config).length);
}

function catalystDrops(character,metadata,catalog){
  const rows=new Map();
  for(const original of character.items){
    const conversion=catalystTarget(original,character,catalog);
    if(!conversion)continue;
    try{
      const item=itemVariant(character,{sourceKey:original.key,itemId:conversion.target,catalyst:true},metadata,catalog);
      if(rows.has(item.line))continue;
      rows.set(item.line,{...item,selectionKey:item.key,source:'Catalyst',boss:null,
        rewardSource:`From ${original.name}`,rewardLevel:item.ilvl,upgradeCap:item.ilvl});
    }catch{
      // A source may have an enchant or gem that the installed catalog cannot validate.
    }
  }
  return [...rows.values()];
}

function professionDrops(config,character,metadata,catalog){
  const presets=catalog.recipePresets;
  if(!presets?.itemIds?.length)throw Error('No verified recipe presets are installed.');
  const epic=config.category==='epic';
  const pvp=config.category==='pvp-0';
  const tiers=pvp?presets.pvpTiers:epic?presets.tiers:presets.rareTiers;
  const recipeTier=config.recipeTier??(pvp?'gladiator':epic?'myth':'veteran');
  const tier=tiers?.find(tier=>tier.id===recipeTier);
  if(!tier)throw Error('Choose a verified crafting tier for this source.');
  const recipes={...presets,tiers,itemIds:pvp?(presets.pvpItemIds||[]):presets.itemIds};
  const quality=Number(config.craftQuality??5);
  const stats=validateCraftStats(config.craftStats??'32/36');
  if(!recipes.ranks.some(rank=>rank.quality===quality))throw Error('Choose a verified crafting quality.');
  const rows=[];
  for(const id of recipes.itemIds){
    const definition=metadata[id];
    if(definition?.quality!==(pvp?2:epic?4:3)||!definition.stats?.length)continue;
    const slot=itemSearchSlots(definition,character)[0];
    if(!slot)continue;
    const craft=craftedDirective(definition,{slot,recipeTier,quality,stats},catalog.season,recipes);
    rows.push({...definition,slot,line:craft.line,bonusIds:craft.bonusIds,ilvl:craft.level,
      ...(pvp?{pvpLevel:tier.pvpLevel,quality:tier.quality}:{}),
      crafted:true,rewardLevel:craft.level,upgradeCap:craft.level,source:pvp?'PvP profession items':epic?'Epic profession items':'Rare profession items',
      boss:null,rewardSource:tier.name});
  }
  return rows;
}
