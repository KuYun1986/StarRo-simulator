'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {items,levelDetails,byId,speedAtLevel,speedPlanTargets,plan,recommendAcceleration,availableLevels,recordCurrentLevels,factoryDailyProduction,factoryClaimTotals} = require('../research-planner.js');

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

test('記錄特殊屬性目前 Lv.1 會補齊多層必要前置且保留較高等級',()=>{
  const before = {pow:8,magic:5,development:2};
  const {current,raised} = recordCurrentLevels(before,{traits:1});
  assert.deepEqual(before,{pow:8,magic:5,development:2});
  for(const id of ['sta','wis','spl','con','crt','cooldown','criticalDamage','aspd','delay','all',
    'shortWeapon','longWeapon','powerMagic','strength','agility','vitality','intelligence','dexterity','luck']){
    assert.equal(current[id],5,id);
  }
  assert.equal(current.enhance,1);
  assert.equal(current.physical,3);
  assert.equal(current.traits,1);
  assert.equal(current.pow,8);
  assert.equal(current.magic,5);
  assert.equal(current.development,2);
  assert.ok(raised.has('cooldown'));
  assert.equal(raised.has('traits'),false);
  assert.deepEqual(recordCurrentLevels(current,{traits:0}).current,{...current,traits:0});
});

test('目前等級自動完成可跨分類，遇到循環或超上限則停止',()=>{
  const current = recordCurrentLevels({}, {specialization:1}).current;
  assert.equal(current.adventure,5);
  assert.equal(current.poringFactory,1);
  assert.equal(current.breakthrough,5);
  assert.equal(current.development,3);
  assert.equal(current.productivity,1);
  for(const id of ['coinFactory','gameFactory','refineFactory','cardFactory','gemFactory']){
    assert.equal(current[id],3,id);
  }
  assert.throws(()=>recordCurrentLevels({}, {physical:1},{
    physical:{requirements:[['magic',1]]},magic:{requirements:[['physical',1]]}
  }),/循環/);
  assert.throws(()=>recordCurrentLevels({}, {physical:1},{physical:{requirements:[['magic',7]]}}),/超過已知上限/);
});

