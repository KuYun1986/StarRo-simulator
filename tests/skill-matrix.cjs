'use strict';
const assert = require('node:assert/strict');
const {JOB_SKILLS,formulas,defaults,ninjaDefaults} = require('../skill-multipliers.js');
const ref = require('../skill-cooldown-reference.js');

// Run on a clean tab. Read every result after the same DOM events used by the controls.
module.exports = async function checkSkills(page, damage){
  const rows = await page.evaluate(damage=>{
    const el=id=>document.getElementById(id);
    function set(id,value,event='input'){
      const field=el(id);
      field.value=value;
      field.dispatchEvent(new Event(event,{bubbles:true}));
    }
    if(damage){
      set('damageAtk','2000');
      set('damageMatk','2000');
      set('damageCastDex','250');
      set('damageCastInt','100');
    }
    const list=[];
    for(const job of Array.from(el('skillMultiplierJob').options,o=>o.value).filter(Boolean)){
      set('skillMultiplierJob',job,'change');
      if(el('skillMultiplierName').value)throw new Error(job+' unexpectedly selected a skill');
      for(const name of Array.from(el('skillMultiplierName').options,o=>o.value).filter(Boolean)){
        set('skillMultiplierName',name,'change');
        const original=el('skillMultiplierOriginal');
        const row={job,name,original:original.value,bonus:el('skillMultiplierBonus').value,
          disabled:original.disabled,overview:el('skillOverview').textContent};
        if(damage){
          row.cooldown=el('damageBaseCooldown').value;
          row.type=el('damageType').selectedOptions[0].textContent;
          row.range=el('damageAttackRange').selectedOptions[0].textContent;
          row.after=el('damageAfter').textContent;
          row.dps=el('damageDps').textContent;
        }else{
          row.percent=el('skillMultiplierPercent').textContent;
          const energy=el('skillMultiplierEnergy').options[1];
          if(energy && original.value){
            set('skillMultiplierEnergy',energy.value,'change');
            row.boosted=el('skillMultiplierPercent').textContent;
            set('skillMultiplierEnergy','','change');
          }
        }
        if(!row.original && !row.disabled){
          if(damage && !STARRO_SKILL_COOLDOWNS.attackProfile(name).mode)set('damageType','physical');
          set('skillMultiplierOriginal','1000');
          row.manual=el(damage?'damageAfter':'skillMultiplierPercent').textContent;
          if(damage)set('damageType','');
        }
        list.push(row);
      }
    }
    return list;
  },damage);
  const expected=Object.entries(JOB_SKILLS).flatMap(([job,skills])=>skills.map(([name])=>[job,name]));
  assert.deepEqual(rows.map(r=>[r.job,r.name]),expected);
  const format=new Intl.NumberFormat('zh-TW',{minimumFractionDigits:2,maximumFractionDigits:2});
  for(const row of rows){
    const {name,job,original}=row;
    const f=formulas.get(name);
    const automatic=Boolean(f && !f.baseOnly);
    const bonus=JOB_SKILLS[job].find(([n])=>n===name)[1]??0;
    assert.equal(row.bonus,String(bonus),name);
    assert.equal(row.disabled,name==='消除噩夢',name);
    assert.equal(original!=='',automatic,name);
    assert.ok(row.overview,name);
    if(!automatic && !row.disabled){
      if(damage)assert.ok(Number(row.manual.replaceAll(',',''))>0,name);
      else assert.equal(row.manual,'1,000.00%',name);
    }
    if(damage){
      const {range,mode}=ref.attackProfile(name);
      const cd=ref.lookup(name,f?.fields.includes('SLV') && job.includes('忍者')?5:undefined);
      assert.equal(row.cooldown,String(cd?.seconds??''),name);
      if(mode)assert.ok(row.type.includes(mode==='magic'?'魔法':'物理'),name);
      if(range)assert.ok(row.range.includes(range),name);
      for(const key of ['after','dps']){
        if(automatic)assert.ok(Number(row[key].replaceAll(',','').replace(/K$/,''))>0,JSON.stringify(row));
        else assert.equal(row[key],'—',name);
      }
    }else if(automatic){
      const raw=f.evaluate(job.includes('忍者')?ninjaDefaults:defaults);
      assert.equal(Number(original),Number(raw.toFixed(8)),name);
      assert.equal(row.percent,format.format(Number(original))+'%',name);
      if(row.boosted)assert.equal(row.boosted,format.format(Number(original)*(1+bonus/100))+'%',name);
    }else assert.equal(row.percent,'—',name);
  }
  const search=page.locator('#skillSearch');
  const skill=page.locator('#skillMultiplierName');
  const raw=page.locator('#skillMultiplierOriginal');
  await search.fill('星塵炸裂');
  await page.locator('#skillMatches button').click();
  assert.equal(await skill.inputValue(),'粉塵爆炸');
  assert.equal(await page.locator('#skillMultiplierJob').inputValue(),'生命締造者');
  await search.fill('2477');
  await search.press('Enter');
  assert.equal(await skill.inputValue(),'手推車加農砲');
  if(damage){
    await page.locator('#damageAttackRange').evaluate(el=>{
      el.value='近距離';
      el.dispatchEvent(new Event('input',{bubbles:true}));
    });
    await skill.selectOption('混亂的荊棘');
    assert.equal(await page.locator('#damageAttackRange').inputValue(),'近距離');
    assert.match(await page.locator('#skillOverview').textContent(),/遠距離物理/);
  }else{
    const original=await raw.inputValue();
    await raw.fill('4567');
    await page.locator('#skillRestore').click();
    assert.equal(await raw.inputValue(),original);
    await search.fill('飛刀扭曲');
    await search.press('Enter');
    const rank=page.locator('#skillMultiplierParams [name="SLV"]');
    await rank.fill('9');
    await skill.selectOption('飛刀-旋轉');
    assert.equal(await rank.inputValue(),'5');
    assert.equal(await rank.getAttribute('max'),'5');
    await rank.fill('6');
    assert.equal(await raw.inputValue(),'');
    await rank.fill('3');
    await skill.selectOption('飛刀-扭曲');
    assert.equal(await rank.inputValue(),'9');
    await skill.selectOption('飛刀-旋轉');
    assert.equal(await rank.inputValue(),'3');
  }
  return rows;
};
