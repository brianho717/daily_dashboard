# 日常通勤 Dashboard（Daily Dashboard）

專為香港日常通勤與假日出行設計的 Mobile-first PWA Dashboard，即時顯示日期、香港天文台天氣及九巴／城巴官方實時到站預報。

## 功能特色

- **即時天氣與日期**：串接香港天文台（HKO）官方 API，顯示今天日期與星期、即時分區溫度（預設「沙田」，可於設定檔修改）、當日高低溫、天氣圖示與生效中的天氣警告。
- **三大情境 Tab**：**上班 / 下班 / 假日**，開啟時依香港時間自動切換（平日中午前預設「上班」、平日午後預設「下班」、週末預設「假日」）。
- **分地點即時刷新**：每個 Tab 擁有獨立的地點選項並自動記住上次選擇；切換地點或 Tab 會立即重新載入對應巴士路線的未來 3 班車到站倒數與預計時間，並顯示該站車費，同時支援手動刷新及每 20 秒自動更新。
- **純靜態 + PWA**：免後端、免 API Key，支援深淺色自動／手動切換，可免費部署至 GitHub Pages 或 Vercel 並「加入手機主畫面」。

## 修改地點與巴士路線

所有地點、路線與天氣測站都集中管理在 `src/config/dashboard.config.json`：

- `weather.station`：香港天文台測站名稱（如 `"沙田"`、`"香港天文台"`、`"觀塘"` 等）。
- `tabs[].locations[].routes[]`：每條路線可設定 `company`（`"KMB"` 或 `"CTB"`）、`route`、`stopId`、`stopName`、`direction`（`"O"` 去程 / `"I"` 回程）與 `serviceType`（九巴通常為 `1`）。

## 本地開發與建置

```bash
npm install
npm run dev
```

建置靜態檔案（輸出至 `dist/`）：

```bash
npm run build
```
