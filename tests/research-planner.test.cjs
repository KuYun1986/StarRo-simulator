'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {items,levelDetails,byId,speedAtLevel,plan} = require('../research-planner.js');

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

test('突破合併完整前置，已完成的等級不再排程',()=>{
  assert.equal(items.length,59);
  const missing = plan({withBreakthrough:true});
  assert.equal(missing.ancestor.size,10);
  assert.equal(missing.targets.get('development'),3);
  assert.equal(missing.targets.get('grade'),5);
  assert.equal(missing.stepCount,45);
  assert.equal(missing.unknownTime,0);
  assert.equal(missing.nominal,115205);
  assert.deepEqual(missing.steps.slice(-5).map(step=>step.id),Array(5).fill('breakthrough'));
  assert.deepEqual(missing.steps.slice(-5).map(step=>step.startingSpeed),[15,25,35,45,55]);
  const completed = plan({current:{drop:5,cart:5,grade:5},target:{breakthrough:5},initialSpeed:25});
  assert.equal(completed.stepCount,5);
  assert.equal(completed.unknownTime,0);
  assert.equal(completed.unknownMaterials,0);
  assert.deepEqual(completed.steps.map(step=>step.startingSpeed),[25,35,45,55,65]);
  assert.deepEqual(completed.messages,[]);
});

test('三種研發速度合計目前加成，升級只在完成後增加一級的差額',()=>{
  const current = {development:4,breakthrough:5,specialization:5,treasure:3,duration:3};
  const result = plan({current,target:{development:5,enhance:1}});
  assert.equal(result.startingSpeed,145);
  assert.deepEqual(result.steps.map(({id,startingSpeed})=>[id,startingSpeed]),[['development',145],['enhance',150]]);
  assert.equal(result.steps[1].duration,2);
  assert.equal(plan({current,target:{enhance:1},initialSpeed:25}).startingSpeed,25);
  assert.equal(speedAtLevel(byId.get('development'),5,{development:{levels:{1:{speed:10}}}}),30);
  assert.equal(speedAtLevel(byId.get('specialization'),5),75);
  assert.equal(levelDetails(byId.get('specialization'),5).minutes,768*60);
});

test('工廠分階前置、材料與未確認的等級分別保存',()=>{
  const factories = ['coinFactory','gameFactory','refineFactory','cardFactory','gemFactory'];
  assert.deepEqual(byId.get('specialization').requirements,[['adventure',5],...factories.map(id=>[id,3])]);
  for(const id of factories){
    assert.deepEqual(byId.get(id).requirements,[['poringFactory',1]]);
    assert.equal(levelDetails(byId.get(id),10).minutes,240*60);
  }
  for(const [id,prerequisite] of [
    ['pointFactory','coinFactory'],['gachaFactory','gameFactory'],['petFactory','refineFactory'],
    ['cardCarving','cardFactory'],['gemProcessing','gemFactory']
  ])assert.deepEqual(byId.get(id).requirements,[[prerequisite,5]]);
  assert.deepEqual(levelDetails(byId.get('gachaFactory'),1).materials,[['轉蛋兌換券',200],['工廠經營許可證',1]]);
  assert.deepEqual(levelDetails(byId.get('refineFactory'),8).materials,[['鐵匠的神乎其技',7500]]);
  assert.deepEqual(levelDetails(byId.get('gemProcessing'),5).materials,[['UR寶石碎片',160]]);
  for(const id of ['cardCarving','gemProcessing']){
    const item=byId.get(id);
    assert.equal(item.max,10);
    const sixth=levelDetails(item,6);
    assert.equal(sixth.minutes,null);
    assert.equal(sixth.materials,null);
    assert.equal(sixth.utility,null);
  }
  const partial=plan({current:{refineFactory:5},target:{petFactory:1}});
  assert.equal(partial.unknownMaterials,1);
  assert.equal(partial.materialTotals.get('寵物硬幣'),1000);
  assert.match(partial.steps[0].materialNote,/工廠經營許可證數量待確認/);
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
  assert.equal(levelDetails(byId.get('magic'),4).minutes,120);
  assert.equal(levelDetails(byId.get('magic'),6).minutes,null);
});

test('戰鬥科技有完整逐級資料與樹狀前置',()=>{
  const confirmed = items.filter(item=>item.combatPerLevel);
  assert.equal(confirmed.length,29);
  for(const item of confirmed){
    assert.equal(item.max,item.times.length);
    assert.ok(item.times.every(minutes=>Number.isSafeInteger(minutes)&&minutes>0));
    const [stat,amount] = item.combatPerLevel;
    assert.deepEqual(levelDetails(item,item.max).combat,[[stat,Number((amount*item.max).toFixed(2))]]);
  }
  assert.deepEqual(byId.get('physical').times,[15,30,60,120,240]);
  assert.deepEqual(byId.get('vitality').requirements,[['physical',3],['magic',3]]);
  assert.deepEqual(byId.get('all').requirements.map(([id])=>id),['strength','agility','vitality','intelligence','dexterity','luck']);
  assert.deepEqual(byId.get('cooldown').times.map(minutes=>minutes/60),[10,20,40,80,160]);
  const fourth = ['pow','sta','wis','spl','con','crt'];
  for(const id of fourth){
    const item = byId.get(id);
    assert.equal(item.max,10);
    assert.deepEqual(item.requirements,[['cooldown',5]]);
    assert.deepEqual(item.times.map(minutes=>minutes/60),[12,24,48,72,96,120,144,168,192,216]);
  }
  assert.deepEqual(byId.get('traits').requirements,fourth.map(id=>[id,5]));
  const result = plan({target:{specialCrit:1,specialPhysical:1,specialMagic:1}});
  assert.equal(result.unknownTime,0);
  assert.equal(result.uncertain.size,0);
  assert.equal(result.requiredCharacterLevel,250);
  assert.equal(result.targets.get('enhance'),1);
  assert.equal(result.targets.get('cooldown'),5);
  assert.deepEqual(result.steps.slice(-3).map(step=>step.id),['specialCrit','specialPhysical','specialMagic']);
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
