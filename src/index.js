import { MAIN_HTML } from './ui.js';
import { PHYSICS_SCRIPT } from './physics.js';

const MATTER_CDNS = [
  'https://cdn.jsdelivr.net/npm/matter-js@0.20.0/build/matter.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/matter-js/0.20.0/matter.min.js'
];

const USER_AGENTS = [
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
];

function isPrivateHost(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

function jsonError(status, code, detail) {
  return new Response(JSON.stringify({ ok: false, code, detail }), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store'
    }
  });
}

async function handleMatterJs(request) {
  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  for (const cdnUrl of MATTER_CDNS) {
    try {
      const res = await fetch(cdnUrl, {
        headers: { 'User-Agent': 'AGY-Wusper-Worker/1.0' }
      });
      if (res.ok) {
        const body = await res.text();
        const out = new Response(body, {
          status: 200,
          headers: {
            'content-type': 'application/javascript; charset=utf-8',
            'cache-control': 'public, max-age=86400'
          }
        });
        await cache.put(cacheKey, out.clone());
        return out;
      }
    } catch (_) {}
  }

  return new Response('/* Failed to load Matter.js */', {
    status: 502,
    headers: { 'content-type': 'application/javascript; charset=utf-8' }
  });
}

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function singleFetch(href, ua, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(href, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': ua,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-TW,zh-HK;q=0.9,zh;q=0.8,en-US;q=0.7,en;q=0.6',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none'
      }
    });
    clearTimeout(timer);
    return { res, err: null };
  } catch (err) {
    clearTimeout(timer);
    return { res: null, err };
  }
}

async function fetchUpstreamWithFallback(targetUrl) {
  let href = targetUrl.href;
  const host = targetUrl.hostname.toLowerCase();
  const isGoogle = host === 'google.com' || host === 'www.google.com' || host.endsWith('.google.com') || host.startsWith('www.google.');

  // Normalize apex google.com -> www.google.com (avoids extra redirect hop that triggers 429)
  if (host === 'google.com') {
    const u = new URL(href);
    u.hostname = 'www.google.com';
    href = u.href;
  }

  // Tier 1: Direct fetch with mobile + desktop UA rotation
  let lastRes = null;
  let lastErr = null;
  for (let i = 0; i < USER_AGENTS.length; i++) {
    const { res, err } = await singleFetch(href, USER_AGENTS[i], 8500);
    if (res) {
      lastRes = res;
      if (res.ok) return { res, err: null, effectiveBase: res.url || href };
      if (res.status !== 429 && res.status !== 403) {
        return { res, err: null, effectiveBase: res.url || href };
      }
    } else {
      lastErr = err;
    }
  }

  // Tier 2 (Google 429 bypass): Google lightweight gbv=1 endpoints with mobile UA
  if (isGoogle && lastRes && (lastRes.status === 429 || lastRes.status === 403)) {
    const googleAlts = [
      'https://www.google.com/webhp?hl=zh-TW&gbv=1',
      'https://www.google.com.hk/webhp?hl=zh-TW&gbv=1'
    ];
    for (const alt of googleAlts) {
      const { res } = await singleFetch(alt, USER_AGENTS[0], 7500);
      if (res && res.ok) {
        return { res, err: null, effectiveBase: 'https://www.google.com/' };
      }
    }
  }

  // Tier 3 (Universal 429 / 403 anti-bot bypass): Wayback Machine raw snapshot (`2id_` = latest raw HTML without toolbar!)
  if (lastRes && (lastRes.status === 429 || lastRes.status === 403)) {
    const wbUrl = `https://web.archive.org/web/2id_/${href}`;
    const { res: wbRes } = await singleFetch(wbUrl, USER_AGENTS[1], 10000);
    if (wbRes && wbRes.ok) {
      return { res: wbRes, err: null, effectiveBase: href };
    }
  }

  return { res: lastRes, err: lastErr, effectiveBase: href };
}

