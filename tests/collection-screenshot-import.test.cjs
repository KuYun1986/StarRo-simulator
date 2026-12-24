'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');
const capture=require('../collection-screenshot-import.js');

test('splits the game collections into 100 equipment sets and 92 card sets',()=>{
  const catalog=fs.readFileSync(path.join(__dirname,'../collection-data.js'),'utf8');
  const items=vm.runInNewContext(catalog+'\nITEMS');
  assert.equal(items.filter(item=>capture.category(item)==='equipment').length,100);
  assert.equal(items.filter(item=>capture.category(item)==='card').length,92);
  assert.equal(capture.category({group:'特殊收藏',game:'[H]JRO裝備-XR01'}),'');
});

test('only crops the green status column and skips other colors and pixels',()=>{
  const width=260,height=105,data=new Uint8ClampedArray(width*height*4);
  const dot=(x,y,color)=>{
    for(let dx=-5;dx<=5;dx++){
      for(let dy=-5;dy<=5;dy++){
        if(dx*dx+dy*dy<=25)data.set([...color,255],((y+dy)*width+x+dx)*4);
      }
    }
  };
  dot(22,14,[170,211,111]);
  dot(22,39,[220,117,135]);
  dot(22,64,[162,204,99]);
  dot(155,91,[110,182,50]);
  assert.deepEqual(capture.greenRows({width,height,data}).map(row=>row.y),[14,64]);
});

test('uses a unique exact name and leaves uncorroborated corrections for inspection',()=>{
  const items=['封印MVP組合(1)','封印MVP組合(10)','遺跡騎士特別組合','古代森林魔法組合'].map(name=>({name}));
  const rows=['封印 ＭＶＰ 組合（10）','遺跡騎士特別…','古代森林術法組合','無法辨識'].map(name=>({name,effect:''}));
  const preview=capture.readRows(rows,items);
  assert.deepEqual(preview.matches.map(({item,confirmed})=>[item.name,confirmed]),[
    ['封印MVP組合(10)',true],['遺跡騎士特別組合',false],['古代森林魔法組合',false]
  ]);
  assert.deepEqual(preview.unknown,['無法辨識']);
});

test('cross-checks the ten ordinary collection rows from the screenshot',()=>{
  const catalog=fs.readFileSync(path.join(__dirname,'../collection-data.js'),'utf8');
  const items=vm.runInNewContext(catalog+'\nITEMS').filter(item=>item.group==='普通收藏');
  const rows=[
    ['王寇組合','MATK+5、INT+0.2、STR+0.2','王冠組合'],
    ['死神組合','MATK+2、ATK+2、STR+0.2','死神組合'],
    ['暗殺者組合','Cri+0.2、爆擊傷害+1%、習得二刀連擊時，二刀連擊發動機率+2%','暗殺者組合'],
    ['元素之天組合','ATK+5、增加2%火風地的魔法傷害','元素之矛組合'],
    ['元素之刀組合','ATK+5、增加2%風火水的魔法傷害','元素之刃組合'],
    ['元 素 之 菠 組 合','ATK+5、 增 加 296 風 火 水 暗 的 魔法 傷害','元素之斧組合'],
    ['道士組合','INT+0.5、MATK+5、對念屬性的敵人傷害+2%。','道士組合'],
    ['大法師組台','INT+0.5、MATK+5','大法師組合'],
    ['冷兵器組合','ATK+5、HIT+2、爆擊傷害+1%','冷兵器組合'],
    ['魔短劍組合','ATK+5、爆擊傷害+2%','魔短劍組合']
  ];
  const result=capture.readRows(rows.map(([name,effect])=>({name,effect})),items);
  assert.deepEqual(result.matches.filter(match=>match.confirmed).map(match=>match.item.name),rows.map(row=>row[2]));
  assert.deepEqual(result.unknown,[]);
});

test('keeps conflicts and identical effects for review instead of guessing',()=>{
  const items=[
    {name:'王冠組合',effect:'MATK+5、INT+0.2、STR+0.2'},
    {name:'死神組合',effect:'MATK+2、ATK+2、STR+0.2'},
    {name:'紅晶組合',effect:'INT+4'},
    {name:'藍晶組合',effect:'INT+4'}
  ];
  const result=capture.readRows([
    {name:'王冠組合',effect:items[1].effect},
    {name:'白晶組合',effect:'INT+4'},
    {name:'',effect:items[0].effect}
  ],items);
  assert.deepEqual(result.matches.map(({item,confirmed})=>[item.name,confirmed]),
    [['王冠組合',false],['王冠組合',false]]);
  assert.deepEqual(result.unknown,['白晶組合｜INT+4']);
});

test('aligns recognition by row even when OCR skips text in one column',()=>{
  const lines=[
    {text:'第二個名稱',bbox:{y0:87,y1:119}},
    {text:'第一列效果',bbox:{y0:174,y1:204}},
    {text:'第二列效果',bbox:{y0:244,y1:274}}
  ];
  assert.deepEqual(capture.readColumns([{paragraphs:[{lines}]}],2),[
    {name:'',effect:'第一列效果'},{name:'第二個名稱',effect:'第二列效果'}
  ]);
});

test('accepts only screenshot import files and deduplicates recognized keys',()=>{
  const items=[{name:'收藏甲'},{name:'收藏乙'}];
  const data={type:'starro-special-collection-capture',version:1,selected:['收藏甲','收藏甲','未登錄']};
  const preview=capture.readCapture(JSON.stringify(data),items,item=>item.name);
  assert.deepEqual(preview.matches,[{item:items[0],confirmed:true}]);
  assert.deepEqual(preview.unknown,['未登錄']);
  assert.throws(()=>capture.readCapture(JSON.stringify({selected:data.selected}),items,item=>item.name),/特殊收藏匯入檔/);
});
