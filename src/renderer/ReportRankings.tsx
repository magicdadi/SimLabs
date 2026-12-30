import {compareSetup} from '../core/report-differences.mjs';
import {CRAFTING_MATERIALS} from '../core/crafting.mjs';
import React,{useEffect,useState} from 'react';
import {ChevronDown,Play,Trophy,Eye} from 'lucide-react';
import ResultGear from './ResultGear';
import {ReportConsumables} from './ReportEquipment';
import {number,pretty} from './Results';
import {rankingConfidence} from '../core/ranking-confidence.mjs';

function RankingDelta({row,nerd,scale}:any){
 const {state,margin}=rankingConfidence(row);
 const color=state==='higher'?'positive':state==='lower'?'negative':'';
 const signed=(value:number,digits:number)=>`${value>0?'+':''}${number(value,digits)}`;
 const point=50+50*row.delta/scale;
 const width=margin===null?0:50*margin/scale;
 const label=`${signed(row.delta,2)} DPS vs equipped${margin===null?', range unavailable':', range margin ±'+number(margin,2)+' DPS'}`;
 return <>
   <td className={`numeric ${color}`}>
     <div className="rank-delta">
       <span className="rank-scale" role="img" aria-label={label} title={label} data-state={state}>
         {margin!==null&&<span className="rank-interval" style={{left:(point-width)+'%',width:2*width+'%'}}/>}
         <span className="rank-point" style={{left:point+'%'}}/>
       </span>
       <span>{signed(row.delta,nerd?2:0)}</span>
     </div>
   </td>
   <td className={`numeric ${color}`} data-range-comparison={state}>
     {Number.isFinite(row.deltaPct)?`${signed(row.deltaPct,2)}%`:'—'}
     {state==='overlap'&&<small className="inconclusive">DPS ranges overlap</small>}
     {state==='unknown'&&<small className="cell-note">Range unavailable</small>}
   </td>
   {nerd&&<td className="numeric muted" title="Sum of the setup and equipped confidence half-widths in this batch">{margin===null?'—':number(margin,2)}</td>}
 </>;
}

