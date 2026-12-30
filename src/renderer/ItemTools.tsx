import './item-consistency.css';
import {recraftSource,resolveRecraft,CRAFTING_MATERIALS} from '../core/crafting.mjs';
import {catalystTarget} from '../core/catalyst.mjs';
import {seasonEnchant,enchantApplies,enchantClassConflict,enchantItemLevelConflict,enchantProfessionRequirement,namedRestrictedEnchantId} from '../core/enchant-eligibility.mjs';
import {consumableUnavailable,normalizeConsumableValue} from '../core/consumables.mjs';
import {ArtworkClassContext} from './ArtworkContext';
import{useDialogFocus}from'./AccessibleUI';
import React,{useEffect,useRef,useState,useMemo,useLayoutEffect,useId,createContext,useContext}from'react';
import{createPortal}from'react-dom';
import{Swords,X,Gem,Sparkles,FlaskConical,Plus,Trash2,Coins}from'lucide-react';
import{number,pretty}from'./Results';
import{sanitizeWowTooltip,readWowEquipment,readEffectReference}from'./wow-tooltip';
import{primaryStat}from'../core/loot-filter.mjs';
import{itemTooltipModel,itemTooltipModifiers,itemTooltipSet}from'../core/item-tooltip.mjs';
import{ItemModeContext}from'./ArtworkContext';
export{ItemModeContext}from'./ArtworkContext';
import ArtworkImage,{useArtwork}from'./ArtworkImage';
import SpellIcon from './SpellIcon';
export const ItemInspectionContext=createContext<any>({});
export function ItemIcon({id,quality=4}:any){const ptr=useContext(ItemModeContext),src=useArtwork('itemIcon',{id,ptr});return <span className={`item-icon quality-border-${quality}`}><ArtworkImage src={src}/></span>;}
export function ArtIcon({icon,label}:any){const src=useArtwork('artIcon',{icon});return <span className="item-icon art-icon" role="img" aria-label={label}><ArtworkImage src={src}/></span>;}
const statTypes:any={3:'Agility',4:'Strength',5:'Intellect',7:'Stamina',32:'Critical Strike',36:'Haste',40:'Versatility',49:'Mastery',71:'Primary stat',72:'Primary stat',73:'Primary stat',74:'Primary stat'};
const resolved=new Map<string,any>(),hoverClosers=new Set<()=>void>();
// Escape also suppresses tooltips on items uncovered when the portal disappears.
let pointerTooltipsDismissed=false;
export function ItemHover({item,compareWith,comparisonLabel="Equipped",catalog,profile,children,nerd=false,descriptionOnly=false}:any){
  const ptr=useContext(ItemModeContext),inspection=useContext(ItemInspectionContext),tooltipId=useId();
  const[open,setOpen]=useState(false),[position,setPosition]=useState({left:8,top:8}),[stats,setStats]=useState<any>(item.nativeStats||null),[error,setError]=useState(''),[presentation,setPresentation]=useState<any>(null);
  const closeTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),anchor=useRef<HTMLSpanElement>(null),tip=useRef<HTMLDivElement>(null);
  const focusRequested=useRef(false),returningFocus=useRef(false);
  const keep=()=>{clearTimeout(closeTimer.current);closeTimer.current=undefined;};
  const close=()=>{keep();setOpen(false);};
  const contains=(target:EventTarget|null)=>target instanceof Node&&(anchor.current?.contains(target)||tip.current?.contains(target));
  const crossingGap=({clientX:x,clientY:y}:{clientX:number;clientY:number})=>{
    const item=anchor.current?.getBoundingClientRect(),panel=tip.current?.getBoundingClientRect();
    if(!item||!panel)return false;
    const [left,right]=item.right<=panel.left?[item.right,panel.left]:[panel.right,item.left];
    return x>=left&&x<=right&&y>=Math.max(item.top,panel.top)&&y<=Math.min(item.bottom,panel.bottom);
  };
  const leave=(event:React.MouseEvent)=>{
    if(contains(event.relatedTarget))return;
    if(!crossingGap(event)){close();return;}
    keep();
    closeTimer.current=setTimeout(close,70);
  };
  const show=(event?:any)=>{if(returningFocus.current||(event?.type==='mouseenter'&&pointerTooltipsDismissed))return;keep();for(const other of hoverClosers)other();setOpen(true);};
  useEffect(()=>{hoverClosers.add(close);return()=>{hoverClosers.delete(close);keep();};},[]);
  useLayoutEffect(()=>{
    if(!open)return;
    const place=()=>{
      const target=anchor.current?.closest('.gear-item-wrap')||anchor.current;
      const r=target?.getBoundingClientRect(),box=tip.current?.getBoundingClientRect();
      if(!r||!box)return;
      const left=r.right+10+box.width<=window.innerWidth-8?r.right+10:Math.max(8,r.left-box.width-10);
      const top=Math.max(8,Math.min(r.top,window.innerHeight-box.height-8));
      setPosition(current=>current.left===left&&current.top===top?current:{left,top});
    };
    place();if(focusRequested.current){focusRequested.current=false;tip.current?.focus({preventScroll:true});}const observer=new ResizeObserver(place);if(tip.current)observer.observe(tip.current);
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){pointerTooltipsDismissed=true;if(document.activeElement===tip.current){returningFocus.current=true;anchor.current?.focus({preventScroll:true});returningFocus.current=false;}close();}};
    const scroll=(e:Event)=>{if(tip.current?.contains(e.target as Node))return;const target=anchor.current,r=target?.getBoundingClientRect();if(target&&r&&r.bottom>0&&r.top<window.innerHeight&&(target.matches(':hover')||target.contains(document.activeElement)||tip.current?.matches(':hover, :focus-within'))){place();return;}pointerTooltipsDismissed=true;close();};
    const move=(e:PointerEvent)=>{if(closeTimer.current&&!contains(e.target)&&!crossingGap(e))close();};
    const press=(e:PointerEvent)=>{if(!contains(e.target))close();};
    window.addEventListener('resize',place);window.addEventListener('keydown',key);window.addEventListener('scroll',scroll,true);window.addEventListener('pointermove',move);window.addEventListener('pointerdown',press);
    return()=>{observer.disconnect();window.removeEventListener('resize',place);window.removeEventListener('keydown',key);window.removeEventListener('scroll',scroll,true);window.removeEventListener('pointermove',move);window.removeEventListener('pointerdown',press);};
  },[open]);
  useEffect(()=>{
    if(!open||descriptionOnly)return;let live=true;const key=JSON.stringify([ptr,inspection.cacheKey||'',inspection.jobId||'',profile,item.line]);setStats(item.nativeStats||resolved.get(key)||null);setError('');
    if(item.nativeStats||!profile||!item.line)return;
    let timer:any;const inspect=()=>window.simlabs.invoke('inspectGear',{profile,line:item.line,ptr,jobId:inspection.jobId}).then((value:any)=>{const detail=value.gear[item.slot];if(detail){if(resolved.size>80)resolved.clear();resolved.set(key,detail);if(live){setStats(detail);setError('');}}else if(live)setError('The engine did not report this slot.');}).catch((e:any)=>{if(live){if(/Exact stat preview is available when|Wait for component installation/.test(e.message)){
      setError('Waiting for the simulation engine…');
      timer=setTimeout(inspect,900);
    }else setError(String(e.message).replace(/^Error invoking remote method .*?: Error: /,''));}});
    timer=setTimeout(inspect,250);return()=>{live=false;clearTimeout(timer);};
  },[open,profile,item.line,item.nativeStats,ptr,inspection.cacheKey,inspection.jobId,descriptionOnly]);
  useEffect(()=>{
    if(!open||!item.id)return;
    let live=true;
    setPresentation(null);
    const level=stats?.ilevel||item.ilvl;
    const context={id:item.id,ptr,ilvl:level,...itemTooltipModifiers(item,item.nativeStats||stats)};
    const load=(online:boolean)=>window.simlabs.invoke('itemTooltip',{item:{...context,online}});
    load(false).then(local=>{
      if(live)setPresentation(local);
      if(!live||(!descriptionOnly&&!level)||local?.requestedContext)return null;
      return load(true);
    }).then(current=>{if(live&&current)setPresentation(current);}).catch(()=>{});
    return()=>{live=false;};
  },[open,item.line,item.id,item.bonusIds,item.gems,item.enchant,item.ilvl,stats?.ilevel,ptr,descriptionOnly]);
  const spec=(open?profile:'')?.match(/^\s*spec\s*=\s*([^\r\n]+)/m)?.[1]?.trim()||'';
  const className=(open?profile:'')?.match(/^\s*(warrior|paladin|hunter|rogue|priest|deathknight|shaman|mage|warlock|monk|druid|demonhunter|evoker)\s*=/m)?.[1];
  const primary=({3:'agi',4:'str',5:'int'} as Record<number,string>)[primaryStat(className+'_'+spec)??0];
  const model=open?itemTooltipModel(item,catalog,item.nativeStats||stats,ptr,inspection.engineCommit,primary):null;
  const metadata=useMemo(()=>!descriptionOnly&&presentation?.html?readWowEquipment(presentation.html,spec,primary):null,[descriptionOnly,presentation?.html,spec,primary]);
  const [references,setReferences]=useState<{key:string;rows:Record<string,{text:string;level:number}>}>({key:'',rows:{}});
  const referenceKey=JSON.stringify([model?.level,model?.itemEffects?.filter((effect:{id:number,label:string})=>!metadata?.linkedEffects.includes(effect.id+':'+effect.label)).map((effect:{id:number,label:string})=>({id:effect.id,label:effect.label}))??[]]);
  useEffect(()=>{
    if(!open||descriptionOnly)return;
    const [level,effects]=JSON.parse(referenceKey);
    if(!effects.length)return;
    let live=true;
    window.simlabs.invoke('itemEffectReferences',{effects,level}).then(result=>{
      if(!live)return;
      const rows=Object.fromEntries(Object.entries(result??{}).map(([key,value]:[string,any])=>[key,{text:readEffectReference(value.html),level:value.level}]));
      setReferences({key:referenceKey,rows});
    }).catch(()=>{});
    return()=>{live=false;};
  },[open,descriptionOnly,referenceKey,inspection.cacheKey]);
  const members=metadata?.setMembers.length?metadata.setMembers:catalog?.setMembers?.[item.setId]||[];
  const setName=metadata?.setName||model?.setName;
  const set=open&&members.length?itemTooltipSet(members,profile,item.line):{count:null,members:[]};
  const matched=metadata&&!presentation?.crossMode&&Number(presentation?.level)===model?.level;
  const status=metadata?.labels.filter(label=>/^Venomcursed$/i.test(label)||(matched&&presentation?.requestedContext&&/^Ascendant Venomforged:/i.test(label)))||[];
  const difficulty=item.section==='Droptimizer'&&item.difficulty&&/^(LFR|Raid Finder|Normal|Heroic|Mythic|Mythic\+ \d+)$/.test(item.difficulty)?item.difficulty:model?.difficulty||(matched&&presentation?.requestedContext?metadata.labels.find(label=>/^(LFR|Raid Finder|Normal|Heroic|Mythic)$/i.test(label)):null);
  const crafting=item.crafted||item.createdCrafted||/crafted_stats=/.test(item.line||'');
  const suffix=(label:string)=>label.replace(/\bMast\b/g,'Mastery').replace(/\bCrit\b/g,'Critical Strike').replace(/\bVers\b/g,'Versatility').replace(/(^|& )(\d)/g,'$1+$2');
  return <span className="item-hover-anchor" role="group" ref={anchor} aria-label={item.changed?item.name+', changed from equipped gear':item.name} aria-describedby={open?tooltipId:undefined} onMouseEnter={show} onPointerMove={()=>{if(!open||pointerTooltipsDismissed){pointerTooltipsDismissed=false;show();}}} onMouseLeave={leave} onFocus={show} onBlur={e=>{if(!contains(e.relatedTarget))close();}} onKeyDown={e=>{if(e.key==='ArrowDown'&&e.target===anchor.current){e.preventDefault();pointerTooltipsDismissed=false;if(tip.current)tip.current.focus({preventScroll:true});else{focusRequested.current=true;show();}}}} tabIndex={0}>
    {children}
    {open&&model&&createPortal(<div id={tooltipId} ref={tip} className="item-tooltip wow-item-tooltip" role="tooltip" tabIndex={0} style={position} onMouseEnter={keep} onMouseLeave={leave} onFocus={e=>{e.stopPropagation();keep();}} onBlur={e=>{e.stopPropagation();if(!contains(e.relatedTarget))close();}}>
      <div className="tooltip-title"><div><strong className={`quality-text-${model.quality}`}>{item.name}</strong></div><ItemIcon id={item.id} quality={model.quality}/></div>
      {descriptionOnly?<>{presentation?.html?<div className="wow-tooltip-content" dangerouslySetInnerHTML={{__html:sanitizeWowTooltip(presentation.html,false,'',true)}}/>:<p className="small muted">No cached description is available for this item.</p>}</>:<>
        <div className="tooltip-item-context">
          {difficulty&&<div className="tooltip-source-label">{difficulty==='LFR'?'Raid Finder':difficulty}</div>}
          {status.map(label=><div key={label} className="tooltip-source-label">{label}</div>)}
          <div className="tooltip-level">Item Level {model.level??'—'}{item.pvpLevel?' in PvE':''}</div>
          {compareWith && <div className="tooltip-comparison">
            <span>{comparisonLabel} · {pretty(compareWith.slot).replace(/(finger|trinket)(\d)/i,'$1 $2')}</span>
            <strong>{compareWith.name}</strong>
            {Number(compareWith.ilvl)>0&&<span>Item level {compareWith.ilvl}
              {Number(model.level)>0&&<b> · {model.level>compareWith.ilvl?'+':''}{Number(model.level)-Number(compareWith.ilvl)} levels</b>}
            </span>}
          </div>}
          {item.pvpLevel&&<div className="tooltip-level">Item Level {item.pvpLevel} in PvP</div>}
          {model.upgrade&&<div className="tooltip-level">Upgrade Level: {model.upgrade.name} {model.upgrade.rank}/{model.upgrade.max}</div>}
          {metadata?.binding&&<div>{metadata.binding}</div>}
          {item.uniqueEquipped&&<div>Unique-Equipped</div>}
          <div className="tooltip-type"><span>{metadata?.slot||pretty(item.slot)}</span><span>{metadata?.armorType||(item.classId===4?({1:'Cloth',2:'Leather',3:'Mail',4:'Plate',6:'Shield'} as Record<number,string>)[item.subclassId]:null)}</span></div>
        </div>
        {matched&&metadata.armor&&!model.stats.some((stat:any)=>stat.key==='armor')&&<div className="tooltip-cached-armor">{metadata.armor} <small>Cached</small></div>}
        <div className="tooltip-stats">{model.stats.length?model.stats.map((stat:any)=><div className={stat.inactive?'inactive-stat':stat.secondary?'secondary-stat':''} key={stat.key}>{['armor','weapon_dps','speed'].includes(stat.key)?'':stat.value>0?'+':''}{number(stat.value,stat.key==='speed'?2:1)} {stat.name}</div>):<><p>{(item.stats||[]).map((id:number)=>statTypes[id]).filter(Boolean).join(' · ')}</p><small>{error?error:stats?'The installed engine reported no numeric item stats.':!profile?'Exact values require a character profile.':'Resolving exact item stats with your bundled engine…'}</small></>}</div>
        {crafting&&<p className="tooltip-enhancement">Crafted stats: {model.craftedStats||'Imported recipe'}</p>}
        {model.enchant&&<div className="tooltip-enhancement tooltip-modifier">{model.enchant.itemId?<ItemIcon id={model.enchant.itemId} quality={3}/>:<Sparkles size={16}/>}<span>Enchanted: {model.enchant.name}{model.enchant.rank?` · Rank ${model.enchant.rank}`:''}{model.enchant.stats&&<small>{model.enchant.stats.map((stat:{name:string,value:number})=>`${stat.value>0?'+':''}${number(stat.value,1)} ${stat.name}`).join(' · ')}</small>}{model.enchant.requirement&&<small>{model.enchant.requirement}</small>}</span></div>}
        {model.sockets.map((gem:any)=><div className={`tooltip-enhancement tooltip-modifier tooltip-gem ${gem.empty?'empty-socket':''}`} key={gem.index}>{gem.empty?<span className="socket-outline"><Gem size={15}/></span>:<ItemIcon id={gem.id} quality={gem.quality}/>}<span>{gem.effect?suffix(gem.effect):gem.name}{gem.effect&&<small>{gem.name}{gem.rank?` · Rank ${gem.rank}`:''}</small>}</span></div>)}
        {model.gemOverride&&<p className="tooltip-enhancement">Gem stat override: {model.gemOverride.replaceAll('_',' ')}</p>}
        {metadata?.durability&&<div>{metadata.durability}</div>}
        {metadata?.classes&&<div>Classes: <span className="tooltip-class">{metadata.classes}</span></div>}
        {metadata?.effects&&<div className="wow-tooltip-content cached-effects" dangerouslySetInnerHTML={{__html:metadata.effects}}/>}
        {model.itemEffects.map((effect:{id:number,label:string,name:string})=>{
          const key=effect.id+':'+effect.label;
          if(metadata?.linkedEffects.includes(key)||(metadata?.effects&&effect.name===item.name))return null;
          const reference=references.key===referenceKey?references.rows[key]:null;
          return <div className="tooltip-enhancement tooltip-modifier tooltip-native-effect" key={key}><SpellIcon id={effect.id} name={effect.name}/><div><span>{effect.label}: {effect.name}</span>{reference?.text&&<div className="tooltip-effect-reference"><div>{reference.text}</div><small>{ptr?'Live reference tooltip':'Reference tooltip'} · Item Level {reference.level}</small></div>}</div></div>;
        })}
        {metadata?.requiredLevel&&<div>Requires Level {metadata.requiredLevel}</div>}
        {setName&&<section className="tooltip-set" aria-label="Item set"><div className="tooltip-level">{setName}{set.count!==null&&members.length?` (${set.count}/${members.length})`:''}</div>
          {set.members.map((member:any)=><div className="tooltip-set-member" data-equipped={member.equipped||false} key={member.id}>{member.name}</div>)}
          {metadata?.setEffects.map(effect=><div key={effect.text} className="tooltip-set-effect" data-active={set.count!==null&&set.count>=effect.pieces}>{effect.text}</div>)}
        </section>}
        {metadata?.flavor.map(line=><p className="tooltip-flavor" key={line}>{line}</p>)}
        {matched&&metadata.price.length>0&&<div className="tooltip-price">Sell Price: {metadata.price.map(coin=><span key={coin.kind}>{coin.amount} <i className={`tooltip-coin ${coin.kind}`} aria-label={coin.kind} role="img"/></span>)}</div>}
        {item.tierToken?.name&&<div>Redeem {item.tierToken.name}{item.tierToken.exchangeVendor&&` at ${item.tierToken.exchangeVendor}`}</div>}
        {item.rewardSource?<div>Reward from {item.rewardSource}</div>:(item.boss||metadata?.source)&&<div>Dropped by: {item.boss||metadata?.source}</div>}
        {!!model.itemObservations.length&&<section className="tooltip-measurements" aria-label="Measured in this run"><p className="tooltip-muted">Measured in this run</p>{model.itemObservations.map((effect:{id:number,kind:string,name:string,value:number})=><div className="tooltip-enhancement tooltip-modifier" key={`${effect.kind}:${effect.id}`}><SpellIcon id={effect.id} name={effect.name}/><span><span>{effect.name}</span><small>{effect.kind==='uptime'?`${number(effect.value,1)}% uptime`:`${number(effect.value,1)} DPS`}</small></span></div>)}</section>}
      </>}
      {nerd&&<div className="tooltip-technical">Item {item.id}{item.bonusIds?` · Bonuses ${item.bonusIds}`:''}<br/>{ptr?'PTR · ':''}{item.section}{item.variant?' · Modified alternative':''}</div>}
      {(nerd||descriptionOnly&&item.tooltipNote||presentation?.crossMode||!descriptionOnly&&presentation?.level&&!matched)&&<div className="tooltip-footer">{descriptionOnly&&item.tooltipNote?<span>{item.tooltipNote}<br/></span>:null}{!descriptionOnly&&model.stats.length?<span>{item.nativeStats&&inspection.jobId?'Base item stats recorded in this simulation.':'Base item stats resolved by SimulationCraft.'} Gems and enchants are listed separately.<br/></span>:null}{presentation?.html&&(!descriptionOnly||nerd||presentation.crossMode)&&(descriptionOnly||metadata?.effects||metadata?.setEffects.length)?<span>{presentation.crossMode?'Live description used as a PTR fallback. ':presentation.mode==='ptr'?'PTR description. ':''}{presentation.cached?'Cached description. ':'Item description. '}{!descriptionOnly?presentation.level&&!matched?` Cached effect values are from item level ${presentation.level}.`:' Effect text is from the item description.':''}</span>:null}</div>}
    </div>,document.body)}
  </span>;
}

