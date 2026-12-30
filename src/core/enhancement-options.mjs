import {canonicalFolioTalents} from './folio.mjs';
import {reviseItemVariant}from'./item-options.mjs';
import {enchantClassConflict,enchantEntries,enchantItemLevelConflict,incompatibleEnchant,namedRestrictedEnchantId}from'./enchant-eligibility.mjs';
import {requestUsesPtr} from './item-catalog.mjs';
import {field} from './profile.mjs';
const schools=['fire_shot','lobbing_fire_nova','curing_whiff','mending_breath','sleepy_ruby_warmth','under_red_wings'];
export function expandEnchants(item,slot,request,character,metadata,catalog,warnings){
  if(!item?.id)return[item];
  const policy=request.enhancementPolicy,replace=policy?.replaceExisting===true;
  const selected=request.enchantChoices?.[slot]||request.enchantChoices?.[slot.startsWith('finger')?'finger':slot]||[];
  if(!selected.length)return[item];
  const comparisonCatalog=request.engineCommit&&catalog?.engineCommit!==request.engineCommit?null:catalog;
  const ptr=requestUsesPtr(request);
  const currentEnchant=namedRestrictedEnchantId(comparisonCatalog,field(item.line,'enchant'),ptr)||item.enchant;
  if(policy&&currentEnchant&&currentEnchant!=='0'&&!replace)return[item];
  const selectedEnchants=[...new Set(selected)].filter(id=>{
    if(enchantClassConflict(comparisonCatalog,id,character.class,ptr)||incompatibleEnchant(comparisonCatalog,id,item))return false;
    if(String(id)===String(currentEnchant))return true;
    const conflict=enchantItemLevelConflict(comparisonCatalog,id,item.ilvl,ptr);
    if(!conflict)return true;
    const name=enchantEntries(comparisonCatalog,id)[0]?.name||`Enchant ${id}`;
    warnings?.add(`${name} ${conflict} and was skipped for ${item.name} (Item Level ${item.ilvl}).`);
    return false;
  });
  const enchants=policy&&selectedEnchants.length?selectedEnchants:[null,...selectedEnchants];
  const variants=new Map();
  for(const enchant of enchants){
    if(enchant===null||String(enchant)===String(currentEnchant||'')){
      variants.set(item.key,item);
      continue;
    }
    const changes={...item.changes,enchant_id:String(enchant)};
    if(!/^\d*$/.test(changes.enchant_id??''))throw Error('Enchant choices must be numeric IDs.');
    const v=reviseItemVariant(character,item,changes,metadata,comparisonCatalog,ptr);
    variants.set(v.key,{...item,...v,upgradeCosts:item.upgradeCosts,upgrade:item.upgrade,displayName:`${v.name} [enchant ${enchant}]`});
  }
  return[...variants.values()];
}
export function specialOptionVariants(request,profile,folio){
  let groups=[[]];
  const multiply=options=>{groups=groups.flatMap(g=>[g,...options.map(o=>[...g,...o])]);};
  const active=new Map(canonicalFolioTalents(profile.match(/^\s*omnium_talents\s*=\s*([^\r\n]+)/m)?.[1]||'').split('/').filter(Boolean).map(v=>{const[id,rank]=v.split(':');return[+id,+rank||1];}));
  let folios=[active],hasFolio=false;
  for(const row of folio?.rows||[]){const picked=(request.folioChoices?.[row.row]||[]).map(id=>Number(canonicalFolioTalents(String(id))));if(!picked.length)continue;hasFolio=true;const allowed=new Set(row.choices.map(c=>c.entry));for(const id of picked)if(!allowed.has(+id))throw Error('Unknown Omnium Folio rune.');const old=row.choices.find(c=>active.has(c.entry));const choices=[...(old?[old.entry]:[null]),...new Set(picked.map(Number))];folios=folios.flatMap(map=>choices.map(id=>{const next=new Map(map);for(const c of row.choices)next.delete(c.entry);if(id)next.set(id,active.get(id)||1);return next;}));}
  if(hasFolio){const seen=new Set();const variants=folios.map(map=>'omnium_talents='+[...map].sort((a,b)=>a[0]-b[0]).map(([id,rank])=>`${id}:${rank}`).join('/')).filter(line=>{if(seen.has(line))return false;seen.add(line);return line!=='omnium_talents='+[...active].sort((a,b)=>a[0]-b[0]).map(([id,rank])=>`${id}:${rank}`).join('/');});multiply(variants.map(line=>[line]));}
  const whelps=request.whelpChoices||[];const trainings=[];
  for(const entry of whelps){const pairs=String(entry.training||'').split('/');let total=0;for(const pair of pairs){const[k,n]=pair.split(':');if(!schools.includes(k)||!/^\d$/.test(n)||+n>6)throw Error('Invalid Ruby Whelp training.');total+=+n;}if(total>6)throw Error('Ruby Whelp training has at most six points.');trainings.push([`dragonflight.player.ruby_whelp_shell_training=${pairs.join('/')}`]);}if(trainings.length)multiply(trainings);
  const protocols=request.crucibleChoices||[];if(protocols.length)multiply(protocols.map(c=>['violence','sustenance','predation'].map(k=>{if(![0,1,false,true].includes(c[k]??0))throw Error('Invalid Crucible protocol.');return`midnight.crucible_of_erratic_energies_${k}=${c[k]?1:0}`;})));
  const seen=new Set();return groups.filter(g=>{const key=g.join('\n');if(seen.has(key))return false;seen.add(key);return true;});
}
