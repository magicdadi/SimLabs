import React,{useContext,useState}from'react';
import{Gem,Sparkles,BookOpen,Flame,Plus,X}from'lucide-react';
import{SelectedChoices,ItemIcon,ItemHover,ItemInspectionContext,ItemModeContext}from'./ItemTools';
import{pretty}from'./Results';
import{primaryStat}from'../core/loot-filter.mjs';
import{seasonEnchant,enchantApplies,enchantClassConflict,enchantProfessionRequirement}from'../core/enchant-eligibility.mjs';
import SpellIcon from './SpellIcon';
import {folioSpell} from '../core/folio.mjs';
import {ordinarySocket} from '../core/socket-eligibility.mjs';

function SocketSummary({equipped,replace,required,diamonds}:any){
  let sockets=0, locked=0, fixedDiamond=false;
  for(const item of equipped){
    const gems=String(item.gems||'').split('/').filter(Boolean).map(Number);
    const types=item.sockets||[];
    for(let index=0;index<Math.max(types.length,gems.length);index++){
      const type=types[index]||0;
      if((!type&&index>=gems.length)||!ordinarySocket(item,type))continue;
      sockets++;
      if(!replace&&gems[index]){
        locked++;
        if(diamonds.has(gems[index]))fixedDiamond=true;
      }
    }
  }
  const open=sockets-locked;
  const reserve=Boolean(required)&&!fixedDiamond&&open>0;
  return <div className="socket-summary" role="status">
    <span>Equipped sockets <b>{sockets}</b></span>
    {locked>0&&<span>Kept <b>{locked}</b></span>}
    {fixedDiamond&&<span>Meta already equipped</span>}
    {reserve&&<span>Reserved for meta <b>1</b></span>}
    <span>{reserve||fixedDiamond?'Regular sockets':'Open for comparison'} <b>{open-Number(reserve)}</b></span>
    {!open&&locked>0&&<small>Enable replacement to compare gems in occupied sockets.</small>}
  </div>;
}

