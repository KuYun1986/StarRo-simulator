// Shared by the atlas and the calculator. Keep server-specific records ahead of TWRO defaults.
const StarroGearReference = (()=>{
  'use strict';
  const balloons = ['19143','19146','19147','19148','19149','19150','19151','19152','19153','19154'];
  const packs = ['20804','20805','20806','20807','20809','20811'];
  // The four-piece bonus is known only at +40. These local keys are not item numbers.
  const fortune = ['影子鎧甲','影子鞋子','影子耳環','影子墜子'].map(slot=>['fortune-'+slot,'影子運氣提升'+slot.slice(2),slot]);
  const doubles = [
    ['1270164','影子雙重強運手套(物理)','影子手套'],['1270165','影子雙重強運神盾(物理)','影子盾牌'],
    ['1270166','影子雙重強運手套(魔法)','影子手套'],['1270167','影子雙重強運神盾(魔法)','影子盾牌']
  ];
  const mammoth = [
    ['24679','影子神力猛瑪之力鎧甲','影子鎧甲'],['24680','影子神力猛瑪之力戰靴','影子鞋子'],
    ['24681','影子神力猛瑪之力耳環','影子耳環'],['24682','影子神力猛瑪之力墜子','影子墜子']
  ];
  const almighty = [['24339','影子全能耳環','影子耳環'],['24340','影子全能墜子','影子墜子']];
  const shadow = Object.fromEntries([...doubles,...fortune,...mammoth,...almighty].map(([id,...item])=>[id,item]));
  const choices = {
    頭上:['400368'],頭中:['19118'],頭下:['19095','19243',...balloons],鎧甲:['15186'],披肩:packs,
    鞋子:['470330','22101'],飾品左:['491106','490822'],飾品右:['490443'],盾牌:['460076']
  };
  const levels = {400368:20,470330:16,491106:20,490822:0,460076:15,...Object.fromEntries(packs.map(id=>[id,20]))};
  const gradeA = ['470330','491106','490822','460076'];
  function create(base,weapons,shoes,life,supplement){
    const gear = {...supplement.gear,...base.gear,...weapons.dimensional,...shoes.boots,...life.gear};
    for(const [id,[rows,notes,meta]] of Object.entries(supplement.upgrades)){
      const [name,slots,info,,, ...rest]=gear[id];
      gear[id]=[name,slots,{...info,...meta},rows,notes,...rest];
    }
    const cards = {...supplement.cards,...base.cards};
    const extraSets = [...supplement.sets];
    const verifiedCardsBySlot = {...base.verifiedCardsBySlot};
    const add = (ids,effects,notes=[])=>extraSets.push([ids,effects,{notes}]);
    const pct = (name,n,rule)=>[name,n,'%',rule];
    const drop = (n,rule)=>pct('掉寶率',n,rule);
    const exp = (n,rule)=>pct('擊殺經驗值',n,rule);
    const stats = (keys,n,rule,unit='')=>keys.split(' ').map(key=>[key,n,unit,rule]);
    const both = (kind,n,rule)=>['物理','魔法'].map(type=>pct(kind==='屬性'?'屬性魔物'+type:'全'+kind+type+'傷害',n,rule));
    const basic = 'STR AGI VIT INT DEX LUK', traits = 'POW STA WIS SPL CON CRT';
    const item = (id,name,rows,notes=[],meta={},sockets=1)=>{
      gear[id]=[name,sockets,{source:'道具說明',...meta},rows,notes,[]];
    };
    for(const id of ['19118','19095','19243',...balloons]){
      const [name,sockets,meta,,, ...rest] = gear[id];
      gear[id]=[name,sockets,meta,[drop(id==='19118'?4:id==='19095'?10:5),exp(id==='19118'?4:5)],
        balloons.includes(id)?['機率掉落的指定道具另計']:[],...rest];
    }
    item(15186,'卡普拉制服',[drop(5),exp(5),['MHP',100,'',{step:1}],['MSP',20,'',{step:1}],
      ...stats('MHP MSP',3,{min:7},'%'),...stats('MHP MSP',5,{min:9},'%')],['+12 的 HP、SP 恢復力']);
    packs.forEach((id,i)=>item(id,['貪婪','加速','怒爆','霸體','心神凝聚','隱匿'][i]+'的艾咪斯可魯背包',
      [...stats(basic,1),exp(1,{step:2}),drop(1,{step:2})],['技能、擊殺及詠唱中斷效果']));
    const proc = {min:13,trigger:'聖誕長靴變身（命中時 1% 機率，持續 5 秒）'};
    item(470330,'聖誕老人長靴',[...stats('MHP MSP',5,{},'%'),...stats('ATK MATK',10,{step:2}),...both('種族',3,{step:3}),
      pct('近/遠距離物理傷害',10,{min:7}),pct('全屬性魔法傷害',10,{min:7}),['固定詠唱',-0.5,'秒',{min:11}],
      ['LUK',200,'',proc],drop(10,proc),exp(10,proc),...stats('ATK MATK',100,{grade:'D'}),['固定詠唱',-0.3,'秒',{grade:'C'}],
      exp(8,{grade:'B'}),drop(8,{grade:'A'})],[],{防具等級:2});
    add([470330,4005],['物理','魔法'].map(type=>pct('對一般階級對象的'+type+'傷害',18)));
    add([470330,31023],['物理','魔法'].flatMap(type=>[pct('無視首領階級的'+type+'防禦',50),pct('對首領類魔物的'+type+'攻擊增加',30)]));
    item(491106,'24週年錄編年史',[pct('近/遠距離物理傷害',10),pct('全屬性魔法傷害',10),
      pct('攻擊後延遲',-15,{min:7}),pct('技能後延遲',-8,{min:9}),pct('暴擊傷害',25,{min:12}),pct('MATK',12,{min:12}),
      ...both('體型',10,{grade:'D'}),...both('屬性',10,{grade:'C'}),...both('階級',10,{grade:'B'}),drop(5,{grade:'A'})],
      ['+12 命中物理傷害 +12%'],{slot:'飾品左',防具等級:2});
    const left = {step:2,refineSlot:'飾品左'};
    add([491106,490443],[...both('種族',15),exp(2,left),drop(2,left)]);
    item(490822,'霸肋門德深淵強念戒指',[pct('近/遠距離物理傷害',15),pct('全屬性魔法傷害',15),
      ...stats('P.ATK S.MATK',7,{min:9}),drop(5,{grade:'A'})],['霸肋門德限定增減傷'],{slot:'飾品左',防具等級:2});
    item(22101,'天使波利戰靴',stats(basic,1),['可使用治癒術 Lv.1']);
    add([22101,19118],[exp(4),drop(4),['固定詠唱',-0.4,'秒',{refineSlot:'鞋子',min:12}]]);
    item(460076,'強運鋼盾-LT',[['MDEF',10,''],exp(5,{grade:'D'}),pct('全體型傷害抗性',1,{grade:'C',step:2}),
      exp(5,{grade:'B'}),drop(5,{grade:'A'})],['各種族卡片的限定經驗加成'],{防具等級:2});
    for(const [id,label,slot] of almighty)item(id,label,stats(basic,1,{step:1}),[],{slot},0);
    for(const [id,label,slot] of mammoth)item(id,label,[
      pct('ATK',3),pct('近/遠距離物理傷害',1,{step:2}),pct('MHP',3,{min:10})
    ],[],{slot},0);
    for(const pair of [mammoth.slice(0,2),mammoth.slice(2)]){
      const refineSlots=pair.map(([, ,slot])=>slot);
      add(pair.map(([id])=>id),[pct('ATK',2),pct('擊退免疫',100,{min:18,refineSlots}),
        pct('屬性魔物物理',12,{min:20,refineSlots})]);
    }
    for(const [id,label,slot] of fortune)item(id,label,[],[],{slot},0);
    add(fortune.map(([id])=>id),[drop(12,{refineSlots:fortune.map(([, ,slot])=>slot),min:40})]);
    for(const magic of [false,true]){
      const pair = doubles.slice(magic?2:0,magic?4:2);
      for(const [id,label,slot] of pair)item(id,label,[pct(magic?'MATK':'ATK',2),drop(1,{step:3}),
        pct(magic?'全屬性魔法傷害':'近/遠距離物理傷害',3,{min:7})],[],{slot},0);
      const sum = {min:20,refineSlots:['影子手套','影子盾牌']};
      add(pair.map(([id])=>id),[...stats(magic?'SPL WIS':'POW STA',5),pct(magic?'屬性魔物魔法':'屬性魔物物理',8,sum),drop(3,sum)]);
    }

    // Shield, weapon and armour combinations are keyed by the actual card, not a name fragment.
    const skill = (skills,n,rule)=>pct(skills.join('、')+'傷害',n,{...rule,skills});
    const element = (keys,n,rule)=>pct(keys+'屬性魔法傷害',n,{...rule,elements:keys.split('、')});
    item(460114,'龜殼堅硬鋼盾',[['MDEF',20,''],['ATK',10,'',{step:2}],pct('ATK',2,{step:2}),['DEF',100,'',{min:7}],
      ['MDEF',20,'',{min:7}],pct('技能後延遲',-5,{min:9}),pct('近/遠距離物理傷害',10,{min:13})],
      ['緩速術、受擊與物理限定抗性'],{防具等級:1});
    add([460114,4494],[['POW',4,''],pct('全階級物理傷害',20)]);
    add([460114,4305],[['POW',7,''],pct('全階級物理傷害',30)]);
    add([460114,27119],[pct('全種族傷害抗性',30)],['受擊機率施放深淵沼地']);
    item(460130,'(IRO)傳奇石盾',[...stats('STA WIS',5),skill(['大地毀滅'],10,{baseStep:5}),...stats('WIS STA',2,{step:1}),
      pct('全體型物理傷害',5,{step:1}),...stats('STR VIT',5,{step:2}),['DEF',50,'',{step:2}],pct('MHP',10,{step:2}),
      ...stats('MHP MSP',25,{min:10},'%'),...stats('STR VIT',20,{min:11}),...stats('WIS STA',7,{min:12}),
      pct('全屬性傷害抗性',30,{min:13}),skill(['大地毀滅'],100,{min:14}),['全技能冷卻',-2.5,'秒',{min:14,skills:['大地毀滅']}],
      ['固定詠唱',-0.3,'秒',{grade:'C'}],pct('全屬性傷害抗性',20,{grade:'B'}),...stats(traits,10,{grade:'A'})],
      ['技能解鎖、免耗魔力礦石及受擊石化'],{防具等級:2});
    for(const [id,hp,unit,n] of [[4302,60,'%',30],[4651,100000,'',30],[4493,30,'%',15]]){
      add([460130,id],[['MHP',hp,unit],...stats('VIT WIS STA',n),pct('技能後延遲',-n)],['受擊機率施放大地毀滅']);
    }
    add([460130,27294],[pct('MHP',30),pct('技能後延遲',-30),pct('無視首領階級的物理防禦',30)]);
    add([460130,27292],[['MHP',10000,'']],['反射近距離傷害']);
    const poison = ['神秘幻滅','毒液沼澤'];
    item(460185,'(IRO)毒液之盾',[['MDEF',10,''],['ASPD',15,''],element('毒、闇',5,{baseStep:10}),['SPL',2,'',{step:1}],
      pct('屬性魔物魔法',10,{step:1}),pct('MHP',30,{step:2}),['S.MATK',5,'',{step:2}],...stats(traits,10,{min:10}),
      element('毒、闇',25,{min:11}),element('毒、闇',25,{min:12}),skill(poison,25,{min:13}),pct('全體型魔法傷害',25,{min:14}),
      pct('全階級魔法傷害',40,{min:15}),skill(poison,25,{min:15}),pct('無視全種族物理防禦',40,{grade:'D'}),
      pct('無視全種族魔法防禦',40,{grade:'D'}),...stats('P.ATK S.MATK',15,{grade:'C'}),
      skill(['劇毒猛擊','雲殺'],50,{baseStep:20,grade:'B'})],['盜賊限定能力、機率施放及技能解鎖'],{防具等級:2});
    for(const [id,key] of [[300371,'毒'],[300369,'闇']]){
      add([460185,id],[element(key,35)]);
      cards[id]=[cards[id][0],'飾品左',[element(key,35),pct('技能 SP 消耗',10)],[]];
    }
    add([460185,300175],[['SPL',25,''],pct('全屬性魔法傷害',40),skill(poison,50)],['可使用劇毒猛擊 Lv.5']);
    add([460185,300176],[['P.ATK',30,''],['POW',30,''],pct('全體型物理傷害',60)]);
    for(const [weapon,shield,type,n] of [[4608,4609,'物理',15],[27384,27385,'魔法',5]]){
      const bonus = '對中、大型對象的'+type+'傷害';
      cards[weapon]=[...cards[weapon].slice(0,2),[cards[weapon][2][0],pct(bonus,20)],[]];
      add([weapon,shield],[pct(bonus,n)],['受到中大型傷害再減少 5%']);
    }
    cards[4494]=['封印烏龜將軍卡片','武器',[pct('全階級物理傷害',10),pct('全階級物理傷害',5,{min:15})],['機率施放怒爆']];
    cards[4651]=['無限塔奧群卡卡片','鎧甲',[['MHP',10000,''],['AGI',-10,'']],[]];
    cards[27292]=['古代鐘乳巨石怪卡片','披肩',[['MHP',150,'',{statStep:['VIT',10]}],pct('攻擊後延遲',-1,{statStep:['VIT',10]}),pct('技能後延遲',-3,{statMin:['VIT',120]})],[]];
    function extend(id,rows,notes=[]){
      const [name,slots,info,baseRows,,...rest]=gear[id];
      gear[id]=[name,slots,info,[...baseRows,...rows],notes,...rest];
    }
    cards[4005]=['聖誕波利卡片','武器',[pct('對闇屬性敵人傷害',20,{mode:'physical'})],[]];
    cards[4137]=['海盜之王卡片','武器',[['無視武器體型懲罰',1,'']],[]];
    cards[4263]=['元靈武士卡片','武器',[pct('無視一般階級的物理防禦',100)],['HP 消耗與無法自然恢復']];
    cards[4441]=['墮落大神官卡片','鞋子',[pct('MATK',10),pct('MSP',-50),pct('對人類型、玩家人類型、天使型的魔法傷害',50)],[]];
    cards[4387]=['狂暴邪惡箱卡片','鎧甲',[['AGI',1,'',{statStep:['LUK',18]}]],[]];
    cards[27294]=['古代塔奧群卡卡片','頭飾',[pct('無視首領階級的物理防禦',30),pct('無視首領階級的物理防禦',20,{min:10})],[]];
    for(const [id,name] of [[640036,'靈魂連擊'],[640037,'冰刃斬']]){
      const rows=[skill([name],5),skill([name],10,{min:5}),skill([name],10,{min:9}),skill([name],5,{min:11})];
      if(id===640037)rows.push(element('水',5,{min:7}),element('水',10,{grade:'D'}),skill(['冰晶飛瀑'],15,{min:11}),pct('全種族魔法傷害',10,{grade:'B'}));
      extend(id,rows);
    }
    extend(640011,[skill(['地牛翻身'],12,{step:3}),['全技能冷卻',-1,'秒',{min:9,skills:['地牛翻身']}],skill(['碧血隕石'],15,{min:11})]);
    // StarRO gunslinger equipment. Keep shared TWRO records and add only missing rows.
    const gunSkills=['火焰暴雨','圓桌舞蹈','殺戮暗舞','魔獸擺尾'];
    extend(400549,[skill(gunSkills,20,{step:3}),skill(gunSkills,10,{step:3,grade:'C'}),
      ['全技能冷卻',-0.5,'秒',{skills:['圓桌舞蹈'],min:12}],
      ...['火焰暴雨','魔獸擺尾'].map(name=>['全技能冷卻',-2,'秒',{skills:[name],min:12}]),
      ['全技能冷卻',-2,'秒',{skills:['毀滅重擊'],grade:'A'}],
      ['全技能冷卻',-1.5,'秒',{skills:['強制驅逐'],grade:'A'}]]);
    extend(480312,stats('P.ATK S.MATK',7,{grade:'B'}));
    const capeBoot={refineSlots:['披肩','鞋子'],min:25};
    add([480312,470183],[['MDEF',5,''],['固定詠唱',-0.2,'秒'],
      ...[['STR','ATK',120],['AGI','ASPD',1],['VIT','技能後延遲',-8,'%'],['INT','MATK',120],
          ['DEX','遠距離物理傷害',15,'%'],['LUK','暴擊傷害',20,'%']]
        .map(([stat,name,n,unit=''])=>[name,n,unit,{...capeBoot,statMin:[stat,108]}])]);
    add([490404,470183],[
      ...stats('P.ATK S.MATK',1,{step:1,refineSlot:'鞋子'}),
      ...stats('MHP MSP',2,{step:1,refineSlot:'鞋子'},'%'),
      ...both('屬性',25,{grade:'A',gradeSlot:'鞋子'})]);
    extend(490404,[],['餓熊威力等舊版附魔的額外搭配效果，與覺醒系列分開']);
    item(490367,'(JRO)烏爾手鐲[1]',[pct('技能後延遲',-15),pct('全階級物理傷害',10)],
      ['受到玩家傷害 -3%，精英狙擊冷卻減少 45 秒'],{'要求等級':100});
    cards[65516]=[cards[65516][0],'頭飾',[pct('遠距離物理傷害',10)],[],['可使用霸體 Lv.5，反叛者物理命中時吸收傷害的 1% 為 HP']];
    cards[65507]=[cards[65507][0],'鞋子',[pct('對無屬性怪物的物理傷害',50)],[]];
    cards[65512]=[cards[65512][0],'飾品',[pct('武器攻擊力',10)],[],['暈眩抗性 +50%']];
    for(const id of base.families['凱薩']){
      const [, , , ,notes]=gear[id];
      const first=notes[id==='450295'?1:0].normalize('NFKC').replace(/\s+/g,'').match(/^(.+?)傷害\+(20|40)%$/);
      const extra=first ? [skill(first[1].split(/[、/]/),Number(first[2]),{step:3})] : [];
      if(id==='450295')extra.push(['MHP',500,'',{step:2}],['VIT',8,'',{step:2}]);
      if(id==='450389')extra.push(element('火、水、風',7,{step:3}));
      if(id==='450391')extra.push(pct('近/遠距離物理傷害',10,{min:9}));
      const pending=id==='450294'?['墮落大神官悉潘卡片的確切編號待核對']:first?[]:notes.slice(0,1);
      extend(id,extra,pending);
    }
    const boss=n=>pct('對首領類魔物的物理攻擊增加',n);
    const cast=(name,n)=>['全技能冷卻',-n,'秒',{skills:[name]}];
    const atk=n=>['ATK',n,''], matk=n=>['MATK',n,''];
    add([450293,4387],[atk(100),matk(100),pct('遠距離物理傷害',20),pct('全屬性魔法傷害',20)]);
    add([450293,{label:'闇●搞笑藝人／闇●冷豔舞姬卡片',ids:['4560','4566']}],[atk(100),matk(100),
      pct('遠距離物理傷害',25),pct('全屬性魔法傷害',25),pct('全種族傷害抗性',10)],['免疫冰凍']);
    add([450294,4658],[matk(100),['MDEF',10,''],pct('全種族魔法傷害',15)]);
    for(const [id,n] of [[4381,15],[4123,30]])add([450295,id],[pct('技能後延遲',-8),pct('近/遠距離物理傷害',n)],id===4123?['受擊異常狀態']:[]);
    add([450296,4303],[['FLEE',30,''],atk(100)]);
    add([450296,4580],[['FLEE',50,''],atk(150)],['念、聖屬性抗性 +20%']);
    add([450297,4160],[atk(100),pct('全種族傷害抗性',5),boss(10)]);
    add([450297,4376],[pct('MHP',50),pct('全種族傷害抗性',5),atk(100),boss(30)]);
    for(const [id,n] of [[4337,15],[4408,30]])add([450298,id],[atk(100),pct('全體型物理傷害',n),pct('無視一般階級的物理防禦',20)]);
    for(const [id,n] of [[27149,15],[27182,35]])add([450386,id],[atk(100),pct('全階級物理傷害',n)]);
    add([450387,4609],[pct('ATK',12)]);
    add([450387,27385],[pct('MATK',12)]);
    add([450387,4146],[pct('全體型傷害抗性',30),pct('ATK',15),pct('MATK',15)]);
    add([450388,4097],[cast('俯身',3),cast('跳躍',1),...both('種族',20)]);
    add([450388,27152],[cast('俯身',6),cast('跳躍',4),...both('種族',40)]);
    add([450389,27167],[skill(['冷焰砲'],25)]);
    add([450389,4657],[skill(['火焰砲'],25)]);
    add([450389,4576],[skill(['雷電砲'],30),pct('全屬性傷害抗性',40)]);
    add([450389,4246],[pct('遠距離物理傷害',15),['CRI',5,'']]);
    add([450389,4263],[pct('遠距離物理傷害',25),['CRI',10,'']]);
    for(const [id,n,step,scale] of [[4197,10,2,3],[4662,15,3,6]]){
      const job='終極初學者';
      add([450391,id],[...both('體型',n,{job}),...both('體型',scale,{job,refineSlot:'披肩',step})]);
    }
    for(const raw of [65507,65512,65516,65789,4005,31023,4494,4305,27119,4302,4651,4493,27294,27292,300371,300369,300175,300176,4608,4609,27384,27385,...supplement.common]){
      const id=String(raw), slot=cards[id][1];
      verifiedCardsBySlot[slot]=[...new Set([...(verifiedCardsBySlot[slot]||[]),id])];
    }
    return {...base,gear,cards,verifiedCardsBySlot,extraSets};
  }
  // Display only. Keep the original names for equipment matches and saved builds.
  function cardRole(card){
    if(!card)return '';
    if(card[5]?.role)return '（'+card[5].role+'）';
    const text=[...card[2].map(([name])=>name),...card[3]].join(' ');
    const physical=/物理|武器攻擊|武器體型|(?:^|[^M])ATK|POW|爆擊傷害|暴擊傷害/i.test(text);
    const magic=/魔法|魔力|MATK|SPL/i.test(text);
    if(!physical && !magic && !card[2].length)return '（待核對）';
    return physical===magic?'（物／法）':physical?'（物）':'（法）';
  }
  return {cardRole,create,choices,levels,gradeA,shadow,fortune,doubles,mammoth,almighty};
})();
if(typeof module!=='undefined' && module.exports)module.exports=StarroGearReference;
