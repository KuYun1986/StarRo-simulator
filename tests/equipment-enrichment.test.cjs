'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const test=require('node:test');
const vm=require('node:vm');
const official=require('../starro-official-equipment.js');
const helper=require('../starro-equipment-enrichment.js');
const sets=require('../gear-set-rules.js');
const status=require('../gear-effect-status.js');
const {evaluateEffects}=require('../damage-loadout-effects.js');
const lifeCycle=require('../life-cycle-equipment.js');
const reference=vm.runInNewContext(fs.readFileSync(require.resolve('../front-gear-reference.js'),'utf8')+'\nSTARRO_FRONT_REFERENCE;',{});
const rules=sets.create(reference,lifeCycle);

const builder=require('../tools/build-gear-supplement.cjs');
const shared=require('../gear-reference.js');
const snapshot=(file,key)=>vm.runInNewContext(fs.readFileSync(require.resolve('../'+file+'.js'),'utf8')+'\n'+key);
const extra=snapshot('gear-supplement','STARRO_GEAR_SUPPLEMENT');
const full=shared.create(reference,snapshot('damage-weapon-reference','STARRO_DAMAGE_WEAPONS'),
  snapshot('damage-shoe-enchants','STARRO_DAMAGE_SHOE_ENCHANTS'),lifeCycle,extra);
const combined=sets.create(full,lifeCycle);
const matches=(...ids)=>combined.match(new Map(ids.map(id=>[String(id),id]))).filter(rule=>!rule.missing.length);

test('圖鑑及試算使用同一批可重建的固定版規則，不把條件段落當常駐',()=>{
 assert.equal(JSON.stringify(builder.build())===JSON.stringify(extra),true);
 const testText='MATK+8。\n精煉每+3時，ATK+10。\n搭配「配件」時，\nATK+80。\n[D階級] S.MATK+2。';
 assert.deepEqual(builder.read(testText).rows,[['MATK',8,''],['ATK',10,'',{step:3}],['S.MATK',2,'',{grade:'D'}]]);
 assert.deepEqual(builder.read('精煉+9時，\nMATK+80。\nATK+100。\n精煉+11時，ATK+5%。').rows,
   [['ATK',5,'%',{min:11}]]);
 assert.equal(extra.gear[400401],undefined);
 for(const text of ['攻擊時有機率觸發，\nMATK+80。','受到物理攻擊時，\nATK+40。','搭配某卡時，ATK+100。','當職業為盜賊時，STR+100。']){
   assert.deepEqual(builder.read(text).rows,[]);
 }
 for(const id of Object.keys(extra.upgrades)){
   const [,,meta,rows]=full.gear[id];
   if(meta.MATK)assert.ok(!rows.some(([key,n,unit,rule])=>key==='MATK' && !unit && !rule && n===meta.MATK));
 }
 assert.equal(full.cards[300371][1],'飾品左');
 assert.equal(full.cards[300175][1],'飾品右');
 assert.equal(full.gear[491106][2].slot,'飾品左');
 assert.ok(full.gear[450173][3].some(([key,n,,rule])=>key==='S.MATK' && n===2 && rule.grade==='A' && rule.step===4));
 assert.equal(full.gear[640037][3].filter(([,,,r])=>r?.skills?.includes('冰刃斬')).reduce((n,row)=>n+row[1],0),30);
});

test('擴充的單件與跨部位搭配都能反查組件，缺件不結算，同組不重複',()=>{
 const seen=new Set();
 for(const rule of combined.all){
   assert.ok(!seen.has(rule.title),rule.title);
   seen.add(rule.title);
   const ids=rule.pieces.map(p=>p.ids[0]);
   assert.equal(matches(...ids).filter(r=>r.title===rule.title).length,1,rule.title);
   for(const part of rule.pieces){
     assert.ok(part.label,rule.title);
     assert.ok(!matches(...ids.filter(id=>!part.ids.includes(id))).some(r=>r.title===rule.title));
   }
 }
 for(const [parts,rows] of full.extraSets){
   for(const part of parts){
     for(const id of part.ids||[part])assert.ok(full.gear[id] || full.cards[id],String(id));
   }
   for(const [name,value,unit,r] of rows){
     assert.ok(require('../damage-loadout-effects.js').destination({name,value,unit,elements:r?.elements,
       ruleName:r?.skills && unit==='%'?'特定技能增傷':undefined}),name);
   }
 }
 assert.equal(matches(4608,4609,4608)[0].effects[0][1],15);
 assert.equal(matches(27384,27385)[0].effects[0][1],5);
 assert.equal(matches(27384,4609).length,0);
 assert.equal(matches(460185,300175)[0].effects[0][1],25);
 assert.equal(matches(450294,4658)[0].effects[0][1],100);
 assert.equal(matches(450294,470463).length,1);
 assert.equal(matches(640011,22238)[0].effects[0][1],10);
 const extraDamage=matches(640049,400535)[0].effects.find(row=>row[3]?.gradeSlots);
 assert.equal(extraDamage[3].grade,'A');
 assert.equal(extraDamage[3].refineSlots.join('、'),'武器、頭上');
 assert.equal(matches(640049,400529).length,0);
});

