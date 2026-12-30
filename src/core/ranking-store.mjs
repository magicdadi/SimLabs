import {Worker} from 'node:worker_threads';

// SQLite and full-file exports run outside the UI/main event loop. Each request
// opens and closes its database, so archives never depend on a live WAL file.
export class RankingStore {
  constructor(){this.pending=new Map();this.nextId=0;this.worker=null;}
  call(path,action,payload={}){
    if(!this.worker){
      const worker=new Worker(new URL('./ranking-worker.mjs',import.meta.url));this.worker=worker;
      worker.on('message',({id,value,error})=>{const task=this.pending.get(id);if(!task)return;this.pending.delete(id);error?task.reject(Error(error)):task.resolve(value);if(!this.pending.size)worker.unref();});
      const failed=error=>{if(this.worker===worker)this.worker=null;for(const task of this.pending.values())task.reject(error);this.pending.clear();};
      worker.on('error',failed);worker.on('exit',code=>{if(this.worker===worker)failed(Error(`Ranking worker stopped (${code}). Saved measurements remain on disk.`));});worker.unref();
    }
    const id=++this.nextId;this.worker.ref();return new Promise((resolve,reject)=>{this.pending.set(id,{resolve,reject});this.worker.postMessage({id,path,action,payload});});
  }
  async close(){const worker=this.worker;this.worker=null;if(worker)await worker.terminate();for(const task of this.pending.values())task.reject(Error('Ranking storage closed.'));this.pending.clear();}
}
