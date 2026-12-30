import {_electron as electron} from 'playwright';
import assert from 'node:assert/strict';
import {portableFolder} from './portable-path.mjs';
import {resolve,join} from 'node:path';
const env={...process.env,SIMLABS_DATA_DIR:resolve('.test-output/clarity-ui-'+Date.now())};
delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:join(portableFolder().latest,'SimLabs.exe'),args:[],env});
const page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
const nav=name=>page.locator('.sidebar nav button').filter({has:page.getByText(name,{exact:true})}).click();
try{
 await page.getByText('Setup guide',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Try an example',exact:true}).click();
 await nav('Settings');
 await page.getByText('Adaptive Top Gear',{exact:true}).click();
 await page.getByText('Settings saved.').waitFor();
 const b=await page.evaluate(()=>window.simlabs.invoke('bootstrap'));assert.equal(b.settings.adaptiveTopGear,true);
 await nav('Top Gear');
 await page.getByText('Talent loadouts',{exact:true}).waitFor();
 assert.equal(await page.getByText('View talent tree',{exact:true}).count(),1);
 assert.equal(await page.getByText('Engine & game data',{exact:false}).count(),0);
 assert.equal(await page.locator('.gear-item-name small').count(),0);
 assert.equal(await page.getByText('Adaptive Droptimizer',{exact:true}).count(),0);
 assert.deepEqual(errors,[]);
 console.log('Clarity and saved adaptive setting verified');
}finally{await app.close();}
