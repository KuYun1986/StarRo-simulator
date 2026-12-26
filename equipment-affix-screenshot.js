/* Match one line to one existing affix menu. Screenshots and drafts stay in memory. */
(() => {
  'use strict';

  const compact = text => text.normalize('NFKC').toUpperCase().replace(/\s+/gu,'')
    .replace(/^[|｜:]+|[。.,|｜:]+$/g,'').replace(/[－−–]/g,'-')
    .replace(/[(（]?乘算[)）]?$/,'');
  const nameOf = text => compact(text).replace(/^UR服飾魔法書\((.*)\)$/,'$1')
    .replace(/[.、]/g,'').replace(/暴擊/g,'爆擊').replace(/怪物/g,'魔物')
    .replace(/^(對)?所有/,'$1全').replace(/^對全(種族|屬性|體型|階級)/,'對$1')
    .replace(/魔物的?/g,'').replace(/的/g,'').replace(/攻擊力/g,'攻擊')
    .replace(/最終傷害/g,'終傷').replace(/(增加|減少)$/,'')
    .replace(/^(近|遠)距離(物理)?(傷害|攻擊)$/,'$1距離物理攻擊')
    .replace(/全屬性魔法傷害/,'全屬性魔法攻擊').replace(/變動詠唱/,'變動施法');

  function match(field,line){
    const text = compact(line);
    if(!text)return {message:'空白，保留原詞'};
    if(/^-*尚未解鎖-*$/.test(text))return {key:'',amount:'',message:'尚未解鎖，清空這一詞'};
    const parts = text.match(/^(.+?)([+-]?)(\d+(?:\.\d+)?)(%|秒|毫秒|MS)?$/);
    const term = nameOf(parts ? parts[1] : text);
    const number = parts ? Number(parts[3]) : null;
    const unit = parts?.[4]?.replace('MS','毫秒') || '';
    let warning = '無法對應此詞，保留原詞';
    for(const [key,item] of field.options){
      const names = [item.name];
      if(item.effect && item.effect!=='減少')names.push(item.effect);
      if(!term || !names.some(name=>nameOf(name)===term))continue;
      const numeric = Number.isFinite(item.min) && Number.isFinite(item.max);
      const expected = item.unit.startsWith('%') ? '%' : item.unit;
      if(numeric!==Boolean(parts) || unit!==expected || (parts?.[2]==='-' && item.effect!=='減少' && !item.effect?.includes('減少'))){
        warning = '請核對數值、正負號或單位，保留原詞';
        continue;
      }
      if(numeric && (number<item.min || number>item.max || Math.abs(number/(item.step||1)-Math.round(number/(item.step||1)))>1e-6)){
        warning = '需為 '+item.min+'～'+item.max+expected+'，保留原詞';
        continue;
      }
      const amount = numeric ? String(number) : '';
      const message = item.name+(numeric ? ' '+amount+expected : '');
      return {key,amount,message};
    }
    return {message:warning};
  }

  function parse(fields,text){
    const lines = text.replace(/\r/g,'').replace(/\s+$/,'').split('\n');
    if(lines.length>fields.length)return [];
    return fields.map((field,i)=>({field,...match(field,lines[i]||'')}));
  }

  // The game draws each affix in a separate frame. Find a run of evenly spaced
  // horizontal borders, keeping empty frames and excluding the description/icons.
  function frames(pixels,width,height,count){
    const edges = [];
    for(let y=0;y<height;y++){
      let gray=0;
      for(let x=0;x<width;x++){
        const i=(y*width+x)*4;
        const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
        if(r>=95 && r<=233 && Math.max(r,g,b)-Math.min(r,g,b)<30)gray++;
      }
      if(gray<width*.62)continue;
      const last=edges.at(-1);
      if(last && y-last.bottom<=Math.max(3,width*.021))last.bottom=y;
      else edges.push({top:y,bottom:y});
    }
    for(let end=edges.length-1;end>=count;end--){
      const start=end-count;
      const step=(edges[end].top-edges[start].bottom)/count;
      if(step<width*.055 || step>width*.19)continue;
      const boxes=edges.slice(start,end).map(({bottom},i)=>[bottom+1,edges[start+i+1].top]);
      if(boxes.every(([a,b])=>b-a>step*.55 && b-a<step*1.3))return boxes;
    }
    return [];
  }

  function canvas(width,height){
    const el=document.createElement('canvas');
    el.width=width;
    el.height=height;
    return el;
  }

  function prepare(image,count){
    const scale=Math.min(1,1100/image.naturalWidth,2500/image.naturalHeight);
    const width=Math.round(image.naturalWidth*scale),height=Math.round(image.naturalHeight*scale);
    if(width<40 || height<12)throw new Error('Image too small');
    const src=canvas(width,height);
    const context=src.getContext('2d');
    context.fillStyle='white';
    context.fillRect(0,0,width,height);
    context.drawImage(image,0,0,width,height);
    const pixels=context.getImageData(0,0,width,height);
    const boxes=frames(pixels.data,width,height,count);
    for(let i=0;i<pixels.data.length;i+=4){
      const value=pixels.data[i]*.299+pixels.data[i+1]*.587+pixels.data[i+2]*.114;
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value>174 ? 255 : Math.max(0,(value-70)*2);
    }
    context.putImageData(pixels,0,0);
    if(!boxes.length)boxes.push([0,height]);
    return boxes.map(([top,bottom])=>{
      const pad=boxes.length===1 ? 0 : Math.ceil(width*.016);
      const zoom=Math.min(4,1100/width,2600/(bottom-top));
      const w=Math.round((width-2*pad)*zoom),h=Math.round((bottom-top)*zoom);
      const row=canvas(w+32,h+24);
      const ctx=row.getContext('2d');
      ctx.fillStyle='white';
      ctx.fillRect(0,0,row.width,row.height);
      ctx.drawImage(src,pad,top,width-2*pad,bottom-top,16,12,w,h);
      return row;
    });
  }

  // Traditional Chinese OCR sometimes reads a small percent sign as "0u".
  // Retry failed rows only. Keep the Chinese label and validate both the unit
  // and the value against the same menu used for manual entry.
  function retryLine(field,original,english){
    if(match(field,english).key!==undefined)return english;
    const parts=compact(original).match(/^(.+?)([+-])\d+(?:\.\d+)?(?:%|0[UO])$/);
    const value=compact(english).match(/(\d+(?:\.\d+)?)(%|")(?=\(|$|[A-Z])/);
    if(!parts || !value)return original;
    const candidate=parts[1]+parts[2]+value[1]+'%';
    return match(field,candidate).key!==undefined ? candidate : original;
  }

  async function recognize(image,fields){
    const rows=prepare(image,fields.length);
    const worker=await window.StarroCollectionCapture.createOcrWorker();
    const lines=[];
    try{
      await worker.setParameters({tessedit_pageseg_mode:rows.length===1?'6':'7'});
      for(const row of rows){
        const {data}=await worker.recognize(row);
        const text=data.text.trim();
        if(rows.length===1)lines.push(...text.split('\n'));
        else lines.push(text.replace(/\n/g,''));
      }
    }finally{
      await worker.terminate();
    }
    const retry=[];
    for(let i=0;i<lines.length;i++){
      const line=compact(lines[i]).replace(/(%|0U)\(.算\)$/,'$1');
      lines[i]=/^-+(?:.未解鎖|尚未.鎖)-+$/.test(line) ? '尚未解鎖' : line;
      if(fields[i] && match(fields[i],lines[i]).key===undefined)retry.push(i);
    }
    if(retry.length){
      let english;
      try{
        english=await window.StarroCollectionCapture.createOcrWorker('eng');
        await english.setParameters({tessedit_pageseg_mode:rows.length===1?'6':'7'});
        if(rows.length===1){
          const {data}=await english.recognize(rows[0]);
          const extra=data.text.trim().split('\n');
          if(extra.length===lines.length){
            for(const i of retry)lines[i]=retryLine(fields[i],lines[i],extra[i]);
          }
        }else{
          for(const i of retry){
            const {data}=await english.recognize(rows[i]);
            lines[i]=retryLine(fields[i],lines[i],data.text.trim());
          }
        }
      }catch{
        // The first pass remains editable even when the second model is unavailable.
      }finally{
        await english?.terminate();
      }
    }
    return lines.join('\n');
  }

  function bind(fields,apply){
    for(const side of ['front','back']){
      const panel=document.getElementById(side+'AffixCapture');
      panel.append(document.getElementById('damageAffixTemplate').content.cloneNode(true));
      const select=panel.querySelector('select');
      const upload=panel.querySelector('input');
      const image=panel.querySelector('img');
      const text=panel.querySelector('textarea');
      const list=panel.querySelector('ol');
      const status=panel.querySelector('[role=status]');
      const button=panel.querySelector('button');
      const slots=new Map();
      for(const field of fields){
        if(field.source.startsWith('front')!==(side==='front'))continue;
        if(!slots.has(field.slotName)){
          slots.set(field.slotName,[]);
          select.add(new Option(field.slotName,field.slotName));
          const shortcut=document.createElement('button');
          shortcut.type='button';
          shortcut.className='affix-shortcut';
          shortcut.dataset.target=field.slotName;
          shortcut.textContent='從截圖選詞';
          shortcut.addEventListener('click',()=>{
            if(select.disabled)return;
            if(panel.hidden)document.getElementById('damageBackTitle').click();
            select.value=field.slotName;
            panel.open=true;
            review();
            select.focus();
            panel.scrollIntoView({block:'center'});
          });
          field.select.closest('.damage-affix').before(shortcut);
        }
        slots.get(field.slotName).push(field);
      }

      function review(){
        list.replaceChildren();
        const current=slots.get(select.value);
        button.disabled=true;
        if(!current || !text.value.trim()){
          status.textContent=text.value.trim()?'請選擇套用部位。':'';
          return [];
        }
        const rows=parse(current,text.value);
        if(!rows.length){
          status.textContent='此部位有 '+current.length+' 詞，請移除上方裝備說明及多餘文字。';
          return [];
        }
        const changes=rows.filter(row=>row.key!==undefined);
        for(const row of rows){
          const li=document.createElement('li');
          li.textContent=row.message;
          if(row.key===undefined)li.dataset.skip='';
          list.append(li);
        }
        button.disabled=!changes.length;
        status.textContent=changes.length ? '將更新「'+select.value+'」的 '+changes.length+' 格，並啟用繁星技能平衡。請確認部位與數值。' :
          '沒有可套用的詞，請檢查部位或修改文字。';
        return changes;
      }

      async function read(file){
        if(!file || upload.disabled)return;
        select.disabled=upload.disabled=text.disabled=button.disabled=true;
        list.replaceChildren();
        text.value='';
        image.hidden=true;
        status.textContent='正在辨識詞條…';
        const url=URL.createObjectURL(file);
        try{
          image.src=url;
          await image.decode();
          image.hidden=false;
          text.value=await recognize(image,slots.get(select.value)||slots.get('武器')||slots.values().next().value);
          review();
          if(!text.value.trim())status.textContent='沒有讀到文字，請裁切詞條區或直接輸入。';
        }catch{
          status.textContent='截圖辨識失敗。請檢查圖片與網路連線，或直接輸入詞條。';
        }finally{
          URL.revokeObjectURL(url);
          upload.value='';
          select.disabled=upload.disabled=text.disabled=false;
        }
      }

      upload.addEventListener('change',()=>read(upload.files[0]));
      panel.addEventListener('paste',event=>{
        const imageFile=Array.from(event.clipboardData?.files||[]).find(file=>file.type.startsWith('image/'));
        if(!imageFile)return;
        event.preventDefault();
        read(imageFile);
      });
      select.addEventListener('change',review);
      text.addEventListener('input',review);
      button.addEventListener('click',()=>{
        const changes=review();
        if(!changes.length)return;
        apply(changes);
        button.disabled=true;
        status.textContent='已更新「'+select.value+'」的 '+changes.length+' 格。其餘詞條與裝備保留。';
      });
    }
  }

  const capture={parse,frames,bind};
  if(typeof module!=='undefined')module.exports=capture;
  else window.StarroAffixCapture=capture;
})();
