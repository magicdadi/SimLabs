import{_electron as electron}from'playwright';import{mkdirSync,writeFileSync}from'node:fs';import{join,resolve}from'node:path';import assert from'node:assert/strict';
const out=resolve('.test-output/workshop-ui-'+Date.now());mkdirSync(out,{recursive:true});const env={...process.env,SIMLABS_DATA_DIR:join(out,'user-data')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000});const page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
const nav=name=>page.locator('.sidebar nav button').filter({has:page.getByText(name,{exact:true})}).click();
async function result(type){
  const deadline=Date.now()+60000;
  let job;
  while(Date.now()<deadline){
    job=await page.evaluate(async type=>{
      const state=await window.simlabs.invoke('bootstrap');
      const current=state.jobs.find(row=>row.type===type);
      return current?window.simlabs.invoke('job',{id:current.id}):null;
    },type);
    if(job&&['completed','failed','cancelled'].includes(job.status))break;
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  assert.equal(job?.status,'completed',job?.error);
  assert.equal(job.type,type);
  await page.locator('.report-metrics .primary-metric > strong').filter({hasText:'DPS'}).waitFor({timeout:60000});
  return job;
}
try{
 await page.getByRole('button',{name:'Try an example',exact:true}).click();await page.getByRole('button',{name:'Nerd mode',exact:true}).click();
 await page.locator('.fight-panel>.form-grid>.field').filter({hasText:'Fight length'}).locator('input').fill('30');await page.locator('.fight-panel>details').first().locator('summary').click();await page.getByRole('spinbutton',{name:/Iteration limit/}).fill('60');await page.getByRole('spinbutton',{name:/Target error/}).fill('0');await page.locator('summary').filter({hasText:'Show More Options'}).click();await page.locator('#quick-consumables input[value="arcano_cutlets"]').check();
 const fixture=await page.evaluate(()=>window.simlabs.invoke('example'));const tracked=fixture.replace(/^head=.*$/m,'head=,id=271456,bonus_id=12849,ilevel=318').replace(/^chest=.*$/m,'chest=,id=271459,bonus_id=12849,ilevel=318')+'\n# catalyst_currencies=3269:5/3465:8\n';
 await page.getByRole('button',{name:'Edit import',exact:true}).click();await page.locator('.profile-input').fill(tracked);await page.getByRole('button',{name:'Use this character',exact:true}).click();await nav('Top Gear');
 const catalystPanel=page.locator('.catalyst-panel');
 await catalystPanel.getByText('8 charges in your export.',{exact:true}).waitFor();
 await catalystPanel.getByRole('img',{name:'Venomblight Manaflux',exact:true}).locator('img').waitFor();
 const eightCharges=catalystPanel.getByRole('button',{name:'8 Catalyst charges',exact:true});
 await catalystPanel.locator('button[aria-pressed="true"]').filter({hasText:/^8$/}).waitFor();
 await catalystPanel.getByRole('button',{name:'0 Catalyst charges',exact:true}).click();
 assert.equal(await eightCharges.getAttribute('aria-pressed'),'false');
 await catalystPanel.getByRole('button',{name:'Use imported charges',exact:true}).click();
 assert.equal(await eightCharges.getAttribute('aria-pressed'),'true');
 const crafted=page.getByRole('button',{name:'Crafted Only',exact:true});
 await crafted.click();
 const slotFilter=page.getByLabel('Equipment slot filter');
 await slotFilter.selectOption('Wrist');
 const results=page.locator('.item-search-result');
 await page.getByTestId('add-search-item-237834').waitFor();
 await page.locator('.item-search-paging').waitFor();
 assert.ok((await results.allTextContents()).every(line=>line.includes('Wrist')&&line.includes('Crafted')));
 await page.mouse.move(0,0);await page.getByRole('tooltip').waitFor({state:'hidden'});
 await page.locator('.item-search').screenshot({path:join(out,'crafted-by-slot.png')});
 await slotFilter.selectOption('Head');
 await page.getByTestId('add-search-item-237834').waitFor({state:'detached'});
 await results.first().waitFor();
 assert.ok((await results.allTextContents()).every(line=>line.includes('Head')));
 await page.getByRole('button',{name:'Clear search',exact:true}).click();
 assert.equal(await slotFilter.inputValue(),'All slots');
 await page.getByRole('textbox',{name:'Search items',exact:true}).fill('Spellbreaker');await page.getByRole('combobox',{name:'Crafted item stats',exact:true}).selectOption('32/40');await page.getByTestId('add-search-item-237834').click();
 const wrist=page.locator('.gear-slot').filter({has:page.locator('.gear-slot-heading').getByText('Wrist',{exact:true})});await wrist.locator('.gear-item-wrap').nth(1).waitFor();await wrist.locator('.gear-item-wrap').nth(1).locator('.item-hover-anchor').hover();await page.getByRole('tooltip').getByText('Crafted stats: Critical Strike / Versatility',{exact:true}).waitFor();await page.screenshot({path:join(out,'crafted-stats-hover.png')});await wrist.getByRole('button',{name:/^Modify /}).last().click();const dialog=page.getByRole('dialog',{name:'Modify item',exact:true});await dialog.getByRole('combobox',{name:'Modified crafted stat 1',exact:true}).selectOption('49');await dialog.getByRole('combobox',{name:'Modified crafted stat 2',exact:true}).selectOption('36');await dialog.getByRole('button',{name:'Add modified alternative',exact:true}).click();await dialog.waitFor({state:'hidden'});
 const materials=page.locator('summary').filter({hasText:'Crafting materials and budgets'});
 await materials.click();
 const sparks=page.getByLabel('Available Spark of Tides'),stones=page.getByLabel('Available Ascendant Venomstone');
 await sparks.fill('4');await stones.fill('3');
 const currencyPanel=page.locator('.currency-panel');await currencyPanel.getByRole('checkbox',{name:'Show All',exact:true}).check();await currencyPanel.locator('.art-icon img').last().waitFor();assert.equal(await currencyPanel.locator('.art-icon img').count(),5);await page.getByRole('button',{name:'Add 10 Myth Mistcrest',exact:true}).click();assert.equal(await page.getByRole('spinbutton',{name:'Myth crest budget',exact:true}).inputValue(),'10');await page.getByRole('button',{name:'Add 100 Myth Mistcrest',exact:true}).click();assert.equal(await page.getByRole('spinbutton',{name:'Myth crest budget',exact:true}).inputValue(),'110');await currencyPanel.getByText('90 more needed',{exact:true}).first().waitFor();
 await currencyPanel.screenshot({path:join(out,'crest-coverage.png')});
 await page.getByRole('button',{name:'Max Myth Mistcrest',exact:true}).click();assert.equal(await page.getByRole('spinbutton',{name:'Myth crest budget',exact:true}).inputValue(),'200');await currencyPanel.getByText('Covered',{exact:true}).first().waitFor();await currencyPanel.getByRole('button',{name:'Clear',exact:true}).click();await currencyPanel.getByRole('button',{name:'Max All',exact:true}).click();assert.equal(await page.getByRole('spinbutton',{name:'Myth crest budget',exact:true}).inputValue(),'200');await page.getByRole('button',{name:'5 Catalyst charges',exact:true}).click();assert.equal(await page.getByRole('button',{name:'5 Catalyst charges',exact:true}).getAttribute('aria-pressed'),'true');await page.getByRole('button',{name:'0 Catalyst charges',exact:true}).click();await page.locator('.set-piece-icons img').first().waitFor();
 await page.getByRole('spinbutton',{name:'Myth crest budget',exact:true}).fill('20');await page.getByRole('checkbox',{name:'Compare crest upgrades',exact:true}).check();await page.locator('.configuration-summary').getByText(/9 setups/).waitFor({timeout:20000});await page.locator('.configuration-summary').getByText(/Estimated /).waitFor({timeout:20000});
 const maxColors=page.getByRole('checkbox',{name:'Only max gem colors',exact:true});assert.equal(await maxColors.isDisabled(),false);await maxColors.click();await page.getByRole('alert').filter({hasText:'No meta gem selected.'}).waitFor();assert.equal(await maxColors.isChecked(),false);await page.getByRole('checkbox',{name:'Compare gem Powerful Eversong Diamond 240967',exact:true}).check();await maxColors.check();await page.getByRole('checkbox',{name:'Always use selected diamond',exact:true}).check();await page.locator('#enhancement-gems').getByText(/16 Haste & 7 Crit/).first().waitFor();await page.locator('#enhancement-gems').screenshot({path:join(out,'gem-picker.png')});await page.getByRole('checkbox',{name:'Compare gem Powerful Eversong Diamond 240967',exact:true}).uncheck();await page.locator('.configuration-summary').getByText(/9 setups/).waitFor();
 await page.locator('.item-search').screenshot({path:join(out,'crafted-gear.png')});await page.locator('.reference-currency-layout').evaluate(node=>node.scrollIntoView({block:'center'}));await page.locator('.reference-currency-layout').screenshot({path:join(out,'crest-budgets.png')});
 await page.getByRole('button',{name:'Run Simulation'}).click();const top=await result('topgear');assert.equal(top.result.comparisons.length,8);assert.ok(top.result.comparisons.every(r=>!r.upgradeCosts?.[3446]||r.upgradeCosts[3446]<=20));assert.ok(top.result.comparisons.some(r=>r.overrides.includes('crafted_stats=49/36')));assert.ok(!/[âÂ]/.test(await page.locator('.report-metrics').innerText()));assert.match(await page.locator('.range-value').innerText(),/to/);
 await page.getByRole('tab',{name:'Gear rankings',exact:true}).click();await page.locator('.ranking-table tbody>tr').first().click();await page.locator('.result-gear-list .item-hover-anchor').first().hover();await page.getByRole('tooltip').waitFor();await page.screenshot({path:join(out,'clear-results-tooltip.png')});
 await page.getByRole('tab',{name:'Action sequence',exact:true}).click();await page.locator('.spell-icon img').first().waitFor();await page.screenshot({path:join(out,'action-icons.png')});
 await nav('Top Gear');const foods=page.locator('#topgear-consumables .choice-card').filter({has:page.getByRole('heading',{name:'Food',exact:true})});assert.ok(await foods.getByRole('checkbox').count()<=8);assert.match(await foods.locator('.reference-choices label').first().innerText(),/Arcano Cutlets/);
 const responsive=await page.evaluate(async request=>{const pending=window.simlabs.invoke('preview',request);const started=performance.now();await window.simlabs.invoke('bootstrap');const elapsed=performance.now()-started;await pending;return elapsed;},{type:'topgear',profile:tracked,enhancementPolicy:{replaceExisting:true},gemChoices:{finger1:[240890,240898,240904,240914],finger2:[240890,240898,240904,240914]}});assert.ok(responsive<1000,`Main-thread preflight stalled ${responsive}ms`);
 await nav('Stat Optimizer');await page.getByRole('spinbutton',{name:'Total secondary rating',exact:true}).fill('300');await page.getByRole('spinbutton',{name:'Stat grid step',exact:true}).fill('100');await page.locator('.configuration-summary').getByText(/21 setups/).waitFor();await page.getByRole('button',{name:'Run Simulation'}).click();const optimizer=await result('optimize');assert.equal(optimizer.result.comparisons.length,20);await page.getByRole('heading',{name:'Best measured stat distribution',exact:true}).waitFor();const shown=await page.locator('.primary-metric strong').innerText();const expected=await page.evaluate(dps=>dps.toLocaleString(undefined,{maximumFractionDigits:2})+'DPS',optimizer.result.comparisons[0].dps);assert.equal(shown,expected); await page.screenshot({path:join(out,'stat-distribution.png')});
 await nav('Advanced');await page.getByRole('button',{name:'Load character',exact:true}).click();await page.locator('.cm-content').fill(tracked+'\nactions=auto_attack\nactions+=/bloodthirst\n');await page.locator('.apl-icon img').first().waitFor();await page.screenshot({path:join(out,'apl-editor-icons.png')});
 assert.equal(errors.length,0,errors.join('\n'));writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,topGearComparisons:top.result.comparisons.length,statDistributions:optimizer.result.comparisons.length,mainThreadResponseMs:responsive,craftedCreationAndRecraft:true,importedCatalystCharges:8,crestBudget:true,crestCoverage:true,preservesCraftMaterials:true,craftedSlotBrowse:true,gemRules:true,resultHovers:true,aplIcons:true,foodHistoryOrdering:true,errors},null,2));console.log(out);
}catch(e){await page.screenshot({path:join(out,'failure.png'),fullPage:true}).catch(()=>{});console.error(errors);console.error((await page.locator('body').innerText()).slice(-18000));throw e;}finally{await app.close();}
