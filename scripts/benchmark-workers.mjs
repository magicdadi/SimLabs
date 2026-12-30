import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createTestScratch} from '../tests/test-scratch.mjs';
import {profilesetInput} from '../src/core/gear.mjs';
import {buildInput} from '../src/core/profile.mjs';
import assert from 'node:assert/strict';
const [threads=8,count=24,iterations=100,length=300,repeats=3,targetError=0]=process.argv.slice(2).map(Number);
assert.ok([threads,count,iterations,length,repeats].every(n=>Number.isSafeInteger(n)&&n>0)&&targetError>=0);
const profile=readFileSync('resources/examples/warrior.simc','utf8');
const sets=Array.from({length:count},(_,i)=>({name:'Item'+String(i).padStart(3,'0'),overrides:profile.match(/^head=.*/m)[0]+',ilevel='+(310+i%25)}));
const engine=resolve('resources/engine/simc.exe'),tmp=createTestScratch('speed'),cwd=tmp.path;
try{
for(let repeat=0;repeat<repeats;repeat++){
 const seed=9827+repeat;
 const input=profilesetInput(buildInput(profile,{iterations,targetError,threads,fightLength:length,seed},'topgear',{threads}),sets);
 writeFileSync(join(cwd,'bench.simc'),input);
 const modes=(process.env.SIMLABS_BENCH_PAIR?[[0,1],[1,1]]:[[0,1],[1,1],[2,1],[1,0],[0,0]]).filter(([n])=>n<=threads);
 for(const [worker,details] of repeat%2?modes.reverse():modes){
 const start=performance.now();
 const result=spawnSync(engine,['bench.simc','threads='+threads,'profileset_work_threads='+worker,'report_details='+details,'json2=r.json','html=r.html','output=r.txt','item_db_source=local'],{cwd,encoding:'utf8',windowsHide:true,timeout:600000});
 assert.equal(result.status,0,result.error?.message||result.stderr.slice(-300));
 const seconds=+((performance.now()-start)/1000).toFixed(3);
 const sim=JSON.parse(readFileSync(join(cwd,'r.json'))).sim,rows=sim.profilesets.results;
 assert.deepEqual(rows.map(r=>r.name).sort(),sets.map(s=>s.name).sort());
 assert.ok(rows.every(r=>Number.isFinite(r.mean)&&r.mean>0&&r.iterations>0&&Number.isFinite(r.mean_stddev)));
 const samples=rows.map(r=>r.iterations);
 console.log(JSON.stringify({threads,count,iterations,length,targetError,seed,worker,details,seconds,samples:[Math.min(...samples),Math.max(...samples)],avg:Math.round(rows.reduce((s,r)=>s+r.mean,0)/count),sem:Math.round(rows.reduce((s,r)=>s+r.mean_stddev,0)/count),kb:Math.round(['r.json','r.html','r.txt'].reduce((s,f)=>s+statSync(join(cwd,f)).size,0)/1024),rows:rows.map(r=>[r.name,r.mean,r.mean_stddev,r.iterations])}));
 }
}
}finally{tmp.remove()}

