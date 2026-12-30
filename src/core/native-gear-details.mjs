import {field} from './profile.mjs';

const slots={Head:'head',Neck:'neck',Shoulders:'shoulder',Back:'back',Chest:'chest',Wrists:'wrist',Hands:'hands',Waist:'waist',Legs:'legs',Feet:'feet',Finger1:'finger1',Finger2:'finger2',Trinket1:'trinket1',Trinket2:'trinket2','Main Hand':'main_hand','Off Hand':'off_hand'};
const statNames={Str:'Strength',Agi:'Agility',Sta:'Stamina',Int:'Intellect',Spi:'Spirit',StrAgi:'Strength or Agility',StrInt:'Strength or Intellect',AgiInt:'Agility or Intellect',StrAgiInt:'Primary Stat',AP:'Attack Power',SP:'Spell Power',Crit:'Critical Strike',Haste:'Haste',Mastery:'Mastery',Vers:'Versatility',Leech:'Leech',RunSpeed:'Speed',Avoidance:'Avoidance',Armor:'Armor',BonusArmor:'Bonus Armor',Health:'Health',Mana:'Mana',Dodge:'Dodge',Parry:'Parry',BlockR:'Block Rating',Hit:'Hit Rating',Exp:'Expertise',Resil:'Resilience',PvPP:'PvP Power'};

const triggers={equip:'Equip',use:'Use',no_delay_use:'Use',chance_on_hit:'Chance on hit'};
const entities={amp:'&',apos:"'",quot:'"',lt:'<',gt:'>',nbsp:' '};

function itemEffects(details){
  const block=details.match(/<br\s*\/?\s*>item effects: \{ ([\s\S]*?) \}(?=<br|$)/)?.[1];
  if(!block)return [];
  const effects=new Map();
  const entries=/(?:^|, )(equip|use|no_delay_use|chance_on_hit): <a href="https:\/\/[^"\s]+?\/spell=(\d+)(?:\?[^"\s]*)?">([^<>]+)<\/a>/g;
  for(const [,trigger,spell,name] of block.matchAll(entries)){
    const label=triggers[trigger],id=Number(spell);
    const text=name.replace(/&(#x[\da-f]+|#\d+|\w+);/gi,(entity,key)=>{
      if(key[0]!=='#')return entities[key]??entity;
      const code=key[1].toLowerCase()==='x'?Number.parseInt(key.slice(2),16):Number(key.slice(1));
      return code>0&&code<=0x10ffff?String.fromCodePoint(code):entity;
    }).trim();
    if(Number.isSafeInteger(id)&&id>0&&text)effects.set(`${label}:${id}`,{id,label,name:text});
  }
  return [...effects.values()];
}

// The matching HTML row supplies base armor, passive enchants, and named
// effects that aren't included in SimulationCraft's JSON gear record.
export function nativeGearDetails(html,gear){
  const table=/<div class="player-section gear">[\s\S]*?<table\b[^>]*>([\s\S]*?)<\/table>/.exec(html)?.[1];
  if(!table)return {};
  const rows=/<tr>\s*<th class="left">[^<]*<\/th>\s*<th class="left">([^<]+)<\/th>\s*<td class="left">([\s\S]*?)<\/td>\s*<\/tr>\s*<tr>\s*<th class="left" colspan="2"><\/th>\s*<td class="left small">([\s\S]*?)<\/td>\s*<\/tr>/g;
  const result={};
  for(const [,label,item,details] of table.matchAll(rows)){
    if(!Object.hasOwn(slots,label))continue;
    const slot=slots[label],data=gear[slot]||gear[({shoulder:'shoulders',wrist:'wrists'})[slot]];
    const itemId=field(data?.encoded_item,'id');
    const link=item.match(/\bhref="https:\/\/[^"\s]+?\/item=(\d+)\?([^"\s]*)"/);
    const level=Number(details.match(/^ilevel: (\d+)(?:,|$)/)?.[1]);
    if(!itemId||!link||link[1]!==itemId||level!==data.ilevel)continue;
    const effects=itemEffects(details);
    const base=details.match(/, stats: \{ ([^{}<>]+) \}/)?.[1];
    const armor=Number(base?.match(/(?:^|, )([\d,]+) Armor(?:, |$)/)?.[1].replaceAll(',',''));
    if(Number.isFinite(armor)&&armor>0)result[slot]={armor};
    if(effects.length)result[slot]={...result[slot],itemEffects:effects};
    const enchantId=field(data.encoded_item,'enchant_id'),token=field(data.encoded_item,'enchant');
    const block=details.split('<br')[0].match(/, enchant: \{ ([^{}<>]+) \}/)?.[1];
    if(!block)continue;
    const suffix=block.match(/ \(([a-z0-9_]+)\)$/i);
    const lineEnchant=new URLSearchParams(link[2].replaceAll('&amp;','&')).get('ench');
    if(token?suffix?.[1]!==token.toLowerCase():!enchantId||lineEnchant!==enchantId)continue;
    const values=block.slice(0,suffix?.index??block.length).split(', ');
    const stats=values.flatMap(value=>{
      const match=value.match(/^\+(-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?) ([A-Za-z]+)$/);
      if(!match||!Object.hasOwn(statNames,match[2]))return [];
      const amount=Number(match[1].replaceAll(',',''));
      return Number.isFinite(amount)&&amount!==0?[{name:statNames[match[2]],value:amount}]:[];
    });
    if(stats.length)result[slot]={...result[slot],enchantStats:stats};
  }
  return result;
}

export function withNativeGearDetails(gear,details){
  return Object.fromEntries(Object.entries(gear).map(([slot,item])=>{
    const row=details[({wrists:'wrist',shoulders:'shoulder'})[slot]||slot];
    return [slot,row?{...item,...row}:item];
  }));
}
