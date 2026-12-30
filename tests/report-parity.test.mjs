import test from 'node:test';
import assert from 'node:assert/strict';
import {buildInput,normalizeOptions} from '../src/core/profile.mjs';
import {simulationDefaults} from '../src/core/encounter.mjs';

const actor='warrior="Example"\nlevel=90\nspec=fury';
test('New forms and generated profiles use the reference Quick Sim precision and timing',()=>{
  for(const options of [simulationDefaults(),normalizeOptions()]){
    assert.equal(options.targetError,0.05);
    assert.equal(options.iterations,100000);
    for(const type of ['quick','topgear','droptimizer','statweights']){
      const lines=buildInput(actor,options,type).split('\n');
      for(const setting of ['iterations=100000','target_error=0.05','queue_lag=0','queue_lag_stddev=0','optimize_expressions=1'])
        assert.ok(lines.includes(setting),type+' '+setting);
      assert.equal(lines.includes('single_actor_batch=1'),type==='quick');
    }
  }
});
test('Multi-player, Advanced and custom precision keep their intended behavior',()=>{
  assert.doesNotMatch(buildInput(actor+'\ncopy=Second'),/single_actor_batch/);
  assert.equal(buildInput(actor,{},'advanced'),actor);
  const input=buildInput(actor,{iterations:123,targetError:0,extraOptions:'queue_lag=0.02'});
  assert.match(input,/iterations=123\ntarget_error=0\n/);
  assert.ok(input.lastIndexOf('queue_lag=0.02')>input.indexOf('queue_lag=0\n'));
});
