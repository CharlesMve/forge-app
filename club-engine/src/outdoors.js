/* Vexel Club: everything that's alive outside. The view past the bank (sky, mountains, woods, the far shore, the lake with
   all of it upside down in the water) slides in layers behind the yard and behind every window, and then the small things:
   clouds, birds, a balloon, a sailboat, ducks, fish, butterflies by day; stars, the moon, now and then the northern
   lights, fireflies by night; the camp fire, steam off the tub, smoke off the grill, and fireworks when somebody earns them. */
const OUTDOORS = (() => {
  const D = WORLDDATA, V = D.view, LY0 = D.layout, HZ = V.hz, BH = 114, H = D.H, X0 = D.X0;
  const sstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = (a, b) => a + Math.random() * (b - a);
  const hx = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), rgb = (c) => `rgb(${c.map(Math.round).join(',')})`;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
  // the light through the day's turn: tw 0 = day, 1 = night, golden hour, sunset and dusk between them
  // tw, sky [top, middle, horizon], water [far, near], cloud tint row (day / dusk / night weights come from times())
  const SKY = [
    [0.00, ['#4f97e4', '#9ccdf4', '#e4eff0'], ['#46a5bb', '#2b83a2']],
    [0.20, ['#6a9bdc', '#f0cf9e', '#ffc477'], ['#7aa0a4', '#4d7f98']],
    [0.40, ['#565fb0', '#ef8f8c', '#ff9d58'], ['#b57483', '#6a5a8c']],
    [0.58, ['#34377f', '#ad5b9e', '#f4766e'], ['#80508a', '#483a78']],
    [0.77, ['#181d58', '#40307b', '#7c4686'], ['#33336e', '#201f52']],
    [1.00, ['#0a0f2c', '#172259', '#2f3a80'], ['#101d4a', '#0a1236']],
  ].map(([t, s, w]) => [t, s.map(hx), w.map(hx)]);
  function at(tw) { let i = 0; while (i < SKY.length - 2 && tw > SKY[i + 1][0]) i++; const A = SKY[i], B = SKY[i + 1], k = clamp((tw - A[0]) / (B[0] - A[0]), 0, 1); return { sky: A[1].map((c, j) => mix(c, B[1][j], k)), water: A[2].map((c, j) => mix(c, B[2][j], k)) }; }
  // the painted layers come in three lights; between them, one fades over the other
  const dusk = (tw) => sstep(0.08, 0.36, tw), dark = (tw) => sstep(0.55, 0.92, tw);
  const layers = {}; let layK = -1;
  function layer(name, tw) {
    const IM = WORLD.IM, a = IM[`v${name}_day`], L = layers[name] || (layers[name] = { c: cv(a.width, a.height), k: -1 }), k = Math.round(tw * 40);
    if (L.k !== k) { L.k = k; const g = L.c.getContext('2d'); g.globalAlpha = 1; g.clearRect(0, 0, a.width, a.height); g.drawImage(a, 0, 0); const d = dusk(k / 40), n = dark(k / 40); if (d > 0) { g.globalAlpha = d; g.drawImage(IM[`v${name}_dusk`], 0, 0); } if (n > 0) { g.globalAlpha = n; g.drawImage(IM[`v${name}_night`], 0, 0); } g.globalAlpha = 1; }
    return L.c;
  }
  // ---------------------------------------------------------------- little pictures
  const art = {};
  function pic(key, rows, pal) { if (art[key]) return art[key]; const c = cv(Math.max(...rows.map((r) => r.length)), rows.length), g = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } })); return (art[key] = c); }
  const SAIL = ['.....m....', '....wm....', '...wwms...', '...wwmss..', '..wwwmss..', '..wwwmsss.', '.wwwwmsss.', '.wwwwmssss', '.....m....', 'hhhhhhhhhh', '.hhHhHhhh.', '..hhhhhh..'];
  const BALLOON = ['...rrrrr...', '..rroroor..', '.rryoryoor.', '.ryyorroyr.', 'rryyorroyyr', 'rryyorroyyr', '.ryyorroyr.', '.rryoryoor.', '..ryoroor..', '...roror...', '....l.l....', '....l.l....', '....bbb....', '....bbb....'];
  const DUCK = [['..gg....', '.ygg....', '..wbbbb.', '..bbbbbb', '...bbbb.'], ['..gg....', '.ygg...b', '..wbbbb.', '..bbbbbb', '...bbbb.']], CHICK = ['.yy..', 'oyyyy', '.yyy.'];
  const tint = (c, tw, n = 0.7) => { let q = hx(c); q = mix(q, [250, 150, 130], dusk(tw) * (1 - dark(tw)) * 0.32); return rgb(mix(q, [34, 46, 104], dark(tw) * n)); };
  const palOf = (o, tw, n) => Object.fromEntries(Object.entries(o).map(([k, c]) => [k, tint(c, tw, n)]));
  const tk = (tw) => Math.round(tw * 12);
  // ---------------------------------------------------------------- what's going on out there
  const STARS = Array.from({ length: 210 }, () => [Math.random() * 1240 - 60, Math.random() ** 1.4 * 52, Math.random()]);
  const CLOUDS = [[0, 40, 9, 0.75], [2, 210, 5, 0.5], [1, 330, 13, 0.95], [5, 470, 3, 0.6], [3, 640, 11, 0.85], [0, 760, 5, 0.65], [4, 860, 17, 1.05], [1, 950, 8, 0.8], [5, 1090, 12, 0.7], [2, 1190, 3, 0.55]];
  const SKYW = 1300;
  const S = { t: 0, birds: null, nextBirds: 6, rings: [], nextFish: 9, shoot: null, nextShoot: 14, fw: [], sparks: [], pops: [], v0: 630, vw: 180, flash: 0, aurora: null, embers: [], puffs: [], steam: [], last: 0 };
  // ---- fireworks: from out over the lake, wherever you're looking at it from
  const FWC = [['#ff5a5f', '#ffd1a8'], ['#4fc3ff', '#e2f6ff'], ['#ffd23d', '#fff6cc'], ['#c77dff', '#f3e0ff'], ['#5ee08a', '#e2ffe9'], ['#ff8ad4', '#ffe6f6']];
  function fireworks(n = 16, secs = 9) {
    for (let i = 0; i < n; i++) {
      const last = i >= n - 5, q = Math.random(), kind = last ? (i % 2 ? 'willow' : 'ball') : i === 2 ? 'heart' : i === 5 ? 'star' : q < 0.24 ? 'ring' : q < 0.46 ? 'willow' : 'ball';
      const at = last ? secs + (i - n + 5) * 0.17 : (i / (n - 5)) * (secs - 0.9) + R(0, 0.3), c = kind === 'willow' ? FWC[2] : FWC[(Math.random() * FWC.length) | 0];
      S.fw.push({ at: S.t + at, dx: last ? (i - n + 3) * 0.2 : (i % 2 ? 1 : -1) * R(0.03, 0.38), x: null, y: last ? R(24, 40) : R(26, 46), c, c2: FWC[(Math.random() * FWC.length) | 0], kind, r: { ball: R(21, 32), ring: R(18, 25), willow: R(26, 34), heart: 19, star: 23 }[kind] });
    }
  }
  // (every spark flies from the middle to its own place in the shape, slowing down all the way)
  function burst(f, t) {
    const go = (ux, uy, r, c, life, w) => S.sparks.push({ x: f.x, y: f.y, ox: f.x, oy: f.y, vx: ux * r * 2.4, vy: uy * r * 2.4, c, life, age: 0, w, line: f.kind === 'heart' || f.kind === 'star' });
    if (f.kind === 'heart') for (let k = 0; k < 44; k++) { const a = (k / 44) * 6.283; go(Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16, f.r, FWC[5], R(1.7, 1.9)); }
    else if (f.kind === 'star') for (let k = 0; k < 50; k++) { const e = (k / 5) % 2, m = Math.floor(k / 5), A = [m, m + 1].map((q) => { const a = q * 0.6283 - 1.5708, r = q % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }), u = e % 1; go(A[0][0] + (A[1][0] - A[0][0]) * u, A[0][1] + (A[1][1] - A[0][1]) * u, f.r, FWC[2], R(1.7, 1.9)); }
    else if (f.kind === 'ring') { for (let k = 0; k < 34; k++) { const a = (k / 34) * 6.283; go(Math.cos(a), Math.sin(a) * 0.95, f.r, f.c, R(1.2, 1.5)); } for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; go(Math.cos(a), Math.sin(a), f.r * 0.45, f.c2, R(1.1, 1.4)); } }
    else if (f.kind === 'willow') for (let k = 0; k < 62; k++) { const a = R(0, 6.283); go(Math.cos(a), Math.sin(a) * 0.9 - 0.12, f.r * Math.sqrt(R(0.15, 1)), f.c, R(1.9, 2.6), true); }
    else { for (let k = 0; k < 64; k++) { const a = (k / 64) * 6.283 + R(-0.04, 0.04); go(Math.cos(a), Math.sin(a), f.r * R(0.8, 1.02), f.c, R(1.2, 1.7)); } for (let k = 0; k < 30; k++) { const a = R(0, 6.283); go(Math.cos(a), Math.sin(a), f.r * 0.6 * Math.sqrt(R(0.1, 1)), f.c2, R(1, 1.4)); } }
    S.pops.push({ x: f.x, y: f.y, r: f.r, c: f.c[0], t0: t }); S.flash = Math.min(1, S.flash + 0.55);
  }
  function tickSky(t, dt) {
    S.t = t;
    for (let i = S.fw.length - 1; i >= 0; i--) {
      const f = S.fw[i]; if (t >= f.at && f.x == null) f.x = clamp(S.v0 + S.vw / 2, 610, 850) + f.dx * Math.min(S.vw, 260); if (t < f.at + 0.75) continue; S.fw.splice(i, 1); burst(f, t);
    }
    for (let i = S.sparks.length - 1; i >= 0; i--) { const p = S.sparks[i]; p.age += dt; if (p.age > p.life) { S.sparks.splice(i, 1); continue; } p.px = p.x; p.py = p.y; const dr = Math.exp(-dt * 2.4); p.vx *= dr; p.vy = p.vy * dr + (p.w ? 13 : 8) * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    S.flash = Math.max(0, S.flash - dt * 2.6); S.pops = S.pops.filter((p) => t - p.t0 < 0.5);
    if (!S.birds && t > S.nextBirds) { const d = Math.random() < 0.5 ? 1 : -1, n = 3 + ((Math.random() * 4) | 0); S.birds = { d, x: d > 0 ? -90 : 1090, y: R(12, 30), v: R(13, 19), L: Array.from({ length: n }, (_, i) => [-(((i + 1) / 2) | 0) * 7 * d, (((i + 1) / 2) | 0) * 3 * (i % 2 ? 1 : -1) * 0.7, Math.random() * 6]) }; }
    if (S.birds) { S.birds.x += S.birds.d * S.birds.v * dt; if (S.birds.x < -130 || S.birds.x > 1130) { S.birds = null; S.nextBirds = t + R(18, 45); } }
    if (t > S.nextFish) { S.nextFish = t + R(6, 16); S.rings.push({ x: R(560, 860), y: R(76, 100), t0: t, fish: Math.random() < 0.6 }); }
    S.rings = S.rings.filter((r) => t - r.t0 < 2.6);
    if (t > S.nextShoot) { S.nextShoot = t + R(16, 48); S.shoot = { x: R(-60, 900), y: R(3, 20), t0: t, d: Math.random() < 0.5 ? 1 : -1 }; }
  }
  const ring = (x, y, k = 1) => S.rings.push({ x, y, t0: S.t, big: k });
  // ---------------------------------------------------------------- the view: painted at 15 pictures a second, or when the camera moves
  let bd = null, b = null, key = '';
  function paint(s, v0, w) {
    S.v0 = v0; S.vw = w;
    const t = s.t, tw = s.tw != null ? s.tw : s.nt, q = at(tw), g = b, dk = dusk(tw), nk = dark(tw), off = (p) => -Math.round(v0 * (1 - p)); // (a layer that follows the camera by p)
    const lay = (n, x) => { const c = layer(n, tw); g.drawImage(c, x, 0); if (x > 0) g.drawImage(c, x - c.width, 0); }; // (past its left end it starts over)
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // ---- sky, in bands (pixel art, not a smooth blend)
    for (let y = 0; y < HZ; y += 2) { const k = y / HZ, n = Math.floor(k * 22) / 22; g.fillStyle = rgb(n < 0.55 ? mix(q.sky[0], q.sky[1], n / 0.55) : mix(q.sky[1], q.sky[2], (n - 0.55) / 0.45)); g.fillRect(0, y, w, 2); }
    const so = off(0.92);
    if (nk > 0.03) {
      for (const [x, y, k] of STARS) { const X = Math.floor(x + so); if (X < 0 || X >= w) continue; const f = Math.sin(t * 1.4 + k * 60); g.globalAlpha = nk * (k > 0.86 ? 1 : 0.55 + 0.35 * f) * (1 - y / 74); g.fillStyle = k > 0.7 ? '#ffffff' : k > 0.35 ? '#a9b8ff' : '#dfe5ff'; g.fillRect(X, Math.floor(y), 1, 1); if (k > 0.95 && f > 0.4) { g.globalAlpha *= 0.4; g.fillRect(X - 1, Math.floor(y), 3, 1); g.fillRect(X, Math.floor(y) - 1, 1, 3); } }
      g.globalAlpha = 1;
      // the milky way: a faint band leaning across
      g.fillStyle = '#8fa0f0'; for (let i = 0; i < 90; i++) { const x = ((i * 137.5) % 420) + 120 + so, y = 46 - (x - so - 120) * 0.09 + Math.sin(i * 12.9) * 7; g.globalAlpha = nk * 0.13; if (x > 0 && x < w && y > 0) g.fillRect(Math.floor(x), Math.floor(y), 2, 1); } g.globalAlpha = 1;
      // northern lights, some nights
      if (s.aurora > 0.01) { g.globalCompositeOperation = 'lighter'; for (let x = 0; x < w; x += 2) { const X = x - so, u = Math.sin(X * 0.021 + t * 0.11) + 0.6 * Math.sin(X * 0.047 - t * 0.17), top = 14 + u * 7 + Math.sin(X * 0.11 + t * 0.5) * 1.5, a = s.aurora * nk * clamp(0.5 + 0.5 * Math.sin(X * 0.013 + t * 0.07) + 0.25 * Math.sin(X * 0.21 + t * 0.9), 0, 1); if (a < 0.03) continue; for (let k = 0; k < 6; k++) { g.globalAlpha = a * [0.16, 0.34, 0.52, 0.4, 0.24, 0.1][k]; g.fillStyle = k < 1 ? '#c46bff' : k < 2 ? '#6fd3ff' : '#4dffb0'; g.fillRect(x, Math.round(top + k * 4), 2, 4); } } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      if (S.shoot && t - S.shoot.t0 < 0.7) { const f = (t - S.shoot.t0) / 0.7, X = S.shoot.x + so + S.shoot.d * f * 74, Y = S.shoot.y + f * 24; for (let i = 0; i < 13; i++) { g.globalAlpha = nk * (1 - i / 13) * Math.sin(f * 3.14); g.fillStyle = i < 3 ? '#ffffff' : '#b9c8ff'; g.fillRect(Math.round(X - S.shoot.d * i * 1.5), Math.round(Y - i * 0.5), 1, 1); } g.globalAlpha = 1; }
    }
    // ---- sun, going down behind the mountains; and the moon coming up
    const sk = clamp((tw - 0.02) / 0.5, 0, 1), sx = Math.round(20 + sk * 62 + v0 * 0.03), sy = 13 + sk * 50; S.sun = null;
    if (tw < 0.62) {
      const rr = 5 + sk * 2.6, c0 = mix([255, 250, 224], [255, 148, 82], sk);
      for (const [m, a] of [[4.6, 0.09], [3.2, 0.13], [2.1, 0.2], [1.45, 0.3]]) { g.globalAlpha = a * (1 - sstep(0.5, 0.62, tw)); g.fillStyle = rgb(mix([255, 246, 205], [255, 170, 100], sk)); g.beginPath(); g.arc(sx, sy, rr * m, 0, 7); g.fill(); }
      g.globalAlpha = 1 - sstep(0.54, 0.62, tw); disc(g, sx, sy, rr, rgb(c0)); disc(g, sx - 1, sy - 1, rr * 0.6, rgb(mix([255, 255, 246], [255, 206, 138], sk))); g.globalAlpha = 1; S.sun = { x: sx, k: sk };
    }
    if (nk > 0.02) { const mx = Math.round(136 + v0 * 0.05), my = Math.round(16 + (1 - nk) * 34); g.globalAlpha = nk * 0.10; g.fillStyle = '#cdd8ff'; for (const r of [15, 11, 8.4]) { g.beginPath(); g.arc(mx, my, r, 0, 7); g.fill(); } g.globalAlpha = nk; disc(g, mx, my, 6.4, '#fff3d2'); g.fillStyle = '#e6d6b0'; for (const [x, y, a, c] of [[-2, -2, 2, 1], [1, 1, 2, 2], [-3, 2, 1, 1], [3, -2, 1, 1], [0, -4, 2, 1]]) g.fillRect(mx + x, my + y, a, c); g.globalAlpha = 1; S.moon = { x: mx, k: nk }; } else S.moon = null;
    // ---- clouds: slow, each at its own pace
    const cl = layer('cloud', tw), co = off(0.86);
    for (const [i, x0, y, v] of CLOUDS) { const [bx, , cw, ch] = V.clouds[i], X = Math.round((((x0 + t * v + 160) % SKYW) + SKYW) % SKYW - 160 + co + 60); if (X > w || X + cw < 0) continue; g.globalAlpha = 1 - nk * 0.35; g.drawImage(cl, bx, 0, cw, ch, X, y, cw, ch); } g.globalAlpha = 1;
    // a hot-air balloon, on fair days
    if (nk < 0.5) { const X = Math.round((((t * 0.55 + 330) % 1500) - 120) + off(0.8)), Y = Math.round(20 + Math.sin(t * 0.13) * 5); if (X > -14 && X < w) { g.globalAlpha = 1 - sstep(0.3, 0.5, nk); g.drawImage(pic('bal' + tk(tw), BALLOON, palOf({ r: '#e2503f', o: '#f5a33a', y: '#ffe07a', l: '#7a5a3a', b: '#8a5a34' }, tw, 0.6)), X, Y); g.globalAlpha = 1; } }
    if (S.birds && nk < 0.5) { g.fillStyle = rgb(mix([58, 74, 104], [70, 44, 80], dk)); for (const [dx, dy, ph] of S.birds.L) { const X = Math.round(S.birds.x + dx + off(0.7)), Y = Math.round(S.birds.y + dy + Math.sin(t * 0.8 + ph)), up = Math.sin(t * 9 + ph) > 0; if (X < -4 || X > w + 4) continue; g.fillRect(X, Y, 1, 1); if (up) { g.fillRect(X - 1, Y - 1, 1, 1); g.fillRect(X + 1, Y - 1, 1, 1); g.fillRect(X - 2, Y - 1, 1, 1); g.fillRect(X + 2, Y - 1, 1, 1); } else { g.fillRect(X - 1, Y, 1, 1); g.fillRect(X + 1, Y, 1, 1); g.fillRect(X - 2, Y + 1, 1, 1); g.fillRect(X + 2, Y + 1, 1, 1); } } }
    // ---- fireworks go off between the sky and the hills
    lay('far', off(0.75) + V.u0); lay('hill', off(0.62) + V.u0);
    for (const f of S.fw) { const k = (t - f.at) / 0.75; if (k < 0 || k > 1 || f.x == null) continue; const X = Math.round(f.x - v0 + Math.sin(k * 9) * 0.8), e = 1 - (1 - k) ** 1.8; for (let i = 0; i < 7; i++) { const Y = HZ - (HZ - f.y) * Math.max(0, e - i * 0.035); g.globalAlpha = (1 - i / 7) * 0.95; g.fillStyle = i < 2 ? '#fff6d8' : '#ffb45a'; g.fillRect(X, Math.round(Y), 1, 1); } } g.globalAlpha = 1;
    for (const p of S.pops) { const k = 1 - (t - p.t0) / 0.5, X = Math.round(p.x - v0), Y = Math.round(p.y); g.save(); g.beginPath(); g.rect(0, 0, w, HZ); g.clip(); halo(g, X, Y, p.r * (1.5 - 0.5 * k), p.c, k * k * 0.42); g.restore(); if (k > 0.72) disc(g, X, Y, 2, '#ffffff'); }
    if (S.sparks.length) {
      g.save(); g.beginPath(); g.rect(0, 0, w, HZ); g.clip();
      for (const p of S.sparks) {
        const k = 1 - p.age / p.life, X = Math.round(p.x - v0), Y = Math.round(p.y); if (X < -8 || X > w + 8 || Y > HZ + 6) continue;
        const A = Math.min(1, k * 1.9) * (k < 0.4 && Math.sin(p.age * 40 + p.vx * 9) > 0 ? 0.25 : 1);
        // the streak it leaves, back along the way it came
        if (!p.line) for (let q = p.w ? 9 : 6; q > 0; q--) { const u = 1 - q * (p.w ? 0.055 : 0.06), sag = p.w ? (1 - u) * p.age * 3 : 0; g.globalAlpha = A * k * (p.w ? 0.7 - q * 0.066 : 0.6 - q * 0.085); g.fillStyle = p.c[0]; g.fillRect(Math.round(p.ox + (p.x - p.ox) * u - v0), Math.round(p.oy + (p.y - p.oy) * u - sag), 1, 1); }
        g.globalAlpha = A; g.fillStyle = k > 0.55 ? p.c[1] : p.c[0]; g.fillRect(X, Y, p.line && k > 0.3 ? 2 : k > 0.86 ? 2 : 1, 1);
      }
      g.restore(); g.globalAlpha = 1;
    }
    const shx = off(0.5) + V.u0; lay('shore', shx);
    // smoke from the cabins' chimneys
    for (const [cx, cy] of [[521, 48], [257, 49], [809, 48], [1011, 49]]) { const X = cx + shx; if (X < -12 || X > w + 4) continue; for (let i = 0; i < 6; i++) { const k = (t * 0.16 + i / 6 + cx * 0.01) % 1; g.globalAlpha = 0.42 * (1 - k) * (k < 0.12 ? k / 0.12 : 1); g.fillStyle = rgb(mix(mix([232, 238, 244], [240, 190, 190], dk), [92, 104, 156], nk)); const z = k > 0.55 ? 2 : 1; g.fillRect(Math.round(X + k * 7 + Math.sin(k * 7 + t * 0.4)), Math.round(cy - k * 15), z, z); } } g.globalAlpha = 1;
    // ---- the lake: all of it again, upside down, shaken by the ripples
    for (let y = HZ; y < BH; y++) {
      const r = y - HZ, k = Math.min(1, r / 44); g.globalAlpha = 1; g.fillStyle = rgb(mix(q.water[0], q.water[1], Math.floor(k * 9) / 9)); g.fillRect(0, y, w, 1);
      const src = Math.max(0, Math.round(HZ - 1 - r * 1.12)), sh = Math.round(Math.sin(r * 0.85 + t * 1.25) * (0.3 + r * 0.045) + Math.sin(r * 0.31 - t * 0.7) * (r * 0.03)); g.globalAlpha = 0.56 - k * 0.14; g.drawImage(bd, 0, src, w, 1, sh, y, w, 1);
    }
    g.globalAlpha = 1;
    // light on the water: a path under the sun or the moon, and glints everywhere
    const path = S.sun && S.sun.k > 0.12 ? [S.sun.x, Math.min(1, S.sun.k * 1.4) * (1 - sstep(0.55, 0.64, tw)), '#ffd49a'] : S.moon ? [S.moon.x, S.moon.k * 0.85, '#e8ecff'] : null;
    if (path) for (let y = HZ + 1; y < BH; y++) { const r = y - HZ, spread = 1.5 + r * 0.22; for (let i = 0; i < 3; i++) { const h = Math.sin(y * 12.9 + i * 78.2 + Math.floor(t * 3 + y * 0.37) * 4.1), W2 = 1 + Math.floor(Math.abs(h) * (1 + r * 0.09)); if (Math.sin(y * 3.7 + i * 9.1 + t * 1.7) < -0.1) continue; g.globalAlpha = path[1] * (0.75 - r * 0.009) * (0.5 + 0.5 * Math.abs(h)); g.fillStyle = path[2]; g.fillRect(Math.round(path[0] + h * spread - W2 / 2), y, W2, 1); } }
    g.fillStyle = rgb(mix(mix([240, 252, 255], [255, 214, 190], dk), [150, 170, 236], nk));
    const wo = off(0.2); for (let i = 0; i < 90; i++) { const X = ((i * 97.3) % 1100) - 110 + wo + Math.sin(t * 0.35 + i) * 3, y = HZ + 3 + ((i * 53.7) % (BH - HZ - 4)), f = Math.sin(t * 1.5 + i * 2.7); if (f < 0.35 || X < -5 || X > w) continue; g.globalAlpha = (f - 0.35) * (nk > 0.5 ? 0.4 : 0.7); g.fillRect(Math.round(X), Math.round(y), 1 + ((i * 7) % 3) + Math.round((y - HZ) / 22), 1); } g.globalAlpha = 1;
    // a sailboat on its way across (and its reflection)
    { const X = Math.round((((t * 1.5 + 420) % 1500) - 160) + off(0.42)), y = HZ + 9, bob = Math.sin(t * 1.1) > 0.4 ? 1 : 0; if (X > -12 && X < w) { const im = pic('sail' + tk(tw), SAIL, palOf({ w: '#ffffff', s: '#e8553f', m: '#6b4a30', h: '#2e4a78', H: '#ffd447' }, tw, 0.55)); g.save(); g.globalAlpha = 0.32; g.translate(X, y + 13 + bob); g.scale(1, -0.8); g.drawImage(im, 0, -1); g.restore(); g.globalAlpha = 1; g.drawImage(im, X, y - 11 + bob); if (nk > 0.3) { g.fillStyle = '#ffd27a'; g.fillRect(X + 5, y - 12 + bob, 1, 1); } g.globalAlpha = 0.5; g.fillStyle = '#eafcff'; g.fillRect(X - 3, y + 1 + bob, 3, 1); g.globalAlpha = 1; } }
    // the ducks, near our side
    { const a = t * 0.055, cx = 690 + Math.cos(a) * 74, cy = 93 + Math.sin(a * 2) * 4, d = -Math.sin(a) > 0 ? 1 : -1; for (let i = 3; i >= 0; i--) { const q2 = a - i * 0.13 - (i ? 0.06 : 0), X = Math.round(690 + Math.cos(q2) * 74 + off(0.06)), Y = Math.round(93 + Math.sin(q2 * 2) * 4 + (Math.sin(t * 2 + i * 1.7) > 0.5 ? 1 : 0)); void cx; void cy; if (X < -12 || X > w + 12) continue; const im = i ? pic('chick' + tk(tw), CHICK, palOf({ y: '#f6d25a', o: '#e88a2a' }, tw, 0.72)) : pic('duck' + tk(tw) + (Math.sin(t * 0.9) > 0.8 ? 1 : 0), DUCK[Math.sin(t * 0.9) > 0.8 ? 1 : 0], palOf({ g: '#2e7d4f', y: '#f0a92e', w: '#ffffff', b: '#9a7452' }, tw, 0.72)); g.fillStyle = 'rgba(235,250,255,0.35)'; g.fillRect(X - (d > 0 ? im.width + 1 : -1), Y + im.height - 1, im.width + 1, 1); g.save(); if (d > 0) { g.translate(X, 0); g.scale(-1, 1); g.drawImage(im, 0, Y); } else g.drawImage(im, X, Y); g.restore(); } }
    // fish, and anything else that goes in: rings opening out
    for (const r of S.rings) { const k = (t - r.t0) / 2.6, X = r.x - v0, big = r.big || 0.55; if (X < -40 || X > w + 40) continue; g.strokeStyle = g.fillStyle = `rgba(235,250,255,${0.75 * (1 - k)})`; for (const o of [0, 0.22, 0.44]) { const q3 = k - o; if (q3 <= 0) continue; const rx = q3 * 26 * big, ry = q3 * 7 * big; for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283; g.fillRect(Math.round(X + Math.cos(a) * rx), Math.round(r.y + Math.sin(a) * ry), 1, 1); } } if (r.fish && t - r.t0 < 0.55) { const f = (t - r.t0) / 0.55, fx = X - 5 + f * 9, fy = r.y - Math.sin(f * 3.14) * 9; g.fillStyle = tint('#cfd8e2', tw); g.fillRect(Math.round(fx), Math.round(fy), 4, 2); g.fillStyle = tint('#e88a5a', tw); g.fillRect(Math.round(fx) - 1, Math.round(fy) - (f < 0.5 ? 0 : 1), 1, 2); } }
    if (S.flash > 0.02) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = S.flash * 0.13; g.fillStyle = '#ffe2b8'; g.fillRect(0, 0, w, BH); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }
  function disc(g, cx, cy, r, c) { g.fillStyle = c; for (let y = -Math.ceil(r); y <= r; y++) { const h = Math.sqrt(Math.max(0, r * r - y * y)); if (h > 0.3) g.fillRect(Math.round(cx - h), Math.round(cy + y), Math.max(1, Math.round(h * 2)), 1); } }
  // what's cut away round the house stays dark, whatever the sky's doing
  let hush = null;
  function voids() {
    const IM = WORLD.IM, m = IM.win, c = cv(D.W, D.H), g = c.getContext('2d'); g.drawImage(m, 0, 0); const id = g.getImageData(0, 0, D.W, D.H), d = id.data;
    for (let i = 0; i < D.W * D.H; i++) { const y = (i / D.W) | 0, v = y < 8 && (i % D.W) + X0 < 509.6 + y * 0.37 ? 0 : d[i * 4]; /* (over the roof line it's dark right up to the corner of the house) */ d[i * 4] = 13; d[i * 4 + 1] = 15; d[i * 4 + 2] = 20; d[i * 4 + 3] = v > 127 ? 0 : 255; } g.putImageData(id, 0, 0); hush = c;
  }
  function view(g, s, v0, v1) {
    const w = Math.ceil(v1 - v0); if (!hush) voids(); if (!bd || bd.width !== w) { bd = cv(w, BH); b = bd.getContext('2d'); key = ''; }
    let dt = Math.min(3, Math.max(0, s.t - S.last)); S.last = s.t; do { const q = Math.min(0.05, dt); dt -= q; tickSky(s.t - dt, q); } while (dt > 0.001);
    const k = `${Math.floor(s.t * 15)}:${Math.round(v0)}:${Math.round((s.tw != null ? s.tw : s.nt) * 100)}`; if (k !== key) { key = k; paint(s, v0, w); }
    g.drawImage(bd, v0, 0); g.drawImage(hush, v0 - X0, 0, w, H, v0, 0, w, H);
    // the rowboat, tied to the dock, on the swell
    if (v1 > 700 && v0 < 790) { const f = D.fronts.find((q) => q.group === 'boat'); if (f) WORLD.blit(g, f.key, f.x + (Math.sin(s.t * 0.5) > 0.6 ? 1 : 0), f.y + (Math.sin(s.t * 0.9) > 0.2 ? 1 : 0), s.nt, 1, 'y'); }
  }
  // ---------------------------------------------------------------- small lights and moving parts that sit behind people
  const halo = (g, x, y, r, c, a) => { g.globalCompositeOperation = 'lighter'; g.fillStyle = c; for (const [m, k] of [[1, 0.35], [0.62, 0.5], [0.3, 0.8]]) { g.globalAlpha = a * k; disc(g, x, y, r * m, c); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  // its name in lights over the screen
  function marquee(g, s) {
    const x = LY0.arcade[0] - 2, y = 61, on = s.arcade, f = on ? Math.sin(s.t * 7) > 0 : Math.sin(s.t * 1.3) > -0.96;
    g.fillStyle = f ? '#c2356e' : '#8f2552'; g.fillRect(x, y, 19, 7); g.fillStyle = f ? '#ff7fae' : '#c2527f'; g.fillRect(x, y, 19, 1); g.fillStyle = '#7a1d45'; g.fillRect(x, y + 6, 19, 1);
    FONT3.draw(g, 'REPS', x + 2, y + 1, f ? '#fff3c4' : '#ffd0a0');
  }
  function arcade(g, s) {
    const [x, y, w, h] = LY0.arcade, t = s.t, on = s.arcade, T = Math.floor(t * (on ? 12 : 6)); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.fillStyle = '#0c1030'; g.fillRect(x, y, w, h); g.fillStyle = '#1b2a6a'; for (let i = 0; i < 6; i++) g.fillRect(x + ((i * 7 - Math.floor(t * 3)) % w + w) % w, y + 2 + ((i * 5) % 6), 1, 1);
    const gy = y + h - 3; g.fillStyle = '#46c8ff'; g.fillRect(x, gy, w, 1); g.fillStyle = '#233a8a'; for (let i = 0; i < w; i += 3) g.fillRect(x + ((i - T) % w + w) % w, gy + 1, 1, 1);
    // a little runner, hopping dumbbells
    const per = on ? 1.15 : 2.1, u = (t % per) / per, ox = Math.round(x + w + 3 - u * (w + 8)), near = ox - (x + 5), jump = near < 6 && near > -4 ? Math.sin(((6 - near) / 10) * 3.14) * 5 : 0, ry = Math.round(gy - 1 - jump);
    g.fillStyle = '#ffec82'; g.fillRect(x + 4, ry - 3, 2, 2); g.fillStyle = '#ff5cb4'; g.fillRect(x + 4, ry - 1, 2, 1); g.fillStyle = '#ffffff'; g.fillRect(x + (T % 2 ? 3 : 4), ry, 1, 1); g.fillRect(x + (T % 2 ? 6 : 5), ry, 1, 1);
    g.fillStyle = '#ff6a5a'; g.fillRect(ox, gy - 2, 1, 2); g.fillRect(ox + 3, gy - 2, 1, 2); g.fillStyle = '#e8ecff'; g.fillRect(ox + 1, gy - 1, 2, 1);
    if (on) { const sc = String(Math.floor((s.arcadeT || 0) * 7) * 10); FONT3.draw(g, sc, x + w - FONT3.width(sc) - 1, y + 1, '#5ee08a'); } else if (Math.floor(t / 1.4) % 3) FONT3.draw(g, 'PLAY', x + Math.round((w - FONT3.width('PLAY')) / 2), y + 2, Math.floor(t * 2) % 2 ? '#ffec82' : '#ff8ad4');
    g.fillStyle = 'rgba(255,255,255,0.06)'; for (let q = y; q < y + h; q += 2) g.fillRect(x, q, w, 1); g.restore();
  }
  function room(g, s, v0, v1) {
    const t = s.t, nt = s.nt;
    if (v0 < -100) {
      if (WORLD.has('arcade')) { marquee(g, s); arcade(g, s); }
      // the record: a glint going round
      if (LY0.record && WORLD.has('record')) { const [x, y] = LY0.record, a = s.music ? t * 3.5 : 0.8; g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(Math.round(x + Math.cos(a) * 3.4), Math.round(y + Math.sin(a) * 1.9), 1, 1); g.fillRect(Math.round(x - Math.cos(a) * 3.4), Math.round(y - Math.sin(a) * 1.9), 1, 1); }
      // lights out: the stars painted on the wall are the glow-in-the-dark kind
      if (s.out > 0.05) for (const [i, [x, y]] of LY0.stars.entries()) { const f = 0.62 + 0.38 * Math.sin(t * 0.8 + i * 2.4); g.globalAlpha = s.out * f; g.fillStyle = i % 5 ? '#c9ffd9' : '#eaffd0'; g.fillRect(x, y, 1, 1); if (i % 4 === 0) { g.globalAlpha = s.out * f * 0.28; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } } g.globalAlpha = 1;
      if (LY0.fairy && nt > 0.2) LY0.fairy.forEach(([x, y], i) => { const k = Math.sin(t * 2.1 + i * 1.9); if (k > 0.3) { g.globalAlpha = nt * (k - 0.3); g.fillStyle = ['#ffd27a', '#ff9ad0', '#8fe0ff'][i % 3]; g.fillRect(Math.round(x), Math.round(y), 1, 1); g.globalAlpha = 1; } });
    }
    if (v1 > 540 && WORLD.has('tub')) {
      // hot tub: the water's never still
      const [a, c, d, e] = LY0.tubat, cx = (a[0] + c[0]) / 2, cy = (d[1] + e[1]) / 2, rx = (c[0] - a[0]) / 2 - 1, ry = Math.abs(d[1] - e[1]) / 2 - 1, busy = s.tub || 0;
      for (let i = 0; i < 22 + busy * 14; i++) { const f = Math.sin(t * (1.1 + (i % 5) * 0.23) + i * 2.3), q = (i * 0.618) % 1, an = i * 2.4 + t * 0.12, x = cx + Math.cos(an) * rx * Math.sqrt(q), y = cy + Math.sin(an) * ry * Math.sqrt(q); if (f < 0.25) continue; g.globalAlpha = (f - 0.25) * 0.9; g.fillStyle = nt > 0.5 ? '#c8fbff' : '#ffffff'; g.fillRect(Math.round(x), Math.round(y), 1 + (i % 3), 1); }
      if (busy) for (let i = 0; i < 16; i++) { const k = (t * 1.6 + i * 0.37) % 1, an = i * 2.1; g.globalAlpha = 0.8 * (1 - k); g.fillStyle = '#ffffff'; g.fillRect(Math.round(cx + Math.cos(an) * rx * 0.75), Math.round(cy + Math.sin(an) * ry * 0.7), 1, 1); } g.globalAlpha = 1;
    }
    if (v1 > 540 && !(s.lock >= 1)) {
      // lanterns
      if (nt > 0.05) LY0.lanterns.forEach(([x, y], i) => halo(g, Math.round(x), Math.round(y), i === 3 ? 9 : 7, '#ff9a3c', nt * (0.16 + 0.03 * Math.sin(t * 5 + i * 3))));
    }
  }
  // ---------------------------------------------------------------- the camp fire: a small fire, simulated
  const FW2 = 17, FH = 25, heat = new Float32Array(FW2 * (FH + 1)); let fc = null, fg = null, fid = null, fireAt = 0;
  const FIREC = ['', '#7a1f1a', '#a62c1c', '#d0421c', '#ec6420', '#f98a28', '#ffae38', '#ffcf5a', '#ffe88e', '#fff8d2'].map((c) => (c ? hx(c) : null));
  function flame(t, k) {
    if (typeof document === 'undefined') return null; if (!fc) { fc = cv(FW2, FH); fg = fc.getContext('2d'); fid = fg.createImageData(FW2, FH); }
    if (t < fireAt || t - fireAt > 2.5) fireAt = t - 2.5; // (it's been burning all along)
    let drew = false; while (t - fireAt > 0.062) {
      fireAt += 0.062; drew = true;
      for (let x = 0; x < FW2; x++) { const m = Math.abs(x - 8) / 6.4; heat[FH * FW2 + x] = m < 1 ? Math.min(1, (1 - m ** 2.4) * k * R(0.86, 1.2)) : 0; }
      for (let y = 0; y < FH; y++) for (let x = 0; x < FW2; x++) { const w = (Math.random() * 3) | 0, xx = clamp(x + w - 1 + (Math.sin(t * 2.3 + y * 0.3) > 0.5 ? 1 : 0) * (Math.random() < 0.3 ? 1 : 0), 0, FW2 - 1), pull = Math.abs(x - 8) * 0.0065; heat[y * FW2 + x] = Math.max(0, heat[(y + 1) * FW2 + xx] - Math.random() * 0.041 - pull - 0.001); }
      for (let i = 0; i < FW2 * FH; i++) { const c = FIREC[Math.min(9, Math.floor(heat[i] * 10.2))], o = i * 4; if (c) { fid.data[o] = c[0]; fid.data[o + 1] = c[1]; fid.data[o + 2] = c[2]; fid.data[o + 3] = 255; } else fid.data[o + 3] = 0; }
    }
    if (drew) fg.putImageData(fid, 0, 0);
    return fc;
  }
  function fronts(out, s, v0, v1, W) {
    const f = LY0.fireat; if (WORLD.has('fire') && s.fire > 0.05 && v0 < f[0] + 12 && v1 > f[0] - 12) out.push({ y: f[1] + 4, draw: (g) => { const c = flame(s.t, s.fire); if (c) WORLD.masked(g, Math.round(f[1]) + 5, Math.round(f[0]) - 8, Math.round(f[1]) - FH + 3, FW2, FH, (q) => q.drawImage(c, Math.round(f[0]) - 8, Math.round(f[1]) - FH + 3)); } });
    if (s.beds.some((o, i) => i > 5 && o)) for (const k of ['tent:base', 'tentroof:base']) { const F = W.FRONT[k]; out.push({ y: F.sortY + 0.01, draw: (g) => W.blit2(g, k, F.x, F.y, s.nt, 1, 'y') }); }
  }
  // ---------------------------------------------------------------- over everyone: smoke, steam, embers, wings, fireflies
  const FLIES = Array.from({ length: 24 }, (_, i) => ({ x: 575 + ((i * 61.8) % 310), y: 70 + ((i * 37.3) % 118), p: i * 1.7, s: 0.5 + (i % 5) * 0.14 }));
  const WINGS = [['#ffb347', '#fff1c2'], ['#8fc7ff', '#e8f5ff'], ['#ff8fb8', '#ffe4ef'], ['#ffe066', '#fffbe0']];
  const puffs = []; let pT = 0;
  function air(g, s, v0, v1) {
    if (v1 <= 540 || s.lock >= 1) return; const t = s.t, nt = s.nt, dt = Math.min(0.1, Math.max(0, t - pT)); pT = t; const tw = s.tw != null ? s.tw : nt, f = LY0.fireat, gr = LY0.grillat, tb = LY0.tubat;
    // things that rise
    const add = (o) => { if (puffs.length < 150) puffs.push({ age: 0, ...o }); };
    if (WORLD.has('tub') && Math.random() < dt * (3.2 + (s.tub || 0) * 2.5) * (0.4 + nt * 0.9)) add({ k: 'steam', x: R(tb[0][0] + 5, tb[1][0] - 5), y: R(tb[3][1] - 1, tb[3][1] + 9), vx: R(-1.5, 2.5), vy: R(-9, -5), life: R(1.8, 3.2), z: R(1.5, 3) });
    if (s.grill && WORLD.has('grill') && Math.random() < dt * 9) add({ k: 'smoke', x: gr[0] + R(-6, 6), y: gr[1] - 1, vx: R(0, 4), vy: R(-14, -8), life: R(1.6, 2.8), z: R(1.2, 2.6) });
    if (s.fire > 0.05 && WORLD.has('fire')) { if (Math.random() < dt * 5) add({ k: 'smoke', x: f[0] + R(-3, 3), y: f[1] - 19, vx: R(0, 4), vy: R(-13, -8), life: R(1.8, 3.4), z: R(1, 2.4), a: 0.5 }); if (Math.random() < dt * 8) add({ k: 'ember', x: f[0] + R(-4, 4), y: f[1] - R(6, 14), vx: R(-5, 7), vy: R(-26, -13), life: R(0.9, 2.2), ph: Math.random() * 6 }); }
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i]; p.age += dt; const k = p.age / p.life; if (k >= 1) { puffs.splice(i, 1); continue; } p.x += (p.vx + Math.sin(t * 1.3 + p.y * 0.1) * 2) * dt; p.y += p.vy * dt;
      if (p.k === 'ember') { g.globalAlpha = (1 - k) * (Math.sin(t * 22 + p.ph) > -0.4 ? 1 : 0.4); g.fillStyle = k < 0.4 ? '#ffd27a' : '#ff7a2c'; g.fillRect(Math.round(p.x + Math.sin(t * 4 + p.ph) * 2), Math.round(p.y), 1, 1); continue; }
      const z = Math.round(p.z * (0.7 + k * 1.3)); g.globalAlpha = (p.k === 'steam' ? 0.2 : 0.27 * (p.a || 1.3)) * Math.sin(Math.min(1, k * 1.15) * 3.14); g.fillStyle = p.k === 'steam' ? (nt > 0.5 ? '#bfeef5' : '#ffffff') : nt > 0.5 ? '#8f8ea8' : '#dfe3e8'; disc(g, p.x, p.y, z, g.fillStyle);
    }
    g.globalAlpha = 1;
    // butterflies over the flowers by day
    if (tw < 0.45) for (let i = 0; i < 4; i++) { const u = t * (0.21 + i * 0.04) + i * 9, x = 700 + i * 46 + Math.sin(u) * 44 + Math.sin(u * 2.7) * 12, y = 128 + i * 9 + Math.sin(u * 1.9) * 15 + Math.sin(t * 7 + i) * 1.5, rest = Math.sin(u * 0.7 + i) > 0.86, op = rest ? Math.sin(t * 2) > 0 : Math.sin(t * 17 + i * 2) > 0; if (x < v0 - 4 || x > v1 + 4) continue; g.globalAlpha = 1 - sstep(0.3, 0.45, tw); g.fillStyle = '#3a2f38'; g.fillRect(Math.round(x), Math.round(y), 1, 2); g.fillStyle = WINGS[i][0]; if (op) { g.fillRect(Math.round(x) - 2, Math.round(y) - 1, 2, 2); g.fillRect(Math.round(x) + 1, Math.round(y) - 1, 2, 2); g.fillStyle = WINGS[i][1]; g.fillRect(Math.round(x) - 2, Math.round(y) - 1, 1, 1); g.fillRect(Math.round(x) + 2, Math.round(y) - 1, 1, 1); } else { g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 1, 2); g.fillRect(Math.round(x) + 1, Math.round(y) - 1, 1, 2); } g.globalAlpha = 1; }
    // the one Kitkat's after
    if (s.bf) { const B = s.bf, x = Math.round(B.x), y = Math.round(B.y - B.z), c = WINGS[B.c], op = Math.sin(t * (B.on ? 5 : 19)) > 0; g.fillStyle = '#2f2530'; g.fillRect(x, y - 1, 1, 3); g.fillStyle = c[0]; if (op) { g.fillRect(x - 3, y - 2, 3, 2); g.fillRect(x + 1, y - 2, 3, 2); g.fillRect(x - 2, y, 2, 1); g.fillRect(x + 1, y, 2, 1); g.fillStyle = c[1]; g.fillRect(x - 3, y - 2, 1, 1); g.fillRect(x + 3, y - 2, 1, 1); } else { g.fillRect(x - 1, y - 2, 1, 3); g.fillRect(x + 1, y - 2, 1, 3); } }
    // fireflies
    const ff = sstep(0.55, 0.95, tw); if (ff > 0.02) for (const q of FLIES) { const x = q.x + Math.sin(t * q.s * 0.6 + q.p) * 17 + Math.sin(t * 0.23 + q.p * 3) * 9, y = q.y + Math.cos(t * q.s * 0.5 + q.p * 2) * 9, k = Math.max(0, Math.sin(t * q.s * 1.5 + q.p * 5)) ** 2; if (k < 0.05 || x < v0 || x > v1) continue; const X = Math.round(x), Y = Math.round(y); g.globalCompositeOperation = 'lighter'; g.globalAlpha = ff * k * 0.24; disc(g, X, Y, 2.6, '#b7ff4a'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = ff * k; g.fillStyle = '#f1ffb0'; g.fillRect(X, Y, 1, 1); } g.globalAlpha = 1;
    // fireworks light the yard up for a moment
    if (S.flash > 0.02) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = S.flash * 0.09; g.fillStyle = '#ffd9b0'; g.fillRect(540, 0, 360, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }
  const rest = () => { key = ''; };
  return { view, room, fronts, air, fireworks, ring, state: S, rest, disc };
})();
if (typeof module !== 'undefined') module.exports = OUTDOORS;
