/* Hair volumes for FORGE avatars v3. Each style is a shell around the skull
   (with its own hairline) plus extra masses (tails, buns, hanging locs). The
   texture is computed from where on the head a pixel lands, so it holds
   together from every angle. Angles in degrees: 0 front, +-90 sides, 180 back. */
(() => {
  const A = (typeof AV !== 'undefined') ? AV : require('./av3.js');
  const F = (typeof FIG !== 'undefined') ? FIG : require('./fig.js');
  const P = A.P;
  const DEG = 180 / Math.PI;
  const hash = (x, y, k = 0) => { let h = (Math.floor(x) * 374761393 + Math.floor(y) * 668265263 + k * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const smooth = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  // smooth value noise on (angle, height); wraps around the head so there is no seam at the back
  const vnoise = (a, yl, nu, sv, k) => {
    const u = ((a + 180) / 360) * nu, v = yl / sv, iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv;
    const su = fu * fu * (3 - 2 * fu), s2 = fv * fv * (3 - 2 * fv), w = (i) => ((i % nu) + nu) % nu;
    const h00 = hash(w(iu), iv, k), h10 = hash(w(iu + 1), iv, k), h01 = hash(w(iu), iv + 1, k), h11 = hash(w(iu + 1), iv + 1, k);
    return h00 + (h10 - h00) * su + (h01 - h00) * s2 + (h00 - h10 - h01 + h11) * su * s2;
  };
  // 3D value noise stuck to the head, so blobs never streak or swim when the head turns
  const h3 = (x, y, z, k) => hash(x + z * 131, y - z * 71, k);
  const vn3 = (x, y, z, k) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz);
    const L = (a, b, t) => a + (b - a) * t;
    const c00 = L(h3(ix, iy, iz, k), h3(ix + 1, iy, iz, k), sx), c10 = L(h3(ix, iy + 1, iz, k), h3(ix + 1, iy + 1, iz, k), sx);
    const c01 = L(h3(ix, iy, iz + 1, k), h3(ix + 1, iy, iz + 1, k), sx), c11 = L(h3(ix, iy + 1, iz + 1, k), h3(ix + 1, iy + 1, iz + 1, k), sx);
    return L(L(c00, c10, sy), L(c01, c11, sy), sz);
  };
  // coily texture: irregular light and dark clumps
  const blobs = (o = {}) => (m, ctx) => {
    const x = m[0], y = m[1] - ctx.J.hy, z = m[2] - ctx.J.lean * 1.2, sc = o.sc || 2.3, s2 = sc * 0.5;
    const n = 0.62 * vn3(x / sc, y / sc, z / sc, 1) + 0.38 * vn3(x / s2 + 5.3, y / s2 + 1.7, z / s2 + 3.1, 2);
    return [F.RS.COIL, n < (o.lo || 0.37) ? 1 : n > (o.hi || 0.6) ? -1 : 0];
  };
  const lumps = (amp, nu = 13, sv = 2.6, k = 11) => (a, yl) => (vnoise(a, yl, nu, sv, k) - 0.5) * 2 * amp;
  // ragged hairline: curls dipping a little below the edge here and there
  const ragged = (amp, nu = 26, k = 5) => (a) => (vnoise(a, 0, nu, 1, k) - 0.5) * 2 * amp;
  const V3 = { norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
  const YC = -44;
  // skull grown into a dome: sy > 1 lifts the crown, below the centre the sides stay close to the head
  const dome = (ph, yl, sy) => A.headR(ph, yl < YC ? YC + (yl - YC) / sy : yl);
  const hp = (m, c) => ({ a: Math.atan2(m[0], m[2] - c.hz) * DEG, yl: m[1] - c.hy });

  function shell(prims, c, o) {
    const yTop = YC - 7.75 * (o.sy || 1) - (o.extraTop || 0) - 0.5;
    prims.push(A.loft(yTop + c.hy, (o.yBot || -36) + c.hy, (y) => {
      const yl = y - c.hy;
      // under a cap the crown is tucked away: only the hair below the rim shows
      // (a hat that knows its rim, angle by angle, trims the hair just under it instead of at one height)
      if (c.cap && !c.capRim && o.capCut !== false && yl < (o.capCut || -45.5)) return null;
      return { cx: 0, cz: c.hz, R: 16, r: (ph) => { const a = ph * DEG; if (!o.cover(a, yl)) return 0; if (c.capRim && yl < c.capRim(ph) + 0.35) return 0; const base = dome(ph, yl, o.sy || 1); if (base <= 0.01) return 0; return base + o.th(Math.abs(a), yl) + (o.scallop ? o.scallop(a, yl) : 0); } };
    }, P.HAIR, o.mat || 'hair', { tex: o.tex, soft: o.soft, sharp: o.sharp, crisp: o.crisp, flatten: o.flatten }));
  }
  // hair hanging below the skull (behind the neck / over the shoulders)
  function hang(prims, c, o, extra = {}) {
    prims.push(A.loft(o.y0 + c.hy, o.y1 + c.hy, (y) => {
      const yl = y - c.hy;
      return { cx: 0, cz: c.hz + (o.cz || 0), R: 14, r: (ph) => { const a = ph * DEG; return o.r(a, yl); } };
    }, P.HAIR, 'hair', { tex: o.tex, ...extra }));
  }

  // ---------------- textures (return a tone shift; 'stub' switches to the stubble ramp)
  const strands = (o = {}) => (m, ctx) => {
    const { a, yl } = hp(m, ctx.J ? { hy: ctx.J.hy, hz: ctx.J.lean * 1.2 } : { hy: 0, hz: 0 });
    const u = (a / DEG) * 10;
    let sh = 0;
    const flow = o.flow ? o.flow(a, yl) : 0;
    const g = (((u + flow) / (o.gap || 2.7)) % 1 + 1) % 1;
    if (g < 0.26 && yl > (o.lineFrom || -60)) sh += 1;
    if (o.sheen) { const sy = o.sheen(a); if (sy != null && Math.abs(yl - sy) < 0.7 && Math.abs(a) < 135) sh -= 1; }
    if (o.part != null && Math.abs(a - o.part) < 4.5 && yl < (o.partTo || -47)) sh += 2;
    return sh;
  };
  const coils = (o = {}) => (m, ctx) => {
    const { a, yl } = hp(m, { hy: ctx.J.hy, hz: ctx.J.lean * 1.2 });
    const u = (a / DEG) * 11, v = yl;
    let best = 9, bu = 0, bv = 0;
    const cu = Math.floor(u / 2.6), cv = Math.floor(v / 2.4);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const gu = cu + i, gv = cv + j, ou = (gv % 2 ? 1.3 : 0) + hash(gu, gv, 3) * 0.8, ov = hash(gu, gv, 5) * 0.6;
      const pu = gu * 2.6 + ou, pv = gv * 2.4 + ov, d = Math.hypot(u - pu, v - pv);
      if (d < best) { best = d; bu = u - pu; bv = v - pv; }
    }
    if (best > 1.5) return 1;
    const lit = -(bu * 0.55 + bv * 0.8) / 1.4;
    return lit > 0.45 ? -1 : lit < -0.4 ? 1 : 0;
  };
  const ropes = (o = {}) => (m, ctx) => {
    const { a, yl } = hp(m, { hy: ctx.J.hy, hz: ctx.J.lean * 1.2 });
    const u = (a / DEG) * 10.4, k = Math.floor(u / 2.3), c = ((u / 2.3) % 1 + 1) % 1;
    if (c < 0.2) return 2;
    const seg = Math.floor((yl + k * 1.37) / 1.5) % 2 === 0;
    let sh = c < 0.55 ? 0 : 1;
    if (seg && c >= 0.2 && c < 0.55) sh -= 1;
    if (!seg && c >= 0.55) sh += 1;
    if (o.cuffs && c >= 0.25 && c < 0.75 && hash(k, Math.floor(yl / 2), 9) > 0.955 && ((yl % 2) + 2) % 2 < 0.9 && yl > -40) return [A.R.GOLD, c < 0.55 ? 0 : 1];
    return sh;
  };
  const stub = () => (m, ctx) => { const { a, yl } = hp(m, { hy: ctx.J.hy, hz: ctx.J.lean * 1.2 }); return 'stub'; };

  // ---------------- hairlines
  const temple = (a, f, s, b) => (a < 38 ? f : a < 70 ? f + (s - f) * smooth(38, 70, a) : a < 112 ? s : s + (b - s) * smooth(112, 150, a));

  // CROP: textured crop, soft fringe tufts, tight sides
  F.HAIRS.crop = {
    bandR: 1.0, crownY: -53.6,
    band: -47.6,
    build(prims, c) {
      const tufts = (a) => { let d = 0; for (const ce of [-27, -12, 3, 18]) { const k = 1 - Math.abs(a - ce - 2) / 6.5; if (k > d) d = k; } return d * 1.5; };
      shell(prims, c, {
        sy: 1.22,
        th: (a, yl) => (yl < -48 ? 0.75 : a > 60 ? 0.42 : 0.55),
        cover: (a, yl) => { const aa = Math.abs(a); if (aa < 40) return yl < -46.5 + tufts(a); return yl < temple(aa, -46.5, -41.8, -38.3); },
        tex: strands({ gap: 2.6, sheen: (a) => (Math.abs(a) < 100 ? -50.3 + Math.abs(a) * 0.02 : null), flow: (a, yl) => yl * 0.35 }),
      });
    },
  };
  // BUZZ: clipped to the skull, crisp hairline
  F.HAIRS.buzz = {
    bandR: 0.55, crownY: -51.9,
    band: -47.9,
    build(prims, c) {
      shell(prims, c, {
        sy: 1.02, mat: 'hair',
        th: () => 0.3,
        cover: (a, yl) => { const aa = Math.abs(a); if (aa < 28) return yl < -47.0; if (aa < 58) return yl < -47.7; return yl < temple(aa, -47.7, -42.2, -38.6); },
        tex: (m, ctx) => 'stub',
      });
    },
  };
  // little balls of hair scattered over a dome: each one catches its own light, so curls read from any side
  function curlBalls(prims, c, o) {
    const N = o.n || 220, ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const yv = 1 - (i + 0.5) / N * 2, rr = Math.sqrt(1 - yv * yv), th = i * ga;
      const dx = Math.cos(th) * rr, dz = Math.sin(th) * rr, dy = -yv; // dy<0 = up
      const ph = Math.atan2(dx, dz), a = ph * DEG;
      // place on the grown dome at the height where this direction meets it
      const yl = o.cy + dy * o.ry;
      if (!o.cover(a, yl)) continue;
      const base = dome(ph, yl, o.sy) + o.lift;
      const j = hash(i, 7, 3), rad = o.r * (0.82 + j * 0.36);
      prims.push(A.sph([Math.sin(ph) * base, yl + c.hy, Math.cos(ph) * base + c.hz], rad, P.HAIR, 'hair', { tex: o.tex || (() => (hash(i, 3, 1) > 0.8 ? 1 : 0)), curl: 1 }));
    }
  }
  // SKIN FADE: a full coily top over sides faded from dark to bare skin
  F.HAIRS.fade = {
    capScale: 1.04,
    band: -47.0, crownY: -57.2, bandR: 2.0,
    build(prims, c) {
      const edge = (aa) => -47.4 + 1.0 * smooth(30, 150, aa), rag = ragged(0.75);
      shell(prims, c, {
        sy: 1.74, extraTop: 0.4,
        th: (a, yl) => 1.05 + 0.95 * smooth(-58, -49.5, yl) - 0.6 * smooth(-48.6, -46.8, yl),
        cover: (a, yl) => yl < edge(Math.abs(a)) + rag(a),
        tex: blobs({ sc: 2.3, lo: 0.385, hi: 0.545 }), soft: true, scallop: lumps(1.2, 17, 2.1),
      });
      // the fade: dark stubble right under the top, lighter below it, then bare skin (crisp line-up at the temples)
      const low = (aa) => (aa < 38 ? -46.6 : temple(aa, -46.6, -41.9, -38.6));
      prims.push(A.loft(-48.5 + c.hy, -38 + c.hy, (y) => {
        const yl = y - c.hy;
        return { cx: 0, cz: c.hz, R: 12, r: (ph) => { const aa = Math.abs(ph * DEG); if (aa < 44 || yl < edge(aa) - 0.6 || yl > low(aa)) return 0; return A.headR(ph, yl) + 0.16; } };
      }, P.HEAD, 'hair', { tex: (m, ctx) => {
        const aa = Math.abs(Math.atan2(m[0], m[2] - ctx.J.lean * 1.2) * DEG), yl = m[1] - ctx.J.hy, e = edge(aa), lo = low(aa);
        const k = (yl - e) / Math.max(1.6, lo - e), row = Math.floor(m[1] + 200), col = Math.floor(((Math.atan2(m[0], m[2]) * DEG) + 360) / 9);
        const dith = (row + col) % 2 === 0;
        if (k < 0.3) return 'stub';
        if (k < 0.42) return dith ? 'stub' : 'fade';
        if (k < 0.62) return 'fade';
        if (k < 0.74) return dith ? 'fade' : 'skin';
        return 'skin';
      } }));
    },
  };
  // AFRO: a big round cloud of coils
  F.HAIRS.afro = {
    capScale: 1.22,
    band: -45.8,
    build(prims, c) {
      const rag = ragged(1.0, 20, 4);
      const cov = (a, yl) => { const aa = Math.abs(a); if (aa < 42) return yl < -46.4; return yl < temple(aa, -46.4, -38.4, -37.4); };
      shell(prims, c, {
        sy: 1.95, extraTop: 0.6,
        th: (a, yl) => 0.9 + 2.9 * smooth(-60, -45, yl) - Math.max(0, yl + 41.5) * 0.45,
        cover: (a, yl) => cov(a, yl - rag(a) * 0.8), tex: blobs({ sc: 2.4, lo: 0.385, hi: 0.545 }), soft: true, scallop: lumps(1.3, 15, 2.5, 17),
      });
    },
  };
  // CORNROWS: basic straight-back braids. Rows are arcs around a left-right axis low in the skull, so they
  // run front to back over the top and sweep back over the ears at the sides, gathering toward the nape.
  // Each braid is a raised rope (about 3 px wide) with an underhand plait: segments that lean alternately
  // left and right, a lit bead on one side and a crease where the next one tucks in. Partings are thin and
  // in shadow, so it reads as braids lying on the scalp rather than stripes painted on it.
  const CR = { yc: -33.5, zc: -1.0, db: 16.5 * Math.PI / 180, stitch: 2.25 };
  const rowAt = (x, y, z) => {
    const py = y - CR.yc, pz = z - CR.zc;
    const t = Math.atan2(pz, -py); // 0 straight up, + toward the face, - toward the nape
    const rr = Math.hypot(x, py, pz) || 1;
    const b = Math.asin(Math.max(-1, Math.min(1, x / rr)));
    // rows keep an even width toward the nape (where they come closer to the pivot)
    const f = Math.abs(b) / (CR.db * (1 + 0.75 * smooth(-0.15, -1.5, t))) + 0.5, k = Math.floor(f), c = f - k;
    return { b, k, c, t, s: (t * Math.hypot(py, pz)) / CR.stitch };
  };
  const PART = 0.3; // share of each row that is parting (about a pixel)
  const hairL = (ctx) => ctx._hl != null ? ctx._hl : (ctx._hl = A.rgb2hsl(A.hex2(ctx.cfg.hairColor || '#2c1f1f'))[2]);
  F.HAIRS.rows = {
    bandR: 1.1, crownY: -52.4,
    band: -47.6,
    build(prims, c) {
      const hairline = (aa) => (aa < 36 ? -47.1 : temple(aa, -47.1, -42.0, -38.6));
      shell(prims, c, {
        sy: 1.05, crisp: true, flatten: 0.4,
        th: (aa, yl) => {
          const ph = aa / DEG, r = dome(ph, yl, 1.05), x = Math.sin(ph) * r, z = Math.cos(ph) * r;
          const q = rowAt(x, yl, z); return 0.3 + 0.42 * Math.sin(Math.PI * q.c); // low ropes: they bump the outline a little
        },
        // each braid starts with its own rounded tip at the hairline, so the edge is a row of little arches
        cover: (a, yl) => {
          const aa = Math.abs(a), ph = a / DEG, r = A.headR(ph, yl), q = rowAt(Math.sin(ph) * r, yl, Math.cos(ph) * r);
          return yl < hairline(aa) + (aa < 70 ? 0.75 * Math.sin(Math.PI * q.c) - 0.25 : 0);
        },
        tex: (m, ctx) => {
          const x = m[0], y = m[1] - ctx.J.hy, z = m[2] - ctx.J.lean * 1.2;
          const q = rowAt(x, y, z);
          // which braid this is (the middle one straddles the centre line); the renderer draws the partings
          // between braids as single scalp pixels: lighter than dark braids, darker than light ones
          const id = q.k === 0 ? 0 : q.k * 2 + (q.b < 0 ? 1 : 0), light = hairL(ctx) > 0.42, gr = light ? F.R.HAIR : F.R.SKIN, gs = light ? 3 : 1;
          // a chain of beads down each braid (neighbouring braids half a bead out of step, like real plaits)
          const u = q.c, s = q.s + (q.k % 2) * 0.5, v = s - Math.floor(s);
          if (v > 0.74) return [F.RS.COIL, 1, id, gr, gs];              // where the next bead tucks in
          return [F.RS.COIL, v < 0.5 && u > 0.2 && u < 0.8 ? -1 : 0, id, gr, gs];
        },
      });
      // the braids end in short plaited tails at the nape
      const yl0 = -38.9;
      for (let k = -2; k <= 2; k++) {
        const x = 9.3 * Math.sin(k * CR.db);
        let ph = Math.PI - Math.asin(Math.max(-1, Math.min(1, x / 9.6)));
        for (let it = 0; it < 4; it++) { const r = A.headR(ph, yl0); ph = Math.PI - Math.asin(Math.max(-1, Math.min(1, x / Math.max(1, r)))); }
        const r = A.headR(ph, yl0) + 0.35, root = [Math.sin(ph) * r, yl0 + c.hy, Math.cos(ph) * r + c.hz];
        const len = 2.3 + ((k + 7) % 2) * 0.5;
        const tip = [root[0] * 0.96, root[1] + len, root[2] + 0.25];
        prims.push(A.limb(root, tip, (t) => 0.8 - t * 0.36, P.HAIR, 'hair', { crisp: true, flatten: 0.4, tex: (m, ctx) => {
          const v = ((m[1] - ctx.J.hy - yl0) / 1.5) + (k % 2) * 0.5; return [F.RS.COIL, (((Math.floor(v) % 2) + 2) % 2) ? 0 : -1];
        } }));
      }
    },
  };
  // LOCS: twisted locs from a sectioned crown, falling past the shoulders
  F.HAIRS.locs = {
    bandR: 1.4, crownY: -53.0,
    band: -46.2,
    build(prims, c) {
      shell(prims, c, {
        sy: 1.14,
        th: (a, yl) => 1.15,
        cover: (a, yl) => { const aa = Math.abs(a); if (aa < 38) return yl < -46.5 + 0.9 * Math.max(0, Math.cos(a * 0.6)) * 0; return yl < temple(aa, -46.5, -41.0, -38.0); },
        tex: ropes({ cuffs: true }),
      });
      const len = (a) => -27.5 - hash(Math.floor(((a / DEG) * 10.4) / 2.3), 2, 7) * 4.5;
      hang(prims, c, {
        y0: -45, y1: -26,
        r: (a, yl) => { const aa = Math.abs(a); if (aa < 56) return 0; if (yl > len(a)) return 0; const k = smooth(-37, -33, yl); const rx = 11.1 - k * 0.6, rb = 10.0 - k * 3.6; return A.ell2(a / DEG, rx, 0.1, rb) * (aa < 70 ? smooth(56, 70, aa) * 0.15 + 0.85 : 1); },
        tex: ropes({ cuffs: true }),
      });
    },
  };
  // LOCS (neck length): full, heavy locs falling from a crown whorl all the way round. They frame the face
  // (a few fall over the temples and cheeks to the jaw), drop over the ears to the neck, and reach the base of
  // the neck at the back. Each loc is a twisted rope with its own length, and the ends lighten a touch.
  const LW = 2.55; // rope width in "u" units (about 2.5 px)
  const locK = (a) => Math.floor(((a / DEG) * 10.4) / LW);
  const locEnd = (a) => {
    const k = locK(a), h1 = hash(k, 4, 23), alt = ((k % 2) + 2) % 2 ? 1.7 : 0, aa = Math.abs(a); // neighbours alternate long/short
    if (aa < 36) return -46.4 + smooth(8, 34, aa) * 2.2 - h1 * 0.6;      // fringe: shortest in the middle so the face stays open
    if (aa < 58) return -34.9 - h1 * 1.1 - alt * 0.8;                     // framing the face, to the jaw
    if (aa < 112) return -32.4 - h1 * 1.2 - alt;                          // over the ears, to the neck
    return -29.9 - h1 * 1.3 - alt;                                        // down the back to the base of the neck
  };
  const locTex = (m, ctx) => {
    const { a, yl } = hp(m, { hy: ctx.J.hy, hz: ctx.J.lean * 1.2 });
    const u = (a / DEG) * 10.4, k = Math.floor(u / LW), c = ((u / LW) % 1 + 1) % 1;
    const end = locEnd(a), loose = smooth(-42, -34, yl);                 // lower down, the locs part from each other
    if ((c < 0.17 + 0.12 * loose || c > 0.97 - 0.06 * loose) && yl > -50) return 2; // the dark seam between two locs
    const seg = Math.floor((yl + k * 1.37) / 1.55) % 2 === 0;             // the twist: a lit bump every 1.5 px, staggered
    let sh = c < 0.58 ? 0 : 1;
    if (seg && c < 0.58) sh -= 1;
    if (!seg && c >= 0.58) sh += 1;
    if (yl > end - 1.3) sh -= 1;                                          // the ends, a shade lighter
    return Math.max(-1, sh);
  };
  F.HAIRS.locs2 = {
    capScale: 1.06, bandR: 2.05, crownY: -53.6,
    band: -46.6,
    build(prims, c) {
      const cc = (a) => ((((a / DEG) * 10.4) / LW) % 1 + 1) % 1;
      shell(prims, c, {
        sy: 1.16, flatten: 0.7,
        th: (a, yl) => 1.0 + 0.32 * Math.sin(Math.PI * cc(a)),
        cover: (a, yl) => { const aa = Math.abs(a); return yl < (aa < 40 ? -46.6 : temple(aa, -46.6, -41.5, -38.4)); },
        tex: locTex,
      });
      hang(prims, c, {
        y0: -49.5, y1: -28.6,
        r: (a, yl) => {
          const end = locEnd(a); if (yl > end) return 0;
          const aa = Math.abs(a), ph = a / DEG, k = cc(a), tip = 1 - 0.75 * smooth(end - 1.6, end, yl), pull = 1.1 * smooth(end - 1.8, end, yl) * smooth(-37, -33, end); // rounded, tapered ends
          if (aa < 36) { // the fringe lies on the forehead
            if (yl < -49.2) return 0;
            return A.headR(ph, yl) + (0.85 + 0.3 * Math.sin(Math.PI * k)) * tip;
          }
          // hanging locs: they leave the skull at its widest and fall straight down; at the back they settle against the neck
          const top = A.headR(ph, Math.min(yl, -42.5));
          const tuck = aa > 110 ? 2.6 * smooth(-39, -31, yl) * smooth(110, 150, aa) : 0;
          const sep = smooth(-41, -33, yl);                                  // ropes stand apart toward the ends
          return top + (1.0 + 0.15 * smooth(-42, -32, yl) + (0.34 + 0.5 * sep) * Math.sin(Math.PI * k) - 0.35 * sep) * tip - tuck - pull;
        },
        tex: locTex,
      }, { flatten: 0.7 });
    },
  };
  // TWO-STRAND TWISTS (refs: chunky twists from square parts, jaw to neck length). Each twist is its own rope:
  // two strands wound round each other, rooted in a box on the scalp, lying down the skull and then hanging free,
  // tapering to its end. Two staggered rows of roots so the upper twists lie over the lower ones and the box
  // partings show between them. Real ropes, so the pattern is the same from every angle.
  const TW = { rows: [-50.7, -48.3], step: [2.55, 2.55], off: [0.95, 0.4], rad: 1.2, pitch: 3.1 };
  const TW_ZIG = true;                                                  // false: the softer two-band strand pattern
  const twEnd = (aa, fem, k) => {
    const h = hash(k, 7, 91), alt = ((k % 2) + 2) % 2 ? 0.9 : 0;
    if (aa < 36) return (fem ? -45.7 : -44.45) - 0.5 * smooth(18, 36, aa) - h * 0.45;   // fringe: to the brows
    if (aa < 62) return -44.6 + 7.4 * smooth(40, 62, aa) - h * 0.9;                    // temples: past the eye to the cheek
    if (aa < 115) return -35.0 - h * 1.1 - alt * 0.6;                                  // over the ears to the jaw
    return -32.6 - h * 1.2 - alt;                                                      // the back to the upper neck
  };
  F.HAIRS.twists = {
    capScale: 1.17, bandR: 1.25, crownY: -54.4,
    band: -47.0,
    build(prims, c) {
      const fem = c.cfg && c.cfg.gender === 'f', pushed = c.hat === 'headband';
      const hairline = (aa) => (aa < 38 ? -47.35 : temple(aa, -47.35, -42.2, -38.7));
      const trimY = (ph) => (c.capRim ? c.capRim(ph) + 0.3 : -99);
      // the scalp: a thin layer of hair in square boxes, with a pixel of parting between boxes
      shell(prims, c, {
        sy: 1.04, crisp: true, flatten: 0.5,
        th: () => 0.3,
        cover: (a, yl) => yl < hairline(Math.abs(a)),
        tex: (m, ctx) => {
          const { a, yl } = hp(m, { hy: ctx.J.hy, hz: ctx.J.lean * 1.2 });
          const ring = 2 * Math.PI * Math.max(3, A.headR(a / DEG, Math.max(yl, -51.5))), cols = Math.max(6, Math.round(ring / 2.9));
          const row = Math.floor((yl + 52.2) / 2.0), cu = ((a + 180) / 360) * cols + (row % 2) * 0.5, col = Math.floor(cu);
          const lt = hairL(ctx) > 0.42, v = (yl + 52.2) / 2.0 - row, u = cu - col;
          const sh = v > 0.62 || u > 0.72 ? 1 : v < 0.3 && u < 0.5 ? -1 : 0;
          return [F.RS.COIL, sh, (col % cols) * 41 + row, lt ? F.R.HAIR : F.R.SKIN, lt ? 3 : 1];
        },
      });
      // the dark body under the twists, so gaps between ropes show more hair rather than skin
      hang(prims, c, {
        y0: -50.5, y1: -31.0,
        r: (a, yl) => {
          const aa = Math.abs(a), ph = a / DEG; if (c.capRim && yl < trimY(ph)) return 0;
          if (aa < 40) return 0;
          const e = twEnd(aa, fem, 0) + 1.4; if (yl > e - 0.6) return 0;
          return A.headR(ph, Math.min(yl, -43.5)) + 0.9 - (aa > 110 ? 1.6 * smooth(-40, -33, yl) : 0);
        },
        tex: () => [F.RS.COIL, 2],
      });
      // a rope with the two-strand pattern: phase runs along the rope and once round it per turn
      // the zigzag version: each rope's light crest swaps sides every pixel row, on whichever side faces the camera
      const zigTex = (A0, B0, s0, rad, kk, tipFrom) => (m, ctx) => {
        const ab = [B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1, L = Math.sqrt(L2);
        const t = Math.max(0, Math.min(1, ((m[0] - A0[0]) * ab[0] + (m[1] - A0[1]) * ab[1] + (m[2] - A0[2]) * ab[2]) / L2));
        const q = [m[0] - A0[0] - ab[0] * t, m[1] - A0[1] - ab[1] * t, m[2] - A0[2] - ab[2] * t];
        const v = ctx.view, qx = v ? q[0] * v.c + q[2] * v.s : q[0];
        if (Math.abs(qx) > rad * 0.78) return [F.RS.COIL, 2];                 // the crease against the next rope
        const row = Math.floor((s0 + t * L) / 0.95) + kk, left = ((row % 2) + 2) % 2 === 0;
        let sh = (left ? qx < 0 : qx >= 0) ? -1 : 1;
        if (s0 + t * L > tipFrom) sh = Math.min(sh, 0);
        return [F.RS.COIL, sh];
      };
      const ropeTex = (A0, B0, s0, s1, e1, tipFrom) => (m) => {
        const ab = [B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1, L = Math.sqrt(L2);
        const t = Math.max(0, Math.min(1, ((m[0] - A0[0]) * ab[0] + (m[1] - A0[1]) * ab[1] + (m[2] - A0[2]) * ab[2]) / L2));
        const q = [m[0] - A0[0] - ab[0] * t, m[1] - A0[1] - ab[1] * t, m[2] - A0[2] - ab[2] * t];
        const th = Math.atan2(q[0] * e1[0] + q[1] * e1[1] + q[2] * e1[2], q[0] * s1[0] + q[1] * s1[1] + q[2] * s1[2]);
        // two strands: two slanted bands per turn of the rope; a crease where one tucks under the other
        const ph = (s0 + t * L) / TW.pitch + th / (2 * Math.PI), f2 = (ph * 2) - Math.floor(ph * 2), strand = Math.floor(ph * 2) % 2;
        if (f2 > 0.84) return [F.RS.COIL, 2];
        let sh = f2 < 0.4 ? -1 : 0;                                           // each strand's crest catches the light
        if (strand) sh += 1;                                                  // the second strand a shade deeper
        if (s0 + t * L > tipFrom) sh = Math.min(sh, 0);                       // the ends: a touch lighter
        return [F.RS.COIL, sh];
      };
      const surfP = (ph, yl, off) => { const r = A.headR(ph, yl) + off; return [Math.sin(ph) * r, yl + c.hy, Math.cos(ph) * r + c.hz]; };
      let k = 0;
      TW.rows.forEach((yr, ri) => {
        const ring = 2 * Math.PI * A.headR(0.6, yr), n = Math.round(ring / TW.step[ri]);
        for (let i = 0; i < n; i++, k++) {
          const a = ((i + (ri % 2) * 0.5 + (hash(i, ri, 92) - 0.5) * 0.3) / n) * 360 - 180, aa = Math.abs(a), ph = a / DEG;
          if (yr > hairline(aa) - 0.4) continue;
          // under a headband the front twists still cover the top; they just stop where they tuck under the band
          let e = twEnd(aa, fem, k) + (ri === 1 ? 0.3 : 0); const off = TW.off[ri];
          if (pushed && aa < 40) e = -46.8 - 0.3 * hash(k, 9, 95);
          // path: over the skull from the root to where it leaves the head, then hanging free (the back settles in)
          const dep = aa < 36 ? e : Math.min(e, aa < 62 ? -45.6 : aa < 115 ? -44.2 : -43.2);
          const pts = [];
          const y0 = c.capRim ? Math.max(yr, trimY(ph)) : yr;
          if (y0 > e - 0.8) continue;
          const nS = Math.max(1, Math.ceil((dep - y0) / 2.4));
          for (let j = 0; j <= nS; j++) { const y = y0 + (dep - y0) * (j / nS); pts.push(surfP(ph, y, off + (aa < 36 ? -0.35 * (j / nS) : 0))); }
          if (e > dep + 0.4) {
            const rd = A.headR(ph, dep) + off, nH = Math.max(1, Math.ceil((e - dep) / 3.2));
            for (let j = 1; j <= nH; j++) {
              const t = j / nH, y = dep + (e - dep) * t;
              const flare = 0.55 * t * t, tuck = aa > 115 ? 1.5 * smooth(-40, -32, y) : 0, front = aa < 62 ? 0.4 * t : 0;
              const rr = rd + flare - tuck - front;
              pts.push([Math.sin(ph) * rr, y + c.hy, Math.cos(ph) * rr + c.hz]);
            }
          }
          if (pts.length < 2) continue;
          const total = pts.reduce((acc, p, j) => (j ? acc + Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1], p[2] - pts[j - 1][2]) : 0), 0);
          let s0 = hash(k, 3, 93) * TW.pitch;
          const radAt = (sv) => TW.rad * (1 - 0.32 * smooth(total - 2.4, total, sv)) * (0.94 + 0.12 * hash(k, 5, 94));
          for (let j = 0; j < pts.length - 1; j++) {
            const A0 = pts[j], B0 = pts[j + 1], seg = Math.hypot(B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]);
            const ax = V3.norm([B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]]), cz = V3.cross(ax, [0, 0, 1]);
            const s1 = V3.norm(Math.hypot(...cz) > 1e-3 ? cz : [1, 0, 0]), e1 = V3.cross(ax, s1);
            const sA = s0;
            prims.push(A.limb(A0, B0, (t) => radAt(sA + t * seg), P.HAIR, 'hair', { tex: TW_ZIG ? zigTex(A0, B0, sA, radAt(sA), k % 2, total - 1.2) : ropeTex(A0, B0, sA, s1, e1, total - 1.2), curl: 1, crisp: true }));
            s0 += seg;
          }
        }
      });
    },
  };
  // FREEFORMS (refs: young freeform locs). Thin, matte, slightly fuzzy locs that grow every which way: they stand
  // up and out from the crown, radiate over the sides and droop as they get longer, the front ones falling onto the
  // forehead to the brows. Pointed tips break the outline into spikes. A dark, fuzzy base fills in between them.
  F.HAIRS.freeform = {
    capScale: 1.12, bandR: 1.4, crownY: -58.0,
    band: -47.0,
    build(prims, c) {
      const fem = c.cfg && c.cfg.gender === 'f', pushed = c.hat === 'headband';
      const brow = fem ? -45.1 : -43.75;
      const hairline = (aa) => (aa < 40 ? -47.0 : temple(aa, -47.0, -41.9, -38.6));
      const rimY = (ph) => (c.capRim ? c.capRim(ph) + 0.3 : -99);
      // the fuzzy base: a short, thick cap of coils under the locs
      shell(prims, c, {
        sy: 1.18, soft: true,
        th: (aa, yl) => 1.25 + 0.5 * smooth(-56, -50, yl) - 0.5 * smooth(-46, -41, yl),
        cover: (a, yl) => yl < hairline(Math.abs(a)) + ragged(0.6, 24, 3)(a),
        // in the shade of the locs: mostly deep, a few fuzzy bits catching light
        tex: (m, ctx) => { const r = blobs({ sc: 1.6, lo: 0.3, hi: 0.66 })(m, ctx); return [r[0], r[1] < 0 ? 0 : 1]; },
        scallop: lumps(0.5, 17, 2.0, 29),
      });
      // each loc: a tapering rope with a little coil to it, lit in small bumps
      const locTex2 = (A0, B0, s0, len) => (m) => {
        const ab = [B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((m[0] - A0[0]) * ab[0] + (m[1] - A0[1]) * ab[1] + (m[2] - A0[2]) * ab[2]) / L2));
        const sv = s0 + t * Math.sqrt(L2), b = Math.floor(sv / 1.3), f = sv / 1.3 - b;
        return [F.RS.COIL, f < 0.3 ? 1 : f < 0.65 && b % 2 ? -1 : 0];
      };
      const loc = (i, a, yl) => {
        const aa = Math.abs(a), ph = a / DEG;
        if (yl > hairline(aa) - 0.3) return;
        if (yl < rimY(ph) + 1.2) return;                                            // under a hat: only those below the rim
        const front = aa < 42 && yl > -50.6;
        if (pushed && front) return;
        const r0 = A.headR(ph, Math.max(yl, -51.6)) * (yl < YC ? 1.0 : 1.0) + 0.9;
        const root = [Math.sin(ph) * r0, yl + c.hy, Math.cos(ph) * r0 + c.hz];
        // which way it grows: straight out from the middle of the head (so the top ones stand up), a little wander;
        // they're stiff, so gravity only bends them a bit, more the longer and lower they are
        const h = hash(i, 2, 82), h2 = hash(i, 3, 83), rh = Math.hypot(root[0], root[2] - c.hz);
        let n0 = V3.norm([Math.sin(ph) * rh, (yl + 43.2) * 1.15, Math.cos(ph) * rh]);
        const sw = (h2 - 0.5) * 0.45; n0 = V3.norm([n0[0] + Math.cos(ph) * sw, n0[1] + (hash(i, 4, 84) - 0.5) * 0.35, n0[2] - Math.sin(ph) * sw]);
        const top = smooth(-48.5, -51.5, yl);                                         // 1 on the crown, 0 by the ears
        let L = 4.3 + 2.1 * top + 1.6 * h, droop = 0.2 + 0.75 * (1 - top) + 0.3 * hash(i, 5, 85) + (aa > 120 ? 0.3 : 0);
        if (front) {                                                                  // the front ones fall onto the forehead
          n0 = V3.norm([Math.sin(ph) * 0.4, 0.35 + 0.3 * h2, Math.cos(ph) * (0.75 - 0.25 * h2)]); droop = 1.3;
          L = Math.max(2.4, (brow - 0.35 - 0.5 * h) - yl + 1.4);
        }
        const pts = [root]; let p = root, s0 = 0;
        const steps = 3;
        for (let j = 1; j <= steps; j++) {
          const t = j / steps, d = V3.norm([n0[0], n0[1] + droop * t * (0.6 + 0.4 * t) * 1.25, n0[2]]), seg = L / steps;
          let np = [p[0] + d[0] * seg, p[1] + d[1] * seg, p[2] + d[2] * seg];
          if (front && np[1] - c.hy > brow - 0.35) np = [np[0], brow - 0.35 + c.hy, np[2]];
          // keep the front ones on the face, never sinking into it
          if (front) { const ph2 = Math.atan2(np[0], np[2] - c.hz), rr = Math.hypot(np[0], np[2] - c.hz), hr = A.headR(ph2, np[1] - c.hy) + 0.75; if (rr < hr) np = [Math.sin(ph2) * hr, np[1], Math.cos(ph2) * hr + c.hz]; }
          pts.push(np); p = np;
        }
        const r0f = 0.88 + 0.2 * hash(i, 6, 86);
        for (let j = 0; j < pts.length - 1; j++) {
          const A0 = pts[j], B0 = pts[j + 1], seg = Math.hypot(B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]);
          const t0 = j / (pts.length - 1), t1 = (j + 1) / (pts.length - 1);
          prims.push(A.limb(A0, B0, (t) => r0f * (1 - 0.7 * Math.pow(t0 + (t1 - t0) * t, 1.6)), P.HAIR, 'hair', { tex: locTex2(A0, B0, s0, L), curl: 1 }));
          s0 += seg;
        }
      };
      // roots spread evenly over the crown (golden-angle spiral), from the top down to the hairline
      const N = 104, ga = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < N; i++) loc(i, ((i * ga * DEG) % 360) - 180, -52.2 + ((i + 0.5) / N) * 12.6 + (hash(i, 1, 81) - 0.5) * 0.6);
      // and a thicker fringe: a row of locs along the front hairline falling onto the forehead
      for (let j = 0; j < 9; j++) loc(200 + j, -34 + j * 8.5 + (hash(j, 1, 87) - 0.5) * 4, -49.6 + hash(j, 2, 88) * 1.6);
    },
  };
  // PONYTAIL: sleek, tied high at the back
  F.HAIRS.ponytail = {
    bandR: 0.85, crownY: -52.4,
    band: -46.8,
    build(prims, c) {
      shell(prims, c, {
        sy: 1.08,
        th: (a, yl) => 0.45,
        cover: (a, yl) => { const aa = Math.abs(a); if (aa < 34) return yl < -47.0 + (a > 6 && a < 30 ? 1.1 * Math.sin((a - 6) * 7.5 / DEG * 10) : 0); return yl < temple(aa, -47.0, -42.6, -38.4); },
        tex: strands({ gap: 3.2, sheen: (a) => -49.6 + Math.abs(a) * 0.01, flow: (a, yl) => 0 }),
      });
      const pts = [[0.6, -47.4, -9.4], [1.6, -45.0, -12.0], [2.6, -40.6, -12.6], [3.2, -36.2, -11.6], [3.4, -32.6, -10.4]];
      for (let i = 0; i < pts.length - 1; i++) prims.push(A.limb([pts[i][0], pts[i][1] + c.hy, pts[i][2] + c.hz], [pts[i + 1][0], pts[i + 1][1] + c.hy, pts[i + 1][2] + c.hz], (t) => 2.45 - (i + t) * 0.28, P.HAIR, 'hair', { tex: strands({ gap: 2.2, flow: () => 0 }) }));
      prims.push(A.ell([0.5, -47.6 + c.hy, -9.2 + c.hz], [1.6, 1.0, 1.4], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.HAIR, 'tie'));
    },
  };
  // BUN: sleek top knot
  F.HAIRS.bun = {
    bandR: 0.85, crownY: -56.9,
    band: -46.8, crownLift: 4,
    build(prims, c) {
      shell(prims, c, {
        sy: 1.08,
        th: (a, yl) => 0.45,
        cover: (a, yl) => { const aa = Math.abs(a); if (aa < 34) return yl < -47.0; return yl < temple(aa, -47.0, -42.6, -38.4); },
        tex: strands({ gap: 3.4, sheen: (a) => -49.4, flow: () => 0 }),
      });
      if (!c.cap) prims.push(A.ell([0, -53.6 + c.hy, -2.6 + c.hz], [3.7, 3.1, 3.5], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.HAIR, 'hair', { tex: (m) => { const k = Math.sin(Math.atan2(m[0], m[2] - c.hz - (-2.6)) * 3 + (m[1] - c.hy) * 1.4); return k > 0.55 ? 1 : 0; } }));
      if (!c.cap) prims.push(A.ell([0, -50.7 + c.hy, -2.4 + c.hz], [2.7, 0.75, 2.6], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.HAIR, 'tie'));
      for (const d of [-1, 1]) A.chain(prims, [d * (A.headRX(-45.6) - 1.05), -45.6 + c.hy, 4.6 + c.hz], [d * (A.headRX(-40.4) - 0.25), -39.8 + c.hy, 4.4 + c.hz], () => 0.62, P.HAIR, 'hair', { tex: () => 0 });
    },
  };
  // LONG: middle part, past the shoulders
  F.HAIRS.long = {
    bandR: 1.25, crownY: -52.6,
    band: -46.6,
    build(prims, c) {
      shell(prims, c, {
        sy: 1.1, yBot: -35,
        th: (a, yl) => 0.6 + (Math.abs(a) > 40 && yl > -46 ? 0.4 : 0),
        cover: (a, yl) => { const aa = Math.abs(a); if (aa < 20) return yl < -47.2 + aa * 0.06; if (aa < 58) return yl < -47.2 + (aa - 20) * 0.19; return true; },
        tex: strands({ gap: 2.9, part: 0, partTo: -47.4, sheen: (a) => -49.4 - Math.abs(a) * 0.005, flow: (a, yl) => (a > 0 ? 1 : -1) * yl * 0.12 }),
      });
      hang(prims, c, {
        y0: -46, y1: -27,
        r: (a, yl) => { const aa = Math.abs(a); if (aa < 54) return 0; const tip = -27.6 - (aa > 120 ? 0 : 1.5) + Math.sin(a * 0.3) * 0.6; if (yl > tip) return 0; const k = smooth(-38, -33, yl); const rx = 10.9 - k * 0.5, rb = 10.2 - k * 3.4; return A.ell2(a / DEG, rx, 0.1, rb) * (aa < 66 ? 0.92 : 1); },
        tex: strands({ gap: 2.9, flow: () => 0, lineFrom: -60 }),
      });
    },
  };
  // ================================================================== BRAIDS, TWISTS AND RINGLETS (hung strand by strand)
  // What they're made of. A strand is a line of points; each kind draws along it: a plait (its light side swaps every
  // step), a two-strand twist (slanted bands), a ringlet (a spring of little balls). Beads and hair ties take colours of
  // their own, picked in Customize; each style starts with the ones it's known for.
  const HB = { B1: 84, B2: 85, B3: 86, TIE: 87, TIE2: 88 };
  const BEADS = [
    { n: 'Wood', c: ['#ecd3a4', '#c58a48', '#5a221d'] }, { n: 'Black', c: ['#2b2b32', '#222228', '#33333b'], shine: 1 }, { n: 'Pearl', c: ['#f4efe6', '#e2d6c3', '#f9f7f2'] },
    { n: 'Gold', c: ['#e3b23c', '#c98f27', '#f0cd6a'], shine: 1 }, { n: 'Cherry', c: ['#c22f3d', '#f1e9df', '#7d1a28'], shine: 1 }, { n: 'Ocean', c: ['#2f6fd0', '#f1efe8', '#6fb4e8'], shine: 1 },
    { n: 'Candy', c: ['#f08bb4', '#f6d35b', '#7cc6ec'], shine: 1 }, { n: 'Lilac', c: ['#a27be0', '#f0eaf7', '#6f4bb3'], shine: 1 },
  ];
  const TIES = [{ n: 'Navy', m: '#26315c' }, { n: 'Black', m: '#202024' }, { n: 'White', m: '#eceae4' }, { n: 'Pink', m: '#ee8fb0' }, { n: 'Red', m: '#cf3340' }, { n: 'Sage', m: '#8fa37e' }, { n: 'Lilac', m: '#b096de' }, { n: 'Butter', m: '#f0d98a' }];
  const beadOf = (cfg) => { const h = F.HAIRS[cfg.hair]; return BEADS[Number.isInteger(cfg.bead) && BEADS[cfg.bead] ? cfg.bead : (h && h.bead) || 0]; };
  const tieOf = (cfg) => TIES[Number.isInteger(cfg.tie) && TIES[cfg.tie] ? cfg.tie : 0];
  F.HAIRKIT = { BEADS, TIES, HB, palette(cfg, pal) { const h = F.HAIRS[cfg.hair]; if (!h) return; if (h.bead != null) { const b = beadOf(cfg); b.c.forEach((c, i) => { pal[HB.B1 + i] = A.ramp(c); }); } if (h.tie != null) { const t = tieOf(cfg).m; pal[HB.TIE] = A.ramp(t); } } };

  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len3 = (a) => Math.hypot(a[0], a[1], a[2]), lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // a smooth line through a few points, sampled every `step`
  const smoothLine = (pts, step = 1.7) => {
    const out = [], g = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
    for (let i = 0; i < pts.length - 1; i++) { const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), n = Math.max(1, Math.round(len3(sub3(p2, p1)) / step)); for (let k = 0; k < n; k++) { const t = k / n, a = t * t, b = a * t; out.push([0, 1, 2].map((d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * a + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * b))); } }
    out.push(pts[pts.length - 1]); return out;
  };
  // the light and dark of a plait or a twist, on whichever side faces us
  const cordTex = (kind, A0, B0, s0, rad, kk) => (m, ctx) => {
    const ab = sub3(B0, A0), L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1, t = Math.max(0, Math.min(1, ((m[0] - A0[0]) * ab[0] + (m[1] - A0[1]) * ab[1] + (m[2] - A0[2]) * ab[2]) / L2));
    const q = [m[0] - A0[0] - ab[0] * t, m[1] - A0[1] - ab[1] * t, m[2] - A0[2] - ab[2] * t], v = ctx.view, qx = v ? q[0] * v.c + q[2] * v.s : q[0], sv = s0 + t * Math.sqrt(L2);
    // (a dark seam down its far side sets each strand apart from the next)
    if (qx > rad * 0.5) return [F.RS.COIL, 2];
    if (kind === 'twist') { const f = (sv - qx * 0.9) / 3.0 + kk * 0.5, u = f - Math.floor(f); return [F.RS.COIL, u < 0.36 ? -1 : u > 0.7 ? 1 : 0]; }
    const row = Math.floor(sv / 1.45) + kk, left = ((row % 2) + 2) % 2 === 0; return [F.RS.COIL, (left ? qx < -rad * 0.25 : qx >= -rad * 0.25) ? -1 : 0];
  };
  function cord(prims, pts, o) {
    const kk = o.k || 0, tot = pts.reduce((a, p, i) => (i ? a + len3(sub3(p, pts[i - 1])) : 0), 0); let s0 = 0;
    for (let j = 0; j < pts.length - 1; j++) {
      const A0 = pts[j], B0 = pts[j + 1], seg = len3(sub3(B0, A0)); if (seg < 0.05) continue; const sA = s0;
      const rf = (t) => o.r * (1 - (o.taper == null ? 0.25 : o.taper) * smooth(tot - 3, tot, sA + t * seg)) + (o.knob ? o.knob * smooth(tot - 1.8, tot - 0.4, sA + t * seg) : 0);
      prims.push(A.limb(A0, B0, rf, o.part || P.HAIR, 'hair', { tex: cordTex(o.kind || 'plait', A0, B0, sA, o.r, kk), curl: 1, crisp: true, flatten: 0.6 })); s0 += seg;
    }
    return tot;
  }
  // beads threaded on the end of a braid, placed pixel by pixel so each stays a clean little ball from any side: lit top
  // left, shaded bottom right. `cols` says which of the set's colours each one is; big ones are three pixels across.
  const BALL = { 2: [[1, 2], [3, 4]], 3: [[3, 1, 4], [1, 2, 3], [4, 3, 5]] };
  const BCODES = (() => { const q = {}; for (let k = 0; k < 3; k++) for (let t = 0; t < 6; t++) q[k * 6 + t] = [HB.B1 + k, t]; return q; })();
  function beads(prims, from, dir, cols, size = 2, shine = 0) {
    const d = V3.norm(dir), map = BALL[size];
    prims.push({ t: 'stamp', part: P.HAIR, mat: 'hair', bead: 1, crisp: true, a: from, b: [from[0] + d[0] * size * cols.length, from[1] + d[1] * size * cols.length, from[2] + d[2] * size * cols.length], over: () => false, codes: BCODES, paint: (view) => {
      const out = [], v0 = view.to(from), Y0 = Math.round(v0[1] + A.AY - 0.4);
      cols.forEach((k, i) => { const m = size * (i + 0.5), v = view.to([from[0] + d[0] * m, from[1] + d[1] * m, from[2] + d[2] * m]), X = Math.round(v[0] + A.AX - size / 2), Y = Y0 + i * size; map.forEach((row, y) => row.forEach((t, x) => out.push([X + x, Y + y, v[2] + size * 0.5 + 0.5, k * 6 + (shine && t === 1 ? 0 : t)]))); });
      return out;
    } });
  }
  // a ringlet: a spring of little balls winding down the line, opening a touch toward its end
  function ringlet(prims, pts, o) {
    const r = o.r || 1.0, amp = o.amp == null ? 0.8 : o.amp, pitch = o.pitch || 3.2, ph0 = o.ph || 0, tot = pts.reduce((a, p, i) => (i ? a + len3(sub3(p, pts[i - 1])) : 0), 0);
    let j = 0, acc = 0; const step = o.step || pitch / 4;
    for (let q = 0; q <= tot; q += step) {
      while (j < pts.length - 2 && acc + len3(sub3(pts[j + 1], pts[j])) < q) { acc += len3(sub3(pts[j + 1], pts[j])); j++; }
      const L = len3(sub3(pts[j + 1], pts[j])) || 1, t = Math.max(0, Math.min(1, (q - acc) / L)), p = lerp3(pts[j], pts[j + 1], t), ax = V3.norm(sub3(pts[j + 1], pts[j]));
      const out = V3.norm([p[0], 0, p[2] - (o.hz || 0)]), e1 = V3.norm(V3.cross(ax, out)), e2 = V3.cross(ax, e1), u = q / tot, th = 2 * Math.PI * (q / pitch + ph0), am = amp * (0.55 + 0.6 * u), cx = Math.cos(th) * am, sx = Math.sin(th) * am * 0.7;
      const rad = r * (1 - 0.38 * smooth(0.6, 1, u)), lit = Math.sin(th) < -0.25 ? -1 : Math.sin(th) > 0.55 ? 1 : 0; // (the front of each turn catches the light)
      prims.push(A.sph([p[0] + e1[0] * cx + e2[0] * sx, p[1] + e1[1] * cx + e2[1] * sx, p[2] + e1[2] * cx + e2[2] * sx], rad, P.HAIR, 'hair', { tex: () => [F.RS.COIL, lit], curl: 1, crisp: true }));
    }
  }
  // one loose hair: a wavy line a pixel wide
  function wisp(prims, pts, o = {}) { const L = smoothLine(pts, 0.8), am = o.amp == null ? 0.7 : o.amp; let q = 0; for (let i = 0; i < L.length; i++) { if (i) q += len3(sub3(L[i], L[i - 1])); const w = Math.sin((q / (o.pitch || 4)) * 2 * Math.PI + (o.ph || 0)) * am; prims.push(A.sph([L[i][0] + w, L[i][1], L[i][2]], 0.52, P.HAIR, 'hair', { tex: () => [F.RS.COIL, o.sh || 0], curl: 1, crisp: true })); } }
  // where things hang once they leave the head: on the front of whatever's worn (or down the back)
  const hanger = (c) => {
    const { Wk, s, by, lean, J } = c;
    // (an arm going up comes past the hair on that side, not behind it)
    const swing = (x) => { if (!J || Math.abs(x) < 7.4) return 0; const a = x < 0 ? J.armL : J.armR; return (a.w[1] - by < -31 ? 6.5 : 0) * smooth(7.4, 9.6, Math.abs(x)); };
    const H = (x, y, z) => [x, y + c.hy, z + c.hz - swing(x)], hangAt = (x, y, z) => [x, y + by, lean(y) + z - swing(x)];
    const onBody = (x, y, gap = 0.9, back = false) => {
      const cz = lean(y), sg = back ? -1 : 1; let z = sg * 5;
      for (let i = 0; i < 3; i++) { const ph = Math.atan2(x, z); let r = Wk ? Wk.surfR(y, ph) : 0; if (!r) r = A.ell2(ph, s.sh - 0.5, s.chestD + (s.bust > 0.3 && y > -30 && y < -26 ? 1.3 : 0.3), c.BKu + 0.3); z = sg * Math.sqrt(Math.max(1, r * r - Math.min(x * x, r * r - 1))); }
      return [x, y + by, cz + z + sg * gap];
    };
    // off the shoulder's edge there's nothing to lie on
    return { H, onBody, hangAt, back: (p, x = p[0]) => [p[0], p[1], p[2] - swing(x)] };
  };
  // (on the skull at an angle and height, standing off it a little)
  const onHead = (c, a, y, off) => { const ph = a / DEG, r = A.headR(ph, y) + off; return [Math.sin(ph) * r, y + c.hy, Math.cos(ph) * r + c.hz]; };
  const under = (prims, c, from, to, off = 0.45) => prims.push(A.loft(-45 + c.hy, to + c.hy, (y) => { const yl = y - c.hy; return { cx: 0, cz: c.hz, R: 13, r: (ph) => { const aa = Math.abs(ph * DEG); if (aa < from || (c.capRim && yl < c.capRim(ph) + 0.4)) return 0; return A.headR(ph, Math.min(yl, -42)) + off - 3.4 * smooth(-41.5, -34, yl); } }; }, P.HAIR, 'hair', { tex: () => [F.RS.COIL, 2] }));
  // laid edges: a few fine swoops of baby hair under the hairline
  const edges = (prims, c, list) => { for (const [a0, y0, a1, y1, a2, y2] of list) { const L = smoothLine([onHead(c, a0, y0, 0.12), onHead(c, a1, y1, 0.12), onHead(c, a2, y2, 0.12)], 0.7); for (const p of L) prims.push(A.sph(p, 0.5, P.HEAD, 'hair', { tex: () => 'stub' })); } };
  // hair parted into sections that all run to one gathering point on each side of the head: thin partings between them
  // thick braids from the middle parting to a tie on each side: each its own band of knots, a clean line between neighbours
  const tied = (pt, n, o = {}) => (m, ctx) => {
    const x = m[0], y = m[1] - ctx.J.hy + 43.5, z = m[2] - ctx.J.lean * 1.2, d = x < 0 ? -1 : 1, B = V3.norm(pt), u = V3.norm(V3.cross(B, [0, 1, 0])), w = V3.cross(B, u), p = V3.norm([Math.abs(x), y, z]); // (both sides the same)
    const dot = (q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], th = Math.atan2(dot(w), dot(u)) / (2 * Math.PI) + 0.5, k0 = th * n + (o.turn || 0), k = ((Math.floor(k0) % n) + n) % n, f = k0 - Math.floor(k0), dist = Math.acos(Math.max(-1, Math.min(1, dot(B)))) * 9.6;
    const lt = hairL(ctx) > 0.42, v0 = dist / o.P + (k % 2) * 0.5 + Math.abs(f - 0.5) * o.vee, v = v0 - Math.floor(v0), skin = Math.abs(x) < 1.3;
    return [F.RS.COIL, v > o.duty || dist < 4 ? -1 : -2, dist < 2.4 ? -1 : (d > 0 ? 50 : 0) + k, lt || !skin ? F.R.HAIR : F.R.SKIN, lt || !skin ? (lt ? 3 : dist < 5.5 || y > 2.6 ? 1 : 5) : 1]; // (softer where they bunch up, and low on the neck)
  };
  const gathered = (pt, n, o = {}) => (m, ctx) => {
    const x = m[0], y = m[1] - ctx.J.hy + 43.5, z = m[2] - ctx.J.lean * 1.2, d = x < 0 ? -1 : 1, B = V3.norm([pt[0] * d, pt[1], pt[2]]), u = V3.norm(Math.abs(B[1]) > 0.95 ? V3.cross(B, [1, 0, 0]) : V3.cross(B, [0, 1, 0])), w = V3.cross(B, u), p = V3.norm([x, y, z]);
    const cu = p[0] * u[0] + p[1] * u[1] + p[2] * u[2], cw = p[0] * w[0] + p[1] * w[1] + p[2] * w[2], cb = p[0] * B[0] + p[1] * B[1] + p[2] * B[2], th = Math.atan2(cw, cu), k0 = ((th / (2 * Math.PI) + 0.5) * n + (o.turn || 0)), k = ((Math.floor(k0) % n) + n) % n, f = k0 - Math.floor(k0), dist = Math.acos(Math.max(-1, Math.min(1, cb))) * 9.6;
    const lt = hairL(ctx) > 0.42, v0 = dist / 2.3 + (k % 2) * 0.5, v = v0 - Math.floor(v0);
    const sh = o.sleek ? (f < 0.22 ? 1 : f > 0.4 && f < 0.75 && dist > 3 && dist < 9 ? -1 : 0) : v > 0.72 ? 1 : v < 0.5 && f > 0.2 && f < 0.8 ? -1 : 0;
    return [F.RS.COIL, sh, dist < 2.6 ? -1 : (d > 0 ? 50 : 0) + k, lt ? F.R.HAIR : F.R.SKIN, lt ? 3 : o.dim == null ? 2 : o.dim];
  };

  // SPACE BUNS (ref: auburn knotless braids, two wrapped buns, long braids with big wooden beads). The braids run back
  // from a middle part into a bun high on each side; the rest hang free, two of them framing the face, and every one
  // ends in beads.
  F.HAIRS.spacebuns = {
    capScale: 1.02, bandR: 1.1, crownY: -52.8, band: -47.2, bead: 0,
    build(prims, c) {
      const shine = beadOf(c.cfg).shine, { H, onBody, hangAt } = hanger(c), hl = (aa) => (aa < 40 ? -47.2 + 0.0008 * aa * aa * 0.6 : temple(aa, -47.2, -42.2, -38.6));
      shell(prims, c, { sy: 1.07, crisp: true, flatten: 0.5, th: () => 0.5, cover: (a, yl) => yl < hl(Math.abs(a)), tex: gathered([0.62, -0.74, -0.22], 13) });
      if (!c.cap) for (const d of [-1, 1]) {
        // the bun: a braid coiled round itself
        const b = H(d * 8.6, -53.2, -2.6), up = V3.norm([d * 0.55, -0.8, -0.1]);
        prims.push(A.ell(b, [3.7, 3.3, 3.6], [V3.norm(V3.cross(up, [0, 0, 1])), up, V3.cross(V3.norm(V3.cross(up, [0, 0, 1])), up)], P.HAIR, 'hair', { crisp: true, flatten: 0.6, tex: (m) => {
          const q = sub3(m, b), h = q[0] * up[0] + q[1] * up[1] + q[2] * up[2], e = V3.norm(V3.cross(up, [0, 0, 1])), g = V3.cross(e, up), th = Math.atan2(q[0] * g[0] + q[1] * g[1] + q[2] * g[2], q[0] * e[0] + q[1] * e[1] + q[2] * e[2]);
          const lv = (h + 3.4) / 1.9 + th / (2 * Math.PI), f = lv - Math.floor(lv); if (f > 0.76) return [F.RS.COIL, 2]; return [F.RS.COIL, Math.floor(th * 2.6 + Math.floor(lv) * 0.5 + 40) % 2 ? -1 : 0];
        } }));
      }
      under(prims, c, 96, -33.6);
      // the free braids: [side, angle on the head, where it leaves it, x on the chest, length, beads, back?]
      // (the same on both sides)
      const FREE = [[44, -47.6, 5.2, -27.0, [2, 0]], [84, -43, 9.0, -28.4, [0, 2]], [112, -42, 12.3, -30.0, [2, 0]]].flatMap((q) => [[-1, ...q], [1, ...q]]);
      for (const [d, a, y0, x1, y1, bd] of FREE) {
        const rim = c.capRim ? c.capRim((d * a) / DEG) + 0.6 : -99, ys = Math.max(y0, rim); if (ys > -40) continue;
        const pts = []; for (let y = ys; y < -39; y += 2.4) pts.push(onHead(c, d * (a + (a < 60 ? 9 * smooth(ys, -42, y) : 0)), y, 0.8));
        pts.push(H(d * (a < 60 ? 8.5 : a < 100 ? 10.9 : 12.4), -37.2, a < 60 ? 3.8 : a < 100 ? 1.6 : -1.0)); if (a < 100) { pts.push(onBody(d * (x1 + 1.0), -31.6, 1.4)); pts.push(onBody(d * x1, y1, 1.2)); } else pts.push(hangAt(d * x1, y1, -0.6));
        const L = smoothLine(pts, 2.0); cord(prims, L, { r: 1.35, k: a % 4 ? 1 : 0, taper: 0.1 }); beads(prims, L[L.length - 1], [0, 1, 0.05], bd, 3, shine);
      }
      // down the back
      for (let k = 0; k < 6; k++) { const a = 128 + k * 20.8, x = Math.sin(a / DEG) * 9.4, y1 = -28.4 + ((k * 3) % 4) * 0.6; const rim = c.capRim ? c.capRim(a / DEG) + 0.6 : -99, ys = Math.max(-43, rim); const L = smoothLine([onHead(c, a, ys, 0.7), onHead(c, a, -39.4, 0.7), [Math.sin(a / DEG) * 8.6, -35.6 + c.hy, Math.cos(a / DEG) * 7.4 + c.hz], onBody(x * 0.98, -31, 1.1, true), onBody(x * 0.92, y1, 1.0, true)], 2.0); cord(prims, L, { r: 1.5, k, taper: 0.1 }); beads(prims, L[L.length - 1], [0, 1, 0], k % 2 ? [0, 2] : [2, 0], 3, shine); }
      // and two strings of beads swinging from each bun
      if (!c.cap) for (const d of [-1, 1]) for (const [x, y, z, l] of [[12.0, -51.4, 1.0, [2, 0, 1, 2, 0, 0]], [14.4, -50.2, -0.6, [0, 1, 2, 0, 1]]]) beads(prims, H(d * x, y, z), [0, 1, 0.04], l, 2, shine);
    },
  };

  const HCODES = (() => { const q = {}; for (let t = 0; t < 6; t++) q[t] = [F.RS.COIL, Math.min(4, t)]; return q; })();
  // Each twist by itself: a two-strand rope placed pixel by pixel. Slanted lobes with the light along the middle, a dark
  // line down each side so it stands apart from the next one, and a round curled knob at the end. A rope can climb out of a
  // hair tie and bend over (`arc`) before it hangs.
  // Every rope stays exactly where it is on the head, and its lobes stay at the same height on it, so turning round only
  // slides them past each other: nothing appears, moves over or changes its pattern to fit the view.
  const LOBE = [[2, 1, 3], [2, 1, 1], [3, 3, 1], [1, 2, 3]], KNOB = [[2, 1, 1, 3], [3, 1, 2, 3]];
  function twistRopes(prims, c, list, o = {}) {
    prims.push({ t: 'stamp', late: 1, thin: true, snug: 1, part: P.HAIR, mat: 'hair', crisp: true, a: [0, -46 + c.hy, c.hz + (o.front ? 10 : -10)], b: [0, -44 + c.hy, c.hz + (o.front ? 10 : -10)], over: () => false, on: (code) => code === 5, codes: HCODES, paint: (view) => {
      const px = new Map(), lines = [], W = 3, N = LOBE.length, key = (X, Y) => (Y + 64) * 512 + X + 64, yR = Math.round(c.hy);
      const put = (X, Y, z, t, id) => { const k = key(X, Y), q = px.get(k); if (!q || z > q[2]) px.set(k, [X, Y, z, t, id]); };
      list.forEach((q, id) => {
        const V = q.pts.map(view.to), ph = q.ph || 0, dim = q.dim || 0; let from = 0;
        const lobe = (row, col) => { const v = LOBE[(((row + ph) % N) + N) % N][q.flip ? W - 1 - col : col] + dim; return v === 1 && row < -48.5 + A.AY ? 0 : v; }; // (the tops catch the light)
        // the bend over the top: every pixel takes the nearest point of the line
        if (q.arc) {
          from = q.arc; const S = []; let s = 0; for (let k = from; k > 0; k--) { const a = q.pts[k], b = q.pts[k - 1], l3 = len3(sub3(a, b)), va = V[k], vb = V[k - 1], l2 = Math.hypot(va[0] - vb[0], va[1] - vb[1]) || 1e-3, n = Math.max(1, Math.ceil(l3 / 0.3)); for (let u = 0; u < n; u++) { const t = u / n; S.push([va[0] + (vb[0] - va[0]) * t, va[1] + (vb[1] - va[1]) * t, va[2] + (vb[2] - va[2]) * t, s + l3 * t, (va[0] - vb[0]) / l2, (va[1] - vb[1]) / l2]); } s += l3; }
          const y0 = Math.round(V[from][1] + A.AY - 0.5) - yR, xs = S.map((e) => e[0]), ys = S.map((e) => e[1]);
          for (let Y = Math.floor(Math.min(...ys) - 3 + A.AY); Y <= Math.ceil(V[from][1] + A.AY); Y++) for (let X = Math.floor(Math.min(...xs) - 3 + A.AX); X <= Math.ceil(Math.max(...xs) + 3 + A.AX); X++) {
            const x = X + 0.5 - A.AX, y = Y + 0.5 - A.AY; let b = null, bd = 9, bz = -1e9; for (const e of S) { const d = Math.hypot(x - e[0], y - e[1]), z = e[2] - d * 1.2; if (d < 2.4 && z > bz) { bz = z; bd = d; b = e; } }
            if (!b) continue; if (bd > 1.55) { lines.push([X, Y, b[2] + 0.55, 5]); continue; }
            const off = (x - b[0]) * b[5] - (y - b[1]) * b[4], col = Math.max(0, Math.min(W - 1, Math.floor(off + W / 2)));
            put(X, Y, b[2] + 1.1 - 0.3 * Math.abs(off), Math.min(4, lobe(y0 - Math.round(b[3]), col)), id);
          }
        }
        // and hanging: row by row
        const y0 = Math.round(V[from][1] + A.AY - 0.5), y1 = Math.max(y0 + 4, Math.round(V[V.length - 1][1] + A.AY - 0.5)); let j = from;
        for (let Y = y0; Y <= y1; Y++) {
          const yy = Y + 0.5 - A.AY; while (j < V.length - 2 && V[j + 1][1] < yy) j++;
          const a = V[j], b = V[j + 1], t = Math.max(0, Math.min(1, (yy - a[1]) / ((b[1] - a[1]) || 1))), z = a[2] + (b[2] - a[2]) * t + (q.lie ? q.lie * smooth(-34.5, -32, yy - c.by) : 0), left = y1 - Y, knob = left === 1 || left === 2;
          const X = Math.round(a[0] + (b[0] - a[0]) * t + A.AX - W / 2), n = knob ? 4 : left === 0 ? 2 : 3, x0 = knob && q.flip ? X - 1 : left === 0 && !q.flip ? X + 1 : X;
          for (let i = 0; i < n; i++) put(x0 + i, Y, z + 1.1 - 0.3 * Math.abs(i - (n - 1) / 2), Math.min(4, knob ? KNOB[2 - left][i] + dim : left === 0 ? 3 + i : lobe(Y - yR, i)), id);
          lines.push([x0 - 1, Y, z + 0.55, 5], [x0 + n, Y, z + 0.55, 5]); if (left === 0) for (let i = 0; i < n; i++) lines.push([x0 + i, Y + 1, z + 0.55, 5]);
        }
      });
      for (const l of lines) { const q = px.get(key(l[0], l[1])); if (q && q[2] < l[2]) px.delete(key(l[0], l[1])); }
      // a rope that's only just coming out from behind another is still in its shadow
      const all = [...px.values()], own = (X, Y) => { const q = px.get(key(X, Y)); return q ? q[4] : -1; }, slim = all.filter(([X, Y, , , id]) => own(X - 1, Y) !== id && own(X + 1, Y) !== id); for (const q of slim) q[3] = Math.max(2, Math.min(3, q[3] + 1));
      // a pinhole between two ropes closes up (a real gap stays)
      const full = new Map([...px.values(), ...lines].map((q) => [key(q[0], q[1]), q[2]])), hole = new Map(), at = (X, Y) => full.get(key(X, Y));
      for (const [X, Y] of [...px.values(), ...lines]) for (const n of [1, 2]) { let ok = at(X + n + 1, Y) != null; for (let k = 1; k <= n; k++) if (at(X + k, Y) != null) ok = false; if (ok) for (let k = 1; k <= n; k++) hole.set(key(X + k, Y), [X + k, Y, Math.max(at(X, Y), at(X + n + 1, Y)) + 2.5, 5]); }
      const done = new Set(); for (const [k0, h0] of hole) { if (done.has(k0)) continue; const grp = [], st = [h0]; done.add(k0); while (st.length) { const h = st.pop(); grp.push(h); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = key(h[0] + dx, h[1] + dy); if (hole.has(k) && !done.has(k)) { done.add(k); st.push(hole.get(k)); } } } if (grp.length <= 12 && grp.every((h) => (at(h[0], h[1] - 1) != null || hole.has(key(h[0], h[1] - 1))) && (at(h[0], h[1] + 1) != null || hole.has(key(h[0], h[1] + 1))))) lines.push(...grp); }
      return [...all.map((q) => q.slice(0, 4)), ...lines];
    } });
  }

  // PIGTAIL TWISTS (ref: two-strand twists, half up). The top is parted down the middle and pulled into a short, full
  // pigtail high on each side, over a scrunchie. Everything below is left loose: one long twist down each side of the face
  // from the hairline, one resting on each shoulder, and the rest down the back. (Hood up: only the two by the face show.)
  const SWEPT = ['run', 'rope', 'box', 'dance', 'cheer', 'stretch'];
  // (round the pigtail, 0 = straight out, 90 = toward the front: angle, where it ends, where its lobes start)
  const PIG = [[30, -38.2, 0], [-30, -39.4, 2], [90, -39.2, 1], [-90, -38.4, 1], [150, -38.6, 2], [-150, -39.0, 0]];
  const BACK = [[-9.8, -28.6, 1], [-6.5, -25.8, 3], [-2.5, -24.0, 0], [2.5, -24.8, 0], [6.5, -26.6, 3], [9.8, -27.8, 1]];
  F.HAIRS.pigtwists = {
    capScale: 1.02, bandR: 1.0, crownY: -52.8, band: -47.1, tie: 0,
    build(prims, c) {
      const { H, onBody, back } = hanger(c), low = c.cap, hood = !!(c.Wk && c.Wk.hoodUp), rim = (a) => (c.capRim ? c.capRim(a / DEG) + 0.6 : -99);
      const hl = (aa) => (aa < 40 ? -47.3 : temple(aa, -47.3, -42.4, -38.6));
      // the half that's pulled up, parted down the middle; and the darker half underneath, that hangs
      const pull = gathered([0.76, -0.6, -0.2], 11, { sleek: true });
      shell(prims, c, { sy: 1.08, flatten: 0.55, crisp: true, th: () => 0.5, cover: (a, yl) => yl < hl(Math.abs(a)), tex: (m, ctx) => { const lt = hairL(ctx) > 0.42, yl = m[1] - ctx.J.hy, back = m[2] - c.hz < -1 && yl > -44.2; return [F.RS.COIL, back ? 2 : pull(m, ctx)[1], back ? -1 : m[0] < 0 ? 0 : 1, lt ? F.R.HAIR : F.R.SKIN, lt ? 3 : 1, back ? 1 : 0, F.R.HAIR, 3]; } });
      under(prims, c, 100, -37.4, 0.25);
      const R = [], add = (pts, q) => R.push({ pts: smoothLine(pts, 1.0), ...q });
      for (const d of [-1, 1]) {
        const flip = d > 0, out = V3.norm([d * 0.84, -0.54, 0]), cx = 12.4, cz = -2.4;
        if (!low) prims.push(A.ell(H(d * 7.7, -51.8, cz + 0.4), [1.25, 2.7, 4.0], [out, V3.norm(V3.cross(out, [0, 0, 1])), [0, 0, 1]], P.HAIR, 'hair', { crisp: true, tex: () => [HB.TIE, 0] }), A.ell(H(d * 11.6, -49.6, cz), [2.6, 3.4, 2.8], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.HAIR, 'hair', { crisp: true, tex: () => [F.RS.COIL, 2] }));
        // the pigtail: twists all the way round it, up over the scrunchie and straight down to the mouth, no longer
        if (!hood) PIG.forEach(([w, y1, ph]) => {
          const x = cx + Math.cos(w / DEG) * 3.6, z = cz + Math.sin(w / DEG) * 3.6, top = -55.0 + 0.5 * Math.abs(Math.sin(w / DEG));
          if (low) add([H(d * (x - 2.2), -43.6, z), H(d * (x - 0.9), -40.6, z), H(d * (x - 0.4), y1 + 2.4, z)], { flip, ph });
          else { const p = [H(d * 9.0, -52.8, cz + (z - cz) * 0.3), H(d * (9.4 + (x - 9.4) * 0.45), top, cz + (z - cz) * 0.6), H(d * (9.4 + (x - 9.4) * 0.92), -52.4, cz + (z - cz) * 0.95), H(d * x, -48.5, z)], n = smoothLine(p, 1.0).length; add([...p, H(d * x, y1, z)], { flip, ph, arc: n - 2 }); }
        });
        // down the side of the face, from the hairline to the chest
        const a = 53; add(hood ? [H(d * 7.0, -34.4, 6.6), ...[-31.4, -29.4, -27.4, -25.4, d < 0 ? -23.6 : -24.6].map((y, k) => onBody(d * (7.0 - 0.08 * k), y, 1.0))] : [onHead(c, d * a, Math.max(-47.6, rim(d * a)), 0.4), back(onHead(c, d * (a + 12), -43.4, 0.6), d * 8.5), back([d * 8.7, -38.6 + c.hy, 4.0 + c.hz], d * 12), ...[-33, -31, -29, -27, -25.4, d < 0 ? -23.6 : -24.6].map((y, k) => back(onBody(d * (7.5 - 0.16 * k), y, 0.8), d * 12))], { flip, ph: d < 0 ? 0 : 2, lie: 2.2 });
        // one more rests on the shoulder: there when they stand or sit, one side only on a walk, and behind them once
        // they run, jump or dance
        const over = !SWEPT.includes(c.pose) && (c.pose !== 'walk' || d < 0), sw = Math.abs((d < 0 ? c.J.armL : c.J.armR).s[0]), x2 = Math.max(10.4, Math.min(12.2, sw + 3.0)), y2 = -29.2 + 1.8 * smooth(7, 9.5, sw) + (d < 0 ? 0.6 : -0.3);
        if (!hood) add(over ? [H(d * 9.4, -42.0, -4.6), H(d * 10.6, -36.8, -1.8), back(onBody(d * x2, -32.4, 1.4)), back(onBody(d * (x2 + 0.2), y2, 1.4))] : [H(d * 9.0, -42.4, -4.8), H(d * 10.0, -37.0, -4.4), ...[-32.6, -30.6, d < 0 ? -27.4 : -28.2].map((y, k) => onBody(d * (9.7 + 0.3 * k), y, 1.0, true))], { flip, ph: 1, lie: 2.2 });
      }
      // down the back
      if (!hood) for (const [x, y1, ph] of BACK) add([[x, -43.6 + c.hy, -Math.sqrt(108 - x * x * 0.9) + c.hz], [x, -38.4 + c.hy, -Math.sqrt(90 - x * x * 0.8) + c.hz], ...[-33, -31, -29, -27, y1].map((y, k) => onBody(x * (1.03 + 0.06 * k), y, 1.0, true))], { flip: x > 0, ph, lie: 2.2 });
      twistRopes(prims, c, R, { front: true });
      // laid edges, swooping from the parting over to one temple
      if (!c.cap && c.hat !== 'headband') edges(prims, c, [[-3, -47.0, -14, -46.2, -30, -46.6]]);
    },
  };

  // A bunch of braids doubled up at a tie, beads all down them. strings: where each hangs, its rows of braid, its beads
  const BUNCH = (() => { const q = { 40: [F.RS.COIL, 0], 41: [F.RS.COIL, 1], 42: [F.RS.COIL, 2], 43: [F.RS.COIL, 3], 44: [F.RS.COIL, 4], 45: [F.RS.COIL, 5] }; for (const k in BCODES) q[k] = BCODES[k]; return q; })();
  function bunch(prims, c, at, strings, shine) {
    prims.push({ t: 'stamp', late: 1, thin: true, part: P.HAIR, mat: 'hair', bead: 1, crisp: true, a: [at[0], at[1] - 1, at[2]], b: [at[0], at[1] + 1, at[2]], over: () => false, on: (code) => code === 45, codes: BUNCH, paint: (view) => {
      const out = [], lines = [], seen = [], V = strings.map((q) => ({ q, v: view.to(q.p) })).sort((a, b) => b.v[2] - a.v[2]);
      for (const { q, v } of V) {
        let x = v[0]; for (let r = 0; r < 2; r++) for (const k of seen) { const dx = x - k; if (Math.abs(dx) < 2.0) { x = null; break; } if (Math.abs(dx) < 3.2) x = k + Math.sign(dx) * 3.2; } if (x == null || seen.some((k) => Math.abs(x - k) < 3)) continue; seen.push(x);
        let Y = Math.round(v[1] + A.AY - 0.5); const z = v[2] + 0.8, X2 = Math.round(x + A.AX - 1), side = (X, n, y) => lines.push([X - 1, y, z - 0.5, 45], [X + n, y, z - 0.5, 45]);
        for (let i = 0; i < q.rows; i++, Y++) { const k = i % 3; out.push([X2, Y, z, 40 + [1, 0, 3][k]], [X2 + 1, Y, z, 40 + [2, 1, 4][k]]); side(X2, 2, Y); }
        for (const k of q.beads) { BALL[2].forEach((row, y) => row.forEach((t, xx) => out.push([X2 + xx, Y + y, z + 0.3, k * 6 + (shine && t === 1 ? 0 : t)]))); side(X2, 2, Y); side(X2, 2, Y + 1); Y += 2; }
        for (let i = 0; i < 2; i++) lines.push([X2 + i, Y, z - 0.5, 45]);
      }
      return [...out, ...lines];
    } });
  }

  // BEADED BRAIDS (ref: jumbo box braids from a middle part). One long braid hangs down each side of the face; every other
  // braid, front, crown and nape, runs back to a tie behind the ear, where they're doubled up into a beaded bun. The buns
  // sit low and a little behind her: their tops level with her eyes, their ends just past her chin.
  F.HAIRS.beadloops = {
    capScale: 1.03, bandR: 1.2, crownY: -52.8, band: -47.0, bead: 0,
    build(prims, c) {
      const shine = beadOf(c.cfg).shine, { onBody, back } = hanger(c), hl = (aa) => (aa < 40 ? -47.3 : temple(aa, -47.3, -42.0, -39.0));
      // (the sections all run to the ties, behind the ears)
      shell(prims, c, { sy: 1.09, crisp: true, flatten: 0.2, th: () => 0.75, cover: (a, yl) => yl < hl(Math.abs(a)), tex: tied([0.8, 0.22, -0.56], 10, { vee: 0.9, P: 2.8, duty: 0.55, turn: 0.15 }) });
      if (!c.cap) edges(prims, c, [[-20, -47.0, -9, -45.7, 2, -46.6], [20, -47.0, 13, -45.7, 5, -46.4]]);
      for (const d of [-1, 1]) {
        // the long one in front
        const a = 45, L = smoothLine([onHead(c, d * a, c.capRim ? Math.max(-47.4, c.capRim(a / DEG) + 0.6) : -48.6, 0.8), onHead(c, d * (a + 7), -44.4, 1.0), back(onHead(c, d * (a + 13), -40.6, 1.0), d * 8.6), back([d * 8.4, -36.6 + c.hy, 4.0 + c.hz], d * 12), back(onBody(d * 6.6, -31, 1.3), d * 8.6), onBody(d * (d < 0 ? 5.8 : 6.2), d < 0 ? -28.4 : -29.6, 1.1)], 2.0);
        cord(prims, L, { r: 1.5, k: d > 0 ? 1 : 0, taper: 0.1 }); beads(prims, L[L.length - 1], [0, 1, 0.05], d < 0 ? [0, 1, 2] : [2, 1, 0], 3, shine);
        // the bun
        const dn = c.capRim ? Math.max(0, c.capRim((d * 125) / DEG) + 1.6 + 42) : 0, at = (x, y, z) => [d * x, y + dn + c.hy, z + c.hz];
prims.push(A.ell(at(11.9, -40.0, -6.0), [4.1, 2.4, 3.4], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.HAIR, 'hair', { crisp: true, tex: () => [F.RS.COIL, 1] }));
        // (they start at the tie, behind the ear, and spread out sideways from there)
        bunch(prims, c, at(12, -39, -6.0), [
          { p: at(13.2, -42.2, -4.2), rows: 2, beads: [1, 2, 0, 1] }, { p: at(16.4, -41.2, -5.8), rows: 2, beads: [2, 1, 0] }, { p: at(10.0, -41.6, -3.2), rows: 2, beads: [0, 1, 2] },
          { p: at(15.8, -41.4, -8.0), rows: 2, beads: [0, 2, 1] }, { p: at(12.5, -42.2, -9.2), rows: 2, beads: [2, 0, 1, 0] }, { p: at(9.2, -41.6, -9.0), rows: 2, beads: [1, 0, 2] }], shine);
      }
    },
  };
  // BOHO BRAIDS (ref: small braids half up in a high ponytail, the lengths breaking into long loose curls)
  F.HAIRS.boho = {
    capScale: 1.03, bandR: 1.1, crownY: -53.4, band: -47.2,
    build(prims, c) {
      const { H, onBody, hangAt } = hanger(c), hl = (aa) => (aa < 40 ? -47.5 : temple(aa, -47.5, -42.0, -38.4)), rim = (a) => (c.capRim ? c.capRim(a / DEG) + 0.6 : -99);
      shell(prims, c, { sy: 1.09, crisp: true, flatten: 0.6, th: () => 0.65, cover: (a, yl) => yl < hl(Math.abs(a)), tex: gathered([0.1, -0.8, -0.58], 11, { dim: 3 }) });
      if (!c.cap) edges(prims, c, [[-26, -47.0, -14, -45.8, -4, -47.0], [20, -47.0, 28, -45.8, 34, -46.0]]);
      // the ponytail: braids standing up out of the crown and falling behind
      if (!c.cap) for (let k = 0; k < 7; k++) { const u = (k - 3) / 3, L = smoothLine([H(u * 1.4, -52.6, -4.4), H(u * 3.0, -56.6 + Math.abs(u) * 1.0, -5.6), H(u * 4.8, -54.6 + Math.abs(u), -9.4), H(u * 5.8, -49, -11.6)], 1.8); cord(prims, L, { r: 1.3, k: k % 2, taper: 0 }); ringlet(prims, smoothLine([L[L.length - 1], H(u * 6.4, -43, -12.4), H(u * 6.8, -36 + (k % 2), -11.4)], 1.6), { r: 1.2, amp: 0.95, pitch: 3.6, ph: k * 0.37, hz: c.hz - 6 }); }
      under(prims, c, 84, -31.6, 0.7);
      // the loose hair: braids to the jaw, curls from there down
      const fall = (d, a, j, e, id, back) => { const y0 = Math.max(-44.6, rim(d * a)), top = smoothLine([onHead(c, d * a, y0, 0.9), onHead(c, d * a, -40.6, 1.1), j], 1.9); cord(prims, top, { r: 1.25, k: id % 2, taper: 0 }); ringlet(prims, smoothLine([j, lerp3(j, e, 0.5), e], 1.6), { r: 1.25, amp: 1.0, pitch: 3.5, ph: hash(id, 1, 91), hz: c.hz }); void back; };
      let id = 0;
      for (const d of [-1, 1]) {
        fall(d, 62, H(d * 9.4, -37.4, 3.4), onBody(d * 6.4, -26.2 - (d > 0 ? 1 : 0), 1.4), id++);
        fall(d, 78, H(d * 11.4, -37.6, 1.6), onBody(d * 9.2, -24.8, 1.6), id++);
        fall(d, 94, H(d * 13.0, -38.4, 0), hangAt(d * 12.4, -26.6, 0.6), id++);
        fall(d, 108, H(d * 13.4, -38.2, -2.4), hangAt(d * 14.4, -29.4, -1.4), id++);
        ringlet(prims, smoothLine([H(d * 12.4, -42, 0.6), H(d * 14.4, -37.6, 0), H(d * 15.2, -32.8, -0.4)], 1.6), { r: 1.05, amp: 1.0, pitch: 3.3, ph: 0.2 * d, hz: c.hz });
      }
      for (let k = 0; k < 6; k++) { const a = 128 + k * 20.8, sx = Math.sin(a / DEG), cz = Math.cos(a / DEG); fall(1, a, [sx * 9.6, -36.6 + c.hy, cz * 9.6 + c.hz], onBody(sx * 10.4, -25.4 - (k % 2) * 1.4, 1.6, true), 20 + k, true); }
      // the loose bits round the face
      wisp(prims, [onHead(c, -40, Math.max(-47, rim(-40)), 0.7), onHead(c, -46, -42.4, 1.0), H(-6.6, -37, 5.6), onBody(-4.4, -32, 1.8)], { amp: 0.75, pitch: 4.2 });
      wisp(prims, [onHead(c, 46, Math.max(-46.4, rim(46)), 0.8), onHead(c, 56, -41.6, 1.2), H(8.0, -36.4, 5.0)], { amp: 0.7, pitch: 4.0, ph: 2 });
    },
  };

  // SWIRL ROWS (ref: stitch braids curving over the head in an S, cropped sides, the ends hanging with black beads)
  const swirlAt = (x, y, z) => { const q = rowAt(x, y, z), t = q.t, u = q.b / 0.33, f = u + 1.25 * Math.sin(t * 2.1 + 0.9) * Math.cos(q.b * 0.9) + 40.5, k = Math.floor(f); return { k, c: f - k, s: q.s }; };
  F.HAIRS.swirls = {
    capScale: 1.02, bandR: 1.1, crownY: -52.6, band: -47.6, bead: 1,
    build(prims, c) {
      const shine = beadOf(c.cfg).shine, { H } = hanger(c), hl = (aa) => (aa < 36 ? -47.3 : temple(aa, -47.3, -43.2, -39.4)), rim = (a) => (c.capRim ? c.capRim(a / DEG) + 0.6 : -99);
      shell(prims, c, {
        sy: 1.06, crisp: true, flatten: 0.45, th: (aa, yl) => 0.6, cover: (a, yl) => yl < hl(Math.abs(a)),
        tex: (m, ctx) => { const q = swirlAt(m[0], m[1] - ctx.J.hy, m[2] - ctx.J.lean * 1.2), lt = hairL(ctx) > 0.42, v0 = q.s * 0.95 + (q.k % 2) * 0.5, v = v0 - Math.floor(v0); return [F.RS.COIL, v > 0.7 ? 1 : v < 0.45 && q.c > 0.15 && q.c < 0.75 ? -1 : 0, q.k, lt ? F.R.HAIR : F.R.SKIN, lt ? 3 : 1]; },
      });
      // cropped close round the ears
      prims.push(A.loft(-45 + c.hy, -38.4 + c.hy, (y) => { const yl = y - c.hy; return { cx: 0, cz: c.hz, R: 12, r: (ph) => { const aa = Math.abs(ph * DEG); if (aa < 52 || yl < hl(aa) - 0.4 || yl > temple(aa, -45, -41.4, -38.4)) return 0; return A.headR(ph, yl) + 0.15; } }; }, P.HEAD, 'hair', { tex: () => 'stub' }));
      // the ends: five or six braids off the back, beads on each
      const T = [[-112, 9.6, -33.6, 3], [-134, 7.4, -31.6, 3], [-160, 4.0, -32.6, 3], [174, 0.6, -31.4, 3], [148, 5.0, -32.4, 3], [124, 8.4, -31.8, 3], [104, 10.2, -34.4, 3]];
      T.forEach(([a, x, y1, n], k) => { const sx = Math.sign(Math.sin(a / DEG)) || 1, ys = Math.max(-42.4, rim(a)), z = Math.cos(a / DEG) * 8.6; const L = smoothLine([onHead(c, a, ys, 0.6), onHead(c, a, -39.6, 0.7), H(sx * x * 1.02, -36.6, z), H(sx * x, y1, z + 0.6)], 1.9); cord(prims, L, { r: 1.25, k: k % 2, taper: 0.1 }); beads(prims, L[L.length - 1], [0, 1, 0], Array.from({ length: n }, (_, i) => (i + k) % 3), 2, shine); });
    },
  };

  // =========================================================== STRAIGHT AND WAVY HAIR WITH LENGTH, built out of locks
  // A lock is a piece of hair that stays together: wide where it grows, narrowing to a point. Each one is placed pixel by
  // pixel: it takes the light by which way it faces, has a lit side and a shaded side, a band of shine across it, and a
  // dark line only on its shaded side, so a head of them reads as separate pieces instead of stripes.
  // list: { pts, w (at its widest), root (share of w where it grows), tip (px at the end), shine [from, to], up, dim }
  const LCODES = (() => { const q = {}; for (let t = 0; t < 6; t++) q[t] = [F.R.HAIR, t]; return q; })();
  // (a headband goes round over the curls: they part for it)
  const banded = (c, yl) => c.hat === 'headband' && yl > -48.1 && yl < -45.9;
  // how high the hair may stand at each column: rounded off, and (for curls) rippling a little instead of a clean line
  const topOf = (o, X, yaw) => { const x = X + 0.5 - A.AX, w = Math.sin(x * 0.92 + yaw * 0.07) + 0.5 * Math.sin(x * 0.41 - yaw * 0.05); return o.crown + (x / 12) ** 2 * (o.round || 3.4) + (o.ripple ? (w > 0.45 ? 0 : w > -0.6 ? 1 : 1.6) * o.ripple : 0); };
  // a curl: { amp (how far it swings), P (pixels a turn takes), ph, m (which way it winds), from (where along it the curl
  // starts) }. It swings across the way it falls as you see it, the near side of each turn catching the light, the far
  // side dark, so it is a spring from every angle.
  function coilUp(S, L, q) {
    const from = q.from == null ? 0.12 : q.from, B = S.map((e) => [e.x, e.y, e.tx, e.ty]);
    S.forEach((e, i) => {
      const u = e.s / L, g = smooth(from, from + 0.3, u) * (1 + (q.open || 0) * u), th = 2 * Math.PI * (e.s / q.P + (q.ph || 0)), [x, y, tx, ty] = B[i], k = Math.sin(th) * q.amp * g;
      e.sw = Math.sin(th) * g; e.x = x - ty * k; e.y = y + tx * k; e.kx = -ty * Math.sin(th) * g; e.ky = tx * Math.sin(th) * g; e.c = Math.cos(th) * (q.m ? -1 : 1) * g; e.z += 0.35 * e.c;
    });
    for (let i = 0; i < S.length; i++) { const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y); if (l > 1e-3) { S[i].tx = (b.x - a.x) / l; S[i].ty = (b.y - a.y) / l; } }
    // the end winds up into a loop: { r (its radius), turn (how far round), d (which way) }
    if (q.loop && S.length > 3) {
      const e = S[S.length - 1], l = q.loop, b = S[Math.max(0, S.length - 6)]; let th = Math.atan2(e.y - b.y, e.x - b.x), x = e.x, y = e.y, s = e.s; const N = Math.ceil((l.turn || 4.4) / 0.2);
      for (let i = 1; i <= N; i++) { const u = i / N, R = l.r * (1 - 0.35 * u); th += 0.2 * l.d; x += Math.cos(th) * 0.2 * R; y += Math.sin(th) * 0.2 * R; s += 0.2 * R; S.push({ ...e, kx: -Math.sin(th) * -l.d, ky: Math.cos(th) * -l.d, x, y, z: e.z + 0.25 * u, s, tx: Math.cos(th), ty: Math.sin(th), c: -Math.sin(th - 0.6) * 0.9, lp: u }); }
      return s;
    }
    return L;
  }
  function locks(prims, c, list, o = {}) {
    const zc = o.front ? 10 : -10;
    prims.push({ t: 'stamp', late: 1, thin: true, part: P.HAIR, mat: 'hair', crisp: true, a: [0, -46 + c.hy, c.hz + zc], b: [0, -44 + c.hy, c.hz + zc], fit: list.flatMap((q) => q.pts.map((p, i) => [p[0], p[1], p[2], ((q.w || 4) / 2) * (1 - 0.7 * smooth(0.5, 1, i / (q.pts.length - 1)))])), over: () => false, on: (code) => code >= 10, codes: { ...LCODES, 14: [F.R.HAIR, 4] }, paint: (view) => {
      const px = new Map(), lines = [], key = (X, Y) => (Y + 64) * 512 + X + 64;
      const sy = Math.sin((view.yaw * Math.PI) / 180), cy = Math.cos((view.yaw * Math.PI) / 180), LL = V3.norm([-0.5 + 0.95 * Math.max(0, sy), -0.64, 0.6 + 0.15 * Math.abs(sy) - 0.2 * Math.max(0, -cy)]), side = V3.norm([LL[0], LL[1], 0]);
      for (const q of list) {
        const w = q.w || 4, up = c.hat === 'headband' ? 0 : q.up || 0, S = []; let s = 0; const P0 = q.pts, V = P0.map(view.to);
        for (let k = 0; k < V.length - 1; k++) { const a = V[k], b = V[k + 1], A1 = P0[k], B1 = P0[k + 1], l3 = len3(sub3(B1, A1)), l2 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-3, n = Math.max(1, Math.ceil(l3 / 0.4)); for (let u = 0; u < n; u++) { const t = u / n; S.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, s: s + l3 * t, tx: (b[0] - a[0]) / l2, ty: (b[1] - a[1]) / l2, m: lerp3(A1, B1, t) }); } s += l3; }
        if (q.wave) s = coilUp(S, s || 1, q.wave);
        const L = s || 1, root = q.root == null ? 0.7 : q.root, tip = q.tip == null ? 0.9 : q.tip, near = new Map();
        for (const e of S) {
          e.t = e.s / L; e.w = Math.max(tip, w * (root + (1 - root) * smooth(0, 0.3, e.t)) * (1 - smooth(q.taper == null ? 0.45 : q.taper, 1.02, e.t) * (1 - tip / w)));
          // (under a hat or a hood: only what's below its edge)
          const mx = e.m[0], mz = e.m[2] - c.hz, my = e.m[1] - c.hy; e.cut = c.capRim ? my < c.capRim(Math.atan2(mx, mz)) + 0.5 : c.cap ? my < -45.5 : false;
          const N = V3.norm([mx, (Math.min(my, -42.5) + 44.5) * 0.85, mz]), nv = view.to(N); e.I = nv[0] * LL[0] + nv[1] * LL[1] + nv[2] * LL[2]; e.nz = nv[2];
          const R = Math.ceil(e.w / 2 + 1.2), X0 = Math.floor(e.x + A.AX), Y0 = Math.floor(e.y + A.AY);
          for (let Y = Y0 - R; Y <= Y0 + R; Y++) for (let X = X0 - R; X <= X0 + R; X++) { const dx = X + 0.5 - A.AX - e.x, dy = Y + 0.5 - A.AY - e.y, d = Math.hypot(dx, dy) - e.w / 2; if (d > 0.95) continue; const k = key(X, Y), g = near.get(k); if (!g || d < g.d - 0.05) near.set(k, { d, e, X, Y, dx, dy }); }
        }
        for (const [k, g] of near) {
          const { d, e, X, Y } = g; if (e.cut) continue;
          if (o.crown && Y + 1 - A.AY - c.hy < topOf(o, X, view.yaw)) continue; // (a smooth crown: nothing pokes out of the top)
          // which side of the lock this is: + toward the light
          const px0 = -e.ty, py0 = e.tx, off = g.dx * px0 + g.dy * py0, sg = px0 * side[0] + py0 * side[1] >= 0 ? 1 : -1, u = (off * sg) / Math.max(0.8, e.w / 2);
          if (q.wave) {
            if (banded(c, Y + 0.5 - A.AY - c.hy)) continue;
            // a dark pocket on the inside of every bend; the rest is a round ribbon lit from the upper left
            const kk = g.dx * e.kx + g.dy * e.ky;
            if (d > 0) { if (kk < -0.45 || (g.dx * side[0] + g.dy * side[1] < -0.6 && e.t > 0.12)) lines.push([X, Y, e.z + up - 0.05, 14]); continue; }
            const v = (g.dx * side[0] + g.dy * side[1]) / Math.max(0.9, e.w / 2); const gl = e.kx * side[0] + e.ky * side[1] > 0.55 && v > -0.35 && e.I > 0; // (the bends toward the light shine)
            let t = (e.I > 0.45 ? 1 : e.I > -0.25 ? 2 : 3) + (v > 0.3 || gl ? -1 : v < -0.5 ? 1 : 0) + (q.dim || 0);
            t = Math.round(Math.max(e.I > 0.1 ? 0 : 1, Math.min(4, t))); const z = e.z + up + 0.4 - 0.25 * Math.abs(v), p = px.get(k); if (!p || z > p[2]) px.set(k, [X, Y, z, t]); continue;
          }
          if (d > 0) { if (e.t > (q.bare || 0.1) && u < (e.t > 0.86 ? 0.5 : 0.15)) lines.push([X, Y, e.z + up - 0.2, 14]); continue; }
          let t = e.I > 0.58 ? 1 : e.I > -0.22 ? 2 : 3;
          if (e.w > 1.6) { if (u > 0.3) t--; else if (u < -0.42) t++; }
          const sh = q.shine || o.shine; if (sh && e.t > sh[0] && e.t < sh[1] && u > -0.45 && e.I > -0.05) t--;
          t = Math.max(e.I > 0.35 || q.dim < 0 ? 0 : 1, Math.min(4, t + (q.dim || 0)));
          const z = e.z + up + 0.4 - 0.25 * Math.abs(u), p = px.get(k); if (!p || z > p[2]) px.set(k, [X, Y, z, t]);
        }
      }
      for (const l of lines) { const p = px.get(key(l[0], l[1])); if (p && p[2] < l[2]) px.set(key(l[0], l[1]), [l[0], l[1], l[2], l[3] - 10]); }
      return [...px.values(), ...lines];
    } });
  }
  // a spot on (or off) a head of hair: angle, height, how far out from the skull; sy lifts the crown
  // (a headband holds it down where it goes round; under a hat it lies flatter)
  const spot = (c, sy) => (a, y, off = 0) => { const ph = a / DEG, r = dome(ph, y, sy) + (c.hat === 'headband' ? (y > -50.5 && y < -44.6 ? Math.min(off, 0.3) : off * 0.8) : c.capRim ? Math.min(off, 1.3) : off); return [Math.sin(ph) * r, y + c.hy, Math.cos(ph) * r + c.hz]; };
  // hair clipped close, fading to skin: rows from dark stubble to nothing between two heights
  const clipped = (prims, c, o) => prims.push(A.loft(-50 + c.hy, -36.6 + c.hy, (y) => { const yl = y - c.hy; return { cx: 0, cz: c.hz, R: 12, r: (ph) => { const a = ph * DEG, aa = Math.abs(a); if (!o.on(a, yl) || (c.capRim && yl < c.capRim(ph) + 0.35)) return 0; return A.headR(ph, yl) + (o.off || 0.16); } }; }, P.HEAD, 'hair', { tex: (m, ctx) => {
    const a = Math.atan2(m[0], m[2] - ctx.J.lean * 1.2) * DEG, yl = m[1] - ctx.J.hy, k = o.k(a, yl), dith = (Math.floor(m[1] + 200) + Math.floor((a + 360) / 9)) % 2 === 0;
    return k < 0.36 ? 'stub' : k < 0.5 ? (dith ? 'stub' : 'fade') : k < 0.8 ? 'fade' : 'skin';
  } }));

  // MIDDLE PART (refs: curtains). It lifts off the parting, sweeps out over the temples and falls past the eyes on each
  // side, the ends flicking out at the ears; layered at the back, tapering into the neck.
  F.HAIRS.curtains = {
    capScale: 1.03, bandR: 1.7, crownY: -55.2, band: -47.0,
    build(prims, c) {
      const at = spot(c, 1.24), low = (aa) => (aa < 7 ? -50.4 : aa < 70 ? -50.4 + 8.8 * smooth(5, 64, aa) : aa < 112 ? -41.0 : -41.0 + 2.8 * smooth(112, 150, aa));
      shell(prims, c, { sy: 1.2, th: (aa, yl) => 0.3 - 0.3 * smooth(-42, -38.4, yl), cover: (a, yl) => yl < low(Math.abs(a)), tex: (m, ctx) => (Math.abs(m[0]) < 1.0 && m[2] > -2 ? 3 : 1) });
      const F0 = [], B0 = [], add = (to, pts, q) => to.push({ pts: smoothLine(pts, 0.9), ...q });
      for (const d of [-1, 1]) {
        const j = d < 0 ? 0 : 0.5;
        // over the forehead: up off the parting, out, and down past the eye
        add(F0, [at(d * 14, -50.6, 0.6), at(d * 26, -51.0, 1.5), at(d * 43, -47.8, 1.8), at(d * 58, -43.6 + j * 0.5, 1.5), at(d * 68, -40.4 + j, 2.1)], { w: 4.0, root: 0.45, up: 0.7, shine: [0.26, 0.42] });
        add(F0, [at(d * 24, -52.7, 0.5), at(d * 42, -52.2, 1.5), at(d * 65, -47.6, 1.6), at(d * 80, -42.6, 1.1), at(d * 86, -39.4 - j, 2.0)], { w: 4.6, root: 0.5, up: 0.3, shine: [0.3, 0.46] });
        // over the ear
        add(B0, [at(d * 58, -52.9, 0.2), at(d * 84, -50.8, 1.0), at(d * 98, -46.4, 1.0), at(d * 103, -41.8, 0.8), at(d * 109, -39.0 + j, 1.7)], { w: 4.8, up: 0.2, shine: [0.34, 0.5] });
        // the back, in layers
        add(B0, [at(d * 112, -52.4, 0.2), at(d * 124, -49.8, 0.9), at(d * 127, -45.2, 0.8), at(d * 129, -41.4, 0.7), at(d * 123, -38.2, 1.4)], { w: 4.8, up: 0.3, shine: [0.3, 0.46] });
        add(B0, [at(d * 146, -52.2, 0.2), at(d * 150, -49.2, 0.8), at(d * 151, -44.6, 0.8), at(d * 154, -40.8, 0.6), at(d * 147, -37.6 + j, 1.1)], { w: 4.8, up: 0.5, shine: [0.3, 0.46] });
      }
      add(B0, [at(178, -52.2, 0.2), at(174, -49.0, 0.8), at(176, -44.2, 0.8), at(173, -40.4, 0.7), at(178, -37.2, 1.0)], { w: 4.8, up: 0.8, shine: [0.3, 0.46] });
      locks(prims, c, B0, { crown: -53.4 }); locks(prims, c, F0, { front: true, crown: -53.4 });
    },
  };

  // MESSY FRINGE: a big choppy top thrown forward, tips poking out over the brows, over a clean taper round the ears and neck
  F.HAIRS.fringe = {
    capScale: 1.04, bandR: 1.7, crownY: -57.2, band: -47.0,
    build(prims, c) {
      const at = spot(c, 1.36), edge = (aa) => (aa < 40 ? -48.2 : -48.2 + 3.4 * smooth(40, 130, aa)), low = (aa) => temple(aa, -46.6, -41.6, -38.3);
      shell(prims, c, { sy: 1.3, th: () => 0.9, cover: (a, yl) => yl < edge(Math.abs(a)) - 0.4, tex: () => 1 });
      clipped(prims, c, { on: (a, yl) => Math.abs(a) > 44 && yl > edge(Math.abs(a)) - 1.0 && yl < low(Math.abs(a)), k: (a, yl) => (yl - edge(Math.abs(a)) + 0.2) / Math.max(2, low(Math.abs(a)) - edge(Math.abs(a))) });
      const F0 = [], B0 = [], add = (to, pts, q) => to.push({ pts: smoothLine(pts, 0.9), ...q });
      // the fringe: chunks thrown forward and a little to one side, long ones and short ones, forehead showing in between
      for (const [a0, a1, y1, off, w] of [[-38, -60, -43.2, 2.5, 3.8], [-26, -43, -44.9, 2.4, 3.4], [-12, -26, -44.0, 2.8, 3.8], [1, -10, -45.3, 2.7, 3.2], [13, 7, -44.0, 2.9, 3.8], [24, 24, -45.4, 2.6, 3.2], [36, 46, -44.1, 2.5, 3.8]]) add(F0, [at(a0 * 0.6, -53.8, 0.5), at(a0 * 0.9, -51.6, 1.9), at((a0 + a1) / 2, -48.4, 2.4), at(a1, y1, off)], { w, root: 0.8, taper: 0.36, tip: 0.7, up: 0.8 + (w > 3.5 ? 0.5 : 0), shine: [0.22, 0.42] });
      // the sides and back of the top: shorter chunks, sticking out over the taper
      for (const [a, da, y1, off, w] of [[-66, -9, -44.2, 2.6, 4.2], [-92, -8, -44.6, 2.5, 4.4], [-118, -7, -43.8, 2.3, 4.6], [-146, 6, -43.4, 2.1, 4.6], [-172, -6, -42.8, 2.0, 4.6], [160, 7, -43.6, 2.1, 4.6], [134, -7, -43.2, 2.2, 4.6], [108, 8, -44.4, 2.4, 4.4], [82, 9, -44.0, 2.6, 4.4], [60, 8, -44.5, 2.6, 4.0]]) add(B0, [at(a, -53.2, 0.4), at(a + da * 0.3, -50.8, 1.5), at(a + da * 0.6, -47.6, 1.9), at(a + da, y1, off)], { w, root: 0.8, taper: 0.5, up: 0.3, shine: [0.28, 0.48] });
      // a few pieces on the crown that won't lie down
      for (const [a, da, y0, y1, off] of [[-40, -24, -54.0, -53.6, 2.6], [30, 26, -54.2, -53.8, 2.7], [-130, -22, -53.8, -52.8, 2.4], [120, 24, -53.8, -53.0, 2.5]]) add(B0, [at(a, y0, 0), at(a + da * 0.5, y0 - 0.2, 1.3), at(a + da, y1, off)], { w: 3.4, root: 0.9, taper: 0.2, up: 0.2 });
      locks(prims, c, B0); locks(prims, c, F0, { front: true });
    },
  };

  // FLOW: pushed back off the forehead with some height, swept over the ears, the ends turning up at the collar
  F.HAIRS.flow = {
    capScale: 1.04, bandR: 1.7, crownY: -56.8, band: -47.4,
    build(prims, c) {
      const { onBody } = hanger(c), at = spot(c, 1.32), low = (aa) => (aa < 34 ? -48.6 : aa < 78 ? -48.6 + 6.0 * smooth(34, 78, aa) : aa < 104 ? -42.6 : -42.6 + 5.6 * smooth(104, 128, aa));
      shell(prims, c, { sy: 1.26, th: (aa, yl) => 0.5, cover: (a, yl) => yl < low(Math.abs(a)), tex: () => 1 });
      under(prims, c, 104, -35.6, 0.5);
      const F0 = [], B0 = [], add = (to, pts, q) => to.push({ pts: smoothLine(pts, 0.9), ...q });
      // up and back from the hairline, off a loose parting to one side
      const P0 = 16;
      for (const [a0, a1, a2, a3, y3, w] of [[2, -26, -66, -98, -40.4, 4.4], [-14, -44, -78, -108, -38.4, 4.4], [-34, -60, -90, -118, -36.6, 4.4], [30, 52, 82, 106, -38.8, 4.2], [46, 66, 92, 116, -36.8, 4.2]]) add(F0, [at(a0, -48.6, 0.5), at((a0 + a1) / 2, -51.8, 2.0), at(a1, -51.4, 1.9), at(a2, -47.6, 1.6), at(a3 * 0.97, -43.2, 1.3), at(a3, y3, 1.7)], { w, root: 0.6, taper: 0.6, up: 0.6, shine: [0.22, 0.36] });
      add(F0, [at(P0 + 3, -49.2, 0.4), at(20, -52.4, 1.7), at(40, -52.6, 1.5), at(74, -49.4, 1.5), at(100, -44.4, 1.3), at(110, -40.4, 1.5)], { w: 4.4, root: 0.6, taper: 0.6, up: 0.3, shine: [0.24, 0.38] });
      // the length behind: waves to the collar, each end kicking out
      for (const [a, x, y1, out] of [[-116, -9.2, -34.4, -1.8], [-138, -6.6, -33.2, -1.0], [-160, -3.4, -32.8, -0.7], [180, 0.4, -32.4, 0.6], [158, 3.8, -33.0, 0.7], [136, 6.8, -33.4, 1.0], [114, 9.2, -34.6, 1.8]]) { const z = Math.cos(a / DEG) * 9.4; add(B0, [at(a, -52.4, 0.3), at(a, -48.4, 1.2), at(a * 0.985, -43.6, 1.5), [x * 1.02, -38.8 + c.hy, z - 0.8 + c.hz], [x, -35.6 + c.hy, z - 0.4 + c.hz], [x + out, y1 + c.hy, z - 1.9 + c.hz]], { w: 4.6, root: 0.8, taper: 0.62, up: 0.3, shine: [0.2, 0.32] }); }
      locks(prims, c, B0, { crown: -55.4 }); locks(prims, c, F0, { front: true, crown: -56.4 });
    },
  };

  // SIDE PART: a sharp parting, combed up and over to the other side with some height and a shine on it, short tapered sides
  F.HAIRS.sidepart = {
    capScale: 1.03, bandR: 1.6, crownY: -56.6, band: -47.2,
    build(prims, c) {
      const at = spot(c, 1.24), PA = 36, low = (aa) => temple(aa, -47.0, -41.4, -38.2), end = (aa) => temple(aa, -47.6, -44.6, -42.4);
      // short all round, tapering to skin; the parting itself is a line of scalp
      shell(prims, c, { sy: 1.16, th: () => 0.4, cover: (a, yl) => yl < end(Math.abs(a)) && !(Math.abs(Math.sin(a / DEG) * dome(a / DEG, yl, 1.16) - 4.7 - 0.16 * (yl + 47)) < 0.9 && Math.abs(a) < 80 && yl > -52.4), tex: () => 1 });
      clipped(prims, c, { on: (a, yl) => Math.abs(a) > 42 && yl > end(Math.abs(a)) - 0.5 && yl < low(Math.abs(a)), k: (a, yl) => (yl - end(Math.abs(a)) + 0.4) / Math.max(2, low(Math.abs(a)) - end(Math.abs(a))) });
      const F0 = [], B0 = [], add = (to, pts, q) => to.push({ pts: smoothLine(pts, 0.9), root: 0.8, taper: 0.62, ...q });
      // the big sweep: off the parting, up over the forehead and across, lying down neatly at the other temple
      add(F0, [at(19, -48.6, 0.5), at(12, -51.0, 2.5), at(-8, -51.4, 3.0), at(-34, -49.0, 2.2), at(-62, -46.0, 0.9)], { w: 3.8, bare: 0.24, up: 1.0, shine: [0.22, 0.5] });
      add(F0, [at(18, -51.2, 0.5), at(6, -53.6, 1.9), at(-26, -52.6, 2.1), at(-56, -49.2, 1.3), at(-80, -45.8, 0.7)], { w: 4.0, bare: 0.24, up: 0.7, shine: [0.24, 0.48] });
      add(B0, [at(14, -53.4, 0.3), at(-30, -54.4, 0.9), at(-68, -52.2, 1.1), at(-92, -48.6, 0.8), at(-104, -45.0, 0.5)], { w: 4.4, up: 0.5, shine: [0.36, 0.56] });
      add(B0, [at(-100, -53.4, 0.2), at(-118, -51.8, 0.7), at(-126, -48.4, 0.7), at(-130, -44.6, 0.4)], { w: 4.6, up: 0.4, shine: [0.2, 0.42] });
      for (const [a, da] of [[-152, -2], [-178, 0], [156, 2], [130, 1]]) add(B0, [at(a, -52.6, 0.2), at(a + da, -50.4, 0.7), at(a + da * 2, -46.6, 0.6), at(a + da * 2, -42.8, 0.3)], { w: 4.6, up: 0.4, shine: [0.2, 0.4] });
      // the short side, brushed down and back from the parting
      add(F0, [at(PA + 22, -51.0, 0.3), at(PA + 24, -49.2, 0.4), at(PA + 30, -46.8, 0.4), at(PA + 34, -44.8, 0.3)], { w: 3.4, bare: 0.3, dim: -1, up: 0.3, shine: [0.16, 0.42] });
      add(B0, [at(74, -52.2, 0.2), at(82, -50.0, 0.5), at(90, -47.0, 0.4), at(96, -44.4, 0.3)], { w: 4.4, dim: -1, up: 0.3, shine: [0.2, 0.42] });
      add(B0, [at(98, -52.6, 0.2), at(108, -49.8, 0.7), at(114, -46.4, 0.6), at(118, -43.6, 0.4)], { w: 4.6, up: 0.3, shine: [0.2, 0.42] });
      locks(prims, c, B0, { crown: -55.0 }); locks(prims, c, F0, { front: true, crown: -55.2 });
    },
  };

  // MULLET: choppy and short on top, tight at the sides, and a long flicky back over the collar
  F.HAIRS.mullet = {
    capScale: 1.03, bandR: 1.7, crownY: -56.4, band: -47.0,
    build(prims, c) {
      const { onBody } = hanger(c), at = spot(c, 1.32), edge = (aa) => (aa < 52 ? -47.0 : aa < 104 ? -47.0 + 0.8 * smooth(52, 80, aa) : -46.2 + 9 * smooth(104, 124, aa)), low = (aa) => temple(aa, -46.6, -41.4, -38.2);
      shell(prims, c, { sy: 1.26, th: () => 0.6, cover: (a, yl) => yl < Math.min(edge(Math.abs(a)), -38.4), tex: () => 1 });
      clipped(prims, c, { on: (a, yl) => Math.abs(a) > 44 && Math.abs(a) < 118 && yl > edge(Math.abs(a)) - 1.0 && yl < low(Math.abs(a)) - 0.8, k: (a, yl) => 0.1 + (yl - edge(Math.min(100, Math.abs(a)))) / Math.max(2.4, low(Math.abs(a)) - edge(Math.min(100, Math.abs(a)))) * 0.9 });
      under(prims, c, 112, -34.6, 0.4);
      const F0 = [], B0 = [], add = (to, pts, q) => to.push({ pts: smoothLine(pts, 0.9), ...q });
      for (const [a0, a1, y1, off, w] of [[-32, -46, -45.4, 1.9, 3.6], [-15, -24, -44.9, 2.2, 3.6], [1, -3, -45.8, 2.3, 3.4], [15, 20, -45.1, 2.2, 3.6], [31, 42, -45.6, 1.9, 3.6]]) add(F0, [at(a0 * 0.7, -53.2, 0.5), at(a0 * 0.95, -51.0, 1.5), at((a0 + a1) / 2, -48.4, 1.9), at(a1, y1, off)], { w, root: 0.8, taper: 0.5, up: 0.8, shine: [0.24, 0.44] });
      for (const [a, da, y1, off] of [[-64, -8, -46.0, 1.8], [-90, -9, -46.2, 1.7], [64, 8, -46.2, 1.8], [90, 9, -45.9, 1.7]]) add(B0, [at(a, -53.0, 0.3), at(a + da * 0.3, -50.8, 1.1), at(a + da * 0.6, -48.2, 1.3), at(a + da, y1, off)], { w: 4.2, root: 0.85, taper: 0.5, up: 0.3, shine: [0.28, 0.48] });
      // the business end
      for (const [a, x, y1, out, w] of [[-116, -8.6, -33.2, -2.0, 4.2], [-136, -6.6, -29.8, -1.3, 4.6], [-158, -3.6, -28.6, -0.8, 4.6], [180, 0.2, -27.8, 0.5, 4.8], [158, 3.8, -28.8, 0.8, 4.6], [136, 6.8, -30.0, 1.4, 4.6], [116, 8.6, -33.4, 2.0, 4.2]]) { const z = Math.cos(a / DEG) * 9.4, lo = y1 > -31.5; add(B0, [at(a, -52.6, 0.3), at(a, -48.6, 1.0), at(a * 0.99, -43.8, 1.1), [x, -38.8 + c.hy, z - 0.3 + c.hz], ...(lo ? [onBody(x * 0.98, -33.6, 1.4, true)] : []), lo ? onBody(x + out, y1, 1.8, true) : [x + out, y1 + c.hy, z - 1.0 + c.hz]], { w, root: 0.8, taper: 0.62, up: 0.4 + (lo ? 0.8 : 0), shine: [0.16, 0.28] }); }
      locks(prims, c, B0); locks(prims, c, F0, { front: true });
    },
  };


  // =========================================================== CURLS THAT GROW OUT OF THE SCALP
  // Low on top (a couple of pixels over the skull), dark where they root, and the volume comes from the curls opening out
  // as they fall.
  // Springs drawn by hand: one turn under another, row by row down the way each one hangs.
  const TURNS = {
    fat: ['.hhb.', 'hbbbk', 'kbbdk', '.kkk.', '..hhb', '.hbbb', '.kbbd', '..kk.'], // round, plump curls
    spring: ['.hbk.', '..hbk', '..hbk', '.hbk.', 'hbk..', 'hbk..'],               // a thin squiggle in the dark
    loose: ['.hb', '.hb', 'hb.', 'hb.'],                                            // one by itself, on the forehead
    curl: ['.hhb', 'hbbd', 'hbd.', '.bbd', '.hbd', 'hbd.'],                         // a plump one by itself
  };
  function springs(prims, c, list, o = {}) {
    const zc = o.front ? 10 : -10;
    prims.push({ t: 'stamp', late: 1, thin: true, part: P.HAIR, mat: 'hair', crisp: true, a: [0, -46 + c.hy, c.hz + zc], b: [0, -44 + c.hy, c.hz + zc], fit: list.flatMap((q) => q.pts.map((p) => [p[0], p[1], p[2], 1.6])), over: () => false, codes: LCODES, paint: (view) => {
      const px = new Map(), sy = Math.sin((view.yaw * Math.PI) / 180), cy = Math.cos((view.yaw * Math.PI) / 180), LL = V3.norm([-0.5 + 0.95 * Math.max(0, sy), -0.64, 0.6 + 0.15 * Math.abs(sy) - 0.2 * Math.max(0, -cy)]);
      for (const q of list) {
        const T = TURNS[q.t || o.t || 'spring'], w = Math.max(...T.map((r) => r.length)), V = q.pts.map(view.to), last = V.length - 1; let row = q.ph || 0, Yp = null, Xp = null;
        for (let i = 0; i < last; i++) { const across = Math.abs(V[i + 1][0] - V[i][0]) > Math.abs(V[i + 1][1] - V[i][1]) * 1.2; for (let u = 0; u < 1; u += 0.1) {
          const x = V[i][0] + (V[i + 1][0] - V[i][0]) * u, y = V[i][1] + (V[i + 1][1] - V[i][1]) * u, z = V[i][2] + (V[i + 1][2] - V[i][2]) * u, Y = Math.floor(y + A.AY), Xc = Math.floor(x + A.AX);
          // (over the crown it runs across the picture, so there the turns are laid column by column)
          if (across ? Xc === Xp : Yp !== null && Y <= Yp) continue; Yp = Y; Xp = Xc;
          const m = lerp3(q.pts[i], q.pts[i + 1], u), mx = m[0], mz = m[2] - c.hz, my = m[1] - c.hy, nv = view.to(V3.norm([mx, (Math.min(my, -42.5) + 44.5) * 0.85, mz])), I = nv[0] * LL[0] + nv[1] * LL[1] + nv[2] * LL[2];
          const line = T[row % T.length]; row++; const rim = c.capRim ? c.capRim(Math.atan2(mx, mz)) + 0.5 : c.cap ? -45.5 : -99; if (nv[2] < -0.95) continue;
          const B = Math.max(1, Math.min(3, (I > 0.46 ? 1 : I > -0.42 ? 2 : 3) + (q.dim || 0))), X0 = Math.round(x + A.AX - w / 2), Y0 = Math.round(y + A.AY - w / 2), end = (last - i - u) < 1.5;
          [...line].forEach((ch, k) => {
            if (ch === '.' || (end && ch === 'k')) return; const X = across ? Xc : q.m ? X0 + w - 1 - k : X0 + k, YY = across ? Y0 + k : Y, yl = YY + 0.5 - A.AY - c.hy; if (yl < rim || banded(c, yl) || (o.crown && yl < topOf(o, X, view.yaw))) return;
            const t = ch === 'h' ? B - 1 : ch === 'b' ? B : ch === 'd' ? Math.min(4, B + 1) : Math.min(4, B + 2), zz = z + 0.6 + (q.up || 0) - (ch === 'k' ? 0.5 : 0), key = YY * 512 + X, p = px.get(key); if (!p || zz > p[2]) px.set(key, [X, YY, zz, t]);
          });
        } }
      }
      return [...px.values()];
    } });
  }
  // a curl arching over the crown, so the top reads as curls too: from (x, z) across by (dx, dz), h above the rest
  const arch = (prims, c, to, x, z, dx, dz, h, d) => { const T = (u, y) => [x + dx * u, y + c.hy, z + dz * u + c.hz], held = c.hat === 'headband' ? 0.6 : 0; to.push({ pts: smoothLine([T(-0.1, -51.6), T(0.12, -52.7 - h * 0.6 + held), T(0.5, -53.2 - h + held), T(0.92, -52.4 - h * 0.4 + held)], 0.5), w: 2.7, root: 0.8, taper: 0.8, tip: 1.5, up: 1.6, wave: { amp: 0, P: 9, ph: 0, loop: { r: 1.2, turn: 2.4, d } } }); };

  // Loose, glossy curls, painted strand by strand: each one is a wavy ribbon that keeps to its place on the head, so the
  // pattern turns with it. Light sits on the bends that face it, the far side falls into shade, and a curl only darkens
  // what it lies on (never a black line round it).
  // list: { pts, w, P (length of a wave), amp, ph, up, dim, loop { r, turn, d } }
  function waves(prims, c, list, o = {}) {
    const zc = o.front ? 10 : -10;
    prims.push({ t: 'stamp', late: 1, thin: true, part: P.HAIR, mat: 'hair', crisp: true, a: [0, -46 + c.hy, c.hz + zc], b: [0, -44 + c.hy, c.hz + zc], fit: list.flatMap((q) => q.pts.map((p) => [p[0], p[1], p[2], (q.w || 3) / 2])), over: () => false, codes: LCODES, paint: (view) => {
      const px = new Map(), key = (X, Y) => (Y + 64) * 512 + X + 64, sy = Math.sin((view.yaw * Math.PI) / 180), cy = Math.cos((view.yaw * Math.PI) / 180);
      const LL = V3.norm([-0.5 + 0.95 * Math.max(0, sy), -0.64, 0.6 + 0.15 * Math.abs(sy) - 0.2 * Math.max(0, -cy)]), side = V3.norm([LL[0], LL[1], 0]), shade = [];
      for (const q of list) {
        const w = q.w || 3, P0 = q.pts, V = P0.map(view.to), S = []; let s = 0;
        for (let k = 0; k < V.length - 1; k++) { const a = V[k], b = V[k + 1], l3 = len3(sub3(P0[k + 1], P0[k])), l2 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-3, n = Math.max(1, Math.ceil(l3 / 0.35)); for (let u = 0; u < n; u++) { const t = u / n; S.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, s: s + l3 * t, tx: (b[0] - a[0]) / l2, ty: (b[1] - a[1]) / l2, m: lerp3(P0[k], P0[k + 1], t) }); } s += l3; }
        const L = coilUp(S, s || 1, { amp: q.amp == null ? 1 : q.amp, P: q.P || 7, ph: q.ph || 0, from: -0.3, m: q.m, loop: q.loop }) || 1, near = new Map();
        for (const e of S) {
          const t = Math.min(1, e.s / L), mx = e.m[0], mz = e.m[2] - c.hz, my = e.m[1] - c.hy; e.t = t;
          e.w = Math.max(1.3, w * (0.75 + 0.25 * smooth(0, 0.2, t)) * (1 - 0.5 * smooth(0.6, 1, t)));
          e.cut = c.capRim ? my < c.capRim(Math.atan2(mx, mz)) + 0.5 : c.cap ? my < -45.5 : false;
          const N = V3.norm([mx, (Math.min(my, -42.5) + 44.5) * 0.85, mz]), nv = view.to(N); e.I = nv[0] * LL[0] + nv[1] * LL[1] + nv[2] * LL[2]; if (nv[2] < -0.9 && !q.loop) e.cut = true;
          const R = Math.ceil(e.w / 2 + 1.2), X0 = Math.floor(e.x + A.AX), Y0 = Math.floor(e.y + A.AY);
          for (let Y = Y0 - R; Y <= Y0 + R; Y++) for (let X = X0 - R; X <= X0 + R; X++) { const dx = X + 0.5 - A.AX - e.x, dy = Y + 0.5 - A.AY - e.y, d = Math.hypot(dx, dy) - e.w / 2; if (d > 0.9) continue; const k = key(X, Y), g = near.get(k); if (!g || d < g.d - 0.05) near.set(k, { d, e, X, Y, dx, dy }); }
        }
        for (const [k, g] of near) {
          const { d, e, X, Y } = g, yl = Y + 0.5 - A.AY - c.hy; if (e.cut || banded(c, yl)) continue; if (o.top && yl < o.top(X + 0.5 - A.AX)) continue;
          const v = (g.dx * side[0] + g.dy * side[1]) / Math.max(0.8, e.w / 2);
          if (d > 0) { if (v < -0.5) shade.push([k, e.z + (q.up || 0) - 0.1]); continue; }
          // the bends that swing toward the light shine; the ones swinging away go dark
          const pd = -e.ty * side[0] + e.tx * side[1], turn = e.lp ? (e.kx * side[0] + e.ky * side[1]) : Math.abs(pd) < 0.25 ? 0 : (e.sw || 0) * Math.sign(pd);
          let t = (e.I > 0.6 ? 1 : e.I > -0.2 ? 2 : 3) + (turn > 0.35 && v > -0.4 ? -1 : turn < -0.4 && v < 0.4 ? 1 : 0) + (v < -0.6 ? 1 : 0) + (q.dim || 0);
          t = Math.max(e.I > 0.3 ? 0 : 1, Math.min(4, Math.round(t))); const z = e.z + (q.up || 0) + 0.4 - 0.2 * Math.abs(v), p = px.get(k); if (!p || z > p[2]) px.set(k, [X, Y, z, t]);
        }
      }
      const seen = new Set(); for (const [k, z] of shade) { const p = px.get(k); if (p && p[2] < z && !seen.has(k)) { seen.add(k); p[3] = Math.min(4, p[3] + 1); } }
      return [...px.values()];
    } });
  }
  // Flyaways: single curls that sprang loose, a pixel wide, drawn by hand. They stand on the edge of the hair as you see
  // it (only ever against what's behind the head) and slide along it as the head turns.
  // list: [angle round the head, how far up from level, which one]; `egg` is the shape of the hair: [half width, height
  // over the middle, half depth, y of the middle]
  const LOOSE = {
    // standing up off the top: over and round, a flick, a small bend
    a: ['.##.', '#..#', '#...', '#...'], b: ['##.', '..#', '..#', '.#.'], c: ['..#', '.#.', '.#.'], d: ['.##', '#..', '#..'],
    // out of the side (the right one; the left is its mirror): round and up, round and down, a flick
    r: ['..#.', '...#', '...#', '###.'], s: ['##..', '..#.', '..#.', '.#..'], t: ['..#', '##.'], u: ['##.', '..#'],
  };
  function strays(prims, c, list, egg) {
    const [ex, ey, ez, y0] = egg;
    prims.push({ t: 'stamp', late: 1, thin: true, fly: 1, part: P.HAIR, mat: 'hair', crisp: true, a: [0, -46 + c.hy, c.hz - 10], b: [0, -44 + c.hy, c.hz - 10], over: () => false, codes: LCODES, paint: (view) => {
      const out = [], hx = view.to([0, 0, c.hz])[0];
      for (const [a, e, k, m] of list) {
        const ph = a / DEG, u = e / DEG, up = e > 44, v = view.to([Math.sin(ph) * Math.cos(u) * ex, 0, Math.cos(ph) * Math.cos(u) * ez]), art = LOOSE[k], w = Math.max(...art.map((r) => r.length)), h = art.length;
        const y = up ? -ey * Math.sqrt(Math.max(0, 1 - (v[0] / ex) ** 2)) : -Math.sin(u) * ey, left = v[0] < 0; if (!up && Math.abs(v[0]) < ex * 0.66) continue;
        const X = Math.round(hx + v[0] + A.AX - 0.5), Y = Math.round(y0 + y + c.hy + A.AY - 0.5), flip = up ? !!m !== left : left;
        art.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '#') return; const i2 = flip ? w - 1 - i : i; out.push(up ? [X + i2 - (flip ? w - 1 : 0), Y - h + 1 + j, -30, 4] : [left ? X - w + 1 + i2 : X + i2, Y - h + 1 + j, -30, 4]); }));
        for (let i = 1; i < 4; i++) out.push(up ? [X, Y + i, -30, 4] : [X + (left ? i : -i), Y, -30, 4]);
      }
      return out;
    } });
  }

  // SWEPT CURLS (ref photo: loose glossy curls, short: they barely pass the ears. Off the middle of the forehead and over to
  // both sides, one curl dropping to each brow, fullest at the temples, with loose ends flying off the top and sides)
  // (loose ends: angle round the head, how far up from level, which way it curls, length)
  const STRAY = [[-90, 10, 'r'], [-104, -18, 's'], [90, 18, 's'], [82, -12, 'r'], [146, 10, 'u'], [178, 26, 'r'], [-146, -4, 't'], [16, 30, 'u'], [-58, 52, 'a'], [66, 56, 'd'], [-150, 58, 'b'], [150, 66, 'c', 1], [-10, 78, 'd']];
  F.HAIRS.swept = {
    capScale: 1.03, bandR: 1.5, crownY: -54.6, band: -47.2,
    build(prims, c) {
      const at = spot(c, 1.18), S = [], F0 = [], U = [], hood = c.capRim || c.cap;
      const low = (aa) => (aa < 22 ? -48.6 : aa < 60 ? -48.6 + 3.4 * smooth(24, 58, aa) : aa < 100 ? -45.2 + 2.6 * smooth(60, 84, aa) : -42.6 + 2.8 * smooth(100, 135, aa));
      shell(prims, c, { sy: 1.12, crisp: true, flatten: 0.6, th: (aa, yl) => 0.3 + 0.6 * smooth(50, 90, aa) * smooth(-39.5, -44, yl), cover: (a, yl) => yl < low(Math.abs(a)), tex: () => 2 });
      const add = (to, P0, q = {}) => to.push({ pts: smoothLine(P0.map((p) => at(...p)), 0.6), ...q });
      for (const d of [-1, 1]) {
        const j = d < 0 ? 0 : 0.6, h = d < 0 ? 0 : 0.5;
        // underneath: to the bottom of the ear, and into the nape
        [[74, -41.8], [97, -40.6], [121, -40.0], [145, -39.4], [169, -39.2]].forEach(([a, y], k) => add(U, [[d * a, -47, 1.0], [d * (a + 1), -44.6, 1.3], [d * (a + 1), -42.6, 1.2], [d * a, y + j * 0.5, 0.9]], { w: 3.4, P: 6, amp: 1.1, ph: 0.35 * k + h, up: 0.1 * k, dim: 1, loop: k % 2 ? null : { r: 1.1, turn: 2.6, d: -d } }));
        // over it, from the crown
        [[66, -45.0], [89, -43.6], [112, -44.4], [135, -43.2], [158, -44.0]].forEach(([a, y], k) => add(S, [[d * a * 0.95, -53.0, 0.2], [d * a * 0.98, -51.8, 0.9], [d * a, -48.8, 1.4], [d * (a + 3), y + j * 0.5, 1.6]], { w: 3.2, P: 7.4, amp: 1.5, ph: 0.3 * k + h, up: k % 2 ? 0.8 : 1.6, loop: { r: 1.3, turn: 3, d: k % 2 ? d : -d } }));
      }
      add(S, [[180, -53.0, 0.2], [180, -51.8, 0.9], [181, -48.8, 1.4], [182, -44.6, 1.6]], { w: 3.2, P: 7.4, amp: 1.5, ph: 0.8, up: 1.2, loop: { r: 1.3, turn: 3, d: 1 } });
      // over the crown, so it's round and curls all the way up
      if (!hood && c.hat !== 'headband') for (const [x, z, dx, dz, h, ph] of [[-5.6, -2.6, 5.4, 1.4, 0.4, 0], [-0.8, 2.6, 5.2, -1.6, 0.8, 0.4], [2.4, -4.2, 4.6, 2.4, 0.2, 0.7], [-6.4, 2.4, 4.8, 1.2, 0, 0.2]]) S.push({ pts: smoothLine([[x, -52.0 + c.hy, z + c.hz], [x + dx * 0.4, -53.4 - h + c.hy, z + dz * 0.4 + c.hz], [x + dx, -53.0 - h + c.hy, z + dz + c.hz], [x + dx * 1.5, -51.4 + c.hy, z + dz * 1.5 + c.hz]], 0.5), w: 3.2, P: 7, amp: 0.8, ph, up: 1 });
      waves(prims, c, U); waves(prims, c, S);
      // the front: up off the hairline and over to each side, an end winding in above each brow
      add(F0, [[-20, -52.6, 0.8], [-40, -52.0, 1.3], [-60, -49.6, 1.6], [-70, -46.4, 1.6]], { w: 3.6, P: 6.4, amp: 1.2, ph: 0.4, up: 1.4, loop: { r: 1.3, turn: 3, d: -1 } });
      add(F0, [[22, -52.6, 0.8], [42, -51.8, 1.3], [61, -49.4, 1.6], [70, -46.0, 1.6]], { w: 3.6, P: 6.4, amp: 1.2, ph: 0.9, up: 1.4, loop: { r: 1.3, turn: 3, d: 1 } });
      add(F0, [[-2, -48.8, 0.4], [-7, -50.8, 1.3], [-20, -51.4, 1.9], [-33, -49.6, 1.7], [-41, -47.0, 1.5]], { w: 3.4, P: 7, amp: 0.5, ph: 0.1, up: 2.2, loop: { r: 1.4, turn: 4.4, d: -1 } });
      add(F0, [[6, -48.8, 0.4], [12, -50.8, 1.3], [24, -51.2, 1.9], [36, -49.4, 1.7], [42, -47.4, 1.5]], { w: 3.2, P: 7, amp: 0.5, ph: 0.6, up: 2.1, loop: { r: 1.3, turn: 4.2, d: 1 } });
      waves(prims, c, F0, { front: true });
      if (!hood) strays(prims, c, STRAY, [13.4, 10.1, 12.2, -45.6]);
    },
  };

  // RINGLETS (ref photo: black springy ringlets, flat to the scalp on top, falling straight from the crown and getting
  // wider all the way down to the jaw, a few hanging over the forehead with skin between them)
  // CURLY: the same way of growing, shorter and rounder, in plump curls
  const springHead = (o) => ({
    capScale: 1.05, bandR: 1.7, crownY: -54.4, band: -47.0,
    build(prims, c) {
      const fem = c.cfg && c.cfg.gender === 'f', pushed = c.hat === 'headband', B0 = [], S0 = [], F0 = [], F1 = [], vol = o.vol;
      // (past the jaw they hang straight down from where they were; under a hat or a band they lie flat)
      const at = (a, y, off) => { const ph = a / DEG, r = dome(ph, Math.min(y, -41), 1.16) + (c.capRim && y < c.capRim(ph) + 2 ? Math.min(off, 1.3) : pushed && y < -44.6 ? Math.min(off, y > -50.5 ? 0.4 : off) : off); return [Math.sin(ph) * r, y + c.hy, Math.cos(ph) * r + c.hz]; };
      // the scalp under it, dark: what you see between them
      const low = (aa) => (aa < 30 ? -47.6 : aa < 78 ? -47.6 + 2.6 * smooth(40, 74, aa) : aa < 94 ? -45 + (o.y1 + 48) * smooth(78, 94, aa) : o.y1 + 3);
      shell(prims, c, { sy: 1.1, crisp: true, flatten: 0.5, th: (aa, yl) => 0.3 + smooth(74, 96, aa) * Math.max(0, vol(yl) - 1.8) * (c.hat === 'headband' && yl < -45.6 ? 0 : 1), cover: (a, yl) => yl < Math.min(-37.6, low(Math.abs(a))), tex: () => 4 });
      if (o.under) under(prims, c, 96, o.under, 1.2);
      const spring = (to, a, y1, k, q = {}) => to.push({ pts: smoothLine([0, 0.15, 0.32, 0.5, 0.68, 0.84, 1].map((u) => { const y = -52.6 + (y1 + 52.6) * u; return at(a + (q.da || 0) * u * u, y, u ? vol(y) * (q.v || 1) : 0.2); }), 0.5), up: q.up || 0, dim: q.dim || 0, t: q.t, m: k % 2, ph: Math.floor(hash(k, 3, 41) * 8) });
      for (let k = 0; k < o.n; k++) for (const d of [-1, 1]) {
        const a = 69 + ((k + 0.5) / o.n) * 111, h = hash(k, 7, d > 0 ? 5 : 9), lo = k % 2 === 0;
        spring(lo ? B0 : S0, d * a, (a < 80 ? Math.min(-38.6, o.y1) : o.y1) - h * 1.6 + (lo ? 1.2 : -1.6), k * 2 + (d > 0 ? 1 : 0), { up: lo ? 0.2 : 1.1, dim: lo ? 1 : 0 });
      }
      // closer in, beside the face and behind the ears
      for (const d of [-1, 1]) for (const [a, v, dy] of [[84, 0.42, -0.6], [97, 0.3, 0.8], [108, 0.6, 0]]) spring(B0, d * a, o.y1 + dy - 0.6, a + d, { v, up: 0, dim: 1 });
      // lying forward from the crown to the hairline, and out of those the ones that hang over the forehead
      for (const a of [-50, -26, -8, 12, 24, 48]) if (pushed || Math.abs(a) < 40) spring(S0, a, -48.0, a + 53, { v: 0.6, up: 1.4, dim: a === 12 ? 1 : 0 });
      if (!pushed) o.front.forEach(([a, y1, da, q], k) => spring(F0, a, y1 - (fem ? 0.9 : 0), k + 70, { v: 0.6, da, up: 2.0, ...q }));
      if (!c.capRim && !c.cap) for (const [x, z, dx, dz, h, d] of [[-6.0, 2.6, 3.4, 0.6, -0.6, 1], [-1.6, 4.6, 3.6, -1.2, 0, 1], [3.6, 1.0, 3.4, 1.6, -0.5, 1], [-3.4, -3.6, 3.6, 1.0, -0.2, 1]]) arch(prims, c, F1, x, z, dx, dz, h, d);
      const t = { t: o.t }; springs(prims, c, B0, t); springs(prims, c, S0, t); locks(prims, c, F1, {}); springs(prims, c, F0, { front: true, ...t });
    },
  });
  F.HAIRS.ringlets = springHead({
    t: 'spring', n: 9, y1: -34.6, under: -34.4,
    vol: A.knots([[-54, 0.3], [-52, 1.1], [-50, 2.0], [-47, 3.2], [-44, 4.4], [-41, 5.2], [-38, 5.4], [-35, 5.0], [-32, 4.4], [-29, 4.0]]),
    front: [[-54, -45.0, -6, { up: 1.6, v: 0.8 }], [54, -45.4, 6, { up: 1.6, v: 0.8 }], [-35, -43.8, -4, { t: 'loose' }], [-19, -45.2, -4, { t: 'loose' }], [-4, -44.2, -2, { t: 'loose' }], [16, -46.4, 2, { t: 'loose' }], [33, -44.0, 5, { t: 'loose' }]],
  });
  F.HAIRS.curly = springHead({
    t: 'fat', n: 8, y1: -38.2, under: -37.4,
    vol: A.knots([[-54, 0.5], [-52, 1.4], [-50, 2.4], [-47, 3.5], [-44, 4.2], [-41, 4.2], [-38, 3.4], [-35, 2.6]]),
    front: [[-54, -45.4, -6, { up: 1.6, v: 0.8 }], [54, -45.6, 6, { up: 1.6, v: 0.8 }], [-34, -45.0, -5, { t: 'curl' }], [-14, -46.0, -4, { t: 'curl' }], [9, -45.6, 3, { t: 'curl' }], [31, -45.2, 5, { t: 'curl' }]],
  });

  // =========================================================== FACIAL HAIR (guys only)
  // The part that grows on the jaw is a shell on the face, in the hair's own colour (or its own); the moustache is placed
  // by the mouth, pixel by pixel, so it moves with it.
  const FB = { B: 100, D: 101, L: 102 }; // the beard, thick stubble, light stubble
  const cheek = (aa) => (aa < 20 ? -39.4 : aa < 44 ? -39.4 + 1.3 * smooth(20, 38, aa) : aa < 64 ? -38.1 - 1.7 * smooth(44, 64, aa) : -39.8 - 6.2 * smooth(63, 70, aa)); // from the lip, dipping over the cheek, up into the sideburn
  const GROW = {
    stubble: { n: 'Stubble' }, mustache: { n: 'Mustache', lip: 1 }, goatee: { n: 'Goatee', lip: 1 }, full: { n: 'Full beard', lip: 1 },
  };
  F.BEARDS = {
    GROW, FB,
    of: (cfg) => (cfg.gender !== 'f' && GROW[cfg.beard] ? cfg.beard : null),
    palette(cfg, pal) {
      const k = F.BEARDS.of(cfg); if (!k) return;
      const col = cfg.beardColor || cfg.hairColor || '#2c1f1f', [h0, s0, l0] = A.rgb2hsl(A.hex2(col)), skin = pal[F.R.SKIN], hr = A.ramp(l0 < 0.15 ? F.hslHex(h0, s0 * 0.9, 0.15) : col), mix = (t) => { const o = {}; for (const q of ['spec', 'hi', 'base', 'sh', 'deep', 'line']) o[q] = A.mix(skin[q] || skin.hi, hr[q] || hr.hi, q === 'line' ? t * 0.6 : t); return o; };
      pal[FB.B] = hr; pal[FB.D] = mix(0.55); pal[FB.L] = mix(0.3);
    },
    build(prims, c) {
      const k = F.BEARDS.of(c.cfg); if (!k || k === 'mustache') return;
      const m0 = A.headNow().mouth, end = A.headNow().end, HR = A.headR, soft = k === 'stubble', dither = (m) => (Math.floor(m[0] + 90) + Math.floor(m[1] + 200)) % 2 === 0;
      // (from behind, only the cheek on the near side shows: nothing hanging under the jaw like a strap)
      const away = Math.abs((((c.yaw + 180) % 360) + 360) % 360 - 180), back = away > 118, far = away > 152;
      const jaw = -37.0 + m0, len = k === 'full' ? 1.4 : k === 'goatee' ? 0.9 : 0, bot = soft ? end - 0.1 : end + len;
      const on = (a, yl) => {
        const aa = Math.abs(a); if (aa > 99) return false; const y = yl - m0;
        if (k === 'goatee') return aa < 27 && y > -39.4 && (y > -37.2 ? aa < 27 - 3 * smooth(-36.4, -34.5, y) : aa > 14);
        return y > cheek(aa) && aa < (far ? 74 : 82 + (back ? 6 : 17) * smooth(-40.2, -38.4, yl));
      };
      prims.push(A.loft((soft ? -42.6 : -46) + c.hy, bot + c.hy, (y) => {
        const yl = y - c.hy; return { cx: 0, cz: c.hz, R: 12, r: (ph) => {
          const a = ph * DEG, aa = Math.abs(a); if (!on(a, yl) || (back && yl > end - 1.5) || (c.capRim && yl < c.capRim(ph) + 0.35)) return 0;
          if (soft) return HR(ph, yl) + 0.14;
          const th = (far ? 0.2 : k === 'full' ? 0.75 : 0.5) * smooth(cheek(aa) + m0 - 0.2, cheek(aa) + m0 + 1.6, yl) + 0.2;
          if (yl <= jaw) return HR(ph, yl) + th;
          // past the jaw it keeps the face's shape for a while, then rounds off under the chin
          const t = (yl - jaw) / (bot - jaw), r0 = HR(ph, jaw) + th; return Math.max(HR(ph, yl) + 0.2, r0 * Math.sqrt(Math.max(0, 1 - Math.pow(t, k === 'full' ? 3.2 : 2.4)))) * (k === 'full' ? 1 - 0.16 * t : 1);
        } };
      }, P.HEAD, 'hair', { beard: k, crisp: true, flatten: soft ? 1 : 0.5, tex: (m) => {
        const a = Math.atan2(m[0], m[2] - c.hz) * DEG, aa = Math.abs(a), yl = m[1] - c.hy, y = yl - m0;
        if (soft) { const chin = aa < 24 && y > -36.9, edge = y < cheek(aa) + 0.9 || aa > 84; return [edge && !dither(m) ? F.R.SKIN : chin || (aa < 22 && y < -38.4) ? FB.D : FB.L, 0]; }
        // softer where it starts on the cheek; a few strands in it, darker underneath
        const e = y - cheek(aa); if (k === 'full' && (e < 0.9 && aa > 24 && aa < 62)) return [dither(m) ? FB.D : FB.B, 0];
        if (k === 'full' && yl < -43.4) return [dither(m) || yl < -44.6 ? FB.D : FB.B, 0]; // (running up into the hair)
        const g = hash(Math.floor((a + 400) / 8), Math.floor((yl + 60) / 2.2), 5); return [FB.B, (g > 0.68 ? 1 : g < 0.36 ? -1 : 0) + (yl > bot - 0.9 ? 1 : 0)];
      } }));
    },
    // the moustache: a row over the lip, a pixel past the corners, its ends turning down
    lip(ctx, pal, put, mo) {
      const k = F.BEARDS.of(ctx.cfg); if (!k || !GROW[k].lip || !mo) return;
      const q = pal[FB.B], { cols, y, s9, up } = mo, w = cols.length, T = y - (up ? 2 : 1), L = cols[0] - (s9 < -0.55 ? 0 : 1), Rr = cols[w - 1] + (s9 > 0.55 ? 0 : 1);
      for (let x = L; x <= Rr; x++) put(x, T, x === L || x <= L + Math.floor((Rr - L) * 0.4) ? q.base : x === Rr ? q.sh : (x - L) % 2 ? q.base : q.sh);
      if (s9 >= -0.55) put(L, T + 1, q.sh); if (s9 <= 0.55) put(Rr, T + 1, q.sh);
    },
  };

})();
