/* Job IDs from data/twro-atlas-skills.json. Alitea's unmounted ID:
 * https://github.com/llchrisll/ROenglishRE/blob/0684eddba47f87f6c77a14c25416e86a35d30461/Additions/data/luafiles514/lua%20files/datainfo/jobidentity.lub
 * Public stills: https://github.com/adsonpleal/ragassets#live-demo--free-public-instance
 * Ragnarok Online © Gravity Co., Ltd. Only job, appearance and fixed pose are sent.
 */
const StarroJobPortraits=(()=>{
  'use strict';
  const jobs={
    '盧恩龍爵':4252,'機甲神匠':4253,'十字影武':4254,'禁咒魔導士':4255,
    '樞機主教':4256,'風鷹狩獵者':4257,'帝國聖衛軍':4258,'生命締造者':4259,
    '深淵追跡者':4260,'元素支配者':4261,'聖裁者':4262,'天籟頌者':4263,'樂之舞靈':4264,
    '天帝':4302,'契靈士':4303,'月影忍者':4304,'疾風忍者':4305,'夜行使':4306,
    '終極初學者':4307,'魂靈師':4308,'阿莉緹亞':4355
  };
  const fixedMale=new Set([19,4020,4068,4211,4263,4304]);
  const fixedFemale=new Set([20,4021,4069,4212,4264,4305]);
  const combined='月影忍者/疾風忍者';

  function resolve(name,preference='male',id){
    const ninja=name===combined;
    if(ninja)name=preference==='female'?'疾風忍者':'月影忍者';
    const job=id??jobs[name];
    if(!Number.isSafeInteger(job) || job<0)return null;
    const gender=fixedFemale.has(job)?'female':fixedMale.has(job)?'male':preference;
    // The public renderer lists ALITEA but has no standing poses for this job.
    const illustration=job===4355;
    const src=illustration?'assets/alitea.webp':
      'https://assets.latam-tools.com.br/image?job='+job+'&gender='+gender+'&head=1&action=0&frame=0';
    return {job,gender,name,src,illustration,canSwitch:ninja||!(fixedMale.has(job)||fixedFemale.has(job))};
  }

  function show(container,portrait,lazy=false){
    container.replaceChildren();
    container.removeAttribute('data-ready');
    container.removeAttribute('data-job-id');
    container.removeAttribute('data-gender');
    container.removeAttribute('data-abbr');
    container.removeAttribute('title');
    if(!portrait)return;
    const {job,name,src,gender}=portrait;
    const img=new Image();
    img.alt='';
    img.referrerPolicy='no-referrer';
    img.loading=lazy?'lazy':'eager';
    img.decoding='async';
    container.dataset.jobId=String(job);
    container.dataset.gender=gender;
    container.dataset.abbr=name.slice(0,2);
    container.title=name+' · '+(gender==='female'?'女':'男')+' · #'+job+(portrait.illustration?' · 造型示意':'');
    // A previous selection can finish loading after the next selection.
    img.onload=()=>{
      if(img.parentElement!==container)return;
      if(img.naturalWidth<2 || img.naturalHeight<2){img.onerror();return;}
      container.dataset.ready='true';
    };
    img.onerror=()=>{
      if(img.parentElement!==container)return;
      img.remove();
      container.title=name+' · 立姿暫時無法載入，顯示站內職業標記';
      container.dataset.ready='false';
    };
    container.append(img);
    img.src=src;
  }

  function wardrobe(){
    const container=document.getElementById('damagePortrait');
    const controls=document.getElementById('damageAppearance');
    const title=document.getElementById('damageJob');
    const note=document.getElementById('damageIllustration');
    let preference='male',selected='';
    function render(name){
      selected=name;
      const portrait=resolve(name,preference);
      title.textContent=portrait?.name||name||'尚未選擇職業';
      note.hidden=!portrait?.illustration;
      container.hidden=!portrait;
      container.setAttribute('aria-label',title.textContent);
      controls.hidden=!portrait?.canSwitch;
      for(const button of controls.children){
        button.setAttribute('aria-pressed',String(button.value===portrait?.gender));
      }
      show(container,portrait);
    }
    for(const button of controls.children)button.addEventListener('click',()=>{
      if(preference===button.value)return;
      preference=button.value;
      render(selected);
    });
    return render;
  }

  return {resolve,show,wardrobe,jobs};
})();

if(typeof module!=='undefined')module.exports=StarroJobPortraits;
