/* Shared simulator calculation rules: preserve existing slot and effect semantics. */
(function(root){
'use strict';
const ALIAS={
 "Int":"INT","Str":"STR","Agi":"AGI","Vit":"VIT","Dex":"DEX","Luk":"LUK",
 "Cri":"CRI","C.Rate":"C.RATE","C.rate":"C.RATE","Pow":"POW","Spl":"SPL","Con":"CON","Crt":"CRT",
 "P.Atk":"P.ATK","P.atk":"P.ATK","PATK":"P.ATK","S.Matk":"S.MATK","S.matk":"S.MATK","SMATK":"S.MATK","/S.MATK":"S.MATK",
 "MaxHP":"MHP","MaxSP":"MSP","AllState":"ALL","暴擊傷害":"爆擊傷害","爆擊傷害":"爆擊傷害","全屬性魔法攻擊傷害":"全屬性魔法傷害","全屬性魔法傷害":"全屬性魔法傷害","遠距離物理攻擊力":"遠距離傷害","遠距離物理攻擊傷害":"遠距離傷害","遠距離物理傷害":"遠距離傷害","遠程物理傷害":"遠距離傷害","遠距離攻擊傷害":"遠距離傷害","遠距離物理攻擊":"遠距離傷害","近/遠距離物理攻擊傷害":"近/遠距離傷害","近/遠距離物理傷害":"近/遠距離傷害","遠/近距離物理攻擊傷害":"近/遠距離傷害","遠/近距離物理傷害":"近/遠距離傷害","近/遠距離傷害":"近/遠距離傷害","近/遠距離物理攻擊力":"近/遠距離傷害","近距離與遠距離物理攻擊力":"近/遠距離傷害","近距離與遠距離的物理傷害":"近/遠距離傷害",
 "全技能終傷":"技能終傷","所有技能終傷":"技能終傷"
};
const CONDITIONAL=["每","當","時","機率","精煉","Base","base","基礎","習得","裝備一件","達到","以上","以下","依照","根據"];
function normalizeLabel(label){
  label=label.trim().replace(/^[且並和及同時]+/,"").replace(/^(增加|提升|減少)/,"").trim();
  return /^allstate$/i.test(label) ? 'ALL' : ALIAS[label]||label;
}
function addStat(map,label,val,isPct){
  label=normalizeLabel(label);
  if(!label || label.length>55)return;
  // Known combined stats: one written bonus applies to both.
  const combo={
    "ATK/MATK":["ATK","MATK"],
    "P.ATK/S.MATK":["P.ATK","S.MATK"],
    "P.Atk/S.M.Atk":["P.ATK","S.MATK"],
    "RES/MRES":["RES","MRES"],
    "近/遠距離傷害":["近距離傷害","遠距離傷害"]
  };
  const labels=combo[label]||[label];
  for(const l0 of labels){
    const l=normalizeLabel(l0);
    const k=l+(isPct?"%":"");
    map.set(k,(map.get(k)||0)+val);
  }
}
function parseDirect(effect){
  const map=new Map(), conditions=[];
  const text=effect.replaceAll("＋","+").replaceAll("－","-").replaceAll("﹑","、");
  const clauses=text.split(/([，。；;])/);
  let conditionalPrefix = false;
  for(let index=0;index<clauses.length;index+=2){
    const rawClause = clauses[index].trim();
    const conditional = conditionalPrefix || /^(?:當|每|精煉|若|裝備|Base Lv)[^、]*時/.test(rawClause);
    conditionalPrefix = conditional && clauses[index+1]==='，';
    const parts = rawClause.split('、').filter(part=>{
      const direct = part.trim().match(/^(全技能|技能(?:「[^」]+」(?:及「[^」]+」)*)?|\[[^\]]+\])(?:的)?冷卻(?:時間)?\s*([+-])\s*(\d+(?:\.\d+)?)\s*秒$/);
      if(!direct)return true;
      if(conditional){conditions.push(part.trim());return false;}
      const skill = direct[1].startsWith('[') ? '技能「'+direct[1].slice(1,-1)+'」' : direct[1];
      addStat(map,skill+'冷卻',Number(direct[2]+direct[3]),false);
      return false;
    });
    const clause = parts.join('、');
    if(!clause)continue;
    if(CONDITIONAL.some(w=>clause.includes(w))){
      conditions.push(clause);
      continue;
    }
    // Split only where each fragment is often an independent stat.
    let found=false;
    for(const part of parts){
      const rx=/(.{1,55}?)\s*([+-])\s*(\d+(?:\.\d+)?)\s*(%)?/g;
      let m;
      while((m=rx.exec(part))){
        let label=m[1].trim();
        // If previous value text leaked into label, take tail after punctuation.
        label=label.split(/[：:]/).pop().trim();
        const val=(m[2]==="-"?-1:1)*Number(m[3]);
        addStat(map,label,val,!!m[4]);
        found=true;
      }
    }
    if(!found) conditions.push(clause);
  }
  return {map,conditions};
}
function slotItemKey(name){
  return String(name||"")
    .normalize("NFKC")
    .replace(/\s+/g," ")
    .trim()
    .toLowerCase();
}
const keyOf=it=>(it.group==='JRO收藏'?'特殊收藏':it.group)+'|'+it.row+'|'+it.name;
const progressKey='starro_collection_selected';
const normalizeSavedKey=k=>typeof k==='string'?k.replace(/^JRO收藏\|/,'特殊收藏|'):'';
function loadSelection(){
  try{
    const keys=JSON.parse(root.localStorage.getItem(progressKey)||'[]');
    return new Set(Array.isArray(keys)?keys.map(normalizeSavedKey).filter(Boolean):[]);
  }catch{return new Set();}
}
function collectionItems(base,custom){
  if(!Array.isArray(custom))return base;
  const existing=new Set(base.map(keyOf));
  return base.concat(custom.filter(x=>x&&typeof x.name==='string'&&!existing.has(keyOf(x))).map((x,i)=>({
    ...x,group:x.group==='JRO收藏'?'特殊收藏':(x.group||'自訂收藏'),row:x.row||900000+i,
    slot:Number(x.slot)||0,required:Array.isArray(x.required)?x.required:[]
  })));
}
function statBonus(key,map){
  let total=map.get(key)||0;
  if(['STR','AGI','VIT','INT','DEX','LUK'].includes(key)){
    total+=(map.get('ALL')||0)+(map.get('All')||0)+(map.get('全能力')||0);
  }
  if(['POW','STA','WIS','SPL','CON','CRT'].includes(key)){
    total+=(map.get('全特殊屬性')||0)+(map.get('四轉特殊屬性')||0);
  }
  return total;
}
const collectionUsageLabels=Object.freeze({cooldown:"冷卻",physical:"物理",magic:"法系",common:"通用"});
const commonEffectLabels=Object.freeze({
 generalDamage:"通用增傷",allStats:"全屬性增加",allTraits:"全特殊屬性",criticalDamage:"爆傷／爆擊終傷",
 criticalRate:"爆擊率／C.RATE",skillDamage:"指定技能增傷",otherStats:"其他面板素質",
 timing:"冷卻／詠唱／延遲",recovery:"HP／SP／治療",defense:"防禦／抗性",other:"功能及其他"
});
const commonEffectPatterns={
 generalDamage:/(?:物理\s*[/與和或及]\s*魔法|魔法\s*[/與和或及]\s*物理)(?:的)?(?:攻擊力?|(?:攻擊)?傷害|(?:攻擊)?最終傷害|(?:攻擊)?終傷)\s*(?:\+|增加|提高|提升)|(?:全技能|所有技能|技能)(?:的)?(?:最終傷害|終傷|傷害)\s*(?:\+|增加|提高|提升)|對[^，,、。；;]*(?:魔物|敵人|怪物|對象)(?:的)?最終傷害\s*(?:\+|增加|提高|提升)/,
 allStats:/(?:\bALL(?:\s*STATES?)?\b|全屬性|全能力|所有素質|全部素質|全基本素質|全素質)\s*(?:\+|增加|提高|提升)/i,
 allTraits:/(?:全|所有|四轉)?(?:特殊屬性|特性素質|特質點素質)(?:\s*ALL)?\s*(?:\+|增加|提高|提升)/i,
 criticalDamage:/(?:(?:爆擊|暴擊)(?:最終傷害|終傷|傷害)|爆傷|暴傷)\s*(?:\+|增加|提高|提升)/,
 criticalRate:/(?:\bCRI\b|\bC\.?RATE\b|爆擊率|暴擊率|爆擊值|暴擊值)/i,
 skillDamage:/(?:「[^」]+」|『[^』]+』|\[[^\]]+\])(?:的)?(?:傷害|終傷|最終傷害)\s*(?:\+|增加|提高|提升)/,
 otherStats:/\b(?:P\.?ATK|S\.?MATK|ATK|MATK|STR|AGI|VIT|INT|DEX|LUK|POW|STA|WIS|SPL|CON|CRT|ASPD|HIT|FLEE)\b\s*(?=[+/-])|完全迴避|攻擊後延遲/i,
 timing:/技能冷卻|冷卻時間|詠唱|(?:技能後|共通|共同)延遲/,
 recovery:/\b(?:MHP|MSP|Max\s*HP|Max\s*SP|HP|SP)\b|回復|恢復|治癒|治療|治愈/i,
 defense:/\b(?:DEF|MDEF|RES|MRES)\b|抗性|耐性|受到|承受|減傷|反射傷害/i
};
const reviewedJroUsage=new Map([
  ...[
    "6|傳奇榮光","8|奴隸的反撲","30|星座之印的力量","32|星座之印的集中","37|魔幻宇宙的秘密",
    "42|五行剛勇的力量","44|決鬥者遺產","52|動力機械之力","54|昇華●奴隸的反撲","68|瓦爾基里的神吟",
    "71|萬神陣列","79|絕望之神的憤怒","81|阿沙瓦希什塔的火焰","84|英雄擁護者的記憶","87|淬鍊星座之印的力量",
    "89|淬鍊星座之印的集中","96|異常乖巧的絕望之神","100|花冠的戰意","108|艾勒梅斯組合","110|陳理歐組合",
    "119|命運之輪組合","123|伍坦防禦組合","139|吉芬小偷組合","140|奧樂德組合","160|米古爾組合",
    "162|包理查組合","169|叛亂者埃琳娜博克巴組合","180|封印MVP組合(7)","185|古王克羅札組合","197|暴雪天使組合",
  ].map(key=>[key,"physical"]),
  ...[
    "9|八卦之力","34|星座之印的魔力","38|虛神的監視","40|元素再誕的共鳴","51|邪龍的毀滅",
    "55|昇華●八卦之力","65|永久凍土的覺醒","72|吸血鬼的火花","74|驚駭幻獸之略","78|傳奇重現",
    "80|魔王夢羅克之元素","91|淬鍊星座之印的魔力","95|異常乖巧的魔王","101|浮空的秘術","111|西里亞組合",
    "113|凱特莉娜組合","120|愚者組合","141|伊佛德斯組合","164|尼西M.海涅組合","170|秘密之翼雷基組合",
    "181|封印MVP組合(8)","184|公主●梅爾組合","187|死亡女巫組合",
  ].map(key=>[key,"magic"]),
  ...[
    "5|不滅的審判","7|星星的守護","10|迷彩的偽裝","11|死亡救贖","12|暴君之言",
    "13|銀爪的光輝","14|秘銀之光","15|暴風的榮光","16|魔法天體象徵","17|侵蝕世界的詛咒",
    "18|雙子命運","19|貴族支配力量","20|惡靈呻吟地獄","21|烏爾的思念","22|元素繼承之王",
    "23|小黑貓的祝福","24|天地樹的氣息","25|黑暗的祝聖信仰","26|流浪惡魔家族","27|攜帶耳機之音",
    "28|風暴之環的幻滅","29|守護英雄克勞斯","31|星座之印的體力","33|星座之印的創造","35|星座之印的智慧",
    "36|覺醒阿爾忒彌斯力量","39|劍禪的智慧","41|天涯雙生之火","43|克勞斯的恩典","45|布蘭佩奇之帽",
    "46|幽靈貓耳之力","47|科學家的穿越","48|黎明鬼火","49|災難王者","50|美沙亭的重力",
    "53|昇華●星星的守護","56|昇華●迷彩的偽裝","57|昇華●死亡救贖","58|昇華●暴君之言","59|昇華●暴風的榮光",
    "60|赤蛇野豹之刃","61|普隆德拉精靈秘典","62|星座生存法則","63|昇華●銀爪的光輝","64|昇華●天地樹的氣息",
    "66|瓦伊里亞傳承","67|終焉的御守","69|影子華麗金屬光芒","70|超載次元連結","73|伊卡魯斯的喧鬧",
    "75|群星閃耀","76|魔劍士的審判","77|天龍詛咒","82|萬象許可之印","83|王家情緣",
    "85|德拉科之力","86|蓉可兒魅力追擊","88|淬鍊星座之印的體力","90|淬鍊星座之印的創造","92|淬鍊星座之印的智慧",
    "93|異常乖巧的女武神","94|異常乖巧的魔劍士","97|循環的步伐","98|信仰的誓約","99|王權的威壓",
    "102|天秤的裁決","103|神聖的加護","104|蘇斯的覺醒","106|賽依連組合","107|迪文組合",
    "109|科迪組合","112|蘭達組合","114|哈沃得組合","115|瑪嘉雷特組合","116|特蘭提尼組合",
    "117|歐帕奇爾組合","118|普拉梅姆組合","121|女教皇組合","122|吉特巴組合","126|光芒泰迪組合",
    "127|憤怒月夜貓組合","128|憤怒德古拉伯爵組合","130|無語的蟻后組合","131|混沌巴風特組合","132|深淵魔鬼大烏賊組合",
    "133|大王喵喵組合","134|畢尤組合","135|火焰狼組合","136|破壞的達納托斯的記憶組合","137|邪心獵人伊芙組合",
    "138|歐內斯特組合","142|吉芬流氓組合","143|培坎納比恩組合","144|狄瓦伊組合","145|波伊塔塔組合",
    "146|汙染黑暗之王組合","147|無限MVP組合","148|席琳基米組合","149|冰狼組合","150|凱美拉組合",
    "151|草寇組合","152|驚駭森靈組合","153|喬伊亞組合","154|將軍大賢組合","155|莎拉組合",
    "157|席瓦帕組合","158|夢羅克組合","159|希梅爾茲組合","161|EL-A17T組合","163|史皮卡奈里烏思組合",
    "165|弗里德里希S.海涅組合","166|艾格尼絲雷根弗賴格組合","167|克羅內克G.海涅組合","168|叛亂者艾絲特組合","171|斯基亞奈里烏思組合",
    "172|愛子魏格納組合","173|凱瑟琳凱渥寶樂格組合","174|封印MVP組合(1)","177|封印MVP組合(4)","178|封印MVP組合(5)",
    "179|封印MVP組合(6)","182|封印MVP組合(9)","183|封印MVP組合(10)","186|黃金蟲組合","188|甜心組合",
    "189|墮落生命組合","190|蛋黃波利組合","191|施密特國王組合","192|夏日的女皇組合","193|骷髏迪塔勒泰晤勒斯組合",
    "194|聖地清掃班長組合","195|究極拉斯甘德組合","196|墮落天使冰蝸牛組合",
    "124|古代塔奧群組合","125|不祥烏龜組合","129|甦醒水晶龍組合","156|青冠龍組合",
    "175|封印MVP組合(2)","176|封印MVP組合(3)",
  ].map(key=>[key,"common"]),
]);
function physicalDistance(text){
 const both=/(?:近\s*[/與和或及]?\s*遠|遠\s*[/與和或及]?\s*近)(?:距離|距|程)/.test(text);
 return {melee:both||/(?:近距|近戰)/.test(text),ranged:both||/(?:遠距|遠程)/.test(text)};
}

