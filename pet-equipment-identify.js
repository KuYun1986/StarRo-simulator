(() => {
  'use strict';

  const root = document.getElementById('petEquipmentIdentifyCard');
  if(!root)return;
  const {pools,roll} = STARRO_PET_AFFIXES;
  const targetFields = [];
  const poolContainer = document.getElementById('petAffixPools');
  const limit = document.getElementById('petAffixLimit');
  const until = document.getElementById('petAffixUntil');
  const status = document.getElementById('petAffixResult');
  const lines = document.getElementById('petAffixLines');
  const formatEffect = (name,number,unit) => number === null ? name : name+' '+number+unit;

  pools.forEach(({rows,totalWeight,chance},slot) => {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const condition = slot === 0 ? '必定出現' : (slot === 2 ? '第 2 詞出現後 ' : '')+Math.round(chance*100)+'% 出現';
    summary.textContent = '第 '+(slot+1)+' 詞 · '+condition;
    details.append(summary);
    const targets = document.createElement('div');
    targets.className = 'pet-affix-targets';
    rows.forEach(([name,min,max,unit,weight], index) => {
      const label = document.createElement('label');
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.value = slot+':'+index;
      const effect = document.createElement('span');
      effect.textContent = formatEffect(name,min === null ? null : min+'～'+max,unit);
      const odds = document.createElement('span');
      odds.textContent = (weight/totalWeight*100).toFixed(2)+'%';
      odds.title = '此詞出現後抽到此效果的機率';
      label.append(check,effect,odds);
      targets.append(label);
      targetFields.push(check);
    });
    details.append(targets);
    poolContainer.append(details);
  });
  function selectedTargets(){
    return new Set(targetFields.filter(field => field.checked).map(field => field.value));
  }
  root.addEventListener('input',() => {
    until.disabled = selectedTargets().size === 0 || !limit.validity.valid;
  });

  function simulate(max){
    const targets = selectedTargets();
    let result;
    let matched;
    let attempts = 0;
    do{
      result = roll();
      matched = result.some(({index},slot) => targets.has(slot+':'+index));
      attempts++;
    }while(!matched && attempts < max);

    status.textContent = '本次洗了 '+attempts+' 次，消耗 '+attempts+' 個寵物裝備激發器。'
      +(matched ? '已出現勾選的詞條。' : max > 1 ? '已達本次設定的連洗上限。' : '');
    lines.replaceChildren(...pools.map((_,slot) => {
      const item = document.createElement('li');
      const effect = result[slot];
      item.textContent = '第 '+(slot+1)+' 詞 '+(effect ? formatEffect(effect.name,effect.value,effect.unit) : '未出現');
      return item;
    }));
  }

  document.getElementById('petAffixOnce').addEventListener('click',() => simulate(1));
  until.addEventListener('click',() => {
    if(limit.reportValidity() && selectedTargets().size)simulate(limit.valueAsNumber);
  });
})();
