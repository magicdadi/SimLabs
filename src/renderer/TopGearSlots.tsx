import React,{useMemo,useState} from 'react';
import {Pencil,X} from 'lucide-react';
import {ItemHover,ItemIcon} from './ItemTools';
import {CLASS_IDS,usableSlots} from '../core/loot-filter.mjs';

const pair=(slot:string)=>slot==='finger1'||slot==='trinket1'?[slot,slot.slice(0,-1)+'2']:[slot];
const slotName=(slot:string)=>slot==='finger1'?'Rings':slot==='trinket1'?'Trinkets':slot.replace(/(finger|trinket)(\d)/,'$1 $2')
  .replaceAll('_',' ').replace(/\b\w/g,letter=>letter.toUpperCase());

function candidatesFor(slot:string,items:any[],character:any){
  const candidates=items.filter(item=>{
    const group=slot.replace(/\d+$/,'');
    const shared=['finger','trinket'].includes(group)&&item.slot.startsWith(group);
    const weapon=['main_hand','off_hand'].includes(slot)
      &&['main_hand','off_hand'].includes(item.slot)&&[13,17].includes(item.invType);
    if(item.slot!==slot&&!shared&&!weapon)return false;
    return !item.id||item.classId==null||usableSlots({
      ...item,curated:true,allowableClass:item.allowableClass??-1,quality:item.quality??4,stats:item.stats||[],
    },CLASS_IDS[character?.class],`${character?.class}_${character?.spec}`,true)?.includes(slot);
  });
  const equipped=(item:any)=>item.section==='Equipped'&&item.slot===slot;
  candidates.sort((a,b)=>(Number(b.ilvl)||0)-(Number(a.ilvl)||0)||Number(equipped(b))-Number(equipped(a)));
  if(slot==='off_hand'&&candidates.length)candidates.push({key:'empty',name:'Empty off hand',slot,line:'off_hand=',section:'No item',quality:1});
  return candidates;
}

