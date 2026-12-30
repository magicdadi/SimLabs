// Compare each setup's reported DPS range with its own batch's equipped range.
// The native profile-set summary does not provide paired observations.
export function rankingConfidence({delta,error,baselineError,iterations,baselineIterations}){
  const reliableWidth=value=>Number.isFinite(value)&&value>=0;
  if(!Number.isFinite(delta)||!reliableWidth(error)||!reliableWidth(baselineError)
    ||[iterations,baselineIterations].some(samples=>Number.isFinite(samples)&&samples<2)){
    return {state:'unknown',margin:null};
  }
  const margin=error+baselineError;
  if(!Number.isFinite(margin))return {state:'unknown',margin:null};
  return {state:Math.abs(delta)<=margin?'overlap':delta>0?'higher':'lower',margin};
}

// Descriptive DPS precision only. The SimC stopping metric may differ by role.
export function recordFinalPrecision(audit,rows,target){
 if(!(target>0))return;
 audit.target=target;
 for(const row of rows){
   audit.total++;
   if(!(row.dps>0)||!Number.isFinite(row.error)||row.error<0||!(row.iterations>=2)){
     audit.unknown++;
     continue;
   }
   const margin=100*row.error/row.dps;
   if(margin>target)audit.above++;
   audit.worst=Math.max(audit.worst,margin);
 }
}
