/* Public Renewal reference. Each skill stores its ID, max level and cooldown in milliseconds. */
const STARRO_SKILL_COOLDOWNS = (() => {
  const source = 'https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_db.yml';
  // Fourth field: Renewal attack type, with physical range from the bundled
  // TWRO atlas (data/twro-atlas-skills.json). Keep unknown ranges manual.
  const records = {
    "風暴衝擊":[2017,1,0,"physical"], // RK_STORMBLAST
    "風暴斬擊":[5213,5,350,"near"], // DK_STORMSLASH
    "天龍氣息":[6001,10,500,"far"], // DK_DRAGONIC_BREATH
    "狂暴粉碎":[5211,5,350,"far"], // DK_MADNESS_CRUSHER
    "天龍擊刺":[6502,5,500,"far"], // DK_DRAGONIC_PIERCE
    "聖十字雨":[5267,10,2400,"magic"], // IG_CROSS_RAIN
    "瞬間斬擊":[5266,10,700,"near"], // IG_OVERSLASH
    "盾牌投擲":[5265,5,700,"far"], // IG_SHIELD_SHOOTING
    "光芒之矛":[6503,10,700,"far"], // IG_RADIANT_SPEAR
    "帝國十字":[6504,5,400,"near"], // IG_IMPERIAL_CROSS
    "冰刃斬":[5237,5,450,"magic"], // AG_FROZEN_SLASH
    "豔紅魔矢":[5235,5,300,"magic"], // AG_CRIMSON_ARROW
    "毀滅彗星":[2213,5,20000,"magic"], // WL_COMET
    "神秘幻滅":[5217,5,4000,"magic"], // AG_MYSTERY_ILLUSION
    "凍僵術":[2204,5,4000,"magic"], // WL_JACKFROST
    "超自然波":[2449,5,5000,"magic"], // SO_PSYCHIC_WAVE
    "雷霆陣地":[5370,5,2000,"magic"], // EM_LIGHTNING_LAND
    "灼熱岩漿":[5372,5,2000,"magic"], // EM_CONFLAGRATION
    "鑽石風暴":[5369,5,1000,"magic"], // EM_DIAMOND_STORM
    "大地驅動":[5373,5,1000,"magic"], // EM_TERRA_DRIVE
    "超自然流動":[6517,5,[10000,8000,6000,4000,2000],"magic"], // EM_PSYCHIC_STREAM
    "戰斧熔滅":[5295,5,700,"near"], // MT_AXE_STOMP
    "強力粉碎":[6004,10,500,"near"], // MT_MIGHTY_SMASH
    "三連雷射":[6003,5,350,"far"], // MT_TRIPLE_LASER
    "閃光衝擊波":[6002,10,500,"far"], // MT_SPARK_BLASTER
    "強力掃擊":[6507,5,500,"near"], // MT_POWERFUL_SWING
    "能量加農砲":[6508,5,1250,"far"], // MT_ENERGY_CANNONADE
    "爆炸炸藥":[6005,5,700,"near"], // BO_EXPLOSIVE_POWDER
    "強酸禁地":[5343,5,500,"far"], // BO_ACIDIFIED_ZONE_FIRE, BO_ACIDIFIED_ZONE_GROUND, BO_ACIDIFIED_ZONE_WATER, BO_ACIDIFIED_ZONE_WIND
    "手推車加農砲":[2477,5,0,"far"], // GN_CARTCANNON
    "粉塵爆炸":[6510,5,500,"near"], // BO_DUST_EXPLOSION
    "混亂的荊棘":[6006,10,700,"far"], // BO_MAYHEMIC_THORNS
    "十字斬":[2022,5,350,"near"], // GC_CROSSIMPACT
    "暗影刺擊":[5291,5,350,"near"], // SHC_SHADOW_STAB
    "野蠻衝擊":[5287,10,700,"near"], // SHC_SAVAGE_IMPACT
    "心靈震波":[379,10,250,"far"], // ASC_BREAKER
    "十字斬擊":[6511,5,1000,"near"], // SHC_CROSS_SLASH
    "深淵墜落":[5321,5,3000,"magic"], // ABC_ABYSS_SQUARE
    "狂暴射擊":[5322,10,350,"far"], // ABC_FRENZY_SHOT
    "連鎖射擊":[5316,5,1000,"far"], // ABC_CHAIN_REACTION_SHOT
    "追跡突擊":[6513,5,700,"near"], // ABC_CHASING_BREAK
    "追跡射擊":[6514,5,750,"far"], // ABC_CHASING_SHOT
    "深淵火焰":[6515,5,700,"magic"], // ABC_ABYSS_FLAME
    "靈巧刺擊":[5320,10,700,"near"], // ABC_DEFT_STAB
    "致命威脅":[2284,10,0,"near"], // SC_FATALMENACE
    "聖光打擊(書)":[5283,10,500,"near"], // CD_PETITIO
    "聖光打擊(錘)":[5283,10,500,"far"], // CD_PETITIO
    "制裁謳歌":[5273,10,750,"magic"], // CD_ARBITRIUM
    "神聖之花":[6518,5,700,"magic"], // CD_DIVINUS_FLOS
    "虎砲":[2330,10,3000,"near"], // SR_TIGERCANNON
    "爆破衝擊":[5244,5,700,"far"], // IQ_EXPOSION_BLASTER
    "第三擊 癒治":[5251,5,700,"near"], // IQ_THIRD_PUNISH
    "烈火氣彈":[5243,10,3500,"far"], // IQ_MASSIVE_F_BLASTER
    "火焰彈":[5252,5,1000,"near"], // IQ_THIRD_FLAME_BOMB
    "漸進狙擊":[5334,10,350,"far"], // WH_CRESCIVE_BOLT
    "毀滅風暴":[5330,10,700,"far"], // WH_GALESTORM
    "磐石陷阱":[5332,5,2500,"near"], // WH_SOLIDTRAP
    "深盲陷阱":[5331,5,2500,"near"], // WH_DEEPBLINDTRAP
    "急速陷阱":[5333,5,2500,"near"], // WH_SWIFTTRAP
    "火焰陷阱":[5335,5,2500,"near"], // WH_FLAMETRAP
    "金屬狂怒":[5356,5,400,"magic"], // TR_METALIC_FURY
    "節奏射擊":[5355,5,350,"far"], // TR_RHYTHMSHOOTING
    "大暴雨":[2418,5,[5000,5500,6000,6500,7000],"far"], // WM_SEVERE_RAINSTORM
    "節奏搖擺":[6521,5,400,"magic"], // TR_RHYTHMICAL_WAVE
    "飛刀-扭曲":[5485,10,350,"far"], // SS_KUNAIWAIKYOKU
    "飛刀-旋轉":[5486,5,2000,"far"], // SS_KUNAIKAITEN
    "飛刀-曲折":[5487,10,2000,"far"], // SS_KUNAIKUSSETSU
    "飛刀-噩夢":[5494,1,1000,"far"], // SS_HITOUAKUMU
    "風魔飛鏢-掌握":[5483,10,1000,"far"], // SS_FUUMASHOUAKU
    "風魔飛鏢-構築":[5484,10,700,"far"], // SS_FUUMAKOUCHIKU
    "詭影狩獵":[5480,10,300,"near"], // SS_KAGEGARI
    "詭影舞動":[5481,10,400,"near"], // SS_KAGENOMAI
    "詭影閃光":[5482,10,500,"near"], // SS_KAGEGISSEN
    "詭影-噩夢":[5493,1,1000,"near"], // SS_KAGEAKUMU
    "火焰砲":[5488,10,700,"magic"], // SS_SEKIENHOU
    "冷焰砲":[5489,10,500,"magic"], // SS_REIKETSUHOU
    "雷電砲":[5490,10,700,"magic"], // SS_RAIDENPOU
    "金龍砲":[5491,10,300,"magic"], // SS_KINRYUUHOU
    "暗戰砲":[5492,10,500,"magic"], // SS_ANTENPOU
    "暗黑龍-噩夢":[5495,1,1000,"magic"], // SS_ANKOKURYUUAKUMU
    "海市蜃樓":[5479,1,3000], // SS_SHINKIROU
    "滲透":[5477,5,[1500,1250,1000,750,500],"near"], // SS_SHIMIRU
    "致命融化":[5476,5,[6000,5000,4000,3000,2000],"magic"], // SS_TOKEDASU
    "消除噩夢":[5478,1,15000], // SS_AKUMUKESU
    "夜裡的警惕":[5405,5,500,"far"], // NW_THE_VIGILANTE_AT_NIGHT
    "圓桌舞蹈":[2565,10,[2800,2600,2400,2200,2000,1800,1600,1400,1200,1000],"far"], // RL_R_TRIP
    "獨一槍彈":[5406,5,350,"far"], // NW_ONLY_ONE_BULLET
    "螺旋射擊":[5407,5,500,"far"], // NW_SPIRAL_SHOOTING
    "洞中急火":[5411,5,1000,"far"], // NW_HASTY_FIRE_IN_THE_HOLE
    "落空手榴彈":[5412,5,4500,"far"], // NW_GRENADES_DROPPING
    "狂野射擊":[5500,5,750,"far"], // NW_WILD_SHOT
    "午夜墜落":[5501,5,700,"far"], // NW_MIDNIGHT_FALLEN
    "地面重力":[5459,10,5000,"magic"], // HN_GROUND_GRAVITATION
    "地獄毀滅":[5458,10,[2500,2300,2100,1900,1700,1500,1300,1100,900,700],"magic"], // HN_HELLS_DRIVE
    "新霜凍術":[5457,10,3000,"magic"], // HN_JACK_FROST_NOVA
    "巨型音速投擲":[5452,10,350,"near"], // HN_MEGA_SONIC_BLOW
    "連續盾擊衝撞":[5453,10,350,"far"], // HN_SHIELD_CHAIN_RUSH
    "玄鹿砲":[5446,7,300,"magic"], // SH_HYUN_ROK_CANNON
    "玄鹿葉風":[5445,7,4500,"magic"], // SH_HYUN_ROKS_BREEZE
    "鐵虎咆哮":[5436,7,1000,"far"], // SH_HOWLING_OF_CHUL_HO
    "鐵虎空心爪":[5435,7,[1150,1000,850,700,550,400,250],"far"], // SH_CHUL_HO_SONIC_CLAW
    "鐵虎亂舞":[5506,7,700,"far"], // SH_CHUL_HO_BATTERING
    "天晨一陽":[5466,5,700,"near"], // SKE_NOON_BLAST
    "天晨一月":[5469,5,700,"near"], // SKE_MIDNIGHT_KICK
    "四方神符":[5430,5,1000,"magic"], // SOA_TALISMAN_OF_FOUR_BEARING_GOD
    "死靈淨化":[5425,5,1000,"magic"], // SOA_EXORCISM_OF_MALICIOUS_SOUL
    "雷霆召喚":null,
    "大地尖刺":null,
  };

  function lookup(name,skillLevel){
    if(!Object.hasOwn(records,name) || !records[name])return null;
    const [id,maxLevel,cooldown] = records[name];
    const level = Number.isInteger(skillLevel) && skillLevel>0 ? Math.min(skillLevel,maxLevel) : maxLevel;
    const ms = Array.isArray(cooldown) ? cooldown[level-1] : cooldown;
    return {seconds:ms/1000,level,source:source+'#:~:text=-%20Id%3A%20'+id};
  }

  function attackProfile(name){
    const kind = Object.hasOwn(records,name) ? records[name]?.[3] : null;
    const range = kind==='near' ? '近距離' : kind==='far' ? '遠距離' : '';
    return {mode:kind==='magic' ? 'magic' : kind ? 'physical' : '',range};
  }

  function skillId(name){
    return Object.hasOwn(records,name) ? records[name]?.[0] : undefined;
  }

  // Signed HitCount from the same Renewal revision (battle.cpp DAMAGE_DIV_FIX).
  // Positive values repeat the formula. Negative values split an existing total.
  const hits = {
    '天龍氣息':-2, '天龍擊刺':5, '瞬間斬擊':3, '盾牌投擲':-7, '光芒之矛':2,
    '帝國十字':3, '冰刃斬':-3, '凍僵術':-5, '毀滅彗星':-10, '鑽石風暴':-5, '大地驅動':-5,
    '超自然流動':5, '強力粉碎':5, '三連雷射':3, '閃光衝擊波':2, '強力掃擊':5,
    '能量加農砲':7, '爆炸炸藥':3, '強酸禁地':7, '粉塵爆炸':5, '混亂的荊棘':3,
    '十字斬':-7, '暗影刺擊':3, '野蠻衝擊':3, '十字斬擊':3, '狂暴射擊':2,
    '追跡突擊':5, '追跡射擊':2, '靈巧刺擊':5, '神聖之花':-5, '第三擊 癒治':3,
    '毀滅風暴':-5, '節奏射擊':3, '節奏搖擺':5, '飛刀-扭曲':-2, '飛刀-曲折':8,
    '飛刀-噩夢':-8, '風魔飛鏢-構築':-3, '詭影舞動':-5, '詭影閃光':-4, '詭影-噩夢':-4,
    '火焰砲':-3, '冷焰砲':-6, '雷電砲':-2, '暗戰砲':-2, '暗黑龍-噩夢':-4,
    '滲透':-2, '致命融化':-2, '洞中急火':3, '落空手榴彈':48, '狂野射擊':7,
    '午夜墜落':3, '地獄毀滅':-3, '地面重力':11, '巨型音速投擲':-8, '連續盾擊衝撞':-5,
    '鐵虎咆哮':-3, '鐵虎空心爪':-2, '鐵虎亂舞':5, '天晨一陽':-2, '天晨一月':-2,
    '死靈淨化':-5, '風魔飛鏢-掌握':20, '玄鹿葉風':15,
    // TWRO atlas: full duration on one target, without optional extra procs.
    '聖十字雨':8, '雷霆陣地':10, '灼熱岩漿':10, '大暴雨':12, '深淵墜落':10, '深淵火焰':5,
    // The calculator already combines both parts of Crimson Arrow.
    '豔紅魔矢':-2, '制裁謳歌':2
  };
  function hitProfile(name,level,weapon=''){
    let count = Object.hasOwn(hits,name) ? hits[name] : 1;
    let note = 'Renewal／台版圖鑑參考，按全命中估算';
    if(!skillId(name))note='段數待確認，暫按 1 下';
    if(name==='螺旋射擊' && /榴彈|發射器/.test(weapon))count=2;
    if(name==='落空手榴彈')note='隨機落點，16 波各 3 下為理論上限，請依命中數調整';
    if(name==='飛刀-旋轉')return {hits:12,divisor:3,note:'每波倍率已含 3 下，共 4 波'};
    if(name==='新霜凍術')count=lookup(name,level).level+3;
    if(['制裁謳歌','地面重力','新霜凍術'].includes(name))note='各段倍率不同，暫以同傷估算';
    if(name==='四方神符')note='預設無保佑，依方向可調為 2～5 下';
    if(name==='深淵墜落')note='深淵墳場按 3 秒、每 0.3 秒一次估算。人在範圍內可改為 20 下';
    if(name==='神秘幻滅'){
      count=13;
      note='Renewal 持續 4 秒，每 0.3 秒一次，暫估 13 次';
    }
    if(name==='風暴斬擊')count=lookup(name,level).level;
    if(name==='超自然波'){
      // The existing coefficient already includes two strikes per wave.
      count=lookup(name,level).level+2;
      return {hits:count*2,divisor:2,note:'每波倍率已含 2 下，共 '+count+' 波'};
    }
    if(name==='夜裡的警惕'){
      // The StarRo gatling formula tracks the measured full cast, not one bullet.
      const shotgun=/霰彈|散彈/.test(weapon);
      count=shotgun ? 4 : -7;
      note=shotgun ? '霰彈槍段數，單下倍率待實測' : '依機關槍實測，現有倍率按整招拆分';
    }
    if(name==='戰斧熔滅' && /雙手斧/.test(weapon))count=3;
    if(name==='致命威脅' && /短劍|匕首/.test(weapon))count=2;
    return {hits:Math.abs(count),divisor:count<0 ? -count : 1,note};
  }

  return {lookup,skillId,hitProfile,attackProfile};
})();

if(typeof module!=='undefined' && module.exports)module.exports = STARRO_SKILL_COOLDOWNS;
