/* Character allocation rules shared by the collection and damage pages. */
(function(root){
  'use strict';

  const maxLevel = 285;
  const basic = ['STR','AGI','VIT','INT','DEX','LUK'];
  const traits = ['POW','STA','WIS','SPL','CON','CRT'];
  const storageKey = 'starro_collection_charcalc_v158';

  function bounds(key){
    if(key==='level')return {min:1,max:maxLevel,initial:maxLevel};
    return basic.includes(key) ? {min:1,max:130,initial:1} : {min:0,max:110,initial:0};
  }

  function numeric(value,initial){
    return value==null || value==='' ? initial : Number(value);
  }

  function fieldValue(key,value){
    const {min,max,initial} = bounds(key);
    const n = numeric(value,initial);
    return Number.isFinite(n) ? Math.max(min,Math.min(max,Math.floor(n))) : initial;
  }

  function basicAvailable(level){
    // The existing collection calculator uses transcendent starting points.
    let points = 100;
    for(let previous=1;previous<Math.min(level,200);previous++){
      if(previous<100)points += Math.floor(previous/5)+3;
      else if(previous<=150)points += Math.floor(previous/10)+13;
      else points += Math.floor((previous-150)/7)+28;
    }
    return points;
  }

  function basicStepCost(previous){
    return previous<100 ? 2+Math.floor((previous-1)/10) : 16+4*Math.floor((previous-100)/5);
  }

  function basicCost(target){
    let cost = 0;
    for(let previous=1;previous<target;previous++){
      cost += basicStepCost(previous);
    }
    return cost;
  }

  function traitAvailable(level){
    if(level<200)return 0;
    const gained = level-200;
    return 7+gained*3+Math.floor(gained/5)*4;
  }

  function summarize(profile){
    const keys = ['level',...basic,...traits];
    const values = Object.fromEntries(keys.map(key => [key,fieldValue(key,profile[key])]));
    const validFields = profile.level!=='' && keys.every(key => numeric(profile[key],bounds(key).initial)===values[key]);
    const {level,...stats} = values;
    const basicUsed = basic.reduce((sum,key) => sum+basicCost(stats[key]),0);
    const traitUsed = traits.reduce((sum,key) => sum+stats[key],0);
    const availableBasic = basicAvailable(level);
    const availableTrait = traitAvailable(level);
    const basicRemain = availableBasic-basicUsed;
    const traitRemain = availableTrait-traitUsed;
    return {
      basic:{available:availableBasic,used:basicUsed,remaining:basicRemain},
      trait:{available:availableTrait,used:traitUsed,remaining:traitRemain},
      stats:{BLV:level,...stats},validFields,
      valid:validFields && basicRemain>=0 && traitRemain>=0
    };
  }

  function recommendCastStats(level,basicTargets,traitTargets){
    level = fieldValue('level',level);
    const profile = Object.fromEntries([...basic,...traits].map(key=>[key,bounds(key).initial]));
    let basicLeft = basicAvailable(level);
    let traitLeft = traitAvailable(level);
    const stepCost = key=>profile[key]<bounds(key).max ? basicStepCost(profile[key]) : Infinity;
    while(Math.min(stepCost('DEX'),stepCost('INT'))<=basicLeft){
      // Pick the largest gain in (2 × DEX + INT) per point, preferring DEX on a tie.
      const dex = stepCost('DEX');
      const int = stepCost('INT');
      const key = dex<=basicLeft && (int>basicLeft || dex<=2*int) ? 'DEX' : 'INT';
      basicLeft -= stepCost(key);
      profile[key]++;
    }
    spendBasicPoints(profile,basicTargets,basicLeft);
    for(const [key,target] of traitTargets){
      profile[key] = Math.min(target,traitLeft);
      traitLeft -= profile[key];
    }
    return {level,...profile};
  }

  function spendBasicPoints(profile,targets,budget){
    for(const [key,target] of [...targets,...targets.map(([key])=>[key,bounds(key).max])]){
      while(profile[key]<target && basicStepCost(profile[key])<=budget){
        budget -= basicStepCost(profile[key]);
        profile[key]++;
      }
    }
  }

  function reallocateCastStats(profile,targets,surplus,keep){
    const next = {...profile};
    for(const [key,weight] of (keep==='INT' ? [['DEX',2],['INT',1]] : [['INT',1],['DEX',2]])){
      const removed = Math.min(next[key]-bounds(key).min,Math.floor(surplus/weight));
      next[key] -= removed;
      surplus -= removed*weight;
    }
    spendBasicPoints(next,targets,summarize(next).basic.remaining);
    return next;
  }

  // Renewal derived battle stats, with integer division for threshold bonuses.
  function traitPanel(stats,bonuses={}){
    const effective = key => Math.max(0,Math.floor((stats[key]||0)+(bonuses[key]||0)));
    const pow = effective('POW');
    const sta = effective('STA');
    const wis = effective('WIS');
    const spl = effective('SPL');
    const con = effective('CON');
    const crt = effective('CRT');
    return {
      ATK:5*pow,MATK:5*spl,'P.ATK':Math.floor(pow/3)+Math.floor(con/5),
      'S.MATK':Math.floor(spl/3)+Math.floor(con/5),'C.RATE':Math.floor(crt/3),
      RES:sta+5*Math.floor(sta/3),MRES:wis+5*Math.floor(wis/3),
      'H.PLUS':crt,HIT:2*con,FLEE:2*con
    };
  }

  function baseMatk(stats,bonuses={}){
    const int = Math.max(0,(stats.INT||0)+(bonuses.INT||0));
    const dex = Math.max(0,(stats.DEX||0)+(bonuses.DEX||0));
    const luk = Math.max(0,(stats.LUK||0)+(bonuses.LUK||0));
    return int+Math.floor(int/2)+Math.floor(dex/5)+Math.floor(luk/3)+Math.floor(stats.BLV/4);
  }

  function load(){
    try{
      const saved = JSON.parse(root.localStorage.getItem(storageKey)||'{}');
      if(saved && typeof saved==='object' && !Array.isArray(saved))return saved;
    }catch{}
    return {};
  }

  function save(changes,{reset=false}={}){
    try{
      root.localStorage.setItem(storageKey,JSON.stringify(reset ? changes : {...load(),...changes}));
    }catch{}
  }

  const api = {maxLevel,basic,traits,storageKey,bounds,fieldValue,summarize,recommendCastStats,reallocateCastStats,traitPanel,baseMatk,load,save};
  root.StarroCharacterStats = api;
  if(typeof module!=='undefined' && module.exports)module.exports = api;
})(typeof window==='undefined' ? globalThis : window);
