import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,statSync,appendFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {RankingStore} from '../src/core/ranking-store.mjs';
import {SimulationService} from '../src/core/service.mjs';
import {summarizeDrops} from '../src/core/drop-report.mjs';
import {fewestGearChanges} from '../src/core/sidegrades.mjs';
import {createTestScratch} from './test-scratch.mjs';

test('Top Gear finds fewer changed slots across disk pages and compares only final measurements',async t=>{
 const scratch=createTestScratch('sidegrade'),dir=scratch.path;t.after(scratch.remove);
 const path=join(dir,'rankings.sqlite'),store=new RankingStore();
 const equipped={head:'head=,id=1',shoulder:'shoulder=old_shoulders,id=2,ilevel=300'};
 const finalists=[
  ...Array.from({length:120},(_,i)=>({name:`Two changes ${i}`,dps:10000-i/10,overrides:'head=,id=3\nneck=,id=4'})),
  {name:'Legacy unchanged directive',dps:9960,overrides:['shoulders=,ilevel=300,id=2','head=,id=1,gem_id=5','head=,id=1,enchant_id=6']},
  {name:'Missing directives',dps:9980},
  {name:'Only food',dps:9930,overrides:'food=arcano_cutlets'}
 ].map(row=>({...row,stage:'final'}));
 const query={minimumDps:9950,equippedDps:9900,equipped};
 try{
  await store.call(path,'append',{rows:[...finalists,{stage:'screen',name:'Screen only',dps:10100,overrides:'food=disabled'}]});
  const result=await store.call(path,'sidegrade',query);
  assert.deepEqual(result,fewestGearChanges(finalists,query));
  assert.equal(result.row.name,'Legacy unchanged directive');
  assert.equal(result.changes,1);
  assert.equal((await store.call(path,'sidegrade',{...query,minimumDps:9930})).row.name,'Only food');
  assert.deepEqual(await store.call(path,'sidegrade',{...query,minimumDps:9950,equippedDps:9980}),{row:null,changes:0,dps:9980});
  assert.equal((await store.call(path,'sidegrade',{...query,minimumDps:10000})).changes,2);
 }finally{await store.close();}
});

test('Disk rankings preserve sorting, literal search, groups, screening and complete exports across reopen',async t=>{
 const scratch=createTestScratch('ranking-store'),dir=scratch.path;t.after(scratch.remove);const path=join(dir,'rankings.sqlite'),store=new RankingStore();
 const rows=Array.from({length:130},(_,i)=>({stage:'screen',name:`Set ${i}`,label:`Item ${i%13}${i===129?' 100%_literal':''}`,id:i%13,slot:'finger1',source:i%2?'Raid':'Dungeon',boss:'Boss',dps:1000+i,error:i===0?null:3,delta:i-20,deltaPct:(i-20)/10,uncertain:i%2===0,overrides:`finger1=,id=${i}`,items:[{large:'discarded duplicate metadata'}]}));
 try{
  await store.call(path,'append',{rows});const first=await store.call(path,'page',{stage:'screen'});assert.equal(first.total,130);assert.equal(first.rows.length,25);assert.equal(first.rows[0].name,'Set 129');assert.equal(first.rows[0].items,undefined);
  assert.equal((await store.call(path,'page',{stage:'screen',offset:125})).rows.length,5);assert.equal((await store.call(path,'page',{stage:'screen',filter:'100%_literal'})).total,1);assert.equal((await store.call(path,'page',{stage:'screen',filter:"' OR 1=1 --"})).total,0);
  assert.deepEqual(await store.call(path,'groups',{stage:'screen'}),summarizeDrops(rows.map(({items,...row})=>row)));
  assert.equal(await store.call(path,'finalists',{minimum:2,shortlist:true}),2);
  const short=await store.call(path,'finalistPage',{minimum:2,shortlist:true});
  assert.deepEqual(short.rows.map(r=>r.name).sort(),['Set 128','Set 129']);
  const query={minimum:2,error:3,threshold:1126};const retained=rows.slice().sort((a,b)=>b.dps-a.dps).filter((r,i)=>i<2||r.error===null||r.dps+r.error>=1126);assert.equal(await store.call(path,'finalists',query),retained.length);
  const page=await store.call(path,'finalistPage',query);assert.deepEqual(page.rows.map(r=>r.name).sort(),retained.map(r=>r.name).sort());
  await store.call(path,'export',{kind:'json',stage:'screen',destination:join(dir,'all.json'),summary:{dps:1000,comparisonCount:130}});const exported=JSON.parse(readFileSync(join(dir,'all.json'),'utf8'));assert.equal(exported.comparisons.length,130);assert.equal(exported.comparisons.at(-1).name,'Set 0');
  await store.call(path,'export',{kind:'csv',stage:'screen',destination:join(dir,'all.csv')});assert.equal(readFileSync(join(dir,'all.csv'),'utf8').trim().split('\r\n').length,131);
  await assert.rejects(store.call(path,'append',{rows:[rows[0],{...rows[1],name:'NEW'}]}),/UNIQUE/);assert.equal((await store.call(path,'page',{stage:'screen'})).total,130);
  await store.close();assert.equal((await store.call(path,'find',{stage:'screen',names:['Set 0','Set 129']})).length,2);
 }finally{await store.close();}
});

