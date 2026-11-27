export const MAIN_HTML = String.raw`<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>AGY — Anti-Gravity Web</title>
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='16' fill='%230a0a0a'/%3E%3Ccircle cx='16' cy='16' r='6' fill='none' stroke='%23ffffff' stroke-width='2.2'/%3E%3Ccircle cx='16' cy='16' r='2' fill='%23ffffff'/%3E%3C/svg%3E" />
  <style>
    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    :root {
      --bg: #ffffff;
      --surface: #f4f4f5;
      --ink: #0a0a0a;
      --muted: #71717a;
      --border: #e4e4e7;
      --border-strong: #0a0a0a;
      --radius-pill: 9999px;
      --ease: cubic-bezier(0.22, 1, 0.36, 1);
      --spring: cubic-bezier(0.34, 1.46, 0.64, 1);
    }

    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: var(--bg);
      color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans TC", "PingFang TC", "Segoe UI", sans-serif;
      -webkit-font-smoothing: antialiased;
    }

    /* ===== Landing Screen: Pure Minimal Monochrome Capsule + Confirm Button ===== */
    #landing {
      position: fixed;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: var(--bg);
      transition: opacity 0.42s var(--ease), transform 0.42s var(--ease);
      z-index: 20;
    }

    #landing.hidden {
      opacity: 0;
      transform: scale(0.95);
      pointer-events: none;
    }

    .capsule-form {
      width: 100%;
      max-width: 660px;
      height: 68px;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 8px 8px 22px;
      background: var(--bg);
      border: 1.75px solid var(--border-strong);
      border-radius: var(--radius-pill);
      transition: transform 0.28s var(--ease), box-shadow 0.28s var(--ease), opacity 0.3s ease;
    }

    .capsule-form:focus-within {
      transform: translateY(-1px);
      box-shadow: 0 0 0 4px rgba(10, 10, 10, 0.08);
    }

    .capsule-icon {
      flex-shrink: 0;
      color: var(--ink);
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0.72;
    }

    .capsule-input {
      flex: 1;
      min-width: 0;
      height: 100%;
      border: none;
      outline: none;
      background: transparent;
      color: var(--ink);
      font-size: 17px;
      font-weight: 500;
      letter-spacing: -0.01em;
    }

    .capsule-input::placeholder {
      color: var(--muted);
      font-weight: 400;
    }

    .capsule-submit {
      flex-shrink: 0;
      height: 52px;
      padding: 0 26px;
      border: 1.5px solid var(--ink);
      border-radius: var(--radius-pill);
      background: var(--ink);
      color: var(--bg);
      font-size: 15px;
      font-weight: 600;
      letter-spacing: 0.02em;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
      transition: background 0.2s var(--ease), color 0.2s var(--ease), transform 0.16s var(--ease);
    }

    .capsule-submit:hover {
      background: #27272a;
      border-color: #27272a;
    }

    .capsule-submit:active {
      transform: scale(0.96);
    }

    .capsule-submit:disabled {
      opacity: 0.7;
      cursor: wait;
    }

    /* ===== Flying Launch Animations ===== */
    .flying-arrow {
      position: fixed;
      z-index: 80;
      pointer-events: none;
      width: 34px;
      height: 34px;
      border-radius: 9999px;
      background: var(--ink);
      color: var(--bg);
      display: flex;
      align-items: center;
      justify-content: center;
      will-change: transform, opacity;
    }

    .flying-domain {
      position: fixed;
      z-index: 75;
      pointer-events: none;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      height: 38px;
      padding: 0 14px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.96);
      border: 1.5px solid var(--ink);
      color: var(--ink);
      font-size: 13.5px;
      font-weight: 600;
      white-space: nowrap;
      will-change: transform, opacity;
    }

    /* ===== Translucent Frosted Loading Overlay ===== */
    #loading {
      position: fixed;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(255, 255, 255, 0.60);
      backdrop-filter: blur(5px);
      -webkit-backdrop-filter: blur(5px);
      z-index: 35;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.32s var(--ease);
    }

    #loading.visible {
      opacity: 1;
      pointer-events: auto;
    }

    .loading-pill {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      padding: 14px 24px;
      border-radius: var(--radius-pill);
      border: 1.5px solid var(--ink);
      background: rgba(255, 255, 255, 0.96);
      color: var(--ink);
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0.01em;
    }

    .spin {
      animation: spin 0.95s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* ===== Quirky Error Overlay ===== */
    #error-view {
      position: fixed;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: rgba(255, 255, 255, 0.96);
      z-index: 40;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.28s var(--ease);
    }

    #error-view.visible {
      opacity: 1;
      pointer-events: auto;
    }

    .error-card {
      width: 100%;
      max-width: 480px;
      padding: 32px 28px;
      border: 1.75px solid var(--ink);
      border-radius: 32px;
      background: var(--bg);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 16px;
    }

    .error-badge {
      width: 56px;
      height: 56px;
      border-radius: var(--radius-pill);
      background: var(--ink);
      color: var(--bg);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .error-title {
      font-size: 19px;
      font-weight: 700;
      line-height: 1.45;
      color: var(--ink);
    }

    .error-sub {
      font-size: 13px;
      color: var(--muted);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      word-break: break-all;
      max-width: 100%;
    }

    .error-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 6px;
      flex-wrap: wrap;
      justify-content: center;
    }

    .btn-mono {
      height: 44px;
      padding: 0 20px;
      border-radius: var(--radius-pill);
      border: 1.5px solid var(--ink);
      background: var(--ink);
      color: var(--bg);
      font-size: 14px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      transition: transform 0.16s var(--ease), background 0.18s ease, color 0.18s ease;
      text-decoration: none;
    }

    .btn-mono:hover {
      background: #27272a;
    }

    .btn-mono:active {
      transform: scale(0.96);
    }

    .btn-mono.outline {
      background: var(--bg);
      color: var(--ink);
    }

    .btn-mono.outline:hover {
      background: var(--surface);
    }

    /* ===== Embedded Target Site Stage ===== */
    #stage-wrap {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      background: var(--surface);
      z-index: 10;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.32s var(--ease);
    }

    #stage-wrap.active {
      opacity: 1;
      pointer-events: auto;
    }

    #stage-frame {
      width: 100%;
      height: 100%;
      border: none;
      display: block;
      background: #ffffff;
    }

    /* ===== Floating Monochrome Streamlined Dock ===== */
    #dock {
      position: fixed;
      top: 14px;
      left: 50%;
      transform: translate(-50%, -18px) scale(0.96);
      opacity: 0;
      pointer-events: none;
      z-index: 50;
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 6px;
      background: rgba(255, 255, 255, 0.94);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1.5px solid var(--ink);
      border-radius: var(--radius-pill);
      transition: opacity 0.34s var(--ease), transform 0.42s var(--spring);
      max-width: calc(100vw - 20px);
    }

    #dock.visible {
      opacity: 1;
      transform: translate(-50%, 0) scale(1);
      pointer-events: auto;
    }

    .dock-btn {
      height: 36px;
      padding: 0 12px;
      border-radius: var(--radius-pill);
      border: 1px solid transparent;
      background: transparent;
      color: var(--ink);
      font-size: 13px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      white-space: nowrap;
      transition: background 0.16s ease, color 0.16s ease, transform 0.14s var(--ease);
      text-decoration: none;
    }

    .dock-btn:hover {
      background: var(--surface);
    }

    .dock-btn:active {
      transform: scale(0.95);
    }

    .dock-btn.solid {
      background: var(--ink);
      color: var(--bg);
    }

    .dock-btn.solid:hover {
      background: #27272a;
    }

    .dock-btn.icon-only {
      width: 36px;
      padding: 0;
      justify-content: center;
    }

    .dock-domain {
      max-width: 160px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 500;
    }

    .dock-divider {
      width: 1px;
      height: 18px;
      background: var(--border);
      flex-shrink: 0;
    }

    #dir-arrow {
      transition: transform 0.18s linear;
    }

    /* ===== Auto-fading Bottom Control Hint / Toast Pill ===== */
    #hint-pill {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translate(-50%, 16px);
      opacity: 0;
      pointer-events: none;
      z-index: 45;
      display: inline-flex;
      align-items: center;
      gap: 12px;
      padding: 10px 18px;
      border-radius: var(--radius-pill);
      background: var(--ink);
      color: var(--bg);
      font-size: 12.5px;
      font-weight: 500;
      white-space: nowrap;
      max-width: calc(100vw - 24px);
      overflow: hidden;
      text-overflow: ellipsis;
      transition: opacity 0.35s var(--ease), transform 0.35s var(--ease);
    }

    #hint-pill.visible {
      opacity: 0.94;
      transform: translate(-50%, 0);
    }

    .hint-item {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    @media (max-width: 600px) {
      .capsule-form {
        height: 60px;
        padding: 6px 6px 6px 16px;
      }
      .capsule-input {
        font-size: 15px;
      }
      .capsule-submit {
        height: 46px;
        padding: 0 18px;
        font-size: 14px;
      }
      .dock-domain {
        max-width: 82px;
      }
      .hide-sm {
        display: none;
      }
      #hint-pill {
        font-size: 11.5px;
        padding: 9px 14px;
        gap: 8px;
      }
    }
  </style>
</head>
<body>
  <!-- Landing Screen: Strictly ONLY Big Capsule Input + Confirm Button -->
  <main id="landing">
    <form id="url-form" class="capsule-form" autocomplete="off" novalidate>
      <span class="capsule-icon" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/>
          <path d="M2 12h20"/>
        </svg>
      </span>
      <input
        id="url-input"
        class="capsule-input"
        type="text"
        inputmode="url"
        spellcheck="false"
        placeholder="輸入網址，例如 example.com"
        aria-label="網址輸入框"
        autofocus
      />
      <button id="submit-btn" class="capsule-submit" type="submit">
        <span>確定</span>
        <svg id="submit-arrow" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 12h14"/>
          <path d="m12 5 7 7-7 7"/>
        </svg>
      </button>
    </form>
  </main>

  <!-- Translucent Loading Overlay -->
  <div id="loading" aria-live="polite">
    <div class="loading-pill">
      <svg class="spin" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
      </svg>
      <span id="loading-text">正在擷取目標重力場...</span>
    </div>
  </div>

  <!-- Quirky Error Overlay -->
  <section id="error-view" role="alert">
    <div class="error-card">
      <div class="error-badge" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <path d="m15 9-6 6"/>
          <path d="m9 9 6 6"/>
        </svg>
      </div>
      <h2 id="error-title" class="error-title">找不到這個網站！</h2>
      <p id="error-sub" class="error-sub"></p>
      <div class="error-actions">
        <button id="error-back-btn" class="btn-mono" type="button">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <path d="m12 19-7-7 7-7"/>
            <path d="M19 12H5"/>
          </svg>
          <span>換個網址</span>
        </button>
        <button id="error-retry-btn" class="btn-mono outline" type="button">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
            <path d="M3 3v5h5"/>
          </svg>
          <span>再試一次</span>
        </button>
      </div>
    </div>
  </section>

  <!-- Target Website Stage -->
  <div id="stage-wrap">
    <iframe
      id="stage-frame"
      sandbox="allow-scripts allow-same-origin"
      referrerpolicy="no-referrer"
      title="AGY Gravity Stage"
    ></iframe>
  </div>

  <!-- Floating Streamlined Monochrome Control Dock -->
  <nav id="dock" aria-label="重力控制台">
    <button id="dock-home" class="dock-btn icon-only" type="button" title="返回首頁">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m12 19-7-7 7-7"/>
        <path d="M19 12H5"/>
      </svg>
    </button>
    <div class="dock-divider"></div>
    <button id="dock-url" class="dock-btn" type="button" title="切換網址">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"/>
        <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/>
        <path d="M2 12h20"/>
      </svg>
      <span id="dock-domain" class="dock-domain">example.com</span>
    </button>
    <div class="dock-divider"></div>
    <button id="dock-flip" class="dock-btn solid" type="button" title="點擊隨機翻轉重力">
      <svg id="dir-arrow" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 5v14"/>
        <path d="m19 12-7 7-7-7"/>
      </svg>
      <span id="dir-text" class="hide-sm">向下</span>
    </button>
    <button id="dock-sensor" class="dock-btn" type="button" title="體感重力開關（搖晃／傾斜裝置控制重力）" aria-pressed="false">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="7" y="4" width="10" height="16" rx="2"/>
        <path d="M11 17h2"/>
        <path d="M3 9c-.8 1.8-.8 4.2 0 6"/>
        <path d="M21 9c.8 1.8.8 4.2 0 6"/>
      </svg>
      <span id="sensor-text" class="hide-sm">體感</span>
    </button>
    <button id="dock-reset" class="dock-btn icon-only" type="button" title="重新掉落">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
        <path d="M3 3v5h5"/>
      </svg>
    </button>
    <a class="dock-btn icon-only" href="https://github.com/wusui1325-dotcom/agy-wusper" target="_blank" rel="noopener noreferrer" title="GitHub 開源庫">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/>
        <path d="M9 18c-4.51 2-5-2-7-2"/>
      </svg>
    </a>
  </nav>

  <!-- Brief Control Hint / Status Toast -->
  <div id="hint-pill" aria-hidden="true"></div>

  <script>
    (function () {
      const landing = document.getElementById('landing');
      const form = document.getElementById('url-form');
      const input = document.getElementById('url-input');
      const submitBtn = document.getElementById('submit-btn');
      const submitArrow = document.getElementById('submit-arrow');
      const loading = document.getElementById('loading');
      const loadingText = document.getElementById('loading-text');
      const errorView = document.getElementById('error-view');
      const errorTitle = document.getElementById('error-title');
      const errorSub = document.getElementById('error-sub');
      const errorBackBtn = document.getElementById('error-back-btn');
      const errorRetryBtn = document.getElementById('error-retry-btn');
      const stageWrap = document.getElementById('stage-wrap');
      const stageFrame = document.getElementById('stage-frame');
      const dock = document.getElementById('dock');
      const dockHome = document.getElementById('dock-home');
      const dockUrl = document.getElementById('dock-url');
      const dockDomain = document.getElementById('dock-domain');
      const dockFlip = document.getElementById('dock-flip');
      const dockSensor = document.getElementById('dock-sensor');
      const sensorText = document.getElementById('sensor-text');
      const dockReset = document.getElementById('dock-reset');
      const dirArrow = document.getElementById('dir-arrow');
      const dirText = document.getElementById('dir-text');
      const hintPill = document.getElementById('hint-pill');

      const DEFAULT_HINT_HTML =
        '<span class="hint-item"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>點擊：四向重力</span>' +
        '<span>·</span>' +
        '<span class="hint-item"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>拖動：黑洞中心</span>';

      const QUIRKY_NOT_FOUND = [
        '重力雷達掃描完畢：這個網站疑似被黑洞吸走了，連個 <div> 都沒剩。',
        '404 物理法則失效：我們派牛頓去找這個網址，結果他也迷路了。',
        '找不到這個網站！它可能已經加速到第二宇宙速度，逃離網際網路了。',
        'DNS 雙手一攤表示查無此站，要不要檢查一下是不是手滑多打了神秘咒語？',
        '目標伺服器已進入平行宇宙，目前無法對它施加任何萬有引力。',
        '這個網址空空如也——連空氣阻力都抓不到半個位元組！'
      ];

      const QUIRKY_RATE_LIMITED = [
        '對面網站察覺我們想把它的按鈕摔到地上，緊急開啟防機器人結界（429 限流）！換個網站或稍後再試吧。',
        '這個網站的保鑣攔住了我們的重力場（HTTP 429），不妨先試試 wikipedia.org 或 github.com！'
      ];

      const QUIRKY_BLOCKED = [
        '對面網站設了反重力防護罩（HTTP 403），拒絕讓外部代理把它的頁面拆下來玩！'
      ];

      const QUIRKY_INVALID = [
        '這串字看起來不像網址，比較像貓咪從鍵盤上優雅走過留下的傑作。',
        '請給我一個真正的網址（像 example.com），我沒辦法對純空氣施加重力！',
        '重力引擎一臉困惑：這不是合法網址，牛頓看了都搖頭。'
      ];

      const QUIRKY_SELF = [
        '禁止套娃！你想在重力場裡打開重力場，讓宇宙發生遞迴崩潰嗎？'
      ];

      let currentUrl = '';
      let lastHtml = '';
      let hintTimer = null;
      let loadFallbackTimer = null;

      // ===== Launch Animations: Arrow 720° Spin Fly-Out + Elastic Domain Rise =====
      function playLaunchAnimations(hostname) {
        if (landing.classList.contains('hidden')) return;

        // 1) Arrow flies up & spins 2 full rotations (720deg) smoothly out!
        const arrowRect = submitArrow.getBoundingClientRect();
        if (arrowRect.width > 0) {
          const flyer = document.createElement('div');
          flyer.className = 'flying-arrow';
          flyer.style.left = (arrowRect.left + arrowRect.width / 2 - 17) + 'px';
          flyer.style.top = (arrowRect.top + arrowRect.height / 2 - 17) + 'px';
          flyer.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
          document.body.appendChild(flyer);
          submitArrow.style.opacity = '0';

          const anim = flyer.animate([
            { transform: 'translate3d(0px, 0px, 0) rotate(0deg) scale(1)', opacity: 1, offset: 0 },
            { transform: 'translate3d(18px, -38px, 0) rotate(240deg) scale(1.2)', opacity: 1, offset: 0.34 },
            { transform: 'translate3d(76px, -96px, 0) rotate(540deg) scale(0.92)', opacity: 0.9, offset: 0.70 },
            { transform: 'translate3d(170px, -170px, 0) rotate(720deg) scale(0.35)', opacity: 0, offset: 1 }
          ], {
            duration: 740,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards'
          });
          anim.onfinish = () => {
            flyer.remove();
            submitArrow.style.opacity = '';
          };
        }

        // 2) Entered domain springs elastically from the input box up to the top dock domain slot!
        const inputRect = input.getBoundingClientRect();
        if (inputRect.width > 0) {
          const pill = document.createElement('div');
          pill.className = 'flying-domain';
          pill.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg><span></span>';
          pill.querySelector('span').textContent = hostname;
          document.body.appendChild(pill);

          const pillRect = pill.getBoundingClientRect();
          const startX = inputRect.left;
          const startY = inputRect.top + (inputRect.height - pillRect.height) / 2;

          // Target position matches #dock-domain inside the top centered floating dock
          const targetX = window.innerWidth / 2 - pillRect.width / 2 - 22;
          const targetY = 20;

          pill.style.left = startX + 'px';
          pill.style.top = startY + 'px';

          const dx = targetX - startX;
          const dy = targetY - startY;

          const domainAnim = pill.animate([
            { transform: 'translate3d(0px, 0px, 0) scale(1.08)', opacity: 0.95, offset: 0 },
            { transform: 'translate3d(' + (dx * 0.88).toFixed(1) + 'px, ' + (dy - 14).toFixed(1) + 'px, 0) scale(1.02)', opacity: 1, offset: 0.62 },
            { transform: 'translate3d(' + dx.toFixed(1) + 'px, ' + (dy + 5).toFixed(1) + 'px, 0) scale(0.98)', opacity: 1, offset: 0.82 },
            { transform: 'translate3d(' + dx.toFixed(1) + 'px, ' + dy.toFixed(1) + 'px, 0) scale(1)', opacity: 0, offset: 1 }
          ], {
            duration: 680,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards'
          });
          domainAnim.onfinish = () => pill.remove();
        }
      }

      // ===== Motion / Shake Gravity Sensor (4-Source: Generic Sensor API Accelerometer + devicemotion + deviceorientationabsolute + deviceorientation) =====
      let sensorOn = false;
      let activeSensorSource = null;
      let hwAccel = null;
      let smoothGx = 0;
      let smoothGy = 1.35;
      let lastSendTs = 0;
      let prevAx = null, prevAy = null, prevAz = null;
      let prevBeta = null, prevGamma = null;

      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

      function postToStage(msg) {
        try {
          if (stageFrame.contentWindow) {
            stageFrame.contentWindow.postMessage(msg, '*');
          }
        } catch (_) {}
      }

      function showToast(htmlOrText, duration) {
        clearTimeout(hintTimer);
        hintPill.innerHTML = htmlOrText;
        hintPill.classList.add('visible');
        hintTimer = setTimeout(() => {
          hintPill.classList.remove('visible');
        }, duration || 3400);
      }

      function emitGravityVector(rawGx, rawGy, impX, impY, impZ) {
        const now = performance.now();
        const hasShake = Math.hypot(impX || 0, impY || 0, impZ || 0) > 0.8;
        if (!hasShake && now - lastSendTs < 24) return;
        lastSendTs = now;

        smoothGx = smoothGx * 0.50 + Math.max(-2.6, Math.min(2.6, rawGx)) * 0.50;
        smoothGy = smoothGy * 0.50 + Math.max(-2.6, Math.min(2.6, rawGy)) * 0.50;

        postToStage({
          type: 'agy:sensor_data',
          gx: smoothGx,
          gy: smoothGy,
          impX: impX || 0,
          impY: impY || 0,
          impZ: impZ || 0
        });

        if (Math.hypot(smoothGx, smoothGy) > 0.16) {
          const deg = Math.atan2(smoothGy, smoothGx) * (180 / Math.PI) - 90;
          dirArrow.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)';
        }
      }

      function processAccelReading(ax, ay, az, linX, linY, linZ, useIOSSign) {
        const rawGx = useIOSSign ? (ax / 9.8) * 1.85 : (-ax / 9.8) * 1.85;
        const rawGy = useIOSSign ? (-ay / 9.8) * 1.85 : (ay / 9.8) * 1.85;

        let impX = 0, impY = 0, impZ = 0;
        if (prevAx !== null) {
          const dx = ax - prevAx;
          const dy = ay - prevAy;
          const dz = az - prevAz;
          if (Math.hypot(dx, dy, dz) > 3.0) {
            impX = Math.max(-24, Math.min(24, (useIOSSign ? dx : -dx) * 1.3));
            impY = Math.max(-24, Math.min(24, (useIOSSign ? -dy : dy) * 1.3));
            impZ = Math.min(22, Math.abs(dz) * 1.15);
          }
        }
        prevAx = ax;
        prevAy = ay;
        prevAz = az;

        if (linX != null || linY != null) {
          const lx = linX || 0, ly = linY || 0, lz = linZ || 0;
          if (Math.hypot(lx, ly, lz) > 2.6) {
            impX += Math.max(-18, Math.min(18, (useIOSSign ? lx : -lx) * 1.35));
            impY += Math.max(-18, Math.min(18, (useIOSSign ? -ly : ly) * 1.35));
            impZ = Math.max(impZ, Math.min(18, Math.abs(lz) * 1.1));
          }
        }

        emitGravityVector(rawGx, rawGy, impX, impY, impZ);
      }

      function onDeviceMotion(e) {
        if (!sensorOn || activeSensorSource === 'accelerometer') return;
        const ag = e.accelerationIncludingGravity;
        if (!ag || (ag.x == null && ag.y == null)) return;
        if (!activeSensorSource) activeSensorSource = 'devicemotion';
        const lin = e.acceleration || {};
        processAccelReading(ag.x || 0, ag.y || 0, ag.z || 0, lin.x, lin.y, lin.z, isIOS);
      }

      function onDeviceOrientation(e) {
        if (!sensorOn || activeSensorSource === 'accelerometer' || activeSensorSource === 'devicemotion') return;
        if (e.beta == null && e.gamma == null) return;
        if (!activeSensorSource) activeSensorSource = 'orientation';

        const beta = e.beta || 0;
        const gamma = e.gamma || 0;
        const rad = Math.PI / 180;
        const gx = Math.sin(gamma * rad) * 1.85;
        const gy = Math.sin(beta * rad) * 1.85;

        let impX = 0, impY = 0;
        if (prevBeta !== null) {
          const db = beta - prevBeta;
          const dg = gamma - prevGamma;
          if (Math.hypot(db, dg) > 9) {
            impX = Math.max(-20, Math.min(20, dg * 0.5));
            impY = Math.max(-20, Math.min(20, db * 0.5));
          }
        }
        prevBeta = beta;
        prevGamma = gamma;

        emitGravityVector(gx, gy, impX, impY, 0);
      }

      function setSensorUI(active) {
        sensorOn = active;
        dockSensor.classList.toggle('solid', active);
        dockSensor.setAttribute('aria-pressed', active ? 'true' : 'false');
        dockFlip.classList.toggle('solid', !active);
        sensorText.textContent = active ? '體感開' : '體感';
        if (active) {
          dirText.textContent = '遙感中';
        }
        postToStage({ type: 'agy:sensor_toggle', enabled: active });
      }

      function disableSensor() {
        if (!sensorOn) return;
        window.removeEventListener('devicemotion', onDeviceMotion, true);
        window.removeEventListener('deviceorientationabsolute', onDeviceOrientation, true);
        window.removeEventListener('deviceorientation', onDeviceOrientation, true);
        if (hwAccel) {
          try { hwAccel.stop(); } catch (_) {}
          hwAccel = null;
        }
        activeSensorSource = null;
        prevAx = prevAy = prevAz = prevBeta = prevGamma = null;
        setSensorUI(false);
      }

      async function toggleSensor() {
        if (sensorOn) {
          disableSensor();
          showToast('已關閉體感重力，恢復點擊四向切換', 2200);
          return;
        }

        if (isIOS && typeof window.DeviceMotionEvent !== 'undefined' && typeof window.DeviceMotionEvent.requestPermission === 'function') {
          try {
            const perm = await window.DeviceMotionEvent.requestPermission();
            if (perm !== 'granted') {
              showToast('請在 Safari 允許「動作與方向存取」權限', 3200);
              return;
            }
          } catch (_) {
            showToast('iOS 拒絕動作權限，請重新整理後再試', 3200);
            return;
          }
        }

        activeSensorSource = null;
        prevAx = prevAy = prevAz = prevBeta = prevGamma = null;
        setSensorUI(true);

        // Source 1: W3C Generic Sensor API (Accelerometer) — Chrome Android native hardware sensor
        let sensorErrMsg = '';
        if (typeof window.Accelerometer === 'function') {
          try {
            hwAccel = new window.Accelerometer({ frequency: 60 });
            hwAccel.addEventListener('reading', function () {
              if (!sensorOn) return;
              activeSensorSource = 'accelerometer';
              processAccelReading(hwAccel.x || 0, hwAccel.y || 0, hwAccel.z || 0, null, null, null, false);
            });
            hwAccel.addEventListener('error', function (ev) {
              sensorErrMsg = (ev.error && ev.error.name) ? ev.error.name : 'SensorError';
            });
            hwAccel.start();
          } catch (err) {
            sensorErrMsg = err && err.name ? err.name : 'InitError';
          }
        }

        // Sources 2, 3, 4: Standard DOM motion & orientation events
        window.addEventListener('devicemotion', onDeviceMotion, true);
        window.addEventListener('deviceorientationabsolute', onDeviceOrientation, true);
        window.addEventListener('deviceorientation', onDeviceOrientation, true);

        showToast('體感重力已開啟：傾斜或搖晃手機控制重力！', 2600);

        setTimeout(() => {
          if (sensorOn && !activeSensorSource) {
            const extra = sensorErrMsg ? (' (' + sensorErrMsg + ')') : '';
            showToast(sensorErrMsg === 'NotAllowedError' ? 'Chrome 封鎖了動作感測器：請到 Chrome 設定 → 網站設定 → 動作感測器開啟' : ('未收到感測器訊號' + extra + '，請確認感測器權限'), 4600);
          }
        }, 2000);
      }

      function pick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
      }

      function normalizeUrl(raw) {
        const trimmed = (raw || '').trim();
        if (!trimmed) return null;
        if (/\s/.test(trimmed)) return null;
        let candidate = trimmed;
        if (!/^https?:\/\//i.test(candidate)) {
          candidate = 'https://' + candidate;
        }
        try {
          const u = new URL(candidate);
          if (!u.hostname || !u.hostname.includes('.')) return null;
          return u.href;
        } catch (_) {
          return null;
        }
      }

      function showError(msg, detail) {
        clearTimeout(loadFallbackTimer);
        loading.classList.remove('visible');
        errorTitle.textContent = msg;
        errorSub.textContent = detail || '';
        errorView.classList.add('visible');
      }

      function hideError() {
        errorView.classList.remove('visible');
      }

      function goHome() {
        clearTimeout(loadFallbackTimer);
        disableSensor();
        hideError();
        loading.classList.remove('visible');
        dock.classList.remove('visible');
        hintPill.classList.remove('visible');
        stageWrap.classList.remove('active');
        stageFrame.srcdoc = '';
        landing.classList.remove('hidden');
        try {
          history.replaceState(null, '', '/');
        } catch (_) {}
        setTimeout(() => {
          input.focus();
          input.select();
        }, 120);
      }

      function mountHtml(html, finalHost, url) {
        clearTimeout(loadFallbackTimer);
        lastHtml = html;
        dockDomain.textContent = finalHost;
        dirArrow.style.transform = 'rotate(0deg)';
        dirText.textContent = sensorOn ? '遙感中' : '向下';

        loadingText.textContent = '正在等待頁面資源完整載入...';
        loading.classList.add('visible');

        stageFrame.srcdoc = '';
        requestAnimationFrame(() => {
          stageFrame.srcdoc = html;
        });

        landing.classList.add('hidden');
        stageWrap.classList.add('active');
        dock.classList.add('visible');

        loadFallbackTimer = setTimeout(() => {
          loading.classList.remove('visible');
        }, 7200);

        try {
          history.replaceState(null, '', '/?url=' + encodeURIComponent(url));
        } catch (_) {}
      }

      async function loadSite(rawInput, animateFromLanding) {
        hideError();
        const url = normalizeUrl(rawInput);
        if (!url) {
          showError(pick(QUIRKY_INVALID), rawInput ? ('輸入內容：' + rawInput) : '請輸入有效網址');
          return;
        }

        const parsed = new URL(url);
        if (parsed.hostname === location.hostname) {
          showError(pick(QUIRKY_SELF), parsed.hostname);
          return;
        }

        currentUrl = url;
        submitBtn.disabled = true;

        if (animateFromLanding) {
          playLaunchAnimations(parsed.hostname);
          dockDomain.textContent = parsed.hostname;
          setTimeout(() => {
            landing.classList.add('hidden');
            dock.classList.add('visible');
          }, 220);
        }

        loadingText.textContent = '正在擷取 ' + parsed.hostname + ' ...';
        setTimeout(() => {
          if (submitBtn.disabled) loading.classList.add('visible');
        }, animateFromLanding ? 340 : 0);

        try {
          const res = await fetch('/api/proxy?url=' + encodeURIComponent(url), {
            headers: { 'X-Agy-Client': '1' }
          });

          const ct = res.headers.get('content-type') || '';
          if (!res.ok || ct.includes('application/json')) {
            let errDetail = 'HTTP ' + res.status;
            let customMsg = null;
            try {
              const data = await res.json();
              if (data.detail) errDetail = data.detail;
              if (data.code === 'SELF_LOOP') customMsg = pick(QUIRKY_SELF);
              else if (data.code === 'RATE_LIMITED') customMsg = pick(QUIRKY_RATE_LIMITED);
              else if (data.code === 'BLOCKED') customMsg = pick(QUIRKY_BLOCKED);
            } catch (_) {}
            dock.classList.remove('visible');
            showError(customMsg || pick(QUIRKY_NOT_FOUND), parsed.hostname + ' · ' + errDetail);
            return;
          }

          const html = await res.text();
          const finalUrl = res.headers.get('X-Agy-Final-Url') || url;
          let finalHost = parsed.hostname;
          try { finalHost = new URL(finalUrl).hostname; } catch (_) {}

          mountHtml(html, finalHost, url);
        } catch (err) {
          dock.classList.remove('visible');
          showError(pick(QUIRKY_NOT_FOUND), parsed.hostname + ' · 連線中斷');
        } finally {
          submitBtn.disabled = false;
        }
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        loadSite(input.value, true);
      });

      errorBackBtn.addEventListener('click', goHome);
      errorRetryBtn.addEventListener('click', function () {
        if (currentUrl) loadSite(currentUrl, false);
        else goHome();
      });

      dockHome.addEventListener('click', goHome);
      dockUrl.addEventListener('click', goHome);
      dockSensor.addEventListener('click', toggleSensor);
      dockReset.addEventListener('click', function () {
        if (lastHtml && currentUrl) {
          mountHtml(lastHtml, dockDomain.textContent, currentUrl);
        } else if (currentUrl) {
          loadSite(currentUrl, false);
        }
      });
      dockFlip.addEventListener('click', function () {
        if (sensorOn) disableSensor();
        postToStage({ type: 'agy:flip' });
      });

      const ROT_MAP = { down: 0, left: 90, up: 180, right: 270 };
      window.addEventListener('message', function (e) {
        if (!e.data || typeof e.data !== 'object') return;
        if (e.data.type === 'agy:load_progress') {
          loadingText.textContent = '正在載入網頁資源 (' + e.data.loaded + '/' + e.data.total + ')...';
        } else if (e.data.type === 'agy:resources_loaded') {
          clearTimeout(loadFallbackTimer);
          loading.classList.remove('visible');
          showToast('載入完成 · 3 秒後釋放重力...', 3200);
        } else if (e.data.type === 'agy:countdown') {
          showToast('載入完成 · ' + e.data.sec + ' 秒後釋放重力...', 1200);
        } else if (e.data.type === 'agy:ready') {
          clearTimeout(loadFallbackTimer);
          loading.classList.remove('visible');
          showToast(DEFAULT_HINT_HTML, 4000);
          if (sensorOn) {
            postToStage({ type: 'agy:sensor_toggle', enabled: true });
          }
        } else if (e.data.type === 'agy:gravity' && !sensorOn) {
          const deg = ROT_MAP[e.data.dir] || 0;
          dirArrow.style.transform = 'rotate(' + deg + 'deg)';
          dirText.textContent = e.data.label || '重力';
        } else if (e.data.type === 'agy:attractor') {
          if (e.data.active) {
            dirText.textContent = '吸引中';
          } else if (sensorOn) {
            dirText.textContent = '遙感中';
          }
        }
      });

      const params = new URLSearchParams(location.search);
      const initialUrl = params.get('url');
      if (initialUrl) {
        input.value = initialUrl;
        loadSite(initialUrl, false);
      }
    })();
  </script>
</body>
</html>
`;
