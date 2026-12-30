import {summary,equipment,specializations} from './fixtures/armory.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {ArmoryService,checkArmorySnapshot,armoryIdentity} from '../src/main/armory.mjs';
import {parseProfile} from '../src/core/profile.mjs';
const resourcesDir=resolve('resources'),manifest=JSON.parse(readFileSync(join(resourcesDir,'engine/manifest.json'))),engine={...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)},profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8'),parsed=parseProfile(profile);
const credentials={clientId:'fixture_client_identifier',clientSecret:'fixture_client_secret_123'};
function transport({offline=false,expired=false,missing=false}={}){return async(url,init)=>{
 const u=new URL(url);assert.equal(init.redirect,'error');assert.equal(u.searchParams.has('access_token'),false);
 if(offline)throw Error('Network unavailable');if(u.hostname==='oauth.battle.net'){assert.match(init.headers.Authorization,/^Basic /);return new Response(JSON.stringify({access_token:'fixture_bearer_token',expires_in:3600}));}
 assert.equal(u.hostname,'eu.api.blizzard.com');assert.equal(init.headers.Authorization,'Bearer fixture_bearer_token');if(expired)return new Response('{}',{status:401});if(missing)return new Response('{}',{status:404});
 return new Response(JSON.stringify(u.pathname.endsWith('/equipment')?equipment:u.pathname.endsWith('/specializations')?specializations:summary));
};}
test('Armory rejects incomplete, cross-character and missing-talent responses instead of inventing defaults',()=>{
 assert.equal(armoryIdentity({name:'Fixture',realm:'Test Realm',region:'EU'}).realm,'test-realm');assert.throws(()=>armoryIdentity({name:'../',realm:'x',region:'eu'}));assert.equal(checkArmorySnapshot(summary,equipment,specializations).equipped,16);
 assert.throws(()=>checkArmorySnapshot(summary,equipment,{}),/talent/);assert.throws(()=>checkArmorySnapshot(summary,{equipped_items:[]},specializations),/No equipped/);assert.throws(()=>checkArmorySnapshot(summary,{...equipment,character:{id:999}},specializations),/different characters/);
 const missing=structuredClone(equipment);delete missing.equipped_items[0].stats;assert.throws(()=>checkArmorySnapshot(summary,missing,specializations,{[missing.equipped_items[0].item.id]:{setId:1}}),/stat context is missing/);
});
test('Optional Armory uses native local-JSON conversion, stores no credential and reloads snapshots offline',async()=>{
 const dir=resolve('.test-output/armory-'+Date.now()),service=new ArmoryService({dataDir:dir,getEngine:()=>engine,fetchImpl:transport()}),identity={name:'Fixture',realm:'Test Realm',region:'eu'};
 assert.equal(service.status().connected,false);await assert.rejects(service.importCharacter(identity),/Connect/);await service.connect(credentials);assert.equal(service.status().connected,true);
 const result=await service.importCharacter(identity);assert.match(result.profile,/warrior=/);assert.match(result.profile,/talents=/);const imported=parseProfile(result.profile);assert.equal(imported.name,summary.name);assert.equal(imported.items.length,16);assert.equal(imported.talents,parsed.talents);for(const original of parsed.items){const item=imported.items.find(i=>i.slot===original.slot);assert.equal(item.gems||null,original.gems||null);assert.equal(item.enchant||null,original.enchant||null);}assert.equal(result.source.equippedOnly,true);
 const walk=path=>readdirSync(path,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(path,e.name)):[join(path,e.name)]);for(const file of walk(dir)){const value=readFileSync(file,'utf8');for(const secret of [credentials.clientId,credentials.clientSecret,'fixture_bearer_token'])assert.ok(!value.includes(secret),'A credential was persisted');}
 service.disconnect();const offline=new ArmoryService({dataDir:dir,getEngine:()=>engine,fetchImpl:transport({offline:true})});assert.equal(offline.cached(identity).profile,result.profile);assert.equal(offline.cached(identity).stale,true);await assert.rejects(offline.importCharacter(identity),/Connect/);
});
test('Authorization, missing-character and offline failures give safe actionable errors',async()=>{
 for(const [flags,pattern]of [[{expired:true},/authorization expired/],[{missing:true},/not found/],[{offline:true},/could not finish/]]){const service=new ArmoryService({dataDir:resolve('.test-output/armory-failure-'+Date.now()+Math.random()),getEngine:()=>engine,fetchImpl:transport()});await service.connect(credentials);service.fetchImpl=transport(flags);await assert.rejects(service.importCharacter({name:'Fixture',realm:'Realm',region:'eu'}),pattern);service.disconnect();}
});
