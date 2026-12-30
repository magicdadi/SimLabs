import React from 'react';
import {hasPrecisionOverride,iterationLimit,PRECISION_PRESETS} from '../core/precision.mjs';

type PrecisionOptions = {iterations:number,targetError:number,extraOptions?:string};

export function precisionSummary(options:PrecisionOptions) {
  if(hasPrecisionOverride(options))return 'Custom SimC precision';
  const {iterations,targetError}=options;
  const cap = iterationLimit(iterations).toLocaleString();
  return targetError > 0 ? `${targetError}% target · up to ${cap} fights per setup` : `${cap} fights per setup`;
}

export function PrecisionPresets({options,onPreset}:{
  options:PrecisionOptions,
  onPreset:(preset:typeof PRECISION_PRESETS[number])=>void
}) {
  const active = !hasPrecisionOverride(options) && PRECISION_PRESETS.find(preset =>
    options.iterations === preset.iterations && options.targetError === preset.targetError
  );
  return <div className="precision-presets">
    <div className="segmented" role="group" aria-label="Precision preset">
      {PRECISION_PRESETS.map(preset => <button type="button" key={preset.id}
        className={active===preset?'active':''} aria-pressed={active===preset}
        title={precisionSummary(preset)} onClick={()=>onPreset(preset)}>{preset.label}</button>)}
    </div>
    <small>{active?'':'Custom · '}{precisionSummary(options)}</small>
  </div>;
}
