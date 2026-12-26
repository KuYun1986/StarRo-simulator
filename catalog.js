(()=>{
'use strict';
const $=id=>document.getElementById(id);
const gachaCatalog=window.StarroCatalogGacha;
const clean=s=>String(s??'').trim();
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const safeImage=s=>{
  const url=clean(s);
  if(/^https:\/\//i.test(url))return url;
  if(/^data:image\/(?:png|jpeg|webp);base64,[\w+/=]+$/i.test(url)&&url.length<90000)return url;
  return '';
};
const normalize=s=>clean(s).toLowerCase().replace(/\s+/g,'');
const eqName=s=>window.StarroReferenceLookup.itemKey(s);
const autoRefByName=(()=>{
  const entries=Object.entries(window.StarroReferenceItems||{});
  const normalized=new Map();
  for(const [name,info] of entries)if(!normalized.has(eqName(name)))normalized.set(eqName(name),info);
  return normalized;
})();
const equipmentDetails=new Map();
const equipDetail=name=>{
  if(equipmentDetails.has(name))return equipmentDetails.get(name);
  const auto=window.StarroReferenceItems||{};
  const imported=auto[name]||autoRefByName.get(eqName(name))||{};
  const allManual=catalog().equipmentDetails||{};
  const manual=allManual[name]||Object.entries(allManual).find(([n])=>eqName(n)===eqName(name))?.[1]||{};
  const info=window.StarroReferenceLookup.merge(name,imported,manual);
  const result={...info,officialEffect:info.effectRecord||null};
  equipmentDetails.set(name,result);
  return result;
};
const imageHtml=(src,icon='🎁',loading='lazy',fallback='')=>{
  const url=safeImage(src);
  const secondary=safeImage(fallback);
  return '<div class="catalog-cover">'+(url?'<img loading="'+loading+'" decoding="async" referrerpolicy="no-referrer" data-fallback-icon="'+esc(icon)+'"'+
    (secondary&&secondary!==url?' data-fallback-src="'+esc(secondary)+'"':'')+' src="'+esc(url)+'" alt="">':icon)+'</div>';
};
const equipmentAtlas=document.body.hasAttribute('data-equipment-atlas');
const collectionLink=equipmentAtlas?'collection.html':'';
let atlas;
const state={tab:equipmentAtlas?'equipment':'special',view:'pools',page:1,pageSize:36,slots:[],series:'',query:'',groups:[],progress:'all',gachaRanks:[],gachaChannel:'shop',usage:'',distance:'',commonEffect:'',specialKind:'all'};
const slots=['全部','頭上','頭中','頭下','鎧甲','武器','盾牌','披肩','鞋子','飾品','影子裝備','卡片','其他'];
const collectionSimulation=window.StarroCollectionSimulation;
const capture=window.StarroCollectionCapture;
const {normalizeSavedKey,keyOf,progressKey,loadSelection,collectionUsageTags,collectionUsageLabels,collectionCommonEffects,commonEffectLabels}=collectionSimulation;
const usageCache=new WeakMap();
const commonEffectCache=new WeakMap();
const distanceLabels={melee:'近距物理',ranged:'遠距物理'};
function usageFor(item){
  if(!usageCache.has(item))usageCache.set(item,collectionUsageTags(item));
  return usageCache.get(item);
}
function commonEffectsFor(item){
  if(!commonEffectCache.has(item))commonEffectCache.set(item,collectionCommonEffects(item));
  return commonEffectCache.get(item);
}
let selected=loadSelection();
let cachedCollections;
let renderScreenshotImport;
function catalog(){return window.StarroConfig?.get('features.catalog',{})||{}}
function allCollections(){
  return cachedCollections ??= collectionSimulation.collectionItems(
    typeof ITEMS!=='undefined'?ITEMS:[],catalog().items
  );
}
function configuredPools(){
  return (Array.isArray(catalog().gachaPools)?catalog().gachaPools:[]).filter(p=>p&&p.name&&Array.isArray(p.items));
}
const cachedPools=new Map(),cachedPrizes=new Map();
function pools(channel='shop'){
  if(channel==='all')return [...pools('shop'),...pools('red')];
  if(channel==='red')return [...pools('bonus'),...pools('xr')];
  if(!cachedPools.has(channel)){
    cachedPools.set(channel,gachaCatalog.buildPools(window.StarroReferenceIndex?.items,configuredPools(),channel));
  }
  return cachedPools.get(channel);
}
function imageFor(name,explicit=''){
  const images=catalog().images||{};
  const known=typeof JRO_MVP_ENCHANTS!=='undefined'
    ? JRO_MVP_ENCHANTS.find(x=>x.name===name)?.icon||'' : '';
  const url=images[name]||explicit||known;
  return safeImage(url);
}
let collectionCovers;
function collectionImage(item){
  return collectionCovers.get(window.StarroReferenceLookup.collectionKey(item))||'';
}
let cachedEquipmentEntries=null;
let equipmentByKey;
let supplementalEquipment;
let atlasEquipmentIndex;
let loadingEquipment=false;
function loadSupplementalEquipment(){
  if(supplementalEquipment || loadingEquipment)return;
  loadingEquipment=true;
  STARRO_EQUIPMENT_SEARCH.load().then(({entries})=>{
    supplementalEquipment=[...entries.values()].filter(row=>!row.meta);
    if(equipmentAtlas)atlasEquipmentIndex=entries;
    cachedEquipmentEntries=null;
    loadingEquipment=false;
    if(state.tab==='equipment' || state.tab==='all')render();
  }).catch(()=>{
    supplementalEquipment=[];
    loadingEquipment=false;
    if(state.tab==='equipment' || state.tab==='all')render();
  });
}
function equipmentEntries(){
  if(cachedEquipmentEntries)return cachedEquipmentEntries;
  const m=new Map();
  const all=allCollections();
  for(const col of all)for(const requirement of (col.required||[])){
    const name=clean(requirement).replace(/\s*[×x*]\s*\d+(?:\.\d+)?$/i,'');
    if(!name)continue;
    const key=eqName(name);
    if(!m.has(key))m.set(key,{name,collections:[],sources:[]});
    const entry=m.get(key);
    if(!entry.collections.some(x=>keyOf(x)===keyOf(col)))entry.collections.push(col);
  }
  // Reference encyclopedia items remain searchable even when no collection uses them.
  const reference=window.StarroReferenceIndex;
  for(const item of [...Object.values(reference?.items||{}),...(reference?.pendingEquipment||[])]){
    if(!item||!item.name)continue;
    const key=eqName(item.name);
    if(!m.has(key))m.set(key,{name:item.name,collections:[],sources:[]});
  }
  for(const row of supplementalEquipment||[]){
    const nameKey=eqName(row.name);
    const exactKey='id:'+row.id;
    if(m.has(exactKey)||(nameKey.startsWith('id:')&&m.has(nameKey)))continue;
    const existing=m.get(nameKey);
    if(existing && !existing.twro){
      m.delete(nameKey);
      m.set(exactKey,{...existing,twro:row});
    }else m.set(exactKey,{name:row.name,collections:[],sources:[],twro:row});
  }
  if(equipmentAtlas){
    for(const [id,card] of Object.entries(STARRO_FRONT_REFERENCE.cards)){
      if(atlasEquipmentIndex?.has(id))continue;
      const key=eqName(card[0]);
      const item=m.get(key)||{name:card[0],collections:[],sources:[]};
      if(equipDetail(item.name).itemId && equipDetail(item.name).itemId!==id){
        m.set('id:'+id,{name:card[0],collections:[],sources:[],atlasCard:{id,card}});
      }else m.set(key,{...item,atlasCard:{id,card}});
    }
  }
  for(const pool of configuredPools())for(const item of pool.items||[]){
    const key=eqName(item.name);
    if(!m.has(key))m.set(key,{name:item.name,collections:[],sources:[]});
    m.get(key).sources.push({pool:pool.name,type:pool.type||'其他',rate:item.rate||'',image:item.image||''});
  }
  equipmentByKey=new Map(m);
  for(const item of m.values()){
    const key=eqName(item.name);
    if(!equipmentByKey.has(key) && item.twro)equipmentByKey.set(key,item);
  }
  return cachedEquipmentEntries=[...m.values()].sort((a,b)=>b.collections.length-a.collections.length||a.name.localeCompare(b.name,'zh-Hant'));
}
function equipmentFor(name){
  equipmentEntries();
  return equipmentByKey.get(eqName(name));
}
const equipmentSearchText=new WeakMap();
function equipmentFilter(query=state.query){
  const q=normalize(query);
  const series=state.tab==='equipment'?state.series:'';
  if(!q&&!state.slots.length&&!series)return ()=>true;
  return item=>{
    if(state.slots.length||series){
      const meta=equipmentInfo(item);
      if(series&&series!==meta.series)return false;
      if(state.slots.length&&!inSlot([item.name,meta.type,...(item.twro?.slots||[])].join(' ')))return false;
    }
    return !q||searchText(item).includes(q);
  };
}
function searchText(item){
  if(equipmentSearchText.has(item))return equipmentSearchText.get(item);
  const meta=equipmentInfo(item);
  const boot=window.STARRO_LIFE_CYCLE.boots[meta.itemId];
  const text=normalize([item.name,meta.type,meta.series,meta.itemId,meta.description,meta.stats,meta.alias,
    boot?.skill,boot?.version,...(meta.sources||[]),...item.collections.map(c=>c.name),...item.sources.map(s=>s.pool)].join(' '));
  equipmentSearchText.set(item,text);
  return text;
}
function equipmentInfo(item){
  const info=equipDetail(item.name);
  if(item.atlasCard){
    const {id,card:[,slot,effects,notes]}=item.atlasCard;
    const direct=effects.filter(([, , ,rule])=>!rule).map(([label,amount,unit])=>
      label+' '+(amount>0?'+':'')+amount+unit);
    return {...info,itemId:id,type:'卡片',stats:'裝置：'+slot,
      description:info.description||'',effect:[...direct,...notes].join('\n')};
  }
  if(!item.twro)return info;
  const sameItem=!info.itemId || info.itemId===item.twro.id ? info : {};
  return {...sameItem,itemId:item.twro.id,type:sameItem.type||STARRO_EQUIPMENT_SEARCH.displayType(item.twro.slots),
    twroOnly:true,twroId:item.twro.id};
}
function relatedCollectionHtml(items){
  return items.length?'<div class="catalog-related">'+items.slice(0,80).map(x=>
    '<button type="button" class="catalog-related__item" data-collection-key="'+esc(keyOf(x))+'"><span class="catalog-related__mark">📚</span><span><b>'+esc(x.name)+'</b><small>'+esc(x.effect||'')+'</small></span></button>').join('')+'</div>':
    '<p class="catalog-notpicked">目前沒有找到使用此裝備的收藏</p>';
}
function confirmedExchangeLink(itemId){
  const rules=gachaCatalog.confirmedExchanges;
  const rule=rules.find(entry=>entry.input===itemId)||rules.find(entry=>entry.id===itemId);
  return rule?'<p><a href="'+collectionLink+'?tab=gacha&amp;view=exchange&amp;target='+encodeURIComponent(rule.id)+
    '#catalogExchange">查看 5 換 1 路線<strong> · '+esc(rule.name)+'</strong></a></p>':'';
}
function poolLink({id,name,channel='shop'},label){
  const filter=id?'pool='+encodeURIComponent(id):'q='+encodeURIComponent(name);
  return '<a href="'+collectionLink+'?tab=gacha&amp;view=pools&amp;channel='+encodeURIComponent(channel)+'&amp;'+filter+
    '#catalogResults">'+esc(label||name+(id?'（'+id+'）':''))+'</a>';
}
function registeredSourceHtml(source){
  const id=source.match(/｜編號\s+([^｜\s（]+)/)?.[1];
  const prefix=source.match(/^(?:非LT原版「[^」]+」｜|自選箱（來源）：)/)?.[0]||'';
  const title=source.slice(prefix.length).split('｜')[0]
    .replace(/（取得後需改造升級為 LT）$/,'').replace(/（\d+(?:\.\d+)?%）$/,'');
  const matches=['shop','bonus','xr'].flatMap(channel=>pools(channel)
    .filter(pool=>pool.name===title&&(!id||String(pool.id)===id)).map(pool=>({id:pool.id,name:pool.name,channel})));
  if(matches.length!==1)return esc(source);
  return esc(prefix)+poolLink(matches[0],title)+esc(source.slice(prefix.length+title.length));
}
function twroItemDescription(info){
  if(!info.twroDescription&&!info.twroId)return '';
  return '<div class="catalog-detail-section"><h3>台灣版道具說明</h3>'+
    (info.twroDescription ? '<p class="catalog-item-description">'+esc(info.twroDescription)+'</p>' :
      '<p class="catalog-item-description" data-twro-id="'+esc(info.twroId)+'">讀取台灣版道具說明…</p>')+
    '<ul class="catalog-detail-list"><li><a href="https://github.com/z2911902/ROItemSearchApp/blob/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data/iteminfo_new.lua" target="_blank" rel="noopener noreferrer">台灣版道具說明來源</a></li></ul></div>';
}
function renderDialogContent(html){
  const content=$('catalogDialogContent');
  content.innerHTML=html;
  const body=content.querySelector('[data-twro-id]');
  if(body)STARRO_EQUIPMENT_SEARCH.description(body.dataset.twroId).then(text=>{
    body.textContent=text||'目前沒有台灣版道具說明。';
  }).catch(()=>{body.textContent='台灣版道具說明暫時無法讀取。';});
}
function lifeBootDetailHtml(boot){
  const life=window.STARRO_LIFE_CYCLE;
  const sets=life.bootSets(boot);
  const gearLink=id=>'<a href="equipment-atlas.html?q='+encodeURIComponent(id)+'#catalogSearch">'+
    esc(life.gear[id]?.[0] || (id===boot.capeId ? boot.cape : id))+'</a>';
  const badgeSet=life.capeBadgeSet(boot.capeId,boot.badgeId);
  return '<div class="catalog-detail-section"><h3>生命循環搭配效果</h3>'+
    '<ul class="catalog-detail-list">'+sets.map(set=>'<li>'+set.items.map(gearLink).join(' ＋ ')+'　'+esc(set.text)+'</li>').join('')+
    '<li>'+gearLink(boot.capeId)+' ＋ '+gearLink(boot.badgeId)+'　'+esc(badgeSet.text)+'</li></ul></div>'+
    '<div class="catalog-detail-section"><h3>星魂等級與效果</h3><dl class="catalog-equipment-meta">'+
    life.starSoul.map((tier,index)=>'<div><dt>Lv. '+(index+1)+'</dt><dd>'+esc(life.starSoulText(tier))+'</dd></div>').join('')+
    '</dl><p><a href="'+esc(life.notice)+'" target="_blank" rel="noopener noreferrer">星魂官方公告</a> ・ '+
    '<a href="'+esc(life.starSoulReference)+'" target="_blank" rel="noopener noreferrer">星魂道具資料</a></p></div>';
}
function equipmentImage(item,info){
  return imageFor(item.name,info.image||item.sources[0]?.image||(equipmentAtlas?StarroAtlas.image(info.itemId):''));
}
function equipmentDetailHtml(item){
  const info=equipmentInfo(item),src=equipmentImage(item,info);
  const boot=window.STARRO_LIFE_CYCLE.boots[info.itemId];
  const rows=[['裝備分類',info.type||'未登錄'],['裝備編號',info.itemId||'尚未提供']];
  if(boot)rows.push(['裝備版本',boot.version],['適用職業',boot.job.replace('&','、')],['對應技能',boot.skill]);
  if(info.series)rows.push(['裝備系列',info.series]);
  if(!info.twroOnly || info.description || info.effect || info.stats){
    rows.push(['裝備描述',info.description||'尚未登錄裝備描述'],
      ['能力／效果',window.StarroReferenceLookup.ability(info)],['基本資料',info.stats||'尚未提供']);
  }
  if(info.socketNote)rows.push(['打洞說明',info.socketNote]);
  const ref=typeof info.referenceUrl==='string'&&/^https:\/\//i.test(info.referenceUrl)?info.referenceUrl:'';
  const sourceSite=typeof info.referenceSite==='string'&&/^https:\/\//i.test(info.referenceSite)?info.referenceSite:'';
  const online=window.StarroOnlineLookup?.render(item.name,info.itemId,ref||sourceSite)||'';
  const sources=registeredSources(item.name);
  return detailHeader(item.name,src,'equipment')+
    (info.itemId && STARRO_EQUIPMENT_SEARCH.isDamageSelectable(info.itemId,item.name)
      ? '<p><a href="damage.html?equipment='+encodeURIComponent(info.itemId)+'#damageEquipmentSearch">'+
        (info.type==='卡片'?'在測傷區查看可用卡槽':'在測傷區選用這件裝備')+'</a></p>' : '')+

    (equipmentAtlas ? atlas.effectDetail(info.itemId) : '')+
    '<div class="catalog-detail-section"><h3>裝備詳細資料</h3><dl class="catalog-equipment-meta">'+
    rows.map(([a,b])=>'<div><dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd></div>').join('')+'</dl></div>'+
    (boot ? lifeBootDetailHtml(boot) : '')+twroItemDescription(info)+online+
    confirmedExchangeLink(info.itemId)+
    '<div class="catalog-detail-section"><h3>被哪些收藏需要？（'+item.collections.length+'）</h3>'+relatedCollectionHtml(item.collections)+'</div>'+
    detailSection('已登錄取得來源',sources.length?sources:['尚未登錄取得方式或轉蛋來源，不代表沒有其他取得途徑'],registeredSourceHtml);
}
function collectionEquipmentHtml(items){
  return items.length?'<div class="catalog-equipment-list">'+items.map(name=>{
    const match=equipmentFor(name);
    const related=match?.collections.length||0;
    return '<button type="button" class="catalog-equipment-row" data-equipment-name="'+esc(name)+'">'+
      imageHtml(imageFor(name,equipDetail(name).image),'🛡️')+
      '<span><b>'+esc(name)+'</b><small>其他相關收藏 '+Math.max(0,related-1)+' 項'+(match?.sources.length?' · 轉蛋來源 '+match.sources.length+' 筆':'')+'</small></span><span aria-hidden="true">›</span></button>'
  }).join('')+'</div>':'<p class="catalog-notpicked">沒有需求裝備資料</p>';
}
function inSlot(text){
  if(!state.slots.length)return true;
  const s=clean(text);
  return state.slots.some(slot=>slot==='其他'
    ? !slots.slice(1,-1).some(x=>s.includes(x))
    : s.includes(slot));
}
function collectionSource(item){
  const req=(item.required||[]).map(eqName);
  const requirements=item.required||[];
  const enrich=window.StarroEquipmentEnrichment;
  const out=[];
  for(const pool of configuredPools()){
    for(const drop of pool.items){
      if(req.includes(eqName(drop.name))){
        out.push({pool:pool.name,type:pool.type||'其他',drop,ltDerived:false});
      }else if(enrich&&requirements.some(raw=>enrich.matchesBase(raw,drop.name))){
        out.push({pool:pool.name,type:pool.type||'其他',drop,ltDerived:true});
      }
    }
  }
  return out;
}
function allItems(channel){
  if(cachedPrizes.has(channel))return cachedPrizes.get(channel);
  const map=new Map();
  for(const pool of pools(channel))for(const drop of pool.items){
    const key=drop.itemId?'id:'+drop.itemId:eqName(drop.name);
    if(!map.has(key))map.set(key,{name:drop.name,catalogName:drop.catalogName||drop.name,id:drop.itemId||'',image:drop.image||'',sources:[]});
    const entry=map.get(key);
    entry.image||=drop.image||'';
    entry.sources.push({pool:pool.name,id:pool.id,type:pool.type||'其他',tier:drop.tier,rate:drop.rate,prizeName:drop.name});
  }
  const result=[...map.values()];
  cachedPrizes.set(channel,result);
  return result;
}
function matchesCollectionTab(item){
  if(state.tab==='special'){
    const kind=capture.category(item);
    return Boolean(kind)&&(state.specialKind==='all'||state.specialKind===kind);
  }
  if(state.tab==='collection')return item.group==='普通收藏';
  return true;
}
function editionUsageActive(){
  return ['collection','special'].includes(state.tab);
}
function activeUsage(){
  return state.usage==='physical' ? state.distance||'physical' : state.usage;
}
function collectionFilters(item){
  if(!matchesCollectionTab(item))return false;
  if(editionUsageActive()&&state.usage&&!usageFor(item).has(activeUsage()))return false;
  if(editionUsageActive()&&state.usage==='common'&&state.commonEffect&&!commonEffectsFor(item).has(state.commonEffect))return false;
  if(state.tab==='all'&&state.groups.length&&!state.groups.includes(item.group))return false;
  const chosen=selected.has(keyOf(item));
  if(state.progress==='saved'&&!chosen)return false;
  if(state.progress==='unsaved'&&chosen)return false;
  if(!inSlot((item.required||[]).join(' ')+' '+item.game+' '+item.name))return false;
  const q=normalize(state.query);
  return !q||normalize([item.name,item.effect,item.game,item.dc,...(item.required||[]),typeof JRO_NAME_PREFIX!=='undefined'?(JRO_NAME_PREFIX[keyOf(item)]||''):''].join(' ')).includes(q);
}
function matchesRank(tier){
  return state.tab!=='gacha'||!state.gachaRanks.length||state.gachaRanks.includes(gachaCatalog.rankFilter(tier));
}
function gachaFilters(p){
  const prizes=p.items.filter(drop=>matchesRank(drop.tier));
  if(state.tab==='gacha'&&state.gachaRanks.length&&!prizes.length)return false;
  if(!inSlot([p.name,...prizes.map(x=>x.name)].join(' ')))return false;
  const q=normalize(state.query);
  return !q||normalize([p.name,p.id,p.type,...prizes.flatMap(x=>[x.name,x.catalogName,x.itemId])].join(' ')).includes(q);
}
function itemFilters(it){
  const sources=it.sources.filter(x=>matchesRank(x.tier));
  if(!sources.length||!inSlot(it.name))return false;
  const q=normalize(state.query);
  return !q||normalize([it.name,it.catalogName,it.id,...sources.flatMap(x=>[x.pool,x.id,x.prizeName])].join(' ')).includes(q);
}
function button(label,action,datum){
  return '<button type="button" data-action="'+esc(action)+'" data-id="'+esc(datum)+'">'+esc(label)+'</button>';
}
// LT conversion only inherits actual GACHA entries of the exact same original
// item; the original's equipment EFFECTS are never copied onto the LT item.
let ltBaseNames;
function ltInheritedGacha(name){
 const enrich=window.StarroEquipmentEnrichment;
 if(!enrich?.isLT(name))return null;
 if(!ltBaseNames){
   const refs=Object.keys(window.StarroReferenceItems||{});
   const manual=Object.keys(catalog().equipmentDetails||{});
   const index=Object.values(window.StarroReferenceIndex?.items||{}).map(item=>item.name);
   const drops=configuredPools().flatMap(p=>p.items.map(x=>x.name));
   ltBaseNames=enrich.indexBaseNames([...refs,...manual,...index,...drops]);
 }
 const base=enrich.findBase(name,ltBaseNames);
 if(!base)return null;
 const baseDetail=equipDetail(base);
 const direct=baseDetail.sources.filter(enrich.isGachaSource);
 const related=equipmentFor(base);
 const gacha=(related?.sources||[]).map(x=>x.pool+(x.rate?'（'+x.rate+'）':''));
 const sources=window.StarroReferenceLookup.dedupeSources([...direct,...gacha].filter(enrich.isGachaSource));
 return sources.length?{base,sources}:null;
}
function registeredSources(name){
 const detail=equipDetail(name);
 const explicit=[detail.source,detail.sources,detail.obtain,detail.obtainFrom].flat().filter(x=>typeof x==='string'&&x.trim());
 const related=equipmentFor(name);
 const gacha=related?.sources.map(x=>x.pool+(x.rate?'（'+x.rate+'）':''))||[];
 const inherited=ltInheritedGacha(name);
 const linked=inherited?.sources.map(source=>'非LT原版「'+inherited.base+'」｜'+source+'（取得後需改造升級為 LT）')||[];
 return window.StarroReferenceLookup.dedupeSources([...explicit,...gacha,...linked]);
}
function selectedRequiredPanel(item){
 const required=item.required||[];
 return '<div class="catalog-selected-sources"><b>📍 所需道具與已登錄來源</b>'+
 (required.length?required.map(raw=>{
   const name=clean(raw).replace(/\s*[×x*]\s*\d+(?:\.\d+)?$/i,'');
   const sources=registeredSources(name),derived=ltInheritedGacha(name);
   return '<div class="catalog-source-line"><button type="button" data-equipment-name="'+esc(name)+'">'+imageHtml(imageFor(name,equipDetail(name).image),'🛡️')+'<span>'+esc(raw)+'</span> <span aria-hidden="true">›</span></button>'+
   '<small>'+esc(sources.length?sources.slice(0,3).join('、'):'尚未登錄取得來源')+'</small>'+
   (derived?'<small class="starro-lt-note">⚒ '+esc(window.StarroEquipmentEnrichment.conversionNote)+'</small>':'')+'</div>';
 }).join(''):'<p>此收藏尚無需求道具資料</p>')+'</div>';
}

function renderCollectionCard(item,i){
  const k=keyOf(item),has=selected.has(k),sourceCount=collectionSource(item).length;
  return '<article class="catalog-card"><div class="catalog-card__top">'+imageHtml(collectionImage(item),'')+
    '<div class="catalog-card__name">'+esc(item.name)+'</div></div><div class="catalog-card__body">'+
    '<div class="catalog-card__effect">'+esc(item.effect||'尚無效果說明')+'</div><div class="catalog-card__meta">'+
    '<span class="catalog-chip">'+esc(item.group||'自訂收藏')+'</span><span class="catalog-chip">佔格 '+esc(item.slot||0)+'</span>'+
    (sourceCount?'<span class="catalog-chip">'+sourceCount+' 筆轉蛋關聯</span>':'')+
    '</div>'+(has?selectedRequiredPanel(item):'')+'</div><div class="catalog-card__bottom">'+
    '<label class="catalog-pick"><input type="checkbox" data-pick-key="'+esc(k)+'" '+(has?'checked':'')+'><span>'+(has?'已收藏':'勾選收藏')+'</span></label>'+
    button('查看詳情','collection',String(i))+'</div></article>';
}
function renderPoolCard(p,i){
  return '<article class="catalog-card"><div class="catalog-card__top">'+imageHtml(imageFor(p.name,p.image),'🎁')+
  '<div class="catalog-card__name">'+esc(p.name)+'</div></div><div class="catalog-card__body"><div class="catalog-card__effect">'+esc([p.id?'編號 '+p.id:'',p.description].filter(Boolean).join(' · ')||'轉蛋獎品清單')+'</div>'+
  '<div class="catalog-card__meta"><span class="catalog-chip">'+esc(p.type||'其他')+'</span><span class="catalog-chip">'+p.items.length+' 種獎品</span></div>'+
  '</div><div class="catalog-card__bottom"><span class="catalog-notpicked">轉蛋池</span>'+button('查看獎品','pool',String(i))+'</div></article>';
}
function renderItemCard(it,i){
  const sources=it.sources.filter(x=>matchesRank(x.tier));
  const labels=[...new Set(sources.map(x=>gachaCatalog.rankLabel(x.tier)))];
  const pools=new Set(sources.map(x=>x.id||x.pool));
  return '<article class="catalog-card"><div class="catalog-card__top">'+imageHtml(imageFor(it.catalogName||it.name,it.image),'💎')+
  '<div class="catalog-card__name">'+esc(it.name)+'</div></div><div class="catalog-card__body"><div class="catalog-card__effect">已登錄 '+pools.size+' 個獎池</div>'+
  '<div class="catalog-card__meta">'+labels.map(label=>'<span class="catalog-chip">'+esc(label)+'</span>').join('')+'</div></div>'+
  '<div class="catalog-card__bottom"><span class="catalog-notpicked">來源查詢</span>'+button('查看來源','drop',String(i))+'</div></article>';
}
function renderEquipmentCard(item,i){
  const info=equipmentInfo(item);
  const role=equipmentAtlas && item.atlasCard ? StarroGearReference.cardRole(item.atlasCard.card) : '';
  const name='<div class="catalog-card__name">'+esc(item.name+role)+'</div>';
  return '<article class="catalog-card catalog-card--equipment"><div class="catalog-card__top">'+
    imageHtml(equipmentImage(item,info),'🛡️','lazy',equipmentAtlas?StarroAtlas.image(info.itemId):'')+
    (equipmentAtlas?'<div class="effect-item-name">'+name+atlas.effectBadges(info.itemId)+'</div>':name)+'</div>'+
    '<div class="catalog-card__body"><div class="catalog-card__effect">'+
    esc(info.description||info.stats||(equipmentAtlas?'':'查看裝備詳細資料及收藏來源'))+'</div><div class="catalog-card__meta">'+
    (!equipmentAtlas||item.collections.length?'<span class="catalog-chip">'+item.collections.length+' 項收藏需求</span>':'')+
    (item.sources.length?'<span class="catalog-chip">'+item.sources.length+' 筆轉蛋來源</span>':'')+'</div></div>'+
    '<div class="catalog-card__bottom"><span class="catalog-notpicked">'+
    esc([equipmentAtlas&&info.itemId?'#'+info.itemId:'',info.type||'裝備／卡片'].filter(Boolean).join(' · '))+'</span>'+
    button('裝備詳情','equipment',String(i))+'</div></article>';
}
let rendered=[];
function unifiedResults(collections,allPools){
  const collectionsFound=collections.filter(collectionFilters);
  const equipmentFound=equipmentEntries().filter(equipmentFilter());
  const poolsFound=allPools.filter(gachaFilters);
  const dropsFound=allItems('all').filter(itemFilters);
  // With no search term, the collection list is the primary browsing view.
  // When searching, merge all matching categories without forcing a tab switch.
  const q=normalize(state.query);
  const entries=q
    ? [
        ...collectionsFound.map(entry=>({kind:'collection',entry})),
        ...equipmentFound.map(entry=>({kind:'equipment',entry})),
        ...dropsFound.map(entry=>({kind:'drop',entry})),
        ...poolsFound.map(entry=>({kind:'pool',entry}))
      ]
    : collectionsFound.map(entry=>({kind:'collection',entry}));
  return {entries,counts:{collection:collectionsFound.length,equipment:equipmentFound.length,
    gacha:dropsFound.length+poolsFound.length},pools:poolsFound,drops:dropsFound};
}
function collectionStats(){return collectionSimulation.calculate(allCollections(),selected);}

const missingKey='starro_collection_missing_required_v147';
function missingSet(){try{return new Set(JSON.parse(localStorage.getItem(missingKey)||'[]'))}catch(e){return new Set()}}
function requiredCounts(collections){
  const counts=new Map();
  for(const it of collections)if(selected.has(keyOf(it)))for(const raw of it.required||[]){
    const s=String(raw||'').trim();if(!s)continue;
    const m=s.match(/^(.*?)(?:\s*(?:×|x|X|\*)\s*(\d+(?:\.\d+)?))$/);
    const name=(m?m[1]:s).trim(),qty=m?Number(m[2])||1:1;
    counts.set(name,(counts.get(name)||0)+qty);
  }
  return [...counts].sort((a,b)=>a[0].localeCompare(b[0],'zh-Hant'));
}
function renderRequiredSummary(collections){
  const missing=missingSet(),rows=requiredCounts(collections),lack=rows.filter(([n])=>missing.has(n));
  $('simRequiredCount').textContent='（'+rows.length+' 種）';$('simMissingCount').textContent='（'+lack.length+' 種）';
  $('simRequiredList').innerHTML=rows.length?rows.map(([n,q])=>'<label><input type="checkbox" data-missing-name="'+esc(n)+'" '+(!missing.has(n)?'checked':'')+'><span>'+esc(n)+'</span><b>× '+esc(q)+'</b></label>').join(''):'<p>尚未勾選收藏</p>';
  $('simMissingList').innerHTML=lack.length?lack.map(([n,q])=>'<div><span>'+esc(n)+'</span><b>× '+esc(q)+'</b></div>').join(''):'<p>目前沒有標記缺少的道具</p>';
}
window.StarroCollectionProgressAdapter={keys:()=>new Set(allCollections().map(keyOf)),snapshot:()=>[...selected],apply:values=>{selected=new Set(values);render();}};
const SIM_CAP_KEY='starro_collection_gallery_caps';
function renderSimulation(){
  const sim=collectionStats();
  const fmt=n=>Number(n).toLocaleString('zh-TW',{maximumFractionDigits:4});
  const cap=id=>Math.max(0,Math.floor(Number($(id).value)||0));
  const n=cap('simNormalCap'),s=cap('simSpecialCap');
  for(const [id,value] of Object.entries({simTotal:fmt(sim.total),simSelected:fmt(sim.count),simRate:(sim.total?100*sim.count/sim.total:0).toFixed(2)+'%',simNormal:fmt(sim.normal)+' / '+fmt(n),simSpecial:fmt(sim.special)+' / '+fmt(s),simSaved:fmt(sim.saved)}))$(id).textContent=value;
  $('simClearAll').disabled=sim.count===0;
  $('simNormal').classList.toggle('over-cap',sim.normal>n);$('simSpecial').classList.toggle('over-cap',sim.special>s);
  $('simEffectCount').textContent='（'+sim.entries.length+' 項）';$('simConditionCount').textContent='（'+sim.conditions.length+' 組）';
  $('simStats').innerHTML=sim.entries.length?sim.entries.map(([k,v])=>'<div class="catalog-sim-stat"><span>'+esc(k.replace(/%$/,''))+'</span><b>'+(v>0?'+':'')+esc(fmt(v))+(k.endsWith('%')?'%':'')+'</b></div>').join(''):'<div class="catalog-sim-empty">勾選收藏後會顯示總能力</div>';
  $('simConditions').innerHTML=sim.conditions.length?sim.conditions.map(x=>'<div class="catalog-sim-condition"><b>'+esc(x.name)+'</b>'+esc(x.effects)+'</div>').join(''):'<div class="catalog-sim-empty">目前沒有條件式效果</div>';
  return sim;
}
function render(){
  if(equipmentAtlas){
    loadSupplementalEquipment();
    for(const button of $('catalogWeaponSeries').querySelectorAll('button')){
      const active=button.dataset.series===state.series;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    }
    atlas?.render();
    return;
  }
  const collections=allCollections(),allPools=pools(state.tab==='all'?'all':state.gachaChannel);
  renderSpecialKinds(collections);
  renderScreenshotImport();
  const sim=renderSimulation();
  renderBulkScope(collections);
  renderCollectionUsage(collections);
  renderRequiredSummary(collections);
  collectionCovers??=window.StarroReferenceLookup.buildCollectionCovers(collections,catalog());
  $('catalogTotal').textContent=collections.length.toLocaleString('zh-TW');
  $('catalogPoolTotal').textContent=allPools.length.toLocaleString('zh-TW');
  const unified=state.tab==='all',gacha=state.tab==='gacha';
  if(unified&&state.query.trim())loadSupplementalEquipment();
  const tabs={all:'catalogTabAll',collection:'catalogTabCollection',special:'catalogTabSpecial',gacha:'catalogTabGacha'};
  for(const [key,id] of Object.entries(tabs)){
    $(id).classList.toggle('active',state.tab===key);
    $(id).setAttribute('aria-selected',String(state.tab===key));
  }
  const exchange=gacha&&state.view==='exchange';
  $('catalogRankMenu').hidden=!gacha;
  $('catalogExchange').hidden=!exchange;
  $('catalogBrowseControls').hidden=exchange;
  $('catalogResults').hidden=exchange;
  $('catalogPagination').hidden=exchange;
  $('catalogGroupMenu').hidden=!unified;
  $('catalogProgress').hidden=gacha;
  $('catalogViewSwitch').hidden=!gacha;
  $('catalogGachaChannel').hidden=!gacha;
  for(const button of $('catalogGachaChannel').querySelectorAll('button')){
    const active=button.dataset.channel===(state.gachaChannel==='shop'?'shop':'red');
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
  }
  $('catalogRedFilter').hidden=!gacha||state.gachaChannel==='shop';
  $('catalogRedFilter').value=state.gachaChannel==='shop'?'red':state.gachaChannel;
  const redPools=$('catalogViewSwitch').querySelector('[data-view="pools"]');
  redPools.hidden=state.gachaChannel==='shop';
  redPools.textContent={red:'所有紅利轉蛋與XR',bonus:'所有紅利轉蛋',xr:'所有紅利 XR'}[state.gachaChannel]||'';
  for(const control of $('catalogRankOptions').querySelectorAll('input')){
    control.parentElement.hidden=state.gachaChannel==='shop'&&['XR','UR'].includes(control.value);
  }
  $('catalogViewSwitch').querySelectorAll('button').forEach(button=>{
    const active=button.dataset.view===state.view;
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
  });
  if(exchange)return;
  const mixed=unified?unifiedResults(collections,allPools):null;
  // In the unified view, the collection filters apply to collection matches only.
  // Equipment and gacha entries continue matching the same search term.
  $('catalogSearchSummary').innerHTML=unified
    ? '<span>一站搜尋：</span><b>收藏 '+mixed.counts.collection+'</b><b>裝備／卡片 '+mixed.counts.equipment+'</b><b>轉蛋來源／獎品 '+mixed.counts.gacha+'</b>'
    : '';
  let results;
  if(unified)results=mixed.entries;
  else if(!gacha)results=collections.filter(collectionFilters);
  else if(state.view==='pools')results=allPools.filter(gachaFilters);
  else results=allItems(state.gachaChannel).filter(itemFilters);
  const card=(x,i)=>{
    const kind=unified?x.kind:(gacha?(state.view==='pools'?'pool':'drop'):'collection');
    const entry=unified?x.entry:x;
    if(kind==='equipment')return renderEquipmentCard(entry,i);
    if(kind==='pool')return renderPoolCard(entry,i);
    if(kind==='drop')return renderItemCard(entry,i);
    return renderCollectionCard(entry,i);
  };
  renderResultPage(results,card,{unified,emptyGacha:gacha&&!allPools.length});
}
function renderResultPage(results,card,{equipment=false,unified=false,emptyGacha=false}={}){
  const totalPages=Math.max(1,Math.ceil(results.length/state.pageSize));
  state.page=Math.min(state.page,totalPages);
  const start=(state.page-1)*state.pageSize;
  rendered=results.slice(start,start+state.pageSize);
  const query=state.query.trim();
  const webSearch=$('catalogOnlineSearch');
  if(webSearch){
    webSearch.href=query?(window.StarroOnlineLookup?.search(query)?.search||'https://www.divine-pride.net/database/item'):'https://www.divine-pride.net/database/item';
    webSearch.textContent=query?'🌐 全網查詢「'+query.slice(0,26)+'」':'🌐 前往 RO 道具資料庫';
  }
  $('catalogStatus').textContent=equipment&&loadingEquipment&&!results.length
    ? '正在載入台灣版裝備圖鑑…'
    : (unified?'全部類型｜':'')+'符合條件 '+results.length.toLocaleString('zh-TW')+' 筆｜每頁 '+state.pageSize+' 筆';
  $('catalogPage').textContent='第 '+state.page+' / '+totalPages+' 頁';
  $('catalogPrev').disabled=state.page<=1;$('catalogNext').disabled=state.page>=totalPages;
  $('catalogResults').innerHTML=rendered.length?rendered.map(card).join(''):
    '<div class="catalog-empty">'+(equipment&&loadingEquipment?'正在讀取裝備資料。':
      emptyGacha?'尚未登錄此類轉蛋資料。':'沒有符合條件的項目，請調整關鍵字或分類。')+'</div>';
}

function detailHeader(name,src,kind){
  return '<div class="catalog-detail-head">'+imageHtml(src,kind==='collection'?'📚':'🎁','eager')+
    '<div><h2 id="catalogDialogTitle">'+esc(name)+'</h2><p>'+esc(kind==='equipment'?'裝備能力與取得來源':kind==='collection'?'收藏效果、需求與轉蛋來源':'轉蛋獎品與來源')+'</p></div></div>';
}
function detailSection(title,items,format=esc){
  return '<div class="catalog-detail-section"><h3>'+esc(title)+'</h3>'+(items.length?
  '<ul class="catalog-detail-list">'+items.map(s=>'<li>'+format(s)+'</li>').join('')+'</ul>':
  '<p class="catalog-notpicked">目前沒有已建立的資料</p>')+'</div>';
}
function groupedRequiredSources(req){
  const names=[...new Set(req.map(raw=>clean(raw).replace(/\s*[×x*]\s*\d+(?:\.\d+)?$/i,'')))];
  return '<div class="catalog-detail-section"><h3>需求道具的已知取得來源</h3>'+names.map(name=>{
    const derived=ltInheritedGacha(name);
    const rows=window.StarroReferenceLookup.dedupeSources(registeredSources(name));
    const socketNote=window.StarroReferenceLookup.socketNote(name);
    return '<section style="margin:14px 0;padding:14px;border:1px solid #b8c8d8;border-radius:10px;background:#f4f7fb;color:#24384c;overflow-wrap:anywhere"><h4 style="margin:0 0 8px;font-size:1.08rem;color:#173653">'+esc(name)+'</h4>'+
      (derived?'<p style="margin:0 0 8px;color:#42566b">原始道具：'+esc(derived.base)+'</p>':'')+
      (rows.length?'<ul style="margin:0;padding-left:1.3em;line-height:1.65">'+rows.map(s=>'<li style="margin:4px 0;color:#24384c">'+registeredSourceHtml(s)+'</li>').join('')+'</ul>':'<p>尚未登錄取得來源</p>')+
      (socketNote?'<p style="margin:10px 0 0;color:#42566b">※ '+esc(socketNote)+'</p>':'')+
      (derived?'<p style="margin:10px 0 0;color:#42566b">※ 取得原始道具後，需改造升級為 LT。</p>':'')+'</section>';
  }).join('')+'</div>';
}
function poolPrizesHtml(prizes){
  const tiers=new Map(['XR','UR','SSS','SS','S'].map(tier=>[tier,[]]));
  for(const prize of prizes){
    const tier=prize.tier||'';
    if(!tiers.has(tier))tiers.set(tier,[]);
    tiers.get(tier).push(prize);
  }
  return '<div class="catalog-detail-section"><h3>轉蛋獎品</h3>'+[...tiers].filter(([,items])=>items.length)
    .map(([tier,items])=>'<section class="catalog-prize-tier" data-tier="'+esc(tier)+'"><h4>'+esc(gachaCatalog.rankLabel(tier))+
      '</h4><div class="catalog-equipment-list">'+items.map(prize=>{
        const name=prize.catalogName||prize.name;
        return '<button type="button" class="catalog-equipment-row" data-equipment-name="'+esc(name)+'">'+
          imageHtml(imageFor(name,equipDetail(name).image||prize.image),'🛡️')+
          '<span><b>'+esc(prize.name)+'</b>'+(prize.rate?'<small>'+esc(prize.rate)+'</small>':'')+
          '</span><span aria-hidden="true">›</span></button>';
      }).join('')+'</div></section>').join('')+'</div>';
}
function openDetail(kind,i,row=rendered[i]){
  if(!row)return;
  if(kind==='atlas-item'){atlas.openItem(row);return;}
  const entry=state.tab==='all'?row.entry:row;
  if(state.tab==='all')kind=row.kind;
  let html='';
  if(kind==='collection'){
    const req=entry.required||[],sources=collectionSource(entry);
    const has=selected.has(keyOf(entry));
    html=detailHeader(entry.name,collectionImage(entry),'collection')+
      detailSection('收藏效果',[entry.effect||'尚無效果說明'])+
      '<div class="catalog-detail-section"><h3>所需裝備／卡片（點選可查詳細資料與其他收藏）</h3>'+collectionEquipmentHtml(req)+'</div>'+
      groupedRequiredSources(req)+

      '<div class="catalog-detail-section"><button class="catalog-detail-btn" type="button" id="catalogToggleSelected" data-key="'+esc(keyOf(entry))+'">'+(has?'取消勾選':'✓ 標記已收藏')+'</button></div>';
  }else if(kind==='equipment'){
    html=equipmentDetailHtml(entry);
  }else if(kind==='pool'){
    html=detailHeader(entry.name,imageFor(entry.name,entry.image),'gacha')+
      detailSection('轉蛋類型／編號',[entry.type||'其他',entry.id||'未提供編號'])+
      poolPrizesHtml(entry.items);
  }else{
    const catalogName=entry.catalogName||entry.name;
    html=detailHeader(entry.name,imageFor(catalogName,entry.image),'gacha')+
      confirmedExchangeLink(entry.id)+'<div class="catalog-detail-section"><h3>各獎池的原始獎級</h3><ul class="catalog-detail-list">'+
      entry.sources.map(source=>'<li>'+poolLink({id:source.id,name:source.pool,
        channel:{XR:'xr','紅利轉蛋':'bonus'}[source.type]||'shop'})+' · '+esc([
        gachaCatalog.rankLabel(source.tier),source.prizeName!==entry.name?source.prizeName:'',source.rate
      ].filter(Boolean).join(' · '))+'</li>').join('')+'</ul></div>'+
      detailSection('其他已登錄來源',registeredSources(catalogName).filter(
        source=>!window.StarroEquipmentEnrichment.isGachaSource(source)
      ));
    const detail=equipDetail(catalogName);
    if(detail&&Object.keys(detail).length){
      html+=detailSection('道具詳細資料',[detail.type&&'分類：'+detail.type,detail.itemId&&'編號：'+detail.itemId,detail.description,window.StarroReferenceLookup.ability(detail),detail.stats,detail.socketNote].filter(Boolean))+
        twroItemDescription(detail);
      const reference=typeof detail.referenceUrl==='string'&&/^https:\/\//i.test(detail.referenceUrl)?detail.referenceUrl:'';
      // Detail source links are consolidated into the final source footer.

      html+=window.StarroOnlineLookup?.render(entry.name,detail.itemId,detail.referenceUrl||detail.referenceSite)||'';
    }
    const related=allCollections().filter(x=>(x.required||[]).some(r=>eqName(r)===eqName(catalogName)));
    html+=detailSection('相關收藏',related.slice(0,30).map(x=>x.name));
    if(!html.includes('starro-online-lookup'))html+=window.StarroOnlineLookup?.render(entry.name,detail?.itemId,detail?.referenceUrl||detail?.referenceSite)||'';
  }
  const detailInfo=kind==='equipment'?equipmentInfo(entry):kind==='drop'?equipDetail(entry.catalogName||entry.name):null;
  html+=window.StarroEquipmentEnrichment?.sourceFooter(
    detailInfo?.officialEffect,
    detailInfo?.referenceUrl||detailInfo?.referenceSite||(kind==='pool'&&entry.reference?window.StarroReferenceIndex?.site:''),
    entry.name
  )||'';
  renderDialogContent(html);
  const dialog=$('catalogDialog');
  if(!dialog.open)dialog.showModal();
}
function saveLocalProgress(){
  localStorage.setItem(progressKey,JSON.stringify([...selected]));
  $('simSaveStatus').textContent='本機已保存 '+selected.size+' 項收藏';
}
function downloadCollectionFile(data,name,type){
  const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');
  a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportCollectionExcel(){
  const collections=allCollections(),picked=collections.filter(it=>selected.has(keyOf(it))),sim=window.StarroCollectionSimulation.calculate(collections,selected),missing=missingSet();
  const stamp=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'});
  const sheets=[
    {name:'收藏總覽',rows:[['統計項目','數值'],['資料庫收藏',sim.total],['已勾選收藏',sim.count],['完成率',(sim.total?100*sim.count/sim.total:0).toFixed(2)+'%'],['普通使用格',sim.normal],['普通容量',Number($('simNormalCap').value)],['特殊使用格',sim.special],['特殊容量',Number($('simSpecialCap').value)],['重複道具節省格',sim.saved],['匯出日期',stamp]]},
    {name:'已選收藏',rows:[['分類','收藏名稱','效果','原始佔格','需求道具','收藏識別碼'],...picked.map(it=>[it.group,it.name,it.effect,Number(it.slot)||0,(it.required||[]).join('；'),keyOf(it)])]},
    {name:'總能力',rows:[['能力','加成','單位'],...sim.entries.map(([k,v])=>[k.replace(/%$/,''),v,k.endsWith('%')?'%':'數值'])]},
    {name:'條件式效果',rows:[['收藏名稱','效果'],...sim.conditions.map(x=>[x.name,x.effects])]},
    {name:'需求與缺少道具',rows:[['道具名稱','需求數量','持有狀態'],...requiredCounts(collections).map(([n,q])=>[n,q,missing.has(n)?'缺少':'已有'])]}
  ];
  downloadCollectionFile(window.StarroCollectionExport.workbook(sheets),'繁星收藏_'+stamp+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  $('simSaveStatus').textContent='已產生 Excel 匯出檔案';
}
function bulkScope(collections){
  if(!['all','collection','special'].includes(state.tab))return {active:false,items:[]};
  const active=state.tab==='special'||(editionUsageActive()&&Boolean(state.usage))||
    (state.tab==='all'&&state.groups.length>0)||state.slots.length>0||Boolean(state.query.trim())||state.progress!=='all';
  return {active,items:active?collections.filter(collectionFilters):[]};
}
function renderBulkScope(collections){
  const scope=bulkScope(collections),remaining=scope.items.filter(it=>!selected.has(keyOf(it))).length;
  $('simSelectAll').disabled=!scope.active||remaining===0;
  const picked=scope.items.length-remaining;
  $('simClearFiltered').disabled=!scope.active||picked===0;
  $('simClearFiltered').textContent='清除勾選'+(scope.active?'（'+picked.toLocaleString('zh-TW')+'）':'');
  $('simSelectAll').textContent='✓ 一鍵全選'+(scope.active?'（'+remaining.toLocaleString('zh-TW')+'）':'');
  $('simBulkScope').textContent=scope.active
    ?'符合條件的收藏 '+scope.items.length.toLocaleString('zh-TW')+' 項；尚未勾選 '+remaining.toLocaleString('zh-TW')+' 項（含所有分頁）'
    :'請先選擇收藏分類、特殊收藏或其他篩選條件；不會直接全選全站。';
}
function usageItems(collections,usage,includeCommon){
  return collections.filter(item=>{
    if(!matchesCollectionTab(item))return false;
    const types=usageFor(item);
    return types.has(usage) || (includeCommon && types.has('common'));
  });
}
function renderCollectionUsage(collections){
  const controls=$('catalogJroUsage');
  controls.hidden=!editionUsageActive();
  if(controls.hidden)return;
  $('catalogCollectionUsageTitle').textContent=state.tab==='special'?'特殊收藏用途':'普通收藏用途';
  const filter=$('catalogJroUsageFilter');
  const distance=$('catalogPhysicalDistance');
  const commonFilter=$('catalogCommonEffect');
  const clearCommon=$('catalogClearCommon');
  const commonSelected=state.usage==='common';
  const commonScope=commonSelected?bulkScope(collections).items:null;
  const commonLabel=commonEffectLabels?.[state.commonEffect]||'通用';
  if(commonFilter){
    commonFilter.parentElement.hidden=!commonSelected;
    if(commonSelected){
      const commonItems=usageItems(collections,'common',false);
      const counts=new Map();
      for(const item of commonItems){
        for(const effect of commonEffectsFor(item))counts.set(effect,(counts.get(effect)||0)+1);
      }
      commonFilter.replaceChildren(new Option('全部通用效果（'+commonItems.length.toLocaleString('zh-TW')+'）',''),
        ...Object.entries(commonEffectLabels).map(([key,label])=>
          new Option(label+'（'+(counts.get(key)||0).toLocaleString('zh-TW')+'）',key)));
      commonFilter.value=state.commonEffect;
    }
  }
  if(clearCommon){
    const picked=(commonScope||[]).filter(item=>selected.has(keyOf(item))).length;
    clearCommon.hidden=!commonSelected;
    clearCommon.disabled=!picked;
    clearCommon.textContent='取消勾選'+commonLabel+'（'+picked.toLocaleString('zh-TW')+'）';
  }
  distance.parentElement.hidden=state.usage!=='physical';
  distance.value=state.distance;
  for(const [key,label] of Object.entries(distanceLabels)){
    const count=usageItems(collections,key,false).length;
    distance.querySelector('option[value="'+key+'"]').textContent=label+'（'+count.toLocaleString('zh-TW')+'）';
  }
  const includeCommon=$('catalogJroIncludeCommon').checked;
  const missing=collections.filter(item=>matchesCollectionTab(item)&&!usageFor(item).size).length;
  for(const [usage,label] of Object.entries(collectionUsageLabels)){
    const total=usageItems(collections,usage,false).length;
    filter.querySelector('option[value="'+usage+'"]').textContent=label+'（'+total.toLocaleString('zh-TW')+'）';
    const scope=usage==='physical'&&state.usage==='physical' ? activeUsage() : usage;
    const withCommon=includeCommon&&['physical','magic'].includes(usage);
    const scoped=usage==='common'&&commonScope ? commonScope : usageItems(collections,scope,withCommon);
    const remaining=scoped.filter(item=>!selected.has(keyOf(item))).length;
    const action=controls.querySelector('button[data-usage-pick="'+usage+'"]');
    action.disabled=!remaining;
    const actionLabel=usage==='common'&&commonSelected ? commonLabel : distanceLabels[scope]||label;
    action.textContent='勾選全部'+actionLabel+'（'+remaining.toLocaleString('zh-TW')+'）';
  }
  filter.value=state.usage;
  $('catalogJroUsageHint').textContent=(commonSelected ? '可依通用效果查看收藏。複合收藏可出現在多個效果類別，勾選與取消會套用目前篩選的所有分頁。' :
    '冷卻依技能冷卻縮短分類，物理共用加成列入近距與遠距。複合效果可同時出現在多類。')+
    (missing?'另有 '+missing.toLocaleString('zh-TW')+' 項效果待補。':'');
}
function saveBulkSelection(next,message){
  window.StarroCollectionCloud?.pauseAutosave();
  try{
    localStorage.setItem('starro_collection_previous_selection',JSON.stringify([...selected]));
    localStorage.setItem(progressKey,JSON.stringify([...next]));
  }catch(e){$('simBulkStatus').textContent='本機保存失敗，未變更收藏。';return false;}
  selected=next;state.page=1;render();
  $('simBulkStatus').textContent=message+' 雲端存檔保留，需手動儲存才會覆蓋。';
  return true;
}
function renderSpecialKinds(collections){
  const kinds=$('catalogSpecialKinds');
  const active=state.tab==='special';
  kinds.hidden=!active;
  if(!active)return;
  const totals={equipment:[0,0],card:[0,0]};
  for(const item of collections){
    const counts=totals[capture.category(item)];
    if(!counts)continue;
    counts[1]++;
    if(selected.has(keyOf(item)))counts[0]++;
  }
  totals.all=totals.equipment.map((count,index)=>count+totals.card[index]);
  for(const button of kinds.querySelectorAll('button')){
    const kind=button.dataset.specialKind;
    button.classList.toggle('active',state.specialKind===kind);
    button.setAttribute('aria-pressed',String(state.specialKind===kind));
    button.querySelector('span').textContent=totals[kind].join('/');
  }
}
function initScreenshotImport(){
  const panel=$('catalogScreenshotImport'),fileInput=$('captureFiles'),list=$('captureMatches');
  const status=$('captureStatus'),add=$('captureApply'),clear=$('captureClear');
  const previews={
    collection:{label:'普通收藏',matches:new Map(),unknown:new Set(),message:''},
    special:{label:'特殊收藏',matches:new Map(),unknown:new Set(),message:''}
  };
  let busy=false;
  const activePreview=()=>previews[state.tab];
  function countChecked(){
    const count=list.querySelectorAll('input:checked').length;
    add.disabled=busy||!count;
    add.textContent=count?'加入 '+count+' 組收藏':'加入收藏';
  }
  function showPreview(){
    const preview=activePreview();
    panel.hidden=!preview;
    if(!preview)return;
    const {label,matches,unknown,message}=preview;
    const special=preview===previews.special;
    $('captureInstructions').textContent='截取遊戲內的'+label+'清單，保留綠色完成狀態、收藏名稱與收藏效果。'+
      '可一次選擇多張截圖'+(special?'或特殊收藏匯入檔':'')+'，核對後批次加入。截圖在瀏覽器辨識。';
    fileInput.accept='image/png,image/jpeg,image/webp'+(special?',application/json,.json':'');
    fileInput.disabled=busy;
    status.textContent=message;
    list.innerHTML=[...matches].filter(([key])=>!selected.has(key)).map(([key,match])=>
      '<label><input type="checkbox" value="'+esc(key)+'"'+(match.checked?' checked':'')+
      '> <span>'+esc(match.item.name)+(match.item.effect?' <small>'+esc(match.item.effect)+'</small>':'')+
      (match.source?' <small>請核對辨識文字「'+esc(match.source)+'」</small>':'')+'</span></label>'
    ).join('');
    $('captureUnknown').textContent=unknown.size?'待核對：'+[...unknown].join('、'):'';
    clear.hidden=!matches.size&&!unknown.size;
    clear.disabled=busy;
    countChecked();
  }
  function collect({matches,unknown},result){
    for(const match of result.matches){
      const key=keyOf(match.item);
      if(selected.has(key))continue;
      const previous=matches.get(key);
      if(!previous||(match.confirmed&&!previous.confirmed))matches.set(key,{...match,checked:match.confirmed});
    }
    for(const line of result.unknown)unknown.add(line);
  }
  function report(preview,message){
    preview.message=message;
    if(preview===activePreview())status.textContent=message;
  }
  async function importFiles(files){
    const preview=activePreview();
    if(!preview||!files.length||busy)return;
    const special=preview===previews.special;
    const available=allCollections().filter(item=>special?capture.category(item):item.group==='普通收藏');
    busy=true;
    showPreview();
    let reader;
    let skipped=0;
    const errors=[];
    try{
      for(const [index,file] of files.entries()){
        report(preview,'處理第 '+(index+1)+'／'+files.length+' 個檔案…');
        try{
          if(file.size>20*1024*1024)throw new Error('檔案超過 20 MB');
          if(/\.json$/i.test(file.name)){
            if(!special)throw new Error('請切換到特殊收藏再選擇匯入檔');
            collect(preview,capture.readCapture(await file.text(),available,keyOf));
          }else{
            const image=await capture.prepareImage(file);
            if(!image){skipped++;continue;}
            reader??=await capture.createReader();
            const result=capture.readRows(await reader.read(image),available);
            if(!result.matches.length&&!result.unknown.length){skipped++;continue;}
            collect(preview,result);
          }
        }catch(error){
          errors.push(file.name+'：'+error.message);
        }
      }
    }finally{
      try{await reader?.close();}finally{
        busy=false;
        fileInput.value='';
        const count=[...preview.matches.keys()].filter(key=>!selected.has(key)).length;
        report(preview,(count?'可加入 '+count+' 組，請核對下方清單。':'目前沒有可加入的收藏。')+
          (skipped?' 有 '+skipped+' 張未讀到完成列，請確認截圖包含狀態欄、收藏名稱與收藏效果。':'')+
          (errors.length?' '+errors.join('。'):''));
        showPreview();
      }
    }
  }
  fileInput.addEventListener('change',()=>importFiles([...fileInput.files]));
  panel.addEventListener('paste',event=>{
    const images=[...(event.clipboardData?.files||[])].filter(file=>file.type.startsWith('image/'));
    if(!images.length||busy)return;
    event.preventDefault();
    importFiles(images);
  });
  list.addEventListener('change',event=>{
    const input=event.target.closest('input');
    if(input)activePreview().matches.get(input.value).checked=input.checked;
    countChecked();
  });
  clear.onclick=()=>{
    const preview=activePreview();
    preview.matches.clear();
    preview.unknown.clear();
    report(preview,'');
    showPreview();
  };
  add.onclick=()=>{
    const preview=activePreview();
    const {matches,label}=preview;
    const keys=[...matches].filter(([key,match])=>match.checked&&!selected.has(key)).map(([key])=>key);
    if(!keys.length){report(preview,'勾選的項目已在收藏中。');return;}
    const message='已加入 '+keys.length+' 組'+label+'。';
    if(!saveBulkSelection(new Set([...selected,...keys]),message)){
      report(preview,'本機保存失敗，請檢查瀏覽器儲存權限。');
      return;
    }
    for(const key of keys)matches.delete(key);
    report(preview,message+'如需跨裝置保留，請儲存到雲端。');
    showPreview();
  };
  if(location.hash==='#catalogScreenshotImport')panel.open=true;
  return showPreview;
}
function selectCollectionUsage(usage){
  if(!editionUsageActive()||!Object.hasOwn(collectionUsageLabels,usage))return;
  const scope=usage==='physical'&&state.usage==='physical' ? activeUsage() : usage;
  const includeCommon=$('catalogJroIncludeCommon').checked&&['physical','magic'].includes(usage);
  const commonSelected=usage==='common'&&state.usage==='common';
  const collections=allCollections();
  const scoped=commonSelected ? bulkScope(collections).items : usageItems(collections,scope,includeCommon);
  const keys=scoped.map(keyOf).filter(key=>!selected.has(key));
  if(!keys.length)return;
  const label=commonSelected ? commonEffectLabels?.[state.commonEffect]||'通用' : distanceLabels[scope]||collectionUsageLabels[usage];
  const description=label+(includeCommon?'與通用':'');
  saveBulkSelection(new Set([...selected,...keys]),'已勾選 '+keys.length.toLocaleString('zh-TW')+' 項'+description+'收藏。');
}
function bulkSelect(all,filteredClear=false){
  const scope=bulkScope(allCollections());
  const additions=scope.items.filter(it=>!selected.has(keyOf(it)));
  const removals=new Set(scope.items.map(keyOf).filter(k=>selected.has(k)));
  if(all&&(!scope.active||!additions.length))return;
  if(filteredClear&&(!scope.active||!removals.size))return;
  const next=all?new Set([...selected,...additions.map(keyOf)]):filteredClear?new Set([...selected].filter(k=>!removals.has(k))):new Set();
  if(!confirm(all?'勾選目前篩選條件下尚未勾選的 '+additions.length+' 項收藏？其他已選收藏將保留。可能超過容量上限。':filteredClear?'取消目前篩選結果中的 '+removals.size+' 項收藏勾選？其他收藏及雲端存檔保留。':'確定清除本機所有收藏勾選？不會清除雲端存檔。'))return;
  saveBulkSelection(next,all?'已新增勾選 '+additions.length+' 項符合條件的收藏；目前共 '+next.size+' 項。':
    filteredClear?'已取消 '+removals.size+' 項符合條件的收藏；目前共 '+next.size+' 項。':'已清除本機收藏。');
}
function initExchange(){
  const planner=window.StarroExchangePlanner;
  const form=$('exchangePlanner'),input=$('exchangeInput'),quantity=$('exchangeQuantity');
  const target=$('exchangeTarget'),goal=$('exchangeGoalCount'),custom=$('exchangeCustom');
  const inventory=$('exchangeInventory'),recipes=$('exchangeRecipes'),routes=$('exchangeRoutes');
  const confirmed=gachaCatalog.confirmedExchanges;
  const extraInputs=confirmed.filter(rule=>confirmed.some(next=>next.input===rule.id))
    .map(rule=>[rule.name,rule.id]);
  const inputGroups=[...gachaCatalog.exchangeInputs,{label:'已確認兌換階梯',items:extraInputs}];
  const inputs=gachaCatalog.exchangeInputs.flatMap(group=>group.items.map(([name,id,source])=>
    [name,id,source||(group.label.startsWith('席琳')?group.label:'')]));
  const inputOptions=[...inputs,...extraInputs];
  const inputLabel=([name,id,source])=>name+'（'+id+(source?' · '+source:'')+'）';
  input.innerHTML=inputGroups.map(group=>'<optgroup label="'+esc(group.label)+'">'+
    group.items.map(item=>'<option value="'+esc(item[1])+'">'+esc(inputLabel(item))+'</option>').join('')+
    '</optgroup>').join('');
  $('exchangeInputs').innerHTML=gachaCatalog.exchangeInputs.map(group=>'<div class="catalog-exchange__group"><h3>'+esc(group.label)+
    '</h3><ul>'+group.items.map(item=>'<li>'+esc(inputLabel(item))+'</li>').join('')+'</ul></div>').join('');
  const index=window.StarroReferenceIndex?.items||{};
  const referenceIds=new Set(gachaCatalog.bossExchangeReferences.flatMap(group=>group.prizes||[]));
  for(const id of [...inputOptions.map(item=>item[1]),...Object.values(gachaCatalog.exchangeTargetIds)]){
    if(index[id])referenceIds.add(id);
  }
  const knownItems=[...referenceIds].filter(id=>index[id]).map(id=>[index[id].name,id]);
  const exchangeNames=new Map([...inputOptions.map(([name,id])=>[id,name]),...confirmed.map(rule=>[rule.id,rule.name])]);
  const chainRules=new Map(confirmed.map(rule=>[rule.id,rule]));
  $('exchangeChain').innerHTML=confirmed.map(rule=>'<li><strong>'+esc(exchangeNames.get(rule.input))+
    '（'+esc(rule.input)+'） × 5 → '+esc(rule.name)+'（'+esc(rule.id)+'） × 1</strong> · '+
    '<a href="?tab=gacha&amp;view=exchange&amp;target='+encodeURIComponent(rule.id)+'#exchangeResult">'+
    '試算'+esc(rule.name)+'</a></li>').join('');
  const sourceLink=source=>poolLink({id:source.boxId,name:source.name,channel:source.channel},
    source.name+'（'+[source.boxId,gachaCatalog.rankLabel(source.tier)].filter(Boolean).join(' · ')+'）');
  const prizeLinks=ids=>[...new Set(ids.flatMap(id=>(index[id]?.gacha||[])
    .filter(source=>source.channel==='shop').map(sourceLink)))].join('、');
  const bossPrizes=new Map(gachaCatalog.bossExchangeReferences.filter(group=>group.id&&group.prizes)
    .map(group=>[group.id,group.prizes]));
  $('exchangeBossList').innerHTML=gachaCatalog.bossExchangeReferences.map(group=>{
    const rows=(group.prizes||[]).map(id=>{
      const item=index[id];
      if(!item)return '<li>道具編號 '+esc(id)+'</li>';
      const pools=(item.gacha||[]).filter(pool=>pool.channel==='shop').map(sourceLink);
      return '<li><strong>'+esc(item.name)+'（'+esc(id)+'）</strong>'+
        (pools.length?'<br>'+[...new Set(pools)].join('、'):'')+'</li>';
    });
    return '<div class="catalog-exchange__boss"><h3>'+esc(group.name)+(group.id?'（'+esc(group.id)+'）':'')+'</h3>'+
      (group.note?'<p>'+esc(group.note)+'</p>':'')+(rows.length?'<ul>'+rows.join('')+'</ul>':'')+'</div>';
  }).join('');
  for(const [channel,labelId,listId,label] of [
    ['shop','exchangeGachaLabel','exchangeGachaList','所有關聯普通轉蛋'],
    ['red','exchangeXrLabel','exchangeXrList','所有關聯紅利轉蛋與 XR']
  ]){
    const associated=gachaCatalog.exchangeGachaPools(index,channel);
    $(labelId).textContent=label+'（'+associated.length+' 池）';
    $(listId).innerHTML=associated.map(pool=>'<li>'+poolLink(pool)+'<br>'+
      pool.prizes.map(prize=>esc(prize.name+'（'+gachaCatalog.rankLabel(prize.tier)+'）')).join('、')+'</li>').join('');
  }
  target.innerHTML=gachaCatalog.exchangeTargets.map(name=>'<option>'+esc(name)+'</option>').join('')+
    '<optgroup label="已確認兌換階梯">'+confirmed.map(rule=>
      '<option value="'+esc(rule.id)+'">'+esc(rule.name)+'</option>').join('')+'</optgroup>'+
    '<option value="custom">自行輸入</option>';

  const storageKey='starro_exchange_planner_v1';
  function saveSettings(){
    try{localStorage.setItem(storageKey,JSON.stringify({
      stock:inventory.value,recipes:recipes.value,target:target.value,custom:custom.value,goal:goal.value
    }));}catch(e){/* Calculation remains available when browser storage is blocked. */}
  }
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
    for(const [field,key] of [[inventory,'stock'],[recipes,'recipes'],[custom,'custom'],[goal,'goal']]){
      if(typeof saved[key]==='string')field.value=saved[key];
    }
    if([...target.options].some(option=>option.value===saved.target))target.value=saved.target;
  }catch(e){/* A blocked or invalid local store does not affect the calculation. */}
  const params=new URLSearchParams(location.search),requestedTarget=params.get('target');
  if(params.get('view')==='exchange'){
    const targetOption=Object.keys(gachaCatalog.exchangeTargetIds).find(name=>gachaCatalog.exchangeTargetIds[name]===requestedTarget)||requestedTarget;
    if([...target.options].some(option=>option.value===targetOption&&targetOption!=='custom'))target.value=targetOption;
  }

  const count=value=>value.toLocaleString('zh-TW');
  const status=$('exchangeResult'),targetSources=$('exchangeTargetSources'),routeList=$('exchangeRouteList');
  const ladder=$('exchangeLadder');
  function targetPoolLists(sources,shared=new Map()){
    const groups=[['普通轉蛋',sources.filter(source=>source.channel==='shop')],
      ['紅利轉蛋與 XR',sources.filter(source=>['bonus','xr'].includes(source.channel))]];
    return groups.map(([label,list])=>{
      const poolIds=new Set(list.map(source=>source.boxId||source.name));
      const rows=[...new Set(list.map(source=>{
        const related=shared.get(source.boxId);
        return '<li>'+sourceLink(source)+(related?.size?' · 同池另有 '+[...related].map(bossId=>
          esc((index[bossId]?.name||exchangeNames.get(bossId)||bossId)+'（'+bossId+'）')).join('、'):'')+'</li>';
      }))];
      return rows.length?'<details><summary>'+label+'（'+poolIds.size+' 池）</summary><ul class="catalog-exchange__gacha">'+rows.join('')+'</ul></details>':'';
    }).join('');
  }
  function renderTargetEvidence(id,output,sources,{shared,listedBossDrop,gachaOnly}){
    const exchangeDetails=gachaOnly?'<p>僅透過轉蛋取得。伊美樂心臟能量碎片無法加工成能量石。</p>':
      '<ol class="catalog-exchange__gacha"><li>投入道具 待確認 · 數量待確認</li><li>兌換順序 待確認</li></ol>'+
      '<p>波士掉落資料'+(listedBossDrop?'已列出此道具，兌換條件待確認。':'未列出此目標，兌換條件待確認。')+'</p>';
    ladder.innerHTML='<h3>兌換階梯核對</h3><p>目標道具 '+esc(output)+'（'+esc(id)+'）</p>'+exchangeDetails+
      (shared.size?'<p>有 '+shared.size+' 個普通獎池同時收錄波士關聯道具。</p>':'')+targetPoolLists(sources,shared);
    ladder.hidden=false;
  }
  function renderExchangeLadder(goalRule,targetCount,route,data){
    const steps=new Map(route.steps.map(step=>[step.id,step.batches]));
    steps.set(goalRule.id,targetCount);
    const rows=[];
    for(let rule=goalRule;rule;rule=chainRules.get(rule.input)){
      const times=steps.get(rule.id)||0n;
      const required=data.recipes.get(rule.id).materials.get(rule.input)*times;
      const inStock=data.stock.get(rule.input)||0n;
      const used=inStock<required?inStock:required;
      const inputName=exchangeNames.get(rule.input);
      const fromPrevious=chainRules.has(rule.input);
      const step=times?' × '+count(required)+' → '+esc(rule.name)+' × '+count(times)+
        '</strong><br>需兌換 '+count(times)+' 次 · 使用庫存 '+count(used)+'／'+count(inStock)+
        ' · '+(fromPrevious?'前階需補 ':'尚需籌備 ')+count(required-used):
        ' → '+esc(rule.name)+'</strong><br>已可由庫存供應下一階，這階可跳過。';
      rows.unshift('<li><strong>'+esc(inputName)+step+'</li>');
    }
    const missing=[...route.missing].map(([id,amount])=>esc(data.names.get(id))+' × '+count(amount));
    ladder.innerHTML='<h3>本次兌換階梯</h3><ol class="catalog-exchange__gacha">'+rows.join('')+'</ol><p>'+
      (missing.length?'需補齊 '+missing.join('、')+'。':'目前庫存與已填配方可完成此路線。')+'</p>';
    ladder.hidden=false;
  }
  function calculate(){
    const isCustom=target.value==='custom',selectedTarget=isCustom?custom.value.trim():target.value;
    const goalKey=planner.itemKey(selectedTarget);
    const knownGoal=confirmed.find(rule=>[rule.id,rule.name,...rule.aliases,index[rule.id]?.name||rule.name]
      .some(alias=>planner.itemKey(alias)===goalKey));
    const output=knownGoal?.name||selectedTarget;
    $('exchangeCustomField').hidden=!isCustom;
    ladder.hidden=true;
    routeList.hidden=true;
    routes.replaceChildren();
    targetSources.replaceChildren();
    const targets=gachaCatalog.exchangeTargetIds;
    const targetEntry=Object.entries(targets).find(([name,id])=>planner.itemKey(name)===goalKey||id===goalKey||'#'+id===goalKey);
    if(targetEntry){
      const [name,id]=targetEntry,evidence=gachaCatalog.exchangeEvidence(id,index);
      renderTargetEvidence(id,name,index[id]?.gacha||[],evidence);
      if(evidence.gachaOnly){
        status.textContent=name+'僅透過轉蛋取得。';
        saveSettings();
        return;
      }
    }
    if(!output){status.textContent='請輸入目標名稱。';return;}
    if(!Number.isSafeInteger(goal.valueAsNumber)||goal.valueAsNumber<1){
      status.textContent='目標數量請填正整數。';return;
    }
    try{
      const targetCount=BigInt(goal.valueAsNumber);
      const data=planner.readPlanner(inventory.value,recipes.value,inputOptions,knownItems,confirmed);
      const id=knownGoal?.id||data.identify(output);
      const directRecipe=!knownGoal&&planner.planTarget(id,targetCount,data);
      const candidates=knownGoal?inputOptions.filter(item=>item[1]===knownGoal.input):inputs;
      const {needed,rows,best}=directRecipe
        ? {needed:targetCount,rows:[directRecipe],best:directRecipe.ready?directRecipe:null}
        : planner.planRoutes(candidates,targetCount,data);
      const knownSources=index[id]?.gacha||[];
      const directLinks=targetEntry?'':targetPoolLists(knownSources);
      const bossSource=gachaCatalog.bossExchangeReferences.find(group=>group.id===id);
      if(directLinks||bossSource){
        targetSources.innerHTML='<p>目標道具 '+esc(output)+'（'+esc(id)+'）'+
          (bossSource?' · <a href="#exchangeBossSources">波士副本資料</a>':'')+'</p>'+directLinks;
      }
      const actionSummary=route=>{
        const earlierExchanges=route.steps.filter(step=>data.recipes.get(step.id).exchange)
          .reduce((sum,step)=>sum+step.batches,0n);
        const exchanges=earlierExchanges+(directRecipe?0n:targetCount);
        return '製作 '+count(route.batches-earlierExchanges)+' 批'+(exchanges?'＋兌換 '+count(exchanges)+' 次':'');
      };
      const preferred=best||rows.find(route=>route.hasRecipe||route.owned>0n);
      const goalLabel=output+' × '+count(targetCount);
      if(directRecipe)status.textContent='依自填配方，'+(best?'可取得 ':'目前缺料，目標為 ')+goalLabel+'。';
      else{
        status.textContent=best
          ? '最短路線：'+best.name+' × '+count(needed)+' → '+goalLabel+'（'+actionSummary(best)+'）'
          : '要取得 '+goalLabel+'，'+(knownGoal?'需 '+candidates[0][0]+' × '+count(needed):'需同一投入道具 '+count(needed)+' 個')+'。可在下方查看缺料。';
        if(!knownGoal)status.textContent='兌換資格待核對。5:1 試算 · '+status.textContent;
      }
      if(data.replaced.length)status.textContent+=' '+data.replaced.join('、')+'採用已確認配方，自訂內容保留在配方欄。';
      if(knownGoal)renderExchangeLadder(knownGoal,targetCount,rows[0],data);
      routes.innerHTML=rows.map(route=>{
        const steps=route.steps.map(step=>{
          const recipe=data.recipes.get(step.id);
          const materials=[...recipe.materials].map(([id,amount])=>
            esc(data.names.get(id))+' × '+count(amount*step.batches));
          return '<li>'+(recipe.exchange?'兌換 ':'製作 ')+esc(data.names.get(step.id))+
            ' × '+count(step.produced)+'（'+count(step.batches)+(recipe.exchange?' 次':' 批')+
            '）<br>使用 '+materials.join('、')+'</li>';
        });
        if(knownGoal)steps.push('<li>兌換 '+esc(goalLabel)+'<br>使用 '+esc(route.name)+' × '+count(needed)+'</li>');
        const missing=route.missing.size?'<p>還缺 '+[...route.missing].map(([id,amount])=>
          esc(data.names.get(id))+' × '+count(amount)).join('、')+'。</p>':'';
        const recipeNote=!route.hasRecipe&&!route.ready?'<p>尚無此道具的製作配方。</p>':'';
        const source=route.source?'<p>來源 '+esc(route.source)+'</p>':'';
        const relatedIds=new Set(bossPrizes.get(route.id)||[route.id]);
        for(const step of route.steps){
          relatedIds.add(step.id);
          for(const id of data.recipes.get(step.id).materials.keys())relatedIds.add(id);
        }
        const links=prizeLinks([...relatedIds]);
        const related=links?'<p>普通轉蛋來源 '+links+'</p>':'';
        return '<details class="catalog-exchange__route" data-route-id="'+esc(route.id)+'"'+(route===preferred?' open':'')+
          '><summary><strong>'+esc(route.name)+'</strong><span>持有 '+count(route.owned)+
          (data.recipes.get(route.id)?.exchange?' · 由前階可換得 ':' · 可製作 ')+count(route.craftable)+
          (directRecipe?'':' · 可換 '+count(route.exchanges)+' 目標')+'</span></summary>'+
          '<p>'+(route.ready?'可完成目標，':'補齊下列材料後，')+actionSummary(route)+'。</p>'+
          (steps.length?'<ol>'+steps.join('')+'</ol>':'')+missing+recipeNote+source+related+
          (directRecipe?'':'<p>全數用於兌換時剩餘 '+count(route.remainder)+' 個投入道具。</p>')+'</details>';
      }).join('');
      $('exchangeRouteLabel').textContent='查看製作路線（'+count(rows.length)+' 筆）';
      routeList.hidden=!rows.length;
      saveSettings();
    }catch(error){status.textContent=error.message;}
  }
  $('exchangeSetStock').addEventListener('click',()=>{
    const amount=quantity.valueAsNumber,[name,id]=inputOptions.find(item=>item[1]===input.value);
    if(!Number.isSafeInteger(amount)||amount<0){status.textContent='持有數量請填非負整數。';return;}
    const aliases=new Set([name,id,'#'+id,index[id]?.name||name,
      ...(confirmed.find(rule=>rule.id===id)?.aliases||[])].map(planner.itemKey));
    const lines=inventory.value.split(/\r?\n/).filter(line=>
      line.trim()&&!aliases.has(planner.itemKey(line.split(/[|｜]/)[0])));
    inventory.value=[...lines,id+' | '+amount].join('\n');
    calculate();
  });
  form.addEventListener('submit',event=>{event.preventDefault();calculate();});
  for(const field of [target,goal,custom])field.addEventListener('change',calculate);
  calculate();
}
function syncSlotLabel(){
  $('catalogSlotLabel').textContent=state.slots.length
      ? '裝備分類：'+(state.slots.length<=2?state.slots.join('、'):'已選 '+state.slots.length+' 種')
      : '裝備分類：全部';
}
function closeFilterMenus(menuIds){
  document.addEventListener('click',event=>{
    for(const id of menuIds){
      const menu=$(id);
      if(menu.open&&!menu.contains(event.target))menu.open=false;
    }
  });
}
function initBrowseControls(){
  $('catalogSlots').innerHTML=slots.slice(1).map(x=>'<label><input type="checkbox" value="'+esc(x)+'"> '+esc(x)+'</label>').join('');
  $('catalogSlots').addEventListener('change',()=>{
    state.slots=[...$('catalogSlots').querySelectorAll('input:checked')].map(x=>x.value);
    state.page=1;syncSlotLabel();render();
  });
  $('catalogSearch').addEventListener('input',e=>{state.query=e.target.value;state.page=1;render()});
  $('catalogPrev').onclick=()=>{state.page--;render();window.scrollTo({top:250,behavior:'smooth'})};
  $('catalogNext').onclick=()=>{state.page++;render();window.scrollTo({top:250,behavior:'smooth'})};
  $('catalogResults').addEventListener('click',e=>{
    const itemButton=e.target.closest('button[data-equipment-name]');
    if(itemButton){
      const item=equipmentFor(itemButton.dataset.equipmentName);
      const fallback=item||{name:itemButton.dataset.equipmentName,collections:[],sources:[]};
      renderDialogContent(equipmentDetailHtml({...fallback,name:itemButton.dataset.equipmentName}));
      $('catalogDialog').showModal();
      return;
    }
    const b=e.target.closest('button[data-action]');if(b)openDetail(b.dataset.action,Number(b.dataset.id));
  });
  $('catalogDialogClose').onclick=()=>$('catalogDialog').close();
  $('catalogDialog').onclick=e=>{if(e.target===$('catalogDialog'))$('catalogDialog').close()};
  document.addEventListener('error',e=>{
    const img=e.target;
    if(!(img instanceof HTMLImageElement)||!img.matches('.catalog-cover img'))return;
    if(img.dataset.fallbackSrc){
      const url=img.dataset.fallbackSrc;
      delete img.dataset.fallbackSrc;
      img.src=url;
      return;
    }
    const cover=img.parentElement;if(!cover)return;
    cover.textContent=img.dataset.fallbackIcon||'🛡️';
    cover.setAttribute('aria-label','暫無可用圖片');
  },true);
  $('catalogDialogContent').addEventListener('click',e=>{
    const itemBtn=e.target.closest('[data-equipment-name]');
    if(itemBtn){
      const item=equipmentFor(itemBtn.dataset.equipmentName);
      if(item)renderDialogContent(equipmentDetailHtml(item));
      return;
    }
    const relatedBtn=e.target.closest('[data-collection-key]');
    if(relatedBtn){
      const item=allCollections().find(x=>keyOf(x)===relatedBtn.dataset.collectionKey);
      if(item)$('catalogDialogContent').innerHTML=detailHeader(item.name,collectionImage(item),'collection')+
        detailSection('收藏效果',[item.effect||''])+
        '<div class="catalog-detail-section"><h3>需求裝備</h3>'+collectionEquipmentHtml(item.required||[])+'</div>';
      return;
    }
    const b=e.target.closest('#catalogToggleSelected');if(!b)return;
    if(selected.has(b.dataset.key))selected.delete(b.dataset.key);else selected.add(b.dataset.key);
    localStorage.setItem(progressKey,JSON.stringify([...selected]));
    window.StarroCollectionCloud?.scheduleSave();
    b.textContent=selected.has(b.dataset.key)?'取消勾選':'✓ 標記已收藏';
    render();
  });
  document.addEventListener('starro-config-applied',()=>{
    cachedCollections=null;
    cachedPools.clear();
    cachedPrizes.clear();
    cachedEquipmentEntries=null;
    equipmentDetails.clear();
    ltBaseNames=null;
    collectionCovers=null;
    render();
  });
}
function initEquipmentAtlas(){
  closeFilterMenus(['catalogSlotMenu']);
  const params=new URLSearchParams(location.search);
  const series=params.get('series');
  if([...$('catalogWeaponSeries').querySelectorAll('button')].some(button=>button.dataset.series===series))state.series=series;
  state.query=params.get('q')||'';
  $('catalogSearch').value=state.query;
  const resetEquipment=()=>{
    Object.assign(state,{query:'',slots:[],series:'',page:1});
    $('catalogSearch').value='';
    document.querySelectorAll('#catalogSlots input:checked').forEach(input=>input.checked=false);
    syncSlotLabel();
  };
  atlas=StarroAtlas.mount({state,queryRender:render,resetEquipment,equipment:equipmentEntries,equipmentInfo,
    equipmentIndex:()=>atlasEquipmentIndex,equipmentDescriptions:STARRO_EQUIPMENT_SEARCH.descriptions,
    equipmentFilter,renderList:renderResultPage,gearCard:renderEquipmentCard,
    escapeHtml:esc,imageHtml,detailButton:button,
    openDialog(name,label,src,description,source){
      renderDialogContent('<div class="catalog-detail-head">'+imageHtml(src,'圖','eager')+
        '<div><h2 id="catalogDialogTitle">'+esc(name)+'</h2><p>'+esc(label)+'</p></div></div>'+
        '<div class="catalog-detail-section"><h3>台灣版說明</h3><p class="catalog-item-description">'+
        esc(description||'目前沒有文字說明。')+'</p><a href="'+esc(source)+
        '" target="_blank" rel="noopener noreferrer">台服資料來源</a></div>');
      if(!$('catalogDialog').open)$('catalogDialog').showModal();
    }});
  render();
}
function init(){
  initBrowseControls();
  if(equipmentAtlas){initEquipmentAtlas();return;}
  initExchange();
  renderScreenshotImport=initScreenshotImport();
  $('catalogSpecialKinds').addEventListener('click',event=>{
    const button=event.target.closest('button[data-special-kind]');
    if(!button)return;
    state.specialKind=button.dataset.specialKind;
    state.page=1;
    render();
  });
  $('simSelectAll').onclick=()=>bulkSelect(true);
  $('simClearFiltered').onclick=()=>bulkSelect(false,true);
  $('simClearAll').onclick=()=>bulkSelect(false);
  $('catalogJroUsageFilter').onchange=event=>{state.usage=event.target.value;state.page=1;render();};
  $('catalogPhysicalDistance').onchange=event=>{state.distance=event.target.value;state.page=1;render();};
  $('catalogCommonEffect')?.addEventListener('change',event=>{state.commonEffect=event.target.value;state.page=1;render();});
  $('catalogClearCommon')?.addEventListener('click',()=>bulkSelect(false,true));
  $('catalogJroIncludeCommon').onchange=()=>renderCollectionUsage(allCollections());
  $('catalogJroUsage').addEventListener('click',event=>{
    const action=event.target.closest('button[data-usage-pick]');
    if(action)selectCollectionUsage(action.dataset.usagePick);
  });
  $('simLocalSave').onclick=()=>{try{saveLocalProgress();}catch(e){$('simSaveStatus').textContent='本機保存失敗，請檢查瀏覽器儲存權限。';}};
  $('simExportExcel').onclick=()=>{try{exportCollectionExcel();}catch(e){$('simSaveStatus').textContent='Excel 匯出失敗：'+e.message;}};
  $('simExportBackup').onclick=()=>downloadCollectionFile(JSON.stringify({version:1,selected:[...selected],missing:[...missingSet()]},null,2),'繁星收藏備份.json','application/json');
  $('simImportBackup').onclick=()=>$('simBackupFile').click();
  $('simBackupFile').addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file)return;
    try{
      if(file.size>8*1024*1024)throw Error('備份檔案超過 8 MB');
      const isExcel=/\.xlsx$/i.test(file.name);
      const d=isExcel?window.StarroCollectionExport.readSelection(await file.arrayBuffer()):JSON.parse(await file.text());
      const values=Array.isArray(d)?d:d?.selected;
      if(!Array.isArray(values)||values.some(v=>typeof v!=='string'||!v.trim())||
        (d?.missing!==undefined&&(!Array.isArray(d.missing)||d.missing.some(v=>typeof v!=='string'))))throw Error('備份格式錯誤');
      const valid=new Set(allCollections().map(keyOf)),next=new Set(values.map(normalizeSavedKey));
      const unknown=[...next].filter(k=>!valid.has(k));
      if(unknown.length)throw Error('有 '+unknown.length+' 項收藏未對應目前圖鑑，本機收藏保留');
      if(!confirm('將本機收藏替換為備份中的 '+next.size+' 項？'))return;
      localStorage.setItem('starro_collection_previous_selection',JSON.stringify([...selected]));
      localStorage.setItem(progressKey,JSON.stringify([...next]));
      selected=next;
      window.StarroCollectionCloud?.pauseAutosave();
      render();
      if(d.missing!==undefined){
        localStorage.setItem(missingKey,JSON.stringify(d.missing));
        renderRequiredSummary(allCollections());
      }
      $('simSaveStatus').textContent='已還原 '+next.size+' 項本機收藏；如需雲端備份，請按儲存到雲端。';
    }catch(err){$('simSaveStatus').textContent='還原失敗：'+err.message;}finally{e.target.value='';}
  });
  $('simRequiredList').addEventListener('change',e=>{const t=e.target.closest('[data-missing-name]');if(!t)return;const m=missingSet();if(t.checked)m.delete(t.dataset.missingName);else m.add(t.dataset.missingName);try{localStorage.setItem(missingKey,JSON.stringify([...m]));}catch(e){}renderRequiredSummary(allCollections());});
  try{const caps=JSON.parse(localStorage.getItem(SIM_CAP_KEY)||'{}');for(const id of ['simNormalCap','simSpecialCap'])if(Number.isFinite(caps[id]))$(id).value=id==='simSpecialCap'&&caps[id]===600?800:caps[id];}catch(e){}
  for(const id of ['simNormalCap','simSpecialCap'])$(id).addEventListener('input',()=>{
    try{localStorage.setItem(SIM_CAP_KEY,JSON.stringify({simNormalCap:Number($('simNormalCap').value),simSpecialCap:Number($('simSpecialCap').value)}));}catch(e){}
    renderSimulation();
  });
  const syncLabels=()=>{
    syncSlotLabel();
    $('catalogRankLabel').textContent=state.gachaRanks.length
      ? '獎級：'+state.gachaRanks.map(rank=>rank==='unknown'?'待確認':rank).join('、')
      : '獎級：全部';
    $('catalogGroupLabel').textContent=state.groups.length
      ? '收藏分類：'+(state.groups.length<=2?state.groups.join('、'):'已選 '+state.groups.length+' 種')
      : '收藏分類：全部';
  };
  $('catalogGroups').addEventListener('change',()=>{
    state.groups=[...$('catalogGroups').querySelectorAll('input:checked')].map(x=>x.value);
    state.page=1;syncLabels();render();
  });
  $('catalogRankOptions').innerHTML=[...gachaCatalog.ranks,'unknown'].map(rank=>
    '<label><input type="checkbox" value="'+rank+'"> '+(rank==='unknown'?'待確認':rank)+'</label>').join('');
  $('catalogRankOptions').addEventListener('change',()=>{
    state.gachaRanks=[...$('catalogRankOptions').querySelectorAll('input:checked')].map(x=>x.value);
    state.page=1;syncLabels();render();
  });
  closeFilterMenus(['catalogGroupMenu','catalogSlotMenu','catalogRankMenu']);
  syncLabels();
  $('catalogTabAll').onclick=()=>{state.tab='all';state.page=1;render()};
  $('catalogTabCollection').onclick=()=>{state.tab='collection';state.page=1;render()};
  $('catalogTabSpecial').onclick=()=>{state.tab='special';state.page=1;render()};
  $('catalogTabGacha').onclick=()=>{state.tab='gacha';state.page=1;render()};
  function changeGachaChannel(channel){
    Object.assign(state,{gachaChannel:channel,gachaRanks:[],view:'pools',page:1});
    for(const control of $('catalogRankOptions').querySelectorAll('input'))control.checked=false;
    syncLabels();render();
  }
  $('catalogGachaChannel').addEventListener('click',event=>{
    const button=event.target.closest('button[data-channel]');
    if(!button)return;
    const displayed=state.gachaChannel==='shop'?'shop':'red';
    if(displayed!==button.dataset.channel)changeGachaChannel(button.dataset.channel);
    else if(displayed==='shop'&&state.view!=='pools'){
      Object.assign(state,{view:'pools',page:1});
      render();
    }
  });
  $('catalogRedFilter').addEventListener('change',event=>changeGachaChannel(event.target.value));
  $('catalogViewSwitch').addEventListener('click',e=>{const b=e.target.closest('button[data-view]');if(b){state.view=b.dataset.view;state.page=1;render()}});
  for(const [id,key] of [['catalogProgress','progress']]){
    $(id).onchange=e=>{state[key]=e.target.value;state.page=1;render()};
  }
  $('catalogReset').onclick=()=>{
    Object.assign(state,{query:'',groups:[],progress:'all',gachaRanks:[],slots:[],series:'',page:1,usage:'',distance:'',commonEffect:'',specialKind:'all'});
    ['catalogSearch'].forEach(id=>$(id).value='');
    ['catalogProgress'].forEach(id=>$(id).value='all');
    document.querySelectorAll('#catalogSlots input,#catalogGroups input,#catalogRankOptions input').forEach(x=>x.checked=false);
    syncLabels();
    render();
  };
  $('catalogResults').addEventListener('change',e=>{
    const pick=e.target.closest('input[data-pick-key]');if(!pick)return;
    if(pick.checked)selected.add(pick.dataset.pickKey);else selected.delete(pick.dataset.pickKey);
    localStorage.setItem(progressKey,JSON.stringify([...selected]));
    window.StarroCollectionCloud?.scheduleSave();
    render();
  });
  window.addEventListener('storage',e=>{if(e.key===progressKey){selected=loadSelection();render()}});
  const params=new URLSearchParams(location.search);
  if(params.get('tab')==='all')state.tab='all';
  if(params.get('tab')==='collection')state.tab='collection';
  if(params.get('tab')==='special')state.tab='special';
  if(Object.hasOwn(collectionUsageLabels,params.get('usage')))state.usage=params.get('usage');
  if(params.get('tab')==='gacha'){
    state.tab='gacha';
    if(['red','bonus','xr'].includes(params.get('channel')))state.gachaChannel=params.get('channel');
    if(['items','pools','exchange'].includes(params.get('view')))state.view=params.get('view');
  }
  const poolId=state.tab==='gacha'&&state.view==='pools'?params.get('pool'):null;
  const query=poolId||params.get('q');
  if(query){state.query=query;$('catalogSearch').value=query;}
  render();
  if(poolId)openDetail('pool',-1,pools(state.gachaChannel).find(pool=>String(pool.id)===poolId));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
