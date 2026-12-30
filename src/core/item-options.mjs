import{createHash}from'node:crypto';
import{field}from'./profile.mjs';
import{placements}from'./gear.mjs';
import{hasSelectableCraftStats,validateCraftStats,resolveRecraft}from'./crafting.mjs';
import{catalystTarget}from'./catalyst.mjs';
import{enchantClassConflict,enchantEntries,enchantItemLevelConflict,incompatibleEnchant,namedRestrictedEnchantId}from'./enchant-eligibility.mjs';
const legalFields=['enchant_id','gem_id','ilevel','bonus_id','crafted_stats'];
export function itemVariant(character,variant,metadata,catalog,ptr=false){
  const original=character.items.find(i=>i.key===variant.sourceKey&&!i.variant);if(!original)throw Error('The original item is no longer in this character export.');
  const values={...Object.fromEntries(original.line.split(',').slice(1).map(s=>{const i=s.indexOf('=');return[s.slice(0,i),s.slice(i+1)];}))};
  const namedEnchant=namedRestrictedEnchantId(catalog,values.enchant,ptr);
  if(namedEnchant&&Object.hasOwn(variant.changes||{},'enchant_id'))delete values.enchant;
  const id=Number(variant.itemId||original.id),changed=id!==original.id;
  if(!metadata[id])throw Error('Item metadata is missing for this item ID. Refresh the dataset before modifying it.');
  const conversion=variant.catalyst?catalystTarget(original,character,catalog,ptr):null;
  if(variant.catalyst&&conversion?.target!==id)throw Error('This item has no supported Catalyst conversion for the selected class and game data.');
  if(changed){
    values.id=String(id);
    if(conversion)values.redirected_base_stats=String(original.id);
    else{delete values.bonus_id;delete values.redirected_base_stats;delete values.crafted_stats;}
  }
  for(const [key,value]of Object.entries(variant.changes||{})){
    if(!legalFields.includes(key))throw Error(`Unsupported item modification: ${key}`);
    const text=String(value).trim();if(text&&!/^\d+(?:\/\d+)*$/.test(text))throw Error(`${key} accepts numeric IDs separated by slashes.`);
    if(key==='ilevel'&&text&&(+text<1||+text>2000))throw Error('Item level must be between 1 and 2000.');
    if(key==='crafted_stats'&&text){
      if(!hasSelectableCraftStats(metadata[id]))throw Error('This item has fixed stats and cannot be recrafted with a different stat pair.');
      validateCraftStats(text);
    }
    if(text)values[key]=text;else delete values[key];
  }
  if(variant.recraft&&(changed||variant.catalyst))throw Error('A recraft must retain the original item.');
  const recraft=variant.recraft?resolveRecraft(original,variant.recraft,catalog,ptr):null;
  if(recraft){
    delete values.ilevel;
    values.bonus_id=recraft.bonusIds;
    values.crafting_quality=String(recraft.quality);
  }
  const enchantChanged=values.enchant_id!==(original.enchant||undefined);
  const effectiveEnchant=namedRestrictedEnchantId(catalog,values.enchant,ptr)||values.enchant_id;
  const classConflict=enchantClassConflict(catalog,effectiveEnchant,character.class,ptr);
  if(classConflict&&(enchantChanged||changed)){
    const name=enchantEntries(catalog,effectiveEnchant)[0]?.name||`Enchant ${effectiveEnchant}`;
    throw Error(`${name} ${classConflict}.`);
  }
  if(values.enchant_id&&(enchantChanged||changed)&&incompatibleEnchant(catalog,values.enchant_id,metadata[id]))
    throw Error(`Enchant ${values.enchant_id} cannot be used on ${metadata[id].name}.`);
  const unchangedLevelSource=!changed&&values.bonus_id===(original.bonusIds||undefined)&&!field(original.line,'ilevel');
  const ilvl=recraft?.level||Number(values.ilevel)||conversion?.level||(unchangedLevelSource?original.ilvl:null)||(!values.bonus_id?metadata[id].ilvl:null);
  const conflict=enchantItemLevelConflict(catalog,values.enchant_id,ilvl,ptr);
  if(conflict&&(enchantChanged||changed)){
    const name=enchantEntries(catalog,values.enchant_id)[0]?.name||`Enchant ${values.enchant_id}`;
    throw Error(`${name} ${conflict}. ${metadata[id].name} is Item Level ${ilvl}.`);
  }
  const line=`${original.slot}=,`+Object.entries(values).map(([k,v])=>`${k}=${v}`).join(',');
  const item={...metadata[id],...original,...metadata[id],id,key:'variant-'+createHash('sha256').update(original.key+'\n'+line).digest('hex').slice(0,20),physicalKey:original.key,sourceKey:original.key,changes:variant.changes,itemId:id,catalyst:!!conversion,variant:true,section:'Modified',slot:original.slot,line,ilvl,baseIlvl:metadata[id].ilvl,gems:values.gem_id||null,enchant:values.enchant_id||null,bonusIds:values.bonus_id||null};
  if(recraft){
    item.recraft=variant.recraft;
    item.craftCosts=recraft.costs;
    item.crafted=true;
  }
  if(conversion){
    item.sockets=original.sockets;
    item.stats=original.stats;
    item.statAllocations=original.statAllocations;
  }
  const gemIds=String(item.gems||'').split('/').filter(id=>id&&id!=='0');if(gemIds.length>3)throw Error('An item supports at most three gem positions.');
  item.catalystCost=changed&&metadata[id].setId&&metadata[id].setId!==original.setId&&['head','shoulder','chest','hands','legs'].includes(item.slot)?1:original.catalystCost||0;
  item.gemDetails=gemIds.map(id=>{if(metadata[id]?.classId!==3)throw Error(`Gem ${id} is not in the supported gem dataset.`);return metadata[id];});
  if(!placements(item,character).includes(original.slot))throw Error('This replacement item cannot be equipped in the original slot.');
  return item;
}

export function reviseItemVariant(character,item,changes,metadata,catalog,ptr=false){
  return itemVariant(character,{sourceKey:item.sourceKey||item.key,itemId:item.id,catalyst:item.catalyst,recraft:item.recraft,changes},metadata,catalog,ptr);
}
