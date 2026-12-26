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

  // 深淵龍影之力 68651、凱薩星辰之力 67485。詞條鍵區分固定值及百分比。
  const armorElement = ['無','水','地','火','風','毒','聖','暗','念','不死'].map(
    element=>['鎧甲賦予'+element+'屬性',null,null,'','防具屬性，不改變攻擊屬性']);
  const armorOffense = kaiser => [
    ...ranged(['ATK','MATK'],kaiser?70:50,kaiser?120:150),
    ...ranged(['ATK','MATK'],kaiser?12:10,kaiser?15:35,'%'),
    ['CRI',kaiser?5:10,kaiser?15:30,''],['FLEE',10,kaiser?40:50,''],
    ...ranged(['MHP','MSP'],10,kaiser?20:30,'%'),['ASPD',1,kaiser?2:3,''],
    ['攻擊後延遲',10,kaiser?15:30,'%','減少'],
    ...ranged(['爆擊傷害','遠距離物理傷害','近距離物理傷害'],kaiser?15:10,kaiser?20:35,'%'),
    ['恢復量',10,20,'%'],['技能後延遲',kaiser?3:10,kaiser?8:20,'%','減少']
  ];
  return {
    frontMid:[attack,headCast,traits,attackPoints,[...target,...ranged(['對首領類魔物的物理攻擊增加','對首領類魔物的魔法攻擊增加'],5,35,'%')]],
    frontLow:[attack,headCast,armor,attackPoints,[...target,...ranged(['對全體型魔物的物理攻擊增加','對全體型魔物的魔法攻擊增加'],5,35,'%')]],
    frontArmor:[armorOffense(true),armorOffense(true),[
      ...['物理','魔法'].flatMap(type=>ranged(['對一般階級對象的'+type+'傷害','對首領類魔物的'+type+'攻擊增加'],10,20,'%')),
      ...['物理','魔法'].flatMap(type=>ranged(['無視一般階級的'+type+'防禦','無視首領階級的'+type+'防禦'],15,25,'%')),
      ...armorElement
    ]],
    dragonArmor:[armorOffense(false),armorElement,[
      ...ranged(['對全種族魔物的物理攻擊增加','對全種族魔物的魔法攻擊增加'],10,35,'%'),
      ...ranged(['全種族傷害抗性','全階級傷害抗性','全體型傷害抗性','全屬性傷害抗性'],1,15,'%'),
      ['受到近距離物理傷害',1,15,'%','減少'],['受到遠距離攻擊的傷害',1,15,'%','減少']
    ]],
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
