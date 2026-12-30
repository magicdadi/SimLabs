import {_electron as electron} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';

const out=resolve('.test-output/runtime-ui-'+Date.now()),dataDir=join(out,'user-data');
mkdirSync(dataDir,{recursive:true});
writeFileSync(join(dataDir,'settings.json'),JSON.stringify({threads:1,batchSize:2,autoCheck:false,onlineArtwork:false}));
const env={...process.env,SIMLABS_DATA_DIR:dataDir};
delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000});
const page=await app.firstWindow(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const call=(action,payload)=>page.evaluate(([action,payload])=>window.simlabs.invoke(action,payload),[action,payload]);
try{
 await page.getByRole('button',{name:'Try an example',exact:true}).waitFor();
 const profile=await call('example');
 const request={type:'topgear',profile,name:'Timing check',options:{iterations:350,targetError:0,threads:1,fightLength:45},
   selectionSemantics:'reference',strategy:{screen:true,screenIterations:60,finalists:4},
   consumableChoices:{food:['arcano_cutlets','harandar_celebration'],potion:['lights_potential_2','liquid_luster_2']}};
 const {count}=await call('preview',request);
 assert.equal(count,4);
 const initial=await call('estimate',{request,count});
 assert.ok(initial.lowSeconds>0&&initial.highSeconds>=initial.lowSeconds);
 const created=await call('run',{...request,runtimeEstimate:initial});
 await page.getByRole('button',{name:'Simulation History',exact:true}).click();
 await page.getByRole('button',{name:request.name,exact:true}).click();
 const panel=page.locator('.run-live');
 await panel.getByRole('progressbar').waitFor();
 const seen=new Map(),deadline=Date.now()+120000;
 let job,captured=false;
 while(Date.now()<deadline){
   job=await call('job',{id:created.id});
   if(['completed','failed','cancelled'].includes(job.status))break;
   const p=job.progress;
   if(p?.batches){
     assert.ok(p.percent>=(seen.get(p.phase)??0),'Progress moved backwards in '+p.phase);
     seen.set(p.phase,p.percent);
     if(!captured&&p.phase.includes('Final precision')&&job.remainingEstimate&&await panel.getByText('Pass remaining').isVisible()){
       await panel.screenshot({path:join(out,'progress.png')});
       captured=true;
     }
   }
   await page.waitForTimeout(110);
 }
 assert.equal(job.status,'completed',job.error);
 assert.equal(job.batches.length,4);
 const outputs=job.batches.map(batch=>readFileSync(join(batch.directory,'output.log')));
 assert.ok(outputs.every(bytes=>bytes.length>0));
 assert.ok(Buffer.concat(outputs).equals(readFileSync(job.artifacts.log)));
 assert.equal(readdirSync(join(dataDir,'runtime-samples')).length,1);
 assert.equal(job.screening.retained,4);
 assert.ok(captured);
 assert.equal(seen.size,2);
 await panel.waitFor({state:'hidden'});
 const next=await call('estimate',{request,count});
 assert.equal(next.source,'Recent simulation on this computer');
 assert.deepEqual(errors,[]);
 writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,logsMatched:true,temporaryReportsRemoved:true,batches:job.batches.length,
   monotonicPasses:seen.size,initial:[initial.lowSeconds,initial.highSeconds],actualSeconds:job.duration,
   next:[next.lowSeconds,next.highSeconds],errors},null,2));
 console.log(out);
}catch(error){
 console.error(out,errors);
 await page.screenshot({path:join(out,'failure.png')}).catch(()=>{});
 throw error;
}finally{await app.close();}
