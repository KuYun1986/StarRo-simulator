# PROJECT_STATUS.md｜StarRo-simulator

維護基準 2026-12-10，[fc1f9a3](https://github.com/KuYun1986/StarRo-simulator/commit/fc1f9a37d3244bbc63c9f1bbe6923d970674414f)。公開儲存庫。

## 系統與功能
- 靜態 HTML/JavaScript/CSS，GitHub Pages。首頁、equipment、identify、enchant、shadow、damage、skills、game、CASH、collection、catalog、monsters、admin 共用十二個入口（starro-global-navigation.*），以現行頁面標題為準。
- 裝備精煉、評級、代敲/代評、洗詞鑑定、機率與成本等以實際頁面設定計算；starro-config.js、equipment-data.js、cms-definitions.js 管理配置。歷史與現行價格不同時必須區分。
- 收藏整合：catalog.html / collection.html；catalog.js、collection-data.js、catalog-reference-data.js、reference-items.js、starro-equipment-enrichment.js、starro-official-equipment.js、collection-simulation-core.js、collection-export.js、collection-cloud.js。collection-advanced.html 為相容入口，不另開舊版。
- 收藏專區的 `monsters.html` 可查 rAthena 公開怪物及掉落，Renewal 2,675 筆、Pre-Renewal 1,004 筆。支援以怪物或道具搜尋，依階級、種族、屬性、屬性等級及體型篩選，分列一般掉落、MVP 獎勵及地圖限定掉落。 [資料來源與授權](data/monsters/README.md)
- 怪物圖鑑入口位於技能區右側。結果縮圖延後載入，詳情按怪物編號顯示原來源圖片。 [Divine Pride](https://www.divine-pride.net/)
- admin.html 與 admin-*.js、catalog-admin.js 為管理、資料/設定及照片管理；前台共用設定。JRO 預設，普通可切換。來源與效果需逐項核實。
- UI 共享主題與 contrast AA CSS，桌面/手機、瀏覽器及資料 regression。
- `damage.html` 由技能區左側進入，共用職業、素質與倍率。目標減傷依使用者提供的預設，地獄副本 99.93% 會保留傷害的 0.07%。中間人物按四轉職業顯示對應的原創像素插圖。
- 傷害區連到收藏專區的裝備百科。正面裝可記錄護身符、精煉及評級。背面符文從主頁的樂園、祝福、UR、極限塔套組複選，各自設定 +1～+15 並查看效果說明。正反面裝和符文設定保存於瀏覽器，數值由傷害面板統一輸入。
- 收藏套用讀取同一瀏覽器的收藏勾選，含玩家從雲端載入的進度。可開關及展開總能力。直接 ATK／MATK、傷害加成、技能終傷與當前公式採用的素質會代入，與目標條件或觸發相關的能力待手動確認。
- 現金區首區為單筆儲值，第二區為累計儲值道具。累儲以深綠實底、淺琥珀及白底灰框區分已儲值、預計達成與未儲值，明示下一階。對比檢查涵蓋展開的累儲獎勵。
- 累儲紅利點數以當前物價表紅利比值估價，預設 1T ＝ 1.7 紅利。固定獎勵、多選一、最高價推薦與總值使用同一比值。回歸覆蓋 NT125,000 階的 3,000 紅利、選項切換與自訂比值。
- 物價表與各階累儲獎勵預設依台幣估值由高到低，以自訂順序查看後台儲存次序。管理員可在現金區上移／下移物價列及各階獎勵。本機覆寫使用道具編號或名稱，無編號的歷史價格列只在沿用內建價表時依舊順序讀取。
- UR2 清單也支援價格排序與後台自訂順序。前後台共用 16 筆預設寶石，載入後台實際資料並按名稱套用本機價格；舊版位置記錄只在名單與原順序一致時使用。
- UR 隨機服飾書盒的估值取 64 本書的等機率均價，同步物價表及累儲；本機可保存試算書價。物價表支援名稱及編號搜尋，手機可展開編輯欄位，後台可指定移動位置。
- 後台深色摺疊標題使用亮色文字。現金區每日禮以 `features.cash.dailyRewards` 保存，透過現金區統一儲存流程驗證與發布，公用清單與瀏覽器的個人試算可各自使用。

- `skills.html` 技能區位於影子區旁，`skill-multipliers.js` 收錄 19 組職業、107 個技能選項，支援天龍氣息兩種模式、忍者前置技能、部分禁咒魔導士的魔力巔峰倍率、全技能最終傷害及自訂試算。原始倍率取自 `d12df43d`，現行本服原始公式待實測。
- 技能倍率說明下方提供物理與法系傷害公式文字，已知加成標示為「繁星技能平衡記載」。原始倍率歷史來源記錄於開發文件。
- 使用者提供的繁星平衡截圖有 92 筆不重複技能，其中 89 筆對應本站 94 個選項。天晨一月由 +274% 更正為 +376%，深淵墜落依使用者確認對應深淵墳場 +170%。13 個本站選項缺截圖加成，另有 3 筆截圖技能尚無本站原始倍率設定。
- 深淵墜落（深淵墳場）顯示本服技能說明的基礎項，技能等級預設 5、魔劍精熟預設習得條件的 5 級。Base Lv. 與 SPL 係數待確認，完整原始倍率預留手動輸入。
- 技能區的 Base Lv.、POW 預設為 285、1,000，欄位可調整。天龍氣息沿用舊版 HP 5,000,000、SP 55,000 的試算初始值，頁面即時顯示兩者對原始倍率的貢獻。
- 19 組職業均可填寫角色素質 Base Lv.、POW、SPL、CON、STR、INT。切換技能保留已填數值，倍率依選定技能公式採用對應欄位。
- 禁咒魔導士的冰刃斬與毀滅彗星以 rAthena 的 Lv.5 原始倍率試算。冰刃斬代入 SPL × 5，兩項均依 Base Lv. 換算。頁面標示繁星原始倍率待實測，可手動輸入。

## 資料與登入（從 SQL/程式確認）
- localStorage 支援未登入設定及收藏；支援 XLSX 匯出及勾選還原、JSON 備份及還原。Google OAuth 與 Supabase 個人進度同步、版本/衝突保護；詳細設定見 COLLECTION_GOOGLE_SETUP.md。
- supabase_setup.sql：public.site_config(id text PK, config jsonb, updated_at timestamptz)，RLS 公開讀、授權管理員寫。勿複製既有識別資訊或 key。
- collection_progress_setup.sql：public.collection_progress(user_id uuid PK 對 auth.users, selected jsonb array, updated_at timestamptz)，RLS authenticated 僅自己的列，anon 無權；實際正式 schema/policies 需另查。
- 禁止將 service_role/secret key 放進任何公開前端，或把使用者收藏與私人資料寫進文件。SQL 是版本化初始化規格，非正式 DB 已驗證狀態。

## 2026-12-13 轉蛋與 5 換 1

- 「🥚普通轉蛋」直接顯示獎池清單，下方提供「依獎品」與「5 換 1」。從這兩個檢視返回時，點選「🥚普通轉蛋」。
- 獎池明細依 XR、UR、SSS、SS、S 分區，僅顯示該池已有的獎級；桌面雙欄、手機單欄。裝備明細的「已登錄取得來源」與收藏需求來源可開啟已核對的指定轉蛋。
- 5 換 1 直接顯示結果摘要。選擇已確認的目標時，摘要下方列出逐階投入、產出、兌換次數、扣用的庫存和缺口。「查看製作路線」可展開一般試算明細，試算更新時保留展開狀態。
- 收藏專區的「轉蛋道具」讀取圖鑑的 280 個普通獎池、63 個紅利獎池與 36 個紅利 XR 獎池，並合併後台設定。相同編號的後台獎品可增補既有資料，同名不同編號分開。獎品可按相關獎級篩選，紅利 XR 另有 XR 及 UR，並保留各池原標示。例如「奇蹟的藍玫瑰」在奇蹟轉蛋 62397 標 SS，在占卜轉蛋 62416 標 SSS。
- `collection.html?tab=gacha&view=exchange` 先選目標與數量，按本機庫存與自填配方比較 10 項頭飾、6 項寶箱及 2 項席琳基米掉落。包含 10 項目標材料、自訂目標、分批產量、共用材料缺口及依序製作步驟。每種產物填一份配方，可填多層中間材料。每條路線使用單一投入道具試算，完成者按製作批次由少到多排列。
- 波士副本參考表按使用者提供的道具 ID 整理，普通轉蛋來源與獎級取既有索引。已確認每 5 個生體研究頭飾箱（100547）換 1 件思念者斗篷（480024），每 5 件斗篷換 1 個影子猛瑪箱（60480）。從頭飾箱開始換 1 個猛瑪箱需 25 個。R001-Bestia 寶箱的關聯獎品與其他波士箱的兌換順序及用量仍需遊戲證據。死亡女巫的寶箱排除 1 洞封印的鎖鏈。資料表未提供製作材料數量的道具可輸入已知配方。

- 2026-12-13 對照 [使用者指定圖鑑](https://ro-collectitem-yuno.netlify.app/) 的 2026-11-27 轉蛋擷取，補上 55 筆來源關聯及 14 項索引道具。普通 4,474 筆，紅利 XR 827 筆相異獎品關聯（原始 828 筆含一筆相同轉蛋、道具、獎級的重複）。圖鑑可用於核對獎池、道具編號與獎級。

- 普通、紅利及 XR 共 379 個封面使用圖鑑 `gacha-data` 的 `art` 欄位公開 WebP 位址，已逐一驗證圖片回應。轉蛋獎品依各池原名顯示，裝備百科與收藏仍以原道具 ID 及百科名稱關聯。管理員自訂封面優先。
- 十項目標材料已逐一比對圖鑑獎品 ID 與現有波士掉落表。普通獎池數依序為曙光之心 12、正義女神寶石 10、晨曦之心 5、魔星石 6、憤怒武器箱子 9、狂怒武器箱子 12、伊美樂心臟能量碎片 14、伊美樂心臟能量石 7、影子純淨手套 4、影子清澈神盾 2。同池的波士關聯道具逐項列在獎池連結旁。
- 使用者確認能量石只能由轉蛋取得，碎片不可加工為能量石，因此能量石不參與兌換試算。其餘九項缺少可確認的波士箱兌換配方，投入、用量和順序均標待確認。有自填配方時，試算仍以玩家輸入列出製作步驟與缺料。

## 2026-12-10 資料稽核與換算

- 靜態預設共 1,276 筆收藏（普通 1,077、JRO 199）及 3,825 個相異需求名稱。收藏效果欄均非空白。已登錄來源標示涵蓋 SSS、SS、S、UR、XR，分別為 459、575、79、67、25 個需求名稱，單項可同時屬於多個來源等級。
- 2,381 個需求名稱無已登錄來源，2,929 個欠缺圖片及道具編號。保留 16 項寵物裝備的繁星城製作來源、六款星座之印的自選箱與碎片拆解來源。六款星座之印使用既有對應圖示。CSV 的同 ID 異名包含可能的打洞、原版名稱或版本差異。逐項待核對項目見 [收藏資料稽核表](docs/collection-data-audit.csv)。以已納入版控的索引和公開參考百科建立，正式 CMS 的額外內容不在本次靜態數字內。
- 1 紅＝160 P 是空中護身符內建預設，也是歷史試算值。裝備區快速換算預設 180 P／紅，代敲紅利材料價 220 P／紅。支票內建 18 P／張，正式公開設定 15 P／張。上述為不同欄位或環境的現行值，遊戲報價需另取證。
- 華金的後台數值範圍與目前程式內抽值權重需由遊戲方核對。此版用現行階段率計算理論成功率及成本，維持現行詞池與抽值權重。

## 部署及測試

- 正式網址 [GitHub Pages](https://kuyun1986.github.io/StarRo-simulator/)，來源 `main` 根目錄。維護基準的 [Actions](https://github.com/KuYun1986/StarRo-simulator/actions/runs/48271747566) 與 [Pages](https://github.com/KuYun1986/StarRo-simulator/actions/runs/48271747186) 皆成功。新版用 UI Acceptance 的 `verify_public_pages` 驗證公開網址提供的資源與發布提交一致。以實際提交對應的 [Actions](https://github.com/KuYun1986/StarRo-simulator/actions/workflows/ui-acceptance.yml) 與 [部署紀錄](https://github.com/KuYun1986/StarRo-simulator/deployments/github-pages) 為準。
- Node 22 單元 36 項。Chromium 驗收桌面與手機、收藏與裝備回歸。axe-core 強制對比掃描 36 次，零自動違規、1,204 筆需人工判定的節點記錄。自動檢查無法判定的背景疊色需目視抽查。
- 正式 Auth 設定回 200，Google provider 啟用，OAuth authorize 回 302 到 Google。匿名收藏表請求回 401／42501。正式資料庫的收藏 policy 用本人 `user_id` 限制讀取、新增及更新，管理 policy 使用 Auth JWT 的電郵 claim。隔離 PostgreSQL 用兩個測試身分驗證本人寫入及跨身分拒絕。正式 Google 登入完成、跨裝置同步與管理員登入需隔離 Google 帳號實測。
- 本次查閱 940 個可追蹤的文字 blob 及常見私鑰、service-role JWT、供應商 token 特徵，未檢出符合的私密金鑰。歷史管理員郵件仍可能公開，清理歷史及更改正式管理 policy 需另行授權。正式測試全程唯讀。
