import test from 'node:test';
import assert from 'node:assert/strict';
import {rankingConfidence} from '../src/core/ranking-confidence.mjs';
import {normalizeResult} from '../src/core/results.mjs';

test('Ranking clarity uses overlap of the two reported ranges rather than an assumed paired error',()=>{
 const base={error:80,baselineError:60,iterations:100,baselineIterations:100};
 for(const delta of [0,130,140,-130,-140])assert.deepEqual(rankingConfidence({...base,delta}),{state:'overlap',margin:140});
 assert.equal(rankingConfidence({...base,delta:141}).state,'higher');
 assert.equal(rankingConfidence({...base,delta:-141}).state,'lower');
 assert.equal(rankingConfidence({...base,delta:141,baselineError:null}).state,'unknown');
 assert.equal(rankingConfidence({...base,delta:141,iterations:1,error:0}).state,'unknown');
 assert.equal(rankingConfidence({...base,delta:141,baselineIterations:1,baselineError:0}).state,'unknown');
 assert.equal(rankingConfidence({...base,delta:null}).state,'unknown');
});

test('Native profilesets keep average ordering while reporting overlapping and missing ranges',()=>{
 const report={sim:{options:{confidence_estimator:2},players:[{collected_data:{dps:{mean:1000,mean_std_dev:30,count:100}}}],profilesets:{results:[
  {name:'Close',mean:1130,mean_error:80,iterations:100},
  {name:'Higher',mean:1141,mean_stddev:40,iterations:100},
  {name:'Missing width',mean:1500,iterations:100},
  {name:'Single sample',mean:1800,mean_error:0,iterations:1},
 ]}}};
 const rows=normalizeResult(report).comparisons;
 assert.deepEqual(rows.map(row=>[row.name,row.delta,row.uncertain]),[
  ['Single sample',800,null],['Missing width',500,null],['Higher',141,false],['Close',130,true],
 ]);
});
