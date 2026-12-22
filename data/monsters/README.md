# RO 怪物圖鑑資料

這是可查閱的公開參考資料，依原始版本列出每一筆怪物編號。Renewal 與 Pre-Renewal 的數值、怪物和掉落各自保留。同編號跨版本可能不同。資料表沒有的繁星專屬怪物、加成或掉率仍待本服資料核對。

- Renewal 有 2,675 筆怪物，Pre-Renewal 有 1,004 筆，跨版本合計 2,676 個不同怪物編號。
- 普通掉落與 MVP 獎勵保留原始順序與以萬分比記錄的數值。地圖對特定怪物指定的額外掉落保留地圖代號與十萬分比數值。實際機率受伺服器倍率、角色條件、額外掉落機制及 MVP 獎勵順序影響。
- MVP 依 rAthena 的 `Modes.Mvp`，其餘標為 `Class`。具備 MVP 獎勵資料的怪物會顯示該表，實際是否發放依相關條件。
- 繁中名稱按怪物或道具編號比對。未提供繁中名稱時沿用原始英文。圖鑑資料保留道具編號和怪物代號以供核對。
- 怪物圖依編號連到 Divine Pride 的公開圖片端點。圖像由原權利人保有，公開資料的 GPL 授權涵蓋本目錄的衍生 JSON。 [圖片來源](https://www.divine-pride.net/) · [編號對應方式](https://github.com/rathena/FluxCP/blob/98cd4b8fd83228c11b36fb3d097b8e0f7c105a8d/lib/Flux/Template.php)

## 來源與授權

- 怪物、掉落與能力資料取自 rAthena Development Team 的 GPL-3.0-or-later 資料定版。 [Renewal 怪物](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/mob_db.yml) · [Pre-Renewal 怪物](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/pre-re/mob_db.yml) · [地圖額外掉落](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/map_drops.yml) · [機率套用程式](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/src/map/mob.cpp)
- 繁中名稱取自 PandasWS 的 GPL-3.0 資料定版。 [繁中怪物與道具名稱](https://github.com/PandasWS/Pandas/tree/292be125d3ad516dc20f4e183a3ab80a0fb918d5/tools/python/db/zh-tw)
- 本目錄的衍生 JSON 按 GNU GPL v3 授權。可使用 Python 3 和 PyYAML 執行下列程式重建，程式固定讀取上述版本。 [授權全文](LICENSE) · [重建程式](../../tools/import-monster-encyclopedia.py)

```sh
python3 tools/import-monster-encyclopedia.py
```
