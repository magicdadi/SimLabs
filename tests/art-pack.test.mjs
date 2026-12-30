import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {encodeArtwork,openArtwork} from '../src/main/art-pack.mjs';

test('every packaged icon matches the original manifest and all raid images resolve',()=>{
 const pack=openArtwork('resources');
 const hashes=JSON.parse(readFileSync('resources/icons/image-sha256.json'));
 for(const [name,hash] of Object.entries(hashes)){
  assert.equal(createHash('sha256').update(pack.get(name)).digest('hex'),hash,name);
 }
 for(const name of ['abyss','grotto','dreamrift','march','dice','kithix','sporefall','voidspire']){
  assert.equal(pack.get('raid/'+name).readUInt16BE(),0xffd8);
 }
 assert.equal(pack.get('../unknown'),null);
});
test('modified artwork and index fail authentication',()=>{
 const dir=mkdtempSync(join(tmpdir(),'simlabs-art-')),file=join(dir,'artwork.slpack');
 try{
  const buf=encodeArtwork([['icon',Buffer.from('example')]]);
  buf[buf.length-1]^=1;
  writeFileSync(file,buf);
  assert.throws(()=>openArtwork(dir).get('icon'));
  buf[25]^=1;
  writeFileSync(file,buf);
  assert.throws(()=>openArtwork(dir));
 }finally{unlinkSync(file);rmdirSync(dir);}
});
