(() => {
  'use strict';

  const keys = ['level','STR','AGI','VIT','INT','DEX','LUK','POW','STA','WIS','SPL','CON','CRT'];

  function wordsByRow(blocks){
    const words = (blocks ?? []).flatMap(block=>block.paragraphs.flatMap(paragraph=>
      paragraph.lines.flatMap(line=>line.words)));
    const positioned = words.filter(word=>word.bbox && word.text.trim()).map(word=>({
      ...word,y:(word.bbox.y0+word.bbox.y1)/2,height:word.bbox.y1-word.bbox.y0
    })).sort((left,right)=>left.y-right.y);
    const rows = [];
    for(const word of positioned){
      const previous = rows.at(-1);
      if(previous && Math.abs(word.y-previous.y)<=Math.min(word.height,previous.height)*.45){
        previous.words.push(word);
      }else rows.push({y:word.y,height:word.height,words:[word]});
    }
    return rows.map(row=>row.words.sort((left,right)=>left.bbox.x0-right.bbox.x0)
      .map(word=>word.text.trim()).join(' '));
  }

  function readStats(lines,bounds){
    const values = new Map();
    for(const line of lines){
      const text = line.normalize('NFKC').toUpperCase();
      const level = text.match(/\bBASE\s*L\s*V[.\s:]+(\d{1,3})(?!\d)/);
      const stat = text.match(/(?:^|\s)(STR|5TR|AGI|VIT|INT|DEX|LUK|POW|STA|5TA|WIS|SPL|SPI|5PL|CON|CRT)\s*[:.]?\s*(\d{1,3}|I(?=\s*\+))(?!\d|[A-Z])/);
      if(!level && !stat)continue;
      const key = level ? 'level' : stat[1].replace(/^5/,'S').replace(/^SPI$/,'SPL');
      const digits = level ? level[1] : stat[2].replace('I','1');
      const value = Number(digits);
      const {min,max} = bounds(key);
      if(value<min || value>max)continue;
      if(!values.has(key))values.set(key,new Set());
      values.get(key).add(value);
    }
    const stats = {};
    const missing = [];
    for(const key of keys){
      const candidates = values.get(key);
      if(candidates?.size===1)stats[key] = [...candidates][0];
      else missing.push(key);
    }
    return {stats,missing};
  }

  async function recognize(file,bounds){
    if(file.size>20*1024*1024)throw new Error('請選擇 20 MB 以內的截圖。');
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const scale = Math.min(3,1800/Math.max(bitmap.width,bitmap.height));
    const width = Math.round(bitmap.width*scale);
    const height = Math.round(bitmap.height*scale);
    const margin = 16;
    canvas.width = width+margin*2;
    canvas.height = height+margin*2;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.filter = 'grayscale(1) contrast(1.3)';
    context.drawImage(bitmap,margin,margin,width,height);
    bitmap.close();
    const worker = await StarroCollectionCapture.createOcrWorker('eng');
    try{
      const {data} = await worker.recognize(canvas,{}, {blocks:true});
      return readStats(wordsByRow(data.blocks),bounds);
    }finally{
      await worker.terminate();
    }
  }

  const api = {readStats,wordsByRow,recognize};
  if(typeof module!=='undefined' && module.exports)module.exports = api;
  else window.StarroStatScreenshot = api;
})();
