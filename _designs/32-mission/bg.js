// 32 Mission Control: a plotting grid with a wireframe Earth turning on the right, three orbit
// ground tracks wrapped round it and a spacecraft riding the newest one. The bar gets a mission
// clock (MET) counted from the first day in /assets/contrib.json.
latteField(`
const vec3 BOARD = vec3(.024, .035, .051), GRID = vec3(.37, .84, .89), AMBER = vec3(1., .71, .28);
const float PI = 3.14159265;

float gridLine(float v, float px) { float d = abs(fract(v) - .5); return 1. - ss(.5 - px, .5, d); }

void main() {
  vec2 css = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec2 p = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  float t = uT;
  vec3 col = BOARD;

  // plotting grid: minor every 16 px, major every 80
  float mn = max(gridLine(css.x / 16. + .5, .04), gridLine(css.y / 16. + .5, .04));
  float mj = max(gridLine(css.x / 80. + .5, .012), gridLine(css.y / 80. + .5, .012));
  col += GRID * (mn * .025 + mj * .05);

  // the globe, right of centre (centred on phones)
  float aspect = uRes.x / uRes.y;
  // up in the open band over the console, right of centre on wide screens
  vec2 c = vec2(aspect > 1.2 ? .22 * aspect : 0., .2);
  float R = aspect > 1.2 ? .3 : .26;
  vec2 q = (p - c) / R;
  float r2 = dot(q, q);

  // range rings around it
  float rr = sqrt(r2);
  float ring = 1. - ss(0., .006 / R, abs(rr - 1.35));
  float tick = step(.5, fract(atan(q.y, q.x) / (2. * PI) * 72.));
  col += GRID * ring * .14 * tick;
  col += GRID * (1. - ss(0., .004 / R, abs(rr - 1.7))) * .06;

  if (r2 < 1.) {
    float z = sqrt(1. - r2);
    float rot = t * .05;
    vec3 s = vec3(q.x, q.y, z);
    // tilt and spin
    float ct = cos(.41), st = sin(.41);
    s = vec3(s.x, ct * s.y - st * s.z, st * s.y + ct * s.z);
    float lon = atan(s.x, s.z) + rot, lat = asin(clamp(s.y, -1., 1.));
    float shade = .35 + .65 * z;
    col = mix(col, vec3(.03, .055, .075), .85);
    // meridians and parallels every 15 degrees
    float k = 12. / PI;
    float w = .045 / max(z, .15);
    float g = max(1. - ss(0., w, abs(fract(lon * k * .5 + .5) - .5)), 1. - ss(0., w * .6, abs(fract(lat * k + .5) - .5)));
    col += GRID * g * .16 * shade;
    // continents, loosely: noise on the sphere
    float land = ss(.52, .56, fbm(vec2(lon * 1.6, lat * 2.2) + 3.));
    col += GRID * land * .05 * shade;
    // three ground tracks (51.6 deg inclination), drifting west each orbit
    float inc = .9;
    for (int i = 0; i < 3; i++) {
      float l0 = float(i) * 1.1 + t * .013;
      float tr = asin(sin(inc) * sin(lon - l0));
      float d = abs(lat - tr);
      float a = i == 0 ? .9 : .32;
      col += AMBER * (1. - ss(0., .02 / max(z, .2), d)) * a * shade;
    }
    // the limb glows
    col += GRID * pow(1. - z, 4.) * .35;
  } else {
    col += GRID * exp(-(rr - 1.) * 18.) * .12;
  }

  // the spacecraft on the leading track
  {
    float ph = t * .35;
    float inc = .9;
    // ground point under it, lifted a little off the surface, then the globe's spin and tilt
    float rot = t * .05, l0 = t * .013;
    float lat = asin(sin(inc) * sin(ph)), lon = l0 + atan(cos(inc) * sin(ph), cos(ph));
    float sl = lon - rot;
    vec3 w = vec3(cos(lat) * sin(sl), sin(lat), cos(lat) * cos(sl)) * 1.08;
    float ct = cos(.41), st = sin(.41);
    w = vec3(w.x, ct * w.y + st * w.z, -st * w.y + ct * w.z);
    if (w.z > 0.) {
      float d = length(q - w.xy);
      col += AMBER * (exp(-d * d * 900.) * 1.4 + exp(-d * 40.) * .25);
    }
  }

  // scanlines and vignette
  col *= .94 + .06 * sin(css.y * 3.14159);
  vec2 v = gl_FragCoord.xy / uRes - .5;
  col *= 1. - .45 * dot(v, v);
  col += (hash(floor(css) + floor(t * 8.)) - .5) * .012;
  gl_FragColor = vec4(col, 1.);
}
`, { scale: 1, speed: 1 });

// mission elapsed time, in the bar
(async () => {
  const bar = document.querySelector('.bar-r');
  if (!bar) return;
  let t0 = Date.UTC(2026, 6, 12);
  try { const d = await (await fetch('/assets/contrib.json')).json(); t0 = Date.parse(d.days[0][0] + 'T00:00:00Z'); } catch (e) {}
  const el = document.createElement('span');
  el.className = 'met';
  el.setAttribute('aria-hidden', 'true');
  bar.prepend(el);
  const pad = n => String(n).padStart(2, '0');
  const tick = () => {
    const s = Math.floor((Date.now() - t0) / 1000);
    el.innerHTML = `<small>MET</small>T+${Math.floor(s / 86400)}d ${pad(Math.floor(s / 3600) % 24)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  };
  tick(); setInterval(tick, 1000);
})();
