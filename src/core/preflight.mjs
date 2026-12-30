import {buildInput,field,parseProfile} from './profile.mjs';
import {consumableUnavailable,normalizeConsumableValue} from './consumables.mjs';
import {canonicalFolioTalents} from './folio.mjs';
import {effectiveEncounter} from './encounter.mjs';
import {enchantClassConflict,enchantEntries,enchantItemLevelConflict,enchantProfessionWarning,incompatibleEnchant,namedRestrictedEnchantId} from './enchant-eligibility.mjs';
const indexes=new WeakMap();
function index(catalog){
 if(indexes.has(catalog))return indexes.get(catalog);
 const value={consumables:new Map((catalog.consumables||[]).map(c=>[c.kind+':'+c.token,c]))};indexes.set(catalog,value);return value;
}
export function selectionPreflight(request,metadata={},catalog={},folio={}){
 if(request.type==='advanced')return{errors:[],warnings:[]};
 const errors=new Set(),warnings=new Set(),known=index(catalog),input=buildInput(request.profile,request.options,request.type),ptr=[...input.matchAll(/^\s*ptr\s*=\s*(\d+)/gm)].at(-1)?.[1]==='1';
 const error=text=>errors.add(text),unknown=text=>warnings.add(text+' The native engine will validate it.');
 if(effectiveEncounter(request.options).dummy&&(Object.values(request.consumableChoices||{}).some(v=>Array.isArray(v)&&v.length)||(request.consumableVariants||[]).length))error('Target Dummy disables consumables. Clear consumable comparisons or choose another fight style.');
 const consumable=(kind,value)=>{
  value=normalizeConsumableValue(String(value).trim());if(!value||value==='disabled'||value==='none')return;
  const conditionalWeapon=kind==='temporary_enchant'&&/^(?:main_hand|off_hand):[\w]+,if=[^\r\n]+$/.test(value);
  if(!conditionalWeapon&&!/^[a-zA-Z0-9_+.%:/-]+$/.test(value)){error(`${kind}: invalid token ${value}. Use one supported consumable token.`);return;}
  if(kind==='temporary_enchant'&&!conditionalWeapon&&!value.split('/').every(part=>/^(?:main_hand|off_hand):[a-zA-Z0-9_]+$/.test(part))){
   error('Weapon enhancements require a hand and a token, such as main_hand:oil_of_dawn_2.');
   return;
  }
  const item=known.consumables.get(kind+':'+value);
  const components=kind==='temporary_enchant'&&!conditionalWeapon
    ?value.split('/').map(part=>known.consumables.get(kind+':'+part.replace(/^off_hand:/,'main_hand:')))
    :[];
  const entries=item?[item]:components;
  if(entries.some(entry=>consumableUnavailable(entry,ptr,request.engineCommit,catalog.engineCommit))){
   error(`${item?.name||value} (${kind}) cannot initialize in the catalog's ${ptr?'PTR':'live'} engine. Choose a supported alternative.`);
  }else if(!item&&(!entries.length||entries.some(entry=>!entry))){
   if(kind==='temporary_enchant')warnings.add(`Weapon enhancement ${value} is unverified. SimulationCraft may skip an unknown enhancement.`);
   else unknown(`${kind} ${value} is not in the installed catalog.`);
  }
 };
 const baseline=new Map();for(const m of input.matchAll(/^[ \t]*(food|flask|potion|augmentation|temporary_enchant)[ \t]*=([^\r\n]*)/gm))baseline.set(m[1],m[2]);for(const[k,v]of baseline)consumable(k,v);
 for(const[k,values]of Object.entries(request.consumableChoices||{}))for(const value of Array.isArray(values)?values:[])consumable(k,value);
 for(const variant of request.consumableVariants||[])for(const line of String(variant).split(';')){const match=line.trim().match(/^(food|flask|potion|augmentation|temporary_enchant)=(.*)$/);if(match)consumable(match[1],match[2]);}
 const id=(value,kind)=>{if(!/^\d+$/.test(String(value))||!Number.isSafeInteger(+value)||+value<0){error(`${kind}: ${value} must be a non-negative integer ID.`);return false;}return +value!==0;};
 const gem=value=>{if(!id(value,'Gem'))return;const item=metadata[value];if(!item)unknown(`Gem ${value} is missing from the installed dataset.`);else if(item.classId!==3)error(`${item.name||value} (${value}) is not a gem.`);};
 const slotTypes={head:[1],neck:[2],shoulder:[3],back:[16],chest:[5,20],wrist:[9],hands:[10],waist:[6],legs:[7],feet:[8],finger:[11],finger1:[11],finger2:[11],main_hand:[13,15,17,21,26],off_hand:[13,14,17,22,23]};
 const matchingEnchantCatalog=!request.engineCommit||!catalog.engineCommit||request.engineCommit===catalog.engineCommit;
 const character=parseProfile(request.profile,metadata),selected=new Set(Object.values(request.selection||{}).flat());
 const characterClass=character.actorCount===1?character.class:null;
 const enchant=(value,{slot,item}={})=>{
  if(!id(value,'Enchant'))return;
  if(!matchingEnchantCatalog){unknown(`Enchant ${value} was checked against a different engine build.`);return;}
  const entries=enchantEntries(catalog,value),types=slotTypes[slot];
  const classConflict=enchantClassConflict(catalog,value,characterClass,ptr,request.engineCommit);
  if(classConflict){
   const message=`${entries[0]?.name||`Enchant ${value}`} ${classConflict}.`;
   if(slot)warnings.add(`${message} It was skipped for ${slot}.`);
   else if(item)error(`${message} Correct the enchant on ${item.name} (${item.slot}) in the SimC profile or re-export your gear.`);
   else error(message);
   return;
  }
  if(!entries.length)unknown(`Enchant ${value} is missing from the installed catalog.`);
  else if(item&&incompatibleEnchant(catalog,value,item))
   error(`Enchant ${value} (${entries[0].name}) cannot be used on ${item.name} (${item.slot}). Correct the enchant in the SimC profile or re-export your gear.`);
  else if(types&&!entries.some(entry=>!entry.inventoryMask||types.some(type=>(entry.inventoryMask&2**type)!==0)))
   error(`Enchant ${value} (${entries[0].name}) cannot be used on ${slot}.`);
  else {
   const warning=enchantProfessionWarning(catalog,value,ptr,request.engineCommit);
   if(warning)warnings.add(warning);
  }
 };
 for(const item of character.items.filter(i=>i.section==='Equipped'||selected.has(i.key))){
  if(item.id&&!metadata[item.id])unknown(`Item ${item.id} (${item.slot}) is missing from the installed dataset.`);
  for(const value of String(item.gems||'').split('/').filter(Boolean))gem(value);
  const enchantId=namedRestrictedEnchantId(catalog,field(item.line,'enchant'),ptr,request.engineCommit)||item.enchant;
  if(enchantId){
   enchant(enchantId,{item});
   const conflict=enchantItemLevelConflict(catalog,enchantId,item.ilvl,ptr,request.engineCommit);
   if(conflict&&!incompatibleEnchant(catalog,enchantId,item))
    warnings.add(`${enchantEntries(catalog,enchantId)[0]?.name||`Enchant ${enchantId}`} ${conflict}. ${item.name} is Item Level ${item.ilvl}. The imported enchant is preserved.`);
  }
 }
 const rules=request.enhancementPolicy;
 if(request.type==='topgear'&&(rules?.alwaysUse||rules?.onlyMaxColors)&&
    !Object.values(request.gemChoices||{}).flat().some(id=>metadata[id]?.name?.includes('Eversong Diamond'))){
   const fixed=!rules.replaceExisting&&Object.values(character.equipped).some(line=>
     String(field(line,'gem_id')||'').split('/').some(id=>metadata[id]?.name?.includes('Eversong Diamond')));
   if(!fixed||rules.alwaysUse)error('Please select a meta gem.');
 }
 for(const values of Object.values(request.gemChoices||{}))for(const value of values)gem(value);
 for(const [slot,values]of Object.entries(request.enchantChoices||{}))for(const value of values)enchant(value,{slot});
 for(const variant of request.itemVariants||[]){for(const value of String(variant.changes?.gem_id||'').split('/').filter(Boolean))gem(value);if(variant.changes?.enchant_id)enchant(variant.changes.enchant_id);}
 const entries=new Map((folio.rows||[]).flatMap(row=>row.choices.map(c=>[String(c.entry),row.row])));
 for(const [row,values]of Object.entries(request.folioChoices||{}))for(const value of values){const entry=canonicalFolioTalents(String(value));if(entries.get(entry)!==Number(row))error(`Folio rune ${value} is not a supported choice for row ${row}.`);}
 const folioLines=[...input.matchAll(/^omnium_talents=([^\r\n]*)/gm)].map(m=>m[1]);
 for(const value of folioLines.slice(-1)){
  const rows=new Map();for(const pair of canonicalFolioTalents(value).split('/').filter(Boolean)){
   const [entry,rank='1']=pair.split(':');if(!/^\d+$/.test(rank)||+rank<1){error(`Folio ${entry}: rank must be a positive integer.`);continue;}
   if(!entries.has(entry)){unknown(`Folio rune ${entry} is not in the installed catalog.`);continue;}
   const row=entries.get(entry);if(rows.has(row)&&rows.get(row)!==entry)error(`Omnium Folio row ${row} contains multiple active runes. Import a single active choice per row.`);rows.set(row,entry);
  }
 }
 return{errors:[...errors],warnings:[...warnings]};
}
export function assertSelections(request,metadata,catalog,folio){const result=selectionPreflight(request,metadata,catalog,folio);if(result.errors.length)throw Error('Fix these selections before running:\n'+result.errors.join('\n'));return result.warnings;}
