(function(){
  'use strict';

  const {pointTotal,criticalFactors} = typeof module!=='undefined' && module.exports
    ? require('./shadow-crystal-data.js') : STARRO_SHADOW_CRYSTALS;
  const factor = value => 1 + value / 100;
  function remainingFactor(reduction){
    const text = String(reduction);
    const decimals = text.split('.')[1]?.length ?? 0;
    if(decimals > 12 || text.includes('e')) return (100 - reduction) / 100;
    const scale = 10 ** decimals;
    return Math.round((100 - reduction) * scale) / (100 * scale);
  }

  function postReductionHit(before,reduction){
    const after = before * remainingFactor(reduction);
    return after===0 ? 0 : Math.max(1,after);
  }

  // Renewal vcast_stat_scale and the requested no-cast rate.
  const castStatThreshold = 530;
  function castRequirements(dex,int,baseCooldown,adjustment){
    const score = 2*dex+int;
    const cooldownMargin = baseCooldown===null || !Number.isFinite(baseCooldown)
      ? null : Math.round((-adjustment-baseCooldown)*1000)/1000;
    return {
      castMargin:Number.isFinite(score) ? score-castStatThreshold : null,
      cooldownMargin,
      remaining:cooldownMargin===null ? null : Math.max(0,-cooldownMargin)
    };
  }
  function castDamage(amount,profile,hits=profile.hits,basis=''){
    if(!Number.isInteger(hits) || hits<1 || hits>999 || !Number.isFinite(amount))return null;
    const divisor=basis==='single' ? 1 : basis==='total' ? hits : profile.divisor;
    const single=amount===0 ? 0 : Math.max(1,amount/divisor);
    return {single,hits,total:single*hits,divisor};
  }
  function instantCastDamage(dex,int,damage,cooldown=null,aspd=null,{fixed=0,after=0,noVariable=false,cycle=null}={}){
    const score = 2*dex+int;
    if(!Number.isFinite(score))return {score:null,rate:null,dps:null};
    const interval = fixed+Math.max(1/7,cooldown ?? 0,after,Number.isFinite(aspd) ? (200-Math.floor(aspd))/50 : 0);
    const rate = cycle!==null ? (Number.isFinite(cycle) && cycle>0 ? 1/cycle : null)
      : (noVariable || score>=castStatThreshold) && Number.isFinite(interval) ? 1/interval : null;
    const dps = rate && Number.isFinite(damage) ? rate*damage : null;
    return {score,rate,dps:Number.isFinite(dps) ? dps : null};
  }

  const {skillId} = typeof module!=='undefined' && module.exports
    ? require('./skill-cooldown-reference.js') : STARRO_SKILL_COOLDOWNS;
  // TWRO 圖鑑技能說明明列會套用爆擊的技能。共用技能 ID 的不同武器版本沿用同一規則。
  const criticalSkills = new Set([
     5213,6502,6503,6003,6006,2022,5287,379,6511,5322,6514,
     5283,5244,5251,5243,5334,5482,5500,5452,5435,5506,5406,5407,5466
  ]);
  const criticalCollections = [
    {key:'特殊收藏|25|黑暗的祝聖信仰',required:3,formula:'crit'},
    {key:'特殊收藏|36|覺醒阿爾忒彌斯力量',required:4,formula:'skill'}
  ];
  const criticalStones = new Map([['技能爆擊石','skill'],['爆擊傷害石','crit']]);
  const criticalBooks = new Map([['UR服飾魔法書(技能爆擊)','skill'],['UR服飾魔法書(爆擊傷害)','crit']]);
  const isCriticalBook = field=>field?.source==='costume' && field.number===5 &&
    criticalBooks.has(field.select.value) && field.options.has(field.select.value);

  function resolveCritical({requested,forced,full}){
    const formula = full ? 'crit' : forced ? 'skill'
      : requested==='skill' || requested==='crit' ? requested : 'none';
    return {active:formula!=='none',formula};
  }

  function loadoutCritical({requested,skill,weaponType,noon,stones=[],books=[],collections=new Set(),jroCount=0}){
    const id = skillId(skill);
    const reason = id===5466 && !noon ? '需正午狀態'
      : (id===5406 || id===5407) && weaponType!=='來福槍' ? '需裝備來福槍' : '';
    const sources = {skill:[],crit:[]};
    if(criticalSkills.has(id) && !reason)sources.skill.push(skill);
    for(const stone of new Set(stones))sources[criticalStones.get(stone)]?.push(stone);
    for(const book of new Set(books)){
      const formula = criticalBooks.get(book);
      if(formula)sources[formula].push(formula==='crit' ? '爆擊傷害書' : '技能爆擊書');
    }
    const conditions = [];
    for(const {key,required,formula} of criticalCollections){
      if(!collections.has(key))continue;
      const name = key.split('|')[2];
      const met = jroCount>=required;
      if(met)sources[formula].push(name);
      conditions.push({name,formula,met,progress:'JRO '+jroCount+'／'+required+' 件'});
    }
    const result = resolveCritical({requested,forced:sources.skill.length,full:sources.crit.length});
    return {...result,automatic:sources[result.formula] || [],reason,conditions,
      superseded:result.formula==='crit' ? sources.skill : []};
  }

  function hardDefense(defense,ignorePercent,base){
    const ignore = Math.min(100,Math.max(0,ignorePercent));
    const effective = Math.trunc(Math.max(0,defense)*(100-ignore)/100);
    return {ignore,effective,multiplier:(base+effective)/(base+10*effective)};
  }

  const magicDefense = (mdef,ignorePercent)=>hardDefense(mdef,ignorePercent,1000);
  const defaultTargetDefense = 50;

  // Renewal weapon refinement: per level through +15, from +16, safe limit, random MATK per extra level.
  const weaponRefineRates = [null,[2,3,7,3],[3,5,6,5],[5,7,5,8],[7,10,4,14],[8,8,20,0]];
  // StarRo 的 S、SS、SSS 承接 A 級的精煉 MATK 加成。
  const weaponRefineGradePercent = {D:10,C:30,B:50,A:100,S:100,SS:100,SSS:100};

  function renewalWeaponMatkUpperBonus(weapon,{baseMatk,refineMatk}={}){
    const level = weapon['武器等級'];
    const rates = weaponRefineRates[level];
    const base = baseMatk ?? weapon.baseMatkForRoll ?? weapon.MATK;
    if(!rates || !Number.isFinite(base))return null;
    const [early,late,safe,randomPerLevel] = rates;
    const refine = Math.min(20,Number(weapon.refine)||0);
    const normalRefine = refine*(refine<=15 ? early : late);
    const gradeBonus = level===5 ? Math.floor(normalRefine*(weaponRefineGradePercent[weapon.grade]||0)/100) : 0;
    const weaponMatk = base+(refineMatk ?? normalRefine+gradeBonus);
    const maxRandomRefine = Math.max(0,(refine-safe)*randomPerLevel-1);
    return Math.floor(weaponMatk*level/10)+maxRandomRefine;
  }

  function damageCriticalFactors(values,base){
    return values.criticalMode==='none' ? {crit:1,crate:1}
      : criticalFactors(values.crit,values.crate,values.criticalMode,base);
  }

  // Renewal weapon roll (rAthena src/map/battle.cpp, SC_MAXIMIZEPOWER).
  // Fixed stat, refinement and equipment contributions stay in their original terms.
  function weaponRollBonus(weapon,base=weapon.ATK){
    const level=weapon['武器等級'];
    return Number.isFinite(base) && base>0 && Number.isInteger(level) && level>=1 && level<=5
      ? Math.floor(base*level/20) : null;
  }

  // Estimated from Lv.251 Vigilante observations. Use one physical model
  // across jobs and input methods, without changing the displayed panel.
  const physicalRearScale = 1.5;
  function physicalAttack(frontAtk,rearAtk,values,range=values.range,poison=0){
    const front=frontAtk*2;
    const back=rearAtk*physicalRearScale*factor(values.element)*factor(values.rank)*
      factor(values.race)*factor(values.size)*factor(values.elementAttack)*factor(poison);
    return {front,back,total:(front+back)*factor(range)*factor(values.patk)};
  }

  // Compare mutually exclusive upgrades at fixed attack and skill settings.
  // Base values already include their applicable point conversions.
  function physicalGains(values,deltas){
    function product(v){
      const {crit,crate}=damageCriticalFactors(v,140);
      return factor(v.range)*factor(v.patk)*crit*crate;
    }
    const current=product(values);
    if(!Number.isFinite(current) || current<=0)return null;
    const gains={};
    for(const key of ['range','crit','patk','crate']){
      const delta=deltas[key];
      if(!Number.isFinite(delta) || delta<0)return null;
      const upgraded=product({...values,[key]:values[key]+delta});
      if(!Number.isFinite(upgraded))return null;
      gains[key]=(upgraded/current-1)*100;
    }
    return {current,gains};
  }

  function silverBulletAtk(enabled,mode,job,weaponId,skill){
    return enabled && mode==='physical' && job==='夜行使' && weaponId==='830010' &&
      ['圓桌舞蹈','夜裡的警惕'].includes(skill) ? 10 : 0;
  }

  // Empirical residual, in rear ATK units before the target multipliers.
  // 65512 already adds 47 to the observed panel. Only the remaining
  // component inferred from paired hits belongs in the damage model.
  function nightCardResidual(weapon,maximizing){
    return maximizing && weapon.night && weapon.hasOrcHero && weapon.id==='830010' &&
      Number(weapon.refine)===20 && weapon.grade==='SS' ? 39.8 : 0;
  }

  // Paired neutral-boss observations at DEF 50, 99.93% reduction.
  // Reference casts are untriggered. Triggered skill hits are held out.
  // These ratios describe residuals, not the server's DEF or skill coefficients.
  // Only Round Trip at rest and normal attacks with/without Heroic
  // are fit for these two profiles. Vigilante and POW casts are holdouts.
  const nightShadowFits=[
    {accessories:['24339','24340'],crystal:7,front:1492,element:200,range:244,
      scale:522597/522407,heroGain:16435/10621-1},
    {accessories:['24681','24682'],crystal:0,front:1462,element:182,range:254,
      scale:498228/505688.27,heroGain:15300/9902-1}
  ];
  // Duck, Lv.100, four costumes. Calibrate resting Round Trip and use
  // the Mammoth cross-skill ratio for both. No triggered skill hits used.
  const duckVigilance=(18914000/17605634.23)/(781383/735318.63);
  const duckFits=[
    {accessories:['24339','24340'],crystal:7,front:1599,element:203,range:294,
      scale:822328/761897.85,heroGain:28252/18627-1,rank:84,vigilance:duckVigilance},
    {accessories:['24681','24682'],crystal:0,front:1569,element:185,range:304,
      scale:781383/735318.63,heroGain:26349/17394-1,rank:84,vigilance:duckVigilance}
  ];
  // Cumulative Lv.3 samples, not independent bonuses. The third stage
  // keeps the original Duck cross-skill ratio, reserving Vigilante for validation.
  const duckStones=['物理範圍石','屬性詛咒石','技能爆擊石'];
  const duckUrFits=[
    null,
    {scale:1242000/1447605.91,vigilance:(31930000/34659831.95)/(1242000/1447605.91)},
    {scale:2354000/1870907.86,vigilance:(55752000/44794893.07)/(2354000/1870907.86)},
    {scale:16575000/10480358.11,vigilance:duckVigilance}
  ];
  function neutralResidual(defMultiplier,{heroic,shadow},physical,rank){
    const bypass=9094000/9515967.53;
    const defended=391938/397455.51;
    const base=(shadow?.scale ?? defended)*(defMultiplier===1 ? (shadow?.vigilance ?? bypass/defended) : 1);
    if(!heroic)return base;
    // Recover rear damage at the resting rank. POW only changes
    // the front portion and P.ATK, so use the resting front for the fit.
    const observedGain=shadow?.heroGain ?? (12018/7789-1);
    const baseRank=100+(shadow?.rank ?? 76);
    const rear=shadow ? physical.back*baseRank/(100+rank) : 140103.8;
    const restingFront=shadow ? 2*shadow.front : 2920;
    const modeledGain=rear/(rear+restingFront)*100/baseRank;
    const extraShare=physical.back*100/(100+rank)/(physical.front+physical.back);
    return base*(1+extraShare*(observedGain/modeledGain-1));
  }

  function panelFrontAtk(attackPanel,nightPanel){
    if(!attackPanel.hasInput)return nightPanel?.front ?? 0;
    // A legacy single input is base attack before gear, not a copied stat split.
    return attackPanel.hasRear ? attackPanel.front : 0;
  }

  function damageEstimate({mode, skillPercent, reduction, attack, values, extraMultiplier = 1,
    mdefMultiplier=1,defMultiplier=1,weaponSizeMultiplier=1,weaponAttack=0,weaponRoll=0,cardResidual=0,neutralFit=null,panelParts,frontAtk=panelParts?.[0] ?? 0}){
    if(!['physical','magic'].includes(mode) || !Number.isFinite(skillPercent) || skillPercent < 0 ||
       !Number.isFinite(attack) || attack < 0 || !Number.isFinite(reduction) || reduction < 0 || reduction > 100){
      return null;
    }
    const {crit,crate} = damageCriticalFactors(values,values.criticalMode?140:100);
    const sharedFactor = crit * crate * factor(values.final);
    let adjustedAttack=attack, boostedAttack, physical;
    if(mode==='physical'){
      if(!Number.isFinite(frontAtk) || frontAtk<0 || frontAtk>attack)return null;
      const weaponBase=Math.min(weaponAttack,attack-frontAtk);
      adjustedAttack=attack-weaponBase*(1-weaponSizeMultiplier)+weaponRoll*weaponSizeMultiplier;
      physical=physicalAttack(frontAtk,adjustedAttack-frontAtk+cardResidual,values);
      boostedAttack=physical.total;
    }else{
      const targetFactor = factor(values.element)*factor(values.rank)*factor(values.race)*factor(values.size);
      boostedAttack=attack*(factor(values.matkPercent)*targetFactor*factor(values.elementMagic)*factor(values.smatk));
    }
    const before = boostedAttack * sharedFactor * (skillPercent / 100) * extraMultiplier *
      (mode==='magic' ? mdefMultiplier : defMultiplier);
    if(!Number.isFinite(before))return null;
    const correction=physical && neutralFit && before>0
      ? neutralResidual(defMultiplier,neutralFit,physical,values.rank) : 1;
    const result = {before:before*correction,after:postReductionHit(before*correction,reduction)};
    if(physical && neutralFit){
      result.uncalibrated=postReductionHit(before,reduction);
      result.correction=correction;
    }
    if(physical)result.physical=physical;
    if(panelParts){
      result.stages = [...panelParts,adjustedAttack,boostedAttack,boostedAttack*skillPercent/100,before];
    }
    return result;
  }

  const finalGroups = [
    ['backFinal','背刺終傷'],['reverseFinal','反逆終傷'],['penetrationFinal','滲透終傷'],
    ['rangedFinal','遠距終傷'],['critFinal','爆擊終傷'],['elementFinal','屬性終傷'],
    ['raceFinal','種族終傷'],['rankFinal','階級終傷'],['sizeFinal','體型終傷']
  ];
  const gearFinalGroups = [
    ['stoneFinal','單體／範圍石終傷'],['weaponFinal4','武器第 4 詞全技能最終傷害'],['weaponFinal5','武器第 5 詞全技能最終傷害'],
    ['shadowSkillFinal','高級結晶全技能終傷'],['shadowPhysicalAreaFinal','物理範圍終傷'],
    ['shadowMagicAreaFinal','魔法範圍終傷'],['shadowMeleeFinal','近距物理終傷'],['comboDamage','連擊增傷']
  ];
  const detailedFields = [
    ['BLV','Base Lv.',285,'physical'],['STR','STR',0,'physical'],['DEX','DEX',0,'physical'],
    ['LUK','LUK',0,'physical'],['POW','POW',1000,'physical'],
    ['weaponAtk','武器基礎 ATK','','physical'],['refineAtk','精煉 ATK',0,'physical'],
    ['cardAtk','卡裝 ATK',0,'physical'],['poison','致命塗毒（%）',0,'physical'],
    ['traitMatk','素質 MATK','','magic'],['weaponMatk','武器基礎 MATK','','magic'],
    ['refineMatk','精煉 MATK',0,'magic'],['equipmentMatk','卡裝 MATK',0,'magic'],
    ['specificSkill','特定技能增傷（%）',0],['allSkill','全技能增傷（%）',0],['areaDamage','範圍增傷（%）',0],
    ...finalGroups.map(([key,label]) => [key,label+'（%）',0])
  ];

  // Lv.251 character snapshot. Residuals are local to the measured loadout, not grade-wide rules.
  const nightBase = {STR:130,AGI:11,VIT:1,INT:2,DEX:125,LUK:130,POW:120,STA:0,WIS:0,SPL:0,CON:0,CRT:80};
  function nightFrontAtk({STR,DEX,LUK,POW},gun){
    // The measured naked ATK already includes the level contribution.
    const main=(gun?DEX:STR)-134, sub=(gun?STR:DEX)-134;
    return 923+5*(POW-131)+Math.ceil(main+sub/5+(LUK-136)/3);
  }
  function nightWeaponBonus(base,flat,percent){
    return base ? Math.floor((base+flat)*percent/100) : 0;
  }

  function detailedPhysicalDamage({inputs,values,skill,groups,reduction,ranged,meleeBonus=0,weaponRoll=0,hitMultiplier=1,defMultiplier=1,weaponSizeMultiplier=1}){
    const {BLV,STR,DEX,LUK,POW,weaponAtk,refineAtk,cardAtk,poison,specificSkill,allSkill,areaDamage} = inputs;
    if(![BLV,STR,DEX,LUK,POW,weaponAtk,refineAtk,cardAtk,poison,specificSkill,
      allSkill,areaDamage,skill.original,skill.balance,skill.skillFinal,reduction,...groups].every(Number.isFinite) ||
      skill.original < 0 || reduction < 0 || reduction > 100)return null;
    const statusAtk = 1+BLV/4+STR+DEX/5+LUK/3+POW*5;
    const weapon = (weaponAtk*(1+STR/200*5*0.05)+weaponRoll)*weaponSizeMultiplier+refineAtk;
    const physical=physicalAttack(statusAtk,weapon+cardAtk,values,ranged ? values.range : meleeBonus,poison);
    const {front,back,total}=physical;
    const {crit,crate} = damageCriticalFactors(values);
    const totalAtk = total*crit;
    const skillDamage = totalAtk*(skill.original/100)*factor(specificSkill+allSkill)*factor(skill.balance)*
      factor(areaDamage)*crate;
    const before = skillDamage*factor(skill.skillFinal)*factor(values.final)*
      groups.reduce((multiplier,bonus) => multiplier*factor(bonus),1)*hitMultiplier*defMultiplier;
    return Number.isFinite(before) ? {
      before,after:postReductionHit(before,reduction),physical,stages:[front,weapon,back,totalAtk,skillDamage,before]
    } : null;
  }

  function detailedMagicDamage({inputs,values,skill,groups,reduction,critical,hitMultiplier=1,mdefMultiplier=1,weaponMatkUpperBonus=0}){
    const {traitMatk,weaponMatk,refineMatk,equipmentMatk,specificSkill,allSkill,areaDamage} = inputs;
    if(![traitMatk,weaponMatk,refineMatk,equipmentMatk,specificSkill,allSkill,
      areaDamage,skill.original,skill.balance,skill.skillFinal,reduction,...groups].every(Number.isFinite) ||
      skill.original < 0 || reduction < 0 || reduction > 100)return null;
    const weapon = weaponMatk+refineMatk+weaponMatkUpperBonus;
    const back = weapon+equipmentMatk;
    const {crit,crate} = damageCriticalFactors(values,values.criticalMode?140:100);
    const totalMatk = (traitMatk+back)*factor(values.matkPercent)*factor(values.element)*factor(values.race)*
      factor(values.rank)*factor(values.size)*factor(values.elementMagic)*factor(values.smatk)*(critical?crit:1);
    const skillDamage = totalMatk*(skill.original/100)*factor(specificSkill+allSkill)*factor(skill.balance)*
      factor(areaDamage)*(critical?crate:1);
    const before = skillDamage*factor(skill.skillFinal)*factor(values.final)*
      groups.reduce((multiplier,bonus) => multiplier*factor(bonus),1)*hitMultiplier*mdefMultiplier;
    return Number.isFinite(before) ? {
      before,after:postReductionHit(before,reduction),stages:[traitMatk,weapon,back,totalMatk,skillDamage,before]
    } : null;
  }

  const panelFields = [
    ['matkPercent','MATK（%）','magic','MATK%'],
    ['patk','P.ATK','physical','P.ATK'], ['smatk','S.MATK','magic','S.MATK'], ['final','其他終傷（%）'],
    ['element','對屬性（%）'], ['rank','對階級（%）'], ['race','對種族（%）'], ['size','對體型（%）'],
    ['elementAttack','屬性攻擊（%）','physical'], ['range','近／遠距傷害（%）','physical'],
    ['elementMagic','屬性魔法傷害（%）','magic','全屬性魔法傷害%','所有屬性的魔法傷害%'],
    ['crit','爆傷（%）',null,'爆擊傷害%'], ['crate','C.RATE',null,'C.RATE']
  ];
  const pointIncreaseTerms = [['patk','P.ATK','physical'],['smatk','S.MATK','magic'],['crate','C.RATE']];
  const targetTerms = {
    element:['全屬性物理/魔法傷害%','對全屬性魔物物理/魔法傷害%',
      '對全屬性敵人的物理傷害%','對全屬性敵人的魔法傷害%'],
    rank:['全階級物理/魔法傷害%','對全階級物理/魔法傷害%',
      '對全階級的物理傷害%','全階級魔法傷害%'],
    race:['全種族物理/魔法傷害%','對全種族物理/魔法傷害%',
      '對所有種族怪物的物理傷害%','對所有種族怪物的魔法傷害%','對全種族的物理傷害%','對全種族的魔法傷害%'],
    size:['全體型物理/魔法傷害%','對全體型物理/魔法傷害%',
      '對所有體型敵人的物理傷害%','對所有體型敵人的魔法傷害%','全體型物理傷害%','全體型魔法傷害%']
  };
  function collectionDamageValues(totals,mode,attackRange){
    const sum = keys => keys.reduce((value,key) => value + (totals.get(key) || 0),0);
    const values = Object.fromEntries(panelFields.map(([key,,fieldMode,...keys]) => [
      key, !fieldMode || mode === fieldMode ? sum(keys) : 0
    ]));
    for(const [key,names] of Object.entries(targetTerms)){
      const kind = mode === 'magic' ? '魔法' : '物理';
      values[key] = sum(names.filter(name => name.includes(kind)));
    }
    const melee = sum(['近距離傷害%','近距離物理傷害%']);
    const ranged = sum(['遠距離傷害%']);
    values.range = attackRange === '近距離' ? melee : attackRange === '遠距離' ? ranged : melee === ranged ? melee : 0;
    return {values, attack:totals.get(mode === 'magic' ? 'MATK' : 'ATK') || 0, needsRange:mode === 'physical' && !attackRange && melee !== ranged};
  }

  function collectionCooldown(totals,skill){
    let sum = ['全技能冷卻','全技能冷卻時間','技能冷卻','技能冷卻時間'].reduce((acc,key)=>acc+(totals.get(key)||0),0);
    if(skill){
      for(const [key,amount] of totals){
        if(/^技能「[^」]+」(?:及「[^」]+」)*(?:的)?冷卻(?:時間)?$/.test(key) &&
          [...key.matchAll(/「([^」]+)」/g)].some(([,name])=>name===skill))sum += amount;
      }
    }
    return sum;
  }

  const displayNumber = new Intl.NumberFormat('zh-TW', {maximumFractionDigits:2});
  const formatDamage = amount => Math.abs(amount)>0 && Math.abs(amount)<0.01 ? amount.toExponential(4) : displayNumber.format(amount);
  function formatSingleHit(amount){
    return amount>=10_000_000 ? displayNumber.format(Math.floor(amount/1000))+'K' : formatDamage(amount);
  }

  if(typeof module !== 'undefined' && module.exports){
    module.exports = {nightCardResidual,physicalGains,silverBulletAtk,panelFrontAtk,castDamage,nightFrontAtk,nightWeaponBonus,weaponRollBonus,formatSingleHit,damageEstimate,detailedPhysicalDamage,detailedMagicDamage,magicDefense,renewalWeaponMatkUpperBonus,remainingFactor,collectionDamageValues,resolveCritical,loadoutCritical,instantCastDamage,castRequirements,collectionCooldown};
    return;
  }

  const page = document.querySelector('.damage-page');
  let equipmentPicker;
  if(!page)return;
  const $ = id => document.getElementById(id);
  const lifeCycle = STARRO_LIFE_CYCLE;
  const starSoulOptions = [['未附魔','0'],...lifeCycle.starSoul.map((_,i)=>['Lv. '+(i+1),String(i+1)])];
  const convictionFamily = '信念頭';
  const frontSlots = ['頭上','頭中','頭下','鎧甲','武器','盾牌','披肩','鞋子','飾品左','飾品右'];
  const frontEquipmentChoices = {
    '頭上':[convictionFamily,'伊斯頭','精銳部隊帽-LT'],'鎧甲':['龍甲','凱薩'],'武器':['懺悔','神話','善惡','黯淡','次元'],
    '盾牌':['龜盾','石盾','普盾','毒盾','(IRO)普隆德拉古書[1]'],'披肩':['吉芬','生命','奧林','時光超越者斗篷-LT'],
    '鞋子':['超越','龍靴','萬神','墮落',lifeCycle.family]
  };
  const frontAffixes = {
    '鎧甲':{source:'frontArmor',links:[]},
    '披肩':{source:'frontCape',links:[]},
    '頭中':{source:'frontMid',links:[['midIdentifyCard','頭中鑑定棒'],['midBookCard','頭中指定書']]},
    '頭下':{source:'frontLow',links:[['lowIdentifyCard','頭下鑑定棒'],['lowBookCard','頭下指定書']]},
    '鞋子':{source:'frontShoes',links:[['shoeIdentifyCard','鞋子鑑定棒'],['shoeBookCard','鞋子指定書']]},
    '飾品左':{source:'frontAccessory',links:[['accIdentifyCard','飾品鑑定棒'],['accBookCard','飾品指定魔法書']]},
    '飾品右':{source:'frontAccessory',links:[['accIdentifyCard','飾品鑑定棒'],['accBookCard','飾品指定魔法書']]},
    '武器':{source:'frontWeapon',links:[['weaponIdentifyCard','進階武器鑑定晶片'],['weaponChipCard','武器終傷晶片']]}
  };
  const costumeSlots = ['競標頭上','競標頭中','競標頭下','競標披肩'];
  const backSlots = [
    ['影子鎧甲','huajinArmor'],['影子手套'],['影子盾牌'],['影子鞋子','huajinArmor'],
    ['影子耳環','huajinAccessory'],['影子墜子','huajinAccessory']
  ].map(([name,source],index) => ({name,source,id:'backSlot'+(index+costumeSlots.length)}));
  const shadowGradeOptions = [...StarroDamageLoadout.shadowGrades.keys()].map(grade => [grade||'無',grade]);
  const shadowEnchantReference = STARRO_SHADOW_ENCHANTS;
  const shadowGear = Object.entries({...shadowEnchantReference.gear,...StarroGearReference.shadow});
  const {advancedShadowCrystals,shadowCrystalId,shadowCrystalEffects,huajinEquipmentEffects,ur2Stones,ur2StoneEffect,supportBonuses,
    attackElements,attackElementBonusTerms,elementMatchup} = StarroDamageLoadout;
  const damageCrystals = STARRO_SHADOW_CRYSTALS.names.filter(name => !name.endsWith('抵抗'));
  const crystalScalingGear = [
    {id:'damageCrystalIsgardBonus',slotId:'frontSlot0',refineId:'damageRefine0',equipment:'伊斯頭',values:[
      ['射手','P.ATK',10,15],['盜賊','C.RATE',10,15]
    ]},
    {id:'damageCrystalOlympusBonus',slotId:'frontSlot6',refineId:'damageRefine6',equipment:'奧林',values:[
      ['鬥魂','P.ATK',40,60],['靈能','S.MATK',40,60]
    ]}
  ];
  const starSealBonuses = [
    ['30','星座之印的力量','惡魔之爪','P.ATK'],
    ['32','星座之印的集中','蒼蘭王者','P.ATK'],
    ['33','星座之印的創造','天斥之子','C.RATE'],
    ['34','星座之印的魔力','世界根源','S.MATK']
  ];
  const commonStones = new Map([
    ['魔法範圍石',[64553,'範圍魔法攻擊時，最終傷害 +90%。','magic','area']],
    ['魔法單體石',[64550,'單體魔法攻擊時，最終傷害 +90%。','magic','single']],
    ['爆擊傷害石',[64547,'技能爆擊時的額外傷害不減半，C.Rate +30。無法與技能爆擊石或 UR 服飾魔法書（技能爆擊）共存。']],
    ['屬性詛咒石',[64546,'全屬性物理傷害 +90%，技能後延遲 +20%。','physical']],
    ['物理範圍石',[64545,'物理範圍技能最終傷害 +90%。','physical','area']],
    ['物理單體石',[64536,'單體物理攻擊時，最終傷害 +90%。','physical','single']],
    ['背刺石',[64535,'在魔物背後扇形範圍物理／魔法攻擊時，最終傷害 +150%。']],
    ['冷卻石',[64534,'技能冷卻時間 -0.6 秒。']],
    ['魔法詛咒石',[64527,'全屬性魔法傷害 +45%，對全種族魔法傷害 +30%，對全屬性抗性 -15%。','magic']],
    ['抗魔反石',[64524,'魔鏡及極限痛苦反射傷害減少 100%。魔法攻擊時有 20% 機率恢復攻擊傷害的 HP/SP 5%。']],
    ['抗物反石',[64523,'反射盾及極限痛苦反射傷害減少 100%。物理攻擊時有 20% 機率恢復攻擊傷害的 HP/SP 5%。']],
    ['魔法爆發石',[64519,'魔法攻擊時有 25% 機率觸發全屬性魔法傷害 +150%，持續 10 秒。','magic']],
    ['技能爆擊石',[64518,'所有技能攻擊套用爆擊，C.Rate +30。爆擊時造成一半的額外傷害。無法與爆擊傷害石共存。']]
  ]);
  const urStoneOptions = [
    ['未鑲嵌',''],...[...commonStones.keys()].map(name=>[name+'（通用）Lv.3',name]),
    ...[...ur2Stones.keys()].map(name=>[name+'（通用）Lv.3',name])
  ];
  function addStoneInfo(select){
    const summary = select.closest('details').querySelector('summary');
    const badge = document.createElement('small');
    badge.className = 'damage-stone-summary';
    badge.hidden = true;
    summary.append(badge);
    const info = document.createElement('small');
    info.className='tiny';
    select.after(info);
    const proc=selectField(select.parentElement.parentElement,select.id+'Proc','魔法爆發狀態',[['未觸發',''],['已觸發（10 秒）','on']]);
    select.parentElement.after(proc.parentElement);
    const stacks=persistable(document.createElement('input'),select.id+'Stacks');
    Object.assign(stacks,{type:'number',min:0,step:1,inputMode:'numeric',value:'0'});
    const stackLabel=labeledControl(select.parentElement.parentElement,'目前連擊層數',stacks);
    stackLabel.hidden=true;
    select.parentElement.after(stackLabel);
    select.stoneInfo=info;
    select.proc=proc;
    select.stacks=stacks;
    select.stoneSummary=badge;
  }
  const fourthAffixes = ['種族','體型','階級','屬性']
    .map(kind => ['對全'+kind+'魔物最終傷害',5,25,'%']);
  const urBooks = [
    ['冷卻',0.3,0.6,'秒','技能冷卻時間減少'],
    ['近攻',25,75,'%','近距離物理傷害增加'],
    ['遠攻',25,75,'%','遠距離物理傷害增加'],
    ['種族物理傷害',15,45,'%','對種族魔物的物理攻擊增加'],
    ['種族魔法傷害',15,45,'%','對種族魔物的魔法攻擊增加'],
    ['背刺',50,150,'%','背面攻擊最終傷害增加'],
    ['屬性詛咒',25,75,'%','全屬性物理傷害增加'],
    ['元素魔法',25,75,'%','全屬性魔法傷害增加'],
    ['物理範圍',30,90,'%','物理範圍技能最終傷害增加'],
    ['魔法範圍',30,90,'%','魔法範圍技能最終傷害增加'],
    ['爆擊傷害',null,null,'','技能爆擊時的額外傷害不會被減半。'],
    ['技能爆擊',null,null,'','所有技能套用爆擊，額外爆傷減半。']
  ].map(([name,...effect]) => ['UR服飾魔法書('+name+')',...effect]);
  const renderJobPortrait = StarroJobPortraits.wardrobe();
  const damageModes = {
    '盧恩龍爵':'physical', '禁咒魔導士':'magic', '元素支配者':'magic',
    '機甲神匠':'physical', '風鷹狩獵者':'physical', '夜行使':'physical', '契靈士':'magic'
  };
  const type = $('damageType');
  const criticalMenu = $('damageCriticalFormula');
  // 自動顯示的公式不能寫回玩家的手動設定。
  let manualCritical = criticalMenu.value;
  const formulaMode = $('damageFormulaMode');
  const reductionSelect = $('damageReduction');
  let guildEffects=[],guildBudget=0;
  function refreshGuild(){
    const duck=$('guildSource').value==='duck';
    const ids=duck?GuildCollection.duckPreset():GuildCollection.read(),on=$('useGuild').checked;
    const level=value($('guildLevel'),NaN);
    const valid=Number.isSafeInteger(level) && level>0;
    $('guildBurst').disabled=!on || !ids.has('gem-ur4');
    guildEffects=on&&valid?GuildCollection.compute(ids,level,$('guildBurst').checked):[];
    guildBudget=guildEffects.filter(e=>e.name==='Buff 積分上限').reduce((n,e)=>n+e.value,0);
    const notes=[(duck?'Duck · ':'')+ids.size+' / '+GuildCollection.items.length+' 組',on?(valid?'公會 Lv.'+level:'請填入正整數，暫停套用'):'未套用'];
    if(on && !ids.size)notes.push('請先在收藏區勾選');
    if(guildBudget)notes.push('Buff 積分另加 '+guildBudget+' 點');
    const res=guildEffects.filter(e=>e.name==='無視全種族物理抗性').reduce((n,e)=>n+e.value,0);
    if(res)notes.push('無視物魔抗性 '+res+'%（僅列示）');
    if(on && ids.has('card-13') && level>=90)notes.push('浸透勁僅列示');
    if(on)notes.push('一般 ATK% 依現行規則不增傷，恢復與反射不計入輸出');
    $('guildInfo').textContent=notes.join(' · ');
  }
  const applyCollection = $('damageUseCollection');
  const applyResearch = $('damageUseResearch');
  const researchProfile = StarroResearchProfile;
  let research = readResearch();
  const applyGear = $('damageUseGear');
  const applyStatPlan = $('damageUseStatPlan');
  const skillCalculator = $('skillMultiplierCalculator');
  const collectionSimulation = window.StarroCollectionSimulation;
  const charPoints = window.StarroCharacterStats;
  const characterStatKeys = [...charPoints.basic,...charPoints.traits];
  const resourceStatKeys = ['MHP','MSP','MHP%','MSP%'];
  const displayCoefficient = new Intl.NumberFormat('zh-TW', {minimumFractionDigits:2, maximumFractionDigits:12});
  const displayEffect = new Intl.NumberFormat('zh-TW', {maximumFractionDigits:4,signDisplay:'exceptZero'});
  const storageKey = 'starro_damage_loadout';
  const statusView = StarroEffectStatus;
  let selectedSkill = {};
  let attackProfile = STARRO_SKILL_COOLDOWNS.attackProfile('');
  function skillMode(){
    return attackProfile.mode || damageModes[selectedSkill.job] || '';
  }
  function attackRange(){
    return $('damageAttackRange').value || attackProfile.range;
  }
  const equipmentJob = ()=>selectedSkill.job ?? skillCalculator.dataset.defaultJob;
  const nightPhysical = mode=>mode==='physical' && equipmentJob()==='夜行使';
  let collectionTotals = new Map();
  let selectedCollections = new Set();
  let updatingSkillBonuses = false;
  let characterPlan;
  let skillPanelStats = {};
  let currentCooldown;
  const affixFields = [];
  const statPlanInputs = new Map();
  const numberMenus = new WeakMap();
  const weaponReference = STARRO_DAMAGE_WEAPONS;
  const weaponFamilies = new Map();
  const shoeEnchants = STARRO_DAMAGE_SHOE_ENCHANTS;
  const namedBoots = new Set(['萬神','龍靴','墮落']);
  const headgearPresets = STARRO_DAMAGE_HEADGEAR_PRESETS;
  const midHeadgearChoices = ['410247','410544','410742','410323','410211','19118'];
  const lowerHeadgearSets = Object.values(headgearPresets).map(({lower})=>lower.id);
  const lowerHeadgearChoices = ['420569','420160','420270',...lowerHeadgearSets];
  const basicHeadStats = ['STR','AGI','VIT','INT','DEX','LUK'];
  const nightAccessories=['490367','490404'];
  const urStats=basicHeadStats.map(stat=>'jro:'+stat+7);
  const jroHeadEnchantHoles = {
    '420270':{4:['29725'],3:['jro:ignoreDef50'],2:['jro:ignoreDef50']},
    '490367':{2:['312395',...urStats],3:['jro:heroic',...urStats],4:['jro:grudge','jro:cri25',...urStats]},
    '410211':{4:basicHeadStats.map(stat=>'jro:'+stat+5),3:['jro:abyssKing'],
      2:['jro:overflow','jro:cast15','jro:delay15','jro:perfectHit25','jro:uninterruptible','311284']},
    '410247':{4:['jro:calamity'],3:basicHeadStats.map(stat=>'jro:'+stat+5),
      2:['jro:overflow','27412','jro:msp15','jro:cast15','jro:delay15','jro:spCost15','jro:perfectHit25','jro:uninterruptible']},
    '420160':{4:['jro:ruler'],3:['jro:sight','27412'],
      2:[...basicHeadStats.map(stat=>'jro:'+stat+10),'29246','jro:uninterruptible']},
    '410323':{4:['jro:hero'],3:['27412','jro:msp15','jro:ignoreDef50','jro:ignoreMdef50','jro:uninterruptible','jro:king'],2:['313327']},
    '420381':{4:['jro:hero']}
  };
  const jroEnchantEffects = {
    hero:[['ASPD',1,'']],calamity:[['每 10 秒 HP +1000、SP +100',null,'']],
    origin:[['MHP',2500,''],['MSP',250,'']],grudge:[['MHP',15,'%'],['MSP',15,'%']],
    goddess:[['被治癒量',15,'%'],['部分恢復道具的 HP 恢復效果',15,'%']],
    ruler:[['ATK',50,''],['MATK',50,'']],knowledge:[['DEF',50,''],['MDEF',10,'']],
    farthest:[['擊殺魔物時 HP +100、SP +10',null,'']]
  };
  const jroEnchantName = name=>name.normalize('NFKC').replace(/\s+/g,'')
    .replace(/^\(JRO\)/,'').replace('災厄的魔將','厄災的魔將');
  const jroHoleEnchants = new Map(['hero','calamity','ruler','grudge'].map(id=>['jro:'+id,id]));
  const jroItemKey = name=>name.normalize('NFKC').replace(/\s+/g,'').replace(/\[\d+\]$/,'').toUpperCase();
  const lifeCapeSeasonEnchants = {'480349':'312578','480350':'312598','480351':'312618','480352':'312638'};
  const sharedGear = StarroGearReference.create(STARRO_FRONT_REFERENCE,weaponReference,shoeEnchants,lifeCycle,STARRO_GEAR_SUPPLEMENT);
  const frontReference = {
    ...sharedGear,
    families:{...STARRO_FRONT_REFERENCE.families,'精銳部隊帽-LT':['400549'],'時光超越者斗篷-LT':['480312'],'奧林':['480471'],'生命':Object.keys(lifeCapeSeasonEnchants),
      '吉芬':['480065','480066','480067','480068'],
      '次元':Object.keys(weaponReference.dimensional),'普盾':['460092'],'龜盾':['460114'],'石盾':['460130'],'毒盾':['460185'],[lifeCycle.family]:Object.keys(lifeCycle.boots),
      [convictionFamily]:Object.keys(STARRO_FRONT_REFERENCE.convictionHeads)}
  };
  const setRules = StarroGearSets.create(frontReference,lifeCycle);
  const midHeadgearId = name=>midHeadgearChoices.find(id=>
    frontReference.gear[id][0]===name.trim().replace(/\s*\[1\]$/,'')) || '';
  const {isDamageSelectable} = STARRO_EQUIPMENT_SEARCH;
  const pendingCard = id => id.startsWith('cape-card:') || id.startsWith('weapon-card:');
  const documentedCards = new Set([
    ...Object.keys(STARRO_GEAR_SUPPLEMENT.cards),...Object.values(frontReference.verifiedCardsBySlot).flat(),...Object.keys(frontReference.upgradedCapeJobs).filter(id=>!pendingCard(id))
  ]);
  const savedCardId = id => frontReference.legacyCardIds[id] ?? id;
  const cardConditions = {
    '武器':[
      {cards:['31005'],pair:'(JRO)深淵之王',label:'已搭配 (JRO)深淵之王'},
      {cards:['300668'],pair:'(JRO)世界根源',label:'已搭配 (JRO)世界根源',suffix:'WorldRoot'},
      {cards:['300669'],pair:'(JRO)惡魔之爪',label:'已搭配 (JRO)惡魔之爪',suffix:'DemonClaw'}
    ],
    '頭飾':[{cards:['65694'],pair:'神力狀態',label:'已觸發神力狀態'}],
    '披肩':[{cards:['27062','300571'],pair:'闇●超魔導師變身',label:'已搭配對應真●咒術士卡片並觸發變身'}]
  };
  for(const family of frontEquipmentChoices['武器']){
    for(const id of frontReference.families[family])weaponFamilies.set(id,family);
  }
  const isgardGrace = '68735';
  const isgardEnchants = {
    2:['68743','68746','68749','68752','68755'],
    3:['68736','68737','68738','68739','69808','69813','69818','69823','69828'],
    4:[isgardGrace,'69803']
  };
  const olympusEnchants = {
    3:['68991','68992','68993'],
    4:['69000','69001','69002']
  };
  const capeTalismans = STARRO_DAMAGE_TALISMANS;
  const lifeCapeEnchants = {
    3:['67999','68000','68001'],
    4:['67994','67995','67996','67997','67998']
  };
  const geffenCapeEnchants = {
    2:['67124'],
    3:['67112','67115','67100','67103','67109'],
    4:['67094','67097','67121']
  };
  const armorLevelFiveEnchants = {
    2:['67455','67457','67458','67459'],
    3:['67437','67438','67439','67440','67443','67444','67445','67446']
  };
  const dragonSpecialEnchants = {
    2:['68545','68547','68548','68549'],
    3:['68539','68540','68541','68542'],
    4:['68533','68534','68535','68536','68537']
  };
  const moralWeaponStones = {'68102':'物理','68107':'法系'};
  const weaponEnergyEnchants = ['66593','66598'];
  const soulEnchantHeadgear = new Set(['420569','420236','420425']);
  const soulEnchants = ['69594','69599'];
  const graceEffects = frontReference.enchants[isgardGrace][1];
  const graceStonePairs = graceEffects.filter(([, , ,rule])=>rule.grade==='S').map(([, , ,rule])=>rule.pair);
  const graceNebulaPairs = graceEffects.filter(([, , ,rule])=>rule.grade==='SS').map(([, , ,rule])=>rule.pair);
  const recommendations = STARRO_RECOMMENDED_LOADOUTS;
  const guideItems = new Map(Object.values(recommendations).flat().flatMap(({front}) =>
    Object.values(front).map(item => [item.name,item])));
  for(const {head,lower,other={}} of Object.values(headgearPresets)){
    for(const item of [head,lower,...Object.values(other)])guideItems.set(item.name,item);
  }
  const guideCards = new Map(Object.values(recommendations).flat().flatMap(({front}) =>
    Object.values(front).flatMap(({cards=[]}) => cards.map(card => ['guide:'+card.id,card]))));
  const guideStoneNames = new Set([
    '距離石', // 舊版物理五階配裝可繼續讀回。
    ...Object.values(recommendations).flat().flatMap(({stones=[],petStone}) => [...stones,petStone].filter(Boolean))
  ]);
  const frontProfiles = [];
  let catalogEquipment = new Map();
  const comparison = $('damageEquipmentComparison');
  const comparisonSlot = $('damageCompareSlot');
  const comparisonSides = ['A','B'].map(side=>({item:$('damageCompareItem'+side),
    refine:$('damageCompareRefine'+side),grade:$('damageCompareGrade'+side),usage:$('damageCompareUsage'+side),
    enchantFields:$('damageCompareEnchants'+side),profile:null,enchantJob:''}));
  const frontGrades = ['D','C','B','A','S','SS','SSS'];
  const frontRefineMinimum = 20;
  const frontRefineMaximum = 30;
  const frontGradeOptions = frontGrades.slice(frontGrades.indexOf('A'));
  const closedFrontSpecs = new Set(['頭中','頭下']);
  const serverEnchantLevels = {
    '吉芬':{4:['黑夜吉芬的詠頌 Lv.3']},
    '善惡':{4:STARRO_WEAPON_ENERGIES.labels['善惡']},
    '神話':{4:STARRO_WEAPON_ENERGIES.labels['神話']},
    '懺悔':{4:STARRO_WEAPON_ENERGIES.labels['懺悔']}
  };
  function persistable(element,id){
    element.id = id;
    element.dataset.damagePersist = '';
    return element;
  }
  function labeledControl(parent,text,input){
    const label = document.createElement('label');
    label.textContent = text;
    label.append(input);
    parent.append(label);
    return label;
  }
  function slot(parent,id,text,side){
    const input = persistable(document.createElement('input'),id);
    input.type = 'text';
    input.maxLength = 100;
    input.setAttribute('aria-label',side+' '+text);
    labeledControl(parent,text,input);
  }
  function selectField(parent,id,label,options){
    const select = persistable(document.createElement('select'),id);
    select.setAttribute('aria-label',label);
    for(const [text,value] of options)select.add(new Option(text,value));
    labeledControl(parent,label,select);
    return select;
  }

  function frontOptions(select,placeholder,ids,reference,selected='',usage={}){
    select.replaceChildren(new Option(placeholder,''),...ids.map(id=>{
      const role = usage[id]?.label;
      const suffix=reference===frontReference.cards && !pendingCard(id)?StarroGearReference.cardRole(reference[id]):'';
      const label = reference[id][0]+suffix+(pendingCard(id) ? '（效果待確認）' : '（'+id+'）')+(role?'｜'+role:'');
      return new Option(label,id);
    }));
    select.value = ids.includes(selected) ? selected : '';
  }

  function capeUsageText(id){
    const usage = frontReference.capeUsage?.[id];
    if(!usage)return '';
    return '適合'+usage.label+(usage.examples?' · '+usage.examples:'');
  }

  function addShadowEquipmentFields(row,parent){
    const {name,id} = row;
    row.equipment = $(id);
    row.equipmentOptions = shadowGear.filter(([,item]) => item[1]===name);
    const datalist = document.createElement('datalist');
    datalist.id = id+'Available';
    datalist.append(...row.equipmentOptions.map(([itemId,[label]]) => new Option(itemId,label)));
    row.equipment.setAttribute('list',datalist.id);
    parent.append(datalist);
    const details = document.createElement('details');
    details.className = 'damage-shadow-extra';
    const summary = document.createElement('summary');
    summary.textContent = name+'附魔與結晶';
    details.append(summary);
    row.gearLink = document.createElement('p');
    row.gearLink.className = 'tiny';
    row.gearLink.hidden = true;
    details.append(row.gearLink);
    const enchant = selectField(details,id+'Enchant3',name+'第 3 洞附魔',[['未附魔',''],['自訂附魔','custom']]);
    const custom = persistable(document.createElement('input'),id+'EnchantCustom3');
    custom.maxLength = 100;
    labeledControl(details,name+'第 3 洞自訂附魔',custom).hidden = true;
    row.enchants = [{hole:3,select:enchant,custom}];
    row.enchantGradeInfo = document.createElement('p');
    row.enchantGradeInfo.className = 'tiny';
    row.enchantGradeInfo.hidden = true;
    details.append(row.enchantGradeInfo);
    row.legacyEnchant = persistable(document.createElement('input'),id+'Enchant4');
    row.legacyEnchant.type = 'hidden';
    row.legacyEnchantCustom = persistable(document.createElement('input'),id+'EnchantCustom4');
    row.legacyEnchantCustom.type = 'hidden';
    row.legacyEnchantInfo = document.createElement('p');
    row.legacyEnchantInfo.className = 'tiny';
    row.legacyEnchantInfo.hidden = true;
    details.append(row.legacyEnchant,row.legacyEnchantCustom,row.legacyEnchantInfo);
    row.crystalType = selectField(details,id+'Crystal',name+'第 4 洞結晶石',damageCrystals.map(type => [type,type]));
    row.crystalLevel = selectField(details,id+'CrystalLevel',name+'第 4 洞結晶石等級',
      Array.from({length:10},(_,i) => ['Lv.'+(i+1),String(i+1)]));
    row.crystalInfo = document.createElement('p');
    row.crystalInfo.className = 'tiny';
    details.append(row.crystalInfo);
    parent.append(details);
  }

  function selectedShadowEquipment(row){
    const raw = row.equipment.value.normalize('NFKC').trim();
    const prefix = raw.match(/^\+(\d+)/);
    const selected = raw.slice(prefix?.[0].length ?? 0).trim();
    const itemId = selected.match(/\(#(\d+)\)$/)?.[1];
    const huajinLabel = selected.replace(/^\(JRO\)\s*/,'').replace(/^影子/,'').replace(/^華金/,'華麗金屬')
      .replace(/^華麗金屬盾牌$/,'華麗金屬神盾');
    const [id,item] = row.equipmentOptions.find(([id,[name]]) => id===selected || id===itemId ||
      name.normalize('NFKC')===selected || name==='(JRO)'+huajinLabel) || [];
    return {selected,id,item,catalogId:itemId,refine:prefix ? Number(prefix[1]) : selected ? 10 : null};
  }

  function refreshShadowEnchant(row,saved){
    const {selected,item,catalogId} = selectedShadowEquipment(row);
    row.gearLink.hidden = !selected;
    row.gearLink.replaceChildren();
    if(selected)row.gearLink.append(equipmentCatalogLink(catalogId || item?.[0] || selected));
    for(const {hole,select,custom} of row.enchants){
      const previous = saved?.[select.id] ?? select.value;
      frontOptions(select,'未附魔',shadowEnchantReference.pools[item?.[2]]?.[hole-1] || [],
        shadowEnchantReference.enchants,previous);
      const group = document.createElement('optgroup');
      group.label = '高級結晶';
      for(const [id,{name}] of advancedShadowCrystals)group.append(new Option(name+'（'+id+'）',id));
      select.append(group);
      select.add(new Option('自訂附魔','custom'));
      if(previous==='custom')select.value = shadowCrystalId(custom.value) || 'custom';
      else if(advancedShadowCrystals.has(previous))select.value = previous;
    }
  }

  function refreshShadowDetails(row){
    for(const {select,custom} of row.enchants)custom.parentElement.hidden = select.value!=='custom';
    const legacy = row.legacyEnchant.value;
    const oldName = legacy==='custom' ? row.legacyEnchantCustom.value : shadowEnchantReference.enchants[legacy]?.[0];
    row.legacyEnchantInfo.hidden = !oldName;
    row.legacyEnchantInfo.textContent = oldName ? '舊第 4 洞附魔 '+oldName+'（舊設定）' : '';
    const crystal = STARRO_SHADOW_CRYSTALS.effect(row.crystalType.value,Number(row.crystalLevel.value));
    row.crystalLevel.disabled = !crystal;
    row.crystalInfo.hidden = !crystal;
    row.crystalInfo.textContent = crystal ? crystal.name+' '+displayEffect.format(crystal.value)+crystal.unit : '';
    return crystal;
  }

  function crystalScalingEffects(effects,records){
    for(const {id,slotId,refineId,equipment,values} of crystalScalingGear){
      const selected = $(id);
      const value = $(slotId).value;
      const equipped = value===equipment || guideItems.get(value)?.family===equipment;
      const isgard = equipment==='伊斯頭';
      const fromEnchant = isgard
        ? isgardEnchants[3].includes($('frontEnchant0-3').value)
        : olympusEnchants[3].includes($('frontEnchant6-3').value);
      selected.parentElement.hidden = !equipped || fromEnchant;
      if(!equipped || fromEnchant || !selected.value)continue;
      const [variant,name,at20,at30] = values.find(row => row[0]===selected.value);
      const refine = $(refineId).value;
      const source = equipment+'（'+variant+'）';
      if(refine==='20' || refine==='30')effects.push({source,name,value:refine==='20'?at20:at30,unit:'%'});
      else records.push(source+'・此精煉等級的結晶換算加成待核對');
    }
  }

  const statNames = names=>[names].flat().join('＋');

  function frontEffectText([name,value,unit,{step,min,baseMin,baseStep,statStep,statMin,grade,pair,pairCard,job,jobs,weaponLevel,armorLevel,swordOnly,twoHanded}={}],refine){
    const prefix = [grade && grade+' 級',step && '每 +'+step,min && '+'+min+' 起',
      baseMin && 'Base Lv. '+baseMin+' 起',baseStep && 'Base Lv. 每 '+baseStep,statStep && '純粹 '+statNames(statStep[0])+' 每 '+statStep[1],
      statMin && '純粹 '+statNames(statMin[0])+' '+statMin[1]+' 起',pair && '搭配 '+pair,
      pairCard && '搭配 '+frontReference.cards[pairCard][0],(job || jobs) && '職業 '+(job || jobs.join('／')),
      weaponLevel && weaponLevel+' 級'+(twoHanded?'雙手武器':'武器'),armorLevel && armorLevel+' 級防具',
      swordOnly && '單手劍／雙手劍'].filter(Boolean).join(' ');
    const applied = step && refine && Number.isFinite(value) ? Math.floor(Number(refine)/step)*value : null;
    const amount = Number.isFinite(value) ? ' '+displayEffect.format(value)+unit : '';
    return [prefix,name+amount,applied===null ? '' : '（依目前精煉 '+displayEffect.format(applied)+unit+'）']
      .filter(Boolean).join(' ');
  }

  function frontCardText(card,refine=''){
    return [...card[2].map(effect => frontEffectText(effect,refine)),...(card[4]||[]),
      ...card[3].map(text => text+'（條件／效果待核對）')].join(' ・ ') || '卡片效果待確認';
  }

  function equipmentCatalogLink(query,label='查看裝備圖鑑'){
    const link = document.createElement('a');
    const params = new URLSearchParams({q:query.replace(/\s*\[\d+\]\s*$/,'')});
    link.href = 'equipment-atlas.html?'+params+'#catalogSearch';
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = label;
    return link;
  }

  function defaultEquipmentSpecs(row){
    if(row.talismanSettings || closedFrontSpecs.has(row.name))return;
    const refine=$('damageRefine'+row.index), grade=$('damageGrade'+row.index);
    if(!row.equipment.value.trim()){
      refine.value=grade.value='';
      return;
    }
    if(!refine.value)refine.value='20';
    if(!grade.value)grade.value='SS';
  }

  function frontSpec(index,key,proposed){
    if(closedFrontSpecs.has(frontSlots[index]))return '';
    const id = 'damage'+key+index;
    return proposed?.[id] ?? $(id)?.value ?? '';
  }

  function frontItemId({name,equipment,variant,catalogId}){
    const guide = guideItems.get(equipment.value);
    const shoe = name==='鞋子' && shoeEnchants.familyFor(equipment.value);
    if(shoe)return shoeEnchants.defaultIds[shoe];
    if(name==='盾牌' && ['龜盾','石盾','普盾','毒盾'].includes(equipment.value))return frontReference.families[equipment.value][0];
    if(variant && (Object.hasOwn(frontReference.families,equipment.value) ||
      (name==='鞋子' && equipment.value.startsWith(lifeCycle.family)))){
      return variant.value;
    }
    const id = variant?.value || catalogId.value || guide?.id ||
      (name==='盾牌' && equipment.value==='(IRO)普隆德拉古書[1]' && '460092') ||
      (name==='頭中' && midHeadgearId(equipment.value)) || lifeCycle.accessoryId(name,equipment.value) ||
      (name.startsWith('飾品') && nightAccessories.find(key=>frontReference.gear[key][0]===equipment.value.trim())) ||
      StarroGearReference.choices[name]?.find(key=>frontReference.gear[key][0]===equipment.value.trim()) || '';
    const slot = frontReference.gear[id]?.[2]?.slot;
    if(slot && slot!==name)return '';
    const accessory = lifeCycle.accessories[id];
    return accessory && accessory.slot!==name ? '' : id;
  }

  function frontItem(row){
    const id = frontItemId(row);
    const known = frontReference.gear[id];
    if(known)return known;
    const item = catalogEquipment.get(id);
    if(item)return [item.name,item.sockets??0,{},[],['圖鑑資料已收錄，試算能力待核對'],[]];
  }

  function isSword(id){
    return /^(?:11\d{2}|134\d{2}|210\d{2}|(?:500|600)\d{3})$/.test(id) ||
      ['1533','13020','13773','16741','16742','17093','32350','32351','32352','32353'].includes(id);
  }

  function shoeFamily(row){
    return shoeEnchants.familyFor(row.equipment.value,frontItemId(row)) || '';
  }

  function showFrontCard(row){
    const {index,name,cards,cardInfo,summary,conditions} = row;
    cardInfo.replaceChildren();
    const inserted = cards.filter(card => card.value);
    cardInfo.hidden = !inserted.length;
    for(const card of inserted){
      const resolved = resolveFrontCard(row,card.value);
      const known = frontReference.cards[resolved];
      const guide = guideCards.get(card.value);
      const label = known?.[0] || guide?.name;
      if(!label)continue;
      if(cardInfo.childNodes.length)cardInfo.append(document.createElement('br'));
      const note = card.disabled ? (frontItem(row)?.[1]===0?'此裝備無卡槽':'卡槽不足')
        : known ? frontCardText(known,frontSpec(index,'Refine')) : '卡片效果或適用部位待確認';
      if(pendingCard(resolved))cardInfo.append(label+' ・ '+note);
      else{
        const id = known ? resolved : guide.id;
        cardInfo.append(label+StarroGearReference.cardRole(known)+'（'+id+'） ・ '+note);
        if(!documentedCards.has(id))cardInfo.append(' ・ ',equipmentCatalogLink(label,'查看卡片圖鑑'));
      }
    }
    for(const {toggle,cards:eligible} of conditions){
      toggle.parentElement.hidden = !inserted.some(card=>!card.disabled && eligible.includes(card.value));
    }
    summary.textContent = name+'附魔與卡片'+(inserted.some(card => !card.disabled) ? '・已插卡' : '');
  }

  let refreshCardSearch;
  function refreshFrontCards(saved){
    const related = [...new Set(frontProfiles.flatMap(row =>
      frontItem(row)?.[6]?.flatMap(([,cards]) => cards) || []
    ))];
    for(const row of frontProfiles){
      const slots = frontItem(row)?.[1];
      const general = frontReference.verifiedCardsBySlot[row.position] || [];
      const side = row.position===row.name ? [] : frontReference.verifiedCardsBySlot[row.name] || [];
      const available = row.name==='披肩' ? [...(frontReference.upgradedCapeCards[equipmentJob()] || []),...general,...related]
        : [...related,...general,...side];
      const ids = [...new Set(available)].filter(id => cardFits(row,id));
      for(const [index,card] of row.cards.entries()){
        const previous = savedCardId(saved?.[card.id] ?? card.value);
        frontOptions(card,ids.length ? '未插卡' : '未插卡・無已確認搭配',ids,frontReference.cards,previous);
        if(previous && !ids.includes(previous) && cardFits(row,previous)){
          card.add(new Option(frontReference.cards[previous][0]+StarroGearReference.cardRole(frontReference.cards[previous])+'（原有卡片）',previous));
          card.value = previous;
        }else if(guideCards.has(previous)){
          const guide = guideCards.get(previous);
          const resolved = resolveFrontCard(row,previous);
          const known = frontReference.cards[resolved];
          const label = known ? known[0]+StarroGearReference.cardRole(known)+'（'+resolved+'・古雲）' : guide.name+'（'+guide.id+'・待確認）';
          card.add(new Option(label,previous));
          card.value = previous;
        }
        card.disabled = Number.isInteger(slots) && index>=slots;
        card.parentElement.hidden = index>0 && !previous && !(slots>index);
      }
      showFrontCard(row);
    }
    refreshCardSearch?.();
  }

  function cardFits({name,position},id){
    const job = frontReference.upgradedCapeJobs[id];
    return (!job || job===equipmentJob()) && [name,position,'全部'].includes(frontReference.cards[id]?.[1]);
  }

  function resolveFrontCard(row,previous){
    const single = '300442';
    const double = '300265';
    if(previous!=='guide:'+single){
      const id = guideCards.get(previous)?.id;
      return cardFits(row,id) ? id : previous;
    }
    if(row.name!=='武器')return previous;
    if(!['善惡','次元'].includes(row.equipment.value))return previous;
    const id = row.variant.value;
    if(weaponReference.staffTypes['雙手杖'].includes(id))return double;
    return weaponReference.staffTypes['單手杖'].includes(id) ? single : 'guide:'+single;
  }

  function addFrontProfile(parent,index,name,equipment){
    const group = document.createElement('details');
    group.className = 'damage-front-profile';
    const summary = document.createElement('summary');
    summary.textContent = name+'附魔與卡片';
    group.append(summary);
    const supportsVariants = ['頭上','頭下','鎧甲','武器','披肩','鞋子'].includes(name);
    const variant = supportsVariants ? selectField(name==='頭下' ? parent : group,'frontVariant'+index,name+'裝備型號',[]) : null;
    const info = document.createElement('p');
    info.className = 'tiny';
    info.hidden = true;
    group.append(info);
    const cardPairs = document.createElement('p');
    cardPairs.className = 'damage-card-pairs tiny';
    cardPairs.hidden = true;
    group.append(cardPairs);
    const talismanSettings = name==='護身符' ? document.createElement('div') : null;
    if(talismanSettings){
      const suggestions = document.createElement('datalist');
      suggestions.id = 'damageCapeTalismanNames';
      suggestions.append(...Object.keys(capeTalismans.items).map(label=>new Option(label,label)));
      parent.append(suggestions);
      equipment.setAttribute('list',suggestions.id);
      equipment.placeholder = '空中要塞護身符／拜歐斯護身符';
      equipment.parentElement.firstChild.textContent = '護身符（披肩）';
      group.append(talismanSettings);
      selectField(talismanSettings,'damageRefine'+index,'護身符精煉',[
        ['未設定',''],...Array.from({length:capeTalismans.maximumRefine+1},(_,level)=>['+'+level,String(level)])
      ]);
      selectField(talismanSettings,'damageGrade'+index,'護身符評級',[
        ['無',''],...capeTalismans.grades.map(grade=>[grade,grade])
      ]);
    }
    const holes = talismanSettings || name==='鞋子' ? [4,3] : variant || name==='頭中' || name.startsWith('飾品') ? [4,3,2] : [];
    const enchants = holes.map(hole => ({
      hole,select:selectField(talismanSettings || group,'frontEnchant'+index+'-'+hole,name+'第 '+hole+' 洞附魔',[])
    }));
    let lifeSettings;
    if(name==='鞋子'){
      lifeSettings = document.createElement('div');
      lifeSettings.hidden = true;
      const tier = selectField(lifeSettings,'damageLifeStarSoul','星魂等級',starSoulOptions);
      const effect = document.createElement('p');
      effect.id = 'damageLifeStarSoulEffect';
      effect.className = 'tiny';
      tier.setAttribute('aria-describedby',effect.id);
      const sets = document.createElement('ul');
      sets.id = 'damageLifeBootSets';
      const source = document.createElement('a');
      source.href = lifeCycle.notice;
      source.textContent = '星魂官方公告';
      source.target = '_blank';
      source.rel = 'noopener noreferrer';
      lifeSettings.append(effect,sets,source);
      group.append(lifeSettings);
      const trigger = persistable(document.createElement('input'),'damageShoeAwakeningActive');
      trigger.type = 'checkbox';
      labeledControl(group,'超越鞋 LT 的覺醒效果已觸發',trigger).prepend(trigger);
      const shoeProc = persistable(document.createElement('input'),'damageShoeGearActive');
      shoeProc.type = 'checkbox';
      labeledControl(group,'鞋子本體套裝效果已觸發',shoeProc).prepend(shoeProc);
    }
    if(name.startsWith('飾品')){
      const suggestions = document.createElement('datalist');
      suggestions.id = 'damageLifeBadgeChoices'+index;
      suggestions.append(...Object.values(lifeCycle.accessories).filter(entry=>entry.slot===name)
        .map(({label})=>new Option(label,label)));
      for(const id of nightAccessories){
        const label=frontReference.gear[id][0];
        suggestions.append(new Option(label,label));
      }
      parent.append(suggestions);
      equipment.setAttribute('list',suggestions.id);
    }
    if(name==='頭上'){
      const pairFields = document.createElement('fieldset');
      pairFields.id = 'damageIsgardGracePairs';
      pairFields.className = 'damage-plan-group damage-collections';
      pairFields.hidden = true;
      const legend = document.createElement('legend');
      legend.textContent = '伊斯加爾特的恩典搭配';
      pairFields.append(legend);
      for(const [index,pair] of graceStonePairs.entries()){
        const checkbox = persistable(document.createElement('input'),'damageGraceStone'+index);
        checkbox.type = 'checkbox';
        labeledControl(pairFields,pair+(index===0?'（物理）':'（魔法）'),checkbox).prepend(checkbox);
      }
      const weaponPair = document.createElement('p');
      weaponPair.id = 'damageGraceWeaponPair';
      weaponPair.className = 'tiny';
      weaponPair.hidden = true;
      pairFields.append(weaponPair);
      selectField(pairFields,'damageGraceNebula','搭配的特級星雲',[
        ['未搭配',''],...graceNebulaPairs.map(pair=>[pair,pair])
      ]);
      group.append(pairFields);
    }
    if(name==='披肩'){
      selectField(group,'damageGeffenArmor','吉芬披肩搭配鎧甲',[
        ['未搭配',''],...Object.values(frontReference.geffenArmors).map(item=>[item,item])
      ]).parentElement.hidden = true;
    }
    const position = name.startsWith('頭') ? '頭飾' : name.startsWith('飾品') ? '飾品' : name;
    let midChoice;
    if(name==='頭中'){
      midChoice = selectField(parent,'damageMidHeadgear','頭中裝備型號',[
        ['未選擇',''],...midHeadgearChoices.map(id=>[frontReference.gear[id][0]+'（'+id+'）',id]),['其他／手動輸入','custom']
      ]);
      midChoice.removeAttribute('data-damage-persist');
      midChoice.addEventListener('change',()=>{
        if(midChoice.value==='custom'){
          equipment.parentElement.hidden = false;
          equipment.focus();
          return;
        }
        equipment.value = frontReference.gear[midChoice.value]?.[0] || '';
        equipment.dispatchEvent(new Event('input',{bubbles:true}));
        if(equipment.value)group.open = true;
      });
    }
    const guideEnchants = persistable(document.createElement('input'),'frontGuideEnchants'+index);
    guideEnchants.type = 'text';
    guideEnchants.maxLength = 180;
    labeledControl(group,'攻略附魔（洞位或效果待確認）',guideEnchants).hidden = true;
    const cards = [selectField(group,'frontCard'+index,name+'卡片',[['未插卡','']])];
    if(name==='武器'){
      cards.push(selectField(group,'frontCard'+index+'Second',name+'第 2 張卡片',[['未插卡','']]));
    }
    const conditions = (cardConditions[position]||[]).map(condition=>{
      const toggle = persistable(document.createElement('input'),'frontCardCondition'+index+(condition.suffix||''));
      toggle.type = 'checkbox';
      const conditionLabel = labeledControl(group,condition.label,toggle);
      conditionLabel.prepend(toggle);
      conditionLabel.hidden = true;
      return {...condition,toggle};
    });
    const cardInfo = document.createElement('p');
    cardInfo.className = 'tiny damage-card-info';
    cardInfo.hidden = true;
    group.append(cardInfo);
    parent.append(group);
    const statusLink = document.createElement('a');
    statusLink.href = '#damageEffectStatus';
    statusLink.className = 'effect-badges effect-slot-link';
    statusLink.hidden = true;
    statusLink.addEventListener('click',()=>{
      $('damageEffectStatus').open = true;
      $('damageEffectFilter').value = '';
      $('damageSetsOnly').checked = false;
      renderEffectRows();
      const target = Array.from($('damageEffectRows').children).find(node=>node.querySelector('strong')?.textContent.startsWith(name));
      if(target)statusLink.href = '#'+target.id;
    });
    parent.append(statusLink);
    const catalogId = persistable(document.createElement('input'),'frontCatalogId'+index);
    catalogId.type = 'hidden';
    group.append(catalogId);
    frontProfiles.push({index,name,equipment,group,summary,variant,enchants,cards,guideEnchants,info,cardInfo,cardPairs,position,statusLink,
      catalogId,talismanSettings,lifeSettings,conditions,midChoice});
  }

  function frontEnchantOptions(slot,itemId,hole,includeLegacy=false){
    if(jroHeadEnchantHoles[itemId])return jroHeadEnchantHoles[itemId][hole] || [];
    if(frontReference.families['伊斯頭'].includes(itemId))return isgardEnchants[hole] || [];
    if(itemId==='480471')return olympusEnchants[hole] || [];
    const lifeSeasonEnchant = lifeCapeSeasonEnchants[itemId];
    if(lifeSeasonEnchant)return hole===2 ? [lifeSeasonEnchant] : lifeCapeEnchants[hole] || [];
    if(frontReference.families['吉芬'].includes(itemId))return geffenCapeEnchants[hole] || [];
    if(soulEnchantHeadgear.has(itemId))return hole===4 ? soulEnchants : [];
    const customWeaponHole = slot==='武器' && (hole===3 || hole===4);
    const pools = customWeaponHole && !includeLegacy ? [] : frontReference.gear[itemId]?.[5] || [];
    const ids = [...new Set(pools.flatMap(id => frontReference.pools[id][hole-1] || []))];
    if(hole===3){
      if(frontReference.families['善惡'].includes(itemId))return [...Object.keys(moralWeaponStones),...ids];
      if(frontReference.families['神話'].includes(itemId)||frontReference.families['懺悔'].includes(itemId))return [...weaponEnergyEnchants,...ids];
    }
    if(slot!=='鎧甲')return ids;
    const kaisar = frontReference.families['凱薩'].includes(itemId);
    const dragon = frontReference.families['龍甲'].includes(itemId);
    const levelFive = (kaisar || dragon) ? armorLevelFiveEnchants[hole] || [] : [];
    const special = dragon ? dragonSpecialEnchants[hole] || [] : [];
    const familyName = {4:'尼夫',3:'星雲',2:'星團'}[hole];
    const advanced = ids.filter(id=>familyName && frontReference.enchants[id]?.[0].includes(familyName));
    return [...advanced.sort((a,b)=>Number(a)-Number(b)),...levelFive,...special];
  }

  function setFrontEnchantOptions(select,name,family,itemId,hole,previous,includeLegacy=false){
    const item = frontReference.gear[itemId] || catalogEquipment.get(itemId);
    const options = frontEnchantOptions(name,itemId,hole);
    const weaponEnergies = name==='武器' && hole===4 ? STARRO_WEAPON_ENERGIES.labels[family] : null;
    let levels = item ? serverEnchantLevels[family]?.[hole] || [] : [];
    if(levels.length && weaponEnergies && selectedSkill.job && skillCalculator.jobSkillNames){
      levels = STARRO_WEAPON_ENERGIES.forJob(family,selectedSkill.job,skillCalculator.jobSkillNames(selectedSkill.job));
    }
    frontOptions(select,'未附魔',options,frontReference.enchants);
    if(family==='善惡' && hole===3){
      for(const option of select.options){
        if(Object.hasOwn(moralWeaponStones,option.value))option.textContent += '（'+moralWeaponStones[option.value]+'）';
      }
    }
    for(const level of levels){
      select.add(new Option(level+(weaponEnergies?'':'（繁星效果待確認）'),'server:'+level));
    }
    const legacyEnergy = includeLegacy && item && previous.startsWith('server:') && weaponEnergies?.includes(previous.slice(7)) && !levels.includes(previous.slice(7));
    const legacyEnchant = includeLegacy && previous && !options.includes(previous) &&
      frontEnchantOptions(name,itemId,hole,true).includes(previous);
    if(legacyEnergy || legacyEnchant){
      const label = legacyEnergy ? previous.slice(7) : frontReference.enchants[previous][0];
      const legacy = new Option(label+'（原有設定）',previous);
      legacy.disabled = true;
      legacy.dataset.legacyFrontEnchant = '';
      select.add(legacy);
    }
    select.value = [...select.options].some(option => option.value===previous) ? previous : '';
    const noKnownEnergy = Boolean(item && weaponEnergies && select.options.length===1);
    if(noKnownEnergy)select.options[0].textContent = '此職業尚無已核對的能量';
    select.disabled = noKnownEnergy;
    select.parentElement.hidden = !noKnownEnergy && select.options.length===1;
  }

  function setShoeEnchantOptions(select,family,hole,previous){
    const ids = family ? shoeEnchants.holes[hole] : [];
    select.replaceChildren(new Option('未附魔',''),...ids.map(id=>new Option(shoeEnchants.enchants[id].label,id)));
    select.value = ids.includes(previous) ? previous : '';
    select.parentElement.hidden = !family;
  }

  function takeRecommendedEnchant(name,itemId,hole,remaining){
    for(const id of frontEnchantOptions(name,itemId,hole)){
      const label = frontReference.enchants[id][0];
      const matched = [...remaining].find(choice=>choice===id || choice===label ||
        (jroHeadEnchantHoles[itemId] && jroEnchantName(choice)===jroEnchantName(label)));
      if(!matched)continue;
      remaining.delete(matched);
      remaining.delete(id);
      remaining.delete(label);
      return id;
    }
    return '';
  }

  function frontModel(name,equipment,previous){
    const oldLifeCape = name==='披肩' && frontReference.families['生命'].find(id=>
      frontReference.gear[id][0]===equipment || id===equipment);
    const lifeBoot = name==='鞋子' && equipment.startsWith(lifeCycle.family);
    const conviction = name==='頭上' && equipment===convictionFamily;
    const family = oldLifeCape ? '生命' : lifeBoot ? lifeCycle.family : name==='頭下' ? name : equipment;
    const hasFamily = Object.hasOwn(frontReference.families,family);
    const job = equipmentJob();
    const ids = lifeBoot ? (lifeCycle.byJob[job] || [])
      : conviction ? (frontReference.convictionByJob[job] || [])
      : name==='武器' ? (weaponReference.byJob[job]?.[family] || [])
      : hasFamily ? frontReference.families[family] : [];
    const typedId = oldLifeCape || (name==='頭下' && equipment
      ? ids.find(id=>id===equipment.trim() || frontReference.gear[id][0]===equipment.trim())
      : lifeBoot ? ids.find(id=>lifeCycle.boots[id].label===equipment.trim()) : '');
    const desired = previous || typedId;
    const choices = name!=='頭下' ? ids : ids.includes(desired) && !lowerHeadgearChoices.includes(desired)
      ? [...lowerHeadgearChoices,desired] : lowerHeadgearChoices;
    const chosen = choices.includes(desired) ? desired : choices.length===1 ? choices[0] : '';
    return {family,ids:choices,job,chosen,lifeBoot,conviction,weapon:name==='武器' && hasFamily};
  }

  function refreshFrontProfile(row,preserve={}){
    const {name,equipment,variant,enchants,guideEnchants,info,cardPairs,catalogId,talismanSettings} = row;
    const talisman = talismanSettings && Object.hasOwn(capeTalismans.items,equipment.value.trim())
      ? capeTalismans.items[equipment.value.trim()] : null;
    if(talismanSettings){
      talismanSettings.hidden = !talisman;
      for(const {hole,select} of enchants){
        const saved = preserve[select.id] ?? select.value;
        const previous = capeTalismans.legacyIds[saved] ?? saved;
        const ids = talisman?.[hole] || [];
        select.replaceChildren(new Option('未附魔',''),...ids.map(id=>{
          const [label,rows] = capeTalismans.enchants[id];
          return new Option(label+(rows.length ? '' : '（效果待確認）'),id);
        }));
        select.value = ids.includes(previous) ? previous : '';
      }
    }
    if(name==='鞋子'){
      const family = shoeFamily(row);
      for(const {hole,select} of enchants){
        const previous = preserve[select.id] ?? select.value;
        setShoeEnchantOptions(select,family,hole,previous);
      }
    }
    const previous = preserve[variant?.id] || (name==='頭下' ? catalogId.value : '');
    const {family,ids,job,chosen,lifeBoot,conviction,weapon} = frontModel(name,equipment.value,previous);
    if(variant){
      const placeholder = lifeBoot ? (ids.length ? '選擇戰靴 I 或 II' : '目前職業無生命循環戰靴')
        : conviction ? (ids.length ? '選擇信念頭 I 或 II' : '目前職業無已核對的信念頭')
        : weapon ? (ids.length ? '選擇'+job+'的武器' : '目前職業無已核對武器') : '選擇裝備型號';
      frontOptions(variant,placeholder,ids,frontReference.gear,chosen,frontReference.capeUsage);
      if(name==='頭下'){
        const sets = document.createElement('optgroup');
        sets.label = '頭中下套組';
        for(const id of lowerHeadgearSets)sets.append(variant.querySelector('option[value="'+id+'"]'));
        variant.append(sets);
        if(chosen && !lowerHeadgearChoices.includes(chosen)){
          const current = variant.querySelector('option[value="'+chosen+'"]');
          current.textContent = '目前裝備｜'+current.textContent;
          variant.append(current);
        }else if(!chosen && catalogId.value){
          variant.add(new Option('目前裝備｜'+equipment.value,catalogId.value));
        }
        variant.value = chosen || catalogId.value;
      }
      if(lifeBoot)for(const id of ids){
        const boot = lifeCycle.boots[id];
        variant.querySelector('option[value="'+id+'"]').textContent = boot.version+'｜'+boot.skill;
      }
      if(conviction)for(const id of ids){
        const {version,skill} = frontReference.convictionHeads[id];
        variant.querySelector('option[value="'+id+'"]').textContent = version+'｜'+skill;
      }
      variant.parentElement.hidden = !ids.length && !weapon && !lifeBoot && !conviction;
      variant.disabled = (weapon || lifeBoot || conviction) && !ids.length;
    }
    const refineMenu=$('damageRefine'+row.index);
    if(refineMenu && !closedFrontSpecs.has(name) && !['武器','披肩'].includes(name)){
      const dropItem=frontItemId(row)==='400549'||StarroGearReference.choices[name]?.includes(frontItemId(row));
      const saved=refineMenu.value;
      if(dropItem && !refineMenu.querySelector('[data-drop-level]')){
        refineMenu.querySelector('option:disabled')?.remove();
        for(let i=0;i<frontRefineMinimum;i++){
          const option=new Option('+'+i,String(i));
          option.dataset.dropLevel='';
          refineMenu.add(option,i+1);
        }
        refineMenu.value=saved;
      }else if(!dropItem){
        for(const option of refineMenu.querySelectorAll('[data-drop-level]')){
          if(option.selected){
            option.disabled=true;
            option.textContent+='（原有設定）';
            delete option.dataset.dropLevel;
          }else option.remove();
        }
      }
    }
    if((variant || name==='頭中' || name.startsWith('飾品')) && name!=='鞋子'){
      const itemId = frontItemId(row);
      const pending = (family==='凱薩' || family==='善惡') && guideEnchants.value
        ? new Set(guideEnchants.value.split('、')) : null;
      for(const {hole,select} of enchants){
        if(name==='頭下' && hole===4){
          const label = soulEnchantHeadgear.has(itemId) ? '頭下專屬附魔' : '頭下第 4 洞附魔';
          select.setAttribute('aria-label',label);
          select.parentElement.firstChild.textContent = label;
        }
        const previous = preserve[select.id] || (pending ? takeRecommendedEnchant(name,itemId,hole,pending) : '');
        setFrontEnchantOptions(select,name,family,itemId,hole,previous,true);
      }
      if(pending)guideEnchants.value = [...pending].join('、');
    }
    if(row.midChoice){
      const id = frontItemId(row);
      row.midChoice.value = midHeadgearChoices.includes(id) ? id : equipment.value.trim() ? 'custom' : '';
      equipment.parentElement.hidden = row.midChoice.value!=='custom';
    }
    guideEnchants.parentElement.hidden = !guideEnchants.value;
    const item = frontItem(row);
    const familyHasVariants = variant && name!=='頭下' && Object.hasOwn(frontReference.families,family);
    const lookup = frontItemId(row) || (talisman || familyHasVariants ? '' : equipment.value.trim());
    info.hidden = !lookup;
    info.replaceChildren();
    if(lookup)info.append(equipmentCatalogLink(lookup));
    const usage = capeUsageText(frontItemId(row));
    if(usage)info.append(' ・ '+usage);
    if(lookup && item && !lifeBoot && !lifeCycle.accessories[frontItemId(row)] &&
      !item[5].length && !enchants.some(({select})=>!select.parentElement.hidden)){
      info.append(' ・ 專屬附魔待補');
    }
    const setCards=(setRules.byItem.get(frontItemId(row))||[]).flatMap(rule=>
      rule.pieces.flatMap(piece=>piece.ids.filter(id=>frontReference.cards[id])));
    const pairedCards = [...new Set([...(item?.[6]?.flatMap(([,ids])=>ids) || []),...setCards])];
    cardPairs.hidden = !pairedCards.length;
    cardPairs.replaceChildren();
    if(pairedCards.length)cardPairs.append('搭配卡片 ');
    for(const [index,id] of pairedCards.entries()){
      const [label,slot] = frontReference.cards[id];
      if(index)cardPairs.append(' ／ ');
      cardPairs.append(equipmentCatalogLink(label,label+'（'+slot+'）'));
    }
  }

  const nightShadowNames={'影子手套':'+10 影子雜念墮落手套','影子盾牌':'+10 影子腐朽墮落神盾'};
  function hasNightPair(){
    return Object.entries(nightShadowNames).every(([slot,label])=>
      backSlots.find(row=>row.name===slot).equipment.value.trim()===label);
  }

  function matchesNightShadow(profile){
    if(!$('nightShadowRolls').checked || backSlots.some(row=>$(row.id+'Grade').value ||
      row.enchants.some(field=>field.select.value)))return false;
    const ids=['24679',null,null,'24680',...profile.accessories];
    return backSlots.every((row,index)=>{
      const {id,refine}=selectedShadowEquipment(row);
      const level=index===0 || index===3 ? 6 : index>=4 ? profile.crystal : 0;
      return (!ids[index] || (id===ids[index] && refine===10)) &&
        (level ? row.crystalType.value==='元素物理' && Number(row.crystalLevel.value)===level : row.crystalType.value==='無');
    });
  }

  const shadowRolls={
    24679:[['STR',9],['全體型物理傷害',8,'%']],24680:[['MHP',15,'%']],
    24339:[['爆擊傷害',5,'%']],24340:[['CRI',10],['CRT',1]]
  };
  function shadowGearEffects(effects,groups){
    const worn = new Map();
    for(const row of backSlots){
      const {id,refine} = selectedShadowEquipment(row);
      if(Object.hasOwn(StarroGearReference.shadow,id))worn.set(id,{slot:row.name,refine});
    }
    function add(entry,source,rows,refine){
      for(const [name,n,unit='',requirements={}] of rows){
        const {step,min,refineSlots} = requirements;
        const level = refineSlots ? refine : Math.min(10,refine);
        const count = step ? Math.floor(level/step) : 1;
        const blocked = (!count || min && level<min) ? statusView.condition(requirements) : '';
        const effect = {name,value:n*(count||1),unit,source,blocked,dropGroup:'extra'};
        effect.statusRow = statusView.declared(entry,effect,requirements,blocked);
        effects.push(effect);
      }
    }
    for(const [id,{slot,refine}] of worn){
      const [name,,,rows] = frontReference.gear[id];
      const entry = statusView.group(groups,id,slot,name);
      add(entry,slot+' '+name,rows,refine);
      if($('nightShadowRolls').checked && shadowRolls[id]){
        add(entry,slot+' 實測詞條',shadowRolls[id],refine);
      }
      if(!rows.length)statusView.record(entry,'單件未提供數值','pending','僅核對四件套裝');
    }
    for(const rule of setRules.match(worn)){
      const entry = statusView.group(groups,'','套裝',rule.title);
      entry.members=rule.members;
      if(rule.missing.length)statusView.missingSet(entry,rule,'尚缺 '+rule.missing.join('、'));
      else add(entry,rule.source,rule.effects,rule.members.reduce((sum,id)=>sum+Math.min(10,worn.get(id).refine),0));
    }
  }

  function selectedFrontEffects(records,effects,{baseLevel,allocated,mode,projection,groups}){
    const targetRace = damageTarget().race;
    const weapon = {};
    const profiles = projection?.front || frontProfiles;
    const read = id=>projection?.values[id] ?? fieldValue($(id));
    const weaponRow = profiles.find(row=>row.name==='武器');
    const weaponStone = weaponRow.enchants.find(row=>row.hole===3).select.value;
    const pairedStone = Object.hasOwn(moralWeaponStones,weaponStone) ? frontReference.enchants[weaponStone][0] : '';
    const pairs = new Set(pairedStone ? [pairedStone] : graceStonePairs.filter((_,index)=>read('damageGraceStone'+index)));
    if(!projection){
      for(const index of graceStonePairs.keys())$('damageGraceStone'+index).disabled = Boolean(pairedStone);
      const graceWeaponPair = $('damageGraceWeaponPair');
      graceWeaponPair.textContent = pairedStone ? '已搭配武器附魔 '+pairedStone : '';
      graceWeaponPair.hidden = !pairedStone;
    }
    pairs.add(read('damageGraceNebula'));
    if(frontReference.families['善惡'].includes(frontItemId(weaponRow)))pairs.add('善惡武器系列');
    if(read('damageTruthActive')){
      effects.push({source:'真理解放（手動觸發）',name:'對首領類魔物的魔法攻擊增加',value:100,unit:'%'});
    }
    let heroicApplied=false;
    const selectedJro = new Set(jroEnchantFields.filter(({input})=>read(input.id)).map(({id})=>id));
    const equippedNames = new Set();
    for(const row of profiles){
      if(!row.equipment.value.trim())continue;
      for(const {select} of row.enchants){
        if(!select.disabled && jroHoleEnchants.has(select.value))selectedJro.add(jroHoleEnchants.get(select.value));
        if(!select.disabled && ['jro:abyssKing','311284'].includes(select.value)){
          pairs.add(frontReference.enchants[select.value][0]);
        }
      }
      const item = frontItem(row);
      equippedNames.add(jroItemKey(item?.[0] || row.equipment.value));
      for(const card of row.cards){
        const cardData = frontReference.cards[resolveFrontCard(row,card.value)];
        if(cardData && !card.disabled)equippedNames.add(jroItemKey(cardData[0]));
      }
    }
    for(const {id,name} of jroEnchantFields){
      if(!selectedJro.has(id))continue;
      const source = '(JRO)'+name;
      pairs.add(source);
      for(const [name,value,unit] of jroEnchantEffects[id])effects.push({source,name,value,unit});
    }
    for(const [id,name,text] of STARRO_JRO_MVP_ROWS){
      if(!selectedJro.has(id) || ['(JRO)肩上小黑貓','(JRO)闇答萊屍幻影卡片'].includes(name) ||
        !equippedNames.has(jroItemKey(name)))continue;
      const enchant = jroEnchantFields.find(field=>field.id===id);
      const source = enchant.name+'＋'+name;
      const {values,notes} = StarroDamageLoadout.jroComboEffects(text,baseLevel);
      effects.push(...values.map(effect=>({source,...effect})));
      if(notes.length)records.push(source+'・'+notes.join('；'));
    }
    const armor = profiles.find(row=>row.name==='鎧甲');
    for(const {select} of armor.enchants)pairs.add(select.value);
    for(const [label,{slot,items,cards}] of Object.entries({...frontReference.headgearPairs,...shoeEnchants.pairs})){
      const present = profiles.some(row=>{
        if(![slot].flat().some(name=>row.name===name || row.position===name) || !row.equipment.value.trim())return false;
        if(items)return items.includes(frontItemId(row));
        return row.cards.some(card=>!card.disabled && cards.includes(resolveFrontCard(row,card.value)));
      });
      if(present)pairs.add(label);
    }
    const allocatedTotal = names=>[names].flat().reduce((sum,name)=>sum+(allocated?.[name]||0),0);
    const spec = (index,key)=>frontSpec(index,key,projection?.values);
    const sssCount = profiles.filter(row=>row.equipment.value.trim() && spec(row.index,'Grade')==='SSS').length;
    const shoeTrigger = $('damageShoeAwakeningActive');
    const shoeGearActive = $('damageShoeGearActive');
    const shoes = profiles.find(row=>row.name==='鞋子');
    const equipped = slot=>frontItemId(profiles.find(row=>row.name===slot));
    const cape = equipped('披肩');
    const badge = equipped('飾品左');
    const stellar = equipped('飾品右');
    const boot = lifeCycle.boots[frontItemId(shoes)];
    const validBoot = boot?.jobs.includes(equipmentJob()) ? boot : null;
    const lifeSets = lifeCycle.bootSets(validBoot,{cape,badge,stellar});
    const badgeSet = lifeCycle.capeBadgeSet(cape,badge);
    // Only real slots of wearable equipment count towards a set, including comparisons.
    const wrongJobFor = (row,item)=>{
      const {job,jobs} = item?.[2] || {};
      return (row.name==='鞋子' && boot && !validBoot) || Boolean(job && selectedSkill.job!==job) ||
        Boolean(jobs && !jobs.includes(equipmentJob()));
    };
    const worn = new Map();
    let jroCount = 0;
    for(const row of profiles){
      const id = frontItemId(row);
      const item = frontItem(row);
      if(!id || !row.equipment.value.trim() || wrongJobFor(row,item))continue;
      worn.set(id,row);
      if(item && jroItemKey(item[0]).startsWith('(JRO)'))jroCount++;
      row.cards.forEach((card,index)=>{
        const cardId = resolveFrontCard(row,card.value);
        if(!card.disabled && index<item?.[1] && cardFits(row,cardId))worn.set(cardId,row);
      });
    }
    const matchedSets = setRules.match(worn);
    const calibrated=mode==='physical' && equipmentJob()==='夜行使' && allocated?.BLV===251 &&
      read('nightMeasured') && (!weaponRow.equipment.value.trim() || worn.has('830010'));
    if(calibrated){
      weapon.night=true;
      // Observed pair deltas. Use the measured 234% ranged total and
      // avoid counting the tooltip's ranged bonus a second time.
      if(hasNightPair()){
        weapon.nightPair=true;
        weapon.fullNight=Object.values(nightSlots).every(item=>worn.has(item.id));
        const source='夜行使背面 +10 手套與神盾（實測）';
        for(const [name,value,unit=''] of [['ATK',40],['全特殊屬性',2],['P.ATK',3],['CRT',4],
          ['無視所有種族物理抗性',12,'%'],['無視所有種族魔法抗性',12,'%'],
          ['全種族物理傷害',5,'%'],['對首領類魔物的物理攻擊增加',5,'%']]){
          effects.push({source,name,value,unit});
        }
      }
      weapon.hasOrcHero=worn.has('65512');
      const base={STR:4,AGI:6,VIT:7,INT:9,DEX:9,LUK:6,POW:11,STA:6,WIS:5,SPL:0,CON:11,CRT:5};
      for(const [name,amount] of Object.entries(base)){
        const copper=read('damageVip-copper') && basicHeadStats.includes(name);
        if(amount)effects.push({source:'夜行使空裝實測',name,value:amount-(copper?1:0),unit:''});
      }
      // P.ATK 50 includes floor(131/3) + floor(11/5).
      effects.push({source:'夜行使空裝實測差額',name:'P.ATK',value:50-Math.floor(131/3)-Math.floor(11/5),unit:''});
    }
    const starSoulLevel = read('damageLifeStarSoul');
    const transcendence = shoeFamily(shoes)==='超越';
    const geffen = frontReference.families['吉芬'].includes(frontItemId(profiles.find(row=>row.name==='披肩')));
    if(geffen)pairs.add(read('damageGeffenArmor'));
    if(!projection){
      shoes.lifeSettings.hidden = !validBoot;
      const starSoul = lifeCycle.starSoul[Number(starSoulLevel)-1];
      $('damageLifeStarSoulEffect').textContent = starSoul ? lifeCycle.starSoulText(starSoul) : '';
      const list = $('damageLifeBootSets');
      const setLabels = lifeSets.map(set=>(set.active?'已搭配｜':'搭配｜')+set.label+'　'+set.text);
      if(badgeSet && validBoot)setLabels.push('已搭配｜'+badgeSet.label+'　'+badgeSet.text);
      if(JSON.stringify(setLabels)!==list.dataset.labels){
        list.dataset.labels = JSON.stringify(setLabels);
        list.replaceChildren(...setLabels.map(label=>{
          const li = document.createElement('li');
          li.textContent = label;
          return li;
        }));
      }
      shoeTrigger.parentElement.hidden = !transcendence || !$('frontEnchant7-3').value;
      $('damageGeffenArmor').parentElement.hidden = !geffen;
      $('damageIsgardGracePairs').hidden = $('frontEnchant0-4').value!==isgardGrace;
    }
    for(const row of profiles){
      const {index,name,equipment,enchants,cards,guideEnchants,conditions} = row;
      const insertedCards = new Set(cards.filter(card=>!card.disabled).map(card=>resolveFrontCard(row,card.value)));
      const refine = spec(index,'Refine');
      const grade = spec(index,'Grade');
      const gradeRank = frontGrades.indexOf(grade);
      const item = frontItem(row);
      const label = item?.[0] || equipment.value.trim();
      const talisman = row.talismanSettings && Object.hasOwn(capeTalismans.items,label);
      const job = item?.[2]?.job;
      const jobs = item?.[2]?.jobs;
      const referenceSource = item?.[2]?.source || '公開裝備資料';
      const wrongJob = wrongJobFor(row,item);
      if(name==='鞋子' && !projection){
        shoeGearActive.parentElement.hidden = !item?.[3].some(([, , ,rule])=>rule?.trigger &&
          Number(refine)>=rule.min && (!rule.mode || rule.mode===mode) && (!rule.pair || pairs.has(rule.pair)) &&
          (!rule.grade || gradeRank>=frontGrades.indexOf(rule.grade)));
      }
      if(label || refine!=='' || grade){
        records.push(name+'・'+[label,refine===''?'':'+'+refine,grade].filter(Boolean).join(' ')+
          (wrongJob ? '（適用職業 '+(job || jobs?.join('／') || boot.job)+'）' : item ? '（'+referenceSource+'）' :
            talisman ? '（披肩護身符）' : '（裝備能力待確認）'));
      }
      const group = (id,title,slot=name)=>statusView.group(groups,id,slot,title);
      const gearGroup = label ? group(frontItemId(row),label) : null;
      if(wrongJob){
        const reason = '適用職業 '+(job || jobs?.join('／') || boot.job);
        statusView.record(gearGroup,'裝備限制','blocked',reason);
        for(const card of cards){
          const id=resolveFrontCard(row,card.value);
          if(frontReference.cards[id])statusView.record(group(id,frontReference.cards[id][0],name+'卡片'),'裝備限制','blocked',reason);
        }
        continue;
      }
      const add = (source,rows,notes,entry=gearGroup) => {
        for(const [name,value,unit,requirements={}] of rows){
          const {step,refineSlot,refineSlots,min,baseMin,baseStep,statStep,statMin,grade:requiredGrade,
            skills,pair,pairCard,job:requiredJob,jobs:requiredJobs,mode:effectMode,trigger,excludePlayer,weaponLevel,armorLevel,swordOnly,twoHanded} = requirements;
          const effectiveRefine = refineSlots ? refineSlots.reduce((points,slot)=>points+Number(spec(frontSlots.indexOf(slot),'Refine')),0)
            : refineSlot ? spec(frontSlots.indexOf(refineSlot),'Refine') : refine;
          const validBase = Number.isFinite(baseLevel);
          const times = statStep && allocated ? Math.floor(allocatedTotal(statStep[0])/statStep[1])
            : baseStep && validBase ? Math.floor(baseLevel/baseStep)
            : step ? Math.floor(Number(effectiveRefine)/step) : 1;
          const {gradeSlot,gradeSlots,elements} = requirements;
          const actualGrade = gradeSlots ? Math.min(...gradeSlots.map(slot=>frontGrades.indexOf(spec(frontSlots.indexOf(slot),'Grade'))))
            : gradeSlot ? frontGrades.indexOf(spec(frontSlots.indexOf(gradeSlot),'Grade')) : gradeRank;
          const unmet = requiredGrade && actualGrade<frontGrades.indexOf(requiredGrade) ? '需'+(gradeSlots ? gradeSlots.join('、')+'皆為' : gradeSlot||'')+'評級 '+requiredGrade+' 以上'
            : effectMode && effectMode!==mode ? (effectMode==='magic'?'適用法系':'適用物理')
            : min && Number(effectiveRefine)<min ? '需'+(refineSlot||'')+'精煉 +'+min+' 以上'
            : baseMin && baseLevel<baseMin ? '需 Base Lv. '+baseMin+' 以上'
            : statMin && allocated && allocatedTotal(statMin[0])<statMin[1] ? '需純粹 '+statNames(statMin[0])+' '+statMin[1]+' 以上'
            : !times ? statusView.condition(requirements) || '尚未達到加成門檻' : '';
          const ruleName = skills && unit==='%' ? '特定技能增傷' : undefined;
          if(unmet){
            statusView.declared(entry,{name,value,unit,ruleName},requirements,unmet);
            continue;
          }
          const pure = statStep || statMin;
          const configuredPair = pair && conditions.find(condition=>condition.pair===pair);
          const blocked = requiredJob && requiredJob!==equipmentJob() ? '適用職業 '+requiredJob
            : requiredJobs && !requiredJobs.includes(equipmentJob()) ? '適用職業 '+requiredJobs.join('／')
            : configuredPair && !read(configuredPair.toggle.id) && !pairs.has(pair) ? '需勾選'+configuredPair.label
            : pair && !configuredPair && !pairs.has(pair) ? '需搭配 '+(frontReference.enchants[pair]?.[0] || pair)
            : pairCard && !insertedCards.has(pairCard) ? '需搭配 '+frontReference.cards[pairCard][0]
            : pure && !allocated ? '需套用角色配點以確認純粹 '+statNames(pure[0])
            : (baseMin || baseStep) && !validBase ? '需有效的 Base Lv.'
            : trigger && !read('damageShoeGearActive') ? '需勾選'+trigger
            : excludePlayer && targetRace==='player' ? '玩家除外'
            : weaponLevel && Number(item?.[2]?.['武器等級'])!==weaponLevel ? '需 '+weaponLevel+' 級武器'
            : twoHanded && !weaponReference.isTwoHanded(frontItemId(row)) ? '需雙手武器'
            : armorLevel && Number(item?.[2]?.['防具等級'])!==armorLevel ? '需 '+armorLevel+' 級防具'
            : swordOnly && !isSword(frontItemId(row)) ? '需單手劍或雙手劍'
            : skills && !skills.includes(selectedSkill.skill) ? '適用技能 '+skills.join('／') : '';
          const effect = {
            source:requiredGrade ? source+' '+requiredGrade+' 級' : source,
            name,value:Number.isFinite(value) ? value*times : null,unit,blocked,ruleName,elements,temporary:Boolean(trigger),dropGroup:row.name==='盾牌'?'extra':'base'
          };
          if(entry)effect.statusRow = statusView.declared(entry,effect,requirements,blocked);
          effects.push(effect);
        }
        for(const note of notes)statusView.record(entry,note,'pending','目前僅有說明');
        if(notes.length)records.push(source+'・'+notes.join('；')+'（條件／效果待核對）');
      };
      if(item){
        const source = name+' '+label;
        add(source,item[3],item[4]);
        const id=frontItemId(row);
        if(calibrated && Number(refine)===20 && worn.has(id)){
          const bonus=id==='450386' && grade==='S'?10:['830010','470183'].includes(id) && grade==='SS'?20:0;
          if(bonus){
            add(source+'（單件實測差額）',[['全特殊屬性',bonus,'']],[]);
            if(id==='830010'){
              add(source+'（單件實測差額）',[['P.ATK',80,'']],[]);
              weapon.nightRefine=320;
            }
          }
        }
        if(name==='武器'){
          const hasAttachments = Boolean(guideEnchants.value.trim()) ||
            cards.some(card=>!card.disabled && card.value) ||
            enchants.some(({select})=>!select.disabled && select.value);
          Object.assign(weapon,item[2],{id:frontItemId(row),refine,grade,hasAttachments});
        }
      }
      if(gearGroup && !item)statusView.record(gearGroup,'尚未辨識裝備型號或能力','pending');
      if(name==='鞋子' && validBoot){
        add('鞋子 星魂 Lv.'+starSoulLevel,lifeCycle.starSoulEffects(starSoulLevel),[]);
      }
      for(const {hole,select} of enchants){
        if(select.disabled)continue;
        if(talisman){
          const enchant = capeTalismans.enchants[select.value];
          if(!enchant)continue;
          const [label,rows] = enchant;
          const source = name+'第 '+hole+' 洞 '+label;
          records.push(source+(rows.length ? '（繁星道具說明）' : '（效果待確認）'));
          add(source,rows,[]);
          continue;
        }
        if(name==='鞋子' && shoeFamily(row)){
          const enchant = shoeEnchants.enchants[select.value];
          if(!enchant)continue;
          const source = '鞋子第 '+hole+' 洞 '+enchant.label;
          if(enchant.general){
            if(grade==='SS' || grade==='SSS')add(source,[[enchant.general,grade==='SSS'?2:1,'%',{step:2}]],[]);
            if(transcendence){
              add(source,enchant.paired,[]);
              if(select.value==='69438')records.push(source+'・ASPD 上限最高支援至 197');
            }
          }else{
            const [label,perItem,unit] = enchant.perItem;
            if(sssCount)add(source,[[label,perItem*sssCount,unit]],[]);
            if(transcendence){
              records.push(source+'・'+(enchant.whenHit?'受物理／魔法攻擊時':'物理／魔法攻擊時')+'有 3% 機率觸發，持續 5 秒');
              if(select.value==='69440')records.push(source+'・ASPD 上限最高支援至 197');
              if(read('damageShoeAwakeningActive'))add(source+'（已觸發）',enchant.trigger,[]);
            }
          }
          if(!transcendence)records.push(source+'・搭配時光超越者之靴-LT 可啟用專屬能力');
          continue;
        }
        if(select.value.startsWith('server:')){
          const label = select.value.slice(7);
          const energy = name==='武器' && hole===4 && item && STARRO_WEAPON_ENERGIES.labels[equipment.value]?.includes(label);
          const detail = energy && STARRO_WEAPON_ENERGIES.documented[label];
          const balanceGrade = detail?.balanceGrade;
          const eligible = !balanceGrade || gradeRank>=frontGrades.indexOf(balanceGrade);
          if(energy && eligible)weapon.skillEnergy = label;
          if(energy && !eligible && STARRO_WEAPON_ENERGIES.matches(label,selectedSkill.skill)){
            weapon.balanceRequirement=label+'需武器 '+balanceGrade+' 級以上。繁星技能平衡 +0%。';
          }
          const status = !energy ? '繁星效果待確認' : !applyGear.checked ? '暫停套用'
            : !STARRO_WEAPON_ENERGIES.matches(label,selectedSkill.skill) ? '目前技能不符'
            : eligible ? '已啟用對應技能平衡' : '武器 '+balanceGrade+' 級起啟用技能平衡';
          const source = name+'第 '+hole+' 洞 '+label;
          records.push(source+'（'+status+'）'+(detail ? '・道具 '+detail.id : ''));
          const energyGroup = group(detail?.id,label,name+'第 '+hole+' 洞');
          const active = energy && applyGear.checked && eligible && STARRO_WEAPON_ENERGIES.matches(label,selectedSkill.skill);
          statusView.record(energyGroup,'繁星技能平衡',!energy?'pending':active?'applied':'blocked',status);
          if(detail?.keepAimAt){
            const condition = !applyGear.checked ? '暫停套用' : Number(refine)<detail.keepAimAt ? '需武器精煉 +'+detail.keepAimAt+' 以上' : '';
            const text = '攻擊時專注瞄準次數不會重置';
            const reason = condition || '已達門檻，單次測傷不模擬瞄準次數消耗';
            records.push(source+'・'+text+'（'+reason+'）');
            statusView.record(energyGroup,text,condition?'blocked':'pending',reason);
          }
          if(detail)add(source,detail.effects,[],energyGroup);
          else if(energy)statusView.record(energyGroup,'其他專屬附魔效果','pending','僅已核對技能平衡');
          continue;
        }
        const enchant = frontReference.enchants[select.value];
        if(!enchant)continue;
        const soulEnchant = soulEnchants.includes(select.value);
        const source = (soulEnchant ? name+'專屬附魔 ' : name+'第 '+hole+' 洞 ')+enchant[0];
        const fromStarRo = soulEnchant || jroHeadEnchantHoles[frontItemId(row)]?.[hole]?.includes(select.value) ||
          Object.hasOwn(moralWeaponStones,select.value) || isgardEnchants[hole]?.includes(select.value) ||
          weaponEnergyEnchants.includes(select.value) || olympusEnchants[hole]?.includes(select.value) || armorLevelFiveEnchants[hole]?.includes(select.value) ||
          dragonSpecialEnchants[hole]?.includes(select.value) || lifeCapeEnchants[hole]?.includes(select.value) ||
          geffenCapeEnchants[hole]?.includes(select.value) ||
          Object.values(lifeCapeSeasonEnchants).includes(select.value);
        records.push(source+(fromStarRo ? '（繁星道具說明）' : '（公開附魔資料）'));
        const entry=group(select.value,enchant[0],name+'第 '+hole+' 洞');
        // Isolated StarRO lower-headgear test, not a general DEF rule.
        if(name==='頭下' && frontItemId(row)==='420270' && select.value==='jro:ignoreDef50' &&
          worn.has('830010') && ['圓桌舞蹈','夜裡的警惕'].includes(selectedSkill.skill)){
          statusView.record(entry,'無視物防 50%','blocked','懺悔覺醒機關槍搭配此技能實測傷害不變');
          continue;
        }
        add(source,enchant[1],enchant[2],entry);
        if(!heroicApplied && select.value==='jro:heroic' && frontItemId(row)==='490367' && read('damageHeroicActive')){
          heroicApplied=true;
          weapon.heroic=true;
          add(source+'（已觸發）',[['對首領類魔物的物理攻擊增加',100,'%']],[],entry);
          records.push('豪傑 #29509・完全迴避 +100，持續 10 秒，不疊加');
        }
      }
      const pendingEnchants = [];
      for(const enchant of new Set(guideEnchants.value.split('、').map(label=>label.trim()).filter(Boolean))){
        if(equipment.value && enchant==='無視 MDEF 50%'){
          add(name+'攻略附魔',[['無視 MDEF',50,'%']],[]);
        }else pendingEnchants.push(enchant);
      }
      if(pendingEnchants.length)records.push(name+'附魔 '+pendingEnchants.join('、')+'（洞位或效果待確認）');
      for(const card of cards){
        const guide = guideCards.get(card.value);
        const resolved = resolveFrontCard(row,card.value);
        const chosen = frontReference.cards[resolved];
        if(guide && !chosen)records.push(name+'卡片 '+guide.name+'（卡片效果或適用部位待確認）');
        const slot = name+'卡片'+(cards.length>1?' '+(cards.indexOf(card)+1):'');
        if(!chosen || !cardFits(row,resolved)){
          if(guide)statusView.record(group(guide.id,guide.name,slot),'卡片效果或適用部位','pending');
          continue;
        }
        const cardGroup = group(resolved,chosen[0],slot);
        const source = name+'卡片 '+chosen[0];
        const needsEquipment = documentedCards.has(resolved) && (!item || !item[1]);
        records.push(source+(card.disabled ? '（卡槽不足）' : needsEquipment ? '（需先選擇有卡槽的裝備）'
          : pendingCard(resolved) ? '（效果待確認）' : ''));
        if(card.disabled || needsEquipment){
          statusView.record(cardGroup,'插卡限制','blocked',card.disabled?'卡槽不足':'需先選擇有卡槽的裝備');
          continue;
        }
        add(source,chosen[2],chosen[3],cardGroup);
        if(chosen[4]?.length)records.push(source+'・'+chosen[4].join('；'));
      }
      for(const rule of matchedSets){
        if(rule.owner!==row)continue;
        const entry = group('',rule.title,'套裝');
        if(entry)entry.members = rule.members;
        if(rule.missing.length){
          statusView.missingSet(entry,rule,'尚缺 '+rule.missing.join('、'));
        }else{
          add(rule.source,rule.effects,rule.notes,entry);
        }
      }
    }
    return {...weapon,jroCount};
  }

  function renderNumberMenu(select,config,previous='',pageIndex){
    const {min,max,step=1,label=String,pageSize=250,includeEmpty=false} = config;
    const precision = Math.max(...[min,max,step].map(n => String(n).split('.')[1]?.length || 0));
    const at = index => String(Number((min+index*step).toFixed(precision)));
    const last = Math.floor((max-min)/step+1e-9);
    const saved = previous!=='' && Number.isFinite(Number(previous)) && Number(previous)>=min && Number(previous)<=max
      ? String(Number(previous)) : '';
    const currentPage = pageIndex ?? (saved===''?0:Math.floor((Number(saved)-min)/step/pageSize));
    const start = currentPage*pageSize;
    const end = Math.min(last,start+pageSize-1);
    const options = includeEmpty || saved==='' ? [new Option('未選擇','')] : [];
    const amount = index => label(at(index));
    if(start>0)options.push(new Option('上一段 '+amount(start-pageSize)+'～'+amount(start-1),'@previous'));
    for(let index=start;index<=end;index++)options.push(new Option(amount(index),at(index)));
    if(at(last)!==String(max) && end===last)options.push(new Option(label(String(max)),String(max)));
    if(end<last)options.push(new Option('下一段 '+amount(end+1)+'～'+amount(Math.min(last,end+pageSize)),'@next'));
    if(saved!=='' && !options.some(option=>option.value===saved))options.unshift(new Option(label(saved),saved));
    select.replaceChildren(...options);
    select.value = saved;
    numberMenus.set(select,{config,pageIndex:currentPage,value:saved});
  }

  const costumeDrop='卡片的基礎掉落率';
  const duckCostumes=[
    [['遠距離攻擊增加',15],['對首領類魔物的物理攻擊增加',7],['對種族魔物的物理攻擊增加',9],null,[costumeDrop,5]],
    [['遠距離攻擊增加',12],['無視所有種族物理抗性',30],['掉落率',10],null,[costumeDrop,14]],
    [['INT',1],['無視所有種族物理抗性',19],null,null,[costumeDrop,7]],
    [['DEF',1],['無視所有種族物理抗性',29],null,null,[costumeDrop,10]]
  ];
  const festivalEffects=[
    ['全特殊屬性',10],['P.ATK',10],['S.MATK',10],['技能後延遲',-10,'%'],
    ['MHP',10,'%'],['MSP',10,'%'],['近/遠距離物理傷害',10,'%'],['MATK',10,'%']
  ];
  function duckAffixes(){
    const fields={};
    duckCostumes.forEach((rows,index)=>rows.forEach((pair,line)=>{
      const id='damageCostume'+index+'Affix'+(line+1);
      fields[id]=pair?.[0]||'';
      fields[id+'Value']=pair?String(pair[1]):'';
    }));
    return fields;
  }
  function addCostumeFields(parent,slotName,slotIndex){
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = slotName;
    details.append(summary);
    for(let number=1;number<=5;number++){
      addAffixField(details,'damageCostume'+slotIndex+'Affix'+number,slotName,number,'costume');
    }
    if(slotIndex===0){
      const festival=persistable(document.createElement('input'),'festivalStone');
      festival.type='checkbox';
      labeledControl(details,'RO 慶典頂級石（頭上）#314796',festival);
      const info=document.createElement('p');
      info.className='tiny';
      info.textContent='全特性、P.ATK、S.MATK 各 +10，技能後延遲 −10%，MHP、MSP、近遠物傷、MATK 各 +10%。';
      details.append(info);
    }
    const stone = selectField(details,'damageCostume'+slotIndex+'UrStone','UR 石頭',urStoneOptions);
    addStoneInfo(stone);
    stone.setAttribute('aria-label',slotName+' UR 石頭');
    parent.append(details);
  }

  function addAffixField(parent,id,slotName,number,source,fixed = false){
    const row = document.createElement('div');
    row.className = 'damage-affix';
    const select = selectField(row,id,'第 '+number+' 詞',[['未選擇','']]);
    select.dataset.affixChoice = '';
    select.setAttribute('aria-label',slotName+'第 '+number+' 詞');
    select.parentElement.hidden = fixed;
    const amount = persistable(document.createElement('select'),id+'Value');
    amount.setAttribute('aria-label',slotName+'第 '+number+' 詞數值');
    const description = document.createElement('p');
    description.id = id+'Effect';
    description.className = 'tiny';
    row.append(description);
    amount.setAttribute('aria-describedby',description.id);
    labeledControl(row,fixed?'第 '+number+' 詞 全技能最終傷害（乘算）':'數值',amount);
    const status = document.createElement('p');
    status.className = 'tiny';
    status.setAttribute('role','status');
    row.append(status);
    parent.append(row);
    affixFields.push({number,select,amount,description,status,source,slotName,fixed});
  }

  function updateAffixAmount(field, previous = ''){
    const {select,amount,description} = field;
    const item = field.options.get(select.value);
    const hasValue = Boolean(item && Number.isFinite(item.min) && Number.isFinite(item.max) && item.min <= item.max);
    amount.parentElement.hidden = !hasValue;
    amount.required = hasValue && !field.fixed;
    if(hasValue){
      const unit = item.unit.startsWith('%') ? '%' : item.unit;
      const suffix = item.unit.startsWith('%') ? item.unit.slice(1) : '';
      renderNumberMenu(amount,{min:item.min,max:item.max,step:item.step,includeEmpty:field.fixed,label:n=>n+unit},
        previous || (field.fixed ? '' : String(item.min)));
      description.textContent = (item.effect ? item.effect+' ' : '')+item.min+'～'+item.max+unit+suffix;
    }else{
      numberMenus.delete(amount);
      amount.replaceChildren(new Option('',select.value && !item ? previous : ''));
      description.textContent = item?.effect || (select.value && !item ? '此詞條未列於目前詞池，請核對後重新選擇。' : '');
    }
    description.hidden = !description.textContent;
    validateAffixAmount(field);
  }

  function validateAffixAmount({amount,status,fixed}){
    const invalid = (amount.required || fixed) && !amount.validity.valid;
    amount.setAttribute('aria-invalid',String(invalid));
    status.textContent = invalid ? '請選擇範圍內的有效數值。' : '';
    status.hidden = !invalid;
  }

  function refreshAffixOptions(saved, auctionOnly = false, armorOnly = false){
    const armorFamily = $('frontSlot3').value;
    const dragon = armorFamily==='龍甲';
    if(!auctionOnly){
      $('armorAffixInfo').textContent = dragon
        ? '深淵龍影之力（68651）第 1 詞固定，第 2 詞 50%，第 3 詞 25%。'
        : '凱薩星辰之力（67485）前兩詞固定，第 3 詞 60%。';
      const link=document.createElement('a');
      link.href='identify.html#'+(dragon?'dragonArmorCard':'kaiserArmorCard');
      link.textContent='前往洗詞鑑定';
      $('armorAffixInfo').append(' ',link);
      $('armorAffixInfo').closest('details').hidden = !dragon && armorFamily!=='凱薩';
    }
    const config = window.StarroConfig?.get('features.auctionNeedle',{});
    for(const field of affixFields){
      const {number,select,amount,source,fixed} = field;
      if(armorOnly && source!=='frontArmor')continue;
      if(auctionOnly && (source !== 'costume' || number > 3))continue;
      const previous = saved?.[amount.id] ?? amount.value;
      const rows = source === 'pet' ? STARRO_PET_AFFIXES.pools[number-1].rows
        : STARRO_HUAJIN_AFFIXES[source]?.rows[number-1] ??
          STARRO_EQUIPMENT_AFFIXES[source==='frontArmor' && dragon?'dragonArmor':source]?.[number-1] ??
          (number === 4 ? fourthAffixes : number === 5 ? [...urBooks] : STARRO_AUCTION_NEEDLE.pool(number,config));
      if(source==='costume' && number===5){
        const n=duckCostumes[costumeSlots.indexOf(field.slotName)][4][1];
        rows.push([costumeDrop,n,n,'%']);
      }
      const previousName = fixed ? rows[0][0] : saved?.[select.id] ?? select.value;
      const selected = source==='costume' && number===3 ? STARRO_AUCTION_NEEDLE.normalizeName(previousName) : previousName;
      const basic = source==='frontWeapon' && STARRO_EQUIPMENT_AFFIXES.basicWeapon[number-1];
      const groups = basic ? [
        {rows,prefix:'',label:'進階武器鑑定晶片'},
        {rows:basic,prefix:'67310:',label:'武器鑑定晶片'}
      ] : [{rows,prefix:''}];
      const options = new Map();
      const menu = [new Option('未選擇','')];
      for(const {rows,prefix,label} of groups){
        const choices = [];
        for(const row of rows){
          if(!Array.isArray(row) || typeof row[0] !== 'string' || !row[0])continue;
          const [name,lower,max,rawUnit,rawEffect] = row;
          // Known rolls on worn costumes do not change the needle simulator.
          const min=source==='costume' && number===1 && name==='DEF' ? Math.min(lower,1)
            : source==='costume' && number===2 && name==='無視所有種族物理抗性' ? Math.min(lower,19) : lower;
          const key = prefix+name+(source==='frontArmor' && rawUnit==='%' && ['ATK','MATK'].includes(name) ? '%' : '');
          if(options.has(key))continue;
          const unit = typeof rawUnit === 'string' ? rawUnit : '';
          const effect = typeof rawEffect === 'string' ? rawEffect : '';
          const inTenths = unit === '0.1秒';
          options.set(key,{
            name,min:inTenths ? min/10 : min,max:inTenths ? max/10 : max,
            unit:inTenths ? '秒' : unit,step:inTenths || unit==='秒' ? 0.1 : 1,
            effect:effect || (min === null ? name : '')
          });
          const text = unit==='%' && ['ATK','MATK'].includes(name) ? name+' %' : name;
          choices.push(new Option(text,key));
        }
        if(label){
          const group = document.createElement('optgroup');
          group.label = label;
          group.append(...choices);
          menu.push(group);
        }else menu.push(...choices);
      }
      field.options = options;
      select.replaceChildren(...menu);
      if(typeof selected === 'string' && selected && !options.has(selected)){
        const unavailable = new Option(selected+'（待核對）',selected);
        unavailable.disabled = true;
        select.add(unavailable);
      }
      select.value = typeof selected === 'string' ? selected : '';
      updateAffixAmount(field,typeof previous === 'string' ? previous : '');
    }
  }

  function addEquipmentCard(container,slotName,label,className){
    const card = document.createElement('div');
    card.className = 'damage-slot-card '+className;
    card.dataset.slot = slotName;
    card.setAttribute('role','group');
    card.setAttribute('aria-label',label+'裝備欄');
    $(container).append(card);
    return card;
  }

  [...frontSlots,'護身符'].forEach((text,index) => {
    const parent = addEquipmentCard('damageFrontSlots',text,text,'damage-front-slot');
    const id = text==='護身符' ? 'frontTalisman' : 'frontSlot'+index;
    const equipment = frontEquipmentChoices[text];
    if(text==='頭下'){
      const input = persistable(document.createElement('input'),id);
      input.type = 'hidden';
      parent.append(input);
    }else if(equipment){
      const options = equipment.map(name=>[text==='鞋子' && namedBoots.has(name) ? shoeEnchants.boots[shoeEnchants.defaultIds[name]][0] : name,name]);
      const select = selectField(parent,id,text==='鎧甲'?'衣服（鎧甲）':text,[['未選擇',''],...options]);
      select.setAttribute('aria-label','一般裝備 '+text);
      select.dataset.frontEquipment = '';
    }else slot(parent,id,text,'一般裝備');
    addFrontProfile(parent,index,text,$(id));
    const affixes = frontAffixes[text];
    if(affixes){
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = text+'詞條';
      details.append(summary);
      const references = document.createElement('p');
      references.className = 'tiny';
      for(const [target,label] of affixes.links){
        if(references.childElementCount)references.append('／');
        const link = document.createElement('a');
        link.href = 'identify.html#'+target;
        link.textContent = label;
        references.append(link);
      }
      if(text==='鎧甲')references.id='armorAffixInfo';
      if(!affixes.links.length)references.textContent='目前僅列實測提供的詞條數值。';
      details.append(references);
      STARRO_EQUIPMENT_AFFIXES[affixes.source].forEach((_,line) => {
        const number = line+1;
        addAffixField(details,id+'Affix'+number,text,number,affixes.source,affixes.source==='frontWeapon' && number===5);
      });
      parent.append(details);
    }
    if(text==='護身符')return;
    const fields = document.createElement('div');
    fields.className = 'damage-slot-card damage-front-spec';
    fields.dataset.slot = text;
    fields.hidden = closedFrontSpecs.has(text);
    const minimumRefine = ['武器','披肩'].includes(text) ? 0 : frontRefineMinimum;
    selectField(fields,'damageRefine'+index,text+'精煉',[
      ['未設定',''],...Array.from({length:frontRefineMaximum-minimumRefine+1},(_,offset) => {
        const level = minimumRefine+offset;
        return ['+'+level,String(level)];
      })
    ]).dataset.frontSpec = 'refine';
    selectField(fields,'damageGrade'+index,text+'評級',[
      ['未設定',''], ...frontGradeOptions.map(grade => [grade,grade])
    ]).dataset.frontSpec = 'grade';
    $('damageFrontSpecs').append(fields);
  });
  for(const [i,part] of StarroEquipmentPicker.charmNames.entries()){
    if(part==='披肩')continue;
    const name=part+'護身符';
    const card=addEquipmentCard('damageCharmFields',name,name,'damage-charm');
    slot(card,'damageCharm'+i,name,i<6?'一般裝備':'特殊裝備');
    const hint=document.createElement('p');
    hint.className='tiny';
    hint.textContent='此格可記錄名稱，效果待核對，未計入傷害。';
    card.append(hint);
  }
  costumeSlots.forEach((text,index) => {
    const costume = addEquipmentCard('damageBackSlots',text.slice('競標'.length),text,'damage-costume');
    addCostumeFields(costume,text,index);
  });
  backSlots.forEach(row => {
    const {name,source,id} = row;
    const parent = addEquipmentCard('damageBackSlots',name.slice('影子'.length),name,'damage-shadow-slot');
    slot(parent,id,name,'特殊裝備');
    selectField(parent,id+'Grade',name+'評級',shadowGradeOptions).value = '';
    addShadowEquipmentFields(row,parent);
    if(!source)return;
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = name+'詞條';
    details.append(summary);
    STARRO_HUAJIN_AFFIXES[source].rows.forEach((_,line) => {
      const number = line+1;
      addAffixField(details,id+'Affix'+number,name,number,source);
    });
    parent.append(details);
  });
  selectField($('damagePetSelectField'),'damagePetSelection','寵物',[
    ['未選擇',''],...StarroDamageLoadout.pets.map(({id,name}) => [name,id]),['自訂寵物','custom']
  ]);
  selectField($('damagePetLevelField'),'damagePetLevel','寵物等級',
    Array.from({length:11},(_,level) => ['+'+level,String(level)])).value = '10';
  selectField($('damagePetEquipmentFields'),'damagePetEquipment','寵物裝備',[
    ['未裝備',''],...StarroDamageLoadout.petGearOptions
  ]);
  const petStone = selectField($('damagePetEquipmentFields'),'damagePetUrStone','UR 石頭',urStoneOptions);
  addStoneInfo(petStone);
  petStone.setAttribute('aria-label','寵物裝備 UR 石頭');
  STARRO_PET_AFFIXES.pools.forEach((_,index) => {
    const number = index+1;
    addAffixField($('damagePetAffixes'),'damagePetAffix'+number,'寵物裝備',number,'pet');
  });
  for(const [group,keys] of [['Level',['level']],['Basic',charPoints.basic],['Traits',charPoints.traits]]){
    for(const key of keys){
      const label = key==='level'?'Base Lv.':key;
      const {min,max} = charPoints.bounds(key);
      const input = document.createElement('input');
      input.id = 'damagePlan-'+key;
      input.type = 'number';
      input.inputMode = 'numeric';
      input.min = min;
      input.max = max;
      input.step = 1;
      input.required = key==='level';
      input.setAttribute('aria-label','配點 '+label);
      const field = labeledControl($('damagePlan'+group),label,input);
      if(key!=='level'){
        const effective = document.createElement('small');
        effective.id = 'damagePlanEffective-'+key;
        effective.className = 'tiny damage-effective-stat';
        effective.hidden = true;
        input.setAttribute('aria-describedby',effective.id);
        field.append(effective);
      }
      statPlanInputs.set(key,input);
      input.addEventListener('input',()=>{
        charPoints.save({[key]:input.value});
        updateCharacterPlan();
        if(key==='level')previewRecommendation();
        renderDamage();
      });
    }
  }
  for(const [key,text,mode] of panelFields){
    const input = persistable(document.createElement('input'),'panel-'+key);
    input.type = 'number';
    input.step = 'any';
    input.inputMode = 'decimal';
    input.value = '0';
    const label = labeledControl($('damagePanelValues'),text,input);
    if(mode && !['patk','smatk'].includes(key))label.dataset.damageMode = mode;
  }
  for(const [key,text,initial,mode] of detailedFields){
    const input = persistable(document.createElement('input'),'detail-'+key);
    input.type = 'number';
    input.step = 'any';
    input.inputMode = 'decimal';
    input.value = initial;
    const label = labeledControl($('damageDetailedInputs'),text,input);
    if(mode)label.dataset.damageMode = mode;
    if(['BLV','STR','DEX','LUK','POW'].includes(key))label.dataset.statPlanField = '';
  }
  const crystalSettings = $('damageCrystalSettings');
  for(const [key,label,mode] of pointIncreaseTerms){
    const input = persistable(document.createElement('input'),'detail-'+key+'Increase');
    input.type = 'number';
    input.step = 'any';
    input.value = '0';
    const field = labeledControl(crystalSettings,label+' 結晶換算加成（%）',input);
    if(mode)field.dataset.damageMode = mode;
  }
  for(const {id,equipment,values} of crystalScalingGear){
    selectField(crystalSettings,id,equipment+'結晶換算來源',[
      ['未指定',''],...values.map(([variant])=>[variant,variant])
    ]);
  }
  selectField(crystalSettings,'damageStarSealProc','星座之印觸發',[
    ['未觸發',''],...starSealBonuses.map(([id,source,weapon])=>[source+'（'+weapon+'）',id])
  ]);

  const runeRows = [];
  STARRO_RUNE_MONUMENTS.forEach(({series,sets},seriesIndex) => {
    const group = document.createElement('details');
    const heading = document.createElement('summary');
    heading.textContent = series === '極限塔' ? series : series+'寶石';
    group.append(heading);
    sets.forEach((set,index) => {
      const {name,base,refine,permanent} = set;
      const id = 'damageRune'+seriesIndex+'-'+index;
      const row = document.createElement('div');
      row.className = 'damage-rune';
      const selected = persistable(document.createElement('input'),id);
      selected.type = 'checkbox';
      const label = labeledControl(row,name,selected);
      label.prepend(selected);
      const level = selectField(row,id+'Level',name+'強化',Array.from({length:15},(_,i) => ['+'+(i+1),String(i+1)]));
      const effect = document.createElement('p');
      effect.className = 'tiny';
      effect.textContent = [base,refine,permanent].filter(text => text && text !== 'N/A').join('\n');
      row.append(effect);
      group.append(row);
      runeRows.push({selected,level:level.parentElement,levelSelect:level,effect,set,series});
    });
    $('damageRuneOptions').append(group);
  });

  const elementBonusInputs = {physical:{},magic:{}};
  for(const [element,label] of Object.entries(attackElements)){
    for(const id of ['damageAttackElement','damageConvertedElement','damageTrainingElement']){
      $(id).add(new Option(label+'屬性',element));
    }
    for(const mode of ['physical','magic']){
      const input = persistable(document.createElement('input'),'damageElementBonus-'+mode+'-'+element);
      Object.assign(input,{type:'number',step:'any',inputMode:'decimal'});
      const labelText = label+'屬性'+(mode==='magic'?'魔法':'物理')+'增傷（%）';
      labeledControl($('damageElementBonuses'),labelText,input).dataset.damageMode = mode;
      elementBonusInputs[mode][element] = input;
    }
  }
  const supportSkills = [
    ['blessing','天使之賜福',10],['increaseAgi','加速術',10],['sacrament','聖典',5],
    ['suffragium','犧牲祈福',3],['focus','心神凝聚',10],['bragi','布萊奇之詩',10],
    ['sunset','刺客的黃昏',10],['assumptio','聖母之祈福',5],['fidus','全心奉獻',5],
    ['benedictum','祝福讚歌',5],['windWalk','風之步',10],['impositio','神威祈福',5],
    ['magnificat','聖母之頌歌',5],['angelus','天使之障壁',10]
  ];
  const vipControls = StarroDamageLoadout.vipTiers.map(({key,name})=>{
    const toggle = persistable(document.createElement('input'),'damageVip-'+key);
    toggle.type = 'checkbox';
    const label = document.createElement('label');
    label.append(toggle,document.createTextNode(name));
    $('damageVipOptions').append(label);
    return {key,toggle};
  });
  const pointBuffs = STARRO_POINT_BUFFS;
  const pointBuffGroups = Object.entries({'':'一般技能',...pointBuffs.tierNames});
  const pointBuffControls = pointBuffGroups.flatMap(([tier,group])=>{
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = group;
    details.append(summary);
    $('damagePointBuffOptions').append(details);
    return pointBuffs.entries.filter(entry=>entry.tier===tier).map(entry=>{
      const row = document.createElement('div');
      row.className = 'damage-point-buff';
      const toggle = persistable(document.createElement('input'),'damagePointBuff-'+entry.id);
      toggle.setAttribute('aria-label',entry.name);
      toggle.type = 'checkbox';
      const label = document.createElement('label');
      const icon=document.createElement('span');
      icon.className='point-buff-icon';
      icon.setAttribute('aria-hidden','true');
      if(entry.skillId){
        const img=new Image(28,28);
        img.alt='';
        img.loading='lazy';
        img.referrerPolicy='no-referrer';
        img.onerror=()=>{
          icon.textContent=entry.name[0];
          icon.title=entry.name+' · 圖示暫時無法載入';
        };
        icon.title=entry.name+' · #'+entry.skillId;
        img.src='https://static.divine-pride.net/images/skill/'+entry.skillId+'.png';
        icon.append(img);
      }else{
        icon.classList.add('odin-blessing');
        icon.title='奧丁的祝福 · 造型示意';
        icon.textContent='✦';
      }
      label.append(toggle,icon,document.createTextNode(entry.name));
      const description = document.createElement('p');
      description.className = 'tiny';
      const cost = entry.cost===null ? '消耗待補' : entry.cost+' 點';
      description.textContent = [cost,entry.level && !entry.name.includes('Lv.') ? 'Lv.'+entry.level : '',entry.description,entry.infoOnly?'僅供參考，未納入傷害試算':'']
        .filter(Boolean).join(' · ');
      const status = document.createElement('p');
      status.className = 'tiny';
      status.hidden = true;
      row.append(label,description,status);
      let custom;
      if(entry.cost===null){
        custom = persistable(document.createElement('input'),toggle.id+'Cost');
        Object.assign(custom,{type:'number',min:0,step:1,inputMode:'numeric'});
        custom.setAttribute('aria-label',entry.name+'消耗積分');
        labeledControl(row,'消耗積分',custom).hidden = true;
      }
      details.append(row);
      return {entry,toggle,custom,status};
    });
  });
  const autoPoints=$('damageOptimizePoints');
  const pointReport=$('damagePointSuggestions');
  let optimizing=false,optimizationTimer,allowBasic=false,techChosen=false;
  function manualPoints(){
    autoPoints.checked=false;
    $('damageAutoPointBuffs').checked=false;
    clearTimeout(optimizationTimer);
  }
  function scheduleBestPoints(context,gear,calculated){
    if(optimizing)return;
    clearTimeout(optimizationTimer);
    const vip=new Set(vipControls.filter(({toggle})=>toggle.checked).map(({key})=>key));
    const summary=$('damageOptimizeNote');
    const show=(text,brief=text)=>{summary.textContent=text;pointReport.textContent=brief;};
    $('damageFillerHint').hidden=true;
    if(!autoPoints.checked){
      show('手動選擇中。勾選自動試算可重新搭配全部名額。','');
      return;
    }
    if(!vip.size && !allowBasic){
      show('選擇 VIP 卡片後自動試算。沒有 VIP 可按「試算一般技能」。');
      return;
    }
    if(!selectedSkill.skill || !calculated.result || !Number.isFinite(selectedSkill.percent)){
      show('請先選技能並填入有效的攻擊面板。');
      return;
    }
    const {mode,target}=context;
    const {discount,budget}=gear.buffs.points;
    const {active:critical,formula}=gear.critical;
    const custom=new Map(pointBuffControls.filter(row=>row.custom)
      .map(({entry,custom})=>[entry.id,value(custom,null)]));
    const project=ids=>{
      const candidate=gear.trial(new Map(ids.map(id=>[id,custom.get(id)])));
      const stats=skillBonuses(candidate.skill,context);
      const skill=skillCalculator.projectSkill(skillPanelStats,stats,candidate.weapon.skillEnergy);
      return calculateDamage(context,candidate,stats,skill,frontProfiles,true);
    };
    show('正在比較可用的 BUFF 組合…');
    optimizationTimer=setTimeout(()=>{
      const best=pointBuffs.optimize({maxBudget:pointBuffs.defaultBudget+guildBudget,vip,mode,critical,element:target.element,budget,discount,custom},project);
      if(!best){show('無法試算，請核對技能和面板。');return;}
      const selected=new Set(best.ids);
      const changed=pointBuffControls.some(({entry,toggle})=>toggle.checked!==selected.has(entry.id));
      if(changed){
        optimizing=true;
        try{
          for(const {entry,toggle} of pointBuffControls)toggle.checked=selected.has(entry.id);
          renderDamage();
        }finally{optimizing=false;}
      }
      const tech=applyResearch.checked && research.learned ? '已套用科技，積分折抵 '+discount+'%' : '未套用科技';
      const crit=critical?(formula==='crit'?'完整爆傷':'技爆'):'未爆擊';
      for(const tag of $('damagePointSelection').querySelectorAll('[data-extra]')){
        tag.hidden=!best.extra.includes(Number(tag.dataset.extra));
      }
      $('damageFillerHint').hidden=!best.extra.length;
      const brief='最高單下 '+formatDamage(best.hit)+' · '+crit;
      show(brief+' · '+tech+' · '+best.ids.length+' 招，'+best.cents/100+' 點',brief);
    },180);
  }
  $('damageApplyPointSuggestions').addEventListener('click',()=>{
    autoPoints.checked=true;
    allowBasic=true;
    saveLoadout();
    renderDamage();
  });
  $('damageClearPoints').addEventListener('click',()=>{
    manualPoints();
    for(const {toggle} of pointBuffControls)toggle.checked=false;
    $('damageAutoPointBuffs').checked=false;
    saveLoadout();
    renderDamage();
  });
  const jroEnchantFields = STARRO_JRO_MVP_ENCHANTS.map(({id,name,base})=>{
    const input = persistable(document.createElement('input'),'damageJroEnchant-'+id);
    input.type = 'checkbox';
    const label = labeledControl($('damageJroEnchantOptions'),name,input);
    label.prepend(input);
    label.title = base;
    return {id,name,input};
  });
  const savedFields = [...page.querySelectorAll('[data-damage-persist]')];
  const petRefineMenu = $('damagePetRefine');
  const petVitMenu = $('damagePetVit');
  renderNumberMenu(petRefineMenu,{min:0,max:Number.MAX_SAFE_INTEGER,pageSize:31,label:n=>'+'+n},'0');
  renderNumberMenu(petVitMenu,{min:0,max:Number.MAX_SAFE_INTEGER,pageSize:131},'0');

  const fieldValue = input => autoPoints.checked && input.type==='checkbox' && input.id.startsWith('damagePointBuff-') ? false :
    input===criticalMenu ? manualCritical : input.type==='checkbox' ? input.checked : input.value;

  function setSavedFields(values){
    if(typeof values?.damageUseResearch==='boolean')techChosen=true;
    if(values && !Object.hasOwn(values,'damageOptimizePoints') &&
       pointBuffControls.some(({toggle})=>values[toggle.id]===true))autoPoints.checked=false;
    for(const input of savedFields){
      const legacyElement = values?.damageTargetPreset==='' && Object.hasOwn(attackElements,values.damageTargetElement);
      const value = input.id==='damageTrainingElement' && legacyElement ? values.damageTargetElement : values?.[input.id];
      const savedValue = input.id==='frontSlot7' && value===lifeCycle.family+'（依職業）' ? lifeCycle.family : value;
      if(input.type === 'checkbox'){
        if(typeof savedValue === 'boolean')input.checked = savedValue;
      }else if(typeof savedValue === 'string'){
        if(numberMenus.has(input)){
          renderNumberMenu(input,numberMenus.get(input).config,savedValue || '0');
          continue;
        }
        if(input.tagName==='SELECT' && ![...input.options].some(option=>option.value===savedValue)){
          if(input.hasAttribute('data-front-equipment')){
            const label = guideItems.has(savedValue) ? savedValue+'（古雲）' : savedValue+'（原有設定）';
            input.add(new Option(label,savedValue));
          }else if(input.id.endsWith('UrStone')){
            if(guideStoneNames.has(savedValue))input.add(new Option(savedValue+' Lv.3（待確認）',savedValue));
            else{
              input.value = '';
              continue;
            }
          }else{
            const spec = input.dataset.frontSpec;
            const legacyRefine = spec==='refine' && /^(0|[1-9]\d?)$/.test(savedValue) && Number(savedValue)<frontRefineMinimum;
            const legacyGrade = spec==='grade' && frontGrades.includes(savedValue);
            if(!legacyRefine && !legacyGrade)continue;
            const guide = guideItems.get(values[input.id.replace('damageRefine','frontSlot')]);
            const label = legacyRefine && guide?.refine===Number(savedValue) ? '（古雲一階）' : '（舊設定）';
            const option = new Option((legacyRefine?'+':'')+savedValue+label,savedValue);
            option.disabled = true;
            input.add(option);
          }
        }
        input.value = savedValue;
        if(input===criticalMenu)manualCritical = savedValue;
        if(input.dataset.frontSpec)input.querySelector('option:disabled:not(:checked)')?.remove();
      }
    }
  }

  function usesRetiredFaithHead(values){
    return !isDamageSelectable(values?.frontVariant0,values?.frontSlot0) || !isDamageSelectable(values?.frontCatalogId0);
  }

  function restoreEquipment(values){
    // Older Ur saves numbered the outer sockets in reverse, including partial builds.
    for(const i of [8,9]){
      const second='frontEnchant'+i+'-2', fourth='frontEnchant'+i+'-4';
      if(values[second]==='jro:cri25' || values[fourth]==='312395'){
        values={...values,[second]:values[fourth]||'',[fourth]:values[second]||''};
      }
    }
    if(usesRetiredFaithHead(values)){
      values = {...values,frontSlot0:convictionFamily,frontVariant0:'',frontCatalogId0:'',frontGuideEnchants0:'',
        frontCard0:'','frontEnchant0-2':'','frontEnchant0-3':'','frontEnchant0-4':''};
    }
    if(values?.frontSlot0?.startsWith?.('信念意志頭盔')){
      const id = values.frontVariant0 || values.frontCatalogId0 || guideItems.get(values.frontSlot0)?.id ||
        frontReference.families[convictionFamily].find(id=>frontReference.gear[id][0]===values.frontSlot0);
      if(frontReference.convictionHeads[id]){
        values = {...values,frontSlot0:convictionFamily,frontVariant0:id,frontCatalogId0:''};
      }
    }
    const knownBoots = shoeEnchants.familyFor(values?.frontSlot7,values?.frontVariant7 || values?.frontCatalogId7);
    if(knownBoots)values = {...values,frontSlot7:knownBoots,frontVariant7:'',frontCatalogId7:''};
    const oldBadge = lifeCycle.accessoryId('飾品左',values?.frontCatalogId9 || guideItems.get(values?.frontSlot9)?.id || values?.frontSlot9);
    const oldStar = oldBadge==='490485' ? '星際咒術徽章' : oldBadge==='490486' ? '星際創造徽章' : '';
    if(oldStar && values.frontSlot8==='星際徽章'){
      const restored = {...values};
      for(const input of savedFields){
        const match = input.id.match(/^(frontSlot|frontCatalogId|frontGuideEnchants|frontCard|damageRefine|damageGrade)8(.*)$/);
        if(!match)continue;
        const right = match[1]+'9'+match[2];
        restored[input.id] = values[right] ?? '';
        restored[right] = values[input.id] ?? '';
      }
      restored.frontSlot9 = oldStar;
      values = restored;
    }
    setSavedFields(values);
    for(const profile of frontProfiles)refreshFrontProfile(profile,values);
    refreshFrontCards(values);
    for(const row of backSlots){
      refreshShadowEnchant(row,values);
      refreshShadowDetails(row);
    }
    refreshAffixOptions(values);
  }

  // 僅手動載入可以要求下一次初始化還原。先消耗旗標，後續重新整理仍是空白試算。
  function loadSavedProfile(){
    history.replaceState({...history.state,starroLoadOnce:true},'');
    location.reload();
  }
  $('damageLoadPrevious').addEventListener('click',loadSavedProfile);
  const restoreRequested = history.state?.starroLoadOnce===true;
  if(restoreRequested || history.state?.starroDamageActive){
    const state = {...history.state};
    delete state.starroLoadOnce;
    delete state.starroDamageActive;
    history.replaceState(state,'');
  }
  let saved = {}, lastLoadout;
  try{
    const previous = localStorage.getItem(storageKey);
    if(previous && restoreRequested){
      saved = JSON.parse(previous) || {};
      lastLoadout = previous;
    }else if(previous){
      $('damageResume').hidden = false;
    }
  }catch{}
  if(saved){
    for(const row of frontProfiles){
      if(!saved[row.equipment.id])continue;
      const id = row.guideEnchants.id;
      const legacy = typeof saved[id]==='string' ? saved[id].split('、') : [];
      saved[id] = legacy.filter(label=>{
        const itemId = saved[row.variant?.id] || saved[row.catalogId.id] ||
          guideItems.get(saved[row.equipment.id])?.id || (row.name==='頭中' && midHeadgearId(saved[row.equipment.id]));
        const enchant = row.enchants.find(({hole,select})=>!saved[select.id] &&
          jroHeadEnchantHoles[itemId]?.[hole]?.some(id=>jroEnchantName(frontReference.enchants[id][0])===jroEnchantName(label)));
        if(enchant){
          saved[enchant.select.id] = jroHeadEnchantHoles[itemId][enchant.hole].find(id=>
            jroEnchantName(frontReference.enchants[id][0])===jroEnchantName(label));
          return false;
        }
        const field = jroEnchantFields.find(({name})=>jroEnchantName(name)===jroEnchantName(label));
        if(field){
          if(!Object.hasOwn(saved,field.input.id))saved[field.input.id] = true;
          return false;
        }
        return true;
      }).join('、');
    }
  }
  if(lastLoadout && research.buffDiscount && typeof saved?.damageUseResearch!=='boolean')applyResearch.checked = true;
  if((usesRetiredFaithHead(saved) || saved?.frontSlot0===convictionFamily || saved?.frontSlot0?.startsWith?.('信念意志頭盔') ||
    frontReference.upgradedCapeJobs[savedCardId(saved?.frontCard6)]) &&
    Object.hasOwn(weaponReference.byJob,saved.damageWeaponJob)){
    skillCalculator.dataset.defaultJob = saved.damageWeaponJob;
  }
  if(typeof saved?.frontSlot7==='string' && saved.frontSlot7.startsWith(lifeCycle.family) && lifeCycle.byJob[saved.damageWeaponJob]){
    skillCalculator.dataset.defaultJob = saved.damageWeaponJob;
  }
  if(saved?.frontVariant4){
    const compatible = Object.keys(weaponReference.byJob).filter(job =>
      weaponReference.byJob[job][saved.frontSlot4]?.includes(saved.frontVariant4));
    if(compatible.includes(saved.damageWeaponJob))skillCalculator.dataset.defaultJob = saved.damageWeaponJob;
    else if(compatible.length===1)skillCalculator.dataset.defaultJob = compatible[0];
  }
  if(saved?.skill && saved.skill.job===saved.damageWeaponJob){
    skillCalculator.savedSkill = saved.skill;
    if(Object.hasOwn(weaponReference.byJob,saved.skill.job))skillCalculator.dataset.defaultJob = saved.skill.job;
  }
  restoreEquipment(saved);
  for(const profile of frontProfiles)profile.group.open = Boolean(profile.equipment.value || profile.variant?.value || profile.cards.some(card => card.value));
  if(typeof saved?.damagePetSelection !== 'string' && $('damagePetName').value.trim())$('damagePetSelection').value = 'custom';
  const legacyCostumeNames = Object.fromEntries(Object.entries(saved ?? {}).filter(
    ([key,value]) => /^backSlot[0-3]$/.test(key) && typeof value === 'string' && value
  ));

  function loadoutSnapshot(){
    const fields = savedFields.filter(input => !input.required || input.validity.valid);
    const loadout = Object.fromEntries(fields.map(input => [input.id,fieldValue(input)]));
    return {...legacyCostumeNames,...loadout,damageWeaponJob:selectedSkill.job || ''};
  }

  function saveLoadout(){
    if(whole.running || whole.side==='B')return;
    const skill = skillCalculator.cloudSkillProfile?.() ?? skillCalculator.savedSkill;
    const data = JSON.stringify({...loadoutSnapshot(),skill});
    try{
      localStorage.setItem(storageKey,data);
      lastLoadout = data;
      $('damageResume').hidden = true;
      $('damageSaveError').hidden = true;
    }catch{
      $('damageSaveError').hidden = false;
    }
  }

  function readResearch(){
    try{
      const saved = researchProfile.parse(localStorage.getItem(researchProfile.savedKey));
      return {...researchProfile.combat(saved),saved,error:false};
    }catch{
      return {...researchProfile.combat(null),saved:null,error:true};
    }
  }

  window.StarroCollectionProgressAdapter = {
    snapshot:()=>[...collectionSimulation.loadSelection()],
    keys:()=>new Set(collectionSimulation.collectionItems(ITEMS,window.StarroConfig?.get('features.catalog.items',[]))
      .map(collectionSimulation.keyOf))
  };
  window.StarroDamageCloudProfile = {
    snapshot(){
      const research = researchProfile.bundle(localStorage,{skipUnreadable:true});
      return {
        version:1,loadout:loadoutSnapshot(),
        stats:Object.fromEntries([...statPlanInputs].map(([key,input]) => [key,input.value])),
        skill:skillCalculator.cloudSkillProfile?.() || null,
        ...(research ? {research} : {})
      };
    },
    apply(profile,selected){
      const writes = new Map([[collectionSimulation.progressKey,JSON.stringify(selected)]]);
      const oldSelected = localStorage.getItem(collectionSimulation.progressKey);
      if(oldSelected!==null)writes.set('starro_collection_previous_selection',oldSelected);
      if(profile){
        const isRecord = value => value && typeof value==='object' && !Array.isArray(value);
        if(profile.version!==1 || !isRecord(profile.loadout) || !isRecord(profile.stats) ||
            (profile.skill!==null && !isRecord(profile.skill)))throw Error('雲端配裝格式無法讀取，已保留本機資料。');
        const keys = new Set([...savedFields.map(input => input.id),...Object.keys(legacyCostumeNames),'damageWeaponJob']);
        const loadout = Object.fromEntries(Object.entries(profile.loadout).filter(([key,value]) =>
          keys.has(key) && (typeof value==='string' || typeof value==='boolean')));
        const stats = Object.fromEntries(Object.entries(profile.stats).filter(([key,value]) =>
          statPlanInputs.has(key) && typeof value==='string'));
        if(profile.skill)loadout.damageWeaponJob = profile.skill.job;
        writes.set(storageKey,JSON.stringify({...loadout,skill:profile.skill}));
        writes.set(statusView.storageKey,null);
        writes.set(charPoints.storageKey,JSON.stringify(stats));
        writes.set('starro_damage_cloud_skill_restore',null);
        if(profile.research!==undefined)researchProfile.addBundleWrites(localStorage,writes,profile.research);
      }
      researchProfile.applyWrites(localStorage,writes);
      if(profile)loadSavedProfile();
      else location.reload();
    }
  };

  const presetType = $('damagePresetType');
  const presetStage = $('damagePresetStage');
  const presetStatus = $('damagePresetStatus');
  const undoPreset = $('damageUndoPreset');
  const guideStatsBefore = $('damageGuideStatsBefore');
  const applyPresetStats = $('damageApplyPresetStats');
  const applyTunedPreset = $('damageApplyTunedPreset');
  const baseCooldown = $('damageBaseCooldown');
  const savedCooldowns = $('damageSkillCooldowns');
  const cooldownKey = ({job,skill,level})=>JSON.stringify([job||'',skill||'',...(level ? [level] : [])]);
  const skillCooldowns = ()=>{
    try{return new Map(JSON.parse(savedCooldowns.value || '[]'));}
    catch{return new Map();}
  };
  function skillCooldownOverride(){
    const saved = skillCooldowns();
    return saved.get(cooldownKey(selectedSkill)) ?? saved.get(cooldownKey({...selectedSkill,level:undefined}));
  }
  function syncSkillCooldown(){
    const reference = STARRO_SKILL_COOLDOWNS.lookup(selectedSkill.skill,selectedSkill.level);
    const override = skillCooldownOverride();
    baseCooldown.value = override ?? reference?.seconds ?? '';
    const source = $('damageCooldownReference');
    source.hidden = !reference;
    if(reference)source.href = reference.source;
    $('damageCooldownSource').textContent = override!==undefined ? '手動覆寫已保存'
      : reference ? '技能 Lv.'+reference.level+' · 繁星有差異時可覆寫'
      : '基礎冷卻待確認，可依遊戲手填';
    $('damageResetSkillCooldown').hidden = override===undefined;
  }
  function saveSkillCooldown(next){
    const cooldowns = skillCooldowns();
    cooldowns.delete(cooldownKey({...selectedSkill,level:undefined}));
    if(next==='')cooldowns.delete(cooldownKey(selectedSkill));
    else cooldowns.set(cooldownKey(selectedSkill),next);
    savedCooldowns.value = JSON.stringify([...cooldowns]);
    saveLoadout();
  }
  baseCooldown.addEventListener('input',()=>{
    if(baseCooldown.validity.valid){
      saveSkillCooldown(baseCooldown.value);
      $('damageResetSkillCooldown').hidden = baseCooldown.value==='';
    }
    renderDamage();
  });
  baseCooldown.addEventListener('change',()=>{
    if(!baseCooldown.validity.valid)return;
    syncSkillCooldown();
    renderDamage();
  });
  $('damageResetSkillCooldown').addEventListener('click',()=>{
    saveSkillCooldown('');
    syncSkillCooldown();
    renderDamage();
  });
  const currentPreset = (stage=Number(presetStage.value)) => {
    const preset = recommendations[presetType.value]?.[stage-1];
    if(!preset)return null;
    return stage===1 ? {...preset,shadow:STARRO_DAMAGE_SHADOW_PRESETS.master(selectedSkill.job)} : preset;
  };
  const presetLabel = () => '古雲'+presetType.selectedOptions[0].textContent+presetStage.selectedOptions[0].textContent;
  let previousEquipment;

  function recommendedStone(name){
    return name==='近距離物理終傷石' && attackRange()==='遠距離' ? '遠距離物理終傷石' : name;
  }

  function recommendedStoneStacks(preset,stone){
    return preset.maxComboStacks ? ur2Stones.get(stone)?.maxStacks ?? 0 : 0;
  }

  function recommendedEnchants({enchants=[]}={}){
    const ranged = attackRange()==='遠距離';
    return enchants.map(enchant => typeof enchant==='string' ? enchant : ranged ? enchant.ranged : enchant.melee);
  }

  function recommendedStatTargets(stage){
    const style = presetType.value==='magic' ? 'magic' : attackRange()==='遠距離' ? 'ranged' : 'melee';
    return STARRO_DAMAGE_STAT_TARGETS[style][stage-1];
  }

  function recommendedStatPlan(stage=Number(presetStage.value)){
    const level = statPlanInputs.get('level').value;
    const exact = currentPreset(stage).stats;
    if(exact?.level===Number(level))return exact;
    const {basic,trait} = recommendedStatTargets(stage);
    return charPoints.recommendCastStats(level,basic,trait);
  }

  function recommendedCards(item){
    if(!item?.jobCapeCard)return item?.cards || [];
    const choices = frontReference.upgradedCapeCards[equipmentJob()] || [];
    const id = choices.find(id=>frontReference.cards[id][0].startsWith('升級的')) || choices.find(id=>id!=='27062');
    return id ? [{id,name:frontReference.cards[id][0]}] : [];
  }

  function previewRecommendation(){
    const preset = currentPreset();
    $('damageApplyPreset').disabled = !preset;
    $('damagePresetPreview').hidden = !preset;
    if(!preset){
      $('damagePresetContents').replaceChildren();
      $('damagePresetNotes').textContent = '';
      return;
    }
    const lines = Object.entries(preset.front).map(([slot,item]) => {
      const {name,id,refine,grade,alternatives} = item;
      return [
        slot+'｜'+(refine ? '+'+refine+' ('+grade+') ' : '')+name+(id ? ' #'+id : ''),
        ...recommendedEnchants(item).map(entry => frontReference.enchants[entry]?.[0] || shoeEnchants.enchants[entry]?.label || entry+'（待確認）'),
        ...recommendedCards(item).map(card => card.name+' #'+card.id),
        alternatives
      ].filter(Boolean).join(' ・ ');
    });
    lines.push('影子｜'+preset.shadow.map(({name,refine,grade,crystal,enchants,affix}) =>
      ['+'+refine+' '+name+(grade?' ('+grade+')':''),crystal && crystal[0]+' Lv.'+crystal[1],
        enchants?.map(label => advancedShadowCrystals.get(shadowCrystalId(label))?.name || label+'（待確認）').join('、'),
        affix && affix[0]+' +'+affix[1]+'%'].filter(Boolean).join('・')
    ).join('、'));
    if(preset.pet){
      const {id,name,level,gear} = preset.pet;
      lines.push('寵物｜'+(name || StarroDamageLoadout.pets.find(pet => pet.id===id).shortName)+' Lv.'+level+
        (gear?' ・ '+gear:'（能力待確認）'));
    }
    if(preset.stones?.length || preset.petStone){
      const slots = [...costumeSlots,'寵物裝備'];
      const stones = [...costumeSlots.map((_,index) => preset.stones?.[index]),preset.petStone];
      lines.push('UR 石頭｜'+slots.map((slot,index) => {
        const stone = recommendedStone(stones[index]);
        const stacks = recommendedStoneStacks(preset,stone);
        return slot+'・'+(stone ? stone+' Lv.3'+(stacks ? '（'+stacks+' 層）' : '') : '未配置');
      }).join('、'));
    }
    const stats = recommendedStatPlan();
    const formatStats = keys=>keys.map(key=>key+' '+stats[key]).join('、');
    lines.unshift('Lv.'+stats.level+' 基本素質｜'+formatStats(charPoints.basic),'四轉特性｜'+formatStats(charPoints.traits));
    $('damagePresetContents').replaceChildren(...lines.map(text => {
      const li = document.createElement('li');
      li.textContent = text;
      return li;
    }));
    $('damagePresetNotes').textContent = preset.notes;
  }

  function recommendationValues(preset,stage=Number(presetStage.value)){
    const values = {
      damageType:presetType.value, damageUseGear:true,
      damageCriticalFormula:manualCritical,
      damageGraceStone0:false, damageGraceStone1:false, damageGraceNebula:'',damageGeffenArmor:'',
      damageHeroicActive:false,damageShoeAwakeningActive:false,damageShoeGearActive:false,damageLifeStarSoul:'0'
    };
    for(const {input} of jroEnchantFields)values[input.id] = false;
    if($('damageRecommendConsumables').checked){
      for(const id of Object.values(consumables))values[id] = true;
      values.damageSpeedPotion = 'auto';
    }
    values.damageMeasuredAspd = '';
    if(presetType.value==='physical' && stage===5 && !attackRange()){
      values.damageAttackRange = '近距離';
    }
    const affixes = new Map(affixFields.map(field => [field.select.id,field]));
    for(const {select,amount,source} of affixFields){
      if(source==='costume')continue;
      values[select.id] = values[amount.id] = '';
    }
    const applyAffix = (id,name,amount) => {
      const field = affixes.get(id);
      if(!field?.options.has(name))return;
      values[field.select.id] = name;
      values[field.amount.id] = String(amount);
    };
    for(const row of frontProfiles){
      const {index,name,equipment,variant,enchants,cards,guideEnchants,catalogId} = row;
      if(row.talismanSettings)continue;
      const item = preset.front[name];
      const familyHasVariants = variant && Object.hasOwn(frontReference.families,item?.family);
      const kaisarModel = item?.family==='凱薩' && equipment.value==='凱薩' ? variant.value : '';
      const compatibleHeads = item?.family===convictionFamily ? frontReference.convictionByJob[equipmentJob()] || [] : [];
      const currentHead = compatibleHeads.includes(variant?.value) ? variant.value : '';
      const itemId = currentHead || item?.id || kaisarModel;
      const knownBoots = name==='鞋子' && shoeEnchants.itemFamilies[itemId];
      values[equipment.id] = knownBoots || (familyHasVariants ? item.family : item?.name || '');
      values[catalogId.id] = '';
      if(index<frontSlots.length){
        values['damageRefine'+index] = item?.refine ? String(item.refine) : '';
        values['damageGrade'+index] = item?.grade || '';
      }
      if(variant)values[variant.id] = familyHasVariants || name==='頭下' ? itemId : '';
      const remaining = new Set(recommendedEnchants(item));
      if(name==='鞋子' && item?.name.startsWith(lifeCycle.family) && remaining.delete('星魂 Lv.4 以上')){
        values.damageLifeStarSoul = '4';
      }
      for(const {hole,select} of enchants){
        if(name==='鞋子'){
          const id = shoeEnchants.holes[hole].find(id=>
            remaining.has(id) || remaining.has(shoeEnchants.enchants[id].label) ||
            (id==='69439' && remaining.has('覺醒餓熊')));
          values[select.id] = id || '';
          if(id){
            remaining.delete(id);
            remaining.delete(shoeEnchants.enchants[id].label);
            if(id==='69439')remaining.delete('覺醒餓熊');
          }
        }else values[select.id] = takeRecommendedEnchant(name,itemId,hole,remaining);
      }
      for(const label of remaining){
        const field = jroEnchantFields.find(({name})=>jroEnchantName(name)===jroEnchantName(label));
        if(field){
          values[field.input.id] = true;
          remaining.delete(label);
        }
      }
      values[guideEnchants.id] = [...remaining].map(id => frontReference.enchants[id]?.[0] || id).join('、');
      const cardChoices = recommendedCards(item);
      for(const [slot,select] of cards.entries()){
        const id = cardChoices[slot]?.id;
        const needsWeaponType = name==='武器' && id==='300442';
        values[select.id] = id ? cardFits(row,id) && !needsWeaponType ? id : 'guide:'+id : '';
      }
      for(const [offset,amount] of (item?.weaponFinal || []).entries()){
        applyAffix(equipment.id+'Affix'+(4+offset),'全技能最終傷害',amount);
      }
    }
    setShadowPresetValues(values,preset.shadow);
    const pet = preset.pet;
    const petStone = recommendedStone(preset.petStone) || '';
    Object.assign(values,{
      festivalStone:false,damagePetSelection:pet?.id || (pet?.name ? 'custom' : ''),
      damagePetName:pet?.name || '',damagePetLevel:String(pet?.level ?? 10),
      damagePetEquipment:pet?.gear || '',damagePetRefine:'0',damagePetIntimacy:'close',
      damagePetUrStone:petStone,damagePetUrStoneProc:'',damagePetUrStoneStacks:String(recommendedStoneStacks(preset,petStone)),
      damageCrystalIsgardBonus:'',damageCrystalOlympusBonus:''
    });
    for(const [index] of costumeSlots.entries()){
      const stone = recommendedStone(preset.stones?.[index]) || '';
      values['damageCostume'+index+'UrStone'] = stone;
      values['damageCostume'+index+'UrStoneProc'] = '';
      values['damageCostume'+index+'UrStoneStacks'] = String(recommendedStoneStacks(preset,stone));
    }
    return values;
  }

  function projectedFront(values){
    const control = (input,override)=>({value:override ?? values[input.id] ?? input.value});
    return frontProfiles.map(row=>{
      const equipment = control(row.equipment);
      const model = frontModel(row.name,equipment.value,values[row.variant?.id]);
      const projected = {...row,equipment,catalogId:control(row.catalogId),guideEnchants:control(row.guideEnchants),
        variant:row.variant ? control(row.variant,model.chosen) : null};
      const id = frontItemId(projected);
      const slots = frontItem(projected)?.[1];
      const pending = ['凱薩','善惡'].includes(model.family) ? new Set(projected.guideEnchants.value.split('、')) : null;
      projected.enchants = row.enchants.map(({hole,select})=>{
        const existing = values[select.id] ?? select.value;
        const proposed = existing || (pending ? takeRecommendedEnchant(row.name,id,hole,pending) : '');
        const accepts = row.name==='鞋子' ? Boolean(shoeFamily(projected) && shoeEnchants.holes[hole].includes(proposed))
          : (!row.variant && row.name!=='頭中') || (row.name!=='鎧甲' && proposed.startsWith('server:')) ||
          frontEnchantOptions(row.name,id,hole,true).includes(proposed);
        return {hole,select:control(select,accepts ? proposed : '')};
      });
      projected.cards = row.cards.map((card,index)=>({...control(card),disabled:Number.isInteger(slots) && index>=slots}));
      return projected;
    });
  }

  const cooldownStone = '冷卻石';
  const cooldownStoneAdjustment = -0.6;
  const costumeStoneIds = costumeSlots.map((_,index)=>'damageCostume'+index+'UrStone');
  const consumables = {potion:'damageUseLimitPotion',feast:'damageUseImperialFeast',rice:'damageUseAlmightyRice',
    juice:'damageUseSpeedJuice',candy:'damageUseGuarana'};
  const berserkJobs = new Set(['盧恩龍爵','帝國聖衛軍','禁咒魔導士','機甲神匠','生命締造者','深淵追跡者','夜行使','天帝','契靈士']);
  const noAwakening = new Set(['樞機主教','天籟頌者','樂之舞靈']);
  const potionNames = {concentration:'集中藥水',awakening:'覺醒藥水',berserk:'菠色克藥水'};

  function readBattleBuffs(gear,context,{proposed,plan,baseLevel,dex,agi,trial}){
    const desired = proposed?.damageSpeedPotion ?? $('damageSpeedPotion').value;
    const mayAwaken = baseLevel>=40 && !noAwakening.has(selectedSkill.job);
    const mayBerserk = baseLevel>=85 && berserkJobs.has(selectedSkill.job);
    const speedPotion = desired==='auto' ? (mayBerserk ? 'berserk' : mayAwaken ? 'awakening' : 'concentration')
      : (desired==='berserk' && !mayBerserk) || (desired==='awakening' && !mayAwaken) ? '' : desired;
    const selectedVip = new Set(vipControls.filter(({toggle})=>toggle.checked).map(({key})=>key));
    const vip = StarroDamageLoadout.vipBenefits(selectedVip);
    const enteredBudget = value($('damagePointBudget'),pointBuffs.defaultBudget);
    const portable = $('damageUseVipBuffs').checked ? vip.buffs : [];
    const points = pointBuffs.selection({
      budget:(Number.isFinite(enteredBudget)?Math.min(enteredBudget,pointBuffs.defaultBudget):pointBuffs.defaultBudget)+guildBudget,vip:selectedVip,
      discount:applyResearch.checked ? research.buffDiscount : 0,automatic:!trial && !autoPoints.checked && $('damageAutoPointBuffs').checked,
      mode:context.mode,element:context.element ?? damageTarget().element,critical:context.critical,
      selected:trial ?? new Map(pointBuffControls.filter(({toggle})=>toggle.checked)
        .map(({entry,custom})=>[entry.id,custom?value(custom,null):null]))
    });
    const npc = $('damageUseNpcBuffs').checked ? StarroDamageLoadout.npcBuffLevels : {};
    const skills = Object.fromEntries(supportSkills.map(([key,name,level])=>[
      key,Math.max(portable.includes(name) ? level : 0,points.levels[key]||0,npc[key]||0)
    ]));
    const getStat = key=>collectionSimulation.statBonus(key,collectionTotals)+collectionSimulation.statBonus(key,gear.skill);
    const stats = {
      DEX:(plan?.DEX ?? dex)+getStat('DEX'),AGI:agi ?? (plan ? plan.AGI+getStat('AGI') : null),
      VIT:(plan?.VIT ?? skillPanelStats.VIT)+getStat('VIT')
    };
    const researchEffects = applyResearch.checked ? research.effects : [];
    const buffs = StarroDamageLoadout.battleBuffs({
      ...Object.fromEntries(Object.entries(consumables).map(([name,id])=>[name,proposed?.[id] ?? $(id).checked])),
      feastStats:value($('damageFeastStats'),6),speedPotion,skills,stats,vipEffects:vip.effects,pointEffects:points.effects,researchEffects
    });
    const evaluated = StarroDamageLoadout.evaluateEffects(buffs.effects,context);
    for(const key of ['skill','panel']){
      for(const [name,amount] of evaluated[key])gear[key].set(name,(gear[key].get(name)||0)+amount);
    }
    gear.results.push(...evaluated.results);
    const researchAspd = [...researchEffects,...points.effects].reduce((sum,effect)=>effect.name==='ASPD'&&effect.unit!=='%'?sum+effect.value:sum,0);
    return {...buffs,stats,desired,speedPotion,panel:evaluated.panel,vip,points,researchAspd,npcAttack:(npc.impositio||0)*5};
  }

  function readBaseCooldown(){
    if(!baseCooldown.validity.valid)return NaN;
    return value(baseCooldown,STARRO_SKILL_COOLDOWNS.lookup(selectedSkill.skill,selectedSkill.level)?.seconds ?? null);
  }

  function forecastStage(values,preset,profile,front){
    const mode = values.damageType;
    const plan = profile ? {BLV:profile.level,...profile} : applyStatPlan.checked && characterPlan?.valid ? characterPlan.stats : null;
    const baseLevel = plan?.BLV ?? (formulaMode.value==='detailed' && mode==='physical' && !nightPhysical(mode)
      ? value($('detail-BLV'),skillPanelStats.BLV) : skillPanelStats.BLV);
    const effects = [];
    const petId = values.damagePetSelection;
    const pet = StarroDamageLoadout.petEffects(petId,{baseLevel,baseVit:plan?.VIT ?? value($('damagePetVit'))});
    const petGear = values.damagePetEquipment;
    const petGearInfo = StarroDamageLoadout.petGearInfo(petGear);
    const usePetGear = petGear && (!petGearInfo || !pet || petGearInfo.owner.id===petId);
    if(pet)effects.push(...pet.effects);
    if(usePetGear){
      const equipment = StarroDamageLoadout.petGearEffects(petGear,{
        intimacy:values.damagePetIntimacy,level:Number(values.damagePetLevel),refine:Number(values.damagePetRefine)
      });
      if(equipment)effects.push(...equipment);
    }
    for(const field of affixFields){
      const effect = loadoutAffixEffect(field,{petEquipment:petGear,wrongPet:!usePetGear,proposed:values});
      if(effect)effects.push(effect);
    }
    for(const {selected,levelSelect,set,series} of runeRows){
      if(selected.checked && series!=='極限塔')effects.push(...StarroDamageLoadout.runeEffects(set,Number(levelSelect.value)).effects);
    }
    selectedFrontEffects([],effects,{baseLevel,allocated:plan,mode,projection:{values,front}});
    for(const item of preset.shadow){
      const huajin = huajinEquipmentEffects(item.id,item.refine);
      if(huajin)effects.push(...huajin.effects);
      const enchant = shadowEnchantReference.enchants[item.enchants?.[0]];
      if(enchant)for(const [name,value,unit,requirements] of enchant[1]){
        if(!requirements)effects.push({name,value,unit});
      }
    }
    const context = {mode,attackRange:values.damageAttackRange || attackRange(),size:damageTarget().size};
    const gear = StarroDamageLoadout.evaluateEffects(effects,context);
    readBattleBuffs(gear,context,{proposed:values,plan,baseLevel,dex:value($('damageCastDex'),value($('detail-DEX'),skillPanelStats.DEX))});
    const bonuses = new Map(collectionTotals);
    for(const [key,value] of gear.skill)bonuses.set(key,(bonuses.get(key)||0)+value);
    const dex = (plan?.DEX ?? value($('damageCastDex'),value($('detail-DEX'),skillPanelStats.DEX)))+collectionSimulation.statBonus('DEX',bonuses);
    const int = (plan?.INT ?? value($('damageCastInt'),skillPanelStats.INT))+collectionSimulation.statBonus('INT',bonuses);
    const hasStone = costumeStoneIds.some(id=>values[id]===cooldownStone) || (usePetGear && values.damagePetUrStone===cooldownStone);
    const adjustment = (gear.panel.get('全技能冷卻秒')||0)+collectionCooldown(collectionTotals,selectedSkill.skill)+
      (hasStone ? cooldownStoneAdjustment : 0);
    return castRequirements(dex,int,readBaseCooldown(),adjustment);
  }

  function configurePresetStone(values,id,stone,preset){
    values[id] = stone;
    values[id+'Proc'] = '';
    values[id+'Stacks'] = String(recommendedStoneStacks(preset,stone));
  }

  function replacementStone(values,original,id){
    if(original[id] && original[id]!==cooldownStone)return original[id];
    const magic = values.damageType==='magic';
    const area = $('damageAttackArea').value==='single' ? '單體' : '範圍';
    const kind = magic ? '魔法' : '物理';
    const options = [kind+area+'石',magic ? '全屬性魔法終傷石' : recommendedStone('近距離物理終傷石')];
    return options.find(stone=>!costumeStoneIds.some(slot=>slot!==id && values[slot]===stone)) || '';
  }

  function stageCastRecommendation(stage){
    const preset = currentPreset(stage);
    const original = recommendationValues(preset,stage);
    const values = {...original};
    const profile = applyPresetStats.checked ? recommendedStatPlan(stage) : null;
    const front = projectedFront(values);
    const defaultStone = costumeStoneIds.find(id=>values[id]===cooldownStone);
    const ownedStone = costumeStoneIds.find(id=>$(id).value===cooldownStone);
    if(ownedStone && !defaultStone)configurePresetStone(values,ownedStone,cooldownStone,preset);
    const before = forecastStage(values,preset,profile,front);
    const cooldownSlot = defaultStone || ownedStone || costumeStoneIds.at(-1);
    const stoneBefore = values[cooldownSlot];
    if(before.remaining!==null){
      if(stoneBefore===cooldownStone){
        const replacement = replacementStone(values,original,cooldownSlot);
        configurePresetStone(values,cooldownSlot,replacement,preset);
        if(forecastStage(values,preset,profile,front).remaining>0){
          configurePresetStone(values,cooldownSlot,cooldownStone,preset);
        }
      }else if(before.remaining>0){
        configurePresetStone(values,cooldownSlot,cooldownStone,preset);
      }
    }
    let stats = profile;
    let after = forecastStage(values,preset,stats,front);
    if(stats && after.castMargin>0){
      const {basic} = recommendedStatTargets(stage);
      const keep = values.damageType==='magic' ? 'INT' : 'DEX';
      const remaining = after.remaining;
      let spare = after.castMargin;
      while(spare>0){
        const candidate = charPoints.reallocateCastStats(profile,basic,spare,keep);
        const check = forecastStage(values,preset,candidate,front);
        if(check.castMargin>=0 && (remaining===null || check.remaining<=remaining)){
          stats = candidate;
          after = check;
          break;
        }
        if(remaining!==null && check.remaining>remaining)break;
        spare -= Math.max(1,-check.castMargin);
      }
    }
    const changes = [];
    for(const key of ['DEX','INT']){
      if(profile && stats[key]<profile[key])changes.push(key+' 可少點 '+(profile[key]-stats[key]));
    }
    const originalStone = original[cooldownSlot];
    const tunedStone = values[cooldownSlot];
    if(originalStone!==tunedStone)changes.push(tunedStone===cooldownStone ? '配置冷卻石'
      : tunedStone ? '冷卻石換成'+tunedStone : '騰出冷卻石欄位');
    else if(ownedStone && stoneBefore===cooldownStone && tunedStone!==cooldownStone)changes.push('沿用階段傷害石');
    return {values,stats,before,after,changes};
  }

  function formatCastMargin(margin,unit){
    if(margin===null)return '待確認';
    if(margin===0)return '達標';
    return (margin>0?'餘 ':'差 ')+Math.abs(margin)+unit;
  }

  function renderCastComparison(){
    const active = Number(presetStage.value);
    applyTunedPreset.disabled = true;
    $('damagePresetTable').hidden = !presetType.value || !active;
    if($('damagePresetTable').hidden){
      $('damagePresetCastComparison').replaceChildren();
      return;
    }
    const rows = [1,2,3,4,5].map(stage=>{
      const plan = stageCastRecommendation(stage);
      const row = document.createElement('tr');
      row.dataset.stage = stage;
      if(stage===active){
        row.setAttribute('aria-current','true');
        applyTunedPreset.disabled = !plan.changes.length;
      }
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = presetStage.querySelector('option[value="'+stage+'"]').textContent;
      row.append(name);
      const after = plan.changes.length ? plan.changes.join('、')+
        '（'+formatCastMargin(plan.after.castMargin,' 點')+'／'+formatCastMargin(plan.after.cooldownMargin,' 秒')+'）' : '沿用原配裝';
      for(const content of [formatCastMargin(plan.before.castMargin,' 點'),formatCastMargin(plan.before.cooldownMargin,' 秒'),after]){
        const cell = document.createElement('td');
        cell.textContent = content;
        row.append(cell);
      }
      return row;
    });
    $('damagePresetCastComparison').replaceChildren(...rows);
  }

  function setShadowPresetValues(values,shadow){
    values.nightShadowRolls=false;
    for(const [index,row] of backSlots.entries()){
      const {id,equipment,enchants,crystalType,crystalLevel,legacyEnchant,legacyEnchantCustom,source} = row;
      const item = shadow[index];
      values[equipment.id] = '+'+item.refine+' '+item.name+(item.id?' (#'+item.id+')':'');
      values[id+'Grade'] = item.grade || '';
      values[legacyEnchant.id] = values[legacyEnchantCustom.id] = '';
      for(const [index,{select,custom}] of enchants.entries()){
        const label = item.enchants?.[index] || '';
        const advancedId = shadowCrystalId(label);
        values[custom.id] = advancedId ? '' : label;
        values[select.id] = advancedId || (label ? 'custom' : '');
      }
      values[crystalType.id] = item.crystal?.[0] || '無';
      values[crystalLevel.id] = String(item.crystal?.[1] || 1);
      for(const [index] of (STARRO_HUAJIN_AFFIXES[source]?.rows || []).entries()){
        const idPrefix=id+'Affix'+(index+1);
        values[idPrefix] = index===2 ? item.affix?.[0] || '' : '';
        values[idPrefix+'Value'] = index===2 && item.affix ? String(item.affix[1]) : '';
      }
    }
  }

  const shadowMode = ()=>$('damageShadowPresetType').value || type.value || skillMode() || presetType.value;
  function syncPresetButtons(){
    $('damageApplyHeadgearPreset').disabled = !$('damageHeadgearPreset').value;
    const tier = $('damageShadowPreset').value;
    $('damageApplyShadowPreset').disabled = !tier || (tier==='master' ? !selectedSkill.job : !shadowMode());
  }
  for(const id of ['damageHeadgearPreset','damageShadowPreset','damageShadowPresetType']){
    $(id).addEventListener('change',syncPresetButtons);
  }
  $('damageApplyShadowPreset').addEventListener('click',()=>{
    const preset = $('damageShadowPreset');
    const mode = shadowMode();
    const values = loadoutSnapshot();
    const shadow = STARRO_DAMAGE_SHADOW_PRESETS.select(preset.value,mode,selectedSkill.job)
      .map(({name,id,refine})=>({name,id,refine}));
    setShadowPresetValues(values,shadow);
    restoreEquipment(values);
    saveLoadout();
    renderDamage();
    $('damageShadowPresetStatus').textContent = '已套用'+preset.selectedOptions[0].textContent+'。';
  });

  $('damageApplyHeadgearPreset').addEventListener('click',()=>{
    const selected = $('damageHeadgearPreset');
    const {head,lower,other={}} = headgearPresets[selected.value];
    const items = {頭中:head,頭下:lower,...other};
    const values = loadoutSnapshot();
    const changed = frontProfiles.filter(row=>Object.hasOwn(items,row.name));
    for(const row of changed){
      const item = items[row.name];
      if((!Object.hasOwn(other,row.name) || !row.equipment.value.trim()) && frontItemId(row)!==item.id){
        values[row.equipment.id] = item.name;
        values[row.catalogId.id] = item.id;
        values[row.guideEnchants.id] = '';
        if(row.variant)values[row.variant.id] = item.id;
        for(const {select} of row.enchants)values[select.id] = '';
      }
      values[row.cards[0].id] = item.card || '';
    }
    restoreEquipment(values);
    for(const row of changed)row.group.open = true;
    saveLoadout();
    renderDamage();
    const blocked = changed.filter(row=>row.cards[0].value && row.cards[0].disabled).map(row=>row.name);
    $('damageHeadgearPresetStatus').textContent = '已套用'+selected.selectedOptions[0].textContent+'。'+
      (blocked.length ? blocked.join('、')+'需要有卡槽的裝備才能啟用卡片。' : '');
  });

  function finishRecommendation(values,message,stats,preferCooldown=false){
    for(const key of Object.keys(legacyCostumeNames)){
      if(Object.hasOwn(values,key))legacyCostumeNames[key] = values[key];
    }
    restoreEquipment(values);
    if(stats){
      charPoints.save(stats,{reset:true});
      readCharacterPlan();
    }
    const weapon = frontProfiles.find(profile => profile.name==='武器');
    weapon.group.open = Boolean(weapon.equipment.value);
    renderDamage();
    if(preferCooldown && currentCooldown?.remaining>0 && !currentCooldown.stoneActive){
      const stone = $('damageCostume3UrStone');
      stone.value = '冷卻石';
      $(stone.id+'Proc').value = '';
      $(stone.id+'Stacks').value = '0';
      renderDamage();
      message += '競標披肩已優先配置冷卻石。';
    }
    saveLoadout();
    presetStatus.textContent = message;
    undoPreset.hidden = $('damageDropUndo').hidden = !previousEquipment;
  }

  for(const select of [presetType,presetStage])select.addEventListener('change',()=>{
    presetStatus.textContent = '';
    syncPresetButtons();
    previewRecommendation();
    renderCastComparison();
  });
  function rememberPresetChange(values,stats){
    $('nightUndo').hidden=true;
    detached.clear();
    $('slotChanges').textContent='';
    previousEquipment = {
      values:Object.fromEntries(Object.keys(values).map(id => [id,$(id) ? fieldValue($(id)) : legacyCostumeNames[id]])),
      stats:stats ? charPoints.load() : null
    };
  }
  function applyRecommendation(values,stats,tuned=false){
    if(stats){
      values.damageUseStatPlan = true;
      values[guideStatsBefore.id] = guideStatsBefore.value ||
        JSON.stringify({stats:charPoints.load(),active:applyStatPlan.checked});
    }
    rememberPresetChange(values,stats);
    finishRecommendation(values,'已套用'+presetLabel()+(tuned?'門檻推薦':'')+(stats?'及 Lv.'+stats.level+' 推薦配點。':'。')+
      '武器型號依上方所選職業顯示。',stats,!tuned && skillCooldownOverride()!==undefined);
  }
  $('damageApplyPreset').addEventListener('click',() => {
    applyRecommendation(recommendationValues(currentPreset()),applyPresetStats.checked ? recommendedStatPlan() : null);
  });
  applyTunedPreset.addEventListener('click',()=>{
    const {values,stats} = stageCastRecommendation(Number(presetStage.value));
    applyRecommendation(values,stats,true);
  });
  $('damageClearPresetStats').addEventListener('click',()=>{
    let baseline;
    try{baseline = JSON.parse(guideStatsBefore.value);}catch{}
    const hadGuideStats = baseline?.stats && typeof baseline.active==='boolean';
    const stats = hadGuideStats ? baseline.stats : {level:statPlanInputs.get('level').value};
    const values = {[guideStatsBefore.id]:'',damageUseStatPlan:hadGuideStats ? baseline.active : false};
    rememberPresetChange(values,true);
    finishRecommendation(values,hadGuideStats ? '已回復套用攻略前的角色素質。' : '已將角色素質回歸初始值，保留 Base Lv.。',stats);
  });
  function emptyEquipmentValues(){
    const values = Object.fromEntries(Object.keys(legacyCostumeNames).map(key=>[key,'']));
    for(const input of savedFields){
      if(!input.closest('#damageLoadout .damage-equipment'))continue;
      values[input.id] = input.type==='checkbox' ? false : '';
    }
    Object.assign(values,{nightShadowRolls:false,damagePetLevel:'10',damagePetIntimacy:'close',damageLifeStarSoul:'0',damageStarSealProc:''});
    for(const {id} of crystalScalingGear)values[id] = '';
    for(const {crystalType,crystalLevel} of backSlots){
      values[crystalType.id] = '無';
      values[crystalLevel.id] = '1';
    }
    for(const {levelSelect} of runeRows)values[levelSelect.id] = levelSelect.options[0].value;
    return values;
  }
  $('damageClearEquipment').addEventListener('click',()=>{
    const values=emptyEquipmentValues();
    rememberPresetChange(values,false);
    finishRecommendation(values,'已清空一般與特殊裝備選擇。',null);
  });
  undoPreset.addEventListener('click',() => {
    const {values,stats,skill} = previousEquipment;
    if(skill)chooseSkill(...skill);
    if(previousEquipment?.hitInputs){
      for(const [id,v] of Object.entries(previousEquipment.hitInputs))$(id).value=v;
    }
    detached.clear();
    $('nightUndo').hidden=true;
    $('slotChanges').textContent='';
    nightStatus.textContent='已復原上次套用前的設定。';
    previousEquipment = null;
    finishRecommendation(values,'已復原上一次的配裝或素質變更。',stats);
    ($('damageApplyPreset').disabled ? presetType : $('damageApplyPreset')).focus();
  });
  previewRecommendation();

  // The shortcuts edit the ordinary saved loadout. Totals use evaluated effects, never the preset labels.
  const nightSlots = {
    0:{id:'400549',family:'精銳部隊帽-LT',refine:'18',grade:'A',cards:['65516']},
    1:{id:'410544',cards:['65694']},
    2:{id:'420270',enchants:['29725','jro:ignoreDef50','jro:ignoreDef50']},
    3:{id:'450386',family:'凱薩',refine:'20',grade:'S',cards:['65509'],
      enchants:['29004','67438','310685'],affixes:[['ATK',81],['遠距離物理傷害',15]]},
    4:{id:'830010',family:'懺悔',refine:'20',grade:'SS',cards:['27182','4134'],
      enchants:['server:悔恨能量(夜裡的警惕)','66593'],
      affixes:[['ATK',141],['67310:ATK',18],['對全種族魔物的物理攻擊增加',14],null,['全技能最終傷害',18]]},
    6:{id:'480312',family:'時光超越者斗篷-LT',refine:'20',grade:'A',cards:['300675'],
      affixes:[['DEF',2],['爆擊傷害',1],['受到遠距離攻擊的傷害',7],['RES',12]]},
    7:{id:'470183',family:'超越',refine:'20',grade:'SS',cards:['65507'],
      enchants:['69437','69439'],affixes:[['SPL',3],['ATK',73]]},
    8:{id:'490404',cards:['65789']},
    9:{id:'490367',cards:['65512'],enchants:['jro:cri25','jro:heroic','312395']}
  };
  function slotFields(index){
    return savedFields.filter(el=>el.closest('#damageFrontSlots .damage-front-slot')===frontProfiles[index].equipment.closest('.damage-front-slot') ||
      el.id==='damageRefine'+index || el.id==='damageGrade'+index);
  }
  function blankSlot(index){
    return Object.fromEntries(slotFields(index).map(el=>[el.id,el.type==='checkbox'?false:'']));
  }
  function chooseSkill(job,skill){
    for(const [id,next] of [['skillMultiplierJob',job],['skillMultiplierName',skill]]){
      if($(id).value===next)continue;
      $(id).value=next;
      $(id).dispatchEvent(new Event('change',{bubbles:true}));
    }
  }
  const detached = new Map();
  const nightStatus = $('nightStatus');
  $('nightPlan').checked=!Object.keys(charPoints.load()).length;
  function swapTotals(){
    const totals=new Map([['減傷後',$('damageAfter').textContent]]);
    if(!$('nightPanel').hidden)totals.set('推算 ATK',$('nightPanel').textContent.split(' · ')[0].replace('推算 ATK ',''));
    for(const node of $('damageTotalValues').querySelectorAll('dd[data-bonus-key]')){
      if(['attack','patk','STR','DEX','POW','CON','CRT','range','specificSkill'].includes(node.dataset.bonusKey)){
        totals.set(node.previousElementSibling.textContent,node.textContent);
      }
    }
    return totals;
  }
  const updateSlotButtons = ()=>{
    for(const row of frontProfiles){
      if(!row.swap)continue;
      const equipped=Boolean(row.equipment.value);
      row.swap.hidden=!equipped && !detached.has(row.index);
      row.swap.textContent=(equipped?'卸下':'裝回')+row.name;
    }
  };
  for(const row of frontProfiles.slice(0,frontSlots.length)){
    const button=document.createElement('button');
    row.swap=button;
    button.type='button';
    button.className='wardrobe-link';
    button.id='swapSlot'+row.index;
    row.equipment.closest('.damage-front-slot').append(button);
    button.addEventListener('click',()=>{
      const values=loadoutSnapshot();
      const before=swapTotals();
      const remove=Boolean(row.equipment.value);
      if(remove){
        detached.set(row.index,Object.fromEntries(slotFields(row.index).map(el=>[el.id,fieldValue(el)])));
        Object.assign(values,blankSlot(row.index));
      }else{
        Object.assign(values,detached.get(row.index));
        detached.delete(row.index);
      }
      restoreEquipment(values);
      row.group.open=!remove;
      renderDamage();
      saveLoadout();
      const after=swapTotals();
      const changes=[...new Set([...before.keys(),...after.keys()])].filter(key=>before.get(key)!==after.get(key))
        .map(key=>key+' '+(before.get(key)??'0')+' → '+(after.get(key)??'0'));
      nightStatus.textContent=(remove?'已卸下':'已裝回')+row.name+'。'+($('damageAtkRear').value!==''?'已填面板後段，換裝後請同步更新實測值。':'');
      $('slotChanges').textContent=changes.join(' · ');
    });
  }
  $('nightApply').addEventListener('click',()=>applyNight(false));
  $('nightFull').addEventListener('click',()=>applyNight(true));
  function applyNight(full){
    const values=loadoutSnapshot();
    const stats=(full || $('nightPlan').checked) ? {level:251,...nightBase} : null;
    rememberPresetChange(values,stats);
    previousEquipment.skill=[$('skillMultiplierJob').value,$('skillMultiplierName').value];
    const skill=['圓桌舞蹈','夜裡的警惕'].includes(selectedSkill.skill)?selectedSkill.skill:'圓桌舞蹈';
    if(full){
      previousEquipment.hitInputs=Object.fromEntries(['damageHits','damageHitBasis','damageCastCycle'].map(id=>[id,$(id).value]));
      Object.assign(values,emptyEquipmentValues());
    }
    chooseSkill('夜行使',skill);
    for(const row of frontProfiles.slice(0,frontSlots.length)){
      const i=row.index;
      Object.assign(values,blankSlot(i));
      const item=nightSlots[i];
      if(!item)continue;
      values[row.equipment.id]=item.family || frontReference.gear[item.id][0];
      if(row.variant && i!==7)values[row.variant.id]=item.id;
      values['damageRefine'+i]=item.refine || '';
      values['damageGrade'+i]=item.grade || '';
      row.cards.forEach((card,n)=>values[card.id]=item.cards?.[n] || '');
      for(const {hole,select} of row.enchants)values[select.id]=item.enchants?.[4-hole] || '';
      const affixes=i===3 && (full || $('nightArmorChoice').value==='crit')
        ? [['爆擊傷害',19],['CRI',14]] : item.affixes;
      affixes?.forEach((pair,n)=>{
        if(!pair)return;
        const key=row.equipment.id+'Affix'+(n+1);
        values[key]=pair[0];
        values[key+'Value']=String(pair[1]);
      });
    }
    Object.assign(values,{damageUseGear:true,damageHeroicActive:false,nightSilverBullet:true,damageType:'physical',damageAttackRange:'遠距離',damageAttackArea:'area',
      damageShoeGearActive:false,damageShoeAwakeningActive:false,damageGeffenArmor:'',damageLifeStarSoul:'0',
      damageGraceStone0:false,damageGraceStone1:false,damageGraceNebula:''});
    if(stats){
      Object.assign(values,{damageUseStatPlan:true,nightMeasured:true,damageFormulaMode:'panel',damageAtk:'',damageAtkRear:'',
        'damageMeasured-patk':'','damageMeasured-crate':'','detail-weaponAtk':'','detail-cardAtk':'0'});
    }else values.damageFormulaMode='panel';
    values.nightNeutral=full;
    if(full){
      for(const row of backSlots)values[row.id]=nightShadowNames[row.name] || '';
      const preset=$('nightShadowChoice').value;
      const auction=preset.startsWith('auction-');
      const choice=preset.replace(/^auction-/,'');
      values.nightShadowRolls=Boolean(choice);
      if(choice){
        const {mammoth,almighty}=StarroGearReference;
        const accessories=choice==='almighty' ? almighty : mammoth.slice(2);
        for(const [index,[,label,slot]] of [...mammoth.slice(0,2),...accessories].entries()){
          const row=backSlots.find(r=>r.name===slot);
          values[row.id]='+10 '+label;
          if(index<2 || choice==='almighty'){
            values[row.crystalType.id]='元素物理';
            values[row.crystalLevel.id]=index<2?'6':'7';
          }
        }
      }
      for(const id of Object.values(consumables))values[id]=false;
      for(const input of Object.values(elementBonusInputs.physical))values[input.id]='0';
      for(const id of Object.keys(previousEquipment.hitInputs))$(id).value='';
      for(const {toggle,entry} of pointBuffControls)values[toggle.id]=entry.id===61;
      for(const {key,toggle} of vipControls)values[toggle.id]=key==='copper';
      for(const [key] of panelFields)values['panel-'+key]='0';
      Object.assign(values,{nightArmorChoice:'crit',damageUseNpcBuffs:true,damageUseVipBuffs:false,
        damageUseCollection:false,damageUseResearch:false,damageOptimizePoints:false,damagePointBudget:'300',
        damageTrainingRank:'boss',damageTrainingElement:'neutral',damageTargetDEF:'50',damageReduction:'99.93',
        damageCriticalFormula:'none',damageAttackPosition:'front',damageAttackElement:'',damageConvertedElement:''});
      if(auction)Object.assign(values,duckAffixes());
      else values.useGuild=false;
    }
    finishRecommendation(values,'已套用夜行使正面裝備。',stats);
    $('damageFrontTitle').click();
    $('nightUndo').hidden=false;
    nightStatus.textContent='已套用 9 件。點選部位可卸下或裝回。'+(values.damageAtkRear?'已保留面板後段，換裝後請更新實測值。':'');
    if(full)nightStatus.textContent='已套用完整無屬實測。可切換豪傑和 POW +100 比較減傷後整招傷害。';
  }
  $('nightUndo').addEventListener('click',()=>undoPreset.click());

  const dropMenus = new Map();
  const dropGear = StarroGearReference;
  function changeDropGear(changes,shadowMode=''){
    const values = loadoutSnapshot();
    values.damageUseGear = true;
    for(const row of frontProfiles){
      if(!Object.hasOwn(changes,row.name))continue;
      const id = changes[row.name];
      const prefix = row.equipment.id;
      values[prefix] = id ? frontReference.gear[id][0] : '';
      values[row.catalogId.id] = id;
      values[row.guideEnchants.id] = '';
      if(row.variant)values[row.variant.id] = row.name==='頭下' ? id : '';
      for(const card of row.cards)values[card.id] = '';
      for(const {select} of row.enchants)values[select.id] = '';
      values['damageRefine'+row.index] = String(dropGear.levels[id]??'');
      values['damageGrade'+row.index] = dropGear.gradeA.includes(id)?'A':'';
      if(row.name==='鞋子'){
        values.damageShoeGearActive=false;
        values.damageShoeAwakeningActive=false;
        values.damageLifeStarSoul='0';
      }
      if(row.name==='披肩')values.damageGeffenArmor='';
      if(row.name==='頭上'){
        values.damageGraceStone0=values.damageGraceStone1=false;
        values.damageGraceNebula='';
      }
    }
    if(shadowMode){
      values.nightShadowRolls=false;
      const magic = shadowMode==='magic';
      const pair = dropGear.doubles.slice(magic?2:0,magic?4:2);
      for(const [,label,slot] of [...pair,...dropGear.fortune]){
        const row=backSlots.find(item=>item.name===slot);
        for(const input of savedFields){
          if(input.id.startsWith(row.id))values[input.id]=input.type==='checkbox'?false:'';
        }
        values[row.id]=shadowMode==='none'?'':'+10 '+label;
        values[row.crystalType.id]='無';
        values[row.crystalLevel.id]='1';
      }
    }
    for(const {select,amount,slotName} of affixFields){
      if(Object.hasOwn(changes,slotName) || shadowMode && slotName.startsWith('影子'))values[select.id]=values[amount.id]='';
    }
    rememberPresetChange(values,false);
    finishRecommendation(values,'已更新掉寶裝，可使用「復原套用」恢復上次配裝。',null);
  }
  for(const [slot,ids] of Object.entries(dropGear.choices)){
    const row = frontProfiles.find(item=>item.name===slot);
    const select = document.createElement('select');
    select.id='damageDropChoice'+row.index;
    select.add(new Option('未裝備',''));
    for(const id of ids){
      const level = dropGear.levels[id];
      const prefix = level===undefined ? '' : '+'+level+(dropGear.gradeA.includes(id)?' A':'')+' ';
      select.add(new Option(prefix+frontReference.gear[id][0],id));
    }
    labeledControl($('damageDropChoices'),slot,select);
    dropMenus.set(row,select);
    select.addEventListener('change',()=>changeDropGear({[slot]:select.value}));
  }
  for(const full of [false,true]){
    $('damageDrop'+(full?'Full':'Main')).addEventListener('click',()=>{
      changeDropGear(Object.fromEntries(Object.entries(dropGear.choices)
        .filter(([name])=>full || name!=='盾牌').map(([name,ids])=>[name,ids[0]])),
        full ? type.value || skillMode() || 'physical' : '');
    });
  }
  const dropShadow=document.createElement('select');
  dropShadow.id='damageDropShadow';
  for(const [key,label] of [['none','未裝備'],['physical','雙重強運（物理）＋運氣提升'],['magic','雙重強運（魔法）＋運氣提升'],['custom','自訂配裝，詳見特殊裝備']]){
    const option=new Option(label,key);
    option.disabled=key==='custom';
    dropShadow.add(option);
  }
  labeledControl($('damageDropChoices'),'影子六件',dropShadow);
  dropShadow.addEventListener('change',()=>changeDropGear({},dropShadow.value));
  $('damageDropUndo').addEventListener('click',()=>{if(previousEquipment)undoPreset.click();});
  $('damageDropProc').addEventListener('change',()=>{
    $('damageShoeGearActive').checked=$('damageDropProc').checked;
    $('damageShoeGearActive').dispatchEvent(new Event('input',{bubbles:true}));
  });
  let lastDropView='';
  function renderDropGear(gear){
    const rows=[];
    let base=0,extra=0,temporary=0;
    const percent=n=>(n>=0?'+':'')+displayNumber.format(n)+'%';
    const selected=[];
    const shadowIds=new Set(backSlots.map(row=>selectedShadowEquipment(row).id));
    const allFortune=dropGear.fortune.every(([id])=>shadowIds.has(id));
    dropShadow.value=backSlots.every(row=>!row.equipment.value.trim()) ? 'none'
      : allFortune && shadowIds.has('1270164') && shadowIds.has('1270165') ? 'physical'
      : allFortune && shadowIds.has('1270166') && shadowIds.has('1270167') ? 'magic' : 'custom';
    for(const [row,select] of dropMenus){
      const id=frontItemId(row);
      selected.push([id,frontSpec(row.index,'Refine'),frontSpec(row.index,'Grade')]);
      const label=row.equipment.value;
      const known=dropGear.choices[row.name].includes(id);
      for(const option of select.options){
        const key=option.value, level=dropGear.levels[key];
        if(key!==id && level!==undefined){
          const text='+'+level+(dropGear.gradeA.includes(key)?' A ':' ')+frontReference.gear[key][0];
          if(option.textContent!==text)option.textContent=text;
        }
      }
      const old=select.querySelector('option[value="current"]');
      if(!known && label){
        const option=old || new Option('','current');
        if(!old){option.disabled=true;select.add(option);}
        option.textContent='目前裝備 · '+label;
        select.value='current';
      }else{
        old?.remove();
        select.value=known?id:'';
        if(known && dropGear.levels[id]!==undefined){
          const refine=frontSpec(row.index,'Refine'),grade=frontSpec(row.index,'Grade');
          select.selectedOptions[0].textContent='+'+(refine||0)+(grade?' '+grade:'')+' '+frontReference.gear[id][0];
        }
      }
    }
    const shoes = frontProfiles.find(row=>row.name==='鞋子');
    const proc = frontItemId(shoes)==='470330' && Number(frontSpec(shoes.index,'Refine'))>=13;
    $('damageDropProcLabel').hidden=!proc;
    $('damageDropProc').checked=proc && $('damageShoeGearActive').checked;
    for(const effect of gear.results){
      if(effect.name!=='掉寶率' || effect.note!=='已套用')continue;
      const {source,value}=effect;
      rows.push([source+(effect.temporary?'（變身）':''),percent(value)]);
      if(effect.temporary)temporary+=value;
      else if(effect.dropGroup==='extra')extra+=value;
      else base+=value;
    }
    const total=base+extra, current=total+temporary;
    const rate=1+current/100;
    const chance=$('damageDropChance');
    const estimate=!applyGear.checked?'繁星技能平衡已關閉，裝備效果暫停。'
      :!chance.validity.valid?'請填入 0～100 的掉落率。'
      :'目前倍率 ×'+rate.toFixed(2)+(chance.value===''?'':'，估計掉落率 '+displayCoefficient.format(Math.min(100,Number(chance.value)*rate))+'%');
    const vip=gear.buffs.vip.dropRate||0;
    const view=JSON.stringify([selected,rows,estimate,vip,applyGear.checked]);
    if(view===lastDropView)return;
    lastDropView=view;
    $('damageDropSummary').textContent='裝備 '+percent(current);
    $('damageDropBase').textContent=percent(base);
    $('damageDropExtra').textContent=percent(extra);
    $('damageDropTotal').textContent=percent(total);
    $('damageDropCurrent').textContent=percent(current);
    $('damageDropBuffs').textContent='變身 '+percent(temporary)+' · VIP '+percent(vip)+'（另列）';
    $('damageDropEstimate').textContent=estimate;
    if(!rows.length)rows.push(['目前無已套用的掉寶加成','+0%']);
    $('damageDropRows').replaceChildren(...rows.flatMap(([label,value])=>{
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=label;
      dd.textContent=value;
      return [dt,dd];
    }));
  }

  function readCharacterPlan(){
    const profile = charPoints.load();
    for(const [key,input] of statPlanInputs)input.value = profile[key] ?? charPoints.bounds(key).initial;
    updateCharacterPlan();
    previewRecommendation();
  }

  function initStatScreenshot(){
    const panel = $('damageStatScreenshot');
    const upload = $('damageStatCaptureFile');
    const apply = $('damageStatCaptureApply');
    const status = $('damageStatCaptureStatus');
    const preview = $('damageStatCapturePreview');
    let recognized;
    const label = key=>key==='level' ? 'Base Lv.' : key;
    async function read(file){
      if(!file || upload.disabled)return;
      upload.disabled = apply.disabled = true;
      preview.hidden = true;
      status.textContent = '正在辨識素質截圖…';
      recognized = null;
      try{
        const {stats,missing} = await StarroStatScreenshot.recognize(file,charPoints.bounds);
        const values = Object.entries(stats);
        if(!values.length){
          status.textContent = '未讀到素質。請依範例截取兩個視窗並保留完整文字。';
          return;
        }
        preview.replaceChildren(...values.map(([key,amount])=>{
          const cell = document.createElement('div');
          const name = document.createElement('dt');
          const value = document.createElement('dd');
          name.textContent = label(key);
          value.textContent = amount;
          cell.append(name,value);
          return cell;
        }));
        preview.hidden = false;
        recognized = stats;
        status.textContent = '辨識 '+values.length+'／13 欄。核對後可一鍵代入。'+
          (missing.length?' 待核對 '+missing.map(label).join('、')+'。':'');
        apply.disabled = false;
      }catch(error){
        status.textContent = '無法辨識這張截圖。'+error.message;
      }finally{
        upload.value = '';
        upload.disabled = false;
      }
    }
    upload.addEventListener('change',()=>read(upload.files[0]));
    panel.addEventListener('paste',event=>{
      const image = [...(event.clipboardData?.files || [])].find(file=>file.type.startsWith('image/'));
      if(!image)return;
      event.preventDefault();
      read(image);
    });
    apply.addEventListener('click',()=>{
      if(!recognized)return;
      charPoints.save(recognized);
      guideStatsBefore.value = '';
      readCharacterPlan();
      applyStatPlan.checked = characterPlan.valid;
      saveLoadout();
      renderDamage();
      status.textContent = '已代入 '+Object.keys(recognized).length+' 欄。'+
        (characterPlan.valid?'已套用角色配點。':'目前配點超出預算，請檢查辨識數值。');
      recognized = null;
      apply.disabled = true;
    });
  }

  function updateCharacterPlan(){
    const profile = Object.fromEntries([...statPlanInputs].map(([key,input]) => [key,input.value]));
    characterPlan = charPoints.summarize(profile);
    skillPanelStats = Object.fromEntries([...statPlanInputs].map(([key,input])=>[
      key==='level'?'BLV':key,value(input,key==='level'?NaN:charPoints.bounds(key).initial)
    ]));
    for(const [name,points] of [['Basic',characterPlan.basic],['Trait',characterPlan.trait]]){
      const summary = $('damagePlan'+name+'Summary');
      summary.textContent = '可用 '+displayNumber.format(points.available)+' 點 · 已用 '+displayNumber.format(points.used)+
        ' 點 · 剩餘 '+displayNumber.format(points.remaining)+' 點';
      summary.dataset.overBudget = String(points.remaining<0);
    }
  }

  function allocatedCharacterStats(){
    const validFields = characterPlan.validFields && [...statPlanInputs.values()].every(input => input.validity.valid);
    const active = applyStatPlan.checked && validFields && characterPlan.valid;
    $('damageStatPlanPanelHint').hidden = !active;
    $('damageStatPlanStatus').textContent = !validFields ? '請輸入有效的等級與素質整數。'
      : !characterPlan.valid ? '配點超過可用點數，請先調整。'
      : active ? '已套用配點。' : '';
    return active ? characterPlan.stats : null;
  }

  function renderRunes(){
    let count = 0;
    for(const {selected,level,effect} of runeRows){
      level.hidden = effect.hidden = !selected.checked;
      if(selected.checked)count++;
    }
    $('damageRuneSummary').textContent = count ? '符文（已選 '+count+' 套）' : '符文';
  }

  function refreshCollection(){
    const items = collectionSimulation.collectionItems(ITEMS,window.StarroConfig?.get('features.catalog.items',[]));
    const selected = collectionSimulation.loadSelection();
    selectedCollections = applyCollection.checked ? selected : new Set();
    const {count,entries,conditions} = collectionSimulation.calculate(items,selected);
    collectionTotals = new Map(applyCollection.checked ? entries : []);
    $('damageCollectionSummary').textContent = applyCollection.checked
      ? '收藏能力（已勾選 '+count+' 項）' : '收藏能力（暫停套用）';
    const effects = $('damageCollectionEffects');
    effects.replaceChildren();
    for(const [name,value] of entries){
      const term = document.createElement('dt');
      term.textContent = name.endsWith('%') ? name.slice(0,-1) : name;
      const amount = document.createElement('dd');
      amount.textContent = displayEffect.format(value)+(name.endsWith('%') ? '%' : '');
      effects.append(term,amount);
    }
    const pending = conditions.filter(item=>!criticalCollections.some(({key})=>key.split('|')[2]===item.name));
    $('damageCollectionNotes').textContent = count
      ? '試算採用與目前公式相符的直接能力。'+(pending.length ? '另有 '+pending.length+' 組條件效果待手動確認。' : '')
      : '可到收藏專區勾選收藏。';
    renderDamage();
  }

  function appendTotal(list,key,label,amount,unit = '',formatter=displayNumber){
    const name = document.createElement('dt');
    name.textContent = label;
    const value = document.createElement('dd');
    value.dataset.bonusKey = key;
    value.textContent = Number.isFinite(amount) ? formatter.format(amount)+unit : '—';
    list.append(name,value);
  }

  function renderTraitPanel(stats){
    const preview = characterPlan.valid && statPlanInputs.get('level').validity.valid
      ? charPoints.traitPanel(characterPlan.stats,stats) : null;
    $('damageTraitPanel').hidden = !preview;
    const list = $('damageTraitValues');
    list.replaceChildren();
    for(const [key,bonus] of Object.entries(preview ?? {}))appendTotal(list,key,key,bonus);
    for(const key of characterStatKeys){
      const effective = $('damagePlanEffective-'+key);
      effective.hidden = !preview || !stats[key];
      if(!effective.hidden){
        effective.textContent = (applyStatPlan.checked?'含加成 ':'預覽含加成 ')+displayNumber.format(characterPlan.stats[key]+stats[key])+
          '（'+displayEffect.format(stats[key])+'）';
      }
    }
    return preview;
  }

  function loadoutAffixEffect(field,{petEquipment,wrongPet,proposed}){
    const key = proposed?.[field.select.id] ?? field.select.value;
    const raw = proposed?.[field.amount.id] ?? field.amount.value;
    if(!key || field.fixed && raw==='')return null;
    const item = field.options.get(key);
    const name = item?.name ?? key;
    const hasAmount = Number.isFinite(item?.min);
    const amount = hasAmount ? Object.hasOwn(proposed || {},field.amount.id)
      ? raw==='' ? NaN : Number(raw) : value(field.amount,NaN) : null;
    const weaponFamily = proposed?.frontSlot4 ?? $('frontSlot4').value;
    const blocked = !item ? '詞池待核對'
      : hasAmount && !Number.isFinite(amount) ? '數值待修正'
      : key.startsWith('67310:') && !['神話','懺悔','善惡'].includes(weaponFamily) ? '適用神話 LT、懺悔或善惡武器'
      : field.source==='frontArmor' && !frontReference.families[proposed?.frontSlot3 ?? $('frontSlot3').value]?.includes(proposed?.frontVariant3 ?? $('frontVariant3').value) ? '需選擇龍甲或凱薩型號'
      : field.source==='frontCape' && (proposed?.frontVariant6 ?? $('frontVariant6').value)!=='480312' ? '需時光超越者斗篷-LT'
      : field.source==='pet' && !petEquipment ? '先選擇寵物裝備'
      : field.source==='pet' && wrongPet ? '所選寵物與裝備不相符' : '';
    const ruleName = field.source==='frontWeapon' && field.number>=4 ? '武器第 '+field.number+' 詞最終傷害' : name;
    const amountWithSign = item?.effect==='減少' && Number.isFinite(amount) ? -amount : amount;
    return {source:field.slotName+' 第 '+field.number+' 詞',name,ruleName,value:amountWithSign,unit:item?.unit,description:item?.effect,blocked};
  }

  function loadoutEffects(mode,range,detailed,allocated,attackElement,target){
    const effects = [];
    const records = [];
    const huajinSlots = new Set();
    const petId = $('damagePetSelection').value;
    const petName = petId==='custom' ? $('damagePetName').value.trim() : '';
    const petEquipment = $('damagePetEquipment').value;
    const petLevel = Number($('damagePetLevel').value);
    const petRefine = value($('damagePetRefine'),NaN);
    const intimacy = $('damagePetIntimacy');
    const baseLevel = allocated?.BLV ?? (detailed && mode==='physical'
      ? value($('detail-BLV'),skillPanelStats.BLV) : skillPanelStats.BLV);
    const petData = StarroDamageLoadout.petEffects(petId,{
      baseLevel,
      baseVit:allocated?.VIT ?? value($('damagePetVit'))
    });
    const equipmentInfo = StarroDamageLoadout.petGearInfo(petEquipment);
    const wrongPet = Boolean(equipmentInfo && petData && equipmentInfo.owner.id!==petId);
    $('damagePetNameField').hidden = petId!=='custom';
    $('damagePetVitField').hidden = petId!=='9163' || Boolean(allocated);
    $('damagePetInfo').hidden = !petData;
    $('damagePetInfo').textContent = petData ? '編號 '+petId+'・'+petData.description.join('。')+'。' : '';
    if(petData){
      records.push(petData.pet.name+'・寵物等級 +'+petLevel+'・'+petData.description[0]);
      effects.push(...petData.effects.map(effect => ({...effect,source:petData.pet.name})));
    }else if(petId==='custom'){
      records.push('寵物・'+(petName || '自訂寵物')+'（等級 +'+petLevel+'、能力待確認）');
    }
    if(petEquipment){
      const name = petEquipment+(equipmentInfo?'（編號 '+equipmentInfo.id+'）':'')+'・'+
        intimacy.selectedOptions[0].textContent+'・寵物等級 +'+petLevel+
        (Number.isFinite(petRefine) ? '・精煉 +'+petRefine : '・精煉待修正');
      const petEffects = StarroDamageLoadout.petGearEffects(petEquipment,{intimacy:intimacy.value,level:petLevel,refine:petRefine});
      records.push(name+(wrongPet ? '（適用 '+equipmentInfo.owner.name+'）' : petEffects ? '' : '（基礎能力待確認）'));
      if(petEffects && !wrongPet)effects.push(...petEffects.map(effect => ({...effect,source:petEquipment})));
    }
    const stoneSlots = [...costumeSlots.map((name,index) => [name,'damageCostume'+index+'UrStone']),['寵物裝備','damagePetUrStone']];
    const bonuses = new Map();
    const addStone=(key,n)=>bonuses.set(key,(bonuses.get(key)||0)+n);
    const commonSeen=new Set();
    const critStones = [];
    const critBooks = affixFields.filter(isCriticalBook);
    const ur2Selections = [];
    for(const [name,id] of stoneSlots){
      const el=$(id), stone=el.value, data=commonStones.get(stone);
      const ur2=ur2Stones.get(stone);
      el.proc.parentElement.hidden=stone!=='魔法爆發石';
      el.stacks.parentElement.hidden=!ur2?.maxStacks;
      el.stacks.max=ur2?.maxStacks ?? '';
      el.stoneInfo.textContent='';
      el.stoneSummary.hidden = !stone;
      el.stoneSummary.textContent = stone ? '・'+stone+' Lv.3' : '';
      const petIssue = id==='damagePetUrStone' ? wrongPet ? '寵物與裝備不符' : !petEquipment ? '請先選擇寵物裝備' : '' : '';
      if(ur2){
        ur2Selections.push({el,name,stone,ur2,petIssue});
        continue;
      }
      if(!data){
        if(stone){
          const note = ['數值與觸發效果待確認',petIssue].filter(Boolean).join('，');
          el.stoneInfo.textContent = note;
          records.push(name+'・'+stone+' Lv.3（'+note+'）');
        }
        continue;
      }
      const [code,desc,kind,area]=data;
      let note='已套用';
      if(!applyGear.checked)note='暫停套用';
      else if(petIssue)note=petIssue;
      else if(kind && mode!==kind)note=kind==='magic'?'限魔法':'限物理';
      else if(area && area!==$('damageAttackArea').value)note=area==='area'?'限範圍':'限單體';
      else if(commonSeen.has(stone))note='同名疊加待確認，試算先計一顆';
      else if(area)addStone('stoneFinal',90);
      else if(code===64535){
        if($('damageAttackPosition').value==='back')addStone('backFinal',150);
        else note='限背面';
      }else if(code===64546)addStone('element',90);
      else if(code===64534)addStone('全技能冷卻秒',cooldownStoneAdjustment);
      else if(code===64527){addStone('elementMagic',45);addStone('race',30);}
      else if(code===64519){
        if(el.proc.value==='on')addStone('elementMagic',150);
        else note='未觸發';
      }else if(criticalStones.has(stone)){
        critStones.push({el,name,stone,code,desc});
        continue;
      }else note='不影響單次傷害';
      if(note==='已套用')commonSeen.add(stone);
      el.stoneInfo.textContent='#'+code+' '+desc+'（'+note+'）';
      records.push(name+'・'+stone+' Lv.3（'+note+'）');
    }
    // 兩種石頭互斥。完整爆傷優先，C.RATE 只算一顆，結果不受插槽順序影響。
    const winner = critStones.find(item=>criticalStones.get(item.stone)==='crit') || critStones[0];
    if(winner)addStone('crate',30);
    if($('festivalStone').checked){
      for(const [name,value,unit=''] of festivalEffects)effects.push({name,value,unit,source:'競標頭上 RO 慶典頂級石'});
    }
    const requiredDefenses = new Set([mode==='magic' ? 'MDEF' : 'DEF']);
    for(const field of affixFields){
      if(critBooks.includes(field))continue;
      const effect = loadoutAffixEffect(field,{petEquipment,wrongPet});
      if(!effect)continue;
      if(!effect.blocked && STARRO_HUAJIN_AFFIXES[field.source])huajinSlots.add(field.slotName);
      effects.push(field.source.startsWith('front') ? {...effect,affixSlot:field.slotName} : effect);
    }
    for(const {selected,levelSelect,set,series} of runeRows){
      if(!selected.checked)continue;
      const name = set.name+' +'+levelSelect.value;
      if(series==='極限塔'){
        records.push(name+'・效果層數待確認');
        continue;
      }
      const rune = StarroDamageLoadout.runeEffects(set,Number(levelSelect.value));
      effects.push(...rune.effects.map(effect => ({...effect,source:name})));
      if(rune.pending.length)records.push(name+'・'+rune.pending.join('；')+'（條件效果）');
      if(!rune.effects.length&&!rune.pending.length)records.push(name);
    }
    const frontStart = effects.length;
    const groups = [];
    const weapon = selectedFrontEffects(records,effects,{baseLevel,allocated,mode,groups});
    const affixes = new Map();
    for(const effect of effects){
      const slot = effect.affixSlot;
      if(!slot)continue;
      if(!affixes.has(slot)){
        const item = groups.find(entry=>entry.slot===slot);
        affixes.set(slot,statusView.group(groups,item?.id,slot+'詞條',item?.title || '自訂詞條'));
      }
      const name = effect.source.slice(slot.length).trim()+' · '+effect.name;
      effect.statusRow = statusView.declared(affixes.get(slot),{...effect,name},{},effect.blocked);
    }
    const frontEnd = effects.length;
    let gradeTotal = 0;
    const advancedSelections = [];
    const crystalPoints = {};
    const pointKeys = {PATK:'patk',SMATK:'smatk',CRATE:'crate'};
    let shadowJroCount = 0;
    shadowGearEffects(effects,groups);
    for(const row of backSlots){
      const {name,id,enchants,crystalType,crystalLevel} = row;
      const item = $(id).value.trim();
      const grade = $(id+'Grade').value;
      const {id:itemId,refine,item:shadowItem} = selectedShadowEquipment(row);
      if(shadowItem && jroItemKey(shadowItem[0]).startsWith('(JRO)'))shadowJroCount++;
      const huajin = huajinEquipmentEffects(itemId,refine);
      gradeTotal += StarroDamageLoadout.shadowGrades.get(grade)||0;
      if(huajin || /華麗金屬|華金/.test(item))huajinSlots.add(name);
      if(item || grade)records.push(name+'・'+[item,grade&&grade+' 級'].filter(Boolean).join(' ')+
        (nightShadowNames[name]===item && hasNightPair() && weapon.nightPair ? '（套用夜行使實測組合）' : huajin ? '（繁星道具說明）' : Object.hasOwn(dropGear.shadow,itemId)?'（精煉 +'+Math.min(refine,10)+'）' : /^\+\d+ /.test(item) ? '（裝備基礎能力待確認）' : ''));
      if(huajin){
        effects.push(...huajin.effects.map(effect=>({...effect,source:name+'華金本體'})));
        if(huajin.note)records.push(name+'・'+huajin.note);
      }
      const crystal = refreshShadowDetails(row);
      if(crystal){
        effects.push({...crystal,source:name+'第 4 洞 '+crystalType.value+' Lv.'+crystalLevel.value});
        const key = pointKeys[crystal.name];
        if(key && applyGear.checked)crystalPoints[key] = (crystalPoints[key]||0)+crystal.value;
      }
      row.enchantGradeInfo.hidden = !enchants[0].select.value;
      row.enchantGradeInfo.textContent = row.enchantGradeInfo.hidden ? ''
        : grade ? '目前 '+grade+' 級・繁星階級追加值待確認' : '請選此件影子裝備的評級，以核對階級追加值';
      for(const {hole,select,custom} of enchants){
        const source = name+'第 '+hole+' 洞';
        if(advancedShadowCrystals.has(select.value)){
          advancedSelections.push({slot:id,source,id:select.value,grade});
          continue;
        }
        if(select.value==='custom' && custom.value.trim()){
          records.push(source+'・'+custom.value.trim()+'（'+(grade ? grade+' 級・' : '')+'繁星效果待確認）');
        }
        const enchant = shadowEnchantReference.enchants[select.value];
        if(!enchant)continue;
        const [label,values,notes] = enchant;
        records.push(source+'・'+label+'（台版公開資料）');
        for(const [name,value,unit,requirements] of values){
          effects.push({source:source+' '+label,name,value,unit,blocked:requirements?'附魔條件待核對':''});
        }
        if(notes.length)records.push(source+' '+label+'・'+notes.join(' ・ ')+'（條件待核對）');
      }
    }
    effects.push(...shadowCrystalEffects(advancedSelections));
    $('damageShadowGradeTotal').textContent = gradeTotal;
    crystalScalingEffects(effects,records);
    const linked = StarroDamageLoadout.shadowCollectionEffects(selectedCollections,{gradeTotal,huajinCount:huajinSlots.size});
    linked.push(...guildEffects);
    const star = starSealBonuses.find(([id])=>id===$('damageStarSealProc').value);
    if(star){
      const [id,source,weapon,name] = star;
      if(selectedCollections.has('特殊收藏|'+id+'|'+source))linked.push({source:'收藏・'+source+'（'+weapon+'觸發）',name,value:50,unit:'%'});
      else records.push(source+'（請先勾選並套用該收藏）');
    }
    const evaluate = (equipmentEffects,equippedWeapon,report=false,trial)=>{
      const weapon = applyGear.checked ? equippedWeapon : {};
      const critical = loadoutCritical({
        requested:manualCritical,skill:selectedSkill.skill,noon:$('damageNoon').checked,
        weaponType:catalogEquipment.get(weapon.id)?.weaponType,
        stones:critStones.map(item=>item.stone),
        books:applyGear.checked ? critBooks.map(f=>f.select.value) : [],
        collections:selectedCollections,jroCount:applyGear.checked ? weapon.jroCount+shadowJroCount : 0
      });
      const totals = new Map(bonuses);
      const seen = new Set(commonSeen);
      for(const {el,name,stone,ur2,petIssue} of ur2Selections){
        const {defense,key,stackable} = ur2;
        let note = !applyGear.checked ? '暫停套用' : petIssue;
        if(!note){
          if(defense && ur2.mode===mode)requiredDefenses.add(defense);
          const result = ur2StoneEffect(ur2,{
            mode,range,critical:critical.active,
            defense:defense ? value($('damageTarget'+defense),defaultTargetDefense) : undefined,
            stacks:value(el.stacks,NaN)
          });
          note = result.note || (!stackable && seen.has(stone) ? '同名疊加待確認，試算先計一顆' : '');
          if(!note){
            if(!stackable)seen.add(stone);
            totals.set(key,(totals.get(key)||0)+result.amount);
            note = key==='recastChance' ? '再施放機率 60%，另計期望傷害'
              : key==='element' ? '已套用 +50%，命中相剋另依目標屬性計算'
              : '已套用 '+displayEffect.format(result.amount)+'%';
          }
        }
        if(!report)continue;
        el.stoneInfo.textContent = '#'+ur2.id+' '+ur2.description+'（'+note+'）';
        records.push(name+'・'+stone+' Lv.3（'+note+'）');
      }
      const context = {
        mode,attackRange:range,rank:target.rank,position:$('damageAttackPosition').value,
        area:$('damageAttackArea').value,element:target.element,race:target.race,size:target.size,
        attackElement,critical:critical.active
      };
      const gearEffects = applyGear.checked ? equipmentEffects : equipmentEffects.map(effect=>({...effect,blocked:'暫停套用'}));
      const result = StarroDamageLoadout.evaluateEffects([...gearEffects,...linked],context);
      const buffs = readBattleBuffs(result,context,{
        trial,plan:allocated,baseLevel,dex:value($('damageCastDex'),value($('detail-DEX'),skillPanelStats.DEX)),agi:value($('damageBaseAgi'),null)
      });
      if(result.panel.has('nonStackingFixedCast')){
        result.panel.set('固定詠唱%',Math.min(result.panel.get('固定詠唱%')||0,result.panel.get('nonStackingFixedCast')));
      }
      for(const [key,n] of totals)result.panel.set(key,(result.panel.get(key)||0)+n);
      const {id,refine,grade,hasAttachments} = weapon;
      const plainSteelStaff = id==='640011' && Number(refine)===0 && !grade && !hasAttachments &&
        !equipmentEffects.some(effect=>effect.affixSlot==='武器');
      const calibratedUpperBonus = plainSteelStaff ? 117
        : id==='640036' && Number(refine)===20 && grade==='SS' ? 577 : null;
      const nightFlat=weapon.night ? gearEffects.reduce((sum,e)=>
        !e.blocked && e.affixSlot && e.name==='ATK' && e.unit==='' && Number.isFinite(e.value)?sum+e.value:sum,0) : 0;
      return {...result,nightFlat,buffs,crystalPoints,critical,elementCounterActive:seen.has('屬性克制石'),
        cooldownStoneActive:seen.has('冷卻石'),weapon,calibratedUpperBonus};
    };
    const result = evaluate(effects,weapon,true);
    for(const item of critStones){
      const {el,name,stone,code,desc} = item;
      const note = item!==winner ? '效果互斥，僅計一顆'
        : 'C.RATE +30 已套用，'+(result.critical.formula==='crit'?'採完整爆傷':'採技爆');
      el.stoneInfo.textContent='#'+code+' '+desc+'（'+note+'）';
      records.push(name+'・'+stone+' Lv.3（'+note+'）');
    }
    for(const field of critBooks){
      const note = !applyGear.checked ? '暫停套用' :
        result.critical.formula==='crit' ? '採完整爆傷，不疊加' : '採技爆，不疊加';
      records.push(field.slotName+' 第 5 詞・'+field.select.value+'（'+note+'）');
    }
    for(const defense of ['DEF','MDEF'])$('damageTarget'+defense).parentElement.hidden=!requiredDefenses.has(defense);
    for(const {slot,value,note} of result.results){
      if(!slot)continue;
      const row = backSlots.find(row => row.id===slot);
      if(!row)continue;
      const grade = $(slot+'Grade').value;
      row.enchantGradeInfo.textContent = Number.isFinite(value)
        ? grade+' 級・'+displayEffect.format(value)+'%・'+note : note;
    }
    return {...result,groups,records,trial:selection=>evaluate(effects,weapon,false,selection),project(projection,replacedSlot){
      const replacement = [];
      const projectedWeapon = selectedFrontEffects([],replacement,{baseLevel,allocated,mode,projection});
      const projectedEffects = effects.slice(0,frontStart).filter(effect=>effect.affixSlot!==replacedSlot);
      return evaluate([...projectedEffects,...replacement,...effects.slice(frontEnd)],projectedWeapon);
    }};
  }

  function renderLoadoutSummary({results,records}){
    const entries = results.map(({source,name,value,unit='',description,note,statusRow,jroRank}) =>
      source+'・'+name+(Number.isFinite(value)?' '+displayEffect.format(value)+unit:'')+
      (jroRank ? ' → 全階級物理傷害' : '')+
      (note==='效果記錄' && description && description!==name ? '・'+description : '')+
      '（'+(statusRow?.status==='blocked' && (note==='已套用'||note==='角色素質') ? '條件未達，'+statusRow.reason : note)+'）'
    ).concat(records);
    $('damageLoadoutSummary').textContent = '所選項目與套用明細（'+entries.length+' 筆）';
    $('damageLoadoutEffects').replaceChildren(...entries.map(text => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
  }

  function skillBonuses(gearStats,{panelSPL}){
    const stats = new Map(collectionTotals);
    for(const [key,value] of gearStats)stats.set(key,(stats.get(key)||0)+value);
    const bonuses = Object.fromEntries([...characterStatKeys,...resourceStatKeys,'技能終傷%']
      .map(key => [key,collectionSimulation.statBonus(key,stats)]));
    // The measured total is for skill scaling only. Keep the allocation and derived S.MATK separate.
    bonuses.panelSPL = panelSPL;
    return bonuses;
  }

  function updateSkillBonuses(bonuses,allocated,{skillEnergy='',balanceRequirement}){
    if(allocated!==skillCalculator.allocatedStats || skillEnergy!==skillCalculator.weaponSkillEnergy ||
      balanceRequirement!==skillCalculator.balanceRequirement ||
      Object.entries(bonuses).some(([key,value]) => value!==skillCalculator.additionalBonuses?.[key])){
      skillCalculator.allocatedStats = allocated;
      skillCalculator.additionalBonuses = bonuses;
      skillCalculator.weaponSkillEnergy = skillEnergy;
      skillCalculator.balanceRequirement = balanceRequirement;
      updatingSkillBonuses = true;
      try{skillCalculator.dispatchEvent(new Event('starro-skill-bonuses-change'));}
      finally{updatingSkillBonuses = false;}
    }
  }

  function value(input, empty = 0){
    if(input.value==='')return empty;
    return input.validity.valid ? Number(input.value) : NaN;
  }

  function renderVipBenefits(vip){
    const {tiers,all,resource,atk,refine,experience,dropRate,quests,merchant,instance,idle,buffs} = vip;
    $('damageVipServices').hidden = !tiers.length;
    if(!tiers.length){
      $('damageVipTotals').textContent = '';
      return;
    }
    $('damageVipTotals').textContent = [
      '全基本素質 +'+all,
      resource && 'MaxHP／MaxSP 各 +'+resource+'%',
      atk && 'ATK／MATK 各 +'+atk+'%',
      refine && '精煉成功率 +'+refine+'%'
    ].filter(Boolean).join(' · ');
    const storage = tiers.some(tier=>tier.storage===Infinity) ? '隨身倉庫無限次' : '隨身倉庫 '+tiers
      .map(tier=>tier.name+' '+tier.storage+' 次／日').join('、');
    $('damageVipPerks').textContent = [
      '額外經驗 +'+experience+'%', '掉寶率 +'+dropRate+'%',
      '額外狩獵與收集任務取最高 '+quests+' 次', '低買／高賣 Lv.'+merchant,
      '副本點數 +'+instance+'%', idle && '掛機點數 '+idle+' 點／10 分鐘', storage
    ].filter(Boolean).join(' · ');
    const hasDiamond = tiers.some(tier=>tier.key==='diamond');
    const extras = [
      tiers.some(tier=>tier.key!=='copper') && '隨身雜物商店',
      tiers.some(tier=>tier.key==='gold' || tier.key==='diamond') && '隨身記憶販售',
      hasDiamond && '負重量 +3,000、回城補滿 AP、呆呆直接領取、25% 機率掉落雜物數量 +1',
      hasDiamond && '每日打卡另領超越掉寶率倍增糖（1 小時）×1、副本掃蕩券 ×5、高級副本掃蕩券 ×2'
    ].filter(Boolean);
    $('damageVipExtras').textContent = extras.join(' · ');
    $('damageVipExtras').hidden = !extras.length;
    $('damageVipBuffs').textContent = '隨身 Buff｜'+buffs.join('、');
  }

  function readBattleAspd(buffs,front){
    const {stats} = buffs;
    const measured = value($('damageMeasuredAspd'),null);
    const base = value($('damageBaseAspd'),null);
    const weapon = front.find(row=>row.name==='武器');
    const ranged = /弓|鞭|樂器|手槍|步槍|機槍|霰彈|榴彈/.test(weapon.variant?.selectedOptions?.[0]?.textContent || frontItem(weapon)?.[0] || weapon.equipment.value);
    return StarroDamageLoadout.buffedAspd({base,measured,agi:stats.AGI,dex:stats.DEX,ranged,
      agiGain:buffs.agi,dexGain:buffs.dex,potion:buffs.potion,delay:buffs.delay,flat:buffs.researchAspd});
  }

  function renderBattleBuffs(buffs,aspd){
    const {stats,desired,speedPotion,panel,vip,points} = buffs;
    renderVipBenefits(vip);
    const usingVip=$('damageUseVipBuffs').checked;
    const vipStatus=$('damageVipSupportStatus');
    vipStatus.textContent=!vip.buffs.length ? '請先在「VIP 疊加」選擇持有的卡片。' :
      (usingVip?'已套用':'可施放')+' '+vip.buffs.length+' 招 · '+vip.buffs.join('、');
    const npcStatus=$('damageNpcStatus');
    const npc=StarroDamageLoadout.npcBuffLevels;
    const shared=supportSkills.filter(([key,name])=>npc[key] && (points.levels[key] || usingVip && vip.buffs.includes(name)));
    npcStatus.textContent=$('damageUseNpcBuffs').checked
      ? '已套用 7 招 · ATK、MATK +25 · STR、INT、DEX +10 · AGI +12 · HIT +20 · HP +500 · 攻擊後延遲 -10%'+
        (shared.length?'。重複技能只計一次，包含'+shared.map(([,name])=>name).join('、'):'')
      : '';
    renderPointBuffs(points);
    renderResearch();
    $('damageSpeedPotionStatus').textContent = speedPotion ? '目前套用 '+potionNames[speedPotion]+'。'
      : desired ? '目前職業或等級無法使用這瓶攻速藥水。' : '';
    $('damageSupportStatus').textContent = [
      ['固定詠唱%','固定詠唱','%'],['變動詠唱%','變動詠唱','%'],['技能後延遲%','共同延遲','%'],
      ['FLEE','FLEE',''],['DEF','DEF',''],['SP自然恢復速度%','SP 自然恢復速度','%']
    ].filter(([key])=>panel.get(key)).map(([key,label,unit])=>label+' '+displayEffect.format(panel.get(key))+unit).join(' · ');
    const measured = value($('damageMeasuredAspd'),null);
    const source = Number.isFinite(measured) ? '實測' : '估算';
    const difference = aspd===null ? null : 193-(source==='估算' ? Math.floor(aspd) : aspd);
    $('damageAspdStatus').textContent = aspd===null ? '填入面板 ASPD 以檢查 193 門檻。'
      : source+' ASPD '+displayNumber.format(source==='估算'?Math.floor(aspd):aspd)+
        (difference<=0 ? ' · 已達 193' : ' · 距 193 還差 '+displayNumber.format(difference))+
        (source==='估算' && !Number.isFinite(stats.AGI) ? ' · 可補填 AGI 以納入素質效果' : '');
  }

  function renderResearch(){
    const {effects,unknown,learned,saved,error,buffDiscount} = research;
    $('damageResearchStatus').textContent = error ? '科技存檔無法讀取。可到科技區還原或匯入備份。' :
      saved ? ['已保存 '+learned+' 項科技',applyResearch.checked?'已啟用科技試算':'目前暫停套用',
        buffDiscount && '輔助科技減少 Buff 消耗 '+buffDiscount+'%',
        unknown.length && unknown.length+' 項等級效果待補'].filter(Boolean).join(' · ') : '請先在科技區保存目前科技。';
    $('damageResearchSummary').textContent = '科技能力（'+effects.length+' 筆）';
    const rows = effects.map(({source,name,value,unit})=>source+'・'+name+' '+displayEffect.format(value)+unit);
    if(unknown.length)rows.push('效果待補｜'+unknown.join('、'));
    $('damageResearchEffects').replaceChildren(...rows.map(text=>{
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
  }

  function renderPointBuffs({budget,spent,overBudget,remaining,choices,discount,mode}){
    const manual=choices.filter(choice=>!choice.automatic);
    const full=manual.length>=pointBuffs.maxChoices;
    const manualIds=new Set(manual.map(choice=>choice.id));
    for(const {entry,toggle} of pointBuffControls){
      if(toggle.checked && !manualIds.has(entry.id))toggle.checked=false;
      toggle.disabled=full && !toggle.checked;
    }
    const roles={physical:'物理',magic:'魔法'};
    const selectedVip=vipControls.filter(({toggle})=>toggle.checked).map(({key})=>pointBuffs.tierNames[key]||'VIP鑽卡');
    $('damagePointSummary').textContent='已選 '+choices.length+'／'+pointBuffs.maxChoices+' 招 · '+(selectedVip.join('、')||'無 VIP')+' · '+(roles[mode]||'通用');
    const list=$('damagePointSelection');
    list.replaceChildren();
    if(!choices.length)list.textContent='尚未選擇技能';
    for(const choice of choices){
      const {toggle}=pointBuffControls.find(({entry})=>entry.id===choice.id);
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('aria-label','取消 '+choice.name);
      const icon=toggle.parentElement.querySelector('.point-buff-icon').cloneNode(true);
      const image=icon.querySelector('img');
      if(image)image.onerror=()=>{icon.textContent=choice.name[0];};
      const text=document.createElement('span');
      const line=document.createElement('small');
      const reason=choice.conflict?'靈魂互斥':!choice.eligible?'未達資格':overBudget?'超額暫停':choice.infoOnly?'僅供參考':'';
      line.textContent=[choice.price+' 點',reason,choice.automatic?'自動':''].filter(Boolean).join(' · ');
      const tag=document.createElement('small');
      tag.dataset.extra=choice.id;
      tag.hidden=true;
      tag.textContent='補位';
      text.append(choice.name,line);
      button.append(icon,text,tag,'×');
      button.addEventListener('click',()=>{
        manualPoints();
        for(const {entry,toggle} of pointBuffControls){
          toggle.checked=entry.id!==choice.id && choices.some(row=>row.id===entry.id);
        }
        saveLoadout();
        renderDamage();
      });
      list.append(button);
    }
    let missing = 0;
    let locked = 0;
    const byId = new Map(choices.map(choice=>[choice.id,choice]));
    for(const {entry,custom,status} of pointBuffControls){
      const choice = byId.get(entry.id);
      status.hidden = !choice;
      if(custom)custom.parentElement.hidden = !choice?.eligible;
      if(!choice)continue;
      if(!choice.eligible){
        locked++;
        status.textContent = choice.conflict ? '靈魂效果互斥，已優先套用'+choice.conflict : '未達使用條件';
      }else if(!Number.isFinite(choice.price)){
        missing++;
        status.textContent = entry.id===61 ? '消耗待補，勾選即按遊戲中已啟用處理。' : '消耗待補，尚未納入試算';
      }else{
        status.textContent = (choice.automatic ? '科技自動補入 · ' : '')+'已知消耗 '+choice.price+' 點';
      }
    }
    $('damageAutoPointBuffsField').hidden = !discount || autoPoints.checked;
    $('damageApplyPointSuggestions').textContent=selectedVip.length?'重新試算最高傷害':'試算一般技能';
    const automatic = choices.filter(choice=>choice.automatic).map(choice=>choice.name);
    $('damagePointBuffStatus').textContent = [
      '已知消耗 '+spent+'／'+budget+' 點',
      overBudget ? '超出 '+(-remaining)+' 點，所選右上角 Buff 暫停套用' : '剩餘 '+remaining+' 點',
      missing && missing+' 項消耗待補', locked && locked+' 項未達使用條件',
      discount && '輔助科技節省 '+discount+'%', automatic.length && '自動補入 '+automatic.join('、')
    ].filter(Boolean).join(' · ');
  }

  function castTiming(panel){
    // Renewal skill_db.yml 2565 and 5405 have no variable cast time.
    const watch=selectedSkill.skill==='夜裡的警惕';
    const noVariable=watch || selectedSkill.skill==='圓桌舞蹈';
    const fixedBase = value($('damageBaseFixedCast'),watch ? 1.5 : 0);
    const afterBase = value($('damageBaseAfterCast'),noVariable ? 1 : 0);
    const fixed = Math.max(0,fixedBase+(panel.get('固定詠唱秒')||0))*
      remainingFactor(Math.min(100,-(panel.get('固定詠唱%')||0)));
    const after = afterBase*remainingFactor(Math.min(100,-(panel.get('技能後延遲%')||0)));
    return {fixed,after,noVariable,cycle:value($('damageCastCycle'),null)};
  }

  function comparisonItems(row){
    if(row.name==='頭下')return lowerHeadgearChoices;
    const families = frontEquipmentChoices[row.name] ?? [row.name];
    const ids = families.flatMap(family=>frontModel(row.name,family,'').ids);
    ids.push(...(StarroGearReference.choices[row.name]||[]));
    if(row.name==='鞋子')ids.push(...Object.keys(shoeEnchants.itemFamilies));
    for(const preset of Object.values(recommendations).flat())ids.push(preset.front[row.name]?.id);
    if(catalogEquipment.size){
      for(const id of Object.keys(frontReference.gear)){
        if(catalogEquipment.get(id)?.slots.includes(row.name))ids.push(id);
      }
    }
    const job = equipmentJob();
    return [...new Set(ids)].filter(id=>frontReference.gear[id] && isDamageSelectable(id,frontReference.gear[id][0]) &&
      (!frontReference.gear[id][2].jobs || frontReference.gear[id][2].jobs.includes(job)) &&
      (!weaponFamilies.has(id) || weaponReference.byJob[job]?.[weaponFamilies.get(id)]?.includes(id)) &&
      (!frontReference.gear[id][2].job || frontReference.gear[id][2].job===job) &&
      (!lifeCycle.boots[id] || lifeCycle.boots[id].jobs.includes(job)) &&
      (!frontReference.convictionHeads[id] || frontReference.convictionByJob[job]?.includes(id)));
  }

  function syncComparisonItems(row){
    const ids = row ? comparisonItems(row) : [];
    const currentLabel = row ? '目前裝備｜'+(frontItem(row)?.[0] || row.equipment.value || '未裝備') : '';
    const choices = row ? ['', 'current', ...ids] : [''];
    for(const side of comparisonSides){
      const {item,refine,grade,usage} = side;
      if(item.options.length!==choices.length || choices.some((id,n)=>item.options[n].value!==id) ||
        (item.options[1]?.textContent || '')!==currentLabel){
        const previous = item.value;
        frontOptions(item,'選擇裝備',ids,frontReference.gear,'',frontReference.capeUsage);
        if(row)item.add(new Option(currentLabel,'current'),1);
        item.value = choices.includes(previous) ? previous : '';
      }
      item.disabled = !row;
      const fixed = !item.value || item.value==='current' || closedFrontSpecs.has(row.name);
      refine.disabled = grade.disabled = fixed;
      if(item.value==='current'){
        refine.value = frontSpec(row.index,'Refine') || '0';
        grade.value = frontSpec(row.index,'Grade');
      }
      if(usage){
        usage.textContent = capeUsageText(item.value==='current' ? frontItemId(row) : item.value);
        usage.hidden = !usage.textContent;
      }
      syncComparisonEnchants(row,side);
    }
  }

  function syncComparisonEnchants(row,side){
    const {item,enchantFields,profile} = side;
    const id = item.value;
    if(!id || id==='current'){
      if(profile)enchantFields.replaceChildren();
      enchantFields.hidden = true;
      side.profile = null;
      return;
    }
    const sameEquipment = profile?.index===row.index && profile.catalogId.value===id;
    const job = row.name==='武器' ? selectedSkill.job : '';
    if(sameEquipment && side.enchantJob===job)return;
    const family = Object.entries(frontReference.families).find(([,ids])=>ids.includes(id))?.[0];
    const [name] = frontReference.gear[id];
    const equipment = {...row,equipment:{value:family || name},
      variant:row.variant ? {value:id} : null,catalogId:{value:id},guideEnchants:{value:''},
      cards:[]};
    enchantFields.replaceChildren();
    equipment.enchants = row.enchants.map(({hole},index)=>{
      const select = document.createElement('select');
      select.id = enchantFields.id+'-'+hole;
      const title = row.name==='頭下' && hole===4 && soulEnchantHeadgear.has(id) ? '專屬附魔' : '第 '+hole+' 洞附魔';
      labeledControl(enchantFields,title,select);
      const previous = sameEquipment ? profile.enchants[index].select.value : '';
      if(row.name==='鞋子')setShoeEnchantOptions(select,shoeFamily(equipment),hole,previous);
      else setFrontEnchantOptions(select,row.name,family,id,hole,previous);
      return {hole,select};
    });
    if(lifeCycle.boots[id]){
      const starSoul = document.createElement('select');
      starSoul.id = enchantFields.id+'-StarSoul';
      starSoul.replaceChildren(...starSoulOptions.map(([label,value])=>new Option(label,value)));
      labeledControl(enchantFields,'星魂等級',starSoul);
      equipment.starSoul = starSoul;
    }
    enchantFields.hidden = !equipment.starSoul && !equipment.enchants.some(({select})=>!select.parentElement.hidden);
    side.profile = equipment;
    side.enchantJob = job;
  }

  function comparisonScenario(row,{item,refine,grade,profile},context,currentGear,calculated){
    if(item.value==='current')return {gear:currentGear,calculated};
    const front = frontProfiles.map(equipped=>equipped===row ? profile : equipped);
    const values = {['damageRefine'+row.index]:refine.value,['damageGrade'+row.index]:grade.value};
    if(row.name==='鞋子')Object.assign(values,{
      damageLifeStarSoul:profile.starSoul?.value ?? '0',damageShoeGearActive:false,damageShoeAwakeningActive:false
    });
    const gear = currentGear.project({front,values},row.name);
    const bonuses = skillBonuses(gear.skill,context);
    const skill = skillCalculator.projectSkill?.(skillPanelStats,bonuses,gear.weapon.skillEnergy) ?? selectedSkill;
    return {gear,calculated:calculateDamage(context,gear,bonuses,skill,front)};
  }

  // The ordinary editor owns the active side. Only equipment and measured
  // panel inputs are swapped. Resolve both sides against today's shared buffs.
  const whole = {side:'A',job:'',other:null,running:false};
  function wholeSnapshot(){
    const keys = new Set(Object.keys(emptyEquipmentValues()));
    const values = loadoutSnapshot();
    for(const id of Object.keys(values)){
      if(!keys.has(id) && !/^(?:damage(?:Atk|Matk|Measured|HeroicActive|TruthActive)|detail-(?:weapon|card)|night(?:SilverBullet|Measured|ArmorChoice))/.test(id))delete values[id];
    }
    values.nightShadowChoice=$('nightShadowChoice').value;
    return values;
  }
  function applyWhole(values){
    for(const key of Object.keys(legacyCostumeNames))legacyCostumeNames[key]=values[key] ?? '';
    restoreEquipment(values);
    $('nightShadowChoice').value=values.nightShadowChoice;
    renderRunes();
  }
  function wholeControls(){
    const active=Boolean(whole.other);
    const isB=whole.side==='B';
    $('wholeSwitch').hidden=$('wholeRun').hidden=$('wholeBack').hidden=!active;
    $('wholeCopy').hidden=isB;
    $('wholeCopy').textContent=active?'重新複製 A 並覆蓋 B':'複製 A 到 B 並編輯';
    $('wholeSwitch').textContent=isB?'切回 A':'切回 B';
    $('wholeBack').textContent='正在編輯 '+whole.side+' · 回整套比較';
    $('wholeResults').hidden=true;
    $('wholeMessage').textContent='目前編輯 '+whole.side+'。'+(active?'換裝後按「比較各技能」更新。':'請先選好職業與配裝。');
  }
  $('wholeCopy').addEventListener('click',()=>{
    if(!selectedSkill.job){
      $('wholeMessage').textContent='請先選擇職業。';
      return;
    }
    saveLoadout();
    whole.job=selectedSkill.job;
    whole.other=wholeSnapshot();
    whole.side='B';
    wholeControls();
  });
  $('wholeSwitch').addEventListener('click',()=>{
    const active=wholeSnapshot();
    applyWhole(whole.other);
    whole.other=active;
    whole.side=whole.side==='A'?'B':'A';
    detached.clear();
    previousEquipment=null;
    undoPreset.hidden=$('damageDropUndo').hidden=$('nightUndo').hidden=true;
    $('slotChanges').textContent=nightStatus.textContent='';
    wholeControls();
    renderDamage();
    saveLoadout();
  });

  function wholeSkills(){
    const results=new Map();
    skillCalculator.visitJobSkills(()=>{
      const {cast,dps,result,rate,profile}=renderDamage();
      const raw=result?.uncalibrated;
      const total=cast?.total;
      const rawTotal=cast && Number.isFinite(raw)
        ? castDamage(raw,profile,cast.hits,$('damageHitBasis').value)?.total : total;
      results.set(selectedSkill.skill,{total,dps,calibrated:Number.isFinite(raw),rawTotal,
        rawDps:rate && Number.isFinite(rawTotal)?rate*rawTotal:null});
    });
    return results;
  }

  function showWhole(a,b){
    const body=$('wholeRows');
    body.replaceChildren();
    const fallback=[];
    for(const [name,left] of a){
      const right=b.get(name);
      const raw=left.calibrated!==right.calibrated;
      if(raw)fallback.push(name);
      for(const [label,key] of [[name,raw?'rawTotal':'total'],['DPS',raw?'rawDps':'dps']]){
        const first=left[key],second=right[key];
        const ratio=first>0 && Number.isFinite(second)?(second/first-1)*100:NaN;
        const cell=addComparisonRow(body,label,[
          ...[first,second].map(n=>Number.isFinite(n)?formatDamage(n):'—'),
          Number.isFinite(ratio)?(ratio>0?'+':'')+displayNumber.format(ratio)+'%':'—'
        ]);
        if(ratio)cell.dataset.direction=ratio>0?'up':'down';
        if(label==='DPS')cell.parentElement.cells[0].setAttribute('aria-label',name+' DPS');
      }
    }
    $('wholeNotice').textContent=whole.job+' · '+a.size+' 招。'+
      (fallback.length?'兩套均改用未校正值：'+fallback.join('、')+'。':'')+
      '目前技能沿用手填設定，其他技能使用自動倍率及段數。手選傷害類型、距離與技能範圍共用。';
    $('wholeResults').hidden=false;
    $('wholeMessage').textContent='目前編輯 '+whole.side+'。已更新 A、B 比較。';
  }

  const timingFields=['damageHits','damageHitBasis','damageCastCycle','damageBaseFixedCast','damageBaseAfterCast'];
  $('wholeRun').addEventListener('click',()=>{
    if(!applyGear.checked){
      $('wholeMessage').textContent='請先開啟「繁星技能平衡」以套用裝備效果。';
      return;
    }
    const active=wholeSnapshot();
    const shared=Object.fromEntries([...timingFields,'damageAttackArea','damageBaseCooldown'].map(id=>[id,$(id).value]));
    const results={};
    whole.running=true;
    try{
      results[whole.side]=wholeSkills();
      applyWhole(whole.other);
      for(const [id,v] of Object.entries(shared))$(id).value=v;
      results[whole.side==='B'?'A':'B']=wholeSkills();
    }finally{
      applyWhole(active);
      syncSkillCooldown();
      for(const [id,v] of Object.entries(shared))$(id).value=v;
      whole.running=false;
      renderDamage();
    }
    showWhole(results.A,results.B);
  });

  function addComparisonRow(body,label,cells){
    const row = body.insertRow();
    const title = document.createElement('th');
    title.scope = 'row';
    title.textContent = label;
    row.append(title);
    for(const text of cells)row.insertCell().textContent = text;
    return row.lastElementChild;
  }

  function knownComparisonStats(gear){
    const totals = new Map();
    for(const {name,value,unit='',note} of gear.results){
      if(!Number.isFinite(value) || !['已套用','角色素質','效果記錄'].includes(note))continue;
      const label = note==='效果記錄' ? name+'（效果記錄）' : name;
      const key = JSON.stringify([label,unit]);
      totals.set(key,(totals.get(key)||0)+value);
    }
    return totals;
  }

  function renderEquipmentComparison(context,gear,calculated){
    if(!comparison?.open)return;
    const row = frontProfiles.find(profile=>profile.name===comparisonSlot.value);
    syncComparisonItems(row);
    const ready = row && applyGear.checked && comparisonSides.every(({item})=>item.value);
    $('damageCompareResults').hidden = !ready;
    const status = $('damageCompareStatus');
    if(!ready){
      status.textContent = !row ? '請先選擇比較部位。' : applyGear.checked ? '選擇兩件裝備以查看差異。' : '請先開啟「繁星技能平衡」。';
      return;
    }
    const [a,b] = comparisonSides.map(side=>comparisonScenario(row,side,context,gear,calculated));
    const results = $('damageCompareDamage');
    results.replaceChildren();
    for(const [label,first,second] of [
      ['減傷後平均單下',a.calculated.cast?.single,b.calculated.cast?.single],
      ['每秒傷害（DPS）',a.calculated.dps,b.calculated.dps],
      ['每招段數',a.calculated.cast?.hits,b.calculated.cast?.hits],
      ['每招總傷害',a.calculated.cast?.total,b.calculated.cast?.total]
    ]){
      const ratio = first>0 && Number.isFinite(second) ? (second/first-1)*100 : NaN;
      const cell = addComparisonRow(results,label,[
        Number.isFinite(first) ? formatDamage(first) : '—',Number.isFinite(second) ? formatDamage(second) : '—',
        Number.isFinite(ratio) ? (ratio>0?'+':'')+displayNumber.format(ratio)+'%' : '—'
      ]);
      if(ratio)cell.dataset.direction = ratio>0 ? 'up' : 'down';
    }
    const firstStats = knownComparisonStats(a.gear);
    const secondStats = knownComparisonStats(b.gear);
    const stats = $('damageCompareStats');
    stats.replaceChildren();
    for(const key of new Set([...firstStats.keys(),...secondStats.keys()])){
      const first = firstStats.get(key)||0;
      const second = secondStats.get(key)||0;
      if(Math.abs(second-first)<1e-8)continue;
      const [label,unit] = JSON.parse(key);
      addComparisonRow(stats,label,[displayNumber.format(first)+unit,displayNumber.format(second)+unit,
        displayEffect.format(second-first)+(unit==='%'?' 個百分點':unit)]);
    }
    if(!stats.rows.length){
      const cell = stats.insertRow().insertCell();
      cell.colSpan = 4;
      cell.textContent = '目前條件下，已知數值相同。';
    }
    status.textContent = [
      (!a.calculated.result || !b.calculated.result) && '請確認目前的傷害類型、技能倍率和面板數值。',
      (a.calculated.dps===null || b.calculated.dps===null) && 'DPS 依目前的無詠唱及冷卻條件估算。',
      row.name==='武器' && (context.attackPanel.hasRear ? '兩件武器沿用目前填寫的遊戲面板。'
        : nightPhysical(context.mode) ? '夜行使自動推算限實測機關槍及空裝，其他武器請手填面板。'
        : '手填面板數值共用。可用六段模式並留空武器基礎欄，帶入各自的武器基礎值。'),
      Number.isFinite(value($('damageMeasuredAspd'),null)) && '兩套沿用目前的實測 ASPD。'
    ].filter(Boolean).join(' ');
  }

  function initEquipmentComparison(){
    comparisonSlot.replaceChildren(new Option('選擇部位',''),...frontSlots.map(name=>new Option(name,name)));
    for(const {refine,grade} of comparisonSides){
      refine.replaceChildren(...Array.from({length:frontRefineMaximum+1},(_,level)=>new Option('+'+level,level)));
      grade.replaceChildren(new Option('無',''),...frontGrades.map(rank=>new Option(rank,rank)));
    }
    comparisonSlot.addEventListener('change',()=>{
      for(const {item,refine,grade} of comparisonSides){
        item.replaceChildren();
        refine.value = '0';
        grade.value = '';
      }
    });
    comparison.addEventListener('toggle',()=>{
      renderDamage();
      if(comparison.open && !catalogEquipment.size){
        STARRO_EQUIPMENT_SEARCH.load().then(({entries})=>{
          catalogEquipment = entries;
          renderDamage();
        }).catch(()=>{});
      }
    });
    comparison.addEventListener('change',renderDamage);
    for(const link of page.querySelectorAll('a[href="#damageEquipmentComparison"]')){
      link.addEventListener('click',()=>{comparison.open=true;});
    }
    const openFromHash = ()=>{
      if(location.hash==='#damageEquipmentComparison')comparison.open = true;
    };
    window.addEventListener('hashchange',openFromHash);
    openFromHash();
  }

  function damageTarget(){
    return {element:$('damageTrainingElement').value,elementLevel:4,race:'formless',size:'medium',rank:$('damageTrainingRank').value};
  }

  function readPanelAttack(inputId){
    const frontInput = $(inputId);
    const rearInput = $(inputId+'Rear');
    const hasRear = rearInput.value!=='' || rearInput.validity.badInput;
    const hasInput = hasRear || frontInput.value!=='' || frontInput.validity.badInput;
    const front = value(frontInput);
    const rear = value(rearInput);
    const sum = hasInput && frontInput.validity.valid && rearInput.validity.valid ? front+rear : NaN;
    return {hasRear,hasInput,front,rear,sum};
  }

  function calculateDamage({mode,detailed,splitFormula,allocated,reduction,range,attackElement,matchup,target,attackPanel},gear,stats,skill,front=frontProfiles,preview=false){
    const magic = mode==='magic';
    const {active:critical,formula:criticalMode} = gear.critical;
    const derived = allocated ? charPoints.traitPanel(allocated,stats) : null;
    const gearValue = key => gear.panel.get(key)||0;
    const matkBase = allocated ? charPoints.baseMatk(allocated,stats) : NaN;
    const collection = collectionDamageValues(collectionTotals,mode,range);
    const fields = panelFields.filter(([, , fieldMode]) => !fieldMode || fieldMode === mode);
    const values = Object.fromEntries(fields.map(([key]) => [
      key, value($('panel-'+key)) + collection.values[key] + gearValue(key)
    ]));
    const elementInput = elementBonusInputs[mode]?.[attackElement];
    if(elementInput){
      const collectionElement = attackElementBonusTerms(attackElement,mode)
        .reduce((sum,key)=>sum+(collectionTotals.get(key)||0),0);
      values[magic?'elementMagic':'elementAttack'] += value(elementInput)+collectionElement;
    }
    if(derived){
      if(magic)values.smatk += derived['S.MATK'];
      else if(mode==='physical')values.patk += derived['P.ATK'];
      values.crate += derived['C.RATE'];
    }
    values.criticalMode = criticalMode;
    const weaponAtkBonus = gearValue('weaponAtkPercent')/100;
    const targetMdef = magic ? value($('damageTargetMDEF'),defaultTargetDefense) : 0;
    const ignoreMdef = magic && $('damageIgnoreMdef').checked ? 100 : gearValue('ignoreMdef');
    const mdef = magicDefense(targetMdef,ignoreMdef);
    const targetDef = mode==='physical' ? value($('damageTargetDEF'),defaultTargetDefense) : 0;
    const gatlingWatch = mode==='physical' && selectedSkill.skill==='夜裡的警惕' &&
      /機關槍|格林機槍/.test(frontReference.gear[gear.weapon.id]?.[0] || '');
    const def = hardDefense(targetDef,gatlingWatch ? 100 : gearValue('ignoreDef'),4000);
    def.fromSkill = gatlingWatch;
    const sizeRate = mode==='physical' && gear.weapon.id ? weaponReference.sizeRate(gear.weapon.id,target.size) : 100;
    const weaponSizeIgnored = Boolean(gearValue('ignoreWeaponSize'));
    const appliedSizeRate = weaponSizeIgnored ? 100 : sizeRate;
    const weaponSizeMultiplier = appliedSizeRate/100;
    const weaponAtk = gear.weapon.ATK||0;
    const nightBonus=gear.weapon.night ? nightWeaponBonus(weaponAtk,gear.nightFlat,gearValue('weaponAtkPercent')) : null;
    const weaponAttackBonus = splitFormula ? 0 : (nightBonus ?? weaponAtk*weaponAtkBonus);
    const attackBonus = collection.attack+gearValue(mode==='magic'?'matk':'atk')+weaponAttackBonus;
    const advanced = Object.fromEntries(detailedFields.map(([key])=>[key,value($('detail-'+key))]));
    const manualWeaponMatk = splitFormula && ($('detail-weaponMatk').value || advanced.refineMatk)
      ? {baseMatk:value($('detail-weaponMatk'),null),refineMatk:advanced.refineMatk} : undefined;
    const maximizing = mode==='physical' && !gear.buffs.points.overBudget &&
      gear.buffs.points.choices.some(choice=>choice.id===61 && choice.eligible);
    const maxRoll = maximizing ? weaponRollBonus(gear.weapon,
      splitFormula ? value($('detail-weaponAtk'),weaponAtk) : weaponAtk) : null;
    const weaponRoll = maxRoll ?? 0;
    const cardResidual=nightCardResidual(gear.weapon,maximizing && applyGear.checked);
    const awakened = magic && ($('damageMagicAwakening').checked || (!gear.buffs.points.overBudget &&
      gear.buffs.points.choices.some(choice=>choice.id===47 && choice.eligible)));
    const manualUpperBonus = value($('damageMagicAwakeningMatk'),null);
    const {calibratedUpperBonus} = gear;
    const maxMatkBonus = awakened
      ? manualUpperBonus ?? calibratedUpperBonus ?? renewalWeaponMatkUpperBonus(gear.weapon,manualWeaponMatk)
      : null;
    // Rebuild the night panel on each gear change, without saving the numbers as manual inputs.
    let nightPanel=null;
    if(gear.weapon.night){
      const front=nightFrontAtk({
        STR:allocated.STR+stats.STR,DEX:allocated.DEX+stats.DEX,
        LUK:allocated.LUK+stats.LUK,POW:allocated.POW+stats.POW
      },gear.weapon.id==='830010');
      const rear=weaponAtk+nightBonus+(gear.weapon.nightRefine||0)+gearValue('atk')+collection.attack;
      nightPanel={front,rear};
    }
    const automatic=nightPanel && !attackPanel.hasInput;
    const measuredPanel = attackPanel.hasRear || Boolean(automatic);
    const baseAttack = automatic ? nightPanel.front+nightPanel.rear
      : attackPanel.hasInput ? attackPanel.sum : magic ? matkBase+(gear.weapon.MATK||0) : NaN;
    // Only a copied panel needs an extra NPC cast. The inferred panel already contains it.
    const panelAttack = automatic ? baseAttack : measuredPanel ? baseAttack+gear.buffs.npcAttack : baseAttack+attackBonus+(derived?.[magic?'MATK':'ATK']||0);
    // Ammo is a separate equipment attack contribution. Never include it
    // in copied panel fields, weapon bonuses, or the base for weapon rolls.
    const ammoAtk=silverBulletAtk($('nightSilverBullet').checked,mode,equipmentJob(),gear.weapon.id,skill.skill);
    const attack = panelAttack+ammoAtk+(splitFormula ? 0 : maxMatkBonus ?? 0);
    const finalBonus = key => key==='critFinal' && !critical && (criticalMode==='none' || splitFormula && magic)
      ? 0 : (splitFormula ? (advanced[key]??0) : 0)+gearValue(key);
    const magicAmplificationBonus = magic && $('damageMagicAmplification').checked ? 50 : 0;
    const finalGroupValues = [...finalGroups,...gearFinalGroups].map(([key])=>finalBonus(key)).concat(magicAmplificationBonus);
    const panelAdjustment = detailed && measuredPanel ? value($('damageDetailedExtraPercent')) : 0;
    const extraMultiplier = finalGroupValues
      .concat(gearValue('areaDamage'),gearValue('allSkill')+gearValue('specificSkill'))
      .reduce((multiplier,bonus)=>multiplier*factor(bonus),1)*matchup.multiplier*factor(panelAdjustment);
    const detailInputs = {
      ...advanced, BLV:allocated?.BLV ?? advanced.BLV,
      STR:(allocated?.STR ?? advanced.STR)+stats.STR, DEX:(allocated?.DEX ?? advanced.DEX)+stats.DEX,
      LUK:(allocated?.LUK ?? advanced.LUK)+stats.LUK, POW:(allocated?.POW ?? advanced.POW)+stats.POW,
      traitMatk:value($('detail-traitMatk'),allocated ? matkBase : 0)+(derived?.MATK||0),
      weaponAtk:value($('detail-weaponAtk'),gear.weapon.ATK||0)*(1+weaponAtkBonus),
      weaponMatk:value($('detail-weaponMatk'),gear.weapon.MATK||0),
      cardAtk:advanced.cardAtk+attackBonus,equipmentMatk:advanced.equipmentMatk+attackBonus,
      areaDamage:advanced.areaDamage+gearValue('areaDamage'),allSkill:advanced.allSkill+gearValue('allSkill'),
      specificSkill:advanced.specificSkill+gearValue('specificSkill')
    };
    const pointIncreases = {};
    const scaledCrystals = {};
    for(const [key] of pointIncreaseTerms){
      const useMeasured = !splitFormula && key in values && (key!=='crate' || critical);
      const measured = useMeasured ? value($('damageMeasured-'+key),null) : null;
      if(measured!==null){
        values[key] = measured;
        continue;
      }
      const raw = gear.crystalPoints[key]||0;
      const increase = value($('detail-'+key+'Increase'))+gearValue(key+'Increase');
      pointIncreases[key] = increase;
      if(raw && key in values){
        scaledCrystals[key] = pointTotal(0,raw,increase);
        values[key] += scaledCrystals[key]-raw;
      }
    }
    const detailArgs = {
      inputs:detailInputs,groups:finalGroupValues,
      values,skill,reduction,critical,ranged:range!=='近距離',meleeBonus:gearValue('range'),hitMultiplier:matchup.multiplier,
      mdefMultiplier:mdef.multiplier,defMultiplier:def.multiplier,weaponSizeMultiplier,weaponRoll,weaponMatkUpperBonus:maxMatkBonus ?? 0
    };
    const weaponAttack = mode==='physical' && Number.isFinite(baseAttack)
      ? Math.min(baseAttack,weaponAtk)+weaponAttackBonus : 0;
    const frontAtk=panelFrontAtk(attackPanel,nightPanel);
    // Restricted to the same defense and target settings as the observation.
    const heroic=Boolean(gear.weapon.heroic);
    const measuredTarget=$('nightNeutral').checked && gear.weapon.fullNight && automatic &&
      target.rank==='boss' && target.element==='neutral' && attackElement==='holy' && targetDef===50 &&
      reduction===99.93 && ammoAtk===10 && maximizing && $('damageUseNpcBuffs').checked &&
      Number(gear.weapon.refine)===20 && gear.weapon.grade==='SS' && values.elementAttack===0 &&
      !$('damagePetUrStone').value;
    const stones=measuredTarget ? costumeStoneIds.map(id=>$(id).value).filter(Boolean) : [];
    const baseline=measuredTarget && !critical && !stones.length;
    const stage=stones.length;
    const urFit=stage && stage<=duckStones.length && duckStones.slice(0,stage).every(name=>stones.includes(name)) &&
      gearValue('stoneFinal')===90 && (stage===3 ? criticalMode==='skill' && values.crit===185 && values.crate===151 : !critical)
      ? duckUrFits[stage] : null;
    const eligible=baseline && [0,100].includes(def.ignore) && values.race===89 && values.rank===(heroic ? 176 : 76) &&
      !$('festivalStone').checked && !$('useGuild').checked &&
      !affixFields.some(field=>field.source==='costume' && field.select.value);
    const restingFront=frontAtk-(values.patk===325 ? 500 : 0);
    // Only check the original output here. Never replace the skill multiplier.
    const vigilance=skill.skill==='夜裡的警惕';
    const measuredSkill=Math.abs(skill.original-(vigilance?35810.17:6275))<0.001;
    let neutralFit=null;
    if(eligible && [292,325].includes(values.patk)){
      if(values.element===138 && values.range===234 && values.size===381 && restingFront===1460 &&
        [2291,2338].includes(nightPanel.rear))neutralFit={heroic};
      else if(measuredSkill && values.size===389 && nightPanel.rear===2338 && cardResidual && !applyCollection.checked &&
        !applyResearch.checked && target.size==='medium' && target.race==='formless' && target.elementLevel===4 &&
        def.ignore===(vigilance?100:0)){
        const shadow=nightShadowFits.find(p=>p.front===restingFront && p.element===values.element &&
          p.range===values.range && matchesNightShadow(p));
        if(shadow)neutralFit={heroic,shadow};
      }
    }
    if((baseline || urFit) && range==='遠距離' && $('damageAttackArea').value==='area' && $('festivalStone').checked && $('useGuild').checked && $('guildSource').value==='duck' &&
      value($('guildLevel'))===100 && !applyCollection.checked && !applyResearch.checked && !$('frontTalisman').value &&
      target.size==='medium' && target.race==='formless' && target.elementLevel===4 &&
      gearValue('specificSkill')===(vigilance?143:355) && gearValue('areaDamage')===3 &&
      values.race===98 && values.size===389 && nightPanel.rear===2388 && cardResidual &&
      [328,361].includes(values.patk) && def.ignore===(vigilance?100:3) &&
      Math.abs(skill.original-(vigilance?35953.24:6275))<0.001 &&
      Object.entries(duckAffixes()).every(([id,v])=>$(id).value===v)){
      const shadow=duckFits.find(p=>(!urFit || p.crystal===7) && p.front+(values.patk===361?500:0)===frontAtk &&
        p.rank+(heroic?100:0)===values.rank && p.element+(stage>=2?90:0)===values.element &&
        p.range+($('guildBurst').checked?20:0)===values.range && matchesNightShadow(p));
      if(shadow)neutralFit={heroic,shadow:urFit ? {...shadow,...urFit,stage} : shadow};
    }
    const panelArgs={mode,frontAtk,cardResidual,neutralFit,skillPercent:skill.percent,reduction,attack,values,extraMultiplier,
      mdefMultiplier:mdef.multiplier,defMultiplier:def.multiplier,weaponSizeMultiplier,
      weaponRoll,weaponAttack:measuredPanel ? Math.min(baseAttack,weaponAttack) : weaponAttack,
      panelParts:detailed ? [attackPanel.front,attackPanel.rear] : undefined};
    const args=splitFormula?detailArgs:panelArgs;
    const compute=splitFormula?(magic?detailedMagicDamage:detailedPhysicalDamage):damageEstimate;
    const result=compute(args);
    if(preview){
      if(!result)return null;
      const field=magic?'equipmentMatk':'cardAtk';
      const inputs={...values,flat:splitFormula?detailInputs[field]:attack,roll:weaponRoll,defense:magic?mdef.multiplier:def.multiplier};
      const key=JSON.stringify(args);
      args.values=inputs;
      return {key,inputs,score(){
        if(splitFormula)detailInputs[field]=inputs.flat;
        else panelArgs.attack=inputs.flat;
        args.weaponRoll=inputs.roll;
        args[magic?'mdefMultiplier':'defMultiplier']=inputs.defense;
        return compute(args)?.after;
      }};
    }
    const dex = (allocated?.DEX ?? value($('damageCastDex'),value($('detail-DEX'),skillPanelStats.DEX)))+stats.DEX;
    const int = (allocated?.INT ?? value($('damageCastInt'),skillPanelStats.INT))+stats.INT;
    const reductionSeconds = gearValue('全技能冷卻秒')+collectionCooldown(collectionTotals,selectedSkill.skill);
    const originalCooldown = readBaseCooldown();
    const {remaining} = castRequirements(dex,int,originalCooldown,reductionSeconds);
    const aspd = readBattleAspd(gear.buffs,front);
    const timing = castTiming(gear.panel);
    const profile=STARRO_SKILL_COOLDOWNS.hitProfile(selectedSkill.skill,selectedSkill.level,frontReference.gear[gear.weapon.id]?.[0]);
    const count=$('damageHits');
    const cast=castDamage(result?.after,profile,count.validity.badInput ? NaN : value(count,profile.hits),$('damageHitBasis').value);
    const cooldown=Number.isNaN(originalCooldown) ? NaN : remaining;
    const {score,rate,dps}=instantCastDamage(dex,int,cast?.total,cooldown,aspd,timing);
    const limit=rate || timing.cycle!==null ? null
      : instantCastDamage(dex,int,cast?.total,cooldown,aspd,{...timing,noVariable:true});
    return {result,urStage:neutralFit?.shadow?.stage,duckFit:Boolean(neutralFit?.shadow?.vigilance),profile,cast,limit,nightPanel,ammoAtk,maximizing,maxRoll,cardResidual,attack,attackBonus,baseAttack,measuredPanel,matkBase,derived,collection,fields,values,awakened,maxMatkBonus,manualUpperBonus,
      calibratedUpperBonus,magicAmplificationBonus,detailInputs,finalBonus,gearValue,pointIncreases,scaledCrystals,originalCooldown,remaining,
      reductionSeconds,timing,aspd,score,rate,dps,targetMdef,mdef,targetDef,def,sizeRate,appliedSizeRate};
  }

  let currentEffects = [];
  let effectSnapshot = '';
  function renderEffectRows(){
    const list = $('damageEffectRows');
    const filter = $('damageEffectFilter').value;
    const visible = $('damageSetsOnly').checked ? statusView.setsOnly(currentEffects) : currentEffects;
    $('damageEffectCounts').innerHTML = statusView.badges(visible);
    const html = statusView.details(visible,filter);
    if(!html){
      list.textContent = currentEffects.length ? '目前沒有符合此狀態的效果。' : '選擇一般裝備或卡片後，在這裡查看效果。';
      return;
    }
    list.innerHTML = html;
    Array.from(list.children).forEach((node,index)=>{node.id='damageEffectGroup'+index;});
  }
  $('damageEffectFilter').addEventListener('change',renderEffectRows);
  $('damageSetsOnly').addEventListener('change',renderEffectRows);

  function showEffectStatus(gear,{mode,splitFormula,panelSPL,attackPanel}){
    const measured = {};
    if(!splitFormula){
      if(attackPanel.hasRear && mode==='physical')measured.weaponAtkPercent='ATK';
      if(attackPanel.hasRear)measured[mode==='magic'?'matk':'atk'] = mode==='magic'?'MATK':'ATK';
      if(panelSPL!==null)measured.SPL = 'SPL';
      for(const [key,label] of pointIncreaseTerms){
        if(value($('damageMeasured-'+key),null)!==null)measured[key] = measured[key+'Increase'] = label;
      }
    }
    currentEffects = statusView.finish(gear.groups,gear.results,{
      enabled:applyGear.checked,measured,critical:gear.critical.active,manualIgnore:$('damageIgnoreMdef').checked
    });
    renderDropGear(gear);
    renderLoadoutSummary(gear);
    const context = [selectedSkill.job,selectedSkill.skill,mode==='magic'?'魔法':mode==='physical'?'物理':'未選類型'].filter(Boolean).join(' · ');
    const snapshot = JSON.stringify({context,groups:currentEffects});
    if(snapshot===effectSnapshot)return;
    effectSnapshot = snapshot;
    for(const {name,statusLink} of frontProfiles){
      const slots = currentEffects.filter(entry=>entry.slot.startsWith(name));
      const own = slots.concat(currentEffects.filter(entry=>entry.members?.some(id=>slots.some(slot=>slot.id===id))));
      statusLink.hidden = !own.length;
      statusLink.innerHTML = statusView.badges(own);
    }
    renderEffectRows();
    // Keep the derived view out of cloud profiles and comparison calculations.
    // Some input handlers save after rendering. Publish only the active tab's saved selection.
    queueMicrotask(()=>{
      if(whole.side==='B' || snapshot!==effectSnapshot || !lastLoadout || skillCalculator.dataset.ready!=='true')return;
      try{
        if(localStorage.getItem(storageKey)===lastLoadout)localStorage.setItem(statusView.storageKey,snapshot);
      }catch{
        $('damageEffectSyncError').hidden = false;
      }
    });
  }

  function renderCriticalSource({formula,automatic,reason,conditions,superseded}){
    criticalMenu.value = formula;
    criticalMenu.disabled = Boolean(automatic.length);
    const info = $('damageAutoCritical');
    const label = formula==='crit' ? '爆傷版' : '技爆版';
    const notes = [];
    if(automatic.length)notes.push('自動套用'+label+'・'+automatic.join('、'));
    else if(formula!=='none')notes.push('手動套用'+label);
    if(superseded.length)notes.push('技爆不疊加');
    if(reason)notes.push(selectedSkill.skill+reason);
    const progress = [];
    for(const item of conditions){
      const status = !item.met ? '條件未達' : item.formula===formula ? '已套用' : '爆傷版優先';
      progress.push(item.name+'（'+item.progress+'，'+status+'）');
      if(!item.met)notes.push(item.name+' '+item.progress);
    }
    info.textContent = notes.join(' · ');
    info.hidden = !notes.length;
    $('damageCollectionCritical').textContent = progress.join(' · ');
    $('damageCollectionCritical').hidden = !progress.length;
  }

  function renderPhysicalGains(mode,calculated,range,splitFormula){
    $('physicalGains').hidden=mode!=='physical';
    if(mode!=='physical')return;
    const values={...calculated.values};
    if(splitFormula && range==='近距離')values.range=calculated.gearValue('range');
    const labels={range:range ? range+'傷害' : '近／遠傷',crit:'爆傷',patk:'P.ATK',crate:'C.RATE'};
    const keys=Object.keys(labels);
    const deltas=Object.fromEntries(keys.map(key=>[key,value($('gain-'+key),NaN)]));
    const result=physicalGains(values,deltas);
    for(const key of keys){
      $('gainResult-'+key).textContent=result ? '傷害 '+displayEffect.format(result.gains[key])+'%' : '—';
    }
    const summary=$('gainSummary');
    if(!result){
      summary.textContent='請確認面板數值與四項非負增量。';
      return;
    }
    const best=Math.max(...Object.values(result.gains));
    const winners=keys.filter(key=>Math.abs(result.gains[key]-best)<1e-9).map(key=>labels[key]);
    const note=values.criticalMode==='none' ? '未爆擊，爆傷與 C.RATE 不生效。'
      : values.criticalMode==='skill' ? '技爆只計一半額外爆傷。' : '爆傷按全額計算。';
    summary.textContent='目前四項合計 ×'+displayCoefficient.format(result.current)+'。'+note+
      (best>0 ? ' 本次增幅最高為'+winners.join('、')+'。' : ' 目前無增幅。');
  }

  // The quick switch mirrors the shoe editor. Only the editor's field is saved and evaluated.
  $('damagePowActive').addEventListener('input',event=>{
    const field=$('damageShoeAwakeningActive');
    field.checked=event.target.checked;
    field.dispatchEvent(new Event('input',{bubbles:true}));
  });

  function showEnchantTriggers(mode,rank){
    const heroic=$('damageHeroicActive'),pow=$('damagePowActive');
    const hasHeroic=frontProfiles.some(row=>row.name.startsWith('飾品') && frontItemId(row)==='490367' &&
      row.enchants.some(({select})=>!select.disabled && select.value==='jro:heroic'));
    const hasPow=shoeFamily(frontProfiles.find(row=>row.name==='鞋子'))==='超越' && $('frontEnchant7-3').value==='69439';
    heroic.disabled=!hasHeroic || !applyGear.checked;
    pow.disabled=!hasPow || !applyGear.checked;
    if(!hasHeroic)heroic.checked=false;
    pow.checked=hasPow && $('damageShoeAwakeningActive').checked;
    const boss=mode==='physical' && $('damageTrainingRank').value==='boss';
    const heroText=!hasHeroic?'需烏爾手鐲第 3 洞豪傑':!heroic.checked?'未觸發':
      boss?'對 BOSS 物傷 '+displayNumber.format(rank-100)+'% → '+displayNumber.format(rank)+'%':'已觸發，目前目標或攻擊類型不適用增傷';
    const truth=$('damageTruthActive');
    truth.disabled=!applyGear.checked;
    const truthText=!truth.checked?'未觸發':mode==='magic' && $('damageTrainingRank').value==='boss'
      ? '對 BOSS 魔傷 '+displayNumber.format(rank-100)+'% → '+displayNumber.format(rank)+'%' : '目前目標或攻擊類型不適用增傷';
    const powText=!hasPow?'需超越鞋第 3 洞覺醒餓熊威力':pow.checked?'已觸發（+100）':'未觸發';
    $('damageProcStatus').textContent=applyGear.checked?'豪傑 · '+heroText+'。真理解放 · '+truthText+'。POW · '+powText+'。':'已暫停套用裝備效果。';
  }

  function renderDamage(){
    refreshGuild();
    updateSlotButtons();
    $('damageTargetRankLabel').textContent=$('damageTrainingRank').selectedOptions[0].textContent;
    syncPresetButtons();
    const id = skillId(selectedSkill.skill);
    $('damageNoonField').hidden = id!==5466;
    const defaultMode = skillMode();
    const mode = type.value || defaultMode;
    const autoRange=attackProfile.range;
    $('damageAttackRange').options[0].textContent=autoRange ? '依技能（'+autoRange+'）' : '請選擇';
    type.options[0].textContent = (selectedSkill.skill?'依技能':'依職業預設')+(defaultMode ? '（'+(defaultMode==='magic'?'魔法':'物理')+'）' : '');
    // A saved detailed preference may still apply to other jobs.
    const panelOnly=nightPhysical(mode);
    formulaMode.parentElement.hidden=panelOnly;
    $('physicalFormula').hidden=mode!=='physical';
    const detailed = Boolean(mode && !panelOnly && formulaMode.value==='detailed');
    const magic = mode==='magic';
    const allocated = allocatedCharacterStats();
    const atkPanel = readPanelAttack('damageAtk');
    const matkPanel = readPanelAttack('damageMatk');
    const attackPanel = magic ? matkPanel : atkPanel;
    const splitFormula = detailed && !attackPanel.hasRear;
    const detailedFromPanel = detailed && !splitFormula;
    for(const field of page.querySelectorAll('[data-damage-mode]')){
      field.hidden = field.dataset.damageMode!==mode || Boolean(allocated && field.hasAttribute('data-stat-plan-field'));
    }
    $('damagePanelAttacks').hidden = splitFormula;
    $('damagePanelAttackHint').hidden = splitFormula;
    $('damageDetailedAttackHint').hidden = !detailed;
    $('damageDetailedAttackNote').textContent = detailedFromPanel ? '六段沿用面板傷害，可調整額外增減傷。' : '六段公式會分別計算素質、武器與卡裝。';
    $('damageDetailedFields').hidden = !detailed;
    $('damageDetailedSplits').hidden = !splitFormula;
    $('damageDetailedAdjustment').hidden = !detailedFromPanel;
    $('damageDetailedSummary').textContent = detailedFromPanel ? '六段公式的額外增減傷' : '六段公式的武器、素質與增傷';
    $('damageDetailedResults').hidden = !detailed;
    const finalLabel = splitFormula ? (magic ? '法終傷' : '物終傷') : '其他終傷';
    $('panel-final').parentElement.firstChild.textContent = finalLabel+'（%）';
    $('panel-range').parentElement.firstChild.textContent = splitFormula && !magic ? '遠傷（%）' : '近／遠距傷害（%）';
    $('damageModifierHint').textContent = splitFormula
      ? '六段模式採用技能原始倍率，技能平衡和全技能終傷會在各自的階段套用。'
      : '技能倍率會帶入已生效的繁星技能平衡與全技能最終傷害。其餘加成可填「其他終傷」。';
    const reduction = Number(reductionSelect.value);
    $('damageCoefficient').textContent = '×'+displayCoefficient.format(remainingFactor(reduction));

    const range = attackRange();
    const skillElement = {'毀滅彗星':'neutral','神秘幻滅':'dark','冰刃斬':'water'}[selectedSkill.skill];
    const silver=applyGear.checked && $('nightSilverBullet').checked && nightPhysical(mode) &&
      silverBulletAtk(true,mode,equipmentJob(),frontItemId(frontProfiles.find(row=>row.name==='武器')),selectedSkill.skill);
    const sourceElement = $('damageAttackElement').value || skillElement || (silver ? 'holy' : '');
    const attackElement = $('damageConvertedElement').value || sourceElement;
    const target = damageTarget();
    const gear = loadoutEffects(mode,range,splitFormula,allocated,attackElement,target);
    const targetElement = target.element;
    const knownTargetElement = Object.hasOwn(attackElements,targetElement);
    const fireBloom = magic && $('damageFireBloom').checked;
    const matchup = elementMatchup({
      attackElement,target:targetElement,targetLevel:target.elementLevel,
      stoneActive:gear.elementCounterActive,fireBloom,trainingTarget:true
    });
    const elementStatus = [attackElement ? '裝備增傷依'+attackElements[attackElement]+'屬性' : '請指定技能／武器屬性'];
    if(gear.elementCounterActive){
      elementStatus.push(!knownTargetElement ? '選擇目標屬性以計算屬剋石命中倍率'
        : (targetElement==='neutral' ? '無屬性目標' : '命中按'+attackElements[matchup.hitElement]+'屬性相剋')+
          ' '+matchup.effectiveness+'%');
    }
    if(fireBloom){
      elementStatus.push(targetElement==='earth' ? '地屬性目標不套用萬紫千紅降火耐'
        : matchup.fireBloomApplies ? '已套用萬紫千紅降火耐' : '萬紫千紅降火耐需火屬性攻擊及已指定的目標屬性');
    }
    $('damageElementStatus').textContent = elementStatus.join('。')+'。';
    const {active:critical,formula:criticalMode} = gear.critical;
    $('damageMeasuredPoints').hidden = !mode || splitFormula;
    $('damageMeasured-crate').parentElement.hidden = !critical;
    const showSpl = magic && !splitFormula && selectedSkill.usesSpl;
    const splInput = $('damageMeasured-spl');
    splInput.parentElement.hidden = $('damageMeasuredSplHint').hidden = !showSpl;
    const panelSPL = showSpl ? value(splInput,null) : null;
    const context = {mode,detailed,splitFormula,allocated,reduction,range,attackElement,matchup,target,attackPanel,panelSPL};
    const stats = skillBonuses(gear.skill,context);
    updateSkillBonuses(stats,skillPanelStats,gear.weapon);
    const calculated = calculateDamage(context,gear,stats,selectedSkill);
    if(whole.running)return calculated;
    if(whole.other && !$('wholeResults').hidden)wholeControls();
    showEnchantTriggers(mode,calculated.values.rank);
    renderPhysicalGains(mode,calculated,range,splitFormula);
    const night=calculated.nightPanel;
    const physicalFormula='物理估算：前段 ATK × 2 ＋ 修正後段 ATK × '+physicalRearScale+
      ' × 對屬性 × 對階級 × 對種族 × 對體型 × 屬性攻擊。加總後再乘近遠傷與 P.ATK。';
    $('physicalFormula').textContent=physicalFormula+' 係數來自夜行使實測，其他職業待驗證。'+
      (calculated.ammoAtk ? ' 銀子彈 ATK +10 已計入後段。' : '');
    const parts=calculated.result?.physical;
    const breakdown=$('physicalBreakdown');
    breakdown.hidden=!parts;
    breakdown.textContent=parts ? '修正後 ATK：前段 '+formatDamage(parts.front)+' ＋ 後段 '+formatDamage(parts.back)+
      ' ＝ '+formatDamage(parts.front+parts.back)+'（未乘近遠傷與 P.ATK）' : '';
    $('nightPanel').hidden=!$('nightMeasured').checked;
    $('nightPanel').textContent=night
      ? '推算 ATK '+night.front+' ＋ '+night.rear+' · '+(!splitFormula && $('damageMeasured-patk').value ? '手填 ' : '')+'P.ATK '+calculated.values.patk+
        ' · POW '+(allocated.POW+stats.POW)+' · CON '+(allocated.CON+stats.CON)
      : '實測基準未啟用。請確認夜行使、Lv.251 配點、物理、武器與裝備效果。';
    scheduleBestPoints(context,gear,calculated);
    showEffectStatus(gear,context);
    const {result,attack,attackBonus,baseAttack,measuredPanel,matkBase,derived,collection,fields,values,awakened,maxMatkBonus,manualUpperBonus,
      calibratedUpperBonus,magicAmplificationBonus,detailInputs,finalBonus,gearValue,pointIncreases,scaledCrystals,originalCooldown,remaining,
      reductionSeconds,timing,aspd,score,rate,dps,targetMdef,mdef,targetDef,def,sizeRate,appliedSizeRate} = calculated;
    renderTraitPanel(stats);
    const autoPanel=night && !atkPanel.hasInput;
    $('damageAtk').placeholder=autoPanel ? String(night.front) : '';
    $('damageAtkRear').placeholder=autoPanel ? String(night.rear) : '';
    $('damageAtkSum').value = autoPanel ? displayNumber.format(night.front+night.rear)
      : Number.isFinite(atkPanel.sum) ? displayNumber.format(atkPanel.sum) : '—';
    $('damagePanelAttackHint').textContent=mode==='physical'
      ? (night ? '兩欄留空會依配裝自動推算。' : '')+
        '請填遊戲前後段，後段為零請填 0。只填前段會視為未加成的基礎 ATK，整筆按後段估算。'
      : '照遊戲填前後段，後段為零請填 0。只填前段時，面板公式會把它當作加成前的基礎值。';
    $('damageMatkSum').value = Number.isFinite(matkPanel.sum) ? displayNumber.format(matkPanel.sum) : '—';
    $('damageMatk').placeholder = allocated && !matkPanel.hasRear ? '依配點自動計算' : '';
    $('detail-traitMatk').placeholder = magic && allocated ? '依配點自動計算' : '';
    const effectiveAttack = $('damageEffectiveAttack');
    const attackName = magic ? 'MATK' : 'ATK';
    effectiveAttack.hidden = splitFormula || !mode || (measuredPanel && !gear.buffs.npcAttack) || (!Number.isFinite(attack) && !attackBonus);
    if(!effectiveAttack.hidden){
      effectiveAttack.textContent = Number.isFinite(attack) ? '實際 '+attackName+' '+displayNumber.format(attack+(calculated.maxRoll??0))
        : '目前固定加成 '+attackName+' '+displayEffect.format(attackBonus);
    }
    const maxStatus=$('damageMaximizeStatus');
    maxStatus.hidden=!calculated.maximizing;
    maxStatus.textContent=!calculated.maximizing ? '' : calculated.maxRoll===null
      ? '武器值最大化未套用，請選擇有基礎 ATK 和武器等級的武器。'
      : '武器值最大化已套用 · 武器浮動上限 ATK +'+displayNumber.format(calculated.maxRoll)+'（體型修正前）';
    if(calculated.cardResidual){
      maxStatus.textContent+='。無限獸人英雄卡片實測校正：僅實傷後段另加約 '+calculated.cardResidual+' ATK，不改面板。';
    }
    $('damageMagicAwakeningSettings').hidden = !awakened;
    const upperBonusSource = manualUpperBonus!==null ? '手填' : calibratedUpperBonus!==null ? '繁星實測校正'
      : Number(gear.weapon.refine)>20 ? '+21 起先按 +20 估算' : '武器資料與評級估算';
    $('damageMagicAwakeningStatus').textContent = !awakened ? ''
      : maxMatkBonus===null ? '請選擇已有基礎 MATK 資料的武器，或填入武器上限增加量。'
      : !Number.isFinite(maxMatkBonus) ? '武器上限追加 MATK 請填 0 以上的整數。'
      : '武器擲值取上限，MATK +'+displayNumber.format(maxMatkBonus)+'（'+upperBonusSource+'）。';
    $('detail-weaponAtk').placeholder = gear.weapon.ATK ?? '';
    $('detail-weaponMatk').placeholder = gear.weapon.MATK ?? '';
    renderEquipmentStats(mode,gear,scaledCrystals);
    const criticalStatus = $('damageCriticalStatus');
    renderCriticalSource(gear.critical);
    if(mode){
      const applies = criticalMode!=='none' && (!splitFormula || !magic || critical);
      const criticalBase = splitFormula && !magic || criticalMode ? 140 : 100;
      const {crit,crate} = damageCriticalFactors(values,criticalBase);
      const label = criticalMode==='skill' ? '技爆版' : criticalMode==='crit' ? '爆傷版' : '依目前公式';
      criticalStatus.textContent = applies && Number.isFinite(crit) && Number.isFinite(crate)
        ? label+'・爆傷 ×'+displayCoefficient.format(crit)+'・C.RATE ×'+displayCoefficient.format(crate)
        : applies ? '請核對爆傷與 C.RATE。' : '本次以未爆擊試算。';
    }else criticalStatus.textContent = '';
    const matkOutput = $('damageMatkEstimate');
    matkOutput.hidden = !magic || !allocated || (splitFormula ? Boolean($('detail-traitMatk').value) : matkPanel.hasInput);
    if(!matkOutput.hidden)matkOutput.textContent = '配點素質 MATK '+displayNumber.format(matkBase+(derived?.MATK||0));

    $('damageActiveFormula').textContent = mode==='physical' ? physicalFormula
      : detailedFromPanel ? '六段以面板公式為基礎，最後乘上額外增減傷。'
      : splitFormula ? '魔法六段公式以有效硬 MDEF 計算魔防倍率，各類終傷分別乘算。'
      : magic ? '魔法傷害＝MATK × MATK% ×（對屬性 × 對階級 × 對種族 × 對體型）× 屬法傷 × 爆傷 × SMATK × CRATE × 終傷類 × 魔防倍率'
      : '選擇物理或魔法以顯示公式。';
    const totals = $('damageTotalValues');
    totals.replaceChildren();
    if(mode){
      if(splitFormula){
        appendTotal(totals,'attack',magic?'卡裝 MATK（含加成）':'卡裝 ATK（含加成）',
          magic?detailInputs.equipmentMatk:detailInputs.cardAtk);
        if(magic)appendTotal(totals,'traitMatk','素質 MATK（含配點）',detailInputs.traitMatk);
      }
      else appendTotal(totals,'attack',mode==='magic'?'實際 MATK':'實際 ATK',attack+(calculated.maxRoll??0));
      if(calculated.cardResidual)appendTotal(totals,'cardResidual','無限獸人英雄卡片・實傷後段估值',calculated.cardResidual);
      if(calculated.ammoAtk)appendTotal(totals,'ammoAtk','銀子彈 ATK',calculated.ammoAtk);
      if(calculated.maxRoll!=null)appendTotal(totals,'weaponRoll','武器值最大化追加 ATK',calculated.maxRoll);
      if(awakened && Number.isFinite(maxMatkBonus))appendTotal(totals,'weaponMatkUpper','魔法醒悟追加 MATK',maxMatkBonus);
      if(magicAmplificationBonus)appendTotal(totals,'magicAmplification','魔力增幅',magicAmplificationBonus,'%');
      for(const [key,label] of fields){
        const points = ['patk','smatk','crate'].includes(key);
        const activeLabel = key==='final' ? finalLabel : key==='range' && range ? range+'傷害' : label.replace('（%）','');
        appendTotal(totals,key,activeLabel,values[key],points?'':'%');
      }
      for(const [key,label] of [...finalGroups,...gearFinalGroups,['areaDamage','範圍增傷']]){
        const bonus = finalBonus(key);
        if(bonus)appendTotal(totals,key,label,bonus,'%');
      }
      for(const [name,unit] of supportBonuses){
        const key = name+unit;
        const bonus = gearValue(key);
        if(bonus)appendTotal(totals,key,name,bonus,unit);
      }
      if(gearValue('recastChance'))appendTotal(totals,'recastChance','再次施放機率',gearValue('recastChance'),'%');
      if(magic && (targetMdef>0 || mdef.ignore)){
        appendTotal(totals,'ignoreMdef','無視 MDEF',mdef.ignore,'%');
        appendTotal(totals,'effectiveMdef','有效硬 MDEF',mdef.effective);
        appendTotal(totals,'mdefMultiplier','魔防傷害倍率',mdef.multiplier*100,'%');
      }
      if(mode==='physical' && (targetDef>0 || def.ignore)){
        appendTotal(totals,'ignoreDef','無視 DEF',def.ignore,'%');
        appendTotal(totals,'effectiveDef','有效硬 DEF',def.effective);
        appendTotal(totals,'defMultiplier','物防傷害倍率',def.multiplier*100,'%');
      }
      if(!magic && sizeRate!==100){
        appendTotal(totals,'weaponSizeRate','武器體型倍率'+(appliedSizeRate!==sizeRate?'（免除懲罰）':''),appliedSizeRate,'%');
      }
      if(knownTargetElement && (gear.elementCounterActive || attackElement)){
        appendTotal(totals,'hitElementEffectiveness',gear.elementCounterActive ? '屬剋石命中倍率' : '屬性命中倍率',matchup.effectiveness,'%');
      }
      if(matchup.fireBloomApplies)appendTotal(totals,'fireResistance','萬紫千紅火耐性',-100,'%');
      for(const [key,label] of pointIncreaseTerms){
        const bonus = pointIncreases[key];
        if(bonus && key in values)appendTotal(totals,key+'Increase',label+' 結晶換算加成',bonus,'%');
        if(scaledCrystals[key])appendTotal(totals,key+'Crystal',label+' 結晶折算',scaledCrystals[key]);
      }
      const allSkill = splitFormula ? detailInputs.allSkill : gearValue('allSkill');
      if(allSkill)appendTotal(totals,'allSkill','全技能傷害',allSkill,'%');
      const specificSkill = splitFormula ? detailInputs.specificSkill : gearValue('specificSkill');
      if(specificSkill)appendTotal(totals,'specificSkill','特定技能增傷',specificSkill,'%');
      if(stats['技能終傷%'])appendTotal(totals,'skillFinal','全技能終傷（配裝與收藏）',stats['技能終傷%'],'%');
      if(allocated)appendTotal(totals,'BLV','Base Lv.',allocated.BLV);
      for(const key of [...characterStatKeys,...resourceStatKeys]){
        if(key==='SPL' && panelSPL!==null){
          appendTotal(totals,key,'面板 SPL（技能用）',panelSPL);
          continue;
        }
        if(stats[key] || allocated?.[key])appendTotal(totals,key,key,(allocated?.[key]||0)+stats[key],key.endsWith('%')?'%':'');
      }
    }
    const detailedResults = $('damageDetailedResults');
    detailedResults.replaceChildren();
    if(detailed){
      const kind = magic ? 'MATK' : 'ATK';
      const labels = detailedFromPanel ? ['面板前段 '+kind,'面板後段 '+kind,'實際 '+kind,'套用攻擊加成','技能傷害','最終傷害']
        : ['前段總 '+kind,'武器總 '+kind,'後段總 '+kind,'全段總 '+kind,'技能傷害','最終傷害'];
      labels.forEach((label,index)=>
        appendTotal(detailedResults,'stage'+(index+1),label,result?.stages?.[index])
      );
    }

    const calibrated=result?.uncalibrated!==undefined;
    $('nightNeutralStatus').textContent=!$('nightNeutral').checked ? '' : calibrated
      ? calculated.urStage ? `Duck 競標校正已套用 · UR 累加 ${calculated.urStage} 顆。依未觸發實測估算，觸發組合待驗證。`
      : calculated.duckFit ? 'Duck 競標校正已套用。豪傑依普攻增幅推估，警惕共用猛瑪兩招的相對差額。觸發組合為預估。'
      : '依未觸發基準和豪傑普攻差額估算，警惕沿用手盾組的防禦差額。僅適用相符的無屬實測配置。'
      : '未使用校正。請套用完整無屬實測，選圓桌或警惕並保留自動面板、無屬首領與預設減傷。';
    $('nightRawHit').hidden=!calibrated;
    $('nightRawHit').textContent=calibrated ? '原公式減傷後 '+formatDamage(result.uncalibrated)+' · 無屬實測校正 ×'+result.correction.toFixed(5) : '';
    $('damageBefore').textContent = result ? displayNumber.format(result.before) : '—';
    const {cast,profile,limit}=calculated;
    $('damageHits').placeholder='自動 '+profile.hits+' 下';
    $('damageBasisLabel').textContent=cast?.divisor>1
      ? (cast.divisor===cast.hits ? '減傷後整招傷害' : '減傷後 '+cast.divisor+' 下傷害')
      : '減傷後單下傷害';
    $('damageHitSummary').textContent=cast
      ? '平均單下 '+formatDamage(cast.single)+' × '+cast.hits+' 下 ＝ 每招 '+formatDamage(cast.total)
      : result ? '請輸入 1～999 的整數段數。' : '';
    const customHits=$('damageHits').value || $('damageHitBasis').value;
    $('damageHitNote').textContent=!cast ? '' : customHits ? '已自訂段數或公式範圍' : profile.note;
    $('damageDpsLimit').textContent=limit?.dps!=null
      ? '未達無詠唱門檻。若無變動詠唱，上限約 '+formatDamage(limit.dps)+' DPS（每秒 '+displayNumber.format(limit.rate)+' 招）' : '';
    const hit=$('damageAfter');
    hit.textContent = result ? formatSingleHit(result.after) : '—';
    if(result?.after>=10_000_000)hit.title=formatDamage(result.after);
    else hit.removeAttribute('title');
    const drain = gearValue('spDrain');
    $('damageSpDrain').hidden = !drain;
    $('damageSpDrain').textContent = drain ? '德古拉伯爵卡片有 10% 機率吸收物理傷害的 '+drain+'% 為 SP'+
      (result ? '，本次觸發約可回復 '+formatDamage(Math.floor(result.after*drain/100))+' SP。' : '。') : '';
    const defense = magic ? mdef : def;
    const targetDefense = magic ? targetMdef : targetDef;
    $('damageDefenseStatus').textContent = mode && Number.isFinite(targetDefense)
      ? (magic?'硬 MDEF ':'硬 DEF ')+targetDefense+' → '+defense.effective+' · 無視 '+displayNumber.format(defense.ignore)+'%'+(defense.fromSkill?'（機關槍版夜裡的警惕）':'')
      : '';
    currentCooldown = {remaining,stoneActive:gear.cooldownStoneActive};
    renderBattleBuffs(gear.buffs,aspd);
    $('damageCastInputs').hidden = Boolean(allocated);
    $('damageDps').textContent = dps===null ? '—' : formatDamage(dps);
    const castState=timing.cycle!==null ? (rate ? '依實測施放間隔' : '請填正數秒數')
      : timing.noVariable ? 'Renewal 參考無變動詠唱'
      : score===null ? '請確認 DEX 與 INT。'
      : (score>=castStatThreshold ? '素質無變動詠唱' : '尚未達到素質無變動詠唱')+' · '+score+'／'+castStatThreshold;
    $('damageCastStatus').textContent=castState+(rate ? ' · '+displayNumber.format(rate)+' 招／秒'+(cast ? ' · '+displayNumber.format(rate*cast.hits)+' 下／秒' : '') : '');
    const cooldownBonus = reductionSeconds ? ' · 總調整 '+displayEffect.format(reductionSeconds)+' 秒' : '';
    $('damageCooldownStatus').textContent = Number.isNaN(originalCooldown) ? '請確認技能基礎冷卻。'
      : remaining===null ? '基礎冷卻待確認，顯示理論上限'+cooldownBonus
      : (remaining===0 ? '技能無冷卻' : '剩餘冷卻 '+remaining+' 秒')+cooldownBonus;
    $('damageCastAssumption').hidden = !rate || timing.cycle!==null;
    $('damageCastAssumption').textContent = timing.noVariable || $('damageBaseFixedCast').value || $('damageBaseAfterCast').value
      ? '剩餘固定詠唱 '+displayNumber.format(timing.fixed)+' 秒 · 剩餘共同延遲 '+displayNumber.format(timing.after)+' 秒'
      : '固定詠唱及共同延遲以 0 秒估算。';
    const penetration = factor(finalBonus('penetrationFinal'));
    const combo = factor(finalBonus('comboDamage'));
    for(const [id,multiplier] of [
      ['damagePenetrationMultiplier',penetration],['damageComboMultiplier',combo],['damageCombinedMultiplier',penetration*combo]
    ])$(id).textContent = mode && Number.isFinite(multiplier) ? '×'+displayCoefficient.format(multiplier) : '—';
    const recastChance = gearValue('recastChance');
    $('damageRecast').hidden = !result || !recastChance;
    $('damageRecastExpected').textContent = result && recastChance ? formatDamage(result.after*factor(recastChance)) : '';
    const damageMessage = result ? (collection.needsRange ? '選擇近／遠距類型以套用對應收藏。' : '')
      : !selectedSkill.skill && !Number.isFinite(selectedSkill.original) ? '請選擇職業與技能，或手動填入技能倍率。'
      : selectedSkill.skill==='消除噩夢' ? '此技能沒有傷害倍率。'
      : !mode ? '請選擇傷害類型。'
      : !Number.isFinite(splitFormula ? selectedSkill.original : selectedSkill.percent) ? '請在「技能倍率與角色素質」填入有效倍率。'
      : !splitFormula && !Number.isFinite(baseAttack) ? '填入面板數值以計算傷害。'
      : '請核對傷害面板數值。';
    const manualMode=defaultMode && mode!==defaultMode ? '已手選'+(magic?'魔法':'物理')+'傷害。' : '';
    const manualRange=!magic && autoRange && range!==autoRange ? '已手選'+range+'傷害。' : '';
    const gearMessage = applyGear.checked ? '' : '繁星技能平衡與裝備效果目前關閉。';
    $('damageMessage').textContent = [gearMessage,manualMode,manualRange,damageMessage].filter(Boolean).join(' ');
    renderCastComparison();
    renderEquipmentComparison(context,gear,calculated);
    equipmentPicker?.update();
  }

  function renderEquipmentStats(mode,{skill,panel,crystalPoints,weapon},scaledCrystals){
    const list = $('damageAppliedGearStats');
    list.replaceChildren();
    for(const key of [...characterStatKeys,...resourceStatKeys]){
      const amount = collectionSimulation.statBonus(key,skill);
      if(amount)appendTotal(list,key,key.replace('%','（%）'),amount,key.endsWith('%') ? '%' : '',displayEffect);
    }
    for(const [key,label,unit] of [
      ['atk','ATK',''],['matk','MATK',''],['atkPercent','ATK','%'],['matkPercent','MATK','%'],
      ...pointIncreaseTerms.map(([key,label])=>[key,label,'']),['crit','爆傷','%'],
      ['掉寶率%','掉寶率','%'],['擊殺經驗值%','擊殺經驗值','%']
    ]){
      const scaled = key in scaledCrystals ? scaledCrystals[key]-(crystalPoints[key]||0) : 0;
      const amount = (panel.get(key)||0)+scaled;
      if(amount)appendTotal(list,key,unit ? label+'（%）' : label,amount,unit,displayEffect);
    }
    const attackName = mode==='magic' ? 'MATK' : 'ATK';
    if(mode && weapon[attackName])appendTotal(list,'weapon'+attackName,'武器基礎 '+attackName,weapon[attackName]);
    $('damageAppliedGearSection').hidden = !list.childElementCount;
  }

  skillCalculator.addEventListener('starro-skill-change', event => {
    const next = event.detail;
    const changedJob = next.job !== selectedSkill.job;
    const changedSkill = next.skill !== selectedSkill.skill || next.level !== selectedSkill.level;
    if(!whole.running && ['圓桌舞蹈','夜裡的警惕'].includes(next.skill) && next.skill!==selectedSkill.skill && skillCalculator.dataset.ready==='true'){
      $('damageAttackArea').value = 'area';
    }
    selectedSkill = next;
    attackProfile = STARRO_SKILL_COOLDOWNS.attackProfile(next.skill);
    if(whole.running){
      if(changedSkill && !updatingSkillBonuses){
        syncSkillCooldown();
        for(const id of timingFields)$(id).value='';
      }
      return;
    }
    if(changedJob && whole.other){
      whole.other=null;
      whole.side='A';
      wholeControls();
      $('wholeMessage').textContent='已切換職業，請以目前配裝重新複製 A 到 B。';
    }
    if(changedSkill && !changedJob)previewRecommendation();
    if(changedJob || changedSkill){
      syncSkillCooldown();
      $('damageCastCycle').value='';
      $('damageHits').value='';
      $('damageHitBasis').value='';
      $('damageBaseFixedCast').value = '';
      $('damageBaseAfterCast').value = '';
    }
    if(changedJob){
      renderJobPortrait(next.job);
      const row = frontProfiles.find(profile => profile.name==='武器');
      const previous = {[row.variant.id]:row.variant.value,
        ...Object.fromEntries(row.enchants.map(({select}) => [select.id,select.value]))};
      const ids = weaponReference.byJob[next.job]?.[row.equipment.value] || [];
      if(!ids.includes(row.variant.value)){
        for(const {select} of row.enchants)previous[select.id] = '';
      }
      refreshFrontProfile(row,previous);
      const shoes = frontProfiles.find(profile=>profile.name==='鞋子');
      const lifeBoot = shoes.equipment.value.startsWith(lifeCycle.family);
      if(lifeBoot){
        const id = shoes.variant.value;
        refreshFrontProfile(shoes,{[shoes.variant.id]:id});
        if(id!==shoes.variant.value)$('damageShoeGearActive').checked = false;
      }
      const head = frontProfiles.find(profile=>profile.name==='頭上');
      const conviction = head.equipment.value===convictionFamily;
      if(conviction)refreshFrontProfile(head,{[head.variant.id]:head.variant.value});
      refreshFrontCards();
      previewRecommendation();
      if(row.equipment.value && !row.variant.parentElement.hidden)row.group.open = true;
    }
    if(!updatingSkillBonuses){
      renderDamage();
      if(skillCalculator.dataset.ready==='true')saveLoadout();
    }
  });

  document.addEventListener('starro-config-applied',()=>{
    refreshAffixOptions(null,true);
    refreshCollection();
  });
  window.addEventListener('storage',event => {
    if(event.key===GuildCollection.key)renderDamage();
    if(event.key === charPoints.storageKey || event.key === null){
      readCharacterPlan();
      renderDamage();
    }
    if(event.key === collectionSimulation.progressKey || event.key === null)refreshCollection();
    if(event.key === researchProfile.savedKey || event.key === null){
      research = readResearch();
      renderDamage();
    }
  });
  const balanceWeapon = frontProfiles.find(row=>row.name==='武器');
  function enableWeaponBalance(){
    if(!Object.hasOwn(STARRO_WEAPON_ENERGIES.labels,balanceWeapon.equipment.value))return;
    applyGear.checked = true;
    balanceWeapon.group.open = true;
  }

  page.addEventListener('input', event => {
    if(event.target.closest('#damagePointBuffOptions') && event.target.type==='checkbox')manualPoints();
    if(event.target===applyResearch)techChosen=true;
    if(event.target.closest('#damageVipOptions') || event.target===autoPoints){
      if(autoPoints.checked && !techChosen && research.learned)applyResearch.checked=true;
      allowBasic=true;
      if(autoPoints.checked){
        for(const {toggle} of pointBuffControls)toggle.checked=false;
      }
    }
    if(event.target===criticalMenu && !criticalMenu.disabled)manualCritical = criticalMenu.value;
    if(event.target.closest('#damageDropChoices') || event.target.id==='damageDropProc')return;
    if(['frontCard6','frontSlot6','frontVariant6'].includes(event.target.id))$('frontCardCondition6').checked = false;
    if(['frontSlot7','frontEnchant7-3'].includes(event.target.id))$('damageShoeAwakeningActive').checked = false;
    if(['frontSlot3','frontVariant3','frontSlot6','frontVariant6','frontSlot7','frontVariant7','frontCard7'].includes(event.target.id)){
      $('damageShoeGearActive').checked = false;
    }
    const shadow = backSlots.find(row => row.equipment===event.target);
    if(shadow)refreshShadowEnchant(shadow);
    const numberMenu = numberMenus.get(event.target);
    if(numberMenu){
      const selected = event.target.value;
      if(selected==='@previous' || selected==='@next'){
        renderNumberMenu(event.target,numberMenu.config,numberMenu.value,numberMenu.pageIndex+(selected==='@next'?1:-1));
        return;
      }
      numberMenu.value = selected;
    }
    const affix = affixFields.find(field => field.select === event.target || field.amount === event.target);
    if((event.target.id.endsWith('UrStone') && criticalStones.has(event.target.value)) ||
      (affix?.select===event.target && isCriticalBook(affix)))applyGear.checked = true;
    if(affix?.select === event.target)updateAffixAmount(affix);
    if(affix?.amount === event.target)validateAffixAmount(affix);
    if(event.target.dataset.frontSpec){
      event.target.querySelector('option:disabled:not(:checked)')?.remove();
      const row = frontProfiles.find(item => 'damageRefine'+item.index===event.target.id);
      if(row){
        if(Number(frontSpec(row.index,'Refine'))>=frontRefineMinimum){
          const grade = $('damageGrade'+row.index);
          if(!grade.value)grade.value = 'SS';
          grade.querySelector('option:disabled:not(:checked)')?.remove();
        }
        showFrontCard(row);
      }
    }
    const profile = frontProfiles.find(row => [row.equipment,row.variant,...row.cards].includes(event.target));
    if(profile && event.target===profile.equipment){
      if(profile.name==='鎧甲'){
        for(const field of affixFields)if(field.source==='frontArmor')field.select.value='';
        refreshAffixOptions(null,false,true);
      }
      profile.guideEnchants.value = '';
      profile.catalogId.value = '';
      defaultEquipmentSpecs(profile);
      refreshFrontProfile(profile);
      refreshFrontCards();
      if((profile.variant || profile.talismanSettings || profile.name==='鞋子') && profile.equipment.value)profile.group.open = true;
    }else if(profile && event.target===profile.variant){
      if(profile.name==='頭下'){
        profile.equipment.value = frontReference.gear[profile.variant.value]?.[0] || '';
        profile.catalogId.value = '';
        profile.guideEnchants.value = '';
        if(profile.variant.value)profile.group.open = true;
      }
      refreshFrontProfile(profile,{[profile.variant.id]:profile.variant.value});
      refreshFrontCards();
    }else if(profile){
      refreshFrontCards();
    }
    const legacyEnchant = event.target.querySelector('option[data-legacy-front-enchant]:disabled:not(:checked)');
    if(legacyEnchant){
      legacyEnchant.remove();
      if(event.target.options.length===1)event.target.parentElement.hidden = true;
    }
    const weaponSelection = event.target===balanceWeapon.equipment || event.target===balanceWeapon.variant;
    const weaponEnchant = balanceWeapon.enchants.some(({hole,select})=>
      (hole===3 || hole===4) && event.target===select && !select.selectedOptions[0]?.disabled);
    if(event.target.value && (weaponSelection || weaponEnchant))enableWeaponBalance();
    if(event.target.stacks)event.target.stacks.value='0';
    if(event.target.hasAttribute('data-damage-persist'))saveLoadout();
    if(event.target === applyCollection){
      refreshCollection();
      return;
    }
    if(['damageAttackRange','damageTrainingElement','damageTrainingRank'].includes(event.target.id))previewRecommendation();
    if(['BLV','INT'].includes(event.target.name) && skillCalculator.contains(event.target))renderDamage();
    if($('damageRuneOptions').contains(event.target) && event.target.type === 'checkbox')renderRunes();
    if(event.target === type || event.target.closest('#physicalGains') || event.target.hasAttribute('data-damage-persist') ||
      ['damageHits','damageHitBasis','damageCastCycle','damageBaseFixedCast','damageBaseAfterCast','damageDropChance'].includes(event.target.id))renderDamage();
  });

  function initEquipmentSearch(){
    const details = $('damageEquipmentSearch');
    const slot = $('damageEquipmentSearchSlot');
    const query = $('damageEquipmentSearchQuery');
    const status = $('damageEquipmentSearchStatus');
    const results = $('damageEquipmentSearchResults');
    const allSlots = [...frontProfiles,...backSlots];
    slot.replaceChildren(...allSlots.map(row=>new Option(row.name,row.name)),new Option('卡片','卡片'));
    slot.value = '武器';
    let generation = 0;

    function choose(item){
      const row = allSlots.find(row=>row.name===slot.value);
      if(backSlots.includes(row)){
        row.equipment.value = '+10 '+item.name+(item.id ? ' (#'+item.id+')' : '');
        row.equipment.dispatchEvent(new Event('input',{bubbles:true}));
      }else{
        const knownBoots = row.name==='鞋子' && shoeEnchants.itemFamilies[item.id];
        const family = knownBoots || (row.variant && row.equipment.tagName==='SELECT' &&
          Object.entries(frontReference.families).find(([family,ids])=>ids.includes(item.id) && [...row.equipment.options].some(option=>option.value===family))?.[0]);
        if(family && row.name==='武器' && !weaponReference.byJob[equipmentJob()]?.[family]?.includes(item.id)){
          status.textContent = '請先選擇可裝備此武器的職業。';
          return;
        }
        if(family===lifeCycle.family && !frontModel('鞋子',family,item.id).ids.includes(item.id)){
          status.textContent = '請先選擇可裝備此戰靴的職業。';
          return;
        }
        if(family===convictionFamily && !frontModel('頭上',family,item.id).ids.includes(item.id)){
          status.textContent = '請先選擇可裝備此信念頭的職業。';
          return;
        }
        const option = family || item.name;
        if(row.equipment.tagName==='SELECT' && ![...row.equipment.options].some(entry=>entry.value===option)){
          row.equipment.add(new Option(item.name+(item.id ? '（'+item.id+'）' : ''),option));
        }
        row.equipment.value = option;
        defaultEquipmentSpecs(row);
        if(row.name==='鞋子')$('damageShoeAwakeningActive').checked = false;
        if(['鞋子','鎧甲','披肩'].includes(row.name))$('damageShoeGearActive').checked = false;
        row.catalogId.value = family ? '' : item.id || '';
        row.guideEnchants.value = '';
        refreshFrontProfile(row,family ? {[row.variant.id]:item.id} : {});
        refreshFrontCards();
        row.group.open = true;
        if(row===balanceWeapon)enableWeaponBalance();
        saveLoadout();
        renderDamage();
      }
      equipmentPicker?.show(row.equipment.closest('.damage-slot-card'));
      status.textContent = '已將 '+item.name+' 加入'+row.name+'。';
    }

    function result(item){
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = item.name+(item.id ? '（'+item.id+'）' : '');
      const add = document.createElement('button');
      add.type = 'button';
      add.textContent = '加入';
      add.setAttribute('aria-label','加入 '+item.name);
      add.addEventListener('click',()=>{
        if(slot.value!=='卡片')return choose(item);
        query.value=item.id;
        search();
      });
      li.append(name,add);
      return li;
    }

    function showCard(id){
      const card = frontReference.cards[id];
      const name = card?.[0] || catalogEquipment.get(id)?.name;
      slot.parentElement.hidden = true;
      results.replaceChildren();
      if(!card){
        status.textContent = name+' 的測傷效果待核對。';
        return;
      }
      for(const row of frontProfiles){
        if(!cardFits(row,id) || !frontItem(row)?.[1])continue;
        for(const select of row.cards){
          if(select.disabled)continue;
          const entry = document.createElement('li');
          const label = document.createElement('span');
          label.textContent = select.getAttribute('aria-label')+' · '+select.selectedOptions[0].textContent;
          const insert = document.createElement('button');
          insert.type = 'button';
          insert.disabled = resolveFrontCard(row,select.value)===id;
          insert.textContent = insert.disabled ? '已插卡' : select.value ? '更換卡片' : '插入';
          insert.setAttribute('aria-label',insert.textContent+' '+select.getAttribute('aria-label'));
          insert.addEventListener('click',()=>{
            if(![...select.options].some(option=>option.value===id))select.add(new Option(name+'（'+id+'）',id));
            select.value = id;
            row.group.open = true;
            select.dispatchEvent(new Event('input',{bubbles:true}));
            equipmentPicker?.show(row.equipment.closest('.damage-slot-card'));
            select.focus();
          });
          entry.append(label,insert);
          results.append(entry);
        }
      }
      const job = frontReference.upgradedCapeJobs[id];
      const hint = job && job!==equipmentJob() ? '適用職業為'+job+'。'
        : results.childElementCount ? '請選擇卡槽。' : '目前的'+card[1]+'沒有支援這張卡的可用卡槽。';
      status.textContent = name+'（'+id+'）'+hint+(card[2].length ? '' : '卡片的單獨效果待核對。');
    }

    async function search(){
      const sequence = ++generation;
      const name = query.value.trim();
      const id = name.replace(/^#(?=\d+$)/,'');
      refreshCardSearch = null;
      slot.parentElement.hidden = false;
      results.replaceChildren();
      if(!name){status.textContent = '';return;}
      if(!isDamageSelectable(id,name)){
        status.textContent = '測傷區已移除此型號。可在頭上選擇信念頭。';
        return;
      }
      if(/^\d+$/.test(id) && frontReference.cards[id]){
        refreshCardSearch = ()=>showCard(id);
        refreshCardSearch();
        return;
      }
      status.textContent = '搜尋裝備圖鑑…';
      try{
        const index = await STARRO_EQUIPMENT_SEARCH.load();
        if(sequence!==generation)return;
        catalogEquipment = index.entries;
        if(index.entries.get(id)?.slots.includes('卡片')){
          showCard(id);
          return;
        }
        const matches = STARRO_EQUIPMENT_SEARCH.search(index,id,slot.value)
          .filter(item=>isDamageSelectable(item.id,item.name));
        if(slot.value==='卡片'){
          status.textContent=matches.length ? '找到 '+matches.length+' 張卡片，選擇後可指定卡槽。':'找不到相符卡片。';
          results.replaceChildren(...matches.map(result));
          return;
        }
        status.textContent = matches.length ? '找到 '+matches.length+' 筆裝備。' : '目前部位找不到相符裝備，可記錄自訂名稱。';
        results.replaceChildren(...(matches.length ? matches : [{name}]).map(result));
      }catch{
        if(sequence===generation){
          status.textContent = '圖鑑暫時無法載入，可記錄自訂名稱。';
          if(slot.value!=='卡片')results.replaceChildren(result({name}));
        }
      }
    }

    query.addEventListener('input',search);
    slot.addEventListener('change',search);
    const requested = new URLSearchParams(location.search).get('equipment');
    if(requested && /^\d+$/.test(requested) || frontProfiles.some(row=>row.catalogId.value)){
      STARRO_EQUIPMENT_SEARCH.load().then(({entries})=>{
        catalogEquipment = entries;
        for(const row of frontProfiles.filter(row=>row.catalogId.value))refreshFrontProfile(row,loadoutSnapshot());
        refreshFrontCards();
        renderDamage();
        if(requested && /^\d+$/.test(requested)){
          const first = entries.get(requested)?.slots.find(name=>allSlots.some(row=>row.name===name));
          if(first)slot.value = first;
          details.open = true;
          query.value = requested;
          search();
        }
      }).catch(()=>{
        if(requested){details.open=true;query.value=requested;search();}
      });
    }
  }
  initEquipmentSearch();
  initStatScreenshot();
  equipmentPicker=StarroEquipmentPicker.bind({
    frontName(index){
      const row=frontProfiles[index];
      const name=frontReference.gear[frontItemId(row)]?.[0] || row.equipment.value.trim();
      const level=frontSpec(index,'Refine'),grade=frontSpec(index,'Grade');
      return name ? [level && '+'+level,grade,name].filter(Boolean).join(' ') : '';
    },
    shadowName:index=>backSlots[index-costumeSlots.length].equipment.value.trim()
  });
  if(comparison)initEquipmentComparison();
  const panelLinks = [$('damageManualPanelLink'),$('damageDetailedAttackLink'),$('damageEffectLink'),$('damageDropLink')];
  for(const link of panelLinks){
    link.addEventListener('click',()=>{page.querySelector(link.hash).open = true;});
  }
  const openPanelFromHash = ()=>{
    const link = panelLinks.find(link=>link.hash===location.hash);
    if(link)page.querySelector(link.hash).open = true;
  };
  window.addEventListener('hashchange',openPanelFromHash);
  openPanelFromHash();
  readCharacterPlan();
  syncSkillCooldown();
  refreshCollection();
  renderRunes();
})();
