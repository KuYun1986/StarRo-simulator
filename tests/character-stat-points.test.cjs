'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {summarize,traitPanel,baseMatk} = require('../character-stat-points.js');

test('Lv.285 retains the original basic budget and increases the fourth-job trait budget',()=>{
  for(const [level,basic,trait] of [[1,100,0],[199,4116,0],[200,4151,7],[205,4151,26],[275,4151,292],[285,4151,330]]){
    const result=summarize({level});
    assert.equal(result.stats.BLV,level);
    assert.deepEqual(result.basic,{available:basic,used:0,remaining:basic});
    assert.deepEqual(result.trait,{available:trait,used:0,remaining:trait});
    assert.equal(result.valid,true);
  }
  assert.equal(summarize({}).stats.BLV,285);
});

test('basic stat costs, per-stat caps and separate budgets control plan validity',()=>{
  assert.equal(summarize({STR:101,POW:110}).basic.used-summarize({STR:100}).basic.used,16);
  assert.equal(summarize({POW:110,SPL:110,CON:110}).trait.remaining,0);
  assert.equal(summarize({POW:110,SPL:110,CON:110,CRT:1}).valid,false);
  assert.equal(summarize({STR:130,AGI:130,VIT:130}).valid,false);
  assert.equal(summarize({level:199,SPL:1}).valid,false);
  for(const profile of [{level:286},{level:0},{POW:111},{STR:0},{INT:2.5}])assert.equal(summarize(profile).validFields,false);
});

test('derived traits apply floors after adding equipment or collection stats',()=>{
  assert.deepEqual(traitPanel({POW:10,STA:7,WIS:8,SPL:11,CON:9,CRT:8},{POW:2,STA:2,CON:1}),{
    ATK:60,MATK:55,'P.ATK':6,'S.MATK':5,'C.RATE':2,RES:24,MRES:18,'H.PLUS':8,HIT:20,FLEE:20
  });
});

test('base MATK uses INT, DEX, LUK and Base Lv. before adding SPL',()=>{
  assert.equal(baseMatk({BLV:285,INT:124,DEX:120,LUK:120},{INT:3,DEX:4}),325);
});
