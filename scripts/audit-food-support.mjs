// Historical entry point. The audit now covers every seasonal consumable category.
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
import {createHash} from 'node:crypto';
import {buildInput,parseProfile,CONSUMABLES} from '../src/core/profile.mjs';
import {mergeSeasonalConsumables} from './seasonal-consumables.mjs';

const root=resolve(import.meta.dirname,'..');
const data=join(root,'resources/data');
const path=join(data,'customization.json');
const catalog=JSON.parse(readFileSync(path));
const manifest=JSON.parse(readFileSync(join(root,'resources/engine/manifest.json')));
const engine=join(root,'resources/engine',manifest.entrypoint);
const engineSha256=createHash('sha256').update(readFileSync(engine)).digest('hex');
if(engineSha256!==manifest.sha256 || catalog.engineCommit!==manifest.commit)throw Error('The installed engine and catalog must match the pinned build.');
const dir=join(root,'.test-output/consumable-audit-'+Date.now());
mkdirSync(dir,{recursive:true});
const fixtures=join(root,'upstream/simc/profiles/MID2');
const profiles=new Map();
for(const name of readdirSync(fixtures).filter(name=>name.endsWith('.simc'))){
  const profile=readFileSync(join(fixtures,name),'utf8');
  const actor=parseProfile(profile);
  profiles.set(actor.class+'_'+actor.spec,profile);
}
const warrior=readFileSync(join(root,'resources/examples/warrior.simc'),'utf8');
const disabled=Object.fromEntries(CONSUMABLES.map(kind=>[kind,false]));
let sequence=0;
async function simulate(profile,ptr,consumables){
  // Live talent hashes can reference nodes absent in the next PTR tree.
  // Test consumable initialization independently from talent imports.
  if(ptr)profile=profile.replace(/^(?:(?:talents|omnium_talents)=|actions(?:\.[\w]+)?\+?=).*$/gm,'')+'\nactions.precombat=snapshot_stats\nactions=potion\nactions+=/wait,sec=1\n';
  const file=join(dir,'input-'+(++sequence)+'.simc');
  writeFileSync(file,buildInput(profile,{ptr,iterations:2,targetError:0,fightLength:5,threads:1,consumables},'quick'));
  try {
    await run(engine,[file,'threads=1','strict_parsing=1','output='+file+'.log'],{cwd:dir,encoding:'utf8',timeout:20000,windowsHide:true});
    return true;
  }catch(error){
    if(/Invalid consumable|Invalid temporary enchant|Unable to find consumable/i.test(error.stderr+' '+error.stdout))return false;
    throw error;
  }
}

const pending=[];
function verify(target,profile,choices){
  for(const mode of ['live','ptr'])pending.push(async()=>{target[mode]=await simulate(profile,mode==='ptr',choices)});
}

const support={engineCommit:manifest.commit,engineSha256,tokens:{},defaults:{}};
catalog.consumables=mergeSeasonalConsumables(catalog.consumables);
for(const item of catalog.consumables.filter(item=>item.expansion===catalog.maxExpansion)){
  const key=item.kind+':'+item.token;
  if(!support.tokens[key]){
    const conditional=item.token.includes(',if=');
    const spec=Object.keys(catalog.defaults).find(spec=>catalog.defaults[spec][item.kind]===item.token);
    const sample=conditional?profiles.get(spec):item.token.includes('shots')?profiles.get('hunter_marksmanship'):warrior;
    if(!sample)throw Error('Missing fixture for '+key);
    const choices={...disabled,[item.kind]:item.token};
    verify(support.tokens[key]={},sample,choices);
  }
  item.engineSupport=support.tokens[key];
}

for(const [spec,choices] of Object.entries(catalog.defaults)){
  const profile=profiles.get(spec);
  if(!profile)throw Error('Missing default fixture for '+spec);
  verify(support.defaults[spec]={},profile,choices);
}

await Promise.all(Array.from({length:5},async()=>{while(pending.length)await pending.shift()();}));
const report=JSON.stringify(support,null,2)+'\n';
writeFileSync(path,JSON.stringify(catalog));
writeFileSync(join(data,'consumable-support.json'),report);
writeFileSync(join(dir,'result.json'),report);
console.log('Consumable audit evidence: '+dir);
