'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const {buildPools,rankFilter,rankLabel,exchange,exchangeInputs,exchangeTargets,exchangeTargetIds,exchangeEvidence,exchangeGachaPools}=require('../catalog-gacha.js');

test('target evidence keeps shared pools separate from exchange eligibility',()=>{
 const context={window:{}};
 vm.runInNewContext(readFileSync(path.join(__dirname,'../catalog-reference-data.js'),'utf8'),context);
 const reference=context.window.StarroReferenceIndex.items;
 const audited=[['1001413',12,2],['1001797',10,1],['1001786',5,0],['1001438',6,2],['68768',9,0],
  ['68767',12,2],['1001256',14,3],['1001174',7,2],['24880',4,1],['1270047',2,0]];
 assert.deepEqual(new Set(audited.map(([id])=>id)),new Set(Object.values(exchangeTargetIds)));
 for(const [id,pools,shared] of audited){
  assert.equal(new Set(reference[id].gacha.filter(source=>source.channel==='shop').map(source=>source.boxId)).size,pools);
  const evidence=exchangeEvidence(id,reference);
  assert.equal(evidence.shared.size,shared);
  assert.equal(evidence.listedBossDrop,false);
  assert.equal(evidence.gachaOnly,id==='1001174');
 }
});

test('all ordinary reference pools are indexed by ID and each prize retains its original rank',()=>{
 const context={window:{}};
 vm.runInNewContext(readFileSync(path.join(__dirname,'../catalog-reference-data.js'),'utf8'),context);
 const pools=buildPools(context.window.StarroReferenceIndex.items);
 assert.equal(pools.length,280);
 assert.ok(pools.every(pool=>pool.image.endsWith('/gacha-art/'+pool.id+'.webp')));
 assert.equal(pools.reduce((sum,pool)=>sum+pool.items.length,0),4474);
 assert.equal(pools.filter(pool=>pool.name==='回憶轉蛋').length,2);
 for(const [id,tier] of [['62397','SS'],['62416','SSS']]){
  const pool=pools.find(pool=>pool.id===id);
  assert.equal(pool.items.find(item=>item.name.includes('奇蹟的藍玫瑰')).tier,tier);
  assert.equal(rankFilter(tier),tier);
 }
 assert.ok(pools.every(pool=>pool.type==='商城轉蛋'&&!pool.name.includes('紅利')));
 assert.ok(!pools.some(pool=>['62156','62195','67985'].includes(pool.id)));
 assert.equal(rankLabel(''),'獎級待確認');
 assert.equal(rankFilter(''),'unknown');
});

test('manual pool data supplements the matching ID without guessing rank or probability',()=>{
 const reference={
  123:{itemId:'123',name:'道具甲',image:'test.png',gacha:[
   {boxId:'11',name:'同名轉蛋',channel:'shop',tier:'SSS'},
   {boxId:'12',name:'同名轉蛋',channel:'shop',tier:'SS'},
   {boxId:'13',name:'紅利轉蛋',channel:'bonus',tier:'SS'}
  ]},
  456:{itemId:'456',name:'道具乙',gacha:[{boxId:'11',name:'同名轉蛋',channel:'shop',tier:'S'}]}
 };
 const manual=[
  {id:'11',name:'同名轉蛋',type:'商城轉蛋',items:[{name:'道具甲',rate:'2%'},{name:'道具丙'}]},
  {id:'13',name:'商城誤標測試',type:'商城轉蛋',items:[{name:'道具甲'}]},
  {id:'14',name:'自訂紅利轉蛋',type:'紅利轉蛋',items:[{name:'道具乙'}]}
 ];
 const pools=buildPools(reference,manual);
 assert.equal(pools.length,2);
 const updated=pools.find(pool=>pool.id==='11');
 assert.deepEqual(updated.items.map(({name,tier,rate})=>[name,tier,rate]),[
  ['道具甲','SSS','2%'],['道具乙','S',undefined],['道具丙',undefined,undefined]
 ]);
 assert.equal(pools.find(pool=>pool.id==='12').items[0].tier,'SS');
 assert.equal(reference[123].gacha[0].tier,'SSS');
});

