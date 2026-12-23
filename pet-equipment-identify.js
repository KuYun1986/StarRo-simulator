(() => {
  'use strict';

  const root = document.getElementById('petEquipmentIdentifyCard');
  if(!root)return;
  const {pools,roll,immunityTargets,anyImmunityProbability} = STARRO_PET_AFFIXES;
  const targetFields = [];
  const poolContainer = document.getElementById('petAffixPools');
  const once = document.getElementById('petAffixOnce');
  const until = document.getElementById('petAffixUntil');
  const untilImmunity = document.getElementById('petAffixUntilImmunity');
  const stop = document.getElementById('petAffixStop');
  let running = null;
  const status = document.getElementById('petAffixResult');
  const lines = document.getElementById('petAffixLines');
  const formatEffect = (name,number,unit) => number === null ? name : name+' '+number+unit;
  const formatAttempts = new Intl.NumberFormat('zh-TW',{minimumFractionDigits:2,maximumFractionDigits:2});

  const immunityTable = document.getElementById('petAffixImmunityExpectations');
  for(const {name,probability} of [...immunityTargets,{name:'任一免疫詞',probability:anyImmunityProbability}]){
    const row = immunityTable.insertRow();
    const label = document.createElement('th');
    label.scope = 'row';
    label.textContent = name;
    row.append(label);
    row.insertCell().textContent = (probability*100).toFixed(5)+'%';
    row.insertCell().textContent = formatAttempts.format(1/probability);
  }
  const immunitySelections = new Set(immunityTargets.map(({index}) => '2:'+index));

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
  function updateButtons(){
    once.disabled = untilImmunity.disabled = Boolean(running);
    until.disabled = Boolean(running) || selectedTargets().size === 0;
    stop.hidden = !running;
  }

  function matches(result,targets){
    return result.some(({index},slot) => targets.has(slot+':'+index));
  }

  function renderResult(result,attempts,message){
    status.textContent = '本次洗了 '+attempts.toLocaleString('zh-TW')+' 次，消耗 '+
      attempts.toLocaleString('zh-TW')+' 個寵物裝備激發器。'+message;
    lines.replaceChildren(...pools.map((_,slot) => {
      const item = document.createElement('li');
      const effect = result[slot];
      item.textContent = '第 '+(slot+1)+' 詞 '+(effect ? formatEffect(effect.name,effect.value,effect.unit) : '未出現');
      return item;
    }));
  }

  function finish(run,message){
    running = null;
    renderResult(run.result,run.attempts,message);
    updateButtons();
  }

  function startRolling(targets,hitMessage){
    if(running || !targets.size)return;
    const run = {result:[],attempts:0};
    running = run;
    updateButtons();

    function batch(){
      if(running !== run)return;
      // Yield to the browser between batches so the player can stop at any time.
      for(let index=0;index<256;index++){
        run.result = roll();
        run.attempts++;
        if(matches(run.result,targets)){
          finish(run,hitMessage);
          return;
        }
      }
      status.textContent = '已連洗 '+run.attempts.toLocaleString('zh-TW')+' 次。';
      setTimeout(batch,0);
    }
    batch();
  }

  root.addEventListener('input',updateButtons);
  once.addEventListener('click',() => {
    const result = roll();
    renderResult(result,1,matches(result,selectedTargets())?'已出現勾選的詞條。':'');
  });
  until.addEventListener('click',() => startRolling(selectedTargets(),'已出現勾選的詞條。'));
  untilImmunity.addEventListener('click',() => startRolling(immunitySelections,'已出現免疫詞。'));
  stop.addEventListener('click',() => {
    if(running)finish(running,'已停止連洗。');
  });
})();
