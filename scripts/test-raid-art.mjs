import{_electron as electron}from'playwright';import assert from'node:assert/strict';import{mkdirSync,writeFileSync}from'node:fs';import{join,resolve}from'node:path';
const out=resolve('.test-output/drop-layout-'+Date.now());mkdirSync(out,{recursive:true});const env={...process.env,SIMLABS_DATA_DIR:join(out,'user-data')};delete env.ELECTRON_RUN_AS_NODE;const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000}),page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.context().setOffline(true);
 await page.getByRole('button',{name:'Try an example',exact:true}).click();
 await page.locator('.sidebar nav button').filter({has:page.getByText('Droptimizer',{exact:true})}).click();
 const tile=name=>page.getByRole('button',{name,exact:true});
 await tile('Season 2 Raids').click();
 const grid=page.locator('.drop-source-tile-grid');
 const check=async(name,expected)=>{
   const images=tile(name).locator('img[src]');await images.nth(expected.length-1).waitFor({state:'attached'});
   assert.deepEqual(await images.evaluateAll(async imgs=>Promise.all(imgs.map(async img=>{
     await img.decode();return img.dataset.art;
   }))),expected);
 };
 await check('Bonus Rolls',['dice']);
 await check('Season 2 Raids',['abyss','grotto','kithix']);
 await check('The Venomous Abyss',['abyss']);
 await check('The Tidebound Grotto',['grotto']);
 await check("The Unbinding of Kith'ix",['kithix']);
 await grid.screenshot({path:join(out,'raid-tiles.png')});
 await tile('Bonus Rolls').click();
 assert.equal(await tile('Bonus Rolls').getAttribute('aria-pressed'),'true');
 await tile('The Tidebound Grotto').click();
 assert.equal(await tile('The Tidebound Grotto').getAttribute('aria-pressed'),'true');
 await page.getByLabel('Show previous tiers').check();
 for(const [name,file] of Object.entries({'The Dreamrift':'dreamrift','The Voidspire':'voidspire',"March on Quel'Danas":'march',Sporefall:'sporefall'})){
   if(await tile(name).count())await check(name,[file]);
 }
 await check('Season 2 Raids',['abyss','grotto','kithix']);
 assert.deepEqual(errors,[]);
 console.log(out);
}finally{await app.close()}
