import {ZipFile} from 'yazl';
import {createWriteStream} from 'node:fs';
import {opendir,rename,rm} from 'node:fs/promises';
import {join,relative,resolve,isAbsolute} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {randomUUID} from 'node:crypto';

// Read file contents lazily and let stream backpressure bound the buffers.
// yazl automatically writes ZIP64 records for large files/archives.
export async function archiveDirectory(directory,destination){
 const root=resolve(directory),target=resolve(destination),inside=relative(root,target);
 if(!inside||(!inside.startsWith('..')&&!isAbsolute(inside)))throw Error('Save the archive outside its simulation data folder.');
 const temp=target+'.'+randomUUID()+'.simlabs-tmp',zip=new ZipFile();
 const output=createWriteStream(temp,{flags:'wx'});zip.on('error',error=>zip.outputStream.destroy(error));
 const completion=pipeline(zip.outputStream,output);completion.catch(()=>{});
 async function walk(path){const dir=await opendir(path);for await(const entry of dir){const file=join(path,entry.name);if(entry.isDirectory())await walk(file);else if(entry.isFile())zip.addFile(file,relative(root,file),{compressionLevel:3});}}
 try{await walk(root);zip.end();await completion;await rename(temp,target);}
 catch(error){zip.outputStream.destroy(error);await completion.catch(()=>{});await rm(temp,{force:true});throw error;}
}
