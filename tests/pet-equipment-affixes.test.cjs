'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {pools,roll,immunityTargets,anyImmunityProbability} = require('../pet-equipment-affixes.js');

test('pet equipment pools match the three in-game panels and their conditional weights', () => {
  assert.deepEqual(pools.map(({rows,totalWeight})=>[rows.length,totalWeight]),[[23,23],[30,45],[23,230]]);
  assert.deepEqual(pools.map(({chance})=>chance),[1,0.51,0.11]);
  assert.equal((pools[1].chance*pools[2].chance*100).toFixed(2),'5.61');
  const odds = pools.map(({rows,totalWeight}) =>
    [...new Set(rows.map(row=>(row[4]/totalWeight*100).toFixed(2)))].sort()
  );
  assert.deepEqual(odds,[['4.35'],['2.22','4.44'],['0.87','1.30','2.17','6.52']]);
  assert.deepEqual(pools[2].rows.find(row=>row[0]==='技能冷卻時間減少'),['技能冷卻時間減少',100,300,'ms',2]);
});

test('the third pet affix requires the second and limits use in-game values', () => {
  const boundedRoll = (...values) => roll(()=>{
    assert.ok(values.length,'unexpected extra probability roll');
    return values.shift();
  });
  assert.deepEqual(boundedRoll(0,0,0.51),[{index:0,name:'STR',value:1,unit:''}]);
  assert.equal(boundedRoll(0,0,0.5,0,0,0.11).length,2);
  assert.deepEqual(boundedRoll(0.99,0.99,0.5,0.99,0.99,0.1,0.99).map(row=>[row.name,row.value]),[
    ['首領類怪物的魔法防禦率忽視',65],['無視所有種族魔法抗性',65],['免疫地獄之權能效果',null]
  ]);
});

test('immunity expectations use unconditional probability per activator', () => {
  assert.deepEqual(immunityTargets.map(({index,name})=>[index,name]),[
    [20,'免疫曼陀羅魔花的尖叫效果'],[21,'免疫魔力凍結效果'],[22,'免疫地獄之權能效果']
  ]);
  for(const {probability} of immunityTargets){
    assert.equal((probability*100).toFixed(5),'0.07317');
    assert.equal((1/probability).toFixed(2),'1366.61');
  }
  assert.equal((anyImmunityProbability*100).toFixed(5),'0.21952');
  assert.equal((1/anyImmunityProbability).toFixed(2),'455.54');
});
