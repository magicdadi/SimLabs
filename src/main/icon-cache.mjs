import {openArtwork} from './art-pack.mjs';
import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {download} from '../updater/security.mjs';
const read=(path,fallback)=>{try{return JSON.parse(readFileSync(path,'utf8'));}catch{return fallback;}};
const safe=name=>typeof name==='string'&&/^[a-z0-9_-]+$/.test(name);
const jpeg=bytes=>bytes.length>=4&&bytes.length<=100000&&bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217;
const token=name=>String(name||'').toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
const atomic=(path,value)=>{const temp=path+'.'+randomUUID()+'.tmp';writeFileSync(temp,JSON.stringify(value));renameSync(temp,path);};
const catalogs=new Map();
export class IconCache {
 constructor({dataDir,resourcesDir,getSettings=()=>({}),fetchImpl=fetch,now=Date.now,imageValidator=()=>true}){
  this.root=join(dataDir,'artwork');mkdirSync(this.root,{recursive:true});this.dir=join(resourcesDir,'icons');this.getSettings=getSettings;this.fetchImpl=fetchImpl;this.now=now;this.imageValidator=imageValidator;
  if(!catalogs.has(this.dir)){let catalog=read(join(this.dir,'catalog.json'),null);const manifest=read(join(resourcesDir,'engine/manifest.json'),{});if(catalog?.engineCommit!==manifest.commit)catalog=null;catalogs.set(this.dir,{catalog,lookupOverrides:read(join(this.dir,'lookup-overrides.json'),{}),legacyItems:read(join(this.dir,'index.json'),{}),legacySpells:read(join(this.dir,'spells.json'),{ids:{},names:{}})});}Object.assign(this,catalogs.get(this.dir));
  if(existsSync(join(resourcesDir,'artwork.slpack')))this.pack=openArtwork(resourcesDir);
  this.pending=new Map();this.failures=new Map();this.memory=new Map();this.active=0;this.queue=[];this.warming=null;
 }
 validImage(value){if(typeof value?.image!=='string'||value.image.length>140000||!/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+={0,2}$/.test(value.image))return null;const bytes=Buffer.from(value.image.slice(value.image.indexOf(',')+1),'base64');return jpeg(bytes)&&this.imageValidator(bytes)&&(!value.sha256||value.sha256===createHash('sha256').update(bytes).digest('hex'))?value.image:null;}
 remember(key,value){if(value){if(this.memory.size>=256)this.memory.delete(this.memory.keys().next().value);this.memory.set(key,value);}return value;}
 raidImage(name){
  if(!safe(name))return null;
  const bytes=this.pack?.get('raid/'+name);
  return bytes?'data:image/jpeg;base64,'+bytes.toString('base64'):null;
 }
 bundled(name){if(!safe(name))return null;const key='bundled:'+name;if(this.memory.has(key))return this.memory.get(key);try{const bytes=this.pack?this.pack.get(name):readFileSync(join(this.dir,name+'.jpg'));if(bytes&&jpeg(bytes)&&this.imageValidator(bytes))return this.remember(key,'data:image/jpeg;base64,'+bytes.toString('base64'));}catch{}return null;}
 mapping(kind,id,ptr){const base=this.catalog?.[kind],delta=this.catalog?.[kind==='items'?'ptrItems':kind==='spells'?'ptrSpells':'ptrActions'];return ptr&&Object.hasOwn(delta||{},id)?delta[id]:base?.[id];}
 itemName(id,ptr){const explicit=ptr&&Object.hasOwn(this.catalog?.ptrItems||{},id);return this.mapping('items',id,ptr)||(this.lookupOverrides.engineCommit===this.catalog?.engineCommit?this.lookupOverrides.items?.[ptr?'ptr':'live']?.[id]?.icon:null)||(explicit?null:this.legacyItems[id]?.icon);}
 spellName(id,ptr){const explicit=ptr&&Object.hasOwn(this.catalog?.ptrSpells||{},id);return this.mapping('spells',id,ptr)||(explicit?null:this.legacySpells.ids?.[id]?.icon);}
 clearFailures(){this.failures.clear();}
 async once(key,work){if(this.pending.has(key))return this.pending.get(key);if((this.failures.get(key)||0)>this.now()||this.pending.size>=256)return null;const result=(async()=>{try{const value=await work();if(!value){if(this.failures.size>=2048)this.failures.delete(this.failures.keys().next().value);this.failures.set(key,this.now()+30000);}return value;}catch{this.failures.set(key,this.now()+30000);return null;}finally{this.pending.delete(key);}})();this.pending.set(key,result);return result;}
 async network(url,maxBytes){if(this.getSettings().onlineArtwork===false)return null;if(this.active>=4){if(this.queue.length>=256)return null;await new Promise(resolve=>this.queue.push(resolve));}else this.active++;try{if(this.getSettings().onlineArtwork===false)return null;return await download(url,{allowedHosts:['nether.wowhead.com','wow.zamimg.com'],maxBytes,timeoutMs:12000,fetchImpl:this.fetchImpl});}finally{if(this.queue.length)this.queue.shift()();else this.active--;}}
 async named(name){
  if(!safe(name))return null;const key='asset:'+name,bundled=this.bundled(name);if(bundled)return bundled;if(this.memory.has(key))return this.memory.get(key);
  const path=join(this.root,'asset-'+name+'.json'),cached=this.validImage(read(path,null));if(cached)return this.remember(key,cached);
  if(this.getSettings().onlineArtwork===false)return null;
  return this.once(key,async()=>{const bytes=await this.network(`https://wow.zamimg.com/images/wow/icons/large/${name}.jpg`,100000);if(!bytes||!jpeg(bytes)||!this.imageValidator(bytes))return null;const value={image:'data:image/jpeg;base64,'+bytes.toString('base64'),sha256:createHash('sha256').update(bytes).digest('hex'),source:'Blizzard artwork via Wowhead/ZAM',fetchedAt:new Date(this.now()).toISOString()};atomic(path,value);return this.remember(key,value.image);});
 }
 async lookup(kind,id,ptr=false){
  if(!Number.isSafeInteger(id)||id<1)return null;const mode=ptr?'ptr':'live',name=kind==='item'?this.itemName(id,ptr):this.spellName(id,ptr);
  if(name){const value=await this.named(name);if(value)return value;}
  const path=join(this.root,`${kind}-icon-${ptr?'ptr-':''}${id}.json`),saved=read(path,null),legacy=this.validImage(saved);if(legacy)return legacy;
  if(safe(saved?.icon)){const image=await this.named(saved.icon);if(image)return image;}
  if(this.getSettings().onlineArtwork===false)return null;
  return this.once(`${kind}:${mode}:${id}`,async()=>{const bytes=await this.network(`https://nether.wowhead.com/tooltip/${kind}/${id}?dataEnv=${ptr?2:1}&locale=0`,500000);if(!bytes)return null;const result=JSON.parse(bytes);if(!safe(result.icon)||/^inv_misc_questionmark/.test(result.icon))return null;const image=await this.named(result.icon);if(!image)return null;atomic(path,{icon:result.icon,mode,source:'Wowhead public '+kind+' icon metadata',fetchedAt:new Date(this.now()).toISOString()});return image;});
 }
 item(id,ptr=false){return this.lookup('item',Number(id),!!ptr);}
 spell(id,name='',ptr=false,characterClass=''){const action=token(name),numeric=Number(id);let chosen=Number.isSafeInteger(numeric)&&numeric>0?numeric:null;
  if(!chosen)chosen=(ptr?this.catalog?.ptrClassActions:this.catalog?.classActions)?.[characterClass]?.[action]||(this.catalog?this.mapping('actions',action,ptr):this.legacySpells.names?.[action]);
  if((!chosen||!this.spellName(chosen,ptr))&&/^(auto_attack|melee)(_|$)/.test(action))return this.named('ability_meleedamage');
  if(!chosen)return Promise.resolve(null);return this.lookup('spell',chosen,!!ptr);
 }
 status(){const audit=read(join(this.dir,'coverage.json'),null);return{bundled:audit,active:this.active,queued:this.queue.length,warming:this.warming?{...this.warming}:null,savedImageFiles:readdirSync(this.root).filter(n=>/^asset-[a-z0-9_-]+\.json$/.test(n)).length};}
 warm({items=[],actions=[],ptr=false,characterClass=''}={}){
  if(this.getSettings().onlineArtwork===false)throw Error('Enable online artwork to save missing icons. Bundled and previously saved icons remain available offline.');
  if(this.warming?.status==='running')throw Error('Artwork saving is already in progress.');
  if(!Array.isArray(items)||!Array.isArray(actions)||items.length+actions.length>20000)throw Error('Choose a character with fewer than 20,000 artwork references.');
  const ids=[...new Set(items.map(Number))];if(ids.some(id=>!Number.isSafeInteger(id)||id<1))throw Error('Invalid artwork item ID.');const names=[...new Set(actions.map(String))];if(names.some(n=>!/^\w{1,100}$/.test(n)))throw Error('Invalid action name.');
  const jobs=[...ids.map(id=>()=>this.item(id,ptr)),...names.map(name=>()=>this.spell(null,name,ptr,characterClass))],state={id:randomUUID(),status:'running',total:jobs.length,done:0,available:0,missing:0,cancelRequested:false};this.warming=state;this.clearFailures();let cursor=0;
  const worker=async()=>{while(cursor<jobs.length&&!state.cancelRequested){const work=jobs[cursor++];let result;try{result=await work();}catch{}state.done++;result?state.available++:state.missing++;}};
  Promise.all(Array.from({length:4},worker)).then(()=>{state.status=state.cancelRequested?'cancelled':'completed';}).catch(()=>{state.status='failed';});return{...state};
 }
 cancel(){if(this.warming)this.warming.cancelRequested=true;return this.warming?{...this.warming}:null;}
}
