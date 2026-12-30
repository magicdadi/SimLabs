import {ArtworkService} from '../src/main/artwork.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const [name,realm,region='eu']=process.argv.slice(2);
if(!name||!realm)throw Error('Usage: node scripts/check-public-portrait.mjs <character> <realm> [region]');
const out=resolve('.test-output/live-portrait-'+Date.now());mkdirSync(out,{recursive:true});let requests=0;
const identity={name,realm,region,alias:'public-portrait-check',remember:true},service=new ArtworkService({dataDir:out,resourcesDir:resolve('resources'),fetchImpl:(...args)=>{requests++;return fetch(...args);}});
const result=await service.portrait(identity);if(!result?.image){writeFileSync(join(out,'result.json'),JSON.stringify({passed:false,identity,requests,reason:'The public source did not return a usable portrait at this time.'},null,2));throw Error('No public portrait available: '+out);}
const restarted=new ArtworkService({dataDir:out,resourcesDir:resolve('resources'),getSettings:()=>({onlineArtwork:false}),fetchImpl:()=>{throw Error('Offline cache must not fetch');}});const offline=await restarted.portrait({name,alias:identity.alias});assert.equal(offline.image,result.image);
writeFileSync(join(out,'result.json'),JSON.stringify({passed:true,identity,requests,source:result.source,fetchedAt:result.fetchedAt,offlineRestart:true},null,2));console.log(out);
