import{parentPort,workerData}from'node:worker_threads';
import{readFileSync}from'node:fs';
import{join}from'node:path';
import{comparisonPlan,countPlan}from'./gear.mjs';
import{selectDrops}from'./drop-selection.mjs';
import{selectItemMetadata,requestUsesPtr}from'./item-catalog.mjs';
import{parseProfile}from'./profile.mjs';
import{isWorkshopDropSource,workshopDrops}from'./workshop-drops.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const root=workerData.resourcesDir,base=read(join(root,'data/items.json')),catalog=read(join(root,'data/customization.json')),season=read(join(root,'data/season.json'));
catalog.season=season;let activeCount,activePath='',metadata=base,loot=null;
let ptrItems;try{ptrItems=read(join(root,'data/items-ptr.json'));}catch{}
parentPort.on('message',async({id,request,dataPath})=>{
 activeCount?.abort();
 const controller=new AbortController();
 activeCount=controller;
 try{
  if(dataPath!==activePath){loot=dataPath?read(dataPath):read(join(root,'data/loot.json'));metadata=loot.itemDefinitions||{...base};for(const item of loot.items||[])if(item.id)metadata[item.id]={...metadata[item.id],...item,ilvl:item.baseIlvl??metadata[item.id]?.ilvl};activePath=dataPath;}
  const ptr=requestUsesPtr(request);
  const currentMetadata=selectItemMetadata(metadata,ptrItems?.engineCommit===request.engineCommit?ptrItems:null,ptr);
  if(request.type==='droptimizer'&&request.dropConfig){
   const config=request.dropConfig;
   const candidates=isWorkshopDropSource(config.category)
    ?workshopDrops(config,parseProfile(request.profile,currentMetadata),currentMetadata,catalog,{ptr,engineCommit:request.engineCommit})
    :selectDrops(config,loot||read(join(root,'data/loot.json')),season);
   request={...request,drops:[...candidates,...(request.drops||[])]};
  }
  const plan=comparisonPlan(request,currentMetadata,season.omniumFolio||{},catalog);
  const count=await countPlan(plan,{signal:controller.signal});
  parentPort.postMessage({id,value:{count,gemSummary:plan.gemSummary,baseline:1,total:count+1,upperBound:String(plan.upperBound),warnings:[...new Set(plan.warnings)],character:plan.character}});
 }catch(e){parentPort.postMessage(controller.signal.aborted?{id,value:{stale:true}}:{id,error:e.message});}
 finally{if(activeCount===controller)activeCount=null;}
});
