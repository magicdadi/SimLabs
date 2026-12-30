import {PreviewWorker} from '../src/main/preview.mjs';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// Match the exhaustive 5,824-row fixture in tests/gem-combinations.test.mjs.
const profile=readFileSync('resources/examples/warrior.simc','utf8')
  .replace(/,gem_id=[^,\r\n]+/g,'').replace(/,bonus_id=[^,\r\n]+/g,',ilevel=334')
  .replace(/^neck=(.*)$/m,'neck=$1,gem_id=0/0')
  .replace(/^(finger1|finger2|head|waist|wrists)=(.*)$/gm,'$1=$2,gem_id=0');
const request={
  type:'topgear',profile,selectionSemantics:'reference',
  engineCommit:JSON.parse(readFileSync('resources/engine/manifest.json')).commit,
  gemChoices:{all:[240916,240914,240918,240906,240908,240910,240890,240892,240894,240898,240900,240902,240983,240967]},
  enhancementPolicy:{replaceExisting:true,alwaysUse:true,onlyMaxColors:true},
  enchantChoices:{finger:[7965,7967]}
};
const worker=new PreviewWorker(resolve('resources'));
const timings={cold:[],changed:[],cached:[]};
try{
  for(let i=0;i<21;i++){
    for(const repeat of [false,true]){
      const input={...request,profile:profile+'\n# Sample '+i,options:{iterations:repeat?100000:1000}};
      const start=performance.now();
      const preview=await worker.preview(input,resolve('resources/data/loot.json'));
      timings[repeat?'cached':i?'changed':'cold'].push(performance.now()-start);
      assert.equal(preview.count,5824);
    }
  }
  for(const [phase,ms] of Object.entries(timings)){
    ms.sort((a,b)=>a-b);
    const percentile=p=>ms[Math.ceil(ms.length*p)-1].toFixed(3);
    console.log(phase,ms.length,'median ms',percentile(.5),'p95 ms',percentile(.95));
  }
}finally{await worker.close()}
