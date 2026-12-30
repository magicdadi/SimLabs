import {GEAR_SLOTS} from './profile.mjs';
import {itemSignature} from './report-view.mjs';

const aliases={shoulders:'shoulder',wrists:'wrist'};
const gearDirective=new RegExp(`^(${[...GEAR_SLOTS,...Object.keys(aliases)].join('|')})\\s*=(.*)$`);

function changedSlots(overrides,equipped){
  const lines=Array.isArray(overrides)?overrides:String(overrides??'').split(/\r?\n/);
  const values=new Map();
  let hasDirective=false;
  for(const raw of lines){
    const line=String(raw).trim();
    if(!/^[a-z_][\w.]*\s*=/i.test(line))continue;
    hasDirective=true;
    const match=line.match(gearDirective);
    if(match)values.set(aliases[match[1]]||match[1],itemSignature(line));
  }
  if(!hasDirective)return null;
  let changes=0;
  for(const [slot,value] of values)if(value!==(equipped[slot]??''))changes++;
  return changes;
}

export function fewestGearChanges(rows,{minimumDps,equippedDps,equipped}){
  const signatures=Object.fromEntries(Object.entries(equipped).map(([slot,line])=>[slot,itemSignature(line)]));
  let best=equippedDps>=minimumDps?{row:null,changes:0,dps:equippedDps}:null;
  for(const row of rows){
    if(!Number.isFinite(row.dps)||row.dps<minimumDps||row.dps<=0)continue;
    const changes=changedSlots(row.overrides,signatures);
    if(changes===null)continue;
    if(!best||changes<best.changes||(changes===best.changes&&row.dps>best.dps))best={row,changes,dps:row.dps};
  }
  return best;
}
