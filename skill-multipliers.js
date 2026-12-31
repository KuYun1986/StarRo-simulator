(function(){
  'use strict';

  // Source: shadow.html at d12df43d8f55a12b699127dcdd985e6b60580feb.
  // The archived formulas include RO Calculator/kRO, TwRO ninja data (2024-07-23),
  // and the site's historical StarRo balance table.
  // Balance values come from the supplied StarRo screenshots. Null means unlisted.
  const JOB_SKILLS = {
    "盧恩龍爵": [["風暴衝擊",1127],["風暴斬擊",177],["天龍氣息",80],["狂暴粉碎",180],["天龍擊刺",382]],
    "帝國聖衛軍": [["聖十字雨",380],["瞬間斬擊",232],["盾牌投擲",380],["光芒之矛",586],["帝國十字",363]],
    "禁咒魔導士": [["冰刃斬",1488],["豔紅魔矢",400],["毀滅彗星",445],["神秘幻滅",1025],["凍僵術",null]],
    "元素支配者": [["超自然波",526],["雷霆陣地",620],["灼熱岩漿",476],["鑽石風暴",140],["大地驅動",140],["超自然流動",508]],
    "機甲神匠": [["戰斧熔滅",1025],["強力粉碎",575],["三連雷射",274],["閃光衝擊波",170],["強力掃擊",671],["能量加農砲",305]],
    "生命締造者": [["爆炸炸藥",508],["強酸禁地",170],["手推車加農砲",913],["粉塵爆炸",440],["混亂的荊棘",391]],
    "十字影武": [["十字斬",200],["暗影刺擊",0],["野蠻衝擊",286],["心靈震波",1321],["十字斬擊",350]],
    "深淵追跡者": [["深淵墜落",170],["狂暴射擊",440],["連鎖射擊",445],["追跡突擊",1025],["追跡射擊",1977],["深淵火焰",100],["靈巧刺擊",386],["致命威脅",null]],
    "樞機主教": [["聖光打擊(書)",484],["聖光打擊(錘)",484],["制裁謳歌",30],["神聖之花",48]],
    "聖裁者": [["虎砲",20],["爆破衝擊",555],["第三擊 癒治",1250],["烈火氣彈",872],["火焰彈",null]],
    "風鷹狩獵者": [["漸進狙擊",170],["毀滅風暴",350],["磐石陷阱",2900],["深盲陷阱",2900],["急速陷阱",2900],["火焰陷阱",2900]],
    "天籟頌者": [["金屬狂怒",131],["節奏射擊",247],["大暴雨",3990],["節奏搖擺",170]],
    "樂之舞靈": [["金屬狂怒",131],["節奏射擊",247],["大暴雨",3990],["節奏搖擺",170]],
    "月影忍者/疾風忍者": [["飛刀-扭曲",null],["飛刀-旋轉",575],["飛刀-曲折",null],["飛刀-噩夢",null],["風魔飛鏢-掌握",null],["風魔飛鏢-構築",350],["詭影狩獵",null],["詭影舞動",null],["詭影閃光",135],["詭影-噩夢",null],["火焰砲",260],["冷焰砲",414],["雷電砲",275],["金龍砲",440],["暗戰砲",600],["暗黑龍-噩夢",null],["海市蜃樓",null],["滲透",null],["致命融化",null],["消除噩夢",null]],
    "夜行使": [["夜裡的警惕",607],["獨一槍彈",671],["螺旋射擊",800],["洞中急火",900],["落空手榴彈",1285],["狂野射擊",567],["午夜墜落",500],["圓桌舞蹈",null]],
    "終極初學者": [["地面重力",218],["地獄毀滅",508],["新霜凍術",305],["巨型音速投擲",260],["連續盾擊衝撞",125]],
    "魂靈師": [["玄鹿砲",363],["玄鹿葉風",305],["鐵虎咆哮",768],["鐵虎空心爪",143],["鐵虎亂舞",363]],
    "天帝": [["天晨一陽",274],["天晨一月",376]],
    "契靈士": [["四方神符",33],["死靈淨化",260]],
    "阿莉緹亞": [["雷霆召喚",null],["大地尖刺",null]]
  };

  const formulas = new Map();
  function formula(names, fields, evaluate, method, prerequisite){
    for(const name of [names].flat()) formulas.set(name, {fields, evaluate, method, prerequisite});
  }

  function applyRenewalLevelScaling(percent, level){
    return level>=100 ? Math.floor(percent * level / 100) : percent;
  }

  formula("風暴衝擊", ["BLV","STR"], ({BLV, STR}) => (10 + Math.floor(STR / 5.7)) * 100 * BLV / 100,
    "(10 + 無條件捨去(STR ÷ 5.7)) × 100 × Base Lv. ÷ 100");
  formula("風暴斬擊", ["BLV","POW"], ({BLV, POW}) => (300 + 5 * 750 + POW * 5) * BLV / 100,
    "(300 + 5 × 750 + POW × 5) × Base Lv. ÷ 100");
  formula("狂暴粉碎", ["BLV","POW"], ({BLV, POW}) => (23500 + POW * 10) * BLV / 100,
    "(23500 + POW × 10) × Base Lv. ÷ 100");
  formula("天龍擊刺", ["variant","BLV","POW"], ({variant, BLV, POW}) => ((variant === 'aura') ? (5000 + POW * 10) : (4550 + POW * 7)) * BLV / 100,
    "一般版用 (4550 + POW × 7) × Base Lv. ÷ 100。天龍光環版用 (5000 + POW × 10) × Base Lv. ÷ 100。");
  formula("聖十字雨", ["BLV","SPL"], ({BLV, SPL}) => ((450 + 10 * 10) * 10 + SPL * 7) * BLV / 100,
    "((450 + 10 × 10) × 10 + SPL × 7) × Base Lv. ÷ 100");
  formula("瞬間斬擊", ["BLV","POW"], ({BLV, POW}) => (2500 + 10 * 600 + POW * 7) * BLV / 100,
    "(2500 + 10 × 600 + POW × 7) × Base Lv. ÷ 100");
  formula("盾牌投擲", ["BLV","POW"], ({BLV, POW}) => (1000 + (3500 + 150 * 10) * 5 + POW * 10) * BLV / 100,
    "(1000 + (3500 + 150 × 10) × 5 + POW × 10) × Base Lv. ÷ 100");
  formula("光芒之矛", ["BLV","POW"], ({BLV, POW}) => (3500 + 1150 * 10 + POW * 5 + 10 * 50) * BLV / 100,
    "(3500 + 1150 × 10 + POW × 5 + 10 × 50) × Base Lv. ÷ 100");
  formula("帝國十字", ["BLV","POW"], ({BLV, POW}) => (1650 + 1350 * 5 + POW * 5 + 10 * 25) * BLV / 100,
    "(1650 + 1350 × 5 + POW × 5 + 10 × 25) × Base Lv. ÷ 100");
  // Frozen Slash (5237) and Comet: rAthena 1c330583, RE_LVL_DMOD(100).
  formula("冰刃斬", ["BLV","SPL","climax"], ({BLV, SPL, climax}) => applyRenewalLevelScaling((climax ? 7100 : 5200) + SPL * 5, BLV),
    "rAthena 參考試算（技能 Lv.5）。一般基礎 5,200%，魔力巔峰 7,100%，兩者均加上 SPL × 5。Base Lv. 100 以上再乘以 Base Lv. ÷ 100 並捨去小數。繁星原始倍率待實測，可手動輸入。");
  formula("豔紅魔矢", ["BLV","SPL"], ({BLV, SPL}) => ((5 * 400 + SPL * 3) + (5 * 750 + SPL * 5)) * BLV / 100,
    "((5 × 400 + SPL × 3) + (5 × 750 + SPL × 5)) × Base Lv. ÷ 100");
  formula("毀滅彗星", ["BLV"], ({BLV}) => applyRenewalLevelScaling(6000, BLV),
    "rAthena 參考試算（技能 Lv.5）。基礎倍率 6,000%，Base Lv. 100 以上乘以 Base Lv. ÷ 100 並捨去小數。繁星原始倍率待實測，可手動輸入。");
  formula("神秘幻滅", ["BLV","SPL"], ({BLV, SPL}) => (5 * 950 + SPL * 5) * BLV / 100,
    "(5 × 950 + SPL × 5) × Base Lv. ÷ 100");
  formula("超自然波", ["BLV","INT"], ({BLV, INT}) => (70 * 5 + INT * 3) * 2 * BLV / 100,
    "(70 × 5 + INT × 3) × 2 × Base Lv. ÷ 100");
  formula("雷霆陣地", ["BLV","SPL"], ({BLV, SPL}) => (700 + 5 * 1100 + SPL * 5) * BLV / 100,
    "(700 + 5 × 1100 + SPL × 5) × Base Lv. ÷ 100");
  formula("灼熱岩漿", ["BLV","SPL"], ({BLV, SPL}) => (700 + 5 * 1100 + SPL * 5) * BLV / 100,
    "(700 + 5 × 1100 + SPL × 5) × Base Lv. ÷ 100");
  formula("鑽石風暴", ["BLV","SPL"], ({BLV, SPL}) => (500 + 5 * 2400 + SPL * 5) * BLV / 100,
    "(500 + 5 × 2400 + SPL × 5) × Base Lv. ÷ 100");
  formula("大地驅動", ["BLV","SPL"], ({BLV, SPL}) => (500 + 5 * 2400 + SPL * 5) * BLV / 100,
    "(500 + 5 × 2400 + SPL × 5) × Base Lv. ÷ 100");
  formula("超自然流動", ["BLV","SPL"], ({BLV, SPL}) => (21000 + SPL * 12) * BLV / 100,
    "(21000 + SPL × 12) × Base Lv. ÷ 100");
  formula("戰斧熔滅", ["BLV","POW"], ({BLV, POW}) => (450 + 5 * 1150 + POW * 5) * BLV / 100,
    "(450 + 5 × 1150 + POW × 5) × Base Lv. ÷ 100");
  formula("強力粉碎", ["BLV","POW"], ({BLV, POW}) => (80 + 240 * 10 + POW * 7) * BLV / 100,
    "(80 + 240 × 10 + POW × 7) × Base Lv. ÷ 100");
  formula("三連雷射", ["BLV","POW"], ({BLV, POW}) => (650 + 1150 * 5 + POW * 12) * BLV / 100,
    "(650 + 1150 × 5 + POW × 12) × Base Lv. ÷ 100");
  formula("閃光衝擊波", ["BLV","POW"], ({BLV, POW}) => (14600 + POW * 7) * BLV / 100,
    "(14600 + POW × 7) × Base Lv. ÷ 100");
  formula("強力掃擊", ["BLV","POW"], ({BLV, POW}) => (300 + 850 * 5 + POW) * BLV / 100,
    "(300 + 850 × 5 + POW) × Base Lv. ÷ 100");
  formula("能量加農砲", ["BLV","POW"], ({BLV, POW}) => (250 + 750 * 5 + POW) * BLV / 100,
    "(250 + 750 × 5 + POW) × Base Lv. ÷ 100");
  formula("爆炸炸藥", ["BLV","POW"], ({BLV, POW}) => (500 + 650 * 5 + POW * 7) * BLV / 100,
    "(500 + 650 × 5 + POW × 7) × Base Lv. ÷ 100");
  formula("強酸禁地", ["BLV","POW"], ({BLV, POW}) => (5 * 400 + POW * 6) * BLV / 100,
    "(5 × 400 + POW × 6) × Base Lv. ÷ 100");
  formula("手推車加農砲", ["BLV","INT"], ({BLV, INT}) => (5 * 350 + 2 * INT) * BLV / 100,
    "(5 × 350 + 2 × INT) × Base Lv. ÷ 100");
  formula("粉塵爆炸", ["BLV","POW"], ({BLV, POW}) => (450 + 600 * 5 + POW) * BLV / 100,
    "(450 + 600 × 5 + POW) × Base Lv. ÷ 100");
  formula("混亂的荊棘", ["BLV","POW"], ({BLV, POW}) => (200 + 300 * 10 + POW * 7) * BLV / 100,
    "(200 + 300 × 10 + POW × 7) × Base Lv. ÷ 100");
  formula("十字斬", ["BLV"], ({BLV}) => (1000 + 5 * 230) * BLV / 100,
    "(1000 + 5 × 230) × Base Lv. ÷ 100");
  formula("暗影刺擊", ["BLV","POW"], ({BLV, POW}) => (5 * 550 + POW * 5) * BLV / 100,
    "(5 × 550 + POW × 5) × Base Lv. ÷ 100");
  formula("野蠻衝擊", ["BLV","POW"], ({BLV, POW}) => (1300 + POW * 5) * BLV / 100,
    "(1300 + POW × 5) × Base Lv. ÷ 100");
  formula("心靈震波", ["BLV","STR","INT"], ({BLV, STR, INT}) => (10 * 150 + STR + INT) * BLV / 100,
    "(10 × 150 + STR + INT) × Base Lv. ÷ 100");
  formula("十字斬擊", ["BLV","POW"], ({BLV, POW}) => (5 * 300 + POW * 5) * BLV / 100,
    "(5 × 300 + POW × 5) × Base Lv. ÷ 100");
  // The StarRo Abyss Square description lists the base term and names the other scaling stats.
  formulas.set('深淵墜落', {
    fields:['ABYSS_LV','MAGIC_SWORD_MASTERY'],
    evaluate:({ABYSS_LV, MAGIC_SWORD_MASTERY})=>(900 + 50 * MAGIC_SWORD_MASTERY) * ABYSS_LV,
    method:'深淵墳場的技能說明列示（900 ＋ 50 × 魔劍精熟等級）× 技能等級。Base Lv. 和 SPL 的本服係數待確認，完整原始倍率可手動輸入。',
    baseOnly:true
  });
  formula("狂暴射擊", ["BLV","CON"], ({BLV, CON}) => (250 + 800 * 10 + CON * 15) * BLV / 100,
    "(250 + 800 × 10 + CON × 15) × Base Lv. ÷ 100");
  formula("連鎖射擊", ["BLV","CON"], ({BLV, CON}) => (800 + 2550 * 5 + CON * 15) * BLV / 100,
    "(800 + 2550 × 5 + CON × 15) × Base Lv. ÷ 100");
  formula("追跡突擊", ["BLV","POW"], ({BLV, POW}) => (1750 + 500 * 5 + POW * 7) * BLV / 100,
    "(1750 + 500 × 5 + POW × 7) × Base Lv. ÷ 100");
  formula("追跡射擊", ["BLV","CON"], ({BLV, CON}) => (1500 + 700 * 5 + CON * 10) * BLV / 100,
    "(1500 + 700 × 5 + CON × 10) × Base Lv. ÷ 100");
  formula("深淵火焰", ["BLV","SPL"], ({BLV, SPL}) => ((820 + 10 * 30) * 5 + SPL * 7) * BLV / 100,
    "((820 + 10 × 30) × 5 + SPL × 7) × Base Lv. ÷ 100");
  formula("靈巧刺擊", ["BLV","POW"], ({BLV, POW}) => (700 + 550 * 10 + POW * 7) * BLV / 100,
    "(700 + 550 × 10 + POW × 7) × Base Lv. ÷ 100");
  formula(["聖光打擊(書)","聖光打擊(錘)"], ["BLV","POW"], ({BLV, POW}) => (13750 + 10 * 500 + POW * 5) * BLV / 100,
    "(13750 + 10 × 500 + POW × 5) × Base Lv. ÷ 100");
  formula("制裁謳歌", ["BLV","SPL"], ({BLV, SPL}) => (12000 + 10 * 35 + SPL * 7) * BLV / 100,
    "(12000 + 10 × 35 + SPL × 7) × Base Lv. ÷ 100");
  formula("神聖之花", ["BLV","SPL"], ({BLV, SPL}) => (4000 * 5 + 10 * SPL + 70 * 10) * BLV / 100,
    "(4000 × 5 + 10 × SPL + 70 × 10) × Base Lv. ÷ 100");
  formula("虎砲", ["BLV","MHP","MSP"], ({BLV, MHP, MSP}) => (MHP * (10 * 0.02 + 0.1) + MSP * (10 * 0.01 + 0.05)) * 0.25 * (BLV / 100),
    "(最大 HP × (10 × 0.02 + 0.1) + 最大 SP × (10 × 0.01 + 0.05)) × 0.25 × (Base Lv. ÷ 100)");
  formula("爆破衝擊", ["BLV","POW"], ({BLV, POW}) => (13450 + POW * 10) * BLV / 100,
    "(13450 + POW × 10) × Base Lv. ÷ 100");
  formula("第三擊 癒治", ["BLV","POW"], ({BLV, POW}) => (450 + 5 * 1800 + POW * 10) * BLV / 100,
    "(450 + 5 × 1800 + POW × 10) × Base Lv. ÷ 100");
  formula("烈火氣彈", ["BLV","POW"], ({BLV, POW}) => (10 * 2150 + POW * 15) * BLV / 100,
    "(10 × 2150 + POW × 15) × Base Lv. ÷ 100");
  formula("火焰彈", ["BLV","POW","MHP"], ({BLV, POW, MHP}) => (Math.floor(MHP * 0.2) + 5 * 650 + POW * 10) * (BLV / 100),
    "(無條件捨去(最大 HP × 0.2) + 5 × 650 + POW × 10) × (Base Lv. ÷ 100)");
  formula("漸進狙擊", ["BLV","CON"], ({BLV, CON}) => (13500 + CON * 10) * (BLV / 100),
    "(13500 + CON × 10) × (Base Lv. ÷ 100)");
  formula("毀滅風暴", ["BLV","CON"], ({BLV, CON}) => (13500 + CON * 10) * BLV / 100,
    "(13500 + CON × 10) × Base Lv. ÷ 100");
  formula(["磐石陷阱","深盲陷阱","急速陷阱","火焰陷阱"], ["BLV","CON"], ({BLV, CON}) => (4250 + CON * 10) * BLV / 100,
    "(4250 + CON × 10) × Base Lv. ÷ 100");
  formula("金屬狂怒", ["BLV","SPL"], ({BLV, SPL}) => (5 * 3850 + SPL * 1.5 * 5) * BLV / 100,
    "(5 × 3850 + SPL × 1.5 × 5) × Base Lv. ÷ 100");
  formula("節奏射擊", ["BLV","CON"], ({BLV, CON}) => (550 + 5 * 950 + CON * 5 * 5) * BLV / 100,
    "(550 + 5 × 950 + CON × 5 × 5) × Base Lv. ÷ 100");
  formula("節奏搖擺", ["BLV","SPL"], ({BLV, SPL}) => (250 + 5 * 3650 + SPL * 2 * 10) * BLV / 100,
    "(250 + 5 × 3650 + SPL × 2 × 10) × Base Lv. ÷ 100");
  formula("大暴雨", ["BLV"], ({BLV}) => (120 * 5) * BLV / 100,
    "(120 × 5) × Base Lv. ÷ 100");
  formula("飛刀-扭曲", ["BLV","SLV","PRE","POW"], ({BLV, SLV, PRE, POW}) => (300 + SLV * 600 + SLV * 10 * PRE + POW * 3) * BLV / 100,
    "(300 + 技能等級 × 600 + 技能等級 × 10 × 前置等級 + POW × 3) × Base Lv. ÷ 100", "飛刀-曲折");
  formula("飛刀-旋轉", ["BLV","SLV","PRE","POW"], ({BLV, SLV, PRE, POW}) => (800 + SLV * 700 + SLV * 70 * PRE + POW * 4) * BLV / 100,
    "(800 + 技能等級 × 700 + 技能等級 × 70 × 前置等級 + POW × 4) × Base Lv. ÷ 100", "飛刀-扭曲");
  formula("飛刀-曲折", ["BLV","SLV","PRE","POW"], ({BLV, SLV, PRE, POW}) => (200 + SLV * 360 + SLV * 10 * PRE + POW * 5) * BLV / 100,
    "(200 + 技能等級 × 360 + 技能等級 × 10 × 前置等級 + POW × 5) × Base Lv. ÷ 100", "飛刀-旋轉");
  formula("飛刀-噩夢", ["BLV","POW"], ({BLV, POW}) => (18000 + POW * 10) * BLV / 100,
    "(18000 + POW × 10) × Base Lv. ÷ 100");
  formula("風魔飛鏢-掌握", ["BLV","SLV","PRE","POW"], ({BLV, SLV, PRE, POW}) => (850 + SLV * 350 + SLV * 5 * PRE + POW * 3) * BLV / 100,
    "(850 + 技能等級 × 350 + 技能等級 × 5 × 前置等級 + POW × 3) × Base Lv. ÷ 100", "風魔飛鏢-構築");
  formula("風魔飛鏢-構築", ["variant","BLV","SLV","PRE","POW"], ({variant, BLV, SLV, PRE, POW}) => (600 + SLV * (variant === 'explosion' ? 1500 : 1200) + SLV * 30 * PRE + POW * 5) * BLV / 100,
    "(600 + 技能等級 × 模式係數 + 技能等級 × 30 × 前置等級 + POW × 5) × Base Lv. ÷ 100。一般係數 1200，爆炸係數 1500。", "風魔飛鏢-構築");
  formula("詭影狩獵", ["BLV","SLV","PRE","POW"], ({BLV, SLV, PRE, POW}) => (600 + SLV * 900 + SLV * 5 * PRE + POW * 3) * BLV / 100,
    "(600 + 技能等級 × 900 + 技能等級 × 5 × 前置等級 + POW × 3) × Base Lv. ÷ 100", "詭影閃光");
  formula("詭影舞動", ["BLV","SLV","PRE","POW"], ({BLV, SLV, PRE, POW}) => (550 + SLV * 750 + SLV * 50 * PRE + POW * 4) * BLV / 100,
    "(550 + 技能等級 × 750 + 技能等級 × 50 × 前置等級 + POW × 4) × Base Lv. ÷ 100", "詭影狩獵");
  formula("詭影閃光", ["BLV","SLV","PRE","POW"], ({BLV, SLV, PRE, POW}) => (1500 + SLV * 750 + SLV * 50 * PRE + POW * 5) * BLV / 100,
    "(1500 + 技能等級 × 750 + 技能等級 × 50 × 前置等級 + POW × 5) × Base Lv. ÷ 100", "詭影舞動");
  formula("詭影-噩夢", ["BLV","POW"], ({BLV, POW}) => (18000 + POW * 10) * BLV / 100,
    "(18000 + POW × 10) × Base Lv. ÷ 100");
  formula("火焰砲", ["BLV","SLV","PRE","SPL"], ({BLV, SLV, PRE, SPL}) => (500 + SLV * 1000 + SLV * 70 * PRE + SPL * 5) * BLV / 100,
    "(500 + 技能等級 × 1000 + 技能等級 × 70 × 前置等級 + SPL × 5) × Base Lv. ÷ 100", "暗戰砲");
  formula("冷焰砲", ["BLV","SLV","PRE","SPL"], ({BLV, SLV, PRE, SPL}) => (350 + SLV * 850 + SLV * 40 * PRE + SPL * 5) * BLV / 100,
    "(350 + 技能等級 × 850 + 技能等級 × 40 × 前置等級 + SPL × 5) × Base Lv. ÷ 100", "暗戰砲");
  formula("雷電砲", ["BLV","SLV","PRE","SPL"], ({BLV, SLV, PRE, SPL}) => (500 + SLV * 950 + SLV * 70 * PRE + SPL * 5) * BLV / 100,
    "(500 + 技能等級 × 950 + 技能等級 × 70 × 前置等級 + SPL × 5) × Base Lv. ÷ 100", "暗戰砲");
  formula("金龍砲", ["BLV","SLV","PRE","SPL"], ({BLV, SLV, PRE, SPL}) => (450 + SLV * 950 + SLV * 15 * PRE + SPL * 5) * BLV / 100,
    "(450 + 技能等級 × 950 + 技能等級 × 15 × 前置等級 + SPL × 5) × Base Lv. ÷ 100", "暗戰砲");
  formula("暗戰砲", ["BLV","SLV","SPL"], ({BLV, SLV, SPL}) => (450 + SLV * 950 + SPL * 5) * BLV / 100,
    "(450 + 技能等級 × 950 + SPL × 5) × Base Lv. ÷ 100");
  formula("暗黑龍-噩夢", ["BLV","SPL"], ({BLV, SPL}) => (15500 + SPL * 10) * BLV / 100,
    "(15500 + SPL × 10) × Base Lv. ÷ 100");
  formula("滲透", ["BLV","SLV","CON"], ({BLV, SLV, CON}) => (SLV * 700 + CON * 3) * BLV / 100,
    "(技能等級 × 700 + CON × 3) × Base Lv. ÷ 100");
  formula("致命融化", ["BLV","SLV","CON"], ({BLV, SLV, CON}) => (SLV * 700 + CON * 3) * BLV / 100,
    "(技能等級 × 700 + CON × 3) × Base Lv. ÷ 100");
  formula("夜裡的警惕", ["BLV","CON"], ({BLV, CON}) => ((800 + 200 * 10) * 5 + CON * 3) * BLV / 100,
    "((800 + 200 × 10) × 5 + CON × 3) × Base Lv. ÷ 100");
  // RL_R_TRIP (2565) 採本服說明與 TWRO 圖鑑的逐級倍率。僅等級修正參照 rAthena 1c330583。
  const roundTripBase = level=>500+200*level;
  const roundTripArea = level=>7+2*Math.floor((level-1)/3);
  formula("圓桌舞蹈", ["BLV","SLV"], ({BLV,SLV})=>applyRenewalLevelScaling(roundTripBase(SLV),BLV),
    "格林機關槍專用，消耗 5 發子彈。基礎倍率為（500 ＋ 200 × 技能等級）%。Base Lv. 100 以上再乘以 Base Lv. ÷ 100 並無條件捨去。等級加成採公開參考式，繁星實際倍率待實測。");
  formula("獨一槍彈", ["BLV","CON"], ({BLV, CON}) => (1200 + (3400 + 350 * 10) * 5 + CON * 3) * BLV / 100,
    "(1200 + (3400 + 350 × 10) × 5 + CON × 3) × Base Lv. ÷ 100");
  formula("螺旋射擊", ["BLV","CON"], ({BLV, CON}) => (1400 + (2800 + 150 * 10) * 5 + CON * 3) * BLV / 100,
    "(1400 + (2800 + 150 × 10) × 5 + CON × 3) × Base Lv. ÷ 100");
  formula("洞中急火", ["BLV"], ({BLV}) => (9000 + 10 * 20) * BLV / 100,
    "(9000 + 10 × 20) × Base Lv. ÷ 100");
  formula("落空手榴彈", ["BLV"], ({BLV}) => (4800 + 10 * 30) * BLV / 100,
    "(4800 + 10 × 30) × Base Lv. ÷ 100");
  formula("狂野射擊", ["BLV","CON"], ({BLV, CON}) => (870 + 180 * 5 + CON) * BLV / 100,
    "(870 + 180 × 5 + CON) × Base Lv. ÷ 100");
  formula("午夜墜落", ["BLV","CON"], ({BLV, CON}) => (2400 + 800 * 5 + CON) * BLV / 100,
    "(2400 + 800 × 5 + CON) × Base Lv. ÷ 100");
  formula("地面重力", ["BLV","SPL"], ({BLV, SPL}) => (3000 + (1500 + 4 * 10) * 10 + SPL * 10) * BLV / 100,
    "(3000 + (1500 + 4 × 10) × 10 + SPL × 10) × Base Lv. ÷ 100");
  formula("地獄毀滅", ["BLV","SPL"], ({BLV, SPL}) => (1700 + (900 + 4 * 10) * 10 + SPL * 3) * BLV / 100,
    "(1700 + (900 + 4 × 10) × 10 + SPL × 3) × Base Lv. ÷ 100");
  formula("新霜凍術", ["BLV","SPL"], ({BLV, SPL}) => (400 + (500 + 3 * 10) * 10 + SPL * 4) * BLV / 100,
    "(400 + (500 + 3 × 10) × 10 + SPL × 4) × Base Lv. ÷ 100");
  formula("巨型音速投擲", ["BLV","POW"], ({BLV, POW}) => (900 + (750 + 5 * 10) * 10 + POW * 4) * BLV / 100,
    "(900 + (750 + 5 × 10) × 10 + POW × 4) × Base Lv. ÷ 100");
  formula("連續盾擊衝撞", ["BLV","POW"], ({BLV, POW}) => (850 + (1050 + 3 * 10) * 10 + POW * 3) * BLV / 100,
    "(850 + (1050 + 3 × 10) × 10 + POW × 3) × Base Lv. ÷ 100");
  formula("玄鹿砲", ["BLV","SPL"], ({BLV, SPL}) => (1100 + 2050 * 7 + 50 * 10 + SPL * 5) * BLV / 100,
    "(1100 + 2050 × 7 + 50 × 10 + SPL × 5) × Base Lv. ÷ 100");
  formula("玄鹿葉風", ["BLV","SPL"], ({BLV, SPL}) => (650 + 750 * 7 + 20 * 10 + SPL * 5) * BLV / 100,
    "(650 + 750 × 7 + 20 × 10 + SPL × 5) × Base Lv. ÷ 100");
  formula("鐵虎咆哮", ["BLV","POW"], ({BLV, POW}) => (600 + 1050 * 7 + 50 * 10 + POW * 5) * BLV / 100,
    "(600 + 1050 × 7 + 50 × 10 + POW × 5) × Base Lv. ÷ 100");
  formula("鐵虎空心爪", ["BLV","POW"], ({BLV, POW}) => (1100 + 2200 * 7 + 50 * 10 + POW * 5) * BLV / 100,
    "(1100 + 2200 × 7 + 50 × 10 + POW × 5) × Base Lv. ÷ 100");
  formula("鐵虎亂舞", ["BLV","POW"], ({BLV, POW}) => (480 + 160 * 7 + 70 * 10 + POW * 7) * BLV / 100,
    "(480 + 160 × 7 + 70 × 10 + POW × 7) × Base Lv. ÷ 100");
  formula("天晨一陽", ["BLV","POW"], ({BLV, POW}) => (1600 + (1250 + 5 * 10) * 5 + POW * 5) * BLV / 100,
    "(1600 + (1250 + 5 × 10) × 5 + POW × 5) × Base Lv. ÷ 100");
  formula("天晨一月", ["BLV","POW"], ({BLV, POW}) => (800 + (1500 + 5 * 10) * 5 + POW * 5) * BLV / 100,
    "(800 + (1500 + 5 × 10) × 5 + POW × 5) × Base Lv. ÷ 100");
  formula("四方神符", ["BLV","SPL"], ({BLV, SPL}) => (50 + (250 + 15 * 10) * 5 + SPL * 5) * BLV / 100,
    "(50 + (250 + 15 × 10) × 5 + SPL × 5) × Base Lv. ÷ 100");
  formula("死靈淨化", ["BLV","SPL"], ({BLV, SPL}) => (250 * 5 + 2 * 10 + SPL) * BLV / 100 * 20,
    "(250 × 5 + 2 × 10 + SPL) × Base Lv. ÷ 100 × 20");
  formula("天龍氣息", ["variant","BLV","POW","MHP","MSP"], ({variant, BLV, POW, MHP, MSP}) => variant === 'aura'
      ? (50 + (420 + 0.0175 * MHP + 0.07 * MSP) * 10 + POW * 10) * BLV / 100
      : Math.ceil((4250 + Math.floor(MHP / 8) + Math.floor(MSP / 2) + POW * 7) * BLV / 100),
    "一般版用 無條件進位［(4250 + 無條件捨去(最大 HP ÷ 8) + 無條件捨去(最大 SP ÷ 2) + POW × 7) × Base Lv. ÷ 100］。天龍光環版用 (50 + (420 + 最大 HP × 0.0175 + 最大 SP × 0.07) × 10 + POW × 10) × Base Lv. ÷ 100。");

  const specialNotes = {
    '海市蜃樓':'分身施放記述技能，倍率依該技能而定。可輸入記述技能原始倍率乘以 0.3 後的數值。',
    '消除噩夢':'舊版記錄為無傷害倍率。'
  };
  const defaults = {BLV:285, POW:1000, SPL:0, CON:585, STR:0, INT:0, MHP:5000000, MSP:55000, variant:'aura', climax:false, SLV:10, ABYSS_LV:5, MAGIC_SWORD_MASTERY:5};
  const ninjaDefaults = {...defaults, SPL:100, CON:100, SLV:5, PRE:5, variant:'normal'};
  const characterStats = ['BLV','POW','SPL','CON','STR','INT'];
  const bonusStats = ['POW','SPL','CON','STR','INT','MHP','MSP'];
  const numericFields = {
    BLV:{label:'Base Lv.', min:1},
    SLV:{label:'技能等級', min:1, max:10},
    ABYSS_LV:{label:'技能等級', min:1, max:5},
    MAGIC_SWORD_MASTERY:{label:'魔劍精熟等級', min:5},
    PRE:{label:'前置技能等級', min:0, max:10},
    POW:{label:'POW', min:0},
    SPL:{label:'SPL', min:0},
    CON:{label:'CON', min:0},
    STR:{label:'STR', min:0},
    INT:{label:'INT', min:0},
    MHP:{label:'最大 HP', min:0},
    MSP:{label:'最大 SP', min:0}
  };

  function finalMultiplier(original, bonus){
    if(!Number.isFinite(original) || original<0 || !Number.isFinite(bonus) || bonus<-100) return null;
    const percent = original * (1 + bonus / 100);
    return Number.isFinite(percent) ? percent : null;
  }

  if(typeof module!=='undefined' && module.exports){
    module.exports={JOB_SKILLS,formulas,defaults,ninjaDefaults,finalMultiplier};
    return;
  }
  const reference = STARRO_SKILL_COOLDOWNS;
  const root = document.getElementById('skillMultiplierCalculator');
  if(!root) return;
  root.jobSkillNames = job => (JOB_SKILLS[job]||[]).map(([name])=>name);
  const equipmentMode = root.hasAttribute('data-compact');
  const energyControl = equipmentMode ? '' :
    '<label id="skillMultiplierEnergyLabel">武器第 4 洞能量<select id="skillMultiplierEnergy" aria-label="武器第 4 洞能量"></select></label>';
  const controls = `
<div class="skill-multiplier-grid">
  <label>跨職業搜尋<input id="skillSearch" type="search" autocomplete="off" placeholder="技能、職業或技能編號" aria-controls="skillMatches"></label>
  <div id="skillMatches" hidden></div>
  <label><span id="skillMultiplierJobCaption">職業</span><select id="skillMultiplierJob" aria-labelledby="skillMultiplierJobCaption"></select></label>
  <label id="skillMultiplierNameLabel"><span id="skillMultiplierNameCaption">技能</span><select id="skillMultiplierName" aria-labelledby="skillMultiplierNameCaption"></select></label>
  <label id="roundTripLevelLabel" hidden>圓桌舞蹈等級<select id="roundTripLevel" aria-label="圓桌舞蹈等級"></select></label>
  ${energyControl}
</div>
<p class="tiny" id="skillOverview" role="status" hidden></p>
<p class="tiny" id="roundTripStatus" role="status" hidden></p>
<p class="tiny" id="skillMultiplierEnergyStatus" role="status" hidden></p>
`;
  const characterFields = equipmentMode ? '' : `
<fieldset class="note skill-multiplier-stats" id="skillMultiplierStats" aria-describedby="skillMultiplierStatsHint" hidden>
  <legend>角色素質</legend>
  <p class="tiny" id="skillMultiplierStatsHint">可填入角色面板數值，試算會依下方技能公式取用。</p>
  <div class="skill-multiplier-grid"></div>
</fieldset>
`;
  const parameters = `
${characterFields}
<div class="skill-multiplier-grid" id="skillMultiplierParams" hidden></div>
<p class="note" id="skillMultiplierMethod"></p>
<p class="tiny" id="skillMultiplierBasis" role="status" hidden></p>
<p class="tiny" id="skillMultiplierBreathEffect" hidden></p>
<div class="skill-multiplier-grid">
  <label>技能原始倍率（%）<input id="skillMultiplierOriginal" type="number" min="0" step="any"></label>
  <label>繁星技能平衡加成（%）<input id="skillMultiplierBonus" type="number" step="any" aria-describedby="skillMultiplierBalanceEvidence"></label>
  <label>全技能最終傷害（%）<input id="skillMultiplierExtra" type="number" step="any"></label>
</div>
<button id="skillRestore" type="button" hidden>恢復自動倍率</button>
<p class="tiny" id="skillMultiplierBalanceEvidence" hidden></p>
<div class="summary" role="status">
  <div class="stat"><span class="label">平衡後技能倍率</span><b id="skillMultiplierPercent">—</b></div>
  <div class="stat"><span class="label">平衡加成乘數</span><b id="skillMultiplierTimes">—</b></div>
</div>
`;
  const mount = root.querySelector('#skillMultiplierControls');
  if(mount){
    mount.innerHTML = controls + (equipmentMode
      ? '<details class="note skill-multiplier-advanced"><summary>技能倍率與角色素質</summary>'+parameters+'</details>'
      : parameters);
  }
  const field = id => root.querySelector('#'+id);
  const job = field('skillMultiplierJob');
  const skill = field('skillMultiplierName');
  const roundTripLevel = field('roundTripLevel');
  const roundTripStatus = field('roundTripStatus');
  for(let level=1;level<=10;level++)roundTripLevel.add(new Option('Lv. '+level,String(level)));
  const overview = field('skillOverview');
  const restore = field('skillRestore');
  const search = field('skillSearch');
  const matchesList = field('skillMatches');
  const energy = field('skillMultiplierEnergy');
  const energyStatus = field('skillMultiplierEnergyStatus');
  const original = field('skillMultiplierOriginal');
  const bonus = field('skillMultiplierBonus');
  const extra = field('skillMultiplierExtra');
  const stats = field('skillMultiplierStats');
  const advanced = root.querySelector('.skill-multiplier-advanced');
  const plan = document.getElementById('damageCharacterStats');
  if(advanced && plan){
    advanced.querySelector('summary').after(plan);
    const openPlan = ()=>{if(location.hash==='#damageCharacterStats')advanced.open=true;};
    window.addEventListener('hashchange',openPlan);
    openPlan();
  }
  const statsGrid = stats?.querySelector('.skill-multiplier-grid');
  const params = field('skillMultiplierParams');
  const method = field('skillMultiplierMethod');
  const basis = field('skillMultiplierBasis');
  const breathEffect = field('skillMultiplierBreathEffect');
  const balanceEvidence = field('skillMultiplierBalanceEvidence');
  const percent = field('skillMultiplierPercent');
  const times = field('skillMultiplierTimes');
  const format = new Intl.NumberFormat('zh-TW', {minimumFractionDigits:2, maximumFractionDigits:2});
  const statFormat = new Intl.NumberFormat('zh-TW', {maximumFractionDigits:2});
  const effectiveNotes = new WeakMap();
  const parameterValues = {general:{...defaults}, ninja:{...ninjaDefaults}};
  let activeFormula = null;
  let availableEnergies = [];
  let values = parameterValues.general;
  let calculatedOriginal = '';

  function skillResult(raw,bonuses,equipped){
    const skillFinal = (extra.value==='' ? 0 : extra.valueAsNumber) + (bonuses?.['技能終傷%'] || 0);
    const matches = STARRO_WEAPON_ENERGIES.matches(equipped,skill.value);
    const balance = matches || (!equipmentMode && !job.value) ? bonus.valueAsNumber : 0;
    const originalValue = original.disabled ? NaN : raw;
    return {
      job:job.value,skill:skill.value,percent:finalMultiplier(originalValue,balance+skillFinal),original:originalValue,
      balance,skillFinal,usesSpl:Boolean(activeFormula?.fields.includes('SPL')),
      level:activeFormula?.fields.includes('SLV') ? values.SLV
        : activeFormula?.fields.includes('ABYSS_LV') ? values.ABYSS_LV : undefined
    };
  }

  function showOverview(result){
    const name=result.skill;
    const automatic=activeFormula && !activeFormula.baseOnly;
    restore.hidden=!automatic || original.value===calculatedOriginal;
    overview.hidden=!name;
    if(!name)return;
    const {mode,range}=reference.attackProfile(name);
    const cooldown=reference.lookup(name,result.level);
    const invalidLevel=result.level!==undefined && result.level!==cooldown?.level;
    const kind=original.disabled ? '無傷害倍率' : mode==='magic' ? '魔法' : mode ? range+'物理' : '類型自選';
    const state=original.disabled ? '' : !Number.isFinite(result.original)
      ? automatic ? '請檢查技能參數' : '請手填原始倍率'
      : automatic && restore.hidden ? '自動倍率' : '手動倍率';
    const timing=invalidLevel ? '請核對技能等級' : cooldown
      ? 'Lv.'+cooldown.level+' 參考冷卻 '+cooldown.seconds+' 秒' : '冷卻待確認';
    const text=[kind,timing,state].filter(Boolean).join(' · ');
    if(overview.textContent!==text)overview.textContent=text;
  }

  function renderResult(){
    const equipped = equipmentMode ? root.weaponSkillEnergy : energy.value;
    const result = skillResult(original.valueAsNumber,root.additionalBonuses,equipped);
    showOverview(result);
    const {balance,skillFinal,percent:adjusted} = result;
    if(skill.value==='圓桌舞蹈'){
      const area = roundTripArea(values.SLV);
      const rate = original.value===calculatedOriginal ? '等級修正後' : '手動倍率';
      roundTripStatus.textContent = '格林機關槍 · '+area+' × '+area+' · 基礎 ATK '+statFormat.format(roundTripBase(values.SLV))+
        '% · '+rate+' '+(Number.isFinite(result.original) ? statFormat.format(result.original)+'%' : '—')+' · 僅計直接命中，未含撞牆追傷。';
    }
    percent.textContent = adjusted===null ? '—' : format.format(adjusted)+'%';
    times.textContent = adjusted===null ? '—' : '×'+format.format(1+(balance+skillFinal)/100);
    energyStatus.hidden = !skill.value || original.disabled;
    energyStatus.textContent = skill.value==='圓桌舞蹈' ? '尚無已核對的圓桌舞蹈繁星技能平衡，目前 +0%。'
      : !availableEnergies.length ? '尚無已核對的對應能量，目前不套用繁星技能平衡。'
      : STARRO_WEAPON_ENERGIES.matches(equipped,skill.value)
      ? equipped+'已啟用繁星技能平衡 '+statFormat.format(balance)+'%。'
      : equipped ? equipped+'適用其他技能。繁星技能平衡 +0%。'
        : root.balanceRequirement || '選擇對應的武器第 4 洞能量可啟用繁星技能平衡。目前 +0%。';
    root.dispatchEvent(new CustomEvent('starro-skill-change',{detail:result}));
  }

  function statWithBonuses(key,base,bonuses=root.additionalBonuses){
    if(key==='SPL' && bonuses?.panelSPL!=null)return bonuses.panelSPL;
    const add = bonuses?.[key] || 0;
    const rate = bonuses?.[key+'%'] || 0;
    return (base+add)*(1+rate/100);
  }

  function renderEffectiveStat(input){
    const note = effectiveNotes.get(input);
    if(!note)return;
    const base = input.valueAsNumber;
    const effective = statWithBonuses(input.name,base);
    note.hidden = !Number.isFinite(effective) || effective===base;
    if(!note.hidden)note.textContent = '含加成 '+statFormat.format(effective);
  }

  function originalFormula(allocated,bonuses){
    const inputs = [...(stats?.elements || []), ...params.querySelectorAll('input[type="number"]')];
    const valid = inputs.every(input=>!activeFormula.fields.includes(input.name) || (input.value!=='' && input.validity.valid));
    const effectiveValues = {...values,...allocated};
    for(const key of bonusStats){
      if(activeFormula.fields.includes(key)){
        effectiveValues[key] = statWithBonuses(key,effectiveValues[key],bonuses);
      }
    }
    const validStats = !equipmentMode || activeFormula.fields.every(key=>
      !characterStats.includes(key) || Number.isFinite(effectiveValues[key]));
    const base = valid && validStats ? activeFormula.evaluate(effectiveValues) : null;
    return {base,effectiveValues};
  }

  function updateOriginal(preserveOriginal = false){
    const {base,effectiveValues} = originalFormula(root.allocatedStats,root.additionalBonuses);
    if(!preserveOriginal){
      original.value = !activeFormula.baseOnly && Number.isFinite(base) ? Number(base.toFixed(8)) : '';
      calculatedOriginal = original.value;
    }
    if(activeFormula.baseOnly){
      basis.textContent = Number.isFinite(base) ? `技能說明的基礎項 ${format.format(base)}%` : '技能說明的基礎項 —';
    }
    if(!breathEffect.hidden){
      breathEffect.textContent = '';
      if(Number.isFinite(base)){
        const withoutHpSp = activeFormula.evaluate({...effectiveValues, MHP:0, MSP:0});
        breathEffect.textContent = `目前的最大 HP 和 SP 合計讓原始倍率增加 ${format.format(base - withoutHpSp)} 個百分點。可依角色面板調整。`;
      }
    }
    renderResult();
  }

  if(equipmentMode){
    root.projectSkill = (allocated,bonuses,equipped)=>{
      let raw = original.valueAsNumber;
      if(activeFormula && !activeFormula.baseOnly && original.value===calculatedOriginal){
        const {base} = originalFormula(allocated,bonuses);
        raw = Number.isFinite(base) ? Number(base.toFixed(8)) : NaN;
      }
      return skillResult(raw,bonuses,equipped);
    };
  }

  function makeParameter(key, name){
    const label = document.createElement('label');
    let input;
    if(key==='variant'){
      const caption = document.createElement('span');
      caption.id = 'skillMultiplierVariantCaption';
      caption.textContent = '計算模式';
      label.append(caption);
      input = document.createElement('select');
      input.setAttribute('aria-labelledby',caption.id);
      const variants = name==='風魔飛鏢-構築'
        ? [['normal','一般'],['explosion','爆炸']]
        : [['normal','一般'],['aura','天龍光環']];
      for(const [value, caption] of variants) input.add(new Option(caption, value));
      input.value = values[key];
    }else{
      input = document.createElement('input');
      if(key==='climax'){
        label.textContent = '魔力巔峰';
        label.classList.add('skill-multiplier-switch');
        input.type = 'checkbox';
        input.checked = values[key];
      }else{
        const config = numericFields[key];
        label.textContent = key==='PRE' && activeFormula.prerequisite ? activeFormula.prerequisite+'等級' : config.label;
        input.type = 'number';
        input.min = config.min;
        const levelTarget=key==='SLV' ? name : key==='PRE' ? activeFormula.prerequisite : null;
        const max=(levelTarget && reference.lookup(levelTarget)?.level) ?? config.max;
        if(max!==undefined)input.max=max;
        input.step = '1';
        if(Number.isFinite(values[key])) input.value = values[key];
      }
    }
    input.name = key;
    label.append(input);
    if(bonusStats.includes(key)){
      const note = document.createElement('small');
      note.id = 'skillMultiplierEffective-'+key;
      note.className = 'tiny damage-effective-stat';
      input.setAttribute('aria-label',numericFields[key].label);
      input.setAttribute('aria-describedby',note.id);
      effectiveNotes.set(input,note);
      label.append(note);
      renderEffectiveStat(input);
    }
    input.addEventListener('input',()=>{
      values[key] = input.type==='checkbox' ? input.checked : key==='variant' ? input.value : input.valueAsNumber;
      renderEffectiveStat(input);
      if(activeFormula?.fields.includes(key)) updateOriginal();
    });
    return label;
  }

  // Skill levels and prerequisite ranks are local to each ninja skill.
  // Character stats remain shared, and the active ranks still use the saved schema.
  const ninjaRanks=new Map();
  let previousNinja='';
  function setSkill(preview=false){
    const name = skill.value;
    if(preview!==true)clearSearch();
    if(previousNinja){
      const {SLV,PRE}=parameterValues.ninja;
      ninjaRanks.set(previousNinja,{SLV,PRE});
    }
    previousNinja=values===parameterValues.ninja ? name : '';
    if(previousNinja){
      const {SLV,PRE}=ninjaRanks.get(name) || ninjaDefaults;
      Object.assign(values,{SLV,PRE});
    }
    const roundTrip = name==='圓桌舞蹈';
    field('roundTripLevelLabel').hidden = roundTripStatus.hidden = !roundTrip;
    if(roundTrip){
      if(!Number.isInteger(values.SLV) || values.SLV<1 || values.SLV>10)values.SLV = 10;
      roundTripLevel.value = String(values.SLV);
    }else{
      roundTripLevel.value = '';
      roundTripStatus.textContent = '';
    }
    const entry = JOB_SKILLS[job.value]?.find(([item])=>item===name);
    const presetBonus = entry?.[1];
    activeFormula = entry ? formulas.get(name) : null;
    original.disabled = bonus.disabled = extra.disabled = name==='消除噩夢';
    bonus.value = entry ? presetBonus ?? 0 : '';
    if(!entry)extra.value = '';
    if(stats)stats.hidden = !entry;
    availableEnergies = STARRO_WEAPON_ENERGIES.available(name);
    if(energy){
      const previous = energy.value;
      field('skillMultiplierEnergyLabel').hidden = !name || original.disabled || roundTrip;
      energy.replaceChildren(new Option('未選擇能量',''),...availableEnergies.map(label=>new Option(label,label)));
      energy.value = availableEnergies.includes(previous) ? previous : '';
    }
    balanceEvidence.hidden = !entry;
    balanceEvidence.textContent = presetBonus==null
      ? '提供的繁星技能平衡截圖未列此項，暫以 0% 試算。'
      : `繁星技能平衡記載 ${presetBonus}%。`;
    original.value = '';
    original.placeholder = activeFormula?.baseOnly ? '待確認，可手動輸入' : '';
    method.textContent = activeFormula?.method || specialNotes[name] ||
      (entry ? '輸入原始技能倍率與繁星平衡加成。' : '請選擇職業與技能，或手動輸入原始技能倍率。');
    basis.hidden = !activeFormula?.baseOnly;
    breathEffect.hidden = name!=='天龍氣息';
    const skillFields = (activeFormula?.fields ?? []).filter(key=>!characterStats.includes(key) && !(roundTrip && key==='SLV'));
    params.replaceChildren(...skillFields.map(key=>makeParameter(key,name)));
    params.hidden = !params.childElementCount;
    if(activeFormula) updateOriginal();
    else renderResult();
  }

  function setJob(preferred){
    const entries = JOB_SKILLS[job.value] || [];
    values = job.value==='月影忍者/疾風忍者' ? parameterValues.ninja : parameterValues.general;
    if(stats){
      statsGrid.replaceChildren(...(entries.length ? characterStats.map(key=>makeParameter(key)) : []));
    }
    syncAllocatedStats();
    skill.replaceChildren(new Option('選擇技能',''),
      ...entries.map(([name])=>new Option(name==='深淵墜落' ? '深淵墜落（深淵墳場）' : name, name)));
    skill.disabled = entries.length===0;
    if(entries.some(([name])=>name===preferred)) skill.value = preferred;
    setSkill();
  }

  function syncAllocatedStats(){
    for(const input of stats?.elements || []){
      const allocated = root.allocatedStats?.[input.name];
      input.readOnly = allocated!==undefined;
      const shown = allocated ?? values[input.name];
      input.value = Number.isFinite(shown) ? shown : '';
      renderEffectiveStat(input);
    }
    for(const input of params.querySelectorAll('input'))renderEffectiveStat(input);
    if(stats){
      field('skillMultiplierStatsHint').textContent = root.allocatedStats
        ? '目前採用角色素質模擬的配點。'
        : '可填入角色面板數值，試算會依下方技能公式取用。';
    }
  }

  const normalize=text=>text.normalize('NFKC').replace(/[\s（）():–-]/g,'').toLowerCase();
  const entries=Object.entries(JOB_SKILLS).flatMap(([profession,skills])=>skills.map(([name])=>{
    const id=reference.skillId(name);
    const title=profession+' · '+name;
    const terms=[title,id,...STARRO_WEAPON_ENERGIES.available(name)].filter(Boolean).join(' ');
    return {profession,name,title,terms:normalize(terms)};
  }));
  function clearSearch(){
    search.value='';
    matchesList.replaceChildren();
    matchesList.hidden=true;
  }
  search.addEventListener('input',()=>{
    const tokens=search.value.trim().split(/\s+/).map(normalize).filter(Boolean);
    matchesList.replaceChildren();
    matchesList.hidden=!tokens.length;
    if(!tokens.length)return;
    for(const entry of entries){
      if(!tokens.every(t=>entry.terms.includes(t)))continue;
      const button=document.createElement('button');
      button.type='button';
      button.textContent=entry.title;
      button.addEventListener('click',()=>{
        job.value=entry.profession;
        setJob(entry.name);
        skill.focus({preventScroll:true});
      });
      matchesList.append(button);
    }
    if(!matchesList.childElementCount)matchesList.textContent='查無符合的技能';
  });
  search.addEventListener('keydown',event=>{
    if(event.key==='Escape')clearSearch();
    if(event.key==='Enter' && !event.isComposing){
      event.preventDefault();
      if(matchesList.childElementCount===1)matchesList.firstElementChild.click();
      else matchesList.firstElementChild?.focus();
    }
  });
  restore.addEventListener('click',()=>{updateOriginal();original.focus();});

  job.add(new Option('選擇職業或自訂倍率',''));
  for(const name of Object.keys(JOB_SKILLS)) job.add(new Option(name,name));
  job.value = root.dataset.defaultJob || '';
  job.addEventListener('change',()=>setJob());
  skill.addEventListener('change',setSkill);
  roundTripLevel.addEventListener('change',()=>{
    values.SLV = Number(roundTripLevel.value);
    updateOriginal();
  });
  original.addEventListener('input',renderResult);
  bonus.addEventListener('input',renderResult);
  extra.addEventListener('input',renderResult);
  energy?.addEventListener('change',renderResult);
  root.addEventListener('starro-skill-bonuses-change',()=>{
    syncAllocatedStats();
    if(activeFormula)updateOriginal(original.value !== calculatedOriginal);
    else renderResult();
  });
  let savedSkill;
  if(equipmentMode){
    savedSkill = root.savedSkill;
    if(savedSkill){
      const valid = savedSkill.job==='' ? savedSkill.skill===''
        : Object.hasOwn(JOB_SKILLS,savedSkill.job) && (savedSkill.skill==='' || root.jobSkillNames(savedSkill.job).includes(savedSkill.skill));
      if(!valid)savedSkill = null;
    }
    // Use the existing skill selector and evaluator. Restore manual overrides
    // even if a projected skill is incomplete or cannot be evaluated.
    root.visitJobSkills = visit=>{
      const current=root.cloudSkillProfile();
      const savedRanks=new Map(ninjaRanks);
      const savedOriginal=calculatedOriginal;
      try{
        if(current.skill)visit();
        for(const name of root.jobSkillNames(current.job)){
          if(name===current.skill)continue;
          skill.value=name;
          if(values!==parameterValues.ninja){
            values.SLV=Math.min(current.values.SLV,reference.lookup(name)?.level ?? current.values.SLV);
          }
          setSkill(true);
          visit();
        }
      }finally{
        skill.value=current.skill;
        Object.assign(values,current.values);
        previousNinja='';
        ninjaRanks.clear();
        for(const [key,rank] of savedRanks)ninjaRanks.set(key,rank);
        if(values===parameterValues.ninja && current.skill)ninjaRanks.set(current.skill,{SLV:values.SLV,PRE:values.PRE});
        setSkill(true);
        if(!activeFormula)calculatedOriginal=savedOriginal;
        bonus.value=current.balance;
        extra.value=current.extra;
        if(current.original!==null)original.value=current.original;
        renderResult();
      }
    };
    root.cloudSkillProfile = () => ({
      job:job.value,skill:skill.value,values:{...values},balance:bonus.value,extra:extra.value,
      original:original.value===calculatedOriginal ? null : original.value
    });
  }
  if(savedSkill){
    job.value = savedSkill.job;
    const manual = job.value==='月影忍者/疾風忍者' ? parameterValues.ninja : parameterValues.general;
    for(const [key,value] of Object.entries(savedSkill.values || {})){
      if(Object.hasOwn(numericFields,key) && (Number.isFinite(value) || value===null))manual[key] = value ?? NaN;
      else if(key==='variant' && ['normal','aura','explosion'].includes(value))manual[key] = value;
      else if(key==='climax' && typeof value==='boolean')manual[key] = value;
    }
  }
  if(savedSkill?.job==='月影忍者/疾風忍者')ninjaRanks.set(savedSkill.skill,{...parameterValues.ninja});
  setJob(savedSkill?.skill);
  if(savedSkill){
    if(typeof savedSkill.balance==='string')bonus.value = savedSkill.balance;
    if(typeof savedSkill.extra==='string')extra.value = savedSkill.extra;
    if(typeof savedSkill.original==='string')original.value = savedSkill.original;
    renderResult();
  }
  root.dataset.ready = 'true';
})();
