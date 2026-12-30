import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indexItemEffects,referenceItemEffects} from '../src/main/item-effect-references.mjs';

test('Offline effect references match the primary spell and trigger across items',()=>{
 const source=JSON.parse(readFileSync(new URL('../resources/data/tooltips.json',import.meta.url),'utf8'));
 const marker=(label,id)=>`<!--useText:0:1--><span id="useText1">${label}: <!--useEffect:0:1--><a href="/spell=${id}/primary">Primary <a href="/spell=2/secondary">secondary</a></a></span><!--useText:1-->`;
 const index=indexItemEffects({...source,2:{level:320,html:marker('Use',1)},3:{level:331,html:marker('Use',1)}});
 const references=referenceItemEffects(index,[{id:1,label:'Use'},{id:1,label:'Equip'},{id:2,label:'Use'},{id:1310208,label:'Equip'}],334);
 assert.deepEqual(Object.keys(references),['1:Use','1310208:Equip']);
 assert.equal(references['1:Use'].itemId,3);
 assert.equal(references['1310208:Equip'].level,334);
 assert.notEqual(references['1310208:Equip'].itemId,271456);
 assert.match(references['1310208:Equip'].html,/erupt with void energy/);
});
