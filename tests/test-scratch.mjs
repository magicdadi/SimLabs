import {existsSync,lstatSync,mkdirSync,mkdtempSync,realpathSync,rmSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';

export function createTestScratch(prefix){
  const output=resolve('.test-output');
  mkdirSync(output,{recursive:true});
  if(lstatSync(output).isSymbolicLink())throw Error('Test output must be a local directory.');
  const root=realpathSync(output);
  const path=mkdtempSync(join(root,prefix+'-'));
  return {path,remove(){
    if(!existsSync(path))return;
    const target=realpathSync(path);
    if(target!==path||dirname(target)!==root||lstatSync(path).isSymbolicLink()){
      throw Error('Test fixture moved outside its original location.');
    }
    rmSync(target,{recursive:true,force:true,maxRetries:4,retryDelay:100});
  }};
}
