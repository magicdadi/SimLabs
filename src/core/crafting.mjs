import recipeData from './recipe-data.json' with {type:'json'};
// An intrinsic item limit and a matching bonus represent one occupied slot.
export function equipmentLimits(item){
  const limits=new Map();
  if(item.limitCategory)limits.set(Number(item.limitCategory),item.limitCount??1);
  const bonuses=item.bonusIds??item.line?.match(/(?:^|,)bonus_id=([^,]+)/)?.[1];
  for(const bonus of String(bonuses||'').split('/')){
    if(bonus==='8960')limits.set(512,2);
    if(bonus==='13555')limits.set(697,1);
  }
  return limits;
}
export const recipeTiers=recipes=>[...(recipes?.tiers||[]),...(recipes?.rareTiers||[]),...(recipes?.pvpTiers||[])];
export function recipeDetails(item,tier,recipes,ptr=false){
  if(ptr||recipes?.build!==recipeData.build)return null;
  const rule=recipeData.rules[item.id];
  if(!rule)return null;
  const pvp=recipes.pvpItemIds?.includes(item.id);
  const allowed=recipeTiers(recipes).find(t=>t.id===tier&&
    (rule.sparks?['tidal','hero','myth'].includes(tier):pvp?!!t.pvpLevel:['adventurer','veteran'].includes(tier)));
  return {...rule,allowed,costs:allowed&&rule.sparks?{
    274476:rule.sparks,3445:tier==='hero'?rule.crests:0,3446:tier==='myth'?rule.crests:0,280562:0
  }:null};
}
export const SECONDARIES={32:'Critical Strike',36:'Haste',40:'Versatility',49:'Mastery'};
export const CRAFTING_MATERIALS=[
  {id:274476,name:'Spark of Tides',item:true},
  {id:3445,name:'Hero Mistcrest'},
  {id:3446,name:'Myth Mistcrest'},
  {id:280562,name:'Ascendant Venomstone',item:true},
];

export function validateCraftCosts(value){
  if(value==null)return null;
  if(typeof value!=='object'||Array.isArray(value))throw Error('Enter a crafting cost for each material.');
  const costs={};
  for(const [id,amount] of Object.entries(value)){
    if(!CRAFTING_MATERIALS.some(material=>String(material.id)===id)
      ||!Number.isInteger(amount)||amount<0||amount>100000)throw Error('Crafting costs must be whole numbers from 0 to 100,000.');
    costs[id]=amount;
  }
  if(!CRAFTING_MATERIALS.every(({id})=>Object.hasOwn(costs,id)))throw Error('Enter a cost for all four materials, using zero where none are required.');
  return costs;
}

export function hasSelectableCraftStats(item){
  return Boolean(item?.stats?.includes(24)&&item?.stats?.includes(25));
}

export function validateCraftStats(value){
  const ids=String(value).split('/').map(Number);
  if(ids.length!==2||ids.some(id=>!SECONDARIES[id]))throw Error('Choose two crafted secondary stats.');
  return ids.join('/');
}

export function resolveRecipePreset(definition,spec,recipes){
  if(!spec.recipeTier)return null;
  if(spec.ptr)throw Error('Recipe presets are verified in the pinned Live catalog. Use a manual level on PTR.');
  if(!recipes?.itemIds?.includes(definition.id))throw Error('This item has no verified recipe preset. Use a manual item level.');
  const rule=recipeDetails(definition,spec.recipeTier,recipes);
  const tier=rule?rule.allowed:recipes.tiers.find(entry=>entry.id===spec.recipeTier);
  if(!tier)throw Error('This recipe does not accept the selected crafting tier.');
  const rank=recipes.ranks.find(entry=>entry.quality===Number(spec.quality??5));
  if(!tier||!rank)throw Error('Choose a verified crafting tier and quality.');
  return {level:tier.baseLevel+rank.offset,bonusIds:[...tier.bonusIds,rank.bonusId]};
}

