/* Affix names and ranges shared by equipment identification and damage loadouts. */
const STARRO_EQUIPMENT_AFFIXES = (() => {
  const ranged = (names,min,max,unit='') => names.map(name => [name,min,max,unit]);
  const attack = ranged(['ATK','MATK'],10,150);
  const cast = [['技能後延遲',1,20,'%','減少'],['變動施法時間',1,20,'%','減少'],['ASPD',1,1,'']];
  const headCast = [...cast,['固定詠唱',10,200,'毫秒','減少']];
  const traits = ranged(['POW','SPL','STA','WIS','CON','CRT'],1,5);
  const attackPoints = ranged(['P.ATK','S.MATK','C.RATE'],1,10);
  const armor = [['ATK',5,15,''],['MATK',5,15,''],['DEF',10,100,''],['MDEF',5,25,''],['完全迴避',5,25,''],['CRI',10,50,'']];
  const target = ranged(['對種族魔物的物理攻擊增加','對種族魔物的魔法攻擊增加',
    '對屬性魔物的物理攻擊增加','對屬性魔物的魔法攻擊增加'],5,35,'%');
  const final = ['全技能最終傷害',1,30,'%'];

  return {
    frontMid:[attack,headCast,traits,attackPoints,[...target,...ranged(['對首領類魔物的物理攻擊增加','對首領類魔物的魔法攻擊增加'],5,35,'%')]],
    frontLow:[attack,headCast,armor,attackPoints,[...target,...ranged(['對全體型魔物的物理攻擊增加','對全體型魔物的魔法攻擊增加'],5,35,'%')]],
    frontArmor:[[['ATK',81,81,'']],[['遠距離物理傷害',15,15,'%']]],
    frontCape:[[['DEF',2,2,'']],[['爆擊傷害',1,1,'%']],[['受到遠距離攻擊的傷害',7,7,'%','減少']],[['RES',12,12,'']]],
    frontShoes:[[...attack,['SPL',3,3,'']],[...headCast,['ATK',73,73,'']],armor,attackPoints,[...ranged(['POW','SPL','CON'],5,50),...ranged(['P.ATK','S.MATK','C.RATE'],1,30,'%')]],
    frontAccessory:[attack,cast,traits,attackPoints,ranged(['對種族物理攻擊','對種族魔法攻擊','對屬性物理攻擊',
      '對屬性魔法攻擊','全屬性物理攻擊','全屬性魔法攻擊'],5,35,'%')],
    basicWeapon:[
      [...ranged(['ATK','MATK'],50,200),['CRI',1,15,''],['ASPD',1,2,''],...ranged(['MHP','MSP'],1,15,'%')],
      ranged(['遠距離攻擊增加','近距離物理傷害','全屬性魔法攻擊力','ATK','MATK'],1,30,'%'),
      [...ranged(['對全種族魔物的物理攻擊增加','對全種族魔物的魔法攻擊增加',
        '對全體型魔物的物理攻擊增加','對全體型魔物的魔法攻擊增加'],1,30,'%'),
        ['技能後延遲',1,10,'%','減少'],['爆擊傷害',1,30,'%'],['刪除對武器大小的懲罰',null,null,'']]
    ],
    frontWeapon:[
      [['SCR',5,15,''],...ranged(['ATK','MATK'],50,250),['CRI',5,20,''],['ASPD',1,3,''],
        ...ranged(['MHP','MSP'],1,20,'%'),...ranged(['對所有種族攻擊的抗性','對所有階級攻擊的抗性','對所有體型攻擊的抗性'],1,5,'%')],
      [['P.ATK',1,15,''],['S.MATK',1,15,''],['C.RATE',1,10,''],...ranged(['RES','MRES','H.PLUS'],1,15)],
      ranged(['對首領類魔物的物理攻擊增加','對首領類魔物的魔法攻擊增加','對生命體型魔物的物理攻擊增加',
        '對生命體型魔物的魔法攻擊增加','對全體型魔物的物理攻擊增加','對全體型魔物的魔法攻擊增加',
        '對全種族魔物的物理攻擊增加','對全種族魔物的魔法攻擊增加','必殺技傷害增加'],1,35,'%'),
      [final],[final]
    ]
  };
})();
