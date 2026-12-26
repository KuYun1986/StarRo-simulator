// The displayed percentages are rounded. Normalize each line independently when drawing.
(function(){
  'use strict';
  function build(kind,data){
    const dragon=kind==='dragon';
    const rows=dragon?data.dragonArmor:data.frontArmor;
    const gates=dragon?[1,.51,.26]:[1,1,.6];
    const lines=rows.map((pool,i)=>{
      const terms=pool.map(([name,min,max,unit,effect])=>{
        let weight;
        if(dragon){
          if(i===0)weight=unit==='%' && ['ATK','MATK','爆擊傷害','遠距離物理傷害','近距離物理傷害'].includes(name)?4:8;
          else if(i===1)weight=10;
          else weight=name.startsWith('對全種族')?7.14:14.29;
        }else{
          const atk=name==='ATK' && unit==='%';
          weight=i===2?5.56:i===0?(atk?1.33:7.05):(atk?1.67:7.02);
        }
        const sign=effect==='減少'?'−':'+';
        const label=min===null?name:name+' '+sign+min+'～'+max+unit;
        return {name,min,max,unit,weight,sign,label};
      });
      return {terms,total:terms.reduce((sum,t)=>sum+t.weight,0)};
    });
    function roll(random=Math.random){
      const results=[];
      for(const [i,line] of lines.entries()){
        if(gates[i]<1 && random()>=gates[i])break;
        let n=random()*line.total;
        const term=line.terms.find(t=>(n-=t.weight)<0) || line.terms.at(-1);
        const value=term.min===null?null:term.min+Math.floor(random()*(term.max-term.min+1));
        results.push({term,value});
      }
      return results;
    }
    return {lines,roll};
  }
  if(typeof module!=='undefined' && module.exports){module.exports=build;return;}
  for(const kind of ['dragon','kaiser']){
    const root=document.getElementById(kind+'ArmorCard');
    const {lines,roll}=build(kind,STARRO_EQUIPMENT_AFFIXES);
    const name=root.querySelector('h2').textContent;
    const selected=new Set();
    const table=root.querySelector('.armor-terms');
    lines.forEach(({terms},index)=>{
      const details=document.createElement('details');
      const summary=document.createElement('summary');
      const odds=kind==='dragon'?['必出','51%','第 2 詞出現後 26%']:['必出','必出','60%'];
      summary.textContent='第 '+(index+1)+' 詞 · '+odds[index];
      details.append(summary);
      for(const term of terms){
        const label=document.createElement('label');
        const box=document.createElement('input');
        box.type='checkbox';
        box.addEventListener('change',()=>box.checked?selected.add(term):selected.delete(term));
        const rate=document.createElement('span');
        rate.textContent=term.weight.toFixed(2)+'%';
        label.append(box,term.label,rate);
        details.append(label);
      }
      table.append(details);
    });
    let total=0,three=0;
    const result=root.querySelector('.armor-result');
    const stats=root.querySelector('.armor-tally');
    for(const button of root.querySelectorAll('[data-rolls]')){
      button.addEventListener('click',()=>{
        const limit=Number(button.dataset.rolls);
        result.replaceChildren();
        if(!limit){
          total=three=0;
          stats.textContent='';
          result.textContent='尚未鑑定';
          return;
        }
        let last,hit,used=0;
        do{
          last=roll();
          total++;
          used++;
          if(last.length===3)three++;
          hit=last.some(({term})=>selected.has(term));
        }while(!hit && used<limit);
        for(const [index,{term,value}] of last.entries()){
          const line=document.createElement('div');
          line.textContent='第 '+(index+1)+' 詞　'+term.name+(value===null?'':' '+term.sign+value+term.unit);
          if(selected.has(term))line.className='armor-hit';
          result.append(line);
        }
        stats.textContent=(hit?'命中已勾選詞條。':'')+'本次消耗 '+name+' × '+used+'，累計 '+total+' 次，三詞 '+three+' 次（'+(100*three/total).toFixed(2)+'%）。';
      });
    }
  }
})();
