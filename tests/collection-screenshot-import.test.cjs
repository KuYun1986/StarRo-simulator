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

test('uses a unique exact name and leaves partial or corrected names for inspection',()=>{
  const items=['封印MVP組合(1)','封印MVP組合(10)','遺跡騎士特別組合','古代森林魔法組合'].map(name=>({name}));
  const preview=capture.readNames('封印 ＭＶＰ 組合（10） SPL+3\n遺跡騎士特別…\n古代森林術法組合\n無法辨識',items);
  assert.deepEqual(preview.matches.map(({item,confirmed})=>[item.name,confirmed]),[
    ['封印MVP組合(10)',true],['遺跡騎士特別組合',false],['古代森林魔法組合',false]
  ]);
  assert.deepEqual(preview.unknown,['無法辨識']);
});

test('accepts only screenshot import files and deduplicates recognized keys',()=>{
  const items=[{name:'收藏甲'},{name:'收藏乙'}];
  const data={type:'starro-special-collection-capture',version:1,selected:['收藏甲','收藏甲','未登錄']};
  const preview=capture.readCapture(JSON.stringify(data),items,item=>item.name);
  assert.deepEqual(preview.matches,[{item:items[0],confirmed:true}]);
  assert.deepEqual(preview.unknown,['未登錄']);
  assert.throws(()=>capture.readCapture(JSON.stringify({selected:data.selected}),items,item=>item.name),/特殊收藏匯入檔/);
});
