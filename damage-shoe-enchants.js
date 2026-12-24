/* 繁星鞋子附魔。通用能力及時光超越者之靴-LT 搭配能力分列。 */
const STARRO_DAMAGE_SHOE_ENCHANTS = (() => {
  const families = new Set(['超越','萬神','龍靴','墮落']);
  const defaultIds = {'超越':'470183','萬神':'470355','龍靴':'470345','墮落':'69393'};
  const itemFamilies = Object.fromEntries(Object.entries(defaultIds).map(([family,id])=>[id,family]));
  const rankPhysical = '全階級物理傷害';
  const rankMagic = '全階級魔法傷害';
  const crit = '暴擊傷害';
  const defense = '無視全種族物理防禦';
  const magicDefense = '無視全種族魔法防禦';
  const each = (grade,name,value,unit,step)=>[name,value,unit,{grade,step}];
  const upperLimit = 'ASPD 上限';
  const delay = each('A','技能後延遲',-2,'%',2);
  const casting = each('B','固定詠唱',-0.2,'秒',5);
  const enchants = {
    '69435':{label:'國王施密特的鬥志 Lv.5',general:rankPhysical,paired:[
      each('D','POW',5,'',5),each('C',defense,25,'%',5),casting,delay,each('S',rankPhysical,3,'%',2)
    ]},
    '69436':{label:'國王施密特的魔力 Lv.5',general:rankMagic,paired:[
      each('D','SPL',5,'',5),each('C',magicDefense,25,'%',5),casting,delay,each('S','全屬性魔法傷害',3,'%',2)
    ]},
    '69437':{label:'國王施密特的尖銳 Lv.5',general:crit,paired:[
      each('D','CRT',5,'',5),['武器附予浸透勁效果',null,'',{grade:'C'}],
      each('B','CRI',10,'',5),delay,each('S','C.RATE',3,'',2)
    ]},
    '69438':{label:'國王施密特的名弓 Lv.5',general:rankPhysical,paired:[
      each('D','CON',5,'',5),each('C',defense,25,'%',5),each('C',magicDefense,25,'%',5),
      each('B','必中攻擊',5,'%',5),delay,['ASPD',2,'',{grade:'S',min:20}],[upperLimit,1,'',{grade:'S',min:20}]
    ]},
    '69439':{label:'覺醒餓熊威力',perItem:['POW',10,''],trigger:[['POW',100,'']]},
    '69440':{label:'覺醒光速瞬移',perItem:[upperLimit,1,''],trigger:[
      ['ASPD',1,''],[upperLimit,1,''],['完全迴避',100,'']
    ]},
    '69441':{label:'覺醒無感肌肉',perItem:['抗性上限',1,'%'],whenHit:true,trigger:[
      ['STA',100,''],['WIS',100,''],['治癒量',100,'%'],['免疫被施放任何魔法（包含治癒術）',null,'']
    ]},
    '69442':{label:'覺醒暴走魔法',perItem:['SPL',10,''],trigger:[['SPL',100,'']]},
    '69443':{label:'覺醒犀利鷹眼',perItem:['CON',10,''],trigger:[['CON',100,'']]},
    '69444':{label:'覺醒幸運之日',perItem:['CRT',5,''],trigger:[['CRT',100,'']]}
  };
  const pairs = {
    '六款奧林職業鎧甲-LT':{slot:'鎧甲',items:['450293','450294','450295','450296','450297','450298']},
    '粗暴者龍影鎧甲-LT':{slot:'鎧甲',items:['450357']},
    '深淵湖水咆嘯鎧甲-LT 或鬥氣纏身-LT':{slot:['鎧甲','披肩'],items:['450358','480454']},
    '屠殺腐屍卡片（鞋子）':{slot:'鞋子',cards:['4435']},
    '墮落大神官卡片（鞋子）':{slot:'鞋子',cards:['4441']},
    '封印墮落大神官卡片（鞋子）':{slot:'鞋子',cards:['300334']}
  };
  const hit = (min,mode,pair)=>({min,mode,pair,trigger:'鞋子本體套裝效果已觸發'});
  const size = ['全體型物理傷害','全體型魔法傷害'];
  const targetElement = ['屬性魔物物理','屬性魔物魔法'];
  const rank = [rankPhysical,rankMagic];
  const attack = ['ATK','MATK'];
  const traits = ['POW','SPL'];
  const boosts = (names,value,unit='',rule)=>names.map(name=>[name,value,unit,rule]);
  const defenses = ['RES','MRES'];
  const refineBoots = [
    ...boosts(attack,30,'',{step:2}),...boosts(traits,2,'',{step:2}),
    ...boosts(size,10,'%',{step:3})
  ];
  const maxHealth = [['MHP',15,'%'],['MSP',15,'%']];
  const temple = '六款奧林職業鎧甲-LT';
  const mysticDragon = '粗暴者龍影鎧甲-LT';
  const physicalDragon = '深淵湖水咆嘯鎧甲-LT 或鬥氣纏身-LT';
  const highPriest = '墮落大神官卡片（鞋子）';
  const sealedPriest = '封印墮落大神官卡片（鞋子）';
  const elementalMagic = '全屬性魔法傷害';
  const bossMagic = '對首領類魔物的魔法攻擊增加';

  const boots = {
    '470355':['(IRO)萬神殿之靴 [1]',1,{source:'繁星道具說明'},[
      ['不可破壞',null,''],['全階級傷害抗性',15,'%'],...maxHealth,...refineBoots,
      ...boosts(size,15,'%',{min:11}),['全階級傷害抗性',15,'%',{min:11}],
      ...boosts(attack,150,'',{min:12}),...boosts(targetElement,30,'%',{min:13}),
      ['技能後延遲',-20,'%',{min:14}],...boosts(traits,20,'',{min:14}),
      ...boosts(attack,200,'',{pair:temple}),...boosts(targetElement,20,'%',{pair:temple}),
      ...boosts(['全屬性','全特殊屬性'],10,'',{pair:temple,min:14}),...boosts(rank,30,'%',{pair:temple,min:14}),
      ...boosts(size,15,'%',{grade:'D'}),...boosts(['P.ATK','S.MATK'],20,'',{grade:'C'}),
      ['固定詠唱',-0.5,'秒',{grade:'B'}],
      ['造成物理或魔法傷害時，5% 機率觸發，持續 10 秒',null,'',{grade:'A',min:14}],
      ...boosts(['STR','INT','DEX','LUK'],175,'',{grade:'A',...hit(14)})
    ],[],[]],
    '470345':['(IRO)傳奇龍靴 [1]',1,{source:'繁星道具說明'},[
      ['全屬性傷害抗性',15,'%'],...maxHealth,...refineBoots,
      ...boosts(size,15,'%',{min:10}),['龍族傷害抗性',30,'%',{min:10}],
      ...boosts(attack,120,'',{min:11}),...boosts(targetElement,10,'%',{min:12}),...boosts(traits,15,'',{min:13}),
      ['MATK',200,'',{pair:mysticDragon}],['屬性魔物魔法',20,'%',{pair:mysticDragon}],
      [rankMagic,25,'%',{pair:mysticDragon,min:13}],
      ['魔法攻擊時，5% 機率觸發，持續 20 秒',null,'',{pair:mysticDragon,min:13,mode:'magic'}],
      ...boosts(['INT','DEF','LUK'],150,'',hit(13,'magic',mysticDragon)),
      ['ATK',200,'',{pair:physicalDragon}],['屬性魔物物理',20,'%',{pair:physicalDragon}],
      [rankPhysical,25,'%',{pair:physicalDragon,min:13}],
      ['物理攻擊時，5% 機率觸發，持續 20 秒',null,'',{pair:physicalDragon,min:13,mode:'physical'}],
      ...boosts(['STR','DEF','LUK'],150,'',hit(13,'physical',physicalDragon)),
      ...boosts(size,20,'%',{grade:'D'}),['技能後延遲',-15,'%',{grade:'C'}],
      ...boosts(['P.ATK','S.MATK'],20,'',{grade:'B'}),['固定詠唱',-1,'秒',{grade:'A',min:13}]
    ],[],[]],
    '69393':['(IRO)墮落的呻吟 [1]',1,{source:'繁星道具說明'},[
      [elementalMagic,20,'%'],['INT',3,'',{step:2}],['MATK',30,'',{step:2}],
      ...boosts(['SPL','CON','S.MATK'],3,'',{step:3}),...boosts(['MHP','MSP'],20,'%',{min:10}),
      ['全屬性',15,'',{min:11}],['固定詠唱',-0.5,'秒',{min:11}],
      [elementalMagic,30,'%',{min:12}],['MATK',250,'',{min:13}],['SPL',15,'',{min:13}],
      [elementalMagic,15,'%',{pair:'屠殺腐屍卡片（鞋子）'}],
      [bossMagic,40,'%',{pair:highPriest}],['魔法攻擊時，5% 機率觸發，持續 10 秒',null,'',{pair:highPriest,min:14,mode:'magic'}],
      ...boosts(['LUK','INT','DEX'],200,'',hit(14,'magic',highPriest)),['SPL',50,'',hit(14,'magic',highPriest)],
      [bossMagic,20,'%',{pair:sealedPriest}],['魔法攻擊時，2% 機率觸發，持續 10 秒',null,'',{pair:sealedPriest,min:14,mode:'magic'}],
      ...boosts(['LUK','INT','DEX'],100,'',hit(14,'magic',sealedPriest)),['SPL',25,'',hit(14,'magic',sealedPriest)],
      ['MATK',20,'%',{grade:'D'}],[rankMagic,15,'%',{grade:'C'}],['S.MATK',20,'',{grade:'B'}],each('A','SPL',8,'',2)
    ],[],[],[['搭配鞋子卡片',['4435','4441','300334']]]],
    '470183':['時光超越者之靴-LT [1]',1,{source:'繁星道具說明'},[
      ['MHP',15,'%'],['MSP',5,'%'],
      ['ATK',80,'',{min:10,statMin:['STR',108]}],['ASPD',2,'',{min:10,statMin:['AGI',108]}],
      ['MHP',10,'%',{min:10,statMin:['VIT',108]}],['MATK',80,'',{min:10,statMin:['INT',108]}],
      ['固定詠唱',-0.5,'秒',{min:10,statMin:['DEX',108]}],['遠距離物理傷害',10,'%',{min:10,statMin:['DEX',108]}],
      [crit,35,'%',{min:10,statMin:['LUK',108]}],['全體型物理傷害',15,'%',{min:13,statMin:['POW',60]}],
      ['技能後延遲',-5,'%',{min:13,statMin:['STA',60]}],['P.ATK',15,'',{min:13,statMin:['STA',60]}],
      ['技能後延遲',-5,'%',{min:13,statMin:['WIS',60]}],['S.MATK',15,'',{min:13,statMin:['WIS',60]}],
      ['全體型魔法傷害',15,'%',{min:13,statMin:['SPL',60]}],['攻擊後延遲',-10,'%',{min:13,statMin:['CON',60]}],
      ['固定詠唱',-0.2,'秒',{min:13,statMin:['CRT',60]}],[crit,10,'%',{min:13,statMin:['CRT',60]}],
      ...boosts(defenses,30,'',{grade:'D'}),...boosts(attack,50,'',{grade:'C'}),
      ...boosts(['全種族物理傷害','全種族魔法傷害'],15,'%',{grade:'B'}),...boosts(['P.ATK','S.MATK'],7,'',{grade:'A'})
    ],[],[]]
  };
  const holes = {3:['69439','69440','69441','69442','69443','69444'],4:['69435','69436','69437','69438']};
  function familyFor(name,id){
    if(id)return Object.hasOwn(itemFamilies,id) ? itemFamilies[id] : undefined;
    if(families.has(name))return name;
    if(name==='時光超越靴-LT')return '超越';
    const withoutSockets = label=>String(label??'').replace(/\s*\[\d+\]\s*$/,'').trim();
    if(Object.hasOwn(itemFamilies,name))return itemFamilies[name];
    return [...families].find(family=>withoutSockets(boots[defaultIds[family]][0])===withoutSockets(name));
  }

  return {families,defaultIds,itemFamilies,familyFor,holes,enchants,pairs,boots};
})();
