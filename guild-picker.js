(()=>{
  const root=document.querySelector('#guild'),{items,key,read}=GuildCollection;
  let selected=read(),category='gem';
  const groups=[['gem','寶石'],['card','卡片'],['gear','裝備']];
  const subset=id=>items.filter(item=>item.id.startsWith(id+'-'));
  const tabs=root.querySelector('nav'),list=root.querySelector('.guild-list');
  const count=rows=>rows.filter(row=>selected.has(row.id)).length+' / '+rows.length;
  function refresh(){
    root.querySelector('.guild-count').textContent=count(items);
    for(const [id,title] of groups){
      const button=tabs.querySelector('[data-group="'+id+'"]');
      button.textContent=title+'  '+count(subset(id));
      button.setAttribute('aria-pressed',String(category===id));
    }
    for(const box of list.querySelectorAll('input'))box.checked=selected.has(box.value);
  }
  function show(id){
    category=id;
    list.replaceChildren();
    for(const item of subset(id)){
      const card=document.createElement('article');
      const label=document.createElement('label'),box=document.createElement('input');
      box.type='checkbox';
      box.value=item.id;
      label.append(box,item.name);
      const desc=document.createElement('p');
      desc.textContent=item.description;
      const materials=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent='所需材料（'+item.materials.length+'）';
      materials.append(summary);
      for(const line of item.materials){
        const row=document.createElement('div');
        row.textContent=line;
        materials.append(row);
      }
      card.append(label,desc,materials);
      list.append(card);
    }
    refresh();
  }
  for(const [id] of groups){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.group=id;
    button.onclick=()=>show(id);
    tabs.append(button);
  }
  function update(ids,on){
    const next=new Set(selected);
    for(const id of ids)on?next.add(id):next.delete(id);
    save(next);
  }
  const undo=root.querySelector('#guildUndo');
  let previous=null;
  function save(next,message='已儲存在本機'){
    try{
      localStorage.setItem(key,JSON.stringify([...next]));
      selected=next;
      root.querySelector('[role=status]').textContent=message;
    }catch{root.querySelector('[role=status]').textContent='無法儲存，請檢查瀏覽器儲存設定';}
    refresh();
    return selected===next;
  }
  root.querySelector('#guildDuck').onclick=()=>{
    const before=selected;
    if(save(GuildCollection.duckPreset(),'已套用 Duck 收藏，可繼續勾選')){
      previous ??= before;
      undo.hidden=false;
    }
  };
  undo.onclick=()=>{
    if(previous && save(previous,'已還原套用前的勾選')){
      previous=null;
      undo.hidden=true;
    }
  };
  list.onchange=e=>update([e.target.value],e.target.checked);
  for(const button of root.querySelectorAll('[data-select]')){
    button.onclick=()=>update((button.dataset.select==='all'?items:subset(category)).map(x=>x.id),button.dataset.select!=='clear');
  }
  window.addEventListener('storage',e=>{
    if(e.key===key||e.key===null){selected=read();previous=null;undo.hidden=true;refresh();}
  });
  show(category);
  const toggle=root.querySelector('#guildToggle'),body=root.querySelector('#guildBody');
  function expand(open){
    body.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
  }
  toggle.onclick=()=>expand(body.hidden);
  if(location.hash==='#guild')expand(true);
})();
