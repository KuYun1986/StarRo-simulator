'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const weaponEnergies = require('../weapon-skill-energies.js');
const portraits=require('../job-portraits.js');
test('測傷與圖鑑各職業立姿用遊戲編號，阿莉緹亞為非騎乘 4355',()=>{
  const atlas=Object.values(require('../data/twro-atlas-skills.json').jobs);
  for(const {id,name} of atlas){
    const pose=portraits.resolve(name,'male',id);
    assert.equal(pose.job,id);
    assert.equal(new URL(pose.src).searchParams.get('job'),String(id));
    if(id>=4252)assert.equal(portraits.resolve(name).job,id,name);
  }
  assert.equal(Object.keys(portraits.jobs).length,21);
  assert.equal(portraits.resolve('阿莉緹亞').job,4355);
  assert.equal(portraits.resolve('阿莉緹亞').src,'assets/alitea.webp');
  assert.equal(portraits.resolve('阿莉緹亞','female').illustration,true);
  assert.equal(portraits.resolve('月影忍者/疾風忍者','female').job,4305);
  assert.equal(portraits.resolve('月影忍者/疾風忍者','male').job,4304);
  assert.equal(portraits.resolve('天籟頌者','female').gender,'male');
  assert.equal(portraits.resolve('樂之舞靈','male').gender,'female');
  assert.equal(portraits.resolve('未知職業'),null);
});
const pointBuffs = require('../damage-point-buffs.js');
const {weaponRollBonus,formatSingleHit,damageEstimate,detailedPhysicalDamage,detailedMagicDamage,magicDefense,renewalWeaponMatkUpperBonus,remainingFactor,collectionDamageValues,resolveCritical,loadoutCritical,instantCastDamage,castRequirements,collectionCooldown} = require('../damage-calculator.js');
const characterStats = require('../character-stat-points.js');
const effectStatus = require('../gear-effect-status.js');
const skillCooldowns = require('../skill-cooldown-reference.js');
const collectionSimulation = require('../collection-simulation-core.js');
const {evaluateEffects,vipBenefits,npcBuffLevels,battleBuffs,buffedAspd,runeEffects,petGearEffects,petEffects,shadowGrades,shadowCollectionEffects,
  advancedShadowCrystals,shadowCrystalId,shadowCrystalEffects,huajinEquipmentEffects,ur2Stones,ur2StoneEffect,elementMatchup,jroComboEffects} = require('../damage-loadout-effects.js');

test('圖鑑預覽保留附帶說明與未滿足的條件，不以名稱推定已套用',()=>{
  const data = {gear:{1:['測試法杖',1,{},[['MATK',5,'%',{grade:'D',min:7}],['未知效果',5,'%']],['機率觸發']]},cards:{}};
  const preview = effectStatus.preview(data,1);
  assert.deepEqual(effectStatus.counts(preview),{applied:0,blocked:1,pending:2});
  assert.match(effectStatus.details(preview,'blocked'),/尚未裝備.*評級 D.*精煉 \+7/);
  assert.doesNotMatch(effectStatus.details(preview,'blocked'),/機率觸發/);
  assert.equal(effectStatus.preview(data,2)[0].rows[0].status,'pending');
});

test('依計算結果分辨面板覆蓋、模式、手動穿透、同卡多洞與停用',()=>{
  const groups = [], effects = [];
  const add = (entry,name,value,unit='')=>{
    const effect = {name,value,unit};
    effect.statusRow = effectStatus.declared(entry,effect);
    effects.push(effect);
  };
  const item = effectStatus.group(groups,1,'武器','測試法杖');
  add(item,'MATK',10);
  add(item,'MATK',3,'%');
  add(item,'ATK',5);
  add(item,'無視全種族魔法防禦',100,'%');
  add(item,'未知效果',5);
  for(const slot of ['第一洞','第二洞'])add(effectStatus.group(groups,2,slot,'測試卡'),'S.MATK',1);
  const {results,panel} = evaluateEffects(effects,{mode:'magic'});
  const context = {enabled:true,measured:{matk:'MATK'},manualIgnore:true};
  effectStatus.finish(groups,results,context);
  assert.deepEqual(effectStatus.counts(groups),{applied:3,blocked:3,pending:1});
  assert.match(item.rows[0].reason,/面板 MATK/);
  assert.match(item.rows[2].reason,/適用物理/);
  assert.match(item.rows[3].reason,/100%/);
  assert.equal(panel.get('smatk'),2);
  effectStatus.finish(groups,results,{...context,enabled:false});
  assert.deepEqual(effectStatus.counts(groups),{applied:0,blocked:6,pending:1});
});

test('圖鑑忽略過期或損毀的試算紀錄，顯示效果前轉義文字',()=>{
  const store = new Map(), storage = {getItem:key=>store.get(key)};
  const groups = [];
  effectStatus.record(effectStatus.group(groups,1,'測試','<img>'),'捲軸','pending','<i>');
  const save = ()=>store.set(effectStatus.storageKey,JSON.stringify({groups,context:'測試'}));
  save();
  assert.equal(effectStatus.readSnapshot(storage),null);
  store.set('starro_damage_loadout','{}');
  const html = effectStatus.details(effectStatus.readSnapshot(storage).groups);
  assert.match(html,/&lt;img&gt;/);
  assert.doesNotMatch(html,/<i>/);
  groups[0].rows[0].status='other';
  save();
  assert.equal(effectStatus.readSnapshot(storage),null);
  store.set(effectStatus.storageKey,'{');
  assert.equal(effectStatus.readSnapshot(storage),null);
});

const base = {
  attack:1000, skillPercent:200, reduction:25,
  values:{
    element:20, rank:10, race:0, size:0, crit:0, crate:0, final:0,
    atkPercent:20, elementAttack:10, range:0, patk:0,
    matkPercent:20, elementMagic:10, smatk:0
  }
};
const check = (actual, expected) => assert.ok(Math.abs(actual-expected)<1e-9, `${actual} should be ${expected}`);

test('magic weapon maximum uses only weapon MATK and confirmed refinement bonuses',()=>{
  const staff = {'武器等級':5,baseMatkForRoll:290,refine:'20',grade:'SS'};
  assert.equal(renewalWeaponMatkUpperBonus({...staff,grade:''}),225);
  for(const grade of ['A','S','SS','SSS']){
    assert.equal(renewalWeaponMatkUpperBonus({...staff,grade}),305);
  }
  assert.equal(renewalWeaponMatkUpperBonus(staff,{baseMatk:300,refineMatk:160}),230);
  assert.equal(renewalWeaponMatkUpperBonus({'武器等級':4,MATK:300,refine:'20'}),423);
  assert.equal(renewalWeaponMatkUpperBonus({'武器等級':5}),null);
});

test('JRO combo text applies explicit bonuses and retains chance-based effects as notes',()=>{
  assert.deepEqual(jroComboEffects('MaxHP／MaxSP +20%；BaseLv 每上升2，追加Matk +1；魔法攻擊給予的傷害 +10%；一定機率施放自動念咒',285),{
    values:[{name:'MAXHP',value:20,unit:'%'},{name:'MAXSP',value:20,unit:'%'},
      {name:'MATK',value:142,unit:''},{name:'魔法終傷',value:10,unit:'%'}],
    notes:['一定機率施放自動念咒']
  });
});

test('stat-based instant cast applies seven uses per second and respects cooldown',()=>{
  assert.deepEqual(instantCastDamage(210,109,1000),{score:529,rate:null,dps:null});
  assert.deepEqual(instantCastDamage(210,110,1000),{score:530,rate:7,dps:7000});
  assert.deepEqual(instantCastDamage(211,110,1000,0.5),{score:532,rate:2,dps:2000});
  assert.deepEqual(instantCastDamage(211,110,0,0),{score:532,rate:7,dps:0});
  assert.equal(instantCastDamage(211,110,1000,NaN).dps,null);
  assert.equal(instantCastDamage(NaN,110,1000).score,null);
  assert.equal(instantCastDamage(210,110,1000,0,190).dps,5000);
  assert.equal(instantCastDamage(210,110,1000,0,193).dps,7000);
});

test('battle buffs provide stats, keep the stronger shared statuses and estimate or use measured ASPD',()=>{
  const buffs = battleBuffs({
    potion:true,feast:true,rice:true,juice:true,candy:true,speedPotion:'awakening',
    skills:{clementia:70,canto:70,blessing:10,increaseAgi:10,focus:10,sacrament:5,suffragium:3,bragi:10,sunset:10,swing:5},
    stats:{DEX:200,AGI:100}
  });
  const {panel,skill} = evaluateEffects(buffs.effects,{mode:'magic'});
  assert.equal(collectionSimulation.statBonus('DEX',skill),57);
  assert.equal(collectionSimulation.statBonus('INT',skill),33);
  assert.equal(collectionSimulation.statBonus('AGI',skill),47);
  assert.equal(panel.get('matk'),30);
  assert.equal(panel.get('elementMagic'),5);
  assert.equal(panel.get('固定詠唱%'),-50);
  assert.equal(panel.get('變動詠唱%'),-40);
  assert.equal(panel.get('技能後延遲%'),-30);
  assert.equal(buffs.delay,52);
  assert.equal(buffs.potion,6);
  const modifiers = {agi:100,dex:200,agiGain:buffs.agi,dexGain:buffs.dex,potion:buffs.potion,delay:buffs.delay};
  assert.equal(buffedAspd({base:185,...modifiers}),193);
  assert.equal(buffedAspd({base:185,measured:190,...modifiers}),190);
  assert.equal(buffedAspd({...modifiers}),null);
  assert.equal(battleBuffs({candy:true}).agi,7);
});

