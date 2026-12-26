/* The paper doll selects existing controls. A tab change never edits a loadout. */
const StarroEquipmentPicker=(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const charmNames=['頭飾','鎧甲','武器','披肩','鞋子','飾品','特殊 1','特殊 2','特殊 3','特殊 4'];
  const icons={
    hat:'M3 16h18v3H3z M5 16l1-6q6-9 12 0l1 6 M12 5v4',
    eyes:'M2 10h8v4q-4 6-8 0z M14 10h8v4q-4 6-8 0z M10 12h4 M2 10l2-4 M22 10l-2-4',
    mask:'M4 7l8 3 8-3v7l-8 6-8-6z M9 13h6 M4 9L2 7v5l2 1 M20 9l2-2v5l-2 1',
    armor:'M8 3q4 7 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z M12 9v7',
    sword:'M7 15L17 4l4-1-1 5-11 10 M4 12l8 8 M3 21l4-5',
    shield:'M12 2l8 4v6q0 5-8 10-8-5-8-10V6z M12 6v12 M8 10h8',
    cape:'M7 4q5-3 10 0l4 16-6-1-3 2-3-2-6 1z M7 4l5 4 5-4 M10 10l-1 6 M14 10l1 6',
    shoe:'M5 4h9l-1 10 7 3v4H4z M5 8h9 M9 11h4',
    ring:'M7 6l3-3h4l3 3-5 5z M9 9a6.5 6.5 0 1 0 6 0',
    charm:'M12 2l7 8-7 8-7-8z M12 6l3 4-3 4-3-4z M12 18v4',
    glove:'M6 12V5q2-3 3 0v5-7q2-2 3 0v7-6q2-2 3 0v7-4q2-2 3 0v9l-3 5H9l-6-8q0-3 3-1z',
    cart:'M2 4h3l3 12h11l3-9H6 M9 20h1 M17 20h1',
    letter:'M5 9V5h14v4 M12 5v15 M9 20h6',
    star:'M12 2l3 7h7l-6 5 2 7-6-4-6 4 2-7-6-5h7z',
    paw:'M5 16q7-12 14 0 2 7-7 4-9 3-7-4 M3 9v2 M9 4v3 M15 4v3 M21 9v2'
  };

  function bind({frontName,shadowName}){
    const single=$('damageSlotEditor'),bulk=$('damageBulkEdit');
    const panels=[$('damageFrontTitle'),$('damageBackTitle')];
    const front=[...$('damageFrontSlots').children],back=[...$('damageBackSlots').children];
    const specs=[...$('damageFrontSpecs').children];
    const groups=[[],[]];
    let side=0,current=null,all=false;

    function add(tab,container,card,name,icon,read,index){
      const button=document.createElement('button');
      button.type='button';
      button.className='wardrobe-slot';
      button.setAttribute('aria-controls',single.id);
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');
      svg.setAttribute('aria-hidden','true');
      const path=document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('d',icons[icon]);
      svg.append(path);
      const label=document.createElement('span'),title=document.createElement('strong'),value=document.createElement('small');
      title.textContent=name;
      label.append(title,value);
      button.append(svg,label);
      const item={button,name,card,index,read,value,container,tab};
      button.addEventListener('click',()=>edit(item));
      groups[tab].push(item);
      $(container).append(button);
    }
    const positions=[
      [0,2,4,6,9,1,3,5,7,8],
      [0,1,5,3,8,2,4,6,7,9]
    ];
    const glyphs=['hat','eyes','mask','armor','sword','shield','cape','shoe','ring','ring'];
    const specialGlyphs=['hat','eyes','mask','cape','armor','glove','shield','shoe','ring','ring'];
    const special=['服飾頭上','服飾頭中','服飾頭下','服飾披肩','影子鎧甲','影子手套','影子盾牌','影子鞋子','影子耳環','影子墜子'];
    for(const [tab,order] of positions.entries()){
      for(const [i,k] of order.entries()){
        const card=(tab?back:front)[k];
        const read=()=>tab ? (k<4 ? '' : shadowName(k)) : frontName(k);
        add(tab,i<5?'damageWardrobeLeft':'damageWardrobeRight',card,tab?special[k]:card.dataset.slot,
          tab?specialGlyphs[k]:glyphs[k],read,k);
      }
    }
    const charmIcons=['hat','armor','sword','cape','shoe','ring','cart','letter','star','paw'];
    charmNames.forEach((name,i)=>{
      const input=$(i===3?'frontTalisman':'damageCharm'+i);
      add(i<6?0:1,'damageCharmSlots',input.closest('.damage-slot-card'),name,charmIcons[i],()=>input.value.trim());
    });

    function update(){
      for(const slot of groups[side]){
        const {button,name,card,value,read,tab,index}=slot;
        let item=read();
        if(!item && card.querySelector('[data-affix-choice]')){
          const n=[...card.querySelectorAll('[data-affix-choice]')].filter(el=>el.value &&
            (!el.parentElement.hidden || $(el.id+'Value')?.value)).length;
          if(tab && index<4)item=$('damageCostume'+index+'UrStone').value;
          if(!item && n)item='已設 '+n+' 詞';
        }
        const charm=index===undefined;
        const label=(charm?name+'護身符':name)+' · '+(item||'未裝備');
        button.title=label;
        button.setAttribute('aria-label',label);
        button.classList.toggle('is-equipped',Boolean(item));
        button.setAttribute('aria-pressed',String(slot===current));
        value.textContent=charm ? (item?'已裝備':'') : item||'未裝備';
      }
    }

    function draw(){
      $('damageWardrobe').dataset.side=String(side);
      panels.forEach((button,i)=>button.setAttribute('aria-pressed',String(side===i)));
      for(const group of groups)for(const slot of group){
        slot.button.hidden=slot.tab!==side;
        slot.card.hidden=!all && slot!==current;
      }
      bulk.setAttribute('aria-pressed',String(all));
      bulk.textContent=all?'返回單格':'全部編輯';
      single.hidden=!all && !current;
      $('damageFindSlot').hidden=current?.index===undefined || (side===1 && current.index<4);
      $('damageReadSlot').hidden=!current?.card.querySelector('.affix-shortcut');
      $('damageSlotHint').hidden=!single.hidden;
      $('damageEditingTitle').textContent=all?'全部裝備':current ? current.name+(current.index===undefined?'護身符':''):'';
      const specPanel=$('damageFrontSpecs').parentElement;
      specs.forEach((el,i)=>el.classList.toggle('wardrobe-hide',!all && (current?.tab!==0 || current.index!==i)));
      specPanel.hidden=!all && (current?.tab!==0 || !specs[current.index] || specs[current.index].hidden);
      if(!all)specPanel.open=!specPanel.hidden;
      for(const id of ['frontAffixCapture','damageHeadgearPresets'])$(id).hidden=!all && side===1;
      for(const id of ['backAffixCapture','damageShadowPresets','damageCostumeHint'])$(id).hidden=!all && side===0;
      update();
    }

    function edit(slot){
      const close=current===slot;
      current=close?null:slot;
      side=slot.tab;
      all=false;
      draw();
      if(!current)return;
      const capture=$(side?'backAffixCapture':'frontAffixCapture');
      const affix=capture.querySelector('select');
      affix.value=slot.card.querySelector('.affix-shortcut')?.dataset.target || '';
      affix.dispatchEvent(new Event('change'));
      const details=slot.card.querySelector('details');
      if(slot.card.classList.contains('damage-costume'))details.open=true;
      if(single.getBoundingClientRect().top>window.innerHeight-180)single.scrollIntoView({block:'start'});
    }

    panels.forEach((button,i)=>button.addEventListener('click',()=>{
      if(i===side && !all)return;
      side=i;
      all=false;
      current=null;
      draw();
    }));
    $('damageReadSlot').addEventListener('click',()=>current.card.querySelector('.affix-shortcut').click());
    $('damageFindSlot').addEventListener('click',()=>{
      const search=$('damageEquipmentSearchSlot');
      const target=side ? special[current.index] : current.card.dataset.slot;
      if(search.value!==target || search.parentElement.hidden)$('damageEquipmentSearchQuery').value='';
      search.value=target;
      search.dispatchEvent(new Event('change'));
      $('damageEquipmentSearch').open=true;
      const query=$('damageEquipmentSearchQuery');
      query.focus();
      query.select();
      query.scrollIntoView({block:'center'});
    });
    bulk.addEventListener('click',()=>{
      all=!all;
      current=null;
      $('damagePetPanel').open=all;
      draw();
    });
    $('damageFinishEditing').addEventListener('click',()=>{
      const trigger=current?.button||bulk;
      current=null;
      all=false;
      draw();
      trigger.focus();
    });
    draw();
    return {update,show(card){
      if(all || current?.card===card)return;
      const item=groups.flat().find(slot=>slot.card===card);
      if(item)edit(item);
    }};
  }
  return {bind,charmNames};
})();
