import test from 'node:test';
import assert from 'node:assert/strict';
import {parseProgress} from '../src/core/results.mjs';
import {passProgress,recordPassTiming} from '../src/core/runtime.mjs';

const context={stageName:'Simulating',batchNumber:1,batchSize:100,sets:100,done:0,total:100};
test('The baseline and changing native denominators use the planned pass size',()=>{
 const base=passProgress(context,parseProgress('Generating Baseline: 1/1 [==>] 60/60 500'));
 const next=passProgress(context,parseProgress('Generating Profileset: Set 01 2/3 [=>] 30/60 400'));
 assert.ok(base.percent>0&&base.percent<1);
 assert.ok(next.percent>base.percent&&next.percent<2);
 assert.equal(next.currentSetup,1);
 assert.equal(next.total,100);
});
test('Large passes include the baseline of a short last batch and reset the pass counter',()=>{
 const last=passProgress({...context,total:30001,sets:1,batchNumber:301,done:30000});
 assert.equal(last.batches,301);
 assert.ok(Math.abs(last.percent-100*(30300/30302))<1e-10);
 assert.equal(passProgress(context).percent,0);
 const quick=passProgress({...context,sets:0,total:0},parseProgress('Generating Baseline: 1/1 [=>] 30/60 100'));
 assert.equal(quick.percent,50);
});
test('Stage estimates use actual batch work, startup and separate final pass samples',()=>{
 const empty=()=>({batches:0,setups:0,work:0,wall:0,compute:0});
 const batch={sets:['a','b'],workIterations:300,wallSeconds:5,computeSeconds:3};
 const screen=recordPassTiming(empty(),batch,3,2,'screen');
 assert.equal(screen.lowSeconds,9*.65);
 const final=empty();
 const estimate=recordPassTiming(final,{...batch,wallSeconds:11,computeSeconds:9},2,2,'final');
 assert.equal(estimate.highSeconds,11*1.7);
 assert.equal(recordPassTiming(final,batch,0,2,'final'),null);
});
