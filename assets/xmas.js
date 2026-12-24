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

  // Pixel-art winter backdrop: cold Bayer-dithered sky, subtle aurora curtains, Star of Bethlehem,
  // cratered full moon with 22-degree ice halo and moon dogs, snowy mountain ridges, a Gothic
  // castle on its crag with flapping red pennants, a snowy European old town with church spire,
  // stepped gables, smoking chimneys, warm hearthlight spilling onto the snow, wrought-iron street
  // lanterns, twinkling stars, rare shooting star, and two-depth falling pixel snow.
  const BAYER = [
     0,  8,  2, 10,
    12,  4, 14,  6,
     3, 11,  1,  9,
    15,  7, 13,  5,
  ];
  const bayerAt = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

  const PAL = {
    sky: ['#050918', '#0a142d', '#112147', '#1a315e', '#264376', '#32538a'],
    aurora: ['#255c78', '#3c8390', '#63a9ae'],
    far: '#182644', farSnow: '#7c96bd', farMid: '#486087',
    near: '#101930', nearSnow: '#5f79a1',
    castle: '#0f172b', castleLit: '#1a2745', castleEdge: '#3b5280',
    back: '#121b33', backEdge: '#273a61',
    front: '#090e1c', frontEdge: '#1e2f52',
    snow: '#e4eefb', snowMid: '#adc2de', snowShade: '#6981a6', snowDeep: '#3a4f73',
    lit: ['#fff2be', '#ffcb6b', '#e5923d'], dark: '#182442',
    flag: '#a8263b', flagHi: '#d43f52',
    gold: '#e7bc5c', goldHi: '#fff4c8',
    moon: '#f5f9ff', moonMid: '#d5e3f7', moonShade: '#a4b9d8', halo: '#9db9e2',
    smoke: '#9fb3d4',
    lamp: '#1e2842',
  };

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let canvas = null, ctx = null, bgCanvas = null, bgCtx = null;
  let VW = 0, VH = 0, PX = 3, raf = 0, timer = 0, lastT = 0, clock = 0;
  let stars = [], flakes = [], chimneys = [], flickWins = [], flags = [], lanterns = [];
  let aurEnv = null;
  let moonPos = { x: 0, y: 0, r: 10 }, bethPos = { x: 0, y: 0 }, shoot = { active: false, t: 10, x: 0, y: 0 };
  const FRAME_MS = 50;   // ~20 fps: authentic pixel-art cadence, low CPU/GPU usage

  // Parse #rrggbb to packed little-endian 0xAABBGGRR for fast ImageData writes
  const packHex = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | ((n >> 16) & 0xff)) >>> 0;
  };
  const SKY_U32 = PAL.sky.map(packHex);
  const HALO_U32 = packHex(PAL.snowMid);
  const CORONA_U32 = packHex('#6a86b3');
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
    const newVW = Math.max(160, Math.round(w / newPX));
    const newVH = Math.max(160, Math.round(h / newPX));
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
    const groundY = VH - (compact ? 12 : 11);

    // 1. Cold Bayer-dithered winter sky gradient (written directly to a Uint32 ImageData buffer)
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

    // Precompute aurora horizontal fade envelope once per resize
    aurEnv = new Float32Array(VW);
    for (let x = 0; x < VW; x++) aurEnv[x] = Math.pow(Math.sin((x / VW) * Math.PI), 1.4);

    // 2. Moon + delicate airy 22-degree ice halo + faint moon-dogs (written into buffer)
    const mr = compact ? 10 : 11;
    const mx = Math.round(VW * (compact ? 0.8 : 0.88));
    const my = Math.round(VH * (compact ? 0.11 : 0.13));
    moonPos = { x: mx, y: my, r: mr };

    const ringR = mr * 2.7;
    for (let dy = -Math.ceil(ringR + 6); dy <= Math.ceil(ringR + 6); dy++) {
      for (let dx = -Math.ceil(ringR + 6); dx <= Math.ceil(ringR + 6); dx++) {
        const d = Math.hypot(dx, dy);
        if (d <= mr + 1) continue;
        const x = mx + dx, y = my + dy;
        if (x < 0 || x >= VW || y < 0 || y >= VH) continue;
        const corona = Math.max(0, 1 - (d - mr) / (mr * 1.35));
        const glow = corona * corona * 0.22;
        const rd = Math.abs(d - ringR);
        const ring = rd < 0.75 ? 0.16 : 0;
        const dogL = Math.max(0, 1 - Math.hypot((dx + ringR) / 1.8, dy / 3.8)) * 0.2;
        const dogR = Math.max(0, 1 - Math.hypot((dx - ringR) / 1.8, dy / 3.8)) * 0.2;
        const p = Math.max(glow, ring + dogL + dogR);
        if (p > 0.03 && bayerAt(x, y) < p) {
          const isRing = ring > 0.1 || dogL > 0.1 || dogR > 0.1;
          setPx(x, y, isRing ? HALO_U32 : CORONA_U32, isRing ? PAL.snowMid : '#6a86b3');
        }
      }
    }

    // 3. Star of Bethlehem glow (above church spire, opposite moon)
    bethPos = {
      x: Math.round(VW * (compact ? 0.2 : 0.19)),
      y: Math.round(VH * (compact ? 0.11 : 0.13)),
    };
    const br = compact ? 18 : 22;
    for (let dy = -br; dy <= br; dy++) {
      for (let dx = -br; dx <= br; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > br) continue;
        const x = bethPos.x + dx, y = bethPos.y + dy;
        if (x < 0 || x >= VW || y < 0 || y >= VH) continue;
        const p = Math.pow(1 - d / br, 2.2) * 0.3;
        if (bayerAt(x, y) < p) {
          const inner = d < br * 0.42;
          setPx(x, y, inner ? GOLD_U32 : BETH_DIM_U32, inner ? PAL.gold : '#5f5b62');
        }
      }
    }

    // Flush sky, moon halo, and Star of Bethlehem glow in a single putImageData call
    if (imgData) g.putImageData(imgData, 0, 0);

    // cratered moon disc
    pxCircle(g, mx, my, mr, PAL.moonShade);
    pxCircle(g, mx - 1, my - 1, mr - 1, PAL.moonMid);
    pxCircle(g, mx - 2, my - 2, Math.max(3, mr - 4), PAL.moon);
    pxCircle(g, mx + 3, my + 2, 2, PAL.moonShade);
    pxCircle(g, mx - 3, my + 4, 1, PAL.moonShade);
    pxCircle(g, mx + 1, my - 4, 1, PAL.moonShade);
    pxRect(g, mx + 4, my + 1, 1, 1, PAL.moonMid);

    // 4. Sparse twinkling pixel stars (upper sky)
    const starCount = compact ? 42 : 76;
    for (let i = 0; i < starCount; i++) {
      const x = RI(4, VW - 5);
      const y = Math.floor(Math.pow(rnd(), 1.35) * (VH * 0.58)) + 3;
      if (Math.hypot(x - mx, y - my) < mr * 1.9) continue;
      if (Math.hypot(x - bethPos.x, y - bethPos.y) < 10) continue;
      stars.push({
        x, y,
        big: rnd() < 0.2,
        warm: rnd() < 0.34,
        phase: R(0, 6.28),
        speed: R(0.8, 2.2),
      });
    }

    // Helper: crisp faceted mountain ridge with moonlit right-facing snow slopes (batched)
    const ridge = (baseY, amp, step, shadowCol, litCol, snowCol, drawSnow) => {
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
          if (!goingDown) continue;
          const maxD = Math.min(VH - top, Math.max(4, Math.ceil((1 - t) * 18)));
          for (let d = 0; d < maxD; d++) {
            const y = top + d;
            if (drawSnow && d < 3 && y < baseY - amp * 0.35) {
              (d === 0 ? snowPath : litPath).push(x, y);
            } else if (drawSnow && y < baseY - amp * 0.42 && d < Math.max(2, (1 - t) * 14) && bayerAt(x, y) < 0.85) {
              (d < 5 ? snowPath : litPath).push(x, y);
            } else if (bayerAt(x, y) < 0.25) {
              litPath.push(x, y);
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

    // Helper: pixel pine tree with snow ledges
    const drawPine = (x, baseY, h, col) => {
      const tiers = Math.max(2, Math.round(h / 5));
      for (let t = 0; t < tiers; t++) {
        const ty = baseY - Math.round((t / tiers) * h * 0.78) - 2;
        const tw = Math.round((tiers - t) * 1.6 + 1);
        const th = Math.round(h / tiers) + 2;
        pxTri(g, x, ty - th, x - tw, ty, x + tw, ty, col);
        pxLine(g, x, ty - th, x + tw, ty, PAL.snowShade);
        if (t === tiers - 1) pxRect(g, x, ty - th, 1, 1, PAL.snowMid);
      }
    };

    // Helper: pixel window with optional arch, warm glow halo, and flicker registry
    const drawWin = (x, y, ww, hh, p, arch, allowFlick) => {
      x |= 0; y |= 0; ww = Math.max(1, ww | 0); hh = Math.max(1, hh | 0);
      const on = rnd() < p;
      if (!on) {
        pxRect(g, x, y, ww, hh, PAL.dark);
        if (arch && ww >= 3) {
          g.fillStyle = PAL.castle;
          g.fillRect(x, y, 1, 1);
          g.fillRect(x + ww - 1, y, 1, 1);
        }
        return false;
      }
      // soft Bayer-dithered amber glow around lit window
      const rad = Math.max(3, Math.round(hh * 1.15));
      const cx = x + ww / 2, cy = y + hh / 2;
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const d = Math.hypot(dx, dy);
          if (d > rad) continue;
          const px = (cx + dx) | 0, py = (cy + dy) | 0;
          const pr = (1 - d / rad) * 0.35;
          if (bayerAt(px, py) < pr) {
            g.fillStyle = d < rad * 0.5 ? PAL.lit[2] : '#5c3c29';
            g.fillRect(px, py, 1, 1);
          }
        }
      }
      const shade = PAL.lit[rnd() < 0.35 ? 0 : 1];
      pxRect(g, x, y, ww, hh, shade);
      if (hh >= 4 && ww >= 3) pxRect(g, x, y + hh - 1, ww, 1, PAL.lit[2]);
      if (arch && ww >= 3) {
        pxRect(g, x, y, 1, 1, PAL.castle);
        pxRect(g, x + ww - 1, y, 1, 1, PAL.castle);
      }
      if (allowFlick && rnd() < 0.32) {
        flickWins.push({ x, y, w: ww, h: hh, arch: arch && ww >= 3, phase: R(0, 6.28), speed: R(0.9, 2.1), base: shade });
      }
      return true;
    };

    // Helper: horizontal crenelations with snow caps
    const drawCrenels = (x0, x1, y, fill) => {
      for (let x = x0; x < x1 - 1; x += 4) {
        pxRect(g, x, y - 2, 2, 2, fill);
        pxRect(g, x, y - 3, 2, 1, PAL.snowMid);
      }
    };

    // Helper: round castle tower with snow-lit cone roof & flapping pennant
    const drawTower = (cx, tw, topY, baseY, roofH, winP) => {
      const lx = Math.round(cx - tw / 2);
      pxRect(g, lx, topY, tw, baseY - topY, PAL.castle);
      // moonlit right edge
      pxRect(g, lx + tw - 1, topY, 1, baseY - topY, PAL.castleEdge);
      pxRect(g, lx + tw - 2, topY, 1, baseY - topY, PAL.castleLit);
      // roof overhang & cone
      const rx0 = lx - 1, rx1 = lx + tw;
      pxTri(g, cx, topY - roofH, rx0, topY, rx1, topY, PAL.castle);
      pxTri(g, cx, topY - roofH, cx + 1, topY, rx1, topY, PAL.snowShade);
      pxLine(g, cx, topY - roofH, rx1, topY, PAL.snow);
      // finial + animated red pennant
      pxLine(g, cx, topY - roofH - 4, cx, topY - roofH - 1, PAL.castleEdge);
      flags.push({ x: cx + 1, y: topY - roofH - 4, phase: R(0, 6.28) });
      // narrow arched arrow-slits / windows
      for (let wy = topY + 5; wy < baseY - 8; wy += 9) {
        drawWin(cx - 1, wy, 2, 4, winP, false, true);
      }
    };

    // 5. Distant snow-capped mountain range + organic misty haze
    const m1Base = groundY - (compact ? 42 : 48);
    ridge(m1Base, compact ? 38 : 48, compact ? 34 : 52, PAL.far, '#2f4975', PAL.farSnow, true);
    // subtle smooth winter mist above the nearer hill line (fades cleanly top and bottom)
    for (let y = m1Base - 18; y < groundY; y++) {
      const tn = (y - (m1Base - 18)) / (groundY - (m1Base - 18));
      const p = Math.pow(Math.sin(tn * Math.PI), 2) * 0.14;
      for (let x = 0; x < VW; x++) {
        if (bayerAt(x, y) < p) {
          g.fillStyle = '#4c6794';
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    ridge(groundY - (compact ? 26 : 30), compact ? 18 : 22, compact ? 42 : 68, PAL.near, '#243659', PAL.nearSnow, false);

    // 6. Gothic castle on its snowy crag (right side)
    const castleX = Math.round(VW * (compact ? 0.72 : 0.74));
    const castleY = groundY - (compact ? 40 : 48);
    // crag mound
    const cragW = compact ? 52 : 76;
    for (let y = castleY; y < groundY + 4; y++) {
      const t = (y - castleY) / Math.max(1, groundY - castleY);
      const half = Math.round(cragW * (0.48 + 0.58 * Math.pow(t, 0.75)));
      pxRect(g, castleX - half, y, half * 2, 1, PAL.near);
      // moonlit snow rim along right crag shoulder
      pxRect(g, castleX + half - 2, y, 2, 1, PAL.snowShade);
      if (y === castleY) pxRect(g, castleX - half, y, half * 2, 1, PAL.snowMid);
    }
    // curtain wall
    const wallW = compact ? 56 : 74;
    pxRect(g, castleX - wallW / 2, castleY - 14, wallW, 14, PAL.castle);
    pxRect(g, castleX + wallW / 2 - 1, castleY - 14, 1, 14, PAL.castleEdge);
    drawCrenels(castleX - wallW / 2, castleX + wallW / 2, castleY - 14, PAL.castle);

    // great hall
    const hallX = castleX - (compact ? 18 : 24), hallW = compact ? 24 : 30, hallH = compact ? 22 : 26;
    pxRect(g, hallX, castleY - hallH, hallW, hallH, PAL.castle);
    pxTri(g, hallX + hallW / 2, castleY - hallH - 16, hallX - 2, castleY - hallH, hallX + hallW + 2, castleY - hallH, PAL.castle);
    pxTri(g, hallX + hallW / 2, castleY - hallH - 16, hallX + hallW / 2 + 1, castleY - hallH, hallX + hallW + 2, castleY - hallH, PAL.snowShade);
    pxLine(g, hallX + hallW / 2, castleY - hallH - 16, hallX + hallW + 2, castleY - hallH, PAL.snow);
    for (let i = 0; i < 3; i++) {
      drawWin(hallX + 4 + i * (compact ? 6 : 8), castleY - hallH + 6, 3, 8, 0.9, true, true);
    }

    // square keep with tall spire + turrets
    const keepX = castleX + 6, keepW = compact ? 13 : 16, keepH = compact ? 46 : 54;
    pxRect(g, keepX, castleY - keepH, keepW, keepH, PAL.castle);
    pxRect(g, keepX + keepW - 2, castleY - keepH, 1, keepH, PAL.castleLit);
    pxRect(g, keepX + keepW - 1, castleY - keepH, 1, keepH, PAL.castleEdge);
    drawCrenels(keepX, keepX + keepW, castleY - keepH, PAL.castle);
    pxTri(g, keepX + keepW / 2, castleY - keepH - 26, keepX - 1, castleY - keepH - 2, keepX + keepW + 1, castleY - keepH - 2, PAL.castle);
    pxTri(g, keepX + keepW / 2, castleY - keepH - 26, keepX + keepW / 2 + 1, castleY - keepH - 2, keepX + keepW + 1, castleY - keepH - 2, PAL.snowShade);
    pxLine(g, keepX + keepW / 2, castleY - keepH - 26, keepX + keepW + 1, castleY - keepH - 2, PAL.snow);
    // cross finial on keep spire
    pxLine(g, keepX + keepW / 2, castleY - keepH - 31, keepX + keepW / 2, castleY - keepH - 27, PAL.snowMid);
    pxRect(g, keepX + keepW / 2 - 2, castleY - keepH - 29, 5, 1, PAL.snowMid);
    for (let wy = castleY - keepH + 6; wy < castleY - 10; wy += 10) {
      drawWin(keepX + Math.floor(keepW / 2) - 1, wy, 3, 5, 0.72, true, true);
    }
    // corner turrets + outer round towers
    drawTower(keepX, 4, castleY - keepH - 4, castleY - keepH + 8, 9, 0);
    drawTower(keepX + keepW, 4, castleY - keepH - 4, castleY - keepH + 8, 9, 0);
    drawTower(castleX - wallW / 2, compact ? 8 : 10, castleY - 28, castleY, 16, 0.65);
    drawTower(castleX + wallW / 2, compact ? 8 : 10, castleY - 26, castleY, 15, 0.65);
    drawTower(castleX - Math.round(wallW * 0.28), 6, castleY - 34, castleY, 12, 0.5);
    drawTower(castleX + Math.round(wallW * 0.34), 6, castleY - 38, castleY, 14, 0.5);

    // snowy pines flanking the crag slopes
    for (let i = 0; i < (compact ? 6 : 10); i++) {
      const side = i % 2 ? 1 : -1;
      const px = castleX + side * (Math.round(wallW * 0.58) + RI(4, compact ? 22 : 48));
      const py = groundY - RI(14, 28);
      drawPine(px, py, RI(9, 15), PAL.near);
    }

    // 7. Helper to draw a row of snowy European old-town houses
    const drawHouses = (baseY, scale, wall, edgeCol, snowMain, snowAlt, winP, skip) => {
      for (let x = -4; x < VW + 4;) {
        const w = Math.round(R(15, 28) * scale);
        const h = Math.round(R(19, 44) * scale);
        const roof = Math.round(w * R(0.55, 0.85));
        const top = baseY - h;
        const kind = rnd();
        const q = rnd() < 0.45 ? Math.min(0.9, winP * 2.1) : winP * 0.28;
        if (skip && x + w > skip[0] && x < skip[1]) { x = skip[1] + RI(1, 3); continue; }

        pxRect(g, x, top, w, h, wall);
        // subtle moonlit right wall edge
        pxRect(g, x + w - 1, top, 1, h, edgeCol);

        if (kind < 0.26) {
          // stepped Flemish/German gable
          const steps = 3;
          const sw = Math.max(2, Math.floor(w / (steps * 2 + 1)));
          const sh = Math.max(2, Math.floor(roof / (steps + 1)));
          for (let i = 0; i <= steps; i++) {
            const gx = x + i * sw;
            const gw = w - i * sw * 2;
            const gy = top - (i + 1) * sh;
            if (gw <= 0) break;
            pxRect(g, gx, gy, gw, sh + 1, wall);
            pxRect(g, gx, gy - 1, gw, 1, snowMain);
          }
        } else if (kind < 0.56) {
          // broad snow-blanketed eaves roof with lit dormer
          const ry = top - Math.max(5, Math.round(roof * 0.48));
          const inset = Math.max(2, Math.round(w * 0.16));
          for (let y = ry; y < top; y++) {
            const t = (y - ry) / Math.max(1, top - ry);
            const lx = Math.round(x + inset * (1 - t)) - 1;
            const rx = Math.round(x + w - inset * (1 - t)) + 1;
            pxRect(g, lx, y, rx - lx, 1, y - ry < 2 ? snowMain : snowAlt);
          }
          // dormer
          const dx = x + Math.round(w * R(0.32, 0.5));
          const dw = 5, dh = 5, dy = top - Math.max(6, Math.round(roof * 0.4));
          pxRect(g, dx, dy, dw, dh, wall);
          pxLine(g, dx - 1, dy, dx + 2, dy - 3, snowMain);
          pxLine(g, dx + 2, dy - 3, dx + dw, dy, snowMain);
          drawWin(dx + 1, dy + 1, 2, 3, q, false, true);
        } else {
          // steep pointed gable + occasional smoking chimney
          if (rnd() < 0.44) {
            const cx = x + Math.round(w * R(0.62, 0.78));
            const cy = top - Math.round(roof * 0.78);
            pxRect(g, cx, cy, 3, Math.round(roof * 0.58), wall);
            pxRect(g, cx, cy - 1, 3, 1, snowMain);
            if (rnd() < 0.7) chimneys.push({ x: cx + 1, y: cy - 2, phase: R(0, 8), speed: R(4.5, 6.8) });
          }
          pxTri(g, x + Math.floor(w / 2), top - roof, x - 1, top, x + w, top, wall);
          pxLine(g, x - 1, top, x + Math.floor(w / 2), top - roof, snowAlt);
          pxLine(g, x + Math.floor(w / 2), top - roof, x + w, top, snowMain);
        }

        // gable attic window
        if (kind < 0.26 || kind >= 0.56) {
          drawWin(x + Math.floor(w / 2) - 1, top - Math.round(roof * 0.42), 2, 2, q * 0.8, false, false);
        }

        // grid of floor windows
        const cols = Math.max(1, Math.floor((w - 4) / Math.max(5, Math.round(6 * scale))));
        const gap = Math.floor((w - 2) / cols);
        let anyGroundLit = false;
        for (let wy = top + Math.round(4 * scale); wy < baseY - Math.round(6 * scale); wy += Math.max(6, Math.round(8 * scale))) {
          for (let c = 0; c < cols; c++) {
            const wx = x + 2 + c * gap + Math.floor((gap - 3) / 2);
            const lit = drawWin(wx, wy, Math.max(2, Math.round(2.5 * scale)), Math.max(3, Math.round(3.8 * scale)), q, false, true);
            if (lit && wy > baseY - 16) anyGroundLit = true;
          }
        }
        // varied window sill snow (avoid one flat line across every house)
        if (rnd() < 0.55) {
          const sy = baseY - Math.round(R(6, 11) * scale);
          pxRect(g, x + 1, sy, Math.max(2, w - 2), 1, snowAlt);
        }
        // front-row warm amber hearthlight spilling onto the foreground snow drift
        if (scale >= 0.95 && anyGroundLit) {
          const sx = x + Math.floor(w / 2);
          for (let dy = 0; dy <= 5; dy++) {
            for (let dx = -Math.floor(w * 0.55); dx <= Math.floor(w * 0.55); dx++) {
              const pr = (1 - Math.abs(dx) / (w * 0.55)) * (1 - dy / 6) * 0.38;
              if (bayerAt(sx + dx, baseY + dy) < pr) {
                g.fillStyle = PAL.lit[2];
                g.fillRect(sx + dx, baseY + dy, 1, 1);
              }
            }
          }
        }
        x += w + RI(-1, 2);
      }
    };

    // 8. Gothic church on left side with clock tower + gold cross
    const backY = groundY - 10;
    const churchX = Math.round(VW * (compact ? 0.12 : 0.19));
    // nave
    const naveW = compact ? 30 : 40;
    pxRect(g, churchX, backY - 26, naveW, 26, PAL.back);
    pxTri(g, churchX + Math.floor(naveW / 2), backY - 40, churchX - 2, backY - 26, churchX + naveW + 1, backY - 26, PAL.back);
    pxLine(g, churchX - 2, backY - 26, churchX + Math.floor(naveW / 2), backY - 40, PAL.snowMid);
    pxLine(g, churchX + Math.floor(naveW / 2), backY - 40, churchX + naveW + 1, backY - 26, PAL.snow);
    for (let i = 0; i < 4; i++) {
      drawWin(churchX + 4 + i * Math.floor((naveW - 6) / 4), backY - 22, 3, 10, 0.95, true, true);
    }
    // bell tower + tall spire + gold cross
    const bx = churchX - 11, bw = 12;
    pxRect(g, bx, backY - 54, bw, 54, PAL.back);
    pxRect(g, bx + bw - 1, backY - 54, 1, 54, PAL.backEdge);
    pxTri(g, bx + 6, backY - 92, bx - 1, backY - 54, bx + bw, backY - 54, PAL.back);
    pxTri(g, bx + 6, backY - 92, bx + 7, backY - 54, bx + bw, backY - 54, PAL.snowShade);
    pxLine(g, bx + 6, backY - 92, bx + bw, backY - 54, PAL.snow);
    // gold cross
    pxLine(g, bx + 6, backY - 98, bx + 6, backY - 93, PAL.gold);
    pxRect(g, bx + 4, backY - 96, 5, 1, PAL.goldHi);
    // lit clock face
    pxCircle(g, bx + 6, backY - 45, 3, PAL.lit[1]);
    pxRect(g, bx + 6, backY - 47, 1, 2, PAL.back);
    pxRect(g, bx + 6, backY - 45, 2, 1, PAL.back);
    // tall lancets on bell tower
    drawWin(bx + 4, backY - 36, 3, 8, 0.95, true, true);
    drawWin(bx + 4, backY - 24, 3, 8, 0.95, true, true);

    // 9. Back & front rows of snowy town houses with soft organic mist between
    drawHouses(backY, compact ? 0.72 : 0.78, PAL.back, PAL.backEdge, PAL.snowMid, PAL.snowShade, 0.3, [bx - 2, churchX + naveW + 2]);
    // gentle mist veil separating back row from foreground row
    for (let y = backY - 12; y < groundY; y++) {
      const tn = (y - (backY - 12)) / Math.max(1, groundY - (backY - 12));
      const p = Math.pow(Math.sin(tn * Math.PI), 2) * 0.14;
      for (let x = 0; x < VW; x++) {
        if (bayerAt(x, y) < p) {
          g.fillStyle = '#506b99';
          g.fillRect(x, y, 1, 1);
        }
      }
    }

    // 10. Foreground snowbank drift (drawn in vertical runs, ~100x fewer fillRects)
    for (let x = 0; x < VW; x++) {
      const wave = Math.round(Math.sin(x * 0.055) * 1.4 + Math.cos(x * 0.13) * 0.8);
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

    // Front-row houses sitting on the snow drift
    drawHouses(groundY, compact ? 0.92 : 1.0, PAL.front, PAL.frontEdge, PAL.snow, PAL.snowMid, 0.34, null);

    // Tiny wrought-iron European street lanterns casting amber snow pools
    const lampCount = compact ? 3 : 6;
    for (let i = 0; i < lampCount; i++) {
      const lx = Math.round((VW / (lampCount + 0.5)) * (i + 0.65) + R(-8, 8));
      const ly = groundY + 1;
      // warm glow pool on snow
      for (let dy = -3; dy <= 5; dy++) {
        for (let dx = -9; dx <= 9; dx++) {
          const d = Math.hypot(dx / 1.5, dy);
          if (d > 6) continue;
          if (bayerAt(lx + dx, ly + dy) < (1 - d / 6) * 0.42) {
            g.fillStyle = d < 3 ? PAL.lit[1] : PAL.lit[2];
            g.fillRect(lx + dx, ly + dy, 1, 1);
          }
        }
      }
      pxRect(g, lx, ly - 10, 1, 11, PAL.lamp);
      pxRect(g, lx - 1, ly - 11, 3, 1, PAL.lamp);
      pxRect(g, lx - 1, ly - 10, 1, 1, PAL.lamp);
      pxRect(g, lx + 1, ly - 10, 1, 1, PAL.lamp);
      pxRect(g, lx, ly - 10, 1, 2, PAL.lit[0]);
      lanterns.push({ x: lx, y: ly - 10, phase: R(0, 6.28) });
    }

    // Seed crisp pixel snow flakes (two depths: distant cool 1px, nearer white 1-2px)
    const flakeCount = Math.min(130, Math.max(36, Math.round((VW * VH) / 1050)));
    flakes = Array.from({ length: flakeCount }, () => {
      const near = rnd() < 0.28;
      return {
        x: R(0, VW),
        y: R(0, VH),
        vy: near ? R(10, 18) : R(5, 10),
        sway: R(0, 6.28),
        amp: near ? R(2.5, 4.5) : R(1.2, 2.8),
        sz: near && rnd() < 0.5 ? 2 : 1,
        col: near ? PAL.snow : PAL.snowMid,
      };
    });
  };

  // Draw one frame: blit static pixel scene, then overlay batched animated aurora, stars, Star of
  // Bethlehem, chimney smoke, candle flicker, castle pennants, shooting star, and pixel snow.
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

    // Silky 1px pixel-grid aurora curtain, batched into just 3 draw calls total
    const aurBase = Math.round(VH * (VW < VH ? 0.24 : 0.21));
    const aurMaxY = VH * 0.48;
    const a0 = [], a1 = [], a2 = [];
    for (let x = 0; x < VW; x++) {
      const env = aurEnv[x];
      if (env < 0.08) continue;
      const wave = Math.sin(x * 0.02 + t * 0.16) * 7 + Math.cos(x * 0.043 - t * 0.1) * 4;
      const curtainH = Math.round((13 + Math.sin(x * 0.032 + t * 0.2) * 5) * (0.45 + 0.55 * env));
      const top = Math.round(aurBase + wave);
      const streak = 0.68 + 0.32 * Math.sin(x * 0.19 + t * 0.45);
      const baseP = env * streak * 0.28;
      for (let dy = 0; dy < curtainH; dy++) {
        const y = top + dy;
        if (y < 2 || y > aurMaxY) continue;
        const vFade = Math.sin((dy / curtainH) * Math.PI);
        const p = vFade * vFade * baseP;
        if (p > 0.03 && bayerAt(x, y) < p) {
          const frac = dy / curtainH;
          if (frac < 0.35) a2.push(x, y);
          else if (frac < 0.72) a1.push(x, y);
          else a0.push(x, y);
        }
      }
    }
    batch(PAL.aurora[0], a0);
    batch(PAL.aurora[1], a1);
    batch(PAL.aurora[2], a2);

    // Twinkling pixel stars, batched by color + 2 brightness buckets (4 calls total)
    const sWarmLo = [], sWarmHi = [], sCoolLo = [], sCoolHi = [];
    for (const s of stars) {
      const tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
      const target = s.warm ? (tw > 0.5 ? sWarmHi : sWarmLo) : (tw > 0.5 ? sCoolHi : sCoolLo);
      target.push(s.x, s.y);
      if (s.big && tw > 0.62) {
        target.push(s.x - 1, s.y, s.x + 1, s.y, s.x, s.y - 1, s.x, s.y + 1);
      }
    }
    g.globalAlpha = 0.45;
    batch(PAL.goldHi, sWarmLo);
    batch(PAL.moon, sCoolLo);
    g.globalAlpha = 0.95;
    batch(PAL.goldHi, sWarmHi);
    batch(PAL.moon, sCoolHi);
    g.globalAlpha = 1;

    // Star of Bethlehem (crisp gold/ivory 8-point pixel sparkle above church spire)
    const { x: bx, y: by } = bethPos;
    const bp = Math.round(Math.sin(t * 1.4) * 1.5);
    const rx = 10 + bp, ryTop = 12 + bp, ryBot = 17 + bp, rd = 5 + Math.round(bp * 0.5);
    pxRect(g, bx, by - ryTop, 1, ryTop + ryBot + 1, PAL.gold);
    pxRect(g, bx - rx, by, rx * 2 + 1, 1, PAL.gold);
    const bGold = [], bHi = [];
    for (let i = 1; i <= rd; i++) {
      const dest = i <= 3 ? bHi : bGold;
      dest.push(bx - i, by - i, bx + i, by - i, bx - i, by + i, bx + i, by + i);
    }
    batch(PAL.gold, bGold);
    batch(PAL.goldHi, bHi);
    pxRect(g, bx - 1, by - 1, 3, 3, PAL.goldHi);
    pxRect(g, bx, by - 4, 1, 9, PAL.goldHi);
    pxRect(g, bx - 4, by, 9, 1, PAL.goldHi);
    pxRect(g, bx, by, 1, 1, '#ffffff');

    // Rare faint pixel shooting star
    if (animate) {
      shoot.t -= dt;
      if (!shoot.active && shoot.t <= 0) {
        shoot.active = true;
        shoot.life = 0;
        shoot.x = VW * 0.45 + Math.random() * VW * 0.25;
        shoot.y = VH * 0.06 + Math.random() * VH * 0.14;
      }
      if (shoot.active) {
        shoot.life += dt;
        const p = shoot.life / 0.85;
        if (p >= 1) {
          shoot.active = false;
          shoot.t = 16 + Math.random() * 14;
        } else {
          const hx = Math.round(shoot.x + p * 75);
          const hy = Math.round(shoot.y + p * 26);
          const tail = [];
          for (let i = 2; i < 14; i++) tail.push(hx - i * 2, hy - Math.round(i * 0.7));
          g.globalAlpha = 0.55 * (1 - p * 0.6);
          batch(PAL.moonMid, tail);
          g.globalAlpha = 1 - p * 0.5;
          batch('#ffffff', [hx, hy, hx - 2, hy - 1]);
          g.globalAlpha = 1;
        }
      }
    }

    // Flapping red castle pennants (batched)
    const flHi = [], flLo = [];
    for (const fl of flags) {
      const lift = Math.sin(t * 3.4 + fl.phase) > 0.3 ? -1 : 0;
      flHi.push(fl.x, fl.y, fl.x + 1, fl.y);
      flLo.push(fl.x + 2, fl.y + lift, fl.x + 3, fl.y + lift, fl.x, fl.y + 1);
    }
    batch(PAL.flagHi, flHi);
    batch(PAL.flag, flLo);

    // Gentle candlelit shimmer on a subset of lit windows
    const archCuts = [];
    for (const w of flickWins) {
      const f = Math.sin(t * w.speed + w.phase);
      if (f > 0.45) { g.fillStyle = PAL.lit[0]; g.fillRect(w.x, w.y, w.w, w.h); }
      else if (f < -0.55) { g.fillStyle = PAL.lit[2]; g.fillRect(w.x, w.y, w.w, w.h); }
      else continue;
      if (w.arch) archCuts.push(w.x, w.y, w.x + w.w - 1, w.y);
    }
    batch(PAL.castle, archCuts);

    // Tiny street lantern flicker
    const lHi = [], lLo = [];
    for (const l of lanterns) (Math.sin(t * 3.2 + l.phase) > 0.5 ? lHi : lLo).push(l.x, l.y);
    batch('#ffffff', lHi);
    batch(PAL.lit[0], lLo);

    // Rising pixel chimney smoke curls, batched into 2 alpha buckets
    const sm1 = [], sm2 = [];
    for (const ch of chimneys) {
      for (let i = 0; i < 4; i++) {
        const life = (t * 0.2 + ch.phase + i * 0.25) % 1;
        const sx = Math.round(ch.x + life * 11 + Math.sin(life * 5 + ch.phase) * 1.4);
        const sy = Math.round(ch.y - life * 19);
        (life > 0.45 ? sm2 : sm1).push(sx, sy);
      }
    }
    g.globalAlpha = 0.34;
    batch(PAL.smoke, sm1, 1);
    g.globalAlpha = 0.2;
    batch(PAL.smoke, sm2, 2);
    g.globalAlpha = 1;

    // Crisp falling pixel snow, batched into 3 draw calls total
    const fMid = [], fHi1 = [], fHi2 = [];
    for (const f of flakes) {
      if (animate) {
        f.y += f.vy * dt;
        f.sway += dt * 1.1;
        f.x += Math.sin(f.sway) * f.amp * dt;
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
    // Set layout styles inline so getBoundingClientRect() is exact before external CSS finishes loading
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100vh;height:100lvh;z-index:-1;display:block;pointer-events:none;image-rendering:pixelated;image-rendering:crisp-edges;transform:translateZ(0);contain:strict';
    document.body.append(canvas);
    ctx = canvas.getContext('2d');
    buildScene();
    drawFrame(0, false);

    // Cap animation at ~20 fps: matches crisp pixel art and saves massive GPU/battery overhead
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

  const init = () => { addFrog(); start(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
