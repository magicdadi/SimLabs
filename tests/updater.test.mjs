import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync,sign } from 'node:crypto';
import { readFileSync,writeFileSync,mkdirSync,existsSync,copyFileSync } from 'node:fs';
import { join,resolve } from 'node:path';
import {ZipFile} from 'yazl';
import {buffer as collect} from 'node:stream/consumers';
async function fixture(entries){
 const zip=new ZipFile();
 for(const [name,data,mode] of entries)zip.addBuffer(data,name,{mode});
 zip.end();
 return collect(zip.outputStream);
}
import { verifyManifest,sha256,trustedUrl,safeRelativePath,extractZipSafe,download,assertArtifactCompatible } from '../src/updater/security.mjs';
import { UpdateManager } from '../src/updater/manager.mjs';
import {createTestScratch} from './test-scratch.mjs';

const scratch=createTestScratch('updates'),testRoot=scratch.path,realResources=resolve('resources');
test.after(scratch.remove);
const {publicKey,privateKey}=generateKeyPairSync('ed25519');const publicKeys={test:publicKey.export({type:'spki',format:'pem'})};
const baseManifest=JSON.parse(readFileSync('resources/engine/manifest.json'));
const dataset=JSON.parse(readFileSync('resources/data/loot.json'));
const binary=readFileSync(join(realResources,'engine',baseManifest.entrypoint));
const previousEngine=process.env.SIMLABS_PREVIOUS_ENGINE||resolve('upstream/simc-previous-build/Release/simc.exe');
const hasPrevious=existsSync(previousEngine)&&sha256(readFileSync(previousEngine))!==sha256(binary);
const archive=await fixture([[baseManifest.entrypoint,binary]]);
const artifact={version:baseManifest.version+'-fixture',channel:'recommended',platform:process.platform,arch:process.arch,url:'https://github.com/fixture/engine.zip',sha256:sha256(archive),size:archive.length,format:'zip',minAppVersion:'0.1.0',entrypoint:baseManifest.entrypoint,commit:baseManifest.commit,patch:baseManifest.patch,supportedPatches:[baseManifest.patch]};
const newData={...dataset,patch:baseManifest.patch,requiredEnginePatch:baseManifest.patch,engineCommit:baseManifest.commit,version:dataset.version+'-fixture'};const dataBytes=Buffer.from(JSON.stringify(newData));
const dataArtifact={version:newData.version,channel:'recommended',platform:'any',arch:'any',url:'https://github.com/fixture/data.json',sha256:sha256(dataBytes),size:dataBytes.length,format:'json',minAppVersion:'0.1.0',requiredEnginePatch:baseManifest.patch};
function signed(components,changes={}){const payload=Buffer.from(JSON.stringify({schemaVersion:1,generatedAt:new Date().toISOString(),expiresAt:new Date(Date.now()+86400000).toISOString(),components:{app:[],engine:[],data:[],...components},...changes}));return {keyId:'test',payload:payload.toString('base64'),signature:sign(null,payload,privateKey).toString('base64')};}
let sequence=0;
function manager({components={engine:[artifact],data:[dataArtifact]},transform,failArtifact=false,busy=()=>false}={}){
  const dir=join(testRoot,String(++sequence)),resources=join(dir,'resources');mkdirSync(join(resources,'engine'),{recursive:true});mkdirSync(join(resources,'data'),{recursive:true});mkdirSync(join(resources,'examples'),{recursive:true});
  // When available, use the separately compiled preceding official commit as the installed engine.
  // Otherwise the same real binary with test metadata exercises staging, not a two-version upgrade.
  copyFileSync(hasPrevious?previousEngine:join(realResources,'engine',baseManifest.entrypoint),join(resources,'engine',baseManifest.entrypoint));
  writeFileSync(join(resources,'engine','manifest.json'),JSON.stringify({...baseManifest,commit:hasPrevious?'30c4b061f2103132a34952d80c963303b82bf368':'0000000000000000000000000000000000000000'}));
  writeFileSync(join(resources,'data','loot.json'),JSON.stringify(dataset));copyFileSync(join(realResources,'examples','warrior.simc'),join(resources,'examples','warrior.simc'));
  writeFileSync(join(resources,'update-config.json'),JSON.stringify({manifestUrl:'https://github.com/fixture/manifest.json',publicKeys,allowedHosts:['github.com','api.github.com']}));
  let settings={autoCheck:false,channel:'recommended',keepEngines:2};
  const envelope=signed(components);
  const fetchImpl=async url=>{if(url.endsWith('/manifest.json'))return new Response(JSON.stringify(envelope));if(failArtifact)throw Error('network unavailable');if(url.endsWith('engine.zip'))return new Response(transform?transform(archive):archive);if(url.endsWith('data.json'))return new Response(dataBytes);return new Response('{}',{status:404});};
  const value=new UpdateManager({dataDir:join(dir,'user'),resourcesDir:resources,appVersion:'0.1.0',getSettings:()=>settings,isBusy:busy,fetchImpl});
  value.testSettings=settings;return value;
}
test('Signed manifests reject tampering, unknown keys, replay and expiry',()=>{const e=signed({});assert.equal(verifyManifest(e,publicKeys).schemaVersion,1);assert.throws(()=>verifyManifest({...e,payload:Buffer.from('{}').toString('base64')},publicKeys),/signature/);assert.throws(()=>verifyManifest({...e,keyId:'unknown'},publicKeys),/untrusted/);assert.throws(()=>verifyManifest(signed({},{generatedAt:'2000-01-01',expiresAt:'2000-01-02'}),publicKeys),/expired/);assert.throws(()=>verifyManifest(e,publicKeys,{previousGeneratedAt:new Date(Date.now()+86400000).toISOString()}),/older/);});
test('HTTPS origin restrictions, traversal and platform/app mismatches are rejected',()=>{for(const url of ['http://github.com/a','https://github.com.evil.test/a','https://github.com@evil.test/a','https://localhost/a'])assert.throws(()=>trustedUrl(url));for(const path of ['../evil','C:/evil','a/../b','a\\b','a:stream','CON','dir/name.'])assert.throws(()=>safeRelativePath(path));assert.throws(()=>assertArtifactCompatible({...artifact,platform:process.platform==='win32'?'linux':'win32'},{appVersion:'0.1.0'}),/platform/);assert.throws(()=>assertArtifactCompatible({...artifact,minAppVersion:'9.0.0'},{appVersion:'0.1.0'}),/incompatible/);});
test('Unsafe redirects and wrong declared download sizes fail',async()=>{await assert.rejects(download('https://github.com/a',{fetchImpl:async()=>new Response(null,{status:302,headers:{location:'http://localhost/private'}})}),/HTTPS/);await assert.rejects(download('https://github.com/a',{expectedSize:5,fetchImpl:async()=>new Response('x')}),/Incomplete/);});
test('Archive extraction rejects symlinks, duplicate-case names and excessive expansion',async()=>{
 const x=Buffer.from('x');
 await assert.rejects(extractZipSafe(await fixture([['evil',x,0o120777]]),join(testRoot,'unsafe')),/links/);
 await assert.rejects(extractZipSafe(await fixture([['A',x],['a',x]]),join(testRoot,'duplicate')),/colliding/);
 await assert.rejects(extractZipSafe(archive,join(testRoot,'too-large'),{maxExpandedBytes:1024}),/size limit/);
});
test('Update All installs a signed real engine fixture and actual loot data, then rollback preserves history',async()=>{const m=manager();const previous=m.getEngine().path;mkdirSync(join(m.dataDir,'jobs'),{recursive:true});writeFileSync(join(m.dataDir,'jobs','keep.txt'),'history');const status=await m.check();assert.equal(status.engine.status,'Update available');const result=await m.install('all');assert.deepEqual(result.installed,['engine','data']);assert.notEqual(m.getEngine().path,previous);assert.equal(m.getEngine().commit,baseManifest.commit);assert.ok(m.getEngine().dps>0);assert.equal(JSON.parse(readFileSync(m.getDataPath())).version,newData.version);await m.rollback();assert.equal(m.getEngine().path,previous);assert.equal(readFileSync(join(m.dataDir,'jobs','keep.txt'),'utf8'),'history');});
test('Failed downloads and tampered bytes preserve the active engine and dataset',async()=>{for(const options of [{failArtifact:true},{transform:bytes=>Buffer.concat([Buffer.from([bytes[0]^1]),bytes.subarray(1)])}]){const m=manager(options);const previous=m.getEngine().path;await m.check();await assert.rejects(m.install('all'));assert.equal(m.getEngine().path,previous);assert.equal(JSON.parse(readFileSync(m.getDataPath())).version,dataset.version);}});
test('Engine validation failure rolls back without activating any staged components',async()=>{const m=manager({components:{engine:[{...artifact,patch:'0.0.0',supportedPatches:['0.0.0']}],data:[]}});const previous=m.getEngine().path;await m.check();await assert.rejects(m.install('engine'),/patch/);assert.equal(m.getEngine().path,previous);assert.equal(m.status().engine.status,'Verification failed');});
test('Busy simulations block installation; channels and offline status remain distinct',async()=>{const m=manager({busy:()=>true,components:{engine:[artifact,{...artifact,channel:'nightly',version:artifact.version+'-nightly'}]}});await m.check();await assert.rejects(m.install('all'),/active simulations/);m.testSettings.channel='nightly';await m.check();assert.equal(m.status().engine.channel,'nightly');assert.equal(m.status().engine.latest,artifact.version+'-nightly');m.fetchImpl=async()=>{throw Error('network unavailable');};await m.check();assert.equal(m.status().engine.status,'Offline');assert.ok(existsSync(m.getEngine().path));assert.notEqual(m.status().summary,'All components current');});
test('Automatic checks start at launch and repeat on the configured interval',t=>{t.mock.timers.enable({apis:['setTimeout','setInterval']});const m=manager();m.testSettings.autoCheck=true;m.testSettings.checkHours=24;let checks=0;m.check=async()=>{checks++;};m.start();t.mock.timers.tick(1500);assert.equal(checks,1);t.mock.timers.tick(24*3600000);assert.equal(checks,2);m.stop();t.mock.timers.tick(24*3600000);assert.equal(checks,2);});
test('Distinct authentic previous engine fixture is available for the upgrade path',{skip:!hasPrevious},()=>{assert.notEqual(sha256(readFileSync(previousEngine)),sha256(binary));console.log('Upgrade fixture: authentic 30c4b061f2103132a34952d80c963303b82bf368 -> 710c2408bfd3ae4df71b8cd55cdf01f63fd6c926');});


test('Unconfigured publication is an explicit manual-update state and installation safely skips',async()=>{const m=manager();m.config={manifestUrl:null,publicKeys:{}};m.fetchImpl=async()=>{throw Error('network unavailable');};const previous=m.getEngine().path,status=await m.check();assert.equal(status.configured,false);assert.equal(status.summary,'Manual updates');assert.equal(status.app.status,'Manual update');const result=await m.install('all');assert.equal(result.skipped,true);assert.equal(result.reason,'unconfigured');assert.deepEqual(result.installed,[]);assert.equal(m.getEngine().path,previous);assert.equal(m.info.busy,false);});
