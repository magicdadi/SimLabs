import{_electron as electron}from'playwright';
import assert from'node:assert/strict';
import{mkdirSync,writeFileSync}from'node:fs';
import{join,resolve}from'node:path';
const out=resolve('.test-output/folio-ui-'+Date.now());mkdirSync(out,{recursive:true});
const env={...process.env,SIMLABS_DATA_DIR:join(out,'user-data')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000}),page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
const nav=name=>page.locator('.sidebar nav button').filter({has:page.getByText(name,{exact:true})}).click();
async function run(type){await page.getByRole('button',{name:'Run Simulation'}).click();await page.locator('.report-metrics .primary-metric > strong').filter({hasText:'DPS'}).waitFor({timeout:60000});const state=await page.evaluate(()=>window.simlabs.invoke('bootstrap'));const job=await page.evaluate(id=>window.simlabs.invoke('job',{id}),state.jobs[0].id);assert.equal(job.status,'completed',job.error);assert.equal(job.type,type);assert.equal(job.request.options.ptr,true);assert.ok(job.result.dps>0);const input=await page.evaluate(id=>window.simlabs.invoke('artifact',{id,kind:'input'}),job.id);assert.ok(input.includes('rune_of_overload:1'));return{job,input};}
try{
 await page.getByRole('button',{name:'Try an example',exact:true}).click();await page.getByRole('button',{name:'Nerd mode',exact:true}).click();await nav('Quick Sim');
 await page.locator('.fight-panel>.form-grid>.field').filter({hasText:'Fight length'}).locator('input').fill('20');await page.locator('.fight-panel>details').first().locator('summary').click();await page.getByRole('spinbutton',{name:/Iteration limit/}).fill('10');await page.getByRole('spinbutton',{name:/Target error/}).fill('0');await page.getByRole('checkbox',{name:/Use PTR data/}).check();
 const quick=await run('quick');await nav('Top Gear');
 for(const name of ['Residual Energy','Echoes'])await page.locator('#enhancement-folio label').filter({hasText:name}).locator('input').check();
 const top=await run('topgear');assert.ok(top.job.result.comparisons.length>=2);for(const name of ['residual_energy','echoes'])assert.ok(top.input.includes('rune_of_'+name));assert.equal(errors.length,0,errors.join('\n'));
 writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,ptrQuickSim:true,ptrTopGear:true,topgearComparisons:top.job.result.comparisons.length,stableRuneNames:true,errors},null,2));console.log(out);
}catch(e){await page.screenshot({path:join(out,'failure.png'),fullPage:true}).catch(()=>{});throw e;}finally{await app.close();}
