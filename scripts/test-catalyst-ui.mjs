import {_electron as electron} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';

const out=resolve('.test-output/catalyst-ui-'+Date.now());
mkdirSync(out,{recursive:true});
const env={...process.env,SIMLABS_DATA_DIR:join(out,'user-data')};
delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({
  ...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),
  env,timeout:60000
});
const page=await app.firstWindow(),errors=[];
page.on('pageerror',error=>errors.push(error.message));
const role=(name,text)=>page.getByRole(name,{name:text,exact:true});
const total=count=>page.locator('.run-bar-label').filter({hasText:new RegExp('^\\s*'+count+' setups? including equipped baseline$')}).waitFor({timeout:20000});
try{
  await role('button','Try an example').click();
  const fixture=await page.evaluate(()=>window.simlabs.invoke('example'));
  const source=fixture+'\n# catalyst_currencies=3465:1\n';
  await role('button','Edit import').click();
  await page.locator('.profile-input').fill(source);
  await role('button','Use this character').click();
  await page.locator('.sidebar nav button').filter({has:page.getByText('Top Gear',{exact:true})}).click();
  await total(1);
  await role('button','Modify Chausses of Unbound Rancor').click();
  const dialog=role('dialog','Modify item');
  await dialog.getByRole('combobox',{name:'Tier item',exact:true}).selectOption('catalyst');
  const level=dialog.getByRole('spinbutton',{name:'Modified item level',exact:true});
  assert.equal(await level.inputValue(),'344');
  assert.equal(await level.isDisabled(),true);
  await dialog.getByRole('button',{name:'Add modified alternative',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  await total(2);
  await role('button','0 Catalyst charges').click();
  await total(1);
  await role('button','Use imported charges').click();
  await total(2);
  await role('button','Modify Greaves of the Jade Warlord').click();
  assert.equal(await dialog.getByRole('combobox',{name:'Tier item',exact:true}).inputValue(),'catalyst');
  assert.equal(await level.inputValue(),'344');
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.deepEqual(errors,[]);
  writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,sourceLevel:344,counts:[1,2,1,2],reopened:true,errors},null,2));
  console.log(out);
}catch(error){
  await page.screenshot({path:join(out,'failure.png')}).catch(()=>{});
  throw error;
}finally{
  await app.close();
}