test('VIP tiers stack combat stats without multiplying shared service limits',()=>{
  const active = new Set(['copper','silver','gold','diamond']);
  const vip = vipBenefits(active);
  assert.deepEqual([vip.all,vip.resource,vip.atk,vip.refine],[10,10,5,1]);
  assert.deepEqual([vip.experience,vip.dropRate,vip.quests,vip.merchant,vip.instance,vip.idle],[50,25,5,10,55,13]);
  assert.equal(vip.buffs.filter(buff=>buff==='天使之賜福').length,1);
  const temporary = battleBuffs({feast:true,vipEffects:vip.effects});
  assert.equal(temporary.agi,16);
  assert.equal(temporary.dex,16);
  const magic = evaluateEffects(temporary.effects,{mode:'magic'});
  assert.equal(collectionSimulation.statBonus('INT',magic.skill),16);
  assert.equal(collectionSimulation.statBonus('MHP%',magic.skill),10);
  assert.equal(collectionSimulation.statBonus('MSP%',magic.skill),10);
  assert.equal(magic.panel.get('matkPercent'),5);
  assert.equal(evaluateEffects(vip.effects,{mode:'physical'}).panel.has('atkPercent'),false);
  assert.deepEqual(vipBenefits(new Set()).effects,[]);
  active.delete('diamond');
  const withoutDiamond = vipBenefits(active);
  assert.equal(withoutDiamond.all,5);
  assert.equal(withoutDiamond.resource,5);
  assert.equal(withoutDiamond.atk,0);
  assert.equal(withoutDiamond.refine,0);
  assert.equal(withoutDiamond.quests,2);
});

test('assistant NPC statuses use the same combat effects as the point and skill controls',()=>{
  const {effects}=battleBuffs({skills:npcBuffLevels,stats:{VIT:52}});
  const {panel,skill}=evaluateEffects(effects,{mode:'magic'});
  for(const [key,amount] of [['STR',10],['DEX',10],['INT',10],['AGI',12],['MHP',500]])assert.equal(skill.get(key),amount);
  for(const [key,amount] of [['matk',25],['HIT',20],['FLEE',5],['DEF',13],['變動詠唱%',-20],['SP自然恢復速度%',100]]){
    assert.equal(panel.get(key),amount);
  }
  const points=pointBuffs.selection({selected:new Map([[4,5],[17,25]]),vip:new Set(['copper']),mode:'magic'});
  assert.deepEqual(points.levels,{angelus:10,impositio:5});
  assert.deepEqual(points.effects,[]);
});

test('right-corner Buffs use the 300-point budget and explicit VIP eligibility',()=>{
  const byName = new Map(pointBuffs.entries.map(entry=>[entry.name,entry]));
  const choose = names=>new Map(names.map(name=>[byName.get(name).id,null]));
  const vip = new Set(['copper','silver','gold']);
  const example = ['伊登的蘋果','雷拉多露水','奧丁的祝福','普隆德拉進行曲','武士符','五行符','女神之吻'];
  const preset = pointBuffs.selection({selected:choose(example),vip});
  assert.equal(pointBuffs.entries.length,59);
  assert.ok(pointBuffs.entries.every(row=>Number.isInteger(row.cost)));
  assert.equal(byName.has('超級初學者的靈魂'),false);
  assert.equal(byName.get('武器值最大化').cost,7);
  const skills=Object.values(require('../data/twro-atlas-skills.json').skills);
  for(const {name,skillId} of pointBuffs.entries){
    if(name==='奧丁的祝福')assert.equal(skillId,null);
    else if(name==='奧丁之神力')assert.equal(skillId,2537);
    else assert.equal(skills.find(row=>row[0]===skillId)?.[1],name.split(' ')[0]);
  }
  assert.equal(byName.get('武器值最大化').skillId,114);
  assert.equal(preset.budget,300);
  assert.equal(preset.spent,225);
  assert.equal(preset.active.length,7);
  const magic = evaluateEffects(preset.effects,{mode:'magic',element:'neutral'});
  assert.equal(collectionSimulation.statBonus('MHP%',magic.skill),37);
  assert.equal(magic.panel.get('elementMagic'),100);
  assert.equal(magic.panel.get('element'),20);
  const physical = evaluateEffects(preset.effects,{mode:'physical',element:'dark'});
  assert.equal(physical.panel.get('patk'),25);
  assert.equal(physical.panel.get('range'),100);
  assert.equal(physical.panel.get('crit'),20);
  assert.equal(physical.panel.has('element'),false);
  assert.equal(pointBuffs.selection({selected:choose(example),vip:new Set(['gold'])}).spent,170);
  assert.deepEqual(pointBuffs.selection({budget:224,selected:choose(example),vip}).effects,[]);
  const partial = choose(['心神凝聚','鮪魚派對','祝福讚歌']);
  const zero = pointBuffs.selection({selected:partial,vip:new Set(['diamond'])});
  assert.deepEqual(zero.levels,{focus:10});
  assert.equal(zero.spent,20);
  assert.equal(zero.active.length,2);
  partial.set(byName.get('鮪魚派對').id,25);
  assert.equal(pointBuffs.selection({selected:partial,vip}).spent,40);
});

test('Renewal cooldown distinguishes zero, unknown and rank-dependent values',()=>{
  assert.equal(skillCooldowns.lookup('冰刃斬').seconds,0.45);
  assert.equal(skillCooldowns.skillId('圓桌舞蹈'),2565);
  for(let level=1;level<=10;level++){
    assert.equal(skillCooldowns.lookup('圓桌舞蹈',level).seconds,(30-2*level)/10);
  }
  assert.equal(loadoutCritical({skill:'圓桌舞蹈'}).formula,'none');
  assert.equal(loadoutCritical({skill:'圓桌舞蹈',stones:['技能爆擊石']}).formula,'skill');
  assert.equal(skillCooldowns.lookup('毀滅彗星').seconds,20);
  assert.equal(skillCooldowns.lookup('致命威脅').seconds,0);
  assert.equal(skillCooldowns.lookup('滲透',2).seconds,1.25);
  assert.equal(skillCooldowns.lookup('滲透').seconds,0.5);
  assert.equal(skillCooldowns.lookup('雷霆召喚'),null);
  assert.equal(skillCooldowns.lookup('__proto__'),null);
});

test('cast margin and cooldown margin preserve independent thresholds',()=>{
  assert.deepEqual(castRequirements(210,109,0.45,-0.6),{castMargin:-1,cooldownMargin:0.15,remaining:0});
  assert.deepEqual(castRequirements(210,110,0.7,-0.6),{castMargin:0,cooldownMargin:-0.1,remaining:0.1});
  assert.equal(castRequirements(210,110,null,-0.6).cooldownMargin,null);
});

test('collection cooldown honors the named skill and excludes conditional bonuses',()=>{
  const {map} = collectionSimulation.parseDirect('DEX+6、技能冷卻時間-0.05秒。技能「冰刃斬」及「豔紅魔矢」的冷卻時間-0.2秒。精煉+10時，技能冷卻-1秒。');
  assert.equal(collectionCooldown(map,'豔紅魔矢'),-0.25);
  assert.equal(collectionCooldown(map,'毀滅彗星'),-0.05);
  assert.equal(map.get('DEX'),6);
});

test('recommendable stats prioritize DEX and INT within both point budgets',()=>{
  const basic = [['VIT',95],['LUK',75],['AGI',55],['STR',30]];
  const traits = [['SPL',110],['CON',110],['CRT',110]];
  for(const level of [1,99,199,200,201,250,285]){
    const plan = characterStats.recommendCastStats(level,basic,traits);
    const summary = characterStats.summarize(plan);
    assert.ok(summary.valid);
    assert.equal(plan.level,level);
    assert.ok(plan.DEX>=plan.INT);
    assert.equal(summary.trait.remaining,0);
    if(level<200)assert.equal(plan.SPL,0);
    if(level===285)assert.deepEqual([plan.DEX,plan.INT,plan.SPL,plan.CON,plan.CRT],[130,130,110,110,110]);
  }
});

test('redistributing surplus casting stats preserves the threshold and point budget',()=>{
  const basic = [['VIT',85],['AGI',70],['LUK',65],['STR',25]];
  const traits = [['SPL',110],['CON',110],['CRT',110]];
  const original = characterStats.recommendCastStats(285,basic,traits);
  const plan = characterStats.reallocateCastStats(original,basic,35,'INT');
  assert.ok(characterStats.summarize(plan).valid);
  assert.equal(2*plan.DEX+plan.INT,2*original.DEX+original.INT-35);
  assert.equal(plan.SPL,110);
  assert.ok(plan.VIT>=original.VIT);
});

test('cooldown effects combine flat seconds and milliseconds while respecting disabled equipment',()=>{
  const effects = [
    {name:'全技能冷卻',value:-0.6,unit:'秒'},
    {name:'UR服飾魔法書(冷卻)',value:0.4,unit:'秒'},
    {name:'技能冷卻時間減少',value:300,unit:'ms'},
    {name:'技能冷卻時間減少',value:0.2,unit:'秒'},
    {name:'技能冷卻時間減少',value:0.3,unit:'秒',blocked:'暫停套用'}
  ];
  check(evaluateEffects(effects,{mode:'magic'}).panel.get('全技能冷卻秒'),-1.5);
});

test('weapon energies are matched by the selected skill across the three weapon families',()=>{
  assert.deepEqual(Object.values(weaponEnergies.labels).map(labels=>labels.length),[81,45,46]);
  assert.deepEqual(weaponEnergies.available('聖光打擊(書)'),[
    '善惡能量(聖光打擊)','生體能量(聖光打擊)','悔恨能量(聖光打擊)'
  ]);
  assert.equal(weaponEnergies.matches('善惡能量(聖光打擊-自詠)','聖光打擊(書)'),false);
  assert.equal(weaponEnergies.matches('生體能量(風魔飛鏢 - 構築)','風魔飛鏢-構築'),true);
  assert.equal(weaponEnergies.matches('善惡能量(深淵墳場)','深淵墜落'),true);
  assert.equal(weaponEnergies.matches('悔恨能量(冰刃斬)','毀滅彗星'),false);
  assert.equal(weaponEnergies.matches('','冰刃斬'),false);
});

