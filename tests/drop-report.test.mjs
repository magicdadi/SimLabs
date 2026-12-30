import test from 'node:test';
import assert from 'node:assert/strict';
import {dropGroupKey,summarizeDrops,dropAdvice,dropLeaders} from '../src/core/drop-report.mjs';
test('Source filters distinguish higher averages from separated ranges without dropping duplicate slot choices',()=>{
 const base={source:'Great Vault',slot:'finger2',error:8,baselineError:4,dps:1000};
 const groups=summarizeDrops([30,12,0,-10].map((delta,i)=>({...base,boss:'Boss '+i,id:i+1,label:'Signet',name:'Drop '+i,delta})));
 assert.equal(dropLeaders(groups,'vault SIGNET Finger 2','positive').length,2);
 assert.equal(dropLeaders(groups,'','clear').length,1);
 assert.equal(dropLeaders(groups,'Boss 3')[0].best.delta,-10);
 assert.equal(dropLeaders(groups,'missing').length,0);
 assert.equal(groups.length,4);
});
test('Vault advice handles unfinished, losing, close, unknown and separated outcomes',()=>{
 const row={delta:10,error:6,baselineError:4};
 assert.match(dropAdvice(row,false),/Partial/);
 assert.match(dropAdvice({...row,delta:0},true),/No tested drop/);
 assert.match(dropAdvice(row,true),/more iterations/);
 assert.match(dropAdvice({...row,error:null},true),/unavailable/);
 assert.match(dropAdvice({...row,delta:11},true),/Higher DPS/);
});
test('Drop summaries count distinct items, using the best measured slot',()=>{
 const rows=[{source:'Raid',boss:'First',id:1,delta:-20,dps:980},{source:'Raid',boss:'First',id:1,delta:30,dps:1030,uncertain:true},{source:'Raid',boss:'First',id:2,delta:-10,dps:990},{source:'Raid',boss:'Second',id:3,delta:100,dps:1100},{source:'Other',boss:'First',id:4,delta:-50,dps:950}];
 const groups=summarizeDrops(rows);assert.deepEqual(groups.map(g=>g.name),['Raid · Second','Raid · First','Other · First']);
 assert.deepEqual({total:groups[1].total,above:groups[1].above,uncertain:groups[1].uncertain,best:groups[1].best.delta},{total:2,above:1,uncertain:1,best:30});
 assert.equal(groups[2].best.delta,-50);assert.notEqual(dropGroupKey(rows[0]),dropGroupKey(rows[4]));
});
test('Missing DPS is not presented as a zero or an upgrade',()=>{
 assert.deepEqual(summarizeDrops([{source:'Raid',boss:'First',id:1,dps:null,delta:null}]),[]);
});
