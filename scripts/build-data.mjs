// CSV parser adapted from MIT-licensed Localbots. See resources/licenses/Localbots-LICENSE.txt.
// Journal data is a separate, explicitly incomplete catalog; SimC's embedded DBC remains authoritative.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parseCsv } from './vendor/csv.mjs';
const root=resolve(import.meta.dirname,'..'), cache=join(root,'upstream/wago'), out=join(root,'resources/data');
const src=join(root,'upstream/simc');
const versionSource=readFileSync(join(src,'engine/dbc/generated/client_data_version.inc'),'utf8');
const build=versionSource.match(/CLIENT_DATA_WOW_VERSION "([^"]+)"/)[1];
const patch=build.split('.').slice(0,3).join('.');
const commit=execFileSync('git',['-C',src,'rev-parse','HEAD'],{encoding:'utf8',windowsHide:true}).trim();
const tables=['CraftingData','Map','JournalInstance','JournalTierXInstance','JournalEncounter','JournalEncounterItem','ItemSparse','ItemLimitCategory','DungeonEncounter','ItemXBonusTree','ItemBonusTreeNode','ItemBonusListGroupEntry'];
mkdirSync(cache,{recursive:true});mkdirSync(out,{recursive:true});
if(process.argv.includes('--refresh')) for(const table of tables){
  const url=`https://wago.tools/db2/${table}/csv?build=${build}`;
  const response=await fetch(url,{headers:{'User-Agent':'SimLabs open-source data adapter'},signal:AbortSignal.timeout(120000)});
  if(!response.ok) throw Error(`${table}: HTTP ${response.status}`);
  const text=await response.text();if(!text.includes(',')||text.startsWith('<')) throw Error(`Invalid CSV: ${table}`);
  writeFileSync(join(cache,`${table}.csv`),text);
}
for(const table of tables) if(!existsSync(join(cache,`${table}.csv`))) throw Error(`Missing ${table}; run npm run data:build -- --refresh`);
const csv=(name,cols)=>parseCsv(readFileSync(join(cache,`${name}.csv`),'utf8'),cols);
const limits=new Map(csv('ItemLimitCategory').map(r=>[+r.ID,{count:+r.Quantity,flags:+r.Flags}]));
const sparseCols=['ID','LimitCategory','Flags_0','ItemSet','AllowableClass','ExpansionID'];
const sparse=new Map(csv('ItemSparse',sparseCols).map(r=>[+r.ID,r]));
function fields(line){let quoted=false,depth=0,result=[],start=0; for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'&&line[i-1]!=='\\')quoted=!quoted;if(!quoted){if(c==='{')depth++;if(c==='}')depth--;if(c===','&&depth===0){result.push(line.slice(start,i).trim());start=i+1;}}}result.push(line.slice(start).trim());return result;}
const inc=readFileSync(join(src,'engine/dbc/generated/item_data.inc'),'utf8');
const statText=inc.slice(0,inc.indexOf('__item_data_chunk0'));
const statRows=[...statText.matchAll(/^\s*\{\s*(-?\d+),\s*(\d+),\s*([\d.]+)f\s*\},/gm)].map(m=>({type:+m[1],allocation:+m[2]}));
const items={};
for(const line of inc.split('\n')){
  if(!/^\s*\{ "/.test(line))continue;
  const f=fields(line.trim().replace(/^\{\s*/,'').replace(/\s*\},?\s*$/,''));
  const id=+f[1];if(!id||f.length<27)continue;
  const meta=sparse.get(id);const limit=limits.get(+meta?.LimitCategory);
  const off=+f[17]?.match(/\[(\d+)\]/)?.[1];
  let name;try{name=JSON.parse(f[0]);}catch{continue;}
  items[id]={id,name,ilvl:+f[5],quality:+f[9],invType:+f[10],classId:+f[11],subclassId:+f[12],allowableClass:Number(f[19]),uniqueEquipped:!!(Number(f[2])&0x80000),limitCategory:+meta?.LimitCategory||null,limitCount:limit?.count||null,limitFlags:limit?.flags||null,socketBonus:+f[23]||null,setId:+f[24]||null,expansion:+meta?.ExpansionID||null,stats:Number.isFinite(off)?statRows.slice(off,off+(+f[18])).map(s=>s.type):[],statAllocations:Number.isFinite(off)?statRows.slice(off,off+(+f[18])):[],sockets:f[21]?.match(/\d+/g)?.map(Number)||[]};
}
const slots={1:'head',2:'neck',3:'shoulder',5:'chest',20:'chest',6:'waist',7:'legs',8:'feet',9:'wrist',10:'hands',11:'finger1',12:'trinket1',16:'back',13:'main_hand',21:'main_hand',17:'main_hand',15:'main_hand',26:'main_hand',22:'off_hand',23:'off_hand',14:'off_hand'};
const instanceMap=new Map(csv('JournalInstance',['ID','Name_lang','Flags','MapID']).map(r=>[+r.ID,r]));
const mapTypes=new Map(csv('Map',['ID','InstanceType']).map(r=>[+r.ID,+r.InstanceType]));
const current=new Set(csv('JournalTierXInstance').filter(r=>+r.JournalTierID===505).map(r=>+r.JournalInstanceID));
const encounters=new Map(csv('JournalEncounter',['ID','Name_lang','JournalInstanceID','DungeonEncounterID']).map(r=>[+r.ID,r]));
const seq=new Map(csv('DungeonEncounter',['ID','ItemSequenceLevel']).map(r=>[+r.ID,+r.ItemSequenceLevel]));
const trees=new Map();for(const r of csv('ItemXBonusTree')){const id=+r.ItemID;trees.set(id,[...(trees.get(id)||[]),+r.ItemBonusTreeID]);}
const nodes=new Map();for(const r of csv('ItemBonusTreeNode',['ItemContext','ChildItemBonusTreeID','ChildItemBonusListGroupID','MinMythicPlusLevel','MaxMythicPlusLevel','ParentItemBonusTreeID'])){const id=+r.ParentItemBonusTreeID;nodes.set(id,[...(nodes.get(id)||[]),r]);}
const step=new Map(csv('ItemBonusListGroupEntry').map(r=>[`${r.ItemBonusListGroupID}:${r.SequenceValue}`,+r.ItemBonusListID]));
function bonusFor(id,context,sequence){const seen=new Set();let group;function walk(tree){if(seen.has(tree))return;seen.add(tree);for(const n of nodes.get(tree)||[]){if(+n.ItemContext===context&&+n.ChildItemBonusListGroupID&&!+n.MinMythicPlusLevel&&!+n.MaxMythicPlusLevel)group=+n.ChildItemBonusListGroupID;if(+n.ChildItemBonusTreeID)walk(+n.ChildItemBonusTreeID);}}for(const t of trees.get(id)||[])walk(t);return step.get(`${group}:${sequence+1}`);}
const season=JSON.parse(readFileSync(join(root,'resources/data/season.json'),'utf8'));
const loot=[];const used=new Set();
for(const row of csv('JournalEncounterItem')){
  const encounter=encounters.get(+row.JournalEncounterID),item=items[+row.ItemID];
  if(!encounter||!current.has(+encounter.JournalInstanceID)||!item||!slots[item.invType]||item.quality<3)continue;
  const instance=instanceMap.get(+encounter.JournalInstanceID);if(!instance)continue;
  const sourceKind=(+instance.Flags&2)?'worldboss':mapTypes.get(+instance.MapID)===2?'raid':mapTypes.get(+instance.MapID)===1?'dungeon':'outdoor';
  const slot=slots[item.invType];
  const variants=sourceKind==='raid'?Object.entries({LFR:4,Normal:3,Heroic:5,Mythic:6}).map(([difficulty,context])=>({difficulty,bonusId:bonusFor(item.id,context,seq.get(+encounter.DungeonEncounterID)||0)})).filter(v=>v.bonusId):[];
  if(!variants.length)variants.push({difficulty:'Base item (choose level)',bonusId:null});
  for(const v of variants){const key=`${item.id}:${encounter.ID}:${v.difficulty}`;if(used.has(key))continue;used.add(key);loot.push({...item,key,slot,line:`${slot}=,id=${item.id}${v.bonusId?`,bonus_id=${v.bonusId}`:''}`,source:instance.Name_lang,sourceKind,instanceId:+instance.ID,boss:encounter.Name_lang,difficulty:v.difficulty,bonusId:v.bonusId,ilvl:v.bonusId?null:item.ilvl,baseIlvl:item.ilvl,levelPolicy:v.bonusId?'Native engine resolves DB2 difficulty bonus':'Base DB2 level; choose a reward item level explicitly'});}
}
const delve=JSON.parse(readFileSync(join(root,'upstream/localbots/data/delve-loot.json'),'utf8'));
for(const r of delve.items){const item=items[r.id]||Object.values(items).find(i=>i.name===r.name);if(!item||!slots[item.invType])continue;loot.push({...item,key:`delve:${item.id}`,slot:slots[item.invType],line:`${slots[item.invType]}=,id=${item.id}`,source:'Midnight delves (curated pool)',sourceKind:'delves',boss:'Delve rewards',difficulty:'Base item (choose level)',levelPolicy:'Base DB2 level; choose a reward item level explicitly'});}
const metadata={schemaVersion:1,version:`${build}-${commit.slice(0,7)}-2`,patch,build,season:season.season,extractedAt:new Date().toISOString(),source:`Wago DB2 ${build}; SimulationCraft ${commit}; MIT Localbots curated delves`,verified:false,notice:'Incomplete offline snapshot. Current-season journal flags can include gated or older sources. Raid difficulty bonus trees are extracted from DB2; verify availability in game. Dungeon/vault reward levels use a curated seasonal table and remain unverified. This catalog does not update the engine’s embedded game data.',engineCommit:commit,requiredEnginePatch:patch,sources:tables.map(t=>({table:t,url:`https://wago.tools/db2/${t}/csv?build=${build}`,sha256:createHash('sha256').update(readFileSync(join(cache,`${t}.csv`))).digest('hex')}))};
writeFileSync(join(out,'items.json'),JSON.stringify(items));
writeFileSync(join(out,'loot.json'),JSON.stringify({...metadata,items:loot}));
writeFileSync(join(out,'provenance.json'),JSON.stringify(metadata,null,2));
console.log(`Built ${Object.keys(items).length} item definitions and ${loot.length} loot variants for ${build}`);

// Keep the mode-specific search supplement and coverage report in step.
await import('./audit-item-catalog.mjs');
