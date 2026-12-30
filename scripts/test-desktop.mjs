import { _electron as electron } from 'playwright';
import { mkdirSync,writeFileSync,readFileSync } from 'node:fs';
import { resolve,join } from 'node:path';
import assert from 'node:assert/strict';
const output=resolve('.test-output/desktop-'+Date.now());mkdirSync(output,{recursive:true});
const env={...process.env,SIMLABS_DATA_DIR:join(output,'user-data')};delete env.ELECTRON_RUN_AS_NODE;
if(process.env.SIMLABS_CLEAN_PATH==='1')env.PATH=join(process.env.SystemRoot||'C:/Windows','System32');
const app=await electron.launch({...(process.env.SIMLABS_TEST_EXE?{executablePath:process.env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000});
const page=await app.firstWindow();await page.waitForLoadState('domcontentloaded');
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
  await page.getByText('Simulation tools',{exact:true}).waitFor({timeout:20000});
  await page.screenshot({path:join(output,'dashboard.png'),fullPage:true});
  const bootstrap=await page.evaluate(()=>window.simlabs.invoke('bootstrap'));
  assert.ok(bootstrap.engine.path);assert.ok(bootstrap.dataset.itemCount>0);
  // Disable new Node TCP connections as well as Chromium network access.
  // The OS adapter stays enabled; this deliberately tests offline app transports.
  if(process.env.SIMLABS_TEST_OFFLINE==='1'){
    await app.evaluate(()=>{const net=process.getBuiltinModule('node:net');net.Socket.prototype.connect=function(){throw new Error('Network disabled for offline acceptance test');};});
    await page.context().setOffline(true);
  }
  await page.getByRole('button',{name:'Try an example'}).click();
  await page.getByText('MID2_Warrior_Fury',{exact:true}).first().waitFor();
  await page.getByRole('button',{name:'Run Simulation'}).click();
  await page.locator('.report-metrics .primary-metric > strong').filter({hasText:'DPS'}).first().waitFor({timeout:75000});
  await page.screenshot({path:join(output,'quick-result.png'),fullPage:true});
  const after=await page.evaluate(()=>window.simlabs.invoke('bootstrap'));
  const job=await page.evaluate(id=>window.simlabs.invoke('job',{id}),after.jobs[0].id);
  assert.equal(job.status,'completed',job.error);assert.ok(job.result.dps>0);
  assert.ok(job.result.distribution?.length);
  // Actual HTML report window, with all network requests blocked by the app.
  const reportPromise=app.waitForEvent('window');
  await page.evaluate(id=>window.simlabs.invoke('openReport',{id}),job.id);
  const report=await reportPromise;await report.waitForLoadState('domcontentloaded');
  assert.ok((await report.locator('body').innerText()).includes('SimulationCraft'));
  await report.screenshot({path:join(output,'native-report.png')});await report.close();
  const navigate=async label=>page.locator('.sidebar nav button').filter({has:page.getByText(label,{exact:true})}).click();
  const awaitResult=async type=>{
    let result;
    const deadline=Date.now()+145000;
    while(Date.now()<deadline){
      result=await page.evaluate(async type=>{
        const state=await window.simlabs.invoke('bootstrap');
        const job=state.jobs.find(row=>row.type===type);
        return job?window.simlabs.invoke('job',{id:job.id}):null;
      },type);
      if(result&&['completed','failed','cancelled'].includes(result.status))break;
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    assert.equal(result?.type,type);
    assert.equal(result?.status,'completed',result?.error);
    assert.ok(result.result.dps>0);
    await page.locator('.report-metrics .primary-metric > strong').filter({hasText:'DPS'}).first().waitFor({timeout:60000});
    return result;
  };
  await page.getByRole('button',{name:'Character library',exact:true}).click();
  await page.getByRole('tab',{name:'Import / edit',exact:true}).click();
  const original=await page.getByRole('textbox',{name:'SimulationCraft character export'}).inputValue();
  await page.getByRole('textbox',{name:'SimulationCraft character export'}).fill(original+'\n### Gear from Bags\n# Voodoo Band (320)\n# finger1=,id=249621,ilevel=320\n# Spiritseal Ring (331)\n# finger1=,id=249622,ilevel=331\n');
  await page.getByRole('button',{name:'Use this character',exact:true}).click();
  await navigate('Settings');
  await page.getByText('Only show max-rank consumables',{exact:true}).click();
  await page.waitForFunction(async()=> (await window.simlabs.invoke('bootstrap')).settings.maxRankOnly===true);
  await navigate('Top Gear');console.log('Top Gear opened');
  await page.getByRole('group',{name:'Precision preset'}).getByRole('button',{name:'Fast',exact:true}).click();
  const picker=page.locator('#topgear-consumables');
  await picker.getByLabel('Show all consumables').check();
  assert.equal(await picker.locator('input[value="liquid_luster_1"]').count(),0);
  assert.equal(await picker.locator('input[value="liquid_luster_2"]').count(),1);
  await picker.getByLabel('Show all consumables').uncheck();
  await page.getByText('Trinkets',{exact:true}).first().waitFor();
  assert.equal(await page.locator('.gear-slot-heading').getByText(/^(Trinket|Finger) [12]$/).count(),0);
  const meta=page.getByLabel('Always use selected diamond',{exact:true});
  await meta.check();
  await page.locator('.meta-rule-error').filter({hasText:'Please select a meta gem.'}).waitFor();
  assert.equal(await meta.isChecked(),true);
  await meta.uncheck();
  const finger=page.locator('.gear-slot').filter({has:page.locator('.gear-slot-heading').getByText('Rings',{exact:true})});
  await finger.locator('.item-hover-anchor').first().hover();
  await page.locator('.wow-item-tooltip').screenshot({path:join(output,'equipment-hover.png')});
  await page.keyboard.press('Escape');
  await finger.locator('label').filter({has:page.getByText('Voodoo Band',{exact:true})}).locator('input').check();
  await finger.locator('label').filter({has:page.getByText('Spiritseal Ring',{exact:true})}).locator('input').check();
  await page.getByRole('button',{name:'Run Simulation'}).click();
  const top=await awaitResult('topgear');console.log('Top Gear completed');assert.equal(top.result.comparisons.length,5);assert.ok(top.result.comparisons.every(r=>r.dps>0));
  await page.getByRole('tab',{name:'Gear rankings',exact:true}).click();await page.screenshot({path:join(output,'topgear-results.png'),fullPage:true});
  await navigate('Advanced');await page.getByRole('button',{name:'Load character',exact:true}).click();
  const custom=original.replace(/^actions(?:\.[\w]+)?\+?=.*\r?\n/gm,'')+'\nactions=auto_attack\nactions+=/bloodthirst\niterations=60\nmax_time=20\nseed=3321\n';
  await page.locator('.cm-content').fill(custom);
  await page.getByRole('button',{name:'Run Simulation'}).click();
  const advanced=await awaitResult('advanced');assert.equal(advanced.request.profile,custom);
  await page.screenshot({path:join(output,'advanced-results.png'),fullPage:true});
  for(const label of ['Top Gear','Droptimizer','Advanced','Simulation History','Update Center','Settings','About SimLabs']){
    await page.locator('.sidebar nav button').filter({has:page.getByText(label,{exact:true})}).click();
    await page.screenshot({path:join(output,label.toLowerCase().replaceAll(' ','-')+'.png')});
  }
  await page.evaluate(()=>window.simlabs.invoke('settings',{autoCheck:false}));
  assert.equal(errors.length,0,errors.join('\n'));
  writeFileSync(join(output,'result.json'),JSON.stringify({passed:true,engine:bootstrap.engine,realDps:job.result.dps,topGearDps:top.result.comparisons.map(r=>r.dps),advancedDps:advanced.result.dps,errors,packaged:!!process.env.SIMLABS_TEST_EXE,restrictedPath:process.env.SIMLABS_CLEAN_PATH==='1',offlineTransports:process.env.SIMLABS_TEST_OFFLINE==='1'},null,2));
  console.log(JSON.stringify({passed:true,realDps:job.result.dps,output},null,2));
}catch(error){await page.screenshot({path:join(output,'failure.png'),fullPage:true}).catch(()=>{});console.error('Renderer errors:',errors);console.error(await page.locator('body').innerText());throw error;}finally{await app.close();}
