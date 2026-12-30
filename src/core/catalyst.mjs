import {CLASS_IDS} from './loot-filter.mjs';

export const catalystChargeLimit=season=>season?.catalyst?.maxCharges??6;

export function catalystTarget(item,character,catalog,ptr=false){
  const rules=catalog?.catalystConversions;
  if(ptr||!rules||rules.seasonId!==catalog.season?.upgradeSeasonId||
    item.setId||item.crafted||item.createdSearchItem||item.createdCrafted||item.variant)return null;
  const target=rules.targets[CLASS_IDS[character?.class]]?.[item.slot];
  if(!target||!rules.sourceIds.includes(item.id))return null;
  const bonuses=String(item.bonusIds||'').split('/').filter(Boolean).map(Number);
  const allowedEffects=rules.sourceEffects[item.id]||[];
  if(bonuses.some(id=>!rules.knownBonuses.includes(id)
    ||(rules.otherEffectBonuses.includes(id)&&!allowedEffects.includes(id))))return null;
  const ranks=bonuses.map(id=>catalog.upgrades?.[id]).filter(rank=>rank?.seasonId===rules.seasonId&&rank.name!=='Adventurer');
  const elevated=rules.elevated[item.id];
  const level=elevated&&bonuses.includes(elevated.bonus)&&bonuses.includes(elevated.contextBonus)
    ?elevated.level:ranks.length===1?ranks[0].itemLevel:null;
  return level&&(!item.ilvl||item.ilvl===level)?{target,level}:null;
}

export function exportedCatalystCharges(profile,season){
  const id=season?.catalyst?.currencyId;
  if(!id)return null;
  const field=profile.match(/^[ \t]*#?[ \t]*catalyst_currencies=([^\r\n]*)/m)?.[1]??'';
  for(const entry of field.split('/')){
    const match=entry.trim().match(/^(\d+):(\d+)$/);
    if(match&&Number(match[1])===id){
      const charges=Number(match[2]);
      if(Number.isInteger(charges)&&charges<=catalystChargeLimit(season))return charges;
    }
  }
  return null;
}
