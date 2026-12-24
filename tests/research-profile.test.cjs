'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const profile = require('../research-profile.js');
const loadout = require('../damage-loadout-effects.js');

function memory(values={}){
  const data = new Map(Object.entries(values));
  return {
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key)
  };
}

const draft = {current:{intelligence:2,agility:5},target:{intelligence:5},notes:{
  intelligence:{levels:{1:{combat:[['INT',4]]},2:{combat:[['INT',20],['MATK',100]]},5:{combat:[['INT',55]]}}}
}};

test('legacy research drafts and their research data survive saves and backups',()=>{
  const source = memory({[profile.draftKey]:JSON.stringify(draft)});
  assert.deepEqual(profile.bundle(source),{version:1,draft});
  assert.equal(source.getItem(profile.savedKey),null);
  const writes = new Map();
  profile.addBundleWrites(source,writes,{version:1,saved:draft});
  profile.applyWrites(source,writes);
  assert.deepEqual(profile.bundle(source),{version:1,draft,saved:draft});
  profile.restorePrevious(source);
  assert.deepEqual(profile.bundle(source),{version:1,draft});
  profile.restorePrevious(source);
  assert.deepEqual(profile.bundle(source),{version:1,draft,saved:draft});
  assert.throws(()=>profile.addBundleWrites(source,new Map(),{version:1,draft:{}}),/格式/);
});

test('combat effects come from the exact current level and preserve unknown levels',()=>{
  const stats = profile.combat(draft);
  assert.equal(stats.learned,2);
  assert.deepEqual(stats.unknown,['敏捷 Lv.5']);
  assert.deepEqual(stats.effects.map(({name,value})=>[name,value]),[['INT',20],['MATK',100]]);
  const effects = loadout.battleBuffs({researchEffects:stats.effects}).effects;
  const evaluated = loadout.evaluateEffects(effects,{mode:'magic'});
  assert.equal(evaluated.skill.get('INT'),20);
  assert.equal(evaluated.panel.get('matk'),100);
  assert.equal(loadout.buffedAspd({base:192,flat:1,delay:0,potion:0}),193);
});

test('cloud recovery can replace an unreadable draft without losing its raw backup',()=>{
  const source = memory({[profile.draftKey]:'{invalid',[profile.savedKey]:JSON.stringify(draft)});
  assert.throws(()=>profile.bundle(source),/無法讀取/);
  assert.deepEqual(profile.bundle(source,{skipUnreadable:true}),{version:1,saved:draft});
  const writes = new Map();
  profile.addBundleWrites(source,writes,{version:1,draft});
  profile.applyWrites(source,writes);
  assert.deepEqual(profile.bundle(source),{version:1,draft,saved:draft});
  assert.equal(JSON.parse(source.getItem(profile.recoveryKey))[profile.draftKey],'{invalid');
});