test('悔恨能量 66578 的精煉增傷與 S 級平衡門檻各自判定',()=>{
  const label='悔恨能量(夜裡的警惕)';
  const item=weaponEnergies.documented[label];
  assert.equal(item.id,'66578');
  assert.equal(item.balanceGrade,'S');
  assert.equal(item.keepAimAt,20);
  assert.equal(weaponEnergies.matches(label,'圓桌舞蹈'),false);
  const boost=n=>item.effects.reduce((total,[,v,,rule])=>{
    assert.deepEqual(rule.skills,['夜裡的警惕']);
    return total+(rule.min>n?0:rule.step?Math.floor(n/rule.step)*v:v);
  },0);
  assert.deepEqual([0,4,8,9,12,15,16,20].map(boost),[10,15,20,30,35,50,55,60]);
});

test('weapon energy options follow the job roster without broadening skill balance matches',()=>{
  assert.deepEqual(weaponEnergies.forJob('善惡','禁咒魔導士',['冰刃斬','毀滅彗星']),[
    '善惡能量(冰刃斬)','善惡能量(毀滅彗星)'
  ]);
  assert.deepEqual(weaponEnergies.forJob('善惡','樞機主教',['聖光打擊(錘)','聖光打擊(書)']),[
    '善惡能量(聖光打擊-自詠)','善惡能量(聖光打擊)','善惡能量(神聖花雨)'
  ]);
  assert.deepEqual(weaponEnergies.forJob('樞機主教','樞機主教',['聖光打擊(錘)']),[]);
  assert.deepEqual(weaponEnergies.forJob('懺悔','阿莉緹亞',['雷霆召喚','大地尖刺']),[]);
  assert.equal(weaponEnergies.matches('善惡能量(聖光打擊-自詠)','聖光打擊(錘)'),false);
});

test('Huajin pieces accumulate their verified refinement bonuses', () => {
  const values = (id,refine) => huajinEquipmentEffects(id,refine).effects.map(({name,unit,value})=>[name+unit,value]);
  assert.deepEqual(values('1270017',6),[['MHP',1200]]);
  assert.deepEqual(values('1270017',7),[['MHP',1900]]);
  assert.deepEqual(values('1270017',8),[['MHP',2600]]);
  assert.deepEqual(values('1270017',9),[['MHP',3800]]);
  assert.deepEqual(values('1270017',10),[['MHP',5000]]);
  assert.deepEqual(values('1270018',9),[['ATK',190],['MATK',190]]);
  assert.deepEqual(values('1270018',10),[['ATK',300],['MATK',300]]);
  assert.deepEqual(values('1270019',10),[['RES',50],['MRES',50]]);
  assert.deepEqual(values('1270020',6),[['被治癒量%',6],['部分恢復道具的 HP 恢復效果%',6]]);
  assert.deepEqual(values('1270020',7),[['被治癒量%',9],['部分恢復道具的 HP 恢復效果%',9]]);
  assert.deepEqual(values('1270020',10),[['被治癒量%',25],['部分恢復道具的 HP 恢復效果%',25]]);
  assert.deepEqual(values('1270021',10),[['MATK%',25]]);
  assert.deepEqual(values('1270022',10),[['ATK%',25]]);
  assert.deepEqual(values('1270018',null),[]);
  assert.equal(huajinEquipmentEffects('99999',10),null);
});

test('element counter stone uses the target attribute at impact and excludes fire resistance reduction on Earth', () => {
  const spell = {attackElement:'neutral',stoneActive:true,fireBloom:true,targetLevel:1};
  assert.deepEqual(elementMatchup({...spell,target:'neutral'}),{
    hitElement:'neutral',effectiveness:100,fireBloomApplies:false,multiplier:1
  });
  assert.deepEqual(elementMatchup({...spell,target:'earth'}),{
    hitElement:'fire',effectiveness:150,fireBloomApplies:false,multiplier:1.5
  });
  assert.deepEqual(elementMatchup({...spell,attackElement:'fire',target:'earth',targetLevel:3}),{
    hitElement:'fire',effectiveness:200,fireBloomApplies:false,multiplier:2
  });
  assert.equal(elementMatchup({...spell,attackElement:'fire',target:'neutral'}).fireBloomApplies,true);
  assert.equal(elementMatchup({...spell,stoneActive:false,target:'earth'}).multiplier,1);
});

test('training monsters use the selected Lv.4 element for direct hits', () => {
  const hit = {trainingTarget:true,attackElement:'fire',targetLevel:4,stoneActive:false,fireBloom:false};
  assert.equal(elementMatchup({...hit,target:'neutral'}).multiplier,1);
  assert.equal(elementMatchup({...hit,target:'earth'}).multiplier,2);
  assert.equal(elementMatchup({...hit,target:'water'}).multiplier,.6);
  assert.equal(elementMatchup({...hit,target:'fire'}).multiplier,0);
  assert.equal(elementMatchup({...hit,target:'ghost',attackElement:'neutral'}).multiplier,0);
  assert.equal(elementMatchup({...hit,target:'fire',stoneActive:true}).multiplier,2);
});

test('element-specific equipment checks the attack attribute before the stone counters the target', () => {
  const effects = [
    {name:'無屬性魔法傷害',value:100,unit:'%'},
    {name:'火屬性魔法傷害',value:500,unit:'%'},
    {name:'聖屬性物理傷害',value:100,unit:'%'},
    {name:'對全屬性魔物的魔法攻擊增加',value:50,unit:'%'}
  ];
  const panels = (mode,attackElement) => evaluateEffects(effects,{mode,attackElement,element:'earth'}).panel;
  assert.deepEqual([...panels('magic','neutral')],[['elementMagic',100],['element',50]]);
  assert.deepEqual([...panels('magic','fire')],[['elementMagic',500],['element',50]]);
  assert.equal(panels('physical','neutral').has('elementAttack'),false);
  assert.equal(panels('physical','holy').get('elementAttack'),100);
});

test('JRO ATK% adds once to physical rank without converting other sources',()=>{
  const card={name:'ATK',unit:'%',source:'鎧甲卡片 (JRO)闇答萊屍幻影卡片'};
  const effects=[{...card,value:6},{...card,value:20},{...card,value:15,blocked:'需搭配'},
    {...card,value:18,source:'武器詞條'},{name:'全階級物理傷害',unit:'%',value:35}];
  for(const rank of ['normal','boss']){
    const {panel,results}=evaluateEffects(effects,{mode:'physical',rank});
    assert.equal(panel.get('rank'),61);
    assert.equal(panel.has('atkPercent'),false);
    assert.equal(results[2].note,'需搭配');
    assert.match(results[3].note,/不計入/);
    assert.equal(evaluateEffects(effects.slice(3),{mode:'physical',rank}).panel.get('rank'),35);
  }
  assert.equal(evaluateEffects(effects,{mode:'magic'}).panel.has('rank'),false);
});

test('ordinary ATK percent does not change panel damage', () => {
  const estimate = damageEstimate({...base, mode:'physical'});
  check(estimate.before,4356);
  check(estimate.after,3267);
});

test('magic attack percent multiplies the separate target term', () => {
  const estimate = damageEstimate({...base, mode:'magic'});
  check(estimate.before,3484.8);
  check(estimate.after,2613.6);
});

test('invalid skill or reduction stays unresolved and full reduction produces zero', () => {
  assert.equal(damageEstimate({...base,mode:'magic',skillPercent:null}),null);
  assert.equal(damageEstimate({...base,mode:'magic',reduction:101}),null);
  assert.equal(damageEstimate({...base,mode:'magic',reduction:100}).after,0);
});

test('hard MDEF ignore adds eligible sources, caps at 100% and keeps final reduction independent',()=>{
  const effects = [
    {name:'無視所有種族的魔法防禦',value:50,unit:'%'},
    {name:'無視全階級的魔法防禦',value:55,unit:'%'},
    {name:'無視 MDEF',value:50,unit:'%',blocked:'需搭配'}
  ];
  const {panel} = evaluateEffects(effects,{mode:'magic'});
  assert.deepEqual(magicDefense(200,panel.get('ignoreMdef')),{ignore:100,effective:0,multiplier:1});
  const {ignore,effective,multiplier} = magicDefense(201,50);
  assert.equal(ignore,50);
  assert.equal(effective,100);
  check(multiplier,.55);
  const result = damageEstimate({...base,mode:'magic',mdefMultiplier:multiplier});
  check(result.after,damageEstimate({...base,mode:'magic'}).after*.55);
  assert.equal(evaluateEffects(effects,{mode:'physical'}).panel.has('ignoreMdef'),false);
});

test('exemption flags apply without a roll value and the panel penalty only scales weapon ATK',()=>{
  const effects = [{name:'刪除對武器大小的懲罰',value:null},{name:'無視武器體型懲罰',value:null}];
  assert.equal(evaluateEffects(effects,{mode:'physical'}).panel.get('ignoreWeaponSize'),1);
  assert.equal(evaluateEffects(effects,{mode:'magic'}).panel.has('ignoreWeaponSize'),false);
  const scenario = {...base,mode:'physical',weaponAttack:400};
  const full = damageEstimate(scenario);
  check(damageEstimate({...scenario,weaponSizeMultiplier:.5}).after,full.after*.8);
});

