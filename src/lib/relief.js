// ============================================================================
// CAST METAL: the front of a trophy is one sheet of metal with you raised out of
// it. A statue comes in as small levels of light and dark (lib/trophies.js), gets
// rounded over at its edges, and is lit from the top left by the same light that
// slides across the sheet behind it, so there's no telling where one stops and the
// other starts. Everything is worked out as one number per pixel, 0 dark to 6
// bright, and the metal's colors go on at the end.
// ============================================================================
const Q = 4; // how finely a statue is worked: this many dots to one of its pixels
const PAD = 6; // room round it for its shadow
const STEPS = 512;

// darkest crease to brightest edge
const METALS = {
  Bronze: ['#1E0E07', '#40200F', '#6A3A1E', '#925732', '#B97B4D', '#DDA678', '#F8D9B4'],
  Silver: ['#15181D', '#363B43', '#5C636E', '#838B97', '#ABB2BD', '#D2D8DF', '#FAFCFE'],
  Gold: ['#2A1803', '#553508', '#86590F', '#AE7A1C', '#D3A03A', '#F0CB72', '#FFF0BE'],
  Platinum: ['#0A191D', '#1D3B43', '#386069', '#5C8791', '#86AEB6', '#B6D5DA', '#EFFAFB'],
  Diamond: ['#0F1230', '#262E62', '#445394', '#6A80BC', '#94ABDA', '#C1D3F0', '#F4FAFF'],
};
const inks = {};
const inkOf = (metal) => {
  if (inks[metal]) return inks[metal];
  const c = METALS[metal].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const out = new Uint32Array(STEPS);
  const px = new Uint8Array(out.buffer);
  for (let i = 0; i < STEPS; i++) {
    const v = (i / (STEPS - 1)) * 6;
    const k = Math.min(5, Math.floor(v));
    for (let j = 0; j < 3; j++) px[i * 4 + j] = Math.round(c[k][j] + (c[k + 1][j] - c[k][j]) * (v - k));
    px[i * 4 + 3] = 255;
  }
  return (inks[metal] = out);
};

// smooth noise: a few random numbers, stretched
function noise(w, h, sx, sy, seed) {
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gw = Math.max(3, Math.ceil(w / sx) + 2);
  const gh = Math.max(3, Math.ceil(h / sy) + 2);
  const g = Float32Array.from({ length: gw * gh }, () => (rnd() + rnd() + rnd() - 1.5) * 2);
  const out = new Float32Array(w * h);
  const ease = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < h; y++) {
    const fy = y / sy;
    const y0 = Math.floor(fy);
    const ty = ease(fy - y0);
    for (let x = 0; x < w; x++) {
      const fx = x / sx;
      const x0 = Math.floor(fx);
      const tx = ease(fx - x0);
      const i = y0 * gw + x0;
      out[y * w + x] = (g[i] * (1 - tx) + g[i + 1] * tx) * (1 - ty) + (g[i + gw] * (1 - tx) + g[i + gw + 1] * tx) * ty;
    }
  }
  return out;
}

// the bare sheet, W by H points at `d` dots to a point: how light it is, and what of that carries on over whoever's on it
const sheets = new Map();
function sheetOf(W, H, d) {
  const w = Math.round(W * d);
  const h = Math.round(H * d);
  const key = `${w}x${h}`;
  if (sheets.has(key)) return sheets.get(key);
  const under = new Float32Array(w * h);
  const over = new Float32Array(w * h);
  const u = w / 92; // (the numbers below are for one 92 across)
  const long = noise(w, h, 0.55 * u, 16 * u, 3);
  const fine = noise(w, h, 0.42 * u, 6 * u, 4);
  const big = noise(w, h, 24 * u, 30 * u, 5);
  const hump = (v, at, wide) => Math.exp(-(((v - at) / wide) ** 2));
  const Hu = h / u;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      const x = i / u;
      const y = j / u;
      const brush = long[k] * 0.085 + fine[k] * 0.085;
      const slide = x * 0.86 + y * 0.5;
      const sheen = 0.75 * hump(slide, 62, 11) + 0.4 * hump(slide, 86, 5);
      const dull = big[k] * 0.16;
      // the boards round it keep the light off its edges
      const edge = -1.5 * Math.exp(-y / 5) - 1.0 * Math.exp(-Math.min(x, 92 - x) / 3.2) - 0.6 * Math.exp(-(Hu - y) / 6);
      const glow = 0.5 * Math.exp(-(((x - 46) / 36) ** 2 + ((y - Hu / 2) / 44) ** 2));
      under[k] = 1.62 + brush + sheen + dull + edge + glow;
      over[k] = brush * 0.8 + sheen * 0.55 + edge * 0.3 + dull * 0.2;
    }
  const one = { w, h, under, over };
  if (sheets.size > 5) sheets.delete(sheets.keys().next().value);
  sheets.set(key, one);
  return one;
}

