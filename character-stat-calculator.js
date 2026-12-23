(function(){
'use strict';
const $=id=>document.getElementById(id);
const details=$('characterCalcDetails');
if(!details)return;
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const collectionSimulation=window.StarroCollectionSimulation;
const {statBonus}=collectionSimulation;
const fmt=v=>Number.isInteger(v)?String(v):String(Math.round(v*10000)/10000);
const charPoints=window.StarroCharacterStats;
const {basic:CHAR_BASIC,traits:CHAR_TRAIT}=charPoints;
const CHAR_COMBAT=["ATK","MATK","P.ATK","S.MATK","CRI","C.RATE","HIT","FLEE","DEF","MDEF","RES","MRES","H.PLUS","MHP","MSP","ASPD"];
const CHAR_PCT=[
  ["ATK%","ATK %"],["MATK%","MATK %"],["MHP%","MHP %"],["MSP%","MSP %"],
  ["爆擊傷害%","爆擊傷害 %"],["遠距離傷害%","遠距離傷害 %"],
  ["近距離傷害%","近距離傷害 %"],["技能終傷%","技能終傷 %"],["技能後延遲%","技能後延遲 %"]
];
let charCalcInput=charPoints.load();

function renderStatPointSummary(){
  const summary=charPoints.summarize(charCalcInput);
  for(const [label,points] of [['Basic',summary.basic],['Trait',summary.trait]]){
    $('char'+label+'Available').textContent=points.available.toLocaleString();
    $('char'+label+'Used').textContent=points.used.toLocaleString();
    const remain=$('char'+label+'Remain');
    remain.textContent=points.remaining.toLocaleString();
    remain.classList.toggle('badv',points.remaining<0);
    remain.classList.toggle('okv',points.remaining>=0);
  }
}

function setCharValue(key,value){
  charCalcInput[key]=value;
  charPoints.save({[key]:value});
}

function collectionStats(){
  const items=collectionSimulation.collectionItems(ITEMS,window.StarroConfig?.get('features.catalog.items',[]));
  return collectionSimulation.calculate(items,collectionSimulation.loadSelection());
}

function charNumber(key){
  const n=Number(charCalcInput[key]);
  return Number.isFinite(n)?n:0;
}

function charRow(key,label,map,isPct=false){
  const add=statBonus(key,map);
  let base=charNumber(key);
  let inputValue=charCalcInput[key];

  if(CHAR_BASIC.includes(key)){
    base=charPoints.fieldValue(key,inputValue);
    if(inputValue===undefined || inputValue===null || inputValue==="") inputValue=1;
  }else if(CHAR_TRAIT.includes(key)){
    base=charPoints.fieldValue(key,inputValue);
    if(inputValue===undefined || inputValue===null || inputValue==="") inputValue=0;
  }else{
    if(inputValue===undefined || inputValue===null || inputValue==="") inputValue=0;
  }

  const total=base+add;
  const addTxt=(add>0?"+":"")+fmt(add)+(isPct?"%":"");
  const totalTxt=fmt(total)+(isPct?"%":"");
  return `<div class="charcalc-row">
    <span class="cc-label">${esc(label)}</span>
    <input class="charcalc-input" aria-label="角色配點 ${esc(label)}" data-char-key="${esc(key)}" type="number" step="${CHAR_BASIC.includes(key)||CHAR_TRAIT.includes(key)?1:0.1}" value="${esc(inputValue)}">
    <span class="cc-add">${addTxt}</span>
    <span class="cc-total">${totalTxt}</span>
  </div>`;
}

function renderTraitCombat(map){
  const allocation=charPoints.summarize(charCalcInput);
  const bonuses=Object.fromEntries(CHAR_TRAIT.map(key=>[key,statBonus(key,map)]));
  const derived=allocation.valid ? charPoints.traitPanel(allocation.stats,bonuses) : null;
  $('charCalcTraitPanel').textContent=derived
    ? Object.entries(derived).map(([key,val])=>key+' +'+fmt(val)).join(' · ')
    : '請先調整角色配點。';
  const active=charCalcInput.traitPanel===true;
  const applying=charCalcInput.applySkillPlan===true;
  $('charCalcUseSkill').checked=applying;
  $('charCalcSkillStatus').textContent=allocation.valid ? (applying?'已套用配點。':'') : '請檢查配點範圍和剩餘點數。';
  const skillCalculator=$('skillMultiplierCalculator');
  skillCalculator.allocatedStats=applying && allocation.valid ? allocation.stats : null;
  skillCalculator.additionalBonuses=skillCalculator.allocatedStats
    ? Object.fromEntries(['POW','SPL','CON','STR','INT'].map(key=>[key,statBonus(key,map)]))
    : {};
  skillCalculator.dispatchEvent(new Event('starro-skill-bonuses-change'));
  $('charCalcApplyTraitPanel').checked=active;
  for(const row of $('charCalcCombat').children){
    const key=row.querySelector('[data-char-key]').dataset.charKey;
    row.querySelector('.cc-total').textContent=fmt(charNumber(key)+statBonus(key,map)+(active?(derived?.[key]||0):0));
  }
}

function renderCharacterCalculator(sim=collectionStats()){
  const map=new Map(sim.entries);
  const basic=$("charCalcBasic"),trait=$("charCalcTrait"),combat=$("charCalcCombat"),pct=$("charCalcPct");
  if(!basic||!trait||!combat||!pct) return;

  $('charCalcLevel').value=charPoints.fieldValue('level',charCalcInput.level);
  basic.innerHTML=CHAR_BASIC.map(k=>charRow(k,k,map,false)).join("");
  trait.innerHTML=CHAR_TRAIT.map(k=>charRow(k,k,map,false)).join("");
  combat.innerHTML=CHAR_COMBAT.map(k=>charRow(k,k,map,false)).join("");
  pct.innerHTML=CHAR_PCT.map(([k,label])=>charRow(k,label,map,true)).join("");

  document.querySelectorAll(".charcalc-input").forEach(inp=>{
    inp.addEventListener("input",()=>{
      const key=inp.dataset.charKey;
      setCharValue(key,inp.value);
      const base=CHAR_BASIC.includes(key)||CHAR_TRAIT.includes(key)
        ? charPoints.fieldValue(key,inp.value) : charNumber(key);
      inp.parentElement.querySelector('.cc-total').textContent=fmt(base+statBonus(key,map))+(key.endsWith('%')?'%':'');
      renderStatPointSummary();
      renderTraitCombat(map);
    });
  });

  renderStatPointSummary();
  renderTraitCombat(map);
}


  $('charCalcLevel').addEventListener('input',e=>{
    setCharValue('level',e.target.value);
    renderStatPointSummary();
    renderTraitCombat(new Map(collectionStats().entries));
  });
  $('charCalcLevel').addEventListener('change',e=>{
    const level=charPoints.fieldValue('level',e.target.value);
    e.target.value=level;
    setCharValue('level',level);
    renderStatPointSummary();
    renderTraitCombat(new Map(collectionStats().entries));
  });
  $('charCalcApplyTraitPanel').addEventListener('change',e=>{
    setCharValue('traitPanel',e.target.checked);
    renderTraitCombat(new Map(collectionStats().entries));
  });
  $('charCalcUseSkill').addEventListener('change',e=>{
    setCharValue('applySkillPlan',e.target.checked);
    renderTraitCombat(new Map(collectionStats().entries));
  });
  $('charCalcReset').addEventListener('click',()=>{
    charCalcInput={};
    charPoints.save(charCalcInput,{reset:true});
    renderCharacterCalculator();
  });
  function openLinkedCalculator(){
    if(location.hash==='#characterCalcDetails')details.open=true;
  }
  window.addEventListener('hashchange',openLinkedCalculator);
  window.addEventListener('storage',event=>{
    if(event.key===charPoints.storageKey || event.key===collectionSimulation.progressKey || event.key===null){
      charCalcInput=charPoints.load();
      renderCharacterCalculator();
    }
  });
  document.addEventListener('starro-config-applied',()=>renderCharacterCalculator());
  renderCharacterCalculator();
  openLinkedCalculator();
})();