test('武器值最大化只追加武器浮動，受體型修正且不影響魔法',()=>{
  const weapon={ATK:260,'武器等級':5,refine:'20',grade:'SS'};
  assert.equal(weaponRollBonus(weapon),65);
  assert.equal(weaponRollBonus(weapon,101),25);
  assert.equal(weaponRollBonus({ATK:260}),null);
  const panel={...base,mode:'physical',attack:1974,weaponAttack:260,weaponSizeMultiplier:0.5};
  check(damageEstimate({...panel,weaponRoll:65}).after,damageEstimate({...panel,attack:2006.5}).after);
  const magic={...base,mode:'magic'};
  assert.deepEqual(damageEstimate({...magic,weaponRoll:65}),damageEstimate(magic));
});

test('negative damage becomes one after mitigation in either panel formula', () => {
  const values = {...base.values,final:-200};
  for(const mode of ['physical','magic']){
    const estimate = damageEstimate({...base,mode,values});
    assert.ok(estimate.before<0);
    assert.equal(estimate.after,1);
    assert.equal(damageEstimate({...base,mode,values,reduction:100}).after,0);
    assert.equal(damageEstimate({...base,mode,values:{...values,final:-100}}).after,0);
  }
});

test('mitigation preserves the coefficient and gives nonzero hits a minimum of one', () => {
  assert.equal(remainingFactor(99.93),0.0007);
  assert.equal(remainingFactor(99.9999999),1e-9);
  assert.equal(remainingFactor(99.9999999999),1e-12);
  const result = damageEstimate({...base,mode:'magic',reduction:99.9999999999});
  assert.ok(result.before>0 && result.before*1e-12<1);
  assert.equal(result.after,1);
  assert.equal(damageEstimate({...base,attack:0,mode:'magic',reduction:99.9999999999}).after,0);
});

test('collection bonuses match the attack mode and selected range', () => {
  const totals = new Map([
    ['MATK',100], ['MATK%',10], ['P.ATK',4], ['全階級物理/魔法傷害%',2],
    ['全階級魔法傷害%',5], ['近距離傷害%',3], ['遠距離傷害%',7],
    ['全屬性魔法傷害%',8], ['水屬性魔法傷害%',20], ['技能終傷%',100]
  ]);
  const magic = collectionDamageValues(totals,'magic','');
  assert.equal(magic.attack,100);
  assert.equal(magic.values.matkPercent,10);
  assert.equal(magic.values.patk,0);
  assert.equal(magic.values.rank,7);
  assert.equal(magic.values.elementMagic,8);
  assert.equal(magic.values.final,0);
  const physical = collectionDamageValues(totals,'physical','遠距離');
  assert.equal(physical.values.rank,2);
  assert.equal(physical.values.range,7);
  assert.equal(physical.values.patk,4);
  assert.equal(collectionDamageValues(totals,'physical','').needsRange,true);
});

test('the six-stage physical formula keeps weapon ATK, skill balance and final categories separate', () => {
  const scenario = {
    inputs:{BLV:120,STR:100,DEX:50,LUK:30,POW:20,weaponAtk:1000,refineAtk:50,cardAtk:100,
      poison:20,specificSkill:10,allSkill:20,areaDamage:20},
    values:{element:20,race:30,rank:10,size:40,elementAttack:25,atkPercent:15,
      patk:20,range:20,crit:30,crate:10,final:25},
    skill:{original:200,balance:10,skillFinal:15},
    groups:[50,10],reduction:99.93,ranged:true
  };
  const result = detailedPhysicalDamage(scenario);
  [502,1175,6891.885,13841.35272,71255.28380256,169008.626269197].forEach((expected,index)=>
    check(result.stages[index],expected)
  );
  check(result.after,118.3060383884379);
  const hit=options=>detailedPhysicalDamage({...scenario,
    values:{...scenario.values,criticalMode:loadoutCritical(options).formula}}).before;
  const normal=hit({skill:'風暴衝擊'});
  check(hit({skill:'風暴斬擊'}),normal*1.15*1.5);
  check(hit({skill:'風暴斬擊',books:['UR服飾魔法書(爆擊傷害)']}),normal*1.3*1.5);
  const maximized=detailedPhysicalDamage({...scenario,weaponRoll:65,weaponSizeMultiplier:.5});
  check(maximized.stages[1],(1125+65)*.5+50);
  const penalized = detailedPhysicalDamage({...scenario,weaponSizeMultiplier:.5});
  assert.equal(penalized.stages[0],result.stages[0]);
  check(penalized.stages[1],612.5);
  assert.ok(penalized.after<result.after);
  assert.equal(detailedPhysicalDamage({...scenario,reduction:99.9999999999}).after,1);
  assert.equal(detailedPhysicalDamage({...scenario,groups:[-200]}).after,1);
});

test('magic breakdown uses entered MATK components and optional critical factors', () => {
  const scenario = {
    inputs:{traitMatk:300,weaponMatk:600,refineMatk:50,equipmentMatk:50,specificSkill:0,allSkill:0,areaDamage:20},
    values:{matkPercent:10,element:0,race:0,rank:0,size:0,elementMagic:0,smatk:0,crit:20,crate:10,final:5},
    skill:{original:200,balance:10,skillFinal:10},groups:[25],reduction:0
  };
  const normal = detailedMagicDamage({...scenario,critical:false});
  assert.deepEqual(normal.stages.slice(0,4),[300,650,700,1100]);
  check(normal.before,4192.65);
  check(detailedMagicDamage({...scenario,mdefMultiplier:magicDefense(200,0).multiplier}).before,normal.before*.4);
  assert.equal(detailedMagicDamage({...scenario,reduction:99.9999999999}).after,1);
  assert.equal(detailedMagicDamage({...scenario,groups:[-200]}).after,1);
  const critical = detailedMagicDamage({...scenario,critical:true});
  check(critical.before,normal.before*1.2*1.1);
  const fullCritical = detailedMagicDamage({...scenario,values:{...scenario.values,criticalMode:'crit'},critical:true});
  const skillCritical = detailedMagicDamage({...scenario,values:{...scenario.values,criticalMode:'skill'},critical:true});
  check(fullCritical.before,normal.before*1.2*1.5);
  check(skillCritical.before,normal.before*1.1*1.5);
});

test('rank damage from the upgraded Kiel card applies to normal and boss monsters',()=>{
  const effects=[{name:'對一般和首領階級的魔法傷害',value:20,unit:'%'}];
  for(const rank of ['normal','boss']){
    assert.equal(evaluateEffects(effects,{mode:'magic',rank}).panel.get('rank'),20);
    assert.equal(evaluateEffects(effects,{mode:'magic',rank,race:'player'}).panel.has('rank'),false);
  }
  assert.equal(evaluateEffects(effects,{mode:'magic',rank:''}).panel.has('rank'),false);
});

test('crystal points scale the crystal contribution and both critical settings keep the same CRATE multiplier', () => {
  const {pointTotal,criticalFactors,effect} = require('../shadow-crystal-data.js');
  assert.equal(pointTotal(300,effect('特殊物理',10).value,50),450);
  assert.equal(pointTotal(200,effect('特殊暴傷',10).value,24),262);
  assert.equal(pointTotal(260,0,50),260);
  assert.deepEqual(criticalFactors(80,50,'crit'),{crit:1.8,crate:1.9});
  assert.deepEqual(criticalFactors(80,50,'skill'),{crit:1.4,crate:1.9});
});

test('技能本身可爆擊才啟用技爆，核對武器和正午狀態，不把一般爆傷或連擊當成來源',()=>{
  const skills = ['風暴斬擊','天龍擊刺','光芒之矛','三連雷射','混亂的荊棘','十字斬','野蠻衝擊','心靈震波','十字斬擊',
    '狂暴射擊','追跡射擊','聖光打擊(書)','聖光打擊(錘)','爆破衝擊','第三擊 癒治','烈火氣彈',
    '漸進狙擊','詭影閃光','狂野射擊','巨型音速投擲','鐵虎空心爪','鐵虎亂舞'];
  for(const skill of skills){
    assert.equal(loadoutCritical({skill}).formula,'skill',skill);
    assert.equal(loadoutCritical({skill,books:['UR服飾魔法書(爆擊傷害)']}).formula,'crit',skill);
  }
  for(const skill of ['獨一槍彈','螺旋射擊']){
    assert.equal(loadoutCritical({skill,weaponType:'手槍'}).formula,'none');
    assert.equal(loadoutCritical({skill,weaponType:'來福槍'}).formula,'skill');
  }
  assert.equal(loadoutCritical({skill:'天晨一陽'}).formula,'none');
  assert.equal(loadoutCritical({skill:'天晨一陽',noon:true}).formula,'skill');
  for(const skill of ['神秘幻滅','毀滅彗星','冰刃斬','toString','']){
    assert.equal(loadoutCritical({skill,noon:true,stones:['爆擊連擊石'],books:['爆擊傷害']}).formula,'none');
    assert.equal(loadoutCritical({skill,stones:['技能爆擊石']}).formula,'skill');
    for(const stones of [['技能爆擊石','爆擊傷害石'],['爆擊傷害石','技能爆擊石']]){
      assert.equal(loadoutCritical({skill,stones,books:['UR服飾魔法書(技能爆擊)']}).formula,'crit');
    }
  }
});

test('兩個特殊收藏分別核對實際 JRO 件數，完整爆傷優先，停止套用時回到技能或手動設定',()=>{
  const full='特殊收藏|25|黑暗的祝聖信仰',half='特殊收藏|36|覺醒阿爾忒彌斯力量';
  const resolve=(jroCount,...keys)=>loadoutCritical({jroCount,collections:new Set(keys),requested:'none'});
  assert.equal(resolve(4).formula,'none');
  assert.equal(resolve(4,'普通收藏|25|黑暗的祝聖信仰').formula,'none');
  assert.equal(resolve(2,full,half).formula,'none');
  assert.equal(resolve(3,full).formula,'crit');
  assert.equal(resolve(3,half).formula,'none');
  assert.equal(resolve(4,half).formula,'skill');
  const both=resolve(4,half,full);
  assert.deepEqual(both.automatic,['黑暗的祝聖信仰']);
  assert.deepEqual(both.superseded,['覺醒阿爾忒彌斯力量']);
  assert.ok(both.conditions.every(item=>item.met));
  assert.equal(both.formula,'crit');
});

