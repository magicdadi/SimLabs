import {rankingConfidence} from './ranking-confidence.mjs';

export function dropLeaders(groups,query='',mode='all'){
 const phrase=query.trim().toLowerCase().replace(/\s+/g,' ');
 const terms=phrase.split(' ').filter(Boolean);
 const sourceMatch=phrase&&groups.some(group=>group.name.toLowerCase().includes(phrase));
 return groups.filter(({best,name})=>{
   if(mode==='positive'&&!(best.delta>0))return false;
   if(mode==='clear'&&rankingConfidence(best).state!=='higher')return false;
   if(/^\d+$/.test(phrase))return String(best.id)===phrase;
   if(sourceMatch)return name.toLowerCase().includes(phrase);
   const text=name.toLowerCase()+' '+dropRankingSearch(best)+' '+String(best.slot||'').replaceAll('_',' ').replace(/(finger|trinket)(\d)/,'$1 $2');
   return terms.every(term=>text.includes(term));
 });
}

export function dropAdvice(best,complete){
 if(!complete)return 'Partial results · more drops may change the order';
 if(best.delta<=0)return 'No tested drop beat equipped DPS';
 const state=rankingConfidence(best).state;
 if(state==='higher')return 'Higher DPS than equipped';
 if(state==='overlap')return 'Close to equipped · run more iterations before choosing';
 return 'Higher average · range unavailable';
}

// Group measured outcomes by source and distinct item, choosing the best
// destination slot for each item. These counts are not drop probabilities.
export function dropGroupKey(row){return JSON.stringify([row.source||'',row.boss||row.rewardSource||'']);}
export function dropRankingSearch(row){return `${row.label||''} ${row.name} ${row.id||''} ${row.slot||''} ${row.source||''} ${row.boss||row.rewardSource||''}`.toLowerCase();}
export function summarizeDrops(rows){
 const groups=new Map();
 for(const row of rows||[]){
  if(!Number.isFinite(row.dps)||!Number.isFinite(row.delta))continue;
  const key=dropGroupKey(row);let group=groups.get(key);
  if(!group){group={key,source:row.source||'',boss:row.boss||row.rewardSource||'',items:new Map()};groups.set(key,group);}
  const id=row.id??row.label??row.name,previous=group.items.get(id);
  if(!previous||row.delta>previous.delta)group.items.set(id,row);
 }
 return [...groups.values()].map(group=>{
  const items=[...group.items.values()].sort((a,b)=>b.delta-a.delta);
  return{key:group.key,source:group.source,boss:group.boss,name:[group.source,group.boss].filter(Boolean).join(' · ')||'Custom loot',best:items[0],total:items.length,above:items.filter(i=>i.delta>0).length,uncertain:items.filter(i=>i.delta>0&&i.uncertain).length};
 }).filter(group=>group.total).sort((a,b)=>b.best.delta-a.best.delta||a.name.localeCompare(b.name));
}
