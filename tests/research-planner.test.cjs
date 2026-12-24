'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {items,levelDetails,byId,plan} = require('../research-planner.js');

test('強化與生產力需要角色 250 等，兩項各五分鐘依序完成',()=>{
  for(const id of ['enhance','productivity']){
    const item = byId.get(id);
    assert.equal(item.characterLevel,250);
    assert.equal(levelDetails(item,1).minutes,5);
  }
  const result = plan({target:{enhance:1,productivity:1}});
  assert.equal(result.requiredCharacterLevel,250);
  assert.equal(result.uncertain.size,0);
  assert.deepEqual(result.steps.map(({duration,cumulative})=>[duration,cumulative]),[[5,5],[5,10]]);
  assert.equal(result.actual,10);
  assert.equal(plan({current:{enhance:1},target:{enhance:1}}).requiredCharacterLevel,0);
});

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