test('automatic critical sources take precedence over the saved fallback and apply each factor once', () => {
  const resolved = resolveCritical({requested:'none',forced:true,full:false});
  assert.deepEqual(resolved,{active:true,formula:'skill'});
  const normal = damageEstimate({...base,mode:'magic'});
  const result = damageEstimate({...base,mode:'magic',values:{
    ...base.values,crit:80,crate:50,criticalMode:resolved.formula
  }});
  check(result.before,normal.before*1.4*1.9);
  assert.deepEqual(resolveCritical({forced:true,full:false,mode:'magic'}),{active:true,formula:'skill'});
  for(const requested of ['none','skill','crit']){
    assert.deepEqual(resolveCritical({requested,forced:false,full:true}),{active:true,formula:'crit'});
    assert.deepEqual(resolveCritical({requested,forced:true,full:true}),{active:true,formula:'crit'});
  }
  assert.deepEqual(resolveCritical({requested:'crit',forced:true}),{active:true,formula:'skill'});
  assert.deepEqual(resolveCritical({requested:'crit'}),{active:true,formula:'crit'});
  assert.deepEqual(resolveCritical({requested:'none'}),{active:false,formula:'none'});
  const full = damageEstimate({...base,mode:'magic',values:{...base.values,crit:80,crate:50,criticalMode:'crit'}});
  check(full.before,normal.before*1.8*1.9);
  const withoutCritical = damageEstimate({...base,mode:'magic',values:{...base.values,crit:60,crate:50,criticalMode:'none'}});
  check(withoutCritical.before,normal.before);
});

test('UR2 Lv.3 bonuses follow the stone conditions and verified caps', () => {
  const effect = (name,options) => ur2StoneEffect(ur2Stones.get(name),options);
  assert.deepEqual([...ur2Stones.values()].map(stone=>stone.id),[68591,68588,69945,68597,68590,68589,68587,68586,68585,68584]);
  assert.equal(effect('屬性克制石',{mode:'physical'}).amount,50);
  assert.equal(effect('屬性克制石',{mode:'magic'}).amount,50);
  assert.equal(effect('全屬性魔法終傷石',{mode:'magic'}).amount,90);
  assert.match(effect('全屬性魔法終傷石',{mode:'physical'}).note,/限魔法/);
  assert.equal(effect('物理滲透石',{mode:'physical',defense:109}).amount,24);
  assert.equal(effect('魔法滲透石',{mode:'magic',defense:129}).amount,28.8);
  assert.equal(effect('魔法滲透石',{mode:'magic',defense:9}).amount,0);
  assert.match(effect('物理滲透石',{mode:'physical'}).note,/DEF/);
  assert.match(effect('魔法滲透石',{mode:'physical',defense:99}).note,/限魔法/);
  assert.equal(effect('遠距離物理終傷石',{mode:'physical',range:'遠距離'}).amount,90);
  assert.match(effect('近距離物理終傷石',{mode:'physical',range:'遠距離'}).note,/限近距離/);
  assert.equal(effect('再次施放石',{mode:'magic'}).amount,60);
  assert.equal(effect('物理連擊石',{mode:'physical',stacks:100}).amount,100);
  assert.match(effect('魔法連擊石',{mode:'magic',stacks:101}).note,/0～100/);
  assert.equal(effect('爆擊連擊石',{mode:'magic',critical:true,stacks:75}).amount,75);
  assert.match(effect('爆擊連擊石',{mode:'magic',critical:true,stacks:76}).note,/0～75/);
  assert.match(effect('爆擊連擊石',{mode:'magic',critical:false,stacks:75}).note,/未設定爆擊/);
});

test('advanced shadow crystals use their own grades and count the highest copy once', () => {
  assert.equal(shadowCrystalId('技能終傷（乘算）'),'69705');
  assert.equal(shadowCrystalId('魔法範圍終傷高級結晶'),'69700');
  assert.equal(shadowCrystalId('對全階級終傷'),undefined);
  for(const [id,expected] of [
    ['69705',[2,3,4,5,6]],['69706',[2,3,4,5,6]],['69707',[2,3,4,5,6]],['69709',[2,3,4,5,6]],
    ['69698',[15,15,15,15,15]],['69700',[15,15,15,15,15]],
    ['69702',[3,3,4,7,8]],['69703',[3,3,4,7,8]],['69704',[3,3,4,7,8]]
  ])assert.deepEqual(shadowCrystalEffects(['D','C','B','A','S'].map(grade=>({id,grade}))).map(row=>row.value),expected);
  assert.equal(advancedShadowCrystals.size,9);

  const effects = shadowCrystalEffects([
    {id:'69707',grade:'D'},{id:'69707',grade:'S'},{id:'69707',grade:'S'},
    {id:'69706',grade:''},{id:'69709',grade:'A'},
    {id:'69705',grade:'S'},{id:'69704',grade:'B'},
    {id:'69702',grade:'S'},{id:'69703',grade:'A'},{id:'69698',grade:'D'},{id:'69700',grade:'S'}
  ]);
  assert.match(effects[0].blocked,/同名/);
  assert.match(effects[2].blocked,/同名/);
  assert.match(effects[3].blocked,/評級/);
  const melee = evaluateEffects(effects,{mode:'physical',area:'area',attackRange:'近距離'});
  assert.deepEqual(Object.fromEntries(melee.panel),{
    sizeFinal:6,elementFinal:5,shadowSkillFinal:6,allSkill:4,shadowMeleeFinal:8,shadowPhysicalAreaFinal:15
  });
  const ranged = evaluateEffects(effects,{mode:'physical',area:'single',attackRange:'遠距離'});
  assert.equal(ranged.panel.get('rangedFinal'),7);
  assert.equal(ranged.panel.has('shadowPhysicalAreaFinal'),false);
  const magic = evaluateEffects(effects,{mode:'magic',area:'area'});
  assert.deepEqual(Object.fromEntries(magic.panel),{
    sizeFinal:6,elementFinal:5,shadowSkillFinal:6,allSkill:4,shadowMagicAreaFinal:15
  });
});

test('selected affixes and leveled runes use the active mode and combat conditions', () => {
  const rune = runeEffects({
    base:'2效果:\nAtk+50,P.Atk+10。',refine:'強化每+1,Atk+10,Patk+1。',permanent:'強化每+5,Atk+5,Patk+1。'
  },15);
  const effects = [
    ...rune.effects,{name:'MATK',value:30,unit:'%'},{name:'SPL',value:15},
    {name:'對首領類魔物的物理攻擊增加',value:15,unit:'%'},
    {name:'對全種族魔物最終傷害',value:25,unit:'%'},
    {name:'UR服飾魔法書(背刺)',value:150,unit:'%'},
    {name:'UR服飾魔法書(物理範圍)',value:90,unit:'%'}
  ];
  const phy = evaluateEffects(effects,{mode:'physical',position:'back',area:'area',rank:'boss'});
  assert.deepEqual([...phy.panel],[['atk',215],['patk',28],['rank',15],['raceFinal',25],['backFinal',150],['areaDamage',90]]);
  assert.equal(phy.skill.get('SPL'),15);
  const magic = evaluateEffects(effects,{mode:'magic',position:'front',area:'single',rank:'normal'});
  assert.deepEqual([...magic.panel],[['matkPercent',30],['raceFinal',25]]);
  assert.deepEqual(runeEffects({
    base:'魔法攻擊時,5%機率觸發全屬性魔法傷害+100%,持續5秒',
    refine:'強化每+5,觸發機率+3%',permanent:'強化每+3,全屬性魔法傷害+2%'
  },6).effects,[{name:'全屬性魔法傷害',value:4,unit:'%'}]);
});

test('verified pet gear applies the correct intimacy tier, level intervals and refinements', () => {
  const armor='進階寵物神聖裝甲';
  const gear=(name,intimacy,level,refine)=>petGearEffects(name,{intimacy,level,refine});
  assert.deepEqual(gear(armor,'normal',10,2).map(effect=>effect.value),[20,20,20]);
  assert.deepEqual(gear(armor,'friendly',10,2).map(effect=>effect.value),[30,30,30,7,7]);
  assert.deepEqual(gear(armor,'close',10,2).map(effect=>effect.value),[50,50,50,20,20]);
  const necklace=gear('進階寵物銀月項鍊','close',9,4);
  assert.deepEqual(necklace.map(({name,value})=>[name,value]),[
    ['SPL',70],['CON',70],['CRT',70],['魔法終傷',27],['無視魔法特殊抗性',20]
  ]);
  const earrings=gear('進階寵物夢境耳環','close',10,4);
  assert.equal(evaluateEffects(earrings,{mode:'physical'}).panel.get('final'),30);
  assert.equal(evaluateEffects(earrings,{mode:'magic'}).panel.has('final'),false);
  assert.equal(gear('寵物銀月項鍊','close',10,4),null);
});

test('pet eggs expose skills and apply verified target and defense conditions', () => {
  const condition={mode:'magic',element:'dark',race:'formless'};
  const low=petEffects('9185',{baseLevel:99,baseVit:0});
  assert.equal(evaluateEffects(low.effects,condition).panel.size,0);
  const eligible=petEffects('9185',{baseLevel:100,baseVit:0});
  assert.deepEqual([...evaluateEffects(eligible.effects,condition).panel],[['element',10],['race',10]]);
  assert.deepEqual([...evaluateEffects(eligible.effects,{...condition,race:'other'}).panel],[['element',10]]);
  assert.deepEqual(petEffects('9163',{baseLevel:100,baseVit:29}).effects,[{name:'DEF',value:60},{name:'MDEF',value:6}]);
  assert.deepEqual(petEffects('9165',{baseLevel:1,baseVit:0}).description,['可使用 化學鎧甲保護 Lv.5']);
});

