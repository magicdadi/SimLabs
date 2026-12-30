import {eligibleSocketGems,ordinarySocket} from './socket-eligibility.mjs';
export {eligibleSocketGems};
import {field} from './profile.mjs';
import {reviseItemVariant} from './item-options.mjs';
import {requestUsesPtr} from './item-catalog.mjs';

const meta=g=>g?.name?.includes('Eversong Diamond');
const idsFor=(item)=>String(item.gems||field(item.line,'gem_id')||'').split('/').filter(Boolean);
export function selectedDiamonds(request,metadata){
 return [...new Set(Object.values(request.gemChoices||{}).flat().map(Number).filter(id=>meta(metadata[id])))];
}

function socketsFor(eq,request,metadata,catalog){
 const sockets=[],policy=request.enhancementPolicy;
 for(const[slot,item]of Object.entries(eq)){
  if(!item?.id)continue;
  const current=idsFor(item),n=Math.max(current.length,(item.sockets||[]).findLastIndex(Boolean)+1);
  const pool=[...new Set(request.gemChoices?.[slot]||request.gemChoices?.all||[])].map(Number);
  for(const id of pool)if(metadata[id]?.classId!==3)throw Error(`Gem ${id} is not in the local dataset.`);
  for(let index=0;index<n;index++){
   const type=item.sockets?.[index]||0;
   if(!type&&index>=current.length)continue;
   const eligible=eligibleSocketGems(item,index,pool,catalog),old=current[index]||'0';
   const fixed=!!(policy&&old!=='0'&&!policy.replaceExisting)||!eligible.length;
   const options=(fixed?[+old]:policy?eligible:[+old,...eligible]).filter((id,i,all)=>all.indexOf(id)===i).sort((a,b)=>a-b);
   const shared=!fixed&&!item.gemPlacementSensitive&&!item.socketBonus&&ordinarySocket(item,type);
   sockets.push({slot,index,old:+old,options,key:shared?`shared:${options.join('/')}`:`${slot}:${index}`,fixed});
  }
 }
 return sockets;
}
// These rank-two gems use the same two native stat coefficients. The first
// stat also identifies the color. Never merge across different color counts.
const hybridStats=new Map([
 [240890,[0,2]],[240892,[0,1]],[240894,[0,3]], // Peridot
 [240898,[1,2]],[240900,[1,0]],[240902,[1,3]], // Amethyst
 [240906,[2,0]],[240908,[2,1]],[240910,[2,3]], // Garnet
 [240914,[3,2]],[240916,[3,0]],[240918,[3,1]], // Lapis
]);
const signature=([major,minor])=>16**major+16**(4+minor);
export function compactGemPlan(eq,request,metadata,catalog,cache,countOnly=false){
 const policy=request.enhancementPolicy;
 if(!policy?.replaceExisting||policy.alwaysUseGem||
    !request.gemChoices?.all?.length||requestUsesPtr(request)||
    catalog?.engineCommit!=='1b05a8134b08ca7ca6eb504fb2b7c8676ed0ce3c'||
    (request.engineCommit&&request.engineCommit!==catalog.engineCommit))return;
 const sockets=socketsFor(eq,request,metadata,catalog);
 // Bound the in-memory optimization only. Other cases use the streaming planner.
 if(!sockets.length||sockets.length>9||sockets.some(s=>s.fixed||!s.key.startsWith('shared:')||s.key!==sockets[0].key)||
    Object.values(eq).some(i=>Number(i?.limitCategory)===698))return;
 const pool=sockets[0].options, metas=pool.filter(id=>id===240967||id===240983);
 const regular=pool.filter(id=>!metas.includes(id));
 if(!regular.length||regular.some(id=>!hybridStats.has(id)||metadata[id].limitCategory||metadata[id].uniqueEquipped))return;
 const old=sockets.map(s=>s.old),oldMeta=old.filter(id=>metas.includes(id));
 if(!metas.length||!policy.alwaysUse||!policy.onlyMaxColors||policy.mergeEquivalent===false){
   if(!countOnly)return;
   // Count unordered choices without building gear while the user is still
   // selecting gems. Each color contributes C(types + copies - 1, copies).
   const frequencies=[0,0,0,0];
   for(const id of regular)frequencies[hybridStats.get(id)[0]]++;
   const bins=frequencies.filter(Boolean);
   const ways=(n,maxColors)=>{
     const target=maxColors?Math.min(bins.length,n):0;
     function visit(i,left,used){
       if(i===bins.length)return Number(!left&&used>=target);
       let total=0,choices=1;
       for(let copies=0;copies<=left;copies++){
         total+=choices*visit(i+1,left-copies,used+Number(copies>0));
         choices=choices*(bins[i]+copies)/(copies+1);
       }
       return total;
     }
     return visit(0,n,0);
   };
   const required=metas.length&&policy.alwaysUse;
   const size=(required?0:ways(old.length,false))+metas.length*ways(old.length-1,policy.onlyMaxColors);
   const equipped=old.every(id=>pool.includes(id))&&oldMeta.length<=1&&(!required||oldMeta.length===1)&&
     (!policy.onlyMaxColors||!oldMeta.length||new Set(old.filter(id=>hybridStats.has(id)).map(id=>hybridStats.get(id)[0])).size===Math.min(bins.length,old.length-1));
   return {size,equipped};
 }
 const n=sockets.length-1,key=n+':'+sockets[0].key;
 let plans=cache.get(key);
 if(!plans){
   const options=regular.map(id=>({id,bit:1<<hybridStats.get(id)[0],delta:signature(hybridStats.get(id))}));
   const target=Math.min(n,new Set(options.map(o=>o.bit)).size);
   let states=new Map([[0,{ids:[],mask:0,colors:0}]]);
   for(let i=0;i<n;i++){
     const next=new Map();
     for(const [sum,state] of states)for(const {id,bit,delta} of options){
       const colors=state.colors+Number(!(state.mask&bit));
       if(colors+n-i-1<target||next.has(sum+delta))continue;
       next.set(sum+delta,{ids:[...state.ids,id],mask:state.mask|bit,colors});
     }
     states=next;
   }
   plans=states;
   cache.set(key,plans);
 }
 const sum=old.reduce((v,id)=>v+(hybridStats.has(id)?signature(hybridStats.get(id)):0),0);
 const equipped=oldMeta.length===1&&old.every(id=>pool.includes(id))&&plans.has(sum);
 return {size:plans.size*metas.length,equipped,*layouts(){
   for(const diamond of metas)for(const [total,state] of plans){
     if(equipped&&oldMeta[0]===diamond&&total===sum){yield null;continue;}
     const remaining=[diamond,...state.ids];
     const assigned=old.map(id=>{const i=remaining.indexOf(id);return i<0?0:remaining.splice(i,1)[0]});
     const slots=new Map();
     sockets.forEach(({slot,index},i)=>{
       if(!slots.has(slot))slots.set(slot,idsFor(eq[slot]));
       slots.get(slot)[index]=String(assigned[i]||remaining.shift());
     });
     yield slots;
   }
 }};
}
export function* gemLoadouts(equipment,request,character,metadata,catalog,checkpoint,compact,variants=new WeakMap()){
 if(compact){
   for(const slots of compact.layouts()){
     if(checkpoint?.())yield null;
     const next={...equipment};
     for(const [slot,ids] of slots||[]){
       const item=equipment[slot],gemKey=ids.join('/');
       if(gemKey===idsFor(item).join('/'))continue;
       // An individual item's gem layout recurs across many full loadouts.
       // Bound reuse per item so large searches still stream.
       if(!variants.has(item))variants.set(item,new Map());
       const byKey=variants.get(item);
       if(!byKey.has(gemKey)){
         if(byKey.size>=256)byKey.clear();
         const variant=reviseItemVariant(character,item,{...item.changes,gem_id:gemKey},metadata,catalog);
         byKey.set(gemKey,{...item,...variant,physicalKey:item.physicalKey||item.key,upgrade:item.upgrade,upgradeCosts:item.upgradeCosts,displayName:`${variant.name} [gems ${gemKey}]`});
       }
       next[slot]=byKey.get(gemKey);
     }
     yield next;
   }
   return;
 }
 const policy=request.enhancementPolicy||{};
 const diamonds=policy.alwaysUse?selectedDiamonds(request,metadata):[];
 const exact=policy.alwaysUseGem?Number(policy.alwaysUseGem):null;
 const diamondRequirement=1,exactRequirement=2;
 const required=new Map(diamonds.map(id=>[id,diamondRequirement]));
 let missing=diamonds.length?diamondRequirement:0;
 if(exact!==null){
  required.set(exact,(required.get(exact)||0)|exactRequirement);
  missing|=exactRequirement;
 }
 const groups=new Map(),mutable=new Map(),limits=new Map();
 const limitKey=id=>meta(metadata[id])?'meta':metadata[id]?.limitCategory?`category:${metadata[id].limitCategory}`:metadata[id]?.uniqueEquipped?`id:${id}`:null;
 const allowed=id=>{const key=limitKey(id);return !key||(limits.get(key)||0)<(meta(metadata[id])?1:metadata[id].limitCount||1);};
 const use=(id,delta)=>{const key=limitKey(id);if(key)limits.set(key,(limits.get(key)||0)+delta);};
 for(const socket of socketsFor(equipment,request,metadata,catalog)){
  if(socket.fixed){
   if(!allowed(socket.old))return;
   use(socket.old,1);
   missing&=~(required.get(socket.old)||0);
   continue;
  }
  if(!groups.has(socket.key))groups.set(socket.key,[]);
  groups.get(socket.key).push(socket);
  if(!mutable.has(socket.slot)){
   const original=idsFor(equipment[socket.slot]);
   mutable.set(socket.slot,{original,originalKey:original.join('/'),sockets:[]});
  }
  mutable.get(socket.slot).sockets.push(socket);
 }
 if(!mutable.size){
  if(!missing)yield {...equipment};
  return;
 }
 const rows=[...groups.values()].map(sockets=>{
  const options=sockets[0].options.map(id=>({id,meets:required.get(id)||0}));
  const remaining=new Array(options.length+1).fill(0);
  for(let i=options.length-1;i>=0;i--)remaining[i]=remaining[i+1]|options[i].meets;
  return {sockets,options,remaining};
 });
 const later=new Array(rows.length+1).fill(0);
 for(let i=rows.length-1;i>=0;i--)later[i]=later[i+1]|rows[i].remaining[0];
 // A requirement can only be met by a gem in the remaining options or socket groups.
 function* visit(groupIndex,unmet){
  if(checkpoint?.())yield null;
  if(unmet&~later[groupIndex])return;
  if(groupIndex===rows.length){
   const next={...equipment};
   for(const[slot,{original,originalKey,sockets}]of mutable){
    const item=equipment[slot],gems=[...original];
    for(const socket of sockets){
     while(gems.length<socket.index)gems.push('0');
     gems[socket.index]=String(socket.assigned);
    }
    const gemKey=gems.join('/');
    if(gemKey===originalKey)continue;
    const variant=reviseItemVariant(character,item,{...item.changes,gem_id:gemKey},metadata,catalog);
    next[slot]={...item,...variant,physicalKey:item.physicalKey||item.key,upgrade:item.upgrade,upgradeCosts:item.upgradeCosts,displayName:`${variant.name} [gems ${gemKey}]`};
   }
   yield next;return;
  }
  const {sockets,options,remaining}=rows[groupIndex];
  function* fill(index,start,requiredStill){
   if(index===sockets.length){yield* visit(groupIndex+1,requiredStill);return;}
   if(requiredStill&~(later[groupIndex+1]|remaining[start]))return;
   const socket=sockets[index];
   for(let choice=start;choice<options.length;choice++){
    if(checkpoint?.())yield null;
    const {id,meets}=options[choice];
    if(!allowed(id))continue;
    socket.assigned=id;use(id,1);
    yield* fill(index+1,choice,requiredStill&~meets);use(id,-1);
   }
  }
  yield* fill(0,0,unmet);
 }
 yield* visit(0,missing);
}

export const gearWithoutGems=eq=>Object.entries(eq).map(([slot,item])=>[slot,String(item?.line||'').split(',').slice(1).filter(s=>!s.startsWith('gem_id=')).sort().join(',')]);

export function sameGemLoadout(a,b,request,metadata,catalog){
 const signature=eq=>{
  const gear=gearWithoutGems(eq);
  const groups=new Map();for(const socket of socketsFor(eq,request,metadata,catalog)){const list=groups.get(socket.key)||[];list.push(socket.old);groups.set(socket.key,list);}
  return JSON.stringify([gear,[...groups].map(([key,ids])=>[key,ids.sort((a,b)=>a-b)])]);
 };
 return signature(a)===signature(b);
}
