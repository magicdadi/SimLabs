import {buildInput,GEAR_SLOTS,parseProfile} from './profile.mjs';

import {itemSignature} from './report-differences.mjs';
export {itemSignature};
export function reportSetup(job,row,metadata,catalog={}) {
  const overrides=Array.isArray(row?.overrides)?row.overrides.join('\n'):row?.overrides||'';
  const baselineInput=buildInput(job.request.profile,job.request.options,job.type);
  const input=baselineInput+'\n#\n'+overrides;
  const parsed=parseProfile(input,metadata),baseline=parseProfile(job.request.profile,metadata);
  const last=(items,slot)=>items.filter(i=>i.section==='Equipped'&&i.slot===slot).at(-1);
  const changedSlots=GEAR_SLOTS.filter(slot=>itemSignature(parsed.equipped[slot])!==itemSignature(baseline.equipped[slot]));
  const items=GEAR_SLOTS.map(slot=>{
    const item=last(parsed.items,slot),original=last(baseline.items,slot);if(!item)return null;
    const changed=changedSlots.includes(slot);
    const equipment=job.result?.equipment,alias=({shoulder:'shoulders',wrist:'wrists'})[slot];
    const native=!row||!changed?equipment?.[slot]||equipment?.[alias]:null;
    const nativeStats=row&&native?.itemObservations?{...native,itemObservations:undefined}:native;
    return {...item,ilvl:native?.ilevel||item.ilvl,nativeStats:nativeStats||null,changed,original:changed?original:null};
  }).filter(Boolean);
  const consumables=['flask','food','potion','augmentation','temporary_enchant'].map(kind=>{
    const reported=job.result?.consumables;
    const tokenFor=text=>[...text.matchAll(new RegExp('^[ \\t]*'+kind+'[ \\t]*=[ \\t]*([^\\r\\n#]+)','gm'))].at(-1)?.[1].trim()??(reported&&kind in reported?(reported[kind]||'disabled'):null);
    const originalToken=tokenFor(baselineInput),token=tokenFor(input);
    const definition=catalog.consumables?.find(c=>c.kind===kind&&c.token===token);
    const originalDefinition=catalog.consumables?.find(c=>c.kind===kind&&c.token===originalToken);
    return {kind,token,changed:token!==originalToken,originalToken,originalName:originalToken==='disabled'||originalToken==='none'?'None':originalDefinition?.name||originalToken?.replace(/_/g,' ')||'Not reported',id:definition?.id,quality:definition?.quality,rank:definition?.rank,name:token==='disabled'||token==='none'?'None':definition?.name||token?.replace(/_/g,' ')||'Not reported'};
  });
  const extra=overrides.split('\n').filter(l=>l.trim()&&!GEAR_SLOTS.some(slot=>l.startsWith(slot+'='))&&!consumables.some(c=>l.startsWith(c.kind+'=')));
  return {items,consumables,profile:input,extra,changedSlots};
}

export function reportRuntime(job) {
  if(typeof job.duration==='number'&&job.duration>=0)return job.duration;
  if(job.finishedAt&&job.startedAt)return Math.max(0,(job.finishedAt-job.startedAt)/1000);
  return null;
}