test('掉寶逐件與套裝分開，讀各自精煉及評級，聖誕變身有獨立觸發條件',()=>{
 const rows=(...ids)=>[...ids.flatMap(id=>full.gear[id][3]),...matches(...ids).flatMap(rule=>rule.effects)].filter(row=>row[0]==='掉寶率');
 assert.equal(rows(400368).length,0);
 assert.equal(rows(491106)[0][3].grade,'A');
 const set=rows(491106,490443,400368);
 assert.equal(set.length,3);
 assert.equal(set.find(r=>r[3].refineSlot==='頭上')[1],1);
 assert.equal(set.find(r=>r[3].refineSlot==='飾品左')[1],2);
 assert.equal(rows(22101).length,0);
 assert.equal(rows(22101,19118).length,2);
 assert.equal(rows(470330).find(row=>row[3]?.trigger)[3].min,13);
 assert.equal(rows(1270164,1270167).length,2);
 assert.equal(rows(1270164,1270165).find(row=>row[1]===3)[3].min,20);
 const fortune=shared.fortune.map(([id])=>id);
 assert.equal(rows(...fortune.slice(1)).length,0);
 assert.equal(rows(...fortune)[0][3].min,40);
 const pending=status.preview(full,'491106',combined);
 assert.ok(pending.some(part=>part.rows.some(row=>row.label==='掉寶率 +2%' && row.status==='blocked')));
});

test('潘利爾卡片固定詠唱只取一次，不受全形括號影響',()=>{
 const fixed=id=>{const [name,value,unit]=reference.cards[id][2].find(([label])=>label.startsWith('固定詠唱'));
  return {name,value,unit};
 };
 const {panel,results}=evaluateEffects([fixed(4456),fixed(4556),fixed(4556)],{mode:'magic'});
 assert.equal(panel.get('nonStackingFixedCast'),-70);
 assert.equal(results.filter(e=>e.note==='已套用').length,1);
 assert.equal(results[1].note,'已套用');
});

test('套裝每個組件都有可查編號，缺一件不生效，所有組件只結算一次',()=>{
 const {items}=require('../data/twro-equipment-index.json');
 for(const rule of rules.all){
  const worn=new Map();
  for(const part of rule.pieces){
   assert.ok(part.label,rule.title);
   for(const id of part.ids){
    assert.ok(reference.cards[id] || reference.gear[id] || lifeCycle.gear[id] || items[id],id+' '+rule.title);
   }
   worn.set(part.ids[0],part.label);
  }
  const active=()=>rules.match(worn).filter(row=>row.title===rule.title && !row.missing.length);
  assert.equal(active().length,1,rule.title);
  for(const [id,label] of Array.from(worn)){
   worn.delete(id);
   assert.equal(active().length,0,rule.title+' 缺 '+label);
   worn.set(id,label);
  }
 }
});

test('冰晶與黯淡冰晶分開，伊斯頭讀武器精煉，奧林讀鎧甲評級',()=>{
 const equipped=(...ids)=>rules.match(new Map(ids.map(id=>[id,id]))).filter(rule=>!rule.missing.length);
 assert.equal(equipped('400106','640034').length,0);
 for(const [hat,weapon] of [['400106','640033'],['400105','500049'],['400107','700052']]){
  assert.ok(!reference.gear[hat][3].some(([key,n])=>['MATK','ATK'].includes(key)&&n===50));
  const [combo]=equipped(hat,weapon);
  assert.equal(combo.effects.filter(([, , ,req])=>req?.refineSlot==='武器' && req.step===3).length,2);
 }
 assert.ok(equipped('480471','450293')[0].effects.every(([, , ,rule])=>rule.gradeSlot==='鎧甲'));
 assert.equal(equipped('480147','450202','470109').length,0);
 assert.equal(equipped('480146','450200','470109').length,1);
});

test('耶爾朵斯與耶斯特套卡按攻擊屬性或距離判斷，對全屬性目標的加成獨立',()=>{
 const setPanel=(cape,armor,context)=>{
  const ruleset=rules.match(new Map([[cape,1],[armor,2]])).find(row=>!row.missing.length);
  const rows=ruleset.effects.map(([name,value,unit,req])=>({name,value,unit,elements:req?.elements}));
  return evaluateEffects(rows,context).panel;
 };
 for(const [cape,element] of [['300521','neutral'],['300522','water']]){
  const water=setPanel(cape,'300529',{mode:'magic',attackElement:'water'});
  assert.equal(water.get('element'),15);
  assert.equal(water.has('elementMagic'),element==='water');
  assert.equal(setPanel(cape,'300529',{mode:'magic',attackElement:element}).get('elementMagic'),15);
  assert.equal(setPanel(cape,'300529',{mode:'physical',attackElement:element}).size,0);
  assert.equal(reference.cards[cape][2].find(([name])=>name==='變動詠唱')[1],15);
 }
 for(const armor of ['300524','300525']){
  const physical={mode:'physical',attackRange:'近距離'};
  assert.equal(setPanel('300515',armor,physical).get('range'),15);
  assert.equal(setPanel('300517',armor,physical).has('range'),false);
  assert.equal(setPanel('300517',armor,physical).get('element'),15);
 }
 const preview=status.setsOnly(status.preview(reference,'300529',rules));
 assert.equal(preview.length,2);
 assert.deepEqual(status.counts(preview),{applied:0,blocked:4,pending:0});
});
test('the imported TWRO index records compatible slots and matching detailed descriptions',()=>{
 const {items}=require('../data/twro-equipment-index.json');
 const descriptions=require('../data/twro-equipment-descriptions.json');
 assert.ok(Object.keys(items).length>=10000);
 assert.equal(Object.keys(items).length,Object.keys(descriptions).length);
 assert.deepEqual(items['2301'],['棉襯衫',['鎧甲'],0,false]);
 assert.match(descriptions['2301'],/系列\s*[:：]\s*鎧甲/);
 assert.deepEqual(items['24681'].slice(0,2),['影子神力猛瑪之力耳環',['影子耳環']]);
 assert.deepEqual(items['1270047'].slice(0,2),['影子清澈神盾',['影子盾牌']]);
 assert.deepEqual(items['24792'].slice(0,2),['影子大師手套',['影子手套']]);
 assert.match(descriptions['24792'],/位置\s*[:：]\s*武器/);
});

