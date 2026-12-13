'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readPlanner,planRoutes,planTarget}=require('../catalog-exchange-planner.js');
const {confirmedExchanges}=require('../catalog-gacha.js');
const inputs=[['精靈王冠','19019'],['基米的胸針[1]','32237'],['死亡女巫的寶箱','60779','波士O']];

test('shortest route prefers available stock and re-evaluates the requested goal',()=>{
 const data=readPlanner('精靈王冠 | 1\n#32237 | 5\n纖維 | 30',
  '19019 | 2 | 布 | 4\n布 | 2 | 纖維 | 3',inputs);
 const one=planRoutes(inputs,1n,data);
 assert.equal(one.best.id,'32237');
 assert.equal(one.best.batches,0n);
 const two=planRoutes(inputs,2n,data);
 assert.equal(two.best.id,'19019');
 assert.equal(two.needed,10n);
 assert.deepEqual(two.best.steps,[
  {id:'布',batches:10n,produced:20n},
  {id:'19019',batches:5n,produced:10n}
 ]);
 assert.equal(two.best.craftable,10n);
 assert.equal(two.best.exchanges,2n);
 assert.equal(two.best.remainder,1n);
});

test('shared ingredients are counted once and report the exact shortage',()=>{
 const data=readPlanner('礦石 | 24','精靈王冠 | 1 | 甲 | 1 | 乙 | 1\n甲 | 1 | 礦石 | 2\n乙 | 1 | 礦石 | 3',inputs);
 const plan=planRoutes(inputs,1n,data);
 const row=plan.rows.find(route=>route.id==='19019');
 assert.equal(plan.best,null);
 assert.equal(row.craftable,4n);
 assert.deepEqual([...row.missing],[['礦石',1n]]);
 assert.equal(row.batches,15n);
 assert.equal(row.steps.at(-1).id,'19019');
});

test('batches and exact item IDs account for holdings without inventing recipes',()=>{
 const data=readPlanner('20940 | 25\n基米的胸針 [1] | 3',
  '精靈王冠 | 2 | 暗紫之翼 [1] | 5',inputs,[['暗紫之翼 [1]','20940']]);
 const plan=planRoutes(inputs,1n,data);
 assert.equal(plan.best.id,'19019');
 assert.equal(plan.best.batches,3n);
 assert.equal(plan.best.available,10n);
 assert.equal(plan.rows.find(route=>route.id==='32237').missing.get('32237'),2n);
 assert.equal(plan.rows.find(route=>route.id==='60779').craftable,0n);
});

test('quantities remain exact beyond floating point integer precision',()=>{
 const data=readPlanner('布 | 9007199254740993','19019 | 5 | 布 | 1',inputs);
 const plan=planRoutes(inputs,9007199254740993n,data);
 assert.equal(plan.best.available,45035996273704965n);
 assert.equal(plan.best.batches,9007199254740993n);
});

test('incomplete recipes, cycles and a prohibited one-slot chain are rejected',()=>{
 assert.throws(()=>readPlanner('精靈王冠 | -3','',inputs),/非負整數/);
 assert.throws(()=>readPlanner('','精靈王冠 | 1 | 材料',inputs),/配方第 1 行/);
 assert.throws(()=>readPlanner('','60779 | 1 | 封印的鎖鏈［1］ | 5',inputs),/不可兌換/);
 const cycle=readPlanner('','精靈王冠 | 1 | 甲 | 1\n甲 | 1 | 19019 | 1',inputs);
 assert.throws(()=>planRoutes(inputs,1n,cycle),/配方有循環/);
});


test('the confirmed box and cloak conversions consume stock at each stage',()=>{
 const available=[['生體研究頭飾箱','100547'],['思念者斗篷','480024']];
 const plan=(stock,qty=1n)=>planRoutes([available[1]],qty,
  readPlanner(stock,'',available,[],confirmedExchanges));
 const exact=plan('100547 | 25');
 assert.equal(exact.best.id,'480024');
 assert.equal(exact.best.batches,5n);
 assert.equal(exact.best.exchanges,1n);
 assert.deepEqual(exact.best.steps,[{id:'480024',batches:5n,produced:5n}]);
 assert.deepEqual([...plan('100547 | 24').rows[0].missing],[['100547',1n]]);
 const mixed=plan('思念斗篷 | 3\n100547 | 10');
 assert.equal(mixed.best.batches,2n);
 assert.deepEqual(mixed.best.steps,[{id:'480024',batches:2n,produced:2n}]);
 assert.equal(plan('思念斗篷 | 5').best.batches,0n);
 assert.equal(plan('100547 | 50',2n).best.exchanges,2n);
});

test('stored custom rules cannot silently change the confirmed conversion',()=>{
 const available=[['生體研究頭飾箱','100547'],['思念者斗篷','480024']];
 const data=readPlanner('100547 | 4','思念斗篷 | 1 | 100547 | 1',available,[],confirmedExchanges);
 assert.deepEqual(data.replaced,['思念者斗篷']);
 assert.equal(data.recipes.get('480024').exchange,true);
 assert.equal(data.recipes.get('480024').materials.get('100547'),5n);
});


test('a target recipe follows its specific input and reports a shortage',()=>{
 const data=readPlanner('測試波士箱 | 9\n曙光之心 | 2',
  '1001413 | 1 | 測試波士箱 | 5',inputs,[['曙光之心','1001413']]);
 const id=data.identify('曙光之心');
 assert.equal(id,'1001413');
 const plan=planTarget(id,2n,data);
 assert.equal(plan.owned,2n);
 assert.equal(plan.craftable,1n);
 assert.equal(plan.ready,false);
 assert.deepEqual([...plan.missing],[['測試波士箱',1n]]);
 assert.equal(planTarget(id,1n,data).ready,true);
 assert.equal(planTarget('60779',1n,data),null);
});
