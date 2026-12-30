import { _electron as electron } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
const dataDir=resolve('.test-output/cpu-settings-'+Date.now());
mkdirSync(dataDir,{recursive:true});
const env={...process.env,SIMLABS_DATA_DIR:dataDir};
delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env});
try{
 const page=await app.firstWindow();
 await page.locator('.sidebar nav button').filter({has:page.getByText('Settings',{exact:true})}).click();
 const jobs=page.getByRole('spinbutton',{name:/Simultaneous simulation jobs/});
 const threads=page.getByRole('spinbutton',{name:/Default CPU threads/});
 const cap=Number(await threads.getAttribute('max'));
 for(const [input,n,expected] of [[jobs,12,Math.min(4,cap)],[jobs,12,Math.min(4,cap)],[threads,cap+3,cap],[threads,12,Math.min(12,cap)]]){
   await input.fill(String(n));
   await input.press('Tab');
   await page.waitForFunction(([name,value])=>Array.from(document.querySelectorAll('label.field')).find(l=>l.innerText.includes(name))?.querySelector('input')?.value===value,[input===jobs?'Simultaneous simulation jobs':'Default CPU threads',String(expected)]);
   assert.equal(await input.inputValue(),String(expected));
 }
 const saved=await page.evaluate(()=>window.simlabs.invoke('bootstrap'));
 assert.equal(saved.settings.maxJobs,Math.min(4,cap));
 assert.equal(saved.settings.threads,Math.min(12,cap));
 console.log('Saved limits verified',saved.settings.maxJobs,saved.settings.threads);
}finally{await app.close()}
