// frogscooper.dev, default pixel-art backdrop: Torii Fjord & Lantern Rite Fireworks.
// Loaded automatically by assets/xmas.js when the Christmas season is inactive.
(() => {
  const boot = () => {
(function () {
  "use strict";

  const canvas = document.createElement("canvas");
  canvas.className = "torii-px";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100vh;height:100lvh;z-index:-1;display:block;pointer-events:none;image-rendering:pixelated;image-rendering:crisp-edges;transform:translateZ(0);contain:strict";
  document.body.append(canvas);
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = false;

  const bgCanvas = document.createElement("canvas");
  const bgCtx = bgCanvas.getContext("2d", { alpha: false });
  bgCtx.imageSmoothingEnabled = false;

  // Padded reflection buffer so animated horizontal scanline ripples never expose edges
  const REFL_PAD = 6;
  const reflCanvas = document.createElement("canvas");
  const reflCtx = reflCanvas.getContext("2d", { alpha: false });
  reflCtx.imageSmoothingEnabled = false;

  // Transparent foreground layer for the gnarled plum branch so fireworks glow behind it
  const fgCanvas = document.createElement("canvas");
  const fgCtx = fgCanvas.getContext("2d");
  fgCtx.imageSmoothingEnabled = false;

  const motion = matchMedia("(prefers-reduced-motion: reduce)");

  // 4x4 Bayer ordered dithering matrix
  const BAYER4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];

  // Harmonized midnight-sapphire sky stops
  const SKY_STOPS = [
    [4, 7, 20],     // zenith deep void indigo
    [8, 17, 41],    // upper midnight sapphire
    [15, 31, 69],   // mid night blue
    [24, 48, 97],   // lower cobalt
    [38, 69, 122]   // crisp moonlit horizon mist
  ];

  // Prismatic Lantern Rite firework palettes
  const FW_PALETTES = {
    crimson: {
      core: "#fff2ee",
      main: "#ff5c4d",
      mid: "#d6292d",
      dim: "#6e121f",
      rgb: [255, 92, 77]
    },
    gold: {
      core: "#fffbe3",
      main: "#ffd466",
      mid: "#e5962c",
      dim: "#753f11",
      rgb: [255, 212, 102]
    },
    cyan: {
      core: "#ecfdff",
      main: "#6ee2ff",
      mid: "#2da6dc",
      dim: "#124c75",
      rgb: [110, 226, 255]
    },
    lilac: {
      core: "#f6ecff",
      main: "#c792ff",
      mid: "#8d52d9",
      dim: "#3f1e70",
      rgb: [199, 146, 255]
    },
    mint: {
      core: "#eafff7",
      main: "#7af2c9",
      mid: "#33ba90",
      dim: "#125748",
      rgb: [122, 242, 201]
    }
  };

  const FRAME_INTERVAL = 1000 / 20; // ~20 fps pixel-art cadence

  let PX = 3;
  let W = 420;
  let H = 240;
  let waterY = 166;
  let moonX = 132;
  let moonY = 48;
  let moonR = 13;

  // Terrain elevation arrays
  let ridgeFar = [];
  let ridgeFarSpine = [];
  let ridgeMid = [];
  let ridgeMidSpine = [];
  let rightSpit = [];
  let outcropTop = [];
  let shoreMask = [];

  // Precomputed interactive/dynamic scene metadata
  let toriiInfo = null;
  let shideAnchors = [];
  let lanterns = [];
  let rimPixels = [];       // pixels that catch firework flash rim-light
  let blossomAnchors = [];  // subtle highlight & petal spawn sources
  let skyMask = null;       // 1 if pixel is sky (not mountain/torii/plum)

  // Dynamic entities
  let stars = [];
  let clouds = [];
  let snowFar = [];
  let snowMid = [];
  let snowFore = [];
  let petals = [];
  let butterflies = [];
  let spiritMotes = [];
  let embers = [];
  let rockets = [];
  let sparks = [];
  let flashes = [];

  let launchCooldown = 1.4;
  let simTime = 0;
  let lastT = 0;
  let lastFrameMs = 0;
  let burstCycle = 0;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function bayer(x, y) {
    return (BAYER4[y & 3][x & 3] + 0.5) / 16;
  }

  function hash2D(x, y, seed) {
    let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((seed || 0) | 0, 1442695041);
    n = (n ^ (n >>> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function createRng(seed) {
    let s = seed >>> 0;
    return function rand() {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rgbStr(r, g, b) {
    return "rgb(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + ")";
  }

  function rgbaStr(r, g, b, a) {
    return "rgba(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + "," + clamp(a, 0, 1).toFixed(3) + ")";
  }

  function pRect(targetCtx, x, y, w, h, color) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iw = Math.floor(w);
    const ih = Math.floor(h);
    if (iw <= 0 || ih <= 0) return;
    targetCtx.fillStyle = color;
    targetCtx.fillRect(ix, iy, iw, ih);
  }

  function pPx(targetCtx, x, y, color) {
    targetCtx.fillStyle = color;
    targetCtx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
  }

  function drawAlphaPx(targetCtx, x, y, color, alpha, size) {
    if (alpha <= 0.02) return;
    const s = size || 1;
    targetCtx.globalAlpha = clamp(alpha, 0, 1);
    targetCtx.fillStyle = color;
    targetCtx.fillRect(Math.floor(x), Math.floor(y), s, s);
    targetCtx.globalAlpha = 1;
  }

  function drawAlphaRect(targetCtx, x, y, w, h, color, alpha) {
    if (alpha <= 0.02) return;
    const iw = Math.floor(w);
    const ih = Math.floor(h);
    if (iw <= 0 || ih <= 0) return;
    targetCtx.globalAlpha = clamp(alpha, 0, 1);
    targetCtx.fillStyle = color;
    targetCtx.fillRect(Math.floor(x), Math.floor(y), iw, ih);
    targetCtx.globalAlpha = 1;
  }

  // Smooth quadratic ridge interpolation with sharp summits & glacial saddles
  function sampleMountainProfile(anchors, x, W_val, jitterSeed) {
    const nx = x / Math.max(1, W_val - 1);
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (nx >= a.x && nx <= b.x) {
        const span = Math.max(0.0001, b.x - a.x);
        const t = (nx - a.x) / span;
        // Concave alpine curve: higher anchor stays steeper near summit
        const curved = a.y < b.y
          ? a.y + (b.y - a.y) * Math.pow(t, 0.82)
          : b.y + (a.y - b.y) * Math.pow(1 - t, 0.82);
        // Fine geological crags (multi-frequency value noise, never regular sine)
        const n1 = (hash2D(Math.floor(x / 6), jitterSeed, 11) - 0.5) * 2.2;
        const n2 = (hash2D(Math.floor(x / 3), jitterSeed, 23) - 0.5) * 1.1;
        return curved + n1 + n2;
      }
    }
    return anchors[anchors.length - 1].y;
  }

  // Build sculpted alpine fjord terrain with clean depth layering
  function buildTerrain() {
    waterY = Math.floor(H * 0.69);
    moonX = Math.floor(W * 0.32);
    moonY = Math.floor(H * 0.20);
    moonR = clamp(Math.floor(Math.min(W, H) * 0.056), 9, 15);

    ridgeFar = new Int16Array(W);
    ridgeFarSpine = new Float32Array(W);
    ridgeMid = new Int16Array(W);
    ridgeMidSpine = new Float32Array(W);
    rightSpit = new Int16Array(W);
    outcropTop = new Int16Array(W);
    shoreMask = new Uint8Array(W);
    rimPixels = [];

    // Far glacier range: dramatic peaks flanking an open central fjord vista with a distant spire
    const farAnchors = [
      { x: 0.00, y: waterY - H * 0.30 },
      { x: 0.09, y: waterY - H * 0.38 },
      { x: 0.21, y: waterY - H * 0.27 },
      { x: 0.31, y: waterY - H * 0.33 },
      { x: 0.43, y: waterY - H * 0.16 },
      { x: 0.52, y: waterY - H * 0.22 }, // distant central fjord peak
      { x: 0.62, y: waterY - H * 0.14 },
      { x: 0.74, y: waterY - H * 0.34 },
      { x: 0.86, y: waterY - H * 0.41 },
      { x: 0.95, y: waterY - H * 0.31 },
      { x: 1.00, y: waterY - H * 0.34 }
    ];

    for (let x = 0; x < W; x++) {
      const y = sampleMountainProfile(farAnchors, x, W, 101);
      ridgeFar[x] = Math.floor(clamp(y, H * 0.24, waterY - 12));
    }
    // Smooth 1px spikes slightly while preserving crisp peaks
    for (let x = 1; x < W - 1; x++) {
      ridgeFar[x] = Math.round((ridgeFar[x - 1] + ridgeFar[x] * 2 + ridgeFar[x + 1]) / 4);
    }

    // Mid fjord walls: dramatic V-channel sloping down to the water
    const midAnchors = [
      { x: 0.00, y: waterY - H * 0.24 },
      { x: 0.14, y: waterY - H * 0.29 },
      { x: 0.27, y: waterY - H * 0.20 },
      { x: 0.39, y: waterY - H * 0.09 },
      { x: 0.47, y: waterY - H * 0.045 },
      { x: 0.58, y: waterY - H * 0.05 },
      { x: 0.69, y: waterY - H * 0.14 },
      { x: 0.80, y: waterY - H * 0.26 },
      { x: 0.91, y: waterY - H * 0.21 },
      { x: 1.00, y: waterY - H * 0.27 }
    ];
    for (let x = 0; x < W; x++) {
      const y = sampleMountainProfile(midAnchors, x, W, 207);
      ridgeMid[x] = Math.floor(clamp(y, H * 0.36, waterY - 4));
    }
    for (let x = 1; x < W - 1; x++) {
      ridgeMid[x] = Math.round((ridgeMid[x - 1] + ridgeMid[x] * 2 + ridgeMid[x + 1]) / 4);
    }

    // Compute slope-based facet lighting maps (1 = moonlit side, -1 = shadow side)
    for (let x = 0; x < W; x++) {
      const xL = Math.max(0, x - 3);
      const xR = Math.min(W - 1, x + 3);
      const dFar = ridgeFar[xR] - ridgeFar[xL];
      const dMid = ridgeMid[xR] - ridgeMid[xL];
      // Moon sits at ~0.32W: peaks to right of moon have moonlit LEFT slopes (d < 0);
      // peaks to left of moon have moonlit RIGHT slopes (d > 0)
      const dirFar = x < moonX ? 1 : -1;
      const dirMid = x < moonX ? 1 : -1;
      ridgeFarSpine[x] = clamp((dFar * dirFar) / 4.0, -1, 1);
      ridgeMidSpine[x] = clamp((dMid * dirMid) / 4.0, -1, 1);
    }

    // Low snowy rocky right shoreline spit framing the right edge of the lake
    for (let x = 0; x < W; x++) {
      const nx = x / W;
      if (nx > 0.77) {
        const u = (nx - 0.77) / 0.23;
        const stepH = Math.pow(u, 1.55) * (H * 0.085);
        const crag = (hash2D(Math.floor(x / 5), 55, 7) - 0.5) * 2.2 * u;
        const h = Math.max(0, Math.round(stepH + crag));
        rightSpit[x] = waterY - h;
        if (h > 0) shoreMask[x] = 1;
      } else {
        rightSpit[x] = waterY;
      }
    }

    // Hero foreground rocky snow cliff promontory on the left supporting the Torii shrine
    const outcropEdge = Math.floor(W * 0.318);
    const plateauH = Math.max(20, Math.round(H * 0.128));
    for (let x = 0; x < W; x++) {
      if (x < outcropEdge) {
        const u = x / outcropEdge;
        let profile = 1.0;
        let microScale = 1.0;
        if (u < 0.14) {
          // Slight gentle rise toward the far-left cliff edge
          profile = 1.0 + (0.14 - u) * 0.52;
        } else if (u <= 0.68) {
          // Level snow-covered shrine courtyard under the torii & lanterns
          microScale = 0.25;
        } else if (u > 0.68 && u <= 0.86) {
          // Terraced lower shelf for the cliff-edge stone lantern
          const t = (u - 0.68) / 0.18;
          profile = 1.0 - t * 0.20;
          microScale = 0.4;
        } else {
          // Craggy steep drop into the dark fjord water
          const t = (u - 0.86) / 0.14;
          profile = 0.80 * Math.max(0, 1 - Math.pow(t, 1.7));
        }
        const micro = (hash2D(Math.floor(x / 4), 88, 13) - 0.5) * 1.4 * microScale;
        const h = Math.max(0, Math.round(plateauH * profile + micro * Math.min(1, profile * 2)));
        outcropTop[x] = waterY - h;
        if (h > 0) shoreMask[x] = 1;
      } else {
        outcropTop[x] = waterY;
      }
    }
  }

  // Pixel-art evergreen pine tree with tiered snow-laden boughs
  function drawPine(targetCtx, baseX, baseY, height, bodyCol, darkCol, snowCol, snowHiCol) {
    const bx = Math.floor(baseX);
    const by = Math.floor(baseY);
    pRect(targetCtx, bx, by - 2, 1, 3, darkCol);
    const tiers = Math.max(3, Math.floor(height / 3));
    for (let row = 0; row < height; row++) {
      const p = row / Math.max(1, height - 1);
      const tierPhase = (row % 3) / 3;
      const w = Math.floor(p * (height * 0.36) + tierPhase * 1.35);
      const py = by - height + row;
      pRect(targetCtx, bx - w, py, w * 2 + 1, 1, bodyCol);
      if (w >= 1) {
        // Shaded side opposite moon
        const shadeRight = bx < moonX ? -w : 1;
        pRect(targetCtx, bx + shadeRight, py, w, 1, darkCol);
      }
      // Snow cap on bough ledges
      if (snowCol && row % 3 === 0 && row < height - 1) {
        const snowW = Math.max(1, Math.floor(w * 0.95));
        if (bx < moonX) {
          pRect(targetCtx, bx, py, snowW + 1, 1, snowCol);
          if (snowHiCol && w >= 2) pPx(targetCtx, bx + snowW, py, snowHiCol);
        } else {
          pRect(targetCtx, bx - snowW, py, snowW + 1, 1, snowCol);
          if (snowHiCol && w >= 2) pPx(targetCtx, bx - snowW, py, snowHiCol);
        }
      }
    }
    if (snowHiCol && height >= 7) {
      pPx(targetCtx, bx, by - height, snowHiCol);
    }
  }

  // Draw Bayer-dithered midnight sky, atmospheric moon halo, sculpted pixel moon, and static cloud wisps
  function drawSkyAndMoon(targetCtx) {
    const img = targetCtx.createImageData(W, waterY);
    const d = img.data;
    const stopCount = SKY_STOPS.length - 1;

    for (let y = 0; y < waterY; y++) {
      const ny = y / Math.max(1, waterY - 1);
      // Slight easing so zenith stays deep midnight sapphire and horizon warms gently
      const eased = Math.pow(ny, 1.18) * stopCount;
      const idx = Math.min(stopCount - 1, Math.floor(eased));
      const frac = eased - idx;
      const cA = SKY_STOPS[idx];
      const cB = SKY_STOPS[idx + 1];

      for (let x = 0; x < W; x++) {
        const th = bayer(x, y);
        const pickB = frac > th;
        let r = pickB ? cB[0] : cA[0];
        let g = pickB ? cB[1] : cA[1];
        let b = pickB ? cB[2] : cA[2];

        // Smooth radial Bayer-dithered moonlight bloom in sky
        const dx = x - moonX;
        const dy = y - moonY;
        const dist = Math.hypot(dx, dy);
        if (dist < moonR * 5.2 && dist >= moonR - 0.5) {
          const halo = Math.pow(1 - (dist - moonR) / (moonR * 4.2), 2.15);
          // Soft stepped dither halo bands
          if (halo * 1.15 > th) {
            const lift = clamp(halo * 1.25, 0, 1);
            r = Math.min(255, Math.round(r + lift * 44));
            g = Math.min(255, Math.round(g + lift * 64));
            b = Math.min(255, Math.round(b + lift * 96));
          }
        }

        const off = (y * W + x) * 4;
        d[off] = r;
        d[off + 1] = g;
        d[off + 2] = b;
        d[off + 3] = 255;
      }
    }
    targetCtx.putImageData(img, 0, 0);

    // Sculpted pixel-art winter moon with organic lunar maria & crisp rim light
    for (let dy = -moonR; dy <= moonR; dy++) {
      for (let dx = -moonR; dx <= moonR; dx++) {
        const d2 = dx * dx + dy * dy;
        const r2 = moonR * moonR + 0.4;
        if (d2 > r2) continue;

        const u = dx / moonR;
        const v = dy / moonR;
        // Organic lunar maria blobs (Mare Tranquillitatis / Imbrium feel)
        const m1 = Math.hypot((u + 0.24) * 1.1, (v + 0.16) * 1.35);
        const m2 = Math.hypot((u - 0.28) * 1.25, (v - 0.08) * 1.15);
        const m3 = Math.hypot((u + 0.05) * 1.5, (v - 0.36) * 1.45);
        const m4 = Math.hypot((u - 0.14) * 1.8, (v + 0.34) * 1.7);

        let col = "#e6f1ff";
        if (u < -0.1 && v < 0.2) col = "#f5f9ff";
        if (u > 0.38 || v > 0.42) col = "#cddff7";
        if (m1 < 0.42 || m2 < 0.34 || m3 < 0.28 || m4 < 0.24) {
          col = (m1 < 0.25 || m2 < 0.20) ? "#9eb8dc" : "#b8cee9";
        }
        // Subtle crisp luminous outer rim on moonlit top-left edge
        const dist = Math.sqrt(d2);
        if (dist > moonR - 1.15) {
          col = (u + v < 0.3) ? "#ffffff" : "#bfd5f2";
        }

        pPx(targetCtx, moonX + dx, moonY + dy, col);
      }
    }
  }

  // Draw sculpted multi-facet fjord mountains, valley mist, pines, and foreground rocky outcrops
  function drawMountainsAndShore(targetCtx) {
    // 1. Far Glacier Mountain Range (atmospheric indigo with moonlit snow facets)
    for (let x = 0; x < W; x++) {
      const top = ridgeFar[x];
      const litBias = ridgeFarSpine[x]; // +1 = moonlit facet, -1 = shadow facet
      const lit = litBias > -0.05;

      for (let y = top; y < waterY; y++) {
        const depth = y - top;
        const span = Math.max(1, waterY - top);
        const ny = depth / span;

        // Secondary diagonal facet crease running down mountain flanks
        const crease = Math.sin(x * 0.065 + depth * 0.14) + litBias * 1.2;
        const snowPatch = hash2D(Math.floor(x / 2), Math.floor(y / 2), 41);

        let col = "#112247";
        if (depth === 0) {
          col = lit ? "#c2dbf8" : "#6184ba";
          if (lit && (x & 1) === 0) {
            rimPixels.push({ x: x, y: y, w: 0.48, side: x < W * 0.5 ? 1 : -1 });
          }
        } else if (depth < 3) {
          col = lit ? "#85abd9" : "#324f85";
        } else if (depth < 8 && crease > 0.2) {
          col = (snowPatch > 0.35 || bayer(x, y) < 0.58) ? "#4f74ad" : "#223b6e";
        } else if (depth < 18 && crease > 0.55 && bayer(x, y) < 0.5) {
          col = "#2b487d";
        } else {
          col = crease > 0.1 ? "#1a3060" : "#112145";
        }

        // Atmospheric valley mist softening the base of the far peaks
        if (ny > 0.52) {
          const mistStrength = (ny - 0.52) / 0.48;
          if (mistStrength * 0.72 > bayer(x, y)) {
            col = mistStrength > 0.72 ? "#254073" : "#1b3363";
          }
        }

        pPx(targetCtx, x, y, col);
      }
    }

    // 2. Mid Fjord Slopes (darker, crisper contrast framing the open central fjord channel)
    for (let x = 0; x < W; x++) {
      const top = ridgeMid[x];
      const litBias = ridgeMidSpine[x];
      const lit = litBias > -0.08;

      for (let y = top; y < waterY; y++) {
        const depth = y - top;
        const ledgeNoise = hash2D(Math.floor(x / 3), Math.floor(y / 2), 67);
        const facet = Math.sin(x * 0.09 - depth * 0.16) + litBias * 1.1;

        let col = "#081228";
        if (depth === 0) {
          col = lit ? "#b4d2f2" : "#446599";
          if (lit && (x & 1) === 0) {
            rimPixels.push({ x: x, y: y, w: 0.62, side: x < W * 0.5 ? 1 : -1 });
          }
        } else if (depth === 1) {
          col = lit ? "#759bd0" : "#243d6e";
        } else if (depth < 5 && lit) {
          col = (ledgeNoise > 0.42 || bayer(x, y) < 0.52) ? "#3b5d94" : "#172d59";
        } else if (depth < 13 && facet > 0.35 && bayer(x, y) < 0.45) {
          col = "#1a3261";
        } else if (y > waterY - 5 && bayer(x, y) < 0.32) {
          // Faint cold shoreline frost along the distant fjord foot
          col = "#162b54";
        } else {
          col = facet > 0 ? "#0e1d3d" : "#071024";
        }

        pPx(targetCtx, x, y, col);
      }
    }

    // 3. Clustered shoreline snow-pines on mid-right bank & behind left cliff (organic groves, not picket fences)
    const treeRng = createRng(88421);
    const rightGroveStart = Math.floor(W * 0.71);
    for (let i = 0; i < 19; i++) {
      const tx = rightGroveStart + Math.floor(treeRng() * (W - rightGroveStart - 4));
      const baseY = Math.min(waterY - 1, rightSpit[tx] < waterY ? rightSpit[tx] + 2 : ridgeMid[tx] + 6);
      const h = 7 + Math.floor(treeRng() * 9);
      drawPine(targetCtx, tx, baseY, h, "#0a1630", "#050b19", "#4f74a8", "#8fb3e0");
    }
    // Silhouetted shrine grove behind the left outcrop (leaving clear breathing space around Torii center)
    const leftTreeSpots = [0.02, 0.045, 0.085, 0.215, 0.242];
    for (let i = 0; i < leftTreeSpots.length; i++) {
      const tx = Math.floor(W * leftTreeSpots[i]);
      const h = 10 + Math.floor(treeRng() * 8);
      drawPine(targetCtx, tx, outcropTop[tx] + 2, h, "#0b1630", "#050a18", "#567cb0", "#a6c4e8");
    }

    // 4. Near Snowy Rocky Right Shoreline Spit
    for (let x = Math.floor(W * 0.76); x < W; x++) {
      const top = rightSpit[x];
      if (top >= waterY) continue;
      for (let y = top; y < waterY; y++) {
        const depth = y - top;
        const n = hash2D(x, y, 73);
        let col = "#0a1124";
        if (depth === 0) {
          col = "#cfe3fa";
          if ((x & 1) === 0) rimPixels.push({ x: x, y: y, w: 0.72, side: -1 });
        } else if (depth === 1) {
          col = "#83a5d4";
        } else if (depth === 2) {
          col = bayer(x, y) < 0.55 ? "#436194" : "#1f3257";
        } else {
          col = n > 0.72 ? "#1e2a47" : n < 0.25 ? "#060a17" : "#111930";
        }
        pPx(targetCtx, x, y, col);
      }
    }

    // 5. Foreground Left Rocky Cliff Promontory (craggy stepped basalt + plush overhanging snowdrifts)
    const outcropEdge = Math.ceil(W * 0.320);
    for (let x = 0; x < outcropEdge; x++) {
      const top = outcropTop[x];
      if (top >= waterY) continue;
      const cliffSpan = waterY - top;
      const rightEdgeDist = outcropEdge - x;
      const isCliffFace = rightEdgeDist < Math.max(12, Math.floor(W * 0.055));

      for (let y = top; y < waterY; y++) {
        const depth = y - top;
        const strata = hash2D(Math.floor(x / 3), Math.floor(y / 2), 31);
        const fine = hash2D(x, y, 19);
        const snowDepth = isCliffFace ? 2 : (3 + Math.round(Math.sin(x * 0.14) * 1.1));

        let col = "#11182c";
        if (depth === 0) {
          col = "#eef6ff";
          rimPixels.push({ x: x, y: y, w: 0.85, side: 1 });
        } else if (depth < snowDepth) {
          col = depth === 1 ? "#c6dbf5" : "#8aaad6";
        } else if (depth === snowDepth) {
          // Crisp shadow lip under overhanging snowdrift
          col = bayer(x, y) < 0.55 ? "#4c6794" : "#223052";
        } else {
          // Sculpted basalt rock strata with horizontal fracture lines & right-facing moonlit bevels
          const crack = ((y + Math.floor(x * 0.25)) % 7 === 0 && fine > 0.35);
          if (crack || fine < 0.16) {
            col = "#070b17";
          } else if (isCliffFace && depth < cliffSpan * 0.65 && strata > 0.45) {
            col = "#2b395c";
            if (fine > 0.72) {
              col = "#3f5280";
              rimPixels.push({ x: x, y: y, w: 0.65, side: 1 });
            }
          } else if (strata > 0.64) {
            col = "#202b47";
          } else if (strata < 0.26) {
            col = "#0c1224";
          } else {
            col = "#141d36";
          }
        }
        pPx(targetCtx, x, y, col);
      }
    }

    // Snow-dusted stone shrine stepping stones leading up to the Torii
    const stepStart = Math.round(W * 0.035);
    const stepStride = Math.max(7, Math.round(W * 0.028));
    for (let i = 0; i < 4; i++) {
      const sx = stepStart + i * stepStride;
      if (sx + 7 >= outcropEdge - 10) break;
      const sy = outcropTop[clamp(sx + 3, 0, W - 1)] + 1;
      pRect(targetCtx, sx, sy, 6, 2, "#242e4d");
      pRect(targetCtx, sx + 1, sy, 4, 1, "#556894");
      pPx(targetCtx, sx + 2, sy, "#9fbce3");
    }
  }

  function maskSkyRect(x, y, w, h) {
    if (!skyMask) return;
    const x0 = clamp(Math.floor(x), 0, W);
    const y0 = clamp(Math.floor(y), 0, waterY);
    const x1 = clamp(Math.floor(x + w), 0, W);
    const y1 = clamp(Math.floor(y + h), 0, waterY);
    for (let py = y0; py < y1; py++) {
      const row = py * W;
      for (let px = x0; px < x1; px++) {
        skyMask[row + px] = 0;
      }
    }
  }

  // Draw pixel-perfect Myojin-style Vermilion Torii Gate with curved eaves, plaque, snow caps & shimenawa
  function drawTorii(targetCtx) {
    const scale = clamp(Math.min(W * 0.62, H) / 148, 1.05, 1.95);
    const cx = Math.max(Math.round(30 * scale), Math.round(W * 0.148));
    const baseY = outcropTop[clamp(cx, 0, W - 1)] + 2;

    const colHalfSpan = Math.round(14 * scale);
    const colW = Math.max(3, Math.round(3.6 * scale));
    const colH = Math.round(37 * scale);
    const topY = baseY - colH;

    // Lacquer vermilion ramp + charcoal + snow
    const VERM_DEEP = "#5e1314";
    const VERM_DARK = "#8c1e1d";
    const VERM_MID = "#c9382b";
    const VERM_LIT = "#e85942";
    const VERM_WARM = "#f5884a";

    const CHAR_DARK = "#12131f";
    const CHAR_MID = "#25283b";
    const CHAR_HI = "#404666";

    const STONE_DARK = "#1a2036";
    const STONE_MID = "#343f60";
    const STONE_HI = "#596a94";

    const SNOW_SH = "#7a98c4";
    const SNOW_MID = "#bed4f2";
    const SNOW_HI = "#f0f7ff";

    const leftX = cx - colHalfSpan;
    const rightX = cx + colHalfSpan;

    // 1. Stone pillar pedestals (nemaki / kamebara) embedded in snow
    const pedW = colW + 2;
    const pedH = Math.max(4, Math.round(4.5 * scale));
    [leftX, rightX].forEach(function (px) {
      const sx = px - Math.floor(pedW / 2);
      pRect(targetCtx, sx - 1, baseY - pedH + 1, pedW + 2, pedH - 1, STONE_DARK);
      pRect(targetCtx, sx, baseY - pedH, pedW, pedH, STONE_MID);
      pRect(targetCtx, sx, baseY - pedH, pedW, 1, STONE_HI);
      pRect(targetCtx, sx, baseY - pedH + 1, 1, pedH - 1, STONE_DARK);
      // Small snow cuff piled at pedestal foot
      pRect(targetCtx, sx - 1, baseY - 1, pedW + 2, 2, SNOW_MID);
      pRect(targetCtx, sx, baseY - 1, pedW, 1, SNOW_HI);
    });

    // 2. Cylindrical vermilion pillars (hashira) with dark outline & directional shading
    const pillarTop = topY + Math.round(3.5 * scale);
    const pillarH = baseY - pedH - pillarTop;
    [leftX, rightX].forEach(function (px, idx) {
      const sx = px - Math.floor(colW / 2);
      // Subtle 1px dark silhouette edge for separation against sky/mountains
      pRect(targetCtx, sx - 1, pillarTop, 1, pillarH, VERM_DEEP);
      pRect(targetCtx, sx + colW, pillarTop, 1, pillarH, VERM_DEEP);
      maskSkyRect(sx - 1, pillarTop, colW + 2, pillarH);

      // Core pillar fill
      pRect(targetCtx, sx, pillarTop, colW, pillarH, VERM_MID);
      // Left shadow vs right moonlit/firework-lit edge (moon is to the right of the torii!)
      pRect(targetCtx, sx, pillarTop, 1, pillarH, VERM_DARK);
      pRect(targetCtx, sx + colW - 1, pillarTop, 1, pillarH, VERM_LIT);

      // Subtle warm amber lantern bounce near the bottom of each pillar
      const warmH = Math.round(10 * scale);
      if (idx === 1) {
        pRect(targetCtx, sx + colW - 1, baseY - pedH - warmH, 1, warmH, VERM_WARM);
      } else {
        pRect(targetCtx, sx, baseY - pedH - warmH, 1, warmH, VERM_WARM);
      }

      // Register right-facing pillar edge for dynamic firework rim-lighting
      for (let ry = pillarTop; ry < baseY - pedH; ry += 2) {
        rimPixels.push({ x: sx + colW - 1, y: ry, w: 0.72, side: 1 });
      }

      // Dark collar ring (daiwa) at top of each pillar
      const daiwaH = Math.max(2, Math.round(1.8 * scale));
      pRect(targetCtx, sx - 1, pillarTop, colW + 2, daiwaH, CHAR_DARK);
      pRect(targetCtx, sx, pillarTop, colW, 1, CHAR_MID);
    });

    // 3. Lower crossbeam (nuki) with projecting ends, wedges (kusabi), and snow ridge
    const nukiY = topY + Math.round(10.2 * scale);
    const nukiHalf = colHalfSpan + Math.round(7.2 * scale);
    const nukiH = Math.max(3, Math.round(2.9 * scale));
    pRect(targetCtx, cx - nukiHalf, nukiY, nukiHalf * 2 + 1, nukiH, VERM_MID);
    pRect(targetCtx, cx - nukiHalf, nukiY, nukiHalf * 2 + 1, 1, VERM_LIT);
    pRect(targetCtx, cx - nukiHalf, nukiY + nukiH - 1, nukiHalf * 2 + 1, 1, VERM_DARK);
    // Dark outline end-caps
    pRect(targetCtx, cx - nukiHalf - 1, nukiY, 1, nukiH, VERM_DEEP);
    pRect(targetCtx, cx + nukiHalf + 1, nukiY, 1, nukiH, VERM_DEEP);
    maskSkyRect(cx - nukiHalf - 1, nukiY - 1, nukiHalf * 2 + 3, nukiH + 2);

    // Charcoal locking wedges (kusabi) where nuki pierces each pillar
    [leftX, rightX].forEach(function (px) {
      const wx = px - Math.floor(colW / 2) - 1;
      pRect(targetCtx, wx, nukiY - 1, colW + 2, 1, CHAR_DARK);
      pRect(targetCtx, wx, nukiY + nukiH, colW + 2, 1, CHAR_DARK);
    });

    // Crisp snow shelf resting on the nuki beam (excluding pillar intersections)
    pRect(targetCtx, cx - nukiHalf + 1, nukiY - 1, nukiHalf * 2 - 1, 1, SNOW_MID);
    pRect(targetCtx, cx - colHalfSpan + Math.ceil(colW / 2) + 1, nukiY - 1, (colHalfSpan - colW) * 2 - 2, 1, SNOW_HI);

    // 4. Center framed name plaque (gakuzuka) between nuki and shimagi
    const pW = Math.max(5, Math.round(4.6 * scale));
    const pX = cx - Math.floor(pW / 2);
    const pY = topY + Math.round(4.2 * scale);
    const pH = nukiY - pY + 1;
    pRect(targetCtx, pX, pY, pW, pH, CHAR_DARK);
    maskSkyRect(pX, pY, pW, pH);
    pRect(targetCtx, pX + 1, pY + 1, Math.max(1, pW - 2), Math.max(1, pH - 2), "#221824");
    // Gold lacquer border hints + calligraphy center strokes
    pPx(targetCtx, pX + 1, pY + 1, "#b88228");
    pPx(targetCtx, pX + pW - 2, pY + 1, "#b88228");
    if (pH >= 5) {
      pRect(targetCtx, cx, pY + 2, 1, Math.max(1, pH - 4), "#ffd466");
      if (pW >= 7) {
        pPx(targetCtx, cx - 1, pY + 3, "#d99d3b");
        pPx(targetCtx, cx + 1, pY + 3, "#d99d3b");
      }
    }

    // 5. Curved upper lintel: vermilion shimagi + charcoal kasagi with upturned eaves (sorimashi) + plush snow cap
    const shimagiHalf = colHalfSpan + Math.round(10.5 * scale);
    const kasagiHalf = colHalfSpan + Math.round(14.0 * scale);
    const shimagiH = Math.max(2, Math.round(2.4 * scale));
    const kasagiH = Math.max(2, Math.round(2.6 * scale));

    for (let dx = -kasagiHalf; dx <= kasagiHalf; dx++) {
      const adx = Math.abs(dx) / kasagiHalf;
      // Graceful traditional upward sweep toward the eaves
      const sweep = Math.floor(Math.pow(adx, 2.4) * 4.4 * scale);
      const ky = topY - sweep;

      // Vermilion shimagi underneath kasagi
      if (Math.abs(dx) <= shimagiHalf) {
        const sy = ky + kasagiH;
        pRect(targetCtx, cx + dx, sy, 1, shimagiH, VERM_MID);
        pPx(targetCtx, cx + dx, sy + shimagiH - 1, VERM_DARK);
        if (dx > 0) pPx(targetCtx, cx + dx, sy, VERM_LIT);
      }

      // Charcoal kasagi roof beam
      pRect(targetCtx, cx + dx, ky, 1, kasagiH, CHAR_DARK);
      pPx(targetCtx, cx + dx, ky + 1, CHAR_MID);
      if (dx > -kasagiHalf * 0.6 && dx < kasagiHalf * 0.9) {
        pPx(targetCtx, cx + dx, ky, CHAR_HI);
      }

      // Sculpted plush snow cap draped along the curved kasagi
      const snowThick = adx > 0.9 ? 1 : adx > 0.72 ? 2 : 3;
      for (let st = 1; st <= snowThick; st++) {
        let sCol = SNOW_MID;
        if (st === snowThick) sCol = SNOW_HI;
        else if (st === 1 && snowThick >= 3) sCol = SNOW_SH;
        pPx(targetCtx, cx + dx, ky - st, sCol);
      }
      maskSkyRect(cx + dx, ky - snowThick, 1, kasagiH + shimagiH + snowThick);
      if ((dx & 1) === 0) {
        rimPixels.push({ x: cx + dx, y: ky - snowThick, w: 0.78, side: 1 });
      }
    }

    // 6. Sacred Shimenawa rope draped across the inner nuki opening + dynamic Shide anchor points
    shideAnchors = [];
    const ropeSpan = colHalfSpan - Math.ceil(colW / 2) - 1;
    const ropeYBase = nukiY + nukiH;
    for (let dx = -ropeSpan; dx <= ropeSpan; dx++) {
      const u = dx / Math.max(1, ropeSpan);
      const sag = Math.round((1 - u * u) * Math.max(2, 2.6 * scale));
      const ry = ropeYBase + sag;
      pPx(targetCtx, cx + dx, ry, "#8c724d");
      if (Math.abs(u) < 0.75) {
        pPx(targetCtx, cx + dx, ry - 1, "#ccb282");
      }
      if (dx === 0 || dx === -Math.round(ropeSpan * 0.55) || dx === Math.round(ropeSpan * 0.55)) {
        shideAnchors.push({ x: cx + dx, y: ry + 1, phase: dx * 0.35 });
      }
    }

    toriiInfo = {
      x: cx,
      baseY: baseY,
      topY: topY,
      colHalfSpan: colHalfSpan,
      colW: colW,
      kasagiHalf: kasagiHalf
    };
  }

  // Symmetrical pixel-art Yukimi/Kasuga stone lantern with snow cap & sculpted roof
  function drawStoneLanternStatic(targetCtx, lantern) {
    const x = lantern.x;
    const baseY = lantern.y;
    const s = lantern.scale;

    const stVoid = "#121729";
    const stDark = "#232b45";
    const stMid = "#3f4c70";
    const stHi = "#6678a6";
    const stWarm = "#8a5a3c";
    const snowMid = "#b9d1f0";
    const snowHi = "#eef6ff";

    // Helper for guaranteed odd-width centered symmetry around x
    function odd(v) {
      const n = Math.max(1, Math.round(v));
      return (n & 1) === 1 ? n : n + 1;
    }

    // Base plinth (kiso)
    const bw = odd(7 * s);
    const bh = Math.max(2, Math.round(2 * s));
    pRect(targetCtx, x - (bw >> 1), baseY - bh, bw, bh, stDark);
    pRect(targetCtx, x - (bw >> 1) + 1, baseY - bh, bw - 2, 1, stMid);

    // Carved stone shaft (sao)
    const pw = odd(2.4 * s);
    const ph = Math.max(5, Math.round(6.5 * s));
    const py = baseY - bh - ph;
    pRect(targetCtx, x - (pw >> 1), py, pw, ph, stMid);
    pRect(targetCtx, x - (pw >> 1), py, 1, ph, stDark);
    if (pw >= 3) pRect(targetCtx, x + (pw >> 1), py, 1, ph, stHi);

    // Lotus pedestal platform (chudai)
    const cw = odd(6.8 * s);
    const ch = Math.max(2, Math.round(1.9 * s));
    const cy = py - ch;
    pRect(targetCtx, x - (cw >> 1), cy, cw, ch, stDark);
    pRect(targetCtx, x - (cw >> 1), cy, cw, 1, stHi);

    // Firebox chamber (hibukuro) with stone corner mullions
    const fw = odd(5.0 * s);
    const fh = Math.max(3, Math.round(3.8 * s));
    const fy = cy - fh;
    pRect(targetCtx, x - (fw >> 1), fy, fw, fh, stVoid);
    pRect(targetCtx, x - (fw >> 1), fy, 1, fh, stDark);
    pRect(targetCtx, x + (fw >> 1), fy, 1, fh, stMid);

    lantern.coreX = x;
    lantern.coreY = fy + Math.floor(fh / 2);
    lantern.coreW = Math.max(1, fw - 2);
    lantern.coreH = Math.max(2, fh);

    // Overhanging carved umbrella roof (kasa) with upturned tips & warm lit underside
    const rw = odd(9.4 * s);
    const ry = fy - 2;
    // Warm underside catching candlelight
    pRect(targetCtx, x - (rw >> 1) + 1, fy - 1, rw - 2, 1, stWarm);
    // Roof eaves
    pRect(targetCtx, x - (rw >> 1), ry + 1, rw, 1, stDark);
    pPx(targetCtx, x - (rw >> 1), ry, stDark);
    pPx(targetCtx, x + (rw >> 1), ry, stDark);
    pRect(targetCtx, x - (rw >> 1) + 1, ry, rw - 2, 1, stMid);
    // Top jewel finial (hoju)
    pRect(targetCtx, x - 1, ry - 2, 3, 2, stMid);
    pPx(targetCtx, x, ry - 3, stHi);

    // Plush snow cap on lantern roof
    pRect(targetCtx, x - (rw >> 1) + 1, ry - 1, rw - 2, 1, snowMid);
    pRect(targetCtx, x - (rw >> 1) + 2, ry - 2, Math.max(1, rw - 4), 1, snowHi);
    pPx(targetCtx, x, ry - 3, snowHi);
    maskSkyRect(x - (rw >> 1), ry - 3, rw, baseY - (ry - 3));
  }

  // Hand-crafted pixel-art plum blossom sprites (never blobby circles!)
  function drawPlumBlossom(targetCtx, cx, cy, kind, flip) {
    const x = Math.round(cx);
    const y = Math.round(cy);

    const CALYX = "#2b161b";
    const DEEP = "#8f1822";
    const MID = "#cc2b30";
    const BRIGHT = "#ff5e52";
    const BLUSH = "#ffb3aa";
    const CREAM = "#ffe6e0";
    const STAMEN = "#ffe07d";
    const s = flip ? -1 : 1;

    if (kind === 0) {
      // Tight crimson winter bud anchored by tiny dark calyx
      pPx(targetCtx, x - s, y + 1, CALYX);
      pPx(targetCtx, x, y, MID);
      pPx(targetCtx, x + s, y - 1, BRIGHT);
      pPx(targetCtx, x, y + 1, DEEP);
      return;
    }

    if (kind === 1) {
      // Half-open 3x3 side-facing plum flower
      pPx(targetCtx, x, y + 1, DEEP);
      pPx(targetCtx, x - s, y, MID);
      pPx(targetCtx, x + s, y, BRIGHT);
      pPx(targetCtx, x, y - 1, BLUSH);
      pPx(targetCtx, x, y, STAMEN);
      return;
    }

    if (kind === 2) {
      // Medium 5-petal open plum blossom (5x5 notched silhouette)
      // Bottom shadow petals
      pPx(targetCtx, x - 1, y + 2, DEEP);
      pPx(targetCtx, x + 1, y + 2, DEEP);
      pPx(targetCtx, x - 1, y + 1, MID);
      pPx(targetCtx, x, y + 1, DEEP);
      pPx(targetCtx, x + 1, y + 1, MID);
      // Side petals
      pPx(targetCtx, x - 2, y, MID);
      pPx(targetCtx, x - 1, y, BRIGHT);
      pPx(targetCtx, x + 1, y, BRIGHT);
      pPx(targetCtx, x + 2, y, s > 0 ? BRIGHT : MID);
      // Upper moonlit petals
      pPx(targetCtx, x - 1, y - 1, BRIGHT);
      pPx(targetCtx, x, y - 1, BLUSH);
      pPx(targetCtx, x + 1, y - 1, BRIGHT);
      pPx(targetCtx, x, y - 2, BLUSH);
      // Warm golden stamen center
      pPx(targetCtx, x, y, STAMEN);
      return;
    }

    // Kind 3: Hero lush 5-petal plum blossom (6x6 sculpted Japanese ume bloom)
    // Lower petals
    pPx(targetCtx, x - 2, y + 1, DEEP);
    pPx(targetCtx, x - 1, y + 2, DEEP);
    pPx(targetCtx, x + 1, y + 2, DEEP);
    pPx(targetCtx, x + 2, y + 1, MID);
    pPx(targetCtx, x - 1, y + 1, MID);
    pPx(targetCtx, x, y + 1, MID);
    pPx(targetCtx, x + 1, y + 1, BRIGHT);
    // Side petals
    pPx(targetCtx, x - 2, y, MID);
    pPx(targetCtx, x - 2, y - 1, BRIGHT);
    pPx(targetCtx, x - 1, y, BRIGHT);
    pPx(targetCtx, x + 1, y, BRIGHT);
    pPx(targetCtx, x + 2, y, BRIGHT);
    pPx(targetCtx, x + 2, y - 1, BLUSH);
    // Upper crown petal
    pPx(targetCtx, x - 1, y - 2, BRIGHT);
    pPx(targetCtx, x, y - 2, BLUSH);
    pPx(targetCtx, x + 1, y - 2, BLUSH);
    pPx(targetCtx, x, y - 3, CREAM);
    pPx(targetCtx, x - 1, y - 1, BLUSH);
    pPx(targetCtx, x, y - 1, CREAM);
    pPx(targetCtx, x + 1, y - 1, BLUSH);
    // Golden stamen cluster
    pPx(targetCtx, x, y, STAMEN);
    pPx(targetCtx, x + s, y - 1, STAMEN);
  }

  // Evaluate cubic Bezier curve point
  function cubicBezier(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
    };
  }

  // Graceful gnarled espresso-wood plum branch sweeping into the upper-right with snow caps & anchored blossoms
  function drawPlumBranch(targetCtx) {
    blossomAnchors = [];
    const rng = createRng(77231);
    const barkMask = new Uint8Array(W * H);
    const thickMask = new Uint8Array(W * H);
    const plannedBlossoms = [];

    function stampWood(cx, cy, radius) {
      const r = Math.max(0.55, radius);
      const ri = Math.ceil(r + 0.5);
      for (let oy = -ri; oy <= ri; oy++) {
        for (let ox = -ri; ox <= ri; ox++) {
          const dist = Math.hypot(ox, oy);
          if (dist > r + 0.15) continue;
          const pxX = Math.round(cx + ox);
          const pxY = Math.round(cy + oy);
          if (pxX < 0 || pxX >= W || pxY < 0 || pxY >= H) continue;

          // Rich dark plum-wood shading: deep shadow below, warm bark body, moonlit upper-left bevel
          let col = "#27161a";
          if (oy > r * 0.25 || dist > r - 0.35 && oy > 0) {
            col = "#110a0d";
          } else if (oy < -r * 0.35 && ox <= 0.5) {
            col = hash2D(pxX, pxY, 17) > 0.35 ? "#57363e" : "#40262c";
          } else if (hash2D(pxX, pxY, 29) > 0.78) {
            col = "#382026";
          }

          pPx(targetCtx, pxX, pxY, col);
          const idx = pxY * W + pxX;
          barkMask[idx] = 1;
          if (r >= 1.5) thickMask[idx] = 1;
        }
      }
    }

    function traceBezierBranch(p0, p1, p2, p3, rStart, rEnd, blossomSlots) {
      const approxLen = Math.hypot(p1.x - p0.x, p1.y - p0.y)
        + Math.hypot(p2.x - p1.x, p2.y - p1.y)
        + Math.hypot(p3.x - p2.x, p3.y - p2.y);
      const steps = Math.max(24, Math.ceil(approxLen * 2.2));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const pt = cubicBezier(p0, p1, p2, p3, t);
        // Subtle gnarled elbow thickening
        const knuckle = Math.sin(t * Math.PI * 3) * 0.22 * (1 - t);
        const radius = Math.max(0.55, lerp(rStart, rEnd, Math.pow(t, 0.85)) + knuckle);
        stampWood(pt.x, pt.y, radius);
      }

      // Anchor blossoms directly onto explicit positions along the limb/twig
      for (let i = 0; i < blossomSlots.length; i++) {
        const slot = blossomSlots[i];
        const pt = cubicBezier(p0, p1, p2, p3, slot.t);
        plannedBlossoms.push({
          x: pt.x + (slot.ox || 0),
          y: pt.y + (slot.oy || 0),
          kind: slot.kind,
          flip: slot.flip || false
        });
      }
    }

    // 1. Primary gnarled plum bough sweeping in from right edge (cleanly below PFP pill)
    traceBezierBranch(
      { x: W + 3, y: H * 0.165 },
      { x: W * 0.92, y: H * 0.155 },
      { x: W * 0.85, y: H * 0.225 },
      { x: W * 0.755, y: H * 0.235 },
      4.4,
      1.1,
      [
        { t: 0.42, ox: -1, oy: -4, kind: 2, flip: false },
        { t: 0.64, ox: 2, oy: 3, kind: 3, flip: true },
        { t: 0.82, ox: -2, oy: -3, kind: 3, flip: false },
        { t: 0.94, ox: -2, oy: 2, kind: 2, flip: true },
        { t: 1.00, ox: -2, oy: -1, kind: 1, flip: false }
      ]
    );

    // 2. Graceful upper-reaching bough arching toward the top-right sky
    traceBezierBranch(
      { x: W * 0.885, y: H * 0.175 },
      { x: W * 0.855, y: H * 0.12 },
      { x: W * 0.805, y: H * 0.085 },
      { x: W * 0.745, y: H * 0.092 },
      2.3,
      0.65,
      [
        { t: 0.36, ox: -2, oy: -3, kind: 2, flip: true },
        { t: 0.58, ox: 2, oy: -3, kind: 3, flip: false },
        { t: 0.78, ox: -2, oy: 2, kind: 2, flip: false },
        { t: 0.92, ox: -1, oy: -2, kind: 1, flip: true },
        { t: 1.00, ox: -2, oy: 0, kind: 0, flip: false }
      ]
    );

    // 3. Lower weeping plum limb dipping gently along the right frame
    traceBezierBranch(
      { x: W * 0.94, y: H * 0.175 },
      { x: W * 0.915, y: H * 0.255 },
      { x: W * 0.875, y: H * 0.305 },
      { x: W * 0.825, y: H * 0.345 },
      2.4,
      0.65,
      [
        { t: 0.34, ox: -3, oy: 2, kind: 2, flip: false },
        { t: 0.56, ox: 2, oy: 3, kind: 3, flip: true },
        { t: 0.76, ox: -3, oy: -2, kind: 2, flip: false },
        { t: 0.90, ox: 1, oy: 2, kind: 1, flip: false },
        { t: 1.00, ox: -2, oy: 1, kind: 0, flip: true }
      ]
    );

    // 4. Delicate fine inner twig reaching toward the fireworks
    traceBezierBranch(
      { x: W * 0.815, y: H * 0.22 },
      { x: W * 0.775, y: H * 0.185 },
      { x: W * 0.735, y: H * 0.17 },
      { x: W * 0.698, y: H * 0.185 },
      1.3,
      0.55,
      [
        { t: 0.35, ox: 0, oy: -3, kind: 1, flip: true },
        { t: 0.65, ox: -1, oy: 3, kind: 2, flip: false },
        { t: 0.88, ox: -1, oy: -2, kind: 1, flip: false },
        { t: 1.00, ox: -2, oy: 0, kind: 0, flip: true }
      ]
    );

    // 5. Small secondary twig off lower limb
    traceBezierBranch(
      { x: W * 0.895, y: H * 0.265 },
      { x: W * 0.935, y: H * 0.295 },
      { x: W * 0.96, y: H * 0.325 },
      { x: W * 0.975, y: H * 0.36 },
      1.3,
      0.55,
      [
        { t: 0.48, ox: -2, oy: 2, kind: 2, flip: true },
        { t: 0.82, ox: 1, oy: 1, kind: 1, flip: false },
        { t: 1.00, ox: 0, oy: 2, kind: 0, flip: false }
      ]
    );

    // Smooth continuous snow pillows resting on upward-facing thicker boughs
    const xStart = Math.max(1, Math.floor(W * 0.68));
    const yEnd = Math.min(H - 1, Math.floor(H * 0.42));
    for (let x = xStart; x < W; x++) {
      for (let y = 2; y < yEnd; y++) {
        const idx = y * W + x;
        if (!thickMask[idx]) continue;
        if (barkMask[(y - 1) * W + x]) continue;
        // Require horizontal support so snow drapes naturally on flatter top ledges, not vertical walls
        const leftSup = x > 0 && barkMask[idx - 1];
        const rightSup = x < W - 1 && barkMask[idx + 1];
        if (!leftSup && !rightSup) continue;

        pPx(targetCtx, x, y - 1, "#c8ddf7");
        if (leftSup && rightSup && !barkMask[(y - 2) * W + x]) {
          pPx(targetCtx, x, y - 2, "#f0f7ff");
        }
      }
    }

    // Paint blossoms from smallest/backmost to largest/hero so layering feels lush and crisp
    plannedBlossoms.sort(function (a, b) {
      return a.kind - b.kind;
    });

    for (let i = 0; i < plannedBlossoms.length; i++) {
      const b = plannedBlossoms[i];
      drawPlumBlossom(targetCtx, b.x, b.y, b.kind, b.flip);
      if (b.kind >= 2) {
        blossomAnchors.push({
          x: Math.round(b.x),
          y: Math.round(b.y),
          phase: rng() * Math.PI * 2
        });
      }
      // Subtle companion bud tucked right beside hero blooms
      if (b.kind === 3 && rng() > 0.35) {
        const ox = b.flip ? -4 : 4;
        const oy = rng() > 0.5 ? -2 : 2;
        drawPlumBlossom(targetCtx, b.x + ox, b.y + oy, 0, !b.flip);
      }
    }
  }

  // Build true vertically mirrored fjord lake reflection buffer (mountains + moon + sky + torii + cliff)
  function buildWaterReflectionBuffer() {
    const wH = H - waterY;
    reflCanvas.width = W + REFL_PAD * 2;
    reflCanvas.height = wH;
    reflCtx.imageSmoothingEnabled = false;

    const srcImg = bgCtx.getImageData(0, 0, W, waterY);
    const src = srcImg.data;
    const dstImg = reflCtx.createImageData(W + REFL_PAD * 2, wH);
    const dst = dstImg.data;
    const dstW = W + REFL_PAD * 2;

    for (let dy = 0; dy < wH; dy++) {
      const depthNorm = dy / Math.max(1, wH - 1);
      // Perspective-compressed vertical mirror above waterY
      const srcY = clamp(Math.floor(waterY - 1 - dy * 1.18), 0, waterY - 1);
      // Darker deep-fjord tint increasing toward bottom of viewport
      const tintR = lerp(8, 2, depthNorm);
      const tintG = lerp(22, 7, depthNorm);
      const tintB = lerp(52, 18, depthNorm);
      // Subtle scanline wave trough shading every 3rd-4th pixel row
      const trough = (dy % 3 === 1) ? 0.84 : 1.0;
      const reflStrength = (0.62 - depthNorm * 0.24) * trough;

      for (let rx = 0; rx < dstW; rx++) {
        const sx = clamp(rx - REFL_PAD, 0, W - 1);
        const sOff = (srcY * W + sx) * 4;
        const sr = src[sOff];
        const sg = src[sOff + 1];
        const sb = src[sOff + 2];

        // Preserve vibrant vermilion/gold highlights slightly brighter in the glassy reflection
        const warmth = Math.max(0, (sr - sb) / 255);
        const boost = 1 + warmth * 0.25;

        const r = clamp(Math.round(lerp(tintR, sr * boost, reflStrength)), 0, 255);
        const g = clamp(Math.round(lerp(tintG, sg * boost, reflStrength)), 0, 255);
        const b = clamp(Math.round(lerp(tintB, sb, reflStrength)), 0, 255);

        const dOff = (dy * dstW + rx) * 4;
        dst[dOff] = r;
        dst[dOff + 1] = g;
        dst[dOff + 2] = b;
        dst[dOff + 3] = 255;
      }
    }

    reflCtx.putImageData(dstImg, 0, 0);

    // Paint initial static water into bgCanvas as fallback + crisp shoreline ice glint
    bgCtx.drawImage(reflCanvas, REFL_PAD, 0, W, wH, 0, waterY, W, wH);
    for (let x = 0; x < W; x++) {
      const isShore = shoreMask[x] === 1;
      pPx(bgCtx, x, waterY, isShore ? "#6b93c9" : "#2b4d85");
    }
  }

  function initEntities() {
    const rng = createRng(4042027);

    // 1. Crisp night-sky starfield (clear of moon halo & mountain silhouettes)
    stars = [];
    const starCols = ["#ffffff", "#dceeff", "#b7dcff", "#efe0ff", "#fff0c9"];
    const starCount = Math.floor((W * waterY) / 420);
    for (let i = 0; i < starCount; i++) {
      const sx = Math.floor(rng() * W);
      const sy = Math.floor(rng() * (waterY - 14));
      if (sy >= ridgeFar[sx] - 3) continue;
      if (Math.hypot(sx - moonX, sy - moonY) < moonR + 7) continue;
      if (skyMask && !skyMask[sy * W + sx]) continue;
      stars.push({
        x: sx,
        y: sy,
        color: starCols[Math.floor(rng() * starCols.length)],
        phase: rng() * Math.PI * 2,
        speed: 0.6 + rng() * 1.8,
        cross: rng() > 0.90,
        baseAlpha: 0.35 + rng() * 0.55
      });
    }

    // 2. Slow drifting pixel-art night clouds catching moonlight
    clouds = [
      { x: W * 0.14, y: Math.floor(H * 0.14), w: 54, h: 6, vx: 0.55 },
      { x: W * 0.48, y: Math.floor(H * 0.19), w: 68, h: 7, vx: 0.42 },
      { x: W * 0.78, y: Math.floor(H * 0.27), w: 48, h: 5, vx: 0.36 }
    ];

    // 3. Crisp 3-depth falling pixel snow
    snowFar = [];
    snowMid = [];
    snowFore = [];
    const farN = Math.max(26, Math.floor(W * 0.08));
    const midN = Math.max(22, Math.floor(W * 0.065));
    const foreN = Math.max(12, Math.floor(W * 0.036));

    for (let i = 0; i < farN; i++) {
      snowFar.push({
        x: rng() * W,
        y: rng() * H,
        vy: 4.5 + rng() * 3.5,
        vx: -1.4 - rng() * 1.1,
        phase: rng() * Math.PI * 2,
        sway: 0.8 + rng() * 1.0
      });
    }
    for (let i = 0; i < midN; i++) {
      snowMid.push({
        x: rng() * W,
        y: rng() * H,
        vy: 9.0 + rng() * 5.0,
        vx: -2.8 - rng() * 1.6,
        phase: rng() * Math.PI * 2,
        sway: 1.5 + rng() * 1.5
      });
    }
    for (let i = 0; i < foreN; i++) {
      snowFore.push({
        x: rng() * W,
        y: rng() * H,
        vy: 15.5 + rng() * 6.5,
        vx: -4.4 - rng() * 2.0,
        phase: rng() * Math.PI * 2,
        sway: 2.2 + rng() * 1.8,
        big: rng() > 0.65
      });
    }

    // 4. Drifting crimson plum petals shedding gently from the upper-right bough
    petals = [];
    const petalCount = clamp(Math.round(W / 28), 11, 18);
    for (let i = 0; i < petalCount; i++) {
      petals.push({
        x: rng() * W,
        y: rng() * H,
        vx: -8 - rng() * 7.5,
        vy: 4.5 + rng() * 4.5,
        phase: rng() * Math.PI * 2,
        freq: 1.6 + rng() * 1.6,
        tint: rng() > 0.45 ? "#ff5e52" : rng() > 0.2 ? "#d6292d" : "#ffb3aa"
      });
    }

    // 5. Delicate spirit butterflies orbiting the torii shrine & plum blossoms
    butterflies = [];
    const bSpecs = [
      { nx: 0.11, ny: 0.50, ax: 14, ay: 8, sx: 0.36, sy: 0.58, tint: 0 },
      { nx: 0.20, ny: 0.45, ax: 16, ay: 9, sx: 0.30, sy: 0.52, tint: 1 },
      { nx: 0.26, ny: 0.58, ax: 13, ay: 7, sx: 0.42, sy: 0.66, tint: 2 },
      { nx: 0.08, ny: 0.60, ax: 10, ay: 6, sx: 0.34, sy: 0.60, tint: 1 },
      { nx: 0.74, ny: 0.34, ax: 16, ay: 10, sx: 0.28, sy: 0.48, tint: 0 },
      { nx: 0.85, ny: 0.43, ax: 14, ay: 8, sx: 0.33, sy: 0.54, tint: 2 }
    ];
    for (let i = 0; i < bSpecs.length; i++) {
      const sp = bSpecs[i];
      butterflies.push({
        baseX: W * sp.nx,
        baseY: H * sp.ny,
        ampX: sp.ax,
        ampY: sp.ay,
        speedX: sp.sx,
        speedY: sp.sy,
        phase: rng() * Math.PI * 2,
        flapRate: 4.8 + rng() * 1.6,
        tint: sp.tint,
        lastX: W * sp.nx
      });
    }

    // 6. Rising warm embers from the two stone lanterns
    embers = [];
    for (let i = 0; i < 12; i++) {
      const idx = i % lanterns.length;
      const l = lanterns[idx];
      embers.push({
        lanternIdx: idx,
        x: l.coreX + (rng() - 0.5) * 3,
        y: l.coreY - rng() * (H * 0.24),
        vy: 5.5 + rng() * 5.0,
        phase: rng() * Math.PI * 2
      });
    }

    spiritMotes = [];
  }

  // Launch a clean ascending firework rocket
  function launchRocket(targetX, targetY, forcedStyle) {
    const tx = clamp(Math.floor(targetX), 24, W - 24);
    const ty = clamp(Math.floor(targetY), 16, Math.floor(waterY * 0.64));
    const startX = clamp(tx + (Math.random() - 0.5) * 20, 20, W - 20);
    const startY = waterY - 2;
    const distY = Math.max(24, startY - ty);
    const dur = 0.48 + (distY / Math.max(1, waterY)) * 0.36;

    const styles = ["chrysanthemum", "willow", "ring", "peony"];
    let style = forcedStyle;
    if (!style) {
      style = styles[burstCycle % styles.length];
      burstCycle++;
    }

    rockets.push({
      x: startX,
      y: startY,
      startX: startX,
      startY: startY,
      ctrlX: (startX + tx) * 0.5 + (Math.random() - 0.5) * 14,
      tx: tx,
      ty: ty,
      t: 0,
      dur: dur,
      style: style,
      trail: []
    });
  }

  // High-craft firework burst archetypes
  function spawnBurst(bx, by, style) {
    if (style === "chrysanthemum") {
      // Classic Lantern Rite crimson + gold (or cyan + mint) double-shell chrysanthemum
      const pair = Math.random() > 0.42
        ? [FW_PALETTES.crimson, FW_PALETTES.gold]
        : [FW_PALETTES.cyan, FW_PALETTES.mint];
      const outerPal = pair[0];
      const innerPal = pair[1];
      const rays = 32;
      const speed = 34 + Math.random() * 10;

      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.05;
        const sp = speed * (0.92 + Math.random() * 0.14);
        sparks.push({
          x: bx, y: by,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0, maxLife: 1.55 + Math.random() * 0.3,
          drag: 0.935, gravity: 10.5, pal: outerPal,
          history: [], maxHist: 7, twinkle: i % 3 === 0, brocade: false
        });
      }
      const innerRays = 16;
      for (let i = 0; i < innerRays; i++) {
        const a = (i / innerRays) * Math.PI * 2 + 0.1;
        const sp = speed * 0.48;
        sparks.push({
          x: bx, y: by,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0, maxLife: 1.15 + Math.random() * 0.2,
          drag: 0.93, gravity: 8.5, pal: innerPal,
          history: [], maxHist: 4, twinkle: true, brocade: false
        });
      }
      flashes.push({
        x: bx, y: by, life: 0, maxLife: 0.72,
        maxR: 38, rgb: outerPal.rgb, coreHex: outerPal.core
      });
    } else if (style === "willow") {
      // Languid weeping golden kamuro willow with glittering brocade tips
      const pal = FW_PALETTES.gold;
      const rays = 26;
      const speed = 28 + Math.random() * 8;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.11;
        const sp = speed * (0.76 + Math.random() * 0.34);
        sparks.push({
          x: bx, y: by,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 4.5,
          life: 0, maxLife: 2.15 + Math.random() * 0.45,
          drag: 0.915, gravity: 17.5, pal: pal,
          history: [], maxHist: 10, twinkle: true, brocade: true
        });
      }
      flashes.push({
        x: bx, y: by, life: 0, maxLife: 0.68,
        maxR: 34, rgb: pal.rgb, coreHex: pal.core
      });
    } else if (style === "ring") {
      // Perspective-tilted double ring (lilac + mint or cyan + lilac)
      const outer = Math.random() > 0.5 ? FW_PALETTES.lilac : FW_PALETTES.cyan;
      const inner = outer === FW_PALETTES.lilac ? FW_PALETTES.mint : FW_PALETTES.lilac;
      const tilt = (Math.random() - 0.5) * 0.75;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const squash = 0.58 + Math.random() * 0.18;
      const rOut = 32 + Math.random() * 7;
      const rIn = rOut * 0.52;

      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const lx = Math.cos(a) * rOut;
        const ly = Math.sin(a) * rOut * squash;
        sparks.push({
          x: bx, y: by,
          vx: lx * cosT - ly * sinT,
          vy: lx * sinT + ly * cosT,
          life: 0, maxLife: 1.5 + Math.random() * 0.22,
          drag: 0.935, gravity: 7.5, pal: outer,
          history: [], maxHist: 5, twinkle: i % 2 === 0, brocade: false
        });
      }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.15;
        const lx = Math.cos(a) * rIn;
        const ly = Math.sin(a) * rIn * squash;
        sparks.push({
          x: bx, y: by,
          vx: lx * cosT - ly * sinT,
          vy: lx * sinT + ly * cosT,
          life: 0, maxLife: 1.25 + Math.random() * 0.2,
          drag: 0.93, gravity: 6.5, pal: inner,
          history: [], maxHist: 4, twinkle: true, brocade: false
        });
      }
      flashes.push({
        x: bx, y: by, life: 0, maxLife: 0.65,
        maxR: 34, rgb: outer.rgb, coreHex: outer.core
      });
    } else {
      // Prismatic Lantern Peony: vivid dual-tone radial bloom
      const outer = FW_PALETTES.cyan;
      const accent = Math.random() > 0.5 ? FW_PALETTES.crimson : FW_PALETTES.gold;
      const arms = 18;
      for (let i = 0; i < arms; i++) {
        const a = (i / arms) * Math.PI * 2 + (Math.random() - 0.5) * 0.06;
        const sp = 35 + Math.random() * 9;
        sparks.push({
          x: bx, y: by,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0, maxLife: 1.4 + Math.random() * 0.25,
          drag: 0.932, gravity: 10.0, pal: outer,
          history: [], maxHist: 8, twinkle: false, brocade: false
        });
        sparks.push({
          x: bx, y: by,
          vx: Math.cos(a + 0.17) * sp * 0.64,
          vy: Math.sin(a + 0.17) * sp * 0.64,
          life: 0, maxLife: 1.25 + Math.random() * 0.25,
          drag: 0.928, gravity: 11.5, pal: accent,
          history: [], maxHist: 5, twinkle: true, brocade: false
        });
      }
      flashes.push({
        x: bx, y: by, life: 0, maxLife: 0.7,
        maxR: 36, rgb: outer.rgb, coreHex: outer.core
      });
    }
  }

  // Tasteful opening frame: 1 hero blooming chrysanthemum, 1 delicate golden willow, 1 rising rocket
  function seedOpeningFireworks() {
    rockets = [];
    sparks = [];
    flashes = [];
    spawnBurst(Math.floor(W * 0.50), Math.floor(H * 0.25), "chrysanthemum");
    for (let step = 0; step < 5; step++) {
      updateSimulation(0.05);
    }
    spawnBurst(Math.floor(W * 0.63), Math.floor(H * 0.20), "willow");
    for (let step = 0; step < 4; step++) {
      updateSimulation(0.05);
    }
    launchRocket(W * 0.43, H * 0.30, "ring");
  }

  function updateSimulation(dt) {
    simTime += dt;

    // Tasteful automatic show pacing in the central open fjord sky
    launchCooldown -= dt;
    if (launchCooldown <= 0) {
      if (sparks.length < 130 && rockets.length < 2) {
        const targetX = W * (0.37 + Math.random() * 0.31);
        const targetY = H * (0.14 + Math.random() * 0.24);
        launchRocket(targetX, targetY);
        if (Math.random() > 0.72) {
          const pairX = clamp(targetX + (Math.random() > 0.5 ? 36 : -36), W * 0.34, W * 0.70);
          const pairY = clamp(targetY + (Math.random() - 0.5) * 16, 18, waterY * 0.56);
          launchRocket(pairX, pairY);
        }
      }
      launchCooldown = 2.0 + Math.random() * 1.5;
    }

    // Slow drifting clouds
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.x += c.vx * dt;
      if (c.x - c.w > W + 10) c.x = -c.w - 10;
    }

    // Rockets on graceful quadratic curves
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.t += dt;
      const p = clamp(r.t / r.dur, 0, 1);
      const ease = 1 - Math.pow(1 - p, 2.1);
      const u = 1 - ease;
      r.x = u * u * r.startX + 2 * u * ease * r.ctrlX + ease * ease * r.tx;
      r.y = lerp(r.startY, r.ty, ease);
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 7) r.trail.shift();
      if (p >= 1) {
        spawnBurst(r.tx, r.ty, r.style);
        rockets.splice(i, 1);
      }
    }

    // Ballistic firework sparks
    const stepDrag = dt * 20;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      sp.history.push({ x: sp.x, y: sp.y });
      if (sp.history.length > sp.maxHist) sp.history.shift();
      const damp = Math.pow(sp.drag, stepDrag);
      sp.vx *= damp;
      sp.vy *= damp;
      sp.vy += sp.gravity * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
    }

    // Burst light flashes
    for (let i = flashes.length - 1; i >= 0; i--) {
      const fl = flashes[i];
      fl.life += dt;
      if (fl.life >= fl.maxLife) {
        flashes.splice(i, 1);
      }
    }

    // 3-depth falling pixel snow
    function updateSnowList(list, freq) {
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        f.y += f.vy * dt;
        f.x += (f.vx + Math.sin(simTime * freq + f.phase) * f.sway) * dt;
        if (f.y >= H) {
          f.y -= H;
          f.x = Math.random() * W;
        }
        if (f.x < 0) f.x += W;
        else if (f.x >= W) f.x -= W;
      }
    }
    updateSnowList(snowFar, 0.8);
    updateSnowList(snowMid, 1.15);
    updateSnowList(snowFore, 1.45);

    // Drifting plum petals
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      p.x += p.vx * dt;
      p.y += (p.vy + Math.sin(simTime * p.freq + p.phase) * 3.2) * dt;
      if (p.x < -3 || p.y >= H + 2) {
        if (blossomAnchors.length > 0 && Math.random() > 0.35) {
          const src = blossomAnchors[Math.floor(Math.random() * blossomAnchors.length)];
          p.x = src.x + (Math.random() - 0.5) * 4;
          p.y = src.y + (Math.random() - 0.5) * 4;
        } else {
          p.x = W * (0.72 + Math.random() * 0.28);
          p.y = Math.random() * (H * 0.32);
        }
      }
    }

    // Rising lantern embers
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      const l = lanterns[e.lanternIdx];
      e.y -= e.vy * dt;
      e.x += Math.sin(simTime * 2.0 + e.phase) * 3.8 * dt;
      if (l.coreY - e.y > H * 0.28 || e.y < 2) {
        e.x = l.coreX + Math.sin(simTime * 4.2 + i) * 2.5;
        e.y = l.coreY - 2;
      }
    }

    // Fading spirit butterfly dust motes
    for (let i = spiritMotes.length - 1; i >= 0; i--) {
      const m = spiritMotes[i];
      m.life -= dt;
      m.y -= 2.2 * dt;
      if (m.life <= 0) spiritMotes.splice(i, 1);
    }
  }

  // Soft pixel-art drifting clouds with moonlit undersides (masked to sky only)
  function drawClouds(targetCtx) {
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const cx = Math.floor(c.x);
      const cy = Math.floor(c.y);
      const hw = Math.floor(c.w / 2);
      const hh = Math.floor(c.h / 2);

      for (let dy = -hh; dy <= hh; dy++) {
        const py = cy + dy;
        if (py < 2 || py >= waterY - 24) continue;
        const yNorm = Math.abs(dy) / Math.max(1, hh);
        const span = Math.floor(hw * Math.sqrt(Math.max(0, 1 - yNorm * yNorm * 0.85)));
        for (let dx = -span; dx <= span; dx++) {
          const px = cx + dx;
          if (px < 0 || px >= W) continue;
          if (skyMask && !skyMask[py * W + px]) continue;
          if (Math.hypot(px - moonX, py - moonY) < moonR + 2) continue;

          // Edge feathering with Bayer dither
          const edgeDist = 1 - Math.abs(dx) / Math.max(1, span);
          if (edgeDist < 0.28 && edgeDist * 3.5 < bayer(px, py)) continue;

          // Catch moon glow on lower/moon-facing cloud rim
          const dMoon = Math.hypot(px - moonX, py - moonY);
          const moonCatch = clamp(1 - dMoon / (moonR * 6.5), 0, 1);
          if (dy === hh && moonCatch > 0.12) {
            drawAlphaPx(targetCtx, px, py, "#7aa1d6", 0.24 + moonCatch * 0.34, 1);
          } else if (dy >= 0) {
            drawAlphaPx(targetCtx, px, py, "#1b3363", 0.28 + moonCatch * 0.16, 1);
          } else {
            drawAlphaPx(targetCtx, px, py, "#0b1736", 0.26, 1);
          }
        }
      }
    }
  }

  function drawStars(targetCtx) {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw = 0.5 + 0.5 * Math.sin(simTime * s.speed + s.phase);
      const alpha = s.baseAlpha * (0.42 + tw * 0.58);
      drawAlphaPx(targetCtx, s.x, s.y, s.color, alpha, 1);
      if (s.cross && tw > 0.76) {
        const armA = (tw - 0.76) * 2.2;
        drawAlphaPx(targetCtx, s.x - 1, s.y, s.color, armA, 1);
        drawAlphaPx(targetCtx, s.x + 1, s.y, s.color, armA, 1);
        drawAlphaPx(targetCtx, s.x, s.y - 1, s.color, armA, 1);
        drawAlphaPx(targetCtx, s.x, s.y + 1, s.color, armA, 1);
      }
    }
  }

  // Gently fluttering sacred white paper streamers (shide) hanging from the torii shimenawa
  function drawShide(targetCtx) {
    for (let i = 0; i < shideAnchors.length; i++) {
      const a = shideAnchors[i];
      const sway = Math.round(Math.sin(simTime * 2.2 + a.phase) * 0.75);
      pPx(targetCtx, a.x, a.y, "#eef5ff");
      pPx(targetCtx, a.x + sway, a.y + 1, "#d0e2fa");
      pPx(targetCtx, a.x + sway + (sway === 0 ? 1 : 0), a.y + 2, "#a9c2e6");
    }
  }

  // Subtle Bayer-dithered sky glow + dynamic rim lighting on mountain snow crests & Torii gate
  function drawFireworkLighting(targetCtx) {
    if (flashes.length === 0) return;

    // 1. Atmospheric radial sky glow behind sparks
    for (let i = 0; i < flashes.length; i++) {
      const fl = flashes[i];
      const p = fl.life / fl.maxLife;
      const strength = Math.pow(1 - p, 1.55);
      if (strength < 0.04) continue;

      const curR = Math.round(fl.maxR * (0.45 + 0.55 * Math.sqrt(p)));
      const curR2 = curR * curR;
      const innerR2 = curR2 * 0.1764;
      const colSoft = rgbaStr(fl.rgb[0], fl.rgb[1], fl.rgb[2], strength * 0.17);
      const colInner = rgbaStr(fl.rgb[0], fl.rgb[1], fl.rgb[2], strength * 0.28);

      // Batch inner & soft glow pixels into just 2 draw calls instead of thousands
      const innerPts = [];
      const softPts = [];
      for (let dy = -curR; dy <= curR; dy += 2) {
        const py = Math.floor(fl.y + dy);
        if (py < 0 || py >= waterY) continue;
        const dy2 = dy * dy;
        const rowOff = py * W;
        for (let dx = -curR; dx <= curR; dx += 2) {
          const d2 = dx * dx + dy2;
          if (d2 >= curR2) continue;
          const px = Math.floor(fl.x + dx);
          if (px < 0 || px >= W) continue;
          if (skyMask && !skyMask[rowOff + px]) continue;
          const dist = Math.sqrt(d2) / curR;
          if ((1 - dist) * strength * 1.1 > bayer(px >> 1, py >> 1)) {
            (d2 < innerR2 ? innerPts : softPts).push(px, py);
          }
        }
      }
      if (softPts.length) {
        targetCtx.fillStyle = colSoft;
        targetCtx.beginPath();
        for (let k = 0; k < softPts.length; k += 2) targetCtx.rect(softPts[k], softPts[k + 1], 2, 2);
        targetCtx.fill();
      }
      if (innerPts.length) {
        targetCtx.fillStyle = colInner;
        targetCtx.beginPath();
        for (let k = 0; k < innerPts.length; k += 2) targetCtx.rect(innerPts[k], innerPts[k + 1], 2, 2);
        targetCtx.fill();
      }

      // Crisp 4-point pixel detonation star on the first ~140ms of burst
      if (p < 0.22) {
        const starA = (1 - p / 0.22);
        const arm = Math.max(2, Math.round(6 * starA));
        const fx = Math.floor(fl.x);
        const fy = Math.floor(fl.y);
        drawAlphaRect(targetCtx, fx - arm, fy, arm * 2 + 1, 1, fl.coreHex, starA * 0.9);
        drawAlphaRect(targetCtx, fx, fy - arm, 1, arm * 2 + 1, fl.coreHex, starA * 0.9);
        drawAlphaRect(targetCtx, fx - 1, fy - 1, 3, 3, "#ffffff", starA);
      }
    }

    // 2. Dynamic colored rim-light kissing the mountain ridges, cliff snow & Torii edges
    const lead = flashes[flashes.length - 1];
    const leadStr = Math.pow(1 - lead.life / lead.maxLife, 1.4);
    if (leadStr > 0.08 && rimPixels.length > 0) {
      const col = rgbStr(lead.rgb[0], lead.rgb[1], lead.rgb[2]);
      const maxDist = W * 0.65;
      const maxDist2 = maxDist * maxDist;
      for (let i = 0; i < rimPixels.length; i++) {
        const rp = rimPixels[i];
        const dx = lead.x - rp.x;
        // Only illuminate edges facing toward the firework burst
        if (dx * rp.side < -12) continue;
        const dy = lead.y - rp.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > maxDist2) continue;
        const a = (1 - Math.sqrt(d2) / maxDist) * leadStr * rp.w * 0.42;
        if (a > 0.04) {
          drawAlphaPx(targetCtx, rp.x, rp.y, col, a, 1);
        }
      }
    }
  }

  // Draw crisp ascending rockets and pixel-connected ballistic spark arcs
  function drawFireworkParticles(targetCtx) {
    // Ascending rockets
    for (let i = 0; i < rockets.length; i++) {
      const r = rockets[i];
      for (let j = 0; j < r.trail.length; j++) {
        const pt = r.trail[j];
        if (pt.y >= waterY) continue;
        const frac = (j + 1) / r.trail.length;
        drawAlphaPx(targetCtx, pt.x, pt.y, frac > 0.55 ? "#ffd466" : "#e58932", frac * 0.8, 1);
      }
      if (r.y < waterY) {
        drawAlphaPx(targetCtx, r.x, r.y, "#fffbe3", 1, 1);
      }
    }

    // Active sparks with clean pixel-stepped trails (no broken dotted streaks!)
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const progress = sp.life / sp.maxLife;
      const fade = 1 - progress;
      const histLen = sp.history.length;

      for (let j = 0; j < histLen; j++) {
        const pt = sp.history[j];
        if (pt.y >= waterY) continue;
        const hFrac = (j + 1) / histLen;
        let col = sp.pal.dim;
        if (hFrac > 0.72) col = sp.pal.main;
        else if (hFrac > 0.34) col = sp.pal.mid;
        const a = hFrac * fade * (sp.brocade ? 0.78 : 0.68);
        drawAlphaPx(targetCtx, pt.x, pt.y, col, a, 1);

        // Interpolate 1 midpoint pixel when velocity jumps > 1.4px so arcs look silky and solid
        if (j > 0) {
          const prev = sp.history[j - 1];
          if (Math.abs(pt.x - prev.x) + Math.abs(pt.y - prev.y) > 1.6) {
            const mx = (pt.x + prev.x) * 0.5;
            const my = (pt.y + prev.y) * 0.5;
            if (my < waterY) {
              drawAlphaPx(targetCtx, mx, my, col, a * 0.85, 1);
            }
          }
        }
      }

      if (sp.y >= waterY) continue;
      // Crisp late-life brocade/twinkle strobe
      if (sp.twinkle && progress > 0.52 && Math.sin(simTime * 26 + i * 2.1) < -0.1) continue;

      let headCol = sp.pal.main;
      if (progress < 0.16) headCol = sp.pal.core;
      else if (progress > 0.86) headCol = sp.pal.dim;
      else if (progress > 0.68) headCol = sp.pal.mid;
      if (sp.brocade && progress > 0.6 && Math.sin(simTime * 34 + i * 3.7) > 0.72) {
        headCol = "#fffbe3";
      }

      drawAlphaPx(targetCtx, sp.x, sp.y, headCol, clamp(fade * 1.4, 0, 1), 1);
    }
  }

  // Animated scanline-rippled glassy fjord lake + moon column + lantern shimmer + live firework reflections
  function drawGlassFjordWater(targetCtx) {
    const wH = H - waterY;

    // 1. Live horizontal wave-displaced 2px strips of the mirrored landscape (halves drawImage calls)
    for (let dy = 0; dy < wH; dy += 2) {
      const depthNorm = dy / Math.max(1, wH - 1);
      const waveAmp = 0.6 + depthNorm * 2.4;
      const shift = Math.round(
        Math.sin(simTime * 1.9 + dy * 0.48) * waveAmp
        + Math.sin(simTime * 0.9 - dy * 0.22) * (waveAmp * 0.45)
      );
      const sx = clamp(REFL_PAD + shift, 0, REFL_PAD * 2);
      const stripH = Math.min(2, wH - dy);
      targetCtx.drawImage(reflCanvas, sx, dy, W, stripH, 0, waterY + dy, W, stripH);
    }

    // 2. Crisp shoreline ice edge & dark water-contact undercut (batched into 3 draw calls total)
    targetCtx.fillStyle = "#2e528c";
    targetCtx.fillRect(0, waterY, W, 1);
    targetCtx.fillStyle = "#7ea5d9";
    targetCtx.beginPath();
    for (let x = 0; x < W; x++) {
      if (shoreMask[x]) targetCtx.rect(x, waterY, 1, 1);
    }
    targetCtx.fill();
    if (wH > 2) {
      targetCtx.fillStyle = "#071024";
      targetCtx.beginPath();
      for (let x = 0; x < W; x++) {
        if (shoreMask[x]) targetCtx.rect(x, waterY + 1, 1, 1);
      }
      targetCtx.fill();
    }

    // 3. Shimmering animated moon pillar across the glassy fjord
    for (let dy = 2; dy < wH - 2; dy += 2) {
      const wy = waterY + dy;
      const depthNorm = dy / Math.max(1, wH);
      const wave = Math.sin(simTime * 2.3 + dy * 0.52) * (1.2 + depthNorm * 2.8);
      const span = Math.max(
        1,
        Math.floor(moonR * 0.92 * (1 - depthNorm * 0.42) + Math.sin(dy * 0.78 + simTime * 1.8) * 2.0)
      );
      const alpha = (1 - depthNorm * 0.72) * 0.36;
      drawAlphaRect(targetCtx, moonX + wave - span, wy, span * 2, 1, "#b8d6fa", alpha);
      if (dy % 4 === 0) {
        const coreSpan = Math.max(2, Math.floor(span * 0.85));
        drawAlphaRect(targetCtx, moonX + wave * 0.7 - Math.floor(coreSpan / 2), wy, coreSpan, 1, "#f2f8ff", alpha * 1.2);
      }
    }

    // 4. Shimmering amber reflections beneath the two stone lanterns
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      const flicker = 0.88 + 0.12 * Math.sin(simTime * 6.2 + l.phase);
      const maxLen = Math.min(wH - 2, Math.round(28 * l.scale));
      for (let dy = 2; dy < maxLen; dy += 2) {
        const wy = waterY + dy;
        const depthNorm = dy / maxLen;
        const wave = Math.round(Math.sin(simTime * 2.5 + dy * 0.65 + l.phase) * (1.2 + depthNorm * 1.5));
        const a = (1 - depthNorm) * 0.5 * flicker;
        const rw = dy < 8 ? 3 : 2;
        drawAlphaRect(targetCtx, l.x + wave - 1, wy, rw, 1, dy < 10 ? "#ffd466" : "#de7a26", a);
      }
    }

    // 5. Dynamic firework burst glow reflections bathing the fjord surface
    for (let i = 0; i < flashes.length; i++) {
      const fl = flashes[i];
      const p = fl.life / fl.maxLife;
      const strength = Math.pow(1 - p, 1.45);
      if (strength < 0.05) continue;

      const mirrorY = waterY + Math.floor((waterY - fl.y) * 0.56);
      const col = rgbStr(fl.rgb[0], fl.rgb[1], fl.rgb[2]);
      const radY = Math.min(wH - 2, Math.round(fl.maxR * 0.72));
      for (let dy = -radY; dy <= radY; dy += 2) {
        const wy = mirrorY + dy;
        if (wy <= waterY + 1 || wy >= H) continue;
        const vNorm = Math.abs(dy) / Math.max(1, radY);
        const span = Math.floor(fl.maxR * 0.95 * Math.sqrt(Math.max(0, 1 - vNorm * vNorm)));
        const wave = Math.sin(simTime * 3.1 + wy * 0.55) * 2.2;
        const a = (1 - vNorm) * strength * 0.24;
        if (span > 1 && a > 0.025) {
          drawAlphaRect(targetCtx, fl.x + wave - span, wy, span * 2, 1, col, a);
        }
      }
    }

    // 6. Active firework sparks reflected as crisp shimmering water streaks
    for (let i = 0; i < sparks.length; i++) {
      if (sparks.length > 110 && (i & 1) === 1) continue;
      const sp = sparks[i];
      if (sp.y >= waterY) continue;
      const ry = waterY + Math.floor((waterY - sp.y) * 0.52);
      if (ry <= waterY + 1 || ry >= H) continue;
      const depthNorm = (ry - waterY) / Math.max(1, wH);
      const ripple = Math.sin(simTime * 3.2 + ry * 0.62 + i * 0.25) * (1.2 + depthNorm * 2.6);
      const fade = (1 - sp.life / sp.maxLife) * (1 - depthNorm * 0.58);
      if (fade < 0.08) continue;
      const streakW = depthNorm > 0.45 ? 3 : 2;
      drawAlphaRect(targetCtx, sp.x + ripple - 1, ry, streakW, 1, sp.pal.main, fade * 0.52);
    }

    // 7. Ascending rocket reflections
    for (let i = 0; i < rockets.length; i++) {
      const r = rockets[i];
      if (r.y >= waterY) continue;
      const ry = waterY + Math.floor((waterY - r.y) * 0.48);
      if (ry > waterY + 1 && ry < H) {
        const ripple = Math.sin(simTime * 3.8 + ry * 0.7) * 1.3;
        drawAlphaRect(targetCtx, r.x + ripple, ry, 2, 1, "#ffd466", 0.44);
      }
    }

    // 8. Delicate ambient moonlight water-ripple glints
    for (let dy = 4; dy < wH - 2; dy += 5) {
      const wy = waterY + dy;
      const depthNorm = dy / Math.max(1, wH);
      const drift = Math.sin(simTime * 1.15 + dy * 0.7) * 4.5;
      const a = 0.08 + (1 - depthNorm) * 0.07;
      for (let rx = 18; rx < W - 18; rx += 46) {
        const xPos = Math.floor(rx + drift + ((dy * 17) % 23));
        if (xPos > 2 && xPos < W - 6) {
          drawAlphaRect(targetCtx, xPos, wy, 3 + (dy % 2), 1, "#79a8e0", a);
        }
      }
    }
  }

  // Coherent warm amber lantern light pools on snowdrifts + firebox glow + flickering flame
  function drawLanternGlows(targetCtx) {
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      const flicker = 0.9 + 0.1 * Math.sin(simTime * 5.8 + l.phase) * Math.sin(simTime * 11.4 + l.phase * 1.3);

      // 1. Warm elliptical light pool cast across the snowy cliff shelf
      const rx = Math.round(l.poolR * 1.35 * flicker);
      const ry = Math.round(l.poolR * 0.34 * flicker);
      const poolY = l.y + 1;
      for (let y = Math.max(0, poolY - ry); y < Math.min(waterY, poolY + ry); y++) {
        for (let x = Math.max(0, l.x - rx); x < Math.min(W, l.x + rx); x++) {
          if (y < outcropTop[x] - 1) continue;
          const d = Math.hypot((x - l.x) / rx, (y - poolY) / ry);
          if (d >= 1) continue;
          const intensity = (1 - d) * flicker;
          const th = bayer(x, y);
          if (intensity > 0.55 && intensity > th) {
            targetCtx.fillStyle = "rgba(255, 198, 96, 0.34)";
            targetCtx.fillRect(x, y, 1, 1);
          } else if (intensity * 0.84 > th) {
            targetCtx.fillStyle = "rgba(232, 126, 46, 0.20)";
            targetCtx.fillRect(x, y, 1, 1);
          }
        }
      }

      // 2. Soft Bayer-dithered amber air halo around firebox
      const hr = Math.round(11 * l.scale * flicker);
      for (let y = Math.max(0, l.coreY - hr); y < Math.min(waterY, l.coreY + hr); y++) {
        for (let x = Math.max(0, l.coreX - hr); x < Math.min(W, l.coreX + hr); x++) {
          const d = Math.hypot(x - l.coreX, y - l.coreY) / hr;
          if (d >= 1) continue;
          if ((1 - d) * 0.54 > bayer(x, y)) {
            targetCtx.fillStyle = d < 0.42 ? "rgba(255, 214, 110, 0.25)" : "rgba(238, 120, 44, 0.12)";
            targetCtx.fillRect(x, y, 1, 1);
          }
        }
      }

      // 3. Crisp glowing lantern firebox flame
      const cw = l.coreW;
      const ch = l.coreH;
      const fx = l.coreX - Math.floor(cw / 2);
      const fy = l.coreY - Math.floor(ch / 2);
      pRect(targetCtx, fx, fy, cw, ch, flicker > 0.92 ? "#ffd875" : "#f2a43c");
      pRect(targetCtx, l.coreX, fy + 1, 1, Math.max(1, ch - 1), "#fff9d6");
    }
  }

  function drawEmbers(targetCtx) {
    for (let i = 0; i < embers.length; i++) {
      const e = embers[i];
      const l = lanterns[e.lanternIdx];
      const rise = l.coreY - e.y;
      const a = clamp(1 - rise / (H * 0.28), 0, 1);
      if (a <= 0.08) continue;
      const col = a > 0.62 ? "#ffe38a" : a > 0.34 ? "#ff8838" : "#c9382b";
      drawAlphaPx(targetCtx, e.x, e.y, col, a * 0.85, 1);
    }
  }

  // Subtle moonlight/firework twinkle on hero plum blossom stamens
  function drawBlossomShimmer(targetCtx) {
    for (let i = 0; i < blossomAnchors.length; i++) {
      const g = blossomAnchors[i];
      const pulse = 0.5 + 0.5 * Math.sin(simTime * 1.5 + g.phase);
      if (pulse > 0.78) {
        drawAlphaPx(targetCtx, g.x, g.y, "#fff5cc", (pulse - 0.78) * 2.8, 1);
      }
    }
  }

  // Crisp 2-frame flapping Hu Tao spirit butterfly sprite with delicate aura
  function drawButterflySprite(targetCtx, bx, by, wingsUp, facing, tint) {
    const palettes = [
      { tip: "#e03528", wing: "#ff8c38", glow: "#ffd66e", core: "#fffbe0", aura: "rgba(255, 118, 52, 0.22)" },
      { tip: "#eb6e24", wing: "#ffc247", glow: "#ffe994", core: "#fffde6", aura: "rgba(255, 194, 71, 0.22)" },
      { tip: "#c92b2e", wing: "#ff6636", glow: "#ffbd59", core: "#fff6cc", aura: "rgba(230, 74, 48, 0.22)" }
    ];
    const pal = palettes[tint];

    // Tiny delicate 4-point warm aura (clean, never muddy)
    drawAlphaPx(targetCtx, bx - 2, by, pal.aura, 0.6, 1);
    drawAlphaPx(targetCtx, bx + 2, by, pal.aura, 0.6, 1);
    drawAlphaPx(targetCtx, bx, by - 2, pal.aura, 0.6, 1);
    drawAlphaPx(targetCtx, bx, by + 2, pal.aura, 0.6, 1);

    if (wingsUp) {
      // Frame 1: wings lifted upward in sleek V-silhouette
      pPx(targetCtx, bx - 2, by - 2, pal.tip);
      pPx(targetCtx, bx + 2, by - 2, pal.tip);
      pPx(targetCtx, bx - 1, by - 3, pal.tip);
      pPx(targetCtx, bx + 1, by - 3, pal.tip);

      pPx(targetCtx, bx - 1, by - 2, pal.wing);
      pPx(targetCtx, bx + 1, by - 2, pal.wing);
      pPx(targetCtx, bx - 1, by - 1, pal.glow);
      pPx(targetCtx, bx + 1, by - 1, pal.glow);
      // Lower hindwing hints
      pPx(targetCtx, bx - 1, by + 1, pal.wing);
      pPx(targetCtx, bx + 1, by + 1, pal.wing);
    } else {
      // Frame 2: graceful wide-spread wings
      pPx(targetCtx, bx - 3, by - 1, pal.tip);
      pPx(targetCtx, bx + 3, by - 1, pal.tip);
      pPx(targetCtx, bx - 2, by - 2, pal.tip);
      pPx(targetCtx, bx + 2, by - 2, pal.tip);
      pPx(targetCtx, bx - 2, by + 1, pal.tip);
      pPx(targetCtx, bx + 2, by + 1, pal.tip);

      pPx(targetCtx, bx - 2, by - 1, pal.wing);
      pPx(targetCtx, bx + 2, by - 1, pal.wing);
      pPx(targetCtx, bx - 2, by, pal.wing);
      pPx(targetCtx, bx + 2, by, pal.wing);

      pPx(targetCtx, bx - 1, by - 1, pal.glow);
      pPx(targetCtx, bx + 1, by - 1, pal.glow);
      pPx(targetCtx, bx - 1, by, pal.glow);
      pPx(targetCtx, bx + 1, by, pal.glow);
      pPx(targetCtx, bx - 1, by + 1, pal.wing);
      pPx(targetCtx, bx + 1, by + 1, pal.wing);
    }

    // Glowing head & body core tilted slightly toward flight direction
    pPx(targetCtx, bx, by - 1, pal.core);
    pPx(targetCtx, bx, by, pal.core);
    pPx(targetCtx, bx + facing, by - 1, pal.glow);
  }

  function drawButterflies(targetCtx) {
    // Delicate spirit dust motes
    for (let i = 0; i < spiritMotes.length; i++) {
      const m = spiritMotes[i];
      const a = clamp(m.life / m.maxLife, 0, 1);
      drawAlphaPx(targetCtx, m.x, m.y, a > 0.5 ? "#ffe085" : "#ff6b38", a * 0.68, 1);
    }

    for (let i = 0; i < butterflies.length; i++) {
      const b = butterflies[i];
      // Organic curved figure-8 flight path
      const bx = b.baseX + Math.sin(simTime * b.speedX + b.phase) * b.ampX;
      const by = b.baseY + Math.sin(simTime * b.speedY + b.phase * 1.5) * b.ampY
        + Math.sin(simTime * b.flapRate + b.phase) * 1.1;
      const facing = bx >= b.lastX ? 1 : -1;
      b.lastX = bx;

      const wingsUp = Math.sin(simTime * b.flapRate + b.phase) > 0;
      const rx = Math.round(bx);
      const ry = Math.round(by);

      if (Math.random() < 0.16 && spiritMotes.length < 36) {
        spiritMotes.push({ x: rx, y: ry + 1, life: 0.55, maxLife: 0.55 });
      }
      drawButterflySprite(targetCtx, rx, ry, wingsUp, facing, b.tint);
    }
  }

  // Tumbling vermilion & coral plum petals (2-frame orientation flip)
  function drawPetals(targetCtx) {
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      const flip = Math.sin(simTime * 3.4 + p.phase);
      pPx(targetCtx, x, y, p.tint);
      if (flip > 0.25) {
        pPx(targetCtx, x + 1, y, "#9e1e26");
      } else if (flip < -0.35) {
        pPx(targetCtx, x, y + 1, "#9e1e26");
      }
    }
  }

  // Crisp 3-depth falling winter snow
  function drawSnow(targetCtx) {
    for (let i = 0; i < snowFar.length; i++) {
      const f = snowFar[i];
      drawAlphaPx(targetCtx, f.x, f.y, "#8eaad4", 0.34, 1);
    }
    for (let i = 0; i < snowMid.length; i++) {
      const f = snowMid[i];
      drawAlphaPx(targetCtx, f.x, f.y, "#c9e0fa", 0.62, 1);
    }
    for (let i = 0; i < snowFore.length; i++) {
      const f = snowFore[i];
      if (f.big) {
        drawAlphaPx(targetCtx, f.x, f.y, "#eef6ff", 0.82, 1);
        drawAlphaPx(targetCtx, f.x + 1, f.y, "#b8d4f5", 0.45, 1);
        drawAlphaPx(targetCtx, f.x, f.y + 1, "#b8d4f5", 0.45, 1);
      } else {
        drawAlphaPx(targetCtx, f.x, f.y, "#eef6ff", 0.78, 1);
      }
    }
  }

  // Build static sky mask so clouds, stars, and firework sky glows never bleed over mountains/torii/plum
  function computeSkyMask() {
    skyMask = new Uint8Array(W * H);
    for (let x = 0; x < W; x++) {
      const topSolid = Math.min(ridgeFar[x], ridgeMid[x], outcropTop[x], rightSpit[x]);
      for (let y = 0; y < topSolid; y++) {
        skyMask[y * W + x] = 1;
      }
    }
  }

  function renderBackground() {
    bgCanvas.width = W;
    bgCanvas.height = H;
    bgCtx.imageSmoothingEnabled = false;

    fgCanvas.width = W;
    fgCanvas.height = H;
    fgCtx.imageSmoothingEnabled = false;
    fgCtx.clearRect(0, 0, W, H);

    buildTerrain();
    computeSkyMask();

    drawSkyAndMoon(bgCtx);
    drawMountainsAndShore(bgCtx);
    drawTorii(bgCtx);

    // Configure flanking stone lanterns anchored cleanly relative to Torii & cliff terrace
    const toriiScale = clamp(Math.min(W * 0.62, H) / 148, 1.05, 1.95);
    const lRightX = clamp(
      Math.max(Math.round(W * 0.256), toriiInfo.x + toriiInfo.colHalfSpan + Math.round(13 * toriiScale)),
      toriiInfo.x + toriiInfo.colHalfSpan + 8,
      Math.floor(W * 0.285)
    );
    const lLeftX = clamp(
      Math.min(Math.round(W * 0.062), toriiInfo.x - toriiInfo.colHalfSpan - Math.round(10 * toriiScale)),
      12,
      Math.max(14, toriiInfo.x - toriiInfo.colHalfSpan - 7)
    );
    lanterns = [
      {
        x: lRightX,
        y: outcropTop[clamp(lRightX, 0, W - 1)] + 2,
        scale: clamp(toriiScale * 0.78, 0.92, 1.42),
        phase: 0.4,
        poolR: Math.round(24 * toriiScale * 0.85)
      },
      {
        x: lLeftX,
        y: outcropTop[clamp(lLeftX, 0, W - 1)] + 2,
        scale: clamp(toriiScale * 0.70, 0.84, 1.30),
        phase: 2.3,
        poolR: Math.round(20 * toriiScale * 0.78)
      }
    ];

    for (let i = 0; i < lanterns.length; i++) {
      drawStoneLanternStatic(bgCtx, lanterns[i]);
    }

    // Mirror the complete landscape (sky, moon, mountains, torii, lanterns, cliff) into the fjord lake
    buildWaterReflectionBuffer();

    // Paint foreground gnarled plum branch onto transparent fgCanvas so fireworks burst behind it
    drawPlumBranch(fgCtx);
  }

  function drawFrame(dt) {
    if (dt > 0) {
      updateSimulation(dt);
    }

    ctx.globalAlpha = 1;
    ctx.drawImage(bgCanvas, 0, 0);
    drawClouds(ctx);
    drawStars(ctx);
    drawFireworkLighting(ctx);
    drawFireworkParticles(ctx);
    drawGlassFjordWater(ctx);
    drawShide(ctx);
    drawLanternGlows(ctx);
    drawEmbers(ctx);
    ctx.drawImage(fgCanvas, 0, 0);
    drawBlossomShimmer(ctx);
    drawButterflies(ctx);
    drawPetals(ctx);
    drawSnow(ctx);
    ctx.globalAlpha = 1;
  }

  function resize(force) {
    const targetH = window.innerHeight < 640 ? 210 : 250;
    const newPX = clamp(Math.round(window.innerHeight / targetH), 2, 5);
    const newW = Math.max(240, Math.ceil(window.innerWidth / newPX));
    const newH = Math.max(150, Math.ceil(window.innerHeight / newPX));
    if (!force && newPX === PX && newW === W && newH === H) return;
    PX = newPX;
    W = newW;
    H = newH;
    canvas.width = W;
    canvas.height = H;
    ctx.imageSmoothingEnabled = false;

    renderBackground();
    initEntities();
    if (sparks.length === 0 && rockets.length === 0) {
      seedOpeningFireworks();
    }
    drawFrame(0);
  }

  let resizeTimer = 0;
  function scheduleResize() {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { resizeTimer = 0; resize(false); }, 120);
  }

  function handleLaunchPointer(ev) {
    if (ev.target !== document.body && ev.target !== document.documentElement && !ev.target.classList.contains("pondview")) return;
    const rect = canvas.getBoundingClientRect();
    const px = ((ev.clientX - rect.left) / rect.width) * W;
    const py = ((ev.clientY - rect.top) / rect.height) * H;
    const targetY = clamp(py, 16, waterY * 0.66);
    launchRocket(px, targetY);
  }

  document.addEventListener("pointerdown", handleLaunchPointer);
  window.addEventListener("resize", scheduleResize);
  if (window.ResizeObserver) new ResizeObserver(scheduleResize).observe(canvas);

  // Cap timer wakeups at ~20 fps (avoids 60-144 Hz rAF spin on laptops/phones)
  let rafId = 0, timerId = 0;
  function scheduleNext() {
    if (motion.matches || document.hidden) return;
    timerId = setTimeout(() => {
      timerId = 0;
      rafId = requestAnimationFrame(loop);
    }, FRAME_INTERVAL);
  }

  function loop(now) {
    rafId = 0;
    if (motion.matches || document.hidden) return;
    if (!lastT) {
      lastT = now;
      lastFrameMs = now;
      drawFrame(0);
    } else {
      const dt = Math.min(0.1, (now - lastT) / 1000);
      lastT = now;
      lastFrameMs = now;
      drawFrame(dt);
    }
    scheduleNext();
  }

  function syncMotion() {
    if (motion.matches || document.hidden) {
      if (timerId) { clearTimeout(timerId); timerId = 0; }
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      drawFrame(0);
    } else if (!rafId && !timerId) {
      lastT = 0;
      rafId = requestAnimationFrame(loop);
    }
  }

  document.addEventListener("visibilitychange", syncMotion);
  motion.addEventListener("change", syncMotion);
  resize(true);
  syncMotion();
})();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
