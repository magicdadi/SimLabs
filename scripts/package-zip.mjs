import {ZipFile} from 'yazl';
import {createWriteStream,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';

export class PackageZip {
  zip=new ZipFile();
  addLocalFolder(dir,prefix='',include=()=>true){
    for(const file of readdirSync(dir,{withFileTypes:true})){
      const path=join(dir,file.name),name=prefix?prefix+'/'+file.name:file.name;
      if(file.isDirectory())this.addLocalFolder(path,name,include);
      else if(file.isFile()&&include(name))this.zip.addFile(path,name);
    }
  }
  addLocalFile(path,name){this.zip.addFile(path,name);}
  async writeZip(path){
    this.zip.on('error',err=>this.zip.outputStream.destroy(err));
    const done=pipeline(this.zip.outputStream,createWriteStream(path));
    this.zip.end();
    await done;
  }
}