export default function TopGearSlots({slots,items,character,selection,setSelection,profile,catalog,nerd,onEdit,onRemove}:any){
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState('all');
  const groups=useMemo(()=>slots.filter((slot:string)=>!["finger2","trinket2"].includes(slot)).map((slot:string)=>({
    slot,candidates:candidatesFor(slot,items,character),
  })).filter((group:any)=>group.candidates.length),[slots,items,character]);
  const search=query.trim().toLowerCase();
  const resetKeys=(slot:string)=>(character?.items||[])
    .filter((item:any)=>item.slot===slot&&item.section==='Equipped').map((item:any)=>item.key);
  const shown=groups.map(({slot,candidates}:any)=>{
    const equippedKeys=new Set<string>(pair(slot).flatMap(resetKeys));
    const selectedKeys=new Set<string>(pair(slot).flatMap(key=>selection[key]??resetKeys(key)));
    const baseline=candidates.filter((entry:any)=>equippedKeys.has(entry.key)).at(-1);
    const visible=candidates.filter((item:any)=>{
      if(filter==='higher'&&!(baseline?.ilvl>0&&Number(item.ilvl)>Number(baseline.ilvl)))return false;
      if(filter==='added'&&!(item.variant||item.createdSearchItem||item.createdCrafted))return false;
      if(filter==='selected'&&!selectedKeys.has(item.key)) return false;
      if(filter==='alternatives'&&equippedKeys.has(item.key)) return false;
      return equippedKeys.has(item.key)||!search||item.name.toLowerCase().includes(search)||String(item.id??'').includes(search);
    });
    return {slot,candidates,equippedKeys,selectedKeys,visible};
  }).filter(group=>group.visible.length);
  function updateSlot(slot:string,update:(keys:string[])=>string[]){
    setSelection((previous:Record<string,string[]>)=>{
      const updated={...previous};
      const keys=update([...new Set(pair(slot).flatMap(key=>previous[key]??resetKeys(key)))]);
      for(const target of pair(slot)){if(keys.length)updated[target]=keys;else delete updated[target];}
      return updated;
    });
  }
  return <div className="panel" id="topgear-items">
    <div className="panel-heading">
      <div><h2>Select your contenders</h2><p>Items are sorted by item level in each slot. The equipped setup is the comparison baseline.</p></div>
      <div className="button-group">
        <button type="button" className="button secondary small-button" onClick={()=>setSelection(Object.fromEntries(groups.map(({slot,candidates}:any)=>[slot,candidates.map((item:any)=>item.key)])))}>Select all</button>
        <button type="button" className="button secondary small-button" onClick={()=>setSelection({})}>Equipped only</button>
      </div>
    </div>
    {groups.length>0&&<div className="gear-filter-row"><label className="field contender-search"><span>Filter imported and added gear</span>
      <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Item name or ID"/>
    </label>
      <div className="gear-filters" role="group" aria-label="Gear visibility">
        {[['all','All gear'],['selected','Selected'],['alternatives','Alternatives'],['higher','Higher ilvl'],['added','Added & modified']].map(([key,title])=>
          <button type="button" key={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{title}</button>)}
      </div>
      <span role="status">{shown.length} of {groups.length} slots</span>
      {(filter!=='all'||query)&&<button className="text-button" onClick={()=>{setQuery('');setFilter('all');}}>Clear filters</button>}
    </div>}
    {groups.length>0&&!shown.length&&<p>No items match these filters.</p>}
    {groups.length===0?<p className="small muted">Import a SimC export with bags or vault gear to compare alternatives.</p>:<div className="gear-grid">
      {shown.map(({slot,candidates,equippedKeys,selectedKeys,visible})=>{
        const equipped=candidates.filter((candidate:any)=>equippedKeys.has(candidate.key)).at(-1);
        const highest=candidates.find((item:any)=>Number(item.ilvl)>0);
        const name=slotName(slot);
        return <div className="gear-slot" key={slot}>
          <div className="gear-slot-heading"><span>{name}</span><small>{selectedKeys.size} selected</small></div>
          <div className="gear-slot-controls">
            {highest&&<small>Highest item level {highest.ilvl}</small>}
            <button type="button" className="text-button" aria-label={`Include shown items in ${name}`}
              onClick={()=>updateSlot(slot,keys=>[...new Set([...keys,...visible.map((item:any)=>item.key)])])}>Include shown</button>
            <button type="button" className="text-button" aria-label={`Reset ${name} to equipped`}
              onClick={()=>updateSlot(slot,()=>[])}>Reset slot</button>
          </div>
          {visible.map((item:any)=>{
            const equippedHere=equippedKeys.has(item.key);
            const source=item.section==='Equipped'&&!equippedHere?`Equipped in ${slotName(item.slot)}`:item.section;
            const checked=selectedKeys.has(item.key);
            const delta=equipped?.ilvl>0&&item.ilvl>0?Number(item.ilvl)-Number(equipped.ilvl):0;
            const otherSlot=groups.find((group:any)=>group.slot===item.slot);
            const swap=pair(slot).length===1&&item.slot!==slot&&equipped&&otherSlot?.candidates.some((entry:any)=>entry.key===equipped.key)
              &&resetKeys(item.slot).includes(item.sourceKey||item.key)?equipped:null;
            return <div className="gear-item-wrap" key={item.key}>
              <label className={`gear-item ${checked?'selected':''}`}>
                <input type="checkbox" checked={checked} onChange={e=>updateSlot(slot,keys=>e.target.checked?[...keys,item.key]:keys.filter(key=>key!==item.key))}/>
                <ItemHover item={item} compareWith={equippedHere?undefined:equipped} profile={profile} catalog={catalog} nerd={nerd}>
                  <ItemIcon id={item.id} quality={item.quality}/>
                  <span className="gear-item-name"><strong className={`quality-text-${item.quality??4}`}>{item.name}</strong>

                  </span><span className="gear-level-stack"><span className="item-ilvl">{item.ilvl??'—'}</span>
                    {!!delta&&<span className="level-gap" data-gain={delta>0} title="Item levels versus this equipped slot">{delta>0?'+':''}{delta}</span>}
                  </span>
                </ItemHover>
              </label>
              {item.id&&<button className="item-edit-button" aria-label={`Modify ${item.name}`} title="Copy and modify item" onClick={()=>onEdit(item,pair(slot).length===2?item.slot:slot,swap)}><Pencil size={14}/></button>}
              {(item.variant||item.createdCrafted||item.createdSearchItem)&&<button className="item-edit-button" aria-label={`Remove modified ${item.name}`} onClick={()=>onRemove(item)}><X size={14}/></button>}
            </div>;
          })}
        </div>;
      })}
    </div>}
  </div>;
}
