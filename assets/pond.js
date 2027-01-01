// Shared by every page: draws the pixel frog into each .avatar (the same frog as the backdrop
// switch and the favicon, assets/frog.svg) and keeps it alive: it blinks now and then, its pupils
// follow the cursor, and it hops when you poke it.
(() => {
  // 16x16 plum-blossom hat frog matching assets/frog.svg, with blink and cursor-tracking pupils.
  const px = (x, y, fill, w = 1, h = 1, cls = '') => `<rect${cls && ` class="${cls}"`} x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
  const body =
    px(4, 0, '#1b1111', 8, 1) + px(3, 1, '#1b1111', 1, 3) + px(12, 1, '#1b1111', 1, 3) +
    px(4, 1, '#32201e', 8, 2) + px(4, 1, '#4a312d', 3, 1) +
    px(4, 3, '#c93640', 8, 1) + px(4, 3, '#ea585e', 3, 1) +
    px(2, 4, '#1b1111', 12, 1) + px(3, 4, '#2a1a18', 10, 1) +
    px(3, 5, '#dfad55', 10, 1) + px(2, 5, '#1b1111') + px(13, 5, '#1b1111') +
    px(10, 1, '#f7b9ca') + px(9, 2, '#f7b9ca') + px(11, 2, '#f7b9ca') + px(10, 3, '#f7b9ca') + px(10, 2, '#ffd97a') +
    px(2, 6, '#c93640') + px(2, 7, '#e8585e') +
    px(2, 6, '#3b2416', 4, 1) + px(10, 6, '#3b2416', 4, 1) +
    px(1, 7, '#3b2416', 1, 2) + px(6, 7, '#3b2416', 1, 2) + px(9, 7, '#3b2416', 1, 2) + px(14, 7, '#3b2416', 1, 2) +
    px(2, 7, '#fffaf4', 4, 2) + px(10, 7, '#fffaf4', 4, 2) +
    px(7, 7, '#c8935e', 2, 2) + px(7, 6, '#3b2416', 2, 1) +
    px(1, 9, '#3b2416', 1, 4) + px(14, 9, '#3b2416', 1, 4) +
    px(2, 9, '#c8935e', 12, 4) + px(2, 9, '#ddb07e', 3, 1) +
    px(2, 13, '#3b2416') + px(13, 13, '#3b2416') + px(3, 13, '#a87344', 10, 1) + px(3, 14, '#3b2416', 10, 1) +
    px(3, 10, '#e8878e', 2, 1) + px(11, 10, '#e8878e', 2, 1) +
    px(5, 11, '#3b2416') + px(10, 11, '#3b2416') + px(6, 12, '#3b2416', 4, 1);
  // Closed: top row of each eye turns to skin, bottom row to a dark lash line.
  const lids = [2, 3, 4, 5, 10, 11, 12, 13].map(x => px(x, 7, '#c8935e') + px(x, 8, '#3b2416')).join('');
  const svg = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges">${body}` +
    `<g class="pupils">${px(4, 7, '#3b1d22', 1, 2, 'pl')}${px(4, 7, '#d64550', 1, 1, 'plg')}${px(11, 7, '#3b1d22', 1, 2, 'pr')}${px(11, 7, '#d64550', 1, 1, 'prg')}</g>` +
    `<g class="lids">${lids}</g></svg>`;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const frogs = [...document.querySelectorAll('.avatar')];
  frogs.forEach(el => { el.innerHTML = svg; });
  if (!frogs.length) return;

  // Blink at random intervals, sometimes twice in a row.
  const blink = el => { el.classList.add('blink'); setTimeout(() => el.classList.remove('blink'), 130); };
  if (!reduce) frogs.forEach(el => {
    const next = () => setTimeout(() => {
      if (!document.hidden) { blink(el); if (Math.random() < .25) setTimeout(() => blink(el), 260); }
      next();
    }, 2500 + Math.random() * 4000);
    next();
  });

  // Pupils look toward the cursor: one cell left/right, one cell up. Each eye is 3 wide and 2 tall.
  if (fine) {
    let raf = 0, mx = 0, my = 0;
    const look = () => {
      raf = 0;
      frogs.forEach(el => {
        const r = el.getBoundingClientRect(), dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height * .3);
        const far = Math.hypot(dx, dy) > r.width * .6;
        const sx = far ? Math.sign(Math.round(dx / Math.max(1, Math.abs(dy) + Math.abs(dx)) * 1.6)) : 0;
        const sy = far && dy < -Math.abs(dx) * .5 ? -1 : 0;
        const lx = 4 + sx, rx = 11 + sx;
        el.querySelector('.pl').setAttribute('x', lx);
        el.querySelector('.plg').setAttribute('x', lx);
        el.querySelector('.pr').setAttribute('x', rx);
        el.querySelector('.prg').setAttribute('x', rx);
        el.querySelectorAll('.pupils rect').forEach(p => p.setAttribute('y', 7 + (sy < 0 ? 0 : 0)));
      });
    };
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; raf ||= requestAnimationFrame(look); }, { passive: true });
  }

  // Poke it and it hops (and blinks).
  frogs.forEach(el => el.addEventListener('pointerdown', () => {
    blink(el);
    if (reduce) return;
    el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
  }));
})();

