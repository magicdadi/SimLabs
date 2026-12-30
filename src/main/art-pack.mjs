import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {brotliCompressSync,brotliDecompressSync,constants} from 'node:zlib';
import {openSync,readSync,closeSync} from 'node:fs';
import {join} from 'node:path';
import {key} from './pack-key.mjs';

const magic=Buffer.from('SLABART1');
function seal(raw,label){
 const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(Buffer.from(label));
 const compressed=brotliCompressSync(raw,{params:{[constants.BROTLI_PARAM_QUALITY]:5}});
 return Buffer.concat([iv,cipher.update(compressed),cipher.final(),cipher.getAuthTag()]);
}
function unseal(data,label){
 const cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
 cipher.setAAD(Buffer.from(label));
 cipher.setAuthTag(data.subarray(-16));
 return brotliDecompressSync(Buffer.concat([cipher.update(data.subarray(12,-16)),cipher.final()]),{maxOutputLength:8388608});
}
export function encodeArtwork(entries){
 const id=randomBytes(16).toString('hex'), blocks=[], index=[];
 let parts=[],size=0,offset=0;
 function flush(){
  if(!parts.length)return;
  const block=seal(Buffer.concat(parts),id+'/'+offset);
  blocks.push(block);
  for(let i=index.length-parts.length;i<index.length;i++)index[i].push(block.length);
  offset+=block.length;parts=[];size=0;
 }
 for(const [name,bytes] of entries){
  if(!bytes.length||bytes.length>4194304)throw Error('Invalid artwork size '+name);
  if(size+bytes.length>65536)flush();
  index.push([name,offset,size,bytes.length]);parts.push(bytes);size+=bytes.length;
 }
 flush();
 const manifest=seal(Buffer.from(JSON.stringify({id,index})),'SLABART1');
 const length=Buffer.alloc(4);length.writeUInt32LE(manifest.length);
 return Buffer.concat([magic,length,manifest,...blocks]);
}
export function openArtwork(dir){
 const path=join(dir,'artwork.slpack');
 function read(offset,length){
  if(length<1||length>8388608)throw Error('Invalid artwork block');
  const fd=openSync(path,'r');
  try{
   const data=Buffer.alloc(length);
   if(readSync(fd,data,0,length,offset)!==length)throw Error('Incomplete artwork pack');
   return data;
  }finally{closeSync(fd);}
 }
 const header=read(0,12);
 if(!header.subarray(0,8).equals(magic))throw Error('Unknown artwork format');
 const length=header.readUInt32LE(8);
 const {id,index}=JSON.parse(unseal(read(12,length),'SLABART1'));
 const rows=new Map(index.map(row=>[row[0],row])),cache=new Map();
 return {names:()=>rows.keys(),get(name){
  const row=rows.get(name);
  if(!row)return null;
  const [,offset,start,size,len]=row;
  if(!cache.has(offset)){
   const raw=unseal(read(12+length+offset,len),id+'/'+offset);
   if(cache.size>=16)cache.delete(cache.keys().next().value);
   cache.set(offset,raw);
  }
  return cache.get(offset).subarray(start,start+size);
 }};
}
