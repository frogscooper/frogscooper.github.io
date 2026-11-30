// 34 Orrery: a printed solar system behind the sheets. One planet per project card (read from the
// page, so a new card adds a planet), on tilted orbits with Kepler's periods (T ~ a^1.5), each
// labelled with its project. Hovering or focusing a card lights its orbit and planet in vermilion.
// Drawn on a fixed 2D canvas at ~30 fps; one still frame for reduced motion.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100vh;height:100lvh;z-index:-1;display:block;pointer-events:none';
  document.body.prepend(c);
  const g = c.getContext('2d');
  const INK = '27,33,64', RED = '210,75,42';
  const NAMES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const cards = [...document.querySelectorAll('#grid > .card')];
  const planets = cards.map((card, i) => {
    const name = (card.querySelector('h3')?.textContent || '').trim();
    const idx = card.querySelector('.idx'); if (idx) idx.dataset.planet = NAMES[i] || '';
    return { card, name, n: i, a: .2 + i * .13, e: .02 + rnd() * .08, w: rnd() * 6.28, ph: rnd() * 6.28, r: 3 + (name.length % 4) + (i === 2 ? 3 : 0), ring: i === 4, moons: i % 3 === 1 ? 1 : 0 };
  });
  let lit = -1;
  planets.forEach((p, i) => {
    const on = () => { lit = i; p.card.classList.add('lit'); if (reduce) draw(0); };
    const off = () => { if (lit === i) lit = -1; p.card.classList.remove('lit'); if (reduce) draw(0); };
    p.card.addEventListener('pointerenter', on); p.card.addEventListener('pointerleave', off);
    p.card.addEventListener('focusin', on); p.card.addEventListener('focusout', off);
  });
  const specks = Array.from({ length: 260 }, () => [rnd(), rnd(), rnd()]);

  let W = 0, H = 0, dpr = 1;
  const fit = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const b = c.getBoundingClientRect(); W = b.width; H = b.height;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
    draw(t);
  };

  function draw(time) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#efe7d6'; g.fillRect(0, 0, W, H);
    // paper grain and ink specks
    for (const [x, y, m] of specks) { g.fillStyle = `rgba(${INK},${(.05 + m * .12).toFixed(3)})`; g.fillRect(x * W, y * H, m > .9 ? 1.6 : .8, m > .9 ? 1.6 : .8); }

    // centred in the open band above the sheets; it drifts up behind them as you scroll
    const band = Math.max(300, H * .46), tilt = .3;
    const cx = W * .5, cy = 52 + band / 2 - scrollY * .45;
    const S = Math.min(W * .49, band * .5 / tilt / .98);
    // graticule: faint radial lines from the sun
    g.strokeStyle = `rgba(${INK},.05)`; g.lineWidth = 1;
    for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * S * 2, cy + Math.sin(a) * S * 2 * tilt); g.stroke(); }

    // orbits (ellipses with the sun at a focus), then planets in front-to-back order
    const pos = planets.map(p => {
      const a = p.a * S, b = a * Math.sqrt(1 - p.e * p.e), f = a * p.e;
      const M = p.ph + time * .35 / Math.pow(p.a / .2, 1.5);
      let E = M; for (let k = 0; k < 4; k++) E = M + p.e * Math.sin(E);   // Kepler's equation
      const ox = a * Math.cos(E) - f, oy = b * Math.sin(E);
      const rx = ox * Math.cos(p.w) - oy * Math.sin(p.w), ry = ox * Math.sin(p.w) + oy * Math.cos(p.w);
      const on = lit === p.n;
      g.save(); g.translate(cx, cy); g.scale(1, tilt); g.rotate(p.w);
      g.beginPath(); g.ellipse(-f, 0, a, b, 0, 0, 6.283);
      g.restore();
      g.strokeStyle = on ? `rgba(${RED},.9)` : `rgba(${INK},${p.n % 2 ? .22 : .3})`;
      g.lineWidth = on ? 1.6 : 1;
      g.setLineDash(p.n % 2 && !on ? [2, 4] : []);
      g.stroke(); g.setLineDash([]);
      return { p, x: cx + rx, y: cy + ry * tilt, on };
    });

    // the sun: hatched rings
    for (let k = 6; k >= 1; k--) { g.beginPath(); g.arc(cx, cy, 7 + k * 5, 0, 6.283); g.strokeStyle = `rgba(${RED},${(.06 + (6 - k) * .03).toFixed(3)})`; g.lineWidth = 1; g.stroke(); }
    g.beginPath(); g.arc(cx, cy, 11, 0, 6.283); g.fillStyle = `rgb(${RED})`; g.fill();
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283 + time * .02; g.beginPath(); g.moveTo(cx + Math.cos(a) * 15, cy + Math.sin(a) * 15); g.lineTo(cx + Math.cos(a) * 21, cy + Math.sin(a) * 21); g.strokeStyle = `rgba(${RED},.6)`; g.stroke(); }

    pos.sort((a, b) => a.y - b.y).forEach(({ p, x, y, on }) => {
      const col = on ? `rgb(${RED})` : `rgb(${INK})`;
      if (p.ring) { g.beginPath(); g.ellipse(x, y, p.r * 2.3, p.r * .7, -.3, 0, 6.283); g.strokeStyle = col; g.lineWidth = 1; g.stroke(); }
      g.beginPath(); g.arc(x, y, p.r + (on ? 2 : 0), 0, 6.283); g.fillStyle = '#efe7d6'; g.fill();
      g.lineWidth = 1.3; g.strokeStyle = col; g.stroke();
      // shaded half, lit from the sun
      const sa = Math.atan2(y - cy, x - cx);
      g.beginPath(); g.arc(x, y, p.r + (on ? 2 : 0), sa - Math.PI / 2, sa + Math.PI / 2); g.closePath(); g.fillStyle = col; g.fill();
      for (let m = 0; m < p.moons; m++) { const ma = time * 1.4 + p.n; g.beginPath(); g.arc(x + Math.cos(ma) * (p.r + 7), y + Math.sin(ma) * (p.r + 7) * .5, 1.4, 0, 6.283); g.fillStyle = col; g.fill(); }
      g.font = `${on ? '700 ' : ''}11px "JetBrains Mono", monospace`;
      g.fillStyle = on ? `rgb(${RED})` : `rgba(${INK},.62)`;
      g.fillText(`${NAMES[p.n]}  ${p.name}`, x + p.r + 8, y + 4);
    });
  }

  let t = 30, last = 0, shown = 0;
  const loop = now => {
    requestAnimationFrame(loop);
    if (document.hidden || now - shown < 32) return;
    t += last ? Math.min(.1, (now - last) / 1000) : 0; last = now; shown = now;
    draw(t);
  };
  addEventListener('resize', fit);
  if (reduce) addEventListener('scroll', () => requestAnimationFrame(() => draw(t)), { passive: true });
  fit();
  if (!reduce) requestAnimationFrame(loop);
})();
