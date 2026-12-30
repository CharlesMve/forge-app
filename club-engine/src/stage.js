/* THE STAGE: your avatar doing a lift, with the real equipment, for "How to do it".
   The body is the same one as everywhere else (same hair and muscle, in gym clothes), but here it's posed joint by joint
   in 3D and seen by a real camera, so it can lie on a bench, hinge, hang and squat. A lift (lifts.js) says where the
   hips, hands and feet are at any point of the rep and what stands around them; this file does the rest:
     rig      hips, lean, hands and feet -> every joint (elbows and knees bend the way they should)
     camera   turned and looking slightly down; the body leans in its own frame
     raster   the body's own shapes plus boxes, discs and cables, all in one depth buffer
     head     drawn once, upright, by the normal renderer, then set (or laid) on the neck: the hair never flickers */
const LIFTSTAGE = (() => {
  const A = AV, F = FIG, V = F.V, { W, H, AX, AY, P } = A, D2R = Math.PI / 180;
  const G = { PAD: 90, FRAME: 91, CHROME: 92, RUBBER: 93, PLATE: 94, CABLE: 95, STACK: 96, DARK: 97, PIN: 121, WOOD: 122, HEX: 123, WHITE: 124, BLACK: 125, SHOE: 110, SOLE: 111, HEEL: 112, LACE: 113 };
  for (const [k, c] of Object.entries({ PAD: '#b0363f', FRAME: '#707a93', CHROME: '#c9ced8', RUBBER: '#343947', PLATE: '#3b82f6', CABLE: '#aab2c2', STACK: '#59627a', DARK: '#434a5e', PIN: '#f5c542', WOOD: '#b98650', HEX: '#7a8399', WHITE: '#e3e6ec', BLACK: '#2b303d', SHOE: '#25272f', SOLE: '#f1f2f6', HEEL: '#3b3e49', LACE: '#dfe2ea' })) A.FIXED[G[k]] = A.ramp(c);
  const PART = { GEAR: 60 }; // (every piece of equipment gets its own part number from here on, so outlines run between them)
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const ease = (t) => t * t * (3 - 2 * t);

  // ================================================================== MATRICES (rows)
  const mul = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]];
  const mulT = (m, p) => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]];
  const mm = (a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]); return o; };
  // turned by yaw (0 = facing us, 90 = facing right), then looking down by el
  const camera = (yaw, el) => { const c = Math.cos(yaw * D2R), s = Math.sin(yaw * D2R), a = Math.cos(el * D2R), b = Math.sin(el * D2R); return mm([1, 0, 0, 0, a, b, 0, -b, a], [c, 0, s, 0, 1, 0, -s, 0, c]); };
  // a lean about the sideways axis: positive tips the top of the body forward (+z)
  const lean = (deg) => { const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return [1, 0, 0, 0, c, s, 0, -s, c]; };
  // a roll onto one side, about the way they face: minus lays the head toward -x
  const side = (deg) => { const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
  // a turn about their own long axis (the ribs and shoulders twist, the hips stay): minus brings the shoulder at +x forward
  const spun = (deg) => { const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
  // A frame: model space -> the picture. `to` turns only; tx, ty, tz say where its origin lands
  const frame = (m, t, yaw) => ({ m, tx: t[0], ty: t[1], tz: t[2], yaw, to: (p) => mul(m, p), from: (v) => mulT(m, v) });

  // ================================================================== RIG
  // two bones from a to t, the middle joint pushed toward `pole`. Out of reach, both bones give a little.
  function bones(a, t, l1, l2, pole) {
    const d0 = V.sub(t, a), d = Math.max(0.4, V.len(d0)), u = V.mul(d0, 1 / d), k = Math.max(1, d / ((l1 + l2) * 0.998)), A1 = l1 * k, A2 = l2 * k;
    const x = clamp((A1 * A1 - A2 * A2 + d * d) / (2 * d), -A1, A1), h = Math.sqrt(Math.max(0, A1 * A1 - x * x)); let n = V.sub(pole, V.mul(u, V.dot(pole, u))); const nl = V.len(n); n = nl < 1e-4 ? [0, 0, 0] : V.mul(n, 1 / nl);
    return V.add(V.add(a, V.mul(u, x)), V.mul(n, h));
  }
  const HIP = [0, -17.2, 0]; // where the body turns about, in its own upright frame
  const LEGS = 1.2, ARMS = 1.1, STAND = [0, -4.4 - 13.8 * LEGS * 0.995, 0]; // (on the stage they're a little longer in the limb: you can read a squat)
  /* o: { hip: [x, y, z] in the room, lean: degrees, roll: degrees (on their side), spin: degrees (a twist through the waist), headSpin, head: 'up' | 'back' | 'down', nod,
          hands: [left, right] (where each fist is), elbows: [pole, pole], feet: [ankle, ankle], toes: [pitch, pitch], knees: [pole, pole],
          wrists: [left, right] (only when the wrist itself bends: where each one is),
          leg, arm (how long theirs are, for this: 1 = as always),
          shrug, reach (shoulders forward), curl (degrees the spine is rounded, minus = arched), bi, tri (how hard each works),
          over: [left, right] (1 = this arm is always in front of the head and hair, -1 = always behind, 0 = whichever is nearer) }  everything in room space: x their right, y down, z forward, floor 0 */
  function rig(cfg, s, o) {
    const J = F.pose(s, 'idle', 0), T0 = o.roll ? mm(side(o.roll), lean(o.lean || 0)) : lean(o.lean || 0), T = o.spin ? mm(T0, spun(o.spin)) : T0, hip = o.hip || STAND;
    const toBody = (p) => V.add(mulT(T, V.sub(p, hip)), HIP), toRoom = (p) => V.add(mul(T, V.sub(p, HIP)), hip), dirBody = (v) => mulT(T, v);
    J.pose = 'lift'; J.only = 'body'; J.prop = null; J.flex = 0; J.toBody = toBody; J.toRoom = toRoom; J.T = T; J.hip = hip; J.bow = -3.5 * Math.tan((o.curl || 0) * D2R / 2);
    const up = (o.shrug || 0), fw = (o.reach || 0), L1 = 7.7 * ARMS * (o.arm || 1), L2 = 7.0 * ARMS * (o.arm || 1), FI = s.fist * 0.75;
    [J.armL, J.armR].forEach((arm, i) => {
      const d = i ? 1 : -1, hand = o.hands && o.hands[i]; arm.s = [arm.s[0] - d * Math.max(0, -fw) * 0.1, arm.s[1] - up, arm.s[2] + fw]; arm.hand = (o.grip && o.grip[i]) || 'fist'; arm.calm = true; arm.bi = o.bi || 0; arm.tri = o.tri || 0;
      if (!hand) return;
      if (o.wrists && o.wrists[i]) { // (a wrist that bends: where it is, and the fist somewhere past it)
        const w = toBody(o.wrists[i]), q = V.sub(toBody(hand), w), n = V.len(q) || 1; arm.e = o.elbow && o.elbow[i] ? toBody(o.elbow[i]) : bones(arm.s, w, L1, L2, dirBody((o.elbows && o.elbows[i]) || [d * 0.3, 1, -0.5])); arm.w = w; arm.palm = V.mul(q, 1 / n); arm.palmL = n; arm.tuck = true; return;
      }
      const t = toBody(hand), pole = dirBody((o.elbows && o.elbows[i]) || [d * 0.3, 1, -0.5]), e = o.elbow && o.elbow[i] ? toBody(o.elbow[i]) : bones(arm.s, t, L1, L2 + FI, pole), f = V.sub(t, e), fl = V.len(f) || 1;
      arm.e = e; arm.w = V.add(e, V.mul(f, Math.max(0.2, (fl - FI) / fl))); arm.tuck = true; // (the wardrobe leaves these arms where they are)
    });
    [J.legL, J.legR].forEach((leg, i) => {
      const d = i ? 1 : -1, foot = o.feet && o.feet[i]; leg.h = [leg.h[0], -17.2, 0]; if (o.spin) leg.h = mulT(spun(o.spin), leg.h); if (!foot) return;
      const t = toBody(foot), pole = dirBody((o.knees && o.knees[i]) || [d * 0.25, -0.35, 1]); leg.k = bones(leg.h, t, 7.4 * LEGS * (o.leg || 1), 6.4 * LEGS * (o.leg || 1), pole); leg.a = t; leg.pitch = 0; leg.room = foot; leg.toe = (o.toes && o.toes[i]) || 0; leg.lying = true;
    });
    return J;
  }

  // ================================================================== EQUIPMENT (room space)
  const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const facet = (nx, ny, nz, I) => (I > 0.7 ? 1 : I > 0.42 ? 2 : I > 0.05 ? 3 : 4);
  const Kit = (cam = { yaw: 0, el: 0 }, over = null) => {
    const tE = Math.tan(cam.el * D2R), cY = Math.cos(cam.yaw * D2R), sY = Math.sin(cam.yaw * D2R), level = (x, z) => (mx, my, mz) => my + (cY * (mz - z) - sY * (mx - x)) * tE;
    const out = []; let n = PART.GEAR; const add = (p, o) => { out.push({ part: o && o.part != null ? o.part : n++, mat: 'gym', world: 1, sharp: 1, crisp: 1, toneOf: facet, ...p, ...o }); return out[out.length - 1]; };
    const K = {
      out, next: () => n++, over: over || [0, 0], // (what a hand holds goes in front of the head, or behind it, with the hand: `hov`)
      // a box: middle, half sizes, tilt (degrees about the sideways axis) and what it's made of
      box: (c, h, reg, o = {}) => { const T = o.tilt ? lean(o.tilt) : null; return add({ t: 'box', c, h, axes: T ? I3.map((a) => mul(T, a)) : o.axes || I3, reg }, o); },
      // a round bar, flat at both ends
      rod: (a, b, r, reg, o) => add({ t: 'cyl', a, b, r, reg }, o),
      // a disc across an axis (plates, pulleys, wheels)
      disc: (c, axis, r, h, reg, o) => { const u = V.norm(axis); return add({ t: 'cyl', a: V.sub(c, V.mul(u, h)), b: V.add(c, V.mul(u, h)), r, reg }, o); },
      ball: (c, r, reg, o) => add({ t: 'sph', c, r, reg }, o),
      // a cable: one pixel wide, whatever the angle
      line: (a, b, reg = G.CABLE, o) => add({ t: 'line', a, b, reg, fly: o && o.thick ? 0 : 1 }, o),
      // ---- put together
      plate: (c, axis, r, o = {}) => { const u = V.norm(axis), reg = o.reg || G.PLATE, part = K.next(); return K.disc(c, u, r, o.h || 0.75, reg, { part, hov: o.hov || 0, toneOf: (nx, ny, nz, I, x, y, z, sh) => clamp(facet(nx, ny, nz, I) + sh, 0, 4), tex: (m) => { const q = V.sub(m, c), a = V.dot(q, u), rr = Math.sqrt(Math.max(0, V.dot(q, q) - a * a)) / r; if (Math.abs(a) < (o.h || 0.75) * 0.86) return [G.BLACK, 0]; return rr < 0.24 ? [G.CHROME, 0] : rr < 0.42 ? [reg, 1] : rr > 0.86 ? [reg, 1] : [reg, rr < 0.56 ? -1 : 0]; } }); },
      // a loaded bar through c, along x. half: half its length, grip: where the sleeves start
      barbell: (c, o = {}) => {
        const half = o.half || 21, r = o.r || 5.6, x = o.at || 17, part = K.next(); K.rod([c[0] - half, c[1], c[2]], [c[0] + half, c[1], c[2]], 0.62, G.CHROME, { part, hov: o.hov || 0 });
        for (const d of [-1, 1]) { const hov = K.over[d > 0 ? 1 : 0]; K.plate([c[0] + d * x, c[1], c[2]], [1, 0, 0], r, { hov }); if (o.two !== false) K.plate([c[0] + d * (x + 1.75), c[1], c[2]], [1, 0, 0], r * 0.72, { reg: G.WHITE, hov }); }
      },
      // a zigzag bar
      ez: (c, o = {}) => { const part = K.next(), at = o.at || 11.4, P0 = [-at - 1.6, -8.6, -6.4, -3.4, -1.4, 1.4, 3.4, 6.4, 8.6, at + 1.6], Y = [0, 0, 1.0, -0.5, 0, 0, -0.5, 1.0, 0, 0]; const up_ = o.up || [0, 1, 0], hov = o.hov || 0; for (let i = 0; i < 9; i++) K.rod(V.add([c[0] + P0[i], c[1], c[2]], V.mul(up_, Y[i])), V.add([c[0] + P0[i + 1], c[1], c[2]], V.mul(up_, Y[i + 1])), 0.6, G.CHROME, { part, hov }); for (const d of [-1, 1]) { K.plate([c[0] + d * at, c[1], c[2]], [1, 0, 0], o.r || 3.9, { hov: o.hov ? K.over[d > 0 ? 1 : 0] : 0 }); } },
      // a dumbbell in a fist. axis: which way the handle runs
      dumbbell: (c, axis = [1, 0, 0], o = {}) => { const u = V.norm(axis), L = o.half || 2.7, r = o.r || 2.7, part = K.next(), hov = o.hov || 0; K.rod(V.sub(c, V.mul(u, L)), V.add(c, V.mul(u, L)), 0.6, G.CHROME, { part, hov }); for (const d of [-1, 1]) { const m = V.add(c, V.mul(u, d * (L + 0.9))); K.disc(m, u, r, 1.05, G.PLATE, { part: K.next(), hov, tex: (q) => { const w = V.sub(q, m), a = V.dot(w, u); return [Math.abs(a) > 0.95 && a * d > 0 && Math.sqrt(Math.max(0, V.dot(w, w) - a * a)) < r * 0.55 ? G.WHITE : G.PLATE, 0]; } }); } },
      // padding: a bench top, a seat, a roll
      pad: (c, h, o = {}) => K.box(c, h, G.PAD, { ...o, toneOf: (nx, ny, nz, I) => (I > 0.7 ? 1 : I > 0.42 ? 2 : 3) }),
      roll: (c, r, half, o = {}) => K.rod([c[0] - half, c[1], c[2]], [c[0] + half, c[1], c[2]], r, G.PAD, { toneOf: (nx, ny, nz, I) => (I > 0.75 ? 1 : I > 0.4 ? 2 : I > 0 ? 3 : 4), ...o }),
      post: (x, z, y0, y1, w = 0.9, reg = G.FRAME) => K.box([x, (y0 + y1) / 2, z], [w, Math.abs(y1 - y0) / 2, w], reg),
      // a flat bench, from z0 to z1 (the raised ones are in lifts.js: `incline`)
      bench: (o = {}) => {
        const bx = o.x || 0, y = o.y || -9.6, w = o.w || 4.3, z0 = o.z0 != null ? o.z0 : -17, z1 = o.z1 != null ? o.z1 : 8, zz = [z0 + 3, z1 - 3];
        K.pad([bx, y, (z0 + z1) / 2], [w, 1.1, (z1 - z0) / 2]); for (const z of zz) { K.post(bx, z, y + 1, -1); K.box([bx, -0.7, z], [w + 0.4, 0.7, 0.9], G.FRAME); } K.box([bx, -1.6, (zz[0] + zz[1]) / 2], [0.8, 0.7, (zz[1] - zz[0]) / 2], G.FRAME);
      },
      // a stack of weights between two posts, `lift` of the way up, and the pulley at the top (or bottom)
      tower: (o = {}) => {
        const x = o.x || 0, z = o.z || -20, h = o.h || 58, l = o.lift || 0, w = o.w || 4.4, travel = o.travel || 14, TH = 2.2, N = o.n || 8, used = o.used || 4;
        for (const d of [-1, 1]) K.post(x + d * (w + 1.2), z, 0, -h, 0.85); K.box([x, -h, z], [w + 2.1, 1.1, 1.3], G.FRAME); K.box([x, -0.8, z], [w + 2.4, 0.8, 3.4], G.DARK);
        // the part that stays, and the part that's pinned and goes up: each plate is a light line and a dark one
        const lv = level(x, z), rows = (y1, n) => K.box([x, y1 - (n * TH) / 2, z], [w, (n * TH) / 2, 2.0], G.STACK, { toneOf: (nx, ny, nz, I, mx, my, mz) => (ny < -0.6 ? 1 : (((y1 - lv(mx, my, mz)) % TH) + TH) % TH > TH * 0.5 ? (I > 0.42 ? 1 : 2) : I > 0.42 ? 3 : 4) });
        rows(-1.6, N - used); const y2 = -1.6 - (N - used) * TH - l * travel; rows(y2, used); K.box([x, y2 - TH * 0.6, z], [0.8, 0.55, 2.8], G.PIN);
        K.line([x, -h + 1, z], [x, y2 - used * TH, z], G.CABLE);
      },
    };
    return K;
  };

  // ================================================================== RASTER
  const buffers = () => { const N = W * H; return { code: new Uint8Array(N), tt: new Float32Array(N), z: new Float32Array(N).fill(-1e9), prim: new Int16Array(N).fill(-1), nx: new Float32Array(N), ny: new Float32Array(N), nz: new Float32Array(N), mx: new Float32Array(N), my: new Float32Array(N), mz: new Float32Array(N) }; };
  const TW = 128, TS = (2 * Math.PI) / TW;
  function raster(prims, frOf) {
    const B = buffers();
    const put = (i, idx, fr, z, n, vx, vy) => { const m = fr.from([vx, vy, z]); B.z[i] = z + fr.tz; B.prim[i] = idx; B.nx[i] = n[0]; B.ny[i] = n[1]; B.nz[i] = n[2]; B.mx[i] = m[0]; B.my[i] = m[1]; B.mz[i] = m[2]; };
    const span = (lo, hi, off, max) => [Math.max(0, Math.floor(lo + off)), Math.min(max - 1, Math.ceil(hi + off))];
    const draw = (p, idx) => {
      const fr = frOf(p), ax = AX + fr.tx, ay = AY + fr.ty, tz = fr.tz;
      if (p.t === 'sph') {
        const c = fr.to(p.c), r = p.r, [x0, x1] = span(c[0] - r, c[0] + r, ax, W), [y0, y1] = span(c[1] - r, c[1] + r, ay, H);
        for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) { const vx = X + 0.5 - ax, vy = Y + 0.5 - ay, dx = vx - c[0], dy = vy - c[1], d2 = dx * dx + dy * dy; if (d2 > r * r) continue; const dz = Math.sqrt(r * r - d2), z = c[2] + dz, i = Y * W + X; if (z + tz > B.z[i]) put(i, idx, fr, z, [dx / r, dy / r, dz / r], vx, vy); }
      } else if (p.t === 'ell') {
        const c = fr.to(p.c), ax3 = p.axes.map((a) => fr.to(a)), rad = p.rad, rm = Math.max(...rad), [x0, x1] = span(c[0] - rm, c[0] + rm, ax, W), [y0, y1] = span(c[1] - rm, c[1] + rm, ay, H), ld = ax3.map((a, k) => -a[2] / rad[k]), Aq = ld[0] ** 2 + ld[1] ** 2 + ld[2] ** 2;
        for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
          const vx = X + 0.5 - ax, vy = Y + 0.5 - ay, ox = vx - c[0], oy = vy - c[1], oz = 50, l = ax3.map((a, k) => (a[0] * ox + a[1] * oy + a[2] * oz) / rad[k]), Bq = 2 * (l[0] * ld[0] + l[1] * ld[1] + l[2] * ld[2]), C = l[0] ** 2 + l[1] ** 2 + l[2] ** 2 - 1, disc = Bq * Bq - 4 * Aq * C; if (disc < 0) continue;
          const t = (-Bq - Math.sqrt(disc)) / (2 * Aq), z = c[2] + (oz - t), i = Y * W + X; if (z + tz <= B.z[i]) continue; const q = l.map((v, k) => (v + t * ld[k]) / rad[k]); put(i, idx, fr, z, V.norm([0, 1, 2].map((k) => ax3[0][k] * q[0] + ax3[1][k] * q[1] + ax3[2][k] * q[2])), vx, vy);
        }
      } else if (p.t === 'box') {
        const c = fr.to(p.c), u = p.axes.map((a) => fr.to(a)), h = p.h, ex = [0, 1].map((k) => Math.abs(u[0][k]) * h[0] + Math.abs(u[1][k]) * h[1] + Math.abs(u[2][k]) * h[2]), [x0, x1] = span(c[0] - ex[0], c[0] + ex[0], ax, W), [y0, y1] = span(c[1] - ex[1], c[1] + ex[1], ay, H);
        for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
          const vx = X + 0.5 - ax, vy = Y + 0.5 - ay, ox = vx - c[0], oy = vy - c[1]; let zn = 1e9, zf = -1e9, nk = 0, ok = true;
          for (let k = 0; k < 3 && ok; k++) { const o = u[k][0] * ox + u[k][1] * oy, d = u[k][2]; if (Math.abs(d) < 1e-5) { if (Math.abs(o) > h[k]) ok = false; continue; } const a = (h[k] - o) / d, b = (-h[k] - o) / d, hi = Math.max(a, b), lo = Math.min(a, b); if (hi < zn) { zn = hi; nk = k; } if (lo > zf) zf = lo; }
          if (!ok || zn < zf) continue; const z = c[2] + zn, i = Y * W + X; if (z + tz <= B.z[i]) continue; const sg = u[nk][2] > 0 ? 1 : -1; put(i, idx, fr, z, [u[nk][0] * sg, u[nk][1] * sg, u[nk][2] * sg], vx, vy);
        }
      } else if (p.t === 'cyl') {
        const a = fr.to(p.a), b = fr.to(p.b), d = V.sub(b, a), L = V.len(d) || 1e-3, u = V.mul(d, 1 / L), r = p.r, [x0, x1] = span(Math.min(a[0], b[0]) - r, Math.max(a[0], b[0]) + r, ax, W), [y0, y1] = span(Math.min(a[1], b[1]) - r, Math.max(a[1], b[1]) + r, ay, H), Aq = 1 - u[2] * u[2];
        for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
          const vx = X + 0.5 - ax, vy = Y + 0.5 - ay, w = [vx - a[0], vy - a[1], 0]; let best = -1e9, n = null; const wu = w[0] * u[0] + w[1] * u[1];
          if (Aq > 1e-6) { const Bq = -2 * wu * u[2], C = w[0] * w[0] + w[1] * w[1] - wu * wu - r * r, disc = Bq * Bq - 4 * Aq * C; if (disc >= 0) { const z = (-Bq + Math.sqrt(disc)) / (2 * Aq), s = wu + z * u[2]; if (s >= 0 && s <= L) { best = z; n = V.mul([w[0] - u[0] * s, w[1] - u[1] * s, z - u[2] * s], 1 / r); } } }
          if (Math.abs(u[2]) > 1e-4) for (const [e, sg] of [[0, -1], [L, 1]]) { const z = (e - wu) / u[2], qx = w[0] - u[0] * e, qy = w[1] - u[1] * e, qz = z - u[2] * e; if (qx * qx + qy * qy + qz * qz <= r * r && z > best) { best = z; n = V.mul(u, sg); } }
          if (!n) continue; const z = a[2] + best, i = Y * W + X; if (z + tz > B.z[i]) put(i, idx, fr, z, n, vx, vy);
        }
      } else if (p.t === 'line') {
        const a = fr.to(p.a), b = fr.to(p.b), n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 1.01));
        for (let k = 0; k <= n; k++) { const t = k / n, vx = lerp(a[0], b[0], t), vy = lerp(a[1], b[1], t), X = Math.floor(vx + ax), Y = Math.floor(vy + ay); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const z = lerp(a[2], b[2], t) + 0.4, i = Y * W + X; if (z + tz > B.z[i]) put(i, idx, fr, z, [0, 0, 1], vx, vy); }
      } else if (p.t === 'limb') {
        const a = fr.to(p.a), b = fr.to(p.b), ab = V.sub(b, a), L2 = V.dot(ab, ab) || 1e-6, Ln = Math.sqrt(L2), ud = V.mul(ab, 1 / Ln), NO = 8, offs = p.off ? Array.from({ length: NO + 1 }, (_, k) => fr.to(p.off(k / NO))) : null;
        let rmax = 0; for (let k = 0; k <= 10; k++) rmax = Math.max(rmax, p.rf(k / 10)); rmax += 1.2; if (offs) rmax += Math.max(...offs.map(V.len));
        const [x0, x1] = span(Math.min(a[0], b[0]) - rmax, Math.max(a[0], b[0]) + rmax, ax, W), [y0, y1] = span(Math.min(a[1], b[1]) - rmax, Math.max(a[1], b[1]) + rmax, ay, H), zTop = Math.max(a[2], b[2]) + rmax, zBot = Math.min(a[2], b[2]) - rmax;
        const RT = new Float32Array(65); for (let k = 0; k <= 64; k++) RT[k] = p.rf(k / 64); const rAt = (t) => { const f = t * 64, k = Math.min(63, Math.floor(f)); return RT[k] + (RT[k + 1] - RT[k]) * (f - k); };
        const clips = p.clip ? p.clip.map((cl) => ({ c: fr.to(cl.c), n: fr.to(cl.n) })) : null; let fdx = 0, fdy = 0, fdz = 0, ftc = 0, fcl = -1;
        const field = (px, py, pz) => {
          const t = ((px - a[0]) * ab[0] + (py - a[1]) * ab[1] + (pz - a[2]) * ab[2]) / L2, tc = t < 0 ? 0 : t > 1 ? 1 : t; let ox = 0, oy = 0, oz = 0; if (offs) { const f = Math.min(NO - 0.001, tc * NO), k = Math.floor(f), u = f - k, A0 = offs[k], A1 = offs[k + 1]; ox = A0[0] + (A1[0] - A0[0]) * u; oy = A0[1] + (A1[1] - A0[1]) * u; oz = A0[2] + (A1[2] - A0[2]) * u; }
          fdx = px - (a[0] + ab[0] * tc + ox); fdy = py - (a[1] + ab[1] * tc + oy); fdz = pz - (a[2] + ab[2] * tc + oz); ftc = tc; let dd = Math.sqrt(fdx * fdx + fdy * fdy + fdz * fdz) - rAt(tc); fcl = -1;
          if (clips) for (let q = 0; q < clips.length; q++) { const cl = clips[q], v = (px - cl.c[0]) * cl.n[0] + (py - cl.c[1]) * cl.n[1] + (pz - cl.c[2]) * cl.n[2]; if (v > dd) { dd = v; fcl = q; } } return dd;
        };
        const l2s = ab[0] * ab[0] + ab[1] * ab[1], r2m = rmax * rmax;
        for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
          const vx = X + 0.5 - ax, vy = Y + 0.5 - ay, i = Y * W + X, bz = B.z[i] - tz; if (zTop <= bz) continue; const qx = vx - a[0], qy = vy - a[1]; let t2 = l2s > 1e-6 ? (qx * ab[0] + qy * ab[1]) / l2s : 0; t2 = t2 < 0 ? 0 : t2 > 1 ? 1 : t2; const ex = qx - ab[0] * t2, ey = qy - ab[1] * t2; if (ex * ex + ey * ey > r2m) continue;
          let zs = -1e9; for (let k = 0; k <= 8; k++) { const tk = k / 8, dx = qx - ab[0] * tk, dy = qy - ab[1] * tk, q = r2m - dx * dx - dy * dy; if (q > 0) { const zk = a[2] + ab[2] * tk + Math.sqrt(q); if (zk > zs) zs = zk; } } zs = Math.min(zTop, zs + 0.6); if (zs <= bz) continue;
          let zf = null; const zEnd = Math.max(zBot, bz);
          for (let z = zs, prev = zs + 0.3; ; prev = z, z -= 0.3) { if (z < zEnd) z = zEnd + 1e-4; if (field(vx, vy, z) <= 0) { let lo = z, hi = Math.max(prev, z + 1e-3); for (let k = 0; k < 6; k++) { const mid = (lo + hi) / 2; if (field(vx, vy, mid) <= 0) lo = mid; else hi = mid; } zf = lo; break; } if (z <= zEnd + 2e-4) break; }
          if (zf === null || zf <= bz) continue; field(vx, vy, zf); const tc = ftc, dt = 0.04, slope = (0.55 * (rAt(Math.min(1, tc + dt)) - rAt(Math.max(0, tc - dt)))) / (2 * dt * Ln), rl = Math.sqrt(fdx * fdx + fdy * fdy + fdz * fdz) || 1; let n = [fdx / rl - ud[0] * slope, fdy / rl - ud[1] * slope, fdz / rl - ud[2] * slope]; if (fcl >= 0) n = clips[fcl].n; put(i, idx, fr, zf, V.norm(n), vx, vy); B.tt[i] = tc;
        }
      } else if (p.t === 'loft') {
        // a lathed shape: its slices are laid out once as a table, then every pixel's ray walks through it at whatever angle
        const DY = 0.5, k0 = Math.floor(p.y0 / DY), k1 = Math.ceil(p.y1 / DY), n = k1 - k0 + 1, tab = new Float32Array(n * (TW + 1)), cx = new Float32Array(n), cz = new Float32Array(n), on = new Uint8Array(n); let rm = 0, cm = 0;
        for (let k = 0; k < n; k++) { const sl = p.slice((k0 + k) * DY, true); if (!sl) continue; on[k] = 1; cx[k] = sl.cx; cz[k] = sl.cz; cm = Math.max(cm, Math.hypot(sl.cx, sl.cz)); for (let q = 0; q <= TW; q++) { const v = sl.r(-Math.PI + q * TS); tab[k * (TW + 1) + q] = v; if (v > rm) rm = v; } } if (rm < 0.02) return;
        for (let k = 0; k < n; k++) if (!on[k]) { const j = k + 1 < n && on[k + 1] ? k + 1 : k && on[k - 1] ? k - 1 : -1; if (j >= 0) { cx[k] = cx[j]; cz[k] = cz[j]; } }
        const R0 = rm + cm + 0.3, corners = []; for (const x of [-R0, R0]) for (const y of [k0 * DY, k1 * DY]) for (const z of [-R0, R0]) corners.push(fr.to([x, y, z]));
        const lo = [0, 1, 2].map((k) => Math.min(...corners.map((c) => c[k]))), hi = [0, 1, 2].map((k) => Math.max(...corners.map((c) => c[k]))), [x0, x1] = span(lo[0], hi[0], ax, W), [y0, y1] = span(lo[1], hi[1], ay, H), dir = fr.from([0, 0, 1]);
        const f = (x, y, z) => { const g = y / DY - k0; if (g < 0 || g > n - 1) return 9; const k = Math.min(n - 2, Math.floor(g)), t = g - k; if (!on[k] && !on[k + 1]) return 9; const dx = x - lerp(cx[k], cx[k + 1], t), dz = z - lerp(cz[k], cz[k + 1], t), rho = Math.sqrt(dx * dx + dz * dz); if (rho > rm) return rho - rm + 0.2; const a = (Math.atan2(dx, dz) + Math.PI) / TS, q = Math.min(TW - 1, Math.floor(a)), v = a - q, o = k * (TW + 1) + q, r0 = tab[o] + (tab[o + 1] - tab[o]) * v, r1 = tab[o + TW + 1] + (tab[o + TW + 2] - tab[o + TW + 1]) * v; if (r0 <= 0 && r1 <= 0) return 9; return rho - lerp(r0, r1, t); };
        for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
          const vx = X + 0.5 - ax, vy = Y + 0.5 - ay, i = Y * W + X, bz = B.z[i] - tz; if (hi[2] <= bz) continue; const b0 = fr.from([vx, vy, 0]);
          // where this ray is inside the bounding cylinder and between its ends
          let zA = hi[2], zB = Math.max(lo[2], bz); if (Math.abs(dir[1]) > 1e-5) { const a = (k0 * DY - b0[1]) / dir[1], b = (k1 * DY - b0[1]) / dir[1]; zA = Math.min(zA, Math.max(a, b)); zB = Math.max(zB, Math.min(a, b)); } else if (b0[1] < k0 * DY || b0[1] > k1 * DY) continue;
          { const qa = dir[0] * dir[0] + dir[2] * dir[2], qb = b0[0] * dir[0] + b0[2] * dir[2], qc = b0[0] * b0[0] + b0[2] * b0[2] - R0 * R0; if (qa > 1e-6) { const ds = qb * qb - qa * qc; if (ds < 0) continue; const sq = Math.sqrt(ds); zA = Math.min(zA, (-qb + sq) / qa); zB = Math.max(zB, (-qb - sq) / qa); } else if (qc > 0) continue; } if (zA <= zB) continue;
          let zf = null; for (let z = zA; ; z -= 0.34) { if (z < zB) z = zB + 1e-4; if (f(b0[0] + dir[0] * z, b0[1] + dir[1] * z, b0[2] + dir[2] * z) <= 0) { let l = z, h = Math.min(zA + 0.01, z + 0.34); for (let k = 0; k < 6; k++) { const m = (l + h) / 2; if (f(b0[0] + dir[0] * m, b0[1] + dir[1] * m, b0[2] + dir[2] * m) <= 0) l = m; else h = m; } zf = l; break; } if (z <= zB + 2e-4) break; }
          if (zf === null || zf <= bz) continue; const m = [b0[0] + dir[0] * zf, b0[1] + dir[1] * zf, b0[2] + dir[2] * zf], d = 0.35, g = (ax_) => { const a = m.slice(), b = m.slice(); a[ax_] += d; b[ax_] -= d; return clamp(f(a[0], a[1], a[2]), -3, 3) - clamp(f(b[0], b[1], b[2]), -3, 3); };
          put(i, idx, fr, zf, V.norm(fr.to([g(0), g(1), g(2)])), vx, vy);
        }
      } else if (p.t === 'stamp') {
        const px = p.frame ? p.frame(p) : p.paint(fr); for (const [X0, Y0, z0, code] of px) { const X = X0 + (p.frame ? 0 : Math.round(fr.tx)), Y = Y0 + (p.frame ? 0 : Math.round(fr.ty)), z = z0 + (p.frame ? 0 : tz); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const i = Y * W + X, k = B.prim[i]; if (k < 0 ? p.on && p.on(code) : z <= B.z[i] && !(p.over && p.over(prims[k]))) continue; put(i, idx, fr, z - tz, [0, 0, 1], X + 0.5 - ax, Y + 0.5 - ay); B.code[i] = code; }
      }
    };
    prims.forEach((p, i) => { if (!p.late) draw(p, i); }); prims.forEach((p, i) => { if (p.late) draw(p, i); });
    return B;
  }

  // ================================================================== A WHOLE PICTURE
  // What they wear to lift: the same gym kit on everybody, whatever they have on in the Club. Black shorts, a navy tank
  // (a navy crop tank for girls), one pair of trainers (below), nothing over it. The body, hair, hat and jewelry stay
  // their own, but the hair that hides the chest or sticks out wide becomes twists.
  // (`flat`: on their back, so a hat with a brim or a pom comes off too. A beanie, a durag or a headband can stay)
  const FLAT_OK = ['skully', 'durag', 'headband'], BIG_HAIR = ['boho', 'spacebuns', 'beadloops', 'pigtwists'];
  const KIT = { topColor: '#26396b', bottom: 'shorts', bottomColor: '#24262c', stripe: '#24262c', topWay: null, bottomWay: null, trimColor: null, print: null, num: null, boxers: null, outer: 'none', outerWay: null, outerOpen: null, hoodUp: 0 };
  const dressed = (cfg, flat) => {
    const acc = { ...(cfg.acc || {}), bag: null, bagCol: undefined, phones: false, phonesOn: undefined, belt: null }; if (flat && acc.hat && !FLAT_OK.includes(acc.hat)) acc.hat = null; if (flat) { delete acc.cap; delete acc.crown; }
    const out = { ...cfg, ...KIT, top: cfg.gender === 'f' ? 'crop' : 'tank', acc };
    if (BIG_HAIR.includes(cfg.hair)) { out.hair = 'twists'; delete out.bead; delete out.tie; }
    out.shoe = 'low'; out.shoeWay = 0;
    return out;
  };
  const lies = (head) => head === 'back' || (typeof head === 'number' && head < -40); // (is the head laid back this far? A lift that ever does it goes without the hat the whole way)
  const LIGHT = V.norm([-0.42, -0.74, 0.52]);
  /* scene: { cam: { yaw, el, at: [x, z] }, body: (what rig() takes), kit: (K) => {...} }
     head(yaw, face, light) -> { px, z, w, h, ax, ay } the head on its own, drawn upright by the normal renderer */
  function render(cfg0, scene, head) {
    A.FIXED[G.PLATE] = A.ramp(scene.accent || cfg0.accent || '#3b82f6'); // (the big plates are in your own color)
    { const w = scene.own && typeof KICKS !== 'undefined' ? KICKS.way(cfg0) : null, on = (k, c) => { A.FIXED[G[k]] = A.ramp(c); }; on('SHOE', w ? w.m : '#25272f'); on('HEEL', w ? w.a || w.m : '#3b3e49'); on('SOLE', w ? w.s || '#f1f2f6' : '#f1f2f6'); on('LACE', w ? w.l || (w.a || '#dfe2ea') : '#dfe2ea'); } // (in the Club: their own shoes' colors)
    const flat = scene.flat != null ? scene.flat : lies(scene.body.head), cfg = scene.own ? cfg0 : dressed(cfg0, flat), LIT = scene.light ? V.norm(scene.light) : LIGHT, s = A.spec(cfg.gender, cfg.build), cam = { yaw: 40, el: 13, at: [0, 0], ...scene.cam }, C = camera(cam.yaw, cam.el), c0 = mul(C, [cam.at[0], 0, cam.at[1]]);
    const room = frame(C, [-c0[0], -c0[1] - (cam.up || 0), -c0[2]], cam.yaw), J = rig(cfg, s, scene.body); J.yaw = cam.yaw;
    const M = mm(C, J.T), o = V.sub(mul(C, V.sub(J.hip, mul(J.T, HIP))), c0); o[1] -= cam.up || 0; const body = frame(M, o, cam.yaw);
    const rctx = { front: true }, prims = F.build(cfg, J, s, rctx);
    // ---- the shoes stand on the floor (or a plate, or in the air) in the room's own frame
    [J.legL, J.legR].forEach((leg, i) => { if (leg.room) prims.push(...trainer(leg.room, leg.toe, (scene.body.turn && scene.body.turn[i]) || 0, 50 + i, s, scene.body.roll)); });
    // ---- an arm that goes past the head is in front of it or behind it, all of it: hair never swallows half a hand
    const ov = scene.body.over; if (ov) for (const p of prims) if (p.arm) p.hov = ov[p.arm > 0 ? 1 : 0];
    // ---- the neck: from the body to wherever the head is
    const hd = scene.body.head || 'up', want = hd === 'up' ? 0 : typeof hd === 'number' ? hd : scene.body.lean, neckT = [0, -33.0, -0.5 - J.bow * 0.58], nk = V.add(body.to(neckT), [body.tx, body.ty, body.tz]);
    const HM = scene.body.roll ? mm(C, mm(side(scene.body.roll), lean(want))) : mm(C, lean(hd === 'up' ? 0 : want)), upv = mul(HM, [0, -1, 0]), hs = scene.body.headSpin != null ? scene.body.headSpin : scene.body.spin || 0, fv = mul(HM, hs ? mul(spun(hs), [0, 0, 1]) : [0, 0, 1]);
    const tilt = hd === 'up' && !scene.body.roll ? 0 : Math.atan2(upv[0], -upv[1]) / D2R, near90 = Math.round(tilt / 90) * 90, roll = Math.abs(tilt - near90) < (scene.body.headTol != null ? scene.body.headTol : 16) ? near90   : Math.round(tilt / (scene.body.headStep || 9)) * (scene.body.headStep || 9), rr = roll * D2R, ux = Math.cos(rr), uy = Math.sin(rr); // (close to a quarter turn it goes all the way: then not a pixel is lost)
    const yawH0 = Math.round(Math.atan2(fv[0] * ux + fv[1] * uy, fv[2]) / D2R / 3) * 3, yawH = Math.abs(yawH0) > 78 ? Math.sign(yawH0) * 78 : yawH0; // (lying down or leaning back, the face still turns to us enough to see it)
    // the light stays where it is while the head turns
    const LH = [LIT[0] * ux + LIT[1] * uy, -LIT[0] * uy + LIT[1] * ux, LIT[2]], ho = mul(C, scene.body.headAt || [0, 0, 0]), hp = V.add(nk, ho);
    const HS = head ? head(yawH, scene.face || 'normal', roll || scene.light ? LH : null, roll, flat) : null;
    if (roll === 0) prims.push(A.limb(body.from(V.sub(V.add(hp, [0, -2.4, 0]), [body.tx, body.ty, body.tz])), [0, -31.4, -0.6 - J.bow * 0.06], () => s.neck, P.NECK, 'skin'));
    else prims.push(A.limb(body.from(V.sub(V.add(hp, V.mul([uy, -ux, 0], 3.2)), [body.tx, body.ty, body.tz])), [0, -31.4, -0.6 - J.bow * 0.06], () => s.neck, P.NECK, 'skin'));
    // ---- the equipment
    const K = Kit(cam, ov); if (scene.kit) scene.kit(K, J, s); prims.push(...K.out);
    const B = raster(prims, (p) => (p.world ? room : body));
    const ctx = { cfg, s, J, view: { ...body, yaw: cam.yaw }, hairDef: F.HAIRS[cfg.hair] || F.HAIRS.crop, yaw: cam.yaw, wear: rctx.wear };
    const out = F.paint(prims, B, ctx, { light: LIT, noFace: true });
    // ---- set the head on
    const z = B.z, part = new Int8Array(W * H); for (let i = 0; i < W * H; i++) part[i] = B.prim[i] >= 0 ? prims[B.prim[i]].part : 0;
    const pic = { out, z, tone: out.tone, prim: B.prim, prims, room, B, W, H, body, J, headAt: [hp, yawH, roll, flat] };
    if (HS) {
      const hx = Math.round(hp[0] + AX), hy = Math.round(hp[1] + AY), hz = hp[2]; pic.head = [hx, hy]; pic.headPx = new Uint8Array(W * H);
      for (let y = 0; y < HS.h; y++) for (let x = 0; x < HS.w; x++) {
        const j = y * HS.w + x, X = hx + x - HS.nx, Y = hy + y - HS.ny; if (!HS.px[j] || X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const i = Y * W + X; pic.headPx[i] = 1; const zh = (HS.tone[j] >= 0 ? HS.z[j] : HS.zo[j] - 0.5) + hz, here = B.prim[i] >= 0;
        if (roll && room.from([X + 0.5 - AX - room.tx, Y + 0.5 - AY - room.ty, hz - room.tz])[1] > -0.9) continue; // (hair lies on the floor, it doesn't go through it)
        const hov = here ? prims[B.prim[i]].hov || 0 : 0; if (hov > 0 || (here && !hov && z[i] > zh + (prims[B.prim[i]].mat === 'skin' ? -3 : 0))) continue;
        if (HS.tone[j] < 0 && here) { if (!hov && z[i] > zh - 1.0) continue; out[i] = A.mix(out[i] || '#000000', '#0b0a10', 0.5); continue; }
        out[i] = HS.px[j]; z[i] = zh; pic.tone[i] = HS.tone[j]; B.prim[i] = -2;
      }
      // what passes in front of the face keeps its edge
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (B.prim[i] !== -2 || pic.tone[i] < 0) continue; for (const j of [i - 1, i + 1, i - W, i + W]) if (B.prim[j] >= 0 && (z[j] > z[i] + 1.1 || prims[B.prim[j]].hov > 0) && !prims[B.prim[j]].fly) { out[i] = A.mix(out[i], '#0b0a10', 0.55); break; } }
    }
    if (scene.own) return pic;
    // ---- the floor (rx across the picture, rz into it): a round mat, and under everything on it, its shadow (straight down)
    const floor = (pic.floor = new Uint8Array(W * H)), sh = (pic.shade = new Uint8Array(W * H)), fl = { rx: 27, rz: 25, x: cam.at[0], z: cam.at[1], ...scene.floor }, cy_ = Math.cos(cam.yaw * D2R), sy_ = Math.sin(cam.yaw * D2R), dn = room.from([0, 0, 1]);
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const b = room.from([X + 0.5 - AX - room.tx, Y + 0.5 - AY - room.ty, 0]); if (Math.abs(dn[1]) < 1e-4) continue; const t = -b[1] / dn[1], x = b[0] + dn[0] * t - fl.x, zz = b[2] + dn[2] * t - fl.z, q = Math.hypot((cy_ * x + sy_ * zz) / fl.rx, (cy_ * zz - sy_ * x) / fl.rz); if (q < 1) floor[Y * W + X] = fl.lines && ((((zz + (fl.slide || 0)) % fl.lines) + fl.lines) % fl.lines) < 1.1 ? 2 : 1; }
    const inF = (i) => floor[i] === 1 || floor[i] === 2; for (let Y = 1; Y < H - 1; Y++) for (let X = 1; X < W - 1; X++) { const i = Y * W + X; if (inF(i) && !(floor[i - 1] && floor[i + 1] && floor[i - W] && floor[i + W])) floor[i] = 3; }
    for (let i = 0; i < W * H; i++) { if (B.prim[i] === -1 || z[i] < -1e8) continue; const vx = (i % W) + 0.5 - AX - room.tx, vy = Math.floor(i / W) + 0.5 - AY - room.ty, p = room.from([vx, vy, z[i] - room.tz]), q = room.to([p[0], 0, p[2]]), X = Math.floor(q[0] + room.tx + AX), Y = Math.floor(q[1] + room.ty + AY); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [-1, 0]]) if (X + a >= 0 && X + a < W && Y + b >= 0 && Y + b < H) sh[(Y + b) * W + X + a] = 1; }
    return pic;
  }
  // THE shoe: a black trainer on a white sole, the same pair on everybody in every lift. It's a real 3D shape (not a
  // drawing that gets turned), so it's the same shoe at any angle: flat, on its toes, on a plate or in the air.
  // Its own frame: u toward the toes, v up from the sole, w sideways. The ankle is 4.4 above the sole
  function trainer(ank, toe, turn, part, s, roll) {
    const th = toe * D2R, t = turn * D2R, k = s.m ? 1 : 0.94, R = roll ? (v) => mul(side(roll), v) : (v) => v, f = R([Math.sin(t) * Math.cos(th), -Math.sin(th), Math.cos(t) * Math.cos(th)]), u = R([-Math.sin(t) * Math.sin(th), -Math.cos(th), -Math.cos(t) * Math.sin(th)]), w = V.cross(u, f);
    const at = (a, b) => V.add(V.add(ank, V.mul(f, a * k)), V.mul(u, b - 4.4)), floor = { c: at(0, 0), n: V.mul(u, -1) };
    const tex = (m) => { const q = V.sub(m, floor.c), a = V.dot(q, f) / k, b = V.dot(q, u), c = Math.abs(V.dot(q, w)); return [b < 1.15 ? G.SOLE : a < -1.5 && b < 3.3 ? G.HEEL : a > 0.9 && a < 3.2 && c < 1.0 && b > 2.2 ? G.LACE : G.SHOE, 0]; };
    const o = { part, mat: 'gym', world: 1, tex, trainer: 1, toneOf: (nx, ny, nz, I) => (I > 0.45 ? 1 : I > -0.1 ? 2 : 3) };
    return [{ t: 'limb', a: at(-0.75, 1.75), b: at(3.75, 1.35), rf: (q) => (2.15 - 0.3 * q) * k, clip: [floor], ...o }, { t: 'limb', a: at(-0.7, 2.2), b: at(-0.45, 3.5), rf: () => 1.75 * k, ...o }];
  }
  // Turning pixel art to any angle without breaking it up: blown up 8x (every step keeps edges crisp), turned, sampled back
  function turned(src, w, h, cx, cy, deg) {
    const N = 96, C0 = N / 2, out = new Int32Array(N * N).fill(-1), a = deg * D2R, c = Math.cos(a), s = Math.sin(a);
    if (deg % 90 === 0) { const C1 = Math.round(c), S1 = Math.round(s); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = x - C0, dy = y - C0, X = cx + dx * C1 + dy * S1, Y = cy - dx * S1 + dy * C1; if (X >= 0 && Y >= 0 && X < w && Y < h) out[y * N + x] = Y * w + X; } return { map: out, N, C0 }; }
    // ids by colour, so equal colours count as equal while it grows
    let W1 = w, H1 = h, g = new Int32Array(w * h), ids = new Map(); for (let i = 0; i < w * h; i++) { const k = src[i] || ''; if (!ids.has(k)) ids.set(k, ids.size); g[i] = ids.get(k); } let at = new Int32Array(w * h); for (let i = 0; i < w * h; i++) at[i] = i;
    for (let k = 0; k < 3; k++) { const W2 = W1 * 2, H2 = H1 * 2, g2 = new Int32Array(W2 * H2), a2 = new Int32Array(W2 * H2); for (let y = 0; y < H1; y++) for (let x = 0; x < W1; x++) { const i = y * W1 + x, E = g[i], iB = y ? i - W1 : i, iH = y < H1 - 1 ? i + W1 : i, iD = x ? i - 1 : i, iF = x < W1 - 1 ? i + 1 : i, Bb = g[iB], Hh = g[iH], Dd = g[iD], Ff = g[iF]; let p = i, q = i, r = i, t = i; if (Bb !== Hh && Dd !== Ff) { if (Dd === Bb) p = iD; if (Bb === Ff) q = iF; if (Dd === Hh) r = iD; if (Hh === Ff) t = iF; } void E; const o = y * 2 * W2 + x * 2; g2[o] = g[p]; a2[o] = at[p]; g2[o + 1] = g[q]; a2[o + 1] = at[q]; g2[o + W2] = g[r]; a2[o + W2] = at[r]; g2[o + W2 + 1] = g[t]; a2[o + W2 + 1] = at[t]; } g = g2; at = a2; W1 = W2; H1 = H2; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = x - C0, dy = y - C0, X = Math.floor((cx + 0.5 + dx * c + dy * s) * 8), Y = Math.floor((cy + 0.5 - dx * s + dy * c) * 8); if (X >= 0 && Y >= 0 && X < W1 && Y < H1) out[y * N + x] = at[Y * W1 + X]; }
    return { map: out, N, C0 };
  }
  // The head by itself (from the normal-size renderer): kept, since it's the same in every frame
  // (headsOf: the same for the Club, in whatever they've got on)
  const heads = (AV2, FIG2) => headsOf(AV2, FIG2, (cfg) => [dressed(cfg), dressed(cfg, true)]);
  function headsOf(AV2, FIG2, looks = (cfg) => [cfg, cfg]) {
    const kept = new Map();
    return (cfg0) => {
      const both = looks(cfg0), keys = both.map((c) => JSON.stringify(c));
      return (yaw, face, light, roll, flat) => {
        const cfg = both[flat ? 1 : 0], key0 = keys[flat ? 1 : 0];
        const key = `${key0}|${yaw}|${face}|${roll}${light ? '|' + light.map((v) => v.toFixed(2)) : ''}`; if (kept.has(key)) return kept.get(key);
        const s = AV2.spec(cfg.gender, cfg.build); AV2.setHead(cfg.gender, cfg.head); const J = FIG2.pose(s, 'idle', 0); J.only = 'head';
        const px = FIG2.render(cfg, 'idle', 0, { yaw, face, J, light: light || undefined, debug: true }), w = AV2.W, h = AV2.H, zo = new Float32Array(w * h), z = px.B.z;
        // the outline sits just behind whatever it goes round
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!px[i] || px.tone[i] >= 0) continue; let b = -1e9; for (const j of [i - 1, i + 1, i - w, i + w]) if (px.tone[j] >= 0) b = Math.max(b, z[j]); zo[i] = b > -1e8 ? b : 0; }
        const t = turned(px, w, h, AV2.AX, AV2.AY - 33, roll || 0), M = t.N * t.N, r = { px: new Array(M).fill(null), z: new Float32Array(M), zo: new Float32Array(M), tone: new Int8Array(M).fill(-1), w: t.N, h: t.N, nx: t.C0, ny: t.C0 };
        for (let i = 0; i < M; i++) { const j = t.map[i]; if (j < 0 || !px[j]) continue; r.px[i] = px[j]; r.z[i] = z[j]; r.zo[i] = zo[j]; r.tone[i] = px.tone[j]; } if (kept.size > 90) kept.clear(); kept.set(key, r); return r;
      };
    };
  }

  // ================================================================== FOR THE APP
  // A lift as a run of ready pictures: `count` moments of the rep (evenly spread from u = 0 to 1), then one more with a blink
  const REP = 30;
  const info = (l) => ({ id: l.id, count: l.loop ? l.frames : REP, beat: l.beat, loop: l.loop || 0, hold: Boolean(l.hold) });
  // The floor and its shadows are see-through, so the same picture sits on a light or a dark page
  const FLOOR = [null, [126, 137, 170, 46], [126, 137, 170, 92], [126, 137, 170, 120]], SHADE = [0, 0, 0, 92];
  function paintOne(l, i, cfg, head) {
    const n = info(l).count, blink = i >= n, u = blink ? 0 : l.loop ? i / n : i / (n - 1), sc = l.at(u), p = render(cfg, { cam: l.cam, ...sc, face: blink ? 'blink' : sc.face }, head), out = new Uint8ClampedArray(W * H * 4);
    for (let k = 0, o = 0; k < W * H; k++, o += 4) {
      const h = p.out[k]; if (h) { const v = parseInt(h.slice(1), 16); out[o] = v >> 16; out[o + 1] = (v >> 8) & 255; out[o + 2] = v & 255; out[o + 3] = 255; continue; }
      const f = p.floor[k]; if (!f) continue; const c = p.shade[k] ? SHADE : FLOOR[f]; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = c[3];
    }
    return out;
  }

  // ONE MOMENT, CAST IN METAL (for the trophy shelf): how bright each spot is, 1 (the dark edge) to 7 (the glint), 0 where
  // there's nothing. The app pours bronze, silver or gold into it. Half of it is how the light falls, half is what was
  // there, so a dark pair of shorts and a light face still read. x, y: where the cut-out sits on the stage
  function castOne(l, u, cfg, head) {
    const p = render(cfg, { cam: l.cam, ...l.at(u) }, head); let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (p.out[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, lv = new Uint8Array(w * h), FALL = [4.6, 4.6, 3.7, 2.7, 1.8];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y0 + y) * W + x0 + x, c = p.out[k]; if (!c) continue;
      const n = parseInt(c.slice(1), 16), v = (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255, t = p.tone[k]; let g = 0.35;
      if (t >= 0) { g = FALL[Math.min(4, t)] * 0.42 + Math.pow(v, 0.82) * 3.65; if (v < 0.1) g = Math.min(g, 1.1); if (t !== 1) g = Math.min(g, 5.2); }
      lv[y * w + x] = 1 + clamp(Math.round(g + ((h - y) / h - 0.5) * 0.7), 0, 6);
    }
    return { x: x0, y: y0, w, h, lv };
  }

  return { info, paintOne, castOne, lies, W, H, render, heads, headsOf, dressed, LIGHT, G, PART, camera, lean, frame, mul, mulT, mm, rig, bones, Kit, raster, clamp, lerp, mix3, ease, D2R, HIP, STAND, LEGS, ARMS };
})();
