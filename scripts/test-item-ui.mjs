import{_electron as electron}from'playwright';
import{mkdirSync,writeFileSync}from'node:fs';
import{resolve,join}from'node:path';
import assert from'node:assert/strict';
const output=resolve('.test-output/item-ui-'+Date.now());mkdirSync(output,{recursive:true});
const env={...process.env,SIMLABS_DATA_DIR:join(output,'user-data')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000});
const page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
  await page.getByRole('button',{name:'Dismiss welcome banner'}).click();await page.reload();
  await page.getByText('What would you like to discover?',{exact:true}).waitFor();assert.equal(await page.locator('.hero').count(),0);
  await page.getByRole('button',{name:'Nerd mode',exact:true}).click();await page.reload();
  await page.getByRole('button',{name:'Nerd mode',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Nerd mode',exact:true}).getAttribute('aria-pressed'),'true');
  const nav=label=>page.locator('.sidebar nav button').filter({has:page.getByText(label,{exact:true})}).click();
  await nav('Quick Sim');await page.getByRole('button',{name:'Import character',exact:true}).click();
  await page.getByRole('button',{name:'Load example fixture',exact:true}).click();await page.getByRole('button',{name:'Use this character',exact:true}).click();await nav('Top Gear');
  const finger=page.locator('.gear-slot').filter({has:page.locator('.gear-slot-heading').getByText('Finger 1',{exact:true})});
  await finger.locator('.item-icon img').first().waitFor();await finger.locator('.item-hover-anchor').first().hover();
  await page.getByRole('tooltip').getByText(/Base item stats resolved by SimulationCraft/).waitFor({timeout:15000});
  await page.screenshot({path:join(output,'item-hover.png')});
  await finger.getByRole('button',{name:/^Modify /}).first().click();
  const dialog=page.getByRole('dialog',{name:'Modify item'});await dialog.getByLabel('Modified item level',{exact:true}).fill('330');await dialog.getByLabel('Permanent enchant',{exact:true}).selectOption('7967');await dialog.getByLabel('Socket 1 gem',{exact:true}).selectOption('240858');
  await page.screenshot({path:join(output,'gem-enchant-editor.png')});
  await dialog.getByRole('button',{name:'Add modified alternative',exact:true}).click();await dialog.waitFor({state:'hidden'});
  assert.equal(await finger.locator('.gear-item-wrap').count(),3); // both equipped rings plus the modified copy
  await page.locator('summary').filter({hasText:'Show More Options'}).click();
  await page.locator('#quick-consumables input[value="flask_of_the_shattered_sun_2"]').check();
  await page.locator('#quick-consumables input[value="silvermoon_parade"]').check();
  await page.locator('#quick-consumables [data-kind="potion"]').getByRole('button',{name:'None',exact:true}).click();
  // The head editor exposes real compatible tier IDs, rather than a fabricated tier flag.
  const head=page.locator('.gear-slot').filter({has:page.locator('.gear-slot-heading').getByText('Head',{exact:true})});await head.getByRole('button',{name:/^Modify /}).click();assert.ok(await page.getByRole('combobox',{name:'Tier item',exact:true}).locator('option').count()>1);await page.screenshot({path:join(output,'tier-editor.png')});await page.getByRole('button',{name:'Close item editor'}).click();
  await page.screenshot({path:join(output,'topgear-nerd.png'),fullPage:true});
  await page.getByRole('button',{name:'Run Simulation'}).click();await page.locator('.report-metrics .primary-metric > strong').filter({hasText:'DPS'}).waitFor({timeout:60000});
  const state=await page.evaluate(()=>window.simlabs.invoke('bootstrap')),job=await page.evaluate(id=>window.simlabs.invoke('job',{id}),state.jobs[0].id);
  assert.equal(job.status,'completed',job.error);assert.equal(job.result.comparisons.length,1);assert.ok(job.result.comparisons.every(r=>r.dps>0));assert.equal(job.request.options.consumables.flask,'flask_of_the_shattered_sun_2');
  await page.getByRole('button',{name:'Casual',exact:true}).click();await page.screenshot({path:join(output,'casual-results.png'),fullPage:true});
  await page.reload();await page.getByRole('button',{name:'Casual',exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Casual',exact:true}).getAttribute('aria-pressed'),'true');assert.equal(await page.locator('.hero').count(),0);
  assert.equal(errors.length,0,errors.join('\n'));writeFileSync(join(output,'result.json'),JSON.stringify({passed:true,comparisons:job.result.comparisons.map(r=>({name:r.label,dps:r.dps})),icons:true,exactHoverStats:true,modifiedGemsAndEnchant:true,tierPicker:true,consumablePicker:true,persistentBannerDismissal:true,persistentMode:true,errors},null,2));console.log(JSON.stringify({passed:true,output},null,2));
}catch(e){await page.screenshot({path:join(output,'failure.png'),fullPage:true}).catch(()=>{});console.error('Renderer errors:',errors);console.error(await page.locator('body').innerText());throw e;}finally{await app.close();}