// a soft blur, `s` dots wide, across and then down
function blur(a, w, h, s) {
  const r = Math.ceil(s * 2.6);
  const k = Array.from({ length: r + 1 }, (_, i) => Math.exp((-i * i) / (2 * s * s)));
  const sum = k[0] + 2 * k.slice(1).reduce((x, y) => x + y, 0);
  k.forEach((v, i) => (k[i] = v / sum));
  const pass = (src, stride, step, lines, len) => {
    const out = new Float32Array(src.length);
    for (let l = 0; l < lines; l++)
      for (let i = 0; i < len; i++) {
        const o = l * stride + i * step;
        let v = src[o] * k[0];
        for (let t = 1; t <= r; t++) v += (src[o - Math.min(t, i) * step] + src[o + Math.min(t, len - 1 - i) * step]) * k[t];
        out[o] = v;
      }
    return out;
  };
  return pass(pass(a, w, 1, h, w), 1, w, w, h);
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// one statue, raised: how light each dot of it is, how much of it is there, and the shade it throws
const raised = new WeakMap();
export function raise(one) {
  if (raised.has(one)) return raised.get(one);
  const gw = one.w + PAD * 2;
  const gh = one.h + PAD * 2;
  const w = gw * Q;
  const h = gh * Q;
  const on = new Float32Array(w * h);
  const lum = new Float32Array(w * h).fill(2.4);
  for (let y = 0; y < one.h; y++)
    for (let x = 0; x < one.w; x++) {
      const v = one.lv[y * one.w + x];
      if (!v) continue;
      for (let b = 0; b < Q; b++) {
        const o = ((y + PAD) * Q + b) * w + (x + PAD) * Q;
        on.fill(1, o, o + Q);
        lum.fill(Math.max(v - 1, 0.9), o, o + Q);
      }
    }
  const line = blur(on, w, h, 0.42 * Q);
  const near = blur(on, w, h, 0.85 * Q);
  const wide = blur(near, w, h, 0.9 * Q);
  const tone = blur(lum, w, h, 0.33 * Q);
  const there = line.map((v) => clamp((v - 0.5) * 5 + 0.5, 0, 1));
  const tall = new Float32Array(w * h);
  for (let i = 0; i < tall.length; i++) tall[i] = 1.5 * clamp((near[i] - 0.45) / 0.5, 0, 1) + 0.42 * tone[i] * there[i];
  const light = new Float32Array(w * h);
  const shade = new Float32Array(w * h);
  const a = Q;
  const b = Math.round(2.3 * Q);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const gx = (tall[y * w + Math.min(w - 1, x + 1)] - tall[y * w + Math.max(0, x - 1)]) * 0.5 * Q;
      const gy = (tall[Math.min(h - 1, y + 1) * w + x] - tall[Math.max(0, y - 1) * w + x]) * 0.5 * Q;
      light[i] = 2.98 + 1.6 * Math.tanh((-gx * 0.55 - gy * 0.78) * 0.85) + 0.84 * (tone[i] - 2.6);
      const at = (m, n) => (x < n || y < n ? 0 : m[(y - n) * w + x - n]);
      shade[i] = Math.max(0.62 * at(near, a), 0.55 * at(wide, b), 0.5 * near[i]);
    }
  const made = { w, h, light, there, shade, x: one.x, y: one.y };
  raised.set(one, made);
  return made;
}

// The size and place that puts `rest` right in the middle of a W by H sheet, with room round it, and keeps every one of `all` on it
export function place(rest, all, W, H, { most = 1.5, side = 5, ends = 8 } = {}) {
  const cx = rest.x + rest.w / 2;
  const cy = rest.y + rest.h / 2;
  const dx = Math.max(...all.map((o) => Math.max(cx - o.x, o.x + o.w - cx)));
  const dy = Math.max(...all.map((o) => Math.max(cy - o.y, o.y + o.h - cy)));
  return { k: Math.min(most, (W / 2 - side) / dx, (H / 2 - ends) / dy), cx, cy };
}

// The whole front as a picture: `one` on the sheet (or just the sheet), W by H points, d dots to a point
export function strike(one, metal, W, H, d, at) {
  const s = sheetOf(W, H, d);
  const img = new ImageData(s.w, s.h);
  const px = new Uint32Array(img.data.buffer);
  const ink = inkOf(metal);
  const put = (STEPS - 1) / 6;
  const r = one && raise(one);
  const f = r ? Q / (at.k * d) : 0;
  const ox = r ? (at.cx - r.x + PAD) * Q - (s.w / 2) * f : 0;
  const oy = r ? (at.cy - r.y + PAD) * Q - (s.h / 2) * f : 0;
  for (let y = 0, i = 0; y < s.h; y++) {
    const sy = (y + 0.5) * f + oy - 0.5;
    const y0 = Math.floor(sy);
    const ty = sy - y0;
    const row = r && y0 >= 0 && y0 < r.h - 1;
    for (let x = 0; x < s.w; x++, i++) {
      let v = s.under[i];
      if (row) {
        const sx = (x + 0.5) * f + ox - 0.5;
        const x0 = Math.floor(sx);
        if (x0 >= 0 && x0 < r.w - 1) {
          const tx = sx - x0;
          const o = y0 * r.w + x0;
          const a = (1 - tx) * (1 - ty);
          const b = tx * (1 - ty);
          const c = (1 - tx) * ty;
          const e = tx * ty;
          const p = o + r.w;
          const m = r.there[o] * a + r.there[o + 1] * b + r.there[p] * c + r.there[p + 1] * e;
          const h = r.shade[o] * a + r.shade[o + 1] * b + r.shade[p] * c + r.shade[p + 1] * e;
          v -= 1.45 * h * (1 - m);
          if (m > 0) v = v * (1 - m) + (r.light[o] * a + r.light[o + 1] * b + r.light[p] * c + r.light[p + 1] * e + s.over[i]) * m;
        }
      }
      px[i] = ink[v <= 0 ? 0 : v >= 6 ? STEPS - 1 : (v * put) | 0];
    }
  }
  return img;
}
