import {assertSelections} from './preflight.mjs';
import {normalizeConsumableValue,normalizeConsumableDirectives} from './consumables.mjs';
import {normalizeFolioDirectives} from './folio.mjs';
import{gearWithoutGems,gemLoadouts,sameGemLoadout,compactGemPlan}from'./gem-combinations.mjs';
import{searchedItem}from'./item-search.mjs';
import{catalystChargeLimit,exportedCatalystCharges}from'./catalyst.mjs';
import { GEAR_SLOTS,parseProfile,field,validateProfile } from './profile.mjs';
import { isDualWield,titansGrip,usableSlots,CLASS_IDS,applicableDropSlots } from './loot-filter.mjs';
import{craftedItem,upgradeAlternatives,affordableEquipment,parseUpgradeExport,statDistributions,validateCraftStats,gemRules}from'./workshop.mjs';
import {itemVariant} from './item-options.mjs';
import {expandEnchants,specialOptionVariants}from'./enhancement-options.mjs';
import {requestUsesPtr} from './item-catalog.mjs';
import {enchantClassConflict,enchantEntries,enchantItemLevelConflict,enchantProfessionWarning,incompatibleEnchant,namedRestrictedEnchantId} from './enchant-eligibility.mjs';

const paired=slot=>slot.startsWith('finger')?['finger1','finger2']:slot.startsWith('trinket')?['trinket1','trinket2']:[slot];
const replacement=(line,slot)=>line.replace(/^[^=]+=/,`${slot}=`);
const isEmpty=item=>!item || !item.line.split('=').slice(1).join('=').trim();
import {equipmentLimits} from './crafting.mjs';
function metadataType(item) {return Number(item?.invType ?? item?.inventoryType)||null;}

export function placements(item,character) {
  const inv=metadataType(item),spec=`${character.class}_${character.spec}`;
  if(inv && item.classId!=null && item.subclassId!=null) {
    const slots=usableSlots({...item,curated:true,quality:item.quality??4,allowableClass:item.allowableClass??-1,stats:Array.isArray(item.stats)?item.stats:[]},CLASS_IDS[character.class],spec,true,null);
    return slots??[];
  }
  if(paired(item.slot).length>1)return paired(item.slot);
  if(item.slot==='main_hand'||item.slot==='off_hand') {
    if(inv===17)return titansGrip(spec)?['main_hand','off_hand']:['main_hand'];
    if([13,21,22].includes(inv)&&isDualWield(spec))return inv===21?['main_hand']:inv===22?['off_hand']:['main_hand','off_hand'];
    if([14,23].includes(inv))return ['off_hand'];
    if([15,26].includes(inv))return ['main_hand'];
  }
  return [item.slot];
}

export function validateEquipment(equipment,character,{strictUnknownWeapons=true}={}) {
  const errors=[],spec=`${character.class}_${character.spec}`;
  const keys=new Set(),ids=new Map(),categories=new Map();
  for(const [slot,item] of Object.entries(equipment)) {
    if(isEmpty(item))continue;
    const physical=item.physicalKey||item.key;
    if(keys.has(physical))errors.push('One physical item cannot occupy two equipment slots.');
    keys.add(physical);
    const list=ids.get(item.id)??[];list.push(item);ids.set(item.id,list);
    for(const [id,max] of equipmentLimits(item)){
      const category=categories.get(id)??{count:0,max};
      category.count++;
      category.max=Math.min(category.max,max);
      categories.set(id,category);
    }
    for(const gem of item.gemDetails||[])if(gem.limitCategory){const c=categories.get(gem.limitCategory)??{count:0,max:gem.limitCount??1};c.count++;categories.set(gem.limitCategory,c);}
    if(!placements(item,character).includes(slot))errors.push(`${item.name} cannot be equipped in ${slot}.`);
    if(item.id&&!metadataType(item)&&item.section!=='Equipped'&&strictUnknownWeapons)errors.push(`Equipment metadata is unavailable for ${item.name}. Update the dataset or use Advanced for a manually validated setup.`);
    if((slot==='main_hand'||slot==='off_hand')&&!metadataType(item) && item.section!=='Equipped' && strictUnknownWeapons)errors.push(`Weapon type metadata is unavailable for ${item.name}. Use Advanced to test a manually validated setup.`);
  }
  for(const [id,items]of ids)if(id&&items.length>1 && items.some(i=>i.uniqueEquipped))errors.push(`Unique-equipped item ${items[0].name} appears more than once.`);
  for(const [id,c] of categories)if(c.count>c.max){
    if(id===512)errors.push('No more than two embellished items can be equipped.');
    else if(id===697)errors.push('No more than one outdoor embellished item can be equipped.');
    else errors.push('An item limit category exceeds its permitted count.');
  }
  const mh=equipment.main_hand,oh=equipment.off_hand,mhType=metadataType(mh),ohType=metadataType(oh);
  if(mhType===17&&!titansGrip(spec)&&!isEmpty(oh))errors.push('A two-handed weapon requires an empty off hand for this specialization.');
  if(ohType===17&&!titansGrip(spec))errors.push('Only Fury warriors can equip a two-handed off-hand weapon.');
  if([13,21,22].includes(ohType)&&!isDualWield(spec))errors.push('This specialization cannot dual wield weapons.');
  if(isEmpty(mh)&&!isEmpty(oh))errors.push('An off-hand item requires a main-hand weapon.');
  return [...new Set(errors)];
}

