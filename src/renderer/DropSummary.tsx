import React,{useState} from 'react';
import {dropAdvice,dropLeaders} from '../core/drop-report.mjs';
import {rankingConfidence} from '../core/ranking-confidence.mjs';
import {ItemHover,ItemIcon} from './ItemTools';
import {number,pretty} from './Results';

const slotName=(slot:string)=>pretty(slot).replace(/(Finger|Trinket)(\d)/,'$1 $2');
const signed=(n:number,digits:number)=>(n>0?'+':'')+number(n,digits);

export default function DropSummary({groups,job,equipped,catalog,nerd,selected,onSource,onInspect}:any){
 const [mode,setMode]=useState('all');
 const [query,setQuery]=useState('');
 const config=job.request?.dropConfigResolved||job.request?.dropConfig;
 const vault=config?.reward==='vault';
 const title=vault?'Great Vault picks':config?.category==='bonus'?'Bonus-roll targets':'Upgrades by boss / dungeon';
 const leader=groups[0].best;
 const complete=job.status==='completed'&&!job.result.partial;
 const visible=dropLeaders(groups,query,mode);
 const peak=Math.max(1,...groups.map((g:any)=>Math.abs(g.best.delta)));
 const inspect=(row:any)=>{
   const line=String(row.overrides||'').split('\n')[0];
   const item={...row,name:row.label||('Item '+row.id),line,section:row.source,
     gems:line.match(/,gem_id=([^,]+)/)?.[1],enchant:line.match(/,enchant_id=([^,]+)/)?.[1]};
   return <ItemHover item={item} catalog={catalog} nerd={nerd}
     compareWith={equipped?.items.find((entry:any)=>entry.slot===row.slot)}
     profile={job.request.profile+'\n'+row.overrides}>
     <ItemIcon id={row.id} quality={row.quality}/>
     <span><strong className={`quality-text-${row.quality??4}`}>{item.name}</strong>
       <small>{slotName(row.slot)}{row.ilvl?' · '+row.ilvl:''}{row.upgradeTrack?' · '+row.upgradeTrack:''}</small>
     </span>
   </ItemHover>;
 };
 return <section className="panel drop-report-summary">
   <div className="panel-heading"><h2>{title}</h2>
     <input type="search" className="search-input" aria-label="Search sources and best drops" placeholder="Source, best item or slot…" value={query} onChange={e=>setQuery(e.target.value)}/>
   </div>
   <div className="drop-leader">
     <div><small>{vault?'Highest measured Vault option':'Highest measured DPS change'}</small>
       <strong>{leader.label||leader.name} · {signed(leader.delta,nerd?2:0)} DPS</strong>
       <span>{dropAdvice(leader,complete)}</span>
     </div>
     <button className="button secondary" onClick={()=>onInspect(leader)}>Inspect best drop</button>
   </div>
   <div className="gear-filters drop-outcomes" role="group" aria-label="Filter best drops">
     {[['all','All sources'],['positive','Higher average'],['clear','Clear gains']].map(([id,label])=>
       <button key={id} aria-pressed={mode===id} onClick={()=>setMode(id)}>{label}</button>)}
     <span role="status">{visible.length} of {groups.length} sources</span>
     {(mode!=='all'||query)&&<button onClick={()=>{setQuery('');setMode('all');}}>Reset filters</button>}
   </div>
   <p className="small muted">Best slot per item. Clear gains have no overlap with equipped DPS. Counts cover simulated items only. Select a source for all placements.</p>
   {!visible.length?<p>No matching sources.</p>:<div className="table-scroll"><table><thead><tr>
     <th>Source</th><th>Best measured item</th><th className="numeric">DPS change</th><th className="numeric">Higher average</th><th aria-label="Inspect"/>
   </tr></thead><tbody>{visible.map((group:any)=>{
     const row=group.best,state=rankingConfidence(row).state;
     return <tr key={group.key} aria-current={selected===row.name?true:undefined}>
       <td><button className="text-button" aria-label={'View drops from '+group.name} onClick={()=>onSource(group.key)}>{group.name}</button></td>
       <td>{inspect(row)}</td>
       <td className={`numeric ${state==='higher'?'positive':state==='lower'?'negative':''}`}>
         {signed(row.delta,nerd?2:0)} {Number.isFinite(row.deltaPct)&&<small>({signed(row.deltaPct,2)}%)</small>}
         <span className="drop-gain" aria-hidden="true" data-state={state}><i style={{width:Math.abs(row.delta)*100/peak+'%'}}/></span>
         {state==='overlap'&&<small className="inconclusive">DPS ranges overlap</small>}
         {state==='unknown'&&<small className="cell-note">Range unavailable</small>}
       </td>
       <td className="numeric">{group.above} / {group.total}{group.uncertain>0&&<small className="inconclusive">{group.uncertain} with overlapping ranges</small>}</td>
       <td><button className="text-button" aria-label={'Inspect '+(row.label||row.name)+' in '+slotName(row.slot)} onClick={()=>onInspect(row)}>Inspect</button></td>
     </tr>;
   })}</tbody></table></div>}
 </section>;
}
