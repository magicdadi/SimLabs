import{createHash}from'node:crypto';
import{normalizeOptions}from'./profile.mjs';
import{availableParallelism,freemem}from'node:os';
// SimC divides the same thread reservation among profilesets. Avoid small
// partial waves, custom execution directives and untested engine revisions.
export function profilesetWorkerSize(job,{sets,options},threads,settings={},freeBytes=freemem()){
 if(settings.parallelSets===false||!['topgear','droptimizer','optimize'].includes(job.type))return 0;
 if(job.engine?.commit!=='1b05a8134b08ca7ca6eb504fb2b7c8676ed0ce3c'||options.ptr)return 0;
 const fights=iterationLimit(options.iterations);
 if(fights>3000||fights*options.fightLength>180000||hasPrecisionOverride(options))return 0;
 if(options.fightStyle!=='Patchwerk'||options.numEnemies!==1)return 0;
 if(threads<2||threads>12||sets<Math.max(8,threads*2))return 0;
 if(sets/(Math.ceil(sets/threads)*threads)<0.9)return 0;
 if(freeBytes<(2048+threads*256)*1024**2)return 0;
 if(/^[ \t]*(?:deterministic|debug\w*|log|profileset\w*|ptr|threads|single_actor_batch)\s*=/im.test(
   job.request.profile+'\n'+(options.extraOptions||'')))return 0;
 return 1;
}
import{estimateIterations,iterationLimit,hasPrecisionOverride}from'./precision.mjs';
export function effectiveThreads(options,settings={},otherReservations=[],capacity=availableParallelism()){
  const limit=Math.max(1,Math.floor(Number(options.threads)||1));
  const free=capacity-otherReservations.reduce((sum,n)=>sum+n,0);
  const share=Math.floor(capacity/(otherReservations.length+1));
  return Math.max(0,Math.min(limit,share,free));
}
export function performanceKey(request,engine,settings){const{iterations,targetError,...options}=normalizeOptions(request.options,settings);return createHash('sha256').update(JSON.stringify([6,settings.parallelSets!==false,engine.commit,request.profile,options,effectiveThreads(options,settings),settings.maxJobs||1])).digest('hex');}
export function historyPerformanceSample(job){
 if(job.batchTiming?.count>0){const t=job.batchTiming;if(!(t.workIterations>0)||!Number.isFinite(t.wallSeconds)||!Number.isFinite(t.computeSeconds))return null;return {seconds:t.wallSeconds,work:t.workIterations,startupSeconds:Math.max(0,(t.wallSeconds-t.computeSeconds)/t.count),secondsPerIteration:Math.max(0.0000001,t.computeSeconds/t.workIterations),iterations:job.result.iterations,errorPct:job.result.error/job.result.dps*100,source:'Recent simulation on this computer'};}
 const batches=job.batches||[];if(!batches.length||batches.some(b=>!(b.workIterations>0)||!Number.isFinite(b.wallSeconds)||!Number.isFinite(b.computeSeconds)))return null;
 const sum=key=>batches.reduce((n,b)=>n+b[key],0),work=sum('workIterations'),compute=sum('computeSeconds'),seconds=sum('wallSeconds');
 return {seconds,work,startupSeconds:Math.max(0,(seconds-compute)/batches.length),secondsPerIteration:Math.max(0.0000001,compute/work),iterations:job.result.iterations,errorPct:job.result.error/job.result.dps*100,source:'Recent simulation on this computer'};
}
export function stageRemaining(remaining,batchSize,sample,iterations,stage){
 const batches=Math.ceil(remaining/batchSize),seconds=(remaining+batches)*iterations*sample.secondsPerIteration+batches*sample.startupSeconds;
 return{stage,measuredAt:Date.now(),lowSeconds:Math.max(0,seconds*.65),highSeconds:Math.max(0,seconds*1.7),scope:'current stage'};
}
// SimC can announce the baseline as 1/1 and grow its denominator as
// profilesets load. The planner already knows the size of the entire pass.
export function passProgress({stageName,done,total,sets,batchNumber,batchSize},native){
 const batches=Math.max(1,Math.ceil(total/batchSize));
 const fraction=native?Math.max(0,Math.min(1,native.iterationsDone/Math.max(1,native.iterationsTotal))):0;
 const current=native?.phase==='Profileset'?Math.min(sets+1,Math.max(2,native.current)):1;
 const completed=done+batchNumber-1;
 const parallel=native?.phase==='Profilesets';
 const units=parallel?1+Math.min(sets,native.finishedSets):current-1+fraction;
 const percent=total?100*(completed+units)/(total+batches):native?.percent??0;
 return {...native,phase:stageName,done,total,batchNumber,batches,sets,
   currentSetup:total&&current>1?done+current-1:null,
   percent:Math.max(0,Math.min(100,percent))};
}

