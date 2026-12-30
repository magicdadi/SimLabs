import test from 'node:test';
import assert from 'node:assert/strict';
import {comparisonPlan} from '../src/core/gear.mjs';
import {parseProfile} from '../src/core/profile.mjs';

function fixture(fury){
  const metadata={};
  const item=(tag,slot,id,type,{tier=false,kind='',unique=false,level=334}={})=>{
    metadata[id]={id,name:tag,ilvl:level,invType:type,classId:type===11?4:slot.endsWith('_hand')?2:4,
      subclassId:type===11?0:type===17?1:slot.endsWith('_hand')?0:4,allowableClass:-1,uniqueEquipped:unique,setId:tier?501:null};
    const bonus=kind==='crafted'?',bonus_id=8960':kind==='outdoor'?',bonus_id=13555':'';
    return {tag,slot,id,type,tier,kind,unique,line:`${slot}=,id=${id},ilevel=${level}${bonus}`};
  };
  const ring1=item('equipped-ring-1','finger1',41,11),ring2=item('equipped-ring-2','finger2',42,11);
  const shared=item('shared-ring','finger1',43,11),unique1=item('unique-ring-1','finger1',44,11,{unique:true,level:337}),unique2=item('unique-ring-2','finger2',44,11,{unique:true,level:338});
  const main=item('main','main_hand',51,13),off=item('off','off_hand',52,13),twoHand=item('two-hand','main_hand',53,17);
  const head=item('tier-head','head',61,1,{tier:true}),chest=item('tier-chest','chest',62,5,{tier:true}),legs=item('plain-legs','legs',63,7);
  const craftedHead=item('crafted-head','head',64,1,{kind:'crafted'}),craftedChest=item('crafted-chest','chest',65,5,{kind:'crafted'}),tierLegs=item('tier-legs','legs',66,7,{tier:true});
  const hands=item('plain-hands','hands',67,10),craftedHands=item('crafted-hands','hands',68,10,{kind:'crafted'});
  const back=item('plain-back','back',69,16),outdoorBack=item('outdoor-back','back',70,16,{kind:'outdoor'});
  const feet=item('plain-feet','feet',71,8),outdoorFeet=item('outdoor-feet','feet',72,8,{kind:'outdoor'});
  const empty={tag:'empty',slot:'off_hand',line:'off_hand='};
  const pools={head:[head,craftedHead],chest:[chest,craftedChest],legs:[legs,tierLegs],hands:[hands,craftedHands],
    back:[back,outdoorBack],feet:[feet,outdoorFeet],finger1:[ring1,shared,unique1,unique2],finger2:[ring2,shared,unique1,unique2],
    main_hand:[main,twoHand],off_hand:[off,...(fury?[twoHand]:[]),empty]};
  const baseline=Object.fromEntries(Object.entries(pools).map(([slot,items])=>[slot,items[0].line]));
  const bags=[...new Set(Object.values(pools).flat())].filter(item=>item.id&&!Object.values(baseline).includes(item.line));
  const profile=[fury?'warrior="Audit"\nspec=fury':'deathknight="Audit"\nspec=frost',...Object.values(baseline),'### Gear from Bags',...bags.map(item=>'# '+item.line)].join('\n');
  const byLine=new Map(parseProfile(profile,metadata).items.map(item=>[item.line,item.key]));
  const selection=Object.fromEntries(Object.entries(pools).map(([slot,items])=>[slot,items.filter(item=>fury||item.id).map(item=>item.id?byLine.get(item.line):'empty')]));
  return {profile,metadata,pools,baseline,selection};
}

function bruteForce(pools,baseline,fury){
  const slots=Object.keys(pools);
  const grid=slots.reduce((rows,slot)=>rows.flatMap(row=>pools[slot].map(item=>[...row,item])),[[]]);
  const legal=grid.filter(items=>{
    const worn=items.filter(item=>item.id);
    const main=items[slots.indexOf('main_hand')],off=items[slots.indexOf('off_hand')];
    return (fury||main.type!==17||!off.id)
      &&new Set(worn.map(item=>item.tag)).size===worn.length
      &&worn.filter(item=>item.unique).length<=1
      &&worn.filter(item=>item.tier).length>=2
      &&worn.filter(item=>item.kind==='crafted').length<=2
      &&worn.filter(item=>item.kind==='outdoor').length<=1;
  });
  return legal.map(items=>items.map((item,index)=>`${slots[index]}=${item.line.split('=').slice(1).join('=')}`))
    .filter(lines=>lines.some((line,index)=>line!==baseline[slots[index]]))
    .map(lines=>lines.join('\n')).sort();
}

test('Top Gear matches an exhaustive oracle for paired slots, tier, embellishments and both weapon rules',()=>{
  for(const fury of [false,true]){
    const {profile,metadata,pools,baseline,selection}=fixture(fury);
    const request={type:'topgear',profile,selection,minimumSetBonuses:{501:2}};
    const results=[...comparisonPlan(request,metadata).generate()];
    const expected=bruteForce(pools,baseline,fury);
    assert.equal(expected.length,fury?1319:791);
    const actual=results.map(row=>{
      const replacements=new Map(row.overrides.split('\n').map(line=>[line.split('=')[0],line]));
      for(const item of row.items)assert.equal(item.line,replacements.get(item.slot),`Wrong destination for ${item.name}`);
      return Object.keys(pools).map(slot=>replacements.get(slot)||baseline[slot]).join('\n');
    }).sort();
    assert.deepEqual(actual,expected);
  }
});

test('The effective equipped directive and an empty off hand do not generate phantom setups',()=>{
  const {metadata}=fixture(false);
  const profile='deathknight="Audit"\nspec=frost\nfinger1=,id=41\nfinger1=,id=43\nmain_hand=,id=53\noff_hand=,id=52\noff_hand=';
  const character=parseProfile(profile,metadata);
  assert.deepEqual(character.items.filter(item=>item.section==='Equipped').map(item=>[item.slot,item.id]),[['finger1',43],['main_hand',53]]);
  assert.deepEqual([...comparisonPlan({type:'topgear',profile},metadata).generate()],[]);
  const noOffHand=profile.replace(/\noff_hand=.*$/gm,'')+'\n### Gear from Bags\n# off_hand=,id=52';
  const off=parseProfile(noOffHand,metadata).items.find(item=>item.slot==='off_hand');
  assert.deepEqual([...comparisonPlan({type:'topgear',profile:noOffHand,selection:{off_hand:[off.key]}},metadata).generate()],[]);
});
