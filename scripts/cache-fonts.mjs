import{mkdirSync,writeFileSync}from'node:fs';
import{resolve,join}from'node:path';
const root=resolve(import.meta.dirname,'..'),dest=join(root,'src/renderer/assets/fonts');mkdirSync(dest,{recursive:true});
for(const file of ['Lato-Regular.ttf','Lato-Bold.ttf','Lato-Black.ttf','OFL.txt']){const url=`https://raw.githubusercontent.com/google/fonts/main/ofl/lato/${file}`;const r=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(`${file}: HTTP ${r.status}`);writeFileSync(join(file==='OFL.txt'?join(root,'resources/licenses'):dest,file==='OFL.txt'?'Lato-OFL.txt':file),Buffer.from(await r.arrayBuffer()));}console.log('Bundled Lato font family and SIL Open Font License.');
