import {historyStorage,historyRequest} from '../core/history-storage.mjs';
import {requestUsesPtr} from '../core/item-catalog.mjs';
import{searchEquipment,searchedItem}from'../core/item-search.mjs';
import{reportSetup}from'../core/report-view.mjs';
import{PreviewWorker}from'./preview.mjs';
import{craftedItem,maximumUpgradeBudgets}from'../core/workshop.mjs';
import { app,BrowserWindow,ipcMain,dialog,shell,session,nativeImage } from 'electron';
import { readFileSync,writeFileSync,mkdirSync,existsSync,renameSync,copyFileSync } from 'node:fs';
import { dirname,join,resolve,basename } from 'node:path';
import { fileURLToPath,pathToFileURL } from 'node:url';
import { availableParallelism } from 'node:os';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { SimulationService } from '../core/service.mjs';
import {comparisonExecution} from '../core/runtime.mjs';
import { buildInput,validateProfile } from '../core/profile.mjs';
import {itemVariant} from '../core/item-options.mjs';
import {ArtworkService}from'./artwork.mjs';
import {validateCharacterImport,saveImportedCharacter} from '../core/character-import.mjs';
import {ArmoryService} from './armory.mjs';
import {dropSources}from'../core/drop-selection.mjs';
import {isWorkshopDropSource}from'../core/workshop-drops.mjs';
import { UpdateManager,validateEngine } from '../updater/manager.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const resourcesDir=app.isPackaged?process.resourcesPath:join(root,'resources');
if(process.env.SIMLABS_DATA_DIR)app.setPath('userData',resolve(process.env.SIMLABS_DATA_DIR));
const dataDir=app.getPath('userData');mkdirSync(dataDir,{recursive:true});
const readJson=(path,fallback)=>{try{return JSON.parse(readFileSync(path,'utf8'));}catch{return fallback;}};
function atomic(path,value){const tmp=path+'.tmp';writeFileSync(tmp,JSON.stringify(value,null,2));renameSync(tmp,path);}
const defaults={threads:Math.max(1,Math.min(8,Math.floor(availableParallelism()*0.75))),parallelSets:true,maxJobs:1,timeoutMinutes:120,batchSize:100,autoCheck:true,checkHours:24,channel:'recommended',autoDownload:false,autoInstall:false,notifyPatches:true,keepEngines:2,onlineArtwork:true,maxRankOnly:false,adaptiveDrops:false,adaptiveTopGear:false,uiScale:1};
let settings={...defaults,...readJson(join(dataDir,'settings.json'),{})};
settings.maxJobs=Math.min(4,availableParallelism(),Math.max(1,Math.round(Number(settings.maxJobs)||1)));
const previews=new PreviewWorker(resourcesDir);
let characters=readJson(join(dataDir,'characters.json'),[]),window=null,quitting=false,service,updater;
function changed(){if(window&&!window.isDestroyed())window.webContents.send('simlabs:changed');}
updater=new UpdateManager({dataDir,resourcesDir,appVersion:app.getVersion(),getSettings:()=>settings,onChange:changed,isBusy:()=>Boolean(service?.preparations.size||service?.inspectProcesses.size||service?.listJobs().some(j=>!['completed','failed','cancelled'].includes(j.status)))});
service=new SimulationService({dataDir,resourcesDir,getEngine:()=>updater.getEngine(),getSettings:()=>settings,getDataPath:()=>updater.getDataPath(),onChange:changed});
const armory=new ArmoryService({dataDir,getMetadata:()=>service.metadataFor({}),getEngine:()=>updater.getEngine(),inspectProcesses:service.inspectProcesses,pump:()=>service.pump(),isBusy:()=>!!(service.active.size||service.inspectProcesses.size||updater.info.busy),killProcess:proc=>service.killProcess(proc)});
function data(){return updater.getDataset();}
function catalystCatalog(){return updater.getEngine().commit===service.catalog.engineCommit?service.catalog:null;}
function itemMetadata(p){return service.metadataFor({profile:p.profile||p.text||'',options:p.options||{ptr:p.ptr??p.spec?.ptr}});}
const customization=readJson(join(resourcesDir,'data','customization.json'),{});
const artwork=new ArtworkService({dataDir,resourcesDir,getSettings:()=>settings,getTooltips:()=>data().tooltips,imageValidator:bytes=>!nativeImage.createFromBuffer(bytes).isEmpty()});

