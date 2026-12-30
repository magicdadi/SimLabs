import RunProgress from './RunProgress';
import{ExportMenu,TabButtons}from'./AccessibleUI';
import DataProvenance from './DataProvenance';
import {explainSimulationError} from '../core/simulation-error.mjs';
import {summarizeDrops} from '../core/drop-report.mjs';
import {rankingConfidence} from '../core/ranking-confidence.mjs';
import DropSummary from './DropSummary';
import React, { useEffect, useMemo, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, AreaChart, Area } from 'recharts';
import { ArrowDownToLine, ArrowLeft, Check, ChevronDown, ChevronRight, ExternalLink, FileCode2, Play, RotateCcw, Square, Swords, Trophy, Activity, AlertTriangle, Clock3 } from 'lucide-react';
import ReportEquipment from './ReportEquipment';
import ReportSidegrades from './ReportSidegrades';
import ReportRankings from './ReportRankings';

import SpellIcon from'./SpellIcon';
import { SimcEditor } from './Editor';

export const number = (value: any, digits = 0) => typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: digits }) : '—';
export const pretty = (value: any) => String(value ?? '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
export const date = (value: any) => value ? new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const chartStyle = { background: '#141d29', border: '1px solid #344358', borderRadius: 8, color: '#dce7f5', fontSize: 12 };
const finished = ['completed', 'failed', 'cancelled'];

export function Empty({ title, text, icon: Icon = Activity }: any) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={27} strokeWidth={1.4} /></div><h3>{title}</h3><p>{text}</p></div>;
}

export function JobStatus({ job }: any) {
  return <span className={`status-pill ${job.status}`}><span className="status-dot" />{job.interrupted?'Interrupted':pretty(job.status)}{job.status==='queued'&&job.queuePosition>0?` · #${job.queuePosition}`:''}</span>;
}

function StatsTable({ value, empty = 'This engine report does not include this data.' }: any) {
  if (!value || (Array.isArray(value) ? !value.length : !Object.keys(value).length)) return <Empty title="No data reported" text={empty} />;
  const entries = Array.isArray(value) ? value.map((v, i) => [v.name ?? v.resource ?? v.stat ?? String(i + 1), v]) : Object.entries(value);
  return <div className="data-tree">{entries.map(([key, val]: any, index: number) => <div className="data-entry" key={`${key}-${index}`}><span>{pretty(key)}</span>{val !== null && typeof val === 'object' ? <pre>{JSON.stringify(val, null, 2)}</pre> : <strong>{typeof val === 'number' ? number(val, 3) : String(val ?? 'Not reported')}</strong>}</div>)}</div>;
}

