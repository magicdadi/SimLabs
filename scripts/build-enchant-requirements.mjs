import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {table} from './vendor/artwork-tables.mjs';

const readJson=path=>JSON.parse(readFileSync(path,'utf8'));
const path='resources/data/customization.json';
const catalog=readJson(path);
const engine=readJson('resources/engine/manifest.json');
const audit=readJson('resources/data/item-catalog-audit.json');
assert.equal(catalog.engineCommit,engine.commit);
const included=new Set(catalog.enchants.map(row=>row.id));
const pinnedSource=source=>execFileSync('git',['-C','upstream/simc','show',`${engine.commit}:${source}`],{maxBuffer:10_000_000});
const runeforgeSource='engine/class_modules/sc_death_knight.cpp';
const runeforgeBytes=pinnedSource(runeforgeSource);
const runeforges=new Set([...runeforgeBytes.toString('utf8').matchAll(/^\s*RUNEFORGE_ID_[A-Z_]+\s*=\s*(\d+),/gm)].map(([,id])=>Number(id)));
assert.ok(runeforges.size>0);
const modes={};
mkdirSync('upstream/wago',{recursive:true});
for(const [mode,suffix,build] of [['live','',engine.gameVersion],['ptr','_ptr',audit.ptrBuild]]){
  const source=`engine/dbc/generated/spell_item_enchantment${suffix}.inc`;
  const bytes=pinnedSource(source);
  const text=bytes.toString('utf8');
  assert.equal(text.match(/^\/\/ Item enchantment data, wow build ([\d.]+)/)?.[1],build);
  const rows=[...text.matchAll(/^\s*\{\s*((?:-?\d+,\s*){9})\{/gm)];
  assert.equal(rows.length,Number(text.match(/array<item_enchantment_data_t, (\d+)>/)?.[1]));
  const bounds={};
  const classes={};
  const professions={};
  const skillPath=`upstream/wago/SkillLine-${build}.csv`;
  const skillUrl=`https://wago.tools/db2/SkillLine/csv?build=${build}`;
  if(!existsSync(skillPath)){
    const response=await fetch(skillUrl,{signal:AbortSignal.timeout(60000)});
    if(!response.ok)throw Error(`SkillLine ${build} returned HTTP ${response.status}.`);
    writeFileSync(skillPath,Buffer.from(await response.arrayBuffer()));
  }
  const skillBytes=readFileSync(skillPath);
  const skills=new Map(table(skillBytes.toString('utf8').replace(/^\uFEFF/,''),['ID','DisplayName_lang','ParentSkillLineID']).map(row=>[Number(row.ID),row]));
  for(const [,fields] of rows){
    const [id,,,,,minimum,maximum,skill,rank]=fields.split(',').map(Number);
    if(!included.has(id))continue;
    if(runeforges.has(id)){
      assert.equal(skill,960,`Expected the Runeforging skill for enchant ${id} in ${mode}`);
      classes[id]='deathknight';
    }else if(skill&&rank){
      const skillLine=skills.get(skill);
      assert.ok(skillLine?.DisplayName_lang,`Missing SkillLine name for ${skill} in ${mode}`);
      professions[id]={skill,name:skillLine.DisplayName_lang,rank,parent:Number(skillLine.ParentSkillLineID)||null};
    }
    if(!minimum&&!maximum)continue;
    assert.ok(!maximum||maximum>=minimum,`Invalid item-level bounds for ${id} in ${mode}`);
    bounds[id]=[minimum,maximum];
  }
  assert.equal(Object.keys(classes).length,runeforges.size);
  const skillLine={url:skillUrl,sha256:createHash('sha256').update(skillBytes).digest('hex')};
  modes[mode]={build,source,sha256:createHash('sha256').update(bytes).digest('hex'),skillLine,bounds,classes,professions};
}
catalog.enchantRequirements={engineCommit:engine.commit,runeforges:{source:runeforgeSource,sha256:createHash('sha256').update(runeforgeBytes).digest('hex')},...modes};
writeFileSync(path,JSON.stringify(catalog));
console.log(`Recorded native item-level bounds for ${Object.keys(modes.live.bounds).length} Live and ${Object.keys(modes.ptr.bounds).length} PTR enchants.`);
console.log(`Recorded profession requirements for ${Object.keys(modes.live.professions).length} Live and ${Object.keys(modes.ptr.professions).length} PTR enchants.`);