test('damage equipment IDs, card slots and enchant pools resolve against their indexed source',()=>{
 const context={window:{}};
 for(const file of ['front-gear-reference.js','damage-weapon-reference.js','damage-shoe-enchants.js','catalog-reference-data.js']){
  vm.runInNewContext(fs.readFileSync(require.resolve('../'+file),'utf8'),context);
 }
 const front=vm.runInNewContext('STARRO_FRONT_REFERENCE',context);
 const weapons=vm.runInNewContext('STARRO_DAMAGE_WEAPONS',context);
 const shoes=vm.runInNewContext('STARRO_DAMAGE_SHOE_ENCHANTS',context);
 const life=require('../life-cycle-equipment.js');
 const {items}=require('../data/twro-equipment-index.json');
 const gear={...front.gear,...weapons.dimensional,...shoes.boots,...life.gear};
 for(const [id,[label,sockets,,,,pools]] of Object.entries(gear)){
  assert.ok(items[id] || context.window.StarroReferenceIndex.items[id],id+' '+label);
  if(items[id])assert.equal(sockets,items[id][2],id+' '+label+' card slots');
  for(const pool of pools)assert.ok(front.pools[pool],id+' '+label+' enchant pool');
 }
 for(const holes of Object.values(front.pools)){
  for(const id of Object.values(holes).flat())assert.ok(front.enchants[id],id+' enchant');
 }
 for(const id of Object.values(weapons.byJob).flatMap(families=>Object.values(families).flat())){
  assert.ok(gear[id],id+' job weapon');
 }
 for(const [family,id,name] of [['萬神','470355','(IRO)萬神殿之靴'],['龍靴','470345','(IRO)傳奇龍靴'],['墮落','69393','(IRO)墮落的呻吟']]){
  assert.equal(shoes.defaultIds[family],id);
  assert.equal(shoes.boots[id][0],name+' [1]');
  assert.equal(shoes.familyFor(name),family);
  assert.equal(shoes.familyFor(shoes.boots[id][0]),family);
  assert.equal(shoes.familyFor('',id),family);
 }
});