export default function EnhancementPicker({scout,gemSummary,strategy,setStrategy,character,catalog,gearItems=[],selection,value,onChange}:any){
  const ptr=useContext(ItemModeContext),{engineCommit}=useContext(ItemInspectionContext);
  const equipped=(character?.items||[]).filter((i:any)=>i.section==='Equipped');
  const [gemSearch,setGemSearch]=useState(''),[enchantSearch,setEnchantSearch]=useState(''),[training,setTraining]=useState<Record<string,number>>({});
  const toggle=(group:string,key:string,id:any,checked:boolean)=>onChange({...value,[group]:{...value[group],[key]:checked?[...(value[group]?.[key]||[]),id]:(value[group]?.[key]||[]).filter((v:any)=>v!==id)}});
  const runeRows=catalog?.season?.omniumFolio?.rows||[];
  const active=new Set((character?.omniumTalents||'').split('/').map((s:string)=>+s.split(':')[0]));
  const[showAll,setShowAll]=useState(false);
  const policy=value.enhancementPolicy||{replaceExisting:false};
  const groups=['main_hand','off_hand','head','shoulder','chest','legs','feet','finger'];
  if(showAll)groups.push('neck','back','wrist','hands','waist');
  const gemPool=(catalog?.gems||[]).filter((g:any)=>g.expansion===catalog.maxExpansion);
  const recommendedGems=new Set([...(catalog?.season?.gemOptions||[]),...(catalog?.season?.diamondOptions?.options||[])].map((g:any)=>g.id));
  const diamondIds=new Set(gemPool.filter((g:any)=>g.name.includes('Eversong Diamond')).map((g:any)=>g.id));
  const gemColors:Record<string,string>={Lapis:'Blue',Garnet:'Orange',Peridot:'Green',Amethyst:'Purple'};
  const gemQuery=gemSearch.trim().toLowerCase();
  const enchantQuery=enchantSearch.trim().toLowerCase();
  const diamondsSelected=(Object.values(value.gemChoices||{}).flat() as number[]).some((id:number)=>catalog?.gems?.find((g:any)=>g.id===id)?.name.includes('Eversong Diamond'));
  const gems=gemPool.filter((g:any)=>(showAll||(recommendedGems.has(g.id)&&(!g.name.includes('Diamond')||/Powerful|Indecipherable/.test(g.name))))&&(!gemQuery||[g.id,g.name,g.statLabel,g.color,diamondIds.has(g.id)?'meta':gemColors[g.color]].join(' ').toLowerCase().includes(gemQuery))).sort((a:any,b:any)=>{const ad=a.name.includes('Diamond'),bd=b.name.includes('Diamond');if(ad||bd)return Number(bd)-Number(ad)||a.name.localeCompare(b.name);const group=(g:any)=>({Crit:0,Haste:1,Mast:2,Vers:3})[g.statLabel?.match(/^\d+ (Crit|Haste|Mast|Vers)/)?.[1]]??4;return group(a)-group(b)||Number((a.statLabel||'').includes('&'))-Number((b.statLabel||'').includes('&'))||(a.statLabel||a.name).localeCompare(b.statLabel||b.name);});
  const choices=(group:string)=>{
    const slots=group==='finger'?['finger1','finger2']:[group];
    const gear=slots.flatMap(slot=>selection?.[slot]
      ?gearItems.filter((item:any)=>selection[slot].includes(item.key))
      :equipped.filter((item:any)=>item.slot===slot));
    const matches=[...new Map<number,any>((catalog?.enchants||[])
      .filter((enchant:any)=>seasonEnchant(enchant,character?.class)&&!enchantClassConflict(catalog,enchant.id,character?.class,ptr,engineCommit)&&gear.some((item:any)=>enchantApplies(enchant,item)))
      .map((enchant:any)=>[enchant.id,enchant])).values()];

    const curated=catalog?.season?.enchantOptions?.[group==='finger'?'ring':['main_hand','off_hand'].includes(group)?'weapon':group];
    const primary=({3:'agi',4:'str',5:'int'} as any)[primaryStat(`${character?.class}_${character?.spec}`)]||'agi';
    const ids=new Set((curated||[]).filter((e:any)=>!e.stat||e.stat==='all'||e.stat===primary||(e.stat==='attack'&&primary!=='int')).map((e:any)=>e.id));
    return matches.filter((e:any)=>(showAll||(curated?ids.has(e.id)||e.name.startsWith('Rune of '):true))&&(!enchantQuery||[e.id,e.itemId,e.name,e.token].join(' ').toLowerCase().includes(enchantQuery))&& (showAll||!matches.some((v:any)=>v.token.replace(/_\d+$/,'')===e.token.replace(/_\d+$/,'')&&v.rank>e.rank)));
  };
  const gemError=!diamondsSelected&&(policy.alwaysUse||policy.onlyMaxColors)?'Please select a meta gem.':'';
  const setMetaRule=(key:string,checked:boolean)=>onChange({...value,enhancementPolicy:{...policy,[key]:checked}});
  const setGem=(id:number,checked:boolean)=>{const gemChoices={...value.gemChoices,all:checked?[...(value.gemChoices?.all||[]),id]:(value.gemChoices?.all||[]).filter((n:number)=>n!==id)};onChange({...value,gemChoices});};
  const gemChoice=(g:any)=><label className={(value.gemChoices?.all||[]).includes(g.id)?'selected':''} key={g.id}><input type="checkbox" aria-label={`Compare gem ${g.name} ${g.id}`} checked={(value.gemChoices?.all||[]).includes(g.id)} onChange={e=>setGem(g.id,e.target.checked)}/><ItemHover descriptionOnly item={{...g,section:'Gem',slot:'gem',line:`gem:${g.id}`}}><ItemIcon id={g.id} quality={g.quality}/></ItemHover><span>{g.name.includes('Diamond')?g.name:g.statLabel||g.name}<small>{g.rank?`Rank ${g.rank}`:''}{equipped.some((i:any)=>String(i.gems||'').split('/').includes(String(g.id)))?' · Equipped':''}</small></span></label>;
  const enchantChoice=(group:string,e:any)=>{
    const profession=enchantProfessionRequirement(catalog,e.id,ptr,engineCommit);
    const notes=[e.exactScrollRank?`Selected crafting quality: Rank ${e.rank}.`:e.itemId?'Base scroll description; effect amounts can differ by crafting quality.':'',profession&&`Requires ${profession}.`].filter(Boolean).join(' ');
    return <label className={(value.enchantChoices?.[group]||[]).includes(e.id)?'selected':''} key={e.id}>
      <input type="checkbox" aria-label={`Compare enchant ${e.id}`} checked={(value.enchantChoices?.[group]||[]).includes(e.id)} onChange={v=>toggle('enchantChoices',group,e.id,v.target.checked)}/>
      <ItemHover descriptionOnly item={{id:e.itemId,name:e.name||pretty(e.token),section:'Enchant',tooltipNote:notes,slot:group,line:`enchant:${e.id}`}}><ItemIcon id={e.itemId}/></ItemHover>
      <span>{e.name||pretty(e.token)}<small>{e.rank?`Rank ${e.rank}`:''}{equipped.some((i:any)=>String(i.enchant)===String(e.id))?' · Equipped':''}</small>{profession&&<small>Requires {profession}</small>}</span>
    </label>;
  };
  const pickedGems=(value.gemChoices?.all||[]).map((id:number)=>{
    const gem=gemPool.find((entry:any)=>entry.id===id);
    return {key:String(id),icon:id,name:gem?.name||'Gem '+id,remove:()=>setGem(id,false)};
  });
  const pickedEnchants=Object.entries(value.enchantChoices||{}).flatMap(([group,ids])=>
    (ids as number[]).map(id=>{
      const entry=catalog?.enchants?.find((enchant:any)=>enchant.id===id);
      const slot=group==='finger'?'Ring':pretty(group);
      const name=slot+' · '+(entry?.name||pretty(entry?.token)||id)+(entry?.rank?' · Rank '+entry.rank:'');
      return {key:group+id,icon:entry?.itemId,name,remove:()=>toggle('enchantChoices',group,id,false)};
    }));
  const enchantGroups=groups.map(group=>({group,entries:choices(group)})).filter(({entries})=>entries.length);
  const schools=['fire_shot','lobbing_fire_nova','curing_whiff','mending_breath','sleepy_ruby_warmth','under_red_wings'],points=Object.values(training).reduce((n,v)=>n+v,0);
  return <div className="panel enhancement-picker reference-picker"><div className="panel-heading"><div><h2>Enhancements</h2></div></div>
    <div className="enhancement-toolbar"><label className="checkbox-label"><input type="checkbox" checked={showAll} onChange={e=>setShowAll(e.target.checked)}/> Show all enhancements</label><label className="checkbox-label"><input type="checkbox" checked={!!policy.replaceExisting} onChange={e=>onChange({...value,enhancementPolicy:{...policy,replaceExisting:e.target.checked}})}/> Replace Existing Gems/Enchants</label></div><p className="small muted">{policy.replaceExisting?'Selected enhancements replace existing gems and enchants in candidate gear.':'Existing gems and enchants are preserved. Selections fill empty sockets and unenchanted gear.'}</p>
    <section id="enhancement-gems" className="gem-comparison-section"><div className="choice-heading"><h2>Gems</h2><button onClick={()=>{onChange({...value,gemChoices:{all:[]},enhancementPolicy:{...policy,alwaysUse:false,onlyMaxColors:false}});}}>None</button></div><SocketSummary equipped={equipped} replace={policy.replaceExisting} required={policy.alwaysUse&&diamondsSelected} diamonds={diamondIds}/><SelectedChoices label="Selected gems" choices={pickedGems}/><input type="search" aria-label="Search gem comparisons" placeholder="Color, stat or ID…" value={gemSearch} onChange={e=>setGemSearch(e.target.value)}/><p className="small muted">Equivalent gem placements are simulated once. A meta gem uses one socket; colored gems fill the remaining sockets. Unique gem limits are enforced.</p>{policy.replaceExisting&&policy.alwaysUse&&policy.onlyMaxColors&&diamondsSelected&&<div className="gem-speed">
      <label className="checkbox-label"><input type="checkbox" checked={policy.mergeEquivalent!==false} onChange={e=>onChange({...value,enhancementPolicy:{...policy,mergeEquivalent:e.target.checked}})}/> Merge equivalent Flawless gems</label>
      <small>Matches the diamond, every color count and all ratings for supported Live gems.</small>
      {gemSummary?.layouts>0&&<strong>{gemSummary.layouts.toLocaleString()} distinct gem sets{gemSummary.multiplier>1?' × '+gemSummary.multiplier.toLocaleString()+' other combinations':''}</strong>}
    </div>}
    {setStrategy&&pickedGems.length>0&&<div className="gem-speed">
      <label className="checkbox-label"><input type="checkbox" checked={!!strategy?.shortlist&&strategy.screen} onChange={e=>setStrategy(e.target.checked?{screen:true,shortlist:true,screenIterations:200,finalists:100}:{...strategy,screen:false,shortlist:false})}/> Fast shortlist</label>
      {strategy?.shortlist&&<label className="checkbox-label"><input type="checkbox" checked={!!strategy.progressive} onChange={e=>setStrategy({...strategy,progressive:e.target.checked})}/> Progressive shortlist</label>}
      <small>{strategy?.shortlist&&strategy.progressive&&scout?<>Start at {scout.iterations} fights each. Retest the top {scout.advance.toLocaleString()} at {strategy.screenIterations} fights each.</>:<>{strategy?.shortlist&&strategy.progressive?'Preliminary pass inactive. ':''}Screen all Top Gear setups at {strategy?.shortlist?strategy.screenIterations:200} fights each.</>} Refine up to {strategy?.shortlist?strategy.finalists:100} at final precision. Can miss close upgrades. Adjust in Simulation strategy.</small>
    </div>}
    {gemQuery&&!gems.length&&<p className="small muted">No matching gems</p>}<div className="gem-color-layout">{Object.entries(gemColors).map(([family,color])=><section className={`gem-color-group gem-color-${color.toLowerCase()}`} data-gem-color={color.toLowerCase()} key={family}><h3>{color}</h3><div className="reference-choices gem-reference-list">{gems.filter((g:any)=>g.color===family).map(gemChoice)}</div></section>)}<section className="gem-color-group meta-gem-group" data-gem-color="meta"><h3>Meta Gems</h3><div className="reference-choices gem-reference-list">{gems.filter((g:any)=>g.name.includes('Eversong Diamond')).map(gemChoice)}</div><div className="diamond-rules"><label><input type="checkbox" aria-label="Always use selected diamond" checked={!!policy.alwaysUse} onChange={e=>setMetaRule('alwaysUse',e.target.checked)}/> Always Use</label><label><input type="checkbox" aria-label="Only max gem colors" checked={!!policy.onlyMaxColors} onChange={e=>setMetaRule('onlyMaxColors',e.target.checked)}/> Only Max Colors</label></div>{gemError&&<p className="meta-rule-error" role="alert">{gemError}</p>}</section></div>{gems.some((g:any)=>!g.color&&!g.name.includes('Eversong Diamond'))&&<section className="other-gem-group"><h3>Other Gems</h3><div className="reference-choices">{gems.filter((g:any)=>!g.color&&!g.name.includes('Eversong Diamond')).map(gemChoice)}</div></section>}</section>
    <div id="enhancement-enchants">
      <div className="choice-heading"><h2>Enchants</h2>
        {pickedEnchants.length>0&&<button onClick={()=>onChange({...value,enchantChoices:{}})}>Clear all enchants</button>}
      </div>
      <SelectedChoices label="Selected enchants" choices={pickedEnchants}/>
      <input type="search" aria-label="Search enchant comparisons" placeholder="Enchant, scroll or ID…" value={enchantSearch} onChange={e=>setEnchantSearch(e.target.value)}/>
      {enchantQuery&&!enchantGroups.length&&<p className="small muted">No matching enchants for the selected gear</p>}
      <div className="enhancement-card-grid">
        {enchantGroups.map(({group,entries})=>{
          const selected=value.enchantChoices?.[group]||[];
          const shown=entries.map(entry=>entry.id);
          const update=(ids:number[])=>onChange({...value,enchantChoices:{...value.enchantChoices,[group]:ids}});
          return <section className="choice-card" key={group}>
            <div className="choice-heading">
              <h3>{group==='finger'?'Ring':pretty(group)}</h3>
              <div>
                {enchantQuery||showAll ? <>
                  <button onClick={()=>update([...new Set<number>([...selected,...shown])])}>Add shown</button>
                  <button onClick={()=>update(selected.filter((id:number)=>!shown.includes(id)))}>Clear shown</button>
                </> : <>
                  <button onClick={()=>update(shown)}>Default</button>
                  <button onClick={()=>update([])}>None</button>
                </>}
              </div>
            </div>
            <div className="reference-choices">{entries.map(entry=>enchantChoice(group,entry))}</div>
          </section>;
        })}
      </div>
    </div>
    <details id="enhancement-folio" open><summary><BookOpen size={17}/> Omnium Folio <span>Compare rune choices independently of class talents</span></summary>{!character?.omniumTalents&&<p className="small muted">No Folio found in this export. Selections are hypothetical; export your character after unlocking it.</p>}<div className="folio-rows">{runeRows.map((row:any)=><div key={row.row}><strong>Row {row.row}</strong>{row.choices.map((r:any)=><label key={r.entry}><input type="checkbox" checked={(value.folioChoices?.[row.row]||[]).includes(r.entry)} onChange={e=>toggle('folioChoices',String(row.row),r.entry,e.target.checked)}/><SpellIcon id={folioSpell(r.entry)} name={r.label}/>{r.label}{active.has(r.entry)&&<small>Current</small>}{r.dps===false&&<small>Utility</small>}</label>)}</div>)}</div></details>
    <details id="enhancement-trinkets"><summary><Flame size={17}/> Ruby Whelp training <span>Up to six training points per configuration</span></summary><p className="muted small">Affects candidates wearing Ruby Whelp Shell. Imported training is the baseline.</p><div className="training-grid">{schools.map(s=><label className="field" key={s}><span>{pretty(s)}</span><input aria-label={`${pretty(s)} training points`} type="number" min={0} max={6} value={training[s]||0} onChange={e=>setTraining(t=>({...t,[s]:Math.max(0,Math.min(6,Number(e.target.value)||0))}))}/></label>)}</div><button className="button secondary small-button" disabled={!points||points>6} onClick={()=>{const entry={training:schools.filter(s=>training[s]).map(s=>`${s}:${training[s]}`).join('/')};onChange({...value,whelpChoices:[...(value.whelpChoices||[]).filter((x:any)=>x.training!==entry.training),entry]});}}><Plus size={14}/> Add training comparison ({points}/6)</button><div className="comparison-chips">{(value.whelpChoices||[]).map((w:any)=><button key={w.training} onClick={()=>onChange({...value,whelpChoices:value.whelpChoices.filter((x:any)=>x!==w)})}>{w.training}<X size={12}/></button>)}</div></details>
    <details><summary><Flame size={17}/> Crucible of Erratic Energies <span>Compare protocol configurations</span></summary><p className="muted small">These options affect Crucible when it is equipped in a candidate. Select the configurations you can use in game.</p><div className="checkbox-grid">{Array.from({length:8},(_,mask)=>{const option={violence:!!(mask&1),sustenance:!!(mask&2),predation:!!(mask&4)},name=Object.entries(option).filter(([,v])=>v).map(([k])=>pretty(k)).join(' + ')||'No protocols';const chosen=(value.crucibleChoices||[]).some((c:any)=>JSON.stringify(c)===JSON.stringify(option));return<label key={mask}><input type="checkbox" aria-label={`Compare Crucible ${name}`} checked={chosen} onChange={e=>onChange({...value,crucibleChoices:e.target.checked?[...(value.crucibleChoices||[]),option]:(value.crucibleChoices||[]).filter((c:any)=>JSON.stringify(c)!==JSON.stringify(option))})}/>{name}</label>;})}</div></details>
  </div>;
}