test('shadow ratings enable bonuses from checked collections and preserve damage type', () => {
  assert.deepEqual([...shadowGrades.values()],[5,4,3,2,1,0]);
  const selected=new Set([
    '特殊收藏|69|影子華麗金屬光芒','特殊收藏|71|萬神陣列','特殊收藏|72|吸血鬼的火花',
    '特殊收藏|73|伊卡魯斯的喧鬧','特殊收藏|74|驚駭幻獸之略','特殊收藏|84|英雄擁護者的記憶'
  ]);
  const effects=shadowCollectionEffects(selected,{gradeTotal:5,huajinCount:2});
  assert.deepEqual([...evaluateEffects(effects,{mode:'magic'}).panel],[['crateIncrease',6],['smatkIncrease',4],['elementFinal',5]]);
  assert.deepEqual([...evaluateEffects(effects,{mode:'physical'}).panel],[['crateIncrease',6],['patkIncrease',4],['rangedFinal',5]]);
  assert.deepEqual(shadowCollectionEffects(new Set(),{gradeTotal:24,huajinCount:6}),[]);
});

test('減傷後單下傷害達千萬以 K 顯示，捨去不足千的尾數',()=>{
  assert.equal(formatSingleHit(46029971.72),'46,029K');
  assert.equal(formatSingleHit(10000000),'10,000K');
  assert.equal(formatSingleHit(9999999.99),'9,999,999.99');
  assert.equal(formatSingleHit(58917),'58,917');
  assert.equal(formatSingleHit(0),'0');
});

test('VIP 隨身施放按卡種帶入，同名右上角技能獨立計點',()=>{
  const all=['加速術','天使之賜福','聖母之頌歌','天使之障壁','神威祈福','犧牲祈福','風之步','聖母之祈福','聖典','全心奉獻','祝福讚歌'];
  for(const [tier,n] of Object.entries({copper:2,silver:4,gold:7,diamond:11})){
    const vip=new Set([tier]);
    const portable=vipBenefits(vip).buffs;
    assert.deepEqual(portable,all.slice(0,n));
    const result=pointBuffs.selection({vip,selected:new Map([[2,null],[3,null]])});
    assert.equal(result.spent,10);
    assert.deepEqual(result.levels,{increaseAgi:10,blessing:10});
  }
  const {effects}=battleBuffs({skills:{assumptio:5,fidus:3,benedictum:4}});
  const totals=Object.fromEntries(effects.map(e=>[e.name,e.value]));
  assert.deepEqual(totals,{DEF:250,'被治癒量':10,SPL:6,WIS:6,STA:6,POW:8,CRT:8,CON:8});
});

test('右上角 BUFF 費用、VIP 推薦、積分和十招上限',()=>{
  const costs={12:20,14:5,15:7,16:7,17:10,18:10,19:7,20:10,21:10,22:15,23:15,24:15,25:15,26:15,27:15,28:15,29:15,30:15,32:25};
  for(const [id,price] of Object.entries(costs))assert.equal(pointBuffs.entries.find(e=>e.id===+id).cost,price);
  const vip=new Set(['copper','silver','gold']);
  const base={mode:'physical',element:'neutral',critical:true,selected:new Map(),vip};
  const selected=new Map([2,3,4,5,6,7,8,9,10].map(i=>[i,null]));
  const fill=pointBuffs.selection({...base,selected,discount:25,automatic:true});
  assert.equal(fill.choices.length,10);

  assert.equal(fill.choices.filter(e=>e.automatic).length,1);
  selected.set(11,null).set(12,null);
  assert.equal(pointBuffs.selection({...base,selected}).choices.length,10);
});

test('最佳單下比較倍率乘區、爆擊、VIP、折扣與預算',()=>{
  const project=ids=>{
    const inputs={atk:100,crit:1};
    for(const id of ids){
      inputs.atk+=({60:200,22:45,23:44,6:2}[id]||0);
      if(id===28)inputs.crit+=1;
    }
    return {inputs,key:JSON.stringify(inputs),score:()=>inputs.atk*inputs.crit};
  };
  const settings={mode:'physical',critical:false,vip:new Set(['copper','gold']),budget:100};
  const solve=opts=>pointBuffs.optimize({...settings,...opts},project);
  assert.equal(solve({}).hit,300);
  assert.equal(solve({critical:true}).hit,382);
  assert.equal(solve({critical:true,discount:25}).hit,690);
  assert.equal(solve({vip:new Set(['copper'])}).hit,191);
  assert.equal(solve({vip:new Set(['diamond'])}).hit,102);
  assert.ok(solve({budget:7}).cents<=700);
  assert.equal(solve({budget:15}).hit,145);
  assert.equal(solve({budget:0}).cents,0);
  assert.ok(solve({budget:999}).cents<=30000);
  assert.ok(solve({budget:300}).ids.length<=10);
});

test('右上 BUFF 補登原價與物理、魔法武器上限',()=>{
  const prices={61:7,33:15,34:15,36:30,37:35,38:25,39:45,41:25,42:25,43:30,44:30,46:30,47:25,48:25,49:25,50:20,51:20,52:30,53:30,55:20,57:20};
  for(const [id,cost] of Object.entries(prices))assert.equal(pointBuffs.entries.find(row=>row.id===Number(id)).cost,cost);
  const solve=(mode,budget,tiers=['silver','copper'])=>pointBuffs.optimize({mode,budget,vip:new Set(tiers)},ids=>{
    const inputs={atk:ids.includes(47)||ids.includes(61)?200:100};
    return {inputs,key:String(inputs.atk),score:()=>inputs.atk};
  });
  assert.equal(solve('physical',300,['diamond','gold','silver']).hit,100);
  assert.equal(solve('physical',7).hit,200);
  assert.equal(solve('magic',24).hit,100);
  assert.equal(solve('magic',25).hit,200);
});

test('台服 BUFF 等級、物魔增益與抗性分開計算',()=>{
  const atlas=Object.values(require('../data/twro-atlas-skills.json').skills);
  for(const entry of pointBuffs.entries){
    assert.ok(entry.description.trim());
    const text=atlas.find(row=>row[0]===entry.skillId && entry.skillId)?.[2];
    const max=text?.match(/MAX\s*Lv\s*:?\s*(\d+)/i);
    if(max)assert.equal(entry.level,[39,47].includes(entry.id)?1:Number(max[1]),entry.name);
  }
  const vip=new Set(['silver','gold','copper']);
  const choose=ids=>pointBuffs.selection({vip,selected:new Map(ids.map(id=>[id,null]))});
  const {effects}=choose([10,31,34,35,42,46,52,57]);
  const physical=evaluateEffects(effects,{mode:'physical'}).panel;
  const magic=evaluateEffects(effects,{mode:'magic'}).panel;
  assert.equal(physical.get('atk'),140);
  assert.equal(physical.has('atkPercent'),false);
  assert.equal(physical.get('ignoreDef'),25);
  assert.equal(magic.get('ignoreMdef'),25);
  assert.equal(magic.get('matkPercent'),10);
  assert.equal(magic.get('matk'),50);
  assert.equal(magic.get('smatk'),25);
  assert.equal(magic.get('elementMagic'),20);
  assert.equal(magic.get('變動詠唱%'),-10);
  assert.deepEqual(choose([48,49]).effects,[]);
  const souls=choose([43,44,45,46]);
  assert.deepEqual(souls.active.map(row=>row.id),[43]);
  assert.equal(souls.spent,30);
});

test('鎧甲鑑定依洗詞畫面分欄加權，龍甲第三詞依賴第二詞',()=>{
  const build=require('../armor-identify.js');
  const pools=require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../equipment-affix-data.js'),'utf8')+'\nSTARRO_EQUIPMENT_AFFIXES');
  const kaiser=build('kaiser',pools), dragon=build('dragon',pools);
  assert.deepEqual(kaiser.lines.map(l=>l.terms.length).join(','),'15,15,18');
  assert.equal(dragon.lines.map(l=>l.terms.length).join(','),'15,10,8');
  assert.equal(kaiser.lines[0].terms.find(t=>t.label==='ATK +12～15%').weight,1.33);
  assert.equal(kaiser.lines[1].terms.find(t=>t.label==='ATK +12～15%').weight,1.67);
  assert.equal(dragon.lines[0].total,100);
  for(const [pool,n,count] of [[dragon,.51,1],[dragon,.50,2],[dragon,.26,2],[dragon,.25,3],[kaiser,.6,2],[kaiser,.59,3]]){
    assert.equal(pool.roll(()=>n).length,count);
  }
});

test('夜行使前段以空裝為基準，機關槍採 DEX，兩張武器百分比卡合計後才取整',()=>{
  const {nightFrontAtk,nightWeaponBonus}=require('../damage-calculator.js');
  for(const [STR,DEX,LUK,POW,gun,result] of [
    [134,134,136,131,false,923],[134,141,136,141,false,975],[149,149,151,131,false,946],
    [134,134,136,161,true,1073],[164,164,166,176,true,1194],[164,171,166,196,true,1301],
    [194,201,196,211,true,1422],[204,211,206,211,true,1438]
  ])assert.equal(nightFrontAtk({STR,DEX,LUK,POW},gun),result);
  for(const [base,flat,rate,result] of [[0,73,10,0],[260,141,10,40],[260,214,10,47],[260,214,20,94],[260,295,20,111]]){
    assert.equal(nightWeaponBonus(base,flat,rate),result);
  }
});

