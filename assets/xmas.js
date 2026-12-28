// frogscooper.dev, winter theme v2 (always on by default). Adds class "xmas" to <html> unless
// ?xmas=0 forces it off. The styles are in xmas.css, all keyed off that class. Loaded in <head>
// without defer so the class is set before the first paint.
(() => {
  const root = document.documentElement;
  const force = new URLSearchParams(location.search).get('xmas');
  if (force === '0') return;
  root.classList.add('xmas');

  // Pixel-art winter backdrop v2: 7-band cobalt-indigo Bayer-dithered sky, 4-band aurora curtains,
  // Star of Bethlehem, cratered full moon with 22-degree ice halo and moon dogs, snowy mountain
  // ridges with distant hillside cottage lights, a Gothic castle on its crag with flapping red
  // pennants and pine grove, a snowy European old town with church spire, Gothic window mullions,
  // stepped gables, arched doorways, smoking chimneys, warm hearthlight spilling onto the snow,
  // wrought-iron street lanterns with garlands, drifting village mist, twinkling stars, shooting
  // star, and 3-depth falling pixel snow with gentle wind gusts.
  const BAYER = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5,
  ];
  const bayerAt = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

  const PAL = {
    sky: ['#030612', '#070f26', '#0e1c42', '#172e62', '#23447d', '#345a93', '#496da2'],
    aurora: ['#1e5e7a', '#308a9e', '#58cbbd', '#6e64b8'],
    far: '#142240', farSnow: '#8da9d1', farMid: '#49648f',
    near: '#0e172e', nearSnow: '#6f8cb5',
    castle: '#0a1224', castleLit: '#1c2b4f', castleEdge: '#4a689c',
    back: '#0f1830', backEdge: '#304775',
    front: '#070c18', frontEdge: '#243a63',
    snow: '#f0f6ff', snowMid: '#b9cde8', snowShade: '#6b86b0', snowDeep: '#364d75',
    lit: ['#fff7d4', '#ffd16c', '#e68c32'], dark: '#14203b',
    flag: '#b0283d', flagHi: '#e0485e',
    gold: '#f0c869', goldHi: '#fff6cf',
    moon: '#f8fbff', moonMid: '#dce8f9', moonShade: '#a2b8d8', halo: '#a9c7f0',
    smoke: '#a8bce0',
    lamp: '#19233c',
    pine: '#0a1b2b',
    mist: '#5f7eb0',
    garland: '#265c42',
  };

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let canvas = null, ctx = null, bgCanvas = null, bgCtx = null;
  let VW = 0, VH = 0, PX = 3, raf = 0, timer = 0, lastT = 0, clock = 0;
  let backY = 0, groundY = 0;
  let stars = [], flakes = [], chimneys = [], flickWins = [], flags = [], lanterns = [];
  let aurEnv = null;
  let moonPos = { x: 0, y: 0, r: 12 }, bethPos = { x: 0, y: 0 }, shoot = { active: false, t: 8, x: 0, y: 0, life: 0 };
  const FRAME_MS = 50;   // ~20 fps: authentic pixel-art cadence, low CPU/GPU usage

  // Parse #rrggbb to packed little-endian 0xAABBGGRR for fast ImageData writes
  const packHex = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | ((n >> 16) & 0xff)) >>> 0;
  };
  const SKY_U32 = PAL.sky.map(packHex);
  const HALO_U32 = packHex(PAL.snowMid);
  const CORONA_U32 = packHex('#7898c8');
  const GOLD_U32 = packHex(PAL.gold);
  const BETH_DIM_U32 = packHex('#5f5b62');

  const makeRng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pxRect = (g, x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(x | 0, y | 0, Math.max(1, w | 0), Math.max(1, h | 0));
  };
  const pxLine = (g, x0, y0, x1, y1, col, w = 1) => {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    g.fillStyle = col;
    for (;;) {
      g.fillRect(x0, y0, w, w);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };
  const pxTri = (g, x0, y0, x1, y1, x2, y2, col) => {
    const pts = [[x0, y0], [x1, y1], [x2, y2]].sort((a, b) => a[1] - b[1]);
    const [ax, ay] = pts[0], [bx, by] = pts[1], [cx, cy] = pts[2];
    const minY = Math.floor(ay), maxY = Math.ceil(cy);
    g.fillStyle = col;
    for (let y = minY; y <= maxY; y++) {
      const tAC = cy === ay ? 0 : (y - ay) / (cy - ay);
      const xAC = ax + (cx - ax) * tAC;
      let xOther;
      if (y < by) {
        const tAB = by === ay ? 0 : (y - ay) / (by - ay);
        xOther = ax + (bx - ax) * tAB;
      } else {
        const tBC = cy === by ? 0 : (y - by) / (cy - by);
        xOther = bx + (cx - bx) * tBC;
      }
      const lx = Math.round(Math.min(xAC, xOther));
      const rx = Math.round(Math.max(xAC, xOther));
      if (rx >= lx) g.fillRect(lx, y, rx - lx + 1, 1);
    }
  };
  const pxCircle = (g, cx, cy, r, col, dither = 1) => {
    const r2 = r * r;
    g.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r2) {
          const x = (cx + dx) | 0, y = (cy + dy) | 0;
          if (dither >= 1 || bayerAt(x, y) < dither) g.fillRect(x, y, 1, 1);
        }
      }
    }
  };

  // Paint the static pixel scene once per resize onto bgCanvas
  const buildScene = () => {
    const box = canvas.getBoundingClientRect();
    const w = Math.max(1, box.width || innerWidth);
    const h = Math.max(1, box.height || innerHeight);
    const newPX = w <= 760 ? 2 : 3;
    const newVW = Math.max(180, Math.round(w / newPX));
    const newVH = Math.max(120, Math.round(h / newPX));
    if (bgCanvas && newVW === VW && newVH === VH && newPX === PX) return;
    PX = newPX;
    VW = newVW;
    VH = newVH;

    canvas.width = VW;
    canvas.height = VH;
    if (!bgCanvas) { bgCanvas = document.createElement('canvas'); bgCtx = bgCanvas.getContext('2d'); }
    bgCanvas.width = VW;
    bgCanvas.height = VH;
    const g = bgCtx;
    g.imageSmoothingEnabled = false;

    const rnd = makeRng(11);
    const R = (a, b) => a + (b - a) * rnd();
    const RI = (a, b) => Math.floor(R(a, b + 1));

    chimneys = [];
    flickWins = [];
    flags = [];
    lanterns = [];
    stars = [];

    const compact = w <= 760;
    groundY = VH - (compact ? 12 : 11);
    backY = groundY - 10;

    // 1. Bayer-dithered winter sky gradient
    const imgData = g.createImageData ? g.createImageData(VW, VH) : null;
    const buf = imgData ? new Uint32Array(imgData.data.buffer) : null;
    const setPx = (x, y, col32, hex) => {
      if (x < 0 || x >= VW || y < 0 || y >= VH) return;
      if (buf) buf[y * VW + x] = col32;
      else { g.fillStyle = hex; g.fillRect(x, y, 1, 1); }
    };
    const bands = PAL.sky;
    for (let y = 0; y < VH; y++) {
      const f = (y / VH) * (bands.length - 1);
      const i = Math.min(bands.length - 2, Math.floor(f));
      const frac = f - i;
      for (let x = 0; x < VW; x++) {
        const hi = bayerAt(x, y) < frac;
        setPx(x, y, hi ? SKY_U32[i + 1] : SKY_U32[i], hi ? bands[i + 1] : bands[i]);
      }
    }

    aurEnv = new Float32Array(VW);
    for (let x = 0; x < VW; x++) aurEnv[x] = Math.pow(Math.sin((x / VW) * Math.PI), 1.15);

    // 2. Moon + 22-degree ice halo + moon dogs
    const mr = compact ? 10 : 12;
    const mx = Math.round(VW * (compact ? 0.8 : 0.87));
    const my = Math.round(VH * (compact ? 0.12 : 0.14));
    moonPos = { x: mx, y: my, r: mr };

    const ringR = mr * 2.85;
    for (let dy = -Math.ceil(ringR + 7); dy <= Math.ceil(ringR + 7); dy++) {
      for (let dx = -Math.ceil(ringR + 7); dx <= Math.ceil(ringR + 7); dx++) {
        const d = Math.hypot(dx, dy);
        if (d <= mr + 1) continue;
        const x = mx + dx, y = my + dy;
        if (x < 0 || x >= VW || y < 0 || y >= VH) continue;
        const corona = Math.max(0, 1 - (d - mr) / (mr * 1.6));
        const glow = corona * corona * 0.3;
        const rd = Math.abs(d - ringR);
        const ring = rd < 0.9 ? 0.22 : 0;
        const dogL = Math.max(0, 1 - Math.hypot((dx + ringR) / 2.0, dy / 4.2)) * 0.28;
        const dogR = Math.max(0, 1 - Math.hypot((dx - ringR) / 2.0, dy / 4.2)) * 0.28;
        const p = Math.max(glow, ring + dogL + dogR);
        if (p > 0.03 && bayerAt(x, y) < p) {
          const isRing = ring > 0.1 || dogL > 0.1 || dogR > 0.1;
          setPx(x, y, isRing ? HALO_U32 : CORONA_U32, isRing ? PAL.snowMid : '#7898c8');
        }
      }
    }

    // 3. Star of Bethlehem glow
    bethPos = {
      x: Math.round(VW * (compact ? 0.2 : 0.19)),
      y: Math.round(VH * (compact ? 0.12 : 0.14)),
    };
    const br = compact ? 18 : 26;
    for (let dy = -br; dy <= br; dy++) {
      for (let dx = -br; dx <= br; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > br) continue;
        const x = bethPos.x + dx, y = bethPos.y + dy;
        if (x < 0 || x >= VW || y < 0 || y >= VH) continue;
        const p = Math.pow(1 - d / br, 2.1) * 0.38;
        if (bayerAt(x, y) < p) {
          const inner = d < br * 0.42;
          setPx(x, y, inner ? GOLD_U32 : BETH_DIM_U32, inner ? PAL.gold : '#5f5b62');
        }
      }
    }
    if (imgData) g.putImageData(imgData, 0, 0);

    // Cratered moon disc
    pxCircle(g, mx, my, mr, PAL.moonShade);
    pxCircle(g, mx - 1, my - 1, mr - 1, PAL.moonMid);
    pxCircle(g, mx - 2, my - 2, Math.max(3, mr - 4), PAL.moon);
    pxCircle(g, mx + 3, my + 2, 2, PAL.moonShade);
    pxCircle(g, mx - 3, my + 4, 1, PAL.moonShade);
    pxCircle(g, mx + 1, my - 4, 1, PAL.moonShade);
    pxRect(g, mx + 4, my + 1, 1, 1, PAL.moonMid);
    pxCircle(g, mx - 4, my - 1, 2, PAL.moonMid);
    pxRect(g, mx - 1, my + 5, 2, 1, PAL.moonShade);
    pxRect(g, mx - 3, my - 4, 2, 2, '#ffffff');

    // 4. Twinkling pixel stars
    const starCount = compact ? 46 : 96;
    for (let i = 0; i < starCount; i++) {
      const x = RI(4, VW - 5);
      const y = Math.floor(Math.pow(rnd(), 1.35) * (VH * 0.6)) + 3;
      if (Math.hypot(x - mx, y - my) < mr * 1.9) continue;
      if (Math.hypot(x - bethPos.x, y - bethPos.y) < 12) continue;
      stars.push({
        x, y,
        big: rnd() < 0.24,
        warm: rnd() < 0.34,
        phase: R(0, 6.28),
        speed: R(0.8, 2.2),
      });
    }

    // Helper: crisp faceted mountain ridge with moonlit slopes and distant cottage lights
    const ridge = (baseY, amp, step, shadowCol, litCol, snowCol, drawSnow, villageDots) => {
      const pts = [];
      let xCur = -step;
      while (xCur <= VW + step) {
        pts.push([xCur, Math.round(baseY - amp * (0.28 + 0.72 * rnd()))]);
        xCur += Math.round(step * R(0.65, 1.25));
      }
      const litPath = [], snowPath = [];
      g.fillStyle = shadowCol;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        const dxSpan = Math.max(1, x1 - x0);
        const goingDown = y1 > y0;
        for (let x = Math.max(0, x0); x <= Math.min(VW - 1, x1); x++) {
          const t = (x - x0) / dxSpan;
          const top = Math.round(y0 + (y1 - y0) * t);
          g.fillRect(x, top, 1, VH - top);
          if (goingDown) {
            const maxD = Math.min(VH - top, Math.max(4, Math.ceil((1 - t) * 22)));
            for (let d = 0; d < maxD; d++) {
              const y = top + d;
              if (drawSnow && d < 3 && y < baseY - amp * 0.32) {
                (d === 0 ? snowPath : litPath).push(x, y);
              } else if (drawSnow && y < baseY - amp * 0.38 && d < Math.max(2, (1 - t) * 16) && bayerAt(x, y) < 0.85) {
                (d < 5 ? snowPath : litPath).push(x, y);
              } else if (bayerAt(x, y) < 0.32) {
                litPath.push(x, y);
              }
            }
          }
          if (villageDots && x % 7 === 0 && rnd() < 0.14) {
            const dy = RI(8, 22);
            if (top + dy < backY - 4) {
              pxRect(g, x, top + dy, 1, 1, PAL.lit[1]);
              if (rnd() < 0.4) pxRect(g, x + 2, top + dy + 1, 1, 1, PAL.lit[2]);
              g.fillStyle = shadowCol;
            }
          }
        }
      }
      if (litPath.length) {
        g.fillStyle = litCol;
        for (let i = 0; i < litPath.length; i += 2) g.fillRect(litPath[i], litPath[i + 1], 1, 1);
      }
      if (snowPath.length) {
        g.fillStyle = snowCol;
        for (let i = 0; i < snowPath.length; i += 2) g.fillRect(snowPath[i], snowPath[i + 1], 1, 1);
      }
    };

    const drawPine = (x, baseY, h, col) => {
      const tiers = Math.max(2, Math.round(h / 5));
      for (let t = 0; t < tiers; t++) {
        const ty = baseY - Math.round((t / tiers) * h * 0.78) - 2;
        const tw = Math.round((tiers - t) * 1.6 + 1);
        const th = Math.round(h / tiers) + 2;
        pxTri(g, x, ty - th, x - tw, ty, x + tw, ty, col);
        pxLine(g, x, ty - th, x + tw, ty, PAL.snowMid);
        if (t === tiers - 1) pxRect(g, x, ty - th, 1, 1, PAL.snow);
      }
    };

    const drawWin = (x, y, ww, hh, p, arch, allowFlick) => {
      x |= 0; y |= 0; ww = Math.max(1, ww | 0); hh = Math.max(1, hh | 0);
      if (rnd() >= p) {
        pxRect(g, x, y, ww, hh, PAL.dark);
        if (arch && ww >= 3) {
          g.fillStyle = PAL.castle;
          g.fillRect(x, y, 1, 1);
          g.fillRect(x + ww - 1, y, 1, 1);
        }
        return false;
      }
      const rad = Math.max(3, Math.round(hh * 1.45));
      const cx = x + ww / 2, cy = y + hh / 2;
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const d = Math.hypot(dx, dy);
          if (d > rad) continue;
          const px = (cx + dx) | 0, py = (cy + dy) | 0;
          if (bayerAt(px, py) < (1 - d / rad) * 0.42) {
            g.fillStyle = PAL.lit[2];
            g.fillRect(px, py, 1, 1);
          }
        }
      }
      pxRect(g, x, y, ww, hh, PAL.lit[1]);
      if (ww >= 3 && hh >= 4) pxRect(g, x + 1, y + 1, ww - 2, hh - 2, PAL.lit[0]);
      if (ww >= 3 && hh >= 6) {
        pxRect(g, x + Math.floor(ww / 2), y + 1, 1, hh - 1, PAL.back);
        pxRect(g, x, y + Math.floor(hh * 0.48), ww, 1, PAL.back);
      }
      if (arch && ww >= 3) {
        g.fillStyle = PAL.castle;
        g.fillRect(x, y, 1, 1);
        g.fillRect(x + ww - 1, y, 1, 1);
      }
      if (allowFlick && rnd() < 0.35) {
        flickWins.push({ x, y, w: ww, h: hh, arch, phase: R(0, 6.28), speed: R(1.8, 3.6) });
      }
      return true;
    };

    // 5. Mountain ridges
    ridge(VH * 0.64, VH * 0.2, 26, PAL.far, PAL.farMid, PAL.farSnow, true, false);
    ridge(VH * 0.72, VH * 0.14, 18, PAL.near, PAL.farMid, PAL.nearSnow, true, true);

    // 6. Gothic castle on crag + pine grove
    const castleX = Math.round(VW * (compact ? 0.74 : 0.72));
    const castleBase = Math.round(VH * 0.72);
    pxRect(g, castleX - 24, castleBase, 48, VH - castleBase, PAL.castle);
    pxRect(g, castleX - 18, castleBase - 14, 36, 16, PAL.castle);
    pxRect(g, castleX - 18, castleBase - 14, 1, 16, PAL.castleEdge);
    pxRect(g, castleX + 17, castleBase - 14, 1, 16, PAL.castleEdge);
    for (const [ox, tw, th] of [[-20, 8, 28], [-5, 11, 38], [12, 8, 26]]) {
      const tx = castleX + ox, ty = castleBase - th;
      pxRect(g, tx, ty, tw, th + 2, PAL.castle);
      pxRect(g, tx + tw - 1, ty, 1, th + 2, PAL.castleEdge);
      pxTri(g, tx + Math.floor(tw / 2), ty - 14, tx - 1, ty, tx + tw, ty, PAL.castle);
      pxLine(g, tx + Math.floor(tw / 2), ty - 14, tx + tw, ty, PAL.snowMid);
      drawWin(tx + Math.floor(tw / 2) - 1, ty + 6, 3, 5, 0.9, true, true);
      flags.push({ x: tx + Math.floor(tw / 2), y: ty - 18, phase: R(0, 6.28) });
      pxRect(g, tx + Math.floor(tw / 2), ty - 18, 1, 5, PAL.castleEdge);
    }
    for (let i = 0; i < 12; i++) {
      const px = castleX + RI(-42, 44);
      if (Math.abs(px - castleX) < 18) continue;
      drawPine(px, castleBase + RI(0, 5), RI(8, 16), PAL.pine);
    }

    // 7. Old town house drawer
    const drawHouses = (baseY, scale, bodyCol, edgeCol, snowMain, snowAlt, winP, skipRange) => {
      let x = -4;
      while (x < VW + 4) {
        const w = Math.round(R(14, 24) * scale);
        if (skipRange && x + w > skipRange[0] && x < skipRange[1]) {
          x = skipRange[1] + RI(1, 4);
          continue;
        }
        const h = Math.round(R(18, 34) * scale);
        const top = baseY - h;
        const kind = rnd();
        const roof = Math.round(R(7, 13) * scale);
        pxRect(g, x, top, w, h + 1, bodyCol);
        pxRect(g, x + w - 1, top, 1, h + 1, edgeCol);
        if (rnd() < 0.6) {
          const chx = x + RI(2, Math.max(3, w - 4));
          const chy = top - Math.round(roof * 0.72) - 4;
          pxRect(g, chx, chy, 2, 5, bodyCol);
          pxRect(g, chx, chy, 2, 1, snowMain);
          if (rnd() < 0.65) chimneys.push({ x: chx + 1, y: chy - 1, phase: R(0, 1) });
        }
        if (kind < 0.34) {
          const steps = 4;
          for (let s = 0; s < steps; s++) {
            const inset = Math.round((s / steps) * (w * 0.45));
            const sy = top - Math.round(((s + 1) / steps) * roof);
            pxRect(g, x + inset, sy, Math.max(2, w - inset * 2), Math.ceil(roof / steps) + 1, bodyCol);
            pxRect(g, x + inset, sy, Math.max(2, w - inset * 2), 1, snowMain);
          }
        } else {
          pxTri(g, x + Math.floor(w / 2), top - roof, x - 1, top, x + w, top, bodyCol);
          pxLine(g, x - 1, top, x + Math.floor(w / 2), top - roof, snowAlt);
          pxLine(g, x + Math.floor(w / 2), top - roof, x + w, top, snowMain);
        }
        const cols = Math.max(1, Math.floor((w - 4) / Math.max(5, Math.round(6 * scale))));
        const gap = Math.floor((w - 2) / cols);
        let anyGroundLit = false;
        for (let wy = top + Math.round(4 * scale); wy < baseY - Math.round(6 * scale); wy += Math.max(6, Math.round(8 * scale))) {
          for (let c = 0; c < cols; c++) {
            const wx = x + 2 + c * gap + Math.floor((gap - 3) / 2);
            const lit = drawWin(wx, wy, Math.max(2, Math.round(2.5 * scale)), Math.max(3, Math.round(3.8 * scale)), winP, false, true);
            if (lit && wy > baseY - 16) anyGroundLit = true;
          }
        }
        if (scale >= 0.9 && rnd() < 0.45) {
          const dx = x + Math.floor(w / 2) - 2;
          pxRect(g, dx, baseY - 6, 4, 6, PAL.dark);
          pxRect(g, dx + 1, baseY - 5, 2, 2, PAL.lit[1]);
        }
        if (scale >= 0.95 && anyGroundLit) {
          const sx = x + Math.floor(w / 2);
          for (let dy = 0; dy <= 6; dy++) {
            for (let dx = -Math.floor(w * 0.6); dx <= Math.floor(w * 0.6); dx++) {
              const pr = (1 - Math.abs(dx) / (w * 0.6)) * (1 - dy / 7) * 0.46;
              if (bayerAt(sx + dx, baseY + dy) < pr) {
                g.fillStyle = dy < 2 ? PAL.lit[1] : PAL.lit[2];
                g.fillRect(sx + dx, baseY + dy, 1, 1);
              }
            }
          }
        }
        x += w + RI(-1, 2);
      }
    };

    // 8. Gothic church on left side with clock tower + gold cross
    const churchX = Math.round(VW * (compact ? 0.12 : 0.19));
    const naveW = compact ? 30 : 40;
    pxRect(g, churchX, backY - 26, naveW, 26, PAL.back);
    pxTri(g, churchX + Math.floor(naveW / 2), backY - 40, churchX - 2, backY - 26, churchX + naveW + 1, backY - 26, PAL.back);
    pxLine(g, churchX - 2, backY - 26, churchX + Math.floor(naveW / 2), backY - 40, PAL.snowMid);
    pxLine(g, churchX + Math.floor(naveW / 2), backY - 40, churchX + naveW + 1, backY - 26, PAL.snow);
    for (let i = 0; i < 4; i++) {
      drawWin(churchX + 4 + i * Math.floor((naveW - 6) / 4), backY - 22, 3, 10, 0.95, true, true);
    }
    const bx = churchX - 11, bw = 12;
    pxRect(g, bx, backY - 54, bw, 54, PAL.back);
    pxRect(g, bx + bw - 1, backY - 54, 1, 54, PAL.backEdge);
    pxTri(g, bx + 6, backY - 92, bx - 1, backY - 54, bx + bw, backY - 54, PAL.back);
    pxTri(g, bx + 6, backY - 92, bx + 7, backY - 54, bx + bw, backY - 54, PAL.snowShade);
    pxLine(g, bx + 6, backY - 92, bx + bw, backY - 54, PAL.snow);
    pxLine(g, bx + 6, backY - 98, bx + 6, backY - 93, PAL.gold);
    pxRect(g, bx + 4, backY - 96, 5, 1, PAL.goldHi);
    pxCircle(g, bx + 6, backY - 45, 3, PAL.lit[1]);
    pxRect(g, bx + 6, backY - 47, 1, 2, PAL.back);
    pxRect(g, bx + 6, backY - 45, 2, 1, PAL.back);
    drawWin(bx + 4, backY - 36, 3, 8, 0.95, true, true);
    drawWin(bx + 4, backY - 24, 3, 8, 0.95, true, true);

    // 9. Back row + mist veil
    drawHouses(backY, compact ? 0.72 : 0.78, PAL.back, PAL.backEdge, PAL.snowMid, PAL.snowShade, 0.38, [bx - 2, churchX + naveW + 2]);
    for (let y = backY - 12; y < groundY; y++) {
      const tn = (y - (backY - 12)) / Math.max(1, groundY - (backY - 12));
      const p = Math.pow(Math.sin(tn * Math.PI), 2) * 0.2;
      for (let x = 0; x < VW; x++) {
        if (bayerAt(x, y) < p) {
          g.fillStyle = PAL.mist;
          g.fillRect(x, y, 1, 1);
        }
      }
    }

    // 10. Foreground snowbank drift
    for (let x = 0; x < VW; x++) {
      const wave = Math.round(Math.sin(x * 0.055) * 1.6 + Math.cos(x * 0.13) * 0.9);
      const gy = groundY + wave;
      if (gy < VH) { g.fillStyle = PAL.snow; g.fillRect(x, gy, 1, 1); }
      if (gy + 1 < VH) { g.fillStyle = PAL.snowMid; g.fillRect(x, gy + 1, 1, Math.min(2, VH - gy - 1)); }
      for (let y = gy + 3; y < VH; y++) {
        const d = y - gy;
        if (d < 6) g.fillStyle = bayerAt(x, y) < 0.5 ? PAL.snowShade : PAL.snowMid;
        else g.fillStyle = bayerAt(x, y) < (d - 6) / 6 ? PAL.snowDeep : PAL.snowShade;
        g.fillRect(x, y, 1, 1);
      }
    }

    drawHouses(groundY, compact ? 0.92 : 1.0, PAL.front, PAL.frontEdge, PAL.snow, PAL.snowMid, 0.42, null);

    // Street lanterns + hanging evergreen garlands
    const lampCount = compact ? 3 : 6;
    const lampXs = [];
    for (let i = 0; i < lampCount; i++) {
      const lx = Math.round((VW / (lampCount + 0.5)) * (i + 0.65) + R(-6, 6));
      lampXs.push(lx);
      const ly = groundY + 1;
      for (let dy = -3; dy <= 6; dy++) {
        for (let dx = -11; dx <= 11; dx++) {
          const d = Math.hypot(dx / 1.5, dy);
          if (d > 7) continue;
          if (bayerAt(lx + dx, ly + dy) < (1 - d / 7) * 0.52) {
            g.fillStyle = d < 3 ? PAL.lit[0] : (d < 4.5 ? PAL.lit[1] : PAL.lit[2]);
            g.fillRect(lx + dx, ly + dy, 1, 1);
          }
        }
      }
      pxRect(g, lx, ly - 10, 1, 11, PAL.lamp);
      pxRect(g, lx - 1, ly - 11, 3, 1, PAL.lamp);
      pxRect(g, lx, ly - 10, 1, 2, PAL.lit[0]);
      lanterns.push({ x: lx, y: ly - 10, phase: R(0, 6.28) });
    }
    for (let i = 0; i < lampXs.length - 1; i++) {
      const x0 = lampXs[i], x1 = lampXs[i + 1];
      if (x1 - x0 > 60) continue;
      for (let x = x0 + 1; x < x1; x++) {
        const u = (x - x0) / (x1 - x0);
        const gy = groundY - 9 + Math.round(Math.sin(u * Math.PI) * 3.5);
        pxRect(g, x, gy, 1, 1, PAL.garland);
        if ((x - x0) % 5 === 2) pxRect(g, x, gy + 1, 1, 1, (x % 2 === 0) ? PAL.lit[1] : PAL.flagHi);
      }
    }

    // 3-depth pixel snow flakes
    const flakeCount = Math.min(165, Math.max(40, Math.round((VW * VH) / 850)));
    flakes = Array.from({ length: flakeCount }, () => {
      const r = rnd();
      const depth = r < 0.16 ? 2 : (r < 0.55 ? 1 : 0);
      return {
        x: R(0, VW),
        y: R(0, VH),
        vy: depth === 2 ? R(16, 24) : (depth === 1 ? R(9, 15) : R(4, 8)),
        sway: R(0, 6.28),
        amp: depth === 2 ? R(4, 6.5) : (depth === 1 ? R(2, 4) : R(1, 2.2)),
        sz: depth === 2 ? 2 : 1,
        col: depth === 0 ? PAL.snowMid : PAL.snow,
      };
    });
  };

  // Draw one frame
  const drawFrame = (dt, animate) => {
    const g = ctx;
    g.imageSmoothingEnabled = false;
    g.drawImage(bgCanvas, 0, 0);

    if (animate) clock += dt;
    const t = clock;
    const batch = (col, pts, sz = 1) => {
      if (!pts.length) return;
      g.fillStyle = col;
      if (g.beginPath) {
        g.beginPath();
        for (let i = 0; i < pts.length; i += 2) g.rect(pts[i], pts[i + 1], sz, sz);
        g.fill();
      } else {
        for (let i = 0; i < pts.length; i += 2) g.fillRect(pts[i], pts[i + 1], sz, sz);
      }
    };

    // 4-band silky aurora curtain
    const aurBase = Math.round(VH * 0.2);
    const buckets = PAL.aurora.map(() => []);
    for (let x = 0; x < VW; x++) {
      const env = aurEnv[x];
      if (env < 0.08) continue;
      const wave = Math.sin(x * 0.02 + t * 0.18) * 9 + Math.cos(x * 0.043 - t * 0.11) * 4;
      const h = Math.round((20 + Math.sin(x * 0.032 + t * 0.2) * 5) * (0.45 + 0.55 * env));
      const top = Math.round(aurBase + wave);
      const streak = 0.65 + 0.35 * Math.sin(x * 0.19 + t * 0.45);
      const baseP = env * streak * 0.38;
      for (let dy = 0; dy < h; dy++) {
        const y = top + dy;
        if (y < 2 || y > VH * 0.5) continue;
        const vFade = Math.sin((dy / h) * Math.PI);
        if (vFade * vFade * baseP > bayerAt(x, y)) {
          const idx = Math.min(buckets.length - 1, Math.floor((dy / h) * buckets.length));
          buckets[idx].push(x, y);
        }
      }
    }
    buckets.forEach((pts, i) => batch(PAL.aurora[i], pts));

    // Faint animated drifting village mist
    const mPts = [];
    for (let x = 0; x < VW; x += 2) {
      const wave = Math.sin(x * 0.04 + t * 0.22) * 2;
      const my = Math.round(backY - 2 + wave);
      if (bayerAt(x, my) < 0.45) mPts.push(x, my);
    }
    g.globalAlpha = 0.16;
    batch(PAL.snowMid, mPts, 2);
    g.globalAlpha = 1;

    // Twinkling pixel stars
    const sWarmLo = [], sWarmHi = [], sCoolLo = [], sCoolHi = [];
    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
      const target = s.warm ? (tw > 0.5 ? sWarmHi : sWarmLo) : (tw > 0.5 ? sCoolHi : sCoolLo);
      target.push(s.x, s.y);
      if (s.big && tw > 0.62) {
        target.push(s.x - 1, s.y, s.x + 1, s.y, s.x, s.y - 1, s.x, s.y + 1);
      }
    }
    g.globalAlpha = 0.45; batch(PAL.goldHi, sWarmLo); batch(PAL.moon, sCoolLo);
    g.globalAlpha = 0.96; batch(PAL.goldHi, sWarmHi); batch(PAL.moon, sCoolHi);
    g.globalAlpha = 1;

    // Star of Bethlehem
    const { x: bx, y: by } = bethPos;
    const bp = Math.round(Math.sin(t * 1.4) * 1.5);
    const rx = 12 + bp, ryTop = 14 + bp, ryBot = 20 + bp, rd = 6 + Math.round(bp * 0.5);
    pxRect(g, bx, by - ryTop, 1, ryTop + ryBot + 1, PAL.gold);
    pxRect(g, bx - rx, by, rx * 2 + 1, 1, PAL.gold);
    const bGold = [], bHi = [];
    for (let i = 1; i <= rd; i++) (i <= 3 ? bHi : bGold).push(bx - i, by - i, bx + i, by - i, bx - i, by + i, bx + i, by + i);
    batch(PAL.gold, bGold);
    batch(PAL.goldHi, bHi);
    pxRect(g, bx - 1, by - 1, 3, 3, PAL.goldHi);
    pxRect(g, bx, by - 4, 1, 9, PAL.goldHi);
    pxRect(g, bx - 4, by, 9, 1, PAL.goldHi);
    pxRect(g, bx, by, 1, 1, '#ffffff');

    // Shooting star
    if (animate) {
      shoot.t -= dt;
      if (!shoot.active && shoot.t <= 0) {
        shoot.active = true;
        shoot.life = 0;
        shoot.x = VW * 0.4 + Math.random() * VW * 0.25;
        shoot.y = VH * 0.06 + Math.random() * VH * 0.14;
      }
      if (shoot.active) {
        shoot.life += dt;
        const p = shoot.life / 0.85;
        if (p >= 1) {
          shoot.active = false;
          shoot.t = 9 + Math.random() * 8;
        } else {
          const hx = Math.round(shoot.x + p * 78);
          const hy = Math.round(shoot.y + p * 26);
          const tail = [];
          for (let i = 2; i < 14; i++) tail.push(hx - i * 2, hy - Math.round(i * 0.7));
          g.globalAlpha = 0.6 * (1 - p * 0.6); batch(PAL.moonMid, tail);
          g.globalAlpha = 1 - p * 0.5; batch('#ffffff', [hx, hy, hx - 2, hy - 1]);
          g.globalAlpha = 1;
        }
      }
    }

    // Flapping red castle pennants
    const flHi = [], flLo = [];
    for (const fl of flags) {
      const lift = Math.sin(t * 3.4 + fl.phase) > 0.3 ? -1 : 0;
      flHi.push(fl.x, fl.y, fl.x + 1, fl.y);
      flLo.push(fl.x + 2, fl.y + lift, fl.x + 3, fl.y + lift, fl.x, fl.y + 1);
    }
    batch(PAL.flagHi, flHi);
    batch(PAL.flag, flLo);

    // Gentle candlelit shimmer on windows
    const archCuts = [];
    for (const w of flickWins) {
      const f = Math.sin(t * w.speed + w.phase);
      if (f > 0.45) { g.fillStyle = PAL.lit[0]; g.fillRect(w.x, w.y, w.w, w.h); }
      else if (f < -0.55) { g.fillStyle = PAL.lit[2]; g.fillRect(w.x, w.y, w.w, w.h); }
      else continue;
      if (w.arch) archCuts.push(w.x, w.y, w.x + w.w - 1, w.y);
    }
    batch(PAL.castle, archCuts);

    // Street lantern flicker
    const lHi = [], lLo = [];
    for (const l of lanterns) (Math.sin(t * 3.2 + l.phase) > 0.5 ? lHi : lLo).push(l.x, l.y);
    batch('#ffffff', lHi);
    batch(PAL.lit[0], lLo);

    // Chimney smoke curls
    const sm1 = [], sm2 = [];
    for (const ch of chimneys) {
      for (let i = 0; i < 4; i++) {
        const life = (t * 0.2 + ch.phase + i * 0.25) % 1;
        const sx = Math.round(ch.x + life * 11 + Math.sin(life * 5 + ch.phase) * 1.4);
        const sy = Math.round(ch.y - life * 19);
        (life > 0.45 ? sm2 : sm1).push(sx, sy);
      }
    }
    g.globalAlpha = 0.34; batch(PAL.smoke, sm1, 1);
    g.globalAlpha = 0.2; batch(PAL.smoke, sm2, 2);
    g.globalAlpha = 1;

    // 3-depth falling pixel snow with gentle wind gusts
    const gust = Math.sin(t * 0.28) * 3.2;
    const fMid = [], fHi1 = [], fHi2 = [];
    for (const f of flakes) {
      if (animate) {
        f.y += f.vy * dt;
        f.sway += dt * 1.1;
        f.x += (Math.sin(f.sway) * f.amp + gust * (f.sz === 2 ? 1.4 : 0.6)) * dt;
        if (f.y > VH + 2) { f.y = -2; f.x = Math.random() * VW; }
        if (f.x > VW + 2) f.x = -2; else if (f.x < -2) f.x = VW + 2;
      }
      const x = f.x | 0, y = f.y | 0;
      if (f.col === PAL.snowMid) fMid.push(x, y);
      else if (f.sz === 2) fHi2.push(x, y);
      else fHi1.push(x, y);
    }
    batch(PAL.snowMid, fMid, 1);
    batch(PAL.snow, fHi1, 1);
    batch(PAL.snow, fHi2, 2);
  };

  const start = () => {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.className = 'xmas-px';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100vh;height:100lvh;z-index:-1;display:block;pointer-events:none;image-rendering:pixelated;image-rendering:crisp-edges;transform:translateZ(0);contain:strict';
    document.body.append(canvas);
    ctx = canvas.getContext('2d');
    buildScene();
    drawFrame(0, false);

    const schedule = () => {
      if (motion.matches || document.hidden) { raf = 0; timer = 0; return; }
      timer = setTimeout(() => {
        timer = 0;
        raf = requestAnimationFrame(loop);
      }, FRAME_MS);
    };
    const loop = (now) => {
      raf = 0;
      const dt = Math.min(0.1, (now - lastT) / 1000 || 0);
      lastT = now;
      drawFrame(dt, true);
      schedule();
    };

    const syncMotion = () => {
      if (motion.matches || document.hidden) {
        clearTimeout(timer); timer = 0;
        cancelAnimationFrame(raf); raf = 0;
        drawFrame(0, false);
      } else if (!raf && !timer) {
        lastT = performance.now();
        schedule();
      }
    };

    const rebuild = () => {
      const prevVW = VW, prevVH = VH;
      buildScene();
      if (VW !== prevVW || VH !== prevVH) drawFrame(0, false);
    };
    addEventListener('resize', rebuild);
    addEventListener('load', rebuild);
    if (window.ResizeObserver) new ResizeObserver(rebuild).observe(canvas);
    document.addEventListener('visibilitychange', syncMotion);
    motion.addEventListener('change', syncMotion);
    syncMotion();
  };

  const init = () => { start(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
