/* Vexel figure builder: pose -> 3D primitives -> pixels, for AV (av3.js). */
const FIG = (() => {
  const A = (typeof AV !== 'undefined') ? AV : require('./av3.js');
  const { W, H, AX, AY, R, P } = A;
  const HAIRS = {};
  const HOOK = {}; // HOOK.wear: the wardrobe (wear.js) plugs in here
  const TN = ['spec', 'hi', 'base', 'sh', 'deep'];
  const FRAMES = { lug: 1, lugwalk: 6, scoop: 1, scoopbell: 1, idle: 1, breath: 1, walk: 6, run: 6, curl: 2, squat: 2, flex: 6, wave: 2, clap: 2, eat: 4, siteat: 4, sit: 4, cheer: 2, five: 1, stretch: 2, slouch: 1, reach: 2, pet: 4, rub: 4, hold: 2, point: 2, lappet: 4,
    phone: 2, sitphone: 2, read: 2, floor: 1, floorread: 2, floorphone: 2, rope: 4, box: 3, floorzen: 4, water: 2, stir: 4, dance: 4, sweep: 4,
    // out in the yard, and in the bunk room
    bean_sit: 4, bean_sitphone: 2, bean_read: 2, bean_guitar: 4, bean_siteat: 4, bean_lappet: 4,
    throw: 3, catch: 2, leap: 2, shoot: 3, dribble: 2, climb: 4, roast: 2, guitar: 4, fish: 2, soak: 4, soakr: 4, swim: 4, peer: 2, play: 4, ready: 1, pant: 2, flip: 4, held: 1 };
  const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };
  const bump = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));

  // ================================================================== POSES (model space: x right, y down, z toward viewer; ground y = 0)
  // (bean_...: any way of sitting, but sunk into the beanbag: right down in it, leaning back, knees up)
  // partway from one pose to another: 'sit~0~walk~2~5' is sitting (picture 0) to walking (picture 2) in 5 steps, f of them done
  // (arms and legs swing round their joints, so nobody's arm gets shorter on the way; what they hold changes hands halfway)
  const mixV = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], easy = (t) => t * t * (3 - 2 * t);
  function swing(p0, q0, p1, q1, at, t, d) {
    const a = [q0[0] - p0[0], q0[1] - p0[1], q0[2] - p0[2]], b = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]], la = Math.hypot(...a) || 1, lb = Math.hypot(...b) || 1, dot = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / la / lb;
    const u = [0, 1, 2].map((i) => (a[i] / la) * (1 - t) + (b[i] / lb) * t), wide = Math.max(0, -dot) * 2.2 * t * (1 - t); u[0] += d * wide; u[2] += wide * 0.7; // (right over to the other side: round by the outside)
    const n = Math.hypot(...u) || 1, l = la + (lb - la) * t; return [at[0] + (u[0] / n) * l, at[1] + (u[1] / n) * l, at[2] + (u[2] / n) * l];
  }
  function between(s, name, f) {
    const [p, pf, q, qf, n] = name.split('~'), t = easy(Math.max(0, Math.min(1, f / +n))), sA = { ...s }, sB = { ...s }, A0 = pose(sA, p, +pf), B0 = pose(sB, q, +qf), near = t < 0.5 ? A0 : B0, J = { ...near, near: t < 0.5 ? p : q };
    for (const k of Object.keys(s)) if (typeof s[k] === 'number') s[k] = sA[k] + (sB[k] - sA[k]) * t;
    for (const k of new Set([...Object.keys(A0), ...Object.keys(B0)])) { const x = A0[k], y = B0[k]; if ((typeof x === 'number' || typeof y === 'number') && !['bite', 'page', 'tip', 'phase', 'toast', 'tug'].includes(k)) J[k] = (x || 0) + ((y || 0) - (x || 0)) * t; }
    if (J.prop === 'food') J.bite = 0; // (still in their hand)
    for (const [k, d] of [['armL', -1], ['armR', 1]]) { const a = A0[k], b = B0[k], S0 = mixV(a.s, b.s, t), e = swing(a.s, a.e, b.s, b.e, S0, t, d); J[k] = { ...near[k], s: S0, e, w: swing(a.e, a.w, b.e, b.w, e, t, d) }; }
    for (const [k, d] of [['legL', -1], ['legR', 1]]) { const a = A0[k], b = B0[k], h = mixV(a.h, b.h, t), kn = swing(a.h, a.k, b.h, b.k, h, t, d), an = mixV(a.a, b.a, t); J[k] = { ...near[k], h, k: kn, a: an, pitch: a.pitch + (b.pitch - a.pitch) * t }; }
    return J;
  }
  function pose(s, name, f) {
    if (name.indexOf('~') > 0) return between(s, name, f);
    const sunk = name.startsWith('bean_'); if (sunk) name = name.slice(5);
    const sx = s.sh - 0.9, lat = s.lat * 0.45;
    const ho = Math.max(2.4, s.hips - s.thigh + 0.65);
    // elbows clear the waist and wrists clear the hips (gives girls their natural carrying angle)
    const ex = Math.max(sx + 0.4 + lat, (s.waist + (s.sh + s.waist) / 2) / 2 + s.fore + 0.15);
    const wx = Math.max(sx + 0.6 + lat, s.hips + s.wrist + 0.3);
    const kin = s.m ? -0.1 : 0.45, ain = s.m ? -0.15 : 0.2;
    const J = {
      by: 0, hy: 0, lean: 0, hipY: -17.2, hipZ: 0, headTilt: 0,
      armL: { s: [-sx, -31.2, -0.3], e: [-ex, -23.6, -0.7], w: [-wx, -16.8, -0.1], hand: 'fist' },
      armR: { s: [sx, -31.2, -0.3], e: [ex, -23.6, -0.7], w: [wx, -16.8, -0.1], hand: 'fist' },
      legL: { h: [-ho, -17.2, 0.2], k: [-ho + kin, -10.2, 0.75], a: [-ho + ain, -4.4, 0.6], pitch: 0 },
      legR: { h: [ho, -17.2, -0.2], k: [ho - kin, -10.2, 0.05], a: [ho - ain, -4.4, -1.1], pitch: 0 },
      prop: null, flex: 0, squeeze: 0, latFlare: 0,
    };
    const each = (fn) => { fn(J.armL, -1); fn(J.armR, 1); };
    const up = (arm, k) => { arm.s = [arm.s[0], arm.s[1] + k, arm.s[2]]; arm.e = [arm.e[0], arm.e[1] + k, arm.e[2]]; arm.w = [arm.w[0], arm.w[1] + k, arm.w[2]]; };
    const seated = (nod) => {
      J.by = 3.2; J.hy = 3.2 + nod; each((a) => up(a, 3.2));
      for (const leg of [J.legL, J.legR]) { leg.h = [leg.h[0], -14.0, -0.4]; leg.k = [leg.h[0] * 1.05, -14.4, 6.4]; leg.a = [leg.h[0] * 1.05, -4.4, 6.0]; }
      each((a, d) => { a.e = [a.s[0] + d * 0.4, -21.4, 1.6]; a.w = [a.s[0] - d * 1.2, -16.6, 5.0]; });
    };
    // a kettlebell carried in one hand (lug, lugwalk); down to the floor for it, and with it in hand (scoop, scoopbell)
    const bell = name === 'lug' || name === 'lugwalk' || name === 'scoopbell', scoop = name.startsWith('scoop'); if (name === 'lugwalk') name = 'walk'; if (bell) J.prop = 'bell';
    if (scoop) { J.by = 5.4; J.hy = 6.6; J.lean = 5.4; each((a, d) => { up(a, 6.4); a.s[2] += 4.4; a.e = [a.s[0] + d * 0.3, -14.6, 5.6]; a.w = d > 0 ? [a.s[0] - 0.8, -7.6, 7.6] : [d * (ho + 1.0), -11.2, 5.4]; }); J.armR.hand = 'grip'; for (const [leg, d] of [[J.legL, -1], [J.legR, 1]]) { leg.h = [leg.h[0], -12.4, -2.4]; leg.k = [leg.h[0] + d * 1.4, -9.4, 3.4]; leg.a = [leg.h[0] + d * 0.7, -4.4, 0]; } }
    if (name === 'breath') { J.by = 0.6; J.hy = 0.6; each((a) => up(a, 0.6)); }
    if (name === 'walk' || name === 'run') {
      const run = name === 'run', ph = f % 6, k = ph % 3, side = ph < 3 ? 1 : -1;
      const fwd = side > 0 ? J.legL : J.legR, back = side > 0 ? J.legR : J.legL;
      const st = run ? 6.4 : 5.0;
      J.by = run ? [0, 0.8, -1.6][k] : [0, 0.8, -0.7][k];
      J.hy = J.by; J.lean = run ? 1.1 : 0.2;
      const hipY = -17.2 + J.by;
      fwd.h = [fwd.h[0], hipY, J.lean * 0.3]; back.h = [back.h[0], hipY, J.lean * 0.3];
      if (k === 0) {
        fwd.a = [fwd.h[0], -4.4, st]; fwd.k = [fwd.h[0], -10.4 + J.by * 0.5, st * 0.62]; fwd.pitch = -0.25;
        back.a = [back.h[0], run ? -6.4 : -5.6, -st]; back.k = [back.h[0], -10.4 + J.by * 0.5, -st * 0.3]; back.pitch = 0.6;
      } else if (k === 1) {
        fwd.a = [fwd.h[0], -4.4, st * 0.45]; fwd.k = [fwd.h[0], -10.0, st * 0.55]; fwd.pitch = 0;
        back.a = [back.h[0], run ? -7.4 : -6.4, -st * 0.75]; back.k = [back.h[0], -10.6, -st * 0.15]; back.pitch = 0.9;
      } else {
        fwd.a = [fwd.h[0], -4.4, -0.6]; fwd.k = [fwd.h[0], -10.4 + J.by, 0.2]; fwd.pitch = 0;
        back.a = [back.h[0], run ? -9.2 : -6.6, run ? -2.4 : -1.4]; back.k = [back.h[0], run ? -12.8 : -11.0, run ? 3.0 : 2.0]; back.pitch = 0.5;
      }
      const armF = side > 0 ? J.armR : J.armL, armB = side > 0 ? J.armL : J.armR, sw = [1, 0.6, 0.05][k];
      each((a) => up(a, J.by));
      if (!run) {
        armF.e = [armF.e[0], armF.e[1] + 0.1, armF.e[2] + 1.9 * sw]; armF.w = [armF.w[0], armF.w[1] - 1.5 * sw, armF.w[2] + 4.8 * sw];
        armB.e = [armB.e[0], armB.e[1] - 0.1, armB.e[2] - 1.7 * sw]; armB.w = [armB.w[0], armB.w[1] - 0.9 * sw, armB.w[2] - 4.2 * sw];
      } else {
        armF.e = [armF.e[0], armF.s[1] + 6.2, armF.s[2] + 0.6 + 1.2 * sw]; armF.w = [armF.w[0], armF.s[1] + 4.2 - 1.6 * sw, armF.s[2] + 4.6 + 1.6 * sw];
        armB.e = [armB.e[0], armB.s[1] + 6.0, armB.s[2] - 2.4 - 1.4 * sw]; armB.w = [armB.w[0], armB.s[1] + 9.6, armB.s[2] - 0.6 - 1.2 * sw];
      }
    }
    if (name === 'curl') {
      J.prop = 'dumbbells';
      each((a, d) => { a.e = [a.s[0] + d * 0.3, -23.6, -0.2]; a.w = f % 2 === 0 ? [a.s[0] + d * 0.7, -16.6, 0.6] : [a.s[0] - d * 0.4, -27.6, 4.0]; a.hand = 'grip'; });
      J.flex = f % 2 ? 1 : 0;
    }
    if (name === 'squat') {
      const down = f % 2 === 1; J.prop = 'barbell';
      each((a, d) => { a.e = [a.s[0] + d * 3.0, -26.4, -1.6]; a.w = [a.s[0] + d * 2.6, -32.0, -1.6]; a.hand = 'grip'; });
      if (down) {
        J.by = 5; J.hy = 5; each((a) => up(a, 5)); J.hipZ = -2.2;
        for (const [leg, d] of [[J.legL, -1], [J.legR, 1]]) { leg.h = [leg.h[0], -12.6, -2.4]; leg.k = [leg.h[0] + d * 2.2, -9.2, 3.2]; leg.a = [leg.h[0] + d * 0.6, -4.4, -0.2]; }
      }
    }
    // the flex: arms come up open (0), curl in so the biceps ball up (1), then the squeeze (2). After that one arm stays
    // up with the other hand on the hip (4), and squeezes (5). Everything that tenses is tensed: chest, lats, traps, forearms.
    if (name === 'flex') {
      const ph = f % 6, k = [0, 1, 1.6, 1, 1, 1.6][ph], one = ph >= 4;
      J.flex = k; J.squeeze = k > 1 ? 1 : 0; J.by = J.hy = 0;
      s.tricep += 0.12 * k; s.brachio += 0.22 * k; s.delt += 0.12 * k; s.trap += (s.m ? 0.1 : 0.05) * k; if (s.m) s.pec += 0.16 * k;
      J.latFlare = 0.35 * k;
      each((a, d) => {
        up(a, J.by);
        if (one && d < 0) { a.e = [a.s[0] - 6.4, -26.6 + J.by, -1.6]; a.w = [-(Math.max(s.hips, s.waist) + 0.5), -20.0 + J.by, 1.4]; a.hand = 'fist'; a.calm = true; return; }
        // (narrow shoulders: the arms reach further out, so the fists stay clear of the face)
        const x = a.s[0] + d * Math.max(0, 9 - sx) * 0.45;
        if (ph === 0) { a.e = [x + d * 5.9, -27.6, 0.2]; a.w = [x + d * 9.4, -32.8, 0.8]; }
        else if (k > 1) { a.e = [x + d * 7.9, -31.4 + J.by, -1.0]; a.w = [x + d * 7.3, -38.2 + J.by, -1.6]; }
        else { a.e = [x + d * 7.6, -30.6, -0.8]; a.w = [x + d * 8.0, -37.4, -1.2]; }
        a.hand = 'fistUp';
      });
      for (const [leg, d] of [[J.legL, -1], [J.legR, 1]]) { leg.h = [leg.h[0], -17.2 + J.by, leg.h[2]]; leg.k = [leg.k[0] + d * 0.7, leg.k[1], leg.k[2]]; leg.a = [leg.a[0] + d * 1.1, leg.a[1], leg.a[2]]; }
    }
    if (name === 'wave') { const a = J.armR; a.e = [a.s[0] + 3.4, -29.6, 0.6]; a.w = [a.s[0] + (f % 2 ? 5.4 : 3.2), -37.6, 1.0]; a.hand = 'open'; }
    // reaching into the fridge: right arm out at chest height, leaning in a little, hand moving between shelves
    if (name === 'reach') { const a = J.armR; J.lean = 0.7; a.e = [a.s[0] + 0.9, -28.4, 3.6]; a.w = [a.s[0] + 0.2, f % 2 ? -29.6 : -27.2, 8.4]; a.hand = 'open'; }
    // down on one knee, a hand out at cat height, stroking from his head down his back
    // (rub: further over, for a belly at arm's length: he keeps his head, they keep their knees to themselves)
    if (name === 'pet' || name === 'rub') {
      const rub = name === 'rub', k = f % 4, z = (rub ? [14.2, 15.8, 17.4, 15.8] : [7.6, 9.4, 11.0, 9.2])[k], y = (rub ? [-10.6, -9.8, -10.4, -11.4] : [-12.2, -12.6, -11.6, -14.2])[k];
      J.by = 8.2; J.hy = rub ? 9.6 : 8.6; J.lean = rub ? 5.4 : 2.4; each((a) => { up(a, rub ? 9.2 : 8.2); a.s[2] += rub ? 4.6 : 1.7; });
      J.legL.h = [-ho, -9.2, -0.4]; J.legL.k = [-ho - 0.3, -2.0, 1.4]; J.legL.a = [-ho, -2.6, -5.2]; J.legL.pitch = 1.2;
      J.legR.h = [ho, -9.2, 0.2]; J.legR.k = [ho + 0.5, -10.0, 6.2]; J.legR.a = [ho + 0.4, -4.4, 4.8]; J.legR.pitch = 0;
      const a = J.armR; a.e = [a.s[0] + 0.5, (a.s[1] + y) / 2 + 2.0, z * 0.5 + 0.4]; a.w = [a.s[0] - 1.6, y, z]; a.hand = 'open';
      const b = J.armL; b.e = [b.s[0] - 0.7, -17.4, 1.6]; b.w = [b.s[0] + 2.4, -12.6, 5.2]; b.hand = 'open';
    }
    // both arms under a cat
    if (name === 'hold') { const r = f % 2 ? 0.5 : 0; J.by = r * 0.6; J.hy = r * 0.6; J.lean = -0.4; each((a, d) => { up(a, J.by); a.e = [a.s[0] + d * 0.5, -23.4 + r, 2.0]; a.w = [d * (d > 0 ? 1.4 : 2.6), -22.0 + r, 6.4]; a.hand = 'open'; }); }
    // a laser pointer
    if (name === 'point') { const a = J.armR; J.lean = 0.5; a.e = [a.s[0] + 0.8, -26.0, 3.4]; a.w = [a.s[0] + (f % 2 ? 0.9 : 0.1), f % 2 ? -23.6 : -24.6, 8.2]; a.hand = 'grip'; }
    if (name === 'five') { const a = J.armR; a.e = [a.s[0] + 2.2, -32.6, 3.2]; a.w = [a.s[0] + 2.6, -40.2, 6.6]; a.hand = 'open'; }
    if (name === 'clap') each((a, d) => { a.e = [a.s[0] + d * 0.4, -24.8, 2.4]; a.w = [d * (f % 2 ? 0.9 : 2.8), -27.4, 6.2]; a.hand = 'open'; });
    // eating: held at the chest (0), on its way up (1), at the mouth (2), bitten or sipped (3). Sitting down it's the same arm.
    if (name === 'eat' || name === 'siteat') {
      const k = f % 4;
      if (name === 'siteat') seated(k === 3 ? 0.4 : 0);
      const a = J.armR, y = J.by, at = k >= 2; J.prop = 'food'; J.bite = k; a.hand = 'fistUp';
      if (name === 'eat' && k === 3) { J.hy = 0.4; }
      a.e = [a.s[0] + (at ? 1.3 : 0.9), (at ? -26.0 : k === 1 ? -25.2 : -24.4) + y, at ? 3.4 : 2.4];
      a.w = at ? [3.2, -31.0 + J.hy, 8.8] : k === 1 ? [3.6, -28.4 + y, 8.2] : [3.8, -25.4 + y, 6.8];
    }
    // a good morning stretch: fists by the ears, then arms thrown up and out
    if (name === 'stretch') { J.by = f % 2 ? -0.8 : 0; J.hy = J.by; each((a, d) => { up(a, J.by); if (f % 2) { a.e = [a.s[0] + d * 5.0, -37.0 + J.by, -1.4]; a.w = [a.s[0] + d * 8.0, -43.4 + J.by, -2.0]; } else { a.e = [a.s[0] + d * 6.2, -34.0, -1.6]; a.w = [a.s[0] + d * 4.9, -40.6, -1.0]; } a.hand = 'fistUp'; }); }
    if (name === 'cheer') { const b = f % 2 ? 0.7 : 0; J.by = b; J.hy = b; each((a, d) => { up(a, b); a.e = [a.s[0] + d * 4.4, -37.6 + b, -1.2]; a.w = [a.s[0] + d * 6.4, -44.8 + b * 2, -1.6]; a.hand = 'fistUp'; }); }
    if (name === 'sit' || name === 'lappet' || name === 'sitphone' || name === 'read') {
      seated(f % 4 === 3 ? 0.6 : 0);
      // stroking whoever's in the lap
      if (name === 'lappet') { const k = f % 4, a = J.armR; a.e = [a.s[0] + 0.9, -21.6, 2.4]; a.w = [a.s[0] - [1.6, 3.4, 5.0, 3.6][k], [-20.6, -21.2, -20.4, -22.6][k], [7.4, 8.4, 8.6, 7.8][k]]; a.hand = 'open'; }
    }
    // cross-legged on the floor
    if (name.startsWith('floor')) {
      const kw = Math.max(0, sx - 6.6) * 1.15; // (broad shoulders, knees further out: the base stays the widest part)
      J.by = 12.4; J.hy = 12.4; each((a, d) => { up(a, 12.4); a.e = [a.s[0] + d * 1.3, -12.2, 2.0]; a.w = [d * (ho + 4.2 + kw), -7.6, 5.6]; a.hand = 'open'; });
      for (const [leg, d] of [[J.legL, -1], [J.legR, 1]]) { leg.h = [d * ho, -4.6, 0.6]; leg.k = [d * (ho + 6.0 + kw), -3.9, 4.8]; leg.a = [-d * 2.6, -3.8, d < 0 ? 7.4 : 5.2]; leg.pitch = 0; leg.tuck = true; }
    }
    // meditating: tall and still, hands resting open on the knees, breathing slowly in and out
    if (name === 'floorzen') {
      const b = [0, -0.5, -1.0, -0.5][f % 4]; J.by += b * 0.55; J.hy += b - 0.4;
      each((a, d) => { a.s = [a.s[0], a.s[1] + b * 0.7, a.s[2] - 0.3]; a.e = [a.s[0] + d * Math.max(1.4, 2.6 - 0.45 * Math.max(0, sx - 6.6)), -12.0 + b * 0.4, 0.6]; a.w = [d * (ho + 5.0 + Math.max(0, sx - 6.6) * 1.3), -7.9, 5.4]; a.hand = 'zen'; });
    }
    // ---- things to do that aren't talking
    if (name === 'phone' || name === 'sitphone' || name === 'floorphone') {
      const y0 = name === 'phone' ? 0 : name === 'sitphone' ? 3.2 : 12.4, a = J.armR; J.prop = 'phone'; J.hy += 0.7;
      a.e = [a.s[0] + 0.5, -24.2 + y0, 2.2]; a.w = [2.6, -26.4 + y0 + (f % 2 ? 0.5 : 0), 6.8]; a.hand = 'grip';
      if (name !== 'phone') { const b = J.armL; b.e = [b.s[0] - 0.5, -24.0 + y0, 2.0]; b.w = [-0.8, -25.4 + y0 + (f % 2 ? 0 : 0.4), 6.4]; }
    }
    if (name === 'read' || name === 'floorread') {
      const y0 = name === 'read' ? 3.2 : 12.4; J.prop = 'book'; J.hy += 0.7; J.page = f % 2;
      each((a, d) => { a.e = [a.s[0] + d * 0.6, -23.6 + y0, 2.4]; a.w = [d * 3.5, -24.2 + y0 - (f % 2 && d > 0 ? 1.0 : 0), 6.8]; a.hand = 'grip'; });
    }
    // jump rope: round once every four frames, feet off the floor as it goes under
    if (name === 'rope') {
      const k = f % 4, h = [0.5, -1.6, -3.8, -1.4][k]; J.prop = 'rope'; J.phase = k; J.by = h; J.hy = h;
      each((a, d) => { up(a, h); a.e = [a.s[0] + d * 1.5, -24.4 + h, -0.4]; a.w = [a.s[0] + d * 4.4, -20.8 + h + [0, 0.7, 0, -0.7][k], [0.6, 2.2, 1.2, -0.4][k]]; a.hand = 'grip'; });
      for (const leg of [J.legL, J.legR]) { leg.h = [leg.h[0], -17.2 + h, leg.h[2]]; leg.k = [leg.k[0], -10.2 + h * 0.9 + (k === 0 ? 0.3 : 0), leg.k[2] + (k === 2 ? 1.0 : 0.3)]; leg.a = [leg.a[0], -4.4 + Math.min(0, h), leg.a[2]]; leg.pitch = k === 0 ? 0 : 0.55; }
    }
    // box jump: loaded up, in the air with the knees tucked, landed
    if (name === 'box') {
      const k = f % 3, b = [4.2, -0.6, 5.2][k]; J.by = b; J.hy = b; J.hipZ = k === 1 ? 0 : -1.8; J.lean = k === 1 ? 0.6 : 1.4;
      each((a, d) => { up(a, b); a.e = [[a.s[0] + d * 1.2, -24.6 + b, -4.2], [a.s[0] + d * 1.8, -30.6 + b, 3.6], [a.s[0] + d * 0.8, -25.6 + b, 3.6]][k]; a.w = [[a.s[0] + d * 1.8, -19.4 + b, -7.2], [a.s[0] + d * 1.4, -37.4 + b, 5.0], [d * 3.2, -27.0 + b, 7.4]][k]; });
      for (const [leg, d] of [[J.legL, -1], [J.legR, 1]]) {
        if (k === 1) { leg.h = [leg.h[0], -17.4, 0]; leg.k = [leg.h[0] + d * 0.8, -14.4, 6.0]; leg.a = [leg.h[0] + d * 0.4, -8.2, 2.0]; leg.pitch = 0.4; }
        else { leg.h = [leg.h[0], -17.2 + b, -2.0]; leg.k = [leg.h[0] + d * 1.4, -9.6, 3.0]; leg.a = [leg.h[0] + d * 0.5, -4.4, -0.2]; }
      }
    }
    // watering the plants
    if (name === 'water') { const a = J.armR, t = f % 2; J.prop = 'can'; J.tip = t; J.lean = 0.7; a.e = [a.s[0] + 0.6, -25.6, 3.4]; a.w = [a.s[0] - 0.4, t ? -25.0 : -23.8, 8.0]; a.hand = 'grip'; }
    // something in a pan
    if (name === 'stir') {
      const q = ((f % 4) * Math.PI) / 2, a = J.armR, b = J.armL; J.lean = 0.7; J.prop = 'pan'; J.stir = [1.6 * Math.cos(q), 1.4 * Math.sin(q)];
      a.e = [a.s[0] + 0.8, -25.0, 4.6]; a.w = [2.6 + J.stir[0], -25.4, 10.2 + J.stir[1]]; a.hand = 'grip'; b.e = [b.s[0] - 0.6, -23.2, 3.6]; b.w = [b.s[0] + 3.2, -21.8, 9.2]; b.hand = 'grip';
    }
    if (name === 'dance') {
      const k = f % 4, sd = k < 2 ? -1 : 1, hit = k % 2 === 0, b = hit ? 1.3 : -0.3; J.by = b; J.hy = b + (hit ? 0.4 : 0);
      each((a, d) => { up(a, b); if (d === sd) { a.e = [a.s[0] + d * (hit ? 4.6 : 3.0), -33.6 + b, 0.8]; a.w = [a.s[0] + d * (hit ? 3.2 : 3.8), (hit ? -42.2 : -37.0) + b, 2.0]; } else { a.e = [a.s[0] + d * 1.8, -24.8 + b, 0.6]; a.w = [a.s[0] - d * 0.4, -23.0 + b, 5.6]; } });
      for (const [leg, d] of [[J.legL, -1], [J.legR, 1]]) { const lift = d === sd && !hit; leg.h = [leg.h[0], -17.2 + b, leg.h[2]]; leg.k = [leg.k[0] + d * (hit ? 1.2 : 0.4), -10.0 + (lift ? -1.4 : 0), leg.k[2] + (lift ? 2.4 : 0.6)]; leg.a = [leg.a[0] + d * (hit && d !== sd ? 1.8 : 0.4), lift ? -6.2 : -4.4, leg.a[2]]; leg.pitch = lift ? 0.6 : 0; }
    }
    // a broom: the head goes out and comes back in
    if (name === 'sweep') {
      const k = [0, 1, 2, 1][f % 4], T = [1.2, -34.0, 4.6], F2 = [-7.5 + k * 5.6, -1.2, 9.6]; J.prop = 'broom'; J.broom = [T, F2]; J.lean = 0.6;
      const at = (t) => [T[0] + (F2[0] - T[0]) * t, T[1] + (F2[1] - T[1]) * t, T[2] + (F2[2] - T[2]) * t];
      const a = J.armR, b = J.armL; a.w = at(0.12); a.e = [a.s[0] + 1.6, -27.4, 2.6]; a.hand = 'grip'; b.w = at(0.42); b.e = [b.s[0] - 0.4 + k * 0.5, -23.6, 3.2]; b.hand = 'grip';
    }
    // ---- the yard
    // a frisbee: wound up across the body (0), let go (1), and the arm carries on (2)
    if (name === 'throw') {
      const k = f % 3, a = J.armR, b = J.armL; J.lean = k ? 0.9 : 0.2; if (!k) J.prop = 'disc';
      if (!k) { a.e = [a.s[0] - 1.4, -25.8, 4.2]; a.w = [-4.6, -26.4, 6.8]; } else if (k === 1) { a.e = [a.s[0] + 5.0, -29.4, 2.2]; a.w = [a.s[0] + 10.2, -30.2, 3.8]; } else { a.e = [a.s[0] + 4.6, -31.8, 0.4]; a.w = [a.s[0] + 9.2, -35.4, 0.6]; }
      a.hand = k ? 'open' : 'grip'; b.e = [b.s[0] - 1.6, -24.6, -1.0]; b.w = [b.s[0] - (k ? 3.8 : 1.4), -20.0, k ? -2.0 : 1.6];
      J.legL.a = [J.legL.a[0] - 1.6, -4.4, 1.6]; J.legR.a = [J.legR.a[0] + 1.6, -4.4, -1.8]; J.by = J.hy = k ? 0.8 : 0.2;
    }
    // hands out for it (0), got it (1). leap: the same, all the way up
    if (name === 'catch') { const k = f % 2; J.by = J.hy = k ? 0.8 : 1.4; J.lean = 0.7; if (k) J.prop = 'disc'; each((a, d) => { up(a, J.by); a.e = [a.s[0] + d * 1.4, -25.8, 3.2]; a.w = k ? [d * 3.0, -26.4, 7.4] : [d * 4.6, -30.2, 7.8]; a.hand = 'open'; }); for (const [leg, d] of [[J.legL, -1], [J.legR, 1]]) { leg.h = [leg.h[0], -17.2 + J.by, leg.h[2]]; leg.k = [leg.k[0] + d * 1.4, -9.8, 2.2]; leg.a = [leg.a[0] + d * 1.6, -4.4, 0]; } }
    if (name === 'leap') { const k = f % 2; J.by = J.hy = -1.2; if (k) J.prop = 'disc'; each((a, d) => { up(a, -1.2); a.e = [a.s[0] + d * 2.6, -37.0, 1.6]; a.w = [d * 4.0, -45.0, 3.0]; a.hand = 'open'; }); J.legL.h = [J.legL.h[0], -18.4, 0]; J.legL.k = [J.legL.h[0], -12.6, 3.6]; J.legL.a = [J.legL.h[0], -7.6, -0.6]; J.legL.pitch = 0.8; J.legR.h = [J.legR.h[0], -18.4, 0]; J.legR.k = [J.legR.h[0] + 0.4, -11.4, 0.8]; J.legR.a = [J.legR.h[0] + 0.8, -5.8, -2.2]; J.legR.pitch = 0.9; }
    // a jump shot: ball at the chest (0), knees bent and ball up at the forehead (1), gone (2)
    if (name === 'shoot') {
      const k = f % 3, h = [0.2, 2.8, -1.4][k]; J.by = J.hy = h; if (k < 2) { J.prop = 'ball'; J.ball = k ? [0.8, -38.4 + h, 7.6] : [0, -26.6, 8.0]; }
      each((a, d) => { up(a, h); if (k === 0) { a.e = [a.s[0] + d * 1.6, -24.4, 2.6]; a.w = [d * 3.7, -26.0, 7.2]; } else if (k === 1) { a.e = [a.s[0] + d * 1.8, -31.4 + h, 5.0]; a.w = [0.8 + d * 3.5, -37.4 + h, 6.8]; } else { a.e = [a.s[0] + d * 0.8, -38.4 + h, 2.6]; a.w = d > 0 ? [3.4, -46.6 + h, 5.0] : [-4.4, -43.6 + h, 3.2]; } a.hand = 'open'; });
      for (const [leg, d] of [[J.legL, -1], [J.legR, 1]]) { leg.h = [leg.h[0], -17.2 + h, leg.h[2]]; if (k === 1) leg.k = [leg.k[0] + d * 0.8, -9.8, 3.0]; if (k === 2) { leg.k = [leg.k[0], -11.2, 0.4]; leg.a = [leg.a[0], -5.2, -0.6]; leg.pitch = 0.5; } }
    }
    if (name === 'dribble') { const k = f % 2, a = J.armR; J.by = J.hy = 1.0; J.lean = 0.8; each((q) => up(q, 1.0)); a.e = [a.s[0] + 1.8, -24.0, 2.8]; a.w = [a.s[0] + 2.2, k ? -17.6 : -22.4, 7.0]; a.hand = 'open'; for (const [leg, d] of [[J.legL, -1], [J.legR, 1]]) { leg.h = [leg.h[0], -16.2, leg.h[2]]; leg.k = [leg.k[0] + d * 0.8, -9.8, 1.8]; leg.a = [leg.a[0] + d * 0.8, -4.4, leg.a[2]]; } }
    // up a ladder (it's in front of them): opposite hand and foot
    if (name === 'climb') {
      const k = f % 4, q = k < 2 ? 1 : -1, m = k % 2; J.by = J.hy = m ? -0.6 : 0;
      each((a, d) => { const hi = d === q; up(a, J.by); a.e = [d * (sx + 1.9), hi ? -35.0 : -27.6, 3.6]; a.w = [d * 4.6, hi ? -41.6 : -31.6, 6.8]; a.hand = 'grip'; });
      for (const [leg, d] of [[J.legL, -1], [J.legR, 1]]) { const hi = d !== q; leg.h = [leg.h[0], -17.2 + J.by, 0]; leg.k = [leg.h[0] + d * 0.9, hi ? -13.6 : -10.2, hi ? 5.4 : 1.6]; leg.a = [leg.h[0] + d * 0.2, hi ? -8.4 : -4.4, hi ? 3.6 : 2.2]; leg.pitch = hi ? 0.1 : 0.3; }
    }
    // by the fire: a marshmallow on a stick; a guitar
    if (name === 'roast') { seated(0); const a = J.armR; J.prop = 'mallow'; a.e = [a.s[0] + 0.5, -21.4, 2.6]; a.w = [2.4, -20.8 - (f % 2 ? 0.5 : 0), 7.6]; a.hand = 'grip'; J.toast = f % 2; }
    if (name === 'guitar') {
      const k = f % 4; seated(k === 2 ? 0.7 : 0); J.prop = 'guitar'; const a = J.armR, b = J.armL, y = [-1.4, 0.4, 1.6, 0.4][k];
      a.e = [a.s[0] + 2.2, -22.0, 4.4]; a.w = [2.6, -19.6 + y, 10.2]; a.hand = 'open'; b.e = [b.s[0] - 1.6, -20.8, 3.6]; b.w = [-9.0 - (k > 1 ? 1.4 : 0), -23.0 - (k > 1 ? 0.8 : 0), 7.8]; b.hand = 'grip';
    }
    // on the end of the dock with a rod
    if (name === 'fish') { seated(0); J.prop = 'rod'; J.tug = f % 2; const a = J.armR, b = J.armL; a.e = [a.s[0] + 0.4, -21.8, 2.8]; a.w = [2.6, -21.6 - (f % 2 ? 1.6 : 0), 7.2]; a.hand = 'grip'; b.e = [b.s[0] - 0.4, -21.4, 2.6]; b.w = [-0.6, -19.4 - (f % 2 ? 1.2 : 0), 7.6]; b.hand = 'grip'; }
    // in the hot tub, arms along the rim; and treading water
    // (soak: the arm on the left of the picture is up on the rim; soakr: the other one. Under the water: the other hand drifting about, legs out)
    if (name === 'soak' || name === 'soakr') {
      const k = f % 4, r = [0, 0.3, 0.6, 0.3][k], q = [0, 1, 0.4, -0.7][k], out = name === 'soak' ? -1 : 1; seated(r); J.lean = -0.5;
      each((a, d) => { if (d === out) { a.e = [a.s[0] + d * 5.0, -26.2, -0.8]; a.w = [a.s[0] + d * 10.4, -27.6, 0.6]; } else { a.e = [a.s[0] + d * 2.4, -21.6 + r, 1.8]; a.w = [a.s[0] + d * (2.0 + q * 1.3), -17.6 + q * 0.6, 6.6]; } a.hand = 'open'; });
      [[J.legL, -1], [J.legR, 1]].forEach(([leg, d]) => { leg.k = [leg.h[0] * 1.3, -13.6 + q * d * 0.4, 6.6]; leg.a = [leg.h[0] * 1.5, -4.4 - q * d * 0.7, 7.4]; });
    }
    if (name === 'swim') { const k = f % 4, o = [0, 1, 2, 1][k]; J.by = J.hy = [0, 0.5, 0.9, 0.5][k]; each((a, d) => { up(a, J.by); a.e = [a.s[0] + d * (2.0 + o), -26.4 + J.by, 2.4]; a.w = [a.s[0] + d * (2.6 + o * 2.4), -28.0 + J.by + o * 0.4, 6.2 - o]; a.hand = 'open'; }); }
    // an eye to the telescope
    if (name === 'peer') { J.lean = 1.5; J.hy = 1.0; const a = J.armR, b = J.armL; a.e = [a.s[0] + 0.8, -28.4, 4.6]; a.w = [2.4, -34.8 + (f % 2 ? 0.5 : 0), 9.4]; a.hand = 'grip'; b.e = [b.s[0] - 0.4, -26.6, 4.2]; b.w = [-2.4, -31.4, 9.8]; b.hand = 'open'; }
    // at the arcade: one hand on the stick, one on the buttons
    if (name === 'play') { const k = f % 4; J.lean = 0.8; J.hy = 0.5; const a = J.armR, b = J.armL; a.e = [a.s[0] + 1.2, -24.2, 2.6]; a.w = [3.2 + [0, 0.8, 0.2, 1.0][k], -23.0 - [0, 1.2, 0, 0.9][k], 7.6]; a.hand = 'open'; b.e = [b.s[0] - 1.2, -24.0, 2.6]; b.w = [-3.6 + [0, 1.0, -0.8, 0.3][k], -24.0, 7.6]; b.hand = 'grip'; }
    // on your marks; and what it takes out of you
    if (name === 'ready') {
      J.by = 6.4; J.hy = 7.4; J.lean = 5.2; each((a, d) => { up(a, 7.2); a.s[2] += 4.0; a.e = [a.s[0] + d * 0.4, -15.6, 6.4]; a.w = [a.s[0] - d * 0.4, -8.0, 8.6]; a.hand = 'fist'; });
      J.legL.h = [-ho, -12.4, -1.0]; J.legL.k = [-ho - 0.4, -9.4, 5.2]; J.legL.a = [-ho, -4.4, 1.6]; J.legL.pitch = 0.3; J.legR.h = [ho, -12.4, -1.6]; J.legR.k = [ho + 0.4, -6.6, -1.6]; J.legR.a = [ho, -5.2, -8.0]; J.legR.pitch = 0.8;
    }
    if (name === 'pant') { const r = f % 2 ? 0.7 : 0; J.by = 3.0 + r; J.hy = 4.4 + r; J.lean = 3.6; each((a, d) => { up(a, 3.4 + r); a.s[2] += 2.6; a.e = [a.s[0] + d * 1.4, -20.4 + r, 4.4]; a.w = [d * (ho + 1.0), -12.8, 4.8]; a.hand = 'open'; }); for (const [leg, d] of [[J.legL, -1], [J.legR, 1]]) { leg.h = [leg.h[0], -14.6 + r, -2.0]; leg.k = [leg.h[0] + d * 1.0, -9.8, 2.6]; leg.a = [leg.h[0] + d * 0.9, -4.4, 0]; } }
    // over the grill with a spatula: under it, up, and over
    if (name === 'flip') { const k = f % 4, a = J.armR, b = J.armL, y = [0, -0.6, -4.2, -1.8][k]; J.lean = 0.7; J.prop = 'spatula'; J.spat = [0, 0.3, -3.4, 1.2][k]; a.e = [a.s[0] + 0.9, -25.4 + y * 0.3, 4.2]; a.w = [3.2, -25.0 + y, 9.4]; a.hand = 'grip'; b.e = [b.s[0] - 0.9, -23.4, 0.8]; b.w = [-(Math.max(s.hips, s.waist) + 0.6), -19.6, 1.6]; }
    // carrying a frisbee about
    if (name === 'held') { J.prop = 'disc'; const a = J.armR; a.e = [a.s[0] + 1.0, -23.8, 0.6]; a.w = [a.s[0] + 1.8, -18.6, 3.8]; a.hand = 'grip'; }
    if (sunk) {
      const D = 8.6; J.by += D; J.hy += D + 0.5; J.lean -= 1.6;
      each((a, d) => { for (const p of ['s', 'e', 'w']) a[p] = [a[p][0], a[p][1] + D, a[p][2] - (p === 's' ? 1.4 : 0.4)]; if (name === 'sit') { a.e = [a.s[0] + d * 3.0, -13.4, 0.8]; a.w = [a.s[0] + d * 3.6, -10.8, 6.2]; a.hand = 'open'; } });
      [[J.legL, -1], [J.legR, 1]].forEach(([leg, d]) => { leg.h = [d * ho, -6.4, -1.2]; leg.k = [d * (ho + 1.7), -12.2, 6.4]; leg.a = [d * (ho + 1.3), -4.4, 10.2]; leg.pitch = 0; });
      J.sunk = D;
    }
    if (bell && !scoop) { const a = J.armR; a.e = [a.s[0] + 1.0, a.s[1] + 7.6, -0.2]; a.w = [a.s[0] + 1.6, a.s[1] + 14.6, 0.6 + (a.w[2] - 0.6) * 0.25]; a.hand = 'grip'; J.lean -= 0.2; }
    // arms bent in front of a broad chest: the elbows come in, so it still narrows to the waist instead of rounding out
    if (s.b > 1 && !J.flex) each((a, d) => { if (a.w[2] - a.s[2] > 4 && a.e[1] - J.by > -27.6) { a.e = [a.e[0] - d * (s.b - 1) * 1.5, a.e[1], a.e[2] + (s.b - 1) * 0.6]; a.tuck = true; } });
    return J;
  }

  // a mouthful: up to the mouth, a bite (or a long sip), back down, and chew. Food gets smaller as it goes.
  const BITES = { banana: 3, apple: 3, drum: 3, shake: 3, coffee: 1, burger: 3, corn: 3, mallow: 3 };
  function eatAt(t, food) {
    const sip = food === 'shake' || food === 'coffee', seq = sip ? [[1, 0.16, 'normal'], [2, 0.2, 'sip'], [3, 1.0, 'sip'], [1, 0.16, 'chew'], [0, 1.5, 'after']] : [[1, 0.16, 'talk'], [2, 0.28, 'bite'], [3, 0.26, 'chew'], [1, 0.14, 'chew'], [0, 1.5, 'chewing']];
    const T = seq.reduce((q, z) => q + z[1], 0), n = Math.floor(t / T); let u = t - n * T, k = 0; while (k < seq.length - 1 && u > seq[k][1]) { u -= seq[k][1]; k++; }
    const [f, , m] = seq[k], had = Math.min((BITES[food] || 3) - 1, n + (k > 1 ? 1 : 0));
    const face = m === 'chewing' ? (u > 1.2 ? 'happy' : Math.floor(u / 0.17) % 2 ? 'chew' : 'chew2') : m === 'after' ? (u < 0.5 ? 'happy' : 'normal') : m;
    return { f, face, food: had > 0 ? food + had : food };
  }
  // the flex, played through: open the arms, curl, squeeze, let go, squeeze harder, then one arm at a time
  const FLEX = [[0, 0.22], [1, 0.1], [2, 0.5], [1, 0.12], [0, 0.18], [1, 0.1], [2, 0.66], [1, 0.16], [4, 0.26], [5, 0.5], [4, 0.18], [5, 0.62], [4, 0.24]], FLEXT = FLEX.reduce((q, z) => q + z[1], 0);
  function flexAt(t, face = 'smug') { let u = ((t % FLEXT) + FLEXT) % FLEXT, k = 0; while (k < FLEX.length - 1 && u > FLEX[k][1]) { u -= FLEX[k][1]; k++; } const f = FLEX[k][0]; return { f, face: f === 2 || f === 5 ? 'strain' : face }; }

  // ================================================================== GEOMETRY
  function build(cfg, J, s, rctx) {
    const prims = [];
    const by = J.by, bottom = cfg.bottom || 'shorts';
    const BK = 4.0 + s.b * 0.55 + s.lat * 0.4, BKu = 3.8 + s.b * 0.45 + s.trap * 0.4;
    const WR = HOOK.wear;
    // ---------------- torso loft
    const lean = (y) => J.lean * Math.max(0, (-y - 17)) / 15;
    // (on the lift stage the spine bends: `bow` is how far the middle of the back moves off the line from hips to shoulders. Minus rounds it, plus arches it)
    const bow = (y) => (J.bow ? J.bow * 4 * ((y + 31.2) / 14) * (1 - (y + 31.2) / 14) : 0);
    const K = [
        [-33.6, s.neck + 0.6, 2.6, 2.6], [-32.8, s.neck + 1.6 + s.trap * 0.6, s.m ? 3.9 + s.b * 0.25 : 3.3, BKu * 0.85], [-31.9, s.sh - 1.4, s.m ? s.chestD * 0.93 : 3.75, BKu], [-31.0, s.sh - 0.4, s.chestD * (s.m ? 0.98 : 0.88), BKu],
        [-29.6, s.sh + s.lat * 0.2, s.chestD, BK], [-28, s.sh + s.lat * 0.55 + J.latFlare * 0.9, s.chestD * (s.m ? 0.99 : 1), BK], [-26.4, s.sh - 0.5 + s.lat * 0.6 + J.latFlare * 1.2, s.chestD * (s.m ? 0.965 : 0.93), BK * 0.95],
        [-24.6, (s.sh + s.waist) / 2 + s.lat * 0.3 + J.latFlare * 0.6, (s.chestD + s.waistD) / 2, (BK + s.waistD) / 2], [-22.4, s.waist, s.waistD, s.waistD], [-20.4, (s.waist + s.hips) / 2, s.waistD, s.hipD],
        [-18.4, s.hips, s.hipD * 0.95, s.hipD + s.glute * 0.4], [-16.4, s.hips - 0.2, s.hipD * 0.9, s.hipD + s.glute * 0.5], [-15.2, s.hips - 1.0, s.hipD * 0.7, s.hipD * 0.9], [-14.6, s.hips - 2.6, 1.0, 1.0],
      ];
    const sl = (y) => {
      const yy = y - by;
      if (yy < -33.6 || yy > -14.6) return null;
      const k = K;
      let i = 1; while (i < k.length - 1 && yy > k[i][0]) i++;
      const [y0, rx0, rf0, rb0] = k[i - 1], [y1, rx1, rf1, rb1] = k[i];
      const t = Math.max(0, Math.min(1, (yy - y0) / (y1 - y0))), e = t * t * (3 - 2 * t);
      const rx = rx0 + (rx1 - rx0) * e, rf = rf0 + (rf1 - rf0) * e, rb = rb0 + (rb1 - rb0) * e;
      return { cx: 0, cz: lean(yy) + bow(yy) + (yy > -17 ? J.hipZ * (yy + 17) / -2.4 * -1 : 0), R: Math.max(rx, rf, rb) + 0.5, r: (phi) => A.ell2(phi, rx, rf, rb) };
    };
    const noBody = J.only === 'head', noHead = J.only === 'body', bodyFrom = prims.length;
    prims.push(A.loft(-34 + by, -14.4 + by, sl, P.BODY, 'torso'));
    // muscle forms
    if (s.pec > 0.3) {
      // pecs are plates laid on the curve of the chest: each one follows the surface (turned with it), so its
      // outer edge sinks back into the side of the chest instead of sticking out past the outline at 3/4
      const py = -29.4 + by, cs = sl(py), th = 0.36, ct = Math.cos(th), st = Math.sin(th);
      const rz = 0.85 + s.pec * 0.25, out = 0.28 + s.pec * 0.28, hw = 2.9 + s.pec * 0.3;
      for (const d of [-1, 1]) {
        const ph = d * 0.63, e = 1e-3, r = cs.r(ph), r2 = cs.r(ph + e), dr = (r2 - r) / e;
        const P0 = [r * Math.sin(ph), cs.cz + r * Math.cos(ph)];
        const T = [dr * Math.sin(ph) + r * Math.cos(ph), dr * Math.cos(ph) - r * Math.sin(ph)], tl = Math.hypot(T[0], T[1]);
        const n = [-T[1] / tl, T[0] / tl];
        const xa = [d * T[0] / tl, 0, d * T[1] / tl], za = [n[0] * ct, -st, n[1] * ct], ya = [st * n[0], ct, st * n[1]];
        const c = [P0[0] + n[0] * (out - rz), py, P0[1] + n[1] * (out - rz)];
        prims.push(A.ell(c, [hw, 1.75 + s.pec * 0.15, rz], [xa, ya, za], P.BODY, 'torso', { pec: d, muscle: 'pec' }));
      }
    }
    if (s.bust > 0.05) for (const d of [-1, 1]) prims.push(A.ell([d * 2.5, -28.0 + by, s.chestD - 1.2 + s.bust * 0.7 + bow(-28)], [2.1, 1.9, 1.5], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.BODY, 'torso', { bust: d }));
    if (s.trap > 0.2) for (const d of [-1, 1]) prims.push(A.ell([d * (s.neck + 1.2), -32.8 + by, -0.6 + bow(-32.8)], [2.2, 1.0 + s.trap * 0.45, 2.0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.BODY, 'torso'));
    if (s.abs > 0.05) for (const ay of [-25.4, -23.6, -21.8]) for (const d of [-1, 1]) prims.push(A.ell([d * 1.45, ay + by, s.waistD - 0.75 + s.abs * 0.55 + bow(ay)], [1.25, 0.82, 0.8], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.BODY, 'torso', { abs: 1, muscle: 'abs' }));
    if (noBody) prims.length = bodyFrom;
    // ---------------- wardrobe plan: garment layers around this body (and arms nudged out of bulky clothes)
    const Wk = WR ? WR.plan(cfg, J, s, { sl, by, BK, BKu, lean }) : null;
    if (rctx) rctx.wear = Wk;
    // ---------------- neck + head
    const hy = J.hy, hz = J.lean * 1.2;
    const headFrom = prims.length;
    prims.push(A.limb([0, -36.6 + hy, -1.0 + hz], [0, -31.6 + by, -0.7 + lean(-31.6)], () => s.neck, P.NECK, 'skin'));
    if (s.m) prims.push(A.sph([0, -34.5 + (hy + by) / 2, -0.85 + s.neck - 0.28 + hz * 0.6], 0.6, P.NECK, 'skin'));
    const headOff = [0, hy, hz];
    // under a covering hat the very top of the skull (always hidden by the hat) is left off, so it can never peek
    // through a shallow crown like the fisherman's
    const GE0 = HOOK.gear, hatOn0 = GE0 ? GE0.covers(GE0.norm(cfg.acc).hat) : false;
    const HN = A.headNow(), earX = A.headRX(-41.4) - 0.55;
    prims.push(A.loft(-52 + hy, Math.max(-35.3, HN.end + 0.1) + hy, (y) => { const yl = y - hy; if (A.headRX(yl) <= 0.01 || (hatOn0 && yl < -51.2)) return null; return { cx: 0, cz: hz, R: 10.4, r: (phi) => A.headR(phi, yl) }; }, P.HEAD, 'skin', { headLoft: true }));
    for (const d of [-1, 1]) prims.push(A.ell([d * earX, -41.4 + hy, -0.9 + hz], [0.95, 2.0, 1.45], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.HEAD, 'skin', { ear: d }));
    prims.push(A.sph([0, -40.6 + hy, A.headRF(-40.6) - 0.15 + hz], 0.95, P.HEAD, 'skin', { nose: true }));
    // ---------------- hair
    const hair = HAIRS[cfg.hair] || HAIRS.crop;
    const GE = HOOK.gear, gacc = GE ? GE.norm(cfg.acc) : (cfg.acc || {});
    const hatOn = GE ? GE.covers(gacc.hat) : !!gacc.cap;
    const up = Wk && Wk.hoodUp, h0 = prims.length; // (hood up: the hair lies flat under it, only what frames the face shows)
    if (api.BEARDS) api.BEARDS.build(prims, { hy, hz, cfg, capRim: null, yaw: J.yaw || 0 });
    if (hair) hair.build(prims, { hy, hz, cfg, s, cap: hatOn || up, capRim: hatOn && GE ? GE.rimOf(gacc.hat) : up ? Wk.hoodRim : null, hat: gacc.hat || null, P, A, Wk, by, lean, BKu, J, pose: J.pose });
    if (up) Wk.tuckHair(prims, h0, hy, hz);
    // ---------------- worn accessories (hats, jewellery, headphones, bag): gear.js
    if (GE) GE.build(prims, { cfg, J, s, hy, hz, by, hair, lean, Wk, BKu });
    if (noHead) prims.length = headFrom;
    if (noBody) return prims;
    // ---------------- arms
    const arms = [[J.armL, -1, P.ARML], [J.armR, 1, P.ARMR]];
    for (const [arm, d, part] of arms) buildArm(prims, arm, d, part, s, J, cfg, Wk);
    // ---------------- legs + shoes
    for (const [leg, d, part] of [[J.legL, -1, P.LEGL], [J.legR, 1, P.LEGR]]) buildLeg(prims, leg, d, part, s, bottom, Wk, cfg);
    // ---------------- garment shells (pants seat, top, jacket, hoods, collars, drawstrings)
    if (Wk) Wk.shells(prims);
    // ---------------- props
    if (J.prop === 'barbell') {
      const yb = -32.2 + by, zb = -2.4;
      prims.push(A.limb([-21, yb, zb], [21, yb, zb], () => 0.55, P.PROP, 'steel'));
      for (const x of [-19.2, -17.2, 17.2, 19.2]) prims.push(A.ell([x, yb, zb], [0.85, 5.4, 5.4], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.PROP, 'plate'));
    }
    if (J.prop === 'dumbbells') for (const [arm, d] of [[J.armL, -1], [J.armR, 1]]) {
      const c = arm._fist; prims.push(A.limb([c[0] - 3.6, c[1], c[2]], [c[0] + 3.6, c[1], c[2]], () => 0.45, P.PROP, 'steel'));
      for (const x of [-3.4, 3.4]) prims.push(A.ell([c[0] + x, c[1], c[2]], [0.9, 2.3, 2.3], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P.PROP, 'plate'));
      void d;
    }
    const AX3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], bar = (a, b, r, mat) => prims.push(A.limb(a, b, () => r, P.PROP, mat));
    if (J.prop === 'phone' && !rctx.front) { const c = J.armR._fist, m = [c[0] - 0.9, c[1] - 1.9, c[2] + 0.2], tl = [[1, 0, 0], [0, 0.94, 0.34], [0, -0.34, 0.94]]; prims.push(A.ell(m, [1.7, 2.7, 0.55], tl, P.PROP, 'phone')); prims.push(A.ell([m[0], m[1] + 0.1, m[2] - 0.45], [1.3, 2.2, 0.35], tl, P.PROP, 'screen')); }
    if (J.prop === 'book' && !rctx.front) {
      const l = J.armL._fist, r = J.armR._fist, c = [(l[0] + r[0]) / 2, Math.min(l[1], r[1]) - 1.2, (l[2] + r[2]) / 2 + 1.0];
      for (const d of [-1, 1]) { const ax = [[0.93, 0, -d * 0.36], [0, 0.96, 0.28], [d * 0.36, -0.28, 0.9]]; prims.push(A.ell([c[0] + d * 2.4, c[1], c[2] - 0.5], [2.7, 3.7, 0.5], ax, P.PROP, 'book')); prims.push(A.ell([c[0] + d * 2.3, c[1] - 0.1, c[2] - 1.1], [2.3, 3.2, 0.45], ax, P.PROP, 'page')); }
      if (J.page) prims.push(A.ell([c[0] + 0.8, c[1] - 0.8, c[2] - 2.2], [0.5, 3.0, 1.7], AX3, P.PROP, 'page'));
    }
    if (J.prop === 'rope') {
      const l = J.armL._fist, r = J.armR._fist, k = J.phase, N2 = 14, gy = 0.9, pts = [];
      for (let i = 0; i <= N2; i++) { const t = i / N2, u = Math.sin(t * Math.PI), wide = 1 + 0.16 * u, x = l[0] + (r[0] - l[0]) * t, y0 = l[1], z0 = l[2], q = Math.pow(u, 0.62);
        pts.push(k === 0 ? [x * wide, y0 + (-55.5 - y0) * q, z0] : k === 1 ? [x * wide, y0 + 5 * q, z0 + 17 * q] : k === 2 ? [x * wide, y0 + (gy - y0) * q, z0 + 2 * q] : [x * wide, y0 + 3 * q, z0 - 16 * q]); }
      for (let i = 0; i < N2; i++) bar(pts[i], pts[i + 1], 0.5, 'rope');
    }
    if (J.prop === 'bell') { const c = J.armR._fist; for (const q of [-1.6, 1.6]) bar([c[0], c[1] + 0.2, c[2] + q], [c[0], c[1] + 2.6, c[2] + q * 1.1], 0.5, 'plate'); bar([c[0], c[1] + 0.2, c[2] - 1.6], [c[0], c[1] + 0.2, c[2] + 1.6], 0.5, 'plate'); prims.push(A.sph([c[0], c[1] + 4.7, c[2]], 2.9, P.PROP, 'bell')); }
    if (J.prop === 'can') {
      const c = J.armR._fist, t = J.tip ? 0.5 : 0.12, m = [c[0], c[1] + 3.4, c[2] + 1.2]; prims.push(A.ell(m, [2.5, 2.4, 2.9], AX3, P.PROP, 'can')); bar([c[0], c[1] + 0.2, c[2] - 1.4], [c[0], c[1] + 0.2, c[2] + 2.6], 0.5, 'can');
      const e = [c[0], m[1] - 2.2 + t * 5, m[2] + 7.0]; bar([c[0], m[1] + 0.6, m[2] + 2], e, 0.6, 'can'); prims.push(A.ell(e, [1.2, 1.2, 0.7], AX3, P.PROP, 'can'));
    }
    if (J.prop === 'pan') {
      const m = [1.6, -20.4, 14.2]; prims.push(A.ell(m, [4.0, 1.1, 4.0], AX3, P.PROP, 'plate')); prims.push(A.ell([m[0], m[1] - 0.8, m[2]], [2.7, 0.7, 2.7], AX3, P.PROP, 'straw')); bar(J.armL._fist, [m[0] - 2.4, m[1], m[2] - 1.8], 0.55, 'plate');
      bar(J.armR._fist, [m[0] + J.stir[0] * 0.8, m[1] - 1.0, m[2] + J.stir[1] * 0.6], 0.5, 'stick');
    }
    if (J.prop === 'broom') { const [T, F2] = J.broom; bar(T, F2, 0.55, 'stick'); prims.push(A.ell([F2[0], F2[1] - 1.4, F2[2]], [3.5, 1.9, 1.5], AX3, P.PROP, 'straw')); prims.push(A.ell([F2[0], F2[1] - 3.0, F2[2]], [2.2, 0.8, 1.2], AX3, P.PROP, 'can')); }
    if (J.prop === 'disc') { const c = J.pose === 'catch' || J.pose === 'leap' ? [(J.armL._fist[0] + J.armR._fist[0]) / 2, Math.min(J.armL._fist[1], J.armR._fist[1]) - 1.2, (J.armL._fist[2] + J.armR._fist[2]) / 2 + 1.6] : V.add(J.armR._fist, J.pose === 'held' ? [0.4, 1.2, 2.2] : [-1.6, 0, 2.0]), up_ = J.pose === 'catch' || J.pose === 'leap' || J.pose === 'held', ax = up_ ? [[1, 0, 0], [0, 0.94, 0.34], [0, -0.34, 0.94]] : AX3; prims.push(A.ell(c, up_ ? [3.9, 3.9, 0.7] : [4.0, 0.75, 4.0], ax, P.PROP, 'disc')); prims.push(A.ell([c[0], c[1] - (up_ ? 0 : 0.3), c[2] + (up_ ? 0.3 : 0)], up_ ? [2.3, 2.3, 0.65] : [2.4, 0.7, 2.4], ax, P.PROP, 'disc2')); }
    if (J.prop === 'ball') prims.push(A.sph(J.ball, 3.9, P.PROP, 'ball'));
    if (J.prop === 'mallow') { const c = J.armR._fist, e = [c[0] - 0.6, c[1] + 1.8, c[2] + 12.5]; bar([c[0] + 0.1, c[1] - 0.4, c[2] - 2.0], e, 0.42, 'stick'); prims.push(A.ell([e[0], e[1] - 0.1, e[2] + 0.9], [1.5, 1.35, 1.8], AX3, P.PROP, J.toast ? 'straw' : 'page')); }
    if (J.prop === 'rod') { const c = J.armR._fist, t = J.tug ? 1.6 : 0; bar([c[0] - 1.6, c[1] + 2.4, c[2] - 1.6], [c[0] + 0.6, c[1] - 9, c[2] + 5], 0.45, 'stick'); bar([c[0] + 0.6, c[1] - 9, c[2] + 5], [c[0] + 1.6, c[1] - 17 + t, c[2] + 10 + t], 0.34, 'can'); prims.push(A.ell([c[0] - 0.4, c[1] + 0.6, c[2] + 1.2], [0.9, 0.9, 0.9], AX3, P.PROP, 'screen')); }
    if (J.prop === 'guitar') {
      const t = [[0.92, -0.39, 0], [0.39, 0.92, 0], [0, 0, 1]], c = [2.8, -17.6 + (J.sunk || 0) * 0.8, 8.2 + (J.sunk ? 1 : 0)], q = (x, y, z) => [c[0] + x * 0.92 + y * 0.39, c[1] - x * -0.39 + y * 0.92, c[2] + z]; // (x along the body, neck toward -x and up)
      prims.push(A.ell(q(2.2, 0, 0), [3.9, 4.1, 1.5], t, P.PROP, 'gtr')); prims.push(A.ell(q(-2.0, 0, 0), [3.2, 3.2, 1.5], t, P.PROP, 'gtr')); prims.push(A.ell(q(-0.4, 0, 1.1), [1.35, 1.35, 0.8], t, P.PROP, 'gtrd')); bar(q(-4.0, 0, 0.6), q(-14.6, 0, 0.4), 0.72, 'gtrn'); prims.push(A.ell(q(-16.2, 0, 0.3), [1.7, 1.1, 0.7], t, P.PROP, 'gtrd'));
    }
    if (J.prop === 'spatula') { const c = J.armR._fist, e = [c[0] - 0.8, c[1] + 3.4 + J.spat * 0.4, c[2] + 6.4]; bar([c[0], c[1] - 0.3, c[2] - 1.2], e, 0.42, 'steel'); prims.push(A.ell([e[0] - 0.2, e[1] + 0.2, e[2] + 1.6], [1.8, 0.5, 2.0], AX3, P.PROP, 'steel')); if (J.spat < 0) prims.push(A.ell([e[0] - 0.2, e[1] - 4.6, e[2] + 1.4], [1.9, 0.75, 1.9], AX3, P.PROP, 'gtrd')); }
    return prims;
  }

  function buildArm(prims, arm, d, part, s, J, cfg, Wk) {
    const S0 = arm.s, E = arm.e, Wr = arm.w;
    const ua = V.norm(V.sub(E, S0)), fa = V.norm(V.sub(Wr, E));
    // biceps face the way the forearm folds (forward when the arm hangs)
    let fold = V.sub(fa, V.mul(ua, V.dot(fa, ua)));
    const bend = V.len(fold);
    const peak = !arm.calm && J.flex > 0 && bend > 0.6;
    fold = peak ? V.norm(V.add(V.norm(fold), [0, 0, 0.45])) : bend > 0.3 ? V.norm(fold) : V.norm(V.sub([0, 0, 1], V.mul(ua, ua[2])));
    const outward = V.norm(V.cross(ua, fold)); const outSign = Math.sign(outward[0] * d || 1);
    const outv = V.mul(outward, outSign);
    const flexK = arm.calm ? 0.1 + (arm.bi || 0) : J.flex ? J.flex + bend * 0.8 : bend * 0.3; // (a bent arm isn't a flexed one)
    const bb = (t) => s.bicep * (1 + flexK * 0.85) * bump(t, bend > 0.3 ? 0.6 : 0.55, 0.21) * (peak ? 0.35 : 1);
    const tb = (t) => (s.tricep + (arm.tri || 0)) * bump(t, 0.42, 0.24);
    const upR = (t) => s.upper * (1 - 0.22 * t ** 1.4) + 0.6 * bb(t) + 0.45 * tb(t);
    const upOff = (t) => V.add(V.mul(fold, 0.55 * bb(t) - 0.45 * tb(t)), V.mul(outv, 0.12 * tb(t)));
    prims.push(A.limb(S0, E, upR, part, 'arm', { arm: d, seg: 'up', muscle: 'up' }, upOff));
    // deltoid cap
    const dC = V.add(S0, [d * (0.3 + s.b * 0.15), 0.55, -0.1]), dR = s.delt * 0.97;
    prims.push(A.sph(dC, dR, part, 'arm', { arm: d, seg: 'delt', tt: 0, muscle: 'delt' }));
    // a flexed biceps balls up: its own round form sitting on the upper arm, tighter and taller on the squeeze
    let ball = null;
    if (peak) {
      const r = (s.upper * 0.74 + s.bicep * 0.55 + (s.m ? 0.24 : 0.16)) * (0.8 + 0.2 * J.flex), c = V.add(V.lerp(S0, E, 0.47), V.mul(fold, s.upper * 0.55 + 0.75 * J.flex));
      ball = { c, r, ax: [ua, fold, V.norm(V.cross(ua, fold))] };
      prims.push(A.ell(c, [r * 1.12, r, r * 0.95], ball.ax, part, 'arm', { arm: d, seg: 'bi', muscle: 'bi', a: S0, b: E }));
    }
    // forearm
    const br = (t) => s.brachio * bump(t, 0.24, 0.18);
    const foreR = (t) => s.fore * (0.92 + 0.1 * bump(t, 0.2, 0.3)) + (s.wrist - s.fore) * t ** 1.2 + 0.5 * br(t);
    prims.push(A.limb(E, Wr, foreR, part, 'arm', { arm: d, seg: 'fore', muscle: 'fore' }, (t) => V.add(V.mul(outv, 0.4 * br(t)), V.mul(fold, 0.15 * br(t)))));
    // sleeves (every layer that has them), wrapped round the shoulder cap so no skin pokes through
    if (Wk) Wk.sleeves(prims, { arm, d, part, S0, E, Wr, ua, fa, fold, outv, upR, upOff, dC, dR, foreR, br, ball });
    // hand
    const k = arm.hand || 'fist', ha = arm.palm || fa, fc = V.add(Wr, V.mul(ha, arm.palm ? arm.palmL : s.fist * 0.75));
    arm._fist = fc; arm._fa = fa;
    if (k === 'zen') {
      // palm up on the knee, thumb and finger touching
      const c = V.add(Wr, V.mul(fa, s.fist * 0.55)); prims.push(A.ell(c, [s.fist * 0.95, s.fist * 0.62, s.fist * 1.05], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], part, 'hand', { arm: d, seg: 'hand' }));
      prims.push(A.sph(V.add(c, [d * s.fist * 0.35, -s.fist * 0.62, s.fist * 0.5]), s.fist * 0.42, part, 'hand', { arm: d, seg: 'thumb' }));
    } else if (k === 'open') {
      prims.push(A.ell(V.add(Wr, V.mul(fa, s.fist * 0.85)), [s.fist * 0.95, s.fist * 1.05, s.fist * 0.55], basis(fa, [0, 0, 1]), part, 'hand', { arm: d, seg: 'hand' }));
      const side = V.norm(V.cross(fa, [0, 0, 1]));
      for (let i = -1; i <= 2; i++) prims.push(A.sph(V.add(V.add(Wr, V.mul(fa, s.fist * 2.0)), V.mul(side, i * 0.75 - 0.3)), 0.62, part, 'hand', { arm: d, seg: 'hand' }));
      prims.push(A.sph(V.add(V.add(Wr, V.mul(fa, s.fist * 0.6)), V.mul(side, -d * s.fist * 1.15)), 0.62, part, 'hand', { arm: d, seg: 'hand' }));
    } else {
      prims.push(A.ell(fc, [s.fist * 1.0, s.fist * 1.08, s.fist * 0.95], basis(ha, [0, 0, 1]), part, 'hand', { arm: d, seg: 'hand' }));
      prims.push(A.sph(V.add(V.add(fc, V.mul(ha, -0.3)), [-d * s.fist * 0.55, 0, s.fist * 0.6]), s.fist * 0.42, part, 'hand', { arm: d, seg: 'thumb' }));
    }
    if (HOOK.gear) HOOK.gear.arm(prims, { d, part, E, Wr, fa, outv, fist: arm._fist }, { cfg, s, Wk });
  }
  // orthonormal basis with first axis along a (x), second roughly along up (y)
  function basis(a, hint) { const y = V.norm(a), x = V.norm(V.cross(y, hint)), z = V.cross(x, y); return [x, y, z]; }

  function buildLeg(prims, leg, d, part, s, bottom, Wk, ctxCfg) {
    const Hp = leg.h, K = leg.k, Ak = leg.a;
    const fwd = [0, 0, 1], outv = [d, 0, 0];
    const q = (t) => s.quad * bump(t, 0.4, 0.26);
    const thR = (t) => s.thigh * (1 - 0.3 * t) + 0.1 + 0.5 * q(t);
    prims.push(A.limb(Hp, K, thR, part, 'leg', { leg: d, seg: 'thigh' }, (t) => V.add(V.mul(fwd, 0.35 * q(t)), V.mul(outv, 0.2 * q(t)))));
    prims.push(A.sph(V.add(K, [0, -0.2, 0.35]), s.knee * 0.95, part, 'leg', { leg: d, seg: 'knee' }));
    const cb = (t) => s.calfB * bump(t, 0.3, 0.22);
    const calfR = (t) => s.knee + (s.ankle - s.knee) * t ** 1.05 + 0.55 * cb(t);
    prims.push(A.limb(K, Ak, calfR, part, 'leg', { leg: d, seg: 'calf' }, (t) => V.mul(fwd, -0.5 * cb(t))));
    if (Wk) Wk.legs(prims, { leg, d, part, Hp, K, Ak, thR, calfR, q });
    if (bottom === 'shorts') {
      // (sitting or kneeling, they ride out over the thigh, so there's cloth to see from the front)
      // (doing a lift they stay the same pair of shorts all the way through, whatever the legs do)
      const flat = !leg.lying && Math.abs(K[1] - Hp[1]) < 2.2 && K[2] - Hp[2] > 2.5, cut = flat ? 0.94 : s.b < 0.6 ? 0.58 : 0.52, extra = (s.b < 0.6 ? 0.75 : 0.5) + (flat ? 0.45 : 0);
      prims.push(A.limb(V.add(Hp, [0, -0.4, 0]), V.lerp(Hp, K, cut), (t) => thR(t * cut) + extra + (t < 0.2 ? 0.3 : 0), part, 'shorts', { leg: d, seg: 'shorts' }, (t) => V.mul(fwd, 0.35 * q(t * cut))));
    }
    if (leg.lying) return; // (on the lift stage the shoes are the stage's own)
    // shoes (kicks.js): built in the foot's frame; high-top shafts clear the calf
    if (HOOK.kicks) { HOOK.kicks.build(prims, { cfg: ctxCfg, s, leg, d, part, Ak, calfAt: (y) => calfR(Math.max(0, Math.min(1, (y - K[1]) / ((Ak[1] - K[1]) || 1)))) }); return; }
    // sneaker: heel->toe upper, then a sole slab; pitch tips the toe down when the heel lifts
    const p = leg.pitch || 0, cp = Math.cos(p), sp = Math.sin(p);
    const fdir = [0, sp, cp], updir = [0, -cp, sp];
    const base = V.add(Ak, V.mul(updir, -2.9));
    const at = (u, v, w) => V.add(base, V.add(V.mul(fdir, u), V.add(V.mul(updir, v), [w, 0, 0])));
    const sw = (2.55 + s.b * 0.08) * (s.m ? 1 : 0.92), fs = s.m ? 1 : 0.92;
    prims.push(A.limb(at(-1.2, 1.95, 0), at(3.7 * fs, 1.45, 0), (t) => (2.05 - 0.25 * t) * fs, part + 10, 'shoe', { leg: d, seg: 'upper' }));
    prims.push(A.sph(at(-0.4, 2.8, 0), 1.75 * fs, part + 10, 'shoe', { leg: d, seg: 'collar' }));
    prims.push(A.ell(at(1.3 * fs, 0.6, 0), [sw, 0.9, 3.9 * fs], [[1, 0, 0], updir.map((v) => -v), fdir], part + 10, 'sole', { leg: d }));
    leg._base = base; leg._fdir = fdir; leg._up = updir;
  }

  // ================================================================== MATERIALS
  const RS = { STUB: 19, FADE: 20, COIL: 21 };
  // things people hold
  const HELD = { phone: 90, screen: 91, book: 92, page: 93, rope: 94, can: 95, stick: 96, straw: 97, disc: 121, disc2: 122, ball: 123, gtr: 124, gtrd: 125, gtrn: 126, bell: 127 };
  for (const [k, c] of Object.entries({ phone: '#e4e8f0', screen: '#a9d8ff', book: '#b3413a', page: '#efe7d4', rope: '#e2493f', can: '#3f8f83', stick: '#b98650', straw: '#dcb560', disc: '#ff5b45', disc2: '#fff1dc', ball: '#ee7d33', gtr: '#e09a45', gtrd: '#5d3420', gtrn: '#a8703c', bell: '#2f63c0' })) A.FIXED[HELD[k]] = A.ramp(c);
  const isHairR = (r) => r === R.HAIR || r === RS.COIL;
  function palette(cfg) {
    const pal = {};
    const skin = A.SKINS[cfg.skin] || A.SKINS.brown;
    pal[R.SKIN] = skin;
    const hr = A.ramp(cfg.hairColor || '#2c1f1f');
    pal[R.HAIR] = hr;
    // coily hair: very dark colours get a lifted ramp so the clumps still read in shadow
    { const [h0, s0, l0] = A.rgb2hsl(A.hex2(cfg.hairColor || '#2c1f1f')); pal[RS.COIL] = l0 < 0.13 ? A.ramp(hslHex(h0, s0, 0.13)) : hr; }
    pal[RS.STUB] = { hi: A.mix(skin.hi, hr.base, 0.35), base: A.mix(skin.base, hr.base, 0.6), sh: A.mix(skin.sh, hr.sh, 0.66), deep: A.mix(skin.deep, hr.deep, 0.7), line: A.mix(skin.line, hr.line, 0.5) };
    if (cfg.hair === 'fade') pal[RS.STUB] = { hi: A.mix(skin.hi, hr.base, 0.5), base: A.mix(skin.base, hr.base, 0.72), sh: A.mix(skin.sh, hr.sh, 0.76), deep: A.mix(skin.deep, hr.deep, 0.8), line: A.mix(skin.line, hr.line, 0.6) };
    pal[RS.FADE] = { hi: A.mix(skin.hi, hr.base, 0.22), base: A.mix(skin.base, hr.base, 0.38), sh: A.mix(skin.sh, hr.sh, 0.44), deep: A.mix(skin.deep, hr.deep, 0.5), line: A.mix(skin.line, hr.line, 0.34) };
    const topC = cfg.topColor || '#dde0e8';
    pal[R.TOP] = A.ramp(topC);
    pal[R.TRIM] = A.ramp(cfg.trimColor || shade(topC, -0.12));
    pal[R.BOT] = A.ramp(cfg.bottomColor || '#30364a');
    pal[R.WAIST] = A.ramp(shade(cfg.bottomColor || '#30364a', -0.07));
    pal[R.STRIPE] = A.ramp(cfg.stripe || cfg.accent || '#3b82f6');
    pal[R.SHOE] = A.ramp(cfg.shoeColor || '#3b82f6');
    pal[R.BAND] = A.ramp(cfg.accent || '#3b82f6');
    pal[R.CAP] = A.ramp((cfg.acc && cfg.acc.capColor) || '#1f2430');
    Object.assign(pal, A.FIXED);
    if (HOOK.wear) HOOK.wear.palette(cfg, pal);
    if (HOOK.gear) HOOK.gear.palette(cfg, pal);
    if (api.HAIRKIT) api.HAIRKIT.palette(cfg, pal);
    if (api.BEARDS) api.BEARDS.palette(cfg, pal);
    if (HOOK.kicks) HOOK.kicks.palette(cfg, pal);
    return pal;
  }
  // lighten/darken by dl, holding chroma roughly steady: darkening a pastel at full HSL saturation turns baby pink into neon pink, so the saturation is capped to ~1.3x the original chroma
  function shade(hex, dl) { const [h, s, l] = A.rgb2hsl(A.hex2(hex)); const H2 = (h % 360 + 360) % 360, l2 = Math.max(0, Math.min(1, l + dl)); const C = (1 - Math.abs(2 * l - 1)) * s, room = 1 - Math.abs(2 * l2 - 1); return hslHex(H2, room > 0.02 ? Math.min(s, (C * 1.3) / room) : s, l2); }
  function hslHex(h, s, l) { s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l)); const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join(''); }

  // position along a limb's axis, and the axis point + radius there
  const axisT = (pr, m) => { const ab = V.sub(pr.b, pr.a); return Math.max(0, Math.min(1, V.dot(V.sub(m, pr.a), ab) / (V.dot(ab, ab) || 1))); };
  const axisAt = (pr, m) => { const t = axisT(pr, m); return [V.lerp(pr.a, pr.b, t), pr.rf(t)]; };
  // region + texture shift for a hit
  function material(pr, m, ctx) {
    const { cfg, s, J } = ctx, top = cfg.top || 'tee', bottom = cfg.bottom || 'shorts';
    const yy = m[1] - J.by;
    // garments, and whatever body surface they cover (so a muscle poking through a shell reads as cloth, never skin)
    const Wk = ctx.wear;
    if (pr.mat === 'gym') return pr.tex ? pr.tex(m, pr) : [pr.reg, 0];
    if (pr.mat === 'g' && HOOK.gear) return HOOK.gear.material(pr, m, ctx);
    if (pr.mat === 'k' && HOOK.kicks) return HOOK.kicks.material(pr, m, ctx);
    if (Wk) { if (pr.mat === 'w') return Wk.material(pr, m, ctx); const cov = Wk.covered(pr, m, ctx); if (cov) return cov; }
    switch (pr.mat) {
      case 'skin': {
        const acc = HOOK.gear ? HOOK.gear.norm(cfg.acc) : {};
        if (acc.hat === 'headband' && pr.headLoft) { const hb = ctx.hairDef && ctx.hairDef.band != null ? ctx.hairDef.band : -46.6; if (Math.abs(m[1] - J.hy - hb) < 0.75) return [HOOK.gear.GR.HB, 0]; }
        // sharper faces: a soft hollow under each cheekbone
        if (pr.headLoft && A.headNow().hollow) { const yl = m[1] - J.hy, ph = Math.abs(Math.atan2(m[0], m[2] - J.lean * 1.2)), u = (yl + 39.6) / 2.4; if (u > 0 && u < 1 && ph > 0.95 - 0.25 * u && ph < 1.75 - 0.5 * u) return [R.SKIN, 1]; }
        return [R.SKIN, 0];
      }
      case 'torso': {
        // bottoms
        if (bottom === 'shorts' || bottom === 'leggings') { if (yy > -19.7) return [R.BOT, 0]; if (yy > -21.0) return [R.WAIST, 0]; }
        const ax = Math.abs(m[0]);
        if (top !== 'tank' && top !== 'crop') return [R.SKIN, 0];
        const strap = ax > s.neck + 0.1 && ax < s.neck + (s.m ? 2.3 : 1.9);
        const neckline = s.m ? -29.2 : -28.6;
        const armpit = ax > s.sh - (s.m ? 2.4 : 2.0) ? -26.8 : neckline;
        let covered = yy > armpit || (strap && yy > -33.4 && ax < s.sh - 1.2);
        if (top === 'crop') { const cut = s.b > 1.4 ? -24.8 : -24.2; if (yy > cut) covered = false; if (covered && yy > cut - 0.8) return [R.TRIM, 0]; }
        if (covered) return [R.TOP, 0];
        return [R.SKIN, 0];
      }
      case 'arm': case 'hand': return [R.SKIN, pr.seg === 'bi' && J.squeeze && V.dot(V.sub(m, pr.c), pr.axes[1]) > pr.rad[1] * 0.4 ? -1 : 0];
      case 'sleeve': { if (pr.seg === 'cap') return [R.TOP, 0]; const tt = axisT(pr, m); if (pr.seg === 'sleeve' && top === 'tee' && tt > 0.8) return [R.TRIM, 0]; if (pr.seg === 'sleeve2' && tt > 0.84) return [R.TRIM, 0]; return [R.TOP, 0]; }
      case 'band': return [R.BAND, 0];
      case 'hood': return [R.TOP, 1];
      case 'leg': {
        if (bottom === 'leggings') { if (m[1] < -5.0) { if (pr.t !== 'limb') return [R.BOT, 0]; const [c, r] = axisAt(pr, m); const dx = (m[0] - c[0]) * pr.leg; return [dx > r * 0.76 && Math.abs(m[2] - c[2]) < r * 0.45 ? R.STRIPE : R.BOT, 0]; } return [R.SKIN, 0]; }
        // cross-legged the shins lie along the floor: the sock is still only the bit by the ankle
        if ((pr.leg < 0 ? J.legL : J.legR).tuck || (pr.leg < 0 ? J.legL : J.legR).lying) { const t = pr.seg === 'calf' ? axisT(pr, m) : 0; return t > 0.66 ? [t < 0.76 ? R.STRIPE : R.SOCK, 0] : [R.SKIN, 0]; }
        const sk = Wk ? Wk.sockTop : -7.2;
        if (m[1] > sk) return [m[1] < sk + 1.0 ? R.STRIPE : R.SOCK, 0];
        return [R.SKIN, 0];
      }
      case 'shorts': { const [c, r] = axisAt(pr, m); const dx = (m[0] - c[0]) * pr.leg; return [dx > r * 0.74 && Math.abs(m[2] - c[2]) < r * 0.45 ? R.STRIPE : R.BOT, 0]; }
      case 'shoe': {
        const leg = pr.leg < 0 ? J.legL : J.legR; const rel = V.sub(m, leg._base);
        const u = V.dot(rel, leg._fdir), v = V.dot(rel, leg._up), w = rel[0] * pr.leg;
        if (v > 2.2 && u > 0.2 && u < 3.0 && Math.abs(rel[0]) < 0.9) return [Math.round(u * 1.25) % 2 === 0 ? R.LACE : R.SHOE, 0];
        if (w > 1.15 && v > 0.9 && v < 2.3 && u > -1.0 && u < 2.4 && v < 1.0 + (u + 1.0) * 0.5) return [R.STRIPE, 0];
        return [R.SHOE, 0];
      }
      case 'sole': return [R.SOLE, 0];
      case 'cap': return [R.CAP, pr.brim ? 1 : 0];
      case 'phone': case 'screen': case 'book': case 'page': case 'rope': case 'can': case 'stick': case 'straw': case 'disc': case 'disc2': case 'ball': case 'gtr': case 'gtrd': case 'gtrn': case 'bell': return [HELD[pr.mat], 0];
      case 'steel': return [R.STEEL, 0];
      case 'plate': return [R.PLATE, 0];
      case 'gold': return [R.GOLD, 0];
      case 'tie': return [R.BAND, 0];
      case 'hair': { const sh = pr.tex ? pr.tex(m, ctx) : 0; if (sh === 'stub') return [RS.STUB, 0]; if (sh === 'fade') return [RS.FADE, 0]; if (sh === 'skin') return [R.SKIN, 0]; if (typeof sh === 'object') return sh; return [R.HAIR, sh]; }
      case 'stub': return [RS.STUB, pr.tex ? pr.tex(m, ctx) : 0];
      default: return [R.SKIN, 0];
    }
  }

  // which muscle group a primitive belongs to, and which neighbours get a crease line (lower|upper)
  const grp = (p) => (p.muscle === 'delt' ? 'delt' : p.seg === 'bi' ? 'bi' : p.seg === 'up' ? 'up' : p.seg === 'fore' ? 'fore' : p.seg === 'thigh' ? 'thigh' : p.seg === 'knee' ? 'knee' : p.seg === 'calf' ? 'calf' : p.muscle === 'pec' ? 'pec' : p.muscle === 'abs' ? 'abs' : p.mat === 'torso' ? 'torso' : 'x');
  const CREASE = { 'up|delt': 1, 'fore|up': 1, 'up|bi': 1, 'delt|bi': 1, 'bi|delt': 1, 'fore|bi': 2, 'bi|fore': 1, 'torso|pec': 1, 'torso|abs': 1 };
  // ================================================================== RENDER
  // Two steps. `shape` builds the figure and works out what every pixel is (the slow part); `paint` puts the light, the
  // outlines and the face on it. The last few shapes are kept: walking past a lamp only changes the light, so it only
  // paints again.
  const ARMPIT = -29.0; // (above the armpit a shoulder seam is only a soft line)
  let KEEP = 40, MODELS = 20; const kept = new Map();
  // how many to remember (the drawing threads share a clubhouse full of people between them)
  const room = (shapes, figures) => { KEEP = shapes; MODELS = figures; };
  function render(cfg, poseName = 'idle', frame = 0, opts = {}) {
    const yaw = opts.yaw != null ? opts.yaw : opts.facing ? opts.facing * 90 : 0;
    if (opts.J || opts.debug) return paint(shape(cfg, poseName, frame, yaw, opts.J), opts);
    const key = JSON.stringify([cfg, poseName, frame, yaw]); let g = kept.get(key);
    if (g) { kept.delete(key); A.setHead(cfg.gender, cfg.head); } else { g = shape(cfg, poseName, frame, yaw); if (kept.size >= KEEP) kept.delete(kept.keys().next().value); }
    kept.set(key, g);
    return paint(g, opts);
  }
  // the smallest box round everything that's been drawn (nothing outside it needs looking at)
  function boxOf(prim) { let x0 = W, x1 = -1, y0 = H, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (prim[y * W + x] >= 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } return [Math.max(0, x0 - 1), Math.max(0, y0 - 1), Math.min(W - 1, x1 + 1), Math.min(H - 1, y1 + 1)]; }
  // the pieces somebody's made of, in this pose. They're the same from every side (all but a beard and studs, which are
  // set for the angle), so the last few are kept too: turning round only draws them again
  const models = new Map();
  function model(cfg, poseName, frame, yaw, J0) {
    const front = Math.cos((yaw * Math.PI) / 180) > 0.2, acc = cfg.acc || {}, set = !!cfg.beard || !!acc.ears || !!J0;
    const key = set ? '' : JSON.stringify([cfg, poseName, frame, front]), was = set ? null : models.get(key);
    if (was) { models.delete(key); models.set(key, was); return was; }
    const s = A.spec(cfg.gender, cfg.build);
    const J = J0 || pose(s, poseName, frame); J.pose = J.near || poseName; J.hy -= A.headNow().up; // (a longer face sits a touch higher)
    J.yaw = yaw;
    const rctx = { front }, prims = build(cfg, J, s, rctx), m = { s, J, prims, wear: rctx.wear, keep: !set };
    if (!set) { if (models.size >= MODELS) { const [k0, m0] = models.entries().next().value; models.delete(k0); m0.keep = false; for (const q of m0.prims) q.rows = null; } models.set(key, m); }
    return m;
  }
  function shape(cfg, poseName, frame, yaw, J0) {
    A.setHead(cfg.gender, cfg.head);
    const { s, J, prims, wear, keep } = model(cfg, poseName, frame, yaw, J0), view = A.makeView(yaw), B = A.raster(prims, view, keep);
    const hairDef = HAIRS[cfg.hair] || HAIRS.crop;
    return finish(prims, B, { cfg, s, J, view, hairDef, yaw, wear });
  }
  // the shapes are down: what every pixel is made of, the seams, the smoothed surfaces, the creases
  function finish(prims, B, ctx) {
    const { cfg, s, J } = ctx, N = W * H, np = prims.length, prim = B.prim, BZ = B.z, pal = palette(cfg);
    // where a sleeve's rounded elbow or fold only just reaches the next column it would leave one pixel sticking out of the outline: trim those
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, k = prim[i]; if (k < 0 || !prims[k].wl || prims[k].piece === 'string' || prims[k].piece === 'knot' || prims[k].wp === 'toggle') continue;
      if (prim[i - W] < 0 && prim[i + W] < 0 && (prim[i - 1] < 0) !== (prim[i + 1] < 0)) prim[i] = -1;
    }
    // what each shape is like, as plain numbers (asked for every pixel)
    const F = new Uint16Array(np), lay = new Float32Array(np);
    for (let k = 0; k < np; k++) { const q = prims[k]; F[k] = (q.curl ? 1 : 0) | (q.crisp ? 2 : 0) | (q.sharp ? 4 : 0) | (q.t === 'stamp' ? 8 : 0) | (q.nohem ? 16 : 0) | (q.thin ? 32 : 0) | (q.fly ? 64 : 0) | (q.leather ? 128 : 0) | (q.sheen ? 256 : 0) | (q.snug ? 512 : 0); lay[k] = q.lay || 0; }
    const box = boxOf(prim), [X0, Y0, X1, Y1] = box;
    const reg = new Int8Array(N), shift = new Int8Array(N), part = new Int8Array(N), soft = new Uint8Array(N);
    // a texture may also hand back a strand id (+ the shade of the gap): wherever two strands meet on screen we
    // draw exactly one pixel of gap, so braids get crisp partings at any angle instead of patchy painted stripes
    // garments use up to three id fields (seams/zips, pockets/flaps, piping/stripes), each with its own line colour;
    // gapR -1 = an invisible boundary, -2 = same colour one tone darker. Pieces of one garment (sleeve vs body, hood
    // vs back) also get a seam where they meet on screen.
    const tone = new Int8Array(N).fill(-1);
    const NF = 3, sid = new Int16Array(N * NF).fill(-1), gapR = new Int8Array(N * NF), gapSh = new Int8Array(N * NF);
    for (let i = 0; i < N; i++) { const k = prim[i]; if (k < 0) continue; const pr = prims[k]; part[i] = pr.part; soft[i] = pr.soft === 2 ? 2 : pr.soft ? 1 : 0; if (F[k] & 8) { const c = pr.codes[B.code[i]]; reg[i] = c[0]; tone[i] = c[1]; continue; } const res = material(pr, [B.mx[i], B.my[i], B.mz[i]], ctx); reg[i] = res[0]; shift[i] = res[1]; for (let f = 0; f < NF && res.length > 2 + f * 3; f++) { sid[i * NF + f] = res[2 + f * 3]; gapR[i * NF + f] = res[3 + f * 3]; gapSh[i * NF + f] = res[4 + f * 3] || 0; } }
    const r0 = reg.slice(), s0 = shift.slice(), minT = new Int8Array(N);
    // gap -2: keep the cloth colour but sink the pixel into shadow (tone 2+gs at least), so seams read on any colour
    const line = (i, gr, gs) => { if (gr === -1) return false; if (gr === -2) { reg[i] = r0[i]; shift[i] = s0[i]; minT[i] = 2 + gs; } else { reg[i] = gr; shift[i] = gs; } return true; };
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const i = y * W + x, ki = prim[i]; if (ki < 0) continue; const pi = prims[ki];
      let done = false;
      for (let q = 0; q < 2 && !done; q++) {
        const j = q === 0 ? (x + 1 < W ? i + 1 : -1) : (y + 1 < H ? i + W : -1);
        if (j < 0) continue; const kj = prim[j]; if (kj < 0) continue;
        if (kj === ki) { for (let f = 0; f < NF; f++) { const a = sid[i * NF + f], b = sid[j * NF + f]; if (a >= 0 && b >= 0 && a !== b && line(i, gapR[i * NF + f], gapSh[i * NF + f])) { done = true; break; } } }
        else { const pj = prims[kj]; if (pi.cloth && pi.cloth === pj.cloth && pi.piece !== pj.piece && pi.seam && Math.abs(BZ[j] - BZ[i]) < 1.6 && line(i, pi.seam[0], pi.seam[0] === -2 && pi.cloth !== 'bot' && B.my[i] - J.by < ARMPIT ? Math.min(1, pi.seam[1]) : pi.seam[1])) done = true; }
      }
    }
    // smooth normals inside each surface group so bands stay clean
    const nx = new Float32Array(N), ny = new Float32Array(N), nz = new Float32Array(N), BX = B.nx, BY = B.ny, BN = B.nz;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const i = y * W + x, ki = prim[i]; if (ki < 0) continue;
      if (F[ki] & 4) { nx[i] = BX[i]; ny[i] = BY[i]; nz[i] = BN[i]; continue; }
      let ax = 0, ay = 0, az = 0; const ri = reg[i], pa = part[i], zi = BZ[i], ci = F[ki] & 1;
      const rad = ri === R.SKIN && pa !== P.HEAD ? 2 : 1;
      for (let dy = -rad; dy <= rad; dy++) { const Y = y + dy; if (Y < 0 || Y >= H) continue; for (let dx = -rad; dx <= rad; dx++) { const X = x + dx; if (X < 0 || X >= W) continue; const j = Y * W + X, kj = prim[j]; if (kj < 0 || part[j] !== pa || reg[j] !== ri) continue; const dz = BZ[j] - zi; if (dz > 1.2 || dz < -1.2) continue; if (kj !== ki && (ci || F[kj] & 1)) continue; const far = (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy), wgt = far === 0 ? 3 : far > 2 ? 0.5 : 1; ax += BX[j] * wgt; ay += BY[j] * wgt; az += BN[j] * wgt; } }
      const l = Math.hypot(ax, ay, az) || 1; nx[i] = ax / l; ny[i] = ay / l; nz[i] = az / l;
    }
    // creases between muscle forms (delt/biceps, pecs, abs, elbow) for anyone with some size
    // (a crease is an unbroken line: it starts where two forms meet at a clear angle, follows the join from there, and
    // a lone pixel is dropped). They're where the forms are, whatever the light: worked out here, drawn in `paint`
    let crease = null;
    if (s.b > 0.55 || J.flex > 0) {
      const cr = new Int8Array(N), sure = new Uint8Array(N), gr = prims.map(grp), NB = [-W, -1, 1];
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const i = y * W + x; if (prim[i] < 0 || reg[i] !== R.SKIN) continue;
        const gi = gr[prim[i]];
        for (let q = 0; q < 3; q++) {
          if ((q === 0 && y === 0) || (q === 1 && x === 0) || (q === 2 && x === W - 1)) continue; const j = i + NB[q]; if (prim[j] < 0 || part[j] !== part[i] || reg[j] !== R.SKIN) continue;
          const gj = gr[prim[j]]; if (gi === gj) continue;
          const lv = CREASE[gi + '|' + gj]; if (!lv || BZ[i] >= BZ[j] + 0.2) continue;
          const dot = BX[i] * BX[j] + BY[i] * BY[j] + BN[i] * BN[j];
          cr[i] = Math.max(cr[i], lv); if (dot < 0.86) sure[i] = 1;
        }
      }
      const near = (x, y) => { let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && x + dx >= 0 && y + dy >= 0 && x + dx < W && y + dy < H && sure[(y + dy) * W + x + dx]) n++; return n; };
      for (let q = 0; q < 2; q++) { const add = []; for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = y * W + x; if (cr[i] && !sure[i] && near(x, y)) add.push(i); } for (const i of add) sure[i] = 1; }
      crease = []; for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = y * W + x; if (sure[i] && near(x, y)) crease.push(i, 2 + cr[i]); }
    }
    return { prims, B, ctx, pal, F, lay, box, reg, shift, part, soft, stamps: tone, minT, nx, ny, nz, crease, snug: F.some((v) => v & 512), mixes: new Map() };
  }
  // the light on it, the creases and outlines, the face
  const SKIN_TH = [2, 0.72, 0.25, -0.22], HAIR_TH = [0.8, 0.6, 0.2, -0.22], SOLE_TH = [2, 0.55, 0.0, -0.5], LEATHER_TH = [0.93, 0.7, 0.24, -0.2], SHEEN_TH = [0.84, 0.6, 0.2, -0.22], CLOTH_TH = [2, 0.66, 0.22, -0.2];
  function paint(g, opts) {
    const { prims, B, ctx, pal, F, lay, box, reg, shift, part, soft, minT, nx, ny, nz } = g, { J, yaw } = ctx, N = W * H, prim = B.prim, BZ = B.z, [X0, Y0, X1, Y1] = box;
    const tone = g.stamps.slice();
    // (the same few mixes, over and over)
    const mix = (a, b, t) => { const k = a + b + t; let v = g.mixes.get(k); if (!v) g.mixes.set(k, (v = A.mix(a, b, t))); return v; };
    // light from the upper left of the camera, swinging toward whichever way the face points so faces stay lit
    const sy = Math.sin((yaw * Math.PI) / 180), cy0 = Math.cos((yaw * Math.PI) / 180);
    // opts.light: where the room's key light comes from, in the sprite's view space (x right, y down, z toward us);
    // by default the light sits up-left of the camera, swinging toward whichever way the face points so faces stay lit
    const LL = opts.light ? (() => { const v = opts.light, n = Math.hypot(...v) || 1; return v.map((a) => a / n); })()
      : (() => { const v = [-0.5 + 0.95 * Math.max(0, sy), -0.64, 0.6 + 0.15 * Math.abs(sy) - 0.2 * Math.max(0, -cy0)]; const n = Math.hypot(...v); return v.map((a) => a / n); })();
    const L0 = LL[0], L1 = LL[1], L2 = LL[2];
    // cel tones
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const i = y * W + x, ki = prim[i]; if (ki < 0) continue; const fk = F[ki]; if (fk & 8) continue;
      const I = nx[i] * L0 + ny[i] * L1 + nz[i] * L2, r = reg[i], pr = prims[ki], hr = isHairR(r);
      // nylon (windbreakers, bombers) catches a bright sheen; everything else tops out at the highlight tone
      const th = r === R.SKIN ? SKIN_TH : hr ? HAIR_TH : r === R.SOLE || r === R.LACE || r === R.SOCK ? SOLE_TH : fk & 128 ? LEATHER_TH : fk & 256 ? SHEEN_TH : CLOTH_TH;
      let t = I > th[0] ? 0 : I > th[1] ? 1 : I > th[2] ? 2 : I > th[3] ? 3 : 4;
      if (pr.toneOf) { tone[i] = pr.toneOf(nx[i], ny[i], nz[i], I, B.mx[i], B.my[i], B.mz[i], shift[i]); continue; } // (gym equipment: every face its own flat tone)
      const fl = pr.flatten; if (fl != null) t = 2 + Math.round((t - 2) * fl); // patterned surfaces: their own pattern carries the light
      if (r === R.SKIN && t === 0) t = 1;
      // coily hair: in shadow only the light clumps show, so the dark side never turns into a black hole
      const sft = soft[i] === 1 && t >= 3 && shift[i] > 0 ? 0 : shift[i];
      t = Math.max(hr || (fk & 256 && t + sft === 0) ? 0 : 1, Math.min(4, t + sft));
      if (soft[i] === 2 && t > 3) t = 3;
      if (minT[i] && t < minT[i]) t = Math.min(4, minT[i]);
      tone[i] = t;
    }
    // (every pixel's four neighbours, always in this order: right, left, below, above. -1: off the edge)
    const nbr = (i, x, y, q) => (q === 0 ? (x + 1 < W ? i + 1 : -1) : q === 1 ? (x > 0 ? i - 1 : -1) : q === 2 ? (y + 1 < H ? i + W : -1) : y > 0 ? i - W : -1);
    // remove lonely pixels
    const cnt = new Uint8Array(8);
    for (let pass = 0; pass < 2; pass++) for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const i = y * W + x, ti = tone[i]; if (ti < 0 || F[prim[i]] & 2) continue; // crisp surfaces (braids) keep every pixel of their pattern
      let same = 0, n = 0; cnt.fill(0);
      for (let q = 0; q < 4; q++) { const j = nbr(i, x, y, q); if (j < 0 || tone[j] < 0 || reg[j] !== reg[i] || part[j] !== part[i]) continue; n++; if (tone[j] === ti) same++; else cnt[tone[j]]++; }
      if (same === 0 && n >= 3) { let best = 0; for (let k = 1; k < 8; k++) if (cnt[k] > cnt[best]) best = k; if (cnt[best] >= 2) tone[i] = best; }
    }
    for (let y = Y0; y <= Y1; y++) for (let x = Math.max(1, X0); x <= Math.min(W - 2, X1); x++) {
      const i = y * W + x, l = i - 1, r2 = i + 1; if (tone[i] < 0 || tone[l] < 0 || tone[r2] < 0) continue;
      if (tone[l] === tone[r2] && tone[i] !== tone[l] && reg[l] === reg[i] && reg[r2] === reg[i] && part[l] === part[i] && part[r2] === part[i] && reg[i] === R.SKIN) tone[i] = tone[l];
    }
    // hair hanging beside the jaw doesn't catch a stray highlight along the edge of the face
    for (let y = Math.max(1, Y0); y <= Y1; y++) for (let x = Math.max(1, X0); x <= Math.min(W - 2, X1); x++) {
      const i = y * W + x; if (tone[i] < 0 || tone[i] > 1 || part[i] !== P.HAIR || !isHairR(reg[i]) || F[prim[i]] & 1 || B.my[i] - J.hy < -42) continue;
      const nx1 = part[i - 1] === P.HEAD && tone[i - 1] >= 0 ? i + 1 : part[i + 1] === P.HEAD && tone[i + 1] >= 0 ? i - 1 : part[i - W] === P.HEAD && tone[i - W] >= 0 ? i + W : -1;
      if (nx1 >= 0 && nx1 < N && part[nx1] === P.HAIR && tone[nx1] >= 2) tone[i] = 2;
    }
    // each curl is its own little ball: shade the edge where one tucks behind another
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const i = y * W + x; if (tone[i] < 0 || !(F[prim[i]] & 1)) continue;
      for (let q = 0; q < 4; q++) { const j = nbr(i, x, y, q); if (j < 0 || tone[j] < 0 || prim[j] === prim[i] || !(F[prim[j]] & 1)) continue; if (BZ[j] > BZ[i] + 0.35) { tone[i] = Math.min(4, Math.max(tone[i] + 1, 3)); break; } }
    }
    if (g.crease) for (let k = 0; k < g.crease.length; k += 2) { const i = g.crease[k]; if (g.crease[k + 1] > tone[i]) tone[i] = g.crease[k + 1]; }
    // hems cast a one-pixel shadow on whatever layer they hang over (tee over jeans, jacket over hoodie, sleeve over arm)
    for (let y = Y1; y > Math.max(0, Y0); y--) for (let x = X0; x <= X1; x++) {
      const i = y * W + x, j = i - W; if (tone[i] < 0 || tone[j] < 0) continue;
      if (lay[prim[j]] > lay[prim[i]] && BZ[j] > BZ[i] + 0.12 && !(F[prim[i]] & 16)) tone[i] = Math.min(4, Math.max(tone[i] + 1, 3));
    }
    const out = new Array(N).fill(null);
    for (let i = 0; i < N; i++) if (tone[i] >= 0) out[i] = (pal[reg[i]] || pal[R.SKIN])[TN[tone[i]]] || pal[reg[i]].base;
    // contour lines where one part passes in front of another
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const i = y * W + x; if (tone[i] < 0) continue; const a = part[i], ri = reg[i];
      for (let q = 0; q < 4; q++) {
        const j = nbr(i, x, y, q); if (j < 0 || tone[j] < 0) continue;
        const b = part[j]; if (b === a && ri !== R.SKIN) continue;
        const dz = BZ[j] - BZ[i];
        // the two trouser legs: a crease runs between them even where they touch side by side
        if (((a === P.LGL && b === P.LGR) || (a === P.LGR && b === P.LGL)) && (dz > 0.35 || (dz > -0.35 && (q === 0 || q === 2)))) { const rp = pal[ri] || pal[R.SKIN]; out[i] = mix(rp.deep, rp.line, 0.45); break; }
        if (b !== a && dz > 1.1) {
          if ((a === P.HEAD && b === P.NECK) || (a === P.NECK && b === P.HEAD)) continue;
          if (b === P.HAIR && F[prim[j]] & 32) continue; // (a single curl on the skin stays a clean line)
          if (a === P.HEAD && b === P.HAIR) { out[i] = pal[ri].sh; break; }
          if (a === P.NECK && b === P.HAIR) { out[i] = pal[ri].sh; break; }
          if (a === P.BODY && b === P.NECK) continue;
          const rp = pal[ri] || pal[R.SKIN];
          // over the shoulder the sleeve and the body are one run of cloth, and a raised arm pulls its sleeve and the body of the shirt into one sweep of cloth: only a soft fold between them
          { const pi = prims[prim[i]], pj = prims[prim[j]], c = pi.cloth && pi.cloth === pj.cloth ? pi.arm || pj.arm : 0; if (c && (pi.piece === 'body' || pj.piece === 'body') && (B.my[i] - J.by < ARMPIT || (c < 0 ? J.armL : J.armR).e[1] - J.by < -26.9)) { out[i] = rp.sh; break; } }
          out[i] = isHairR(ri) || ri === R.BOT || ri === R.PLATE || ri === R.SHOE || (ri >= 70 && ri <= 75) || ri === RS.STUB || ri === RS.FADE ? rp.line : rp.deep;
          break;
        }
        if (b === a && ri === R.SKIN && (reg[j] === R.TOP || reg[j] === R.TRIM || reg[j] === R.BOT) && dz > 0.25 && q !== 2) { out[i] = pal[R.SKIN].sh; break; }
      }
    }
    // silhouette outline (soft on the lit side)
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const i = y * W + x; if (tone[i] >= 0) continue;
      let best = -1, bz = -1e9, lit = false;
      // the outline softens on whichever side faces the light
      for (let q = 0; q < 4; q++) { const j = nbr(i, x, y, q); if (j >= 0 && tone[j] >= 0 && BZ[j] > bz && !(F[prim[j]] & 64)) { bz = BZ[j]; best = j; lit = (q === 0 ? -1 : q === 1 ? 1 : 0) * L0 + (q === 2 ? -1 : q === 3 ? 1 : 0) * L1 > 0.15; } }
      if (best >= 0) { const rp = pal[reg[best]] || pal[R.SKIN]; out[i] = lit && !isHairR(reg[best]) && reg[best] !== RS.STUB && reg[best] !== RS.FADE ? mix(rp.line, rp.deep, 0.32) : rp.line; }
    }
    // (hair made of separate ropes: a pinhole right through it, one or two pixels, closes up)
    if (g.snug) for (let i = W; i < N - W; i++) {
      if (out[i]) continue; const x = i % W; if (!x || x > W - 3) continue; const nb = (j) => [j - 1, j + 1, j - W, j + W].filter((k) => !out[k]), a = nb(i);
      if (!a.length || (a.length === 1 && a[0] > i && nb(a[0]).length === 1)) { let near = false; for (const j of [i - W, i - 1, i + 1, i + W]) for (const k of [j, j - 1, j + 1, j - W, j + W]) if (B.prim[k] >= 0 && prims[B.prim[k]].snug) near = true; if (near) { out[i] = pal[RS.COIL].line; if (a.length) out[a[0]] = out[i]; } }
    }
    if (!opts.noFace) face(out, B, prims, ctx, pal, opts);
    out.tone0 = tone; overlays(out, B, prims, ctx, pal, opts); delete out.tone0;
    if (typeof EXTRA !== 'undefined') EXTRA(out, B, prims, ctx, pal, opts);
    if (opts.debug) { out.part = part; out.reg = reg; out.prim = B.prim; out.prims = prims; out.B = B; }
    out.tone = tone; // light band per pixel (0 brightest .. 4 deepest, -1 outline) so the world can colour light by band
    return out;
  }

  // ================================================================== FOOD
  // each is drawn whole, then with a bite (or a few sips) gone. tip: the column that goes to the mouth; grip: the column over the fist
  const FCOL = { y: '#f9d84f', Y: '#d8a62b', o: '#fff4cf', O: '#ecd9a0', k: '#5c3d12', w: '#eef0f4', W: '#c3c9d6', p: '#e59ac0', P: '#c0709c', x: '#ff5f6d', g: '#3f8f3a', r: '#e0414b', R: '#ff8f92', d: '#a5262f', c: '#f7ecca', C: '#d9c792', b: '#b86a2e', B: '#e6a45c', D: '#85451a', m: '#f0c79c', M: '#cf9a68', n: '#4a2c17', N: '#6f4425', e: '#f3f5f9', E: '#cfd5e0' };
  const FOOD = {
    banana: { tip: 2, grip: 2, hold: 3, at: [['..o..', '.ooO.', '.ooO.', 'yooOy', 'yYoYy', '.yyY.', '.yYY.'], ['.o.O.', '.ooO.', 'yooOy', 'yYoYy', '.yyY.', '.yYY.'], ['.o.O.', 'yooOy', 'yYoYy', '.yyY.', '.yYY.']] },
    apple: { tip: 2, grip: 2, at: [['.rkr.', 'rRrrr', 'rRrrd', 'rrrrd', '.rdd.'], ['..crr', 'ccCrr', 'rcCrd', 'rrrrd', '.rdd.'], ['..kr.', '.ccCr', '.ccCd', 'rccCd', '.rdd.']] },
    drum: { tip: 2, grip: 2, hold: 3, at: [['.bBb.', 'bBBbD', 'bBbbD', 'bbbbD', '.bDD.', '..w..', '..w..', '.wWw.'], ['.m.b.', 'mmMbD', 'bmMbD', 'bbbbD', '.bDD.', '..w..', '..w..', '.wWw.'], ['..w..', '.mwM.', 'mmwMD', 'bmMbD', '.bDD.', '..w..', '..w..', '.wWw.']] },
    shake: { tip: 2, grip: 2, at: [['..x..', '..x..', 'wwwww', 'wppPw', 'wppPW', 'wppPW', '.pPP.'], ['..x..', '..x..', 'wwwww', 'weeEw', 'wppPW', 'wppPW', '.pPP.'], ['..x..', '..x..', 'wwwww', 'weeEw', 'weeEW', 'wppPW', '.pPP.']] },
    burger: { tip: 3, grip: 3, at: [['.BBBBB.', 'BBoBBBb', 'gRgggRg', 'NNNNNNN', 'yNNNyNN', 'bBBBBbb', '.bbbbb.'], ['..oBBB.', '..oBBBb', '.ogggRg', '..NNNNN', '.oNNyNN', '..BBBbb', '..bbbb.'], ['....BB.', '....BBb', '...ogRg', '....NNN', '...oyNN', '....Bbb', '....bb.']] },
    corn: { tip: 2, grip: 2, hold: 2, at: [['.yy.', 'yYyY', 'YyYy', 'yYyY', 'YyYy', '.gg.', '.gg.'], ['.oo.', 'oOyY', 'OoYy', 'yYyY', 'YyYy', '.gg.', '.gg.'], ['.oo.', 'oOoO', 'OoOo', 'oOyY', 'YyYy', '.gg.', '.gg.']] },
    mallow: { tip: 1, grip: 1, hold: 2, at: [['ooO', 'oMO', 'MMm', '.b.', '.b.', '.b.'], ['.oO', '.MO', '.Mm', '.b.', '.b.', '.b.'], ['...', '..O', '..m', '.b.', '.b.', '.b.']] },
    coffee: { tip: 2, grip: 5, hold: 0, at: [['enNne..', 'eeeEEE.', 'eeeE.E.', 'eeeEEE.', '.eEE...']], up: ['eeeee..', 'eeeEEE.', 'eeeE.E.', 'eeEEEE.', '.eEE...'] },
  };
  // ================================================================== OVERLAYS (logo, drawstrings, shades)
  function overlays(out, B, prims, ctx, pal, opts) {
    const { J, view, cfg, s } = ctx;
    const proj = (p) => { const v = view.to(p); return [Math.round(v[0] + (view.tx || 0) + AX - 0.5), Math.round(v[1] + (view.ty || 0) + AY - 0.5), v[2]]; };
    const regAt = (X, Y) => { if (X < 0 || Y < 0 || X >= W || Y >= H) return -1; const k = B.prim[Y * W + X]; return k; };
    const facing = (n) => view.to(n)[2];
    // the V on the plain tee: placed pixel by pixel, a shorter one when the chest is turned, so it never breaks up
    if (HOOK.wear && ctx.wear && ctx.wear.top && ctx.wear.top.G.logo === 'V' && cfg.logo !== false) {
      const n = facing([0.5, 0, 0.87]), chest = ctx.wear.top, ph = Math.atan2(3.6, 5), q = chest.p(-27.4, ph), [X, Y] = proj([q * Math.sin(ph), -28.9 + J.by, q * Math.cos(ph) + J.lean * 0.8]);
      const F = n > 0.72 ? [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2], [1, 3]] : n > 0.3 ? [[0, 0], [2, 0], [0, 1], [2, 1], [1, 2]] : [];
      const on = F.map(([dx, dy]) => [X + dx - 1, Y + dy]).filter(([x, y]) => { const k = regAt(x, y); return k >= 0 && prims[k].wl === 'top' && prims[k].wp === 'body'; }), pl = pal[HOOK.wear.RG.PR4];
      if (on.length === F.length) { const dark = on.filter(([x, y]) => out.tone0[y * W + x] >= 3).length * 2 > on.length; for (const [x, y] of on) out[y * W + x] = dark ? pl.sh : pl.base; }
    }
    if (ctx.wear && ctx.wear.art) ctx.wear.art(out, B, prims, ctx, pal);
    // shorts drawstrings
    if (cfg.bottom === 'shorts' && facing([0, 0, 1]) > 0.5) for (const d of [-1, 1]) { const [X, Y] = proj([d * 1.1, -20.6 + J.by, s.waistD + 0.15]); const k = regAt(X, Y); if (k >= 0 && prims[k].mat === 'torso') out[Y * W + X] = '#dfe2e8'; }
    // little things in someone's hands, drawn pixel by pixel: food, a phone, an open book
    const stamp = (map, FC, ox, oy) => {
      map.forEach((line, yy) => [...line].forEach((ch, xx) => { if (ch !== '.') { const x = ox + xx, y = oy + yy; if (x >= 0 && y >= 0 && x < W && y < H) out[y * W + x] = FC[ch]; } }));
      map.forEach((line, yy) => [...line].forEach((ch, xx) => { if (ch !== '.') return; const nb = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, c]) => (map[yy + a] || '')[xx + c] && (map[yy + a] || '')[xx + c] !== '.'); const x = ox + xx, y = oy + yy; if (nb && x >= 0 && y >= 0 && x < W && y < H && B.prim[y * W + x] < 0) out[y * W + x] = '#1b1310'; }));
    };
    if (J.prop === 'food' && J.armR._fist) {
      const fc = J.armR._fist, [X, Y] = proj(V.add(fc, [0, 0, s.fist * 0.6])), zf = view.to(fc)[2] + s.fist + 0.6;
      const kind = String(opts.food || 'banana').replace(/\d/, ''), had = +(/\d/.exec(opts.food || '') || [0])[0], set = FOOD[kind] || FOOD.banana, map = J.bite >= 2 && set.up ? set.up : set.at[Math.min(had, set.at.length - 1)];
      const h = map.length, wd = map[0].length, tx = set.tip, m = out.mouth;
      // (at the mouth it's placed by the mouth: its top goes exactly where the lips are, whichever way they're facing)
      const lip = J.bite >= 2 && m, ox = lip ? m.x - tx + (m.s > 0.55 ? 1 : m.s < -0.55 ? -1 : 0) : X - set.grip, oy = lip ? m.y + (J.bite === 3 && !set.up && kind !== 'shake' ? 1 : 0) : Y - h + 3;
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < wd; xx++) {
        const ch = map[yy][xx], x = ox + xx, y = oy + yy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x, p = B.prim[i] >= 0 ? prims[B.prim[i]] : null;
        if (p && B.z[i] > zf) continue; // (behind something, or behind them)
        if (ch === '.') { const nb = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([q, c]) => (map[yy + q] || '')[xx + c] && (map[yy + q] || '')[xx + c] !== '.'); if (nb && !p) out[i] = '#1b1310'; else if (nb && p.mat !== 'hand' && !(p.headLoft && y <= oy + 1)) out[i] = A.mix(out[i] || '#1b1310', '#1b1310', 0.5); continue; }
        // fingers close over the end they're holding
        if (p && p.mat === 'hand' && yy >= h - (set.hold || 2)) continue;
        out[i] = FCOL[ch];
      }
    }
    const skin = pal[R.SKIN], front = view.c > 0.2;
    if (J.prop === 'phone' && front) { const [X, Y] = proj(V.add(J.armR._fist, [-0.9, -1.9, 0.6])); stamp(['.oooo.', 'oppppo', 'opkkpo', 'oppppo', 'oppppo', 'oPppPo', 'sPPPPs', 'ss..ss'], { o: '#262b38', p: '#e6eaf2', P: '#b9c0ce', k: '#3a4152', s: skin.base }, X - 3, Y - 5); }
    if (J.prop === 'book' && front) {
      const l = J.armL._fist, r = J.armR._fist, [X, Y] = proj([(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2 + 1.5]);
      const FC = { e: '#f3ead6', b: '#2f63bd', B: '#4a83dd', d: '#23498c', y: '#f2c14e', s: skin.base, S: skin.sh };
      stamp([J.page ? '.....eee.....' : '.............', '.eeeeedeeeee.', 'bBBBBBdBBBBBb', 'bBbbbbdbbbbBb', 'bBbbbbdbyyybb', 'bbbbbbdbbbbbb', 'bbbbbbdbyybbb', 'sbbbbbdbbbbbs', 'sSbbbbdbbbbSs', '.s.........s.'], FC, X - 6, Y - 7);
    }
  }

  // ================================================================== FACE (glyphs placed at projected anchors)
  // resting expressions (cfg.expr) -> the face code that draws them
  const EXPR = { neutral: 'normal', smile: 'smile', grin: 'grin', smirk: 'smug', chill: 'chill', mean: 'mean', wink: 'wink', pout: 'pout', tongue: 'tongue' };
  const EXPR_NAMES = { neutral: 'Neutral', smile: 'Smile', grin: 'Grin', smirk: 'Smirk', chill: 'Chill', mean: 'Mean mug', wink: 'Wink', pout: 'Pout', tongue: 'Silly' };
  function face(out, B, prims, ctx, pal, opts) {
    const { J, view, cfg } = ctx;
    // the resting face is the avatar's own expression; the sim's moments (talk, laugh, sleep...) play over it
    const raw = opts.face || 'normal', fem = cfg.gender === 'f';
    const f = raw === 'normal' ? (EXPR[cfg.expr] || 'normal') : raw;
    const S = pal[R.SKIN], Hh = pal[R.HAIR];
    const IRIS = '#3a2418', PUP = '#140b08', GL = '#ffffff', IR2 = '#7a5a48';
    // lip and blush colours come from the skin, so they sit naturally on every tone (no pink dots on deep skin)
    const sl = A.rgb2hsl(A.hex2(S.base))[2], darkSkin = sl < 0.5;
    const hairy = !fem && (cfg.beard === 'full' || cfg.beard === 'goatee') && A.rgb2hsl(A.hex2(cfg.beardColor || cfg.hairColor || '#2c1f1f'))[2] < 0.5; // (a mouth has to show in a dark beard)
    const MOUTH = hairy ? A.mix(S.base, darkSkin ? '#8f4a4a' : '#b8625c', 0.6) : fem ? (darkSkin ? A.mix(S.deep, '#6e2430', 0.5) : '#a8464a') : darkSkin ? A.mix(S.deep, S.line, 0.5) : A.mix(S.deep, '#9a4a40', 0.5);
    // lower lip: on light skin a soft pink; on deeper skin a touch darker and warmer than the skin (lighter/pinker reads as a spot)
    const LIPL = fem ? (darkSkin ? A.mix(S.sh, '#6f3036', 0.32) : A.mix(S.base, '#c76f6a', 0.75)) : null;
    const lipRow = (cols, w, y) => { if (!LIPL) return; if (w >= 4) { put(cols[1], y, LIPL); put(cols[2], y, LIPL); } else if (w >= 3) put(cols[1], y, LIPL); };
    const BLUSH = A.mix(S.base, '#e9907f', darkSkin ? 0.3 : 0.62);
    const TONGUE = '#d9606c', TEETH = '#f6f4ef', DARKM = '#3b1612';
    const isFace = (X, Y) => { if (!(X >= 0 && Y >= 0 && X < W && Y < H)) return false; const k = B.prim[(Y | 0) * W + (X | 0)]; if (!(k >= 0)) return false; const pr = prims[k]; return !!(pr && (pr.headLoft || pr.nose || pr.beard)); };
    const put = (X, Y, c) => { if (isFace(X, Y)) out[(Y | 0) * W + (X | 0)] = c; }; put.on = isFace;
    const hy = J.hy, hz = J.lean * 1.2;
    // anchor at head angle phi (deg), model height y; returns screen px + facing amount
    const anchor = (phiDeg, y, inset = 0) => {
      const ph = (phiDeg * Math.PI) / 180, r = A.headR(ph, y) - inset;
      const p = [Math.sin(ph) * r, y + hy, Math.cos(ph) * r + hz];
      const v = view.to(p), nrm = view.to([Math.sin(ph), 0, Math.cos(ph)]);
      return { x: v[0] + AX, y: v[1] + AY, nz: nrm[2], nx: nrm[0] };
    };
    const yaw = ((view.yaw % 360) + 360) % 360;
    // ---- eyes
    for (const side of [-1, 1]) {
      const a = anchor(side * 29, -41.6);
      if (a.nz < 0.1) continue;
      const ew = HOOK.gear ? HOOK.gear.norm(cfg.acc).eyes : null;
      if (ew === 'shades' || ew === 'slim') { drawBrow(side); continue; }
      const wide = a.nz > 0.6;
      const back = !wide && a.nz < 0.62 ? (a.nx > 0 ? -1 : 1) * (a.nz < 0.5 ? 1 : 0) : 0;
      const cx = wide ? Math.round(a.x - 1) : Math.round(a.x - 0.5) + back, cy = Math.round(a.y - 1.5);
      const look = Math.sign(Math.sin((yaw * Math.PI) / 180)) || 0; // turned eyes look where the head points
      const winkHere = f === 'wink' && side === (yaw > 180 ? 1 : -1);
      if (f === 'blink' || f === 'sleep' || f === 'strain' || f === 'sip' || f === 'calm') {
        const w = wide ? 2 : 1; for (let k = 0; k < w; k++) put(cx + k, cy + 1, PUP);
        if (f === 'strain') for (let k = 0; k < w; k++) put(cx + k, cy, S.deep);
        if (f === 'sleep' && wide) put(cx + (side < 0 ? 0 : 1), cy + 2, S.sh);
      } else if (f === 'happy' || f === 'laugh' || winkHere) {
        if (wide) { put(cx, cy + 1, PUP); put(cx + 1, cy + 1, PUP); put(cx - 1, cy + 2, PUP); put(cx + 2, cy + 2, PUP); }
        else { put(cx, cy + 1, PUP); put(cx - look, cy + 2, PUP); put(cx + look, cy + 2, PUP); }
      } else if (f === 'chill') {
        // heavy, relaxed lids: the lid line sits across the top of the eye, only the lower half of the eye shows
        const pc = look > 0 ? 1 : look < 0 ? 0 : 1, lid = A.mix(S.deep, PUP, 0.55);
        if (wide) {
          const yl = fem ? cy + 1 : cy + 1;
          put(cx - (side < 0 ? 1 : 0), yl, lid); put(cx, yl, lid); put(cx + 1, yl, lid); if (fem) put(side < 0 ? cx - 1 : cx + 2, yl, lid);
          put(cx + pc, yl + 1, PUP); put(cx + 1 - pc, yl + 1, fem ? IRIS : IRIS);
          if (!fem) put(cx + 1 - pc, yl, lid);
        } else { put(cx, cy + 1, lid); put(cx, cy + 2, PUP); if (fem) put(cx + (look || side), cy + 1, lid); }
      } else {
        if (wide) {
          const pc = look > 0 ? 1 : look < 0 ? 0 : 1; // pupil column
          if (fem) {
            // bigger eye with a dark lash line and a flick at the outer corner
            for (let r = 0; r < 3; r++) { put(cx, cy + r, IRIS); put(cx + 1, cy + r, IRIS); }
            put(cx + pc, cy + 1, PUP); put(cx + pc, cy + 2, PUP); put(cx + 1 - pc, cy, GL); put(cx + 1 - pc, cy + 1, IR2);
            const ox = side < 0 ? cx - 1 : cx + 2;
            if (f === 'shock') { put(cx, cy - 1, IRIS); put(cx + 1, cy - 1, IRIS); put(cx, cy - 2, PUP); put(cx + 1, cy - 2, PUP); put(ox, cy - 2, PUP); }
            else { put(cx, cy - 1, PUP); put(cx + 1, cy - 1, PUP); put(ox, cy - 1, PUP); put(ox, cy, PUP); }
          } else {
            // narrower eye under a lower, heavier brow
            put(cx + pc, cy + 1, PUP); put(cx + pc, cy + 2, PUP); put(cx + 1 - pc, cy + 1, GL); put(cx + 1 - pc, cy + 2, IRIS);
            if (f === 'shock') { put(cx, cy, IRIS); put(cx + 1, cy, IRIS); }
          }
        } else {
          if (fem) {
            put(cx, cy, PUP); put(cx, cy + 1, PUP); put(cx, cy + 2, IRIS);
            put(cx + (look || side), cy - 1, PUP); put(cx + (look || side), cy, PUP);
            if (f === 'shock') put(cx, cy - 1, PUP);
          } else {
            put(cx, cy + 1, PUP); put(cx, cy + 2, PUP);
            if (f === 'shock') put(cx, cy, PUP);
          }
        }
      }
      drawBrow(side);
      // blush
      const c = anchor(side * 46, -39.4);
      if (fem && c.nz > 0.3 && f !== 'mean') { const bx = Math.round(c.x - 0.5), byy = Math.round(c.y - 0.5); put(bx, byy, BLUSH); if (c.nz > 0.6) put(bx + side, byy, BLUSH); }
    }
    function drawBrow(side) {
      const b = anchor(side * 29, fem ? -45.1 : -43.75);
      if (b.nz > 0.18) {
        const light = cfg.hairColor && A.rgb2hsl(A.hex2(cfg.hairColor))[2] > 0.5;
        const bc = fem ? A.mix(light ? Hh.sh : Hh.base, S.sh, 0.22) : light ? Hh.deep : A.mix(Hh.base, Hh.line, 0.35);
        const bw = b.nz > 0.6 ? (fem ? 3 : 4) : 2, bx = Math.round(b.x - bw / 2), byy = Math.round(b.y - 0.5);
        const slit = cfg.slit === 3 || cfg.slit === (side < 0 ? 1 : 2), gap = side < 0 ? (bw > 2 ? 1 : 0) : bw > 2 ? bw - 2 : 1; let gy = byy;
        for (let k = 0; k < bw; k++) {
          let dy = 0; const inner = side < 0 ? k >= bw - 1 : k === 0, outer = side < 0 ? k === 0 : k >= bw - 1;
          const smirkSide = side === (Math.sin((yaw * Math.PI) / 180) >= 0 ? -1 : 1);
          if (f === 'angry') dy = inner ? 1 : 0;
          else if (f === 'mean') dy = inner ? 1 : outer && bw === 4 ? 0 : 0;
          else if (f === 'sad') dy = inner ? -1 : outer ? 1 : 0;
          else if (f === 'smug' && smirkSide) dy = outer || bw < 4 ? -1 : 0;
          else if (f === 'chill') dy = outer && (fem || bw === 4) ? 1 : 0;
          else if (outer && (fem || bw === 4)) dy = 1;
          if (f === 'mean' && !inner) dy = 0;
          if (k === gap) gy = byy + dy;
          if (slit && k === gap) { put(bx + k, byy + dy, S.hi); continue; }
          put(bx + k, byy + dy, bc);
        }
        const ac = HOOK.gear ? HOOK.gear.norm(cfg.acc) : null;
        if (ac && ac.brow && side === (ac.browL ? -1 : 1)) { const ag = HOOK.gear.isSilver(ac, 'brow'), px = bx + gap; const fairS = sl > 0.62; put(px, gy - 1, ag ? (fairS ? '#a9b5c9' : '#dfe6f0') : fairS ? '#f0b62e' : '#ffe27a'); put(px, gy + 1, ag ? (fairS ? '#7d8aa3' : '#a3adbd') : fairS ? '#c98a1c' : '#e0a22c'); }
      }
    }
    // ---- mouth: find the face pixels on the mouth row, sit it near the front edge when turned
    const m = anchor(0, -37.9 + A.headNow().mouth), myr = Math.round(m.y - 0.5);
    const s9 = Math.sin((yaw * Math.PI) / 180), c9 = Math.cos((yaw * Math.PI) / 180);
    const facing = c9 > -0.2;
    if (facing) {
      let mx = Math.round(m.x - 0.5);
      // keep inside the face silhouette
      let guard = 0; while (!isFace(mx, myr) && guard++ < 6) mx += s9 > 0 ? -1 : 1;
      out.mouth = { x: s9 > 0.4 ? mx : s9 < -0.4 ? mx : mx - 0, y: myr, s: s9 };
      const w = Math.abs(s9) > 0.85 ? 2 : Math.abs(s9) > 0.4 ? 3 : 4;
      const x0 = s9 > 0.4 ? mx - w + 1 : s9 < -0.4 ? mx : mx - Math.floor(w / 2);
      const lineM = (y, cols, col) => cols.forEach((x) => put(x, y, col));
      const cols = Array.from({ length: w }, (_, k) => x0 + k);
      if (f === 'chew' || f === 'chew2') {
        // chewing: a small closed mouth that shifts, with one cheek full
        const c2 = w >= 3 ? cols.slice(f === 'chew' ? 0 : 1, w - (f === 'chew' ? 1 : 0)) : cols; lineM(myr - (f === 'chew' ? 0 : 1), c2, MOUTH);
        if (w >= 3) { const cx = s9 >= 0 ? cols[0] - 2 : cols[w - 1] + 2; put(cx, myr - 1, S.hi); if (f === 'chew') put(cx, myr, S.sh); }
      } else if (f === 'sip') { lineM(myr - 1, cols.slice(w >= 4 ? 1 : 0, w >= 4 ? 3 : 2), MOUTH); }
      else if (f === 'talk' || f === 'laugh' || f === 'shock' || f === 'bite') {
        const ow = Math.max(2, w - (f === 'laugh' ? 0 : 1)), ox = s9 > 0.4 ? mx - ow + 1 : s9 < -0.4 ? mx : mx - Math.floor(ow / 2);
        for (let k = 0; k < ow; k++) { put(ox + k, myr - 1, '#3b1612'); put(ox + k, myr, '#3b1612'); }
        if (f === 'laugh') { for (let k = 0; k < ow; k++) put(ox + k, myr - 1, '#ffffff'); for (let k = 1; k < ow - 1; k++) put(ox + k, myr + 1, '#3b1612'); }
        else if (f === 'talk') put(ox + Math.floor(ow / 2), myr, '#c9605a');
      } else if (f === 'strain') { lineM(myr - 1, cols, '#3b1612'); lineM(myr, cols, '#ffffff'); }
      else if (f === 'sad') { lineM(myr, cols, MOUTH); put(cols[0], myr + 1, MOUTH); put(cols[cols.length - 1], myr + 1, MOUTH); }
      else if (f === 'smug') { const c2 = w >= 3 ? cols.slice(s9 >= 0 ? 1 : 0, s9 >= 0 ? w : w - 1) : cols; lineM(myr, c2, MOUTH); put(s9 >= 0 ? cols[w - 1] + (w >= 3 ? 0 : 1) : cols[0] - (w >= 3 ? 0 : 1), myr - 1, MOUTH); }
      else if (f === 'smile' || f === 'wink' || f === 'tongue' || f === 'calm') {
        // closed smile: the line with both corners turned up (one when turned)
        const mid = w >= 4 ? cols.slice(1, w - 1) : w === 3 ? (s9 >= 0 ? cols.slice(1) : cols.slice(0, 2)) : cols;
        lineM(myr, mid, MOUTH);
        if (w >= 4) { put(cols[0], myr - 1, MOUTH); put(cols[w - 1], myr - 1, MOUTH); } else if (w === 3) put(s9 >= 0 ? cols[0] : cols[2], myr - 1, MOUTH); else put(s9 >= 0 ? cols[0] - 1 : cols[1] + 1, myr - 1, MOUTH);
        if (f === 'tongue') put(w >= 4 ? cols[1 + (s9 >= 0 ? 1 : 0)] : mid[0], myr + 1, TONGUE);
        else if (LIPL && w >= 4) lipRow(cols, w, myr + 1);
      } else if (f === 'grin') {
        // big open smile: a row of teeth, dark corners, the dark of the mouth beneath
        if (w >= 4) { put(cols[0], myr - 1, DARKM); put(cols[1], myr - 1, TEETH); put(cols[2], myr - 1, TEETH); put(cols[3], myr - 1, DARKM); put(cols[1], myr, DARKM); put(cols[2], myr, DARKM); }
        else if (w === 3) { const o = s9 >= 0 ? 0 : 1; put(cols[o], myr - 1, DARKM); put(cols[o + 1], myr - 1, TEETH); put(cols[o + 2] !== undefined ? cols[o + 2] : cols[o + 1], myr - 1, TEETH); put(cols[o + 1], myr, DARKM); }
        else { put(cols[0], myr - 1, TEETH); put(cols[1], myr - 1, DARKM); put(cols[0], myr, DARKM); }
      } else if (f === 'chill') { lineM(myr, w >= 4 ? cols.slice(1, 3) : cols.slice(0, Math.max(1, w - 1)), MOUTH); if (w >= 4) put(cols[3], myr - 1, MOUTH); }
      else if (f === 'mean') { lineM(myr, w >= 4 ? cols.slice(0, 4) : cols, MOUTH); }
      else if (f === 'pout') {
        // pursed lips, a little round mouth
        const pc = w >= 4 ? [cols[1], cols[2]] : w === 3 ? [cols[s9 >= 0 ? 1 : 0], cols[s9 >= 0 ? 2 : 1]] : [cols[0]];
        const lipD = MOUTH, lipH = fem ? LIPL : A.mix(S.base, S.deep, 0.5);
        pc.forEach((x) => { put(x, myr - 1, lipD); put(x, myr, lipH); });
      }
      else { lineM(myr, cols, MOUTH); if (w >= 3 && !(api.BEARDS && api.BEARDS.of(cfg) && cfg.beard !== 'stubble')) put(s9 >= 0 ? cols[0] : cols[cols.length - 1], myr - 1, MOUTH); lipRow(cols, w, myr + 1); }
      if (api.BEARDS) api.BEARDS.lip(ctx, pal, put, { cols, y: myr, s9, up: ['talk', 'laugh', 'shock', 'bite', 'strain', 'grin', 'pout', 'chew2', 'sip'].includes(f) });
    }
    // eyewear and the nose stud sit on top of the features
    if (HOOK.gear) HOOK.gear.face(out, B, prims, ctx, pal, put, anchor, opts);
  }
  const api = { HAIRS, TN, FRAMES, flexAt, eatAt, pose, build, V, bump, basis, render, room, paint: (prims, B, ctx, opts) => paint(finish(prims, B, ctx), opts), palette, RS, isHairR, R, HOOK, shade, hslHex, EXPR, EXPR_NAMES };
  return api;
})();
if (typeof module !== 'undefined') module.exports = FIG;