function GemPicker({value,onChange,catalog,index,all}:any){
  const[search,setSearch]=useState('');
  const options=(catalog?.gems||[]).filter((g:any)=>(all||g.expansion===catalog.maxExpansion)&&(!search||g.name.toLowerCase().includes(search.toLowerCase())));
  const selected=catalog?.gems?.find((g:any)=>String(g.id)===String(value));
  return <div className="gem-picker"><ItemIcon id={Number(value)}/><div><input aria-label={`Search gem ${index+1}`} placeholder="Search gems…" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label={`Socket ${index+1} gem`} value={value} onChange={e=>onChange(e.target.value)}><option value="0">Empty socket</option>{selected&&!options.some((g:any)=>g.id===selected.id)&&<option value={selected.id}>{selected.name}</option>}{options.map((g:any)=><option key={g.id} value={g.id}>{g.name}{g.rank?` · Rank ${g.rank}`:''}</option>)}</select></div></div>;
}
export function ItemEditor({item,profile,craftedItems,targetSlot,swap,character,catalog,onClose,onSave,nerd}:any){
  const dialogRef=useDialogFocus(onClose);
  const ptr=useContext(ItemModeContext);
  const {engineCommit}=useContext(ItemInspectionContext);
  const importedNamedEnchant=namedRestrictedEnchantId(catalog,item.line.match(/(?:^|,)enchant=([^,]+)/)?.[1],ptr,engineCommit);
  const[enchant,setEnchant]=useState(String(importedNamedEnchant||item.enchant||'')),[gems,setGems]=useState<string[]>(String(item.gems||'').split('/').filter(Boolean)),[level,setLevel]=useState(String(item.ilvl||'')),[bonus,setBonus]=useState(item.bonusIds||''),[crafted,setCrafted]=useState(String(item.line.match(/(?:^|,)crafted_stats=([^,]+)/)?.[1]||'')),[tierChoice,setTierChoice]=useState(item.catalyst?'catalyst':String(item.id)),[all,setAll]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const original=character.items.find((i:any)=>i.key===(item.sourceKey||item.key));
  const recipe=recraftSource(original,catalog,ptr);
  const [recraft,setRecraft]=useState<any>(item.recraft||null);
  const [costOverride,setCostOverride]=useState<any>(item.recraft?.costs||null);
  const recipePreview=recipe&&recraft?resolveRecraft(original,{...recraft,costs:undefined},catalog,ptr):null;
  const amounts=costOverride??recipePreview?.costs;
  const materials=CRAFTING_MATERIALS.filter(m=>amounts?.[m.id]>0);
  const changeRecipe=(update:any)=>{setRecraft({...recraft,...update});setCostOverride(null)};
  const conversion=item.catalyst?{target:item.id,level:item.ilvl}:catalystTarget(item,character,catalog,ptr);
  const converting=tierChoice==='catalyst'&&!!conversion;
  const itemId=converting?String(conversion.target):tierChoice;
  const chosen=catalog?.tier?.find((i:any)=>String(i.id)===itemId)||item;
  const matches=[...new Map<number,any>((catalog?.enchants||[]).filter((e:any)=>enchantApplies(e,chosen)&&!enchantClassConflict(catalog,e.id,character?.class,ptr,engineCommit)).map((e:any)=>[e.id,e])).values()];

  const enchants=matches.filter((e:any)=>all||seasonEnchant(e,character?.class)||String(e.id)===String(enchant)).sort((a:any,b:any)=>b.id-a.id);
  const enchantConflict=(id:number)=>enchantItemLevelConflict(catalog,id,Number(converting?conversion.level:level),ptr,engineCommit);
  const classIds:any={warrior:1,paladin:2,hunter:3,rogue:4,priest:5,deathknight:6,shaman:7,mage:8,warlock:9,monk:10,druid:11,demonhunter:12,evoker:13};
  const mask=1<<(classIds[character?.class]-1);
  const tiers=(catalog?.tier||[]).filter((i:any)=>i.invType===item.invType&&i.classId===item.classId&&i.subclassId===item.subclassId&&(!i.allowableClass||i.allowableClass===-1||(i.allowableClass&mask)));
  const socketCount=Math.max(gems.length,(item.sockets||[]).filter(Boolean).length);
  const variant={sourceKey:item.sourceKey||item.key,itemId:Number(itemId),catalyst:converting,recraft:recipePreview?{...recraft,costs:costOverride??undefined}:undefined,changes:{enchant_id:enchant,gem_id:gems.filter(Boolean).join('/'),...(converting?{}:recipePreview?{crafted_stats:crafted}:{ilevel:level,bonus_id:bonus,crafted_stats:crafted})}};
  const spec=JSON.stringify(variant);
  const [validation,setValidation]=useState<any>(null);
  useEffect(()=>{
    let live=true;
    const timer=setTimeout(()=>{
      window.simlabs.invoke('itemVariant',{profile,variant:JSON.parse(spec),craftedItems,ptr})
        .then(value=>{if(live)setValidation({spec,value});})
        .catch(reason=>{if(live)setValidation({spec,error:reason.message});});
    },150);
    return ()=>{live=false;clearTimeout(timer);};
  },[spec,profile,craftedItems,ptr]);
  const preview=validation?.spec===spec?validation.value:null;
  const issue=validation?.spec===spec?validation.error:null;
  const equipped=character.items.find((entry:any)=>entry.section==='Equipped'&&entry.slot===targetSlot);
  const sameLevel=!level&&preview?.id===item.id&&(preview?.bonusIds||'')===(item.bonusIds||'');
  const copyLevel=preview?.ilvl||(sameLevel?item.ilvl:null);
  const diff=item.ilvl>0&&copyLevel>0?Number(copyLevel)-Number(item.ilvl):0;
  const displaySlot=(slot:string)=>pretty(slot).replace(/(finger|trinket)(\d)/i,'$1 $2');
  const renderItem=(entry:any,title:string)=> <ItemHover item={entry} profile={profile} catalog={catalog} nerd={nerd}
    compareWith={entry===preview?equipped:undefined}>
    <ItemIcon id={entry.id} quality={entry.quality}/>
    <span><small>{title} · {(entry===preview?copyLevel:entry.ilvl)||'Level pending'} {entry===preview&&!!diff&&<b className="level-gap" data-gain={diff>0}>({diff>0?'+':''}{diff})</b>}</small>
      <strong className={`quality-text-${entry.quality??4}`}>{entry.name}</strong>
      {entry.line?.includes('crafted_stats=')&&<small>{itemTooltipModel(entry,catalog,entry.nativeStats,ptr,engineCommit).craftedStats}</small>}
      <small>{entry.enchant?(catalog?.enchantNames?.[entry.enchant]||'Enchant '+entry.enchant):'No enchant'}</small>
      <span className="gear-sockets">{String(entry.gems||'').split('/').filter(id=>+id>0).map((id,i)=><ItemIcon key={i} id={+id} quality={3}/>)}</span>
    </span>
  </ItemHover>;
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section ref={dialogRef as any} tabIndex={-1} className="item-editor" role="dialog" aria-modal="true" aria-label="Modify item"><div className="item-editor-heading"><ItemIcon id={Number(itemId)} quality={item.quality}/><div><h2>Modify item</h2><p>{item.name}</p></div><button className="icon-button" aria-label="Close item editor" onClick={onClose}><X size={20}/></button></div>
    <div className="copy-comparison" aria-label="Item comparison">
      {renderItem(item,'Original')}
      <div aria-live="polite">{preview?renderItem(preview,'Copy'):<span className={issue?'copy-error':''}>{issue||'Checking copy…'}</span>}</div>
    </div>
    <p className="copy-destination">Add to <strong>{displaySlot(targetSlot)}</strong>{converting?' · 1 Catalyst charge':''}
      {swap&&<> · Include {swap.name} in {displaySlot(item.slot)} for the swap</>}
      {!converting&&!recipePreview&&diff!==0&&' · Manual level change, no crest cost'}
    </p>
    {recipe&&String(original.id)===tierChoice&&<div className="editor-section recraft-panel">
      <label className="checkbox-label"><input type="checkbox" checked={!!recipePreview} onChange={e=>{
        setCostOverride(null);
        if(!e.target.checked&&item.recraft){
          setLevel(String(original.ilvl||''));
          setBonus(original.bonusIds||'');
        }
        setRecraft(e.target.checked?{tier:recipe.tier,quality:recipe.quality,effect:recipe.active}:null);
      }}/> Recraft this item</label>
      {recipePreview&&<>
        <div className="form-grid two">
          <label className="field"><span>Recraft tier</span><select value={recraft.tier} onChange={e=>changeRecipe({tier:e.target.value})}>
           {recipe.tiers.map((t:any)=><option key={t.id} value={t.id}>{t.name}</option>)}
          </select></label>
          <label className="field"><span>Recraft quality</span><select value={recraft.quality} onChange={e=>changeRecipe({quality:+e.target.value})}>
           {catalog.recipePresets.ranks.map((r:any)=><option key={r.quality} value={r.quality}>{r.quality}</option>)}
          </select></label>
        </div>
        {recipe.effects.length>0&&<label className="field"><span>Recraft embellishment</span><select value={recraft.effect} onChange={e=>changeRecipe({effect:e.target.value})}>
          <option value="">None</option>{recipe.effects.map((e:any)=><option key={e.key} value={e.key}>{e.label}</option>)}
        </select></label>}
        <div className="recraft-summary" aria-live="polite">
          <b>{recipe.origin} → Item level {recipePreview.level}</b>
          {materials.length===0&&<span>No additional tracked materials</span>}
          {materials.map(({id,item,name})=>{
            const icon=catalog.upgradeCurrencies?.[id]?.icon;
            return <span key={id}>{item?<ItemIcon id={id}/>:icon?<ArtIcon icon={icon} label={name}/>:null}{amounts[id]} {name}</span>;
          })}
        </div>
        <small className="muted">Assumes existing Tidal Sparks and unchanged crests carry over. Check your order. Material limits apply when enabled in Crafting materials and budgets.</small>
        <label className="checkbox-label"><input type="checkbox" checked={!!costOverride} onChange={e=>setCostOverride(e.target.checked?{...recipePreview.costs}:null)}/> Override recraft costs</label>
        {costOverride&&<div className="form-grid two">{CRAFTING_MATERIALS.map(m=><label className="field" key={m.id}><span>{m.name}</span>
          <input type="number" min="0" max="100000" step="1" value={costOverride[m.id]} onChange={e=>setCostOverride({...costOverride,[m.id]:e.target.value===''?'':Number(e.target.value)})}/>
        </label>)}</div>}
      </>}
    </div>}
    <div className="form-grid two"><label className="field"><span>Item level</span><input aria-label="Modified item level" placeholder={String(item.ilvl||'Auto')} type="number" min={1} max={2000} value={recipePreview?.level??(converting?conversion.level:level)} disabled={converting||!!recipePreview} onChange={e=>setLevel(e.target.value)}/></label><label className="field"><span>Tier conversion / set piece</span><select aria-label="Tier item" disabled={!!recipePreview} value={tierChoice} onChange={e=>{setTierChoice(e.target.value);if(e.target.value!=='catalyst'){setBonus(e.target.value===String(item.id)?item.bonusIds||'':'');setCrafted('');}}}>
      {!item.catalyst&&<option value={item.id}>Keep {item.setId?'current set piece':'original item'}</option>}
      {conversion&&<option value="catalyst">Catalyst — {catalog?.tier?.find((piece:any)=>piece.id===conversion.target)?.name||'current tier piece'}</option>}
      {!item.catalyst&&tiers.filter((piece:any)=>piece.id!==item.id).map((piece:any)=><option key={piece.id} value={piece.id}>Hypothetical swap — {piece.name}</option>)}
    </select><small>{converting?'Uses one Catalyst charge. Keeps the source item level, stats, and supported effects.':'SimulationCraft calculates set bonuses for the selected tier piece.'}</small></label></div>
    {(item.stats?.includes(24)&&item.stats?.includes(25))&&<div className="form-grid two">{[0,1].map(index=><label className="field" key={index}><span>{index?'Second crafted stat':'First crafted stat'}</span><select aria-label={`Modified crafted stat ${index+1}`} value={crafted.split('/')[index]||['32','36'][index]} onChange={e=>{const pair=crafted?crafted.split('/'):['32','36'];pair[index]=e.target.value;setCrafted(pair.join('/'));}}>{Object.entries({32:'Critical Strike',36:'Haste',49:'Mastery',40:'Versatility'}).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>)}</div>}
    <label className="field"><span>Permanent enchant</span><select aria-label="Permanent enchant" value={enchant} onChange={e=>setEnchant(e.target.value)}><option value="">No enchant</option>{enchant&&!enchants.some((e:any)=>String(e.id)===String(enchant))&&<option value={enchant}>Imported enchant {enchant}</option>}{enchants.map((e:any)=>{
      const conflict=enchantConflict(e.id),profession=enchantProfessionRequirement(catalog,e.id,ptr,engineCommit);
      return <option key={e.id} value={e.id} disabled={!!conflict&&String(e.id)!==String(enchant)}>{pretty(e.token)}{e.rank?` · Rank ${e.rank}`:''}{profession?` · Requires ${profession}`:''}{conflict?` · ${conflict}`:''}{nerd?` (${e.id})`:''}</option>;
    })}</select></label>
    <div className="editor-section"><h3><Gem size={16}/> Gems & sockets</h3><p className="muted small">Imported gems and known native sockets are preserved. Added sockets are hypothetical alternatives; confirm the item can receive them in game.</p>{Array.from({length:socketCount},(_,i)=><GemPicker key={i} index={i} catalog={catalog} all={all} value={gems[i]||'0'} onChange={(value:string)=>setGems(g=>Array.from({length:Math.max(g.length,i+1)},(_,n)=>n===i?value:g[n]||'0'))}/>) }<div className="button-group"><button className="button secondary small-button" disabled={socketCount>=3} onClick={()=>setGems(g=>[...Array.from({length:socketCount},(_,i)=>g[i]||'0'),'0'])}><Plus size={13}/> Add hypothetical socket</button>{socketCount>0&&<button className="button secondary small-button" onClick={()=>setGems(g=>g.slice(0,-1))}>Remove last gem</button>}</div></div>
    {!converting&&!recipePreview&&<details className="advanced-options"><summary>Bonus IDs & crafted stats</summary><label className="field"><span>Bonus IDs (slash separated)</span><input aria-label="Modified bonus IDs" value={bonus} onChange={e=>setBonus(e.target.value)}/></label><label className="field"><span>Crafted stat IDs</span><input aria-label="Modified crafted stats" value={crafted} onChange={e=>setCrafted(e.target.value)}/></label></details>}
    <label className="checkbox-label"><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/> Include older supported gems and enchants</label>
    {error&&<div className="notice error">{error}</div>}<div className="item-editor-actions"><button className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy||!!issue} onClick={async()=>{setBusy(true);setError('');try{await onSave(variant);onClose();}catch(e:any){setError(e.message);}finally{setBusy(false);}}}>{busy?'Validating…':'Add modified alternative'}</button></div>
  </section></div>;
}

