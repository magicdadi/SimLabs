import {iterationLimit,DEFAULT_PRECISION} from './precision.mjs';
import {normalizeConsumableValue,normalizeConsumableDirectives} from './consumables.mjs';
import {canonicalFolioTalents,normalizeFolioDirectives} from './folio.mjs';
import {effectiveEncounter,powerInfusionSchedule,RAID_BUFF_LABELS,CONSUMABLE_KINDS} from './encounter.mjs';
// Gear comment parsing adapted from Localbots (MIT), copyright 2026 balovich-matje.
// See resources/licenses/Localbots-LICENSE.txt. Raw source text is always retained separately.
import { createHash } from 'node:crypto';

export const GEAR_SLOTS = ['head','neck','shoulder','back','chest','wrist','hands','waist','legs','feet','finger1','finger2','trinket1','trinket2','main_hand','off_hand'];
const classes = 'deathknight|demonhunter|druid|evoker|hunter|mage|monk|paladin|priest|rogue|shaman|warlock|warrior';
const gearRE = new RegExp(`^(${[...GEAR_SLOTS,'shoulders','wrists'].join('|')})\\s*=(.*)$`);
export const RAID_BUFFS = Object.keys(RAID_BUFF_LABELS);
export const CONSUMABLES = CONSUMABLE_KINDS;
export function field(line,key) { return String(line).match(new RegExp(`(?:^|,)${key}=([^,\\r\\n]*)`))?.[1] ?? null; }
const hash = text => createHash('sha256').update(text).digest('hex').slice(0,16);
const pretty = s => s.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());

