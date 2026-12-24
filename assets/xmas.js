// frogscooper.dev, holiday theme. Adds class "xmas" to <html> from dec 1 through jan 1, by the
// visitor's local date. ?xmas=1 forces it on for preview, ?xmas=0 forces it off. The styles are
// in xmas.css, all keyed off that class. Loaded in <head> without defer so the class is set
// before the first paint.
(() => {
  const root = document.documentElement;
  const force = new URLSearchParams(location.search).get('xmas');
  const now = new Date();
  const m = now.getMonth(), d = now.getDate();
  const inSeason = m === 11 || (m === 0 && d === 1);
  const on = force === '1' || (force !== '0' && inSeason);
  if (!on) return;
  root.classList.add('xmas');

  // the tab icon is the pixel frog; swap in the one wearing a hat
  const icon = document.querySelector('link[rel="icon"]');
  if (icon) icon.href = '/assets/frog-xmas.svg';

  // the site's frog, in the header next to the wordmark, hat included
  const addFrog = () => {
    const id = document.querySelector('.bar .id strong');
    if (!id || id.querySelector('.xmas-frog')) return;
    const img = document.createElement('img');
    img.className = 'xmas-frog';
    img.src = '/assets/frog-xmas.svg';
    img.alt = '';
    img.width = 22;
    img.height = 30;
    id.prepend(img);
  };

  // light snowfall on a fixed canvas behind the page. skipped for reduced motion.
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let canvas = null, raf = 0, flakes = [], W = 0, H = 0, last = 0;
  const dpr = Math.min(devicePixelRatio || 1, 2);

  const fit = () => {
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const n = Math.round(Math.min(70, Math.max(18, W * H / 26000)));
    flakes = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: 0.8 + Math.random() * 1.6,
      v: 14 + Math.random() * 26,
      sway: Math.random() * 6.28,
      a: 0.25 + Math.random() * 0.45,
    }));
  };

  const frame = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#fff';
    for (const f of flakes) {
      f.y += f.v * dt;
      f.sway += dt * 0.8;
      f.x += Math.sin(f.sway) * 8 * dt;
      if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
      if (f.x > W + 4) f.x = -4; else if (f.x < -4) f.x = W + 4;
      g.globalAlpha = f.a;
      g.beginPath();
      g.arc(f.x, f.y, f.r, 0, 6.2832);
      g.fill();
    }
    raf = requestAnimationFrame(frame);
  };

  const startSnow = () => {
    if (canvas || motion.matches) return;
    canvas = document.createElement('canvas');
    canvas.className = 'xmas-snow';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.append(canvas);   // after the star field canvas, which paints over anything before it
    fit();
    addEventListener('resize', fit);
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const stopSnow = () => {
    if (!canvas) return;
    cancelAnimationFrame(raf);
    removeEventListener('resize', fit);
    canvas.remove();
    canvas = null;
  };

  // pause while the tab is hidden
  document.addEventListener('visibilitychange', () => {
    if (!canvas) return;
    if (document.hidden) cancelAnimationFrame(raf);
    else { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  motion.addEventListener('change', () => (motion.matches ? stopSnow() : startSnow()));

  const init = () => { addFrog(); startSnow(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
