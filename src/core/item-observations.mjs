import {field} from './profile.mjs';

export function withItemObservations(equipment,player){
  const gear=Object.entries(equipment).map(([slot,item])=>({slot,item,id:Number(field(item?.encoded_item,'id'))}));
  const duration=player.collected_data?.fight_length?.mean;
  const damage=Number.isFinite(duration)&&duration>0?(player.stats||[]).filter(stat=>stat.type==='damage'
    &&Number.isSafeInteger(stat.item_id)&&stat.item_id>0&&Number.isSafeInteger(stat.id)&&stat.id>0
    &&Number.isFinite(stat.compound_amount)&&stat.compound_amount>0):[];
  const buffs=(player.buffs||[]).filter(buff=>!buff.source&&Number.isSafeInteger(buff.spell)&&buff.spell>0
    &&Number.isFinite(buff.uptime)&&buff.uptime>=0&&buff.uptime<=100);
  const observations=new Map();
  const record=(targets,metric)=>{
    if(targets.length!==1)return;
    const slot=targets[0].slot;
    if(!observations.has(slot))observations.set(slot,[]);
    observations.get(slot).push(metric);
  };

  for(const group of Map.groupBy(damage,stat=>`${stat.item_id}:${stat.id}`).values()){
    if(group.length!==1)continue;
    const stat=group[0];
    record(gear.filter(item=>item.id===stat.item_id),{
      id:stat.id,name:stat.spell_name||stat.name||`Spell ${stat.id}`,kind:'dps',value:stat.compound_amount/duration,
    });
  }
  for(const group of Map.groupBy(buffs,buff=>buff.spell).values()){
    if(group.length!==1)continue;
    const buff=group[0];
    const targets=buff.item?.id
      ?gear.filter(({id,item})=>id===buff.item.id&&(!buff.item.ilevel||item.ilevel===buff.item.ilevel))
      :gear.filter(({item})=>item?.itemEffects?.some(effect=>effect.id===buff.spell));
    record(targets,{id:buff.spell,name:buff.spell_name||buff.name||`Spell ${buff.spell}`,kind:'uptime',value:buff.uptime});
  }
  return Object.fromEntries(gear.map(({slot,item})=>[slot,observations.has(slot)?{...item,itemObservations:observations.get(slot)}:item]));
}
