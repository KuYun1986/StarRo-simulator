'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {summarize,traitPanel,baseMatk,bounds} = require('../character-stat-points.js');
const {readStats,wordsByRow} = require('../character-stat-screenshot.js');

test('reads the example total of thirteen base values before gear bonuses',()=>{
  const lines=['Base Lv. 285','Job Lv. 65','Str 1 +44  2 Atk 489 +736','Agi 108+47',
    'Vit 4 +48','Int 124 +72','Dex 120 +66','Luk 120 +53','Pow 0 +56',
    'Sta 0 +61','Wis 0 +76','Spl 120 +121','Con 90 +73','Crt 120 +61'];
  const {stats,missing}=readStats(lines,bounds);
  assert.deepEqual(stats,{level:285,STR:1,AGI:108,VIT:4,INT:124,DEX:120,LUK:120,POW:0,STA:0,WIS:0,SPL:120,CON:90,CRT:120});
  assert.deepEqual(missing,[]);
  assert.equal(summarize(stats).valid,true);
});

test('pairs stat labels to their own OCR row and discards conflicting or out-of-range values',()=>{
  const word=(text,x,y)=>({text,bbox:{x0:x,y0:y,y1:y+15}});
  const separated=[
    {words:[word('SPL',10,60),word('INT',10,32),word('STR',10,6)]},
    {words:[word('141',44,60),word('118',44,32),word('I',44,6),word('+44',70,7)]}
  ];
  const lines=wordsByRow([{paragraphs:[{lines:separated}]}]);
  const {stats,missing}=readStats([...lines,'INT 128 +32','Job Lv. 65'],bounds);
  assert.deepEqual(stats,{STR:1});
  assert.ok(missing.includes('SPL') && missing.includes('INT') && missing.includes('level'));
});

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
  for(const profile of [{level:286},{level:0},{POW:121},{STR:0},{INT:2.5}])assert.equal(summarize(profile).validFields,false);
});

test('derived traits apply floors after adding equipment or collection stats',()=>{
  assert.deepEqual(traitPanel({POW:10,STA:7,WIS:8,SPL:11,CON:9,CRT:8},{POW:2,STA:2,CON:1}),{
    ATK:60,MATK:55,'P.ATK':6,'S.MATK':5,'C.RATE':2,RES:24,MRES:18,'H.PLUS':8,HIT:20,FLEE:20
  });
});

test('base MATK uses INT, DEX, LUK and Base Lv. before adding SPL',()=>{
  assert.equal(baseMatk({BLV:285,INT:124,DEX:120,LUK:120},{INT:3,DEX:4}),325);
});
