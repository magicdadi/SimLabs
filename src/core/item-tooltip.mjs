import {enchantClassRequirement,enchantItemLevelRequirement,enchantProfessionRequirement,namedRestrictedEnchantId} from './enchant-eligibility.mjs';
const field=(text,key)=>String(text||'').match(new RegExp('(?:^|,)'+key+'=([^,\\r\\n]*)'))?.[1]??null;
const statNames={armor:'Armor',weapon_dps:'Weapon DPS',speed:'Weapon Speed',str:'Strength',agi:'Agility',int:'Intellect',strint:'Strength or Intellect',agiint:'Agility or Intellect',stragi:'Strength or Agility',stragiint:'Primary Stat',stamina:'Stamina',crit_rating:'Critical Strike',haste_rating:'Haste',versatility_rating:'Versatility',mastery_rating:'Mastery',leech_rating:'Leech',avoidance_rating:'Avoidance',speed_rating:'Speed'};
const primaryNames={str:'Strength',agi:'Agility',int:'Intellect'};
const primaryGroups={strint:['str','int'],agiint:['agi','int'],stragi:['str','agi'],stragiint:['str','agi','int']};
const gearLine=/^(head|neck|shoulders?|back|chest|wrists?|hands|waist|legs|feet|finger[12]|trinket[12]|main_hand|off_hand)\s*=\s*(.*)$/;
const craftedNames={32:'Critical Strike',36:'Haste',40:'Versatility',49:'Mastery'};
export function itemTooltipSet(members,profile,itemLine){
 const ids=new Set(members.map(member=>member.id)),equipped=new Map();
 if(typeof profile!=='string'||!profile.trim())return {count:null,members};
 for(const raw of (profile+'\n'+(itemLine||'')).split(/\r?\n/)){
  const row=raw.trim().match(gearLine);
  if(row)equipped.set({shoulders:'shoulder',wrists:'wrist'}[row[1]]||row[1],Number(field(row[2],'id')));
 }
 const active=new Set([...equipped.values()].filter(id=>ids.has(id)));
 return {count:active.size,members:members.map(member=>({...member,equipped:active.has(member.id)}))};
}

export function itemTooltipModifiers(item,native=null){
 const read=(name,key)=>field(item.line,key)??item[name]??field(native?.encoded_item,key);
 return {bonusIds:read('bonusIds','bonus_id'),gems:read('gems','gem_id'),enchant:read('enchant','enchant_id')};
}

export function itemTooltipModel(item,catalog={},native=null,ptr=false,engineCommit=catalog.engineCommit,primary=null){
 const encoded=native?.encoded_item||item.line||'',modifiers=itemTooltipModifiers(item,native);
 const rawGems=modifiers.gems,ids=rawGems?String(rawGems).split('/'):[]; 
 const bonusIds=String(modifiers.bonusIds??'').split('/').map(Number),socketBonus=bonusIds.some(id=>catalog.socketBonusIds?.includes(id));
 const count=Math.max(ids.length,(item.sockets||[]).filter(Boolean).length,socketBonus?1:0);
 const sockets=Array.from({length:count},(_,index)=>{const id=Number(ids[index])||0,gem=catalog.gems?.find(g=>g.id===id)||item.gemDetails?.find(g=>g.id===id);return{id,index,empty:!id,name:id?gem?.name||catalog.itemNames?.[id]||`Gem ${id}`:'Empty socket',quality:gem?.quality??3,rank:gem?.rank||null,effect:gem?.statLabel||(!/\$/.test(gem?.description||'')?gem?.description:null)};});
 const symbolic=field(encoded,'enchant');
 const enchantId=namedRestrictedEnchantId(catalog,symbolic,ptr,engineCommit)||modifiers.enchant;
 const enchantRow=catalog.enchants?.find(e=>String(e.id)===String(enchantId)),enchantName=enchantRow?.name||catalog.enchantNames?.[enchantId];
 const requiredClass=enchantClassRequirement(catalog,enchantId,ptr,engineCommit);
 const profession=enchantProfessionRequirement(catalog,enchantId,ptr,engineCommit);
 const requirement=[requiredClass&&`Requires ${requiredClass}`,profession&&`Requires ${profession}`,enchantItemLevelRequirement(catalog,enchantId,ptr,engineCommit)].filter(Boolean).join(' · ');
 const enchant=(enchantId||symbolic)?{
  id:enchantId||null,name:enchantId?(enchantName&&!/\$/.test(enchantName)?enchantName:`Enchant ${enchantId}`):symbolic.replace(/_/g,' '),
  rank:enchantRow?.rank||null,itemId:enchantRow?.itemId||null,
  ...(requirement?{requirement}:{}),
  ...(native?.enchantStats?.length?{stats:native.enchantStats}:{}),
 }:null;
 const stats=Object.entries(statNames).flatMap(([key,name])=>{
  const value=native?.[key];
  if(!Number.isFinite(value)||value===0)return [];
  const group=primaryGroups[key];
  if(group&&primary)return group.map(stat=>({key:key+'-'+stat,name:primaryNames[stat],value,secondary:false,inactive:stat!==primary}));
  return [{key,name,value,secondary:key.endsWith('_rating'),inactive:!!(primary&&primaryNames[key]&&primary!==key)}];
 }).sort((a,b)=>Number(a.inactive)-Number(b.inactive));
 const level=native?.ilevel??item.ilvl??null;
 const policy=catalog.season?.droptimizer?.rewardPolicy;
 const tracks=policy?.trackBonusIds??{};
 const upgrade=Object.entries(tracks).flatMap(([name,levels])=>Object.entries(levels).map(([rankLevel,id],index)=>({name,level:Number(rankLevel),id,rank:index+1,max:Object.keys(levels).length}))).find(row=>row.level===level&&bonusIds.includes(row.id));
 const contexts=new Set(bonusIds.map(id=>policy?.raidContextBonuses?.[id]).filter(Boolean));
 const difficulty=!ptr&&engineCommit===catalog.engineCommit&&contexts.size===1?[...contexts][0]:null;
 return {quality:item.quality??4,level,stats,sockets,enchant,upgrade,difficulty,itemEffects:native?.itemEffects??[],itemObservations:native?.itemObservations??[],gemOverride:!rawGems?field(encoded,'gems'):null,craftedStats:[...new Set(String(field(item.line,'crafted_stats')||'').split('/').map(id=>craftedNames[id]).filter(Boolean))].join(' / '),setName:item.setId?catalog.setNames?.[item.setId]||`Equipment set ${item.setId}`:null};
}
