(function(){
  'use strict';

  const factor = value => 1 + value / 100;
  function remainingFactor(reduction){
    const text = String(reduction);
    const decimals = text.split('.')[1]?.length ?? 0;
    if(decimals > 12 || text.includes('e')) return (100 - reduction) / 100;
    const scale = 10 ** decimals;
    return Math.round((100 - reduction) * scale) / (100 * scale);
  }

  function damageEstimate({mode, skillPercent, reduction, attack, values}){
    if(!['physical','magic'].includes(mode) || !Number.isFinite(skillPercent) || skillPercent < 0 ||
       !Number.isFinite(attack) || attack < 0 || !Number.isFinite(reduction) || reduction < 0 || reduction > 100){
      return null;
    }
    const targetFactor = factor(values.element) * factor(values.rank) * factor(values.race) * factor(values.size);
    const sharedFactor = factor(values.crit) * factor(values.crate) * factor(values.final);
    const attackFactor = mode === 'magic'
      ? factor(values.matkPercent) * targetFactor * factor(values.elementMagic) * factor(values.smatk)
      : (targetFactor * factor(values.elementAttack) + values.atkPercent / 100) *
        factor(values.range) * factor(values.patk);
    const before = attack * attackFactor * sharedFactor * (skillPercent / 100);
    return Number.isFinite(before) && before >= 0 ? {before, after:before * remainingFactor(reduction)} : null;
  }

  const panelFields = [
    ['atkPercent','ATK（%）','physical','ATK%'], ['matkPercent','MATK（%）','magic','MATK%'],
    ['patk','P.ATK','physical','P.ATK'], ['smatk','S.MATK','magic','S.MATK'], ['final','其他終傷（%）'],
    ['element','對屬性（%）'], ['rank','對階級（%）'], ['race','對種族（%）'], ['size','對體型（%）'],
    ['elementAttack','屬性攻擊（%）','physical'], ['range','近／遠距傷害（%）','physical'],
    ['elementMagic','屬性魔法傷害（%）','magic','全屬性魔法傷害%','所有屬性的魔法傷害%'],
    ['crit','爆傷（%）',null,'爆擊傷害%'], ['crate','C.RATE',null,'C.RATE']
  ];
  const targetTerms = {
    element:['全屬性物理/魔法傷害%','對全屬性魔物物理/魔法傷害%',
      '對全屬性敵人的物理傷害%','對全屬性敵人的魔法傷害%'],
    rank:['全階級物理/魔法傷害%','對全階級物理/魔法傷害%',
      '對全階級的物理傷害%','全階級魔法傷害%'],
    race:['全種族物理/魔法傷害%','對全種族物理/魔法傷害%',
      '對所有種族怪物的物理傷害%','對所有種族怪物的魔法傷害%','對全種族的物理傷害%','對全種族的魔法傷害%'],
    size:['全體型物理/魔法傷害%','對全體型物理/魔法傷害%',
      '對所有體型敵人的物理傷害%','對所有體型敵人的魔法傷害%','全體型物理傷害%','全體型魔法傷害%']
  };
  function collectionDamageValues(totals,mode,attackRange){
    const sum = keys => keys.reduce((value,key) => value + (totals.get(key) || 0),0);
    const values = Object.fromEntries(panelFields.map(([key,,fieldMode,...keys]) => [
      key, !fieldMode || mode === fieldMode ? sum(keys) : 0
    ]));
    for(const [key,names] of Object.entries(targetTerms)){
      const kind = mode === 'magic' ? '魔法' : '物理';
      values[key] = sum(names.filter(name => name.includes(kind)));
    }
    const melee = sum(['近距離傷害%','近距離物理傷害%']);
    const ranged = sum(['遠距離傷害%']);
    values.range = attackRange === '近距離' ? melee : attackRange === '遠距離' ? ranged : melee === ranged ? melee : 0;
    return {values, attack:totals.get(mode === 'magic' ? 'MATK' : 'ATK') || 0, needsRange:mode === 'physical' && !attackRange && melee !== ranged};
  }

  if(typeof module !== 'undefined' && module.exports){
    module.exports = {damageEstimate,remainingFactor,collectionDamageValues};
    return;
  }

  const page = document.querySelector('.damage-page');
  if(!page)return;
  const $ = id => document.getElementById(id);
  const frontSlots = ['頭上','頭中','頭下','鎧甲','武器','盾牌','披肩','鞋子','飾品左','飾品右'];
  const costumeSlots = ['競標頭上','競標頭中','競標頭下','競標披肩'];
  const backSlots = ['影子鎧甲','影子武器','影子盾牌','影子鞋子','影子耳環','影子墜子'];
  const urStoneOptions = [
    ['未鑲嵌',''],...window.StarroConfig.defaults.features.cash.urBox2.map(({name}) => [name,name])
  ];
  const fourthAffixes = ['種族','體型','階級','屬性']
    .map(kind => ['對全'+kind+'魔物最終傷害',5,25,'%']);
  const urBooks = [
    ['冷卻',0.3,0.6,'秒','技能冷卻時間減少'],
    ['近攻',25,75,'%','近距離物理傷害增加'],
    ['遠攻',25,75,'%','遠距離物理傷害增加'],
    ['種族物理傷害',15,45,'%','對種族魔物的物理攻擊增加'],
    ['種族魔法傷害',15,45,'%','對種族魔物的魔法攻擊增加'],
    ['背刺',50,150,'%','背面攻擊最終傷害增加'],
    ['屬性詛咒',25,75,'%','全屬性物理傷害增加'],
    ['元素魔法',25,75,'%','全屬性魔法傷害增加'],
    ['物理範圍',30,90,'%','物理範圍技能最終傷害增加'],
    ['魔法範圍',30,90,'%','魔法範圍技能最終傷害增加'],
    ['爆擊傷害',null,null,'','所有技能套用爆擊。'],
    ['技能爆擊',null,null,'','技能爆擊時的額外傷害不會被減半。']
  ].map(([name,...effect]) => ['UR服飾魔法書('+name+')',...effect]);
  const portraits = {
    '盧恩龍爵':'dragon-knight', '樞機主教':'cardinal', '禁咒魔導士':'arch-mage',
    '風鷹狩獵者':'wind-hawk', '十字影武':'shadow-cross', '機甲神匠':'meister',
    '帝國聖衛軍':'imperial-guard', '聖裁者':'inquisitor', '元素支配者':'elemental-master',
    '天籟頌者':'troubadour', '樂之舞靈':'trouvere', '深淵追跡者':'abyss-chaser', '生命締造者':'biolo',
    '夜行使':'archer','月影忍者/疾風忍者':'ninja','終極初學者':'novice',
    '魂靈師':'summoner','契靈士':'sage','天帝':'sage'
  };
  const damageModes = {
    '盧恩龍爵':'physical', '禁咒魔導士':'magic', '元素支配者':'magic',
    '機甲神匠':'physical', '風鷹狩獵者':'physical', '夜行使':'physical', '契靈士':'magic'
  };
  const type = $('damageType');
  const reductionSelect = $('damageReduction');
  const applyCollection = $('damageUseCollection');
  const skillCalculator = $('skillMultiplierCalculator');
  const collectionSimulation = window.StarroCollectionSimulation;
  const displayNumber = new Intl.NumberFormat('zh-TW', {maximumFractionDigits:2});
  const displayCoefficient = new Intl.NumberFormat('zh-TW', {minimumFractionDigits:2, maximumFractionDigits:12});
  const displayEffect = new Intl.NumberFormat('zh-TW', {maximumFractionDigits:4,signDisplay:'exceptZero'});
  const storageKey = 'starro_damage_loadout';
  let selectedSkill = {};
  let collectionTotals = new Map();
  const affixFields = [];

  function persistable(element,id){
    element.id = id;
    element.dataset.damagePersist = '';
    return element;
  }
  function labeledControl(parent,text,input){
    const label = document.createElement('label');
    label.textContent = text;
    label.append(input);
    parent.append(label);
    return label;
  }
  function slot(parent,id,text,side){
    const input = persistable(document.createElement('input'),id);
    input.type = 'text';
    input.maxLength = 100;
    input.setAttribute('aria-label',side+' '+text);
    labeledControl(parent,text,input);
  }
  function selectField(parent,id,label,options){
    const select = persistable(document.createElement('select'),id);
    select.setAttribute('aria-label',label);
    for(const [text,value] of options)select.add(new Option(text,value));
    labeledControl(parent,label,select);
    return select;
  }

  function addCostumeFields(parent,slotName,slotIndex){
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = slotName;
    details.append(summary);
    for(let number=1;number<=5;number++){
      addAffixField(details,'damageCostume'+slotIndex+'Affix'+number,slotName,number,'costume');
    }
    const stone = selectField(details,'damageCostume'+slotIndex+'UrStone','UR 石頭',urStoneOptions);
    stone.setAttribute('aria-label',slotName+' UR 石頭');
    parent.append(details);
  }

  function addAffixField(parent,id,slotName,number,source){
    const row = document.createElement('div');
    row.className = 'damage-affix';
    const select = selectField(row,id,'第 '+number+' 詞',[['未選擇','']]);
    select.setAttribute('aria-label',slotName+'第 '+number+' 詞');
    const amount = persistable(document.createElement('input'),id+'Value');
    amount.type = 'number';
    amount.inputMode = 'decimal';
    amount.setAttribute('aria-label',slotName+'第 '+number+' 詞數值');
    const description = document.createElement('p');
    description.id = id+'Effect';
    description.className = 'tiny';
    row.append(description);
    amount.setAttribute('aria-describedby',description.id);
    labeledControl(row,'數值',amount);
    const status = document.createElement('p');
    status.className = 'tiny';
    status.setAttribute('role','status');
    row.append(status);
    parent.append(row);
    affixFields.push({number,select,amount,description,status,source});
  }

  function updateAffixAmount(field, previous = ''){
    const {select,amount,description} = field;
    const item = field.options.get(select.value);
    const hasValue = Boolean(item && Number.isFinite(item.min) && Number.isFinite(item.max) && item.min <= item.max);
    amount.parentElement.hidden = !hasValue;
    amount.required = hasValue;
    if(hasValue){
      amount.min = item.min;
      amount.max = item.max;
      amount.step = item.step;
      amount.value = previous || String(item.min);
      const unit = item.unit.startsWith('%') ? '%' : item.unit;
      const suffix = item.unit.startsWith('%') ? item.unit.slice(1) : '';
      description.textContent = (item.effect ? item.effect+' ' : '')+item.min+'～'+item.max+unit+suffix;
    }else{
      amount.value = select.value && !item ? previous : '';
      description.textContent = item?.effect || (select.value && !item ? '此詞條未列於目前詞池，請核對後重新選擇。' : '');
    }
    description.hidden = !description.textContent;
    validateAffixAmount(field);
  }

  function validateAffixAmount({amount,status}){
    const invalid = amount.required && !amount.validity.valid;
    amount.setAttribute('aria-invalid',String(invalid));
    status.textContent = invalid ? '請輸入範圍內的有效數值。' : '';
    status.hidden = !invalid;
  }

  function refreshAffixOptions(saved, auctionOnly = false){
    const config = window.StarroConfig?.get('features.auctionNeedle',{});
    for(const field of affixFields){
      const {number,select,amount,source} = field;
      if(auctionOnly && (source !== 'costume' || number > 3))continue;
      const selected = saved?.[select.id] ?? select.value;
      const previous = saved?.[amount.id] ?? amount.value;
      const rows = source === 'pet' ? STARRO_PET_AFFIXES.pools[number-1].rows
        : number === 4 ? fourthAffixes : number === 5 ? urBooks : STARRO_AUCTION_NEEDLE.pool(number,config);
      const options = new Map();
      for(const row of rows){
        if(!Array.isArray(row) || typeof row[0] !== 'string' || !row[0] || options.has(row[0]))continue;
        const [name,min,max,rawUnit,rawEffect] = row;
        const unit = typeof rawUnit === 'string' ? rawUnit : '';
        const effect = typeof rawEffect === 'string' ? rawEffect : '';
        const inTenths = unit === '0.1秒';
        options.set(name,{
          min:inTenths ? min/10 : min,max:inTenths ? max/10 : max,
          unit:inTenths ? '秒' : unit,step:inTenths ? '0.1' : number <= 3 ? '1' : 'any',
          effect:effect || (min === null ? name : '')
        });
      }
      if(source === 'costume' && number === 3){
        for(const name of [STARRO_AUCTION_NEEDLE.specialMagic,STARRO_AUCTION_NEEDLE.specialBuff]){
          options.set(name,{effect:name});
        }
      }
      field.options = options;
      select.replaceChildren(new Option('未選擇',''),...[...options.keys()].map(name => new Option(name,name)));
      if(typeof selected === 'string' && selected && !options.has(selected)){
        const unavailable = new Option(selected+'（待核對）',selected);
        unavailable.disabled = true;
        select.add(unavailable);
      }
      select.value = typeof selected === 'string' ? selected : '';
      updateAffixAmount(field,typeof previous === 'string' ? previous : '');
    }
  }

  frontSlots.forEach((text,index) => {
    slot($('damageFrontSlots'),'frontSlot'+index,text,'正面裝');
    const fields = document.createElement('div');
    fields.className = 'damage-front-spec';
    selectField(fields,'damageRefine'+index,text+'精煉',[
      ['未設定',''], ...Array.from({length:31},(_,level) => ['+'+level,String(level)])
    ]);
    selectField(fields,'damageGrade'+index,text+'評級',[
      ['未設定',''], ...['D','C','B','A','S','SS','SSS'].map(grade => [grade,grade])
    ]);
    $('damageFrontSpecs').append(fields);
  });
  slot($('damageFrontSlots'),'frontTalisman','護身符','正面裝');
  costumeSlots.forEach((text,index) => {
    const costume = document.createElement('div');
    costume.className = 'damage-costume';
    addCostumeFields(costume,text,index);
    $('damageBackSlots').append(costume);
  });
  backSlots.forEach((text,index) => slot($('damageBackSlots'),'backSlot'+(index+costumeSlots.length),text,'反面裝'));
  const petCollections = new Set([
    '異常乖巧的女武神','異常乖巧的魔劍士','異常乖巧的魔王','異常乖巧的絕望之神'
  ]);
  const petEquipment = [...new Set(ITEMS.filter(item => item.group === '特殊收藏' && petCollections.has(item.name))
    .flatMap(item => item.required)
    .filter(name => /^\+\d+\s+(?:進階)?寵物/.test(name))
    .map(name => name.replace(/^\+\d+\s+/,'')))];
  selectField($('damagePetEquipmentFields'),'damagePetEquipment','寵物裝備',[
    ['未裝備',''],...petEquipment.map(name => [name,name])
  ]);
  const petStone = selectField($('damagePetEquipmentFields'),'damagePetUrStone','UR 石頭',urStoneOptions);
  petStone.setAttribute('aria-label','寵物裝備 UR 石頭');
  STARRO_PET_AFFIXES.pools.forEach((_,index) => {
    const number = index+1;
    addAffixField($('damagePetAffixes'),'damagePetAffix'+number,'寵物裝備',number,'pet');
  });
  for(const [key,text,mode] of panelFields){
    const input = persistable(document.createElement('input'),'panel-'+key);
    input.type = 'number';
    input.step = 'any';
    input.inputMode = 'decimal';
    input.value = '0';
    const label = labeledControl($('damagePanelValues'),text,input);
    if(mode)label.dataset.damageMode = mode;
  }

  const runeRows = [];
  STARRO_RUNE_MONUMENTS.forEach(({series,sets},seriesIndex) => {
    const group = document.createElement('details');
    const heading = document.createElement('summary');
    heading.textContent = series === '極限塔' ? series : series+'寶石';
    group.append(heading);
    sets.forEach(({name,base,refine,permanent},index) => {
      const id = 'damageRune'+seriesIndex+'-'+index;
      const row = document.createElement('div');
      row.className = 'damage-rune';
      const selected = persistable(document.createElement('input'),id);
      selected.type = 'checkbox';
      const label = labeledControl(row,name,selected);
      label.prepend(selected);
      const level = selectField(row,id+'Level',name+'強化',Array.from({length:15},(_,i) => ['+'+(i+1),String(i+1)]));
      const effect = document.createElement('p');
      effect.className = 'tiny';
      effect.textContent = [base,refine,permanent].filter(text => text && text !== 'N/A').join('\n');
      row.append(effect);
      group.append(row);
      runeRows.push({selected,level:level.parentElement,effect});
    });
    $('damageRuneOptions').append(group);
  });

  const savedFields = [...page.querySelectorAll('[data-damage-persist]')];
  let saved;
  try{
    saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    for(const input of savedFields){
      const savedValue = saved?.[input.id];
      if(input.type === 'checkbox'){
        if(typeof savedValue === 'boolean')input.checked = savedValue;
      }else if(typeof savedValue === 'string' && (input.tagName !== 'SELECT' ||
        [...input.options].some(option => option.value === savedValue))){
        input.value = savedValue;
      }
    }
  }catch{}
  refreshAffixOptions(saved);
  const legacyCostumeNames = Object.fromEntries(Object.entries(saved ?? {}).filter(
    ([key,value]) => /^backSlot[0-3]$/.test(key) && typeof value === 'string' && value
  ));

  function renderRunes(){
    let count = 0;
    for(const {selected,level,effect} of runeRows){
      level.hidden = effect.hidden = !selected.checked;
      if(selected.checked)count++;
    }
    $('damageRuneSummary').textContent = count ? '符文（已選 '+count+' 套）' : '符文';
  }

  function refreshCollection(){
    const items = collectionSimulation.collectionItems(ITEMS,window.StarroConfig?.get('features.catalog.items',[]));
    const {count,entries,conditions} = collectionSimulation.calculate(items,collectionSimulation.loadSelection());
    collectionTotals = new Map(applyCollection.checked ? entries : []);
    $('damageCollectionSummary').textContent = applyCollection.checked
      ? '收藏能力（已勾選 '+count+' 項）' : '收藏能力（暫停套用）';
    const effects = $('damageCollectionEffects');
    effects.replaceChildren();
    for(const [name,value] of entries){
      const term = document.createElement('dt');
      term.textContent = name.endsWith('%') ? name.slice(0,-1) : name;
      const amount = document.createElement('dd');
      amount.textContent = displayEffect.format(value)+(name.endsWith('%') ? '%' : '');
      effects.append(term,amount);
    }
    $('damageCollectionNotes').textContent = count
      ? '試算採用與目前公式相符的直接能力。'+(conditions.length ? '另有 '+conditions.length+' 組條件效果待手動確認。' : '')
      : '可到收藏專區勾選收藏。';
    const bonuses = Object.fromEntries(['POW','SPL','CON','STR','INT','MHP','MSP','MHP%','MSP%','技能終傷%']
      .map(key => [key,collectionSimulation.statBonus(key,collectionTotals)]));
    skillCalculator.collectionBonuses = bonuses;
    skillCalculator.dispatchEvent(new Event('starro-collection-change'));
  }

  function value(input, empty = 0){
    return input.value === '' ? empty : input.validity.valid ? input.valueAsNumber : NaN;
  }

  function renderDamage(){
    const mode = type.value;
    for(const field of page.querySelectorAll('[data-damage-mode]'))field.hidden = field.dataset.damageMode !== mode;
    const reduction = Number(reductionSelect.value);
    $('damageCoefficient').textContent = '×'+displayCoefficient.format(remainingFactor(reduction));

    const baseAttack = value($(mode === 'magic' ? 'damageMatk' : 'damageAtk'),NaN);
    const collection = collectionDamageValues(collectionTotals,mode,$('damageAttackRange').value);
    const values = Object.fromEntries(panelFields.filter(([, , fieldMode]) => !fieldMode || fieldMode === mode)
      .map(([key]) => [key, value($('panel-'+key)) + collection.values[key]]));
    const result = damageEstimate({mode,skillPercent:selectedSkill.percent,reduction,attack:baseAttack+collection.attack,values});
    $('damageBefore').textContent = result ? displayNumber.format(result.before) : '—';
    $('damageAfter').textContent = result
      ? result.after > 0 && result.after < 0.01 ? result.after.toExponential(4) : displayNumber.format(result.after)
      : '—';
    $('damageMessage').textContent = result ? (collection.needsRange ? '選擇近／遠距類型以套用對應收藏。' : '')
      : !mode ? '請選擇傷害類型。'
      : !Number.isFinite(selectedSkill.percent) ? '請在「技能倍率與角色素質」填入有效倍率。'
      : !Number.isFinite(baseAttack) ? '填入面板數值以計算傷害。'
      : '請核對傷害面板數值。';
  }

  skillCalculator.addEventListener('starro-skill-change', event => {
    const next = event.detail;
    if(next.job !== selectedSkill.job || next.skill !== selectedSkill.skill){
      type.value = damageModes[next.job] || '';
      const name = next.job || '自訂角色';
      $('damagePortrait').dataset.portrait = portraits[next.job] || 'novice';
      $('damagePortrait').setAttribute('aria-label',name);
      $('damageJob').textContent = name;
    }
    selectedSkill = next;
    renderDamage();
  });

  document.addEventListener('starro-config-applied',()=>{
    refreshAffixOptions(null,true);
    refreshCollection();
  });
  window.addEventListener('storage',event => {
    if(event.key === collectionSimulation.progressKey || event.key === null)refreshCollection();
  });
  page.addEventListener('input', event => {
    const affix = affixFields.find(field => field.select === event.target || field.amount === event.target);
    if(affix?.select === event.target)updateAffixAmount(affix);
    if(affix?.amount === event.target)validateAffixAmount(affix);
    if(event.target.hasAttribute('data-damage-persist')){
      try{
        const validFields = savedFields.filter(input => !input.required || input.validity.valid);
        const loadout = Object.fromEntries(validFields.map(input => [
          input.id,input.type === 'checkbox' ? input.checked : input.value
        ]));
        localStorage.setItem(storageKey,JSON.stringify({...legacyCostumeNames,...loadout}));
      }catch{}
    }
    if(affix)return;
    if(event.target === applyCollection){
      refreshCollection();
      return;
    }
    if($('damageRuneOptions').contains(event.target) && event.target.type === 'checkbox')renderRunes();
    if(event.target === type || event.target.hasAttribute('data-damage-persist'))renderDamage();
  });
  refreshCollection();
  renderRunes();
})();