test('seven gatling hits form one cast and DPS uses the cast rate once',()=>{
  const {castDamage,instantCastDamage}=require('../damage-calculator.js');
  const watch=skillCooldowns.hitProfile('夜裡的警惕',5,'懺悔機關槍');
  for(const [single,total] of [[8736,61152],[19787,138509]]){
    const cast=castDamage(total,watch);
    assert.deepEqual(cast,{single,total,hits:7,divisor:7});
    assert.equal(instantCastDamage(0,0,total,0.5,null,{noVariable:true}).dps,total*2);
    assert.equal(instantCastDamage(0,0,total,0.5,null,{cycle:2}).dps,total/2);
    assert.equal(castDamage(total,watch,3).total,3*single);
    assert.equal(castDamage(single,watch,7,'single').total,total);
  }
  assert.equal(skillCooldowns.hitProfile('夜裡的警惕',5,'霰彈槍').hits,4);
  assert.equal(castDamage(1,watch).total,7);
  assert.equal(castDamage(0,watch).total,0);
  assert.equal(castDamage(100,watch,1.5),null);
});

test('multi-hit references distinguish repeated, already summed and periodic skills',()=>{
  const {castDamage}=require('../damage-calculator.js');
  for(const [skill,level,hits,total] of [['圓桌舞蹈',10,1,300],['三連雷射',5,3,900],
    ['風暴斬擊',3,3,900],['冰刃斬',5,3,300],['毀滅彗星',5,10,300],['大暴雨',5,12,3600],
    ['超自然波',5,14,2100],['雷霆陣地',5,10,3000],['飛刀-旋轉',10,12,1200],['玄鹿葉風',7,15,4500],['未收錄',1,1,300]]){
    const cast=castDamage(300,skillCooldowns.hitProfile(skill,level));
    assert.deepEqual([cast.hits,cast.total],[hits,total],skill);
  }
});

test('physical panels use the same front term for any job and explicit zero rear',()=>{
  const {panelFrontAtk}=require('../damage-calculator.js');
  assert.equal(panelFrontAtk({hasInput:true,hasRear:true,front:800,rear:0}),800);
  assert.equal(panelFrontAtk({hasInput:true,hasRear:true,front:800},{front:999}),800);
  assert.equal(panelFrontAtk({hasInput:false},{front:1073}),1073);
  assert.equal(panelFrontAtk({hasInput:true,hasRear:false,front:1000}),0);
  assert.equal(panelFrontAtk({hasInput:false}),0);
});

test('physical front bypasses target factors and only the rear receives weapon size and roll',()=>{
  const args={...base,mode:'physical',skillPercent:100,attack:1000,frontAtk:400,
    weaponAttack:200,weaponRoll:60,weaponSizeMultiplier:0.5};
  const front=800, rear=(600-100+30)*1.5;
  check(damageEstimate(args).before,front+rear*1.2*1.1*1.1);
  check(damageEstimate({...args,values:{...args.values,size:200}}).before,front+rear*1.2*1.1*3*1.1);
  check(damageEstimate({...args,frontAtk:0}).before,930*1.5*1.2*1.1*1.1);
  check(damageEstimate({...args,frontAtk:1000,weaponRoll:0}).before,2000);
  check(damageEstimate({...args,mode:'magic'}).before,damageEstimate({...args,mode:'magic',frontAtk:0}).before);
});

test('weapon and mask use the same panel rule, with Round Trip as independent check',()=>{
  for(const [front,rear,patk,con,size,dance,watch] of [
    [1073,901,171,42,33,1201,8736],[1194,1091,179,57,248,2621,19787]
  ]){
    for(const vigil of [false,true]){
      const estimate=damageEstimate({mode:'physical',attack:front+rear,frontAtk:front,weaponRoll:65,
        values:{...base.values,element:18,rank:0,race:14,size,elementAttack:0,range:25,patk},
        skillPercent:vigil ? (14000+3*con)*2.51*7.07 : 6275,
        extraMultiplier:1.18*(vigil?1.83:1.55),defMultiplier:vigil?1:0.9,reduction:99.93});
      const ratio=estimate.after/(vigil ? 7*watch : dance);
      assert.ok(Math.abs(ratio-1)<(vigil?0.006:0.035),String(ratio));
    }
  }
});

test('silver bullets add 10 equipment ATK once for the measured gun skills',()=>{
  const {silverBulletAtk}=require('../damage-calculator.js');
  const shot=(skill,weapon='830010',mode='physical',enabled=true)=>silverBulletAtk(enabled,mode,'夜行使',weapon,skill);
  for(const skill of ['圓桌舞蹈','夜裡的警惕']){
    assert.equal(shot(skill),10);
    assert.equal(shot(skill,'830010','physical',false),0);
    assert.equal(shot(skill,'830010','magic'),0);
    assert.equal(shot(skill,''),0);
  }
  assert.equal(shot('狂野射擊'),0);
});

test('physical panel and component inputs agree for the same ATK across ranges',()=>{
  for(const ranged of [true,false]){
    const values={...base.values,range:25,patk:22,race:14,size:33,criticalMode:'none'};
    const panel=damageEstimate({mode:'physical',attack:800,frontAtk:300,values,skillPercent:100,reduction:0});
    const detailed=detailedPhysicalDamage({
      inputs:{BLV:200,STR:0,DEX:195,LUK:30,POW:40,weaponAtk:350,refineAtk:100,cardAtk:50,
        poison:0,specificSkill:0,allSkill:0,areaDamage:0},
      values,skill:{original:100,balance:0,skillFinal:0},groups:[],reduction:0,ranged,meleeBonus:25
    });
    assert.deepEqual(panel.physical,detailed.physical);
    check(panel.physical.front,600);
    check(panel.physical.back,500*1.5*1.2*1.1*1.14*1.33*1.1);
    check(panel.after,detailed.after);
  }
});

test('four-factor upgrade comparison uses effective points and respects critical mode',()=>{
  const {physicalGains}=require('../damage-calculator.js');
  const compare=criticalMode=>physicalGains({range:25,crit:50,patk:171,crate:35,criticalMode},
    {range:10,crit:10,patk:10,crate:10});
  const regular=compare('none');
  check(regular.current,1.25*2.71);
  check(regular.gains.range,8);
  check(regular.gains.patk,1000/271);
  assert.equal(regular.gains.crit,0);
  assert.equal(regular.gains.crate,0);
  check(compare('skill').gains.crit,4);
  check(compare('crit').gains.crit,1000/150);
  check(compare('crit').gains.crate,1000/175);
});

test('65512 實傷差額限夜行使實測配裝的 +20 SS 機關槍與武器最大化',()=>{
  const {nightCardResidual}=require('../damage-calculator.js');
  const gun={night:true,hasOrcHero:true,id:'830010',refine:'20',grade:'SS'};
  const residual=nightCardResidual(gun,true);
  assert.equal(nightCardResidual(gun,false),0);
  for(const change of [{night:false},{hasOrcHero:false},{id:'other'},{grade:'S'},{refine:'19'}]){
    assert.equal(nightCardResidual({...gun,...change},true),0);
  }
  const magic={...base,mode:'magic'};
  assert.deepEqual(damageEstimate({...magic,cardResidual:residual}),damageEstimate(magic));
  // Game panels 1460+2291 and 1460+2338, silver +10 and maximum roll +65.
  // Fit only the first untriggered Round Trip pair. Other pairs test transfer.
  for(const [hero,pow,pairs] of [
    [false,false,[[378356,391938],[7519,7789],[8774,9094]]],
    [true,false,[[583578,604707],[11598,12018],[13541,14031]]],
    [true,true,[[636052,658960],[12641,13096],[14759,15284]]]
  ]){
    const frontAtk=1460+(pow?500:0);
    const hit=(rear,cardResidual=0)=>damageEstimate({...base,mode:'physical',frontAtk,attack:frontAtk+rear+10,
      weaponRoll:65,cardResidual,values:{...base.values,element:138,rank:hero?176:76,race:89,size:381,
        elementAttack:0,range:234,patk:pow?325:292}}).before;
    const off=hit(2291),old=hit(2338)/off,corrected=hit(2338,residual)/off;
    if(!hero){
      const inferred=(391938/378356-1)*47/(old-1)-47;
      assert.equal(Math.round(inferred*10)/10,residual);
    }
    for(const [without,withCard] of pairs){
      const gain=withCard/without;
      assert.ok(Math.abs(corrected-gain)<0.0006);
      assert.ok(Math.abs(corrected-gain)<Math.abs(old-gain));
    }
  }
});

test('無屬完整配裝校正保留技能與面板，忽略魔法，先校正再套最終減傷',()=>{
  const options={...base,mode:'physical',reduction:99.93,defMultiplier:.9};
  const original=damageEstimate(options);
  const fit=damageEstimate({...options,neutralFit:{heroic:false}});
  assert.equal(fit.uncalibrated,original.after);
  assert.deepEqual(fit.physical,original.physical);
  check(fit.after,fit.before*.0007);
  const twice=damageEstimate({...options,skillPercent:options.skillPercent*2,neutralFit:{heroic:false}});
  check(twice.after,fit.after*2);
  const magic={...options,mode:'magic'};
  assert.deepEqual(damageEstimate({...magic,neutralFit:{heroic:true}}),damageEstimate(magic));
});

