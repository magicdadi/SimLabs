import {ArrowRight} from 'lucide-react';
import React from 'react';
import {FlaskConical,Utensils} from 'lucide-react';
import CharacterPortrait from './CharacterPortrait';
import {ItemHover,ItemIcon} from './ItemTools';
import {number,pretty} from './Results';

export function ReportConsumables({setup,catalog,compact=false}:any){return <div className={`report-consumables ${compact?'compact':''}`}>{(setup?.consumables||[]).filter((c:any)=>!compact||['flask','food'].includes(c.kind)||c.changed).map((c:any)=><div className={`report-consumable ${c.changed?'changed':''}`} data-changed={!!c.changed} key={c.kind} data-consumable={c.kind} title={`${pretty(c.kind)}: ${pretty(c.name)}${c.rank>0?` (Rank ${c.rank})`:''}${c.changed?` - Replaces ${pretty(c.originalName)}`:''}`} >{c.id?<ItemHover descriptionOnly item={{...c,slot:c.kind,section:'Consumable',tooltipNote:c.changed?`Replaces ${pretty(c.originalName)}`:undefined,line:`${c.kind}=${c.token}`}} catalog={catalog}><ItemIcon id={c.id} quality={c.quality}/></ItemHover>:compact?<span className="report-consumable-placeholder" role="img" aria-label={`${pretty(c.kind)}: ${pretty(c.name)}`}>{c.kind==='food'?<Utensils size={15}/>:<FlaskConical size={15}/>}</span>:null}{!compact&&<span><small>{pretty(c.kind)}</small><strong>{pretty(c.name)}{c.rank>0?` (Rank ${c.rank})`:''}</strong>{c.changed&&<small className="consumable-before">Replaces {pretty(c.originalName)}</small>}</span>}</div>)}</div>;}

function GearSwaps({setup,equippedSetup,catalog,nerd}:any) {
  if(!equippedSetup || !setup.changedSlots.length) return null;
  function inspect(loadout:any,slot:string) {
    const item=loadout.items.find((entry:any)=>entry.slot===slot);
    if(!item) return <span className="swap-empty">Empty</span>;
    return <ItemHover item={item} compareWith={loadout===setup?equippedSetup.items.find((entry:any)=>entry.slot===slot):undefined} profile={loadout.profile} catalog={catalog} nerd={nerd}>
      <ItemIcon id={item.id} quality={item.quality}/>
      <span className="swap-item-name">{item.name}{item.ilvl ? ' · '+item.ilvl : ''}</span>
    </ItemHover>;
  }
  return <div className="gear-swaps" aria-label="Equipment changes">
    {setup.changedSlots.map((slot:string)=>{
      const from=equippedSetup.items.find((entry:any)=>entry.slot===slot);
      const to=setup.items.find((entry:any)=>entry.slot===slot);
      const details=[];
      if(from && to) {
        if(from.gems!==to.gems) details.push('Gems');
        if(from.enchant!==to.enchant) details.push('Enchant');
        const stats=(entry:any)=>entry.line?.match(/(?:^|,)crafted_stats=([^,]+)/)?.[1];
        if(stats(from)!==stats(to))details.push('Stats');
        const diff=from.ilvl>0&&to.ilvl>0?to.ilvl-from.ilvl:0;
        if(diff)details.unshift((diff>0?'+':'')+diff+' ilvl');
      }
      return <div key={slot} className="gear-swap">
        <span>{pretty(slot)}{details.length>0&&<small>{details.join(' · ')}</small>}</span>
        <div aria-label="Equipped">{inspect(equippedSetup,slot)}</div>
        <ArrowRight size={15} aria-label="Replace with"/>
        <div aria-label="Replacement">{inspect(setup,slot)}</div>
      </div>;
    })}
  </div>;
}

export default function ReportEquipment({job,equippedSetup,onRankings,onBest,setup,catalog,nerd,baseline,onToggle,selected,selectedDps}:any){
 if(!setup)return <div className="panel report-equipment-loading">Loading saved equipment…</div>;
 const consumableCount=setup.consumables.filter((entry:any)=>entry.changed).length;
 const changes=[
   setup.changedSlots.length&&`${setup.changedSlots.length} gear slot${setup.changedSlots.length===1?'':'s'}`,
   consumableCount&&`${consumableCount} consumable${consumableCount===1?'':'s'}`,
 ].filter(Boolean).join(' · ');
 const item=(slot:string)=>{const i=setup.items.find((i:any)=>i.slot===slot),changed=setup.changedSlots.includes(slot);return <div key={slot} className={`report-slot ${changed?'changed':''}`} data-slot={slot} data-changed={changed}>{i?<ItemHover item={i} compareWith={changed?equippedSetup?.items?.find((entry:any)=>entry.slot===slot):undefined} profile={setup.profile} catalog={catalog} nerd={nerd}><ItemIcon id={i.id} quality={i.quality}/><span className="report-slot-name"><strong className={`quality-text-${i.quality||4}`}>{i.name}</strong><small>{pretty(slot)} · {i.ilvl?`Item level ${i.ilvl}`:'Level resolved on hover'}{i.changed?' · Changed':''}</small>{i.enchant&&<small className="report-enchant">{catalog?.enchantNames?.[i.enchant]||'Enchanted'}</small>}{i.gems&&<span className="report-gems">{String(i.gems).split('/').filter(id=>id!=='0').map((id,index)=><ItemIcon key={index} id={+id} quality={3}/>)}</span>}{i.original&&<small className="report-replaced">Replaces {i.original.name}</small>}</span></ItemHover>:<span className="empty-slot">{pretty(slot)} · {changed?'Removed':'Empty'}</span>}</div>;};
 return <section className="report-equipment panel"><div className="report-equipment-heading"><div className="report-character-header"><CharacterPortrait character={job.character} color="#e2b65f"/><div className="report-character-identity"><strong>{job.character?.name}</strong><span>{pretty(job.character?.spec)} {pretty(job.character?.class)}</span><small>Level {job.character?.level} · {pretty(job.character?.race)}</small></div></div><div className="report-heading-context"><h2>{baseline?'Your equipped gear':selected||'Your top gear'}</h2><p>{baseline?'Original equipped baseline':'Gear and consumable changes are highlighted in yellow'}</p></div><div className="report-heading-dps"><b>{number(selectedDps)} <small>DPS</small></b><span className="report-changes-note">{changes||(baseline?'Equipped gear':'Gear and consumables unchanged')}</span></div><div className="equipment-controls">
      {onToggle&&<button className="button secondary" onClick={onToggle}>{baseline ? onBest ? 'Show selected setup' : 'Show best setup' : 'Show equipped'}</button>}
      {onBest&&<button className="text-button" onClick={onBest}>Reset selection</button>}
      {onRankings&&<button className="text-button" onClick={onRankings}>View rankings</button>}
    </div></div>
    <GearSwaps setup={setup} equippedSetup={equippedSetup} catalog={catalog} nerd={nerd}/>
    <ReportConsumables setup={setup} catalog={catalog}/><div className="wow-character-pane"><div className="report-left-slots">{['head','neck','shoulder','back','chest','wrist'].map(item)}</div><div className="report-right-slots">{['hands','waist','legs','feet','finger1','finger2','trinket1','trinket2'].map(item)}</div><div className="report-weapons">{['main_hand','off_hand'].map(item)}</div></div>{setup.extra?.length>0&&<div className="report-special-changes"><strong>Other setup changes</strong>{setup.extra.map((line:string)=><span key={line}>{pretty(line.split('=')[0])}: {line.split('=').slice(1).join('=')}</span>)}</div>}</section>;
}
