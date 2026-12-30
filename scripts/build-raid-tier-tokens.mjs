import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {parseCsv} from './vendor/csv.mjs';

const root=resolve(import.meta.dirname,'..');
const read=path=>readFileSync(join(root,path),'utf8');
const data='resources/data/';
const dataset=JSON.parse(read(data+'loot.json'));
const manifest=JSON.parse(read('resources/engine/manifest.json'));
assert.equal(dataset.build,'12.1.5.70575','Tier token inputs are pinned to build 12.1.5.70575');
assert.equal(dataset.engineCommit,manifest.commit);
const items=JSON.parse(read(data+'items.json'));
const season=JSON.parse(read(data+'season.json'));
const sources={};
function text(path){
  const value=read(path);
  sources[path]=createHash('sha256').update(value).digest('hex');
  return value;
}
const csv=(file,fields)=>parseCsv(text('upstream/wago/'+file+'.csv'),fields);
const generated='upstream/simc/engine/dbc/generated/';
const tokens=new Set(Array.from({length:20},(_,i)=>270910+i));
const curioId=270909;
const sparse=new Map(csv('ItemSparse',['ID','Display_lang','AllowableClass','Description_lang']).filter(r=>tokens.has(+r.ID)||+r.ID===curioId).map(r=>[+r.ID,r]));
const link=new Map(csv('ItemXItemEffect-'+dataset.build).filter(r=>tokens.has(+r.ItemID)).map(r=>[+r.ItemID,r.ItemEffectID]));
const spellId=new Map(csv('ItemEffect-'+dataset.build).map(r=>[r.ID,r.SpellID]));
const spells=new Map([...text(generated+'spelltext_data.inc').matchAll(/\{\s*(\d+), "Create a soulbound set (shoulder|leg|head|hand|chest) item appropriate for your class\."/g)].map(([,id,slot])=>[id,slot]));
const slots={shoulder:['shoulder',3],leg:['legs',7],head:['head',1],hand:['hands',10],chest:['chest',5,20]};
const encounters=new Map(csv('JournalEncounter',['ID','Name_lang','JournalInstanceID']).map(r=>[r.ID,r]));
const raidEntries=csv('JournalEncounterItem');
const journal=raidEntries.filter(r=>tokens.has(+r.ItemID));
const trees=Object.groupBy(csv('ItemXBonusTree').filter(r=>tokens.has(+r.ItemID)),r=>r.ItemID);
const nodes=Object.groupBy(csv('ItemBonusTreeNode'),r=>r.ParentItemBonusTreeID);
const bonuses=JSON.parse(text('upstream/wago/bonuses.json'));
const classSets=new Map();
for(const [,classId,ids] of text(generated+'item_set_bonus.inc').matchAll(/"midnight_season_2"\s*,\s*"MID2"\s*,\s*\d+,\s*\d+,\s*\d+,\s*(\d+),[^{}]+\{\s*([\d, ]+)\}/g)){
  classSets.set(+classId,ids.split(',').map(Number).filter(Boolean));
}
assert.equal(classSets.size,13);
assert.equal(journal.length,20);
const difficulties=[['LFR',4,'Veteran'],['Normal',3,'Champion'],['Heroic',5,'Hero'],['Mythic',6,'Myth']];
const raidBonusContexts=[149,150,151,152];
const tierTokenDrops=[];
for(const row of journal){
  const id=+row.ItemID,token=sparse.get(id),boss=encounters.get(row.JournalEncounterID);
  assert.equal(+boss.JournalInstanceID,1320);
  const [slot,...inventoryTypes]=slots[spells.get(spellId.get(link.get(id)))];
  const seen=new Set(),contextLevels=new Map();
  function visit(tree){
    if(seen.has(tree))return;
    seen.add(tree);
    for(const node of nodes[tree]||[]){
      const level=bonuses[node.ChildItemBonusListID]?.itemLevel?.amount;
      if(level){
        const context=+node.ItemContext;
        assert.ok(!contextLevels.has(context)||contextLevels.get(context)===level);
        contextLevels.set(context,level);
      }
      if(+node.ChildItemBonusTreeID)visit(node.ChildItemBonusTreeID);
    }
  }
  for(const tree of trees[id]||[])visit(tree.ItemBonusTreeID);
  const bonusRollEligible=raidBonusContexts.every(context=>contextLevels.has(context));
  assert.ok(bonusRollEligible,`Missing raid bonus contexts for slot token ${id}`);
  for(const [classId,pieces] of classSets){
    const bit=1<<(classId-1);
    if(!(Number(token.AllowableClass)&bit))continue;
    const item=pieces.map(id=>items[id]).find(item=>inventoryTypes.includes(item?.invType));
    assert.ok(item?.setId&&(item.allowableClass&bit),`Class-specific set item missing for token ${id}, class ${classId}`);
    for(const [difficulty,context,track] of difficulties){
      const ilvl=contextLevels.get(context);
      const bonusId=season.droptimizer.rewardPolicy.trackBonusIds[track][ilvl];
      assert.ok(bonusId,`Unknown direct token track for ${id}, ${difficulty}`);
      tierTokenDrops.push({...item,allowableClass:bit,source:'The Venomous Abyss',sourceKind:'raid',
        boss:boss.Name_lang,instanceId:1320,key:`tier:${id}:${item.id}:${difficulty}`,
        slot,difficulty,ilvl,baseIlvl:item.ilvl,bonusId,line:`${slot}=,id=${item.id},bonus_id=${bonusId}`,
        tierToken:{id,name:token.Display_lang,bonusRollEligible},levelPolicy:'Direct raid tier-token reward'});
    }
  }
}
assert.equal(tierTokenDrops.length,13*5*4);
const curioEntries=raidEntries.filter(row=>+row.ItemID===curioId);
assert.equal(curioEntries.length,1);
const curioBoss=encounters.get(curioEntries[0].JournalEncounterID);
assert.equal(+curioBoss.JournalInstanceID,1320);
const curio=sparse.get(curioId);
assert.match(curio.Description_lang,/Kirana.*class set armor/);
// Kirana sells the slot tokens for the same raid difficulty, so each redeemed
// piece keeps the level of its original token rather than the Curio's boss.
const exchangeVendor='Kirana';
const exchangeRewards=tierTokenDrops.map(row=>({
  ...row,boss:curioBoss.Name_lang,key:`tier:${curioId}:${row.id}:${row.difficulty}`,
  tierToken:{id:curioId,name:curio.Display_lang,exchangeVendor,redeemedTokenId:row.tierToken.id},
  levelPolicy:'Curio exchange uses the original slot token reward level',
}));
tierTokenDrops.push(...exchangeRewards);
const exchangeReference='https://worldofwarcraft.blizzard.com/en-gb/news/24293281';
const bonusRollReference='https://www.curseforge.com/wow/addons/specloot/files/8950332/additional-files';
const tierTokenProvenance={build:dataset.build,engineCommit:manifest.commit,sources,exchangeReference,raidBonusContexts,bonusRollReference};
const version=`${dataset.build}-${manifest.commit.slice(0,7)}-5`;
writeFileSync(join(root,data+'loot.json'),JSON.stringify({...dataset,version,tierTokenDrops,tierTokenProvenance}));
const provenance=JSON.parse(read(data+'provenance.json'));
writeFileSync(join(root,data+'provenance.json'),JSON.stringify({...provenance,version,tierTokenProvenance},null,2)+'\n');
console.log(`Added ${tierTokenDrops.length} raid tier-piece variants from ${journal.length} slot tokens and one Curio.`);
