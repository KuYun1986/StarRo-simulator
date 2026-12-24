/* Shadow groups share the same slot order in the selector and the 古雲 recommendations. */
const STARRO_DAMAGE_SHADOW_PRESETS = (() => {
  const slots = ['影子鎧甲','影子手套','影子盾牌','影子鞋子','影子耳環','影子墜子'];
  const names = ['鎧甲','手套','盾牌','戰靴','耳環','墜子'];
  const jobNames = {
    '天籟頌者':'天籟頌者&樂之舞靈',
    '樂之舞靈':'天籟頌者&樂之舞靈',
    '月影忍者/疾風忍者':'疾風忍者&流浪忍者'
  };
  const masterHands = [{name:'影子大師手套',id:'24792'},{name:'影子大師神盾',id:'24793'}];
  const basicHands = [{name:'影子純淨手套',id:'24880'},{name:'影子純淨神盾'}];
  const middleHands = [{name:'影子純淨聖潔手套',id:'24882'},{name:'影子清澈神盾',id:'1270047'}];

  function master(job=''){
    const jobName = jobNames[job] || job;
    return slots.map((slot,index)=>{
      if(index===1 || index===2)return {...masterHands[index-1],refine:10};
      const name = '影子'+jobName+names[index];
      const entry = Object.entries(STARRO_SHADOW_ENCHANTS.gear).find(([,row])=>row[0]===name && row[1]===slot);
      return {name:entry ? name : '影子大師'+names[index],id:entry?.[0],refine:10};
    });
  }

  function mineral(mode,level,middle=false,topCrystal=false){
    const magic = mode==='magic';
    const prefix = magic ? '真魔力礦石' : '神力猛瑪之力';
    const ids = magic ? ['24675','24676','24677','24678'] : ['24679','24680','24681','24682'];
    const crystal = [magic ? '元素魔法' : '元素物理',level];
    const set = ids.map((id,index)=>({name:'影子'+prefix+['鎧甲','戰靴','耳環','墜子'][index],id,refine:10,crystal}));
    const hands = (middle ? middleHands : basicHands).map(item=>({...item,refine:10,crystal:topCrystal ? ['暴傷',10] : crystal}));
    return [set[0],...hands,...set.slice(1)];
  }

  function huajin(mode){
    const ids = ['1270017','1270018','1270019','1270020','1270021','1270022'];
    const names = ['鎧甲','手套','神盾','戰靴','耳環','墜子'];
    const magic = mode==='magic';
    const enchants = [magic ? '魔法範圍終傷' : '對全階級終傷','對全屬性終傷','對全體型終傷','對全種族終傷',
      magic ? '技能傷害' : '物理範圍終傷','技能終傷（乘算）'];
    return ids.map((id,index) => ({
      name:'(JRO)華麗金屬'+names[index], id, refine:10, grade:'S',
      crystal:[index===5 ? '特殊暴傷' : '暴傷',10],
      affix:index>=4 ? ['全技能傷害',15] : null,
      enchants:[enchants[index]]
    }));
  }

  function select(tier,mode,job){
    if(tier==='master')return master(job);
    if(tier==='advanced')return huajin(mode);
    return mineral(mode,tier==='middle' ? 6 : 4,tier==='middle');
  }

  return {master,mineral,huajin,select};
})();

const STARRO_DAMAGE_HEADGEAR_PRESETS = {
  ghost:{head:{name:'新浪潮墨鏡 [1]',id:'19181'},lower:{name:'幽魅火球',id:'420199'}},
  scarf:{head:{name:'眼鏡 [1]',id:'2204',card:'4148'},lower:{name:'暴徒領巾-LT',id:'420425'}},
  magicStar:{head:{name:'魔力之星-LT [1]',id:'410256'},lower:{name:'魔力星陣-LT',id:'420301'}},
  morroc:{
    head:{name:'古代夢羅克貴族首飾 [1]',id:'410254',card:'4148'},
    lower:{name:'魔王夢羅克的忠誠僕人',id:'420236'},
    other:{
      鞋子:{name:'霸肋門德火焰符文戰靴',id:'470109',card:'27321'},
      飾品左:{name:'六彩寶石戒指 [1]',id:'490719',card:'27323'},
      飾品右:{name:'21週年回憶錄 [1]',id:'490443',card:'27322'}
    }
  }
};

