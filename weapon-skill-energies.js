/* The fourth-hole energy names recorded in the StarRO weapon screenshots. */
const STARRO_WEAPON_ENERGIES = (() => {
  const moral = [
    '四方神符','死靈淨化','忍法砲','詭影閃光','飛刀-旋轉','風魔-構築','風暴衝擊','風暴斬擊','天龍氣息','狂暴粉碎','戰斧熔滅','強力粉碎',
    '三連雷射','閃光衝擊波','聖光打擊-自詠','制裁謳歌','聖光打擊','玄鹿砲','玄鹿葉風','鐵虎咆哮','鐵虎空心爪','金屬狂怒','節奏射擊','大暴雨',
    '虎砲','爆破衝擊','第三擊：懲治','冰刃斬','豔紅魔矢','毀滅彗星','神秘幻滅','地面重力','地獄毀滅','新霜凍術','巨型音速投擲','連續盾擊衝撞',
    '深淵墳場','靈巧刺擊','狂暴射擊','連鎖射擊','漸進狙擊','高階陷阱','毀滅風暴','聖十字雨','瞬間斬擊','盾牌投擲','夜裡的警惕','獨一槍彈',
    '螺旋射擊','洞中急火','落空手榴彈','爆炸炸藥','混亂的荊棘','強酸禁地','手推車加農砲','天晨一陽','天晨一月','超自然波','雷霆陣地','灼熱岩漿',
    '鑽石風暴','大地驅動','野蠻衝擊','心靈震波','光輝刺擊','帝國十字斬','爆發橫掃','能量轟炸','星塵炸裂','十字斬擊','追擊突斷','追襲射擊',
    '節奏戰波','狂野射擊','午夜殞落','神龍貫刺','烈焰爆彈','鐵虎亂舞','深淵之塔','心靈波流','神聖花雨'
  ].map(skill=>'善惡能量('+skill+')');
  const mythic = [
    '三連雷射','天龍氣息','天晨一陽','心靈震波','閃光衝擊波','四方神符','巨型音速投擲','忍法砲','洞中急火','爆炸炸藥','盾牌投擲','風魔飛鏢 - 構築',
    '飛刀 - 旋轉','神秘幻滅','深淵墳場','混亂的荊棘','連鎖射擊','地面重力','毀滅彗星','節奏射擊','聖光打擊','落空手榴彈','漸進狙擊','詭影閃光',
    '瞬間斬擊','鐵虎咆哮','鐵虎空心爪','致命弱點','ABR','治癒','解除','狼鳥','手推車加農砲','野蠻衝擊','天晨一月','高階陷阱',
    '第三擊：懲治','帝國十字斬','能量轟炸','十字斬擊','追襲射擊','午夜殞落','深淵之塔','心靈波流','神聖花雨'
  ].map(skill=>'生體能量('+skill+')');
  const penitent = [
    '獨一槍彈','十字斬','大暴雨','玄鹿砲','玄鹿葉風','地獄霜凍','忍法砲','灼熱岩漿','狂暴射擊','制裁謳歌','虎砲','金屬狂怒',
    '風暴斬擊','風暴衝擊','飛刀','強酸禁地','連續盾擊衝撞','超自然波','夜裡的警惕','暗影刺擊','毀滅風暴','聖十字雨','聖光打擊','雷霆陣地',
    '戰斧熔滅','爆破衝擊','靈巧刺擊','致命弱點','豔紅魔矢','冰刃斬','鑽石風暴','大地驅動','螺旋射擊','強力粉碎','光輝刺擊','爆發橫掃',
    '星塵炸裂','追擊突斷','節奏戰波','狂野射擊','神龍貫刺','烈焰爆彈','鐵虎亂舞','雷鳴球','利爪波','羽毛利槍'
  ].map(skill=>'悔恨能量('+skill+')');

  const labels = {'善惡':moral,'神話':mythic,'懺悔':penitent};
  const documented = {
    '悔恨能量(夜裡的警惕)': {
      id:'66578',balanceGrade:'S',
      effects:[
        ['夜裡的警惕傷害',10,'%',{skills:['夜裡的警惕']}],
        ['夜裡的警惕傷害',5,'%',{step:4,skills:['夜裡的警惕']}],
        ['夜裡的警惕傷害',10,'%',{min:9,skills:['夜裡的警惕']}],
        ['夜裡的警惕傷害',15,'%',{min:15,skills:['夜裡的警惕']}]
      ],
      keepAimAt:20
    },
    '善惡能量(毀滅彗星)': {
      id:'68137',balanceGrade:'S',
      effects:[
        ['毀滅彗星傷害',20,'%',{skills:['毀滅彗星']}],
        ['毀滅彗星傷害',10,'%',{step:4,skills:['毀滅彗星']}],
        ['毀滅彗星傷害',20,'%',{min:13,skills:['毀滅彗星']}],
        ['毀滅彗星傷害',30,'%',{min:17,skills:['毀滅彗星']}],
        ['爆擊最終傷害',10,'%',{min:20,grade:'SS'}]
      ]
    },
    '善惡能量(神秘幻滅)': {
      id:'68138',balanceGrade:'S',
      effects:[
        ['神秘幻滅傷害',20,'%',{skills:['神秘幻滅']}],
        ['神秘幻滅傷害',10,'%',{step:4,skills:['神秘幻滅']}],
        ['神秘幻滅傷害',20,'%',{min:13,skills:['神秘幻滅']}],
        ['技能冷卻時間減少',2.5,'秒',{min:15,skills:['神秘幻滅']}],
        ['神秘幻滅傷害',30,'%',{min:17,skills:['神秘幻滅']}],
        ['爆擊最終傷害',10,'%',{min:20,grade:'SS'}]
      ]
    }
  };
  const compact = name=>name.normalize('NFKC').replace(/[\s：:]/g,'');
  // Additional energy names with a known job that have no entry in the damage calculator's skill menu.
  const extraJobSkills = new Map([
    ['盧恩龍爵',['神龍貫刺']],['帝國聖衛軍',['光輝刺擊']],
    ['機甲神匠',['爆發橫掃','能量轟炸','ABR']],['生命締造者',['星塵炸裂']],
    ['風鷹狩獵者',['高階陷阱','狼鳥']],['聖裁者',['烈焰爆彈']],
    ['天籟頌者',['節奏戰波']],['樂之舞靈',['節奏戰波']],
    ['樞機主教',['聖光打擊-自詠','神聖花雨']],['元素支配者',['心靈波流']]
  ]);
  const aliases = new Map([
    // Same IDs in skill-cooldown-reference.js and the TWRO atlas. Do not
    // map similar names such as 烈焰爆彈 (6519) to 烈火氣彈 (5243).
    ['神龍貫刺',['天龍擊刺']],['光輝刺擊',['光芒之矛']],
    ['爆發橫掃',['強力掃擊']],['能量轟炸',['能量加農砲']],
    ['星塵炸裂',['粉塵爆炸']],['節奏戰波',['節奏搖擺']],
    ['心靈波流',['超自然流動']],['神聖花雨',['神聖之花']],
    ['深淵墳場',['深淵墜落']],
    ['第三擊：懲治',['第三擊 癒治']],
    ['午夜殞落',['午夜墜落']],
    ['風魔-構築',['風魔飛鏢-構築']],
    ['追擊突斷',['追跡突擊']],
    ['追襲射擊',['追跡射擊']],
    ['帝國十字斬',['帝國十字']],
    ['聖光打擊',['聖光打擊(書)','聖光打擊(錘)']],
    ['忍法砲',['火焰砲','冷焰砲','雷電砲','金龍砲','暗戰砲']],
    ['飛刀',['飛刀-扭曲','飛刀-旋轉','飛刀-曲折','飛刀-噩夢']]
  ].map(([name,skills])=>[compact(name),skills.map(compact)]));
  const skillsByLabel = new Map(Object.values(labels).flat().map(label=>{
    const name = compact(label.slice(label.indexOf('(')+1,-1));
    return [label,[name,...(aliases.get(name)||[])]];
  }));
  function matches(label,skill){
    return Boolean(skill && skillsByLabel.get(label)?.includes(compact(skill)));
  }
  function available(skill){
    return [...skillsByLabel.keys()].filter(label=>matches(label,skill));
  }
  function forJob(family,job,skillNames=[]){
    if(!Object.hasOwn(labels,family))return [];
    const skills = new Set([...skillNames,...(extraJobSkills.get(job)||[])].map(compact));
    return labels[family].filter(label=>skillsByLabel.get(label).some(skill=>skills.has(skill)));
  }
  return {labels,documented,matches,available,forJob};
})();

if(typeof module!=='undefined' && module.exports)module.exports = STARRO_WEAPON_ENERGIES;
