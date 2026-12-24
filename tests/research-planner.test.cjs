'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {items,levelDetails,byId,plan} = require('../research-planner.js');

test('突破合併必要前置，已完成的等級不再排程',()=>{
  assert.equal(items.length,59);
  const missing = plan({withBreakthrough:true});
  assert.deepEqual([...missing.ancestor],['drop','cart','grade']);
  assert.equal(missing.stepCount,20);
  assert.equal(missing.unknownTime,15);
  assert.equal(missing.nominal,44640);
  assert.deepEqual(missing.steps.slice(-5).map(step=>step.id),Array(5).fill('breakthrough'));
  const completed = plan({current:{drop:5,cart:5,grade:5},target:{breakthrough:5},initialSpeed:25});
  assert.equal(completed.stepCount,5);
  assert.equal(completed.unknownTime,0);
  assert.equal(completed.unknownMaterials,0);
  assert.equal(completed.actual,35712);
  assert.equal(completed.messages.length,0);
});

test('速度升級完成後才加快後續步驟，材料可累計',()=>{
  const notes = {
    development:{requirements:[],levels:{1:{minutes:60,speed:20,materials:[['測試材料',2]]}}},
    strength:{requirements:[],levels:{1:{materials:[['測試材料',3]]}}}
  };
  const result = plan({target:{strength:1,development:1},notes});
  assert.deepEqual(result.steps.map(step=>step.id),['development','strength']);
  assert.deepEqual(result.steps.map(step=>step.startingSpeed),[0,20]);
  assert.equal(result.nominal,120);
  assert.equal(result.actual,110);
  assert.equal(result.materialTotals.get('測試材料'),5);
  assert.equal(levelDetails(byId.get('magic'),3).minutes,60);
  assert.equal(levelDetails(byId.get('magic'),4).minutes,null);
});

test('循環前置顯示問題，已符合的需求可直接略過',()=>{
  const notes = {magic:{requirements:[['physical',1]]},physical:{requirements:[['magic',1]]}};
  const blocked = plan({target:{magic:2},notes});
  assert.equal(blocked.steps.length,0);
  assert.match(blocked.messages[0],/形成循環/);
  const permitted = plan({current:{magic:1},target:{magic:2},notes});
  assert.deepEqual(permitted.steps.map(step=>step.id),['physical','magic']);
  assert.deepEqual(permitted.messages,[]);
});
