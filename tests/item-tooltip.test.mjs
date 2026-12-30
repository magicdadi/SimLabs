import test from 'node:test';
import assert from 'node:assert/strict';
import {itemTooltipModel,itemTooltipSet} from '../src/core/item-tooltip.mjs';
import {primaryStat} from '../src/core/loot-filter.mjs';
import {reportSetup} from '../src/core/report-view.mjs';
import {nativeGearDetails} from '../src/core/native-gear-details.mjs';
import {withItemObservations} from '../src/core/item-observations.mjs';
const catalog={gems:[{id:10,name:'Test diamond',rank:2,quality:4,statLabel:'23 Primary Stat'},{id:11,name:'Test sapphire',description:'+$k1 Haste'}],enchants:[{id:20,name:'Eyes of the Eagle',rank:2,itemId:30}],socketBonusIds:[99],setNames:{40:'Recorded tier set'}};
test('Equipment cards use the selected primary stat and a matching track bonus',()=>{
 assert.equal(primaryStat('demonhunter_devourer'),5);
 const data={season:{droptimizer:{rewardPolicy:{trackBonusIds:{Myth:{331:12853,334:12854}},raidContextBonuses:{13334:'Heroic'}}}}};
 const stats={ilevel:334,strint:189,armor:326,haste_rating:60,mastery_rating:141,stamina:3910};
 const model=itemTooltipModel({line:'head=,id=1,bonus_id=12854/13334',bonusIds:'12853'},data,stats,false,undefined,'str');
 assert.deepEqual(model.stats.map(s=>[s.name,s.inactive]),[['Armor',false],['Strength',false],['Stamina',false],['Haste',false],['Mastery',false],['Intellect',true]]);
 assert.deepEqual(model.upgrade,{name:'Myth',id:12854,level:334,rank:2,max:2});
 assert.equal(model.difficulty,'Heroic');
 assert.equal(itemTooltipModel({bonusIds:'13334'},data,stats,true).difficulty,null);
 assert.equal(itemTooltipModel({line:'head=,id=1,bonus_id=12853'},data,stats).upgrade,undefined);
 const set=itemTooltipSet([{id:1,name:'Helm'},{id:2,name:'Spaulders'},{id:3,name:'Gloves'}],'warrior=Audit\nhead=,id=9\n# hands=,id=3\nshoulders=,id=2','head=,id=1');
 assert.equal(set.count,2);
 assert.deepEqual(set.members.map(member=>member.equipped),[true,true,false]);
});
test('Tooltip keeps empty socket positions and distinguishes gems and enchants from base stats',()=>{
 const item={quality:0,ilvl:300,gems:'10/0/11',enchant:'20',setId:40,line:'head=,id=1,crafted_stats=32/36'};
 const model=itemTooltipModel(item,catalog,{ilevel:334,str:189,haste_rating:61,encoded_item:'id=1,gem_id=10/0/11,enchant_id=20'});
 assert.equal(model.quality,0);assert.equal(model.level,334);assert.deepEqual(model.stats.map(s=>[s.name,s.value]),[['Strength',189],['Haste',61]]);
 assert.equal(model.sockets.length,3);assert.ok(model.sockets[1].empty);assert.equal(model.sockets[2].id,11);assert.equal(model.sockets[2].effect,null);assert.equal(model.sockets[0].effect,'23 Primary Stat');
 assert.equal(model.enchant.name,'Eyes of the Eagle');assert.equal(model.enchant.rank,2);assert.equal(model.enchant.itemId,30);assert.equal(model.craftedStats,'Critical Strike / Haste');assert.equal(model.setName,'Recorded tier set');
});
test('Known sockets, bonus sockets and native encoded gems survive missing imported details',()=>{
 assert.equal(itemTooltipModel({sockets:[14,14,0]},catalog).sockets.length,2);
 assert.equal(itemTooltipModel({bonusIds:'99'},catalog).sockets[0].empty,true);
 const native={encoded_item:'id=1,gem_id=10/0,enchant_id=20'};const model=itemTooltipModel({},catalog,native);assert.equal(model.sockets.length,2);assert.equal(model.enchant.id,'20');
 assert.equal(itemTooltipModel({line:'head=,id=1,gems=20haste'},catalog).gemOverride,'20haste');
 assert.equal(itemTooltipModel({enchant:'21'},{enchantNames:{21:'+$k1 Critical Strike'}}).enchant.name,'Enchant 21');
});
test('Saved report tooltips use recorded stats for unchanged items and legacy slot names only',()=>{
 const profile='warrior=Example\nspec=fury\nshoulder=,id=1\nwrist=,id=2';const stats={ilevel:334,haste_rating:61};
 const job={type:'quick',request:{profile,options:{}},result:{equipment:{shoulders:stats,wrists:stats}}};
 const baseline=reportSetup(job,null,{});assert.deepEqual(baseline.items.map(i=>i.nativeStats),[stats,stats]);
 const changed=reportSetup(job,{overrides:'wrist=,id=3'},{});assert.equal(changed.items[0].nativeStats,stats);assert.equal(changed.items[1].nativeStats,null);
});