export default function Results({ job, invoke, onBack, onJob,onRerun,submitting,onEditInput,nerd=true,catalog }: any) {
  const [tab, setTab] = useState('overview');
  const [raw, setRaw] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [dropGroup,setDropGroup]=useState<string|null>(null);
  const [chosen,setChosen]=useState<any>(null),[equipped,setEquipped]=useState(false),[setups,setSetups]=useState<any>({}),[setupError,setSetupError]=useState('');
  const [loadingRaw, setLoadingRaw] = useState(false);
  const [recoveryError,setRecoveryError]=useState('');
  const failure=job.error?explainSimulationError(job.error):null;
  useEffect(()=>{if(!nerd&&!job.error&&!['overview','gear','weights'].includes(tab))setTab('overview');},[nerd,tab]);
  const result = job.result ?? {};
  const leader = result.comparisons?.[0];
  const display=job.type==='optimize'&&leader?{dps:leader.dps,error:leader.error,min:leader.min,max:leader.max,iterations:leader.iterations}:result;
  const chosenRow=chosen|| (leader?.delta>0?leader:null);
  const shownRow=equipped?null:chosenRow;
  const shownDps=shownRow?.dps??display.dps;
  const measured=job.type==='optimize'?display:shownRow||display;
  const shownRange=shownRow?rankingConfidence(shownRow).state:null;
  const wallTime=job.interrupted?null:typeof job.duration==='number'?job.duration:job.finishedAt&&job.startedAt?Math.max(0,(job.finishedAt-job.startedAt)/1000):null;
  useEffect(()=>{let live=true;if(!job.result?.dps)return;invoke('reportSetups',{id:job.id,names:shownRow?[shownRow.name]:[]}).then((data:any)=>{if(live){setSetups(data||{});setSetupError('');}}).catch((e:any)=>{if(live)setSetupError(e.message);});return()=>{live=false;};},[job.id,shownRow?.name,job.status]);
  useEffect(()=>{setChosen(null);setEquipped(false);setSetups({});setDropGroup(null);setFilter('');},[job.id,result.stage]);
  const running = !finished.includes(job.status);
  const abilities = result.abilities ?? [];
  const dropGroups=useMemo(()=>job.type==='droptimizer'?(result.dropGroups||summarizeDrops(result.comparisons)):[],[job.type,result.comparisons,result.dropGroups]);
  useEffect(() => { setTab('overview'); setRaw(''); setExpanded(null); }, [job.id]);
  useEffect(() => {
    if (!['input', 'json', 'log'].includes(tab)) return;
    let valid = true; setLoadingRaw(true);
    invoke('artifact', { id: job.id, kind: tab }).then((text: any) => { if (valid) setRaw(typeof text === 'string' ? text : JSON.stringify(text, null, 2)); }).catch((e:any)=>{if(valid)setRaw(e.message);}).finally(() => { if (valid) setLoadingRaw(false); });
    return () => { valid = false; };
  }, [tab, job.id, job.status]);
  const distribution = Array.isArray(result.distribution) ? result.distribution.map((v: any, i: number) => typeof v === 'number' ? { dps: i, count: v } : { dps: v.x ?? v.dps ?? v.bucket ?? v.value ?? i, count: v.y ?? v.count ?? v.frequency }) : [];
  const errorLine = Number(String(job.error ?? '').match(/line\s+(\d+)/i)?.[1]) || undefined;
  const startVariant = async (row: any) => {
    const overrides = typeof row.overrides === 'string' ? row.overrides : Array.isArray(row.overrides) ? row.overrides.join('\n') : '';
    if (!overrides) return;
    const consumables={...job.request?.options?.consumables};for(const match of overrides.matchAll(/^(flask|food|potion|augmentation|temporary_enchant)=([^\r\n]+)/gm))consumables[match[1]]=match[2];
    const next = await invoke('run', { type: 'quick', name: row.name, profile: `${job.request?.profile ?? ''}\n#\n${overrides}`, options: {...job.request?.options,consumables} });
    if (next) onJob(next.id);
  };
  return <div className={`results-page page-enter ${job.status==="completed"?"finished-report":""}`}>
    <button className="text-button back-link" onClick={onBack}><ArrowLeft size={16} /> Simulation history</button>
    <div className="page-title"><div><div className="eyebrow">SIMULATION REPORT <span className="tiny-dot" /> {pretty(job.type)}</div><h1>{job.name || `${job.character?.name ?? job.character ?? 'Character'} simulation`}</h1><p>{date(job.createdAt)} <span className="dot-separator">·</span> Engine {job.engine?.version ?? result.version ?? 'recorded in JSON'}</p></div><JobStatus job={job} /></div>
    <div className="report-actions"><button className="button primary" disabled={submitting} onClick={()=>onRerun(job.id)}><RotateCcw size={15} /> Run again</button>{running ? <button className="button danger" onClick={() => invoke('cancel', { id: job.id })}><Square size={13} /> Cancel simulation</button> : result.dps!=null?<><button className="button secondary" onClick={() => invoke('openReport', { id: job.id })}><ExternalLink size={14} /> Native HTML report</button><ExportMenu items={[['json', 'JSON report'], ['csv', 'Results CSV'], ['html', 'Native HTML report'], ['input', 'Simulation input (.simc)'], ...(result.comparisons?.length ? [...(job.status==='completed'?[['winner', 'Winning profile (.simc)']]:[]), ['all', 'All profiles / results']] : [])]} onSelect={(kind:string)=>invoke('export',{id:job.id,kind})}/></>:null}</div>
    {running&&<RunProgress job={job}/>}
    {failure&&<section className="notice error simulation-recovery" role="alert"><AlertTriangle size={18}/><div><strong>{failure.title}</strong>{failure.subject&&<p>Reported value: <code>{failure.subject}</code></p>}{failure.profile&&<p>Affected setup: {failure.profile}</p>}{failure.player&&<p>Character: {failure.player}</p>}<p>{failure.fix}</p><div className="button-group"><button className="button secondary" onClick={()=>setTab('input')}>View saved input{failure.line?` · line ${failure.line}`:''}</button><button className="button secondary" onClick={()=>setTab('log')}>View engine log</button>{onEditInput&&<button className="button secondary" onClick={async()=>{try{const text=await invoke('editInput',{id:job.id});if(!text)throw Error('No generated input was saved. Use the original import from history.');onEditInput(text,errorLine);}catch(e:any){setRecoveryError(e.message);}}}>Edit a copy in Advanced</button>}</div>{recoveryError&&<p>{recoveryError}</p>}<p className="small">Run again repeats the saved request. Edit a copy to correct it first.</p><details><summary>Original engine error</summary><pre>{failure.raw}</pre></details></div></section>}
    {result.comparisons?.length>0&&job.status!=='completed'&&<p className="notice">Partial measurements only: this run has not completed. Rankings cover the finished alternatives and do not establish the overall best setup.</p>}
    {job.status === 'cancelled' && <div className="notice"><Square size={16} />This simulation was cancelled. Its input and process log are kept for inspection.</div>}
    {job.status==='completed'&&result.exactReuse&&<p className="notice screening-report"><strong>Identical setups</strong> · {number(result.exactReuse.rows)} duplicate {result.exactReuse.rows===1?'entry shares':'entries share'} final measurements. Every source keeps its ranking. {nerd&&<>Equivalent work saved · {number(result.exactReuse.equivalentFights)} fights</>}</p>}
    {job.status==='completed'&&job.screening&&<p className="notice screening-report"><strong>{job.screening.adaptiveDrops?'Adaptive Droptimizer':job.screening.scout?'Progressive shortlist':job.request?.strategy?.shortlist?'Fast shortlist':'Two-stage screening'}</strong>{job.screening.adaptiveDrops&&<> · {number(job.screening.retested)} retested</>}{job.screening.scout&&<> · {number(job.screening.scout.advance)} retested</>} · {number(job.screening.retained)} of {number(job.screening.evaluated)} alternatives measured at final precision.{job.screening.retained<job.screening.evaluated?' Screening can miss a close contender.':''}</p>}
    {typeof result.dps === 'number' && <div className="report-metrics"><div className="metric primary-metric"><span>{shownRow ? chosen ? 'Selected setup' : job.status==='completed' ? 'Best measured setup' : 'Leading setup so far' : 'AVERAGE DAMAGE PER SECOND'}</span><strong>{number(job.type==='optimize'?display.dps:shownDps,nerd?2:0)}<small>DPS</small></strong>
      {job.type!=='optimize'&&result.comparisons?.length>0&&<div className="upgrade-summary">
        {shownRow ? <><b className={shownRange==='higher'?'positive':shownRange==='lower'?'negative':''}>
          {shownRow.delta>0?'+':''}{number(shownRow.delta,nerd?2:0)} DPS
          {Number.isFinite(shownRow.deltaPct)&&' ('+(shownRow.deltaPct>0?'+':'')+number(shownRow.deltaPct,2)+'%)'}
        </b> vs {number(shownRow.dps-shownRow.delta)} baseline</> :
        job.status==='completed' && leader?.delta<=0 ? 'Equipped gear leads or ties' : 'Equipped baseline'}
      </div>}
      <p>{measured.error != null ? `± ${number(measured.error, 2)} ${job.type==='optimize'?'uncertainty · best grid point':'engine-reported uncertainty'}` : 'Uncertainty not reported'}</p></div><div className="metric"><span>FIGHT DURATION</span><strong>{number(result.fightLength ?? result.duration, 1)}<small>sec</small></strong><p>{job.request?.options?.fightStyle ?? 'Custom script'}</p></div><div className="metric"><span>ITERATIONS</span><strong>{number(measured.iterations)}</strong><p>{wallTime!=null?`Completed in ${number(wallTime,2)} seconds`:'Actual engine report'}</p></div><div className="metric"><span>OBSERVED DPS RANGE</span><strong className="range-value">{number(measured.min)} <span>to</span> {number(measured.max)}</strong><p>{measured.min == null ? 'Not included in this report' : 'Minimum and maximum sampled DPS'}</p></div></div>}
    {typeof result.dps==='number'&&<div className="report-run-details"><span><Clock3 size={15}/><strong>Processing time</strong> {wallTime!=null?`${number(wallTime,2)} seconds`:'Not recorded in this older report'}</span><span>{number(job.count||result.comparisons?.length||1)} alternatives · {job.minThreads<job.maxThreads?job.minThreads+"–"+job.maxThreads:number(job.actualThreads||job.request?.options?.threads||1)} CPU threads</span>{shownRange==='overlap'&&<strong>DPS ranges overlap</strong>}{shownRange==='unknown'&&<strong>Range unavailable</strong>}</div>}
    <DataProvenance recorded engine={job.provenance?.engine||job.engine} dataset={job.provenance?.dataset} mode={job.provenance?.mode} hashes={job.provenance?.hashes}/>
    {nerd&&job.type==='quick'&&job.status==='completed'&&result.precision?.limit>0&&<p className="small muted precision-result">
      {number(result.precision.samples)} recorded samples · {number(result.precision.limit)} fight limit.
      {result.precision.target>0
        ?` Target error ${number(result.precision.target,4)}%.${result.precision.errorPct!=null?` Measured error ${number(result.precision.errorPct,4)}%.`:''}`
        :' Early stopping disabled.'}
    </p>}
    {result.warnings?.map((warning: string, i: number) => <div className="notice" key={i}><AlertTriangle size={16} />{warning}</div>)}
    <TabButtons className="tabs report-tabs" items={[['overview', 'Overview'], ...(result.comparisons?.length ? [['gear',job.type==='optimize'?'Stat distributions':'Gear rankings']] : []), ...(result.scaleFactors?.length ? [['weights', 'Stat weights']] : []), ...(nerd?[['stats', 'Character stats'], ['buffs', 'Buff uptimes'], ['resources', 'Resources'], ['actions', 'Action sequence'], ['input', 'Input'], ['log', 'Output'], ['json', 'JSON']]:job.error?[['input','Input'],['log','Output']]:[])]} value={tab} onChange={setTab} label="Simulation report sections" panelId="report-tab-panel"/>{!nerd&&<p className="casual-detail-hint">Switch to Nerd mode for full stats, uncertainty and raw output.</p>}<section id="report-tab-panel" role="tabpanel" aria-labelledby={'report-tab-panel-tab-'+tab} tabIndex={0}>
    {tab==='overview'&&job.type==='topgear'&&job.status==='completed'&&result.comparisons?.length>0&&<ReportSidegrades key={job.id} job={job} invoke={invoke} onInspect={(row:any)=>{setChosen(row);setEquipped(!row);}}/>}
    {tab === 'overview' && <>{typeof result.dps==='number'&&job.type!=='optimize'&&<>{setupError&&<p className="notice error">{setupError}</p>}<ReportEquipment job={job} equippedSetup={setups['']}
        onRankings={result.comparisons?.length?()=>setTab('gear'):undefined}
        onBest={chosen?()=>{setChosen(null);setEquipped(false);}:undefined} setup={setups[shownRow?.name||'']} catalog={catalog} nerd={nerd} baseline={!shownRow} selected={chosen?'Selected setup':job.status!=='completed'?'Partial measured setup':null} selectedDps={shownDps} onToggle={chosenRow?()=>setEquipped(v=>!v):undefined}/>{dropGroups.length>0&&<DropSummary key={job.id} groups={dropGroups} job={job} equipped={setups['']} catalog={catalog} nerd={nerd} selected={shownRow?.name}
          onSource={(key:string)=>{setDropGroup(key);setFilter('');setTab('gear');}}
          onInspect={(row:any)=>{setChosen(row);setEquipped(false);document.querySelector('.report-equipment')?.scrollIntoView({block:'start'});}}/>}{result.comparisons?.length>0&&<ReportRankings selectedName={shownRow?.name} job={job} catalog={catalog} nerd={nerd} invoke={invoke} filter={filter} setFilter={setFilter} dropGroup={dropGroup} clearDropGroup={()=>setDropGroup(null)} onInspect={(row:any)=>{setChosen(row);setEquipped(!row);document.querySelector('.report-equipment')?.scrollIntoView({behavior:'smooth',block:'start'});}} onSimulate={startVariant}/>}</>}{job.type==='optimize'&&leader?.statDistribution&&<div className="panel"><h2>Best measured stat distribution</h2><p>{number(leader.dps)} DPS · Total rating {number(job.request.statSearch.total)} · Grid step {number(job.request.statSearch.step)}</p><table><thead><tr><th>Stat</th><th>Current gear rating</th><th>Target rating</th><th>Share of target budget</th><th>Rating change</th></tr></thead><tbody>{Object.entries(leader.statDistribution).map(([stat,rating]:any)=><tr key={stat}><td>{pretty(stat)}</td><td>{number(result.gearRatings?.[stat])}</td><td>{number(rating)}</td><td>{number(rating/job.request.statSearch.total*100,1)}%</td><td>{number(rating-(result.gearRatings?.[stat]||0))}</td></tr>)}</tbody></table><p className="small muted">Current equipped baseline: {number(result.dps)} DPS with {number(Object.values(result.gearRatings||{}).reduce((sum:any,n:any)=>sum+Number(n),0))} secondary rating. Use this as a direction for gems and recrafting. This is the best sampled grid point; a finer grid may improve it. Procs and buffs can change combat stat percentages.</p><button className="button secondary" onClick={()=>startVariant(leader)}><Play size={13}/> Inspect winning distribution</button></div>}
      
      {abilities.length ? <div className="panel"><div className="panel-heading"><div><h2>{job.type==='optimize'?'Current gear damage breakdown':'Where your damage comes from'}</h2><p>{job.type==='optimize'?'Baseline gear. Use Inspect winning distribution for the optimized point’s detailed report.':result.comparisons?.length?'Equipped baseline damage. Use Simulate setup in detail on a ranking for that setup’s full breakdown.':'Average contribution and ability usage from the simulation.'}</p></div><span className="subtle-label">{abilities.length} abilities</span></div><div className="damage-layout"><div className="chart-wrap"><ResponsiveContainer width="100%" height={Math.max(220, Math.min(10, abilities.length) * 31)}><BarChart data={abilities.slice(0, 10)} layout="vertical" margin={{ left: 8, right: 25, top: 3, bottom: 3 }}><CartesianGrid stroke="#243044" horizontal={false} /><XAxis type="number" tick={{ fill: '#b8b8c2', fontSize: 12 }} tickFormatter={v => number(v)} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="name" width={135} tick={{ fill: '#b8b8c2', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={v => pretty(v).slice(0, 22)} /><Tooltip contentStyle={chartStyle} formatter={(v: any) => [number(v, 1), 'DPS']} cursor={{ fill: '#ffffff05' }} /><Bar isAnimationActive={false} dataKey="dps" fill="#4ed1c0" radius={[0, 3, 3, 0]} barSize={13}>{abilities.slice(0, 10).map((_: any, i: number) => <Cell key={i} fill={['#50d4c4', '#42bbbd', '#399fae', '#398b9c', '#38788d'][Math.min(i, 4)]} />)}</Bar></BarChart></ResponsiveContainer></div><div className="table-scroll"><table><thead><tr><th>Ability</th><th className="numeric">DPS</th><th className="numeric">Casts</th><th className="numeric">Share</th></tr></thead><tbody>{abilities.slice(0, 14).map((row: any, i: number) => <tr key={`${row.name}-${i}`}><td><span className="ability-label"><SpellIcon id={row.id} name={row.name}/>{pretty(row.name)}</span>{row.source && <small className="cell-note">{row.source}</small>}</td><td className="numeric">{number(row.dps,nerd?2:0)}</td><td className="numeric muted">{number(row.executes, 1)}</td><td className="numeric muted">{row.share != null ? `${number(row.share * 100, 1)}%` : '—'}</td></tr>)}</tbody></table></div></div></div> : <div className="panel"><Empty title={running ? 'Your results are on their way' : 'No damage breakdown available'} text={running ? 'Live engine progress appears above. Detailed results are available when SimulationCraft finishes.' : 'Inspect the native report or output log for the information produced by this run.'} icon={Swords} /></div>}
      {distribution.length > 0 && <div className="panel"><div className="panel-heading"><div><h2>DPS distribution</h2><p>Observed simulation samples.</p></div></div><ResponsiveContainer width="100%" height={220}><AreaChart data={distribution}><CartesianGrid stroke="#243044" vertical={false} /><XAxis dataKey="dps" minTickGap={35} tickFormatter={v => typeof v==='number'?number(v):String(v).replace(/^min=|^max=/,'').replace(' to ','–')} tick={{ fill: '#b8b8c2', fontSize: 12 }} /><YAxis tick={{ fill: '#b8b8c2', fontSize: 12 }} /><Tooltip contentStyle={chartStyle} /><Area isAnimationActive={false} dataKey="count" type="monotone" stroke="#50d4c4" fill="#50d4c430" /></AreaChart></ResponsiveContainer></div>}

    </>}
    {tab==='gear'&&<ReportRankings selectedName={shownRow?.name} job={job} catalog={catalog} nerd={nerd} invoke={invoke} filter={filter} setFilter={setFilter} dropGroup={dropGroup} clearDropGroup={()=>setDropGroup(null)} onInspect={(row:any)=>{setChosen(row);setEquipped(!row);setTab('overview');}} onSimulate={startVariant}/>}
    {tab === 'weights' && <div className="panel"><div className="panel-heading"><div><h2>Stat weights</h2><p>SimulationCraft scale factors. Direct gear comparisons are generally more reliable for equipment decisions.</p></div></div><table><thead><tr><th>Stat</th><th className="numeric">DPS / point</th><th className="numeric">Normalized</th><th className="numeric">Uncertainty</th></tr></thead><tbody>{result.scaleFactors.map((row: any) => <tr key={row.stat}><td>{pretty(row.stat)}</td><td className="numeric">{number(row.value, 4)}</td><td className="numeric">{number(row.normalized, 4)}</td><td className="numeric">{row.error != null ? `± ${number(row.error, 4)}` : 'Not reported'}</td></tr>)}</tbody></table></div>}
    {tab === 'stats' && <div className="panel"><div className="panel-heading"><div><h2>Character stat breakdown</h2><p>Values included by the engine for this player.</p></div></div><StatsTable value={result.stats} /></div>}
    {tab === 'buffs' && <div className="panel"><div className="panel-heading"><h2>Buff uptimes</h2></div>{result.buffs?.length ? <table><thead><tr><th>Buff</th><th>Uptime</th><th className="numeric">%</th></tr></thead><tbody>{result.buffs.map((row: any, i: number) => <tr key={`${row.name}-${i}`}><td>{pretty(row.name)}</td><td className="uptime-cell"><div className="bar-track"><span style={{ width: `${Math.min(100, row.uptime)}%` }} /></div></td><td className="numeric">{number(row.uptime, 1)}%</td></tr>)}</tbody></table> : <Empty title="No buff uptimes reported" text="The full JSON may contain additional information for this simulation type." />}</div>}
    {tab === 'resources' && <div className="panel"><div className="panel-heading"><h2>Resource statistics</h2></div><p className="resource-explainer">Average amounts per simulated fight. Used / lost includes ability costs and other resource losses; wasted is incoming resource lost at the cap; remaining is what was left when the fight ended.</p>{result.resources?.length?<table className="resource-table"><thead><tr><th>Resource</th><th className="numeric">Used / lost per fight</th><th className="numeric">Wasted at cap</th><th className="numeric">Left at end</th></tr></thead><tbody>{result.resources.map((r:any)=><tr key={r.name}><td>{pretty(r.name)}</td><td className="numeric">{number(r.lost,1)}</td><td className="numeric">{number(r.overflowed,1)}</td><td className="numeric">{number(r.remaining,1)}</td></tr>)}</tbody></table>:<Empty title="No resource totals reported" text="The native engine report may include additional resource details."/>}</div>}
    {tab === 'actions' && <div className="panel"><div className="panel-heading"><div><h2>Sample action sequence</h2><p>A sampled combat sequence from the engine, not a rotation recommendation.</p></div></div>{result.actions?.length ? <div className="table-scroll"><table><thead><tr><th>Time</th><th>Action</th><th>Target / detail</th></tr></thead><tbody>{result.actions.slice(0, 2000).map((row: any, i: number) => <tr key={i}><td className="mono muted">{number(row.time ?? row.timestamp, 2)}</td><td><span className="ability-label"><SpellIcon id={row.id} name={row.name??row.action}/>{row.spell_name||pretty(row.name ?? row.action ?? row.action_name ?? 'Event')}</span></td><td className="mono muted small">{row.target ?? JSON.stringify(row)}</td></tr>)}</tbody></table></div> : <Empty title="No sequence in this report" text="Sample action sequences depend on SimulationCraft report settings. The full native HTML report may contain more detail." />}</div>}
    {['input', 'json', 'log'].includes(tab) && <div className="raw-report">{loadingRaw ? <div className="panel loading-panel"><span className="spinner" /> Loading artifact…</div> : tab === 'input' ? <SimcEditor value={raw} height="560px" readOnly errorLine={errorLine} /> : <pre className="raw-output">{raw || (running ? 'Output is being written by the engine. Reopen this tab to refresh.' : 'No artifact was written for this run.')}</pre>}</div>}
    </section>
  </div>;
}
