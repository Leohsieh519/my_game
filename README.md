# Device Tycoon · 裝置大亨

Device Tycoon 是繁體中文、橫向畫面優先的科技公司經營模擬遊戲。玩家從 2007 年或更晚的年份創業，設計產品、研發科技、採購與製造元件、經營軟體生態、參與市場競爭，並可將進度儲存在本機或匯出成 `.dtgame`。

完整產品需求在 [docs/SPECIFICATION.md](docs/SPECIFICATION.md)，目前實作狀態在 [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md)，66 項最終驗收對照在 [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)。

## 安裝與開發

需要 Node.js 22 及 pnpm。

```sh
pnpm install
pnpm dev
```

開發伺服器預設位於 `http://127.0.0.1:5173`。

## 檢查、測試與正式建置

```sh
pnpm typecheck
pnpm test
pnpm exec playwright install chromium
pnpm test:e2e
pnpm build
pnpm preview
```

正式靜態檔輸出至 `dist/`。Playwright 會自行啟動本機預覽伺服器；單元測試使用 Node test runner，無須另開瀏覽器。

## Cloudflare Pages 部署

在 Cloudflare Pages 連結此專案後使用以下設定：

- Build command：`pnpm build`
- Build output directory：`dist`
- Root directory：專案根目錄

根目錄的 `wrangler.jsonc` 也已設定相同的專案名稱、相容日期與 `./dist` 輸出目錄，可供 Wrangler 直接部署；正式上線前仍應先在自己的 Cloudflare 帳號確認專案名稱與生產設定。

`functions/api/gemini.ts` 是 Pages Function，部署時會成為同源的 `/api/gemini`。靜態安全標頭由 `public/_headers` 複製到正式建置。部署完成後請在 HTTPS 網址實測新遊戲、存檔、離線重載，以及需要時的 Gemini 連線。

## 安裝 PWA

正式建置會產生 Web App Manifest 與 Service Worker。以支援 PWA 的瀏覽器開啟 HTTPS 部署網址，使用瀏覽器的「安裝應用程式」功能即可安裝。第一次完整載入後，主要遊戲檔會進入離線快取；更新版本會先要求建立更新前存檔，再套用新的 Service Worker。

## Gemini 設定

遊戲即使不設定 Gemini 也可運作；AI 的日常採購、研發、生產、上市與市場行為由本機規則持續執行。Gemini 只負責週期性的高階策略。

1. 部署至 Cloudflare Pages，讓 `/api/gemini` Function 可用。
2. 在遊戲的「設定」頁開啟 Gemini 設定。
3. 輸入模型名稱及最多 10 組 Gemini API Key，儲存後可手動重試策略排程。

Key 保存在該瀏覽器獨立的 `localStorage` 設定中，不會寫入遊戲存檔或 `.dtgame`，也不會打包在網站程式碼內。每次請求會將選定 Key 傳給同源 Function，再由 Function 轉送至 Gemini API。共用或不受信任的裝置不適合保存個人 Key。

排程器限制全域請求速率、輪替多組 Key，並對 408、429、5xx 與網路錯誤採退避重試。回傳結果先通過結構與遊戲共用動作驗證，再以交易方式套用；失敗會保留上一份有效策略。

## 存檔、匯入與匯出

- 多槽存檔位於瀏覽器 IndexedDB。
- 「存檔」頁可下載 `.dtgame` 備份，也可重新匯入。
- 匯入前會檢查格式、版本、數值、引用關係與檔案大小；無效檔不會覆蓋現有存檔。
- 離線進度可設為關閉、讀檔時詢問或自動補算，補算天數可限制在 0–365 日。
- 清除網站資料或瀏覽器儲存空間會移除本機存檔；重要進度應另存 `.dtgame`。

## 架構

- `src/engine/`：唯一遊戲狀態、共用動作驗證、每日模擬及各經營系統。
- `src/data/`：平衡參數、科技目錄及依年份演進的外部供應市場。
- `src/ui/`：React 管理頁面；玩家操作一律送入共用動作層。
- `src/rendering/`：React Three Fiber 產品 3D 視圖。
- `src/services/`：IndexedDB、匯入匯出及 Gemini 策略排程。
- `functions/`：Cloudflare Pages Functions。
- `tests/`：引擎、契約、存檔及瀏覽器端到端測試。

`GameState` 是可儲存的權威狀態。玩家與 AI 共用資金、科技、採購、製造及市場規則；Gemini 只能提出高階策略及既有動作，不能直接改寫狀態或取得額外資源。
