/* Vexel Club: things to do out in the yard (and the two new toys in the bunk room). Frisbee, races down the lawn and back,
   shooting hoops, burgers, the camp fire, the hot tub, fishing off the dock, cannonballs off the end of it. sim.js runs the
   people; this gives them their ideas, and keeps the things in the air: the disc, the ball, the line in the water. */
const OUTINGS = (() => {
  const R = (a, b) => a + Math.random() * (b - a), rnd = (a) => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const RIM = WORLD.LAYOUT.rimat, O = WORLD.LAYOUT.out;
  const lineX = (m, y) => WORLD.screenX(m, y), START = 12, FAR = 17.15;
  const BENCH = [{ k: 'fireL', x: O.fireL.x, y: O.fireL.y, yaw: 54 }, { k: 'fireR', x: O.fireR.x, y: O.fireR.y, yaw: -54 }, { k: 'fireB0', x: O.fireB0.x, y: O.fireB0.y, yaw: 12 }, { k: 'fireB1', x: O.fireB1.x, y: O.fireB1.y, yaw: -12 }];
  const GRILL = [Math.round(O.grill.x), Math.round(O.grill.y)], SCOPE = [635, 162], DECKMATE = [[604, 161], [592, 174], [622, 172]], TUBIN = [598, 145];
  // sitting in the tub: which row the water's at in front of them, and where their feet are under it
  const TUBW = Math.round(O.tub0.y) - 18, soaking = () => ({ clip: TUBW, y: Math.round(O.tub0.y) + 9, ring: 11, tub: true });
  // the lake: where somebody who's jumped in is (well past the end of the dock), and how much smaller they are out there
  const WATER = 73, FARK = WORLD.scaleAt(WATER), SEAT = WORLD.LAYOUT.dockseats, DOCKY = WORLD.DOCK.y0 + 2;
  // ways in to places the floor plan would say no to
  const DOCKS = [
    { at: BENCH[0], by: [[679, 152]] }, { at: BENCH[1], by: [[732, 152]] },
    ...BENCH.slice(2).map((b) => ({ at: b, by: [[750, 151], [748, 119.5], [b.x + 4, 119.5]] })),
    { at: { x: WORLD.LAYOUT.bean.x + 1, y: WORLD.LAYOUT.bean.y + 6 }, by: [[WORLD.LAYOUT.bean.x + 1, 156]] },
  ];
  function create(E) {
    const { S, agents, byId, claims, claim, free2, act, doTask, walkTo, stand, interrupt, say, emote, burst, floatText, log, focus, timer, lineBy, readTime, canRemark, hop, crowdAt, blocked, busyLane, LANE, talkedOut, talkTo, has } = E;
    const here = (a) => byId[a.id] === a, mine = (a, k) => here(a) && claims[k] === a.id;
    const free = (a) => here(a) && !a.training && !a.talking && !a.partner && !a.withCat && !a.outing && !(a.z > 0) && !a.dip && (a.state === 'idle' || (a.state === 'task' && a.task && a.task.soft));
    const word = (a, key, force) => { if (!here(a) || a.bubble || a.state === 'sleep' || (!force && !canRemark(9))) return; const t = lineBy(key, a); say(a, t, 'chat', readTime(t)); };
    const eve = () => S.tw > 0.5, you = (a) => (a.id === 'you' ? 'You' : a.name);
    const nearest = (x, n, but = []) => agents.filter((o) => free(o) && !but.includes(o)).sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x)).slice(0, n);
    const groups = []; let nextGroup = 26 + Math.random() * 30;
    S.disc = null; S.ball = null; S.track = null; S.lineIn = null; S.swims = 0;
    const idleAt = (a, yaw, status, secs = 99) => doTask(a, 'pose', secs, { pose: 'idle', yaw, status });
    // from here to there in so many seconds, doing whatever the pose says
    const slide = (a, x, y, secs, o, then) => { const t0 = S.t, x0 = a.x, y0 = a.y; doTask(a, 'pose', secs, { ...o, move: () => { const u = clamp((S.t - t0) / secs, 0, 1); a.x = x0 + (x - x0) * u; a.y = y0 + (y - y0) * u; }, onEnd: () => { a.x = x; a.y = y; then(); } }); };
    const inGroup = (G) => G.who.every((a) => here(a) && a.outing === G);
    // together: somebody got called away (a workout, Talk that Talk, bedtime), so it's over for the rest of them
    function breakUp(G) { G.over = true; if (G.kind === 'race') S.track = null; if (G.kind === 'frisbee') S.disc = null; for (const a of G.who) if (here(a) && a.outing === G) { a.outing = null; if (!a.talking && !a.training && a.state !== 'sleep') stand(a); } }
    function done(G, quiet) { G.over = true; if (G.kind === 'race') S.track = null; if (G.kind === 'frisbee') S.disc = null; G.who.forEach((a, i) => { if (a.outing === G) { a.outing = null; if (!quiet) { stand(a); a.wait = 0.6 + i * 0.7 + Math.random(); } } }); }
    // everybody to their place, then on with it
    function gather(G, spots, status, then) {
      groups.push(G); G.arr = new Set(); G.until = S.t + 40; G.start = then;
      G.who.forEach((a, i) => { E.release(a); a.path = []; a.food = null; a.outing = G; const [x, y, yaw] = spots[i]; a.status = status; walkTo(a, x, y, () => { a.hurry = 1; if (a.outing !== G || G.over) return; idleAt(a, yaw, status); G.arr.add(a.id); }); if (Math.abs(a.x - x) > 150) a.hurry = 1.8; a.outing = G; a.status = status; });
    }

    // ---------------------------------------------------------------- frisbee
    function frisbee(list) {
      const who = list.slice(0, 3).sort((p, q) => p.x - q.x), G = { kind: 'frisbee', who, n: 0, goal: 7 + Math.floor(Math.random() * 7) };
      // somewhere with nobody already in it
      // (the best of the ones looked at if it's busy everywhere, a bit further along if need be)
      const room = (x, y) => Math.min(...agents.filter((o) => !who.includes(o)).map((o) => { const e = o.state === 'walk' && o.goal ? o.goal : [o.x, o.y]; return Math.max(Math.abs(e[0] - x) / 32, Math.abs(e[1] - y) / 13); }), 9);
      const spot = (x0, x1, y0, y1, yaw) => { let best = null; for (let k = 0; k < 60; k++) { const w = k < 24 ? 0 : 34, x = clamp(R(x0 - w, x1 + w), 560, 868), y = R(y0, y1); if (blocked(x, y)) continue; const r = room(x, y); if (!best || r > best[3]) best = [x, y, yaw, r]; if (r >= 1) break; } return best ? best.slice(0, 3) : [R(x0, x1), R(y0, y1), yaw]; };
      const spots = G.spots0 = who.length === 2 ? [spot(...(claims.hoop ? [560, 592] : [600, 668]), 168, 190, 50), spot(804, 862, 168, 190, -50)] : [spot(...(claims.hoop ? [560, 592] : [590, 646]), 168, 182, 50), spot(716, 764, 184, 195, 8), spot(826, 866, 168, 184, -50)];
      gather(G, spots, 'Playing frisbee', () => { word(who[0], 'frisbee', true); toss(G, 0); });
      G.spots = spots.map((s) => [s[0], s[1]]); return G;
    }
    const face = (a, x) => (x > a.x ? 62 : -62);
    function toss(G, i) {
      if (G.over || !inGroup(G)) return; const a = G.who[i];
      if (G.n >= G.goal) { G.who.forEach((o) => doTask(o, 'pose', 2, { pose: rnd(['cheer', 'clap']), face: 'laugh', status: 'Playing frisbee', yaw: 0 })); word(a, 'frisbeeEnd', true); log(`${G.who.map(you).join(', ').replace(/, ([^,]*)$/, ' and $1')} got ${G.n} throws in a row`, 'info', a.id); timer(1.9, () => done(G)); return; }
      let j = i; while (j === i) j = Math.floor(Math.random() * G.who.length); const b = G.who[j], k = Math.random(), how = k < 0.7 ? 'catch' : k < 0.88 ? 'leap' : 'miss';
      let tx = G.spots[j][0], ty = G.spots[j][1]; for (let q = 0; q < 5 && how !== 'miss'; q++) { const x = clamp(tx + R(-30, 30), 600, 868), y = clamp(ty + R(-8, 8), LANE + 6, 196); if (!blocked(x, y) && !agents.some((o) => o !== b && !G.who.includes(o) && Math.abs(o.x - x) < 30 && Math.abs(o.y - y) < 12) && !E.catNear(x, y)) { tx = x; ty = y; break; } }
      const yaw = face(a, tx);
      doTask(a, 'pose', 0.46, { pose: 'throw', at: 0, yaw, status: 'Playing frisbee', onEnd: () => {
        if (G.over) return; doTask(a, 'pose', 0.13, { pose: 'throw', at: 1, yaw, status: 'Playing frisbee', onEnd: () => {
          if (G.over) return; const d = Math.sign(yaw), x0 = a.x + d * 13, over = how === 'miss' ? d * R(24, 38) : 0, dist = Math.abs(tx + over - x0), dur = Math.max(0.85, dist / R(150, 185));
          S.disc = { x0, y0: a.y, z0: 33, x1: clamp(tx + over, 566, 878), y1: ty, z1: how === 'leap' ? 58 : how === 'miss' ? 0 : 30, t0: S.t, dur, up: R(7, 17), bend: R(-7, 7), spin: 0 };
          doTask(a, 'pose', 0.5, { pose: 'throw', at: 2, yaw, status: 'Playing frisbee', onEnd: () => idleAt(a, yaw * 0.7, 'Playing frisbee') });
          const by = -Math.sign(yaw) * 58, run = Math.min(dur * 0.68, 1.1), moved = Math.hypot(b.x - tx, (b.y - ty) * 2) > 4, ready = () => {
            if (G.over) return; const left = Math.max(0.05, S.disc ? S.disc.t0 + S.disc.dur - S.t : 0.1);
            if (how === 'miss') { doTask(b, 'pose', left, { pose: 'leap', at: 0, yaw: by, face: 'shock', status: 'Playing frisbee', onEnd: () => fetch(G, j) }); return; }
            if (how === 'leap') { const up = Math.min(0.34, left * 0.8); doTask(b, 'pose', left - up, { pose: 'catch', at: 0, yaw: by, status: 'Playing frisbee', onEnd: () => { if (G.over) return; b.back = [b.x, b.y]; hop(b, [b.x, b.y, 11], up, 3, { pose: 'leap', at: 0, yaw: by, face: 'shock', status: 'Playing frisbee' }, () => { S.disc = null; hop(b, [b.x, b.y, 0], 0.3, 2, { pose: 'leap', at: 1, yaw: by, face: 'laugh', status: 'Playing frisbee' }, () => { b.back = null; emote(b, 'spark', 1.2); got(G, j, by, true); }); }); } }); return; }
            doTask(b, 'pose', left, { pose: 'catch', at: 0, yaw: by, status: 'Playing frisbee', onEnd: () => { S.disc = null; got(G, j, by); } });
          };
          if (moved) slide(b, tx, ty, run, { pose: 'run', yaw: face(b, tx) + (face(b, tx) > 0 ? 8 : -8), status: 'Playing frisbee' }, ready); else ready();
        } });
      } });
    }
    function got(G, j, yaw, wow) { if (G.over || !inGroup(G)) return; const b = G.who[j]; S.disc = null; G.n++; floatText(b.x, b.y - 62, String(G.n), wow ? '#fde047' : '#e2f6ff'); if (wow) word(G.who[(j + 1) % G.who.length], 'frisbeeWow'); doTask(b, 'pose', 0.5, { pose: 'catch', at: 1, yaw, face: 'happy', status: 'Playing frisbee', onEnd: () => toss(G, j) }); }
    function fetch(G, j) {
      if (G.over || !inGroup(G)) return; const b = G.who[j], D = S.disc; if (!D) return toss(G, j); D.down = true; if (Math.random() < 0.6) word(b, 'frisbeeMiss'); G.goal--;
      const x = D.x1 + (D.x1 > b.x ? -11 : 11);
      walkTo(b, x, clamp(D.y1 + 1, LANE + 4, 196), () => { if (G.over || b.outing !== G) return; doTask(b, 'pose', 0.75, { pose: 'pet', yaw: Math.sign(D.x1 - b.x) * 62, status: 'Playing frisbee', onEnd: () => { S.disc = null; toss(G, j); } }); }); b.hurry = 1.6; b.outing = G; b.status = 'Playing frisbee';
    }

    // ---------------------------------------------------------------- a race: down the lawn to the far line, and back
    function race(list) {
      const who = list.slice(0, 4), n = who.length, rows = n === 2 ? [181, 191] : n === 3 ? [177, 187, 197] : [174, 182, 190, 198], G = { kind: 'race', who, rows, out: 0 };
      S.track = [lineX(START, 200) - 74, rows[0] - 6, lineX(FAR, 164) + 30, 202]; // (as little of the lawn as they need: everybody else has to get by)
      E.clearTrack(G);
      gather(G, who.map((a, i) => [lineX(START, rows[i]) - 9, rows[i], 60]), 'Lining up for a race', () => { G.lineup = S.t; });
      G.tick = () => {
        // wait for the lawn to be clear
        if (G.lineup && !G.go) { if (!E.trackBusy(G)) countdown(G); else if (S.t - G.lineup > 16) breakUp(G); }
      };
      return G;
    }
    function countdown(G) {
      G.go = 1; const mx = lineX(START, 184) + 34, lap = 0.85; focus(mx + 40, 1, 6);
      G.who.forEach((a) => doTask(a, 'pose', 9, { pose: 'ready', yaw: 72, face: 'normal', status: 'On your marks' }));
      ['3', '2', '1'].forEach((c, i) => timer(0.5 + i * lap, () => { if (!G.over) S.floaters.push({ x: mx, y: 114, text: c, color: ['#f87171', '#fbbf24', '#fde047'][i], age: 0, life: 0.8 }); }));
      timer(0.5 + 3 * lap, () => { if (G.over || !inGroup(G)) return breakUp(G); floatText(mx, 116, 'GO!', '#5ee08a'); burst(mx, 122, 'spark', 14); word(rnd(G.who), 'raceGo', true); G.who.forEach((a, i) => run(G, a, i)); });
    }
    function run(G, a, i) {
      const y = G.rows[i], x0 = lineX(START, y) - 5, x1 = lineX(FAR, y) + 3, base = R(92, 108), w = R(1.3, 2.2), ph = R(0, 6), L = x1 - x0; let d = 0, last = S.t;
      const v = () => base * (1 + 0.15 * Math.sin((S.t + ph) * w) + (d > L * 1.55 ? R(0.02, 0.16) : 0));
      doTask(a, 'pose', 60, { pose: 'run', yaw: 78, face: 'normal', status: 'Racing', move: () => {
        const dt = Math.min(0.1, S.t - last); last = S.t; d += v() * dt; const back = d > L; a.x = back ? x1 - (d - L) : x0 + d; a.y = y; a.task.yaw = back ? -78 : 78; if (d > L * 1.55) a.task.face = 'strain';
        if (Math.random() < dt * 7) S.particles.push({ type: 'dust', x: a.x + (back ? 5 : -5), y: a.y, vx: back ? 9 : -9, vy: R(-8, -3), life: 0.4, age: 0, c: rnd(['#8fbf5a', '#6fa048', '#c9b48a']) });
        if (d >= L * 2) { a.x = x0 - 4; over(G, a, i); }
      } });
    }
    function over(G, a, i) {
      G.out++; const first = G.out === 1;
      if (first) { G.win = a; burst(a.x + 6, a.y - 40, 'confetti', 50); emote(a, 'spark', 1.8); floatText(a.x + 14, a.y - 66, 'FIRST!', '#fde047'); log(`${you(a)} won the race`, 'flex', a.id); }
      // (a few steps past the line, then catch your breath)
      const to = a.x + [-14, 34, -44, 66][G.out - 1]; slide(a, to, a.y, 0.3 + Math.abs(to - a.x) / 70, { pose: 'walk', yaw: to < a.x ? -72 : 72, status: 'Racing' }, () => {
        if (G.over) return; if (first) { doTask(a, 'pose', 3.4, { pose: 'cheer', yaw: 0, face: 'laugh', status: 'Won the race' }); word(a, 'raceWin', true); }
        else { doTask(a, 'pose', 3, { pose: 'pant', yaw: 24, face: 'strain', status: 'Catching their breath' }); if (G.out === G.who.length) timer(0.9, () => word(a, 'raceLose', true)); }
      });
      if (G.out === G.who.length) timer(3.2, () => { if (!G.over) done(G); });
    }

    // ---------------------------------------------------------------- hoops
    function hoops(a) {
      claim(a, 'hoop'); a.status = 'Off to shoot some hoops'; let left = 4 + Math.floor(Math.random() * 4), hits = 0, n = 0; const x = RIM[0] + R(-26, 40), y = R(167, 182);
      const yawTo = () => clamp(180 - (RIM[0] - a.x) * 0.9, 150, 210), st = 'Shooting hoops';
      const shot = () => {
        if (!mine(a, 'hoop')) return; const yaw = yawTo() > 180 ? yawTo() - 360 : yawTo();
        doTask(a, 'pose', R(0.5, 1), { pose: 'shoot', at: 0, yaw, status: st, onEnd: () => doTask(a, 'pose', 0.26, { pose: 'shoot', at: 1, yaw, status: st, onEnd: () => {
          if (!mine(a, 'hoop')) return; const hit = Math.random() < 0.62; n++; S.ball = { by: a.id, x0: a.x, y0: a.y - 55, s0: a.y, t0: S.t, hit, side: rnd([-1, 1]), go: 'up' }; if (hit) hits++;
          doTask(a, 'pose', 0.5, { pose: 'shoot', at: 2, yaw, status: st, onEnd: () => idleAt(a, yaw, st, 1.7 + 0.5) });
          timer(0.92, () => { if (!mine(a, 'hoop')) return; if (hit) { floatText(RIM[0], RIM[1] - 12, rnd(['SWISH', 'BUCKET', '+1', 'CASH']), '#fde047'); burst(RIM[0], RIM[1] + 8, 'spark', 7); } if (Math.random() < 0.4) word(a, hit ? 'swish' : 'brick'); });
          timer(2.2, () => { if (!mine(a, 'hoop')) return; S.ball = null; if (--left > 0) return shot(); if (hits > 2) doTask(a, 'pose', 1.4, { pose: 'cheer', yaw: 0, face: 'laugh', status: st, onEnd: () => stand(a) }); else stand(a); });
        } }) });
      };
      walkTo(a, x, y, () => { if (mine(a, 'hoop')) shot(); });
    }

    // ---------------------------------------------------------------- burgers
    function cook(a, call) {
      claim(a, 'grill'); a.status = 'Firing up the grill';
      walkTo(a, GRILL[0], GRILL[1], () => {
        if (!mine(a, 'grill')) return; S.grillT = S.t + 999; word(a, 'grill', call); const n = R(12, 18);
        doTask(a, 'pose', n, { pose: 'flip', yaw: 140, face: 'happy', status: 'On the grill', onEnd: () => {
          S.grillT = S.t + 7; if (!mine(a, 'grill')) return stand(a); word(a, 'burgers', true); a.food = rnd(['burger', 'burger', 'corn']);
          // whoever's about comes over for one
          const free = DECKMATE.filter(([x, y]) => !blocked(x, y) && !crowdAt(a, x, y, 17));
          nearest(a.x, free.length, [a]).filter((o) => Math.abs(o.x - a.x) < 330).forEach((o, i) => { const at = free[i]; E.release(o); o.path = []; claim(o, 'plate' + i); o.status = 'Burger time'; walkTo(o, at[0], at[1], () => { if (!mine(o, 'plate' + i)) return; doTask(o, 'pose', 0.7, { pose: 'reach', yaw: 150, status: 'Burger time', onEnd: () => { o.food = rnd(['burger', 'burger', 'corn']); if (Math.random() < 0.5) timer(1.8, () => word(o, 'eatOut')); E.eat(o, 'idle'); } }); }); });
          E.eat(a, 'idle');
        } });
      });
    }

    // ---------------------------------------------------------------- round the fire
    const seatAt = () => BENCH.find((b) => free2(b.k));
    const byFire = (a) => BENCH.find((b) => claims[b.k] === a.id);
    function fire(a, long) {
      const b = seatAt(); if (!b) return walkTo(a, ...E.freeSpot(a), () => stand(a)); claim(a, b.k); a.status = 'Off to the fire';
      return walkTo(a, b.x, b.y, () => { if (!mine(a, b.k)) return; a.seatYaw = b.yaw; a.lit = b.k; a.fireUntil = S.t + (long || R(26, 52)); S.fireT = S.t + 60; sitOn(a); });
    }
    function sitOn(a) {
      const b = byFire(a); if (!b || !here(a)) return stand(a); a.seatYaw = b.yaw; a.lit = b.k; S.fireT = S.t + 45; if (S.t > a.fireUntil || S.night > 0.5) return stand(a);
      const L = agents.filter((o) => o !== a && byFire(o) && o.state === 'task'), playing = agents.some((o) => o.task && o.task.pose === 'guitar'), k = Math.random();
      // two on the logs, and it's been quiet: they get talking
      const o = L.find((q) => q.task.soft2 && !q.partner && !talkedOut(q)); if (o && !talkedOut(a) && k < 0.4 && talkTo(a, o)) return undefined;
      const go = (pose, secs, x = {}) => doTask(a, 'pose', secs, { pose, yaw: b.yaw, soft2: true, onEnd: () => sitOn(a), ...x });
      if (!playing && k < 0.3) { word(a, 'guitar'); return go('guitar', R(12, 22), { face: rnd(['happy', 'blink', 'normal']), status: 'Playing guitar', soft2: false }); }
      if (k < 0.72) { if (Math.random() < 0.35) timer(2, () => word(a, 'smores')); return go('roast', R(6, 11), { status: 'Roasting a marshmallow', onEnd: () => { if (!byFire(a)) return stand(a); a.food = 'mallow'; doTask(a, 'eat', 4.6, { base: 'sit', status: 'Eating a marshmallow', onEnd: () => { a.food = null; if (Math.random() < 0.4) emote(a, 'heart', 1.2); sitOn(a); } }); } }); }
      return go('sit', R(5, 11), { face: playing ? 'happy' : 'normal', status: 'By the fire' });
    }

    // ---------------------------------------------------------------- the hot tub
    function tub(a) {
      const i = free2('tub0') ? 0 : 1; claim(a, 'tub' + i); a.status = 'Off to the hot tub'; const q = i ? O.tub1 : O.tub0;
      walkTo(a, TUBIN[0], TUBIN[1], () => {
        if (!mine(a, 'tub' + i)) return; a.back = [...TUBIN]; a.lit = null;
        hop(a, [q.x, q.y, 12], 0.62, 24, { pose: 'box', at: 1, yaw: i ? 40 : -10, status: 'Getting in the hot tub' }, () => {
          if (!mine(a, 'tub' + i)) return; for (let k = 0; k < 16; k++) S.particles.push({ type: 'drop', row: q.y, x: q.x + R(-9, 9), y: TUBW + R(-3, 2), vx: R(-20, 20), vy: R(-40, -16), life: 0.55, age: 0, c: rnd(['#c8fbff', '#8fe6f0', '#ffffff']) });
          a.z = 0; a.dip = soaking(); a.lit = 'tub' + i; a.back = [...TUBIN]; if (Math.random() < 0.6) timer(1, () => word(a, 'tub'));
          doTask(a, 'pose', R(22, 42), { pose: i ? 'soakr' : 'soak', yaw: i ? -16 : 16, face: Math.random() < 0.5 ? 'blink' : 'happy', status: 'In the hot tub', onEnd: () => { if (!mine(a, 'tub' + i)) return stand(a); a.dip = null; a.z = 12; hop(a, [...TUBIN, 0], 0.6, 20, { pose: 'box', at: 1, yaw: 0, status: 'Getting out' }, () => { a.z = 0; a.back = null; a.lit = null; drips(a); stand(a); }); } });
        });
      });
    }
    const drips = (a) => { for (let i = 0; i < 14; i++) timer(i * 0.32, () => { const k = WORLD.scaleAt(a.y); if (here(a) && !a.dip && a.state !== 'sleep') S.particles.push({ type: 'drop', row: a.y, x: a.x + R(-7, 7) * k, y: a.y - R(12, 42) * k - (a.z || 0), vx: R(-3, 3), vy: 6, life: 0.5 * k, age: 0, c: '#bfeaf5' }); }); };

    // ---------------------------------------------------------------- off the dock
    function fish(a, just) {
      const i = just ? (free2('dock1') ? 1 : 0) : 0, q = SEAT[i], k = 'dock' + i, K = WORLD.scaleAt(q.y); claim(a, k); a.status = just ? 'Off to the dock' : 'Going fishing';
      const sit = () => {
        if (!mine(a, k)) return; a.back = [q.x, q.y + 8]; a.dip = { clip: Math.round(q.y) - 1, y: Math.round(q.y + 15 * K) }; a.lit = 'dockend'; const yaw = i ? 146 : -146, end = S.t + R(20, 38);
        const up = () => { a.dip = null; a.lit = null; a.y = q.y + 6; a.back = null; stand(a); };
        if (just) { if (Math.random() < 0.5) timer(2, () => word(a, 'lake')); doTask(a, 'pose', R(14, 26), { pose: 'sit', yaw: i ? 165 : -165, status: 'Watching the water', onEnd: up }); return; }
        const wait = () => {
          if (!mine(a, k)) return; if (S.t > end) return up(); a.bob = { x: q.x + (i ? 1 : -1) * R(15, 26), y: R(70, 75), t: S.t };
          doTask(a, 'pose', R(5, 10), { pose: 'fish', at: 0, yaw, status: 'Fishing', onEnd: () => {
            if (!mine(a, k)) return; OUTDOORS.ring(a.bob.x, a.bob.y, 0.25); emote(a, '!', 1);
            doTask(a, 'pose', 1.1, { pose: 'fish', at: 1, yaw, face: 'strain', status: 'Got a bite', onEnd: () => { if (!mine(a, k)) return; const got_ = Math.random() < 0.65; if (got_) { a.bob.fish = S.t; OUTDOORS.ring(a.bob.x, a.bob.y, 0.42); timer(0.6, () => word(a, 'fishYes', true)); } else if (Math.random() < 0.5) word(a, 'fishNo'); doTask(a, 'pose', 1.9, { pose: 'fish', at: 0, yaw, face: got_ ? 'laugh' : 'normal', status: got_ ? 'Caught one' : 'Fishing', onEnd: () => { a.bob = null; wait(); } }); } });
          } });
        }; wait();
      };
      // (a rod out of the pail on the way past)
      if (just) return walkTo(a, q.x, q.y + 1, sit);
      walkTo(a, O.rods.x, O.rods.y, () => { if (!mine(a, k)) return; doTask(a, 'pose', 0.9, { pose: 'reach', yaw: 140, status: 'Picking a rod', onEnd: () => { if (mine(a, k)) { a.status = 'Going fishing'; walkTo(a, q.x, q.y + 1, sit); } } }); });
    }
    // off the end of the dock at a run. They get smaller all the way out, and the splash is out where they land
    function cannonball(a) {
      claim(a, 'lake'); a.status = 'Eyeing the lake'; const x = O.dockin.x;
      walkTo(a, x, 117, () => {
        if (!mine(a, 'lake')) return; word(a, 'dive', true); focus(x, 1, 6);
        doTask(a, 'pose', 1.1, { pose: 'idle', yaw: 180, status: 'Here goes', onEnd: () => {
          if (!mine(a, 'lake')) return; a.back = [x, 114]; const e = WORLD.DOCK.at(DOCKY), mx = (e[0] + e[1]) / 2;
          slide(a, mx, DOCKY, 0.95, { pose: 'run', yaw: 172, face: 'laugh', status: 'Cannonball!' }, () => {
            if (!mine(a, 'lake')) return; const lx = mx - R(3, 12);
            hop(a, [lx, WATER, 0], 0.85, 19, { pose: 'box', at: 1, yaw: 160, face: 'laugh', status: 'Cannonball!' }, () => {
              if (!mine(a, 'lake')) return; splash(lx, WATER, 1); a.z = 0; a.dip = { clip: WATER, y: WATER + 40 * FARK, ring: 13 * FARK, under: S.t + 0.6 }; a.lit = 'dockend'; a.swim = true;
              const L = agents.filter((o) => o !== a && o.state !== 'sleep' && Math.abs(o.x - a.x) < 130 && !o.bubble && o.x > 556); if (L.length) timer(0.9, () => word(rnd(L), 'score', true));
              timer(1.1, () => word(a, 'cold'));
              const st = 'In the lake', t0 = S.t, sx = lx; doTask(a, 'pose', R(9, 16), { pose: 'swim', yaw: 0, face: 'laugh', status: st, move: () => { const u = S.t - t0; a.x = sx - 7 * (1 - Math.cos(u * 0.42)); a.dip.y = WATER + (24 + (a.dip.under > S.t ? 24 : 0) + Math.sin(u * 2.2) * 1.4) * FARK; }, onEnd: () => {
                if (!mine(a, 'lake')) return; a.dip = null; a.swim = false; const q = WORLD.DOCK.at(DOCKY + 1), ox = clamp(a.x, q[0] + 7, q[1] - 7); splash(a.x, WATER, 0.3); a.z = 0; a.y = WATER + 1;
                hop(a, [ox, DOCKY + 1, 0], 0.65, 5, { pose: 'climb', yaw: 0, status: 'Climbing out' }, () => { if (!mine(a, 'lake')) return; a.lit = null; drips(a); doTask(a, 'pose', 1.3, { pose: 'cheer', yaw: 0, face: 'laugh', status: 'Soaked', onEnd: () => { if (!mine(a, 'lake')) return stand(a); walkTo(a, x, 118, () => stand(a)); } }); });
              } });
            });
          });
        } });
      });
    }
    function splash(x, y, k) { const f = WORLD.scaleAt(y); OUTDOORS.ring(x, y, (0.4 + 1.2 * k) * f); if (k > 0.5) { S.jet = { x, y, t: S.t, k: f }; timer(0.25, () => OUTDOORS.ring(x, y, 1.1 * f)); } const n = Math.round(80 * k); for (let i = 0; i < n; i++) { const an = R(-2.7, -0.44), v = R(30, 112) * (0.5 + 0.5 * k) * Math.sqrt(f); S.particles.push({ type: 'drop', row: y, x: x + R(-6, 6) * f, y: y + R(-2, 1), vx: Math.cos(an) * v * 0.7 * f, vy: Math.sin(an) * v * 0.86, life: R(0.4, 0.9), age: 0, c: rnd(['#ffffff', '#d3f4fb', '#9fdcea', '#c7eef7']) }); } }

    // ---------------------------------------------------------------- the rest of it
    const LY = WORLD.LAYOUT, sunny = () => S.tw < 0.62, playing = () => groups.some((g) => !g.over);
    const DO = {
      frisbee: { w: () => (sunny() ? 1.5 : 0.25), ok: () => has('disc') && !groups.some((g) => !g.over && (g.kind === 'frisbee' || g.kind === 'race')) && !S.track, go: (a) => { const L = nearest(a.x, 2, [a]); if (!L.length) return DO.lawn.go(a); return frisbee([a, ...L.slice(0, Math.random() < 0.45 ? 2 : 1)]); } },
      race: { w: () => (sunny() ? 0.9 : 0.2), ok: () => has('yard') && !groups.some((g) => !g.over) && !S.track, go: (a) => { const L = nearest(a.x, 3, [a]); if (!L.length) return DO.lawn.go(a); return race([a, ...L.slice(0, 1 + Math.floor(Math.random() * 3))]); } },
      hoops: { w: 1.1, ok: () => has('hoop') && free2('hoop') && !S.track && !S.ball && !playing(), go: (a) => hoops(a) },
      grill: { w: 1.1, coach: 1.5, ok: () => has('grill') && free2('grill') && !(S.grillT > S.t), go: (a) => cook(a) },
      fire: { w: () => (eve() ? 2.8 : 0.5), ok: () => has('fire') && !!seatAt(), go: (a) => fire(a) },
      tub: { w: 1.1, ok: () => has('tub') && (free2('tub0') || free2('tub1')), go: (a) => tub(a) },
      fish: { w: 0.9, ok: () => has('rods') && free2('dock0') && free2('lake'), go: (a) => fish(a) },
      dock: { w: () => (eve() ? 0.9 : 0.4), ok: () => has('yard') && (free2('dock0') || free2('dock1')) && free2('lake'), go: (a) => fish(a, true) },
      cannonball: { w: () => (sunny() ? 1.0 : 0.15), ok: () => has('yard') && free2('dock0') && free2('dock1') && free2('lake'), go: (a) => cannonball(a) },
      scope: { w: () => (eve() ? 1.2 : 0.4), ok: () => has('scope') && free2('scope'), go: (a) => { claim(a, 'scope'); a.status = 'Off to the telescope'; walkTo(a, SCOPE[0], SCOPE[1], () => { if (Math.random() < 0.6) timer(2.4, () => word(a, eve() ? 'stars' : 'view')); act(a, 'peer', R(8, 15), { yaw: 146, status: eve() ? 'Looking at the stars' : 'Looking across the lake' }); }); } },
      lawn: { w: 0.8, ok: () => has('yard') && !S.track && !playing(), go: (a) => { let p = null; for (let k = 0; k < 20 && !p; k++) { const x = R(690, 872), y = R(LANE + 8, 194); if (!blocked(x, y) && !crowdAt(a, x, y, 30)) p = [x, y]; } if (!p) return stand(a); const what = rnd(['floor', 'floorread', 'floorphone', 'floorzen']); a.status = 'Off to the lawn'; return walkTo(a, p[0], p[1], () => act(a, what, R(14, 28), { yaw: R(-20, 20), face: what === 'floor' ? 'blink' : what === 'floorzen' ? 'calm' : 'normal', status: { floor: 'Lying about in the sun', floorread: 'Reading on the grass', floorphone: 'On their phone, on the grass', floorzen: 'Meditating by the lake' }[what] })); } },
      cooler: { w: 0.5, ok: () => has('grill') && free2('cooler'), go: (a) => { claim(a, 'cooler'); a.status = 'Getting a cold one'; walkTo(a, O.cooler.x, O.cooler.y + 2, () => act(a, 'pet', 1.5, { yaw: 180, status: 'In the cooler', then: () => { E.release(a); a.food = 'shake'; E.eat(a, 'idle'); } })); } },
      arcade: { w: 1.2, ok: () => has('arcade') && free2('arcade'), go: (a) => { claim(a, 'arcade'); a.status = 'Off to the arcade'; walkTo(a, -170, 132, () => { if (!mine(a, 'arcade')) return; S.arcadeT0 = S.t; if (Math.random() < 0.5) timer(4, () => word(a, 'arcade')); const n = R(12, 22); act(a, 'play', n, { yaw: 176, face: 'normal', status: 'Playing the arcade', then: () => { const hi = Math.floor(n * 7) * 10; if (hi > (S.hiScore || 0)) { S.hiScore = hi; floatText(10, 62, 'HI ' + hi, '#fde047'); burst(10, 80, 'spark', 10); word(a, 'hiscore', true); doTask(a, 'pose', 1.8, { pose: 'cheer', yaw: 0, face: 'laugh', status: 'New high score', onEnd: () => stand(a) }); } else stand(a); } }); }); } },
      record: { w: 0.7, ok: () => has('record') && free2('dresser') && !(S.musicT > S.t), go: (a) => { claim(a, 'dresser'); a.status = 'Picking a record'; walkTo(a, -197, 122, () => act(a, 'reach', 2.6, { yaw: -150, status: 'Putting a record on', then: () => { if (!mine(a, 'dresser')) return; S.musicT = S.t + 48; word(a, 'record'); E.release(a); const L = nearest(a.x, 2, [a]).filter((o) => Math.abs(o.x - a.x) < 190); [a, ...L].forEach((o, i) => timer(0.4 + i * 1.3, () => { if (!here(o) || (o !== a && !free(o))) return; let p = null; for (let k = 0; k < 24 && !p; k++) { const x = R(-320, -140), y = R(LANE + 8, 194); if (!blocked(x, y) && !crowdAt(o, x, y, 34)) p = [x, y]; } if (!p) return stand(o); walkTo(o, p[0], p[1], () => act(o, 'dance', R(9, 17), { sway: 18, face: 'laugh', status: 'Dancing' })); })); } })); } },
      bean: { w: 1.0, ok: () => free2('bean'), go: (a) => { claim(a, 'bean'); a.status = 'Off to the beanbag'; walkTo(a, LY.bean.x + 1, LY.bean.y + 6, () => { if (!mine(a, 'bean')) return; act(a, 'idle', 0.42, { yaw: -10, status: 'Getting comfy', then: () => { if (!mine(a, 'bean')) return stand(a); a.y = LY.bean.y; a.lit = 'bean'; const what = rnd(['read', 'sitphone', 'guitar', 'sit']); act(a, what, R(16, 32), { yaw: -10, status: { read: 'Reading a book', sitphone: 'On their phone', guitar: 'Playing guitar', sit: 'Sunk into the beanbag' }[what] }); } }); }); } },
    };
    const AT = { hoops: [RIM[0], 172], grill: GRILL, scope: SCOPE, cooler: [O.cooler.x, O.cooler.y], arcade: [-170, 132], record: [-197, 122], cannonball: [O.dockin.x, 116] };

    // fireworks over the lake: whoever's outside with nothing on turns round to watch, and has something to say about it
    function show(n = 16, secs = 9) {
      if (!has('yard')) return;
      OUTDOORS.fireworks(n, secs);
      const L = agents.filter((o) => free(o) && o.x > 556).sort((p, q) => p.y - q.y).slice(0, 6);
      L.forEach((a, i) => timer(0.5 + i * 0.28, () => { if (!free(a) || a.x < 556) return; idleAt(a, 180 + clamp((720 - a.x) * 0.12, -22, 22), 'Watching the fireworks', secs + 1.4 - i * 0.3); }));
      const T = [...agents.filter((o) => here(o) && o.x > 556 && !o.talking && !o.bubble)].sort(() => Math.random() - 0.5).slice(0, 3); T.forEach((a, i) => timer([1.6, 4.6, secs + 1.5][i], () => word(a, i === 2 ? 'finale' : 'boom', true)));
      timer(secs + 1.7, () => agents.filter((o) => here(o) && o.status === 'Watching the fireworks').forEach((a) => { if (a.state === 'task') doTask(a, 'pose', 1.6, { pose: 'cheer', yaw: Math.random() < 0.5 ? 20 : -20, status: 'What a finish' }); }));
    }

    // start one right now (the test page, and now and then on its own when enough people are about)
    const NEEDS = { frisbee: 'disc', race: 'yard', hoops: 'hoop', grill: 'grill', fire: 'fire', tub: 'tub', fish: 'rods', cannonball: 'yard', scope: 'scope', arcade: 'arcade', record: 'record', fireworks: 'yard' };
    // what somebody does first with a new thing
    const FOR = { yard: 'cannonball', disc: 'frisbee', hoop: 'hoops', grill: 'grill', fire: 'fire', tub: 'tub', rods: 'fish', scope: 'scope', arcade: 'arcade', record: 'record' };
    function start(kind) {
      if (NEEDS[kind] && !has(NEEDS[kind])) return false;
      const about = agents.filter((o) => here(o) && !o.training && !o.talking && o.state !== 'sleep' && !o.withCat).sort((p, q) => Math.abs(p.x - 700) - Math.abs(q.x - 700) + (Math.random() - 0.5) * 60); if (S.night > 0.5 || !about.length) return false;
      const need = { frisbee: 2, race: 2 }[kind] || 1; if (about.length < need) return false; // (closest first)
      const pull = (n) => { const L = about.filter(free).slice(0, n); for (const o of about) { if (L.length >= n) break; if (!L.includes(o) && !o.outing) { interrupt(o); L.push(o); } } return L; };
      if ((kind === 'race' || kind === 'frisbee') && groups.some((g) => !g.over)) groups.filter((g) => !g.over).forEach(breakUp);
      if (kind === 'fireworks') { show(); focus(720, 3, 12); return true; }
      if (kind === 'fire') { const L = pull(4).filter(() => true); let any = 0; for (const o of L) if (seatAt()) { fire(o, R(45, 80)); o.hurry = 2; o.quick = true; any++; } if (any) focus(705, 3, 12); return any > 0; }
      if (kind === 'race') { const L = pull(4); if (L.length < 2) return false; race(L); focus(700, 3, 10); return true; }
      if (kind === 'frisbee') { const L = pull(about.length > 4 ? 3 : 2); if (L.length < 2) return false; frisbee(L); focus(745, 3, 12); return true; }
      if (kind === 'record') S.musicT = 0; if (kind === 'grill') S.grillT = 0;
      // (whoever's using it makes way)
      for (const k of { cannonball: ['dock0', 'dock1', 'lake'], fish: ['dock0', 'lake'], hoops: ['hoop'], grill: ['grill'], tub: ['tub0'], scope: ['scope'], arcade: ['arcade'], record: ['dresser'] }[kind] || []) { const o = byId[claims[k]]; if (o) { interrupt(o); stand(o); o.wait = 6; } }
      const d = DO[kind]; if (!d || (d.ok && !d.ok())) return false; const [o] = pull(1); if (!o) return false; if (kind === 'grill') cook(o, true); else d.go(o); o.hurry = 2; o.quick = true; focus((AT[kind] || [{ tub: 624, fish: 762, dock: 762, lawn: 780, bean: -210 }[kind] || o.x])[0], 3, 12); return true;
    }
    function update(dt) {
      for (const a of agents) if (a.quick && a.state !== 'walk') { a.quick = false; if (!a.talking) a.hurry = 1; }
      for (let i = groups.length - 1; i >= 0; i--) { const G = groups[i]; if (G.over) { groups.splice(i, 1); continue; } const gone = G.who.filter((a) => !(here(a) && a.outing === G));
        // somebody dropped out before it began: on without them, if there's enough of you
        if (!G.on && gone.length && G.who.length - gone.length >= 2) { const keep = G.who.map((a, k) => [a, k]).filter(([a]) => !gone.includes(a)); G.who = keep.map((q) => q[0]); for (const f of ['rows', 'spots']) if (G[f]) G[f] = keep.map((q) => G[f][q[1]]); }
        else if (gone.length || S.night > 0.5 || (!G.on && S.t > G.until && G.arr.size < 2)) { breakUp(G); continue; }
        if (!G.on && S.t > G.until) { for (const a of G.who.filter((q) => !G.arr.has(q.id))) { a.outing = null; stand(a); } continue; }
        if (!G.on && G.who.every((a) => G.arr.has(a.id))) { G.on = true; G.start(); } if (G.tick) G.tick(); }
      // everyone's about and nobody's organised anything for a while
      if (S.t > nextGroup) { nextGroup = S.t + R(55, 120); if (has('yard') && S.night < 0.5 && !groups.length && agents.filter(free).length >= 2) { const L = (eve() ? ['fire', 'fire', 'grill'] : ['race', 'frisbee', 'grill', 'frisbee', 'race']).filter((q) => has(NEEDS[q])), k = L.length ? rnd(L) : 'race'; const a = rnd(agents.filter(free)); if (k === 'fire') { nearest(705, 3).forEach((o, i) => timer(i * 1.5, () => { if (free(o) && seatAt()) fire(o); })); } else if (!DO[k].ok || DO[k].ok()) DO[k].go(a); } }
      if (S.ball && (!byId[S.ball.by] || claims.hoop !== S.ball.by)) S.ball = null;
      if (S.track && !groups.some((g) => g.kind === 'race' && !g.over)) S.track = null;
      if (S.musicT > S.t && Math.random() < dt * 1.6) S.particles.push({ type: 'note', x: -209 + R(-4, 4), y: 74, vx: R(-5, 5), vy: R(-13, -8), life: 1.7, age: 0, c: rnd(['#a855f7', '#22d3ee', '#f472b6', '#fde047']) });
      for (const a of agents) if (a.state === 'task' && a.task && a.task.pose === 'guitar' && Math.random() < dt * 1.5) S.particles.push({ type: 'note', x: a.x + R(-8, 8), y: a.y - 40 - (a.z || 0), vx: R(-5, 5), vy: R(-12, -8), life: 1.6, age: 0, c: rnd(['#ffd27a', '#fff1c2', '#ff9f6b']) });
    }

    // ---------------------------------------------------------------- what's in the air
    const BALL = ['..ooo..', '.oOkoo.', 'oOokooo', 'kkkkkkk', 'oookood', '.ookod.', '..ddd..'];
    let art = {};
    const pic = (k, rows, pal) => { if (art[k]) return art[k]; const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length; const g = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } })); return (art[k] = c); };
    const shade = (x, y) => { const L = WORLD.ambient(x, y, E.light()); return clamp(0.52 + 0.5 * (L[0] + L[1] + L[2]) / 3, 0.5, 1); };
    const dim = (hex, k, n) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) * k); return `rgb(${c.map((v, i) => Math.round(v * (i === 2 ? 1 + n * 0.15 : 1))).join(',')})`; };
    function toys(ents, who = agents) {
      const n = E.light().nt || 0;
      if (S.disc) {
        const D = S.disc, u = clamp((S.t - D.t0) / D.dur, 0, 1), x = D.x0 + (D.x1 - D.x0) * u, y = D.y0 + (D.y1 - D.y0) * u + Math.sin(u * Math.PI) * D.bend, z = Math.max(0, D.z0 + (D.z1 - D.z0) * u + Math.sin(u * Math.PI) * D.up);
        ents.push({ y: y + 0.3, draw: (o) => WORLD.masked(o, y, Math.round(x) - 7, Math.round(y - z) - 5, 15, Math.round(z) + 9, (g) => { const X = Math.round(x), Y = Math.round(y - z), k = shade(x, clamp(y, 100, 199)), tilt = D.down ? 0 : Math.round(Math.sin(S.t * 9) * 0.6); g.globalAlpha = 0.3 * (1 - z / 120); g.fillStyle = '#14240f'; g.fillRect(X - 4, Math.round(y), 8, 2); g.globalAlpha = 1; g.fillStyle = '#1d1210'; g.fillRect(X - 5, Y - 1 + tilt, 11, 2); g.fillRect(X - 3, Y - 2, 7, 4); g.fillStyle = dim('#ff5b45', k, n); g.fillRect(X - 4, Y - 1 + tilt, 9, 1); g.fillRect(X - 3, Y, 7, 1); g.fillStyle = dim('#fff1dc', k, n); g.fillRect(X - 2 + (Math.floor(S.t * 14) % 3), Y - 1, 2, 1); }) });
      }
      if (S.ball) {
        const B = S.ball, t = S.t - B.t0; let x, y, s; // screen place, and the floor row it counts as
        const top = 0.92; if (t < top) { const u = t / top; x = B.x0 + (RIM[0] + (B.hit ? 0 : B.side * 6) - B.x0) * u; y = B.y0 + (RIM[1] - (B.hit ? 3 : 4) - B.y0) * u - Math.sin(u * Math.PI) * 27; s = B.s0 + (115 - B.s0) * u; }
        else { const v = t - top, fx = B.hit ? 0 : B.side; const fall = 0.42, floor = 113; if (v < fall) { const u = v / fall; x = RIM[0] + fx * (6 + u * 13); y = (B.hit ? RIM[1] - 3 : RIM[1] - 5 - Math.sin(u * 3.14) * 5) + (floor - 4 - RIM[1]) * u * u; s = B.hit && u < 0.34 ? 115.8 : 117; } else { const u = clamp((v - fall) / 0.86, 0, 1), a = byId[B.by], tx = a ? a.x : B.x0, ty = (a ? a.y : B.s0) - 10, bx = RIM[0] + fx * 19; x = bx + (tx - bx) * u; const fy = floor + (ty - floor) * u; y = fy - 4 - Math.abs(Math.sin(u * Math.PI * 2.4)) * 21 * (1 - u * 0.62) - u * 14; s = fy; } }
        const top0 = Math.min(y - 6, s), high = Math.ceil(Math.max(y + 6, s + 3) - top0); ents.push({ y: s, draw: (o) => WORLD.masked(o, s, Math.round(x) - 7, Math.floor(top0), 15, high, (g) => { const k = shade(clamp(x, 560, 880), clamp(s, 104, 199)), im = pic('ball' + Math.round(k * 8), BALL, { o: dim('#f0833a', k, n), O: dim('#ffb878', k, n), k: dim('#5a2c14', k, n), d: dim('#c05a20', k, n) }); if (s > 116) { g.globalAlpha = 0.25; g.fillStyle = '#14240f'; g.fillRect(Math.round(x) - 3, Math.round(s), 7, 2); g.globalAlpha = 1; } g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate((Math.floor(t * 9) % 4) * Math.PI / 2); g.drawImage(im, -3.5, -3.5); g.restore(); }) });
      }
      // the column of water a cannonball throws up
      if (S.jet && S.t - S.jet.t < 0.85) { const J = S.jet, f = J.k || 1, u = (S.t - J.t) / 0.85, h = Math.sin(Math.min(1, u * 1.25) * Math.PI) * 44 * f, hw = Math.max(3, Math.round(8 * f)); ents.push({ y: J.y + 0.5, draw: (o) => WORLD.masked(o, J.y, Math.round(J.x) - 14, Math.round(J.y) - 48, 28, 49, (g) => { for (let i = -hw; i <= hw; i++) { const e = 1 - (Math.abs(i) / (hw + 1)) ** 2, q = h * e * (0.72 + 0.28 * Math.sin(i * 2.7 + S.t * 30)); if (q < 1) continue; const X = Math.round(J.x + i * (1 + u * 0.55)); g.globalAlpha = 0.9 * (1 - u * 0.5); g.fillStyle = Math.abs(i) < hw * 0.4 ? '#ffffff' : i % 2 ? '#c9f0f7' : '#e8fafd'; g.fillRect(X, Math.round(J.y - q), 1, Math.ceil(q)); } g.globalAlpha = 1; }) }); }
      for (const a of who) {
        const b = a.bob; if (!b || a.state !== 'task' || !a.task || a.task.pose !== 'fish') { if (b && a.state !== 'task') a.bob = null; continue; }
        const d = a.task.yaw > 0 ? 1 : -1, tug = a.task.at === 1, K = WORLD.scaleAt(a.y), tx = a.x + d * 12 * K, ty = (a.dip ? a.dip.y : a.y) - (a.dip ? 46 - (tug ? 2 : 0) : 40) * K, f = b.fish ? clamp((S.t - b.fish) / 1.5, 0, 1) : 0;
        ents.push({ y: a.y - 0.4, draw: (g) => { const wob = tug ? Math.sin(S.t * 30) : 0, bx = b.x + wob, by = b.y + (tug ? 1 : Math.sin(S.t * 1.9) > 0.3 ? 1 : 0); g.globalAlpha = 0.55; g.fillStyle = n > 0.5 ? '#aab6e8' : '#f4fbff'; const N = 16, ex = b.fish ? tx + d * 2 : bx, ey = b.fish ? ty + 17 * K : by; for (let i = 0; i <= N; i++) { const u = i / N; g.fillRect(Math.round(tx + (ex - tx) * u), Math.round(ty + (ey - ty) * u + Math.sin(u * 3.14) * (tug || b.fish ? 0 : 3)), 1, 1); } g.globalAlpha = 1; if (b.fish) { const u = Math.min(1, f * 4), X = Math.round(bx + (ex - bx) * u), Y = Math.round(by + (ey - by) * u - Math.sin(u * 3.14) * 8), fl = Math.sin(S.t * 26) > 0; g.fillStyle = '#22343f'; g.fillRect(X - 1, Y, 3, 5); g.fillStyle = n > 0.5 ? '#8fb0c8' : '#a9d3e2'; g.fillRect(X, Y, 1, 4); g.fillStyle = '#f0a35a'; g.fillRect(X + (fl ? 1 : -1), Y + 4, 1, 1); } else { g.fillStyle = '#ffffff'; g.fillRect(Math.round(bx) - 1, Math.round(by), 2, 1); g.fillStyle = '#e2453c'; g.fillRect(Math.round(bx) - 1, Math.round(by) - 1, 2, 1); } } });
      }
    }
    // ---------------------------------------------------------------- staged: each thing being used, for the shop
    // who: looks to dress them in (you first). returns { at: [x, y] to look at, h: how much of it to show, tw, cast, tick(t) }
    function stage(id, who) {
      const mk = (i, x, y, task, is) => E.actor(who[i % who.length], x, y, { task, is }), spin = (a, dt) => { a.anim += dt; };
      const seat = (i, k, task) => { const b = BENCH.find((q) => q.k === k); return mk(i, b.x, b.y, { yaw: b.yaw, ...task }, { seatYaw: b.yaw, lit: k }); };
      const dock = (i, k, task, is) => { const q = SEAT[k], K = WORLD.scaleAt(q.y); return mk(i, q.x, q.y, { pose: 'sit', yaw: k ? 165 : -165, ...task }, { dip: { clip: Math.round(q.y) - 1, y: Math.round(q.y + 15 * K) }, lit: 'dockend', ...is }); };
      const soak = (i, k) => { const q = k ? O.tub1 : O.tub0; return mk(i, q.x, q.y, { pose: k ? 'soakr' : 'soak', yaw: k ? -16 : 16, face: k ? 'blink' : 'happy' }, { dip: soaking(), lit: 'tub' + k }); };
      const T = {
        yard: () => { const run = mk(1, 700, 186, { pose: 'run', yaw: 78 }), wave = mk(2, 604, 172, { pose: 'wave', face: 'laugh', yaw: 10 }); return { at: [720, 118], h: 164, pan: 1, tw: 0, cast: [dock(0, 0), run, wave, mk(3, 826, 184, { pose: 'floor', face: 'blink', yaw: -12 })], tick: (t) => { const u = (t * 0.16) % 2, d = u < 1; run.x = 690 + (d ? u : 2 - u) * 166; run.task.yaw = d ? 78 : -78; run.yaw = run.task.yaw; } }; },
        disc: () => { const a = mk(0, 668, 180, { pose: 'throw', yaw: 62 }), b = mk(1, 768, 178, { pose: 'catch', yaw: -58 }), P = 2.3; return { at: [718, 146], h: 124, tw: 0, cast: [a, b], tick: (t) => { const u = t % (P * 2), back = u > P, v = u % P, [p, q] = back ? [b, a] : [a, b], d = back ? -1 : 1; const at = v < 0.45 ? 0 : v < 0.6 ? 1 : v < 1.1 ? 2 : null; Object.assign(p.task, at === null ? { pose: 'idle', at: null, yaw: d * 40 } : { pose: 'throw', at, yaw: d * 62 }); Object.assign(q.task, { pose: 'catch', at: v > 1.55 ? 1 : 0, yaw: -d * 58, face: v > 1.55 ? 'laugh' : 'normal' }); p.yaw = p.task.yaw; q.yaw = q.task.yaw; return { disc: v > 0.6 && v < 1.55 ? { x0: p.x + d * 13, y0: p.y, z0: 33, x1: q.x - d * 10, y1: q.y, z1: 32, t0: t - (v - 0.6), dur: 0.95, up: 13, bend: 3 } : null }; } }; },
        rods: () => { const a = dock(0, 0, { pose: 'fish', at: 0, yaw: -146 }), b = dock(1, 1, {}); a.bob = { x: SEAT[0].x - 20, y: 73, t: 0 }; return { at: [738, 92], h: 112, tw: 0.12, cast: [a, b], tick: (t) => { const v = t % 7; a.task.at = v > 4.4 && v < 5.4 ? 1 : 0; a.task.face = v > 5.4 ? 'laugh' : 'normal'; a.bob.fish = v > 5.4 ? t - (v - 5.4) : 0; } }; },
        hoop: () => { const a = mk(0, RIM[0] + 4, 176, { pose: 'shoot', yaw: 176 }), b = mk(1, RIM[0] + 44, 184, { pose: 'clap', yaw: -40, face: 'happy' }), P = 3.1; return { at: [RIM[0] + 12, 97], h: 182, tw: 0, cast: [a, b], tick: (t) => { const v = t % P; Object.assign(a.task, v < 0.7 ? { pose: 'shoot', at: 0 } : v < 0.95 ? { pose: 'shoot', at: 1 } : v < 1.5 ? { pose: 'shoot', at: 2 } : { pose: 'idle', at: null }); return { ball: v > 0.95 ? { by: 0, x0: a.x, y0: a.y - 55, s0: a.y, t0: t - (v - 0.95), hit: true, side: 1 } : null }; } }; },
        grill: () => ({ at: [584, 118], h: 128, tw: 0.3, cast: [mk(0, GRILL[0], GRILL[1], { pose: 'flip', yaw: 140, face: 'happy' }), mk(1, 626, 164, { kind: 'eat', base: 'idle', yaw: -20 }, { food: 'burger' })], tick: () => ({ grillT: 1e9 }) }),
        fire: () => ({ at: [700, 112], h: 136, tw: 1, cast: [seat(0, 'fireR', { pose: 'roast' }), seat(1, 'fireL', { pose: 'guitar', face: 'happy' }), seat(2, 'fireB0', { pose: 'sit', face: 'happy' })], tick: () => ({ fireT: 1e9 }) }),
        scope: () => ({ at: [655, 110], h: 150, tw: 1, cast: [mk(0, SCOPE[0], SCOPE[1], { pose: 'peer', yaw: 146 }), mk(1, 602, 176, { pose: 'idle', yaw: 150 })], tick: () => ({}) }),
        tub: () => ({ at: [622, 106], h: 124, tw: 0.42, cast: [soak(0, 0), soak(1, 1)], tick: () => ({}) }),
        arcade: () => ({ at: [-174, 104], h: 124, tw: 0, cast: [mk(0, -170, 132, { pose: 'play', yaw: 176 }), mk(1, -138, 172, { pose: 'cheer', yaw: -40, face: 'laugh' })], tick: (t) => ({ arcadeT0: t - (t % 24) }) }),
        record: () => ({ at: [-204, 128], h: 144, tw: 0.6, cast: [mk(0, -242, 176, { pose: 'dance', face: 'laugh', yaw: 12 }), mk(1, -194, 184, { pose: 'dance', face: 'laugh', yaw: -14 }), mk(2, -152, 174, { pose: 'dance', face: 'happy', yaw: -20 })], tick: () => ({ musicT: 1e9 }) }),
      }, q = (T[id] || T.yard)();
      let last = 0; const go = q.tick; q.tick = (t) => { const dt = Math.max(0, Math.min(0.2, t - last)); last = t; q.cast.forEach((a) => spin(a, dt)); return go(t) || {}; }; return q;
    }
    return { DO, AT, DOCKS, FOR, stage, NEEDS, show, update, toys, start, byFire, sitOn, free, groups, race, frisbee, kinds: ['frisbee', 'race', 'hoops', 'grill', 'fire', 'tub', 'fish', 'cannonball', 'scope', 'arcade', 'record', 'fireworks'] };
  }
  return { create, BENCH, DOCKS };
})();
if (typeof module !== 'undefined') module.exports = OUTINGS;