const withArtwork=catalog=>({...catalog,consumables:catalog.consumables?.map(choice=>({...choice,id:choice.id||artwork.icons.catalog?.consumables?.[choice.token]||null}))});
function safeExternal(url){const parsed=new URL(url);if(parsed.protocol!=='https:'||parsed.username||parsed.password)throw Error('Only HTTPS links can be opened.');return shell.openExternal(parsed.href);}
function getHtml(job){const path=job.artifacts?.html;if(!path||!existsSync(path))throw Error('No native HTML report is available for this run.');return path;}
function updateSettings(patch){
  const allowed=Object.fromEntries(Object.entries(patch||{}).filter(([key])=>key in defaults));
  settings={...settings,...allowed};
  for(const [key,min,max]of [['threads',1,availableParallelism()],['maxJobs',1,Math.min(4,availableParallelism())],['timeoutMinutes',1,1440],['batchSize',1,500],['checkHours',1,720],['keepEngines',1,10]])settings[key]=Math.round(Math.max(min,Math.min(max,Number(settings[key])||defaults[key])));
  for(const key of ['parallelSets','autoCheck','autoDownload','autoInstall','notifyPatches','onlineArtwork','maxRankOnly','adaptiveDrops','adaptiveTopGear'])settings[key]=Boolean(settings[key]);
  settings.channel=settings.channel==='nightly'?'nightly':'recommended';
  settings.uiScale=Math.max(.8,Math.min(2,Number(settings.uiScale)||1));if(window&&!window.isDestroyed())window.webContents.setZoomFactor(settings.uiScale);
  atomic(join(dataDir,'settings.json'),settings);artwork.icons.clearFailures();updater.start();changed();return settings;
}
async function handle(action,p={}){
  switch(action){
    case 'bootstrap':{const dataset=data();const {items,itemDefinitions,customization,tooltips,...meta}=dataset;return {recoveryWarnings:service.recoveryWarnings,foodUsage:service.foodUsage(),appVersion:app.getVersion(),repositoryUrl:updater.config.repositoryUrl,cpuCount:availableParallelism(),settings,engine:updater.getEngine(),dataset:{...meta,itemCount:items.length},characters,jobs:service.listJobs(),updates:updater.status()};}
    case 'parseProfile':return service.parseProfile(p.text,{ptr:p.ptr});
    case 'armory.status':return armory.status();
    case 'armory.connect':return armory.connect(p);
    case 'armory.disconnect':return armory.disconnect();
    case 'armory.import':return armory.importCharacter(p);
    case 'armory.cached':return armory.cached(p);
    case 'validateCharacterImport':{service.refreshMetadata();const checked=validateCharacterImport(p.text,itemMetadata(p));return checked.valid?{...checked,character:service.parseProfile(p.text,{ptr:p.ptr})}:checked;}
    case 'rankingPage':return service.rankingPage(p.id,p);
    case 'sidegrade':return service.sidegrade(p.id,p.tolerance);
    case 'reportSetups':{const job=service.getJob(p.id);if(job.result&&!job.result.equipment){try{const native=JSON.parse(service.artifact(p.id,'json')).sim?.players?.[0];job.result.equipment=native?.gear;job.result.consumables=Object.fromEntries(['flask','food','potion','augmentation','temporary_enchant'].map(k=>[k,native?.[k]??null]));}catch{}}service.refreshMetadata();const names=Array.isArray(p.names)?p.names.slice(0,100):[],rows=await service.rankingRows(p.id,names);return Object.fromEntries(['',...new Set(names)].map(name=>{const row=name?rows.find(r=>r.name===name):null;if(name&&!row)throw Error('Report setup not found.');return[name,reportSetup(job,row,service.metadataFor(job.request),withArtwork({...customization,...data().customization}))];}));}
    case 'itemTooltip':return artwork.tooltip(p.item);
    case 'itemEffectReferences':return artwork.itemEffectReferences(p.effects,p.level);
    case 'portrait.import':{const result=await dialog.showOpenDialog(window,{title:'Choose a character portrait',filters:[{name:'Character images',extensions:['png','jpg','jpeg','webp']}],properties:['openFile']});if(result.canceled)return null;return artwork.importPortrait(p,readFileSync(result.filePaths[0]));}
    case 'portrait':return artwork.portrait(p);
    case 'customization':return withArtwork({...customization,...data().customization,season:service.catalog.season,catalystConversions:catalystCatalog()?.catalystConversions});
    case 'itemVariant':{if(updater.info.busy)throw Error('Wait for component installation to finish.');const metadata=itemMetadata(p),character=service.parseProfile(p.profile,{ptr:p.ptr});for(const spec of p.craftedItems||[])character.items.push(searchedItem(character,spec,metadata,{...customization,season:readJson(join(resourcesDir,'data','season.json'),{})}));return itemVariant(character,p.variant,metadata,catalystCatalog(),p.ptr);}
    case 'inspectGear':if(updater.info.busy)throw Error('Wait for component installation to finish.');return service.inspectGear(p.profile,p.line,p.ptr,p.jobId);
    case 'spellIcon':return artwork.spellIcon(Number(p.id),p.name,!!p.ptr,p.characterClass);
    case 'itemIcon':return artwork.itemIcon(Number(p.id),!!p.ptr);
    case 'artwork.status':return artwork.icons.status();
    case 'artwork.warm':return artwork.icons.warm(p);
    case 'artwork.cancel':return artwork.icons.cancel();
    case 'artwork.retry':artwork.icons.clearFailures();return true;
    case 'example':return '# EXAMPLE FIXTURE — official SimulationCraft Fury Warrior profile, not a live character.\n'+readFileSync(join(resourcesDir,'examples','warrior.simc'),'utf8');
    case 'importFile':{const result=await dialog.showOpenDialog(window,{title:'Import SimulationCraft profile',filters:[{name:'SimulationCraft profiles',extensions:['simc','txt']}],properties:['openFile']});if(result.canceled)return null;const path=result.filePaths[0];const text=readFileSync(path,'utf8');if(text.length>5000000)throw Error('Profile exceeds 5 MB.');return {text,path};}
    case 'saveScript':{const result=await dialog.showSaveDialog(window,{title:'Save SimulationCraft script',defaultPath:(String(p.name||'profile').replace(/[^a-z0-9_-]/gi,'_'))+'.simc',filters:[{name:'SimulationCraft',extensions:['simc']}]});if(result.canceled)return null;writeFileSync(result.filePath,String(p.text));return result.filePath;}
    case 'saveCharacter':{service.refreshMetadata();const saved=saveImportedCharacter(characters,p,service.metadata);atomic(join(dataDir,'characters.json'),saved.characters);characters=saved.characters;changed();return saved.character;}
    case 'deleteCharacter':characters=characters.filter(c=>c.id!==p.id);atomic(join(dataDir,'characters.json'),characters);changed();return true;
    case 'estimate':return service.estimate(p.request,p.count);
    case 'preview':{
      const preview=await previews.preview({...p,engineCommit:updater.getEngine().commit},updater.getDataPath());
      return preview.stale?preview:{...preview,execution:comparisonExecution(p,preview.count,settings)};
    }
    case 'workshopDropCandidates':
      if(!isWorkshopDropSource(p.dropConfig?.category))throw Error('Choose a workshop reward source.');
      return service.dropCandidates({type:'droptimizer',profile:p.profile,dropConfig:p.dropConfig,options:{ptr:p.ptr}});
    case 'previewInput':validateProfile(p.profile,'quick');return buildInput(p.profile,p.options,'quick',settings);
    case 'upgradeMaximum':{const metadata=itemMetadata(p),character=service.parseProfile(p.profile,p.options);for(const spec of p.craftedItems||[])character.items.push(searchedItem(character,spec,metadata,{...customization,season:readJson(join(resourcesDir,'data','season.json'),{})}));for(const variant of p.itemVariants||[])character.items.push(itemVariant(character,variant,metadata,catalystCatalog(),requestUsesPtr(p)));return maximumUpgradeBudgets(character,p,metadata,service.catalog);}
    case 'raidImage':return artwork.icons.raidImage(p.name);
    case 'artIcon':return artwork.artIcon(String(p.icon||''));
    case 'searchItems':{if(p.ptr&&service.ptrItems?.engineCommit!==updater.getEngine().commit)throw Error('A matching PTR item catalog is not installed for the active engine. Use live data or install a matching build.');const metadata=itemMetadata(p),ptr=!!p.ptr,character=p.profile?.trim()?service.parseProfile(p.profile,{ptr}):null;return {...searchEquipment(metadata,{...p,character,catalog:customization}),catalogMode:ptr?'PTR':'Live',catalogBuild:ptr?service.ptrItems?.ptrBuild:updater.getEngine().gameVersion,ptrCatalogAvailable:service.ptrItems?.engineCommit===updater.getEngine().commit};}
    case 'searchItem':return searchedItem(service.parseProfile(p.profile,{ptr:p.spec?.ptr}),p.spec,itemMetadata({ptr:p.spec?.ptr}),{...(data().customization||customization),season:readJson(join(resourcesDir,'data','season.json'),{})});
    case 'craftedItem':return craftedItem(service.parseProfile(p.profile,{ptr:p.spec?.ptr}),p.spec,itemMetadata(p),{...customization,season:readJson(join(resourcesDir,'data','season.json'),{})});
    case 'run':
    case 'rerun':{
      if(updater.info.busy)throw Error('Wait for component installation to finish before starting a simulation.');
      const {preparationId,...request}=p;
      if(preparationId!==undefined&&(typeof preparationId!=='string'||!/^[-\w]{1,80}$/.test(preparationId)))throw Error('Invalid preparation identifier.');
      return service.submit(action==='rerun'?historyRequest(service.getJob(request.id),request.shortlist===true):request,{preparationId});
    }
    case 'cancelPreparation':return service.cancelPreparation(p.id);
    case 'cancel':return service.cancel(p.id);
    case 'job':return service.getJob(p.id);
    case 'artifact':return service.artifactPreview(p.id,p.kind);
    case 'editInput':{const text=service.artifact(p.id,'input');if(text.length>5000000)throw Error('This generated input exceeds the editor’s 5 MB input limit. Export the complete input to edit it externally.');return text;}
    case 'renameJob':return service.rename(p.id,p.name);
    case 'historyStorage':return historyStorage(service);
    case 'deleteJob':service.remove(p.id);return true;
    case 'loot':{const {itemDefinitions,customization,tooltips,...d}=data();return {...d,sources:dropSources(d,readJson(join(resourcesDir,'data','season.json'),{})),items:d.items.filter(item=>(!p.query||`${item.name} ${item.id} ${item.boss}`.toLowerCase().includes(String(p.query).toLowerCase()))&&(!p.source||item.source===p.source)&&(!p.slot||item.slot===p.slot))};}
    case 'settings':return updateSettings(p);
    case 'health':{const engine=updater.getEngine();const result=await validateEngine(engine.path,{resourcesDir,validationDir:join(dataDir,'health',randomUUID()),expectedCommit:engine.commit,expectedPatch:engine.patch});changed();return {...result,path:engine.path,ok:true};}
    case 'updates.check':return updater.check();
    case 'updates.install':{const result=await updater.install(p.component||'all');if(result.installerPath){if(process.platform==='win32'&&result.format==='exe'){const proc=spawn(result.installerPath,[],{detached:true,windowsHide:true,stdio:'ignore'});proc.unref();app.quit();}else await shell.openPath(result.installerPath);}return result;}
    case 'updates.rollback':return updater.rollback();
    case 'external':return safeExternal(p.url);
    case 'openDataFolder':return shell.openPath(dataDir);
    case 'openReport':{const job=service.getJob(p.id);const report=new BrowserWindow({width:1200,height:850,title:`SimLabs · ${job.name}`,backgroundColor:'#10141c',webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,partition:'simlabs-reports'}});report.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith('https://'))safeExternal(url);return {action:'deny'};});report.webContents.on('will-navigate',event=>event.preventDefault());await report.loadFile(getHtml(job));return true;}
    case 'export':{
      const job=service.getJob(p.id),extensions={input:'simc',json:'json',csv:'csv',html:'html',winner:'simc',all:'zip'};if(!extensions[p.kind])throw Error('Unknown report export.');if(p.kind==='winner'&&job.status!=='completed')throw Error('Finish the run before exporting a winning profile. Partial measurements are available in the saved artifacts.');
      const result=await dialog.showSaveDialog(window,{title:'Export simulation',defaultPath:`${job.name.replace(/[^a-z0-9_-]/gi,'_')}.${extensions[p.kind]}`,filters:[{name:p.kind.toUpperCase(),extensions:[extensions[p.kind]]}]});if(result.canceled)return null;
      const path=result.filePath;
      if(p.kind==='html')copyFileSync(getHtml(job),path);
      else if(p.kind==='csv'||p.kind==='json')await service.exportRankings(p.id,p.kind,path);
      else if(p.kind==='winner'){const best=job.result?.comparisons?.[0];if(!best?.overrides)throw Error('This simulation has no measured gear alternatives.');const base=buildInput(job.request.profile,job.request.options,job.type);writeFileSync(path,base+'\n# Highest measured setup, including equipped baseline; see report for uncertainty\n'+(best.delta>0?best.overrides:'')+'\n');}
      else if(p.kind==='all')await service.rankings.call(service.jobDirectory(p.id),'archive',{destination:path});
      else copyFileSync(join(service.jobDirectory(p.id),'input.simc'),path);return path;
    }
    default:throw Error('Unknown application action.');
  }
}

