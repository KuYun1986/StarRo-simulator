/* 繁星科技資料以玩家提供的科技樹畫面為準。 */
const StarroResearchPlanner = (() => {
  'use strict';

  const groups = [
    ['combat','戰鬥科技',[
      ['enhance','強化',[5]],['physical','物理'],['magic','魔法'],
      ['strength','力量'],['agility','敏捷'],['vitality','體質'],
      ['intelligence','智力'],['dexterity','靈巧'],['luck','幸運'],['all','全屬性'],
      ['shortWeapon','短兵器'],['longWeapon','長兵器'],['powerMagic','魔力'],
      ['critical','爆擊'],['accuracy','命中'],['healing','治癒'],
      ['criticalDamage','爆傷'],['aspd','攻速'],['delay','延遲'],['cooldown','冷卻'],
      ['pow','威力'],['sta','耐力'],['wis','智慧'],['spl','咒術'],['con','專注'],['crt','創造'],
      ['traits','特殊屬性'],['specialCrit','特殊爆傷'],['specialPhysical','特殊物理'],['specialMagic','特殊魔法']
    ]],
    ['production','生產與探索',[
      ['productivity','生產力',[5]],['treasure','尋寶'],['duration','延時'],['development','研發科技'],
      ['experience','經驗'],['weight','負重'],['refine','精煉'],
      ['drop','掉寶'],['cart','手推車'],['grade','評級'],
      ['breakthrough','研發突破'],
      ['idle','閒置'],['poringFactory','波利工廠'],
      ['instance','副本'],['coinFactory','鑄幣工廠'],['pointFactory','點數工廠'],
      ['productionBranch','道館'],['gameFactory','遊戲工廠'],['gachaFactory','轉蛋工廠'],
      ['support','輔助'],['refineFactory','精煉工廠'],['petFactory','寵物工廠'],
      ['pet','寵物'],['cardFactory','卡片工廠'],['cardCarving','卡片雕刻工藝'],
      ['adventure','冒險'],['gemFactory','寶石工廠'],['gemProcessing','寶石加工'],['specialization','研發專精']
    ]]
  ];
  const minutesFromHours = hours=>hours.map(hour=>hour*60);
  const basicTimes = minutesFromHours([1,2,4,6,8,12,16,20,24,48]);
  const weaponTimes = minutesFromHours([12,24,48,72,96,120,144,168,192,216]);
  const shortTrackTimes = minutesFromHours([12,24,48,96,192]);
  const advancedTimes = minutesFromHours([24,48,72,96,120,144,168,192,216,240]);
  const openingTimes = [15,30,60,120,240];
  const basicStats = [
    ['strength','STR',[['physical',3]]],
    ['agility','AGI',[['physical',3]]],
    ['vitality','VIT',[['physical',3],['magic',3]]],
    ['intelligence','INT',[['magic',3]]],
    ['dexterity','DEX',[['physical',3],['magic',3]]],
    ['luck','LUK',[['magic',3]]]
  ];
  const fourthStats = [
    ['pow','POW'],['sta','STA'],['wis','WIS'],['spl','SPL'],['con','CON'],['crt','CRT']
  ];
  // Each screenshot states the total effect at that level. The last recorded
  // level is also the maximum for these confirmed technologies.
  const confirmedCombat = new Map([
    ['physical',openingTimes,[['enhance',1]],'ATK',20],
    ['magic',openingTimes,[['enhance',1]],'MATK',20],
    ...basicStats.map(([id,stat,requirements])=>[id,basicTimes,requirements,stat,2]),
    ['all',minutesFromHours([6,12,24,48,96]),basicStats.map(([id])=>[id,5]),'all',2],
    ['shortWeapon',weaponTimes,[['all',5]],'近距離物理傷害%',3],
    ['longWeapon',weaponTimes,[['all',5]],'遠距離物理傷害%',3],
    ['powerMagic',weaponTimes,[['all',5]],'全屬性魔法傷害%',3],
    ['critical',shortTrackTimes,[['shortWeapon',5]],'CRI',2],
    ['accuracy',shortTrackTimes,[['longWeapon',5]],'HIT',10],
    ['healing',shortTrackTimes,[['powerMagic',5]],'治癒量%',5],
    ['criticalDamage',advancedTimes,[['critical',5]],'暴擊傷害%',2],
    ['aspd',advancedTimes,[['accuracy',5]],'ASPD%',2],
    ['delay',advancedTimes,[['healing',5]],'技能後延遲%',-1],
    ['cooldown',minutesFromHours([10,20,40,80,160]),[['criticalDamage',5],['aspd',5],['delay',5]],'全技能冷卻秒',-0.02],
    ...fourthStats.map(([id,stat])=>[id,weaponTimes,[['cooldown',5]],stat,2]),
    ['traits',shortTrackTimes,fourthStats.map(([id])=>[id,5]),'traits',2],
    ['specialCrit',advancedTimes,[['traits',5]],'C.RATE',2],
    ['specialPhysical',advancedTimes,[['traits',5]],'P.ATK',3],
    ['specialMagic',advancedTimes,[['traits',5]],'S.MATK',3]
  ].map(([id,times,requirements,stat,amount])=>[
    id,{times,max:times.length,requirements,combatPerLevel:[stat,amount]}
  ]));
  const interval = (length,hours)=>minutesFromHours(Array.from({length},(_,index)=>(index+1)*hours));
  const ranks = ['D','C','B','A','S'];
  const rankEffect = (level,describe)=>describe(ranks[Math.floor((level-1)/2)])+' +'+(level%2?1:2)+'%';
  const permit = '工廠經營許可證';
  const firstTierFactories = ['coinFactory','gameFactory','refineFactory','cardFactory','gemFactory'];
  const secondTierFactories = ['pointFactory','gachaFactory','petFactory'];
  const factoryHours = 24;
  const maxFactoryCount = 200;
  const factoryTimes = interval(10,24);
  const supportBuffDiscount = level=>level*5;
  const masteryTimes = minutesFromHours([48,96,192,384,768]);
  const number = value=>value.toLocaleString('zh-TW');
  const materialByLevel = (name,quantity,includePermit=false)=>level=>[
    [name,quantity(level)],
    ...(includePermit && level===1 ? [[permit,1]] : [])
  ];
  const refineMaterials = [1000,2000,5000,7500,10000];
  const confirmProduction = [

    ['treasure',interval(5,2),[['productivity',1]],{utility:level=>level*2+'% 機率使怪物掉落的老舊寶箱數量 +1'}],
    ['duration',interval(5,2),[['productivity',1]],{utility:level=>'主城 BUFF 持續時間 +'+level*20+'%'}],
    ['development',interval(5,12),[['treasure',3],['duration',3]],{speedPerLevel:5}],
    ['experience',interval(10,6),[['development',3]],{utility:level=>'消滅怪物的經驗值 +'+level*2+'%'}],
    ['weight',interval(10,6),[['development',3]],{utility:level=>'負重量 +'+level*200}],
    ['refine',interval(10,12),[['development',3]],{
      utility:level=>rankEffect(level,rank=>rank+' 階裝備精煉成功率'),description:'滿級時，D 至 S 階裝備精煉成功率各 +2%。'
    }],
    ['drop',interval(10,12),[['experience',5]],{utility:level=>'掉寶率 +'+level*2+'%'}],
    ['cart',interval(10,12),[['weight',5]],{utility:level=>'負重量 +'+level*200}],
    ['grade',interval(10,24),[['refine',5]],{
      utility:level=>rankEffect(level,rank=>'評級升至 '+rank+' 階的成功率'),description:'滿級時，評級升至 D 至 S 各階的成功率各 +2%。'
    }],
    ['breakthrough',minutesFromHours([24,48,96,192,384]),[['drop',5],['cart',5],['grade',5]],{speedPerLevel:10}],
    ['idle',factoryTimes,[['breakthrough',3]],{utility:level=>'在主城每 10 分鐘額外獲得掛機點數 × '+level}],
    ['instance',factoryTimes,[['idle',5]],{utility:level=>'完成副本或掃蕩時獲得的副本點數 +'+level*5+'%'}],
    ['productionBranch',factoryTimes,[['instance',5]],{utility:level=>'領取道館獎勵時獲得的王者徽章 +'+level*5+'%'}],
    ['support',factoryTimes,[['productionBranch',5]],{utility:level=>'使用隨身 BUFF 消耗的點數 −'+supportBuffDiscount(level)+'%'}],
    ['pet',factoryTimes,[['support',5]],{utility:level=>'餵食寵物的親密度提升值 +'+level*10+'%'}],
    ['adventure',factoryTimes,[['pet',5]],{utility:level=>'寵物冒險獎勵抽取次數 +'+level*5+'%'}],
    ['specialization',masteryTimes,[['adventure',5],...firstTierFactories.map(id=>[id,3])],{speedPerLevel:15}],
    ['poringFactory',minutesFromHours([24]),[['breakthrough',5]],{
      utility:()=> '開放工廠科技研發',
      materials:()=>[[permit,1]],
      description:'工廠最多累積 24 小時的道具。'
    }],
    ['coinFactory',factoryTimes,[['poringFactory',1]],{
      production:{item:'Zeny',perLevel:5000000},
      materials:materialByLevel('1億元支票',level=>level*10)
    }],
    ['gameFactory',factoryTimes,[['poringFactory',1]],{
      production:{item:'小遊戲彩票',perLevel:3},
      materials:materialByLevel('小遊戲彩票盒',level=>Math.ceil(level/2))
    }],
    ['refineFactory',factoryTimes,[['poringFactory',1]],{
      production:{item:'精煉工廠代幣',perLevel:1},
      materials:level=>[[level%2?'鐵匠的祝福':'鐵匠的神乎其技',refineMaterials[Math.floor((level-1)/2)]]]
    }],
    ['cardFactory',factoryTimes,[['poringFactory',1]],{
      production:{item:'卡片硬幣',perLevel:2,upgrade:'cardCarving'},
      materials:materialByLevel('卡片硬幣',level=>level*500)
    }],
    ['gemFactory',factoryTimes,[['poringFactory',1]],{
      production:{item:'寶石工廠代幣',perLevel:1,upgrade:'gemProcessing'},
      materials:materialByLevel('祝福寶石兌換券',level=>level*10)
    }],
    ['pointFactory',masteryTimes,[['coinFactory',5]],{
      production:{item:'免費點數',perLevel:10},
      materials:materialByLevel('商城點數',level=>level*4000,true),
      description:'免費點數可在商城中使用。'
    }],
    ['gachaFactory',masteryTimes,[['gameFactory',5]],{
      production:{item:'隨機商城轉蛋',perLevel:1},
      materials:materialByLevel('轉蛋兌換券',level=>level*200,true)
    }],
    ['petFactory',masteryTimes,[['refineFactory',5]],{
      production:{item:'寵物工廠代幣',perLevel:1},
      materials:materialByLevel('寵物硬幣',level=>level*1000),
      materialNote:level=>level===1 ? permit+'數量待確認' : null
    }],
    ['cardCarving',masteryTimes,[['cardFactory',5]],{
      productionUpgrade:{factoryName:'雕刻工廠',item:'王牌硬幣',chancePerLevel:1},
      materials:materialByLevel('王牌硬幣',level=>level*100,true)
    }],
    ['gemProcessing',masteryTimes,[['gemFactory',5]],{
      productionUpgrade:{factoryName:'加工工廠',item:'UR(1) 寶箱',chancePerLevel:0.02},
      materials:materialByLevel('UR寶石碎片',level=>10*2**(level-1),true)
    }]
  ];
  const confirmedProduction = new Map(confirmProduction.map(([id,times,requirements,extra])=>[
    id,{times,max:times.length,requirements,nonCombat:true,...extra}
  ]));
  const baseRequirements = {enhance:[],productivity:[]};
  const characterLevels = {enhance:250,productivity:250};
  const items = groups.flatMap(([group,,rows])=>rows.map(([id,name,times=[]])=>({
    id,name,group,times,max:null,requirements:baseRequirements[id]??null,
    characterLevel:characterLevels[id]??null,...confirmedCombat.get(id),...confirmedProduction.get(id)
  })));
  const byId = new Map(items.map(item=>[item.id,item]));
  const stepLimit = 5000;
  const accelerationIds = ['development','breakthrough','specialization'];
  const nonnegative = value=>Number.isFinite(value) && value>=0 ? value : null;
  const levelNumber = (value,max=null)=>{
    const number = Number(value);
    if(!Number.isSafeInteger(number) || number<0)return 0;
    return max===null ? number : Math.min(number,max);
  };

  function availableLevels(item,current={},target={},notes={}){
    const lastKnown = item.max??item.times.length;
    const levels = Array.from({length:lastKnown+1},(_,level)=>level);
    if(item.max!==null)return levels;
    const saved = [current[item.id],target[item.id],...Object.keys(notes[item.id]?.levels||{})]
      .map(Number).filter(level=>Number.isSafeInteger(level)&&level>lastKnown);
    return [...levels,...[...new Set(saved)].sort((a,b)=>a-b)];
  }

  function recordCurrentLevels(current,updates,notes={}){
    const completed = {...current};
    const raised = new Set();
    const visiting = new Set();
    const checked = new Set();
    for(const [id,level] of Object.entries(updates)){
      completed[id] = levelNumber(level,byId.get(id).max);
    }

    function completeRequirements(id){
      const item = byId.get(id);
      if(visiting.has(id))throw new Error('前置條件形成循環，無法補齊 '+item.name+' 的目前等級。');
      if(checked.has(id))return;
      visiting.add(id);
      for(const [required,level] of requirementsFor(item,notes)||[]){
        if(level<=0)continue;
        const prerequisite = byId.get(required);
        if(level>levelNumber(level,prerequisite.max)){
          throw new Error(prerequisite.name+' 的前置等級超過已知上限。');
        }
        if(levelNumber(completed[required],prerequisite.max)<level){
          completed[required] = level;
          if(!Object.hasOwn(updates,required))raised.add(required);
        }
        completeRequirements(required);
      }
      visiting.delete(id);
      checked.add(id);
    }

    for(const id of Object.keys(updates)){
      if(completed[id]>0)completeRequirements(id);
    }
    return {current:completed,raised};
  }

  function factoryUpgrade(item,level){
    const chance = level<=item.times.length
      ? Number((item.productionUpgrade.chancePerLevel*level).toFixed(2)) : null;
    return {item:item.productionUpgrade.item,chance};
  }

  function factoryDailyProduction(current={},counts={}){
    return [...firstTierFactories,...secondTierFactories].map(id=>{
      const factory = byId.get(id);
      const level = levelNumber(current[id],factory.max);
      const parent = secondTierFactories.includes(id) ? factory.requirements[0][0] : null;
      const countLimit = parent ? levelNumber(counts[parent]??1,maxFactoryCount) : maxFactoryCount;
      const count = levelNumber(counts[id]??1,countLimit);
      const product = factory.production;
      const upgrade = product.upgrade ? byId.get(product.upgrade) : null;
      const upgradeLevel = upgrade ? levelNumber(current[upgrade.id],upgrade.max) : 0;
      const upgradeCount = upgrade ? levelNumber(counts[upgrade.id]??1,count) : 0;
      const perFactory = level*product.perLevel*factoryHours;
      const amount = perFactory*count;
      const upgradeDraws = perFactory*upgradeCount;
      const chances = upgrade ? Array.from({length:upgrade.max},(_,index)=>{
        const rank = index+1;
        const reward = factoryUpgrade(upgrade,rank);
        return {level:rank,...reward,expected:reward.chance===null ? null : upgradeDraws*reward.chance/100};
      }) : [];
      return {id,name:factory.name,level,count,countLimit,parent,item:product.item,amount,
        upgradeId:upgrade?.id,upgradeName:upgrade?.name,upgradeFactoryName:upgrade?.productionUpgrade.factoryName,
        upgradeLevel,upgradeCount,upgradeDraws,chances,upgrade:upgradeDraws && upgradeLevel ? chances[upgradeLevel-1] : null};
    });
  }

  function factoryClaimTotals(factories){
    const items = new Map();
    const bonuses = new Map();
    for(const {item,amount,upgrade} of factories){
      if(!amount)continue;
      items.set(item,(items.get(item)||0)+amount);
      if(!upgrade)continue;
      const previous = bonuses.get(upgrade.item);
      const known = upgrade.expected!==null && previous!==null;
      bonuses.set(upgrade.item,known?(previous||0)+upgrade.expected:null);
    }
    return {items,bonuses};
  }

  function levelUtility(item,level){
    if(item.production){
      return '每 60 分鐘獲得'+item.production.item+' × '+number(level*item.production.perLevel);
    }
    if(item.productionUpgrade){
      const {item:product,chance} = factoryUpgrade(item,level);
      return product+'升級機率 +'+chance+'%';
    }
    return item.utility?.(level)??null;
  }

  function levelDetails(item,level,notes={}){
    const change = notes[item.id]?.levels?.[level] || {};
    const inRange = level>=1 && (item.max===null || level<=item.max);
    const knownRank = inRange && level<=item.times.length;
    const hasCustomMaterials = Array.isArray(change.materials);
    const effect = item.combatPerLevel && inRange
      ? [[item.combatPerLevel[0],Number((item.combatPerLevel[1]*level).toFixed(2))]] : item.nonCombat ? [] : null;
    return {
      minutes:nonnegative(change.minutes) ?? item.times[level-1] ?? null,
      materials:hasCustomMaterials ? change.materials :
        knownRank ? item.materials?.(level)??(item.id==='breakthrough'?[]:null) : null,
      materialNote:!hasCustomMaterials && knownRank ? item.materialNote?.(level)??null : null,
      speed:nonnegative(change.speed) ?? (knownRank ? item.speedPerLevel??null : null),
      utility:knownRank ? levelUtility(item,level) : null,
      combat:Array.isArray(change.combat) ? change.combat : effect
    };
  }

  function requirementsFor(item,notes={}){
    return notes[item.id]?.requirements ?? item.requirements;
  }

  function speedAtLevel(item,level,notes={}){
    const overrides = Object.entries(notes[item.id]?.levels||{}).filter(([rank,data])=>
      Number(rank)<=level && nonnegative(data.speed)!==null);
    const perLevel = item.speedPerLevel??0;
    return overrides.reduce((sum,[,data])=>sum+data.speed-perLevel,level*perLevel);
  }

  function speedPlanTargets(selection){
    const end = accelerationIds.indexOf(selection)+1;
    return new Map(accelerationIds.slice(0,end).map(id=>[id,byId.get(id).max]));
  }

  function previousSpeedTier(id,planned){
    return planned.has(id) ? accelerationIds[accelerationIds.indexOf(id)-1] : undefined;
  }

  function plan({current={},target={},notes={},initialSpeed=null,speedPlan='',withBreakthrough=false}){
    const planned = speedPlanTargets(speedPlan);
    const getRequirements = item=>{
      const actual = requirementsFor(item,notes);
      const previous = previousSpeedTier(item.id,planned);
      if(!previous)return actual;
      const merged = new Map(actual||[]);
      merged.set(previous,Math.max(merged.get(previous)||0,planned.get(previous)));
      return [...merged];
    };
    const starting = new Map(items.map(item=>[item.id,levelNumber(current[item.id],item.max)]));
    const targets = new Map();
    const ancestor = new Set();
    const uncertain = new Set();
    const messages = [];
    let requiredCharacterLevel = 0;
    function include(id,level,path=new Set()){
      const item = byId.get(id);
      if(!item)return;
      const goal = levelNumber(level,item.max);
      if(goal<=starting.get(id))return;
      if(path.has(id)){
        messages.push('前置條件形成循環：'+[...path,id].map(key=>byId.get(key).name).join(' → '));
        return;
      }
      if(goal<=(targets.get(id)||0))return;
      targets.set(id,goal);
      requiredCharacterLevel = Math.max(requiredCharacterLevel,item.characterLevel??0);
      const requirements = getRequirements(item);
      if(requirements===null)uncertain.add(id);
      const nextPath = new Set([...path,id]);
      for(const [key,minimum] of requirements||[]){
        const dependency = byId.get(key);
        if(!dependency)continue;
        if(minimum>starting.get(key))ancestor.add(key);
        if(dependency.max!==null && minimum>dependency.max){
          messages.push(dependency.name+'的前置等級超過已知上限。');
          continue;
        }
        include(key,minimum,nextPath);
      }
    }
    for(const item of items)include(item.id,target[item.id]);
    for(const [id,level] of planned)include(id,level);
    if(!planned.size && withBreakthrough)include('breakthrough',5);

    const stepCount = [...targets].reduce((sum,[id,level])=>sum+level-starting.get(id),0);
    if(stepCount>stepLimit)messages.push('單次最多可列出 5,000 步。請縮小目標等級差。');
    const steps = [];
    const materialTotals = new Map();
    const speedPath = new Set();
    const markSpeedPath = item=>{
      if(speedPath.has(item.id) || !targets.has(item.id))return;
      speedPath.add(item.id);
      for(const [key] of getRequirements(item)||[]){
        if(byId.has(key))markSpeedPath(byId.get(key));
      }
    };
    let nominal = 0, actual = 0, unknownTime = 0, unknownMaterials = 0;
    const learnedSpeed = items.reduce((total,item)=>total+speedAtLevel(item,starting.get(item.id),notes),0);
    const startingSpeed = nonnegative(initialSpeed) ?? learnedSpeed;
    let speed = startingSpeed;
    if(!messages.length){
      for(const [id,goal] of targets){
        const item = byId.get(id);
        for(let level=starting.get(id)+1;level<=goal;level++){
          if(levelDetails(item,level,notes).speed>0){markSpeedPath(item);break;}
        }
      }
      const done = new Map(starting);
      while(steps.length<stepCount){
        const ready = [...targets].flatMap(([id,goal])=>{
          const item = byId.get(id);
          if(done.get(id)>=goal || (getRequirements(item)||[]).some(([key,min])=>done.get(key)<min))return [];
          const level = done.get(id)+1;
          return [{id,name:item.name,level,...levelDetails(item,level,notes)}];
        });
        if(!ready.length){
          messages.push('目前的前置設定使其餘升級無法排程。');
          break;
        }
        ready.sort((a,b)=>Number(b.speed>0)-Number(a.speed>0) ||
          Number(speedPath.has(b.id))-Number(speedPath.has(a.id)) ||
          (a.minutes??Infinity)-(b.minutes??Infinity));
        const step = ready[0];
        const duration = step.minutes===null ? null : step.minutes/(1+speed/100);
        if(duration===null)unknownTime++;
        else{nominal+=step.minutes;actual+=duration;}
        if(step.materials===null || step.materialNote)unknownMaterials++;
        for(const [name,quantity] of step.materials||[]){
          materialTotals.set(name,(materialTotals.get(name)||0)+quantity);
        }
        steps.push({...step,duration,startingSpeed:speed,cumulative:unknownTime?null:actual});
        done.set(step.id,step.level);
        speed += step.speed||0;
      }
    }
    return {targets,ancestor,uncertain,messages,requiredCharacterLevel,stepCount,steps,
      materialTotals,nominal,actual,unknownTime,unknownMaterials,startingSpeed};
  }

  const complete = route=>!route.messages.length && !route.unknownTime && !route.uncertain.size;

  function joinRoutes(routes){
    const first = routes[0];
    const combined = {
      ...first,steps:[],targets:new Map(),ancestor:new Set(),materialTotals:new Map(),
      stepCount:0,nominal:0,actual:0,unknownMaterials:0,requiredCharacterLevel:0
    };
    for(const route of routes){
      for(const step of route.steps)combined.steps.push({...step,cumulative:combined.actual+step.cumulative});
      for(const [id,level] of route.targets)combined.targets.set(id,Math.max(level,combined.targets.get(id)||0));
      for(const id of route.ancestor)combined.ancestor.add(id);
      for(const [item,amount] of route.materialTotals){
        combined.materialTotals.set(item,(combined.materialTotals.get(item)||0)+amount);
      }
      combined.stepCount += route.stepCount;
      combined.nominal += route.nominal;
      combined.actual += route.actual;
      combined.unknownMaterials += route.unknownMaterials;
      combined.requiredCharacterLevel = Math.max(combined.requiredCharacterLevel,route.requiredCharacterLevel);
    }
    return combined;
  }

  function recommendAcceleration(options,direct=plan(options)){
    if(!direct.stepCount || !complete(direct))return null;
    const initial = {
      current:options.current||{},speed:direct.startingSpeed,elapsed:0,stepCount:0,phases:[]
    };
    const rank = (state,id)=>levelNumber(state.current[id],byId.get(id).max);
    const keyFor = state=>accelerationIds.map(id=>rank(state,id)).join('/');
    const planned = speedPlanTargets(options.speedPlan);
    const first = keyFor(initial);
    const states = new Map([[first,initial]]);
    const pending = [first];
    let best = {elapsed:direct.actual,phases:null};
    // Compare the next single speed upgrade, plus its prerequisites, or finishing
    // the original targets. For a given set of speed ranks the prerequisite work
    // paid so far is the same, so only keep its quickest order.
    for(let index=0;index<pending.length;index++){
      const state = states.get(pending[index]);
      if(state.elapsed>=best.elapsed)continue;
      const phaseOptions = {...options,current:state.current,initialSpeed:state.speed};
      if(state.phases.length){
        const finish = plan(phaseOptions);
        const elapsed = state.elapsed+finish.actual;
        if(complete(finish) && state.stepCount+finish.stepCount<=stepLimit && elapsed<best.elapsed-1e-7){
          best = {elapsed,phases:[...state.phases,finish]};
        }
      }
      for(const id of accelerationIds){
        const item = byId.get(id);
        const next = rank(state,id)+1;
        const priorTier = previousSpeedTier(id,planned);
        if(next>item.max || (priorTier && rank(state,priorTier)<planned.get(priorTier)))continue;
        const phase = plan({...phaseOptions,target:{[id]:next},speedPlan:'',withBreakthrough:false});
        // Try prerequisite speed upgrades through their own edges so each legal
        // ordering can be compared before applying the next speed bonus.
        if(!complete(phase) || phase.steps.some(step=>step.id!==id && accelerationIds.includes(step.id)))continue;
        const elapsed = state.elapsed+phase.actual;
        const stepCount = state.stepCount+phase.stepCount;
        if(elapsed>=best.elapsed || stepCount>stepLimit)continue;
        const current = {...state.current,...Object.fromEntries(phase.targets)};
        const key = keyFor({current});
        const previous = states.get(key);
        if(previous && previous.elapsed<=elapsed)continue;
        if(!previous)pending.push(key);
        states.set(key,{current,elapsed,stepCount,phases:[...state.phases,phase],
          speed:state.speed+phase.steps.reduce((total,step)=>total+(step.speed||0),0)});
      }
    }
    if(!best.phases)return {route:null,minutesSaved:0,extra:[]};
    const route = joinRoutes(best.phases);
    const extra = accelerationIds.flatMap(id=>{
      const level = route.targets.get(id)||0;
      const baseline = direct.targets.get(id)||rank(initial,id);
      return level>baseline ? [{id,name:byId.get(id).name,level}] : [];
    });
    return {route,minutesSaved:direct.actual-route.actual,extra};
  }

  return {groups,items,byId,levelNumber,availableLevels,recordCurrentLevels,levelDetails,requirementsFor,speedAtLevel,speedPlanTargets,plan,recommendAcceleration,maxFactoryCount,factoryDailyProduction,factoryClaimTotals,supportBuffDiscount};
})();

if(typeof module!=='undefined' && module.exports)module.exports = StarroResearchPlanner;