test('upgraded cape cards use the matching job and the documented special cards keep their slots',()=>{
 const front=vm.runInNewContext(fs.readFileSync(require.resolve('../front-gear-reference.js'),'utf8')+'\nSTARRO_FRONT_REFERENCE;',{});
 assert.equal(Object.keys(front.upgradedCapeCards).length,20);
 assert.equal(Object.keys(front.upgradedCapeJobs).length,42);
 assert.deepEqual(Array.from(front.upgradedCapeCards['禁咒魔導士']),['27062','300571','300912']);
 assert.equal(front.legacyCardIds['cape-card:升級闇●咒術士 凱特莉娜卡片'],'300571');
 assert.equal(front.legacyCardIds['cape-card:升級的禁咒魔導士卡片'],'300912');
 for(const [job,cards] of Object.entries(front.upgradedCapeCards)){
  for(const card of cards){
   assert.equal(front.upgradedCapeJobs[card],job);
   assert.equal(front.cards[card][1],'披肩');
   if(card.startsWith('cape-card:'))assert.equal(front.cards[card][2].length,0);
  }
 }
 for(const [id,job,baseMin] of [['300757','盧恩龍爵',200],['300758','天籟頌者',175],['300759','帝國聖衛軍',175],['300912','禁咒魔導士',200]]){
  const [name,,effects]=front.cards[id];
  assert.equal(front.upgradedCapeJobs[id],job);
  assert.equal(front.legacyCardIds['cape-card:'+name],id);
  assert.deepEqual(Array.from(effects.filter(([name])=>name==='全屬性'),effect=>effect[3].baseMin ?? effect[3].min),[baseMin,10]);
  assert.deepEqual(Array.from(effects.filter(([name])=>name==='全特殊屬性'),effect=>effect[3].baseMin ?? effect[3].min),[baseMin,10]);
 }
 const extendedCards = [
  ['300673','終極初學者',['物理','魔法'],[['MHP',15,'%']]],
  ['300674','魂靈師',['物理','魔法'],[['MHP',15,'%']]],
  ['300675','夜行使',['物理'],[['CRI',20,''],['遠距離物理傷害',15,'%']]],
  ['300676','月影忍者/疾風忍者',['物理'],[['MHP',15,'%'],['遠距離物理傷害',15,'%']]],
  ['300677','月影忍者/疾風忍者',['魔法'],[['MHP',15,'%'],['MATK',15,'%']]],
  ['300678','天帝',['物理'],[['CRI',20,''],['近距離物理傷害',15,'%']]],
  ['300679','契靈士',['魔法'],[['MHP',20,'%'],['MATK',15,'%']]]
 ];
 for(const [id,job,types,jobEffects] of extendedCards){
  const [name,,effects]=front.cards[id];
  assert.equal(front.upgradedCapeJobs[id],job);
  assert.equal(front.legacyCardIds['cape-card:'+name],id);
  assert.deepEqual(Array.from(effects,([label,value,unit,condition])=>[label,value,unit,condition&&{...condition}]),[
   ['全屬性',15,'',{baseMin:175}],
   ...types.flatMap(type=>[['全體型'+type+'傷害',4,'%',{step:3}],['全種族'+type+'傷害',15,'%',undefined]]),
   ...jobEffects.map(effect=>[...effect,undefined]),['全屬性',15,'',{min:10}]
  ]);
 }
 for(const [slot,cards] of Object.entries(front.verifiedCardsBySlot)){
  for(const card of cards)assert.equal(front.cards[card][1],slot);
 }
 assert.equal(front.legacyCardIds['weapon-card:夏日的扭曲之神'],'300668');
 assert.equal(front.legacyCardIds['weapon-card:夏日的榮可兒'],'300669');
 for(const id of ['300668','300669','300507','300520'])assert.ok(front.verifiedCardsBySlot.武器.includes(id));
 const pair=front.cards['300520'][2].filter(([, , ,condition])=>condition?.pairCard==='300507');
 assert.deepEqual(Array.from(pair,([name,value,unit,condition])=>[name,value,unit,condition.weaponLevel??null]),[
  ['全體型魔法傷害',15,'%',null],['S.MATK',5,'',5],['全體型魔法傷害',25,'%',5]
 ]);
 assert.ok(pair.slice(1).every(([, , ,condition])=>condition.twoHanded));
 assert.equal(front.gear['400401'],undefined);
});
test('catalog equipment restores imported line breaks and retains TWRO supplemental details',()=>{
 const browser={window:{}};
 for(const file of ['catalog-reference-data.js','catalog-twro-item-descriptions.js','catalog-reference-lookup.js']){
  vm.runInNewContext(fs.readFileSync(require.resolve('../'+file),'utf8'),browser);
 }
 const lookup=browser.window.StarroReferenceLookup;
 const index=browser.window.StarroReferenceIndex.items;
 const multilineItems=Object.values(index).filter(item=>item.effect?.includes('\n'));
 assert.ok(multilineItems.length>600);
 for(const item of multilineItems){
  assert.doesNotMatch(item.effect,/\\n/,item.name);
 }
 const staff=lookup.merge('魔鬼展翅雙手杖 [2]');
 assert.match(staff.effect,/MATK\+290。\n/);
 assert.match(staff.effect,/\[B\] 對全種族怪物的魔法攻擊\+10%。/);
 assert.match(staff.twroDescription,/MATK\+290。\n/);
 assert.match(staff.twroDescription,/\[B階級\] 對全種族對象/);
 const spear=lookup.merge('眾神之王長矛 [2]',{},{description:'第一行\r\n第二行\\r\\n第三行',effect:'基礎效果\\n精煉效果'});
 assert.equal(spear.description,'第一行\n第二行\n第三行');
 assert.equal(spear.effect,'基礎效果\n精煉效果');
 assert.match(spear.twroDescription,/\[A階級\] 對全屬性對象的物理傷害\+10%。/);
 assert.equal(lookup.merge('不存在的裝備').twroDescription,undefined);
 const front=vm.runInNewContext(fs.readFileSync(require.resolve('../front-gear-reference.js'),'utf8')+'\nSTARRO_FRONT_REFERENCE');
 const damage=vm.runInNewContext(fs.readFileSync(require.resolve('../damage-weapon-reference.js'),'utf8')+'\nSTARRO_DAMAGE_WEAPONS');
 const moralWeapons=front.families['善惡'];
 assert.equal(moralWeapons.length,46);
 assert.deepEqual(new Set(Object.values(damage.byJob).flatMap(job=>job['善惡'])),new Set(moralWeapons));
 assert.equal(moralWeapons.filter(id=>index[id]?.twroOnly).length,6);
 for(const id of moralWeapons){
  const weapon=lookup.details(index[id].name);
  assert.equal(weapon.itemId,id);
  assert.equal(weapon.series,'善惡武器');
  assert.match(weapon.twroDescription,/\[A階級\].+\+10%/);
  assert.match(weapon.twroDescription,/插槽 : 2/);
 }
 const mythicWeapons=front.families['神話'];
 assert.equal(mythicWeapons.length,37);
 assert.deepEqual(new Set(Object.values(damage.byJob).flatMap(job=>job['神話'])),new Set(mythicWeapons));
 for(const id of mythicWeapons){
  const [name]=front.gear[id];
  const weapon=lookup.details(index[id].name);
  assert.ok(name.endsWith('-LT'),name);
  assert.equal(weapon.itemId,id);
  assert.equal(lookup.details(index[id].alias).itemId,id);
  assert.equal(weapon.series,'神話武器');
  assert.equal(weapon.twroOnly,true);
  assert.match(weapon.twroDescription,/插槽 : 2/);
 }
 const penitentWeapons=front.families['懺悔'];
 assert.equal(penitentWeapons.length,37);
 assert.deepEqual(new Set(Object.values(damage.byJob).flatMap(job=>job['懺悔'])),new Set(penitentWeapons));
 for(const id of penitentWeapons)assert.equal(lookup.details(index[id].name).series,'懺悔武器');
 assert.equal(lookup.details('懺悔覺醒鐵鎚').itemId,'590103');
 assert.match(lookup.details('懺悔覺醒鐵錘 [2]').effect,/\[B\].+傷害\s*\+12%/);
 assert.match(lookup.details('懺悔覺醒靈劍 [2]').effect,/\[B\] 靈巧刺擊傷害\s*\+10%/);
 assert.equal(lookup.details('懺悔覺醒野獸戰斧').itemId,'');
});
test('LT suffix is removed only in the correct slot position, not loosely',()=>{
 assert.equal(helper.isLT('翡翠戒指-LT[1]'),true);
 assert.equal(helper.isLT('A階 阿斯特莉亞鎧甲-LT[1]'),true);
 assert.equal(helper.isLT('翡翠戒指[1]'),false);
 assert.equal(helper.isLT('超級LT武器[1]'),false);
 assert.equal(helper.withoutLT('翡翠戒指-LT[1]'),'翡翠戒指[1]');
});
test('original-equipment gacha family is matched exactly including slot',()=>{
 const names=['翡翠戒指 [1]','翡翠戒指 [0]','翡翠耳環 [1]','其他翡翠戒指[1]'];
 assert.equal(helper.findBase('翡翠戒指-LT[1]',names),'翡翠戒指 [1]');
 assert.equal(helper.matchesBase('翡翠戒指-LT[1]','翡翠戒指 [1]'),true);
 assert.equal(helper.matchesBase('翡翠戒指-LT[1]','翡翠戒指[0]'),false);
 assert.equal(helper.matchesBase('翡翠戒指-LT[1]','翡翠耳環[1]'),false);
 assert.equal(helper.findBase('不存在原版-LT[1]',names),null);
});
test('refinement and rank only strip on LT original candidate matching',()=>{
 const names=['阿斯特莉亞鎧甲[1]','阿斯特莉亞斗篷[1]'];
 assert.equal(helper.findBase('+15 A階 阿斯特莉亞鎧甲-LT[1]',names),'阿斯特莉亞鎧甲[1]');
 assert.equal(helper.findBase('A階 阿斯特莉亞鎧甲-LT[1]',names),'阿斯特莉亞鎧甲[1]');
 assert.equal(helper.findBase('(B級) 阿斯特莉亞鎧甲-LT[1]',names),'阿斯特莉亞鎧甲[1]');
 assert.equal(helper.matchesBase('阿斯特莉亞鎧甲-LT[1]','阿斯特莉亞斗篷[1]'),false);
});
test('never use original non-LT ability as LT effect',()=>{
 const emerald=helper.officialEffect('翡翠戒指-LT[1]');
 assert.ok(emerald?.text.includes('All State+5'));
 assert.ok(emerald.url.includes('ro.gnjoy.com.tw'));
 assert.ok(official.entries>=23);
 assert.equal(helper.officialEffect('翡翠戒指[1]'),null);
 const armorEffect=helper.officialEffect('A階 阿斯特莉亞鎧甲-LT[1]');
 assert.ok(armorEffect&&armorEffect.text.includes('MaxHP'));
 assert.equal(armorEffect.partial,true);
 assert.ok(armorEffect.url.startsWith('https://ro.gnjoy.com.tw/'));
});
test('extra official guide LT effects are available with citations',()=>{
 for(const name of ['阿斯特莉亞斗篷-LT[1]','阿斯特莉亞戰盔-LT[1]','魔鬼惡火斗篷-LT[1]']){
  const effect=helper.officialEffect(name);
  assert.ok(effect?.text?.length>40,name+' verified effect must be available');
  assert.equal(effect.url,'https://ro.gnjoy.com.tw/notice/guide_view.aspx?id=205519');
 }
});
test('only explicit gacha sources are inherited',()=>{
 assert.equal(helper.isGachaSource('轉蛋：魅力轉蛋（SSS）｜編號 62345'),true);
 assert.equal(helper.isGachaSource('野外魔物掉落'),false);
 assert.equal(helper.isGachaSource('商城直接販售'),false);
 assert.ok(helper.conversionNote.includes('改造升級成 LT'));
 assert.ok(helper.sourceFooter().includes('資料來源'));
 assert.ok(helper.sourceFooter(null,'','翡翠戒指-LT[1]').includes('UrlQuery='+encodeURIComponent('翡翠戒指-LT[1]')),'official source search should be item-specific');
});

