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

  // Neutralize navigation attempts
  try {
    window.open = function () { return null; };
  } catch (_) {}

  const DIRS = [
    { key: 'down',  x: 0,    y: 1.25, label: '向下' },
    { key: 'up',    x: 0,    y: -1.25, label: '向上' },
    { key: 'left',  x: -1.25, y: 0,    label: '向左' },
    { key: 'right', x: 1.25,  y: 0,    label: '向右' }
  ];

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

  function hasVisualBox(cs) {
    return !isTransparent(cs.backgroundColor) ||
           (cs.backgroundImage && cs.backgroundImage !== 'none') ||
           hasVisibleBorder(cs) ||
           (cs.boxShadow && cs.boxShadow !== 'none');
  }

  function wrapLooseTextNodes(root, vw, vh) {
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
      // Only wrap if parent also has element children (mixed content)
      if (parent.children.length > 0) {
        toWrap.push(node);
      }
    }
    for (const tn of toWrap) {
      try {
        const range = document.createRange();
        range.selectNodeContents(tn);
        const rect = range.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4 || rect.bottom < -40 || rect.top > vh + 160 || rect.right < -40 || rect.left > vw + 40) {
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

  function startPhysics() {
    if (window.__AGY_STARTED__) return;
    if (typeof window.Matter === 'undefined') {
      setTimeout(startPhysics, 120);
      return;
    }
    window.__AGY_STARTED__ = true;

    const { Engine, World, Bodies, Body, Events, Composite } = window.Matter;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Wrap loose text nodes first
    wrapLooseTextNodes(document.body, vw, vh);

    const ATOMIC_TAGS = new Set([
      'IMG', 'SVG', 'VIDEO', 'CANVAS', 'PICTURE', 'BUTTON', 'INPUT',
      'SELECT', 'TEXTAREA', 'HR', 'IFRAME', 'CODE', 'PRE',
      'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'AUDIO', 'METER', 'PROGRESS'
    ]);

    const LEAF_CANDIDATES = new Set([
      'A', 'P', 'LI', 'SPAN', 'LABEL', 'STRONG', 'EM', 'B', 'I', 'SMALL',
      'TD', 'TH', 'DT', 'DD', 'FIGCAPTION', 'BLOCKQUOTE', 'TIME', 'MARK',
      'BADGE', 'CITE', 'SUMMARY', 'LEGEND', 'CAPTION', 'DIV', 'ARTICLE', 'SECTION'
    ]);

    const foregroundItems = [];
    const bgSlabs = [];
    const chosenSet = new Set();

    function hasChosenAncestor(el) {
      let p = el.parentElement;
      while (p && p !== document.body) {
        if (chosenSet.has(p)) return true;
        p = p.parentElement;
      }
      return false;
    }

    // 1) Slice html/body background into falling background panels!
    const bodyCS = window.getComputedStyle(document.body);
    const htmlCS = window.getComputedStyle(document.documentElement);
    const rootBgColor = !isTransparent(bodyCS.backgroundColor)
      ? bodyCS.backgroundColor
      : (!isTransparent(htmlCS.backgroundColor) ? htmlCS.backgroundColor : '#ffffff');
    const rootBgImage = (bodyCS.backgroundImage && bodyCS.backgroundImage !== 'none')
      ? bodyCS.backgroundImage
      : ((htmlCS.backgroundImage && htmlCS.backgroundImage !== 'none') ? htmlCS.backgroundImage : 'none');

    // Create 6 architectural background tiles covering the initial viewport so even the backdrop falls!
    const cols = 3;
    const rows = 2;
    const tileW = vw / cols;
    const tileH = vh / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tile = document.createElement('div');
        tile.setAttribute('data-agy-bg-tile', '1');
        tile.style.backgroundColor = rootBgColor;
        if (rootBgImage !== 'none') {
          tile.style.backgroundImage = rootBgImage;
          tile.style.backgroundSize = vw + 'px ' + vh + 'px';
          tile.style.backgroundPosition = (-c * tileW) + 'px ' + (-r * tileH) + 'px';
          tile.style.backgroundRepeat = 'no-repeat';
        }
        tile.style.border = '1px solid rgba(0,0,0,0.06)';
        bgSlabs.push({
          el: tile,
          isSlab: true,
          zIndex: 1,
          rect: { left: c * tileW, top: r * tileH, width: tileW - 2, height: tileH - 2 }
        });
      }
    }

    // 2) Walk DOM to collect foreground widgets, buttons, text, images, and container backgrounds
    const allEls = Array.from(document.body.querySelectorAll('*'));
    const MAX_FOREGROUND = 120;
    const MAX_CONTAINER_SLABS = 18;

    for (const el of allEls) {
      if (foregroundItems.length >= MAX_FOREGROUND) break;
      const tag = el.tagName;
      if (/^(SCRIPT|STYLE|NOSCRIPT|LINK|META|TITLE|BR|WBR|SOURCE|TRACK|PARAM|COL|COLGROUP)$/i.test(tag)) continue;
      if (el.id === '__agy_stage' || el.id === '__agy_layer' || el.id === '__agy_well') continue;
      if (el.closest('svg') && tag !== 'SVG') continue;
      if (hasChosenAncestor(el)) continue;

      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;

      const rect = el.getBoundingClientRect();
      if (rect.width < 6 || rect.height < 6) continue;
      if (rect.bottom < -30 || rect.top > vh + 100 || rect.right < -30 || rect.left > vw + 30) continue;

      // Skip full-page wrappers for foreground selection, but capture styled panels as background slabs
      const isHuge = rect.width > vw * 0.88 && rect.height > vh * 0.65;
      const childCount = el.children.length;

      if (ATOMIC_TAGS.has(tag)) {
        // Avoid giant container-sized headings/iframes
        if (rect.width <= vw * 0.92 && rect.height <= vh * 0.72) {
          chosenSet.add(el);
          foregroundItems.push({ el, snap: copyEssentialStyles(el, cs, rect), zIndex: 20 });
        }
        continue;
      }

      if (isHuge) continue;

      // If element has visible background/border AND has multiple children, extract its background shell as a falling slab!
      if (childCount > 0 && hasVisualBox(cs) && bgSlabs.length < 6 + MAX_CONTAINER_SLABS) {
        if (rect.width >= 48 && rect.height >= 28 && rect.width <= vw * 0.85 && rect.height <= vh * 0.55) {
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
          slab.style.opacity = cs.opacity;
          bgSlabs.push({
            el: slab,
            isSlab: true,
            zIndex: 5,
            rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
          });
        }
        // Keep descending into children so buttons & text inside the card also fall individually!
        continue;
      }

      // Leaf or small self-contained component (e.g. button-like <a>, <p>, <li>, <span>, badge)
      const hasOnlyInlineOrEmpty = childCount === 0 || (
        el.querySelectorAll('div,section,article,header,footer,nav,ul,ol,table,form,img,video,iframe,button,input').length === 0 &&
        rect.height <= 160 && rect.width <= vw * 0.78
      );

      if (hasOnlyInlineOrEmpty && LEAF_CANDIDATES.has(tag)) {
        const text = (el.innerText || el.textContent || '').trim();
        if (text.length > 0 || hasVisualBox(cs)) {
          chosenSet.add(el);
          foregroundItems.push({ el, snap: copyEssentialStyles(el, cs, rect), zIndex: 20 });
        }
      }
    }

    // 3) Create the fixed monochrome void & physics stage
    const stage = document.createElement('div');
    stage.id = '__agy_stage';
    stage.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;overflow:hidden;pointer-events:none;z-index:2147483640;background:#f4f4f5;background-image:radial-gradient(rgba(0,0,0,0.09) 1px,transparent 1px);background-size:24px 24px;';
    document.body.appendChild(stage);

    // Hide original DOM siblings so no ghost duplicates remain
    for (const child of Array.from(document.body.children)) {
      if (child === stage) continue;
      child.style.setProperty('visibility', 'hidden', 'important');
      child.style.setProperty('pointer-events', 'none', 'important');
    }
    document.documentElement.style.setProperty('overflow', 'hidden', 'important');
    document.body.style.setProperty('overflow', 'hidden', 'important');
    document.body.style.setProperty('background', '#f4f4f5', 'important');

    // 4) Build Matter.js Engine & Walls
    const engine = Engine.create({
      gravity: { x: DIRS[0].x, y: DIRS[0].y, scale: 0.0012 }
    });
    const world = engine.world;

    const WALL_T = 140;
    let walls = [];
    function buildWalls(w, h) {
      if (walls.length) World.remove(world, walls);
      const opts = { isStatic: true, restitution: 0.35, friction: 0.5 };
      walls = [
        Bodies.rectangle(w / 2, h + WALL_T / 2, w + WALL_T * 2, WALL_T, opts), // bottom
        Bodies.rectangle(w / 2, -WALL_T / 2, w + WALL_T * 2, WALL_T, opts),    // top
        Bodies.rectangle(-WALL_T / 2, h / 2, WALL_T, h + WALL_T * 2, opts),    // left
        Bodies.rectangle(w + WALL_T / 2, h / 2, WALL_T, h + WALL_T * 2, opts)  // right
      ];
      World.add(world, walls);
    }
    buildWalls(vw, vh);

    const dynamicPairs = [];

    function addPhysicsPiece(el, rect, zIndex, isBg) {
      // Clamp physics box size so huge tiles still tumble nicely and tiny icons don't tunnel
      const w = Math.max(16, Math.min(rect.width, vw * 0.78));
      const h = Math.max(16, Math.min(rect.height, vh * 0.52));
      const cx = Math.max(w / 2 + 2, Math.min(vw - w / 2 - 2, rect.left + rect.width / 2));
      const cy = Math.max(h / 2 + 2, Math.min(vh - h / 2 - 2, rect.top + rect.height / 2));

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

      const body = Bodies.rectangle(cx, cy, w, h, {
        restitution: isBg ? 0.22 : 0.34,
        friction: 0.42,
        frictionAir: isBg ? 0.018 : 0.011,
        density: isBg ? 0.0022 : 0.0014,
        chamfer: { radius: Math.min(4, w / 5, h / 5) }
      });

      // Slight organic initial tumble
      Body.setAngularVelocity(body, (Math.random() - 0.5) * (isBg ? 0.02 : 0.05));
      Body.setVelocity(body, { x: (Math.random() - 0.5) * 1.4, y: Math.random() * 0.8 });

      World.add(world, body);
      dynamicPairs.push({
        el,
        body,
        halfW: rect.width / 2,
        halfH: rect.height / 2
      });
    }

    // Mount background slabs first
    for (const slab of bgSlabs) {
      addPhysicsPiece(slab.el, slab.rect, slab.zIndex, true);
    }

    // Mount foreground elements with snapshotted styles
    for (const item of foregroundItems) {
      const { el, snap, zIndex } = item;
      for (const [k, v] of Object.entries(snap)) {
        if (k === 'rect') continue;
        try { el.style[k] = v; } catch (_) {}
      }
      addPhysicsPiece(el, snap.rect, zIndex, false);
    }

    // 5) Interaction Layer: Click = Random 4-way Gravity Flip, Drag = Gravity Center Attractor
    const layer = document.createElement('div');
    layer.id = '__agy_layer';
    layer.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483645;cursor:grab;touch-action:none;background:transparent;';
    document.body.appendChild(layer);

    // Monochrome Gravity Well visual reticle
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
    let isPointerDown = false;
    let isAttracting = false;
    let downX = 0;
    let downY = 0;
    let pointerX = vw / 2;
    let pointerY = vh / 2;
    let holdTimer = null;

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

      // Wake up and kick bodies so the gravity reversal feels instant and punchy
      for (const pair of dynamicPairs) {
        Body.setSleeping(pair.body, false);
        Body.applyForce(pair.body, pair.body.position, {
          x: dir.x * pair.body.mass * 0.0022,
          y: dir.y * pair.body.mass * 0.0022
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
      const dir = DIRS[currentDirIdx];
      engine.gravity.x = dir.x;
      engine.gravity.y = dir.y;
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
      }, 190);
    });

    layer.addEventListener('pointermove', function (e) {
      if (!isPointerDown) return;
      e.preventDefault();
      pointerX = e.clientX;
      pointerY = e.clientY;
      const dist = Math.hypot(pointerX - downX, pointerY - downY);
      if (!isAttracting && dist > 8) {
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

      if (!wasAttracting) {
        flipGravityRandom(e.clientX, e.clientY);
      }
    }

    layer.addEventListener('pointerup', handlePointerEnd);
    layer.addEventListener('pointercancel', handlePointerEnd);

    // Continuous gravitational pull toward dragged point
    Events.on(engine, 'beforeUpdate', function () {
      if (!isAttracting) return;
      for (const pair of dynamicPairs) {
        const b = pair.body;
        const dx = pointerX - b.position.x;
        const dy = pointerY - b.position.y;
        const distSq = dx * dx + dy * dy;
        const dist = Math.sqrt(distSq) || 1;

        // Smooth central gravity well force
        const strength = Math.min(0.022, (0.00058 * b.mass) * (1 + 240 / Math.max(dist, 36)));
        Body.applyForce(b, b.position, {
          x: (dx / dist) * strength,
          y: (dy / dist) * strength
        });

        // Gentle core damping so objects cluster tightly around cursor instead of slingshotting
        if (dist < 110) {
          Body.setVelocity(b, {
            x: b.velocity.x * 0.92,
            y: b.velocity.y * 0.92
          });
        }
      }
    });

    // Listen for parent commands (e.g. clicking gravity direction button in floating dock)
    window.addEventListener('message', function (e) {
      if (!e.data || typeof e.data !== 'object') return;
      if (e.data.type === 'agy:flip') {
        flipGravityRandom(window.innerWidth / 2, window.innerHeight / 2);
      }
    });

    // Handle viewport resize
    window.addEventListener('resize', function () {
      buildWalls(window.innerWidth, window.innerHeight);
    });

    // Notify parent we're live!
    notifyParent({
      type: 'agy:ready',
      count: dynamicPairs.length,
      dir: DIRS[currentDirIdx].key,
      label: DIRS[currentDirIdx].label
    });

    // 6) 60 FPS Render Loop
    let lastTime = performance.now();
    function tick(now) {
      const delta = Math.min(32, Math.max(8, now - lastTime));
      lastTime = now;
      Engine.update(engine, delta);

      for (let i = 0; i < dynamicPairs.length; i++) {
        const p = dynamicPairs[i];
        const x = p.body.position.x - p.halfW;
        const y = p.body.position.y - p.halfH;
        p.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) rotate(' + p.body.angle.toFixed(4) + 'rad)';
      }

      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // Give user a short beat (~450ms) to see the intact website before gravity kicks in
  let triggered = false;
  function scheduleStart() {
    if (triggered) return;
    triggered = true;
    setTimeout(startPhysics, 450);
  }

  if (document.readyState === 'complete') {
    scheduleStart();
  } else {
    window.addEventListener('load', scheduleStart, { once: true });
    // Fallback in case some third-party image hangs
    setTimeout(scheduleStart, 1100);
  }
})();
`;
