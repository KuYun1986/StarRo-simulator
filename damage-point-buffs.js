/* Right-corner Buff list from the player’s RO_BUFF技能整理_效果補充.xlsm. */
const STARRO_POINT_BUFFS = (() => {
  'use strict';

  // Worksheet row, skill, required VIP, point cost, documented effect, RO skill icon ID. Row 61 added from the in-game list.
  // TWRO atlas skill descriptions, with explicit Lv.1 overrides and server-only exceptions.
  const levelFor=id=>[6,9,39,47].includes(id)?1:[2,3,4,5,7,14,21,22,24,25,26,27,28,29,30,36].includes(id)?10:
    id===20?3:[38,59,60].includes(id)?null:5;
  const infoOnly=new Set([11,12,14,19,27,32,36,37,38,41,48,49,55]);
  const entries = [
    [2, "加速術", "", 5, "AGI +12、攻擊後延遲 -10%，240 秒", 29],
    [3, "天使之賜福", "", 5, "STR、INT、DEX 各 +10，HIT +20，240 秒", 34],
    [4, "天使之障壁", "", 5, "VIT 防禦力 +50%、HP +500，300 秒", 33],
    [5, "霸體", "", 5, "抗擊退與中斷，MDEF +10，37 秒", 8],
    [6, "大聲吶喊", "", 10, "STR +4、ATK +30，300 秒", 155],
    [7, "心神凝聚", "", 0, "DEX、AGI +12%，240 秒", 45],
    [8, "念", "", 10, "STR、INT +5，90 秒", 543],
    [9, "命中率遞增", "", 10, "HIT +20、DEX 與 AGI 各 +4，60 秒", 506],
    [10, "蝦群", "", 15, "ATK、MATK +10%，180 秒", 5040],
    [11, "美味活蝦派對", "", 15, "隊員獲得活蝦，施放者 SP 恢復力 +150%，20 秒", 5051],
    [12, "鮪魚派對", "", 20, "鮪魚護盾耐久為施放者 MHP 的 50%", 5039],
    [14, "霸邪之陣", "copper", 5, "護盾耐久為 MHP 的 30%，最多防禦 10 次", 73],
    [15, "聖母之祈福", "copper", 7, "DEF +250、受到的治癒量 +10%，100 秒", 361],
    [16, "聖母之頌歌", "copper", 7, "SP 自然恢復速度加倍，90 秒", 74],
    [17, "神威祈福", "copper", 10, "ATK、MATK +25", 66],
    [18, "幸運之頌歌", "copper", 10, "LUK +30，30 秒", 75],
    [19, "活蝦", "copper", 7, "每 6 秒恢復 HP", 5041],
    [20, "犧牲祈福", "copper", 10, "變動詠唱 -20%", 67],
    [21, "風之步", "copper", 10, "FLEE +5、提升移速，移速不與加速術疊加", 383],
    [22, "狙殺瞄準", "copper", 15, "HIT +30%、傷害 +20%（沿用 ATK 加成）、CRI +10", 380],
    [23, "集中攻擊", "copper", 15, "HIT +50、ATK +15%、DEF -15%", 357],
    [24, "刺客的黃昏", "copper", 15, "攻擊後延遲 -20%", 320],
    [25, "布萊奇之詩", "copper", 15, "變動詠唱 -20%、共同延遲 -30%", 321],
    [26, "伊登的蘋果", "copper", 15, "MHP +20%、受到的恢復量 +20%", 322],
    [27, "勿忘我", "copper", 15, "降低敵方攻速 30%、移速 20%", 328],
    [28, "女神之吻", "copper", 15, "CRI +10、爆擊傷害 +20%", 329],
    [29, "哼唱之音", "copper", 15, "HIT +40", 327],
    [30, "為您服務", "copper", 15, "MSP +20%、SP 消耗 -15%", 330],
    [31, "戰鼓震天", "copper", 25, "ATK +40、DEF +75", 309],
    [32, "不死神齊格弗里德", "copper", 25, "屬性抗性 +15%、異常狀態抗性 +25%", 313],
    [61, "武器值最大化", "copper", 7, "物理攻擊取武器 ATK 上限，每 5 秒消耗 1 SP", 114],
    [33, "聖典", "silver", 15, "固定詠唱 -50%，180 秒", 2515],
    [34, "贖罪", "silver", 15, "無視 DEF、MDEF 各 25%，270 秒", 2053],
    [35, "打擊強化", "silver", 15, "ATK +100、誘導攻擊 +70，每秒消耗 1 SP", 2451],
    [36, "魔力劍", "silver", 30, "劍類近距物理攻擊附加魔法攻擊力，再加 300，受施放者等級與 INT 影響，300 秒", 2001],
    [37, "聖冕加護", "silver", 35, "需盾牌，受到的反射傷害 -50%", 2311],
    [38, "手推車加速", "silver", 25, "需手推車，移動速度提升，等級與時間待核對", 387],
    [39, "幻影步 Lv.1", "silver", 45, "FLEE +50、10% 機率無視魔法傷害，結束後 25 秒移速與攻速減半", 2035],
    [40, "雷拉多露水", "silver", 25, "MHP +17%，範圍 15×15", 2431],
    [41, "魔力之歌", "silver", 25, "回復 SP 20%、SP 自然恢復力 +250%", 2427],
    [42, "無限哼唱聲", "silver", 25, "需樂器或鞭子施放。詠唱不中斷、全屬性魔法傷害 +20%，未計額外課程加成", 2434],
    [43, "巨人靈魂", "silver", 30, "DEF +300、MDEF +40，300 秒", 2596],
    [44, "影子靈魂", "silver", 30, "CRI +20、ASPD +3，300 秒", 2597],
    [45, "隼鷹靈魂", "silver", 30, "ATK +50、HIT +15，300 秒", 2598],
    [46, "精靈靈魂", "silver", 30, "MATK +50、變動詠唱 -10%，300 秒", 2599],
    [47, "魔法省悟 Lv.1", "silver", 25, "魔法傷害取武器 MATK 上限，SP 消耗 +25%，60 秒", 2206],
    [48, "光耀天命", "gold", 25, "無視 MRES 25%，240 秒，不等同無視 MDEF", 5271],
    [49, "神聖防護", "gold", 25, "無視 RES 25%，240 秒，不等同無視 DEF", 5272],
    [50, "全心奉獻", "gold", 20, "SPL、WIS、STA 各 +10，240 秒", 5281],
    [51, "祝福讚歌", "gold", 20, "POW、CRT、CON 各 +10，240 秒", 5282],
    [52, "暮色小夜曲", "gold", 30, "S.MATK +15，範圍 23×23", 5362],
    [53, "音樂劇插曲", "gold", 30, "RES +30，範圍 23×23", 5361],
    [54, "普隆德拉進行曲", "gold", 30, "P.ATK +15，範圍 23×23", 5364],
    [55, "護身符", "gold", 20, "每 3 秒回復 HP，基礎 2500 加符咒研究等級 ×250，另受等級與 CRT 影響，300 秒", 5418],
    [56, "武士符", "gold", 20, "P.ATK +10，300 秒", 5419],
    [57, "法師符", "gold", 20, "S.MATK +10，300 秒", 5420],
    [58, "五行符", "gold", 20, "對水、風、地、火、無屬性敵人物理及魔法傷害 +20%，300 秒", 5423],
    [59, "奧丁之神力", "gold", 35, "ATK、MATK +100，DEF、MDEF -40（沿用本站設定）", 2537],
    [60, "奧丁的祝福", "gold", 100, "近距、遠距物理傷害及全屬性魔法傷害各 +100%（本服自訂）", null],
  ].map(([id,name,tier,cost,description,skillId])=>({id,name,tier,cost,description,skillId,level:levelFor(id),infoOnly:infoOnly.has(id)}));
  const defaultBudget = 300;
  const maxChoices = 10;
  const tierNames = {'copper':'VIP銅卡','silver':'VIP銀卡','gold':'VIP金卡'};

  const supportSkills = {
    '聖母之祈福':['assumptio',5], '全心奉獻':['fidus',5], '祝福讚歌':['benedictum',5],
    '加速術':['increaseAgi',10], '天使之賜福':['blessing',10], '心神凝聚':['focus',10],
    '風之步':['windWalk',10], '神威祈福':['impositio',5], '聖母之頌歌':['magnificat',5], '天使之障壁':['angelus',10],
    '犧牲祈福':['suffragium',3], '刺客的黃昏':['sunset',10], '布萊奇之詩':['bragi',10], '聖典':['sacrament',5]
  };
  const battleEffects = {
    '大聲吶喊':[['STR',4],['ATK',30]],
    '念':[['STR',5],['INT',5]],
    '霸體':[['MDEF',10]],
    '命中率遞增':[['HIT',20],['DEX',4],['AGI',4]],
    '蝦群':[['ATK',10,'%'],['MATK',10,'%']],
    '幸運之頌歌':[['LUK',30]],
    '狙殺瞄準':[['ATK',20,'%'],['CRI',10],['HIT',30,'%']],
    '集中攻擊':[['ATK',15,'%'],['HIT',50],['DEF',-15,'%']],
    '伊登的蘋果':[['MHP',20,'%'],['被治癒量',20,'%']],
    '女神之吻':[['CRI',10],['暴擊傷害',20,'%']],
    '哼唱之音':[['HIT',40]],
    '為您服務':[['MSP',20,'%'],['技能 SP 消耗',-15,'%']],
    '戰鼓震天':[['ATK',40],['DEF',75]],
    '贖罪':[['無視全種族物理防禦',25,'%'],['無視 MDEF',25,'%']],
    '打擊強化':[['ATK',100]],
    '雷拉多露水':[['MHP',17,'%']],
    '幻影步 Lv.1':[['FLEE',50]],
    '無限哼唱聲':[['全屬性魔法傷害',20,'%']],
    '巨人靈魂':[['DEF',300],['MDEF',40]],
    '影子靈魂':[['CRI',20],['ASPD',3]],
    '隼鷹靈魂':[['ATK',50],['HIT',15]],
    '精靈靈魂':[['MATK',50],['變動詠唱',-10,'%']],
    '暮色小夜曲':[['S.MATK',15]],
    '音樂劇插曲':[['RES',30]],
    '法師符':[['S.MATK',10]],
    '普隆德拉進行曲':[['P.ATK',15]],
    '武士符':[['P.ATK',10]],
    '五行符':[['對五行屬性敵人傷害',20,'%']],
    '奧丁之神力':[['ATK',100],['MATK',100],['DEF',-40],['MDEF',-40]],
    '奧丁的祝福':[['近/遠距離物理傷害',100,'%'],['全屬性魔法傷害',100,'%']]
  };

  const fiveElements = new Set(['water','wind','earth','fire','neutral']);
  const automaticByMode = {
    magic:[60,59],
    physical:[60,59,54,56,10,35,45,6]
  };

  const souls=new Set([43,44,45,46]);
  function selection({budget=defaultBudget,selected,vip,discount=0,automatic=false,mode,element,critical}){
    let spentHundredths = 0;
    function quote(entry,auto=false){
      const {id,tier,cost} = entry;
      const basePrice = cost ?? selected.get(id);
      const cents = Number.isFinite(basePrice) ? Math.round(basePrice*(100-discount)) : null;
      const eligible = !tier || vip.has(tier);
      return {...entry,price:cents===null?null:cents/100,cents,eligible,automatic:auto};
    }
    const choices = entries.filter(({id})=>selected.has(id)).slice(0,maxChoices).map(entry=>quote(entry));
    let soul;
    for(const choice of choices){
      if(choice.eligible && souls.has(choice.id)){
        if(soul){choice.eligible=false;choice.conflict=soul;}
        else soul=choice.name;
      }
    }
    for(const choice of choices)if(choice.eligible && choice.cents!==null)spentHundredths += choice.cents;
    const limit = budget*100;
    const overBudget = spentHundredths>limit;
    if(automatic && discount>0 && !overBudget && automaticByMode[mode]){
      const priority = [...automaticByMode[mode],...(fiveElements.has(element)?[58]:[]),...(critical?[28]:[])];
      for(const id of priority){
        if(choices.length>=maxChoices)break;
        if(selected.has(id))continue;
        const choice = quote(entries.find(entry=>entry.id===id),true);
        if((soul && souls.has(id)) || !choice.eligible || choice.cents===null || spentHundredths+choice.cents>limit)continue;
        choices.push(choice);
        spentHundredths += choice.cents;
      }
    }
    const active = overBudget ? [] : choices.filter(choice=>choice.eligible && Number.isFinite(choice.price));
    const levels = {};
    const effects = active.flatMap(({name})=>{
      if(supportSkills[name]){
        const [key,level] = supportSkills[name];
        levels[key] = level;
      }
      return (battleEffects[name]||[]).map(([label,value,unit=''])=>({source:'右上角 Buff・'+name,name:label,value,unit}));
    });
    return {mode,budget,spent:spentHundredths/100,remaining:(limit-spentHundredths)/100,overBudget,choices,active,levels,effects,discount};
  }

  // Stat changes can alter a skill's base, so project each stat subset through
  // the skill calculator. The other buffs modify additive damage inputs only.
  const statIds=new Set([2,3,4,6,7,8,9,18,26,40,50,51]);
  const attackIds=new Set([10,17,22,23,28,31,34,35,42,45,46,47,52,54,56,57,58,59,60,61]);
  function optimize({maxBudget=defaultBudget,vip,mode,critical,element,budget=defaultBudget,discount=0,custom=new Map()},project){
    const limit=Math.round(Math.min(maxBudget,budget)*100);
    const stats=[],direct=[],fillers=[];
    for(const entry of entries){
      const {id,tier}=entry;
      const cost=entry.cost??custom.get(id);
      if((tier && !vip.has(tier)) || !Number.isFinite(cost) || cost<0)continue;
      const cents=Math.round(cost*(100-discount));
      if(cents>limit || (id===28 && !critical) || (id===58 && !fiveElements.has(element)))continue;
      const item={id,cents};
      if(statIds.has(id))stats.push(item);
      else if(attackIds.has(id)){
        if(mode!=='magic' && [42,46,47,52,57].includes(id))continue;
        if(mode==='magic' && [22,23,31,35,45,54,56,61].includes(id))continue;
        direct.push(item);
      }else if([5,15,16,20,21,24,25,29,30,33,39,53].includes(id))fillers.push(item);
    }
    const empty=project([]);
    if(!empty)return null;
    const changes=direct.map(item=>{
      const one=project([item.id]);
      const delta=[];
      for(const key of Object.keys(empty.inputs)){
        const value=one.inputs[key]-empty.inputs[key];
        if(value)delta.push([key,value]);
      }
      if(!delta.length)fillers.push(item);
      return {...item,delta};
    }).filter(item=>item.delta.length);
    fillers.sort((a,b)=>a.cents-b.cents);
    let best=null;
    const chosen=[],seen=new Map();
    function scoreDirect(start,cents,model){
      const hit=model.score();
      if(Number.isFinite(hit) && (!best || hit>best.hit || hit===best.hit && cents<best.cents)){
        best={hit,cents,ids:chosen.slice()};
      }
      if(chosen.length===maxChoices)return;
      for(let i=start;i<changes.length;i++){
        const item=changes[i];
        if(cents+item.cents>limit)continue;
        chosen.push(item.id);
        const original=[];
        for(const [key,value] of item.delta){
          original.push(model.inputs[key]);
          model.inputs[key]+=value;
        }
        scoreDirect(i+1,cents+item.cents,model);
        item.delta.forEach(([key],j)=>model.inputs[key]=original[j]);
        chosen.pop();
      }
    }
    function scoreStats(start,cents){
      const model=chosen.length?project(chosen):empty;
      if(!model)return;
      const prior=seen.get(model.key)||[];
      if(!prior.some(([slots,price])=>slots<=chosen.length && price<=cents)){
        prior.push([chosen.length,cents]);
        seen.set(model.key,prior);
        scoreDirect(0,cents,model);
      }
      if(chosen.length===maxChoices)return;
      for(let i=start;i<stats.length;i++){
        const item=stats[i];
        if(cents+item.cents>limit)continue;
        chosen.push(item.id);
        scoreStats(i+1,cents+item.cents);
        chosen.pop();
      }
    }
    scoreStats(0,0);
    if(!best)return null;
    // Fill remaining slots only when doing so preserves the highest hit.
    const extra=[];
    for(const item of [...stats,...fillers].sort((a,b)=>a.cents-b.cents)){
      if(best.ids.length===maxChoices)break;
      if(best.ids.includes(item.id)||best.cents+item.cents>limit)continue;
      if((item.id===24 && best.ids.includes(25))||(item.id===25 && best.ids.includes(24)))continue;
      const next=project([...best.ids,item.id]);
      if(!next || next.score()<best.hit-1e-6)continue;
      best.ids.push(item.id);
      best.cents+=item.cents;
      extra.push(item.id);
    }
    return {...best,extra};
  }

  return {entries,tierNames,defaultBudget,maxChoices,selection,optimize};
})();

if(typeof module!=='undefined' && module.exports)module.exports = STARRO_POINT_BUFFS;
