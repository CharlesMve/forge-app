/* FORGE shoe pictures: the side-on shot of each shoe on its tile in Customize. Each one is drawn as panels (smooth
   outlines filled in, one over another like the real thing is sewn), then lit, seamed, stitched and outlined pixel by
   pixel, in the same colours the shoe has on people's feet. Toe to the right, light from the upper left. */
const KICKSHOTS = (() => {
  const A = (typeof AV !== 'undefined') ? AV : require('./av3.js');
  const F = (typeof FIG !== 'undefined') ? FIG : require('./fig.js');
  const K = (typeof KICKS !== 'undefined') ? KICKS : require('./kicks.js');
  const W = 60, H = 44, N = W * H, TN = ['spec', 'hi', 'base', 'sh', 'deep', 'line'];
  const at = (x, y) => y * W + x, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  // a smooth line through points; a third value of 1 makes that point a corner
  function curve(pts, closed) {
    const n = pts.length, out = [], g = (i) => pts[((i % n) + n) % n], last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p1 = g(i), p2 = g(i + 1), p0 = closed || i > 0 ? g(i - 1) : p1, p3 = closed || i + 2 < n ? g(i + 2) : p2;
      const t1 = p1[2] ? [(p2[0] - p1[0]) * 0.5, (p2[1] - p1[1]) * 0.5] : [(p2[0] - p0[0]) / 2, (p2[1] - p0[1]) / 2], t2 = p2[2] ? [(p2[0] - p1[0]) * 0.5, (p2[1] - p1[1]) * 0.5] : [(p3[0] - p1[0]) / 2, (p3[1] - p1[1]) / 2];
      const m = Math.max(4, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 1.6));
      for (let k = 0; k < m; k++) { const t = k / m, a = t * t, b = a * t, h1 = 2 * b - 3 * a + 1, h2 = -2 * b + 3 * a, h3 = b - 2 * a + t, h4 = b - a; out.push([h1 * p1[0] + h2 * p2[0] + h3 * t1[0] + h4 * t2[0], h1 * p1[1] + h2 * p2[1] + h3 * t1[1] + h4 * t2[1]]); }
    }
    if (!closed) out.push(pts[n - 1].slice(0, 2));
    return out;
  }

  // which quarter-pixels of a w x h picture an outline covers (two across and two down in every pixel), worked out a row at a time
  function cover(poly, w, h) {
    const C = 2 * w, M = new Uint8Array(C * 2 * h), n = poly.length, xs = [];
    let lo = 1e9, hi = -1e9; for (const p of poly) { if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1]; }
    for (let r = Math.max(0, Math.floor(lo * 2) - 1), e = Math.min(2 * h - 1, Math.ceil(hi * 2) + 1); r <= e; r++) {
      const y = r / 2 + 0.25; xs.length = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) { const yi = poly[i][1], yj = poly[j][1]; if (yi > y !== yj > y) xs.push(((poly[j][0] - poly[i][0]) * (y - yi)) / (yj - yi) + poly[i][0]); }
      if (!xs.length) continue; xs.sort((a, b) => a - b);
      // (a quarter-pixel is inside when an odd number of crossings lie to its right)
      let k = 0; for (let c = 0; c < C; c++) { const x = c / 2 + 0.25; while (k < xs.length && xs[k] <= x) k++; if ((xs.length - k) & 1) M[r * C + c] = 1; }
    }
    return M;
  }

  // ================================================================== THE DRAWING BOARD
  function board() {
    const reg = new Array(N).fill(null), lay = new Int16Array(N).fill(-1), grp = new Array(N).fill(null), tone = new Int8Array(N).fill(2), hard = new Uint8Array(N), lift = [];
    let n = 0;
    const api = {
      // a panel. on: which group it lies on (only painted there); g: the group it makes; flat: no edge light; tex: a pattern
      fill(r, pts, o = {}) {
        const M = cover(curve(pts, true), W, H), id = n++; lift[id] = o.flat ? 0 : 1;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const q = 4 * W * y + 2 * x, c = M[q] + M[q + 1] + M[q + 2 * W] + M[q + 2 * W + 1];
          if (c < 2) continue; const i = at(x, y); if (o.on && !o.on.includes(grp[i])) continue;
          reg[i] = r; lay[i] = id; grp[i] = o.g || (o.on ? grp[i] : 'up'); hard[i] = 0; tone[i] = 2 + (o.tone || 0);
          if (o.tex) { const t = o.tex(x, y); if (typeof t === 'string') reg[i] = t; else if (t) tone[i] += t; }
        }
        return id;
      },
      // a fine line, one pixel wide with clean corners. dash: [on, off]
      line(r, t, pts, o = {}) {
        const c = curve(pts, false), px = []; for (const [x, y] of c) { const X = Math.floor(x + 1e-6), Y = Math.floor(y + 1e-6), q = px[px.length - 1]; if (!q || q[0] !== X || q[1] !== Y) px.push([X, Y]); }
        const cl = px.filter((p, i) => { const a = px[i - 1], b = px[i + 1]; return !(a && b && Math.abs(a[0] - b[0]) === 1 && Math.abs(a[1] - b[1]) === 1 && (p[0] === a[0] || p[1] === a[1]) && (p[0] === b[0] || p[1] === b[1]) && !p.cut && ((p.cut = true), true)); });
        cl.forEach(([x, y], k) => { if (o.dash && k % (o.dash[0] + o.dash[1]) >= o.dash[0]) return; api.dot(r, t, x, y, o); });
      },
      dot(r, t, x, y, o = {}) { if (!on(x, y)) return; const i = at(x, y); if (!reg[i] && !o.free) return; if (o.on && !o.on.includes(grp[i])) return; if (r) reg[i] = r; tone[i] = t; hard[i] = 1; if (!grp[i]) grp[i] = o.g || 'up'; if (lay[i] < 0) lay[i] = n; },
      done(pal) {
        const T = tone.slice(), out = new Array(N).fill(null);
        // light: each column of a group goes from lit at the top to shaded at the bottom; panels catch light on their top
        // edge and drop a soft shadow on whatever they lie over
        const top = {}, bot = {};
        for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { const g = grp[at(x, y)]; if (!g) continue; const k = g + x; if (top[k] == null) top[k] = y; bot[k] = y; }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = at(x, y); if (!reg[i] || hard[i]) continue; const g = grp[i], k = g + x, h = bot[k] - top[k] + 1, u = (y - top[k] + 0.5) / h; let d = 0;
          if (g === 'up') { if (u < 0.2) d = -1; else if (u > 0.86) d = 1; }
          if (g === 'up' && !(on(x + 1, y) && reg[i + 1]) && u > 0.3) d = Math.max(d, 1);
          const up = on(x, y - 1) ? i - W : -1, lf = on(x - 1, y) ? i - 1 : -1;
          if (up >= 0 && lay[up] >= 0 && lay[up] !== lay[i] && grp[up] === g) { if (lay[up] > lay[i]) d = Math.max(d, 1); else if (lift[lay[i]]) d = -1; }
          else if (lf >= 0 && lay[lf] >= 0 && lay[lf] !== lay[i] && grp[lf] === g) { if (lay[lf] > lay[i]) d = Math.max(d, 1); }
          if (up >= 0 && grp[up] && grp[up] !== g && lay[up] > lay[i]) d = Math.max(d, 1);
          T[i] = Math.max(1, Math.min(4, T[i] + d));
        }
        const hex = (i, t) => { const p = pal[reg[i]]; return p[TN[t]] || p.base; };
        for (let i = 0; i < N; i++) if (reg[i]) out[i] = hex(i, Math.max(0, Math.min(5, T[i])));
        // a dark line all the way round, softer on the lit side
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = at(x, y); if (reg[i]) continue; let b = -1, lit = false; for (const [a, c] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (on(x + a, y + c) && reg[at(x + a, y + c)]) { b = at(x + a, y + c); lit = c > 0 || a > 0; break; } if (b >= 0) out[i] = lit ? A.mix(pal[reg[b]].line, pal[reg[b]].deep, 0.35) : pal[reg[b]].line; }
        return out;
      },
    };
    return api;
  }

  // ================================================================== PARTS SHARED BY SHOES
  // laces: bars across the throat from the top eyelet down to the toe, each with its shadow and an eyelet at the near end
  function laces(b, from, to, n, o = {}) {
    const w = o.w || 5, rise = o.rise == null ? 0.5 : o.rise;
    for (let k = 0; k < n; k++) {
      const t = n > 1 ? k / (n - 1) : 0, x = Math.round(from[0] + (to[0] - from[0]) * t), y = Math.round(from[1] + (to[1] - from[1]) * t);
      for (let q = 0; q < w; q++) { const yy = y - Math.floor(q * rise); b.dot(null, 4, x + q, yy + 1); b.dot('l', q === 0 ? 3 : q < w - 2 ? 1 : 2, x + q, yy, { free: q > 1 }); }
      b.dot(o.eye || null, o.eye ? 2 : 4, x - 1, y);
    }
  }
  // two slanted bars, FORGE's own mark
  const bars = (b, r, x, y, h = 7, w = 3, gap = 5, lean = 0.55) => { for (const q of [0, gap]) b.fill(r, [[x + q + h * lean, y, 1], [x + q + w + h * lean, y, 1], [x + q + w, y + h, 1], [x + q, y + h, 1]], { on: ['up'], flat: true }); };
  const mesh = (x, y) => ((x + y) % 2 && x % 2 ? 1 : 0);
  const foxed = (b, o = {}) => { // a thick rubber sole wrapped round, with a fine line in it
    b.fill('s', [[3, 32, 1], [56.6, 32, 1], [57.6, 35], [56, 39, 1], [4, 39, 1], [2.6, 36]], { g: 'sole', flat: true }); if (o.line !== false) b.line(o.r || 's', o.r ? 2 : 3, [[3, 35], [57, 35]], { on: ['sole'] });
    for (let x = 4; x < 56; x++) b.dot('s', 3, x, 38, { on: ['sole'] }); };

  // ================================================================== THE SHOES
  const LOWUP = [[5, 33, 1], [4.6, 24], [6.5, 15], [9, 13.4, 1], [14, 17.4], [20, 17], [24, 12.6, 1], [28, 13.4], [36, 20], [44, 23.6], [52, 25.6], [56.4, 30], [56.5, 34, 1]];
  const lining = (b, x0, y0, x1, y1, d = 3) => b.fill('i', [[x0, y0, 1], [(x0 + x1) / 2, y0 - d], [x1, y1, 1], [(x0 + x1) / 2, Math.max(y0, y1) + 3]], { g: 'in', flat: true, tone: 2 });
  const tongue = (b, pts) => b.fill('i', pts, { g: 'in' });
  const DRAW = {
    low(b) {
      lining(b, 8, 14.5, 25, 13.5); tongue(b, [[20, 15, 1], [21, 8.5], [25, 6.5, 1], [28.5, 8.5], [31, 15, 1]]);
      b.fill('m', LOWUP);
      b.fill('a', [[4, 25, 1], [5, 13], [9, 12, 1], [13.6, 16.6, 1], [13, 21], [10, 26, 1]], { on: ['up'] });
      b.fill('m', [[22, 15, 1], [25, 12], [40, 22], [42, 25.4, 1], [36, 25], [28, 20]], { on: ['up'] });
      b.line(null, 3, [[13.5, 17.6], [17, 26], [20, 33]], { on: ['up'] }); b.line(null, 3, [[41, 25.6], [38, 29], [38, 33]], { on: ['up'] });
      b.line(null, 1, [[15, 18], [18.4, 26], [21.4, 33]], { on: ['up'], dash: [1, 1] });
      for (const [x, y] of [[45, 26], [47, 27], [49, 28], [46, 28], [48, 29], [44, 27.6]]) b.dot(null, 3, x, Math.floor(y));
      b.fill('s', [[3.5, 33, 1], [57, 33, 1], [57.8, 35.4], [55.6, 39, 1], [5, 39, 1], [3, 36]], { g: 'sole', flat: true });
      b.line('s', 3, [[4, 35], [57, 35]], { on: ['sole'], dash: [2, 1] }); for (let x = 5; x < 56; x++) b.dot('s', 3, x, 38, { on: ['sole'] });
      laces(b, [24, 16], [36, 24], 5); b.dot('a', 2, 24, 9); b.dot('a', 2, 25, 9); b.dot('a', 2, 24, 10); b.dot('a', 2, 25, 10);
    },
    varsity(b) {
      lining(b, 8, 14, 25, 13); tongue(b, [[19.5, 15, 1], [20.5, 7.5], [25, 5.4, 1], [29, 7.6], [31, 15, 1]]);
      b.fill('m', LOWUP);
      b.fill('a', [[4, 34, 1], [4.4, 14], [9, 12, 1], [14, 17, 1], [14.5, 22], [18.5, 28], [18, 34, 1]], { on: ['up'] });
      b.fill('a', [[38, 34, 1], [37.6, 28.4], [44, 27], [50, 28.4], [54, 25.6, 1], [58, 30], [58, 34, 1]], { on: ['up'] });
      b.fill('a', [[17.5, 16.4, 1], [25, 11.6], [42, 22.4], [43.5, 25.8, 1], [37.5, 26.4], [29, 20.8], [21, 20, 1]], { on: ['up'] });
      bars(b, 'x', 22.4, 23.6, 8, 3, 6, 0.7);
      b.line(null, 1, [[13, 18.4], [13.6, 22.6], [17, 28.4], [16.8, 33]], { on: ['up'], dash: [1, 1] }); b.line(null, 1, [[39.2, 33], [39, 29.4], [44, 28.2], [50, 29.6], [54, 27]], { on: ['up'], dash: [1, 1] }); b.line(null, 1, [[21.4, 19], [29, 19.6], [37.4, 25.2]], { on: ['up'], dash: [1, 1] });
      for (const [x, y] of [[45, 24], [47, 25], [49, 26], [46, 26], [48, 27]]) b.dot(null, 3, x, y);
      b.fill('s', [[3.6, 33, 1], [57, 33, 1], [57.8, 35.4], [56, 38, 1], [4, 38, 1], [3, 35.6]], { g: 'sole', flat: true }); b.line('s', 3, [[4, 35], [57, 35]], { on: ['sole'], dash: [2, 1] });
      b.fill('o', [[4, 37.4, 1], [56.5, 37.4, 1], [55, 39.4, 1], [5, 39.4, 1]], { g: 'sole', flat: true });
      laces(b, [24, 15], [37, 24], 5);
    },
    deck(b) {
      lining(b, 9, 17, 25, 15.4, 2.4); tongue(b, [[20, 17, 1], [21.5, 10.5], [25.5, 9, 1], [29, 11], [31, 17, 1]]);
      b.fill('a', [[5, 33, 1], [5, 25], [7, 18], [10, 16.4, 1], [15, 19.6], [21, 18.6], [25, 15, 1], [30, 17], [38, 22.6], [46, 25], [53, 27], [56.6, 31], [56.6, 34, 1]]);
      b.fill('m', [[4, 34, 1], [4.6, 18], [10, 15, 1], [14, 18.8, 1], [13.4, 24], [16.6, 30], [16.4, 34, 1]], { on: ['up'] });
      b.fill('m', [[36, 34, 1], [38.6, 28.6], [44, 25.4], [47, 24, 1], [58, 28], [58, 34, 1]], { on: ['up'] });
      b.fill('m', [[18, 19.6, 1], [25, 14], [41, 23.4], [43, 25.6, 1], [38, 27.4], [30, 22.4], [22, 22, 1]], { on: ['up'] });
      b.line('k', 2, [[12.6, 19.6], [12, 24], [15.2, 30], [15, 33]], { on: ['up'], dash: [1, 1] }); b.line('k', 2, [[37.6, 33], [39.8, 29.4], [45, 26.4]], { on: ['up'], dash: [1, 1] }); b.line('k', 2, [[22, 21], [30, 21.4], [38, 26.2]], { on: ['up'], dash: [1, 1] });
      b.line('a', 3, [[19, 24], [26, 26], [34, 30]], { on: ['up'], dash: [2, 1] });
      foxed(b); b.fill('k', [[4, 33, 1], [8, 33.2, 1], [8, 36, 1], [4, 36, 1]], { on: ['sole'], flat: true }); b.dot('x', 2, 5, 34); b.dot('x', 2, 6, 34);
      laces(b, [24, 18], [37, 25], 5);
    },
    slipon(b) {
      lining(b, 9, 18, 30, 17.6, 3);
const chk = (x, y) => ((Math.floor((x - 5) / 4) + Math.floor((y - 17) / 4)) % 2 ? 'a' : 0);
      b.fill('m', [[5, 33, 1], [5, 25], [7, 19], [10, 17, 1], [17, 20.4], [24, 20], [29, 16.6, 1], [34, 18.6], [42, 22.8], [50, 25], [55.6, 28.4], [57, 34, 1]], { tex: chk });
      b.fill('i', [[22.4, 20.4, 1], [28, 17.8, 1], [32.6, 20.6, 1], [30, 25.6], [26, 25.6]], { on: ['up'], tone: 1 }); for (const x of [25, 27, 29]) b.line('i', 4, [[x + 1, 20], [x, 25]], { on: ['up'] });
      b.fill('i', [[4, 20, 1], [9, 16], [16, 19.6], [24, 19.4], [30, 15.6, 1], [31, 17.4, 1], [24, 21.6], [16, 21.8], [9, 18.6], [5.6, 22, 1]], { on: ['up'] });
      b.line('m', 3, [[33, 21.6], [36, 26], [35, 33]], { on: ['up'], dash: [2, 1] });
      foxed(b); b.fill('k', [[4, 33, 1], [8, 33.2, 1], [8, 36, 1], [4, 36, 1]], { on: ['sole'], flat: true });
    },
    retro(b) {
      lining(b, 8, 13, 26, 12); tongue(b, [[20, 15, 1], [21, 6.4], [26, 4.4, 1], [30, 7], [32, 15, 1]]);
      b.fill('m', [[6, 32, 1], [5, 24], [6.4, 14], [9.4, 11.6, 1], [14, 16], [20, 16], [25, 11, 1], [30, 13], [38, 19.6], [46, 22.6], [54, 25], [58, 29.4], [58, 34, 1], [30, 36, 1], [6, 34, 1]], { tex: mesh });
      b.fill('a', [[4, 36, 1], [4.4, 26], [10, 24], [18, 28.4], [28, 30], [38, 28], [44, 25], [47, 22, 1], [59, 26], [59, 36, 1]], { on: ['up'] });
      b.fill('m', [[43, 28.6, 1], [47, 24.6], [53, 26], [55, 28.6], [50, 30]], { on: ['up'], tex: mesh });
      b.fill('a', [[17, 16.6, 1], [25, 10], [41, 20.6], [42.6, 23.4, 1], [36.4, 24.6], [28, 19.4], [20.6, 19.4, 1]], { on: ['up'] });
      b.fill('a', [[5, 24, 1], [5, 13], [9.4, 10.6, 1], [13, 15, 1], [13, 20], [10, 25, 1]], { on: ['up'] }); b.fill('x', [[4, 17, 1], [5.4, 11.6], [9.4, 10, 1], [11.4, 13.6, 1], [8, 17.6, 1]], { on: ['up'] });
      // speed lines, swept back from the laces to the heel
      b.fill('x', [[28, 19.6, 1], [31.6, 21.8, 1], [24, 29.4], [17, 31.4, 1], [15, 29.4, 1], [22, 26.4]], { on: ['up'], flat: true });
b.fill('x', [[35.6, 23.6, 1], [37.8, 24.6, 1], [32.6, 29.6], [28, 32, 1], [25.6, 31.4, 1], [31, 28]], { on: ['up'], flat: true });
      b.fill('s', [[2.6, 31.4, 1], [12, 32], [24, 34], [38, 33.4], [52, 31.4], [59, 30.4, 1], [59, 34], [56, 37.6, 1], [5, 38, 1], [2, 35]], { g: 'sole', flat: true });
      b.fill('k', [[7, 33.6, 1], [16, 34.6, 1], [14, 37, 1], [6.4, 36.6, 1]], { on: ['sole'] }); b.line('s', 3, [[17, 34.6], [26, 36], [40, 35.6], [57, 33]], { on: ['sole'] }); b.dot('k', 0, 9, 34); b.dot('k', 1, 10, 34);
      b.fill('o', [[4, 37, 1], [24, 37.4], [56.4, 36.6, 1], [54, 39.6, 1], [32, 39.4, 1], [31, 38.2, 1], [25, 38.2, 1], [24, 39.6, 1], [5, 39.6, 1]], { g: 'sole', flat: true }); for (let x = 6; x < 54; x += 3) b.dot('o', 4, x, 39, { on: ['sole'] });
      laces(b, [24, 14], [37, 22], 5); b.fill('x', [[22.6, 7.6, 1], [27, 6.4, 1], [28, 9.4, 1], [23, 10.4, 1]], { on: ['in'], flat: true });
    },
    runner(b) {
      lining(b, 8, 12, 26, 11); tongue(b, [[20, 14, 1], [21, 5.6], [26, 3.6, 1], [30, 6], [32, 14, 1]]);
      b.fill('m', [[6, 29, 1], [5, 22], [6, 12.6], [9.4, 10.4, 1], [14, 15], [20, 15], [25, 10, 1], [30, 12], [38, 18.6], [46, 21.4], [54, 23.4], [58, 27.4], [58, 31, 1], [30, 35, 1], [6, 31, 1]], { tex: mesh });
      b.fill('a', [[4, 36, 1], [4, 13], [9.4, 9.6, 1], [13.4, 14.4, 1], [14, 20], [20, 25.4], [30, 27], [38, 25], [44, 22.6], [48, 20.6, 1], [60, 24], [60, 36, 1]], { on: ['up'] });
      b.fill('m', [[43.4, 25.6, 1], [48, 22.6], [54, 24.6], [55.4, 27.4], [49, 28.4]], { on: ['up'], tex: mesh }); b.fill('m', [[6, 19, 1], [8, 13.6, 1], [11.6, 16.6, 1], [11, 21, 1]], { on: ['up'], tex: mesh });
      b.fill('a', [[17, 15.6, 1], [25, 9], [41, 19.4], [42, 22.4, 1], [36, 23.4], [28, 18.4], [20.6, 18.6, 1]], { on: ['up'] });
      bars(b, 'x', 18.6, 19.4, 6, 2.6, 5, 0.7);
      b.fill('s', [[2, 26.6, 1], [8, 26], [15, 29.6], [27, 31], [40, 29.6], [52, 27.6], [58.4, 27, 1], [58.8, 32], [56.8, 36.6, 1], [4, 37, 1], [1.4, 32]], { g: 'sole', flat: true });
      b.fill('a', [[17, 33.4, 1], [29, 32.8], [41, 32.8, 1], [38, 35.4], [21, 35.6]], { on: ['sole'], flat: true }); b.line('s', 3, [[3, 30], [13, 32.6], [20, 32]], { on: ['sole'] }); b.line('s', 3, [[40, 32], [50, 31], [59, 30]], { on: ['sole'] }); b.line('s', 3, [[44, 34.6], [52, 34], [58, 33]], { on: ['sole'] }); b.line('s', 3, [[4, 33.6], [10, 35], [16, 35.4]], { on: ['sole'] });
      b.fill('x', [[4, 36.4, 1], [57.6, 36, 1], [55, 39.6, 1], [5, 39.6, 1]], { g: 'sole', flat: true }); for (let x = 7; x < 55; x += 4) { b.dot('x', 4, x, 39, { on: ['sole'] }); b.dot('x', 4, x, 38, { on: ['sole'] }); }
      laces(b, [24, 13], [37, 21], 5);
    },
    skatehi(b) {
      lining(b, 11, 6.4, 29, 5.4, 2); tongue(b, [[23, 9, 1], [24, 2.6], [29, 1.4, 1], [32.4, 4], [33, 10, 1]]);
      b.fill('a', [[5, 33, 1], [5, 26], [8, 18], [9, 9], [11, 5.4, 1], [18, 7.6], [28, 5.8, 1], [31, 10], [35, 17], [42, 22.4], [51, 25], [56.6, 29.6], [56.6, 34, 1]]);
      b.fill('m', [[7, 5, 1], [30, 4, 1], [33, 14.6, 1], [27, 15.6], [16, 16.4], [6, 16, 1]], { on: ['up'] }); for (const y of [9, 12, 15]) b.line('m', y === 15 ? 4 : 3, [[8, y + 0.6], [18, y + 1.4], [27, y]], { on: ['up'] });
      b.fill('m', [[4, 34, 1], [4, 17, 1], [14, 17, 1], [13, 24], [16.6, 30], [16.4, 34, 1]], { on: ['up'] }); b.fill('m', [[36, 34, 1], [38, 28.6], [43.6, 24.6], [45, 21, 1], [58, 25], [58, 34, 1]], { on: ['up'] });
      b.fill('m', [[25, 5.4, 1], [30, 5], [36, 16.6], [44, 23.6, 1], [38.4, 26.4], [31, 19.4]], { on: ['up'] });
      b.line('k', 2, [[12.6, 18], [11.8, 24], [15.2, 30], [15, 33]], { on: ['up'], dash: [1, 1] }); b.line('k', 2, [[37.4, 33], [39.2, 29.4], [44.6, 25.6]], { on: ['up'], dash: [1, 1] }); b.line('k', 2, [[27, 16.6], [30.6, 21], [37.6, 27]], { on: ['up'], dash: [1, 1] });
      bars(b, 'k', 17.4, 20.6, 8, 2.4, 5, 0.6);
      foxed(b); b.fill('k', [[4, 33, 1], [8, 33.2, 1], [8, 36, 1], [4, 36, 1]], { on: ['sole'], flat: true }); b.dot('x', 2, 5, 34); b.dot('x', 2, 6, 34);
      laces(b, [26, 8], [38, 25], 7);
    },
    canvas(b) {
      lining(b, 11, 6, 28, 5, 2); tongue(b, [[22, 9, 1], [23.4, 2], [28, 0.8, 1], [31.6, 3.6], [32.4, 10, 1]]);
      b.fill('m', [[6, 33, 1], [5.6, 26], [8, 18], [9.4, 9], [11, 5, 1], [18, 6.6], [27.4, 5.2, 1], [30, 10], [34, 17], [41, 23], [50, 25.4], [55.6, 29], [56, 34, 1]]);
      b.line('l', 2, [[11, 6], [10, 14], [8, 22], [7.6, 33]], { on: ['up'], dash: [1, 1] }); b.line(null, 3, [[13, 7], [12, 14], [10, 22], [10, 33]], { on: ['up'] });
      b.line('l', 2, [[24.6, 7], [28, 15], [35.6, 24], [36, 33]], { on: ['up'], dash: [1, 1] }); b.line(null, 3, [[11.4, 8.4], [18, 9.4], [25, 8.4]], { on: ['up'] });
      b.fill('s', [[43, 34, 1], [43.6, 28.6], [46.4, 24, 1], [57, 27], [58, 34, 1]], { on: ['up'] }); b.line('s', 3, [[45, 33], [45.4, 29], [47.4, 26]], { on: ['up'] });
      // a stitched label on the ankle
      b.fill('k', [[14, 11, 1], [22, 11, 1], [22, 19, 1], [14, 19, 1]], { on: ['up'], flat: true }); for (const [x, y] of [[14, 11], [21, 11], [14, 18], [21, 18]]) b.dot('m', 2, x, y); for (const [x, y] of [[16, 12], [17, 12], [18, 12], [19, 12], [16, 13], [16, 14], [17, 14], [18, 14], [16, 15], [16, 16], [16, 17]]) b.dot('x', 2, x, y);
      b.fill('s', [[3.6, 32, 1], [57.4, 32, 1], [58, 35], [56.4, 39, 1], [4.4, 39, 1], [3, 36]], { g: 'sole', flat: true }); b.line('x', 2, [[4, 34], [58, 34]], { on: ['sole'] }); for (let x = 5; x < 57; x++) b.dot('x', 2, x, 38, { on: ['sole'] });
      for (let x = 47; x < 57; x += 2) { b.dot('s', 3, x, 35, { on: ['sole'] }); b.dot('s', 3, x + 1, 36, { on: ['sole'] }); }
      laces(b, [25, 8], [38, 25], 7, { eye: 'l' });
    },
    court(b) {
      lining(b, 10, 5.4, 28, 4.4, 2); tongue(b, [[21, 9, 1], [22.6, 1.8], [28, 0.4, 1], [32, 3], [33, 10, 1]]);
      b.fill('m', [[5, 33, 1], [4.6, 25], [7, 16], [8.6, 8], [10.6, 4.4, 1], [18, 6.6], [27, 4.6, 1], [31, 11], [36, 18], [44, 23], [52, 25.4], [56.6, 30], [56.6, 34, 1]]);
      b.fill('a', [[6, 4, 1], [29, 3, 1], [32, 11.4, 1], [26, 12.4], [16, 12.6], [6, 11.6, 1]], { on: ['up'] }); b.fill('x', [[7, 8.4, 1], [18, 10], [28, 8.4, 1], [29, 11, 1], [18, 12.6], [7, 11, 1]], { on: ['up'], flat: true });
      b.fill('a', [[4, 34, 1], [4, 18], [8, 16, 1], [13, 19.4, 1], [14.6, 24], [18.6, 29], [18.4, 34, 1]], { on: ['up'] });
      b.fill('a', [[38, 34, 1], [37.8, 28.4], [44, 26.6], [50, 28], [54, 25, 1], [58, 29], [58, 34, 1]], { on: ['up'] });
      b.fill('a', [[24, 11.4, 1], [31, 9, 1], [37, 17.4], [44.6, 23.6], [44, 26, 1], [37.6, 26.6], [30, 19.6]], { on: ['up'] });
      bars(b, 'x', 21, 21.6, 9.6, 3, 6, 0.66);
      b.line(null, 1, [[12, 20.6], [13.6, 25], [17.2, 29.4], [17, 33]], { on: ['up'], dash: [1, 1] }); b.line(null, 1, [[39.4, 33], [39.2, 29.4], [44, 28], [50, 29.2], [54, 26.6]], { on: ['up'], dash: [1, 1] }); b.line(null, 1, [[26, 13], [31, 19], [37.6, 25.2]], { on: ['up'], dash: [1, 1] });
      for (const [x, y] of [[46, 24], [48, 25], [50, 26], [47, 26]]) b.dot(null, 3, x, y);
      b.fill('s', [[3.6, 33, 1], [57, 33, 1], [57.8, 35.4], [56, 38, 1], [4, 38, 1], [3, 35.6]], { g: 'sole', flat: true }); b.line('s', 3, [[4, 35], [57, 35]], { on: ['sole'], dash: [2, 1] });
      b.fill('o', [[4, 37.4, 1], [56.5, 37.4, 1], [55, 39.4, 1], [5, 39.4, 1]], { g: 'sole', flat: true });
      laces(b, [27, 7], [39, 24], 7);
    },
    boots(b) {
      lining(b, 10, 4, 29, 3, 2); tongue(b, [[23, 8, 1], [24.4, 1.4], [29.4, 0.6, 1], [33, 3.6], [33, 10, 1]]);
      b.fill('m', [[5.4, 32, 1], [5.6, 24], [8, 15], [8.6, 7], [10, 3.6, 1], [18, 5], [28, 3.6, 1], [31.6, 10], [34.6, 17], [40, 20.6], [50, 21.4], [56, 25.6], [57, 32, 1]]);
      b.fill('a', [[5, 2, 1], [30, 1, 1], [32.6, 9, 1], [26, 9.6], [16, 10], [6, 9.4, 1]], { on: ['up'] }); for (const x of [13, 17, 21, 25]) b.line('a', 3, [[x, 4], [x + 0.4, 9]], { on: ['up'] });
      b.line('l', 2, [[25, 11], [27, 17], [32, 22.4], [33, 32]], { on: ['up'], dash: [1, 1] }); b.line('l', 2, [[23.4, 11], [25.4, 18], [30, 23.4], [31, 32]], { on: ['up'], dash: [1, 1] });
      b.line('l', 2, [[34, 23.6], [41, 22.8], [44, 26], [44, 32]], { on: ['up'], dash: [1, 1] }); b.line(null, 3, [[32.6, 21.6], [36, 22.4], [42, 21.4]], { on: ['up'] });
      b.line('l', 2, [[7, 20], [12, 20.6], [15.4, 25], [15.6, 32]], { on: ['up'], dash: [1, 1] }); b.line(null, 3, [[7, 18.6], [13, 19.2], [17, 24.6], [17.2, 32]], { on: ['up'] });
      b.fill('m', [[44, 23.4, 1], [50, 22.6], [53, 25], [47, 25.4]], { on: ['up'], tone: -1, flat: true });
      b.fill('k', [[3.6, 31, 1], [30, 32], [58, 30.6, 1], [58.4, 33.6, 1], [30, 34.6], [3.4, 33.8, 1]], { g: 'sole', flat: true }); b.line('k', 4, [[4, 32.4], [30, 33.4], [58, 32]], { on: ['sole'], dash: [1, 2] });
      b.fill('o', [[3.4, 33.6, 1], [30, 34.4], [58.6, 33.4, 1], [58, 39.6, 1], [25, 39.6, 1], [23.6, 37.6, 1], [19.6, 37.6, 1], [18.6, 39.6, 1], [4, 39.6, 1]], { g: 'sole', flat: true }); for (let x = 6; x < 58; x += 4) if (x < 18 || x > 24) for (const y of [37, 38, 39]) b.dot('o', 5, x, y, { on: ['sole'] });
      for (let x = 5; x < 57; x += 1) b.dot('o', 1, x, 35, { on: ['sole'] });
      laces(b, [27, 6], [33, 20], 6, { eye: 'k' });
    },
    leather(b) {
      lining(b, 9, 18, 27, 16.6, 2.6); tongue(b, [[23, 17, 1], [25, 12.4], [28.6, 12, 1], [31, 14], [32, 19, 1]]);
      b.fill('m', [[6, 33, 1], [5.6, 26], [7.4, 19], [10, 17, 1], [16, 20], [22, 19.6], [27.4, 15.8, 1], [32, 18], [38, 23], [47, 25.6], [55, 28.4], [59, 32], [58.6, 34, 1]]);
      b.fill('m', [[19, 20, 1], [27.4, 14.8, 1], [36, 21], [37.6, 25.6, 1], [31, 27.6], [23, 25.4]], { on: ['up'] });
      b.line(null, 3, [[13.4, 20], [13.6, 26], [17, 34]], { on: ['up'] }); b.line(null, 4, [[43.6, 25], [42, 29], [43.4, 34]], { on: ['up'] }); b.line(null, 3, [[45, 25.8], [43.6, 29], [45, 34]], { on: ['up'], dash: [1, 1] });
      b.line(null, 4, [[22.6, 25.6], [31, 28.4], [38, 26.2]], { on: ['up'], dash: [1, 1] });
      // the shine
      b.line(null, 0, [[47.6, 27.6], [51, 28.4], [54, 29.8]], { on: ['up'] }); b.line(null, 1, [[47, 28.6], [50, 29.4], [53, 30.8]], { on: ['up'] }); b.line(null, 1, [[8, 21], [7.4, 25], [7.6, 28]], { on: ['up'] }); b.dot(null, 0, 8, 22); b.dot(null, 0, 8, 23);
      b.fill('s', [[4.6, 33, 1], [20, 34], [34, 33.8], [59.6, 32.6, 1], [59.4, 34.8, 1], [46, 37], [32, 36.4], [21, 34.8], [18, 36, 1], [5, 36, 1]], { g: 'sole', flat: true }); b.line('s', 1, [[5, 33.4], [20, 34.4], [40, 34.4], [59, 33]], { on: ['sole'] });
      b.fill('o', [[4.8, 35, 1], [18, 35, 1], [17.6, 39.4, 1], [5, 39.4, 1]], { g: 'sole' }); b.line('o', 4, [[5, 37], [18, 37]], { on: ['sole'] });
      b.fill('o', [[30, 36, 1], [46, 36.4], [57, 35, 1], [52, 38], [44, 39.4, 1], [33, 39, 1]], { g: 'sole', flat: true });
      laces(b, [25, 18], [32, 23], 4, { w: 4 });
    },
    clogs(b) {
      // open at the back: the footbed runs under the heel, and the inside shows
      b.fill('s', [[4, 28, 1], [6, 25.4], [12, 27.6], [22, 29.4], [30, 28, 1], [30, 34, 1], [4, 34, 1]], { g: 'sole', flat: true, tone: -1 }); b.line('s', 3, [[7, 27.4], [14, 29.4], [24, 31]], { on: ['sole'] });
      b.fill('i', [[17, 28, 1], [20, 18], [25, 14.4, 1], [30, 16], [30, 31, 1], [18, 31, 1]], { g: 'in', flat: true, tone: 2 });
      b.fill('m', [[18.6, 33, 1], [19.6, 26], [24, 19], [27.6, 13.6, 1], [33, 12.6], [42, 15], [51, 20], [56.6, 27], [57, 33, 1]]);
      b.line(null, 3, [[26, 17.4], [22, 24], [21, 32]], { on: ['up'], dash: [1, 1] }); b.line(null, 1, [[36, 14.6], [44, 17.6], [50, 22]], { on: ['up'] }); b.line(null, 1, [[36, 15.6], [43, 18.4], [48, 22]], { on: ['up'], dash: [2, 1] });
      b.fill('m', [[20, 25, 1], [28, 17.4], [31.4, 12, 1], [36.6, 12.6, 1], [33, 21], [24, 29.6], [20.6, 30, 1]], { on: ['up'] }); b.line(null, 3, [[22, 28.6], [31, 21], [35, 13.6]], { on: ['up'], dash: [1, 1] });
      b.fill('k', [[25.6, 20.4, 1], [30, 16.4, 1], [32.4, 19.4, 1], [28, 23.6, 1]], { on: ['up'] }); b.fill('m', [[27.4, 20.6, 1], [29.8, 18.4, 1], [30.8, 19.6, 1], [28.4, 21.8, 1]], { on: ['up'], flat: true }); b.line('k', 1, [[27, 22], [31, 17.8]], { on: ['up'] });
      b.fill('s', [[3, 31, 1], [18, 32], [40, 32.4], [58, 31, 1], [59, 34], [57, 37, 1], [4, 37, 1], [2.6, 34]], { g: 'sole', flat: true }); for (let x = 5; x < 57; x += 1) if ((x * 7 + 3) % 5 < 2) b.dot('s', x % 3 ? 3 : 1, x, 33 + ((x * 5) % 3), { on: ['sole'] });
      b.fill('o', [[3.6, 36.4, 1], [57.6, 36.4, 1], [56, 39.6, 1], [5, 39.6, 1]], { g: 'sole', flat: true }); for (let x = 7; x < 55; x += 4) b.dot('o', 4, x, 39, { on: ['sole'] });
    },
    slides(b) {
      b.fill('s', [[3, 32, 1], [6, 27.6], [14, 30], [30, 31.4], [48, 30.6], [57, 29.4], [58, 33, 1], [30, 35, 1]], { g: 'in', flat: true, tone: 1 }); for (let x = 7; x < 24; x += 2) b.dot('s', 4, x, 30 + (x > 14 ? 1 : 0), { on: ['in'] });
      b.fill('m', [[21, 35, 1], [23, 25], [28, 16.6, 1], [34, 13.6], [42, 14.4], [47.4, 18, 1], [50, 25], [50, 35, 1]]);
      b.fill('x', [[24, 27, 1], [27.6, 19.6], [34, 17], [42, 17.4], [47, 20, 1], [49, 26, 1], [42, 23.4], [34, 23], [28, 25]], { on: ['up'] });
      b.fill('m', [[33, 19.6, 1], [34.6, 18.6, 1], [32.6, 22.4, 1], [31, 23, 1]], { on: ['up'], flat: true }); b.fill('m', [[38, 19, 1], [39.8, 19, 1], [38.4, 22.6, 1], [36.6, 22.6, 1]], { on: ['up'], flat: true });
      b.line(null, 3, [[23, 31], [28, 30], [40, 30], [49.6, 31.4]], { on: ['up'], dash: [1, 1] });
      b.fill('s', [[2.6, 31, 1], [16, 33.4], [30, 34.2], [46, 33.6], [58.6, 31.6, 1], [59, 35], [57, 39.4, 1], [5, 39.4, 1], [2, 35]], { g: 'sole', flat: true }); b.line('s', 3, [[3.4, 34.6], [16, 36.4], [30, 37], [58, 35]], { on: ['sole'] }); for (let x = 6; x < 57; x += 3) b.dot('s', 4, x, 39, { on: ['sole'] });
    },
  };
  const REG = { m: 'K1', a: 'K2', x: 'K3', l: 'KL', s: 'KS', o: 'KS2', i: 'KI', k: 'K4' };
  const cache = new Map();
  // the picture for a style in one of its colourways: { w, h, px } with a colour per pixel (null: nothing there)
  function shot(id, k) {
    const key = `${id}|${k}`; if (cache.has(key)) return cache.get(key);
    const pal0 = {}; K.palette({ shoe: id, shoeWay: k }, pal0); const pal = {}; for (const [c, r] of Object.entries(REG)) pal[c] = pal0[K.KR[r]];
    const b = board(); DRAW[id](b); const r = { w: W, h: H, px: b.done(pal) }; cache.set(key, r); return r;
  }
  void F;
  return { shot, W, H, DRAW, curve, cover };
})();
if (typeof module !== 'undefined') module.exports = KICKSHOTS;
