const currentRaids=['The Venomous Abyss','The Tidebound Grotto',"The Unbinding of Kith'ix"];
const isCosmetic=item=>item.classId===4&&item.subclassId===5;
const pvpVendorSources=new Set(['pvp-1','pvp-2','pvp-3']);
export const dropSelectionKey=item=>item.selectionKey??(item.tierToken?.exchangeVendor?item.key:String(item.id));
export function raidEncounterScope(config,sources){
  return ['raid','bonus'].includes(config?.category)&&(!config.reward||config.reward==='drop')&&
    sources.some(source=>source.kind==='raid'&&source.name===config.instance);
}
export function dropSources(dataset,season){
  const rotation=new Set(season.droptimizer?.mythicPlusDungeons||[]);
  const rows=new Map();
  for(const item of dataset.items){
    if(rows.has(item.source)||isCosmetic(item))continue;
    const kind=item.sourceKind||(rotation.has(item.source)?'dungeon':item.source.includes('delve')?'delves':'raid');
    const current=kind==='raid'?currentRaids.includes(item.source):kind==='dungeon'?rotation.has(item.source):true;
    rows.set(item.source,{name:item.source,kind,current});
  }
  for(const item of dataset.standardDungeonLoot||[]){
    const source=rows.get(item.source)||{name:item.source,kind:'dungeon',current:rotation.has(item.source)};
    for(const mode of item.dungeonDifficulties)source[mode.toLowerCase()]=true;
    rows.set(item.source,source);
  }
  return [...rows.values()];
}
export function selectDrops(config,dataset,season){
  if(!config)return[];
  const kind=config.category||'raids',sources=dropSources(dataset,season),byName=new Map(sources.map(s=>[s.name,s]));
  const excluded=new Set((config.excludedIds||[]).map(String));
  const legacyDungeonKeys=new Set(dataset.seasonalDungeonExcludedKeys||[]);
  const encounter=raidEncounterScope(config,sources)?config.boss:null;
  const raidSearch=['raid','raids'].includes(kind),reward=config.reward||'drop';
  const keystone=Number(config.keystone??10);
  const minimumBonusKeystone=season.droptimizer?.mythicPlus?.minimumBonusKeystone??2;
  if(kind==='bonus'&&byName.get(config.instance)?.kind==='dungeon'&&keystone<minimumBonusKeystone){
    throw Error(`Dungeon bonus rolls require a Mythic+ keystone of +${minimumBonusKeystone} or higher.`);
  }
  const vault=raidSearch&&reward==='vault',directRaid=raidSearch&&reward==='drop';
  const outdoor=season.droptimizer||{};
  const standard=kind==='normal';
  const dungeonDifficulty=config.dungeonDifficulty||'Normal';
  const standardDifficulty=standard?outdoor.standardDungeonRewards?.[dungeonDifficulty]:null;
  const heroicVault=standard&&dungeonDifficulty==='Heroic'&&reward==='vault';
  const standardReward=heroicVault?standardDifficulty?.vault:standardDifficulty;
  if(standard&&(!standardReward||(reward!=='drop'&&!heroicVault)))throw Error('Choose Normal or Heroic dungeon drops, or the Heroic Great Vault.');
  const dungeonVault=heroicVault||(reward==='vault'&&['mythic','dungeon'].includes(kind)&&sources.some(source=>
    source.kind==='dungeon'&&(kind==='dungeon'||source.current)&&(!config.instance||config.instance==='all'||source.name===config.instance)));
  const worldVault=reward==='vault'&&['delves','prey','ritual'].includes(kind);
  const preyDifficulty=config.preyDifficulty||'Nightmare';
  const preySpecial=kind==='prey'&&['heroChest','preyBonus','venomforged'].includes(reward);
  if(preySpecial&&preyDifficulty!=='Nightmare')throw Error('This Prey reward requires a Nightmare hunt.');
  if(kind==='prey'&&reward==='venomforged'&&config.difficulty!=='Heroic')throw Error('Prey equipment supports Hero-track Venomforging.');
  const worldTier=Number(kind==='ritual'?config.ritualTier??6:config.worldTier??8);
  if(worldVault&&kind==='ritual'&&(!Number.isInteger(worldTier)||worldTier<1||worldTier>6))throw Error('Choose a Ritual Site tier from 1 to 6.');
  const worldLevel=kind==='prey'?outdoor.preyRewards?.[preyDifficulty]?.vault:outdoor.worldVault?.[worldTier];
  if(worldVault&&!Number.isFinite(worldLevel))throw Error(kind==='prey'?'Choose an available Prey difficulty for the World Vault.':'Choose a World Vault Delve tier from 1 to 11.');
  const directDelve=kind==='delves'&&!worldVault;
  const delveTier=Number(config.delveTier??8);
  const delveChannel=config.delveChannel??(config.delveTrack==='Champion'?'coffer':'trove');
  const delveLevel=directDelve?outdoor.delveRewards?.[delveChannel]?.[delveTier]:null;
  const delveLabel=delveChannel==='coffer'?'Bountiful Coffer':'Hidden Trove';
  if(directDelve&&!Number.isFinite(delveLevel))throw Error('Choose an available Delve reward and tier.');
  const vaultPool=dungeonVault?'dungeon':worldVault?'world':null;
  const poolIds=new Set(dataset.vaultTierPools?.[vaultPool]||[]);
  const sharedTier=(dataset.tierTokenDrops||[])
    .filter(row=>poolIds.has(row.id)&&row.difficulty==='Mythic'&&!row.tierToken.exchangeVendor)
    .map(row=>({...row,source:dungeonVault?'Dungeon':'World',sourceKind:dungeonVault?'dungeon':'delves',boss:null,
      tierToken:null,rewardSource:'Great Vault',line:`${row.slot}=,id=${row.id}`}));
  const tierDrops=(dataset.tierTokenDrops||[]).filter(item=>
    directRaid||(vault&&!item.tierToken.exchangeVendor)||(kind==='bonus'&&item.tierToken.bonusRollEligible));
  const available=standard?dataset.standardDungeonLoot||[]:[...dataset.items,...tierDrops];
  const rows=available.filter(item=>{
    const source=byName.get(item.source);
    if(!source||isCosmetic(item))return false;
    if(source.kind==='dungeon'&&source.current&&legacyDungeonKeys.has(item.key))return false;
    if(encounter&&item.boss!==encounter)return false;
    if(worldVault)return ['delves','prey'].includes(source.kind);
    const selected=!config.instance||config.instance==='all'||source.name===config.instance;
    if(standard)return (selected||heroicVault)&&item.dungeonDifficulties.includes(dungeonDifficulty);
    if(kind==='bonus')return selected&&source.current&&(source.kind==='raid'||(source.kind==='dungeon'&&keystone>=minimumBonusKeystone));
    if(kind==='raid')return source.kind==='raid'&&source.name===config.instance;
    if(kind==='raids')return source.kind==='raid'&&source.current;
    if(kind==='mythic')return selected&&source.kind==='dungeon'&&source.current;
    if(kind==='dungeon')return selected&&source.kind==='dungeon';
    return (['delves','prey','ritual'].includes(kind)||pvpVendorSources.has(kind))&&source.kind===kind;
  });
  const seen=new Set(),result=[],policy=season.droptimizer?.rewardPolicy||{};
  for(const item of [...rows,...sharedTier]){const sourceKind=byName.get(item.source)?.kind||item.sourceKind;let line=item.line,ilvl=item.ilvl,difficulty=config.difficulty||'Mythic',upgradeTrack,elevated=false;
    if(standard){
      ilvl=standardReward.level;difficulty=heroicVault?'Heroic Great Vault':dungeonDifficulty;upgradeTrack=standardReward.track;
    }else if(sourceKind==='raid'){
      if(item.difficulty!==difficulty)continue;
      ilvl=policy.sourceDropLevels?.[item.source]?.[difficulty]??ilvl??policy.bonusLevels?.[item.bonusId];
      elevated=difficulty==='Mythic'&&!item.tierToken?.exchangeVendor&&((ilvl||0)>=344||policy.elevatedMythSources?.includes(item.source)||policy.elevatedMythBosses?.includes(item.boss));
      if(elevated)ilvl=policy.elevatedMythLevel||344;
      upgradeTrack=(kind==='bonus'||config.reward==='vault'?{LFR:'Champion',Normal:'Hero',Heroic:'Myth',Mythic:'Myth'}:{LFR:'Veteran',Normal:'Champion',Heroic:'Hero',Mythic:'Myth'})[difficulty];
      if(kind==='bonus')ilvl=elevated?344:policy.bonusRollRaid?.[difficulty];
      if(config.reward==='vault'){const levels={LFR:season.tracks?.Champion?.[0],Normal:season.tracks?.Hero?.[0],Heroic:season.tracks?.Myth?.[0],Mythic:season.tracks?.Myth?.at(-1)};ilvl=difficulty==='Mythic'?Math.max(ilvl||0,levels[difficulty]||0):levels[difficulty];}
      if(difficulty==='LFR'&&item.source==='The Tidebound Grotto')difficulty='World';
    }else if(sourceKind==='dungeon'){
      const table=(reward==='vault'||kind==='bonus')?outdoor.mythicPlus?.vault:outdoor.mythicPlus?.endOfDungeon;
      ilvl=Number.isSafeInteger(keystone)?table?.[Math.min(keystone,10)]:null;
      const activity=keystone===0?'Mythic 0':`Mythic+ ${keystone}`;
      difficulty=reward==='vault'?`${activity} Great Vault`:kind==='bonus'?`${activity} bonus roll`:activity;
      if(!Number.isFinite(ilvl))throw Error('No reward item level is available for this keystone selection.');
    }else if(pvpVendorSources.has(sourceKind)){
      upgradeTrack=item.upgradeTrack;
      difficulty=item.source;
    }else if(worldVault){
      ilvl=worldLevel;
      difficulty=kind==='prey'?`Great Vault ${preyDifficulty} Prey`:`Great Vault Tier ${worldTier}`;
    }else if(sourceKind==='delves'){
      ilvl=delveLevel;
      difficulty=`Tier ${delveTier} ${delveLabel}`;
    }else if(sourceKind==='prey'){
      ilvl=preySpecial?outdoor.preyRewards?.heroChest:outdoor.preyRewards?.[preyDifficulty]?.hunt;
      difficulty=reward==='preyBonus'?'Nightmare Prey bonus roll':reward==='venomforged'?'Venomforged Prey':preySpecial?'Preyhunter’s Hero Chest':`${preyDifficulty} hunt chest`;
      if(!Number.isFinite(ilvl))throw Error('Choose an available Prey reward.');
    }else if(sourceKind==='ritual'){
      difficulty=config.ritualCache||'Veteran';
      ilvl=outdoor.ritualCaches?.[difficulty];
      if(!Number.isFinite(ilvl))throw Error('Choose an Adventurer or Veteran Field Accolade cache.');
    }
    if(!upgradeTrack)upgradeTrack=Object.entries(season.tracks||{}).filter(([,levels])=>levels[0]<=ilvl).sort((a,b)=>b[1][0]-a[1][0])[0]?.[0];
    let upgradeCap=elevated?344:Math.max(ilvl||0,season.tracks?.[upgradeTrack]?.at(-1)||0);
    if(config.reward==='venomforged'){
      const forge=policy.venomforged,track=config.difficulty||'Mythic',target=forge?.[track];
      if(!target||!forge.slots.includes(item.slot)||(ilvl||0)>=344||sourceKind==='delves')continue;
      if(sourceKind==='raid'&&!byName.get(item.source)?.current)continue;
      ilvl=target.level;upgradeCap=ilvl;upgradeTrack=track==='Mythic'?'Myth':'Hero';
      const bonuses=(line.match(/(?:^|,)bonus_id=([^,]*)/)?.[1]||'').split('/').filter(id=>id&&!(id in (policy.bonusLevels||{}))&&!['12848','12856'].includes(id));
      bonuses.push(String(target.bonusId));line=line.replace(/,bonus_id=[^,]*/g,'')+`,bonus_id=${bonuses.join('/')}`;
    }
    const rewardLevel=ilvl;
    if(config.itemLevel){
      if(config.itemLevel==='max')ilvl=upgradeCap;
      else{const requested=Number(config.itemLevel);if(!Number.isSafeInteger(requested)||requested<1||requested>2000)throw Error('Reward upgrade level must be between 1 and 2000.');ilvl=Math.max(rewardLevel||1,Math.min(requested,upgradeCap));}
    }
    const outdoorCache=sourceKind==='prey'||sourceKind==='ritual';
    if(reward!=='venomforged'&&(sourceKind==='raid'||sourceKind==='dungeon'||item.rewardSource||worldVault||outdoorCache||standard||directDelve||pvpVendorSources.has(sourceKind))){
      const replacement=elevated?policy.levelBonusIds?.[344]:policy.trackBonusIds?.[upgradeTrack]?.[ilvl];
      if(replacement){const bonuses=(line.match(/(?:^|,)bonus_id=([^,]*)/)?.[1]||'').split('/').filter(id=>id&&!(id in (policy.bonusLevels||{})));bonuses.push(String(replacement));line=line.replace(/,bonus_id=[^,]*/g,'')+`,bonus_id=${bonuses.join('/')}`;}
    }
    if(Number.isFinite(ilvl))line=line.replace(/,ilevel=\d+/g,'')+`,ilevel=${ilvl}`;
    const source=worldVault?'World':item.source;
    const key=`${item.id}:${source}:${worldVault?'':item.boss}:${difficulty}:${line}`;if(seen.has(key))continue;seen.add(key);
    const vaultTier=vault&&item.tierToken;
    const lootSpecs=dataset.lootSpecOverrides?.[item.id];
    result.push({...item,source,...(lootSpecs?{lootSpecs}:{}),...(vaultTier||worldVault||dungeonVault?{boss:null,tierToken:null,rewardSource:'Great Vault'}:{}),
      ...(outdoorCache?{quality:upgradeTrack==='Adventurer'?3:4}:{}),
      ...(standard?{quality:standardReward.quality}:{}),
      ...(directDelve?{quality:upgradeTrack==='Adventurer'?3:4,boss:null,rewardSource:delveLabel}:{}),
      ...(outdoorCache&&!worldVault?{rewardSource:sourceKind==='prey'?difficulty:`${difficulty} cache`}:{}),
      line,ilvl,difficulty,rewardLevel,upgradeTrack,upgradeCap,elevated,venomforged:reward==='venomforged',bonusRoll:kind==='bonus'||reward==='preyBonus',
      levelPolicy:reward==='drop'&&kind!=='bonus'&&sourceKind==='raid'?item.levelPolicy:'Seasonal reward-table level override; verify availability in game'});
  }
  if(!result.length)throw Error('No loot is available for this source and difficulty in the installed snapshot.');
  return result.filter(item=>!excluded.has(dropSelectionKey(item)));
}
