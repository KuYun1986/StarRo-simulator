(function(){
  'use strict';

  const factor = value => 1 + value / 100;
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
    return Number.isFinite(before) && before >= 0 ? {before, after:before * (1 - reduction / 100)} : null;
  }

  if(typeof module !== 'undefined' && module.exports){
    module.exports = {damageEstimate};
    return;
  }

  const page = document.querySelector('.damage-page');
  if(!page)return;
  const $ = id => document.getElementById(id);
  const frontSlots = ['頭上','頭中','頭下','鎧甲','武器','盾牌','披肩','鞋子','飾品左','飾品右'];
  const backSlots = ['服飾頭上','服飾頭中','服飾頭下','服飾披肩','影子鎧甲','影子武器','影子盾牌','影子鞋子','影子耳環','影子墜子'];
  const gearFields = [
    ['atk','ATK','physical'], ['matk','MATK','magic'],
    ['atkPercent','ATK（%）','physical'], ['matkPercent','MATK（%）','magic'],
    ['patk','P.ATK','physical'], ['smatk','S.MATK','magic'], ['final','其他終傷（%）']
  ];
  const combatFields = [
    ['element','對屬性（%）'], ['rank','對階級（%）'], ['race','對種族（%）'], ['size','對體型（%）'],
    ['elementAttack','屬性攻擊（%）','physical'], ['range','近／遠距傷害（%）','physical'],
    ['elementMagic','屬性魔法傷害（%）','magic'], ['crit','爆傷（%）'], ['crate','C.RATE']
  ];
  const panelFields = [...gearFields.slice(2), ...combatFields];
  const portraits = {
    '盧恩龍爵':['knight','騎士'], '帝國聖衛軍':['knight','聖衛軍'],
    '禁咒魔導士':['mage','法師'], '元素支配者':['mage','元素法師'],
    '機甲神匠':['smith','機匠'], '生命締造者':['smith','鍊金術士'],
    '十字影武':['rogue','刺客'], '深淵追跡者':['rogue','追跡者'],
    '樞機主教':['priest','主教'], '聖裁者':['martial','武僧'],
    '風鷹狩獵者':['archer','獵人'], '夜行使':['archer','槍手'],
    '天籟頌者':['bard','詩人'], '樂之舞靈':['bard','舞者'],
    '月影忍者/疾風忍者':['ninja','忍者'], '終極初學者':['novice','初學者'],
    '魂靈師':['summoner','召喚師'], '契靈士':['sage','契靈士'], '天帝':['sage','天帝']
  };
  const damageModes = {
    '盧恩龍爵':'physical', '禁咒魔導士':'magic', '元素支配者':'magic',
    '機甲神匠':'physical', '風鷹狩獵者':'physical', '夜行使':'physical', '契靈士':'magic'
  };
  const type = $('damageType');
  const reductionSelect = $('damageReduction');
  const customReduction = $('damageCustomReduction');
  const displayNumber = new Intl.NumberFormat('zh-TW', {maximumFractionDigits:2});
  const displayCoefficient = new Intl.NumberFormat('zh-TW', {minimumFractionDigits:2, maximumFractionDigits:4});
  const storageKey = 'starro_damage_loadout';
  let selectedSkill = {};

  function addField(parent, prefix, key, text, mode, isEquipmentName = false){
    const label = document.createElement('label');
    label.textContent = text;
    if(mode)label.dataset.damageMode = mode;
    const input = document.createElement('input');
    input.id = prefix + key;
    input.dataset.damagePersist = '';
    if(isEquipmentName){
      input.type = 'text';
      input.maxLength = 100;
      input.setAttribute('aria-label', (prefix === 'frontSlot' ? '正面裝 ' : '反面裝 ') + text);
    }else{
      input.type = 'number';
      input.step = 'any';
      input.inputMode = 'decimal';
      input.value = '0';
      if(prefix !== 'panel-'){
        input.setAttribute('aria-label', (prefix === 'front-' ? '正面裝加成 ' : '反面裝加成 ') + text);
      }
    }
    label.append(input);
    parent.append(label);
  }

  frontSlots.forEach((text,index) => addField($('damageFrontSlots'),'frontSlot',index,text,null,true));
  backSlots.forEach((text,index) => addField($('damageBackSlots'),'backSlot',index,text,null,true));
  for(const [key, text, mode] of gearFields){
    addField($('damageFrontValues'),'front-',key,text,mode);
    addField($('damageBackValues'),'back-',key,text,mode);
  }
  for(const [key, text, mode] of panelFields)addField($('damagePanelValues'),'panel-',key,text,mode);
  const savedFields = [...page.querySelectorAll('[data-damage-persist]')];

  try{
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    for(const input of savedFields){
      if(typeof saved?.[input.id] === 'string')input.value = saved[input.id];
    }
  }catch{}

  function value(input, empty = 0){
    return input.value === '' ? empty : input.validity.valid ? input.valueAsNumber : NaN;
  }

  function renderDamage(){
    const mode = type.value;
    for(const field of page.querySelectorAll('[data-damage-mode]'))field.hidden = field.dataset.damageMode !== mode;
    const custom = reductionSelect.value === 'custom';
    $('damageCustomReductionLabel').hidden = !custom;
    const reduction = custom ? value(customReduction,NaN) : Number(reductionSelect.value);
    $('damageCoefficient').textContent = Number.isFinite(reduction)
      ? '×'+displayCoefficient.format(1-reduction/100) : '—';

    const baseAttack = value($(mode === 'magic' ? 'damageMatk' : 'damageAtk'),NaN);
    const values = Object.fromEntries(panelFields.filter(([, , fieldMode]) => !fieldMode || fieldMode === mode)
      .map(([key]) => [key, value($('panel-'+key))]));
    for(const [key, , fieldMode] of gearFields){
      if(!fieldMode || fieldMode === mode)values[key] = (values[key] ?? 0) + value($('front-'+key)) + value($('back-'+key));
    }
    const attack = baseAttack + (mode === 'magic' ? values.matk : values.atk);
    const result = damageEstimate({mode,skillPercent:selectedSkill.percent,reduction,attack,values});
    $('damageBefore').textContent = result ? displayNumber.format(result.before) : '—';
    $('damageAfter').textContent = result ? displayNumber.format(result.after) : '—';
    $('damageMessage').textContent = result ? ''
      : !mode ? '請選擇傷害類型。'
      : !Number.isFinite(selectedSkill.percent) ? '請在「技能倍率與角色素質」填入有效倍率。'
      : !Number.isFinite(reduction) ? '自訂減傷請填 0% 至 100%。'
      : !Number.isFinite(baseAttack) ? '填入面板數值以計算傷害。'
      : '請核對裝備加成與傷害面板。';
  }

  $('skillMultiplierCalculator').addEventListener('starro-skill-change', event => {
    const next = event.detail;
    if(next.job !== selectedSkill.job || next.skill !== selectedSkill.skill){
      type.value = damageModes[next.job] || '';
      const [portrait, archetype] = portraits[next.job] || ['novice','自訂角色'];
      $('damagePortrait').dataset.portrait = portrait;
      $('damagePortrait').setAttribute('aria-label',archetype);
      $('damageClass').textContent = archetype;
      $('damageJob').textContent = next.job;
    }
    selectedSkill = next;
    renderDamage();
  });

  page.addEventListener('input', event => {
    if(event.target.hasAttribute('data-damage-persist')){
      try{
        localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(savedFields.map(input => [input.id,input.value]))));
      }catch{}
    }
    if(event.target === type || event.target.hasAttribute('data-damage-persist'))renderDamage();
  });
})();
