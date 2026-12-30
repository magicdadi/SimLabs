import {_electron as electron} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';

const out=resolve('.test-output/enchant-eligibility-ui-'+Date.now());
mkdirSync(out,{recursive:true});
const env={...process.env,SIMLABS_DATA_DIR:join(out,'user-data')};
delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({
  ...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env,timeout:60000
});
const page=await app.firstWindow(),errors=[];
page.on('pageerror',error=>errors.push(error.message));
const role=(type,name)=>page.getByRole(type,{name,exact:true});
const navigate=name=>page.locator('.sidebar nav button').filter({has:page.getByText(name,{exact:true})}).click();
try{
  await role('button','Try an example').click();
  await role('button','Edit import').click();
  await page.locator('.profile-input').fill([
    'hunter="EnchantAudit"','spec=survival','level=90','race=dwarf',
    'main_hand=,id=251181,ilevel=334',
    '### Gear from Bags','# main_hand=,id=268207,ilevel=334',
  ].join('\n'));
  await role('button','Use this character').click();
  await navigate('Top Gear');
  const mainHand=page.locator('#enhancement-enchants .choice-card').filter({has:role('heading','Main Hand')});
  await role('checkbox','Show all enhancements').check();
  await mainHand.locator('input[type=checkbox]').first().waitFor();
  const scope=mainHand.getByRole('checkbox',{name:'Compare enchant 3607',exact:true});
  assert.equal(await scope.count(),0);
  const bow=page.locator('.gear-item-wrap').filter({has:page.getByText('Caustic Repose Greatbow',{exact:true})})
    .getByRole('checkbox');
  await bow.check();
  await scope.waitFor();
  const search=page.getByLabel('Search enchant comparisons',{exact:true});
  const alternate=mainHand.locator('input[type=checkbox]:not([aria-label="Compare enchant 3607"])').first();
  const otherLabel=await alternate.getAttribute('aria-label');
  await alternate.check();
  await search.fill('3607');
  await mainHand.getByRole('button',{name:'Add shown'}).click();
  assert.equal(await scope.isChecked(),true);
  await mainHand.getByRole('button',{name:'Clear shown'}).click();
  assert.equal(await scope.isChecked(),false);
  await search.fill('');
  assert.equal(await mainHand.getByRole('checkbox',{name:otherLabel,exact:true}).isChecked(),true);
  await mainHand.getByRole('checkbox',{name:otherLabel,exact:true}).uncheck();
  await scope.check();
  await page.getByText(/Sun Scope requires Item Level 10–120 and was skipped/).waitFor();
  await role('button','Modify Caustic Repose Greatbow').click();
  const bowEditor=role('dialog','Modify item');
  await bowEditor.getByRole('checkbox',{name:'Include older supported gems and enchants'}).check();
  const scopeOption=bowEditor.locator('option[value="3607"]');
  assert.equal(await scopeOption.evaluate(option=>({disabled:option.disabled,label:option.textContent})).then(option=>{
    assert.match(option.label,/Item Level 10–120/);
    return option.disabled;
  }),true);
  await bowEditor.getByRole('spinbutton',{name:'Modified item level'}).fill('120');
  assert.equal(await scopeOption.isEnabled(),true);
  await bowEditor.getByRole('button',{name:'Cancel',exact:true}).click();
  await bow.uncheck();
  await scope.waitFor({state:'detached'});
  await role('button','Modify Pruning Lance').click();
  const editor=role('dialog','Modify item');
  const enchant=editor.getByRole('combobox',{name:'Permanent enchant',exact:true});
  await editor.getByRole('checkbox',{name:'Include older supported gems and enchants',exact:true}).check();
  assert.equal(await enchant.locator('option[value="3607"]').count(),0);
  await editor.getByRole('button',{name:'Cancel',exact:true}).click();

  const badProfile='hunter="EnchantAudit"\nspec=survival\nlevel=90\nrace=dwarf\nmain_hand=,id=251181,ilevel=334,enchant_id=3607';
  await page.evaluate(text=>localStorage.setItem('simlabs.profile',text),badProfile);
  await page.reload();
  await navigate('Quick Sim');
  await page.getByText(/Sun Scope.*cannot be used on Pruning Lance \(main_hand\)/).waitFor();
  assert.equal(await role('button','Run Simulation').isDisabled(),true);
  assert.equal((await page.evaluate(()=>window.simlabs.invoke('bootstrap'))).jobs.length,0);
  await page.evaluate(text=>localStorage.setItem('simlabs.profile',text),badProfile.replace(',enchant_id=3607',''));
  await page.reload();
  await navigate('Quick Sim');
  await role('button','Run Simulation').and(page.locator(':enabled')).waitFor();
  const weapon='main_hand=,id=268213,ilevel=334';
  const warrior=`warrior="EnchantAudit"\nspec=arms\nlevel=90\nrace=dwarf\n${weapon}`;
  await page.evaluate(text=>localStorage.setItem('simlabs.profile',text),warrior+',enchant_id=3368');
  await page.reload();
  await navigate('Quick Sim');
  await page.getByText(/Rune of the Fallen Crusader requires a Death Knight/).waitFor();
  assert.equal(await role('button','Run Simulation').isDisabled(),true);
  await navigate('Top Gear');
  await role('checkbox','Show all enhancements').check();
  await mainHand.locator('input[type=checkbox]').first().waitFor();
  const runeforge=role('checkbox','Compare enchant 3368');
  assert.equal(await runeforge.count(),0);
  await role('button','Modify Maze-roa, Warlord\'s Fury').click();
  await role('dialog','Modify item').getByRole('checkbox',{name:'Include older supported gems and enchants'}).check();
  assert.equal(await role('dialog','Modify item').locator('option[value="3370"]').count(),0);
  await role('button','Cancel').click();
  const deathknight=warrior.replace('warrior=','deathknight=').replace('spec=arms','spec=frost');
  await page.evaluate(text=>localStorage.setItem('simlabs.profile',text),deathknight);
  await page.reload();
  await navigate('Top Gear');
  await role('checkbox','Show all enhancements').check();
  await runeforge.waitFor();
  await runeforge.check();
  await role('button','Modify Maze-roa, Warlord\'s Fury').click();
  await role('dialog','Modify item').getByRole('checkbox',{name:'Include older supported gems and enchants'}).check();
  assert.equal(await role('dialog','Modify item').locator('option[value="3370"]').count(),1);
  await role('button','Cancel').click();
  const engineering=warrior+'\nhead=,id=271456,ilevel=334,enchant=r0cky';
  await page.evaluate(text=>localStorage.setItem('simlabs.profile',text),engineering);
  await page.reload();
  await navigate('Quick Sim');
  await page.getByText(/R0CKY requires Midnight Engineering \(1\)/).waitFor();
  await role('button','Run Simulation').and(page.locator(':enabled')).waitFor();
  await navigate('Top Gear');
  await role('checkbox','Show all enhancements').check();
  const head=page.locator('#enhancement-enchants .choice-card').filter({has:role('heading','Head')});
  await head.getByText('Requires Midnight Engineering (1)',{exact:true}).waitFor();
  const headGear=page.locator('.gear-slot').filter({has:page.locator('.gear-slot-heading').getByText('Head',{exact:true})});
  await headGear.locator('.item-hover-anchor').first().focus();
  await page.getByRole('tooltip').getByText(/Requires Midnight Engineering \(1\)/).waitFor();
  await page.keyboard.press('Escape');
  await headGear.getByRole('button',{name:/^Modify /}).click();
  assert.match(await role('dialog','Modify item').locator('option[value="8702"]').textContent(),/Requires Midnight Engineering \(1\)/);
  await role('button','Cancel').click();
  assert.deepEqual(errors,[]);
  writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,scopeOnlyWithSelectedBow:true,meleeEditorFiltersScope:true,outOfRangeComparisonWarns:true,editorReactsToLevel:true,invalidImportBlocksRun:true,correctedImportAllowsRun:true,runeforgeClassImport:true,runeforgeClassPickerAndEditor:true,professionImportAdvisory:true,professionPickerEditorTooltip:true,errors},null,2));
  console.log(out);
}catch(error){
  await page.screenshot({path:join(out,'failure.png')}).catch(()=>{});
  throw error;
}finally{
  await app.close();
}
