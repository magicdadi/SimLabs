import test from'node:test';import assert from'node:assert/strict';import{explainSimulationError}from'../src/core/simulation-error.mjs';
test('Engine errors identify the failed profileset, player and consumable',()=>{
 const raw="Profileset 'Set 2': Player 'ExampleWarrior': Action 'food' (0): Invalid consumable 'missing_food' with expression ''.: Unable to find consumable.";
 const e=explainSimulationError(raw);assert.equal(e.category,'consumable');assert.equal(e.subject,'missing_food');assert.equal(e.profile,'Set 2');assert.equal(e.player,'ExampleWarrior');assert.equal(e.raw,raw);
});
test('Recovery advice distinguishes runes, items, instructions and infrastructure',()=>{
 for(const[raw,category]of [["Unable to find expansion talent '136814'.",'rune'],['Unable to decode item id=999999','item'],["Action 'unknown_spell': invalid action at line 42",'directive'],['Simulation timed out','timeout'],['ENOENT: missing executable','engine-missing'],['Unexpected failure','engine']])assert.equal(explainSimulationError(raw).category,category);
 assert.equal(explainSimulationError('Parse error at line 42').line,42);
});