test('exchange counts only full sets of five and keeps the remainder',()=>{
 for(const [quantity,received,remaining] of [[0,0,0],[4,0,4],[5,1,0],[12,2,2]]){
  assert.deepEqual(exchange(quantity),{received,remaining});
 }
 for(const quantity of [NaN,Infinity,1.5,-1,'5',Number.MAX_SAFE_INTEGER+1])assert.equal(exchange(quantity),null);
 const ids=exchangeInputs.flatMap(group=>group.items.map(item=>item[1]));
 assert.equal(ids.length,18);
 assert.equal(new Set(ids).size,18);
 assert.equal(exchangeTargets.length,10);
});


test('all 36 bonus XR pools preserve prize IDs and their source grades',()=>{
 const context={window:{}};
 vm.runInNewContext(readFileSync(path.join(__dirname,'../catalog-reference-data.js'),'utf8'),context);
 const reference=context.window.StarroReferenceIndex.items,pools=buildPools(reference,[],'xr');
 assert.equal(pools.length,36);
 assert.equal(pools.reduce((sum,pool)=>sum+pool.items.length,0),827);
 assert.ok(pools.every(pool=>pool.type==='XR'&&pool.name.startsWith('紅利轉蛋-XR')));
 const latest=pools.find(pool=>pool.id==='62212');
 assert.equal(latest.items.length,23);
 assert.equal(latest.items.find(item=>item.itemId==='50021').tier,'XR');
 assert.equal(latest.items.find(item=>item.itemId==='420270').tier,'UR');
 assert.equal(rankFilter('XR'),'XR');
 assert.equal(rankFilter('UR'),'UR');

 const related=exchangeGachaPools(reference);
 assert.equal(related.length,144);
 assert.ok(related.some(pool=>pool.id==='62433'&&pool.prizes.some(prize=>prize.id==='60480')));
 assert.ok(related.every(pool=>!pool.name.includes('紅利')));
 assert.ok(exchangeGachaPools(reference,'xr').every(pool=>pool.name.startsWith('紅利轉蛋-XR')));
});


test('bonus pool artwork and per-pool prize names use their documented IDs',()=>{
 const context={window:{}};
 vm.runInNewContext(readFileSync(path.join(__dirname,'../catalog-reference-data.js'),'utf8'),context);
 const reference=context.window.StarroReferenceIndex.items;
 const bonus=buildPools(reference,[],'bonus'),xr=buildPools(reference,[],'xr');
 assert.equal(bonus.length,63);
 assert.equal(bonus.reduce((count,pool)=>count+pool.items.length,0),1397);
 assert.ok([...bonus,...xr].every(pool=>pool.image.endsWith('/gacha-art/'+pool.id+'.webp')));
 const prize=buildPools(reference).find(pool=>pool.id==='62433').items.find(item=>item.itemId==='60480');
 assert.equal(prize.name,'影子猛瑪箱子');
 assert.equal(prize.catalogName,'影子神力猛瑪之力箱子');
 const custom=buildPools(reference,[{id:'62397',name:'奇蹟轉蛋',type:'商城轉蛋',image:'https://example.com/pool.webp',items:[]}]);
 assert.equal(custom.find(pool=>pool.id==='62397').image,'https://example.com/pool.webp');
});

test('bonus and XR pools start at edition 1 and keep unnumbered additions last',()=>{
 const context={window:{}};
 vm.runInNewContext(readFileSync(path.join(__dirname,'../catalog-reference-data.js'),'utf8'),context);
 const reference=context.window.StarroReferenceIndex.items;
 const custom={id:'BONUS-TEST',name:'自訂紅利轉蛋',type:'紅利轉蛋',items:[]};
 const edition=pool=>Number(pool.name.normalize('NFKC').match(/\((\d+)\)$/)?.[1]);
 for(const [channel,count] of [['bonus',63],['xr',36]]){
  const pools=buildPools(reference,[custom],channel);
  assert.deepEqual(pools.slice(0,count).map(edition),Array.from({length:count},(_,i)=>i+1));
  assert.equal(pools.length,count+(channel==='bonus'?1:0));
  if(channel==='bonus')assert.equal(pools.at(-1).id,custom.id);
 }
 const related=exchangeGachaPools(reference,'red');
 const channels=['bonus','xr'];
 assert.deepEqual([...new Set(related.map(pool=>pool.channel))],channels);
 for(const channel of channels){
  const editions=related.filter(pool=>pool.channel===channel).map(edition);
  assert.deepEqual(editions,[...editions].sort((a,b)=>a-b));
 }
});
