'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const life = require('../life-cycle-equipment.js');
const index = require('../data/twro-equipment-index.json').items;
const descriptions = require('../data/twro-equipment-descriptions.json');

test('life-cycle boots map the full Taiwan item series to job and version',()=>{
  const ids = Object.keys(index).filter(id=>/^生命循環戰靴(?:II)?\(/.test(index[id][0]));
  assert.equal(ids.length,36);
  assert.deepEqual(Object.keys(life.boots),ids);
  for(const [job,pair] of Object.entries(life.byJob)){
    assert.equal(pair.length,2);
    for(const [version,id] of pair.entries()){
      const boot = life.boots[id];
      assert.ok(boot.jobs.includes(job));
      assert.equal(boot.version,version ? 'II' : 'I（原版）');
      assert.ok(descriptions[id].includes('「循環徽章:'+boot.season+'」'));
      assert.ok(descriptions[id].includes('「'+boot.stellar+'」'));
      assert.match(descriptions[id],new RegExp('對首領階級對象的'+boot.type+'傷害\\+'+boot.boss+'%'));
    }
  }
  assert.deepEqual(life.byJob['禁咒魔導士'],['470405','470406']);
  assert.equal(life.boots['470405'].skill,'凍僵術');
  assert.match(life.boots['470406'].skill,/^神秘幻滅/);
});

test('boot combinations require the matching cape and both correct accessories',()=>{
  const original = life.boots['470405'];
  const variant = life.boots['470406'];
  const loadout = {cape:'480351',badge:'490485',stellar:'490136'};
  const originalSets = life.bootSets(original,loadout);
  assert.deepEqual(originalSets.map(set=>set.active),[true,true,true]);
  assert.deepEqual(originalSets[0].effects[1],
    ['全技能冷卻',-4,'秒',{skills:['凍僵術'],mode:'magic'}]);
  assert.deepEqual(life.bootSets(variant,loadout)[0].effects[2],
    ['神秘幻滅、靈魂連擊',15,'%',{skills:['神秘幻滅','靈魂連擊'],mode:'magic'}]);
  assert.deepEqual(life.bootSets(variant,{...loadout,stellar:'490135'}).map(set=>set.active),[true,true,false]);
  assert.deepEqual(life.bootSets(variant,{...loadout,badge:'490486'}).map(set=>set.active),[false,true,false]);
  assert.deepEqual(life.bootSets(variant,{...loadout,cape:'480350'}).map(set=>set.active),[true,false,false]);
  assert.equal(life.accessoryId('飾品左','循環徽章 : 秋'),loadout.badge);
  assert.equal(life.accessoryId('飾品右','循環徽章：秋'),'');
  assert.ok(life.capeBadgeSet(loadout.cape,loadout.badge));
  assert.equal(life.capeBadgeSet(loadout.cape,'490486'),null);
});

test('Star Soul tiers apply both flat attacks and unlock race damage at level four',()=>{
  assert.deepEqual(life.starSoul,[[10,0],[20,0],[30,0],[50,5],[60,7],[70,9],[100,15]]);
  assert.deepEqual(life.starSoulEffects(0),[]);
  assert.deepEqual(life.starSoulEffects('3'),[['ATK',30,''],['MATK',30,'']]);
  assert.deepEqual(life.starSoulEffects('7'),[
    ['ATK',100,''],['MATK',100,''],['全種族物理傷害',15,'%'],['全種族魔法傷害',15,'%']
  ]);
});
