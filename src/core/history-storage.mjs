import {lstat,readdir} from 'node:fs/promises';
import {join} from 'node:path';

// Measure logical bytes only. Never follow links into another report or the
// user's filesystem. A failed read stays unknown instead of showing zero.
async function folderBytes(path){
  const info=await lstat(path);
  if(info.isSymbolicLink())return 0;
  if(info.isFile())return info.size;
  if(!info.isDirectory())return 0;
  let bytes=0;
  for(const name of await readdir(path))bytes+=await folderBytes(join(path,name));
  return bytes;
}

export async function historyStorage(service){
  const ids=[...service.jobs.keys()];
  const rows=[];
  async function worker(){
    while(ids.length){
      const id=ids.pop();
      try{rows.push([id,await folderBytes(service.jobDirectory(id))]);}
      catch{rows.push([id,null]);}
    }
  }
  await Promise.all(Array.from({length:4},worker));
  return Object.fromEntries(rows);
}

export function historyRequest(job,shortlist=false){
  if(!shortlist)return job.request;
  if(job.request.type!=='topgear')throw Error('Fast shortlist requires a Top Gear run.');
  return {...job.request,strategy:{screen:true,shortlist:true,screenIterations:200,finalists:100}};
}