type ComparisonChoice = {
  key:string;
  name:string;
  icon?:number;
  remove:()=>void;
};

export function SelectedChoices({label,choices}:{label:string;choices:ComparisonChoice[]}){
  if(!choices.length)return null;
  return <div className="selected-choices" role="group" aria-label={label}>
    {choices.map(choice=><div className="selected-comparison" key={choice.key}>
      {choice.icon ? <ItemHover descriptionOnly item={{id:choice.icon,name:choice.name,slot:'comparison',section:label,line:choice.key}}>
        <ItemIcon id={choice.icon}/>
      </ItemHover> : null}
      <button type="button" onClick={choice.remove}
      aria-label={'Remove '+choice.name} title={'Remove '+choice.name}>

      <span>{choice.name}</span><X size={13}/>
    </button></div>)}
  </div>;
}

export function ConsumablePicker({maxRankOnly=false,catalog,options,onChange,selected={},onSelected,nerd,disabled=false,engineCommit}:any){
  const [all,setAll]=useState(false),[search,setSearch]=useState('');
  const ptr=useContext(ItemModeContext),characterClass=useContext(ArtworkClassContext);
  const labels={food:'Food',flask:'Flask',potion:'Combat potion',augmentation:'Augment rune',temporary_enchant:'Weapon enhancement'};
  const unavailable=(item:any)=>consumableUnavailable(item,ptr,engineCommit,catalog?.engineCommit);
  const unavailableLabel='Unavailable in the '+(ptr?'PTR':'Live')+' engine';
  const counts=Object.entries(labels).map(([key,label])=>({label,count:new Set((selected[key]||[]).map(normalizeConsumableValue)).size})).filter(row=>row.count);
  const combinations=counts.reduce((n,row)=>n*row.count,1);
  const defaults:Record<string,number>={};
  for(const entry of Object.values(catalog?.defaults||{}) as any[])if(entry.food)defaults[entry.food]=(defaults[entry.food]||0)+1;

  return <div className={`panel consumable-panel reference-picker ${onSelected?'comparison-picker':''}`} id={onSelected?'topgear-consumables':'quick-consumables'}>
    <div className="panel-heading"><div><h2>Consumables</h2><p>{onSelected?'Selections reset after each simulation.':'Default uses your import or the SimC recommendation.'}</p></div></div>
    {all&&<p className="small muted">Includes older consumables and unavailable ranks.</p>}
    {onSelected&&!disabled&&counts.length>0&&<p className="choice-summary" role="status">
      {counts.map(r=>r.label+' ('+r.count+')').join(' × ')} · <strong>{combinations.toLocaleString()} consumable {combinations===1?'combination':'combinations'} per gear setup</strong>
    </p>}
    <div className="consumable-toolbar">
      <label className="checkbox-label"><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/> Show all consumables</label>
      <input aria-label="Search consumables" placeholder="Name, token or ID…" value={search} onChange={e=>setSearch(e.target.value)}/>
    </div>
    <fieldset className="consumable-fields" disabled={disabled}>
      {disabled&&<p className="notice">Target Dummy uses no consumables. Saved choices apply again when you choose another fight style.</p>}
      <div className="consumable-grid">{Object.entries(labels).map(([kind,label])=>{
        const value=disabled||options[kind]===false?'disabled':typeof options[kind]==='string'?normalizeConsumableValue(options[kind]):'imported';
        const choices=onSelected?(selected[kind]||[]).map(normalizeConsumableValue):['imported','disabled'].includes(value)?[]:[value];
        const category=[...new Map<string,any>((catalog?.consumables||[]).filter((item:any)=>item.kind===kind&&(!/shots_\d+$/.test(item.token)||!characterClass||characterClass==='hunter')).map((item:any)=>[item.token,item])).values()];
        const current=category.filter(item=>item.expansion===catalog?.maxExpansion&&!unavailable(item)&&item.token!=='disabled'&&!item.token.includes(',if='));
        const curated=new Set((catalog?.season?.consumableOptions?.[kind]||[]).map((item:any)=>item.value));
        if(kind==='potion')for(const token of ['alluring_nostrum_2','liquid_luster_2'])curated.add(token);
        const recommended=current.filter(item=>{
          if(kind==='augmentation'&&item.token!=='void_touched')return false;
          if(['food','flask','potion'].includes(kind)&&!curated.has(item.token))return false;
          return !current.some(other=>other.name===item.name&&other.rank>item.rank);
        });
        const query=search.trim().toLowerCase();
        const pool=all?category:query&&kind==='food'?current:recommended;
        const items=pool.filter(item=>item.token!=='disabled'&&(!maxRankOnly||!item.rank||!category.some(other=>other.name===item.name&&other.expansion===item.expansion&&other.rank>item.rank&&!unavailable(other)))&&
          [item.name,item.token,item.id].some(field=>String(field??'').toLowerCase().includes(query)));
        for(const token of query?[]:choices){
          const item=category.find(entry=>entry.token===token);
          if(item&&token!=='disabled'&&!items.includes(item))items.push(item);
        }
        if(kind==='food')items.sort((a,b)=>(catalog?.foodUsage?.[b.token]||0)-(catalog?.foodUsage?.[a.token]||0)||(defaults[b.token]||0)-(defaults[a.token]||0)||a.name.localeCompare(b.name));
        const baseline = value==='imported' ? 'Imported / SimC default' : value==='disabled' ? 'Disabled' :
          category.find(item=>item.token===value)?.name || pretty(value);
        const shown=items.filter(item=>!unavailable(item)).map(item=>item.token);
        const update=(tokens:string[])=>onSelected
          ? onSelected({...selected,[kind]:tokens})
          : onChange({...options,[kind]:tokens[0]??true});
        const picked=choices.map((token:string)=>{
          const item=category.find(entry=>entry.token===token);
          const name=(item?.name||pretty(token))+(item?.rank?' · Rank '+item.rank:'');
          return {key:token,name,icon:item?.id,remove:()=>update(choices.filter((other:string)=>other!==token))};
        });
        return <section className="consumable-kind choice-card" key={kind} data-kind={kind}>
          {!disabled&&(value!=='imported'||(onSelected&&choices.length>0))&&<div className="choice-summary">{value!=='imported'&&(onSelected?'Baseline · ':'')+baseline} {onSelected&&choices.length>0&&<b>{choices.length} selected</b>}</div>}
          <div className="choice-heading"><h3>{label}</h3><div>
            {!onSelected?<><button type="button" aria-pressed={value==='imported'} onClick={()=>update([])}>Default</button>
              <button type="button" aria-pressed={value==='disabled'} onClick={()=>onChange({...options,[kind]:false})}>None</button></>:
              query?<><button type="button" disabled={!shown.length} onClick={()=>update([...new Set<string>([...choices,...shown])])}>Add shown</button>
              <button type="button" disabled={!items.some(item=>choices.includes(item.token))} onClick={()=>update(choices.filter((token:string)=>!items.some(item=>item.token===token)))}>Clear shown</button></>:
              <><button type="button" onClick={()=>update(recommended.map(item=>item.token))}>Default</button>
              <button type="button" onClick={()=>update([])}>None</button></>}
          </div></div>
          <SelectedChoices label={'Selected '+label} choices={picked}/>
          {!items.length&&query&&<p className="small muted">No matches</p>}
          <div className="reference-choices">{items.map(item=>{
            const checked=choices.includes(item.token);
            return <label className={checked&&!disabled?'selected':''} key={item.token}>
              <input type={onSelected?'checkbox':'radio'} name={onSelected?undefined:'baseline-'+kind} value={item.token} aria-label={`${onSelected?'Compare':'Use'} ${item.name}${item.rank?' rank '+item.rank:''}`} disabled={unavailable(item)&&(!onSelected||!checked)} checked={!disabled&&checked} onChange={e=>update(!onSelected?[item.token]:e.target.checked?[...choices,item.token]:choices.filter((token:string)=>token!==item.token))}/>
              {item.id&&<ItemHover descriptionOnly item={{...item,slot:kind,section:'Consumable',line:`consumable:${item.id}`}}><ItemIcon id={item.id} quality={item.quality}/></ItemHover>}
              <span>{item.name}{unavailable(item)&&<small>{unavailableLabel}</small>}{item.rank>0&&<small className="quality-rank">Rank {item.rank}</small>}{nerd&&<small>{item.token}</small>}</span>
            </label>;
          })}</div>
          {!choices.length&&<p className="small muted">Uses the global {label.toLowerCase()} setting.</p>}
        </section>;
      })}</div>
    </fieldset>
  </div>;
}
