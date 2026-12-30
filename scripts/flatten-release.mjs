import {readdirSync,mkdirSync,copyFileSync,readFileSync,existsSync}from'node:fs';
import{join,basename,resolve}from'node:path';
import{createHash}from'node:crypto';
const src=resolve(process.argv[2]),out=resolve(process.argv[3]);mkdirSync(out,{recursive:true});
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
function walk(dir){for(const e of readdirSync(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())walk(p);else{const dest=join(out,basename(p));if(existsSync(dest)&&hash(dest)!==hash(p))throw Error(`Conflicting release artifact ${e.name}`);copyFileSync(p,dest);}}}walk(src);
