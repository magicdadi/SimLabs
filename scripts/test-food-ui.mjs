import{_electron as electron}from'playwright';import assert from'node:assert/strict';import{mkdirSync,writeFileSync}from'node:fs';import{join,resolve}from'node:path';
const out=resolve('.test-output/food-ui-'+Date.now());mkdirSync(out,{recursive:true});const env={...process.env,SIMLABS_DATA_DIR:join(out,'user-data')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000}),page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
const nav=name=>page.locator('.sidebar nav button').filter({has:page.getByText(name,{exact:true})}).click();
async function run(type){await page.getByRole('button',{name:'Run Simulation'}).click();await page.locator('.report-metrics .primary-metric > strong').filter({hasText:'DPS'}).waitFor({timeout:60000});const state=await page.evaluate(()=>window.simlabs.invoke('bootstrap')),job=await page.evaluate(id=>window.simlabs.invoke('job',{id}),state.jobs[0].id);assert.equal(job.status,'completed',job.error);assert.equal(job.type,type);assert.ok(job.result.dps>0);const input=await page.evaluate(id=>window.simlabs.invoke('artifact',{id,kind:'input'}),job.id);assert.ok(input.includes('food=felkissed_filet'));assert.ok(!input.includes('food=fel_kissed_filet'));return{job,input};}
try{
 const rows=async selector=>page.locator(selector+' .consumable-kind').evaluateAll(cards=>cards.map(card=>({
   kind:card.dataset.kind, tokens:[...card.querySelectorAll('.reference-choices input')].map(input=>input.value),
   icons:card.querySelectorAll('.reference-choices .item-icon').length
 })));
 await page.getByRole('button',{name:'Try an example',exact:true}).click();await page.getByRole('button',{name:'Nerd mode',exact:true}).click();await nav('Quick Sim');await page.locator('summary').filter({hasText:'Show More Options'}).click();
 // Character parsing is asynchronous. Wait for the example's class filter.
 await page.locator('#quick-consumables [data-kind=temporary_enchant] input').first().waitFor();
 await page.locator('#quick-consumables input[value="main_hand:laced_zoomshots_2"]').waitFor({state:'detached',timeout:5000});
 const quickRows=await rows('#quick-consumables');
 assert.equal(quickRows.length,5);
 const quickPicker=page.locator('#quick-consumables');
 const amani=quickPicker.getByRole('radio',{name:'Use Amani Cornucopia',exact:true});
 await amani.check();
 assert.ok(await amani.isChecked());
 const quickSearch=quickPicker.getByLabel('Search consumables');
 await quickSearch.fill('Feast of Knowledge');
 assert.ok(await quickPicker.getByRole('radio',{name:'Use Feast of Knowledge',exact:true}).isVisible());
 await quickSearch.fill('275264');
 assert.ok(await amani.isChecked());
 await quickSearch.fill('');
 await quickPicker.locator('[data-kind=food]').getByRole('button',{name:'Default',exact:true}).click();
 assert.ok(quickRows.every(card=>card.tokens.length>0&&card.icons>0));
 const flasks=page.locator('#quick-consumables [data-kind=flask] input[type=radio]');
 await flasks.first().check();await flasks.nth(1).check();
 assert.deepEqual(await flasks.evaluateAll(inputs=>inputs.filter(input=>input.checked).map(input=>input.value)),[quickRows.find(card=>card.kind==='flask').tokens[1]]);
 await page.locator('#quick-consumables [data-kind=flask]').getByRole('button',{name:'Default',exact:true}).click();
 await nav('Top Gear');
 assert.deepEqual(await rows('#topgear-consumables'),quickRows);
 await nav('Quick Sim');
 await page.getByRole('checkbox',{name:'Show all consumables',exact:true}).check();const food=page.locator('#quick-consumables [data-kind=food]');assert.equal(await food.locator('input[value="fel_kissed_filet"]').count(),0);assert.equal(await food.locator('input[value="hearty_felkissed_filet"]').evaluate(e=>e.disabled),true);await page.getByRole('checkbox',{name:'Show all consumables',exact:true}).uncheck();await food.locator('input[value=felkissed_filet]').check();
 await page.locator('.fight-panel>.form-grid>.field').filter({hasText:'Fight length'}).locator('input').fill('20');await page.locator('.fight-panel>details').first().locator('summary').click();await page.getByRole('spinbutton',{name:/Iteration limit/}).fill('10');await page.getByRole('spinbutton',{name:/Target error/}).fill('0');await page.getByRole('checkbox',{name:/Use PTR data/}).check();await page.locator('#quick-consumables input[value="main_hand:oil_of_dawn_2"]').check();const quick=await run('quick');assert.match(quick.input,/temporary_enchant=main_hand:oil_of_dawn_2/);await nav('Top Gear');
 await page.getByRole('checkbox',{name:'Show all consumables',exact:true}).check();assert.equal(await page.getByRole('checkbox',{name:'Compare Hearty Fel-Kissed Filet',exact:true}).isDisabled(),true);await page.getByRole('checkbox',{name:'Show all consumables',exact:true}).uncheck();
 for(const name of ['Fel-Kissed Filet','Void-Kissed Fish Rolls'])await page.getByRole('checkbox',{name:'Compare '+name,exact:true}).check();await page.getByRole('checkbox',{name:'Compare Void-Touched Augment Rune',exact:true}).check();
 await page.getByRole('checkbox',{name:'Compare Thalassian Phoenix Oil (Both hands) rank 2',exact:true}).check();
 assert.equal(await page.locator('#topgear-consumables').getByText('Thalassian Phoenix Oil (Both hands)',{exact:false}).count()>0,true);
 const search=page.locator('#topgear-consumables').getByLabel('Search consumables',{exact:true});
 await page.getByRole('checkbox',{name:'Compare Amani Cornucopia',exact:true}).check();
 const foods=page.locator('#topgear-consumables .choice-card').filter({has:page.getByRole('heading',{name:'Food',exact:true})});
 await search.fill('Fel-Kissed Filet');
 await foods.getByRole('button',{name:'Clear shown'}).click();
 assert.equal(await foods.getByRole('button',{name:/Remove Void-Kissed Fish Rolls/}).count(),1);
 await foods.getByRole('button',{name:'Add shown'}).click();
 await search.fill('');
 await foods.getByRole('checkbox',{name:'Compare Fel-Kissed Filet',exact:true}).waitFor();
 assert.equal(await foods.getByRole('checkbox',{name:'Compare Fel-Kissed Filet',exact:true}).isChecked(),true);
 const top=await run('topgear');assert.match(top.input,/temporary_enchant=main_hand:thalassian_phoenix_oil_2\/off_hand:thalassian_phoenix_oil_2/);assert.ok(top.job.result.comparisons.length>=2);assert.ok(top.input.includes('food=voidkissed_fish_rolls'));assert.ok(top.input.includes('food=amani_cornucopia'));assert.equal(errors.length,0,errors.join('\n'));writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,quickFood:true,topgearFoods:true,unsupportedFoodDisabled:true,canonicalTokens:true,ptr:true,weaponEnhancement:true,augmentRune:true,comparisons:top.job.result.comparisons.length,errors},null,2));console.log(out);
}catch(e){await page.screenshot({path:join(out,'failure.png'),fullPage:true}).catch(()=>{});throw e;}finally{await app.close();}

