import React,{useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {Pencil,Play,Trash2,Zap} from 'lucide-react';
import {JobStatus,date,number,pretty} from './Results';
import {useDialogFocus} from './AccessibleUI';

const finished=(job:any)=>['completed','cancelled','failed'].includes(job.status);
function bytes(n:number){
  if(n==null)return '—';
  const i=Math.max(0,Math.min(4,Math.floor(Math.log2(n||1)/10)));
  return (n/1024**i).toLocaleString(undefined,{maximumFractionDigits:1})+' '+['B','KiB','MiB','GiB','TiB'][i];
}
function duration(seconds:number){
  if(seconds==null)return '—';
  const n=Math.round(seconds);
  return n<60?n+'s':n<3600?Math.floor(n/60)+'m '+n%60+'s':Math.floor(n/3600)+'h '+Math.floor(n%3600/60)+'m';
}

export default function HistoryTable({filterKey,jobs,matches,modes,invoke,rerun,openJob,submitting,onRename,onDelete,resetFilters}:any){
  const [sizes,setSizes]=useState<Record<string,number>>({});
  const [sort,setSort]=useState('recent'),[status,setStatus]=useState('');
  const [selection,select]=useState<string[]>([]);
  const [review,setReview]=useState<any>(null),[busy,setBusy]=useState(false);
  const [scanning,scan]=useState(true),[revision,rescan]=useState(0);
  const [notice,setNotice]=useState('');
  const modal=useDialogFocus(()=>{if(!busy)setReview(null)},!!review);
  const fingerprint=jobs.map((j:any)=>j.id+':'+j.status).join('|');
  useEffect(()=>{
    let mounted=true;
    scan(true);
    invoke('historyStorage').then((value:any)=>{
      if(mounted){setSizes(value||{});scan(false)}
    });
    return ()=>{mounted=false};
  },[fingerprint,revision,invoke]);
  useEffect(()=>select([]),[filterKey]);
  const visible=matches.filter((j:any)=>!status||j.status===status);
  if(sort==='size')visible.sort((a:any,b:any)=>(sizes[b.id]??-1)-(sizes[a.id]??-1));
  if(sort==='duration')visible.sort((a:any,b:any)=>(b.duration??-1)-(a.duration??-1));
  if(sort==='oldest')visible.reverse();
  const eligible=visible.filter(finished);
  const selected=eligible.filter((j:any)=>selection.includes(j.id));
  const total=(rows:any[])=>{
    const size=rows.reduce((sum,j)=>sum+(sizes[j.id]??0),0);
    return rows.some(j=>sizes[j.id]==null)?(size?'At least '+bytes(size):'Size unavailable'):bytes(size);
  };
  const all=selected.length>0&&selected.length===eligible.length;
  async function confirm(){
    if(busy)return;
    setBusy(true);
    try{
      if(review.shortlist)await rerun(review.shortlist.id,true);
      else{
        const removed=await onDelete(review.rows.map((j:any)=>j.id));
        select([]);
        setNotice(removed===review.rows.length?'Deleted '+removed+' saved '+(removed===1?'run.':'runs.'):'Deleted '+removed+' of '+review.rows.length+'. Check the remaining reports.');
      }
    }finally{setBusy(false);setReview(null)}
  }
  return <>
    <div className="history-storage">
      <span className="muted small">{visible.length} of {jobs.length} saved simulations</span>
      <strong>{scanning?'Measuring reports…':total(jobs)+' in report folders'}</strong>
      <button className="text-button" disabled={scanning} onClick={()=>rescan(n=>n+1)}>Refresh sizes</button>
      <select aria-label="Filter history by status" value={status} onChange={e=>{select([]);setStatus(e.target.value)}}>
        <option value="">All statuses</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option><option value="failed">Failed</option>
      </select>
      <select aria-label="Sort history" value={sort} onChange={e=>setSort(e.target.value)}>
        <option value="recent">Newest first</option><option value="size">Largest first</option><option value="duration">Longest first</option><option value="oldest">Oldest first</option>
      </select>
    </div>
    {selected.length>0&&<div className="history-selection">
      <span>{selected.length} selected · {total(selected)}</span>
      <button className="text-button" onClick={()=>select([])}>Clear selection</button>
      <button className="button danger" onClick={()=>setReview({rows:selected})}>Delete selected</button>
    </div>}
    {notice&&<p role="status">{notice}</p>}
    {!visible.length?<p role="status">No matching simulations. <button className="text-button" onClick={()=>{setStatus('');select([]);resetFilters()}}>Clear filters</button></p>:
    <div className="table-scroll"><table className="history-table"><thead><tr>
      <th><input type="checkbox" aria-label="Select all finished runs shown" disabled={!eligible.length} checked={all} ref={el=>{if(el)el.indeterminate=!!selected.length&&!all}} onChange={()=>select(all?[]:eligible.map((j:any)=>j.id))}/></th>
      <th>Simulation</th><th>Type</th><th>Created</th><th>Status</th><th>Runtime</th><th className="numeric">DPS</th><th className="numeric">Size</th><th>Actions</th>
    </tr></thead><tbody>{visible.map((j:any)=><tr key={j.id}>
      <td><input type="checkbox" disabled={!finished(j)} checked={selection.includes(j.id)} aria-label={'Select '+j.name} onChange={e=>select(e.target.checked?[...selection,j.id]:selection.filter(id=>id!==j.id))}/></td>
      <td><button className="table-link" onClick={()=>openJob(j.id)}>{j.name??'Untitled simulation'}</button><small className="cell-note">{typeof j.character==='string'?j.character:[j.character?.name,pretty(j.character?.spec)].filter(Boolean).join(' · ')}</small></td>
      <td className="muted">{modes[j.type]?.title??pretty(j.type)}</td><td className="muted small">{date(j.createdAt)}</td><td><JobStatus job={j}/></td>
      <td>{duration(j.duration)}</td><td className="numeric">{number(j.dps??j.result?.dps??j.summary?.dps)}</td>
      <td className="numeric" title={sizes[j.id]!=null?sizes[j.id].toLocaleString()+' bytes':undefined}>{bytes(sizes[j.id])}</td>
      <td><div className="row-actions">
        <button className="icon-button" title="Duplicate and rerun" disabled={!!submitting} onClick={()=>rerun(j.id)}><Play size={13}/></button>
        {j.type==='topgear'&&<button className="icon-button" title="Rerun with Fast shortlist" disabled={!!submitting||!finished(j)} onClick={()=>setReview({shortlist:j})}><Zap size={14}/></button>}
        <button className="icon-button" title="Rename" onClick={()=>onRename(j)}><Pencil size={13}/></button>
        <button className="icon-button" title="Delete saved simulation" disabled={!finished(j)} onClick={()=>setReview({rows:[j]})}><Trash2 size={13}/></button>
      </div></td>
    </tr>)}</tbody></table></div>}
    {review&&createPortal(<div className="modal-backdrop"><div className="modal" ref={modal as any} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="history-review">
      <h2 id="history-review">{review.shortlist?'Rerun with Fast shortlist?':'Delete '+review.rows.length+' saved '+(review.rows.length===1?'run?':'runs?')}</h2>
      {review.shortlist?<p>Run “{review.shortlist.name}” again with its saved selections. Screen every setup for 200 fights and refine up to 100 at the saved precision. Close upgrades may be missed. Your original report stays available.</p>:<>
        <p>This permanently removes the selected inputs, logs and reports ({total(review.rows)}). Saved characters and exported files stay on disk.</p>
        <ul className="history-review">{review.rows.map((j:any)=><li key={j.id}>{j.name} · {date(j.createdAt)} · {bytes(sizes[j.id])}</li>)}</ul>
      </>}
      <div className="modal-actions"><button data-initial-focus className="button" disabled={busy} onClick={()=>setReview(null)}>Cancel</button>
      <button className={'button '+(review.shortlist?'primary':'danger')} disabled={busy} onClick={confirm}>{busy?'Working…':review.shortlist?'Run shortlist':'Delete'}</button></div>
    </div></div>,document.body)}
  </>;
}

