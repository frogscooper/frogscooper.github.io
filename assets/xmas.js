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
    const n = Math.round(Math.min(130, Math.max(30, W * H / 14000)));
    flakes = Array.from({ length: n }, () => {
      const z = Math.random();                  // depth: 0 distant .. 1 near
      return {
        x: Math.random() * W, y: Math.random() * H,
        r: 0.65 + z * 1.65,
        v: 12 + z * 28,
        sway: Math.random() * 6.28,
        drift: 5 + z * 9,
        a: 0.2 + z * 0.52,
        tint: z < 0.35 ? '#cfe0ff' : '#ffffff',
      };
    });
  };

  const frame = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    for (const f of flakes) {
      f.y += f.v * dt;
      f.sway += dt * 0.75;
      f.x += Math.sin(f.sway) * f.drift * dt;
      if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
      if (f.x > W + 4) f.x = -4; else if (f.x < -4) f.x = W + 4;
      g.globalAlpha = f.a;
      g.fillStyle = f.tint;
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

  // the town: a cold night over a snowy old town, with a castle on its crag beyond. Snow-capped
  // mountains, gabled and stepped-gable houses with lit windows, a gothic church spire, and a
  // moon. It is one SVG along the bottom of the viewport, generated from a fixed seed so it looks
  // the same on every visit, and rebuilt to the screen's width on resize. It sits above the star
  // field and below the snow and the page content.
  const C = {
    far: '#17203a', near: '#101729', back: '#121a2e', front: '#090e1b', castle: '#0e1527',
    edge: '#34476f', snow: '#dce6f6', lit: '#ffc56a', dark: '#1a2440', ground: '#4d5d7d',
  };

  const townSVG = (VW) => {
    const H = 600;
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const R = (a, b) => a + (b - a) * rnd();
    const f = (n) => n.toFixed(1);
    let s = '';

    // a ridge of peaks, with snow clipped above a ragged snowline
    const ridge = (id, base, amp, step, fill, snowOp) => {
      const pts = [];
      for (let x = -step; x <= VW + step; x += step * R(.6, 1.3)) pts.push([x, base - amp * (.25 + .75 * rnd())]);
      const d = `M${-step},${H}` + pts.map(([x, y]) => `L${f(x)},${f(y)}`).join('') + `L${VW + step},${H}Z`;
      const line = base - amp * .62;
      let clip = `M${-step},0`;
      for (let x = -step; x <= VW + step; x += 14) clip += `L${x},${f(line + R(-9, 9))}`;
      clip += `L${VW + step},0Z`;
      return `<clipPath id="${id}"><path d="${clip}"/></clipPath><path d="${d}" fill="${fill}"/><path d="${d}" fill="${C.snow}" fill-opacity="${snowOp}" clip-path="url(#${id})"/>`;
    };

    // a window, lit or dark; lit ones get a warm halo
    const win = (x, y, w, h, p, arch) => {
      const on = rnd() < p;
      const shape = arch
        ? `<path d="M${f(x)},${f(y + h)}V${f(y + w / 2)}A${f(w / 2)},${f(w / 2)} 0 0 1 ${f(x + w)},${f(y + w / 2)}V${f(y + h)}Z" fill="${on ? C.lit : C.dark}" ${on ? `fill-opacity="${R(.7, 1).toFixed(2)}"` : ''}/>`
        : `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${on ? C.lit : C.dark}" ${on ? `fill-opacity="${R(.7, 1).toFixed(2)}"` : ''}/>`;
      return (on ? `<circle cx="${f(x + w / 2)}" cy="${f(y + h / 2)}" r="${f(h * 1.6)}" fill="url(#xt-glow)"/>` : '') + shape;
    };

    // a round tower with a conical roof, moonlit on its right side
    const tower = (x, w, top, base, roof, p) => {
      let t = `<rect x="${f(x - w / 2)}" y="${f(top)}" width="${f(w)}" height="${f(base - top)}" fill="${C.castle}"/>`;
      t += `<path d="M${f(x + w / 2)},${f(top)}V${f(base)}" stroke="${C.edge}" stroke-width="1.2"/>`;
      t += `<path d="M${f(x - w / 2 - 3)},${f(top)}L${f(x)},${f(top - roof)}L${f(x + w / 2 + 3)},${f(top)}Z" fill="${C.castle}"/>`;
      t += `<path d="M${f(x)},${f(top - roof)}L${f(x + w / 2 + 3)},${f(top)}L${f(x + w * .1)},${f(top)}Z" fill="${C.snow}" fill-opacity=".55"/>`;
      t += `<path d="M${f(x)},${f(top - roof)}v-9" stroke="${C.edge}" stroke-width="1"/><path d="M${f(x)},${f(top - roof - 9)}l7,2-7,2z" fill="#8e2335"/>`;
      for (let y = top + 12; y < base - 18; y += 26) t += win(x - 2.5, y, 5, 9, p, true);
      return t;
    };

    const crenels = (x0, x1, y, fill) => {
      let c = '';
      for (let x = x0; x < x1 - 6; x += 12) c += `<rect x="${f(x)}" y="${f(y - 7)}" width="7" height="7" fill="${fill}"/><rect x="${f(x)}" y="${f(y - 8)}" width="7" height="1.6" fill="${C.snow}" fill-opacity=".6"/>`;
      return c;
    };

    // the castle on its crag
    const castle = (cx, y0) => {
      let k = `<path d="M${cx - 380},${H}Q${cx - 230},400 ${cx - 140},${y0}L${cx + 140},${y0 - 2}Q${cx + 230},392 ${cx + 400},${H}Z" fill="${C.near}"/>`;
      k += `<path d="M${cx - 300},440Q${cx - 210},392 ${cx - 140},${y0}L${cx + 140},${y0 - 2}Q${cx + 210},380 ${cx + 290},430" fill="none" stroke="${C.snow}" stroke-opacity=".35" stroke-width="3"/>`;
      // curtain wall
      k += `<rect x="${cx - 135}" y="${y0 - 46}" width="262" height="46" fill="${C.castle}"/>` + crenels(cx - 135, cx + 127, y0 - 46, C.castle);
      // great hall with a steep roof and tall gothic windows
      k += `<rect x="${cx - 78}" y="${y0 - 84}" width="96" height="84" fill="${C.castle}"/>`;
      k += `<path d="M${cx - 82},${y0 - 84}L${cx - 30},${y0 - 140}L${cx + 22},${y0 - 84}Z" fill="${C.castle}"/><path d="M${cx - 30},${y0 - 140}L${cx + 22},${y0 - 84}L${cx - 8},${y0 - 84}Z" fill="${C.snow}" fill-opacity=".5"/>`;
      for (let i = 0; i < 4; i++) k += win(cx - 68 + i * 22, y0 - 74, 8, 22, .75, true);
      // the keep: square, crenellated, with a tall spire and corner turrets
      k += `<rect x="${cx + 18}" y="${y0 - 178}" width="46" height="178" fill="${C.castle}"/><path d="M${cx + 64},${y0 - 178}V${y0}" stroke="${C.edge}" stroke-width="1.2"/>`;
      k += crenels(cx + 18, cx + 66, y0 - 178, C.castle);
      k += `<path d="M${cx + 22},${y0 - 186}L${cx + 41},${y0 - 280}L${cx + 60},${y0 - 186}Z" fill="${C.castle}"/><path d="M${cx + 41},${y0 - 280}L${cx + 60},${y0 - 186}L${cx + 44},${y0 - 186}Z" fill="${C.snow}" fill-opacity=".55"/>`;
      k += `<path d="M${cx + 41},${y0 - 280}v-12M${cx + 36},${y0 - 286}h10" stroke="${C.edge}" stroke-width="1.4"/>`;
      for (let y = y0 - 160; y < y0 - 20; y += 30) k += win(cx + 37, y, 7, 12, .6, true);
      k += tower(cx + 16, 12, y0 - 190, y0 - 150, 30, 0) + tower(cx + 66, 12, y0 - 190, y0 - 150, 30, 0);
      // round towers along the wall
      k += tower(cx - 135, 28, y0 - 98, y0, 54, .5) + tower(cx + 127, 28, y0 - 92, y0, 50, .5);
      k += tower(cx - 96, 20, y0 - 128, y0, 46, .5) + tower(cx + 92, 18, y0 - 146, y0, 52, .5);
      return k;
    };

    // a gothic church: a long nave and a tall spire with a lit clock face
    const church = (x, g) => {
      let c = `<rect x="${x}" y="${g - 96}" width="140" height="96" fill="${C.back}"/>`;
      c += `<path d="M${x - 4},${g - 96}L${x + 70},${g - 150}L${x + 144},${g - 96}Z" fill="${C.back}"/><path d="M${x - 4},${g - 96}L${x + 70},${g - 150}L${x + 144},${g - 96}" fill="none" stroke="${C.snow}" stroke-opacity=".7" stroke-width="4"/>`;
      for (let i = 0; i < 4; i++) c += win(x + 18 + i * 30, g - 80, 10, 34, .9, true);
      const tx = x - 40;
      c += `<rect x="${tx}" y="${g - 200}" width="44" height="200" fill="${C.back}"/>`;
      c += `<path d="M${tx - 4},${g - 200}L${tx + 22},${g - 330}L${tx + 48},${g - 200}Z" fill="${C.back}"/><path d="M${tx + 22},${g - 330}L${tx + 48},${g - 200}L${tx + 26},${g - 200}Z" fill="${C.snow}" fill-opacity=".5"/>`;
      c += `<path d="M${tx + 22},${g - 330}v-18M${tx + 15},${g - 341}h14" stroke="#d9ad4f" stroke-width="2" stroke-opacity=".8"/>`;
      c += `<circle cx="${tx + 22}" cy="${g - 170}" r="22" fill="url(#xt-glow)"/><circle cx="${tx + 22}" cy="${g - 170}" r="10" fill="${C.lit}" fill-opacity=".85"/><path d="M${tx + 22},${g - 170}v-7M${tx + 22},${g - 170}h5" stroke="${C.back}" stroke-width="1.5"/>`;
      c += win(tx + 17, g - 135, 10, 26, .9, true) + win(tx + 17, g - 90, 10, 26, .9, true);
      return c;
    };

    // a row of gabled town houses facing the street, some with stepped gables, snow on every ledge
    const houses = (g, k, fill, snowOp, p, skip) => {
      let h = '';
      for (let x = -20 * k; x < VW;) {
        const w = R(48, 96) * k, hh = R(58, 170) * k, roof = w * R(.6, .95), top = g - hh, kind = rnd();
        // some households are up late, most have gone to bed
        const q = rnd() < .45 ? Math.min(.9, p * 2.4) : p * .25;
        if (skip && x + w > skip[0] && x < skip[1]) { x = skip[1] + R(0, 10); continue; }
        h += `<rect x="${f(x)}" y="${f(top)}" width="${f(w)}" height="${f(hh)}" fill="${fill}"/>`;
        if (kind < .25) {
          // stepped gable
          const n = 4, sw = w / (2 * n + 1), sh = roof / (n + .5);
          let d = `M${f(x)},${f(top)}`, snow = '';
          for (let i = 0; i < n; i++) {
            const y = top - sh * (i + 1);
            d += `V${f(y)}H${f(x + sw * (i + 1))}`;
            snow += `<rect x="${f(x + sw * i)}" y="${f(y - 2.5 * k)}" width="${f(sw + 1)}" height="${f(3 * k)}"/>`;
            snow += `<rect x="${f(x + w - sw * (i + 1))}" y="${f(y - 2.5 * k)}" width="${f(sw + 1)}" height="${f(3 * k)}"/>`;
          }
          const yTop = top - sh * (n + .5);
          d += `V${f(yTop)}H${f(x + w - sw * n)}`;
          for (let i = n - 1; i >= 0; i--) d += `V${f(top - sh * (i + 1))}H${f(x + w - sw * i)}`;
          d += `V${f(top)}Z`;
          snow += `<rect x="${f(x + sw * n)}" y="${f(yTop - 2.5 * k)}" width="${f(sw + 1)}" height="${f(3 * k)}"/>`;
          h += `<path d="${d}" fill="${fill}"/><g fill="${C.snow}" fill-opacity="${snowOp}">${snow}</g>`;
        } else if (kind < .55) {
          // eaves to the street: a broad roof under a thick blanket of snow, with a dormer
          const ry = top - roof * .5;
          h += `<path d="M${f(x - 4)},${f(top)}L${f(x + w * .16)},${f(ry)}H${f(x + w * .84)}L${f(x + w + 4)},${f(top)}Z" fill="${C.snow}" fill-opacity="${f(snowOp * .72)}"/>`;
          h += `<path d="M${f(x + w * .16)},${f(ry)}H${f(x + w * .84)}" stroke="${C.snow}" stroke-opacity="${snowOp}" stroke-width="${f(2 * k)}"/>`;
          h += `<path d="M${f(x - 4)},${f(top)}H${f(x + w + 4)}" stroke="${fill}" stroke-width="${f(2.5 * k)}"/>`;
          const dx = x + w * R(.35, .55);
          h += `<rect x="${f(dx)}" y="${f(top - roof * .38)}" width="${f(12 * k)}" height="${f(roof * .34)}" fill="${fill}"/><path d="M${f(dx - 2 * k)},${f(top - roof * .38)}L${f(dx + 6 * k)},${f(top - roof * .38 - 7 * k)}L${f(dx + 14 * k)},${f(top - roof * .38)}Z" fill="${C.snow}" fill-opacity="${snowOp}"/>`;
          h += win(dx + 3 * k, top - roof * .32, 6 * k, 8 * k, q, false);
        } else {
          // plain steep gable, a chimney now and then
          if (rnd() < .4) {
            const cx = x + w * R(.6, .75);
            h += `<rect x="${f(cx)}" y="${f(top - roof * .75)}" width="${f(7 * k)}" height="${f(roof * .6)}" fill="${fill}"/><rect x="${f(cx - 1)}" y="${f(top - roof * .75 - 3 * k)}" width="${f(9 * k)}" height="${f(3 * k)}" fill="${C.snow}" fill-opacity="${snowOp}"/>`;
          }
          h += `<path d="M${f(x - 2)},${f(top)}L${f(x + w / 2)},${f(top - roof)}L${f(x + w + 2)},${f(top)}Z" fill="${fill}"/>`;
          h += `<path d="M${f(x - 2)},${f(top)}L${f(x + w / 2)},${f(top - roof)}L${f(x + w + 2)},${f(top)}" fill="none" stroke="${C.snow}" stroke-opacity="${snowOp}" stroke-width="${f(3.5 * k)}" stroke-linejoin="round"/>`;
        }
        // a round window in the gable, then floors of windows
        if (kind < .25 || kind >= .55) h += win(x + w / 2 - 3 * k, top - roof * .45, 6 * k, 6 * k, q * .7, false);
        const cols = Math.max(1, Math.floor(w / (19 * k))), gap = w / cols;
        for (let y = top + 12 * k; y < g - 26 * k; y += 24 * k)
          for (let c = 0; c < cols; c++) h += win(x + gap * c + gap / 2 - 4 * k, y, 8 * k, 12 * k, q, false);
        // ledge of snow on the sill of the ground floor
        h += `<rect x="${f(x)}" y="${f(g - 22 * k)}" width="${f(w)}" height="${f(2 * k)}" fill="${C.snow}" fill-opacity="${snowOp * .6}"/>`;
        x += w + R(-2, 6) * k;
      }
      return h;
    };

    s += ridge('xt-m1', 420, 190, 150, C.far, .32);
    s += ridge('xt-m2', 470, 80, 210, C.near, .18);
    // the castle, drawn large on its crag, with snowy pines on the slopes
    const cx = Math.max(520, VW * .74), y0 = 420, sc = 1.3;
    s += `<g transform="translate(${f(cx)},${y0}) scale(${sc}) translate(${f(-cx)},${-y0})">${castle(cx, y0)}</g>`;
    const pine = (x, y, h) => `<path d="M${f(x)},${f(y - h)}L${f(x + h * .32)},${f(y - h * .45)}H${f(x + h * .14)}L${f(x + h * .42)},${f(y)}H${f(x - h * .42)}L${f(x - h * .14)},${f(y - h * .45)}H${f(x - h * .32)}Z" fill="${C.near}"/><path d="M${f(x)},${f(y - h)}L${f(x + h * .32)},${f(y - h * .45)}H${f(x + h * .1)}ZM${f(x + h * .14)},${f(y - h * .45)}L${f(x + h * .42)},${f(y)}H${f(x + h * .2)}Z" fill="${C.snow}" fill-opacity=".45"/>`;
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1, t = R(.25, 1), x = cx + side * (190 + t * 260);
      s += pine(x, 470 + t * 70 + R(-8, 8), R(18, 30));
    }
    // cold mist settling over the rooftops
    s += `<rect x="0" y="${H - 190}" width="${VW}" height="150" fill="url(#xt-mist)"/>`;
    const chx = Math.max(140, VW * .2);
    s += church(chx, H - 58);
    s += houses(H - 58, .78, C.back, .55, .2, [chx - 44, chx + 146]);
    s += `<rect x="0" y="${H - 120}" width="${VW}" height="90" fill="url(#xt-mist)" opacity=".7"/>`;
    s += houses(H - 24, 1, C.front, .8, .24);
    // snow on the ground, drifting
    let d = `M0,${H}V${H - 24}`;
    for (let x = 0; x <= VW; x += 60) d += `Q${x + 30},${f(H - 24 - R(2, 9))} ${x + 60},${f(H - 24 + R(-2, 3))}`;
    s += `<path d="${d}V${H}Z" fill="url(#xt-ground)"/><path d="${d.replace(/V\d+$/, '')}" fill="none" stroke="${C.snow}" stroke-opacity=".4" stroke-width="2"/>`;

    return `<svg class="xmas-town" viewBox="0 0 ${VW} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><linearGradient id="xt-mist" x2="0" y2="1"><stop offset="0" stop-color="#8ea6d4" stop-opacity="0"/><stop offset=".6" stop-color="#8ea6d4" stop-opacity=".12"/><stop offset="1" stop-color="#8ea6d4" stop-opacity="0"/></linearGradient><linearGradient id="xt-ground" x2="0" y2="1"><stop offset="0" stop-color="#8797b8"/><stop offset="1" stop-color="#3b4a68"/></linearGradient><radialGradient id="xt-glow"><stop offset="0" stop-color="#ffb84d" stop-opacity=".35"/><stop offset="1" stop-color="#ffb84d" stop-opacity="0"/></radialGradient></defs>
      ${s}
    </svg>`;
  };

  // the sky: built specifically for the snowy town, replacing the regular deep-field stars and
  // galaxies. Crisp sparse winter stars with a few 4-point diamond glints, a faint northern
  // frost veil, slowly drifting cloud wisps, and the Star of Bethlehem shining over the spire.
  const skyHTML = () => {
    let seed = 25;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const R = (a, b) => a + (b - a) * rnd();
    let stars = '';
    for (let i = 0; i < 68; i++) {
      const x = R(1, 99).toFixed(2);
      const y = (Math.pow(rnd(), 1.35) * 62 + 1).toFixed(2);   // denser higher up
      const big = rnd() < 0.19;
      const warm = rnd() < 0.32;
      const cls = `xs-st${big ? ' xs-glint' : ''}${warm ? ' xs-warm' : ''}`;
      const sz = big ? R(7, 13).toFixed(1) : R(1.2, 2.5).toFixed(1);
      const op = R(0.35, 0.9).toFixed(2);
      const dur = R(3.2, 7.5).toFixed(1);
      const del = (-R(0, 7)).toFixed(1);
      stars += `<i class="${cls}" style="left:${x}%;top:${y}%;width:${sz}px;height:${sz}px;--op:${op};animation-duration:${dur}s;animation-delay:${del}s"></i>`;
    }
    return `
      <div class="xmas-aurora" aria-hidden="true"></div>
      <div class="xmas-stars" aria-hidden="true">${stars}</div>
      <div class="xmas-clouds" aria-hidden="true">
        <div class="xmas-cloud c1"></div>
        <div class="xmas-cloud c2"></div>
        <div class="xmas-cloud c3"></div>
      </div>
      <svg class="xmas-beth" viewBox="-80 -80 160 160" aria-hidden="true">
        <defs>
          <radialGradient id="xb-halo">
            <stop offset="0" stop-color="#fff4cc" stop-opacity=".75"/>
            <stop offset=".22" stop-color="#e8c26d" stop-opacity=".28"/>
            <stop offset=".55" stop-color="#b8cce8" stop-opacity=".08"/>
            <stop offset="1" stop-color="#b8cce8" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle r="76" fill="url(#xb-halo)"/>
        <circle r="21" fill="none" stroke="#f0d592" stroke-opacity=".16" stroke-width=".6"/>
        <path d="M0,-58 L2.6,-6 L50,0 L2.6,6 L0,74 L-2.6,6 L-50,0 L-2.6,-6 Z" fill="#fff5d6" fill-opacity=".9"/>
        <path d="M0,-30 L4,-4 L30,0 L4,4 L0,30 L-4,4 L-30,0 L-4,-4 Z" fill="#f2cf7e" fill-opacity=".55" transform="rotate(45)"/>
        <circle r="4.2" fill="#ffffff"/>
      </svg>`;
  };

  let nave = null, builtFor = 0;
  const build = () => {
    const box = nave.querySelector('.xmas-town-box');
    const w = innerWidth, h = box.getBoundingClientRect().height || 1;
    if (Math.abs(w - builtFor) < 40) return;
    builtFor = w;
    box.innerHTML = townSVG(Math.max(640, Math.round(600 * w / h)));
  };
  const addNave = () => {
    if (nave) return;
    nave = document.createElement('div');
    nave.className = 'xmas-nave';
    nave.setAttribute('aria-hidden', 'true');
    nave.innerHTML = `${skyHTML()}<div class="xmas-haze"></div><div class="xmas-moon"></div><div class="xmas-town-box"></div>`;
    document.body.append(nave);   // before the snow canvas
    build();
    let t = 0;
    addEventListener('resize', () => { clearTimeout(t); t = setTimeout(build, 150); });
  };

  const init = () => { addFrog(); addNave(); startSnow(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
