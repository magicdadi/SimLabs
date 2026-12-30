import React from 'react';
import {CRAFTING_MATERIALS} from '../core/crafting.mjs';
import {ArtIcon,ItemIcon} from './ItemTools';

export default function CraftingBudget({value,onChange,budgets,catalog,costs,setCosts}:any){
  const enabled=!!value.craftPolicy?.enabled;
  const saveBudget=(id:number,amount:number)=>{
    const wholeAmount=Math.max(0,Math.min(100000,Math.trunc(amount)||0));
    onChange({...value,upgradePolicy:{...value.upgradePolicy,budgets:{...budgets,[id]:wholeAmount}}});
  };
  return <details className="search-crafting-options">
    <summary>Crafting materials and budgets</summary>
    <label className="reference-check"><input type="checkbox" checked={enabled}
      onChange={e=>onChange({...value,craftPolicy:{enabled:e.target.checked}})}/> Limit new crafts and recrafts to my materials</label>
    <p className="small muted">Leave all four costs blank to use the selected Spark recipe. To override it, enter all four amounts. Hero and Myth crests are shared with gear upgrades.</p>
    {Object.values(costs).some(n=>n!=='')&&<button type="button" className="text-button" onClick={()=>setCosts({})}>Reset to recipe costs</button>}
    <div className="craft-budget-rows">
      {CRAFTING_MATERIALS.map(({id,name,item})=>{
        const icon=catalog?.upgradeCurrencies?.[id]?.icon;
        return <div className="craft-budget-row" key={id}>
          <span>{item?<ItemIcon id={id}/>:icon?<ArtIcon icon={icon} label={name}/>:null}{name}</span>
          <label className="field"><span>Available</span><input aria-label={`Available ${name}`} type="number" min={0} max={100000}
            value={budgets[id]??0} onChange={e=>saveBudget(id,Number(e.target.value))}/></label>
          <label className="field"><span>Cost for next crafted item</span><input aria-label={`Craft cost ${name}`} type="number" min={0} max={100000}
            value={costs[id]??''} onChange={e=>setCosts((current:any)=>({...current,[id]:e.target.value}))}/></label>
        </div>;
      })}
    </div>
    {enabled&&<p className="small muted">Enter zero for unused materials. Crafts without costs are excluded. Unchanged imported gear carries no new cost. Set recraft costs in Copy and Modify.</p>}
  </details>;
}