const STARRO_DAMAGE_STAT_TARGETS = {
  magic:[
    {basic:[['VIT',90],['AGI',65],['LUK',65],['STR',20]],trait:[['SPL',108],['CON',90],['WIS',72],['CRT',60]]},
    {basic:[['VIT',90],['AGI',70],['LUK',65],['STR',25]],trait:[['SPL',110],['CON',100],['WIS',60],['CRT',60]]},
    {basic:[['AGI',82],['VIT',78],['LUK',66],['STR',30]],trait:[['SPL',110],['CON',110],['WIS',60],['CRT',50]]},
    {basic:[['VIT',95],['LUK',75],['AGI',55],['STR',30]],trait:[['SPL',110],['CON',110],['CRT',80],['WIS',30]]},
    {basic:[['VIT',90],['LUK',85],['AGI',55],['STR',30]],trait:[['SPL',110],['CON',110],['CRT',110]]}
  ],
  melee:[
    {basic:[['STR',90],['VIT',75],['AGI',60],['LUK',50]],trait:[['POW',108],['CON',90],['CRT',90],['STA',42]]},
    {basic:[['STR',95],['VIT',70],['AGI',55],['LUK',55]],trait:[['POW',110],['CON',100],['CRT',90],['STA',30]]},
    {basic:[['STR',100],['VIT',65],['LUK',65],['AGI',50]],trait:[['POW',110],['CON',100],['CRT',100],['STA',20]]},
    {basic:[['STR',105],['LUK',75],['VIT',60],['AGI',40]],trait:[['POW',110],['CON',110],['CRT',100],['STA',10]]},
    {basic:[['STR',108],['LUK',78],['VIT',60],['AGI',35]],trait:[['POW',110],['CON',110],['CRT',110]]}
  ],
  ranged:[
    {basic:[['AGI',90],['VIT',75],['LUK',60],['STR',50]],trait:[['CON',110],['POW',100],['CRT',80],['STA',40]]},
    {basic:[['AGI',92],['LUK',70],['VIT',65],['STR',50]],trait:[['CON',110],['POW',105],['CRT',90],['STA',25]]},
    {basic:[['AGI',95],['LUK',78],['VIT',60],['STR',45]],trait:[['CON',110],['POW',110],['CRT',90],['STA',20]]},
    {basic:[['AGI',100],['LUK',82],['VIT',55],['STR',40]],trait:[['CON',110],['POW',110],['CRT',100],['STA',10]]},
    {basic:[['AGI',105],['LUK',84],['VIT',50],['STR',35]],trait:[['CON',110],['POW',110],['CRT',110]]}
  ]
};