function equippedItems(character) {
  return Object.fromEntries(Object.entries(character.equipped).map(([slot,line])=>[slot,character.items.find(i=>i.section==='Equipped'&&i.slot===slot)??{key:`empty-${slot}`,name:'Empty',slot,line,section:'Equipped'}]));
}

export function groupedSelection(character,request,base=equippedItems(character)){
    const selection={...request.selection};
    if(request.groupPairs)for(const prefix of ['finger','trinket']){
      const a=prefix+'1',b=prefix+'2';
      if(!base[a]||!base[b])continue;
      const keys=[...new Set([...(selection[a]??[base[a].key]),...(selection[b]??[base[b].key])])];
      if(keys.length<2)throw Error('Select at least two '+(prefix==='finger'?'rings':'trinkets')+'.');
      // Keep equipped pieces in their original slots. Other pairs need one ordering.
      const order=key=>key===base[a].key?-1:key===base[b].key?1:0;
      selection[a]=selection[b]=keys.sort((x,y)=>order(x)-order(y));
    }
    return selection;
}

export function topGearCandidates(character,selection,base=equippedItems(character)){
  const byKey=new Map(character.items.map(item=>[item.key,item]));
  return GEAR_SLOTS.filter(slot=>base[slot]||selection?.[slot]).map(slot=>{
    const selected=selection?.[slot];
    if(!selected)return [slot,[base[slot]].filter(Boolean)];
    if(!Array.isArray(selected)||!selected.length)throw Error(`Select at least one item for ${slot}.`);
    const items=[...new Set(selected)].map(key=>{
      if(key==='empty'&&slot==='off_hand')return {key:'empty-off_hand',slot,line:'off_hand=',name:'Empty off hand',section:'Custom'};
      const item=byKey.get(key);
      if(!item)throw Error(`The selected item ${key} is not present in this profile. Import the current character again.`);
      if(!placements(item,character).includes(slot))throw Error(`${item.name} is not eligible for ${slot}.`);
      if((slot==='main_hand'||slot==='off_hand')&&!metadataType(item)&&item.section!=='Equipped')
        throw Error(`Weapon metadata for ${item.name} is unavailable. This setup needs an updated item dataset or a manually validated Advanced script.`);
      return item;
    });
    return [slot,items];
  });
}