export function craftedDirective(definition,spec,season,recipes){
  const recipe=resolveRecipePreset(definition,spec,recipes);
  const level=recipe?.level??Number(spec.ilvl);
  const quality=Number(spec.quality??5);
  const stats=hasSelectableCraftStats(definition)?validateCraftStats(spec.stats):null;
  const embellishment=(season?.embellishmentOptions?.options||[]).find(option=>option.key===spec.embellishment);
  if(spec.embellishment&&!embellishment)throw Error('Unknown embellishment.');
  const rule=recipeDetails(definition,spec.recipeTier,recipes,spec.ptr);
  if(embellishment&&rule&&!rule.effects.includes(spec.embellishment))throw Error(embellishment.label+' is not supported by this recipe.');
  const effectIds=embellishment?[8960,embellishment.bonus,embellishment.secondBonus]:[];
  const bonusIds=[...(recipe?.bonusIds||[]),...effectIds].filter(Boolean).join('/')||null;
  const levelOption=recipe?'':`,ilevel=${level}`;
  const line=`${spec.slot}=,id=${definition.id}${levelOption},crafting_quality=${quality}${stats?`,crafted_stats=${stats}`:''}${bonusIds?`,bonus_id=${bonusIds}`:''}`;
  return {line,bonusIds,stats,level};
}

// Only offer a structured recraft when the original tier is unambiguous.
// Rebuild recipe bonuses without discarding sockets, tertiary stats or effects.
const sparkTiers=[
  {spark:12066,hero:13621,myth:13622,name:'Radiance'},
  {spark:13751,hero:13835,myth:13836,name:'Tidal'}
];
const tierBonuses=sparkTiers.flatMap(t=>[t.spark,t.hero,t.myth]);
export function recraftSource(item,catalog,ptr=false){
  if(!item||item.createdCrafted||item.createdSearchItem||item.catalyst||ptr)return null;
  const recipes=catalog?.recipePresets;
  const rule=recipeDetails(item,'tidal',recipes,ptr);
  if(!rule?.sparks)return null;
  const ids=String(item.bonusIds||'').split('/').filter(Boolean).map(Number);
  const origins=sparkTiers.filter(t=>ids.includes(t.spark));
  if(origins.length!==1)return null;
  const origin=origins[0],tier=ids.includes(origin.myth)?'myth':ids.includes(origin.hero)?'hero':'tidal';
  if(ids.filter(id=>tierBonuses.includes(id)).length!==(tier==='tidal'?1:2))return null;
  const ranks=recipes.ranks.filter(r=>ids.includes(r.bonusId));
  if(ranks.length!==1)return null;
  const current=origin.spark===13751;
  const tiers=recipes.tiers.filter(t=>!current||t.baseLevel>=recipes.tiers.find(v=>v.id===tier).baseLevel);
  const effects=(catalog.season?.embellishmentOptions?.options||[]).filter(e=>!e.secondBonus);
  const active=effects.filter(e=>ids.includes(e.bonus));
  const editable=active.length===Number(ids.includes(8960))&&!ids.includes(13555)&&!ids.includes(13454)
    &&active.every(e=>rule.effects.includes(e.key));
  return {origin:origin.name,ids,tiers,current,tier,quality:ranks[0].quality,
    effects:editable?effects.filter(e=>rule.effects.includes(e.key)):[],active:active[0]?.key||'',editable};
}

export function resolveRecraft(item,recraft,catalog,ptr=false){
  const source=recraftSource(item,catalog,ptr);
  if(!source)throw Error('Recrafting requires a supported Live Spark item with its original quality and tier bonuses.');
  const tier=source.tiers.find(t=>t.id===recraft.tier);
  const recipes=catalog.recipePresets;
  const rank=recipes.ranks.find(r=>r.quality===Number(recraft.quality));
  if(!tier||!rank)throw Error('Select a supported recraft tier and quality.');
  const rule=recipeDetails(item,tier.id,recipes);
  const costs={...rule.costs};
  if(source.current){
    costs[274476]=0;
    if(source.tier===tier.id){costs[3445]=0;costs[3446]=0;}
  }
  const replaced=new Set([...tierBonuses,...recipes.ranks.map(r=>r.bonusId)]);
  const added=[...tier.bonusIds,rank.bonusId];
  if(recraft.effect!=null&&recraft.effect!==source.active){
    if(!source.editable)throw Error('This effect must be preserved on the original recipe.');
    const effect=source.effects.find(e=>e.key===recraft.effect);
    if(!effect&&recraft.effect!=='')throw Error('This embellishment is not available for the selected recipe.');
    replaced.add(8960);
    for(const entry of source.effects)replaced.add(entry.bonus);
    if(effect)added.push(8960,effect.bonus);
  }
  const unchanged=source.current&&tier.id===source.tier&&rank.quality===source.quality&&
    (recraft.effect==null||recraft.effect===source.active);
  const bonusIds=unchanged?source.ids.join('/'):[...source.ids.filter(id=>!replaced.has(id)),...added].join('/');
  return {level:tier.baseLevel+rank.offset,quality:rank.quality,bonusIds,
    costs:validateCraftCosts(recraft.costs??costs)};
}