/* 古雲一至五階，摘自玩家提供的繁星裝備攻略。最低建議值只用於明確的詞綴。 */
const STARRO_RECOMMENDED_LOADOUTS = (() => {
  const gear = (name, id, options = {}) => ({name, id, ...options});
  const graded = (refine, grade) => ({refine, grade});
  const a14 = graded(14, 'A');
  const s20 = graded(20, 'S');
  const ss20 = graded(20, 'SS');
  const sss30 = graded(30, 'SSS');
  const card = (id, name) => ({id, name});
  const hero = '英雄的凱歌';
  const beelzebub = card('4145', '貝雷傑卡片');
  const fallen = card('4441', '墮落大神官卡片');
  const morroc = card('27321', '絕望之神夢羅克卡片');
  const mel = card('300138', '半龍混血公主梅爾卡片');
  const coelacanth = card('300680', '升級的腔棘魚卡片');
  const gryphon = card('300377', '終極青翅巨鳥卡片');
  const kiel = card('4403', '齊爾-D-01卡片');
  const whiteLady = card('4372', '白素貞卡片');
  const singleStaff = card('300442', '死亡捕蟲草卡片');
  const nidhogg = card('4456', '尼德霍格幻影卡片');
  const detale = card('4386', '迪塔勒泰晤勒斯卡片');
  const physicAccessoryCards = [card('27322', '魔神使徒阿哈特卡片'), card('27323', '魔神使徒許乃任卡片')];
  const physicMorrocCards = [card('300730', '超越獸人英雄卡片'), card('65787', '秘密之翼雷基(簽名)卡片'),
    card('300775', '霜凍摩爾班卡片（遠距）')];
  const pierien = card('4649', '無限皮里恩卡片');
  const deadTime = card('300620', '升級死靈卡片');
  const timeLord = card('300621', '升級時間支配者卡片');
  const amdaraisIllusion = card('65509', '(JRO)闇答萊屍幻影卡片');
  const tiara = card('65856', '提亞拉卡片');
  const fire = gear('火焰符文鎧甲', '450200');
  const casterHead = gear('伊斯加爾特魔法師頭冠[1]', '400106', {family:'伊斯頭', enchants:['68752','68739','68735']});
  const fighterHead = gear('伊斯加爾特戰士頭冠[1]', '400105', {
    family:'伊斯頭', enchants:['68746','68737','68735'],
    alternatives:'遠距可改遊俠頭冠，附魔按近／遠距及現有爆傷選擇。'
  });
  const dragonMagic = gear('粗暴者龍影鎧甲-LT', '450357', {family:'龍甲', cards:[nidhogg]});
  const dragonPhysical = gear('深淵湖水咆嘯鎧甲-LT', '450358', {family:'龍甲', cards:[detale]});
  const dragonMagicTop = {...dragonMagic, enchants:['68535','68541','68549']};
  const dragonPhysicalTop = {...dragonPhysical, enchants:['特力量尼夫','特尖星雲','特創造星團']};
  const stage2Weapon = gear('懺悔武器（依職業）', '', {
    family:'懺悔', ...s20, enchants:['繁星自創附魔（依技能）'], alternatives:'也可選同職業的神話武器。'
  });
  const moralWeapon = gear('善惡武器（依職業）', '', {
    family:'善惡', ...ss20
  });
  const moralMagicWeapon = {...moralWeapon,enchants:['68107']};
  const moralPhysicalWeapon = {...moralWeapon,enchants:['68102']};
  const capeMagic = gear('奧林帕斯之翼-LT', '480471', {
    family:'奧林', enchants:['68992','69001'],
    alternatives:'披肩卡選升級職業卡。'
  });
  const capePhysical = gear('奧林帕斯之翼-LT', '480471', {
    family:'奧林', enchants:['68991','69000'],
    alternatives:'披肩卡選升級職業卡。'
  });
  function recommendedBoots(family,options){
    const {defaultIds,boots} = STARRO_DAMAGE_SHOE_ENCHANTS;
    const id = defaultIds[family];
    return gear(boots[id][0],id,{family,...options});
  }
  const fallenBoots = recommendedBoots('墮落',{cards:[fallen],enchants:['魔力 Lv.5','69442']});
  const dragonBoots = recommendedBoots('龍靴',{
    cards:[card('300729', '超越皮里恩卡片')], enchants:['69439','鬥志'],
    alternatives:'遠距可改名弓。'
  });
  const suse = gear('(JRO)覺醒的蘇斯護身符', '490953');
  const starMagic = gear('(JRO)星座之印（依職業）', '', {enchants:['豐穰的女神'], cards:[beelzebub]});
  const starPhysical = gear('(JRO)星座之印（依收藏）', '', {enchants:['依收藏選擇']});
  const lowerJro = gear('(JRO)阿特奎·波尼滕蒂亞', '420381', {
    enchants:[hero], alternatives:'也可改大地上的暴君＋異界的統轄者。'
  });
  const lowerIro = gear('(IRO)群星的祝福', '420569');
  const blackCat = gear('(JRO)肩上小黑貓', '410247', {enchants:['厄災的魔將']});
  const dimension = gear('(JRO)次元穿越器', '410323', {enchants:[hero]});
  const lifeMagic = gear('生命循環：秋', '480351', {
    ...s20, family:'生命', enchants:['魔法之花 Lv.5','魔法果實 Lv.20','312618'],
    alternatives:'地獄後補真理、智慧，披肩卡選升級職業卡。'
  });
  const lifePhysical = gear('生命循環：冬', '480352', {
    ...s20, family:'生命', enchants:['力量之花 Lv.5','力量果實 Lv.20','312638'],
    alternatives:'地獄後補霸氣、致命或集中，披肩卡選升級職業卡。'
  });

  const {master,mineral,huajin} = STARRO_DAMAGE_SHADOW_PRESETS;

  const magic1 = {
    '頭上':gear('時間次元符文冠冕（禁咒魔導士範本）','400535',{...a14,cards:[gryphon]}),
    '頭中':gear('新浪潮墨鏡[1]','19181',{cards:[kiel]}),
    '頭下':gear('幽魅火球','420199'),
    '鎧甲':gear('霸肋門德死靈符文鎧甲','450202',{...a14,cards:[card('4610','莎拉卡片')],
      alternatives:'有公會莎拉收藏時可改究極拉斯甘德卡片。'}),
    '武器':gear('次元武器（依職業）','',{family:'次元',cards:[singleStaff],
      alternatives:'卡片以單手杖為範本。單手杖也可選變異白色騎士，雙手杖可選雷根修蘆科學家。'}),
    '披肩':gear('霸肋門德死靈符文斗篷','480147',{...a14,cards:[card('300530','耶爾圖斯審判官卡片')]}),
    '鞋子':gear('霸肋門德死靈符文戰靴','470110',{...a14,cards:[fallen]}),
    '飾品右':gear('時間次元戒指（依職業）','',{cards:[beelzebub]}),
    '飾品左':gear('奇蹟屬性石','',{cards:[beelzebub]})
  };
  const physical1 = {
    '頭上':gear('時間次元符文冠冕（盧恩龍爵範本）','400529',{...a14,cards:[kiel]}),
    '頭中':gear('古代夢羅克貴族首飾','410254',{cards:[card('4148','法老王卡片')]}),
    '頭下':gear('魔王夢羅克的忠誠僕人','420236'),
    '鎧甲':{...fire,...a14,cards:[card('4610','莎拉卡片')],alternatives:'可選冰凍符文鎧甲 #450203。有公會莎拉收藏時可改被侵占的燒毀卡片。'},
    '武器':gear('次元武器（依職業）','',{family:'次元',cards:[card('27361','汙染邪骸浪人卡片')],
      alternatives:'也可依職業選淘汰者傅立葉、海盜之王或魔劍士。'}),
    '披肩':gear('霸肋門德火焰符文斗篷','480146',{...a14,cards:[card('300474','聖地清潔隊長卡片')],
      alternatives:'也可選冰凍符文斗篷 #480148 或暴風雪天使卡片。'}),
    '鞋子':gear('霸肋門德火焰符文戰靴','470109',{...a14,cards:[morroc],alternatives:'也可選冰凍符文戰靴 #470111。'}),
    '飾品右':gear('時間次元戒指（依職業）','',{cards:[physicAccessoryCards[0]]}),
    '飾品左':gear('六彩寶石戒指','490719',{cards:[physicAccessoryCards[1]],alternatives:'可按預算改 21 週年回憶錄、不穩定的時光胸針或墮落熾天使之戒。'})
  };
  const magic2 = {
    ...magic1,
    '頭上':gear('信念意志頭盔（咒術士範本）','400178',{...s20,family:'信念頭',
      cards:[card('27145','人類型凱美拉卡片')],enchants:['魔力','銳氣','AGI'],alternatives:'毀滅彗星範本用凱美拉，其他情境可選終極青翅巨鳥。'}),
    '頭中':{...magic1['頭中'],cards:[card('65764','愛子 魏格納(簽名)卡片')]},
    '鎧甲':gear('凱薩甲 LT（依職業）','',{...s20, family:'凱薩',
      enchants:['29002','310688'],cards:[card('300472','究極拉斯甘德卡片')]}),
    '武器':{...stage2Weapon,cards:[pierien,pierien],alternatives:'地獄副本搭配兩張無限皮里恩。也可選同職業的神話武器。'},
    '披肩':{...lifeMagic,alternatives:'過渡可選魔法屏障披肩＋解放、真理、智慧。'+lifeMagic.alternatives},
    '鞋子':gear('生命循環戰靴（依職業）','',{...graded(20,'A'),family:'生命循環戰靴',enchants:['星魂 Lv.4 以上'],cards:[fallen]}),
    '飾品左':gear('循環徽章（秋）','490485',{enchants:['咒術的印鑑 Lv.3'],cards:[card('65789','叛亂者艾絲特(簽名)卡片')]}),
    '飾品右':gear('星際咒術徽章','490136',{enchants:['魔力','魔力','智力星團'],cards:[beelzebub]})
  };
  const physical2 = {
    ...physical1,
    '頭上':gear('信念意志頭盔（盧恩騎士範本）','400226',{...s20,family:'信念頭',
      cards:[gryphon],enchants:['鬥氣','銳氣','STR'],alternatives:'可按職業改名弓／DEX／LUK，或選女王甲蟲頭盔＋黃金女王甲蟲卡片。'}),
    '鎧甲':gear('凱薩甲 LT（依職業）','',{...s20, family:'凱薩',
      enchants:['4996','310685'],cards:[card('300533','被侵占的燒毀卡片')],
      alternatives:'星團也可按職業改威力／專注。'}),
    '武器':{...stage2Weapon,cards:[pierien]},
    '披肩':{...lifePhysical,alternatives:'過渡可選吉芬披肩＋解放、霸氣、致命。'+lifePhysical.alternatives},
    '鞋子':gear('生命循環戰靴（依職業）','',{...graded(20,'A'),family:'生命循環戰靴',enchants:['星魂 Lv.4 以上'],cards:[morroc]}),
    '飾品左':gear('循環徽章（冬）','490486',{enchants:['創造的印鑑 Lv.3'],cards:[physicAccessoryCards[0]]}),
    '飾品右':gear('星際創造徽章','490135',{enchants:['鬥志','尖銳','堅毅的星團'],cards:[physicAccessoryCards[1]]})
  };
  const magic3 = {
    ...magic2,
    '頭上':{...magic2['頭上'],cards:[mel],alternatives:''},
    '頭中':gear('眼鏡 [1]','2204',{cards:[kiel],alternatives:'可改太陽眼鏡，或選用魔力之星-LT＋魔力星陣-LT。'}),
    '頭下':gear('暴徒領巾-LT','420425'),
    '鎧甲':{...dragonMagic,...s20,enchants:['29002','310735','310688'],
      alternatives:'可再升宇宙咒術星團或繁星特級。'},
    '武器':{...moralMagicWeapon,cards:magic1['武器'].cards,alternatives:magic1['武器'].alternatives},
    '披肩':{...lifeMagic,enchants:['67995','68000','312618']},
    '飾品右':gear('(JRO)真理解放附魔飾品（依職業）','',{enchants:['真理解放','無視 MDEF 50%'],cards:[beelzebub]})
  };
  const physical3 = {
    ...physical2,
    '頭中':gear('古代夢羅克貴族首飾-LT','',{cards:physical1['頭中'].cards}),
    '鎧甲':{...dragonPhysical,...ss20,enchants:['4996','310735','310685'],alternatives:'可按攻擊距離選名弓星雲。'},
    '武器':{...moralPhysicalWeapon,cards:physical1['武器'].cards,alternatives:physical1['武器'].alternatives},
    '披肩':{...lifePhysical,enchants:['67997','67999','312638']},
    '鞋子':recommendedBoots('超越',{...graded(20,'A'),enchants:['闇答以上','幸運日'],cards:[morroc],alternatives:'可選餓熊。'}),
    '飾品右':physical2['飾品右'],
    '飾品左':gear('時光超越者之戒-LT','',{cards:physicAccessoryCards.slice(0,1),alternatives:'雙飾品搭配夢羅克套卡。'})
  };
  const magic4 = {
    '頭上':{...casterHead,...ss20,cards:[mel],alternatives:'可改刺客 Lv.3 或升級的腔棘魚卡片。'},
    '頭中':{...dimension,cards:[whiteLady],alternatives:'可選肩上小黑貓＋厄災的魔將或迷你深淵龍＋深淵之王。'},
    '頭下':gear('(JRO)大地上的暴君', '420160', {enchants:['jro:ruler']}),
    '鎧甲':{...dragonMagicTop,...ss20},
    '武器':{...moralMagicWeapon,cards:[timeLord,timeLord]},
    '盾牌':gear('(IRO)普隆德拉古書[1]','460092',{...ss20,family:'普盾'}),
    '披肩':{...capeMagic,...ss20,jobCapeCard:true},
    '鞋子':{...fallenBoots,...ss20,enchants:['69436','69442']},
    '飾品右':starMagic,
    '飾品左':{...suse,enchants:['真理解放','遙遠天城','深淵之王'],alternatives:'可改神聖信仰墜飾＋真理、重生，搭提亞拉卡片。'}
  };
  const physical4 = {
    '頭上':{...fighterHead,...ss20,cards:[card('27128','深層的古王克羅札卡片')]},
    '頭中':{...blackCat,cards:[card('65694','破碎的魔劍士達納托斯的記憶卡片')],
      alternatives:'也可選迷你深淵龍＋深淵之王。'},
    '頭下':lowerJro,
    '鎧甲':{...dragonPhysicalTop,...ss20,cards:[amdaraisIllusion]},
    '武器':{...moralPhysicalWeapon,cards:[deadTime,deadTime],weaponFinal:[10,15]},
    '盾牌':gear('(IRO)傳奇石盾','460130',{...ss20,family:'石盾',cards:[card('65685','黃金蟲卡片')]}),
    '披肩':{...capePhysical,...ss20},
    '鞋子':{...dragonBoots,...ss20},
    '飾品右':starPhysical,
    '飾品左':{...suse,enchants:['豪傑','遙遠天城','深淵之王'],cards:physicMorrocCards.slice(0,1),
      alternatives:'可改神聖信仰墜飾＋豪傑、重生。卡片也可選秘密之翼雷基(簽名)或遠距用霜凍摩爾班。'}
  };
  const magic5 = {
    ...magic4,
    '頭上':{...casterHead,...sss30,enchants:['68752','69823','69803'],cards:[coelacanth]},
    '頭中':{...dimension,enchants:['313327','jro:ignoreMdef50',hero],cards:[card('300731','超越的塔奧群卡片')]},
    '頭下':{...lowerIro,enchants:['69599']},
    '鎧甲':{...dragonMagicTop,...sss30,cards:[amdaraisIllusion],enchants:['68535','67446','67459']},
    '武器':{...magic4['武器'],...sss30,weaponFinal:[20,20]},
    '盾牌':gear('(IRO)毒液盾牌','460185',{...sss30,family:'毒盾'}),
    '披肩':{...capeMagic,...sss30},
    '鞋子':{...fallenBoots,...sss30},
    '飾品左':{...magic4['飾品左'],cards:[tiara],alternatives:'也可改神聖信仰墜飾＋真理、重生。'}
  };
  const physical5 = {
    ...physical4,
    '頭上':{...fighterHead,...sss30,enchants:['68746',{melee:'69808',ranged:'69813'},'69803'],cards:[coelacanth]},
    '頭中':gear('頭中（依職業）','',{enchants:['依職業選擇'],cards:physical4['頭中'].cards}),
    '頭下':{...lowerIro,enchants:['69594']},
    '鎧甲':{...dragonPhysicalTop,...sss30,enchants:[
      {melee:'68533',ranged:'68536'},{melee:'68539',ranged:'68540'},{melee:'68545',ranged:'68547'}
    ]},
    '武器':{...physical4['武器'],...sss30,weaponFinal:[20,20]},
    '盾牌':{...physical4['盾牌'],...sss30,cards:[]},
    '披肩':{...capePhysical,...sss30},
    '鞋子':{...dragonBoots,...sss30}
  };
  const earlyPhysicalStones = ['物理範圍石','抗物反石','屬性詛咒石','冷卻石'];
  const earlyMagicStones = ['魔法範圍石','抗魔反石','魔法範圍石','冷卻石'];
  return {
    physical:[
      {front:physical1, shadow:master(), stones:earlyPhysicalStones,
        notes:'限量四件可補無視物理抗性。此配裝採已具技爆的情境。'},
      {front:physical2, shadow:mineral('physical',4), stones:earlyPhysicalStones,
        notes:'生命披肩、戰靴與徽章配同天氣。背面開始選 S 服飾書。'},
      {front:physical3, shadow:mineral('physical',6,true), pet:{name:'深淵騎士',level:10},
        stones:['物理範圍石','抗物反石','屬性詛咒石','物理範圍石'], petStone:'物理範圍石',
        notes:'寵物也可按冷卻需求選齊爾。競標建議物範、屬性詛咒及背刺。同名石疊加待確認。'},
      {front:physical4, shadow:mineral('physical',8,true,true), pet:{name:'深淵騎士',level:10}, petStone:'再次施放石',
        stones:['近距離物理終傷石','物理連擊石','爆擊連擊石','背刺石'],
        notes:'遠距職業改遠距離物理終傷石。競標優先補物理抗性穿透、反射減傷、死亡不掉 BUFF 與背刺／物範。'},
      {front:physical5, shadow:huajin('physical'), pet:{id:'9165',level:10,gear:'進階寵物夢境耳環'},
        stones:['物理滲透石','物理滲透石','爆擊連擊石','物理連擊石'], petStone:'近距離物理終傷石', maxComboStacks:true,
        notes:'競標四件目標含背刺 280%、物範 160%。兩顆物理滲透石依目標 DEF 加總，每滿 10 點合計 +4.8%。華金技終乘區與手盾自詠詞待確認。寵裝終傷石依近／遠距選。'}
    ],
    magic:[
      {front:magic1, shadow:master(), stones:earlyMagicStones,
        notes:'限量四件優先補無視魔法抗性。此配裝採已具技爆的情境，同名石疊加待確認。'},
      {front:magic2, shadow:mineral('magic',4), stones:earlyMagicStones,
        notes:'生命披肩、戰靴與徽章配同天氣。背面開始選 S 服飾書；天使波利是普通收藏。'},
      {front:magic3, shadow:mineral('magic',6,true), pet:{name:'白色騎士',level:10},
        stones:earlyMagicStones, petStone:'魔法範圍石',
        notes:'進階寵物星辰手鐲 #67514 與魔法範圍石 Lv.3 為過渡建議，寵裝效果待確認。競標優先魔法範圍書。'},
      {front:magic4, stats:{level:285,STR:1,AGI:108,VIT:4,INT:124,DEX:120,LUK:120,POW:0,STA:0,WIS:0,SPL:120,CON:90,CRT:120},
        shadow:mineral('magic',8,true,true), pet:{name:'白色騎士',level:10}, petStone:'再次施放石',
        stones:['全屬性魔法終傷石','魔法連擊石','爆擊連擊石','背刺石'],
        notes:'競標優先補魔法抗性穿透、反射減傷、免疫魔法解除與背刺／魔範。白色騎士四階寵裝效果待確認。'},
      {front:magic5, shadow:huajin('magic'), pet:{id:'9163',level:10,gear:'進階寵物銀月項鍊'},
        stones:['魔法滲透石','魔法滲透石','爆擊連擊石','魔法連擊石'],petStone:'再次施放石',maxComboStacks:true,
        notes:'競標四件目標含背刺 140%、魔範 250%。兩顆魔法滲透石依目標 MDEF 加總，每滿 10 點合計 +4.8%。華金技終乘區、手盾自詠詞及寵裝 S 評級、星團 Lv.3 待確認。'}
    ]
  };
})();
