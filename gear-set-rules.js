// Set bonuses come from data/twro-equipment-descriptions.json and life-cycle-equipment.js.
// Each rule has one owner for calculation, even if several slots carry the same card.
const StarroGearSets = (() => {
  'use strict';

  function create(reference,life){
    const byItem = new Map();
    const all = [];
    const name = id=>reference.cards[id]?.[0] || reference.gear[id]?.[0] || life.gear[id]?.[0];
    const alternatives = (label,ids)=>({label,ids});
    function add(parts,effects,{notes=[],source,ownerOnly=false}={}){
      const pieces = parts.map(part=>typeof part==='object' ? part : {label:name(part),ids:[String(part)]});
      const title = pieces.map(part=>part.label).join(' ＋ ');
      const set = {pieces,title,effects,notes,source:source || '套裝 '+title};
      all.push(set);
      // Many different job-specific boots use the same cape. List only the selected boot.
      for(const part of ownerOnly ? pieces.slice(0,1) : pieces){
        for(const id of part.ids){
          if(!byItem.has(id))byItem.set(id,[]);
          byItem.get(id).push(set);
        }
      }
    }

    const confessionRefine = {step:1,refineSlot:'武器'};
    add([410544,alternatives('懺悔武器系列',reference.families['懺悔'])],[
      ['全屬性',15,''],['全特殊屬性',15,''],
      ['全體型物理傷害',10,'%',confessionRefine],['全體型魔法傷害',10,'%',confessionRefine]
    ]);

    // The two generations of weapons have different item IDs. 黯淡冰晶 is not 冰晶.
    const ice = alternatives('冰晶武器',[
      '500049','500050','510061','510062','520017','530025','540049','550069','550070',
      '560032','570029','580030','590038','590039','600027','610037','620017','630018',
      '640033','650025','700052','800014','810010','820008','830013','840009'
    ]);
    for(const [hat,stat,bonus] of [[400105,'ATK','近距離物理傷害'],[400106,'MATK','全屬性魔法傷害'],[400107,'ATK','遠距離物理傷害']]){
      const perWeapon = {step:3,refineSlot:'武器'};
      add([hat,ice],[[stat,5,'%'],[stat,50,''],['攻擊後延遲',-4,'%',perWeapon],[bonus,5,'%',perWeapon]]);
    }
    add([480471,alternatives('凱薩系列鎧甲-LT',reference.families['凱薩'])],[
      ['變動詠唱',-15,'%',{grade:'D',gradeSlot:'鎧甲'}],['MHP',5,'%',{grade:'C',gradeSlot:'鎧甲'}],
      ['MHP',2500,'',{grade:'C',gradeSlot:'鎧甲'}],['攻擊後延遲',-15,'%',{grade:'B',gradeSlot:'鎧甲'}],
      ['固定詠唱',-0.3,'秒',{grade:'A',gradeSlot:'鎧甲'}]
    ]);
    add([480146,450200,470109],[['近距離物理傷害',5,'%'],['變動詠唱',-5,'%']]);
    add([480147,450202,470110],[['全屬性魔法傷害',5,'%'],['變動詠唱',-5,'%']]);
    add([400368,420186],[['P.ATK',5,''],['S.MATK',5,'']],{notes:['擊殺魔物獲得經驗值 +10%。']});
    add([400368,490443],[['ATK',10,'',{step:1,refineSlot:'頭上'}],['MATK',10,'',{step:1,refineSlot:'頭上'}],
      ['擊殺經驗值',1,'%',{step:2,refineSlot:'頭上'}],['掉寶率',1,'%',{step:2,refineSlot:'頭上'}]]);

    const nebula = [
      ['星雲威力鎧甲',['ATK',5,'%'],['P.ATK',2,'']],['星雲耐力鎧甲',['MHP',5,'%'],['RES',3,'']],
      ['星雲專注外套',['ASPD',1,''],['CRI',7,'']],['星雲創造外套',['爆擊傷害',5,'%'],['P.ATK',2,'']],
      ['星雲咒術長袍',['全屬性魔法傷害',5,'%'],['S.MATK',2,'']],['星雲智慧長袍',['治癒量',10,'%'],['H.PLUS',2,'']]
    ];
    nebula.forEach(([label,...effects],i)=>add([490132+i,alternatives(label,[String(450169+i)])],effects));
    for(let i=0;i<4;i++){
      const cape = String(480349+i), badge = String(490483+i);
      const set = life.capeBadgeSet(cape,badge);
      add([badge,cape],set.effects,{source:'飾品搭配 '+set.label});
    }
    for(const boot of Object.values(life.boots)){
      for(const set of life.bootSets(boot)){
        add([boot.id,...set.items],set.effects,{source:'戰靴搭配 '+set.label,ownerOnly:true});
      }
    }

    add([300192,300193],[['P.ATK',3,''],['S.MATK',3,''],['技能後延遲',-10,'%']]);
    add([300424,300308],[['全屬性魔法傷害',5,'%']]);
    add([300422,300310],[['近距離物理傷害',5,'%']]);
    add([300426,300310],[['遠距離物理傷害',5,'%']]);
    add([300308,27331],[['MATK',3,'%']]);
    add([300310,27333],[['ATK',3,'%']]);
    add([27331,27196],[['技能後延遲',-3,'%']]);
    add([27333,27197],[['ATK',5,'%']]);
    const guards = alternatives('耶斯可普斯守衛卡片或耶斯可普斯巫師卡片',['300524','300525']);
    for(const [id,range] of [[300515,'近距離'],[300517,'遠距離']]){
      add([id,guards],[[range+'物理傷害',15,'%'],['屬性魔物物理',15,'%']]);
    }
    for(const id of [300521,300522]){
      add([id,300529],[reference.inquisitorMagic(id,15),['屬性魔物魔法',15,'%']]);
    }
    add([300447,300449],[['遠距離物理傷害',8,'%']]);
    for(const [left,right,percent] of [[300527,300526,12],[300650,300653,10],[300651,300654,10]]){
      add([left,right],[['C.RATE',2,''],['爆擊傷害',percent,'%']]);
    }

    for(const rule of reference.extraSets || [])add(...rule);

    function match(equipped){
      const candidates = new Set();
      for(const id of equipped.keys())for(const rule of byItem.get(id)||[])candidates.add(rule);
      return Array.from(candidates,rule=>{
        const members = [], missing = [];
        for(const piece of rule.pieces){
          const id = piece.ids.find(id=>equipped.has(id));
          if(id)members.push(id);
          else missing.push(piece.label);
        }
        const owner = equipped.get(members[0]);
        return {...rule,owner,members,missing};
      });
    }
    return {byItem,match,all};
  }
  return {create};
})();
if(typeof module!=='undefined' && module.exports)module.exports=StarroGearSets;
