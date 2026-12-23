'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {damageEstimate,remainingFactor,collectionDamageValues} = require('../damage-calculator.js');

const base = {
  attack:1000, skillPercent:200, reduction:25,
  values:{
    element:20, rank:10, race:0, size:0, crit:0, crate:0, final:0,
    atkPercent:20, elementAttack:10, range:0, patk:0,
    matkPercent:20, elementMagic:10, smatk:0
  }
};
const check = (actual, expected) => assert.ok(Math.abs(actual-expected)<1e-9, `${actual} should be ${expected}`);

test('physical attack percent is added inside the term for target and element factors', () => {
  const estimate = damageEstimate({...base, mode:'physical'});
  check(estimate.before,3304);
  check(estimate.after,2478);
});

test('magic attack percent multiplies the separate target term', () => {
  const estimate = damageEstimate({...base, mode:'magic'});
  check(estimate.before,3484.8);
  check(estimate.after,2613.6);
});

test('invalid skill or reduction stays unresolved and full reduction produces zero', () => {
  assert.equal(damageEstimate({...base,mode:'magic',skillPercent:null}),null);
  assert.equal(damageEstimate({...base,mode:'magic',reduction:101}),null);
  assert.equal(damageEstimate({...base,mode:'magic',reduction:100}).after,0);
});

test('hell instance and extreme mitigation preserve small remaining damage', () => {
  assert.equal(remainingFactor(99.93),0.0007);
  assert.equal(remainingFactor(99.9999999),1e-9);
  assert.equal(remainingFactor(99.9999999999),1e-12);
  const result = damageEstimate({...base,mode:'magic',reduction:99.9999999999});
  assert.equal(result.after,result.before*1e-12);
  assert.ok(result.after > 0);
});

test('collection bonuses match the attack mode and selected range', () => {
  const totals = new Map([
    ['MATK',100], ['MATK%',10], ['P.ATK',4], ['全階級物理/魔法傷害%',2],
    ['全階級魔法傷害%',5], ['近距離傷害%',3], ['遠距離傷害%',7],
    ['全屬性魔法傷害%',8], ['水屬性魔法傷害%',20], ['技能終傷%',100]
  ]);
  const magic = collectionDamageValues(totals,'magic','');
  assert.equal(magic.attack,100);
  assert.equal(magic.values.matkPercent,10);
  assert.equal(magic.values.patk,0);
  assert.equal(magic.values.rank,7);
  assert.equal(magic.values.elementMagic,8);
  assert.equal(magic.values.final,0);
  const physical = collectionDamageValues(totals,'physical','遠距離');
  assert.equal(physical.values.rank,2);
  assert.equal(physical.values.range,7);
  assert.equal(physical.values.patk,4);
  assert.equal(collectionDamageValues(totals,'physical','').needsRange,true);
});
