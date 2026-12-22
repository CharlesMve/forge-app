/* FORGE shoes: every style is built in the foot's own frame (heel -> toe, sole -> collar), so it tips with the
   foot when the heel lifts and sits under any trouser hem. Colours come in named colourways per style. */
const KICKS = (() => {
  const A = (typeof AV !== 'undefined') ? AV : require('./av3.js');
  const F = (typeof FIG !== 'undefined') ? FIG : require('./fig.js');
  const { R } = A; const V = F.V;
  const KR = { K1: 70, K2: 71, K3: 72, KL: 73, KS: 74, KS2: 75 };
  const W8 = (n, m, o = {}) => ({ n, m, ...o });
  const STYLES = {
    low: { n: 'Low-tops', ways: [W8('White', '#f4f4f6', { a: '#f4f4f6', x: '#e2e3e7' }), W8('Panda', '#f4f4f6', { a: '#1c1d21', x: '#1c1d21' }), W8('Black', '#1c1d21', { a: '#1c1d21', x: '#f4f4f6', l: '#1c1d21' }), W8('Fog', '#ececef', { a: '#a6a9b0', x: '#a6a9b0' }), W8('Varsity red', '#f4f4f6', { a: '#c3262e', x: '#c3262e' }), W8('Forest', '#f4f4f6', { a: '#275a3c', x: '#275a3c' }), W8('Royal', '#f4f4f6', { a: '#2f63c9', x: '#2f63c9' }), W8('Pink', '#f4f4f6', { a: '#f3a6bf', x: '#f3a6bf' })] },
    runner: { n: 'Chunky runners', ways: [W8('Rain cloud', '#b9bcc2', { a: '#8d9199', s: '#efede8', x: '#5f646d' }), W8('Sea salt', '#ebe4d6', { a: '#c7b59a', s: '#f4f0e7', x: '#8b7355' }), W8('Navy cream', '#e8e1d1', { a: '#2a3552', s: '#f2ede2', x: '#2a3552' }), W8('Triple black', '#27282c', { a: '#1b1c1f', s: '#303135', x: '#4a4c52', l: '#27282c' }), W8('Silver', '#d9dce1', { a: '#a6abb4', s: '#f4f4f6', x: '#5f7aa8' })] },
    skatehi: { n: 'Skate high-tops', hi: true, ways: [W8('Black / white', '#1d1e22', { x: '#f4f4f6', s: '#f4f4f6', l: '#f4f4f6' }), W8('Navy', '#26304d', { x: '#f4f4f6', s: '#f4f4f6', l: '#f4f4f6' }), W8('Red', '#b7272f', { x: '#f4f4f6', s: '#f4f4f6', l: '#f4f4f6' }), W8('All black', '#1d1e22', { x: '#1d1e22', s: '#1d1e22', l: '#1d1e22' }), W8('Olive', '#5b6242', { x: '#efe7d4', s: '#efe7d4', l: '#efe7d4' })] },
    canvas: { n: 'Canvas high-tops', hi: true, ways: [W8('Black', '#1d1e22', { s: '#efe9dc', x: '#1d1e22', l: '#efe9dc' }), W8('Parchment', '#ece4d2', { s: '#f3eee3', x: '#2a2a2e', l: '#f3eee3' }), W8('Red', '#bf2b33', { s: '#f3eee3', x: '#1d1e22', l: '#f3eee3' }), W8('Navy', '#26304d', { s: '#f3eee3', x: '#b52f36', l: '#f3eee3' }), W8('Pink', '#efb0c2', { s: '#f3eee3', x: '#1d1e22', l: '#f3eee3' })] },
    court: { n: 'Court high-tops', hi: true, ways: [W8('Chicago', '#f4f4f6', { a: '#c3262e', x: '#1c1d21' }), W8('Bred', '#1c1d21', { a: '#c3262e', x: '#1c1d21', l: '#1c1d21' }), W8('Royal', '#1c1d21', { a: '#2f63c9', x: '#1c1d21', l: '#1c1d21' }), W8('Mocha', '#efe8db', { a: '#6b4a34', x: '#1c1d21' }), W8('Shadow', '#a8abb2', { a: '#1c1d21', x: '#1c1d21' }), W8('Sky', '#f4f4f6', { a: '#8fbfe8', x: '#1c1d21' })] },
    boots: { n: 'Work boots', boot: true, ways: [W8('Wheat', '#c39342', { a: '#6e4a2e', l: '#d9b46c', s: '#3a2a1e', x: '#e2c48a' }), W8('Black', '#232427', { a: '#2f3034', l: '#3a3b40', s: '#19191b', x: '#3a3b40' }), W8('Brown', '#6e4628', { a: '#47301e', l: '#c79a5a', s: '#2b1f17', x: '#c79a5a' }), W8('Olive', '#5e6343', { a: '#3b3d2a', l: '#c2a774', s: '#2e261e', x: '#c2a774' })] },
    leather: { n: 'Leather shoes', ways: [W8('Brown', '#6a3f24', { s: '#26180f', a: '#4a2a18' }), W8('Black', '#1d1d21', { s: '#121214', a: '#2a2a2e' }), W8('Burgundy', '#5c1f2a', { s: '#1c1214', a: '#3e141c' }), W8('Tan', '#a7703f', { s: '#3a2617', a: '#7d522b' })] },
    clogs: { n: 'Clogs', ways: [W8('Taupe', '#8f7f6b', { s: '#d4b688' }), W8('Mink', '#6e5c4c', { s: '#d4b688' }), W8('Black', '#2a2a2d', { s: '#d4b688' }), W8('Olive', '#5b6242', { s: '#d4b688' })] },
    slides: { n: 'Slides', ways: [W8('Black', '#1d1e22', { s: '#1d1e22', a: '#f4f4f6' }), W8('White', '#f2f2f4', { s: '#f2f2f4', a: '#1d1e22' }), W8('Bone', '#e5dccb', { s: '#e5dccb', a: '#6b5a48' }), W8('Olive', '#5b6242', { s: '#5b6242', a: '#e5dccb' })] },
  };
  const styleOf = (cfg) => (STYLES[cfg.shoe] ? cfg.shoe : 'low');
  function way(cfg) {
    const id = styleOf(cfg), g = STYLES[id], k = cfg.shoeWay;
    if (k != null && g.ways[k]) return g.ways[k];
    // older looks only had a shoe colour (and the accent stripe)
    if (!cfg.shoe && cfg.shoeColor) return { n: 'Custom', m: cfg.shoeColor, a: cfg.shoeColor, x: cfg.accent || cfg.shoeColor };
    return g.ways[0];
  }
  const isHigh = (cfg) => { const g = STYLES[styleOf(cfg)]; return !!(g.hi || g.boot); };

  // ================================================================== BUILD (one foot)
  function build(prims, o) {
    const { cfg, s, leg, d, part, Ak } = o;
    const id = styleOf(cfg), fs = s.m ? 1 : 0.92, sw = (2.55 + s.b * 0.08) * fs;
    const p = leg.pitch || 0, cp = Math.cos(p), sp = Math.sin(p);
    const fdir = [0, sp, cp], up = [0, -cp, sp];
    const base = V.add(Ak, V.mul(up, -2.9));
    const at = (u, v, w = 0) => V.add(base, V.add(V.mul(fdir, u), V.add(V.mul(up, v), [w, 0, 0])));
    const foot = { base, f: fdir, up, d };
    const meta = (piece, extra = {}) => ({ leg: d, kp: piece, foot, kid: id, ...extra });
    const solePlane = [[1, 0, 0], up.map((v) => -v), fdir];
    const P = part + 10;
    const upper = (u0, v0, u1, v1, r0, r1) => prims.push(A.limb(at(u0, v0), at(u1 * fs, v1), (t) => (r0 + (r1 - r0) * t) * fs, P, 'k', meta('upper')));
    const shaft = (top, r) => { const rr = Math.max(r * fs, o.calfAt ? o.calfAt(at(-0.45, top)[1]) + 0.32 : 0); r = rr / fs; prims.push(A.limb(at(-0.55, 2.4), at(-0.45, top), () => rr, P, 'k', meta('shaft', { top }))); prims.push(A.sph(at(-0.45, top), r * fs * 1.02, P, 'k', meta('rim', { top }))); };
    if (id === 'low') {
      upper(-1.2, 1.95, 3.7, 1.45, 2.05, 1.8); prims.push(A.sph(at(-0.4, 2.8), 1.75 * fs, P, 'k', meta('collar')));
      prims.push(A.ell(at(1.3 * fs, 0.62), [sw, 0.95, 3.9 * fs], solePlane, P, 'k', meta('sole')));
    } else if (id === 'runner') {
      upper(-1.3, 2.35, 3.8, 1.8, 2.15, 1.85); prims.push(A.sph(at(-0.5, 3.1), 1.85 * fs, P, 'k', meta('collar')));
      prims.push(A.ell(at(1.25 * fs, 1.0), [sw + 0.35, 1.3, 4.15 * fs], solePlane, P, 'k', meta('sole')));
      prims.push(A.ell(at(1.25 * fs, 0.3), [sw + 0.25, 0.55, 4.05 * fs], solePlane, P, 'k', meta('sole2')));
    } else if (id === 'skatehi' || id === 'canvas' || id === 'court') {
      const slim = id === 'canvas' ? 0.94 : 1;
      upper(-1.2, 1.95, 3.75, 1.45, 2.05 * slim, 1.8 * slim); shaft(id === 'court' ? 5.8 : 6.1, 1.95 * slim);
      prims.push(A.ell(at(1.3 * fs, 0.65), [sw + (id === 'canvas' ? 0 : 0.1), 1.0, 4.0 * fs], solePlane, P, 'k', meta('sole')));
    } else if (id === 'boots') {
      upper(-1.3, 2.15, 3.55, 1.75, 2.25, 2.0); shaft(6.6, 2.1);
      prims.push(A.ell(at(1.2 * fs, 0.75), [sw + 0.35, 1.2, 4.1 * fs], solePlane, P, 'k', meta('sole')));
    } else if (id === 'leather') {
      upper(-1.2, 1.75, 4.1, 1.25, 1.85, 1.5); prims.push(A.sph(at(-0.4, 2.45), 1.6 * fs, P, 'k', meta('collar')));
      prims.push(A.ell(at(1.45 * fs, 0.38), [sw - 0.15, 0.55, 4.3 * fs], solePlane, P, 'k', meta('sole', { sheen: true })));
      prims.push(A.ell(at(-1.55 * fs, 0.42), [sw - 0.35, 0.62, 1.05], solePlane, P, 'k', meta('sole')));
    } else if (id === 'clogs') {
      // socked heel, a big round suede toe box over a cork footbed
      prims.push(A.limb(at(-1.2, 1.85), at(1.2, 1.7), () => 1.85 * fs, P, 'k', meta('sock')));
      prims.push(A.ell(at(1.75 * fs, 1.85), [sw + 0.2, 1.85, 2.95 * fs], solePlane, P, 'k', meta('clog')));
      prims.push(A.ell(at(1.2 * fs, 0.78), [sw + 0.25, 0.8, 4.1 * fs], solePlane, P, 'k', meta('cork')));
    } else if (id === 'slides') {
      prims.push(A.limb(at(-1.2, 1.75), at(3.6 * fs, 1.4), (t) => (1.85 - 0.3 * t) * fs, P, 'k', meta('sock')));
      prims.push(A.ell(at(1.2 * fs, 0.48), [sw + 0.2, 0.75, 4.15 * fs], solePlane, P, 'k', meta('slab')));
      prims.push(A.ell(at(1.45 * fs, 2.05), [sw + 0.4, 1.35, 1.55], solePlane, P, 'k', meta('strap')));
    }
    leg._base = base; leg._fdir = fdir; leg._up = up;
  }

  // ================================================================== MATERIAL
  function material(pr, m, ctx) {
    const ft = pr.foot, rel = V.sub(m, ft.base), u = V.dot(rel, ft.f), v = V.dot(rel, ft.up), w = rel[0] * ft.d, aw = Math.abs(rel[0]);
    const id = pr.kid, kp = pr.kp;
    const laces = (u0, u1, vmin = 2.2, half = 0.9) => v > vmin && u > u0 && u < u1 && aw < half;
    const lacePix = () => (Math.round(u * 1.25 + v * 0.6) % 2 === 0 ? KR.KL : KR.K1);
    if (kp === 'sock') return [R.SOCK, 0];
    if (id === 'low') {
      if (kp === 'sole') return [KR.KS, v < 0.05 ? 1 : 0];
      if (laces(0.2, 3.0)) return [lacePix(), 0];
      if (u > 2.7 || u < -1.7) return [KR.K2, 0];
      if (w > 1.1 && v > 0.9 && v < 2.4 && u > -1.0 && u < 2.4 && v < 1.0 + (u + 1.0) * 0.55) return [KR.K3, 0];
      return [KR.K1, 0];
    }
    if (id === 'runner') {
      if (kp === 'sole') return [KR.KS, 0];
      if (kp === 'sole2') return [KR.K3, 0];
      if (laces(0.4, 3.0, 2.6)) return [lacePix(), 0];
      if (u > 2.5 || u < -1.5 || v < 1.75) return [KR.K2, 0];
      if (w > 1.0 && v > 2.0 && v < 3.0 && Math.abs(u - 1.0 - (v - 2.0) * 0.8) < 0.45) return [KR.K3, 0];
      return [KR.K1, 0];
    }
    if (id === 'skatehi') {
      if (kp === 'sole') return [v < 0.3 ? KR.K3 : KR.KS, 0];
      if (laces(-0.2, 3.0, 2.2, 0.85) || (kp === 'shaft' && v > 2.6 && v < pr.top - 0.6 && u > 1.0 && aw < 0.8)) return [lacePix(), 0];
      if (kp === 'rim') return [KR.K1, 1];
      // the curved side stripe
      const f0 = 1.5 + 0.42 * (u + 1.2);
      if (w > 0.9 && u > -1.4 && u < 2.3 && v > f0 && v < f0 + 0.62) return [KR.K3, 0];
      return [KR.K1, 0];
    }
    if (id === 'canvas') {
      if (kp === 'sole') { if (v > 0.55 && v < 0.95 && u < 4.0) return [KR.K3, 0]; return [KR.KS, 0]; }
      if (u > 3.05 && v < 2.4 && kp === 'upper') return [KR.KS, 0];
      if (laces(-0.2, 3.1, 2.2, 0.8) || (kp === 'shaft' && u > 1.0 && aw < 0.75)) return [lacePix(), 0];
      if (kp === 'shaft' && w < -1.1 && Math.abs(v - 4.4) < 0.7 && Math.abs(u + 0.4) < 0.8) return [KR.KS, 0];
      return [KR.K1, 0];
    }
    if (id === 'court') {
      if (kp === 'sole') return [KR.KS, v < 0.25 ? 1 : 0];
      if (laces(0.4, 3.0, 2.4, 0.75)) return [KR.KL, Math.round(u * 1.25) % 2];
      if (kp === 'rim' || kp === 'shaft' && v > 4.3) return [KR.K2, 0];
      if (u > 2.6 || u < -1.5) return [KR.K2, 0];
      if (aw < 1.3 && v > 2.3) return [KR.K2, 0];
      const f0 = 1.6 + 0.55 * (u + 0.8);
      if (w > 1.0 && u > -0.8 && u < 2.0 && Math.abs(v - f0) < 0.32) return [KR.K3, 0];
      return [KR.K1, 0];
    }
    if (id === 'boots') {
      if (kp === 'sole') return [v > 1.45 ? KR.K3 : KR.KS, v < 0.3 && Math.round(u * 1.4) % 2 ? 1 : 0];
      if (kp === 'rim') return [KR.K2, 0];
      if (kp === 'shaft' && v > pr.top - 0.7) return [KR.K2, 0];
      if (laces(0.2, 2.6, 2.4, 0.8) || (kp === 'shaft' && u > 1.1 && aw < 0.8 && v < pr.top - 0.6)) return [Math.round(v * 1.3 + u * 0.3) % 2 ? KR.KL : KR.K1, 0];
      if (u > 3.0 && v < 2.6) return [KR.K1, 1];
      return [KR.K1, 0];
    }
    if (id === 'leather') {
      if (kp === 'sole') return [KR.KS, 0];
      if (laces(0.5, 2.3, 2.3, 0.7)) return [KR.K2, Math.round(u * 1.4) % 2];
      if (u > 3.4) return [KR.K1, -1];
      return [KR.K1, 0];
    }
    if (id === 'clogs') {
      if (kp === 'cork') return [v < 0.2 ? R.PLATE : KR.KS, 0];
      if (w > 1.6 && Math.abs(u - 0.6) < 0.45 && Math.abs(v - 2.2) < 0.45) return [R.STEEL, 0];
      return [KR.K1, 0];
    }
    if (id === 'slides') {
      if (kp === 'slab') return [KR.KS, v < 0.1 ? 1 : 0];
      if (kp === 'strap') { if (v > 2.7 && aw < 1.2 && Math.abs(u - 1.45) < 0.5) return [KR.K3, 0]; return [KR.K1, 0]; }
    }
    return [KR.K1, 0];
  }

  function palette(cfg, pal) {
    const w = way(cfg), ramp = A.ramp;
    pal[KR.K1] = ramp(w.m); pal[KR.K2] = ramp(w.a || w.m); pal[KR.K3] = ramp(w.x || w.a || w.m);
    pal[KR.KL] = ramp(w.l || (A.rgb2hsl(A.hex2(w.m))[2] > 0.6 ? '#fbfbfc' : w.m === '#1c1d21' ? '#f4f4f6' : '#f4f4f6'));
    pal[KR.KS] = ramp(w.s || '#f4f4f6'); pal[KR.KS2] = ramp(F.shade(w.s || '#f4f4f6', -0.1));
  }

  const api = { build, material, palette, STYLES, way, styleOf, isHigh, KR };
  F.HOOK.kicks = api;
  return api;
})();
if (typeof module !== 'undefined') module.exports = KICKS;
