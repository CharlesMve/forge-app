/* The Club's gym, in use: people on the machines, at the punching bag, in the ring. The body and the raster
   are the how-to stage's (stage.js), in their own clothes.
   A move: at(i), the scene for picture i (moves.js: how many there are, and how fast they go). */
const GYMLIFTS = (() => {
  const S = LIFTSTAGE, { clamp, lerp, ease, G, D2R } = S, sin = (d) => Math.sin(d * D2R), cos = (d) => Math.cos(d * D2R);
  const both = (x, y, z) => [[-x, y, z], [x, y, z]], M = {}, RED = 126, BLUE = 127, LEATHER = 119, mix = S.mix3;
  for (const [k, c] of [[RED, '#c8352e'], [BLUE, '#2f63c0'], [LEATHER, '#23252c']]) AV.FIXED[k] = AV.ramp(c);
  const BIG = '#2f6fe0', SMALL = 118, POST = 117, SEAT = 116, NEAR = -1; AV.FIXED[SEAT] = AV.ramp('#d2423a'); AV.FIXED[SMALL] = AV.ramp('#e6b62e'); AV.FIXED[POST] = AV.ramp('#2a2d35');
  // there and back: n pictures, resting a little at each end
  const pong = (i, n) => { const u = i / n; return u < 0.5 ? ease(clamp(u / 0.44, 0, 1)) : 1 - ease(clamp((u - 0.5) / 0.44, 0, 1)); };
  const strain = (u, a, b) => (u > a && u < b ? 'strain' : 'normal');

  // ---------------------------------------------------------------- the bench: on their back along it, head to the left, seen from as
  // high up as the room is (so they lie along the pad, not on edge), a foot down either side. In the room's own measurements: the
  // pad's top is 13.8 up, the rack's posts are 15.6 out, and the bar rests where straight arms reach
  M.bench = { at: (i) => {
    const u = pong(i, 12), y = lerp(-34.6, -24.4, u), z = lerp(-13.4, -9.4, u);
    return { face: strain(u, 0.4, 1.01), flat: true, cam: { yaw: 90, el: 37, at: [0, 0] },
      body: { hip: [0, -18.2, 2.5], lean: -90, head: 'back', headAt: [0, -3.6, 0], hands: both(9.0, y, z), elbows: [[-1, 0.6, 0.2], [1, 0.6, 0.2]], feet: both(8.4, -4.4, 8.5), knees: [[-0.3, -1, 0.6], [0.3, -1, 0.6]] },
      kit: (K) => { const part = K.next(); K.rod([-31, y, z], [31, y, z], 0.62, G.CHROME, { part }); for (const d of [-1, 1]) { K.plate([d * 24, y, z], [1, 0, 0], 6.6); K.plate([d * 26.6, y, z], [1, 0, 0], 4.4, { reg: SMALL }); }
        // the post on this side of them (the far one's in the picture of the room)
        K.box([NEAR * 15.6, -19, -14.4], [0.9, 19, 0.9], POST); } };
  } };

  // Machines are seen from above, like the room is: EL up, so a pixel of height is 1/cos of it and a pixel of depth 1/sin
  const up = (px, el) => -px / cos(el), out = (px, el) => px / sin(el);

  // ---------------------------------------------------------------- the rower: catch, drive, finish, and back. On the seat, a leg
  // down either side of the rail, a foot on each plate
  const ROW = 27;
  M.row = { at: (i) => {
    const u = i / 16, drive = 0.42, legs = u < drive ? ease(clamp(u / 0.26, 0, 1)) : 1 - ease(clamp((u - 0.56) / 0.40, 0, 1)), pull = u < drive ? ease(clamp((u - 0.16) / 0.26, 0, 1)) : 1 - ease(clamp((u - drive) / 0.2, 0, 1)), ln = lerp(26, -20, u < drive ? ease(clamp((u - 0.08) / 0.3, 0, 1)) : 1 - ease(clamp((u - 0.5) / 0.26, 0, 1)));
    const hz = lerp(1.6, -9.0, legs), hip = [0, up(17.2, ROW) - 3.4, hz], sh = hz + 14 * sin(ln), hands = both(3.4, hip[1] - lerp(4.5, 6, pull), lerp(sh + 14.4, hz + 5.6, pull));
    return { face: strain(u, 0.08, 0.4), cam: { yaw: 90, el: ROW, at: [0, 0] },
      body: { hip, lean: ln, hands, elbows: [[-0.8, 0.6, -0.6], [0.8, 0.6, -0.6]], feet: both(out(3.1, ROW), up(12.2, ROW), 15.2), toes: [-38, -38], knees: [[-0.45, -1, 0.2], [0.45, -1, 0.2]] },
      kit: (K) => { rowKit(K, hz); K.rod([-7, hands[0][1], hands[0][2]], [7, hands[0][1], hands[0][2]], 0.7, G.CHROME); K.line([0, hands[0][1], hands[0][2]], [0, up(16, ROW), 24], G.CABLE); } };
  } };
  // (its seat, rail and foot plates: drawn with them, so a leg can go either side)
  const rowKit = (K, z) => { K.box([0, up(15.7, ROW), z - 1.2], [out(2.7, ROW), 1.7, 5.6], LEATHER); K.box([0, up(11.6, ROW), 0.6], [out(0.95, ROW), 1.0, 22.6], G.CHROME); for (const q of [-1, 1]) K.box([q * out(3.1, ROW), up(12.4, ROW), 18.4], [out(1.7, ROW), 4.2, 0.7], G.STACK); };

  // ---------------------------------------------------------------- the lat pulldown: astride the seat, facing the tower, a foot
  // down either side and both knees tucked under the roller
  const PULL = 27;
  M.pulldown = { at: (i) => {
    const u = pong(i, 12), ln = lerp(-3, -14, u), hip = [0, up(9.6, PULL) - 3.4, -2], bar = [0, hip[1] - lerp(36, 16.5, u), lerp(8.4, 6.6, u)];
    return { face: strain(u, 0.35, 1.01), cam: { yaw: 90, el: PULL, at: [0, 0] }, lift: u,
      body: { hip, lean: ln, hands: both(9.5, bar[1], bar[2]), elbows: [[-0.8, 0.9, 0.05], [0.8, 0.9, 0.05]], feet: both(out(4.6, PULL), -4.4, 6.6), knees: [[-0.75, -1, 0.8], [0.75, -1, 0.8]] },
      kit: (K) => { pullKit(K); K.rod([-13, bar[1], bar[2]], [13, bar[1], bar[2]], 0.75, G.CHROME); K.line([0, bar[1] - 0.6, bar[2]], [0, up(60, PULL), 8.6], G.CABLE); } };
  } };
  // (its seat and roller, for the same reason)
  const pullKit = (K) => { K.box([0, up(8.1, PULL), -1.8], [out(2.5, PULL), 1.7, 5.6], SEAT); K.box([0, up(3.6, PULL), -1.8], [1.4, 3.6, 1.6], G.DARK); K.box([0, up(8.6, PULL), 9.6], [0.9, 9.6, 0.9], G.DARK); K.rod([-out(4.2, PULL), up(17.4, PULL), 7.6], [out(4.2, PULL), up(17.4, PULL), 7.6], 1.15, LEATHER); };

  // ---------------------------------------------------------------- boxing. Who's who by the colour of their gloves
  // a stance (left foot forward, both hands up) that every punch comes out of and goes back to
  const GUARD = { L: [-4.6, -37.2, 11.0], R: [4.4, -36.6, 7.4] };
  const stance = (o = {}) => {
    const { bob = 0, fwd = 0, twist = 0, ln = 6, L = GUARD.L, R = GUARD.R, step = 0, side = 0 } = o, y = -19.8 + bob;
    return { hip: [side, y, fwd], lean: ln, spin: twist, headSpin: 0, hands: [[L[0], L[1] + bob, L[2] + fwd], [R[0], R[1] + bob, R[2] + fwd]], elbows: [[-0.6, 1, -0.1], [0.6, 1, -0.1]], over: o.over, feet: [[-3.4, -4.4, 7.4 + step], [4.6, -4.4, -6.4 + step * 0.4]], toes: [0, o.push ? 26 : 8], knees: [[-0.2, -0.3, 1], [0.35, -0.3, 1]] };
  };
  const gloves = (K, b, reg) => b.hands.forEach((h, i) => { const o = { hov: K.over[i], part: K.next() }; K.ball(h, 3.35, reg, o); K.ball([h[0], h[1] - 0.6, h[2] + 1.6], 2.6, reg, o); });
  // [jab, cross, hook, body shot] then the same hands doing nothing much: guard, bounce, block, slip, hit
  const jab = (k) => ({ L: mix(GUARD.L, [-1.2, -36.4, 25.5], k), twist: 16 * k, ln: 6 + 5 * k, fwd: 2.4 * k, step: 1.5 * k, over: [1, 0] });
  const cross = (k) => ({ R: mix(GUARD.R, [0.8, -36.2, 26.5], k), twist: -34 * k, ln: 6 + 8 * k, fwd: 3.4 * k, push: k > 0.3, over: [0, 1] });
  const hook = (k) => ({ L: k < 0.5 ? mix(GUARD.L, [-13.5, -35, 9], k * 2) : mix([-13.5, -35, 9], [2.6, -35.4, 18.8], k * 2 - 1), twist: k < 0.5 ? -20 * k * 2 : lerp(-20, 34, k * 2 - 1), ln: 7, fwd: 2 * k, over: [1, 0] });
  const body = (k) => ({ R: mix(GUARD.R, [2.2, -25.0, 22.5], k), twist: -30 * k, bob: 3.2 * k, ln: 6 + 12 * k, fwd: 2.2 * k, push: k > 0.3, over: [0, 1] });
  // the round: a list of [what, how far], one per picture
  const ROUND = [['g', 0], ['g', 1], ['jab', 0.55], ['jab', 1], ['jab', 0.3], ['g', 0], ['jab', 1], ['cross', 0.4], ['cross', 1], ['cross', 0.35], ['g', 1], ['g', 0], ['hook', 0.45], ['hook', 1], ['hook', 0.7], ['g', 1], ['body', 0.5], ['body', 1], ['body', 0.4], ['cross', 0.6], ['cross', 1], ['cross', 0.3], ['g', 0], ['g', 1]];
  const DOES = { g: (k) => ({ bob: k * 0.9, ln: 6 + k }), jab, cross, hook, body, block: (k) => ({ L: [-3.2, -40.4 + k, 8.4], R: [2.8, -40.0 + k, 7.0], ln: 1 - 3 * k, fwd: -1.6 * k, bob: 1.2 * k }), slip: (k) => ({ side: -5 * k, bob: 3.4 * k, ln: 10 * k + 6, twist: -14 * k }), hit: (k) => ({ ln: 6 - 17 * k, fwd: -2.8 * k, bob: 0.8 * k, L: mix(GUARD.L, [-6, -33, 9], k), R: mix(GUARD.R, [6, -32, 6], k) }) };
  const LAND = ROUND.map(([w, k]) => (k === 1 && w !== 'g' ? w : null)); // (which pictures are the moment it lands)
  const boxer = (yaw, reg) => ({ land: LAND, at: (i) => { const [w, k] = ROUND[i], b = stance(DOES[w](k)); return { face: k === 1 && w !== 'g' ? 'strain' : 'normal', cam: { yaw, el: 4, at: [0, 0] }, body: b, kit: (K) => gloves(K, b, reg) }; } });
  M.bagR = boxer(74, RED); M.bagL = boxer(-74, RED);
  // sparring: one picture for each thing there is to do, picked one at a time
  const SPAR = [['g', 0], ['g', 1], ['jab', 0.5], ['jab', 1], ['cross', 0.45], ['cross', 1], ['hook', 0.45], ['hook', 1], ['body', 0.5], ['body', 1], ['block', 0], ['block', 1], ['slip', 0.5], ['slip', 1], ['hit', 0.5], ['hit', 1]];
  const spar = (yaw, reg) => ({ at: (i) => { const [w, k] = SPAR[i], b = stance(DOES[w](k)); return { face: w === 'hit' ? 'shock' : k === 1 && w !== 'g' && w !== 'block' ? 'strain' : 'normal', cam: { yaw, el: 4, at: [0, 0] }, body: b, kit: (K) => gloves(K, b, reg) }; } });
  M.sparR = spar(74, RED); M.sparL = spar(-74, BLUE);

  // ---------------------------------------------------------------- on the open floor: a kettlebell swing, push-ups
  M.swing = { at: (i) => {
    const u = i / 14, k = (1 - Math.cos(u * 2 * Math.PI)) / 2, ln = lerp(46, -5, ease(k)), dn = lerp(5.2, 0, ease(k)), hip = [0, -20.6 + dn, lerp(-5.5, 0.6, k)], sh = [0, hip[1] - 14 * cos(ln), hip[2] + 14 * sin(ln)], a = lerp(-112, -4, k), R = 16.6, h = [0, sh[1] - R * sin(a), sh[2] + R * cos(a)], d = [0, -sin(a), cos(a)];
    return { face: strain(k, 0.3, 0.75), cam: { yaw: 66, el: 5, at: [0, 0] }, body: { hip, lean: ln, hands: [[-1.6, h[1], h[2]], [1.6, h[1], h[2]]], elbows: [[-0.6, 1, -0.2], [0.6, 1, -0.2]], feet: both(6.2, -4.4, 0), knees: [[-0.4, -0.3, 1], [0.4, -0.3, 1]], over: [1, 1] },
      kit: (K) => { const b = [0, h[1] + d[1] * 4.6, h[2] + d[2] * 4.6], part = K.next(); K.rod([-2.2, h[1], h[2]], [2.2, h[1], h[2]], 0.6, G.DARK, { part }); for (const q of [-1, 1]) K.rod([q * 2.2, h[1], h[2]], [q * 1.6, b[1] - d[1] * 2, b[2] - d[2] * 2], 0.6, G.DARK, { part }); K.ball(b, 3.7, BLUE, { part }); } };
  } };
  M.pushup = { at: (i) => {
    const u = pong(i, 12), sy = lerp(-17.4, -8.4, u), a = Math.atan2(sy + 5.4, 34) / D2R, ln = 90 + a, hip = [0, lerp(-13.4, -7.6, u), -4], feet = both(2.8, -4.6, -31);
    return { face: strain(u, 0.4, 1.01), cam: { yaw: 90, el: 9, at: [0, -6] }, body: { hip, lean: ln, head: 62, headAt: [0, 0.4, 1.0], hands: both(7.6, -1.9, 9.6), elbows: [[-0.6, -0.2, -1], [0.6, -0.2, -1]], feet, toes: [82, 82], knees: [[0, 1, 0], [0, 1, 0]] } };
  } };

  // ================================================================== getting on (and, played backwards, off)
  // A few moments on the way, each with how far along it comes, and the pictures in between worked out from those
  const NONE = { hip: [0, -17.6, 0], lean: 0, spin: 0, head: 0, headAt: [0, 0, 0], hands: both(7.6, -15.4, 0.4), elbows: [[-0.35, 0.3, -1], [0.35, 0.3, -1]], feet: [[-2.7, -4.4, 0.7], [2.7, -4.4, -0.9]], toes: [0, 0], knees: [[-0.1, -0.3, 1], [0.1, -0.3, 1]], leg: 1, arm: 1 };
  // standing: across, forward, and how high up the room's seen from (then they're drawn that much taller, so they stay the size they were)
  const stand = (x = 0, z = 0, el = 0, o = {}) => { const k = 1 / cos(el), sink = 14 * (k - 1) - (el > 20 ? 3.2 : 0.8), v = ([a, b, c]) => [a + x, b, c + z]; return { ...NONE, leg: (17.6 * k + sink - 4.4) / 16.4, arm: 0.92, hip: [x, -17.6 * k - sink, z], hands: both(7.6, -15.4 * k - sink, 0.4).map(v), feet: NONE.feet.map(v), ...o }; };
  const blend = (a, b, t) => { if (typeof a === 'number') return lerp(a, b, t); if (Array.isArray(a)) return a.map((v, i) => blend(v, b[i], t)); return t < 0.5 ? a : b; };
  const full = (b) => { const o = { ...NONE, ...b }; o.head = b.head === 'back' ? b.lean : typeof b.head === 'number' ? b.head : 0; return o; };
  // keys: [[when (0..1), body], ...]; the last one is the move's own first picture
  function getOn(id, keys, o) {
    const n = MOVES[id + '+'].n, first = M[id].at(0), K1 = [...keys, [1, first.body]].map(([t, b]) => [t, full(b)]);
    M[id + '+'] = { at: (i) => {
      const u = i / n; let j = 0; while (j < K1.length - 2 && u > K1[j + 1][0]) j++; const [t0, a] = K1[j], [t1, b] = K1[j + 1], t = ease(clamp((u - t0) / (t1 - t0), 0, 1)), B = {};
      for (const k of Object.keys(NONE)) B[k] = blend(a[k], b[k], t); if (first.body.over && u > 0.7) B.over = first.body.over; if (Math.abs(B.lean) < 60) { B.headTol = 6; B.headStep = 6; } if (o.lift) o.lift(B, u);
      return { face: 'normal', cam: first.cam, flat: first.flat ? B.lean < -50 : undefined, body: B, kit: (K) => o.kit && o.kit(K, B, u) };
    } };
  }
  const arc = (u, a, b) => (u > a && u < b ? Math.sin(((u - a) / (b - a)) * Math.PI) : 0);
  // the bench: round the end of it with their back to it, feet either side, sit, lie back, take the bar
  { const el = 37, hipS = -18.2;
    getOn('bench', [
      [0, stand(0, 24, el)], [0.3, stand(0, 11, el, { feet: both(8.0, -4.4, 11), hands: both(8.4, -20, 12) })],
      [0.52, { hip: [0, hipS, 3.4], lean: 10, hands: both(6.4, -19.5, 10.5), feet: both(8.4, -4.4, 9), knees: [[-0.3, -1, 0.6], [0.3, -1, 0.6]] }],
      [0.78, { hip: [0, hipS, 2.8], lean: -58, head: -58, headAt: [0, -2, 0], hands: both(9.0, -27, -1), elbows: [[-1, 0.6, 0.2], [1, 0.6, 0.2]], feet: both(8.4, -4.4, 8.5), knees: [[-0.3, -1, 0.6], [0.3, -1, 0.6]] }],
    ], { lift: (B, u) => { B.feet = B.feet.map((f, i) => [f[0], f[1] - 3 * arc(u, i ? 0.02 : 0.14, i ? 0.16 : 0.3), f[2]]); } }); }
  // the rower and the pulldown: alongside it, the far leg over, sit, feet where they go, hands on
  const astride = (id, el, seat, side) => {
    const f = M[id].at(0).body, x0 = -out(side, el), top = seat[0], z = seat[1], st = stand(0, z, el);
    getOn(id, [
      [0, stand(x0, z - 1, el)],
      [0.24, stand(x0 * 0.55, z, el, { lean: 4, feet: [[x0 - 1.5, -4.4, z - 0.5], [x0 * 0.2, -14.5, z + 1]], hands: [[x0 * 0.55 - 9, st.hands[0][1] - 4, z + 3], [x0 * 0.55 + 9, st.hands[1][1] - 3, z + 1]] })],
      [0.44, stand(0, z, el, { feet: [[-out(4.4, el), -4.4, z + 2], [out(4.4, el), -4.4, z + 1]] })],
      [0.68, { hip: [0, top, z], lean: 9, hands: both(6.6, top - 3, z + 7), elbows: [[-0.8, 0.6, -0.4], [0.8, 0.6, -0.4]], feet: both(out(4.2, el), -4.4, z + 6), knees: [[-0.5, -1, 0.6], [0.5, -1, 0.6]] }],
      ...(id === 'row' ? [[0.86, { hip: [0, top, z], lean: 16, hands: both(5, top - 5, z + 11), elbows: f.elbows, feet: f.feet, toes: f.toes, knees: f.knees }]] : []),
    ], { kit: (K, B, u) => { if (id === 'row') { rowKit(K, lerp(z, M.row.seat0, clamp((u - 0.8) / 0.2, 0, 1))); } else pullKit(K); void B; } });
  };
  M.row.seat0 = 1.6;
  astride('row', ROW, [up(17.2, ROW) - 3.4, 0.4], 8); astride('pulldown', PULL, [up(9.6, PULL) - 3.4, -2], 9);
  // gloves: pulled on one after the other, knocked together, and up
  const gloveUp = (id, reg) => getOn(id, [
    [0, stand(0, 0, 4)], [0.26, stand(0, 0, 4, { lean: 5, hands: [[-1.6, -23.5, 8.2], [3.4, -24.5, 8.6]], elbows: [[-0.9, 0.7, -0.4], [0.9, 0.7, -0.4]] })], [0.46, stand(0, 0, 4, { lean: 4, hands: [[-3.6, -25, 8.6], [1.8, -24, 8.4]], elbows: [[-0.9, 0.7, -0.4], [0.9, 0.7, -0.4]] })],
    [0.66, stand(0, 0, 4, { lean: 2, hands: both(3.3, -29, 9.4), elbows: [[-0.9, 0.7, -0.2], [0.9, 0.7, -0.2]], feet: [[-3.0, -4.4, 4], [3.6, -4.4, -3]] })],
  ], { kit: (K, B, u) => { B.hands.forEach((h, i) => { if (u < (i ? 0.2 : 0.4)) return; const o = { hov: K.over[i], part: K.next() }; K.ball(h, 3.35, reg, o); K.ball([h[0], h[1] - 0.6, h[2] + 1.6], 2.6, reg, o); }); } });
  gloveUp('bagR', RED); gloveUp('bagL', RED); gloveUp('sparR', RED); gloveUp('sparL', BLUE);
  // the kettlebell: in both hands in front of them, a hinge at the hips, and back it goes
  { const f = M.swing.at(0).body; getOn('swing', [[0, stand(0, 0, 5, { hands: [[7.2, -15.6, 1.4], [8.4, -15.6, 1.4]] })], [0.34, stand(0, 0, 5, { arm: 1, feet: both(4.6, -4.4, 0), hands: both(1.6, -16.5, 6.4), elbows: f.elbows })]],
    { lift: (B, u) => { if (u < 0.34) B.hands[0] = blend([-7.6, -15.4, 0.4], [-1.6, -16.5, 6.4], ease(u / 0.34)); }, kit: (K, B, u) => { const q = clamp((u - 0.34) / 0.66, 0, 1), h = u < 0.34 ? [B.hands[1][0] - 1.6 * (u / 0.34), B.hands[1][1], B.hands[1][2]] : [0, B.hands[1][1], B.hands[1][2]], a = lerp(-90, -112, q), d = [0, -sin(a), cos(a)], b = [h[0], h[1] + d[1] * 4.6, h[2] + d[2] * 4.6], part = K.next(); K.rod([h[0] - 2.2, h[1], h[2]], [h[0] + 2.2, h[1], h[2]], 0.6, G.DARK, { part }); for (const s of [-1, 1]) K.rod([h[0] + s * 2.2, h[1], h[2]], [h[0] + s * 1.6, b[1] - d[1] * 2, b[2] - d[2] * 2], 0.6, G.DARK, { part }); K.ball(b, 3.7, BLUE, { part }); } }); }
  // push-ups: hands down, one foot back, then the other
  { const f = M.pushup.at(0).body;
    getOn('pushup', [[0, stand(0, -6, 9)], [0.42, { hip: [0, -13.6, -5], lean: 62, head: 40, hands: both(7.2, -4, 9.6), elbows: f.elbows, feet: [[-2.7, -4.4, -3], [2.7, -4.4, -4.5]], toes: [20, 20], knees: [[-0.2, -0.2, 1], [0.2, -0.2, 1]] }],
      [0.6, { hip: [0, -14.4, -4.6], lean: 74, head: 52, hands: both(7.6, -1.9, 9.6), elbows: f.elbows, feet: [[-2.8, -4.4, -12], [2.7, -4.6, -31]], toes: [40, 82], knees: [[-0.2, 0.4, 1], [0, 1, 0]] }]], { lift: (B, u) => { B.feet = [[B.feet[0][0], B.feet[0][1] - 3 * arc(u, 0.62, 0.95), B.feet[0][2]], [B.feet[1][0], B.feet[1][1] - 3 * arc(u, 0.42, 0.6), B.feet[1][2]]]; } }); }

  for (const k of Object.keys(M)) Object.assign(M[k], MOVES[k]);
  // ================================================================== a picture of it
  // the normal-size renderer draws the head (heads), this one everything else. Out come the pixels, their light bands and where the feet are
  function setUp(smallAV, smallFIG) {
    const kept = new Map(), HATS = ['skully', 'durag', 'headband'];
    const wearing = (cfg, flat) => { const acc = { ...(cfg.acc || {}), bag: null, belt: null }; if (flat && acc.hat && !HATS.includes(acc.hat)) acc.hat = null; if (flat) { delete acc.cap; delete acc.crown; } return { ...cfg, acc, hoodUp: 0 }; };
    const head = S.headsOf(smallAV, smallFIG);
    return (cfg0, id, i, opts = {}) => {
      const m = M[id], sc = m.at(((i % m.n) + m.n) % m.n), cfg = wearing(cfg0, sc.flat), p = S.render(cfg, { ...sc, own: true, accent: BIG, light: opts.light, face: opts.face && opts.face !== 'normal' ? opts.face : sc.face }, head(cfg));
      void kept; const o = p.out; o.tone = p.tone; return o;
    };
  }
  return { M, setUp, W: S.W, H: S.H, AX: AV.AX, AY: AV.AY };
})();
if (typeof module !== 'undefined') module.exports = GYMLIFTS;
