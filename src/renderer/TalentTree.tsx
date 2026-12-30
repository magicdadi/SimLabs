import React,{useState,useMemo} from 'react';
import {talentGraph} from '../core/talent-graph.mjs';
import SpellIcon from './SpellIcon';

export default function TalentTree({character,extra,ptr}:any){
 const [open,setOpen]=useState(false),[code,choose]=useState(''),[tree,view]=useState(1),[hover,inspect]=useState(0);
 const builds=[{value:character?.talents,name:'Current talents'},...(character?.loadouts||[]),
   ...extra.split(/\r?\n/).map((s:string,i:number)=>({value:s.trim(),name:'Pasted build '+(i+1)})).filter((b:any)=>b.value)];
 const selected=builds.find(b=>b.value===code)||builds[0];
 const graph=useMemo(()=>open&&!ptr?talentGraph(selected.value,character):null,[open,ptr,selected.value,character]);
 const base=useMemo(()=>graph?talentGraph(character?.talents,character):null,[graph,character]);
 const nodes=graph?.nodes.filter(n=>n.tree===tree)||[];
 const byId=new Map<number,any>(nodes.map(n=>[n.node,n]));
 const changed=(n:any)=>{
   if(!base)return false;
   const old=base.nodes.find(o=>o.node===n.node);
   return (old?.rank||0)!==n.rank||!!(n.rank&&old?.id!==n.id);
 };
 const focus=byId.get(hover)||nodes.find(n=>n.rank);
 const rows=Math.max(1,...nodes.map(n=>n.y)),cols=Math.max(1,...nodes.map(n=>n.x));
 return <details className="talent-graph" onToggle={e=>setOpen(e.currentTarget.open)}>
   <summary>View talent tree</summary>
   {open&&<>
    <select aria-label="Preview talent loadout" value={selected.value||''} onChange={e=>{choose(e.target.value);inspect(0)}}>
     {builds.map((b,i)=><option key={i} value={b.value||''}>{b.name}</option>)}
    </select>
    {!graph?<p className="small muted">{ptr?'Tree preview is available for Live builds.':'Use a complete talent code matching your class, specialization and installed game data.'}</p>:<>
     <div className="segmented">{[character.class,character.spec,graph.hero].map((label,i)=>label&&<button type="button" key={i} onClick={()=>{view(i+1);inspect(0)}} aria-pressed={tree===i+1} className={tree===i+1?'active':''}>{label.replaceAll('_',' ')}</button>)}</div>
     <div className="tree-caption">{focus&&<><strong>{focus.name}</strong> · {focus.rank}/{focus.max}{changed(focus)&&' · Changed'}</>}</div>
     <div className="tree-canvas" style={{aspectRatio:cols+'/'+rows,maxWidth:cols*46}}>
      <svg aria-hidden="true" viewBox={'0 0 '+cols+' '+rows}>
        {graph.edges.map(([a,b],i)=>{
         const start=byId.get(a),end=byId.get(b);
         return start&&end?<line key={i} x1={start.x-.5} y1={start.y-.5} x2={end.x-.5} y2={end.y-.5} stroke={start.rank&&end.rank?'#d69d3f':'#444450'} strokeWidth=".06"/>:null;
        })}
      </svg>
      {nodes.map(n=><button type="button" key={n.node} onFocus={()=>inspect(n.node)} onPointerEnter={()=>inspect(n.node)} onClick={()=>inspect(n.node)}
       title={n.name+' · '+n.rank+'/'+n.max} aria-label={n.name+' '+n.rank+' of '+n.max}
       data-picked={n.rank>0} data-changed={!!changed(n)}
       style={{left:(n.x-.5)*100/cols+'%',top:(n.y-.5)*100/rows+'%',width:70/cols+'%'}}>
        <SpellIcon id={n.spell} name={n.name}/>{n.max>1&&<small>{n.rank}</small>}
      </button>)}
     </div>
     <small>Gold · Selected {selected.value!==character.talents&&' / Blue · Changed from current'} · Preview only</small>
    </>}
   </>}
 </details>
}
