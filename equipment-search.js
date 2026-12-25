/* The searchable catalog combines StarRO records with a separately cited TWRO snapshot. */
const STARRO_EQUIPMENT_SEARCH = (() => {
  let primaryRequest;
  let indexRequest;
  let descriptionRequest;
  const key = text=>String(text??'').normalize('NFKC').replace(/\s+/g,'').toLowerCase();
  const stem = text=>key(text).replace(/\[\d+\]$/,'');
  const removedDamageEquipment = new Set(['400401','信仰頭','天地樹的信仰']);
  const isDamageSelectable = (id,name)=>!removedDamageEquipment.has(key(id)) && !removedDamageEquipment.has(stem(name));
  const textSlots = {
    頭飾:['頭上','頭中','頭下'],頭具:['頭上','頭中','頭下'],飾品:['飾品左','飾品右'],
    頭上:['頭上'],頭中:['頭中'],頭下:['頭下'],鎧甲:['鎧甲'],衣服:['鎧甲'],披肩:['披肩'],
    武器:['武器'],盾牌:['盾牌'],鞋子:['鞋子'],靴子:['鞋子'],卡片:['卡片'],護身符:['護身符']
  };

  function json(url){
    return fetch(url).then(response=>{
      if(!response.ok)throw new Error('HTTP '+response.status);
      return response.json();
    });
  }

  function primary(){
    if(window.StarroReferenceIndex)return Promise.resolve(window.StarroReferenceIndex);
    return primaryRequest ??= new Promise((resolve,reject)=>{
      const script = document.createElement('script');
      script.src = 'catalog-reference-data.js?v=jro-headgear';
      script.onload = ()=>resolve(window.StarroReferenceIndex||{});
      script.onerror = ()=>{primaryRequest=undefined;reject(new Error('圖鑑資料無法載入'))};
      document.head.append(script);
    });
  }

  function mergeData(reference,twro){
    const entries = new Map();
    const official = new Map(Object.entries(twro.items).map(([id,[name,slots,sockets,costume,weaponType]])=>[
      id,{id,name,slots,sockets,costume,weaponType,twro:true,source:'台灣版道具資料'}
    ]));
    for(const [id,meta] of Object.entries(reference.items||{})){
      const match = official.get(id);
      const confirmed = match && [meta.name,meta.alias].some(name=>name && stem(name)===stem(match.name));
      const slots = confirmed ? match.slots : meta.slots || textSlots[meta.type] ||
        (meta.type==='影子裝備' ? [meta.name.match(/(鎧甲|手套|盾牌|神盾|戰靴|鞋子|耳環|墜子)(?:\s*\[\d+\])?$/u)?.[1]].filter(Boolean)
          .map(part=>'影子'+({神盾:'盾牌',戰靴:'鞋子'}[part]||part)) : []);
      entries.set(id,{
        id,name:meta.name,slots,meta,twro:Boolean(confirmed),sockets:confirmed ? match.sockets : meta.sockets,
        costume:confirmed && match.costume,weaponType:confirmed ? match.weaponType : undefined,
        source:meta.twroOnly ? '台灣版道具資料' : '繁星圖鑑'
      });
    }
    for(const [id,item] of official)if(!entries.has(id))entries.set(id,item);
    return {entries,source:twro.source};
  }

  function load(){
    return indexRequest ??= Promise.all([primary().catch(()=>({})),json('data/twro-equipment-index.json?v=atlas-facets')])
      .then(([reference,twro])=>mergeData(reference,twro))
      .catch(error=>{indexRequest=undefined;throw error});
  }

  function search({entries},query,slot){
    const q=key(query);
    if(!q)return [];
    const matches=[];
    for(const row of entries.values()){
      if(slot && (!row.slots.includes(slot) || row.costume))continue;
      const name=key(row.name), alias=key(row.meta?.alias);
      const rank = q===row.id || q===name || q===alias || q===stem(name) ? 0
        : name.startsWith(q)||alias.startsWith(q) ? 1
        : name.includes(q)||alias.includes(q) ? 2 : -1;
      if(rank>=0)matches.push({row,rank});
    }
    return matches.sort((a,b)=>a.rank-b.rank || Number(a.row.source!=='繁星圖鑑')-Number(b.row.source!=='繁星圖鑑'))
      .slice(0,30).map(({row})=>row);
  }

  function descriptions(){
    return descriptionRequest ??= json('data/twro-equipment-descriptions.json?v=shadow-gloves')
      .catch(error=>{descriptionRequest=undefined;throw error});
  }

  const description = id=>descriptions().then(rows=>rows[id]||'');

  function displayType(slots){
    const first=slots[0]||'';
    if(first.startsWith('頭'))return first;
    if(first.startsWith('飾品'))return '飾品';
    if(first.startsWith('影子'))return '影子裝備';
    return first;
  }

  return {load,search,description,descriptions,displayType,isDamageSelectable};
})();
