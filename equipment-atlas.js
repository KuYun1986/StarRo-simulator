const StarroAtlas = (() => {
  'use strict';

  const tabs = ['items','equipment','cards','jobs'];
  const stages = ['初學者','一轉','二轉','進階二轉','三轉','四轉','擴充'];
  const equipmentKinds = ['武器','頭飾','鎧甲','盾牌','披肩','鞋子','飾品','服飾','影子裝備','其他裝備'];
  const cardSlots = ['武器','頭飾','鎧甲','盾牌','披肩','鞋子','飾品','未標示'];
  const cardKinds = ['普通卡片','JRO卡片','升級卡片'];
  const weaponTypes = ['短劍','單手劍','雙手劍','單手矛','雙手矛','單手斧','雙手斧','鈍器','單手杖','雙手杖',
    '書','拳刃','拳套','弓','鞭子','樂器','風魔飛鏢','左輪手槍','來福槍','霰彈槍','格林機關槍','榴彈槍'];
  const freeSkills = new Set(['NV_FIRSTAID','NV_TRICKDEAD']);
  const itemKinds = ['恢復補給','狀態輔助','傳送復活','箱子禮包','強化附魔','寵物用品','彈藥投擲','食物料理','製作素材','任務活動','技能卷軸','其他道具'];
  const headSlots = ['上','中','下','上／中','上／下','中／下','上／中／下','未標示'];
  const effects = new Map([
    ['變動詠唱',/變動詠唱/],['固定詠唱',/固定詠唱/],['技能後延遲',/技能後延遲|共通延遲/],
    ['攻擊速度',/攻擊速度|攻速|ASPD|攻擊後延遲/i],['冷卻時間',/冷卻/],['爆擊',/爆擊|暴擊|CRI/],
    ['近距離物理',/近[距距離]+物理(傷害|攻擊)|近接物理/],['遠距離物理',/遠[距距離]+物理(傷害|攻擊)/],
    ['魔法傷害',/(?:魔法|全屬性).{0,5}(?:傷害|攻擊)|(?:S\.)?MATK/i],
    ['種族增傷',/(?:種族|無形|不死型|人類型|動物型|惡魔型|植物型|昆蟲型|龍族|天使型).{0,13}(傷害|攻擊)/],
    ['屬性增傷',/屬性.{0,14}(?:物理|魔法|傷害|攻擊)/],['體型增傷',/(?:體型|大型|中型|小型).{0,13}(?:傷害|攻擊)/],
    ['減少受到傷害',/受到.{0,18}(?:減少|降低|減輕|減免|[-－])|減少.{0,10}傷害|抗性/],
    ['無視防禦',/無視.{0,22}(?:防禦|MDEF|DEF|魔防)/i],['HP',/\b(?:MHP|Max\s*HP|HP)\b/i],
    ['SP',/\b(?:MSP|Max\s*SP|SP)\b/i],['治癒量',/治癒量|治療量/],['機率發動',/機率|機會發動/],
    ['經驗值',/經驗值/],['四轉素質',/\b(?:POW|STA|WIS|SPL|CON|CRT)\b|特(?:性|質)素質/i]
  ]);
  const fileBase = 'data/twro-atlas-';
  const wikiImages = 'https://static.divine-pride.net/images/';
  const skillPlanKey = 'starro_atlas_skill_plans_v1';
  const records = new Map();
  const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase();
  const compact = value => normalize(value).replace(/\s+/g,'');
  const number = value => value.toLocaleString('zh-TW');
  const tokens = query => normalize(query).trim().split(/\s+/).filter(Boolean);
  const matches = (words,text) => {
    if(!words.length)return true;
    const haystack = compact(text);
    return words.every(token => haystack.includes(token));
  };
  const idQuery = query => normalize(query).trim().match(/^#?(\d+)$/)?.[1] || '';
  const image = (id,kind='items') => /^\d+$/.test(String(id ?? ''))
    ? wikiImages+(kind==='skills'?'skill/':'items/item/')+id+'.png' : '';
  const searchableId = row => /^\d+$/.test(String(row.id??'')) ? Number(row.id) : Infinity;
  const byId = (a,b) => searchableId(a)-searchableId(b);
  const byName = (a,b) => a.name.localeCompare(b.name,'zh-TW') || byId(a,b);
  const field = (text,pattern) => text.match(pattern)?.[1]?.trim() || '';

  function equipmentFacts(item,info,indexed,text){
    const slots = indexed?.slots || item.twro?.slots || [];
    const trackedText = [info.effect,info.description,info.stats,info.twroDescription,text].filter(Boolean).join('\n');
    const type = String(info.type || '');
    const card = slots.includes('卡片') || type==='卡片' || /卡片(?:\s*\[[0-9]+\])?$/.test(item.name);
    const names = card ? [item.name,item.atlasCard?.card?.[0],indexed?.name,info.alias].map(compact) : [];
    const cardKind = names.some(name=>/^(?:\(jro\))?升級/.test(name)) ? '升級卡片'
      : names.some(name=>/^\(jro\)/.test(name)) ? 'JRO卡片' : '普通卡片';
    const series = field(trackedText,/(?:^|[\n;；])\s*(?:系列|類型|種類)\s*[:：]\s*([\u4e00-\u9fff]+)/);
    const weaponType = indexed?.weaponType || item.twro?.weaponType ||
      [type,series].find(label=>weaponTypes.includes(label)) || '';
    const costume = indexed?.costume || /服飾/.test(type) || /^\(服飾\)/.test(item.name);
    const head = /^頭[具飾上中下]/.test(type) || slots.some(slot=>/^頭[上中下]$/.test(slot));
    const shadow = slots.some(slot=>slot.startsWith('影子')) || /影子/.test(type);
    const kind = shadow ? '影子裝備' : costume ? '服飾' : head ? '頭飾'
      : (slots.some(slot=>slot.startsWith('飾品')) || /^飾品/.test(type)) ? '飾品'
      : weaponType && !card ? '武器' : equipmentKinds.find(label=>slots.includes(label)||type===label) || '其他裝備';
    const position = field(trackedText,/(?:^|[\n;；])\s*(?:位置|裝備部位)\s*[:：]\s*([^\n;；]+)/);
    const headSlot = (position ? [...'上中下'].filter(part=>position.includes(part)) :
      [...'上中下'].filter(part=>type==='頭'+part || slots.length===1&&slots[0]==='頭'+part)).join('／');
    const cardTarget = card ? field(trackedText,/(?:^|[\n;；])\s*(?:裝置|可裝備部位|位置|插卡部位|裝備位置|裝備)\s*[:：]\s*([^\n;；]+)/) : '';
    const cardSlot = cardSlots.find(label=>cardTarget.includes(label)) ||
      (/(?:頭[上中下]|頭具)/.test(cardTarget)?'頭飾':/鞋|靴/.test(cardTarget)?'鞋子':'未標示');
    const level = Number(field(trackedText,/(?:要求等級|所需等級|等級限制|配戴等級|裝備等級|需求等級)\s*[:：]\s*(\d+)/)) || 0;
    const job = field(trackedText,/(?:^|[\n;；])\s*(?:適用職業|裝備職業|職業限制|裝備|職業)\s*[:：]\s*([^\n;；]+)/);
    return {id:info.itemId,name:item.name,kind,weaponType:weaponType||'未標示',card,cardKind,cardSlot,headSlot:headSlot||'未標示',level,
      sockets:indexed?.sockets ?? item.twro?.sockets,job,body:trackedText};
  }

  function jobCanWear(wear,allowed){
    if(!wear)return true;
    const text = compact(allowed);
    if(!text)return false;
    return /全職業|所有職業/.test(text) || compact(wear.name).split(/[／/]/).some(name=>text.includes(name));
  }

  function fetchData(name){
    if(!records.has(name)){
      const request = fetch(fileBase+name+'.json?v=atlas-facets').then(response=>{
        if(!response.ok)throw new Error('HTTP '+response.status);
        return response.json();
      });
      records.set(name,request);
    }
    return records.get(name);
  }

  function compileSkills(data,job){
    const [parents=[]] = data.trees[job] || [];
    const path = [...parents,job];
    const second = path.find(code=>data.jobs[code]?.stage==='二轉');
    const advanced = path.find(code=>data.jobs[code]?.stage==='進階二轉');
    const rows = new Map();
    for(const source of path){
      for(const [code,max,requires,excluded,base,jobLevel] of data.trees[source]?.[1] || []){
        if(excluded && source!==job && source!=='Novice')continue;
        if(!max){
          rows.delete(code);
          continue;
        }
        const owner = source===second && advanced ? advanced : data.jobs[source] ? source : job;
        const group = rows.get(code)?.group || owner;
        rows.set(code,{code,max,requires,base,jobLevel,group});
      }
    }
    return rows;
  }

  function skillPointSummary(data,rows,plan){
    const stagePoints = new Map();
    const requiredLevels = new Map();
    for(const row of rows.values()){
      if(!stagePoints.has(row.group))stagePoints.set(row.group,{used:0,total:data.jobs[row.group].points});
      const level = plan[row.code] || 0;
      if(!freeSkills.has(row.code))stagePoints.get(row.group).used += level;
      if(level)for(const [code,needed] of row.requires){
        requiredLevels.set(code,Math.max(requiredLevels.get(code)||0,needed));
      }
    }
    let used=0,total=0;
    for(const stage of stagePoints.values()){
      used += stage.used;
      total += stage.total;
    }
    return {used,total,available:Math.max(0,total-used),stagePoints,requiredLevels};
  }

  function changeSkill(plan,rows,code,step){
    const skill = rows.get(code);
    if(!skill)return null;
    const current = plan[code] || 0;
    const next = current+step;
    if(next<0 || next>skill.max)return null;
    if(step>0 && skill.requires.some(([need,level])=>(plan[need]||0)<level))return null;
    if(step<0 && [...rows.values()].some(row=>(plan[row.code]||0)>0&&
      row.requires.some(([need,level])=>need===code&&next<level)))return null;
    const updated = {...plan};
    if(next)updated[code] = next;
    else delete updated[code];
    return updated;
  }

  function loadPlans(){
    try{
      const saved = JSON.parse(localStorage.getItem(skillPlanKey) || '{}');
      if(saved && typeof saved==='object' && !Array.isArray(saved))return saved;
    }catch{}
    return {};
  }

  function mount({state,queryRender,resetEquipment,equipment,equipmentInfo,equipmentIndex,equipmentDescriptions,
    equipmentFilter,renderList,gearCard,openDialog,escapeHtml,imageHtml,detailButton}){
    const $ = id=>document.getElementById(id);
    const esc = escapeHtml;
    const params = new URLSearchParams(location.search);
    const statusView = StarroEffectStatus;
    const statusFilter = $('atlasEffectFilter');
    const setsOnly = $('atlasSetsOnly');
    const reference = StarroGearReference.create(STARRO_FRONT_REFERENCE,STARRO_DAMAGE_WEAPONS,STARRO_DAMAGE_SHOE_ENCHANTS,STARRO_LIFE_CYCLE,STARRO_GEAR_SUPPLEMENT);
    const sets = StarroGearSets.create(reference,STARRO_LIFE_CYCLE);
    const savedEffects = new Map();
    const previews = new Map();
    function allEffects(id){
      const key = String(id||'');
      if(savedEffects.has(key))return savedEffects.get(key);
      const known = reference.cards[key] || reference.gear[key] || sets.byItem.has(key);
      const cacheKey = known ? key : '';
      if(!previews.has(cacheKey))previews.set(cacheKey,statusView.preview(reference,cacheKey,sets));
      return previews.get(cacheKey);
    }
    function itemEffects(id){
      const groups = allEffects(id);
      return setsOnly.checked ? statusView.setsOnly(groups) : groups;
    }
    function effectBadges(id){
      return '<span class="effect-badges">'+statusView.badges(itemEffects(id),false)+'</span>';
    }
    function effectDetail(id){
      const active = savedEffects.has(String(id));
      const note = active ? $('atlasEffectContext').textContent :
        '這件裝備或卡片尚無本機試算結果。選用後可逐項查看實際狀態。';
      return '<div class="catalog-detail-section" data-effect-detail="'+esc(id||'')+'"><h3>測傷效果</h3>'+
        '<p>'+esc(note)+'</p>'+statusView.details(itemEffects(id))+'</div>';
    }
    function readEffects(){
      let saved;
      try{saved=statusView.readSnapshot(localStorage);}catch{}
      savedEffects.clear();
      for(const entry of saved?.groups || []){
        for(const id of entry.members || [entry.id]){
          if(!/^\d+$/.test(id))continue;
          if(!savedEffects.has(id))savedEffects.set(id,[]);
          savedEffects.get(id).push(entry);
        }
      }
      $('atlasEffectContext').textContent = savedEffects.size ? '本機上次測傷 · '+saved.context :
        '請先在測傷區選裝。未選用的已知效果列為條件未達。';
    }
    readEffects();
    function refreshEffects(){
      readEffects();
      if(tab==='equipment'||tab==='cards')queryRender();
      const panel=$('catalogDialogContent').querySelector('[data-effect-detail]');
      if(panel)panel.outerHTML=effectDetail(panel.dataset.effectDetail);
    }
    window.addEventListener('storage',event=>{
      if(event.key===null || event.key===statusView.storageKey ||
        (event.key==='starro_damage_loadout' && !event.newValue))refreshEffects();
    });
    window.addEventListener('pageshow',event=>{if(event.persisted)refreshEffects();});
    statusFilter.addEventListener('change',()=>{state.page=1;queryRender();});
    setsOnly.addEventListener('change',()=>{state.page=1;queryRender();});
    let tab = tabs.includes(params.get('tab')) ? params.get('tab') : 'equipment';
    let scope = 'name';
    let category = '';
    let view = 'list';
    let job = '';
    let treeGroup = '';
    let onlyAllocated = false;
    let gearText = null;
    let jobsData = null;
    let itemsData = null;
    let jobsError = false;
    let itemsError = false;
    let itemsPending = false;
    let gearTextError = false;
    let gearTextPending = false;
    let countedEquipment;
    let countRecord;
    const selectedEffects = new Set();
    const plans = loadPlans();
    const cache = new Map();
    const currentPlan = ()=>plans[job] || {};
    const groupButtons = (dataKey,labels,current)=>
      labels.map(([value,label])=>'<button type="button" data-'+dataKey+'="'+esc(value)+'" aria-pressed="'+
        String(current(value))+'">'+esc(label)+'</button>').join('');

    const head = $('atlasHeadgear');
    head.replaceChildren(new Option('不限部位',''),...headSlots.map(slot=>new Option(slot,slot)));
    const cardSlot = $('atlasCardSlot');
    cardSlot.replaceChildren(new Option('不限部位',''),...cardSlots.map(slot=>new Option(slot,slot)));
    const weaponType = $('atlasWeaponType');
    weaponType.replaceChildren(new Option('全部武器類型',''),...[...weaponTypes,'未標示'].map(type=>new Option(type,type)));
    const showWeaponType = ()=>tab==='equipment' && (category==='武器' ||
      !category && (state.series || state.slots.includes('武器')));
    $('atlasEffectOptions').innerHTML=groupButtons('atlas-effect',[...effects.keys()].map(key=>[key,key]),()=>false);
    fetchData('counts').then(data=>{
      countRecord=data;
      renderCounts();
    }).catch(()=>{});
    fetchData('skills').then(data=>{
      jobsData = data;
      $('atlasWearJob').append(...Object.entries(data.jobs).sort((a,b)=>byName(a[1],b[1]))
        .map(([code,meta])=>new Option(meta.name,code)));
      if(tab==='jobs'){
        const requested = params.get('job');
        if(Object.hasOwn(jobsData.jobs,requested))job=requested;
        else if(requested)job=Object.keys(jobsData.jobs).find(code=>String(jobsData.jobs[code].id)===requested)||'';
        if(requested && !job)syncRoute();
      }
      renderCounts();
      queryRender();
    }).catch(()=>{jobsError=true;queryRender()});
    function requestItems(){
      if(itemsData||itemsError||itemsPending)return;
      itemsPending=true;
      fetchData('items').then(data=>{itemsData=data;itemsPending=false;renderCounts();queryRender()})
        .catch(()=>{itemsError=true;itemsPending=false;queryRender()});
    }
    function requestDescriptions(){
      if(gearText||gearTextPending||gearTextError)return;
      gearTextPending=true;
      equipmentDescriptions().then(data=>{gearText=data;gearTextPending=false;countedEquipment=null;queryRender()})
        .catch(()=>{gearTextError=true;gearTextPending=false;queryRender()});
    }

    function renderCounts(){
      const count = countedEquipment?.counts;
      const all = {equipment:count?.equipment,cards:count?.cards,items:itemsData?.items.length??countRecord?.items,
        jobs:jobsData ? Object.keys(jobsData.jobs).length : countRecord?.jobs};
      for(const node of document.querySelectorAll('[data-atlas-count]')){
        const value = all[node.dataset.atlasCount];
        node.textContent = value===undefined ? '' : number(value);
      }
    }

    function syncRoute(){
      const url = new URL(location.href);
      url.searchParams.set('tab',tab);
      if(job && tab==='jobs')url.searchParams.set('job',job);
      else url.searchParams.delete('job');
      if(state.series)url.searchParams.set('series',state.series);
      else url.searchParams.delete('series');
      if(state.query.trim())url.searchParams.set('q',state.query.trim());
      else url.searchParams.delete('q');
      history.replaceState(null,'',url);
    }

    function reset(){
      category='';
      job='';
      selectedEffects.clear();
      statusFilter.value='';
      setsOnly.checked=false;
      scope='name';
      $('atlasSearchScope').value='name';
      for(const id of ['atlasHeadgear','atlasCardSlot','atlasWeaponType','atlasWearJob','atlasWearLevel','atlasSockets'])$(id).value='';
      $('atlasSetOnly').checked=false;
      $('atlasSort').value='default';
      resetEquipment();
      syncRoute();
      queryRender();
    }

    for(const button of document.querySelectorAll('[data-atlas-tab]')){
      button.addEventListener('click',()=>{
        tab=button.dataset.atlasTab;
        category='';
        job='';
        weaponType.value='';
        cardSlot.value='';
        scope='name';
        $('atlasSearchScope').value=scope;
        state.page=1;
        syncRoute();
        queryRender();
      });
    }
    $('atlasSearchForm').addEventListener('submit',event=>{
      event.preventDefault();
      state.page=1;
      syncRoute();
      queryRender();
    });
    $('atlasSearchScope').addEventListener('change',event=>{scope=event.target.value;state.page=1;queryRender()});
    $('atlasCategory').addEventListener('click',event=>{
      const button=event.target.closest('[data-atlas-category]');
      if(!button)return;
      category=button.dataset.atlasCategory;
      head.value='';
      if(category!=='武器')weaponType.value='';
      job='';
      state.page=1;
      queryRender();
    });
    $('catalogWeaponSeries').addEventListener('click',event=>{
      const button=event.target.closest('[data-series]');
      if(!button)return;
      state.series=button.dataset.series;
      state.page=1;
      syncRoute();
      queryRender();
    });
    $('atlasEffectOptions').addEventListener('click',event=>{
      const key=event.target.closest('[data-atlas-effect]')?.dataset.atlasEffect;
      if(!key)return;
      if(selectedEffects.has(key))selectedEffects.delete(key);
      else selectedEffects.add(key);
      state.page=1;
      queryRender();
    });
    for(const id of ['atlasHeadgear','atlasCardSlot','atlasWeaponType','atlasWearJob','atlasWearLevel','atlasSockets','atlasSetOnly','atlasSort']){
      $(id).addEventListener('change',()=>{state.page=1;queryRender()});
    }
    $('atlasViews').addEventListener('click',event=>{
      const newView=event.target.closest('[data-atlas-view]')?.dataset.atlasView;
      if(newView){view=newView;queryRender();}
    });
    $('catalogReset').addEventListener('click',reset);
    $('catalogResults').addEventListener('click',event=>{
      const code=event.target.closest('[data-atlas-job]')?.dataset.atlasJob;
      if(code && jobsData?.jobs[code]){
        job=code;
        treeGroup='';
        onlyAllocated=false;
        syncRoute();
        queryRender();
        $('atlasJobHeading')?.focus();
      }
    });
    $('atlasSkillTree').addEventListener('click',event=>{
      if(event.target.closest('[data-atlas-back]')){
        job='';
        syncRoute();
        queryRender();
        $('atlasCategory').querySelector('[aria-pressed=true]')?.focus();
        return;
      }
      const button=event.target.closest('[data-skill]');
      if(!button || !job)return;
      const code=button.dataset.skill;
      const [id,name,description] = jobsData.skills[code] || [null,code,''];
      openDialog(name || code,'技能'+(id?' #'+id:''),image(id,'skills'),description,jobsData.source);
    });
    $('atlasSkillTree').addEventListener('change',event=>{
      const control=event.target;
      const code=control.dataset.skillLevel;
      if(code && job){
        const rows=jobSkills(job);
        const plan=currentPlan();
        const step=Number(control.value)-(plan[code]||0);
        const {available}=skillPointSummary(jobsData,rows,plan);
        const updated=Number.isInteger(step) && (freeSkills.has(code)||step<=available)
          ? changeSkill(plan,rows,code,step) : null;
        if(updated){
          plans[job]=updated;
          try{localStorage.setItem(skillPlanKey,JSON.stringify(plans));}catch{}
        }
      }else if(control.id==='atlasTreeGroup')treeGroup=control.value;
      else if(control.id==='atlasAllocatedOnly')onlyAllocated=control.checked;
      else return;
      renderTree();
      ($(control.id)||$('atlasAllocatedOnly')).focus();
    });
    function jobSkills(code){
      if(!cache.has(code))cache.set(code,compileSkills(jobsData,code));
      return cache.get(code);
    }

    function skillName(code){
      return jobsData.skills[code]?.[1] || code;
    }

    function sort(rows,lookup){
      const mode = $('atlasSort').value;
      if(mode==='default')return rows;
      const compare = mode==='id' ? byId : mode==='id-desc' ? (a,b)=>byId(b,a) : mode==='name' ? byName :
        (a,b)=>(a.level||Infinity)-(b.level||Infinity)||byName(a,b);
      return [...rows].sort((a,b)=>compare(lookup(a),lookup(b)));
    }

    function gearRows(){
      const entries = equipment();
      const index = equipmentIndex();
      if(countedEquipment?.entries===entries && countedEquipment?.index===index)return countedEquipment.rows;
      const counts={equipment:0,cards:0};
      const rows=entries.map(item=>{
        const info=equipmentInfo(item);
        const facts=equipmentFacts(item,info,index?.get(info.itemId),gearText?.[info.itemId]||'');
        counts[facts.card?'cards':'equipment']++;
        return {item,facts};
      });
      countedEquipment={entries,index,counts,rows};
      return rows;
    }

    function renderGear(){
      const isCards=tab==='cards';
      const cardPosition=isCards ? cardSlot.value : '';
      const selectedWeapon=showWeaponType() ? weaponType.value : '';
      const needsText=Boolean((scope==='description'&&state.query.trim())||selectedEffects.size||$('atlasWearLevel').value||
        $('atlasWearJob').value||$('atlasSetOnly').checked||head.value||cardPosition||
        $('atlasSort').value==='level');
      if(needsText)requestDescriptions();
      const rows=gearRows();
      renderCounts();
      const query=state.query.trim();
      const wear=jobsData?.jobs[$('atlasWearJob').value];
      const level=Number($('atlasWearLevel').value);
      const sockets=$('atlasSockets').value;
      const position=category==='頭飾' ? head.value : '';
      const id=idQuery(query);
      const words=tokens(query);
      const filterEquipment=equipmentFilter(!id&&scope==='name'?query:'');
      const includeCards=!category&&(query||state.slots.includes('卡片'));
      const filters=[...selectedEffects].map(label=>effects.get(label));
      const onlySets=$('atlasSetOnly').checked;
      const status = statusFilter.value;
      const filtered=rows.filter(({item,facts})=>{
        if(id&&String(facts.id)!==id)return false;
        if(isCards ? !facts.card : facts.card&&!includeCards)return false;
        if(category&&category!==(isCards?facts.cardKind:facts.kind))return false;
        if(cardPosition&&facts.cardSlot!==cardPosition)return false;
        if(selectedWeapon&&(facts.kind!=='武器'||facts.weaponType!==selectedWeapon))return false;
        if(!isCards && (position&&facts.headSlot!==position || level&&facts.level>level ||
          sockets!==''&&facts.sockets!==Number(sockets) || !jobCanWear(wear,facts.job) ||
          onlySets&&!/(套裝|組合效果|搭配.{0,35}(一起|同時|裝備|穿戴)|一同裝備)/s.test(facts.body)))return false;
        if(filters.some(pattern=>!pattern.test(facts.body)))return false;
        if(!isCards&&!filterEquipment(item))return false;
        if((status || setsOnly.checked) && !itemEffects(facts.id).some(group=>group.rows.some(row=>!status || row.status===status)))return false;
        if(id||!query)return true;
        if(scope==='description')return matches(words,facts.body);
        return !isCards||matches(words,[facts.name,facts.id].join(' '));
      });
      const ordered=sort(filtered,row=>row.facts);
      renderList(ordered.map(row=>row.item),gearCard,{equipment:true});
      if(needsText&&!gearText)$('catalogStatus').textContent=gearTextError
        ? '完整說明暫時無法載入，顯示可用資料。' : '載入台服說明以套用條件…';
    }

    function itemCard(row,index){
      const [id,name,categories,description]=row;
      return '<article class="catalog-card atlas-entry"><div class="catalog-card__top">'+imageHtml(image(id),'道')+
        '<h3 class="catalog-card__name">'+esc(name)+'</h3></div><div class="catalog-card__body"><div class="catalog-card__effect">'+
        esc(description.replace(/\s+/g,' ').slice(0,125))+'</div></div><div class="catalog-card__bottom"><span>'+
        esc('#'+id+' · '+categories[0])+'</span>'+detailButton('道具詳情','atlas-item',String(index))+'</div></article>';
    }

    function renderItems(){
      if(!itemsData){
        requestItems();
        renderList([],itemCard,{});
        $('catalogStatus').textContent=itemsError?'台服道具資料暫時無法載入。':'載入台服道具資料…';
        return;
      }
      const query=state.query.trim();
      const id=idQuery(query);
      const words=tokens(query);
      const rows=itemsData.items.filter(row=>(!category||row[2].includes(category))&&
        (id ? String(row[0])===id : matches(words,scope==='description'?row[3]:row[1])));
      renderList(sort(rows,row=>({id:row[0],name:row[1]})),itemCard,{});
    }

    const portrait=(meta,code)=>'<span class="atlas-portrait job-sprite" data-job-code="'+esc(code)+
      '" role="img" aria-label="'+esc(meta.name+' 職業圖示')+'"></span>';

    function showPortraits(parent,lazy){
      for(const box of parent.querySelectorAll('[data-job-code]')){
        const {name,id}=jobsData.jobs[box.dataset.jobCode];
        StarroJobPortraits.show(box,StarroJobPortraits.resolve(name,'male',id),lazy);
      }
    }

    function jobCard([code,meta]){
      return '<article class="catalog-card atlas-entry atlas-job-card"><div class="catalog-card__top">'+portrait(meta,code)+
        '<h3 class="catalog-card__name">'+esc(meta.name)+'</h3></div><div class="catalog-card__bottom"><span>'+
        esc([meta.stage,meta.id!==null?'#'+meta.id:''].filter(Boolean).join(' · '))+'</span><button type="button" data-atlas-job="'+
        esc(code)+'" aria-label="'+esc('查看 '+meta.name+' 技能樹')+'">技能樹</button></div></article>';
    }

    function renderJobs(){
      if(job&&jobsData?.jobs[job]){
        $('catalogStatus').textContent='技能樹';
        renderTree();
        return;
      }
      const query=state.query.trim();
      const searchId=idQuery(query);
      const words=tokens(query);
      const rows=Object.entries(jobsData?.jobs||{}).filter(([code,meta])=>{
        if(category&&meta.stage!==category)return false;
        if(!query)return true;
        if(scope==='name'&&(searchId?String(meta.id)===searchId:matches(words,meta.name+' '+code)))return true;
        return [...jobSkills(code).keys()].some(key=>{
          const [id,name,description,alias]=jobsData.skills[key]||[];
          return searchId ? String(id)===searchId : matches(words,scope==='description'?description:
            [name,alias,key].join(' '));
        });
      });
      renderList(sort(rows,row=>row[1]),jobCard,{});
      if(jobsData)showPortraits($('catalogResults'),true);
      if(!jobsData)$('catalogStatus').textContent=jobsError?'技能資料暫時無法載入。':'載入職業與技能…';
    }

    function renderTree(){
      const meta=jobsData.jobs[job];
      const plan=currentPlan();
      const rows=jobSkills(job);
      const {used,total,available,stagePoints,requiredLevels}=skillPointSummary(jobsData,rows,plan);
      const second=(jobsData.trees[job]?.[0]||[]).find(code=>jobsData.jobs[code]?.stage==='二轉');
      const stageName=key=>{
        const stage=jobsData.jobs[key];
        return stage.stage==='進階二轉' && second ? jobsData.jobs[second].name+'／'+stage.name : stage.name;
      };
      const groups=new Map();
      for(const entry of rows.values()){
        if(!groups.has(entry.group))groups.set(entry.group,[]);
        groups.get(entry.group).push(entry);
      }
      const displayed=[...groups].filter(([key])=>!treeGroup||treeGroup===key).map(([key,list])=>
        [key,onlyAllocated?list.filter(entry=>plan[entry.code]>0):list]).filter(([,list])=>list.length);
      function tile(row){
        const {code,max,requires,base,jobLevel}=row;
        const [id]=jobsData.skills[code]||[];
        const name=skillName(code);
        const lv=plan[code]||0;
        const locked=requires.some(([need,level])=>(plan[need]||0)<level);
        const free=freeSkills.has(code);
        const minimum=Math.min(lv,requiredLevels.get(code)||0);
        const maximum=locked ? lv : Math.min(max,lv+(free ? max : available));
        const levels=Array.from({length:max+1},(_,level)=>'<option value="'+level+'"'+
          (level===lv?' selected':'')+(level<minimum||level>maximum?' disabled':'')+'>'+level+'</option>').join('');
        const requirements=requires.map(([need,level])=>skillName(need)+' Lv. '+level)
          .concat(base?'Base Lv. '+base:[],jobLevel?'Job Lv. '+jobLevel:[]);
        return '<li class="atlas-skill'+(locked?' atlas-skill-locked':'')+'"><button type="button" class="atlas-skill-label" data-skill="'+
          esc(code)+'">'+imageHtml(image(id,'skills'),'技')+'<span>'+esc(name)+'</span></button><small>'+
          esc(requirements.length?'前置 '+requirements.join('、'):'')+'</small><label class="atlas-skill-level">'+
          '<span>'+(free?'任務技能':'等級')+'</span><select id="atlasSkillLevel-'+esc(code)+'" data-skill-level="'+esc(code)+
          '" aria-label="'+esc(name+' 等級')+'"'+(minimum===maximum?' disabled':'')+'>'+levels+'</select><span>／'+max+'</span></label></li>';
      }
      const pointBalance=used>total?'超出 '+(used-total):'可用 '+available;
      $('atlasSkillTree').innerHTML='<header class="atlas-job-heading">'+portrait(meta,job)+'<div><h2 id="atlasJobHeading" tabindex="-1">'+
        esc(meta.name)+'</h2><p>已配 '+used+'／'+total+' 點 · '+pointBalance+' 點</p></div>'+
        '<button type="button" data-atlas-back>返回職業列表</button></header>'+
        '<div class="atlas-tree-views"><label>轉職階段 <select id="atlasTreeGroup"><option value="">全部技能樹</option>'+
        [...groups.keys()].map(key=>'<option value="'+esc(key)+'"'+(treeGroup===key?' selected':'')+'>'+esc(stageName(key))+'</option>').join('')+
        '</select></label><label><input id="atlasAllocatedOnly" type="checkbox"'+(onlyAllocated?' checked':'')+'> 只看已配點</label></div>'+
        (displayed.length?displayed.map(([key,skills])=>'<section class="atlas-job-stage"><header><h3>'+esc(stageName(key))+
          '</h3><span>已配 '+stagePoints.get(key).used+'／'+stagePoints.get(key).total+' 點</span></header><ul>'+
          skills.map(tile).join('')+'</ul></section>').join(''):'<p class="catalog-empty">這個階段目前沒有符合條件的技能。</p>')+
        '<p class="atlas-tree-source"><a href="'+esc(jobsData.source)+'" target="_blank" rel="noopener noreferrer">台服技能資料與前置來源</a> · '+
        '<a href="'+esc(jobsData.pointSource)+'" target="_blank" rel="noopener noreferrer">職業等級與點數參考</a></p>';
      showPortraits($('atlasSkillTree'),false);
    }

    function render(){
      const gear = tab==='equipment'||tab==='cards';
      const tree = tab==='jobs'&&Boolean(job&&jobsData?.jobs[job]);
      const categories=tab==='equipment'?equipmentKinds:tab==='cards'?cardKinds:tab==='items'?itemKinds:stages;
      document.body.dataset.atlasTab=tab;
      for(const button of document.querySelectorAll('[data-atlas-tab]')){
        button.setAttribute('aria-pressed',String(button.dataset.atlasTab===tab));
      }
      const categoryBox=$('atlasCategory');
      const choices=[['','全部'],...categories.map(value=>[value,value])];
      if(categoryBox.dataset.tab!==tab){
        categoryBox.innerHTML=groupButtons('atlas-category',choices,value=>value===category);
        categoryBox.dataset.tab=tab;
      }
      for(const button of categoryBox.querySelectorAll('button')){
        button.setAttribute('aria-pressed',String(button.dataset.atlasCategory===category));
      }
      $('atlasHeadgearField').hidden=tab!=='equipment'||category!=='頭飾';
      $('atlasCardSlotField').hidden=tab!=='cards';
      $('atlasWeaponTypeField').hidden=!showWeaponType();
      $('atlasEquipmentSlots').hidden=tab!=='equipment';
      $('catalogWeaponSeries').hidden=tab!=='equipment';
      $('atlasEquipmentFields').hidden=tab!=='equipment';
      $('atlasEffects').hidden=!gear;
      $('atlasJobSource').hidden=tab!=='jobs';
      $('atlasEffectStatus').hidden=!gear;
      $('atlasSortField').hidden=tree;
      $('atlasViews').hidden=tree;
      $('catalogResults').hidden=tree;
      $('catalogPagination').hidden=tree;
      $('atlasSkillTree').hidden=!tree;
      $('catalogOnlineSearch').hidden=tab==='jobs';
      $('atlasReferenceLink').href='https://rodb.poplab.tw/twro/'+tab+'.html';
      $('catalogResults').dataset.atlasView=view;
      for(const button of document.querySelectorAll('#atlasViews button')){
        button.setAttribute('aria-pressed',String(button.dataset.atlasView===view));
      }
      for(const button of document.querySelectorAll('[data-atlas-effect]')){
        button.setAttribute('aria-pressed',String(selectedEffects.has(button.dataset.atlasEffect)));
      }
      if(gear)renderGear();
      else if(tab==='items')renderItems();
      else renderJobs();
    }
    function openItem(row){
      const [id,name,categories,description]=row;
      openDialog(name,'#'+id+' · '+categories.join('／'),image(id),description,itemsData.source);
    }

    return {render,openItem,effectBadges,effectDetail};
  }

  return {mount,image,equipmentFacts,jobCanWear,compileSkills,changeSkill};
})();
if(typeof module==='object' && module.exports)module.exports=StarroAtlas;