test('official sourced effect excerpts include verified bonus and source URL',()=>{
 for(const name of ['翡翠戒指-LT[1]','翡翠耳環-LT[1]','翡翠玉結晶戰靴-LT[1]',
  '魔力之星-LT[1]','深紅寶石胸針-LT[1]','時光超越者之戒-LT[1]']){
  const entry=helper.officialEffect(name);
  assert.ok(entry?.text.length>45,name+' official extract missing');
  assert.ok(entry.url.startsWith('https://ro.gnjoy.com.tw/'),name+' official reference missing');
 }
 assert.equal(helper.officialEffect('不存在的 LT[1]'),null);
 assert.ok(helper.sourceFooter(helper.officialEffect('時光超越者之戒-LT[1]')).includes('216130'));
 assert.ok(helper.sourceFooter().includes('Ro/RoItemSearch'));
});

test('StarRO alias resolves exact item ID and never substitutes LT effects',()=>{
 const lookup=require('../catalog-reference-lookup.js');
 globalThis.StarroReferenceIndex={site:'https://ro-collectitem-yuno.netlify.app/',items:{'470120':{itemId:'470120',type:'鞋子',image:'https://ro-collectitem-yuno.netlify.app/item-icons/470120.png',gacha:[{name:'禁咒轉蛋',tier:'SSS'}]}},byName:{'機械鋁合金改造靴[1]':'470120'}};
 const row=lookup.merge('機械鋁合金改造戰靴[1]');
 assert.equal(row.itemId,'470120');
 assert.ok(row.effect.includes('MDEF +10'));
 assert.ok(lookup.ability(row).includes('繁星尚未核對'));
 assert.ok(row.sources[0].includes('禁咒轉蛋'));
 assert.equal(lookup.find('機械鋁合金改造戰靴-LT[1]'),null);
 globalThis.StarroReferenceIndex.items['470120'].effect='繁星專屬 ATK +999';
 const primary=lookup.merge('機械鋁合金改造戰靴[1]',{effect:'外部 ATK +1'});
 assert.equal(primary.effect,'繁星專屬 ATK +999');
 assert.equal(primary.effectRecord,null);
 delete globalThis.StarroReferenceIndex;
});

