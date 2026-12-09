# PROJECT_STATUS.md｜StarRo-simulator

基準 2026-12-09，文件前 main [1d19ab2c2](https://github.com/KuYun1986/StarRo-simulator/commit/1d19ab2c2b49a4a18b55baecb5d7d9b73bc21b2b)。公開儲存庫，不記個人資料或憑證值。

## 系統與功能
- 靜態 HTML/JavaScript/CSS，GitHub Pages。首頁、equipment、identify、enchant、shadow、GAME、CASH、collection、catalog、admin；十入口統一導覽（starro-global-navigation.*），以現行頁面標題為準。
- 裝備精煉、評級、代敲/代評、洗詞鑑定、機率與成本等以實際頁面設定計算；starro-config.js、equipment-data.js、cms-definitions.js 管理配置。歷史與現行價格不同時必須區分。
- 收藏整合：catalog.html / collection.html；catalog.js、collection-data.js、catalog-reference-data.js、reference-items.js、starro-equipment-enrichment.js、starro-official-equipment.js、collection-simulation-core.js、collection-export.js、collection-cloud.js。collection-advanced.html 為相容入口，不另開舊版。
- admin.html 與 admin-*.js、catalog-admin.js 為管理、資料/設定及照片管理；前台共用設定。JRO 預設，普通可切換。來源與效果需逐項核實。
- UI 共享主題與 contrast AA CSS，桌面/手機、瀏覽器及資料 regression。

## 資料與登入（從 SQL/程式確認）
- localStorage 支援未登入設定及收藏；匯出真實 XLSX 與 JSON 備份/還原。Google OAuth 與 Supabase 個人進度同步、版本/衝突保護；詳細設定見 COLLECTION_GOOGLE_SETUP.md。
- supabase_setup.sql：public.site_config(id text PK, config jsonb, updated_at timestamptz)，RLS 公開讀、授權管理員寫。勿複製既有識別資訊或 key。
- collection_progress_setup.sql：public.collection_progress(user_id uuid PK 對 auth.users, selected jsonb array, updated_at timestamptz)，RLS authenticated 僅自己的列，anon 無權；實際正式 schema/policies 需另查。
- 禁止將 service_role/secret key 放進任何公開前端，或把使用者收藏與私人資料寫進文件。SQL 是版本化初始化規格，非正式 DB 已驗證狀態。

## 部署及測試
- 專案設定所指 Pages：https://kuyun1986.github.io/StarRo-simulator/；main；本次未直接更改 Pages 或 Supabase。
- [Actions 48265081659](https://github.com/KuYun1986/StarRo-simulator/actions/runs/48265081659) completed SUCCESS；workflow .github/workflows/ui-acceptance.yml：Node 22、Playwright 1.56.1、axe-core 4.10.3、unit/材料/瀏覽器及 contrast enforce。Codex 先前報告 32 unit、19 browser scenarios、36 contrast scans；此次未重跑，計數以日誌為準。
- collection-cloud-readiness.cjs 的正式公網探測是選用 workflow_dispatch；CI 通過不代表 Google OAuth/RLS 的正式實測成功。Pages HTTP 檢查亦為 informational，仍應核對實際結果。
- 2026-12-05 曾多次 UI/contrast CI 失敗，12-09 最新提交已通過。早期 disabled Google provider / missing progress table 需在正式環境另驗收。
- 本次只建立文件，未測正式寫入、未更改價格、功能或資料。見 TODO。
