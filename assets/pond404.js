// frogscooper.dev, 404 pixel-art pond canvas ("nothing on this lilypad").
// Renders a 192x108 Bayer-dithered nocturnal pond at ~20 fps matching xmas.js / torii.js:
// starry sky, cratered moon with water reflection, far shoreline, shaded pixel lilypad,
// marching-ants silhouette of the plum-blossom hat frog (assets/frog.svg), pixel "?",
// expanding pixel ripples, and theme-matched ambient life (snow/aurora, plum petals/torii, or starlight).
(() => {
  const canvas = document.querySelector('.water canvas.pond-px');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;

  const W = 192, H = 108;
  canvas.width = W;
  canvas.height = H;

  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = W;
  bgCanvas.height = H;
  const bg = bgCanvas.getContext('2d', { alpha: false });
  bg.imageSmoothingEnabled = false;

  const BAYER = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5,
  ];
  const bayerAt = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

  const makeRng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const px = (g, x, y, col, w = 1, h = 1) => {
    g.fillStyle = col;
    g.fillRect(x | 0, y | 0, w | 0, h | 0);
  };

  // Detect active site theme from <html> classes set by assets/xmas.js.
  const root = document.documentElement;
  const theme = root.classList.contains('xmas') ? 'xmas'
    : root.classList.contains('torii') ? 'torii'
    : 'deep';

  const THEMES = {
    xmas: {
      sky: ['#050918', '#0a142d', '#112147', '#1a315e', '#243f70'],
      water: ['#122448', '#0b1733', '#070f24', '#040917', '#02050d'],
      bank: '#0b1326',
      bankHi: '#1c2f54',
      snow: '#c9dcf5',
      snowMid: '#85a2cc',
      moon: '#f5f9ff', moonMid: '#d5e3f7', moonShade: '#a4b9d8', halo: '#6d8cb8',
      pad: ['#0d2418', '#163d28', '#246340', '#368758', '#56b57c'],
      padRim: '#112e1e',
      dew: '#d8fce4',
      ripple: '#7ee2a0',
      rippleDim: '#346e52',
      ghost: '#eef4ff',
      ghostTint: '#7ee2a0',
      qOut: '#090d1c', qFill: '#ff8a80', qHi: '#ffd0cb', qShade: '#c94c46',
      glint: '#dceaff',
      aurora: ['#255c78', '#3c8390', '#63a9ae'],
      mote: '#e4eefb',
    },
    torii: {
      sky: ['#040714', '#081129', '#0f1f45', '#183061', '#234278'],
      water: ['#102347', '#0a1836', '#061026', '#040918', '#02050d'],
      bank: '#091124',
      bankHi: '#192d52',
      snow: '#a6c0e4',
      snowMid: '#5a78a8',
      moon: '#fff8ea', moonMid: '#e6dcc8', moonShade: '#b3ad9e', halo: '#6e84ab',
      pad: ['#0b222e', '#133a4c', '#1f5b6e', '#307c91', '#54a9bd'],
      padRim: '#0f2d3b',
      dew: '#d4f8ff',
      ripple: '#7ae4f5',
      rippleDim: '#2f6b7d',
      ghost: '#eef4ff',
      ghostTint: '#7ae4f5',
      qOut: '#080b18', qFill: '#ff7c6e', qHi: '#ffd97d', qShade: '#c4423b',
      glint: '#fff0d4',
      torii: '#c93834', toriiHi: '#ff6e5e', toriiDark: '#59161b',
      petal: ['#f7b9ca', '#ffd9e3', '#e0859f'],
      mote: '#ffd97d',
    },
    deep: {
      sky: ['#020308', '#070b1a', '#0d1633', '#15244d', '#1e3366'],
      water: ['#101f42', '#0a142e', '#060d20', '#040814', '#02040a'],
      bank: '#070c1c',
      bankHi: '#18284d',
      snow: '#a9cbff',
      snowMid: '#5d79b8',
      moon: '#f2f7ff', moonMid: '#cfe0ff', moonShade: '#8fa9d6', halo: '#5d79b8',
      pad: ['#0d1c33', '#183259', '#274d85', '#3c6cb0', '#6394d6'],
      padRim: '#122645',
      dew: '#e8f2ff',
      ripple: '#a9cbff',
      rippleDim: '#3f5a8c',
      ghost: '#eef2fb',
      ghostTint: '#a9cbff',
      qOut: '#04050c', qFill: '#a9cbff', qHi: '#ffffff', qShade: '#5d79b8',
      glint: '#dfeaff',
      mote: '#a9cbff',
    },
  };
  const P = THEMES[theme];

  const WATER_Y = 34;
  const MOON_X = 152, MOON_Y = 14, MOON_R = 7;
  const PAD_CX = 84, PAD_CY = 75, PAD_RX = 31, PAD_RY = 11.5;

  // Build static sky, moon, horizon bank, and base water onto bgCanvas.
  const rnd = makeRng(404);
  const bankTop = new Int16Array(W);

  // 1. Sky Bayer-dithered gradient
  for (let y = 0; y < WATER_Y; y++) {
    const f = (y / (WATER_Y - 1)) * (P.sky.length - 1);
    const i = Math.min(P.sky.length - 2, Math.floor(f));
    const frac = f - i;
    for (let x = 0; x < W; x++) {
      px(bg, x, y, bayerAt(x, y) < frac ? P.sky[i + 1] : P.sky[i]);
    }
  }

  // 2. Subtle Bayer-dithered aurora veil in xmas mode
  if (theme === 'xmas') {
    for (let x = 4; x < W - 4; x++) {
      const env = Math.pow(Math.sin((x / W) * Math.PI), 1.3);
      const topY = Math.round(7 + Math.sin(x * 0.055) * 3 + Math.cos(x * 0.11) * 1.5);
      const h = Math.round(11 * env);
      for (let dy = 0; dy < h; dy++) {
        const y = topY + dy;
        if (y < 1 || y >= WATER_Y - 3) continue;
        const t = dy / Math.max(1, h);
        const alpha = Math.sin(t * Math.PI) * env * 0.34;
        if (bayerAt(x, y) < alpha) {
          const ci = t < 0.35 ? 0 : t < 0.72 ? 1 : 2;
          px(bg, x, y, P.aurora[ci]);
        }
      }
    }
  }

  // 3. Moon halo + cratered pixel moon
  for (let dy = -20; dy <= 20; dy++) {
    for (let dx = -20; dx <= 20; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= MOON_R + 0.5 || d > 19) continue;
      const x = MOON_X + dx, y = MOON_Y + dy;
      if (x < 0 || x >= W || y < 0 || y >= WATER_Y) continue;
      const corona = Math.max(0, 1 - (d - MOON_R) / 11);
      let prob = corona * corona * 0.28;
      if (theme === 'xmas' && Math.abs(d - 16.5) < 0.65) prob = Math.max(prob, 0.18);
      if (prob > 0.03 && bayerAt(x, y) < prob) px(bg, x, y, P.halo);
    }
  }
  const pxCircle = (g, cx, cy, r, col) => {
    const r2 = r * r;
    g.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r2) g.fillRect((cx + dx) | 0, (cy + dy) | 0, 1, 1);
      }
    }
  };
  pxCircle(bg, MOON_X, MOON_Y, MOON_R, P.moonShade);
  pxCircle(bg, MOON_X - 1, MOON_Y - 1, MOON_R - 1, P.moonMid);
  pxCircle(bg, MOON_X - 2, MOON_Y - 2, MOON_R - 3, P.moon);
  pxCircle(bg, MOON_X + 2, MOON_Y + 2, 1.4, P.moonShade);
  px(bg, MOON_X - 2, MOON_Y + 3, P.moonShade);
  px(bg, MOON_X + 1, MOON_Y - 3, P.moonShade);

  // 4. Far pond bank silhouette (pines/reeds framing the open night pond)
  for (let x = 0; x < W; x++) {
    const edgeL = Math.max(0, 1 - x / 56);
    const edgeR = Math.max(0, 1 - (W - 1 - x) / 48);
    const mound = Math.round(edgeL * edgeL * 7 + edgeR * edgeR * 6 + Math.sin(x * 0.08) * 1.1);
    bankTop[x] = WATER_Y - 2 - mound;
    for (let y = bankTop[x]; y < WATER_Y; y++) {
      px(bg, x, y, y === bankTop[x] ? P.bankHi : P.bank);
    }
  }

  // Tiny pixel pines along left & right edges of the far bank
  const drawPine = (tx, baseY, h) => {
    for (let dy = 0; dy < h; dy++) {
      const y = baseY - h + dy;
      const half = Math.floor((dy / h) * (h * 0.44)) + (dy % 3 === 2 ? 1 : 0);
      for (let dx = -half; dx <= half; dx++) {
        const x = tx + dx;
        if (x < 0 || x >= W || y < 0 || y >= WATER_Y) continue;
        let col = P.bank;
        if (dx === half && dy > 0) col = P.bankHi;
        if (theme === 'xmas' && dy < h - 1 && (dy % 3 === 0) && dx >= 0) col = dx === half ? P.snow : P.snowMid;
        px(bg, x, y, col);
      }
    }
  };
  [8, 17, 27, 38, 166, 176, 185].forEach((tx, idx) => {
    drawPine(tx, bankTop[tx] + 2, 7 + (idx % 3) * 3);
  });

  // Pixel cattail reeds near the left shoreline
  const drawReed = (rx, baseY, h, tip) => {
    for (let dy = 0; dy < h; dy++) px(bg, rx, baseY - dy, P.bank);
    if (tip) px(bg, rx, baseY - h + 1, P.bankHi, 1, 3);
  };
  drawReed(45, WATER_Y, 7, true);
  drawReed(48, WATER_Y, 5, false);
  drawReed(51, WATER_Y, 8, true);
  drawReed(142, WATER_Y, 6, true);
  drawReed(145, WATER_Y, 4, false);

  // Miniature distant pixel torii silhouette on the left spit in torii mode
  if (theme === 'torii') {
    const tx = 28, ty = bankTop[tx] + 1;
    px(bg, tx - 5, ty - 9, P.toriiDark, 11, 1);
    px(bg, tx - 6, ty - 10, P.toriiHi, 13, 1);
    px(bg, tx - 4, ty - 7, P.torii, 9, 1);
    px(bg, tx - 3, ty - 9, P.torii, 1, 9);
    px(bg, tx + 3, ty - 9, P.torii, 1, 9);
    px(bg, tx, ty - 9, P.toriiDark, 1, 2);
  }

  // 5. Base Bayer-dithered dark pond water gradient
  for (let y = WATER_Y; y < H; y++) {
    const t = (y - WATER_Y) / Math.max(1, H - 1 - WATER_Y);
    const f = t * (P.water.length - 1);
    const i = Math.min(P.water.length - 2, Math.floor(f));
    const frac = f - i;
    for (let x = 0; x < W; x++) {
      // Subtle reflection of the dark bank silhouette right beneath the shoreline
      const dy = y - WATER_Y;
      if (dy < 9 && bankTop[x] < WATER_Y - dy * 1.15 && bayerAt(x, y) < (1 - dy / 9) * 0.55) {
        px(bg, x, y, P.bank);
      } else {
        px(bg, x, y, bayerAt(x, y) < frac ? P.water[i + 1] : P.water[i]);
      }
    }
  }
  // Crisp 1px moonlit shoreline edge
  for (let x = 0; x < W; x++) {
    if (bayerAt(x, WATER_Y) < 0.45) px(bg, x, WATER_Y, P.bankHi);
  }

  // 6. Twinkling pixel stars
  const stars = [];
  for (let i = 0; i < 28; i++) {
    const x = 3 + Math.floor(rnd() * (W - 6));
    const y = 2 + Math.floor(rnd() * (WATER_Y - 10));
    if (y >= bankTop[x] - 2) continue;
    if (Math.hypot(x - MOON_X, y - MOON_Y) < MOON_R + 7) continue;
    stars.push({
      x, y,
      big: rnd() < 0.22,
      phase: rnd() * 6.28,
      speed: 1.1 + rnd() * 1.8,
    });
  }

  // 7. Ambient particles (snow in xmas, plum petals/fireflies in torii, starlight motes in deep)
  const motes = [];
  const moteCount = theme === 'xmas' ? 18 : 11;
  for (let i = 0; i < moteCount; i++) {
    motes.push({
      x: rnd() * W,
      y: rnd() * H,
      vx: theme === 'xmas' ? -0.12 - rnd() * 0.14 : (rnd() - 0.5) * 0.22,
      vy: theme === 'xmas' ? 0.18 + rnd() * 0.22 : (theme === 'torii' ? 0.08 + rnd() * 0.12 : -0.04 - rnd() * 0.08),
      phase: rnd() * 6.28,
      kind: i % 3,
    });
  }

  // 8. Precompute exact 2x silhouette + clockwise perimeter of the plum-blossom hat frog (assets/frog.svg)
  const FROG_ROWS = [
    '....XXXXXXXX....', // y=0  hat top
    '...XXXXXXXXXX...', // y=1  hat crown
    '...XXXXXXXXXX...', // y=2  hat crown
    '...XXXXXXXXXX...', // y=3  hat band
    '.XXXXXXXXXXXXXX.', // y=4  wide hat brim
    '.XXXXXXXXXXXXXX.', // y=5  gold brim edge
    '..XXXXXXXXXXXX..', // y=6  brow under brim
    '.XXXXXXXXXXXXXX.', // y=7  eyes
    '.XXXXXXXXXXXXXX.', // y=8  eyes
    '.XXXXXXXXXXXXXX.', // y=9  cheeks
    '.XXXXXXXXXXXXXX.', // y=10 cheeks
    '.XXXXXXXXXXXXXX.', // y=11 mouth
    '.XXXXXXXXXXXXXX.', // y=12 chin
    '..XXXXXXXXXXXX..', // y=13 lower body
    '...XXXXXXXXXX...', // y=14 base
  ];
  const GW = 32, GH = 30;
  const frogMask = Array.from({ length: GH }, (_, y) =>
    Array.from({ length: GW }, (_, x) => FROG_ROWS[y >> 1][x >> 1] === 'X')
  );
  const inFrog = (x, y) => x >= 0 && y >= 0 && x < GW && y < GH && frogMask[y][x];
  const frogInside = [];
  let startX = -1, startY = -1;
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      if (!frogMask[y][x]) continue;
      const edge = !inFrog(x - 1, y) || !inFrog(x + 1, y) || !inFrog(x, y - 1) || !inFrog(x, y + 1);
      if (edge) {
        if (startX === -1) { startX = x; startY = y; }
      } else {
        frogInside.push({ x, y });
      }
    }
  }
  // Moore-neighbor clockwise contour trace so marching-ants dashes flow smoothly around the frog.
  const orderedBorder = [];
  if (startX !== -1) {
    const DIRS = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];
    let cx = startX, cy = startY, dir = 0;
    const maxSteps = GW * GH * 2;
    for (let step = 0; step < maxSteps; step++) {
      orderedBorder.push({ x: cx, y: cy });
      let found = false;
      for (let k = 0; k < 8; k++) {
        const nd = (dir + k) & 7;
        const nx = cx + DIRS[nd][0], ny = cy + DIRS[nd][1];
        if (inFrog(nx, ny)) {
          cx = nx; cy = ny;
          dir = (nd + 5) & 7;
          found = true;
          break;
        }
      }
      if (!found || (cx === startX && cy === startY)) break;
    }
  }

  // Subtle internal detail markers inside the ghost frog (hat brim line & faint eyes)
  const FROG_EYES = [
    [6, 15], [7, 15], [8, 15], [9, 15],
    [22, 15], [23, 15], [24, 15], [25, 15],
  ];

  // 9. Crisp pixel-art "?" sprite (11x15 with 1px outline, fill, top-left highlight, bottom-right shade)
  const Q_SPRITE = [
    '..ooooooo..',
    '.oHHHHHHHo.',
    'oHHFFFFFSSo',
    'oHFFoooFFSo',
    'oFFo...oFSo',
    '.oo....oFSo',
    '......oFFSo',
    '.....oFFSo.',
    '....oFFSo..',
    '....oFSo...',
    '....oooo...',
    '...........',
    '....oooo...',
    '....oHFo...',
    '....oFSo...',
    '....oooo...',
  ];

  // 10. Pre-bake the shaded pixel-art lilypad sprite onto a small offscreen canvas for fast integer blits.
  const PAD_W = 68, PAD_H = 30;
  const padCanvas = document.createElement('canvas');
  padCanvas.width = PAD_W;
  padCanvas.height = PAD_H;
  const pg = padCanvas.getContext('2d');
  pg.imageSmoothingEnabled = false;
  const pcx = 34, pcy = 14;

  const inPad = (dx, dy) => {
    const ang = Math.atan2(dy / PAD_RY, dx / PAD_RX);
    // Classic V-notch opening on the right-front edge
    if (ang > -0.22 && ang < 0.28 && dx > -1) return false;
    // Slight organic edge wave
    const wobble = 1 + 0.03 * Math.sin(ang * 5 + 0.6) + 0.02 * Math.cos(ang * 3);
    const nx = dx / (PAD_RX * wobble);
    const ny = dy / (PAD_RY * wobble);
    return nx * nx + ny * ny <= 1;
  };

  // Paint lilypad underwater shadow & bevel first
  for (let y = 0; y < PAD_H; y++) {
    for (let x = 0; x < PAD_W; x++) {
      const dx = x - pcx, dy = y - pcy;
      if (inPad(dx, dy - 2) && !inPad(dx, dy)) {
        px(pg, x, y, P.padRim);
      }
    }
  }
  // Paint lilypad body with moonlight shading (light from upper-right), Bayer dithering, veins & outline
  for (let y = 0; y < PAD_H; y++) {
    for (let x = 0; x < PAD_W; x++) {
      const dx = x - pcx, dy = y - pcy;
      if (!inPad(dx, dy)) continue;
      const border = !inPad(dx - 1, dy) || !inPad(dx + 1, dy) || !inPad(dx, dy - 1) || !inPad(dx, dy + 1);
      if (border) {
        px(pg, x, y, P.pad[0]);
        continue;
      }
      // Directional moonlight from top-right (+x, -y) + gentle dome curvature
      const nx = dx / PAD_RX, ny = dy / PAD_RY;
      const dist = Math.hypot(nx, ny);
      let lit = 0.52 + nx * 0.24 - ny * 0.34 - dist * 0.16;
      // Radiating leaf veins from center
      const ang = Math.atan2(ny, nx);
      const veinWave = Math.abs(Math.sin(ang * 4.5 + 0.2));
      if (dist > 0.16 && dist < 0.88 && veinWave < 0.09) lit -= 0.22;
      // Center stem dimple
      if (dist < 0.14) lit -= 0.18;

      const scaled = Math.max(0, Math.min(2.999, (lit - 0.12) * 3.6));
      const idx = 1 + Math.floor(scaled);
      const frac = scaled - Math.floor(scaled);
      const col = bayerAt(x, y) < frac ? P.pad[Math.min(4, idx + 1)] : P.pad[idx];
      px(pg, x, y, col);
    }
  }
  // Tiny glistening pixel dewdrop on the front-left of the lilypad
  px(pg, pcx - 16, pcy + 3, P.pad[0], 3, 2);
  px(pg, pcx - 16, pcy + 3, P.pad[4], 2, 1);
  px(pg, pcx - 15, pcy + 2, P.dew, 1, 1);

  // Interactive click ripples
  const clickRipples = [];
  const spawnClickRipple = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = Math.round(((clientX - r.left) / r.width) * W);
    const y = Math.round(((clientY - r.top) / r.height) * H);
    if (y <= WATER_Y + 1) return;
    clickRipples.push({ x, y, age: 0 });
    if (clickRipples.length > 6) clickRipples.shift();
  };
  canvas.addEventListener('pointerdown', e => spawnClickRipple(e.clientX, e.clientY));

  // Plot crisp 1px pixel-art ellipse ripple with Bayer fade & broken wave gaps
  const drawPixelRipple = (cx, cy, rx, ry, alpha, seed) => {
    if (alpha <= 0.04) return;
    const steps = Math.max(36, Math.round(rx * 5.2));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(a) * rx);
      const y = Math.round(cy + Math.sin(a) * ry);
      if (x < 0 || x >= W || y <= WATER_Y || y >= H) continue;
      // Subtle organic gaps along the ripple ring
      const gap = Math.sin(a * 4 + seed) * 0.28 + Math.cos(a * 7 - seed) * 0.16;
      const p = alpha + gap * 0.25;
      if (bayerAt(x, y) < p) {
        const bright = Math.sin(a) > 0.1 && p > 0.36;
        px(ctx, x, y, bright ? P.ripple : P.rippleDim);
      }
    }
  };

  // Draw the animated pixel-art frame at time t (seconds)
  const render = t => {
    // Blit static sky, moon, far bank, and base pond water
    ctx.drawImage(bgCanvas, 0, 0);

    // Twinkling stars
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
      if (tw < 0.22) continue;
      px(ctx, s.x, s.y, tw > 0.72 ? P.moon : P.halo);
      if (s.big && tw > 0.84) {
        px(ctx, s.x - 1, s.y, P.halo);
        px(ctx, s.x + 1, s.y, P.halo);
        px(ctx, s.x, s.y - 1, P.halo);
        px(ctx, s.x, s.y + 1, P.halo);
      }
    }

    // Torii water reflection in torii mode
    if (theme === 'torii') {
      const tx = 28;
      for (let dy = 2; dy < 14; dy += 2) {
        const shift = Math.round(Math.sin(t * 2.2 + dy * 0.7));
        const y = WATER_Y + dy;
        if (dy < 6) {
          px(ctx, tx - 3 + shift, y, P.toriiDark, 1, 1);
          px(ctx, tx + 3 + shift, y, P.toriiDark, 1, 1);
        } else {
          px(ctx, tx - 4 + shift, y, dy < 10 ? P.toriiDark : P.bankHi, 9, 1);
        }
      }
    }

    // Shimmering pixel moonbeam reflection on the pond water
    for (let dy = 2; dy < H - WATER_Y - 3; dy += 2) {
      const y = WATER_Y + dy;
      const spread = 1 + dy * 0.11;
      const wave = Math.sin(t * 2.4 + dy * 0.55) * 2.1;
      const w = Math.max(2, Math.round(6 + Math.sin(t * 1.7 + dy * 0.9) * 3 - dy * 0.05));
      const x = Math.round(MOON_X + wave - w * 0.5);
      const fade = Math.max(0.14, 1 - dy / (H - WATER_Y));
      for (let k = 0; k < w; k++) {
        const pxX = x + k;
        if (pxX < 0 || pxX >= W) continue;
        if (bayerAt(pxX, y) < fade * 0.78) {
          px(ctx, pxX, y, k > 0 && k < w - 1 && fade > 0.45 ? P.glint : P.halo);
        }
      }
      // Occasional subtle side water glint
      if ((dy % 6 === 0) && Math.sin(t * 1.9 + dy) > 0.35) {
        const gx = Math.round(MOON_X + Math.sin(dy * 1.7) * spread * 1.8);
        if (gx >= 0 && gx < W - 2) px(ctx, gx, y, P.halo, 2, 1);
      }
    }

    // Expanding pixel-art pond ripples around the lilypad
    const bob = Math.round(Math.sin(t * 1.65));
    const padY = PAD_CY + bob;
    for (let k = 0; k < 3; k++) {
      const phase = ((t * 0.28) + k / 3) % 1;
      const rx = PAD_RX + 2 + phase * 30;
      const ry = PAD_RY + 1.5 + phase * 12;
      const alpha = (1 - phase) * (phase < 0.12 ? phase / 0.12 : 1) * 0.72;
      drawPixelRipple(PAD_CX, PAD_CY + 2, rx, ry, alpha, k * 2.1);
    }

    // Interactive click ripples
    for (let i = clickRipples.length - 1; i >= 0; i--) {
      const cr = clickRipples[i];
      const p = cr.age / 1.4;
      if (p >= 1) { clickRipples.splice(i, 1); continue; }
      drawPixelRipple(cr.x, cr.y, 2 + p * 22, 1 + p * 9, (1 - p) * 0.85, i);
    }

    // Soft pixel underwater shadow & faint reflection under the bobbing lilypad
    for (let dx = -24; dx <= 24; dx++) {
      const rx = dx / 25;
      const h = Math.round(Math.sqrt(Math.max(0, 1 - rx * rx)) * 4);
      const y = padY + 12 + Math.floor(h * 0.5);
      if (y < H && bayerAt(PAD_CX + dx, y) < 0.45) {
        px(ctx, PAD_CX + dx, y, P.pad[0]);
      }
    }

    // Blit shaded pixel-art lilypad
    ctx.drawImage(padCanvas, PAD_CX - pcx, padY - pcy);

    // Ghostly missing frog silhouette (exact plum-blossom hat frog) with marching-ants pixel dashes
    const gx = PAD_CX - 17;
    const gy = padY - 25;
    // Subtle Bayer-dithered translucent interior shimmer
    for (let i = 0; i < frogInside.length; i++) {
      const pt = frogInside[i];
      const x = gx + pt.x, y = gy + pt.y;
      if (bayerAt(x, y) < 0.14) px(ctx, x, y, P.ghostTint);
    }
    // Faint dotted eyes inside the silhouette so the frog reads immediately
    if (Math.sin(t * 2.1) > -0.6) {
      for (let i = 0; i < FROG_EYES.length; i++) {
        const [ex, ey] = FROG_EYES[i];
        if ((i & 1) === 0) px(ctx, gx + ex, gy + ey, P.ghostTint);
      }
    }
    // Crisp 1px marching-ants pixel border
    const dashShift = Math.floor(t * 9);
    for (let i = 0; i < orderedBorder.length; i++) {
      const on = ((i + dashShift) % 5) < 3;
      if (!on) continue;
      const pt = orderedBorder[i];
      px(ctx, gx + pt.x, gy + pt.y, P.ghost);
    }

    // Floating pixel-art "?" beside the missing frog
    const qx = gx + GW + 5;
    const qy = gy - 4 + Math.round(Math.sin(t * 2.4 + 0.8) * 1.4);
    for (let r = 0; r < Q_SPRITE.length; r++) {
      const row = Q_SPRITE[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '.') continue;
        const col = ch === 'o' ? P.qOut : ch === 'H' ? P.qHi : ch === 'S' ? P.qShade : P.qFill;
        px(ctx, qx + c, qy + r, col);
      }
    }
    // Tiny pixel sparkle next to the "?"
    const sp = Math.sin(t * 3.4);
    if (sp > 0.25) {
      const sx = qx + 12, sy = qy + 2;
      px(ctx, sx, sy, P.qHi);
      if (sp > 0.7) {
        px(ctx, sx - 1, sy, P.qFill);
        px(ctx, sx + 1, sy, P.qFill);
        px(ctx, sx, sy - 1, P.qFill);
        px(ctx, sx, sy + 1, P.qFill);
      }
    }

    // Ambient pixel snow / drifting plum petals / starlight motes
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const mx = Math.round(m.x), my = Math.round(m.y);
      if (mx < 0 || mx >= W || my < 0 || my >= H) continue;
      if (theme === 'xmas') {
        px(ctx, mx, my, m.kind === 0 ? P.mote : P.snowMid);
      } else if (theme === 'torii') {
        if (m.kind === 2) {
          // Warm firefly mote pulsing softly
          if (Math.sin(t * 2.8 + m.phase) > 0.1) px(ctx, mx, my, P.mote);
        } else {
          px(ctx, mx, my, P.petal[m.kind]);
        }
      } else {
        if (Math.sin(t * 2.2 + m.phase) > 0.0) px(ctx, mx, my, P.mote);
      }
    }
  };

  // Hide the static SVG fallback and CSS ripples now that the pixel-art canvas is live
  const water = canvas.parentElement;
  if (water) {
    water.classList.add('px-ready');
    const fallback = water.querySelector('svg.pad');
    if (fallback) fallback.style.display = 'none';
    water.querySelectorAll('.ripple').forEach(r => { r.style.display = 'none'; });
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  render(0);
  if (reduce) return;

  let t = 0, lastMs = 0, lastDraw = 0;
  const FRAME_MS = 50; // ~20 fps authentic pixel-art cadence
  const step = now => {
    if (!canvas.isConnected) return;
    requestAnimationFrame(step);
    if (document.hidden) { lastMs = now; return; }
    if (!lastMs) lastMs = now;
    const dt = Math.min(0.1, (now - lastMs) / 1000);
    lastMs = now;
    if (now - lastDraw < FRAME_MS) return;
    const stepDt = lastDraw ? Math.min(0.12, (now - lastDraw) / 1000) : dt;
    lastDraw = now;
    t += stepDt;

    for (let i = 0; i < clickRipples.length; i++) clickRipples[i].age += stepDt;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.x += m.vx + Math.sin(t * 1.4 + m.phase) * 0.06;
      m.y += m.vy;
      if (m.x < 0) m.x += W;
      if (m.x >= W) m.x -= W;
      if (m.y < 0) m.y += H;
      if (m.y >= H) m.y -= H;
    }
    render(t);
  };
  requestAnimationFrame(step);
})();
