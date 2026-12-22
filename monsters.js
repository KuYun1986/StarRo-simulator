(function(){
  'use strict';

  const ranks = {Normal:'一般', Mvp:'MVP', Boss:'非 MVP 王', Event:'活動', Guardian:'守護者', Battlefield:'戰場'};
  const races = {
    Formless:'無形', Undead:'不死', Brute:'動物', Plant:'植物', Insect:'昆蟲', Fish:'魚貝',
    Demon:'惡魔', Demihuman:'人形', Angel:'天使', Dragon:'龍族',
    Player_Human:'玩家（人類）', Player_Doram:'玩家（喵族）'
  };
  const elements = {
    Neutral:'無', Water:'水', Earth:'地', Fire:'火', Wind:'風', Poison:'毒',
    Holy:'聖', Dark:'暗', Ghost:'念', Undead:'不死'
  };
  const sizes = {Small:'小型', Medium:'中型', Large:'大型'};
  const portraitBase = 'https://static.divine-pride.net/images/mobs/png/';
  const $ = id => document.getElementById(id);
  const edition = $('monsterEdition');
  const search = $('monsterSearch');
  const results = $('monsterResults');
  const status = $('monsterStatus');
  const dialog = $('monsterDialog');
  const retry = $('monsterRetry');
  const perPage = 30;
  const filters = [
    {input:$('monsterRank'), key:'rank', labels:ranks},
    {input:$('monsterRace'), key:'race', labels:races},
    {input:$('monsterElement'), key:'element', labels:elements},
    {input:$('monsterElementLevel'), key:'elementLevel', labels:{}},
    {input:$('monsterSize'), key:'size', labels:sizes}
  ];
  const rates = new Intl.NumberFormat('zh-TW', {style:'percent', minimumFractionDigits:2, maximumFractionDigits:3});
  const number = new Intl.NumberFormat('zh-TW');
  const datasets = new Map();
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[c]);
  const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const label = (labels, key) => labels[key] ?? key;
  let current = null;
  let page = 1;

  function listIndex(data){
    return data.monsters.map(monster => {
      const drops = [
        ...(monster.drops || []), ...(monster.mvpDrops || []), ...Object.values(monster.mapDrops || {}).flat()
      ];
      const itemIds = [...new Set(drops.map(drop => drop.item))];
      const itemNames = itemIds.flatMap(id => [data.items[id].name, data.items[id].english]);
      return {
        monster, itemIds,
        text: [monster.name, monster.english, monster.code, ...itemNames].map(normalize)
      };
    });
  }

  function syncFilters(){
    for(const {input, key, labels} of filters){
      const selected = input.value;
      const values = new Set(current.data.monsters.map(monster => String(monster[key])));
      input.replaceChildren(new Option('全部', ''));
      const keys = [...new Set([...Object.keys(labels), ...values])];
      for(const value of keys){
        if(values.has(value))input.add(new Option(label(labels, value), value));
      }
      if(values.has(selected))input.value = selected;
    }
  }

  function portraitHtml(monster, detail = false){
    const size = detail ? 96 : 64;
    return '<span class="monster-portrait"><span class="monster-portrait__empty">圖片待補</span>'+
      '<img src="'+portraitBase+encodeURIComponent(monster.id)+'.png" alt="'+(detail?escapeHtml(monster.name):'')+
      '" width="'+size+'" height="'+size+'" loading="'+(detail?'eager':'lazy')+'" decoding="async" referrerpolicy="no-referrer"></span>';
  }

  function showPortrait(event){
    const img = event.target;
    if(img instanceof HTMLImageElement && img.matches('.monster-portrait img') && img.naturalWidth > 1 && img.naturalHeight > 1){
      img.parentElement.classList.add('monster-portrait--ready');
    }
  }

  function render(){
    if(!current)return;
    const query = normalize(search.value);
    const numericId = /^\d+$/.test(query) ? Number(query) : null;
    const selected = filters.filter(({input}) => input.value);
    const rows = current.index.filter(({monster, itemIds, text}) => {
      if(!selected.every(({input, key}) => String(monster[key]) === input.value))return false;
      if(!query)return true;
      return numericId === null ? text.some(term => term.includes(query)) : monster.id === numericId || itemIds.includes(numericId);
    });
    const pageCount = Math.max(1, Math.ceil(rows.length / perPage));
    page = Math.min(page, pageCount);
    status.textContent = rows.length
      ? '符合 '+number.format(rows.length)+'／'+number.format(current.index.length)+' 筆怪物'
      : '找不到符合條件的怪物。';
    results.innerHTML = rows.slice((page-1)*perPage, page*perPage).map(({monster}) =>
      '<button type="button" class="monster-card" data-monster-id="'+monster.id+'">'+
      portraitHtml(monster)+'<span class="monster-card__text">'+
      '<small>'+escapeHtml(label(ranks, monster.rank))+' · #'+monster.id+' · Lv. '+monster.level+'</small>'+
      '<strong>'+escapeHtml(monster.name)+'</strong>'+
      '<span>'+escapeHtml([label(races, monster.race), label(elements, monster.element)+monster.elementLevel, label(sizes, monster.size)].join(' · '))+'</span></span></button>'
    ).join('');
    $('monsterPages').hidden = pageCount < 2;
    $('monsterPageNumber').textContent = '第 '+page+'／'+pageCount+' 頁';
    $('monsterPrev').disabled = page === 1;
    $('monsterNext').disabled = page === pageCount;
  }

  function lootTable(title, drops, denominator){
    return '<h3>'+escapeHtml(title)+'</h3>'+
      '<table class="monster-loot" aria-label="'+escapeHtml(title)+'"><thead><tr><th scope="col">道具</th><th scope="col">基礎機率</th></tr></thead><tbody>'+
      drops.map(({item, rate, protected: protectedDrop, option}) => {
        const data = current.data.items[item];
        const notes = ['#'+item];
        if(protectedDrop)notes.push('不可偷竊');
        if(option)notes.push('隨機詞條 '+option);
        return '<tr><td>'+escapeHtml(data.name)+'<small>'+escapeHtml(notes.join(' · '))+'</small></td>'+
          '<td>'+rates.format(rate/denominator)+'</td></tr>';
      }).join('')+'</tbody></table>';
  }

  function openDetail(id){
    const monster = current?.byId.get(id);
    if(!monster)return;
    const fields = [
      ['階級', label(ranks, monster.rank)], ['等級', monster.level],
      ['種族', label(races, monster.race)], ['體型', label(sizes, monster.size)],
      ['屬性', label(elements, monster.element)+' Lv. '+monster.elementLevel],
      ['HP', number.format(monster.hp)], ['Base EXP', number.format(monster.baseExp)],
      ['Job EXP', number.format(monster.jobExp)]
    ];
    let loot = monster.drops?.length
      ? lootTable('一般掉落', monster.drops, 10000)
      : '<h3>一般掉落</h3><p>此版本的怪物資料表未列一般掉落。</p>';
    if(monster.mvpDrops?.length){
      loot += lootTable('MVP 獎勵', monster.mvpDrops, 10000)+
        '<p>MVP 表中的數字是各項抽取率，發放依實際抽取順序與設定。</p>';
    }
    for(const [map, drops] of Object.entries(monster.mapDrops || {})){
      if(drops.length)loot += lootTable('地圖限定掉落 · '+map, drops, 100000);
    }
    const link = '?version='+encodeURIComponent(current.data.edition)+'&monster='+monster.id;
    $('monsterDetail').innerHTML = '<div class="monster-detail-head">'+portraitHtml(monster,true)+
      '<div><h2 id="monsterTitle">'+escapeHtml(monster.name)+'</h2>'+
      '<p>'+escapeHtml([monster.english, monster.code, '#'+monster.id, current.name].join(' · '))+'</p></div></div>'+
      '<p>rAthena 公開基礎掉率，繁星本服待核對。</p>'+
      '<dl class="monster-meta">'+fields.map(([key, value]) => '<div><dt>'+key+'</dt><dd>'+escapeHtml(value)+'</dd></div>').join('')+'</dl>'+
      loot+'<p><a href="'+link+'">此怪物的專屬連結</a> · <a href="https://www.divine-pride.net/database/monster/'+
      encodeURIComponent(monster.id)+'">Divine Pride 圖片來源</a></p>';
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  async function loadEdition(id){
    current = null;
    results.replaceChildren();
    $('monsterPages').hidden = true;
    retry.hidden = true;
    status.textContent = '載入怪物資料…';
    if(!datasets.has(id)){
      datasets.set(id, fetch('data/monsters/'+id+'.json?v=20261223').then(async response => {
        if(!response.ok)throw new Error('Monster database is unavailable');
        const data = await response.json();
        if(data.edition !== id || !Array.isArray(data.monsters))throw new Error('Invalid monster database');
        return {data, index:listIndex(data), byId:new Map(data.monsters.map(monster => [monster.id, monster]))};
      }).catch(error => {
        datasets.delete(id);
        throw error;
      }));
    }
    try{
      const loaded = await datasets.get(id);
      if(edition.value !== id)return;
      current = {...loaded,name:edition.selectedOptions[0].textContent};
      page = 1;
      syncFilters();
      render();
    }catch{
      if(edition.value !== id)return;
      status.textContent = '怪物資料載入失敗。';
      retry.hidden = false;
    }
  }

  function applyFilters(){
    page = 1;
    render();
  }

  edition.addEventListener('change', () => loadEdition(edition.value));
  retry.addEventListener('click', () => loadEdition(edition.value));
  search.addEventListener('input', applyFilters);
  $('monsterFilters').addEventListener('change', applyFilters);
  $('monsterReset').addEventListener('click', () => {
    search.value = '';
    for(const {input} of filters)input.value = '';
    applyFilters();
    search.focus();
  });
  $('monsterPrev').addEventListener('click', () => {page--;render();});
  $('monsterNext').addEventListener('click', () => {page++;render();});
  results.addEventListener('load', showPortrait, true);
  dialog.addEventListener('load', showPortrait, true);
  results.addEventListener('click', event => {
    const card = event.target.closest('[data-monster-id]');
    if(card)openDetail(Number(card.dataset.monsterId));
  });

  const params = new URLSearchParams(location.search);
  if(params.get('version') === 'pre-re')edition.value = 'pre-re';
  const requested = params.get('monster');
  search.value = params.get('q') || requested || '';
  loadEdition(edition.value).then(() => {
    if(requested)openDetail(Number(requested));
  });
})();
