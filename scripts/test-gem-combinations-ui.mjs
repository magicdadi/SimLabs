import {_electron as electron} from 'playwright';import assert from 'node:assert/strict';import {mkdirSync,writeFileSync} from 'node:fs';import {resolve,join} from 'node:path';
const out=resolve('.test-output/gem-combinations-ui-'+Date.now());mkdirSync(out,{recursive:true});const env={...process.env,SIMLABS_DATA_DIR:join(out,'user-data')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000}),page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.getByRole('button',{name:'Try an example',exact:true}).click();await page.getByRole('button',{name:'Nerd mode',exact:true}).click();const original=await page.evaluate(()=>window.simlabs.invoke('example')),profile=original.replace(/,gem_id=[^,\r\n]+/g,'').replace(/,bonus_id=[^,\r\n]+/g,',ilevel=334').replace(/^neck=(.*)$/m,'neck=$1,gem_id=0/0').replace(/^finger1=(.*)$/m,'finger1=$1,gem_id=0').replace(/^finger2=(.*)$/m,'finger2=$1,gem_id=0');await page.getByRole('button',{name:'Edit import',exact:true}).click();await page.locator('.profile-input').fill(profile);await page.getByRole('button',{name:'Use this character',exact:true}).click();
 await page.locator('.fight-panel>.form-grid>.field').filter({hasText:'Fight length'}).locator('input').fill('20');await page.locator('.fight-panel>details').first().locator('summary').click();await page.getByRole('spinbutton',{name:/Iteration limit/}).fill('30');await page.getByRole('spinbutton',{name:/Target error/}).fill('0');
 await page.locator('.sidebar nav button').filter({has:page.getByText('Top Gear',{exact:true})}).click();await page.getByRole('checkbox',{name:'Replace Existing Gems/Enchants',exact:true}).check();for(const id of [240890,240898,240904,240967])await page.locator(`#enhancement-gems input[aria-label$=" ${id}"]`).check();await page.getByRole('checkbox',{name:'Always use selected diamond',exact:true}).check();await page.locator('.configuration-summary').getByText(/11 setups/).waitFor({timeout:30000});await page.locator('.configuration-summary').getByText(/Estimated /).waitFor({timeout:30000});await page.locator('.configuration-summary').screenshot({path:join(out,'reduced-count-and-estimate.png')});
 const sockets=page.locator('.socket-summary');
 assert.deepEqual(await sockets.locator('b').allTextContents(),['4','1','3']);
 const search=page.getByRole('searchbox',{name:'Search gem comparisons'});
 await search.fill('240890');
 const selected=page.getByRole('group',{name:'Selected gems'});
 assert.equal(await selected.getByRole('button').count(),4);
 await selected.getByRole('button',{name:/Remove Powerful Eversong Diamond/}).click();
 assert.equal(await page.getByRole('checkbox',{name:'Always use selected diamond'}).isChecked(),false);
 await search.fill('');
 await page.getByRole('checkbox',{name:'Compare gem Powerful Eversong Diamond 240967'}).check();
 await page.getByRole('checkbox',{name:'Always use selected diamond'}).check();
 await page.locator('.configuration-summary').getByText(/11 setups/).waitFor();
 await page.locator('#enhancement-gems').screenshot({path:join(out,'gem-selector.png')});
 await page.getByRole('button',{name:'Run Simulation'}).click();await page.locator('.report-metrics .primary-metric > strong').filter({hasText:'DPS'}).waitFor({timeout:60000});const state=await page.evaluate(()=>window.simlabs.invoke('bootstrap')),job=await page.evaluate(id=>window.simlabs.invoke('job',{id}),state.jobs[0].id);assert.equal(job.status,'completed',job.error);assert.equal(job.count,10);assert.equal(job.result.comparisons.length,10);assert.ok(job.result.comparisons.every(r=>r.dps>0));assert.equal(errors.length,0,errors.join('\n'));writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,displayedTotal:11,nativeAlternatives:10,fourSockets:true,oneRequiredMeta:true,uniqueColoredCombinations:true,estimateAvailable:true,errors},null,2));console.log(out);
}catch(e){await page.screenshot({path:join(out,'failure.png')}).catch(()=>{});console.error((await page.locator('body').innerText()).slice(-3500));throw e;}finally{await app.close();}