test('Only the matching native gear row supplies passive enchant amounts',()=>{
 const row=(slot,ench,details)=>`<tr><th class="left">Local</th><th class="left">${slot}</th><td class="left"><a href="https://www.wowhead.com/item=99?ench=${ench}&amp;ilvl=334">Ring</a></td></tr>`+
  `<tr><th class="left" colspan="2"></th><td class="left small">ilevel: 334, stats: { 326 Armor, +15 Crit }, gems: { +21 Haste }, ${details}</td></tr>`;
 const spell=(id,name)=>`<a href="https://www.wowhead.com/spell=${id}?ilvl=334">${name}</a>`;
 const effects=`<br/>item effects: { equip: ${spell(42,'Example &amp; Wand')}, learn: ${spell(50,'Learned')}, use: ${spell(43,'Example&#39;s Use')}, equip: ${spell(42,'Example &amp; Wand')} }`;
 const html='<div class="player-section gear"><table>'+row('Finger1',20,'enchant: { +1,235 Crit, +5 Vers (eyes_of_the_eagle_2) }'+effects)+
  row('Finger2',21,'enchant: { +16 Haste (other_enchant) }')+row('Back',24,'enchant: proc_spell, temporary_enchant: { +43 Crit }')+'</table></div>';
 const gear={finger1:{ilevel:334,encoded_item:'ring,id=99,enchant_id=20'},finger2:{ilevel:334,encoded_item:'ring,id=99,enchant_id=20'},back:{ilevel:334,encoded_item:'cloak,id=99,enchant_id=24'}};
 const measured=nativeGearDetails(html,gear);
 assert.deepEqual(measured,{finger1:{armor:326,enchantStats:[{name:'Critical Strike',value:1235},{name:'Versatility',value:5}],itemEffects:[{id:42,label:'Equip',name:'Example & Wand'},{id:43,label:'Use',name:"Example's Use"}]},finger2:{armor:326},back:{armor:326}});
 const tooltip=itemTooltipModel({enchant:'20'},catalog,{ilevel:334,crit_rating:15,...measured.finger1});
 assert.deepEqual(tooltip.stats.map(stat=>stat.value),[326,15]);
 assert.deepEqual(tooltip.enchant.stats,measured.finger1.enchantStats);
 assert.deepEqual(tooltip.itemEffects,measured.finger1.itemEffects);
 assert.deepEqual(nativeGearDetails(html,{finger1:{...gear.finger1,ilevel:333}}),{});
});

test('Only equipped baseline tooltips show unambiguous measured effects',()=>{
 const gear={trinket1:{encoded_item:'id=42',ilevel:334,itemEffects:[{id:60}]},trinket2:{encoded_item:'id=43',ilevel:334,itemEffects:[{id:62}]}};
 const player={collected_data:{fight_length:{mean:30}},stats:[{item_id:43,id:61,type:'damage',spell_name:'Measured hit',compound_amount:60000}],buffs:[
  {spell:60,name:'Matched buff',uptime:40},{spell:60,name:'External buff',source:'Another actor',uptime:20},
  {spell:62,name:'Conflicting item link',item:{id:99},uptime:60},
 ]};
 const measured=withItemObservations(gear,player);
 assert.deepEqual(measured.trinket1.itemObservations,[{id:60,kind:'uptime',name:'Matched buff',value:40}]);
 assert.deepEqual(measured.trinket2.itemObservations,[{id:61,kind:'dps',name:'Measured hit',value:2000}]);
 assert.equal(gear.trinket1.itemObservations,undefined);
 const duplicate=withItemObservations({...gear,finger1:gear.trinket2,head:gear.trinket1},player);
 assert.ok(Object.values(duplicate).every(item=>!item.itemObservations));
 const job={type:'topgear',request:{profile:'warrior=Audit\ntrinket1=,id=42\ntrinket2=,id=43'},result:{equipment:measured}};
 assert.equal(itemTooltipModel(reportSetup(job,null,{}).items[0],{},measured.trinket1).itemObservations.length,1);
 const alternate=reportSetup(job,{overrides:'food=disabled'},{}).items[0];
 assert.equal(itemTooltipModel(alternate,{},alternate.nativeStats).itemObservations.length,0);
 assert.deepEqual(alternate.nativeStats.itemEffects,gear.trinket1.itemEffects);
});
