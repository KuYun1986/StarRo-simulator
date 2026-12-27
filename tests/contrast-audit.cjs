'use strict';
/* Automated site-wide color contrast audit. Runs desktop, mobile and expanded UI.
   WCAG AA 4.5:1 for normal text, 3:1 for large text (axe-core). */
const {allowLocalRequests}=require('./local-browser-requests.cjs');
const {chromium,devices}=require('playwright');
const axe=require('axe-core');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const ROOT=path.resolve(__dirname,'..');
const DIR=path.join(ROOT,'acceptance-artifacts');
fs.mkdirSync(DIR,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=http.createServer((req,res)=>{
 try{
  const filename=path.resolve(ROOT,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/\/$/,'/index.html'));
  if(!filename.startsWith(ROOT+path.sep)||!fs.existsSync(filename)||!fs.statSync(filename).isFile()){
   res.writeHead(404);res.end('Not found');return;
  }
  res.writeHead(200,{'content-type':mime[path.extname(filename)]||'application/octet-stream','cache-control':'no-store'});
  fs.createReadStream(filename).pipe(res);
 }catch(e){res.writeHead(500);res.end(String(e));}
});
const pages=['index.html','game.html','enchant.html','identify.html','collection.html',
 'catalog.html','encyclopedia.html','equipment-atlas.html','equipment.html','guyun.html','CASH.html','shadow.html','skills.html','damage.html','monsters.html','research.html','admin.html'];