if(!app.requestSingleInstanceLock()){app.quit();}else{
  app.on('second-instance',()=>{if(window){window.restore();window.focus();}});
  app.whenReady().then(()=>{
  // The renderer and report viewer never need network access. Updates are handled in the main process.
  const dev=!app.isPackaged && process.env.SIMLABS_DEV_URL==='http://127.0.0.1:5173';
  const entry=dev?'http://127.0.0.1:5173/':pathToFileURL(join(root,'dist','index.html')).href;
  for(const partition of [session.defaultSession,session.fromPartition('simlabs-reports')]){
    partition.setPermissionRequestHandler((_contents,_permission,reply)=>reply(false));
    partition.setPermissionCheckHandler(()=>false);
  }
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(details,callback)=>callback({cancel:!dev||new URL(details.url).origin!==new URL(entry).origin}));
  session.fromPartition('simlabs-reports').webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_details,callback)=>callback({cancel:true}));
  ipcMain.handle('simlabs:invoke',async(event,action,payload)=>{if(event.sender!==window?.webContents||event.senderFrame!==event.sender.mainFrame||event.senderFrame.url.split('#')[0]!==entry)throw Error('Unauthorized application frame.');return handle(action,payload);});
  function createWindow(){
    const windowsToolbar = process.platform === 'win32';
    window=new BrowserWindow({
      ...(windowsToolbar && {
        titleBarStyle: 'hidden',
        titleBarOverlay: { color: '#111114', symbolColor: '#eeeeee', height: 44 }
      }),
      width:1440,height:960,minWidth:980,minHeight:680,title:'SimLabs',backgroundColor:'#0a0f16',autoHideMenuBar:true,webPreferences:{preload:join(dirname(fileURLToPath(import.meta.url)),'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
    if (windowsToolbar) window.removeMenu();
    window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.on('will-navigate',event=>event.preventDefault());window.webContents.on('will-redirect',event=>event.preventDefault());const createdWindow=window;window.webContents.once('did-finish-load',()=>{if(!createdWindow.isDestroyed())createdWindow.webContents.setZoomFactor(Math.max(.8,Math.min(2,Number(settings.uiScale)||1)));});window.webContents.setZoomFactor(Math.max(.8,Math.min(2,Number(settings.uiScale)||1)));window.loadURL(entry);window.on('closed',()=>{window=null;});}
  createWindow();updater.start();
  app.on('activate',()=>{if(!window)createWindow();});
  app.on('window-all-closed',()=>app.quit());
  app.on('before-quit',event=>{if(quitting)return;event.preventDefault();quitting=true;updater.stop();previews.close();armory.disconnect();artwork.icons.cancel();service.shutdown().finally(()=>app.quit());});
  });
}

