import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {profilesetWorkerSize,passProgress} from '../src/core/runtime.mjs';
import {parseProgress} from '../src/core/results.mjs';
import {recordFinalPrecision} from '../src/core/ranking-confidence.mjs';
import {SimulationService} from '../src/core/service.mjs';
import {createTestScratch} from './test-scratch.mjs';
const resourcesDir=resolve('resources');
const manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json')));
const engine={...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)};
const profile=readFileSync('resources/examples/warrior.simc','utf8');
const options={threads:8,fightStyle:'Patchwerk',numEnemies:1,fightLength:300,iterations:100,targetError:0};
test('Parallel worker selection stays inside calibrated limits',()=>{
 const choose=({type='topgear',sets=24,threads=8,extra={},settings={},free=8,commit=engine.commit}={})=>
  profilesetWorkerSize({type,request:{profile},engine:{commit}},{sets,options:{...options,...extra}},threads,settings,free*1024**3);
 assert.equal(choose(),1);
 assert.equal(choose({threads:12,sets:36,extra:{fightLength:60,iterations:500}}),1);
 for(const config of [{type:'advanced'},{type:'quick'},{sets:8},{sets:17},{threads:1},{threads:16},{free:1},
  {extra:{ptr:true}},{extra:{iterations:100000}},{extra:{iterations:0}},{extra:{numEnemies:3}},
  {extra:{extraOptions:'deterministic=1'}},{extra:{extraOptions:'iterations=100000'}},{settings:{parallelSets:false}},{commit:'other'}])
   assert.equal(choose(config),0,JSON.stringify(config));
});
test('Worker completion includes the equipped baseline exactly once',()=>{
 const context={stageName:'Final',sets:24,batchSize:24,done:24,total:48,batchNumber:2};
 for(const n of [0,1,12,24]){
   const raw=parseProgress('Profilesets (8*1): '+n+'/24 [==>] 12s');
   const p=passProgress(context,raw);
   assert.equal(p.percent,100*(26+n)/50);
   assert.equal(p.workers,8);
 }
});
test('DPS precision audit separates missing reports from missed margins',()=>{
 const audit={total:0,above:0,unknown:0,worst:0};
 const rows=[5,6,null].map(error=>({error,dps:10000,iterations:100}));
 for(const target of [0,.05,.05])recordFinalPrecision(audit,rows,target);
 assert.deepEqual(audit,{total:6,above:2,unknown:2,worst:.06,target:.05});
});
test('Native worker and serial reports keep all drops, margins and counts',async t=>{
 const tmp=createTestScratch('parallel-test');
 const settings={threads:4,maxJobs:1,batchSize:16,timeoutMinutes:2};
 const service=new SimulationService({resourcesDir,dataDir:tmp.path,getEngine:()=>engine,getSettings:()=>settings});
 t.after(async()=>{await service.shutdown();tmp.remove()});
 const drops=Array.from({length:16},(_,i)=>({name:'Helm '+i,id:271456,slot:'head',line:'head=,id=271456,ilevel='+(200+i*8)}));
 for(const parallelSets of [true,false]){
   settings.parallelSets=parallelSets;
   const job=await service.submit({profile,type:'droptimizer',drops,options:{...options,threads:4,iterations:100,targetError:0.05,fightLength:30}});
   for(let i=0;i<2000;i++){
     const j=service.getJob(job.id);
     if(j.status==='failed')assert.fail(j.error);
     if(j.status==='completed'&&j.duration!=null){
       const rows=j.result.comparisons;
       assert.equal(rows.length,16);
       assert.equal(new Set(rows.map(r=>r.name)).size,16);
       assert.ok(rows.every(r=>r.iterations>=100&&r.error>0&&r.dps>0));
       assert.equal(j.result.finalPrecision.above,16);
       assert.ok(j.result.warnings.some(s=>s.includes('DPS margin')));
       assert.equal(j.batches[0].profilesetWorkers,parallelSets?4:1);
       break;
     }
     if(i===1999)assert.fail('Timeout');
     await new Promise(r=>setTimeout(r,25));
   }
 }
});
