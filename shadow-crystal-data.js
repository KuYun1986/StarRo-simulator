/* Shared level values for the shadow crystal calculator and damage loadout. */
const STARRO_SHADOW_CRYSTALS = (() => {
  const element = [1,2,3,4,5,10,15,25,35,50];
  const strong = [1,2,3,5,10,15,25,50,75,100];
  const resistance = [1,2,3,4,5,7,10,15,20,25];
  const types = {
    '無': ['',Array(10).fill(0),''],
    '元素物理': ['屬性魔物物理',element,'%'],
    '元素魔法': ['屬性魔物魔法',element,'%'],
    '特殊物理': ['PATK',strong,''],
    '特殊魔法': ['SMATK',strong,''],
    '暴傷': ['暴傷',strong,'%','爆擊傷害'],
    '特殊暴傷': ['CRATE',element,''],
    '冷卻': ['冷卻',[0.01,0.02,0.03,0.04,0.05,0.1,0.15,0.25,0.35,0.5],'秒','技能冷卻'],
    '種族抵抗': ['種族抵抗',resistance,'%'],
    '體型抵抗': ['體型抵抗',resistance,'%'],
    '階級抵抗': ['階級抵抗',resistance,'%'],
    '屬性抵抗': ['屬性抵抗',resistance,'%']
  };
  const names = Object.keys(types);
  const abilities = Object.fromEntries(names.map(name => [name,types[name][0]]));
  const values = Object.fromEntries(names.map(name => [name,types[name][1]]));
  function effect(type,level){
    const crystal = Object.hasOwn(types,type) && types[type];
    if(!crystal || type==='無' || !Number.isInteger(level) || level<1 || level>10)return null;
    const [ability,levels,unit,displayName=ability] = crystal;
    return {name:displayName,value:levels[level-1]*(type==='冷卻'?-1:1),unit};
  }
  function pointTotal(panel,crystalBonus,increase){
    return panel+crystalBonus*(1+increase/100);
  }
  function criticalFactors(crit,crate,mode,criticalBase=140){
    return {crit:(100+crit/(mode==='skill'?2:1))/100,crate:(criticalBase+crate)/100};
  }
  return {names,abilities,values,effect,pointTotal,criticalFactors};
})();
if(typeof module!=='undefined' && module.exports)module.exports = STARRO_SHADOW_CRYSTALS;
