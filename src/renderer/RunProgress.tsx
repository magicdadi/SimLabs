import React,{useEffect,useState} from 'react';

function duration(seconds:number){
 const value=Math.max(0,Math.floor(seconds));
 const minutes=Math.floor(value/60);
 if(minutes>=60)return Math.floor(minutes/60)+'h '+minutes%60+'m';
 if(minutes)return minutes+'m '+value%60+'s';
 return value+'s';
}

function remaining(estimate:any,start:number,now:number){
 if(!Number.isFinite(start)||!Number.isFinite(estimate?.highSeconds)||!Number.isFinite(estimate?.lowSeconds))return null;
 const elapsed=Math.max(0,(now-start)/1000);
 const low=Math.ceil(estimate.lowSeconds-elapsed);
 const high=Math.ceil(estimate.highSeconds-elapsed);
 if(high<=0)return 'Updating estimate…';
 if(low<=0||duration(low)===duration(high))return 'About '+duration(high);
 return duration(low)+' – '+duration(high);
}

export default function RunProgress({job}:any){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{
   const timer=setInterval(()=>setNow(Date.now()),1000);
   return ()=>clearInterval(timer);
 },[]);
 const p=job.progress||{};
 const live=job.remainingEstimate;
 const queued=job.status==='queued';
 const finishing=job.status==='processing'||(p.total>0&&p.done===p.total);
 const eta=queued||finishing?null:remaining(live??job.request?.runtimeEstimate,live?.measuredAt??job.startedAt,now);
 const elapsed=job.startedAt?duration((now-job.startedAt)/1000):'—';
 const percent=Number.isFinite(p.percent)?Math.min(99.9,Math.floor(p.percent*10)/10):null;
 const count=(n:number)=>n.toLocaleString();
 const title=job.status==='processing'?'Saving results':p.phase||job.status;
 const current=p.currentSetup?'Alternative '+count(p.currentSetup)+' of '+count(p.total)
   :p.total>0&&p.sets?'Equipped baseline':null;
 return <section className="panel running-panel run-live" aria-label="Simulation progress">
   <div className="running-heading">
     <span className="spinner"/>
     <div><h3>{title}</h3>
       <p>{[current,p.label||p.item].filter(Boolean).join(' · ')||(queued?'Waiting for a free simulation slot':'SimulationCraft is running locally')}</p>
     </div>
     <strong>{finishing?'Finishing':percent===null?'Working':percent+'%'}</strong>
   </div>
   <div role="progressbar" aria-label="Current pass" aria-valuenow={finishing?undefined:percent??undefined}
     className={'progress-track'+(percent===null?' indeterminate':'')}>
     <span style={{width:(finishing?100:percent??25)+'%'}}/>
   </div>
   <dl>
     <div><dt>Elapsed</dt><dd>{elapsed}</dd></div>
     {job.actualThreads>0&&!queued&&!finishing&&<div><dt>CPU threads</dt><dd>{count(job.actualThreads)}</dd></div>}
     {p.total>0&&<div><dt>Batch</dt><dd>{p.batchNumber??1} / {p.batches??1}</dd></div>}
     {p.total>0&&<div><dt>Alternatives saved</dt><dd>{count(p.done)} / {count(p.total)}</dd></div>}
     {p.iterationsDone!=null&&<div><dt>Current iterations</dt><dd>{count(p.iterationsDone)} / {count(p.iterationsTotal)}</dd></div>}
     {!queued&&!finishing&&<div><dt>{live?'Pass remaining':'Estimated remaining'}</dt>
       <dd className="remaining-estimate">{eta||(p.batches>1?'After first batch':'Estimating…')}</dd></div>}
   </dl>
   {live&&<small>Based on completed batches in this pass.</small>}
   {!live&&eta&&<small>Initial estimate for the full run.</small>}
   {job.screening&&<small> Retained {count(job.screening.retained)} of {count(job.screening.evaluated)} alternatives for final precision.</small>}
 </section>;
}
