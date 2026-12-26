/* Effects shown here are a read-only view of one damage calculation.
   A catalog entry alone never establishes that an effect is active. */
const StarroEffectStatus = (() => {
  'use strict';
  const engine = typeof module==='object' && module.exports ? require('./damage-loadout-effects.js') : StarroDamageLoadout;
  const labels = {applied:'已套用',blocked:'條件未達',pending:'待核對'};
  const states = Object.keys(labels);
  const storageKey = 'starro_damage_effect_status_v3';
  const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const amount = new Intl.NumberFormat('zh-TW',{signDisplay:'exceptZero',maximumFractionDigits:4});
  const format = ({name,value,unit=''}) => name.replace(/^屬性魔物(物理|魔法)$/,'對全屬性魔物的$1傷害')+
    (Number.isFinite(value)?' '+amount.format(value)+unit:'');
  const condition = ({grade,gradeSlot='',gradeSlots,min,step,refineSlots,refineSlot='',baseMin,baseStep,weaponLevel,armorLevel,twoHanded,skills,pair,pairCard,job,jobs,statMin,statStep,trigger,mode}={}) =>
    [grade && (gradeSlots ? gradeSlots.join('、')+'皆須' : gradeSlot)+'評級 '+grade+' 以上',min && (refineSlots ? refineSlots.join('、')+'精煉合計 +' : refineSlot+'精煉 +')+min+' 以上',step && (refineSlots ? refineSlots.join('、')+'精煉合計每 +' : refineSlot+'精煉每 +')+step,
      baseMin && 'Base Lv. '+baseMin+' 以上',baseStep && 'Base Lv. 每 '+baseStep,
      weaponLevel && weaponLevel+' 級武器',armorLevel && armorLevel+' 級防具',twoHanded && '雙手武器',
      skills?.join('／'),pair && '搭配 '+pair,pairCard && '搭配卡片 #'+pairCard,
      job || jobs?.join('／'),statMin && statMin.join(' ≥ '),statStep && statStep.join(' 每 '),trigger,
      mode && (mode==='magic'?'魔法':'物理')].filter(Boolean).join('、');

  function group(groups,id,slot,title){
    if(!groups)return null;
    const entry = {id:String(id||''),slot,title,rows:[]};
    groups.push(entry);
    return entry;
  }

  function record(entry,label,status,reason=''){
    if(!entry)return;
    const row = {label,status,reason};
    entry.rows.push(row);
    return row;
  }

  function declared(entry,effect,requirements,blocked){
    if(!entry)return;
    const rule = engine.destination({...effect,elements:requirements?.elements});
    const label = format(effect);
    const needs = condition(requirements);
    const scaled = requirements?.step || requirements?.baseStep || requirements?.statStep;
    const row = rule ? record(entry,label,'blocked',blocked || (scaled ? needs+'，顯示合計值' : needs))
      : record(entry,label,'pending',needs || '尚無可試算的數值規則');
    if(entry.members || requirements?.pair || requirements?.pairCard)row.set = true;
    return row;
  }

  // Only evaluations carrying a row from the active loadout may update the report.
  // Equipment comparisons deliberately use separate effects without these references.
  function finish(groups,results,context){
    const {enabled,measured,manualIgnore,critical} = context;
    for(const effect of results){
      const row = effect.statusRow;
      if(!row)continue;
      const rule = engine.destination(effect);
      if(!rule || effect.note==='效果記錄')continue;
      if(effect.note!=='已套用' && effect.note!=='角色素質'){
        row.reason = effect.note;
        continue;
      }
      const key = rule.key;
      if(measured[key]){
        row.reason = '已採用面板 '+measured[key]+' 總值，不重複加算';
      }else if(key==='ignoreMdef' && manualIgnore){
        row.reason = '手動無視魔防已達 100%，不重複加算';
      }else if(!critical && ['crit','crate','critFinal'].includes(key)){
        row.reason = '未啟用爆擊';
      }else{
        row.status = 'applied';
        if(effect.jroRank)row.reason = '計入全階級物理傷害';
        if(effect.note==='角色素質')row.reason = '計入角色素質';
      }
    }
    for(const entry of groups){
      if(!entry.rows.length)record(entry,'尚無已核對的獨立效果','pending');
      if(!enabled)for(const row of entry.rows){
        if(row.status==='pending')continue;
        row.status='blocked';
        row.reason='繁星技能平衡與裝備效果已關閉';
      }
    }
    return groups;
  }

  // An unequipped item may have known rows and unverified notes at the same time.
  function preview(reference,id,sets){
    const card = reference.cards[id], item = reference.gear[id];
    const groups = [];
    const entry = group(groups,id,card?'卡片':'裝備',card?.[0] || item?.[0] || '效果資料');
    const rows = card?.[2] || item?.[3] || [];
    const notes = card?.[3] || item?.[4] || [];
    for(const [name,value,unit,requirements] of rows){
      const ruleName = requirements?.skills && unit==='%' ? '特定技能增傷' : undefined;
      const reason = card?'尚未插入相容卡槽':'尚未裝備';
      const pairName = reference.cards[requirements?.pairCard]?.[0];
      const needs = condition(requirements);
      declared(entry,{name,value,unit,ruleName},requirements,[reason,pairName ? needs.replace('#'+requirements.pairCard,pairName) : needs].filter(Boolean).join('，'));
    }
    for(const note of notes)record(entry,note,'pending','目前僅有說明');
    if(!entry.rows.length)record(entry,'尚無已核對的獨立效果','pending','可能另有套裝或特殊條件');
    for(const rule of sets?.byItem.get(String(id)) || []){
      const set = group(groups,'','套裝',rule.title);
      set.members = [];
      missingSet(set,rule,'尚未組成套裝');
    }
    return groups;
  }

  function missingSet(entry,rule,reason){
    if(!entry)return;
    for(const [name,value,unit,requirements] of rule.effects){
      const ruleName = requirements?.skills && unit==='%' ? '特定技能增傷' : undefined;
      declared(entry,{name,value,unit,ruleName},requirements,[reason,condition(requirements)].filter(Boolean).join('，'));
    }
    for(const note of rule.notes)record(entry,note,'pending','目前僅有說明');
  }

  function setsOnly(groups){
    return groups.map(group=>group.members ? group : {...group,rows:group.rows.filter(row=>row.set)})
      .filter(group=>group.rows.length);
  }

  function counts(groups){
    const totals = {applied:0,blocked:0,pending:0};
    for(const group of groups)for(const row of group.rows)totals[row.status]++;
    return totals;
  }
  const badge = (status,suffix='')=>'<span class="effect-badge" data-effect-status="'+status+'">'+labels[status]+suffix+'</span>';
  function badges(groups,numbers=true){
    const totals = counts(groups);
    return states.filter(key=>totals[key]).map(key=>badge(key,numbers?' '+totals[key]:'')).join('');
  }
  function details(groups,filter=''){
    return groups.map(({id,slot,title,rows})=>{
      const list=rows.filter(row=>!filter || row.status===filter);
      if(!list.length)return '';
      return '<div class="effect-group" data-effect-id="'+esc(id)+'"><strong>'+esc([slot,title].filter(Boolean).join(' · '))+
        '</strong><ul>'+list.map(({label,status,reason})=>'<li>'+badge(status)+'<span>'+esc(label)+
          (reason?'<small>'+esc(reason)+'</small>':'')+'</span></li>').join('')+'</ul></div>';
    }).join('');
  }

  function readSnapshot(storage){
    try{
      if(!storage.getItem('starro_damage_loadout'))return null;
      const data = JSON.parse(storage.getItem(storageKey));
      if(!data || typeof data.context!=='string' || !Array.isArray(data.groups))return null;
      if(data.groups.every(item=>typeof item.id==='string' && typeof item.slot==='string' &&
        (item.members===undefined || Array.isArray(item.members) && item.members.every(id=>typeof id==='string')) &&
        typeof item.title==='string' && Array.isArray(item.rows) && item.rows.length &&
        item.rows.every(row=>states.includes(row.status) && typeof row.label==='string' && typeof row.reason==='string')))return data;
    }catch{}
    return null;
  }

  return {storageKey,condition,group,record,declared,finish,preview,missingSet,setsOnly,counts,badges,details,readSnapshot};
})();
if(typeof module!=='undefined' && module.exports)module.exports=StarroEffectStatus;