test('special collection uses its first UR/XR item image and preserves ordinary covers',()=>{
 const lookup=require('../catalog-reference-lookup.js');
 const item={group:'特殊收藏',name:'不滅的審判',required:['(JRO) 阿穆雷塔特 [1]','(JRO) 審判天秤 [1]']};
 const resolve=n=>n===item.required[0]?'https://ro-collectitem-yuno.netlify.app/item-icons/490290.png':'';
 assert.equal(lookup.collectionCover(item,resolve,'old'),'https://ro-collectitem-yuno.netlify.app/item-icons/490290.png');
 assert.equal(lookup.collectionCover({...item,group:'普通收藏'},resolve,'old'),'old');
 assert.equal(lookup.collectionCover(item,()=>'', 'old'),'old');
 assert.equal(lookup.collectionCover({group:'特殊收藏',name:'XR裝備',required:[]},n=>n==='XR裝備'?'xr.png':''),'xr.png');
});

test('collection covers are globally unique, special reserved, and maximize eligible ordinary assignments',()=>{
 const lookup=require('../catalog-reference-lookup.js');
 const rows=[
  {group:'特殊收藏',row:1,name:'不滅的審判',required:['阿穆']},
  {group:'特殊收藏',row:2,name:'昇華',required:['阿穆']},
  {group:'普通收藏',row:3,name:'彈性',required:['阿穆','甲','乙']},
  {group:'普通收藏',row:4,name:'限制',required:['甲']},
  {group:'普通收藏',row:5,name:'衝突',required:['阿穆']},
  {group:'普通收藏',row:6,name:'僅材料',required:['材料']}
 ];
 const config={images:{阿穆:'https://example.com/a.png',甲:'https://example.com/b.png',乙:'https://example.com/c.png',材料:'https://example.com/d.png'},equipmentDetails:{材料:{type:'材料'}}};
 const result=lookup.buildCollectionCovers(rows,config);
 const get=i=>result.get(lookup.collectionKey(rows[i]));
 assert.equal(get(0),'https://example.com/a.png');
 assert.equal(get(1),undefined);
 assert.equal(get(2),'https://example.com/c.png');
 assert.equal(get(3),'https://example.com/b.png');
 assert.equal(get(4),undefined);
 assert.equal(get(5),undefined);
 assert.equal(result.size,new Set(result.values()).size);
 assert.deepEqual([...lookup.buildCollectionCovers([...rows].reverse(),config)].sort(),[...result].sort());
});

