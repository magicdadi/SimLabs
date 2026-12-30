import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createTestScratch} from './test-scratch.mjs';
import {SimulationService} from '../src/core/service.mjs';
import {ExactSetups} from '../src/core/exact-setups.mjs';
import {comparisonExecution,runtimeEstimate} from '../src/core/runtime.mjs';

test('Exact inputs share metrics only and survive eviction during a batch',()=>{
 const cache=new ExactSetups(1);
 const a={name:'A',overrides:'head=,id=1\nfood=disabled',craftCosts:{1:3},items:['a']};
 const b={...a,name:'B',craftCosts:{1:9},items:['b']};
 const c={name:'C',overrides:'food=disabled\nhead=,id=1'};
 const first=cache.prepare([a,b]);
 assert.deepEqual(first.native,[a]);
 const metric={name:'A',dps:450,error:9,iterations:100,baselineDps:400};
 const rows=first.expand([metric]);
 assert.deepEqual(rows[1],{...b,...metric,name:'B',measuredAs:'A'});
 const next=cache.prepare([c,b]);
 assert.deepEqual(next.native,[c]);
 assert.equal(next.expand([{name:'C',dps:500}])[1].baselineDps,400);
 assert.equal(cache.reused,2);
 assert.equal(cache.savedFights,200);
 assert.equal(cache.prepare([a]).native.length,1);
 assert.equal(new ExactSetups().prepare([c]).native.length,1);
 assert.equal(cache.prepare([a,{...a,name:'D',overrides:a.overrides+'\npotion=disabled'}]).native.length,2);
});
test('No screening pass when every contender advances or even ideal cuts cannot save work',()=>{
 const request={type:'topgear',options:{iterations:100,targetError:0},strategy:{screen:true,screenIterations:80,finalists:5}};
 assert.equal(comparisonExecution(request,5).screening,false);
 assert.equal(comparisonExecution(request,10).screening,false);
 assert.deepEqual(runtimeEstimate(request,10,{secondsPerIteration:.001}).workRange,[1100,1100]);
 assert.equal(comparisonExecution(request,100).screening,true);
 assert.equal(comparisonExecution({...request,strategy:{...request.strategy,shortlist:true}},10).screening,true);
});
test('Native duplicates across batches keep their original baseline and boss in disk rankings',async t=>{
 const tmp=createTestScratch('reuse'),resourcesDir=resolve('resources');
 const manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json')));
 const service=new SimulationService({resourcesDir,dataDir:tmp.path,getEngine:()=>({...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)}),getSettings:()=>({threads:2,maxJobs:1,batchSize:100,timeoutMinutes:2})});
 t.after(async()=>{await service.shutdown();await service.rankings.close();tmp.remove()});
 const profile=readFileSync('resources/examples/warrior.simc','utf8');
 const drops=Array.from({length:1001},(_,i)=>({name:'Helm '+i,boss:'Boss '+i,slot:'head',id:271456,line:'head=,id=271456,ilevel='+(i===500?320:310)}));
 const task=await service.submit({type:'droptimizer',profile,drops,options:{iterations:100,targetError:0,fightLength:20,threads:2}});
 for(let i=0;i<1200;i++){
   const job=service.getJob(task.id);
   if(job.status==='failed')assert.fail(job.error);
   if(job.status==='completed'&&job.duration!=null){
     assert.equal(job.batches.length,2);
     assert.deepEqual(job.batches.map(b=>b.sets.length),[1,1]);
     assert.equal(job.result.comparisonCount,1001);
     assert.equal(job.result.exactReuse.rows,999);
     const rows=[];
     for(let offset=0;offset<1001;offset+=100)rows.push(...(await service.rankingPage(job.id,{offset,limit:100})).rows);
     assert.equal(new Set(rows.map(row=>row.boss)).size,1001);
     assert.equal(new Set(rows.filter(r=>r.boss!=='Boss 500').map(row=>row.dps)).size,1);
     assert.ok(rows.filter(r=>r.boss!=='Boss 500').every(r=>r.baselineDps===job.batches[0].baselineDps));
     assert.equal(rows.filter(r=>r.measuredAs).length,999);
     return;
   }
   await new Promise(r=>setTimeout(r,25));
 }
 assert.fail('Native reuse timed out');
});

test('Top Gear keeps separate material costs for identical physical alternatives',async t=>{
 const tmp=createTestScratch('reuse-craft'),resourcesDir=resolve('resources');
 const manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json')));
 const service=new SimulationService({resourcesDir,dataDir:tmp.path,getEngine:()=>({...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)}),getSettings:()=>({threads:2,maxJobs:1,batchSize:100,timeoutMinutes:2})});
 t.after(async()=>{await service.shutdown();tmp.remove()});
 const profile=readFileSync('resources/examples/warrior.simc','utf8');
 const craftedItems=[1,2].map(n=>({itemId:237834,slot:'wrist',stats:'32/36',quality:5,recipeTier:'hero',token:'test'+n,craftCosts:{274476:n,3445:80,3446:0,280562:0}}));
 const job=await service.submit({profile,type:'topgear',craftedItems,selection:{wrist:['crafted-test1','crafted-test2']},options:{iterations:60,targetError:0,threads:2,fightLength:20},strategy:{screen:true,finalists:10}});
 for(let i=0;i<1000;i++){
   const j=service.getJob(job.id);
   if(j.status==='failed')assert.fail(j.error);
   if(j.status==='completed'&&j.duration!=null){
     assert.equal(j.batches.length,1);
     assert.equal(j.batches[0].stage,'final');
     assert.equal(j.batches[0].sets.length,1);
     const rows=j.result.comparisons;
     assert.deepEqual(rows.map(r=>r.craftCosts[274476]).sort(),[1,2]);
     assert.equal(rows[0].dps,rows[1].dps);
     assert.notEqual(rows[0].items[0].key,rows[1].items[0].key);
     assert.equal(j.result.exactReuse.rows,1);
     return;
   }
   await new Promise(r=>setTimeout(r,25));
 }
 assert.fail('Top Gear timed out');
});
