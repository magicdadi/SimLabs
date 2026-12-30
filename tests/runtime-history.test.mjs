import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{resolve,join}from'node:path';import{SimulationService}from'../src/core/service.mjs';import{comparisonExecution,historyPerformanceSample,runtimeEstimate,stageRemaining,performanceKey}from'../src/core/runtime.mjs';

test('Screening plans and estimates agree on fixed fights, batch bounds and the finalist range',()=>{
 const request={type:'topgear',options:{iterations:200,targetError:0},strategy:{screen:true,screenIterations:19.9,finalists:10.9}};
 const settings={batchSize:600};
 assert.deepEqual(comparisonExecution(request,1001,settings),{batchSize:500,batches:3,screening:true,screenIterations:20,minimumFinalists:10,rankingsStored:true});
 const sample={iterations:200,secondsPerIteration:.001,startupSeconds:1};
 assert.deepEqual(runtimeEstimate(request,1001,sample,settings).workRange,[22280,220880]);
 assert.equal(comparisonExecution(request,1,settings).screening,false);
 assert.equal(comparisonExecution({...request,type:'optimize'},1001,settings).screening,false);
 assert.equal(comparisonExecution({...request,strategy:{screen:true,finalists:60}},2).minimumFinalists,2);
});
test('Measured history separates startup from compute and old histories are not treated as calibrated',()=>{
 const sample=historyPerformanceSample({result:{iterations:100,error:2,dps:1000},batches:[{workIterations:200,wallSeconds:10,computeSeconds:1},{workIterations:200,wallSeconds:10,computeSeconds:1}]});assert.equal(sample.startupSeconds,9);assert.equal(sample.secondsPerIteration,.005);
 assert.equal(historyPerformanceSample({result:{iterations:100},batches:[{baselineIterations:100}]}),null);const estimate=runtimeEstimate({options:{iterations:100,targetError:0}},100,sample,{batchSize:100});assert.ok(estimate.highSeconds<120);const remaining=stageRemaining(100,100,sample,100,'final');assert.ok(remaining.highSeconds>remaining.lowSeconds);assert.equal(remaining.scope,'current stage');
 assert.notEqual(performanceKey({profile:'p',options:{threads:100}}, {commit:'c'},{maxJobs:1}),performanceKey({profile:'p',options:{threads:100}},{commit:'c'},{maxJobs:4}));
});
test('A multi-batch native run records timing that can drive future estimates',async()=>{
 const resourcesDir=resolve('resources'),manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json'))),profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8'),request={type:'topgear',profile,options:{iterations:20,targetError:0,fightLength:10,threads:1},consumableChoices:{food:['arcano_cutlets','felkissed_filet']}},service=new SimulationService({dataDir:resolve('.test-output/runtime-history-'+Date.now()),resourcesDir,getEngine:()=>({...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)}),getSettings:()=>({threads:1,maxJobs:1,batchSize:1,timeoutMinutes:2})});
 try{const job=await service.submit(request);let saved;for(let n=0;n<1200;n++){saved=service.getJob(job.id);if(['completed','failed'].includes(saved.status))break;await new Promise(r=>setTimeout(r,25));}assert.equal(saved.status,'completed',saved.error);assert.equal(saved.batches.length,2);assert.equal(saved.actualThreads,1);assert.ok(saved.batches.every(b=>b.workIterations>0&&b.wallSeconds>0&&b.computeSeconds>0));const estimate=await service.estimate(request,20);assert.equal(estimate.source,'Recent simulation on this computer');assert.ok(estimate.highSeconds>=estimate.lowSeconds&&estimate.lowSeconds>0);
 }finally{await service.shutdown();}
});

