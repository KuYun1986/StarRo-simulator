/* Auction needle options shared by the simulator, admin editor, and costume loadout. */
const STARRO_AUCTION_NEEDLE = (() => {
  const specialMagic = '免疫魔法效果解除';
  const specialBuff = '死亡時身上的技能BUFF效果不會被清除';
  const specials = [specialMagic,specialBuff];
  const oldMagic = '無視魔法效果解除';
  const normalizeName = name => name===oldMagic ? specialMagic : name;
  const defaults = [
    [
      ["STR",1,10,""],["AGI",1,10,""],["VIT",1,10,""],["INT",1,10,""],["DEX",1,10,""],["LUK",1,10,""],
      ["MHP",5,25,"%"],["MSP",5,25,"%"],["ATK",5,15,"%"],["MATK",5,15,"%"],
      ["DEF",5,50,""],["MDEF",5,50,""],["CRI",1,30,""],["完全迴避",1,10,""],
      ["遠距離攻擊增加",5,25,"%"],["近距離物理傷害增加",5,25,"%"],["全屬性魔法傷害增加",5,25,"%"],
      ["武器不可破壞",null,null,""],["鎧甲不可破壞",null,null,""],["刪除對武器大小的懲罰",null,null,""],["不會被擊退",null,null,""],
      ["首領類怪物的物理防禦忽視",35,65,"%"],["首領類怪物的魔法防禦忽視",35,65,"%"]
    ],
    [
      ["POW",1,10,""],["SPL",1,10,""],["STA",1,10,""],["WIS",1,10,""],["CON",1,10,""],["CRT",1,10,""],
      ["P.ATK",1,10,""],["S.MATK",1,10,""],["H.PLUS",1,10,""],["C.RATE",1,10,""],
      ["受到遠距離攻擊傷害減少",1,5,"%"],["受到近距離物理傷害減少",1,5,"%"],["對所有屬性攻擊的抗性",1,5,"%"],
      ["變動施法時間減少",5,25,"%"],["技能的後延遲減少",5,25,"%"],
      ["對首領類魔物的物理攻擊增加",1,15,"%"],["對首領類魔物的魔法攻擊增加",1,15,"%"],
      ["對全體型魔物的物理攻擊增加",1,15,"%"],["對全體型魔物的魔法攻擊增加",1,15,"%"],
      ["對屬性魔物的物理攻擊增加",1,15,"%"],["對屬性魔物的魔法攻擊增加",1,15,"%"],
      ["對種族魔物的物理攻擊增加",1,15,"%"],["對種族魔物的魔法攻擊增加",1,15,"%"],
      ["對所有種族攻擊的抗性",1,5,"%"],["對所有階級攻擊的抗性",1,5,"%"],["對所有體型攻擊的抗性",1,5,"%"],
      ["減少物理反射傷害",15,65,"%"],["減少魔法反射傷害",15,65,"%"],
      ["無視所有種族物理抗性",25,65,"%"],["無視所有種族魔法抗性",25,65,"%"]
    ].map((row,index) => [...row,index<15 ? 2 : 1]),
    [
      ["對首領類魔物的物理攻擊增加",1,15,"%",30],
      ["對首領類魔物的魔法攻擊增加",1,15,"%",30],
      ["對全體型魔物的物理攻擊增加",1,15,"%",30],
      ["對全體型魔物的魔法攻擊增加",1,15,"%",30],
      ["對屬性魔物的物理攻擊增加",1,15,"%",30],
      ["對屬性魔物的魔法攻擊增加",1,15,"%",30],
      ["對種族魔物的物理攻擊增加",1,15,"%",30],
      ["對種族魔物的魔法攻擊增加",1,15,"%",30],
      ["全屬性增加",1,10,"",30],
      ["全特殊屬性增加",1,5,"",30],
      ["移動速度",25,65,"%",30],
      ["誘導攻擊",10,30,"%",30],
      ["反射單體魔法機率",10,50,"%",30],
      ["減少物理反射傷害",15,65,"%",20],
      ["減少魔法反射傷害",15,65,"%",20],
      ["掉落率",1,10,"%",30],
      ["技能冷卻時間減少",1,3,"0.1秒",10],
      ["雜物掉落量增加",1,2,"",4],
      ["精煉成功率增加",1,3,"%",6],
      ["升階成功率增加",1,5,"%",10],
      ["ASPD上限增加",1,2,"",6],
      ["抗性/減傷類效果上限",1,9,"%（不可疊加）",6],
      [specialMagic,null,null,"",1],
      [specialBuff,null,null,"",1]
    ]
  ];

  const legacyMinimums = {'移動速度':5,'誘導攻擊':0,'減少物理反射傷害':5,'減少魔法反射傷害':5};
  const byName = defaults.map(rows => new Map(rows.map(row => [row[0],row])));

  function pool(slot, config = {}){
    const configured = config?.['pool'+slot];
    const standard = defaults[slot-1];
    if(!Array.isArray(configured) || !configured.length)return standard;
    const rows = configured.filter(row => Array.isArray(row) && typeof row[0]==='string' && row[0] &&
      (row[1]===null || (Number.isFinite(row[1]) && Number.isFinite(row[2]) && row[1]<=row[2])));
    if(!rows.length)return standard;
    if(slot!==3)return rows;
    const isLegacyDefault = rows.length===standard.length-specials.length && new Set(rows.map(row=>row[0])).size===rows.length &&
      rows.every(([name,min,max,unit,...extra])=>{
        const known = byName[slot-1].get(name);
        return known && !specials.includes(name) && !extra.length && min===(legacyMinimums[name]??known[1]) && max===known[2] && unit===known[3];
      });
    if(isLegacyDefault)return standard;
    const normalized = rows.map(([name,...rest])=>[normalizeName(name),...rest]);
    return [...normalized,...standard.filter(([name])=>specials.includes(name) && !normalized.some(row=>row[0]===name))];
  }

  function specialOverrides(config){
    const {specialMagicRate,specialBuffRate} = config;
    if(!config.weightedPools && specialMagicRate===0.1 && specialBuffRate===0.1)return new Map();
    return new Map([[specialMagic,specialMagicRate],[specialBuff,specialBuffRate]].filter(([,rate])=>Number.isFinite(rate) && rate>=0 && rate<=100));
  }

  function distribution(slot,config){
    let entries = pool(slot,config).map(row=>{
      const weight = row[5] ?? (typeof row[4]==='number' ? row[4] : byName[slot-1].get(row[0])?.[4] ?? 1);
      return {row,weight:Number.isFinite(weight) && weight>=0 ? weight : 1};
    });
    if(!entries.some(({weight})=>weight>0))entries = defaults[slot-1].map(row=>({row,weight:row[4]??1}));
    const overrides = slot===3 ? specialOverrides(config) : new Map();
    if(overrides.size){
      const fixed = [...overrides.values()].reduce((sum,value)=>sum+value,0);
      const remainingWeight = entries.reduce((sum,{row,weight})=>sum+(overrides.has(row[0])?0:weight),0);
      const scale = remainingWeight ? Math.max(0,100-fixed)/remainingWeight : 0;
      entries = entries.map(({row,weight})=>({row,weight:overrides.get(row[0])??weight*scale}));
    }
    if(!entries.some(({weight})=>weight>0))entries = defaults[slot-1].filter(([name])=>!specials.includes(name)).map(row=>({row,weight:row[4]??1}));
    const total = entries.reduce((sum,{weight})=>sum+weight,0);
    return {entries,total};
  }

  function model(config = {}){
    const chances = [1,(config.secondRate??50)/100,(config.thirdRate??10)/100]
      .map(chance=>Math.max(0,Math.min(1,chance)));
    const pools = chances.map((chance,index)=>({chance,...distribution(index+1,config)}));
    const third = pools[2];
    const specialWeight = third.entries.reduce((sum,{row,weight})=>sum+(specials.includes(row[0])?weight:0),0);
    return {pools,specialChance:third.total ? chances[1]*chances[2]*specialWeight/third.total : 0};
  }

  function roll({pools},random = Math.random){
    const result = [];
    for(const {chance,entries,total} of pools){
      if(!total || (chance<1 && random()>=chance))break;
      let position = random()*total;
      const {row} = entries.find(({weight})=>(position-=weight)<0) ?? entries.findLast(({weight})=>weight>0);
      const [name,min,max,unit] = row;
      const value = min===null ? null : min+Math.floor(random()*(max-min+1));
      result.push({name,value,unit});
    }
    return result;
  }

  return {defaults,pool,model,roll,specialMagic,specialBuff,specialOverrides,normalizeName};
})();

if(typeof module!=='undefined' && module.exports)module.exports = STARRO_AUCTION_NEEDLE;