test('昇華 uses the sixth requirement (second UR), not the original UR or second listed item',()=>{
 const lookup=require('../catalog-reference-lookup.js');
 const original={group:'特殊收藏',row:1,name:'奴隸的反撲',required:['奴隸的項圈','紅色貓耳魔女帽']};
 const ascended={group:'特殊收藏',row:2,name:'昇華●奴隸的反撲',required:['奴隸的項圈','紅色貓耳魔女帽','披肩','皇冠','手杖','(IRO) 流放忍者之眼 [1]']};
 const config={images:{'奴隸的項圈':'https://example.com/original.png','紅色貓耳魔女帽':'https://example.com/wrong.png','(IRO) 流放忍者之眼 [1]':'https://example.com/ascended.png'}};
 const result=lookup.buildCollectionCovers([original,ascended],config);
 assert.equal(result.get(lookup.collectionKey(original)),config.images['奴隸的項圈']);
 assert.equal(result.get(lookup.collectionKey(ascended)),config.images['(IRO) 流放忍者之眼 [1]']);
 assert.equal(lookup.collectionCover(ascended,n=>config.images[n]),config.images['(IRO) 流放忍者之眼 [1]']);
 delete config.images['(IRO) 流放忍者之眼 [1]'];
 assert.equal(lookup.buildCollectionCovers([original,ascended],config).get(lookup.collectionKey(ascended)),undefined);
});

test('deduplicate UR and other gacha tiers without merging different issues or IDs',()=>{
 const lookup=require('../catalog-reference-lookup.js');
 const rows=lookup.dedupeSources(['紅利轉蛋-XR（3）（UR獎）','轉蛋：紅利轉蛋-XR（03）（UR）｜編號 62179','XR轉蛋-（3）｜UR賞','紅利轉蛋-XR（3）','紅利轉蛋（10）（UR）｜編號 62123','禁咒轉蛋（SSS獎）','轉蛋：禁咒轉蛋（SSS）｜編號 61966','紅利轉蛋-XR（3）｜XR獎']);
 assert.equal(rows.length,4);
 assert.ok(rows.includes('紅利轉蛋-XR（3）｜UR獎｜編號 62179'));
 assert.ok(rows.includes('紅利轉蛋-XR（3）｜XR獎'));
 assert.ok(rows.includes('紅利轉蛋（10）｜UR獎｜編號 62123'));
 assert.ok(rows.includes('禁咒轉蛋｜SSS獎｜編號 61966'));
 assert.equal(lookup.dedupeSources(['紅利轉蛋（1）｜UR獎｜編號 1','紅利轉蛋（1）｜UR獎｜編號 2']).length,2);
});

test('zero-slot alias uses the same StarRO item ID, preserves slotted and LT variants, rejects ambiguity',()=>{
 const lookup=require('../catalog-reference-lookup.js');
 globalThis.StarroReferenceIndex={items:{'410088':{itemId:'410088',name:'(JRO)動力耳麥裝置',type:'頭飾',gacha:[{name:'紅利轉蛋-XR（24）',tier:'SS',boxId:'62200'},{name:'紅利轉蛋-XR（21）',tier:'SS',boxId:'62197'},{name:'紅利轉蛋-XR（17）',tier:'SS',boxId:'62193'},{name:'紅利轉蛋（14）',tier:'SSS',boxId:'62127'},{name:'紅利轉蛋（13）',tier:'SS',boxId:'62126'}]},'18655':{itemId:'18655',name:'(JRO)俠盜單眼眼鏡',gacha:[{name:'紅利轉蛋（12）',tier:'S',boxId:'62125'}]}},byName:{}};
 assert.equal(lookup.find('(JRO) 動力耳麥裝置 [0]').itemId,'410088');
 assert.equal(lookup.find('+10 （JRO） 動力耳麥裝置 ［０］').itemId,'410088');
 assert.equal(lookup.details('(JRO) 動力耳麥裝置 [0]').sources.length,5);
 assert.equal(lookup.itemKey('(JRO) 俠盜單眼眼鏡 [0]'),lookup.itemKey('(JRO)俠盜單眼眼鏡'));
 assert.equal(lookup.find('(JRO) 動力耳麥裝置 [1]').itemId,'410088');
 assert.equal(lookup.details('(JRO) 動力耳麥裝置 [1]').sources.length,5);
 assert.ok(lookup.socketNote('(JRO) 動力耳麥裝置 [1]').includes('打洞'));
 assert.equal(lookup.socketNote('(JRO) 動力耳麥裝置 [0]'),'');
 assert.equal(lookup.find('(JRO) 動力耳麥裝置 [2]'),null);
 assert.equal(lookup.find('(JRO) 動力耳麥裝置-LT [0]'),null);
 assert.equal(lookup.find('(IRO) 動力耳麥裝置 [0]'),null);
 globalThis.StarroReferenceIndex={items:{'1':{itemId:'1',name:'測試'},'2':{itemId:'2',name:'測試[0]'},'3':{itemId:'3',name:'測試[1]'}},byName:{}};
 assert.equal(lookup.find('測試[0]').itemId,'2');
 assert.equal(lookup.find('測試[1]').itemId,'3');
 delete globalThis.StarroReferenceIndex;
});

