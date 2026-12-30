import {_electron as electron} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,readFileSync,readdirSync,cpSync} from 'node:fs';
import {resolve,join} from 'node:path';

// Reuse measurements from the real native large-run acceptance test. No DPS is
// invented for the renderer stress/interaction check.
const fixture=readdirSync(resolve('.test-output')).filter(n=>n.startsWith('native-disk-rankings-')).sort().reverse().map(n=>join(resolve('.test-output'),n)).find(dir=>readdirSync(join(dir,'jobs')).some(id=>JSON.parse(readFileSync(join(dir,'jobs',id,'job.json'))).status==='completed'));
assert.ok(fixture,'Run tests/ranking-store.test.mjs first.');
const fixtureId=readdirSync(join(fixture,'jobs')).find(id=>JSON.parse(readFileSync(join(fixture,'jobs',id,'job.json'))).status==='completed'),saved=JSON.parse(readFileSync(join(fixture,'jobs',fixtureId,'job.json')));
const out=resolve('.test-output/ranking-pages-ui-'+Date.now()),dataDir=join(out,'user-data'),jobDir=join(dataDir,'jobs',saved.id);mkdirSync(jobDir,{recursive:true});cpSync(join(fixture,'jobs',saved.id),jobDir,{recursive:true});saved.name='Native large-run paging';writeFileSync(join(jobDir,'job.json'),JSON.stringify(saved));
const env={...process.env,SIMLABS_DATA_DIR:dataDir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000}),page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.locator('.sidebar nav button').filter({has:page.getByText('Simulation History',{exact:true})}).click();await page.getByText(saved.name,{exact:true}).click();
 const rankings=page.locator('.report-ranking-panel');await rankings.locator('.ranking-pagination').getByText('1–25 of 1,001 setups',{exact:true}).waitFor({timeout:30000});assert.equal(await rankings.locator('tr[data-setup]').count(),25);
 const firstName=await rankings.locator('tr[data-setup]').first().getAttribute('data-setup');await rankings.getByRole('button',{name:'Next 25',exact:true}).click();await rankings.locator('.ranking-pagination').getByText('26–50 of 1,001 setups',{exact:true}).waitFor();assert.notEqual(await rankings.locator('tr[data-setup]').first().getAttribute('data-setup'),firstName);assert.equal(await rankings.locator('tr[data-setup]').count(),25);
 await rankings.getByRole('button',{name:'View gear for rank 26',exact:true}).click();await page.locator('.report-equipment-heading').getByText('Selected setup',{exact:true}).waitFor();assert.ok(await page.locator('.report-equipment .item-icon').count()>10);
 const last=(await page.evaluate(id=>window.simlabs.invoke('rankingPage',{id,offset:1000,limit:25}),saved.id)).rows[0];
 await rankings.getByRole('textbox',{name:'Search rankings',exact:true}).fill(last.label);await rankings.locator('.ranking-pagination').getByText('1–1 of 1 setups',{exact:true}).waitFor();assert.equal(await rankings.locator('tr[data-setup]').count(),1);
 await rankings.getByRole('button',{name:'View gear for rank 1',exact:true}).click();await page.locator('.report-equipment-heading').getByText('Selected setup',{exact:true}).waitFor();
 await rankings.getByRole('textbox',{name:'Search rankings',exact:true}).fill('No such setup exists');await rankings.getByText('No matching setups.',{exact:true}).waitFor();await rankings.getByRole('textbox',{name:'Search rankings',exact:true}).fill('');await rankings.locator('.ranking-pagination').getByText('1–25 of 1,001 setups',{exact:true}).waitFor();
 await page.screenshot({path:join(out,'large-report-paged.png'),fullPage:true});assert.equal(errors.length,0,errors.join('\n'));writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,nativeMeasurements:saved.result.comparisonCount,boundedRows:25,pageNavigation:true,searchBeyondPreview:true,inspectBeyondPreview:true,errors},null,2));console.log(out);
}catch(error){await page.screenshot({path:join(out,'failure.png'),fullPage:true}).catch(()=>{});throw error;}finally{await app.close();}
