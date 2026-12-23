'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const needle = require('../auction-needle-data.js');

test('auction needle slot chances, weights and expected attempts match the game panels',()=>{
  const model = needle.model();
  assert.deepEqual(model.pools.map(({chance,total,entries})=>[chance,total,entries.length]),[
    [1,23,23],[0.5,45,30],[0.1,504,24]
  ]);
  const [first,second,third] = model.pools;
  const percent = pool=>pool.entries.map(({weight})=>(weight/pool.total*100).toFixed(2));
  assert.deepEqual(new Set(percent(first)),new Set(['4.35']));
  assert.deepEqual(percent(second),[...Array(15).fill('4.44'),...Array(15).fill('2.22')]);
  const expectedCounts = {'5.95':14,'3.97':2,'1.98':2,'0.79':1,'1.19':3,'0.20':2};
  for(const [rate,count] of Object.entries(expectedCounts))assert.equal(percent(third).filter(odds=>odds===rate).length,count);
  assert.equal(1/model.specialChance,5040);
  assert.equal(needle.model({specialMagicRate:.1,specialBuffRate:.1}).specialChance,model.specialChance);
});

test('auction needle rolls gate the third entry and choose exactly one weighted outcome',()=>{
  const model = needle.model();
  const roll = (...draws)=>{
    let index=0;
    const lines=needle.roll(model,()=>{
      assert.ok(index<draws.length,'unexpected extra random draw');
      return draws[index++];
    });
    assert.equal(index,draws.length);
    return lines;
  };
  assert.equal(roll(0,0,.5).length,1);
  assert.equal(roll(0,0,0,29.5/45,0,.1)[1].name,'技能的後延遲減少');
  assert.equal(roll(0,0,0,30.5/45,0,.1)[1].name,'對首領類魔物的物理攻擊增加');
  for(const [position,name] of [[502.5,needle.specialMagic],[503.5,needle.specialBuff]]){
    assert.deepEqual(roll(0,0,0,0,0,0,position/504)[2],{name,value:null,unit:''});
  }
  const third=model.pools[2];
  for(const [name,value] of [['移動速度',25],['誘導攻擊',10],['減少物理反射傷害',15],['減少魔法反射傷害',15]]){
    const index=third.entries.findIndex(({row})=>row[0]===name);
    const start=third.entries.slice(0,index).reduce((sum,{weight})=>sum+weight,0);
    assert.equal(roll(0,0,0,0,0,0,(start+.5)/504,0)[2].value,value);
  }
});

test('auction needle retains explicit custom ranges and migrates earlier factory settings',()=>{
  const oldMinimums={'移動速度':5,'誘導攻擊':0,'減少物理反射傷害':5,'減少魔法反射傷害':5};
  const legacy = needle.defaults[2].slice(0,-2).map(([name,min,max,unit])=>[name,oldMinimums[name]??min,max,unit]);
  assert.deepEqual(needle.pool(3,{pool3:legacy}),needle.defaults[2]);
  const model=needle.model({pool3:[['移動速度',41,60,'%',5]],specialMagicRate:0,specialBuffRate:2});
  assert.equal(model.pools[2].entries[0].row[1],41);
  assert.equal(model.specialChance,.001);
  assert.equal(needle.model({secondRate:0}).specialChance,0);
});
