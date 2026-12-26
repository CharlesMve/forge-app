/* FORGE avatars v3: a tiny 3D figure (lofted head/torso, sphere-chain limbs,
   hair volumes, sneaker shells) drawn down to pixel art with flat cel shading
   and clean outlines. Every view comes from the same model, so front, 3/4,
   side and back always agree, and turning is just a rotation (yaw). */
const AV = (() => {
  // feet touch row AY, body centred on column AX (the how-to stage runs its own copy of all this on a bigger canvas)
  const { W, H, AX, AY } = typeof STAGE_SIZE !== 'undefined' && STAGE_SIZE ? STAGE_SIZE : { W: 44, H: 66, AX: 22, AY: 62 };
  const R = { SKIN: 1, HAIR: 2, TOP: 3, TRIM: 4, BOT: 5, STRIPE: 6, SOCK: 7, SHOE: 8, SOLE: 9, BAND: 10, GOLD: 11, STEEL: 12, PLATE: 13, LENS: 14, CAP: 15, WAIST: 16, LACE: 17, LIP: 18 };
  const P = { BACK: 1, LEGF: 2, ARMF: 3, LEGN: 4, BODY: 5, NECK: 6, HEAD: 7, HAIR: 8, ARMN: 9, ACC: 10, PROP: 11, ARML: 12, ARMR: 13, LEGL: 14, LEGR: 15,
    // garment layers: seat of the pants, top, jacket, their sleeves (L/R) and the trouser legs (L/R)
    PANTS: 40, TOPS: 41, OUTS: 42, TSL: 44, TSR: 45, OSL: 46, OSR: 47, LGL: 48, LGR: 49 };

  // ------------------------------------------------------------------ colour
  const hex2 = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A = hex2(a), B = hex2(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };
  function rgb2hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; }
  function hsl2hex(h, s, l) { h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l)); const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return toHex((r + m) * 255, (g + m) * 255, (b + m) * 255); }
  const towards = (h, t, amt) => { const d = ((t - h + 540) % 360) - 180; return h + Math.sign(d) * Math.min(Math.abs(d), amt); };
  function ramp(base) {
    const [h, s, l] = rgb2hsl(hex2(base)); const dark = l < 0.25, light = l > 0.85;
    return {
      spec: hsl2hex(towards(h, 55, 10), s * 0.8, Math.min(0.97, l + (dark ? 0.27 : light ? 0.1 : 0.22))),
      hi: hsl2hex(towards(h, 50, 8), s * 0.95, l + (dark ? 0.13 : light ? 0.06 : 0.11)),
      base,
      sh: hsl2hex(towards(h, 245, l > 0.55 ? 5 : 10), Math.min(1, s * (l > 0.55 ? 0.78 : 1.08) + 0.03), l - (dark ? 0.06 : light ? 0.1 : 0.11)),
      deep: hsl2hex(towards(h, 250, l > 0.55 ? 9 : 18), Math.min(1, s * (l > 0.55 ? 0.7 : 1.1) + 0.05), l - (dark ? 0.1 : light ? 0.2 : 0.21)),
      line: hsl2hex(towards(h, 255, 24), Math.min(1, s * 0.9 + 0.1), Math.min(0.16, l * 0.3)),
    };
  }
  const SKINS = {
    deep: { spec: '#b98058', hi: '#9c6745', base: '#835236', sh: '#683e28', deep: '#4d2c1c', line: '#24130b' },
    brown: { spec: '#efbc95', hi: '#dfa67d', base: '#c98a63', sh: '#aa6c4d', deep: '#85513a', line: '#44261d' },
    tan: { spec: '#f8d3aa', hi: '#eebf93', base: '#dba373', sh: '#bd8357', deep: '#9a6440', line: '#4d2f1d' },
    light: { spec: '#fff1e0', hi: '#fadbc0', base: '#f0c19e', sh: '#d7a07c', deep: '#b47d5c', line: '#5a3828' },
    pale: { spec: '#ffffff', hi: '#fff0e5', base: '#f9dcc8', sh: '#e7bba2', deep: '#c9957c', line: '#5e3d2e' },
  };
  const FIXED = {
    [R.SOLE]: { hi: '#ffffff', base: '#eceef3', sh: '#c6cad3', deep: '#9ca2ae', line: '#262a34' },
    [R.SOCK]: { hi: '#ffffff', base: '#eef0f4', sh: '#cbcfd8', deep: '#a5abb7', line: '#363b47' },
    [R.LACE]: { hi: '#ffffff', base: '#f4f5f8', sh: '#d2d6de', deep: '#abb1bd', line: '#262a34' },
    [R.GOLD]: { hi: '#fff1a8', base: '#f5c542', sh: '#c9962a', deep: '#9a6d1c', line: '#4a3108' },
    [R.STEEL]: { hi: '#f2f4f8', base: '#c4c9d3', sh: '#8f96a5', deep: '#6b7282', line: '#1f222a' },
    [R.PLATE]: { hi: '#5b6378', base: '#3a4052', sh: '#2a2f3e', deep: '#1d212c', line: '#0b0d12' },
    [R.LENS]: { hi: '#6b7a9c', base: '#1d2233', sh: '#141824', deep: '#0d1018', line: '#05060a' },
  };

  // ------------------------------------------------------------------ build specs
  function spec(g, b) {
    const m = g === 'm', bb = Math.max(0, Math.min(2, b || 0));
    const pick = (a, c) => { const v = m ? a : c, i = Math.min(1, Math.floor(bb)), t = bb - i; return v[i] + (v[i + 1] - v[i]) * t; };
    return {
      b: bb, m,
      sh: pick([6.9, 8.3, 9.9], [5.3, 6.0, 6.8]),       // half shoulder width
      chestD: pick([4.5, 5.0, 5.45], [4.1, 4.4, 4.75]),  // chest depth radius
      waist: pick([5.0, 5.75, 6.3], [4.0, 4.4, 4.9]),
      waistD: pick([3.9, 4.35, 4.95], [3.5, 3.7, 3.95]),
      hips: pick([5.0, 5.55, 6.05], [6.1, 6.8, 7.4]),
      hipD: pick([4.1, 4.4, 4.75], [4.6, 5.0, 5.35]),
      neck: pick([2.35, 2.95, 3.85], [1.75, 2.0, 2.35]),
      trap: pick([0.2, 0.75, 1.75], [0.0, 0.1, 0.45]),
      upper: pick([1.45, 1.85, 2.3], [1.2, 1.4, 1.7]),
      delt: pick([1.6, 2.2, 3.0], [1.3, 1.6, 2.05]),
      bicep: pick([0.0, 0.5, 1.25], [0.0, 0.2, 0.55]),
      tricep: pick([0.0, 0.35, 0.9], [0.0, 0.15, 0.45]),
      fore: pick([1.35, 1.65, 2.05], [1.1, 1.28, 1.52]),
      brachio: pick([0.0, 0.3, 0.7], [0.0, 0.12, 0.3]),
      wrist: pick([1.0, 1.15, 1.4], [0.8, 0.9, 1.02]),
      fist: pick([1.7, 1.9, 2.2], [1.42, 1.55, 1.75]),
      thigh: pick([2.4, 2.85, 3.4], [2.8, 3.25, 3.65]),
      quad: pick([0.0, 0.35, 0.8], [0.0, 0.2, 0.5]),
      knee: pick([1.75, 2.05, 2.45], [1.65, 1.9, 2.15]),
      calf: pick([1.4, 1.75, 2.15], [1.45, 1.72, 1.95]),
      calfB: pick([0.1, 0.45, 0.85], [0.2, 0.4, 0.6]),
      ankle: pick([1.25, 1.4, 1.6], [1.0, 1.1, 1.22]),
      pec: pick([0.15, 0.55, 1.2], [0.0, 0.0, 0.0]),
      bust: m ? 0 : pick([0, 0, 0], [1.0, 1.15, 1.22]),
      abs: pick([0.0, 0.0, 0.5], [0.0, 0.0, 0.4]),
      lat: pick([0.1, 0.4, 1.2], [0, 0.08, 0.35]),
      glute: m ? 0.3 : pick([0, 0, 0], [0.95, 1.15, 1.35]),
      shoe: m ? 1 : 0.9,
    };
  }

  // ------------------------------------------------------------------ head shape (model space, y down, ground 0)
  const HEAD = { top: -51.6, bottom: -35.6 };
  // (asked for the same height hundreds of times in a row, all the way round the head: it remembers the last one)
  const knots = (pts) => { const Y = Float64Array.from(pts.map((p) => p[0])), Vv = Float64Array.from(pts.map((p) => p[1])), n = pts.length; let ly = NaN, lv = 0; const at = (y) => { if (y <= Y[0]) return Vv[0]; for (let i = 1; i < n; i++) if (y <= Y[i]) { const t = (y - Y[i - 1]) / (Y[i] - Y[i - 1]); const s = t * t * (3 - 2 * t); return Vv[i - 1] + (Vv[i] - Vv[i - 1]) * (0.5 * t + 0.5 * s); } return Vv[n - 1]; }; return (y) => { if (y === ly) return lv; ly = y; return (lv = at(y)); }; };
  // the cranium is shared; the jaw differs: guys get a wider, squarer jaw and a firmer chin, girls a softer, narrower one
  const CRX = [[-51.7, 0], [-51.2, 4.6], [-50.4, 7.0], [-49.2, 8.6], [-48, 9.4], [-46.6, 9.85], [-45, 10], [-41.5, 10]];
  const CRF = [[-51.7, 0], [-51.2, 4.2], [-50.4, 6.4], [-49.2, 7.8], [-48, 8.5], [-46.6, 8.85], [-44, 9.0], [-41.5, 9.0]];
  // Face shapes. Each is the jaw from the cheekbones down: half widths at y = -40.2, -39, -38, -37, -36.2 and where the chin
  // ends, then the same for its depth. w widens or slims the whole head a touch; hollow shades in under the cheekbones.
  // The skull stays close to the shared one, so every hairstyle, hat and pair of glasses sits the same on all of them.
  const SHAPES = {
    m: {
      classic: { n: 'Classic', x: [9.85, 9.35, 8.55, 7.4, 5.5], z: [8.85, 8.6, 8.2, 7.45, 5.9], end: -35.6 },
      round: { n: 'Round', x: [10.4, 10.4, 9.95, 8.8, 6.6], z: [9.0, 8.95, 8.6, 7.8, 6.1], end: -35.6, w: 1.03 },
      oval: { n: 'Oval', x: [9.2, 8.55, 7.7, 6.7, 5.5], z: [8.8, 8.5, 8.1, 7.5, 6.5], end: -34.5, w: 0.95, mouth: 0.3 },
      square: { n: 'Square', x: [9.8, 9.8, 9.7, 9.3, 8.3], z: [8.85, 8.75, 8.6, 8.3, 7.6], end: -34.9, w: 0.985 },
      sharp: { n: 'Sharp', x: [9.7, 8.6, 7.1, 5.5, 4.2], z: [8.9, 8.6, 8.1, 7.3, 6.1], end: -34.6, hollow: 1 },
      long: { n: 'Long', x: [8.95, 8.8, 8.45, 7.8, 6.8], z: [8.75, 8.6, 8.35, 7.9, 7.2], end: -33.9, w: 0.91, mouth: 0.75, up: 1 },
    },
    f: {
      classic: { n: 'Soft', x: [9.45, 8.45, 7.25, 5.7, 3.7], z: [8.8, 8.45, 7.8, 6.7, 4.7], end: -35.6 },
      round: { n: 'Round', x: [10.3, 10.1, 9.3, 7.7, 5.4], z: [8.95, 8.75, 8.2, 7.0, 5.0], end: -35.6, w: 1.025 },
      oval: { n: 'Oval', x: [8.95, 8.2, 7.2, 6.1, 4.9], z: [8.75, 8.4, 7.8, 7.0, 5.8], end: -34.6, w: 0.95, mouth: 0.3 },
      square: { n: 'Defined', x: [9.5, 9.25, 8.75, 7.6, 5.5], z: [8.8, 8.55, 8.2, 7.4, 5.9], end: -35.1, w: 0.985, hollow: 1 },
      sharp: { n: 'Heart', x: [10.05, 8.6, 6.6, 4.7, 3.0], z: [8.9, 8.4, 7.5, 6.2, 4.4], end: -35.1, w: 1.01 },
      long: { n: 'Long', x: [8.75, 8.4, 7.8, 6.8, 5.5], z: [8.7, 8.45, 8.1, 7.4, 6.3], end: -34.0, w: 0.91, mouth: 0.7, up: 1 },
    },
  };
  const HEADS = {};
  for (const g of ['m', 'f']) for (const [k, q] of Object.entries(SHAPES[g])) {
    const w = q.w || 1, ys = [-40.2, -39, -38, -37, -36.2], jaw = (v) => [...ys.map((y, i) => [y, v[i]]), ...(q.end > -35.4 ? [[-35.5, v[4] * 0.74]] : []), [q.end, 0]];
    HEADS[g + k] = { RX: knots([...CRX.map(([y, v]) => [y, v * (1 + (w - 1) * Math.max(0.35, Math.min(1, (y + 51.7) / 6)))]), ...jaw(q.x)]), RF: knots([...CRF, ...jaw(q.z)]), end: q.end, hollow: q.hollow || 0, mouth: q.mouth || 0, up: q.up || 0 };
  }
  let HG = HEADS.mclassic;
  const setHead = (g, shape) => { const f = g === 'f' ? 'f' : 'm'; HG = HEADS[f + shape] || HEADS[f + 'classic']; };
  const headNow = () => HG;
  const headRX = (y) => HG.RX(y);
  const headRF = (y) => HG.RF(y);
  const headRB = knots([[-51.7, 0], [-51.2, 4.8], [-50.4, 7.3], [-49.2, 8.8], [-48, 9.5], [-46, 9.9], [-43, 9.8], [-41.5, 9.2], [-40.2, 8.2], [-39, 6.6], [-38, 5.0], [-37, 3.6], [-36.2, 2.4], [-35.6, 0]]);
  // superellipse radius toward angle phi (0 = front/+z, +90deg = +x)
  // (nearly every angle asked for is one of the 241 the raster goes round in: their sines are looked up)
  const NT = 240, TW = (2 * Math.PI) / NT, TPH = Float64Array.from({ length: NT + 1 }, (_, k) => -Math.PI + k * TW), TSN = TPH.map(Math.sin), TCS = TPH.map(Math.cos);
  function ell2(phi, rx, rf, rb) { const k = Math.round((phi + Math.PI) / TW), on = k >= 0 && k <= NT && TPH[k] === phi, s = on ? TSN[k] : Math.sin(phi), c = on ? TCS[k] : Math.cos(phi); const rz = c >= 0 ? rf : rb; if (rx < 1e-3 || rz < 1e-3) return 0; return 1 / Math.sqrt((s / rx) ** 2 + (c / rz) ** 2); }
  const headR = (phi, y) => ell2(phi, headRX(y), headRF(y), headRB(y));

  // ------------------------------------------------------------------ view math
  const L = (() => { const v = [-0.5, -0.66, 0.6], n = Math.hypot(...v); return v.map((a) => a / n); })();
  function makeView(yawDeg) { const a = (yawDeg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { c, s, yaw: yawDeg, to: (p) => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c], from: (v) => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c] }; }

  // ------------------------------------------------------------------ primitives
  const sph = (c, r, part, mat, extra) => ({ t: 'sph', c, r, part, mat, ...extra });
  const ell = (c, rad, axes, part, mat, extra) => ({ t: 'ell', c, rad, axes, part, mat, ...extra });
  const loft = (y0, y1, slice, part, mat, extra) => ({ t: 'loft', y0, y1, slice, part, mat, ...extra });
  // smooth tube from a to b: radius rf(t), centre nudged by off(t) (for one-sided muscle bulges)
  const limb = (a, b, rf, part, mat, extra = {}, off = null) => ({ t: 'limb', a, b, rf, off, part, mat, ...extra });
  // chain of spheres from a to b, radius function rf(t), optional side offset function off(t)->[x,y,z]
  function chain(out, a, b, rf, part, mat, extra = {}, step = 0.45) {
    const L0 = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, n = Math.max(2, Math.ceil(L0 / step));
    for (let i = 0; i <= n; i++) { const t = i / n; out.push(sph([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], rf(t), part, mat, { ...extra, tt: t })); }
  }

  // ------------------------------------------------------------------ raster
  // keep: these same shapes are about to be looked at from other sides too, so how far out each row of them reaches (the
  // slowest thing to work out, and the same from every side) is kept on them
  function raster(prims, view, keep = false) {
    const N = W * H;
    const B = { code: new Uint8Array(N), tt: new Float32Array(N), z: new Float32Array(N).fill(-1e9), prim: new Int16Array(N).fill(-1), nx: new Float32Array(N), ny: new Float32Array(N), nz: new Float32Array(N), mx: new Float32Array(N), my: new Float32Array(N), mz: new Float32Array(N) };
    // (`late` ones go on once everything they lie over is there)
    const draw = (p, idx) => {
      if (p.t === 'sph') {
        const c = view.to(p.c), r = p.r;
        const x0 = Math.max(0, Math.floor(c[0] - r + AX)), x1 = Math.min(W - 1, Math.ceil(c[0] + r + AX)), y0 = Math.max(0, Math.floor(c[1] - r + AY)), y1 = Math.min(H - 1, Math.ceil(c[1] + r + AY));
        for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
          const dx = X + 0.5 - AX - c[0], dy = Y + 0.5 - AY - c[1], d2 = dx * dx + dy * dy; if (d2 > r * r) continue;
          const dz = Math.sqrt(r * r - d2), z = c[2] + dz, i = Y * W + X;
          if (z > B.z[i]) { B.z[i] = z; B.prim[i] = idx; B.nx[i] = dx / r; B.ny[i] = dy / r; B.nz[i] = dz / r; const vx = X + 0.5 - AX; B.mx[i] = vx * view.c - z * view.s; B.my[i] = Y + 0.5 - AY; B.mz[i] = vx * view.s + z * view.c; }
        }
      } else if (p.t === 'ell') {
        // local axes (model space unit vectors) -> view space
        const c = view.to(p.c), ax = p.axes.map((a) => view.to(a)), rad = p.rad, rm = Math.max(...rad);
        const x0 = Math.max(0, Math.floor(c[0] - rm + AX)), x1 = Math.min(W - 1, Math.ceil(c[0] + rm + AX)), y0 = Math.max(0, Math.floor(c[1] - rm + AY)), y1 = Math.min(H - 1, Math.ceil(c[1] + rm + AY));
        const a0 = ax[0], a1 = ax[1], a2 = ax[2], r0 = rad[0], r1 = rad[1], r2 = rad[2];
        const ld0 = -a0[2] / r0, ld1 = -a1[2] / r1, ld2 = -a2[2] / r2, Aq = ld0 * ld0 + ld1 * ld1 + ld2 * ld2;
        for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
          const ox = X + 0.5 - AX - c[0], oy = Y + 0.5 - AY - c[1], oz = 50;
          const l0 = (a0[0] * ox + a0[1] * oy + a0[2] * oz) / r0, l1 = (a1[0] * ox + a1[1] * oy + a1[2] * oz) / r1, l2 = (a2[0] * ox + a2[1] * oy + a2[2] * oz) / r2;
          const Bq = 2 * (l0 * ld0 + l1 * ld1 + l2 * ld2), C = l0 * l0 + l1 * l1 + l2 * l2 - 1;
          const disc = Bq * Bq - 4 * Aq * C; if (disc < 0) continue;
          const tt = (-Bq - Math.sqrt(disc)) / (2 * Aq); const i = Y * W + X;
          const zz = c[2] + (oz - tt);
          if (zz > B.z[i]) {
            const p0 = (l0 + tt * ld0) / r0, p1 = (l1 + tt * ld1) / r1, p2 = (l2 + tt * ld2) / r2;
            const n0 = a0[0] * p0 + a1[0] * p1 + a2[0] * p2, n1 = a0[1] * p0 + a1[1] * p1 + a2[1] * p2, n2 = a0[2] * p0 + a1[2] * p1 + a2[2] * p2;
            const nl = Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2) || 1;
            B.z[i] = zz; B.prim[i] = idx; B.nx[i] = n0 / nl; B.ny[i] = n1 / nl; B.nz[i] = n2 / nl;
            const vx = X + 0.5 - AX; B.mx[i] = vx * view.c - zz * view.s; B.my[i] = Y + 0.5 - AY; B.mz[i] = vx * view.s + zz * view.c;
          }
        }
      } else if (p.t === 'limb') {
        const a = view.to(p.a), b = view.to(p.b);
        const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1e-6, Ln = Math.sqrt(L2), ud = [ab[0] / Ln, ab[1] / Ln, ab[2] / Ln];
        const NO = 8, offs = p.off ? Array.from({ length: NO + 1 }, (_, k) => view.to(p.off(k / NO))) : null;
        // bound: the largest radius, plus how far the centreline is pushed off the a-b segment (muscle bulges)
        let rmax = 0; for (let k = 0; k <= 10; k++) rmax = Math.max(rmax, p.rf(k / 10)); rmax += 1.2;
        if (offs) { let om = 0; for (const o of offs) om = Math.max(om, Math.hypot(o[0], o[1], o[2])); rmax += om; }
        const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - rmax + AX)), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0]) + rmax + AX)), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - rmax + AY)), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1]) + rmax + AY));
        const zTop = Math.max(a[2], b[2]) + rmax, zBot = Math.min(a[2], b[2]) - rmax;
        const OF = new Float32Array((NO + 1) * 3); if (offs) for (let k = 0; k <= NO; k++) { OF[k * 3] = offs[k][0]; OF[k * 3 + 1] = offs[k][1]; OF[k * 3 + 2] = offs[k][2]; }
        const RT = new Float32Array(65); for (let k = 0; k <= 64; k++) RT[k] = p.rf(k / 64);
        const rAt = (t) => { const f = t * 64, k = Math.min(63, Math.floor(f)); return RT[k] + (RT[k + 1] - RT[k]) * (f - k); };
        // clip planes cut the tube flat (hems, cuffs): a point is outside when it lies on the plane's normal side
        const clips = p.clip ? p.clip.map((cl) => ({ c: view.to(cl.c), n: view.to(cl.n) })) : null;
        let fdx = 0, fdy = 0, fdz = 0, ftc = 0, fcl = -1;
        const field = (px, py, pz) => {
          const t = ((px - a[0]) * ab[0] + (py - a[1]) * ab[1] + (pz - a[2]) * ab[2]) / L2; const tc = t < 0 ? 0 : t > 1 ? 1 : t;
          let ox = 0, oy = 0, oz = 0; if (offs) { const f = Math.min(NO - 0.001, tc * NO), k = Math.floor(f), u = f - k, k3 = k * 3; ox = OF[k3] + (OF[k3 + 3] - OF[k3]) * u; oy = OF[k3 + 1] + (OF[k3 + 4] - OF[k3 + 1]) * u; oz = OF[k3 + 2] + (OF[k3 + 5] - OF[k3 + 2]) * u; }
          fdx = px - (a[0] + ab[0] * tc + ox); fdy = py - (a[1] + ab[1] * tc + oy); fdz = pz - (a[2] + ab[2] * tc + oz); ftc = tc;
          let dd = Math.sqrt(fdx * fdx + fdy * fdy + fdz * fdz) - rAt(tc); fcl = -1;
          if (clips) for (let q = 0; q < clips.length; q++) { const cl = clips[q], v = (px - cl.c[0]) * cl.n[0] + (py - cl.c[1]) * cl.n[1] + (pz - cl.c[2]) * cl.n[2]; if (v > dd) { dd = v; fcl = q; } }
          return dd;
        };
        // how fast the distance to the tube can possibly change along the way: from far off, that many steps can't have reached
        // it yet, and are taken in one go
        let lip = 0; for (let k = 0; k < 64; k++) lip = Math.max(lip, Math.abs(RT[k + 1] - RT[k]) * 64); if (offs) { let q = 0; for (let k = 0; k < NO; k++) q = Math.max(q, Math.hypot(OF[k * 3 + 3] - OF[k * 3], OF[k * 3 + 4] - OF[k * 3 + 1], OF[k * 3 + 5] - OF[k * 3 + 2]) * NO); lip += q; }
        const leap = 1 / (0.3 * (1.001 + lip / Ln));
        const l2s = ab[0] * ab[0] + ab[1] * ab[1], r2m = rmax * rmax;
        for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
          const vx = X + 0.5 - AX, vy = Y + 0.5 - AY, i = Y * W + X;
          if (zTop <= B.z[i]) continue;
          // quick reject: distance from the 2D segment
          const qx = vx - a[0], qy = vy - a[1]; let t2 = l2s > 1e-6 ? (qx * ab[0] + qy * ab[1]) / l2s : 0; t2 = t2 < 0 ? 0 : t2 > 1 ? 1 : t2; const ex = qx - ab[0] * t2, ey = qy - ab[1] * t2; if (ex * ex + ey * ey > r2m) continue;
          // the tube can only start where some point of the axis is within reach of this pixel: begin the march there
          let zs = -1e9; for (let k = 0; k <= 8; k++) { const tk = k / 8, dx = qx - ab[0] * tk, dy = qy - ab[1] * tk, q = r2m - dx * dx - dy * dy; if (q > 0) { const zk = a[2] + ab[2] * tk + Math.sqrt(q); if (zk > zs) zs = zk; } }
          zs = Math.min(zTop, zs + 0.6); if (zs <= B.z[i]) continue;
          let zf = null;
          // march toward the viewer's back; the last step lands exactly on whatever is already drawn, so a surface
          // just in front of another layer (cloth over cloth) is never stepped over
          const zEnd = Math.max(zBot, B.z[i]);
          for (let z = zs, prev = zs + 0.3; ; prev = z, z -= 0.3) {
            if (z < zEnd) z = zEnd + 1e-4;
            const v = field(vx, vy, z);
            if (v <= 0) { let lo = z, hi = Math.max(prev, z + 1e-3); for (let k = 0; k < 6; k++) { const mid = (lo + hi) / 2; if (field(vx, vy, mid) <= 0) lo = mid; else hi = mid; } zf = lo; break; }
            if (z <= zEnd + 2e-4) break;
            for (let n = Math.floor((v - 1e-5) * leap); n > 0 && z - 0.3 >= zEnd; n--) z -= 0.3;
          }
          if (zf === null || zf <= B.z[i]) continue;
          field(vx, vy, zf);
          const tc = ftc, dt = 0.04, slope = 0.55 * (rAt(Math.min(1, tc + dt)) - rAt(Math.max(0, tc - dt))) / (2 * dt * Ln);
          const rl = Math.sqrt(fdx * fdx + fdy * fdy + fdz * fdz) || 1; let n0 = fdx / rl - ud[0] * slope, n1 = fdy / rl - ud[1] * slope, n2 = fdz / rl - ud[2] * slope;
          if (fcl >= 0) { const cn = clips[fcl].n; n0 = cn[0]; n1 = cn[1]; n2 = cn[2]; }
          const nl = Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2) || 1;
          B.z[i] = zf; B.prim[i] = idx; B.nx[i] = n0 / nl; B.ny[i] = n1 / nl; B.nz[i] = n2 / nl;
          B.mx[i] = vx * view.c - zf * view.s; B.my[i] = vy; B.mz[i] = vx * view.s + zf * view.c; B.tt[i] = tc;
        }
      } else if (p.t === 'stamp') {
        // pixel art set into the picture: it decides its own pixels for this view, each with a depth and a colour code
        for (const [X, Y, z, code] of p.paint(view)) {
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const i = Y * W + X, k = B.prim[i];
          if (k < 0 ? p.on && p.on(code) : z <= B.z[i] && !p.over(prims[k])) continue; // (`on`: lines that only go where something already is)
          const vx = X + 0.5 - AX, vy = Y + 0.5 - AY; B.z[i] = z; B.prim[i] = idx; B.code[i] = code; B.nx[i] = 0; B.ny[i] = 0; B.nz[i] = 1;
          B.mx[i] = vx * view.c - z * view.s; B.my[i] = vy; B.mz[i] = vx * view.s + z * view.c;
        }
      } else if (p.t === 'loft') {
        const y0 = Math.max(0, Math.floor(p.y0 + AY)), y1 = Math.min(H - 1, Math.ceil(p.y1 + AY));
        const tab0 = new Float32Array(NT + 1);
        const vc = view.c, vs = view.s, d = 0.35;
        for (let Y = y0; Y <= y1; Y++) {
          const yy = Y + 0.5 - AY; let row = p.rows && p.rows.get(Y);
          if (!row) {
            const sl = p.slice(yy, true); row = { on: !!sl, tab: tab0, rmax: 0, cx: 0, cz: 0 };
            // radius table for this row (fast inside test)
            if (sl) { const t = keep ? new Float32Array(NT + 1) : tab0; let m = 0; for (let k = 0; k <= NT; k++) { const v = sl.r(TPH[k]); t[k] = v; if (v > m) m = v; } row.tab = t; row.rmax = m; row.cx = sl.cx; row.cz = sl.cz; }
            if (keep) (p.rows || (p.rows = new Map())).set(Y, row);
          }
          const { tab, rmax } = row; if (!row.on || rmax <= 0.01) continue;
          const scx = row.cx, scz = row.cz;
          const ccx = scx * vc + scz * vs, ccz = -scx * vs + scz * vc;
          const x0 = Math.max(0, Math.floor(ccx - rmax + AX)), x1 = Math.min(W - 1, Math.ceil(ccx + rmax + AX));
          // the slices just above and below this row (for the normal), fetched once per row
          let sU, sD, gotU = false, gotD = false;
          const fS = (s2, x, z) => { if (!s2) return 1; const dx = x - s2.cx, dz = z - s2.cz; return Math.hypot(dx, dz) - s2.r(Math.atan2(dx, dz)); };
          const fRow = (x, z) => { const dx = x - scx, dz = z - scz, rho = Math.hypot(dx, dz); const f = (Math.atan2(dx, dz) + Math.PI) / TW, k = Math.min(NT - 1, Math.floor(f)), t = f - k; return rho - (tab[k] + (tab[k + 1] - tab[k]) * t); };
          for (let X = x0; X <= x1; X++) {
            const vx = X + 0.5 - AX; const i = Y * W + X;
            const dxv = vx - ccx; if (Math.abs(dxv) > rmax) continue;
            const zr = Math.sqrt(rmax * rmax - dxv * dxv);
            const zTop = ccz + zr; if (zTop <= B.z[i]) continue;
            const ax0 = vx * vc - scx, az0 = vx * vs - scz;
            let zf = null;
            for (let z = zTop; z >= ccz - zr; z -= 0.3) {
              if (insideRow(ax0, az0, z)) { let lo = z, hi = z + 0.3; for (let k = 0; k < 5; k++) { const mid = (lo + hi) / 2; if (insideRow(ax0, az0, mid)) lo = mid; else hi = mid; } zf = lo; break; }
              if (z < B.z[i]) break;
            }
            if (zf === null || zf <= B.z[i]) continue;
            const mX = vx * vc - zf * vs, mZ = vx * vs + zf * vc;
            if (!gotU) { sU = p.slice(yy + d); gotU = true; } if (!gotD) { sD = p.slice(yy - d); gotD = true; }
            let gx = fRow(mX + d, mZ) - fRow(mX - d, mZ), gy = fS(sU, mX, mZ) - fS(sD, mX, mZ), gz = fRow(mX, mZ + d) - fRow(mX, mZ - d);
            if (!isFinite(gy) || Math.abs(gy) > 6) gy = Math.sign(gy || 0) * 6;
            const nmx = gx * vc + gz * vs, nmz = -gx * vs + gz * vc, nl = Math.hypot(nmx, gy, nmz) || 1;
            B.z[i] = zf; B.prim[i] = idx; B.nx[i] = nmx / nl; B.ny[i] = gy / nl; B.nz[i] = nmz / nl; B.mx[i] = mX; B.my[i] = yy; B.mz[i] = mZ;
          }
          function insideRow(ax0, az0, z) { const mx = ax0 - z * vs, mz = az0 + z * vc; const rho = Math.sqrt(mx * mx + mz * mz); if (rho > rmax) return false; const f = (Math.atan2(mx, mz) + Math.PI) / TW, k = Math.min(NT - 1, Math.floor(f)), t = f - k; return rho <= tab[k] + (tab[k + 1] - tab[k]) * t; }
        }
      }
    };
    prims.forEach((p, i) => { if (!p.late) draw(p, i); });
    prims.forEach((p, i) => { if (p.late) draw(p, i); });
    return B;
  }

  return { W, H, AX, AY, R, P, ramp, mix, SKINS, FIXED, spec, HEAD, headR, headRX, headRF, headRB, setHead, headNow, SHAPES, ell2, knots, makeView, sph, ell, loft, limb, chain, raster, L, hex2, rgb2hsl };
})();
if (typeof module !== 'undefined') module.exports = AV;
