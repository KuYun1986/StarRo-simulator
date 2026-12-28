/* Map explicit equipment effects to the existing damage-panel inputs. */
const StarroDamageLoadout = (() => {
  'use strict';

  const rules = new Map();
  const register = (names,key,mode,condition) => {
    for(const name of names)rules.set(name,{key,mode,condition});
  };
  register(['ATK'],'atk','physical');
  register([effectKey('吸收物理傷害為 SP（10% 機率）','%')],'spDrain','physical');
  register(['MATK'],'matk','magic');
  register(['ATK%'],'atkPercent','physical');
  register(['MATK%'],'matkPercent','magic');
  register(['P.ATK','PATK'],'patk','physical');
  register(['S.MATK','SMATK'],'smatk','magic');
  register(['C.RATE','CRATE'],'crate');
  register(['P.ATK%'],'patkIncrease','physical');
  register(['S.MATK%'],'smatkIncrease','magic');
  register(['C.RATE%'],'crateIncrease');
  register(['暴擊傷害%','爆擊傷害%'],'crit');
  register(['物理攻擊傷害%','物理終傷%'],'final','physical');
  register(['魔法終傷%'],'final','magic');
  register(['全技能傷害%'],'allSkill');
  register(['特定技能增傷%'],'specificSkill');
  register(['武器第 4 詞最終傷害%'],'weaponFinal4');
  register(['武器第 5 詞最終傷害%'],'weaponFinal5');
  register(['全屬性魔法終傷%'],'elementFinal','magic');
  register(['近遠距離物理終傷%'],'rangedFinal','physical');
  register(['近距離物理終傷%'],'shadowMeleeFinal','physical','近距離');
  register(['遠距離物理終傷%'],'rangedFinal','physical','遠距離');
  register(['爆擊最終傷害%'],'critFinal',null,'爆擊');
  register(['對無屬性怪物的物理傷害%'],'element','physical','無屬性目標');
  register(['對闇屬性敵人傷害%'],'element',null,'闇屬性');
  register(['對五行屬性敵人傷害%'],'element',null,'五行屬性敵人');
  register(['對無形敵人傷害%'],'race',null,'無形');
  register(['遠距離攻擊增加%','遠距離物理傷害%','遠距離物理攻擊%','UR服飾魔法書(遠攻)%'],'range','physical','遠距離');
  register(['近距離物理傷害增加%','近距離物理傷害%','近距離物理攻擊%','UR服飾魔法書(近攻)%'],'range','physical','近距離');
  register(['近/遠距離物理傷害%'],'range','physical');
  register(['武器攻擊力%'],'weaponAtkPercent','physical');
  register(['無視全種族魔法防禦%','無視所有種族的魔法防禦%','無視全階級的魔法防禦%','無視 MDEF%'],'ignoreMdef','magic');
  register(['無視全種族物理防禦%'],'ignoreDef','physical');
  register(['無視一般怪物的魔法防禦%'],'ignoreMdef','magic','一般魔物');
  register(['無視武器體型懲罰','刪除對武器大小的懲罰'],'ignoreWeaponSize','physical');
  register([effectKey('固定詠唱時間（不疊加）','%')],'nonStackingFixedCast');
  register(['全屬性魔法傷害增加%','全屬性魔法攻擊力%','全屬性魔法傷害%','全屬性魔法攻擊%','UR服飾魔法書(元素魔法)%'],'elementMagic','magic');
  register(['屬性魔物物理%'],'element','physical');
  register(['屬性魔物魔法%'],'element','magic');
  register(['UR服飾魔法書(屬性詛咒)%','全屬性物理傷害%','全屬性物理攻擊%'],'element','physical');
  register(['UR服飾魔法書(種族物理傷害)%'],'race','physical');
  register(['UR服飾魔法書(種族魔法傷害)%'],'race','magic');
  register(['UR服飾魔法書(背刺)%'],'backFinal',null,'背面');
  register(['UR服飾魔法書(物理範圍)%','範圍物理攻擊時最終傷害%'],'areaDamage','physical','範圍');
  register(['UR服飾魔法書(魔法範圍)%','範圍魔法攻擊時最終傷害%'],'areaDamage','magic','範圍');
  register(['單體物理攻擊時最終傷害%'],'final','physical','單體');
  register(['單體魔法攻擊時最終傷害%'],'final','magic','單體');
  register(['在魔物背後物理攻擊時最終傷害%'],'backFinal','physical','背面');

  const supportBonuses = [
    ['卡片的基礎掉落率','%'],['無視所有種族物理抗性','%'],['無視所有種族魔法抗性','%'],
    ['掉寶率','%'],['擊殺經驗值','%'],['CRI',''],['HIT',''],['HIT','%'],['FLEE',''],['ASPD',''],['ASPD','%'],['DEF',''],['DEF','%'],['MDEF',''],['RES',''],['MRES',''],['H.PLUS',''],
    ['技能 SP 消耗','%'],['SP自然恢復速度','%'],['攻擊後延遲','%'],['技能後延遲','%'],
    ['變動詠唱','%'],['固定詠唱','秒'],['固定詠唱','%'],['全技能冷卻','秒'],['誘導攻擊機率','%'],
    ['恢復量','%'],['受到近距離物理傷害','%'],['受到遠距離攻擊的傷害','%'],
    ['治癒量','%'],['被治癒量','%'],['解除觸發機率','%'],['受到的物理與魔法最終傷害','%'],
    ['部分恢復道具的 HP 恢復效果','%'],
    ['全體型傷害抗性','%'],['全階級傷害抗性','%'],['全種族傷害抗性','%'],['全屬性傷害抗性','%'],
    ['受到的全屬性傷害','%'],['受物理／魔法攻擊時魔法效果解除 Lv.5 觸發機率','%'],
    ['來自玩家受到的傷害','%'],['聖、毒屬性傷害抗性','%'],['暗屬性傷害抗性','%'],['毒、暗屬性傷害抗性','%'],
    ['火、水、風、地、暗、不死屬性傷害抗性','%'],['念、暗、毒屬性傷害抗性','%'],
    ['受物理／魔法攻擊時解除 Lv.5 觸發機率','%'],
    ['必中攻擊','%'],['擊退免疫','%'],['魔法免疫（含治癒術）','%'],
    ['抗性上限','%'],['ASPD 上限',''],['完全迴避',''],['無屬性傷害抗性','%'],['聖屬性傷害抗性','%']
  ];
  for(const [name,unit] of supportBonuses)register([effectKey(name,unit)],name+unit);

  register(['掉落率%'],'掉寶率%');
  const attackElements = {
    neutral:'無',water:'水',earth:'地',fire:'火',wind:'風',poison:'毒',holy:'聖',dark:'闇',ghost:'念',undead:'不死'
  };

  function attackElementBonusTerms(element,mode){
    const label = attackElements[element];
    const type = mode==='magic' ? '魔法' : '物理';
    if(!label)return [];
    const names = element==='dark' ? [label,'暗'] : [label];
    return names.flatMap(name=>['傷害','攻擊','攻擊力','攻擊傷害'].map(term=>name+'屬性'+type+term+'%'));
  }

  for(const [element,label] of Object.entries(attackElements)){
    for(const [mode,key] of [['physical','elementAttack'],['magic','elementMagic']]){
      register(attackElementBonusTerms(element,mode),key,mode,label+'屬性攻擊');
    }
  }

  // Renewal 屬性相剋參考值，四欄為目標屬性 Lv.1～4。
  // https://github.com/rathena/rathena/blob/master/db/re/attr_fix.yml
  const elementCounters = {
    water:[['wind'],[150,175,200,200]],earth:[['fire'],[150,175,200,200]],
    fire:[['water'],[150,175,200,200]],wind:[['earth'],[150,175,200,200]],
    poison:[['water','earth','fire','wind'],[150,150,125,125]],
    holy:[['dark','undead'],[125,150,175,200]],dark:[['holy'],[125,150,175,200]],
    ghost:[['ghost'],[125,150,175,200]],undead:[['holy','fire'],[125,150,175,200]]
  };

  // Renewal Lv.4 命中倍率，表中省略 100% 的攻守組合。
  // https://github.com/rathena/rathena/blob/f8c5cd955264dfe9948d69eb05d82683719c6f9f/db/re/attr_fix.yml#L368
  const levelFourElementRates = {
    neutral:{ghost:0},water:{water:0,fire:200,wind:60,poison:125},
    earth:{earth:0,fire:60,wind:200,poison:125},fire:{water:60,earth:200,fire:0,poison:125,undead:200},
    wind:{water:200,earth:60,wind:0,poison:125},
    poison:{water:125,earth:125,fire:125,wind:125,poison:0,holy:50,dark:50,ghost:50,undead:0},
    holy:{poison:50,holy:0,dark:200,undead:200},dark:{poison:50,holy:200,dark:0,undead:0},
    ghost:{neutral:0,poison:50,holy:60,dark:60,ghost:200,undead:175},
    undead:{fire:60,poison:0,holy:200,dark:0,ghost:175,undead:0}
  };

  function elementMatchup({attackElement,target,targetLevel,stoneActive,fireBloom,trainingTarget}){
    const knownTarget = Object.hasOwn(attackElements,target);
    const [counters,rates] = stoneActive && Object.hasOwn(elementCounters,target)
      ? elementCounters[target] : [[],[]];
    const counter = counters.includes(attackElement) ? attackElement : counters[0];
    const trainingRate = trainingTarget && !stoneActive && targetLevel===4 && knownTarget && Object.hasOwn(attackElements,attackElement)
      ? levelFourElementRates[attackElement][target] : undefined;
    const effectiveness = rates[targetLevel-1] ?? trainingRate ?? 100;
    const fireBloomApplies = fireBloom && knownTarget && target!=='earth' && attackElement==='fire';
    return {
      hitElement:counter || attackElement,
      effectiveness,
      fireBloomApplies,
      multiplier:effectiveness/100*(fireBloomApplies ? 2 : 1)
    };
  }

  for(const [kind,key] of [['種族','race'],['體型','size'],['階級','rank'],['屬性','element']]){
    register(['對全'+kind+'魔物最終傷害%'],key+'Final');
    for(const [type,mode] of [['物理','physical'],['魔法','magic']]){
      if(kind !== '屬性' || mode !== 'magic'){
        register(['全'+kind+type+'傷害%','全'+kind+type+'攻擊%'],key,mode);
      }
      register(['對'+kind+'魔物的'+type+'攻擊增加%','對全'+kind+'魔物的'+type+'攻擊增加%'],key,mode);
    }
  }
  for(const [type,mode] of [['物理','physical'],['魔法','magic']]){
    register(['對一般階級對象的'+type+'傷害%'],'rank',mode,'一般魔物');
    for(const [label,condition] of [['一般','一般魔物'],['首領','首領']]){
      register(['無視'+label+'階級的'+type+'防禦%'],mode==='magic'?'ignoreMdef':'ignoreDef',mode,condition);
    }
    register(['對首領類魔物的'+type+'攻擊增加%'],'rank',mode,'首領');
    register(['對一般和首領階級的'+type+'傷害%'],'rank',mode,'一般或首領魔物');
    register(['對中、大型對象的'+type+'傷害%'],'size',mode,'中型或大型目標');
    register(['對小型對象的'+type+'傷害%'],'size',mode,'小型目標');
    register(['對種族'+type+'攻擊%'],'race',mode);
    register(['對屬性'+type+'攻擊%'],'element',mode);
    register(['對人類型、玩家人類型、天使型的'+type+'傷害%'],'race',mode,'人類型／玩家人類型／天使型');
  }

  const skillStats = new Map(['POW','STA','WIS','SPL','CON','CRT','STR','AGI','VIT','INT','DEX','LUK','MHP','MSP','MHP%','MSP%'].map(name => [name,name]));
  for(const [name,key] of [
    ['MAXHP','MHP'],['MAXSP','MSP'],['MAXHP%','MHP%'],['MAXSP%','MSP%'],
    ['全屬性','ALL'],['全屬性增加','ALL'],['全特殊屬性','全特殊屬性'],['全特殊屬性增加','全特殊屬性'],
    ['全技能終傷%','技能終傷%']
  ]) skillStats.set(name,key);

  function effectKey(name,unit){
    return name.normalize('NFKC').trim().toUpperCase()+(unit.startsWith('%') ? '%' : unit==='秒' ? unit : '');
  }

  // Both the calculator and the atlas must recognise the same effect names.
  function destination({name,ruleName,value,unit='',elements,source=''}){
    const term = effectKey(elements ? '全屬性魔法傷害' : ruleName || name,unit);
    const rule = rules.get(term);
    if(!Number.isFinite(value) && rule?.key!=='ignoreWeaponSize')return null;
    if((name==='技能冷卻時間減少' || name==='UR服飾魔法書(冷卻)') && (unit==='秒' || unit==='ms')){
      return {key:'全技能冷卻秒',cooldown:true};
    }
    // Only the source of this effect counts. A JRO card does not convert its host's rolls.
    if(rule?.key==='atkPercent' && /\(JRO\)|\[JRO\]/i.test(source.normalize('NFKC'))){
      return {...rule,key:'rank',jroRank:true};
    }
    const stat = skillStats.get(term);
    return stat ? {key:stat,stat:true} : rule;
  }

  function jroComboEffects(description,baseLevel) {
    const values = [], notes = [];
    const simpleStats = new Set(['ATK','MATK','ASPD','DEF','MDEF','MAXHP','MAXSP','STR','AGI','VIT','INT','DEX','LUK','CRI','HIT','FLEE']);
    for(const clause of description.split(/[；;]/)){
      const text = clause.normalize('NFKC').toUpperCase().replace(/\s+/g,'').replace(/[。.]$/,'');
      const stat = text.match(/^([A-Z]+(?:[、/][A-Z]+)*)([+-]\d+(?:\.\d+)?)(%?)$/);
      if(stat && stat[1].split(/[、/]/).every(name=>simpleStats.has(name))){
        for(const name of stat[1].split(/[、/]/))values.push({name,value:Number(stat[2]),unit:stat[3]});
        continue;
      }
      const level = text.match(/^BASELV每(?:上升|\+)(\d+)(?:時)?[、,]?(?:追加)?(ATK|MATK)\+(\d+)$/);
      if(level && Number.isFinite(baseLevel)){
        values.push({name:level[2],value:Math.floor(baseLevel/Number(level[1]))*Number(level[3]),unit:''});
        continue;
      }
      const direct = text.match(/^(物理(?:攻擊(?:給予|的)?的?)?傷害|魔法(?:攻擊(?:給予|的)?的?)?傷害|暴擊傷害|爆擊傷害|固定詠唱(?:時間)?|技能共通延遲|近距離物理攻擊(?:給予)?的傷害|遠距離物理攻擊(?:給予)?的傷害)([+-]\d+)%$/);
      if(direct){
        const label = direct[1];
        const name = label.startsWith('近距離') ? '近距離物理傷害' : label.startsWith('遠距離') ? '遠距離物理傷害'
          : label.startsWith('物理') ? '物理攻擊傷害' : label.startsWith('魔法') ? '魔法終傷'
          : label.startsWith('固定詠唱') ? '固定詠唱' : label==='技能共通延遲' ? '技能後延遲' : '爆擊傷害';
        values.push({name,value:Number(direct[2]),unit:'%'});
        continue;
      }
      if(clause.trim())notes.push(clause.trim());
    }
    return {values,notes};
  }

  function evaluateEffects(effects,{mode,attackRange,rank,position,area,element,race,size,attackElement,critical}){
    const panel = new Map();
    const skill = new Map();
    const conditions = {
      '近距離':attackRange==='近距離','遠距離':attackRange==='遠距離','首領':rank==='boss',
      '一般或首領魔物':(rank==='normal'||rank==='boss')&&race!=='player',
      '一般魔物':rank==='normal'&&race!=='player',
      '背面':position==='back','範圍':area==='area','單體':area==='single','中型或大型目標':size==='medium'||size==='large','小型目標':size==='small',
      '無屬性目標':element==='neutral','闇屬性':element==='dark','無形':race==='formless','爆擊':critical,
      '人類型／玩家人類型／天使型':['human','player','angel'].includes(race),
      '五行屬性敵人':['water','wind','earth','fire','neutral'].includes(element)
    };
    for(const [key,label] of Object.entries(attackElements))conditions[label+'屬性攻擊'] = key===attackElement;
    const results = effects.map(effect => {
      const {name,value,unit='',blocked} = effect;
      if(blocked)return {...effect,note:blocked};
      const rule = destination(effect);
      if(!rule)return {...effect,note:'效果記錄'};
      if(rule.cooldown){
        panel.set(rule.key,(panel.get(rule.key)||0)-value/(unit==='ms'?1000:1));
        return {...effect,note:'已套用'};
      }
      if(rule.stat){
        skill.set(rule.key,(skill.get(rule.key)||0)+value);
        return {...effect,note:rule.key==='技能終傷%'?'已套用':'角色素質'};
      }
      if(rule.mode && rule.mode!==mode)return {...effect,note:rule.mode==='physical'?'適用物理':'適用法系'};
      if(effect.elements && !effect.elements.includes(attackElements[attackElement])){
        return {...effect,note:'需使用'+effect.elements.join('、')+'屬性攻擊'};
      }
      if(rule.condition && !conditions[rule.condition])return {...effect,note:'適用條件：'+rule.condition};
      if(rule.key==='atkPercent')return {...effect,note:'繁星一般 ATK% 不計入傷害'};
      const current = panel.get(rule.key) || 0;
      if(rule.key==='spDrain' && current)return {...effect,note:'多張吸收效果的疊加方式待核對'};
      const amount = rule.key==='ignoreWeaponSize' ? 1
        : (rule.key==='擊退免疫%' || rule.key==='魔法免疫（含治癒術）%') ? Math.max(current,value)
        : rule.key==='nonStackingFixedCast' ? Math.min(current,value) : current+value;
      const ignoreResistance=['無視所有種族物理抗性%','無視所有種族魔法抗性%'].includes(rule.key);
      panel.set(rule.key,ignoreResistance?Math.min(100,amount):amount);
      if(rule.jroRank)return {...effect,jroRank:true,note:'已套用'};
      return {...effect,note:'已套用'};
    });
    if(panel.has('nonStackingFixedCast')){
      const maxReduction = Math.min(panel.get('固定詠唱%')||0,panel.get('nonStackingFixedCast'));
      let counted = false;
      for(const effect of results){
        if(effect.note!=='已套用' || destination(effect)?.key!=='nonStackingFixedCast')continue;
        if(counted || effect.value!==maxReduction)effect.note='固定詠唱減免不疊加，已取最高值';
        else counted=true;
      }
    }
    return {panel,skill,results};
  }

  const vipTiers = [
    {key:'copper',name:'VIP銅箱子',all:1,resource:0,atk:0,refine:0,instance:5,idle:0,quests:1,merchant:5,storage:10,
      buffs:['加速術','天使之賜福']},
    {key:'silver',name:'VIP銀箱子',all:1,resource:2,atk:0,refine:0,instance:10,idle:1,quests:1,merchant:7,storage:20,
      buffs:['加速術','天使之賜福','聖母之頌歌','天使之障壁']},
    {key:'gold',name:'VIP金箱子',all:3,resource:3,atk:0,refine:0,instance:10,idle:2,quests:2,merchant:10,storage:Infinity,
      buffs:['加速術','天使之賜福','聖母之頌歌','天使之障壁','神威祈福','犧牲祈福','風之步']},
    {key:'diamond',name:'VIP鑽石箱子',all:5,resource:5,atk:5,refine:1,instance:30,idle:10,quests:5,merchant:10,storage:Infinity,
      buffs:['加速術','天使之賜福','聖母之頌歌','天使之障壁','神威祈福','犧牲祈福','風之步',
        '聖母之祈福','聖典','全心奉獻','祝福讚歌']}
  ];

  function vipBenefits(active){
    const tiers = vipTiers.filter(tier=>active.has(tier.key));
    const sum = key=>tiers.reduce((total,tier)=>total+tier[key],0);
    const highest = key=>Math.max(0,...tiers.map(tier=>tier[key]));
    const effects = tiers.flatMap(({name:source,all,resource,atk})=>
      [['全屬性',all,''],['MHP',resource,'%'],['MSP',resource,'%'],['ATK',atk,'%'],['MATK',atk,'%']]
        .filter(([,amount])=>amount)
        .map(([name,value,unit])=>({source,name,value,unit})));
    return {
      tiers,effects,all:sum('all'),resource:sum('resource'),atk:sum('atk'),refine:sum('refine'),
      experience:tiers.length?50:0,dropRate:tiers.length?25:0,quests:highest('quests'),merchant:highest('merchant'),
      instance:sum('instance'),idle:sum('idle'),buffs:[...new Set(tiers.flatMap(tier=>tier.buffs))]
    };
  }

  const npcBuffLevels = {windWalk:10,increaseAgi:10,blessing:10,impositio:5,suffragium:3,magnificat:5,angelus:10};

  function battleBuffs({potion,feast,rice,juice,candy,speedPotion,feastStats=6,skills={},stats={},vipEffects=[],pointEffects=[],researchEffects=[]}){
    const effects = [...vipEffects,...pointEffects,...researchEffects];
    const add = (source,rows) => effects.push(...rows.map(([name,value,unit=''])=>({source,name,value,unit})));
    if(potion)add('極限藥水',[['MHP',5,'%'],['MSP',5,'%'],['暴擊傷害',5,'%'],
      ['遠距離物理傷害',5,'%'],['全屬性魔法傷害',5,'%'],['詠唱不會中斷',null]]);
    if(feast)add('頂級滿漢全席',[['全屬性',feastStats]]);
    if(rice)add('真萬能年糕',[['全屬性',10],['ATK',30],['MATK',30],['移動速度上升',null]]);
    if(juice)add('攻速增加濃縮汁',[['攻擊後延遲',-10,'%']]);
    const potions = {concentration:['集中藥水',4],awakening:['覺醒藥水',6],berserk:['菠色克藥水',9]};
    const speed = potions[speedPotion];
    if(speed)add(speed[0],[['攻速藥水係數',speed[1]]]);
    const {clementia,canto,blessing,increaseAgi,sacrament,suffragium,focus,bragi,sunset,swing,windWalk,impositio,magnificat,angelus} = skills;
    const bless = clementia ? 10+Math.floor(clementia/10) : blessing;
    if(bless)add(clementia?'慈悲術':'天使之賜福',[['STR',bless],['DEX',bless],['INT',bless],['HIT',2*bless]]);
    const agiBuff = Math.max(canto?10+Math.floor(canto/10):0,increaseAgi||0,candy?5:0);
    if(agiBuff)add(canto?'純白百合花':agiBuff===increaseAgi?'加速術':'爪哇糖',
      [['AGI',agiBuff+2],['攻擊後延遲',-agiBuff,'%']]);
    if(windWalk)add('風之步',[['FLEE',Math.ceil(windWalk/2)],['移動速度提升',null]]);
    if(impositio)add('神威祈福',[['ATK',5*impositio],['MATK',5*impositio]]);
    // TWRO skill descriptions 361, 5281 and 5282 (data/twro-atlas-skills.json).
    if(skills.assumptio)add('聖母之祈福',[['DEF',50*skills.assumptio],['被治癒量',2*skills.assumptio,'%']]);
    if(skills.fidus)add('全心奉獻',['SPL','WIS','STA'].map(stat=>[stat,2*skills.fidus]));
    if(skills.benedictum)add('祝福讚歌',['POW','CRT','CON'].map(stat=>[stat,2*skills.benedictum]));
    if(magnificat)add('聖母之頌歌',[['SP自然恢復速度',100,'%']]);
    if(angelus){
      const vit = stats.VIT+effects.reduce((sum,effect)=>
        ['全屬性','VIT'].includes(effect.name) && effect.unit!== '%' ? sum+effect.value : sum,0);
      const defense = Number.isFinite(vit) ? Math.floor(Math.floor(vit/2)*angelus/20) : null;
      add('天使之障壁',[['DEF',defense],['MHP',50*angelus]]);
    }
    if(candy && (speed || agiBuff>5)){
      add('爪哇糖',[[agiBuff>5?'加速效果共用，採較高級效果':'攻速藥水效果由目前藥水覆蓋',null]]);
    }
    if(focus){
      add('心神凝聚',['AGI','DEX'].map(key=>[key,Math.floor((stats[key]||0)*(focus+2)/100)]));
    }
    const fixedCast = Math.max((sacrament||0)*10,(swing||0)*6);
    if(fixedCast)add(sacrament*10===fixedCast?'聖典':'搖擺舞',[['固定詠唱',-fixedCast,'%']]);
    if(suffragium)add('犧牲祈福',[['變動詠唱',-(5+5*suffragium),'%']]);
    if(bragi)add('布萊奇之詩',[['變動詠唱',-2*bragi,'%'],['技能後延遲',-3*bragi,'%']]);
    else if(sunset)add('刺客的黃昏',[['攻擊後延遲',-(sunset===10?20:2*sunset-1),'%']]);
    if(swing)add('搖擺舞',[['攻擊後延遲',-5*swing,'%']]);
    const gain = key=>effects.filter(effect=>effect.name===key || effect.name==='全屬性')
      .reduce((total,effect)=>total+effect.value,0);
    return {effects,agi:gain('AGI'),dex:gain('DEX'),potion:speed?.[1]||0,
      delay:effects.reduce((total,{name,unit,value})=>{
        if(name==='攻擊後延遲')return total-value;
        if(name==='ASPD' && unit==='%')return total+value;
        return total;
      },0)};
  }

  function buffedAspd({base,measured,agi,dex,agiGain,dexGain,potion,delay,ranged,flat=0}){
    if(Number.isFinite(measured))return measured;
    if(!Number.isFinite(base))return null;
    const speed = (agi,dex)=>Math.hypot(agi*Math.SQRT1_2,dex/Math.sqrt(ranged?7:5))/4;
    const statGain = Number.isFinite(agi) && Number.isFinite(dex) ? speed(agi+agiGain,dex+dexGain)-speed(agi,dex) : 0;
    const withStats = base+statGain+(Number.isFinite(agi)?potion*(agi+agiGain)/200:0);
    return Math.min(Math.max(base,193),withStats+Math.max(195-withStats,2)*delay/100+flat);
  }

  function runeEffects(set,level){
    const effects = [];
    const pending = [];
    const clauses = [
      ...set.base.replace(/(?:^|\n)(\d+)效果[：:]\s*/g,'\n').split(/[。\n]/).map(text => ({text,count:1})),
      ...[set.refine,set.permanent].flatMap(text => text.split(/[。\n]/)).map(text => {
        const match = text.match(/^強化(每)?\+(\d+)(?:時)?[，,]\s*(.*)$/);
        if(!match)return {text,count:0,unparsed:true};
        const count = match[1] ? Math.floor(level/Number(match[2])) : Number(level>=Number(match[2]));
        return {text:match[3],count};
      })
    ];
    for(const {text,count,unparsed} of clauses){
      const clause = text.trim();
      if(!clause || clause==='N/A' || clause.startsWith('//'))continue;
      if(unparsed || clause.includes('機率') || clause.includes('觸發')){
        pending.push(clause);
        continue;
      }
      if(!count)continue;
      const conditional = clause.match(/^(在魔物背後物理攻擊時|(?:單體|範圍)(?:物理|魔法)攻擊時)[，,](最終傷害\+\d+(?:\.\d+)?%)$/);
      const parts = conditional ? [conditional[1]+conditional[2]] : clause.split(/[,，、]/);
      const matches = parts.map(part => part.trim().match(/^([^+\-\d]+)([+-]\d+(?:\.\d+)?)(%)?$/));
      if(matches.some(match => !match)){
        pending.push(clause);
        continue;
      }
      for(const [,name,amount,unit=''] of matches){
        effects.push({name:name.trim(),value:Number(amount)*count,unit});
      }
    }
    return {effects,pending};
  }

  // In-game tooltips supplied for item IDs 68763, 69476 and 69475.
  const petGear = new Map([
    ['進階寵物神聖裝甲',{id:'68763',petId:'9185',stats:['POW','SPL','CRT'],base:20,final:[7,10],types:['物理','魔法'],interval:1,perInterval:1}],
    ['進階寵物銀月項鍊',{id:'69476',petId:'9163',stats:['SPL','CON','CRT'],base:30,final:[12,15],types:['魔法'],interval:2,perInterval:3}],
    ['進階寵物夢境耳環',{id:'69475',petId:'9165',stats:['POW','CON','CRT'],base:30,final:[12,15],types:['物理'],interval:2,perInterval:3}]
  ]);

  const pets = [
    {id:'9185',shortName:'蘭特克力斯',skill:'聖母之祈福 Lv.5',minBase:100},
    {id:'9163',shortName:'魔王夢羅克',skill:'光之障壁 Lv.1',minBase:100},
    {id:'9165',shortName:'絕望之神夢羅克',skill:'化學鎧甲保護 Lv.5'}
  ].map(pet => ({...pet,name:'(JRO) '+pet.shortName+'寵物蛋'}));

  function petEffects(id,{baseLevel,baseVit}){
    const pet = pets.find(pet => pet.id===id);
    if(!pet)return null;
    const skill = '可使用 '+pet.skill;
    const active = !pet.minBase || baseLevel >= pet.minBase;
    const description = [active ? skill : 'Base Lv. '+pet.minBase+' 起'+skill];
    const effects = [];
    if(id==='9185'){
      const blocked = active ? '' : 'Base Lv. 100 起套用';
      effects.push({name:'對闇屬性敵人傷害',value:10,unit:'%',blocked},{name:'對無形敵人傷害',value:10,unit:'%',blocked});
      description.push('Base Lv. 100 起，對闇屬性、無形敵人的物理／魔法傷害各 +10%');
    }
    if(id==='9163'){
      const steps = Math.floor(Math.max(0,baseVit||0)/10);
      effects.push({name:'DEF',value:steps*30},{name:'MDEF',value:steps*3});
      description.push('純粹 VIT 每 10 點給予 DEF +30、MDEF +3');
    }
    return {pet,effects,description};
  }

  function petGearEffects(name,{intimacy,level,refine}){
    const item = petGear.get(name);
    if(!item)return null;
    const tier = intimacy==='close' ? 2 : intimacy==='friendly' ? 1 : 0;
    const extraRefine = tier===2 && Number.isInteger(refine) && refine >= 0 ? refine*5 : 0;
    const extraLevel = tier===2 ? Math.floor(level/item.interval)*item.perInterval : 0;
    const effects = item.stats.map(name => ({name,value:item.base+tier*10+extraRefine}));
    if(tier){
      for(const type of item.types)effects.push({name:type+'終傷',value:item.final[tier-1]+extraLevel,unit:'%'});
    }
    if(extraRefine && item.types.length===1){
      effects.push({name:'無視'+item.types[0]+'特殊抗性',value:extraRefine,unit:'%'});
    }
    return effects;
  }

  function petGearInfo(name){
    const item = petGear.get(name);
    return item && {id:item.id,owner:pets.find(pet => pet.id===item.petId)};
  }

  // 繁星遊戲道具說明，UR2 通用 Lv.3。
  const ur2Stones = new Map([
    ['屬性克制石',{id:68591,key:'element',amount:50,
      description:'物理／魔法攻擊自動轉為克制目標的屬性，對全屬性魔物的物理／魔法傷害 +50%。'}],
    ['全屬性魔法終傷石',{id:68588,key:'elementFinal',mode:'magic',amount:90,
      description:'全屬性魔法終傷 +90%。'}],
    ['物理滲透石',{id:69945,key:'penetrationFinal',mode:'physical',defense:'DEF',stackable:true,
      description:'目標每 10 點 DEF，物理傷害 +2.4%。浸透勁效果失效。'}],
    ['魔法滲透石',{id:68597,key:'penetrationFinal',mode:'magic',defense:'MDEF',stackable:true,
      description:'目標每 10 點 MDEF，魔法傷害 +2.4%。'}],
    ['遠距離物理終傷石',{id:68590,key:'rangedFinal',mode:'physical',range:'遠距離',amount:90,
      description:'遠距離物理終傷 +90%。'}],
    ['近距離物理終傷石',{id:68589,key:'shadowMeleeFinal',mode:'physical',range:'近距離',amount:90,
      description:'近距離物理終傷 +90%。'}],
    ['再次施放石',{id:68587,key:'recastChance',amount:60,
      description:'技能攻擊時有 60% 機率再次施放一次技能。'}],
    ['爆擊連擊石',{id:68586,key:'comboDamage',maxStacks:75,critical:true,
      description:'每次爆擊疊加 1% 傷害，持續 1 秒，最多 75%。'}],
    ['魔法連擊石',{id:68585,key:'comboDamage',mode:'magic',maxStacks:100,
      description:'以相同魔法技能攻擊時疊加 1% 傷害，持續 1 秒，最多 100%。'}],
    ['物理連擊石',{id:68584,key:'comboDamage',mode:'physical',maxStacks:100,
      description:'以相同物理技能攻擊時疊加 1% 傷害，持續 1 秒，最多 100%。'}]
  ]);

  function ur2StoneEffect(stone,{mode,range,critical,defense,stacks}){
    if(!mode)return {note:'請選擇傷害類型'};
    if(stone.mode && stone.mode!==mode)return {note:stone.mode==='magic'?'限魔法':'限物理'};
    if(stone.range && stone.range!==range)return {note:'限'+stone.range};
    if(stone.critical && !critical)return {note:'本次未設定爆擊'};
    if(stone.defense){
      if(!Number.isSafeInteger(defense) || defense<0)return {note:'請填入目標 '+stone.defense};
      return {amount:Math.floor(defense/10)*24/10};
    }
    if(stone.maxStacks){
      if(!Number.isInteger(stacks) || stacks<0 || stacks>stone.maxStacks){
        return {note:'連擊層數需為 0～'+stone.maxStacks+' 的整數'};
      }
      return stacks ? {amount:stacks} : {note:'連擊 0 層'};
    }
    return {amount:stone.amount};
  }

  const shadowGrades = new Map([['S',5],['A',4],['B',3],['C',2],['D',1],['',0]]);
  // 繁星道具說明。門檻追加值依 +7、+8、+9、+10 的順序累計。
  const huajinBonuses = new Map([
    ['1270017',{perRefine:200,thresholds:[500,500,1000,1000],stats:[['MHP','']]}],
    ['1270018',{perRefine:10,thresholds:[20,30,50,100],stats:[['ATK',''],['MATK','']]}],
    ['1270019',{perRefine:1,thresholds:[5,10,10,15],stats:[['RES',''],['MRES','']]}],
    ['1270020',{perRefine:1,thresholds:[2,3,5,5],stats:[['被治癒量','%'],['部分恢復道具的 HP 恢復效果','%']]}],
    ['1270021',{perRefine:1,thresholds:[2,3,5,5],stats:[['MATK','%']]}],
    ['1270022',{perRefine:1,thresholds:[2,3,5,5],stats:[['ATK','%']]}]
  ]);

  function huajinEquipmentEffects(id,refine){
    const item = huajinBonuses.get(id);
    if(!item)return null;
    if(!Number.isInteger(refine) || refine<0 || refine>10)return {effects:[],note:'請在裝備名稱前填入 +0～+10 的精煉值'};
    const value = refine*item.perRefine+item.thresholds.slice(0,Math.max(0,refine-6)).reduce((sum,bonus)=>sum+bonus,0);
    return {effects:value ? item.stats.map(([name,unit])=>({name,value,unit})) : []};
  }

  // 繁星遊戲道具說明，數值依 D、C、B、A、S 排列。
  const categoryFinal = [2,3,4,5,6];
  const areaFinal = [15,15,15,15,15];
  const distanceAndSkill = [3,3,4,7,8];
  const advancedShadowCrystals = new Map([
    ['69698',{name:'物理範圍終傷高級結晶',alias:'物理範圍終傷',values:areaFinal,key:'shadowPhysicalAreaFinal',mode:'physical',condition:'範圍'}],
    ['69700',{name:'魔法範圍終傷高級結晶',alias:'魔法範圍終傷',values:areaFinal,key:'shadowMagicAreaFinal',mode:'magic',condition:'範圍'}],
    ['69702',{name:'近距終傷高級結晶',alias:'近距終傷',values:distanceAndSkill,key:'shadowMeleeFinal',mode:'physical',condition:'近距離'}],
    ['69703',{name:'遠距終傷高級結晶',alias:'遠距終傷',values:distanceAndSkill,key:'rangedFinal',mode:'physical',condition:'遠距離'}],
    ['69704',{name:'技能傷害高級結晶',alias:'技能傷害',values:distanceAndSkill,key:'allSkill'}],
    ['69705',{name:'技能終傷高級結晶',alias:'技能終傷（乘算）',values:categoryFinal,key:'shadowSkillFinal'}],
    ['69706',{name:'種族終傷高級結晶',alias:'對全種族終傷',values:categoryFinal,key:'raceFinal'}],
    ['69707',{name:'體型終傷高級結晶',alias:'對全體型終傷',values:categoryFinal,key:'sizeFinal'}],
    ['69709',{name:'屬性終傷高級結晶',alias:'對全屬性終傷',values:categoryFinal,key:'elementFinal'}]
  ]);
  for(const {name,key,mode,condition} of advancedShadowCrystals.values())register([name+'%'],key,mode,condition);

  function shadowCrystalId(label){
    const normalized = label?.normalize('NFKC').trim();
    if(advancedShadowCrystals.has(normalized))return normalized;
    return [...advancedShadowCrystals].find(([,item]) =>
      item.name===normalized || item.alias.normalize('NFKC')===normalized)?.[0];
  }

  function shadowCrystalEffects(selections){
    const strongest = new Map();
    const effects = [];
    for(const {slot,source,id,grade} of selections){
      const crystal = advancedShadowCrystals.get(id);
      if(!crystal)continue;
      const value = crystal.values[shadowGrades.get(grade)-1] ?? null;
      const effect = {slot,source,name:crystal.name,value,unit:'%'};
      effects.push({id,effect});
      if(value!==null && (!strongest.has(id) || value>strongest.get(id).value))strongest.set(id,effect);
    }
    return effects.map(({id,effect}) => ({
      ...effect,blocked:effect.value===null ? '請選這件影子裝備的 D～S 評級'
        : strongest.get(id)===effect ? '' : '同名效果無法疊加，試算取最高值'
    }));
  }

  function shadowCollectionEffects(selected,{gradeTotal,huajinCount}){
    const perTwoGrades = Math.floor(gradeTotal/2)*2;
    return [
      [69,'影子華麗金屬光芒','C.RATE',huajinCount],
      [71,'萬神陣列','P.ATK',perTwoGrades],
      [72,'吸血鬼的火花','S.MATK',perTwoGrades],
      [73,'伊卡魯斯的喧鬧','C.RATE',perTwoGrades],
      [74,'驚駭幻獸之略','全屬性魔法終傷',gradeTotal],
      [84,'英雄擁護者的記憶','近遠距離物理終傷',gradeTotal]
    ].filter(([row,collection,,value]) => value && selected.has('特殊收藏|'+row+'|'+collection))
      .map(([,collection,name,value]) => ({source:'收藏・'+collection,name,value,unit:'%'}));
  }

  const petGearOptions = [...petGear.keys()].map(name => [name+'（'+petGearInfo(name).owner.shortName+'）',name]);

  return {evaluateEffects,destination,vipTiers,vipBenefits,npcBuffLevels,battleBuffs,buffedAspd,runeEffects,petGearInfo,petGearEffects,petGearOptions,pets,petEffects,
    shadowGrades,shadowCollectionEffects,huajinEquipmentEffects,advancedShadowCrystals,shadowCrystalId,shadowCrystalEffects,
    ur2Stones,ur2StoneEffect,supportBonuses,attackElements,attackElementBonusTerms,elementMatchup,jroComboEffects};
})();

if(typeof module !== 'undefined' && module.exports)module.exports = StarroDamageLoadout;
