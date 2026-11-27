export const PHYSICS_SCRIPT = String.raw`(function () {
  if (window.__AGY_INIT__) return;
  window.__AGY_INIT__ = true;

  // 1. Immediately block all original website interactions
  const BLOCKED_EVENTS = [
    'click', 'dblclick', 'mousedown', 'mouseup', 'auxclick',
    'contextmenu', 'submit', 'keydown', 'keypress', 'keyup',
    'touchstart', 'touchend', 'touchmove', 'pointerdown', 'pointerup', 'focusin'
  ];

  function isOwnUi(target) {
    if (!target || !target.closest) return false;
    return !!target.closest('#__agy_layer');
  }

  for (const evt of BLOCKED_EVENTS) {
    window.addEventListener(evt, function (e) {
      if (isOwnUi(e.target)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      return false;
    }, true);
  }

  try {
    window.open = function () { return null; };
  } catch (_) {}

  const DIRS = [
    { key: 'down',  x: 0,     y: 1.35, label: '向下' },
    { key: 'up',    x: 0,     y: -1.35, label: '向上' },
    { key: 'left',  x: -1.35, y: 0,    label: '向左' },
    { key: 'right', x: 1.35,  y: 0,    label: '向右' }
  ];

  const CAT_WALL = 0x0001;
  const CAT_BG   = 0x0002;
  const CAT_FG   = 0x0004;

  function notifyParent(payload) {
    try {
      window.parent.postMessage(payload, '*');
    } catch (_) {}
  }

  function isTransparent(bg) {
    if (!bg) return true;
    const s = bg.replace(/\s+/g, '').toLowerCase();
    return s === 'transparent' || s === 'rgba(0,0,0,0)' || s === 'rgba(255,255,255,0)';
  }

  function hasVisibleBorder(cs) {
    const bw = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderRightWidth) +
               parseFloat(cs.borderBottomWidth) + parseFloat(cs.borderLeftWidth);
    if (bw <= 0) return false;
    return cs.borderTopStyle !== 'none' || cs.borderRightStyle !== 'none' ||
           cs.borderBottomStyle !== 'none' || cs.borderLeftStyle !== 'none';
  }

  function isDecorativeGlowLayer(el, cs, rect) {
    const bgImg = (cs.backgroundImage || '').toLowerCase();
    const hasText = !!(el.innerText || el.textContent || '').trim();
    const hasRealMedia = el.tagName === 'IMG' || el.tagName === 'SVG' || el.tagName === 'CANVAS' || el.tagName === 'VIDEO' || !!el.querySelector('img,svg,canvas,video');
    if (!hasText && !hasRealMedia) {
      // Pure CSS gradient/blur glow rings (like Google AI Mode's spinning conic-gradient border)
      if (bgImg.includes('conic-gradient') || (cs.filter && cs.filter.includes('blur('))) {
        return true;
      }
      // Any empty element overflowing an overflow:hidden/clip parent (clipped shimmer/halo effect)
      let p = el.parentElement;
      for (let d = 0; d < 4 && p && p !== document.body; d++, p = p.parentElement) {
        const pcs = window.getComputedStyle(p);
        if (pcs.overflow === 'hidden' || pcs.overflow === 'clip' || pcs.overflowX === 'hidden' || pcs.overflowY === 'hidden') {
          const pr = p.getBoundingClientRect();
          if (pr.width > 0 && pr.height > 0 && (rect.width > pr.width * 1.45 || rect.height > pr.height * 1.45)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function hasVisualBox(cs) {
    return !isTransparent(cs.backgroundColor) ||
           (cs.backgroundImage && cs.backgroundImage !== 'none') ||
           hasVisibleBorder(cs) ||
           (cs.boxShadow && cs.boxShadow !== 'none');
  }

  function wrapLooseTextNodes(root, vw, maxScanY) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const toWrap = [];
    let node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue || !node.nodeValue.trim()) continue;
      const parent = node.parentElement;
      if (!parent) continue;
      const tag = parent.tagName;
      if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TEXTAREA|OPTION|SVG|TITLE)$/i.test(tag)) continue;
      if (parent.closest('svg, #__agy_stage, #__agy_layer')) continue;
      if (parent.children.length > 0) {
        toWrap.push(node);
      }
    }
    for (const tn of toWrap) {
      try {
        const range = document.createRange();
        range.selectNodeContents(tn);
        const rect = range.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4 || rect.bottom < -40 || rect.top > maxScanY || rect.right < -40 || rect.left > vw + 40) {
          continue;
        }
        const span = document.createElement('span');
        span.setAttribute('data-agy-text', '1');
        span.style.display = 'inline-block';
        tn.parentNode.insertBefore(span, tn);
        span.appendChild(tn);
      } catch (_) {}
    }
  }

  function copyEssentialStyles(el, cs, rect) {
    const props = [
      'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight',
      'letterSpacing', 'textAlign', 'textDecoration', 'textTransform',
      'color', 'backgroundColor', 'backgroundImage', 'backgroundSize',
      'backgroundPosition', 'backgroundRepeat', 'borderTop', 'borderRight',
      'borderBottom', 'borderLeft', 'borderRadius', 'boxShadow',
      'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
      'opacity', 'objectFit', 'whiteSpace', 'wordBreak', 'overflowWrap',
      'fill', 'stroke'
    ];
    const snap = {};
    for (const p of props) {
      snap[p] = cs[p];
    }
    snap.display = (cs.display === 'inline') ? 'inline-block' : cs.display;
    snap.flexDirection = cs.flexDirection;
    snap.alignItems = cs.alignItems;
    snap.justifyContent = cs.justifyContent;
    snap.gap = cs.gap;
    snap.rect = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height
    };
    return snap;
  }

  function waitForAllResources() {
    return new Promise(function (resolve) {
      let settled = false;
      function done() {
        if (settled) return;
        settled = true;
        resolve();
      }

      const maxTimer = setTimeout(done, 6500);

      function checkImagesAndFonts() {
        const imgs = Array.from(document.querySelectorAll('img')).filter(function (img) {
          const src = img.currentSrc || img.getAttribute('src') || '';
          return src && !src.startsWith('data:image/gif');
        }).slice(0, 48);

        let total = imgs.length;
        let loaded = 0;

        function report() {
          if (total > 0) {
            notifyParent({ type: 'agy:load_progress', loaded, total });
          }
        }

        const imgPromises = imgs.map(function (img) {
          if (img.complete) {
            loaded++;
            return Promise.resolve();
          }
          return new Promise(function (res) {
            let called = false;
            function fin() {
              if (called) return;
              called = true;
              loaded++;
              report();
              res();
            }
            img.addEventListener('load', fin, { once: true });
            img.addEventListener('error', fin, { once: true });
            setTimeout(fin, 4500);
          });
        });

        report();

        const fontsReady = (document.fonts && document.fonts.ready)
          ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))])
          : Promise.resolve();

        Promise.all([Promise.all(imgPromises), fontsReady]).then(function () {
          clearTimeout(maxTimer);
          done();
        });
      }

      if (document.readyState === 'complete') {
        checkImagesAndFonts();
      } else {
        window.addEventListener('load', checkImagesAndFonts, { once: true });
      }
    });
  }

  function startPhysics() {
    if (window.__AGY_STARTED__) return;
    if (typeof window.Matter === 'undefined') {
      setTimeout(startPhysics, 120);
      return;
    }
    window.__AGY_STARTED__ = true;

    const { Engine, World, Bodies, Body, Events } = window.Matter;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const viewportArea = vw * vh;
    const isNarrow = vw < 640;

    const MAX_SCAN_Y = vh * 10;
    wrapLooseTextNodes(document.body, vw, MAX_SCAN_Y);

    const MEDIA_TAGS = new Set([
      'IMG', 'SVG', 'VIDEO', 'CANVAS', 'FIGURE'
    ]);

    const ATOMIC_TAGS = new Set([
      'IMG', 'SVG', 'VIDEO', 'CANVAS', 'FIGURE',
      'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'HR', 'IFRAME',
      'CODE', 'PRE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
      'AUDIO', 'METER', 'PROGRESS'
    ]);

    const LEAF_CANDIDATES = new Set([
      'A', 'P', 'LI', 'SPAN', 'LABEL', 'STRONG', 'EM', 'B', 'I', 'SMALL',
      'TD', 'TH', 'DT', 'DD', 'FIGCAPTION', 'BLOCKQUOTE', 'TIME', 'MARK',
      'CITE', 'SUMMARY', 'LEGEND', 'CAPTION', 'DIV', 'ARTICLE', 'SECTION'
    ]);

    const foregroundItems = [];
    const bgSlabs = [];
    const chosenSet = new Set();
    const seenImgSrc = new Set();

    function hasChosenAncestor(el) {
      let p = el.parentElement;
      while (p && p !== document.body) {
        if (chosenSet.has(p)) return true;
        p = p.parentElement;
      }
      return false;
    }

    // 1) Compact background shards (separate collision layer)
    const bodyCS = window.getComputedStyle(document.body);
    const htmlCS = window.getComputedStyle(document.documentElement);
    const rootBgColor = !isTransparent(bodyCS.backgroundColor)
      ? bodyCS.backgroundColor
      : (!isTransparent(htmlCS.backgroundColor) ? htmlCS.backgroundColor : '#ffffff');
    const rootBgImage = (bodyCS.backgroundImage && bodyCS.backgroundImage !== 'none')
      ? bodyCS.backgroundImage
      : ((htmlCS.backgroundImage && htmlCS.backgroundImage !== 'none') ? htmlCS.backgroundImage : 'none');

    const bCols = 2;
    const bRows = 2;
    const rawTileW = vw / bCols;
    const rawTileH = vh / bRows;
    for (let r = 0; r < bRows; r++) {
      for (let c = 0; c < bCols; c++) {
        const tile = document.createElement('div');
        tile.setAttribute('data-agy-bg-tile', '1');
        tile.style.backgroundColor = rootBgColor;
        if (rootBgImage !== 'none') {
          tile.style.backgroundImage = rootBgImage;
          tile.style.backgroundSize = vw + 'px ' + vh + 'px';
          tile.style.backgroundPosition = (-c * rawTileW) + 'px ' + (-r * rawTileH) + 'px';
          tile.style.backgroundRepeat = 'no-repeat';
        }
        tile.style.border = '1px solid rgba(10,10,10,0.08)';
        tile.style.borderRadius = '14px';
        tile.style.opacity = '0.72';
        bgSlabs.push({
          el: tile,
          zIndex: 1,
          rect: { left: c * rawTileW, top: r * rawTileH, width: rawTileW, height: rawTileH },
          baseScale: 0.40
        });
      }
    }

    // 2) Walk DOM to collect foreground widgets, buttons, text, product photos, and icons
    const allEls = Array.from(document.body.querySelectorAll('*'));
    const TARGET_MIN_ITEMS = isNarrow ? 52 : 76;
    const MAX_FOREGROUND = isNarrow ? 68 : 105;
    const MAX_CONTAINER_SLABS = 8;

    function collectPass(maxY, limit, mediaOnly) {
      for (const el of allEls) {
        if (foregroundItems.length >= limit) break;
        if (chosenSet.has(el)) continue;

        const tag = el.tagName;
        if (/^(SCRIPT|STYLE|NOSCRIPT|LINK|META|TITLE|BR|WBR|SOURCE|TRACK|PARAM|COL|COLGROUP|PICTURE)$/i.test(tag)) continue;
        if (el.id === '__agy_stage' || el.id === '__agy_layer' || el.id === '__agy_well') continue;
        if (el.closest('svg') && tag !== 'SVG') continue;
        if (hasChosenAncestor(el)) continue;

        const cs = window.getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const isImgTag = tag === 'IMG';
        if (!isImgTag && parseFloat(cs.opacity) < 0.05) continue;

        const rect = el.getBoundingClientRect();
        if (rect.width < 6 || rect.height < 6) continue;
        if (rect.bottom < -20 || rect.top > maxY) continue;
        if (rect.right < -20 || rect.left > vw + 20) continue;

        if (isDecorativeGlowLayer(el, cs, rect)) continue;

        const hasBgImg = cs.backgroundImage && cs.backgroundImage !== 'none';
        const isRoleImg = el.getAttribute('role') === 'img';
        const isRoleBtn = el.getAttribute('role') === 'button';
        const isMedia = MEDIA_TAGS.has(tag) || isRoleImg || (el.children.length === 0 && hasBgImg && !cs.backgroundImage.toLowerCase().includes('gradient'));

        if (mediaOnly && !isMedia) continue;

        if (isMedia) {
          if (isImgTag) {
            const src = el.currentSrc || el.getAttribute('src') || '';
            if (!src || src.startsWith('data:image/gif')) continue;
            if (el.naturalWidth === 0 && el.complete) continue;
            if (seenImgSrc.has(src)) continue;
            seenImgSrc.add(src);
          }
          if (tag === 'FIGURE' && !hasBgImg && !el.querySelector('img,svg,canvas,video') && !(el.innerText || '').trim()) {
            continue;
          }
          chosenSet.add(el);
          const snap = copyEssentialStyles(el, cs, rect);
          snap.opacity = '1';
          if (isImgTag && (rect.width > vw * 1.05 || rect.height > vh * 0.62)) {
            const natW = el.naturalWidth || rect.width;
            const natH = el.naturalHeight || rect.height;
            const aspect = Math.max(0.65, Math.min(1.85, natW / Math.max(1, natH)));
            const cardW = Math.min(vw * (isNarrow ? 0.52 : 0.34), 280);
            const cardH = cardW / aspect;
            snap.rect.width = cardW;
            snap.rect.height = cardH;
            snap.objectFit = 'cover';
            snap.borderRadius = '14px';
            snap.boxShadow = '0 4px 16px rgba(0,0,0,0.12)';
          }
          const fromBelow = rect.top > vh - 10;
          foregroundItems.push({ el, snap, zIndex: 14, isMedia: true, fromBelow });
          continue;
        }

        if (mediaOnly) continue;

        const isFullScreenWrapper = rect.width > vw * 0.92 && rect.height > vh * 0.58;
        if (isFullScreenWrapper) continue;

        const childCount = el.children.length;

        if (ATOMIC_TAGS.has(tag) || isRoleBtn) {
          chosenSet.add(el);
          const snap = copyEssentialStyles(el, cs, rect);
          const fromBelow = rect.top > vh - 10;
          foregroundItems.push({ el, snap, zIndex: 25, isMedia: false, fromBelow });
          continue;
        }

        if (rect.top <= vh + 40 && childCount > 0 && hasVisualBox(cs) && bgSlabs.length < 4 + MAX_CONTAINER_SLABS) {
          if (rect.width >= 44 && rect.height >= 26 && rect.width <= vw * 0.92 && rect.height <= vh * 0.5) {
            const slab = document.createElement('div');
            slab.style.backgroundColor = cs.backgroundColor;
            slab.style.backgroundImage = cs.backgroundImage;
            slab.style.backgroundSize = cs.backgroundSize;
            slab.style.backgroundPosition = cs.backgroundPosition;
            slab.style.borderTop = cs.borderTop;
            slab.style.borderRight = cs.borderRight;
            slab.style.borderBottom = cs.borderBottom;
            slab.style.borderLeft = cs.borderLeft;
            slab.style.borderRadius = cs.borderRadius;
            slab.style.boxShadow = cs.boxShadow;
            slab.style.opacity = '0.82';
            bgSlabs.push({
              el: slab,
              zIndex: 5,
              rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
              baseScale: 0.52
            });
          }
          continue;
        }

        const hasBlockDescendants = el.querySelectorAll('div,section,article,header,footer,nav,ul,ol,table,form,img,figure,video,iframe,button,input,textarea,select,svg').length > 0;
        if (!hasBlockDescendants && LEAF_CANDIDATES.has(tag)) {
          const text = (el.innerText || el.textContent || '').trim();
          if (text.length > 0 || hasVisualBox(cs)) {
            chosenSet.add(el);
            const snap = copyEssentialStyles(el, cs, rect);
            const fromBelow = rect.top > vh - 10;
            foregroundItems.push({ el, snap, zIndex: 25, isMedia: false, fromBelow });
          }
        }
      }
    }

    collectPass(vh + 80, MAX_FOREGROUND, false);

    if (foregroundItems.length < MAX_FOREGROUND) {
      collectPass(MAX_SCAN_Y, Math.min(MAX_FOREGROUND, foregroundItems.length + 22), true);
    }

    if (foregroundItems.length < TARGET_MIN_ITEMS) {
      collectPass(MAX_SCAN_Y, TARGET_MIN_ITEMS, false);
    }

    // Universal Rescue Pass 1: Works for ANY Web-Component / cloaked / SSR-hidden site (Microsoft, Adobe, etc.)
    function addRescueChip(txt, isHeading, isBtn) {
      const chip = document.createElement('div');
      chip.textContent = txt;
      const w = Math.min(vw * 0.52, Math.max(82, txt.length * (isHeading ? 12 : 8.5) + 30));
      const h = isHeading ? 44 : 36;
      foregroundItems.push({
        el: chip,
        snap: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: '6px',
          paddingBottom: '6px',
          paddingLeft: '14px',
          paddingRight: '14px',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif',
          fontSize: isHeading ? '15px' : '13px',
          fontWeight: isHeading ? '700' : '600',
          color: isBtn ? '#ffffff' : '#0a0a0a',
          backgroundColor: isBtn ? '#0a0a0a' : '#ffffff',
          borderTop: '1.5px solid #0a0a0a',
          borderRight: '1.5px solid #0a0a0a',
          borderBottom: '1.5px solid #0a0a0a',
          borderLeft: '1.5px solid #0a0a0a',
          borderRadius: isBtn ? '9999px' : '12px',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          opacity: '1',
          rect: { left: 20, top: vh + 20, width: w, height: h }
        },
        zIndex: 25,
        isMedia: false,
        fromBelow: true
      });
    }

    function addRescueImg(src, alt, natW, natH) {
      if (!src || src.startsWith('data:image/gif') || seenImgSrc.has(src)) return;
      seenImgSrc.add(src);
      const card = document.createElement('img');
      card.src = src;
      card.alt = alt || '';
      const aspect = Math.max(0.65, Math.min(1.85, (natW || 240) / Math.max(1, natH || 150)));
      const w = Math.min(vw * 0.44, 220);
      const h = w / aspect;
      foregroundItems.push({
        el: card,
        snap: {
          objectFit: 'cover',
          borderRadius: '14px',
          boxShadow: '0 4px 14px rgba(0,0,0,0.12)',
          opacity: '1',
          rect: { left: 20, top: vh + 20, width: w, height: h }
        },
        zIndex: 14,
        isMedia: true,
        fromBelow: true
      });
    }

    if (foregroundItems.length < 14) {
      const seenText = new Set();
      const rescueCandidates = Array.from(document.body.querySelectorAll('h1, h2, h3, h4, p, a, button, img'));
      for (const el of rescueCandidates) {
        if (foregroundItems.length >= 38) break;
        if (chosenSet.has(el) || hasChosenAncestor(el)) continue;

        if (el.tagName === 'IMG') {
          const src = el.currentSrc || el.getAttribute('src') || '';
          if (el.complete && el.naturalWidth < 16) continue;
          chosenSet.add(el);
          addRescueImg(src, el.alt, el.naturalWidth, el.naturalHeight);
          continue;
        }

        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length < 2 || txt.length > 85) continue;
        if (/^(trace id|skip to|javascript|function\s*\()/i.test(txt)) continue;
        if (seenText.has(txt)) continue;
        seenText.add(txt);
        chosenSet.add(el);

        addRescueChip(txt, /^H[1-4]$/.test(el.tagName), el.tagName === 'BUTTON' || el.tagName === 'A');
      }
    }

    // Universal Rescue Pass 2: Pure Client-Side SPAs (React/Vue shells with empty <body>)
    // Synthesize real falling cards from page <title>, OpenGraph metadata, and favicon/og:image!
    if (foregroundItems.length < 6) {
      const getMeta = (sel) => {
        const m = document.querySelector(sel);
        return m ? (m.getAttribute('content') || '').trim() : '';
      };
      const ogImg = getMeta('meta[property="og:image"]') || getMeta('meta[name="twitter:image"]');
      if (ogImg) addRescueImg(ogImg, 'preview', 260, 160);

      const iconLink = document.querySelector('link[rel*="apple-touch-icon"], link[rel*="icon"]');
      if (iconLink && iconLink.getAttribute('href')) {
        addRescueImg(iconLink.getAttribute('href'), 'icon', 80, 80);
      }

      const title = (document.title || '').trim();
      const ogTitle = getMeta('meta[property="og:title"]');
      const desc = getMeta('meta[property="og:description"]') || getMeta('meta[name="description"]');
      const siteName = getMeta('meta[property="og:site_name"]');

      if (siteName) addRescueChip(siteName, true, true);
      if (title) addRescueChip(title.slice(0, 60), true, false);
      if (ogTitle && ogTitle !== title) addRescueChip(ogTitle.slice(0, 60), true, false);
      if (desc) {
        const chunks = desc.split(/[，。,.!?！？·|—-]+/).map(s => s.trim()).filter(s => s.length >= 2).slice(0, 8);
        for (const ch of chunks) addRescueChip(ch.slice(0, 48), false, false);
      }
    }

    // 3) Proportional Auto-Scaling Calculation
    const maxElemW = vw * (isNarrow ? 0.46 : 0.34);
    const maxElemH = vh * (isNarrow ? 0.20 : 0.24);

    let totalFgArea = 0;
    for (const item of foregroundItems) {
      const r = item.snap.rect;
      const capW = item.isMedia ? vw * (isNarrow ? 0.42 : 0.30) : maxElemW;
      const capH = item.isMedia ? vh * (isNarrow ? 0.19 : 0.22) : maxElemH;
      const s = Math.min(1, capW / r.width, capH / r.height);
      item.scale = Math.max(0.28, s);
      totalFgArea += (r.width * item.scale) * (r.height * item.scale);
    }

    const maxTotalFgArea = viewportArea * 0.36;
    if (totalFgArea > maxTotalFgArea && totalFgArea > 0) {
      const crowdFactor = Math.max(0.45, Math.sqrt(maxTotalFgArea / totalFgArea));
      for (const item of foregroundItems) {
        item.scale = Math.max(0.24, item.scale * crowdFactor);
      }
    }

    const maxBgW = vw * 0.38;
    const maxBgH = vh * 0.24;
    let totalBgArea = 0;
    for (const slab of bgSlabs) {
      const r = slab.rect;
      const s = Math.min(slab.baseScale || 0.48, maxBgW / r.width, maxBgH / r.height);
      slab.scale = Math.max(0.24, s);
      totalBgArea += (r.width * slab.scale) * (r.height * slab.scale);
    }
    const maxTotalBgArea = viewportArea * 0.26;
    if (totalBgArea > maxTotalBgArea && totalBgArea > 0) {
      const bgCrowd = Math.max(0.45, Math.sqrt(maxTotalBgArea / totalBgArea));
      for (const slab of bgSlabs) {
        slab.scale = Math.max(0.20, slab.scale * bgCrowd);
      }
    }

    // 4) Create the fixed monochrome void & physics stage
    const stage = document.createElement('div');
    stage.id = '__agy_stage';
    stage.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;overflow:hidden;pointer-events:none;z-index:2147483640;background:#f4f4f5;background-image:radial-gradient(rgba(0,0,0,0.09) 1px,transparent 1px);background-size:24px 24px;';
    document.body.appendChild(stage);

    for (const child of Array.from(document.body.children)) {
      if (child === stage) continue;
      child.style.setProperty('visibility', 'hidden', 'important');
      child.style.setProperty('pointer-events', 'none', 'important');
    }
    document.documentElement.style.setProperty('overflow', 'hidden', 'important');
    document.body.style.setProperty('overflow', 'hidden', 'important');
    document.body.style.setProperty('background', '#f4f4f5', 'important');

    // 5) Build Matter.js Engine & Walls
    const engine = Engine.create({
      gravity: { x: DIRS[0].x, y: DIRS[0].y, scale: 0.0012 }
    });
    const world = engine.world;

    const WALL_T = 160;
    let walls = [];
    function buildWalls(w, h) {
      if (walls.length) World.remove(world, walls);
      const opts = {
        isStatic: true,
        restitution: 0.45,
        friction: 0.32,
        collisionFilter: { category: CAT_WALL, mask: CAT_BG | CAT_FG }
      };
      walls = [
        Bodies.rectangle(w / 2, h + WALL_T / 2, w + WALL_T * 2, WALL_T, opts),
        Bodies.rectangle(w / 2, -WALL_T / 2, w + WALL_T * 2, WALL_T, opts),
        Bodies.rectangle(-WALL_T / 2, h / 2, WALL_T, h + WALL_T * 2, opts),
        Bodies.rectangle(w + WALL_T / 2, h / 2, WALL_T, h + WALL_T * 2, opts)
      ];
      World.add(world, walls);
    }
    buildWalls(vw, vh);

    const dynamicPairs = [];
    let belowSpawnIdx = 0;

    function addPhysicsPiece(el, rect, scale, zIndex, isBg, fromBelow) {
      const visW = rect.width * scale;
      const visH = rect.height * scale;
      const physW = Math.max(16, visW);
      const physH = Math.max(16, visH);

      const pad = 8;
      let cx, cy;
      if (fromBelow) {
        const cols = isNarrow ? 3 : 5;
        const colSlot = (belowSpawnIdx % cols) + 0.5;
        cx = Math.max(physW / 2 + pad, Math.min(vw - physW / 2 - pad, (vw / cols) * colSlot + (Math.random() - 0.5) * 36));
        cy = Math.max(physH / 2 + 56, Math.min(vh * 0.65, 62 + Math.floor(belowSpawnIdx / cols) * 42 + Math.random() * 18));
        belowSpawnIdx++;
      } else {
        cx = Math.max(physW / 2 + pad, Math.min(vw - physW / 2 - pad, rect.left + rect.width / 2));
        cy = Math.max(physH / 2 + pad, Math.min(vh - physH / 2 - pad, rect.top + rect.height / 2));
      }

      el.style.position = 'fixed';
      el.style.left = '0px';
      el.style.top = '0px';
      el.style.margin = '0px';
      el.style.boxSizing = 'border-box';
      el.style.width = rect.width + 'px';
      el.style.height = rect.height + 'px';
      el.style.maxWidth = 'none';
      el.style.maxHeight = 'none';
      el.style.pointerEvents = 'none';
      el.style.userSelect = 'none';
      el.style.visibility = 'visible';
      el.style.zIndex = String(zIndex);
      el.style.willChange = 'transform';
      el.style.transformOrigin = 'center center';
      el.style.transition = 'none';
      el.style.animation = 'none';

      stage.appendChild(el);

      const body = Bodies.rectangle(cx, cy, physW, physH, {
        restitution: isBg ? 0.32 : 0.45,
        friction: 0.30,
        frictionAir: isBg ? 0.014 : 0.008,
        density: isBg ? 0.0018 : 0.0014,
        chamfer: { radius: Math.min(5, physW / 5, physH / 5) },
        collisionFilter: {
          category: isBg ? CAT_BG : CAT_FG,
          mask: CAT_WALL | (isBg ? CAT_BG : CAT_FG)
        }
      });

      Body.setAngularVelocity(body, (Math.random() - 0.5) * (isBg ? 0.04 : 0.09));
      Body.setVelocity(body, {
        x: (Math.random() - 0.5) * 3.4,
        y: (Math.random() - 0.25) * 2.2
      });

      World.add(world, body);
      dynamicPairs.push({
        el,
        body,
        scale,
        halfOrigW: rect.width / 2,
        halfOrigH: rect.height / 2
      });
    }

    for (const slab of bgSlabs) {
      addPhysicsPiece(slab.el, slab.rect, slab.scale, slab.zIndex, true, false);
    }

    for (const item of foregroundItems) {
      const { el, snap, zIndex, scale, fromBelow } = item;
      for (const [k, v] of Object.entries(snap)) {
        if (k === 'rect') continue;
        try { el.style[k] = v; } catch (_) {}
      }
      addPhysicsPiece(el, snap.rect, scale, zIndex, false, fromBelow);
    }

    // 6) Interaction Layer: Click = Random 4-way Gravity Flip, Drag = Gravity Center Attractor
    const layer = document.createElement('div');
    layer.id = '__agy_layer';
    layer.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483645;cursor:grab;touch-action:none;background:transparent;';
    document.body.appendChild(layer);

    const well = document.createElement('div');
    well.id = '__agy_well';
    well.style.cssText = 'position:fixed;left:0;top:0;width:96px;height:96px;margin-left:-48px;margin-top:-48px;pointer-events:none;z-index:2147483646;opacity:0;transition:opacity 0.14s ease;will-change:transform;';
    well.innerHTML = '<svg viewBox="0 0 96 96" width="96" height="96" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<circle cx="48" cy="48" r="44" stroke="#0a0a0a" stroke-width="1.5" stroke-dasharray="6 6" opacity="0.55">' +
      '<animateTransform attributeName="transform" type="rotate" from="0 48 48" to="360 48 48" dur="3.5s" repeatCount="indefinite"/></circle>' +
      '<circle cx="48" cy="48" r="26" stroke="#0a0a0a" stroke-width="1.5" opacity="0.85">' +
      '<animate attributeName="r" values="30;14;30" dur="1.1s" repeatCount="indefinite"/></circle>' +
      '<circle cx="48" cy="48" r="6" fill="#0a0a0a" stroke="#ffffff" stroke-width="2"/>' +
      '</svg>';
    document.body.appendChild(well);

    let currentDirIdx = 0;
    let sensorEnabled = false;
    let sensorGx = 0;
    let sensorGy = 1.35;
    let isPointerDown = false;
    let isAttracting = false;
    let downX = 0;
    let downY = 0;
    let pointerX = vw / 2;
    let pointerY = vh / 2;
    let holdTimer = null;

    function clamp(v, lo, hi) {
      return Math.max(lo, Math.min(hi, v));
    }

    function spawnClickPulse(x, y, dirKey) {
      const rotMap = { down: 0, left: 90, up: 180, right: 270 };
      const pulse = document.createElement('div');
      pulse.style.cssText = 'position:fixed;left:' + (x - 28) + 'px;top:' + (y - 28) + 'px;width:56px;height:56px;border-radius:9999px;background:#0a0a0a;color:#ffffff;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:2147483646;transform:scale(0.6);opacity:0.95;transition:transform 0.42s cubic-bezier(0.22,1,0.36,1),opacity 0.42s ease;';
      pulse.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(' + rotMap[dirKey] + 'deg)"><path d="M12 5v14"/><path d="m19 12-7 7-7-7"/></svg>';
      document.body.appendChild(pulse);
      requestAnimationFrame(() => {
        pulse.style.transform = 'scale(1.45)';
        pulse.style.opacity = '0';
      });
      setTimeout(() => pulse.remove(), 460);
    }

    function flipGravityRandom(cx, cy) {
      const candidates = [0, 1, 2, 3].filter(i => i !== currentDirIdx);
      currentDirIdx = candidates[Math.floor(Math.random() * candidates.length)];
      const dir = DIRS[currentDirIdx];
      engine.gravity.x = dir.x;
      engine.gravity.y = dir.y;

      for (const pair of dynamicPairs) {
        Body.setSleeping(pair.body, false);
        Body.setVelocity(pair.body, {
          x: pair.body.velocity.x + dir.x * 2.4,
          y: pair.body.velocity.y + dir.y * 2.4
        });
      }

      spawnClickPulse(cx != null ? cx : vw / 2, cy != null ? cy : vh / 2, dir.key);
      notifyParent({ type: 'agy:gravity', dir: dir.key, label: dir.label });
    }

    function activateAttractor(x, y) {
      isAttracting = true;
      pointerX = x;
      pointerY = y;
      engine.gravity.x = 0;
      engine.gravity.y = 0;
      layer.style.cursor = 'grabbing';
      well.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      well.style.opacity = '1';
      notifyParent({ type: 'agy:attractor', active: true });
    }

    function deactivateAttractor() {
      if (!isAttracting) return;
      isAttracting = false;
      if (sensorEnabled) {
        engine.gravity.x = sensorGx;
        engine.gravity.y = sensorGy;
      } else {
        const dir = DIRS[currentDirIdx];
        engine.gravity.x = dir.x;
        engine.gravity.y = dir.y;
      }
      layer.style.cursor = 'grab';
      well.style.opacity = '0';
      notifyParent({ type: 'agy:attractor', active: false });
    }

    layer.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (layer.setPointerCapture) {
        try { layer.setPointerCapture(e.pointerId); } catch (_) {}
      }
      isPointerDown = true;
      isAttracting = false;
      downX = e.clientX;
      downY = e.clientY;
      pointerX = e.clientX;
      pointerY = e.clientY;

      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => {
        if (isPointerDown && !isAttracting) {
          activateAttractor(pointerX, pointerY);
        }
      }, 150);
    });

    layer.addEventListener('pointermove', function (e) {
      if (!isPointerDown) return;
      e.preventDefault();
      pointerX = e.clientX;
      pointerY = e.clientY;
      const dist = Math.hypot(pointerX - downX, pointerY - downY);
      if (!isAttracting && dist > 6) {
        clearTimeout(holdTimer);
        activateAttractor(pointerX, pointerY);
      }
      if (isAttracting) {
        well.style.transform = 'translate3d(' + pointerX + 'px,' + pointerY + 'px,0)';
      }
    });

    function handlePointerEnd(e) {
      if (!isPointerDown) return;
      e.preventDefault();
      clearTimeout(holdTimer);
      const wasAttracting = isAttracting;
      isPointerDown = false;
      deactivateAttractor();

      if (!wasAttracting && !sensorEnabled) {
        flipGravityRandom(e.clientX, e.clientY);
      }
    }

    layer.addEventListener('pointerup', handlePointerEnd);
    layer.addEventListener('pointercancel', handlePointerEnd);

    Events.on(engine, 'beforeUpdate', function () {
      if (!isAttracting) return;
      for (const pair of dynamicPairs) {
        const b = pair.body;
        const dx = pointerX - b.position.x;
        const dy = pointerY - b.position.y;
        const dist = Math.hypot(dx, dy) || 1;

        const strength = Math.min(0.026, (0.00068 * b.mass) * (1 + 260 / Math.max(dist, 34)));
        Body.applyForce(b, b.position, {
          x: (dx / dist) * strength,
          y: (dy / dist) * strength
        });

        if (dist < 105) {
          Body.setVelocity(b, {
            x: b.velocity.x * 0.91,
            y: b.velocity.y * 0.91
          });
        }
      }
    });

    window.addEventListener('message', function (e) {
      if (!e.data || typeof e.data !== 'object') return;
      if (e.data.type === 'agy:flip') {
        sensorEnabled = false;
        flipGravityRandom(window.innerWidth / 2, window.innerHeight / 2);
      } else if (e.data.type === 'agy:sensor_toggle') {
        sensorEnabled = !!e.data.enabled;
        if (!sensorEnabled && !isAttracting) {
          const dir = DIRS[currentDirIdx];
          engine.gravity.x = dir.x;
          engine.gravity.y = dir.y;
          notifyParent({ type: 'agy:gravity', dir: dir.key, label: dir.label });
        }
      } else if (e.data.type === 'agy:sensor_data' && sensorEnabled) {
        sensorGx = e.data.gx;
        sensorGy = e.data.gy;
        if (!isAttracting) {
          engine.gravity.x = sensorGx;
          engine.gravity.y = sensorGy;

          const impX = e.data.impX || 0;
          const impY = e.data.impY || 0;
          const impZ = e.data.impZ || 0;
          if (Math.hypot(impX, impY, impZ) > 0.5) {
            for (const pair of dynamicPairs) {
              const b = pair.body;
              Body.setSleeping(b, false);
              const scatterX = (Math.random() - 0.5) * impZ * 1.1;
              const scatterY = (Math.random() - 0.5) * impZ * 1.1;
              Body.setVelocity(b, {
                x: clamp(b.velocity.x + impX + scatterX, -32, 32),
                y: clamp(b.velocity.y + impY + scatterY, -32, 32)
              });
              Body.setAngularVelocity(b, clamp(b.angularVelocity + (Math.random() - 0.5) * 0.22, -0.4, 0.4));
            }
          }
        }
      }
    });

    window.addEventListener('resize', function () {
      buildWalls(window.innerWidth, window.innerHeight);
    });

    notifyParent({
      type: 'agy:ready',
      count: dynamicPairs.length,
      dir: DIRS[currentDirIdx].key,
      label: DIRS[currentDirIdx].label
    });

    let lastTime = performance.now();
    function tick(now) {
      const delta = Math.min(32, Math.max(8, now - lastTime));
      lastTime = now;
      Engine.update(engine, delta);

      for (let i = 0; i < dynamicPairs.length; i++) {
        const p = dynamicPairs[i];
        const x = p.body.position.x - p.halfOrigW;
        const y = p.body.position.y - p.halfOrigH;
        p.el.style.transform =
          'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) ' +
          'rotate(' + p.body.angle.toFixed(4) + 'rad) ' +
          'scale(' + p.scale.toFixed(3) + ')';
      }

      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // Wait for full resources, notify parent to hide mask, hold normal webpage for 3 FULL SECONDS, then release gravity!
  waitForAllResources().then(function () {
    notifyParent({ type: 'agy:resources_loaded', countdown: 3 });
    setTimeout(function () {
      notifyParent({ type: 'agy:countdown', sec: 2 });
    }, 1000);
    setTimeout(function () {
      notifyParent({ type: 'agy:countdown', sec: 1 });
    }, 2000);
    setTimeout(function () {
      startPhysics();
    }, 3000);
  });
})();
`;
