(() => {
  'use strict';

  const {groups,items,byId,levelNumber,availableLevels,recordCurrentLevels,levelDetails,
    requirementsFor,speedAtLevel,speedPlanTargets,plan,recommendAcceleration,maxFactoryCount,
    factoryDailyProduction,factoryClaimTotals} = StarroResearchPlanner;
  const profile = StarroResearchProfile;
  const $ = id=>document.getElementById(id);
  const format = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:1});
  const effectNumber = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2});
  const expectedNumber = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:4});
  const branches = [
    ['. enhance .','physical . magic','strength agility vitality','intelligence dexterity luck','. all .',
      'shortWeapon longWeapon powerMagic','critical accuracy healing','criticalDamage aspd delay','. cooldown .',
      'pow sta wis','spl con crt','. traits .','specialCrit specialPhysical specialMagic'],
    ['. productivity .','treasure . duration','. development .','experience weight refine','drop cart grade',
      '. breakthrough .','idle poringFactory .','instance coinFactory pointFactory','productionBranch gameFactory gachaFactory',
      'support refineFactory petFactory','pet cardFactory cardCarving','adventure gemFactory gemProcessing','. specialization .']
  ];
  const cells = new Map(branches.flatMap(rows=>rows.flatMap((row,index)=>
    row.split(' ').map((id,column)=>[id,[index+1,column+1]]))));
  const glyphs = {physical:'ATK',magic:'MATK',strength:'STR',agility:'AGI',vitality:'VIT',
    intelligence:'INT',dexterity:'DEX',luck:'LUK',pow:'POW',sta:'STA',wis:'WIS',spl:'SPL',con:'CON',crt:'CRT',
    all:'ALL',accuracy:'HIT',aspd:'SPD',cooldown:'CD',critical:'CRI',
    specialCrit:'CRATE',specialPhysical:'PATK',specialMagic:'SMATK'};
  const tileLabels = {shortWeapon:'近距離',longWeapon:'遠距離'};
  let loadedDraft = null;
  let invalidDraft = false;
  function load(){
    try{
      loadedDraft = localStorage.getItem(profile.draftKey);
      return profile.parse(loadedDraft)||profile.parse(localStorage.getItem(profile.savedKey))||{};
    }catch{
      invalidDraft = loadedDraft!==null;
      $('researchSaveStatus').textContent = '原科技資料無法讀取，原檔保留。可讀回已保存科技或匯入備份。';
      try{return profile.parse(localStorage.getItem(profile.savedKey))||{};}catch{return {};}
    }
  }
  const saved = load();
  const state = {
    current:saved.current||{},target:saved.target||{},notes:saved.notes||{},factoryCounts:saved.factoryCounts||{},
    speedPlan:Object.hasOwn(saved,'speedPlan') ? saved.speedPlan : saved.withBreakthrough ? 'breakthrough' : '',
    initialSpeedOverride:Object.hasOwn(saved,'initialSpeedOverride') ? saved.initialSpeedOverride
      : Number(saved.initialSpeed)>0 ? Number(saved.initialSpeed) : null
  };
  let selected = byId.get(saved.selected) || byId.get('breakthrough');
  let result, recommendation, lastPlanKey;
  let showRecommended = false;
  let showFactoryClaim = false;

  function snapshot(){
    return {...state,selected:selected.id};
  }

  function save(){
    try{
      if(invalidDraft || localStorage.getItem(profile.draftKey)!==loadedDraft){
        $('researchSaveStatus').textContent = '本機科技原檔有變更。請先下載目前資料備份，再重新載入或還原。';
        return false;
      }
      const raw = JSON.stringify(snapshot());
      localStorage.setItem(profile.draftKey,raw);
      loadedDraft = raw;
      return true;
    }catch{
      $('researchSaveStatus').textContent = '本機科技無法儲存，可先下載備份。';
      return false;
    }
  }

  function savedProfile(){
    return profile.parse(localStorage.getItem(profile.savedKey));
  }

  function renderSaveStatus(){
    try{
      const saved = savedProfile();
      $('researchLoadProfile').disabled = !saved;
      $('researchRestorePrevious').hidden = localStorage.getItem(profile.recoveryKey)===null;
      if(!invalidDraft){
        const date = saved && Number.isFinite(saved.savedAt) ? new Date(saved.savedAt).toLocaleString('zh-TW') : '';
        $('researchSaveStatus').textContent = saved ? '已保存 '+profile.combat(saved).learned+' 項目前科技'+(date?' · '+date:'')
          : '目前科技尚未保存為測傷用存檔。原有研究規劃會留在本機。';
      }
    }catch{
      $('researchSaveStatus').textContent = '已有科技存檔無法讀取，原檔保留。';
    }
  }

  function duration(minutes){
    if(minutes===null)return '待確認';
    if(minutes>=1440)return format.format(minutes/1440)+' 天';
    if(minutes>=60)return format.format(minutes/60)+' 小時';
    return format.format(minutes)+' 分鐘';
  }

  function appendRow(body,values){
    const row = body.insertRow();
    for(const value of values)row.insertCell().textContent = value;
    return row;
  }

  function choose(item){
    levelStatus('researchCurrentStatus','');
    selected = item;
    $('researchEditLevel').value = '1';
    $('researchCombatLevel').value = Math.max(1,levelNumber(state.current[item.id],item.max));
    $('researchEditStatus').textContent = '';
    $('researchCombatStatus').textContent = '';
    syncInspector();
    save();
    render();
  }

  function renderCatalog(){
    const preview = showRecommended ? recommendation?.route : null;
    const visiblePlan = preview || result;
    const speedGoals = speedPlanTargets(state.speedPlan);
    const query = $('researchSearch').value.trim();
    const abbreviation = query.toUpperCase();
    const groupFilter = $('researchGroup').value;
    let seen = 0;
    const sections = groups.filter(([id])=>!groupFilter || id===groupFilter).flatMap(([id,title])=>{
      const shown = items.filter(item=>item.group===id && (
        item.name.includes(query) || tileLabels[item.id]?.includes(query) || glyphs[item.id]===abbreviation
      ));
      if(!shown.length)return [];
      seen += shown.length;
      const section = document.createElement('section');
      const heading = document.createElement('h3');
      heading.textContent = title+'（'+shown.length+'）';
      const list = document.createElement('ul');
      for(const item of shown){
        const li = document.createElement('li');
        if(!query && cells.has(item.id)){
          const [row,column] = cells.get(item.id);
          li.style.gridRow = row;
          li.style.gridColumn = column;
        }
        const label = tileLabels[item.id] || item.name;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.researchId = item.id;
        button.setAttribute('aria-pressed',item===selected);
        const current = levelNumber(state.current[item.id],item.max);
        const target = visiblePlan.targets.get(item.id) ?? current;
        const needed = visiblePlan.ancestor.has(item.id);
        const goal = target>current && (
          (state.target[item.id]||0)>current || speedGoals.has(item.id) ||
          Boolean(preview && recommendation.extra.some(extra=>extra.id===item.id))
        );
        const maxed = item.max!==null && current===item.max;
        button.classList.toggle('research-learned',current>0 && !maxed);
        button.classList.toggle('research-maxed',maxed);
        button.classList.toggle('research-needed',needed);
        button.classList.toggle('research-target-node',goal);
        const accessibleName = label===item.name ? label : label+'（'+item.name+'）';
        button.setAttribute('aria-label',accessibleName+'，目前等級 '+current+
          (maxed?'，已滿級':'')+(target>current?'，目標等級 '+target:'')+(needed?'，必要前置':''));
        button.title = button.getAttribute('aria-label');
        const icon = document.createElement('span');
        icon.className = 'research-node-glyph';
        icon.setAttribute('aria-hidden','true');
        icon.textContent = glyphs[item.id] || label.slice(0,1);
        const name = document.createElement('span');
        name.className = 'research-node-name';
        name.textContent = label;
        button.append(icon,name);
        for(const [className,level,shown] of [['research-node-current',current,current>0],['research-node-target',target,target>current]]){
          if(!shown)continue;
          const badge = document.createElement('small');
          badge.className = className;
          badge.setAttribute('aria-hidden','true');
          badge.textContent = level;
          button.append(badge);
        }
        li.append(button);
        list.append(li);
      }
      section.append(heading,list);
      return [section];
    });
    $('researchCatalog').replaceChildren(...(sections.length?sections:[document.createTextNode('沒有符合的科技。')]));
    $('researchTreeCount').textContent = seen+' 項';
  }

  function renderLevelSelectors(){
    const levels = availableLevels(selected,state.current,state.target,state.notes);
    for(const [key,id] of [['current','researchCurrent'],['target','researchTarget']]){
      const input = $(id);
      if(input.options.length!==levels.length || levels.some((level,index)=>Number(input.options[index].value)!==level)){
        input.replaceChildren(...levels.map(level=>new Option('Lv. '+level,level)));
      }
      input.value = levelNumber(state[key][selected.id],selected.max);
    }
  }

  function syncInspector(){
    for(const id of ['researchEditLevel','researchCombatLevel']){
      if(selected.max===null)$(id).removeAttribute('max');
      else $(id).max = selected.max;
    }
    const options = items.filter(item=>item!==selected).map(item=>new Option(item.name,item.id));
    $('researchRequireItem').replaceChildren(...options);
    syncLevelEditor();
  }

  function syncLevelEditor(){
    const details = levelDetails(selected,Number($('researchEditLevel').value),state.notes);
    $('researchEditHours').value = details.minutes===null ? '' : details.minutes/60;
    $('researchEditSpeed').value = details.speed??'';
    $('researchEditMaterials').value = details.materials===null || details.materialNote ? '' : details.materials.length
      ? details.materials.map(([name,count])=>name+' × '+count).join('、') : '無';
  }

  function combatText([code,value]){
    const [name,unit] = profile.stats.get(code);
    const sign = value<0 ? ' −' : value>0 ? ' +' : ' ';
    return name+sign+effectNumber.format(Math.abs(value))+unit;
  }

  function renderCombatEditor(){
    const level = Number($('researchCombatLevel').value)||1;
    const {combat} = levelDetails(selected,level,state.notes);
    $('researchCombatRank').textContent = selected.name+' Lv. '+level;
    const list = $('researchCombatEffects');
    list.className = 'research-combat-effects';
    list.replaceChildren(...(combat||[]).map(([code,value])=>{
      const [name,unit] = profile.stats.get(code);
      const entry = document.createElement('span');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.removeCombat = code;
      remove.setAttribute('aria-label','移除 '+name+unit);
      remove.textContent = '×';
      entry.append(document.createTextNode(combatText([code,value])),remove);
      return entry;
    }));
    if(!list.childElementCount)list.textContent = combat===null?'此等級的素質加成待確認。':'此等級已確認無素質加成。';
  }

  function saveCombat(combat){
    const input = $('researchCombatLevel');
    if(!input.validity.valid)return;
    const level = Number(input.value);
    const note = state.notes[selected.id] ||= {};
    const levels = note.levels ||= {};
    levels[level] = {...levels[level],combat};
    if(save())$('researchCombatStatus').textContent = '已保存此等級的能力。按「保存目前科技」可更新測傷區。';
    renderCombatEditor();
  }

  function renderInspector(){
    $('researchName').textContent = selected.name;
    $('researchCategory').textContent = groups.find(([id])=>id===selected.group)[1];
    $('researchLevelNote').textContent = [
      selected.max===null ? '上限待確認，選單列出已知與手填等級。' : '最高 Lv. '+selected.max,
      selected.description,
      selected.speedPerLevel && '會增加整體研發速度。'
    ].filter(Boolean).join(' ');
    const requirements = requirementsFor(selected,state.notes);
    const refs = document.createElement('div');
    refs.className = 'research-prerequisites';
    if(selected.characterLevel!==null){
      const character = document.createElement('span');
      character.textContent = '角色 Lv. '+selected.characterLevel;
      refs.append(character);
    }
    for(const [id,level] of requirements||[]){
      const block = document.createElement('span');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.researchId = id;
      button.textContent = byId.get(id).name+' Lv. '+level;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.removeRequirement = id;
      remove.setAttribute('aria-label','移除前置 '+byId.get(id).name);
      remove.textContent = '×';
      remove.hidden = !$('researchEditor').open;
      block.append(button,remove);
      refs.append(block);
    }
    $('researchPrerequisites').replaceChildren(refs.childElementCount ? refs :
      document.createTextNode(requirements===null?'前置條件待確認。':'無前置條件。'));
    $('researchConfirmNoRequirements').hidden = requirements!==null;
    const body = $('researchLevels');
    body.replaceChildren();
    const goal = result.targets.get(selected.id)||0;
    const count = selected.max??Math.min(50,Math.max(selected.times.length,goal,Number($('researchEditLevel').value),1));
    const levels = new Set(Array.from({length:count},(_,index)=>index+1));
    for(const rank of Object.keys(state.notes[selected.id]?.levels||{}).map(Number)){
      if(selected.max===null || rank<=selected.max)levels.add(rank);
    }
    for(const rank of [...levels].sort((a,b)=>a-b)){
      const {minutes,materials,materialNote,combat,utility} = levelDetails(selected,rank,state.notes);
      const speed = speedAtLevel(selected,rank,state.notes);
      const knownMaterials = materials?.map(([name,count])=>name+' × '+format.format(count));
      const materialText = materials===null ? '待確認' : [...knownMaterials,...(materialNote?[materialNote]:[])].join('、')||'無';
      const effectText = utility ?? (combat?.length ? combat.map(combatText).join('、')
        : combat===null || (selected.utility && rank>selected.times.length) ? '待確認' : '—');
      appendRow(body,[rank,duration(minutes),effectText,speed?'+'+format.format(speed)+'%':'—',materialText]);
    }
  }

  function renderRecommendation(){
    $('researchRecommendation').hidden = !result.stepCount;
    const route = recommendation?.route;
    const toggle = $('researchToggleRecommendation');
    toggle.hidden = !route;
    $('researchTimeComparison').hidden = !route;
    $('researchRecommendationMaterials').hidden = !route;
    const status = $('researchRecommendationStatus');
    if(!route){
      status.textContent = recommendation ? '依目前等級與已知耗時，直接完成原規劃即可。'
        : '部分前置或耗時待確認，補齊後即可比較路線。';
      return;
    }
    const extra = recommendation.extra.map(({name,level})=>name+' Lv. '+level).join('、');
    status.textContent = extra ? '建議加點'+extra+'。比較已算入加速科技及其前置耗時。'
      : '建議先完成提供速度加成的步驟。';
    $('researchDirectTime').textContent = duration(result.actual);
    $('researchRecommendedTime').textContent = duration(route.actual);
    $('researchTimeSaved').textContent = duration(recommendation.minutesSaved);

    const additionalMaterials = [...route.materialTotals].flatMap(([name,amount])=>{
      const difference = amount-(result.materialTotals.get(name)||0);
      return difference>0 ? [name+' × '+format.format(difference)] : [];
    });
    const unknownSteps = route.unknownMaterials-result.unknownMaterials;
    const notes = [
      additionalMaterials.length && '額外已知材料：'+additionalMaterials.join('、'),
      unknownSteps>0 && '新增 '+format.format(unknownSteps)+' 步的材料待確認'
    ].filter(Boolean);
    $('researchRecommendationMaterials').hidden = !notes.length;
    $('researchRecommendationMaterials').textContent = notes.join('。')+(notes.length?'。':'');
    toggle.textContent = showRecommended ? '返回原規劃順序' : '查看推薦順序';
  }

  function renderMaterials(id,route,emptyMessage){
    const materials = [...route.materialTotals].map(([name,count])=>name+' × '+format.format(count));
    if(route.unknownMaterials)materials.push('另有 '+format.format(route.unknownMaterials)+' 步材料待確認。');
    if(!materials.length)materials.push(route.messages.length ? '目前無法算出完整材料。' :
      route.steps.length ? '不需要材料。' : emptyMessage);
    $(id).replaceChildren(...materials.map(text=>{
      const row = document.createElement('li');
      row.textContent = text;
      return row;
    }));
  }

  function renderTargetMaterials(){
    const level = levelNumber(state.target[selected.id],selected.max);
    $('researchTargetMaterialSummary').hidden = level===0;
    if(level===0)return;
    const route = plan({current:state.current,target:{[selected.id]:level},notes:state.notes});
    const status = route.messages.length ? route.messages.join('。')+'。' : [
      route.ancestor.size && '已計入尚未完成的前置科技。',
      route.uncertain.size && '有 '+format.format(route.uncertain.size)+' 項前置條件待確認。'
    ].filter(Boolean).join(' ');
    $('researchTargetMaterialStatus').textContent = status;
    $('researchTargetMaterialStatus').hidden = !status;
    renderMaterials('researchTargetMaterials',route,'目前等級已達目標。');
  }

  function renderPlan(){
    const visiblePlan = (showRecommended && recommendation?.route) || result;
    const {messages,steps,stepCount,nominal,actual,unknownTime,uncertain,
      requiredCharacterLevel,startingSpeed} = visiblePlan;
    $('researchSpeedSummary').textContent = '起始研發速度 '+format.format(startingSpeed)+'%'
      +(state.initialSpeedOverride===null ? '（依目前科技）。' : '（手填總值）。');
    const partial = unknownTime || messages.length;
    $('researchNominal').textContent = partial && !nominal ? '待確認' : duration(nominal);
    $('researchActual').textContent = partial && !actual ? '待確認' : duration(actual);
    $('researchTotalSteps').textContent = format.format(stepCount);
    $('researchPlanStatus').textContent = messages.length ? messages.join('。') : stepCount ? [
      showRecommended ? '預覽推薦路線，共 '+format.format(visiblePlan.targets.size)+' 項科技'
        : '規劃 '+format.format(visiblePlan.targets.size)+' 項科技',
      requiredCharacterLevel && '需要角色 Lv. '+requiredCharacterLevel,
      unknownTime && '有 '+format.format(unknownTime)+' 步時間待確認，時間合計僅含已知資料',
      uncertain.size && '有 '+format.format(uncertain.size)+' 項前置條件待確認'
    ].filter(Boolean).join(' · ') : '選擇科技並設定目標等級。';
    renderMaterials('researchMaterials',visiblePlan,'目前沒有待升級的材料。');
    const body = $('researchQueue');
    body.replaceChildren();
    if(!steps.length){
      const row = appendRow(body,['目前沒有研究步驟。']);
      row.firstElementChild.colSpan = 6;
    }else{
      steps.forEach((step,index)=>appendRow(body,[index+1,step.name,step.level,duration(step.duration),
        format.format(step.startingSpeed)+'%',duration(step.cumulative)]));
    }
  }

  function renderFactoryChances(factory){
    const block = document.createElement('section');
    const heading = document.createElement('h4');
    heading.textContent = factory.upgradeName;
    const subtitle = document.createElement('p');
    subtitle.className = 'research-note';
    const current = factory.chances.find(chance=>chance.level===factory.upgradeLevel);
    subtitle.textContent = (current?'':'習得後每 ')+'24 小時抽 '+format.format(factory.upgradeDraws)+
      ' 次 · 成功額外獲得 '+factory.chances[0].item+' × 1';
    const summary = document.createElement('p');
    summary.className = 'research-note';
    summary.textContent = current ? '目前 Lv. '+current.level+' · 24 小時期望取得 '+
      (current.expected===null ? '待確認' : expectedNumber.format(current.expected)+' 個')
      : '目前未習得 · 24 小時期望取得 0 個';
    const table = document.createElement('table');
    table.setAttribute('aria-label',factory.upgradeName+'各級機率及期望值');
    const header = table.createTHead().insertRow();
    for(const column of ['等級','單次機率','期望中獎數']){
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = column;
      header.append(cell);
    }
    const rows = table.createTBody();
    for(const {level,chance,expected} of factory.chances){
      const current = level===factory.upgradeLevel;
      const row = appendRow(rows,[
        'Lv. '+level+(current?'（目前）':''),
        chance===null?'待確認':effectNumber.format(chance)+'%',
        expected===null?'待確認':expectedNumber.format(expected)
      ]);
      row.classList.toggle('research-factory-current',current);
    }
    block.append(heading,subtitle,summary,table);
    return block;
  }

  function factoryDisplayItems(item,amount){
    if(item!=='Zeny')return [[item,format.format(amount)]];
    const chequeValue = 100_000_000;
    const cheques = Math.floor(amount/chequeValue);
    const remainder = amount%chequeValue;
    const rows = [];
    if(cheques)rows.push(['1億元支票',format.format(cheques)]);
    if(remainder)rows.push([item,format.format(remainder/10_000_000)+' 千萬']);
    return rows;
  }

  function factoryUpgrades(factories){
    return ['gemFactory','cardFactory'].map(id=>factories.find(factory=>factory.id===id));
  }

  function renderFactoryCount(cell,id,name,count,limit=maxFactoryCount){
    let select = cell.firstElementChild;
    if(!select){
      select = document.createElement('select');
      select.dataset.factoryCount = id;
      select.setAttribute('aria-label',name+'間數');
      cell.append(select);
    }
    if(select.options.length!==limit+1){
      select.replaceChildren(new Option('不計入',0),...Array.from({length:limit},(_,index)=>new Option(index+1,index+1)));
    }
    select.value = count;
  }

  function renderFactoryUpgrades(factories){
    const body = $('researchFactoryUpgrades');
    for(const factory of factoryUpgrades(factories)){
      let row = body.querySelector('[data-factory="'+factory.upgradeId+'"]');
      if(!row){
        row = appendRow(body,[factory.upgradeFactoryName,'','','']);
        row.dataset.factory = factory.upgradeId;
      }
      const rank = factory.chances.find(chance=>chance.level===factory.upgradeLevel);
      row.cells[1].textContent = 'Lv. '+factory.upgradeLevel;
      renderFactoryCount(row.cells[2],factory.upgradeId,factory.upgradeFactoryName,factory.upgradeCount,factory.count);
      row.lastElementChild.textContent = rank ? format.format(factory.upgradeDraws)+' 次抽取' : '未習得';
      const amount = document.createElement('small');
      amount.className = 'research-factory-upgrade';
      const prize = factory.chances[0].item;
      const chance = rank?.chance==null ? '' : ' · 升級機率 '+effectNumber.format(rank.chance)+'%';
      const expected = rank?.expected===null ? '待確認' : expectedNumber.format(rank?.expected??0)+' 個';
      amount.textContent = prize+chance+' · 期望額外 '+expected;
      row.lastElementChild.append(amount);
    }
  }

  function appendFactorySource(cell,name){
    const source = document.createElement('small');
    source.className = 'research-factory-upgrade';
    source.textContent = name;
    cell.append(source);
  }

  function renderFactoryClaim(factories){
    const section = $('researchFactoryClaim');
    section.hidden = !showFactoryClaim;
    $('researchCollectFactories').setAttribute('aria-expanded',String(showFactoryClaim));
    if(!showFactoryClaim)return;
    const {items,bonuses} = factoryClaimTotals(factories);
    const body = $('researchFactoryClaimItems');
    const extra = $('researchFactoryClaimBonus');
    body.replaceChildren();
    extra.replaceChildren();
    const today = new Date().toLocaleDateString('zh-TW',{timeZone:'Asia/Taipei'});
    const active = factories.reduce((largest,factory)=>factory.amount ? Math.max(largest,factory.count) : largest,0);
    $('researchFactoryClaimDate').textContent = today+' · '+format.format(active)+' 間工廠 · 24 小時領取預估';
    for(const [item,amount] of items){
      const secondary = factories.find(factory=>factory.parent && factory.item===item);
      for(const row of factoryDisplayItems(item,amount)){
        const entry = appendRow(body,row);
        if(secondary)appendFactorySource(entry.firstElementChild,secondary.name);
      }
    }
    if(!items.size){
      const row = appendRow(body,['目前未設定可領取的工廠。']);
      row.firstElementChild.colSpan = 2;
    }
    for(const factory of factoryUpgrades(factories)){
      const item = factory.chances[0].item;
      const expected = bonuses.has(item) ? bonuses.get(item) : 0;
      const row = appendRow(extra,[item,'1 個',expected===null?'待確認':expectedNumber.format(expected)+' 個']);
      appendFactorySource(row.firstElementChild,factory.upgradeFactoryName);
    }
  }

  function renderFactoryProduction(){
    const body = $('researchFactoryOutput');
    const factories = factoryDailyProduction(state.current,state.factoryCounts);
    for(const {id,name,level,count,countLimit,item,amount} of factories){
      let row = body.querySelector('[data-factory="'+id+'"]');
      if(!row){
        row = appendRow(body,[name,'','','']);
        row.dataset.factory = id;
      }
      row.cells[1].textContent = 'Lv. '+level;
      renderFactoryCount(row.cells[2],id,name,count,countLimit);
      row.lastElementChild.textContent = amount ? factoryDisplayItems(item,amount)
        .map(([name,count])=>name+' × '+count).join(' ＋ ') : '未啟用';
    }
    renderFactoryUpgrades(factories);
    $('researchFactoryChances').replaceChildren(...factories.filter(factory=>factory.chances.length).map(renderFactoryChances));
    renderFactoryClaim(factories);
  }

  $('researchFactoryOutput').parentElement.addEventListener('change',event=>{
    const select = event.target;
    const id = select.dataset.factoryCount;
    if(!id || select.selectedIndex<0)return;
    const count = levelNumber(select.value,maxFactoryCount);
    const savedCounts = state.factoryCounts;
    state.factoryCounts = {...savedCounts,[id]:count};
    if(!save())state.factoryCounts = savedCounts;
    renderFactoryProduction();
  });
  $('researchCollectFactories').addEventListener('click',()=>{
    showFactoryClaim = true;
    renderFactoryClaim(factoryDailyProduction(state.current,state.factoryCounts));
  });

  function render(){
    const {current,target,notes,speedPlan,initialSpeedOverride:initialSpeed} = state;
    const input = {current,target,notes,speedPlan,initialSpeed};
    const key = JSON.stringify(input);
    if(key!==lastPlanKey){
      lastPlanKey = key;
      result = plan(input);
      recommendation = recommendAcceleration(input,result);
      if(!recommendation?.route)showRecommended = false;
    }
    renderCatalog();
    renderLevelSelectors();
    renderTargetMaterials();
    renderInspector();
    renderCombatEditor();
    renderRecommendation();
    renderPlan();
    renderFactoryProduction();
  }

  $('researchToggleRecommendation').addEventListener('click',()=>{
    showRecommended = !showRecommended;
    render();
  });

  function levelStatus(id,message){
    $(id).textContent = message;
    $(id).hidden = !message;
  }

  function updateCurrentLevels(levels,statusId,summary=''){
    const previous = state.current;
    try{
      const update = recordCurrentLevels(previous,levels,state.notes);
      state.current = update.current;
      if(save()){
        const filled = update.raised.size ? '已補齊 '+update.raised.size+' 項前置科技。' : '';
        levelStatus(statusId,[summary,filled].filter(Boolean).join(' '));
      }else{
        state.current = previous;
        levelStatus(statusId,'目前等級未儲存，請檢查科技存檔狀態。');
      }
    }catch(error){
      levelStatus(statusId,error.message);
    }
    render();
  }

  function materialsFrom(text){
    if(!text)return null;
    if(text==='無')return [];
    const matches = text.split(/[、,，]/).map(term=>term.trim().match(/^(.+?)\s*[×xX*]\s*(\d+)$/));
    if(matches.some(match=>!match || !Number.isSafeInteger(Number(match[2])) || Number(match[2])<1))return false;
    return matches.map(([,name,count])=>[name.trim(),Number(count)]);
  }

  function saveRequirements(requirements){
    const note = state.notes[selected.id] ||= {};
    note.requirements = requirements;
    $('researchEditStatus').textContent = '已更新前置條件。';
    save();
    render();
  }

  $('researchSearch').addEventListener('input',renderCatalog);
  $('researchGroup').addEventListener('change',renderCatalog);
  for(const id of ['researchCatalog','researchPrerequisites']){
    $(id).addEventListener('click',event=>{
      const button = event.target.closest('button[data-research-id]');
      if(!button)return;
      choose(byId.get(button.dataset.researchId));
      if(id==='researchCatalog' && event.detail===0)$('researchCatalog').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      if(id==='researchCatalog' && matchMedia('(max-width: 880px)').matches)$('researchInspector').scrollIntoView({block:'start'});
    });
  }
  $('researchPrerequisites').addEventListener('click',event=>{
    const id = event.target.closest('button[data-remove-requirement]')?.dataset.removeRequirement;
    if(id)saveRequirements(requirementsFor(selected,state.notes).filter(([key])=>key!==id));
  });
  $('researchEditor').addEventListener('toggle',renderInspector);
  $('researchCurrent').addEventListener('change',event=>{
    levelStatus('researchBulkStatus','');
    updateCurrentLevels({[selected.id]:Number(event.target.value)},'researchCurrentStatus');
  });
  $('researchTarget').addEventListener('change',event=>{
    state.target[selected.id] = Number(event.target.value);
    save();
    render();
  });
  for(const button of document.querySelectorAll('[data-fill-current]')){
    button.addEventListener('click',()=>{
      const group = button.dataset.fillCurrent;
      const members = items.filter(item=>item.group===group);
      const levels = Object.fromEntries(members.map(item=>[
        item.id,item.max??availableLevels(item,state.current,{},state.notes).at(-1)
      ]));
      const unknown = members.filter(item=>item.max===null).map(item=>item.name+' Lv. '+levels[item.id]);
      const label = group==='combat' ? '戰鬥' : '生產';
      const summary = '已填入'+label+'科技的目前等級。'
        +(unknown.length ? ' 上限待確認，'+unknown.join('、')+'依已知等級填入。' : '');
      levelStatus('researchCurrentStatus','');
      updateCurrentLevels(levels,'researchBulkStatus',summary);
    });
  }
  for(const [id,key] of [['researchResetCurrent','current'],['researchClearTargets','target']]){
    $(id).addEventListener('click',()=>{
      state[key] = {};
      if(key==='target'){
        state.speedPlan = '';
        $('researchSpeedPlan').value = '';
      }else{
        levelStatus('researchBulkStatus','');
        levelStatus('researchCurrentStatus','');
      }
      syncInspector();
      save();
      render();
    });
  }
  $('researchInitialSpeed').value = state.initialSpeedOverride??'';
  $('researchInitialSpeed').addEventListener('input',event=>{
    const input = event.target;
    state.initialSpeedOverride = input.validity.valid && input.value!=='' ? input.valueAsNumber : null;
    save();
    render();
  });
  $('researchSpeedPlan').value = state.speedPlan;
  $('researchSpeedPlan').addEventListener('change',event=>{
    state.speedPlan = event.target.value;
    save();
    render();
  });
  $('researchEditLevel').addEventListener('change',syncLevelEditor);
  $('researchLevelForm').addEventListener('submit',event=>{
    event.preventDefault();
    const materials = materialsFrom($('researchEditMaterials').value.trim());
    if(materials===false){
      $('researchEditStatus').textContent = '請依「材料名稱 × 數量」輸入，或填「無」。';
      return;
    }
    const rank = Number($('researchEditLevel').value);
    const hours = $('researchEditHours').value;
    const speed = $('researchEditSpeed').value;
    const note = state.notes[selected.id] ||= {};
    const levels = note.levels ||= {};
    levels[rank] = {...levels[rank],minutes:hours===''?null:Number(hours)*60,speed:speed===''?null:Number(speed),materials};
    if(save())$('researchEditStatus').textContent = '已儲存 Lv. '+rank+' 資料。';
    render();
  });
  $('researchRequireForm').addEventListener('submit',event=>{
    event.preventDefault();
    const id = $('researchRequireItem').value;
    const level = Number($('researchRequireLevel').value);
    if(level>levelNumber(level,byId.get(id).max)){
      $('researchEditStatus').textContent = '此科技的前置等級超過已知上限。';
      return;
    }
    const requirements = new Map(requirementsFor(selected,state.notes)||[]);
    requirements.set(id,level);
    saveRequirements([...requirements]);
  });
  $('researchConfirmNoRequirements').addEventListener('click',()=>saveRequirements([]));

  $('researchCombatStat').replaceChildren(...[...profile.stats].map(([code,[name,unit]])=>new Option(name+unit,code)));
  $('researchCombatLevel').value = Math.max(1,levelNumber(state.current[selected.id],selected.max));
  $('researchCombatLevel').addEventListener('input',renderCombatEditor);
  $('researchCombatForm').addEventListener('submit',event=>{
    event.preventDefault();
    const level = Number($('researchCombatLevel').value);
    const entries = new Map(levelDetails(selected,level,state.notes).combat||[]);
    entries.set($('researchCombatStat').value,Number($('researchCombatValue').value));
    saveCombat([...entries]);
    $('researchCombatValue').value = '';
  });
  $('researchCombatEffects').addEventListener('click',event=>{
    const code = event.target.closest('[data-remove-combat]')?.dataset.removeCombat;
    if(!code)return;
    const level = Number($('researchCombatLevel').value);
    const entries = levelDetails(selected,level,state.notes).combat.filter(([key])=>key!==code);
    saveCombat(entries.length||selected.combatPerLevel?entries:null);
  });
  $('researchConfirmNoStats').addEventListener('click',()=>saveCombat([]));

  function restore(value){
    const writes = new Map();
    profile.addBundleWrites(localStorage,writes,value);
    profile.applyWrites(localStorage,writes);
    location.reload();
  }

  $('researchSaveProfile').addEventListener('click',()=>{
    if(!save())return;
    try{
      const previous = savedProfile();
      const next = {...snapshot(),savedAt:Date.now()};
      if(previous && profile.combat(previous).learned && !profile.combat(next).learned &&
          !confirm('要將目前的零等級保存為測傷用科技嗎？'))return;
      const writes = new Map([[profile.savedKey,JSON.stringify(next)]]);
      profile.addRecovery(localStorage,writes);
      profile.applyWrites(localStorage,writes);
      renderSaveStatus();
    }catch(error){$('researchSaveStatus').textContent = error.message||'科技存檔失敗。';}
  });
  $('researchLoadProfile').addEventListener('click',()=>{
    try{
      const saved = savedProfile();
      if(saved && confirm('以已保存的科技還原目前規劃？'))restore({version:1,draft:saved});
    }catch(error){$('researchSaveStatus').textContent = error.message||'無法讀回科技存檔。';}
  });
  $('researchDownload').addEventListener('click',()=>{
    let saved;
    try{saved = savedProfile();}catch{}
    const backup = {version:1,draft:snapshot(),...(saved?{saved}:{})};
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = '繁星科技備份.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  $('researchImport').addEventListener('click',()=>$('researchImportFile').click());
  $('researchImportFile').addEventListener('change',async event=>{
    const file = event.target.files[0];
    if(!file)return;
    try{
      if(file.size>8*1024*1024)throw new Error('科技備份檔案超過 8 MB。');
      const data = JSON.parse(await file.text());
      if(!profile.validateBundle(data))throw new Error('科技備份格式不符。');
      if(confirm('要載入這份科技備份嗎？現有科技會另存為上一份。'))restore(data);
    }catch(error){$('researchSaveStatus').textContent = error.message||'科技備份無法讀取。';}
    finally{event.target.value = '';}
  });
  $('researchRestorePrevious').addEventListener('click',()=>{
    try{
      if(confirm('要還原上一次科技存檔嗎？目前的科技也會留作上一份。')){
        profile.restorePrevious(localStorage);
        location.reload();
      }
    }catch(error){$('researchSaveStatus').textContent = error.message||'無法還原上一份科技。';}
  });
  window.addEventListener('storage',event=>{
    if(event.key===profile.draftKey && event.newValue!==loadedDraft){
      $('researchSaveStatus').textContent = '另一個分頁已更新科技。若有未存變更，請先下載備份再重新整理。';
    }else if(event.key===profile.savedKey || event.key===profile.recoveryKey)renderSaveStatus();
  });

  syncInspector();
  render();
  renderSaveStatus();
})();
