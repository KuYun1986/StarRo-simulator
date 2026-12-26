// Offline build. Read the pinned snapshots, never arbitrary live text or a user's equipment name.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {items}=require('../data/twro-equipment-index.json');
const descriptions=require('../data/twro-equipment-descriptions.json');
const {skills}=require('../data/twro-atlas-skills.json');
const {destination}=require('../damage-loadout-effects.js');
const life=require('../life-cycle-equipment.js');
const root=path.resolve(__dirname,'..');
const context=vm.createContext({window:{}});
for(const file of ['front-gear-reference','damage-weapon-reference','damage-shoe-enchants','catalog-reference-data','equipment-search']){
  vm.runInContext(fs.readFileSync(path.join(root,file+'.js'),'utf8'),context);
}
const [ref,weapons,shoes,local]=vm.runInContext(
  '[STARRO_FRONT_REFERENCE,STARRO_DAMAGE_WEAPONS,STARRO_DAMAGE_SHOE_ENCHANTS,window.StarroReferenceIndex.items]',context);
const {isDamageSelectable}=vm.runInContext('STARRO_EQUIPMENT_SEARCH',context);
const existing={...ref.gear,...weapons.dimensional,...shoes.boots,...life.gear};
const names=new Set(Object.values(skills).map(([,name])=>name));
const clean=s=>s.normalize('NFKC').replace(/\s+/g,'').replace(/\[\d+\]$/,'');
const gear={}, cards={}, sets=[], upgrades={};
const common=[4137,4263,4441,4381,4097,4146,4387,300520,300529,4123];
const cardSlots={武器:'武器',盾牌:'盾牌',鎧甲:'鎧甲',披肩:'披肩',頭飾:'頭飾',頭具:'頭飾',
  鞋子:'鞋子',靴子:'鞋子',飾品:'飾品','飾品(左)':'飾品左','飾品(右)':'飾品右'};
const simple=/^(?:ATK|MATK|P\.ATK|S\.MATK|H\.PLUS|C\.RATE|MHP|MSP|DEF|MDEF|ASPD|FLEE|CRI|HIT|RES|MRES|STR|AGI|VIT|INT|DEX|LUK|POW|STA|WIS|SPL|CON|CRT|攻擊後延遲|技能後延遲|固定詠唱|變動詠唱|治癒量|近距離物理傷害|遠距離物理傷害|近\/遠距離物理傷害|全屬性魔法傷害|暴擊傷害|爆擊傷害)$/;
function terms(label,value,unit,rule,allowSkills){
  label=label.replace(/再$/,'').replace(/MAXHP/gi,'MHP').replace(/MAXSP/gi,'MSP')
    .replace(/(固定詠唱|變動詠唱)時間/,'$1').replace('近距離/遠距離','近/遠距離').replace('近、遠距離','近/遠距離')
    .replace(/近\/遠距離物理攻擊傷害/,'近/遠距離物理傷害').replace(/ATK\/MATK/gi,'ATK、MATK');
  if(simple.test(label.toUpperCase()))return [[label.toUpperCase(),value,unit,rule]];
  const category=label.match(/^對全(種族|體型|階級|屬性)(?:對象|魔物|敵人|怪物)?的?(物理|魔法|物理和魔法|物理\/魔法)(?:攻擊|傷害)$/);
  if(category && unit==='%')return category[2].split(/[和/]/).map(type=>[
    category[1]==='屬性'?'屬性魔物'+type:'全'+category[1]+type+'傷害',value,unit,rule]);
  const element=label.match(/^([無水火風地聖毒闇暗念]|不死)((?:[、/]([無水火風地聖毒闇暗念]|不死))*)屬性魔法(?:傷害|攻擊|攻擊力)$/);
  if(element && unit==='%')return [[label,value,unit,{...rule,elements:(element[1]+element[2]).replace('暗','闇').split(/[、/]/)}]];
  const skill=label.match(/^(.*?)(?:的)?(傷害|冷卻時間)$/);
  if(allowSkills && skill){
    const skills=skill[1].replace(/技能「(.+?)」/g,'$1').split(/[、/]/);
    if(skills.every(s=>names.has(s))){
      if(unit==='%' && skill[2]==='傷害')return [[label,value,unit,{...rule,skills}]];
      if(unit==='秒' && skill[2]==='冷卻時間')return [['全技能冷卻',value,unit,{...rule,skills}]];
    }
  }
  const keys=label.split('、');
  return keys.length>1 && keys.every(key=>simple.test(key.toUpperCase())) ?
    keys.map(key=>[key.toUpperCase(),value,unit,rule]):[];
}

