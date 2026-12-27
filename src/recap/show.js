// ============================================================================
// THE WALK: you, a flashlight and a very long wall. This is where you're standing,
// where you're pointing it, and how you get from one poster to the next. Nobody
// does that the same way twice, so there's a different way to every one of them.
//
// Your hand and your feet are springs: a move only says where you'd like to be
// looking, and when. This file knows nothing about React or the app:
//   makeShow(torch, { posters, still, noise, haptic, onAt })
//   .size(w, h, dpr, top, bottom)   .frame(dt)   .go(+1 | -1)   .hold(on)
//   .point(x, y) .letGo()   .pick(x, y)   .again()   .picture(i)
// onAt({ at, wall, open }) says where you are.
// ============================================================================
import { clamp, lerp } from './kit.js';
import { SPOT } from './torch.js';

const STRIDE = 210;
const ALL = { x0: 372, x1: 1740, y0: 322, y1: 2916 }; // everything there is to see

export function makeShow(torch, { posters, still = false, noise = () => {}, haptic = () => {}, onAt = () => {} }) {
  const S = { w: 390, h: 844, dpr: 2, top: 60, bottom: 180 };
  const n = posters.filter((p) => !p.extra).length; // (the rest are only on the wall)
  let at = 0;
  let mode = 'move'; // move | poster | wall
  let to = 'poster'; // where the move ends
  let move = null; // { steps, end, i }
  let mt = 0;
  let speed = 1;
  let t = 0; // how long you've been at this one
  let clock = Math.random() * 50;
  let held = false;
  let open = -1; // one you walked back up to, from the wall
  let finger = null;
  let pow = 0; // the switch
  let flick = null; // a run of [when, how bright]
  let flickAt = 0;
  let neonAt = -1; // when the sign struck
  let blink = null; // before that: it's only trying
  let rat = null;
  let gust = 0;
  let step = 0;

  // ---------------------------------------------------------------- springs
  const spring = (v, w, z) => ({ v, d: 0, to: v, w, z, w0: w });
  const P = { x: spring(1056, 4.6, 1), y: spring(1600, 4.6, 1), z: spring(Math.log(1.5), 3.8, 1), ax: spring(1056, 10.5, 0.78), ay: spring(1600, 10.5, 0.78), r: spring(Math.log(100), 6, 1), low: spring(1, 4, 1), pow: spring(2.75, 9, 1) };
  const run = (q, dt) => {
    q.d += (q.w * q.w * (q.to - q.v) - 2 * q.z * q.w * q.d) * dt;
    q.v += q.d * dt;
  };
  const snap = () => Object.values(P).forEach((q) => { q.v = q.to; q.d = 0; });

  // ---------------------------------------------------------------- places
  const slot = (i) => SPOT[posters[i].slot];
  // a place on a sheet (from its middle) as a place on the wall
  const on = (i, u, v) => {
    const s = slot(i);
    const a = (s.r * Math.PI) / 180;
    return [s.x + u * Math.cos(a) - v * Math.sin(a), s.y + u * Math.sin(a) + v * Math.cos(a)];
  };
  const spot = (i, k) => on(i, posters[i].spots[k][0], posters[i].spots[k][1]);
  // stood back far enough to see all of one
  const back = (i) => {
    const s = slot(i);
    const room = S.h - S.top - 26;
    const z = Math.min((S.w - 14) / (s.w + 18), room / (s.h + 26), 1.45);
    return { cam: [s.x, s.y - (S.top + room / 2 - S.h / 2) / z], z, aim: [s.x + 3, s.y - 14], r: 432, low: 1, pow: 3.15 };
  };
  const whole = () => {
    const room = S.h - S.top - S.bottom;
    const z = Math.min(S.w / (ALL.x1 - ALL.x0), (room + 8) / (ALL.y1 - ALL.y0));
    return { cam: [(ALL.x0 + ALL.x1) / 2, (ALL.y0 + ALL.y1) / 2 - (S.top + room / 2 - S.h / 2) / z], z, aim: [1046, 2236], r: 900, low: 1, pow: 2.7 };
  };
  const want = (q) => {
    if (q.cam) [P.x.to, P.y.to] = q.cam;
    if (q.z) P.z.to = Math.log(q.z);
    if (q.aim) [P.ax.to, P.ay.to] = q.aim;
    if (q.r) P.r.to = Math.log(q.r);
    if (q.low) P.low.to = q.low;
    if (q.pow) P.pow.to = q.pow;
    const w = q.quick || 1;
    P.ax.w = P.ax.w0 * w;
    P.ay.w = P.ay.w0 * w;
    const f = q.feet || 1;
    [P.x, P.y, P.z].forEach((p) => (p.w = p.w0 * f));
  };

  // ---------------------------------------------------------------- how you find each one
  // Each gives [when, what you do next]. do: something that happens. The last one's always: back up, there it is.
  const FIND = {
    // out of the dark. It takes a second to find anything
    bill: (i) => [
      [0, { cam: [372, 1236], z: 1.5, aim: [300, 1262], r: 92, snap: 1, off: 1 }],
      [0.55, { do: () => { noise('click'); haptic(8); light([[0, 1], [0.05, 0.15], [0.11, 1], [0.17, 0.5], [0.2, 1]]); } }],
      [0.95, { aim: [286, 1016], cam: [380, 1080], r: 98 }],
      [1.45, { aim: [470, 566], cam: [450, 690], quick: 0.9, feet: 1.2 }],
      [2.1, { aim: on(i, -118, -250), cam: on(i, -50, -190), z: 1.66, r: 100, quick: 0.8 }],
      [2.6, { aim: on(i, 40, -214), cam: on(i, 8, -160), r: 118, quick: 0.7 }],
      [3.15, { aim: spot(i, 1), cam: on(i, 0, -10), z: 1.6, r: 128, quick: 0.8 }],
      [3.8, { ...back(i), quick: 0.7 }],
      [5],
    ],
    // along the bottom, past the hole in the wall
    days: (i, f) => [
      [0, { aim: on(f, 130, 318), cam: on(f, 110, 190), z: 1.32, r: 118 }],
      [0.6, { aim: [866, 1262], cam: [850, 1170], r: 98, quick: 0.8 }],
      [1.05, { aim: [846, 922], cam: [862, 1010], z: 1.55 }],
      [1.6, { aim: spot(i, 1), cam: on(i, -40, -20), r: 116, quick: 0.8 }],
      [2.15, { aim: spot(i, 0), cam: on(i, -50, -130), r: 122 }],
      [2.8, { ...back(i), quick: 0.7 }],
      [3.9],
    ],
    // something groans in the pipe. Follow it up
    weight: (i) => [
      [0, { aim: [1282, 1168], cam: [1246, 1150], z: 1.42, r: 92, quick: 1.15 }],
      [0.35, { do: () => noise('groan') }],
      [0.95, { aim: [1282, 760], cam: [1300, 880], r: 88, quick: 0.42 }],
      [1.75, { aim: spot(i, 0), cam: on(i, -20, -130), z: 1.6, r: 116 }],
      [2.35, { aim: spot(i, 1), cam: on(i, 0, 10), r: 142, quick: 0.6 }],
      [2.95, { ...back(i), quick: 0.7 }],
      [4],
    ],
    // the battery goes. When it comes back you're somewhere else
    reps: (i, f) => [
      [0, { aim: on(f, 20, 210), cam: on(f, 0, 90), z: 1.08, r: 210 }],
      [0.3, { do: () => { noise('fizz'); light([[0, 0.25], [0.08, 0.9], [0.15, 0.1], [0.27, 0.6], [0.33, 0]]); } }],
      [0.75, { cam: on(i, 0, 160), z: 1.95, aim: on(i, -70, 266), r: 78, snap: 1 }],
      [1.0, { do: () => { noise('smack'); haptic(12); } }],
      [1.32, { do: () => { noise('smack', 1); haptic(16); light([[0, 0.8], [0.06, 0.05], [0.13, 1], [0.2, 0.35], [0.24, 1]]); } }],
      [1.75, { aim: spot(i, 2), r: 92 }],
      [2.2, { aim: spot(i, 1), cam: on(i, 20, 0), r: 112, quick: 0.8 }],
      [2.7, { aim: spot(i, 0), cam: on(i, 0, -110), r: 128 }],
      [3.25, { ...back(i), quick: 0.7 }],
      [4.3],
    ],
    // what was that? ...a rat. And behind you, somebody's looking at you
    prs: (i) => [
      [0, { do: () => { noise('scuttle'); haptic(6); } }],
      [0.15, { aim: [1206, 1446], cam: [1150, 1530], z: 1.36, r: 104, quick: 1.1, feet: 1.7 }],
      [0.72, { do: () => (rat = { x: 1196, y: 1450, v: -190, until: clock + 1.7 }) }],
      [0.86, { aim: [1120, 1446], quick: 0.75 }],
      [1.15, { aim: [1000, 1448], cam: [1010, 1530], quick: 0.62 }],
      [1.6, { aim: [886, 1470], r: 94, quick: 0.8 }],
      [2.05, { aim: spot(i, 1), cam: on(i, -4, -50), z: 2.05, r: 74, quick: 1.1 }],
      [2.35, { do: () => noise('thump') }],
      [2.85, { ...back(i), feet: 1.6 }],
      [3.7],
    ],
    // light held low and flat against the wall, so every bump shows
    muscles: (i) => [
      [0, { aim: [842, 1960], cam: [872, 1900], z: 1.3, r: 112, low: 0.45 }],
      [0.6, { aim: on(i, 104, 236), cam: on(i, 96, 180), z: 1.5, r: 150, low: 0.24 }],
      [1.15, { aim: on(i, -76, 120), cam: on(i, 0, 90), r: 140, quick: 0.6 }],
      [1.7, { aim: on(i, -80, -92), cam: on(i, -6, -40), quick: 0.6 }],
      [2.25, { aim: spot(i, 0), cam: on(i, 0, -120), low: 0.5, r: 150, quick: 0.7 }],
      [2.85, { ...back(i), quick: 0.7 }],
      [3.85],
    ],
    // down with the drips. There's a draft down there
    missing: (i, f) => [
      [0, { aim: on(f, -40, 296), cam: on(f, -10, 200), z: 1.4, r: 104 }],
      [0.55, { aim: [560, 2206], cam: [600, 2230], r: 92, do: () => noise('drip') }],
      [1.05, { aim: on(i, -60, 120), cam: on(i, 0, 60), quick: 0.45 }],
      [1.55, { aim: spot(i, 2), cam: on(i, 10, 150), z: 1.75, r: 104, do: () => { gust = 1; noise('flutter'); } }],
      [2.2, { aim: spot(i, 1), cam: on(i, 0, 20), quick: 0.7 }],
      [2.65, { aim: spot(i, 0), cam: on(i, 0, -90), r: 136 }],
      [3.2, { ...back(i), quick: 0.7 }],
      [4.2],
    ],
    // from right back there, a small light a long way off. Then you walk up
    squad: (i) => [
      [0, { cam: [848, 2590], z: 0.6, aim: [772, 2850], r: 104, pow: 2.3, feet: 1.2 }],
      [0.65, { aim: [936, 2920], quick: 0.7 }],
      [1.1, { aim: on(i, 130, 196), quick: 0.7 }],
      [1.55, { aim: on(i, -60, 20), cam: on(i, -90, 20), quick: 0.7 }],
      [2.0, { aim: spot(i, 1), cam: on(i, 0, -80), z: 1.5, r: 132, pow: 2.7 }],
      [2.7, { ...back(i), quick: 0.7 }],
      [3.7],
    ],
    // read down the names, over the gap, and it's you
    title: (i, f) => [
      [0, { aim: on(f, 20, 60), cam: on(f, 60, 60), z: 1.36, r: 112 }],
      [0.45, { aim: on(f, 60, 286), cam: on(f, 120, 200), quick: 0.7 }],
      [0.95, { aim: [1292, 2826], cam: [1310, 2760], r: 88 }],
      [1.4, { aim: on(i, -128, 104), cam: on(i, -50, 90), z: 1.9, r: 84 }],
      [1.75, { aim: on(i, 124, 96), cam: on(i, 40, 80), quick: 0.36 }],
      [2.55, { aim: on(i, 0, -70), cam: on(i, 0, -40), z: 1.6, r: 128, quick: 0.8 }],
      [3.05, { ...back(i), quick: 0.7 }],
      [4.05],
    ],
  };
  // a buzz from up there. You look up, and it's a sign
  const LOOK_UP = (f) => {
    const [x] = back(f).cam;
    return [
      [0, { do: () => { noise('zap'); blink = [clock, [[0, 0.5], [0.05, 0], [0.16, 0.8], [0.2, 0.1], [0.32, 0.4], [0.36, 0]]]; } }],
      [0.5, { cam: [lerp(x, 1056, 0.4), 1480], z: 0.72, aim: [lerp(x, 1056, 0.5), 1180], r: 170, quick: 0.6, feet: 1.1 }],
      [1.05, { aim: [1100, 700], cam: [1070, 900], z: 0.52, quick: 0.55 }],
      [1.65, { aim: [900, 470], cam: [1056, 760], z: 0.47, r: 220, pow: 2.2, do: () => noise('zap') }],
      [2.1, { aim: [1240, 450], quick: 0.4 }],
      [2.75, { do: () => { neonAt = clock; noise('strike'); haptic(14); } }],
      [3.35, { ...whole(), feet: 0.62, quick: 0.3 }],
      [5.3],
    ];
  };

  const light = (list) => {
    flick = list;
    flickAt = clock;
  };
  const start = (steps, i, where) => {
    move = { steps: steps.slice(0, -1), end: steps[steps.length - 1][0], next: 0, i };
    mt = 0;
    speed = 1;
    mode = 'move';
    to = where;
    t = 0;
    finger = null;
  };
  const dark = (place, i, where) => {
    // (for anyone who'd rather nothing moved: lights out, lights on)
    start([[0, { do: () => light([[0, 1], [0.25, 0]]) }], [0.3, { ...place, snap: 1 }], [0.36, { do: () => light([[0, 0], [0.4, 1]]) }], [0.8]], i, where);
  };
  const tell = () => onAt({ at, wall: mode !== 'move' && to === 'wall' && open < 0, open });
  const find = (i, f) => {
    at = i;
    const how = FIND[posters[i].slot];
    if (still) {
      if (f < 0) pow = 0;
      dark(back(i), i, 'poster');
    } else start(how(i, f < 0 ? i : f), i, 'poster');
    tell();
  };
  const toWall = (f) => {
    at = n;
    if (still) {
      dark(whole(), n, 'wall');
      neonAt = clock + 0.3;
    } else start(LOOK_UP(f), n, 'wall');
    tell();
  };
  // straight there, no looking around
  const straight = (place, i, where, d = 0.95) => (still ? dark(place, i, where) : start([[0, { ...place, quick: 0.62, feet: 1.25 }], [d]], i, where));

  const arrive = () => {
    if (to === 'wall' && neonAt < 0) neonAt = clock;
    mode = to;
    move = null;
    speed = 1;
    t = 0;
    tell();
  };
  const doStep = (q) => {
    if (!q) return;
    want(q);
    if (q.off) pow = 0;
    if (q.snap) snap();
    q.do?.();
  };
  const along = (list, x) => {
    let v = list[0][1];
    for (const [when, k] of list) if (x >= when) v = k;
    return v;
  };

  const tick = (dt) => {
    clock += dt;
    if (mode === 'move') {
      mt += dt;
      while (move.next < move.steps.length && move.steps[move.next][0] <= mt) doStep(move.steps[move.next++][1]);
      if (mt >= move.end) arrive();
    } else if (!held && !finger) t += dt;
    // where your hand is
    if (mode === 'poster' && !finger) {
      const b = back(at < n ? at : open);
      P.ax.to = b.aim[0] + Math.sin(clock * 0.53) * 15 + Math.sin(clock * 1.27 + 1) * 6;
      P.ay.to = b.aim[1] + Math.cos(clock * 0.61) * 18 + Math.sin(clock * 1.49) * 6;
      P.r.to = Math.log(b.r);
    } else if (mode === 'wall' && !finger) {
      const b = whole();
      P.ax.to = b.aim[0] + Math.sin(clock * 0.33) * 230 + Math.sin(clock * 0.71 + 2) * 70;
      P.ay.to = b.aim[1] + Math.cos(clock * 0.27) * 130;
      P.r.to = Math.log(b.r);
    } else if (finger && mode !== 'move') {
      [P.ax.to, P.ay.to] = unproject(finger[0], finger[1]);
      P.r.to = Math.log(mode === 'wall' ? 560 : 210);
      P.ax.w = P.ay.w = 15;
    }
    const [ox, oy, oz] = [P.x.v, P.y.v, P.z.v];
    Object.values(P).forEach((q) => run(q, dt));
    // every so often that's a footstep
    const was = step;
    step += (Math.hypot(P.x.v - ox, P.y.v - oy) + Math.abs(P.z.v - oz) * 300) / STRIDE;
    if (!still && Math.floor(step) !== Math.floor(was) && mode === 'move') noise('step', Math.floor(step) % 2);
    if (flick) {
      pow = along(flick, clock - flickAt);
      if (clock - flickAt > flick[flick.length - 1][0]) flick = null;
    }
    gust = Math.max(0, gust - dt * 0.9);
    if (rat && clock > rat.until) rat = null;
    if (rat) rat.x += rat.v * dt;
  };

  // ---------------------------------------------------------------- what that looks like
  let badLetter = 1;
  let badUntil = 0;
  const state = () => {
    const z = Math.exp(P.z.v);
    const sway = still ? 0 : 1;
    const c = clock;
    // breathing, and the bounce of a step
    const going = clamp(Math.hypot(P.x.d, P.y.d) / 260 + Math.abs(P.z.d) * 0.8);
    const bob = Math.sin(step * Math.PI) ** 2 * going * 9 * sway;
    const x = P.x.v + ((Math.sin(c * 0.71) * 2.4 + Math.sin(c * 1.63 + 1) * 1.1 + Math.sin(step * Math.PI) * going * 6) * sway) / z;
    const y = P.y.v + ((Math.cos(c * 0.83) * 2.8 + Math.sin(c * 1.91) * 1.1 - bob) * sway) / z;
    const roll = (Math.sin(c * 0.47) * 0.0035 + Math.sin(step * Math.PI) * going * 0.012 + clamp(P.x.d / 5200, -0.02, 0.02)) * sway;
    const far = (540 / z) * P.low.v;
    const [ax, ay] = [P.ax.v + (Math.sin(c * 7.3) * 0.5 * sway) / z, P.ay.v + (Math.cos(c * 6.1) * 0.5 * sway) / z];
    const lx = lerp(x, ax, 0.25) + 100 / z;
    const ly = lerp(y, ay, 0.15) + 178 / z;
    const D = Math.hypot(ax - lx, ay - ly, far);
    let neon = 0;
    let flaky = 0;
    if (neonAt >= 0 && clock >= neonAt) {
      const q = clock - neonAt;
      neon = still ? clamp(q * 2) : along([[0, 0.9], [0.05, 0.1], [0.14, 0], [0.24, 0.8], [0.3, 0.15], [0.42, 0.65], [0.5, 0.3], [0.62, 0.95]], q) * (0.975 + 0.025 * Math.sin(q * 37));
      if (still) flaky = neon;
      else {
        if (q > 2.4 && clock > badUntil) {
          // on for a good while, then a fit of it
          const fit = badLetter > 0.5 && Math.random() < 0.4;
          badLetter = badLetter > 0.5 ? (fit ? 0.12 : 1) : 1;
          badUntil = clock + (badLetter < 0.5 ? 0.04 + Math.random() * 0.14 : Math.random() < 0.6 ? 0.06 + Math.random() * 0.2 : 2.5 + Math.random() * 4);
          if (badLetter < 0.5 && mode === 'wall') noise('buzz');
        }
        flaky = q < 0.9 ? neon * 0.2 : q < 1.5 ? along([[0, 0.3], [0.1, 0.9], [0.2, 0.1], [0.4, 1]], q - 0.9) : neon * badLetter;
      }
    } else if (blink) {
      neon = flaky = along(blink[1], clock - blink[0]);
      if (clock - blink[0] > 0.4) blink = null;
    }
    return { x, y, z, roll, ax, ay, lx, ly, lz: far, half: Math.atan(Math.exp(P.r.v) / D), pow: P.pow.v * pow, amb: 0.0016 + 0.0050 * pow + 0.004 * neon, t: clock, neon, flaky, gust, fog: 1.25, rat: rat && { x: rat.x, y: rat.y, flip: rat.v < 0, f: Math.floor(clock * 14) % 4 } };
  };
  function unproject(px, py) {
    const z = Math.exp(P.z.v);
    return [P.x.v + (px - S.w / 2) / z, P.y.v + (py - S.h / 2) / z];
  }

  return {
    size(w, h, dpr, top, bottom) {
      Object.assign(S, { w, h, dpr, top, bottom });
      torch.size(w, h, dpr);
      if (mode === 'poster') want(back(open >= 0 ? open : at));
      if (mode === 'wall') want(whole());
      if (mode !== 'move') snap();
    },
    begin: () => find(0, -1),
    frame(dt) {
      // small steps, however slow the phone is
      let left = Math.min(dt, 0.25) * speed;
      while (left > 0) {
        tick(Math.min(left, 1 / 90));
        left -= 1 / 90;
      }
      if (mode === 'poster' && open < 0 && t > posters[at].long) this.go(1);
      torch.draw(state());
    },
    state,
    part: () => (mode === 'poster' && open < 0 ? clamp(t / posters[at].long) : 0),
    moving: () => mode === 'move',
    onWall: () => mode === 'wall',
    go(d) {
      if (mode === 'move') {
        // (in a hurry: it all still happens, just quicker)
        if (d > 0 && speed === 1 && !still) {
          speed = 2.6;
          return;
        }
        arrive();
        if (to === 'poster') want(back(open >= 0 ? open : at));
        else want(whole());
        snap();
        pow = 1;
        flick = null;
        rat = null;
        return;
      }
      pow = 1;
      flick = null;
      if (open >= 0) {
        open = -1;
        at = n;
        straight(whole(), n, 'wall', 1.1);
        tell();
        return;
      }
      if (mode === 'wall') return;
      if (d < 0) {
        if (at > 0) {
          at -= 1;
          straight(back(at), at, 'poster');
        } else {
          t = 0;
        }
        tell();
      } else if (at < n - 1) find(at + 1, at);
      else toWall(at);
    },
    hold(on_) {
      held = on_;
    },
    // point it yourself
    point(x, y) {
      if (mode !== 'move') finger = [x, y];
    },
    letGo() {
      finger = null;
      P.ax.w = P.ay.w = P.ax.w0 * 0.6;
    },
    // which one's under your finger, on the wall
    pick(px, py) {
      if (mode !== 'wall') return;
      const [x, y] = unproject(px, py);
      const i = posters.findIndex((p) => {
        const s = SPOT[p.slot];
        return Math.abs(x - s.x) < s.w / 2 + 14 && Math.abs(y - s.y) < s.h / 2 + 14;
      });
      if (i < 0) return;
      noise('step', 0);
      haptic(6);
      open = i;
      straight(back(i), i, 'poster', 0.9);
      tell();
    },
    again() {
      open = -1;
      neonAt = -1;
      blink = null;
      pow = 0;
      find(0, -1);
    },
    // a picture to send: one poster, or the whole wall
    picture(i = -1) {
      const keep = { ...S };
      const q = Object.fromEntries(Object.entries(P).map(([k, p]) => [k, { ...p }]));
      const was = [pow, neonAt, flick, clock, rat];
      const [w, h, k] = [360, 640, 3];
      Object.assign(S, { w, h, dpr: k, top: i < 0 ? 14 : 0, bottom: i < 0 ? 0 : -26 });
      torch.size(w, h, k);
      want(i < 0 ? whole() : back(i));
      snap();
      pow = 1;
      flick = null;
      rat = null;
      if (i < 0) neonAt = clock - 1.7;
      torch.draw({ ...state(), roll: 0 });
      const c = torch.copy();
      [pow, neonAt, flick, clock, rat] = was;
      Object.entries(q).forEach(([k2, p]) => Object.assign(P[k2], p));
      Object.assign(S, keep);
      torch.size(S.w, S.h, S.dpr);
      torch.draw(state());
      return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
    },
  };
}