async function handleProxy(request, origin, ctx) {
  const reqUrl = new URL(request.url);
  const rawTarget = (reqUrl.searchParams.get('url') || '').trim();
  if (!rawTarget) {
    return jsonError(400, 'MISSING_URL', '未提供網址');
  }

  let targetUrl;
  try {
    targetUrl = new URL(rawTarget);
  } catch (_) {
    return jsonError(400, 'INVALID_URL', '網址格式不正確');
  }

  if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
    return jsonError(400, 'UNSUPPORTED_PROTOCOL', '僅支援 HTTP / HTTPS 網址');
  }

  if (targetUrl.hostname.toLowerCase() === reqUrl.hostname.toLowerCase()) {
    return jsonError(400, 'SELF_LOOP', '禁止套娃自己');
  }

  if (isPrivateHost(targetUrl.hostname)) {
    return jsonError(403, 'PRIVATE_HOST', '無法存取內部或本機位址');
  }

  const cache = caches.default;
  const cacheKey = new Request(
    `${origin}/__agy_cache_v11?url=${encodeURIComponent(targetUrl.href)}`,
    { method: 'GET' }
  );
  const cached = await cache.match(cacheKey);
  if (cached) {
    return cached;
  }

  const { res: upstream, err, effectiveBase } = await fetchUpstreamWithFallback(targetUrl);

  if (!upstream) {
    const isTimeout = err && err.name === 'AbortError';
    return jsonError(504, isTimeout ? 'TIMEOUT' : 'FETCH_ERROR', isTimeout ? '連線逾時' : '無法連線至目標網站');
  }

  if (!upstream.ok) {
    if (upstream.status === 429) {
      return jsonError(429, 'RATE_LIMITED', 'HTTP 429 (目標網站頻率限制)');
    }
    if (upstream.status === 403) {
      return jsonError(403, 'BLOCKED', 'HTTP 403 (目標網站開啟防爬蟲保護)');
    }
    return jsonError(upstream.status === 404 ? 404 : 502, 'UPSTREAM_ERROR', `HTTP ${upstream.status}`);
  }

  const ct = (upstream.headers.get('content-type') || '').toLowerCase();
  if (ct && !ct.includes('text/html') && !ct.includes('application/xhtml') && !ct.includes('text/plain')) {
    return jsonError(415, 'NON_HTML', `非網頁內容 (${ct.split(';')[0]})`);
  }

  const finalUrl = effectiveBase || targetUrl.href;
  let rawHtml = await upstream.text();
  if (rawHtml.length > 3_000_000) {
    rawHtml = rawHtml.slice(0, 3_000_000);
  }

  if (!/<head[\s>]/i.test(rawHtml)) {
    rawHtml = `<!DOCTYPE html><html><head></head><body>${rawHtml}</body></html>`;
  } else if (!/<body[\s>]/i.test(rawHtml)) {
    rawHtml = `${rawHtml}<body></body>`;
  }

  const lockCss = `<style id="__agy_lock_css">
    html, body {
      overflow: hidden !important;
      width: 100vw !important;
      height: 100vh !important;
      user-select: none !important;
      -webkit-user-select: none !important;
      touch-action: none !important;
    }
    :not(:defined),
    [v-cloak], [x-cloak], .ng-cloak,
    [data-aos], [data-reveal], [data-animate], [data-scroll] {
      visibility: visible !important;
      opacity: 1 !important;
    }
    a, button, input, select, textarea, label, summary, [role="button"], [tabindex] {
      pointer-events: none !important;
      cursor: default !important;
    }
  </style>`;

  const baseTag = `<base href="${escapeAttr(finalUrl)}" target="_self">`;
  const scriptsInject = `<script src="${escapeAttr(origin)}/__agy_matter.js"></script><script src="${escapeAttr(origin)}/__agy_physics.js?v=11"></script>`;

  let headInjected = false;
  let bodyInjected = false;

  const rewriter = new HTMLRewriter()
    .on('script', {
      element(el) {
        el.remove();
      }
    })
    .on('noscript', {
      element(el) {
        el.removeAndKeepContent();
      }
    })
    .on('base', {
      element(el) {
        el.remove();
      }
    })
    .on('meta', {
      element(el) {
        const httpEquiv = (el.getAttribute('http-equiv') || '').toLowerCase();
        if (httpEquiv === 'content-security-policy' || httpEquiv === 'refresh') {
          el.remove();
        }
      }
    })
    .on('source', {
      element(el) {
        const srcset = (el.getAttribute('srcset') || '').trim();
        if (
          el.hasAttribute('data-empty') ||
          srcset.startsWith('data:image/gif') ||
          srcset.startsWith('data:image/svg+xml')
        ) {
          el.remove();
        }
      }
    })
    .on('img', {
      element(el) {
        const dataSrc =
          el.getAttribute('data-src') ||
          el.getAttribute('data-original') ||
          el.getAttribute('data-lazy-src') ||
          el.getAttribute('data-url');
        if (dataSrc && (!el.getAttribute('src') || el.getAttribute('src').startsWith('data:image/'))) {
          el.setAttribute('src', dataSrc);
        }
        el.removeAttribute('loading');
        el.removeAttribute('decoding');
      }
    })
    .on('*', {
      element(el) {
        const toRemove = [];
        for (const [name, value] of el.attributes) {
          const lower = name.toLowerCase();
          if (lower.startsWith('on')) {
            toRemove.push(name);
          } else if ((lower === 'href' || lower === 'action') && /^\s*javascript:/i.test(value)) {
            toRemove.push(name);
          }
        }
        for (const name of toRemove) {
          el.removeAttribute(name);
        }
      }
    })
    .on('head', {
      element(el) {
        if (!headInjected) {
          headInjected = true;
          el.prepend(baseTag + lockCss, { html: true });
        }
      }
    })
    .on('body', {
      element(el) {
        if (!bodyInjected) {
          bodyInjected = true;
          el.append(scriptsInject, { html: true });
        }
      }
    });

  const rewrittenRes = rewriter.transform(
    new Response(rawHtml, {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=3600',
        'x-agy-final-url': finalUrl
      }
    })
  );

  const finalHtml = await rewrittenRes.text();
  const outRes = new Response(finalHtml, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=3600',
      'x-agy-final-url': finalUrl
    }
  });

  if (ctx && ctx.waitUntil) {
    ctx.waitUntil(cache.put(cacheKey, outRes.clone()));
  } else {
    await cache.put(cacheKey, outRes.clone());
  }

  return outRes;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname, origin } = url;

    if (pathname === '/' || pathname === '/index.html') {
      return new Response(MAIN_HTML, {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-cache',
          'permissions-policy': 'accelerometer=*, gyroscope=*, magnetometer=*'
        }
      });
    }

    if (pathname === '/__agy_physics.js') {
      return new Response(PHYSICS_SCRIPT, {
        status: 200,
        headers: {
          'content-type': 'application/javascript; charset=utf-8',
          'cache-control': 'no-cache'
        }
      });
    }

    if (pathname === '/__agy_matter.js') {
      return handleMatterJs(request);
    }

    if (pathname === '/api/proxy') {
      return handleProxy(request, origin, ctx);
    }

    if (pathname === '/health') {
      return new Response(JSON.stringify({ ok: true, service: 'agy-wusper', v: 11 }), {
        headers: { 'content-type': 'application/json; charset=utf-8' }
      });
    }

    return new Response('Not Found', { status: 404 });
  }
};
