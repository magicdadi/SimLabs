import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const catalog=JSON.parse(readFileSync('resources/data/customization.json'));
const {build,itemIds,tree}=catalog.recipePresets;
const rows=name=>readFileSync('upstream/wago/'+name+'-'+build+'.csv','utf8').trim().split(/\r?\n/).slice(1);
const recipes=new Map(rows('CraftingData').map(r=>r.split(',').map(Number)).filter(r=>itemIds.includes(r[3])&&r[4]===tree).map(r=>[r[0],r[3]]));
const spells=new Map();
for(const r of rows('SpellEffect')){
 if(!r.includes(',288,'))continue;
 const a=r.split(',').map(Number);
 if(a[4]===288&&recipes.has(a[26]))spells.set(a[36],recipes.get(a[26]));
}
const categories=rows('MCRSlotXMCRCategory').map(r=>r.split(',').map(Number));
const effects={arcanoweave:769,sunfire:770,darkmoon_blood:805,darkmoon_hunt:806,darkmoon_rot:807,darkmoon_void:808,devouring:830,spore:832,iris:860,snakeskin:914,adorned_fang:917,ammolite:918,ritual_stone:920};
const rules={};
for(const row of rows('ModifiedCraftingSpellSlot')){
 const [,spell,,slot,,amount]=row.split(',').map(Number);
 const item=spells.get(spell);
 if(!item)continue;
 const rule=rules[item]??={sparks:0,crests:0,effects:[]};
 const ids=categories.filter(r=>r[3]===slot).map(r=>r[1]);
 if(ids.includes(909))rule.sparks=amount;
 if(ids.includes(911))rule.crests=amount;
 for(const [name,id] of Object.entries(effects))if(ids.includes(id)&&!rule.effects.includes(name))rule.effects.push(name);
}
console.log(Object.keys(rules).length,itemIds.length,rules[237834],Object.values(rules).reduce((o,r)=>{const k=[r.sparks,r.crests].join('/');o[k]=(o[k]||0)+1;return o},{}));
assert.ok(rules[237834]?.effects.includes('arcanoweave'));
writeFileSync('src/core/recipe-data.json',JSON.stringify({build,rules}));
