import{readFileSync,writeFileSync,readdirSync,statSync}from'node:fs';
import{join,resolve}from'node:path';
import{createHash,sign,createPrivateKey,createPublicKey}from'node:crypto';
import{verifyManifest}from'../src/updater/security.mjs';
const dir=resolve(process.argv[2]||'release/publish');
const repository=process.env.SIMLABS_PUBLIC_REPOSITORY,tag=process.env.SIMLABS_RELEASE_TAG;
if(!/^[\w.-]+\/[\w.-]+$/.test(repository||'')||!tag)throw Error('Set the actual public repository and release tag before creating update metadata.');
const privateKey=process.env.SIMLABS_UPDATE_PRIVATE_KEY,keyId=process.env.SIMLABS_UPDATE_KEY_ID;
if(!privateKey||!keyId)throw Error('A production Ed25519 signing key and key ID are required.');
const config=JSON.parse(readFileSync(resolve('resources/update-config.json')));
const derived=createPublicKey(createPrivateKey(privateKey)).export({type:'spki',format:'pem'}).trim();
if(config.publicKeys?.[keyId]?.trim()!==derived)throw Error('Release signing key does not match the public key pinned into the application.');
const names=readdirSync(dir),base=`https://github.com/${repository}/releases/download/${encodeURIComponent(tag)}/`;
const components={app:[],engine:[],data:[]};const seen=new Set();
for(const name of names.filter(n=>/^components-.*\.json$/.test(n)))for(const item of JSON.parse(readFileSync(join(dir,name)))){const key=item.file+':'+item.channel;if(seen.has(key))continue;seen.add(key);const{component,file,...rest}=item;const bytes=readFileSync(join(dir,file));if(createHash('sha256').update(bytes).digest('hex')!==rest.sha256)throw Error('Artifact changed after tests');components[component].push({...rest,url:base+encodeURIComponent(file)});}
const version=JSON.parse(readFileSync('package.json')).version;
for(const file of names){let platform,arch,format;
  if(/-windows-(x64|arm64)-setup\.exe$/.test(file)){platform='win32';arch=file.match(/-windows-(x64|arm64)/)[1];format='exe';}
  else if(/-macos-(x64|arm64)\.dmg$/.test(file)){platform='darwin';arch=file.match(/-macos-(x64|arm64)/)[1];format='dmg';}
  else if(/-linux-(x64|arm64)\.AppImage$/.test(file)){platform='linux';arch=file.match(/-linux-(x64|arm64)/)[1];format='AppImage';}
  else continue;
  const bytes=readFileSync(join(dir,file));components.app.push({version,channel:'recommended',platform,arch,format,url:base+encodeURIComponent(file),sha256:createHash('sha256').update(bytes).digest('hex'),size:bytes.length,minAppVersion:'0.1.0'});
}
if(!components.engine.length||!components.data.length)throw Error('No tested component artifacts found.');
const manifest={schemaVersion:1,generatedAt:new Date().toISOString(),expiresAt:new Date(Date.now()+30*86400000).toISOString(),currentPatch:components.data[0].requiredEnginePatch,components};
const payload=Buffer.from(JSON.stringify(manifest)),envelope={keyId,payload:payload.toString('base64'),signature:sign(null,payload,privateKey).toString('base64')};
verifyManifest(envelope,config.publicKeys);writeFileSync(join(dir,'updates.json'),JSON.stringify(envelope,null,2));
console.log('Signed tested artifacts using the application-pinned release key.');
