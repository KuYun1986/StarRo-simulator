/* Right-corner Buff list from the player’s RO_BUFF技能整理_效果補充.xlsm. */
const STARRO_POINT_BUFFS = (() => {
  'use strict';

  // Worksheet row, skill, required VIP, point cost, documented effect, RO skill icon ID. Row 61 added from the in-game list.
  const entries = [
    [2, "加速術", "", 5, "AGI +12、ASPD +10%（Lv10；依現行官方技能說明）", 29],
    [3, "天使之賜福", "", 5, "STR/INT/DEX 各 +10、HIT +20（Lv10；版本差異可能含解除詛咒）", 34],
    [4, "天使之障壁", "", 5, "VIT防禦力 +50%、MHP +500（Lv10；依現行官方技能說明）", 33],
    [5, "霸體", "", 5, "受到攻擊時不會被擊退／中斷移動；具承受攻擊次數與持續時間限制（依版本）", 8],
    [6, "大聲吶喊", "", 10, "STR+4、ATK +30", 155],
    [7, "心神凝聚", "", 0, "提升DEX/AGI並增加命中；實際倍率依版本", 45],
    [8, "念", "", 10, "STR/INT +5、持續時間: 90秒", 543],
    [9, "命中率遞增", "", 10, "提升HIT／命中率；實際數值依技能等級與版本", 506],
    [10, "蝦群", "", 15, "ATK+10%", 5040],
    [11, "美味活蝦派對", "", 15, "喵族輔助技能，提供持續恢復類效果；實際數值依版本", 5051],
    [12, "鮪魚派對", "", 20, "喵族防護技能，給予以目標MHP為基礎的護盾；實際比例依版本", 5039],
    [13, "超級初學者的靈魂", "", null, "悟靈士對超級初學者施放的靈魂連結；可解除死亡紀錄/提供特殊裝備與能力條件（依版本）", 451],
    [14, "霸邪之陣", "copper", 5, "抵擋物理傷害，護盾耐久與次數依技能等級而定。", 73],
    [15, "聖母之祈福", "copper", 7, "DEF +250、受到的恢復效果 +10%（Lv5；依現行技能說明）", 361],
    [16, "聖母之頌歌", "copper", 7, "提升SP自然恢復速度；舊版常見為SP恢復速度×2，版本可能不同", 74],
    [17, "神威祈福", "copper", 10, "ATK +25、MATK +25（Lv5；依現行技能說明）", 66],
    [18, "幸運之頌歌", "copper", 10, "提升LUK；舊版常見Lv10 LUK +30，並間接提升CRI/HIT/FLEE等", 75],
    [19, "活蝦", "copper", 7, "喵族恢復系技能；持續恢復HP，實際數值依版本", 5041],
    [20, "犧牲祈福", "copper", 10, "減少變動詠唱時間；現行說明最高約 -20%（版本差異大）", 67],
    [21, "風之步", "copper", 10, "提升移動速度與迴避率；實際數值依技能等級/版本", 383],
    [22, "狙殺瞄準", "copper", 15, "HIT+30%、ATK+20%、CRI+10", 380],
    [23, "集中攻擊", "copper", 15, "HIT +50、ATK +15%，同時DEF -15%（Lv5）", 357],
    [24, "刺客的黃昏", "copper", 15, "ASPD +20%（Lv10）", 320],
    [25, "布萊奇之詩", "copper", 15, "變動詠唱 -20%、共通技能後延遲 -30%（Lv10）", 321],
    [26, "伊登的蘋果", "copper", 15, "MHP +20%、受到的恢復效果 +20%（Lv10）", 322],
    [27, "勿忘我", "copper", 15, "降低敵人ASPD與移動速度；Lv10約ASPD -30%、移速 -20%", 328],
    [28, "女神之吻", "copper", 15, "CRI +10、暴擊傷害 +20%（Lv10）", 329],
    [29, "哼唱之音", "copper", 15, "HIT +40（Lv10）", 327],
    [30, "為您服務", "copper", 15, "MSP +20%、SP消耗 -15%（Lv10）", 330],
    [31, "戰鼓震天", "copper", 25, "DEF +75、ATK +40。ATK 計入哪一段待核對。", 309],
    [32, "不死神齊格弗里德", "copper", 25, "地/水/火/風抗性 +15%，多種異常狀態耐性 +25%（Lv5）", 313],
    [61, "武器值最大化", "", null, "勾選後物理攻擊取武器浮動上限，按基礎 ATK × 武器等級 × 5% 估算。VIP 與費用待核對，積分超額時暫停。", 114],
    [33, "聖典", "silver", null, "", 2515],
    [34, "贖罪", "silver", null, "", 2053],
    [35, "打擊強化", "silver", 15, "ATK +60", 2451],
    [36, "魔力劍", "silver", null, "", 2001],
    [37, "聖冕加護", "silver", null, "需裝備盾牌，降低受到的反射傷害。", 2311],
    [38, "手推車加速", "silver", null, "需裝備手推車，提升移動速度", 387],
    [39, "幻影步 Lv.1", "silver", null, "", 2035],
    [40, "雷拉多露水", "silver", 25, "MHP +17%（25P）", 2431],
    [41, "魔力之歌", "silver", null, "立即恢復SP並提升SP自然恢復力；Lv5常見SP恢復20%、自然恢復 +250%", 2427],
    [42, "無限哼唱聲", "silver", null, "", 2434],
    [43, "巨人靈魂", "silver", null, "", 2596],
    [44, "影子靈魂", "silver", null, "", 2597],
    [45, "隼鷹靈魂", "silver", 30, "ATK +50（30P）", 2598],
    [46, "精靈靈魂", "silver", null, "", 2599],
    [47, "魔法省悟 Lv.1", "silver", null, "魔法攻擊傷害固定以最高MATK計算、SP消耗 +25%；Lv1持續60秒", 2206],
    [48, "光耀天命", "gold", null, "", 5271],
    [49, "神聖防護", "gold", null, "", 5272],
    [50, "全心奉獻", "gold", null, "Lv.5 時 SPL、WIS、STA 各 +10", 5281],
    [51, "祝福讚歌", "gold", null, "Lv.5 時 POW、CRT、CON 各 +10", 5282],
    [52, "暮色小夜曲", "gold", null, "", 5362],
    [53, "音樂劇插曲", "gold", null, "", 5361],
    [54, "普隆德拉進行曲", "gold", 30, "PATK +15", 5364],
    [55, "護身符", "gold", null, "", 5418],
    [56, "武士符", "gold", 20, "PATK +10", 5419],
    [57, "法師符", "gold", null, "", 5420],
    [58, "五行符", "gold", 20, "對水、風、地、火、無屬性敵人的物理／魔法傷害 +20%", 5423],
    [59, "奧丁之神力", "gold", 35, "ATK、MATK+100，DEF、MDEF-40。", 2537],
    [60, "奧丁的祝福", "gold", 100, "近距離物理、遠距離物理、全屬性魔法傷害各 +100%", null],
  ].map(([id,name,tier,cost,description,skillId])=>({id,name,tier,cost,description,skillId}));
  const preset = ['伊登的蘋果','雷拉多露水','奧丁的祝福','普隆德拉進行曲','武士符','五行符','女神之吻'];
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
    '蝦群':[['ATK',10,'%']],
    '狙殺瞄準':[['ATK',20,'%'],['CRI',10],['HIT',30,'%']],
    '集中攻擊':[['ATK',15,'%'],['HIT',50],['DEF',-15,'%']],
    '伊登的蘋果':[['MHP',20,'%'],['被治癒量',20,'%']],
    '女神之吻':[['CRI',10],['暴擊傷害',20,'%']],
    '哼唱之音':[['HIT',40]],
    '為您服務':[['MSP',20,'%'],['技能 SP 消耗',-15,'%']],
    '戰鼓震天':[['DEF',75]],
    '打擊強化':[['ATK',60]],
    '雷拉多露水':[['MHP',17,'%']],
    '隼鷹靈魂':[['ATK',50]],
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
    for(const choice of choices)if(choice.eligible && choice.cents!==null)spentHundredths += choice.cents;
    const limit = budget*100;
    const overBudget = spentHundredths>limit;
    if(automatic && discount>0 && !overBudget && automaticByMode[mode]){
      const priority = [...automaticByMode[mode],...(fiveElements.has(element)?[58]:[]),...(critical?[28]:[])];
      for(const id of priority){
        if(choices.length>=maxChoices)break;
        if(selected.has(id))continue;
        const choice = quote(entries.find(entry=>entry.id===id),true);
        if(!choice.eligible || choice.cents===null || spentHundredths+choice.cents>limit)continue;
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
  const statIds=new Set([2,3,4,6,7,8,26,40,50,51]);
  const attackIds=new Set([10,17,22,23,28,35,45,54,56,58,59,60,61]);
  function optimize({vip,mode,critical,element,budget=defaultBudget,discount=0,custom=new Map()},project){
    const limit=Math.round(Math.min(defaultBudget,budget)*100);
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
        if(mode==='magic' && [10,22,23,35,45,54,56,61].includes(id))continue;
        direct.push(item);
      }else if([5,9,11,12,14,15,16,19,20,21,24,25,30,33].includes(id))fillers.push(item);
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

  return {entries,preset,tierNames,defaultBudget,maxChoices,selection,optimize};
})();

if(typeof module!=='undefined' && module.exports)module.exports = STARRO_POINT_BUFFS;
