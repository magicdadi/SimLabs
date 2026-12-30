import {mkdirSync,readFileSync,writeFileSync,renameSync,existsSync,appendFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {validateCharacterImport} from '../core/character-import.mjs';
const apiSlots={HEAD:'head',NECK:'neck',SHOULDER:'shoulder',BACK:'back',CHEST:'chest',WRIST:'wrist',HANDS:'hands',WAIST:'waist',LEGS:'legs',FEET:'feet',FINGER_1:'finger1',FINGER_2:'finger2',TRINKET_1:'trinket1',TRINKET_2:'trinket2',MAIN_HAND:'main_hand',OFF_HAND:'off_hand'};
export function preserveArmoryModifiers(profile,equipment){
 const slots=new Map(equipment.equipped_items.map(item=>[apiSlots[item.slot.type],item]));
 return profile.split(/\r?\n/).map(line=>{const match=/^(head|neck|shoulders?|back|chest|wrists?|hands|waist|legs|feet|finger[12]|trinket[12]|main_hand|off_hand)=(.*)$/.exec(line);if(!match)return line;const slot=({shoulders:'shoulder',wrists:'wrist'})[match[1]]||match[1],item=slots.get(slot);if(!item)return line;
  const parts=match[2].split(',').filter(part=>! /^(gems|gem_id|enchant|enchant_id|crafted_stats)=/.test(part));
  if(item.sockets?.length)parts.push('gem_id='+item.sockets.map(s=>s.item?.id||0).join('/'));
  const enchant=item.enchantments?.find(e=>e.enchantment_slot?.id===0)?.enchantment_id;if(enchant)parts.push('enchant_id='+enchant);
  if(item.modified_crafting_stat?.length)parts.push('crafted_stats='+item.modified_crafting_stat.map(s=>s.id).join('/'));
  return slot+'='+parts.join(',');
 }).join('\n');
}

const atomic=(path,value)=>{writeFileSync(path+'.tmp',JSON.stringify(value));renameSync(path+'.tmp',path);};
const regions=new Set(['eu','us','kr','tw']);
export function armoryIdentity({region,realm,name}){
 region=String(region||'').toLowerCase();realm=String(realm||'').normalize('NFKC').trim().toLowerCase().replace(/[’']/g,'').replace(/[\s_]+/g,'-');name=String(name||'').normalize('NFKC').trim().toLowerCase();
 if(!regions.has(region)||!/^[-\p{L}\p{M}\p{N}]{1,100}$/u.test(realm)||!/^[-\p{L}\p{M}]{2,30}$/u.test(name))throw Error('Choose a supported region and enter a character name and realm.');return{region,realm,name};
}
const keyFor=identity=>createHash('sha256').update(JSON.stringify(identity)).digest('hex');
export function checkArmorySnapshot(summary,equipment,specializations,metadata={}){
 if(!Number.isSafeInteger(summary?.id)||!Number.isInteger(summary.level)||summary.level<1||summary.level>1000||!Number.isInteger(summary.character_class?.id)||!Number.isInteger(summary.race?.id)||typeof summary.name!=='string'||typeof summary.realm?.name!=='string')throw Error('Blizzard returned an incomplete character summary. Use a fresh addon export.');
 if(!/^[-\p{L}\p{M}]{2,30}$/u.test(summary.name)||!/^[- '\p{L}\p{M}\p{N}]{1,120}$/u.test(summary.realm.name))throw Error('The character identity in the API response is invalid.');
 const specId=specializations?.active_specialization?.id,active=specializations?.specializations?.find(s=>s.specialization?.id===specId),loadout=active?.loadouts?.find(l=>l.is_active);
 if(!/^[A-Za-z0-9_+/=-]{1,10000}$/.test(loadout?.talent_loadout_code||'')||!Array.isArray(loadout.selected_class_talents)||!Array.isArray(loadout.selected_spec_talents))throw Error('The active talent loadout is missing from Blizzard’s snapshot. Use the addon export; default talents will not be substituted.');
 if(!summary.active_spec?.id||summary.active_spec.id!==specId)throw Error('The API snapshots disagree about the active specialization. Refresh the import.');
 if(!Array.isArray(equipment?.equipped_items)||!equipment.equipped_items.length)throw Error('No equipped items were returned. Use the addon export or try again later.');
 for(const response of [equipment,specializations])if(response.character?.id&&response.character.id!==summary.id)throw Error('The API responses refer to different characters. The import was discarded.');
 for(const item of equipment.equipped_items){if(!Number.isSafeInteger(item.item?.id)||typeof item.slot?.type!=='string')throw Error('An equipment entry is incomplete. No partial profile was applied.');const modifiers=[...(item.bonus_list||[]),...(item.sockets||[]).flatMap(s=>[...(s.item?[s.item.id]:[]),...(s.bonus_list||[])]),...(item.enchantments||[]).map(e=>e.enchantment_id),...(item.modified_crafting_stat||[]).map(s=>s.id)];if(modifiers.some(id=>!Number.isSafeInteger(id)||id<0))throw Error('An item modifier in the API response is invalid.');const definition=metadata[item.item.id],variable=definition?.setId||(definition?.stats?.includes(24)&&definition?.stats?.includes(25));if(variable&&!item.stats?.length&&!item.modified_crafting_stat?.length)throw Error('Crafted or tier-item stat context is missing from the API snapshot. Use the addon export rather than default secondary stats.');}
 return {equipped:equipment.equipped_items.length,talents:loadout.talent_loadout_code};
}
export class ArmoryService{
 constructor({dataDir,getEngine,getMetadata=()=>({}),inspectProcesses=new Set(),pump=()=>{},isBusy=()=>false,killProcess=proc=>proc.kill(),fetchImpl=(...args)=>fetch(...args)}){this.root=resolve(dataDir,'armory');mkdirSync(this.root,{recursive:true});Object.assign(this,{getEngine,getMetadata,inspectProcesses,pump,isBusy,killProcess,fetchImpl});this.token=null;this.revision=0;this.controllers=new Set();this.processes=new Set();}
 status(){return{connected:!!this.token&&this.token.expiresAt>Date.now(),expiresAt:this.token?.expiresAt||null};}
 disconnect(){this.revision++;this.token=null;for(const controller of this.controllers)controller.abort();for(const proc of this.processes)this.killProcess(proc);return this.status();}
 async request(url,{authorization,body}={}){
  const controller=new AbortController();this.controllers.add(controller);const timer=setTimeout(()=>controller.abort(),15000);
  try{const response=await this.fetchImpl(url,{method:body?'POST':'GET',headers:{Authorization:authorization,Accept:'application/json',...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{})},body,redirect:'error',signal:controller.signal});
   if(!response.ok){if(response.status===401){this.token=null;throw Error('Battle.net authorization expired or was rejected. Connect again.');}if(response.status===403)throw Error('This character is not available to this API connection. Use the addon export.');if(response.status===404)throw Error('Character data was not found. Check the name, realm and region, or use the addon.');if(response.status===429)throw Error('Blizzard is limiting requests. Wait before retrying.');throw Error(`Blizzard returned HTTP ${response.status}. Your active character is unchanged.`);}
   const chunks=[];let size=0;for await(const part of response.body){size+=part.length;if(size>3000000)throw Error('The API response exceeded the import size limit.');chunks.push(part);}let value;try{value=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw Error('Blizzard returned an unreadable response. Try again later.');}return value;
  }catch(error){if(/Battle.net|Blizzard|Character data|API response|character is not/.test(error.message))throw error;throw Error('The online Armory request could not finish. Check the connection or use a saved snapshot/addon export.');}
  finally{clearTimeout(timer);this.controllers.delete(controller);}
 }
 async connect({clientId,clientSecret}){
  if(!/^[a-zA-Z0-9_-]{16,200}$/.test(String(clientId||''))||typeof clientSecret!=='string'||clientSecret.length<16||clientSecret.length>512||/[\r\n\0]/.test(clientSecret))throw Error('Enter the client ID and secret from your Battle.net developer app.');
  this.disconnect();const revision=this.revision;
  const value=await this.request('https://oauth.battle.net/token',{authorization:'Basic '+Buffer.from(clientId+':'+clientSecret).toString('base64'),body:'grant_type=client_credentials'});
  if(revision!==this.revision)throw Error('This connection was replaced or disconnected.');
  if(typeof value.access_token!=='string'||!value.access_token||!Number.isFinite(value.expires_in)||value.expires_in<=0)throw Error('Battle.net did not return a usable access token.');
  this.token={value:value.access_token,expiresAt:Date.now()+Math.min(value.expires_in,86400)*1000};return this.status();
 }
 cached(input){const identity=armoryIdentity(input),path=join(this.root,keyFor(identity)+'.json');if(!existsSync(path))throw Error('No successful snapshot is saved for this character yet.');const value=JSON.parse(readFileSync(path,'utf8'));return{...value,cached:true,stale:true};}
 async importCharacter(input){
  const identity=armoryIdentity(input);if(!this.status().connected)throw Error('Connect a Battle.net developer app for this session, or load a saved snapshot.');
  const revision=this.revision,authorization='Bearer '+this.token.value,base=`https://${identity.region}.api.blizzard.com/profile/wow/character/${encodeURIComponent(identity.realm)}/${encodeURIComponent(identity.name)}`,suffix=`?namespace=profile-${identity.region}&locale=en_US`;
  const [summary,equipment,specializations]=await Promise.all(['','/equipment','/specializations'].map(part=>this.request(base+part+suffix,{authorization})));
  if(revision!==this.revision)throw Error('The connection changed before import completed.');checkArmorySnapshot(summary,equipment,specializations,this.getMetadata());
  const dir=join(this.root,'snapshots',randomUUID());mkdirSync(dir,{recursive:true});
  // Native import reads only these local files. API links are never followed.
  const nativeSummary={...summary,specializations:{href:base+'/specializations'},equipment:{href:base+'/equipment'}};delete nativeSummary.media;
  const sanitized=value=>JSON.parse(JSON.stringify(value,(key,value)=>/^(access_token|client_secret|authorization)$/i.test(key)?undefined:typeof value==='string'&&value.includes('access_token=')?value.replace(/([?&])access_token=[^&#]*/g,'$1redacted=1'):value));
  for(const [name,value]of Object.entries({summary:nativeSummary,equipment,specializations}))writeFileSync(join(dir,name==='specializations'?'active':name+'.json'),JSON.stringify(sanitized(value)));
  // Automatic item previews/calibration are brief; let them finish instead of
  // requiring a manual retry. A longer simulation still leaves a clear error.
  for(let n=0;this.isBusy()&&n<100;n++){if(revision!==this.revision)throw Error('The connection changed before import completed.');await new Promise(resolve=>setTimeout(resolve,100));}
  if(revision!==this.revision)throw Error('The connection changed before import completed.');if(this.isBusy())throw Error('Wait for the current simulation or item preview before importing from Armory.');const engine=this.getEngine();
  // "spec" is parsed twice by SimC's CLI/local-JSON adapter. Naming the local
  // specialization file "active" preserves its active-loadout selector/name.
  writeFileSync(join(dir,'input.simc'),`default_region=${identity.region}\nlocal_json=summary.json,spec=active,equipment=equipment.json\nregion=${identity.region}\nserver=${identity.realm}\nsave=character.simc\niterations=1\ntarget_error=0\nmax_time=1\nthreads=1\nitem_db_source=local\nreport_details=0\n`);
  await new Promise((resolveRun,reject)=>{const proc=spawn(engine.path,['input.simc'],{cwd:dir,windowsHide:true,stdio:['ignore','pipe','pipe']});this.processes.add(proc);this.inspectProcesses.add(proc);let settled=false;const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);this.processes.delete(proc);this.inspectProcesses.delete(proc);this.pump();error?reject(error):resolveRun();};const timer=setTimeout(()=>{this.killProcess(proc);finish(Error('The engine timed out while validating the Armory snapshot. Use the addon export.'));},30000);proc.stdout.on('data',data=>appendFileSync(join(dir,'conversion.log'),data));proc.stderr.on('data',data=>appendFileSync(join(dir,'conversion.log'),data));proc.on('error',()=>finish(Error('The bundled engine could not start the Armory conversion.')));proc.on('close',code=>finish(code===0?null:Error('SimulationCraft could not initialize this Armory snapshot. The API may omit required item or expansion-power data. Native diagnostics are saved under local data → armory → snapshots. Use the addon export; your active character is unchanged.')));});
  if(revision!==this.revision)throw Error('The connection changed before import completed.');
  const source={kind:'armory',identity,characterId:summary.id,fetchedAt:new Date().toISOString(),lastLoginAt:Number.isFinite(summary.last_login_timestamp)?new Date(summary.last_login_timestamp).toISOString():null,engineCommit:engine.commit,equippedOnly:true,coverage:'Equipped items and active class talents. Bags, Vault and expansion-power selections are unavailable.'};
  // Native profile saving normally flattens gems into rating strings, losing
  // diamond identity/effects. Restore source IDs rather than those flattened
  // strings; retain native API-stat overrides for catalyst/cantrip context.
  const profile='# SIMLABS ARMORY SNAPSHOT — equipped-only; review missing expansion-power choices.\n# Fetched '+source.fetchedAt+'\n'+preserveArmoryModifiers(readFileSync(join(dir,'character.simc'),'utf8'),equipment)+`\nregion=${identity.region}\nserver=${identity.realm}\n`,checked=validateCharacterImport(profile);if(!checked.valid)throw Error('The converted snapshot was not a valid character profile. Use the addon export.');
  const result={profile,source,warnings:['Equipped-only snapshot: bags and Vault items are not included.','Expansion-power choices such as Omnium Folio runes may be missing. Use a full /simc export for complete character settings.','Public API data can lag in-game gear and talent changes. Review this snapshot before applying it.']};atomic(join(this.root,keyFor(identity)+'.json'),result);atomic(join(dir,'provenance.json'),source);return result;
 }
}