test('Native precision stops early, respects the cap, and runs the full fixed budget',async()=>{
 const resourcesDir=resolve('resources');
 const manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json')));
 const profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8');
 const service=new SimulationService({
  dataDir:resolve('.test-output/precision-'+Date.now()),resourcesDir,
  getEngine:()=>({...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)}),
  getSettings:()=>({threads:1,maxJobs:1,batchSize:100,timeoutMinutes:2}),
 });
 const options={iterations:300,targetError:0,fightLength:20,varyCombatLength:0,threads:1,seed:12345};
 const request={type:'quick',profile,options};
 async function run(changes){
  const queued=await service.submit({...request,options:{...options,...changes}});
  for(let i=0;i<1200;i++){
   const job=service.getJob(queued.id);
   if(job.status==='completed')return job;
   if(job.status==='failed')throw Error(job.error);
   await new Promise(resolve=>setTimeout(resolve,25));
  }
  throw Error('Native precision test timed out');
 }
 try{
  const fixed=await run({});
  assert.equal(fixed.result.precision.samples,299);
  assert.equal(fixed.result.precision.target,0);
  const easy=await run({targetError:10,iterations:0});
  assert.equal(easy.result.precision.limit,1_000_000);
  assert.ok(easy.result.precision.samples>=99&&easy.result.precision.samples<=105);
  assert.ok(easy.result.precision.errorPct>0&&easy.result.precision.errorPct<10);
  const hard=await run({targetError:.001});
  assert.equal(hard.result.precision.samples,299);
  assert.ok(hard.result.precision.errorPct>.001);
  assert.match(service.artifact(hard.id,'input'),/^target_error=0\.001$/m);
  assert.match(service.artifact(hard.id,'input'),/^iterations=300$/m);
  const estimate=await service.estimate({...request,options:{...options,targetError:10,iterations:0}});
  assert.equal(estimate.iterationsPerSetup,100);
  assert.equal(estimate.iterationCap,1_000_000);
  assert.deepEqual(estimate.workRange,[100,100]);
  assert.equal((await service.estimate({...request,options:{...options,extraOptions:'target_error=0.125'}})).unavailable,true);
 }finally{await service.shutdown();}
});
test('Fast shortlist estimates only the selected final pass',()=>{
 const request={type:'topgear',options:{iterations:10000,targetError:0},strategy:{screen:true,shortlist:true,screenIterations:200,finalists:100}};
 const estimate=runtimeEstimate(request,17472,{secondsPerIteration:0.001},{batchSize:100});
 const work=(17472+175)*200+101*10000;
 assert.deepEqual(estimate.workRange,[work,work]);
});
import {availableParallelism} from 'node:os';
import {effectiveThreads} from '../src/core/runtime.mjs';
test('CPU allocation follows actual reservations and never oversubscribes a 16-thread host',()=>{
 const threads=other=>effectiveThreads({threads:12},{maxJobs:4},other,16);
 assert.equal(threads([]),12);
 assert.equal(threads([12]),4);
 assert.equal(threads([12,4]),0);
 assert.equal(threads([4]),8);
 assert.equal(threads([4,4,4]),4);
 assert.equal(threads([16]),0);
});
test('A lone native job uses requested threads even when four jobs are allowed',async()=>{
 const resourcesDir=resolve('resources'),manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json')));
 const profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8');
 const threads=Math.min(12,availableParallelism());
 const service=new SimulationService({resourcesDir,dataDir:resolve('.test-output/cpu-test-'+Date.now()),
   getEngine:()=>({...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)}),
   getSettings:()=>({threads,maxJobs:4,batchSize:1,timeoutMinutes:2})});
 try{
   const job=await service.submit({type:'quick',profile,options:{iterations:100,targetError:0,fightLength:15,threads}});
   let result;
   for(let n=0;n<800;n++){
     result=service.getJob(job.id);
     if(['completed','failed'].includes(result.status))break;
     await new Promise(resolve=>setTimeout(resolve,40));
   }
   assert.equal(result.status,'completed',result.error);
   assert.equal(result.actualThreads,threads);
   const invocation=JSON.parse(readFileSync(join(result.batches[0].directory,'invocation.json')));
   assert.ok(invocation.args.includes('threads='+threads));
 }finally{await service.shutdown()}
});
test('Concurrent native jobs wait for capacity and release threads after completion',async()=>{
 const resourcesDir=resolve('resources'),manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json')));
 const profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8');
 const capacity=availableParallelism(),threads=Math.min(12,capacity);
 const service=new SimulationService({resourcesDir,dataDir:resolve('.test-output/concurrent-'+Date.now()),
   getEngine:()=>({...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)}),
   getSettings:()=>({threads,maxJobs:4,batchSize:1,timeoutMinutes:2})});
 const snapshots=[];
 const run=service.runProcess.bind(service);
 service.runProcess=(...args)=>{
   const result=run(...args);
   snapshots.push([...service.processes.keys()].map(id=>service.jobs.get(id).actualThreads));
   return result;
 };
 try{
   const ids=await Promise.all([1,2,3].map(async i=>(await service.submit({type:'quick',name:'CPU check '+i,profile,options:{iterations:400,targetError:0,fightLength:60,threads}})).id));
   for(let n=0;n<1200&&ids.some(id=>!service.getJob(id).duration);n++)await new Promise(resolve=>setTimeout(resolve,40));
   for(const id of ids)assert.equal(service.getJob(id).status,'completed',service.getJob(id).error);
   assert.equal(snapshots.length,3);
   for(const row of snapshots)assert.ok(row.every(n=>n>0)&&row.reduce((a,b)=>a+b,0)<=capacity);
   console.log('Concurrent native allocations',snapshots);
 }finally{await service.shutdown()}
});
test('Progressive screening estimates both filters and skips small searches',()=>{
 const request={type:'topgear',options:{iterations:10000,targetError:0},strategy:{screen:true,shortlist:true,progressive:true,screenIterations:200,finalists:100}};
 const sample={secondsPerIteration:.001};
 assert.equal(comparisonExecution(request,799).scout,undefined);
 assert.deepEqual(comparisonExecution(request,5824).scout,{iterations:50,advance:1165,batches:12});
 const work=(5824+59)*50+(1165+12)*200+101*10000;
 assert.deepEqual(runtimeEstimate(request,5824,sample).workRange,[work,work]);
 assert.equal(comparisonExecution({...request,strategy:{...request.strategy,shortlist:false}},5824).scout,undefined);
});