// Work includes one equipped simulation in every batch. Use the observed
// work per setup, including early stops, without mixing different passes.
export function recordPassTiming(timing,batch,remaining,batchSize,stage){
 timing.batches++;
 timing.setups+=batch.sets.length+1;
 timing.work+=batch.workIterations;
 timing.wall+=batch.wallSeconds;
 timing.compute+=batch.computeSeconds;
 if(remaining<=0)return null;
 return stageRemaining(remaining,batchSize,{
   secondsPerIteration:timing.compute/timing.work,
   startupSeconds:Math.max(0,timing.wall-timing.compute)/timing.batches,
 },timing.work/timing.setups,stage);
}
export function comparisonExecution(request,count,settings={}){
 const batchSize=Math.max(1,Math.min(500,Math.trunc(Number(settings.batchSize)||100)));
 const batches=Math.max(1,Math.ceil(count/batchSize));
 const adaptive=request.type==='droptimizer'&&request.strategy?.adaptiveDrops===true;
 if(adaptive&&count>=24&&!hasPrecisionOverride(request.options)&&iterationLimit(request.options?.iterations??100000)>500&&
    Number(request.options?.targetError??0.05)<=0.1){
   return {batchSize,batches,screening:true,screenIterations:500,minimumFinalists:5,rankingsStored:count>1000,adaptiveDrops:true,scout:{iterations:80}};
 }
 const screening=Boolean(request.type!=='optimize'&&request.strategy?.screen&&count>1);
 const screenIterations=Math.max(20,Math.min(10000,Math.trunc(Number(request.strategy?.screenIterations)||100)));
 const minimumFinalists=screening?Math.min(count,Math.max(1,Math.trunc(Number(request.strategy?.finalists)||10))):count;
 const plan={batchSize,batches,screening,screenIterations,minimumFinalists,rankingsStored:count>1000};
 if(screening&&minimumFinalists===count)return {...plan,screening:false,skipReason:'All setups would advance'};
 // Even perfect screening cannot save more than the iteration cap on each
 // discarded candidate and each eliminated baseline. Preserve explicit shortlists.
 if(screening&&!request.strategy.shortlist&&!hasPrecisionOverride(request.options)){
   const cap=iterationLimit(request.options?.iterations??100000);
   const maxAvoided=count+batches-minimumFinalists-Math.ceil(minimumFinalists/batchSize);
   if((count+batches)*screenIterations>=maxAvoided*cap)
     return {...plan,screening:false,minimumFinalists:count,skipReason:'Screening cannot save fights'};
 }
 // Keep the preliminary pass optional and skip it for small pools.
 const advance=Math.max(4*minimumFinalists,Math.ceil(count/5));
 if(screening&&request.type==='topgear'&&request.strategy.shortlist===true&&request.strategy.progressive===true&&
    screenIterations>=80&&advance*2<=count){
   plan.scout={iterations:Math.floor(screenIterations/4),advance,batches:Math.ceil(advance/batchSize)};
 }
 return plan;
}

export function runtimeEstimate(request,count,sample,settings={}){
 const options=normalizeOptions(request.options,settings),cap=iterationLimit(options.iterations);
 const {batchSize,batches:baselineBatches,screening,screenIterations,minimumFinalists,scout,adaptiveDrops}=comparisonExecution(request,count,settings);
 const iterations=estimateIterations(options,sample),minimumFinalBatches=Math.ceil(minimumFinalists/batchSize);
 const screeningWork=adaptiveDrops?(count+baselineBatches)*scout.iterations+(minimumFinalists+minimumFinalBatches)*screenIterations:scout?(count+baselineBatches)*scout.iterations+(scout.advance+scout.batches)*screenIterations:(count+baselineBatches)*screenIterations;
 const minWork=screening?screeningWork+(minimumFinalists+minimumFinalBatches)*iterations:(count+baselineBatches)*iterations;
 const shortlist=screening&&request.strategy?.shortlist===true;
 const maxWork=adaptiveDrops?(count+baselineBatches)*(scout.iterations+screenIterations+iterations):screening&&!shortlist?(count+baselineBatches)*(screenIterations+iterations):minWork;
 const perIteration=Math.max(0.0000001,sample.secondsPerIteration??sample.seconds/Math.max(1,sample.work||sample.iterations));
 const overhead=(screening?baselineBatches+(adaptiveDrops?minimumFinalBatches:scout?.batches||0)+minimumFinalBatches:baselineBatches)*(sample.startupSeconds||0);
 return{lowSeconds:Math.max(1,(minWork*perIteration+overhead)*0.65),highSeconds:Math.max(2,(maxWork*perIteration+(screening&&!shortlist?(adaptiveDrops?3:2)*baselineBatches*(sample.startupSeconds||0):overhead))*1.7),iterationsPerSetup:iterations,iterationCap:cap,screening,source:sample.source,estimated:true,workRange:[minWork,maxWork]};
}
