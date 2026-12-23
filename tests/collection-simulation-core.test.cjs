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
