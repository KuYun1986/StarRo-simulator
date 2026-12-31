'use strict';
const assert=require('node:assert/strict');
const {allowLocalRequests}=require('./local-browser-requests.cjs');

module.exports=async function checkWholeSet(browser,base,viewport){
  const p=await browser.newPage({viewport});
  await allowLocalRequests(p.context(),base);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  try{
    await p.goto(base+'/damage.html');
    const snapshot=()=>p.evaluate(()=>window.StarroDamageCloudProfile.snapshot());
    const saved=()=>p.evaluate(()=>localStorage.getItem('starro_damage_loadout'));
    const rows=()=>p.locator('#wholeRows tr').evaluateAll(list=>list.map(row=>Array.from(row.cells,c=>c.textContent)));
    const toggle=id=>p.locator('#'+id).evaluate(el=>el.click());
    const set=(id,value)=>p.locator('#'+id).evaluate((el,v)=>{
      el.value=v;
      el.dispatchEvent(new Event('input',{bubbles:true}));
    },value);
    await p.selectOption('#skillMultiplierJob','夜行使');
    await p.selectOption('#skillMultiplierName','圓桌舞蹈');
    for(const [prefix,round,watch,change] of [
      ['', [498228,522597],[11560000,12126000],'+4.89%'],
      ['auction-', [781383,822328],[18914000,19905000],'+5.24%']
    ]){
      const equip=async name=>{
        await p.selectOption('#nightShadowChoice',prefix+name);
        await p.click('#nightFull');
        if(prefix){
          await set('guildSource','duck');
          if(!await p.isChecked('#useGuild'))await toggle('useGuild');
          await toggle('festivalStone');
        }
      };
      await equip('mammoth');
      const a=await snapshot();
      await p.click('#wholeCopy');
      const original=await saved();
      await p.click('#wholeRun');
      assert.ok((await rows()).every(row=>row[3]==='0%'));
      await equip('almighty');
      const b=await snapshot();
      await p.click('#wholeRun');
      const table=await rows();
      assert.equal(table.length,16);
      for(const [i,skill,expected] of [[0,'圓桌舞蹈',round],[2,'夜裡的警惕',watch]]){
        assert.equal(table[i][0],skill);
        assert.equal(table[i+1][0],'DPS');
        for(const j of [0,1]){
          const value=Number(table[i][j+1].replaceAll(',',''));
          assert.ok(Math.abs(value-expected[j])<(i===0?1:500));
          assert.equal(table[i+j][3],change);
        }
      }
      assert.deepEqual(await snapshot(),b);
      assert.equal(await saved(),original);
      await p.click('#wholeSwitch');
      assert.deepEqual(await snapshot(),a);
      await p.click('#wholeRun');
      assert.deepEqual(await rows(),table);
      await p.click('#wholeSwitch');
      assert.deepEqual(await snapshot(),b);
      await p.click('#wholeSwitch');
    }
    await toggle('damageTruthActive');
    const rank=async()=>parseFloat(await p.textContent('#damageTotalValues [data-bonus-key="rank"]'));
    const physical=await rank();
    await toggle('damageTruthActive');
    assert.equal(await rank(),physical);
    await set('damageType','magic');
    const magic=await rank();
    await toggle('damageTruthActive');
    assert.equal(await rank(),magic+100);
    await toggle('damageHeroicActive');
    assert.equal(await rank(),magic+100);
    await set('damageTrainingRank','normal');
    const normal=await rank();
    await toggle('damageTruthActive');
    assert.equal(await rank(),normal);
    await set('skillMultiplierOriginal','4567');
    await set('damageCastCycle','0.75');
    const manual=await snapshot();
    await p.click('#wholeRun');
    assert.deepEqual(await snapshot(),manual);
    assert.equal(await p.inputValue('#damageCastCycle'),'0.75');
    assert.deepEqual(errors,[]);
  }finally{await p.close();}
};
