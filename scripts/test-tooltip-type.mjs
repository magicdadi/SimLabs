import {_electron as electron} from 'playwright';
import assert from 'node:assert/strict';
import {portableFolder} from './portable-path.mjs';
import {join,resolve} from 'node:path';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir=resolve('.test-output/tooltip-type-'+Date.now());
mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'settings.json'),JSON.stringify({onlineArtwork:false,autoCheck:false}));
const env={...process.env,SIMLABS_DATA_DIR:dir};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:join(portableFolder().latest,'SimLabs.exe'),args:[],env});
try{
 const page=await app.firstWindow();page.setDefaultTimeout(6000);
 await page.getByRole('button',{name:'Try an example'}).click();
 await page.locator('.character-strip.has-character').waitFor();
 const styles=[];
 async function check(area,selector,gear=false){
  await page.mouse.move(1,1);
  const el=page.locator(selector).first();
  await el.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await el.hover();
  const tip=page.getByRole('tooltip');
  await tip.locator(gear?'.tooltip-stats':'.wow-tooltip-content td').first().waitFor();
  const data=await tip.evaluate((t,gear)=>{
   const font=e=>{const c=getComputedStyle(e);return [c.fontFamily,c.fontSize,c.fontWeight,c.lineHeight]};
   return {title:font(t.querySelector('.tooltip-title strong')),body:font(t.querySelector(gear?'.tooltip-stats':'.wow-tooltip-content td')),text:t.innerText};
  },gear);
  console.log(area,data.body,data.text.slice(0,70));styles.push([data.title,data.body]);
  if(!gear){assert.doesNotMatch(data.text,/Cached description\.|^Use:\s*$/m);assert.notEqual(data.text.split('\n')[0],data.text.split('\n')[1]);}
  await tip.screenshot({path:join(dir,area+'.png')});
 }
 await check('quick','#quick-consumables .item-hover-anchor');
 await page.locator('.sidebar nav').getByRole('button',{name:'Top Gear',exact:true}).click();
 await check('gear','.gear-item .item-hover-anchor',true);
 await check('gem','#enhancement-gems .item-hover-anchor[aria-label="Flawless Quick Peridot"]');
 await check('enchant','#enhancement-enchants .item-hover-anchor');
 await check('consumable','#topgear-consumables .item-hover-anchor');
 for(const style of styles)assert.deepEqual(style,styles[1]);
}finally{console.log(dir);await app.close()}

