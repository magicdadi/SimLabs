import React,{useEffect,useMemo,useState}from'react';
import{applicableDropSlots}from'../core/loot-filter.mjs';
import{SECONDARIES}from'../core/crafting.mjs';
import{dropSelectionKey,raidEncounterScope,selectDrops}from'../core/drop-selection.mjs';
import{ItemIcon,ItemHover,ArtIcon}from'./ItemTools';
import{pretty}from'./Results';
const raidDifficulties=[['LFR','Raid Finder','Veteran'],['Normal','Normal','Champion'],['Heroic','Heroic','Hero'],['Mythic','Mythic','Myth']];
const raidOrder=['The Venomous Abyss','The Tidebound Grotto',"The Unbinding of Kith'ix"];
const raidArt:Record<string,string>={
 'The Venomous Abyss':'abyss','The Tidebound Grotto':'grotto',"The Unbinding of Kith'ix":'kithix',
 'The Dreamrift':'dreamrift','The Voidspire':'voidspire',"March on Quel'Danas":'march',Sporefall:'sporefall'
};
const raidImages=new Map<string,Promise<string>>();
function RaidImage({name}:{name:string}){
 const [src,setSrc]=useState<string>();
 useEffect(()=>{
  let active=true;
  if(!raidImages.has(name))raidImages.set(name,window.simlabs.invoke('raidImage',{name}));
  raidImages.get(name)!.then(value=>{if(active)setSrc(value||undefined)}).catch(()=>raidImages.delete(name));
  return ()=>{active=false};
 },[name]);
 return <img data-art={name} src={src} alt="" draggable={false}/>;
}
function SourceArtwork({category,label,art}:{category:string,label:string,art:string}){
 const screen=(name:string)=><RaidImage key={name} name={raidArt[name]}/>;
 if(category==='bonus')return <span aria-hidden="true" className="roll-dice"><RaidImage name="dice"/></span>;
 if(category==='raids')return <span aria-hidden="true" className="raid-landscape season-montage">{raidOrder.map(screen)}</span>;
 if(category==='raid')return raidArt[label]?<span aria-hidden="true" className="raid-landscape">{screen(label)}</span>:null;
 return <span className="drop-tile-art" aria-hidden="true"><ArtIcon icon={art}/></span>;
}
const order=['main_hand','off_hand','head','neck','shoulder','back','chest','wrist','hands','waist','legs','feet','finger1','trinket1'];
export default function DroptimizerPicker({loot,character,catalog,config,onChange,onSource,loadout,onLoadout,profile,ptr}:any){
 const[search,setSearch]=useState('');
 const[selectionFilter,setSelectionFilter]=useState('all');
 const groupBy=config?.groupBy||'slot';
 const[workshopResult,setWorkshopResult]=useState<any>(null);
 const season=catalog?.season||{},sources=loot?.sources||[],raids=sources.filter((s:any)=>s.kind==='raid'&&(config?.previous||s.current)).sort((a:any,b:any)=>(raidOrder.includes(a.name)?raidOrder.indexOf(a.name):99)-(raidOrder.includes(b.name)?raidOrder.indexOf(b.name):99)||a.name.localeCompare(b.name)),dungeons=sources.filter((s:any)=>s.kind==='dungeon'&&(season.droptimizer?.mythicPlusDungeons||[]).includes(s.name));
 const change=(next:any)=>onChange({difficulty:'Mythic',reward:'drop',keystone:10,instance:'all',...config,...(next.reward!==undefined||next.category!==undefined?{itemLevel:''}:{}),...(next.category!==undefined||next.instance!==undefined||(next.reward!==undefined&&next.reward!==config?.reward)?{boss:''}:{}),...next});
 const active=(category:string,instance?:string)=>config?.category===category&&(!instance||config.instance===instance);
 const dungeonDifficulty=config?.dungeonDifficulty||'Normal';
 const standardDungeons=sources.filter((source:any)=>source[dungeonDifficulty.toLowerCase()]);
 const isTidebound=config?.instance==='The Tidebound Grotto';
 const difficultyLabel=(difficulty:string,label:string)=>difficulty==='LFR'&&isTidebound?'World':label;
 const delveChannel=config?.delveChannel??(config?.delveTrack==='Champion'?'coffer':'trove');
 const delveRewards=season.droptimizer?.delveRewards;
 const heroicVault=season.droptimizer?.standardDungeonRewards?.Heroic?.vault;
 const showHeroicRewards=dungeonDifficulty==='Heroic'&&heroicVault;
 const showEncounter=raidEncounterScope(config,sources);
 const category=config?.category;
 const pvpCrafting=category==='pvp-0';
 const profession=category==='epic'||category==='rare'||pvpCrafting;
 const pvpSource=/^pvp-[0-3]$/.test(category||'');
 const workshop=profession||category==='catalyst';
 const recipeTiers=pvpCrafting?catalog?.recipePresets?.pvpTiers:category==='rare'?catalog?.recipePresets?.rareTiers:catalog?.recipePresets?.tiers;
 const recipeTier=recipeTiers?.some((tier:any)=>tier.id===config?.recipeTier)?config.recipeTier:pvpCrafting?'gladiator':category==='rare'?'veteran':'myth';
 const craftQuality=config?.craftQuality??5,craftStats=config?.craftStats??'32/36';
 const workshopConfig=useMemo(()=>({category,recipeTier,craftQuality,craftStats,includeOffSpec:config?.includeOffSpec}),[category,recipeTier,craftQuality,craftStats,config?.includeOffSpec]);
 const workshopRequest=useMemo(()=>workshop&&character?{profile,ptr,dropConfig:workshopConfig}:null,[workshop,!!character,profile,ptr,workshopConfig,catalog?.engineCommit]);
 useEffect(()=>{
  if(!workshopRequest)return;
  let active=true;
  window.simlabs.invoke('workshopDropCandidates',workshopRequest).then(
   rows=>{if(active)setWorkshopResult({request:workshopRequest,rows});},
   error=>{if(active)setWorkshopResult({request:workshopRequest,error:error.message});}
  );
  return()=>{active=false;};
 },[workshopRequest]);
 const currentWorkshop=workshopResult?.request===workshopRequest?workshopResult:null;
 const available=useMemo(()=>{if(workshop)return currentWorkshop?.rows??[];if(!category||!loot)return[];try{return selectDrops({...config,boss:'',excludedIds:[]},loot,season);}catch{return[];}},[loot,config,catalog,workshop,currentWorkshop]);
 const encounters=showEncounter?[...new Set<string>(available.map((item:any)=>item.boss).filter(Boolean))]:[];
 const candidates=useMemo(()=>available.filter((item:any)=>(!showEncounter||!config.boss||item.boss===config.boss)&&applicableDropSlots(item,character,config).length),[available,showEncounter,config,character]);
 const excluded=new Set<string>((config?.excludedIds||[]).map(String)),groups=new Map<string,any[]>();
 const needle=search.trim().toLowerCase();
 const selected=(item:any)=>!excluded.has(dropSelectionKey(item));
 const visible=candidates.filter((item:any)=>{
  if(selectionFilter==='included'&&!selected(item)||selectionFilter==='excluded'&&selected(item))return false;
  return !needle||[item.id,item.name,item.boss,item.rewardSource,item.source,item.tierToken?.name]
    .filter(Boolean).join(' ').toLowerCase().includes(needle);
 });
 const setIncluded=(items:any[],include:boolean)=>{
  const next=new Set(excluded);
  for(const item of items){
   const key=dropSelectionKey(item);
   if(include)next.delete(key);else next.add(key);
  }
  change({excludedIds:[...next]});
 };
 const includedItems=candidates.filter(selected);
 const itemLevels=includedItems.map((item:any)=>Number(item.ilvl)).filter(Number.isFinite);
 const levelRange=itemLevels.length ? [...new Set([Math.min(...itemLevels),Math.max(...itemLevels)])].join('–') : '';
 const filtered=!!needle||selectionFilter!=='all';
 for(const i of visible){
  const key=groupBy==='boss'?[i.source,i.boss||i.rewardSource].filter(Boolean).join(' / '):i.slot.startsWith('finger')?'finger1':i.slot.startsWith('trinket')?'trinket1':i.slot;
  const group=groups.get(key);
  if(group)group.push(i);else groups.set(key,[i]);
 }
 const grouped=[...groups].sort(([a],[b])=>groupBy==='slot'?order.indexOf(a)-order.indexOf(b):a.localeCompare(b));
 const levels=[...new Set<number>(candidates.flatMap((i:any)=>[...(season.tracks?.[i.upgradeTrack]||[]),i.upgradeCap].filter((level:number)=>level>=i.rewardLevel&&level<=i.upgradeCap)))].sort((a,b)=>b-a);
 const hoverItem=(item:any)=>{const read=(line:string,key:string)=>line?.match(new RegExp(`(?:^|,)${key}=([^,\r\n]*)`))?.[1];let line=item.line;const destination=character?.equipped?.[item.slot]||'';for(const key of ['gem_id','enchant_id'])if(!read(line,key)&&read(destination,key))line+=`,${key}=${read(destination,key)}`;return{...item,line,gems:read(line,'gem_id'),enchant:read(line,'enchant_id'),bonusIds:read(line,'bonus_id'),section:'Droptimizer'};};
 const tile=(label:string,category:string,art:string,instance?:string,available=true)=><button key={label} className={`drop-source-tile ${active(category,instance)?'selected':''}`} aria-label={label} aria-pressed={active(category,instance)} disabled={!available} title={available?label:'Not available in the installed offline snapshot'} onClick={()=>{setSearch('');setSelectionFilter('all');onSource({category,instance:instance||'all',reward:'drop',difficulty:'Mythic',keystone:10,...(['rare','epic','pvp-0'].includes(category)?{recipeTier:category==='pvp-0'?'gladiator':category==='rare'?'veteran':'myth'}:{})});}}><SourceArtwork category={category} label={label} art={art}/><strong>{label}</strong>{!available&&<small>Unavailable</small>}</button>;
 return <div className="droptimizer-flow reference-droptimizer"><section className="panel drop-reference-sources"><div className="drop-source-tile-grid">
 {tile('Bonus Rolls','bonus','')}{tile('Season 2 Raids','raids','')}{raids.map((s:any)=>tile(s.name,'raid','',s.name))}{tile('Mythic+ Dungeons','mythic','achievement_dungeon_nexus80',undefined,dungeons.length>0)}
 {tile('Normal Dungeons','normal','achievement_dungeon_nexus70_10man',undefined,sources.some((source:any)=>source.normal||source.heroic))}{tile('Delves Season 2','delves','achievement_dungeon_ulduar77',undefined,sources.some((s:any)=>s.kind==='delves'))}{tile('Prey Season 2','prey','achievement_emeraldnightmare_ursoc',undefined,sources.some((s:any)=>s.kind==='prey'))}{tile('Ritual Sites','ritual','spell_shadow_darkritual',undefined,sources.some((s:any)=>s.kind==='ritual'))}{tile('Catalyst Season 2','catalyst','achievement_boss_triumvirate_shadowguardetherealmelee',undefined,!ptr&&!!catalog?.catalystConversions)}{tile('Epic Profession Items','epic','inv_12_profession_alchemy_alchemists_stone',undefined,!ptr&&!!catalog?.recipePresets)}{tile('Rare Profession Items','rare','achievement_general_stayclassy',undefined,!ptr&&!!catalog?.recipePresets?.rareTiers)}{['Profession Items','Season 2 (Conquest)','Season 2 (Bloody Tokens)','Season 2 (Honor)'].map((name,i)=>tile('PVP '+name,'pvp-'+i,'achievement_rankedpvp_07',undefined,i===0?!ptr&&!!catalog?.recipePresets?.pvpTiers:sources.some((source:any)=>source.kind==='pvp-'+i)))}
 </div><div className="drop-source-notes"><label><input type="checkbox" checked={!!config?.previous} onChange={e=>change({previous:e.target.checked})}/> Show previous tiers</label><span>Dimmed categories are not available in this offline snapshot.</span></div>
 {['raid','raids','bonus'].includes(config?.category)&&<><h3 className="drop-control-heading">Raid Difficulty</h3><div className="drop-reference-buttons">{raidDifficulties.map(([difficulty,label,track])=><button key={difficulty} aria-label={`${difficultyLabel(difficulty,label)} ${track}`} aria-pressed={config.reward==='drop'&&config.difficulty===difficulty} onClick={()=>change({difficulty,reward:'drop'})}><strong>{difficultyLabel(difficulty,label)}</strong><small>{config.category==='bonus'?({LFR:'Champion 292',Normal:'Hero 305',Heroic:'Myth 318',Mythic:'Myth 334 / elevated 344'} as any)[difficulty]:track}</small></button>)}</div>{config.category!=='bonus'&&<><h3 className="drop-control-heading">Great Vault</h3><div className="drop-reference-buttons">{raidDifficulties.map(([difficulty,label],i)=><button key={difficulty} aria-pressed={config.reward==='vault'&&config.difficulty===difficulty} onClick={()=>change({difficulty,reward:'vault'})}><strong>{difficultyLabel(difficulty,difficulty==='LFR'?'LFR':label)} Vault</strong><small>{['Champion 1/6','Hero 1/6','Myth 1/6','Myth 6/6 or elevated 344'][i]}</small></button>)}</div></>}</>}
 {['raid','raids','mythic','bonus'].includes(config?.category)&&<><h3 className="drop-control-heading">Venomforged</h3><div className="drop-reference-buttons">{[['Heroic','Hero','328'],['Mythic','Myth','341']].map(([difficulty,track,level])=><button key={difficulty} aria-pressed={config.reward==='venomforged'&&config.difficulty===difficulty} onClick={()=>change({difficulty,reward:'venomforged'})}><strong>Venomforged ({track})</strong><small>{level}</small></button>)}</div><p className="drop-equipment-policy">Weapons, trinkets and necklaces only. Elevated Myth 344 rewards cannot be Venomforged.</p></>}
 {config?.category==='bonus'&&<label className="field"><span>Bonus-roll loot pool</span><select aria-label="Bonus roll source" value={config.instance} onChange={e=>change({instance:e.target.value})}><option value="all">All current raids and Mythic+ dungeons</option>{[...raids.filter((s:any)=>s.current),...dungeons].map((s:any)=><option key={s.name}>{s.name}</option>)}</select></label>}
 {showEncounter&&encounters.length>1&&<label className="field"><span>Encounter</span><select aria-label="Raid encounter" value={config.boss||''} onChange={e=>change({boss:e.target.value,itemLevel:''})}><option value="">All encounters in this raid</option>{encounters.map(boss=><option key={boss}>{boss}</option>)}</select></label>}
 {profession&&<div className="form-grid three">
  <label className="field"><span>{pvpCrafting?'PvP Heraldry':'Crafting tier'}</span><select value={recipeTier} onChange={e=>change({recipeTier:e.target.value})}>{recipeTiers?.map((tier:any)=><option key={tier.id} value={tier.id}>{tier.name}</option>)}</select></label>
  <label className="field"><span>Crafting quality</span><select value={craftQuality} onChange={e=>change({craftQuality:+e.target.value})}>{catalog.recipePresets.ranks.map((rank:any)=><option key={rank.quality} value={rank.quality}>Quality {rank.quality}</option>)}</select></label>
  <label className="field"><span>Crafted stats</span><select value={craftStats} onChange={e=>change({craftStats:e.target.value})}>{Object.entries(SECONDARIES).flatMap(([a,first],index)=>Object.entries(SECONDARIES).slice(index+1).map(([b,second])=><option key={a+'/'+b} value={a+'/'+b}>{String(first)} / {String(second)}</option>))}</select></label>
 </div>}
 {pvpSource&&<p className="drop-equipment-policy">Simulations use the PvE item level. PvP scaling is shown on each item for reference.</p>}
 {category==='catalyst'&&<p className="drop-equipment-policy">Compare one conversion at a time using eligible items from your export. Each conversion uses one Catalyst charge in game.</p>}
 {workshop&&currentWorkshop?.error&&<p className="notice error" role="alert">{currentWorkshop.error}</p>}
 {config?.category&&<>      {['mythic','bonus'].includes(config.category)&&<div className="form-grid two">{config.category==='mythic'&&<label className="field"><span>Dungeon</span><select aria-label="Mythic dungeon source" value={config.instance} onChange={e=>change({instance:e.target.value})}><option value="all">All Season 2 dungeons</option>{dungeons.map((s:any)=><option key={s.name}>{s.name}</option>)}</select></label>}<label className="field"><span>Keystone level</span><select aria-label="Droptimizer keystone level" value={config.keystone} onChange={e=>change({keystone:+e.target.value})}>{Object.keys(catalog?.season?.droptimizer?.mythicPlus?.endOfDungeon||{}).filter(k=>config.category!=='bonus'||Number(k)>=(season.droptimizer?.mythicPlus?.minimumBonusKeystone??2)).map(k=><option key={k} value={k}>{k==='0'?'Mythic 0':k==='10'?'+10 or higher':`+${k}`}</option>)}</select></label></div>}
      {config.category==='normal'&&<>
        <div className="form-grid two">
          <label className="field"><span>Dungeon difficulty</span><select aria-label="Dungeon difficulty" value={dungeonDifficulty} onChange={e=>change({dungeonDifficulty:e.target.value,instance:'all',reward:'drop'})}><option value="Normal">Normal · 259</option><option value="Heroic">Heroic · 276</option></select></label>
          {config.reward!=='vault'&&<label className="field"><span>Dungeon</span><select aria-label="Normal or Heroic dungeon source" value={config.instance} onChange={e=>change({instance:e.target.value})}><option value="all">All {dungeonDifficulty} dungeons</option>{standardDungeons.map((source:any)=><option key={source.name}>{source.name}</option>)}</select></label>}
        </div>
        {showHeroicRewards&&<div className="drop-reference-buttons">
          <button aria-pressed={config.reward!=='vault'} onClick={()=>change({reward:'drop'})}>Direct drops</button>
          <button aria-pressed={config.reward==='vault'} onClick={()=>change({reward:'vault'})}><strong>Great Vault</strong><small>{heroicVault.level} · {heroicVault.track} {season.tracks[heroicVault.track].indexOf(heroicVault.level)+1}/{season.tracks[heroicVault.track].length}</small></button>
        </div>}
        {config.reward==='vault'&&<p className="drop-equipment-policy">Weekly rewards draw from all season dungeons and include class set pieces.</p>}
      </>}
      {config.category==='mythic'&&<div className="drop-reference-buttons"><button aria-pressed={config.reward==='drop'} onClick={()=>change({reward:'drop'})}>Direct drops</button><button aria-pressed={config.reward==='vault'} onClick={()=>change({reward:'vault'})}>Great Vault</button></div>}
      {config.category==='prey'&&<><div className="drop-reference-buttons"><button aria-pressed={config.reward==='drop'} onClick={()=>change({reward:'drop'})}>Hunt chest</button><button aria-pressed={config.reward==='heroChest'} onClick={()=>change({reward:'heroChest',preyDifficulty:'Nightmare'})}>Hero Chest</button><button aria-pressed={config.reward==='preyBonus'} onClick={()=>change({reward:'preyBonus',preyDifficulty:'Nightmare'})}>Nightmare bonus roll</button><button aria-pressed={config.reward==='venomforged'} onClick={()=>change({reward:'venomforged',difficulty:'Heroic',preyDifficulty:'Nightmare'})}>Venomforged (Hero) 328</button><button aria-pressed={config.reward==='vault'} onClick={()=>change({reward:'vault'})}>World Great Vault</button></div>
       {['drop','vault'].includes(config.reward)&&<label className="field"><span>Prey difficulty</span><select aria-label="Prey difficulty" value={config.preyDifficulty||'Nightmare'} onChange={e=>change({preyDifficulty:e.target.value,itemLevel:''})}>{['Normal','Hard','Nightmare'].map(difficulty=><option key={difficulty}>{difficulty}</option>)}</select></label>}</>}
      {config.category==='ritual'&&<><div className="drop-reference-buttons"><button aria-pressed={config.reward==='drop'} onClick={()=>change({reward:'drop'})}>Field Accolade caches</button><button aria-pressed={config.reward==='vault'} onClick={()=>change({reward:'vault'})}>World Great Vault</button></div>
       {config.reward==='vault'?<label className="field"><span>Ritual Site tier</span><select aria-label="Ritual Site tier" value={config.ritualTier??6} onChange={e=>change({ritualTier:+e.target.value,itemLevel:''})}>{Object.entries(season.droptimizer?.worldVault||{}).filter(([tier])=>Number(tier)<=6).map(([tier,level])=><option key={tier} value={tier}>Tier {tier} · {String(level)}</option>)}</select></label>:<label className="field"><span>Field Accolade cache</span><select aria-label="Field Accolade cache" value={config.ritualCache||'Veteran'} onChange={e=>change({ritualCache:e.target.value,itemLevel:''})}>{Object.entries(season.droptimizer?.ritualCaches||{}).map(([track,level])=><option key={track} value={track}>{track} · {String(level)}</option>)}</select></label>}</>}
      {config.category==='delves'&&<><div className="drop-reference-buttons"><button aria-pressed={config.reward==='drop'} onClick={()=>change({reward:'drop'})}>Delve loot</button><button aria-pressed={config.reward==='vault'} onClick={()=>change({reward:'vault'})}>World Great Vault</button></div>
       {config.reward==='vault'?<label className="field"><span>Delve tier for World Vault</span><select aria-label="Delve tier for World Vault" value={config.worldTier??8} onChange={e=>change({worldTier:+e.target.value,itemLevel:''})}>{Object.entries(season.droptimizer?.worldVault||{}).map(([tier,level])=><option key={tier} value={tier}>Tier {tier} · {String(level)}</option>)}</select></label>:<div className="form-grid two">
        <label className="field"><span>Delve reward</span><select value={delveChannel} onChange={e=>{
          const channel=e.target.value,tier=config.delveTier??8;
          change({delveChannel:channel,delveTier:delveRewards?.[channel]?.[tier]?tier:4,itemLevel:''});
        }}><option value="coffer">Bountiful Coffer</option><option value="trove">Hidden Trove</option></select></label>
        <label className="field"><span>Delve tier</span><select value={config.delveTier??8} onChange={e=>change({delveTier:+e.target.value,itemLevel:''})}>{Object.entries(delveRewards?.[delveChannel]||{}).map(([tier,level])=><option key={tier} value={tier}>Tier {tier} · {String(level)}</option>)}</select></label>
       </div>}</>}
</>} {!config?.category&&<p className="drop-selection-prompt">Choose a source above to see the items available for your character.</p>}</section>
 {config?.category&&<section className="panel drop-items-to-sim"><div className="drop-items-heading"><h2>Items to Sim</h2><span>Loot Spec: <strong>{pretty(character?.spec)}</strong></span><div className="drop-group-toggle"><span>Group By</span><button aria-pressed={groupBy==='slot'} onClick={()=>change({groupBy:'slot'})}>Item Slot</button><button aria-pressed={groupBy==='boss'} onClick={()=>change({groupBy:'boss'})}>Boss</button></div></div>
 <div className="drop-reference-fields">{!workshop&&<label>Upgrade Level<select aria-label="Droptimizer upgrade level" value={config.itemLevel==='max'||levels.includes(Number(config.itemLevel))?config.itemLevel:''} onChange={e=>change({itemLevel:e.target.value})}><option value="">Reward item level</option><option value="max">Maximum upgrade level (per item)</option>{levels.map(level=><option key={level} value={level}>{level===344?'344 (eligible rewards; others capped)':level}</option>)}</select></label>}<label>Talent Loadout<select aria-label="Droptimizer talent loadout" disabled={!character?.loadouts?.length} value={loadout} onChange={e=>onLoadout(e.target.value)}><option value="">Current / imported talents</option>{character?.loadouts?.map((l:any,i:number)=><option key={i} value={l.value}>{l.name}</option>)}</select></label><label><input type="checkbox" checked={config.includeOffSpec===true} onChange={e=>change({includeOffSpec:e.target.checked})}/> Include Off-Spec Items</label><input aria-label="Search items to simulate" placeholder="Search items or bosses..." value={search} onChange={e=>setSearch(e.target.value)}/></div>
 <p className="drop-equipment-policy">Equipped gear stays at imported levels. Drops inherit gems and compatible enchants from the equipped slot. Upgrade Level respects each item’s track: ordinary Myth caps at 334; eligible elevated rewards stay 344. Use Venomforged for eligible 341 upgrades.</p>
 <div className="drop-item-list-toolbar">
  <span className="drop-scope">{config.boss || (config.instance && config.instance!=='all' ? config.instance : pretty(category))}{levelRange&&' · ilvl '+levelRange} · {candidates.length-includedItems.length} excluded</span>
  <span role="status">{includedItems.length} of {candidates.length} items included{filtered&&` · ${visible.length} shown`}</span>
  <label>Show <select aria-label="Show Droptimizer items" value={selectionFilter} onChange={e=>setSelectionFilter(e.target.value)}>
    <option value="all">All items</option><option value="included">Included</option><option value="excluded">Excluded</option>
  </select></label>
  {filtered&&<><button onClick={()=>{setSearch('');setSelectionFilter('all');}}>Clear filters</button>
    <button disabled={!visible.some(item=>!selected(item))} onClick={()=>setIncluded(visible,true)}>Include Shown</button>
    <button disabled={!visible.some(selected)} onClick={()=>setIncluded(visible,false)}>Exclude Shown</button></>}
  <button disabled={!candidates.some((item:any)=>!selected(item))} onClick={()=>setIncluded(candidates,true)}>Include All Items</button>
  <button disabled={!candidates.some(selected)} onClick={()=>setIncluded(candidates,false)}>Exclude All Items</button>
 </div>
 <div className="drop-item-groups">{grouped.map(([key,items])=><div className="drop-item-group" key={key}>
  <h3>{groupBy==='boss'?key:key==='finger1'?'Rings':key==='trinket1'?'Trinkets':pretty(key)}</h3>
  <div className="drop-item-grid">{items.map((item:any)=>{
   const selectionKey=dropSelectionKey(item);
   const included=selected(item);
   return <div key={`${item.id}:${item.line}:${item.source}:${item.boss}`} className={`drop-candidate ${included?'':'excluded'}`} data-drop-id={item.id} data-drop-key={selectionKey}>
    <label className="drop-candidate-choice">
      <input type="checkbox" aria-label={`Include ${item.name} ${item.id}${item.tierToken?.exchangeVendor?` via ${item.tierToken.name}`:''}`} checked={included} onChange={e=>setIncluded([item],e.target.checked)}/>
      <ItemHover item={hoverItem(item)} catalog={catalog} profile={profile}>
        <ItemIcon id={item.id} quality={item.quality}/>
        <span className="drop-item-copy"><strong className={included?'quality-text-'+(item.quality??4):undefined}>{item.name}</strong><small>{item.ilvl||'Native level'}{item.pvpLevel&&` PvE · ${item.pvpLevel} PvP`} <span>{item.boss||item.rewardSource||item.source}{item.tierToken&&` · ${item.tierToken.name}`}</span></small></span>
      </ItemHover>
    </label>
   </div>;
  })}</div>
 </div>)}</div>
 {!grouped.length&&<p className="drop-selection-prompt">{workshopRequest&&!currentWorkshop?"Loading workshop items…":"No applicable items match this source and search in the installed snapshot."}</p>}
 <details className="drop-data-details"><summary>Data details</summary><p>{loot?.notice} Upgrade caps apply to the item’s reward track. Bonus-roll probabilities are not assumed.</p></details></section>}
 </div>;
}
