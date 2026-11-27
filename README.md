# AGY — Anti-Gravity Web Sandbox (`agy.wusper.com`)

輸入任何網址，在網頁內直接載入該網站並解除所有物理束縛——原本的按鈕與互動全部失效，所有按鈕、組件、文字、圖片與背景都會瞬間進入 2D 重力環境往下墜落並互相碰撞。

Live Demo: **https://agy.wusper.com**

## 功能特色

- **現代黑白平面流線體 UI**：極簡純黑白設計，每個按鈕與項目都配有線條 Icon；首屏僅保留單一大膠囊網址輸入框與確定按鈕。
- **站內無重導向載入**：透過 Cloudflare Workers 代理擷取並安全淨化目標網頁，在當前頁面內完整呈現，絕不 301 重導向。找不到網站時顯示搞怪提示文案。
- **零原站互動 + 全元件物理重力**：自動鎖死原站所有點擊與表單事件，將按鈕、文字、圖片、元件與背景切片轉化為具真實碰撞體積的 Matter.js 剛體並受重力墜落。
- **點擊隨機翻轉四向重力**：輕點畫面任意位置，重力立即隨機切換至上、下、左、右其中一個新方向。
- **拖動生成重力黑洞**：按住並拖動畫面，指尖／游標所在位置會即時成為重力中心，持續吸引畫面中的所有物件。

## 技術架構

- **Edge Runtime**: Cloudflare Workers (`src/index.js`)
- **Frontend UI**: 原生 HTML / CSS / SVG（現代黑白平面流線體設計，`src/ui.js`）
- **Physics Engine**: Matter.js + 自研 DOM 解構與剛體同步引擎（`src/physics.js`）

## 本地開發與部署

```bash
npm install
npm run dev      # 本地啟動 Cloudflare Worker
npm run deploy   # 部署至 Cloudflare Workers (agy.wusper.com)
```

## License

MIT