// Lightweight client-side tab/page swapper: prefetches internal pages on hover/touch/idle and
// swaps .wrap.top + main#main in place so the starfield canvas and sticky header never reload.
(() => {
  if (!window.history || !history.pushState || !window.DOMParser) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cache = new Map();
  let currentPath = location.pathname;
  let seq = 0, navId = 0, barTimer = 0;

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  history.replaceState({ y: scrollY }, '', location.href);

  const bar = document.createElement('div');
  bar.className = 'swap-bar';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  const startBar = () => {
    clearTimeout(barTimer);
    barTimer = setTimeout(() => { bar.classList.remove('done'); bar.classList.add('on'); }, 120);
  };
  const endBar = () => {
    clearTimeout(barTimer);
    if (!bar.classList.contains('on')) return;
    bar.classList.remove('on');
    bar.classList.add('done');
    setTimeout(() => bar.classList.remove('done'), 220);
  };

  const eligible = a => {
    if (!a || !a.href || a.origin !== location.origin) return false;
    if (a.target && a.target !== '_self') return false;
    if (a.hasAttribute('download')) return false;
    if (/^\/(slime|assets|once)(\/|$)/.test(a.pathname)) return false;
    if (/\.(pdf|png|jpe?g|webp|svg|json|txt|xml|zip)$/i.test(a.pathname)) return false;
    return true;
  };

  const load = pathname => {
    if (!cache.has(pathname)) {
      cache.set(pathname, fetch(pathname, { credentials: 'same-origin' }).then(r => {
        const ct = r.headers.get('content-type') || '';
        if (!r.ok || !ct.includes('text/html')) throw new Error('non-html');
        return r.text();
      }).catch(err => { cache.delete(pathname); throw err; }));
    }
    return cache.get(pathname);
  };

  const ensureStyles = doc => {
    const have = new Map();
    document.querySelectorAll('link[rel="stylesheet"]').forEach(l => {
      const u = new URL(l.href);
      have.set(u.pathname, u.search);
    });
    const waits = [];
    doc.querySelectorAll('link[rel="stylesheet"]').forEach(l => {
      const href = l.getAttribute('href');
      const u = new URL(href, location.origin);
      if (have.get(u.pathname) === u.search) return;
      const el = document.createElement('link');
      el.rel = 'stylesheet';
      el.href = href;
      waits.push(new Promise(res => { el.onload = el.onerror = res; setTimeout(res, 300); }));
      document.head.appendChild(el);
    });
    return Promise.all(waits);
  };

  const runScripts = doc => {
    document.querySelectorAll('script[data-swap]').forEach(s => s.remove());
    const tag = ++seq;
    doc.querySelectorAll('body script').forEach(old => {
      const src = old.getAttribute('src');
      if (src && /(^|\/)(deep|pond)\.js(\?|$)/.test(src)) return;
      const s = document.createElement('script');
      s.dataset.swap = String(tag);
      if (old.type) s.type = old.type;
      if (src) {
        s.src = old.type === 'module' ? src + (src.includes('?') ? '&' : '?') + 'swap=' + tag : src;
      } else {
        s.textContent = old.textContent;
      }
      document.body.appendChild(s);
      if (!src) s.remove();
    });
  };

  const scrollAfter = (u, savedY, smooth) => {
    const behavior = smooth && !reduce ? 'smooth' : 'auto';
    if (typeof savedY === 'number') {
      scrollTo({ top: savedY, behavior: 'auto' });
    } else if (u.hash) {
      const t = document.getElementById(u.hash.slice(1));
      if (t) t.scrollIntoView({ behavior });
      else scrollTo({ top: 0, behavior });
    } else {
      scrollTo({ top: 0, behavior });
    }
  };

  const markTab = pathname => {
    document.querySelectorAll('.tabs a[href]').forEach(t => {
      const h = new URL(t.href, location.origin).pathname;
      const active = h === pathname || (h !== '/' && pathname.startsWith(h));
      if (active) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });
  };

  const swap = async (href, push, savedY) => {
    const u = new URL(href, location.origin);
    if (u.pathname === currentPath) {
      if (push) {
        history.replaceState({ y: scrollY }, '', location.href);
        if (u.hash !== location.hash) history.pushState({ y: null }, '', u.pathname + u.search + u.hash);
      }
      scrollAfter(u, savedY, push);
      return;
    }
    const id = ++navId;
    if (push) {
      history.replaceState({ y: scrollY }, '', location.href);
      markTab(u.pathname);
    }
    startBar();
    try {
      const html = await load(u.pathname);
      if (id !== navId) return;
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const newTop = doc.querySelector('.wrap.top');
      const newMain = doc.querySelector('main#main');
      const curTop = document.querySelector('.wrap.top');
      const curMain = document.querySelector('main#main');
      if (!newTop || !newMain || !curTop || !curMain) { location.href = u.href; return; }
      await ensureStyles(doc);
      if (id !== navId) return;
      const focusInMain = curMain.contains(document.activeElement);
      document.title = doc.title;
      document.body.className = doc.body.className;
      curTop.replaceWith(newTop);
      if (!reduce) newMain.classList.add('swap-in');
      curMain.replaceWith(newMain);
      currentPath = u.pathname;
      if (push) history.pushState({ y: null }, '', u.pathname + u.search + u.hash);
      runScripts(doc);
      scrollAfter(u, savedY, false);
      if (focusInMain) {
        newMain.setAttribute('tabindex', '-1');
        newMain.focus({ preventScroll: true });
      }
      endBar();
      dispatchEvent(new Event('resize'));
    } catch {
      endBar();
      if (id === navId) location.href = u.href;
    }
  };

  const prefetchFrom = e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (eligible(a) && a.pathname !== currentPath) load(a.pathname).catch(() => {});
  };
  document.addEventListener('pointerover', prefetchFrom, { passive: true });
  document.addEventListener('touchstart', prefetchFrom, { passive: true });
  document.addEventListener('focusin', prefetchFrom, { passive: true });

  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!eligible(a)) return;
    if (a.pathname === currentPath && a.hash) return;
    e.preventDefault();
    swap(a.href, true, null);
  });

  addEventListener('popstate', e => {
    const savedY = e.state && typeof e.state.y === 'number' ? e.state.y : null;
    swap(location.href, false, savedY);
  });

  // Pre-warm primary nav tabs once idle so switching tabs feels instant.
  const warm = () => {
    document.querySelectorAll('.tabs a[href]').forEach(a => {
      if (eligible(a) && a.pathname !== currentPath) load(a.pathname).catch(() => {});
    });
  };
  if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 2500 });
  else setTimeout(warm, 1200);
})();

// Scroll edge cues for the horizontally scrollable .tabs pill bar on narrow screens.
(() => {
  const bindTabs = () => {
    const tabs = document.querySelector('.tabs');
    if (!tabs) return;
    const sync = () => {
      const max = tabs.scrollWidth - tabs.clientWidth;
      tabs.classList.toggle('fade-l', max > 2 && tabs.scrollLeft > 2);
      tabs.classList.toggle('fade-r', max > 2 && tabs.scrollLeft < max - 2);
    };
    if (!tabs.dataset.fadeBound) {
      tabs.dataset.fadeBound = '1';
      tabs.addEventListener('scroll', sync, { passive: true });
    }
    sync();
  };
  bindTabs();
  addEventListener('resize', bindTabs, { passive: true });
  // Re-bind after SPA swaps in pond.js (triggered via resize dispatch or DOM mutation).
  const mo = new MutationObserver(() => bindTabs());
  mo.observe(document.body, { childList: true });
})();
