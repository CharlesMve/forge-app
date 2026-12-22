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
  // CURLY (refs: loose 3B/3C ringlets). Shrunk to avatar size the photos are a calm dark body with soft light on it,
  // and the coils show where the hair ends: an uneven outline, ringlets hanging over the forehead, separate springs at
  // the bottom. So the shape is designed (rounded on top, widest round the ears, falling to the jaw) and loose coiled
  // strands lie on it, flowing down from the crown, each drifting its own way; on the body they take its calm shading
  // (only the outside of each turn catches a soft light) so the inside stays quiet; their ends hang free, each a tube
  // whose centre winds in a helix that opens toward the end: separate little springs.
  const CRL = {
    RX: A.knots([[-57.2, 0], [-56.7, 4.8], [-55.7, 8.3], [-54.3, 10.9], [-52.3, 12.7], [-49.6, 13.9], [-46.4, 14.5], [-43.2, 14.4], [-40.4, 13.7], [-37.8, 12.7], [-35.6, 11.7], [-33.4, 10.9]]),
    RF: A.knots([[-57.2, 0], [-56.7, 4.3], [-55.7, 7.5], [-54.3, 9.8], [-52.3, 11.2], [-49.8, 11.9], [-47.4, 11.7], [-44, 11.6]]),
    RB: A.knots([[-57.2, 0], [-56.7, 4.8], [-55.7, 8.2], [-54.3, 10.7], [-52.3, 12.4], [-49.3, 13.3], [-45.6, 13.4], [-42, 12.8], [-38.6, 11.9], [-35.6, 11.0], [-33.1, 10.3]]),
  };
  F.HAIRS.curly = {
    capScale: 1.14, bandR: 1.9, crownY: -57.2,
    band: -47.0,
    build(prims, c) {
      const fem = c.cfg && c.cfg.gender === 'f', pushed = c.hat === 'headband';
      const brow = fem ? -45.1 : -43.75;
      const rimY = (ph) => (c.capRim ? c.capRim(ph) + 0.3 : -99);
      const trim = (ph, yl) => c.capRim && yl < c.capRim(ph) + 0.35;
      const calm = { soft: true, flatten: 0.3 };
      // the outside of the hair at (angle, height); in front, below the hairline, the fringe lies on the forehead;
      // at the temples it hangs beside the face
      const surf = (a, yl) => {
        const aa = Math.abs(a), ph = a / DEG, y = Math.max(yl, -56.4);
        const r = A.ell2(ph, CRL.RX(y), CRL.RF(Math.min(y, -44)), CRL.RB(y));
        if (aa < 38 && yl > -47.4) return A.headR(ph, yl) + 1.25;
        if (aa < 82 && yl > -45) return Math.max(Math.min(r, A.headR(ph, -44) + 2.6), A.headR(ph, -44) + 2.0);
        return r;
      };
      // where the body stops (the strands go on past it as free coils)
      const bodyEnd = (aa) => (aa < 38 ? -47.2 : aa < 82 ? -45.8 + 3.2 * smooth(64, 82, aa) : aa < 120 ? -42.6 : -41.6);
      prims.push(A.loft(-57.4 + c.hy, -38.6 + c.hy, (y) => {
        const yl = y - c.hy;
        return { cx: 0, cz: c.hz, R: 16, r: (ph) => { const a = ph * DEG, aa = Math.abs(a); if (trim(ph, yl) || yl > bodyEnd(aa)) return 0; return surf(a, yl) - 0.95 - 0.35 * smooth(-54, -56.4, yl) - 0.6 * smooth(bodyEnd(aa) - 2.5, bodyEnd(aa), yl); } };
      }, P.HAIR, 'hair', { tex: () => [F.RS.COIL, 1], ...calm }));
      // a lock: a corkscrew; bands winding round it (the turns of the ringlet), the crest of each turn catching light
      // and a crease between turns
      const coilTex = (sA, seg, Pc, ph0, A0, B0, e1, e2) => (m) => {
        const ab = [B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((m[0] - A0[0]) * ab[0] + (m[1] - A0[1]) * ab[1] + (m[2] - A0[2]) * ab[2]) / L2));
        const q = [m[0] - A0[0] - ab[0] * t, m[1] - A0[1] - ab[1] * t, m[2] - A0[2] - ab[2] * t];
        const th = Math.atan2(q[0] * e2[0] + q[1] * e2[1] + q[2] * e2[2], q[0] * e1[0] + q[1] * e1[1] + q[2] * e1[2]);
        const sv = sA + t * seg, v = sv / Pc + th / (2 * Math.PI) + ph0, f = v - Math.floor(v);
        return [F.RS.COIL, f < 0.1 ? 1 : 0];
      };
      // one strand from (a0, y0) down to y1 along the outside (depth in from it), drifting sideways by `drift` degrees
      const strand = (id, a0, y0, y1, depth, drift, out = 0) => {
        // under a hat the strand comes out from under the brim (if there's enough of it left to hang)
        const ph0r = a0 / DEG; if (c.capRim) { const ry = Math.max(rimY(ph0r), rimY((a0 + drift) / DEG)) + 0.5; if (y0 < ry) y0 = ry; if (y1 - y0 < 2.2) return; }
        if (pushed && Math.abs(a0) < 40 && y1 > -47.6) y1 = -47.6;
        if (y1 < y0 + 1.5) return;
        const h1 = hash(id, 1, 51), h2 = hash(id, 2, 52), h3 = hash(id, 3, 53);
        // the strand as seen: from where it comes out from under the others, down the outside of the hair (its root
        // is under the body); the last stretch flares out a little
        const n = 10, pts = [];
        for (let j = 0; j <= n; j++) {
          const u = j / n, y = y0 + (y1 - y0) * u, a = a0 + drift * u * u, ph = a / DEG;
          const r = Math.max(0.6, surf(a, y) - depth) + 0.55 * smooth(0.7, 1, u) * (depth < 0.5 ? 1 : 0.4) + out * Math.sin(Math.PI * Math.min(1, u * 1.15));
          pts.push([Math.sin(ph) * r, y + c.hy, Math.cos(ph) * r + c.hz]);
        }
        const Pc = 4.6 + 1.0 * h3, phs = h1, rad = 1.0 + 0.2 * h2;
        let total = 0; for (let j = 1; j < pts.length; j++) total += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1], pts[j][2] - pts[j - 1][2]);
        let sA = 0;
        for (let j = 0; j < pts.length - 1; j += 2) {
          const A0 = pts[j], B0 = pts[Math.min(j + 2, pts.length - 1)];
          const seg = Math.hypot(B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]); if (seg < 0.05) continue;
          const mid = pts[j + 1] || B0, bend = [mid[0] - (A0[0] + B0[0]) / 2, mid[1] - (A0[1] + B0[1]) / 2, mid[2] - (A0[2] + B0[2]) / 2];
          const ax = V3.norm([B0[0] - A0[0], B0[1] - A0[1], B0[2] - A0[2]]);
          const mph = Math.atan2((A0[0] + B0[0]) / 2, (A0[2] + B0[2]) / 2 - c.hz), rad3 = [Math.sin(mph), 0, Math.cos(mph)];
          const e1 = V3.norm(V3.cross(ax, rad3)), e2 = V3.cross(ax, e1);         // e1 round the head, e2 out from it
          const s0 = sA, amp = (sv) => 0.55 + 0.35 * smooth(total * 0.6, total, sv);
          // the centre: bowed through the middle sample (follows the curve of the head), plus the wave: wide and loose,
          // turning a little in and out as well (a loose spiral), the period shortening into a tighter curl at the tip
          const off = (t) => { const sv = s0 + t * seg, tight = 1 + 0.9 * smooth(total * 0.7, total, sv), th = 2 * Math.PI * (sv * tight / Pc + phs), am = amp(sv), cx = Math.cos(th) * am, sx = Math.sin(th) * am * 0.45, bw = 4 * t * (1 - t);
            return [e1[0] * cx + e2[0] * sx + bend[0] * bw, e1[1] * cx + e2[1] * sx + bend[1] * bw, e1[2] * cx + e2[2] * sx + bend[2] * bw]; };
          const rf = (t) => { const u = (s0 + t * seg) / total; return rad * (1 - 0.5 * smooth(0.55, 1, u)); };
          prims.push(A.limb(A0, B0, rf, P.HAIR, 'hair', { tex: coilTex(s0, seg, Pc, phs, A0, B0, e1, e2), flatten: 0.75, curl: 1 }, off));
          sA += seg;
        }
      };
      // ends by angle: the fringe to the brows, the temples beside the face, the sides to the jaw, the back to the nape
      // (the temples stay above the eye: from the side the eye sits well round the head and long temple curls would hide it)
      const endAt = (aa, h) => aa < 64 ? brow - 1.15 - 0.8 * h - 0.6 * smooth(38, 64, aa) : aa < 82 ? -42.6 + 5.4 * smooth(64, 82, aa) - 1.4 * h : aa < 120 ? -35.8 - 3.0 * h : -34.6 - 3.0 * h;
      const N1 = 36, N2 = 14;
      for (let i = 0; i < N1; i++) {                                              // the outer layer, from near the crown
        const a = ((i + (hash(i, 1, 61) - 0.5) * 0.4) / N1) * 360 - 180, h = hash(i, 2, 62), dr = (hash(i, 4, 64) - 0.5) * 14;
        strand(i, a, -55.2 + hash(i, 3, 63) * 1.8, endAt(Math.min(Math.abs(a), Math.abs(a + dr)), h), 0.25, dr);
      }
      for (let i = 0; i < N2; i++) {                                              // a layer under it, ending a little higher
        const a = ((i + 0.5 + (hash(i, 5, 65) - 0.5) * 0.4) / N2) * 360 - 180, h = hash(i, 6, 66), aa = Math.abs(a);
        if (aa < 40) continue;
        const dr = (hash(i, 9, 69) - 0.5) * 12;
        strand(100 + i, a, -51.6 + hash(i, 7, 67) * 1.4, endAt(Math.min(aa, Math.abs(a + dr)), h) - 1.2 - 1.5 * hash(i, 8, 68), 0.95, dr);
      }
      for (let i = 0; i < 8; i++) {                                               // the crown: short coils over the top
        const a = ((i + (hash(i, 1, 75) - 0.5) * 0.5) / 8) * 360 - 180, aa = Math.abs(a);
        strand(400 + i, a, -57.0 + hash(i, 2, 76) * 0.9, (aa < 38 ? -50.0 : -49.0) + hash(i, 3, 77) * 1.8, 0.05, (hash(i, 4, 78) - 0.5) * 16);
      }
      for (let i = 0; i < 12; i++) {                                              // strays: curls springing out of the outline
        const a = (hash(i, 1, 81) * 2 - 1) * 178, aa = Math.abs(a), y0 = -56.2 + hash(i, 2, 82) * 12.5;
        if (aa < 48 && y0 > -53) continue;
        strand(500 + i, a, y0, y0 + 3.4 + 1.6 * hash(i, 3, 83), -0.1, (hash(i, 4, 84) - 0.5) * 20, 1.2 + 0.9 * hash(i, 5, 85));
      }
      for (let j = 0; j < 6; j++) {                                               // extra ringlets in the fringe
        const a = -28 + j * 11.2 + (hash(j, 1, 71) - 0.5) * 3, h = hash(j, 2, 72);
        strand(200 + j, a, -52.6 + hash(j, 3, 73) * 1.6, endAt(Math.abs(a), h) + 0.15, 0.05, (hash(j, 4, 74) - 0.5) * 8);
      }
    },
  };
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
      for (const d of [-1, 1]) A.chain(prims, [d * 8.9, -45.6 + c.hy, 4.6 + c.hz], [d * 9.2, -39.8 + c.hy, 4.4 + c.hz], () => 0.62, P.HAIR, 'hair', { tex: () => 0 });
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
})();