function setName(index,label) {return `Set ${String(index).padStart(5,'0')} - ${label}`.replace(/[^a-zA-Z0-9 _-]/g,' ').slice(0,140);}
export function comparisonPlan(request,metadata={},folio={},catalog={}) {
  validateProfile(request.profile,request.type);
  const character=parseProfile(request.profile,metadata),base=equippedItems(character),warnings=[...character.warnings,...assertSelections(request,metadata,catalog,folio)];
  for(const spec of request.craftedItems||[]){
    if(spec.recipeTier&&request.engineCommit&&request.engineCommit!==catalog.engineCommit)
      throw Error('Recipe presets require the matching engine and item catalog.');
    character.items.push(searchedItem(character,{...spec,ptr:requestUsesPtr(request)},metadata,catalog));
  }
  for(const variant of request.itemVariants||[])character.items.push(itemVariant(character,variant,metadata,request.engineCommit&&request.engineCommit!==catalog.engineCommit?null:catalog,requestUsesPtr(request)));
  if(!['topgear','droptimizer','compare','optimize'].includes(request.type))return {character,warnings,upperBound:0n,generate:function*(){}};
  if(request.type==='optimize'){
    const distributions=statDistributions(request.statSearch);
    return{character,warnings:[...warnings,'Hypothetical gear-rating distributions on the selected grid; not a guarantee that those exact ratings can be obtained with items. Procs and buffs remain active.'],upperBound:BigInt(distributions.length),generate:function*(){for(const [i,stats]of distributions.entries())yield{name:setName(i+1,Object.entries(stats).map(([k,v])=>`${k} ${v}`).join(' ')),label:Object.entries(stats).map(([k,v])=>`${k}: ${v}`).join(' · '),statDistribution:stats,overrides:Object.entries(stats).map(([k,v])=>`gear_${k}_rating=${v}`).join('\n')};}};
  }
  for(const item of character.items){if(String(item.bonusIds||'').split('/').some(id=>catalog.socketBonusIds?.includes(Number(id)))&&!item.gems&&!(item.sockets||[]).some(Boolean))item.sockets=[14,0,0];}
  if(request.type==='topgear') {
    const upgradeExport=request.craftPolicy?.enabled||request.upgradePolicy?.enabled?parseUpgradeExport(request.profile):null;
    const charges=request.catalystCharges??exportedCatalystCharges(request.profile,catalog.season);
    const maxCharges=catalystChargeLimit(catalog.season);
    if(charges!==null){
      if(!Number.isInteger(charges)||charges<0||charges>maxCharges){
        throw Error(`Catalyst charges must be between 0 and ${maxCharges}.`);
      }
      request={...request,catalystCharges:charges};
    }
    if(request.craftPolicy?.enabled||request.upgradePolicy?.enabled){
      const budgets=request.upgradePolicy?.budgets??upgradeExport.balances;
      if(request.craftPolicy?.enabled&&Object.values(budgets).some(amount=>!Number.isSafeInteger(amount)||amount<0)){
        throw Error('Crafting and upgrade budgets must be nonnegative whole numbers.');
      }
      request={...request,upgradePolicy:{...request.upgradePolicy,budgets}};
    }
    if(request.craftPolicy?.enabled){
      if(character.items.some(item=>item.createdCrafted&&!item.craftCosts))
        warnings.push('Crafting budgets exclude new contenders with no cost entered. Remove and re-add them with their material costs.');
      warnings.push('Crafting budgets cover new crafts and recipe recrafts. Manual item level edits do not charge materials.');
    }
    for(const [id,minimum]of Object.entries(request.minimumSetBonuses||{}))if(!/^\d+$/.test(id)||![0,2,4].includes(minimum))throw Error('Minimum set bonuses must be 0, 2 or 4 pieces.');
    const enchantWarnings=new Set();
    const expand=(item,slot)=>upgradeAlternatives(item,slot,request,character,metadata,catalog,upgradeExport).flatMap(upgraded=>{
      const craftable=metadata[item.id]?.stats?.includes(24)&&metadata[item.id]?.stats?.includes(25);
      const stats=craftable&&request.compareCraftedStats?['32/36','32/49','32/40','36/49','36/40','49/40']:[];
      const crafted=stats.length?stats.map(pair=>{const v=itemVariant(character,{sourceKey:upgraded.sourceKey||upgraded.key,itemId:upgraded.id,recraft:upgraded.recraft,changes:{...upgraded.changes,crafted_stats:validateCraftStats(pair)}},metadata,catalog,requestUsesPtr(request));return{...upgraded,...v,physicalKey:upgraded.physicalKey||upgraded.key,displayName:`${upgraded.name} · ${pair.split('/').map(id=>({32:'Crit',36:'Haste',40:'Vers',49:'Mastery'})[id]).join(' / ')}`};}):[upgraded];
      return crafted.flatMap(v=>expandEnchants(v,slot,request,character,metadata,catalog,enchantWarnings));
    });
    const selection=groupedSelection(character,request,base);
    const pairOrder=new WeakMap();
    const candidates=topGearCandidates(character,selection,base);
    const slots=candidates.map(([slot])=>slot);
    const choices=candidates.map(([slot,items])=>items.flatMap((item,index)=>{
      const alternatives=expand(item,slot);
      if(request.groupPairs&&/^(finger|trinket)[12]$/.test(slot)&&selection[slot]&&selection[slot]===selection[slot.slice(0,-1)+(slot.endsWith('1')?'2':'1')])
        for(const option of alternatives)pairOrder.set(option,index);
      return alternatives;
    }));
    warnings.push(...enchantWarnings);
    // When switching to a two-hander, include the legal empty off-hand state explicitly.
    const mainIndex=slots.indexOf('main_hand'),offIndex=slots.indexOf('off_hand');
    if(mainIndex>=0&&offIndex>=0&&!titansGrip(`${character.class}_${character.spec}`)&&choices[mainIndex].some(i=>metadataType(i)===17)&&!choices[offIndex].some(isEmpty))choices[offIndex].push({key:'empty-off_hand',slot:'off_hand',line:'off_hand=',name:'Empty off hand',section:'Custom'});
    const talents=request.talents?.length?[...new Set(request.talents)]:[null];
    if(talents.some(t=>t&&/[\r\n]/.test(t)))throw new Error('Talent loadouts must contain one encoded string per entry.');
    const consumePools=[];
    for(const [kind,values]of Object.entries(request.consumableChoices||{})){
      if(!['flask','food','potion','augmentation','temporary_enchant'].includes(kind)||!Array.isArray(values))throw Error('Invalid consumable comparison selection.');
      if(!values.length)continue;
      const pool=[...new Set(values.map(normalizeConsumableValue))].map(value=>`${kind}=${value}`);
      consumePools.push(request.selectionSemantics==='reference'?pool:[null,...pool]);
    }
    const extras=(request.consumableVariants||[]).map(value=>String(value).split(';').map(line=>normalizeConsumableDirectives(line.trim())).filter(Boolean));
    for(const line of [...consumePools.flat().filter(Boolean),...extras.flat()])if(!/^(flask|food|potion|augmentation|temporary_enchant)=[a-zA-Z0-9_:/.-]+$/.test(line))throw Error('Consumable variants accept valid flask, food, potion, augmentation and temporary_enchant tokens.');
    // Match custom rows against the selector product without materializing it.
    // Repeated keys are order-sensitive, so keep those rows intact.
    const seenExtras=new Set();
    const consumeExtra=extras.filter(lines=>{
      const uniqueKinds=new Set(lines.map(line=>line.split('=')[0])).size===lines.length;
      const key=JSON.stringify(uniqueKinds?[...lines].sort():lines);
      if(seenExtras.has(key))return false;
      seenExtras.add(key);
      if(!uniqueKinds)return true;
      return !lines.every(line=>consumePools.some(pool=>pool.includes(line)))||
        !consumePools.every(pool=>pool.includes(null)||lines.some(line=>pool.includes(line)));
    });
    if(consumeExtra.length<extras.length)warnings.push('Duplicate consumable combinations were counted once.');
    const consumeCount=consumePools.reduce((count,pool)=>count*BigInt(pool.length),1n)+BigInt(consumeExtra.length);
    function* consumableSelections(){
      function* visit(index,lines){if(index===consumePools.length){yield lines;return;}for(const line of consumePools[index])yield* visit(index+1,line?[...lines,line]:lines);}
      yield* visit(0,[]);yield* consumeExtra;
    }
    const specials=specialOptionVariants(request,request.profile,folio);
    let upperBound=choices.reduce((n,c)=>n*BigInt(c.length),BigInt(talents.length)*consumeCount*BigInt(specials.length));
    const socketBound=choices.reduce((sum,items)=>sum+Math.max(0,...items.map(i=>Math.max((i.sockets||[]).filter(Boolean).length,String(i.gems||'').split('/').filter(Boolean).length))),0),gemOptions=Math.max(1,...Object.values(request.gemChoices||{}).map(ids=>ids.length+1));upperBound*=BigInt(gemOptions)**BigInt(socketBound);
    const cache=new Map(),gemSummary={};
    const multiplier=Number(consumeCount)*talents.length*specials.length;
    const emptyExtras=talents.filter(t=>!t||t===character.talents).length*
      specials.filter(s=>!s.length).length*
      (Number(consumePools.every(pool=>pool.includes(null)))+consumeExtra.filter(lines=>!lines.length).length);
    // Price each candidate once. Carry only committed slots into the next
    // branch, since a later slot can replace an equipped embellishment.
    const costs=new WeakMap();
    const budgets=request.upgradePolicy?.budgets||{};
    for(const pool of choices)for(const item of pool){
      const charges=[];
      if(request.catalystCharges!=null&&item.catalystCost)
        charges.push(['catalyst',item.catalystCost,request.catalystCharges]);
      if(request.craftPolicy?.enabled&&item.createdCrafted&&!item.craftCosts)
        charges.push(['unpriced',1,0]);
      for(const source of [item.upgradeCosts,request.craftPolicy?.enabled&&item.craftCosts]){
        if(source)for(const [id,n] of Object.entries(source))if(n)charges.push([id,n,budgets[id]||0]);
      }
      if(!isEmpty(item))for(const [id,max] of equipmentLimits(item))
        charges.push(['limit'+id,1,max]);
      costs.set(item,charges);
    }
    const generate=function*({checkpoint,countOnly=false}={}){
      let index=0;
      const variants=new WeakMap(),baseGear=JSON.stringify(gearWithoutGems(base));
      function* visit(depth,eq,spent={}){
        if(checkpoint?.())yield null;
        if(depth<slots.length){
          const slot=slots[depth];
          for(const item of choices[depth]){
            if(pairOrder.has(item)&&slot.endsWith('2')&&pairOrder.get(item)<=pairOrder.get(eq[slot.slice(0,-1)+'1']))continue;
            const charges=costs.get(item);
            let next=spent;
            if(charges.length){
              next={...spent};
              for(const [id,n,max] of charges){
                next[id]=(next[id]||0)+n;
                if(next[id]>max){next=null;break;}
              }
              if(!next)continue;
            }
            yield* visit(depth+1,{...eq,[slot]:item},next);
          }
          return;
        }
        if(validateEquipment(Object.fromEntries(Object.entries(eq).map(([slot,item])=>[slot,item?{...item,gemDetails:[]}:item])),character).length||!affordableEquipment(eq,request,request.profile))return;
        for(const[id,minimum]of Object.entries(request.minimumSetBonuses||{}))if(Object.values(eq).filter(item=>Number(item?.setId)===Number(id)).length<Number(minimum))return;
        const compact=compactGemPlan(eq,request,metadata,catalog,cache,countOnly);
        if(countOnly&&compact&&choices.every(items=>items.length===1))Object.assign(gemSummary,{layouts:compact.size,multiplier});
        // Regemming cannot undo a different enchant, crafted stat or item.
        const changedGear=compact&&JSON.stringify(gearWithoutGems(eq))!==baseGear;
        if(countOnly&&compact){
          // A different item cannot become the equipped baseline by regemming.
          // If another selection already supplies an override, even the
          // equipped gem mix is a real candidate. Count the product directly.
          if(!emptyExtras||changedGear||slots.some(slot=>eq[slot]?.id!==base[slot]?.id)){
            yield compact.size*multiplier;
            return;
          }
          if(sameGemLoadout(eq,base,request,metadata,catalog)){
            yield compact.size*multiplier-(compact.equipped?emptyExtras:0);
            return;
          }
        }
        for(const gemmed of gemLoadouts(eq,request,character,metadata,catalog,checkpoint,compact?.layouts?compact:null,variants)){
        if(gemmed===null){yield null;continue;}
        if(validateEquipment(gemmed,character).length||(!compact?.layouts&&request.enhancementPolicy?.onlyMaxColors&&!gemRules(gemmed,request,character,metadata,catalog)))continue;
          const changes=[];
          if(changedGear||!sameGemLoadout(gemmed,base,request,metadata,catalog)){
            for(const [slot,item] of Object.entries(gemmed)){
              const line=replacement(item.line,slot);
              if(line!==(character.equipped[slot]??`${slot}=`))changes.push({...item,slot,line});
            }
          }
          if(countOnly){yield multiplier-(changes.length?0:emptyExtras);continue;}
          const upgradeCosts={},craftCosts={};
          for(const item of Object.values(eq)){
            for(const[id,cost]of Object.entries(item?.upgradeCosts||{}))upgradeCosts[id]=(upgradeCosts[id]||0)+cost;
            for(const[id,cost]of Object.entries(item?.craftCosts||{}))if(cost)craftCosts[id]=(craftCosts[id]||0)+cost;
          }
        for(const talent of talents) for(const consume of consumableSelections()) for(const special of specials) {
          if(checkpoint?.())yield null;
          const overrides=changes.map(item=>item.line);
          if(talent&&talent!==character.talents)overrides.push(`talents=${talent}`);
          overrides.push(...consume);
          overrides.push(...special);
          if(!overrides.length)continue; // baseline is simulated separately, never discarded
          const label=[...changes.map(item=>item.displayName||item.name),...consume,...special.map(line=>line.startsWith('omnium')?'Omnium Folio':line)].join(' + ')||'Talent loadout';
          yield {name:setName(++index,label),label,overrides:overrides.join('\n'),items:changes,upgradeCosts,craftCosts,talents:talent};
        }
        }
      }
      yield* visit(0,base);
    };
    warnings.push('Items, gems and enchants are used exactly as exported. Each item key represents one physical item. Tier bonuses are calculated by SimulationCraft.');
    if(character.items.some(i=>i.id&&!metadata[i.id]))warnings.push('Some item metadata is missing. Unknown weapon alternatives are rejected; check unique-equipped rules for items outside the bundled dataset.');
    return {character,warnings,upperBound,generate,gemSummary,weightedCounts:true,budgetPruned:!!(request.upgradePolicy?.enabled||request.craftPolicy?.enabled)};
  }
  if(request.type==='compare') {
    const setups=request.setups??[];
    if(!setups.length)throw new Error('Create at least one named comparison setup.');
    return {character,warnings,upperBound:BigInt(setups.length),generate:function*(){
      for(const [i,setup]of setups.entries()){
        const lines=String(setup.overrides??'').split(/\r?\n/).map(l=>l.trim()).filter(l=>l&&!l.startsWith('#'));
        if(!lines.length)throw new Error(`Comparison ${setup.name??i+1} has no overrides.`);
        const eq={...base};
        for(const line of lines){
          const slot=line.split('=')[0];
          if(!GEAR_SLOTS.includes(slot)&&!['talents','flask','food','potion','temporary_enchant','augmentation'].includes(slot))throw new Error(`Comparison override '${slot}' is not equipment, a talent build or a consumable. Use Advanced for other directives.`);
          if(GEAR_SLOTS.includes(slot)){const id=Number(field(line.slice(line.indexOf('=')+1),'id'))||null;eq[slot]={...(metadata[id]??{}),id,key:`manual-${i}-${slot}`,name:metadata[id]?.name??`Item ${id??slot}`,line,slot,section:'Custom',gemDetails:String(field(line,'gem_id')||'').split('/').filter(id=>id&&id!=='0').map(id=>metadata[id]||{id:+id})};}
        }
        const errors=validateEquipment(eq,character);
        if(errors.length)throw new Error(`${setup.name??`Setup ${i+1}`}: ${errors.join(' ')}`);
        yield {name:setName(i+1,setup.name??`Setup ${i+1}`),label:setup.name??`Setup ${i+1}`,overrides:lines.join('\n')};
      }
    }};
  }
  const drops=request.drops??[];
  const dropConfig=request.dropConfigResolved||request.dropConfig;
  if(!drops.length)throw new Error('Select at least one loot item or enter a custom item list.');
  const enchantCatalog=!request.engineCommit||!catalog.engineCommit||request.engineCommit===catalog.engineCommit?catalog:null;
  const ptr=requestUsesPtr(request);
  warnings.push('Droptimizer compares one replacement at a time. Drops inherit destination-slot gems and compatible enchants unless the drop specifies its own.');
  return {character,warnings,upperBound:BigInt(drops.length*2),generate:function*(){
    let index=0;
    for(const drop of drops){
      const item={...(metadata[drop.id]??{}),...drop,key:`drop-${index}-${drop.id}`,section:drop.source??'Custom loot'};
      if(!item.line && item.id&&item.slot)item.line=`${item.slot}=,id=${Number(item.id)}${item.ilvl?`,ilevel=${Number(item.ilvl)}`:''}`;
      if(!item.line||/[\r\n]/.test(item.line))throw new Error('Each dropped item must have a valid single-line SimC equipment directive.');
      if(!GEAR_SLOTS.includes(item.slot))item.slot=item.line.split('=')[0];
      const eligible=applicableDropSlots(item,character,dropConfig);
      if(!eligible.length)continue;
      for(const slot of eligible){
        let line=replacement(item.line,slot);
        const dest=character.equipped[slot]??'';
        const explicitEnchant=namedRestrictedEnchantId(enchantCatalog,field(line,'enchant'),ptr)||field(line,'enchant_id');
        const inheritedEnchant=namedRestrictedEnchantId(enchantCatalog,field(dest,'enchant'),ptr)||field(dest,'enchant_id');
        const level=Number(field(line,'ilevel'))||(!field(line,'bonus_id')?metadata[item.id]?.ilvl:null);
        const checkedEnchant=explicitEnchant||inheritedEnchant;
        const classConflict=enchantClassConflict(enchantCatalog,explicitEnchant,character.class,ptr);
        if(classConflict){
          const name=enchantEntries(enchantCatalog,explicitEnchant)[0]?.name||`Enchant ${explicitEnchant}`;
          throw Error(`${name} ${classConflict}. Correct the enchant in the custom loot input.`);
        }
        const conflict=enchantItemLevelConflict(enchantCatalog,checkedEnchant,level,ptr);
        if(explicitEnchant&&incompatibleEnchant(enchantCatalog,explicitEnchant,item)){
          const enchant=enchantEntries(enchantCatalog,explicitEnchant)[0];
          throw Error(`${enchant.name} (${explicitEnchant}) cannot be used on ${item.name??item.id} (${slot}). Correct the enchant in the custom loot input.`);
        }
        if(explicitEnchant&&conflict){
          const name=enchantEntries(enchantCatalog,explicitEnchant)[0]?.name||`Enchant ${explicitEnchant}`;
          throw Error(`${name} ${conflict}. ${item.name??item.id} is Item Level ${level}. Correct the enchant in the custom loot input.`);
        }
        if(!explicitEnchant&&inheritedEnchant){
          if(incompatibleEnchant(enchantCatalog,inheritedEnchant,item)){
            const enchant=enchantEntries(enchantCatalog,inheritedEnchant)[0];
            warnings.push(`${item.name??item.id} (${slot}) is simulated without ${enchant.name} because the equipped enchant is incompatible.`);
          }else if(conflict){
            const name=enchantEntries(enchantCatalog,inheritedEnchant)[0]?.name||`Enchant ${inheritedEnchant}`;
            warnings.push(`${item.name??item.id} (${slot}) is simulated without ${name}, which ${conflict}. The drop is Item Level ${level}.`);
          }else line+=`,enchant_id=${inheritedEnchant}`;
        }
        const inheritedGems=field(dest,'gem_id');
        if(!field(line,'gem_id')&&inheritedGems)line+=`,gem_id=${inheritedGems}`;
        const eq={...base,[slot]:{...item,line,gemDetails:String(field(line,'gem_id')||'').split('/').filter(id=>id&&id!=='0').map(id=>metadata[id]||{id:+id})}};
        const overrides=[line];
        if(slot==='main_hand'&&metadataType(item)===17&&!titansGrip(`${character.class}_${character.spec}`)){eq.off_hand=null;overrides.push('off_hand=');}
        const errors=validateEquipment(eq,character);
        if(errors.length){warnings.push(`${item.name??item.id} @${slot}: ${errors.join(' ')}`);continue;}
        const profession=explicitEnchant&&enchantProfessionWarning(enchantCatalog,explicitEnchant,ptr);
        if(profession)warnings.push(profession);
        yield {...drop,name:setName(++index,`${item.name??item.id} @${slot}`),label:item.name??`Item ${item.id}`,slot,overrides:overrides.join('\n')};
      }
    }
  }};
}

export function profilesetInput(base,sets){
  return normalizeConsumableDirectives(normalizeFolioDirectives(base+'\n'+sets.flatMap(set=>set.overrides.split(/\r?\n/).filter(Boolean).map((line,i)=>`profileset."${set.name}"${i?'+':''}=${line}`)).join('\n')+'\n'));
}

// Checkpoints also cover branches that never produce a legal setup.
export function planCheckpoint(){
  let steps=0;
  return ()=>++steps%100===0;
}

export async function countPlan(plan,{signal}={}){
  signal?.throwIfAborted();
  const checkpoint=planCheckpoint();
  let count=0;
  for(const setup of plan.generate({checkpoint,countOnly:true})){
    if(setup!==null)count+=plan.weightedCounts&&typeof setup==='number'?setup:1;
    if(setup===null||checkpoint()){
      await new Promise(resolve=>setImmediate(resolve));
      signal?.throwIfAborted();
    }
  }
  return count;
}
