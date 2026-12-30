// Index the primary spell in each cached equipment effect. Other spell links
// inside the description can point to secondary actions or conditional buffs.
export function indexItemEffects(tooltips){
  const index=new Map();
  for(const [itemId,tooltip] of Object.entries(tooltips)){
    const level=Number(tooltip?.level);
    if(!Number.isSafeInteger(level)||level<1||typeof tooltip?.html!=='string')continue;
    const effects=/<!--useText:0:(\d+)-->([\s\S]*?)<!--useText:\1-->/g;
    for(const [, ,html] of tooltip.html.matchAll(effects)){
      const effect=html.match(/^\s*<span\b[^>]*>\s*(Equip|Use|Chance on hit):\s*<!--useEffect:[\d:]+-->\s*<a\b[^>]*\bhref="\/spell=(\d+)(?:\/[^"]*)?"/);
      if(!effect)continue;
      const key=effect[2]+':'+effect[1];
      if(!index.has(key))index.set(key,new Map());
      const levels=index.get(key);
      if(!levels.has(level))levels.set(level,{html,level,itemId:Number(itemId)});
    }
  }
  return index;
}

export function referenceItemEffects(index,effects,targetLevel){
  if(!Array.isArray(effects))return {};
  const level=Number(targetLevel);
  const references={};
  for(const effect of effects.slice(0,32)){
    if(!Number.isSafeInteger(effect?.id)||!['Equip','Use','Chance on hit'].includes(effect?.label))continue;
    const key=effect.id+':'+effect.label;
    const levels=index.get(key);
    if(!levels)continue;
    let best;
    for(const row of levels.values()){
      if(!best||Math.abs(row.level-level)<Math.abs(best.level-level))best=row;
    }
    if(best)references[key]=best;
  }
  return references;
}
