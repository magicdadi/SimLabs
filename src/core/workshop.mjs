import{createHash}from'node:crypto';
import{equipmentLimits}from'./crafting.mjs';
import{exportedCatalystCharges,catalystChargeLimit}from'./catalyst.mjs';
import{field}from'./profile.mjs';
import{placements,topGearCandidates,groupedSelection}from'./gear.mjs';
import{isDualWield}from'./loot-filter.mjs';
import{eligibleSocketGems,selectedDiamonds}from'./gem-combinations.mjs';
import{reviseItemVariant}from'./item-options.mjs';
import{recipeDetails,CRAFTING_MATERIALS,craftedDirective,validateCraftCosts}from'./crafting.mjs';
export{SECONDARIES,validateCraftStats}from'./crafting.mjs';
export function craftedItem(character,spec,metadata,catalog){
 const id=Number(spec.itemId),definition=catalog.crafted?.find(i=>i.id===id)||(catalog.craftableItemIds?.includes(id)?metadata[id]:null),slot=String(spec.slot),level=Number(spec.ilvl),quality=Number(spec.quality??5);
 if(!definition||!metadata[id])throw Error('Choose a supported crafted item.');
 if((!spec.recipeTier&&(!Number.isInteger(level)||level<1||level>2000))||!Number.isInteger(quality)||quality<1||quality>5)throw Error('Invalid crafted item level or quality.');
 if(!spec.recipeTier&&spec.seasonalOnly&&!seasonalCraftLevels(catalog.season).includes(level))throw Error('Choose a seasonal crafted item level or disable Only Seasonal Item Levels.');
 if(!placements({...definition,slot},character).includes(slot))throw Error('This crafted item cannot be equipped by this character in that slot.');
 const {line,bonusIds:bonus,level:resolvedLevel}=craftedDirective(metadata[id],{...spec,slot,ilvl:level,quality},catalog.season,catalog.recipePresets);
 const token=String(spec.token||createHash('sha256').update(line).digest('hex').slice(0,16));if(!/^[\w-]{1,80}$/.test(token))throw Error('Invalid crafted item identity.');
 const key='crafted-'+token;return{...definition,key,physicalKey:key,sourceKey:key,slot,line,ilvl:resolvedLevel,crafted:true,createdCrafted:true,craftCosts:validateCraftCosts(spec.craftCosts??recipeDetails(metadata[id],spec.recipeTier,catalog.recipePresets,spec.ptr)?.costs),craftSpec:{...spec,token},section:'Crafted',gems:null,enchant:null,bonusIds:bonus||null};
}
export function parseUpgradeExport(profile){
 const read=key=>profile.match(new RegExp(`^[ \\t]*#?[ \\t]*${key}[ \\t]*=([^\\r\\n]*)`,'m'))?.[1]||'';
 const balances={},craftItems=new Set(CRAFTING_MATERIALS.filter(material=>material.item).map(material=>material.id));
 for(const part of read('upgrade_currencies').split('/')){
  const match=part.trim().match(/^([ci]):(\d+):(\d+)$/);
  if(!match)continue;
  const [,kind,idText,amountText]=match,id=Number(idText),amount=Number(amountText);
  if(!Number.isSafeInteger(id)||id<1||!Number.isSafeInteger(amount))continue;
  if((kind==='i')===craftItems.has(id))balances[id]=amount;
 }
 const slots={0:['head'],1:['neck'],2:['shoulder'],3:['chest'],4:['waist'],5:['legs'],6:['feet'],7:['wrist'],8:['hands'],9:['finger1','finger2'],10:['trinket1','trinket2'],11:['back']};
 const watermarks={},rawWatermarks={},accountWatermarks={},rawAccountWatermarks={};
 for(const part of read('slot_high_watermarks').split('/')){
  const match=part.trim().match(/^(\d+):(\d*):(\d*)$/);
  if(!match)continue;
  const [,index,level,accountLevel]=match;
  if(Number(index)>16)continue;
  if(level&&Number.isSafeInteger(+level)){
   rawWatermarks[index]=+level;
   for(const slot of slots[index]||[])watermarks[slot]=+level;
  }
  if(accountLevel&&Number.isSafeInteger(+accountLevel)){
   rawAccountWatermarks[index]=+accountLevel;
   for(const slot of slots[index]||[])accountWatermarks[slot]=+accountLevel;
  }
 }
 const achievements=new Set(read('upgrade_achievements').split('/').map(Number).filter(id=>Number.isSafeInteger(id)&&id>0));
 return{balances,watermarks,rawWatermarks,accountWatermarks,rawAccountWatermarks,achievements};
}

