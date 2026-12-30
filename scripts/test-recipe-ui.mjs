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
  await page.locator('.profile-input').fill(example+'\n# upgrade_currencies=c:3446:16/i:274476:2/i:280562:11\n');
  await field('button','Use this character').click();
  await page.locator('.sidebar nav button').filter({has:page.getByText('Top Gear',{exact:true})}).click();
  await count(1);
  await page.locator('summary').filter({hasText:/^Crafting options$/}).click();
  await field('combobox','Crafting tier').selectOption('hero');
  await field('combobox','Crafting quality').selectOption('3');
  assert.equal(await field('spinbutton','Crafted item level').isDisabled(),true);
  await field('textbox','Search items').fill('237834');
  const item=page.locator('[data-item-id="237834"]');
  const level=item.locator('.search-result-level');
  await level.filter({hasText:/^311$/}).waitFor();
  await field('combobox','Crafting quality').selectOption('5');
  await level.filter({hasText:/^318$/}).waitFor();
  await page.locator('.craft-equipped-effects').getByText(/2\/2/).waitFor();
  const effect=item.locator('.recipe-effects select');
  assert.equal(await effect.locator('option[value="darkmoon_hunt"]').count(),0);
  await field('combobox','Crafted embellishment').selectOption('darkmoon_hunt');
  assert.ok(await item.locator('.search-add-item').isDisabled());
  await effect.selectOption('sunfire');
  assert.ok(await item.locator('.search-add-item').isEnabled());
  await item.getByText('Uses one slot').waitFor();
  await item.screenshot({path:join(out,'compatible.png')});
  await effect.selectOption('');
  await item.locator('.item-icon img').waitFor();
  await page.locator('summary').filter({hasText:/^Crafting materials and budgets$/}).click();
  await field('checkbox','Limit new crafts and recrafts to my materials').check();
  const add=page.getByTestId('add-search-item-237834');
  assert.equal(await add.isDisabled(),false); // Known recipes start with their catalog cost.
  for(const material of ['Spark of Tides','Hero Mistcrest','Myth Mistcrest','Ascendant Venomstone']){
    const row=page.locator('.craft-budget-row').filter({hasText:material});
    await row.locator('.item-icon img').waitFor();
    await field('spinbutton','Craft cost '+material).fill(material==='Spark of Tides'?'1':'0');
  }
  const sparks=field('spinbutton','Available Spark of Tides');
  assert.equal(await sparks.inputValue(),'2');
  assert.equal(await field('spinbutton','Available Ascendant Venomstone').inputValue(),'11');
  assert.equal(await field('spinbutton','Available Myth Mistcrest').inputValue(),'16');
  await sparks.fill('1');
  await add.click();
  await page.getByText("Spellbreaker's Bracers added to Top Gear",{exact:true}).waitFor();
  await count(2);
  await sparks.fill('0');
  await count(1);
  await field('button','Use exported balances').click();
  assert.equal(await sparks.inputValue(),'2');
  await count(2);
  await field('combobox','Crafting tier').selectOption('');
  assert.equal(await field('spinbutton','Crafted item level').isDisabled(),false);
  assert.deepEqual(errors,[]);
  writeFileSync(join(out,'result.json'),JSON.stringify({
    passed:true,qualityLevels:[311,318],confirmedCraftMaterialIcons:4,counts:[1,2,1,2],
    importedBalances:{sparks:2,venomstones:11,mythCrests:16},manualModeRestored:true,errors
  },null,2));
  console.log(out);
}catch(error){
  await page.screenshot({path:join(out,'failure.png')}).catch(()=>{});
  throw error;
}finally{
  await app.close();
}
