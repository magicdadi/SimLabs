import test from 'node:test';
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {createTestScratch} from './test-scratch.mjs';
import {SimulationService} from '../src/core/service.mjs';
import {RankingStore} from '../src/core/ranking-store.mjs';
import {comparisonExecution,runtimeEstimate} from '../src/core/runtime.mjs';
const options={iterations:1000,targetError:0,threads:2,fightLength:20,seed:4127};
const request={type:'droptimizer',strategy:{adaptiveDrops:true},options};
test('Adaptive timing includes all three passes, and small searches stay exhaustive',()=>{
 const plan=comparisonExecution(request,142);
 assert.equal(plan.adaptiveDrops,true);
 const sample={secondsPerIteration:.001};
 assert.deepEqual(runtimeEstimate(request,142,sample).workRange,[144*80+6*500+6*1000,144*1580]);
 for(const change of [{iterations:500},{targetError:0.2},{extraOptions:'iterations=800'}])
   assert.equal(comparisonExecution({...request,options:{...options,...change}},142).screening,false);
 assert.equal(comparisonExecution(request,23).screening,false);
 assert.equal(comparisonExecution({...request,strategy:undefined},142).screening,false);
});
test('Disk-backed adaptive drops protect uncertain rows and the best five, then merge early measurements',async t=>{
 const tmp=createTestScratch('adaptive-sql'),store=new RankingStore(),path=join(tmp.path,'r.sqlite');
 t.after(async()=>{await store.close();tmp.remove()});
 const call=(action,p={})=>store.call(path,action,p);
 const rows=Array.from({length:1100},(_,i)=>({stage:'scout',precisionPass:'scout',name:'Drop '+i,dps:10000-i,delta:-1-i,clearLoss:i!==999}));
 await call('append',{rows});
 assert.equal(await call('dropScreen',{stage:'scout',minimum:5}),1094);
 const kept=await call('dropAdvance',{stage:'scout',after:0});
 assert.equal(kept.rows.length,6);
 assert.equal(kept.rows.at(-1).name,'Drop 999');
 await call('append',{rows:kept.rows.map(r=>({...r,stage:'final',precisionPass:'final'}))});
 await call('dropFinish');
 assert.equal((await call('page',{stage:'final'})).total,1100);
 const losses=await call('find',{stage:'final',names:['Drop 55']});
 assert.equal(losses[0].precisionPass,'scout');
});
test('Native adaptive drop report keeps every measured alternative and final baseline',async t=>{
 const tmp=createTestScratch('adaptive-native'),resourcesDir=resolve('resources');
 const engine=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json')));
 const service=new SimulationService({resourcesDir,dataDir:tmp.path,getEngine:()=>({...engine,path:join(resourcesDir,'engine',engine.entrypoint)}),getSettings:()=>({threads:2,maxJobs:1,batchSize:100,timeoutMinutes:2})});
 t.after(async()=>{await service.shutdown();tmp.remove()});
 const profile=readFileSync('resources/examples/warrior.simc','utf8');
 const drops=Array.from({length:40},(_,i)=>({name:'Helm '+i,id:271456,slot:'head',line:'head=,id=271456,ilevel='+(175+i*4)}));
 const job=await service.submit({...request,drops,profile});
 for(let i=0;i<2400;i++){
   const j=service.getJob(job.id);
   if(['failed','completed'].includes(j.status)&&j.duration!=null){
     assert.equal(j.status,'completed',j.error);
     const r=j.result.comparisons;
     console.log('Pass counts',j.batches.map(b=>b.sets.length),'seconds',j.duration);
     assert.equal(new Set(r.map(row=>row.name)).size,40);
     assert.equal(r.length,40);
     assert.equal(r.filter(row=>row.precisionPass==='final').length,j.screening.retained);
     assert.ok(j.screening.retained>=5&&j.screening.retained<40);
     assert.ok(r.every(row=>row.precisionPass==='final'||(row.delta<0&&row.clearLoss)));
     assert.deepEqual(j.batches.map(b=>b.stage),['scout','screen','final']);
     assert.ok(j.result.iterations>=990);
     const full=await service.submit({...request,drops,profile,strategy:undefined});
     for(let n=0;n<2000;n++){
       const exhaustive=service.getJob(full.id);
       if(exhaustive.status==='failed')assert.fail(exhaustive.error);
       if(exhaustive.status==='completed'&&exhaustive.duration!=null){
         const early=new Set(r.filter(row=>row.precisionPass!=='final').map(row=>row.name));
         const missed=exhaustive.result.comparisons.filter(row=>early.has(row.name)&&row.delta>0);
         console.log('Full run',exhaustive.duration,'early rows that gained',missed.length,'same highest',r[0].name===exhaustive.result.comparisons[0].name);
         assert.equal(exhaustive.result.comparisons.length,r.length);
         assert.deepEqual(missed.filter(row=>row.uncertain===false),[]);
         break;
       }
       await new Promise(resolve=>setTimeout(resolve,40));
     }
     assert.equal(service.getJob(full.id).status,'completed');
     return;
   }
   await new Promise(resolve=>setTimeout(resolve,40));
 }
 assert.fail('Native run timed out');
});