test('StarRO drilling falls back from JRO [1] to unique zero-slot base, but respects a real slotted record',()=>{
 const lookup=require('../catalog-reference-lookup.js');
 globalThis.StarroReferenceIndex={items:{'1':{itemId:'1',name:'(JRO)測試[0]'},'2':{itemId:'2',name:'(JRO)獨立[0]'},'3':{itemId:'3',name:'(JRO)獨立[1]'},'4':{itemId:'4',name:'(IRO)測試[0]'},'5':{itemId:'5',name:'(JRO)衝突[0]'},'6':{itemId:'6',name:'(JRO)衝突'}},byName:{}};
 assert.equal(lookup.find('(JRO)測試[1]').itemId,'1');
 assert.equal(lookup.find('(JRO)獨立[1]').itemId,'3');
 assert.equal(lookup.socketNote('(JRO)獨立[1]'),'');
 assert.equal(lookup.find('(IRO)測試[1]'),null);
 assert.equal(lookup.find('(JRO)衝突[1]'),null);
 delete globalThis.StarroReferenceIndex;
});

test('莎拉卡片 4610 限鎧甲，僅說明受傷效果',()=>{
 const card=full.cards['4610'];
 assert.ok(full.verifiedCardsBySlot.鎧甲.includes('4610'));
 assert.equal(card[0],'莎拉卡片');
 assert.equal(card[1],'鎧甲');
 assert.equal(shared.cardRole(card),'（防禦）');
 assert.equal(card[2].length,0);
 assert.match(card[4].join(''),/HP 40%.*固定傷害不會降低/);
 assert.equal(full.cards['27248'][1],'頭飾');
});

test('武器卡用途與夏迪思、露娜麗娜的獨立條件',()=>{
 for(const [id,role] of [[300662,'法'],[300660,'法'],[4134,'物'],[27182,'物'],[31005,'物／法']]){
   assert.equal(shared.cardRole(full.cards[id]),'（'+role+'）');
 }
 for(const [id,pair,rank,key,bonus] of [['300662','300660','boss','element',10],['300660','300662','normal','size',12]]){
   assert.ok(full.verifiedCardsBySlot.武器.includes(id));
   const rows=full.cards[id][2];
   assert.equal(rows[1][3].grade,'A');
   assert.equal(rows[2][3].weaponLevel,5);
   assert.equal(rows[2][3].step,3);
   assert.equal(rows[3][3].pairCard,pair);
   const effects=rows.map(([name,value,unit])=>({name,value,unit}));
   const result=evaluateEffects(effects,{mode:'magic',rank}).panel;
   assert.equal(result.get(key),bonus);
   assert.equal(result.get('rank'),6);
   assert.equal(evaluateEffects(effects,{mode:'physical',rank}).panel.has('rank'),false);
 }
});

test('夜行使頭上和凱薩技能增傷不重算，超越套裝使用鞋子的精煉和階級',()=>{
  const bonus=(id,refine,skill)=>full.gear[id][3].reduce((sum,[,n,unit,r])=>
    sum+(unit==='%' && r?.skills?.includes(skill) ? n*Math.floor(refine/r.step) : 0),0);
  assert.equal(bonus(400549,18,'圓桌舞蹈'),180);
  assert.equal(bonus(450386,20,'圓桌舞蹈'),120);
  assert.equal(bonus(450386,20,'夜裡的警惕'),60);
  assert.equal(matches(490404,470183).length,1);
  assert.equal(matches(480312,470183).length,1);
  for(const id of [65516,65509,300675,65507,65512,65789])assert.ok(full.cards[id][2].length);
});

test('卸下烏爾會移除階級物傷 10 個百分點，手鐲不重複提供物理終傷',()=>{
 const effects=full.gear['490367'][3].map(([name,value,unit])=>({name,value,unit}));
 for(const rank of ['normal','boss']){
   const {panel}=evaluateEffects(effects,{mode:'physical',rank});
   assert.equal(panel.get('rank'),10);
   assert.equal(panel.has('final'),false);
 }
 assert.equal(evaluateEffects(effects,{mode:'magic',rank:'boss'}).panel.has('rank'),false);
});

test('猛瑪兩組獨立判定，擊退免疫不重複，全能每級只加六項基本素質',()=>{
  assert.equal(matches(24679,24682).length,0);
  const pairs=matches(24679,24680,24681,24682);
  assert.equal(pairs.length,2);
  const effects=[];
  for(const pair of pairs){
    const [atk,immune,element]=pair.effects;
    assert.deepEqual(atk.slice(0,3),['ATK',2,'%']);
    assert.equal(immune[3].min,18);
    assert.equal(element[3].min,20);
    assert.deepEqual(element[3].refineSlots,pair.pieces.map(p=>shared.shadow[p.ids[0]][1]));
    for(const [name,value,unit] of pair.effects)effects.push({name,value,unit});
  }
  const {panel}=evaluateEffects(effects,{mode:'physical'});
  assert.equal(panel.get('擊退免疫%'),100);
  assert.equal(panel.get('element'),24);
  for(const [id] of shared.mammoth){
    const [atk,range,hp]=full.gear[id][3];
    assert.deepEqual(atk.slice(0,3),['ATK',3,'%']);
    assert.deepEqual(range,['近/遠距離物理傷害',1,'%',{step:2}]);
    assert.deepEqual(hp,['MHP',3,'%',{min:10}]);
  }
  for(const [id] of shared.almighty){
    assert.deepEqual(full.gear[id][3],['STR','AGI','VIT','INT','DEX','LUK'].map(key=>[key,1,'',{step:1}]));
  }
});
