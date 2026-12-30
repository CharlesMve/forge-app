/* Kitkat's life in the clubhouse. What he does is written as little scripts (generators) made of a few moves: walk
   somewhere, play an animation, jump up, jump down. A script can only move him through those, so he always walks,
   climbs and lies down for real: he never just appears somewhere. When something happens (a PR, a hand, lights out)
   the move he's in finishes first, then the next script starts from wherever and however he is. */
const CATLIFE = (() => {
  const CFG = { cat: 1 };
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const R = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const angDiff = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
  const FR = CAT.FRAMES;
  const DEPTH = 0.72;                    // a step into the room covers this much less screen than a step across it
  const CURL_YAW = -75;                  // the way he lies when he's curled up: face toward us

  // env: { S, agents, claims, SPOTS, LY, LANE, FLOOR_MAX, WORLD, detour, burst, timer, focus }
  function create(env) {
    const { S, agents, claims, SPOTS, LY, LANE, FLOOR_MAX, WORLD } = env;
    const cat = {
      id: 'kitkat', name: 'Kitkat', cfg: CFG, color: '#f0994a', isCat: true,
      x: 140, y: 188, z: 0,              // where he is on the floor plan, and how far above it he's drawn
      surf: 'floor', yaw: 40, yawT: 40, turn: 420,
      anim: 'idle', fps: 7, rev: false, t: 0, face: 'normal', faceT: null,
      pos: 'stand', gait: null, dist: 0, lock: false, air: false, soon: null, holder: null, scene: null,
      status: 'Exploring', emote: null, bubble: null, loved: 0, script: null, next: null, wait: null, blink: 2,
    };
    // places he can get up on: where he's drawn, which row he counts as being on, the light there
    const top = (p, sortY) => ({ x: p[0], dy: p[1], sortY });
    const SURF = {
      seat: { ...top(LY.catseat, LY.catseat[1] + 9), light: 'catseat', from: [LY.catseat[0] - 3, 132], name: 'the window seat' },
      bed0: { ...top(LY.bedfoot[0], LY.beds[0].sortY + 0.3), light: 'bedfoot0', from: [LY.bedfoot[0][0] - 3, LANE + 4], name: 'the bed' },
      bed1: { ...top(LY.bedfoot[1], LY.beds[1].sortY + 0.3), light: 'bedfoot1', from: [LY.bedfoot[1][0] - 1, LANE + 4], name: 'the bed' },
      table: { ...top(LY.table.top[0], LY.table.sortY + 0.3), light: LY.table.probe, from: [LY.table.x0 - 7, 141], name: 'the coffee table' },
      box: { x: LY.box.x + 1, dy: LY.box.topY + 1, sortY: LY.box.sortY + 0.2, light: LY.box.probe, from: [LY.box.x0 - 13, LY.box.y1 - 1], name: 'the jump box', side: 'box' },
      tread: { x: SPOTS.tread.x, dy: SPOTS.tread.y, sortY: SPOTS.tread.y, light: null, from: [SPOTS.tread.x - 4, 152], name: 'the treadmill', side: 'tread' },
      lap0: { x: SPOTS.couch[0].x, dy: SPOTS.couch[0].y - 11, sortY: SPOTS.couch[0].y + 0.3, light: 'couch0', from: [464, 127], name: 'a lap' },
      lap1: { x: SPOTS.couch[1].x, dy: SPOTS.couch[1].y - 11, sortY: SPOTS.couch[1].y + 0.3, light: 'couch1', from: [464, 127], name: 'a lap' },
      couch0: { ...top(LY.couchtop[0], SPOTS.couch[0].y), light: 'couch0', from: [LY.couchtop[0][0] - 9, 127], name: 'the couch', side: 'couch0' },
      // a beanbag is a cat bed with extra steps; and the middle sleeping bag in the tent
      bean: { x: -211, dy: 133, sortY: LY.bean.y + 0.4, light: 'bean', from: [-211, 156], name: 'the beanbag', side: 'bean' },
      tent: { x: 842, dy: 133, sortY: LY.beds[7].sortY + 0.3, light: 'tent1', from: [844, 160], name: 'the tent' },
      couch1: { ...top(LY.couchtop[1], SPOTS.couch[1].y), light: 'couch1', from: [LY.couchtop[0][0] - 9, 127], name: 'the couch', side: 'couch1' },
    };
    const night = () => S.night > 0.5;
    // someone's futon is out on the bedroom rug: he hops down (and up) beside it, not onto their face
    const bagOut = () => env.blocked(-82, 140);
    const seatFrom = () => (bagOut() ? [-58, 134] : SURF.seat.from);
    const lie = (a, b) => { const x = R(a, b); return env.blocked(x, LANE + 8) ? -47 : x; };
    const here = (a) => a && agents.includes(a);
    const mood = (type, dur = 1.6) => { cat.emote = { type, until: S.t + dur, born: S.t }; };
    const set = (anim, o = {}) => { cat.anim = anim; cat.fps = o.fps || 7; cat.rev = false; cat.t = 0; cat.gait = null; cat.face = o.face || 'normal'; };
    const near = (x, y) => Math.hypot(cat.x - x, (cat.y - y) / DEPTH);
    const headTo = (dx, dy) => (Math.atan2(dx, dy / DEPTH) * 180) / Math.PI;

    // ---------------------------------------------------------------- moves (each yields a test for "done yet?")
    const secs = (n) => { const end = S.t + n; return () => S.t >= end; };
    // play an animation once, start to end (or backwards); it can't be cut short
    function* shot(anim, fps = 10, face = 'normal', rev = false) {
      const n = FR[anim]; set(anim, { fps, face }); cat.rev = rev; cat.lock = true;
      yield () => cat.t >= n / fps - 1e-6;
      cat.lock = false;
    }
    function* hold(anim, n, o = {}) { set(anim, o); yield secs(n); }
    function* face2(yaw) { cat.yawT = yaw; yield () => Math.abs(angDiff(cat.yaw, yaw)) < 4; }
    // back on his feet, from whatever he's doing
    function* stand() {
      const p = cat.pos;
      if (p === 'sit') { cat.pos = 'stand'; yield* shot('sitdown', 13, 'normal', true); }
      else if (p === 'loaf') { cat.pos = 'stand'; yield* shot('liedown', 11, 'normal', true); }
      else if (p === 'belly') { cat.pos = 'stand'; yield* shot('flop', 14, 'normal', true); }
      else if (p === 'curl') { cat.pos = 'stand'; yield* shot('curl', 9, 'half', true); cat.yawT = cat.yaw; }
    }
    function* sit(face = 'normal') { if (cat.pos === 'sit') return; yield* stand(); yield* shot('sitdown', 12, face); cat.pos = 'sit'; set('sit', { fps: 5, face }); }
    function* loaf() { if (cat.pos === 'loaf') return; yield* stand(); yield* shot('liedown', 9, 'half'); cat.pos = 'loaf'; set('loaf', { fps: 5, face: 'half' }); }
    // walk along the floor, round whatever's in the way
    function* walkTo(x, y, o = {}) {
      yield* stand();
      if (cat.surf !== 'floor') yield* down();
      const run = o.gait === 'run', anim = run ? 'run' : o.gait || 'walk', v = o.speed || (run ? 58 : anim === 'rub' ? 9 : anim === 'strut' ? 17 : 15);
      // round the furniture and round people's feet (never through whoever's standing there)
      const mate = () => o.mate || cat.mate || (cat.scene && cat.scene.a) || null;
      let pts = env.catWay(cat.x, cat.y, x, y, mate()), again = 0, moved = false;
      while (pts.length) {
        const [px, py] = pts[0], d0 = near(px, py); if (d0 < 0.8) { pts.shift(); continue; }
        cat.yawT = headTo(px - cat.x, py - cat.y);
        // a sharp turn: turn on the spot first
        if (Math.abs(angDiff(cat.yaw, cat.yawT)) > 100 && !run) { if (cat.anim !== anim) set(anim, { face: o.face }); cat.gait = { v: 0, anim }; cat.turn = 300; yield () => Math.abs(angDiff(cat.yaw, cat.yawT)) < 60; cat.turn = 420; }
        if (cat.anim !== anim) set(anim, { face: o.face }); cat.face = o.face || 'normal';
        cat.gait = { v, anim, x: px, y: py }; let bump = false; moved = true;
        yield (dt) => {
          if (o.until && o.until()) return true;
          const dx = px - cat.x, dy = (py - cat.y) / DEPTH, d = Math.hypot(dx, dy), go = v * dt * clamp(1.15 - Math.abs(angDiff(cat.yaw, cat.yawT)) / 110, 0.25, 1);
          const nx = d <= go ? px : cat.x + (dx / d) * go, ny = d <= go ? py : cat.y + ((dy / d) * go) * DEPTH;
          if (again < 9 && env.catHits(cat.x, cat.y, nx, ny, mate())) { bump = true; return true; }
          cat.dist += Math.min(d, go); cat.x = nx; cat.y = ny; if (d <= go) return true;
          cat.yawT = headTo(px - cat.x, py - cat.y);
          return false;
        };
        if (o.until && o.until()) break;
        if (bump) { again++; set('idle', { fps: 6, face: o.face }); yield secs(again > 4 ? 0.7 : 0.3); pts = env.catWay(cat.x, cat.y, x, y, mate()); } else pts.shift();
      }
      // (nowhere nearer to go: wait a moment, rather than ask again and again)
      if (!moved) { set('idle', { fps: 6, face: o.face }); yield secs(near(x, y) > 1 ? 0.4 : 0.12); }
      set('idle', { fps: 6, face: o.face });
    }
    // up onto something: look, crouch, wiggle, spring, land
    function* jumpUp(key, o = {}) {
      const s = SURF[key], fr = key === 'seat' ? seatFrom() : s.from, hop = o.hop && cat.surf !== 'floor';
      if (hop) { yield* stand(); const was = SURF[cat.surf]; if (was && was.side && claims[was.side] === cat.id) delete claims[was.side]; } else yield* walkTo(fr[0], fr[1]);
      const fx = cat.x, fy = cat.y - cat.z, yaw = headTo(s.x - fx, s.dy - fy + 0.001);
      yield* face2(yaw); cat.pos = 'stand';
      const y00 = cat.y; yield* shot('crouch', 12); yield* hold('wiggle', hop ? 0.3 : 0.55, { fps: 9 });
      cat.air = true; cat.lock = true; set('jump', { fps: 13 });
      const T = FR.jump / 13, rise = fy - s.dy;
      yield () => {
        const u = clamp(cat.t / T, 0, 1), e = u < 0.14 ? 0 : (u - 0.14) / 0.86;
        cat.x = fx + (s.x - fx) * e; cat.y = Math.max(y00, y00 + (s.sortY - y00) * e);
        const drawn = fy - rise * (rise > 0 ? 1 - Math.pow(1 - e, 1.7) : e * e) - Math.sin(e * Math.PI) * 7;    // up fast, over the edge, settle
        cat.z = cat.y - drawn; return u >= 1;
      };
      cat.x = s.x; cat.y = s.sortY; cat.z = s.sortY - s.dy; cat.surf = key; if (s.side) claims[s.side] = claims[s.side] || cat.id; cat.air = false; cat.lock = false;
      yield* shot('land', 12);
    }
    // and down again, onto the open floor in front
    function* down() {
      yield* stand();
      const s = SURF[cat.surf]; if (!s) return;
      if (s.side && claims[s.side] === cat.id) delete claims[s.side];
      const fr = cat.surf === 'seat' ? seatFrom() : s.from;
      const tx = fr[0] + (cat.surf === 'seat' ? 2 : 0), ty = fr[1] + (cat.surf === 'seat' ? 3 : 0), x0 = cat.x, dy0 = cat.y - cat.z, y0 = cat.y;
      yield* face2(headTo(tx - x0, ty - dy0));
      yield* shot('crouch', 13);
      cat.air = true; cat.lock = true; set('drop', { fps: 13 });
      const T = FR.drop / 13;
      yield () => {
        const u = clamp(cat.t / T, 0, 1);
        cat.x = x0 + (tx - x0) * u; cat.y = y0 + (ty - y0) * u;
        const drawn = dy0 + (ty - dy0) * u * u - Math.sin(u * Math.PI) * 5; cat.z = cat.y - drawn; return u >= 1;
      };
      cat.x = tx; cat.y = ty; cat.z = 0; cat.surf = 'floor'; cat.air = false; cat.lock = false;
      yield* shot('land', 13);
    }
    // round and round his spot, a bit of kneading, then down into a curl, nose to tail (all of it drawn frame by
    // frame: see SETTLING DOWN in cat.js). It starts from facing the back wall, which is how he lands up there.
    const settleKind = (long) => { cat.settling = long ? 'settle' : 'settle1'; return cat.settling; };
    function* curlUp() {
      yield* stand();
      const kind = cat.settling || settleKind(cat.surf === 'seat' && (night() || Math.random() < 0.6)); cat.settling = null;
      if (Math.abs(angDiff(cat.yaw, 180)) > 4) { set('walk', { face: 'half' }); cat.gait = { v: 0, anim: 'walk' }; cat.turn = 220; cat.yawT = 180; yield () => Math.abs(angDiff(cat.yaw, 180)) < 4; cat.turn = 420; }
      cat.yaw = cat.yawT = 180;
      set(kind, { fps: CAT.SETTLE_FPS, face: 'half' }); let done = false;
      try { yield () => cat.t >= FR[kind] / CAT.SETTLE_FPS - 1e-6; done = true; } finally {
        if (!done) { const q = CAT.ANIM[kind][1](Math.min(FR[kind] - 1, Math.floor(cat.t * CAT.SETTLE_FPS))), off = CAT.offset(kind, Math.floor(cat.t * CAT.SETTLE_FPS)); if (q.hipY > -4.6) { cat.pos = 'curl'; cat.yaw = cat.yawT = CURL_YAW; } else { cat.pos = 'stand'; cat.yaw = cat.yawT = angDiff(0, q.yaw); if (cat.surf === 'floor') { cat.x += off[0]; cat.y += off[1]; } } set(cat.pos === 'curl' ? 'sleep' : 'idle', { fps: 4, face: 'half' }); }
      }
      cat.soon = null; cat.firm = false; cat.yaw = cat.yawT = CURL_YAW; cat.pos = 'curl'; set('sleep', { fps: 3.2, face: 'sleep' });
    }
    function* sleepFor(n) {
      const end = S.t + n;
      while (S.t < end) {
        set('sleep', { fps: 3.2, face: 'sleep' }); yield secs(Math.min(R(6, 13), end - S.t + 0.01));
        if (S.t < end && Math.random() < 0.6) yield* hold('twitch', 0.9, { fps: 5, face: 'sleep' });
      }
    }
    function* wakeUp(yawn = true) {
      if (cat.pos !== 'curl') return;
      yield* shot('peek', 7, 'half'); yield* hold('peek', 0.01); cat.anim = 'peek'; cat.t = 99; cat.face = 'half'; yield secs(0.7);
      if (yawn) { cat.face = 'yawn'; yield secs(0.8); cat.face = 'half'; yield secs(0.3); }
      yield* shot('peek', 9, 'half', true); yield* stand();
      yield* shot('stretch', 8, 'happy');
    }

    // ---------------------------------------------------------------- things he does
    // straight to bed, and the long version of getting comfortable
    function* bedtime() { cat.firm = true; try { if (cat.pos === 'curl') yield* wakeUp(false); cat.status = 'Off to his window seat'; cat.soon = { pose: settleKind(true), surf: 'seat' }; if (cat.surf !== 'seat' && near(...SURF.seat.from) > 60) yield* walkTo(...seatFrom(), { gait: 'run' }); yield* nap(R(30, 50), true); } finally { cat.firm = false; } }
    function* nap(n = R(28, 55), long = false) {
      cat.status = 'Off to his window seat';
      // the pictures of him settling get drawn on the way there, so it plays without a hitch
      if (cat.pos !== 'curl') cat.soon = { pose: settleKind(long || night() || Math.random() < 0.6), surf: 'seat' };
      if (cat.surf !== 'seat') yield* jumpUp('seat');
      if (cat.pos !== 'curl') yield* curlUp();
      cat.status = cat.bedStatus = night() ? 'Asleep on the window seat' : 'Napping on the window seat';
      yield* sleepFor(n);
      if (!night()) { cat.status = 'Waking up'; yield* wakeUp(); }
    }
    // a nap somewhere that isn't his window seat
    function* outNap(key) {
      const s = SURF[key]; if (s.side && claims[s.side]) return; cat.status = `Off to ${s.name}`; cat.soon = { pose: settleKind(false), surf: key };
      yield* jumpUp(key); if (s.side && claims[s.side] !== cat.id) { yield* down(); return; } yield* curlUp(); cat.status = `Napping ${key === 'tent' ? 'in' : 'on'} ${s.name}`; yield* sleepFor(R(24, 50)); if (!night()) { yield* wakeUp(); yield* down(); }
    }
    // a butterfly. He never gets it. (Once in a while, it gets him)
    function* butterfly() {
      cat.status = 'Off to the yard'; let p = [R(716, 806), R(LANE + 14, 188)]; for (let k = 0; k < 12 && env.blocked(p[0], p[1]); k++) p = [R(716, 806), R(LANE + 14, 188)];
      if (env.blocked(p[0], p[1])) return; yield* walkTo(p[0], p[1], { gait: near(p[0], p[1]) > 260 ? 'run' : 'walk' }); if (night()) return;
      const B = (S.bf = { x: cat.x + rnd([-26, 26]), y: cat.y, z: 30, c: Math.floor(R(0, 4)) });
      const drift = (x, y, z, n) => { const x0 = B.x, y0 = B.y, z0 = B.z; let t = 0; return (dt) => { t += dt; const u = clamp(t / n, 0, 1), e = u * u * (3 - 2 * u); B.x = x0 + (x - x0) * e + Math.sin(S.t * 5) * 0.5; B.y = y0 + (y - y0) * e; B.z = z0 + (z - z0) * e + Math.sin(S.t * 8) * 0.8; return u >= 1; }; };
      try {
        cat.status = 'WHAT is that'; mood('!', 1.1); yield* face2(clamp(headTo(B.x - cat.x, 2), -78, 78)); cat.face = 'wide'; yield drift(B.x, B.y, 21, 1.1);
        for (let k = 0, n = 2 + Math.floor(R(0, 3)); k < n && !night(); k++) {
          cat.status = 'Hunting a butterfly'; yield* face2(clamp(headTo(B.x - cat.x, B.y - cat.y + 1), -84, 84)); yield* shot('crouch', 14, 'wide'); set('wiggle', { fps: 11, face: 'wide' }); yield drift(B.x + R(-5, 5), B.y, 17, R(0.5, 1));
          // up he goes, and off it flutters
          const sd = Math.sign(B.x - cat.x) || 1, fx = cat.x, fy = cat.y; let tx = B.x - sd * 7; if (env.blocked(tx, B.y)) tx = fx; let t = 0; cat.yaw = cat.yawT = sd * 80; cat.lock = true; cat.air = true; set('jump', { fps: 13, face: 'wide' }); const T = FR.jump / 13, bx = B.x, away = drift(clamp(bx + rnd([-1, 1]) * R(26, 52), 690, 866), clamp(B.y + R(-9, 9), LANE + 8, 192), R(24, 34), T * 1.5); let gone = false;
          yield (dt) => { t += dt; const u = clamp(t / T, 0, 1); cat.x = fx + (tx - fx) * u; cat.y = fy + (B.y - fy) * u * 0.6; cat.z = Math.sin(u * Math.PI) * 17; if (u > 0.36) gone = away(dt); return u >= 1; };
          cat.z = 0; cat.air = false; cat.lock = false; yield* shot('land', 14, 'wide'); if (!gone) yield away;
          if (k < n - 1) { yield* walkTo(B.x - (Math.sign(B.x - cat.x) || 1) * 22, clamp(B.y, LANE + 5, FLOOR_MAX - 3), { gait: 'run', face: 'wide' }); if (near(B.x, B.y) > 90) break; }
        }
        // it comes and sits on his nose
        if (!night() && Math.random() < 0.6) { cat.status = 'Not moving a muscle'; yield* face2(0); yield* sit('wide'); set('sit', { fps: 5, face: 'wide' }); yield drift(cat.x + 1, cat.y + 0.6, 17, 1.6); B.on = true; yield* hold('sit', 2.8, { fps: 5, face: 'wide' }); B.on = false; hearts(); set('sit', { fps: 5, face: 'happy' }); }
        else { yield* sit(); mood('?', 1.4); }
        yield drift(B.x + rnd([-1, 1]) * 70, B.y, 92, 2.2);
      } finally { S.bf = null; }
      cat.status = 'Having a wash'; yield* hold('groom', 4, { fps: 9, face: 'lick' });
    }
    // off to the end of the dock, to look at the ducks
    function* ducks() {
      if (claims.dock0 || claims.dock1 || claims.lake) return; cat.status = 'Off to the dock'; yield* walkTo(748, 117); if (claims.dock0 || claims.dock1 || claims.lake) return;
      { const [p, q] = env.WORLD.DOCK.at(90); yield* walkTo((p + q) / 2 + 3, 90); } yield* face2(168); yield* sit(); cat.status = 'Watching the ducks'; mew('want'); const end = S.t + R(14, 28);
      while (S.t < end && !claims.lake) { yield* hold(rnd(['sit', 'sit', 'look']), R(2.5, 5), { fps: 4, face: 'wide' }); if (Math.random() < 0.2) mew('want'); }
      yield* walkTo(748, LANE + 2);
    }
    // the warm side of the fire
    function* fireside() { cat.status = 'Off to the fire'; const x = R(684, 716); if (env.blocked(x, LANE)) return; yield* walkTo(x, LANE - 5); yield* face2(rnd([-30, 30])); yield* loaf(); cat.status = 'Warm by the fire'; yield* hold('loaf', R(16, 32), { fps: 5, face: 'half' }); cat.face = 'happy'; yield secs(R(3, 7)); }
    function* wander() {
      cat.status = 'Exploring';
      for (let k = 0, n = 1 + Math.floor(R(0, 3)); k < n; k++) {
        const [x, y] = openSpot(); yield* walkTo(x, y, { gait: Math.random() < 0.3 ? 'strut' : 'walk' });
        if (Math.random() < 0.5) { cat.status = 'Looking around'; yield* face2(R(-50, 50)); yield* sit(); yield* hold('look', 3.2, { fps: 2.6 }); } else yield* hold('idle', R(0.8, 2), { fps: 6 });
        cat.status = 'Exploring';
      }
    }
    function* wash() {
      // (not in the way in to the couch)
      if (cat.surf === 'floor' && cat.x > 450 && cat.y < 146) yield* walkTo(R(418, 446), LANE + R(4, 22));
      cat.status = 'Having a wash'; yield* face2(R(-40, 40)); yield* sit(); yield* hold('groom', R(4.5, 8), { fps: 9, face: 'lick' });
      if (Math.random() < 0.4) yield* hold('scratch', 1.6, { fps: 14, face: 'happy' });
      yield* hold('sit', R(1, 3), { fps: 5 });
    }
    function* sunbathe() {
      cat.status = 'Lying in the sun'; yield* walkTo(lie(-96, -68), R(LANE + 6, LANE + 18)); yield* face2(rnd([-60, 55])); yield* loaf(); yield* hold('loaf', R(8, 16), { fps: 5, face: 'half' });
      cat.face = 'happy'; yield secs(R(3, 7));
    }
    function* stretchy() { cat.status = 'Stretching'; yield* stand(); yield* face2(rnd([70, -70, 55, -55])); yield* shot('stretch', 8, 'happy'); }
    function* zoomies() {
      cat.status = 'Zoomies'; mood('!', 0.8); yield* stand(); yield* hold('wiggle', 0.7, { fps: 9, face: 'wide' });
      for (let k = 0; k < 3; k++) { const y = R(LANE + 8, FLOOR_MAX - 4), [lo, hi] = WORLD.floorX(y, 26); yield* walkTo(clamp(cat.x + (k % 2 ? -1 : 1) * R(90, 170), lo, hi), y, { gait: 'run', face: 'wide' }); }
      yield* sit(); yield* hold('sit', 1.6, { fps: 5 });
    }
    function* snack() {
      cat.status = 'Checking his bowl'; const B = SPOTS.bowl, W2 = SPOTS.bowlW, w = Math.random() < 0.3, p = w ? W2 : B;
      yield* walkTo(p.x - 9, LANE + 3); yield* walkTo(p.x - 7.5, p.y + 1); yield* face2(82);
      cat.status = w ? 'Having a drink' : 'Eating'; yield* hold('eat', R(4, 7), { fps: 7, face: w ? 'lick' : 'happy' });
      yield* walkTo(p.x - 7, LANE + 5); yield* sit(); yield* hold('groom', 2.6, { fps: 9, face: 'lick' });
    }
    // up to someone: a lap round their shins, then sit and look up at them
    const busyFeet = (a) => a.task && ['rope', 'box', 'dance', 'sweep', 'run'].includes(a.task.pose);
    const still = (a) => here(a) && !busyFeet(a) && !a.keep && a.state !== 'walk' && a.state !== 'sleep' && !a.training && a.y >= LANE - 1;
    function* visit(a) {
      cat.mate = a;
      cat.status = `Going to see ${a.id === 'you' ? 'you' : a.name}`;
      const side = cat.x < a.x ? -1 : 1, off = 13;
      yield* walkTo(a.x + side * off, clamp(a.y + 2, LANE, FLOOR_MAX), { gait: 'strut', until: () => !still(a) });
      if (!still(a)) return;
      cat.status = `Saying hi to ${a.id === 'you' ? 'you' : a.name}`;
      const y = clamp(a.y + 3, LANE, FLOOR_MAX);
      yield* walkTo(a.x + side * 8, y, { gait: 'rub', face: 'happy' });
      if (still(a) && !a.emote) a.emote = { type: 'heart', until: S.t + 1.6, born: S.t };
      yield* walkTo(a.x - side * 11, y, { gait: 'rub', face: 'happy', until: () => !still(a) });
      if (still(a) && Math.random() < 0.6) yield* walkTo(a.x + side * 11, y, { gait: 'rub', face: 'happy', until: () => !still(a) });
      if (!still(a)) return;
      yield* face2(cat.x < a.x ? 42 : -42); yield* sit(); yield* shot('tilt', 9); set('tilt', { fps: 1 }); cat.t = 99; yield secs(1.2);
      mew('want'); yield* hold('sit', 1.2, { fps: 5 });
      if (still(a) && F.free(a) && Math.random() < 0.7) { yield* petScene(a); return; }
      yield* hold('sit', R(1, 3), { fps: 5 });
    }
    // trails after someone who's on the move, sits down when they stop
    function* tail(a) {
      cat.status = `Following ${a.id === 'you' ? 'you' : a.name}`;
      const end = S.t + 16;
      while (here(a) && S.t < end && a.state !== 'sleep' && !a.training) {
        const dir = a.state === 'walk' ? -(a.facing || 1) : cat.x < a.x ? -1 : 1, y = clamp(a.y + 3, LANE + 2, FLOOR_MAX), [lo, hi] = WORLD.floorX(y, 12), x = clamp(a.x + dir * 19, lo, hi);
        if (near(x, y) > 9) { const t0 = S.t; yield* walkTo(x, y, { gait: near(x, y) > 60 ? 'run' : 'strut', speed: near(x, y) > 60 ? 58 : 30, until: () => S.t - t0 > 0.7 }); }
        else if (a.state !== 'walk') { yield* face2(cat.x < a.x ? 45 : -45); yield* sit(); yield* hold('sit', 2.4, { fps: 5 }); return; }
        else yield* hold('idle', 0.3, { fps: 6 });
      }
    }
    const onCouch = (a) => a.claim && a.claim.startsWith('couch') && a.state !== 'walk' && a.y < LANE - 5;
    function* couch(a) {
      const other = a.claim === 'couch0' ? 'couch1' : 'couch0';
      const taken = claims[other] || agents.some((o) => o !== a && Math.hypot(o.x - SPOTS.couch[+other.slice(5)].x, o.y - SPOTS.couch[+other.slice(5)].y) < 10);
      cat.status = `Joining ${a.id === 'you' ? 'you' : a.name} on the couch`;
      if (taken) { yield* walkTo(464, 131); cat.status = `Sitting with ${a.id === 'you' ? 'you' : a.name}`; yield* face2(50); yield* sit(); yield* hold('sit', R(4, 7), { fps: 5 }); return; }
      claims[other] = cat.id; yield* jumpUp(other);
      yield* face2(other === 'couch1' ? -50 : 50); yield* loaf(); cat.status = `On the couch with ${a.id === 'you' ? 'you' : a.name}`;
      const end = S.t + R(12, 24); while (S.t < end && here(a) && onCouch(a)) { yield* hold('loaf', 2, { fps: 5, face: Math.random() < 0.5 ? 'happy' : 'half' }); }
      yield* down();
    }
    function* beg(a) {
      cat.status = 'Heard the fridge'; mood('!', 1); yield* walkTo(SPOTS.fridge.x + 15, LANE - 6 > 140 ? LANE + 2 : LANE, { gait: 'run', face: 'wide' });
      yield* face2(-150 + 60); yield* sit(); cat.status = 'Asking nicely'; cat.pos = 'sit';
      const end = S.t + 5; let k = 0; while (S.t < end) { yield* hold('beg', 1.1, { fps: 8, face: k++ % 2 ? 'normal' : 'meow' }); }
      if (here(a) && Math.random() < 0.55) { a.emote = { type: 'heart', until: S.t + 1.5, born: S.t }; mood('heart', 1.4); cat.status = 'Got a bite'; yield* stand(); yield* hold('eat', 2.6, { fps: 8, face: 'happy' }); }
      yield* sit(); yield* hold('groom', 2.4, { fps: 9, face: 'lick' });
    }
    // up in the night: a drink, or over to the foot of someone's bed
    function* nightWalk() {
      cat.status = 'Up for a wander'; yield* wakeUp(); yield* walkTo(lie(-94, -76), LANE + 6);
      const beds = [0, 1].filter((i) => env.BEDS[i].who);
      if (beds.length && Math.random() < 0.75) {
        const i = rnd(beds), a = agents.find((o) => o.id === env.BEDS[i].who); cat.soon = { pose: settleKind(false), surf: 'bed' + i }; yield* jumpUp('bed' + i); yield* curlUp();
        cat.status = cat.bedStatus = `Asleep on ${a && a.id === 'you' ? 'your' : a ? `${a.name}’s` : 'the'} feet`; yield* sleepFor(R(50, 110));
      } else { yield* walkTo(R(20, 330), R(LANE + 8, FLOOR_MAX - 4)); yield* sit(); yield* hold('look', 3, { fps: 2.6 }); if (Math.random() < 0.5) yield* snack(); }
      yield* nap(R(50, 110));
    }
    function* scare(x) {
      const asleep = cat.pos === 'curl' || cat.surf !== 'floor';
      if (asleep) { if (cat.pos === 'curl') { mood('!', 1.2); yield* shot('peek', 14, 'wide'); cat.t = 99; yield secs(1.8); cat.face = 'half'; yield secs(0.8); yield* shot('peek', 8, 'half', true); yield* sleepFor(R(12, 25)); } else { mood('!', 1.2); cat.face = 'wide'; yield secs(1.6); } return; }
      if (Math.random() < 0.4) { yield* hide(); return; }
      yield* stand(); mood('!', 1.3); cat.status = 'What was THAT'; cat.yaw = cat.yawT = x > cat.x ? 60 : -60;
      yield* shot('startle', 15, 'wide'); yield* hold('arch', 0.7, { fps: 9, face: 'wide' });
      const [lo, hi] = WORLD.floorX(LANE + 14, 26), to = clamp(cat.x + (x > cat.x ? -1 : 1) * R(110, 160), lo, hi);
      yield* walkTo(Math.abs(to - cat.x) < 50 ? clamp(cat.x + (x > cat.x ? 1 : -1) * 150, lo, hi) : to, R(LANE + 6, LANE + 22), { gait: 'run', face: 'wide' });
      yield* face2(x > cat.x ? 50 : -50); yield* sit('wide'); cat.face = 'wide'; yield secs(1.6); yield* wash();
    }
    function* petted() {
      const was = cat.pos;
      if (was === 'curl') {
        cat.status = 'Purring'; yield* shot('peek', 9, 'half'); cat.t = 99; cat.face = 'happy'; hearts(); yield secs(2.4); yield* shot('peek', 8, 'half', true);
        cat.status = cat.bedStatus || 'Napping'; yield* sleepFor(R(14, 28)); if (!night()) yield* wakeUp(); return;
      }
      if (was !== 'loaf') { yield* stand(); yield* face2(clamp(angDiff(0, cat.yaw), -30, 30)); yield* sit('happy'); }
      cat.status = 'Purring'; hearts(); yield* hold(was === 'loaf' ? 'loaf' : 'petted', 3.2, { fps: 6, face: 'happy' });
      yield* hold(cat.pos === 'loaf' ? 'loaf' : 'sit', 1.4, { fps: 5, face: 'happy' });
      const you = agents.find((a) => a.id === 'you' && !a.training && a.state !== 'sleep');
      if (cat.pos === 'sit' && you) yield* tail(you);
    }
    function hearts() { for (let i = 0; i < 5; i++) env.timer(i * 0.22, () => S.particles.push({ type: 'heart', x: cat.x + R(-7, 7), y: cat.y - cat.z - 18, vx: R(-4, 4), vy: -13, life: 1.5, age: 0, c: '#f472b6' })); }
    function openSpot(r = 90, far = 0.4, gap = 20) {
      for (let k = 0; k < 20; k++) {
        const y = R(LANE + 5, FLOOR_MAX - 4), [lo, hi] = WORLD.floorX(y, 22), x = Math.random() < far ? R(lo, hi) : clamp(cat.x + R(-r, r), lo, hi);
        if (agents.every((a) => Math.hypot(a.x - x, a.y - y) > gap) && !env.blocked(x, y)) return [x, y];
      }
      return [40, LANE + 26];
    }

    // ---------------------------------------------------------------- him and the people
    // A scene is his script, with a person in it: F.take borrows them (they stop deciding for themselves), F.go / F.pose /
    // F.say move them, F.ok says whether they're still with him (they may get called away: a set, a phone, a flex).
    const F = env.folk, line = (k, o) => env.line(k, o);
    const meow = (text, dur = 1.7) => { cat.bubble = { text, kind: 'cat', until: S.t + dur, born: S.t }; };
    const MEW = { purr: ['prrrr', 'prrr prrr', 'purrrrr'], hi: ['mrrp', 'brrp?', 'mew', 'mrow'], want: ['meow', 'MEOW', 'mrrow?', 'meeeow'], no: ['mrp.', 'mrrrr', 'nyeh'] };
    const mew = (k) => meow(rnd(MEW[k]));
    function* withPerson(a, status, body) {
      if (a.booked) a.booked = false; else if (!F.take(a)) return;
      cat.scene = { a }; if (status) a.status = status;
      try { yield* body(); } finally {
        cat.scene = null; if (!a.booked) F.done(a);
        if (cat.surf === 'arms') { cat.surf = 'floor'; cat.holder = null; cat.y = clamp(a.y + 1, LANE, FLOOR_MAX); cat.z = 0; cat.pos = 'stand'; cat.lock = false; set('idle', { fps: 6 }); }
      }
    }
    // he sits and waits, looking at whoever's coming; they end up right beside him. side: -1 they're on his left
    function* comeHere(a, want = 0, gap = 15) {
      yield* stand(); if (cat.surf !== 'floor') yield* down();
      // (somewhere with room for somebody to get down next to him)
      if (cat.y < LANE + 3 || env.blocked(cat.x, cat.y) || agents.some((o) => o !== a && o.state !== 'walk' && Math.abs(o.x - cat.x) < 34 && Math.abs(o.y - cat.y) < 10)) { const [x, y] = openSpot(64, 0, 36); yield* walkTo(x, y); }
      const [lo, hi] = WORLD.floorX(cat.y, 16); let side = want || (a.x < cat.x ? -1 : 1);
      if (want && (cat.x + side * gap < lo || cat.x + side * gap > hi)) yield* walkTo(clamp(cat.x, lo + gap + 6, hi - gap - 6), cat.y);
      if (!want && (cat.x + side * gap < lo || cat.x + side * gap > hi)) side = -side;
      F.go(a, cat.x + side * gap, cat.y + 1, -side * 60);
      yield* face2(side * 45); yield* sit(); mew('hi'); const t0 = S.t; set('look', { fps: 2.6 });
      yield () => !F.ok(a) || F.there(a) || S.t - t0 > 16;
      if (!F.ok(a) || !F.there(a)) return 0;
      set('sit', { fps: 5 }); return side;
    }
    const nm = (a) => (a.id === 'you' ? 'you' : a.name);
    // a proper pet: down on one knee, a hand down his back; sometimes he flops over, sometimes he gets picked up
    function* petScene(a, kind) {
      cat.status = `${a.id === 'you' ? 'You’re' : `${a.name} is`} coming over`;
      yield* withPerson(a, 'Going to pet Kitkat', function* () {
        // (he flops over with his head to the left: for a belly rub they come to his other end, never kneeling over his face)
        const what = kind || (Math.random() < 0.26 ? 'belly' : Math.random() < 0.36 ? 'cuddle' : 'pet');
        const side = yield* comeHere(a, what === 'belly' ? 1 : 0, what === 'belly' ? 19 : 15); if (!side) return;
        cat.status = `Getting pets from ${nm(a)}`; F.pose(a, 'pet', { face: 'happy', yaw: -side * 60, status: 'Petting Kitkat' }); if (kind || Math.random() < 0.6) F.say(a, line('pet', a)); yield secs(0.5);
        yield* face2(side * 40); set('petted', { fps: 7, face: 'happy' }); hearts(); yield secs(1.2); mew('purr'); yield secs(R(1.4, 2.6));
        if (!F.ok(a)) return;
        if (what === 'belly') {
          yield* stand(); yield* face2(-60); yield* shot('flop', 13, 'happy'); cat.pos = 'belly'; cat.status = 'Belly up. Suspicious.'; F.pose(a, 'rub', { face: 'happy', yaw: -side * 66, status: 'Rubbing Kitkat’s belly' });
          F.say(a, line('belly', a)); set('belly', { fps: 7, face: 'happy' }); yield secs(R(2.4, 3.4)); hearts();
          const trap = Math.random() < 0.6;
          if (trap && F.ok(a)) { set('belly', { fps: 16, face: 'wide' }); mood('!', 1); yield secs(0.45); F.pose(a, 'rub', { face: 'shock', yaw: -side * 66, status: 'It was a trap' }); F.emote(a, 'sweat', 1.6); F.say(a, line('trap', a)); yield secs(1.1); }
          cat.pos = 'stand'; yield* shot('flop', 14, trap ? 'wide' : 'happy', true);
          if (trap) { cat.status = 'No regrets'; yield* sit(); yield* hold('groom', 2.6, { fps: 9, face: 'lick' }); } else yield* shot('stretch', 8, 'happy');
        } else if (what === 'cuddle') {
          yield* stand(); yield secs(0.2); yield* inArms(a, side);
        } else {
          set('petted', { fps: 6, face: 'happy' }); yield secs(R(1.2, 2.4)); if (F.ok(a) && Math.random() < 0.25) { F.say(a, line('petbye', a)); yield secs(1.4); }
        }
      });
      if (here(a) && a.state === 'walk') yield* tail(a); else if (Math.random() < 0.5) yield* stretchy();
    }
    // up into somebody's arms, held a while, and put down again
    function* inArms(a, side) {
      const x0 = cat.x, y0 = cat.y; let t = 0; const up = (u) => { const e = u * u * (3 - 2 * u); cat.x = x0 + (a.x - 1 - x0) * e; cat.y = a.y + 0.3; cat.z = 21 * e + (cat.y - y0) * (1 - e); };
      cat.lock = true; F.pose(a, 'pet', { face: 'happy', yaw: -side * 60, status: 'Picking up Kitkat' }); yield secs(0.35);
      set('held', { fps: 6, face: 'normal' }); cat.yaw = cat.yawT = -75; cat.surf = 'arms'; cat.holder = a; cat.pos = 'held'; F.pose(a, 'hold', { face: 'happy', yaw: 18, status: 'Holding Kitkat' });
      yield (dt) => { t += dt; up(clamp(t / 0.4, 0, 1)); return t >= 0.4; };
      cat.lock = false; cat.status = `In ${a.id === 'you' ? 'your' : `${a.name}’s`} arms`; F.say(a, line('hold', a)); cat.face = 'half';
      yield secs(R(1.6, 2.4)); mew('purr'); cat.face = 'happy'; hearts(); yield secs(R(2.4, 5)); if (Math.random() < 0.5) { cat.face = 'half'; mew('no'); yield secs(0.9); }
      if (!F.ok(a)) return;
      cat.lock = true; const x1 = a.x + side * -13; t = 0; F.pose(a, 'pet', { face: 'happy', yaw: -side * 60, status: 'Putting Kitkat down' });
      yield (dt) => { t += dt; const u = clamp(t / 0.35, 0, 1), e = u * u; cat.x = a.x - 1 + (x1 - a.x + 1) * e; cat.z = 21 * (1 - e); cat.y = a.y - 1 * e; return u >= 1; };
      cat.x = x1; cat.y = a.y - 1; cat.z = 0; cat.surf = 'floor'; cat.holder = null; cat.pos = 'stand'; cat.lock = false; yield* shot('land', 12); yield* shot('stretch', 9, 'happy');
    }
    // somebody's on the couch, so there's a lap
    function* lap(a) {
      const i = a.claim === 'couch0' ? 0 : 1; cat.status = `Eyeing ${a.id === 'you' ? 'your' : `${a.name}’s`} lap`;
      if (near(464, 131) > 70) yield* walkTo(clamp(cat.x, 420, 500) < 464 ? 430 : 480, LANE + 8, { gait: 'run' });
      const key = 'lap' + i; let ok = true, on = false;
      yield* withPerson(a, 'About to have a cat on them', function* () {
        yield* walkTo(464, 131); yield* face2(60); yield* sit(); mew('hi'); yield* hold('sit', 1, { fps: 5 });
        if (!F.ok(a)) return;
        yield* jumpUp(key); if (!F.ok(a) || cat.surf !== key) return;
        on = true; F.pose(a, 'sit', { face: 'shock' }); yield secs(0.5); F.pose(a, 'lappet', { face: 'happy', status: 'Pinned down by a cat' }); F.say(a, line('lap', a));
        yield* face2(-50); yield* loaf(); cat.status = `On ${a.id === 'you' ? 'your' : `${a.name}’s`} lap`; hearts(); mew('purr');
        const end = S.t + R(13, 28); let k = 0;
        while (S.t < end && F.ok(a)) { cat.face = k % 3 ? 'happy' : 'half'; F.pose(a, k % 2 ? 'sit' : 'lappet', { face: 'happy', status: 'Pinned down by a cat' }); yield secs(R(2.4, 4)); if (k === 2) mew('purr'); if (k === 3) F.say(a, line('lapstay', a)); k++; }
        ok = F.ok(a);
        yield* down();
      });
      if (cat.surf !== 'floor') yield* down();
      if (on && !ok) { mew('no'); cat.status = 'Offended'; yield* sit(); yield* hold('sit', 2, { fps: 5 }); }
    }
    // the red dot
    function* laser(a) {
      yield* stand(); if (cat.surf !== 'floor') yield* down();
      yield* withPerson(a, 'Got the laser out', function* () {
        const L = (S.laser = { x: a.x + (cat.x > a.x ? 14 : -14), y: clamp(a.y + 4, LANE + 4, FLOOR_MAX - 2), on: true });
        const aim = () => F.pose(a, 'point', { face: 'laugh', yaw: clamp((L.x - a.x) * 1.4, -78, 78), status: 'Laser time' });
        try {
          aim(); F.say(a, line('laser', a)); cat.status = 'WHAT is that'; mood('!', 1); cat.face = 'wide'; yield* face2(clamp(headTo(L.x - cat.x, L.y - cat.y), -80, 80)); yield secs(0.7);
          for (let k = 0, n = 4 + Math.floor(R(0, 3)); k < n && F.ok(a); k++) {
            // it darts off somewhere new
            const y = R(LANE + 6, FLOOR_MAX - 5), [lo, hi] = WORLD.floorX(y, 26), dir = L.x > hi - 40 ? -1 : L.x < lo + 40 ? 1 : Math.random() < 0.5 ? -1 : 1; let x = clamp(L.x + dir * R(48, 96), Math.max(lo, a.x - 130), Math.min(hi, a.x + 130)); if (env.blocked(x, y)) x = clamp(L.x - dir * 60, lo, hi);
            const x0 = L.x, y0 = L.y; let t = 0; aim();
            yield (dt) => { t += dt; const u = clamp(t / 0.3, 0, 1); L.x = x0 + (x - x0) * u; L.y = y0 + (y - y0) * u; return u >= 1; }; aim();
            yield* face2(clamp(headTo(L.x - cat.x, L.y - cat.y), -88, 88)); yield* shot('crouch', 16, 'wide'); yield* hold('wiggle', R(0.35, 0.7), { fps: 11, face: 'wide' }); cat.status = 'Hunting';
            const sd = Math.sign(L.x - cat.x) || 1; yield* walkTo(L.x - sd * 17, L.y, { gait: 'run', face: 'wide', until: () => !F.ok(a) }); if (!F.ok(a)) break;
            // and the pounce
            cat.yaw = cat.yawT = sd * 80; const fx = cat.x, fy = cat.y; t = 0; cat.lock = true; cat.air = true; set('jump', { fps: 16, face: 'wide' }); const T = FR.jump / 16;
            yield (dt) => { t += dt; const u = clamp(t / T, 0, 1); cat.x = fx + (L.x - sd * 6 - fx) * u; cat.y = fy + (L.y - fy) * u; cat.z = Math.sin(u * Math.PI) * 9; return u >= 1; };
            cat.z = 0; cat.air = false; cat.lock = false; yield* shot('land', 14, 'wide');
          }
          L.on = false; F.pose(a, 'idle', { face: 'laugh' }); cat.status = 'It was RIGHT here'; yield* sit(); mood('?', 1.8); cat.face = 'wide'; yield* hold('look', 2.6, { fps: 4 }); if (F.ok(a)) { F.say(a, line('laserend', a)); yield secs(1.8); }
        } finally { S.laser = null; }
      });
      yield* wash();
    }
    // dinner's served: somebody fills the bowl, he hears it from anywhere
    function* dinner(a) {
      const B = SPOTS.bowl; let ate = false;
      yield* withPerson(a, 'Getting Kitkat’s dinner', function* () {
        F.go(a, B.x + 17, LANE + 1, -58); const t0 = S.t; if (cat.pos === 'stand') yield* sit();
        yield () => !F.ok(a) || F.there(a) || S.t - t0 > 25; if (!F.there(a) || !F.ok(a)) return;
        F.pose(a, 'pet', { face: 'happy', yaw: -58, status: 'Filling the bowl' }); F.say(a, line('dinner', a)); yield secs(0.5);
        mood('!', 1.2); cat.status = 'DINNER'; mew('want'); yield* walkTo(B.x - 9, LANE + 3, { gait: 'run', face: 'wide' }); yield* walkTo(B.x - 7.5, B.y + 1); yield* face2(82);
        // (a step back, so he can eat in peace)
        if (F.ok(a)) F.go(a, B.x + 31, LANE + 1, -45);
        cat.status = 'Eating'; ate = true; yield* hold('eat', 2.6, { fps: 7, face: 'happy' }); if (F.ok(a) && F.there(a)) F.pose(a, 'idle', { face: 'happy', yaw: -45, status: 'Watching him eat' }); if (F.ok(a)) F.say(a, line('dinnerend', a)); yield* hold('eat', 3, { fps: 7, face: 'happy' }); hearts();
      });
      if (ate) { yield* walkTo(B.x - 7, LANE + 5); yield* sit(); yield* hold('groom', 3.2, { fps: 9, face: 'lick' }); yield* nap(); }
    }
    // the coffee table. Not allowed. The mug's on it.
    const M = () => S.mug;
    function* onTable(mug) {
      cat.status = 'Up to something'; if (cat.surf !== 'table') yield* jumpUp('table'); else yield* stand(); cat.status = 'On the coffee table'; yield* face2(-60); yield* sit();
      if (!mug || M().at !== 'table') { yield* hold('look', 3, { fps: 2.6 }); yield* loaf(); cat.status = 'On the coffee table. Not allowed.'; const end = S.t + R(9, 20); let told = false; while (S.t < end) { yield* hold('loaf', 2.4, { fps: 5, face: 'half' }); if (!told) { told = true; env.crowd('table', 90); } } yield* down(); return; }
      cat.status = 'Looking at the mug'; yield* hold('sit', 1.4, { fps: 5 });
      const m = M(), x0 = LY.table.mug[0]; m.x = x0; m.y = LY.table.sortY + 0.1; m.z = m.y - LY.table.mug[1];
      const push = function* (dx) { set('bat', { fps: 12 }); cat.lock = true; yield secs(0.46); m.at = 'edge'; const a0 = m.x; let t = 0; yield (dt) => { t += dt; m.x = a0 + dx * clamp(t / 0.12, 0, 1); return t >= 0.52; }; cat.lock = false; set('sit', { fps: 5 }); };
      yield* push(-2.4); cat.face = 'normal'; yield* hold('look', 2.2, { fps: 3.4 }); env.crowd('mugwarn', 110); yield* face2(20); yield* hold('sit', 1.7, { fps: 5 }); yield* face2(-60);
      yield* push(-3); yield* face2(10); yield* hold('sit', 1.5, { fps: 5, face: 'half' }); yield* face2(-60);
      // and off it goes
      set('bat', { fps: 12 }); cat.lock = true; yield secs(0.46); m.at = 'fall'; const fx = m.x; let v = -18, u = 0; const z0 = m.z; m.r = 0;
      yield (dt) => { u += dt; m.x += v * dt; m.z = z0 - 0.5 * 190 * u * u; m.r = -260 * u; m.y = LY.table.sortY + 3; return m.z <= 0; }; void fx;
      m.z = 0; m.r = -90; m.at = 'floor'; m.t = S.t; env.clink(m.x, m.y); yield secs(0.3); cat.lock = false; set('sit', { fps: 5 });
      env.crowd('mug', 240); cat.status = 'It fell'; yield* face2(0); yield* hold('sit', 1.8, { fps: 5 }); yield* hold('tilt', 0.6, { fps: 9 }); yield* down(); cat.status = 'Leaving the scene'; const [x, y] = openSpot(); yield* walkTo(x, y, { gait: 'strut' }); yield* wash();
    }
    // the jump box: for sitting on
    function* perch() {
      if (claims.box) return; claims.box = cat.id;
      try {
        cat.status = 'Eyeing the jump box'; yield* jumpUp('box'); cat.status = 'On the jump box'; yield* face2(-35); yield* sit(); yield* hold('look', 3, { fps: 2.6 }); if (Math.random() < 0.5) yield* hold('groom', 3, { fps: 9, face: 'lick' });
        yield* loaf(); const end = S.t + R(10, 22); while (S.t < end) yield* hold('loaf', 2.4, { fps: 5, face: Math.random() < 0.5 ? 'half' : 'normal' }); yield* down();
      } finally { if (claims.box === cat.id) delete claims.box; }
    }
    // the treadmill, at his own pace
    function* cardio() {
      if (claims.tread) return; claims.tread = cat.id;
      try {
        cat.status = 'Checking out the treadmill'; yield* jumpUp('tread'); yield* face2(165); cat.status = 'Doing cardio'; S.catTread = true; set('walk', {}); cat.gait = { v: 0, anim: 'walk' };
        const end = S.t + R(9, 15); let told = false; yield (dt) => { cat.dist += 16 * dt; if (!told && S.t > end - 7) { told = true; env.crowd('cardio', 130); } return S.t >= end; };
        S.catTread = false; set('idle', { fps: 6 }); yield secs(0.4); yield* down(); yield* sit(); yield* hold('groom', 3, { fps: 9, face: 'lick' });
      } finally { S.catTread = false; if (claims.tread === cat.id) delete claims.tread; }
    }
    // too much noise: under the table
    function* hide() {
      mood('!', 1.2); yield* stand(); if (cat.surf !== 'floor') yield* down(); cat.status = 'Under the table'; yield* walkTo(464, 137, { gait: 'run', face: 'wide' }); yield* walkTo(488, 135, { face: 'wide' }); yield* face2(-35); yield* loaf(); cat.face = 'wide';
      const end = S.t + R(6, 10); while (S.t < end) { cat.face = 'wide'; yield secs(1.2); } cat.face = 'normal'; yield* walkTo(464, 137); yield* walkTo(R(420, 460), R(LANE + 6, LANE + 24)); yield* wash();
    }

    // ---------------------------------------------------------------- choosing what's next
    let last = '', begAgain = 0, mugAgain = 40;
    function pick() {
      if (night()) return cat.surf === 'seat' && cat.pos === 'curl' ? (Math.random() < 0.45 ? nightWalk() : nap(R(60, 140))) : nap(R(60, 140));
      const yard = env.has('yard'), idle = agents.filter((a) => still(a) && !a.talking), moving = agents.filter((a) => a.state === 'walk' && !a.training && a.y > LANE - 4), sat = agents.filter(onCouch);
      const opt = [['butterfly', yard && S.tw < 0.4 ? 1.5 : 0], ['ducks', !yard ? 0 : S.tw < 0.9 ? 1.0 : 0.3], ['fireside', yard && env.has('fire') && S.tw > 0.5 ? 2.4 : 0], ['tent', yard ? 0.6 : 0], ['beanbag', claims.bean ? 0 : 0.8], ['nap', 1.6], ['wander', 2.4], ['wash', 1.7], ['sun', S.tw < 0.3 ? 1.1 : 0], ['stretch', 0.7], ['zoom', 0.45], ['snack', 0.9], ['visit', idle.length ? 2.8 : 0], ['tail', moving.length ? 1.6 : 0], ['couch', sat.length ? 1.1 : 0], ['lap', sat.length ? 2.4 : 0], ['table', 0.7], ['perch', claims.box ? 0 : 0.8], ['mug', S.mug.at === 'table' && S.t > mugAgain && agents.some((a) => a.state !== 'sleep') ? 0.9 : 0], ['cardio', !claims.tread && !agents.some((a) => a.training && a.trainAt === 'tread') ? 0.55 : 0]].filter(([k, w]) => w > 0 && k !== last);
      let r = Math.random() * opt.reduce((s, o) => s + o[1], 0), k = opt[0][0]; for (const [n, w] of opt) { if ((r -= w) <= 0) { k = n; break; } }
      last = k; if (k === 'mug') mugAgain = S.t + 260;
      const you = (l) => l.find((a) => a.id === 'you' && Math.random() < 0.5) || rnd(l);
      if (k === 'butterfly') return butterfly(); if (k === 'ducks') return ducks(); if (k === 'fireside') return fireside(); if (k === 'tent') return outNap('tent'); if (k === 'beanbag') return outNap('bean');
      return k === 'nap' ? nap() : k === 'wander' ? wander() : k === 'wash' ? wash() : k === 'sun' ? sunbathe() : k === 'stretch' ? stretchy() : k === 'zoom' ? zoomies() : k === 'snack' ? snack() : k === 'visit' ? visit(you(idle)) : k === 'tail' ? tail(you(moving)) : k === 'lap' ? lap(you(sat)) : k === 'table' ? onTable(false) : k === 'perch' ? perch() : k === 'mug' ? onTable(true) : k === 'cardio' ? cardio() : couch(rnd(sat));
    }
    function start(gen) { cat.mate = null; const was = cat.script; cat.script = null; if (was && was.return) was.return(); cat.script = gen; cat.wait = null; }
    // something happened: as soon as the move he's in is over, do this instead
    function react(gen) { cat.next = gen; }
    // (asked for by name: nothing else gets to interrupt until it's done)
    function* only(gen) { cat.firm = true; try { yield* gen; } finally { cat.firm = false; } }

    function update(dt) {
      cat.t += dt; if (cat.emote && cat.emote.until < S.t) cat.emote = null; if (cat.bubble && cat.bubble.until < S.t) cat.bubble = null;
      if (cat.surf === 'arms' && cat.holder && !cat.lock) { cat.x = cat.holder.x - 1; cat.y = cat.holder.y + 0.3; cat.z = 21 + (Math.floor(cat.holder.anim / 0.45) % 2 ? -0.5 : 0); }
      cat.blink -= dt; if (cat.blink < -0.14) cat.blink = R(2, 6);
      const dd = angDiff(cat.yaw, cat.yawT), st = cat.turn * dt; cat.yaw = Math.abs(dd) <= st ? cat.yawT : cat.yaw + Math.sign(dd) * st;
      if (cat.gait && !cat.gait.v) cat.dist += Math.min(st, Math.abs(dd)) * 0.05;
      if (cat.yaw > 180) { cat.yaw -= 360; cat.yawT -= 360; } if (cat.yaw < -180) { cat.yaw += 360; cat.yawT += 360; }
      if (cat.next && !cat.lock) { const g = cat.next; cat.next = null; start(g); }
      for (let guard = 0; guard < 12; guard++) {
        if (cat.wait && !cat.wait(dt)) return;
        cat.wait = null; if (!cat.script) start(pick());
        const r = cat.script.next(); if (r.done) cat.script = null; else cat.wait = r.value;
        dt = 0; if (cat.next && !cat.lock) return;
      }
    }
    // how far one full cycle of steps carries him: the paws on the floor don't slide
    const CYCLE = { walk: 8.44, strut: 7.8, rub: 5.15, run: 21 };
    // what to draw
    // (`ah`: how he'll look that many seconds from now, if he carries on)
    function look(ah = 0) {
      const n = FR[cat.anim]; let f;
      if (cat.gait) f = Math.floor(((cat.dist + ((cat.gait && cat.gait.v) || 0) * ah) / (CYCLE[cat.anim] || 8.4)) * n) % n;
      else { f = Math.floor((cat.t + ah) * cat.fps); const once = !LOOPS[cat.anim]; f = once ? Math.min(n - 1, f) : f % n; if (cat.rev) f = n - 1 - f; }
      const face = cat.face === 'normal' && cat.blink - ah < 0 ? 'blink' : cat.face;
      const dd = angDiff(cat.yaw, cat.yawT), turned = Math.abs(dd) <= cat.turn * ah ? dd : Math.sign(dd) * cat.turn * ah;
      let yaw = Math.round((cat.yaw + (ah ? turned : 0)) / 15) * 15; if (yaw > 180) yaw -= 360; if (yaw <= -180) yaw += 360;
      return cat.anim.startsWith('settle') ? { pose: cat.anim, frame: f, face: 'half', yaw: 0 } : { pose: cat.anim, frame: f, face, yaw };
    }
    const LOOPS = Object.fromEntries(['idle', 'walk', 'strut', 'run', 'sit', 'look', 'groom', 'scratch', 'wiggle', 'loaf', 'sleep', 'twitch', 'arch', 'eat', 'beg', 'rub', 'petted', 'belly', 'held'].map((k) => [k, 1]));

    // straight to where he'd be (only when nobody's watching yet: opening the clubhouse)
    function settle(isNight) {
      cat.next = null; cat.lock = false; cat.air = false; cat.emote = null; cat.bubble = null; cat.holder = null; cat.soon = null; if (cat.script && cat.script.return) { const g = cat.script; cat.script = null; g.return(); } cat.scene = null; for (const k of ['couch0', 'couch1']) if (claims[k] === cat.id) delete claims[k];
      if (isNight) { const s = SURF.seat; Object.assign(cat, { x: s.x, y: s.sortY, z: s.sortY - s.dy, surf: 'seat', yaw: CURL_YAW, yawT: CURL_YAW, pos: 'curl', status: 'Asleep on the window seat', bedStatus: 'Asleep on the window seat' }); set('sleep', { fps: 3.2, face: 'sleep' }); start(nap(R(30, 80))); }
      else { Object.assign(cat, { x: R(110, 200), y: R(LANE + 28, FLOOR_MAX - 4), z: 0, surf: 'floor', pos: 'stand', yaw: 30, yawT: 30, status: 'Exploring' }); set('idle', { fps: 6 }); start(rnd([wash, wander, stretchy])()); }
    }
    settle(night());

    return {
      cat, update, look, settle, SURF,
      drawY: () => cat.y - cat.z,
      light: () => (cat.surf !== 'floor' && SURF[cat.surf] && !cat.air ? SURF[cat.surf].light : null),
      night(on) { if (on) react(nap(R(60, 140))); else react((function* () { yield* wakeUp(); yield* wander(); })()); },
      noise(x, big) { if (cat.firm || cat.scene || cat.next || (!big && Math.random() < 0.5)) return; if (big || Math.hypot(cat.x - x, 0) < 130) react(scare(x)); },
      pet() { cat.loved++; mew('purr'); if (cat.scene || cat.surf === 'arms' || String(cat.surf).startsWith('lap')) { hearts(); cat.face = 'happy'; return; } react(petted()); },
      // can somebody go and pet him (or get the laser out, or feed him) right now?
      open: () => !cat.firm && !cat.scene && !cat.next && !cat.air && !cat.lock && !night() && cat.pos !== 'curl' && cat.surf === 'floor' && !cat.anim.startsWith('settle'),
      on: (k) => cat.surf === k || claims[k] === cat.id,
      asleep: () => cat.pos === 'curl' && cat.surf === 'seat',
      // the yard's been shut: back in the house
      home() { if (cat.x > 505) settle(night()); },
      scene: (k, a, v) => react({ pet: petScene, laser, dinner, lap }[k](a, v)),
      meow, mew,
      heardFridge(a) { if (cat.firm || cat.scene || night() || cat.surf !== 'floor' || cat.next || S.t < begAgain || Math.random() > 0.6) return; begAgain = S.t + 150; react(beg(a)); },
      shoo(key) { if (cat.surf === key || (cat.script && claims[key] === cat.id)) react((function* () { yield* down(); yield* wander(); })()); if (claims[key] === cat.id) delete claims[key]; },
      drop() { if (cat.surf === 'arms') { cat.surf = 'floor'; cat.holder = null; cat.z = 0; cat.pos = 'stand'; } },
      // (asked for by name; whoever's in it is taken right away, so nobody gets to them first)
      act: (name, ...a) => { if (['butterfly', 'ducks', 'tent', 'fireside'].includes(name) && !env.has(name === 'fireside' ? 'fire' : 'yard')) return false; const p = a[0]; if (p && p.cfg && F.free(p) && F.take(p)) { p.booked = true; env.timer(5, () => { if (p.booked) { p.booked = false; F.done(p); } }); } return react(only({ butterfly, ducks, fireside, tent: () => outNap('tent'), beanbag: () => outNap('bean'), bedtime, hide, lap, laser, dinner, cardio, perch, pets: petScene, table: () => onTable(false), mug: () => onTable(true), nap, wander, wash, sunbathe, stretchy, zoomies, snack, visit, tail, couch, beg, nightWalk, scare }[name](...a))); },
    };
  }
  return { create, CFG };
})();
if (typeof module !== 'undefined') module.exports = CATLIFE;
