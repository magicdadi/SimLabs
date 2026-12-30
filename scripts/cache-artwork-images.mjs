import {openArtwork} from '../src/main/art-pack.mjs';
const packed=openArtwork('resources');
import {readFileSync,writeFileSync,existsSync,renameSync} from 'node:fs';
import {download} from '../src/updater/security.mjs';
const catalog=JSON.parse(readFileSync('resources/icons/catalog.json')),names=[...new Set([...Object.values(catalog.items),...Object.values(catalog.ptrItems),...Object.values(catalog.spells),...Object.values(catalog.ptrSpells)].filter(Boolean))].sort();
const valid=bytes=>bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217;
const queue=names.filter(name=>{if(!/^[a-z0-9_-]+$/.test(name))throw Error('Unsafe icon filename.');const path='resources/icons/'+name+'.jpg';return !packed.get(name)&&(!existsSync(path)||!valid(readFileSync(path)));});let position=0,completed=0,downloaded=0;const failures=[];
console.log(`${queue.length} missing images; ${names.length} mapped unique names.`);
const save=()=>writeFileSync('resources/icons/image-fetch.json',JSON.stringify({schemaVersion:1,engineCommit:catalog.engineCommit,checkedAt:new Date().toISOString(),source:'Blizzard icon artwork served by Wowhead/ZAM',url:'https://wow.zamimg.com/images/wow/icons/large/{icon}.jpg',mappedNames:names.length,checked:completed,downloaded,remaining:queue.length-completed,failures},null,2));
async function worker(){while(position<queue.length){const name=queue[position++],path='resources/icons/'+name+'.jpg';try{const bytes=await download(`https://wow.zamimg.com/images/wow/icons/large/${name}.jpg`,{allowedHosts:['wow.zamimg.com'],maxBytes:100000,timeoutMs:10000});if(!valid(bytes))throw Error('Invalid JPEG');writeFileSync(path+'.tmp',bytes);renameSync(path+'.tmp',path);downloaded++;}catch(e){failures.push({icon:name,error:e.message});}if(++completed%500===0){save();console.log(`${completed}/${queue.length} checked; ${failures.length} unavailable`);}}}
await Promise.all(Array.from({length:6},worker));save();console.log(JSON.stringify({completed,downloaded,failed:failures.length}));
