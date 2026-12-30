import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {canonicalFolioTalents,normalizeFolioDirectives} from '../src/core/folio.mjs';
import {buildInput,parseProfile} from '../src/core/profile.mjs';
import {SimulationService} from '../src/core/service.mjs';
const resourcesDir=resolve('resources'),profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8'),manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json'))),dir=resolve('.test-output/folio-'+Date.now());
mkdirSync(dir,{recursive:true});
test('Folio aliases preserve rune identity, rank and unrelated profile text',()=>{
 assert.equal(canonicalFolioTalents('141201:1/141200:2/141199:1/136822:1'),'136814:1/136824:2/136826:1/136822:1');
 const text='omnium_talents=136814:1/136824:1\nprofileset."Alternative"+=omnium_talents=141199:1\nactions+=/test,if=variable.136814\n# omnium_talents=136814:1';
 const normalized=normalizeFolioDirectives(text);
 assert.ok(normalized.includes('omnium_talents=rune_of_overload:1/rune_of_residual_energy:1'));
 assert.ok(normalized.includes('omnium_talents=rune_of_echoes:1'));
 assert.ok(normalized.includes('actions+=/test,if=variable.136814\n# omnium_talents=136814:1'));
 assert.equal(normalizeFolioDirectives('omnium_talents=999999:1'),'omnium_talents=999999:1');
 assert.equal(parseProfile(profile.replace('141201:1','136814:1')).omniumTalents,parseProfile(profile).omniumTalents);
 assert.equal(buildInput(text,{},'advanced'),text);
});
test('All three renumbered Folio runes initialize in the actual live and PTR engines',()=>{
 for(const ptr of [false,true])for(const id of [136814,136824,136826]){
  const input=buildInput(profile.replace(/^omnium_talents=.*$/m,`omnium_talents=${id}:1`),{ptr,iterations:3,targetError:0,fightLength:5,threads:1},'quick');
  const file=join(dir,`${ptr}-${id}.simc`),json=join(dir,`${ptr}-${id}.json`);writeFileSync(file,input);
  const run=spawnSync(join(resourcesDir,'engine',manifest.entrypoint),[file,`json2=${json}`,'threads=1'],{cwd:dir,encoding:'utf8',timeout:30000,windowsHide:true});
  assert.equal(run.status,0,run.stderr+run.stdout);const report=JSON.parse(readFileSync(json));assert.ok(report.sim.players[0].collected_data.dps.mean>0);
 }
});
test('PTR Top Gear compares row-five alternatives and preserves the original imported profile',async()=>{
 const service=new SimulationService({dataDir:join(dir,'service'),resourcesDir,getEngine:()=>({...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)}),getSettings:()=>({threads:1,maxJobs:1,batchSize:50,timeoutMinutes:2})});
 try{
  const job=await service.submit({type:'topgear',profile,options:{ptr:true,iterations:5,targetError:0,fightLength:5,threads:1},folioChoices:{5:[136824,136826]}});
  let saved;for(let n=0;n<1200;n++){saved=service.getJob(job.id);if(['completed','failed'].includes(saved.status))break;await new Promise(r=>setTimeout(r,25));}
  assert.equal(saved.status,'completed',saved.error);assert.equal(saved.result.comparisons.length,2);assert.ok(saved.result.comparisons.every(r=>r.dps>0));
  assert.equal(service.artifact(job.id,'original'),profile);const input=service.artifact(job.id,'input');for(const name of ['overload','residual_energy','echoes'])assert.ok(input.includes('rune_of_'+name));
  assert.ok(!/omnium_talents=[^\r\n]*(?:136814|136824|136826):/.test(input));
 }finally{await service.shutdown();}
});
