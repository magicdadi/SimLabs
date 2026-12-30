import {IconCache} from './icon-cache.mjs';
import{readFileSync,writeFileSync,mkdirSync,existsSync,renameSync}from'node:fs';
import{join}from'node:path';
import{createHash}from'node:crypto';
import{download}from'../updater/security.mjs';
import{indexItemEffects,referenceItemEffects}from'./item-effect-references.mjs';
const json=(p,f)=>{try{return JSON.parse(readFileSync(p,'utf8'));}catch{return f;}};
const atomic=(path,value)=>{writeFileSync(path+'.tmp',JSON.stringify(value));renameSync(path+'.tmp',path);};
function portraitIdentity(value={}){
 let name=String(value.name||'').normalize('NFKC').replace(/^"|"$/g,'').trim(),realm=String(value.realm||'').normalize('NFKC').trim().toLowerCase().replace(/[’']/g,'').replace(/[\s_]+/g,'-').replace(/-+/g,'-'),region=String(value.region||'').trim().toLowerCase();
 if(name.includes('-')){const parts=name.split('-');name=parts.shift();if(!realm)realm=parts.join('-').toLowerCase().replace(/[\s_]+/g,'-');}
 return{name,realm,region};
}
const portraitKey=identity=>createHash('sha256').update(`${identity.region}/${identity.realm}/${identity.name}`.toLowerCase()).digest('hex');

export class ArtworkService{
  constructor({dataDir,resourcesDir,getSettings=()=>({}),getTooltips=()=>null,fetchImpl=(...args)=>fetch(...args),imageValidator}){this.root=join(dataDir,'artwork');mkdirSync(this.root,{recursive:true});this.resourcesDir=resourcesDir;this.getSettings=getSettings;this.fetchImpl=fetchImpl;this.getTooltips=getTooltips;this.base=null;this.pending=new Map();this.icons=new IconCache({dataDir,resourcesDir,getSettings,fetchImpl,imageValidator});}
  async tooltip(item){
    const id=Number(item?.id);if(!Number.isSafeInteger(id)||id<1)throw Error('Invalid tooltip item ID.');
    const mode=item.ptr?'ptr':'live',params=new URLSearchParams({dataEnv:item.ptr?'2':'1',locale:'0'});
    const level=Number(item.ilvl);if(Number.isInteger(level)&&level>0&&level<=2000)params.set('ilvl',String(level));
    for(const[key,value]of Object.entries({bonus:item.bonusIds,gems:item.gems,ench:item.enchant})){if(value){if(!/^\d+(?:[/:]\d+)*$/.test(String(value)))throw Error('Invalid item-tooltip modifier.');params.set(key,String(value).replaceAll('/',':'));}}
    const key=createHash('sha256').update(id+'?'+params).digest('hex'),path=join(this.root,'tooltip-'+key+'.json');
    const describe=value=>({...value,mode,cached:!!value.cached,exactContext:false,contextVerified:false,levelMatched:params.has('ilvl')&&value.level===level,requestedContext:{id,level:params.has('ilvl')?level:null,bonuses:params.get('bonus'),gems:params.get('gems'),enchant:params.get('ench'),mode}});
    const saved=json(path,null);if(saved)return describe({...saved,cached:true});
    if(this.getSettings().onlineArtwork!==false&&item.online!==false){
      if(this.pending.has(key))return this.pending.get(key);
      const work=(async()=>{try{const bytes=await download(`https://nether.wowhead.com/tooltip/item/${id}?${params}`,{allowedHosts:['nether.wowhead.com'],maxBytes:500000,timeoutMs:12000,fetchImpl:this.fetchImpl});const result=JSON.parse(bytes);if(typeof result.tooltip!=='string'||!result.tooltip.includes('<'))throw Error('No tooltip returned.');const resolvedLevel=Number(result.tooltip.match(/<!--ilvl-->(\d+)/)?.[1])||null;const value={html:result.tooltip,level:resolvedLevel,source:'Wowhead / Blizzard item data',fetchedAt:new Date().toISOString(),mode};atomic(path,value);return describe(value);}catch{ return this.baseTooltip(id,item.ptr); }finally{this.pending.delete(key);}})();this.pending.set(key,work);return work;
    }
    return this.baseTooltip(id,item.ptr);
  }
  tooltipData(){this.base??=json(join(this.resourcesDir,'data','tooltips.json'),{});return this.getTooltips()||this.base;}
  baseTooltip(id,ptr=false){const data=this.tooltipData()[id];return data?{...data,exactContext:false,contextVerified:false,levelMatched:false,mode:'live',crossMode:!!ptr,cached:true,source:'Bundled Wowhead / Blizzard base item description'}:null;}
  itemEffectReferences(effects,level){
    const data=this.tooltipData();
    if(data!==this.effectReferenceData){
      this.effectReferenceIndex=indexItemEffects(data);
      this.effectReferenceData=data;
    }
    return referenceItemEffects(this.effectReferenceIndex,effects,level);
  }
  itemIcon(id,ptr=false){return this.icons.item(id,ptr);}
  spellIcon(id,name='',ptr=false,characterClass=''){return this.icons.spell(id,name,ptr,characterClass);}
  artIcon(name){return this.icons.named(name);}
  portraitAliases(){return json(join(this.root,'portrait-identities.json'),{});}
  rememberPortrait(alias,record){if(!alias)return;const aliases=this.portraitAliases();aliases[alias]=record;const path=join(this.root,'portrait-identities.json');writeFileSync(path+'.tmp',JSON.stringify(aliases));renameSync(path+'.tmp',path);}
  imageValue(image){const mime=image[0]===255&&image[1]===216?'image/jpeg':image.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':image.toString('ascii',0,4)==='RIFF'&&image.toString('ascii',8,12)==='WEBP'?'image/webp':null;if(!mime||image.length>5000000)throw Error('Choose a PNG, JPEG or WebP image smaller than 5 MB.');return'data:'+mime+';base64,'+image.toString('base64');}
  importPortrait({name,alias},image){
    if(!name||String(name).length>80)throw Error('Choose a character first.');const aliasKey=alias||name,previous=this.portraitAliases()[aliasKey],identity={...previous?.identity,name};
    const key=createHash('sha256').update('local/'+String(aliasKey)).digest('hex'),value={image:this.imageValue(image),identity,local:true,source:'Your saved character image',fetchedAt:new Date().toISOString()};
    atomic(join(this.root,'portrait-'+key+'.json'),value);this.portraitVersions??=new Map();this.portraitVersions.set(aliasKey,(this.portraitVersions.get(aliasKey)||0)+1);this.rememberPortrait(aliasKey,{...previous,identity,localKey:key});return value;
  }
  async portrait({name,realm,region,alias,remember=false,refresh=false}){
    if(!name)return null;const raw={name:String(name).replace(/^"|"$/g,'').trim(),realm:String(realm||'').trim(),region:String(region||'').trim().toLowerCase()};
    if(raw.name.length>80||raw.realm.length>120||String(alias||'').length>400)throw Error('Invalid character identity.');
    const aliasKey=alias||raw.name,aliases=this.portraitAliases(),record=aliases[aliasKey];let chosen=remember?raw:record?.identity||raw;
    if(!chosen.realm||!chosen.region){const matches=Object.values(aliases).filter(v=>v.identity?.name?.toLowerCase()===raw.name.toLowerCase()),unique=new Map(matches.map(v=>[JSON.stringify(v.identity),v]));if(unique.size===1)chosen=[...unique.values()][0].identity;}
    const identity=portraitIdentity(chosen),key=portraitKey(identity),path=join(this.root,'portrait-'+key+'.json');
    const previousKey=record?.portraitKey||(record?.identity?portraitKey(portraitIdentity(record.identity)):null),previous=previousKey?json(join(this.root,'portrait-'+previousKey+'.json'),null):null;
    const local=record?.localKey?json(join(this.root,'portrait-'+record.localKey+'.json'),null):null;
    const legacyKey=createHash('sha256').update(`${raw.region}/${raw.realm}/${raw.name}`.toLowerCase()).digest('hex');
    const saved=local||json(path,null)||json(join(this.root,'portrait-'+legacyKey+'.json'),null)||previous;
    const matches=saved&&(saved.local||portraitKey(portraitIdentity(saved.identity))===key);
    this.portraitVersions??=new Map();const revision=(this.portraitVersions.get(aliasKey)||0)+1;this.portraitVersions.set(aliasKey,revision);
    const rememberCurrent=value=>{if(this.portraitVersions.get(aliasKey)===revision)this.rememberPortrait(aliasKey,value);};
    if(remember)rememberCurrent({...record,identity,portraitKey:previousKey});
    const fallback=failed=>saved?{...saved,requestedIdentity:identity,cached:true,stale:failed||!matches}:null;
    if(local&&!refresh)return fallback(false);
    if(!identity.realm||!['us','eu','kr','tw'].includes(identity.region))return fallback(true);
    if(saved&&!refresh){if(matches){atomic(path,{...saved,identity});rememberCurrent({...record,identity,portraitKey:key});}return fallback(false);}
    if(this.getSettings().onlineArtwork===false)return fallback(!!refresh);
    const pendingKey='portrait:'+key;let work=this.pending.get(pendingKey);
    if(!work){work=(async()=>{try{
      const url=new URL('https://raider.io/api/v1/characters/profile');url.search=new URLSearchParams(identity);const bytes=await download(url.href,{allowedHosts:['raider.io'],maxBytes:1000000,timeoutMs:12000,fetchImpl:this.fetchImpl});const profile=JSON.parse(bytes),imageUrl=new URL(profile.thumbnail_url);if(imageUrl.hostname!=='render.worldofwarcraft.com')throw Error('Unexpected portrait image host.');
      const image=await download(imageUrl.href,{allowedHosts:['render.worldofwarcraft.com'],maxBytes:5000000,timeoutMs:12000,fetchImpl:this.fetchImpl});const value={image:this.imageValue(image),identity,source:'Blizzard character portrait via Raider.IO',fetchedAt:new Date().toISOString()};atomic(path,value);return value;
    }catch{return null;}finally{this.pending.delete(pendingKey);}})();this.pending.set(pendingKey,work);}
    const value=await work;if(!value)return fallback(true);rememberCurrent({identity,portraitKey:key});return value;
  }
}
