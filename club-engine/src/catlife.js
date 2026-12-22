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
  const CURL_YAW = -80;                  // the way he lies when he's curled up: face toward us

  // env: { S, agents, claims, SPOTS, LY, LANE, FLOOR_MAX, WORLD, detour, burst, timer, focus }
  function create(env) {
    const { S, agents, claims, SPOTS, LY, LANE, FLOOR_MAX, WORLD } = env;
    const cat = {
      id: 'kitkat', name: 'Kitkat', cfg: CFG, color: '#f0994a', isCat: true,
      x: 232, y: 182, z: 0,              // where he is on the floor plan, and how far above it he's drawn
      surf: 'floor', yaw: 40, yawT: 40, turn: 420,
      anim: 'idle', fps: 7, rev: false, t: 0, face: 'normal', faceT: null,
      pos: 'stand', gait: null, dist: 0, lock: false, air: false,
      status: 'Exploring', emote: null, bubble: null, loved: 0, script: null, next: null, wait: null, blink: 2,
    };
    // places he can get up on: where he's drawn, which row he counts as being on, the light there
    const top = (p, sortY) => ({ x: p[0], dy: p[1], sortY });
    const SURF = {
      seat: { ...top(LY.catseat, LY.catseat[1] + 9), light: 'catseat', from: [LY.catseat[0] - 3, 132], name: 'the window seat' },
      bed0: { ...top(LY.bedfoot[0], LY.beds[0].sortY + 0.3), light: 'bedfoot0', from: [LY.bedfoot[0][0] - 3, LANE + 4], name: 'the bed' },
      bed1: { ...top(LY.bedfoot[1], LY.beds[1].sortY + 0.3), light: 'bedfoot1', from: [LY.bedfoot[1][0] - 1, LANE + 4], name: 'the bed' },
      couch0: { ...top(LY.couchtop[0], SPOTS.couch[0].y), light: 'couch0', from: [LY.couchtop[0][0] - 9, 127], name: 'the couch', side: 'couch0' },
      couch1: { ...top(LY.couchtop[1], SPOTS.couch[1].y), light: 'couch1', from: [LY.couchtop[0][0] - 9, 127], name: 'the couch', side: 'couch1' },
    };
    const night = () => S.night > 0.5;
    // someone's futon is out on the bedroom rug: he hops down (and up) beside it, not onto their face
    const bagOut = () => env.blocked(98, 140);
    const seatFrom = () => (bagOut() ? [122, 134] : SURF.seat.from);
    const lie = (a, b) => { const x = R(a, b); return env.blocked(x, LANE + 8) ? 133 : x; };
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
      else if (p === 'curl') { cat.pos = 'stand'; yield* shot('curl', 9, 'half', true); cat.yawT = cat.yaw; }
    }
    function* sit(face = 'normal') { if (cat.pos === 'sit') return; yield* stand(); yield* shot('sitdown', 12, face); cat.pos = 'sit'; set('sit', { fps: 5, face }); }
    function* loaf() { if (cat.pos === 'loaf') return; yield* stand(); yield* shot('liedown', 9, 'half'); cat.pos = 'loaf'; set('loaf', { fps: 5, face: 'half' }); }
    // walk along the floor, round whatever's in the way
    function* walkTo(x, y, o = {}) {
      yield* stand();
      if (cat.surf !== 'floor') yield* down();
      const run = o.gait === 'run', anim = run ? 'run' : o.gait || 'walk', v = o.speed || (run ? 58 : anim === 'rub' ? 9 : anim === 'strut' ? 17 : 15);
      const pts = env.detour(cat.x, cat.y, route(cat.x, cat.y, x, y), 8);
      for (const [px, py] of pts) {
        const d0 = near(px, py); if (d0 < 0.8) continue;
        cat.yawT = headTo(px - cat.x, py - cat.y);
        // a sharp turn: turn on the spot first
        if (Math.abs(angDiff(cat.yaw, cat.yawT)) > 100 && !run) { if (cat.anim !== anim) set(anim, { face: o.face }); cat.gait = { v: 0, anim }; yield () => Math.abs(angDiff(cat.yaw, cat.yawT)) < 60; }
        if (cat.anim !== anim) set(anim, { face: o.face }); cat.face = o.face || 'normal';
        cat.gait = { v, anim, x: px, y: py };
        yield (dt) => {
          if (o.until && o.until()) return true;
          const dx = px - cat.x, dy = (py - cat.y) / DEPTH, d = Math.hypot(dx, dy), go = v * dt * clamp(1.15 - Math.abs(angDiff(cat.yaw, cat.yawT)) / 110, 0.25, 1);
          if (d <= go) { cat.x = px; cat.y = py; cat.dist += d; return true; }
          cat.x += (dx / d) * go; cat.y += ((dy / d) * go) * DEPTH; cat.dist += go; cat.yawT = headTo(px - cat.x, py - cat.y);
          return false;
        };
        if (o.until && o.until()) break;
      }
      set('idle', { fps: 6, face: o.face });
    }
    // the furniture leaves two ways in from the open floor: between the beds, and round the left of the coffee table
    function route(ax, ay, bx, by) {
      const inn = (y) => y < LANE - 1, zone = (x, y) => (!inn(y) ? 0 : x < 180 ? 1 : 2), za = zone(ax, ay), zb = zone(bx, by);
      const door = { 1: bagOut() ? [122, LANE + 3] : [LY.catseat[0] - 6, LANE + 3], 2: [464, LANE + 3] }, pts = [];
      if (za === zb) return [[bx, by]];
      if (za) pts.push(door[za]); if (zb) pts.push(door[zb]);
      pts.push([bx, by]); return pts;
    }
    // up onto something: look, crouch, wiggle, spring, land
    function* jumpUp(key) {
      const s = SURF[key], fr = key === 'seat' ? seatFrom() : s.from;
      yield* walkTo(fr[0], fr[1]);
      const fx = cat.x, fy = cat.y, yaw = headTo(s.x - fx, s.dy - fy + 0.001);
      yield* face2(yaw); cat.pos = 'stand';
      yield* shot('crouch', 12); yield* hold('wiggle', 0.55, { fps: 9 });
      cat.air = true; cat.lock = true; set('jump', { fps: 13 });
      const T = FR.jump / 13, rise = fy - s.dy;
      yield () => {
        const u = clamp(cat.t / T, 0, 1), e = u < 0.14 ? 0 : (u - 0.14) / 0.86;
        cat.x = fx + (s.x - fx) * e; cat.y = fy + (s.sortY - fy) * e;
        const drawn = fy - rise * (1 - Math.pow(1 - e, 1.7)) - Math.sin(e * Math.PI) * 7;    // up fast, over the edge, settle
        cat.z = cat.y - drawn; return u >= 1;
      };
      cat.x = s.x; cat.y = s.sortY; cat.z = s.sortY - s.dy; cat.surf = key; cat.air = false; cat.lock = false;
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
    // round and round, then down into a curl, nose to tail
    function* curlUp() {
      yield* stand();
      const cx = cat.x, cy = cat.y, a0 = cat.yaw, total = angDiff(a0, CURL_YAW) - 360 - (angDiff(a0, CURL_YAW) > 60 ? 360 : 0), T = Math.abs(total) / 250;
      set('walk', { face: 'half' }); cat.gait = { v: 12, anim: 'walk' }; let t = 0; cat.lock = true;
      yield (dt) => {
        t += dt; const u = clamp(t / T, 0, 1); cat.yaw = cat.yawT = a0 + total * u; cat.dist += 9 * dt;
        const r = 1.6 * Math.sin(u * Math.PI), a = (cat.yaw * Math.PI) / 180; cat.x = cx + Math.cos(a) * r; cat.y = cy; return u >= 1;
      };
      cat.x = cx; cat.yaw = cat.yawT = CURL_YAW; cat.lock = false;
      yield* shot('curl', 8, 'half'); cat.pos = 'curl'; set('sleep', { fps: 3.2, face: 'sleep' });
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
    function* nap(n = R(28, 55)) {
      cat.status = 'Off to his window seat';
      if (cat.surf !== 'seat') yield* jumpUp('seat');
      if (cat.pos !== 'curl') yield* curlUp();
      cat.status = cat.bedStatus = night() ? 'Asleep on the window seat' : 'Napping on the window seat';
      yield* sleepFor(n);
      if (!night()) { cat.status = 'Waking up'; yield* wakeUp(); }
    }
    function* wander() {
      cat.status = 'Exploring';
      for (let k = 0, n = 1 + Math.floor(R(0, 3)); k < n; k++) {
        const [x, y] = openSpot(); yield* walkTo(x, y, { gait: Math.random() < 0.3 ? 'strut' : 'walk' });
        if (Math.random() < 0.5) { cat.status = 'Looking around'; yield* face2(R(-50, 50)); yield* sit(); yield* hold('look', 3.2, { fps: 2.6 }); } else yield* hold('idle', R(0.8, 2), { fps: 6 });
        cat.status = 'Exploring';
      }
    }
    function* wash() {
      cat.status = 'Having a wash'; yield* face2(R(-40, 40)); yield* sit(); yield* hold('groom', R(4.5, 8), { fps: 9, face: 'lick' });
      if (Math.random() < 0.4) yield* hold('scratch', 1.6, { fps: 14, face: 'happy' });
      yield* hold('sit', R(1, 3), { fps: 5 });
    }
    function* sunbathe() {
      cat.status = 'Lying in the sun'; yield* walkTo(lie(84, 112), R(LANE + 6, LANE + 18)); yield* face2(rnd([-60, 55])); yield* loaf(); yield* hold('loaf', R(8, 16), { fps: 5, face: 'half' });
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
    const still = (a) => here(a) && a.state !== 'walk' && a.state !== 'sleep' && !a.training && a.y >= LANE - 1;
    function* visit(a) {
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
      yield* hold('sit', R(2, 5), { fps: 5 });
    }
    // trails after someone who's on the move, sits down when they stop
    function* tail(a) {
      cat.status = `Following ${a.id === 'you' ? 'you' : a.name}`;
      const end = S.t + 16;
      while (here(a) && S.t < end && a.state !== 'sleep' && !a.training) {
        const dir = a.state === 'walk' ? -(a.facing || 1) : cat.x < a.x ? -1 : 1, x = a.x + dir * 19, y = clamp(a.y + 3, LANE + 2, FLOOR_MAX);
        if (near(x, y) > 9) { const [lo, hi] = WORLD.floorX(y, 12); const t0 = S.t; yield* walkTo(clamp(x, lo, hi), y, { gait: near(x, y) > 60 ? 'run' : 'strut', speed: near(x, y) > 60 ? 58 : 30, until: () => S.t - t0 > 0.7 }); }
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
      cat.status = 'Up for a wander'; yield* wakeUp(); yield* walkTo(lie(86, 104), LANE + 6);
      const beds = [0, 1].filter((i) => env.BEDS[i].who);
      if (beds.length && Math.random() < 0.75) {
        const i = rnd(beds), a = agents.find((o) => o.id === env.BEDS[i].who); yield* jumpUp('bed' + i); yield* curlUp();
        cat.status = cat.bedStatus = `Asleep on ${a && a.id === 'you' ? 'your' : a ? `${a.name}’s` : 'the'} feet`; yield* sleepFor(R(50, 110));
      } else { yield* walkTo(R(200, 330), R(LANE + 8, FLOOR_MAX - 4)); yield* sit(); yield* hold('look', 3, { fps: 2.6 }); if (Math.random() < 0.5) yield* snack(); }
      yield* nap(R(50, 110));
    }
    function* scare(x) {
      const asleep = cat.pos === 'curl' || cat.surf !== 'floor';
      if (asleep) { if (cat.pos === 'curl') { mood('!', 1.2); yield* shot('peek', 14, 'wide'); cat.t = 99; yield secs(1.8); cat.face = 'half'; yield secs(0.8); yield* shot('peek', 8, 'half', true); yield* sleepFor(R(12, 25)); } else { mood('!', 1.2); cat.face = 'wide'; yield secs(1.6); } return; }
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
    function openSpot() {
      for (let k = 0; k < 20; k++) {
        const y = R(LANE + 5, FLOOR_MAX - 4), [lo, hi] = WORLD.floorX(y, 22), x = Math.random() < 0.6 ? clamp(cat.x + R(-90, 90), lo, hi) : R(lo, hi);
        if (agents.every((a) => Math.hypot(a.x - x, a.y - y) > 20) && !env.blocked(x, y)) return [x, y];
      }
      return [WORLD.W / 2, LANE + 12];
    }

    // ---------------------------------------------------------------- choosing what's next
    let last = '', begAgain = 0;
    function pick() {
      if (night()) return cat.surf === 'seat' && cat.pos === 'curl' ? (Math.random() < 0.45 ? nightWalk() : nap(R(60, 140))) : nap(R(60, 140));
      const idle = agents.filter((a) => still(a) && !a.talking), moving = agents.filter((a) => a.state === 'walk' && !a.training && a.y > LANE - 4), sat = agents.filter(onCouch);
      const opt = [['nap', 1.6], ['wander', 2.4], ['wash', 1.7], ['sun', S.tw < 0.3 ? 1.1 : 0], ['stretch', 0.7], ['zoom', 0.45], ['snack', 0.9], ['visit', idle.length ? 2.8 : 0], ['tail', moving.length ? 1.6 : 0], ['couch', sat.length ? 2.2 : 0]].filter(([k, w]) => w > 0 && k !== last);
      let r = Math.random() * opt.reduce((s, o) => s + o[1], 0), k = opt[0][0]; for (const [n, w] of opt) { if ((r -= w) <= 0) { k = n; break; } }
      last = k;
      const you = (l) => l.find((a) => a.id === 'you' && Math.random() < 0.5) || rnd(l);
      return k === 'nap' ? nap() : k === 'wander' ? wander() : k === 'wash' ? wash() : k === 'sun' ? sunbathe() : k === 'stretch' ? stretchy() : k === 'zoom' ? zoomies() : k === 'snack' ? snack() : k === 'visit' ? visit(you(idle)) : k === 'tail' ? tail(you(moving)) : couch(rnd(sat));
    }
    function start(gen) { cat.script = gen; cat.wait = null; }
    // something happened: as soon as the move he's in is over, do this instead
    function react(gen) { cat.next = gen; }

    function update(dt) {
      cat.t += dt; if (cat.emote && cat.emote.until < S.t) cat.emote = null;
      cat.blink -= dt; if (cat.blink < -0.14) cat.blink = R(2, 6);
      const dd = angDiff(cat.yaw, cat.yawT), st = cat.turn * dt; cat.yaw = Math.abs(dd) <= st ? cat.yawT : cat.yaw + Math.sign(dd) * st;
      if (cat.yaw > 180) { cat.yaw -= 360; cat.yawT -= 360; } if (cat.yaw < -180) { cat.yaw += 360; cat.yawT += 360; }
      if (cat.next && !cat.lock) { const g = cat.next; cat.next = null; start(g); }
      for (let guard = 0; guard < 12; guard++) {
        if (cat.wait && !cat.wait(dt)) return;
        cat.wait = null; if (!cat.script) start(pick());
        const r = cat.script.next(); if (r.done) cat.script = null; else cat.wait = r.value;
        dt = 0; if (cat.next && !cat.lock) return;
      }
    }
    // what to draw
    function look() {
      const n = FR[cat.anim]; let f;
      if (cat.gait) f = Math.floor(cat.dist / (cat.anim === 'run' ? 5.2 : 1.35)) % n;
      else { f = Math.floor(cat.t * cat.fps); const once = !LOOPS[cat.anim]; f = once ? Math.min(n - 1, f) : f % n; if (cat.rev) f = n - 1 - f; }
      const face = cat.face === 'normal' && cat.blink < 0 ? 'blink' : cat.face;
      let yaw = Math.round(cat.yaw / 15) * 15; if (yaw > 180) yaw -= 360; if (yaw <= -180) yaw += 360;
      return { pose: cat.anim, frame: f, face, yaw };
    }
    const LOOPS = Object.fromEntries(['idle', 'walk', 'strut', 'run', 'sit', 'look', 'groom', 'scratch', 'wiggle', 'loaf', 'sleep', 'twitch', 'arch', 'eat', 'beg', 'rub', 'petted'].map((k) => [k, 1]));

    // straight to where he'd be (only when nobody's watching yet: opening the clubhouse)
    function settle(isNight) {
      cat.next = null; cat.lock = false; cat.air = false; cat.emote = null; for (const k of ['couch0', 'couch1']) if (claims[k] === cat.id) delete claims[k];
      if (isNight) { const s = SURF.seat; Object.assign(cat, { x: s.x, y: s.sortY, z: s.sortY - s.dy, surf: 'seat', yaw: CURL_YAW, yawT: CURL_YAW, pos: 'curl', status: 'Asleep on the window seat', bedStatus: 'Asleep on the window seat' }); set('sleep', { fps: 3.2, face: 'sleep' }); start(nap(R(30, 80))); }
      else { Object.assign(cat, { x: R(236, 300), y: R(LANE + 8, FLOOR_MAX - 8), z: 0, surf: 'floor', pos: 'stand', yaw: 30, yawT: 30, status: 'Exploring' }); set('idle', { fps: 6 }); start(rnd([wash, wander, stretchy])()); }
    }
    settle(night());

    return {
      cat, update, look, settle, SURF,
      drawY: () => cat.y - cat.z,
      light: () => (cat.surf !== 'floor' && !cat.air ? SURF[cat.surf].light : null),
      night(on) { if (on) react(nap(R(60, 140))); else react((function* () { yield* wakeUp(); yield* wander(); })()); },
      noise(x, big) { if (cat.next || (!big && Math.random() < 0.5)) return; if (big || Math.hypot(cat.x - x, 0) < 130) react(scare(x)); },
      pet() { cat.loved++; react(petted()); },
      heardFridge(a) { if (night() || cat.surf !== 'floor' || cat.next || S.t < begAgain || Math.random() > 0.6) return; begAgain = S.t + 150; react(beg(a)); },
      shoo(key) { if (cat.surf === key || (cat.script && claims[key] === cat.id)) react((function* () { yield* down(); yield* wander(); })()); if (claims[key] === cat.id) delete claims[key]; },
      act: (name, ...a) => react({ nap, wander, wash, sunbathe, stretchy, zoomies, snack, visit, tail, couch, beg, nightWalk, scare }[name](...a)),
    };
  }
  return { create, CFG };
})();
if (typeof module !== 'undefined') module.exports = CATLIFE;
