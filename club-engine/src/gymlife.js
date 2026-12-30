/* Vexel Club: what's always moving in the gym. The fan in the big window, dust turning in the sun, what's on TV, the punching
   bag on its chain, and the weights in the cable tower. sim.js says who's doing what; this keeps it moving and draws it. */
const GYMLIFE = (() => {
  const D = WORLDDATA, L = D.layout, X0 = D.X0, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const front = (k) => D.fronts.find((f) => f.key === k);

  // ---------------------------------------------------------------- the punching bag: a weight on a chain
  // state: how far it's swung (in pixels at the bottom of it), how fast, and how hard it was last hit
  const bag = { a: 0, v: 0, y: 0, vy: 0, hit: -9 };
  const hitBag = (dir, k, t) => { bag.v += dir * 46 * k; bag.vy += 5 * k * (Math.random() < 0.5 ? -1 : 1); bag.hit = t; };
  function tick(dt) {
    let left = Math.min(0.25, dt); while (left > 0) { const h = Math.min(0.02, left); left -= h; bag.v += (-bag.a * 21 - bag.v * 1.25) * h; bag.a += bag.v * h; bag.vy += (-bag.y * 30 - bag.vy * 2.2) * h; bag.y += bag.vy * h; }
    bag.a = clamp(bag.a, -15, 15);
  }

  // ---------------------------------------------------------------- the cable tower's stack, going up with the bar
  function stack(g, s) {
    if (!s.lift || !L.cable) return; const up = Math.round(s.lift * 13), [a, b] = L.cable.stack, x0 = Math.round(a[0]), x1 = Math.round(b[0]), y1 = Math.round(a[1]), y0 = Math.round(b[1]), h = Math.round((y1 - y0) * 0.5); if (up < 1) return;
    // the top half of the plates, moved up; the rods they slide on show where they were
    for (const [nm, al] of [['day', 1 - s.nt], ['night', s.nt]]) { if (al <= 0) continue; const im = WORLD.picture('h', nm); g.globalAlpha = nm === 'day' ? 1 : al; g.fillStyle = nm === 'day' ? '#1b1d23' : '#0d0e14'; g.fillRect(x0, y0 + h - up, x1 - x0, up); g.fillStyle = nm === 'day' ? '#8b919c' : '#5a6080'; g.fillRect(x0 + 1, y0 + h - up, 1, up); g.fillRect(x1 - 2, y0 + h - up, 1, up); g.drawImage(im, x0 - X0, y0, x1 - x0, h, x0, y0 - up, x1 - x0, h); } g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- everything on the wall and the floor, behind people
  const TURN = 5.2; // (pictures of the fan a second: six to each blade, five blades)
  function room(g, s, v0, v1, H) {
    const t = s.t, nt = s.nt;
    if (L.fanbox && v0 < 90) { const f = Math.floor(Math.abs(t) * TURN) % 6, q = H.FRONT['fan:fan' + f]; if (q) H.blit2(g, q.key, q.x, q.y, nt, 1); if (H.PATCH['fanfl' + f]) H.drawPatch(g, 'fanfl' + f, nt); }
    if (s.champ) H.drawPatch(g, 'ch' + key(s.champ.key), nt);
    if (s.champ && L.plates) GYMSCREEN.plate(g, L.plates[key(s.champ.key)], s.champ.names, t, nt);
    if (v1 > 180) GYMSCREEN.tv(g, L.board, s, L.tvbox);
    stack(g, s);
    // where the bag's shadow falls
    if (L.bagtop && v0 < 90) { const q = front('gbag:kit'), x = Math.round(q.x + q.w / 2 + bag.a * 0.9), y = Math.round(L.stations.bagR[1]) + 1; g.save(); g.globalCompositeOperation = 'multiply'; for (const [dy, hw, v] of [[-2, 5, 214], [-1, 8, 188], [0, 9, 176], [1, 8, 190], [2, 5, 216]]) { g.fillStyle = `rgb(${v},${v},${v + 6})`; g.fillRect(x - hw, y + dy, hw * 2, 1); } g.restore(); }
  }
  const key = (k) => (k === 'pre' ? 'pre' : String(k).padStart(2, '0'));

  // ---------------------------------------------------------------- dust in the light from the window: only where the light is
  const motes = []; for (let i = 0; i < 16; i++) motes.push([Math.random(), Math.random(), 0.3 + Math.random() * 0.7, Math.random() * 7]);
  function air(g, s, v0) {
    if (v0 > 130 || !L.beam) return; const [a, b, c, d] = L.beam, tw = s.tw != null ? s.tw : s.nt, day = clamp((0.4 - tw) * 4, 0, 1); if (!day) return; // (a, b: the window's sill, left and right. c, d: where the light comes down)
    g.fillStyle = '#fff0c4';
    for (const [u, v, sp, ph] of motes) { const k = (v + s.t * 0.012 * sp) % 1, w = (u + Math.sin(s.t * 0.22 + ph) * 0.05 + 1) % 1, x = (a[0] + (b[0] - a[0]) * w) * (1 - k) + (c[0] + (d[0] - c[0]) * w) * k, y = (a[1] + (b[1] - a[1]) * w) * (1 - k) + (c[1] + (d[1] - c[1]) * w) * k, e = Math.sin(s.t * 1.3 + ph * 3); if (e < 0) continue; g.globalAlpha = day * 0.62 * e * Math.sin(k * 3.14); g.fillRect(Math.round(x), Math.round(y), 1, 1); } g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- what's put away until somebody uses it; and the bag
  function fronts(out, s, H) {
    const nt = s.nt, add = (k) => { const f = H.FRONT[k]; if (f && H.inView(f.x, f.w)) out.push({ y: f.sortY, draw: (g) => H.blit2(g, k, f.x, f.y, nt, 1) }); };
    if (!s.rowing) add('rowbar:kit'); if (!s.pulling) add('latbar:kit');
    const f = H.FRONT['gbag:kit']; if (!f || !H.inView(f.x - 14, f.w + 28)) return;
    out.push({ y: f.sortY, draw: (g) => {
      // hung from the beam: the further down, the further it swings. drawn a row at a time
      const top = 20, cx = f.x + f.w / 2, end = f.y + f.h, at = (y) => bag.a * ((y - top) / (end - top)), dy = Math.round(bag.y * 0.3);
      for (let y = top; y < f.y + 2; y++) { g.fillStyle = (y - top) % 3 === 2 ? (nt > 0.5 ? '#2a2d3c' : '#4a4e58') : nt > 0.5 ? '#6f7690' : '#aab0ba'; g.fillRect(Math.round(cx - 0.5 + at(y)), y, 1, 1); }
      for (const [nm, al] of [['day', 1], ['night', nt]]) { if (al <= 0 || (nm === 'day' && nt >= 1)) continue; const a = WORLD.D.atlas.h[nm]['gbag:kit'], im = WORLD.picture('ah', nm); g.globalAlpha = al; let j = 0; while (j < a[3]) { const o = Math.round(at(f.y + j)); let n = 1; while (j + n < a[3] && Math.round(at(f.y + j + n)) === o) n++; g.drawImage(im, a[0], a[1] + j, a[2], n, f.x + o, f.y + j + dy, a[2], n); j += n; } } g.globalAlpha = 1;
    } });
  }
  return { room, fronts, air, tick, hitBag, bag };
})();
if (typeof module !== 'undefined') module.exports = GYMLIFE;
