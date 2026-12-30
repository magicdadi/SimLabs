import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateCharacterImport,saveImportedCharacter} from '../src/core/character-import.mjs';
const profile=readFileSync('resources/examples/warrior.simc','utf8');
test('Character import distinguishes wrong inputs, malformed exports and valid single-character text',()=>{
 for(const [text,pattern] of [['',/complete/],['https://worldofwarcraft.com/character/test',/web link/],['{"sim":{}}',/JSON/],['C0AexampleTalentString',/No player/],['warrior=',/name is missing/],['warrior=""',/name is missing/],[profile+'\nwarrior=Second\n',/exactly one/],[profile+'\0',/null byte/]]){const value=validateCharacterImport(text);assert.equal(value.valid,false,text.slice(0,80));assert.match(value.error,pattern);}
 const value=validateCharacterImport(profile+'\n### Gear from Bags\n# finger1=,id=249621\n### Weekly Reward Choices\n# finger1=,id=249622\n');assert.equal(value.valid,true);assert.equal(value.summary.equipped,16);assert.equal(value.summary.bags,1);assert.equal(value.summary.vault,1);
 assert.equal(validateCharacterImport('# EXAMPLE FIXTURE — not live\n'+profile).example,true);const minimal=validateCharacterImport('warrior=Minimal\n');assert.equal(minimal.valid,true);assert.ok(minimal.warnings.some(w=>w.includes('specialization')));assert.ok(minimal.warnings.some(w=>w.includes('equipped')));
});
test('Saved snapshots preserve exact text, update matching identities and keep different specs and realms',()=>{
 const text=profile+'\n# Preserve a future valid directive\nfuture_option=keep_me\nregion=eu\nserver=Test Realm\n';let saved=saveImportedCharacter([],{text},{},100);assert.equal(saved.character.text,text);const id=saved.character.id;
 saved=saveImportedCharacter(saved.characters,{text:text.replace('Test Realm','test_realm')},{},200);assert.equal(saved.characters.length,1);assert.equal(saved.character.id,id);assert.equal(saved.character.savedAt,200);
 saved=saveImportedCharacter(saved.characters,{text:text.replace('spec=fury','spec=arms')},{},300);assert.equal(saved.characters.length,2);saved=saveImportedCharacter(saved.characters,{text:text.replace('Test Realm','Another Realm')},{},400);assert.equal(saved.characters.length,3);
 const before=structuredClone(saved.characters);assert.throws(()=>saveImportedCharacter(saved.characters,{text:'broken',id}),/No player/);assert.deepEqual(saved.characters,before);
});
