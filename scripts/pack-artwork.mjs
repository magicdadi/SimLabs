import {readFileSync,readdirSync,existsSync,writeFileSync,renameSync,mkdtempSync,rmdirSync} from 'node:fs';
import {join} from 'node:path';
import {encodeArtwork,openArtwork} from '../src/main/art-pack.mjs';
const path='resources/artwork.slpack',entries=new Map();
if(existsSync(path)){
 const old=openArtwork('resources');
 for(const name of old.names())entries.set(name,old.get(name));
}
for(const [dir,prefix] of [['resources/icons',''],['public/raid-art','raid/']]){
 for(const file of readdirSync(dir).filter(f=>f.endsWith('.jpg')).sort()){
  entries.set(prefix+file.slice(0,-4),readFileSync(join(dir,file)));
 }
}
if(!entries.size)throw Error('Empty pack');
const dir=mkdtempSync('resources/.packing-'),file=join(dir,'artwork.slpack');
const encoded=encodeArtwork(entries);
writeFileSync(file,encoded);
const check=openArtwork(dir);
let total=0;
for(const [name,bytes] of entries){
 if(!check.get(name)?.equals(bytes))throw Error('Mismatch '+name);
 total+=bytes.length;
}
renameSync(file,path);rmdirSync(dir);
console.log({verified:entries.size,total,packed:encoded.length});
