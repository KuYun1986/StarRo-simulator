'use strict';
const { allowLocalRequests } = require('./local-browser-requests.cjs');
const { chromium, devices } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ROOT=path.resolve(__dirname,'..');
const screenshots=path.join(ROOT,'acceptance-artifacts');
fs.mkdirSync(screenshots,{recursive:true});
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(ROOT,'.'+pathname.replace(/\/$/,'/index.html'));
    if(!file.startsWith(ROOT+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end('Not found');}
    res.writeHead(200,{'content-type':MIME[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
    fs.createReadStream(file).pipe(res);
  }catch(error){res.writeHead(500);res.end(String(error))}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true});
  const failures=[],details=[];
  const pages=['skills.html','damage.html','index.html','game.html','enchant.html','identify.html','collection.html','equipment.html','CASH.html','shadow.html','catalog.html','encyclopedia.html','equipment-atlas.html','guyun.html','monsters.html','research.html'];
  const expectedNav=[
    ['index.html','🏠 主頁'],['game.html','🎮 遊戲區'],
    ['enchant.html','✨ 附魔區'],['identify.html','🔍 洗詞鑑定區'],
    ['collection.html','📚 收藏專區'],['encyclopedia.html','📖 圖鑑區'],
    ['equipment.html','💰 治裝區'],['guyun.html','🔨 古雲代敲'],['CASH.html','💳 現金區'],
    ['shadow.html','💎 影子區'],['damage.html','⚔️ 測傷區'],['skills.html','⚔️ 技能區'],['research.html','🔬 科技區'],
    ['admin.html','🔐 管理後台']
  ];
  async function verifyUnifiedNav(page,url){
    const parents={'catalog.html':'collection.html','equipment-atlas.html':'encyclopedia.html','monsters.html':'encyclopedia.html'};
    const canonical=parents[url]||url;
    const links=page.locator('.starro-global-nav a, .starro-account-actions a[href="admin.html"]');
    await links.first().waitFor({timeout:10000});
    const actual=await links.evaluateAll(elements=>elements.map(link=>({
      href:link.getAttribute('href'),
      label:link.textContent.trim(),
      current:link.getAttribute('aria-current')
    })));
    assert.equal(actual.length,expectedNav.length,url+' unified navigation entrance count is wrong');
    assert.deepEqual(actual.map(link=>[link.href,link.label]).sort(),expectedNav.slice().sort(),url+' navigation labels or order differ');
    assert.deepEqual(actual.filter(link=>link.current==='page').map(link=>link.href),[canonical],url+' current-page marker is wrong');
    const destinations=actual.map(link=>link.href);
    const collectionIndex=destinations.indexOf('collection.html');
    const craftIndex=destinations.indexOf('equipment.html');
    const skillIndex=destinations.indexOf('skills.html');
    assert.equal(destinations[collectionIndex+1],'encyclopedia.html',url+' should put the atlas next to collections');
    assert.equal(destinations[craftIndex+1],'guyun.html',url+' should put services next to crafting');
    assert.equal(destinations[skillIndex-1],'damage.html',url+' should put damage next to skills');
    assert.equal(destinations[skillIndex+1],'research.html',url+' should put research next to skills');
    const notVisible=await links.evaluateAll(elements=>elements.filter(link=>{
      const rect=link.getBoundingClientRect();
      const style=getComputedStyle(link);
      return !rect.width || !rect.height || style.display==='none'||style.visibility==='hidden';
    }).length);
    assert.equal(notVisible,0,url+' has hidden navigation entrances');
  }
  async function verifyGachaCover(page,selector,id){
    const cover=page.locator(selector);
    await cover.scrollIntoViewIfNeeded();
    const src='https://ro-collectitem-yuno.netlify.app/gacha-art/'+id+'.webp';
    assert.equal(await cover.getAttribute('src'),src);
    await page.waitForFunction(({selector,src})=>{
      const image=document.querySelector(selector);
      return image?.getAttribute('src')===src&&image.complete&&image.naturalWidth===2&&image.naturalHeight===3;
    },{selector,src},{timeout:5000});
  }
  async function loadPrevious(page){
    await Promise.all([
      page.waitForEvent('domcontentloaded'),
      page.locator('#damageLoadPrevious').click()
    ]);
    assert.ok(await page.locator('#damageResume').isHidden());
  }
  async function reloadAndRestore(page){
    const saved=await page.evaluate(()=>localStorage.getItem('starro_damage_loadout'));
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('#skillMultiplierJob').inputValue(),'');
    assert.equal(await page.locator('#skillMultiplierName').inputValue(),'');
    assert.equal(await page.locator('#frontSlot4').inputValue(),'');
    assert.equal(await page.locator('#damageDropTotal').textContent(),'+0%');
    assert.ok(await page.evaluate(previous=>localStorage.getItem('starro_damage_loadout')===previous,saved));
    await loadPrevious(page);
    assert.ok(await page.locator('#damageSlotEditor').isHidden());
    await page.locator('#damageBulkEdit').click();
  }
  async function check(url,mode){
    const ctx=await browser.newContext(mode==='mobile'?{...devices['iPhone 13'],locale:'zh-TW'}:{viewport:{width:1440,height:900},deviceScaleFactor:1,locale:'zh-TW'});
    await allowLocalRequests(ctx,base);
    if(url==='damage.html'||url==='equipment-atlas.html'){
      const frame=Buffer.from('UklGRh4AAABXRUJQVlA4TBEAAAAvAYAAAAdQkUa1r/+BiOh/AAA=','base64');
      await ctx.route('https://assets.latam-tools.com.br/image?*',route=>{
        const id=new URL(route.request().url()).searchParams.get('job');
        return id==='4303'?route.fulfill({status:404,body:''}):route.fulfill({contentType:'image/webp',body:frame});
      });
    }
    if(url==='catalog.html'||url==='collection.html'){
      const webp=Buffer.from('UklGRh4AAABXRUJQVlA4TBEAAAAvAYAAAAdQkUa1r/+BiOh/AAA=','base64');
      await ctx.route('https://ro-collectitem-yuno.netlify.app/gacha-art/*.webp',
        route=>route.fulfill({contentType:'image/webp',body:webp}));
    }
    if(url==='monsters.html'){
      const portrait=Buffer.from('UklGRh4AAABXRUJQVlA4TBEAAAAvAYAAAAdQkUa1r/+BiOh/AAA=','base64');
      await ctx.route('https://static.divine-pride.net/images/mobs/png/*.png',route=>{
        const id=new URL(route.request().url()).pathname.split('/').pop();
        return id==='1002.png'
          ? route.fulfill({contentType:'image/webp',body:portrait})
          : route.fulfill({status:404,body:''});
      });
    }
    const p=await ctx.newPage();
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    try{
      const resp=await p.goto(base+'/'+url,{waitUntil:'domcontentloaded',timeout:35000});
      assert.equal(resp.status(),200);
      await p.waitForTimeout(350);
      if(url==='skills.html' || url==='damage.html'){
        await require('./skill-matrix.cjs')(p,url==='damage.html');
        await p.evaluate(()=>localStorage.removeItem('starro_damage_loadout'));
        await p.reload({waitUntil:'domcontentloaded'});
      }
      await verifyUnifiedNav(p,url);
      assert.equal(await p.locator('link[href*="starro-polish.css"]').count(),1);
      const isCatalog=['collection.html','catalog.html','encyclopedia.html','equipment-atlas.html'].includes(url);
      if(!isCatalog){
        assert.equal(await p.locator('link[href*="starro-gallery-unified.css"]').count(),1,'shared gallery palette not linked');
      }
      const scheme=await p.evaluate(()=>getComputedStyle(document.documentElement).colorScheme);
      assert.ok(scheme.includes('light'),'page did not adopt gallery light appearance');
      const theme=await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--cat-gold').trim());
      assert.ok(/^#[0-9a-f]{6}$/i.test(theme),'catalog theme token missing');
      if(!isCatalog)assert.equal(await p.locator('script[src*="starro-polish.js"]').count(),1);
      assert.ok(await p.locator('h1').count()>=1,url+' is missing h1');
      const extent=await p.evaluate(()=>({scroll:document.documentElement.scrollWidth,window:innerWidth}));
      const nav=await p.locator('.ux-section-index').count();
      if(url==='index.html'){
        assert.ok(await p.locator('#biosTalismanSimulator').count());
        assert.ok(await p.locator('#talismanCostSimulator').count());
        assert.ok(await p.locator('#bioMaterialRows tr').count()>0);
      }
      if(url==='enchant.html'){
        await p.locator('#jroMvpRows tr').first().waitFor({timeout:10000});
        assert.ok(await p.locator('#jroMvpEnchant option').count()===9,'JRO enchant options missing');
        assert.ok(await p.locator('#jroMvpRows tr').count()>40,'JRO MVP rows missing');
        await p.locator('#jroMvpSearch').fill('英雄的凱歌');
        assert.ok((await p.locator('#jroMvpMeta').textContent()).includes('顯示 '),'JRO filtered count missing');
        await p.locator('#jroMvpClear').evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest'}));
        await p.locator('#jroMvpClear').click();
        assert.ok(await p.locator('#jroMvpSearch').inputValue()==='','JRO clear failed');
      }
      if(url==='CASH.html'){
        const section=p.locator('#cumulativeRewardsDetails');
        const cards=p.locator('[data-starro-feature="cash"] > section.card');
        assert.ok(await cards.nth(0).locator('#starroCashFormula').isVisible());
        assert.ok(await cards.nth(0).locator('#amount').isVisible());
        assert.ok(await cards.nth(1).locator('#cumulativeRewardsDetails').isVisible());
        await cards.nth(0).locator('.quick button[data-v="5000"]').click();
        assert.match(await cards.nth(0).locator('#outP').textContent(),/35,000/);
        await section.locator(':scope > summary').click();
        await section.locator('#cumulativeAmount').fill('1000');
        await section.locator('#plannedRechargeAmount').fill('2000');
        const statuses=section.locator('.cum-tier-status');
        assert.deepEqual(await statuses.allTextContents().then(values=>values.slice(0,4)),
          ['✓ 已儲值','預計達成','未儲值 · 下一階','未儲值']);
        const reachedColor=await statuses.nth(0).evaluate(el=>getComputedStyle(el).backgroundColor);
        const pendingColor=await statuses.nth(2).evaluate(el=>getComputedStyle(el).backgroundColor);
        assert.equal(reachedColor,'rgb(24, 92, 64)');
        assert.equal(pendingColor,'rgb(255, 255, 255)');
        const next=section.locator('.cum-tier.next');
        await next.locator('summary').click();
        assert.ok(await next.locator('.cum-body').isVisible());

        const daily=p.locator('#dailyCumulativeDetails');
        await daily.locator(':scope > summary').click();
        assert.equal(await daily.locator('#dailyCumBody tr').first().locator('input').nth(1).inputValue(),'副本入場券');
        assert.equal(await daily.locator('#dailyCumSource').textContent(),'目前使用後台清單。');

        await p.locator('#priceTableDetails > summary').click();
        const filter=p.locator('#cashPriceFilter');
        await filter.fill('＃67308');
        const randomBookPrice=p.locator('#priceTableBody tr:visible');
        assert.equal(await randomBookPrice.count(),1);
        assert.match(await randomBookPrice.textContent(),/UR服飾魔法書盒\(隨機\)#67308.*服飾書均價/);
        if(mode==='mobile'){
          assert.ok(await p.locator('#cashPriceTableWrap').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
          await p.locator('#cashPriceEditColumns').check();
        }
        await filter.fill('測試不存在');
        assert.ok(await p.locator('#cashPriceEmpty').isVisible());
        await filter.fill('');

        await p.locator('#urCostumeRandomDetails > summary').click();
        const book=p.getByRole('spinbutton',{name:'冷卻 紅利價值',exact:true});
        const bookChoiceTier=section.locator('.cum-tier[data-amount="40000"]');
        await bookChoiceTier.locator('summary').click();
        const bookChoice=bookChoiceTier.locator('.cum-choice-row').filter({hasText:'UR服飾魔法書盒(隨機)'});
        await bookChoice.click();
        const parseNt=value=>Number(value.match(/NT\$([\d,.]+)/)[1].replaceAll(',',''));
        const bookAverage=p.locator('#urCostumeRandomAverage');
        const before=parseNt(await bookAverage.textContent());
        const beforeReward=parseNt(await bookChoice.textContent());
        const beforeTotal=parseNt(await bookChoiceTier.locator('summary .cum-tier-value').textContent());
        const newBookPrice=(Number(await book.inputValue())+108.8).toFixed(2);
        await book.fill(newBookPrice);
        assert.equal(parseNt(await bookAverage.textContent()),before+1);
        assert.equal(parseNt(await bookChoice.textContent()),beforeReward+2);
        assert.equal(parseNt(await bookChoiceTier.locator('summary .cum-tier-value').textContent()),beforeTotal+2);
        await p.locator('#urCostumeRandomSave').click();
        assert.match(await p.locator('#urCostumeSaveStatus').textContent(),/本機保存/);
        await p.getByRole('row',{name:/\(JRO\)王卡自選冊#60800/}).locator('.direct-nt').fill('600');
        await section.locator('#cumulativeAmount').fill('100000');
        await section.locator('#plannedRechargeAmount').fill('25000');
        const tier=section.locator('.cum-tier[data-amount="125000"]');
        await tier.locator('summary').click();
        const fixedBonus=tier.locator('tr').filter({hasText:'紅利點數'});
        const bonusChoice=tier.locator('.cum-choice-row').filter({hasText:'紅利點數'});
        assert.match(await fixedBonus.textContent(),/25,000紅 ÷ 1\.7[\s\S]*NT\$14,705\.88/);
        assert.match(await bonusChoice.textContent(),/最高價[\s\S]*3,000[\s\S]*NT\$1,764\.71/);
        assert.ok(await bonusChoice.locator('input').isChecked());
        assert.match(await tier.locator('.cum-reward-table tbody tr').first().textContent(),/紅利點數/);
        assert.match(await tier.locator('.cum-choice-row').first().textContent(),/紅利點數/);
        const total=tier.locator('summary .cum-tier-value');
        const withBonus=await total.textContent();
        await tier.locator('.cum-choice-row').filter({hasText:'UR寶石箱子(2)'}).click();
        assert.ok(await tier.locator('.cum-choice').isVisible());
        assert.notEqual(await total.textContent(),withBonus);
        await bonusChoice.click();
        assert.equal(await total.textContent(),withBonus);

        await p.locator('#bonusRatio').fill('2');
        assert.match(await fixedBonus.textContent(),/NT\$12,500\.00/);
        assert.match(await bonusChoice.textContent(),/NT\$1,500\.00/);
        assert.notEqual(await total.textContent(),withBonus);
        const bonusPrice=p.locator('#priceTableBody tr').filter({hasText:'紅利點數(紅)#60101'});
        assert.equal(await bonusPrice.locator('.calc-nt').textContent(),'0.50');
        const prices=(await p.locator('#priceTableBody .calc-nt').allTextContents()).filter(value=>value!=='—')
          .map(value=>Number(value.replaceAll(',','')));
        assert.deepEqual(prices,[...prices].sort((a,b)=>b-a));
        await section.locator('[data-cash-order]').selectOption('manual');
        assert.equal(await p.locator('#priceTableDetails [data-cash-order]').inputValue(),'manual');
        assert.match(await p.locator('#priceTableBody tr').first().textContent(),/^商城點數\(P\)/);
        assert.match(await tier.locator('.cum-choice-row').first().textContent(),/UR寶石箱子\(2\)/);
        assert.ok(await bonusChoice.locator('input').isChecked());
        await p.reload();
        await p.locator('#priceTableDetails > summary').click();
        if(mode==='mobile')await p.locator('#cashPriceEditColumns').check();
        await p.locator('#urCostumeRandomDetails > summary').click();
        assert.equal(await book.inputValue(),newBookPrice);
        assert.equal(await p.locator('#bonusRatio').inputValue(),'2');
        assert.equal(await p.locator('#priceTableDetails [data-cash-order]').inputValue(),'manual');

        await p.evaluate(()=>{
          const config=window.StarroConfig.all();
          config.features.cash.priceTable=[{name:'測試品二#1002',shop:'',bonus:'',nt:'25'},
            {name:'測試品一#1001',shop:'',bonus:'',nt:'50'},{name:'無價道具#1003',shop:'',bonus:'',nt:''}];
          config.features.cash.urBox2=[{name:'測試寶石甲',price:50},{name:'測試寶石乙',price:110},{name:'測試寶石丙',price:40}];
          window.StarroConfig.replace(config);
        });
        const priceRows=p.locator('#priceTableBody tr');
        assert.match(await priceRows.first().textContent(),/^測試品二/);
        await priceRows.first().locator('.direct-nt').fill('100');
        await p.locator('#priceTableDetails [data-cash-order]').selectOption('price');
        assert.match(await priceRows.first().textContent(),/^測試品二/);
        assert.equal(await priceRows.last().locator('.calc-nt').textContent(),'—');
        p.once('dialog',dialog=>dialog.accept());
        await p.locator('#resetPriceTable').click();
        assert.match(await priceRows.first().textContent(),/^測試品一.*50\.00/);
        assert.match(await priceRows.nth(1).textContent(),/^測試品二.*25\.00/);

        const ur=p.locator('#urGemBox2Details');
        await ur.locator(':scope > summary').click();
        const gemNames=ur.locator('#urBoxBody td:first-child');
        assert.deepEqual(await gemNames.allTextContents(),['測試寶石乙','測試寶石甲','測試寶石丙']);
        const average=ur.locator('#urBoxAverage');
        assert.equal(await average.textContent(),'NT$66.67');
        await ur.locator('[data-cash-order]').selectOption('manual');
        assert.deepEqual(await gemNames.allTextContents(),['測試寶石甲','測試寶石乙','測試寶石丙']);
        assert.equal(await average.textContent(),'NT$66.67');
        await ur.locator('[data-cash-order]').selectOption('price');
        const gem=ur.getByRole('spinbutton',{name:'測試寶石甲 台幣價',exact:true});
        await gem.fill('250');
        await gem.press('Tab');
        assert.deepEqual(await gemNames.allTextContents(),['測試寶石甲','測試寶石乙','測試寶石丙']);
        assert.equal(await average.textContent(),'NT$133.33');
        await p.reload();
        await ur.locator(':scope > summary').click();
        assert.equal(await gem.inputValue(),'250');
        p.once('dialog',dialog=>dialog.accept());
        await ur.locator('#urBoxReset').click();
        assert.equal(await gem.inputValue(),'50');
        assert.deepEqual(await gemNames.allTextContents(),['測試寶石乙','測試寶石甲','測試寶石丙']);
      }
      if(url==='shadow.html'){
        await p.locator('#attackTypeMagic').click();
        assert.ok(await p.locator('#damageSmatkRow').isVisible());
        assert.ok(await p.locator('#damagePatkRow').isHidden());
        await p.locator('button[onclick="findBestCrystalBuild(6)"]').click();
        assert.equal(await p.locator('#bestAttackStatHeader').textContent(),'SMATK');
        await p.locator('#attackTypePhysical').click();
        assert.ok(await p.locator('#damagePatkRow').isVisible());
        assert.equal(await p.locator('#bestAttackStatHeader').textContent(),'PATK');
        assert.equal(await p.locator('#skillMultiplierCalculator').count(),0);
        assert.ok(await p.locator('.starro-global-nav a[href="skills.html"]').isVisible());
      }
      if(url==='skills.html'){
        const panel=p.locator('#skillMultiplierCalculator');
        assert.equal(await panel.getAttribute('data-ready'),'true','Skill calculator did not initialize: '+errors.join(' | '));
        const job=panel.getByLabel('職業',{exact:true});
        const skill=panel.getByLabel('技能',{exact:true});
        const basePct=panel.locator('#skillMultiplierOriginal');
        const bonusPct=panel.locator('#skillMultiplierBonus');
        const energy=p.getByLabel('武器第 4 洞能量',{exact:true});
        const finalPct=panel.locator('#skillMultiplierPercent');
        const times=panel.locator('#skillMultiplierTimes');
        const method=panel.locator('#skillMultiplierMethod');
        const level=panel.getByLabel('Base Lv.',{exact:true});
        const pow=panel.getByLabel('POW',{exact:true});
        const spl=panel.getByLabel('SPL',{exact:true});
        const con=panel.getByLabel('CON',{exact:true});
        const intelligence=panel.getByLabel('INT',{exact:true});
        const stats=panel.getByRole('group',{name:'角色素質'});
        const breathEffect=panel.locator('#skillMultiplierBreathEffect');
        const balanceEvidence=panel.locator('#skillMultiplierBalanceEvidence');
        const damageFormulas=panel.locator('.skill-damage-formulas');
        assert.ok(await damageFormulas.isVisible());
        assert.deepEqual(await damageFormulas.locator('dd').allTextContents(),[
          '（前段 ATK × 2 ＋ 修正後段 ATK × 1.5 × 對屬性 × 對階級 × 對種族 × 對體型 × 屬性攻擊%）× 近遠傷 × 爆傷 × PATK × CRATE × 終傷類',
          'MATK × MATK% ×（對屬性 × 對階級 × 對種族 × 對體型）× 屬法傷 × 爆傷 × SMATK × CRATE × 終傷類',
        ]);
        assert.equal(await panel.getByRole('link',{name:'查看舊版試算來源'}).count(),0);
        assert.equal(await job.locator('option').count(),21);
        assert.equal(await job.locator('option[value="阿莉緹亞"]').count(),1);
        assert.equal(await job.inputValue(),'');
        assert.equal(await skill.inputValue(),'');
        assert.ok(await skill.isDisabled());
        assert.equal(await basePct.inputValue(),'');
        assert.equal(await bonusPct.inputValue(),'');
        assert.equal(await finalPct.textContent(),'—');
        await job.selectOption('夜行使');
        await skill.selectOption('圓桌舞蹈');
        const roundLevel=panel.locator('#roundTripLevel');
        assert.equal(await roundLevel.inputValue(),'10');
        assert.equal(await basePct.inputValue(),'7125');
        assert.equal(await bonusPct.inputValue(),'0');
        await level.fill('100');
        for(let i=1;i<=10;i++){
          await roundLevel.selectOption(String(i));
          assert.equal(await basePct.inputValue(),String(500+200*i));
          const side=[7,7,7,9,9,9,11,11,11,13][i-1];
          assert.ok((await panel.locator('#roundTripStatus').textContent()).includes(side+' × '+side));
        }
        await level.fill('285');
        await p.reload({waitUntil:'domcontentloaded'});
        assert.equal(await job.inputValue(),'');
        assert.equal(await skill.inputValue(),'');
        assert.ok(await roundLevel.isHidden());
        await job.selectOption('盧恩龍爵');
        assert.equal(await skill.inputValue(),'');
        await skill.selectOption('天龍氣息');
        assert.equal(await level.inputValue(),'285');
        assert.equal(await pow.inputValue(),'1000');
        assert.equal(await basePct.inputValue(),'2644087.5');
        assert.equal(await finalPct.textContent(),'2,644,087.50%');
        await energy.selectOption('善惡能量(天龍氣息)');
        assert.equal(await finalPct.textContent(),'4,759,357.50%');
        assert.equal(await balanceEvidence.textContent(),'繁星技能平衡記載 80%。');
        assert.match(await breathEffect.textContent(),/2,603,475\.00 個百分點/);
        await panel.getByLabel('計算模式').selectOption('normal');
        await panel.getByLabel('最大 HP',{exact:true}).fill('0');
        await panel.getByLabel('最大 SP',{exact:true}).fill('0');
        await pow.fill('0');
        assert.equal(await basePct.inputValue(),'12113');
        assert.equal(await finalPct.textContent(),'21,803.40%');
        await panel.getByLabel('計算模式').selectOption('aura');
        assert.equal(await basePct.inputValue(),'12112.5');
        await level.fill('280');
        assert.equal(await basePct.inputValue(),'11900');

        await job.selectOption('月影忍者/疾風忍者');
        assert.equal(await level.inputValue(),'285');
        assert.equal(await pow.inputValue(),'1000');
        assert.ok(await breathEffect.isHidden());
        await skill.selectOption('冷焰砲');
        await energy.selectOption('生體能量(忍法砲)');
        assert.equal(await basePct.inputValue(),'17385');
        assert.equal(await bonusPct.inputValue(),'414');
        assert.equal(await finalPct.textContent(),'89,358.90%');
        assert.equal(await times.textContent(),'×5.14');
        const extraPct=panel.getByLabel('全技能最終傷害（%）',{exact:true});
        await extraPct.fill('20');
        assert.equal(await finalPct.textContent(),'92,835.90%');
        assert.equal(await times.textContent(),'×5.34');
        await extraPct.fill('0');
        await panel.getByLabel('暗戰砲等級',{exact:true}).fill('0');
        assert.equal(await basePct.inputValue(),'14535');
        await skill.selectOption('海市蜃樓');
        assert.equal(await basePct.inputValue(),'');
        assert.equal(await finalPct.textContent(),'—');
        await skill.selectOption('消除噩夢');
        assert.ok(await basePct.isDisabled());

        await job.selectOption('禁咒魔導士');
        await skill.selectOption('冰刃斬');
        await energy.selectOption('善惡能量(冰刃斬)');
        assert.equal(await basePct.inputValue(),'14560');
        assert.equal(await bonusPct.inputValue(),'1488');
        await panel.getByLabel('魔力巔峰',{exact:true}).check();
        assert.equal(await basePct.inputValue(),'19880');
        assert.equal(await finalPct.textContent(),'315,694.40%');
        assert.match(await method.textContent(),/rAthena 參考試算.*SPL × 5.*繁星原始倍率待實測/);
        await spl.fill('400');
        assert.equal(await basePct.inputValue(),'25480');
        assert.equal(await finalPct.textContent(),'404,622.40%');
        await spl.fill('1');
        await level.fill('285');
        assert.equal(await basePct.inputValue(),'20249');
        await level.fill('280');
        await skill.selectOption('毀滅彗星');
        await energy.selectOption('善惡能量(毀滅彗星)');
        assert.match(await method.textContent(),/rAthena 參考試算.*Base Lv. ÷ 100.*繁星原始倍率待實測/);
        assert.equal(await basePct.inputValue(),'16800');
        await level.fill('285');
        assert.equal(await basePct.inputValue(),'17100');
        assert.equal(await finalPct.textContent(),'93,195.00%');
        await level.fill('99');
        assert.equal(await basePct.inputValue(),'6000');
        await level.fill('280');
        await basePct.fill('7000');
        await spl.fill('100');
        assert.equal(await basePct.inputValue(),'7000');
        assert.equal(await finalPct.textContent(),'38,150.00%');

        await job.selectOption('天帝');
        await skill.selectOption('天晨一月');
        await energy.selectOption('善惡能量(天晨一月)');
        assert.equal(await bonusPct.inputValue(),'376');
        assert.equal(await times.textContent(),'×4.76');
        assert.equal(await balanceEvidence.textContent(),'繁星技能平衡記載 376%。');
        await job.selectOption('深淵追跡者');
        await skill.selectOption('深淵墜落');
        await energy.selectOption('善惡能量(深淵墳場)');
        const basis=panel.locator('#skillMultiplierBasis');
        const mastery=panel.getByLabel('魔劍精熟等級',{exact:true});
        assert.equal(await skill.locator('option:checked').textContent(),'深淵墜落（深淵墳場）');
        assert.equal(await bonusPct.inputValue(),'170');
        assert.equal(await balanceEvidence.textContent(),'繁星技能平衡記載 170%。');
        assert.equal(await basis.textContent(),'技能說明的基礎項 5,750.00%');
        assert.match(await method.textContent(),/Base Lv\. 和 SPL 的本服係數待確認/);
        assert.equal(await basePct.inputValue(),'');
        assert.equal(await finalPct.textContent(),'—');
        await basePct.fill('12000');
        assert.equal(await finalPct.textContent(),'32,400.00%');
        await spl.fill('100');
        assert.equal(await basePct.inputValue(),'12000');
        assert.equal(await finalPct.textContent(),'32,400.00%');
        await mastery.fill('10');
        assert.equal(await basis.textContent(),'技能說明的基礎項 7,000.00%');
        assert.equal(await basePct.inputValue(),'');
        assert.equal(await finalPct.textContent(),'—');
        await panel.getByLabel('技能等級',{exact:true}).fill('1');
        assert.equal(await basis.textContent(),'技能說明的基礎項 1,400.00%');
        await panel.getByLabel('技能等級',{exact:true}).fill('6');
        assert.equal(await basis.textContent(),'技能說明的基礎項 —');
        await job.selectOption('十字影武');
        assert.ok(await basis.isHidden());
        await skill.selectOption('暗影刺擊');
        assert.equal(await bonusPct.inputValue(),'0');
        assert.equal(await balanceEvidence.textContent(),'繁星技能平衡記載 0%。');
        await job.selectOption('聖裁者');
        await skill.selectOption('火焰彈');
        assert.equal(await bonusPct.inputValue(),'0');
        assert.match(await balanceEvidence.textContent(),/截圖未列此項/);

        const jobs=await job.locator('option').evaluateAll(options=>options.map(option=>option.value).filter(Boolean));
        for(const name of jobs){
          await job.selectOption(name);
          assert.equal(await skill.inputValue(),'');
          await skill.selectOption({index:1});
          assert.ok(await stats.isVisible(),name+' 應顯示角色素質');
          assert.deepEqual(await stats.getByRole('spinbutton').evaluateAll(inputs=>inputs.map(input=>input.labels[0].textContent)),
            ['Base Lv.','POW','SPL','CON','STR','INT'],name+' 應提供完整素質欄位');
        }
        await job.selectOption('元素支配者');
        await skill.selectOption('超自然波');
        await intelligence.fill('100');
        assert.equal(await basePct.inputValue(),'3640');
        await skill.selectOption('雷霆陣地');
        assert.equal(await intelligence.inputValue(),'100');
        assert.equal(await spl.inputValue(),'100');
        assert.equal(await basePct.inputValue(),'18760');
        await job.selectOption('風鷹狩獵者');
        await skill.selectOption('漸進狙擊');
        await con.fill('600');
        assert.equal(await basePct.inputValue(),'54600');
        await spl.clear();
        assert.equal(await basePct.inputValue(),'54600');
        await job.selectOption('元素支配者');
        await skill.selectOption('雷霆陣地');
        assert.equal(await basePct.inputValue(),'');
        await spl.fill('100');
        assert.equal(await basePct.inputValue(),'18760');
        assert.ok(await stats.evaluate(el=>el.scrollWidth<=el.clientWidth+1));

        await job.selectOption('');
        assert.ok(await skill.isDisabled());
        assert.equal(await skill.inputValue(),'');
        assert.ok(await stats.isHidden());
        assert.ok(await balanceEvidence.isHidden());
        await basePct.fill('1000');
        await bonusPct.fill('-20');
        assert.equal(await finalPct.textContent(),'800.00%');
        assert.equal(await times.textContent(),'×0.80');
        await bonusPct.fill('-101');
        assert.equal(await finalPct.textContent(),'—');
        await bonusPct.clear();
        assert.equal(await finalPct.textContent(),'—');
        assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        assert.equal(await p.locator('#damageTestPanel').count(),0);
      }
      if(url==='collection-advanced.html'){
        assert.equal(await p.locator('#jroMvpBox').count(),0,'JRO search should be moved out of collection');
        assert.ok((await p.locator('#groupFilter').textContent()).includes('特殊收藏'),'Special Collection terminology missing');
        assert.ok((await p.locator('#jroSlots').count())===1,'Special Collection capacity field missing');
        const special=await p.evaluate(()=>{const list=ITEMS.filter(x=>x.group==='特殊收藏');return {count:list.length,key:list.length?keyOf(list[0]):''}});
        assert.ok(special.count>=190,'special collection rename failed');
        assert.ok(special.key.startsWith('特殊收藏|'),'Special collection key has not been normalized');
        const original=await p.evaluate(()=>{
          const it=ITEMS.find(x=>x.group==='特殊收藏');
          localStorage.setItem('starro_collection_selected',JSON.stringify(['JRO收藏|'+it.row+'|'+it.name]));
          return it.name;
        });
        await p.reload({waitUntil:'domcontentloaded'});
        await p.locator('#search').fill(original);
        assert.ok(await p.locator('#list input[data-key]:checked').count()>=1,'Legacy JRO collection progress was not migrated');
        await p.locator('#search').fill(''); // Restore all subcategories before the multi-select test.
        assert.ok(await p.locator('#groupFilter option[value="特殊收藏"]').count(),'special group filter missing');
        assert.ok(await p.locator('script[src*="starro-online-lookup.js"]').count(),'advanced collection online lookup module missing');
        assert.equal(await p.locator('#subcatMenu:not([open])').count(),1,'subcategory menu should start collapsed');
        assert.equal(await p.locator('#specialMenu:not([open])').count(),1,'special category menu should start collapsed');
        await p.locator('#subcatMenu > summary').click();
        const subcatInputs=p.locator('#subcatChips input[type="checkbox"]');
        assert.ok(await subcatInputs.count()>=2,'subcategory checkbox choices missing');
        await subcatInputs.first().check();
        assert.ok((await p.locator('#subcatMeta').textContent()).includes('已選 1 種'));
        await p.locator('#subcatClear').click();
        assert.equal(await p.locator('#subcatChips input:checked').count(),0,'subcategory clear failed');
        await p.locator('#specialMenu > summary').click();
        const specialInputs=p.locator('#specialChips input[type="checkbox"]');
        assert.ok(await specialInputs.count()>=1,'special category checkbox choices missing');
        await specialInputs.first().check();
        assert.ok((await p.locator('#specialMeta').textContent()).includes('已選 1 類'));
        await p.locator('#specialClearChoices').click();
        assert.equal(await p.locator('#specialChips input:checked').count(),0,'special category clear failed');
      }
      if(url==='equipment.html'){
        assert.deepEqual(await p.locator('#equipTabs button').allTextContents(),[
          '現價','信念頭','伊斯頭','凱薩','龍甲','懺悔武器','神話／英雄LT武器','吉芬披','生命披','奧林披'
        ]);
        assert.equal(await p.locator('#serviceFeeSimulator').count(),0);
        await p.locator('#equipTabs').getByRole('button',{name:'龍甲',exact:true}).click();
        assert.notEqual(await p.locator('#costTotal').textContent(),'0 P');
        await p.goto(base+'/equipment.html#serviceFeeSimulator');
        await p.waitForURL('**/guyun.html#serviceFeeSimulator');
        assert.ok(await p.locator('#serviceFeeSimulator').isVisible());
      }
      if(url==='guyun.html'){
        assert.equal(await p.locator('#equipTabs').count(),0);
        const grade=p.locator('#autoCurrentGrade');
        assert.equal(await grade.inputValue(),'none');
        for(const [from,count] of [['none',4],['D',3],['C',2],['B',1],['A',0],['S',0],['SS',0]]){
          await grade.selectOption(from);
          await p.locator('#autoApplyService').click();
          assert.equal(await p.locator('#multiScroll').textContent(),count+' 張');
          const list=await p.locator('#serviceMaterialsText').inputValue();
          if(count){
            assert.ok(list.includes('評級升級卷#60673：'+count+'張'));
            assert.equal(await p.locator('#multiTotalP').textContent(),(117682+800*count).toLocaleString('zh-TW')+' P');
          }else assert.doesNotMatch(list,/60673/);
        }
        await grade.selectOption('A');
        await p.locator('#autoCurrentRefine').selectOption('13');
        await p.locator('#autoTargetRefine').selectOption('20');
        await p.locator('#autoApplyService').click();
        assert.equal(await p.locator('#multiRedFee').textContent(),'160 紅');
        assert.equal(await p.locator('#multiChecks').textContent(),'109 張');
        assert.equal(await p.locator('#multiTotalP').textContent(),'117,682 P');
        const materials=await p.locator('#serviceMaterialsText').inputValue();
        assert.match(materials,/敲\+20 → 評 S → 敲 S → 評 SS → 敲 SS/);
        assert.match(materials,/支票：109張/);
        assert.match(materials,/鐵匠的祝福：750個/);
        await ctx.grantPermissions(['clipboard-read','clipboard-write'],{origin:base});
        await p.locator('#copyServiceMaterials').click();
        assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),materials);
        assert.equal(await p.locator('#quickCalcRedResult').textContent(),'= 35.5556 紅');
        assert.match(materials,/大金#60687：65把/);
        assert.match(materials,/小金#60360：65把/);
        assert.doesNotMatch(materials,/60673/);
        await p.locator('#autoCurrentGrade').selectOption('none');
        await p.locator('#autoApplyService').click();
        assert.equal(await p.locator('#multiTotalP').textContent(),'120,882 P');
        assert.match(await p.locator('#serviceMaterialsText').inputValue(),/評級升級卷#60673：4張/);
        await p.locator('#autoTargetRefine').selectOption('0');
        await p.locator('#autoTargetGrade').selectOption('A');
        await p.locator('#autoApplyService').click();
        await p.locator('#serviceMultiQty').fill('2');
        assert.equal(await p.locator('#multiScroll').textContent(),'8 張');
        assert.equal(await p.locator('#multiTotalP').textContent(),'6,400 P');
        await p.locator('#copyServiceMaterials').click();
        assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/評級升級卷#60673：8張/);
        await p.locator('#autoTargetGrade').selectOption('none');
        await p.locator('#autoApplyService').click();
        assert.equal(await p.locator('#multiScroll').textContent(),'0 張');
      }
      if(url==='identify.html'){
        const weaponChip=p.locator('#weaponChipCard[data-cms-key="weaponChip"]');
        const petWash=p.locator('#petEquipmentIdentifyCard[data-cms-key="petEquipmentIdentify"]');
        await weaponChip.getByRole('heading',{name:'💠 武器終傷晶片',exact:true}).waitFor();
        await petWash.getByRole('heading',{name:'寵物鑑定',exact:true}).waitFor();
        assert.equal(await p.locator('.grid > .card[data-cms-key]').count(),16);
        const previousConfig=await p.evaluate(()=>{
          const previous=window.StarroConfig.all();
          const config=window.StarroConfig.all();
          const blocks=window.STARRO_CMS_DEFS.identify.blocks
            .filter(({key})=>key!=='petEquipmentIdentify'&&key!=='weaponChip')
            .map(({key,label})=>({key,title:label,visible:key!=='weaponIdentify'}));
          config.ui.pages.identify={blocks:[{key:'weaponChip',title:'隔離驗收武器晶片'},...blocks]};
          window.StarroConfig.replace(config);
          return previous;
        });
        await weaponChip.getByRole('heading',{name:'隔離驗收武器晶片',exact:true}).waitFor();
        assert.equal(await p.locator('.grid > .card').first().getAttribute('id'),'weaponChipCard');
        assert.equal(await p.locator('.grid > .card').last().getAttribute('id'),'petEquipmentIdentifyCard');
        assert.ok(await p.locator('#weaponIdentifyCard').isHidden());
        assert.ok(await petWash.getByRole('heading',{name:'寵物鑑定',exact:true}).isVisible());
        await p.evaluate(config=>window.StarroConfig.replace(config),previousConfig);
        await weaponChip.getByRole('heading',{name:'💠 武器終傷晶片',exact:true}).waitFor();
        assert.ok(await p.locator('#weaponIdentifyCard').isVisible());
        await p.evaluate(()=>{Math.random=()=>0;});
        for(const key of ['kaiser','dragon']){
          const armor=p.locator('#'+key+'ArmorCard');
          await armor.locator('summary').first().click();
          await armor.locator('input[type=checkbox]').first().check();
          await armor.locator('[data-rolls="100"]').click();
          assert.match(await armor.locator('.armor-tally').textContent(),/命中.*累計 1 次，三詞 1 次/);
          assert.match(await armor.locator('.armor-hit').textContent(),key==='kaiser'?/ATK .70$/:/ATK .50$/);
        }
        await weaponChip.getByRole('button',{name:'指定 1 次',exact:true}).click();
        assert.match(await weaponChip.locator('#weaponChipNow').textContent(),/本次花費 49 紅利/);
        assert.match(await weaponChip.locator('#weaponChipNow').textContent(),/全技能最終傷害/);
        assert.equal(await petWash.locator('#petAffixResult').textContent(),'尚未洗詞');
        const identifyShortcuts=p.getByRole('navigation',{name:'本頁功能快速導覽'});
        assert.equal(await identifyShortcuts.getByRole('link',{name:'💠 武器終傷晶片',exact:true}).getAttribute('href'),'#weaponChipCard');
        assert.equal(await p.getByRole('link',{name:'寵物鑑定',exact:true}).count(),1);
        await identifyShortcuts.getByRole('link',{name:'寵物鑑定',exact:true}).click();
        await p.waitForURL('**/identify.html#petEquipmentIdentifyCard');
        await p.evaluate(()=>{Math.random=()=>0.9;});
        await p.locator('button[onclick="auctionNeedleBatch(10)"]').click();
        assert.match(await p.locator('#auctionNeedleNow').textContent(),/190 紅利/);
        assert.doesNotMatch(await p.locator('#auctionNeedleNow').textContent(),/第?2\./);
        await p.evaluate(()=>{let index=0;Math.random=()=>index++===6 ? 502.5/504 : 0;});
        await p.locator('button[onclick="auctionNeedleBatch(1)"]').click();
        assert.match(await p.locator('#auctionNeedleNow').textContent(),/3\. 免疫魔法效果解除/);
        const auction=p.locator('#auctionNeedleCard');
        assert.match(await auction.locator('#auctionNeedleSummary').textContent(),/0\.01984%/);
        await auction.getByText('查看目前詞池',{exact:true}).click();
        const auctionPools=auction.locator('#auctionNeedlePools > section');
        assert.deepEqual(await auctionPools.evaluateAll(rows=>rows.map(row=>row.querySelectorAll('li').length)),[23,30,24]);
        assert.match(await auctionPools.nth(0).getByText('STR +1～10',{exact:true}).locator('..').textContent(),/4\.35%/);
        assert.match(await auctionPools.nth(1).getByText('POW +1～10',{exact:true}).locator('..').textContent(),/4\.44%/);
        assert.match(await auctionPools.nth(2).getByText('免疫魔法效果解除',{exact:true}).locator('..').textContent(),/0\.20%/);
        assert.match(await auctionPools.nth(2).getByText('移動速度 +25～65%',{exact:true}).locator('..').textContent(),/5\.95%/);
        await p.evaluate(()=>{let index=0;Math.random=()=>index++===6 ? 502.5/504 : 0;});
        await auction.getByRole('button',{name:'洗到特殊詞',exact:true}).click();
        assert.match(await p.locator('#auctionNeedleNow').textContent(),/5,040\.00 抽，95,760\.00 紅利/);
        await p.evaluate(()=>{Math.random=()=>0;});
        await p.evaluate(()=>{
          const config=window.StarroConfig.all();
          config.features.auctionNeedle.pool1=[['競標針隔離詞條',3,5,'%']];
          window.StarroConfig.replace(config);
        });
        await p.locator('button[onclick="auctionNeedleBatch(1)"]').click();
        assert.match(await p.locator('#auctionNeedleNow').textContent(),/競標針隔離詞條 \+3%/);
        await petWash.locator('details').nth(2).locator('summary').click();
        assert.deepEqual(await petWash.locator('details').evaluateAll(details=>
          details.map(detail=>detail.querySelectorAll('input[type="checkbox"]').length)
        ),[23,30,23]);
        assert.match(await petWash.locator('details').nth(2).locator('summary').textContent(),/第 2 詞出現後 11% 出現/);
        await p.evaluate(()=>{Math.random=()=>0.9;});
        await petWash.getByRole('button',{name:'洗 1 次',exact:true}).click();
        assert.match(await p.locator('#petAffixLines li').nth(2).textContent(),/未出現/);
        await p.evaluate(()=>{Math.random=()=>0;});
        await petWash.locator('details').nth(2).getByRole('checkbox',{name:/對首領類魔物的物理攻擊增加/}).check();
        await petWash.getByRole('button',{name:'洗到勾選詞',exact:true}).click();
        assert.match(await p.locator('#petAffixResult').textContent(),/洗了 1 次，消耗 1 個寵物裝備激發器。已出現勾選/);
        assert.match(await p.locator('#petAffixLines li').nth(2).textContent(),/對首領類魔物的物理攻擊增加 1%/);
        const immunityData=await p.locator('#petAffixImmunityExpectations tr').evaluateAll(rows=>
          rows.map(row=>[...row.cells].map(cell=>cell.textContent))
        );
        assert.deepEqual(immunityData,[
          ['免疫曼陀羅魔花的尖叫效果','0.07317%','1,366.61'],
          ['免疫魔力凍結效果','0.07317%','1,366.61'],
          ['免疫地獄之權能效果','0.07317%','1,366.61'],
          ['任一免疫詞','0.21952%','455.54']
        ]);
        assert.equal(await petWash.getByLabel('連洗次數上限',{exact:true}).count(),0);
        await p.evaluate(()=>{
          let draws=0;
          Math.random=()=>draws++===110*8+6 ? 0.999 : 0;
        });
        await petWash.getByRole('button',{name:'洗到免疫詞',exact:true}).click();
        assert.match(await p.locator('#petAffixResult').textContent(),/洗了 111 次，消耗 111 個寵物裝備激發器。已出現免疫詞/);
        assert.match(await p.locator('#petAffixLines li').nth(2).textContent(),/免疫地獄之權能效果/);
        await p.evaluate(()=>{Math.random=()=>0;});
        await petWash.getByRole('button',{name:'洗到免疫詞',exact:true}).click();
        await petWash.getByRole('button',{name:'停止連洗',exact:true}).click();
        assert.match(await p.locator('#petAffixResult').textContent(),/已停止連洗/);
        assert.match(await weaponChip.locator('#weaponChipNow').textContent(),/本次花費 49 紅利/);
        for(const [feature,button,stats] of [
          ['huajinArmor','runHuajinOnce','#huajinStats'],['huajinAccessory','runAccessoryOnce','#accessoryStats']
        ]){
          await p.evaluate(key=>{
            const config=window.StarroConfig.all();
            Object.assign(config.features[key],{stage1Rate:80,stage2Rate:25});
            window.StarroConfig.replace(config);
          },feature);
          await p.locator('button[onclick="'+button+'()"]').click();
          assert.match(await p.locator(stats).textContent(),/理論進入抽值率20%/);
          assert.match(await p.locator(stats).textContent(),/理論平均成功成本245\.00 紅利/);
        }
      }
      if(url==='collection-advanced.html'){
        await p.evaluate(()=>{
          const cfg=window.StarroConfig.all();
          cfg.features.catalog.items=[{group:'自訂收藏',row:982345,name:'驗收新增收藏',effect:'ATK+1',slot:1,required:['驗收裝備'],image:''}];
          cfg.features.catalog.images['驗收新增收藏']='https://example.com/test-icon.webp';
          cfg.features.catalog.equipmentDetails={驗收裝備:{type:'測試裝備',source:'驗收取得來源',description:'測試說明',stats:'ATK+1'}};
          window.StarroConfig.replace(cfg);
        });
        await p.locator('#search').fill('驗收新增收藏');
        await p.locator('#list .item').first().waitFor({timeout:10000});
        assert.ok((await p.locator('#list').textContent()).includes('驗收新增收藏'));
        assert.ok((await p.locator('#list .collection-thumb').count())>=1,'added collection image missing');
        await p.locator('#list input[data-key]').first().check();
        assert.ok((await p.locator('.item-sources').textContent()).includes('驗收取得來源'),'checked collection sources missing');
        await p.locator('.item-sources button[data-item-detail]').first().click();
        assert.ok(await p.locator('#itemDetailDialog').isVisible(),'required item dialog missing');
        assert.ok((await p.locator('#itemDetailContent').textContent()).includes('驗收取得來源'));
        await p.locator('.item-detail-close').click();
        await p.locator('#search').fill('');
        await p.locator('#search').fill('翡翠LT收藏組合');
        await p.locator('#list .item').first().waitFor({timeout:6000});
        const firstPick=p.locator('#list input[data-key]').first();
        if(!await firstPick.isChecked())await firstPick.check();
        const ltPanel=await p.locator('#list .item-sources').first().textContent();
        assert.ok(ltPanel.includes('翡翠戒指[1]')&&ltPanel.includes('改造升級'),
          'advanced collection LT source mapping/upgrade notice missing');
        await p.locator('#list .item-sources button[data-item-detail]').first().click();
        assert.ok((await p.locator('#itemDetailContent').textContent()).includes('資料來源'),
          'item details should cite equipment source at the end');
        await p.locator('.item-detail-close').click();
        await p.locator('#search').fill('');
      }
      if(url==='encyclopedia.html'){
        const guides=p.getByRole('navigation',{name:'圖鑑列表'});
        assert.equal(await guides.getByRole('link',{name:'裝備圖鑑',exact:true}).getAttribute('href'),'equipment-atlas.html');
        await guides.getByRole('link',{name:'怪物圖鑑',exact:true}).click();
        await p.waitForURL('**/monsters.html');
        await p.getByRole('link',{name:/返回圖鑑區/}).click();
        await p.waitForURL('**/encyclopedia.html');
      }
      if(url==='equipment-atlas.html'){
        for(const legacy of ['collection.html','catalog.html']){
          await p.goto(base+'/'+legacy+'?tab=equipment&q=500019&series='+encodeURIComponent('懺悔武器')+'#catalogSearch');
          await p.waitForURL(url=>url.pathname.endsWith('/equipment-atlas.html'));
          assert.equal(await p.locator('#catalogSearch').inputValue(),'500019');
          assert.equal(await p.getByRole('button',{name:'懺悔武器',exact:true}).getAttribute('aria-pressed'),'true');
          assert.equal(new URL(p.url()).hash,'#catalogSearch');
        }
        await p.locator('#catalogReset').click();
        assert.equal(new URL(p.url()).searchParams.has('series'),false);
        await p.locator('#catalogSearch').fill('翡翠戒指-LT[1]');
        assert.ok(await p.locator('.catalog-card').count()>=1,'equipment lookup missing');
        await p.locator('button[data-action="equipment"]').first().click();
        assert.ok(await p.locator('#catalogDialogContent').getByText('裝備詳細資料').count()>=1,'equipment details section missing');
        const officialText=await p.locator('#catalogDialogContent').textContent();
        assert.ok(officialText.includes('All State+5'),'verified official LT ability not displayed');
        const citation=await p.locator('#catalogDialogContent .starro-data-source-note a[href*="ro.gnjoy.com.tw"]').first().getAttribute('href');
        assert.ok(citation?.includes('205519'),'specific official source URL is not in detail footer');
        assert.ok(await p.locator('#catalogDialogContent a[href*="google.com/search"]').count()>=1,'online equipment name search missing');
        await p.locator('#catalogDialogClose').click();
        for(const [id,skill] of [['470405','凍僵術'],['470406','神秘幻滅']]){
          await p.locator('#catalogSearch').fill(id);
          await p.locator('button[data-action="equipment"]').first().click();
          const bootDialog=p.locator('#catalogDialogContent');
          assert.match(await bootDialog.locator('dl').first().textContent(),new RegExp(skill));
          assert.match(await bootDialog.textContent(),/生命循環：秋.*循環徽章：秋.*星際咒術徽章/);
          assert.match(await bootDialog.textContent(),/Lv\. 7.*各 \+100.*15%/);
          await p.waitForFunction(name=>document.querySelector('#catalogDialogContent .catalog-item-description')?.textContent.includes(name),skill);
          assert.match(await bootDialog.getByRole('link',{name:'星魂官方公告'}).getAttribute('href'),/218032/);
          assert.match(await bootDialog.getByRole('link',{name:'在測傷區選用這件裝備'}).getAttribute('href'),new RegExp('equipment='+id));
          await p.locator('#catalogDialogClose').click();
        }
        for(const [itemId,baseEffect,gradeEffect,starroGradeEffect] of [
          ['640036','MATK+290。','[B階級] 對全種族對象(玩家人類型除外)的魔法傷害+10%。','[B] 對全種族怪物的魔法攻擊+10%。'],
          ['630027','MHP+5%、POW+2。','[A階級] 對全屬性對象的物理傷害+10%。','[A] 對全屬性怪物的物理攻擊+10%。']
        ]){
          await p.locator('#catalogSearch').fill(itemId);
          await p.locator('button[data-action="equipment"]').first().click();
          const dialog=p.locator('#catalogDialogContent');
          const ability=dialog.locator('.catalog-equipment-meta>div').filter({hasText:'能力／效果'}).locator('dd');
          assert.ok((await ability.innerText()).split('\n').length>=5);
          assert.ok((await ability.innerText()).split('\n').includes(starroGradeEffect));
          assert.doesNotMatch(await ability.textContent(),/\\n/);
          const description=dialog.locator('.catalog-item-description');
          assert.match(await description.textContent(),/\[各階級追加能力\]/);
          assert.ok((await description.innerText()).split('\n').includes(gradeEffect));
          assert.ok((await description.innerText()).split('\n').includes(baseEffect));
          assert.ok((await description.innerText()).split('\n').includes('插槽 : 2'));
          await p.locator('#catalogDialogClose').click();
        }
        await p.locator('#catalogSearch').fill('善惡武器');
        assert.match(await p.locator('#catalogStatus').textContent(),/符合條件 46 筆/);
        await p.locator('#catalogSearch').fill('510092');
        await p.locator('button[data-action="equipment"]').first().click();
        assert.match(await p.locator('#catalogDialogTitle').textContent(),/聖耀之光短劍/);
        assert.match(await p.locator('.catalog-item-description').innerText(),/\[D階級\] 近距離物理傷害\+10%/);
        await p.locator('#catalogDialogClose').click();
        await p.locator('#catalogSearch').fill('神話武器');
        assert.match(await p.locator('#catalogStatus').textContent(),/符合條件 37 筆/);
        await p.locator('#catalogSearch').fill('聖光劍-LT');
        await p.locator('button[data-action="equipment"]').first().click();
        assert.match(await p.locator('#catalogDialogTitle').textContent(),/聖光劍-LT/);
        assert.match(await p.locator('.catalog-item-description').innerText(),/插槽 : 2/);
        await p.locator('#catalogDialogClose').click();
        await p.locator('#catalogSearch').fill('');
        const weaponSeries=p.getByRole('group',{name:'武器系列',exact:true});
        for(const [series,count] of [['懺悔武器',38],['神話武器',37],['善惡武器',46]]){
          const filter=weaponSeries.getByRole('button',{name:series,exact:true});
          await filter.click();
          assert.equal(await filter.getAttribute('aria-pressed'),'true');
          assert.match(await p.locator('#catalogStatus').textContent(),new RegExp('符合條件 '+count+' 筆'));
        }
        await weaponSeries.getByRole('button',{name:'懺悔武器',exact:true}).click();
        await p.locator('#catalogSearch').fill('500019');
        await p.locator('button[data-action="equipment"]').first().click();
        assert.match(await p.locator('#catalogDialogTitle').textContent(),/懺悔覺醒羅馬短劍/);
        assert.match(await p.locator('.catalog-item-description').innerText(),/插槽 : 2/);
        await p.locator('#catalogDialogClose').click();
        await p.locator('#catalogReset').click();
        assert.equal(await weaponSeries.getByRole('button',{name:'全部系列',exact:true}).getAttribute('aria-pressed'),'true');
        await p.locator('#catalogSearch').fill('2301');
        await p.locator('button[data-action="equipment"]').first().click();
        assert.equal(await p.locator('#catalogDialogTitle').textContent(),'棉襯衫');
        await p.locator('.catalog-item-description').getByText(/系列/).waitFor();
        assert.match(await p.locator('.catalog-item-description').textContent(),/重量/);
        assert.match(await p.getByRole('link',{name:'在測傷區選用這件裝備'}).getAttribute('href'),/equipment=2301/);
        await p.locator('#catalogDialogClose').click();
        await p.locator('#catalogReset').click();
        const atlasTab=tab=>p.locator('button[data-atlas-tab="'+tab+'"]');
        const atlasSearch=p.locator('#catalogSearch');
        await atlasTab('items').click();
        await atlasSearch.fill('#501');
        await p.getByRole('button',{name:'道具詳情',exact:true}).click();
        assert.equal(await p.locator('#catalogDialogTitle').textContent(),'紅色藥水');
        assert.match(await p.locator('.catalog-item-description').textContent(),/HP恢復/);
        await p.locator('#catalogDialogClose').click();
        await atlasTab('cards').click();
        const categories=p.getByRole('group',{name:'分類',exact:true});
        await categories.getByRole('button',{name:'JRO卡片',exact:true}).click();
        await atlasSearch.fill('65764');
        await p.locator('button[data-action="equipment"]').first().click();
        assert.match(await p.locator('#catalogDialogTitle').textContent(),/魏格納/);
        assert.match(await p.locator('#catalogDialogContent').textContent(),/無視全種族魔法防禦\s+\+100%/);
        assert.match(await p.getByRole('link',{name:'在測傷區查看可用卡槽'}).getAttribute('href'),/equipment=65764/);
        await p.locator('#catalogDialogClose').click();
        await categories.getByRole('button',{name:'升級卡片',exact:true}).click();
        assert.match(await p.locator('#catalogStatus').textContent(),/符合條件 0 筆/);
        await atlasSearch.fill('300621');
        await p.locator('#catalogResults .catalog-card').getByText(/升級時間支配者卡片/).waitFor();
        await categories.getByRole('button',{name:'普通卡片',exact:true}).click();
        await atlasSearch.fill('4001');
        await p.getByLabel('插卡部位',{exact:true}).selectOption('鎧甲');
        await p.locator('#catalogResults .catalog-card').getByText('波利卡片',{exact:true}).waitFor();
        await atlasTab('jobs').click();
        await atlasSearch.fill('小孩劍士');
        assert.match(await p.locator('#catalogStatus').textContent(),/符合條件 0 筆/);
        assert.equal(await atlasTab('jobs').locator('[data-atlas-count]').textContent(),'86');
        await atlasSearch.fill('夜行使');
        await p.locator('#catalogResults [data-job-id="4306"] img').first().waitFor();
        await atlasSearch.fill('冰刃斬');
        await p.getByRole('button',{name:'查看 禁咒魔導士 技能樹'}).click();
        assert.ok(await p.getByRole('img',{name:'禁咒魔導士 職業圖示'}).isVisible());
        assert.match(await p.locator('#atlasSkillTree header p').textContent(),/可用 255 點/);
        const staffSkill=p.getByRole('combobox',{name:'雙手杖使用熟練度 等級',exact:true});
        await staffSkill.selectOption('3');
        await p.locator('#atlasSkillTree [data-job-id="4255"] img').waitFor();
        assert.equal(await staffSkill.inputValue(),'3');
        assert.match(await p.locator('#atlasSkillTree header p').textContent(),/已配 3／255 點 · 可用 252 點/);
        await p.reload({waitUntil:'domcontentloaded'});
        await staffSkill.waitFor();
        assert.equal(await staffSkill.inputValue(),'3');
        await p.getByRole('checkbox',{name:'只看已配點'}).check();
        assert.equal(await p.locator('#atlasSkillTree .atlas-skill').count(),1);
        await p.getByRole('button',{name:'返回職業列表'}).click();
        await atlasTab('equipment').click();
        await atlasSearch.fill('640036');
        const effectFilter=p.locator('#atlasEffectFilter');
        const staffResult=p.locator('#catalogResults .catalog-card').filter({hasText:'魔鬼展翅雙手杖'});
        await staffResult.locator('[data-effect-status="blocked"]').first().waitFor();
        assert.equal(await staffResult.locator('[data-effect-status="applied"]').count(),0);
        await effectFilter.selectOption('applied');
        assert.equal(await staffResult.count(),0);
        await effectFilter.selectOption('blocked');
        await staffResult.locator('button[data-action="equipment"]').click();
        const staffDetail=p.locator('#catalogDialogContent [data-effect-detail="640036"]');
        assert.match(await staffDetail.textContent(),/條件未達.*靈魂連擊傷害 \+5%/);
        await p.locator('#catalogDialogClose').click();
        await effectFilter.selectOption('');
        await atlasSearch.fill('400106');
        await p.locator('#atlasSetsOnly').check();
        await p.locator('#catalogResults button[data-action="equipment"]').first().click();
        const hatDetail=p.locator('#catalogDialogContent [data-effect-detail="400106"]');
        assert.match(await hatDetail.textContent(),/套裝.*冰晶武器.*尚未組成套裝.*武器精煉每 \+3/);
        assert.doesNotMatch(await hatDetail.textContent(),/技能後延遲 -8%/);
        await p.locator('#catalogDialogClose').click();
        await p.locator('#atlasSetsOnly').uncheck();
        await atlasSearch.fill('640036');
        await categories.getByRole('button',{name:'武器',exact:true}).click();
        const weaponType=p.getByLabel('武器類型',{exact:true});
        await weaponType.selectOption('單手杖');
        assert.match(await p.locator('#catalogStatus').textContent(),/符合條件 0 筆/);
        await weaponType.selectOption('雙手杖');
        await p.locator('#catalogResults .catalog-card').getByText(/魔鬼展翅雙手杖/).waitFor();
        const wearOptions=await p.getByLabel('我的職業',{exact:true}).locator('option').allTextContents();
        assert.equal(wearOptions.length,87);
        assert.ok(wearOptions.includes('禁咒魔導士'));
        assert.ok(!wearOptions.some(name=>name.includes('小孩')));
        await p.locator('#atlasWearLevel').fill('214');
        await p.locator('#atlasWearLevel').press('Tab');
        await p.waitForFunction(()=>document.getElementById('catalogStatus').textContent.includes('符合條件 0 筆'));
        await p.locator('#atlasWearLevel').fill('215');
        await p.locator('#atlasWearLevel').press('Tab');
        await p.locator('button[data-action="equipment"]').first().waitFor();
        await p.getByRole('button',{name:'圖示',exact:true}).click();
        assert.equal(await p.locator('#catalogResults').getAttribute('data-atlas-view'),'grid');
      }
      if(url==='catalog.html'||url==='collection.html'){
        assert.equal(await p.locator('#charCalcLevel').count(),0);
        assert.equal(await p.locator('#characterCalcDetails a').getAttribute('href'),'skills.html#characterCalcDetails');
        assert.equal(await p.getByRole('link',{name:'怪物圖鑑',exact:true}).count(),0);
        assert.equal(await p.locator('#catalogTabEquipment').count(),0);
        if(url==='collection.html'){
          const guild=p.locator('#guild');
          await guild.locator('#guildToggle').click();
          await guild.locator('[data-select=all]').click();
          await guild.locator('#guildDuck').click();
          assert.equal(await guild.locator('input:checked').count(),10);
          assert.equal(await guild.locator('.guild-count').textContent(),'30 / 42');
          await guild.locator('#guildUndo').click();
          for(const [group,count] of [['gem',22],['card',13],['gear',7]]){
            await guild.locator('[data-group='+group+']').click();
            assert.equal(await guild.locator('input:checked').count(),count);
            await guild.locator('[data-select=clear]').click();
          }
          assert.equal(await guild.locator('.guild-count').textContent(),'0 / 42');
          await guild.locator('#guildToggle').click();
        }
        assert.equal(await p.locator('#catalogTabSpecial').getAttribute('aria-selected'),'true');
        assert.ok(await p.locator('.catalog-save-note').isVisible(),'inline save reminder missing');
        await p.locator('#catalogTabCollection').click();
        const ref=await p.evaluate(()=>{
          const lookup=window.StarroReferenceLookup;
          const info=lookup?.details('破壞斧[2]')||{};
          return {count:Object.keys(window.StarroReferenceIndex?.items||{}).length,
                  id:info.itemId,image:info.image,sources:info.sources||[]};
        });
        assert.ok(ref.count>=1400,'public reference encyclopedia not loaded');
        assert.equal(ref.id,'1341','item name to ID mapping failed');
        assert.ok(ref.image.endsWith('/item-icons/1341.png'),'public icon URL missing');
        assert.ok(ref.sources.some(s=>s.includes('狙擊轉蛋')),'named gacha source not loaded');
        await p.locator('.catalog-card').first().waitFor({timeout:10000});
        assert.ok((await p.locator('.catalog-card').count())>=20,'collection gallery cards missing');
        assert.ok(await p.locator('#catalogTabAll').isVisible(),'unified search mode missing');
        const reference=await p.evaluate(()=>window.StarroReferenceItems);
        assert.ok(reference&&Object.keys(reference).length>=700,'referenced item metadata not loaded');
        assert.ok(reference['翡翠戒指[1]']?.itemId==='28573','reference item id mismatch');
        assert.equal(await p.locator('#catalogSlots input[type="checkbox"]').count(),12,'compact categories missing');
        await p.locator('#catalogSlotMenu summary').click();
        await p.locator('#catalogSlots input[value="飾品"]').check();
        assert.ok((await p.locator('#catalogSlotLabel').textContent()).includes('飾品'),'checkbox selection not reflected');
        await p.locator('#catalogReset').click();
        assert.equal(await p.locator('#catalogSlots input:checked').count(),0,'reset filters failed');
        await p.locator('#catalogSearch').fill('網路測試裝備名稱');
        const onlineHref=await p.locator('#catalogOnlineSearch').getAttribute('href');
        assert.ok(onlineHref?.includes('google.com/search')&&onlineHref.includes(encodeURIComponent('網路測試裝備名稱')),'external fallback search did not encode item name');
        await p.locator('#catalogReset').click();
        assert.ok(await p.locator('#catalogGroups input[value="特殊收藏"]').count()===1,'Special Collection category missing');
        await p.locator('#catalogSearch').fill('翡翠LT收藏組合');
        assert.ok((await p.locator('.catalog-card').count())>=1,'catalog search did not return existing collection');
        await p.locator('.catalog-card input[data-pick-key]').first().check();
        assert.ok((await p.locator('.catalog-selected-sources').textContent()).includes('所需道具與已登錄來源'),'selected catalog item-source panel missing');
        const inheritedPanel=await p.locator('.catalog-selected-sources').first().textContent();
        assert.ok(inheritedPanel.includes('翡翠戒指[1]')&&inheritedPanel.includes('改造升級'),
          'LT item did not inherit verified original gacha source with conversion note');
        const atlasName=await p.evaluate(()=>window.StarroEquipmentEnrichment.findBase('月全蝕魔力外袍-LT[1]',Object.values(window.StarroReferenceIndex?.items||{}).map(x=>x.name)));
        assert.equal(atlasName?.replace(/\s+/g,''),'月全蝕魔力外袍[1]','indexed source base missing for LT');

        // Contrast regression: source summaries must be legible on light collection cards,
        // including iPhone-sized layouts. WCAG AA for small body text is >= 4.5:1.
        const sourceContrast=await p.locator('.catalog-selected-sources .catalog-source-line small').first().evaluate(el=>{
          const panel=el.closest('.catalog-selected-sources');
          const rgb=str=>(str.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
          const luminance=str=>{
            const [r,g,b]=rgb(str).map(c=>{const v=c/255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4});
            return 0.2126*r+0.7152*g+0.0722*b;
          };
          const fg=luminance(getComputedStyle(el).color);
          const bg=luminance(getComputedStyle(panel).backgroundColor);
          return (Math.max(fg,bg)+0.05)/(Math.min(fg,bg)+0.05);
        });
        assert.ok(sourceContrast>=4.5,'collection source summary too faint: '+sourceContrast.toFixed(2)+':1');
        const sourceItemColor=await p.locator('.catalog-selected-sources .catalog-source-line button > span').first().evaluate(el=>getComputedStyle(el).color);
        assert.ok(/^rgb\(3[0-9], 6[0-9], 8[0-9]\)$/.test(sourceItemColor)||sourceItemColor==='rgb(38, 63, 83)','source item name should be dark and readable');

        await p.locator('.catalog-source-line button').first().click();
        assert.ok(await p.locator('#catalogDialog').isVisible(),'source item detail dialog missing');
        assert.ok((await p.locator('#catalogDialogContent').textContent()).includes('已登錄取得來源'));
        assert.ok(await p.locator('#catalogDialogContent .starro-online-lookup').count()>=1,'online item research entry missing');
        assert.ok(await p.locator('#catalogDialogContent a[href*="divine-pride.net/database/item"]').count()>=1,'Divine Pride lookup missing');
        await p.locator('#catalogDialogClose').click();
        await p.locator('button[data-action="collection"]').first().click();
        assert.ok(await p.locator('#catalogDialog').isVisible(),'collection detail missing');
        assert.ok(await p.locator('.catalog-equipment-row').count()>=1,'required equipment links missing');
        await p.locator('.catalog-equipment-row').first().click();
        assert.ok((await p.locator('#catalogDialogContent').textContent()).includes('被哪些收藏需要'),'reverse collection links missing');
        await p.locator('#catalogDialogClose').click();
        await p.locator('#catalogTabAll').click();
        await p.locator('#catalogSearch').fill('翡翠戒指-LT[1]');
        assert.ok(await p.locator('#catalogResults button[data-action="equipment"]').count()>=1,'unified search did not include equipment');
        assert.ok(await p.locator('#catalogResults button[data-action="collection"]').count()>=1,'unified search did not include related collection');
        await p.locator('#catalogReset').click();
        await p.getByRole('tab',{name:/轉蛋道具/}).click();
        assert.match(await p.locator('#catalogStatus').textContent(),/符合條件 280 筆/);
        assert.deepEqual(await p.locator('#catalogViewSwitch button:visible').allTextContents(),['依獎品','5 換 1']);
        await p.getByRole('button',{name:'🔴紅利轉蛋與XR'}).click();
        assert.match(await p.locator('#catalogStatus').textContent(),/符合條件 99 筆/);
        assert.ok(await p.getByRole('button',{name:'所有紅利轉蛋與XR',exact:true}).isVisible());
        const poolNames=p.locator('#catalogResults .catalog-card__name');
        assert.equal(await poolNames.first().textContent(),'紅利轉蛋（1）');
        assert.equal(await poolNames.nth(9).textContent(),'紅利轉蛋（10）');
        await p.locator('#catalogNext').click();
        assert.equal(await poolNames.first().textContent(),'紅利轉蛋（37）');
        assert.equal(await poolNames.nth(27).textContent(),'紅利轉蛋-XR（1）');
        await p.locator('#catalogRedFilter').selectOption('bonus');
        assert.match(await p.locator('#catalogStatus').textContent(),/符合條件 63 筆/);
        assert.equal(await poolNames.first().textContent(),'紅利轉蛋（1）');
        await p.locator('#catalogSearch').fill('62176');
        await verifyGachaCover(p,'#catalogResults .catalog-cover img','62176');
        await p.locator('#catalogReset').click();
        await p.locator('#catalogRedFilter').selectOption('xr');
        assert.match(await p.locator('#catalogStatus').textContent(),/符合條件 36 筆/);
        assert.equal(await poolNames.first().textContent(),'紅利轉蛋-XR（1）');
        assert.equal(await poolNames.last().textContent(),'紅利轉蛋-XR（36）');
        await p.locator('#catalogSearch').fill('62212');
        await verifyGachaCover(p,'#catalogResults .catalog-cover img','62212');
        await p.getByRole('button',{name:'查看獎品'}).click();
        await verifyGachaCover(p,'#catalogDialog .catalog-detail-head img','62212');
        assert.equal(await p.locator('#catalogDialogContent button[data-equipment-name]').count(),23);
        assert.ok(await p.locator('#catalogDialogContent').getByText('XR 獎',{exact:true}).isVisible());
        assert.ok(await p.locator('#catalogDialogContent').getByText('UR 獎',{exact:true}).first().isVisible());
        await p.locator('#catalogDialogClose').click();
        await p.locator('#catalogReset').click();
        await p.locator('#catalogGachaChannel [data-channel="shop"]').click();
        assert.match(await p.locator('#catalogStatus').textContent(),/符合條件 280 筆/);
        assert.ok(await p.locator('#catalogNext').isEnabled());
        await p.locator('#catalogSearch').fill('62397');
        await verifyGachaCover(p,'#catalogResults .catalog-cover img','62397');
        await p.getByRole('button',{name:'查看獎品'}).click();
        await verifyGachaCover(p,'#catalogDialog .catalog-detail-head img','62397');
        const prizeGroups=p.locator('#catalogDialogContent .catalog-prize-tier');
        assert.deepEqual(await prizeGroups.locator('h4').allTextContents(),['SSS 獎','SS 獎']);
        const columns=await prizeGroups.first().locator('.catalog-equipment-list').evaluate(
          grid=>getComputedStyle(grid).gridTemplateColumns.split(' ').length);
        assert.equal(columns,mode==='mobile'?1:2);
        assert.ok(await prizeGroups.filter({has:p.getByRole('heading',{name:'SS 獎',exact:true})})
          .getByRole('button',{name:/奇蹟的藍玫瑰/}).isVisible());
        await p.locator('#catalogDialogClose').click();
        await p.locator('#catalogSearch').fill('62416');
        await p.getByRole('button',{name:'查看獎品'}).click();
        assert.ok(await prizeGroups.filter({has:p.getByRole('heading',{name:'SSS 獎',exact:true})})
          .getByRole('button',{name:/奇蹟的藍玫瑰/}).isVisible());
        await p.locator('#catalogDialogClose').click();

        await p.locator('#catalogViewSwitch [data-view="items"]').click();
        await p.locator('#catalogSearch').fill('62397');
        assert.ok(await p.locator('#catalogResults article').filter({hasText:'奇蹟的藍玫瑰'}).isVisible());
        await p.locator('#catalogRankMenu summary').click();
        await p.locator('#catalogRankOptions input[value="SSS"]').check();
        assert.equal(await p.locator('#catalogResults article').filter({hasText:'奇蹟的藍玫瑰'}).count(),0);
        await p.locator('#catalogReset').click();
        assert.equal(await p.locator('#catalogRankOptions input:checked').count(),0);

        await p.locator('#catalogViewSwitch [data-view="exchange"]').click();
        assert.ok(await p.locator('#catalogExchange').isVisible());
        assert.ok(await p.locator('#catalogResults').isHidden());
        const routeSummary=p.getByText('查看製作路線（18 筆）',{exact:true});
        assert.ok(await routeSummary.isVisible());
        assert.ok(await p.locator('#exchangeRoutes').isHidden());
        assert.ok(await p.locator('#exchangeResult').isVisible());
        await routeSummary.click();
        assert.equal(await p.locator('#exchangeRoutes > details:visible').count(),18);
        await routeSummary.click();
        assert.ok(await p.locator('#exchangeRoutes').isHidden());
        assert.equal(await p.locator('#exchangeInput option').count(),19);
        assert.equal(await p.locator('#exchangeTarget option').count(),13);
        await p.locator('#exchangeInputList summary').click();
        assert.ok(await p.getByText('達納托斯的寶箱（60604 · 魔劍副本）',{exact:true}).last().isVisible());
        assert.ok(await p.getByText('基米的胸針[1]（32237）',{exact:true}).last().isVisible());
        await p.locator('#exchangeBossSources summary').click();
        assert.match(await p.locator('#exchangeBossList').textContent(),/R001-Bestia的寶箱（60777）.*暗紫之翼.*光芒轉蛋（\d+ · SSS 獎）/);
        assert.match(await p.locator('#exchangeBossList').textContent(),/封印的鎖鏈 \[1\].*不可換此寶箱/);
        await p.locator('#exchangePlannerSettings summary').click();
        await p.locator('#exchangeInput').selectOption('32237');
        await p.locator('#exchangeQuantity').fill('12');
        await p.locator('#exchangeSetStock').click();
        assert.match(await p.locator('#exchangeResult').textContent(),/基米的胸針\[1\] × 5 → 曙光之心 × 1（製作 0 批＋兌換 1 次）/);
        assert.match(await p.locator('[data-route-id="32237"]').textContent(),/剩餘 2 個/);

        await p.locator('#exchangeTarget').selectOption('custom');
        await p.locator('#exchangeCustom').fill('<測試材料>');
        await p.locator('#exchangeInventory').fill('測試纖維 | 18');
        await p.locator('#exchangeRecipes').fill('測試布片 | 2 | 測試纖維 | 3\n19019 | 1 | 測試布片 | 2');
        await p.locator('#exchangeCalculate').click();
        assert.match(await p.locator('#exchangeResult').textContent(),/精靈王冠 × 5 → <測試材料> × 1（製作 10 批＋兌換 1 次）/);
        const crown=p.locator('[data-route-id="19019"]');
        assert.match(await crown.locator('summary').textContent(),/可製作 6 · 可換 1/);
        assert.match(await crown.locator('ol').textContent(),/製作 測試布片.*使用 測試纖維 × 15.*製作 精靈王冠/);
        await p.locator('#exchangeGoalCount').fill('2');
        await p.locator('#exchangeCalculate').click();
        assert.match(await p.locator('#exchangeResult').textContent(),/需同一投入道具 10 個/);
        assert.match(await crown.textContent(),/還缺 測試纖維 × 12/);
        await p.locator('#exchangeGoalCount').fill('1');
        await p.locator('#exchangeInventory').fill('100547 | 25');
        await p.locator('#exchangeRecipes').fill('');
        await p.locator('#exchangeTarget').selectOption('60480');
        await p.locator('#exchangeCalculate').click();
        assert.match(await p.locator('#exchangeResult').textContent(),/思念者斗篷 × 5 → 影子猛瑪箱 × 1（製作 0 批＋兌換 6 次）/);
        const ladder=p.locator('#exchangeLadder');
        assert.ok(await ladder.isVisible());
        assert.ok(await p.locator('#exchangeRoutes').isHidden());
        assert.match(await ladder.locator('li').first().textContent(),/生體研究頭飾箱 × 25 → 思念者斗篷 × 5.*需兌換 5 次/);
        assert.match(await ladder.locator('li').last().textContent(),/思念者斗篷 × 5 → 影子猛瑪箱 × 1.*需兌換 1 次/);
        assert.match(await p.locator('[data-route-id="480024"] ol').textContent(),
          /兌換 思念者斗篷 × 5.*使用 生體研究頭飾箱 × 25.*兌換 影子猛瑪箱 × 1/);
        await p.locator('#exchangeInventory').fill('100547 | 14\n480024 | 2');
        await p.locator('#exchangeCalculate').click();
        assert.match(await ladder.locator('li').first().textContent(),/生體研究頭飾箱 × 15 → 思念者斗篷 × 3.*使用庫存 14／14/);
        assert.match(await ladder.locator('li').last().textContent(),/使用庫存 2／2 · 前階需補 3/);
        assert.match(await ladder.textContent(),/需補齊 生體研究頭飾箱 × 1/);
        await p.locator('#exchangeInventory').fill('480024 | 5');
        await p.locator('#exchangeCalculate').click();
        assert.match(await ladder.locator('li').first().textContent(),/這階可跳過/);
        await p.locator('#exchangeGachaSources summary').click();
        assert.equal(await p.locator('#exchangeGachaList > li').count(),144);
        await p.locator('#exchangeXrSources summary').click();
        assert.equal(await p.locator('#exchangeXrList > li').count(),24);

        await p.locator('#exchangeTarget').selectOption('伊美樂心臟能量石');
        assert.match(await ladder.textContent(),/僅透過轉蛋取得。伊美樂心臟能量碎片無法加工成能量石。.*普通轉蛋（7 池）/);
        assert.ok(await p.locator('#exchangeRouteList').isHidden());
        await p.locator('#exchangeTarget').selectOption('曙光之心');
        assert.match(await ladder.textContent(),/曙光之心（1001413）.*投入道具 待確認 · 數量待確認.*兌換順序 待確認/);
        await ladder.getByText('普通轉蛋（12 池）',{exact:true}).click();
        const shortcut=ladder.locator('a[href*="pool=62432"]');
        assert.ok(await shortcut.isVisible());
        const sourcePage=await ctx.newPage();
        try{
          await sourcePage.goto(new URL(await shortcut.getAttribute('href'),p.url()).href);
          assert.ok(await sourcePage.locator('#catalogDialog').isVisible());
          assert.match(await sourcePage.locator('#catalogDialogContent').textContent(),/62432.*曙光之心/);
          await sourcePage.goto(base+'/collection.html?tab=gacha&view=pools&channel=xr&pool=62212');
          assert.ok(await sourcePage.locator('#catalogDialog').isVisible());
          assert.match(await sourcePage.locator('#catalogDialogContent').textContent(),/紅利轉蛋-XR（36）.*62212/);
          await sourcePage.getByRole('button',{name:/影子清澈神盾/}).click();
          const registered=sourcePage.locator('.catalog-detail-section').filter({
            has:sourcePage.getByRole('heading',{name:'已登錄取得來源',exact:true})
          });
          for(const [name,channel,id] of [['格蕾西亞轉蛋','shop','62435'],['清澈轉蛋','shop','62406'],
            ['紅利轉蛋-XR（2）','xr','62178'],['紅利轉蛋-XR（36）','xr','62212']]){
            assert.match(await registered.getByRole('link',{name,exact:true}).getAttribute('href'),
              new RegExp('channel='+channel+'&pool='+id+'#catalogResults$'));
          }
          await registered.getByRole('link',{name:'清澈轉蛋',exact:true}).click();
          await sourcePage.waitForURL('**/*pool=62406*');
          await sourcePage.locator('#catalogDialog').waitFor();
          assert.match(await sourcePage.locator('#catalogDialogTitle').textContent(),/^清澈轉蛋$/);
        }finally{await sourcePage.close();}
        await p.locator('#exchangeInventory').fill('測試波士箱 | 5');
        await p.locator('#exchangeRecipes').fill('1001413 | 1 | 測試波士箱 | 5');
        await p.locator('#exchangeCalculate').click();
        assert.match(await p.locator('#exchangeResult').textContent(),/依自填配方，可取得 曙光之心 × 1/);
        assert.match(await p.locator('[data-route-id="1001413"] ol').textContent(),/製作 曙光之心 × 1.*使用 測試波士箱 × 5/);

        await p.locator('#catalogViewSwitch [data-view="items"]').click();
        await p.locator('#catalogSearch').fill('紅利轉蛋');
        assert.equal(await p.locator('#catalogResults article').count(),0);
        await p.evaluate(()=>{
          const cfg=window.StarroConfig.all();
          cfg.features.catalog.gachaPools=[
            {key:'test-pool',name:'商城測試轉蛋',type:'商城轉蛋',id:'SHOP-TEST',items:[{name:'翡翠戒指-LT[1]',rate:'1%',image:''}]},
            {key:'bonus-pool',name:'紅利測試轉蛋',type:'紅利轉蛋',id:'BONUS-TEST',items:[{name:'紅利測試獎品'}]}
          ];
          window.StarroConfig.replace(cfg);
        });
        await p.locator('#catalogSearch').fill('BONUS-TEST');
        assert.equal(await p.locator('#catalogResults article').count(),0);
        await p.locator('#catalogSearch').fill('SHOP-TEST');
        const manualPrize=p.locator('#catalogResults article').filter({hasText:'翡翠戒指-LT[1]'});
        await manualPrize.getByRole('button',{name:'查看來源'}).click();
        assert.ok((await p.locator('#catalogDialog').isVisible()),'detail dialog did not open');
        await p.locator('#catalogDialogClose').click();
        await p.getByRole('button',{name:'🥚普通轉蛋',exact:true}).click();
        assert.ok((await p.locator('#catalogResults').textContent()).includes('商城測試轉蛋'));
        await p.locator('button[data-action="pool"]').first().click();
        assert.ok(await p.locator('#catalogDialogContent button[data-equipment-name]').count()>=1,'Gacha prize buttons missing');
        await p.locator('#catalogDialogContent button[data-equipment-name]').first().click();
        assert.ok((await p.locator('#catalogDialogContent').textContent()).includes('裝備詳細資料'),'Gacha prize did not open equipment detail');
        await p.locator('#catalogDialogClose').click();
        const legacyName=await p.evaluate(()=>{
          const it=ITEMS.find(x=>x.group==='特殊收藏');
          localStorage.setItem('starro_collection_selected',JSON.stringify(['JRO收藏|'+it.row+'|'+it.name]));
          return it.name;
        });
        await p.reload({waitUntil:'domcontentloaded'});
        await p.locator('#catalogTabSpecial').click();
        assert.equal(await p.locator('#catalogTabSpecial').getAttribute('aria-selected'),'true');
        assert.equal(await p.locator('#catalogGroupMenu').isVisible(),false);
        assert.ok(await p.locator('#catalogResults .catalog-card').count()>0);
        assert.ok((await p.locator('#catalogResults .catalog-card').allTextContents()).every(t=>t.includes('特殊收藏')),'special shortcut must show special collections only');
        await p.locator('#catalogSearch').fill(legacyName);
        assert.equal(await p.locator('#catalogResults input[data-pick-key]:checked').count(),1,'Legacy Special collection progress missing in gallery');
        assert.ok((await p.locator('#catalogResults').textContent()).includes('特殊收藏'),'Special collection display name missing');
        assert.equal(await p.locator('#simSelected').textContent(),'1');
        assert.equal(await p.locator('#simSpecial').textContent(),'5 / 800');
        await p.locator('#catalogResults input[data-pick-key]:checked').click();
        assert.equal(await p.locator('#simSelected').textContent(),'0');
        await p.locator('#catalogSearch').fill('');
        await p.locator('#catalogTabCollection').click();
        assert.ok(await p.locator('#simSelectAll').isDisabled(),'Unfiltered select-all must be disabled');
        assert.ok(await p.locator('#catalogGroupMenu').isHidden());
        assert.ok((await p.locator('#catalogResults input[data-pick-key]').evaluateAll(
          nodes=>nodes.map(node=>node.dataset.pickKey)
        )).every(key=>key.startsWith('普通收藏|')));
        const ordinary=await p.locator('#catalogResults input[data-pick-key]').first().getAttribute('data-pick-key');
        await p.locator('#catalogResults input[data-pick-key]').first().click();
        assert.equal(await p.locator('#simSelected').textContent(),'1');
        await p.locator('#catalogTabSpecial').click();
        const expected=await p.evaluate(()=>ITEMS.filter(StarroCollectionCapture.category).map(x=>x.group+'|'+x.row+'|'+x.name));
        assert.equal(await p.locator('[data-special-kind="all"] span').textContent(),'0/192');
        await p.locator('[data-special-kind="equipment"]').click();
        assert.equal(await p.locator('[data-special-kind="equipment"] span').textContent(),'0/100');
        assert.ok((await p.locator('#catalogResults input[data-pick-key]').evaluateAll(
          nodes=>nodes.map(node=>node.dataset.pickKey)
        )).every(key=>expected.slice(0,100).includes(key)));
        await p.locator('[data-special-kind="card"]').click();
        assert.equal(await p.locator('[data-special-kind="card"] span').textContent(),'0/92');
        await p.locator('[data-special-kind="all"]').click();
        await p.locator('#catalogScreenshotImport summary').click();
        const screenshot=await p.evaluate(()=>{
          const canvas=document.createElement('canvas');
          canvas.width=320;
          canvas.height=90;
          const ctx=canvas.getContext('2d');
          for(const [y,color] of [[15,'#a8d46e'],[40,'#db6565'],[65,'#a8d46e']]){
            ctx.beginPath();
            ctx.fillStyle=color;
            ctx.arc(24,y,5,0,2*Math.PI);
            ctx.fill();
          }
          const item=ITEMS.find(item=>StarroCollectionCapture.category(item)==='card');
          window.collectionFixtureRows=[item,item];
          window.Tesseract={
            PSM:{SPARSE_TEXT:'11'},
            async createWorker(){
              return {
                async setParameters(){},
                async recognize(image,options,output){
                  const band=2*74+16;
                  if(image.height!==2*band||!output.blocks)throw Error('Only the two completed rows in each column may be sent to OCR');
                  const lines=window.collectionFixtureRows.flatMap(({name,effect},i)=>
                    [[name,0],[effect,band]].map(([text,offset])=>{
                      const y0=offset+i*74+10;
                      return {text,bbox:{y0,y1:y0+35}};
                    }));
                  return {data:{blocks:[{paragraphs:[{lines}]}]}};
                },
                async terminate(){}
              };
            }
          };
          return canvas.toDataURL().split(',')[1];
        });
        await p.locator('#captureFiles').setInputFiles([
          {name:'preview.png',mimeType:'image/png',buffer:Buffer.from(screenshot,'base64')},
          {name:'preview.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({
            type:'starro-special-collection-capture',version:1,selected:[expected[0],expected[0]]
          }))}
        ]);
        await p.locator('#captureStatus').filter({hasText:'可加入 2 組'}).waitFor();
        assert.equal(await p.locator('#simSelected').textContent(),'1','preview must leave progress unchanged');

        await p.locator('#catalogTabCollection').click();
        assert.ok(await p.locator('#catalogScreenshotImport').isVisible());
        assert.match(await p.locator('#captureInstructions').textContent(),/普通收藏/);
        assert.equal(await p.locator('#captureMatches input').count(),0,'special preview must not appear in ordinary collections');
        const ordinaryTarget=await p.evaluate(({existing,data})=>{
          const {keyOf}=window.StarroCollectionSimulation;
          const item=ITEMS.find(item=>item.group==='普通收藏'&&item.name==='王冠組合'&&keyOf(item)!==existing);
          const foreign=ITEMS.find(item=>StarroCollectionCapture.category(item)==='card');
          window.collectionFixtureRows=[{name:'王寇組合',effect:item.effect},foreign];
          const bytes=Uint8Array.from(atob(data),char=>char.charCodeAt(0));
          const clipboardData=new DataTransfer();
          clipboardData.items.add(new File([bytes],'preview.png',{type:'image/png'}));
          document.querySelector('.catalog-capture__paste').dispatchEvent(new ClipboardEvent('paste',{
            bubbles:true,cancelable:true,clipboardData
          }));
          return keyOf(item);
        },{existing:ordinary,data:screenshot});
        await p.locator('#captureStatus').filter({hasText:'可加入 1 組'}).waitFor();
        assert.deepEqual(await p.locator('#captureMatches input:checked').evaluateAll(nodes=>nodes.map(node=>node.value)),[ordinaryTarget]);
        assert.equal(await p.locator('#simSelected').textContent(),'1');
        await p.locator('#captureApply').click();
        assert.match(await p.locator('#captureStatus').textContent(),/已加入 1 組普通收藏/);
        assert.equal(await p.locator('#simSelected').textContent(),'2');

        await p.locator('#catalogTabSpecial').click();
        assert.equal(await p.locator('#captureMatches input:checked').count(),2,'special preview must survive switching tabs');
        await p.locator('#captureApply').click();
        assert.equal(await p.locator('[data-special-kind="all"] span').textContent(),'2/192');
        assert.equal(await p.locator('[data-special-kind="equipment"] span').textContent(),'1/100');
        assert.equal(await p.locator('[data-special-kind="card"] span').textContent(),'1/92');
        assert.equal(await p.locator('#simSelected').textContent(),'4');
        p.once('dialog',d=>d.accept());
        await p.locator('#simClearFiltered').click();
        await p.locator('#catalogScreenshotImport summary').click();
        p.once('dialog',d=>d.accept());
        await p.locator('#simSelectAll').click();
        const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('starro_collection_selected')));
        assert.ok(saved.includes(ordinary),'existing ordinary selection must be preserved');
        assert.ok(saved.includes(ordinaryTarget),'ordinary screenshot import must be preserved');
        assert.ok(expected.every(k=>saved.includes(k)),'special selection must include all pages');
        assert.ok(saved.every(k=>[ordinary,ordinaryTarget].includes(k)||k.startsWith('特殊收藏|')),'selection must not affect unrelated collections');
        assert.ok(await p.locator('#simSelectAll').isDisabled());
        p.once('dialog',d=>d.accept());
        await p.locator('#simClearFiltered').click();
        assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('starro_collection_selected'))),[ordinary,ordinaryTarget]);
        assert.ok(await p.locator('#simClearFiltered').isDisabled());
        p.once('dialog',d=>d.accept());
        await p.locator('#simClearAll').click();
        assert.equal(await p.locator('#simSelected').textContent(),'0');
        await p.locator('summary').filter({hasText:'收藏保存與匯出'}).click();
        assert.ok(await p.locator('#collectionGoogleLogin').count());
        await p.locator('#catalogTabCollection').click();
        await p.locator('#catalogResults input[data-pick-key]').first().click();
        const rate=(100/Number((await p.locator('#simTotal').textContent()).replaceAll(',',''))).toFixed(2)+'%';
        assert.equal(await p.locator('#simRate').textContent(),rate);
        const originalStats=await p.locator('#simStats').textContent();
        for(const [button,extension] of [['simExportExcel','.xlsx'],['simExportBackup','.json']]){
          const downloading=p.waitForEvent('download');
          await p.locator('#'+button).click();
          const download=await downloading;
          const filename=download.suggestedFilename();
          assert.ok(filename.endsWith(extension));
          const buffer=fs.readFileSync(await download.path());
          p.once('dialog',d=>d.accept());
          await p.locator('#simClearAll').click();
          assert.equal(await p.locator('#simSelected').textContent(),'0');
          p.once('dialog',d=>d.accept());
          await p.locator('#simBackupFile').setInputFiles({name:filename,mimeType:'application/octet-stream',buffer});
          await p.getByText('已還原 1 項本機收藏', {exact:false}).waitFor();
          assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('starro_collection_selected'))),[ordinary]);
          assert.equal(await p.locator('#simStats').textContent(),originalStats);
        }
        await p.locator('#simBackupFile').setInputFiles({
          name:'invalid.json',mimeType:'application/json',
          buffer:Buffer.from(JSON.stringify({selected:[ordinary,'不存在的收藏']}))
        });
        await p.getByText('有 1 項收藏未對應', {exact:false}).waitFor();
        assert.equal(await p.locator('#simSelected').textContent(),'1');

        await p.locator('#catalogTabSpecial').click();
        const usage=p.getByLabel('收藏用途',{exact:true});
        const distance=p.getByLabel('物理距離',{exact:true});
        assert.deepEqual(await usage.locator('option').evaluateAll(options=>options.map(option=>option.value)),
          ['','cooldown','physical','magic','common']);
        assert.equal(await p.locator('#catalogCollectionUsageTitle').textContent(),'特殊收藏用途');
        await usage.selectOption('physical');
        await p.locator('#catalogSearch').fill('傳奇榮光');
        await distance.selectOption('melee');
        assert.equal(await p.locator('#catalogResults input[data-pick-key]').count(),0);
        await distance.selectOption('ranged');
        assert.equal(await p.locator('#catalogResults input[data-pick-key]').count(),1);
        await p.getByRole('button',{name:/勾選全部遠距物理/}).click();
        const readSelection=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('starro_collection_selected')));
        const physics=await readSelection();
        assert.ok(physics.includes(ordinary));
        assert.ok(physics.includes('特殊收藏|6|傳奇榮光'));
        assert.ok(!physics.includes('特殊收藏|52|動力機械之力'));
        assert.ok(!physics.includes('特殊收藏|72|吸血鬼的火花'));
        assert.ok(!physics.includes('特殊收藏|124|古代塔奧群組合'));
        assert.ok(!physics.includes('特殊收藏|175|封印MVP組合(2)'));
        await usage.selectOption('cooldown');
        await p.locator('#catalogSearch').fill('侵蝕世界的詛咒');
        assert.equal(await p.locator('#catalogResults input[data-pick-key]').count(),1);
        await p.getByRole('button',{name:/勾選全部冷卻/}).click();
        assert.ok((await readSelection()).includes('特殊收藏|17|侵蝕世界的詛咒'));
        await p.getByLabel('物理、法系同時勾選通用',{exact:true}).check();
        await p.getByRole('button',{name:/勾選全部法系/}).click();
        const picked=await readSelection();
        assert.ok(picked.includes('特殊收藏|72|吸血鬼的火花'));
        assert.ok(picked.includes('特殊收藏|124|古代塔奧群組合'));
        assert.ok(picked.includes('特殊收藏|175|封印MVP組合(2)'));
        assert.ok(picked.includes('特殊收藏|176|封印MVP組合(3)'));
        assert.ok(picked.includes('特殊收藏|196|墮落天使冰蝸牛組合'));
        assert.ok(!picked.some(key=>key.startsWith('特殊收藏|1001|')));
        assert.match(await p.locator('#simBulkStatus').textContent(),/已勾選 \d+ 項法系與通用收藏/);
        await p.locator('#catalogTabCollection').click();
        assert.equal(await p.locator('#catalogCollectionUsageTitle').textContent(),'普通收藏用途');
        await usage.selectOption('cooldown');
        await p.locator('#catalogSearch').fill('浪潮幽魅套裝');
        assert.equal(await p.locator('#catalogResults input[data-pick-key]').count(),1);
        await p.getByRole('button',{name:/勾選全部冷卻/}).click();
        const additions=(await readSelection()).filter(key=>!picked.includes(key));
        assert.ok(additions.some(key=>key.endsWith('|浪潮幽魅套裝')));
        assert.ok(additions.every(key=>key.startsWith('普通收藏|')));

        await p.locator('#catalogSearch').clear();
        await usage.selectOption('common');
        const commonEffect=p.getByLabel('通用效果',{exact:true});
        assert.equal(await usage.locator('option:checked').textContent(),'通用（774）');
        await commonEffect.selectOption('allStats');
        assert.match(await p.locator('#catalogResults').textContent(),/湖水龍影收藏/);
        await commonEffect.selectOption('criticalDamage');
        assert.match(await p.locator('#catalogResults').textContent(),/進階斗篷-LT組合/);
        await commonEffect.selectOption('generalDamage');
        const beforeCommon=await readSelection();
        const eligible=await p.evaluate(()=>{
          const sim=window.StarroCollectionSimulation;
          return ITEMS.filter(item=>item.group==='普通收藏'&&sim.collectionUsageTags(item).has('common')&&
            sim.collectionCommonEffects(item).has('generalDamage')).map(sim.keyOf);
        });
        assert.ok(eligible.length>36);
        await p.getByRole('button',{name:/勾選全部通用增傷/}).click();
        const selectedCommon=new Set(await readSelection());
        assert.ok(eligible.every(key=>selectedCommon.has(key)));
        assert.ok(beforeCommon.every(key=>selectedCommon.has(key)));
        await p.locator('#catalogSearch').fill('翡翠LT收藏組合');
        const jade=eligible.find(key=>key.endsWith('|翡翠LT收藏組合'));
        p.once('dialog',dialog=>dialog.accept());
        await p.locator('#catalogClearCommon').click();
        const afterJade=new Set(await readSelection());
        assert.ok(!afterJade.has(jade));
        assert.ok(eligible.filter(key=>key!==jade).every(key=>afterJade.has(key)));
        await p.locator('#catalogSearch').clear();
        p.once('dialog',dialog=>dialog.accept());
        await p.locator('#catalogClearCommon').click();
        assert.deepEqual(await readSelection(),beforeCommon.filter(key=>!eligible.includes(key)));
      }
      if(url==='damage.html'){
        const skill=p.getByLabel('技能',{exact:true});
        const job=p.getByLabel('職業',{exact:true});
        const portrait=p.getByRole('img',{name:'禁咒魔導士',exact:true});
        const expectBlank=async()=>{
          for(const id of ['skillMultiplierJob','skillMultiplierName','skillMultiplierOriginal','skillMultiplierBonus',
            'skillMultiplierExtra','damagePresetType','damagePresetStage','damageHeadgearPreset','damageShadowPreset',
            'damageShadowPresetType','damagePetSelection','damagePetEquipment','damageBaseCooldown']){
            assert.equal(await p.locator('#'+id).inputValue(),'',id);
          }
          for(const id of ['damageApplyPreset','damageApplyTunedPreset','damageApplyHeadgearPreset','damageApplyShadowPreset']){
            assert.ok(await p.locator('#'+id).isDisabled(),id);
          }
          assert.ok(await p.locator('#damagePortrait').isHidden());
          for(const id of ['damageApplyPresetStats','damageRecommendConsumables','damageUseResearch']){
            assert.equal(await p.locator('#'+id).isChecked(),false,id);
          }
          assert.ok(await p.locator('#damagePresetTable').isHidden());
          assert.equal(await p.locator('#damagePresetContents li').count(),0);
          assert.equal(await p.locator('#damageAfter').textContent(),'—');
          assert.equal(await p.locator('#damageDropTotal').textContent(),'+0%');
          for(let i=0;i<10;i++)assert.equal(await p.locator('#frontSlot'+i).inputValue(),'');
          for(let i=4;i<10;i++)assert.equal(await p.locator('#backSlot'+i).inputValue(),'');
        };
        await expectBlank();
        {
          const image=p.locator('#damagePortrait');
          const appearance=p.locator('#damageAppearance');
          const expectJob=async(name,id,gender)=>{
            await job.selectOption(name);
            await image.locator('img').waitFor();
            const src=new URL(await image.locator('img').getAttribute('src'));
            assert.equal(src.searchParams.get('job'),String(id));
            assert.equal(src.searchParams.get('gender'),gender);
            assert.equal(src.searchParams.get('frame'),'0');
            assert.equal(await image.getAttribute('data-job-id'),String(id));
          };
          assert.ok(await appearance.isHidden());
          await expectJob('夜行使',4306,'male');
          const oldPose=await image.locator('img').elementHandle();
          await appearance.getByText('女',{exact:true}).click();
          await image.locator('img[src*="gender=female"]').waitFor();
          await oldPose.evaluate(img=>img.dispatchEvent(new Event('error')));
          assert.equal(await image.getAttribute('data-ready'),'true');
          await p.locator('#damageBackTitle').click();
          await image.locator('img[src*="job=4306"]').waitFor();
          await p.locator('#damageFrontTitle').click();
          await expectJob('月影忍者/疾風忍者',4305,'female');
          await appearance.getByText('男',{exact:true}).click();
          await image.locator('img[src*="job=4304"]').waitFor();
          assert.equal(await p.locator('#damageJob').textContent(),'月影忍者');
          await expectJob('樂之舞靈',4264,'female');
          assert.ok(await appearance.isHidden());
          await expectJob('天籟頌者',4263,'male');
          await job.selectOption('阿莉緹亞');
          assert.ok(await p.locator('#damageIllustration').isVisible());
          assert.equal(await image.getAttribute('data-job-id'),'4355');
          for(const gender of ['male','female']){
            await appearance.locator('button[value='+gender+']').click();
            await image.locator('img[src="assets/alitea.webp"]').waitFor();
            assert.equal(await image.getAttribute('data-gender'),gender);
          }
          await appearance.getByText('男',{exact:true}).click();
          await job.selectOption('契靈士');
          assert.ok(await p.locator('#damageIllustration').isHidden());
          await p.locator('#damagePortrait[data-ready=false][data-job-id="4303"]').waitFor();
          assert.equal(await image.locator('img').count(),0);
        }
        await job.selectOption('夜行使');
        await skill.selectOption('圓桌舞蹈');
        const roundLevel=p.locator('#roundTripLevel');
        assert.equal(await roundLevel.inputValue(),'10');
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),'7125');
        assert.match(await p.locator('#roundTripStatus').textContent(),/13 × 13.*2,500%.*7,125%.*撞牆/);
        assert.equal(await p.locator('#damageBaseCooldown').inputValue(),'1');
        assert.equal(await p.locator('#damageAttackRange').inputValue(),'');
        assert.equal(await p.locator('#damageAttackRange option:checked').textContent(),'依技能（遠距離）');
        assert.equal(await p.locator('#damageAttackArea').inputValue(),'area');
        await p.locator('#damageAtk').fill('1000');
        const direct=async()=>Number((await p.locator('#damageBefore').textContent()).replaceAll(',',''));
        await p.locator('#nightPlan').check();
        await p.locator('#nightArmorChoice').selectOption('atk');
        await p.locator('#nightApply').click();
        for(const [id,expected] of Object.entries({frontVariant0:'400549',frontCard1:'65694',frontVariant2:'420270',
          'frontEnchant3-4':'29004','frontEnchant3-3':'67438','frontEnchant3-2':'310685',frontSlot3Affix1Value:'81',
          frontVariant4:'830010','frontEnchant4-3':'66593',frontSlot4Affix5Value:'18',frontCard6:'300675','frontEnchant7-4':'69437',
          frontCard8:'65789','frontEnchant9-2':'312395','frontEnchant9-3':'jro:heroic','frontEnchant9-4':'jro:cri25'}))assert.equal(await p.locator('#'+id).inputValue(),expected,id);
        const nightPanel=p.locator('#nightPanel');
        assert.equal(await p.locator('#damagePlan-level').inputValue(),'251');
        assert.ok(await p.locator('#damageFormulaMode').isHidden());
        assert.ok(await p.locator('#damageDetailedFields').isHidden());
        assert.equal(await p.locator('#damageAtkSum').textContent(),'3,809');
        const autoNight=await direct();
        await p.locator('#damageFormulaMode').evaluate(el=>{el.value='detailed';el.dispatchEvent(new Event('input',{bubbles:true}));});
        assert.equal(await direct(),autoNight);
        await p.locator('#damageFormulaMode').evaluate(el=>{el.value='panel';el.dispatchEvent(new Event('input',{bubbles:true}));});
        await p.locator('#damageAtk').fill('1438');
        await p.locator('#damageAtkRear').fill('2371');
        assert.equal(await direct(),autoNight);
        await p.locator('#damageAtk').clear();
        await p.locator('#damageAtkRear').clear();
        assert.equal(await direct(),autoNight);
        assert.match(await p.locator('#damageHitSummary').textContent(),/× 1 下/);
        assert.match(await nightPanel.textContent(),/1438 ＋ 2371 · P.ATK 288 · POW 211 · CON 87/);
        const nightRank=p.locator('#damageTotalValues [data-bonus-key="rank"]');
        assert.equal(await nightRank.textContent(),'71%');
        {
          const heroic=p.locator('#damageHeroicActive'),pow=p.locator('#damagePowActive');
          const originalSkill=await p.locator('#skillMultiplierOriginal').inputValue();
          const rank=p.locator('#damageTrainingRank'),original=await rank.inputValue();
          const target=value=>rank.evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},value);
          for(const hole of [2,3,4]){
            const listed=await p.locator('#frontEnchant9-'+hole+' option').evaluateAll(list=>list.map(o=>o.value));
            const special=hole===2?['312395']:hole===3?['jro:heroic']:['jro:grudge','jro:cri25'];
            assert.deepEqual(listed,['',...special,...['STR','AGI','VIT','INT','DEX','LUK'].map(key=>'jro:'+key+7)]);
          }
          await target('normal');
          const normal=await direct();
          await heroic.check();
          assert.equal(await direct(),normal);
          await target('boss');
          assert.equal(await nightRank.textContent(),'171%');
          const rankInput=p.locator('#panel-rank');
          const changeRank=v=>rankInput.evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}));},v);
          const previousRank=await rankInput.inputValue();
          await changeRank('5');
          await heroic.uncheck();
          assert.equal(await nightRank.textContent(),"76%");
          await p.locator("#swapSlot9").evaluate(el=>el.click());
          assert.equal(await nightRank.textContent(),"66%");
          assert.ok(await heroic.isDisabled());
          await p.locator("#swapSlot9").evaluate(el=>el.click());
          await heroic.check();
          assert.match(await p.locator('#damageProcStatus').textContent(),/76% → 176%/);
          await changeRank(previousRank);
          const heroicOnly=await direct();
          await pow.check();
          assert.ok(await direct()>heroicOnly);
          assert.match(await nightPanel.textContent(),/1938 ＋ 2371 · P.ATK 321 · POW 311 · CON 87/);
          assert.ok(await p.locator('#damageShoeAwakeningActive').isChecked());
          await heroic.uncheck();
          assert.equal(await nightRank.textContent(),'71%');
          const powOnly=await direct();
          await pow.uncheck();
          assert.ok(await direct()<powOnly && await direct()<heroicOnly);
          await target(original);
          assert.equal(await direct(),autoNight);
          assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),originalSkill);
        }
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/繁星一般 ATK% 不計入傷害/);
        const equippedNight=await direct();
        assert.ok(equippedNight>0);
        for(const index of [3,4,7]){
          const toggle=p.locator('#swapSlot'+index);
          await toggle.evaluate(el=>el.click());
          assert.ok(await direct()<equippedNight);
          await toggle.evaluate(el=>el.click());
          assert.equal(await direct(),equippedNight);
        }
        const checkPanel=async (slot,values)=>{
          await p.locator('#swapSlot'+slot).evaluate(el=>el.click());
          const panel=await nightPanel.textContent();
          assert.deepEqual(panel.match(/\d+/g).map(Number),values,panel);
        };
        await checkPanel(8,[1438,2371,268,211,87]);
        await checkPanel(9,[1438,2315,268,211,87]);
        await checkPanel(7,[1338,1985,250,191,67]);
        await checkPanel(6,[1267,1835,242,186,67]);
        await checkPanel(3,[1210,1271,186,176,57]);
        await checkPanel(2,[1194,1271,186,176,57]);
        await checkPanel(0,[1194,1091,179,176,57]);
        const physicalFormula=p.locator('#physicalFormula');
        assert.match(await physicalFormula.textContent(),/後段 ATK × 1\.5/);
        assert.equal(await p.locator('#damageTotalValues [data-bonus-key=size]').textContent(),'248%');
        await checkPanel(1,[1073,901,171,161,42]);
        assert.equal(await p.locator('#damageTotalValues [data-bonus-key=size]').textContent(),'33%');
        assert.match(await physicalFormula.textContent(),/後段 ATK × 1\.5/);
        const bullet=p.locator('#nightSilverBullet');
        assert.ok(await bullet.isChecked());
        const ammo=p.locator('#damageTotalValues [data-bonus-key=ammoAtk]');
        assert.equal(await ammo.textContent(),'10');
        const withBullet=await direct();
        assert.equal(await p.locator('#gainResult-crate').textContent(),'傷害 0%');
        assert.match(await p.locator('#gainSummary').textContent(),/遠距離傷害/);
        await p.locator('#gain-patk').evaluate(el=>{el.value='100';el.dispatchEvent(new Event('input',{bubbles:true}));});
        assert.match(await p.locator('#gainSummary').textContent(),/最高為P\.ATK/);
        assert.equal(await direct(),withBullet);
        await bullet.evaluate(el=>el.click());
        assert.equal(await ammo.count(),0);
        assert.ok(await direct()<withBullet);
        assert.equal(await p.locator('#damageAtkSum').textContent(),'1,974');
        await bullet.evaluate(el=>el.click());
        assert.equal(await direct(),withBullet);
        await checkPanel(4,[923,0,50,131,11]);
        assert.equal(await ammo.count(),0);
        assert.doesNotMatch(await physicalFormula.textContent(),/銀子彈/);
        await checkPanel(6,[994,150,59,136,11]);
        await checkPanel(7,[1094,473,77,156,31]);
        await p.locator('#nightUndo').click();
        await p.locator('#nightArmorChoice').selectOption('crit');
        await p.locator('#nightApply').click();
        assert.deepEqual(await p.locator('#frontSlot3Affix1,#frontSlot3Affix1Value,#frontSlot3Affix2,#frontSlot3Affix2Value').evaluateAll(els=>els.map(el=>el.value)),['爆擊傷害','19','CRI','14']);
        assert.equal(await p.locator('#damageTotalValues [data-bonus-key=range]').textContent(),'234%');
        assert.equal(await p.locator('#damageTotalValues [data-bonus-key=crit]').textContent(),'170%');
        assert.match(await nightPanel.textContent(),/1438 ＋ 2273 · P.ATK 288 · POW 211 · CON 87/);
        {
          const copper=p.locator('#damageVip-copper'),max=p.locator('#damagePointBuff-61');
          const originalCopper=await copper.isChecked();
          const toggle=control=>control.evaluate(el=>el.click());
          if(!originalCopper)await toggle(copper);
          const bonus=p.locator('#damageTotalValues [data-bonus-key=cardResidual]');
          const card=value=>p.locator('#frontCard9').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},value);
          const original=await direct();
          assert.equal(await bonus.count(),0);
          await toggle(max);
          assert.match(await bonus.textContent(),/39\.8/);
          const equipped=await direct();
          await card('');
          assert.equal(await bonus.count(),0);
          assert.match(await nightPanel.textContent(),/1438 ＋ 2226/);
          const gain=equipped/await direct()-1;
          assert.ok(gain>0.035 && gain<0.038);
          await card('65512');
          assert.equal(await direct(),equipped);
          await toggle(max);
          assert.equal(await direct(),original);
          if(!originalCopper)await toggle(copper);
        }
        await skill.selectOption('夜裡的警惕');
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),'35795.11');
        assert.match(await p.locator('#damageHitSummary').textContent(),/× 7 下/);
        assert.match(await p.locator('#damageBasisLabel').textContent(),/整招/);
        assert.notEqual(await p.locator('#damageDps').textContent(),'—');
        await p.locator('#damageCastCycle').evaluate(el=>{el.value='1';el.dispatchEvent(new Event('input',{bubbles:true}));});
        const sevenHits=Number((await p.locator('#damageDps').textContent()).replaceAll(',',''));
        assert.ok(sevenHits>0);
        await p.locator('#damageHits').evaluate(el=>{el.value='1';el.dispatchEvent(new Event('input',{bubbles:true}));});
        assert.ok(Math.abs(7*Number((await p.locator('#damageDps').textContent()).replaceAll(',',''))-sevenHits)<0.05);
        await p.locator('#damageHits,#damageCastCycle').evaluateAll(els=>els.forEach(el=>{el.value='';el.dispatchEvent(new Event('input',{bubbles:true}));}));
        assert.equal(await p.locator('#damageTotalValues [data-bonus-key=specificSkill]').textContent(),'143%');
        await checkPanel(8,[1438,2273,268,211,87]);
        await checkPanel(9,[1438,2226,268,211,87]);
        await checkPanel(2,[1422,2226,268,211,87]);
        await checkPanel(0,[1422,2046,261,211,87]);
        await checkPanel(1,[1301,1849,253,196,72]);
        await checkPanel(4,[1146,848,132,166,41]);
        await checkPanel(7,[1046,525,114,146,21]);
        await checkPanel(6,[975,375,106,141,21]);
        await p.locator('#nightUndo').click();
        assert.equal(await p.locator('#damageAtk').inputValue(),'1000');
        assert.equal(await p.locator('#frontSlot4').inputValue(),'');
        {
          await p.locator('#nightFull').click();
          const guildToggle=p.locator('#useGuild');
          assert.equal(await guildToggle.isChecked(),false);
          assert.equal(await p.locator('#guildLevel').inputValue(),'100');
          await p.evaluate(()=>localStorage.setItem(GuildCollection.key,JSON.stringify(GuildCollection.items.map(item=>item.id))));
          await guildToggle.check();
          assert.match(await p.locator('#damagePointBuffStatus').textContent(),/／375 點/);
          assert.equal(await p.locator('#damageTotalValues [data-bonus-key=range]').textContent(),'258%');
          await p.locator('#guildBurst').check();
          assert.equal(await p.locator('#damageTotalValues [data-bonus-key=range]').textContent(),'278%');
          await p.locator('#guildBurst').uncheck();
          const guildSource=p.locator('#guildSource');
          await guildSource.selectOption('duck');
          assert.match(await p.locator('#damagePointBuffStatus').textContent(),/／300 點/);
          assert.equal(await p.locator('#damageTotalValues [data-bonus-key=range]').textContent(),'247%');
          await guildSource.selectOption('local');
          assert.equal(await p.locator('#damageTotalValues [data-bonus-key=range]').textContent(),'258%');
          await guildToggle.uncheck();
          await p.evaluate(()=>localStorage.removeItem(GuildCollection.key));
          const calibratedHit=async()=>Number((await p.locator('#damageAfter').getAttribute('title') ||
            await p.locator('#damageAfter').textContent()).replaceAll(',',''));
          const fit=p.locator('#nightNeutral');
          for(const [name,hits,original] of [
            ['圓桌舞蹈',[391938,428280,604707,658960],'6275'],
            ['夜裡的警惕',[9094000,9937000,14031000,15284000],'35810.17']
          ]){
            await skill.selectOption(name);
            for(const [index,game] of hits.entries()){
              await p.locator('#damageHeroicActive').setChecked(Boolean(index&2));
              await p.locator('#damagePowActive').setChecked(Boolean(index&1));
              const panel=await nightPanel.textContent();
              assert.match(panel,index&1 ? /1960 ＋ 2338 · P.ATK 325 · POW 313 · CON 89/ : /1460 ＋ 2338 · P.ATK 292 · POW 213 · CON 89/);
              assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),original);
              const hit=await calibratedHit();
              assert.ok(Math.abs(hit/game-1)<.001,name+' '+index+' '+hit);
              await fit.uncheck();
              assert.ok(await calibratedHit()>hit);
              assert.equal(await nightPanel.textContent(),panel);
              assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),original);
              await fit.check();
            }
          }
          const changeElement=v=>p.locator('#damageTrainingElement').evaluate((el,value)=>{
            el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));
          },v);
          await changeElement('water');
          assert.ok(await p.locator('#nightRawHit').isHidden());
          await changeElement('neutral');
          assert.ok(await p.locator('#nightRawHit').isVisible());
          await p.locator('#nightUndo').click();
          assert.equal(await p.locator('#damageAtk').inputValue(),'1000');
          assert.equal(await skill.inputValue(),'圓桌舞蹈');
        }
        {
          const choice=p.locator('#nightShadowChoice');
          const total=key=>p.locator('#damageTotalValues [data-bonus-key="'+key+'"]').textContent();
          for(const [preset,front,element,range] of [['almighty',1492,200,244],['mammoth',1462,182,254]]){
            await choice.selectOption(preset);
            await p.locator('#nightFull').click();
            assert.match(await nightPanel.textContent(),new RegExp(front+' ＋ 2338'));
            assert.equal(await total('element'),element+'%');
            assert.equal(await total('range'),range+'%');
            assert.equal(await total('size'),'389%');
            assert.equal(await total('擊退免疫%'),'100%');
            if(preset==='mammoth'){
              const equip=value=>p.locator('#backSlot8').evaluate((input,v)=>{
                input.value=v;
                input.dispatchEvent(new Event('input',{bubbles:true}));
              },value);
              await equip('+9 影子神力猛瑪之力耳環');
              assert.equal(await total('element'),'170%');
              assert.ok(await p.locator('#nightRawHit').isHidden());
              assert.equal(await total('range'),'253%');
              await equip('24681');
              assert.equal(await total('element'),'182%');
              assert.equal(await total('range'),'254%');
            }
            const fit=p.locator('#nightNeutral');
            assert.ok(await fit.isChecked());
            const samples=preset==='almighty'
              ? [[522597,570038,808632],[12126000,13227000,18763000]]
              : [[498228,543717,769840,838195],[11560000,12616000,17863000,19449000]];
            for(const [k,name] of ['圓桌舞蹈','夜裡的警惕'].entries()){
              await skill.selectOption(name);
              for(let i=0;i<4;i++){
                await p.locator('#damageHeroicActive').setChecked(Boolean(i&2));
                await p.locator('#damagePowActive').setChecked(Boolean(i&1));
                assert.ok(await p.locator('#nightRawHit').isVisible());
                const output=p.locator('#damageAfter');
                const hit=Number((await output.getAttribute('title')||await output.textContent()).replaceAll(',',''));
                if(samples[k][i])assert.ok(Math.abs(hit/samples[k][i]-1)<.001,preset+' '+name+' '+i+' '+hit);
                assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),k?'35810.17':'6275');
              }
            }
            await fit.uncheck();
            assert.ok(await p.locator('#nightRawHit').isHidden());
            await p.locator('#nightUndo').click();
            assert.equal(await p.locator('#nightShadowRolls').isChecked(),false);
          }
          const applyAuction=async preset=>{
            await choice.selectOption(preset);
            await p.locator('#nightFull').click();
            const toggle=async id=>p.locator('#'+id).evaluate(el=>el.click());
            const select=async (id,val)=>p.locator('#'+id).evaluate((el,v)=>{
              el.value=v;
              el.dispatchEvent(new Event('input',{bubbles:true}));
            },val);
            assert.equal(await total('crate'),preset==='auction-almighty'?'99':'98');
            await select('guildSource','duck');
            if(!await p.locator('#useGuild').isChecked())await toggle('useGuild');
            assert.equal(await p.locator('#festivalStone').isChecked(),false);
            for(let i=0;i<4;i++)assert.equal(await p.locator('#damageCostume'+i+'UrStone').inputValue(),'');
            assert.equal(await total('crate'),preset==='auction-almighty'?'118':'117');
            await toggle('festivalStone');
            assert.equal(await total('crate'),'121');
            return select;
          };
          for(const [preset,range,round,watch] of [
            ['auction-almighty','294%',822328,19905000],['auction-mammoth','304%',781383,18914000]
          ]){
            await applyAuction(preset);
            assert.equal(await p.locator('#guildSource').inputValue(),'duck');
            assert.equal(await p.locator('#guildLevel').inputValue(),'100');
            assert.equal(await total('range'),range);
            assert.equal(await total('無視所有種族物理抗性%'),'90%');
            assert.equal(await total('卡片的基礎掉落率%'),'36%');
            for(const [name,observed,original] of [['圓桌舞蹈',round,'6275'],['夜裡的警惕',watch,'35953.24']]){
              await skill.selectOption(name);
              assert.match(await p.locator('#nightNeutralStatus').textContent(),/Duck 競標校正已套用/);
              const out=p.locator('#damageAfter');
              const hit=Number((await out.getAttribute('title')||await out.textContent()).replaceAll(',',''));
              assert.ok(Math.abs(hit/observed-1)<.0001);
              assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),original);
            }
            await p.locator('#festivalStone').evaluate(el=>el.click());
            assert.ok(await p.locator('#nightRawHit').isHidden());
            await p.locator('#nightUndo').click();
          }
          for(const [stage,round,watch] of [[1,1242000,31930000],[2,2354000,55752000],[3,16575000,401000000]]){
            const select=await applyAuction('auction-almighty');
            const stones=['物理範圍石','屬性詛咒石','技能爆擊石'];
            for(let i=0;i<stage;i++)await select('damageCostume'+(2-i)+'UrStone',stones[i]);
            assert.equal(await total('crate'),stage===3?'151':'121');
            for(const [name,observed,original] of [['圓桌舞蹈',round,'6275'],['夜裡的警惕',watch,'35953.24']]){
              await skill.selectOption(name);
              assert.ok((await p.locator('#nightNeutralStatus').textContent()).includes('UR 累加 '+stage+' 顆'));
              const out=p.locator('#damageAfter');
              const hit=Number((await out.getAttribute('title')||await out.textContent()).replaceAll(',',''));
              assert.ok(Math.abs(hit/observed-1)<.001);
              assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),original);
            }
            if(stage===3){
              await select('guildSource','local');
              await select('guildSource','duck');
              assert.equal(await total('crate'),'151');
              assert.equal(await p.locator('#damageCostume0UrStone').inputValue(),'技能爆擊石');
              assert.ok(await p.locator('#festivalStone').isChecked());
            }
            await p.locator('#damageCostume2UrStone').evaluate(el=>{
              el.value='';
              el.dispatchEvent(new Event('input',{bubbles:true}));
            });
            assert.equal(await p.locator('#nightRawHit').isHidden(),stage>1);
            await p.locator('#nightUndo').click();
          }
          await choice.selectOption('');
        }
        const high=await direct();
        assert.ok(high>0);
        await roundLevel.selectOption('1');
        assert.equal(await p.locator('#damageBaseCooldown').inputValue(),'2.8');
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),'1995');
        assert.ok(Math.abs(await direct()-high*700/2500)<.05);
        {
          const slot=async name=>p.locator('.wardrobe-slot:visible').filter({has:p.getByText(name,{exact:true})}).first().click();
          assert.ok(await p.locator('#damageSlotEditor').isHidden());
          assert.equal(await p.locator('.wardrobe-stage .wardrobe-slot:visible').count(),10);
          assert.equal(await p.locator('#damageCharmSlots button:visible').count(),6);
          for(const [side,names] of [
            ['Left',['頭上','頭下','武器','披肩','飾品右']],
            ['Right',['頭中','鎧甲','盾牌','鞋子','飾品左']]
          ])assert.deepEqual(await p.locator('#damageWardrobe'+side+' .wardrobe-slot:visible strong').allTextContents(),names);
          for(const [name,index] of [['頭中',1],['頭下',2],['飾品右',9],['飾品左',8]]){
            await slot(name);
            assert.ok(await p.locator('#damageFrontSlots > [data-slot="'+name+'"]:visible #frontSlot'+index).count()===1);
          }
          await slot('頭上');
          assert.ok(await p.locator('#frontSlot0').isVisible());
          assert.ok(await p.locator('#frontSlot4').isHidden());
          await p.locator('#damageFindSlot').click();
          assert.equal(await p.locator('#damageEquipmentSearchSlot').inputValue(),'頭上');
          await p.locator('#damageEquipmentSearch > summary').click();
          await p.locator('#damageBackTitle').click();
          assert.ok(await p.locator('#frontSlot0').isHidden());
          assert.equal(await p.locator('#damageCharmSlots button:visible').count(),4);
          await slot('影子鎧甲');
          assert.ok(await p.locator('#backSlot4').isVisible());
          await p.locator('#damageFrontTitle').click();
          await p.locator('#damageCharmSlots button:visible').nth(3).click();
          assert.ok(await p.locator('#frontTalisman').isVisible());
          await slot('武器');
          const set=async(id,value)=>{
            const el=p.locator('#'+id);
            await el.evaluate(element=>{
              for(let n=element;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;
            });
            await el.selectOption(value);
          };
          await set('frontSlot4','懺悔');
          await set('frontVariant4','830010');
          assert.equal(await p.locator('#damageRefine4').inputValue(),'20');
          assert.equal(await p.locator('#damageGrade4').inputValue(),'SS');
          const optimizeNote=p.locator('#damageOptimizeNote');
          const optimized=async()=>{
            await p.waitForFunction(()=>document.querySelector('#damageOptimizeNote').textContent.startsWith('最高單下'));
            assert.ok((await optimizeNote.textContent()).includes(await p.locator('#damageAfter').textContent()));
          };
          for(const tier of ['diamond','gold','silver','copper']){
            await p.locator('#damageVip-'+tier).evaluate(el=>el.click());
          }
          await optimized();
          assert.equal(await p.locator('#damagePointBuffOptions input:checked').count(),10);
          assert.equal(await p.locator('#damagePointSelection button').count(),10);
          assert.doesNotMatch(await p.locator('#damagePointSuggestions').textContent(),/已帶入|同傷補位/);
          assert.equal(await p.locator('#damagePointBuff-28').isChecked(),false);
          await p.locator('#damageVip-gold').evaluate(el=>el.click());
          await optimized();
          assert.equal(await p.locator('#damagePointBuff-60').isChecked(),false);
          for(const tier of ['diamond','silver'])await p.locator('#damageVip-'+tier).evaluate(el=>el.click());
          await p.locator('#damageOptimizePoints').evaluate(el=>el.click());
          await p.locator('#damageClearPoints').evaluate(el=>el.click());
          const maximize=p.locator('#damagePointBuff-61');
          const initial=await direct();
          await slot('頭中');
          await set('damageMidHeadgear','410544');
          const sizeBonus=p.locator('#damageTotalValues [data-bonus-key=size]');
          assert.equal(await sizeBonus.textContent(),'230%');
          await slot('武器');
          await set('damageRefine4','19');
          assert.equal(await sizeBonus.textContent(),'220%');
          await set('damageRefine4','20');
          await p.locator('#damageAtkRear').fill('901');
          const withMask=await direct();
          await slot('頭中');
          await set('frontCard1','65694');
          assert.equal(await direct(),withMask);
          const npcToggle=p.locator('#damageUseNpcBuffs');
          await npcToggle.evaluate(el=>el.click());
          assert.ok(await direct()>withMask);
          await npcToggle.evaluate(el=>el.click());
          assert.equal(await direct(),withMask);
          await set('frontCard1','');
          await set('damageMidHeadgear','');
          await p.locator('#damageAtkRear').clear();
          await slot('武器');
          await maximize.evaluate(el=>el.click());
          assert.match(await p.locator('#damageMaximizeStatus').textContent(),/ATK \+65/);
          assert.ok(await direct()>initial);
          assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),'1995');
          await p.locator('#damageVip-copper').evaluate(el=>el.click());
          assert.equal(await direct(),initial);
          await maximize.evaluate(el=>el.click());
          assert.equal(await direct(),initial);
          const checkLowerPenetration=async()=>{
            await slot('頭下');
            await set('frontVariant2','420270');
            await set('frontEnchant2-4','29725');
            const unpierced=await direct();
            assert.ok(unpierced>0);
            for(const hole of [3,2]){
              await set('frontEnchant2-'+hole,'jro:ignoreDef50');
              assert.equal(await direct(),unpierced);
            }
            await set('frontVariant2','');
            await slot('武器');
          };
          await checkLowerPenetration();
          await skill.selectOption('夜裡的警惕');
          await checkLowerPenetration();
          await set('frontEnchant4-4','server:悔恨能量(夜裡的警惕)');
          await set('damageRefine4','20');
          await set('damageGrade4','A');
          const skillIncrease=p.locator('#damageTotalValues [data-bonus-key=specificSkill]');
          assert.equal(await skillIncrease.textContent(),'83%');
          assert.match(await p.locator('#damageLoadoutEffects').textContent(),/S 級起啟用技能平衡）・道具 66578/);
          await set('damageGrade4','SS');
          assert.equal(await skillIncrease.textContent(),'83%');
          assert.match(await p.locator('#skillMultiplierEnergyStatus').textContent(),/技能平衡 607%/);
          assert.match(await p.locator('#damageLoadoutEffects').textContent(),/專注瞄準次數不會重置（已達門檻/);
          await skill.selectOption('圓桌舞蹈');
          assert.equal(await skillIncrease.textContent(),'55%');
          await set('damageRefine4','10');
          await set('frontCard4','27182');
          const effects=p.locator('#damageLoadoutEffects');
          assert.match(await effects.textContent(),/船長裴陸卡片・ATK \+30（已套用）/);
          assert.match(await effects.textContent(),/毀滅重擊、天神憤怒傷害 \+30%（適用技能/);
          assert.equal(await p.locator('#damageTotalValues [data-bonus-key=specificSkill]').textContent(),'40%');
          const before=await direct();
          await set('frontCard4Second','4134');
          assert.equal(await direct(),before);
          assert.match(await p.locator('#damageSpDrain').textContent(),/10%.*5%.*回復/);
          await set('frontSlot4Affix4','全技能最終傷害');
          await set('frontSlot4Affix4Value','9');
          assert.equal(await p.locator('#damageReadSlot,#frontAffixCapture,#backAffixCapture').count(),0);
          await set('frontSlot4Affix4','');
          await set('frontSlot4Affix5Value','18');
          await p.locator('#damageBackTitle').click();
          await slot('影子鎧甲');
          await set('backSlot4Affix3','全技能終傷');
          await set('backSlot4Affix3Value','12');
        }
        await reloadAndRestore(p);
        assert.equal(await skill.inputValue(),'圓桌舞蹈');
        assert.equal(await roundLevel.inputValue(),'1');
        assert.equal(await p.locator('#frontSlot4Affix5Value').inputValue(),'18');
        assert.equal(await p.locator('#frontSlot4Affix4Value').inputValue(),'');
        assert.equal(await p.locator('#backSlot4Affix3Value').inputValue(),'12');
        assert.equal(await p.locator('#frontCard4').inputValue(),'27182');
        assert.equal(await p.locator('#frontCard4Second').inputValue(),'4134');
        assert.equal(await p.locator('#damageAtk').inputValue(),'1000');
        await p.reload({waitUntil:'domcontentloaded'});
        await expectBlank();
        assert.ok(await roundLevel.isHidden());
        await p.locator('#damageBulkEdit').click();
        assert.equal(await p.locator('#damageAtk').inputValue(),'');
        await job.selectOption('禁咒魔導士');
        assert.equal(await skill.inputValue(),'');
        await skill.selectOption('神秘幻滅');
        assert.match(await p.locator('#damageElementStatus').textContent(),/闇屬性/);
        const petLevel=p.getByLabel('寵物等級',{exact:true});
        const petIntimacy=p.getByLabel('寵物親密度',{exact:true});
        assert.equal(await petLevel.inputValue(),'10');
        assert.equal(await petIntimacy.inputValue(),'close');
        assert.doesNotMatch(await p.locator('#damageLoadoutEffects').textContent(),/寵物・/);
        assert.ok(await portrait.isVisible());
        assert.equal(await portrait.getAttribute('data-job-id'),'4255');
        assert.equal(await p.locator('#damageJob').textContent(),'禁咒魔導士');
        await portrait.locator('img[src*="job=4255"]').waitFor();
        assert.equal((await p.request.get(base+'/assets/damage-fourth-classes.webp')).status(),200);
        assert.equal(await p.getByRole('link',{name:'收藏專區・裝備百科',exact:true}).count(),0);
        assert.equal(await p.getByText('一般裝備加成',{exact:true}).count(),0);
        assert.equal(await p.getByText('特殊裝備加成',{exact:true}).count(),0);
        const front=p.getByLabel('一般裝備 武器',{exact:true});
        const back=p.getByLabel('特殊裝備 影子手套',{exact:true});
        const talisman=p.getByLabel('一般裝備 護身符',{exact:true});
        const bounds=async menu=>menu.locator('option').evaluateAll(options=>{
          const values=options.map(option=>option.value).filter(value=>value!==''&&Number.isFinite(Number(value))).map(Number);
          return [String(Math.min(...values)),String(Math.max(...values))];
        });
        for(const [slot,choices] of [
          ['頭上',['信念頭','伊斯頭','精銳部隊帽-LT']],['鎧甲',['龍甲','凱薩']],['武器',['懺悔','神話','善惡','黯淡','次元']],
          ['盾牌',['龜盾','石盾','普盾','毒盾','(IRO)普隆德拉古書[1]']],['披肩',['吉芬','生命','奧林','時光超越者斗篷-LT']],['鞋子',['超越','(IRO)傳奇龍靴 [1]','(IRO)萬神殿之靴 [1]','(IRO)墮落的呻吟 [1]','生命循環戰靴']]
        ])assert.deepEqual(await p.getByLabel('一般裝備 '+slot,{exact:true}).locator('option').allTextContents(),['未選擇',...choices]);
        const lowerPicker=p.locator('#frontVariant2');
        assert.deepEqual(await lowerPicker.locator('option').evaluateAll(options=>options.map(option=>option.value)),
          ['','420569','420160','420270','420199','420425','420301','420236']);
        assert.equal(await lowerPicker.locator('optgroup').getAttribute('label'),'頭中下套組');
        const bootFamily=p.locator('#frontSlot7');
        const bootVariant=p.locator('#frontVariant7');
        const bootSets=p.locator('#damageLifeBootSets');
        await bootFamily.selectOption('生命循環戰靴');
        assert.deepEqual(await bootVariant.locator('option').allTextContents(),
          ['選擇戰靴 I 或 II','I（原版）｜凍僵術','II｜神秘幻滅／靈魂連擊']);
        await bootVariant.selectOption('470405');
        assert.match(await bootSets.textContent(),/凍僵術冷卻時間-4秒/);
        await p.getByLabel('星魂等級',{exact:true}).selectOption('7');
        assert.match(await p.locator('#damageLifeStarSoulEffect').textContent(),/各 \+100.*15%/);
        await p.locator('#frontSlot6').selectOption('生命');
        await p.locator('#frontVariant6').selectOption('480351');
        const capeCard=p.getByLabel('披肩卡片',{exact:true});
        const upgradedCapeLabels=()=>capeCard.locator('option[value^="cape-card:"]').allTextContents();
        assert.deepEqual(await capeCard.locator('option').evaluateAll(options=>options.slice(1,4).map(option=>option.value)),
          ['27062','300571','300912']);
        {
          const effects=p.locator('#damageLoadoutEffects');
          const gearSpecs=p.locator('.damage-front-specs');
          const initiallyOpen=await gearSpecs.evaluate(el=>el.open);
          await gearSpecs.evaluate(el=>el.open=true);
          const refine=p.locator('#damageRefine6');
          const oldRefine=await refine.inputValue();
          await refine.selectOption('10');
          await capeCard.selectOption('27062');
          assert.match(await effects.textContent(),/凱特莉娜卡片・全屬性 \+10（角色素質）/);
          assert.match(await effects.textContent(),/凱特莉娜卡片・MATK \+15%（適用職業 咒術士）/);
          const transformed=p.locator('#frontCardCondition6');
          await transformed.check();
          assert.match(await effects.textContent(),/凱特莉娜卡片・INT \+100（角色素質）/);
          await capeCard.selectOption('300571');
          assert.ok(!(await transformed.isChecked()));
          assert.match(await effects.textContent(),/凱特莉娜卡片・全體型魔法傷害 \+12%（已套用）/);
          await transformed.check();
          assert.match(await effects.textContent(),/凱特莉娜卡片・MATK \+200（已套用）/);
          await capeCard.selectOption('300912');
          assert.match(await effects.textContent(),/禁咒魔導士卡片・全屬性魔法傷害 \+15%（已套用）/);
          assert.match(await effects.textContent(),/禁咒魔導士卡片・全階級魔法傷害 \+20%（已套用）/);
          assert.match(await effects.textContent(),/禁咒魔導士卡片・全特殊屬性 \+5（角色素質）/);
          await refine.selectOption(oldRefine);
          await gearSpecs.evaluate((el,open)=>el.open=open,initiallyOpen);
        }
        await p.locator('#frontSlot8').fill('循環徽章:秋');
        await p.locator('#frontSlot9').fill('星際咒術徽章');
        assert.match(await bootSets.textContent(),/已搭配｜生命循環：秋 ＋ 循環徽章：秋 ＋ 星際咒術徽章.*30%/);
        {
          const left=p.locator('#frontCard8'), right=p.locator('#frontCard9');
          assert.equal(await left.locator('option[value="300653"]').count(),0);
          assert.equal(await right.locator('option[value="300650"]').count(),0);
          const panels=p.locator('#frontCard8, #frontCard9');
          const expanded=await panels.evaluateAll(nodes=>nodes.map(el=>{
            const parent=el.closest('details'), previous=parent.open;
            parent.open=true;
            return previous;
          }));
          await left.selectOption('300650');
          const pair=p.locator('#damageEffectRows .effect-group').filter({hasText:'金盞花卡片 ＋ 勿忘我卡片'});
          assert.match(await pair.textContent(),/尚缺 勿忘我卡片/);
          await right.selectOption('300653');
          assert.equal(await pair.count(),1);
          assert.doesNotMatch(await pair.textContent(),/尚缺/);
          assert.match(await pair.textContent(),/C.RATE \+2.*爆擊傷害 \+10%/);
          await left.selectOption('');
          await right.selectOption('');
          assert.equal(await pair.count(),0);
          await panels.evaluateAll((nodes,values)=>nodes.forEach((el,i)=>el.closest('details').open=values[i]),expanded);
        }
        await skill.selectOption('凍僵術');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/戰靴搭配 循環徽章：秋・全技能冷卻 -4秒（已套用）/);
        await bootVariant.selectOption('470406');
        assert.match(await bootSets.textContent(),/神秘幻滅、靈魂連擊傷害\+15%/);
        await skill.selectOption('神秘幻滅');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/神秘幻滅、靈魂連擊 \+15%（已套用）/);
        await job.selectOption('元素支配者');
        assert.equal(await capeCard.inputValue(),'');
        assert.deepEqual(await upgradedCapeLabels(),[
          '升級闇●妖術師 西里亞卡片（效果待確認）','升級的元素支配者卡片（效果待確認）'
        ]);
        assert.equal(await bootVariant.inputValue(),'');
        assert.deepEqual(await bootVariant.locator('option').evaluateAll(options=>options.map(option=>option.value)),['','470407','470408']);
        await bootFamily.selectOption('');
        await job.selectOption('盧恩龍爵');
        await capeCard.selectOption('300757');
        assert.equal(await capeCard.locator('option:checked').textContent(),'升級的盧恩龍爵卡片（物）（300757）');
        const capeLines=p.locator('#damageLoadoutEffects li').filter({hasText:'披肩卡片 升級的盧恩龍爵卡片・'});
        const skillDetails=p.locator('.skill-multiplier-advanced');
        const skillDetailsOpen=await skillDetails.evaluate(el=>el.open);
        await skillDetails.evaluate(el=>el.open=true);
        assert.equal(await p.getByText('手動面板素質',{exact:true}).count(),0);
        const characterLevel=p.locator('#damagePlan-level');
        const originalLevel=await characterLevel.inputValue();
        await characterLevel.fill('199');
        const capeStats=()=>capeLines.filter({hasText:'全屬性 +20（角色素質）'}).count();
        assert.equal(await capeStats(),1); // 精煉達 +10
        assert.match((await capeLines.allTextContents()).join('\n'),/全階級物理傷害 \+20%（已套用）/);
        await characterLevel.fill('200');
        assert.equal(await capeStats(),2); // Base Lv. 200 再加一次
        assert.match((await capeLines.allTextContents()).join('\n'),/全屬性 \+20（角色素質）/);
        await characterLevel.fill(originalLevel);
        await skillDetails.evaluate((el,open)=>el.open=open,skillDetailsOpen);
        await job.selectOption('天籟頌者');
        assert.equal(await capeCard.inputValue(),'');
        assert.equal(await capeCard.locator('option[value="300757"]').count(),0);
        assert.equal(await capeCard.locator('option[value="300758"]').count(),1);
        await job.selectOption('夜行使');
        await capeCard.selectOption('300675');
        const capeRefine=p.locator('#damageRefine6');
        const capeGrade=p.locator('#damageGrade6');
        const capeSpecs=p.locator('.damage-front-specs');
        const capeSpecsOpen=await capeSpecs.evaluate(el=>el.open);
        await capeSpecs.evaluate(el=>el.open=true);
        const savedCapeRefine=await capeRefine.inputValue();
        const savedCapeGrade=await capeGrade.inputValue();
        await capeRefine.selectOption('20');
        const rebellion=p.locator('#damageLoadoutEffects li').filter({hasText:'披肩卡片 升級的叛亂者卡片・'});
        const rebellionEffects=(await rebellion.allTextContents()).join('\n');
        assert.match(rebellionEffects,/全體型物理傷害 \+24%（已套用）/);
        assert.match(rebellionEffects,/全種族物理傷害 \+15%（已套用）/);
        assert.equal(rebellionEffects.match(/全屬性 \+15（角色素質）/g)?.length,2);
        await capeRefine.selectOption(savedCapeRefine);
        await capeGrade.selectOption(savedCapeGrade);
        await capeSpecs.evaluate((el,open)=>el.open=open,capeSpecsOpen);
        await job.selectOption('月影忍者/疾風忍者');
        assert.equal(await capeCard.inputValue(),'');
        assert.deepEqual(await capeCard.locator('option[value^="30067"]').evaluateAll(options=>options.map(option=>option.value)),['300676','300677']);
        await p.locator('#frontSlot6').selectOption('');
        await p.locator('#frontSlot8').clear();
        await p.locator('#frontSlot9').clear();
        await job.selectOption('禁咒魔導士');
        await skill.selectOption('毀滅彗星');
        await front.selectOption('神話');
        await back.fill('測試影子手套');
        await talisman.fill('測試護身符');
        assert.deepEqual(await p.locator('.damage-costume summary').allTextContents(),['競標頭上','競標頭中','競標頭下','競標披肩']);
        const frontColors=await p.locator('#damageFrontSlots .damage-front-slot').evaluateAll(slots=>
          slots.map(slot=>[slot.dataset.slot,getComputedStyle(slot).backgroundColor])
        );
        assert.equal(frontColors.length,11);
        assert.equal(new Set(frontColors.map(([,color])=>color)).size,frontColors.length);
        const costumeColors=await p.locator('.damage-costume').evaluateAll(slots=>
          slots.map(slot=>[slot.dataset.slot,getComputedStyle(slot).backgroundColor])
        );
        const expectedColors=new Map(frontColors);
        for(const [slot,color] of costumeColors)assert.equal(color,expectedColors.get(slot));
        const shadowColors=await p.locator('#damageBackSlots .damage-shadow-slot').evaluateAll(slots=>
          slots.map(slot=>[slot.dataset.slot,getComputedStyle(slot).backgroundColor])
        );
        assert.equal(new Set(shadowColors.map(([,color])=>color)).size,6);
        for(const [slot,color] of shadowColors)if(expectedColors.has(slot))assert.equal(color,expectedColors.get(slot));
        assert.deepEqual(await p.locator('.damage-slot-card').evaluateAll(slots=>
          [...new Set(slots.map(slot=>getComputedStyle(slot).borderInlineStartWidth))]
        ),['4px']);
        assert.deepEqual(await p.locator('.damage-costume').evaluateAll(
          costumes=>costumes.map(costume=>costume.querySelectorAll('select[data-affix-choice]').length)
        ),[5,5,5,5]);
        assert.deepEqual(await p.locator('select[id$="UrStone"]').evaluateAll(
          stones=>stones.map(stone=>stone.options.length)
        ),[24,24,24,24,24]);
        assert.deepEqual(await p.locator('#damageCostume0UrStone option').evaluateAll(options=>
          options.slice(-10).map(option=>option.value)
        ),['屬性克制石','全屬性魔法終傷石','物理滲透石','魔法滲透石','遠距離物理終傷石','近距離物理終傷石','再次施放石','爆擊連擊石','魔法連擊石','物理連擊石']);
        await p.locator('.damage-costume').getByText('競標頭上',{exact:true}).click();
        await p.locator('.damage-costume').getByText('競標披肩',{exact:true}).click();
        const affix=p.locator('#damageCostume0Affix4');
        const affixValue=p.locator('#damageCostume0Affix4Value');
        const book=p.locator('#damageCostume0Affix5');
        const bookValue=p.locator('#damageCostume0Affix5Value');
        await p.locator('#damageCostume0Affix1').selectOption('ATK');
        await p.locator('#damageCostume0Affix2').selectOption('SPL');
        await p.locator('#damageCostume0Affix3').selectOption('技能冷卻時間減少');
        assert.deepEqual(await bounds(p.locator('#damageCostume0Affix3Value')),['0.1','0.3']);
        await p.locator('#damageCostume3Affix3').selectOption('死亡時身上的技能BUFF效果不會被清除');
        assert.ok(await p.locator('#damageCostume3Affix3Value').isHidden());
        assert.equal(await affix.locator('option').count(),5);
        await affix.selectOption('對全體型魔物最終傷害');
        assert.deepEqual(await bounds(affixValue),['5','25']);
        assert.equal(await affixValue.locator('option[value="26"]').count(),0);
        await affixValue.selectOption('25');
        assert.equal(await book.locator('option').count(),14);
        await book.selectOption('UR服飾魔法書(冷卻)');
        assert.deepEqual(await bookValue.locator('option').allTextContents(),['0.3秒','0.4秒','0.5秒','0.6秒']);
        await bookValue.selectOption('0.6');
        await book.selectOption('UR服飾魔法書(背刺)');
        assert.equal(await bookValue.inputValue(),'50');
        assert.deepEqual(await bounds(bookValue),['50','150']);
        await book.selectOption('UR服飾魔法書(冷卻)');
        await bookValue.selectOption('0.6');
        const capeBook=p.locator('#damageCostume3Affix5');
        await capeBook.selectOption('UR服飾魔法書(爆擊傷害)');
        assert.equal(await p.locator('#damageCostume3Affix5Effect').textContent(),'技能爆擊時的額外傷害不會被減半。');
        assert.equal(await p.locator('#damageCriticalFormula').inputValue(),'crit');
        await capeBook.selectOption('UR服飾魔法書(技能爆擊)');
        assert.equal(await p.locator('#damageCostume3Affix5Effect').textContent(),'所有技能套用爆擊，額外爆傷減半。');
        assert.equal(await p.locator('#damageCriticalFormula').inputValue(),'skill');
        assert.ok(await p.locator('#damageCostume3Affix5Value').isHidden());
        await capeBook.selectOption('');
        assert.equal(await p.locator('#damageCriticalFormula').inputValue(),'none');
        const topStone=p.getByLabel('競標頭上 UR 石頭',{exact:true});
        const capeStone=p.getByLabel('競標披肩 UR 石頭',{exact:true});
        await topStone.selectOption('近距離物理終傷石');
        await capeStone.selectOption('冷卻石');
        await p.evaluate(()=>window.StarroConfig.replace({features:{auctionNeedle:{pool2:[['隔離測試詞',2,4,'%']]}}}));
        assert.equal(await p.locator('#damageCostume0Affix2 option[value="隔離測試詞"]').count(),1);
        assert.match(await p.locator('#damageCostume0Affix2Effect').textContent(),/核對/);
        await p.evaluate(()=>window.StarroConfig.replace({}));
        assert.equal(await p.locator('#damageCostume0Affix2').inputValue(),'SPL');
        assert.deepEqual(await bounds(p.locator('#damageCostume0Affix2Value')),['1','10']);
        const petSelection=p.getByLabel('寵物',{exact:true});
        assert.equal(await petSelection.locator('option').count(),5);
        await petSelection.selectOption('custom');
        const petName=p.getByLabel('自訂寵物名稱',{exact:true});
        await petName.fill('隔離測試寵物');
        const total=p.locator('#damageTotalValues');
        await petSelection.selectOption('9185');
        await p.getByLabel('測試用魔物屬性',{exact:true}).selectOption('dark');
        assert.equal(await total.locator('[data-bonus-key="element"]').textContent(),'10%');
        assert.equal(await total.locator('[data-bonus-key="race"]').textContent(),'10%');
        assert.match(await p.locator('#damagePetInfo').textContent(),/編號 9185.*聖母之祈福 Lv.5/);
        await petSelection.selectOption('9163');
        await p.getByLabel('純粹 VIT',{exact:true}).selectOption('29');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/DEF \+60/);
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/MDEF \+6/);
        await petSelection.selectOption('9165');
        assert.match(await p.locator('#damagePetInfo').textContent(),/化學鎧甲保護 Lv.5/);
        await petSelection.selectOption('custom');
        await p.locator('.damage-pet-equipment summary').click();
        const petEquipment=p.getByLabel('寵物裝備',{exact:true});
        assert.deepEqual(await petEquipment.locator('option').allTextContents(),[
          '未裝備','進階寵物神聖裝甲（蘭特克力斯）','進階寵物銀月項鍊（魔王夢羅克）','進階寵物夢境耳環（絕望之神夢羅克）'
        ]);
        const mode=p.getByLabel('傷害類型',{exact:true});
        const finalBonus=total.locator('[data-bonus-key="final"]');
        await petSelection.selectOption('9185');
        await petEquipment.selectOption('進階寵物神聖裝甲');
        assert.equal(await total.locator('[data-bonus-key="CRT"]').textContent(),'40');
        assert.equal(await finalBonus.textContent(),'20%');
        await mode.selectOption('physical');
        assert.equal(await finalBonus.textContent(),'20%');
        await petSelection.selectOption('9163');
        await petEquipment.selectOption('進階寵物銀月項鍊');
        assert.equal(await finalBonus.textContent(),'0%');
        await mode.selectOption('');
        assert.equal(await finalBonus.textContent(),'30%');
        await p.getByLabel('面板 MATK 前段',{exact:true}).fill('1000');
        const after=p.locator('#damageAfter');
        const withNecklace=Number((await after.textContent()).replace(/,/g,''));
        await petEquipment.selectOption('');
        const withoutNecklace=Number((await after.textContent()).replace(/,/g,''));
        assert.ok(Math.abs(withNecklace-withoutNecklace*1.3)<0.02);
        await petSelection.selectOption('custom');
        await petEquipment.selectOption('進階寵物夢境耳環');
        assert.equal(await petLevel.locator('option').count(),11);
        await petLevel.selectOption('10');
        await p.getByLabel('寵物親密度',{exact:true}).selectOption('close');
        const petRefine=p.getByLabel('寵物裝備精煉',{exact:true});
        await petRefine.selectOption('@next');
        assert.equal(await petRefine.locator('option[value="31"]').count(),1);
        await petRefine.selectOption('@previous');
        await petRefine.selectOption('4');
        assert.equal(await total.locator('[data-bonus-key="CRT"]').textContent(),'70');
        await petSelection.selectOption('9185');
        assert.equal(await total.locator('[data-bonus-key="CRT"]').count(),0);
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/適用 \(JRO\) 絕望之神夢羅克寵物蛋/);
        await petSelection.selectOption('custom');
        const petFirst=p.getByLabel('寵物裝備第 1 詞',{exact:true});
        const petSecond=p.getByLabel('寵物裝備第 2 詞',{exact:true});
        const petThird=p.getByLabel('寵物裝備第 3 詞',{exact:true});
        const petThirdAmount=p.getByLabel('寵物裝備第 3 詞數值',{exact:true});
        assert.deepEqual(await p.locator('#damagePetAffixes select[data-affix-choice]').evaluateAll(selects=>
          selects.map(select=>select.options.length)
        ),[24,31,24]);
        await petFirst.selectOption('MATK');
        assert.deepEqual(await bounds(p.getByLabel('寵物裝備第 1 詞數值',{exact:true})),['1','30']);
        await petSecond.selectOption('SPL');
        assert.deepEqual(await bounds(p.getByLabel('寵物裝備第 2 詞數值',{exact:true})),['1','15']);
        await petThird.selectOption('技能冷卻時間減少');
        assert.deepEqual(await bounds(petThirdAmount),['100','300']);
        await petThirdAmount.selectOption('300');
        const petStone=p.getByLabel('寵物裝備 UR 石頭',{exact:true});
        await petStone.selectOption('再次施放石');
        await p.getByText('精煉與評級',{exact:true}).click();
        const refine=p.getByLabel('武器精煉',{exact:true});
        const grade=p.getByLabel('武器評級',{exact:true});
        const frontSpecOptions=await p.locator('#damageFrontSpecs select').evaluateAll(
          selects=>selects.map(select=>[...select.options].map(option=>option.textContent))
        );
        assert.equal(frontSpecOptions.length,20);
        for(let i=0;i<frontSpecOptions.length;i+=2){
          const minimum=[4,6].includes(i/2)?0:20;
          assert.deepEqual(frontSpecOptions[i],['未設定',...Array.from({length:31-minimum},(_,offset)=>'+'+(minimum+offset))]);
          assert.deepEqual(frontSpecOptions[i+1],['未設定','A','S','SS','SSS']);
        }
        assert.ok(await p.getByLabel('頭中精煉',{exact:true}).isHidden());
        assert.ok(await p.getByLabel('頭下評級',{exact:true}).isHidden());
        await refine.selectOption('30');
        assert.equal(await grade.inputValue(),'SS');
        await grade.selectOption('SSS');
        assert.equal(await refine.locator('option').last().textContent(),'+30');
        assert.equal(await grade.locator('option').last().textContent(),'SSS');
        await p.getByText('符文',{exact:true}).click();
        await p.getByText('樂園寶石',{exact:true}).click();
        await p.getByText('UR寶石',{exact:true}).click();
        const garden=p.getByRole('checkbox',{name:'樂園套組(物理-攻擊)',exact:true});
        const ur=p.getByRole('checkbox',{name:'UR套組(魔法爆發)',exact:true});
        await garden.check();
        await ur.check();
        const gardenLevel=p.getByLabel('樂園套組(物理-攻擊)強化',{exact:true});
        const urLevel=p.getByLabel('UR套組(魔法爆發)強化',{exact:true});
        await gardenLevel.selectOption('15');
        await urLevel.selectOption('1');
        assert.equal(await p.locator('#damageRuneSummary').textContent(),'符文（已選 2 套）');

        await p.getByLabel('面板 MATK 前段',{exact:true}).fill('1000');
        const reduction=p.getByLabel('目標減傷係數',{exact:true});
        await reduction.selectOption('0');
        await p.locator('#damageTargetMDEF').fill('0');
        assert.match(await p.locator('#damageActiveFormula').textContent(),/魔法傷害＝MATK/);
        assert.equal(await total.locator('[data-bonus-key="matkPercent"]').textContent(),'1%');
        assert.equal(await total.locator('[data-bonus-key="sizeFinal"]').textContent(),'25%');
        assert.equal(await total.locator('[data-bonus-key="SPL"]').textContent(),'2');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/進階寵物夢境耳環/);
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/寵物・隔離測試寵物（等級 \+10、能力待確認）/);
        assert.equal(await after.textContent(),'215,887.5');
        await mode.selectOption('physical');
        await p.getByLabel('面板 ATK 前段',{exact:true}).fill('1000');
        assert.equal(await total.locator('[data-bonus-key="attack"]').textContent(),'1,215');
        assert.equal(await total.locator('[data-bonus-key="patk"]').textContent(),'28');
        assert.equal(await total.locator('[data-bonus-key="final"]').textContent(),'30%');
        const formulaMode=p.getByLabel('攻擊力輸入方式',{exact:true});
        await formulaMode.selectOption('detailed');
        await p.locator('#damageDetailedFields > summary').click();
        await p.getByLabel('武器基礎 ATK',{exact:true}).fill('1000');
        await p.getByLabel('精煉 ATK',{exact:true}).fill('80');
        assert.equal(await p.locator('#damageDetailedResults [data-bonus-key="stage2"]').textContent(),'1,080');
        assert.equal(await total.locator('[data-bonus-key="attack"]').textContent(),'215');
        assert.equal(await p.locator('#damageDetailedResults dt').count(),6);
        await mode.selectOption('magic');
        assert.equal(await mode.inputValue(),'magic');
        await p.getByLabel('素質 MATK',{exact:true}).fill('300');
        await p.getByLabel('武器基礎 MATK',{exact:true}).fill('600');
        await p.getByLabel('精煉 MATK',{exact:true}).fill('50');
        await p.getByLabel('卡裝 MATK',{exact:true}).fill('50');
        assert.equal(await p.locator('#damageDetailedResults [data-bonus-key="stage2"]').textContent(),'650');
        assert.equal(await p.locator('#damageDetailedResults [data-bonus-key="stage4"]').textContent(),'1,010');
        assert.equal(await after.textContent(),'215,887.5');
        await formulaMode.selectOption('panel');
        await mode.selectOption('');
        await p.getByRole('checkbox',{name:'繁星技能平衡',exact:true}).uncheck();
        assert.equal(await after.textContent(),'171,000');
        assert.deepEqual(await reduction.locator('option').allTextContents(),[
          '不減傷','-90%','-99%','-99.9%','-99.99%','-99.93%［地獄副本］',
          '-99.999%','-99.9999%','-99.9999999%','-99.9999999999%'
        ]);
        await reduction.selectOption('99.93');
        assert.equal(await p.locator('#damageCoefficient').textContent(),'×0.0007');
        assert.equal(await after.textContent(),'119.7');
        await reduction.selectOption('99.9999999999');
        assert.equal(await p.locator('#damageCoefficient').textContent(),'×0.000000000001');
        assert.equal(await after.textContent(),'1');
        await reduction.selectOption('0');

        await p.evaluate(()=>window.StarroConfig.replace({features:{catalog:{items:[{
          group:'普通收藏',row:902001,name:'傷害試算測試收藏',
          effect:'MATK+100、MATK+10%、SPL+20、技能終傷+10%，當基礎VIT達到100時MATK+20%'
        }]}}}));
        const catalog=await ctx.newPage();
        const collectionHref=await p.locator('.starro-global-nav a[href="collection.html"]').getAttribute('href');
        await catalog.goto(base+'/'+collectionHref,{waitUntil:'domcontentloaded'});
        await catalog.locator('#catalogTabCollection').click();
        await catalog.locator('#catalogSearch').fill('傷害試算測試收藏');
        const collectionChoice=catalog.locator('#catalogResults input[data-pick-key]');
        await collectionChoice.check();
        await p.waitForFunction(()=>document.getElementById('damageAfter').textContent==='227,601');
        const applyCollection=p.getByRole('checkbox',{name:'套用已勾選收藏',exact:true});
        await applyCollection.uncheck();
        assert.equal(await after.textContent(),'171,000');
        await applyCollection.check();
        assert.equal(await after.textContent(),'227,601');

        await skill.selectOption('冰刃斬');
        await p.getByText('技能倍率與角色素質',{exact:true}).click();
        assert.equal(await p.locator('#damagePlan-SPL').inputValue(),'0');
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),'15105');
        await p.locator('#skillMultiplierOriginal').fill('15000');
        await collectionChoice.uncheck();
        await p.getByText('收藏能力（已勾選 0 項）',{exact:true}).waitFor();
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),'15000');
        await catalog.close();
        await job.selectOption('盧恩龍爵');
        assert.ok(await p.getByRole('img',{name:'盧恩龍爵',exact:true}).isVisible());
        assert.ok(await p.getByLabel('面板 ATK 前段',{exact:true}).isVisible());
        await job.selectOption('帝國聖衛軍');
        await skill.selectOption('聖十字雨');
        assert.equal(await p.getByRole('img',{name:'帝國聖衛軍'}).getAttribute('data-job-id'),'4258');
        await mode.selectOption('magic');
        await capeBook.selectOption('UR服飾魔法書(技能爆擊)');
        assert.ok(await p.locator('#damageUseGear').isChecked());

        await reduction.selectOption('99.93');
        await reloadAndRestore(p);
        assert.equal(await mode.inputValue(),'magic');
        assert.equal(await front.inputValue(),'神話');
        assert.equal(await back.inputValue(),'測試影子手套');
        assert.equal(await talisman.inputValue(),'測試護身符');
        assert.equal(await affix.inputValue(),'對全體型魔物最終傷害');
        assert.equal(await affixValue.inputValue(),'25');
        assert.equal(await book.inputValue(),'UR服飾魔法書(冷卻)');
        assert.equal(await bookValue.inputValue(),'0.6');
        assert.equal(await capeBook.inputValue(),'UR服飾魔法書(技能爆擊)');
        assert.equal(await p.locator('#damageCriticalFormula').inputValue(),'skill');
        assert.match(await p.locator('#damageAutoCritical').textContent(),/技能爆擊書/);
        assert.equal(await petName.inputValue(),'隔離測試寵物');
        assert.equal(await petLevel.inputValue(),'10');
        assert.equal(await p.getByLabel('寵物親密度',{exact:true}).inputValue(),'close');
        assert.equal(await petEquipment.inputValue(),'進階寵物夢境耳環');
        assert.equal(await petFirst.inputValue(),'MATK');
        assert.equal(await petSecond.inputValue(),'SPL');
        assert.equal(await petThird.inputValue(),'技能冷卻時間減少');
        assert.equal(await petThirdAmount.inputValue(),'300');
        assert.equal(await topStone.inputValue(),'近距離物理終傷石');
        assert.equal(await capeStone.inputValue(),'冷卻石');
        assert.equal(await petStone.inputValue(),'再次施放石');
        assert.equal(await refine.inputValue(),'30');
        assert.equal(await grade.inputValue(),'SSS');
        assert.equal(await p.locator('#damageRune0-0').isChecked(),true);
        assert.equal(await p.locator('#damageRuneSummary').textContent(),'符文（已選 2 套）');
        assert.equal(await gardenLevel.inputValue(),'15');
        assert.equal(await urLevel.inputValue(),'1');
        assert.equal(await reduction.inputValue(),'99.93');
        assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('starro_damage_loadout')).damageCriticalFormula),'none');
        await p.evaluate(()=>{
          const key='starro_damage_loadout';
          const saved=JSON.parse(localStorage.getItem(key));
          saved.damageCostume3Affix5='';
          saved.damagePetEquipment='寵物神聖裝甲';
          saved.frontSlot4='測試法杖';
          saved.frontCard4='27293';
          saved.damageRefine1='17';
          saved.damageGrade1='C';
          saved.damagePetLevel='0';
          saved.damagePetIntimacy='normal';
          saved.damageUseGear=true;
          localStorage.setItem(key,JSON.stringify(saved));
        });
        await reloadAndRestore(p);
        assert.equal(await petEquipment.inputValue(),'');
        assert.equal(await front.inputValue(),'測試法杖');
        assert.equal(await front.locator('option:checked').textContent(),'測試法杖（原有設定）');
        assert.equal(await p.locator('#damageRefine1 option:checked:disabled').textContent(),'+17（舊設定）');
        assert.equal(await p.locator('#damageGrade1 option:checked:disabled').textContent(),'C（舊設定）');
        assert.equal(await p.locator('#damageLoadoutEffects li').filter({hasText:'頭中・+17 C'}).count(),0);
        assert.equal(await petLevel.inputValue(),'0');
        assert.equal(await petIntimacy.inputValue(),'normal');
        assert.equal(await petFirst.inputValue(),'MATK');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/MATK.*先選擇寵物裝備/);

        const shadowArmorGrade=p.getByLabel('影子鎧甲評級',{exact:true});
        assert.deepEqual(await shadowArmorGrade.locator('option').allTextContents(),['S','A','B','C','D','無']);
        assert.equal(await shadowArmorGrade.inputValue(),'');
        await shadowArmorGrade.selectOption('A');
        await p.getByLabel('影子盾牌評級',{exact:true}).selectOption('D');
        assert.equal(await p.locator('#damageShadowGradeTotal').textContent(),'5');
        assert.equal(await p.getByLabel('影子手套第 1 詞',{exact:true}).count(),0);
        assert.equal(await p.getByLabel('影子盾牌第 1 詞',{exact:true}).count(),0);
        await formulaMode.selectOption('detailed');
        const stages=p.locator('#damageDetailedResults');
        const readStage=async key=>Number((await stages.locator('[data-bonus-key="'+key+'"]').textContent()).replace(/,/g,''));
        const baseSkillDamage=await readStage('stage5');
        const baseFinalDamage=await readStage('stage6');
        for(const [slot,term,amount,max] of [
          ['影子鎧甲','全技能終傷','15','15'],['影子鞋子','全技能終傷','5','15'],
          ['影子耳環','全技能傷害','20','20'],['影子墜子','全技能傷害','10','20']
        ]){
          await p.getByText(slot+'詞條',{exact:true}).click();
          await p.getByLabel(slot+'第 3 詞',{exact:true}).selectOption(term);
          const affixAmount=p.getByLabel(slot+'第 3 詞數值',{exact:true});
          assert.deepEqual(await bounds(affixAmount),['1',max]);
          await affixAmount.selectOption(amount);
        }
        assert.equal(await total.locator('[data-bonus-key="skillFinal"]').textContent(),'20%');
        assert.equal(await total.locator('[data-bonus-key="allSkill"]').textContent(),'30%');
        assert.ok(Math.abs(await readStage('stage5')-baseSkillDamage*1.3)<0.05);
        assert.ok(Math.abs(await readStage('stage6')-baseFinalDamage*1.3*1.2)<0.05);

        const shadowCatalog=await ctx.newPage();
        await shadowCatalog.goto(base+'/collection.html?tab=special',{waitUntil:'domcontentloaded'});
        for(const [name,row] of [['吸血鬼的火花',72],['影子華麗金屬光芒',69]]){
          await shadowCatalog.locator('#catalogSearch').fill(name);
          await shadowCatalog.locator('input[data-pick-key="特殊收藏|'+row+'|'+name+'"]').check();
        }
        await p.waitForFunction(()=>document.querySelector('[data-bonus-key="smatkIncrease"]')?.textContent==='4%');
        assert.equal(await total.locator('[data-bonus-key="crateIncrease"]').textContent(),'4%');
        await applyCollection.uncheck();
        assert.equal(await total.locator('[data-bonus-key="smatkIncrease"]').count(),0);
        assert.equal(await total.locator('[data-bonus-key="allSkill"]').textContent(),'30%');
        await shadowCatalog.close();
        await reloadAndRestore(p);
        assert.equal(await shadowArmorGrade.inputValue(),'A');
        assert.equal(await p.getByLabel('影子耳環第 3 詞數值',{exact:true}).inputValue(),'20');

        assert.equal(await p.locator('details.damage-front-profile').count(),11);
        const armor=p.getByLabel('一般裝備 鎧甲',{exact:true});
        await armor.selectOption('凱薩');
        const armorVariant=p.getByLabel('鎧甲裝備型號',{exact:true});
        await armorVariant.selectOption('450294');
        const kaisar=p.locator('.damage-front-profile').filter({has:armorVariant});
        const gearLink=await kaisar.getByRole('link',{name:'查看裝備圖鑑'}).getAttribute('href');
        const gearUrl=new URL(gearLink,base+'/');
        assert.equal(gearUrl.pathname,'/equipment-atlas.html');
        assert.equal(gearUrl.searchParams.get('q'),'450294');
        const pairings=kaisar.locator('.damage-card-pairs');
        assert.match(await pairings.textContent(),/滅絕木乃伊犬卡片（鞋子）/);
        assert.equal(await p.locator('#frontCard7 option[value="4658"]').count(),1);
        assert.equal(await p.locator('#frontCard3 option[value="4658"]').count(),0);
        assert.doesNotMatch(await kaisar.textContent(),/MATK \+150|搭配效果/);
        await armorVariant.selectOption('450386');
        const armorEnchant=p.getByLabel('鎧甲第 4 洞附魔',{exact:true});
        const armorNebula=p.getByLabel('鎧甲第 3 洞附魔',{exact:true});
        const armorCluster=p.getByLabel('鎧甲第 2 洞附魔',{exact:true});
        const options=select=>select.locator('option').evaluateAll(elements=>elements.map(option=>option.value));
        const levels=start=>Array.from({length:18},(_,n)=>String(start+n));
        const clouds=[...levels(310727),'67437','67438','67439','67440','67443','67444','67445','67446'];
        const clusters=['67455','67457','67458','67459'];
        assert.deepEqual(await options(armorEnchant),['',...levels(4994).slice(0,6),...levels(29000).slice(0,12)]);
        assert.deepEqual(await options(armorCluster),['',...levels(310674),...clusters]);
        assert.deepEqual(await options(armorNebula),['',...clouds]);
        await p.evaluate(()=>{
          const saved=JSON.parse(localStorage.getItem('starro_damage_loadout'));
          saved['frontEnchant3-4']='4714';
          saved['frontEnchant3-3']='310735';
          localStorage.setItem('starro_damage_loadout',JSON.stringify(saved));
        });
        await reloadAndRestore(p);
        assert.equal(await armorVariant.inputValue(),'450386');
        assert.equal(await armorEnchant.inputValue(),'');
        assert.equal(await armorEnchant.locator('option[value="4714"]').count(),0);
        assert.equal(await total.locator('[data-bonus-key="INT"]').count(),0);
        assert.equal(await armorNebula.inputValue(),'310735');
        assert.equal(await armorNebula.locator('option:checked:disabled').count(),0);
        await armorNebula.selectOption('');
        assert.deepEqual(await options(armorNebula),['',...clouds]);
        await armorEnchant.selectOption('29002');
        assert.equal(await armorEnchant.locator('option[value="4714"]').count(),0);
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/巴克斯裝甲-LT/);
        await armor.selectOption('龍甲');
        assert.equal(await armorEnchant.inputValue(),'');
        assert.equal(await total.locator('[data-bonus-key="INT"]').count(),0);
        await armorVariant.selectOption('450357');
        for(const [select,label] of [[armorEnchant,'尼夫'],[armorNebula,'星雲'],[armorCluster,'星團']]){
          const labels=(await select.locator('option').allTextContents()).slice(1);
          assert.ok(labels.length>0 && labels.every(option=>option.includes(label)),labels.join('、'));
        }
        for(const id of clouds)assert.equal(await armorNebula.locator('option[value="'+id+'"]').count(),1);
        for(const id of clusters)assert.equal(await armorCluster.locator('option[value="'+id+'"]').count(),1);
        await armor.selectOption('');

        const top=p.getByLabel('一般裝備 頭上',{exact:true});
        const topVariant=p.getByLabel('頭上裝備型號',{exact:true});
        await job.selectOption('禁咒魔導士');
        await top.selectOption('信念頭');
        assert.deepEqual(await options(topVariant),['','400178','400179']);
        assert.deepEqual((await topVariant.locator('option').allTextContents()).slice(1),['I｜靈魂爆炸','II｜毀滅彗星']);
        await topVariant.selectOption('400179');
        await reloadAndRestore(p);
        assert.equal(await topVariant.inputValue(),'400179');
        await job.selectOption('盧恩龍爵');
        assert.equal(await topVariant.inputValue(),'');
        assert.deepEqual(await options(topVariant),['','400226','400227']);
        await job.selectOption('天籟頌者');
        assert.deepEqual(await options(topVariant),['','400228','400229']);
        await topVariant.selectOption('400229');
        await job.selectOption('樂之舞靈');
        assert.equal(await topVariant.inputValue(),'400229');
        await job.selectOption('阿莉緹亞');
        assert.deepEqual(await options(topVariant),['']);
        assert.equal(await topVariant.isDisabled(),true);
        await job.selectOption('禁咒魔導士');
        await skill.selectOption('冰刃斬');
        await p.evaluate(()=>{
          const key='starro_damage_loadout';
          const equipped=JSON.parse(localStorage.getItem(key));
          Object.assign(equipped,{frontSlot0:'信仰頭',frontVariant0:'400401',frontCatalogId0:'400401',
            'frontEnchant0-3':'29080','frontEnchant0-4':'4844'});
          localStorage.setItem(key,JSON.stringify(equipped));
        });
        await reloadAndRestore(p);
        assert.equal(await top.inputValue(),'信念頭');
        assert.equal(await topVariant.inputValue(),'');
        assert.equal(await p.locator('#frontEnchant0-3').inputValue(),'');
        assert.equal(await p.locator('#frontEnchant0-4').inputValue(),'');
        assert.doesNotMatch(await p.locator('#damageLoadoutEffects').textContent(),/天地樹的信仰|魔精Lv\.10/);
        const damageBonus=async key=>Number.parseFloat(
          (await total.locator('[data-bonus-key="'+key+'"]').allTextContents())[0] ?? '0'
        );
        const previousMode=await mode.inputValue();
        const rangeField=p.locator('#damageAttackRange');
        const previousRange=await rangeField.inputValue();
        await top.selectOption('伊斯頭');
        const isgard=p.getByLabel('頭上裝備型號',{exact:true});
        assert.deepEqual(await isgard.locator('option').allTextContents(),[
          '選擇裝備型號','伊斯加爾特戰士頭冠[1]（400105）',
          '伊斯加爾特遊俠頭冠[1]（400107）','伊斯加爾特魔法師頭冠[1]（400106）'
        ]);
        await isgard.selectOption('400106');
        const isgardCard=p.locator('#frontCard0');
        const headRefine=p.locator('#damageRefine0');
        const priorRefine=await headRefine.inputValue();
        const refinePanel=p.locator('.damage-front-specs');
        const refinePanelOpen=await refinePanel.evaluate(el=>el.open);
        await refinePanel.evaluate(el=>el.open=true);
        const priorHeadGrade=await p.locator('#damageGrade0').inputValue();
        await headRefine.selectOption('20');
        await mode.selectOption('physical');
        await isgardCard.selectOption('27128');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/深層的古王克羅札卡片・ATK \+200（已套用）/);
        await mode.selectOption('magic');
        await isgardCard.selectOption('300138');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/梅爾卡片・MATK \+20%（已套用）/);
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/梅爾卡片・固定詠唱 -1秒（已套用）/);
        await isgardCard.selectOption('');
        await mode.selectOption(previousMode);
        await headRefine.selectOption(priorRefine);
        await p.locator('#damageGrade0').selectOption(priorHeadGrade);
        await refinePanel.evaluate((el,open)=>el.open=open,refinePanelOpen);
        const isgardSecond=p.locator('#frontEnchant0-2');
        const isgardThird=p.locator('#frontEnchant0-3');
        const isgardFourth=p.locator('#frontEnchant0-4');
        for(const [select,options] of [
          [isgardSecond,['','68743','68746','68749','68752','68755']],
          [isgardThird,['','68736','68737','68738','68739','69808','69813','69818','69823','69828']],
          [isgardFourth,['','68735','69803']]
        ])assert.deepEqual(await select.locator('option').evaluateAll(elements=>elements.map(option=>option.value)),options);
        await p.locator('.damage-front-specs summary').click();
        const topRefine=p.getByLabel('頭上精煉',{exact:true});
        const topGrade=p.getByLabel('頭上評級',{exact:true});
        assert.equal(await topRefine.inputValue(),'20');
        assert.equal(await topGrade.inputValue(),'SS');
        await topRefine.selectOption('');
        const baseMatkPercent=Number((await total.locator('[data-bonus-key="matkPercent"]').textContent()).slice(0,-1));
        await topRefine.selectOption('20');
        assert.equal(await topGrade.inputValue(),'SS');
        assert.equal(await total.locator('[data-bonus-key="matkPercent"]').textContent(),(baseMatkPercent+30)+'%');
        for(const selectedGrade of ['A','S','SS','SSS']){
          await topGrade.selectOption(selectedGrade);
          const abilities=await p.locator('#damageLoadoutEffects li').filter({hasText:'伊斯加爾特魔法師頭冠[1]'}).allTextContents();
          for(const [tier,effect] of [['D','S.MATK +5'],['C','DEF +150'],['B','SPL +5'],['A','RES +50']]){
            assert.ok(abilities.some(entry=>entry.includes(tier+' 級・'+effect)));
          }
        }
        await mode.selectOption('magic');
        await topGrade.selectOption('A');
        await topRefine.selectOption('21');
        await topGrade.selectOption('A');
        const magicElementBefore=await damageBonus('elementMagic');
        const targetElementBefore=await damageBonus('element');
        const rankBefore=await damageBonus('rank');
        const defenseBefore=await damageBonus('DEF');
        const magicDefenseBefore=await damageBonus('MDEF');
        await isgardSecond.selectOption('68752');
        await isgardThird.selectOption('68739');
        await isgardFourth.selectOption('68735');
        assert.equal(await p.getByLabel('善意之石 Lv.5（物理）',{exact:true}).getAttribute('id'),'damageGraceStone0');
        const magicDefense=p.getByLabel('惡意之石 Lv.5（魔法）',{exact:true});
        await magicDefense.check();
        await p.locator('#damageGraceNebula').selectOption('特級魔力星雲');
        assert.equal(await damageBonus('elementMagic'),magicElementBefore+200);
        assert.equal(await damageBonus('element'),targetElementBefore);
        assert.equal(await damageBonus('DEF'),defenseBefore+150);
        assert.equal(await damageBonus('MDEF'),magicDefenseBefore+50);
        assert.equal(await damageBonus('固定詠唱秒'),-1);
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/心印\(魔法師\) A 級・S\.MATK \+10%.*?已套用/);
        await topGrade.selectOption('S');
        assert.equal(await damageBonus('elementMagic'),magicElementBefore+350);
        assert.equal(await damageBonus('element'),targetElementBefore+20);
        assert.doesNotMatch(await p.locator('#damageLoadoutEffects').textContent(),/恩典 SS 級・INT/);
        await topGrade.selectOption('SS');
        assert.equal(await damageBonus('rank'),rankBefore+30);
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/恩典 SS 級・INT \+25（角色素質）/);
        const cooldownBeforeBlessing=await damageBonus('全技能冷卻秒');
        await isgardSecond.selectOption('68755');
        assert.ok(Math.abs(await damageBonus('全技能冷卻秒')-(cooldownBeforeBlessing-1.5))<0.001);
        await reloadAndRestore(p);
        assert.equal(await isgardSecond.inputValue(),'68755');
        assert.equal(await isgardThird.inputValue(),'68739');
        assert.ok(await magicDefense.isChecked());
        await p.locator('.damage-front-specs').evaluate(details=>details.open=true);
        await isgardFourth.selectOption('');
        const baseSize=await damageBonus('size');
        const baseRace=await damageBonus('race');
        const baseFinal=await damageBonus('final');
        await isgardFourth.selectOption('69803');
        assert.ok(await p.locator('#damageIsgardGracePairs').isHidden());
        assert.equal(await damageBonus('size'),baseSize+10);
        assert.equal(await damageBonus('race'),baseRace+10);
        await topGrade.selectOption('A');
        assert.equal(await damageBonus('element'),targetElementBefore);
        await topGrade.selectOption('SS');
        assert.equal(await damageBonus('element'),targetElementBefore+50);
        assert.equal(await damageBonus('final'),baseFinal);
        await topGrade.selectOption('SSS');
        assert.equal(await damageBonus('final'),baseFinal+3);
        await isgardThird.selectOption('');
        const castMatk=await damageBonus('matkPercent');
        const castRank=await damageBonus('rank');
        const castFinal=await damageBonus('elementFinal');
        await isgardThird.selectOption('69823');
        assert.equal(await damageBonus('matkPercent'),castMatk+150);
        assert.equal(await damageBonus('rank'),castRank+41);
        assert.equal(await damageBonus('elementFinal'),castFinal+7);
        await isgardThird.selectOption('69828');
        assert.equal(await damageBonus('解除觸發機率%'),15);
        assert.equal(await damageBonus('受到的物理與魔法最終傷害%'),-13);
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/壁壘.*免疫地獄的權能/);
        await mode.selectOption('physical');
        await rangeField.selectOption('近距離');
        const beforeMeleeFinal=await damageBonus('shadowMeleeFinal');
        await isgardThird.selectOption('69808');
        assert.equal(await damageBonus('shadowMeleeFinal'),beforeMeleeFinal+7);
        await rangeField.selectOption('遠距離');
        const rangedWithMeleeEnchant=await damageBonus('shadowMeleeFinal');
        await isgardThird.selectOption('');
        assert.equal(await damageBonus('shadowMeleeFinal'),rangedWithMeleeEnchant);
        const beforeRangedFinal=await damageBonus('rangedFinal');
        await isgardThird.selectOption('69813');
        assert.equal(await damageBonus('rangedFinal'),beforeRangedFinal+7);
        await rangeField.selectOption(previousRange);
        await isgardSecond.selectOption('');
        await isgardThird.selectOption('');
        await isgardFourth.selectOption('');
        await mode.selectOption(previousMode);
        await topGrade.selectOption('');
        await topRefine.selectOption('');
        await p.locator('.damage-front-specs summary').click();
        await top.selectOption('');

        await p.evaluate(()=>document.querySelector('#frontCard4').closest('details').open=true);
        const weaponCard=p.getByLabel('武器卡片',{exact:true});
        assert.equal(await weaponCard.locator('option[value="4043"]').count(),0);
        assert.equal(await weaponCard.inputValue(),'27293');
        assert.match(await weaponCard.locator('option:checked').textContent(),/原有卡片/);
        const withCard=await readStage('stage3');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/古代邪惡摩艾卡片.*MATK.*已套用/);
        await weaponCard.selectOption('');
        assert.ok(await readStage('stage3')<withCard);
        assert.equal(await weaponCard.locator('option[value="27293"]').count(),0);

        for(const [slot,source,term,max] of [
          ['頭中','midIdentifyCard','對首領類魔物的魔法攻擊增加','35'],
          ['頭下','lowIdentifyCard','對全體型魔物的魔法攻擊增加','35'],
          ['鞋子','shoeIdentifyCard','S.MATK','30'],
          ['飾品左','accIdentifyCard','對種族魔法攻擊','35'],['飾品右','accIdentifyCard','對屬性魔法攻擊','35']
        ]){
          const details=p.locator('#damageFrontSlots details').filter({hasText:slot+'詞條'});
          await details.locator('summary').click();
          assert.equal(await details.locator('a').first().getAttribute('href'),'identify.html#'+source);
          assert.equal(await details.locator('select[data-affix-choice]').count(),5);
          const select=p.getByLabel(slot+'第 5 詞',{exact:true});
          await select.selectOption(term);
          assert.equal((await bounds(p.getByLabel(slot+'第 5 詞數值',{exact:true})))[1],max);
        }
        const weaponDetails=p.locator('#damageFrontSlots details').filter({hasText:'武器詞條'});
        await weaponDetails.locator('summary').click();
        assert.equal(await weaponDetails.getByRole('link',{name:'進階武器鑑定晶片'}).getAttribute('href'),'identify.html#weaponIdentifyCard');
        assert.equal(await weaponDetails.getByRole('link',{name:'武器終傷晶片'}).getAttribute('href'),'identify.html#weaponChipCard');
        assert.equal(await weaponDetails.locator('select[data-affix-choice]:visible').count(),4);
        const weaponFirst=p.getByLabel('武器第 1 詞',{exact:true});
        const weaponMatk=p.getByLabel('武器第 1 詞數值',{exact:true});
        assert.deepEqual(await weaponDetails.locator('optgroup[label="武器鑑定晶片"]').evaluateAll(
          groups=>groups.map(group=>group.children.length)
        ),[6,5,7]);
        await weaponFirst.selectOption('67310:MATK');
        assert.deepEqual(await bounds(weaponMatk),['50','200']);
        await weaponFirst.selectOption('MATK');
        assert.deepEqual(await bounds(weaponMatk),['50','250']);
        const weaponFourth=p.getByLabel('武器第 4 詞',{exact:true});
        const weaponFifth=p.getByLabel('武器第 5 詞數值',{exact:true});
        assert.equal(await weaponFifth.inputValue(),'');
        assert.deepEqual(await bounds(weaponFifth),['1','30']);
        const beforeWeaponFinal=await readStage('stage6');
        await weaponFourth.selectOption('全技能最終傷害');
        await p.getByLabel('武器第 4 詞數值',{exact:true}).selectOption('20');
        await weaponFifth.selectOption('30');
        assert.equal(await total.locator('[data-bonus-key="weaponFinal5"]').textContent(),'30%');
        assert.ok(Math.abs(await readStage('stage6')-beforeWeaponFinal*1.2*1.3)<0.05);
        assert.equal(await weaponFifth.locator('option[value="31"]').count(),0);
        await weaponFifth.selectOption('');
        assert.equal(await total.locator('[data-bonus-key="weaponFinal5"]').count(),0);
        await formulaMode.selectOption('panel');
        const stageWithOnlyFourth=Number((await after.textContent()).replace(/,/g,''));
        await weaponFifth.selectOption('30');
        assert.ok(Math.abs(Number((await after.textContent()).replace(/,/g,''))-stageWithOnlyFourth*1.3)<0.05);
        await reloadAndRestore(p);
        assert.equal(await weaponFifth.inputValue(),'30');

        await p.locator('.skill-multiplier-advanced > summary').click();
        assert.ok(await p.locator('.skill-multiplier-advanced #damageCharacterStats').isVisible());
        const planLevel=p.locator('#damagePlan-level');
        assert.equal(await planLevel.inputValue(),'285');
        assert.match(await p.locator('#damagePlanBasicSummary').textContent(),/可用 4,151 點/);
        assert.match(await p.locator('#damagePlanTraitSummary').textContent(),/可用 330 點/);
        const planStats={STR:90,DEX:20,POW:100,SPL:90,CON:20,CRT:6,STA:3,WIS:3};
        for(const [key,amount] of Object.entries(planStats))await p.locator('#damagePlan-'+key).fill(String(amount));
        await mode.selectOption('magic');
        await p.getByRole('checkbox',{name:'繁星技能平衡',exact:true}).uncheck();
        await applyCollection.uncheck();
        await skill.selectOption('冰刃斬');
        const planSpl=p.locator('#damagePlan-SPL');
        const applyPlan=p.getByRole('checkbox',{name:'套用角色配點',exact:true});
        assert.equal(await planSpl.getAttribute('max'),'120');
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),'16102');
        await applyPlan.check();
        assert.equal(await planSpl.inputValue(),'90');
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),'16102');
        assert.equal(await total.locator('[data-bonus-key="attack"]').textContent(),'1,450');
        await p.getByLabel('面板 MATK 前段',{exact:true}).clear();
        assert.equal(await total.locator('[data-bonus-key="attack"]').textContent(),'526');
        assert.equal(await p.locator('#damageMatkEstimate').textContent(),'配點素質 MATK 526');
        assert.notEqual(await after.textContent(),'—');
        await formulaMode.selectOption('detailed');
        assert.equal(await total.locator('[data-bonus-key="traitMatk"]').textContent(),'750');
        const detailedSection=p.locator('#damageDetailedFields');
        if(!await detailedSection.evaluate(element=>element.open))await detailedSection.locator(':scope > summary').click();
        const traitMatk=p.getByLabel('素質 MATK',{exact:true});
        const manualTraitMatk=await traitMatk.inputValue();
        await traitMatk.clear();
        assert.equal(await total.locator('[data-bonus-key="traitMatk"]').textContent(),'526');
        await traitMatk.fill(manualTraitMatk);
        await formulaMode.selectOption('panel');
        await p.getByLabel('面板 MATK 前段',{exact:true}).fill('1000');
        assert.equal(await total.locator('[data-bonus-key="smatk"]').textContent(),'34');
        assert.equal(await total.locator('[data-bonus-key="crate"]').textContent(),'2');
        assert.equal(await p.locator('#damageTraitValues [data-bonus-key="RES"]').textContent(),'8');
        await applyPlan.uncheck();
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),'16102');
        await planSpl.fill('120');
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),'16530');
        await planSpl.fill('90');
        await applyPlan.check();

        const linkedSkills=await ctx.newPage();
        await linkedSkills.goto(base+'/skills.html#characterCalcDetails',{waitUntil:'domcontentloaded'});
        assert.ok(await linkedSkills.locator('#characterCalcDetails').evaluate(element=>element.open));
        assert.equal(await linkedSkills.locator('#charTraitAvailable').textContent(),'330');
        assert.equal(await linkedSkills.locator('#charCalcTrait [data-char-key="SPL"]').inputValue(),'90');
        await linkedSkills.locator('#charCalcApplyTraitPanel').check();
        assert.equal(await linkedSkills.locator('#charCalcCombat [data-char-key="MATK"] + .cc-add + .cc-total').textContent(),'450');
        await linkedSkills.locator('#charCalcUseSkill').check();
        await linkedSkills.locator('#skillMultiplierJob').selectOption('盧恩龍爵');
        await linkedSkills.locator('#skillMultiplierName').selectOption('天龍氣息');
        assert.equal(await linkedSkills.locator('#skillMultiplierStats input[name="POW"]').inputValue(),'100');
        await linkedSkills.locator('#charCalcLevel').fill('280');
        await p.waitForFunction(()=>document.getElementById('damagePlan-level').value==='280');
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),'15820');
        await linkedSkills.close();
        await mode.selectOption('physical');
        await formulaMode.selectOption('detailed');
        assert.equal(await stages.locator('[data-bonus-key="stage1"]').textContent(),'1,330.67');
        assert.equal(await total.locator('[data-bonus-key="patk"]').textContent(),'37');
        await planLevel.fill('286');
        assert.match(await p.locator('#damageStatPlanStatus').textContent(),/有效的等級/);
        assert.equal(await p.locator('#skillMultiplierStats').count(),0);
        await planLevel.fill('199');
        assert.match(await p.locator('#damageStatPlanStatus').textContent(),/超過可用點數/);
        await planLevel.fill('280');
        await reloadAndRestore(p);
        assert.equal(await planLevel.inputValue(),'280');
        assert.ok(await p.locator('#damageUseStatPlan').isChecked());
        assert.equal(await stages.locator('[data-bonus-key="stage1"]').textContent(),'1,330.67');

        await p.getByRole('checkbox',{name:'繁星技能平衡',exact:true}).check();
        await mode.selectOption('magic');
        await job.selectOption('元素支配者');
        await skill.selectOption('鑽石風暴');
        await armor.selectOption('凱薩');
        await armorVariant.selectOption('450294');
        await p.locator('.damage-front-specs summary').click();
        await p.getByLabel('鎧甲精煉',{exact:true}).selectOption('20');
        await p.getByLabel('鎧甲評級',{exact:true}).selectOption('A');
        assert.equal(await total.locator('[data-bonus-key="specificSkill"]').textContent(),'42%');
        await formulaMode.selectOption('panel');
        assert.equal(await total.locator('[data-bonus-key="specificSkill"]').textContent(),'42%');
        await skill.selectOption('雷霆陣地');
        assert.equal(await total.locator('[data-bonus-key="specificSkill"]').count(),0);

        await p.evaluate(()=>{
          localStorage.removeItem('starro_damage_loadout');
          localStorage.setItem('starro_collection_selected',JSON.stringify(['特殊收藏|30|星座之印的力量']));
        });
        await p.reload({waitUntil:'domcontentloaded'});
        await p.locator('#damageBulkEdit').click();
        await job.selectOption('禁咒魔導士');
        await skill.selectOption('神秘幻滅');
        await mode.selectOption('physical');
        assert.equal(await p.locator('.damage-shadow-extra').count(),6);
        assert.equal(await p.locator('.damage-shadow-extra option[value="種族抵抗"]').count(),0);
        assert.deepEqual(await p.locator('#backSlot5CrystalLevel option').allTextContents(),
          Array.from({length:10},(_,i)=>'Lv.'+(i+1)));
        await p.getByLabel('特殊裝備 影子手套',{exact:true}).fill('影子大師手套');
        const glove=p.locator('.damage-shadow-extra').filter({has:p.locator('#backSlot5Crystal')});
        await glove.locator('summary').click();
        await p.locator('#backSlot5Enchant3').selectOption('312189');
        assert.match(await p.locator('#damageLoadoutEffects li').filter({hasText:'影子手套第 3 洞'}).allTextContents().then(items=>items.join(' ')),/POW \+3/);
        assert.ok(await p.locator('#backSlot5Enchant4').isHidden());
        assert.equal(await p.locator('#backSlot5Crystal').getAttribute('aria-label'),'影子手套第 4 洞結晶石');
        await p.locator('#backSlot5Grade').selectOption('S');
        assert.match(await glove.textContent(),/目前 S 級・繁星階級追加值待確認/);
        await p.locator('#backSlot5Crystal').selectOption('特殊物理');
        await p.locator('#backSlot5CrystalLevel').selectOption('10');
        await p.getByText('傷害加成',{exact:true}).click();
        await p.locator('#panel-patk').fill('300');
        await p.getByText('結晶換算加成',{exact:true}).click();
        await p.locator('#damageStarSealProc').selectOption('30');
        assert.equal(await total.locator('[data-bonus-key="patk"]').textContent(),'450');
        assert.equal(await total.locator('[data-bonus-key="patkCrystal"]').textContent(),'150');
        await p.locator('#backSlot5Crystal').selectOption('無');
        assert.equal(await total.locator('[data-bonus-key="patk"]').textContent(),'300');
        await reloadAndRestore(p);
        assert.equal(await p.locator('#backSlot5Enchant3').inputValue(),'312189');
        assert.equal(await p.locator('#backSlot5CrystalLevel').inputValue(),'10');

        const presetType=p.getByLabel('配裝類型',{exact:true});
        const presetStage=p.getByLabel('裝備階段',{exact:true});
        const applyPreset=p.getByRole('button',{name:'套用推薦配裝',exact:true});
        const undoPreset=p.getByRole('button',{name:'復原套用',exact:true});
        await p.locator('#damageApplyPresetStats').uncheck();
        await p.locator('#damageRecommendConsumables').uncheck();
        await p.locator('#damageReduction').selectOption('99.93');
        const initialWeapon=await p.locator('#frontSlot4').inputValue();
        await presetType.selectOption('magic');
        assert.ok(await applyPreset.isDisabled());
        assert.equal(await p.locator('#damagePresetContents li').count(),0);
        await presetStage.selectOption('5');
        assert.equal(await p.locator('#frontSlot4').inputValue(),initialWeapon,'preview must leave equipped gear alone');
        const armorPreview=p.locator('#damagePresetContents li').filter({hasText:'鎧甲｜'});
        assert.match(await armorPreview.textContent(),/特級魔力尼夫.*魔力星雲Lv\.5.*咒術星團Lv\.5/);
        await applyPreset.click();
        assert.equal(await p.locator('#frontVariant0').inputValue(),'400106');
        assert.equal(await p.locator('#frontEnchant0-3').inputValue(),'69823');
        assert.equal(await p.locator('#frontEnchant0-4').inputValue(),'69803');
        assert.equal(await p.locator('#frontEnchant2-4').inputValue(),'69599');
        assert.equal(await p.locator('#frontEnchant3-4').inputValue(),'68535');
        assert.equal(await p.locator('#frontEnchant3-3').inputValue(),'67446');
        assert.equal(await p.locator('#frontEnchant3-2').inputValue(),'67459');
        assert.equal(await p.locator('#frontCard0').inputValue(),'300680');
        assert.equal(await p.locator('#damageRefine0').inputValue(),'30');
        assert.equal(await p.locator('#damageGrade0').inputValue(),'SSS');
        assert.equal(await p.locator('#frontSlot4').inputValue(),'善惡');
        assert.equal(await p.locator('#frontVariant4').inputValue(),'');
        const weaponModels=p.getByLabel('武器裝備型號',{exact:true});
        const weaponIds=()=>weaponModels.locator('option').evaluateAll(options=>options.map(option=>option.value).filter(Boolean));
        assert.deepEqual(await weaponIds(),['640037','640036']);
        await weaponModels.selectOption('640037');
        const thirdWeaponEnchant=p.getByLabel('武器第 3 洞附魔',{exact:true});
        const fourthWeaponEnchant=p.getByLabel('武器第 4 洞附魔',{exact:true});
        const energyOptions=()=>fourthWeaponEnchant.locator('option[value^="server:"]:not(:disabled)').allTextContents();
        const newEnchantValues=menu=>menu.locator('option:not(:disabled)').evaluateAll(
          options=>options.map(option=>option.value).filter(Boolean)
        );
        assert.equal(await thirdWeaponEnchant.inputValue(),'68107');
        assert.deepEqual(await newEnchantValues(thirdWeaponEnchant),['68102','68107']);
        assert.ok((await newEnchantValues(fourthWeaponEnchant)).every(id=>id.startsWith('server:')));
        let weaponEffects=await p.locator('#damageLoadoutEffects').textContent();
        assert.match(weaponEffects,/惡意之石 Lv\.5・MATK \+125/);
        assert.match(weaponEffects,/惡意之石 Lv\.5 B 級・S\.MATK \+25/);
        assert.match(weaponEffects,/惡意之石 Lv\.5 SS 級・魔法終傷 \+5%（已套用）/);
        assert.deepEqual(await energyOptions(),['善惡能量(冰刃斬)','善惡能量(豔紅魔矢)','善惡能量(毀滅彗星)','善惡能量(神秘幻滅)']);
        {
          const effects=p.locator('#damageLoadoutEffects');
          const gearSpecs=p.locator('.damage-front-specs');
          const initiallyOpen=await gearSpecs.evaluate(el=>el.open);
          await gearSpecs.evaluate(el=>el.open=true);
          const refine=p.locator('#damageRefine4'),grade=p.locator('#damageGrade4');
          const oldRefine=await refine.inputValue(),oldGrade=await grade.inputValue(),oldSkill=await skill.inputValue();
          await skill.selectOption('神秘幻滅');
          await fourthWeaponEnchant.selectOption('server:善惡能量(神秘幻滅)');
          const bonus=total.locator('[data-bonus-key="specificSkill"]');
          await refine.selectOption('12');
          await grade.selectOption('A');
          // The stage-five poison shield also grants 25% at each of +13 and +15.
          assert.equal((await effects.textContent()).match(/毒液之盾・神秘幻滅、毒液沼澤傷害 \+25%（已套用）/g)?.length,2);
          assert.equal(await bonus.textContent(),'100%');
          assert.match(await effects.textContent(),/武器 S 級起啟用技能平衡/);
          await refine.selectOption('15');
          await grade.selectOption('S');
          assert.equal(await bonus.textContent(),'120%');
          assert.match(await effects.textContent(),/神秘幻滅\)・技能冷卻時間減少 \+2\.5秒（已套用）/);
          assert.match(await effects.textContent(),/神秘幻滅\)（已啟用對應技能平衡）/);
          await refine.selectOption('20');
          await grade.selectOption('SS');
          assert.equal(await bonus.textContent(),'170%');
          assert.match(await effects.textContent(),/神秘幻滅\) SS 級・爆擊最終傷害 \+10%/);
          await skill.selectOption('毀滅彗星');
          assert.match(await effects.textContent(),/神秘幻滅\)・技能冷卻時間減少 \+2\.5秒（適用技能 神秘幻滅）/);
          await fourthWeaponEnchant.selectOption('server:善惡能量(毀滅彗星)');
          await refine.selectOption('12');
          await grade.selectOption('A');
          assert.equal(await bonus.textContent(),'50%');
          assert.match(await effects.textContent(),/毀滅彗星\)（武器 S 級起啟用技能平衡）・道具 68137/);
          await refine.selectOption('20');
          await grade.selectOption('SS');
          assert.equal(await bonus.textContent(),'120%');
          assert.match(await p.locator('#skillMultiplierEnergyStatus').textContent(),/技能平衡 445%/);
          assert.match(await effects.textContent(),/毀滅彗星\) SS 級・爆擊最終傷害 \+10%/);
          await skill.selectOption('神秘幻滅');
          assert.equal(await bonus.textContent(),'50%');
          await refine.selectOption(oldRefine);
          await grade.selectOption(oldGrade);
          await skill.selectOption(oldSkill);
          await gearSpecs.evaluate((el,open)=>el.open=open,initiallyOpen);
        }
        await fourthWeaponEnchant.selectOption('server:善惡能量(冰刃斬)');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/善惡能量\(冰刃斬\)（已啟用對應技能平衡|目前技能不符）/);
        await job.selectOption('風鷹狩獵者');
        assert.deepEqual(await weaponIds(),['700065','510091']);
        assert.equal(await weaponModels.inputValue(),'');
        await job.selectOption('禁咒魔導士');
        await skill.selectOption('冰刃斬');
        assert.equal(await p.locator('#frontCard4').inputValue(),'300621');
        assert.equal(await p.locator('#frontCard4Second').inputValue(),'300621');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/升級時間支配者卡片（需先選擇有卡槽的裝備）/);
        await weaponModels.selectOption('640037');
        const timeCardEffects=await p.locator('#damageLoadoutEffects li')
          .filter({hasText:'武器卡片 升級時間支配者卡片・全體型魔法傷害'}).allTextContents();
        assert.equal(timeCardEffects.filter(line=>line.includes('+15%（已套用）')).length,4);
        assert.equal(timeCardEffects.filter(line=>line.includes('+10%（已套用）')).length,2);
        assert.equal(await total.locator('[data-bonus-key="weaponFinal4"]').textContent(),'20%');
        assert.equal(await total.locator('[data-bonus-key="weaponFinal5"]').textContent(),'20%');
        assert.equal(await p.locator('#damageShadowGradeTotal').textContent(),'30');
        assert.equal(await p.locator('#damagePetSelection').inputValue(),'9163');
        assert.equal(await p.locator('#backSlot9Crystal').inputValue(),'特殊暴傷');
        assert.equal(await p.locator('#damageReduction').inputValue(),'99.93');
        await undoPreset.click();
        assert.equal(await mode.inputValue(),'physical');
        assert.equal(await p.locator('#frontSlot4').inputValue(),initialWeapon);
        assert.equal(await p.locator('#backSlot5Enchant3').inputValue(),'312189');

        await presetType.selectOption('physical');
        await rangeField.selectOption('');
        const headPreview=p.locator('#damagePresetContents li').filter({hasText:'頭上｜'});
        assert.match(await headPreview.textContent(),/虛幻刻印\(斬擊\)Lv\.5.*伊斯加爾特幻象Lv\.3/);
        await applyPreset.click();
        assert.equal(await rangeField.inputValue(),'近距離');
        await weaponModels.selectOption('640037');
        assert.equal(await thirdWeaponEnchant.inputValue(),'68102');
        weaponEffects=await p.locator('#damageLoadoutEffects').textContent();
        assert.match(weaponEffects,/善意之石 Lv\.5・ATK \+125/);
        assert.match(weaponEffects,/善意之石 Lv\.5 B 級・P\.ATK \+25/);
        assert.match(weaponEffects,/善意之石 Lv\.5 SS 級・物理終傷 \+5%（已套用）/);
        assert.equal(await p.locator('#frontEnchant0-3').inputValue(),'69808');
        for(const [hole,id] of [[4,'68533'],[3,'68539'],[2,'68545']]){
          assert.equal(await p.locator('#frontEnchant3-'+hole).inputValue(),id);
        }
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/特級威力星團 SS 級・物理終傷 \+10%（已套用）/);
        await rangeField.selectOption('遠距離');
        assert.match(await headPreview.textContent(),/虛幻刻印\(貫穿\)Lv\.5/);
        assert.match(await armorPreview.textContent(),/特級靈巧尼夫.*特級名弓星雲.*特級專注星團/);
        assert.equal(await p.locator('#frontEnchant0-3').inputValue(),'69808');
        await applyPreset.click();
        assert.equal(await p.locator('#frontEnchant0-3').inputValue(),'69813');
        for(const [hole,id] of [[4,'68536'],[3,'68540'],[2,'68547']]){
          assert.equal(await p.locator('#frontEnchant3-'+hole).inputValue(),id);
        }
        assert.equal(await rangeField.inputValue(),'遠距離');
        assert.equal(await p.locator('#frontEnchant0-4').inputValue(),'69803');
        assert.equal(await p.locator('#frontEnchant2-4').inputValue(),'69594');

        const finalMultipliers=()=>p.locator('.damage-final-multipliers dd').allTextContents();
        await p.locator('#damageCriticalFormula').selectOption('skill');
        for(const type of ['physical','magic']){
          await presetType.selectOption(type);
          for(const stage of ['1','2','3','4','5']){
            await presetStage.selectOption(stage);
            await applyPreset.click();
            assert.equal(await mode.inputValue(),type);
            if(Number(stage)>=4){
              const boots=type==='magic' ? ['墮落','(IRO)墮落的呻吟 [1] #69393','69442'] :
                ['龍靴','(IRO)傳奇龍靴 [1] #470345','69439'];
              assert.equal(await p.locator('#frontSlot7').inputValue(),boots[0]);
              assert.equal(await p.locator('#frontSlot7 option[value="'+boots[0]+'"]').count(),1);
              assert.ok((await p.locator('#damagePresetContents').textContent()).includes(boots[1]));
              assert.equal(await p.locator('#frontEnchant7-3').inputValue(),boots[2]);
              assert.equal(await lowerPicker.inputValue(),stage==='4'?(type==='magic'?'420160':'420381'):'420569');
              if(stage==='4' && type==='physical')assert.match(await lowerPicker.locator('option:checked').textContent(),/^目前裝備｜/);
              else assert.equal(await lowerPicker.locator('option[value="420381"]').count(),0);
              assert.equal(await p.locator('#frontEnchant0-2').inputValue(),type==='magic'?'68752':'68746');
              const headThird=stage==='4' ? (type==='magic'?'68739':'68737') : (type==='magic'?'69823':'69813');
              assert.equal(await p.locator('#frontEnchant0-3').inputValue(),headThird);
              assert.equal(await p.locator('#frontEnchant0-4').inputValue(),stage==='4'?'68735':'69803');
              assert.equal(await p.locator('#damageGraceStone1').isChecked(),false);
              assert.equal(await p.locator('#frontVariant6').inputValue(),'480471');
              assert.equal(await p.locator('#frontEnchant6-3').inputValue(),type==='magic'?'68992':'68991');
              assert.equal(await p.locator('#frontEnchant6-4').inputValue(),type==='magic'?'69001':'69000');
              assert.ok(await p.locator('#damageCrystalOlympusBonus').isHidden());
            }
            assert.equal(await p.locator('#damageCriticalFormula').inputValue(),'skill');
            assert.match(await p.locator('#damageCriticalStatus').textContent(),/^技爆版・爆傷 ×/);
            for(const slot of [0,1,2,3])assert.notEqual(await p.locator('#damageCostume'+slot+'UrStone').inputValue(),'');
            assert.equal(Boolean(await p.locator('#damagePetUrStone').inputValue()),Number(stage)>=3);
            if(stage==='3'){
              const stone=type==='magic'?'魔法範圍石':'物理範圍石';
              assert.equal(await p.locator('#damagePetUrStone').inputValue(),stone);
              assert.ok((await p.locator('#damageLoadoutEffects').textContent()).includes('寵物裝備・'+stone+' Lv.3（請先選擇寵物裝備）'));
            }
            if(type==='magic' && stage==='4'){
              assert.equal(await p.locator('#damageCostume0UrStone').inputValue(),'全屬性魔法終傷石');
              assert.equal(await damageBonus('elementFinal'),90);
            }
            if(stage==='5'){
              assert.equal(await p.locator('#backSlot4Enchant3').inputValue(),type==='magic'?'69700':'custom');
              assert.equal(await p.locator('#backSlot4Crystal').inputValue(),'暴傷');
              const stones=await p.locator('.damage-costume select[id$="UrStone"]').evaluateAll(selects=>selects.map(select=>select.value));
              const damageType=type==='magic'?'魔法':'物理';
              const penetrationStone=damageType+'滲透石';
              assert.deepEqual(stones,[penetrationStone,penetrationStone,'爆擊連擊石',damageType+'連擊石']);
              assert.match(await p.locator('#damagePresetContents').textContent(),/爆擊連擊石 Lv\.3（75 層）/);
              assert.match(await p.locator('#damagePresetContents').textContent(),/(?:物理|魔法)連擊石 Lv\.3（100 層）/);
              const criticalStacks=p.locator('#damageCostume2UrStoneStacks');
              const skillStacks=p.locator('#damageCostume3UrStoneStacks');
              assert.equal(await criticalStacks.inputValue(),'75');
              assert.equal(await skillStacks.inputValue(),'100');
              const targetDefense=p.locator(type==='magic'?'#damageTargetMDEF':'#damageTargetDEF');
              await targetDefense.fill('129');
              assert.equal(await damageBonus('penetrationFinal'),57.6);
              assert.equal(await damageBonus('comboDamage'),175);
              const previousFormula=await formulaMode.inputValue();
              for(const formula of ['panel','detailed']){
                await formulaMode.selectOption(formula);
                assert.deepEqual(await finalMultipliers(),['×1.576','×2.75','×4.334']);
              }
              await p.locator('#damageDetailedFields').evaluate(details=>details.open=true);
              const manualPenetration=p.locator('#detail-penetrationFinal');
              await manualPenetration.fill('10');
              assert.deepEqual(await finalMultipliers(),['×1.676','×2.75','×4.609']);
              await formulaMode.selectOption('panel');
              assert.deepEqual(await finalMultipliers(),['×1.576','×2.75','×4.334']);
              await formulaMode.selectOption('detailed');
              await manualPenetration.fill('0');
              await formulaMode.selectOption(previousFormula);
              for(const slot of ['頭上','頭中']){
                const effect=p.locator('#damageLoadoutEffects li').filter({hasText:'競標'+slot+'・'+penetrationStone});
                assert.match(await effect.textContent(),/已套用 \+28\.8%/);
              }
              await targetDefense.fill('130');
              assert.equal(await damageBonus('penetrationFinal'),62.4);
              assert.deepEqual(await finalMultipliers(),['×1.624','×2.75','×4.466']);
              await targetDefense.clear();
              for(const stacks of [criticalStacks,skillStacks])await stacks.evaluate(input=>input.closest('details').open=true);
              await criticalStacks.fill('60');
              await skillStacks.fill('80');
              assert.equal(await damageBonus('comboDamage'),140);
              assert.deepEqual(await finalMultipliers(),['×1.24','×2.40','×2.976']);
            }
            assert.equal(await p.locator('#damageRefine0').inputValue(),stage==='1'?'14':stage==='5'?'30':'20');
            assert.equal(await p.locator('#damageRefine0 option[value="15"]').count(),0);
            assert.equal(await p.locator('#backSlot4CrystalLevel').inputValue(),({1:'1',2:'4',3:'6',4:'8',5:'10'})[stage]);
            if(stage==='3'){
              assert.equal(await p.locator('#frontEnchant3-4').inputValue(),type==='magic'?'29002':'4996');
              assert.equal(await p.locator('#frontEnchant3-3').inputValue(),'310735');
              assert.equal(await p.locator('#frontEnchant6-3').inputValue(),type==='magic'?'68000':'67999');
              assert.equal(await p.locator('#frontEnchant6-4').inputValue(),type==='magic'?'67995':'67997');
            }
            if(stage==='2' || stage==='3'){
              assert.equal(await p.locator('#frontVariant6').inputValue(),type==='magic'?'480351':'480352');
              assert.equal(await p.locator('#frontEnchant6-2').inputValue(),type==='magic'?'312618':'312638');
              if(stage==='2' || type==='magic')assert.equal(await p.locator('#frontSlot8').inputValue(),type==='magic'?'循環徽章（秋）':'循環徽章（冬）');
              if(stage==='2')assert.equal(await p.locator('#frontSlot9').inputValue(),type==='magic'?'星際咒術徽章':'星際創造徽章');
            }
            if(stage==='1' && type==='physical'){
              assert.match(await p.locator('#frontSlot6').inputValue(),/火焰符文斗篷/);
              assert.equal(await p.locator('#frontCard0').inputValue(),'4403');
            }
          }
        }
        await reloadAndRestore(p);
        assert.equal(await p.locator('#frontEnchant3-4').inputValue(),'68535');
        assert.equal(await p.locator('#frontEnchant3-3').inputValue(),'67446');
        assert.equal(await p.locator('#frontEnchant3-2').inputValue(),'67459');
        assert.equal(await p.locator('#damageCostume2UrStoneStacks').inputValue(),'60');
        assert.equal(await p.locator('#damageCostume3UrStoneStacks').inputValue(),'80');
        assert.equal(await damageBonus('comboDamage'),140);
        const starEnchant=p.getByLabel('頭下專屬附魔',{exact:true});
        assert.equal(await starEnchant.inputValue(),'69599');
        assert.deepEqual(await starEnchant.locator('option').evaluateAll(elements=>elements.map(option=>option.value)),
          ['','69594','69599']);
        assert.equal(await p.locator('#frontGuideEnchants2').inputValue(),'');
        const lowerEffects=(await p.locator('#damageLoadoutEffects li').filter({hasText:'頭下專屬附魔'}).allTextContents()).join(' ');
        assert.match(lowerEffects,/全屬性 \+10.*全特殊屬性 \+10/);
        assert.match(lowerEffects,/全階級魔法傷害 \+30%.*全種族魔法傷害 \+30%.*全體型魔法傷害 \+30%/);
        const coelacanthEffects=(await p.locator('#damageLoadoutEffects li').filter({hasText:'頭上卡片 升級的腔棘魚卡片'}).allTextContents()).join(' ');
        assert.match(coelacanthEffects,/S\.MATK \+20.*全階級魔法傷害 \+20%.*對全屬性魔物的魔法攻擊增加 \+10%/);
        const armorStar=p.locator('#frontEnchant3-2');
        const noStarSize=await damageBonus('size');
        await armorStar.selectOption('310687');
        assert.equal(await damageBonus('size'),noStarSize);
        await armorStar.selectOption('310688');
        assert.equal(await damageBonus('size'),noStarSize+100);
        await armorStar.selectOption('');
        assert.equal(await p.locator('#frontCard4Second').inputValue(),'300621');
        assert.equal(await total.locator('[data-bonus-key="weaponFinal5"]').textContent(),'20%');
        const olympusThird=p.locator('#frontEnchant6-3');
        const olympusFourth=p.locator('#frontEnchant6-4');
        assert.equal(await olympusThird.inputValue(),'68992');
        assert.equal(await olympusFourth.inputValue(),'69001');
        for(const [select,options] of [
          [olympusThird,['','68991','68992','68993']],
          [olympusFourth,['','69000','69001','69002']]
        ])assert.deepEqual(await select.locator('option').evaluateAll(elements=>elements.map(option=>option.value)),options);
        await olympusThird.selectOption('68993');
        await olympusFourth.selectOption('69002');
        assert.equal(await damageBonus('H.PLUS'),15);
        // The armor/card set contributes −20% alongside the mantle enchant's +20%.
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/粗暴者龍影鎧甲-LT・全屬性傷害抗性 -20%（已套用）/);
        assert.equal(await damageBonus('全屬性傷害抗性%'),0);
        assert.equal(await damageBonus('受到的全屬性傷害%'),-28);
        assert.equal(await damageBonus('受物理／魔法攻擊時魔法效果解除 Lv.5 觸發機率%'),15);
        const olympusEffects=(await p.locator('#damageLoadoutEffects li').filter({hasText:'披肩第'}).allTextContents()).join(' ');
        assert.match(olympusEffects,/免疫被施放任何魔法/);
        assert.match(olympusEffects,/免疫擊退/);
        await p.locator('#frontSlot6').selectOption('生命');
        const lifeCape=p.getByLabel('披肩裝備型號',{exact:true});
        assert.deepEqual(await options(lifeCape),['','480349','480350','480351','480352']);
        await lifeCape.selectOption('480351');
        const lifeEffects=p.locator('#damageLoadoutEffects');
        assert.match(await lifeEffects.textContent(),/生命循環：秋・技能 SP 消耗 \+15%（已套用）/);
        const lifeFourth=p.locator('#frontEnchant6-4');
        const lifeThird=p.locator('#frontEnchant6-3');
        const lifeSecond=p.locator('#frontEnchant6-2');
        assert.deepEqual(await options(lifeFourth),['','67994','67995','67996','67997','67998']);
        assert.deepEqual(await options(lifeThird),['','67999','68000','68001']);
        assert.deepEqual(await options(lifeSecond),['','312618']);
        await lifeFourth.selectOption('67995');
        await lifeThird.selectOption('68000');
        await lifeSecond.selectOption('312618');
        assert.match(await lifeEffects.textContent(),/殿堂的智慧 B 級・MATK \+375（已套用）/);
        assert.match(await lifeEffects.textContent(),/殿堂能量\(真理\) SS 級・S\.MATK \+60%（已套用）/);
        assert.match(await lifeEffects.textContent(),/秋天的生命20Lv・S\.MATK \+20（已套用）/);
        await mode.selectOption('physical');
        await rangeField.selectOption('近距離');
        await lifeCape.selectOption('480349');
        assert.deepEqual(await options(lifeSecond),['','312578']);
        assert.match(await lifeEffects.textContent(),/生命循環：春 C 級・近距離物理傷害 \+7%（已套用）/);
        await lifeCape.selectOption('480350');
        assert.deepEqual(await options(lifeSecond),['','312598']);
        assert.match(await lifeEffects.textContent(),/生命循環：夏 C 級・遠距離物理傷害 \+7%（適用條件：遠距離）/);
        await rangeField.selectOption('遠距離');
        assert.match(await lifeEffects.textContent(),/生命循環：夏 C 級・遠距離物理傷害 \+7%（已套用）/);
        await lifeCape.selectOption('480352');
        assert.deepEqual(await options(lifeSecond),['','312638']);
        assert.match(await lifeEffects.textContent(),/生命循環：冬 C 級・CRI \+10（已套用）/);
        await p.locator('#frontSlot6').selectOption('吉芬');
        assert.deepEqual(await options(lifeCape),['','480065','480066','480067','480068']);
        await lifeCape.selectOption('480066');
        await mode.selectOption('magic');
        const geffenPair=p.getByLabel('吉芬披肩搭配鎧甲',{exact:true});
        await p.locator('.damage-front-specs').evaluate(details=>details.open=true);
        const geffenArmorRefine=p.getByLabel('鎧甲精煉',{exact:true});
        await geffenArmorRefine.selectOption('');
        await geffenPair.selectOption('光明聖耀戰袍');
        assert.match(await lifeEffects.textContent(),/魔法屏障披肩・MATK \+50（已套用）/);
        assert.doesNotMatch(await lifeEffects.textContent(),/魔法屏障披肩・全屬性魔法傷害 \+5%/);
        await geffenArmorRefine.selectOption('20');
        assert.match(await lifeEffects.textContent(),/魔法屏障披肩・變動詠唱 -10%（已套用）/);
        await geffenPair.selectOption('魔法護身長袍');
        assert.match(await lifeEffects.textContent(),/魔法屏障披肩・ASPD \+10%（已套用）/);
        assert.deepEqual(await options(lifeSecond),['','67124']);
        assert.deepEqual(await options(lifeThird),['','67112','67115','67100','67103','67109']);
        assert.deepEqual(await options(lifeFourth),['','67094','67097','67121','server:黑夜吉芬的詠頌 Lv.3']);
        await lifeSecond.selectOption('67124');
        await lifeThird.selectOption('67115');
        await lifeFourth.selectOption('server:黑夜吉芬的詠頌 Lv.3');
        assert.match(await lifeEffects.textContent(),/黑夜吉芬能量\(解放\) C 級・MATK \+300（已套用）/);
        assert.match(await lifeEffects.textContent(),/黑夜吉芬能量\(真理\) Lv\.3 S 級・全種族魔法傷害 \+30%（已套用）/);
        assert.match(await lifeEffects.textContent(),/黑夜吉芬的詠頌 Lv\.3（繁星效果待確認）/);
        await lifeCape.selectOption('480068');
        assert.match(await lifeEffects.textContent(),/暴力魔法披肩・攻擊時有低機率在 10 秒內每秒恢復 350 HP 與 20 SP/);
        await presetType.selectOption('magic');
        await presetStage.selectOption('1');
        await applyPreset.click();
        assert.deepEqual(await weaponIds(),['640049','640050']);
        await weaponModels.selectOption('640050');
        assert.match(await p.locator('#frontCard4 option:checked').textContent(),/雷根修蘆科學家/);
        await presetStage.selectOption('2');
        await job.selectOption('契靈士');
        await applyPreset.click();
        assert.deepEqual(await weaponIds(),['550061']);
        assert.equal(await weaponModels.inputValue(),'550061');
        await reloadAndRestore(p);
        assert.equal(await job.inputValue(),'契靈士');
        assert.equal(await weaponModels.inputValue(),'550061');

        await job.selectOption('禁咒魔導士');
        await skill.selectOption('冰刃斬');
        await applyCollection.uncheck();
        await presetType.selectOption('magic');
        await presetStage.selectOption('2');
        await applyPreset.click();
        const appliedStats=p.locator('#damageAppliedGearStats');
        const applied=key=>appliedStats.locator('[data-bonus-key="'+key+'"]');
        assert.equal(await applied('SPL').textContent(),'+14');
        assert.equal(await applied('CON').textContent(),'+9');
        assert.equal(await applied('matk').textContent(),'+240');
        assert.equal(await total.locator('[data-bonus-key="SPL"]').textContent(),'14');
        const baseSpl=Number(await p.locator('#damagePlan-SPL').inputValue());
        assert.match(await p.locator('#damagePlanEffective-SPL').textContent(),new RegExp('含加成 '+(baseSpl+14)+'（'));
        const matk=p.getByLabel('面板 MATK 前段',{exact:true});
        await matk.fill('1000');
        assert.equal(await p.locator('#damageEffectiveAttack').textContent(),'實際 MATK 1,240');
        const matkRear=p.getByLabel('面板 MATK 後段',{exact:true});
        const attackTotal=total.locator('[data-bonus-key="attack"]');
        const readHit=async()=>Number((await p.locator('#damageBefore').textContent()).replaceAll(',',''));
        const inactiveAtk=p.getByLabel('面板 ATK 前段',{exact:true});
        const inactiveAtkRear=p.getByLabel('面板 ATK 後段',{exact:true});
        await inactiveAtk.fill('300');
        await inactiveAtkRear.fill('450');
        assert.equal(await p.locator('#damageAtkSum').textContent(),'750');
        assert.equal(await attackTotal.textContent(),'1,240');
        await inactiveAtk.clear();
        await inactiveAtkRear.clear();
        await matkRear.fill('0');
        assert.equal(await attackTotal.textContent(),'1,000');
        const singlePartHit=await readHit();
        assert.ok(singlePartHit>0);
        await matkRear.fill('1000');
        assert.equal(await p.locator('#damageMatkSum').textContent(),'2,000');
        assert.equal(await attackTotal.textContent(),'2,000','the game panel already contains the flat MATK bonus');
        assert.ok(Math.abs(await readHit()-2*singlePartHit)<.04);
        assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('starro_damage_loadout')).damageMatkRear),'1000');
        await matkRear.clear();
        await matk.clear();
        assert.equal(await p.locator('#damageEffectiveAttack').textContent(),'目前固定加成 MATK +240');
        const gearToggle=p.getByRole('checkbox',{name:'繁星技能平衡',exact:true});
        await gearToggle.uncheck();
        assert.match(await p.locator('#damageMessage').textContent(),/繁星技能平衡與裝備效果目前關閉/);
        assert.ok(await p.locator('#damageAppliedGearSection').isHidden());
        assert.ok(await p.locator('#damagePlanEffective-SPL').getAttribute('hidden')!==null);
        await gearToggle.check();

        assert.equal(await armorVariant.inputValue(),'');
        await armorVariant.selectOption('450386');
        assert.equal(await armorEnchant.inputValue(),'29002');
        assert.equal(await armorCluster.inputValue(),'310688');
        assert.equal(await armorNebula.inputValue(),'');
        await presetType.selectOption('physical');
        await applyPreset.click();
        assert.equal(await armorVariant.inputValue(),'450386');
        assert.equal(await armorEnchant.inputValue(),'4996');
        assert.equal(await armorCluster.inputValue(),'310685');
        await presetType.selectOption('magic');

        await p.locator('.skill-multiplier-advanced > summary').click();
        await planLevel.fill('285');
        await p.locator('#damagePlan-INT').fill('100');
        await p.locator('#damagePlan-SPL').fill('50');
        await applyPlan.check();
        await mode.selectOption('magic');
        const manualPanel=p.locator('#damageManualPanel');
        const manualPanelWasOpen=await manualPanel.evaluate(details=>details.open);
        await manualPanel.evaluate(details=>details.open=false);
        await p.getByRole('link',{name:'前往手填傷害加成'}).click();
        assert.equal(new URL(p.url()).hash,'#damageManualPanel');
        for(const term of ['patk','smatk','crate'])assert.ok(await p.locator('#panel-'+term).isVisible());
        await manualPanel.evaluate((details,open)=>{
          details.open=open;
          history.replaceState(null,'',location.pathname+location.search);
        },manualPanelWasOpen);
        const detailedFields=p.locator('#damageDetailedFields');
        const detailedFieldsWereOpen=await detailedFields.evaluate(details=>details.open);
        await formulaMode.selectOption('detailed');
        assert.ok(await p.locator('#damagePanelAttacks').isHidden());
        await detailedFields.evaluate(details=>details.open=false);
        await p.getByRole('link',{name:'前往六段輸入'}).click();
        assert.equal(new URL(p.url()).hash,'#damageDetailedFields');
        assert.ok(await p.locator('#detail-weaponMatk').isVisible());
        await detailedFields.evaluate((details,open)=>{
          details.open=open;
          history.replaceState(null,'',location.pathname+location.search);
        },detailedFieldsWereOpen);
        await formulaMode.selectOption('panel');
        await armorNebula.selectOption('67446');
        await armorCluster.selectOption('67459');
        const cloudEffects=await p.locator('#damageLoadoutEffects li').filter({hasText:'魔力星雲Lv.5・'}).allTextContents();
        assert.deepEqual(cloudEffects.map(line=>line.split('・').at(-1)),['MATK +50（已套用）','MATK +50（已套用）','MATK +100（已套用）']);
        const clusterEffects=await p.locator('#damageLoadoutEffects li').filter({hasText:'咒術星團Lv.5'}).allTextContents();
        assert.ok(clusterEffects.some(line=>line.includes('D 級・MATK +75（已套用）')));
        assert.ok(clusterEffects.some(line=>line.includes('S 級・S.MATK +15（已套用）')));
        assert.ok(clusterEffects.some(line=>line.includes('S 級・全屬性魔法傷害 +12%（已套用）')));
        await presetStage.selectOption('1');
        await applyPreset.click();
        assert.equal(await applied('SPL').textContent(),'+7','grade C and pure INT supply separate bonuses');
        assert.equal(await p.locator('#damagePlan-SPL').inputValue(),'50');
        assert.equal(await p.locator('#damagePlanEffective-SPL').textContent(),'含加成 57（+7）');
        await job.selectOption('元素支配者');
        const traitBefore=await p.locator('#damageMatkEstimate').textContent();
        const effectiveMatk=async()=>Number((await p.locator('#damageEffectiveAttack').textContent()).replace(/^實際 MATK |,/g,''));
        const panelBefore=await effectiveMatk();
        await weaponModels.selectOption('540079');
        assert.equal(await p.locator('#damageMatkEstimate').textContent(),traitBefore);
        assert.equal(await effectiveMatk(),panelBefore+240);

        await applyPlan.uncheck();
        await job.selectOption('盧恩龍爵');
        await skill.selectOption('風暴衝擊');
        await presetType.selectOption('physical');
        await presetStage.selectOption('2');
        await applyPreset.click();
        assert.equal(await applied('POW').textContent(),'+12');
        assert.equal(await applied('atk').textContent(),'+150');
        assert.equal(await p.locator('#damageEffectiveAttack').textContent(),'目前固定加成 ATK +150');
        const atk=p.getByLabel('面板 ATK 前段',{exact:true});
        const atkRear=p.getByLabel('面板 ATK 後段',{exact:true});
        assert.ok(await matk.isVisible());
        assert.ok(await matkRear.isVisible());
        await atk.fill('800');
        await atkRear.fill('500');
        assert.equal(await p.locator('#damageAtkSum').textContent(),'1,300');
        assert.match(await physicalFormula.textContent(),/後段 ATK × 1\.5/);
        const physicalParts=p.locator('#physicalBreakdown');
        assert.match(await physicalParts.textContent(),/前段 1,600/);
        await atk.fill('700');
        await atkRear.fill('600');
        assert.match(await physicalParts.textContent(),/前段 1,400/);
        await atk.fill('800');
        await atkRear.fill('500');
        assert.equal(await attackTotal.textContent(),'1,300','the game panel already contains the flat ATK bonus');
        assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('starro_damage_loadout')).damageAtkRear),'500');
        await atkRear.clear();
        await atk.clear();

        await p.locator('#damageAttackArea').selectOption('area');
        await presetStage.selectOption('5');
        await applyPreset.click();
        const bonusValue=key=>total.locator('[data-bonus-key="'+key+'"]');
        assert.equal(await p.locator('#backSlot6Enchant3').inputValue(),'69707');
        assert.equal(await p.locator('#backSlot8Enchant3').inputValue(),'69698');
        assert.equal(await p.locator('#backSlot9Enchant3').inputValue(),'69705');
        assert.equal(await bonusValue('shadowPhysicalAreaFinal').textContent(),'15%');
        assert.equal(await bonusValue('shadowSkillFinal').textContent(),'6%');
        assert.equal(await bonusValue('sizeFinal').textContent(),'6%');
        const armorShadow=p.locator('#backSlot4Enchant3');
        await armorShadow.evaluate(select=>select.closest('details').open=true);
        await armorShadow.selectOption('69707');
        await p.locator('#backSlot4Grade').selectOption('D');
        assert.equal(await bonusValue('sizeFinal').textContent(),'6%');
        assert.match(await armorShadow.locator('..').locator('..').textContent(),/同名效果無法疊加/);
        await p.locator('#backSlot6Grade').selectOption('');
        assert.equal(await bonusValue('sizeFinal').textContent(),'2%');
        await p.locator('#damageAttackArea').selectOption('single');
        assert.equal(await bonusValue('shadowPhysicalAreaFinal').count(),0);

        await presetType.selectOption('magic');
        await p.locator('#damageAttackArea').selectOption('area');
        await applyPreset.click();
        assert.equal(await armorShadow.inputValue(),'69700');
        const earringShadow=p.locator('#backSlot8Enchant3');
        assert.equal(await earringShadow.inputValue(),'69704');
        for(const slot of ['backSlot4','backSlot8']){
          assert.equal(await p.locator('#'+slot+'Grade').inputValue(),'S');
          assert.equal(await p.locator('#'+slot+'Crystal').inputValue(),'暴傷');
          assert.equal(await p.locator('#'+slot+'CrystalLevel').inputValue(),'10');
        }
        assert.equal(await p.locator('#backSlot9Enchant3').inputValue(),'69705');
        assert.equal(await bonusValue('shadowMagicAreaFinal').textContent(),'15%');
        assert.equal(await bonusValue('shadowSkillFinal').textContent(),'6%');
        assert.equal(await bonusValue('shadowPhysicalAreaFinal').count(),0);
        const shadowEffects=p.locator('#damageLoadoutEffects');
        const checkedHuajinEffects=(await shadowEffects.locator('li').filter({hasText:'華金本體'}).allTextContents()).join(' ');
        for(const effect of [
          /影子鎧甲華金本體・MHP \+5,000（角色素質）/,/影子手套華金本體・MATK \+300（已套用）/,
          /影子盾牌華金本體・MRES \+50（已套用）/,/影子鞋子華金本體・被治癒量 \+25%（已套用）/,
          /影子鞋子華金本體・部分恢復道具的 HP 恢復效果 \+25%（已套用）/,
          /影子耳環華金本體・MATK \+25%（已套用）/,/影子墜子華金本體・ATK \+25%（適用物理）/
        ])assert.match(checkedHuajinEffects,effect);
        const gloveShadow=p.locator('#backSlot5');
        const originalGlove=await gloveShadow.inputValue();
        await gloveShadow.fill('+9 (#1270018)');
        assert.match(await shadowEffects.textContent(),/影子手套華金本體・MATK \+190（已套用）/);
        await gloveShadow.fill('+9 (#1270021)');
        assert.equal(await shadowEffects.locator('li').filter({hasText:'影子手套華金本體'}).count(),0);
        await gloveShadow.fill(originalGlove);
        const skillWithEarring=await damageBonus('allSkill');
        await earringShadow.evaluate(select=>select.closest('details').open=true);
        await earringShadow.selectOption('');
        assert.equal(await damageBonus('allSkill'),skillWithEarring-8);
        await earringShadow.selectOption('69704');
        await p.locator('#damageAttackArea').selectOption('single');
        assert.equal(await bonusValue('shadowMagicAreaFinal').count(),0);
        assert.equal(await damageBonus('allSkill'),skillWithEarring);
        await p.locator('#damageAttackArea').selectOption('area');
        await reloadAndRestore(p);
        assert.equal(await armorShadow.inputValue(),'69700');
        assert.equal(await earringShadow.inputValue(),'69704');
        assert.equal(await bonusValue('shadowMagicAreaFinal').textContent(),'15%');
        assert.equal(await damageBonus('allSkill'),skillWithEarring);

        await p.evaluate(()=>localStorage.setItem('starro_damage_loadout',JSON.stringify({
          damageCostume0UrStone:'解除石',damageCostume1UrStone:'全屬性魔法終傷石',
          damageCostume3UrStone:'距離石',damageUseCollection:false
        })));
        await reloadAndRestore(p);
        const stone=slot=>p.locator('#damageCostume'+slot+'UrStone');
        assert.equal(await stone(0).inputValue(),'');
        assert.equal(await stone(1).inputValue(),'全屬性魔法終傷石');
        assert.equal(await stone(3).inputValue(),'距離石');
        assert.equal(await stone(1).locator('option[value="無敵石"]').count(),0);
        for(const slot of [0,1,2,3])await stone(slot).evaluate(select=>select.closest('details').open=true);
        await mode.selectOption('physical');
        await p.locator('#damageAttackRange').selectOption('近距離');
        await stone(0).selectOption('近距離物理終傷石');
        assert.equal(await bonusValue('shadowMeleeFinal').textContent(),'90%');
        await p.locator('#damageAttackRange').selectOption('遠距離');
        assert.equal(await bonusValue('shadowMeleeFinal').count(),0);
        await stone(0).selectOption('遠距離物理終傷石');
        assert.equal(await bonusValue('rangedFinal').textContent(),'90%');
        await stone(1).selectOption('物理滲透石');
        await p.locator('#damageTargetDEF').fill('109');
        assert.equal(await bonusValue('penetrationFinal').textContent(),'24%');
        await stone(3).selectOption('物理滲透石');
        assert.equal(await bonusValue('penetrationFinal').textContent(),'48%');
        await stone(2).selectOption('爆擊連擊石');
        const stacks=p.locator('#damageCostume2UrStoneStacks');
        await stacks.fill('75');
        assert.equal(await bonusValue('comboDamage').count(),0);
        await p.locator('#damageCriticalFormula').selectOption('skill');
        assert.equal(await bonusValue('comboDamage').textContent(),'75%');
        await stacks.fill('76');
        assert.equal(await bonusValue('comboDamage').count(),0);
        await stacks.fill('75');
        await mode.selectOption('magic');
        assert.ok(await p.locator('#damageTargetDEF').isHidden());
        await stone(1).selectOption('魔法滲透石');
        await p.locator('#damageTargetMDEF').fill('129');
        assert.equal(await bonusValue('penetrationFinal').textContent(),'28.8%');
        await stone(0).selectOption('屬性克制石');
        assert.equal(await bonusValue('element').textContent(),'50%');
        await job.selectOption('禁咒魔導士');
        await skill.selectOption('冰刃斬');
        await p.locator('#damageMatk').fill('1000');
        const amount=async id=>{
          const field=p.locator(id);
          const label=await field.textContent();
          if(id==='#damageAfter' && label.endsWith('K')){
            const full=Number((await field.getAttribute('title')).replaceAll(',',''));
            assert.equal(label,Math.floor(full/1000).toLocaleString('zh-TW')+'K');
            return full;
          }
          return Number(label.replaceAll(',',''));
        };
        const oneStoneDamage=await amount('#damageAfter');
        await stone(3).selectOption('魔法滲透石');
        assert.equal(await bonusValue('penetrationFinal').textContent(),'57.6%');
        assert.ok(Math.abs(await amount('#damageAfter')-oneStoneDamage*1.576/1.288)<0.03);
        await stone(3).selectOption('再次施放石');
        assert.equal(await bonusValue('recastChance').textContent(),'60%');
        assert.ok(Math.abs(await amount('#damageRecastExpected')-1.6*await amount('#damageAfter'))<0.03);
        await formulaMode.selectOption('detailed');
        assert.equal(await bonusValue('penetrationFinal').textContent(),'28.8%');
        await reloadAndRestore(p);
        assert.equal(await stacks.inputValue(),'75');
        assert.equal(await p.locator('#damageTargetMDEF').inputValue(),'129');
        await skill.selectOption('毀滅彗星');
        await p.locator('#damageDetailedFields').evaluate(details=>details.open=true);
        await p.locator('#detail-traitMatk').fill('1000');
        const targetElement=p.locator('#damageTrainingElement');
        const attackConversion=p.locator('#damageConvertedElement');
        await p.evaluate(()=>{
          const bonuses=document.querySelector('#damageElementBonuses');
          bonuses.closest('details').open=true;
          document.querySelector('#damageAttackElement').closest('details').open=true;
        });
        await p.locator('#damageElementBonus-magic-neutral').fill('100');
        await p.locator('#damageElementBonus-magic-fire').fill('500');
        await p.locator('#damageFireBloom').check();
        for(const formula of ['panel','detailed']){
          await formulaMode.selectOption(formula);
          await targetElement.selectOption('neutral');
          const neutralDamage=await amount('#damageAfter');
          assert.ok(neutralDamage>0);
          assert.equal(await bonusValue('elementMagic').textContent(),'100%');
          await targetElement.selectOption('earth');
          assert.ok(Math.abs(await amount('#damageAfter')-neutralDamage*2)<0.03);
          assert.equal(await bonusValue('hitElementEffectiveness').textContent(),'200%');
          await attackConversion.selectOption('fire');
          assert.equal(await bonusValue('elementMagic').textContent(),'500%');
          assert.ok(Math.abs(await amount('#damageAfter')-neutralDamage*6)<0.07);
          assert.match(await p.locator('#damageElementStatus').textContent(),/地屬性目標不套用萬紫千紅/);
          await attackConversion.selectOption('');
        }
        await mode.selectOption('physical');
        await formulaMode.selectOption('panel');
        await p.locator('#damageAtk').fill('1000');
        await formulaMode.selectOption('detailed');
        await p.locator('#detail-weaponAtk').fill('1000');
        await p.locator('#damageElementBonus-physical-holy').fill('100');
        await p.locator('#damageAttackElement').selectOption('neutral');
        for(const formula of ['panel','detailed']){
          await formulaMode.selectOption(formula);
          await targetElement.selectOption('neutral');
          const neutralDamage=await amount('#damageAfter');
          assert.ok(neutralDamage>0);
          await targetElement.selectOption('dark');
          const darkDamage=await amount('#damageAfter');
          assert.ok(Math.abs(darkDamage-neutralDamage*2)<0.03);
          const front= formula==='detailed' ? await amount('#damageDetailedResults [data-bonus-key="stage1"]') : 0;
          const back= formula==='detailed' ? await amount('#damageDetailedResults [data-bonus-key="stage3"]') : 1;
          await attackConversion.selectOption('holy');
          assert.equal(await bonusValue('elementAttack').textContent(),'100%');
          assert.ok(Math.abs(await amount('#damageAfter')-darkDamage*(front+2*back)/(front+back))<0.03);
          await attackConversion.selectOption('');
        }
        await p.locator('#frontSlot4').selectOption('神話');
        await weaponModels.selectOption('640011');
        assert.match(await weaponModels.locator('option:checked').textContent(),/鋼鐵魔杖-LT/);
        assert.deepEqual(await newEnchantValues(thirdWeaponEnchant),['66593','66598']);
        const weaponRefine=p.getByLabel('武器精煉',{exact:true});
        await weaponRefine.evaluate(select=>select.closest('details').open=true);
        await weaponRefine.selectOption('21');
        const weaponGrade=p.getByLabel('武器評級',{exact:true});
        await weaponGrade.selectOption('A');
        await thirdWeaponEnchant.selectOption('66593');
        let mythicEffects=await p.locator('#damageLoadoutEffects').textContent();
        assert.match(mythicEffects,/物理能量 5Lv C 級・P\.ATK \+28/);
        assert.match(mythicEffects,/物理能量 5Lv B 級・POW \+10/);
        assert.match(mythicEffects,/物理能量 5Lv A 級・對全屬性魔物的物理攻擊增加 \+18%/);
        assert.doesNotMatch(mythicEffects,/物理能量 5Lv S 級/);
        await mode.selectOption('magic');
        await weaponGrade.selectOption('S');
        await thirdWeaponEnchant.selectOption('66598');
        mythicEffects=await p.locator('#damageLoadoutEffects').textContent();
        assert.match(mythicEffects,/魔法能量 5Lv C 級・S\.MATK \+28/);
        assert.match(mythicEffects,/魔法能量 5Lv S 級・對全體型魔物的魔法攻擊增加 \+18%/);
        assert.deepEqual(await energyOptions(),['生體能量(神秘幻滅)','生體能量(毀滅彗星)']);
        await fourthWeaponEnchant.selectOption('server:生體能量(神秘幻滅)');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/生體能量\(神秘幻滅\)（目前技能不符）/);
        await p.locator('#frontSlot4').selectOption('懺悔');
        await weaponModels.selectOption('640014');
        assert.deepEqual(await newEnchantValues(thirdWeaponEnchant),['66593','66598']);
        await thirdWeaponEnchant.selectOption('66598');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/魔法能量 5Lv S 級・對全體型魔物的魔法攻擊增加 \+18%/);
        assert.deepEqual(await energyOptions(),['悔恨能量(豔紅魔矢)','悔恨能量(冰刃斬)']);
        await fourthWeaponEnchant.selectOption('server:悔恨能量(冰刃斬)');
        await skill.selectOption('冰刃斬');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/悔恨能量\(冰刃斬\)（已啟用對應技能平衡）/);
        await job.selectOption('阿莉緹亞');
        assert.equal(await weaponModels.inputValue(),'590103');
        assert.deepEqual(await energyOptions(),[]);
        assert.match(await fourthWeaponEnchant.textContent(),/此職業尚無已核對的能量/);
        await skill.selectOption('大地尖刺');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/懺悔覺醒鐵錘 B 級・雷霆召喚、大地尖刺 \+12%（已套用）/);
        await job.selectOption('深淵追跡者');
        await weaponModels.selectOption('510028');
        await mode.selectOption('physical');
        await skill.selectOption('靈巧刺擊');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/懺悔覺醒靈劍 B 級・靈巧刺擊 \+10%（已套用）/);
        await job.selectOption('樞機主教');
        await skill.selectOption('聖光打擊(書)');
        await mode.selectOption('magic');
        await formulaMode.selectOption('detailed');
        const energyStatus=p.locator('#skillMultiplierEnergyStatus');
        for(const [family,id,label] of [
          ['神話','540011','生體能量'],['懺悔','540015','悔恨能量'],['善惡','550088','善惡能量']
        ]){
          await gearToggle.uncheck();
          await weaponModels.evaluate(select=>{select.closest('details').open=false;});
          await p.locator('#frontSlot4').selectOption(family);
          assert.ok(await gearToggle.isChecked());
          assert.ok(await weaponModels.isVisible());
          await gearToggle.uncheck();
          await weaponModels.selectOption(id);
          assert.ok(await gearToggle.isChecked());
          assert.ok((await energyOptions()).includes(label+'(聖光打擊)'));
          assert.ok(!(await energyOptions()).some(name=>name.includes('冰刃斬')));
          assert.match(await energyStatus.textContent(),/目前 \+0%/);
          const before=await amount('#damageAfter');
          assert.ok(before>0);
          await gearToggle.uncheck();
          await fourthWeaponEnchant.selectOption('server:'+label+'(聖光打擊)');
          assert.ok(await gearToggle.isChecked());
          assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('starro_damage_loadout')).damageUseGear),true);
          assert.match(await energyStatus.textContent(),/已啟用繁星技能平衡 484%/);
          assert.ok(Math.abs(await amount('#damageAfter')-before*5.84)<0.05);
        }
        await skill.selectOption('制裁謳歌');
        assert.match(await energyStatus.textContent(),/適用其他技能。繁星技能平衡 \+0%/);
        await skill.selectOption('聖光打擊(書)');
        await gearToggle.uncheck();
        assert.match(await energyStatus.textContent(),/目前 \+0%/);
        await gearToggle.check();
        assert.match(await energyStatus.textContent(),/已啟用繁星技能平衡 484%/);
        await p.locator('#damageEquipmentSearch summary').click();
        await p.getByLabel('加入部位',{exact:true}).selectOption('鎧甲');
        await p.getByLabel('裝備名稱或編號',{exact:true}).fill('450357');
        await p.getByRole('button',{name:/加入 粗暴者龍影鎧甲-LT/}).click();
        assert.equal(await armorVariant.inputValue(),'450357');
        assert.equal(await p.locator('#frontCatalogId3').inputValue(),'');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/粗暴者龍影鎧甲-LT・MHP \+15%（角色素質）/);
        const armorRefine=p.getByLabel('鎧甲精煉',{exact:true});
        await armorRefine.evaluate(select=>select.closest('details').open=true);
        await armorRefine.selectOption('20');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/對中、大型對象的魔法傷害 \+30%（已套用）/);
        await armorVariant.selectOption('');
        assert.doesNotMatch(await p.locator('#damageLoadoutEffects').textContent(),/粗暴者龍影鎧甲-LT/);
        await p.getByLabel('裝備名稱或編號',{exact:true}).fill('2301');
        await p.getByRole('button',{name:'加入 棉襯衫',exact:true}).click();
        assert.equal(await p.locator('#frontCatalogId3').inputValue(),'2301');
        const previousWeapon=await p.locator('#frontSlot4').inputValue();
        await p.getByText('影子裝備預設',{exact:true}).click();
        const shadowPreset=p.getByLabel('影子階段',{exact:true});
        const shadowPresetType=p.getByLabel('影子配裝類型',{exact:true});
        const applyShadowPreset=p.getByRole('button',{name:'套用影子裝備',exact:true});
        await shadowPreset.selectOption('master');
        await applyShadowPreset.click();
        assert.match(await p.locator('#backSlot4').inputValue(),/^\+10 影子樞機主教鎧甲/);
        assert.match(await p.locator('#backSlot5').inputValue(),/^\+10 影子大師手套/);
        await shadowPreset.selectOption('basic');
        await shadowPresetType.selectOption('physical');
        await applyShadowPreset.click();
        assert.match(await p.locator('#backSlot8').inputValue(),/^\+10 影子神力猛瑪之力耳環 \(#24681\)/);
        assert.match(await p.locator('#backSlot6').inputValue(),/影子純淨神盾/);
        await shadowPreset.selectOption('middle');
        await shadowPresetType.selectOption('magic');
        await applyShadowPreset.click();
        assert.match(await p.locator('#backSlot4').inputValue(),/影子真魔力礦石鎧甲/);
        assert.match(await p.locator('#backSlot6').inputValue(),/影子清澈神盾/);
        await shadowPreset.selectOption('advanced');
        await applyShadowPreset.click();
        assert.match(await p.locator('#backSlot5').inputValue(),/^\+10 \(JRO\)華麗金屬手套/);
        assert.equal(await p.locator('#backSlot5Grade').inputValue(),'');
        assert.equal(await p.locator('#backSlot5Crystal').inputValue(),'無');
        assert.equal(await p.locator('#frontSlot4').inputValue(),previousWeapon);
        await reloadAndRestore(p);
        assert.equal(await p.locator('#frontCatalogId3').inputValue(),'2301');
        assert.match(await p.locator('#backSlot5').inputValue(),/華麗金屬手套/);
        await p.locator('#damageHeadgearPresets summary').click();
        const headgearPreset=p.getByLabel('頭中下套裝',{exact:true});
        const applyHeadgear=p.getByRole('button',{name:'套用頭中下裝備',exact:true});
        await p.getByRole('checkbox',{name:'繁星技能平衡',exact:true}).check();
        await mode.selectOption('magic');
        await headgearPreset.selectOption('scarf');
        await applyHeadgear.click();
        assert.equal(await p.locator('#frontCatalogId1').inputValue(),'2204');
        assert.equal(await p.locator('#frontVariant2').inputValue(),'420425');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/全種族魔法傷害 \+15%（已套用）/);
        await p.locator('#frontEnchant2-4').selectOption('69599');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/頭下專屬附魔 絕望之神的念想Lv\.5/);
        await headgearPreset.selectOption('magicStar');
        await applyHeadgear.click();
        assert.equal(await p.locator('#frontVariant2').inputValue(),'420301');
        assert.equal(await p.locator('#frontEnchant2-4').inputValue(),'');
        await mode.selectOption('physical');
        await headgearPreset.selectOption('morroc');
        await applyHeadgear.click();
        assert.deepEqual(await p.locator('#frontCard1,#frontCard7,#frontCard8,#frontCard9').evaluateAll(nodes=>nodes.map(n=>n.value)),
          ['4148','27321','27323','27322']);
        await p.locator('#frontEnchant2-4').selectOption('69594');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/頭下專屬附魔 絕望之神的魂火Lv\.5/);
        assert.equal(await p.locator('#frontCatalogId3').inputValue(),'2301');
        await talisman.fill('空中要塞護身符');
        await p.getByLabel('護身符精煉',{exact:true}).selectOption('20');
        await p.getByLabel('護身符評級',{exact:true}).selectOption('A');
        await p.getByLabel('護身符第 3 洞附魔',{exact:true}).selectOption('69954');
        await p.getByLabel('護身符第 4 洞附魔',{exact:true}).selectOption('69963');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/空中怒焰 Lv\.3 D 級・ATK \+400（已套用）/);
        await p.locator('#frontEnchant10-3').selectOption('69955');
        await p.locator('#frontEnchant10-4').selectOption('69965');
        const fortressTotals=()=>p.locator('#damageTotalValues').textContent();
        assert.match(await fortressTotals(),/魔法效果解除 Lv.5 觸發機率15%/);
        await p.locator('#frontEnchant10-3').selectOption('69956');
        assert.match(await fortressTotals(),/魔法免疫（含治癒術）100%/);
        await p.locator('#damageRefine10').selectOption('19');
        assert.doesNotMatch(await fortressTotals(),/魔法免疫（含治癒術）/);
        await p.locator('#damageRefine10').selectOption('20');
        await talisman.fill('拜歐斯護身符');
        assert.equal(await p.locator('#frontEnchant10-4').inputValue(),'');
        await p.locator('#frontEnchant10-4').selectOption('69902');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/冥夜怒焰 Lv\.5 B 級・P\.ATK \+6（已套用）/);
        await p.getByLabel('一般裝備 鞋子',{exact:true}).selectOption('超越');
        await p.locator('.damage-front-specs summary').click();
        await p.getByLabel('鞋子精煉',{exact:true}).selectOption('20');
        await p.getByLabel('鞋子第 3 洞附魔',{exact:true}).selectOption('69439');
        await p.getByLabel('鞋子第 4 洞附魔',{exact:true}).selectOption('69435');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/國王施密特的鬥志 Lv\.5 S 級・全階級物理傷害 \+30%（已套用）/);
        await p.getByLabel('超越鞋 LT 的覺醒效果已觸發',{exact:true}).check();
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/覺醒餓熊威力（已觸發）・POW \+100（角色素質）/);
        await p.getByLabel('一般裝備 鞋子',{exact:true}).selectOption('萬神');
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/萬神殿之靴.*?全體型物理傷害 \+60%（已套用）/);
        assert.doesNotMatch(await p.locator('#damageLoadoutEffects').textContent(),/國王施密特的鬥志 Lv\.5 S 級|覺醒餓熊威力（已觸發）/);
        await reloadAndRestore(p);
        assert.equal(await talisman.inputValue(),'拜歐斯護身符');
        assert.equal(await p.locator('#frontEnchant10-4').inputValue(),'69902');
        assert.equal(await p.locator('#frontEnchant7-4').inputValue(),'69435');
        await p.locator('.skill-multiplier-advanced > summary').click();
        await planLevel.fill('285');
        await applyPlan.uncheck();
        await applyCollection.uncheck();
        await p.locator('#damageUseGear').uncheck();
        await mode.selectOption('magic');
        await formulaMode.selectOption('panel');
        await p.locator('#damageReduction').selectOption('0');
        await p.getByLabel('面板 MATK 前段',{exact:true}).fill('1000');
        await p.getByText('無詠唱、冷卻與 DPS',{exact:true}).click();
        const cooldown=p.locator('#damageBaseCooldown');
        await cooldown.fill('0');
        await p.locator('#damageCastDex').fill('210');
        await p.locator('#damageCastInt').fill('109');
        assert.equal(await p.locator('#damageDps').textContent(),'—');
        await p.locator('#damageCastInt').fill('110');
        assert.match(await p.locator('#damageCastStatus').textContent(),/530／530 · 7 招／秒/);
        assert.ok(Math.abs(await amount('#damageDps')-7*await amount('#damageAfter'))<0.05);
        await cooldown.fill('0.5');
        assert.match(await p.locator('#damageCooldownStatus').textContent(),/剩餘冷卻 0.5 秒/);
        assert.ok(Math.abs(await amount('#damageDps')-2*await amount('#damageAfter'))<0.03);
        await cooldown.clear();
        const originalDex=await p.locator('#damagePlan-DEX').inputValue();
        await p.locator('#damageApplyPresetStats').check();
        await presetType.selectOption('magic');
        await presetStage.selectOption('5');
        await applyPreset.click();
        assert.equal(await p.locator('#damagePlan-DEX').inputValue(),'130');
        assert.equal(await p.locator('#damagePlan-INT').inputValue(),'130');
        assert.equal(await p.locator('#damagePlan-SPL').inputValue(),'110');
        assert.equal(await p.locator('#damagePlanBasicSummary').getAttribute('data-over-budget'),'false');
        assert.equal(await p.locator('#damagePlanTraitSummary').getAttribute('data-over-budget'),'false');
        assert.equal(await applyPlan.isChecked(),true);
        await undoPreset.click();
        assert.equal(await p.locator('#damagePlan-DEX').inputValue(),originalDex);
        assert.equal(await applyPlan.isChecked(),false);
        const comparison=p.locator('#damagePresetCastComparison');
        assert.equal(await comparison.locator('tr').count(),5);
        await job.selectOption('禁咒魔導士');
        await skill.selectOption('毀滅彗星');
        assert.equal(await cooldown.inputValue(),'20');
        await skill.selectOption('冰刃斬');
        assert.equal(await cooldown.inputValue(),'0.45');
        await cooldown.fill('0.55');
        await skill.selectOption('毀滅彗星');
        assert.equal(await cooldown.inputValue(),'20');
        await skill.selectOption('冰刃斬');
        assert.equal(await cooldown.inputValue(),'0.55');
        await p.locator('#damageResetSkillCooldown').click();
        assert.equal(await cooldown.inputValue(),'0.45');
        await p.evaluate(()=>{
          const item={group:'自訂收藏',row:299999,name:'驗收無詠收藏',effect:'DEX+70、INT+35、技能冷卻時間-0.15秒。'};
          localStorage.setItem('starro_collection_selected',JSON.stringify(['自訂收藏|299999|驗收無詠收藏']));
          window.StarroConfig.replace({features:{catalog:{items:[item]}}});
          const book=document.getElementById('damageCostume0Affix5');
          book.value='UR服飾魔法書(冷卻)';
          book.dispatchEvent(new Event('input',{bubbles:true}));
          const seconds=document.getElementById('damageCostume0Affix5Value');
          seconds.value='0.6';
          seconds.dispatchEvent(new Event('input',{bubbles:true}));
        });
        await applyCollection.check();
        await presetStage.selectOption('1');
        const first=comparison.locator('tr[data-stage="1"]');
        assert.match(await first.textContent(),/餘 .*點/);
        assert.match(await first.textContent(),/冷卻石換成/);
        await p.getByRole('button',{name:'套用門檻推薦',exact:true}).click();
        assert.equal(await p.locator('#damageCostume0Affix5').inputValue(),'UR服飾魔法書(冷卻)');
        assert.notEqual(await p.locator('#damageCostume3UrStone').inputValue(),'冷卻石');
        assert.match(await p.locator('#damageCastStatus').textContent(),/素質無變動詠唱 · 53\d／530/);
        assert.match(await p.locator('#damageCooldownStatus').textContent(),/技能無冷卻/);
        await undoPreset.click();
        await applyCollection.uncheck();
        await p.locator('#damageUseGear').uncheck();
        await cooldown.fill('0');
        await p.locator('#damageCastDex').fill('200');
        await p.locator('#damageCastInt').fill('100');
        await p.locator('#damageConsumables > summary').click();
        await p.locator('#damageSupportSkills > summary').click();
        assert.equal(await p.locator('#damageSupportOptions').count(),0);
        const npcBuffs=p.locator('#damageUseNpcBuffs');
        await npcBuffs.check();
        assert.match(await p.locator('#damageSupportStatus').textContent(),/變動詠唱 -20%.*FLEE \+5.*SP 自然恢復速度 \+100%/);
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/神威祈福・(?:ATK|MATK) \+25（已套用）/);
        assert.match(await p.locator('#damageNpcStatus').textContent(),/已套用 7 招.*MATK [+]25/);
        assert.equal(await p.locator('#damageLoadoutEffects li').filter({hasText:'神威祈福・MATK'}).count(),1);
        await npcBuffs.uncheck();
        const baseline = await amount('#damageAfter');
        const juice = p.locator('#damageUseSpeedJuice');
        const aspd = p.locator('#damageAspdStatus');
        await p.locator('#damageUseLimitPotion').check();
        await p.locator('#damageUseImperialFeast').check();
        await p.locator('#damageUseAlmightyRice').check();
        assert.ok(await amount('#damageAfter')>baseline);
        assert.match(await p.locator('#damageCastStatus').textContent(),/素質無變動詠唱 · 548／530/);
        await npcBuffs.check();
        assert.match(await p.locator('#damageCastStatus').textContent(),/578／530/);
        await p.locator('#damageBaseAspd').fill('186');
        await p.locator('#damageBaseAgi').fill('100');
        await juice.check();
        await p.locator('#damageUseGuarana').check();
        await p.locator('#damageSpeedPotion').selectOption('awakening');
        assert.match(await aspd.textContent(),/估算 ASPD 193 · 已達 193/);
        await p.locator('#damageMeasuredAspd').fill('190');
        assert.match(await aspd.textContent(),/實測 ASPD 190 · 距 193 還差 3/);
        assert.match(await p.locator('#damageCastStatus').textContent(),/5 招／秒/);
        await reloadAndRestore(p);
        assert.equal(await juice.isChecked(),true);
        assert.equal(await npcBuffs.isChecked(),true);
        assert.match(await aspd.textContent(),/實測 ASPD 190/);
        await p.locator('#damageRecommendConsumables').check();
        await presetType.selectOption('magic');
        await presetStage.selectOption('4');
        await applyPreset.click();
        assert.equal(await p.locator('#damageSpeedPotion').inputValue(),'auto');
        assert.equal(await p.locator('#damageMeasuredAspd').inputValue(),'');
        await undoPreset.click();
        assert.equal(await p.locator('#damageMeasuredAspd').inputValue(),'190');
        await p.locator('#damageVip > summary').click();
        const vipOptions=p.locator('#damageVipOptions input');
        const castMargin=async()=>comparison.locator('tr td:first-of-type').evaluateAll(cells=>cells.map(cell=>{
          const n=Number(cell.textContent.match(/\d+/)?.[0] ?? 0);
          return cell.textContent.includes('差') ? -n : n;
        }));
        await p.locator('#damageOptimizePoints').uncheck();
        const beforeVip=await castMargin();
        const damageWithoutVip=await amount('#damageAfter');
        for(const input of await vipOptions.all())await input.check();
        assert.equal(await p.locator('#damageVipTotals').textContent(),'全基本素質 +10 · MaxHP／MaxSP 各 +10% · ATK／MATK 各 +5% · 精煉成功率 +1%');
        assert.match(await p.locator('#damageVipPerks').textContent(),/經驗 \+50%.*掉寶率 \+25%.*最高 5 次.*副本點數 \+55%.*掛機點數 13 點/);
        assert.equal((await p.locator('#damageVipBuffs').textContent()).match(/加速術/g)?.length,1);
        assert.match(await p.locator('#damageCastStatus').textContent(),/608／530/);
        assert.deepEqual(await castMargin(),beforeVip.map(margin=>margin+30));
        assert.ok(await amount('#damageAfter')>damageWithoutVip);
        const vipCast=p.locator('#damageUseVipBuffs');
        assert.equal(await vipCast.isChecked(),false);
        const agiPoints=p.locator('#damagePointBuff-2');
        await agiPoints.evaluate(el=>el.click());
        const independentCost=await p.locator('#damagePointBuffStatus').textContent();
        assert.match(independentCost,/已知消耗 5／300 點/);
        await vipCast.evaluate(el=>el.click());
        assert.equal(await p.locator('#damagePointBuffStatus').textContent(),independentCost);
        assert.ok(await agiPoints.isChecked());
        await agiPoints.evaluate(el=>el.click());
        assert.match(await p.locator('#damageVipSupportStatus').textContent(),/已套用 11 招/);
        assert.doesNotMatch(await p.locator('#damageVipSupportStatus').textContent(),/奧丁/);
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/祝福讚歌・POW \+10/);
        await p.locator('#damageVip-diamond').uncheck();
        assert.match(await p.locator('#damageVipSupportStatus').textContent(),/已套用 7 招/);
        await vipCast.evaluate(el=>el.click());
        assert.match(await p.locator('#damageVipTotals').textContent(),/全基本素質 \+5 · MaxHP／MaxSP 各 \+5%/);
        assert.match(await p.locator('#damageCastStatus').textContent(),/593／530/);
        await reloadAndRestore(p);
        assert.equal(await p.locator('#damageVip-copper').isChecked(),true);
        assert.equal(await p.locator('#damageVip-diamond').isChecked(),false);
        await p.locator('#damagePointBuffs > summary').click();
        const pointsStatus=p.locator('#damagePointBuffStatus');
        const budget=p.locator('#damagePointBudget');
        assert.equal(await p.locator('#damagePointBuffOptions input[type="checkbox"]').count(),59);
        assert.equal(await p.locator('#damagePointBuffOptions .point-buff-icon').count(),59);
        assert.equal(await p.locator('#damagePointBuff-61').isChecked(),false);
        assert.match(await pointsStatus.textContent(),/0／300 點 · 剩餘 300 點/);
        const damageWithoutPoints=await amount('#damageAfter');
        await p.locator('#damagePointBuff-2').evaluate(el=>el.click());
        await p.locator('#damagePointSelection button').click();
        assert.equal(await p.locator('#damagePointBuff-2').isChecked(),false);
        assert.deepEqual(await p.locator('#damagePointBuffOptions > details > summary').allTextContents(),
          ['一般技能','VIP銅卡','VIP銀卡','VIP金卡']);
        for(const [tier,ids] of [['VIP銅卡',[26,28]],['VIP銀卡',[40]],['VIP金卡',[54,56,58,60]]]){
          const group=p.locator('#damagePointBuffOptions details').filter({has:p.getByText(tier,{exact:true})});
          await group.locator('summary').click();
          for(const id of ids)await group.locator('#damagePointBuff-'+id).check();
        }
        assert.match(await pointsStatus.textContent(),/225／300 點 · 剩餘 75 點/);
        assert.ok(await amount('#damageAfter')>damageWithoutPoints);
        await budget.fill('224');
        assert.match(await pointsStatus.textContent(),/超出 1 點/);
        assert.equal(await amount('#damageAfter'),damageWithoutPoints);
        await budget.fill('300');
        await p.locator('#damageVip > summary').click();
        await p.locator('#damageVip-copper').uncheck();
        assert.match(await pointsStatus.textContent(),/195／300 點.*2 項未達使用條件/);
        await p.locator('#damageVip-copper').check();
        await p.locator('#damagePointBuffOptions summary').filter({hasText:'一般技能'}).click();
        await p.getByLabel('鮪魚派對',{exact:true}).check();
        assert.equal(await p.locator('#damagePointBuff-12Cost').count(),0);
        await p.locator('#damagePointBuff-2').check();
        await p.locator('#damagePointBuff-7').check();
        assert.match(await p.locator('#damagePointSummary').textContent(),/10／10 招/);
        assert.ok(await p.locator('#damagePointBuff-3').isDisabled());
        await p.locator('#damagePointBuff-7').uncheck();
        await p.locator('#damagePointBuff-2').uncheck();
        assert.match(await pointsStatus.textContent(),/245／300 點 · 剩餘 55 點/);
        await reloadAndRestore(p);
        assert.match(await pointsStatus.textContent(),/245／300 點 · 剩餘 55 點/);

        await p.locator('#damageType').selectOption('magic');
        await p.locator('#damageFormulaMode').selectOption('panel');
        await p.locator('#damageMatk').fill('1000');
        await p.evaluate(()=>localStorage.setItem('starro_research_saved',JSON.stringify({current:{support:5},target:{},notes:{}})));
        await reloadAndRestore(p);
        const useResearch=p.locator('#damageUseResearch');
        await useResearch.check();
        await p.locator('#damagePointBuffs').evaluate(details=>details.open=true);
        await p.locator('#damageAutoPointBuffs').check();
        assert.match(await pointsStatus.textContent(),/輔助科技節省 25%.*自動補入 奧丁之神力/);
        const withExtraBuff=await amount('#damageAfter');
        await p.locator('#damagePointBuffs').evaluate(details=>details.open=true);
        await p.locator('#damageAutoPointBuffs').uncheck();
        assert.match(await pointsStatus.textContent(),/183\.75／300 點/);
        assert.doesNotMatch(await pointsStatus.textContent(),/自動補入/);
        assert.ok(withExtraBuff>await amount('#damageAfter'));
        await p.locator('#damageAutoPointBuffs').check();
        await useResearch.uncheck();
        assert.match(await pointsStatus.textContent(),/245／300 點/);
        await p.evaluate(()=>localStorage.removeItem('starro_research_saved'));
        await reloadAndRestore(p);
        await p.locator('#damageUseGear').check();
        const equippedCape=p.locator('#frontSlot6');
        const capeBefore=await equippedCape.inputValue();
        const savedGear=()=>p.evaluate(()=>localStorage.getItem('starro_damage_loadout'));
        const saveBefore=await savedGear();
        const comparisonPanel=p.locator('#damageEquipmentComparison');
        await p.locator('#damageCompareTopLink').click();
        assert.equal(new URL(p.url()).hash,'#damageEquipmentComparison');
        assert.equal(await comparisonPanel.evaluate(panel=>panel.open),true);
        const comparisonSlot=p.locator('#damageCompareSlot');
        const comparisonItemA=p.locator('#damageCompareItemA');
        const comparisonItemB=p.locator('#damageCompareItemB');
        assert.equal(await comparisonSlot.inputValue(),'');
        assert.equal(await p.getByRole('button',{name:'比較生命披與吉芬披',exact:true}).count(),0);
        assert.equal(await p.locator('#damageCompareResults').isHidden(),true);
        await comparisonSlot.selectOption('頭上');
        assert.equal(await comparisonItemB.locator('option[value="400401"]').count(),0);
        await comparisonSlot.selectOption('披肩');
        assert.deepEqual(await Promise.all([comparisonItemA.inputValue(),comparisonItemB.inputValue()]),['','']);
        for(const [id,role] of [
          ['480065','近物'],['480066','法系／治療'],['480067','遠物'],['480068','坦型／物魔通用'],
          ['480349','近物'],['480350','遠物'],['480351','法系'],['480352','爆擊通用']
        ])assert.ok((await comparisonItemB.locator('option[value="'+id+'"]').textContent()).endsWith('｜'+role));
        await comparisonItemB.selectOption('480352');
        assert.equal(await p.locator('#damageCompareUsageB').textContent(),'適合爆擊通用');
        await comparisonItemA.selectOption('480066');
        await comparisonItemB.selectOption('480351');
        for(const side of ['A','B']){
          await p.locator('#damageCompareRefine'+side).selectOption('20');
          await p.locator('#damageCompareGrade'+side).selectOption('A');
        }
        const equipDamage=p.locator('#damageCompareDamage tr').first();
        const [geffen,life,change]=await equipDamage.locator('td').allTextContents();
        assert.ok(Number(life.replaceAll(',',''))>Number(geffen.replaceAll(',','')));
        assert.match(change,/^\+.*%$/);
        assert.match(await p.locator('#damageCompareStats').textContent(),/S\.MATK|MATK|魔法傷害/);
        const lifeSeason=p.locator('#damageCompareEnchantsB-2');
        assert.match(await lifeSeason.locator('option[value="312618"]').textContent(),/秋天的生命/);
        await lifeSeason.selectOption('312618');
        await p.locator('#damageCompareEnchantsB-3').selectOption('68000');
        await p.locator('#damageCompareEnchantsB-4').selectOption('67995');
        assert.ok(Number((await equipDamage.locator('td').nth(1).textContent()).replaceAll(',',''))>Number(life.replaceAll(',','')));
        await comparisonItemB.selectOption('480066');
        assert.equal(await p.locator('#damageCompareEnchantsB-2').inputValue(),'');
        assert.equal(await p.locator('#damageCompareEnchantsB-3').inputValue(),'');
        assert.equal(await p.locator('#damageCompareEnchantsB-4').inputValue(),'');
        assert.deepEqual(await equipDamage.locator('td').allTextContents(),[geffen,geffen,'0%']);
        const enchantA=p.locator('#damageCompareEnchantsA-2');
        const enchantB=p.locator('#damageCompareEnchantsB-2');
        await enchantB.selectOption('67124');
        const [unenchanted,enchanted]=await equipDamage.locator('td').allTextContents();
        assert.equal(unenchanted,geffen);
        assert.ok(Number(enchanted.replaceAll(',',''))>Number(unenchanted.replaceAll(',','')));
        assert.match(await p.locator('#damageCompareStats').textContent(),/全屬性魔法傷害/);
        await enchantA.selectOption('67124');
        assert.deepEqual(await equipDamage.locator('td').allTextContents(),[enchanted,enchanted,'0%']);
        assert.equal(await equippedCape.inputValue(),capeBefore);
        assert.equal(await savedGear(),saveBefore);
        await comparisonItemA.selectOption('current');
        assert.equal(await p.locator('#damageCompareEnchantsA').isHidden(),true);
        const currentSingle=(await p.locator('#damageHitSummary').textContent()).match(/平均單下 ([\d,.]+)/)[1];
        assert.equal(await equipDamage.locator('td').first().textContent(),currentSingle);
        assert.equal(await p.locator('#damageCompareDamage tr').nth(1).locator('td').first().textContent(),await p.locator('#damageDps').textContent());
        const finalDamage=p.locator('#panel-final');
        const priorFinal=await finalDamage.inputValue();
        const priorReduction=await reduction.inputValue();
        await reduction.selectOption('99.9999999999');
        assert.equal(await p.locator('#damageAfter').textContent(),'1');
        assert.deepEqual(await equipDamage.locator('td').allTextContents(),['1','1','0%']);
        await finalDamage.evaluate(input=>{input.closest('details').open=true;});
        await reduction.selectOption('99.93');
        await finalDamage.fill('-100000');
        assert.ok(await amount('#damageBefore')<0);
        assert.equal(await p.locator('#damageAfter').textContent(),'1');
        assert.deepEqual(await equipDamage.locator('td').allTextContents(),['1','1','0%']);
        await finalDamage.fill(priorFinal);
        await reduction.selectOption(priorReduction);
        await reloadAndRestore(p);
        assert.equal(await comparisonPanel.evaluate(panel=>panel.open),true);
        assert.equal(await comparisonSlot.inputValue(),'');
        assert.equal(await p.locator('#damageCompareResults').isHidden(),true);

        await job.selectOption('禁咒魔導士');
        await skill.selectOption('毀滅彗星');
        await comparisonSlot.selectOption('武器');
        await comparisonItemA.selectOption('640011');
        await comparisonItemB.selectOption('640011');
        assert.equal(await comparisonItemB.locator('option[value="510028"]').count(),0);
        const weaponEnergy=p.locator('#damageCompareEnchantsB-4');
        assert.deepEqual(await weaponEnergy.locator('option[value^="server:"]').allTextContents(),[
          '生體能量(神秘幻滅)','生體能量(毀滅彗星)'
        ]);
        await weaponEnergy.selectOption('server:生體能量(毀滅彗星)');
        const [withoutEnergy,withEnergy]=await equipDamage.locator('td').allTextContents();
        assert.ok(Number(withEnergy.replaceAll(',',''))>Number(withoutEnergy.replaceAll(',','')));
        await comparisonItemB.selectOption('640037');
        assert.deepEqual(await newEnchantValues(p.locator('#damageCompareEnchantsB-3')),['68102','68107']);
        assert.ok((await newEnchantValues(weaponEnergy)).every(id=>id.startsWith('server:')));

        await comparisonSlot.selectOption('鞋子');
        assert.deepEqual(await Promise.all([comparisonItemA.inputValue(),comparisonItemB.inputValue()]),['','']);
        await comparisonItemB.selectOption('470183');
        assert.match(await p.locator('#damageCompareEnchantsB-4 option[value="69436"]').textContent(),/國王施密特的魔力/);
        assert.match(await p.locator('#damageCompareEnchantsB-3 option[value="69442"]').textContent(),/覺醒暴走魔法/);
        await comparisonItemA.selectOption('470405');
        await comparisonItemB.selectOption('470405');
        const starSoulA=p.locator('#damageCompareEnchantsA-StarSoul');
        const starSoulB=p.locator('#damageCompareEnchantsB-StarSoul');
        const bootsSave=await savedGear();
        assert.deepEqual(await Promise.all([starSoulA.inputValue(),starSoulB.inputValue()]),['0','0']);
        await starSoulB.selectOption('7');
        const [withoutStarSoul,withStarSoul]=await equipDamage.locator('td').allTextContents();
        assert.ok(Number(withStarSoul.replaceAll(',',''))>Number(withoutStarSoul.replaceAll(',','')));
        await starSoulA.selectOption('7');
        assert.deepEqual(await equipDamage.locator('td').allTextContents(),[withStarSoul,withStarSoul,'0%']);
        assert.equal(await savedGear(),bootsSave);

        await p.evaluate(()=>{
          localStorage.removeItem('starro_damage_loadout');
          localStorage.removeItem(window.StarroCharacterStats.storageKey);
        });
        await p.goto(base+'/damage.html',{waitUntil:'domcontentloaded'});
        await expectBlank();
        await job.selectOption('禁咒魔導士');
        await reloadAndRestore(p);
        assert.equal(await job.inputValue(),'禁咒魔導士');
        assert.equal(await skill.inputValue(),'');
        await skill.selectOption('神秘幻滅');
        await p.locator('#damageDropGear > summary').click();
        await p.locator('#damageDropFull').click();
        const previousSet=await savedGear();
        await p.goto(base+'/skills.html',{waitUntil:'domcontentloaded'});
        await p.goto(base+'/damage.html',{waitUntil:'domcontentloaded'});
        await expectBlank();
        assert.equal(await savedGear(),previousSet);
        await loadPrevious(p);
        assert.equal(await skill.inputValue(),'神秘幻滅');
        assert.equal(await p.locator('#damageDropTotal').textContent(),'+98%');
        await p.reload({waitUntil:'domcontentloaded'});
        await expectBlank();
        await p.reload({waitUntil:'domcontentloaded'});
        await expectBlank();
        assert.equal(await savedGear(),previousSet);
        await loadPrevious(p);
        assert.equal(await skill.inputValue(),'神秘幻滅');
        assert.equal(await p.locator('#damageDropTotal').textContent(),'+98%');
        await p.evaluate(()=>localStorage.removeItem('starro_damage_loadout'));
        await p.reload({waitUntil:'domcontentloaded'});
        await expectBlank();
        await p.locator('#damageBulkEdit').click();
        await job.selectOption('禁咒魔導士');
        await skill.selectOption('神秘幻滅');
        // 從乾淨配裝直接選來源，整段流程都不手動切換爆擊公式。
        {
          const critical=p.locator('#damageCriticalFormula');
          const auto=p.locator('#damageAutoCritical');
          const reveal=async locator=>locator.evaluate(el=>{
            for(let node=el.parentElement;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
          });
          const selected=await p.evaluate(()=>localStorage.getItem('starro_collection_selected'));
          const setCollections=keys=>p.evaluate(keys=>{
            const key='starro_collection_selected';
            if(keys===null)localStorage.removeItem(key);
            else localStorage.setItem(key,keys);
            window.dispatchEvent(new StorageEvent('storage',{key}));
          },keys);
          await setCollections('[]');
          await p.locator('#damageMatk').fill('1000');
          const extra=p.locator('#panel-crit');
          await reveal(extra);
          await extra.fill('80');
          const normal=await amount('#damageBefore');
          assert.ok(normal>0);
          const expectHit=async (formula,factor)=>{
            assert.equal(await critical.inputValue(),formula);
            assert.equal(await critical.isDisabled(),formula!=='none');
            assert.ok(Math.abs(await amount('#damageBefore')-normal*factor)<0.05,formula+' ×'+factor);
          };
          await expectHit('none',1);
          await reveal(stone(0));
          await stone(0).selectOption('技能爆擊石');
          await expectHit('skill',1.4*1.7);
          assert.match(await auto.textContent(),/技爆版.*技能爆擊石/);
          await reveal(stone(1));
          await stone(1).selectOption('爆擊傷害石');
          await expectHit('crit',1.8*1.7);
          await stone(0).selectOption('');
          await expectHit('crit',1.8*1.7);
          await stone(1).selectOption('');
          await expectHit('none',1);
          await reveal(capeBook);
          await capeBook.selectOption('UR服飾魔法書(爆擊傷害)');
          await expectHit('crit',1.8*1.4);
          await capeBook.selectOption('UR服飾魔法書(技能爆擊)');
          await expectHit('skill',1.4*1.4);
          await capeBook.selectOption('');
          await expectHit('none',1);
          const half='特殊收藏|36|覺醒阿爾忒彌斯力量',full='特殊收藏|25|黑暗的祝聖信仰';
          await setCollections(JSON.stringify([half,full]));
          for(const [i,name] of ['鎧甲','手套','神盾','戰靴'].entries()){
            const row=p.locator('#backSlot'+(4+i));
            await reveal(row);
            await row.fill('+10 (JRO)華麗金屬'+name);
            assert.equal(await critical.inputValue(),i<2?'none':'crit');
          }
          assert.match(await auto.textContent(),/爆傷版.*黑暗的祝聖信仰/);
          await setCollections(JSON.stringify([half]));
          assert.match(await auto.textContent(),/技爆版.*覺醒阿爾忒彌斯力量/);
          await applyCollection.uncheck();
          assert.equal(await critical.inputValue(),'none');
          await applyCollection.check();
          await p.locator('#backSlot7').fill('(JRO)自訂名稱');
          assert.match(await auto.textContent(),/JRO 3／4 件/);
          assert.equal(await critical.inputValue(),'none');
          await job.selectOption('風鷹狩獵者');
          await skill.selectOption('漸進狙擊');
          assert.match(await auto.textContent(),/技爆版.*漸進狙擊/);
          await setCollections(selected);
          await p.evaluate(()=>localStorage.removeItem('starro_damage_loadout'));
          await p.reload({waitUntil:'domcontentloaded'});
          await p.locator('#damageBulkEdit').click();
          await job.selectOption('禁咒魔導士');
          await skill.selectOption('神秘幻滅');
        }
        assert.equal(await p.locator('#damageRecommendationTitle').textContent(),'古雲攻略配裝');
        await applyCollection.uncheck();
        await mode.selectOption('magic');
        const trainingElement=targetElement;
        assert.match(await p.locator('#damageTrainingTargetInfo').textContent(),/Lv.100・中型・無形種族・一般魔物・屬性 Lv.4/);
        assert.equal(await p.locator('#damageReduction').inputValue(),'99.93');
        assert.equal(await p.locator('#damageAttackPosition').inputValue(),'front');
        assert.equal(await p.locator('#damageAttackArea').inputValue(),'area');
        assert.equal(await formulaMode.inputValue(),'panel');
        assert.equal(await p.locator('#damageCriticalFormula').inputValue(),'none');
        assert.equal(await p.locator('#damageTargetMDEF').inputValue(),'50');
        assert.equal(await bonusValue('mdefMultiplier').textContent(),'70%');
        assert.equal(await trainingElement.locator('option').count(),10);
        await petSelection.selectOption('9185');
        assert.equal(await bonusValue('race').textContent(),'10%');
        await p.locator('#damageMatk').fill('1000');
        await attackConversion.evaluate(select=>select.closest('details').open=true);
        await attackConversion.selectOption('fire');
        const neutralHit=await amount('#damageBefore');
        assert.ok(neutralHit>0);
        await trainingElement.selectOption('earth');
        assert.equal(await bonusValue('hitElementEffectiveness').textContent(),'200%');
        assert.ok(Math.abs(await amount('#damageBefore')-2*neutralHit)<.04);
        await trainingElement.selectOption('fire');
        assert.equal(await amount('#damageAfter'),0);
        await petSelection.selectOption('');
        await front.selectOption('善惡');
        await weaponModels.selectOption('640036');
        await p.locator('.damage-front-specs').evaluate(details=>details.open=true);
        await p.locator('#damageRefine4').selectOption('20');
        await p.locator('#damageGrade4').selectOption('SS');
        const monsterRank=p.locator('#damageTrainingRank');
        await p.locator('#frontCard4').selectOption('300662');
        assert.match(await p.locator('#frontCard4 option:checked').textContent(),/夏迪思卡片（法）/);
        assert.equal(await bonusValue('rank').textContent(),'0%');
        await monsterRank.selectOption('boss');
        assert.equal(await bonusValue('rank').textContent(),'12%');
        await p.locator('#frontCard4Second').selectOption('300660');
        assert.equal(await bonusValue('rank').textContent(),'16%');
        assert.equal(await bonusValue('smatk').textContent(),'10');
        await monsterRank.selectOption('normal');
        assert.equal(await bonusValue('rank').textContent(),'16%');
        await p.locator('#frontCard4Second').selectOption('');
        await p.locator('#frontCard4').selectOption('300520');
        const effectRows=p.locator('#damageEffectRows');
        const priestCard=effectRows.locator('[data-effect-id="300520"]');
        assert.match(await priestCard.textContent(),/條件未達.*需搭配 貝雷波利卡片/);
        await p.locator('#frontCard4Second').selectOption('300507');
        assert.match(await priestCard.textContent(),/已套用S\.MATK \+5/);
        assert.equal(await bonusValue('race').textContent(),'10%');
        assert.equal(await bonusValue('size').textContent(),'70%');
        assert.equal(await bonusValue('smatk').textContent(),'5');
        await targetElement.selectOption('neutral');
        await attackConversion.selectOption('');
        await skill.selectOption('毀滅彗星');
        await fourthWeaponEnchant.selectOption('server:善惡能量(神秘幻滅)');
        const unmatchedComet=await amount('#damageBefore');
        assert.ok(unmatchedComet>0);
        await fourthWeaponEnchant.selectOption('server:善惡能量(毀滅彗星)');
        assert.ok(Math.abs(await amount('#damageBefore')-unmatchedComet*11.99)<.08);
        assert.equal(await bonusValue('specificSkill').textContent(),'120%');
        const awakening=p.getByRole('checkbox',{name:'魔法醒悟',exact:true});
        const upperMatk=p.locator('#damageMagicAwakeningMatk');
        await p.locator('#damageMatk').fill('1200');
        await p.locator('#damageMatkRear').fill('800');
        const normalComet=await amount('#damageBefore');
        const originalCometRatio=await p.locator('#skillMultiplierOriginal').inputValue();
        assert.equal(originalCometRatio,'17100');
        assert.equal(await awakening.isChecked(),false);
        await awakening.check();
        assert.equal(await p.locator('#damageMatkSum').textContent(),'2,000');
        assert.equal(await bonusValue('attack').textContent(),'2,577');
        assert.equal(await bonusValue('weaponMatkUpper').textContent(),'577');
        assert.match(await p.locator('#damageMagicAwakeningStatus').textContent(),/MATK \+577（繁星實測校正）/);
        assert.equal(await upperMatk.inputValue(),'');
        assert.ok(Math.abs(await amount('#damageBefore')-normalComet*2577/2000)<.05);
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),originalCometRatio);
        assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('starro_damage_loadout')).damageMagicAwakening),true);
        const priorSmatk=Number(await bonusValue('smatk').textContent());
        const awakeComet=await amount('#damageBefore');
        const measuredSmatk=p.getByLabel('面板 S.MATK',{exact:true});
        await measuredSmatk.fill('211');
        assert.equal(await bonusValue('smatk').textContent(),'211');
        const measuredComet=await amount('#damageBefore');
        assert.ok(Math.abs(measuredComet-awakeComet*311/(100+priorSmatk))<.06);
        const magicAmplification=p.locator('#damageMagicAmplification');
        const reducedComet=await amount('#damageAfter');
        assert.equal(await magicAmplification.isChecked(),false);
        await magicAmplification.check();
        assert.ok(Math.abs(await amount('#damageBefore')-measuredComet*1.5)<.03);
        assert.ok(Math.abs(await amount('#damageAfter')-reducedComet*1.5)<.03);
        assert.equal(await bonusValue('magicAmplification').textContent(),'50%');
        assert.equal(await bonusValue('weaponMatkUpper').textContent(),'577');
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),originalCometRatio);
        await formulaMode.selectOption('detailed');
        assert.ok(Math.abs(await amount('#damageAfter')-reducedComet*1.5)<.03);
        await magicAmplification.uncheck();
        assert.equal(await amount('#damageBefore'),measuredComet);
        assert.equal(await readStage('stage3'),2577);
        assert.equal(await readStage('stage6'),measuredComet);
        assert.equal(await bonusValue('smatk').textContent(),'211');
        await p.locator('#damageDetailedFields').evaluate(section=>section.open=true);
        const detailAdjustment=p.getByLabel('額外增減傷（%）',{exact:true});
        await detailAdjustment.fill('-10');
        assert.ok(Math.abs(await amount('#damageBefore')-measuredComet*.9)<.03);
        await formulaMode.selectOption('panel');
        assert.equal(await amount('#damageBefore'),measuredComet);
        await formulaMode.selectOption('detailed');
        await detailAdjustment.clear();
        assert.equal(await amount('#damageBefore'),measuredComet);
        await measuredSmatk.fill('0');
        assert.equal(await bonusValue('smatk').textContent(),'0');
        await measuredSmatk.clear();
        assert.equal(Number(await bonusValue('smatk').textContent()),priorSmatk);
        await p.locator('#damageMatkRear').clear();
        const splitMagicHit=await amount('#damageBefore');
        assert.ok(splitMagicHit>0);
        await magicAmplification.check();
        assert.ok(Math.abs(await amount('#damageBefore')-splitMagicHit*1.5)<.03);
        await magicAmplification.uncheck();
        await upperMatk.fill('200');
        assert.equal(await bonusValue('weaponMatkUpper').textContent(),'200');
        const awakenedWeaponMatk=await readStage('stage2');
        await upperMatk.clear();
        assert.equal(await readStage('stage2'),awakenedWeaponMatk+377);
        await awakening.uncheck();
        assert.equal(await bonusValue('weaponMatkUpper').count(),0);
        assert.equal(awakenedWeaponMatk-await readStage('stage2'),200);
        await formulaMode.selectOption('panel');
        await p.locator('#damageMatkRear').fill('800');
        assert.ok(Math.abs(await amount('#damageBefore')-normalComet)<.02);
        await awakening.check();
        await p.locator('#damageGrade4').selectOption('SSS');
        assert.equal(await bonusValue('weaponMatkUpper').textContent(),'305');
        await p.locator('#damageGrade4').selectOption('SS');
        await p.locator('#damageRefine4').selectOption('21');
        assert.equal(await bonusValue('weaponMatkUpper').textContent(),'305');
        await p.locator('#damageRefine4').selectOption('20');
        await weaponModels.selectOption('640037');
        assert.doesNotMatch(await p.locator('#damageMagicAwakeningStatus').textContent(),/繁星實測校正/);
        await awakening.uncheck();
        await weaponModels.selectOption('640036');
        await p.locator('#damageMatkRear').clear();
        await p.locator('#damageMatk').fill('1000');
        await fourthWeaponEnchant.selectOption('');
        await p.locator('#frontCard4Second').selectOption('');
        await p.locator('#damageRefine4').selectOption('');
        await p.locator('#damageGrade4').selectOption('');
        await p.locator('#damageReduction').selectOption('0');
        await trainingElement.selectOption('neutral');
        await attackConversion.selectOption('');
        await front.selectOption('神話');
        await weaponModels.selectOption('640011');
        await thirdWeaponEnchant.selectOption('');
        await p.locator('#frontCard4').selectOption('');
        await p.locator('#damageRefine4').selectOption('0');
        assert.equal(await p.locator('#damageGrade4').inputValue(),'SS');
        await p.locator('#damageGrade4').selectOption('');
        await p.locator('#damageMatkRear').fill('200');
        const steelWithoutAwakening=await amount('#damageAfter');
        const awakeningStatus=p.locator('#damageMagicAwakeningStatus');
        const steelCalibration=/MATK \+117（繁星實測校正）/;
        await awakening.check();
        assert.match(await awakeningStatus.textContent(),steelCalibration);
        assert.ok(Math.abs(await amount('#damageAfter')-steelWithoutAwakening*1317/1200)<.03);
        assert.equal(await p.locator('#skillMultiplierOriginal').inputValue(),originalCometRatio);
        const finalAffix=p.locator('#frontSlot4Affix5Value');
        await finalAffix.evaluate(select=>select.closest('details').open=true);
        for(const [control,applied,cleared] of [
          [p.locator('#damageRefine4'),'1','0'],
          [p.locator('#damageGrade4'),'A',''],
          [p.locator('#frontCard4'),'300520',''],
          [thirdWeaponEnchant,'66598',''],
          [finalAffix,'5',''],
          [weaponModels,'640012','640011']
        ]){
          await control.selectOption(applied);
          assert.doesNotMatch(await awakeningStatus.textContent(),steelCalibration);
          await control.selectOption(cleared);
          assert.match(await awakeningStatus.textContent(),steelCalibration);
        }
        await p.locator('#damageRefine4').selectOption('');
        assert.match(await awakeningStatus.textContent(),steelCalibration);
        await awakening.uncheck();
        await skill.selectOption('冰刃斬');
        const neutralIce=await amount('#damageAfter');
        assert.ok(neutralIce>0);
        const measuredSpl=p.getByLabel('面板 SPL',{exact:true});
        const iceRatio=p.locator('#skillMultiplierOriginal');
        const baseIceRatio=await iceRatio.inputValue();
        await measuredSpl.fill('140');
        assert.equal(await iceRatio.inputValue(),'16815');
        assert.equal(await bonusValue('SPL').textContent(),'140');
        await formulaMode.selectOption('detailed');
        assert.equal(await iceRatio.inputValue(),'16815');
        await formulaMode.selectOption('panel');
        await skill.selectOption('毀滅彗星');
        assert.ok(await measuredSpl.isHidden());
        assert.equal(await iceRatio.inputValue(),originalCometRatio);
        await skill.selectOption('冰刃斬');
        assert.equal(await iceRatio.inputValue(),'16815');
        await measuredSpl.fill('0');
        assert.equal(await iceRatio.inputValue(),'14820');
        await measuredSpl.clear();
        assert.equal(await iceRatio.inputValue(),baseIceRatio);
        assert.equal(await amount('#damageAfter'),neutralIce);
        assert.match(await p.locator('#damageElementStatus').textContent(),/裝備增傷依水屬性/);
        await trainingElement.selectOption('fire');
        assert.equal(await bonusValue('hitElementEffectiveness').textContent(),'200%');
        assert.ok(Math.abs(await amount('#damageAfter')-neutralIce*2)<.03);
        await trainingElement.selectOption('water');
        assert.equal(await amount('#damageAfter'),0);
        const skillAttackElement=p.locator('#damageAttackElement');
        await skillAttackElement.evaluate(select=>select.closest('details').open=true);
        await skillAttackElement.selectOption('neutral');
        assert.equal(await amount('#damageAfter'),neutralIce);
        await skillAttackElement.selectOption('');
        await trainingElement.selectOption('neutral');
        await skill.selectOption('毀滅彗星');
        const savedComet=await amount('#damageAfter');
        await reloadAndRestore(p);
        assert.equal(await skill.inputValue(),'毀滅彗星');
        assert.equal(await amount('#damageAfter'),savedComet);
        await p.locator('#damageMatkRear').clear();
        await front.selectOption('懺悔');
        await weaponModels.selectOption('640014');
        await p.locator('#frontCard4').selectOption('300668');
        await p.locator('#damageMatk').fill('1000');
        await p.locator('#damageTargetMDEF').fill('200');
        const worldRoot=p.getByLabel('已搭配 (JRO)世界根源',{exact:true});
        for(const formula of ['panel','detailed']){
          await formulaMode.selectOption(formula);
          const mitigated=await amount('#damageAfter');
          assert.ok(mitigated>0);
          assert.equal(await bonusValue('effectiveMdef').textContent(),'200');
          await worldRoot.check();
          assert.equal(await bonusValue('effectiveMdef').textContent(),'100');
          assert.ok(Math.abs(await amount('#damageAfter')-mitigated*.55/.4)<.04);
          await worldRoot.uncheck();
        }
        await job.selectOption('深淵追跡者');
        await skill.selectOption('靈巧刺擊');
        await mode.selectOption('physical');
        assert.equal(await p.locator('#damageTargetDEF').inputValue(),'50');
        assert.equal(await bonusValue('effectiveDef').textContent(),'50');
        await formulaMode.selectOption('panel');
        await weaponModels.selectOption('510028');
        await p.locator('#frontCard4').selectOption('');
        await p.locator('#damageAtk').fill('1000');
        await p.locator('#damageFrontSlots details').filter({hasText:'武器詞條'}).evaluate(details=>details.open=true);
        const sizeAffix=p.getByLabel('武器第 3 詞',{exact:true});
        for(const formula of ['panel','detailed']){
          await formulaMode.selectOption(formula);
          const adjusted=await amount('#damageAfter');
          assert.equal(await bonusValue('weaponSizeRate').textContent(),'75%');
          await sizeAffix.selectOption('67310:刪除對武器大小的懲罰');
          assert.equal(await bonusValue('weaponSizeRate').textContent(),'100%');
          assert.ok(await amount('#damageAfter')>adjusted);
          await sizeAffix.selectOption('');
        }

        await p.locator('.skill-multiplier-advanced > summary').click();
        await planLevel.fill('270');
        const personalInt=p.locator('#damagePlan-INT');
        await personalInt.fill('77');
        await applyPlan.check();
        await p.locator('#damageApplyPresetStats').check();
        await p.locator('#damageRecommendConsumables').uncheck();
        await p.locator('#damageSupportSkills > summary').click();
        await p.locator('#damageUseNpcBuffs').check();
        await job.selectOption('禁咒魔導士');
        await skill.selectOption('冰刃斬');
        await presetType.selectOption('magic');
        await presetStage.selectOption('3');
        await applyPreset.click();
        assert.match(await p.locator('#damageLoadoutEffects').textContent(),/攻略附魔・無視 MDEF \+50%（已套用）/);
        assert.equal(await bonusValue('ignoreMdef').textContent(),'100%');
        await presetStage.selectOption('4');
        await applyPreset.click();
        await reloadAndRestore(p);
        const appliedWeapon=await front.inputValue();
        const appliedShadow=await back.inputValue();
        assert.ok(appliedWeapon && appliedShadow);
        assert.notEqual(await personalInt.inputValue(),'77');
        await p.getByRole('button',{name:'取消素質',exact:true}).click();
        assert.equal(await personalInt.inputValue(),'77');
        assert.equal(await planLevel.inputValue(),'270');
        assert.equal(await p.locator('#damageUseStatPlan').isChecked(),true);
        assert.equal(await front.inputValue(),appliedWeapon);
        assert.equal(await back.inputValue(),appliedShadow);
        await p.getByRole('button',{name:'取消裝備',exact:true}).click();
        const cleared=['#frontSlot4','#frontVariant4','#frontCard4','#damageRefine4','#frontEnchant4-4',
          '#backSlot5','#backSlot5Grade','#damageCostume0UrStone'];
        for(const selector of cleared)assert.equal(await p.locator(selector).inputValue(),'');
        assert.equal(await personalInt.inputValue(),'77');
        assert.equal(await p.locator('#damageUseNpcBuffs').isChecked(),true);
        await undoPreset.click();
        assert.equal(await front.inputValue(),appliedWeapon);
        assert.equal(await back.inputValue(),appliedShadow);
        await p.getByRole('button',{name:'取消裝備',exact:true}).click();
        await reloadAndRestore(p);
        for(const selector of cleared)assert.equal(await p.locator(selector).inputValue(),'');
        assert.equal(await personalInt.inputValue(),'77');

        {
          const drop=p.locator('#damageDropGear');
          const rate=()=>p.locator('#damageDropCurrent').textContent();
          await p.locator('#damageDropLink').click();
          await p.locator('#damageDropMain').click();
          assert.equal(await rate(),'+72%');
          assert.equal(await p.locator('#damageRefine7').inputValue(),'16');
          await p.locator('#damageDropFull').click();
          assert.equal(await rate(),'+98%');
          assert.equal(await p.locator('#damageDropExtra').textContent(),'+26%');
          await p.locator('#damageDropChance').fill('1');
          assert.match(await p.locator('#damageDropEstimate').textContent(),/1\.98%/);
          await reloadAndRestore(p);
          assert.equal(await rate(),'+98%');
          await drop.evaluate(el=>el.open=true);
          await p.locator('#damageDropProc').check();
          assert.equal(await rate(),'+108%');
          assert.equal(await p.locator('#damageDropTotal').textContent(),'+98%');
          await p.locator('#damageDropChoice7').selectOption('22101');
          assert.equal(await rate(),'+94%');
          await p.locator('#damageDropChoice1').selectOption('');
          assert.equal(await rate(),'+86%');
          await p.locator('#damageDropChoice8').selectOption('490822');
          assert.equal(await rate(),'+66%');
          await p.locator('#damageDropUndo').click();
          assert.equal(await rate(),'+86%');
          await p.getByRole('button',{name:'取消裝備',exact:true}).click();
          assert.equal(await rate(),'+0%');
          await drop.evaluate(el=>el.open=false);
        }

        const mid=p.locator('#damageMidHeadgear');
        const effects=p.locator('#damageLoadoutEffects');
        const hole=(n)=>p.locator('#frontEnchant1-'+n);
        const enchantChoices=select=>select.locator('option').evaluateAll(options=>options.map(option=>option.value).filter(Boolean));
        await p.locator('#damageJroEnchants > summary').click();
        assert.equal(await p.locator('#damageJroEnchantOptions input').count(),8);
        assert.deepEqual(await enchantChoices(mid),['410247','410544','410742','410323','410211','19118','custom']);
        const ignoreMdef=p.getByRole('checkbox',{name:'無視魔防 100%',exact:true});
        const targetMdef=p.locator('#damageTargetMDEF');
        await mode.selectOption('magic');
        await targetMdef.fill('50');
        assert.equal(await ignoreMdef.isChecked(),false);
        assert.equal(await bonusValue('mdefMultiplier').textContent(),'70%');
        await mid.selectOption('19118');
        const midCard=p.locator('#frontCard1');
        await p.locator('#damageEquipmentSearch summary').click();
        await p.locator('#damageEquipmentSearchQuery').fill('65764');
        await p.getByRole('button',{name:'插入 頭中卡片'}).click();
        assert.equal(await midCard.inputValue(),'65764');
        const signedCard=effectRows.locator('[data-effect-id="65764"]');
        assert.match(await signedCard.textContent(),/已套用無視全種族魔法防禦.*條件未達無視全種族物理防禦/);
        assert.equal(await bonusValue('ignoreMdef').textContent(),'100%');
        assert.equal(await p.locator('#damageDefenseStatus').textContent(),'硬 MDEF 50 → 0 · 無視 100%');
        assert.equal(await bonusValue('effectiveMdef').textContent(),'0');
        assert.equal(await bonusValue('mdefMultiplier').textContent(),'100%');
        assert.match(await effects.textContent(),/魏格納.*無視全種族魔法防禦 \+100%（已套用）/);
        await ignoreMdef.check();
        assert.match(await signedCard.textContent(),/手動無視魔防已達 100%/);
        await mode.selectOption('physical');
        assert.equal(await bonusValue('effectiveDef').textContent(),'0');
        assert.equal(await bonusValue('ignoreDef').textContent(),'100%');
        await mode.selectOption('magic');
        await midCard.selectOption('');
        assert.equal(await bonusValue('effectiveMdef').textContent(),'0');
        assert.equal(await targetMdef.inputValue(),'50');
        await mode.selectOption('physical');
        assert.equal(await ignoreMdef.isHidden(),true);
        assert.equal(await bonusValue('effectiveDef').textContent(),'50');
        await mode.selectOption('magic');
        await ignoreMdef.uncheck();
        assert.equal(await bonusValue('effectiveMdef').textContent(),'50');
        await mid.selectOption('410247');
        assert.deepEqual(await enchantChoices(hole(4)),['jro:calamity']);
        assert.equal((await enchantChoices(hole(3))).length,6);
        assert.equal((await enchantChoices(hole(2))).length,8);
        await hole(4).selectOption('jro:calamity');
        await hole(3).selectOption('jro:INT5');
        await hole(2).selectOption('jro:delay15');
        assert.doesNotMatch(await effects.textContent(),/肩上小黑貓・對首領類魔物的魔法攻擊增加 \+10%（已套用）/);
        assert.match(await effects.textContent(),/頭中第 2 洞 \(JRO\)技能後延遲-15%・技能後延遲 -15%（已套用）/);

        await mid.selectOption('410323');
        assert.deepEqual(await enchantChoices(hole(4)),['jro:hero']);
        assert.equal((await enchantChoices(hole(3))).length,6);
        assert.deepEqual(await enchantChoices(hole(2)),['313327']);
        await hole(2).selectOption('313327');
        await hole(3).selectOption('jro:ignoreMdef50');
        assert.equal(await bonusValue('ignoreMdef').textContent(),'50%');
        await p.locator('#frontSlot3').selectOption('龍甲');
        await armorVariant.selectOption('450357');
        await p.locator('#frontCard3').selectOption('65509');
        await hole(4).selectOption('jro:hero');
        assert.match(await effects.textContent(),/闇答萊屍幻影卡片・魔法終傷 \+15%（已套用）/);
        await p.locator('#damageJroEnchant-hero').check();
        assert.equal(await effects.getByText('(JRO)英雄的凱歌・ASPD +1（已套用）',{exact:true}).count(),1);
        await p.locator('#damageJroEnchant-hero').uncheck();

        await lowerPicker.selectOption('420160');
        assert.equal((await enchantChoices(p.locator('#frontEnchant2-2'))).length,8);
        assert.deepEqual(await enchantChoices(p.locator('#frontEnchant2-3')),['jro:sight','27412']);
        await p.locator('#frontEnchant2-4').selectOption('jro:ruler');
        assert.match(await effects.textContent(),/大地上的暴君\[0\]・對全體型魔物的魔法攻擊增加 \+27%（已套用）/);
        assert.match(await effects.textContent(),/異界的統轄者・MATK \+50（已套用）/);

        await mid.selectOption('410211');
        assert.equal((await enchantChoices(hole(4))).length,6);
        assert.deepEqual(await enchantChoices(hole(3)),['jro:abyssKing']);
        assert.equal((await enchantChoices(hole(2))).length,6);
        await hole(3).selectOption('jro:abyssKing');
        await hole(2).selectOption('311284');
        assert.match(await effects.textContent(),/深淵之王・全屬性 \+10（角色素質）/);
        assert.match(await effects.textContent(),/迷你深淵龍・來自玩家受到的傷害 -5%（已套用）/);

        await mid.selectOption('410742');
        await front.selectOption('善惡');
        await weaponModels.selectOption('640037');
        await weaponRefine.evaluate(select=>select.closest('details').open=true);
        await weaponRefine.selectOption('20');
        assert.match(await effects.textContent(),/善惡追隨者・對全種族魔物的魔法攻擊增加 \+200%（已套用）/);
        await front.selectOption('懺悔');
        assert.doesNotMatch(await effects.textContent(),/善惡追隨者・對全種族魔物的魔法攻擊增加 \+200%（已套用）/);

        await presetType.selectOption('magic');
        await presetStage.selectOption('5');
        await applyPreset.click();
        assert.equal(await mid.inputValue(),'410323');
        assert.equal(await hole(2).inputValue(),'313327');
        assert.equal(await hole(3).inputValue(),'jro:ignoreMdef50');
        assert.equal(await hole(4).inputValue(),'jro:hero');
        assert.equal(await p.locator('#frontCard3').inputValue(),'4456');

        await p.locator('.skill-multiplier-advanced').evaluate(details=>details.open=true);
        await planLevel.fill('285');
        await presetStage.selectOption('4');
        await applyPreset.click();
        assert.equal(await personalInt.inputValue(),'124');
        assert.equal(await p.locator('#damagePlan-SPL').inputValue(),'120');
        assert.equal(await lowerPicker.inputValue(),'420160');
        assert.equal(await p.locator('#frontEnchant2-4').inputValue(),'jro:ruler');
        assert.equal(await p.locator('#frontCard3').inputValue(),'4456');
        assert.equal(await p.locator('#frontSlot5').inputValue(),'(IRO)普隆德拉古書[1]');
        assert.equal(await p.locator('#frontCard1').inputValue(),'4372');
        assert.equal(await p.locator('#frontCard6').inputValue(),'300912');
        assert.match(await effects.textContent(),/普隆德拉古書.*?INT \+30（角色素質）/);
        await planLevel.fill('270');
        await p.locator('#damageStatScreenshot > summary').click();
        const screenshotData=await p.evaluate(()=>{
          const rows=['Base Lv. 285','Job Lv. 65','Str 1 +44 2 ATK 489 +736','Agi 108 +47',
            'Vit 4 +48','Int 124 +72','Dex 120 +66','Luk 120 +53','Pow 0 +56','Sta 0 +61',
            'Wis 0 +76','Spl 120 +121','Con 90 +73','Crt 120 +61'];
          window.Tesseract={
            PSM:{SPARSE_TEXT:'11'},
            async createWorker(language){
              if(language!=='eng')throw Error('stat OCR language is incorrect');
              return {async setParameters(){},async terminate(){},async recognize(){
                const lines=rows.map((row,i)=>({words:row.split(' ').map((text,j)=>
                  ({text,bbox:{x0:j*18,y0:i*26,y1:i*26+12}}))}));
                return {data:{blocks:[{paragraphs:[{lines}]}]}};
              }};
            }
          };
          return document.createElement('canvas').toDataURL().split(',')[1];
        });
        await p.locator('#damageStatCaptureFile').setInputFiles({
          name:'角色素質.png',mimeType:'image/png',buffer:Buffer.from(screenshotData,'base64')
        });
        await p.locator('#damageStatCaptureStatus').filter({hasText:'辨識 13／13 欄'}).waitFor();
        assert.equal(await planLevel.inputValue(),'270');
        await p.locator('#damageStatCaptureApply').click();
        assert.equal(await planLevel.inputValue(),'285');
        assert.equal(await p.locator('#damagePlan-CON').inputValue(),'90');
        assert.equal(await p.locator('#damagePlan-CRT').inputValue(),'120');
        assert.equal(await p.locator('#damageUseStatPlan').isChecked(),true);
        await reloadAndRestore(p);
        assert.equal(await planLevel.inputValue(),'285');

        await job.selectOption('禁咒魔導士');
        await p.evaluate(()=>{
          const key='starro_damage_loadout';
          const settings=JSON.parse(localStorage.getItem(key));
          Object.assign(settings,{frontSlot4:'善惡',frontVariant4:'640037',
            'frontEnchant4-3':'4832','frontEnchant4-4':'311395',damageType:'physical',damageAttackRange:'遠距離'});
          localStorage.setItem(key,JSON.stringify(settings));
        });
        await reloadAndRestore(p);
        assert.equal(await thirdWeaponEnchant.inputValue(),'4832');
        assert.equal(await fourthWeaponEnchant.inputValue(),'311395');
        assert.ok(await thirdWeaponEnchant.locator('option[value="4832"]:disabled:checked').count());
        assert.ok(await fourthWeaponEnchant.locator('option[value="311395"]:disabled:checked').count());
        const legacyWeaponEffects=await effects.textContent();
        assert.ok(legacyWeaponEffects.includes('名弓Lv.1・遠距離物理傷害 +2%（已套用）'));
        assert.ok(legacyWeaponEffects.includes('HIT 1Lv・HIT +5（已套用）'));
        await thirdWeaponEnchant.selectOption('68102');
        await fourthWeaponEnchant.selectOption('');
        assert.equal(await thirdWeaponEnchant.locator('option[value="4832"]').count(),0);
        assert.equal(await fourthWeaponEnchant.locator('option[value="311395"]').count(),0);
        await front.selectOption('黯淡');
        await weaponModels.selectOption('640034');
        assert.equal(await thirdWeaponEnchant.isHidden(),true);
        assert.equal(await fourthWeaponEnchant.isHidden(),true);
        assert.equal(await p.locator('#frontEnchant4-2 option[value="311449"]').count(),1);
      }
      if(url==='research.html'){
        const tree=p.locator('#researchCatalog [data-research-id]');
        assert.equal(await tree.count(),59);
        assert.equal(await p.locator('#researchCatalog > section').count(),2);
        assert.deepEqual(await p.locator('[data-research-id="breakthrough"]').evaluate(button=>
          [button.parentElement.style.gridRow,button.parentElement.style.gridColumn]),['6','2']);
        assert.equal(await p.locator('.research-right > #researchInspector, .research-right > .research-queue').count(),2);
        await p.locator('#researchSearch').fill('研發');
        assert.equal(await tree.count(),3);
        await p.locator('#researchSearch').clear();
        assert.equal(await p.locator('#researchName').textContent(),'研發突破');
        assert.equal(await p.locator('#researchLevels tr').count(),5);
        for(const [id,label] of [
          ['physical','ATK'],['magic','MATK'],['accuracy','HIT'],
          ['specialCrit','CRATE'],['specialPhysical','PATK'],['specialMagic','SMATK']
        ])assert.equal(await p.locator('[data-research-id="'+id+'"] .research-node-glyph').textContent(),label);
        assert.equal(await p.locator('[data-research-id="shortWeapon"] .research-node-name').textContent(),'近距離');
        assert.equal(await p.locator('[data-research-id="longWeapon"] .research-node-name').textContent(),'遠距離');
        await p.locator('#researchSearch').fill('smatk');
        assert.deepEqual(await tree.locator('.research-node-glyph').allTextContents(),['SMATK']);
        await p.locator('#researchSearch').clear();
        await p.locator('[data-research-id="shortWeapon"]').click();
        assert.equal(await p.locator('#researchName').textContent(),'短兵器');
        const currentLevels=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('starro_research_plan')).current);
        await p.locator('#researchCatalog [data-research-id="traits"]').click();
        assert.deepEqual(await p.locator('#researchCurrent option').allTextContents(),[
          'Lv. 0','Lv. 1','Lv. 2','Lv. 3','Lv. 4','Lv. 5'
        ]);
        await p.locator('#researchCurrent').selectOption('1');
        let filled=await currentLevels();
        assert.equal(filled.traits,1);
        assert.equal(filled.cooldown,5);
        assert.equal(filled.pow,5);
        assert.equal(filled.enhance,1);
        assert.equal(filled.development,undefined);
        assert.match(await p.locator('#researchCurrentStatus').textContent(),/已補齊 26 項前置科技/);
        const tileColor=id=>p.locator('#researchCatalog [data-research-id="'+id+'"]')
          .evaluate(node=>getComputedStyle(node).backgroundColor);
        assert.equal(await tileColor('traits'),'rgb(209, 234, 217)');
        assert.equal(await tileColor('cooldown'),'rgb(158, 210, 168)');

        await p.getByRole('button',{name:'戰鬥全滿',exact:true}).click();
        filled=await currentLevels();
        assert.equal(Object.keys(filled).length,30);
        assert.equal(filled.traits,5);
        assert.equal(filled.specialMagic,10);
        assert.equal(await tileColor('traits'),'rgb(158, 210, 168)');
        assert.match(await tree.filter({hasText:'特殊魔法'}).getAttribute('aria-label'),/已滿級/);
        assert.equal(await tileColor('gemFactory'),'rgb(245, 246, 247)');
        assert.match(await p.locator('#researchBulkStatus').textContent(),/強化 Lv\. 1/);
        await p.getByRole('button',{name:'生產全滿',exact:true}).click();
        filled=await currentLevels();
        assert.equal(Object.keys(filled).length,59);
        assert.equal(filled.specialization,5);
        assert.equal(filled.cardCarving,5);
        assert.equal(filled.gemProcessing,5);
        assert.equal(await tileColor('gemFactory'),'rgb(158, 210, 168)');
        assert.equal(await tileColor('productivity'),'rgb(209, 234, 217)');
        assert.match(await p.locator('#researchBulkStatus').textContent(),/生產力 Lv\. 1/);
        const dailyFactories=p.locator('#researchFactoryOutput tr');
        assert.equal(await dailyFactories.count(),8);
        const coinRow=dailyFactories.filter({hasText:'鑄幣工廠'});
        assert.equal(await coinRow.locator('td').last().textContent(),'1億元支票 × 12');
        const levels=['Lv. 0','Lv. 1','Lv. 2','Lv. 3','Lv. 4','Lv. 5'];
        for(const id of ['cardCarving','gemProcessing']){
          await p.locator('#researchCatalog [data-research-id="'+id+'"]').click();
          assert.deepEqual(await p.locator('#researchCurrent option').allTextContents(),levels);
          assert.deepEqual(await p.locator('#researchTarget option').allTextContents(),levels);
          assert.equal(await p.locator('#researchLevels tr').count(),5);
        }
        assert.match(await dailyFactories.filter({hasText:'卡片工廠'}).textContent(),/卡片硬幣 × 480/);
        const upgradeFactories=p.locator('#researchFactoryUpgrades tr');
        assert.deepEqual(await upgradeFactories.locator('td:first-child').allTextContents(),['加工工廠','雕刻工廠']);
        assert.match(await upgradeFactories.filter({hasText:'雕刻工廠'}).locator('td').last().textContent(),/480 次抽取.*王牌硬幣.*5%.*期望額外 24 個/);
        const carvingChances=p.getByRole('table',{name:'卡片雕刻工藝各級機率及期望值'});
        assert.equal(await carvingChances.locator('tbody tr').count(),5);
        assert.deepEqual(await carvingChances.locator('tbody tr').first().locator('td').allTextContents(),['Lv. 1','1%','4.8']);
        const gemChances=p.getByRole('table',{name:'寶石加工各級機率及期望值'});
        assert.deepEqual(await gemChances.locator('tbody tr').nth(4).locator('td').allTextContents(),['Lv. 5（目前）','0.1%','0.24']);
        assert.equal(await gemChances.locator('tbody tr').count(),5);
        const gemCount=p.getByRole('combobox',{name:'寶石工廠間數',exact:true});
        const coinCount=p.getByRole('combobox',{name:'鑄幣工廠間數',exact:true});
        const processingCount=p.getByRole('combobox',{name:'加工工廠間數',exact:true});
        const carvingCount=p.getByRole('combobox',{name:'雕刻工廠間數',exact:true});
        assert.deepEqual(await gemCount.locator('option').allTextContents(),[
          '不計入',...Array.from({length:200},(_,index)=>String(index+1))
        ]);
        await gemCount.selectOption('200');
        await processingCount.selectOption('200');
        assert.deepEqual(await gemChances.locator('tbody tr').last().locator('td').allTextContents(),['Lv. 5（目前）','0.1%','48']);
        await gemCount.selectOption('10');
        await processingCount.selectOption('5');
        assert.equal(await processingCount.locator('option').last().textContent(),'10');
        assert.match(await dailyFactories.filter({hasText:'寶石工廠'}).textContent(),/寶石工廠代幣 × 2,400/);
        assert.match(await upgradeFactories.filter({hasText:'加工工廠'}).locator('td').last().textContent(),/1,200 次抽取.*期望額外 1\.2 個/);
        await gemCount.selectOption('2');
        await processingCount.selectOption('2');
        await carvingCount.selectOption('0');
        assert.match(await upgradeFactories.filter({hasText:'雕刻工廠'}).locator('td').last().textContent(),/0 次抽取.*期望額外 0 個/);
        await carvingCount.selectOption('1');
        await p.getByRole('button',{name:'領取工廠',exact:true}).click();
        const claim=p.locator('#researchFactoryClaim');
        const claimItems=claim.locator('#researchFactoryClaimItems');
        assert.deepEqual(await claimItems.locator('tr').first().locator('td').allTextContents(),['1億元支票','12']);
        const gameCount=p.getByRole('combobox',{name:'遊戲工廠間數',exact:true});
        const refineCount=p.getByRole('combobox',{name:'精煉工廠間數',exact:true});
        await coinCount.selectOption('10');
        await gameCount.selectOption('10');
        await refineCount.selectOption('10');
        for(const [name,item,count] of [
          ['點數工廠','免費點數','6,000'],['轉蛋工廠','隨機商城轉蛋','600'],['寵物工廠','寵物工廠代幣','600']
        ]){
          const menu=p.getByRole('combobox',{name:name+'間數',exact:true});
          assert.equal(await menu.locator('option').last().textContent(),'10');
          await menu.selectOption('5');
          assert.match(await claimItems.textContent(),new RegExp(item+name+count));
        }
        assert.match(await claim.locator('#researchFactoryClaimDate').textContent(),/10 間工廠/);
        assert.deepEqual(await claimItems.locator('tr').first().locator('td').allTextContents(),['1億元支票','120']);
        assert.match(await claimItems.textContent(),/小遊戲彩票7,200/);
        await coinCount.selectOption('1');
        await gameCount.selectOption('1');
        await refineCount.selectOption('1');
        await p.locator('#researchCatalog [data-research-id="coinFactory"]').click();
        await p.locator('#researchCurrent').selectOption('1');
        assert.equal(await coinRow.locator('td').last().textContent(),'1億元支票 × 1 ＋ Zeny × 2 千萬');
        assert.deepEqual(await claimItems.getByRole('row').nth(1).locator('td').allTextContents(),['Zeny','2 千萬']);
        await coinCount.selectOption('0');
        assert.match(await claim.locator('#researchFactoryClaimDate').textContent(),/2 間工廠/);
        assert.match(await claimItems.textContent(),/寶石工廠代幣480/);
        assert.doesNotMatch(await claimItems.textContent(),/Zeny|支票/);
        assert.deepEqual(await claim.locator('#researchFactoryClaimBonus tr').filter({hasText:'寶箱'}).locator('td').allTextContents(),[
          'UR(1) 寶箱加工工廠','1 個','0.48 個'
        ]);
        assert.match(await claim.locator('#researchFactoryClaimBonus').textContent(),/王牌硬幣雕刻工廠/);
        assert.equal(await processingCount.inputValue(),'2');
        const gemChanceSection=gemChances.locator('..');
        assert.match(await gemChanceSection.textContent(),/24 小時抽 480 次.*成功額外獲得 UR\(1\) 寶箱 × 1.*24 小時期望取得 0\.48 個/);
        assert.deepEqual(await gemChances.locator('tbody tr').nth(4).locator('td').allTextContents(),['Lv. 5（目前）','0.1%','0.48']);
        await p.reload({waitUntil:'domcontentloaded'});
        assert.equal(await gemCount.inputValue(),'2');
        assert.equal(await coinCount.inputValue(),'0');
        assert.equal(await processingCount.inputValue(),'2');
        await p.locator('#researchResetCurrent').click();
        assert.equal(await dailyFactories.filter({hasText:'未啟用'}).count(),8);
        await p.locator('#researchCatalog [data-research-id="physical"]').click();
        assert.match(await p.locator('#researchPrerequisites').textContent(),/強化 Lv\. 1/);
        assert.match(await p.locator('#researchLevels tr').last().textContent(),/4 小時.*ATK \+100/);
        await p.locator('#researchCatalog [data-research-id="cooldown"]').click();
        assert.match(await p.locator('#researchLevels tr').first().textContent(),/全技能冷卻 −0\.02秒/);
        await p.locator('#researchTarget').selectOption('5');
        const recommendation=p.locator('#researchRecommendation');
        await recommendation.getByRole('button',{name:'查看推薦順序',exact:true}).waitFor();
        assert.match(await recommendation.textContent(),/研發科技 Lv\. 5/);
        assert.equal(await p.locator('#researchDirectTime').textContent(),'149.1 天');
        assert.equal(await p.locator('#researchRecommendedTime').textContent(),'126.9 天');
        assert.equal(await p.locator('#researchTimeSaved').textContent(),'22.2 天');
        const tileColors=await p.locator('#researchCatalog').evaluate(root=>['development','physical','cooldown'].map(id=>
          getComputedStyle(root.querySelector('[data-research-id="'+id+'"]')).backgroundColor));
        assert.deepEqual(tileColors,['rgb(245, 246, 247)','rgb(186, 220, 241)','rgb(255, 218, 140)']);
        await recommendation.getByRole('button',{name:'查看推薦順序',exact:true}).click();
        assert.match(await p.locator('#researchPlanStatus').textContent(),/預覽推薦路線/);
        assert.equal(await p.locator('#researchActual').textContent(),'126.9 天');
        const queue=await p.locator('#researchQueue td:nth-child(2)').allTextContents();
        assert.ok(queue.indexOf('研發科技')>=0 && queue.lastIndexOf('研發科技')<queue.indexOf('冷卻'));
        assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('starro_research_plan')).target.development),undefined);
        await recommendation.getByRole('button',{name:'返回原規劃順序',exact:true}).click();
        assert.equal(await p.locator('#researchActual').textContent(),'149.1 天');
        await p.locator('#researchClearTargets').click();
        for(const id of ['enhance','productivity']){
          await p.locator('#researchCatalog [data-research-id="'+id+'"]').click();
          assert.match(await p.locator('#researchPrerequisites').textContent(),/角色 Lv\. 250/);
          assert.match(await p.locator('#researchLevels tr').first().textContent(),/5 分鐘/);
          await p.locator('#researchTarget').selectOption('1');
        }
        assert.match(await p.locator('#researchPlanStatus').textContent(),/需要角色 Lv\. 250/);
        assert.equal(await p.locator('#researchActual').textContent(),'10 分鐘');
        assert.deepEqual(await p.locator('#researchQueue tr td:last-child').allTextContents(),['5 分鐘','10 分鐘']);
        await p.locator('#researchClearTargets').click();
        const speedPlan=p.getByLabel('規劃研發',{exact:true});
        assert.deepEqual(await speedPlan.locator('option').allTextContents(),[
          '手動規劃','研發科技','研發突破','研發專精'
        ]);
        await speedPlan.selectOption('specialization');
        assert.equal(await p.locator('#researchTotalSteps').textContent(),'98');
        const order=await p.locator('#researchQueue tr').evaluateAll(rows=>rows.flatMap(row=>{
          const name=row.cells[1]?.textContent;
          const level=row.cells[2]?.textContent;
          return level==='5' && ['研發科技','研發突破','研發專精'].includes(name) ? [name] : [];
        }));
        assert.deepEqual(order,['研發科技','研發突破','研發專精']);
        assert.deepEqual(await currentLevels(),{});
        await speedPlan.selectOption('development');
        assert.equal(await p.locator('#researchTotalSteps').textContent(),'12');
        await speedPlan.selectOption('breakthrough');
        assert.equal(await p.locator('#researchTotalSteps').textContent(),'47');
        assert.match(await p.locator('#researchPlanStatus').textContent(),/需要角色 Lv\. 250/);
        for(const id of ['drop','cart','grade']){
          await p.locator('#researchCatalog [data-research-id="'+id+'"]').click();
          await p.locator('#researchCurrent').selectOption('5');
        }
        assert.equal(await p.locator('#researchActual').textContent(),'23.7 天');
        assert.match(await p.locator('#researchSpeedSummary').textContent(),/15%（依目前科技）/);
        await p.locator('#researchInitialSpeed').fill('25');
        assert.equal(await p.locator('#researchActual').textContent(),'22.2 天');
        assert.match(await p.locator('#researchSpeedSummary').textContent(),/25%（手填總值）/);
        await p.locator('#researchClearTargets').click();
        assert.equal(await speedPlan.inputValue(),'');
        assert.equal(await p.locator('#researchTotalSteps').textContent(),'0');
        await p.locator('#researchResetCurrent').click();
        await p.locator('#researchCatalog [data-research-id="specialization"]').click();
        assert.match(await p.locator('#researchPrerequisites').textContent(),/冒險 Lv\. 5.*寶石工廠 Lv\. 3/);
        assert.match(await p.locator('#researchLevels tr').last().textContent(),/32 天.*\+75%/);
        await p.locator('#researchCatalog [data-research-id="gemProcessing"]').click();
        assert.match(await p.locator('#researchLevels tr').last().textContent(),/UR寶石碎片 × 160/);
        const targetMaterials=p.locator('#researchTargetMaterials');
        await p.locator('#researchTarget').selectOption('2');
        assert.match(await targetMaterials.textContent(),/UR寶石碎片 × 30/);
        assert.match(await targetMaterials.textContent(),/祝福寶石兌換券 × 150/);
        assert.match(await targetMaterials.textContent(),/工廠經營許可證 × 2/);
        assert.match(await targetMaterials.textContent(),/材料待確認/);
        await p.locator('#researchCatalog [data-research-id="gemFactory"]').click();
        await p.locator('#researchCurrent').selectOption('5');
        await p.locator('#researchCatalog [data-research-id="gemProcessing"]').click();
        assert.deepEqual((await targetMaterials.locator('li').allTextContents()).sort(),['UR寶石碎片 × 30','工廠經營許可證 × 1']);
        await p.locator('#researchCurrent').selectOption('2');
        assert.equal(await targetMaterials.textContent(),'目前等級已達目標。');
        await p.locator('#researchClearTargets').click();
        assert.equal(await targetMaterials.isVisible(),false);
        await p.locator('#researchResetCurrent').click();
        for(const id of ['treasure','duration']){
          await p.locator('#researchCatalog [data-research-id="'+id+'"]').click();
          await p.locator('#researchCurrent').selectOption('3');
        }
        await p.locator('#researchCatalog [data-research-id="development"]').click();
        await p.locator('#researchTarget').selectOption('1');
        await p.locator('#researchEditor > summary').click();
        await p.locator('#researchEditHours').fill('1');
        await p.locator('#researchEditSpeed').fill('20');
        await p.locator('#researchEditMaterials').fill('驗收材料 × 2');
        await p.getByRole('button',{name:'儲存這級資料',exact:true}).click();
        assert.match(await p.locator('#researchMaterials').textContent(),/驗收材料 × 2/);
        assert.equal(await p.locator('#researchActual').textContent(),'48 分鐘');
        await p.reload({waitUntil:'domcontentloaded'});
        assert.equal(await p.locator('#researchTarget').inputValue(),'1');
        assert.equal(await p.locator('#researchActual').textContent(),'48 分鐘');
        await p.locator('#researchInitialSpeed').fill('');
        await p.locator('#researchCurrent').selectOption('2');
        assert.match(await p.locator('#researchSpeedSummary').textContent(),/25%（依目前科技）/);
        await p.locator('#researchCurrent').selectOption('0');
        await p.locator('#researchCatalog [data-research-id="intelligence"]').click();
        await p.locator('#researchCurrent').selectOption('2');
        await p.locator('#researchTarget').selectOption('5');
        await p.locator('#researchCombatEditor > summary').click();
        await p.locator('#researchCombatLevel').fill('2');
        for(const [stat,amount] of [['INT','20'],['MATK','100'],['ASPD','1']]){
          await p.locator('#researchCombatStat').selectOption(stat);
          await p.locator('#researchCombatValue').fill(amount);
          await p.getByRole('button',{name:'儲存能力',exact:true}).click();
        }
        await p.locator('#researchSaveProfile').click();
        assert.match(await p.locator('#researchSaveStatus').textContent(),/已保存 6 項目前科技/);
        await p.locator('#researchCurrent').selectOption('5');
        const damage=await ctx.newPage();
        await damage.goto(base+'/damage.html',{waitUntil:'domcontentloaded'});
        await damage.locator('#skillMultiplierJob').selectOption('禁咒魔導士');
        await damage.locator('#skillMultiplierName').selectOption('神秘幻滅');
        assert.equal(await damage.locator('h1').textContent(),'測傷區');
        assert.ok(await damage.locator('main > section:last-child#damageResearch').count());
        await damage.locator('#damageType').selectOption('magic');
        await damage.locator('#damageMatk').fill('1000');
        await damage.getByText('無詠唱、冷卻與 DPS',{exact:true}).click();
        await damage.locator('#damageCastDex').fill('210');
        await damage.locator('#damageCastInt').fill('90');
        await damage.locator('#damageConsumables > summary').click();
        await damage.locator('#damageBaseAspd').fill('192');
        assert.match(await damage.locator('#damageCastStatus').textContent(),/510／530/);
        const originalDamage=await damage.locator('#damageAfter').textContent();
        await damage.locator('#damageUseResearch').check();
        assert.match(await damage.locator('#damageCastStatus').textContent(),/530／530/);
        assert.match(await damage.locator('#damageAspdStatus').textContent(),/193.*已達/);
        assert.match(await damage.locator('#damageResearchEffects').textContent(),/智力 Lv\.2.*INT \+20/);
        assert.notEqual(await damage.locator('#damageAfter').textContent(),originalDamage);
        await p.locator('#researchCurrent').selectOption('2');
        await p.locator('#researchCombatStat').selectOption('INT');
        await p.locator('#researchCombatValue').fill('25');
        await p.getByRole('button',{name:'儲存能力',exact:true}).click();
        await p.locator('#researchSaveProfile').click();
        await damage.waitForFunction(()=>document.getElementById('damageCastStatus').textContent.includes('535／530'));
        await reloadAndRestore(damage);
        assert.equal(await damage.locator('#damageUseResearch').isChecked(),true);
        assert.match(await damage.locator('#damageCastStatus').textContent(),/535／530/);
        await damage.locator('#damageUseResearch').uncheck();
        assert.match(await damage.locator('#damageCastStatus').textContent(),/510／530/);
        await damage.close();
        const exported=p.waitForEvent('download');
        await p.locator('#researchDownload').click();
        const file=fs.readFileSync(await (await exported).path());
        const backup=JSON.parse(file.toString());
        assert.equal(backup.saved.current.intelligence,2);
        assert.deepEqual(backup.saved.notes.intelligence.levels[2].combat.find(([key])=>key==='INT'),['INT',25]);
        await p.locator('#researchResetCurrent').click();
        assert.equal(await p.locator('#researchCurrent').inputValue(),'0');
        p.once('dialog',dialog=>dialog.accept());
        await p.locator('#researchImportFile').setInputFiles({name:'科技備份.json',mimeType:'application/json',buffer:file});
        await p.waitForFunction(()=>document.getElementById('researchCurrent').value==='2');
      }
      if(url==='monsters.html'){
        const cards=p.locator('.monster-card');
        const search=p.getByRole('searchbox',{name:'搜尋怪物或掉落物'});
        const detail=p.getByRole('dialog');
        const close=detail.getByRole('button',{name:'關閉怪物詳情'});
        await p.getByText('符合 2,675／2,675 筆怪物',{exact:true}).waitFor();
        assert.equal(await cards.count(),30);
        const missing=p.locator('[data-monster-id="1001"] .monster-portrait');
        const missingImage=missing.locator('img');
        await missing.scrollIntoViewIfNeeded();
        await p.waitForFunction(()=>{
          const image=document.querySelector('[data-monster-id="1001"] .monster-portrait img');
          return image?.complete&&image.naturalWidth===0;
        });
        assert.ok(await missing.getByText('圖片待補').isVisible());
        assert.ok(await missingImage.isHidden());
        await p.getByRole('button',{name:'下一頁',exact:true}).click();
        assert.equal(await p.locator('#monsterPageNumber').textContent(),'第 2／90 頁');
        await search.fill('波利卡片');
        const poring=p.locator('[data-monster-id="1002"]');
        const cardPortrait=poring.locator('img');
        assert.equal(await cardPortrait.getAttribute('loading'),'lazy');
        assert.equal(await cardPortrait.getAttribute('src'),'https://static.divine-pride.net/images/mobs/png/1002.png');
        await poring.scrollIntoViewIfNeeded();
        await poring.locator('.monster-portrait--ready img').waitFor();
        await poring.click();
        const detailPortrait=detail.getByRole('img',{name:'波利',exact:true});
        await detailPortrait.waitFor();
        assert.equal(await detailPortrait.getAttribute('src'),await cardPortrait.getAttribute('src'));
        const poringDrops=detail.getByRole('table',{name:'一般掉落',exact:true});
        assert.match(await poringDrops.getByRole('row',{name:/#909/}).textContent(),/70\.00%/);
        await close.click();
        await p.getByLabel('階級',{exact:true}).selectOption('Boss');
        assert.equal(await poring.count(),0);
        await p.getByRole('button',{name:'清除篩選'}).click();
        await p.getByLabel('屬性',{exact:true}).selectOption('Dark');
        await p.getByLabel('階級',{exact:true}).selectOption('Mvp');
        await search.fill('巴風特');
        const baphomet=p.locator('[data-monster-id="1039"]');
        await baphomet.click();
        assert.match(await detail.getByRole('table',{name:'一般掉落'}).getByRole('row',{name:/#1466/}).textContent(),/2\.00%/);
        assert.ok(await detail.getByRole('table',{name:'MVP 獎勵',exact:true}).isVisible());
        assert.ok(await detail.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await close.click();
        await p.getByLabel('資料版本').selectOption('pre-re');
        await p.waitForFunction(()=>document.querySelector('#monsterStatus').textContent.includes('／1,004'));
        await baphomet.click();
        assert.match(await detail.getByRole('table',{name:'一般掉落'}).getByRole('row',{name:/#1466/}).textContent(),/4\.00%/);
        await p.goto(base+'/monsters.html?version=re&monster=3799');
        const mapDrops=detail.getByRole('table',{name:'地圖限定掉落 · tur_d03_i',exact:true});
        await mapDrops.waitFor();
        assert.match(await mapDrops.getByRole('row',{name:/#100417/}).textContent(),/0\.005%/);
      }
      await p.screenshot({path:path.join(screenshots,url.replace('.html','')+'-'+mode+'.png'),fullPage:false});
      details.push({page:url,mode,nav,viewport:extent.window,pageWidth:extent.scroll,errors:errors.slice(0,8)});
      if(errors.length)failures.push(url+' '+mode+' JavaScript errors: '+errors.slice(0,3).join(' | '));
    }catch(e){failures.push(url+' '+mode+': '+e.stack)}
    await ctx.close();
  }
  for(const width of [390,1440])await require("./whole-set.cjs")(browser,base,{width,height:900});
  for(const mode of ['desktop','mobile'])for(const page of pages)await check(page,mode);
  const redirectContext=await browser.newContext();
  await allowLocalRequests(redirectContext,base);
  const redirectPage=await redirectContext.newPage();
  await redirectPage.goto(base+'/collection-advanced.html?tab=special',{waitUntil:'domcontentloaded'});
  await redirectPage.waitForURL('**/collection.html?tab=special');
  await redirectPage.locator('#catalogTabSpecial[aria-selected="true"]').waitFor();
  await redirectContext.close();
  // Admin preview requires no credentials; must not perform a cloud save.
  const ctx=await browser.newContext({viewport:{width:1440,height:900}});
  await allowLocalRequests(ctx,base);
  const admin=await ctx.newPage();const adminErrors=[];
  admin.on('pageerror',e=>adminErrors.push(e.message));
  try{
    await admin.goto(base+'/admin.html',{waitUntil:'domcontentloaded'});
    await verifyUnifiedNav(admin,'admin.html');
    await admin.locator('#previewBtn').click();
    await admin.locator('#adminUxTools').waitFor();
    assert.ok(await admin.locator('#biosAdminPanel').count());
    assert.ok(await admin.locator('#serviceRulesAdminPanel').count());
    assert.ok(await admin.locator('#airPricesAdminPanel').count());
    assert.ok(await admin.locator('#catManage').count(), 'catalog admin missing');
    await admin.evaluate(()=>{
      const page=window.STARRO_CMS_DEFS.identify;
      cfg.ui.pages.identify={blocks:page.blocks.filter(({key})=>key!=='petEquipmentIdentify')
        .map(({key,label})=>({key,title:label,visible:true}))};
    });
    await admin.locator('#sideNav [data-open="fullCms"]').click();
    await admin.locator('[data-cms-page="identify"]').click();
    assert.equal(await admin.locator('[data-block-key="petEquipmentIdentify"] .cms-block-title').inputValue(),'寵物鑑定');
    assert.equal(await admin.locator('[data-block-key="weaponChip"] .cms-block-title').inputValue(),'💠 武器終傷晶片');
    await admin.locator('#sideNav [data-open="auctionNeedle"]').click();
    await admin.locator('#loadAuctionDefaults').click();
    assert.ok(await admin.evaluate(()=>STARRO_AUCTION_NEEDLE.defaults.every((pool,index)=>
      JSON.stringify(pool)===JSON.stringify(JSON.parse(document.getElementById('auctionPool'+(index+1)).value))
    )));
    await admin.locator('#sideNav [data-open="cash"]').click();
    const adminPrices=admin.locator('#cashPriceRows > [data-cash-price-row]');
    const reorderedName=await adminPrices.nth(1).locator('[id^="cashPriceName"]').inputValue();
    await adminPrices.nth(1).getByRole('button',{name:'上移',exact:true}).click();
    assert.equal(await adminPrices.first().locator('[id^="cashPriceName"]').inputValue(),reorderedName);
    assert.equal(await admin.evaluate(()=>{capturePanel('cash');return getFeature('cash').priceTable[0].name;}),reorderedName);
    await adminPrices.first().getByRole('button',{name:'移至',exact:true}).click();
    const moveDialog=admin.locator('#cashPricePosition');
    await moveDialog.locator('#cashPricePositionNumber').fill('5');
    await moveDialog.getByRole('button',{name:'移動',exact:true}).click();
    assert.equal(await adminPrices.nth(4).locator('[id^="cashPriceName"]').inputValue(),reorderedName);
    assert.equal(await admin.evaluate(()=>{capturePanel('cash');return getFeature('cash').priceTable[4].name;}),reorderedName);
    await admin.getByText('💎 UR(2)寶石箱子｜台幣價格',{exact:true}).click();
    const urRows=admin.locator('#cashUrRows > [data-cash-ur-row]');
    assert.equal(await urRows.count(),16);
    const gemName=await urRows.nth(1).locator('[id^="cashUrName"]').inputValue();
    await urRows.nth(1).locator('[id^="cashUrPrice"]').fill('1234');
    await urRows.nth(1).getByRole('button',{name:'上移',exact:true}).click();
    assert.deepEqual(await admin.evaluate(()=>{capturePanel('cash');return getFeature('cash').urBox2[0];}),
      {name:gemName,price:1234});
    await admin.getByText('🎁 累積儲值獎勵｜進階資料',{exact:true}).click();
    await admin.locator('#loadCashCumulative').click();
    await admin.locator('#cashRewardOrderTier option').first().waitFor({state:'attached'});
    const initialFixed=await admin.locator('#cashRewardOrder li[data-group="fixed"]').nth(1).locator('span').textContent();
    await admin.locator('#cashRewardOrder li[data-group="fixed"]').nth(1).getByRole('button',{name:'上移',exact:true}).click();
    assert.equal(await admin.locator('#cashRewardOrder li[data-group="fixed"]').first().locator('span').textContent(),initialFixed);
    await admin.locator('#cashRewardOrderTier').selectOption('2');
    await admin.locator('#cashRewardOrder li[data-group="choices"]').nth(1).getByRole('button',{name:'上移',exact:true}).click();
    const editedTier=JSON.parse(await admin.locator('#cashCumulativeJson').inputValue())[2];
    assert.deepEqual(editedTier.choices.slice(0,2).map(item=>item.legacyIndex),[1,0]);

    const dailyEditor=admin.locator('#cashDailyDetails');
    const dailyHeader=dailyEditor.locator('summary');
    assert.equal(await dailyHeader.evaluate(el=>getComputedStyle(el).color),'rgb(237, 244, 255)');
    await dailyHeader.click();
    const dailyRows=dailyEditor.locator('[data-cash-daily-row]');
    const firstDaily=dailyRows.first();
    const saveCash=admin.locator('[data-save-panel="cash"]');
    assert.equal(await firstDaily.getByLabel('每日獎勵品項').inputValue(),'副本入場券');
    await firstDaily.getByLabel('每日獎勵品項').fill('隔離驗收禮包');
    await firstDaily.getByLabel('累儲金額／階段').fill('測試階段');
    await firstDaily.getByLabel('數量').fill('4');
    await firstDaily.getByLabel('整筆紅利價值').fill('17.255');
    await firstDaily.getByLabel('推薦').check();
    await dailyRows.nth(1).getByRole('button',{name:'刪除',exact:true}).click();
    await dailyEditor.locator('#addCashDailyRow').click();
    await saveCash.click();
    assert.match(await admin.locator('#toast').textContent(),/每日禮.*請填寫獎勵品項/);
    assert.equal(await admin.evaluate(()=>StarroConfig.get('features.cash.dailyRewards')[0].name),'副本入場券');
    await dailyRows.last().getByLabel('每日獎勵品項').fill('未估價測試品');
    await saveCash.click();
    await admin.waitForFunction(()=>StarroConfig.get('features.cash.dailyRewards')[0].name==='隔離驗收禮包');
    const savedDaily=await admin.evaluate(()=>StarroConfig.get('features.cash.dailyRewards'));
    assert.deepEqual(savedDaily[0],{day:'測試階段',name:'隔離驗收禮包',qty:4,bonus:17.255,recommended:true});
    assert.ok(!savedDaily.some(item=>item.name==='超黏掉寶'));
    assert.equal(savedDaily.at(-1).bonus,'');

    const cloudWrites=[];
    const fixture='https://starro-fixture.invalid/rest/v1/site_config?on_conflict=id';
    await ctx.route(fixture,async route=>{
      cloudWrites.push(route.request().postDataJSON());
      await route.fulfill({status:201,headers:{'access-control-allow-origin':'*'}});
    });
    await admin.evaluate(()=>{
      window.STARRO_SUPABASE={url:'https://starro-fixture.invalid',anonKey:'isolated-test',configRow:'main'};
      cloudSession={access_token:'isolated-test'};
      document.getElementById('sourceMode').textContent='雲端';
    });
    const cloudResponse=admin.waitForResponse(fixture);
    await saveCash.click();
    assert.equal((await cloudResponse).status(),201);
    await admin.waitForFunction(()=>document.querySelector('#toast').textContent.includes('已儲存到雲端'));
    assert.equal(cloudWrites.length,1);
    assert.deepEqual(cloudWrites[0].config.features.cash.dailyRewards,savedDaily);
    await admin.evaluate(()=>{cloudSession=null;});

    const cash=await ctx.newPage();
    await cash.goto(base+'/CASH.html',{waitUntil:'domcontentloaded'});
    const publicDaily=cash.locator('#dailyCumBody tr');
    assert.equal(await publicDaily.count(),savedDaily.length);
    assert.equal(await publicDaily.first().locator('input').nth(1).inputValue(),'隔離驗收禮包');
    assert.equal(await publicDaily.first().locator('td').nth(4).textContent(),'NT$10.15');
    assert.equal(await publicDaily.last().locator('td').nth(4).textContent(),'—');
    await cash.locator('#dailyCumulativeDetails > summary').click();
    await publicDaily.first().locator('input').nth(1).fill('個人試算品項');
    await cash.reload({waitUntil:'domcontentloaded'});
    assert.equal(await publicDaily.first().locator('input').nth(1).inputValue(),'個人試算品項');
    await cash.evaluate(()=>StarroConfig.replace({features:{cash:{dailyRewards:[{day:0,name:'更新後的後台品項',qty:1,bonus:0}]}}}));
    assert.equal(await publicDaily.first().locator('input').nth(1).inputValue(),'個人試算品項');
    await cash.locator('#dailyCumulativeDetails > summary').click();
    cash.once('dialog',dialog=>dialog.accept());
    await cash.locator('#dailyCumUsePublished').click();
    assert.equal(await publicDaily.first().locator('input').nth(1).inputValue(),'更新後的後台品項');
    assert.equal(await publicDaily.first().locator('td').nth(4).textContent(),'NT$0.00');
    await cash.evaluate(()=>StarroConfig.replace({features:{cash:{dailyRewards:[]}}}));
    assert.equal(await publicDaily.count(),0);
    await cash.close();

    await admin.locator('[data-pane="equipment"]').click();
    await admin.locator('#catEquipName').fill('破壞斧[2]');
    await admin.locator('#catEquipImportRef').click();
    assert.equal(await admin.locator('#catEquipId').inputValue(),'1341','reference item ID not filled');
    assert.ok((await admin.locator('#catEquipImage').inputValue()).includes('/item-icons/1341.png'),'reference image not filled');
    assert.ok((await admin.locator('#catEquipSources').inputValue()).includes('狙擊轉蛋'),'reference gacha not filled');
    await admin.locator('#catEquipReset').click();
    await admin.locator('#catEquipName').fill('驗收測試戒指');
    await admin.locator('#catEquipId').fill('123456');
    await admin.locator('#catEquipSources').fill('測試副本獎勵');
    await admin.locator('#catEquipReference').fill('https://ro-collectitem-yuno.netlify.app/');
    await admin.locator('#catEquipSave').click();
    await admin.waitForFunction(()=>document.querySelector('#catEquipSaved')?.options.length>1);
    assert.ok((await admin.locator('#catEquipSaved option').count())>=2,'item metadata editor failed');
    assert.ok(await admin.locator('#catEquipmentAdmin').count(), 'equipment detail editor missing');
    await admin.locator('#eqAdminName').fill('翡翠戒指-LT[1]');
    await admin.locator('#eqAdminType').selectOption('飾品');
    await admin.locator('#eqAdminStats').fill('ATK+10');
    await admin.locator('#eqAdminSources').fill('驗收轉蛋獎勵');
    await admin.locator('#eqAdminSave').click();
    assert.ok((await admin.locator('#eqAdminStatus').textContent()).includes('已更新'),'equipment detail save failed');
    assert.ok((await admin.evaluate(()=>cfg.features.catalog.equipmentDetails['翡翠戒指-LT[1]']?.sources)||[]).includes('驗收轉蛋獎勵'),'source admin did not save source');
    await admin.locator('#catManage [data-pane="collections"]').click();
    await admin.locator('#catCollectionName').fill('驗收收藏');
    await admin.locator('#catCollectionEffect').fill('ATK+1');
    await admin.locator('#catCollectionSave').click();
    await admin.locator('#catManageStatus').getByText('已儲存收藏', {exact:false}).waitFor({timeout:10000}).catch(()=>{});
    assert.ok((await admin.locator('#catCollectionSelect option').count())>=2,'catalog item editor save failed');
    await admin.locator('[data-pane="gacha"]').first().click();
    await admin.locator('#catPoolName').fill('驗收轉蛋');
    await admin.locator('#catPoolDrops').fill('驗收獎品 | 0.1%');
    await admin.locator('#catPoolSave').click();
    assert.ok((await admin.locator('#catPoolSelect option').count())>=2,'gacha editor save failed');
    await admin.locator('#adminUxSearch').fill('收藏');
    assert.ok((await admin.locator('#featureTable .feature-row:visible').count())>=1);
    await admin.locator('#adminUxSearch').fill('');
    await admin.locator('#biosAdminPanel details').evaluate(x=>x.open=true);
    assert.equal(await admin.locator('#biosStageAdmin input[data-bios-rate]').count(),12);
    await admin.screenshot({path:path.join(screenshots,'admin-desktop.png'),fullPage:false});
    details.push({page:'admin.html',mode:'desktop',errors:adminErrors});
    if(adminErrors.length)failures.push('admin page errors: '+adminErrors.slice(0,3).join(' | '));
  }catch(e){failures.push('admin: '+e.stack)}
  await ctx.close();
  await browser.close();
  server.close();
  const report={checkedAt:new Date().toISOString(),pages:details,failures};
  fs.writeFileSync(path.join(screenshots,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
  if(failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
