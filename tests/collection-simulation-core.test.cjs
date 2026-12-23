const test=require('node:test');const assert=require('node:assert/strict');const sim=require('../collection-simulation-core.js');
test('selected effects and duplicate slots follow simulator rules',()=>{
 const rows=[{group:'普通收藏',row:1,name:'A',slot:3,required:['A','B','C'],effect:'STR+2、ATK+5%'},{group:'普通收藏',row:2,name:'B',slot:2,required:['B','D'],effect:'STR+3，當基礎VIT達到100時ATK+10%'},{group:'特殊收藏',row:3,name:'C',slot:2,required:['A'],effect:'MATK+4'},{group:'特殊收藏',row:4,name:'D',slot:1,required:['E'],effect:'ATK+99'}];
 const result=sim.calculate(rows,new Set(['普通收藏|1|A','普通收藏|2|B','特殊收藏|3|C']));
 assert.equal(result.count,3);assert.equal(result.normal,4);assert.equal(result.special,2);assert.equal(result.saved,1);
 const map=new Map(result.entries);assert.equal(map.get('STR'),5);assert.equal(map.get('ATK%'),5);assert.equal(map.get('MATK'),4);assert.equal(map.get('ATK'),undefined);assert.equal(result.conditions.length,1);
});

test('JRO usage follows the awarded effect rather than a shared trigger',()=>{
 const collection=(row,name,effect)=>({group:'特殊收藏',row,name,effect});
 assert.equal(sim.jroCollectionUsage(collection(30,'星座之印的力量','物理/魔法命中時觸發P.ATK+50%')),'physical');
 assert.equal(sim.jroCollectionUsage(collection(34,'星座之印的魔力','物理/魔法命中時觸發S.MATK+50%')),'magic');
 assert.equal(sim.jroCollectionUsage(collection(69,'影子華麗金屬光芒','C.RATE+1%')),'common');
 assert.equal(sim.jroCollectionUsage(collection(1001,'(JRO)原初武器','內容暫無')),null);
 assert.equal(sim.jroCollectionUsage(collection(930100,'自訂測試','物理/魔法攻擊時有機會觸發S.MATK+20%')),'magic');
 assert.equal(sim.jroCollectionUsage({group:'普通收藏',row:1,name:'普通',effect:'MATK+20%'}),null);
});

test('support JRO collections belong to common, including mixed bonuses and physical hit triggers',()=>{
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
 ])assert.equal(sim.jroCollectionUsage(entry),'common',entry.name);
 assert.equal(sim.jroCollectionUsage(item(160,'米古爾組合','普通物理攻擊時，有1%機率施放「靈魂連擊」Lv.3。')),'physical');
});
