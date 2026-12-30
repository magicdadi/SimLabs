import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {table} from './vendor/artwork-tables.mjs';

const readJson=path=>JSON.parse(readFileSync(path,'utf8'));
const path='resources/data/customization.json';
const catalog=readJson(path);
const engine=readJson('resources/engine/manifest.json');
const build=engine.gameVersion,sources={};
assert.equal(catalog.workshopProvenance?.build,build);
assert.equal(catalog.engineCommit,engine.commit);
mkdirSync('upstream/wago',{recursive:true});

async function load(name){
  const file=`upstream/wago/${name}-${build}.csv`;
  const url=`https://wago.tools/db2/${name}/csv?build=${build}`;
  if(!existsSync(file)){
    const response=await fetch(url,{signal:AbortSignal.timeout(120000)});
    if(!response.ok)throw Error(`${name} returned HTTP ${response.status}.`);
    writeFileSync(file,Buffer.from(await response.arrayBuffer()));
  }
  const bytes=readFileSync(file);
  sources[name]={url,sha256:createHash('sha256').update(bytes).digest('hex')};
  return bytes.toString('utf8').replace(/^\uFEFF/,'');
}

const families=new Set([
  'arcanoweave_spellthread','sunfire_silk_spellthread','blood_knights_armor_kit',
  'forest_hunters_armor_kit','thalassian_scout_armor_kit',
]);
const enchants=catalog.enchants.filter(entry=>families.has(entry.token));
assert.equal(enchants.length,10);
const targetIds=new Set(enchants.map(entry=>entry.id));
const [itemText,qualityText,linksText,itemEffectsText,spellEffectsText]=await Promise.all(
  ['Item','CraftingQuality','ItemXItemEffect','ItemEffect','SpellEffect'].map(load)
);

const qualities=new Map(table(qualityText,['ID','QualityTier']).map(row=>[+row.ID,+row.QualityTier]));
const scrolls=new Map(table(itemText,['ID','ClassID','SubclassID','CraftingQualityID'])
  .filter(row=>Number(row.ClassID)===8&&Number(row.SubclassID)===8)
  .map(row=>[+row.ID,+row.CraftingQualityID]));
const useSpells=new Map(table(itemEffectsText,['ID','SpellID','TriggerType'])
  .filter(row=>Number(row.TriggerType)===0).map(row=>[+row.ID,+row.SpellID]));

// SpellEffect is a large numeric table. Keep only direct permanent-enchant rows for this audit.
const [header,...lines]=spellEffectsText.split(/\r?\n/);
const columns=header.split(',');
const [effect,difficulty,misc,spell,effectId]=['Effect','DifficultyID','EffectMiscValue_0','SpellID','ID']
  .map(name=>columns.indexOf(name));
assert.ok([effect,difficulty,misc,spell,effectId].every(index=>index>=0));
const direct=new Map();
for(const line of lines){
  const fields=line.split(',');
  const enchantId=Number(fields[misc]);
  if(Number(fields[effect])!==53||Number(fields[difficulty])!==0||!targetIds.has(enchantId))continue;
  const spellId=Number(fields[spell]);
  assert.ok(!direct.has(spellId));
  direct.set(spellId,{enchantId,spellId,spellEffectId:Number(fields[effectId])});
}

const candidates=new Map();
for(const link of table(linksText,['ItemID','ItemEffectID'])){
  const itemId=Number(link.ItemID),itemEffectId=Number(link.ItemEffectID);
  const qualityId=scrolls.get(itemId),applies=direct.get(useSpells.get(itemEffectId));
  if(!qualityId||!applies)continue;
  const evidence={itemId,itemEffectId,qualityId,rank:qualities.get(qualityId),...applies};
  if(!candidates.has(applies.enchantId))candidates.set(applies.enchantId,[]);
  candidates.get(applies.enchantId).push(evidence);
}

const verified={};
for(const enchant of enchants){
  const matches=(candidates.get(enchant.id)||[]).filter(row=>row.rank===enchant.rank);
  assert.equal(matches.length,1,`Expected one verified rank-${enchant.rank} scroll for ${enchant.id}.`);
  const proof=matches[0];
  enchant.itemId=proof.itemId;
  enchant.exactScrollRank=true;
  verified[enchant.id]=proof;
}
catalog.enchantScrollVerification={
  build,engineCommit:engine.commit,
  sources:Object.fromEntries(Object.entries(sources).sort(([a],[b])=>a.localeCompare(b))),verified,
};
writeFileSync(path,JSON.stringify(catalog));
console.log(`Verified ${enchants.length} enchant ranks from direct item-use spells and crafting quality.`);
