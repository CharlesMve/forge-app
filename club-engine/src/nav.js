/* FORGE Club: finding a way across the house. A grid over the floor, with everything solid blocked out (furniture,
   the jump box, whatever's on the floor, the beds that come out at night) and people as things to walk around.
   find() returns a short list of straight stretches. y counts for more than x: the floor is seen at a slant. */
const NAV = (() => {
  const GX = 4, GY = 2.5, DY = 1.55;
  function create({ X0 = 0, W, y0, y1, bounds }) {
    const nx = Math.ceil(W / GX), ny = Math.floor((y1 - y0) / GY) + 1, N = nx * ny;
    const px = (i) => X0 + (i + 0.5) * GX, py = (j) => y0 + j * GY;
    const ci = (x) => Math.max(0, Math.min(nx - 1, Math.floor((x - X0) / GX))), cj = (y) => Math.max(0, Math.min(ny - 1, Math.round((y - y0) / GY)));
    const G = new Float32Array(N), from = new Int32Array(N), seen = new Int32Array(N), shut = new Int32Array(N), pen = new Float32Array(N);
    const heap = new Int32Array(N * 8), key = new Float32Array(N * 8); let hn = 0, stamp = 0;
    const push = (c, k) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (key[p] <= k) break; heap[i] = heap[p]; key[i] = key[p]; i = p; } heap[i] = c; key[i] = k; };
    const pop = () => { const top = heap[0], c = heap[--hn], k = key[hn]; let i = 0; for (;;) { let l = i * 2 + 1; if (l >= hn) break; if (l + 1 < hn && key[l + 1] < key[l]) l++; if (key[l] >= k) break; heap[i] = heap[l]; key[i] = key[l]; i = l; } heap[i] = c; key[i] = k; return top; };
    // which cells nobody this wide can stand in. solids: [x0, y0, x1, y1] on the floor
    // wall(x, y): is there a wall there (it runs at a slant, with a door in it)
    function blockMap(solids, rx, ry, edge = 6, wall = null) {
      const m = new Uint8Array(N);
      for (let j = 0; j < ny; j++) {
        const y = py(j), [lo, hi] = bounds(y);
        for (let i = 0; i < nx; i++) { const x = px(i); if (x < lo + (y < 104 ? edge * 0.6 : edge) || x > hi - (y < 104 ? edge * 0.6 : edge) || (wall && wall(x, y)) || solids.some((s) => { const kx = s[4] == null ? rx : Math.min(rx, s[4]), ky = Math.min(ry, s[5] == null ? ry : s[5]); return x > s[0] - kx && x < s[2] + kx && y > s[1] - ky && y < s[3] + ky; })) m[j * nx + i] = 1; }
      }
      return m;
    }
    const isShut = (m, x, y) => m[cj(y) * nx + ci(x)] === 1;
    // the closest cell to (x, y) that isn't blocked
    function open(m, x, y) {
      const i0 = ci(x), j0 = cj(y); if (!m[j0 * nx + i0]) return j0 * nx + i0;
      let best = -1, bd = 1e9;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (m[j * nx + i]) continue; const dx = px(i) - x, dy = (py(j) - y) * DY, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = j * nx + i; } }
      return best;
    }
    // avoid: [{ x, y, rx, ry }] people (and a cat) standing about: walk round them, with a bit of room to spare
    function find(m, ax, ay, bx, by, avoid = []) {
      const s = open(m, ax, ay), t = open(m, bx, by); if (s < 0 || t < 0) return [[bx, by]];
      stamp++; hn = 0;
      const cost = (c) => {
        if (seen[c] === stamp) return pen[c];
        seen[c] = stamp; G[c] = 1e9; let p = 0; const x = px(c % nx), y = py((c / nx) | 0);
        for (const o of avoid) { const e = Math.hypot((x - o.x) / o.rx, (y - o.y) / o.ry); if (e < 1) p += 60; else if (e < 1.7) p += 5 * (1.7 - e); }
        return (pen[c] = p);
      };
      const ti = t % nx, tj = (t / nx) | 0, H = (c) => { const dx = Math.abs((c % nx) - ti) * GX, dy = Math.abs(((c / nx) | 0) - tj) * GY * DY; return Math.max(dx, dy) + 0.41 * Math.min(dx, dy); };
      cost(s); G[s] = 0; from[s] = -1; push(s, H(s)); let ok = false, close = s, ch = H(s);
      while (hn) {
        const c = pop(); if (shut[c] === stamp) continue; shut[c] = stamp; if (c === t) { ok = true; break; } { const h = H(c); if (h < ch) { ch = h; close = c; } }
        const i = c % nx, j = (c / nx) | 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
          const q = b * nx + a; if (m[q] || shut[q] === stamp || (di && dj && (m[j * nx + a] || m[b * nx + i]))) continue;
          const st = Math.hypot(di * GX, dj * GY * DY), g = G[c] + st * (1 + cost(q)); if (g < G[q]) { G[q] = g; from[q] = c; if (hn < N * 8 - 1) push(q, g + H(q)); }
        }
      }
      // (no way there: as close as they can get, never straight through the furniture)
      if (!ok) { const cells = []; for (let c = close; c !== -1; c = from[c]) cells.push(c); return cells.reverse().slice(1).map((c) => [px(c % nx), py((c / nx) | 0)]); }
      const cells = []; for (let c = t; c !== -1; c = from[c]) cells.push(c); cells.reverse();
      const pts = cells.map((c) => [px(c % nx), py((c / nx) | 0)]); pts[0] = [ax, ay]; const endOpen = open(m, bx, by) === cj(by) * nx + ci(bx); if (endOpen) pts[pts.length - 1] = [bx, by];
      // pull it tight: straight on for as long as the way's clear
      const clear = (p, q) => { const n = Math.ceil(Math.max(Math.abs(q[0] - p[0]) / 2, Math.abs(q[1] - p[1]) / 1.2)); for (let k = 1; k < n; k++) { const x = p[0] + ((q[0] - p[0]) * k) / n, y = p[1] + ((q[1] - p[1]) * k) / n, c = cj(y) * nx + ci(x); if (m[c] || cost(c) > 1.6) return false; } return true; };
      const out = []; let k = 0;
      while (k < pts.length - 1) { let f = pts.length - 1; while (f > k + 1 && !clear(pts[k], pts[f])) f--; out.push(pts[f]); k = f; }
      return out.length ? out : [endOpen ? [bx, by] : pts[pts.length - 1]]; // (asked for somewhere solid: right next to it)
    }
    return { blockMap, isShut, find, open: (m, x, y) => { const c = open(m, x, y); return c < 0 ? [x, y] : [px(c % nx), py((c / nx) | 0)]; } };
  }
  return { create };
})();
if (typeof module !== 'undefined') module.exports = NAV;
