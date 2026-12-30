import {_electron as electron} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';

const out=resolve('.test-output/recipe-ui-'+Date.now());
mkdirSync(out,{recursive:true});
const env={...process.env,SIMLABS_DATA_DIR:join(out,'user-data')};
delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({
  ...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),
  env,timeout:60000
});
const page=await app.firstWindow(),errors=[];
page.on('pageerror',error=>errors.push(error.message));
const field=(role,name)=>page.getByRole(role,{name,exact:true});
const count=total=>page.locator('.run-bar-label').filter({hasText:new RegExp('^\\s*'+total+' setups? including equipped baseline$')}).waitFor({timeout:20000});
try{
  await field('button','Try an example').click();
  const example=await page.evaluate(()=>window.simlabs.invoke('example'));
  await field('button','Edit import').click();
  await page.locator('.profile-input').fill(example.replace(/^wrists?=.*$/m,'wrists=,id=237834,gem_id=240900,bonus_id=12214/13695/12497/13751/14001/8960/12384/8793/13835/13696,crafted_stats=32/36,crafting_quality=5')+'\n# upgrade_currencies=c:3446:79\n');
  await field('button','Use this character').click();
  await page.locator('.sidebar nav button').filter({has:page.getByText('Top Gear',{exact:true})}).click();
  await count(1);
  await page.getByText('Crafting materials and budgets',{exact:true}).click();
  await field('checkbox','Limit new crafts and recrafts to my materials').check();
  await field('button',"Modify Spellbreaker's Bracers").click();
  await field('checkbox','Recraft this item').check();
  await page.getByLabel('Recraft tier').selectOption('myth');
  await page.getByLabel('Recraft embellishment').selectOption('sunfire');
  await page.locator('.recraft-panel').getByText(/80 Myth Mistcrest/).waitFor();
  await field('checkbox','Override recraft costs').check();
  await page.locator('.recraft-panel input[type=number]').nth(2).fill('70');
  await page.locator('.recraft-panel').getByText(/70 Myth Mistcrest/).waitFor();
  await field('checkbox','Override recraft costs').uncheck();
  await page.locator('.copy-comparison').getByText(/331/).first().waitFor();
  await page.locator('.recraft-panel').screenshot({path:join(out,'recraft.png')});
  await field('button','Add modified alternative').click();
  await page.locator('.gear-item-name').filter({hasText:'Recraft'}).first().waitFor();
  await count(1);
  await field('spinbutton','Available Myth Mistcrest').fill('80');
  await count(2);
  assert.deepEqual(errors,[]);
  console.log('Recraft passed',out);
}catch(e){console.log(out,errors,(await page.locator('body').innerText()).slice(-330));await page.screenshot({path:join(out,'failure.png')});throw e}finally{await app.close()}
