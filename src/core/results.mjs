// Report field mapping informed by Localbots (MIT), copyright 2026 balovich-matje,
// and SimulationCraft's json2 serializer. See bundled third-party notices.
import {rankingConfidence} from './ranking-confidence.mjs';
const num=value=>typeof value==='number'&&Number.isFinite(value)?value:null;
const mean=value=>num(typeof value==='object'?value?.mean:value);
export function normalizeResult(json,sets=[]) {
  const sim=json.sim,p=sim?.players?.[0];
  if(!p)throw new Error('SimulationCraft JSON contains no player result.');
  const cd=p.collected_data??{},dps=num(cd.dps?.mean),fightLength=num(cd.fight_length?.mean),totalDamage=num(cd.dmg?.mean);
  const standardError=num(cd.dps?.mean_std_dev),estimator=num(sim.options?.confidence_estimator),error=standardError!==null&&estimator!==null?standardError*estimator:null;
  const targetMetric=cd.target_metric;
  const metricError=num(targetMetric?.mean_std_dev);
  const precision={
    target:num(sim.options?.target_error),
    samples:num(cd.total_iterations)??num(cd.dps?.count),
    errorPct:targetMetric?.mean>0&&metricError!==null&&estimator!==null
      ?100*metricError*estimator/targetMetric.mean:null,
  };
  const stats=[...(p.stats??[]).map(s=>({...s,source:p.name})),...Object.entries(p.stats_pets??{}).flatMap(([source,ss])=>ss.map(s=>({...s,source})))];
  const abilities=stats.filter(s=>s.type==='damage'&&s.compound_amount>0).map(s=>({name:s.spell_name||s.name||(s.id?'Spell '+s.id:'Unnamed damage effect'),id:s.id??null,source:s.source,damage:num(s.compound_amount),dps:fightLength>0?s.compound_amount/fightLength:null,executes:mean(s.num_executes),share:totalDamage>0?s.compound_amount/totalDamage:null})).sort((a,b)=>b.damage-a.damage);
  const buffs=(p.buffs??[]).map(b=>({name:b.spell_name??b.name,id:b.spell??null,uptime:mean(b.uptime),count:mean(b.start)})).filter(b=>b.uptime!==null).sort((a,b)=>b.uptime-a.uptime);
  const sf=p.scale_factors??{},max=Math.max(0,...Object.values(sf).filter(v=>typeof v==='number'));
  const info=new Map(sets.map(s=>[s.name,s]));
  const comparisons=(sim.profilesets?.results??[]).map(r=>{
    const m=info.get(r.name)??{},value=num(r.mean),err=num(r.mean_error)??(num(r.mean_stddev)!==null&&estimator!==null?r.mean_stddev*estimator:null);
    const delta=value!==null&&dps!==null?value-dps:null,iterations=num(r.iterations),baselineIterations=num(cd.dps?.count);
    const confidence=rankingConfidence({delta,error:err,baselineError:error,iterations,baselineIterations});
    return {...m,name:r.name,dps:value,error:err,standardError:num(r.mean_stddev),min:num(r.min),max:num(r.max),iterations,delta,deltaPct:delta!==null&&dps>0?delta/dps*100:null,stats:r.overrides?.stats??r.stats??null,uncertain:confidence.state==='unknown'?null:confidence.state==='overlap'};
  }).sort((a,b)=>(b.dps??-Infinity)-(a.dps??-Infinity));
  const gearRatings=Object.fromEntries(['crit','haste','mastery','versatility'].map(k=>[k,Object.values(p.gear||{}).reduce((sum,item)=>sum+(Number(item[k+'_rating'])||0),0)]));
  return {precision,equipment:p.gear??{},consumables:Object.fromEntries(['flask','food','potion','augmentation','temporary_enchant'].map(k=>[k,p[k]??null])),gearRatings,player:{name:p.name,spec:p.specialization,race:p.race,level:p.level},players:sim.players.map(player=>({name:player.name,dps:num(player.collected_data?.dps?.mean)})),dps,error,standardError,confidence:num(sim.options?.confidence),min:num(cd.dps?.min),max:num(cd.dps?.max),median:num(cd.dps?.median),stdDev:num(cd.dps?.std_dev),distribution:null,distributionNotice:'The bundled engine does not include histogram buckets in json2. See the native HTML report for the observed DPS distribution.',iterations:num(cd.dps?.count),fightLength,targets:sim.targets?.length??null,elapsedSeconds:num(sim.statistics?.elapsed_time_seconds),engineVersion:json.version??null,buildInfo:sim.options?.dbc??null,abilities,buffs,stats:cd.buffed_stats??{},resources:Object.entries(cd.resource_lost??{}).map(([name,lost])=>({name,lost:mean(lost),overflowed:mean(cd.resource_overflowed?.[name]),remaining:mean(cd.combat_end_resource?.[name]),timeline:cd.resource_timelines?.[name]??null})),actions:cd.action_sequence??[],precombat:cd.action_sequence_precombat??[],scaleFactors:Object.entries(sf).map(([stat,value])=>({stat,value:num(value),error:null,normalized:max>0?value/max:null})).sort((a,b)=>b.value-a.value),comparisons,settings:sim.options??{},warnings:[]};
}

export function parseProgress(line) {
  const workers=line.match(/Profilesets\s+\((\d+)\*(\d+)\):\s*(\d+)\/(\d+)/);
  if(workers)return {phase:'Profilesets',workers:Number(workers[1]),finishedSets:Number(workers[3]),total:Number(workers[4])};
  const m=line.match(/Generating\s+([^:]+):\s+(.*?)\s*(\d+)\/(\d+)\s+\[[^\]]*\]\s+(\d+)\/(\d+)\s*(.*)$/);
  if(!m)return null;
  const [,phase,label,current,total,done,iterations,tail]=m;
  return {phase:phase.trim(),label:label.trim(),current:Number(current),total:Number(total),iterationsDone:Number(done),iterationsTotal:Number(iterations),percent:Math.min(100,Math.max(0,((Number(current)-1+Number(done)/Math.max(1,Number(iterations)))/Math.max(1,Number(total)))*100)),detail:tail};
}

export function resultCsv(result) {
  const rows=result?.comparisons?.length?[['Setup','DPS','Confidence half-width','DPS difference','Percent difference','Uncertain'],...result.comparisons.map(r=>[r.label??r.name,r.dps,r.error,r.delta,r.deltaPct,r.uncertain])]:[['Ability','DPS','Damage','Executions','Damage fraction'],...(result?.abilities??[]).map(a=>[a.name,a.dps,a.damage,a.executes,a.share])];
  return rows.map(row=>row.map(value=>`"${String(value??'').replace(/"/g,'""')}"`).join(',')).join('\r\n');
}

// Read JSON chart configuration embedded by the native report writer. Never evaluate HTML or JavaScript.
export function nativeDpsDistribution(html) {
  const match=/"target"\s*:\s*"actor1dps_dist"\s*,\s*"data"\s*:\s*/.exec(html);
  if(!match)return null;
  const start=match.index+match[0].length;let depth=0,quoted=false,escaped=false;
  for(let i=start;i<html.length;i++){const c=html[i];if(quoted){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')quoted=false;}else{if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){try{const chart=JSON.parse(html.slice(start,i+1));return chart.series?.[0]?.data?.map(point=>({dps:point.name,count:point.y}))??null;}catch{return null;}}}}
  return null;
}
