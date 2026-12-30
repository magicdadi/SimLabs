import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {historyStorage,historyRequest} from '../src/core/history-storage.mjs';

test('history counts nested report bytes and distinguishes missing and empty reports',async t=>{
  mkdirSync('.test-output',{recursive:true});
  const root=mkdtempSync('.test-output/history-storage-');
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  mkdirSync(join(root,'empty'));
  mkdirSync(join(root,'report','batch'),{recursive:true});
  writeFileSync(join(root,'report','batch','log'),'abc');
  writeFileSync(join(root,'report','input'),'12345');
  const jobs=new Map([['empty',{}],['missing',{}],['report',{}]]);
  assert.deepEqual(await historyStorage({jobs,jobDirectory:id=>join(root,id)}),
    {empty:0,missing:null,report:8});
});

test('shortlisting preserves the saved run and precision and requires Top Gear',()=>{
  const request={type:'topgear',profile:'test',options:{targetError:0.2},strategy:{screen:false}};
  const original=structuredClone(request);
  assert.deepEqual(historyRequest({request},true),{...original,strategy:{
    screen:true,shortlist:true,screenIterations:200,finalists:100
  }});
  assert.deepEqual(historyRequest({request}),original);
  assert.throws(()=>historyRequest({request:{type:'quick'}},true),/Top Gear/);
});
