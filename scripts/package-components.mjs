import {readFileSync,writeFileSync,mkdirSync,readdirSync,statSync,copyFileSync}from'node:fs';
import{join,resolve}from'node:path';
import{createHash}from'node:crypto';
import {PackageZip} from './package-zip.mjs';
const root=resolve(import.meta.dirname,'..'),out=join(root,'release/components');mkdirSync(out,{recursive:true});
const manifest=JSON.parse(readFileSync(join(root,'resources/engine/manifest.json'))),pkg=JSON.parse(readFileSync(join(root,'package.json'))),dataset=JSON.parse(readFileSync(join(root,'resources/data/loot.json')));
const zip=new PackageZip();zip.addLocalFolder(join(root,'resources/engine'));zip.addLocalFolder(join(root,'resources/licenses'),'licenses');zip.addLocalFolder(join(root,'resources/source'),'source');
const engineName=`engine-${process.platform}-${process.arch}-${manifest.commit.slice(0,7)}.zip`;await zip.writeZip(join(out,engineName));
const dataName=`data-${dataset.version}.json`;writeFileSync(join(out,dataName),JSON.stringify({...dataset,itemDefinitions:JSON.parse(readFileSync(join(root,'resources/data/items.json'))),customization:JSON.parse(readFileSync(join(root,'resources/data/customization.json'))),tooltips:JSON.parse(readFileSync(join(root,'resources/data/tooltips.json')))}));
const info=(name,component,details)=>({component,file:name,version:component==='engine'?`${manifest.version}-${manifest.commit.slice(0,7)}`:dataset.version,channel:process.env.SIMLABS_CHANNEL||'recommended',platform:component==='data'?'any':process.platform,arch:component==='data'?'any':process.arch,format:component==='data'?'json':'zip',size:statSync(join(out,name)).size,sha256:createHash('sha256').update(readFileSync(join(out,name))).digest('hex'),minAppVersion:pkg.version,...details});
const artifacts=[info(engineName,'engine',{commit:manifest.commit,patch:manifest.patch,supportedPatches:manifest.supportedPatches||[manifest.patch],entrypoint:manifest.entrypoint}),info(dataName,'data',{requiredEnginePatch:dataset.patch,channel:'recommended'})];
// A candidate is offered in both channels only after the native regression gate passes.
if(process.env.SIMLABS_PUBLISH_NIGHTLY==='true')artifacts.push({...artifacts[0],channel:'nightly'});
writeFileSync(join(out,`components-${process.platform}-${process.arch}.json`),JSON.stringify(artifacts,null,2));console.log(`Created ${engineName} and ${dataName}`);