test('公會收藏 42 組的分類、門檻、觸發及物魔分流',()=>{
  const guild=require('../guild-collection.js');
  const {evaluateEffects}=require('../damage-loadout-effects.js');
  const all=new Set(guild.items.map(x=>x.id));
  assert.equal(all.size,42);
  for(const item of guild.items)assert.ok(item.materials.length);
  const totals=(level,proc=false,mode='physical',area='area')=>evaluateEffects(
    guild.compute(all,level,proc),{mode,area,attackElement:'water',attackRange:'遠距離'}).panel;
  assert.equal(totals(69).get('治癒量%'),undefined);
  assert.equal(totals(70).get('治癒量%'),20);
  assert.equal(totals(79).get('range'),15);
  assert.equal(totals(80).get('range'),22);
  assert.equal(totals(89).get('ignoreWeaponSize'),undefined);
  assert.equal(totals(90).get('ignoreWeaponSize'),1);
  const physical=totals(100);
  assert.equal(physical.get('range'),24);
  assert.equal(physical.get('element'),8);
  assert.equal(physical.get('patk'),26);
  assert.equal(physical.get('areaDamage'),8);
  assert.equal(physical.get('ignoreDef'),3);
  assert.equal(totals(100,true).get('range'),44);
  assert.equal(totals(100,true,'magic','single').get('final'),8);
  assert.equal(totals(100,false,'magic').get('elementMagic'),26);
  assert.equal(totals(100,false,'magic').get('ignoreMdef'),3);
  assert.equal(guild.compute(all,100).filter(e=>e.name==='Buff 積分上限').reduce((s,e)=>s+e.value,0),75);
  assert.equal(guild.compute(new Set(),100,true).length,0);
});

test('空中要塞護身符分洞、舊存檔、魔傷乘區與防禦門檻',()=>{
  const source=require('node:fs').readFileSync(require.resolve('../damage-talisman-enchants.js'),'utf8');
  const {items,enchants,legacyIds,grades}=require('node:vm').runInNewContext(source+'\nSTARRO_DAMAGE_TALISMANS');
  const pools=items['空中要塞護身符'];
  assert.equal(pools[3].join(','),'69954,69955,69956');
  assert.equal(pools[4].join(','),'69963,69964,69965');
  assert.equal(legacyIds['air-steel'],'69965');
  assert.equal(legacyIds['fortress-spirit'],'69955');
  assert.equal(legacyIds['fortress-bulwark'],'69956');
  function totals(id,grade='A',level=20){
    const effects=[];
    for(const [name,amount,unit,{grade:need,step,min=0}={}] of enchants[id][1]){
      if(level<min || grades.indexOf(grade)<grades.indexOf(need))continue;
      effects.push({name,value:amount*(step?Math.floor(level/step):1),unit});
    }
    return require('../damage-loadout-effects.js').evaluateEffects(effects,{mode:'magic'});
  }
  const {panel}=totals(69955);
  for(const [key,n] of Object.entries({smatk:20,smatkIncrease:40,elementMagic:60,element:30,race:30,crit:40,'技能後延遲%':-25}))assert.equal(panel.get(key),n,key);
  assert.equal(totals(69955,'D').panel.get('elementMagic'),30);
  const wall=totals(69956);
  assert.equal(wall.skill.get('MHP%'),50);
  for(const key of ['全階級','全體型','全種族','全屬性'])assert.equal(wall.panel.get(key+'傷害抗性%'),20);
  const immune='魔法免疫（含治癒術）%';
  assert.equal(wall.panel.get(immune),100);
  assert.ok(!totals(69956,'A',19).panel.has(immune));
  assert.ok(!totals(69956,'B').panel.has(immune));
  const steel=totals(69965);
  assert.equal(steel.skill.get('MHP'),50000);
  assert.equal(steel.skill.get('MHP%'),120);
  assert.equal(steel.panel.get('擊退免疫%'),100);
  assert.equal(steel.panel.get('受到的全屬性傷害%'),-20);
  assert.equal(totals(69965,'A',19).panel.get('受物理／魔法攻擊時魔法效果解除 Lv.5 觸發機率%'),14);
});

test('Duck 收藏只勾選已完成的 30 組，100 級保留主動爆發與冷卻追加',()=>{
  const guild=require('../guild-collection.js');
  const ids=guild.duckPreset();
  const rows=guild.items.filter(item=>ids.has(item.id));
  assert.deepEqual(['gem','card','gear'].map(group=>rows.filter(x=>x.id.startsWith(group+'-')).length),[10,13,7]);
  assert.deepEqual(rows.filter(x=>x.id.startsWith('gem-')).map(x=>x.name),[
    '樂園抵抗組合','樂園素質組合','祝福攻擊組合','祝福抵抗組合','祝福素質組合',
    '[UR]冷卻速度組合','[UR]詛咒攻擊組合','[UR]爆發攻擊組合','[UR]範圍攻擊特效組合','[UR]冷卻速度組合(追加)'
  ]);
  const effects=guild.compute(ids,100);
  assert.ok(!effects.some(x=>x.name.includes('積分上限')||x.name.includes('物理抗性')));
  const panel=(burst,area)=>require('../damage-loadout-effects.js').evaluateEffects(guild.compute(ids,100,burst),{mode:'physical',area}).panel;
  const base=panel(false,'area');
  assert.equal(base.get('range'),13);
  assert.equal(base.get('patk'),16);
  assert.equal(base.get('areaDamage'),3);
  assert.equal(base.get('element'),3);
  assert.equal(panel(true,'single').get('range'),33);
  assert.ok(!panel(false,'single').get('final'));
  ids.clear();
  assert.equal(guild.duckPreset().size,30);
});

test('競標掉率及抗性獨立統計，不作防禦穿透或最終傷害',()=>{
  const {evaluateEffects}=require('../damage-loadout-effects.js');
  const effects=[
    ...[12,30,19,29].map(value=>({name:'無視所有種族物理抗性',unit:'%',value})),
    ...[5,14,7,10].map(value=>({name:'卡片的基礎掉落率',unit:'%',value})),
    {name:'掉落率',unit:'%',value:10}
  ];
  const run=()=>evaluateEffects(effects,{mode:'physical'}).panel;
  assert.deepEqual(Object.fromEntries(run()),{'無視所有種族物理抗性%':90,'卡片的基礎掉落率%':36,'掉寶率%':10});
  effects.push({name:'無視所有種族物理抗性',unit:'%',value:30});
  assert.equal(run().get('無視所有種族物理抗性%'),100);
});

test('每一職業的技能等級、段數、技能倍率與參考冷卻相容',()=>{
  const {JOB_SKILLS,formulas,defaults,ninjaDefaults,finalMultiplier}=require('../skill-multipliers.js');
  const {castDamage}=require('../damage-calculator.js');
  const options=Object.values(JOB_SKILLS).flat();
  assert.equal(Object.keys(JOB_SKILLS).length,20);
  assert.equal(options.length,112);
  assert.equal(options.filter(([skill])=>formulas.has(skill) && !formulas.get(skill).baseOnly).length,105);
  for(const [job,skills] of Object.entries(JOB_SKILLS)){
    assert.equal(new Set(skills.map(([name])=>name)).size,skills.length);
    for(const [name,balance] of skills){
      const {mode,range}=skillCooldowns.attackProfile(name);
      const bounded=skillCooldowns.lookup(name);
      if(!bounded)assert.equal(job,'阿莉緹亞');
      const formula=formulas.get(name);
      if(!mode)assert.ok(!formula,name);
      if(range)assert.equal(mode,'physical',name);
      for(let level=1;level<=bounded?.level;level++){
        const cd=skillCooldowns.lookup(name,level);
        assert.ok(cd.level===level && Number.isFinite(cd.seconds) && cd.seconds>=0,name);
        const profile=skillCooldowns.hitProfile(name,level);
        const cast=castDamage(1000,profile);
        assert.ok(Number.isFinite(cast.total) && cast.total>0,name);
        if(!formula || formula.baseOnly)continue;
        const params={...(job.includes('忍者')?ninjaDefaults:defaults),SLV:level};
        const raw=formula.evaluate(params);
        assert.ok(raw>0 && Number.isFinite(finalMultiplier(raw,balance??0)),name);
      }
    }
  }
});

test('技能分類以技能本身為準，近遠距離辨識武器與混合職業',()=>{
  const profile=name=>skillCooldowns.attackProfile(name);
  for(const name of ['爆炸炸藥','粉塵爆炸','聖光打擊(書)','滲透']){
    assert.deepEqual(profile(name),{mode:'physical',range:'近距離'});
  }
  for(const name of ['強酸禁地','手推車加農砲','混亂的荊棘','聖光打擊(錘)','圓桌舞蹈']){
    assert.deepEqual(profile(name),{mode:'physical',range:'遠距離'});
  }
  for(const name of ['致命融化','金屬狂怒','聖十字雨','神聖之花','深淵墜落']){
    assert.deepEqual(profile(name),{mode:'magic',range:''});
  }
  assert.equal(profile('海市蜃樓').mode,'');
  assert.equal(skillCooldowns.skillId('深淵墜落'),5321);
  assert.equal(skillCooldowns.lookup('深淵墜落').seconds,3);
  assert.equal(skillCooldowns.hitProfile('深淵墜落').hits,10);
  assert.equal(skillCooldowns.skillId('凍僵術'),2204);
  assert.equal(skillCooldowns.lookup('凍僵術').seconds,4);
  assert.equal(skillCooldowns.hitProfile('凍僵術').divisor,5);
});

test('武器能量只比對相同技能編號的圖鑑別名',()=>{
  const atlas=Object.values(require('../data/twro-atlas-skills.json').skills);
  for(const name of ['天龍擊刺','光芒之矛','強力掃擊','能量加農砲','粉塵爆炸','節奏搖擺','超自然流動','神聖之花']){
    const label=atlas.find(([id])=>id===skillCooldowns.skillId(name))[1];
    const energies=weaponEnergies.available(name);
    assert.ok(energies.length && energies.every(e=>e.endsWith('('+label+')')),name);
  }
  assert.equal(weaponEnergies.matches('善惡能量(烈焰爆彈)','烈火氣彈'),false);
  assert.equal(weaponEnergies.matches('善惡能量(深淵之塔)','深淵火焰'),false);
});