function summarize(out,file,mode,state,axeResult){
 const problems=axeResult.violations.flatMap(v=>v.nodes.map(n=>({
  id:v.id,impact:v.impact,page:file,mode,state,
  target:(n.target||[]).join(' | '),
  html:(n.html||'').slice(0,250),summary:(n.failureSummary||'').slice(0,900)
 })));
 const incomplete=axeResult.incomplete.filter(v=>v.id==='color-contrast')
  .flatMap(v=>v.nodes.map(n=>({page:file,mode,state,target:(n.target||[]).join(' | '),html:(n.html||'').slice(0,160),reason:(n.failureSummary||'').slice(0,280)})));
 out.issues.push(...problems);out.incomplete.push(...incomplete);
 out.scans.push({file,mode,state,violations:problems.length,needsReview:incomplete.length,
  checked:(axeResult.passes.find(x=>x.id==='color-contrast')?.nodes.length||0)});
}
async function runAxe(p,report,file,mode,state){
 await p.evaluate(()=>document.fonts.ready);
 const results=await p.evaluate(async source=>{
  if(!window.axe){(0,eval)(source)}
  return await window.axe.run(document,{runOnly:{type:'rule',values:['color-contrast']},resultTypes:['violations','passes','incomplete']});
 },axe.source);
 summarize(report,file,mode,state,results);
}
async function clickIf(p,selector){
 const l=p.locator(selector);
 if(await l.count()){try{await l.first().click({timeout:2000})}catch(e){}}
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const report={generated:new Date().toISOString(),scans:[],issues:[],incomplete:[],errors:[]};
 for(const mode of ['desktop','mobile']){
  for(const file of pages){
   const ctx=await browser.newContext(mode==='mobile'
    ?{...devices['iPhone 13'],locale:'zh-TW'}
    :{viewport:{width:1440,height:900},locale:'zh-TW'});
   await allowLocalRequests(ctx,base);
   const p=await ctx.newPage();
   try{
    await p.goto(base+'/'+file,{waitUntil:'domcontentloaded',timeout:25000});
    await p.waitForTimeout(400);
    if(file==='admin.html')await clickIf(p,'#previewBtn');
    await runAxe(p,report,file,mode,'default');
    if(file==='collection.html'||file==='catalog.html'){
     await clickIf(p,'.catalog-filter-menu>summary');
     await runAxe(p,report,file,mode,'filters-open');
     await clickIf(p,'.catalog-filter-menu>summary');
     const pick=p.locator('.catalog-card input[data-pick-key]').first();
     try{await pick.check({timeout:3500});await runAxe(p,report,file,mode,'picked-source-list')}catch(e){report.errors.push(file+' '+mode+' pick: '+e.message)}
     await clickIf(p,'.catalog-source-line button');
     if(await p.locator('#catalogDialog[open]').count())await runAxe(p,report,file,mode,'detail-dialog');
     await clickIf(p,'#catalogDialogClose');
     await p.locator('#catalogTabCollection').click();
     await p.locator('#catalogJroUsageFilter').selectOption('common');
     await p.locator('#catalogCommonEffect').selectOption('allStats');
     await p.locator('.catalog-card input[data-pick-key]').first().check();
     await runAxe(p,report,file,mode,'common-collection-effects');
     await p.locator('#catalogTabGacha').click();
     await p.locator('#catalogSearch').fill('62435');
     await p.getByRole('button',{name:'查看獎品',exact:true}).click();
     await runAxe(p,report,file,mode,'gacha-prize-tiers');
     await clickIf(p,'#catalogDialogClose');
     await p.locator('#catalogViewSwitch [data-view="exchange"]').click();
     await p.locator('#exchangeTarget').selectOption('custom');
     await p.locator('#exchangePlannerSettings summary').click();
     await p.locator('#exchangeInputList summary').click();
     await p.locator('#exchangeBossSources summary').click();
     await p.locator('#exchangeXrSources summary').click();
     await runAxe(p,report,file,mode,'gacha-exchange');

    }else if(file==='damage.html'){
     await p.locator('#damageBackTitle').click();
     await p.locator('#damageWardrobeLeft button:visible').nth(1).click();
     await p.locator('#damageCostume1Affix1').waitFor({state:'visible'});
     await runAxe(p,report,file,mode,'equipment-picker');
     await p.locator('#damageBulkEdit').click();
     await p.locator('#skillMultiplierJob').selectOption('禁咒魔導士');
     await p.locator('#skillMultiplierName').selectOption('神秘幻滅');
     for(const slot of ['頭上','頭中','頭下']){
       await p.getByRole('group',{name:slot+'裝備欄',exact:true}).locator('.damage-front-profile summary').click();
     }
     await p.getByRole('group',{name:'影子鎧甲裝備欄',exact:true}).locator('.damage-shadow-extra summary').click();
     await p.locator('.skill-multiplier-advanced > summary').click();
     await p.locator('#damageTraitPanel > summary').click();
     await p.getByText('傷害加成',{exact:true}).click();
     await p.getByText('精煉與評級',{exact:true}).click();
     await p.locator('.damage-costume').getByText('競標頭上',{exact:true}).click();
     await p.locator('#damageCostume0Affix5').selectOption('UR服飾魔法書(冷卻)');
     await p.locator('.damage-pet-equipment summary').click();
     await p.locator('#damageRuneSummary').click();
     await p.getByText('樂園寶石',{exact:true}).click();
     await p.getByRole('checkbox',{name:'樂園套組(物理-攻擊)',exact:true}).check();
     await p.getByLabel('攻擊力輸入方式',{exact:true}).selectOption('detailed');
     await p.locator('#damageDetailedFields summary').first().click();
     await runAxe(p,report,file,mode,'damage-modifiers');
     await p.locator('#damageEquipmentComparison > summary').click();
     await p.locator('#damageCompareSlot').selectOption('披肩');
     await p.locator('#damageCompareItemA').selectOption('480471');
     await p.locator('#damageCompareItemB').selectOption('480351');
     await p.locator('#damageCompareEnchantsB-4').selectOption('67995');
     await runAxe(p,report,file,mode,'damage-equipment-comparison');
    }else if(file==='identify.html'){
     await p.locator('#petAffixPools details').first().locator('summary').click();
     await runAxe(p,report,file,mode,'pet-affix-pool');
    }else if(file==='equipment-atlas.html'){
     await p.locator('#catalogSlotLabel').click();
     await runAxe(p,report,file,mode,'equipment-filters');
     await p.locator('#catalogSlotLabel').click();
     await p.locator('#catalogSearch').fill('翡翠戒指-LT[1]');
     await p.locator('button[data-action="equipment"]').first().click();
     await runAxe(p,report,file,mode,'equipment-detail');
     await p.locator('#catalogDialogClose').click();
     await p.locator('[data-atlas-tab="jobs"]').click();
     await p.locator('#catalogSearch').fill('禁咒魔導士');
     await p.getByRole('button',{name:'查看 禁咒魔導士 技能樹'}).click();
     await runAxe(p,report,file,mode,'job-skill-tree');
    }else if(file==='monsters.html'){
     await p.locator('#monsterSearch').fill('波利');
     await p.locator('[data-monster-id="1002"]').click();
     await runAxe(p,report,file,mode,'monster-detail');
    }else if(file==='skills.html'){
     await p.locator('#characterCalcDetails > summary').click();
     const skills=p.locator('#skillMultiplierCalculator[data-ready="true"]');
     await skills.getByLabel('職業',{exact:true}).selectOption('月影忍者/疾風忍者');
     await skills.getByLabel('技能',{exact:true}).selectOption('冷焰砲');
     await runAxe(p,report,file,mode,'skill-parameters');
    }else if(file==='CASH.html'){
     await p.locator('#cumulativeRewardsDetails > summary').click();
     await p.locator('#cumulativeAmount').fill('1000');
     await p.locator('#plannedRechargeAmount').fill('4000');
     await p.locator('.cum-tier.projected').last().locator('summary').click();
     await runAxe(p,report,file,mode,'cumulative-reward-statuses');
    }else if(file==='collection-advanced.html'){
     await clickIf(p,'#subcatMenu>summary');await clickIf(p,'#specialMenu>summary');
     await runAxe(p,report,file,mode,'expanded-filter-choices');
    }else if(file==='research.html'){
     await p.locator('#researchSpeedPlan').selectOption('breakthrough');
     await p.locator('#researchEditor > summary').click();
     await runAxe(p,report,file,mode,'research-expanded');
     await p.locator('#researchClearTargets').click();
     await p.locator('#researchCatalog [data-research-id="cooldown"]').click();
     await p.locator('#researchTarget').selectOption('5');
     await p.locator('#researchToggleRecommendation').click();
     await runAxe(p,report,file,mode,'research-recommendation');
     await p.getByRole('button',{name:'戰鬥全滿',exact:true}).click();
     await p.getByRole('button',{name:'生產全滿',exact:true}).click();
     await runAxe(p,report,file,mode,'research-maxed');
     await p.getByRole('button',{name:'領取工廠',exact:true}).click();
     await runAxe(p,report,file,mode,'research-factory-claim');
    }else if(file==='enchant.html'){
     await runAxe(p,report,file,mode,'jro-mvp-table');
    }else if(file==='admin.html'){
     await clickIf(p,'[data-pane="catalog"]');
     await runAxe(p,report,file,mode,'admin-preview');
     await p.locator('#sideNav [data-open="cash"]').click();
     await p.locator('#cashDailyDetails > summary').click();
     await runAxe(p,report,file,mode,'cash-daily-reward-editor');
    }
   }catch(e){report.errors.push(file+' '+mode+': '+String(e.stack||e).slice(0,550))}
   await ctx.close();
  }
 }
 await browser.close();
 await new Promise(resolve=>server.close(resolve));
 const totals={pages:pages.length,scans:report.scans.length,violations:report.issues.length,incomplete:report.incomplete.length,errors:report.errors.length};
 const bySection={};
 for(const issue of report.issues){
  const key=issue.page+' ['+issue.mode+'/'+issue.state+']';
  (bySection[key]||=([])).push(issue);
 }
 report.totals=totals;
 fs.writeFileSync(path.join(DIR,'contrast-report.json'),JSON.stringify(report,null,2));
 console.log('CONTRAST_AUDIT_SUMMARY '+JSON.stringify(totals));
 for(const [key,issues] of Object.entries(bySection)){
  console.log('CONTRAST_SECTION '+JSON.stringify({key,count:issues.length,examples:issues.slice(0,10)}));
 }
 for(const err of report.errors)console.log('CONTRAST_AUDIT_ERROR '+err);
 console.log('CONTRAST_REPORT_PATH acceptance-artifacts/contrast-report.json');
 if(process.env.CONTRAST_ENFORCE==='1'&&(totals.violations||totals.errors))process.exitCode=1;
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