function weaponWatermark(item,character,raw){
 const {12:twoHand=0,13:mainHand=0,14:oneHand=0,15:secondOneHand=0,16:offHand=0}=raw;
 // A missing paired mark supplies no proof of a second weapon at that level.
 const completeSet=Math.max(twoHand,Math.min(oneHand,secondOneHand),Math.min(mainHand,offHand));
 switch(Number(item.invType)){
  case 17:return twoHand; // One-hand sets may yield a partial discount, not a free rank.
  case 21:return Math.max(mainHand,completeSet);
  case 14:case 23:return Math.max(offHand,completeSet);
  case 22:return completeSet;
  case 13:return isDualWield(`${character.class}_${character.spec}`)?completeSet:Math.max(oneHand,completeSet);
  case 15:case 26:return mainHand;
  default:return undefined;
 }
}

export function upgradeAlternatives(item,slot,request,character,metadata,catalog,parsed){
 if(!request.upgradePolicy?.enabled||!item?.id)return[item];
 const map=catalog.upgrades||{},bonuses=String(item.bonusIds||'').split('/').map(Number),source=bonuses.map(id=>map[id]).find(Boolean);
 if(!source||item.crafted||item.createdCrafted)return[item];
 const ladder=Object.values(map).filter(v=>v.group===source.group&&v.level>source.level).sort((a,b)=>a.level-b.level);
 parsed??=parseUpgradeExport(request.profile);
 const budgets=request.upgradePolicy.budgets||parsed.balances,season=catalog.season;
 const currency=Number(source.currency?.id||season.upgradeCrests?.[source.name]);if(!currency)return[item];
 const budget=Number(budgets[currency]||0);if(!Number.isFinite(budget)||budget<0)throw Error('Crest budgets must be nonnegative numbers.');
 const currentLevel=Number(item.ilvl)||source.itemLevel;
 const earnedDiscount=parsed.achievements.has(season.upgradeCrestAchievements?.[source.name]);
 const characterWatermark=weaponWatermark(item,character,parsed.rawWatermarks)??parsed.watermarks[slot];
 const accountWatermark=weaponWatermark(item,character,parsed.rawAccountWatermarks)??parsed.accountWatermarks[slot];
 let spent=0;const result=[item];for(const target of ladder){
  if(currentLevel>=target.itemLevel)continue;
  const costTable=target.costs?.filter(cost=>cost.mask_inv_type===0&&cost.flags===0);
  const listed=costTable?.length===1&&costTable[0].amounts?.length===1?costTable[0].amounts[0]:null;
  const baseCost=target.costs?.length?(listed?.currencyId===currency?listed.amount:null)
    :(target.currency?.id===currency?target.currency.amount:null);
  if(!Number.isSafeInteger(baseCost)||baseCost<0)break;
  const freeUpgrade=target.highWatermarkDiscounts?.some(discount=>discount.type==='currency'
    &&discount.id===currency&&discount.scaling===0
    &&target.itemLevel<=(discount.accountWide?accountWatermark:characterWatermark));
  spent+=freeUpgrade?0:earnedDiscount?Math.ceil(baseCost/2):baseCost;
  if(spent>budget)break;
  const bonus=bonuses.filter(id=>!map[id]).concat(target.bonusId).filter(Boolean).join('/');
  const variant=reviseItemVariant(character,item,{...item.changes,bonus_id:bonus,ilevel:String(target.itemLevel)},metadata,catalog);
  result.push({...variant,physicalKey:item.physicalKey||item.key,upgradeCosts:{[currency]:spent},upgrade:{track:target.name,rank:target.level,currency,cost:spent},displayName:`${item.name} · ${target.name} ${target.level}/${target.max} (${target.itemLevel})`});
 }return result;
}
export function affordableEquipment(equipment,request,profile){
 if(request.catalystCharges!=null){
   const chargesUsed=Object.values(equipment).reduce((sum,item)=>sum+(item?.catalystCost||0),0);
   if(chargesUsed>request.catalystCharges)return false;
 }
 if(!request.upgradePolicy?.enabled&&!request.craftPolicy?.enabled)return true;
 const budget=request.upgradePolicy?.budgets||parseUpgradeExport(profile).balances,spent={};
 for(const item of Object.values(equipment)){
   if(request.craftPolicy?.enabled&&item?.createdCrafted&&!item.craftCosts)return false;
   for(const [id,n] of Object.entries(item?.upgradeCosts||{}))spent[id]=(spent[id]||0)+n;
   if(request.craftPolicy?.enabled)for(const [id,n] of Object.entries(item?.craftCosts||{}))spent[id]=(spent[id]||0)+n;
 }
 return Object.entries(spent).every(([id,n])=>n<=Number(budget[id]||0));
}
export function seasonalCraftLevels(season={}){const cap=Number(season.crafted?.maxIlvl)||331;return[cap-39,cap-26,cap-13,cap].filter(n=>n>0);}
export function maximumUpgradeBudgets(character,request,metadata,catalog){
 const currencies=Object.values(catalog.season.upgradeCrests||{}).filter(Number.isFinite),unlimited=Object.fromEntries(currencies.map(id=>[id,100000])),maximum={};
 const parsed=parseUpgradeExport(request.profile),maxRequest={...request,upgradePolicy:{enabled:true,budgets:unlimited}};
 const selection=groupedSelection(character,request);
 const pairs=new Map();
 const chargeLimit=request.catalystCharges??exportedCatalystCharges(request.profile||'',catalog.season)??catalystChargeLimit(catalog.season);
 // Each currency has an independent maximum. Merge states with equal slot
 // usage so Max never has to enumerate full gear combinations.
 let states=[{charges:0,normal:0,outdoor:0,costs:{}}];
 for(const [slot,items] of topGearCandidates(character,selection)){
   const prefix=slot.slice(0,-1);
   const paired=request.groupPairs&&/^(finger|trinket)[12]$/.test(slot)&&selection[slot]&&
     selection[prefix+'1']===selection[prefix+'2'];
   const rows=items.map(item=>{
     const costs={};
     for(const variant of upgradeAlternatives(item,slot,maxRequest,character,metadata,catalog,parsed)){
       for(const id of currencies){
         const n=(variant.upgradeCosts?.[id]||0)+(request.craftPolicy?.enabled?item.craftCosts?.[id]||0:0);
         if(n)costs[id]=Math.max(costs[id]||0,n);
       }
     }
     const limits=equipmentLimits(item);
     return {key:item.physicalKey||item.key,costs,charges:item.catalystCost||0,
       normal:Number(limits.has(512)),outdoor:Number(limits.has(697))};
   });
   if(paired&&slot.endsWith('1')){pairs.set(prefix,rows);continue;}
   const left=pairs.get(prefix);
   const next=new Map();
   function include(row,other){
     for(const state of states){
       const charges=state.charges+row.charges+(other?.charges||0);
       const normal=state.normal+row.normal+(other?.normal||0);
       const outdoor=state.outdoor+row.outdoor+(other?.outdoor||0);
       if(charges>chargeLimit||normal>2||outdoor>1)continue;
       const key=charges*6+normal*2+outdoor;
       if(!next.has(key))next.set(key,{charges,normal,outdoor,costs:{}});
       const costs=next.get(key).costs;
       for(const id of currencies){
         const sum=(state.costs[id]||0)+(row.costs[id]||0)+(other?.costs[id]||0);
         if(sum)costs[id]=Math.max(costs[id]||0,sum);
       }
     }
   }
   for(const [i,row] of rows.entries()){
     if(!paired){
       include(row);
       continue;
     }
     // Use the planner's canonical ordering. Two variants of one physical ring
     // cannot both consume currency in the same loadout.
     for(let j=0;j<i;j++)if(left[j].key!==row.key)include(row,left[j]);
   }
   states=[...next.values()];
 }
 for(const state of states)for(const [id,n]of Object.entries(state.costs))maximum[id]=Math.max(maximum[id]||0,n);
 return maximum;
}
export function statDistributions(config){
 const total=Number(config?.total),step=Number(config?.step),minimum=config?.minimum||{};
 if(!Number.isInteger(total)||total<1||total>1000000||!Number.isInteger(step)||step<1||step>total)throw Error('Choose an integer total rating and grid step between 1 and the total.');
 const keys=['crit','haste','mastery','versatility'],mins=keys.map(k=>Number(minimum[k]||0));if(mins.some(n=>!Number.isInteger(n)||n<0)||mins.reduce((a,b)=>a+b,0)>total)throw Error('Minimum stat ratings exceed the total budget.');
 const rows=[];const remaining=total-mins.reduce((a,b)=>a+b,0);for(let a=0;a<=remaining;a+=step)for(let b=0;b<=remaining-a;b+=step)for(let c=0;c<=remaining-a-b;c+=step){rows.push(Object.fromEntries(keys.map((k,i)=>[k,mins[i]+[a,b,c,remaining-a-b-c][i]])));if(rows.length>5000)throw Error('More than 5,000 stat distributions. Increase the grid step.');}return rows;
}
export function gemRules(equipment,request,character,metadata,catalog){
 const policy=request.enhancementPolicy||{},diamonds=selectedDiamonds(request,metadata);
 const gems=Object.values(equipment).flatMap(i=>i?.gemDetails||[]);
 if(policy.alwaysUse&&diamonds.length&&!gems.some(g=>diamonds.includes(g.id)))return false;
 if(!policy.onlyMaxColors||!diamonds.length||!gems.some(g=>diamonds.includes(g.id)))return true;
 const color=id=>metadata[id]?.name?.match(/Amethyst|Garnet|Lapis|Peridot/)?.[0];
 const actual=new Set(gems.map(g=>color(g.id)).filter(Boolean)),fixed=new Set(),options=[];
 for(const[slot,item]of Object.entries(equipment)){
  if(!item)continue;const original=character.items.find(i=>i.key===(item.sourceKey||item.key))||item;
  const old=String(original.gems||'').split('/'),now=String(item.gems||'').split('/').filter(Boolean),pool=(request.gemChoices?.[slot]||request.gemChoices?.all||[]).map(Number);
  for(let i=0;i<now.length;i++){
   if(diamonds.includes(Number(now[i])))continue;
   const eligible=eligibleSocketGems(item,i,pool,catalog);
   if(!eligible.length||(!policy.replaceExisting&&old[i]&&old[i]!=='0')){const c=color(Number(now[i]));if(c)fixed.add(c);}
   else options.push([...new Set(eligible.map(color).filter(Boolean))]);
  }
 }
 const colors=[...new Set(options.flat())].filter(c=>!fixed.has(c)),assigned=new Map();
 const place=(c,seen)=>{for(let i=0;i<options.length;i++)if(options[i].includes(c)&&!seen.has(i)){seen.add(i);if(!assigned.has(i)||place(assigned.get(i),seen)){assigned.set(i,c);return true;}}return false;};
 let extra=0;for(const c of colors)if(place(c,new Set()))extra++;
 return actual.size>=fixed.size+extra;
}