function normalizeUsageEffect(effect){
 return String(effect||'').normalize('NFKC').trim()
  .replace(/[﹑､]/g,'、').replace(/[−－]/g,'-')
  .replace(/(近|遠)[、，,](遠|近)(?=距)/g,'$1/$2')
  .replace(/(物理|魔法)[、，,](魔法|物理)(?=攻擊|傷害|終傷|最終傷害)/g,'$1/$2');
}

function collectionCommonEffects(item){
 const tags=new Set();
 for(const fragment of normalizeUsageEffect(item.effect).split(/[。，,、；;]/)){
  const timing=fragment.search(/時(?!間|空|光|裝)/);
  const reward=fragment.slice(timing+1).trim();
  for(const [key,pattern] of Object.entries(commonEffectPatterns)){
   if(key==='allStats'&&commonEffectPatterns.allTraits.test(reward))continue;
   if((key==='generalDamage'||key==='criticalDamage')&&/^(?:受到|承受|所受)/.test(reward))continue;
   if(pattern.test(reward))tags.add(key);
  }
 }
 if(!tags.size)tags.add('other');
 return tags;
}

function collectionUsageTags(item){
 const tags=new Set();
 const effect=normalizeUsageEffect(item.effect);
 if(!effect || /^(?:內容暫無|尚無效果說明|待確認|效果待補)[。.]?$/.test(effect))return tags;
 const support=/\b(?:AGI|VIT|DEX|LUK|STA|WIS|MHP|MSP|MAXHP|MAXSP|DEF|MDEF|RES|MRES|ASPD|CRI|C\.RATE)\s*\+|(?:治癒|爆擊|暴擊)|詠唱|後延遲|消耗量|偷竊|擊退|抗性|耐性|受到|承受|反射傷害/i;
 const cooldown=/冷卻(?:時間)?\s*(?:-\s*\d|減少|縮短)|(?:縮短|減少)[^，。、；;]*冷卻/;
 const defense=/^(?:受到|承受|減少[^。]*反射)|(?:抗性|耐性)\s*\+/;
 const dual=/(?:物理\s*[/與和或及]\s*魔法|魔法\s*[/與和或及]\s*物理)(?:攻擊力?|傷害|終傷|最終傷害)\s*(?:\+|增加|提升)|(?:\bATK\s*[/與和及]\s*MATK|P\.ATK\s*[/與和及]\s*S\.MATK)\s*\+/i;
 const physical=/(?:^|[^\w.])(?:P\.ATK|PATK|ATK|STR|POW)\s*\+|(?:物理|近距離|遠距離|遠程)(?:物理)?(?:攻擊力?|傷害|終傷|最終傷害)\s*(?:\+|增加|提升)/i;
 const magic=/(?:^|[^\w.])(?:S\.MATK|SMATK|MATK|INT|SPL)\s*\+|魔法(?:攻擊力?|傷害|終傷|最終傷害)\s*(?:\+|增加|提升)/i;
 const addPhysical=({melee,ranged})=>{
  tags.add('physical');
  if(melee||!ranged)tags.add('melee');
  if(ranged||!melee)tags.add('ranged');
 };
 for(const sentence of effect.split(/[。；;]/)){
  let scope={melee:false,ranged:false};
  for(const part of sentence.split(/[，,、]/)){
   const at=part.search(/時(?!間|空|光|裝)/);
   if(at!==-1)scope=physicalDistance(part.slice(0,at));
   const reward=(at===-1?part:part.slice(at+1)).trim();
   if(cooldown.test(reward))tags.add('cooldown');
   if(support.test(reward)||cooldown.test(reward))tags.add('common');
   if(!reward||defense.test(reward))continue;
   if(magic.test(reward)||dual.test(reward))tags.add('magic');
   if(physical.test(reward)||dual.test(reward)){
    const distance=physicalDistance(reward);
    addPhysical(distance.melee||distance.ranged?distance:scope);
   }
  }
 }
 const reviewed=['特殊收藏','JRO收藏'].includes(item.group) && reviewedJroUsage.get(item.row+'|'+item.name);
 if(!tags.has('physical')&&!tags.has('magic')){
  if(reviewed==='physical')addPhysical({melee:false,ranged:false});
  if(reviewed==='magic')tags.add('magic');
 }
 if(!tags.size || (tags.has('physical')&&tags.has('magic')))tags.add('common');
 return tags;
}
function calculate(items,selected){
 const picked=(items||[]).filter(it=>selected.has(keyOf(it)));
 const totals=new Map(),conditions=[];
 const slots={normal:{items:new Set(),raw:0,hidden:0},special:{items:new Set(),raw:0,hidden:0}};
 for(const it of picked){
   const p=parseDirect(String(it.effect||''));
   for(const [k,v] of p.map)totals.set(k,(totals.get(k)||0)+v);
   if(p.conditions.length)conditions.push({name:it.name,effects:p.conditions.join('；')});
   const group=it.group==='普通收藏'?slots.normal:['特殊收藏','JRO收藏'].includes(it.group)?slots.special:null;
   if(!group)continue;
   const count=Math.max(0,Number(it.slot)||0),req=(it.required||[]).filter(x=>String(x||'').trim());
   group.raw+=count;
   for(const name of req)group.items.add(slotItemKey(name));
   group.hidden+=Math.max(0,count-req.length);
 }
 const normal=slots.normal.items.size+slots.normal.hidden,special=slots.special.items.size+slots.special.hidden;
 const saved=Math.max(0,slots.normal.raw+slots.special.raw-normal-special);
 const order=['STR','AGI','VIT','INT','DEX','LUK','ALL','POW','STA','WIS','SPL','CON','CRT','ATK','ATK%','MATK','MATK%','P.ATK','S.MATK','CRI','C.RATE','MHP','MHP%','MSP','MSP%','ASPD','ASPD%','HIT','FLEE','DEF','MDEF','爆擊傷害%','遠距離傷害%','近距離傷害%','技能終傷%','技能後延遲%'];
 const entries=[...totals.entries()].filter(([,v])=>Math.abs(v)>1e-9).sort((a,b)=>{
   const ai=order.indexOf(a[0]),bi=order.indexOf(b[0]);
   return ai>=0||bi>=0?(ai<0?999:ai)-(bi<0?999:bi):a[0].localeCompare(b[0],'zh-Hant');
 });
 return {count:picked.length,total:items.length,normal,special,saved,entries,conditions};
}
root.StarroCollectionSimulation=Object.freeze({
  calculate,parseDirect,slotItemKey,keyOf,progressKey,normalizeSavedKey,loadSelection,collectionItems,statBonus,
  collectionUsageTags,collectionUsageLabels,collectionCommonEffects,commonEffectLabels
});
if(typeof module!=='undefined'&&module.exports)module.exports=root.StarroCollectionSimulation;
})(typeof window==='undefined'?globalThis:window);
