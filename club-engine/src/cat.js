/* FORGE Kitkat: the clubhouse cat. A small rig built from the same primitives as the people (av3), so he gets the
   same shading, outline and room light. The spine is a chain that can bend all the way round, which is what lets
   him really curl up; every pose is a set of numbers, so getting from one to the next is just blending them.
   Seen from a little above (PITCH), like the furniture, so his back, his curl and his tail read at this size.
   render() returns the same thing FIG.render does: one hex colour per sprite pixel, plus the light band of each. */
const CAT = (() => {
  const A = (typeof AV !== 'undefined') ? AV : require('./av3.js');
  const { W, H, AX, AY } = A, N = W * H;
  const LIFT = 8;                                         // his feet stand this far above the sprite's bottom anchor
  const PITCH = (31 * Math.PI) / 180, PC = Math.cos(PITCH), PS = Math.sin(PITCH);
  const D2R = Math.PI / 180;
  const RG = { FUR: 1, STR: 2, WHT: 3, PINK: 4, COL: 5, BELL: 6 };
  const PT = { BODY: 1, HEAD: 2, LEGNF: 3, LEGFF: 4, LEGNB: 5, LEGFB: 6, TAIL: 7, EAR: 8, COLLAR: 9 };
  const PAL = {
    1: { spec: '#ffd9a0', hi: '#fbb768', base: '#f0994a', sh: '#cf7634', deep: '#a65626', line: '#4a200e' },
    2: { spec: '#e8984e', hi: '#d47d36', base: '#bd6428', sh: '#9c4c1f', deep: '#7b3817', line: '#3d190b' },
    3: { spec: '#ffffff', hi: '#fffaf0', base: '#fbeeda', sh: '#e2ccb2', deep: '#bfa488', line: '#4f3322' },
    4: { spec: '#ffc9c4', hi: '#f7aca8', base: '#ea8f8e', sh: '#cc7072', deep: '#a65358', line: '#4a200e' },
    5: { spec: '#ff8f80', hi: '#f0554a', base: '#d8322f', sh: '#aa2127', deep: '#7c161e', line: '#380a10' },
    6: { spec: '#fffbe0', hi: '#ffe27a', base: '#f5b72e', sh: '#c9851c', deep: '#8d5512', line: '#3b2206' },
  };
  const TN = ['spec', 'hi', 'base', 'sh', 'deep'];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => t * t * (3 - 2 * t);

  // ================================================================== POSES
  // Lengths in sprite pixels (y up is negative, z is where he's heading). Feet: [side, lift, forward]
  const STAND = {
    len: 9.6, bend: 0, hipY: -7.6, chestY: -7.9, arch: 0, hipX: 0, fat: 1, haunch: 0,
    // feet: left/right front, left/right back
    lf: [-1.9, 0, 4.6], rf: [1.9, 0, 4.6], lb: [-2.0, 0, -4.8], rb: [2.0, 0, -4.8],
    head: [0, -4.7, 3.3], hy: 0, hp: 0, hr: 0,             // head: from the chest; yaw, pitch (down +), roll
    tail: { e: 48, y: 0, de: 9, dy: 0, n: 7, s: 1.75 },     // elevation and side angle at the root, how much each link adds
    ear: 0, puff: 0, ox: 0, oy: 0, oz: 0, yaw: 0,           // ears back 0..1, tail puffed, whole-body offset, extra turn
    abs: 0, roll: 0, wx: 0, wz: 0, hang: 0,                         // feet given in place (not hung off a bent spine), rolled over, moved along the floor
  };
  const P = (o, base = STAND) => ({ ...base, ...o, tail: { ...base.tail, ...(o.tail || {}) } });
  // everything blends: numbers, points and the tail
  function blend(a, b, t) {
    const o = {};
    for (const k in a) {
      const u = a[k], v = b[k];
      if (typeof u === 'number') o[k] = u + (v - u) * t;
      else if (Array.isArray(u)) o[k] = u.map((q, i) => q + (v[i] - q) * t);
      else { o[k] = {}; for (const j in u) o[k][j] = u[j] + (v[j] - u[j]) * t; }
    }
    return o;
  }
  // through a list of poses: seq([[at, pose], ...], t)
  function seq(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return blend(keys[i - 1][1], keys[i][1], smooth((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
    return keys[keys.length - 1][1];
  }
  const SIT = P({
    len: 4.6, hipY: -3.7, chestY: -8.3, haunch: 1, lf: [-1.5, 0, 3.9], rf: [1.5, 0, 3.9], lb: [-3.3, 0, 1.6], rb: [3.3, 0, 1.6],
    head: [0, -5.0, 1.3], tail: { e: -28, y: 62, de: 6, dy: 23, n: 7, s: 1.75 }, oz: -0.4,
  });
  const LOAF = P({
    len: 8.0, hipY: -3.9, chestY: -4.1, haunch: 0.8, fat: 1.08, lf: [-1.7, 0, 4.4], rf: [1.7, 0, 4.4], lb: [-3.2, 0, -0.6], rb: [3.2, 0, -0.6],
    head: [0, -4.4, 2.2], tail: { e: -22, y: 60, de: 6, dy: 24, n: 7, s: 1.75 },
  });
  // lying on his side, half round: on the way into the curl
  const HALF = P({
    len: 10.4, bend: 120, hipY: -3.5, chestY: -4.0, haunch: 0.9, fat: 1.04, lf: [-1.0, 0, 3.4], rf: [2.2, 0, 3.0], lb: [-1.2, 0, 0.6], rb: [2.6, 0, 0.2],
    head: [0.5, -3.4, 2.4], hp: 14, hy: 8, tail: { e: -24, y: -34, de: 7, dy: -20, n: 7, s: 1.8 },
  });
  // the full croissant: nose to tail, paws tucked in, the tail wrapped round the front
  const CURL = P({
    len: 15.0, bend: 226, hipY: -3.7, chestY: -3.5, haunch: 1, fat: 1.1, lf: [1.0, 0, 1.2], rf: [1.8, 0, 0.6], lb: [1.2, 0, 1.0], rb: [2.0, 0, 0.4],
    head: [-1.7, -1.5, 2.9], hp: 14, hy: -54, hr: 14, tail: { e: -30, y: -2, de: 5, dy: -15, n: 7, s: 1.8 }, ear: 0.1,
  });
  const CROUCH = P({ hipY: -5.2, chestY: -5.4, lf: [-1.9, 0, 3.6], rf: [1.9, 0, 3.6], lb: [-2.3, 0, -3.0], rb: [2.3, 0, -3.0], haunch: 0.5, len: 8.6, head: [0, -4.0, 3.4], hp: -14, tail: { e: 6, y: 0, de: 3, dy: 5 }, ear: 0 });
  const LEAP = P({ hipY: -7.4, chestY: -10.4, len: 11.2, lf: [-1.7, -5.6, 8.6], rf: [1.7, -6.2, 9.0], lb: [-1.9, -0.6, -8.6], rb: [1.9, -0.2, -9.0], head: [0, -4.0, 4.0], hp: -8, tail: { e: -4, y: 0, de: 8, dy: 0 }, ear: 0.3 });
  const TUCK = P({ hipY: -9.2, chestY: -8.8, len: 9.0, arch: -1.6, lf: [-1.7, -2.8, 5.4], rf: [1.7, -2.4, 5.8], lb: [-1.9, -4.0, -2.4], rb: [1.9, -3.6, -2.0], head: [0, -4.3, 3.6], hp: 10, tail: { e: 40, y: 0, de: 5, dy: 0 }, ear: 0.2 });
  const LANDP = P({ hipY: -8.6, chestY: -5.4, len: 8.8, lf: [-1.9, 0, 4.4], rf: [1.9, 0, 4.4], lb: [-2.0, -1.6, -3.4], rb: [2.0, -1.2, -3.6], head: [0, -4.2, 3.2], hp: 12, tail: { e: 62, y: 0, de: 6, dy: 0 } });
  const BOW = P({ hipY: -8.6, chestY: -3.7, len: 10.6, lf: [-1.8, 0, 9.8], rf: [1.8, 0, 9.8], lb: [-2.1, 0, -4.4], rb: [2.1, 0, -4.4], head: [0, -3.4, 3.2], hp: -12, tail: { e: 74, y: 0, de: 13, dy: 0 }, ear: 0.4 });
  const ARCH = P({ hipY: -9.6, chestY: -9.4, len: 7.2, arch: -4.2, lf: [-1.7, 0, 2.6], rf: [1.7, 0, 2.6], lb: [-1.8, 0, -2.6], rb: [1.8, 0, -2.6], head: [0, -2.6, 4.0], hp: 6, tail: { e: 84, y: 0, de: 2, dy: 0 }, puff: 1, ear: 0.9 });
  const EAT = P({ hipY: -6.6, chestY: -5.0, len: 8.8, lf: [-2.1, 0, 3.6], rf: [2.1, 0, 3.6], lb: [-2.2, 0, -3.6], rb: [2.2, 0, -3.6], haunch: 0.3, head: [0, -0.6, 4.4], hp: 40, tail: { e: -6, y: 18, de: 4, dy: 12 } });
  const BELLY = P({ abs: 1, roll: 158, len: 9.4, hipY: -3.9, chestY: -4.0, lf: [-1.7, 1.6, 4.0], rf: [1.8, 1.6, 3.8], lb: [-2.5, 1.0, -4.4], rb: [2.5, 1.0, -4.2], haunch: 0.4, head: [0, -0.9, 5.0], hr: -130, hy: -45, hp: -6, tail: { e: 4, y: 20, de: 2, dy: 6 }, ear: 0.2 });
  const HELD = P({ abs: 1, hang: 1, len: 9.2, bend: 14, hipY: -4.4, chestY: -5.6, lf: [-1.6, 1.0, 5.6], rf: [1.6, 0.4, 5.9], lb: [-2.0, 1.8, -3.6], rb: [2.0, 1.2, -3.2], haunch: 0.5, head: [0.3, -4.2, 2.8], hp: -4, hr: 9, hy: 22, tail: { e: -58, y: 0, de: -4, dy: 0 }, ear: 0.15 });
  const BEG = P({ ...SIT, len: 2.6, hipY: -4.0, chestY: -10.6, lf: [-1.5, -7.0, 4.4], rf: [1.5, -7.6, 4.2], head: [0, -5.0, 1.0], hp: -14, tail: { e: -28, y: 40, de: 6, dy: 14 } });

  const wave = (t, k = 1) => Math.sin(t * Math.PI * 2 * k);
  function gait(u, stride, lift, duty) {                    // where a foot is at phase u of its step
    u -= Math.floor(u);
    if (u < duty) return [0, stride * (1 - (2 * u) / duty)];
    const s = (u - duty) / (1 - duty);
    return [-lift * Math.sin(s * Math.PI), stride * (-1 + 2 * smooth(s))];
  }
  function step(base, u, stride, lift, duty, ph, extra = {}) {
    const o = { ...base, ...extra };
    [['lf', ph[0]], ['rf', ph[1]], ['lb', ph[2]], ['rb', ph[3]]].forEach(([k, p]) => { const [y, z] = gait(u + p, stride, lift, duty); o[k] = [base[k][0], y, base[k][2] + z]; });
    return o;
  }
  // name -> [frames, (u 0..1, frame) => pose]. Loops use u = f / n; one-shots run 0 -> 1 inclusive.
  const loop = (n, f) => [n, (i) => f(i / n)], shot = (n, f) => [n, (i) => f(n > 1 ? i / (n - 1) : 1)];
  const ANIM = {
    idle: loop(8, (u) => P({ hipY: STAND.hipY - 0.15 * wave(u), chestY: STAND.chestY - 0.2 * wave(u), tail: { ...STAND.tail, y: 16 * wave(u), dy: 5 * wave(u - 0.15) } })),
    walk: loop(16, (u) => step(P({ abs: 1, bend: 9 * wave(u + 0.06), hipX: 0.45 * wave(u + 0.12), hipY: -7.6 + 0.28 * wave(u, 2), chestY: -7.9 - 0.28 * wave(u + 0.03, 2), head: [0.2 * wave(u + 0.5), -4.7 + 0.3 * wave(u + 0.1, 2), 3.4], hy: -5 * wave(u + 0.06), tail: { ...STAND.tail, e: 56, y: 10 * wave(u - 0.05), dy: 4 * wave(u - 0.25), de: 7 } }), u, 2.7, 1.8, 0.64, [0.25, 0.75, 0, 0.5])),
    // happy walk: tail straight up with a hook at the tip (hello)
    strut: loop(16, (u) => step(P({ abs: 1, bend: 7 * wave(u + 0.06), hipX: 0.4 * wave(u + 0.12), hipY: -7.7 + 0.25 * wave(u, 2), chestY: -8.0 - 0.25 * wave(u, 2), head: [0.2 * wave(u), -5.0, 3.0], hp: -8, tail: { ...STAND.tail, e: 86, y: 6 * wave(u), dy: 4 * wave(u), de: 6 } }), u, 2.5, 1.7, 0.64, [0.25, 0.75, 0, 0.5])),
    run: loop(10, (u) => step(P({ hipY: -7.0 + 0.8 * wave(u), chestY: -7.2 - 0.8 * wave(u), len: 10.2 + 1.1 * wave(u + 0.25), arch: -0.9 * wave(u), head: [0, -3.9, 4.0], hp: 4, ear: 0.25, tail: { ...STAND.tail, e: 14 + 10 * wave(u), de: 5, y: 0, dy: 0 } }), u, 4.4, 2.6, 0.42, [0.55, 0.65, 0, 0.1])),
    sitdown: shot(6, (u) => seq([[0, STAND], [0.45, P({ ...blend(STAND, SIT, 0.5), hipY: -5.0 })], [1, SIT]], u)),
    sit: loop(12, (u) => P({ chestY: SIT.chestY - 0.22 * wave(u), hy: 0, tail: { ...SIT.tail, dy: 23 + 4 * Math.max(0, wave(u)), e: -28 + 9 * Math.max(0, wave(u - 0.1)) } }, SIT)),
    look: loop(8, (u) => P({ hy: 34 * wave(u), hr: 5 * wave(u + 0.1) }, SIT)),
    tilt: shot(4, (u) => P({ hr: 20 * u, hp: -10 * u }, SIT)),
    // washing: a paw up to the mouth, licks, then over the ear
    groom: loop(12, (u) => {
      const lick = u < 0.6, k = lick ? wave(u / 0.6, 3) : 0, rub = lick ? 0 : Math.sin(((u - 0.6) / 0.4) * Math.PI);
      return P({ rf: [1.5 + 0.6 * rub, -8.2 - 0.7 * k - 4.2 * rub, 4.9 - 0.9 * rub], hp: 20 + 7 * k - 6 * rub, hr: -12 - 9 * rub, hy: 14 - 20 * rub, head: [0.4, -4.5, 1.7] }, SIT);
    }),
    // scratching behind an ear with a back foot
    scratch: loop(4, (u) => P({ rb: [3.6, -7.6 - 1.1 * wave(u), 3.6 + 0.7 * wave(u + 0.25)], hr: 24, hy: 18, hp: 8, bend: 14, head: [1.0, -4.4, 1.3], ear: 0.35 }, SIT)),
    stretch: shot(10, (u) => seq([[0, STAND], [0.35, BOW], [0.62, P({ ...BOW, chestY: -3.4, lf: [-1.9, 0, 10.4], rf: [1.9, 0, 10.4], hp: -18 })], [1, STAND]], u)),
    crouch: shot(5, (u) => seq([[0, STAND], [0.7, CROUCH], [1, P({ ...CROUCH, hipY: -4.6, chestY: -5.0 })]], u)),
    // haunches wiggling before the jump
    wiggle: loop(4, (u) => P({ ...CROUCH, hipY: -5.0, hipX: 0.9 * wave(u), tail: { ...CROUCH.tail, y: 18 * wave(u) } })),
    jump: shot(7, (u) => seq([[0, P({ ...CROUCH, hipY: -4.8, chestY: -6.6 })], [0.22, LEAP], [0.58, TUCK], [1, LANDP]], u)),
    drop: shot(6, (u) => seq([[0, P({ ...LEAP, hipY: -8.6, chestY: -7.4, lf: [-1.7, -1.4, 7.4], rf: [1.7, -1.0, 7.0], hp: 14 })], [0.5, TUCK], [1, LANDP]], u)),
    land: shot(5, (u) => seq([[0, LANDP], [0.4, P({ ...CROUCH, hp: 2 })], [1, STAND]], u)),
    liedown: shot(6, (u) => seq([[0, STAND], [0.5, P({ ...CROUCH, hp: 0 })], [1, LOAF]], u)),
    loaf: loop(12, (u) => P({ chestY: LOAF.chestY - 0.2 * wave(u), hipY: LOAF.hipY - 0.15 * wave(u), tail: { ...LOAF.tail, dy: 24 + 4 * Math.max(0, wave(u + 0.3)) } }, LOAF)),
    // down, over onto his side, round, chin on paws
    curl: shot(12, (u) => seq([[0, STAND], [0.24, P({ ...CROUCH, hp: 6, hy: 10 })], [0.55, HALF], [0.88, CURL], [1, CURL]], u)),
    sleep: loop(8, (u) => { const b = 0.5 - 0.5 * Math.cos(u * Math.PI * 2); return P({ fat: CURL.fat + 0.055 * b, hipY: CURL.hipY - 0.28 * b, chestY: CURL.chestY - 0.16 * b }, CURL); }),
    twitch: loop(4, (u) => P({ ear: 0.1 + 0.8 * (u === 0.25 || u === 0.75 ? 1 : 0), tail: { ...CURL.tail, e: -30 + (u > 0.4 ? 8 : 0), dy: -15 + (u > 0.4 ? 3 : 0) } }, CURL)),
    // a head comes up out of the curl (heard something, or being petted)
    peek: shot(5, (u) => P({ head: [-1.7 + 0.5 * u, -1.5 - 3.6 * u, 2.9 - 0.7 * u], hp: 14 - 20 * u, hr: 14 - 14 * u }, CURL)),
    startle: shot(5, (u) => seq([[0, STAND], [0.35, P({ ...ARCH, oy: -4.5 })], [0.7, ARCH], [1, ARCH]], u)),
    arch: loop(4, (u) => P({ ...ARCH, arch: -4.2 - 0.3 * wave(u), tail: { ...ARCH.tail, y: 7 * wave(u) } })),
    eat: loop(6, (u) => P({ ...EAT, head: [0, -0.6 - 0.55 * Math.max(0, wave(u)), 4.4], hp: 40 - 5 * wave(u) })),
    beg: loop(6, (u) => P({ ...BEG, lf: [-1.5, -7.0 - 0.9 * wave(u), 4.4], rf: [1.5, -7.6 + 0.9 * wave(u), 4.2], chestY: -10.6 - 0.2 * wave(u) })),
    // a paw out, a tap, a look at what that did
    bat: shot(12, (u) => seq([[0, SIT], [0.22, P({ rf: [1.2, -5.2, 5.2], hp: 12, hy: 6, head: [0, -4.6, 1.9] }, SIT)], [0.42, P({ rf: [0.7, -4.0, 8.2], hp: 16, hy: 4, head: [0, -4.2, 2.6], chestY: -7.9 }, SIT)], [0.55, P({ rf: [-0.4, -3.4, 8.8], hp: 18, hy: -2, head: [0, -4.1, 2.8], chestY: -7.8 }, SIT)], [0.78, P({ rf: [1.2, -3.4, 5.6], hp: 14, hy: 0, head: [0, -4.5, 2.1] }, SIT)], [1, P({ hp: 14 }, SIT)]], u)),
    // over he goes, onto his back
    flop: shot(12, (u) => seq([[0, STAND], [0.3, P({ ...CROUCH, abs: 1, roll: 10 })], [0.75, P({ ...BELLY, roll: 118 })], [1, BELLY]], u)),
    belly: loop(12, (u) => P({ ...BELLY, roll: 158 + 7 * wave(u), bend: -16 * wave(u), lf: [-1.7, 1.6 - 1.2 * wave(u), 4.0], rf: [1.8, 1.6 + 1.2 * wave(u), 3.8], lb: [-2.5, 1.0 + 0.8 * wave(u + 0.25), -4.4], rb: [2.5, 1.0 - 0.8 * wave(u + 0.25), -4.2], hy: -45 + 7 * wave(u + 0.2), tail: { ...BELLY.tail, dy: 9 * wave(u + 0.4) } })),
    // in somebody's arms: heavy, boneless, tail ticking
    held: loop(12, (u) => P({ ...HELD, chestY: HELD.chestY - 0.22 * wave(u), hr: 9 + 4 * wave(u + 0.2), tail: { ...HELD.tail, y: 12 * wave(u) } })),
    // leaning along somebody's shins
    rub: loop(16, (u) => step(P({ bend: 24 * wave(u * 0.5 + 0.1), hr: 20, hp: -6, hy: 12, head: [0.8, -4.6, 3.2], tail: { ...STAND.tail, e: 84, y: 26, dy: 8, de: 4 } }), u, 1.7, 1.3, 0.66, [0.25, 0.75, 0, 0.5])),
    // eyes shut, pushing into a hand
    petted: loop(6, (u) => P({ head: [0.35 * wave(u), -5.6 - 0.35 * wave(u + 0.25), 1.4], hp: -20, hr: 7 * wave(u), ear: 0.55, chestY: -8.7 }, SIT)),
  };
  // ================================================================== SETTLING DOWN TO SLEEP
  // Round and round his spot, then down into the curl. Not a loop: the whole thing is worked out in advance, moment by
  // moment. His middle goes round a small circle with his spine bent into the turn; each paw is put down on the cushion
  // where it will be needed and stays exactly there until its next step, so nothing slides. Halfway he stops and kneads.
  // Then the haunches go down, the elbows fold, he pours himself round, and the tail comes last.
  const SN = 14, FEET = ['lb', 'lf', 'rb', 'rf'];
  function spineXZ(len, bend) {
    const pts = [[0, 0]], hd = [], seg = len / SN; let x = 0, z = 0;
    for (let i = 0; i <= SN; i++) { const a = (-bend / 2 + (bend * i) / SN) * D2R; hd.push(a); if (i) { const am = (a + hd[i - 1]) / 2; x += Math.sin(am) * seg; z += Math.cos(am) * seg; pts.push([x, z]); } }
    const cx = pts.reduce((s, q) => s + q[0], 0) / (SN + 1), cz = pts.reduce((s, q) => s + q[1], 0) / (SN + 1);
    return { pts: pts.map((q) => [q[0] - cx, q[1] - cz]), hd };
  }
  // where a paw belongs under a body this long, bent this much
  function under(k, len, bend) {
    const S = spineXZ(len, bend), front = k[1] === 'f', sd = k[0] === 'l' ? -1 : 1, i = front ? SN : 1, h = S.hd[i], fx = sd * (front ? 1.75 : 2.1), fz = front ? -0.1 : -0.6;
    return [S.pts[i][0] + Math.cos(h) * fx + Math.sin(h) * fz, S.pts[i][1] - Math.sin(h) * fx + Math.cos(h) * fz];
  }
  // the paws of a curled pose, given in place instead of hung off the spine
  function inPlace(p) {
    const S = spineXZ(p.len, p.bend), o = { ...p, abs: 1 };
    for (const k of FEET) { const back = k[1] === 'b', i = back ? 1 : SN, h = S.hd[i], fz = p[k][2] - (back ? -1 : 1) * 3.2; o[k] = [S.pts[i][0] + Math.cos(h) * p[k][0] + Math.sin(h) * fz * 0.4, p[k][1], S.pts[i][1] - Math.sin(h) * p[k][0] + Math.cos(h) * fz * 0.4]; }
    return o;
  }
  const ease = (a, b, v) => smooth(clamp((v - a) / (b - a), 0, 1)), lerp = (a, b, t) => a + (b - a) * t;
  const SETTLE_FPS = 24, SETTLE_END = -75;
  function settle({ from = 180, turns = 3, cycles = 10.5, kneadAt = 6.5, kneadFor = 1.7, hz = 2.05 }) {
    const DT = 1 / 96, DOWN = 2.1, LIE_TURN = 30, DUTY = 0.76, PH = { lb: 0, lf: 0.25, rb: 0.5, rf: 0.75 };
    let total = SETTLE_END - from; while (total < 40) total += 360; total += 360 * (turns - 1);
    const spin = total - LIE_TURN;
    // ---- how fast he steps: sniffs first, gets going, stops to knead, goes round slower and lower, stops
    const phi = [], knead = []; let f = 0, stop = 0, kn = 0, v = 0; const intro = 0.55; let t = 0;
    while (f < cycles) {
      const toStop = kn ? cycles - f : kneadAt - f;
      let want = kn ? hz * lerp(0.95, 0.62, ease(kneadAt + 1, cycles, f)) : hz;
      if (toStop < 0.7) want = Math.max(0.32, want * Math.sqrt(toStop / 0.7));
      if (t < intro || stop > 0) want = 0;
      v += clamp(want - v, -9 * DT, 5.5 * DT); if (stop > 0) v = 0;
      let nf = f + v * DT;
      if (!kn && kneadFor && nf >= kneadAt) { nf = kneadAt; kn = 1; stop = kneadFor; }
      phi.push(Math.min(cycles, nf)); knead.push(stop > 0 ? 1 - stop / kneadFor : -1); if (stop > 0) stop -= DT;
      f = nf; t += DT; if (t > 40) break;
    }
    const n1 = phi.length, n2 = Math.round(DOWN / DT); for (let i = 0; i < n2; i++) { phi.push(cycles); knead.push(-1); }
    const N1 = phi.length, dn = (i) => clamp((i - n1) / n2, 0, 1);
    // ---- the body, at every moment
    const yaw = (i) => from + spin * (phi[i] / cycles) + LIE_TURN * ease(0.05, 0.8, dn(i));
    // (while he kneads he straightens up a little: how much, eased in before he stops and out after he goes)
    const kAt = knead.findIndex((q) => q >= 0), kEnd = kAt < 0 ? -1 : kAt + Math.round(kneadFor / DT), calm = (i) => (kAt < 0 ? 0 : ease(kAt - 0.32 / DT, kAt + 0.12 / DT, i) * (1 - ease(kEnd - 0.12 / DT, kEnd + 0.4 / DT, i)));
    const bendW = (i) => lerp(0, 84, ease(0, 1.3, phi[i])) + 14 * ease(kneadAt, cycles, phi[i]) - 44 * calm(i);
    const bend = (i) => lerp(bendW(i), lerp(150, CURL.bend, ease(0.42, 0.86, dn(i))), ease(0.08, 0.5, dn(i)));
    const len = (i) => lerp(lerp(9.6, 10.6, ease(0, 1.4, phi[i])), CURL.len, ease(0.1, 0.85, dn(i)));
    const rad = (i) => 3.7 * ease(0, 1.6, phi[i]) * (1 - ease(cycles - 2.2, cycles, phi[i]));
    const mid = (i) => { const a = yaw(i) * D2R, r = rad(i); return [-Math.cos(a) * r, Math.sin(a) * r]; };
    const world = (q, i) => { const a = yaw(i) * D2R, c = Math.cos(a), s = Math.sin(a), m = mid(i); return [m[0] + q[0] * c + q[1] * s, m[1] - q[0] * s + q[1] * c]; };
    const local = (w, i) => { const a = yaw(i) * D2R, c = Math.cos(a), s = Math.sin(a), m = mid(i), x = w[0] - m[0], z = w[1] - m[1]; return [x * c - z * s, x * s + z * c]; };
    // ---- the paws: down until their moment comes, then up, over, and down where the body will be next
    const at = (ph) => { let lo = 0, hi = n1 - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (phi[m] < ph) lo = m + 1; else hi = m; } return lo; };
    const paws = {};
    for (const k of FEET) {
      const seq = []; let down = world(under(k, len(0), 0), 0);
      const steps = []; for (let c = 0; c < cycles; c++) { const a = c + PH[k], b = a + (1 - DUTY); if (b <= cycles + 0.001) steps.push([at(a + 0.004), at(Math.min(b, cycles)), at(Math.min(cycles, b + DUTY * 0.5))]); }
      let j = 0;
      for (let i = 0; i < N1; i++) {
        while (j < steps.length && i >= steps[j][1]) { down = steps[j].to || down; j++; }
        let w = down, y = 0;
        if (j < steps.length && i >= steps[j][0]) {
          const S = steps[j]; if (!S.to) { S.to = world(under(k, len(S[2]), bend(S[2])), S[2]); S.fr = down; }
          const u = (i - S[0]) / Math.max(1, S[1] - S[0]), e = smooth(u); w = [lerp(S.fr[0], S.to[0], e), lerp(S.fr[1], S.to[1], e)];
          y = -(k[1] === 'f' ? 2.0 : 1.6) * Math.sin(Math.pow(u, 0.8) * Math.PI);
        }
        seq.push([w, y]);
      }
      paws[k] = seq;
    }
    // ---- frames
    const C = inPlace(CURL), out = [], every = Math.round(1 / (SETTLE_FPS * DT));
    for (let i = 0; i < N1; i += every) {
      const u = dn(i), p1 = phi[i], prog = p1 / cycles, go = ease(0, 0.6, p1) * (1 - ease(cycles - 0.5, cycles, p1)), k = knead[i], kk = k >= 0 ? Math.sin(Math.min(1, k * 6) * Math.PI / 2) * Math.sin(Math.min(1, (1 - k) * 6) * Math.PI / 2) : 0, tt = i * DT;
      const press = k >= 0 ? Math.sin(k * Math.PI * 6) : 0;                                  // left, right, left, right
      const low = 0.1 * ease(0, 2, p1) + 0.16 * ease(1, kneadAt, p1) + 0.34 * ease(kneadAt + 0.5, cycles, p1);
      const nose = clamp(ease(0.05, 0.4, tt) * (0.92 - 0.34 * ease(1.6, 2.6, p1) + 0.34 * ease(kneadAt - 1.2, kneadAt, p1) - 0.5 * calm(i)) - 0.12 * Math.sin(p1 * 2.1) * go, 0, 1);
      const st = p1 * Math.PI * 2, b1 = Math.sin(st * 2) * go, sway = Math.sin(st + 0.6) * go;
      const w = {
        ...STAND, abs: 1, yaw: yaw(i), bend: bend(i), len: len(i), fat: 1,
        hipY: -7.6 + low * 3.6 + 0.24 * b1, chestY: -7.7 + low * 3.4 + 0.9 * nose - 0.24 * b1 + 0.5 * Math.abs(press) * kk, hipX: 0.55 * sway,
        head: [lerp(0, 0.7, nose), lerp(-4.7, -1.5, nose) + 0.22 * b1, lerp(3.3, 4.3, nose)], hy: (24 * ease(0, 1.2, p1) + 7 * Math.sin(p1 * 1.7) * go) * (1 - 0.85 * calm(i)) + 5 * press * kk, hp: lerp(0, 34, nose), hr: 5 * sway - 4 * press * kk,
        haunch: 0.5 * low, ear: 0.12,
        tail: { ...STAND.tail, e: lerp(46, 8, ease(0, 2.2, p1)) + 5 * Math.sin(st * 0.5), y: -8 + 9 * Math.sin(st - 0.8) * go, de: lerp(9, 6, ease(0, 2, p1)), dy: lerp(0, -9, ease(0.2, 2, p1)) + 3 * Math.sin(st - 1.7) * go, n: 7, s: 1.78 },
      };
      for (const q of FEET) { const [pw, y] = paws[q][i], l = local(pw, i); let ly = y, lx = l[0], lz = l[1]; if (kk && q[1] === 'f') { const up = Math.max(0, (q === 'lf' ? 1 : -1) * press) * kk; ly -= 3.0 * up; const h = (bend(i) / 2) * D2R; lx += Math.sin(h) * 1.7 * up; lz += Math.cos(h) * 1.7 * up; } w[q] = [lx, ly, lz]; }
      if (u > 0) {
        const mix = (a, b, key) => lerp(a, b, key), hd = ease(0.55, 0.93, u);
        w.hipY = mix(w.hipY, C.hipY, ease(0, 0.36, u)); w.chestY = mix(w.chestY, C.chestY, ease(0.2, 0.62, u)); w.haunch = mix(w.haunch, 1, ease(0, 0.4, u));
        w.fat = 1 + 0.1 * ease(0.1, 0.7, u) + 0.06 * Math.sin(ease(0.72, 1, u) * Math.PI); w.hipX *= 1 - u; w.ear = 0.1;
        // the head stays up while he folds, looks where he's going to put it, then goes down on his paws
        const H1 = [0.2, -4.4, 2.9]; const h0 = w.head.map((q, j) => mix(q, H1[j], ease(0.1, 0.5, u))); w.head = h0.map((q, j) => mix(q, C.head[j], hd));
        w.hy = mix(mix(w.hy, -14, ease(0.15, 0.55, u)), C.hy, hd); w.hp = mix(mix(w.hp, 6, ease(0.05, 0.45, u)), C.hp, hd); w.hr = mix(w.hr, C.hr, hd);
        for (const q of FEET) { const bk = q[1] === 'b', e = bk ? ease(0.04, 0.42, u) : ease(0.3, 0.74, u); w[q] = w[q].map((z, j) => mix(z, C[q][j], e)); w[q][1] -= (bk ? 0.5 : 0.9) * Math.sin(e * Math.PI); }
        const te = ease(0.4, 1, u); for (const j in w.tail) w.tail[j] = mix(w.tail[j], C.tail[j], te);
      }
      const m = mid(i); w.wx = m[0]; w.wz = m[1]; out.push(w);
    }
    const last = { ...C, yaw: SETTLE_END + 360 * Math.round((from + total - SETTLE_END) / 360), wx: 0, wz: 0 }; out.push(last);
    return out;
  }
  const SETTLES = { settle: settle({}), settle1: settle({ turns: 2, cycles: 5.75, kneadAt: 1.75, kneadFor: 1.2, hz: 1.9 }) };
  for (const k in SETTLES) ANIM[k] = [SETTLES[k].length, (i) => SETTLES[k][Math.min(SETTLES[k].length - 1, i)]];
  const FRAMES = Object.fromEntries(Object.entries(ANIM).map(([k, v]) => [k, v[0]]));

  // ================================================================== BUILD
  function build(p) {
    const prims = [], sph = (c, r, part, mat, x) => prims.push(A.sph(c, r, part, mat, x));
    // the spine, tail end to shoulders, bending sideways by `bend` along its length
    const n = 14, pts = [], hd = []; let x = 0, z = 0;
    const seg = p.len / n;
    for (let i = 0; i <= n; i++) {
      const a = (-p.bend / 2 + (p.bend * i) / n) * D2R; hd.push(a);
      if (i) { const am = (a + hd[i - 1]) / 2; x += Math.sin(am) * seg; z += Math.cos(am) * seg; }
      const t = i / n; pts.push([x, p.hipY + (p.chestY - p.hipY) * t + p.arch * Math.sin(t * Math.PI), z]);
    }
    const cx = pts.reduce((s, q) => s + q[0], 0) / (n + 1), cz = pts.reduce((s, q) => s + q[2], 0) / (n + 1);
    pts.forEach((q, i) => { q[0] += -cx + p.ox + p.hipX * (1 - i / n); q[1] += p.oy; q[2] += -cz + p.oz; });
    const dirAt = (i) => [Math.sin(hd[i]), 0, Math.cos(hd[i])], sideAt = (i) => [Math.cos(hd[i]), 0, -Math.sin(hd[i])];
    const local = (i, v) => { const f = dirAt(i), s = sideAt(i); return [pts[i][0] + s[0] * v[0] + f[0] * v[2], pts[i][1] + v[1], pts[i][2] + s[2] * v[0] + f[2] * v[2]]; };
    // body: rump, a slimmer waist, ribs, shoulders
    const rad = (t) => p.fat * (t < 0.5 ? 3.55 - 0.5 * Math.sin(t * Math.PI) : 3.05 + 0.4 * Math.sin((t - 0.5) * Math.PI));
    for (let i = 0; i <= n; i++) sph(pts[i], rad(i / n), PT.BODY, 'body', { u: i / n, i, f: dirAt(i), s: sideAt(i) });
    // chest bib and neck
    const headC = local(n, p.head);
    for (let k = 1; k <= 3; k++) sph(mix3(pts[n], headC, k / 4), 2.7 - k * 0.12, PT.BODY, 'neck', { u: 1 });
    // haunches: the big round thighs of a sitting cat
    if (p.haunch > 0.02) for (const sd of [-1, 1]) { const c = local(2, [sd * 2.3, 1.0, 1.0]); prims.push(A.ell(c, [2.1 * p.haunch, 2.7 * p.haunch, 3.0 * p.haunch], [sideAt(2), [0, 1, 0], dirAt(2)], sd < 0 ? PT.LEGNB : PT.LEGFB, 'thigh')); }
    // legs: shoulder/hip -> elbow/knee -> paw
    const floor = p.oy < 0 ? -99 : 0; void floor;
    const leg = (i, sd, foot, part, back) => {
      const top = local(i, [sd * 1.7, 0.6, 0]), base = [pts[0][0] * 0, 0, 0];
      // feet are placed from the middle of him, turned with whichever end they belong to when he's curled
      const hung = p.bend && !p.abs, h = p.bend ? hd[i] : 0, fx = foot[0], fz = foot[2] - (hung ? (back ? -1 : 1) * 3.2 : 0);
      const at = hung ? [pts[i][0] + Math.cos(h) * fx + Math.sin(h) * fz * 0.4, foot[1] - 1.05 + p.oy, pts[i][2] - Math.sin(h) * fx + Math.cos(h) * fz * 0.4] : [foot[0] + p.ox + (back ? p.hipX : 0), foot[1] - 1.05 + p.oy, foot[2] + p.oz];
      void base;
      const dy = at[1] - top[1], L = Math.hypot(at[0] - top[0], dy, at[2] - top[2]), slack = clamp((back ? 8.0 : 7.4) - L, 0, 4) * 0.42;
      const kb = (back ? -1 : -0.7) * slack, mid = add(mix3(top, at, 0.52), p.abs ? [Math.sin(h) * kb, 0, Math.cos(h) * kb] : [0, 0, kb]);
      prims.push(A.limb(top, mid, (t) => (back ? 1.95 : 1.6) - 0.5 * t, part, 'leg', { back }));
      prims.push(A.limb(mid, at, (t) => 1.3 - 0.1 * t, part, 'shin', { back }));
      const fwd = p.bend ? dirAt(i) : [0, 0, 1];
      prims.push(A.ell(add(at, mul(fwd, 0.55)), [1.32, 1.1, 1.75], [[fwd[2], 0, -fwd[0]], [0, 1, 0], fwd], part, 'paw'));
    };
    leg(n, -1, p.lf, PT.LEGNF, false); leg(n, 1, p.rf, PT.LEGFF, false); leg(1, -1, p.lb, PT.LEGNB, true); leg(1, 1, p.rb, PT.LEGFB, true);
    // tail: links that each turn a little more than the last, lying on the floor when they reach it
    {
      const T = p.tail; let q = local(0, [0, -0.7, -2.4]), e = T.e, y = 180 + T.y + (hd[0] / D2R);
      const R = 1.12 + 0.95 * p.puff, m = Math.round(T.n);
      for (let k = 0; k < m; k++) {
        const ce = Math.cos(e * D2R), d = [Math.sin(y * D2R) * ce, -Math.sin(e * D2R), Math.cos(y * D2R) * ce], nx = add(q, mul(d, T.s)); if (!p.hang && nx[1] > -1.1 + p.oy) nx[1] = -1.1 + p.oy;
        prims.push(A.limb(q, nx, () => R * (k === m - 1 ? 0.92 : 1), PT.TAIL, 'tail', { k, m })); q = nx; e += T.de; y += T.dy;
      }
    }
    // head: its own frame, on top of whichever way the shoulders point
    const hYaw = hd[n] + p.hy * D2R, cy = Math.cos(hYaw), sy = Math.sin(hYaw), tiltUp = 20, cp = Math.cos((p.hp - tiltUp) * D2R), sp = Math.sin((p.hp - tiltUp) * D2R), cr = Math.cos(p.hr * D2R), sr = Math.sin(p.hr * D2R);
    const rot = (v) => { let [a, b, c] = v;[a, b] = [a * cr - b * sr, a * sr + b * cr];[b, c] = [b * cp + c * sp, -b * sp + c * cp]; return [a * cy + c * sy, b, -a * sy + c * cy]; };
    const hp = (v) => add(headC, rot(v)), HX = rot([1, 0, 0]), HY = rot([0, 1, 0]), HZ = rot([0, 0, 1]);
    const inv = (m) => { const d = [m[0] - headC[0], m[1] - headC[1], m[2] - headC[2]]; return [d[0] * HX[0] + d[1] * HX[1] + d[2] * HX[2], d[0] * HY[0] + d[1] * HY[1] + d[2] * HY[2], d[0] * HZ[0] + d[1] * HZ[1] + d[2] * HZ[2]]; };
    prims.push(A.ell(headC, [4.9, 3.95, 4.1], [HX, HY, HZ], PT.HEAD, 'head', { inv }));
    for (const sd of [-1, 1]) {
      prims.push(A.sph(hp([sd * 2.6, 1.5, 1.5]), 2.3, PT.HEAD, 'head', { inv }));                       // cheeks
      prims.push(A.sph(hp([sd * 0.95, 1.65, 3.25]), 1.4, PT.HEAD, 'muzzle', { inv }));
      const b = [sd * 2.9, -2.1, 0.2], tip = [sd * (3.8 + 1.5 * p.ear), -6.6 + 2.5 * p.ear, 0.5 - 1.8 * p.ear];
      prims.push(A.limb(hp(b), hp(tip), (t) => 1.8 * (1 - t) + 0.3, PT.EAR, 'ear', { inv, sd }));
    }
    // collar and bell
    const nk = mix3(pts[n], headC, 0.42), ax = A.hex2 ? null : null; void ax;
    { const dir = (() => { const d = [headC[0] - pts[n][0], headC[1] - pts[n][1], headC[2] - pts[n][2]], l = Math.hypot(...d) || 1; return d.map((v) => v / l); })();
      const s = HX, f = [dir[1] * s[2] - dir[2] * s[1], dir[2] * s[0] - dir[0] * s[2], dir[0] * s[1] - dir[1] * s[0]], fl = Math.hypot(...f) || 1, F = f.map((v) => (v / fl) * -1);
      prims.push(A.ell(nk, [2.95, 0.62, 2.95], [s, dir, F], PT.COLLAR, 'collar'));
      prims.push(A.sph(add(nk, add(mul(F, 3.0), mul(dir, -0.75))), 0.85, PT.COLLAR, 'bell')); }
    return { prims, headC, hp, HZ, HX };
  }

  // ================================================================== MATERIAL
  function material(pr, m) {
    switch (pr.mat) {
      case 'body': {
        const up = -(m[1] - pr.c[1]) / pr.r;                                       // 1 on his back, -1 under his belly
        if (up < -0.45) return RG.WHT;
        if (pr.u > 0.78) { const d = [m[0] - pr.c[0], 0, m[2] - pr.c[2]], fw = (d[0] * pr.f[0] + d[2] * pr.f[2]) / pr.r, sd = (d[0] * pr.s[0] + d[2] * pr.s[2]) / pr.r; if (fw > 0.55 && Math.abs(sd) < 0.62) return RG.WHT; } // bib
        const b = pr.u * 5.2 + 0.15, fr = b - Math.floor(b);
        return up > -0.12 && fr < 0.4 && pr.u < 0.97 ? RG.STR : RG.FUR;
      }
      case 'neck': return m[2] > pr.c[2] + 0.9 && m[1] > pr.c[1] - 0.6 ? RG.WHT : RG.FUR;
      case 'thigh': return RG.FUR;
      case 'leg': return RG.FUR;
      case 'shin': return m[1] > pr.b[1] - 1.1 ? RG.WHT : RG.FUR;
      case 'paw': return RG.WHT;
      case 'tail': return pr.k === pr.m - 1 ? RG.STR : pr.k % 2 === 1 ? RG.STR : RG.FUR;
      case 'muzzle': return RG.WHT;
      case 'ear': { const v = pr.inv(m); return v[2] > 0.5 && Math.abs(v[0] - pr.sd * 3.25) < 0.8 && v[1] > -5.4 && v[1] < -3.1 ? RG.PINK : RG.FUR; }
      case 'head': {
        const [x, y, z] = pr.inv(m);
        if (y > 1.5 && z > 1.2 && Math.abs(x) < 3.1) return RG.WHT;
        if (y < -1.7 && z > -2.5 && (Math.abs(x) < 0.5 || Math.abs(Math.abs(x) - 1.7) < 0.42)) return RG.STR;   // the M on his forehead
        if (z < -0.5 && y < 0.5 && Math.abs(Math.sin((y + 5) * 1.5)) < 0.42) return RG.STR;                    // the back of his head
        if (Math.abs(x) > 3.9 && y > -0.5 && y < 0.6 && z < 2) return RG.STR;
        return RG.FUR;
      }
      case 'collar': return RG.COL;
      case 'bell': return RG.BELL;
      default: return RG.FUR;
    }
  }

  // ================================================================== RENDER
  // (the last few shapes he was in are kept: only the light on him changes from one step to the next)
  const view0 = A.makeView(0), KEEP = 40, kept = new Map();
  function render(cfg, pose = 'idle', frame = 0, opts = {}) {
    const key = `${pose}|${frame}|${opts.yaw || 0}`; let g = kept.get(key); if (g) kept.delete(key); else { g = shape(pose, frame, opts.yaw || 0); if (kept.size >= KEEP) kept.delete(kept.keys().next().value); } kept.set(key, g);
    return paint(g, opts);
  }
  function shape(pose, frame, yaw0) {
    const an = ANIM[pose] || ANIM.idle, p = an[1](((frame % an[0]) + an[0]) % an[0]);
    const { prims, hp, HZ } = build(p);
    // turn him (yaw), tip the view down (pitch), stand him on the anchor
    const yaw = (yaw0 + p.yaw) * D2R, yc = Math.cos(yaw), ys = Math.sin(yaw);
    const rc = Math.cos(p.roll * D2R), rs = Math.sin(p.roll * D2R), RY = -4;                       // rolled about a line through his middle
    const dirV = (v) => { const a = v[0] * rc - v[1] * rs, b = v[0] * rs + v[1] * rc, x = a * yc + v[2] * ys, z = -a * ys + v[2] * yc; return [x, b * PC + z * PS, z * PC - b * PS]; };
    const off = [p.wx, p.wz * PS - LIFT, p.wz * PC];
    const toV = (v) => { const q = p.roll ? dirV([v[0], v[1] - RY, v[2]]) : dirV(v); if (p.roll) { q[1] += RY * PC; q[2] -= RY * PS; } return [q[0] + off[0], q[1] + off[1], q[2] + off[2]]; };
    const fromV = (x, y, z) => { x -= off[0]; y -= off[1]; z -= off[2]; if (p.roll) { y -= RY * PC; z += RY * PS; } const Y = y * PC - z * PS, Z = y * PS + z * PC, a = x * yc - Z * ys, zz = x * ys + Z * yc; return p.roll ? [a * rc + Y * rs, -a * rs + Y * rc + RY, zz] : [a, Y, zz]; };
    const seen = prims.map((q) => (q.t === 'limb' ? { ...q, a: toV(q.a), b: toV(q.b) } : q.t === 'ell' ? { ...q, c: toV(q.c), axes: q.axes.map(dirV) } : { ...q, c: toV(q.c) }));
    const B = A.raster(seen, view0);
    const reg = new Int8Array(N), part = new Int8Array(N);
    for (let i = 0; i < N; i++) { const k = B.prim[i]; if (k < 0) continue; const m = fromV(B.mx[i], B.my[i], B.mz[i]); part[i] = prims[k].part; reg[i] = material(prims[k], m); }
    const nx = new Float64Array(N), ny = new Float64Array(N), nz = new Float64Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (B.prim[i] < 0) continue;
      let ax = 0, ay = 0, az = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (B.prim[j] < 0 || part[j] !== part[i] || Math.abs(B.z[j] - B.z[i]) > 1.4) continue; const w = dx || dy ? 1 : 2.5; ax += B.nx[j] * w; ay += B.ny[j] * w; az += B.nz[j] * w; }
      nx[i] = ax; ny[i] = ay; nz[i] = az;
    }
    return { B, reg, part, nx, ny, nz, hp, HZ, dirV, toV };
  }
  const nbr = (i, x, y, q) => (q === 0 ? (x + 1 < W ? i + 1 : -1) : q === 1 ? (x > 0 ? i - 1 : -1) : q === 2 ? (y + 1 < H ? i + W : -1) : y > 0 ? i - W : -1);
  function paint(g, opts) {
    const { B, reg, part, nx, ny, nz, hp, HZ, dirV, toV } = g;
    const LL = opts.light ? opts.light : [-0.5, -0.64, 0.58], ln = Math.hypot(...LL) || 1, L = LL.map((v) => v / ln);
    const tone = new Int8Array(N).fill(-1), out = new Array(N).fill(null);
    for (let i = 0; i < N; i++) {
      if (B.prim[i] < 0) continue;
      const ax = nx[i], ay = ny[i], az = nz[i], l = Math.hypot(ax, ay, az) || 1, I = (ax * L[0] + ay * L[1] + az * L[2]) / l;
      tone[i] = I > 0.93 ? 0 : I > 0.68 ? 1 : I > 0.22 ? 2 : I > -0.2 ? 3 : 4;
    }
    // no lonely pixels in the shading
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (tone[i] < 0) continue; const c = {}; let same = 0, nn = 0;
      for (const j of [i + 1, i - 1, i + W, i - W]) { if (tone[j] < 0 || part[j] !== part[i]) continue; nn++; if (tone[j] === tone[i]) same++; else c[tone[j]] = (c[tone[j]] || 0) + 1; }
      if (!same && nn >= 3) { const b = +Object.keys(c).sort((u, v) => c[v] - c[u])[0]; if (c[b] >= 2) tone[i] = b; }
    }
    for (let i = 0; i < N; i++) if (tone[i] >= 0) out[i] = PAL[reg[i]][TN[tone[i]]];
    // where one part passes in front of another, the one behind takes a dark edge
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (tone[i] < 0) continue;
      for (let q = 0; q < 4; q++) {
        const j = nbr(i, x, y, q); if (j < 0 || tone[j] < 0) continue;
        const dz = B.z[j] - B.z[i], a = part[i], b = part[j];
        if (a === PT.COLLAR || (a === PT.HEAD && b === PT.EAR) || (a === PT.EAR && b === PT.HEAD)) continue;
        if (a !== b && dz > 1.0) { const q = PAL[reg[i]]; out[i] = b === PT.HEAD || b === PT.EAR || dz > 2.4 ? A.mix(q.deep, q.line, 0.5) : q.deep; tone[i] = Math.max(tone[i], 3); break; }
        if (a === b && a === PT.BODY && dz > 2.6) { out[i] = PAL[reg[i]].deep; tone[i] = 4; break; }
      }
    }
    // outline
    const T0 = tone.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (T0[i] >= 0) continue; let best = -1, bz = -1e9, lit = false;
      for (let q = 0; q < 4; q++) { const j = nbr(i, x, y, q); if (j >= 0 && T0[j] >= 0 && B.z[j] > bz) { bz = B.z[j]; best = j; lit = (q === 0 ? -1 : q === 1 ? 1 : 0) * L[0] + (q === 2 ? -1 : q === 3 ? 1 : 0) * L[1] > 0.15; } }
      if (best >= 0) { const q = PAL[reg[best]]; out[i] = lit ? A.mix(q.line, q.deep, 0.35) : q.line; }
    }
    // ---------------- face: placed where the head says, drawn as pixels so it stays crisp at any turn
    const put = (X, Y, c, onlyHead = true) => { if (X < 0 || Y < 0 || X >= W || Y >= H) return; const i = Y * W + X; if (onlyHead && (B.prim[i] < 0 || part[i] !== PT.HEAD)) return; out[i] = c; };
    const at = (v) => { const q = toV(hp(v)); return [q[0] + AX, q[1] + AY, q[2]]; };
    const fz = dirV(HZ)[2], face = opts.face || 'normal';
    const INK = '#2a130a', IRIS = '#9bd45c', IRIS2 = '#5f9a35', GL = '#ffffff';
    const eye = (sd) => {
      const n0 = dirV([HZ[0], HZ[1], HZ[2]]), a = at([sd * 2.05, -0.85, 3.55]);
      // how much this eye faces us: the far one slides out of sight as he turns
      const E = hp([sd * 2.05, -0.85, 3.55]), O = hp([0, 0, 0]), nv = dirV([E[0] - O[0], E[1] - O[1], E[2] - O[2]]), nl = Math.hypot(...nv); void n0;
      if (nv[2] / nl < 0.34) return; const wide = nv[2] / nl > 0.62;
      const X = Math.round(a[0] - 0.5), Y = Math.round(a[1] - 0.5), o = sd * Math.sign(1);
      if (face === 'sleep' || face === 'blink' || face === 'happy') {
        const up = face === 'happy' ? -1 : 1;                                     // asleep: ‿   happy: ⌒
        put(X, Y + (up > 0 ? 1 : -0), INK); put(X - 1, Y + (up > 0 ? 0 : 1), INK); if (wide) put(X + 1, Y + (up > 0 ? 0 : 1), INK); if (!wide) put(X + 1, Y + (up > 0 ? 0 : 1), INK);
        return;
      }
      if (face === 'half') { put(X, Y, INK); put(X + o * -1, Y, INK); put(X, Y + 1, IRIS2); put(X - o, Y + 1, INK); return; }
      // two by two: dark, a glint top left, a crescent of green underneath
      const X0 = wide ? (sd < 0 ? X - 0 : X - 1) : X, big = face === 'wide', y0 = Y - (big ? 1 : 0), hgt = big ? 3 : 2;
      for (let k = 0; k < hgt; k++) { put(X0, y0 + k, INK); if (wide) put(X0 + 1, y0 + k, INK); }
      if (wide) { put(X0, y0, GL); put(X0 + 1, y0 + hgt - 1, IRIS); if (big) put(X0, y0 + hgt - 1, IRIS2); } else { put(X0, y0 + hgt - 1, IRIS); }
    };
    if (fz > -0.2) {
      eye(-1); eye(1);
      const nq = at([0, 0.55, 4.6]);
      const NX = Math.round(nq[0] - 0.5), NY = Math.round(nq[1] - 0.5);
      if (fz > 0.12) { put(NX, NY, '#d9646a'); if (fz > 0.55 && (Math.round(nq[0]) - nq[0]) < 0) put(NX, NY, '#d9646a'); put(NX, NY + 1, '#8a4a3a');
        if (face === 'meow') { put(NX, NY + 1, '#5a1a1e'); put(NX, NY + 2, '#e07a80'); }
        if (face === 'lick') put(NX, NY + 1, '#f08a90'); if (face === 'yawn') { for (let k = 1; k <= 3; k++) for (let d = -1; d <= 1; d++) put(NX + d, NY + k, k === 3 ? '#e07a80' : '#5a1a1e'); put(NX - 1, NY + 1, '#fff'); put(NX + 1, NY + 1, '#fff'); } }
    }
    out.tone = tone;
    if (opts.debug) { out.part = part; out.B = B; }
    return out;
  }

  // how far a pose has moved him from his spot (screen pixels), for the shadow under him
  const offset = (pose, frame) => { const an = ANIM[pose]; if (!an) return [0, 0]; const p = an[1](Math.min(an[0] - 1, frame)); return [p.wx || 0, (p.wz || 0) * PS]; };
  return { render, ANIM, FRAMES, LIFT, PITCH, offset, SETTLE_FPS };
})();
if (typeof module !== 'undefined') module.exports = CAT;