// No substring matching. A partial condition, an alternative, a proc, or an unidentified
// clause invalidates the entire sentence. Never continue parsing a set as a solo effect.
function sentence(text,defaults={},allowSkills=false){
  const rows=[];
  let rule=defaults;
  const parts=text.replace(/攻擊速度增加\(攻擊後延遲(-\d+%)\)/g,'攻擊後延遲$1')
    .replace(/([%秒\d])、(?=[^、,+-]+[+-]\d)/g,'$1,').split(',');
  for(const part of parts){
    if(!part)continue;
    const threshold=part.match(/^(?:當)?精[煉鍊](?:值|度)?(每)?\+(\d{1,2})(?:以上)?時?$/);
    if(threshold){
      rule={...defaults,[threshold[1]?'step':'min']:Number(threshold[2])};
      continue;
    }
    const m=part.match(/^([^+-]+)([+-]\d+(?:\.\d+)?)(%|秒)?$/);
    if(!m)return [];
    const found=terms(m[1],Number(m[2]),m[3]||'',rule,allowSkills);
    if(!found.length)return [];
    for(const [name,value,unit,conditions] of found){
      if(!destination({name,value,unit,elements:conditions.elements,ruleName:conditions.skills&&unit==='%'?'特定技能增傷':undefined}))return [];
      rows.push(Object.keys(conditions).length ? [name,value,unit,conditions]:[name,value,unit]);
    }
  }
  return rows;
}
function read(text,structured){
  const rows=[];
  let incomplete=false;
  const sections=text.normalize('NFKC').split(/\[([DCBA])(?:階級)?\]/);
  for(let i=0;i<sections.length;i+=2){
    const defaults=i?{grade:sections[i-1]}:{};
    const section=sections[i].split(/\[各|系列\s*:/)[0];
    let conditional=false;
    for(const line of section.split('\n')){
      const t=line.replace(/\s+/g,'');
      if(!t)continue;
      if(/搭配|同時裝備|當裝備|特定|施放後|發動時|穿著|配合|裝備後|裝備等級|附魔時|精煉(?:值|度)?[合總]|每滿|套裝|一起裝備|組合|機率|觸發|期間|配戴|配帶|同時穿戴|若|使用時|裝備時|限定|職業|^當(?!精煉)|^[【\[]/.test(t)){incomplete=true;break;}
      const threshold=/^(?:當)?精[煉鍊](?:值|度)?(?:每)?\+\d{1,2}(?:以上)?時?,/.test(t);
      // A following stat on a new line may still be part of a preceding condition.
      // Wait for another explicit threshold (or grade) instead of guessing its scope.
      if(threshold)conditional=true;
      else if(conditional){incomplete=true;continue;}
      if(!/[+-]\d/.test(t)){
        if(/[,:;]$/.test(t)||/時$|[條件]下|效果:|每[0-9]|精[鍊煉]|暫時/.test(t)){incomplete=true;break;}
        continue;
      }
      const clauses=t.split(/[。;]/).filter(Boolean);
      for(const clause of clauses){
        const found=sentence(clause,defaults,structured);
        if(!found.length){
          incomplete=true;
          if(/時|以上|以下|每|達到|精[鍊煉]/.test(clause))conditional=true;
        }
        rows.push(...found);
      }
    }
  }
  return {rows,incomplete};
}
const notes=['尚有條件或特殊效果，請核對道具說明'];
// Only translate a wearable class list when every token resolves to a known job path.
const {jobs,trees}=require('../data/twro-atlas-skills.json');
const careers=new Map();
for(const [code,job] of Object.entries(jobs)){
  if(job.stage!=='四轉')continue;
  const current=/月影忍者|疾風忍者/.test(job.name)?'月影忍者/疾風忍者':job.name;
  for(const key of [...trees[code][0],code]){
    const name=jobs[key]?.name;
    if(!name || name==='初學者' && job.name!=='終極初學者')continue;
    if(!careers.has(name))careers.set(name,new Set());
    careers.get(name).add(current);
  }
}
const aliases={喵族:'召喚師',流浪忍者:'月影忍者',暗殺者:'刺客',鍊金術師:'鍊金術士',煉金術師:'鍊金術士'};
function allowedJobs(detail){
  const text=detail.match(/(?:^|\n)\s*(?:裝備|適用職業)\s*:\s*([^\n]+)/)?.[1].trim();
  if(!text || /^(?:所有職業|全職業)$/.test(text))return;
  const list=text.split(/[、,/&]/).map(key=>key.trim().replace(/系(列)?$/,''));
  if(list.some(name=>!careers.has(aliases[name]||name)))return {note:'職業限制待核對（'+text+'）'};
  return {jobs:[...new Set(list.flatMap(name=>[...careers.get(aliases[name]||name)]))]};
}

for(const [id,[name,slots,sockets,costume]] of Object.entries(items)){
  if(!isDamageSelectable(id,name) || costume || !descriptions[id] || slots[0].startsWith('影子') || /箱子|禮盒|秘笈|寶盒|說明書/.test(name))continue;
  if(local[id] && ![local[id].name,local[id].alias].some(n=>n && clean(n)===clean(name)))continue;
  const text=local[id]?.effect||descriptions[id];
  if(slots[0]==='卡片'){
    if(ref.cards[id])continue;
    const slot=cardSlots[descriptions[id].normalize('NFKC').match(/(?:裝備|裝置|位置)\s*:\s*([^\s]+)/)?.[1]];
    if(!slot)continue;
    const {rows,incomplete}=read(text,false);
    cards[id]=[name,slot,rows,incomplete?notes:[]];
    continue;
  }
  const dimensional=weapons.dimensional[id];
  if(existing[id] && !dimensional)continue;
  const structured=Boolean(dimensional || /^時間次元符文冠冕/.test(name) || /^星雲/.test(name) || id==='470463');
  const {rows,incomplete}=read(text,structured);
  if(!rows.length)continue;
  const meta={source:local[id]?'繁星道具說明':'台服道具說明'};
  const detail=(local[id]?.stats||descriptions[id]).normalize('NFKC');
  for(const key of ['武器等級','防具等級','要求等級']){
    const value=detail.match(new RegExp(key+'\\s*:\\s*(\\d+)'))?.[1];
    if(value)meta[key]=Number(value);
  }
  if(slots.length===1)meta.slot=slots[0];
  const allowed=allowedJobs(detail);
  if(allowed?.jobs)meta.jobs=allowed.jobs;
  if(meta.slot==='武器'){
    const atk=detail.match(/(?:^|\s)攻擊\s*:\s*(\d+)/)?.[1];
    if(atk)meta.ATK=Number(atk);
    const base=rows.find(([key,n,unit,rule])=>key==='MATK' && !unit && !rule);
    if(base)meta.baseMatkForRoll=base[1];
  }
  if(dimensional || /^時間次元符文冠冕/.test(name)){
    const jobs=Object.keys(weapons.byJob).filter(job=>weapons.byJob[job].次元?.includes(id));
    const label=clean(name).match(/^時間次元符文冠冕\((.+)\)$/)?.[1];
    if(label)jobs.push(...(label.includes('疾風忍者') ? ['月影忍者/疾風忍者'] : label.split('&')));
    if(jobs.length)meta.jobs=jobs;
  }
  if(dimensional){
    // Both formulas already read the base MATK of these weapons from the metadata.
    const bonuses=rows.filter(([key,n,unit,rule])=>!(key==='MATK' && !unit && !rule && n===dimensional[2].MATK));
    upgrades[id]=[bonuses,notes,meta];
  }
  else{
    const pending=incomplete?[...notes]:[];
    if(allowed?.note && !meta.jobs)pending.push(allowed.note);
    gear[id]=[name,sockets,meta,rows,pending,[]];
  }
}

// Resolve exact set names only inside a known family. Keep different releases separate.
for(const id of ref.families['神話']){
  const text=(local[id]?.effect||descriptions[id]||'').normalize('NFKC').replace(/\s+/g,'');
  const match=text.match(/搭配神話英雄戰靴時,([^。]+)。/);
  if(!match || id==='510022')continue;
  const rows=sentence(match[1]);
  if(rows.length)sets.push([[id,'22238'],rows]);
}
const hats=Object.entries(items).filter(([,item])=>item[0].startsWith('時間次元符文冠冕('));
for(const id of Object.keys(weapons.dimensional)){
  const text=descriptions[id].normalize('NFKC').replace(/\s+/g,'');
  const pair=text.match(/搭配「(時間次元符文冠冕[^」]+)」時,(.*?)當裝備的「([^」]+)」、「([^」]+)」的階級為A以上時,以精煉度的?總和(?:的(\d+)倍)?(?:追加|增加)([^,;。]+?)的?傷害%數([^。]*)/);
  if(!pair || pair[1]!==pair[4] || clean(items[id][0])!==pair[3])continue;
  const hat=hats.find(([,item])=>clean(item[0])===pair[1])?.[0];
  if(!hat || !(existing[hat] || gear[hat]))continue;
  const rows=[],pending=[];
  for(const clause of pair[2].split(',').filter(Boolean)){
    const found=clause==='強酸禁地(水/風/地/火)傷害+45%' ?
      [['強酸禁地傷害',45,'%',{skills:['水','風','地','火'].map(key=>'強酸禁地('+key+')')}]] :
      clause==='龍之氣息、龍之氣息-水傷害+85%' ? [['龍之氣息、龍之氣息-水傷害',85,'%',{skills:['龍之氣息','龍之氣息-水']}]] :
      sentence(clause.replace(/[「」]/g,''),{},true);
    if(found.length)rows.push(...found);
    else pending.push(clause);
  }
  const gradeSlots=['武器','頭上'];
  const rule={gradeSlots,grade:'A'};
  const skills=pair[6].split('、');
  rows.push([pair[6]+'傷害',Number(pair[5]||1),'%',{...rule,refineSlots:gradeSlots,step:1,skills}]);
  const after=pair[7].match(/^,([^,;]+冷卻時間-[\d.]+秒)/);
  if(after)rows.push(...sentence(after[1],rule,true));
  if(pair[7])pending.push('套裝的追加施放或特殊效果');
  sets.push([[id,hat],rows,{notes:pending}]);
}
for(const id of ref.families['凱薩']){
  const name=clean(existing[id][0]);
  const line=descriptions[470463].normalize('NFKC').split('\n').find(s=>s.startsWith('當裝備「'+name+'」時,'));
  if(!line)continue;
  const boss=line.match(/對首領階級對象的(物理|魔法|物理\/魔法)傷害\+(\d+)%/);
  if(!boss)continue;
  const rows=boss[1].split('/').map(type=>['對首領類魔物的'+type+'攻擊增加',Number(boss[2]),'%']);
  const notes=[];
  for(const part of line.slice(line.indexOf(boss[0])+boss[0].length).replace(/。$/,'').split(/,|(?<=秒)、/).filter(Boolean)){
    const match=part.match(/^(.+?)(傷害|冷卻時間)([+-][\d.]+)(%|秒)$/);
    if(!match){notes.push(part);continue;}
    rows.push([match[4]==='秒'?'全技能冷卻':match[1]+'傷害',Number(match[3]),match[4],{skills:match[1].split('、')}]);
  }
  sets.push([[id,'470463'],rows,{notes}]);
}

function build(){return {gear,cards,sets,upgrades,common};}
module.exports={build,read,sentence};
if(require.main===module){
  const data=build();
  fs.writeFileSync(path.join(root,'gear-supplement.js'),'// Generated by tools/build-gear-supplement.cjs\nconst STARRO_GEAR_SUPPLEMENT = '+JSON.stringify(data)+';\n');
  console.log(Object.fromEntries(Object.entries(data).map(([key,value])=>[key,Object.keys(value).length])));
}
