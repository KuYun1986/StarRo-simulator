// Explicit keys keep selection stable when new combinations are added.
const GuildCollection=(()=>{
  const key='starro.guild.v1', items=[];
  const add=(id,name,description,materials,effects)=>items.push({id,name,description,materials,effects});
  const parts=(list,count,suffix='',prefix='')=>list.split('/').map(x=>prefix+x+suffix+' × '+count);
  const attack='攻擊/魔攻/近攻/遠攻/元素魔法/暴傷', stats='屬性/特殊屬性/特殊物攻/特殊魔攻/特殊爆傷';
  const range='近/遠距離物理傷害',magic='全屬性魔法傷害',traits='全特殊屬性';
  const curse=n=>[[range,n,'%'],['全屬性物理傷害',n,'%'],[magic,n,'%']];
  const boost=n=>[[range,n,'%'],[magic,n,'%']];
  const final=(kind,n)=>['物理','魔法'].map(t=>[kind+t+'攻擊時最終傷害',n,'%']);
  const extra=n=>['P.ATK','S.MATK','C.RATE'].map(t=>[t,n]);
  const cooldown=n=>['技能冷卻時間減少',n,'秒'];
  const cap=n=>['Buff 積分上限',n];
  const ignore=n=>[['無視全種族物理抗性',n,'%'],['無視全種族魔法抗性',n,'%']];
  for(const blessed of [false,true]){
    const title=blessed?'祝福':'樂園',id=blessed?'gem-b':'gem-a';
    const ingredients=list=>parts(list,blessed?200:300,'精華',blessed?'':'樂園');
    add(id+1,title+'攻擊組合','ATK、MATK、近遠距物攻、全屬性魔攻、爆傷 '+(blessed?'+5%，80 級再加 5%':'+1%'),ingredients(attack),l=>{
      const n=blessed?(l>=80?10:5):1;
      return [['ATK',n,'%'],['MATK',n,'%'],...boost(n),['爆擊傷害',n,'%']];
    });
    add(id+2,title+'抵抗組合',(blessed?'MHP +3%、RES/MRES +5':'MHP +2%、RES/MRES +3')+'、全種族及體型抗性 +1%'+(blessed?'，80 級全階級及屬性抗性 +1%':''),
      ingredients('種族抵抗/體型抵抗/'+(blessed?'階級抵抗/屬性抵抗/':'')+'生命/抵抗力'),l=>[
        ['MHP',blessed?3:2,'%'],['RES',blessed?5:3],['MRES',blessed?5:3],
        ...(blessed&&l>=80?['階級','屬性','種族','體型']:['種族','體型']).map(k=>['全'+k+'傷害抗性',1,'%'])]);
    add(id+3,title+'素質組合','全基本及特殊屬性、P.ATK、S.MATK、C.RATE '+(blessed?'+2，80 級再加 3':'+1'),ingredients(stats),l=>{
      const n=blessed?(l>=80?5:2):1;
      return [['全屬性',n],[traits,n],...extra(n)];
    });
  }
  const ur=[
    ['BUFF上限','Buff 積分上限 +25','AP/Buff上限/普攻/自詠',()=>[cap(25)],'解除','每 10 級上限 +5',a=>[cap(a*5)]],
    ['無視抗性','無視全種族物理及魔法抗性 3%','無視魔防/無視物防/完迴/反逆',()=>ignore(3),'屬性克制','每 20 級無視全種族物理及魔法抗性 +1%',(_,b)=>ignore(b)],
    ['冷卻速度','冷卻 −0.05 秒、ASPD +1','冷卻/攻速/距離/擴散',()=>[cooldown(.05),['ASPD',1]],'無敵','每 10 級冷卻 −0.01 秒',a=>[cooldown(a/100)]],
    ['詛咒攻擊','近遠物攻、全屬性物魔傷 +3%','魔法詛咒/近距詛咒/遠距詛咒/屬性詛咒',()=>curse(3),'莎拉','每 20 級近遠物攻、全屬性物魔傷 +1%',(_,b)=>curse(b)],
    ['爆發攻擊','攻擊時 1% 機率近遠物攻、全屬性魔傷 +20%，持續 10 秒','魔法爆發/近戰物理爆發/遠攻物理爆發/誘導',(_,proc)=>proc?boost(20):[],'再次施放','每 20 級近遠物攻、全屬性魔傷 +1%',(_,b)=>boost(b)],
    ...['範圍','單體'].map((k,i)=>[k+'攻擊特效','物魔'+k+'技能終傷 +3%',i?'物理單體/魔法單體/技能爆擊':'背刺/範圍/魔法範圍/爆擊傷害',()=>final(k,3),i?'物理素質爆發':'魔法素質爆發','每 20 級物魔'+k+'技能終傷 +1%',(_,b)=>final(k,b)]),
    ['恢復特效','物魔攻擊 0.5% 機率恢復傷害 1% 的 HP/SP','抗物反/抗魔反/祝福貪婪/抗性',()=>[],'魔法滲透','每 10 級 P.ATK、S.MATK、C.RATE +1',extra]
  ];
  for(const plus of [false,true])ur.forEach(([name,desc,list,base,single,more,gain],i)=>
    add('gem-ur'+i+(plus?'-plus':''),'[UR]'+name+'組合'+(plus?'(追加)':''),plus?more:desc,
      parts(plus?single:list,plus?10:200,'精華','[UR]'),plus?l=>gain(Math.floor(l/10),Math.floor(l/20)):base));
  const def=n=>['無視全種族物理防禦',n,'%'],mdef=n=>['無視全種族魔法防禦',n,'%'];
  function card(id,name,desc,list,fn){
    add('card-'+id,name,desc,list.split('/').map(x=>x.replace(/\*$/,'')+'卡片 × '+(x.endsWith('*')?5:15)),fn);
  }
  card(8,'陰間幽魂','無視全種族物防 2%','元靈武士/死靈騎士/死靈',()=>[def(2)]);
  card(9,'深淵惡魔','無視全種族魔防 2%','黑暗之王/魔鬼大烏賊/巴風特',()=>[mdef(2)]);
  card(10,'甲蟲王','MSP +0.6%、MDEF +5','黃金蟲/黃金女王甲蟲/女王甲蟲',()=>[['MSP',.6,'%'],['MDEF',5]]);
  card(11,'盾之勇者','MHP +0.6%、DEF +5','堅硬穆希貝斯寇/獸人英雄/RSX-0806',()=>[['MHP',.6,'%'],['DEF',5]]);
  card(12,'血魔之神','MHP、MSP +1%','塔奧群卡/嗒妮小姐/劇毒凱美拉',()=>[['MHP',1,'%'],['MSP',1,'%']]);
  card(13,'魔劍士','無視全種族物魔防 1%，90 級武器賦予浸透勁','魔劍士 達納托斯的記憶/破碎的魔劍士 達納托斯的記憶*/亡者君主*',l=>[def(1),mdef(1),...(l>=90?[['浸透勁',1]]:[])]);
  card(14,'狂鬥士','全階級物傷 +1%，90 級無視武器體型懲罰','海盜之王/烏龜將軍/虎王',l=>[['全階級物理傷害',1,'%'],...(l>=90?[['無視武器體型懲罰',1]]:[])]);
  card(15,'魔法師','全屬性魔傷 +1%','喬伊亞/深海的魔女/希梅爾茲幻影*',()=>[[magic,1,'%']]);
  card(16,'神聖主教','全階級魔傷 +1%，70 級治癒量 +20%','墨蛇君/白素貞/光芒泰迪熊',l=>[['全階級魔法傷害',1,'%'],...(l>=70?[['治癒量',20,'%']]:[])]);
  card(17,'逃脫者','技能後延遲 −1%，80 級移速 +100%（蒟蒻果凍）','月夜貓/蜂后/齊爾-D-01',l=>[['技能後延遲',-1,'%'],...(l>=80?[['移動速度',100,'%']]:[])]);
  card(18,'節能反射','SP 消耗 −10%，單體魔法反射率 1%，物理反傷 1%','獸人酋長/蟻后/法老王',()=>[['技能 SP 消耗',-10,'%']]);
  card(19,'汙染混沌之源','ATK +1%、水地屬性魔攻 +1%','汙染蜘蛛女王/汙染黑暗之王/混沌巴風特',()=>[['ATK',1,'%'],['水地屬性魔法攻擊',1,'%',['水','地']]]);
  card(20,'時光旅人','ASPD +1%、冷卻 −0.01 秒','阿特羅斯/時間支配者/歐內斯特 斯特凡˙傑克*',()=>[['ASPD',1,'%'],cooldown(.01)]);
  const relic=['妙勒尼的神話遺志','托爾的雷神之力','菲依雅女神的恩惠','奧丁神的祝福'];
  const gear=(id,name,desc,list,fn)=>add('gear-'+id,name+'組合',desc,list,l=>fn(Math.floor(l/10)));
  gear(1,'雷神力量','每 10 級 ATK +5、STR +1.5',['雷神之錘','雷神腰帶',...parts(relic.slice(0,2).join('/'),500)],a=>[['ATK',5*a],['STR',1.5*a]]);
  gear(2,'女神智慧','每 10 級 MATK +5、INT +1.5',['女神頸鍊','咖般塔音法杖',relic[2]+' × 1000'],a=>[['MATK',5*a],['INT',1.5*a]]);
  gear(3,'奧丁耐力','每 10 級 MHP +1%、VIT +1.5',['史雷普尼爾之靴','海爾伯樂超級神盾',relic[3]+' × 1000'],a=>[['MHP',a,'%'],['VIT',1.5*a]]);
  gear(4,'戰鬥之神','每 10 級全屬性抗性 +0.5%、技能後延遲 −0.5%',['+20 世界之光●阿斯富力咖[1]','+20 瓦爾哈拉之心●布林喜德[1]',...parts(relic.join('/'),1000)],a=>[['全屬性傷害抗性',a/2,'%'],['技能後延遲',-a/2,'%']]);
  ['鑰匙','之鎖','鑰匙圈'].forEach((k,i)=>{
    const stat=['S.MATK','P.ATK','C.RATE'][i];
    gear(i+5,'次元'+k,'全特殊屬性 +1，每 10 級 '+stat+' +1',['+20 (A級)次元'+k,'赫羅斯利亞世界之星 × 1000','赫羅斯利亞華麗金屬 × 1000','赫羅斯利亞的'+['信念','堅定','榮耀'][i]+' × 100'],a=>[[traits,1],[stat,a]]);
  });
  // Keep the preset fixed when more collections are added to the catalog.
  function duckPreset(){
    return new Set([
      'gem-a2','gem-a3','gem-b1','gem-b2','gem-b3',
      'gem-ur2','gem-ur3','gem-ur4','gem-ur5','gem-ur2-plus',
      ...Array.from({length:13},(_,i)=>'card-'+(8+i)),
      ...Array.from({length:7},(_,i)=>'gear-'+(1+i))
    ]);
  }
  function read(){
    try{
      const ids=JSON.parse(localStorage.getItem(key));
      if(Array.isArray(ids))return new Set(items.filter(x=>ids.includes(x.id)).map(x=>x.id));
    }catch{}
    return new Set();
  }
  function compute(ids,level,proc=false){
    const effects=[];
    for(const item of items)if(ids.has(item.id)){
      for(const [name,value,unit='',elements] of item.effects(level,proc)){
        if(value)effects.push({name,value,unit,elements,source:'公會收藏・'+item.name});
      }
    }
    return effects;
  }
  return {items,key,read,compute,duckPreset};
})();
if(typeof module!=='undefined')module.exports=GuildCollection;
