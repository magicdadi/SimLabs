import {captureProvenance} from './provenance.mjs';
import {normalizeConsumableValue} from './consumables.mjs';
import {rankingConfidence,recordFinalPrecision} from './ranking-confidence.mjs';
import {profilesetWorkerSize} from './runtime.mjs';
import {ExactSetups} from './exact-setups.mjs';
import{comparisonExecution,performanceKey,runtimeEstimate,effectiveThreads,historyPerformanceSample,passProgress,recordPassTiming}from'./runtime.mjs';
import{parseUpgradeExport}from'./workshop.mjs';
import { readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,renameSync,rmSync,appendFileSync,openSync,readSync,closeSync,fstatSync } from 'node:fs';
import { join,resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { parseProfile,buildInput,validateProfile,normalizeOptions } from './profile.mjs';
import {hasPrecisionOverride,iterationLimit} from './precision.mjs';
import { comparisonPlan,countPlan,planCheckpoint,profilesetInput } from './gear.mjs';
import { normalizeResult,parseProgress,nativeDpsDistribution } from './results.mjs';
import {createHash} from 'node:crypto';
import {selectDrops}from'./drop-selection.mjs';
import {isWorkshopDropSource,workshopDrops} from './workshop-drops.mjs';
import {dropGroupKey,dropRankingSearch}from'./drop-report.mjs';
import {applicableDropSlots}from'./loot-filter.mjs';
import {RankingStore} from './ranking-store.mjs';
import {fewestGearChanges} from './sidegrades.mjs';
import {selectItemMetadata,requestUsesPtr} from './item-catalog.mjs';
import {resultCsv} from './results.mjs';
import {nativeGearDetails,withNativeGearDetails} from './native-gear-details.mjs';
import {withItemObservations} from './item-observations.mjs';

const terminal=new Set(['completed','failed','cancelled']);
function readJson(path,fallback){try{return JSON.parse(readFileSync(path,'utf8'));}catch{return fallback;}}
function atomicJson(path,value){const temp=path+'.tmp';writeFileSync(temp,JSON.stringify(value));renameSync(temp,path);}
const nextTick=()=>new Promise(r=>setImmediate(r));

export class SimulationService {
  constructor({dataDir,resourcesDir,getEngine,getSettings,getDataPath,onChange=()=>{}}){
    this.dataDir=resolve(dataDir);this.resourcesDir=resolve(resourcesDir);this.getEngine=getEngine;this.getSettings=getSettings;this.onChange=onChange;
    this.root=join(this.dataDir,'jobs');mkdirSync(this.root,{recursive:true});
    this.metadata=readJson(join(this.resourcesDir,'data','items.json'),{});
    this.ptrItems=readJson(join(this.resourcesDir,'data','items-ptr.json'),null);
    this.getDataPath=getDataPath;this.folio=readJson(join(this.resourcesDir,'data','season.json'),{}).omniumFolio||{};
    this.catalog=readJson(join(this.resourcesDir,'data','customization.json'),{});this.catalog.season=readJson(join(this.resourcesDir,'data','season.json'),{});
    this.inspectCache=new Map();this.inspectProcesses=new Set();
    this.jobs=new Map();this.processes=new Map();this.pending=[];this.active=new Set();this.closed=false;
    this.preparations=new Map();
    this.rankings=new RankingStore();this.recoveryWarnings=[];let currentHashes;
    for(const name of readdirSync(this.root)){
      if(!/^[\w-]+$/.test(name))continue;const path=join(this.root,name,'job.json');let job=readJson(path),temporary=false;
      if(!job?.id||job.id!==name){job=readJson(path+'.tmp');temporary=!!job?.id;}
      if(!job?.id||job.id!==name){this.recoveryWarnings.push(`Saved run ${name} could not be read. Its files remain in the local data folder.`);continue;}
      delete job.pid;
      if(job.status==='queued'&&!job.cancelRequested){
        let changed=false;
        if(job.provenance?.hashes){try{if(!currentHashes){const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex');currentHashes={loot:digest(this.getDataPath?.()||join(this.resourcesDir,'data/loot.json')),policy:digest(join(this.resourcesDir,'data/season.json')),customization:digest(join(this.resourcesDir,'data/customization.json')),items:digest(join(this.resourcesDir,'data/items.json')),...(existsSync(join(this.resourcesDir,'data/items-ptr.json'))?{ptrItems:digest(join(this.resourcesDir,'data/items-ptr.json'))}:{})};}changed=Object.entries(job.provenance.hashes).some(([key,value])=>currentHashes[key]&&value!==currentHashes[key]);}catch{changed=true;}}
        if(changed){job.status='failed';job.error='The data snapshot changed while this run was queued. Run again to validate a new request against the current data; the original request and provenance are preserved.';job.finishedAt=Date.now();atomicJson(path,job);}
        else{job.progress={phase:'Recovered queue',percent:0};this.pending.push(job);}
      }
      else if(!terminal.has(job.status)){job.status=job.cancelRequested?'cancelled':'failed';job.interrupted=!job.cancelRequested;job.error=job.cancelRequested?null:'The application closed before this run completed. Its input and outputs were preserved; rerun starts a new simulation. The previous engine process state could not be verified.';if(job.result)job.result.partial=true;job.finishedAt=Date.now();job.progress={phase:job.cancelRequested?'Cancelled':'Interrupted',percent:job.progress?.percent??0};}
      this.jobs.set(job.id,job);if(temporary||job.interrupted||job.status==='queued')atomicJson(path,job);
    }
    this.pending.sort((a,b)=>a.createdAt-b.createdAt);if(this.pending.length)queueMicrotask(()=>this.pump());
  }
  refreshMetadata(){const path=this.getDataPath?.();if(path&&path!==this.metadataPath){const data=readJson(path,{items:[]});this.metadata=data.itemDefinitions??readJson(join(this.resourcesDir,'data','items.json'),{});for(const item of data.items||[])if(item.id)this.metadata[item.id]={...this.metadata[item.id],...item,ilvl:item.baseIlvl??item.ilvl??this.metadata[item.id]?.ilvl};this.metadataPath=path;}}
  metadataFor(request={}){this.refreshMetadata();return selectItemMetadata(this.metadata,this.ptrItems?.engineCommit===this.getEngine().commit?this.ptrItems:null,requestUsesPtr(request));}
  parseProfile(text,options={}){const c=parseProfile(text,this.metadataFor({profile:text,options}));c.upgradeExport=parseUpgradeExport(text);for(const item of c.items)if(String(item.bonusIds||'').split('/').some(id=>this.catalog.socketBonusIds?.includes(Number(id)))&&!item.gems&&!(item.sockets||[]).some(Boolean))item.sockets=[14,0,0];return c;}
  async inspectGear(profile,line='',ptr=false,jobId=null){
    validateProfile(profile);
    if(line&&!/^[a-z_0-9]+=[^\r\n]*$/.test(line))throw Error('Invalid item preview directive.');
    let engine=this.getEngine();
    if(jobId){
      const recorded=this.jobs.get(jobId)?.engine;
      if(!recorded?.sha256)throw Error('This saved report has no verified engine fingerprint. Recorded item stats remain available.');
      if(recorded.sha256!==engine.sha256){
        if(!recorded.path||!existsSync(recorded.path)||createHash('sha256').update(readFileSync(recorded.path)).digest('hex')!==recorded.sha256)throw Error('The engine used for this report is unavailable. Recorded item stats remain available; variant stats cannot be resolved.');
        engine=recorded;
      }
    }
    const key=createHash('sha256').update('native-gear-details-v2\n'+(engine.sha256||engine.commit)+'\n'+Number(ptr)+'\n'+profile+'\n'+line).digest('hex');
    if(this.inspectCache.has(key))return this.inspectCache.get(key);
    if(this.active.size||this.inspectProcesses.size)throw Error('Exact stat preview is available when the current simulation or preview finishes.');
    if(this.closed)throw Error('SimLabs is closing.');
    const dir=join(this.dataDir,'item-previews',key);mkdirSync(dir,{recursive:true});
    const json=join(dir,'result.json');
    const html=join(dir,'equipment.html'),detailsCache=join(dir,'gear-details.json');
    if(!existsSync(json)){
      const input=join(dir,'input.simc');writeFileSync(input,buildInput(profile+'\n'+line,{ptr,iterations:1,targetError:0,fightLength:1,threads:1,varyCombatLength:0},'quick'));
      await new Promise((res,rej)=>{const proc=spawn(engine.path,[input,'threads=1','item_db_source=local','iterations=1','target_error=0','max_time=1','report_details=1',`json2=${json}`,`html=${html}`,`output=${join(dir,'output.log')}`],{cwd:dir,windowsHide:true,stdio:['ignore','ignore','pipe']});this.inspectProcesses.add(proc);let error='';const timer=setTimeout(()=>proc.kill('SIGKILL'),20000);proc.stderr.on('data',d=>{if(error.length<12000)error+=d;});proc.on('error',rej);proc.on('close',code=>{clearTimeout(timer);this.inspectProcesses.delete(proc);this.pump();code===0?res():rej(Error(error||'The engine could not resolve this item. Inspect the full simulation output.'));});});
    }
    const report=readJson(json,{}),gear=report.sim?.players?.[0]?.gear;
    if(!gear)throw Error('The engine did not report resolved gear stats.');
    const normalizedGear=Object.fromEntries(Object.entries(gear).map(([slot,item])=>[({wrists:'wrist',shoulders:'shoulder'})[slot]||slot,item]));
    let details=readJson(detailsCache,null);
    if(!details&&existsSync(html)){
      details=report.sim.players.length===1?nativeGearDetails(readFileSync(html,'utf8'),normalizedGear):{};
      atomicJson(detailsCache,details);
      rmSync(html,{force:true});
    }
    const result={gear:withNativeGearDetails(normalizedGear,details||{}),engineCommit:engine.commit,source:'Bundled SimulationCraft, exact item directives'};
    if(this.inspectCache.size>=50)this.inspectCache.delete(this.inspectCache.keys().next().value);this.inspectCache.set(key,result);return result;
  }
  async preview(request,{signal}={}){
    request=this.prepareRequest(request);
    this.refreshMetadata();
    validateProfile(request.profile,request.type);const plan=comparisonPlan({...request,engineCommit:this.getEngine().commit},this.metadataFor(request),this.folio,this.catalog);
    const count=await countPlan(plan,{signal});
    const execution=comparisonExecution(request,count,this.getSettings());
    return {count,baseline:1,total:count+1,upperBound:plan.upperBound.toString(),warnings:[...new Set(plan.warnings)],character:plan.character,execution};
  }
  dropCandidates(request,character,metadata){
    const config=request.dropConfig;
    if(isWorkshopDropSource(config.category)){
      const ptr=requestUsesPtr(request);
      return workshopDrops(config,character??this.parseProfile(request.profile,request.options),metadata??this.metadataFor(request),this.catalog,
        {ptr,engineCommit:this.getEngine().commit});
    }
    const path=this.getDataPath?.()||join(this.resourcesDir,'data','loot.json');
    return selectDrops(config,readJson(path,{items:[]}),this.catalog.season);
  }
  prepareRequest(request){
    if(request.type!=='droptimizer'||!request.dropConfig)return request;
    const metadata=this.metadataFor(request),character=this.parseProfile(request.profile,request.options);
    const drops=[...this.dropCandidates(request,character,metadata),...(request.drops||[])]
      .filter(drop=>applicableDropSlots({...metadata[drop.id],...drop},character,request.dropConfig).length);
    if(!drops.length)throw Error('No loot applicable to this class and specialization is available for the selected source.');
    return {...request,drops};
  }
  async estimate(request,count=0){
    if(request.type==='advanced')return{unavailable:true};
    if(hasPrecisionOverride(request.options))return{unavailable:true,source:'Custom precision directives override the form'};
    const settings=this.getSettings(),engine=this.getEngine(),key=performanceKey(request,engine,settings),dir=join(this.dataDir,'runtime-samples'),path=join(dir,key+'.json');mkdirSync(dir,{recursive:true});
    let sample=readJson(path,null);
    let latest=-1;
    for(const job of this.jobs.values()){
      if(job.status!=='completed'||!job.result?.iterations||!(job.duration>0)||job.finishedAt<=latest)continue;
      if(job.sharedCpu||job.actualThreads!==effectiveThreads(normalizeOptions(request.options,settings),settings))continue;
      if(job.engine.commit!==engine.commit||job.request.profile!==request.profile||performanceKey(job.request,job.engine,settings)!==key)continue;
      const measured=historyPerformanceSample(job);
      if(measured){latest=job.finishedAt;sample=measured;}
    }
    if(!sample){
      if(this.active.size||this.inspectProcesses.size||this.closed)return{pending:true};
      const o={...request.options,iterations:500,targetError:0},input=join(dir,key+'.simc'),output=join(dir,key+'-result.json');const gearLine=Object.values(this.parseProfile(request.profile).equipped)[0],sets=gearLine?Array.from({length:4},(_,i)=>({name:`Calibration ${i}`,overrides:gearLine})):[];writeFileSync(input,profilesetInput(buildInput(request.profile,o,'quick',settings),sets));
      const html=join(dir,key+'.html'),log=join(dir,key+'.log');
      const started=Date.now();
      const report=await new Promise((res,rej)=>{const proc=spawn(engine.path,[input,'iterations=500','target_error=0','report_details=1','item_db_source=local','html='+html,'profileset_work_threads=0',`threads=${effectiveThreads(normalizeOptions(o,settings),settings)}`,`json2=${output}`,`output=${join(dir,key+'.log')}`],{cwd:dir,windowsHide:true,stdio:['ignore','ignore','pipe']});this.inspectProcesses.add(proc);let error='';const timer=setTimeout(()=>proc.kill('SIGKILL'),20000);const finish=(err)=>{clearTimeout(timer);this.inspectProcesses.delete(proc);this.pump();err?rej(err):res({json:readJson(output,null),seconds:(Date.now()-started)/1000});};proc.stderr.on('data',d=>{error=(error+d).slice(-2000);});proc.on('error',finish);proc.on('close',code=>finish(code===0?null:Error(error||'Runtime calibration unavailable.')));}).finally(()=>{
        for(const file of [input,output,html,log]){
          try{rmSync(file,{force:true});}catch{}
        }
      });
      const normalized=normalizeResult(report.json),work=(normalized.iterations||500)+normalized.comparisons.reduce((n,r)=>n+(r.iterations||500),0),engineSeconds=normalized.elapsedSeconds||report.seconds,init=report.json.sim?.statistics?.init_time_seconds||0;sample={seconds:report.seconds,work,startupSeconds:Math.max(0,report.seconds-engineSeconds)+init,secondsPerIteration:Math.max(0.0000001,(engineSeconds-init)/work),iterations:normalized.iterations||500,errorPct:normalized.error/normalized.dps*100,source:'Short calibration on this computer'};atomicJson(path,sample);
    }
    return runtimeEstimate(request,Math.max(0,Number(count)||0),sample,settings);
  }
  foodUsage(){
    const usage={};
    for(const job of this.jobs.values()){
      if(job.status!=='completed')continue;
      const food=job.result?.consumables?.food;
      if(food&&food!=='disabled'&&food!=='none'){
        const token=normalizeConsumableValue(food);
        usage[token]=(usage[token]||0)+1;
      }
    }
    return usage;
  }
  listJobs(){return [...this.jobs.values()].sort((a,b)=>b.createdAt-a.createdAt).map(({request,result,log,input,artifacts,batches,screening,provenance,character,...job})=>({...job,character:character?Object.fromEntries(['name','class','spec','race','level','region','realm'].map(key=>[key,character[key]])):null,queuePosition:job.status==='queued'?this.pending.findIndex(j=>j.id===job.id)+1:null,dps:result?.dps??null,comparisonCount:result?.comparisonCount??result?.comparisons?.length??0}));}
  getJob(id){const job=this.jobs.get(id);if(!job)throw Error('Simulation not found.');return structuredClone({...job,queuePosition:job.status==='queued'?this.pending.findIndex(j=>j.id===job.id)+1:null});}
  async rankingPage(id,p={}){
    const job=this.jobs.get(id);if(!job)throw Error('Simulation not found.');
    if(job.result?.rankingsStored)return this.rankings.call(join(this.jobDirectory(id),'rankings.sqlite'),'page',{...p,stage:job.result.stage});
    const rows=(job.result?.comparisons||[]).filter(row=>(!p.group||dropGroupKey(row)===p.group)&&dropRankingSearch(row).includes(String(p.filter||'').trim().toLowerCase()));
    const offset=Math.max(0,Math.trunc(Number(p.offset)||0)),limit=Math.max(1,Math.min(100,Math.trunc(Number(p.limit)||25)));return{total:rows.length,offset,limit,rows:structuredClone(rows.slice(offset,offset+limit))};
  }
  async rankingRows(id,names){
    const job=this.jobs.get(id);if(!job)throw Error('Simulation not found.');
    if(job.result?.rankingsStored)return this.rankings.call(join(this.jobDirectory(id),'rankings.sqlite'),'find',{names,stage:job.result.stage});
    return structuredClone((job.result?.comparisons||[]).filter(r=>names.includes(r.name)));
  }
  async sidegrade(id,tolerance){
    const job=this.jobs.get(id);
    if(job?.type!=='topgear'||job.status!=='completed'||job.result?.partial)throw Error('Fewest gear changes requires a completed Top Gear report.');
    if(!Number.isFinite(tolerance)||tolerance<0||tolerance>5)throw Error('Choose a DPS loss limit between 0% and 5%.');
    const result=job.result;
    const equippedDps=result?.dps;
    const leaderDps=result?.comparisons?.[0]?.dps;
    if(!Number.isFinite(equippedDps)||equippedDps<=0||!Number.isFinite(leaderDps))throw Error('This report has no measured gear comparison.');
    const bestDps=Math.max(equippedDps,leaderDps);
    const query={minimumDps:bestDps*(1-tolerance/100),equippedDps,equipped:parseProfile(job.request.profile).equipped};
    const match=result.rankingsStored
      ?await this.rankings.call(join(this.jobDirectory(id),'rankings.sqlite'),'sidegrade',{...query,stage:result.stage})
      :fewestGearChanges(result.comparisons,query);
    if(!match)return null;
    const lossDps=bestDps-match.dps;
    return {...match,lossDps,lossPct:100*lossDps/bestDps};
  }
  async exportRankings(id,kind,destination){
    const job=this.jobs.get(id);if(!job)throw Error('Simulation not found.');if(!['csv','json'].includes(kind))throw Error('Unknown ranking export.');
    if(job.result?.rankingsStored)return this.rankings.call(join(this.jobDirectory(id),'rankings.sqlite'),'export',{kind,destination,stage:job.result.stage,summary:job.result});
    writeFileSync(destination,kind==='csv'?resultCsv(job.result):this.artifact(id,'json'));
  }
  jobDirectory(id){if(!this.jobs.has(id)||!/^[\w-]+$/.test(id))throw Error('Invalid simulation identifier.');return join(this.root,id);}
  artifact(id,kind){const job=this.jobs.get(id);if(!job)throw Error('Simulation not found.');const name={input:'input.simc',original:'original.simc',json:'result.json',log:'output.log'}[kind];if(!name)throw Error('Unknown artifact type.');const path=join(this.jobDirectory(id),name);return existsSync(path)?readFileSync(path,'utf8'):'';}
  artifactPreview(id,kind){
    const name={input:'input.simc',original:'original.simc',json:'result.json',log:'output.log'}[kind];if(!name)throw Error('Unknown artifact type.');const path=join(this.jobDirectory(id),name);if(!existsSync(path))return '';
    const fd=openSync(path,'r');try{const size=fstatSync(fd).size,limit=1024*1024,buffer=Buffer.alloc(Math.min(size,limit)),position=kind==='log'?Math.max(0,size-limit):0;readSync(fd,buffer,0,buffer.length,position);return(size>limit?`# Preview limited to ${kind==='log'?'the last':'the first'} 1 MiB. Export the saved artifact for the complete file.\n\n`:'')+buffer.toString('utf8');}finally{closeSync(fd);}
  }
  save(job,notify=true){atomicJson(join(this.jobDirectory(job.id),'job.json'),job);if(notify)this.onChange();}
  async submit(request,{preparationId=randomUUID()}={}){
    if(this.closed)throw Error('SimLabs is shutting down.');
    if(this.preparations.has(preparationId))throw Error('This simulation is already being prepared.');
    const controller=new AbortController();
    this.preparations.set(preparationId,controller);
    try{return await this.prepareSubmission(request,controller.signal);}
    catch(error){if(controller.signal.aborted)return null;throw error;}
    finally{this.preparations.delete(preparationId);}
  }
  cancelPreparation(id){
    const controller=this.preparations.get(id);
    if(!controller)return false;
    controller.abort();
    return true;
  }
  async prepareSubmission(request,signal){
    request=this.prepareRequest(request);if(request.dropConfig)request={...request,dropConfigResolved:request.dropConfig,dropConfig:undefined};
    const summary=await this.preview(request,{signal});
    signal.throwIfAborted();
    if(['topgear','droptimizer','compare','optimize'].includes(request.type)&&summary.count===0)throw Error('No valid alternative configurations were selected. Choose an alternative to the equipped baseline.');
    const id=randomUUID(),engine=this.getEngine();if(!existsSync(engine.path))throw Error('The bundled SimulationCraft executable is missing. Repair the installation.');
    const job={id,name:String(request.name||`${summary.character.name} · ${request.type}`).slice(0,160),type:request.type,character:summary.character,status:'queued',createdAt:Date.now(),progress:{phase:'Queued',percent:0},engine,request:structuredClone(request),warnings:summary.warnings,count:summary.count,result:null,error:null,batches:[]};
    const dataPath=this.getDataPath?.()||join(this.resourcesDir,'data','loot.json'),dataBytes=readFileSync(dataPath),dataset=JSON.parse(dataBytes);
    const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex'),generated=buildInput(request.profile,request.options,request.type,this.getSettings()),mode=request.type==='advanced'?'script':[...generated.matchAll(/^\s*ptr\s*=\s*(\d+)/gm)].at(-1)?.[1]==='1'?'ptr':'live';
    job.provenance=captureProvenance(engine,dataset,mode,{loot:createHash('sha256').update(dataBytes).digest('hex'),policy:digest(join(this.resourcesDir,'data/season.json')),customization:digest(join(this.resourcesDir,'data/customization.json')),items:digest(join(this.resourcesDir,'data/items.json')),...(mode==='ptr'&&this.ptrItems?.engineCommit===engine.commit?{ptrItems:digest(join(this.resourcesDir,'data/items-ptr.json'))}:{})});
    this.jobs.set(id,job);mkdirSync(this.jobDirectory(id),{recursive:true});writeFileSync(join(this.jobDirectory(id),'original.simc'),request.profile);this.save(job);this.pending.push(job);queueMicrotask(()=>this.pump());return structuredClone(job);
  }
  reservations(except){
    // Keep one thread available for each active job between native batches.
    return [...this.active].filter(id=>id!==except).map(id=>this.processes.has(id)?this.jobs.get(id).actualThreads:1);
  }
  pump(){
    if(this.closed||this.inspectProcesses.size)return;
    const capacity=availableParallelism();
    const max=Math.max(1,Math.min(4,Number(this.getSettings().maxJobs)||1,capacity));
    while(this.active.size<max&&this.pending.length){
      if(this.reservations().reduce((n,t)=>n+t,0)>=capacity)break;
      const job=this.pending.shift();
      if(job.status==='cancelled')continue;
      this.active.add(job.id);
      this.execute(job).catch(error=>{
        job.status=job.cancelRequested?'cancelled':'failed';
        job.error=job.cancelRequested?null:error.message;
        if(job.result)job.result.partial=true;
      }).finally(()=>{
        job.finishedAt=Date.now();
        job.duration=(job.finishedAt-job.startedAt)/1000;
        this.active.delete(job.id);
        this.save(job);
        this.pump();
      });
    }
  }
  async execute(job){
    const dir=this.jobDirectory(job.id),settings=this.getSettings(),request=job.request;
    job.status='preparing';job.startedAt=Date.now();job.progress={phase:'Preparing real SimulationCraft input',percent:0};this.save(job);
    const options=normalizeOptions(request.options,settings),base=buildInput(request.profile,options,request.type,settings);
    writeFileSync(join(dir,'input.simc'),base);
    const plan=comparisonPlan(request,this.metadataFor(request),this.folio,this.catalog);
    const {batchSize,screening,screenIterations,minimumFinalists,scout,adaptiveDrops,skipReason,rankingsStored:stored}=comparisonExecution(request,job.count,settings);
    if(skipReason)plan.warnings.push(skipReason+'. All candidates went directly to final precision.');
    const allRows=[],rankingPath=join(dir,'rankings.sqlite');
    const audit={total:0,above:0,unknown:0,worst:0};
    const processBatches=async(iterable,stage,total)=>{
      let batch=[],done=0,batchNumber=0,baseline=null;job.remainingEstimate=null;
      const passTiming={batches:0,setups:0,work:0,wall:0,compute:0};
      const stageName=scout?({scout:'Pass 1 of 3 · Preliminary',screen:'Pass 2 of 3 · Screening',final:'Pass 3 of 3 · Final precision'})[stage]:screening?(stage==='screen'?'Pass 1 of 2 · Screening':'Pass 2 of 2 · Final precision'):'Simulating';
      const exact=stage==='final'&&['droptimizer','topgear'].includes(job.type)?new ExactSetups():null;
      const runNative=async(sets)=>{
        if(job.cancelRequested)throw Error('Cancelled');
        const screenOptions=stage!=='final'?{...options,iterations:stage==='scout'?scout.iterations:screenIterations,targetError:0}:options;
        const stageBase=stage!=='final'
          ?buildInput(request.profile,screenOptions,request.type,settings)+`\niterations=${screenOptions.iterations}\ntarget_error=0\n`
          :base;
        const input=sets.length?profilesetInput(stageBase,sets):stageBase;
        const sub=join(dir,`${stage}-${String(batchNumber).padStart(4,'0')}`);mkdirSync(sub,{recursive:true});writeFileSync(join(sub,'input.simc'),input);
        if(batchNumber===1)writeFileSync(join(dir,'input.simc'),input);
        const batchStarted=Date.now();const report=await this.runProcess(job,input,sub,{stageName,done,total,sets:sets.length,options:screenOptions,batchNumber,batchSize});
        const result=normalizeResult(report,exact?sets.map(({name})=>({name})):sets);
        if(job.type==='quick'){
          // SimC can replace its JSON "iterations" setting with the early-stop count.
          const configured=[...input.matchAll(/^[ \t]*iterations[ \t]*=[ \t]*([+-]?\d+)[ \t]*$/gm)].at(-1);
          if(configured)result.precision.limit=iterationLimit(Math.max(0,Number(configured[1])));
        }
        if(existsSync(join(sub,'report.html'))){
          const html=readFileSync(join(sub,'report.html'),'utf8');
          result.distribution=nativeDpsDistribution(html);
          if(result.distribution)result.distributionNotice='Observed histogram bins from the native SimulationCraft HTML report.';
          if(!baseline&&report.sim?.players?.length===1){
            result.equipment=withNativeGearDetails(result.equipment,nativeGearDetails(html,result.equipment));
          }
        }
        if(!baseline&&report.sim?.players?.length===1){
          result.equipment=withItemObservations(result.equipment,report.sim.players[0]);
        }
        if(result.dps===null)throw Error('The engine did not report a finite DPS value. See its raw output.');
        if(sets.length&&result.comparisons.length!==sets.length)throw Error(`The engine returned ${result.comparisons.length} of ${sets.length} requested profile sets. The incomplete run was not ranked as complete.`);
        if(sets.length){
          const pending=new Set(sets.map(set=>set.name));
          for(const row of result.comparisons){
            if(!pending.delete(row.name)||!Number.isFinite(row.dps))
              throw Error('SimulationCraft returned a duplicate, unexpected or invalid setup. Rankings were stopped.');
          }
        }
        const wallSeconds=(Date.now()-batchStarted)/1000,workIterations=(result.iterations||1)+result.comparisons.reduce((n,r)=>n+(r.iterations||result.iterations||1),0),engineSeconds=result.elapsedSeconds||wallSeconds,init=report.sim?.statistics?.init_time_seconds||0,computeSeconds=Math.max(0.0000001,Math.min(wallSeconds,engineSeconds-init));
        const batchRecord={stage,directory:sub,sets:sets.map(s=>s.name),baselineDps:result.dps,baselineError:result.error,baselineIterations:result.iterations,actualThreads:job.actualThreads,wallSeconds,workIterations,computeSeconds};
        batchRecord.profilesetWorkers=job.profilesetWorkers;
        appendFileSync(join(dir,'batches.jsonl'),JSON.stringify(batchRecord)+'\n');
        job.batches.push(batchRecord);if(stored&&job.batches.length>20)job.batches.shift();
        const timing=job.batchTiming??={count:0,wallSeconds:0,workIterations:0,computeSeconds:0};timing.count++;timing.wallSeconds+=wallSeconds;timing.workIterations+=workIterations;timing.computeSeconds+=computeSeconds;
        if(!baseline){baseline=result;writeFileSync(join(dir,'result.json'),JSON.stringify(report));job.artifacts={html:join(sub,'report.html'),json:join(dir,'result.json'),input:join(dir,'input.simc'),log:join(dir,'output.log')};}
        const measured=result.comparisons.map(row=>({...row,stage,baselineDps:result.dps,baselineError:result.error,baselineIterations:result.iterations}));
        if(stage==='final'&&sets.length)recordFinalPrecision(audit,measured,result.precision.target);
        if(adaptiveDrops)for(const row of measured){
          row.precisionPass=stage;
          row.clearLoss=rankingConfidence(row).state==='lower'&&row.iterations>=2&&row.baselineIterations>=2;
        }
        return {measured,batchRecord};
      };
      const runBatch=async(sets)=>{
        batchNumber++;
        const group=exact?.prepare(sets);
        const native=group?.native??sets;
        const run=native.length||!baseline?await runNative(native):null;
        const measured=group?group.expand(run?.measured??[]):run.measured;
        const batchRecord=run?.batchRecord;
        if(exact?.reused)job.exactReuse={rows:exact.reused,equivalentFights:exact.savedFights};
        let comparisons;
        if(stored){await this.rankings.call(rankingPath,'append',{rows:measured});comparisons=(await this.rankings.call(rankingPath,'page',{stage,limit:100})).rows;}
        else{allRows.push(...measured);comparisons=allRows.filter(r=>r.stage===stage).sort((a,b)=>b.dps-a.dps);}
        done+=sets.length;job.remainingEstimate=batchRecord?recordPassTiming(passTiming,batchRecord,total-done,batchSize,stage):null;job.result={...baseline,comparisons,comparisonCount:done,rankingsStored:stored,partial:done<total,stage};if(stored&&job.type==='droptimizer')job.result.dropGroups=await this.rankings.call(rankingPath,'groups',{stage});job.progress={phase:stageName,percent:100*(done+batchNumber)/(total+Math.max(1,Math.ceil(total/batchSize))),done,total,batchNumber,batches:Math.max(1,Math.ceil(total/batchSize))};this.save(job);
        await nextTick();
      };
      for await(const set of iterable){
        if(set===null)await nextTick();
        if(job.cancelRequested)throw Error('Cancelled');
        if(set===null)continue;
        batch.push(set);
        if(batch.length>=batchSize){await runBatch(batch);batch=[];}
      }
      if(batch.length||!batchNumber)await runBatch(batch);
      return baseline;
    };
    if(adaptiveDrops){
      const early=[],store=this.rankings;
      async function* advance(stage){
        let after=0;
        while(true){
          const page=await store.call(rankingPath,'dropAdvance',{stage,after});
          if(!page.rows.length)return;
          yield* page.rows;
          after=page.after;
        }
      }
      let candidates=plan.generate({checkpoint:planCheckpoint()}),remaining=job.count;
      const counts={};
      for(const stage of ['scout','screen']){
        await processBatches(candidates,stage,remaining);
        if(stored){
          remaining-=await store.call(rankingPath,'dropScreen',{stage,minimum:minimumFinalists});
          candidates=advance(stage);
        }else{
          const ranked=allRows.splice(0).sort((a,b)=>b.delta-a.delta);
          candidates=[];
          for(const [i,row] of ranked.entries()){
            if(i>=minimumFinalists&&row.clearLoss)early.push({...row,stage:'final'});
            else candidates.push(row);
          }
          remaining=candidates.length;
        }
        counts[stage]=remaining;
      }
      job.screening={adaptiveDrops:true,evaluated:job.count,retested:counts.scout,retained:remaining,rankingsStored:stored};
      await processBatches(candidates,'final',remaining);
      if(stored){
        await store.call(rankingPath,'dropFinish');
        const page=await store.call(rankingPath,'page',{stage:'final',limit:100});
        job.result.comparisons=page.rows;
        job.result.comparisonCount=page.total;
        job.result.dropGroups=await store.call(rankingPath,'groups',{stage:'final'});
      }else{
        job.result.comparisons.push(...early);
        job.result.comparisonCount=job.result.comparisons.length;
      }
      if(job.result.comparisonCount!==job.count)throw Error('Adaptive drop rankings are incomplete.');
    }else if(screening){
      let candidates=plan.generate({checkpoint:planCheckpoint()});
      if(scout){
        await processBatches(candidates,'scout',job.count);
        const store=this.rankings;
        async function* leaders(){
          let cursor=null,left=scout.advance;
          while(left){
            const page=await store.call(rankingPath,'scoutPage',{cursor,limit:Math.min(100,left)});
            if(!page.rows.length)throw Error('Incomplete preliminary rankings.');
            yield* page.rows;
            left-=page.rows.length;
            cursor=page.cursor;
          }
        }
        candidates=stored?leaders():allRows.splice(0).sort((a,b)=>b.dps-a.dps).slice(0,scout.advance);
      }
      await processBatches(candidates,'screen',scout?.advance??job.count);
      const screened=stored?job.result.comparisons:[...allRows].sort((a,b)=>b.dps-a.dps),best=screened[0];
      // Retain all candidates whose confidence intervals overlap the screening leader.
      const shortlist=request.strategy?.shortlist===true;
      const finalistQuery={minimum:minimumFinalists,error:best.error,threshold:best.dps-(best.error||0),shortlist};
      const finalists=stored?null:shortlist?screened.slice(0,minimumFinalists):screened.filter((r,i)=>i<minimumFinalists||r.error===null||best.error===null||r.dps+r.error>=best.dps-best.error);
      const retained=stored?await this.rankings.call(rankingPath,'finalists',finalistQuery):finalists.length;
      job.screening={evaluated:job.count,scout,retained,rows:screened,rankingsStored:stored};
      const store=this.rankings;
      async function* retainedSets(){let after=0;while(true){const page=await store.call(rankingPath,'finalistPage',{...finalistQuery,after});for(const row of page.rows)yield row;if(!page.rows.length)break;after=page.after;}}
      await processBatches(stored?retainedSets():finalists,'final',retained);
    }else await processBatches(plan.generate({checkpoint:planCheckpoint()}),'final',job.count);
    if(job.cancelRequested)throw Error('Cancelled');
    job.status='processing';this.save(job);
    if(job.exactReuse)job.result.exactReuse=job.exactReuse;
    job.result.partial=false;job.result.warnings=[...new Set([...job.warnings,...plan.warnings])];job.result.comparisons.sort((a,b)=>b.dps-a.dps);
    if(audit.total){
      job.result.finalPrecision=audit;
      if(audit.above||audit.unknown){
        const notices=[];
        if(audit.above)notices.push(`${audit.above} of ${audit.total} final setups had a DPS margin above ${audit.target}%.`);
        if(audit.unknown)notices.push(`DPS precision was unavailable for ${audit.unknown} final setups.`);
        job.result.warnings.push(notices.join(' ')+' Treat close rankings as uncertain. Check the fight limit and the selected role.');
      }
    }
    atomicJson(join(dir,'summary.json'),job.result);
    job.status='completed';job.remainingEstimate=null;job.progress={phase:'Completed',percent:100};
  }
  runProcess(job,input,dir,context){
    const {options}=context;
    return new Promise((resolveRun,reject)=>{
      if(job.cancelRequested){reject(Error('Cancelled'));return;}
      const settings=this.getSettings();
      if(job.batches.length&&this.pending.length)this.pump();
      const threads=effectiveThreads(options,settings,this.reservations(job.id));
      if(!threads){reject(Error('No CPU threads available for this batch.'));return;}
      if(this.active.size>1)for(const id of this.active)this.jobs.get(id).sharedCpu=true;
      // Only process/output/resource settings are enforced on Advanced input. Its original bytes remain untouched.
      const workerSize=profilesetWorkerSize(job,context,threads,settings);
      job.profilesetWorkers=workerSize?Math.floor(threads/workerSize):1;
      const args=[join(dir,'input.simc'),`json2=${join(dir,'result.json')}`,`html=${join(dir,'report.html')}`,`output=${join(dir,'native.txt')}`,`threads=${threads}`,`profileset_work_threads=${workerSize}`,'report_details=1','item_db_source=local'];
      atomicJson(join(dir,'invocation.json'),{executable:job.engine.path,args,cwd:dir,engine:job.engine});
      job.minThreads=Math.min(job.minThreads??threads,threads);job.maxThreads=Math.max(job.maxThreads??threads,threads);
      job.actualThreads=threads;job.status='running';job.progress=passProgress(context);this.save(job);
      const proc=spawn(job.engine.path,args,{cwd:dir,shell:false,windowsHide:true,detached:process.platform!=='win32',stdio:['ignore','pipe','pipe']});this.processes.set(job.id,proc);job.pid=proc.pid;
      const logs=[];let logError=null;
      let buffer='',last=0,tail='',settled=false,timedOut=false;
      const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);
        for(const fd of logs){try{closeSync(fd);}catch(cause){logError??=cause;}}
        if(logError)error=Error('Unable to write simulation log. '+logError.message);
        this.processes.delete(job.id);delete job.pid;error?reject(error):resolveRun(value);};
      const timer=setTimeout(()=>{timedOut=true;this.killProcess(proc);},Math.max(1,Number(settings.timeoutMinutes)||120)*60000);
      const onData=chunk=>{
        if(settled||logError)return;
        try{
          if(!logs.length){
            logs.push(openSync(join(dir,'output.log'),'a'));
            logs.push(openSync(join(this.jobDirectory(job.id),'output.log'),'a'));
          }
          for(const fd of logs)appendFileSync(fd,chunk);
        }catch(error){logError=error;this.killProcess(proc);return;}
        const str=chunk.toString();
        tail=(tail+str).slice(-16000);buffer+=str;
        const lines=buffer.split(/[\r\n]/);buffer=lines.pop();
        if(Date.now()-last<=120)return;
        for(let index=lines.length-1;index>=0;index--){
          const p=parseProgress(lines[index]);
          if(p){last=Date.now();job.progress=passProgress(context,p);this.onChange();break;}
        }
      };
      proc.stdout.on('data',onData);proc.stderr.on('data',onData);
      proc.on('error',error=>finish(Error(`Unable to launch bundled engine: ${error.message}`)));
      proc.on('close',code=>{
        if(job.cancelRequested)return finish(Error('Cancelled'));
        if(timedOut)return finish(Error('Simulation exceeded the configured timeout and was terminated.'));
        const path=join(dir,'result.json');if(code!==0||!existsSync(path)){const native=existsSync(join(dir,'native.txt'))?readFileSync(join(dir,'native.txt'),'utf8'):'';if(native)appendFileSync(join(this.jobDirectory(job.id),'output.log'),native);const message=(tail+'\n'+native).split(/[\r\n]/).filter(l=>/Error:|error!|Unable|Invalid|Cannot|Unknown option|Incorrect|Unexpected/.test(l)).slice(-12).join('\n');return finish(Error(message||`SimulationCraft exited with code ${code}. ${tail.slice(-3000)}`));}
        try{const report=JSON.parse(readFileSync(path,'utf8'));finish(null,report);}catch(error){finish(Error(`Invalid engine JSON output: ${error.message}`));}
      });
    });
  }
  killProcess(proc){if(!proc?.pid)return;if(process.platform==='win32'){const killer=spawn(join(process.env.SystemRoot||'C:/Windows','System32','taskkill.exe'),['/pid',String(proc.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});killer.on('error',()=>proc.kill('SIGKILL'));killer.on('close',()=>{if(proc.exitCode===null)proc.kill('SIGKILL');});const fallback=setTimeout(()=>{if(proc.exitCode===null)proc.kill('SIGKILL');},500);fallback.unref();}else{try{process.kill(-proc.pid,'SIGKILL');}catch{proc.kill('SIGKILL');}}}
  async cancel(id){const job=this.jobs.get(id);if(!job)throw Error('Simulation not found.');if(terminal.has(job.status))return false;job.cancelRequested=true;if(job.status==='queued'){this.pending=this.pending.filter(j=>j.id!==id);job.status='cancelled';job.finishedAt=Date.now();}else this.killProcess(this.processes.get(id));this.save(job);return true;}
  rename(id,name){const job=this.jobs.get(id);if(!job)throw Error('Simulation not found.');job.name=String(name).trim().slice(0,160)||job.name;this.save(job);return job;}
  remove(id){const job=this.jobs.get(id);if(!job)throw Error('Simulation not found.');if(!terminal.has(job.status))throw Error('Cancel the running job before deleting it.');const path=this.jobDirectory(id);rmSync(path,{recursive:true,force:true});this.jobs.delete(id);this.onChange();}
  async shutdown(){this.closed=true;for(const controller of this.preparations.values())controller.abort();for(const proc of this.inspectProcesses)proc.kill('SIGKILL');for(const job of this.jobs.values())if(job.status==='queued'){job.progress={phase:'Queued for next launch',percent:0};this.save(job);}else if(!terminal.has(job.status))await this.cancel(job.id);if(!this.active.size&&!this.preparations.size)return;await new Promise(resolveDone=>{const interval=setInterval(()=>{if(!this.active.size&&!this.preparations.size){clearInterval(interval);clearTimeout(timeout);resolveDone();}},50);const timeout=setTimeout(()=>{clearInterval(interval);resolveDone();},5000);});}
}
