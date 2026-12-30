const gameBuild=JSON.parse(readFileSync('resources/engine/manifest.json','utf8')).gameVersion;
import{consumableToken}from'../src/core/consumables.mjs';
import{mergeSeasonalConsumables}from'./seasonal-consumables.mjs';
import{readFileSync,writeFileSync}from'node:fs';

import{join,resolve}from'node:path';

import{parseCsv}from'./vendor/csv.mjs';

const root=resolve(import.meta.dirname,'..'),src=join(root,'upstream/simc/engine/dbc/generated');

const items=JSON.parse(readFileSync(join(root,'resources/data/items.json')));

function fields(line){let quote=false,depth=0,start=0,out=[];for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'&&line[i-1]!=='\\')quote=!quote;if(!quote){if(c==='{')depth++;if(c==='}')depth--;if(c===','&&depth===0){out.push(line.slice(start,i).trim());start=i+1;}}}out.push(line.slice(start).trim());return out;}

const itemText=readFileSync(join(src,'item_data.inc'),'utf8');

const extras={};for(const line of itemText.split('\n'))if(/^\s*\{ "/.test(line)){const f=fields(line.trim().replace(/^\{\s*/,'').replace(/\s*\},?\s*$/,''));if(items[+f[1]])extras[+f[1]]={gemProperty:+f[22],rank:+f[27]};}

const names=new Map([...readFileSync(join(src,'spell_item_enchantment.inc'),'utf8').matchAll(/^\s*\{\s*(\d+),.*?,\s*"((?:[^"\\]|\\.)*)"\s*\},/gm)].map(m=>[+m[1],JSON.parse('"'+m[2]+'"').replace(/\|[AT]:[^|]*\|[at]/g,'').replace(/\|c[0-9a-f]{8}|\|r/gi,'').trim()]));

const properties=new Map([...readFileSync(join(src,'gem_data.inc'),'utf8').matchAll(/^\s*\{\s*(\d+),\s*(\d+),\s*(0x[\da-f]+),[^\n]*\/\/([^\r\n]*)/gm)].map(m=>[+m[1],{enchantId:+m[2],socketMask:Number(m[3]),description:m[4].trim()}]));

const enchants=[...readFileSync(join(src,'permanent_enchant.inc'),'utf8').matchAll(/\{\s*(\d+),\s*(\d+),\s*(\d+),\s*(0x[\da-f]+),\s*(0x[\da-f]+),\s*"([^"]+)"/g)].map(m=>({id:+m[1],rank:+m[2],itemClass:+m[3],inventoryMask:Number(m[4]),subclassMask:Number(m[5]),token:m[6],name:names.get(+m[1])?.replace(/\$k\d+/g,'scaling stat')||m[6].replaceAll('_',' ')}));

const maxExpansion=Math.max(...Object.values(items).map(i=>i.expansion||0));

const concise=i=>({id:i.id,name:i.name,quality:i.quality,expansion:i.expansion,rank:extras[i.id]?.rank||0});

const gems=Object.values(items).filter(i=>i.classId===3&&i.subclassId!==11&&extras[i.id]?.gemProperty).map(i=>({...concise(i),...(properties.get(extras[i.id]?.gemProperty)||{})}));

const token=i=>consumableToken(i.name,extras[i.id]?.rank||0);
let consumables=Object.values(items).filter(i=>i.classId===0&&[1,3,5].includes(i.subclassId)).map(i=>({...concise(i),kind:({1:'potion',3:'flask',5:'food'})[i.subclassId],token:token(i)}));

const defaults=JSON.parse(readFileSync(join(root,'resources/data/consumables.json')));

for(const kind of ['augmentation','temporary_enchant'])for(const value of new Set(Object.values(defaults).map(d=>d[kind]).filter(Boolean)))consumables.push({id:null,name:value.replaceAll('_',' '),kind,token:value,expansion:maxExpansion,rank:0});

consumables=mergeSeasonalConsumables(consumables);
const support=JSON.parse(readFileSync(join(root,'resources/data/consumable-support.json')));
if(support.engineCommit===JSON.parse(readFileSync(join(root,'resources/engine/manifest.json'))).commit)for(const item of consumables){
  const modes=support.tokens?.[item.kind+':'+item.token]||support.foods?.[item.id];
  if(modes)item.engineSupport=modes;
}
const tier=Object.values(items).filter(i=>i.setId&&i.expansion===maxExpansion).map(i=>({...concise(i),setId:i.setId,invType:i.invType,allowableClass:i.allowableClass,classId:i.classId,subclassId:i.subclassId}));

const sparse=parseCsv(readFileSync(join(root,'upstream/wago/ItemSparse-'+gameBuild+'.csv'),'utf8'),['ID','Display_lang']);

const byName=new Map();for(const row of sparse){const n=row.Display_lang?.replace(/[’']/g,'').toLowerCase();if(n&&!byName.has(n))byName.set(n,+row.ID);}

for(const enchant of enchants){const name=enchant.name.replace(/\s*\|.*$/,'').replace(/[’']/g,'').toLowerCase();enchant.itemId=byName.get(name)||null;}

const setNames={};for(const m of readFileSync(join(src,'item_set_bonus.inc'),'utf8').matchAll(/\{\s*"([^"]+)"\s*,\s*"[^"]*"\s*,\s*"[^"]*"\s*,\s*\d+,\s*(\d+),/g))setNames[m[2]]=m[1];

const output={setNames,schemaVersion:1,engineCommit:JSON.parse(readFileSync(join(root,'resources/engine/manifest.json'))).commit,maxExpansion,gems,enchants,consumables,tier,enchantNames:Object.fromEntries(names),itemNames:Object.fromEntries(gems.map(i=>[i.id,i.name])),defaults};

writeFileSync(join(root,'resources/data/customization.json'),JSON.stringify(output));console.log(`Customization: ${gems.length} gems, ${enchants.length} enchants, ${consumables.length} consumables, ${tier.length} tier items.`);

