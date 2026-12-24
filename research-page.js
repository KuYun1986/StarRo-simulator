(() => {
  'use strict';

  const {groups,items,byId,levelNumber,levelDetails,requirementsFor,plan} = StarroResearchPlanner;
  const $ = id=>document.getElementById(id);
  const storageKey = 'starro_research_plan';
  const format = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:1});
  function load(){
    try{return JSON.parse(localStorage.getItem(storageKey)||'{}')||{};}catch{return {};}
  }
  const saved = load();
  const state = {
    current:saved.current||{},target:saved.target||{},notes:saved.notes||{},
    withBreakthrough:Boolean(saved.withBreakthrough),initialSpeed:Number(saved.initialSpeed)||0
  };
  let selected = byId.get(saved.selected) || byId.get('breakthrough');
  let result;

  function save(){
    try{localStorage.setItem(storageKey,JSON.stringify({...state,selected:selected.id}));}catch{}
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
    selected = item;
    $('researchEditLevel').value = '1';
    $('researchEditStatus').textContent = '';
    syncInspector();
    save();
    render();
  }

  function renderCatalog(){
    const query = $('researchSearch').value.trim();
    const groupFilter = $('researchGroup').value;
    const sections = groups.filter(([id])=>!groupFilter || id===groupFilter).flatMap(([id,title])=>{
      const shown = items.filter(item=>item.group===id && item.name.includes(query));
      if(!shown.length)return [];
      const section = document.createElement('section');
      const heading = document.createElement('h3');
      heading.textContent = title+'（'+shown.length+'）';
      const list = document.createElement('ul');
      for(const item of shown){
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.researchId = item.id;
        button.setAttribute('aria-pressed',item===selected);
        const progress = document.createElement('small');
        const current = levelNumber(state.current[item.id],item.max);
        const target = result.targets.get(item.id) ?? current;
        progress.textContent = (target>current?current+' → '+target:'Lv. '+current)+
          (result.ancestor.has(item.id)?' · 前置':'');
        progress.classList.toggle('research-needed',result.ancestor.has(item.id));
        button.append(document.createTextNode(item.name),progress);
        li.append(button);
        list.append(li);
      }
      section.append(heading,list);
      return [section];
    });
    $('researchCatalog').replaceChildren(...(sections.length?sections:[document.createTextNode('沒有符合的科技。')]));
  }

  function syncInspector(){
    for(const [key,id] of [['current','researchCurrent'],['target','researchTarget']]){
      const input = $(id);
      input.value = levelNumber(state[key][selected.id],selected.max);
      if(selected.max===null)input.removeAttribute('max');
      else input.max = selected.max;
    }
    const level = $('researchEditLevel');
    if(selected.max===null)level.removeAttribute('max');
    else level.max = selected.max;
    const options = items.filter(item=>item!==selected).map(item=>new Option(item.name,item.id));
    $('researchRequireItem').replaceChildren(...options);
    syncLevelEditor();
  }

  function syncLevelEditor(){
    const details = levelDetails(selected,Number($('researchEditLevel').value),state.notes);
    $('researchEditHours').value = details.minutes===null ? '' : details.minutes/60;
    $('researchEditSpeed').value = details.speed??'';
    $('researchEditMaterials').value = details.materials===null ? '' : details.materials.length
      ? details.materials.map(([name,count])=>name+' × '+count).join('、') : '無';
  }

  function renderInspector(){
    $('researchName').textContent = selected.name;
    $('researchCategory').textContent = groups.find(([id])=>id===selected.group)[1];
    $('researchLevelNote').textContent = selected.max===null ? '最高等級待確認。' : '最高 Lv. '+selected.max;
    const requirements = requirementsFor(selected,state.notes);
    const refs = document.createElement('div');
    refs.className = 'research-prerequisites';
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
    const count = Math.min(50,Math.max(selected.max||selected.times.length,goal,Number($('researchEditLevel').value),1));
    const levels = new Set(Array.from({length:count},(_,index)=>index+1));
    for(const rank of Object.keys(state.notes[selected.id]?.levels||{}))levels.add(Number(rank));
    for(const rank of [...levels].sort((a,b)=>a-b)){
      const {minutes,speed,materials} = levelDetails(selected,rank,state.notes);
      appendRow(body,[rank,duration(minutes),speed===null?'待確認':format.format(speed)+'%',
        materials===null?'待確認':materials.length?materials.map(([name,count])=>name+' × '+count).join('、'):'無']);
    }
  }

  function renderPlan(){
    const {messages,steps,stepCount,materialTotals,nominal,actual,unknownTime,unknownMaterials,uncertain} = result;
    const partial = unknownTime || messages.length;
    $('researchNominal').textContent = partial && !nominal ? '待確認' : duration(nominal);
    $('researchActual').textContent = partial && !actual ? '待確認' : duration(actual);
    $('researchTotalSteps').textContent = format.format(stepCount);
    $('researchPlanStatus').textContent = messages.length ? messages.join('。') : stepCount ? [
      '規劃 '+format.format(result.targets.size)+' 項科技',
      unknownTime && '有 '+format.format(unknownTime)+' 步時間待確認，時間合計僅含已知資料',
      uncertain.size && '有 '+format.format(uncertain.size)+' 項前置條件待確認'
    ].filter(Boolean).join(' · ') : '選擇科技並設定目標等級。';
    const materials = [...materialTotals].map(([name,count])=>name+' × '+format.format(count));
    if(unknownMaterials)materials.push('另有 '+format.format(unknownMaterials)+' 步材料待確認。');
    if(!materials.length)materials.push(steps.length?'不需要材料。':'目前沒有待升級的材料。');
    $('researchMaterials').replaceChildren(...materials.map(text=>{
      const row = document.createElement('li');
      row.textContent = text;
      return row;
    }));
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

  function render(){
    result = plan(state);
    renderCatalog();
    renderInspector();
    renderPlan();
  }

  function setLevel(key,raw){
    state[key][selected.id] = levelNumber(raw,selected.max);
    save();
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
      if(id==='researchCatalog' && matchMedia('(max-width: 760px)').matches)$('researchInspector').scrollIntoView({block:'start'});
    });
  }
  $('researchPrerequisites').addEventListener('click',event=>{
    const id = event.target.closest('button[data-remove-requirement]')?.dataset.removeRequirement;
    if(id)saveRequirements(requirementsFor(selected,state.notes).filter(([key])=>key!==id));
  });
  $('researchEditor').addEventListener('toggle',renderInspector);
  for(const [key,id] of [['current','researchCurrent'],['target','researchTarget']]){
    $(id).addEventListener('input',event=>setLevel(key,event.target.value));
    $(id).addEventListener('change',event=>{event.target.value = levelNumber(state[key][selected.id],selected.max);});
  }
  for(const button of document.querySelectorAll('[data-research-level]')){
    button.addEventListener('click',()=>{
      const {researchLevel:key,step} = button.dataset;
      setLevel(key,(state[key][selected.id]||0)+Number(step));
      $(key==='current'?'researchCurrent':'researchTarget').value = state[key][selected.id];
    });
  }
  for(const [id,key] of [['researchResetCurrent','current'],['researchClearTargets','target']]){
    $(id).addEventListener('click',()=>{
      state[key] = {};
      if(key==='target'){
        state.withBreakthrough = false;
        $('researchAutoBreakthrough').checked = false;
      }
      syncInspector();
      save();
      render();
    });
  }
  $('researchInitialSpeed').value = state.initialSpeed;
  $('researchInitialSpeed').addEventListener('input',event=>{
    state.initialSpeed = event.target.validity.valid ? Number(event.target.value)||0 : 0;
    save();
    render();
  });
  $('researchAutoBreakthrough').checked = state.withBreakthrough;
  $('researchAutoBreakthrough').addEventListener('input',event=>{
    state.withBreakthrough = event.target.checked;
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
    levels[rank] = {minutes:hours===''?null:Number(hours)*60,speed:speed===''?null:Number(speed),materials};
    $('researchEditStatus').textContent = '已儲存 Lv. '+rank+' 資料。';
    save();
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

  syncInspector();
  render();
})();
