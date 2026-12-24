/* 繁星科技資料以玩家提供的科技樹畫面為準。 */
const StarroResearchPlanner = (() => {
  'use strict';

  const groups = [
    ['combat','戰鬥科技',[
      ['enhance','強化',[5]],['physical','物理',[15,30,60]],['magic','魔法',[15,30,60]],
      ['strength','力量',[60]],['agility','敏捷',[60]],['vitality','體質'],
      ['intelligence','智力'],['dexterity','靈巧'],['luck','幸運'],['all','全屬性'],
      ['shortWeapon','短兵器'],['longWeapon','長兵器'],['powerMagic','魔力'],
      ['critical','爆擊'],['accuracy','命中'],['healing','治癒'],
      ['criticalDamage','爆傷'],['aspd','攻速'],['delay','延遲'],['cooldown','冷卻'],
      ['pow','威力'],['sta','耐力'],['wis','智慧'],['spl','咒術'],['con','專注'],['crt','創造'],
      ['traits','特殊屬性'],['specialCrit','特殊爆傷'],['specialPhysical','特殊物理'],['specialMagic','特殊魔法']
    ]],
    ['production','生產與探索',[
      ['productivity','生產力',[5]],['treasure','尋寶'],['duration','延時'],['development','研發'],
      ['experience','經驗'],['weight','負重'],['refine','精煉'],
      ['drop','掉寶'],['cart','手推車'],['grade','評級'],
      ['breakthrough','研發突破',[1440,2880,5760,11520,23040]],
      ['idle','閒置'],['poringFactory','波利工廠'],
      ['instance','副本'],['coinFactory','鑄幣工廠'],['pointFactory','點數工廠'],
      ['productionBranch','科技名稱待確認'],['gameFactory','遊戲工廠'],['gachaFactory','轉蛋工廠'],
      ['support','輔助'],['refineFactory','精煉工廠'],['petFactory','寵物工廠'],
      ['pet','寵物'],['cardFactory','卡片工廠'],['cardCarving','卡片雕刻…'],
      ['adventure','冒險'],['gemFactory','寶石工廠'],['gemProcessing','寶石加工'],['specialization','研發專精']
    ]]
  ];
  const baseRequirements = {enhance:[],productivity:[],breakthrough:[['drop',5],['cart',5],['grade',5]]};
  const characterLevels = {enhance:250,productivity:250};
  const items = groups.flatMap(([group,,rows])=>rows.map(([id,name,times=[]])=>({
    id,name,group,times,max:id==='breakthrough'?5:null,
    requirements:baseRequirements[id]??null,characterLevel:characterLevels[id]??null
  })));
  const byId = new Map(items.map(item=>[item.id,item]));
  const nonnegative = value=>Number.isFinite(value) && value>=0 ? value : null;
  const levelNumber = (value,max=null)=>{
    const number = Number(value);
    if(!Number.isSafeInteger(number) || number<0)return 0;
    return max===null ? number : Math.min(number,max);
  };

  function levelDetails(item,level,notes={}){
    const change = notes[item.id]?.levels?.[level] || {};
    return {
      minutes:nonnegative(change.minutes) ?? item.times[level-1] ?? null,
      materials:Array.isArray(change.materials) ? change.materials : item.id==='breakthrough' ? [] : null,
      speed:nonnegative(change.speed),
      combat:Array.isArray(change.combat) ? change.combat : null
    };
  }

  function requirementsFor(item,notes={}){
    return notes[item.id]?.requirements ?? item.requirements;
  }

  function plan({current={},target={},notes={},initialSpeed=0,withBreakthrough=false}){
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
      const requirements = requirementsFor(item,notes);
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
    if(withBreakthrough)include('breakthrough',5);

    const stepCount = [...targets].reduce((sum,[id,level])=>sum+level-starting.get(id),0);
    if(stepCount>5000)messages.push('單次最多可列出 5,000 步。請縮小目標等級差。');
    const steps = [];
    const materialTotals = new Map();
    const speedPath = new Set();
    const markSpeedPath = item=>{
      if(speedPath.has(item.id) || !targets.has(item.id))return;
      speedPath.add(item.id);
      for(const [key] of requirementsFor(item,notes)||[]){
        if(byId.has(key))markSpeedPath(byId.get(key));
      }
    };
    let nominal = 0, actual = 0, unknownTime = 0, unknownMaterials = 0;
    let speed = nonnegative(initialSpeed) ?? 0;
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
          if(done.get(id)>=goal || (requirementsFor(item,notes)||[]).some(([key,min])=>done.get(key)<min))return [];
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
        if(step.materials===null)unknownMaterials++;
        else for(const [name,quantity] of step.materials){
          materialTotals.set(name,(materialTotals.get(name)||0)+quantity);
        }
        steps.push({...step,duration,startingSpeed:speed,cumulative:unknownTime?null:actual});
        done.set(step.id,step.level);
        speed += step.speed||0;
      }
    }
    return {targets,ancestor,uncertain,messages,requiredCharacterLevel,stepCount,steps,
      materialTotals,nominal,actual,unknownTime,unknownMaterials};
  }

  return {groups,items,byId,levelNumber,levelDetails,requirementsFor,plan};
})();

if(typeof module!=='undefined' && module.exports)module.exports = StarroResearchPlanner;
