'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const profile = require('../research-profile.js');
const loadout = require('../damage-loadout-effects.js');
const pointBuffs = require('../damage-point-buffs.js');

test('saved support research discounts manual buffs and fills the remaining budget with eligible attack buffs',()=>{
  const {buffDiscount} = profile.combat({current:{support:5},target:{support:10},notes:{}});
  assert.equal(buffDiscount,25);
  const selected = new Map([[2,null],[60,null]]);
  const input = {selected,vip:new Set(['gold']),mode:'magic',element:'neutral',budget:110,discount:buffDiscount,automatic:true};
  const result = pointBuffs.selection(input);
  assert.deepEqual(result.active.map(choice=>[choice.name,choice.price,choice.automatic]),[
    ['加速術',3.75,false],['奧丁的祝福',75,false],['奧丁之神力',26.25,true]
  ]);
  assert.equal(result.remaining,5);
  assert.equal(selected.size,2);
  assert.equal(pointBuffs.selection({...input,budget:75}).overBudget,true);
  assert.equal(pointBuffs.selection({...input,automatic:false}).spent,78.75);
  const withoutGold = pointBuffs.selection({...input,vip:new Set()});
  assert.deepEqual(withoutGold.active.map(choice=>choice.name),['加速術']);
  assert.deepEqual(pointBuffs.selection({...input,selected:new Map()}).active.map(choice=>choice.name),
    ['奧丁的祝福','奧丁之神力']);
});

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
  const factoryDraft = {...draft,factoryCounts:{coinFactory:0,gemFactory:2}};
  assert.deepEqual(profile.parse(JSON.stringify(factoryDraft)),factoryDraft);
  assert.throws(()=>profile.parse(JSON.stringify({...draft,factoryCounts:{gemFactory:-1}})),/格式/);
});

test('combat effects come from the exact current level and preserve unknown levels',()=>{
  const stats = profile.combat(draft);
  assert.equal(stats.learned,2);
  assert.deepEqual(stats.unknown,[]);
  assert.deepEqual(stats.effects.map(({name,value})=>[name,value]),[['AGI',10],['INT',20],['MATK',100]]);
  assert.deepEqual(profile.combat({current:{development:1},notes:{}}).unknown,[]);
  assert.deepEqual(profile.combat({current:{productivity:1},notes:{}}).unknown,['生產力 Lv.1']);
  const effects = loadout.battleBuffs({researchEffects:stats.effects}).effects;
  const evaluated = loadout.evaluateEffects(effects,{mode:'magic'});
  assert.equal(evaluated.skill.get('INT'),20);
  assert.equal(evaluated.panel.get('matk'),100);
  assert.equal(loadout.buffedAspd({base:192,flat:1,delay:0,potion:0}),193);
});

test('遊戲科技總加成套用正確傷害乘區、攻速及技能冷卻',()=>{
  const tech = profile.combat({current:{
    physical:4,magic:5,shortWeapon:5,longWeapon:10,powerMagic:10,
    critical:5,accuracy:5,healing:5,criticalDamage:10,aspd:10,delay:5,cooldown:3,
    pow:5,traits:3,specialCrit:10,specialPhysical:10,specialMagic:10
  },notes:{}});
  assert.deepEqual(tech.unknown,[]);
  const buffs = loadout.battleBuffs({researchEffects:tech.effects});
  assert.equal(buffs.delay,20);
  assert.equal(loadout.buffedAspd({base:180,delay:buffs.delay,potion:0}),183);
  const melee = loadout.evaluateEffects(buffs.effects,{mode:'physical',attackRange:'近距離'});
  assert.equal(melee.panel.get('atk'),80);
  assert.equal(melee.panel.get('range'),15);
  assert.equal(melee.panel.get('crit'),20);
  assert.equal(melee.panel.get('ASPD%'),20);
  assert.equal(melee.panel.get('ASPD'),undefined);
  assert.equal(melee.panel.get('技能後延遲%'),-5);
  assert.equal(melee.panel.get('全技能冷卻秒'),-0.06);
  assert.equal(melee.panel.get('HIT'),50);
  assert.equal(melee.panel.get('CRI'),10);
  assert.equal(melee.panel.get('治癒量%'),25);
  assert.equal(melee.panel.get('crate'),20);
  assert.equal(melee.panel.get('patk'),30);
  assert.equal(melee.skill.get('POW'),10);
  assert.equal(melee.skill.get('全特殊屬性'),6);
  const ranged = loadout.evaluateEffects(buffs.effects,{mode:'physical',attackRange:'遠距離'});
  assert.equal(ranged.panel.get('range'),30);
  const magic = loadout.evaluateEffects(buffs.effects,{mode:'magic'});
  assert.equal(magic.panel.get('matk'),100);
  assert.equal(magic.panel.get('elementMagic'),30);
  assert.equal(magic.panel.get('smatk'),30);
  assert.equal(profile.combat({current:{magic:99},notes:{}}).effects[0].value,100);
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
