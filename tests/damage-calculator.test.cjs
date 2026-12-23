'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {damageEstimate} = require('../damage-calculator.js');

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