test('等級選單依最高等級，未知上限保留既有與自填級數',()=>{
  assert.deepEqual(availableLevels(byId.get('traits')),[0,1,2,3,4,5]);
  assert.deepEqual(availableLevels(byId.get('enhance'),{enhance:12},{enhance:5},{
    enhance:{levels:{3:{minutes:10},12:{minutes:30}}}
  }),[0,1,3,5,12]);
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

test('單選研發階段會依序完成所選及更前面的滿級目標',()=>{
  assert.deepEqual([...speedPlanTargets('development')],[['development',5]]);
  assert.deepEqual([...speedPlanTargets('breakthrough')],[['development',5],['breakthrough',5]]);
  assert.deepEqual([...speedPlanTargets('specialization')],[['development',5],['breakthrough',5],['specialization',5]]);
  const current = {development:4,breakthrough:4,treasure:3,duration:3,drop:5,cart:5,grade:5,
    adventure:5,coinFactory:3,gameFactory:3,refineFactory:3,cardFactory:3,gemFactory:3};
  // Even with a shorter custom breakthrough time, planned stages retain their order.
  const notes = {breakthrough:{levels:{5:{minutes:1}}}};
  const result=plan({current,notes,speedPlan:'specialization'});
  assert.deepEqual(result.steps.slice(0,3).map(({id,level})=>[id,level]),[
    ['development',5],['breakthrough',5],['specialization',1]
  ]);
  assert.equal(result.steps.at(-1).level,5);
  assert.equal(current.development,4);
  assert.equal(plan({speedPlan:''}).stepCount,0);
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

test('工廠分階前置、材料與五級加工上限',()=>{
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
    assert.equal(item.max,5);
    assert.deepEqual(availableLevels(item,{[id]:6},{[id]:10}),[0,1,2,3,4,5]);
    const route=plan({current:{[item.requirements[0][0]]:5},target:{[id]:10}});
    assert.deepEqual(route.steps.map(step=>step.level),[1,2,3,4,5]);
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

test('每日工廠清單使用目前等級與每小時產量，另列升級機率',()=>{
  assert.ok(factoryDailyProduction({}).every(factory=>factory.level===0 && factory.amount===0));
  const outputs = factoryDailyProduction({
    coinFactory:10,gameFactory:10,refineFactory:10,cardFactory:10,gemFactory:10,
    pointFactory:5,gachaFactory:5,petFactory:5,cardCarving:5,gemProcessing:6
  });
  assert.deepEqual(outputs.map(({id,amount})=>[id,amount]),[
    ['coinFactory',1200000000],['gameFactory',720],['refineFactory',240],['cardFactory',480],
    ['gemFactory',240],['pointFactory',1200],['gachaFactory',120],['petFactory',120]
  ]);
  const carving=outputs.find(output=>output.id==='cardFactory');
  assert.deepEqual(carving.upgrade,{level:5,item:'王牌硬幣',chance:5,expected:24});
  assert.equal(carving.chances.length,5);
  const gems=outputs.find(output=>output.id==='gemFactory');
  assert.equal(gems.amount,240);
  assert.deepEqual(gems.upgrade,{level:5,item:'UR(1) 寶箱',chance:0.1,expected:0.24});
  assert.equal(gems.chances.length,5);
  assert.equal(gems.chances[0].expected,0.048);
  assert.equal(gems.chances[4].expected,0.24);
  assert.equal(factoryDailyProduction({}).find(output=>output.id==='gemFactory').chances[4].expected,0);
  assert.equal(levelDetails(byId.get('cardFactory'),10).utility,'每 60 分鐘獲得卡片硬幣 × 20');
  assert.equal(factoryDailyProduction({coinFactory:1})[0].amount,120000000);
});

test('領取預估合計多座工廠的基本產量及額外獎品期望值',()=>{
  const current={coinFactory:10,refineFactory:5,cardFactory:10,cardCarving:5,gemFactory:10,gemProcessing:5,petFactory:5};
  const factories = factoryDailyProduction(current,{coinFactory:0,refineFactory:2,cardFactory:3,cardCarving:2,gemFactory:10,gemProcessing:5,petFactory:2});
  const totals = factoryClaimTotals(factories);
  assert.deepEqual([...totals.items],[['精煉工廠代幣',240],['卡片硬幣',1440],['寶石工廠代幣',2400],['寵物工廠代幣',240]]);
  assert.deepEqual([...totals.bonuses],[['王牌硬幣',48],['UR(1) 寶箱',1.2]]);
  const excluded = factoryClaimTotals(factoryDailyProduction(current,{gemFactory:10,gemProcessing:0}));
  assert.equal(excluded.items.get('寶石工廠代幣'),2400);
  assert.equal(excluded.bonuses.has('UR(1) 寶箱'),false);
  assert.equal(factoryDailyProduction(current).find(factory=>factory.id==='coinFactory').count,1);
  const legacy = factoryDailyProduction({...current,gemProcessing:6},{gemFactory:201,gemProcessing:201})
    .find(factory=>factory.id==='gemFactory');
  assert.equal(legacy.count,200);
  assert.equal(legacy.upgradeCount,200);
  assert.equal(legacy.amount,48000);
  assert.equal(legacy.upgrade.expected,48);
  const gem = factoryDailyProduction(current,{gemFactory:3,gemProcessing:5}).find(factory=>factory.id==='gemFactory');
  assert.equal(gem.upgradeCount,3);
  assert.equal(gem.upgradeDraws,720);
});

test('點數、轉蛋與寵物工廠按各自的開啟數量產出',()=>{
  for(const [child,parent,amount] of [
    ['pointFactory','coinFactory',6000],['gachaFactory','gameFactory',600],['petFactory','refineFactory',600]
  ]){
    const current = {[parent]:10,[child]:5};
    const factory = factoryDailyProduction(current,{[parent]:10,[child]:5}).find(row=>row.id===child);
    assert.equal(factory.countLimit,10);
    assert.equal(factory.count,5);
    assert.equal(factory.amount,amount);
    assert.equal(factoryDailyProduction(current,{[parent]:3,[child]:5}).find(row=>row.id===child).count,3);
    assert.equal(factoryDailyProduction(current,{[parent]:0,[child]:5}).find(row=>row.id===child).amount,0);
  }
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

test('冷卻 Lv.5 會比較含加速前置的總耗時，從零推薦研發科技 Lv.5',()=>{
  const target = {cooldown:5};
  const input = {target};
  const direct = plan(input);
  const {route,minutesSaved,extra} = recommendAcceleration(input,direct);
  assert.deepEqual(target,{cooldown:5});
  assert.equal(byId.get('development').name,'研發科技');
  assert.equal(direct.actual,214655);
  assert.deepEqual(extra,[{id:'development',name:'研發科技',level:5}]);
  assert.equal(route.targets.get('treasure'),3);
  assert.equal(route.targets.get('duration'),3);
  const lastSpeed = route.steps.findIndex(step=>step.id==='development'&&step.level===5);
  const firstCooling = route.steps.findIndex(step=>step.id==='cooldown');
  assert.ok(lastSpeed>=0 && firstCooling>lastSpeed);
  assert.equal(route.steps[firstCooling].startingSpeed,25);
  assert.ok(Math.abs(route.actual-182728.4127611519)<1e-7);
  assert.ok(Math.abs(minutesSaved/1440-22.1712411381)<1e-7);
  assert.equal(route.steps.at(-1).cumulative,route.actual);
});

test('加速路線只推薦值得升的級數，未知耗時不產生結論',()=>{
  const current = {criticalDamage:5,aspd:5,delay:5,treasure:3,duration:3,productivity:1};
  const short = recommendAcceleration({target:{enhance:1}});
  assert.equal(short.route,null);
  const medium = recommendAcceleration({current,target:{cooldown:5}});
  assert.deepEqual(medium.extra,[{id:'development',name:'研發科技',level:1}]);
  assert.ok(medium.minutesSaved>0);
  assert.equal(recommendAcceleration({target:{enhance:2}}),null);
  assert.equal(recommendAcceleration({current,target:{cooldown:5,development:1}}).route,null);
});

test('可比較本級不加速、但會解鎖下一級速度的路線',()=>{
  const current = {criticalDamage:5,aspd:5,delay:5,treasure:3,duration:3,productivity:1};
  const notes = {development:{levels:{1:{minutes:5,speed:0},2:{minutes:5,speed:20}}}};
  const suggested = recommendAcceleration({current,target:{cooldown:5},notes});
  assert.deepEqual(suggested.extra.map(({id,level})=>[id,level]),[['development',2]]);
  assert.deepEqual(suggested.route.steps.slice(0,3).map(({id,level,startingSpeed})=>[id,level,startingSpeed]),[
    ['development',1,0],['development',2,0],['cooldown',1,20]
  ]);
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
