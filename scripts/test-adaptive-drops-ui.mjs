import{_electron as electron}from'playwright';import assert from'node:assert/strict';import{mkdirSync,writeFileSync}from'node:fs';import{join,resolve}from'node:path';
const out=resolve('.test-output/drop-layout-'+Date.now());mkdirSync(out,{recursive:true});const env={...process.env,SIMLABS_DATA_DIR:join(out,'user-data')};delete env.ELECTRON_RUN_AS_NODE;const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000}),page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.getByRole('button',{name:'Try an example',exact:true}).click();await page.getByRole('button',{name:'Nerd mode',exact:true}).click();await page.locator('.fight-panel>.form-grid>.field').filter({hasText:'Fight length'}).locator('input').fill('20');await page.locator('.fight-panel>details').first().locator('summary').click();await page.getByRole('spinbutton',{name:/Iteration limit/}).fill('1000');await page.getByRole('spinbutton',{name:/Target error/}).fill('0');await page.locator('.sidebar nav button').filter({has:page.getByText('Droptimizer',{exact:true})}).click();
 await page.getByText('Custom item list',{exact:true}).first().click();
 await page.getByLabel('Custom dropped item list').fill(Array.from({length:40},(_,i)=>'head=,id=271456,ilevel='+(175+4*i)).join('\n'));
 await page.locator('.sidebar nav button').filter({has:page.getByText('Settings',{exact:true})}).click();
 await page.getByText('Adaptive Droptimizer',{exact:true}).click();
 await page.locator('.sidebar nav button').filter({has:page.getByText('Droptimizer',{exact:true})}).click();
 await page.getByText('Custom item list',{exact:true}).first().click();
 await page.getByRole('button',{name:'Run Simulation'}).click();
 await page.locator('.screening-report').filter({hasText:'Adaptive Droptimizer'}).waitFor({timeout:90000});
 await page.getByRole('tab',{name:'Gear rankings',exact:true}).click();
 await page.locator('.ranking-table .cell-note').filter({hasText:/Final · .* fights/}).first().waitFor();
 await page.locator('.ranking-table .cell-note').filter({hasText:/Preliminary|Retest/}).first().waitFor();
 await page.screenshot({path:join(out,'adaptive.png')});
 assert.deepEqual(errors,[]);
 console.log('Passed',out);
}catch(e){console.log(out,errors,(await page.locator('body').innerText()).slice(-470));await page.screenshot({path:join(out,'failure.png')});throw e}finally{await app.close()}
