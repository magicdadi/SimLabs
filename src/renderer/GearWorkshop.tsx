import {catalystChargeLimit} from '../core/catalyst.mjs';
import CraftingBudget from './CraftingBudget';
import{recipeDetails,recipeTiers,CRAFTING_MATERIALS,craftedDirective,hasSelectableCraftStats}from'../core/crafting.mjs';
import React,{useEffect,useMemo,useState,useContext}from'react';
import{Plus}from'lucide-react';
import {equipmentLimits} from '../core/crafting.mjs';
import{ArtIcon,ItemIcon,ItemHover,ItemModeContext}from'./ItemTools';
import{usableSlots,CLASS_IDS}from'../core/loot-filter.mjs';
const statPairs=[['32/36','Crit/Haste'],['32/49','Crit/Mastery'],['32/40','Crit/Vers'],['36/49','Haste/Mastery'],['36/40','Haste/Vers'],['49/40','Mastery/Vers'],['32/32','Crit'],['36/36','Haste'],['49/49','Mastery'],['40/40','Vers']];
const expansionNames:any={0:'Classic',1:'The Burning Crusade',2:'Wrath',3:'Cataclysm',4:'Mists of Pandaria',5:'Warlords',6:'Legion',7:'Battle for Azeroth',8:'Shadowlands',9:'Dragonflight',10:'The War Within',11:'Midnight'};
const slotGroups:Record<string,number[]>={'All slots':[],Head:[1],Neck:[2],Shoulders:[3],Back:[16],Chest:[5,20],Wrist:[9],Hands:[10],Waist:[6],Legs:[7],Feet:[8],Ring:[11],Trinket:[12],Weapon:[13,15,17,21,22,26],'Shield / Held item':[14,23]};
const armor=['Miscellaneous','Cloth','Leather','Mail','Plate'];
const slotName=(s:string)=>s.replace(/_/g,' ').replace(/finger[12]/,'Ring').replace(/\b\w/g,c=>c.toUpperCase());
export default function GearWorkshop({importedCatalystCharges,character,catalog,profile,request,gearItems=[],value,onChange,onAdd}:any){
 const ptr=useContext(ItemModeContext);
 const [recipeTier,setRecipeTier]=useState('');
 const [craftCosts,setCraftCosts]=useState<Record<number,string>>({});
 const costsReady=CRAFTING_MATERIALS.every(({id})=>/^\d+$/.test(craftCosts[id]??'')&&Number(craftCosts[id])<=100000);
 const recipes=catalog?.recipePresets;
 const activeTier=ptr?'':recipeTier;
 const [rowEffects,setRowEffects]=useState<Record<number,string>>({});
 const effects=(catalog?.season?.embellishmentOptions?.options||[]).filter((e:any)=>!e.secondBonus);
 const equippedEffects=(character?.items||[]).filter((item:any)=>item.section==='Equipped'&&equipmentLimits(item).has(512));
 const[query,setQuery]=useState(''),[pair,setPair]=useState('32/36'),[level,setLevel]=useState(''),[seasonal,setSeasonal]=useState(true),[onlyUsable,setOnlyUsable]=useState(true),[quality,setQuality]=useState('5'),[embellishment,setEmbellishment]=useState(''),[busy,setBusy]=useState<number|null>(null),[error,setError]=useState(''),[added,setAdded]=useState(''),[placements,setPlacements]=useState<Record<number,string>>({}),[showAll,setShowAll]=useState(false),[maximum,setMaximum]=useState<any>({});
 const cap=catalog?.season?.crafted?.maxIlvl||331,levels=[...new Set([...Object.values(catalog?.season?.tracks||{}).flat(),cap-39,cap-26,cap-13,cap,catalog?.season?.maxIlvl,catalog?.season?.voidcore?.heroIlvl,catalog?.season?.voidcore?.mythIlvl,catalog?.season?.voidcore?.craftedIlvl].filter(Number.isInteger))].sort((a:any,b:any)=>a-b),selectedLevel=level?Number(level):cap,validLevel=Number.isInteger(selectedLevel)&&selectedLevel>=1&&selectedLevel<=2000&&(!seasonal||levels.includes(selectedLevel));
 const eligible=(item:any)=>usableSlots({...item,curated:true},CLASS_IDS[character?.class],`${character?.class}_${character?.spec}`,false)||[];
 const [craftedOnly,setCraftedOnly]=useState(false),[group,setGroup]=useState('All slots');
 const canSearch=query.trim().length>=2||(craftedOnly&&!query.trim());
 const[items,setItems]=useState<any[]>([]),[searchMeta,setSearchMeta]=useState<any>({}),[searching,setSearching]=useState(false),[offset,setOffset]=useState(0);
 useEffect(()=>{setOffset(0);},[query,onlyUsable,craftedOnly,group,character?.class,character?.spec,ptr]);
 useEffect(()=>{let live=true;if(!canSearch){setItems([]);setSearchMeta({});setSearching(false);return;}setSearching(true);setItems([]);setSearchMeta({});const timer=setTimeout(async()=>{try{const result=await window.simlabs.invoke('searchItems',{profile,query,onlyUsable,craftedOnly,inventoryTypes:slotGroups[group],offset,limit:60,ptr});if(live){setItems(result.items);setSearchMeta(result);setError('');}}catch(e:any){if(live)setError(e.message);}finally{if(live)setSearching(false);}},100);return()=>{live=false;clearTimeout(timer);};},[query,onlyUsable,craftedOnly,group,profile,offset,ptr]);
 const craftable=(item:any)=>catalog?.craftableItemIds?.includes(item.id)||catalog?.crafted?.some((i:any)=>i.id===item.id);
 const exportedBalances=character?.upgradeExport?.balances||{};
 const budgets=value.upgradePolicy?.budgets||exportedBalances;
 const currencies=Object.values(catalog?.upgradeCurrencies||{})as any[];
 const relevant=new Set(gearItems.flatMap((i:any)=>String(i.bonusIds||'').split('/').map(id=>{const u=catalog?.upgrades?.[id];return u?.currency?.id||catalog?.season?.upgradeCrests?.[u?.name];})).filter(Boolean));
 const visible=currencies.filter(c=>showAll||maximum[c.id]>0||relevant.has(c.id)||Number(budgets[c.id])>0);
 const maxKey=JSON.stringify([profile,ptr,catalog?.engineCommit,request?.selection,request?.itemVariants,request?.craftedItems,request?.craftPolicy?.enabled,request?.catalystCharges,request?.groupPairs]);
 useEffect(()=>{let live=true;setMaximum({});if(character?.name&&request)window.simlabs.invoke('upgradeMaximum',request).then(result=>{if(live)setMaximum(result);}).catch(()=>{if(live)setMaximum({});});return()=>{live=false;};},[maxKey,character?.name]);
 const budget=(id:number,n:number)=>onChange({...value,upgradePolicy:{...value.upgradePolicy,enabled:true,budgets:{...budgets,[id]:Math.max(0,Math.min(100000,Math.floor(n)||0))}}});
 const conversions=gearItems.filter((item:any)=>item.catalystCost&&request?.selection?.[item.slot]?.includes(item.key));
 const catalystSlots=new Set(conversions.map((item:any)=>item.slot)).size;
 const setIds=Array.from(new Set(gearItems.filter((i:any)=>i.section==='Equipped'||eligible(i).length).map((i:any)=>i.setId).filter(Boolean)))as number[];
 return <div className="raidbots-gear-settings" id="gear-settings">
 {setIds.length>0&&<section className="reference-box item-set-panel"><h2>Item Sets</h2><div className="set-panel-header">Minimum Set Bonus</div>{setIds.map(id=>{const members=catalog?.setMembers?.[id]||gearItems.filter((i:any)=>i.setId===id);return <div className="set-panel-row" key={id}><div><strong>{catalog?.setNames?.[id]||`Set ${id}`}</strong><div className="set-piece-icons">{members.map((item:any)=><ItemHover key={item.id} descriptionOnly item={{...item,slot:'set',section:'Set piece',line:`set:${item.id}`}}><ItemIcon id={item.id} quality={item.quality}/></ItemHover>)}</div></div><div className="set-bonus-buttons" role="group" aria-label={`Minimum set bonus ${id}`}>{[0,...(catalog?.setThresholds?.[id]||[2,4]).filter((n:number)=>n===2||n===4).sort((a:number,b:number)=>a-b)].map(n=><button key={n} aria-pressed={(value.minimumSetBonuses?.[id]||0)===n} onClick={()=>onChange({...value,minimumSetBonuses:{...value.minimumSetBonuses,[id]:n}})}>{n} set</button>)}</div></div>;})}</section>}
 <div className="reference-currency-layout"><section className="reference-box currency-panel"><div className="reference-box-heading"><h2>Item Upgrade Currency</h2><button className="currency-step" disabled={!Object.values(maximum).some((n:any)=>n>0)} title="Allow every upgrade on the selected gear" onClick={()=>onChange({...value,upgradePolicy:{enabled:true,budgets:{...budgets,...Object.fromEntries(currencies.map(c=>[c.id,Math.max(Number(budgets[c.id]||0),Number(maximum[c.id]||0))]))}}})}>Max All</button></div><label className="reference-check"><input type="checkbox" checked={showAll} onChange={e=>setShowAll(e.target.checked)}/> Show All</label><div className="currency-rows">{visible.map(c=><div className="currency-row" key={c.id}><span className="currency-label"><ArtIcon icon={c.icon} label={c.name}/><span>{c.name}</span></span><input aria-label={`${c.track} crest budget`} type="number" min={0} max={100000} value={budgets[c.id]||0} onChange={e=>budget(c.id,Number(e.target.value))}/><button className="currency-step" aria-label={`Add 10 ${c.name}`} onClick={()=>budget(c.id,Number(budgets[c.id]||0)+10)}>+10</button><button className="currency-step" aria-label={`Add 100 ${c.name}`} onClick={()=>budget(c.id,Number(budgets[c.id]||0)+100)}>+100</button><button className="currency-step" aria-label={`Max ${c.name}`} disabled={!maximum[c.id]} title="Allow every upgrade on the selected gear" onClick={()=>budget(c.id,Math.max(Number(budgets[c.id]||0),Number(maximum[c.id]||0)))}>Max</button>
 {maximum[c.id]>0&&<small className="crest-coverage" data-covered={Number(budgets[c.id]||0)>=maximum[c.id]}>
   <span>Max cost · {maximum[c.id]}</span>
   <span>{Number(budgets[c.id]||0)>=maximum[c.id]?'Covered':(maximum[c.id]-Number(budgets[c.id]||0))+' more needed'}</span>
 </small>}</div>)}</div>{!visible.length&&<p className="reference-hint">No current-season upgrade tracks detected. Show All to set a budget.</p>}<label className="reference-check upgrade-enabled"><input type="checkbox" checked={!!value.upgradePolicy?.enabled} onChange={e=>onChange({...value,upgradePolicy:{...value.upgradePolicy,enabled:e.target.checked,budgets}})}/> Compare crest upgrades</label><p className="reference-hint">Upgrades and crafts share one budget. Max excludes crafting costs.</p><div className="currency-footer"><button onClick={()=>onChange({...value,upgradePolicy:{...value.upgradePolicy,budgets:{...Object.fromEntries(CRAFTING_MATERIALS.filter(c=>c.item&&budgets[c.id]!=null).map(c=>[c.id,budgets[c.id]])),...exportedBalances}}})}>Use exported balances</button><button onClick={()=>onChange({...value,upgradePolicy:{...value.upgradePolicy,budgets:Object.fromEntries(Object.entries(budgets).filter(([id])=>!currencies.some(c=>String(c.id)===id)))}})}>Clear</button></div></section>
 <section className="reference-box catalyst-panel">
  <h2>Catalyst Charges</h2>
  <p className="currency-label">{catalog?.season?.catalyst?.icon&&<ArtIcon icon={catalog.season.catalyst.icon} label={catalog.season.catalyst.name}/>}
    {importedCatalystCharges==null?'Available':`${importedCatalystCharges} ${importedCatalystCharges===1?'charge':'charges'} in your export.`}
  </p>
  <div className="catalyst-buttons" role="group" aria-label="Catalyst charges">
    {Array.from({length:catalystChargeLimit(catalog?.season)+1},(_,n)=><button key={n}
      aria-label={`${n} Catalyst charges`} aria-pressed={request?.catalystCharges===n}
      onClick={()=>onChange({...value,catalystCharges:n})}>{n}</button>)}
  </div>
  {importedCatalystCharges!=null&&value.catalystCharges!=null&&<button className="text-button"
    onClick={()=>onChange({...value,catalystCharges:undefined})}>Use imported charges</button>}
  <p className="reference-hint">Each new tier conversion costs one charge.</p>
  {catalystSlots>0&&<p className="reference-hint">{conversions.length} tier {conversions.length===1?'option':'options'} across {catalystSlots} {catalystSlots===1?'slot':'slots'}. Up to {Math.min(catalystSlots,request.catalystCharges??0)} conversions per setup.</p>}
 </section></div>
 <section className="reference-box item-search" id="item-search"><h2>Item Search</h2><p className="search-warning">Search supported combat equipment in the selected live or PTR engine catalog. Item levels and crafting choices are simulation assumptions; confirm availability in game.</p><div className="item-search-toolbar"><label className="search-name"><span>Name</span><input aria-label="Search items" value={query} onChange={e=>{setQuery(e.target.value);setError('');setAdded('');}}/></label><label className="search-level"><span>Item Level</span><input aria-label="Crafted item level" type="number" min={1} max={2000} disabled={!!activeTier} placeholder={activeTier?'From recipe':String(cap)} value={level} onChange={e=>setLevel(e.target.value)}/></label><label className="search-stats"><span>Crafted Item Stats</span><select aria-label="Crafted item stats" value={pair} onChange={e=>setPair(e.target.value)}>{statPairs.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><label className="reference-check"><input type="checkbox" checked={seasonal} onChange={e=>setSeasonal(e.target.checked)}/> Only Seasonal Item Levels</label><label className="reference-check"><input type="checkbox" checked={onlyUsable} onChange={e=>setOnlyUsable(e.target.checked)}/> Only Usable</label></div>
 <div className="craft-browse">
   <button aria-pressed={!craftedOnly} onClick={()=>setCraftedOnly(false)}>All Equipment</button>
   <button aria-pressed={craftedOnly} onClick={()=>setCraftedOnly(true)}>Crafted Only</button>
   <select aria-label="Equipment slot filter" value={group} onChange={e=>setGroup(e.target.value)}>
     {Object.keys(slotGroups).map(label=><option key={label}>{label}</option>)}
   </select>
   {(query||craftedOnly||group!=='All slots')&&<button className="text-button" onClick={()=>{setQuery('');setGroup('All slots');setCraftedOnly(false);setError('');setAdded('');}}>Clear search</button>}
 </div>
 {!activeTier&&!validLevel&&<p className="notice error">Choose a seasonal level ({levels.join(', ')}) or disable Only Seasonal Item Levels.</p>}
 <details className="search-crafting-options" open={craftedOnly||!!activeTier}>
   <summary>Crafting options</summary>
   <div className="form-grid three">
     <label className="field"><span>Crafting tier</span>
       <select aria-label="Crafting tier" disabled={ptr||!recipes} value={activeTier} onChange={e=>setRecipeTier(e.target.value)}>
         <option value="">Manual item level</option>
         {recipeTiers(recipes).map((tier:any)=><option key={tier.id} value={tier.id}>{tier.name} ({tier.baseLevel}–{tier.baseLevel+13})</option>)}
       </select>
       {ptr&&<small>PTR uses manual levels.</small>}
     </label>
     <label className="field"><span>Crafting quality</span>
       <select aria-label="Crafting quality" value={quality} onChange={e=>setQuality(e.target.value)}>
        {[1,2,3,4,5].map(n=><option key={n} value={n}>{n}</option>)}
       </select>
     </label>
     <label className="field"><span>Default embellishment</span>
       <select aria-label="Crafted embellishment" value={embellishment} onChange={e=>{setEmbellishment(e.target.value);setRowEffects({});}}>
         <option value="">None</option>
         {effects.map((e:any)=><option key={e.key} value={e.key}>{e.label}</option>)}
       </select>
     </label>
   </div>
   <div className="craft-equipped-effects">
     <strong>Embellishments equipped · {equippedEffects.length}/2</strong>
     {equippedEffects.map((item:any)=><ItemHover key={item.key} item={item} profile={profile} catalog={catalog}>
       <ItemIcon id={item.id} quality={item.quality}/><span className={'quality-text-'+(item.quality??4)}>{item.name}</span>
     </ItemHover>)}
     <small>Compare as many alternatives as you like. Each setup can use up to two embellished pieces.</small>
   </div>
   <label className="reference-check"><input type="checkbox" checked={!!value.compareCraftedStats} onChange={e=>onChange({...value,compareCraftedStats:e.target.checked})}/> Compare all six two-stat combinations on crafted gear</label>
 </details>
 <CraftingBudget value={value} onChange={onChange} budgets={budgets} catalog={catalog} costs={craftCosts} setCosts={setCraftCosts}/>
 <div className="item-search-results">{items.map((item:any)=>{
   const allowed=eligible(item),slot=allowed.includes(placements[item.id])?placements[item.id]:allowed[0];
   const isCrafted=craftable(item),selectable=isCrafted&&hasSelectableCraftStats(item);
   const rule=isCrafted?recipeDetails(item,activeTier,recipes,ptr):null;
   const hasRecipe=Boolean(rule?.allowed);
   const compatible=rule?effects.filter((e:any)=>rule.effects.includes(e.key)):[];
   const selectedEffect=rule?(rowEffects[item.id]??embellishment):embellishment;
   const invalidEffect=!!(rule&&selectedEffect&&!rule.effects.includes(selectedEffect));
   const automatic=!!(rule?.costs&&Object.values(craftCosts).every(n=>n===''));
   const costs=automatic?rule.costs:costsReady?Object.fromEntries(CRAFTING_MATERIALS.map(({id})=>[id,Number(craftCosts[id])])):undefined;
   const missingCosts=isCrafted&&value.craftPolicy?.enabled&&!costs;
   const costLabel=isCrafted&&costs?CRAFTING_MATERIALS.filter(m=>costs[m.id]).map(m=>costs[m.id]+' '+m.name).join(' · '):'';
   const rowValid=activeTier?hasRecipe:validLevel&&(!seasonal||!selectable||[cap-39,cap-26,cap-13,cap].includes(selectedLevel));
   const spec={itemId:item.id,ptr,slot,stats:pair,ilvl:selectedLevel,quality:Number(quality),
     seasonalOnly:seasonal,embellishment:isCrafted?selectedEffect:'',recipeTier:activeTier||undefined,
     craftCosts:isCrafted?costs:undefined};
   const preview=isCrafted&&rowValid&&!invalidEffect?craftedDirective(item,spec,catalog?.season,recipes)
     :{line:`${slot||'wrist'}=,id=${item.id},ilevel=${selectedLevel}`,bonusIds:null,level:selectedLevel};
   const reason=invalidEffect?'Default embellishment unavailable. Choose a compatible option below.':!allowed.length?'Not usable by this character':!rowValid
     ?activeTier?'No matching recipe preset. Choose a manual item level.':'Choose a supported item level.'
     :missingCosts?'Enter costs for the four crafting materials to add this item.'
     :'Add to Top Gear';
   return <div className="item-search-result" data-item-id={item.id} key={item.id}>
     <ItemHover item={{...item,slot,line:preview.line,bonusIds:preview.bonusIds,ilvl:preview.level,crafted:isCrafted,section:'Item Search'}}
       profile={allowed.length&&rowValid?profile:undefined} descriptionOnly={!allowed.length||!rowValid} catalog={catalog}>
       <ItemIcon id={item.id} quality={item.quality}/>
       <span className="search-result-name"><strong className={`quality-text-${item.quality??4}`}>{item.name}</strong>
         <small>{item.classId===2?'Weapon':item.subclassId===6?'Shield':armor[item.subclassId]||'Armor'} · {slotName(slot||'Unusable')} · {isCrafted&&<span className="craft-tag">Crafted · </span>}{selectable?statPairs.find(([id])=>id===pair)?.[1]:'Fixed stats'} · {expansionNames[item.expansion]||'Unspecified expansion'}{request?.mode==='nerd'?` · ID ${item.id}`:''}{!item.stats?.length?' · Base stats unavailable':''}</small>
         {rowValid&&!invalidEffect&&costLabel&&<small className="recipe-price">{automatic?'Recipe':'Manual'} · {costLabel}</small>}
         {rowValid&&rule?.allowed?.pvpLevel&&<small>PvP item level {rule.allowed.pvpLevel}</small>}
         {(invalidEffect||(activeTier&&!rowValid)||missingCosts)&&<small>{reason}</small>}
       </span>
     </ItemHover>
     <span className="search-result-level">{rowValid&&!invalidEffect?preview.level:'—'}</span>
     {allowed.length>1&&<select aria-label={`Add slot for ${item.name}`} value={slot}
       onChange={e=>setPlacements(p=>({...p,[item.id]:e.target.value}))}>
       {allowed.map((s:string)=><option key={s} value={s}>{slotName(s)}</option>)}
     </select>}
     <button className="search-add-item" data-testid={`add-search-item-${item.id}`}
       aria-label={`Add ${item.name} to Top Gear`} title={reason} disabled={searching||!allowed.length||!rowValid||invalidEffect||missingCosts||busy===item.id}
       onClick={async()=>{
         setBusy(item.id);setError('');
         try{await onAdd({...spec,token:crypto.randomUUID()});setAdded(`${item.name} added to Top Gear`);}
         catch(e:any){setError(e.message);}
         finally{setBusy(null);}
       }}><Plus size={17}/></button>
     {rule&&rowValid&&<div className="recipe-effects">
       {compatible.length||invalidEffect?<label>Embellishment
         <select aria-label={`Embellishment for ${item.name}`} value={invalidEffect?'invalid':selectedEffect}
           onChange={e=>setRowEffects({...rowEffects,[item.id]:e.target.value})}>
           {invalidEffect&&<option disabled value="invalid">Choose an option</option>}
           <option value="">None</option>
           {compatible.map((e:any)=><option key={e.key} value={e.key}>{e.label}</option>)}
         </select>
       </label>:null}
       {Number(item.limitCategory)===512?<small>Built-in embellishment · Uses one slot</small>
         :!compatible.length?<small>No optional embellishment slot</small>
         :selectedEffect&&!invalidEffect&&<small>Uses one slot</small>}
     </div>}
   </div>;
 })}</div>
 {searching&&<p className="search-empty" role="status">Searching equipment…</p>}{searchMeta.total>0&&<div className="item-search-paging"><span>{searchMeta.total.toLocaleString()} matches · {searchMeta.equipmentCount.toLocaleString()} equipment definitions · {searchMeta.catalogMode} {searchMeta.catalogBuild}</span><button className="text-button" disabled={!offset||searching} onClick={()=>setOffset(n=>Math.max(0,n-60))}>Previous</button><span>{Math.floor(offset/60)+1} / {Math.ceil(searchMeta.total/60)}</span><button className="text-button" disabled={offset+60>=searchMeta.total||searching} onClick={()=>setOffset(n=>n+60)}>Next</button></div>}
 {!canSearch?<p className="search-empty">Enter at least two characters or select Crafted Only to browse by slot.</p>:!items.length&&!searching?<p className="search-empty">No matching equipment{onlyUsable?' usable by this character':''}. Try a different slot or clear the search.</p>:null}{added&&<p className="search-added" role="status">{added}</p>}{error&&<p className="notice error">{error}</p>}
 </section></div>;
}
export function StatOptimizer({value,onChange}:any){return <div className="panel workshop"><h2>Find an ideal stat distribution</h2><p>Distribute a fixed gear-rating budget across Crit, Haste, Mastery and Versatility. Every point on the selected grid is measured by SimulationCraft.</p><div className="form-grid two"><label className="field"><span>Total secondary rating</span><input aria-label="Total secondary rating" type="number" min={1} max={1000000} value={value.total} onChange={e=>onChange({...value,total:Number(e.target.value)})}/></label><label className="field"><span>Grid step (rating)</span><input aria-label="Stat grid step" type="number" min={1} value={value.step} onChange={e=>onChange({...value,step:Number(e.target.value)})}/></label></div><details><summary>Minimum rating per stat</summary><div className="form-grid">{['crit','haste','mastery','versatility'].map(k=><label className="field" key={k}><span>{k}</span><input aria-label={`Minimum ${k} rating`} type="number" min={0} value={value.minimum?.[k]||0} onChange={e=>onChange({...value,minimum:{...value.minimum,[k]:Number(e.target.value)}})}/></label>)}</div></details><p className="small muted">This is a hypothetical distribution of gear ratings, not a promise that an exact item set exists. Gems, enchant contributions, gear effects and the chosen encounter stay in the model. The best result is the best measured point on this grid; use a smaller step to refine it.</p></div>;}
