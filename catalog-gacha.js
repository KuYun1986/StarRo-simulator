/* Prize pools come from the existing public reference index and site configuration. */
(function(root){
'use strict';

const ranks=['SSS','SS','S','UR','XR'];
const key=text=>String(text??'').normalize('NFKC').replace(/\s+/g,'').toLowerCase();
const rankLabel=tier=>tier?tier+' 獎':'獎級待確認';
const rankFilter=tier=>ranks.includes(tier)?tier:'unknown';

function buildPools(reference={},configured=[],channel='shop'){
 const type=channel==='xr'?'XR':'商城轉蛋';
 const byId=new Map(),otherIds=new Set();
 for(const item of Object.values(reference)){
  if(!item?.name)continue;
  for(const source of item.gacha||[]){
   if(!source.name)continue;
   const id=String(source.boxId||'');
   if(source.channel!==channel){
    if(id)otherIds.add(id);
    continue;
   }
   const poolKey=id?'id:'+id:'name:'+key(source.name);
   if(!byId.has(poolKey))byId.set(poolKey,{
    id,name:source.name,type,reference:true,
    image:reference[id]?.image||'',items:[]
   });
   const pool=byId.get(poolKey),tier=source.tier||'';
   if(!pool.items.some(drop=>drop.itemId===item.itemId&&drop.tier===tier)){
    pool.items.push({name:item.name,itemId:item.itemId,image:item.image,tier});
   }
  }
 }

 // The same name may have more than one historical pool ID.
 const additional=[];
 for(const pool of configured){
  if(!pool?.name||!Array.isArray(pool.items))continue;
  const id=String(pool.id||'').trim();
  const matched=id?byId.get('id:'+id):null;
  if(channel==='shop'&&(/紅利/.test(pool.name)||['紅利轉蛋','XR'].includes(pool.type)))continue;
  if(!matched){
   if(pool.type!==type||otherIds.has(id))continue;
   additional.push({...pool,items:pool.items.filter(drop=>drop?.name)});
   continue;
  }
  const items=[...matched.items];
  for(const prize of pool.items.filter(drop=>drop?.name)){
   const indices=items.flatMap((drop,i)=>key(drop.name)===key(prize.name)&&
    (!prize.tier||drop.tier===prize.tier)?[i]:[]);
   if(indices.length===1){
    const i=indices[0],match=items[i];
    items[i]={...match,...prize,tier:prize.tier||match.tier,image:prize.image||match.image};
   }else{
    items.push(prize);
   }
  }
  byId.set('id:'+id,{...matched,...pool,id,type:matched.type,items,image:pool.image||matched.image});
 }
 return [...additional,...byId.values()];
}

// User-supplied StarRo names and IDs. Source descriptions remain verbatim.
const exchangeInputs=[
 {label:'可製作的頭飾',items:[
  ['精靈王冠','19019'],['大型獸人英雄頭盔','5375'],['新娘的髮帶','5801'],
  ['可口草莓帽','18853'],['飄渺大地禮帽','18943'],['復仇者海盜帽','5969'],
  ['依莎紅耳帽','18908'],['依莎褐耳帽','18909'],['人蔘精帽','18558'],['天狗卷軸','19112']
 ]},
 {label:'可掉落的寶箱',items:[
  ['死亡女巫的寶箱','60779','波士O'],['R001-Bestia的寶箱','60777','波士O'],
  ['達納托斯的寶箱','60604','魔劍副本'],['變異救世主凱美拉的寶箱','60778','波士O'],
  ['生體研究頭飾箱','100547','波士O'],['凱薩祝福防具盒','60619','野王']
 ]},
 {label:'席琳基米掉落（波士O）',items:[
  ['席琳的沾血黑禮服[1]','450135'],['基米的胸針[1]','32237']
 ]}
];
// Boss-instance exchange references supplied by the user.
const bossExchangeReferences=[
 {id:'60604',name:'達納托斯的寶箱'},
 {id:'60619',name:'凱薩祝福防具盒'},
 {id:'60777',name:'R001-Bestia的寶箱',prizes:['20940','410016','420003','410091']},
 {id:'60778',name:'變異救世主凱美拉的寶箱'},
 {id:'60779',name:'死亡女巫的寶箱',prizes:['410093'],note:'封印的鎖鏈 [1]（1 洞）不可換此寶箱。'},
 {id:'100547',name:'生體研究頭飾箱',prizes:['100547','480024','60480']},
 {name:'席琳基米掉落',prizes:['450135','32237']}
];
const exchangeTargets=[
 '曙光之心','正義女神寶石','晨曦之心','魔星石','憤怒武器箱子','狂怒武器箱子',
 '伊美樂心臟能量碎片','伊美樂心臟能量石','影子純淨手套','影子清澈神盾'
];
// The user confirmed both directions and the amount consumed per exchange.
const confirmedExchanges=[
 {id:'480024',name:'思念者斗篷',aliases:['思念斗篷'],input:'100547'},
 {id:'60480',name:'影子猛瑪箱',aliases:['猛瑪','影子猛瑪箱子'],input:'480024'}
];
function exchangeGachaPools(reference={},channel='shop'){
 const ids=new Set([
  ...exchangeInputs.flatMap(group=>group.items.map(item=>item[1])),
  ...bossExchangeReferences.flatMap(group=>group.prizes||[]),
  ...confirmedExchanges.map(rule=>rule.id)
 ]);
 const targetNames=new Set(exchangeTargets.map(key));
 for(const item of Object.values(reference))if(targetNames.has(key(item.name)))ids.add(item.itemId);

 const pools=new Map();
 for(const id of ids){
  const item=reference[id];
  for(const source of item?.gacha||[]){
   if(source.channel!==channel||!source.name)continue;
   const poolKey=source.boxId||key(source.name);
   if(!pools.has(poolKey))pools.set(poolKey,{id:source.boxId,name:source.name,prizes:[]});
   const pool=pools.get(poolKey);
   if(!pool.prizes.some(prize=>prize.id===id&&prize.tier===source.tier)){
    pool.prizes.push({id,name:item.name,tier:source.tier});
   }
  }
 }
 return [...pools.values()].sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant')||
  String(a.id||'').localeCompare(String(b.id||'')));
}
function exchange(quantity){
 if(!Number.isSafeInteger(quantity)||quantity<0)return null;
 return {received:Math.floor(quantity/5),remaining:quantity%5};
}

const api={buildPools,ranks,rankLabel,rankFilter,exchangeInputs,exchangeTargets,exchange,bossExchangeReferences,confirmedExchanges,exchangeGachaPools};
root.StarroCatalogGacha=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
