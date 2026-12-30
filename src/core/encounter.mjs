import {DEFAULT_PRECISION} from './precision.mjs';
export const FIGHT_STYLES = [
 {value:'Patchwerk',label:'Patchwerk',description:'Stationary targets with no scripted movement or adds.'},
 {value:'DungeonSlice',label:'Dungeon Slice',description:'Six-minute dungeon sample with scripted bosses and add waves. The engine controls duration and targets; suitability depends on your specialization.'},
 {value:'Dummy',label:'Target Dummy',description:'Targets stay at 100% health. External raid buffs and consumables are disabled; your own class may still provide buffs.'},
 {value:'ExecutePatchwerk',label:'Execute Patchwerk',description:'Stationary targets start at 20% health to test execute-range damage.'},
 {value:'HecticAddCleave',label:'Hectic Add Cleave',description:'Regular waves of five adds with frequent movement, in addition to the selected bosses.'},
 {value:'LightMovement',label:'Light Movement',description:'Occasional short movement during an otherwise stationary fight.'},
 {value:'HeavyMovement',label:'Heavy Movement',description:'Frequent movement over varying distances.'},
 {value:'CastingPatchwerk',label:'Casting Patchwerk',description:'Stationary targets continuously cast, enabling effects that depend on enemy casting.'},
 {value:'CleaveAdd',label:'Cleave Add',description:'A stationary boss encounter with one periodically spawning add.'},
 {value:'beastlord',label:'Beastlord (legacy)',description:'An older scripted encounter with beast packs, spears and intermittent movement.'},
];
export const FIGHT_LENGTHS=[[20,'20 seconds'],[40,'40 seconds'],[60,'1 minute'],[90,'1 minute, 30 seconds'],[120,'2 minutes'],[180,'3 minutes'],[240,'4 minutes'],[300,'5 minutes'],[360,'6 minutes'],[420,'7 minutes'],[480,'8 minutes'],[540,'9 minutes'],[600,'10 minutes']];
export const RAID_BUFF_LABELS={bloodlust:'Bloodlust / Heroism',arcane_intellect:'Arcane Intellect',battle_shout:'Battle Shout',mark_of_the_wild:'Mark of the Wild',power_word_fortitude:'Power Word: Fortitude',mystic_touch:'Mystic Touch',chaos_brand:'Chaos Brand',skyfury:'Skyfury',hunters_mark:'Hunter’s Mark',bleeding:'Bleeding'};
export const CONSUMABLE_KINDS=['flask','food','potion','augmentation','temporary_enchant'];
export function simulationDefaults(threads=2){return{fightStyle:'Patchwerk',fightLength:300,numEnemies:1,iterations:DEFAULT_PRECISION.iterations,targetError:DEFAULT_PRECISION.targetError,varyCombatLength:.2,threads,seed:12345,ptr:false,buffs:Object.fromEntries(Object.keys(RAID_BUFF_LABELS).map(k=>[k,true])),consumables:Object.fromEntries(CONSUMABLE_KINDS.map(k=>[k,true])),extraOptions:''};}
export function effectiveEncounter(options={}){
 const fightStyle=options.fightStyle==='TargetDummy'?'Dummy':options.fightStyle||'Patchwerk',dungeon=fightStyle==='DungeonSlice',dummy=fightStyle==='Dummy'||!!options.dummyMode;
 return{fightStyle,dungeon,dummy,fightLength:dungeon?360:options.fightLength??300,numEnemies:dungeon?1:options.numEnemies??1,description:FIGHT_STYLES.find(s=>s.value===fightStyle)?.description||'Custom native fight style.'};
}

export function powerInfusionSchedule(value) {
 const text=String(value??'').trim();
 if(!text)return [];
 const parts=text.split('/').map(part=>part.trim());
 if(parts.length>30||parts.some(part=>!/^\d+(?:\.\d+)?$/.test(part)||Number(part)>7200)){
  throw Error('Enter up to 30 Power Infusion times from 0 to 7,200 seconds, separated by slashes.');
 }
 return [...new Set(parts.map(Number))].sort((a,b)=>a-b);
}
