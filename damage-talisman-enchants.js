/* 繁星道具截圖。護身符獨立使用最高 +20、A 階。 */
const STARRO_DAMAGE_TALISMANS = (() => {
  const maximumRefine = 20;
  const grades = ['D','C','B','A'];
  const enchants = {};
  const base = (name,value,unit='')=>[name,value,unit];
  const at = (grade,name,value,unit='',refine={})=>[name,value,unit,{grade,...refine}];
  const step = count=>({step:count});
  const min = count=>({min:count});
  const range = '近/遠距離物理傷害';
  const crit = '暴擊傷害';
  const critFinal = '爆擊最終傷害';
  const cast = '固定詠唱';
  const delay = '技能後延遲';
  const taken = '受到的全屬性傷害';

  enchants['69954'] = ['要塞鬥魂之力',[
    base(crit,10,'%'),base(range,10,'%'),at('', 'P.ATK',1,'',step(1)),at('',range,1,'%',step(1)),
    at('D',delay,-25,'%'),
    at('C','全階級物理傷害',10,'%'),at('C','全階級物理傷害',1,'%',step(1)),
    at('C','全體型物理傷害',10,'%'),at('C','全體型物理傷害',1,'%',step(1)),
    at('B','全種族物理傷害',10,'%'),at('B','全種族物理傷害',1,'%',step(1)),
    at('B',crit,10,'%'),at('B',crit,1,'%',step(1)),at('A','P.ATK',2,'%',step(1))
  ]];
  const legacyIds = {'fortress-spirit':'69955','fortress-bulwark':'69956','air-steel':'69965'};
  const magic = '全屬性魔法傷害';
  enchants['69955'] = ['要塞靈能之力',[
    base(crit,10,'%'),base(magic,10,'%'),at('','S.MATK',1,'',step(1)),at('',magic,1,'%',step(1)),
    at('D',delay,-25,'%'),
    ...[magic,'屬性魔物魔法'].flatMap(name=>[at('C',name,10,'%'),at('C',name,1,'%',step(1))]),
    ...['全種族魔法傷害',crit].flatMap(name=>[at('B',name,10,'%'),at('B',name,1,'%',step(1))]),
    at('A','S.MATK',2,'%',step(1))
  ]];
  enchants['69956'] = ['要塞壁壘之力',[
    base('MHP',10,'%'),base('H.PLUS',15),base('治癒量',10,'%'),base('RES',10),base('MRES',10),
    at('','MHP',2,'%',step(1)),at('','治癒量',1,'%',step(1)),at('','RES',1,'',step(1)),at('','MRES',1,'',step(1)),
    at('D',delay,-25,'%'),
    ...['全體型傷害抗性','全階級傷害抗性'].map(name=>at('C',name,1,'%',step(1))),
    ...['全種族傷害抗性','全屬性傷害抗性'].map(name=>at('B',name,1,'%',step(1))),
    at('A','魔法免疫（含治癒術）',100,'%',min(20))
  ]];
  const dispel = '受物理／魔法攻擊時魔法效果解除 Lv.5 觸發機率';
  enchants['69965'] = ['空中鋼魂 Lv.3',[
    base(cast,-0.5,'秒'),at('D','MHP',2500,'',step(1)),
    at('C','擊退免疫',100,'%'),at('C','MHP',6,'%',step(1)),
    at('B',taken,-10,'%'),at('B',taken,-1,'%',step(2)),
    at('A',dispel,5,'%'),at('A',dispel,1,'%',step(2))
  ]];

  for(const [kind,attack,trait,damage,airId,nightId] of [
    ['怒焰','ATK','P.ATK','物理','69963',69898],
    ['秘典','MATK','S.MATK','魔法','69964',69903]
  ]){
    const boss = '對首領類魔物的'+damage+'攻擊增加';
    enchants[airId] = ['空中'+kind+' Lv.3',[
      base(cast,-0.3,'秒'),at('D',attack,20,'',step(1)),at('C','ASPD',3),at('C',boss,4,'%',step(2)),
      at('B',trait,4,'',step(2)),at('A',critFinal,1,'%',step(2))
    ]];
    for(const [index,[attackBase,attackD,attackStep,bossBase,bonus,traitBase,critical]] of [
      [20,30,2,3,1,2,5],[30,40,3,5,1,3,6],[35,50,4,7,1,3,7],
      [45,60,7,9,2,4,8],[55,80,9,11,3,5,9]
    ].entries()){
      const level = index+1;
      const bonusRefine = level<=2 ? min(20) : level===3 ? min(10) : step(10);
      enchants[String(nightId+index)] = ['冥夜'+kind+' Lv.'+level,[
        base(cast,-0.3,'秒'),base(attack,attackBase),at('D',attack,attackD),
        at('D',attack,20,'',step(1)),at('D',attack,attackStep,'',step(2)),
        at('C',boss,bossBase,'%'),at('C',boss,4,'%',step(2)),at('C',boss,bonus,'%',bonusRefine),
        at('B',trait,traitBase),at('B',trait,4,'',step(2)),at('B',trait,bonus,'',bonusRefine),
        at('A',critFinal,critical,'%'),at('A',critFinal,1,'%',step(2)),at('A',critFinal,level,'%',min(20))
      ]];
    }
  }

  for(const [index,[hp,hpD,hpStep,hpC,hpCStep,element,elementBonus,dispel]] of [
    [3000,6000,600,10,1,12,1,7],[4000,8000,800,20,2,13,2,9],[5000,10000,1000,30,3,14,2,11],
    [7000,14000,1400,40,3,15,3,3],[9000,18000,1800,40,4,16,4,5]
  ].entries()){
    const advanced = index>=3;
    const dispelEffect = '受物理／魔法攻擊時'+(advanced ? '解除' : '魔法效果解除')+' Lv.5 觸發機率';
    enchants[String(69908+index)] = ['冥夜鋼魂 Lv.'+(index+1),[
      base(cast,-0.5,'秒'),base('MHP',hp),at('D','MHP',hpD),at('D','MHP',2500,'',step(1)),at('D','MHP',hpStep,'',step(2)),
      at('C','免疫擊退',null),at('C','MHP',hpC,'%'),at('C','MHP',6,'%',step(1)),at('C','MHP',hpCStep,'%',step(2)),
      at('B',taken,-element,'%'),at('B',taken,-1,'%',step(2)),at('B',taken,-elementBonus,'%',step(10)),
      at('A',dispelEffect,dispel,'%'),at('A',dispelEffect,1,'%',step(advanced ? 4 : 2))
    ]];
  }

  for(const [type,trait,damage,id,baseDamage,cBonuses] of [
    ['鬥魂','P.ATK','物理',69889,range,['全階級物理傷害','全體型物理傷害']],
    ['靈能','S.MATK','魔法',69892,'全屬性魔法傷害',['全屬性魔法傷害','屬性魔物魔法']]
  ]){
    const race = '全種族'+damage+'傷害';
    for(const [index,[power,traitBase,delayValue,stepBonus,traitPercent]] of [
      [12,10,25,3,4],[14,15,27,5,6],[16,20,30,7,10]
    ].entries()){
      enchants[String(id+index)] = ['死神'+type+'之力 Lv.'+(index+1),[
        base(crit,power,'%'),base(baseDamage,power,'%'),base(trait,traitBase),
        at('',trait,1,'',step(1)),at('',baseDamage,1,'%',step(1)),at('D',delay,-delayValue,'%'),
        ...cBonuses.flatMap(name=>[at('C',name,power,'%'),at('C',name,1,'%',step(1))]),
        at('B',race,power,'%'),at('B',crit,power,'%'),at('B',race,1,'%',step(1)),at('B',crit,1,'%',step(1)),
        at('B',trait,stepBonus,'',step(10)),at('A',trait,traitPercent,'%'),at('A',trait,2,'%',step(1)),
        at('A',trait,index===1 ? 2 : 1,'%',step(index===2 ? 2 : 5))
      ]];
    }
  }

  for(const [index,[hp,res,delayValue,resistance,hpStep,resStep]] of [
    [12,20,25,2,1,3],[14,25,27,4,2,5],[16,30,30,6,3,7]
  ].entries()){
    enchants[String(69895+index)] = ['死神壁壘之力 Lv.'+(index+1),[
      base('MHP',hp,'%'),base('H.PLUS',15),base('治癒量',hp,'%'),base('RES',res),base('MRES',res),
      at('','MHP',2,'%',step(1)),at('','治癒量',1,'%',step(1)),at('','RES',1,'',step(1)),at('','MRES',1,'',step(1)),
      at('D',delay,-delayValue,'%'),at('C','MHP',hpStep,'%'),at('C','MHP',hpStep,'%',step(10)),at('C','治癒量',1,'%',step(10)),
      ...['全體型傷害抗性','全階級傷害抗性'].flatMap(name=>[at('C',name,resistance,'%'),at('C',name,1,'%',step(1))]),
      ...['全種族傷害抗性','全屬性傷害抗性'].flatMap(name=>[at('B',name,resistance,'%'),at('B',name,1,'%',step(1))]),
      at('B','RES',resStep,'',step(10)),at('B','MRES',resStep,'',step(10)),
      at('A','免疫被施放任何魔法（包含治癒術）',null,'',min(20))
    ]];
  }

  const items = {
    '空中要塞護身符':{
      3:['69954','69955','69956'],4:['69963','69964','69965']
    },
    '拜歐斯護身符':{
      3:Array.from({length:9},(_,index)=>String(69889+index)),
      4:Array.from({length:15},(_,index)=>String(69898+index))
    }
  };
  return {maximumRefine,grades,items,enchants,legacyIds};
})();