export default function ReportRankings({selectedName,job,catalog,nerd,invoke,onInspect,onSimulate,filter,setFilter,dropGroup,clearDropGroup}:any){
 const[offset,setOffset]=useState(0),[page,setPage]=useState<any>({rows:[],total:0}),[loading,setLoading]=useState(true),[setups,setSetups]=useState<any>({}),[expanded,setExpanded]=useState(''),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const [compareBest,setCompareBest]=useState(false);
 const best=job.status==='completed' && job.type==='topgear' && job.result.comparisons?.[0]?.delta>0
   ? job.result.comparisons[0].name : '';
 const reference=compareBest && best ? setups[best] : null;
 const differenceTitle=reference?'Changes from top gear':'Changes from equipped';
 const rows=loading?[]:page.rows,names=rows.map((r:any)=>r.name).join('|');
 useEffect(()=>{setOffset(0);setExpanded('');},[filter,dropGroup,job.id]);
 useEffect(()=>{let live=true;setLoading(true);setError('');const timer=setTimeout(()=>invoke('rankingPage',{id:job.id,offset,limit:25,filter,group:dropGroup}).then((data:any)=>{if(!data||!Array.isArray(data.rows))throw Error('Rankings could not be loaded. Try again.');if(live){setPage(data);setExpanded('');}}).catch((e:any)=>{if(live){setError(e.message);setPage({rows:[],total:0});}}).finally(()=>{if(live)setLoading(false);}),150);return()=>{live=false;clearTimeout(timer);};},[job.id,job.result?.comparisonCount??job.result?.comparisons?.length,job.result?.stage,job.status,offset,filter,dropGroup,retry]);
 useEffect(()=>{let live=true;invoke('reportSetups',{id:job.id,names:[...new Set([...rows.map((r:any)=>r.name),...(best?[best]:[])])]}).then((data:any)=>{if(live)setSetups(data);}).catch((e:any)=>{if(live)setError(e.message);});return()=>{live=false;};},[job.id,names,job.status,best]);
 // Keep one zero-centered scale across this page, including the full range margins.
 const scale=rows.reduce((max:number,row:any)=>Math.max(max,Math.abs(row.delta)+(rankingConfidence(row).margin??0)),1);
 const comparison={reference:reference||setups[''],comparisonLabel:reference?'Top gear':'Equipped'};
 const compared = reference ? Object.fromEntries(Object.entries(setups).map(([name,setup])=>[name,compareSetup(setup,reference)])) : setups;
 return <section className="panel report-ranking-panel"><div className="panel-heading"><div><h2>{job.type==='optimize'?'Stat distributions':job.type==='droptimizer'?'Drop upgrades · DPS rankings':'Top Gear · DPS rankings'}</h2><p>Ranked by average DPS. The center line marks equipped DPS. A range crossing it means the difference is inconclusive.</p></div><input className="search-input" aria-label="Search rankings" placeholder="Search setups or sources…" value={filter} onChange={e=>setFilter(e.target.value)}/></div>{dropGroup&&<p className="drop-filter-label">Showing one source. <button className="text-button" onClick={clearDropGroup}>Show all sources</button></p>}<div className="ranking-baseline" data-active={!selectedName}>
   {job.type!=='optimize'&&<button className="text-button" onClick={()=>onInspect(null)}>View equipped</button>}
   {best&&<label>Gear differences from <select value={compareBest?'best':'equipped'} onChange={e=>setCompareBest(e.target.value==='best')}>
     <option value="equipped">Equipped</option><option value="best">Top gear</option>
   </select></label>}
   {reference&&<span className="small">DPS changes stay relative to equipped</span>}<span>Equipped baseline</span><strong>{number(job.result.dps,nerd?2:0)} DPS</strong><ReportConsumables setup={setups['']} catalog={catalog} compact/></div>{error&&<p className="notice error">{error} <button className="text-button" onClick={()=>setRetry(n=>n+1)}>Retry rankings</button></p>}<div className="table-scroll"><table className="ranking-table"><thead><tr><th>#</th><th>{differenceTitle}</th><th className="numeric">DPS</th><th className="numeric">DPS change</th><th className="numeric">Change</th>{nerd&&<th className="numeric">Range margin</th>}<th/></tr></thead><tbody>{rows.map((row:any,i:number)=><React.Fragment key={row.name}><tr className="clickable" data-setup={row.name} aria-current={selectedName===row.name?true:undefined} onClick={()=>setExpanded(expanded===row.name?'':row.name)}><td>{row.name===job.result.comparisons?.[0]?.name && row.delta>0?<Trophy size={15} className="gold"/>:offset+i+1}</td><td><div className="ranking-choice-icons">{row.statDistribution?<span>{Object.entries(row.statDistribution).map(([k,v])=>`${pretty(k)} ${number(v)}`).join(' · ')}</span>:<ResultGear {...comparison} row={row} job={job} setup={compared[row.name]} compact catalog={catalog} nerd={nerd} invoke={invoke}/>}<ReportConsumables setup={compared[row.name]} catalog={catalog} compact/></div>{row.measuredAs&&<small className="cell-note" title={'Same simulation input as '+row.measuredAs}>Shared measurement</small>}{row.precisionPass&&<small className="cell-note">{row.precisionPass==='final'?'Final':row.precisionPass==='screen'?'Retest':'Preliminary'} · {number(row.iterations)} fights · {Number.isFinite(row.error)&&row.dps>0?'±'+number(100*row.error/row.dps,3)+'%':'Error unknown'}</small>}{setups[row.name]?.extra?.length>0&&<small className="cell-note">{setups[row.name].extra.map((s:string)=>pretty(s.split('=')[0])).join(' · ')}</small>}{(row.source||row.boss)&&<small className="cell-note">{[row.source,row.boss||row.rewardSource].filter(Boolean).join(' · ')}</small>}</td><td className="numeric"><strong>{number(row.dps,nerd?2:0)}</strong></td><RankingDelta scale={scale} row={row} nerd={nerd}/><td><button className="text-button" aria-label={job.type==='optimize'?`Inspect distribution ${offset+i+1}`:`View gear for rank ${offset+i+1}`} title={job.type==='optimize'?'Inspect distribution':'View gear'} onClick={e=>{e.stopPropagation();if(job.type==='optimize')onSimulate(row);else onInspect(row);}}><Eye size={15}/></button><ChevronDown size={13}/></td></tr>{expanded===row.name&&<tr><td colSpan={nerd?7:6}><div className="expanded-setup"><div><h4>{differenceTitle}</h4><ResultGear {...comparison} row={row} job={job} setup={compared[row.name]} catalog={catalog} nerd={nerd} invoke={invoke}/><ReportConsumables setup={compared[row.name]} catalog={catalog}/>{row.upgradeCosts&&<p>Crests used: {Object.entries(row.upgradeCosts).map(([id,cost])=>`${cost} ${Object.values(catalog?.upgradeCurrencies||{}).find((c:any)=>String(c.id)===id)?.['name']||id}`).join(' · ')||'None'}</p>}{Object.keys(row.craftCosts||{}).length>0&&<p>Crafting materials used: {Object.entries(row.craftCosts).map(([id,cost])=>`${cost} ${CRAFTING_MATERIALS.find(material=>String(material.id)===id)?.name||id}`).join(' · ')}</p>}<details><summary>Simulation directives</summary><pre>{row.overrides}</pre></details></div><button className="button secondary" onClick={()=>onSimulate(row)}><Play size={13}/> Simulate setup in detail</button></div></td></tr>}</React.Fragment>)}</tbody></table></div>{loading?<p role="status">Loading rankings…</p>:!rows.length&&<p>No matching setups.</p>}<div className="ranking-pagination"><button className="button secondary" disabled={loading||offset===0} onClick={()=>setOffset(n=>Math.max(0,n-25))}>Previous 25</button><span aria-live="polite">{loading?'Loading…':`${page.total?number(offset+1):0}–${number(Math.min(offset+25,page.total))} of ${number(page.total)} setups`}</span><button className="button secondary" disabled={loading||offset+25>=page.total} onClick={()=>setOffset(n=>n+25)}>Next 25</button></div></section>;
}
