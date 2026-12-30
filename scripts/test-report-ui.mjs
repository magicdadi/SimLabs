import {openArtwork} from '../src/main/art-pack.mjs';
import {_electron as electron} from 'playwright';import assert from 'node:assert/strict';import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';import {join,resolve} from 'node:path';
import {SimulationService} from '../src/core/service.mjs';import {itemVariant} from '../src/core/item-options.mjs';import {ArtworkService} from '../src/main/artwork.mjs';
const out=resolve('.test-output/report-ui-'+Date.now()),dataDir=join(out,'user-data'),resourcesDir=resolve('resources');mkdirSync(out,{recursive:true});
const manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json'))),catalog=JSON.parse(readFileSync(join(resourcesDir,'data/customization.json'))),profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8');
const service=new SimulationService({dataDir,resourcesDir,getEngine:()=>({...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)}),getSettings:()=>({threads:1,maxJobs:1,batchSize:1,timeoutMinutes:2})});
const character=service.parseProfile(profile),original=character.items.find(i=>i.slot==='finger1'&&i.section==='Equipped'),variant={sourceKey:original.key,changes:{ilevel:'450'}},modified=itemVariant(character,variant,service.metadata);
// Include intermediate upgrades so the native sample can exercise overlapping ranges.
const intermediate=['370','385','400','415'].map(ilevel=>({sourceKey:original.key,changes:{ilevel}}));
const extraKeys=intermediate.map(entry=>itemVariant(character,entry,service.metadata).key);
const created=await service.submit({type:'topgear',name:'Report equipment acceptance',profile,options:{iterations:60,targetError:0,fightLength:30,threads:1,seed:12345,consumables:{food:'harandar_celebration'}},selection:{finger1:[original.key,modified.key,...extraKeys]},itemVariants:[variant,...intermediate],selectionSemantics:'reference',consumableChoices:{food:['arcano_cutlets','harandar_celebration'],potion:['lights_potential_2','liquid_luster_2']}});
let job;for(let i=0;i<1500;i++){job=service.getJob(created.id);if(job.status==='failed')throw Error(job.error);if(job.status==='completed'&&job.duration!=null)break;await new Promise(r=>setTimeout(r,30));}assert.equal(job.status,'completed');assert.ok(job.result.comparisons[0].delta>0);await service.shutdown();
const pack=openArtwork(resourcesDir),jpg=pack.get(pack.names().next().value),artwork=new ArtworkService({dataDir,resourcesDir});const alias=[character.name.toLowerCase(),character.class,'',''].join('|');artwork.importPortrait({name:character.name,alias},jpg);
const env={...process.env,SIMLABS_DATA_DIR:dataDir};delete env.ELECTRON_RUN_AS_NODE;const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000}),page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.context().setOffline(true);await app.evaluate(()=>{process.getBuiltinModule('node:net').Socket.prototype.connect=function(){throw Error('Offline report acceptance');};});
 await page.getByRole('button',{name:'Nerd mode',exact:true}).click();await page.locator('.sidebar nav button').filter({has:page.getByText('Simulation History',{exact:true})}).click();await page.getByRole('button',{name:job.name,exact:true}).click();
 const pane=page.locator('.report-equipment');await pane.locator('.report-equipment-heading .character-portrait img').waitFor();assert.equal(await pane.locator('.wow-character-pane .character-portrait').count(),0);assert.equal(await pane.locator('.character-portrait img').getAttribute('src'),'data:image/jpeg;base64,'+jpg.toString('base64'));await pane.locator('.report-slot[data-changed="true"]').first().waitFor();assert.equal(await pane.locator('.report-slot[data-slot]').count(),16);assert.equal(await pane.locator('.report-slot[data-changed="true"]').count(),1);assert.equal(await pane.locator('[data-slot="finger1"]').getAttribute('data-changed'),'true');assert.match(await page.locator('.report-run-details').innerText(),new RegExp(job.duration.toLocaleString(undefined,{maximumFractionDigits:2}).replace('.','\\.')));
 const swaps=pane.locator('.gear-swap');
 assert.equal(await swaps.count(),1);
 const pair=swaps.locator('.item-hover-anchor');
 assert.equal(await pair.count(),2);
 for(const link of await pair.all()){
   await link.focus();
   await page.getByRole('tooltip').getByText(/Item Level/i).first().waitFor({timeout:8000});
   await page.keyboard.press('Escape');
 }
 await pane.getByRole('button',{name:'View rankings',exact:true}).click();
 await page.getByRole('tab',{name:'Overview',exact:true}).click();
 await swaps.waitFor();
 await page.locator('.ranking-table tbody tr[data-setup] [data-consumable="flask"]').first().waitFor();
 const reportWindow=await app.browserWindow(page);
 for(const width of [980,1280]){
   await reportWindow.evaluate((win,w)=>win.setSize(w,800),width);
   await page.waitForFunction(w=>Math.abs(window.innerWidth-w)<18,width);
   await swaps.scrollIntoViewIfNeeded();
   assert.ok(await swaps.evaluate(node=>node.scrollWidth<=node.clientWidth+1));
   await pane.locator('.gear-swaps').screenshot({path:join(out,'swaps-'+width+'.png')});
 }
 await reportWindow.evaluate(win=>win.setSize(1440,960));
 for(const kind of ['flask','food']){assert.ok((await pane.locator(`[data-consumable="${kind}"]`).innerText()).length>5);assert.ok(await page.locator(`.ranking-table tbody tr[data-setup] [data-consumable="${kind}"]`).count()>0);}
 await page.locator('.ranking-table .report-consumable[data-consumable=food][data-changed=true]').first().waitFor();await page.locator('.ranking-table .report-consumable[data-consumable=potion][data-changed=true]').first().waitFor();await page.locator('.ranking-table .result-gear-list .item-hover-anchor').first().waitFor();assert.equal(await page.locator('.ranking-table .result-gear-list.compact strong').count(),0);assert.equal(await page.locator('.ranking-table .report-consumables.compact strong').count(),0);const rankHeight=await page.locator('.ranking-table tbody tr[data-setup]').first().evaluate(el=>el.getBoundingClientRect().height);assert.ok(rankHeight<55,`Ranking row is too tall: ${rankHeight}`);await pane.locator('.report-equipment-heading').screenshot({path:join(out,'character-header.png')});await page.locator('.report-ranking-panel').screenshot({path:join(out,'compact-rankings.png')});await page.locator('.damage-layout .spell-icon img').first().waitFor();assert.equal(await page.locator('.damage-layout .spell-icon img').count(),await page.locator('.damage-layout .spell-icon').count());await page.screenshot({path:join(out,'report-landing.png'),fullPage:true});
 const close=job.result.comparisons.find(row=>row.delta>Math.hypot(row.error,row.baselineError)&&row.delta<=row.error+row.baselineError);
 assert.ok(close,'Expected a measured difference with overlapping individual ranges');
 const panel=page.locator('.report-ranking-panel');
 await panel.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-120));
 await page.mouse.move(1,1);
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
 const frame=await panel.boundingBox();
 assert.ok(frame.y>=95&&frame.y<200);
 const fifth=await page.locator('.ranking-table tr[data-setup]').nth(4).boundingBox();
 await page.screenshot({path:join(out,'ranking-preview.png'),clip:{x:frame.x,y:frame.y,width:frame.width,height:fifth.y+fifth.height-frame.y}});
 const scales=page.locator('.ranking-table .rank-scale');
 assert.equal(await scales.count(),await page.locator('.ranking-table tbody tr[data-setup]').count());
 await page.locator('.ranking-table tr[aria-current=true] .rank-point').waitFor();
 const positions=await scales.evaluateAll(nodes=>nodes.map(node=>{
   const pct=sel=>parseFloat(node.querySelector(sel)?.style.left);
   return {point:pct('.rank-point'),left:pct('.rank-interval'),state:node.dataset.state};
 }));
 assert.ok(positions.every(row=>row.point>=0&&row.point<=100));
 assert.ok(positions.some(row=>row.state==='higher'&&row.left>50));
 assert.ok(positions.some(row=>row.state==='overlap'&&row.left<=50));
 const rankingTip=page.getByRole('tooltip').locator('.tooltip-comparison');
 await page.locator('.ranking-table .result-gear-list .item-hover-anchor').first().focus();
 await rankingTip.getByText('Equipped · Finger 1',{exact:true}).waitFor();
 await page.keyboard.press('Escape');
 const reference=page.getByRole('combobox',{name:'Gear differences from'});
 await reference.selectOption('best');
 await page.getByRole('columnheader',{name:'Changes from top gear'}).waitFor();
 const winningRow=page.locator('.ranking-table tr[data-setup]').first();
 assert.equal(await winningRow.locator('.result-gear-list .item-hover-anchor').count(),0);
 assert.equal(await winningRow.locator('[data-consumable][data-changed=true]').count(),0);
 await page.locator('.ranking-table .result-gear-list .item-hover-anchor').first().focus();
 await rankingTip.getByText('Top gear · Finger 1',{exact:true}).waitFor();
 await page.keyboard.press('Escape');
 await reference.selectOption('equipped');
 await page.getByRole('columnheader',{name:'Changes from equipped'}).waitFor();
 const closeRow=page.locator(`.ranking-table tr[data-setup=${JSON.stringify(close.name)}]`);
 await closeRow.getByText('DPS ranges overlap',{exact:true}).waitFor();
 assert.equal(await closeRow.locator('[data-range-comparison="overlap"].positive').count(),0);
 await page.getByRole('columnheader',{name:'Range margin'}).waitFor();
 await pane.locator('[data-slot="finger1"] .item-hover-anchor').hover();await page.getByRole('tooltip').waitFor();await page.getByRole('tooltip').getByText(/Item Level 450/).waitFor({timeout:20000});await page.screenshot({path:join(out,'winning-item-hover.png')});await page.mouse.move(0,0);
 const tip=page.getByRole('tooltip'),observations=tip.getByRole('region',{name:'Measured in this run'});
 await pane.locator('[data-slot="trinket1"] .item-hover-anchor').focus();await tip.getByText("Use: Voracious Heart of Ula'tek",{exact:true}).waitFor();assert.equal(await observations.count(),0);await page.keyboard.press('Escape');await tip.waitFor({state:'hidden'});
 await pane.getByRole('button',{name:'Show equipped',exact:true}).click();await pane.getByRole('heading',{name:'Your equipped gear',exact:true}).waitFor();assert.equal(await swaps.count(),0);assert.equal(await pane.locator('[data-changed="true"]').count(),0);
 await pane.locator('[data-slot="trinket1"] .item-hover-anchor').focus();await observations.getByText(/% uptime$/).waitFor();await page.keyboard.press('Escape');await tip.waitFor({state:'hidden'});
 await pane.locator('[data-slot="trinket2"] .item-hover-anchor').focus();await observations.getByText('Perfected Guillotine',{exact:true}).waitFor();await observations.getByText(/DPS$/).waitFor();await page.keyboard.press('Escape');await tip.waitFor({state:'hidden'});
 await pane.getByRole('button',{name:'Show best setup',exact:true}).click();await pane.locator('[data-changed="true"]').first().waitFor();
 const sidegrade=page.locator('.report-sidegrade');await sidegrade.getByText('Find a setup with fewer gear changes',{exact:true}).click();
 await sidegrade.getByLabel('Maximum DPS loss').selectOption('0');await sidegrade.getByRole('button',{name:'Find setup'}).click();
 const expected=job.result.comparisons[0].dps.toLocaleString(undefined,{maximumFractionDigits:2});
 await sidegrade.getByText(`${expected} DPS · 0 DPS (0%) below the highest measured average`,{exact:false}).waitFor();
 await sidegrade.getByRole('button',{name:'View this setup',exact:true}).click();await pane.getByRole('heading',{name:'Selected setup',exact:true}).waitFor();
 const highestDps=job.result.comparisons[0].dps;
 const simpler=job.result.comparisons.find(row=>row.dps>=highestDps*0.95&&!row.overrides.includes('finger1='));
 assert.ok(simpler&&simpler.dps>job.result.dps&&simpler.dps<highestDps);
 await sidegrade.getByLabel('Maximum DPS loss').selectOption('5');await sidegrade.getByRole('button',{name:'Find setup'}).click();
 const rounded=(value,digits)=>value.toLocaleString(undefined,{maximumFractionDigits:digits});
 const loss=highestDps-simpler.dps;
 await sidegrade.getByText(`${rounded(simpler.dps,2)} DPS · ${rounded(loss,2)} DPS (${rounded(100*loss/highestDps,3)}%) below the highest measured average`,{exact:false}).waitFor();
 await sidegrade.getByRole('button',{name:'View this setup',exact:true}).click();await pane.locator('.report-slot[data-changed="true"]').first().waitFor({state:'hidden'});
 await pane.locator('.report-changes-note').filter({hasText:'consumable'}).waitFor();
 await pane.locator('.consumable-before').first().waitFor();
 await page.getByRole('tab',{name:'Gear rankings',exact:true}).click();await page.locator('.ranking-table .item-hover-anchor').first().hover();await page.getByRole('tooltip').waitFor();await page.mouse.move(0,0);await page.getByRole('button',{name:'View gear for rank 2',exact:true}).click();await pane.waitFor();
 await page.getByRole('tab',{name:'Resources',exact:true}).click();await page.locator('.resource-table').waitFor();await page.getByRole('columnheader',{name:'Used / lost per fight',exact:true}).waitFor();assert.equal(await page.locator('.resource-table pre').count(),0);await page.screenshot({path:join(out,'readable-resources.png')});
 await page.getByRole('button',{name:'Casual',exact:true}).click();await pane.waitFor();assert.equal(await page.getByRole('tab',{name:'Resources',exact:true}).count(),0);await page.screenshot({path:join(out,'casual-report.png'),fullPage:true});assert.equal(errors.length,0,errors.join('\n'));
 await page.getByRole('button',{name:'Nerd mode',exact:true}).click();await page.getByRole('tab',{name:'Gear rankings',exact:true}).click();const foodIndex=job.result.comparisons.findIndex(r=>r.overrides.includes('food=arcano_cutlets'));assert.ok(foodIndex>=0);await page.locator('.ranking-table tbody tr[data-setup]').nth(foodIndex).click();await page.getByRole('button',{name:'Simulate setup in detail',exact:true}).click();let detailed;for(let i=0;i<1500;i++){const state=await page.evaluate(()=>window.simlabs.invoke('bootstrap'));if(state.jobs[0]?.id!==job.id){detailed=await page.evaluate(id=>window.simlabs.invoke('job',{id}),state.jobs[0].id);if(detailed.status==='failed')throw Error(detailed.error);if(detailed.status==='completed')break;}await new Promise(r=>setTimeout(r,30));}assert.equal(detailed.status,'completed');assert.equal(detailed.result.consumables.food,'arcano_cutlets');
 await page.getByRole('heading',{name:detailed.name,exact:true}).waitFor();
 await page.getByRole('button',{name:'Run again',exact:true}).click();
 let repeated;
 for(let i=0;i<1200;i++){
   const state=await page.evaluate(()=>window.simlabs.invoke('bootstrap'));
   const summary=state.jobs.find(entry=>entry.id!==job.id&&entry.id!==detailed.id);
   if(summary&&['completed','failed'].includes(summary.status)){repeated=await page.evaluate(id=>window.simlabs.invoke('job',{id}),summary.id);break;}
   await new Promise(resolve=>setTimeout(resolve,25));
 }
 assert.equal(repeated?.status,'completed',repeated?.error);
 assert.deepEqual(repeated.request.options,detailed.request.options);
 writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,rangePlot:true,comparisonTooltip:true,consumableOnlySummary:true,realNativeJob:true,sidegradeSelection:true,replayThroughPreparation:true,portraitInHeader:true,iconOnlyCompactRankings:true,changedConsumablesHighlighted:true,detailedSetupPreservesConsumables:true,batches:job.batches.length,offlinePortrait:true,wallTime:job.duration,equipmentSlots:16,changedSlots:true,selectedItemHover:true,rankIconsAndConsumables:true,damageSpellIcons:true,baselineProcMetrics:true,alternateOmitsBaselineMetrics:true,overlappingRankingRanges:true,readableResources:true,casualAndNerd:true,errors},null,2));console.log(out);
}catch(e){await page.screenshot({path:join(out,'failure.png')}).catch(()=>{});console.error((await page.locator('body').innerText()).slice(-4500));throw e;}finally{await app.close();}
