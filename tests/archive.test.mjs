import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync,existsSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {extractZipSafe} from '../src/updater/security.mjs';
import {RankingStore} from '../src/core/ranking-store.mjs';

test('Full-report archives stream from disk, retain Unicode paths and reject self inclusion',async()=>{
 const dir=resolve('.test-output/archive-'+Date.now()),source=join(dir,'source'),nested=join(source,'batch Š');mkdirSync(nested,{recursive:true});writeFileSync(join(source,'original.simc'),'warrior=Fixture\n');writeFileSync(join(nested,'result.json'),'{}');
 const store=new RankingStore();try{
  const path=join(source,'rankings.sqlite');await store.call(path,'append',{rows:[{stage:'final',name:'Realistic storage fixture',dps:1,overrides:'food=disabled'}]});
  const output=join(dir,'report.zip');await store.call(source,'archive',{destination:output});const dest=join(dir,'expanded');await extractZipSafe(readFileSync(output),dest);const archive={readAsText:name=>readFileSync(join(dest,name),'utf8'),getEntry:name=>existsSync(join(dest,name))};assert.equal(archive.readAsText('original.simc'),'warrior=Fixture\n');assert.equal(archive.readAsText('batch Š/result.json'),'{}');assert.ok(archive.getEntry('rankings.sqlite'));
  await assert.rejects(store.call(source,'archive',{destination:join(source,'self.zip')}),/outside/);assert.equal(existsSync(join(source,'self.zip')),false);assert.ok(!readdirSync(dir).some(name=>name.endsWith('.simlabs-tmp')));
  assert.equal((await store.call(path,'page')).total,1);
 }finally{await store.close();}
});
