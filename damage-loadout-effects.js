/* Map explicit equipment effects to the existing damage-panel inputs. */
const StarroDamageLoadout = (() => {
  'use strict';

  const rules = new Map();
  const register = (names,key,mode,condition) => {
    for(const name of names)rules.set(name,{key,mode,condition});
  };
  register(['ATK'],'atk','physical');
  register(['MATK'],'matk','magic');
  register(['ATK%'],'atkPercent','physical');
  register(['MATK%'],'matkPercent','magic');
  register(['P.ATK','PATK'],'patk','physical');
  register(['S.MATK','SMATK'],'smatk','magic');
  register(['C.RATE','CRATE'],'crate');
  register(['暴擊傷害%','爆擊傷害%'],'crit');
  register(['遠距離攻擊增加%','遠距離物理傷害%','遠距離物理攻擊%','UR服飾魔法書(遠攻)%'],'range','physical','遠距離');
  register(['近距離物理傷害增加%','近距離物理傷害%','近距離物理攻擊%','UR服飾魔法書(近攻)%'],'range','physical','近距離');
  register(['全屬性魔法傷害增加%','全屬性魔法攻擊力%','全屬性魔法傷害%','全屬性魔法攻擊%','UR服飾魔法書(元素魔法)%'],'elementMagic','magic');
  register(['UR服飾魔法書(屬性詛咒)%','全屬性物理傷害%','全屬性物理攻擊%'],'element','physical');
  register(['UR服飾魔法書(種族物理傷害)%'],'race','physical');
  register(['UR服飾魔法書(種族魔法傷害)%'],'race','magic');
  register(['UR服飾魔法書(背刺)%'],'backFinal',null,'背面');
  register(['UR服飾魔法書(物理範圍)%','範圍物理攻擊時最終傷害%'],'areaDamage','physical','範圍');
  register(['UR服飾魔法書(魔法範圍)%','範圍魔法攻擊時最終傷害%'],'areaDamage','magic','範圍');
  register(['單體物理攻擊時最終傷害%'],'final','physical','單體');
  register(['單體魔法攻擊時最終傷害%'],'final','magic','單體');
  register(['在魔物背後物理攻擊時最終傷害%'],'backFinal','physical','背面');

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
    register(['對首領類魔物的'+type+'攻擊增加%'],'rank',mode,'首領');
  }

  const skillStats = new Map(['POW','SPL','CON','STR','INT','DEX','LUK','MHP','MSP','MHP%','MSP%'].map(name => [name,name]));
  for(const [name,key] of [
    ['MAXHP','MHP'],['MAXSP','MSP'],['MAXHP%','MHP%'],['MAXSP%','MSP%'],
    ['全屬性','ALL'],['全屬性增加','ALL'],['全特殊屬性','全特殊屬性'],['全特殊屬性增加','全特殊屬性']
  ]) skillStats.set(name,key);

  function effectKey(name,unit){
    return name.normalize('NFKC').trim().toUpperCase()+(unit.startsWith('%') ? '%' : '');
  }

  function evaluateEffects(effects,{mode,attackRange,rank,position,area}){
    const panel = new Map();
    const skill = new Map();
    const conditions = {
      '近距離':attackRange==='近距離','遠距離':attackRange==='遠距離','首領':rank==='boss',
      '背面':position==='back','範圍':area==='area','單體':area==='single'
    };
    const results = effects.map(effect => {
      const {name,value,unit='',blocked} = effect;
      if(blocked)return {...effect,note:blocked};
      if(!Number.isFinite(value))return {...effect,note:'效果記錄'};
      const nameWithUnit = effectKey(name,unit);
      const stat = skillStats.get(nameWithUnit);
      if(stat){
        skill.set(stat,(skill.get(stat)||0)+value);
        return {...effect,note:'角色素質'};
      }
      const rule = rules.get(nameWithUnit);
      if(!rule)return {...effect,note:'效果記錄'};
      if(rule.mode && rule.mode!==mode)return {...effect,note:rule.mode==='physical'?'適用物理':'適用法系'};
      if(rule.condition && !conditions[rule.condition])return {...effect,note:'適用條件：'+rule.condition};
      panel.set(rule.key,(panel.get(rule.key)||0)+value);
      return {...effect,note:'已套用'};
    });
    return {panel,skill,results};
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

  return {evaluateEffects,runeEffects};
})();

if(typeof module !== 'undefined' && module.exports)module.exports = StarroDamageLoadout;