test('200,000 fixture measurements stay disk backed, queryable and exportable with a responsive main event loop',async t=>{
 const scratch=createTestScratch('ranking-stress'),dir=scratch.path;t.after(scratch.remove);const path=join(dir,'rankings.sqlite'),store=new RankingStore(),before=process.memoryUsage().heapUsed,start=performance.now();let maxHeap=before,ticks=0,maxGap=0,last=performance.now();
 const timer=setInterval(()=>{const now=performance.now();maxGap=Math.max(maxGap,now-last);last=now;ticks++;maxHeap=Math.max(maxHeap,process.memoryUsage().heapUsed);},10);
 try{
  for(let offset=0;offset<200000;offset+=500){const rows=Array.from({length:500},(_,j)=>{const i=offset+j;return{stage:'final',name:`Fixture ${i}`,label:`Fixture ${i}`,dps:i%10000,error:2,delta:1,overrides:'food=arcano_cutlets\n'+`# Fixture ${i}`};});await store.call(path,'append',{rows});}
  const page=await store.call(path,'page',{offset:199975,limit:25});assert.equal(page.total,200000);assert.equal(page.rows.length,25);assert.equal(page.rows.at(-1).dps,0);
  await store.call(path,'export',{kind:'csv',destination:join(dir,'all.csv')});const bytes=statSync(join(dir,'all.csv')).size;assert.ok(bytes>5000000);assert.ok(ticks>10);assert.ok(maxHeap-before<96*1024*1024,`Main heap grew ${maxHeap-before} bytes`);assert.ok(maxGap<2500,`Main loop gap ${maxGap}ms`);
  writeFileSync(resolve('.test-output/ranking-stress-benchmark.json'),JSON.stringify({fixtureRows:200000,elapsedMs:performance.now()-start,mainHeapGrowthBytes:maxHeap-before,maxMainLoopGapMs:maxGap,eventLoopTicks:ticks,databaseBytes:statSync(path).size,csvBytes:bytes,scope:'Storage, paging, search and streaming export fixture; not 200,000 native simulations'},null,2));
 }finally{clearInterval(timer);await store.close();}
});

