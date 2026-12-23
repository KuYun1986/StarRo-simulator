/* StarRO pet equipment simulator pools transcribed from the three in-game panels. */
const STARRO_PET_AFFIXES = (() => {
  const kinds = [
    '對首領類魔物的物理攻擊增加','對首領類魔物的魔法攻擊增加',
    '對全體型魔物的物理攻擊增加','對全體型魔物的魔法攻擊增加',
    '對全屬性魔物的物理攻擊增加','對全屬性魔物的魔法攻擊增加',
    '對全種族魔物的物理攻擊增加','對全種族魔物的魔法攻擊增加'
  ];
  const reflect = [
    '減少物理反射傷害（反射盾及極限痛苦）','減少魔法反射傷害（反射盾及極限痛苦）'
  ];
  const immunityNames = ['免疫曼陀羅魔花的尖叫效果','免疫魔力凍結效果','免疫地獄之權能效果'];
  const first = [
    ...['STR','AGI','VIT','INT','DEX','LUK'].map(name => [name,1,30,'',1]),
    ...['MHP','MSP','ATK','MATK'].map(name => [name,1,30,'%',1]),
    ...['DEF','MDEF','CRI'].map(name => [name,1,50,'',1]),
    ['完全迴避',1,10,'',1],
    ...['遠距離攻擊增加','近距離物理傷害增加','全屬性魔法攻擊力'].map(name => [name,1,30,'%',1]),
    ...['武器不可破壞','鎧甲不可破壞','刪除對武器大小的懲罰','不會被擊退'].map(name => [name,null,null,'',1]),
    ['首領類怪物的物理防禦率忽視',35,65,'%',1],
    ['首領類怪物的魔法防禦率忽視',35,65,'%',1]
  ];
  const second = [
    ...['POW','SPL','STA','WIS','CON','CRT'].map(name => [name,1,15,'',2]),
    ...['P.ATK','S.MATK','H.PLUS','C.RATE'].map(name => [name,1,10,'',2]),
    ...['受到遠距離攻擊減少','受到近距離物理傷害減少','對所有屬性攻擊的抗性'].map(name => [name,1,10,'%',2]),
    ['變動施法時間減少',5,25,'%',2],
    ['技能的後延遲減少',5,25,'%',2],
    ...kinds.map(name => [name,1,15,'%',1]),
    ...['對所有種族攻擊的抗性','對所有階級攻擊的抗性','對所有體型攻擊的抗性'].map(name => [name,1,10,'%',1]),
    ...reflect.map(name => [name,15,65,'%',1]),
    ['無視所有種族物理抗性',25,65,'%',1],
    ['無視所有種族魔法抗性',25,65,'%',1]
  ];
  const third = [
    ...kinds.map(name => [name,1,15,'%',15]),
    ['全屬性增加',1,10,'',15],
    ['全特殊屬性增加',1,5,'',15],
    ['移動速度',25,65,'%',15],
    ['誘導攻擊',10,30,'%',15],
    ...reflect.map(name => [name,15,65,'%',5]),
    ['掉落率',1,10,'%',15],
    ['技能冷卻時間減少',100,300,'ms',2],
    ['雜物掉落量增加',1,2,'',5],
    ['升階成功率增加',1,5,'%',5],
    ['ASPD最大值',1,2,'',2],
    ['抗性上限',1,9,'（不可疊加）',2],
    ...immunityNames.map(name => [name,null,null,'',3])
  ];

  const pools = [
    {chance:1,rows:first},
    {chance:0.51,rows:second},
    {chance:0.11,rows:third}
  ].map(pool => ({...pool,totalWeight:pool.rows.reduce((sum,row) => sum+row[4],0)}));
  const thirdChance = pools.reduce((chance,pool) => chance*pool.chance,1);
  const immunityTargets = pools[2].rows.flatMap(([name,,,,weight],index) =>
    immunityNames.includes(name) ? [{name,index,probability:thirdChance*weight/pools[2].totalWeight}] : []
  );
  const anyImmunityProbability = immunityTargets.reduce((sum,target) => sum+target.probability,0);

  function roll(random = Math.random){
    const result = [];
    for(const {chance,rows,totalWeight} of pools){
      if(chance < 1 && random() >= chance)break;
      let position = random()*totalWeight;
      const index = rows.findIndex(row => (position -= row[4]) < 0);
      const [name,min,max,unit] = rows[index];
      const value = min === null ? null : min+Math.floor(random()*(max-min+1));
      result.push({index,name,value,unit});
    }
    return result;
  }

  return {pools,roll,immunityTargets,anyImmunityProbability};
})();

if(typeof module !== 'undefined' && module.exports)module.exports = STARRO_PET_AFFIXES;
