/* Shared technology saves and combat effects for the research and testing pages. */
const StarroResearchProfile = (() => {
  'use strict';

  const planner = typeof module!=='undefined' && module.exports ? require('./research-planner.js') : StarroResearchPlanner;
  const draftKey = 'starro_research_plan';
  const savedKey = 'starro_research_saved';
  const recoveryKey = 'starro_research_recovery';
  const keys = {draft:draftKey,saved:savedKey};
  const stats = new Map([
    ...['STR','AGI','VIT','INT','DEX','LUK','POW','STA','WIS','SPL','CON','CRT','ATK','MATK','P.ATK','S.MATK','C.RATE','HIT','CRI','ASPD','MHP','MSP']
      .map(name=>[name,[name,'']]),
    ['all',['全屬性','']],['traits',['全特殊屬性','']],
    ...['ATK','MATK','MHP','MSP','ASPD','治癒量','暴擊傷害','近距離物理傷害','遠距離物理傷害','全屬性魔法傷害','攻擊後延遲','技能後延遲','變動詠唱','固定詠唱']
      .map(name=>[name+'%',[name,'%']]),
    ['固定詠唱秒',['固定詠唱','秒']],['全技能冷卻秒',['全技能冷卻','秒']]
  ]);
  const isRecord = value=>value!==null && typeof value==='object' && !Array.isArray(value);
  const knownLevel = value=>Number.isSafeInteger(value) && value>=0;
  const optionalNumber = value=>value==null || (Number.isFinite(value) && value>=0);
  function validEffects(effects){
    return Array.isArray(effects) && effects.every(row=>Array.isArray(row) && row.length===2 &&
      stats.has(row[0]) && Number.isFinite(row[1])) &&
      new Set(effects.map(([code])=>code)).size===effects.length;
  }

  function validPlan(plan){
    if(!isRecord(plan) || ![plan.current,plan.target,plan.notes].every(isRecord)||
      !optionalNumber(plan.initialSpeedOverride) ||
      (plan.factoryCounts!=null && (!isRecord(plan.factoryCounts) ||
        !Object.values(plan.factoryCounts).every(knownLevel))))return false;
    if(![plan.current,plan.target].every(levels=>Object.values(levels).every(knownLevel)))return false;
    return Object.values(plan.notes).every(note=>isRecord(note) &&
      (note.requirements==null || (Array.isArray(note.requirements) &&
        note.requirements.every(row=>Array.isArray(row) && planner.byId.has(row[0]) && knownLevel(row[1])))) &&
      (note.levels==null || (isRecord(note.levels) && Object.entries(note.levels).every(([level,row])=>
        /^[1-9]\d*$/.test(level) && isRecord(row) && optionalNumber(row.minutes) && optionalNumber(row.speed) &&
        (row.materials==null || (Array.isArray(row.materials) && row.materials.every(value=>Array.isArray(value) &&
          typeof value[0]==='string' && knownLevel(value[1])))) &&
        (row.combat==null || validEffects(row.combat))))));
  }

  function parse(raw){
    if(raw===null)return null;
    let plan;
    try{plan = JSON.parse(raw);}catch{throw new Error('科技存檔無法讀取。');}
    if(!validPlan(plan))throw new Error('科技存檔格式無法讀取。');
    return plan;
  }

  function bundle(storage,{skipUnreadable=false}={}){
    const plans = Object.entries(keys).flatMap(([key,storageKey])=>{
      try{
        const plan = parse(storage.getItem(storageKey));
        return plan ? [[key,plan]] : [];
      }catch(error){
        if(!skipUnreadable)throw error;
        return [];
      }
    });
    return plans.length ? {version:1,...Object.fromEntries(plans)} : null;
  }

  function validateBundle(value){
    return isRecord(value) && value.version===1 && ['draft','saved'].some(key=>Object.hasOwn(value,key)) &&
      ['draft','saved'].every(key=>!Object.hasOwn(value,key) || validPlan(value[key]));
  }

  function addRecovery(storage,writes){
    writes.set(recoveryKey,JSON.stringify(Object.fromEntries(Object.values(keys).map(key=>[key,storage.getItem(key)]))));
  }

  function addBundleWrites(storage,writes,value){
    if(!validateBundle(value))throw new Error('科技備份格式不符，已保留本機資料。');
    addRecovery(storage,writes);
    for(const [key,storageKey] of Object.entries(keys)){
      if(Object.hasOwn(value,key))writes.set(storageKey,JSON.stringify(value[key]));
    }
  }

  function applyWrites(storage,writes){
    const previous = new Map([...writes.keys()].map(key=>[key,storage.getItem(key)]));
    const set = (key,value)=>value===null ? storage.removeItem(key) : storage.setItem(key,value);
    try{
      for(const [key,value] of writes)set(key,value);
    }catch(error){
      for(const [key,value] of previous){
        if(storage.getItem(key)!==value)set(key,value);
      }
      throw error;
    }
  }

  function restorePrevious(storage){
    const previous = JSON.parse(storage.getItem(recoveryKey)||'null');
    if(!isRecord(previous) || !Object.values(keys).every(key=>Object.hasOwn(previous,key))){
      throw new Error('沒有可還原的上一份科技。');
    }
    const writes = new Map();
    addRecovery(storage,writes);
    for(const key of Object.values(keys)){
      parse(previous[key]);
      writes.set(key,previous[key]);
    }
    applyWrites(storage,writes);
  }

  function combat(profile){
    const effects = [], unknown = [];
    let learned = 0;
    const supportLevel = planner.levelNumber(profile?.current?.support,planner.byId.get('support').max);
    for(const item of planner.items){
      const level = planner.levelNumber(profile?.current?.[item.id],item.max);
      if(!level)continue;
      learned++;
      const source = item.name+' Lv.'+level;
      const values = planner.levelDetails(item,level,profile.notes).combat;
      if(!validEffects(values)){
        unknown.push(source);
        continue;
      }
      for(const [code,value] of values){
        if(!value)continue;
        const [name,unit] = stats.get(code);
        effects.push({source:'科技・'+source,name,value,unit});
      }
    }
    return {effects,unknown,learned,buffDiscount:planner.supportBuffDiscount(supportLevel)};
  }

  return {draftKey,savedKey,recoveryKey,stats,parse,bundle,validateBundle,addRecovery,addBundleWrites,applyWrites,restorePrevious,combat};
})();

if(typeof module!=='undefined' && module.exports)module.exports = StarroResearchProfile;
