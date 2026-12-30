import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {engineItems} from '../scripts/vendor/engine-items.mjs';
import {selectItemMetadata,requestUsesPtr} from '../src/core/item-catalog.mjs';
import {searchEquipment,itemSearchSlots,searchedItem} from '../src/core/item-search.mjs';
import {SimulationService} from '../src/core/service.mjs';
const json=path=>JSON.parse(readFileSync(path,'utf8')),live=json('resources/data/items.json'),delta=json('resources/data/items-ptr.json'),ptr=selectItemMetadata(live,delta,true),manifest=json('resources/engine/manifest.json');
test('Every generated live/PTR item matches the installed catalog fields with no missing IDs',()=>{
 for(const [mode,selected]of [['',live],['_ptr',ptr]]){const source=engineItems(readFileSync(`upstream/simc/engine/dbc/generated/item_data${mode}.inc`,'utf8'));assert.equal(Object.keys(selected).length,Object.keys(source).length);for(const [id,item]of Object.entries(source))for(const [key,value]of Object.entries(item))assert.deepEqual(selected[id][key],value,`${mode||'live'} item ${id}: ${key}`);}
 assert.equal(selectItemMetadata(live,delta,false),live);assert.ok(Object.values(delta.overrides).some(i=>i.ptrOnly));assert.equal(live[281753],undefined);assert.equal(ptr[281753].name,"Slaughterfiend's Cruel Shackles");
});
test('Catalog selection honors effective mode and searches names/IDs/pagination across representative armor classes',()=>{
 assert.equal(requestUsesPtr({options:{ptr:true,extraOptions:'ptr=0'}}),false);assert.equal(requestUsesPtr({options:{extraOptions:'ptr=1'}}),true);
 const characters=[{class:'warrior',spec:'fury'},{class:'mage',spec:'fire'},{class:'hunter',spec:'marksmanship'},{class:'druid',spec:'balance'}];
 for(const character of characters){const item=Object.values(delta.overrides).find(i=>i.ptrOnly&&itemSearchSlots(i,character).length);assert.ok(item);assert.equal(searchEquipment(live,{query:String(item.id),character}).total,0);assert.equal(searchEquipment(ptr,{query:String(item.id),character}).total,1);}
 const fixtures={1:{id:1,name:'Épée of the Lab',classId:2,invType:13,subclassId:7}};assert.equal(searchEquipment(fixtures,{query:'epee',onlyUsable:false}).total,1);
});
test('A PTR-only search item runs through actual PTR planning and native stats inspection',async()=>{
 const resourcesDir=resolve('resources'),profile=readFileSync(join(resourcesDir,'examples/warrior.simc'),'utf8'),service=new SimulationService({dataDir:resolve('.test-output/ptr-catalog-'+Date.now()),resourcesDir,getEngine:()=>({...manifest,path:join(resourcesDir,'engine',manifest.entrypoint)}),getSettings:()=>({threads:1,maxJobs:1,batchSize:25,timeoutMinutes:2})});
 try{const definition=ptr[282506],spec={itemId:definition.id,ptr:true,slot:'trinket1',ilvl:331,seasonalOnly:true,token:'ptr-trinket'};const character=service.parseProfile(profile,{ptr:true}),item=searchedItem(character,spec,service.metadataFor({options:{ptr:true}}),service.catalog);const created=await service.submit({type:'topgear',profile,options:{ptr:true,iterations:3,targetError:0,fightLength:3,threads:1},craftedItems:[spec],selection:{trinket1:[item.key]}});let job;for(let n=0;n<1200;n++){job=service.getJob(created.id);if(['completed','failed'].includes(job.status)&&job.duration!=null)break;await new Promise(r=>setTimeout(r,25));}assert.equal(job.status,'completed',job.error);assert.equal(job.result.comparisons.length,1);const resolved=await service.inspectGear(profile,item.line,true);assert.match(resolved.gear.trinket1.encoded_item,/id=282506/);assert.equal(resolved.gear.trinket1.ilevel,331);assert.equal(service.metadataFor({options:{ptr:false}})[282506],undefined);
 }finally{await service.shutdown();}
});
