const test=require('node:test');const assert=require('node:assert/strict');const sim=require('../collection-simulation-core.js');

test('common collection details distinguish broad damage, stats, critical damage and defenses',()=>{
 const tags=effect=>sim.collectionCommonEffects({effect});
 assert.deepEqual(tags('技能終傷+1%、ALLState+2、暴擊傷害+5%、C.RATE+3。'),
   new Set(['generalDamage','allStats','criticalDamage','criticalRate']));
 assert.deepEqual(tags('每精煉+2時，物理/魔法傷害+2%。四轉特殊屬性ALL+1。'),new Set(['generalDamage','allTraits']));
 assert.deepEqual(tags('受到全屬性魔物的物理/魔法傷害-5%、受到暴擊傷害-10%。'),new Set(['defense']));
 assert.ok(!tags('全屬性魔法傷害+1%。').has('allStats'));
 assert.deepEqual(tags('可使用「傳送」。'),new Set(['other']));
});
test('selected effects and duplicate slots follow simulator rules',()=>{
 const rows=[{group:'普通收藏',row:1,name:'A',slot:3,required:['A','B','C'],effect:'STR+2、ATK+5%'},{group:'普通收藏',row:2,name:'B',slot:2,required:['B','D'],effect:'STR+3，當基礎VIT達到100時ATK+10%'},{group:'特殊收藏',row:3,name:'C',slot:2,required:['A'],effect:'MATK+4'},{group:'特殊收藏',row:4,name:'D',slot:1,required:['E'],effect:'ATK+99'}];
 const result=sim.calculate(rows,new Set(['普通收藏|1|A','普通收藏|2|B','特殊收藏|3|C']));
 assert.equal(result.count,3);assert.equal(result.normal,4);assert.equal(result.special,2);assert.equal(result.saved,1);
 const map=new Map(result.entries);assert.equal(map.get('STR'),5);assert.equal(map.get('ATK%'),5);assert.equal(map.get('MATK'),4);assert.equal(map.get('ATK'),undefined);assert.equal(result.conditions.length,1);
});

test('collection purposes follow awarded effects and can overlap',()=>{
 const collection=(row,name,effect)=>({group:'特殊收藏',row,name,effect});
 assert.deepEqual(sim.collectionUsageTags(collection(30,'星座之印的力量','物理/魔法命中時觸發P.ATK+50%')),new Set(['physical','melee','ranged']));
 assert.deepEqual(sim.collectionUsageTags(collection(34,'星座之印的魔力','物理/魔法命中時觸發S.MATK+50%')),new Set(['magic']));
 assert.deepEqual(sim.collectionUsageTags(collection(69,'影子華麗金屬光芒','C.RATE+1%')),new Set(['common']));
 assert.equal(sim.collectionUsageTags(collection(1001,'(JRO)原初武器','內容暫無')).size,0);
 assert.deepEqual(sim.collectionUsageTags({group:'普通收藏',effect:'P.ATK/S.MATK+2，技能冷卻時間-0.05秒。'}),
  new Set(['physical','melee','ranged','magic','common','cooldown']));
 assert.deepEqual(sim.collectionUsageTags({group:'普通收藏',effect:'遠距離物理攻擊時，ATK+20、技能後延遲-2%。'}),
  new Set(['physical','ranged','common']));
 assert.deepEqual(sim.collectionUsageTags({group:'普通收藏',effect:'DEX+0.5、遠距離傷害+2%。'}),
  new Set(['common','physical','ranged']));
});

test('JRO support remains usable and range-specific rewards keep their own tags',()=>{
 const item=(row,name,effect)=>({group:'特殊收藏',row,name,effect});
 for(const entry of [
  item(124,'古代塔奧群組合','物理攻擊命中時，有1%的機率施展「偷竊」Lv.2。'),
  item(125,'不祥烏龜組合','DEF+10﹑MDEF+3，全屬性魔法傷害+2%。'),
  item(129,'甦醒水晶龍組合','STR+2﹑VIT+2。'),
  item(156,'青冠龍組合','ASPD+1、MaxHP+2%、遠距離物理攻擊+2%。'),
  item(175,'封印MVP組合(2)','減少物理反射傷害1%。'),
  item(176,'封印MVP組合(3)','減少魔法反射傷害1%。'),
  item(930101,'自訂輔助','DEF+10，全屬性魔法傷害+2%。'),
  item(930102,'自訂反射防禦','減少魔法反射傷害1%。')
 ])assert.ok(sim.collectionUsageTags(entry).has('common'),entry.name);
 assert.deepEqual(sim.collectionUsageTags(item(160,'米古爾組合','普通物理攻擊時，有1%機率施放「靈魂連擊」Lv.3。')),
  new Set(['physical','melee','ranged']));
 assert.deepEqual(sim.collectionUsageTags(item(156,'青冠龍組合','ASPD+1、MaxHP+2%、遠距離物理攻擊+2%。')),
  new Set(['common','physical','ranged']));
 assert.deepEqual(sim.collectionUsageTags(item(20,'侵蝕世界的詛咒','ASPD+1，技能冷卻-0.1秒，技能後延遲-3%。')),
  new Set(['common','cooldown']));
 assert.deepEqual(sim.collectionUsageTags(item(122,'吉特巴組合','受到近/遠/魔法傷害-1%。')),new Set(['common']));
});
