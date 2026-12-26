(function(){
  const P={
    index:{file:'index.html',label:'主頁',icon:'🏠',title:'🌟 繁星仙境模擬器',subtitle:'古雲防上頭用V777（機率僅供參考，實際依遊戲為主）',blockMode:'selectors',blocks:[
      ['workflow','自訂流程','#homeWorkflow'],['dropRate','🎁 掉落率計算器','#dropRateSimulator'],['airTalisman','🧿 空中護身符模擬器','#talismanCostSimulator'],['biosTalisman','🧿 拜歐斯護身符模擬器','#biosTalismanSimulator'],['urGem1','💎 UR寶石箱(1)','#homeUrGem1'],['refineBox','🧰 精煉箱','#homeRefineBox'],['xrGacha','🎰 XR 轉蛋','#homeXrGacha'],['urGacha','🎟️ UR 轉蛋','#homeUrGacha'],['sss','🏆 SSS評級系統','#homeSss'],['refine2030','🔨 +20 → +30 精煉模擬','#homeRefine2030'],['shieldStone','🛡️ 盾牌石','#homeShieldStone'],['gloveStone','🧤 手套石','#homeGloveStone'],['runeMonument','🗿 符文石碑模擬器','#runeMonumentSimulator'],['autocast','⚡ 自動詠唱機率模擬器','#autocastSimulator']
    ]},
        game:{file:'game.html',label:'遊戲區',icon:'🎮',title:'🎮 繁星遊戲區',subtitle:'',blocks:[
      ['fullFlow','完整流程'],['urGem1','💎 UR寶石箱(1)'],['xrGacha','🎰 XR 轉蛋'],['urGacha','🎟️ UR 轉蛋'],['timeBoot','💎 時光超越靴附魔'],['dragon','🐉 龍甲附魔'],['evil','⚔️ 善惡武器附魔'],['weaponIdentify','🗡️ 進階武器鑑定'],['weaponChip','💠 武器終傷晶片'],['huajinArmor','🔥 華金一條龍(鎧甲/戰靴)'],['huajinAccessory','💎 華金一條龍(耳環/飾品)'],['midIdentify','🎀 頭中鑑定棒'],['midBook','📕 頭中指定書'],['lowIdentify','🎗️ 頭下鑑定棒'],['lowBook','📙 頭下指定書'],['shoeIdentify','👟 鞋子鑑定棒'],['shoeBook','📘 鞋子指定書'],['accIdentify','🪄 飾品鑑定棒'],['accBook','📖 飾品指定魔法書'],['sss','🏆 SSS評級系統'],['refine2030','🔨 +20 → +30 精煉模擬'],['shieldStone','🛡️ 盾牌石'],['gloveStone','🧤 手套石'],['wheel','🎡 繁星大輪盤'],['baccarat','🎴 百家樂'],['blackjack','🃏 21點'],['tongzi','🀙 推筒子']
    ]},
    enchant:{file:'enchant.html',label:'附魔區',icon:'✨',title:'✨ 繁星附魔區',subtitle:'古雲防上頭用V777（機率僅供參考，實際依遊戲為主）',blocks:[
      ['dragon','🐉 龍甲附魔'],['evil','⚔️ 善惡武器附魔'],['timeBoot','💎 時光超越靴附魔'],['isHead','🪽 伊斯頭幻象附魔']
    ]},
    identify:{file:'identify.html',label:'洗詞鑑定區',icon:'🔍',title:'🔍 繁星洗詞鑑定區',subtitle:'古雲防上頭用V777（機率僅供參考，實際依遊戲為主）',blockMode:'selectors',blocks:[
      ['huajinArmor','🔥 華金一條龍(鎧甲/戰靴)','#huajinArmorCard'],
      ['huajinAccessory','💎 華金一條龍(耳環/飾品)','#huajinAccessoryCard'],
      ['auctionNeedle','🪡 競標針','#auctionNeedleCard'],
      ['kaiserArmor','凱薩星辰之力','#kaiserArmorCard'],
      ['dragonArmor','深淵龍影之力','#dragonArmorCard'],
      ['weaponIdentify','🗡️ 進階武器鑑定','#weaponIdentifyCard'],
      ['weaponChip','💠 武器終傷晶片','#weaponChipCard'],
      ['midIdentify','🎀 頭中鑑定棒','#midIdentifyCard'],
      ['midBook','📕 頭中指定書','#midBookCard'],
      ['lowIdentify','🎗️ 頭下鑑定棒','#lowIdentifyCard'],
      ['lowBook','📙 頭下指定書','#lowBookCard'],
      ['shoeIdentify','👟 鞋子鑑定棒','#shoeIdentifyCard'],
      ['shoeBook','📘 鞋子指定書','#shoeBookCard'],
      ['accIdentify','🪄 飾品鑑定棒','#accIdentifyCard'],
      ['accBook','📖 飾品指定魔法書','#accBookCard'],
      ['petEquipmentIdentify','寵物鑑定','#petEquipmentIdentifyCard']
    ]},
    collection:{file:'collection.html',label:'收藏專區',icon:'📚',title:'⭐ 繁星收藏專區',subtitle:'',blockMode:'selectors',blocks:[
      ['toolbar','收藏工具列','.wrap > .toolbar'],['subcats','子分類','.wrap > .subcats'],['special','自選特定分類','.wrap > .special-box'],['jroMvp','JRO 附魔 × MVP 卡片查詢','#jroMvpBox'],['summary','收藏摘要','.wrap > .summary'],['owned','已選收藏總道具','.wrap > .req-summary-box|0'],['missing','已選收藏所缺道具','.wrap > .req-summary-box|1'],['layout','收藏清單 / 能力 / 計算機','.wrap > .layout']
    ]},
    equipment:{file:'equipment.html',label:'治裝區／古雲代敲',icon:'💰',title:'💰 治裝區／古雲代敲',subtitle:'',blocks:[
      ['craft','🧰 裝備製作模擬'],['servicePrices','💲 代敲材料預設價格 (P)'],['pToRed','🧮 P➡️紅計算機'],['serviceFee','🔨 古雲代敲／代評費用試算']
    ]},
    cash:{file:'CASH.html',label:'現金區',icon:'💳',title:'💳 繁星現金區',subtitle:'比例計算｜儲值 X T ＝ X 紅＋商城點數',blocks:[
      ['headline','儲值主說明'],['calculator','單筆儲值計算器'],['tiers','單筆儲值比例'],['urBox2','💎 UR(2)寶石箱子'],['cumulative','🎁 累計儲值道具'],['priceTable','儲值物價表']
    ]},
    shadow:{file:'shadow.html',label:'影子區',icon:'💎',title:'💎 影子區',subtitle:'影子結晶、升級素質與傷害倍率比較。',blocks:[['crystal','💎 影子區']]}
  };
  for(const [key,page] of Object.entries(P)){
    page.key=key;
    page.blocks=page.blocks.map((x,i)=>({key:x[0],label:x[1],selector:x[2]||null,index:i,visible:true,title:x[1]}));
  }
  window.STARRO_CMS_DEFS=P;
  window.starroCmsPageBlocks=(page,saved)=>{
    const defaultBlock=({key,label})=>({key,visible:true,title:label});
    if(!Array.isArray(saved))return page.blocks.map(defaultBlock);
    const blocks=saved.map(block=>block?.key==='weaponChip' && /^(?:💠 )?武器指定晶片$/.test(block.title)
      ? {...block,title:block.title.replace('武器指定晶片','武器終傷晶片')} : block);
    if(page.key==='identify'){
      for(const key of ['kaiserArmor','dragonArmor','petEquipmentIdentify']){
        if(!blocks.some(block=>block?.key===key))blocks.push(defaultBlock(P.identify.blocks.find(block=>block.key===key)));
      }
    }
    return blocks;
  };
})();