export function parseProfile(text, metadata = {}) {
  if (typeof text !== 'string') throw new Error('The SimC profile must be text.');
  if (text.length > 5_000_000) throw new Error('The profile exceeds the 5 MB input limit.');
  const actor = text.match(new RegExp(`^\\s*(${classes})\\s*=\\s*(.+)$`,'m'));
  const value = key => text.match(new RegExp(`^\\s*${key}\\s*=\\s*([^\\r\\n]+)`,'m'))?.[1].replace(/^"|"$/g,'').trim() ?? null;
  const result = {name:actor?.[2].replace(/^"|"$/g,'').trim() ?? 'Advanced profile',class:actor?.[1] ?? null,spec:value('spec'),race:value('race'),level:Number(value('level')) || null,talents:value('talents'),omniumTalents:value('omnium_talents')===null?null:canonicalFolioTalents(value('omnium_talents')),region:value('region'),realm:value('server'),loadouts:[],equipped:{},items:[],warnings:[]};
  let section='Equipped',pending=null, loadoutName=null;
  const occurrences = new Map();
  const equippedRows = new Map();
  for (const raw of text.split(/\r?\n/)) {
    const line=raw.trim();
    if (/^###/.test(line)) {
      const title=line.replace(/^#+\s*/,'');
      section=/gear from bags/i.test(title)?'Bags':/weekly reward|vault/i.test(title)?'Vault':/end of/i.test(title)?'Other':title;
      pending=null; continue;
    }
    const comment=line.startsWith('#');
    const content=comment?line.replace(/^#+\s*/,''):line;
    if (/^Saved (?:loadout|talent)|^Loadout:/i.test(content)) loadoutName=content.replace(/^.*?:\s*/,'');
    const talent=comment && content.match(/^talents=(.+)$/);
    if(talent) result.loadouts.push({name:loadoutName ?? pending?.name ?? `Loadout ${result.loadouts.length+1}`,value:talent[1]});
    const match=content.match(gearRE);
    if(match && (!comment || /(?:^|,)id=\d+/.test(match[2]))) {
      const slot=({shoulders:'shoulder',wrists:'wrist'})[match[1]]||match[1], lineValue=`${slot}=${match[2]}`;
      if(!comment){
        result.equipped[slot]=lineValue;
        equippedRows.set(slot,match[2].trim()?result.items.length:-1);
      }
      if(!match[2].trim()) {pending=null;continue;}
      const id=Number(field(match[2],'id'))||null;
      const itemMetadata = metadata[id] ?? {};
      const slug=match[2].split(',')[0];
      const identity=`${comment?section:'Equipped'}:${lineValue}`;
      const occurrence=(occurrences.get(identity)??0)+1;occurrences.set(identity,occurrence);
      result.items.push({...itemMetadata,key:`${hash(identity)}-${occurrence}`,name:pending?.name??itemMetadata.name??(slug?pretty(slug):`Item ${id??slot}`),id,baseIlvl:itemMetadata.ilvl??null,ilvl:Number(field(match[2],'ilevel'))||pending?.ilvl||(field(match[2],'bonus_id')?null:itemMetadata.ilvl)||null,slot,line:lineValue,section:comment?section:'Equipped',gems:field(match[2],'gem_id'),enchant:field(match[2],'enchant_id'),bonusIds:field(match[2],'bonus_id'),crafted:/,crafted_stats=/.test(match[2])});
      const current=result.items.at(-1);if(current)current.gemDetails=String(current.gems||'').split('/').filter(id=>id&&id!=='0').map(id=>metadata[id]||{id:+id,name:`Gem ${id}`});
      pending=null;
    } else if(comment) {
      const m=content.match(/^(.*?)\s*\((\d+)\)\s*$/);
      pending=content?{name:m?.[1]??content,ilvl:m?Number(m[2]):null}:null;
    } else if(content) pending=null;
  }
  if(!actor) result.warnings.push('No player declaration was found. Advanced mode can still run arbitrary valid SimC scripts.');
  const actors=[...text.matchAll(new RegExp(`^\\s*(${classes})\\s*=`,'gm'))];
  result.actorCount=actors.length;
  if(actors.length===1)result.items=result.items.filter((item,index)=>item.section!=='Equipped'||!equippedRows.has(item.slot)||equippedRows.get(item.slot)===index);
  if(actors.length>1) result.warnings.push('Multiple players found. Gear optimization requires one baseline player; use Advanced for raid simulations.');
  const addon=text.match(/(?:SimC Addon|Simulationcraft Addon|Addon Version)[:\s]+([^\r\n]+)/i);
  result.addonVersion=addon?.[1]??null;
  return result;
}

export function normalizeOptions(options = {}, settings = {}) {
  const number=(key,min,max,fallback)=>{const n=Number(options[key]);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;};
  const encounter=effectiveEncounter(options);
  return {...options,fightStyle:encounter.fightStyle,fightLength:encounter.dungeon?360:number('fightLength',1,7200,300),numEnemies:encounter.dungeon?1:Math.floor(number('numEnemies',1,100,1)),iterations:Math.floor(number('iterations',0,10000000,DEFAULT_PRECISION.iterations)),targetError:number('targetError',0,10,DEFAULT_PRECISION.targetError),varyCombatLength:number('varyCombatLength',0,1,0.2),threads:Math.floor(number('threads',1,settings.threads||1024,settings.threads||1)),seed:Math.floor(number('seed',0,2147483647,12345)),buffs:encounter.dummy?Object.fromEntries(RAID_BUFFS.map(k=>[k,false])):options.buffs??{},consumables:encounter.dummy?Object.fromEntries(CONSUMABLES.map(k=>[k,false])):Object.fromEntries(Object.entries(options.consumables??{}).map(([kind,value])=>[kind,normalizeConsumableValue(value)]))};
}

const controlled = /^\s*(iterations|target_error|fight_style|max_time|vary_combat_length|desired_targets|fixed_time|enemy_initial_health_percentage|enemy_fixed_health_percentage|threads|seed|json2|json|output|html|report_details|optimal_raid|ptr|calculate_scale_factors|item_db_source)\s*=/i;
export function buildInput(profile, options={}, type='quick',settings={}) {
  if(type==='advanced') return profile;
  const o=normalizeOptions(options,settings);
  if(!/^[A-Za-z0-9_]+$/.test(o.fightStyle)) throw new Error('Fight style contains unsupported characters. Use Advanced for custom scripts.');
  const noBuffs=RAID_BUFFS.every(k=>o.buffs[k]===false),lines=['# Generated by SimLabs. Original profile is saved alongside this input.',`ptr=${o.ptr?1:0}`,'item_db_source=local',`fight_style=${['Dummy','ExecutePatchwerk'].includes(o.fightStyle)?'Patchwerk':o.fightStyle}`,`max_time=${o.fightLength}`,'fixed_time=1',`vary_combat_length=${o.varyCombatLength}`,`desired_targets=${o.numEnemies}`,`iterations=${iterationLimit(o.iterations)}`,`target_error=${o.targetError}`,`seed=${o.seed}`,`optimal_raid=${noBuffs?0:1}`];
  // Keep queue timing consistent even when using older custom engines.
  // Explicit profile or extra options below can still override the defaults.
  lines.push('queue_lag=0','queue_lag_stddev=0','optimize_expressions=1');
  if(type==='quick' && (profile.match(new RegExp(`^[ \\t]*(?:${classes}|copy|player)\\s*=`,'gm'))||[]).length===1)
    lines.push('single_actor_batch=1');
  const dummy=effectiveEncounter(o).dummy;
  const controlLust=o.bloodlustTime!==undefined;
  const controlInfusion=dummy||o.powerInfusionTimes!==undefined;
  const infusion=dummy?[]:powerInfusionSchedule(o.powerInfusionTimes);
  if(infusion.length){
    const actorLines=profile.match(new RegExp(`^[ \\t]*(?:${classes}|copy|pet|guardian|enemy|player)\\s*=`,'gm'));
    if(actorLines?.length!==1)throw Error('The Power Infusion picker needs one player profile. Use Advanced to schedule buffs for multiple actors.');
  }
  const kept=profile.split(/\r?\n/).filter(line=>
    !controlled.test(line)
    && !(controlLust&&/^[ \t]*bloodlust_(?:time|percent)\s*=/i.test(line))
    && !(controlInfusion&&/^[ \t]*external_buffs\.power_infusion\s*=/i.test(line)));
  // The 12.2 PTR removes one unselected node from the bundled demo's
  // Fury tree. Encode the same selected node IDs in PTR order for that demo.
  if(o.ptr && kept.some(line=>line.trim()==='warrior="MID2_Warrior_Fury"')){
    const index=kept.indexOf('talents=CgEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgGDzMmZ2MzMzMDjZmZGzMzsMzMmZmZzYmBAAixy2ALgJYGmAzwGwMDjNAAYmhxYYMYM');
    if(index>=0)kept[index]='talents=CgEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgGDzMmZ2MzMzMDjZmZGzMzsMzMmZmZzYmBAAixy2ALgJYGmAzwGmZYsBAAzMMGDjBjB';
  }
  lines.push('',kept.join('\n'),'');
  // Explicit form choices follow imported directives; unspecified API choices retain them.
  for(const buff of RAID_BUFFS) if(typeof o.buffs[buff]==='boolean') lines.push(`override.${buff}=${o.buffs[buff]?1:0}`);
  if(!dummy&&controlLust&&o.buffs.bloodlust!==false){
    const time=Number(o.bloodlustTime);
    if(!Number.isFinite(time)||time<0||time>7200)throw Error('Bloodlust timing must be between 0 and 7,200 seconds.');
    lines.push(`bloodlust_time=${time}`,'bloodlust_percent=0');
  }
  if(infusion.length)lines.push(`external_buffs.power_infusion=${infusion.join('/')}`);
  for(const key of CONSUMABLES) {const val=o.consumables[key];if(val===false)lines.push(`${key}=disabled`);else if(typeof val==='string'&&val.trim()) {if(/[\r\n]/.test(val))throw new Error('Consumable values must be a single line.');lines.push(`${key}=${val}`);}}
  if(o.fightStyle==='ExecutePatchwerk')lines.push('enemy="Execute Range"','enemy_initial_health_percentage=20');
  if(o.fightStyle==='DungeonSlice' && /^\s*demonhunter\s*=/m.test(profile))lines.push('demonhunter.enable_dungeon_slice=1');
  if(o.extraOptions)lines.push(String(o.extraOptions));
  if(o.fightStyle==='Dummy'||o.dummyMode) lines.push('enemy="Target Dummy"','enemy_fixed_health_percentage=100');
  else if(Number.isFinite(Number(o.enemyHealthPercentage)) && o.enemyHealthPercentage!==undefined) lines.push('enemy="Fixed Health Target"',`enemy_fixed_health_percentage=${Math.max(1,Math.min(100,Number(o.enemyHealthPercentage)))}`);
  if(type==='statweights')lines.push('calculate_scale_factors=1');
  return normalizeConsumableDirectives(normalizeFolioDirectives(lines.join('\n')+'\n'));
}

export function validateProfile(text,type='quick') {
  if(typeof text!=='string'||!text.trim()) throw new Error('Paste or import a SimulationCraft profile first.');
  if(text.length>5_000_000)throw new Error('The profile exceeds the 5 MB input limit.');
  if(text.includes('\0'))throw new Error('The profile contains a null byte.');
  if(type!=='advanced' && !new RegExp(`^\\s*(${classes})\\s*=`,'m').test(text))throw new Error('No player was found. Import a /simc export or use Advanced for custom scripts.');
  if(['topgear','droptimizer','compare','optimize'].includes(type) && [...text.matchAll(new RegExp(`^\\s*(${classes})\\s*=`,'gm'))].length!==1)throw new Error('Comparisons require exactly one baseline player.');
  return true;
}
