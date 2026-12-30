import React from 'react';

export default function SpecializedBuffs({options,encounter,onChange}:any){
  const lustDisabled=encounter.dummy||options.buffs?.bloodlust===false;
  return <div className="specialized-buffs">
    <div className="form-grid two">
      <label className="field">
        <span>Bloodlust timing (seconds)</span>
        <input type="number" min={0} max={7200} step="any" disabled={lustDisabled}
          value={options.bloodlustTime??''} placeholder="Imported / on pull"
          onChange={e=>onChange('bloodlustTime',e.target.value===''?undefined:Number(e.target.value))}/>
        <small>Blank keeps imported timing. 0 starts on pull.</small>
      </label>
      <label className="field">
        <span>External Power Infusion times</span>
        <input type="text" disabled={encounter.dummy} value={options.powerInfusionTimes??''}
          placeholder="0/120/240" onChange={e=>onChange('powerInfusionTimes',e.target.value)}/>
        <small>Enter seconds after pull separated by slashes. Clearing this field removes imported external casts.</small>
      </label>
    </div>
    <p className="small muted">Vantus Rune is unavailable as a verified preset for this engine build.</p>
  </div>;
}
