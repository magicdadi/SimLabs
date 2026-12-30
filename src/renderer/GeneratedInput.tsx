import React,{useEffect,useState}from'react';
export default function GeneratedInput({profile,options}:any){const[open,setOpen]=useState(false),[input,setInput]=useState(''),[error,setError]=useState('');
 useEffect(()=>{if(!open)return;let live=true;setInput('');setError('');const timer=setTimeout(()=>window.simlabs.invoke('previewInput',{profile,options}).then(text=>{if(live)setInput(text);}).catch(e=>{if(live)setError(e.message);}),60);return()=>{live=false;clearTimeout(timer);};},[open,profile,options]);
 return <details className="panel generated-input" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Show SimC input</summary>{open&&<>{error?<p role="alert" className="notice error">{error}</p>:<><p className="small muted">Generated setup for this Quick Sim. Your original import is preserved.</p><textarea className="raw-output" aria-label="Generated SimulationCraft input" readOnly value={input} placeholder="Preparing input…"/></>}</>}</details>;
}
