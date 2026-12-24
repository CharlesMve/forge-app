/* FORGE clothing pictures: each piece laid flat, as on its tile in Customize. Panels are cut like the real thing (sleeves,
   body, ribs, hood or collar), then lit from the upper left, creased, stitched and outlined pixel by pixel, in the very
   colours it has when somebody wears it. */
const WEARSHOTS = (() => {
  const A = (typeof AV !== 'undefined') ? AV : require('./av3.js');
  const WR = (typeof WEAR !== 'undefined') ? WEAR : require('./wear.js');
  const KS = (typeof KICKSHOTS !== 'undefined') ? KICKSHOTS : require('./kickshots.js');
  const { curve, cover } = KS, { R } = A, RG = WR.RG;
  const W = 64, H = 60, N = W * H, CX = 32, TN = ['spec', 'hi', 'base', 'sh', 'deep', 'line'];
  const at = (x, y) => y * W + x, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const hash = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const mir = (pts) => pts.map(([x, y, c]) => (c ? [2 * CX - x, y, c] : [2 * CX - x, y]));
  // a whole outline from its left half (top middle, down the left side, to the bottom middle)
  const whole = (pts) => pts.concat(mir(pts).reverse());

  // ================================================================== THE CUTTING TABLE
  function board() {
    const reg = new Array(N).fill(null), lay = new Int16Array(N).fill(-1), grp = new Array(N).fill(null), tone = new Int8Array(N).fill(2), fd = new Int8Array(N), hard = new Uint8Array(N), soft = new Set(), G = {};
    let n = 0;
    const api = {
      G,
      // g: the piece it belongs to (light runs across each piece); on: only over these pieces; tex(x, y): a shade, or another colour;
      // rag: a furry edge; flat: no light of its own; quiet: no lit edge or shadow round it
      fill(r, pts, o = {}) {
        const M = cover(curve(pts, true), W, H), id = n++, at2 = (c, r) => (c >= 0 && r >= 0 && c < 2 * W && r < 2 * H ? M[r * 2 * W + c] : 0); if (o.quiet) soft.add(id);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const c0 = 2 * x + (o.rag ? Math.round((hash(x >> 1, y, 3) - 0.5) * 2 * o.rag) : 0), r0 = 2 * y + (o.rag ? Math.round((hash(x, y >> 1, 5) - 0.5) * 2 * o.rag) : 0);
          if (at2(c0, r0) + at2(c0 + 1, r0) + at2(c0, r0 + 1) + at2(c0 + 1, r0 + 1) < 2) continue; const i = at(x, y); if (o.on && !(reg[i] && o.on.includes(grp[i]))) continue;
          reg[i] = r; lay[i] = id; grp[i] = o.g || (o.on ? grp[i] : 'body'); hard[i] = o.flat ? 2 : 0; tone[i] = 2 + (o.tone || 0); fd[i] = 0;
          if (o.tex) { const t = o.tex(x, y); if (Array.isArray(t)) { reg[i] = t[0]; tone[i] += t[1]; } else if (typeof t === 'string') reg[i] = t; else if (t) tone[i] += t; }
        }
        return id;
      },
      line(r, t, pts, o = {}) {
        const c = curve(pts, false), px = []; for (const [x, y] of c) { const X = Math.floor(x + 1e-6), Y = Math.floor(y + 1e-6), q = px[px.length - 1]; if (!q || q[0] !== X || q[1] !== Y) px.push([X, Y]); }
        const cl = px.filter((p, i) => { const a = px[i - 1], b = px[i + 1]; return !(a && b && !a.cut && Math.abs(a[0] - b[0]) === 1 && Math.abs(a[1] - b[1]) === 1 && (p[0] === a[0] || p[1] === a[1]) && (p[0] === b[0] || p[1] === b[1]) && ((p.cut = true), true)); });
        cl.forEach(([x, y], k) => { if (o.dash && k % (o.dash[0] + o.dash[1]) >= o.dash[0]) return; api.dot(r, t, x, y, o); });
      },
      dot(r, t, x, y, o = {}) { if (!on(x, y)) return; const i = at(x, y); if (!reg[i] && !o.free) return; if (o.on && !o.on.includes(grp[i])) return; if (r) reg[i] = r; tone[i] = t; hard[i] = 1; if (!grp[i]) grp[i] = o.g || 'body'; if (lay[i] < 0) lay[i] = n; },
      // a crease: a lit ridge with its valley beside it
      fold(pts, o = {}) { const c = curve(pts, false), seen = new Set(); for (const [x, y] of c) { const X = Math.floor(x), Y = Math.floor(y), i = at(X, Y); if (!on(X, Y) || seen.has(i) || !reg[i] || (o.on && !o.on.includes(grp[i]))) continue; seen.add(i); if (o.d !== 0) fd[i] = o.d || -1; const j = i + 1; if (o.v !== 0 && on(X + 1, Y) && reg[j] && grp[j] === grp[i] && !seen.has(j)) fd[j] = o.v || 1; } },
      // letters and pictures: rows of characters, each cell k pixels square
      put(map, codes, x0, y0, k = 1, o = {}) { map.forEach((row, r) => [...row].forEach((ch, c) => { const q = codes[ch]; if (!q) return; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const x = x0 + c * k + b, y = y0 + r * k + a, i = at(x, y); if (!on(x, y) || !reg[i] || (o.on && !o.on.includes(grp[i]))) continue; const lit = o.follow ? Math.max(-1, Math.min(1, fd[i])) : 0; reg[i] = Array.isArray(q) ? q[0] : q; tone[i] = (Array.isArray(q) ? q[1] : 2) + lit; hard[i] = 1; } })); },
      isOn: (x, y, g) => on(x, y) && reg[at(x, y)] && (!g || grp[at(x, y)] === g),
      done(pal, gloss) {
        const T = tone.slice(), out = new Array(N).fill(null), ext = {};
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = grp[at(x, y)]; if (!g) continue; const k = g + y; if (!ext[k]) ext[k] = [x, x]; ext[k][1] = x; }
        const LIGHT = { sl: [0.3, 0.8], sr: [0.14, 0.62], ll: [0.24, 0.82], lr: [0.16, 0.74], body: [0.09, 0.88] };
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = at(x, y); if (!reg[i] || hard[i] === 1) continue; const g = grp[i], [l, r] = ext[g + y], u = (x - l + 0.5) / (r - l + 1), P = LIGHT[g]; let d = 0;
          if (P && hard[i] !== 2) { if (u < P[0]) d = -1; else if (u > P[1]) d = 1; }
          d += fd[i];
          let up = on(x, y - 1) ? i - W : -1, lf = on(x - 1, y) ? i - 1 : -1, rt = on(x + 1, y) ? i + 1 : -1;
          if (up >= 0 && !reg[up]) up = -1; if (lf >= 0 && !reg[lf]) lf = -1; if (rt >= 0 && !reg[rt]) rt = -1;
          const over = (j) => j >= 0 && lay[j] > lay[i] && !soft.has(lay[j]);
          if (over(up)) d = Math.max(d, 1) + (grp[up] !== g ? 1 : 0); else if (over(lf) || over(rt)) d = Math.max(d, grp[over(lf) ? lf : rt] !== g ? 2 : 1);
          else if (up >= 0 && lay[up] < lay[i] && !soft.has(lay[i]) && hard[i] !== 2) d = Math.min(d, -1);
          T[i] = Math.max(gloss ? 0 : 1, Math.min(4, T[i] + d));
        }
        const hex = (i, t) => { const p = pal[reg[i]] || pal.m; return p[TN[t]] || p.base; };
        for (let i = 0; i < N; i++) if (reg[i]) out[i] = hex(i, Math.max(0, Math.min(5, T[i])));
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = at(x, y); if (reg[i]) continue; let b = -1, lit = false; for (const [a, c] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (on(x + a, y + c) && reg[at(x + a, y + c)]) { b = at(x + a, y + c); lit = c > 0 || a > 0; break; } if (b >= 0) { const q = pal[reg[b]] || pal.m; out[i] = lit ? A.mix(q.line, q.deep, 0.35) : q.line; } }
        return out;
      },
    };
    return api;
  }

  // ================================================================== CLOTH
  const tuft = (x, y) => { const cu = x >> 1, w = y + (cu & 1), cv = w >> 1, h = hash(cu, cv, 7), a = x & 1, b = w & 1; if (a !== b) return 0; return h < 0.36 ? -1 : h > 0.66 ? 1 : 0; };
  const ribs = (x) => (x % 2 ? 1 : 0), purl = (x, y) => (y % 2 === 0 && (x + (y % 4 ? 2 : 0)) % 4 === 0 ? 1 : 0), twill = (x, y) => (hash(x, y, 11) > 0.93 ? 1 : hash(x, y, 12) > 0.97 ? -1 : 0);
  const denim = (x, y) => twill(x, y);
  // which way a slanted stripe or band runs down a sleeve: how far along the sleeve a pixel is (0 shoulder .. 1 wrist)
  const along = (b, x, y) => { const { a, c } = b.G.arm; const X = x > CX ? 2 * CX - 1 - x : x, vx = c[0] - a[0], vy = c[1] - a[1]; return ((X - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy); };
  const across = (b, x, y) => { const { a, c } = b.G.arm; const X = x > CX ? 2 * CX - 1 - x : x, vx = c[0] - a[0], vy = c[1] - a[1], l = Math.hypot(vx, vy); return ((X - a[0]) * vy - (y - a[1]) * vx) / l; };

  // the shell of a top or jacket: sleeves, body, ribs. All numbers are half widths from the centre line, or heights.
  const CUTS = {
    regular: { nw: 6.6, ny: 7, sh: 17, sy: 10.6, aw: 15.4, ay: 22, hw: 15.4, H: 53 },
    boxy: { nw: 6.6, ny: 7, sh: 19, sy: 11, aw: 17.4, ay: 24, hw: 17, H: 51 },
    crop: { nw: 6.6, ny: 9, sh: 19, sy: 13, aw: 17.6, ay: 26, hw: 17.2, H: 46 },
    baby: { nw: 6.4, ny: 11, sh: 14, sy: 14, aw: 12.6, ay: 24, hw: 12, H: 42 },
  };
  function shell(b, c, o = {}) {
    const L = (x) => CX - x, tex = o.tex, st = o.stex || tex;
    const s = o.sleeve;
    if (s) {
      const drop = c.sy, len = s === 'long' ? 1 : 0;
      const cuffO = len ? [5.2, c.cuffY || 50] : s === 'half' ? [6.2, c.ay + 6.4] : s === 'cap' ? [CX - c.sh - 4.6, c.ay - 3] : [9.4, c.ay + 2.6], cuffI = len ? [14.6, (c.cuffY || 50) + 1.6] : s === 'half' ? [L(c.aw) - 1.2, c.ay + 9.4] : s === 'cap' ? [L(c.aw) + 0.4, c.ay - 0.2] : [L(c.aw) - 0.4, c.ay + 5.2];
      b.G.arm = { a: [L(c.sh) + 1, drop], c: [(cuffO[0] + cuffI[0]) / 2, (cuffO[1] + cuffI[1]) / 2] };
      const arm = [[L(c.sh) + 4, drop - 1.2, 1], [L(c.sh) - (len ? 2.4 : 1.4), drop + 2.2], ...(len ? [[8.6, 27], [5.4, 40]] : []), [...cuffO, 1], [...cuffI, 1], ...(len ? [[16.2, 38]] : []), [L(c.aw) + 1.6, c.ay + 2], [L(c.aw) + 4, c.ay - 6, 1]];
      if (o.cuff) { const k = o.cuff, q = len ? [[6.4, cuffO[1] - 1, 1], [14, cuffI[1] - 1.4, 1], [13.4, cuffI[1] + k, 1], [7.4, cuffO[1] + k, 1]] : [[cuffO[0], cuffO[1] - 1, 1], [cuffI[0], cuffI[1] - 1, 1], [cuffI[0] - 0.6, cuffI[1] + k, 1], [cuffO[0] - 0.6, cuffO[1] + k, 1]]; for (const [g, p] of [['cl', q], ['cr', mir(q)]]) b.fill(o.cuffR || 't', p, { g, tex: o.ctex }); }
      for (const [g, p] of [['sl', arm], ['sr', mir(arm)]]) b.fill(o.sr || 'm', p, { g, tex: st, rag: o.rag });
    }
    if (o.rib) { const r = o.rib, x = L(c.hw) + (o.ribIn == null ? 1.6 : o.ribIn); b.fill(o.ribR || 't', whole([[CX, c.H - 2, 1], [x - 0.6, c.H - 2, 1], [x, c.H + r, 1], [CX, c.H + r + 0.4, 1]]), { g: 'rib', tex: o.rtex || ribs }); }
    b.fill('m', whole([[CX, c.ny + (o.neckDrop || 1), 1], [L(c.nw), c.ny, 1], [L(c.sh), c.sy, s ? 0 : 1], [L(c.aw) - 0.3, c.ay], [L((c.aw + c.hw) / 2), (c.ay + c.H) / 2], [L(c.hw), c.H, 1], [CX, c.H + (o.rib ? 0 : 0.8), 1]]), { tex, rag: o.rag });
    if (o.hemLine) { b.line(null, 3, [[L(c.hw), c.H - 2], [CX, c.H - 1.4], [CX + c.hw, c.H - 2]], { on: ['body'], dash: [1, 1] }); if (s && s !== 'long') { const { a, c: e } = b.G.arm; void a; void e; } }
  }
  // soft creases: from the armpits in, and a long one down each side
  const creases = (b, c, k = 1) => { const y = c.ay; b.fold([[CX - c.aw + 3, y + 3], [CX - c.aw + 6.4, y + 9], [CX - c.aw + 7, y + 15]], { on: ['body'] }); b.fold([[CX + c.aw - 4, y + 2], [CX + c.aw - 8, y + 8], [CX + c.aw - 9.4, y + 13]], { on: ['body'] }); if (k > 1) { b.fold([[CX - 6, c.H - 12], [CX - 8, c.H - 6], [CX - 7.4, c.H - 2]], { on: ['body'] }); b.fold([[CX + 9, c.H - 14], [CX + 7.6, c.H - 7], [CX + 9, c.H - 2]], { on: ['body'] }); } };
  const armFolds = (b, k = 1) => { const f = (p, g, d) => b.fold(p, { on: [g], d, v: 0 }); f([[11.6, 28], [14.6, 29.6]], 'sl', 1); f([[11, 29.6], [14, 31.2]], 'sl', -1); f([[49.4, 30], [52.6, 28.4]], 'sr', 1); f([[49.6, 31.6], [53, 30]], 'sr', -1); if (k > 1) { f([[6.6, 41], [10, 43]], 'sl', 1); f([[6.6, 42.6], [10.6, 44.6]], 'sl', -1); f([[11, 45.6], [14, 44.4]], 'sl', 1); f([[53.6, 43.6], [57, 41.6]], 'sr', 1); f([[53, 45.2], [57, 43.2]], 'sr', -1); f([[49.6, 44.6], [52.6, 46]], 'sr', 1); } };
  // leather: bright ridges everywhere it bends
  const hide = (b, c) => { creases(b, c); armFolds(b, 2); for (const [p, g] of [[[[CX - 11, c.sy + 3], [CX - 9, c.sy + 9], [CX - 10.6, c.sy + 15]], 'body'], [[[CX + 7, c.sy + 4], [CX + 9.6, c.sy + 11], [CX + 8.6, c.sy + 17]], 'body'], [[[11, 17], [8.8, 24], [8.2, 29]], 'sl'], [[[51, 17], [54, 24], [55, 29]], 'sr'], [[[9.6, 35], [8, 40]], 'sl'], [[[53, 35], [55.6, 40]], 'sr']]) { b.fold(p, { on: [g], d: -2, v: 1 }); } };

  // ---------------------------------------------------------------- necks
  const crew = (b, c, r = 't', o = {}) => { const y = c.ny, w = c.nw; b.fill('k', [[CX - w + 1, y - 2, 1], [CX, y - 2.6], [CX + w - 1, y - 2, 1], [CX + w - 2.4, y + 2.6], [CX + 2.6, y + 5], [CX - 2.6, y + 5], [CX - w + 2.4, y + 2.6]], { g: 'in', flat: true, tone: o.lin == null ? 2 : o.lin, quiet: true }); b.fill(r, whole([[CX, y - 3.6, 1], [CX - w - 0.4, y - 1.6, 1], [CX - w + 0.4, y + 0.6, 1], [CX, y - 1.2, 1]]), { g: 'nb', flat: true, tone: 1 }); b.fill(r, [[CX - w - 0.6, y - 1.8, 1], [CX - w + 1, y - 1.8, 1], [CX - w + 2.4, y + 2], [CX - 2.6, y + 4.2], [CX + 2.6, y + 4.2], [CX + w - 2.4, y + 2], [CX + w - 1, y - 1.8, 1], [CX + w + 0.6, y - 1.8, 1], [CX + w - 0.6, y + 3], [CX + 3.2, y + 6.6], [CX - 3.2, y + 6.6], [CX - w + 0.6, y + 3]], { g: 'nb' }); };
  // a hood lying back: full (pullover) or split down the front (zip)
  function hood(b, c, o = {}) {
    const y = c.ny, r = o.r || 'm', tex = o.tex, rag = o.rag;
    b.fill('k', whole([[CX, y - 5.6, 1], [CX - 7, y - 3], [CX - 7.4, y + 4], [CX, y + (o.split ? 11 : 8), 1]]), { g: 'in', flat: true, tone: 1, quiet: true }); b.line('k', 4, [[CX, y - 5], [CX, y + 3]], { on: ['in'] });
    b.fill(r, whole([[CX, y - 6.6, 1], [CX - 6, y - 5.6], [CX - 8.4, y - 2, 1], [CX - 6.4, y - 1.6, 1], [CX, y - 4.4, 1]]), { g: 'hb', tex, rag, tone: 1, flat: true });
    const lobe = [[CX - 6.6, y - 4.6], [CX - 10.6, y - 5.4], [CX - 14, y + 0.4], [CX - 13, y + 4.4], [CX - 7, y + 9], [CX - 0.6, y + (o.split ? 13.6 : 12), 1], [CX - 0.6, y + (o.split ? 9.4 : 9.6), 1], [CX - 5, y + 6], [CX - 6.8, y + 1]];
    for (const [g, p] of [['hl', lobe], ['hr', mir(lobe)]]) b.fill(r, p, { g, tex, rag });
    if (!rag) { b.line(null, 3, [[CX - 8.4, y - 2.6], [CX - 8.8, y + 2], [CX - 6, y + 7], [CX - 2, y + 10]], { on: ['hl'], dash: [1, 1] }); b.line(null, 3, [[CX + 8.4, y - 2.6], [CX + 8.8, y + 2], [CX + 6, y + 7], [CX + 2, y + 10]], { on: ['hr'], dash: [1, 1] }); }
  }
  const strings = (b, c, code, len, tip = 's') => { for (const d of [-1, 1]) { const x = CX + d * 5 - (d > 0 ? 1 : 0), y = c.ny + 7; b.dot('z', 1, x, y); for (let k = 1; k < len; k++) { const X = x + (d < 0 ? -(k > len * 0.6 ? 1 : 0) : k > len * 0.6 ? 1 : 0); b.dot(code, 2, X, y + k); b.dot(null, 4, X + 1, y + k); } const X = x + (d < 0 ? -1 : 1); b.dot(tip, 1, X, y + len); b.dot(tip, 3, X, y + len + 1); } };
  // a shirt collar: the band at the back, the inside, and a point lying on each side
  function collar(b, c, r, o = {}) {
    const y = c.ny, w = o.w || 0, e = o.len || 0;
    b.fill(o.in || 'k', whole([[CX, y - 2, 1], [CX - 6.4, y - 1], [CX - 5, y + 4], [CX, y + 7 + (o.v || 0), 1]]), { g: 'in', flat: true, tone: 1, quiet: true });
    if (o.label) { b.fill('w', [[CX - 3, y + 1, 1], [CX + 3, y + 1, 1], [CX + 3, y + 4, 1], [CX - 3, y + 4, 1]], { g: 'in', flat: true }); b.line(null, 4, [[CX - 1.6, y + 2.4], [CX + 1.6, y + 2.4]], { on: ['in'] }); }
    b.fill(r, whole([[CX, y - 4.6, 1], [CX - 6.6, y - 3.4], [CX - 7, y + 0.4, 1], [CX, y - 1.4, 1]]), { g: 'cb', tone: 1, flat: true });
    const pt = [[CX - 6.4, y - 3.4, 1], [CX - 8.6 - w, y + 0.6], [CX - 9.6 - w, y + 7.4 + e, 1], [CX - 7.8 - w * 0.6, y + 8.4 + e, 1], [CX - 0.8, y + 5.6 + (o.v || 0), 1], [CX - 4.6, y + 1.4]];
    for (const [g, p] of [['kl', pt], ['kr', mir(pt)]]) b.fill(r, p, { g });
    if (o.edge) { b.line(o.edge, o.et == null ? 2 : o.et, [[CX - 8.4 - w, y + 1], [CX - 9 - w, y + 6.4 + e], [CX - 7.4 - w * 0.6, y + 7.4 + e], [CX - 1.6, y + 4.8 + (o.v || 0)]], { on: ['kl'] }); b.line(o.edge, o.et == null ? 2 : o.et, [[CX + 7.4 + w, y + 1], [CX + 8 + w, y + 6.4 + e], [CX + 6.4 + w * 0.6, y + 7.4 + e], [CX + 0.6, y + 4.8 + (o.v || 0)]], { on: ['kr'] }); }
  }
  // ---------------------------------------------------------------- closures and pockets
  const zip = (b, y0, y1, z = 'z') => { for (let y = Math.round(y0); y < y1; y++) { b.dot(null, 4, CX - 1, y); b.dot(z, y % 2 ? 1 : 3, CX, y); b.dot(null, 3, CX + 1, y); } const t = Math.round(y0); b.dot(z, 0, CX, t); b.dot(z, 1, CX, t + 1); b.dot(z, 2, CX, t + 2); b.dot(z, 1, CX - 1, t + 1); b.dot(z, 3, CX, t + 3); };
  const pouch = (b, c, y0) => { const q = [[CX - 6.4, y0, 1], [CX - 11.4, c.H - 5, 1], [CX - 11.4, c.H - 0.6, 1]]; b.line(null, 4, [[CX - 6.4, y0], [CX + 5.4, y0]], { on: ['body'] }); b.line(null, 1, [[CX - 6.4, y0 + 1], [CX + 5.4, y0 + 1]], { on: ['body'] }); b.line(null, 4, q, { on: ['body'] }); b.line(null, 4, mir(q).map(([x, y, k]) => [x - 1, y, k]), { on: ['body'] }); };
  const splitPouch = (b, c, y0, stud) => { for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.line(null, 4, m([[CX - 2.4, y0, 1], [CX - 6.8, y0, 1], [CX - 11.6, c.H - 6, 1], [CX - 11.6, c.H - 1, 1]]), { on: ['body'] }); b.line(null, 1, m([[CX - 2.4, y0 + 1, 1], [CX - 6.2, y0 + 1, 1], [CX - 10.6, c.H - 6, 1]]), { on: ['body'] }); if (stud) for (const [x, y] of m([[CX - 7, y0], [CX - 11.6, c.H - 6]])) b.dot('s', 1, Math.floor(x), Math.floor(y), { on: ['body'] }); } };
  const WORD = {
    FORGE: ['####.####.####..####.####', '#....#..#.#..#..#....#...', '###..#..#.###...#.##.###.', '#....#..#.#..#..#..#.#...', '#....####.#..##.####.####'],
    F3: ['###.###.##..###.###', '#...#.#.#.#.#...#..', '##..#.#.##..#.#.##.', '#...#.#.#.#.#.#.#..', '#...###.#.#.###.###'],
    CLUB: ['###.#...#.#.##.', '#...#...#.#.#.#', '#...#...#.#.##.', '#...#...#.#.#.#', '###.###.###.##.'],
    LIFT: ['###...###..######..######', '###...###..######..######', '###...###..###.......##..', '###...###..#####.....##..', '###...###..#####.....##..', '#####.###..###.......##..', '#####.###..###.......##..'],
    FIT: ['######.####.######', '######.####.######', '##......##....##..', '#####...##....##..', '#####...##....##..', '##......##....##..', '##.....####...##..', '##.....####...##..'],
    script: ['#####..................', '#......................', '####..##..#.#..###..##.', '#....#..#.##..#..#.####', '#....#..#.#....###.#...', '#.....##..#......#..##.', '...............##......', '##############.........'],
  };
  const bigNum = (n) => { const d = String(n).padStart(2, '0').split('').map((c) => WR.DIG[c]); return [0, 0, 1, 1, 2, 2, 3, 3, 4, 4].map((r) => d.map((g) => [...g[r]].map((c) => c + c).join('')).join('..')); };

  // ================================================================== THE PIECES
  const C = CUTS, cut = (k, o) => ({ ...CUTS[k], ...o });
  const pla = (b) => (x, y) => { const s = b.G.sleeving, u = s ? Math.floor(across(b, x, y) + 60) : x - CX + 60, v = s ? Math.floor(along(b, x, y) * 38 + 60) : y + 50; const a = u % 10, q = v % 10, i = a < 4, j = q < 4; if (a === 7 || q === 7) return ['l', i || j ? 1 : 0]; return i && j ? ['a', 0] : i || j ? ['m', 1] : ['m', 0]; };
  const sleeves = (b, f) => (x, y) => { b.G.sleeving = true; const r = f(x, y); b.G.sleeving = false; return r; };
  const DRAW = {
    top: {
      tee(b) { const c = C.regular; shell(b, c, { sleeve: 'short', hemLine: true }); creases(b, c); crew(b, c); b.put(['####', '#...', '###.', '#...', '#...'], { '#': 'p4' }, CX + 5, 20); },
      graphic(b, cfg) { const c = C.boxy; shell(b, c, { sleeve: 'half', hemLine: true }); creases(b, c); crew(b, c); const pr = WR.PRINTS[WR.PRINT_IDS[(cfg.print | 0) % WR.PRINT_IDS.length]], keys = Object.keys(pr.col), code = {}; keys.forEach((k, i) => { code[k] = 'p' + (i + 1); }); b.put(pr.map, code, CX - 10, 19, 3); },
      boxy(b) { const c = cut('boxy', { H: 49 }); shell(b, c, { sleeve: 'half' }); creases(b, c, 2); crew(b, c); b.line(null, 3, [[15, 46], [CX, 46.6], [49, 46]], { on: ['body'], dash: [1, 1] }); },
      babytee(b) { const c = C.baby; shell(b, c, { sleeve: 'cap', cuff: 1.6 }); creases(b, c); crew(b, c); b.line('t', 2, [[CX - 12, 41], [CX, 41.8], [CX + 12, 41]], { on: ['body'] }); },
      hoodie(b) { const c = C.regular; shell(b, c, { sleeve: 'long', rib: 4, cuff: 4, ctex: ribs }); creases(b, c); armFolds(b, 2); pouch(b, c, 36); hood(b, c); strings(b, c, 'l', 11, 'l'); b.put(['.#.', '###'], { '#': 'p4' }, CX + 6, 27); },
      boxhood(b) { const c = cut('crop', { cuffY: 48 }); shell(b, c, { sleeve: 'long', rib: 4, cuff: 4, ctex: ribs }); creases(b, c); armFolds(b, 2); pouch(b, c, 33); hood(b, c); strings(b, c, 'l', 10, 'l'); },
      crophood(b) { const c = cut('baby', { sh: 15, aw: 13.6, hw: 13, cuffY: 46, H: 38 }); shell(b, c, { sleeve: 'long', rib: 3, cuff: 3.4, ctex: ribs }); creases(b, c); armFolds(b, 2); hood(b, c); strings(b, c, 'l', 6, 'l'); },
      knit(b) { const c = cut('baby', { sh: 15.4, aw: 14, hw: 13.4, cuffY: 46, H: 40 }), st = (x, y) => [Math.floor((y + 1) / 4) % 2 ? 'a' : 'm', purl(x, y)]; shell(b, c, { sleeve: 'long', rib: 3, cuff: 3.4, ctex: ribs, tex: st, stex: sleeves(b, (x, y) => [Math.floor(along(b, x, y) * 10 + 0.3) % 2 ? 'a' : 'm', purl(x, y)]) }); b.fill('m', [[CX - 8, 19, 1], [CX + 8, 19, 1], [CX + 8, 35, 1], [CX - 8, 35, 1]], { on: ['body'], quiet: true, tex: purl }); b.put(WR.PRINTS.spiral.map, { o: 'a' }, CX - 7, 20, 2); crew(b, c); },
      plaid(b) { const c = C.regular; shell(b, c, { sleeve: 'long', tex: pla(b), stex: sleeves(b, pla(b)), cuff: 3.4, cuffR: 'm', ctex: sleeves(b, pla(b)) }); for (let y = 14; y < 53; y++) { b.dot(null, 4, CX + 2, y, { on: ['body'] }); b.dot(null, 3, CX - 3, y, { on: ['body'] }); } b.line(null, 4, [[CX - 12, 24], [CX - 5, 24], [CX - 5, 32], [CX - 8.5, 33.4], [CX - 12, 32], [CX - 12, 24]].map((p) => [...p, 1]), { on: ['body'] }); collar(b, c, 'm', { len: 0.6 }); for (const y of [16, 23, 30, 37, 44, 50]) { b.dot('l', 0, CX - 1, y); b.dot('l', 1, CX, y); } },
      polo(b) { const c = cut('boxy', { H: 53 }), bands = [[12, 0], [18, 1], [24, 0], [35, 1], [41, 0], [47, 1], [60, 0]], bd = (y) => bands.find((q) => y < q[0])[1]; shell(b, c, { sleeve: 'half', neckDrop: 2, tex: (x, y) => [bd(y) ? 'a' : 'm', purl(x, y)], stex: sleeves(b, (x, y) => { const u = along(b, x, y); return [u < 0.24 || (u > 0.5 && u < 0.78) ? 'a' : 'm', purl(x, y)]; }) }); creases(b, c, 2);
        b.put(WORD.FIT, { '#': 'p' }, CX - 9, 25); b.put(['.##..#....#.#..##.', '#....#....#.#..#.#', '#....#....#.#..##.', '#....#....#.#..#.#', '.##..###..###..##.'], { '#': ['a', 3] }, CX - 9, 36); b.put(['..##.##', '.##.##.', '##.##..'], { '#': ['a', 3] }, CX - 13, 20); b.put(['.###.', '#####', '.###.'], { '#': 'p' }, CX + 8, 20);
        b.fill('t', [[CX - 2, 12, 1], [CX + 2, 12, 1], [CX + 2, 22.6, 1], [CX - 2, 22.6, 1]], { g: 'tab' }); for (const y of [15, 19]) b.dot('t', 4, CX, y); collar(b, c, 't', { v: 1, in: 'k', label: true, edge: 'a' }); },
      pin(b) { const c = C.boxy, st = (v) => (((v % 6) + 6) % 6 === 0 ? ['l', 0] : ((v % 6) + 6) % 6 === 2 ? ['l', 1] : ['m', 0]); shell(b, c, { sleeve: 'long', cuff: 4, tex: (x, y) => st(y - 2), stex: sleeves(b, (x, y) => st(Math.floor(along(b, x, y) * 40 + 60))), rib: 0 }); creases(b, c, 2); b.fill('m', [[CX - 11, 25, 1], [CX + 11, 25, 1], [CX + 11, 31, 1], [CX - 11, 31, 1]], { on: ['body'], quiet: true }); b.put(WORD.F3, { '#': ['l', 2] }, CX - 9, 25.4 | 0); crew(b, c); },
      jersey(b, cfg) { const c = cut('boxy', { H: 53 }), v = (x) => { const u = Math.abs(x - 31.5); return u < 2.6 ? 'a' : u < 5 ? 'm' : u < 9 ? 'a' : u < 13 ? 'm' : u < 16 ? 'a' : 'm'; }; shell(b, c, { sleeve: 'half', neckDrop: 2, tex: (x, y) => [v(x), purl(x, y)], stex: sleeves(b, (x, y) => { const u = across(b, x, y); return [u > -1.6 && u < 2.4 ? 'a' : 'm', purl(x, y)]; }) }); creases(b, c, 2); const num = Number.isInteger(cfg.num) ? cfg.num : 26, mp = bigNum(num); b.put(mp, { '#': 'p' }, CX - Math.floor(mp[0].length / 2), 33, 1, { follow: true }); b.put(WORD.script, { '#': ['l', 1] }, CX - 11, 25); b.put(['.###.', '#####', '#####', '.###.'], { '#': ['l', 2] }, CX + 8, 20); b.put(['.##', '##.'], { '#': 'p' }, CX + 9, 21); collar(b, c, 't', { v: 3, in: 'k', label: true }); b.line('t', 3, [[CX - 6, 13], [CX, 18.6]], { on: ['body'] }); b.line('t', 3, [[CX + 5, 13], [CX, 18.6]], { on: ['body'] }); },
      tank(b) { const c = { ...C.regular, H: 52 }; b.fill('k', whole([[CX, 7, 1], [CX - 9, 8], [CX - 7, 18], [CX, 21, 1]]), { g: 'in', flat: true, tone: 2, quiet: true }); b.fill('m', [[CX - 10.6, 6, 1], [CX - 7, 6, 1], [CX - 6.4, 13], [CX, 20], [CX + 6.4, 13], [CX + 7, 6, 1], [CX + 10.6, 6, 1], [CX + 10.6, 15], [CX + 15, 23.4, 1], [CX + 15, 38], [CX + 15, 52, 1], [CX, 52.8, 1], [CX - 15, 52, 1], [CX - 15, 38], [CX - 15, 23.4, 1], [CX - 10.6, 15]]); creases(b, c); b.line(null, 3, [[CX - 8, 7], [CX - 7.4, 14], [CX, 21.4], [CX + 6.6, 14], [CX + 7, 7]], { on: ['body'] }); b.line(null, 3, [[CX - 15, 50], [CX, 50.6], [CX + 15, 50]], { on: ['body'], dash: [1, 1] }); },
      crop(b) { b.fill('k', whole([[CX, 13, 1], [CX - 9, 14], [CX - 7, 23], [CX, 26, 1]]), { g: 'in', flat: true, tone: 2, quiet: true }); b.fill('m', [[CX - 10.6, 12, 1], [CX - 7.6, 12, 1], [CX - 7, 19], [CX, 25], [CX + 7, 19], [CX + 7.6, 12, 1], [CX + 10.6, 12, 1], [CX + 11, 20], [CX + 14.6, 27.4, 1], [CX + 14, 42, 1], [CX, 42.8, 1], [CX - 14, 42, 1], [CX - 14.6, 27.4, 1], [CX - 11, 20]]); b.fold([[CX - 10, 30], [CX - 7, 35]], { on: ['body'] }); b.fold([[CX + 10, 30], [CX + 6, 35]], { on: ['body'] }); b.fill('m', [[CX - 14, 38.6, 1], [CX, 39.4, 1], [CX + 14, 38.6, 1], [CX + 14, 42.6, 1], [CX, 43.4, 1], [CX - 14, 42.6, 1]], { on: ['body'] }); b.line(null, 3, [[CX - 8.4, 13], [CX - 8, 20], [CX, 26.4], [CX + 7, 20], [CX + 7.6, 13]], { on: ['body'] }); },
    },
    outer: {
      zipcrop(b) { const c = cut('crop', { cuffY: 48 }); shell(b, c, { sleeve: 'long', rib: 4, cuff: 4, ctex: ribs }); creases(b, c); armFolds(b, 2); splitPouch(b, c, 33); hood(b, c, { split: true }); zip(b, 21, 50); strings(b, c, 'l', 9, 'l'); },
      work(b) { const c = cut('boxy', { H: 49, ny: 8, sy: 12 }); shell(b, c, { sleeve: 'long', rib: 4, cuff: 4, ctex: ribs, tex: (x, y) => (hash(x, y, 2) > 0.96 ? 1 : 0) }); creases(b, c); armFolds(b, 2); for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.line(null, 4, m([[CX - 9, 33, 1], [CX - 14, 43, 1]]), { on: ['body'] }); b.line(null, 1, m([[CX - 8, 33, 1], [CX - 13, 43, 1]]), { on: ['body'] }); } b.line(null, 4, [[CX + 4, 24, 1], [CX + 12, 24, 1], [CX + 12, 32, 1], [CX + 4, 32, 1], [CX + 4, 24, 1]], { on: ['body'] }); b.fill('p', [[CX + 8, 26, 1], [CX + 11, 26, 1], [CX + 11, 29, 1], [CX + 8, 29, 1]], { on: ['body'], flat: true }); b.dot('q', 2, CX + 9, 27); hood(b, c, { split: true }); zip(b, 22, 53, 'b'); },
      bomber(b) { const c = cut('crop', { H: 47, cuffY: 48 }); shell(b, c, { sleeve: 'long', rib: 4.4, cuff: 4.4, ctex: ribs, rtex: (x, y) => (Math.abs(y - 49) < 1 && b.G.line ? ['l', 0] : ribs(x)) }); hide(b, c); for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.line(null, 4, m([[CX - 7, 32, 1], [CX - 12, 41, 1]]), { on: ['body'] }); b.line(null, 1, m([[CX - 6, 32, 1], [CX - 11, 41, 1]]), { on: ['body'] }); } b.line(null, 4, [[52, 22], [55, 22], [56, 30], [53, 30], [52, 22]].map((p) => [...p, 1]), { on: ['sr'] }); for (let y = 23; y < 30; y++) b.dot('z', y % 2 ? 1 : 3, 53 + (y > 26 ? 1 : 0), y, { on: ['sr'] }); crew(b, { ...c, ny: c.ny + 0.4 }, 't', { lin: 0 }); zip(b, 16, 51); },
      wind(b) { const c = cut('crop', { H: 47, cuffY: 48 }), two = b.G.two; shell(b, c, { sleeve: 'long', rib: 3.6, cuff: 3.4, ctex: ribs, sr: two ? 'a2' : 'm' }); if (two) b.fill('a', whole([[CX, 6, 1], [CX - 20, 6, 1], [CX - 20, 28], [CX - 10, 24], [CX, 22, 1]]), { on: ['body'], quiet: true }); hide(b, c); b.line('l', 1, [[CX - 17, 28], [CX - 10, 24], [CX - 0.6, 22]], { on: ['body'] }); b.line('l', 1, [[CX + 17, 28], [CX + 10, 24], [CX, 22]], { on: ['body'] }); b.line('l', 1, [[13, 14], [9.6, 26], [8.4, 38], [9.6, 48]], { on: ['sl'] }); b.line('l', 1, [[50, 14], [53.6, 26], [54.8, 38], [53.6, 48]], { on: ['sr'] }); b.put(['###.', '.###'], { '#': 'l' }, CX + 6, 26); b.fill('k', whole([[CX, 5, 1], [CX - 6, 5.6], [CX - 5, 11], [CX, 13, 1]]), { g: 'in', flat: true, tone: 1, quiet: true }); b.fill(two ? 'a' : 'm', [[CX - 7.6, 4.6, 1], [CX - 5, 4, 1], [CX - 3, 10], [CX - 0.4, 12, 1], [CX - 0.4, 17, 1], [CX - 6, 14.6], [CX - 8, 10]], { g: 'kl' }); b.fill(two ? 'a' : 'm', mir([[CX - 7.6, 4.6, 1], [CX - 5, 4, 1], [CX - 3, 10], [CX - 0.4, 12, 1], [CX - 0.4, 17, 1], [CX - 6, 14.6], [CX - 8, 10]]), { g: 'kr' }); zip(b, 12, 50); },
      denim(b) { const c = cut('boxy', { H: 49 }), fade = (x, y) => { const u = Math.abs(x - 31.5); return [u > 3 && u < 11 && y > 30 && y < 45 && hash(x >> 1, y >> 2, 4) > 0.25 ? 'f' : 'm', denim(x, y)]; }; shell(b, c, { sleeve: 'long', tex: fade, stex: (x, y) => [(x < CX ? x > 8 && x < 12 : x > 52 && x < 56) && y > 18 && y < 40 ? 'f' : 'm', denim(x, y)], cuff: 3.6, cuffR: 'm', ctex: denim, rib: 3.6, ribR: 'm', rtex: denim, ribIn: 0.4 }); creases(b, c); armFolds(b);
        const st = (p) => { b.line('l', 2, p, { on: ['body'], dash: [2, 1] }); }; b.line(null, 4, [[CX - 18, 19], [CX, 20], [CX + 18, 19]], { on: ['body'] }); st([[CX - 18, 20.4], [CX, 21.4], [CX + 18, 20.4]]);
        for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.fill('m', d < 0 ? [[CX - 12, 22, 1], [CX - 5, 22, 1], [CX - 5, 25, 1], [CX - 8.5, 27, 1], [CX - 12, 25, 1]] : mir([[CX - 12, 22, 1], [CX - 5, 22, 1], [CX - 5, 25, 1], [CX - 8.5, 27, 1], [CX - 12, 25, 1]]), { on: ['body'] }); b.line(null, 4, m([[CX - 12, 26, 1], [CX - 12, 32, 1], [CX - 5, 32, 1], [CX - 5, 26, 1]]), { on: ['body'] }); b.line('l', 2, m([[CX - 11, 33], [CX - 8.6, 48]]), { on: ['body'], dash: [2, 1] }); b.line('l', 2, m([[CX - 6, 33], [CX - 5, 48]]), { on: ['body'], dash: [2, 1] }); const [[bx]] = m([[CX - 9, 0]]); b.dot('z', 1, Math.floor(bx), 25); }
        b.line(null, 4, [[CX + 2, 13], [CX + 2, 53]]); b.line('l', 2, [[CX - 4, 15], [CX - 4, 48]], { on: ['body'], dash: [2, 1] }); collar(b, c, b.G.sherpa ? 'a' : 'm', { len: 0.4, in: b.G.sherpa ? 'a' : 'k', edge: b.G.sherpa ? null : 'l' }); for (const y of [16, 23, 30, 37, 44, 50]) { b.dot('z', 0, CX - 1, y); b.dot('z', 2, CX, y); b.dot('z', 2, CX - 1, y + 1); b.dot('z', 4, CX, y + 1); } },
      fur(b) { const c = cut('boxy', { H: 48, ny: 9, sy: 12.4, sh: 19.6, aw: 18, hw: 18 }); shell(b, c, { sleeve: 'long', tex: tuft, rag: 1.5, rib: 4.6, ribIn: 3, cuff: 4.6, ctex: ribs }); for (const [p, g] of [[[[CX - 12, 20], [CX - 9, 30], [CX - 11, 42]], 'body'], [[[CX + 7, 22], [CX + 10, 32], [CX + 8, 44]], 'body'], [[[9, 24], [8, 36], [10, 46]], 'sl'], [[[54, 24], [55.4, 36], [54, 46]], 'sr']]) b.fold(p, { on: [g], d: -1, v: 0 }); for (const [p, g] of [[[[CX - 15, 22], [CX - 13, 32], [CX - 14, 46]], 'body'], [[[CX + 12, 24], [CX + 14, 34], [CX + 12, 46]], 'body'], [[[13, 28], [14, 38], [13, 46]], 'sl'], [[[51, 28], [50, 38], [51, 46]], 'sr']]) b.fold(p, { on: [g], d: 1, v: 0 });
        for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.line(null, 4, m([[CX - 12, 32], [CX - 14, 43]]), { on: ['body'] }); b.line(null, 1, m([[CX - 11, 32], [CX - 13, 43]]), { on: ['body'] }); } hood(b, c, { split: true, tex: tuft, rag: 1.5 }); b.fill('m', [[CX - 4, 47, 1], [CX + 4, 47, 1], [CX + 4, 53, 1], [CX - 4, 53, 1]], { g: 'rib', tex: tuft, rag: 1 }); zip(b, 22, 53); for (const x of [CX - 5, CX + 4]) { b.dot('z', 1, x, 16); b.dot('z', 3, x, 17); } },
      varsity(b, cfg) { const c = cut('boxy', { H: 48, ny: 8, sy: 11.6, sh: 19.4, aw: 17.8, hw: 17.4 }), team = (x, y) => { const u = along(b, x, y); return (u > 0.42 && u < 0.66) || (u > 0.77 && u < 0.89) ? ['a', 0] : ['m', 0]; }, stripe = (y, y0) => (y === y0 || y === y0 + 1 ? ['a', 0] : y === y0 + 3 ? ['w', 1] : null);
        shell(b, c, { sleeve: 'long', cuffY: 50, stex: sleeves(b, team), rib: 6, ribIn: 1.4, cuff: 5.6, rtex: (x, y) => stripe(y, 49) || ribs(x), ctex: (x, y) => { const k = Math.floor(y - 51.4 - (x < CX ? (x - 6) * 0.2 : (57 - x) * 0.2)); return stripe(k, 0) || ribs(x); } }); hide(b, c);
        const n = String(Number.isInteger(cfg.num) ? cfg.num : 26).padStart(2, '0'), d = n.split('').map((q) => WR.DIG[q]), mp = [0, 1, 2, 3, 4].map((r) => d.map((g) => g[r]).join('.')); b.put(mp, { '#': 'p' }, 7, 28, 1, { on: ['sl'] }); b.put(['.####.', '######', '#w##w#', '######', '.####.'], { '#': 'm', w: 'p' }, 52, 28, 1, { on: ['sr'] });
        b.put(WORD.LIFT.map((r) => '.' + r).concat(['.'.repeat(26)]), { '#': ['m', 4] }, CX - 13, 23); b.put(WORD.LIFT, { '#': 'a' }, CX - 13, 22); b.put(WORD.script, { '#': 'p' }, CX - 7, 28);
        for (const s of [-1, 1]) { const m = (p) => (s < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.line(null, 4, m([[CX - 13, 36, 1], [CX - 10, 36, 1], [CX - 11.4, 46, 1], [CX - 14.4, 46, 1], [CX - 13, 36, 1]]), { on: ['body'] }); b.line(null, 1, m([[CX - 12, 37], [CX - 13, 45]]), { on: ['body'] }); }
        b.fill('m', [[CX - 5, 46.6, 1], [CX + 5, 46.6, 1], [CX + 5, 54, 1], [CX - 5, 54, 1]], { g: 'rib' }); for (let y = 15; y < 54; y++) if (y < 21 || y > 35) b.dot(null, 4, CX + 1, y); collar(b, c, 'm', { w: 1.4, len: 1.6, in: 'k', label: true, edge: 'm', et: 1 }); for (const y of [18, 37, 43, 48, 52]) { b.dot('a', 1, CX - 1, y); b.dot('a', 2, CX, y); b.dot('a', 2, CX - 1, y + 1); b.dot('a', 3, CX, y + 1); } },
      trapper(b) { const c = cut('boxy', { H: 47, ny: 9, sy: 12.4, sh: 19.6, aw: 18, hw: 18 }), sh = (x, y) => (hash(x >> 1, y, 1) > 0.5 ? 1 : -1); shell(b, c, { sleeve: 'long', rib: 6, ribIn: 1.6, ribR: 'm', cuff: 5, cuffR: 'm', rtex: (x, y) => ((y & 1) ? sh(x, y) : 0) }); hide(b, c); const seam = (p, on) => { b.line('f', 2, p, { on }); }; for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); seam(m([[CX - 18, 25], [CX - 10.4, 27.4], [CX - 7.4, 33], [CX - 7.4, 47]]), ['body']); seam(m([[CX - 15.6, 27], [CX - 14.6, 38], [CX - 13, 47]]), ['body']); } seam([[14, 15], [9.4, 26], [7.6, 38], [8, 50]], ['sl']); seam([[49, 15], [53.6, 26], [55.4, 38], [55, 50]], ['sr']);
        b.fill('m', [[CX - 5, 46, 1], [CX + 5, 46, 1], [CX + 5, 53.4, 1], [CX - 5, 53.4, 1]], { g: 'rib' });
        b.fill('k', whole([[CX, 2.4, 1], [CX - 9, 5], [CX - 8, 14], [CX, 21, 1]]), { g: 'in', flat: true, tone: 0, quiet: true }); for (const y of [6, 9]) b.line('k', 3, [[CX - 8, y + 1.4], [CX, y], [CX + 8, y + 1.4]], { on: ['in'] }); b.fill('w', [[CX - 3, 12, 1], [CX + 3, 12, 1], [CX + 3, 15, 1], [CX - 3, 15, 1]], { g: 'in', flat: true });
        const furT = (x, y) => { const q = tuft(x, y), h = hash(x >> 2, y >> 2, 9); return h > 0.62 ? ['h2', q] : ['h', q]; }; b.fill('h', [[CX - 1, 22.6, 1], [CX - 9, 20], [CX - 17, 14], [CX - 17, 8.4], [CX - 11, 3.6], [CX, 2.4], [CX + 11, 3.6], [CX + 17, 8.4], [CX + 17, 14], [CX + 9, 20], [CX + 1, 22.6, 1], [CX + 1, 19.6, 1], [CX + 7, 14], [CX + 9, 9.4], [CX + 5, 7], [CX, 6.4], [CX - 5, 7], [CX - 9, 9.4], [CX - 7, 14], [CX - 1, 19.6, 1]], { g: 'fur', tex: furT, rag: 1.9 }); zip(b, 22, 53); },
      studs(b) { const c = cut('boxy', { H: 48, ny: 9, sy: 12.4, sh: 19, aw: 17.4, hw: 17.2 }), ga = (x, y) => (hash(x >> 1, y >> 2, 1) > 0.6 ? 1 : hash(x >> 1, y >> 2, 1) < 0.3 ? -1 : 0); shell(b, c, { sleeve: 'long', rib: 5, ribIn: 1.6, ribR: 'm', cuff: 5, cuffR: 'm', rtex: ga, ctex: ga }); hide(b, c); for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.line(null, 4, m([[CX - 10, 13], [CX - 13, 19], [CX - 17, 24]]), { on: ['body', 'sl', 'sr'] }); }
        splitPouch(b, c, 33, true); hood(b, c, { split: true }); zip(b, 22, 53); strings(b, c, 'l', 13, 's'); for (const pts of [[[14, 14.4], [10.8, 21], [9, 29], [8, 37], [8.6, 49]], [[49, 14.4], [52.4, 21], [54.2, 29], [55.2, 37], [54.6, 49]]]) { const q = curve(pts, false); let ly = -9; for (const [x, y] of q) if (y - ly >= 3) { ly = y; const X = Math.floor(x), Y = Math.floor(y); b.dot('s', 0, X, Y, { on: ['sl', 'sr'] }); b.dot(null, 4, X, Y + 1, { on: ['sl', 'sr'] }); } } },
      flight(b) { const c = cut('boxy', { H: 47, ny: 9, sy: 12.4, sh: 19.8, aw: 18.2, hw: 18.2 }); shell(b, c, { sleeve: 'long', rib: 6, ribIn: 2.4, cuff: 5.4, ctex: ribs, tex: (x, y) => (hash(x >> 2, y >> 2, 6) > 0.86 ? ['f', 1] : 0), stex: (x, y) => (hash(x >> 2, y >> 2, 8) > 0.88 ? ['f', 1] : 0) }); hide(b, c); b.line('f', 2, [[CX - 18, 46], [CX, 46.6], [CX + 18, 46]], { on: ['body'], dash: [3, 1] });
        for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p)), q = [[CX - 7, 32.4, 1], [CX - 4.6, 35.4, 1], [CX - 6.4, 39, 1], [CX - 13.6, 45, 1], [CX - 16, 42, 1]]; b.fill('m', m(q), { on: ['body'], tone: 0 }); const e = m([...q, q[0]]).map(([x, y, k]) => [d < 0 ? x : x - 1, y, k]); b.line('f', 2, e, { on: ['body'], dash: [3, 1] }); const X = d < 0 ? CX - 8 : CX + 7; b.dot('b', 0, X, 37); b.dot('b', 2, X + 1, 37); b.dot('b', 3, X, 38); b.dot('b', 4, X + 1, 38); const x0 = d < 0 ? CX - 14 : CX + 11; b.fill('m', [[x0, 27, 1], [x0 + 3, 27, 1], [x0 + 3, 31, 1], [x0, 31, 1]], { on: ['body'] }); }
        b.fill('p', [[CX + 5, 21.4, 1], [CX + 13, 20.6, 1], [CX + 13.6, 27, 1], [CX + 10, 27.8], [CX + 5, 27.4, 1]], { on: ['body'] }); for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) b.dot('b', (r + k) % 2 ? 1 : 2, CX + 6 + k * 2, 22 + r * 2, { on: ['body'] }); b.line(null, 4, [[53, 26], [57, 26], [57.6, 35], [54, 35], [53, 26]].map((p) => [...p, 1]), { on: ['sr'] }); for (let y = 27; y < 35; y++) b.dot('b', y % 2 ? 1 : 3, 54 + (y > 31 ? 1 : 0), y, { on: ['sr'] });
        b.fill('m', [[CX - 5, 46, 1], [CX + 5, 46, 1], [CX + 5, 53.4, 1], [CX - 5, 53.4, 1]], { g: 'rib' }); collar(b, c, 'm', { w: 1.8, len: 1.4, in: 'k', label: true, edge: 'f' }); for (const x of [CX - 10, CX + 9]) { b.dot('b', 0, x, 17); b.dot('b', 3, x, 18); } zip(b, 17, 53, 'b'); },
    },
    bottom: {},
  };

  // ---------------------------------------------------------------- trousers
  // waist and hip half widths, crotch height, then each leg's outside and inside edge at the knee and the hem
  const LEGS = {
    baggy: { w: 10.4, hip: 13.8, cy: 23, ko: 16.2, ki: 1.6, ho: 17.6, hi: 3, H: 57 }, straight: { w: 10, hip: 12.6, cy: 22, ko: 13, ki: 2, ho: 13, hi: 3.4, H: 57 }, barrel: { w: 10.4, hip: 14, cy: 23, ko: 18.6, ki: 1.6, ho: 15.4, hi: 3.6, H: 57 }, cinch: { w: 10.4, hip: 14, cy: 23, ko: 16.8, ki: 1.6, ho: 13.6, hi: 4.4, H: 56 }, shorts: { w: 11, hip: 14.6, cy: 25, ko: 17, ki: 1.6, ho: 17.6, hi: 2.4, H: 37 }, jorts: { w: 11, hip: 15.4, cy: 24, ko: 18.6, ki: 1.4, ho: 19.4, hi: 2, H: 44 }, tight: { w: 9.6, hip: 11.6, cy: 23, ko: 9.6, ki: 2.4, ho: 7.6, hi: 3.4, H: 56 },
  };
  function legsOf(b, L, o = {}) {
    const T = 5, tex = o.tex, ky = (L.cy + L.H) / 2;
    const leg = [[CX + 0.4, T + 3, 1], [CX - L.w, T + 3, 1], [CX - L.hip, L.cy - 6], [CX - L.ko, ky], [CX - L.ho, L.H, 1], [CX - L.hi, L.H + 1, 1], [CX - L.ki, ky], [CX + 0.4, L.cy, 1]];
    if (o.cuff) for (const [g, p] of [['kl', [[CX - L.ho + 1, L.H - 1, 1], [CX - L.hi - 1, L.H - 0.4, 1], [CX - L.hi - 1.4, L.H + 3, 1], [CX - L.ho + 1.4, L.H + 2, 1]]]]) { b.fill('t', p, { g, tex: ribs }); b.fill('t', mir(p), { g: 'kr', tex: ribs }); }
    b.fill('m', leg, { g: 'll', tex }); b.fill('m', mir(leg), { g: 'lr', tex });
    for (let y = T + 4; y < L.cy; y++) { b.dot(null, 3, CX, y); }
    b.fill('t', whole([[CX, T + 0.6, 1], [CX - L.w, T - 0.4, 1], [CX - L.w - 0.4, T + 3.6, 1], [CX, T + 4.6, 1]]), { g: 'wb', tex: o.elastic ? (x) => (x % 2 ? 1 : 0) : o.wtex });
    const f = (p, g, q) => b.fold(p, { on: [g], ...q });
    f([[CX - 3, L.cy + 1], [CX - 7, L.cy + 3], [CX - 11, L.cy + 3.4]], 'll', { v: 0 }); f([[CX + 2, L.cy + 1], [CX + 6, L.cy + 3], [CX + 10, L.cy + 3.4]], 'lr', { v: 0 }); f([[CX - 2.4, L.cy + 3], [CX - 6, L.cy + 5.4], [CX - 9, L.cy + 6]], 'll', { d: 1, v: 0 }); f([[CX + 2, L.cy + 3], [CX + 5, L.cy + 5.4], [CX + 8, L.cy + 6]], 'lr', { d: 1, v: 0 });
    if (L.H > 50) { const y = ky + 4, l = CX - (L.ko + L.ki) / 2, r = CX + (L.ko + L.ki) / 2; f([[l - 1, y - 6], [l + 0.6, y + 2], [l - 0.4, y + 10]], 'll'); f([[r - 1, y - 6], [r + 0.8, y + 2], [r, y + 10]], 'lr'); }
  }
  const stitchFly = (b, L, code, t = 2) => { b.line(code, t, [[CX + 3.4, 10], [CX + 3.6, L.cy - 8], [CX + 1, L.cy - 4]], { on: ['lr'], dash: code === 'l' ? [2, 1] : null }); };
  const jeans = (b, L) => { for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.line(null, 4, m([[CX - 5, 9], [CX - 6.4, 13], [CX - L.hip + 0.6, 15.6]]), { on: ['ll', 'lr'] }); b.line('l', 2, m([[CX - 4, 9], [CX - 5.4, 14.4], [CX - L.hip + 1, 17]]), { on: ['ll', 'lr'], dash: [2, 1] }); } stitchFly(b, L, 'l'); b.dot('b', 0, CX - 1, 7); b.dot('b', 2, CX, 7); b.dot('b', 3, CX - 1, 8); for (const x of [CX - 8, CX + 7]) for (const y of [4, 5, 6, 7, 8]) b.dot('t', y === 4 ? 1 : 3, x, y, { on: ['wb'] }); };
  const faded = (L) => (x, y) => { const u = Math.abs(x - 31.5), mid = (L.ko + L.ki) / 2, k = Math.abs(u - mid) < (y < 42 ? 4.4 : 2.4) - Math.abs(y - 32) * 0.12; return [y > 14 && k && hash(x >> 1, y >> 2, 3) > 0.12 ? 'f' : 'm', denim(x, y)]; };
  const hemStitch = (b, L, code) => { for (const [g, s] of [['ll', -1], ['lr', 1]]) { b.line(code, code === 'l' ? 2 : 3, s < 0 ? [[CX - L.ho - 1, L.H - 2], [CX - L.hi, L.H - 1]] : [[CX + L.ho, L.H - 2], [CX + L.hi - 1, L.H - 1]], { on: [g], dash: [2, 1] }); } };
  const cords = (b, code = 'l') => { for (const [x, l] of [[CX - 3, 8], [CX + 2, 7]]) { for (let k = 0; k < l; k++) { b.dot(code, 2, x, 8 + k); b.dot(null, 4, x + 1, 8 + k); } b.dot(code, 1, x, 8 + l); } };
  const slash = (b, L) => { for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.line(null, 4, m([[CX - L.w + 1.6, 10], [CX - L.hip + 1, 19]]), { on: ['ll', 'lr'] }); b.line(null, 1, m([[CX - L.w + 2.6, 10], [CX - L.hip + 2, 19]]), { on: ['ll', 'lr'] }); } };
  // a line down the outside of each leg, `k` of the way across from the outside edge
  const sideLine = (b, L, code, t, k, o = {}) => { const ky = (L.cy + L.H) / 2, e = (a, c) => a + (c - a) * k, p = [[CX - e(L.w, 2), 9], [CX - e(L.hip, 1), L.cy - 6], [CX - e(L.ko, L.ki), ky], [CX - e(L.ho, L.hi), L.H + 1]]; b.line(code, t, p, { on: ['ll'], ...o }); b.line(code, t, mir(p).map(([x, y]) => [x - 1, y]), { on: ['lr'], ...o }); };
  const bags = (b, L) => { for (const d of [-1, 1]) { const y = L.cy + 5, x1 = CX - (L.ko - 0.6), q = [[x1 - 0.6, y, 1], [x1 + 7, y, 1], [x1 + 7, y + 11, 1], [x1 - 1, y + 11, 1]], fl = [[x1 - 1, y - 1, 1], [x1 + 7.4, y - 1, 1], [x1 + 7.4, y + 2.6, 1], [x1 - 1.4, y + 2.6, 1]]; b.fill('m', d < 0 ? q : mir(q), { on: ['ll', 'lr'], tex: b.G.cloth }); b.fill('m', d < 0 ? fl : mir(fl), { on: ['ll', 'lr'], tex: b.G.cloth }); const X = d < 0 ? Math.round(x1 + 3) : 2 * CX - 1 - Math.round(x1 + 3); b.dot('l', 1, X, y + 1); } };
  const camo = (x, y) => { const v = (s, k) => { const a = x / s, c = y / s, i = Math.floor(a), j = Math.floor(c), u = a - i, w = c - j, f = (p, q) => hash(p, q, k); return (f(i, j) * (1 - u) + f(i + 1, j) * u) * (1 - w) + (f(i, j + 1) * (1 - u) + f(i + 1, j + 1) * u) * w; }; const p = v(5, 1), q = v(6, 2); return p > 0.62 ? 'a' : q > 0.64 ? 'f' : p < 0.3 && q < 0.42 ? 'l' : 'm'; };
  Object.assign(DRAW.bottom, {
    shorts(b) { const L = LEGS.shorts; legsOf(b, L, { elastic: true }); slash(b, L); cords(b, 'w'); hemStitch(b, L, null); },
    leggings(b) { const L = LEGS.tight; b.fill('k', [[CX, 4, 1], [CX, 4.2, 1], [CX, 4.4, 1]], { g: 'in' }); legsOf(b, L); sideLine(b, L, null, 3, 0.28); b.line(null, 1, [[CX - 9, 10], [CX, 13], [CX + 9, 10]], { on: ['ll', 'lr'] }); },
    baggy(b) { const L = LEGS.baggy; legsOf(b, L, { tex: b.G.flame ? denim : faded(L), wtex: denim }); if (b.G.flame) for (const s of [-1, 1]) for (const [x, h] of [[5, 15], [9, 19], [13.4, 13], [17, 17]]) { const X = CX + s * x, t = [[X - 2.6, 58, 1], [X - 2, 58 - h * 0.5], [X + 0.6, 58 - h, 1], [X + 1, 58 - h * 0.6], [X + 2.6, 58, 1]]; b.fill('a', t, { on: ['ll', 'lr'], quiet: true }); } jeans(b, L); if (b.G.studs) sideLine(b, L, 's', 1, 0.18, { dash: [1, 2] }); else sideLine(b, L, null, 3, 0.1); hemStitch(b, L, 'l'); },
    straight(b) { const L = LEGS.straight; legsOf(b, L, { tex: faded(L), wtex: denim }); jeans(b, L); hemStitch(b, L, 'l'); },
    jorts(b) { const L = LEGS.jorts; legsOf(b, L, { tex: faded(L), wtex: denim }); jeans(b, L); hemStitch(b, L, 'l'); },
    sweats(b) { const L = LEGS.baggy; legsOf(b, L, { elastic: true }); if (b.G.two) sideLine(b, L, 'a', 2, 0.1); if (b.G.line) { sideLine(b, L, 'l', 2, b.G.two ? 0.19 : 0.14); if (b.G.twin) sideLine(b, L, 'l', 2, 0.27); else if (b.G.two) sideLine(b, L, 'l', 2, 0.02); } slash(b, L); cords(b, b.G.line ? 'l' : 'w'); hemStitch(b, L, null); },
    barrel(b) { const L = LEGS.barrel; legsOf(b, L, { elastic: true }); sideLine(b, L, 'l', 2, 0.3); for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.fold(m([[CX - 17, 36], [CX - 14.4, 45], [CX - 13.6, 54]]), { on: ['ll', 'lr'] }); } slash(b, L); stitchFly(b, L, null, 3); cords(b, 'm'); hemStitch(b, L, null); },
    cargo(b) { const L = LEGS.baggy, tex = b.G.camo ? camo : null; b.G.cloth = b.G.camo ? camo : null; legsOf(b, L, { tex, wtex: b.G.camo ? camo : null }); bags(b, L); slash(b, L); stitchFly(b, L, null, 3); b.dot('t', 0, CX - 1, 7); b.dot('t', 4, CX, 8); for (const x of [CX - 8, CX + 7]) for (const y of [4, 5, 6, 7, 8]) b.dot(null, 3, x, y, { on: ['wb'] }); hemStitch(b, L, null); },
    para(b) { const L = LEGS.cinch; legsOf(b, L, { elastic: true }); bags(b, L); slash(b, L); cords(b); for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.fold(m([[CX - 13, 47], [CX - 12, 55]]), { on: ['ll', 'lr'] }); b.fold(m([[CX - 9, 48], [CX - 9, 56]]), { on: ['ll', 'lr'] }); b.line('l', 2, m([[CX - L.ho, 55], [CX - L.hi, 56]]), { on: ['ll', 'lr'] }); const [[X]] = m([[CX - L.ho - 1, 0]]); b.dot('l', 1, Math.floor(X), 56, { free: true }); b.dot('l', 3, Math.floor(X), 57, { free: true }); } },
    wind(b) { const L = LEGS.baggy; legsOf(b, L, { elastic: true }); const two = b.G.two; if (two) for (const d of [-1, 1]) { const q = [[CX - 11, 9, 1], [CX - 7, 9, 1], [CX - 11, 24], [CX - 13, 40], [CX - 9, 58, 1], [CX - 22, 58, 1], [CX - 22, 20]]; b.fill('a', d < 0 ? q : mir(q), { on: ['ll', 'lr'], quiet: true }); } for (const d of [-1, 1]) { const m = (p) => (d < 0 ? p : mir(p).map(([x, y, k]) => [x - 1, y, k])); b.line('l', 1, m([[CX - 7, 9], [CX - 11, 24], [CX - 13, 40], [CX - 9, 58]]), { on: ['ll', 'lr'] }); b.fold(m([[CX - 15, 30], [CX - 16.4, 40]]), { on: ['ll', 'lr'] }); b.fold(m([[CX - 5, 34], [CX - 6, 46]]), { on: ['ll', 'lr'] }); } cords(b); hemStitch(b, L, null); },
  });

  // ================================================================== A PICTURE
  const CODES = {
    top: { m: R.TOP, t: R.TRIM, a: RG.TOP2, l: RG.TOPL, f: RG.TOPF }, outer: { m: RG.OUT, t: RG.OUTT, a: RG.OUT2, a2: RG.OUT3, l: RG.OUTL, k: RG.OLIN, f: RG.OUTF, h: RG.FUR, h2: RG.FUR2, p: RG.PATCH, q: RG.PATCH2 }, bottom: { m: R.BOT, t: R.WAIST, a: RG.BOT2, l: RG.BOTL, f: RG.BOTF },
  };
  const cache = new Map();
  // slot: 'top' | 'outer' | 'bottom'. look: the parts of a look the piece can show ({ num, print, accent }), color: a plain colour for older looks
  function shot(slot, id, k, look = {}, color = null) {
    const defs = { top: WR.TOPS, outer: WR.OUTERS, bottom: WR.BOTTOMS }[slot], g = defs[id], way = g.ways[k] || (color ? { m: color } : g.ways[0]);
    const key = [slot, id, k, color, look.num, look.print, look.accent].join('|'); if (cache.has(key)) return cache.get(key);
    const pal0 = {}; WR.palette({ [slot]: id, [slot + 'Way']: g.ways[k] ? k : null, [slot + 'Color']: color, accent: look.accent, print: look.print, acc: {} }, pal0);
    const pal = {}; for (const [c, r] of Object.entries(CODES[slot])) if (pal0[r]) pal[c] = pal0[r];
    if (!pal.m) { pal.m = A.ramp(way.m); pal.t = A.ramp(WR.shade(way.m, -0.05)); pal.l = pal.t; } // (the basics, which aren't cut from the wardrobe)
    pal.k = pal.k && slot === 'outer' ? pal.k : A.ramp(WR.shade(way.m, -0.13)); pal.s = pal0[RG.SILVER]; pal.b = pal0[RG.BRASS]; pal.z = way.z === 'b' ? pal.b : pal.s; pal.w = A.ramp('#eeece6');
    if (way.p) pal.p = A.ramp(way.p); for (let i = 0; i < 4; i++) if (pal0[RG.PR1 + i]) pal['p' + (i + 1)] = pal0[RG.PR1 + i];
    const b = board(); Object.assign(b.G, { two: !!way.a, line: !!way.l, twin: !!way.twin, sherpa: !!way.sherpa, flame: !!way.flame, studs: !!way.studs, camo: !!way.camo });
    DRAW[slot][id](b, look); const r = { w: W, h: H, px: b.done(pal, !!g.sheen) }; cache.set(key, r); if (cache.size > 300) cache.delete(cache.keys().next().value); return r;
  }
  return { shot, W, H, DRAW };
})();
if (typeof module !== 'undefined') module.exports = WEARSHOTS;
