import {_electron as electron} from 'playwright';import assert from 'node:assert/strict';import {mkdirSync,writeFileSync} from 'node:fs';import {resolve,join} from 'node:path';
const out=resolve('.test-output/topgear-refinements-'+Date.now());mkdirSync(out,{recursive:true});const env={...process.env,SIMLABS_DATA_DIR:join(out,'user-data')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000}),page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
const nav=name=>page.locator('.sidebar nav button').filter({has:page.getByText(name,{exact:true})}).click();
try{
 await page.getByRole('button',{name:'Try an example',exact:true}).click();await page.getByRole('button',{name:'Nerd mode',exact:true}).click();const original=await page.evaluate(()=>window.simlabs.invoke('example'));await page.getByRole('button',{name:'Edit import',exact:true}).click();await page.locator('.profile-input').fill(original+'\n### Gear from Bags\n# Low ring (310)\n# finger1=,id=249621,ilevel=310\n# High ring (350)\n# finger1=,id=249622,ilevel=350\n');await page.getByRole('button',{name:'Use this character',exact:true}).click();await nav('Top Gear');
 const finger=page.locator('.gear-slot').filter({has:page.locator('.gear-slot-heading').getByText('Finger 1',{exact:true})});await finger.getByText('350',{exact:true}).waitFor();const levels=await finger.locator('.item-ilvl').allTextContents(),numeric=levels.map(Number).filter(Number.isFinite);assert.deepEqual(numeric,[...numeric].sort((a,b)=>b-a));assert.equal(numeric[0],350);
 const filter=page.getByRole('searchbox',{name:'Filter imported and added gear'});
 await filter.fill('249622');
 assert.equal(await finger.getByText('Low ring',{exact:true}).count(),0);
 assert.equal(await finger.getByText('High ring',{exact:true}).count(),1);
 assert.equal(await finger.locator('.gear-item-name small').filter({hasText:/^Equipped(?! in)/}).count(),1);
 const runBar=page.locator('.run-bar-label');
 await runBar.filter({hasText:'1 setup including equipped baseline'}).waitFor();
 await finger.getByRole('button',{name:'Include shown items in Finger 1'}).click();
 await runBar.filter({hasText:'2 setups including equipped baseline'}).waitFor();
 assert.equal(await finger.getByRole('checkbox',{name:/High ring/}).isChecked(),true);
 await finger.getByRole('button',{name:'Reset Finger 1 to equipped'}).click();
 const loadouts=page.getByRole('textbox',{name:'Additional talent builds'});
 // Set the large pasted value in one input event to avoid per-character DevTools overhead.
 const pasteLoadouts=value=>loadouts.evaluate((input,text)=>{
   Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input,text);
   input.dispatchEvent(new Event('input',{bubbles:true}));
 },value);
 await pasteLoadouts(Array.from({length:30000},(_,i)=>`PreparationFixture${i}`).join('\n'));
 await runBar.filter({hasText:'30,001 setups including equipped baseline'}).waitFor();
 await page.evaluate(()=>new Promise((resolve,reject)=>{
   const run=[...document.querySelectorAll('.run-bar button')].find(button=>button.textContent?.includes('Run Simulation'));
   const timer=setTimeout(()=>{observer.disconnect();reject(Error('Cancel preparation control did not appear'));},5000);
   const observer=new MutationObserver(()=>{
     const cancel=[...document.querySelectorAll('.run-bar button')].find(button=>button.textContent?.trim()==='Cancel preparation');
     if(cancel){clearTimeout(timer);observer.disconnect();cancel.click();resolve();}
   });
   observer.observe(document.querySelector('.run-bar'),{subtree:true,childList:true});
   run.click();
 }));
 await page.getByText('Preparation cancelled.',{exact:true}).waitFor();
 assert.equal((await page.evaluate(()=>window.simlabs.invoke('bootstrap'))).jobs.length,0);
 await pasteLoadouts('');
 await runBar.filter({hasText:'1 setup including equipped baseline'}).waitFor();
 await runBar.filter({hasText:'1 setup including equipped baseline'}).waitFor();
 assert.equal(await finger.getByRole('checkbox',{name:/High ring/}).isChecked(),false);
 await filter.fill('');
 const screening=page.getByRole('checkbox',{name:/Two-stage screening/});
 await screening.check();
 await page.getByText('Screening starts with at least two alternatives.').waitFor();
 await finger.getByRole('button',{name:'Include shown items in Finger 1'}).click();
 await page.getByText(/Screen 2 alternatives at 100 fights each/).waitFor();
 await page.getByLabel('Fights per screening setup').fill('30');
 await page.getByLabel('Minimum alternatives to refine').fill('1');
 await page.getByText(/Screen 2 alternatives at 30 fights each. Refine at least 1/).waitFor();
 await page.getByText(/1 batch in the screening pass/).waitFor();
 await screening.uncheck();
 await page.getByText(/1 batch at final precision/).waitFor();
 await finger.getByRole('button',{name:'Reset Finger 1 to equipped'}).click();
 const gems=page.locator('#enhancement-gems');assert.equal(await page.locator('#enhancement-enchants #enhancement-gems').count(),0);const colors=['blue','orange','green','purple','meta'];for(const color of colors)await gems.locator(`[data-gem-color=${color}] input`).first().waitFor();const boxes=await gems.locator('[data-gem-color]').evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y};}));for(let i=1;i<boxes.length;i++){assert.ok(Math.abs(boxes[i].y-boxes[0].y)<2);assert.ok(boxes[i].x>boxes[i-1].x);}
 const max=page.getByRole('checkbox',{name:'Only max gem colors',exact:true}),always=page.getByRole('checkbox',{name:'Always use selected diamond',exact:true});assert.equal(await max.isDisabled(),false);assert.equal(await always.isDisabled(),false);await max.click();await gems.getByRole('alert').filter({hasText:'No meta gem selected.'}).waitFor();assert.equal(await max.isChecked(),false);await always.click();assert.equal(await always.isChecked(),false);await gems.getByRole('checkbox',{name:'Compare gem Powerful Eversong Diamond 240967',exact:true}).check();await max.check();await always.check();assert.equal(await gems.getByRole('alert').count(),0);await gems.screenshot({path:join(out,'horizontal-gems.png')});await gems.getByRole('checkbox',{name:'Compare gem Powerful Eversong Diamond 240967',exact:true}).uncheck();assert.equal(await max.isChecked(),false);assert.equal(await always.isChecked(),false);
 const legs=page.locator('#enhancement-enchants .choice-card').filter({has:page.getByRole('heading',{name:'Legs',exact:true})});await legs.getByText("Blood Knight's Armor Kit",{exact:false}).waitFor();assert.ok(!(await legs.innerText()).includes('scaling stat'));await legs.locator('img').nth(2).waitFor();assert.equal(await legs.locator('img').count(),3);await legs.locator('label').filter({has:page.getByRole('checkbox',{name:'Compare enchant 8163',exact:true})}).locator('.item-hover-anchor').hover();await page.getByRole('tooltip').waitFor();await page.getByRole('tooltip').getByText(/Apply a Blood Knight/).waitFor();await page.screenshot({path:join(out,'real-leg-armor-kit.png')});await page.mouse.move(0,0);
 await nav('Droptimizer');await page.getByRole('button',{name:'The Tidebound Grotto',exact:true}).click();await page.locator('.drop-candidate').first().waitFor();assert.ok(!(await page.locator('.drop-item-groups').innerText()).includes('Cincture of the Abyssal Grotto'));await page.screenshot({path:join(out,'applicable-grotto-drops.png')});assert.equal(errors.length,0,errors.join('\n'));writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,descendingItemLevel:true,filteredIncludeAndReset:true,accurateLiveCounts:true,screeningPreview:true,preparationCancellation:true,horizontalColorGroups:true,separateMetaGroup:true,clickableMetaValidation:true,realLegKitItems:true,unusableBeltExcluded:true,errors},null,2));console.log(out);
}catch(e){await page.screenshot({path:join(out,'failure.png'),timeout:3000}).catch(()=>{});console.error((await page.locator('body').innerText({timeout:3000}).catch(()=>'' )).slice(-4000));throw e;}finally{await app.close();}
