import {readFileSync} from 'node:fs';
import {parseProfile} from '../../src/core/profile.mjs';
import {field} from '../../src/core/profile.mjs';
const parsed=parseProfile(readFileSync('resources/examples/warrior.simc','utf8'));
const summary={id:123,name:'Fixture',level:90,character_class:{id:1},race:{id:3},realm:{name:'Test Realm'},active_spec:{id:72},last_login_timestamp:1700000000000};
const specializations={character:{id:123},active_specialization:{id:72},specializations:[{specialization:{id:72},loadouts:[{is_active:true,talent_loadout_code:parsed.talents,selected_class_talents:[],selected_spec_talents:[]}]}]};
const slots={head:'HEAD',neck:'NECK',shoulder:'SHOULDER',back:'BACK',chest:'CHEST',wrist:'WRIST',hands:'HANDS',waist:'WAIST',legs:'LEGS',feet:'FEET',finger1:'FINGER_1',finger2:'FINGER_2',trinket1:'TRINKET_1',trinket2:'TRINKET_2',main_hand:'MAIN_HAND',off_hand:'OFF_HAND'};
const equipment={character:{id:123},equipped_items:parsed.items.map(i=>({item:{id:i.id},slot:{type:slots[i.slot]},bonus_list:String(i.bonusIds||'').split('/').filter(Boolean).map(Number),enchantments:i.enchant?[{enchantment_id:+i.enchant,enchantment_slot:{id:0}}]:[],sockets:String(i.gems||'').split('/').filter(Boolean).map(id=>({item:{id:+id}})),level:{value:i.ilvl||334}}))};

// Deliberate API-shape fixture values, not a claim about a live character's stats.
for(let i=0;i<parsed.items.length;i++){equipment.equipped_items[i].stats=[{type:{type:'STAMINA'},value:100},{type:{type:'STRENGTH'},value:50}];const crafted=field(parsed.items[i].line,'crafted_stats');if(crafted)equipment.equipped_items[i].modified_crafting_stat=crafted.split('/').map(id=>({id:+id}));}
export {summary,equipment,specializations};
