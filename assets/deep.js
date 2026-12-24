// frogscooper.dev, Deep Field (from _designs/33-deep-field): a parallax field on a fixed 2D canvas. Four depths of stars and galaxies wrap
// round the viewport; the nearer a thing is the faster it slides as you scroll. Scrolling also
// moves you outward: near stars thin out, far galaxies come up and redden, and the sky warms from
// blue-black to a dull ember. A gauge on the right reads the redshift. Redraws only on scroll,
// resize and a slow twinkle (paused for reduced motion and hidden tabs).
(() => {
  // Skip the deep-field canvas, sprites, gauge, and scroll loop while the Christmas scene is active.
  if (document.documentElement.classList.contains('xmas')) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100vh;height:100lvh;z-index:-1;display:block;pointer-events:none';
  document.body.prepend(c);
  const g = c.getContext('2d');
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // galaxy sprites: a few shapes, each in three tints (blue, white-gold, red-shifted)
  const TINTS = [[190, 215, 255], [255, 236, 200], [255, 140, 90]];
  const sprite = (kind, tint) => {
    const s = 96, o = document.createElement('canvas'); o.width = o.height = s;
    const x = o.getContext('2d'), [r, gg, b] = tint;
    x.translate(s / 2, s / 2);
    if (kind === 0) {   // elliptical
      const gr = x.createRadialGradient(0, 0, 0, 0, 0, s / 2);
      gr.addColorStop(0, `rgba(255,255,255,.95)`); gr.addColorStop(.15, `rgba(${r},${gg},${b},.55)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      x.scale(1, .55); x.fillStyle = gr; x.beginPath(); x.arc(0, 0, s / 2, 0, 7); x.fill();
    } else {            // spiral: dots along two log arms
      x.globalCompositeOperation = 'lighter';
      for (let arm = 0; arm < 2; arm++) for (let i = 0; i < 260; i++) {
        const f = i / 260, th = f * 9 + arm * Math.PI + (rnd() - .5) * .5, rad = 3 + f * 40 + (rnd() - .5) * 4;
        x.fillStyle = `rgba(${r},${gg},${b},${.5 * (1 - f)})`;
        x.fillRect(Math.cos(th) * rad, Math.sin(th) * rad * (kind === 2 ? .45 : .8), 1.6, 1.6);
      }
      const gr = x.createRadialGradient(0, 0, 0, 0, 0, 14);
      gr.addColorStop(0, 'rgba(255,250,235,.95)'); gr.addColorStop(1, 'rgba(255,250,235,0)');
      x.fillStyle = gr; x.beginPath(); x.arc(0, 0, 14, 0, 7); x.fill();
    }
    return o;
  };
  const SPR = TINTS.map(t => [0, 1, 2].map(k => sprite(k, t)));

  // objects: depth 0 (farthest) .. 1 (nearest)
  const objs = [];
  for (let i = 0; i < 1100; i++) objs.push({ star: true, x: rnd(), y: rnd(), d: rnd() ** 1.6, m: rnd(), tw: rnd() * 6.28 });
  for (let i = 0; i < 170; i++) objs.push({ star: false, x: rnd(), y: rnd(), d: rnd() ** 2.2, k: Math.floor(rnd() * 3), rot: rnd() * 6.28, m: rnd() });

  let W = 0, H = 0, dpr = 1, raf = 0, t0 = performance.now();
  // the field follows its own eased copy of the scroll position, so it glides even when the page
  // jumps (smooth scrolling off: a wheel notch moves the page ~100px in one frame)
  let pos = scrollY, glide = 0;
  const fit = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const b = c.getBoundingClientRect(); W = b.width; H = b.height;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    draw();
  };
  const depth = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    return Math.min(1, Math.max(0, pos / max));
  };

  // the gauge
  const gauge = document.createElement('div');
  gauge.className = 'zgauge'; gauge.setAttribute('aria-hidden', 'true');
  gauge.innerHTML = '<span>z</span><div class="rail"><i></i></div><b>0.00</b>';
  document.body.append(gauge);
  const knob = gauge.querySelector('i'), zt = gauge.querySelector('b');

  function draw() {
    const f = depth(), now = (performance.now() - t0) / 1000;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // sky: blue-black, warming to ember-black the deeper you go
    const sky = g.createLinearGradient(0, 0, 0, H);
    const mix = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
    const top = mix([4, 6, 16], [14, 5, 6]), bot = mix([2, 3, 9], [6, 2, 4]);
    sky.addColorStop(0, `rgb(${top})`); sky.addColorStop(1, `rgb(${bot})`);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const travel = pos;
    for (const o of objs) {
      const par = .04 + o.d * .9;                   // near things slide faster
      const span = H + 120;
      let y = ((o.y * span - travel * par) % span + span) % span - 60;
      const x = o.x * W;
      if (o.star) {
        // near stars fade as you travel out, far ones stay
        const a = (.25 + .75 * o.m) * (1 - f * o.d * .9) * (reduce ? 1 : .8 + .2 * Math.sin(now * 1.3 + o.tw));
        const r = .35 + o.d * 1.4 * (.5 + o.m);
        g.fillStyle = `rgba(${o.d > .6 ? '235,242,255' : '255,246,230'},${a.toFixed(3)})`;
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        if (o.d > .85 && o.m > .8) { g.fillStyle = `rgba(200,220,255,${(a * .12).toFixed(3)})`; g.beginPath(); g.arc(x, y, r * 6, 0, 7); g.fill(); }
      } else {
        // far galaxies redden and brighten as you go deeper
        const red = Math.min(2, Math.floor((1 - o.d) * 1.4 + f * 1.6));
        const vis = (1 - o.d) < .5 ? .5 + .5 * (1 - f) : .2 + .8 * f;
        const size = 8 + o.d * 70 * (.4 + o.m);
        g.globalAlpha = Math.min(1, vis * (.35 + .5 * o.m));
        g.save(); g.translate(x, y); g.rotate(o.rot); g.drawImage(SPR[red][o.k], -size / 2, -size / 2, size, size); g.restore();
        g.globalAlpha = 1;
      }
    }
    // edge vignette
    g.globalCompositeOperation = 'source-over';
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    // gauge: z grows fast at the end, like lookback does
    const z = Math.expm1(f * 2.5) / Math.expm1(2.5) * 11.1;
    knob.style.top = (f * 100).toFixed(2) + '%';
    zt.textContent = z.toFixed(2);
  }

  const loop = () => { draw(); raf = (!reduce && !document.hidden) ? setTimeout(() => requestAnimationFrame(loop), 66) : 0; };
  const follow = () => {
    const d = scrollY - pos;
    pos = (reduce || Math.abs(d) < .5) ? scrollY : pos + d * .16;
    draw();
    glide = pos !== scrollY ? requestAnimationFrame(follow) : 0;
  };
  addEventListener('scroll', () => { if (!glide) glide = requestAnimationFrame(follow); }, { passive: true });
  addEventListener('resize', fit);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !raf) loop(); });
  fit(); loop();
})();