test('A real 1,001-alternative run stores every measurement, survives restart and exports beyond the top preview',async t=>{
 const scratch=createTestScratch('native-disk-rankings');t.after(scratch.remove);
 const resourcesDir=resolve('resources'),manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json'))),engine={...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)},profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8'),dataDir=scratch.path,settings={threads:1,maxJobs:1,batchSize:500,timeoutMinutes:2};
 let service=new SimulationService({dataDir,resourcesDir,getEngine:()=>engine,getSettings:()=>settings});
 try{
  const created=await service.submit({type:'compare',profile,options:{iterations:2,targetError:0,fightLength:2,threads:1},setups:Array.from({length:1001},(_,i)=>({name:`Native fixture ${i}`,overrides:'food=disabled'}))});let job;
  const start=performance.now(),before=process.memoryUsage().heapUsed;let maxHeap=before;
  for(let n=0;n<2400;n++){job=service.getJob(created.id);maxHeap=Math.max(maxHeap,process.memoryUsage().heapUsed);if(['completed','failed'].includes(job.status)&&job.duration!=null)break;await new Promise(r=>setTimeout(r,25));}
  assert.equal(job.status,'completed',job.error);assert.equal(job.result.comparisonCount,1001);assert.equal(job.result.comparisons.length,100);assert.equal(job.result.rankingsStored,true);assert.ok(job.result.comparisons.every(r=>r.dps>0));
  const last=await service.rankingPage(job.id,{offset:1000});assert.equal(last.total,1001);assert.equal(last.rows.length,1);assert.equal((await service.rankingRows(job.id,[last.rows[0].name])).length,1);assert.equal(service.listJobs()[0].comparisonCount,1001);
  assert.ok(statSync(join(dataDir,'jobs',job.id,'job.json')).size<2000000);
  await service.exportRankings(job.id,'json',join(dataDir,'complete.json'));assert.equal(JSON.parse(readFileSync(join(dataDir,'complete.json'))).comparisons.length,1001);
  const payloadBytes=JSON.stringify(service.getJob(job.id)).length;appendFileSync(join(dataDir,'jobs',job.id,'output.log'),'x'.repeat(2*1024*1024)+'\nTail diagnostic');assert.equal(JSON.stringify(service.getJob(job.id)).length,payloadBytes);const logPreview=service.artifactPreview(job.id,'log');assert.ok(logPreview.length<1024*1024+200);assert.ok(logPreview.endsWith('Tail diagnostic'));assert.match(logPreview,/last 1 MiB/);
  writeFileSync(resolve('.test-output/native-ranking-benchmark.json'),JSON.stringify({nativeAlternatives:1001,elapsedMs:performance.now()-start,mainHeapGrowthBytes:maxHeap-before,jobJsonBytes:statSync(join(dataDir,'jobs',job.id,'job.json')).size,retainedPreviewRows:job.result.comparisons.length,batches:job.batches.length,scope:'Real native 1,001-alternative run with two iterations and two-second fights; not production precision or arbitrary-scale certification'},null,2));
  await service.shutdown();await service.rankings.close();service=new SimulationService({dataDir,resourcesDir,getEngine:()=>engine,getSettings:()=>settings});assert.equal((await service.rankingPage(job.id,{offset:1000})).total,1001);assert.equal(service.getJob(job.id).result.comparisons.length,100);
 }finally{await service.shutdown();await service.rankings.close();}
});
test('Progressive shortlist pages tied preliminary scores without mixing stages',async t=>{
 const scratch=createTestScratch('scout'),store=new RankingStore(),path=join(scratch.path,'rankings.sqlite');
 t.after(async()=>{await store.close();scratch.remove()});
 const rows=Array.from({length:1150},(_,i)=>({stage:'scout',name:'Set '+i,dps:1000+i%3,overrides:'head=,id='+i}));
 await store.call(path,'append',{rows:[...rows,{...rows[0],stage:'screen',dps:9999}]});
 let cursor=null;
 const picked=[];
 for(let i=0;i<5;i++){
   const page=await store.call(path,'scoutPage',{cursor,limit:100});
   picked.push(...page.rows);cursor=page.cursor;
 }
 assert.deepEqual(picked.map(r=>r.overrides),rows.sort((a,b)=>b.dps-a.dps).slice(0,500).map(r=>r.overrides));
});
