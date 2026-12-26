# CHANGELOG.md｜StarRo-simulator

日期 Asia/Taipei（索引取 GitHub author date）。摘要是可查證的產品里程碑及歷史要求；完整 Git 索引含重複與 merge，不代表每次提交都正式上線。

## VIP 隨身 BUFF

- VIP 隨身 BUFF 歸入輔助技能，依銅、銀、金、鑽卡施放 2、4、7、11 招。採下方可調的等級，預設滿級。同名技能不疊加，隨身已供應的積分項目免扣點。鑽卡不含奧丁之神力。

## 武器值最大化與圓桌舞蹈測試
- 依 [rAthena Renewal 武器浮動](https://github.com/rathena/rathena/blob/master/src/map/battle.cpp) 估算基礎 ATK × 武器等級 × 5%，取整數。只切換浮動項，保留網站的素質項及技能原始倍率。未勾選沿用原試算。
- 桌機及手機測試採 Base Lv.285、圓桌舞蹈 Lv.10 原始 7,125%、ATK 1,073 + 901、合計 P.ATK 171（輸入 170 加武器 1）、未爆擊。+20 SS 懺悔覺醒機關槍 830010、ATK +141、ATK +18%、全種族 +14%、全技能最終 +18%。最終減傷 0%、硬 DEF 50 時未勾 1,098,045.63，勾選追加 65 後 1,134,202.15。硬 DEF 0 時 1,260,224.61。實測 1,717K 未吻合，不使用反推倍率。

## 右上角 Buff 名稱與圖示

- 右上角 Buff 核對 58 項遊戲名稱，修正霸邪之陣、聖冕加護、護身符。武器值最大化使用獨立 ID 61，消耗與資格待核對，不更動物理公式。技能圖示按遊戲編號取自 Divine Pride，奧丁的祝福使用本站示意圖。

## 測傷單下傷害顯示

- 減傷後單下傷害達一千萬時顯示整千 K，捨去尾數。減傷前數字和計算精度保持不變。

## 一般裝備預設精煉與評級

- 選取可精煉的一般裝備時，未填的精煉與評級預設 +20、SS。手動調整、載入配裝和套組保留指定值。

## 2026-12-26｜裝備欄與職業圖鑑人物立姿（codex/job-portraits）

- 改用遊戲職業編號對應公開的靜態人物圖，修正夜行使顯示弓箭手、天帝與契靈士共用圖、阿莉緹亞顯示初學者等問題。一般裝備和特殊裝備共用男女外觀選擇，技能倍率與配裝不變。
- 測傷區驗證 36 張公開立姿。公開圖源尚未提供阿莉緹亞 4355 的立姿，男女外觀使用本站 AI 插圖，並在職業名稱下標明「造型示意」。
- 職業列表和技能樹使用相同的編號來源。新增職業與性別對應測試、外部圖片驗證和缺圖處理。159 項本機單元測試通過，完整驗收及公開部署以該提交的 GitHub Actions 結果為準。

## 2026-12-26｜部位選裝、截圖辨識及夜行使測傷（codex/round-trip）

- 進站及重新整理後裝備與技能皆留空，主動載入只還原一次。一般與特殊裝備分頁改為點選部位，下排為護身符。保留全部編輯及從圖鑑加入配裝。
- 單件裝備可貼圖或選圖辨識詞條，在本機逐行確認。明確未解鎖的格子清空，未知詞及超出範圍的數值保留原值。
- 夜行使新增圓桌舞蹈等級與兩把武器的指定技能效果。加入悔恨能量 66578 的精煉、評級判定及專注瞄準提示。武器卡新增船長裴陸與德古拉伯爵，機率吸收 SP 分開顯示。
- 本機 158 項單元測試通過，已測桌機與手機分頁及本機重建圖辨識。完整驗收與部署以該分支及合併提交的 GitHub Actions 結果為準。

## 2026-12-26｜空白試算與手動載入（codex/blank-start）

- 測傷區和技能區初始不選職業、技能或套裝。配裝選項未選齊時不預覽、不能套用，配點與輔助道具改為自行勾選。
- 新進測傷區可載入上次本機配裝與技能，同頁重新整理保留已編輯內容。新增空白進場、只選職業、換頁及重載的瀏覽器測試。驗收及部署以 GitHub Actions 實際結果為準。

## 2026-12-26｜測傷自動套用爆擊（codex/auto-critical）

- 原生可爆擊技能、技能爆擊石、第 5 詞技能爆擊書及達標收藏會自動套用一半額外爆傷。爆擊傷害石、書或達標收藏優先採完整爆傷，兩版不疊加。
- 結果旁顯示公式、來源與未達條件。修正兩本書的效果對應，分開儲存手動設定。保留技能原始倍率。
- 驗證涵蓋法系與物理、石頭互斥、收藏件數、卸裝及重載。合併與公開資源以 GitHub Actions 實際結果為準。

## 2026-12-26｜掉寶裝與全身配裝效果（codex/all-gear-effects）

- 測傷區可穿主裝或整套掉寶裝、改用備選及復原，逐件列示常駐與變身加成。週年套裝分別讀取頭上與左飾品的精煉，雙重強運檢查物理或魔法同系手盾，原始掉率選填。
- 圖鑑與測傷區補入武器、防具、對應卡片及 130 組搭配，支援跨部位評級及精煉總和、搜尋卡名和指定卡槽。盾牌選單接回實際編號。補入毒盾對指定技能的兩段加成，保留技能原始倍率。
- 驗證包含固定資料重建、缺件與重複結算測試，以及瀏覽器主裝 +72%、整套 +98%、變身 +108%、備選、換卡和重載。合併及公開資源的結果以 GitHub Actions 為準。

## 2026-12-26｜法系、近戰和遠攻的跨部位效果（codex/accessory-set-effects）

- 為便於查明套裝缺件，圖鑑與測傷新增「只看套裝效果」。補入 30 組搭配規則，整理生命循環系列套裝條件與 44 張常駐選單卡片，左右飾品依實際卡位篩選。
- 依站內台版說明修正伊斯加爾特頭冠的冰晶武器條件、奧林帕斯之翼與凱薩鎧甲的評級、耶爾朵斯披肩卡的詠唱方向及聖地清潔隊長的 LUK 條件。補齊霸肋門德、週年裝、六彩寶石戒指及指定卡片效果。未修改技能原始倍率。
- 本機執行 Node 22 單元測試與桌面、手機跨頁配裝檢查。合併驗收及公開資源比對結果見 [GitHub Actions](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)。

## 2026-12-26｜圖鑑與測傷逐條辨識裝備、卡片效果（PR #109）

- 讓玩家查明裝備效果未生效的原因。測傷區可從部位或傷害結果查看「已套用」「條件未達」「待核對」，圖鑑列表和詳情依本機最近試算顯示，兩區都能篩選狀態。
- 依站內台版道具說明補上微茫星辰長袍、魔鬼展翅雙手杖、鋼鐵魔杖、懺悔覺醒魔杖、弱化的潘利爾、冰狼等直接效果。未核對的特殊效果保留說明，技能原始倍率維持原值。
- 已執行 Node 測試及本機桌面、手機圖鑑與測傷互動測試。合併驗收及公開資源比對結果見 [GitHub Actions](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)。

## 2026-12-25｜測傷存檔、圖鑑搜尋及表單操作（PR #108）

- 支援手填含加成的面板 SPL，避免把配點上限誤用為技能計算的總值上限。技能公式與原始倍率設定維持原樣。
- 修復配裝重載後技能回到預設值。圖鑑卡片可查看測傷配裝的可用卡槽。魏格納卡片按道具說明補上物理防禦穿透，測傷旁顯示有效硬防。
- 快取裝備查詢文字，減少搜尋時重複的資料處理。補上主頁、現金、影子、古雲代敲、洗詞鑑定、遊戲及管理登入欄位的無障礙名稱。
- 現金區物價表保留原有連續的列文字，避免品名與服飾書均價之間多出換行。
- 本機以 Node 22 跑過單元測試，並以 Chromium 檢查 20 個 HTML 入口的桌面及手機畫面。正式驗收與部署記錄見 [GitHub Actions](https://github.com/KuYun1986/StarRo-simulator/actions)。

## 2026-12-25｜法系無視魔防

- 法系測傷新增預設關閉的「無視魔防 100%」，也能從頭中選擇波利墨鏡並插入魏格納卡片（65764）套用效果。面板式、六段式與裝備比較共用魔防倍率。

## 2026-12-25｜圖鑑武器、卡片與技能配點

- 圖鑑增加普通、JRO、升級卡片和雙手杖等武器類型篩選。職業與技能、裝備職業選單移除小孩職業。技能樹可查看剩餘點數，直接從等級選單配點。 [職業點數資料](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/job_exp.yml)

## 2026-12-25｜冰刃斬屬性與魔力增幅

- 冰刃斬的攻擊屬性預設為水。測傷區可獨立開啟魔力增幅，讓魔法傷害乘以 1.5。技能原始倍率沿用既有公式，未開醒悟的武器傷害浮動待實測。

## 2026-12-25｜白板神話鋼鐵魔杖醒悟校正

- 神話鋼鐵魔杖（640011）為 +0、無評級、空卡槽、無附魔及無詞條時，魔法醒悟套用實測校正 MATK +117。追加量手填優先。

## 2026-12-25｜魔鬼展翅雙手杖醒悟校正

- 採用冰刃斬的固定 MATK 對照，魔鬼展翅雙手杖（640036）須符合 +20 及 SS 才會自動追加 577 MATK。手填優先，毀滅彗星沿用既有原始倍率。

## 2026-12-25｜繁星圖鑑分區與查詢

- 擴充道具、裝備、卡片與職業技能圖鑑，提供圖示／列表、文字檢索、部位和效果篩選。技能樹可檢查前置並保存本機試配。台服匯入可用 `tools/import-twro-atlas.py` 以固定版本重建。 [資料來源](https://github.com/z2911902/ROItemSearchApp/tree/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data) · [職業 ID](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/src/common/mmo.hpp)

## 2026-12-25｜直接抄遊戲面板測傷

- 公式選單集中在測傷結果旁，面板 P.ATK、S.MATK、C.RATE 可直接填遊戲總值。六段沿用已填好的遊戲 ATK／MATK 面板，並提供單獨的額外增減傷欄。後段未填時支援既有的六段拆項。

## 2026-12-25｜測傷魔法醒悟

- 依繁星評級說明，五級武器 S、SS、SSS 在魔法醒悟的武器擲值中承接 A 級的精煉 MATK +100%。已抄入面板的 MATK 及 S.MATK 仍各計一次。
- 新增魔法醒悟開關，面板式與六段式只加上武器擲到上限的 MATK。預設依公開資料試算，提供手填追加量供繁星武器校正。 [Renewal MATK 取值](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/src/map/status.cpp#L6294) · [精煉參考](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/refine.yml)

## 2026-12-25｜武器自動開啟繁星技能平衡

- 選擇神話、懺悔或善惡武器及專屬附魔時，自動開啟繁星技能平衡並展開武器附魔。開關更名並標示裝備、附魔、寵物及符文的套用範圍。 [PR #97](https://github.com/KuYun1986/StarRo-simulator/pull/97)

## 2026-12-24｜測傷面板手填欄位

- 面板式同時顯示 ATK 和 MATK 的前段、後段與合計。配點提示可直接展開傷害加成，填寫 P.ATK、S.MATK 和 C.RATE。六段式可從結果上方直達拆項輸入。 [PR #96](https://github.com/KuYun1986/StarRo-simulator/pull/96)
- 總加成直接使用測試用魔物，保留十種屬性、正面或背面、單體或範圍，以及面板或六段公式。硬 DEF、MDEF 預設 50，套用 Renewal 硬防倍率。爆擊可選無、爆傷或技爆。關閉裝備加成時，傷害旁提示武器附魔已停用。

## 2026-12-24｜毀滅彗星善惡能量

- 依道具截圖補上善惡能量（毀滅彗星，68137）的精煉增傷、S 級技能平衡和 +20／SS 爆擊終傷。桌面及手機驗收核對精煉、評級及切換技能後的計算。 [PR #95](https://github.com/KuYun1986/StarRo-simulator/pull/95)

## 2026-12-24｜測試用魔物

- 測傷目標新增 Lv.100 測試用魔物，固定中型、無形種族及屬性 Lv.4，可選十種目標屬性並帶入 99.93% 減傷。已套用 Lv.4 命中倍率、種族及體型效果。驗收涵蓋傷害、目標選擇及切回自訂。 [Renewal 屬性表](https://github.com/rathena/rathena/blob/f8c5cd955264dfe9948d69eb05d82683719c6f9f/db/re/attr_fix.yml#L368) · [PR #94](https://github.com/KuYun1986/StarRo-simulator/pull/94)
- 依道具說明補齊魔鬼展翅雙手杖的 B 級全種族魔法攻擊 +10%。

## 2026-12-24｜測傷面板 ATK、MATK 分段輸入

- 面板式比照遊戲提供前段、後段及即時合計，輸入後段時直接以合計試算。後段留空時沿用單欄的加成與舊存檔。瀏覽器驗收涵蓋兩種攻擊面板、後段 0、欄位保存及傷害變化。 [PR #93](https://github.com/KuYun1986/StarRo-simulator/pull/93)

## 2026-12-24｜武器第 3、4 洞自創附魔

- 測傷及裝備比較依武器系列只列可新選的繁星自創附魔。既有配裝的相容官方附魔仍可讀回並計算，改選後移除舊選項。瀏覽器驗收涵蓋善惡、神話、懺悔及黯淡武器。 [PR #92](https://github.com/KuYun1986/StarRo-simulator/pull/92)

## 2026-12-24｜頭中、頭下及 JRO 附魔

- 頭中加入肩上小黑貓、善惡追隨者、次元穿越器和迷你深淵龍。頭下加入大地上的暴君。依截圖分第 2、3、4 洞提供附魔，已知數值計入測傷及裝備比較。
- 連結八項 JRO 附魔與套裝查詢，依裝備與卡片實際配對計算。法系四階對照玩家清單採尼德霍格幻影卡片，加入普隆德拉古書的白素貞套裝。可另選闇答萊屍幻影卡片啟用英雄的凱歌套裝。鎧甲卡補終極拉斯甘德及尼德霍格幻影卡的條件。 [PR #91](https://github.com/KuYun1986/StarRo-simulator/pull/91)

## 2026-12-24｜角色素質截圖匯入

- 角色素質模擬可匯入截圖並預覽 Base Lv.、六項基本素質與六項四轉特性。核對後批次代入，預算有效則啟用配點。內附匿名的截圖範例。 [PR #91](https://github.com/KuYun1986/StarRo-simulator/pull/91)

## 2026-12-24｜收藏截圖雙欄辨識

- 普通及特殊收藏依綠點定位，同列辨識名稱與效果。唯一吻合的效果協助確認誤讀的名稱，兩欄矛盾或多筆相符時留待核對。預覽顯示收藏效果。以重建的十列遊戲清單驗證繁中 OCR。 [PR #91](https://github.com/KuYun1986/StarRo-simulator/pull/91)

## 2026-12-24｜測傷魔防與體型、古雲攻略配裝

- 面板與六段測傷依目標硬 MDEF 及已生效的無視比例計算魔防減傷，依武器和目標體型計算武器 ATK，並套用卡片與詞條的體型豁免。裝備比較共用同一計算。 [Renewal 魔防公式](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/src/map/battle.cpp#L6071-L6105) · [武器體型表](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/size_fix.yml)
- 「古雲攻略配裝」新增「取消素質」及「取消裝備」。驗收涵蓋傷害數值、兩項取消操作、重載保留及復原。 [PR #91](https://github.com/KuYun1986/StarRo-simulator/pull/91)

## 2026-12-24｜武器卡、普通鑑定與終傷晶片

- 接入夏日的扭曲之神（300668）、夏日的榮可兒（300669）、耶爾米傳教士（300520）及貝雷波利（300507）。試算涵蓋基本等級、套裝、體型、卡槽及五級雙手武器條件。
- 測傷區武器前三個詞位加入武器鑑定晶片（67310），沿用進階詞條與舊存檔。洗詞鑑定區第 5 詞道具顯示「武器終傷晶片」，既有網址及設定鍵沿用。 [PR #90](https://github.com/KuYun1986/StarRo-simulator/pull/90)

## 2026-12-24｜普通收藏截圖匯入

- 普通收藏新增「從截圖加入收藏」，可選多張遊戲截圖或貼上剪貼簿截圖。普通與特殊收藏各自比對名稱並保留預覽，確認後合併既有進度。桌面與手機的驗收涵蓋切換分頁、保留勾選與特殊收藏 JSON 相容。 [PR #89](https://github.com/KuYun1986/StarRo-simulator/pull/89)

## 2026-12-24｜特殊收藏分類與截圖匯入

- 收藏區改稱特殊收藏，依遊戲清單列所有 192 組、100 組特殊裝備及 92 組特殊卡片，顯示各類完成數。額外 XR 項目仍可在全部結果中查找。
- 支援貼上或多選截圖、預覽綠點辨識及匯入清單。確認後合併本機勾選，瀏覽器負責圖像辨識。驗收涵蓋綠點篩選、舊存檔辨識、分類計數和增量匯入。 [PR #88](https://github.com/KuYun1986/StarRo-simulator/pull/88)

## 2026-12-24｜神秘幻滅與禁咒披肩卡

- 測傷預設禁咒魔導士及神秘幻滅，古雲法系配裝選單預選四階。神秘幻滅依 Renewal 資料預設闇屬性。
- 善惡能量（68138）依武器精煉及評級計算增傷、冷卻、技能平衡及爆擊終傷。披肩卡按 27062、300571、300912 排列並導入截圖數值，兩款人王的變身效果可在符合搭配且觸發時勾選。 [PR #88](https://github.com/KuYun1986/StarRo-simulator/pull/88)
- 測傷移除重複的手動面板素質，技能讀取上方配點，HP、SP 等額外參數仍可填寫。四轉特性可填至 120，武器及披肩可試算 +0～+30。
- 輔助技能可一次套用繁星 NPC 的七種技能。風之步、神威祈福、聖母之頌歌、天使之障壁加入選單，與右上角點數相同技能取最高等級。

## 2026-12-24｜古雲攻略鞋子對照與頭下選單

- 龍靴、萬神與墮落的選單顯示繁星道具全名。裝備搜尋及攻略一鍵套用直接使用對應道具，並帶入已核對的鞋子附魔。
- 頭下直接列出 (IRO)群星的祝福與四個頭中下套組的頭下裝備。其他已保存或透過攻略選用的頭下保留為目前裝備。
- Node 22 單元測試與 Chromium 桌面、手機測試涵蓋鞋子道具連結、古雲一鍵套用、頭下套組、比較及舊配裝。 [PR #87](https://github.com/KuYun1986/StarRo-simulator/pull/87)

## 2026-12-24｜泰服七張擴充職業披肩卡

- 依玩家提供的資料接入 300673～300679 的等級、披肩精煉及職業效果。既有同名卡片的選擇讀為正式道具編號。腔棘魚（300680）與賽尼亞（300681）的部位和數值與既有資料一致。
- Node 22 單元測試與 Chromium 桌面、手機的七張卡片試算已通過，涵蓋 Lv. 175、+10、每 +3、職業限制及舊配裝。 [PR #86](https://github.com/KuYun1986/StarRo-simulator/pull/86)

## 2026-12-24｜泰服升級職業披肩卡與 JRO 卡片

- 依玩家提供的說明接入盧恩龍爵（300757）、天籟頌者（300758）、帝國聖衛軍（300759）卡片。等級與精煉的素質加成可疊加，增傷按職業及披肩精煉套用。原有配裝的卡名轉為道具編號。 [玩家提供的來源討論串](https://m.gamer.com.tw/forum/C.php?bsn=4212&snA=438910)
- 新增六張 JRO 卡片選項，接入將軍大賢（31005）、深層的古王克羅札（27128）、破碎的魔劍士 達納托斯的記憶（65694）及半龍混血公主●梅爾（300138）的已核對數值。兩張夏日卡的效果待核對。 [繁星圖鑑](https://ro-collectitem-yuno.netlify.app/)
- Node 22 單元測試與 Chromium 桌面、手機的卡片條件、舊存檔及武器段試算已通過。 [PR #85](https://github.com/KuYun1986/StarRo-simulator/pull/85)

## 2026-12-24｜升級披肩職業卡、信念頭與最低傷害

- 正面披肩按職業列出截圖中的升級職業卡。六張有獨立說明的升級卡放入對應頭飾、武器、鞋子及飾品，並按卡槽、裝備等級、精煉與敵人階級套用已核對的效果。
- 天地樹的信仰自測傷與裝備比較移除。舊配裝讀為未選型號的信念頭。
- 面板式、六段式及裝備比較的非零單下低於 1 時，按 1 計入 DPS，保留原始減傷係數。
- Node 22 單元測試及 Chromium 桌面、手機測傷驗證涵蓋職業卡儲存及切換、六張卡片條件及最低傷害。 [PR #84](https://github.com/KuYun1986/StarRo-simulator/pull/84)

## 2026-12-24｜正服裝備對照與測傷稽核

- 核對具正面試算資料的裝備 ID、卡槽、職業武器及附魔索引。圖鑑補入三件台版將影子手套標為武器部位的道具。
- 修正龍甲 LT 的 Base Lv.、生命與魔力上限、中大型目標，以及已核對的卡片、披肩搭配。生命披肩的攻擊後延遲依台版說明標示。補上雙管加農砲 LT 固定詠唱的秒數單位。
- 圖鑑按實際道具 ID 開啟。清空型號移除舊效果。裝備比較依職業篩選武器。古雲推薦套裝按正服左欄循環徽章與右欄星際徽章配置。

## 2026-12-24｜鎧甲附魔、信念頭與科技 Buff

- 鎧甲與裝備比較依洞位列尼夫、星雲、星團及特級附魔。舊存檔的 INT 等基礎附魔停止套用。
- 頭上加入「信念頭」，依職業顯示台版資料已核對的 I、II 型號及對應技能。裝備比較採相同的職業篩選。
- 右上角 Buff 套用輔助科技的消耗折扣後，優先保留手選項目，可依傷害類型與 VIP 資格用剩餘點數自動補入。
- Node 22 單元測試及 Chromium 桌面、手機驗收涵蓋舊鎧甲存檔、信念頭職業切換和科技 Buff 點數。

## 2026-12-24｜裝備比較自選附魔

- 移除吉芬披與生命披的比較捷徑，部位及 A、B 裝備由玩家自行選擇。各邊依裝備型號提供對應洞位的附魔，生命循環戰靴可各自選星魂等級，立即更新傷害與能力差異。 [PR #81](https://github.com/KuYun1986/StarRo-simulator/pull/81)
- Node 22 單元測試及 Chromium 桌面、手機的裝備比較驗收通過，涵蓋披肩各洞、武器能量、鞋子附魔、星魂效果及目前配裝保留。裝備比較頁面的自動對比度掃描無違規。

## 2026-12-24｜生命循環戰靴與星魂

- 測傷區依職業列出生命循環戰靴 I（原版）及 II，在圖鑑補上 36 款的對應技能、完整台版道具說明及套裝條件。禁咒兩款分別對應凍僵術與神秘幻滅。
- 星魂等級可自選未附魔或 Lv.1～7。試算加入各級能力、適用技能的直接增傷／冷卻，以及符合配裝與目標條件的套裝加成。機率自動唸咒列在道具效果中。

## 2026-12-24｜裝備比較入口、披肩用途與負數傷害

- 測傷區上方及傷害結果旁可直接開啟裝備比較。吉芬披及生命披的四款型號顯示建議玩法，選定型號後可查看職業配裝範例。冬披標示「爆擊通用」。
- 面板與六段公式算出的減傷後單下傷害若為負數，按 1 顯示。裝備比較與 DPS 採用同一數值。
- 武器第 4 洞的悔恨、生體與善惡能量選項會隨上方職業切換。

## 2026-12-24｜工廠等級與目標材料

- 卡片雕刻工藝和寶石加工的上限更正為 Lv.5。工廠間數改用 1～200 的下拉選單，保留「不計入」。鑄幣的 24 小時產量及領取預估以每 1 億 Zeny 換算一張支票，餘額以千萬 Zeny 顯示。
- 選目標等級後在科技設定顯示所需材料，依目前等級扣除已完成的步驟，並計入未完成的前置科技。
- 領取摘要以有產出項目的最大間數為準。同一批工廠的多項產出各自計入道具數量。
- 每日清單底部獨立設定加工工廠及雕刻工廠的開啟間數，依開啟部分的代幣產出計算每日抽數與期望數量。領取預估列出額外獎品來源及每次成功取得的數量。
- 點數、轉蛋及寵物工廠也可各自設定開啟間數，最多與所對應的一級工廠相同。

## 2026-12-24｜通用收藏效果篩選

- 普通收藏及 JRO 收藏的「通用」可依通用增傷、全屬性增加、爆傷等細項查看名單及各類筆數。可勾選或取消勾選目前篩選結果的所有分頁。

## 2026-12-24｜科技已學習與滿級底色

- 已學習顯示淺綠、滿級顯示深綠。戰鬥與生產全滿會即時換成對應底色。物理、魔法、命中與三項特殊能力格顯示指定縮寫，短、長兵器格顯示近距離、遠距離。

## 2026-12-24｜測傷裝備比較

- 可在同一正面部位選兩件裝備，設定各自的精煉及評級。試算沿用目前角色條件，列出已知能力、單下傷害及 DPS 差異。「比較生命披與吉芬披」依目前傷害類型帶入對應披肩。

## 2026-12-24｜每日工廠產量

- 依目前等級顯示 24 小時的工廠產量，額外列出卡片雕刻與寶石加工的逐級升級機率、每日抽數與額外獎品期望值。可設定各類工廠間數，按「領取工廠」彙整本日預估。

## 2026-12-24｜規劃研發選單

- 研發加速目標改為研發科技、研發突破、研發專精的單選。選後段就依序將前面階段排到 Lv.5。

## 2026-12-24｜科技等級選單與全滿

- 目前與目標等級改用選單。填入目前等級時自動補齊多層前置。戰鬥與生產可以分別填入各項目前最高等級。

## 2026-12-24｜科技省時路線

- 「研發」改稱「研發科技」。針對目前等級與目標，比較加點研發速度科技是否划算，顯示含前置耗時、時間差和額外材料。
- 區分一般格、必要前置和目標的背景色。

## 2026-12-24｜生產科技、工廠與研發速度

- 按遊戲說明補上生產科技、兩階工廠的前置、耗時、材料與作用。研究排程採用研發、研發突破與研發專精的已習得速度，升級新增的速度只用於後續步驟。

## 2026-12-24｜戰鬥科技資料

- 依遊戲說明補齊 29 項戰鬥科技的上限、前置、逐級耗時與總能力。測傷區把攻速百分比、技能後延遲和冷卻秒數納入試算。

## 2026-12-24｜科技前置與研究順序

- 強化與生產力需要角色 Lv. 250，第 1 級各需 5 分鐘。研究排程標示角色前置與單線研究規則。

## 2026-12-24｜科技區圖片修正

- 撤下 #69 新增的替代圖示，恢復科技格的既有文字標記。遊戲原圖待取得素材後補入。

## 2026-12-24｜治裝區、古雲代敲與圖鑑區

- 治裝區保留九種製作與現價。古雲代敲另頁提供代敲／代評、價格、換算及出租，沿用存檔。
- 收藏專區旁新增圖鑑區，集中裝備圖鑑與怪物圖鑑。沿用怪物網址，舊裝備搜尋連結保留原條件後轉往裝備圖鑑。

## 2026-12-24｜科技存檔與測傷區

- 科技區新增目前科技快照、該級能力編輯與 JSON 備份。既有 Google 配裝備份可同步科技。
- 傷害區改名為測傷區並沿用原網址。頁面最下方可勾選套用已保存的科技素質。
- 科技區依遊戲參考圖排列左右分支科技格，科技設定和計算結果置於右欄。
- 普通與 JRO 收藏共用冷卻、物理、法系及通用篩選。物理可細分近距、遠距，複合效果可列入多類。

## 2026-12-24｜科技區

- 新增科技區。按戰鬥與生產探索搜尋科技、設定目前與目標等級，並規劃已核對的前置、研究時間、速度與材料。
- 依玩家截圖加入研發突破五級的前置和各級時間。未核對的資料可在科技區補充並保存在本機。

## 2026-12-24｜右上角 Buff 積分

- 按玩家試算表加入 59 個右上角 Buff 選項，預設每次有 300 積分。表內七項配方合計 225 點並保留 75 點，依目前勾選的 VIP 確認使用條件。
- 保留待補費用，已核對的效果計入傷害與五階門檻。顯示剩餘積分與超額狀態。

## 2026-12-24｜VIP 加成累計

- 傷害區新增 VIP 銅、銀、金、鑽石複選。顯示屬性加成與服務權益，基本素質、生命與魔力上限和攻擊加成直接用於試算。
- 經驗與掉寶率採單份，額外狩獵與收集任務次數取最高。隨身 Buff 列出可施放技能，供輔助技能選用。

## 2026-12-24｜輔助道具、技能與 ASPD

- 五階推薦可一併食用推薦道具，加入輔助技能的技能等級及主教 Job 設定。素質加成計入五階門檻，已知的攻速、詠唱和共同延遲效果計入傷害區試算。
- 顯示加輔助後 ASPD 與 193 的差距。可用實測面板取代試算，出手上限與 DPS 隨 ASPD、冷卻和已輸入的時間更新。 [台版道具資料](https://github.com/z2911902/ROItemSearchApp/blob/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data/iteminfo_new.lua)

## 2026-12-24｜技能冷卻與五階門檻推薦

- 選技能自動帶入已核對的基礎冷卻，依技能等級切換，保留繁星手填覆寫。 [Renewal 技能庫](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_db.yml)
- 五階顯示素質無變動詠唱與零冷卻差額，按已勾選收藏、競標、冷卻石與冷卻書提供可套用的配點和石頭調整。

## 2026-12-24｜無詠唱 DPS 與古雲配點

- 傷害區按有效 2 × DEX ＋ INT 判定素質無變動詠唱，達標時顯示最高每秒 7 下的減傷後 DPS，並依技能冷卻限制出手。 [Renewal 素質門檻](https://github.com/rathena/rathena/blob/e985006171d2eb320ee512a653f4c83aea3d81b6/conf/battle/skill.conf#L53-L54)
- 五階段配裝可一併套用基本和四轉推薦配點，先用點數補 DEX、INT，再依物理近遠距或法系配置。已知仍有冷卻時，推薦競標披肩配置一顆冷卻石。

## 2026-12-24｜披肩護身符與鞋子附魔

- 空中要塞及拜歐斯護身符依第 3、4 洞、最高 +20 和 A 階計算已核對的附魔。三款空中要塞附魔的完整能力待核對。
- 超越鞋 LT、萬神、龍靴、墮落新增本體數值、精煉、評級與套裝，並提供六款覺醒及四款國王施密特 Lv.5。超越鞋 LT 可試算附魔的專屬搭配與機率觸發效果。

## 2026-12-24｜頭中下套裝與專屬附魔

- 傷害區新增幽魅套、暴徒領巾-LT＋眼鏡、魔力星陣套及夢羅克套。套裝效果依裝備、有效卡槽和角色配點計算。
- 忠誠僕人及暴徒領巾-LT 支援魂火與念想 Lv.5，共用群星的附魔效果。

## 2026-12-24｜裝備搜尋與影子預設

- 裝備圖鑑提供 10,370 筆可核對的台灣版裝備與卡片索引。可在傷害區按部位搜尋名稱或編號、加入欄位並隨配裝保存。 [台灣版道具文字](https://github.com/z2911902/ROItemSearchApp/blob/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data/iteminfo_new.lua)
- 影子裝備預設 +10。可獨立套用入門職業大師、初階／中階的猛瑪或真魔力四件，以及高階華金六件組。套用時清除原影子裝備的評級、附魔與詞條。 [驗收流程](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-24｜競標鑑定針權重與武器系列篩選

- 依繁星截圖更新競標服裝鑑定針的 23／30／24 筆詞池。第 2 詞出現率為 50%，第 3 詞在第 2 詞出現後以 10% 判定。第 3 池兩種特殊詞各占 1/504，任一種的期望為 5,040 抽。
- 裝備圖鑑可篩選 38 把懺悔、37 把神話及 46 把善惡武器。懺悔 37 把已有編號與道具資料，野獸戰斧按截圖名稱列入。傷害區的懺悔武器第 3 洞可套用兩種能量 5Lv，第 4 洞列出 46 款悔恨能量。
- 懺悔覺醒靈劍（510028）及鐵錘（590103）的精煉及階級效果以繁星截圖為準。可選阿莉緹亞並手填技能原始倍率。 [驗收流程](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)
- 繁星技能平衡須套用當前技能對應的悔恨、生體或善惡能量。面板、六段與技能頁共用條件，手填全技能最終傷害獨立計算。

## 2026-12-24｜裝備圖鑑換行與善惡武器

- 裝備及道具明細顯示來源的段落與換行。從繁星圖鑑更新 1,455 筆，另附 731 筆台灣版道具說明。魔鬼展翅雙手杖及眾神之王長矛顯示本體、精煉、階級追加及基本資料。 [繁星圖鑑](https://ro-collectitem-yuno.netlify.app/) · [台灣版道具文字](https://github.com/z2911902/ROItemSearchApp/blob/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data/iteminfo_new.lua)
- 善惡武器第 3 洞提供善意之石 Lv.5（物理）與惡意之石 Lv.5（法系），依評級套用，並與伊斯加爾特的恩典連動。古雲三至五階依配裝類型帶入。第 4 洞列出 81 款善惡能量，數值待核對。 [驗收流程](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)
- 裝備圖鑑可按系列搜尋 46 把善惡及 37 把神話武器，補入原圖鑑缺少的 43 把。神話武器按繁星截圖顯示 LT 名稱。
- 神話武器第 3 洞加入物理能量 5Lv 與魔法能量 5Lv，按精煉與評級套用。第 4 洞加入 45 款生體能量選項，效果待核對。

## 2026-12-24｜五階龍甲預設與特級附魔

- 法系五階一鍵套用特級魔力尼夫、魔力星雲 Lv.5 與咒術星團 Lv.5。 [桌面與手機驗收](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)
- 龍甲增加十三款特級附魔。物理五階近距套用力量尼夫、鬥志星雲、威力星團，遠距套用靈巧尼夫、名弓星雲、專注星團。
- 生命循環披肩分列春、夏、秋、冬。第 4 洞加入五種殿堂附魔，第 3 洞加入三種殿堂能量，第 2 洞依季節提供生命 20Lv。古雲二、三階帶入秋、冬生命，三階另外帶入法系的智慧與真理、物理的致命與霸氣。 [道具編號](https://github.com/z2911902/ROItemSearchApp/blob/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data/iteminfo_new.lua#L352853-L352981)
- 吉芬分列魔法屏障及暴力魔法各兩款。試算依繁星截圖套用披肩自身及搭配鎧甲的精煉效果。四款共用第 2～4 洞附魔，第 4 洞詠頌先列待確認。

## 2026-12-24｜凱薩甲與龍甲附魔選單

- 凱薩甲 LT 的選單提供第 4 洞 Lv.3 尼夫與第 2 洞 Lv.3 星團。兩系列第 3 洞加入四款 Lv.5 星雲，第 2 洞加入四款 Lv.5 星團。星雲按精煉計算，星團按評級與基礎素質計算。古雲二階在選定凱薩鎧甲型號後帶入對應的 Lv.3 附魔。 [桌面與手機驗收](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-24｜法系五階影子裝預設附魔

- 華麗金屬影子鎧甲第 3 洞套用魔法範圍終傷高級結晶，影子耳環第 3 洞套用技能傷害高級結晶。兩件都是 S 級，第 4 洞套用暴傷 Lv.10。 [桌面與手機驗收](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)
- 傷害區依精煉套用六件華麗金屬影子裝的本體能力。+10 戰靴的被治癒量及部分恢復道具的 HP 恢復效果各增加 25%。

## 2026-12-23｜五階伊斯頭配裝與奧林披附魔

- 兩系五階伊斯頭一鍵套用幻象 Lv.3。第三洞依傷害與距離套用聚能、斬擊或貫穿 Lv.5，預覽與套用使用同一選擇。恩典搭配選項標明善意之石為物理、惡意之石為魔法。
- 奧林帕斯之翼 LT 第 3、4 洞各加入三款繁星附魔。四、五階攻略帶入對應選項，既有結晶換算由實際附魔接手。 [桌面與手機驗收](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)
- 頭下群星的祝福依 Base Lv. 及所選鎧甲星團 Lv.3 試算。五階加上魂火或念想 Lv.5，依頭上、鎧甲、披肩精煉增加對應傷害。升級的腔棘魚卡片依頭飾精煉套用。

## 2026-12-23｜伊斯頭附魔與屬性克制

- 按繁星截圖補齊伊斯頭第 2 洞五款 Lv.3 祝福、第 3 洞四款心印和五款 Lv.5 虛幻刻印，以及第 4 洞恩典和幻象 Lv.3。代入精煉與評級，恩典的套裝條件可手動確認，古雲四、五階帶入已核對的原配附魔。
- 屬性克制石依目標屬性和等級套用命中倍率。裝備的指定屬性增傷由當前攻擊屬性決定，支援糖果及肯貝特轉屬。兩系面板式及六段式共用，地屬性排除萬紫千紅降火耐。 [Renewal 試算來源](https://github.com/rathena/rathena/blob/master/db/re/attr_fix.yml)

## 2026-12-23｜最終傷害的滲透與連擊倍率

- 物理與法系在面板式、六段式都會於最終傷害下方顯示滲透倍率、連擊倍率及兩者乘積。各值與當前公式套用的有效加成共用。

## 2026-12-23｜物理五階雙滲透石

- 物理五階競標頭上和頭中各配置物理滲透石 Lv.3，依目標 DEF 疊加到總加成。頭下爆擊連擊石預填 75 層，披肩物理連擊石預填 100 層。

## 2026-12-23｜法系與物理五階連擊層數

- 五階配裝預填爆擊連擊 75 層、魔法或物理連擊 100 層，套用後可逐顆修改並即時核算總加成。物理五階使用頭下與披肩安裝兩顆連擊石，背刺石移到頭上，屬性克制石保留於頭中。

## 2026-12-23｜滲透石疊加

- 物理／魔法滲透石各依對應傷害類型疊加。古雲法系五階兩顆魔法滲透石依同一個目標 MDEF 加總，例如 MDEF 129 時各 +28.8%，合計 +57.6%。

## 2026-12-23｜信仰頭第 4 洞與法系競標石頭

- 天地樹的信仰第 4 洞提供官方九條分支的最高等附魔，支援總加成與舊存檔。 [台版客戶端附魔表](https://github.com/z2911902/ROItemSearchApp/blob/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data/EnchantList.lua#L15938)
- 古雲法系五階競標依序套用兩顆魔法滲透石、爆擊連擊石、魔法連擊石 Lv.3。依玩家截圖新增全屬性魔法終傷石 Lv.3（#68588，終傷 +90%），法系四階恢復原配。
- 正反面裝備按部位以不同底色和側邊色條分組，同部位沿用相同顏色，展開時欄位仍在色塊內。

## 2026-12-23｜天地樹的信仰第 3 洞 Lv.10

- 依繁星試算需求提供七種 Lv.10 附魔，效果依台版客戶端道具說明。原存檔選用的低階附魔保留到改選。 [台版客戶端道具資料](https://github.com/z2911902/ROItemSearchApp/blob/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data/iteminfo_new.lua)

## 2026-12-23｜傷害區 UR2 Lv.3 石頭

- 依玩家道具截圖，以屬性克制、兩種滲透、兩種物理距離終傷、再次施放及三種連擊 Lv.3，取代舊的 UR2 選單項目。滲透按目標防禦，連擊按層數，再次施放另算期望傷害。推薦裝中已移除的石頭留空。

## 2026-12-23｜傷害區影子第 3 洞高級結晶

- 依玩家道具截圖新增九顆高級結晶。技能終傷、種族、體型、屬性依 D～S 為 2%、3%、4%、5%、6%。物理及魔法範圍為 15%。近距、遠距、技能傷害為 3%、3%、4%、7%、8%。同名結晶試算取最高，更新古雲五階推薦配裝。

## 2026-12-23｜推薦配裝石頭、影子洞位及 Google 存檔

- 推薦裝補上競標頭下、披肩及攻略指定的寵物石，顯示實際使用的爆傷與 C.RATE 係數。影子第 4 洞使用結晶石，第 3 洞顯示本件評級及繁星追加值的確認狀態。
- 傷害區加入 Google 登入及裝備、素質、收藏的手動儲存和載入。資料以登入帳號為範圍，儲存時核對雲端版本。獨立 PostgreSQL 測試已查驗既有收藏與帳號隔離。

## 2026-12-23｜推薦配裝的角色素質與面板加成

- 推薦配裝顯示目前加成，配點和技能素質欄旁顯示含加成結果。補入已核對的防具、卡片與次元武器數值，按精煉、評級及角色條件使用。自動面板 MATK 取用已知的武器基礎 MATK。 [台版公開客戶端資料](https://github.com/z2911902/ROItemSearchApp/tree/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data)

## 2026-12-23｜古雲十套推薦配裝與武器職業選單

- 傷害區可分物理、法系選擇一至五階，預覽並套用正面與影子裝備、附魔、卡片及對應配件，也可復原。武器涵蓋懺悔、神話、善惡、黯淡、次元，依所選職業的裝備限制列出型號。驗收覆蓋桌面、手機十套配裝、職業切換及存檔讀回。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-23｜JRO 輔助收藏併入通用

- 古代塔奧群、不祥烏龜、甦醒水晶龍、青冠龍與封印 MVP 組合 (2)、(3) 調整為通用。分類依獨立輔助效果判定。物理 30、法系 23、通用 139，7 項效果待補。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-23｜JRO 收藏用途與一鍵勾選

- JRO 收藏加入物理、法系、通用篩選及跨分頁快速勾選。爆擊、雙系增傷及生存能力歸通用。快速勾選保留原有選擇和雲端版本，缺少效果的資料待補。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-23｜裝備圖鑑連結與搭配卡選單

- 裝備能力長文移到裝備圖鑑查閱。卡片選單依目前配裝及卡片適用部位列出搭配，保留舊配裝原先選取的卡片。頭中、頭下暫停精煉評級，其他部位選 +20～+30 時預帶 SSS，可再選其他評級。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-23｜影子附魔與結晶傷害換算

- 影子六部位加入對應型號的台版附魔、自訂記錄，以及比照影子區的 Lv.1～10 結晶。抵抗結晶留在影子區。 [台版影子附魔資料](https://github.com/z2911902/ROItemSearchApp/tree/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data)
- 傷害與影子區共用結晶換算及兩種爆擊係數。已含百分比的手填面板值直接使用，加成百分比只換算從結晶新增的 P.ATK、S.MATK、C.RATE 平面值。伊斯及奧林套用已確認的 +20、+30 數值，星座之印依玩家指定觸發。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-23｜正面精煉評級、搭配卡與伊斯頭冠

- 正面精煉選單提供 +20～+30，評級提供 A／S／SS／SSS。A 起累計 D、C、B、A 各級能力。保留玩家原有低階設定至改選。凱薩各鎧甲 LT 的評級技能增傷依目前技能套用。 [台版凱薩 LT 裝備公告](https://ro.gnjoy.com.tw/notice/notice_view.aspx?id=216107)
- 裝備詳情列出已核對的搭配卡、搭配效果及選用卡片本身的能力。伊斯頭依戰士、遊俠、魔法師頭冠顯示公版能力，附魔待補。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-23｜正面裝備、卡片與配點 MATK

- 頭上、頭下、鎧甲及武器支援型號與附魔洞位選擇。所有正面部位新增卡片欄，已核對的直接數值、精煉或評級門檻計入總加成。採用公開客戶端的凱薩 LT 資料，繁星自訂和條件效果待確認。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)
- 修正法系套用角色配點後，空白 MATK 無法試算的情況。面板式及六段式可讀取配點衍生的素質 MATK，手填值仍可覆寫基礎值。 [Renewal 素質 MATK 公式](https://github.com/rathena/rathena/blob/e985006171d2eb320ee512a653f4c83aea3d81b6/src/map/status.cpp#L2571)

## 2026-12-23｜正反面裝備選單

- 正面依使用者清單提供頭上、衣服、武器、盾牌、披肩和鞋子選單，舊配裝名稱照原值讀回。背面影子武器改稱影子手套。詞條數值、寵物精煉及純粹 VIT 改用下拉選擇，精煉可切換到下一段數值。

## 2026-12-23｜Lv.285 角色素質計算機

- 收藏專區的角色素質計算機移到技能區，原頁保留連結。傷害區「技能倍率與角色素質」直接顯示共用的 Lv.1～285 配點，手填欄位可另外展開。有效配點可套用到技能倍率及傷害試算。四轉衍生面板依公開 Renewal 公式計算，物理六段沿用既有的 POW 基礎 ATK 項。 [rAthena 四轉面板](https://github.com/rathena/rathena/blob/e985006171d2eb320ee512a653f4c83aea3d81b6/src/map/status.cpp#L2637)

## 2026-12-23｜正面裝備詞條

- 頭中、頭下、鞋子、左右飾品及武器加入洗詞鑑定區的詞條和來源連結。武器第 1～4 詞沿用進階鑑定，手填第 5 詞 1～30%，與第 4 詞各自乘算。回歸驗收涵蓋非法輸入、兩種公式及重整還原。

## 2026-12-23｜影子華金詞條與收藏聯動

- 鎧甲、鞋子、耳環及墜子與洗詞鑑定區共用華金三詞。六件影子裝備可選 S、A、B、C、D、無。評級合計及華金件數帶入已勾選的相關收藏，保留既有收藏勾選及影子裝備名稱。回歸驗收覆蓋欄位、六段公式、跨分頁收藏及恢復配裝。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-23｜傷害區寵物裝備清單

- 以 `9ef2b90` 為基準，傷害區只列進階寵物神聖裝甲、進階寵物銀月項鍊及進階寵物夢境耳環，名稱後加上適用寵物。新配裝預設 +10、非常親密，裝備素質與終傷代入總加成。桌面與手機回歸涵蓋選單文字、物理與魔法終傷和舊配裝載入。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-23｜收藏專區轉蛋期數排序

- 紅利轉蛋 1～63 與 XR 轉蛋 1～36 各依期數升序。單獨篩選時各從 1 號開始，合併清單先列紅利系列。5 換 1 的關聯紅利及 XR 來源亦按各自期數排序。回歸驗收覆蓋各系列完整順序及合併清單換頁。 [PR #32](https://github.com/KuYun1986/StarRo-simulator/pull/32)

## 2026-12-23｜傷害區總加成與六段試算

- 以 `670770b` 為基準，新增總加成與所選項目明細。服飾及寵物詞條、已確認的符文和收藏加成可依傷害類型及條件代入。效果未核對的裝備、UR 石頭及觸發型加成列為待確認。
- 保留物理及魔法面板式，加入六段公式選項和各段數值。物理依使用者提供的正服公式，魔法依使用者提供的魔法傷害式拆段，以玩家輸入的素質、武器、精煉及卡裝 MATK 計算。魔法爆擊可選，繁星與正服差異待實測。 [正服物理來源](https://forum.gamer.com.tw/C.php?bsn=4212&snA=436396)

- 寵物鑑定連洗移除次數上限，改為命中目標或手動停止，模擬分批執行以維持前台操作。

- 反面裝新增蘭特克力斯、魔王夢羅克、絕望之神夢羅克及自訂名稱。可設定寵物等級 +0～+10、親密度和裝備精煉，依使用者截圖代入三件進階寵物裝備的已知素質和終傷。

## 2026-12-23｜寵物鑑定入口與免疫詞

- 以 `ca593a4` 為基準，修正新增寵物卡後的管理設定錯位。洗詞鑑定區改以固定選擇器對應各卡，寵物鑑定獨立登錄並提供直達入口。保留武器指定晶片的設定與流程，舊後台設定可自動顯示寵物鑑定。
- 寵物鑑定新增「洗到免疫詞」及三種免疫詞和任一免疫詞的單次機率、期望次數。Chrome 桌面與手機驗證涵蓋舊配置、武器晶片獨立操作、免疫詞命中和連洗上限。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-23｜傷害區服飾詞條

- 以 `7494de0` 為基準，移除傷害區的裝備百科捷徑。反面以競標頭上、競標頭中、競標頭下和競標披肩為固定名稱，各提供五個詞條及獨立數值設定。前三詞共用競標針與後台詞池，包括第 3 詞的兩個特殊詞。第 4 詞提供四種 5～25% 終傷，第 5 詞提供十二種 UR 服飾魔法書及對應百分比、秒數或固定效果。Chromium 回歸涵蓋詞池覆寫、數值界線及重整還原。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

- 反面裝加入 16 件寵物裝備及三個詞條。洗詞鑑定區依使用者提供的三組遊戲畫面，加入寵物裝備洗詞。第 1 詞必定出現，第 2 詞為 51%，第 3 詞須先出現第 2 詞，再按 11% 判定。支援洗一次、連洗上限及勾選詞條停止，數值區間以等機率試算。四件競標服飾和寵物裝備各加一個 UR 石頭選單，沿用已登錄的 16 種品項。桌面與手機驗收涵蓋詞條和 UR 石頭重整還原。

## 2026-12-23｜傷害區裝備、符文與收藏套用

- 以 `199ff6e` 為基準，裝備查詢改開站內收藏專區的裝備百科。新增正面護身符、最高 +30 精煉與 SSS 評級，移除正反面裝加成欄。
- 符文石碑資料改由主頁和傷害區共用。背面支援樂園、祝福、UR、極限塔套組複選及每套 +1～+15，保留原有效果說明。
- 傷害區依收藏專區勾選代入對應的直接能力，提供獨立開關、能力摘要及跨分頁更新。減傷選項依使用者提供的選單，包含地獄副本 99.93% 及極小係數。四轉職業按參考職業對應更新為原創像素插畫。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-23｜傷害區

- 以 `7229491` 為基準，在技能區左側加入傷害試算。正反面裝支援手填名稱與加成，依所選技能顯示職業人物。沿用技能倍率，分別試算物理、法系傷害與套用目標減傷後的結果。 [裝備查詢參考](https://z2911902.github.io/ROItemSearchApp/web/)

## 2026-12-23｜怪物圖片與導覽入口

- 以 `1ddc16c` 為基準，於技能區右側加入怪物圖鑑入口。清單與詳情依怪物編號引用 Divine Pride 圖片，延後載入清單縮圖並保留缺圖提示。瀏覽器驗收涵蓋手機與桌面入口順序、圖片載入及缺圖。 [Divine Pride](https://www.divine-pride.net/)

## 2026-12-23｜怪物圖鑑

- 以 `094114c` 為基準，新增收藏專區的怪物圖鑑。Renewal 2,675 筆與 Pre-Renewal 1,004 筆可分開搜尋，提供五種篩選、雙向掉落物搜尋及可分享的單筆詳情。顯示公開基礎機率，區分一般、MVP 與地圖限定掉落。 [資料來源與授權](data/monsters/README.md)

## 2026-12-21｜冰刃斬與毀滅彗星倍率試算

- 以 `3183708` 為基準，交叉核對冰刃斬（5237）公開公式。兩份資料的 SPL 項同為 ×5，rAthena 的 Lv.5 基礎值與舊站的 5,200%／7,100% 一致，RO Calculator 分別為 5,150%／7,050%。冰刃斬採 rAthena 基礎值及等級修正。毀滅彗星兩份資料在 Lv.5 均為 6,000% 再作等級修正。頁面標示本服原始倍率待實測，支援手填。 [rAthena 冰刃斬](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/src/map/skills/mage/frozenslash.cpp#L15) · [rAthena 彗星](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/src/map/skills/mage/comet.cpp#L20) · [等級修正](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/src/config/const.hpp#L93) · [RO Calculator](https://github.com/Landgris/ROCalculator/blob/b70700e2f44511e4e706db5311c4cf9095f78cf4/data/skills.json)

## 2026-12-21｜技能區角色素質欄位

- 以 `404999b` 為基準，將 Base Lv.、POW、SPL、CON、STR、INT 集中在各職業共用的角色素質區。切換技能時保留輸入，當前技能公式採用的欄位參與驗證與計算。瀏覽器回歸涵蓋 19 組職業、素質換算及手動倍率。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)
- 依使用者確認，冰刃斬會受 SPL 影響、毀滅彗星會受 Base Lv. 影響。頁面將本服係數標為待確認，列出舊版參考值並支援手動輸入。

## 2026-12-21｜技能區全技能最終傷害

- 以 `6b575c3` 為基準，將技能區欄位改名為「全技能最終傷害（%）」，在倍率說明下方加入物理與法系傷害公式。已記載的加成提示刪除「截圖」兩字，頁尾移除舊版試算說明及連結。瀏覽器回歸驗證公式文字、新欄名與試算結果。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-21｜深淵墳場倍率對照

- 以 `afb9ce3` 為基準，移除深淵墜落誤套的萬丈深淵公式。深淵墳場依繁星技能說明顯示基礎項，Base Lv. 與 SPL 的完整係數標為待確認。套用 +170% 平衡加成時，使用玩家輸入的完整原始倍率。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-21｜繁星技能平衡截圖核對

- 以 `96a91c8` 為基準，依使用者提供的本服截圖確認 94 個技能選項的加成。天晨一月修正為 +376%，深淵墳場依使用者確認對應深淵墜落 +170%。頁面標示截圖所載加成及未列加成的暫估值。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-21｜技能區預設值與天龍氣息倍率說明

- 以 `3fc903b` 為基準，技能區 Base Lv. 預設 285、POW 預設 1,000，玩家可改值。天龍氣息即時顯示最大 HP、SP 對原始倍率的貢獻，沿用舊版公式。桌面與手機回歸涵蓋兩種模式、預設值及手動輸入。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-21｜獨立技能區

- 以 `45986db` 為基準，從舊版 `d12df43d` 取回技能原始公式與繁星技能平衡表，新增獨立技能區，入口位於全站導覽的影子區旁。桌面與手機回歸涵蓋天龍氣息、忍者前置技能、魔力巔峰、武器自創額外與自訂倍率。 [舊版資料](https://github.com/KuYun1986/StarRo-simulator/blob/d12df43d8f55a12b699127dcdd985e6b60580feb/shadow.html#L1258) · [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-17｜後台對比與每日禮編輯

- 以 `24e204a` 為基準，深色後台摺疊標題改用亮色文字。現金區後台可以新增、刪除或修改每日禮階段、品項、數量、整筆紅利價值及推薦。前台套用後台清單，個人清單可選擇恢復為後台清單。
- 後台儲存共用驗證，導覽與功能設定隨同一筆儲存發布。Chromium 回歸涵蓋清單編輯、驗證、估價與本機清單保護。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-16｜隨機服飾書均價與物價表操作

- 以 `66b5bc7` 為基準，UR 隨機服飾魔法書盒以目前書價及紅利比值換算均價，更新物價表、累儲獎勵與總值。服飾書支援本機儲存及恢復後台預設。
- 物價表可搜尋名稱及編號，手機優先顯示道具和台價。後台物價列可直接移至指定位置。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-16｜UR2 寶石排序

- 以 `89d4ab5` 為基準，UR(2)寶石箱子共用現金區價格排序和自訂順序。後台可上下移並儲存次序。個人價格按寶石名稱保存，可還原目前預設價格。桌面與手機驗收涵蓋均價、排序、重整及還原。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-15｜現金區依價格排序

- 以 `a888b65` 為基準，物價表與累儲固定／多選一獎勵預設依台幣估值由高到低，可切換後台自訂順序。後台可上移、下移物價表和每階獎勵。
- 保存本機比值及以道具識別的價格覆寫。恢復預設會重新載入目前的預設資料。前台重排保留既有多選一選擇。[UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-15｜累儲多選一紅利估值

- 以 `2eda7a3` 為基準，累儲固定及多選一紅利共用目前紅利比值，預設 1T ＝ 1.7 紅利。多選一的估值會納入最高價推薦、本階總價及解鎖獎勵估值。變更選項時保持階段展開。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-15｜現金區累儲狀態對比

- 以 `20145fe` 為基準，累儲階段使用有文字的深綠、淺琥珀和白底灰框標籤。依目前金額及預計補儲區分已儲值與預計達成，保留下一階提示。驗收涵蓋桌面、手機及展開獎勵的文字對比。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)
- 將單筆儲值公式、試算及比例表放在第一區，累計儲值道具移到第二區。

## 2026-12-13｜獎池分級與已登錄來源連結

- 以 `df79402` 為基準，獎池明細按獎級分區，SSS 排在 SS 前。同一獎級保留既有順序。桌面雙欄，手機單欄。
- 裝備與收藏需求的已登錄來源可依對應的獎池編號直開明細。回歸涵蓋清澈轉蛋及兩期 XR、獎級順序及手機／桌面排版。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-13｜逐項核對目標與獎池捷徑

- 以 `15b8510` 為基準，依道具 ID 比對十項目標的普通獎池及波士資料。九項的投入、用量、順序標待確認，保留同池道具線索。依玩家修正，能量石只能由轉蛋取得，排除加工與兌換試算。
- 轉蛋來源以獎池編號直開獎品明細，支援普通、紅利與 XR。驗收涵蓋核對欄位、限定轉蛋的目標及指定獎池捷徑。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-13｜顯示逐階兌換試算

- 以 `ed0ce29` 為基準，顯示生體研究頭飾箱、思念者斗篷及影子猛瑪箱的編號與兌換順序。選擇已確認目標後，直接顯示各階投入、產出、兌換次數及庫存缺口。
- 桌面與手機回歸涵蓋 25 箱完整路線、混合庫存缺 1 箱及中間庫存足夠時跳過上階。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)

## 2026-12-13｜簡化普通轉蛋入口

- 以 `fd69e4d` 為基準，移除重複的「所有普通轉蛋」按鈕。「🥚普通轉蛋」直接開啟清單，下方仍可切換「依獎品」與「5 換 1」。桌面及手機回歸涵蓋獎池入口與檢視切換。 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)
- 5 換 1 的製作路線預設收合，顯示筆數，展開後可逐項查看。

## 2026-12-13｜轉蛋圖片與目標材料核對

- 以 `2a57312` 為基準，轉蛋道具分類改為「🥚普通轉蛋」及「🔴紅利轉蛋與XR」。加入 63 池紅利轉蛋，以原獎池編號顯示圖鑑封面，並按每池原始獎品名稱及道具 ID 查詢。
- 逐一核對圖鑑的 379 張轉蛋封面及十項目標材料的實際獎池。支援目標產物自填配方，未確認的波士兌換條件繼續標示待核對。 [圖鑑](https://ro-collectitem-yuno.netlify.app/)

## 2026-12-13｜轉蛋道具改名與已確認兌換階梯

- 以 `5c8a828` 為基準，5 個生體研究頭飾箱可換 1 件思念者斗篷，5 件思念者斗篷可換 1 個影子猛瑪箱。目標可直接選兩個階段，逐段使用庫存，並計算需要的兌換次數。
- 收藏專區入口改名「轉蛋道具」。核對 [圖鑑](https://ro-collectitem-yuno.netlify.app/) 的普通轉蛋及紅利 XR，提供 280 池普通獎池、36 池紅利 XR 的編號、獎級與獎品，並連結試算中的關聯獎池。
- 新增 24／25 箱邊界、混合庫存、紅利 XR 明細及手機／桌面回歸。正式站檔案與測試以 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml) 為準。

## 2026-12-13｜5 換 1 製作路線與波士副本兌換表

- 以 `4935062` 為基準，先選目標與數量，再按現有庫存比較 18 種投入道具的可製作量、餘數、缺料與製作順序。有材料可完成時，製作批次最少者排在最前。
- 新增本機庫存、多層配方、同名材料合計、批次取整和循環檢查。收錄本次提供的波士箱、R001 獎品、思念者斗篷／影子猛瑪箱、席琳基米以及普通轉蛋來源。死亡女巫寶箱依提供資料排除 1 洞封印的鎖鏈。
- 新增共用庫存、多層配方、數量邊界、換目標及暫缺材料的回歸。測試與公網檔案驗證依 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)。

## 2026-12-13｜轉蛋獎級與 5 換 1

- 以 `4a73116` 為基準，轉蛋查詢列出既有索引的 278 個普通獎池，支援按原始獎級篩選並查閱各池獎品。保留既有管理員自訂商城轉蛋。
- 依本次提供的頭飾、寶箱、席琳基米掉落與目標材料新增 5:1 試算，支援自訂目標及餘數，並修正淺色主題的試算欄位對比。
- Node 單元、Chromium 桌面／手機、展開試算對比及公網檔案驗證依 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml)。

## 2026-12-10｜收藏同步、資料稽核與模擬回歸

- 從 `fc1f9a3` 維護。新增完成率、本站原始 XLSX 勾選還原及備份識別碼檢查。普通與 JRO 各用獨立分頁，全部結果仍可依收藏分類篩選。
- 雲端保存加入版本條件及首次建立碰撞保護。登出在本機會話生效，並嘗試先保存已排程的進度。新增兩裝置衝突與重新登入回歸。
- 快取圖鑑與 LT 原裝備索引，切換分頁時略過其他分類搜尋。華金理論機率與期望成本使用模擬所用的階段機率。用假亂數驗競標針詞序與兩種華金，以本機設定驗代敲材料、P／紅換算與剪貼簿。
- 修復影子區切換 PATK／SMATK 時呼叫已移除圖表函式，恢復欄位顯示及配裝試算更新。
- 掃描維護基準 `origin/main` 歷史，公開前端移除未使用的管理員電郵欄位，新安裝 SQL 改用管理員 Auth UUID。正式 policy 仍以既有 Auth 電郵 claim 授權。
- 發布驗證使用 [UI Acceptance](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml) 與 [GitHub Pages 部署紀錄](https://github.com/KuYun1986/StarRo-simulator/deployments/github-pages)。道具疑義與價格差異見 PROJECT_STATUS.md、TODO.md。

## 2026-08-18～09-07｜網站建立與各模擬頁
- Git 歷史自 2026-08-18 起（Create index.html，81e01cfdf）；首頁、精煉/評級、裝備、收藏、洗詞鑑定、附魔、shadow、GAME/CASH 等功能迭代。早期大量 Update *.html 提交，具體改動以 diff 驗證，不從檔名推斷公式。
- 歷史產品需求：繁星精煉、SSS 評級、+20→+30 模擬與成本/機率參考；保留當時遊戲規則及試算，不宣稱伺服器實際機率。

## 2026-09-08～10-25｜導覽、管理後台與資料校正
- 2026-09-08 歷史要求：移除精簡版及隱藏遊戲/百家樂，SPATK→SMATK，未知 XR→待確認，期望值兩位小數，統一導覽；兩種華金一條龍移入洗詞鑑定區，移除獨立洗詞區。曾發現競標針入口消失，後續以現行程式核實。
- Supabase 後台與 GAME/CASH 設定、管理權限、連線診斷逐步加入；原有資料與管理配置保留。XR27–33 資料修正（f278117da）；符石成本設定遷移修正（b6601ad5c）。
- 獨立 StarRo-lite 活動專案不應與本模擬器混合。

## 2026-11-05～23｜雲端收藏與費用試算
- Google OAuth + 個人收藏雲端同步（899d33953）：未登入本機儲存、登入後跨裝置資料、衝突處理；需 Google provider 與 collection_progress RLS 實際配置。
- PR #1（11/15）：代敲／代評可複製純文字材料清單；11/17 Bios talisman PT 星級材料參考（c534c7d08）；PR #2（11/23）：總計順序 +20 → S → SS，保留原費用/材料及公式。
- 歷史個別裝備試算價格與材料不是全站預設，需依明確報價和當前配置區分。

## 2026-11-24～25｜統一百科、收藏與驗收
- 導覽、統一前台/後台響應式設計（ea1755cb5）、收藏/gacha CRUD 和照片管理（8a0d621f7）、任意搜尋及外部資料來源（04ca4557b），多選篩選、gacha/UR/XR 標籤標準化。
- 公開參考 item ID、圖示、來源、TWRO 官方效果；精確 LT 家族比對、繼承原始轉蛋來源（7f3536fc1），未驗證資料標註，逐項來源註記。
- 整合收藏模擬、來源及條件效果，特殊收藏容量 800、統一收藏專區並退役獨立模擬（bb1b8dfda）；Google 登入提醒、明確篩選全選/取消、真實 XLSX、JSON 備份/還原、flush pending saves 與保護還原（d071e85af、397b7ab6f、91c86c74c）。OAuth 與 RLS readiness 診斷；曾出現 provider 未啟用及 table 缺少，不能由一般 CI 推定正式已修復。
- 移除傷害測試、卡片分解模擬、首頁宣傳 banner；柔和背景與 WCAG AA 桌面手機驗收，強制 contrast audit（a3bf4a81f），導覽與舊頁相容。

## 2026-12-05～09｜資料驗證與無障礙
- JRO 特殊收藏預設（bb8288dc2、6eaab116e）；校正 JRO 名稱與來源、星座印圖示/選箱來源與拆解碎片、XR 裝備匹配與 THRO 浮空太極玉 LT 要求；16 項寵物裝備製作地繁星城 259,217（faa8758d1）；JRO 卡冊來源（af32eba0b、4f9bd002d）。具體道具分類看現行 catalog/collection data，不能用未登錄名稱猜測。
- 12/09 Codex 修復收藏控制可存取性與手機符文文字對比（1d19ab2c2）；Actions 48265081659 SUCCESS。Codex 回報 32 unit、19 browser scenarios、36 contrast scans；實際 CI 結果以日誌為準。正式 Google 登入和個人雲端資料未在此次建檔實測。
- 12/09 建立永久開發紀錄，僅四份文件。

## 已取消或被替代
舊獨立收藏模擬入口、傷害測試、卡片分解模擬、隱藏遊戲/百家樂、精簡版、獨立洗詞區、首頁促銷 banner；普通收藏不是預設。保留歷史不等於恢復功能。

## 完整 Git 提交索引（建檔前 669 筆）
範圍 2026-08-18～2026-12-09；從 main 基準 1d19ab2c2b49a4a18b55baecb5d7d9b73bc21b2b 逐頁查到末頁。可能含秘密或識別資訊的標題省略；原始 diff 可用 `git show <sha>` 或 [GitHub commits](https://github.com/KuYun1986/StarRo-simulator/commits/main/) 查詢。歷史對話只納入已知產品需求，未保存的資訊不杜撰。

- 2026-08-18 `81e01cfdf3` Create index.html
- 2026-08-18 `a061504782` Update index.html
- 2026-08-18 `e3fb869933` Update index.html
- 2026-08-18 `440efe8dbc` Update index.html
- 2026-08-18 `b827a6bc27` Update index.html
- 2026-08-18 `d6765a39d4` Update index.html
- 2026-08-18 `e71fab99ae` Update index.html
- 2026-08-18 `dc413a15f3` Update index.html
- 2026-08-18 `e859becc0c` Update index.html
- 2026-08-18 `73baca3a56` Update index.html
- 2026-08-18 `9a7cb44d04` Update index.html
- 2026-08-18 `670948acd5` Update index.html
- 2026-08-18 `0fbd87bbbf` Update index.html
- 2026-08-18 `5b446c7d6b` Update index.html
- 2026-08-18 `6f500a19e9` Update index.html
- 2026-08-18 `04a955faa7` Update index.html
- 2026-08-18 `e3dcc1c92e` Update index.html
- 2026-08-18 `797c938912` Update index.html
- 2026-08-18 `3be951e346` Update index.html
- 2026-08-18 `a6789fa1b8` Update index.html
- 2026-08-18 `76090ea926` Update index.html
- 2026-08-18 `3af62ba235` Update index.html
- 2026-08-18 `c2baaee229` Update index.html
- 2026-08-18 `5792d8e74c` Update index.html
- 2026-08-18 `765f1f0ab5` Update index.html
- 2026-08-18 `e7e03ef555` Update index.html
- 2026-08-18 `67e66e4c9d` Update preview image
- 2026-08-18 `5b3c46bda1` Update index.html
- 2026-08-18 `d15afa291e` Update index.html
- 2026-08-18 `f9e9d07ab4` Update index.html
- 2026-08-18 `848da9c14a` Update index.html
- 2026-08-18 `5a28c0f823` Update index.html
- 2026-08-18 `947c8a0c42` Update index.html
- 2026-08-18 `c079a2202c` Update index.html
- 2026-08-18 `c3f74fa298` Update index.html
- 2026-08-18 `f17d63cad8` Update index.html
- 2026-08-18 `27dba9cfef` Update index.html
- 2026-08-18 `4be9d23440` Update index.html
- 2026-08-18 `12e40e738a` Update index.html
- 2026-08-18 `50cde3a06b` Update index.html
- 2026-08-18 `2a911fa91d` Update index.html
- 2026-08-18 `7899ab1d5a` Update index.html
- 2026-08-18 `7e68e9af7c` Update index.html
- 2026-08-18 `7967c9a27f` Update index.html
- 2026-08-18 `63db1c3c0f` Update index.html
- 2026-08-18 `e816e7d4b6` Update index.html
- 2026-08-18 `8cbd00786e` Update index.html
- 2026-08-19 `47d7b63fc9` Update index.html
- 2026-08-19 `89441b9a2a` Update index.html
- 2026-08-19 `25359126c8` Update index.html
- 2026-08-19 `c60ee4a79d` Update index.html
- 2026-08-19 `2e4a11080e` Update index.html
- 2026-08-20 `331481fc0b` Update index.html
- 2026-08-20 `099f83e912` Update index.html
- 2026-08-20 `a78009bcb9` Update index.html
- 2026-08-20 `5b32c47904` Update index.html
- 2026-08-20 `63d9ad6963` Update index.html
- 2026-08-20 `d65cddab22` Update index.html
- 2026-08-20 `c31c34c4c1` Update index.html
- 2026-08-20 `34575f793d` 新增遊戲區分頁
- 2026-08-20 `854d8b644e` Update game.html
- 2026-08-21 `a6652f6897` Update game.html
- 2026-08-21 `a47cee3646` Update index.html
- 2026-08-21 `657c2a8835` Update game.html
- 2026-08-21 `a52dc4d8cd` Update game.html
- 2026-08-21 `01cc196d85` Update game.html
- 2026-08-22 `eaed94bb0f` Update index.html
- 2026-08-22 `98b190676e` Create enchant.html
- 2026-08-22 `a07b724c28` Update index.html
- 2026-08-22 `7953f6a546` Create identify.html
- 2026-08-22 `059ac56523` Update enchant.html
- 2026-08-22 `110fcf34d4` Update index.html
- 2026-08-22 `726aa37177` Update identify.html
- 2026-08-22 `18d563d10e` Update enchant.html
- 2026-08-22 `aa00183b7a` Update index.html
- 2026-08-22 `fd885883e9` Update identify.html
- 2026-08-22 `cc95b0dc13` Update enchant.html
- 2026-08-22 `74715e233c` Update index.html
- 2026-08-22 `48c4b7a3fa` Update identify.html
- 2026-08-22 `c3a765b456` Update identify.html
- 2026-08-22 `b424038b56` Update index.html
- 2026-08-22 `a6d44668b2` Create wash.html
- 2026-08-22 `9b626ffc20` Update index.html
- 2026-08-22 `1552615da3` Update wash.html
- 2026-08-22 `c861316aa1` Update wash.html
- 2026-08-22 `5bcdb01d9d` Update wash.html
- 2026-08-25 `6bc59bded1` Update index.html
- 2026-08-25 `47354573f4` Update index.html
- 2026-08-25 `a9e52c5d88` Update index.html
- 2026-08-25 `b3d31d5a4f` Update index.html
- 2026-08-25 `7d7fae1f70` Update index.html
- 2026-08-25 `6864f88b85` Update index.html
- 2026-08-25 `7411790c63` Update index.html
- 2026-08-25 `d0e6749cfd` Update index.html
- 2026-08-25 `78e6d4478a` Update index.html
- 2026-08-25 `b985c00cc4` Update index.html
- 2026-08-25 `daa2a1bfcc` Update index.html
- 2026-08-25 `263a0f8a5b` Update index.html
- 2026-08-26 `9ac291cf50` Update index.html
- 2026-08-26 `2d474926e8` Update index.html
- 2026-08-26 `e0b77621b5` Update index.html
- 2026-08-26 `d3e8695736` Update index.html
- 2026-08-26 `58f4276352` Update index.html
- 2026-08-26 `43c9ef3720` Update index.html
- 2026-08-27 `c2e1bd4ed5` Update index.html
- 2026-08-27 `4bb049f557` Update index.html
- 2026-08-29 `fe611f9194` Create collection.html
- 2026-08-29 `7cf7f60f32` Update enchant.html
- 2026-08-29 `8403c967d2` Update game.html
- 2026-08-29 `42a972a067` Update identify.html
- 2026-08-29 `17a02fcb69` Update index.html
- 2026-08-29 `139ec84cfb` Update wash.html
- 2026-08-29 `6226935702` Update collection.html
- 2026-08-29 `9cbdad8418` Update collection.html
- 2026-08-29 `21b9584b1b` Update collection.html
- 2026-08-29 `1fe8126074` Update collection.html
- 2026-08-29 `d8836cb4bf` Update collection.html
- 2026-08-29 `6d1b755c4f` Update collection.html
- 2026-08-29 `1969916b17` Update collection.html
- 2026-08-29 `2a977f52a2` Update collection.html
- 2026-08-29 `25b4306bda` Update collection.html
- 2026-08-29 `9b2367bf51` Update collection.html
- 2026-08-29 `b51cfda3bc` Update collection.html
- 2026-08-29 `b1de542495` Update collection.html
- 2026-08-29 `b342edd35a` Update collection.html
- 2026-08-29 `65019ed5f8` Update collection.html
- 2026-08-29 `d856965b98` Update collection.html
- 2026-08-29 `c3c6fb95fe` Update collection.html
- 2026-08-29 `5c3ff9e9e9` Update collection.html
- 2026-08-30 `c475f74ae4` Update index.html
- 2026-08-30 `6e265b8fac` Update index.html
- 2026-08-31 `03416aeac0` Update index.html
- 2026-08-31 `c04ef210f8` Update index.html
- 2026-08-31 `fbff097ffa` Update index.html
- 2026-08-31 `1dc39432eb` Update index.html
- 2026-08-31 `55f5f22fc7` Create equipment.html
- 2026-08-31 `db1aff0e27` Update index.html
- 2026-08-31 `c72c343877` Update index.html
- 2026-08-31 `c56f6dfa2e` Update equipment.html
- 2026-08-31 `1530779835` Update equipment.html
- 2026-08-31 `75e0996749` Update equipment.html
- 2026-08-31 `5c88c0d0f1` Update equipment.html
- 2026-08-31 `5c06ebde9c` Update equipment.html
- 2026-08-31 `68cf7383ac` Update equipment.html
- 2026-08-31 `b582fc3cdb` Update equipment.html
- 2026-08-31 `c43d0fa366` Update equipment.html
- 2026-08-31 `d12eb1d39b` Update equipment.html
- 2026-08-31 `f9e822f5aa` Update equipment.html
- 2026-08-31 `fedfaa52a7` Update equipment.html
- 2026-08-31 `d922f0cf5f` Create shadow.html
- 2026-08-31 `0bab07a978` Update equipment.html
- 2026-08-31 `3187c2cde1` Update shadow.html
- 2026-08-31 `2b64f216aa` Update shadow.html
- 2026-08-31 `bc83bc382f` Update shadow.html
- 2026-08-31 `e1b6f84767` Update index.html
- 2026-08-31 `84d7c2bfc1` Update shadow.html
- 2026-08-31 `7ac56de6f0` Update shadow.html
- 2026-08-31 `efe4cbf003` Update shadow.html
- 2026-08-31 `92dd5886cc` Update shadow.html
- 2026-08-31 `a34c37cedf` Update shadow.html
- 2026-08-31 `3535f6f99f` Update shadow.html
- 2026-08-31 `c26e7ab3d7` Update shadow.html
- 2026-09-01 `83411e6a6f` Update shadow.html
- 2026-09-01 `c0deffc4f8` Update shadow.html
- 2026-09-01 `d44d1a9158` Update shadow.html
- 2026-09-01 `c9cee3ee3f` Update shadow.html
- 2026-09-01 `2dfce6146a` Update shadow.html
- 2026-09-01 `7f746e3597` Update shadow.html
- 2026-09-01 `9ea7fbc865` Update shadow.html
- 2026-09-01 `05a03a22ac` Update shadow.html
- 2026-09-02 `3c043abc18` Update shadow.html
- 2026-09-02 `785e43285f` Update shadow.html
- 2026-09-02 `7912d5c873` Update collection.html
- 2026-09-02 `06bbf69a12` Update enchant.html
- 2026-09-02 `2f5cdb9e9a` Update equipment.html
- 2026-09-02 `1d96dfc4f3` Update game.html
- 2026-09-02 `c6825c908a` Update identify.html
- 2026-09-02 `0fd1808546` Update index.html
- 2026-09-02 `a81db6709f` Update wash.html
- 2026-09-02 `1898603fcf` Update shadow.html
- 2026-09-02 `c15c3a1509` Update shadow.html
- 2026-09-02 `1f9f347796` Update shadow.html
- 2026-09-02 `960e281d53` Update shadow.html
- 2026-09-02 `0509e819b1` Update shadow.html
- 2026-09-02 `221493f0ca` Update shadow.html
- 2026-09-02 `129ba4f9cc` Update shadow.html
- 2026-09-02 `2bb26a3f19` Update shadow.html
- 2026-09-02 `3c802c444e` Update shadow.html
- 2026-09-02 `f00ad53e9f` Update shadow.html
- 2026-09-02 `ad7fc313d4` Update shadow.html
- 2026-09-02 `76b32588bc` Update shadow.html
- 2026-09-02 `5526c29d89` Update index.html
- 2026-09-02 `723499f475` Update enchant.html
- 2026-09-02 `fe50ac0fef` Update equipment.html
- 2026-09-02 `a241ff9907` Update identify.html
- 2026-09-02 `897f773e2a` Update index.html
- 2026-09-02 `bf44ac7268` Update collection.html
- 2026-09-02 `86c5c4f0d3` Update enchant.html
- 2026-09-02 `ba4809e31c` Update equipment.html
- 2026-09-02 `6faf09e315` Update game.html
- 2026-09-02 `6242b8d3e7` Update identify.html
- 2026-09-02 `81e53e26bf` Update index.html
- 2026-09-02 `448955efb0` Update wash.html
- 2026-09-02 `82b861671f` Update shadow.html
- 2026-09-02 `fc960bb6a8` Update shadow.html
- 2026-09-02 `7cd8acdacb` Update shadow.html
- 2026-09-03 `fdee3dad28` Update shadow.html
- 2026-09-03 `3f5fee5b41` Update shadow.html
- 2026-09-03 `d0200dd425` Update shadow.html
- 2026-09-03 `14b109e5c9` Update shadow.html
- 2026-09-03 `00e9854105` Update shadow.html
- 2026-09-03 `3e56201941` Update shadow.html
- 2026-09-03 `ee3696658a` Update shadow.html
- 2026-09-03 `5c3e957288` Update shadow.html
- 2026-09-03 `4a31ea03d0` Update equipment.html
- 2026-09-03 `0077c9664d` Update equipment.html
- 2026-09-03 `ec57e73372` Update equipment.html
- 2026-09-03 `574edb33dd` Update equipment.html
- 2026-09-03 `766300a156` Update equipment.html
- 2026-09-03 `9c28f3cc3e` Update equipment.html
- 2026-09-04 `e2645feb5d` Update enchant.html
- 2026-09-04 `e84b040d18` Update enchant.html
- 2026-09-04 `289430ffca` Update enchant.html
- 2026-09-05 `9741896b69` Update collection.html
- 2026-09-06 `f51b578bb5` Update collection.html
- 2026-09-06 `1c30252d5e` Update collection.html
- 2026-09-06 `1f150c1379` Update collection.html
- 2026-09-06 `0af98363ec` Update collection.html
- 2026-09-06 `6a70b47d42` Update collection.html
- 2026-09-06 `b2e47fd2e4` Create recharge.html
- 2026-09-06 `5b7f478a83` Update index.html
- 2026-09-06 `e4289ce432` Update recharge.html
- 2026-09-06 `06feb07236` Update recharge.html
- 2026-09-06 `c70f953dad` Update recharge.html
- 2026-09-06 `8b74920534` Update recharge.html
- 2026-09-06 `e0f015f2ee` Update recharge.html
- 2026-09-06 `3b2c6931f6` Update recharge.html
- 2026-09-07 `cc05a7277f` Update collection.html
- 2026-09-07 `8e96482b38` Update recharge.html
- 2026-09-07 `2ccac3ceb6` Update enchant.html
- 2026-09-07 `48c402644b` Update recharge.html
- 2026-09-07 `c312d46a73` Update recharge.html
- 2026-09-07 `2ce2825597` Delete recharge.html
- 2026-09-07 `bd35fea2cb` Create CASH.html
- 2026-09-07 `fcf07e9ec0` Update collection.html
- 2026-09-07 `365e9a053b` Update index.html
- 2026-09-07 `d7b3c987d7` Update CASH.html
- 2026-09-08 `4c85d903cb` Update CASH.html
- 2026-09-08 `ba687fed9e` Update collection.html
- 2026-09-08 `6716b00c40` Update enchant.html
- 2026-09-08 `da9946f541` Update equipment.html
- 2026-09-08 `10c0c8abb5` Update game.html
- 2026-09-08 `a5517eea55` Update identify.html
- 2026-09-08 `01e0a7e039` Update index.html
- 2026-09-08 `41fa4ccfd2` Update shadow.html
- 2026-09-08 `797bad98af` Update wash.html
- 2026-09-08 `ba216b51e3` Delete wash.html
- 2026-09-08 `14490c876d` Update shadow.html
- 2026-09-08 `ecacbfb090` Update index.html
- 2026-09-08 `d5f4699a76` Update identify.html
- 2026-09-08 `5b6b50b867` Update game.html
- 2026-09-08 `4257ead930` Update equipment.html
- 2026-09-08 `118f5533e6` Update CASH.html
- 2026-09-08 `5de81824be` Update enchant.html
- 2026-09-08 `c97c1522f2` Update collection.html
- 2026-09-08 `ffc1437636` Update identify.html
- 2026-09-08 `7f638068ee` Update enchant.html
- 2026-09-08 `ff27192444` Update identify.html
- 2026-09-08 `b122303e69` admin
- 2026-09-08 `f9aec8b298` admin
- 2026-09-08 `81727b0312` fix
- 2026-09-08 `44f0c8b2ee` AD
- 2026-09-08 `f2e760434d` Update supabase-config.js
- 2026-09-09 `f08ae9c156` SH
- 2026-09-09 `88f72489f8` B
- 2026-09-09 `4d9bfc8e91` Update ro-front-theme.js
- 2026-09-09 `65bfbccc8f` back
- 2026-09-09 `4b1a74a9b4` fu
- 2026-09-09 `0a3d4ef149` Update collection.html
- 2026-09-09 `afbed3f2c5` back
- 2026-09-09 `f1a1feb83d` CAS
- 2026-09-09 `022503f3c8` Update CASH.html
- 2026-09-10 `14656bef24` Update collection.html
- 2026-09-12 `66790dc7b5` Update equipment.html
- 2026-09-12 `b80da536c5` Update equipment.html
- 2026-09-14 `f225863389` Update collection.html
- 2026-09-14 `60d014bee1` Update equipment.html
- 2026-09-14 `ec18079c74` Update equipment.html
- 2026-09-14 `a85dcbe4a9` Update collection.html
- 2026-09-14 `546eab6c40` Update collection.html
- 2026-09-14 `41ae0c6122` Update collection.html
- 2026-09-14 `0836dfe32d` Update collection.html
- 2026-09-14 `ee3d91ccd4` fix
- 2026-09-14 `62e53870d7` fix
- 2026-09-20 `fe4b2cfcc6` fix
- 2026-10-06 `7e2274165d` Update equipment.html
- 2026-10-06 `c4a97d9b60` Update equipment.html
- 2026-10-06 `ad5e44f87e` Update equipment.html
- 2026-10-06 `e7a59734ad` Update equipment.html
- 2026-10-10 `da9bfb0907` Update index.html
- 2026-10-16 `05fc57f7ad` Update index.html
- 2026-10-16 `123a23b6d5` Update index.html
- 2026-10-16 `47bfa22c07` Update index.html
- 2026-10-16 `426a86e6ea` Update index.html
- 2026-10-16 `716d6d383f` Add XR 27-33 collection placeholders
- 2026-10-16 `76a11fa953` Add XR27-33 and red54-67 JRO equipment sources
- 2026-10-16 `51e3f237f7` Fix Atequi mapping to red52 XR26 XR33
- 2026-10-16 `ad55df02af` Fix XR27-33 UR source mappings in JRO collections
- 2026-10-16 `f278117da7` Fix collection data syntax after XR27-33 additions
- 2026-10-16 `83199058f4` Force refresh collection data asset
- 2026-10-17 `ea3a8a7c67` Add rune set rental service to equipment cost page
- 2026-10-18 `af63bd835d` Fix XR12 required item to 剛勇無雙的護盾
- 2026-10-25 `2a3369c201` Add extreme tower rune material ranges
- 2026-10-25 `8f643b55d1` Integrate Extreme Tower into rune monument simulator
- 2026-10-25 `acee3556de` Add current and target refine levels to rune simulator
- 2026-10-25 `cb68eb475f` Fix Extreme Tower as fourth rune series
- 2026-10-25 `566c72a5fd` Fix rune monument Extreme Tower fourth tab and clarify per-attempt refinement materials
- 2026-10-25 `0a74ca1ca6` Document Extreme Tower 10-50 four set effects in rune simulator
- 2026-10-25 `fb084ed285` Add scaling Extreme Tower set effects for all 10 floor ranges
- 2026-10-25 `598c06e16d` Aggregate Extreme Tower recipe activation and simulated refinement materials
- 2026-10-25 `0fb5263acf` Move Extreme Tower fragment requirements beneath activation materials
- 2026-10-25 `ff7cba44c1` Add configurable 0–10 blessing powder groups to talisman grade probability and cost simulations
- 2026-10-25 `3b29348e86` Optimize talisman blessing powder CP by expected grade cost across 0 to 10 groups
- 2026-10-25 `f748835f68` Correct talisman grade base probabilities to 25/15/10/5 percent
- 2026-10-25 `9ebe05a5e4` Clarify fixed talisman advancement stone costs per grade attempt, separate from blessing powder
- 2026-10-25 `aeb20fd333` Add sky dungeon energy ore and tempering-stone costs for talisman advancement
- 2026-10-25 `f7878eccb5` Fix literal newline escapes in talisman sky dungeon cost output
- 2026-10-25 `d0a173ec51` Correct talisman cost currencies and CP recommendations using 1 red = 160P
- 2026-10-25 `b6601ad5c3` Migrate stale talisman cost settings to correct P and red defaults
- 2026-10-25 `ac8a5c819d` Label talisman red currency as bonus points, not red jade
- 2026-10-25 `01691bbcc4` Complete bonus point currency wording in talisman CP summary
- 2026-10-26 `0bfc2e5705` Add editable UR costume random spellbook box valuation with 19 outcomes
- 2026-10-26 `3babbbb11d` Add editable daily cumulative reward detail list with yellow recommended highlighting
- 2026-10-26 `062d4965dd` Fix malformed CASH HTML where inserted script text rendered below page
- 2026-10-26 `067af547c1` Repair JS NT price formatter after removing duplicated HTML tail
- 2026-10-26 `491e6e739f` Restore valid cash page and add editable daily bonus-to-NT conversion at 1.7
- 2026-10-26 `30614a85f2` Rebuild clean cash HTML with UR box and daily bonus NT conversion
- 2026-10-26 `d0a724a69a` Fix cash JavaScript syntax and enable red bonus value to NT$ /1.7 for daily rewards
- 2026-10-26 `60f3d74185` Import complete 65 UR spellbooks and 38 daily cumulative reward tiers with recommended marks
- 2026-10-26 `b6eea2e3d4` Correct UR spellbook count to 64 and preserve 16000 NT total
- 2026-10-26 `9edd926ede` Add editable UR spellbook bonus prices, NT conversion and explicit save button
- 2026-10-26 `6ec8abef56` Add cloud-managed UR costume spellbook pricing editor
- 2026-10-26 `45dd21aa36` Sync UR costume frontend prices from admin-managed cloud config
- 2026-11-05 `c1299478a1` Persist collection checkmarks locally and add Google cloud sync controls
- 2026-11-05 `899d339535` Add Google Supabase OAuth and per-user collection sync
- 2026-11-05 `11fd852b66` Add RLS-protected table for collection checkmark cloud sync
- 2026-11-15 `4c9995e831` Show copyable plain-text service materials (#1)
- 2026-11-15 `39ef0c77f0` Add Bios Talisman materials and probabilistic simulator; rename Air Talisman simulator
- 2026-11-17 `c534c7d08d` Add Bios talisman PT star-tier material reference table
- 2026-11-22 `e1c39d200a` Clarify +20 refine and refine-grade service labels in copied material checklist
- 2026-11-22 `9a908e792c` Correct level 2 armor and level 5 weapon service label from S refine to +20
- 2026-11-22 `7bc294e3ee` Fix high-level armor weapon +20 then grade S then refine S ordering and copy labels
- 2026-11-22 `d22c05d892` Append mailing recipient Gu Yun to copied service material checklist
- 2026-11-22 `b438d11958` Match copied material checklist spacing with user format
- 2026-11-23 `687223cdd9` Order +20 before S and SS in equipment service summary
- 2026-11-23 `227b94166e` Merge pull request #2 from KuYun1986/fix/equipment-plus20-before-s
- 2026-11-24 `f99552652a` Add config validation, local version history and safe cloud-first admin save
- 2026-11-24 `920e6b4cdf` Centralize Bios simulator stage probabilities and recipes in site configuration
- 2026-11-24 `b90aaed3b9` Make Bios simulator react to validated cloud-configured stages and material recipes
- 2026-11-24 `259b72a86f` Add dedicated Bios stage probability and material recipe editor to admin panel
- 2026-11-24 `38656dd40b` Store service refine and grade recipes in central admin site configuration
- 2026-11-24 `cacdfa75bf` Apply cloud-managed equipment service materials and fees dynamically
- 2026-11-24 `247106b8f2` Add editable equipment service recipes, validation and +16A regression comparison
- 2026-11-24 `5d522a9c8b` Refresh simulator editors when importing site configuration
- 2026-11-24 `4dc96a9871` Expose Air and Bios talisman sections in full CMS page block management
- 2026-11-24 `9d3620cbf1` Add regression checks for Bios recipes and equipment service totals
- 2026-11-24 `c6b70b24d6` Centralize default Air Talisman prices and dungeon material cost assumptions
- 2026-11-24 `a5b3b5469d` Make Air Talisman prices follow admin-configured defaults while preserving player overrides
- 2026-11-24 `b24c9482c0` Add Air Talisman default price editor to site admin settings
- 2026-11-24 `ea1755cb56` Add unified accessible responsive design system for StarRo front end and admin
- 2026-11-24 `48b8f14f07` Apply shared responsive design system to index.html
- 2026-11-24 `434a1a21d0` Apply shared responsive design system to game.html
- 2026-11-24 `316d7a2376` Apply shared responsive design system to enchant.html
- 2026-11-24 `23c19fe3b6` Apply shared responsive design system to identify.html
- 2026-11-24 `bf900eb510` Apply shared responsive design system to collection.html
- 2026-11-24 `7b39e1b2c4` Apply shared responsive design system to equipment.html
- 2026-11-24 `ff94157bef` Apply shared responsive design system to CASH.html
- 2026-11-24 `7a5f55a30e` Apply shared responsive design system to shadow.html
- 2026-11-24 `bb2a88ae69` Apply shared responsive design system to admin.html
- 2026-11-24 `6cc550ae05` Add quick-jump navigation and accessible back-to-top control to simulator pages
- 2026-11-24 `36931a4a8c` Enable quick navigation and back-to-top UX on index.html
- 2026-11-24 `164f8440b7` Enable quick navigation and back-to-top UX on game.html
- 2026-11-24 `99abca90cd` Enable quick navigation and back-to-top UX on enchant.html
- 2026-11-24 `fe7d945628` Enable quick navigation and back-to-top UX on identify.html
- 2026-11-24 `08aec5eaa3` Enable quick navigation and back-to-top UX on collection.html
- 2026-11-24 `cebf2b8ec8` Enable quick navigation and back-to-top UX on equipment.html
- 2026-11-24 `67833367f5` Enable quick navigation and back-to-top UX on CASH.html
- 2026-11-24 `409714fc85` Enable quick navigation and back-to-top UX on shadow.html
- 2026-11-24 `b8f4b865df` Handle nested page layouts safely in quick navigation
- 2026-11-24 `d4276319b8` Add searchable admin command center and unsaved edits warning
- 2026-11-24 `0e1cc9ed18` Polish responsive admin workspace, simulator parameter cards, search and dialog
- 2026-11-24 `beed673935` Tie unsaved-change warning to actual admin save completion
- 2026-11-24 `a4c6b3cc44` Enable searchable styled admin workspace and save warning
- 2026-11-24 `7c53d7232c` Collapse long admin configuration editors with accessible details and shortcut expansion
- 2026-11-24 `cd95b4e213` Style collapsible admin simulator settings panels
- 2026-11-24 `1713cb5535` Add search to quick navigation on pages with many simulators
- 2026-11-24 `ea15252bf9` Style search input for front-end simulator quick links
- 2026-11-24 `7d75258efc` Add real Chromium desktop/mobile acceptance tests for public pages and admin preview
- 2026-11-24 `5461fcc9d0` Run Node regressions and Chromium UI acceptance with screenshot artifacts on every update
- 2026-11-24 `9f4c7870c8` Use supported Ubuntu 24.04 runner for Chromium browser acceptance
- 2026-11-24 `fcad485810` Include public GitHub Pages status and latest stylesheet deployment in acceptance report
- 2026-11-24 `84fddd1911` Inspect provided public collection/gacha reference for feature parity
- 2026-11-24 `ca0e57ab1b` Add editable collection image and gacha catalog configuration
- 2026-11-24 `701885d8cf` Add dedicated collection and gacha visual catalog with search and images
- 2026-11-24 `06978a0ca4` Add responsive visual cards, gallery and details for collection and gacha catalog
- 2026-11-24 `1349a7f049` Implement collection gallery, gacha item/pool searches, imagery and cross-linked details
- 2026-11-24 `afb6839c57` Add collection and gacha CRUD management with image uploads in StarRo admin
- 2026-11-24 `0e9a87b460` Style admin image uploader and collection/gacha data editors
- 2026-11-24 `8a0d621f72` Integrate collection/gacha CRUD and photo manager into existing admin
- 2026-11-24 `d5806b78c4` Link visual collection and gacha catalog from collection.html
- 2026-11-24 `9617e1c135` Add collection and gacha visual lookup to navigation
- 2026-11-24 `f6bd53742b` Add collection and gacha visual lookup to navigation
- 2026-11-24 `938e91f041` Add collection and gacha visual lookup to navigation
- 2026-11-24 `e86b0801a9` Add collection and gacha visual lookup to navigation
- 2026-11-24 `3d7a06c3f7` Extend desktop/mobile browser acceptance to collection gallery, gacha search, admin create/edit
- 2026-11-24 `2a5e49c0d3` Reuse existing verified JRO enchant icons as catalog image defaults
- 2026-11-24 `36d2c4451e` Allow detailed equipment records linked to collections and gacha sources
- 2026-11-24 `21e0659118` Synchronize added catalog collections and uploaded images with original collection simulator
- 2026-11-24 `3942ce0377` Include newly added collections in Google-cloud progress key validation
- 2026-11-24 `3cf52220a3` Add equipment encyclopedia mode and clearer catalog search navigation
- 2026-11-24 `0de94d3e7f` Build equipment encyclopedia, detailed item panels and reverse collection/gacha cross-links
- 2026-11-24 `7a9371b088` Test newly added custom collections and images in legacy collection simulator
- 2026-11-24 `74ee365536` Redesign catalog with light warm palette, category accents and detailed equipment relationships
- 2026-11-24 `45fb7bc8c4` Add editable equipment descriptions, stats, IDs and images to StarRo admin
- 2026-11-24 `038c9f3982` Enable equipment detail editor in management console
- 2026-11-24 `ea0760f330` Verify clickable equipment details, reverse collection sources and admin equipment editor
- 2026-11-24 `1d0d65f914` Preserve original detailed collection simulator under collection-advanced.html
- 2026-11-24 `8b44e3ee6f` Make visual collection and gacha catalog the primary 收藏區 page; preserve advanced simulator separately
- 2026-11-24 `f0e2731342` Link visual catalog back to preserved advanced collection simulator
- 2026-11-24 `22ae806fcb` Promote new visual collection/gacha gallery as main homepage feature and preserve advanced simulator
- 2026-11-24 `0af3d203fe` Acceptance: new collection page is visual gallery; legacy advanced calculator remains tested
- 2026-11-25 `6f405ffd38` Unify collection, equipment and gacha search controls in collection.html
- 2026-11-25 `ab85562c02` Unify collection, equipment and gacha search controls in catalog.html
- 2026-11-25 `fb553a2174` Integrate single search across collections, equipment, gacha prizes and pools
- 2026-11-25 `49fd5e82a8` Extract JRO enchant and MVP card lookup dataset for enchant section
- 2026-11-25 `4b6d746621` Remove JRO MVP card lookup from advanced collection page after migration
- 2026-11-25 `d5ddd5ac89` Move JRO enchant × MVP card search into enchant area
- 2026-11-25 `00408a640f` Move JRO enchant × MVP card search into enchant area
- 2026-11-25 `c4d1ca4602` Place full JRO enchant × MVP card lookup in enchant area with compact search
- 2026-11-25 `d77d5f4103` Make collection and equipment categories compact checkbox dropdown filters
- 2026-11-25 `b61ec92f0f` Make collection and equipment categories compact checkbox dropdown filters
- 2026-11-25 `9a4b567a5e` Support compact multi-select checkbox filters in unified collection and gacha catalog
- 2026-11-25 `066d31eb16` Style compact checkbox dropdown category filters for collection and gacha search
- 2026-11-25 `43e8a5bf6f` Acceptance test unified search, compact checkbox filters and migrated JRO enchant lookup
- 2026-11-25 `ac18d734d4` Correct category dropdown count in automated browser acceptance
- 2026-11-25 `87d9f7f689` Prevent mobile header overlap blocking JRO MVP lookup controls
- 2026-11-25 `a8cdc90170` Use compact checkbox multi-select menu for gacha categories in collection.html
- 2026-11-25 `8397d93e8d` Use compact checkbox multi-select menu for gacha categories in catalog.html
- 2026-11-25 `18cac12e94` Implement multiselect gacha categories matching collection and equipment dropdowns
- 2026-11-25 `b6b617d71b` Test compact multi-select gacha filters and reset in desktop/mobile acceptance
- 2026-11-25 `da2b077f91` Test JRO clear action after centering its control in mobile viewport
- 2026-11-25 `6158f61846` Place JRO MVP lookup after enchant calculators to avoid mobile navigation overlap
- 2026-11-25 `5778ff4695` Attach source bundle to Chromium acceptance artifacts for mobile layout debugging
- 2026-11-25 `ca3dcc2fbe` Fix mobile JRO table intrinsic width overflowing viewport and blocking controls
- 2026-11-25 `29fe5a2f2a` Compact subcategories and special filters into multi-select checkbox dropdowns
- 2026-11-25 `a1a12b2c35` Bind collection filter clear buttons once at page initialization
- 2026-11-25 `acfa79bdd4` Verify compact multi-select subcategory and special category menus on desktop/mobile
- 2026-11-25 `141475e89b` Show known acquisition sources for checked collections and clickable required-item details
- 2026-11-25 `d06ab9fc9e` Show item sources on checked collection cards and open detailed item dialogs
- 2026-11-25 `774b7146cd` Style checked collection sources, item details and quick-select controls
- 2026-11-25 `afb3b1ff4f` Unify all StarRo page colors, panels, controls and navigation with collection catalog theme
- 2026-11-25 `15184721f2` Manage verified item acquisition sources and details from StarRo admin
- 2026-11-25 `a98a24f60d` Add verified acquisition sources to existing item encyclopedia admin editor
- 2026-11-25 `f095ef0dee` Avoid duplicate item admin editor; acquisition sources now maintained in equipment encyclopedia
- 2026-11-25 `ae90e49f0f` Cache equipment-source index per catalog render for fast checked collection cards
- 2026-11-25 `f4d9ee2ce2` Acceptance test catalog theme, checked-item sources, detail dialog and admin source editor
- 2026-11-25 `b2224bd24d` Check unsaved admin editor state when verifying item source write
- 2026-11-25 `8c6ca76879` Refresh catalog-theme and source detail asset versions in index.html
- 2026-11-25 `e66ab71872` Refresh catalog-theme and source detail asset versions in game.html
- 2026-11-25 `5bb7842fdd` Refresh catalog-theme and source detail asset versions in enchant.html
- 2026-11-25 `64a2c84d91` Refresh catalog-theme and source detail asset versions in identify.html
- 2026-11-25 `2a0f7c00f1` Refresh catalog-theme and source detail asset versions in collection.html
- 2026-11-25 `41374c84d1` Refresh catalog-theme and source detail asset versions in collection-advanced.html
- 2026-11-25 `76703ab785` Refresh catalog-theme and source detail asset versions in catalog.html
- 2026-11-25 `7f82513eb5` Refresh catalog-theme and source detail asset versions in equipment.html
- 2026-11-25 `b687c1de5e` Refresh catalog-theme and source detail asset versions in CASH.html
- 2026-11-25 `afd9fc4c40` Refresh catalog-theme and source detail asset versions in shadow.html
- 2026-11-25 `de63d844f4` Rename JRO collection category to Special while retaining historical collection identity
- 2026-11-25 `40c0fb213b` Rename JRO collection category to Special while retaining historical collection identity
- 2026-11-25 `f124e3de71` Rename JRO collection category to Special while retaining historical collection identity
- 2026-11-25 `4516a85ea0` Rename JRO collection category to Special while retaining historical collection identity
- 2026-11-25 `98bc825d72` Rename JRO collection category to Special while retaining historical collection identity
- 2026-11-25 `def2c8c25f` Display Special collection category while preserving old saved checkboxes
- 2026-11-25 `ccad27f2b5` Inspect public item reference metadata and image URL structure without copying source data
- 2026-11-25 `83dfaa21d4` Normalize older cloud JRO collection entries to Special category without changing saved identities
- 2026-11-25 `a86472adb8` Normalize older cloud JRO collection entries to Special category without changing saved identities
- 2026-11-25 `047faf46ed` Inspect public item encyclopedia schema for accurate field mapping
- 2026-11-25 `dbbcade140` Fix public encyclopedia JSON extraction with multiline regex
- 2026-11-25 `adfb0fa3a8` Inspect embedded encyclopedia tag for precise public JSON extraction
- 2026-11-25 `526d14293d` Parse reference encyclopedia JSON directly even if script tag lacks closing marker
- 2026-11-25 `e676c65dc9` Read full public encyclopedia payload instead of truncating multi-byte item records
- 2026-11-25 `f07ff08b57` Unify Special Collection terminology and apply shared catalog theme
- 2026-11-25 `14c5ca12ef` Unify Special Collection terminology and apply shared catalog theme
- 2026-11-25 `42ff230b08` Unify Special Collection terminology and apply shared catalog theme
- 2026-11-25 `995ddae54f` Add editable item source, ID, description, stats, image and verified reference URL in catalog admin
- 2026-11-25 `a97f7094a6` Build attributed factual item metadata and remote icon links from public encyclopedia
- 2026-11-25 `3dafe33fb9` Show verified item reference links and metadata from admin within visual item details
- 2026-11-25 `f7303be04e` Import public factual item data and remote icon references into StarRo catalog
- 2026-11-25 `0209fd83fa` Update matched item IDs, sources and remote icon references
- 2026-11-25 `e8550bea59` Display registered item details, source and citation URL in gacha item view
- 2026-11-25 `b8fd84a482` Merge verified referenced item IDs, icon links and sources with manual catalog corrections
- 2026-11-25 `9e16a1eefd` Link validated original item reference pages from advanced collection item details
- 2026-11-25 `39e2846bd3` Display referenced item IDs, acquisition sources and icon links in advanced collection details
- 2026-11-25 `397c4d9ca9` Unify StarRo site-wide deep ocean blue and warm gold catalog color palette
- 2026-11-25 `0dd1509ec6` Load imported factual item reference data before visual catalog renderer
- 2026-11-25 `700ee70798` Load imported factual item reference data before visual catalog renderer
- 2026-11-25 `32d5fd8ec8` Test catalog item source metadata editor and reference URL in admin preview
- 2026-11-25 `f9fea65388` Credit public item encyclopedia and link to full original description from item details
- 2026-11-25 `aecb1adf25` Inspect public reference item data structures for safe factual source matching
- 2026-11-25 `1f4d3845a4` Verify public source image URLs before showing imported item icons
- 2026-11-25 `4045ad316c` Fix public reference inspector syntax for data structure discovery
- 2026-11-25 `4ea6328b0e` Regression test renamed Special collection category and referenced encyclopedia items
- 2026-11-25 `8456e88b21` Capture temporary reference site snapshot for verifying public item metadata fields
- 2026-11-25 `008bfea4d0` Capture current public catalog reference HTML for provenance-aware item details
- 2026-11-25 `8a42a7c681` Extract public encyclopedia item IDs, images and gacha source metadata for verified matching
- 2026-11-25 `67fcf98fd9` Preserve historical JRO prefix lookup keys internally while displaying Special category
- 2026-11-25 `a970b2b1b3` Fetch complete public encyclopedia JSON to map item images and source metadata
- 2026-11-25 `5ea4ebe477` Match actual 199 Special collection records in category regression
- 2026-11-25 `8590e8678a` Set up one-time factual item source and image index import from user-provided public reference
- 2026-11-25 `7b11fd2954` Import public RO reference item IDs, icon URLs and gacha source names
- 2026-11-25 `b9591d9a1f` Refresh admin cache to unified StarRo catalog color theme
- 2026-11-25 `7bab72c2c0` Add strict item name and alias reconciliation for public encyclopedia metadata
- 2026-11-25 `a4ed7fbc8c` Load 1441 verified public reference item IDs, images and gacha sources into catalog.html
- 2026-11-25 `46774afad2` Load 1441 verified public reference item IDs, images and gacha sources into collection.html
- 2026-11-25 `4b8dca0792` Load 1441 verified public reference item IDs, images and gacha sources into collection-advanced.html
- 2026-11-25 `c36ac0ecea` Normalize special collection identifiers and migrate legacy JRO progress safely: collection-data.js
- 2026-11-25 `96c23f7bda` Merge verified public item icons and named gacha sources with existing and manual catalog metadata
- 2026-11-25 `f6c0733899` Fill advanced collection item details with verified public item IDs, icons and gacha source metadata
- 2026-11-25 `a387afe251` Expose verified alternate item names for encyclopedia search and matching
- 2026-11-25 `9b2b50977c` Migrate Special collection keys without losing previous JRO bookmarks: catalog.js
- 2026-11-25 `8005ac74ff` Migrate Special collection keys without losing previous JRO bookmarks: collection-advanced.html
- 2026-11-25 `b3b2a400d9` Migrate Special collection keys without losing previous JRO bookmarks: collection-cloud.js
- 2026-11-25 `2b09ba38ab` Verify 1441 public item IDs, remote icon links, named gacha sources and Special Collection label
- 2026-11-25 `e39223a5b9` Make UI acceptance palette-independent and select collection admin tab before editing
- 2026-11-25 `d114d8f51b` Load verified public item reference lookup in catalog admin
- 2026-11-25 `50f587da20` Enable one-click verified public item ID, icon and gacha source prefilling in catalog admin
- 2026-11-25 `06df244cf9` Show confirmed item sources and clickable gacha prizes; handle external image failures
- 2026-11-25 `2c21329a6c` Verify one-click admin prefill from public item ID, icon and named gacha sources
- 2026-11-25 `efe1a38f03` Unify site-wide backgrounds, cards, navigation and filter colors with collection gallery theme
- 2026-11-25 `7b3bfe14d4` Test legacy collection progress migration and clickable source-backed prize details
- 2026-11-25 `609172c0d0` Add verified external equipment lookup links by item name and ID without unauthenticated API calls
- 2026-11-25 `b8fe88df2a` Clear narrowed search before testing all advanced collection subcategory choices
- 2026-11-25 `2d1fd965f4` Wire external equipment research links and reference images into catalog.js
- 2026-11-25 `f223cfb6b1` Wire external equipment research links and reference images into collection-advanced.html
- 2026-11-25 `67ae4fc797` Create shared light field-guide palette matching collection gallery for all StarRo pages
- 2026-11-25 `82ee589091` Wire external equipment research links and reference images into collection.html
- 2026-11-25 `52c6659486` Wire external equipment research links and reference images into catalog.html
- 2026-11-25 `0a541abb8e` Apply collection gallery light palette to index.html
- 2026-11-25 `cc1869500b` Apply collection gallery light palette to game.html
- 2026-11-25 `e62c05b027` Apply collection gallery light palette to enchant.html
- 2026-11-25 `d6e5c97841` Apply collection gallery light palette to identify.html
- 2026-11-25 `a1f62fe3da` Unify all StarRo pages with catalog navy/gold palette and style online item lookup
- 2026-11-25 `7196a88517` Apply collection gallery light palette to collection-advanced.html
- 2026-11-25 `278d79882e` Apply collection gallery light palette to equipment.html
- 2026-11-25 `235691a40b` Apply collection gallery light palette to CASH.html
- 2026-11-25 `1194ac5d73` Apply collection gallery light palette to shadow.html
- 2026-11-25 `46fd0040cb` Apply collection gallery light palette to admin.html
- 2026-11-25 `e01920a9ac` Align equipment details, provenance and selected item pictures with dark atlas style
- 2026-11-25 `a898637a4f` Validate unified light gallery style and restored Special collection bookmarks on desktop/mobile
- 2026-11-25 `0f60f5b3d4` Publish unified atlas navy-gold styling with refreshed CSS on game.html
- 2026-11-25 `05027c86c4` Publish unified atlas navy-gold styling with refreshed CSS on enchant.html
- 2026-11-25 `db25e3bcf6` Publish unified atlas navy-gold styling with refreshed CSS on identify.html
- 2026-11-25 `d691997d91` Publish unified atlas navy-gold styling with refreshed CSS on equipment.html
- 2026-11-25 `e4d993b285` Publish unified atlas navy-gold styling with refreshed CSS on collection.html
- 2026-11-25 `82bf2c1cc1` Publish unified atlas navy-gold styling with refreshed CSS on catalog.html
- 2026-11-25 `5da1a33c29` Publish unified atlas navy-gold styling with refreshed CSS on collection-advanced.html
- 2026-11-25 `49d4b3d613` Publish unified atlas navy-gold styling with refreshed CSS on admin.html
- 2026-11-25 `8ff92fdc8b` Publish unified atlas navy-gold styling with refreshed CSS on CASH.html
- 2026-11-25 `8c59a6d104` Refresh cache version for unified navy-gold theme on index.html
- 2026-11-25 `0e68f77a2b` Refresh atlas color theme cache on shadow.html
- 2026-11-25 `3507cfb068` Acceptance verify clickable external equipment searches, source provenance and special collections
- 2026-11-25 `c6b4bfc569` Offer online item research fallback for search terms missing from catalog
- 2026-11-25 `ba24383535` Offer online item research fallback for search terms missing from catalog
- 2026-11-25 `04ca4557b9` Connect arbitrary equipment search terms to online item databases
- 2026-11-25 `b4557a07ab` Style external RO database search fallback in visual collection catalog
- 2026-11-25 `edf697fcce` Bust client cache for new equipment web research and item details
- 2026-11-25 `e1718864d3` Fix contrast of legacy simulator cards, statistics and controls in light gallery theme
- 2026-11-25 `3867cf9abc` Bust client cache for new equipment web research and item details
- 2026-11-25 `c6cad4dee3` Add browser regression for arbitrary web item search and Special Collection filter
- 2026-11-25 `b3f2be6127` Load unified gallery stylesheet in actual advanced collection document head
- 2026-11-25 `408638d94f` Resolve gallery color conflict by using light online-lookup styling and shared field-guide palette
- 2026-11-25 `048164bd35` Unify item details, selected sources and external search with bright atlas gallery colors
- 2026-11-25 `ccd369d4e6` Match admin sidebar and collection/gacha editors to light encyclopedia palette
- 2026-11-25 `5f79bd12e4` Deduplicate collection gacha sources and normalize XR labels
- 2026-11-25 `6eb9b5b616` Style all StarRo pages with gentle blue-grey backgrounds, preserve text and cost accents
- 2026-11-25 `dd98806e4c` Remove card decomposition simulator and improve PT/drop-rate contrast
- 2026-11-25 `d12df43d8f` Improve JRO enchant and MVP table readability on soft backgrounds
- 2026-11-25 `12ac6b535c` Remove damage-test tab; rename catalog heading and collection homepage shortcut
- 2026-11-25 `a6619e6725` Remove homepage collection and gacha promo banner
- 2026-11-25 `3d9503e134` Repair collection Google OAuth and safe cloud progress synchronization
- 2026-11-25 `00a634aa8a` Unify every page to ten common entrances with separate collection atlas and simulator
- 2026-11-25 `e84f88a017` Assert all ten shared navigation links on desktop, mobile and admin pages
- 2026-11-25 `fc8251d2e7` Add Google collection sync regression tests and OAuth setup guide
- 2026-11-25 `df8efe60ce` Probe production Supabase Google provider and progress table from GitHub Actions
- 2026-11-25 `c4fc51d1f0` Run Supabase production readiness probe as a quick parallel CI job
- 2026-11-25 `ab7214b5c4` Prevent legacy RO nav builder from overwriting unified ten-section navigation
- 2026-11-25 `da05471ef7` Diagnose disabled Google provider and missing Supabase collection table in collection simulator
- 2026-11-25 `3384e57b99` Test Google cloud readiness errors and local progress preservation
- 2026-11-25 `4c6192c7fb` Surface collection cloud readiness clearly and refresh deployed OAuth script cache
- 2026-11-25 `057d1fa381` Improve search input, category checkbox and collection option contrast on light theme
- 2026-11-25 `a548e0965e` Increase collection source-item text contrast and add mobile contrast regression
- 2026-11-25 `7eb5c152f7` Audit all page text contrast in desktop and mobile with axe WCAG AA
- 2026-11-25 `764b935f53` Apply systemic WCAG AA contrast fixes across eleven StarRo pages
- 2026-11-25 `d75911f04f` Resolve final verified color-contrast cases in results and special panels
- 2026-11-25 `a3bf4a81f8` Block future UI releases when audited text contrast violates WCAG AA
- 2026-11-25 `8cd6533c2e` Add verified official equipment effect notes and strict LT base-item family matching
- 2026-11-25 `0c7bd856d7` Match LT collection sources through verified original gacha items and show official equipment effect extracts
- 2026-11-25 `40c5a9402a` Apply non-LT gacha origin and official equipment effects to collection simulator
- 2026-11-25 `7f3536fc1a` Validate LT original gacha inheritance and official effect source notes across both collection UIs
- 2026-11-25 `47b0bce45b` Add verified official TWRO equipment-effect summaries and exact LT/base-name helpers
- 2026-11-25 `e3a9b056cb` Integrate 14 additional verified TWRO effect records and append official source reference at item detail end
- 2026-11-25 `ceea1c0a93` Move equipment source citations to final item-detail footer and link each official announcement
- 2026-11-25 `72843158f8` Fix duplicate test variable shadowing in official LT effect assertions
- 2026-11-25 `abf5d43912` Keep unverified items clearly labeled and test official LT effects with citations at detail footer
- 2026-11-25 `4acc304e5a` Include indexed official item names when mapping LT equipment to non-LT gacha sources
- 2026-11-25 `600355f932` Expand verified official equipment-effect summaries for nine more LT items
- 2026-11-25 `8113fbfe15` Add item-specific official RO query link to final source credit for every equipment
- 2026-11-25 `cdbd732b08` Refresh LT official lookup scripts and assert per-item official source link
- 2026-11-25 `4105dccd62` Add three more official TWRO LT effect summaries with per-item source credits
- 2026-11-25 `e1842a691a` Group collection acquisition sources by item and consolidate LT notes
- 2026-11-25 `7fc9ef1aec` Refresh grouped collection source UI
- 2026-11-25 `374870d04a` Refresh grouped collection source UI
- 2026-11-25 `02b597a572` Fix StarRO-first equipment lookup, shared details and verified fallback; import factual effects
- 2026-11-25 `3bfa79f4b7` Import public RO reference item IDs, icon URLs and gacha source names
- 2026-11-25 `236ef41515` Use representative UR/XR item icons for special collections
- 2026-11-25 `be676186fc` Assign globally unique collection equipment covers with UR/XR priority
- 2026-11-25 `4408e9ca7f` Use second UR representative for ascended special collections
- 2026-11-25 `6aeb56a2a5` Normalize duplicate UR/XR and all gacha source labels across catalog views
- 2026-11-25 `c7709565ab` Resolve zero-slot collection names by StarRO item ID and repair custom cover regression
- 2026-11-25 `265cd51289` Inherit original JRO equipment sources for StarRO drilled one-slot variants
- 2026-11-25 `ffae46df04` Add direct Special Collection tab to catalog navigation
- 2026-11-25 `cf50fdf78b` Integrate collection simulation totals and conditional effects into gallery
- 2026-11-25 `29661ab83b` Increase special collection capacity to 800 in gallery and legacy simulator
- 2026-11-25 `bb1b8dfdac` Unify Collection Zone and retire standalone simulator with migrated tools
- 2026-11-25 `d071e85afb` Add local save, genuine XLSX export, JSON backup and restore to Collection Zone
- 2026-11-25 `a28bd70553` Add public privacy and terms pages for Google OAuth branding
- 2026-11-25 `397b7ab6f6` Add select-all and clear controls; protect cloud restore and verify stored progress
- 2026-11-25 `cccced58f1` Limit bulk collection selection to explicit active filters across all result pages
- 2026-11-25 `13b540e35d` Add filtered deselection while preserving other collection progress
- 2026-11-25 `545dbb1128` Promote Google sign-in and admin access to top-right account actions
- 2026-11-25 `aa385f9eeb` Show Google cloud save reminder when entering collection zone
- 2026-11-25 `91c86c74c5` Flush pending collection saves before restore and guard verified snapshots
- 2026-12-05 `f04ca9369f` Fix JRO headgear requirement for 黑暗的祝聖信仰
- 2026-12-05 `ddba4ffd5c` Refresh collection data cache for corrected JRO ribbon and source lookup
- 2026-12-05 `0a660df2d8` Correct JRO 惡靈的呻吟 and register verified source
- 2026-12-05 `ae52925fc9` Correct JRO 惡靈的呻吟 and register verified source
- 2026-12-05 `8552e25dd3` Refresh source data cache for corrected JRO item
- 2026-12-05 `bb8288dc2e` Default collection catalog to JRO special collections
- 2026-12-05 `6eaab116e8` Show JRO collection tab active by default and refresh catalog cache
- 2026-12-05 `e1d87368ac` Correct JRO 死亡使者 name to match verified source records
- 2026-12-05 `315deb1a1c` Refresh collection source correction cache
- 2026-12-05 `c39fd49e61` Correct imperial helmet and register constellation selection box sources
- 2026-12-05 `e99d7db66b` Correct imperial helmet and register constellation selection box sources
- 2026-12-05 `1a6174ce8e` Correct imperial helmet and register constellation selection box sources
- 2026-12-05 `96e9f2ef25` Add verified constellation seal images, item details and selection box sources
- 2026-12-05 `95ec8359bb` Add verified constellation seal images, item details and selection box sources
- 2026-12-05 `3e59ee7ccb` Add verified constellation seal images, item details and selection box sources
- 2026-12-05 `3ec27a4a5e` Fix four special collection requirement names to match verified in-game items
- 2026-12-05 `8f40335bd7` Refresh corrected special collection requirements
- 2026-12-05 `95d943e2f1` Match XR collection equipment and clarify constellation fragment dismantling
- 2026-12-05 `cb9d343d38` Match XR collection equipment and clarify constellation fragment dismantling
- 2026-12-05 `e4932760a4` Match XR collection equipment and clarify constellation fragment dismantling
- 2026-12-05 `eec00acf80` Correct THRO floating taiji jade LT collection requirement
- 2026-12-05 `6d2e0b5da3` Refresh corrected XR equipment cache
- 2026-12-05 `faa8758d1e` Register all 16 pet equipment crafting sources at StarRO city 259,217
- 2026-12-05 `f3db759a3e` Refresh pet crafting source lookup cache
- 2026-12-05 `af32eba0bf` Register verified JRO card album sources for all JRO cards
- 2026-12-05 `4f9bd002d2` Refresh JRO card source lookup cache
- 2026-12-09 `1d19ab2c2b` Keep collection controls accessible and fix mobile rune contrast
