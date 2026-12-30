// Build-time artwork adapter. No remote scripts or HTML are executed in the app.
// Warcraft artwork belongs to Blizzard; metadata/artwork served by Wowhead/ZAM.
import{readFileSync,writeFileSync,mkdirSync,existsSync}from'node:fs';
import{join,resolve}from'node:path';
const root=resolve(import.meta.dirname,'..'),dest=join(root,'resources/icons');mkdirSync(dest,{recursive:true});
const items=JSON.parse(readFileSync(join(root,'resources/data/items.json'))),catalog=JSON.parse(readFileSync(join(root,'resources/data/customization.json')));
const ids=new Set(Object.values(items).filter(i=>i.expansion===catalog.maxExpansion&&[0,2,3,4].includes(i.classId)).map(i=>i.id));
for(const i of JSON.parse(readFileSync(join(root,'resources/data/loot.json'))).items)ids.add(i.id);
for(const id of [...readFileSync(join(root,'resources/examples/warrior.simc'),'utf8').matchAll(/(?:^|,)id=(\d+)/gm)])ids.add(+id[1]);
for(const id of [249621,249622])ids.add(id);
for(const e of catalog.enchants||[])if(e.itemId&&e.id>=7900)ids.add(e.itemId);
let index={};try{index=JSON.parse(readFileSync(join(dest,'index.json')));}catch{}
let done=0,failures=0;const queue=[...ids].filter(id=>!index[id]||!existsSync(join(dest,index[id].icon+'.jpg')));
async function fetchOk(url){const r=await fetch(url,{signal:AbortSignal.timeout(20000),headers:{'User-Agent':'SimLabs offline item-artwork cache'}});if(!r.ok)throw Error(`HTTP ${r.status}`);return r;}
async function worker(){while(queue.length){const id=queue.shift();try{const j=await(await fetchOk(`https://nether.wowhead.com/tooltip/item/${id}?dataEnv=1&locale=0`)).json();if(!/^[a-z0-9_-]+$/.test(j.icon||''))throw Error('No icon');const target=join(dest,j.icon+'.jpg');if(!existsSync(target)){const r=await fetchOk(`https://wow.zamimg.com/images/wow/icons/large/${j.icon}.jpg`);const bytes=Buffer.from(await r.arrayBuffer());if(bytes.length>100000||bytes[0]!==255||bytes[1]!==216)throw Error('Invalid JPEG');writeFileSync(target,bytes);}index[id]={icon:j.icon,name:j.name};}catch(e){failures++;if(failures<8)console.error(`${id}: ${e.message}`);}if(++done%100===0){writeFileSync(join(dest,'index.json'),JSON.stringify(index));console.log(`${done} checked; ${Object.keys(index).length} cached; ${failures} unavailable`);}}}
await Promise.all(Array.from({length:6},worker));writeFileSync(join(dest,'index.json'),JSON.stringify(index));writeFileSync(join(dest,'legacy-item-provenance.json'),JSON.stringify({source:'Wowhead public item tooltip metadata and ZAM icon CDN',metadata:'https://nether.wowhead.com/tooltip/item/{id}?dataEnv=1&locale=0',artwork:'https://wow.zamimg.com/images/wow/icons/large/{icon}.jpg',copyright:'World of Warcraft artwork © Blizzard Entertainment; served by Wowhead/ZAM. Artwork is not covered by the SimLabs code license.',extractedAt:new Date().toISOString(),items:Object.keys(index).length,unavailable:failures},null,2));console.log(`Artwork cache complete: ${Object.keys(index).length} item IDs; ${failures} unavailable.`);
