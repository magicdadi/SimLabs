import {_electron as electron} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
const out=resolve('.test-output/ptr-search-ui-'+Date.now());mkdirSync(out,{recursive:true});const env={...process.env,SIMLABS_DATA_DIR:join(out,'user-data')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000}),page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.getByRole('button',{name:'Try an example',exact:true}).click();await page.getByRole('button',{name:'Nerd mode',exact:true}).click();await page.locator('.sidebar nav button').filter({has:page.getByText('Top Gear',{exact:true})}).click();const input=page.getByRole('textbox',{name:'Search items',exact:true});await input.fill('282506');await page.getByText(/No matching equipment/).waitFor();
 await page.locator('.fight-panel>details').first().locator('summary').click();const ptr=page.getByRole('checkbox',{name:/Use PTR data/});await ptr.check();const row=page.locator('.item-search-result[data-item-id="282506"]');await row.waitFor();await page.locator('.item-search-paging').getByText(/PTR 12.2.0.71371/).waitFor();await row.getByRole('button',{name:"Add Prism of the Endless Cosmos to Top Gear",exact:true}).click();await page.getByText("Prism of the Endless Cosmos added to Top Gear",{exact:true}).waitFor();await page.screenshot({path:join(out,'ptr-only-item.png'),fullPage:true});
 await ptr.uncheck();await page.getByText(/No matching equipment/).waitFor();await ptr.check();await row.waitFor();assert.equal(errors.length,0,errors.join('\n'));writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,liveExcludesPtrOnly:true,ptrSearchFindsItem:true,addedToTopGear:true,modeSwitchRefreshes:true,errors},null,2));console.log(out);
}catch(error){await page.screenshot({path:join(out,'failure.png'),fullPage:true}).catch(()=>{});throw error;}finally{await app.close();}

