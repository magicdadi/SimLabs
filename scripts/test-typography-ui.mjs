import {_electron as electron} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const out=resolve('.test-output/type-'+Date.now()),data=join(out,'user');
mkdirSync(data,{recursive:true});
writeFileSync(join(data,'settings.json'),JSON.stringify({onlineArtwork:false,autoCheck:false}));
const env={...process.env,SIMLABS_DATA_DIR:data};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({...(env.SIMLABS_TEST_EXE?{executablePath:env.SIMLABS_TEST_EXE,args:[]}:{args:[resolve('.')]}),env});
const page=await app.firstWindow(), results={}, errors=[];
page.on('pageerror',e=>errors.push(e.message));
console.log(out);
try{
 await page.getByText('Setup guide',{exact:true}).waitFor();
 for(const width of [1440,1000]){
  await page.setViewportSize({width,height:880});
  for(const name of ['Overview','Quick Sim','Top Gear','Droptimizer','Stat Optimizer','Advanced','Settings','Simulation History','Update Center','About SimLabs']){
   if(name==='Quick Sim'&&width===1440)await page.getByRole('button',{name:'Try an example'}).click();
   else await page.locator('.sidebar nav').getByRole('button',{name,exact:true}).click({timeout:3000});
   if(name==='Quick Sim')await page.locator('.character-strip.has-character').waitFor();
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))});
   const key=name+'-'+width;
   results[key]=await page.evaluate(()=>{
    const styles={},main=document.querySelector('main');
    for(const e of main.querySelectorAll('h1,h2,h3,p,small,button,select,input,summary,.field>span')){
     if(!e.getClientRects().length||e.closest('.cm-editor,.wow-item-tooltip'))continue;
     const css=getComputedStyle(e);
     const tag=e.matches('.field>span')?'field':e.localName;
     const id=[css.fontFamily.split(',')[0],css.fontSize,css.fontWeight,css.letterSpacing,css.textTransform].join(' ');
     ((styles[tag]??={})[id]??=[]).push(e.textContent.trim().slice(0,32));
    }
    return {styles,overflow:Math.max(main.scrollWidth-main.clientWidth,document.documentElement.scrollWidth-innerWidth)};
   });
   writeFileSync(join(out,'map.json'),JSON.stringify(results,null,2));
   if(width===1440)await page.screenshot({path:join(out,name+'.png')});
  }
 }
 for(const tag of ['h1','h2','h3','p','field']){
  const entries=new Set(Object.values(results).flatMap(r=>Object.keys(r.styles[tag]||{})));
  console.log(tag,[...entries].join(' | '));
  if(!process.argv.includes('--audit')){
   const sizes={h1:[21],h2:[15],h3:[14],p:[12,13],field:[13]};
   if(tag.startsWith('h'))assert.equal(entries.size,1,tag);
   for(const entry of entries)assert.ok(sizes[tag].some(n=>entry.startsWith('Lato '+n+'px ')),entry);
  }
 }
 assert.deepEqual(errors,[]);
 for(const [name,r] of Object.entries(results))assert.ok(r.overflow<=2,name+' overflow '+r.overflow);
}finally{await app.close()}
