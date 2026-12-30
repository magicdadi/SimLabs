import { _electron as electron } from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
const out=resolve('.test-output/history-ui-'+Date.now()),dataDir=join(out,'user-data');
const profile=readFileSync('resources/examples/warrior.simc','utf8');
for(const [i,name] of ['Keep this run','Large fixture','Small fixture'].entries()){
 const dir=join(dataDir,'jobs','sample-'+i);
 mkdirSync(join(dir,'final-0001'),{recursive:true});
 writeFileSync(join(dir,'final-0001','output.log'),Buffer.alloc([1000,80000,5000][i]));
 const request={name,type:'topgear',profile,options:{threads:1,iterations:20,targetError:0,fightLength:15},
   selectionSemantics:'reference',consumableChoices:{food:['felkissed_filet','arcano_cutlets']}};
 writeFileSync(join(dir,'job.json'),JSON.stringify({id:'sample-'+i,type:'topgear',name,request,character:{name:'Example',spec:'fury'},status:i?'cancelled':'failed',createdAt:Date.now()-i*600000,duration:i+20,engine:{},batches:[]}));
}
const env={...process.env,SIMLABS_DATA_DIR:dataDir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000});
const page=await app.firstWindow(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const history=()=>page.locator('.sidebar nav button').filter({has:page.getByText('Simulation History',{exact:true})}).click();
try{
 await history();
 assert.deepEqual(await page.evaluate(async()=> (await window.simlabs.invoke('bootstrap')).jobs.map(j=>j.id).sort()),['sample-0','sample-1','sample-2']);
 await page.getByText(/KiB in report folders/).waitFor();
 await page.getByLabel('Sort history').selectOption('size');
 assert.equal(await page.locator('.history-table .table-link').first().innerText(),'Large fixture');
 await page.getByLabel('Filter history by status').selectOption('cancelled');
 await page.getByLabel('Select all finished runs shown').check();
 await page.getByRole('button',{name:'Delete selected'}).click();
 const dialog=page.getByRole('dialog');
 assert.doesNotMatch(await dialog.innerText(),/Keep this run/);
 await dialog.getByRole('button',{name:'Cancel'}).click();
 assert.ok(existsSync(join(dataDir,'jobs/sample-1')));
 await page.screenshot({path:join(out,'history.png')});
 await page.getByRole('button',{name:'Delete selected'}).click();
 await dialog.getByRole('button',{name:'Delete',exact:true}).click();
 await page.getByText('No matching simulations.',{exact:false}).waitFor();
 assert.ok(!existsSync(join(dataDir,'jobs/sample-1'))&&!existsSync(join(dataDir,'jobs/sample-2')));
 assert.ok(existsSync(join(dataDir,'jobs/sample-0')));
 await page.getByLabel('Filter history by status').selectOption('');
 await page.getByTitle('Rerun with Fast shortlist').click();
 await dialog.getByRole('button',{name:'Run shortlist'}).click();
 await page.locator('.screening-report').waitFor({timeout:60000});
 const saved=await page.evaluate(()=>window.simlabs.invoke('bootstrap'));
 assert.equal(saved.jobs.length,2);
 const newJob=await page.evaluate(id=>window.simlabs.invoke('job',{id}),saved.jobs.find(j=>j.id!=='sample-0').id);
 assert.equal(newJob.status,'completed');
 assert.equal(newJob.request.strategy.shortlist,true);
 assert.equal(newJob.request.options.iterations,20);
 assert.equal(JSON.parse(readFileSync(join(dataDir,'jobs/sample-0/job.json'))).request.strategy,undefined);
 assert.deepEqual(errors,[]);
 console.log('History workflow passed',out);
} catch(e){console.log(errors);await page.screenshot({path:join(out,'failure.png')});throw e}finally{await app.close()}
