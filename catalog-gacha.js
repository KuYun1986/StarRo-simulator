/* Prize pools come from the existing public reference index and site configuration. */
(function(root){
'use strict';

const ranks=['SSS','SS','S','UR','XR'];
const key=text=>String(text??'').normalize('NFKC').replace(/\s+/g,'').toLowerCase();
const rankLabel=tier=>tier?tier+' 獎':'獎級待確認';
const rankFilter=tier=>ranks.includes(tier)?tier:'unknown';
const poolEdition=name=>Number(key(name).match(/\((\d+)\)$/)?.[1]??Infinity);
const byEdition=(a,b)=>poolEdition(a.name)-poolEdition(b.name)||0;

// The reference encyclopedia's gacha-data lists artwork separately from its item icons.
const poolArtOrigin='https://ro-collectitem-yuno.netlify.app/gacha-art/';
const poolArtIds=new Set([
 '61901','61902','61903','61904','61905','61906','61907','61908','61909','61910','61911','61912',
 '61913','61914','61915','61916','61917','61918','61919','61920','61921','61922','61923','61924',
 '61925','61926','61927','61928','61929','61930','61931','61932','61933','61934','61935','61936',
 '61937','61938','61939','61940','61941','61942','61943','61944','61945','61946','61947','61948',
 '61949','61950','61951','61952','61953','61954','61955','61956','61957','61958','61959','61960',
 '61961','61962','61963','61964','61965','61966','61967','61968','61969','61970','61971','61972',
 '61973','61974','61975','61976','61977','61978','61979','61980','61981','61982','61983','61984',
 '61985','61986','61987','61988','61989','61990','61991','61992','61993','61994','61995','61996',
 '61997','61998','61999','62114','62115','62116','62117','62118','62119','62120','62121','62122',
 '62123','62124','62125','62126','62127','62128','62129','62130','62131','62132','62133','62134',
 '62135','62136','62137','62138','62139','62140','62141','62142','62143','62144','62145','62146',
 '62147','62148','62149','62150','62151','62152','62153','62154','62155','62156','62157','62158',
 '62159','62160','62161','62162','62163','62164','62165','62166','62167','62168','62169','62170',
 '62171','62172','62173','62174','62175','62176','62177','62178','62179','62180','62181','62182',
 '62183','62184','62185','62186','62187','62188','62189','62190','62191','62192','62193','62194',
 '62195','62196','62197','62198','62199','62200','62201','62202','62203','62204','62205','62206',
 '62207','62208','62209','62210','62211','62212','62301','62302','62303','62304','62305','62306',
 '62307','62308','62309','62310','62311','62312','62313','62314','62315','62316','62317','62318',
 '62319','62320','62321','62322','62323','62324','62325','62326','62327','62328','62329','62330',
 '62331','62332','62333','62334','62335','62336','62337','62338','62339','62340','62341','62342',
 '62343','62344','62345','62346','62347','62348','62349','62350','62351','62352','62353','62354',
 '62355','62356','62357','62358','62359','62360','62361','62362','62363','62364','62365','62366',
 '62367','62368','62369','62370','62371','62372','62373','62374','62375','62376','62377','62378',
 '62379','62380','62381','62382','62383','62384','62385','62386','62387','62388','62389','62390',
 '62391','62392','62393','62394','62395','62396','62397','62398','62399','62400','62401','62402',
 '62403','62404','62405','62406','62407','62408','62409','62410','62411','62412','62413','62414',
 '62415','62416','62417','62418','62419','62420','62421','62422','62423','62424','62425','62426',
 '62427','62428','62429','62430','62431','62432','62433','62434','62435','62436','62437','62438',
 '62439','62440','62441','62442','62443','62444','62445','62446','62447','62448','62449','62450',
 '62451','62452','62453','62454','62455','62456','62457','62458','62459','62460','62461','62462',
 '62463','62464','62465','62466','62467','62468','62469','62470','62471','62472','62473','62474',
 '62475','62476','62477','62478','62479','62480','62481',
]);
function buildPools(reference={},configured=[],channel='shop'){
 const type={shop:'商城轉蛋',bonus:'紅利轉蛋',xr:'XR'}[channel];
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
    image:poolArtIds.has(id)?poolArtOrigin+id+'.webp':reference[id]?.image||'',items:[]
   });
   const pool=byId.get(poolKey),tier=source.tier||'';
   if(!pool.items.some(drop=>drop.itemId===item.itemId&&drop.tier===tier)){
    pool.items.push({name:source.prizeName||item.name,catalogName:item.name,itemId:item.itemId,image:item.image,tier});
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
   const indices=items.flatMap((drop,i)=>[drop.name,drop.catalogName].some(name=>key(name)===key(prize.name))&&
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
 const pools=[...additional,...byId.values()];
 return channel==='bonus'||channel==='xr'?pools.sort(byEdition):pools;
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
const exchangeTargetIds={
 '曙光之心':'1001413','正義女神寶石':'1001797','晨曦之心':'1001786','魔星石':'1001438',
 '憤怒武器箱子':'68768','狂怒武器箱子':'68767','伊美樂心臟能量碎片':'1001256',
 '伊美樂心臟能量石':'1001174','影子純淨手套':'24880','影子清澈神盾':'1270047'
};
const exchangeTargets=Object.keys(exchangeTargetIds);
// The player confirmed the Energy Stone is only obtained through gacha.
const gachaOnlyTargets=new Set(['1001174']);
function exchangeEvidence(id,reference={}){
 const ordinary=reference[id]?.gacha?.filter(source=>source.channel==='shop')||[];
 const poolIds=new Set(ordinary.map(source=>source.boxId).filter(Boolean));
 const bossItems=new Set(bossExchangeReferences.flatMap(group=>[group.id,...(group.prizes||[])]).filter(Boolean));
 const shared=new Map();
 for(const bossId of bossItems){
  for(const source of reference[bossId]?.gacha||[]){
   if(source.channel!=='shop'||!poolIds.has(source.boxId))continue;
   if(!shared.has(source.boxId))shared.set(source.boxId,new Set());
   shared.get(source.boxId).add(bossId);
  }
 }
 return {shared,listedBossDrop:bossItems.has(id),gachaOnly:gachaOnlyTargets.has(id)};
}
// The user confirmed both directions and the amount consumed per exchange.
const confirmedExchanges=[
 {id:'480024',name:'思念者斗篷',aliases:['思念斗篷'],input:'100547'},
 {id:'60480',name:'影子猛瑪箱',aliases:['猛瑪','影子猛瑪箱子'],input:'480024'}
];
function exchangeGachaPools(reference={},channel='shop'){
 const ids=new Set([
  ...exchangeInputs.flatMap(group=>group.items.map(item=>item[1])),
  ...bossExchangeReferences.flatMap(group=>group.prizes||[]),
  ...confirmedExchanges.map(rule=>rule.id),
  ...Object.values(exchangeTargetIds)
 ]);

 const pools=new Map();
 for(const id of ids){
  const item=reference[id];
  for(const source of item?.gacha||[]){
   if(!source.name||(channel==='red'?!['bonus','xr'].includes(source.channel):source.channel!==channel))continue;
   const poolKey=source.boxId||key(source.name);
   if(!pools.has(poolKey))pools.set(poolKey,{id:source.boxId,name:source.name,channel:source.channel,prizes:[]});
   const pool=pools.get(poolKey);
   if(!pool.prizes.some(prize=>prize.id===id&&prize.tier===source.tier)){
    pool.prizes.push({id,name:source.prizeName||item.name,tier:source.tier});
   }
  }
 }
 return [...pools.values()].sort((a,b)=>{
  if(a.channel!==b.channel)return a.channel==='bonus'?-1:1;
  return (channel==='shop'?0:byEdition(a,b))||a.name.localeCompare(b.name,'zh-Hant')||
   String(a.id||'').localeCompare(String(b.id||''));
 });
}
function exchange(quantity){
 if(!Number.isSafeInteger(quantity)||quantity<0)return null;
 return {received:Math.floor(quantity/5),remaining:quantity%5};
}

const api={buildPools,ranks,rankLabel,rankFilter,exchangeInputs,exchangeTargets,exchangeTargetIds,exchange,bossExchangeReferences,confirmedExchanges,exchangeGachaPools,exchangeEvidence};
root.StarroCatalogGacha=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
