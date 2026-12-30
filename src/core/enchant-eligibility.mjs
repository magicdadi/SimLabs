const byCatalog=new WeakMap();

export function enchantEntries(catalog,id){
 const rows=catalog?.enchants;
 if(!rows)return [];
 if(!byCatalog.has(rows)){
  const byId=new Map();
  for(const row of rows){
   if(!byId.has(row.id))byId.set(row.id,[]);
   byId.get(row.id).push(row);
  }
  byCatalog.set(rows,byId);
 }
 return byCatalog.get(rows).get(Number(id))||[];
}

export function enchantApplies(enchant,item){
 return item?.classId===enchant.itemClass
  &&(!enchant.inventoryMask||(Number.isInteger(item.invType)&&(enchant.inventoryMask&2**item.invType)!==0))
  &&(!enchant.subclassMask||(Number.isInteger(item.subclassId)&&(enchant.subclassMask&2**item.subclassId)!==0));
}

export function incompatibleEnchant(catalog,id,item){
 const entries=enchantEntries(catalog,id);
 return entries.length>0&&item?.classId!=null&&item.invType!=null&&item.subclassId!=null
  &&!entries.some(entry=>enchantApplies(entry,item));
}

function modeRequirements(catalog,ptr,engineCommit){
 const requirements=catalog?.enchantRequirements;
 return requirements?.engineCommit===engineCommit?requirements?.[ptr?'ptr':'live']:undefined;
}

export function enchantClassRequirement(catalog,id,ptr=false,engineCommit=catalog?.engineCommit){
 const requiredClass=modeRequirements(catalog,ptr,engineCommit)?.classes?.[id];
 return requiredClass==='deathknight'?'Death Knight':'';
}

export function enchantClassConflict(catalog,id,characterClass,ptr=false,engineCommit=catalog?.engineCommit){
 if(!characterClass||characterClass==='deathknight')return '';
 return enchantClassRequirement(catalog,id,ptr,engineCommit)?'requires a Death Knight':'';
}

export function enchantProfessionRequirement(catalog,id,ptr=false,engineCommit=catalog?.engineCommit){
 const profession=modeRequirements(catalog,ptr,engineCommit)?.professions?.[id];
 return profession?`${profession.name} (${profession.rank})`:'';
}

export function enchantProfessionWarning(catalog,id,ptr=false,engineCommit=catalog?.engineCommit){
 const requirement=enchantProfessionRequirement(catalog,id,ptr,engineCommit);
 if(!requirement)return '';
 const enchant=enchantEntries(catalog,id)[0];
 const name=enchant?.name?.includes('scaling stat')?`Enchant ${id}`:enchant?.name||`Enchant ${id}`;
 return `${name} requires ${requirement} in game. Check your character’s profession before using it.`;
}

export function namedRestrictedEnchantId(catalog,token,ptr=false,engineCommit=catalog?.engineCommit){
 if(!token)return undefined;
 const mode=modeRequirements(catalog,ptr,engineCommit);
 if(!mode)return undefined;
 const name=token.toLowerCase().replace(/_0$/,'');
 return catalog.enchants?.find(row=>(mode.classes?.[row.id]||mode.professions?.[row.id])&&row.token===name)?.id;
}

function formatItemLevelBounds([minimum,maximum]){
 if(minimum&&maximum)return `Item Level ${minimum}–${maximum}`;
 return minimum?`Item Level ${minimum} or higher`:`Item Level ${maximum} or lower`;
}

export function enchantItemLevelRequirement(catalog,id,ptr=false,engineCommit=catalog?.engineCommit){
 const bounds=modeRequirements(catalog,ptr,engineCommit)?.bounds?.[id];
 return bounds?formatItemLevelBounds(bounds):'';
}

export function enchantItemLevelConflict(catalog,id,level,ptr=false,engineCommit=catalog?.engineCommit){
 if(!Number.isInteger(level)||level<=0)return '';
 const bounds=modeRequirements(catalog,ptr,engineCommit)?.bounds?.[id];
 if(!bounds)return '';
 const [minimum,maximum]=bounds;
 return level<minimum||(maximum&&level>maximum)?`requires ${formatItemLevelBounds(bounds)}`:'';
}

// Pinned Midnight catalog begins at Sunfire Silk Spellthread. Preserve
// class runeforging even when the rune predates the current expansion.
export function seasonEnchant(entry,characterClass){
 return entry.expansion!=null?entry.expansion===11:
   entry.id>=7934||(characterClass==='deathknight'&&entry.name?.startsWith('Rune of '));
}
