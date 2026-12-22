/* Clubhouse simulation: avatars wander, chat, snack, sleep, train when their
   owner trains, react to Talk that Talk, and grow or shrink with their gains. */
// the renderer's own source, cut from this script while it runs, so sprites can be drawn on a background thread
const RENDER_SRC = (typeof __RENDER_SRC === 'string' && __RENDER_SRC) || (() => { try { const t = document.currentScript && document.currentScript.text; if (!t) return null; const a = t.indexOf('/*@@' + 'RS*/'), b = t.indexOf('/*@@' + 'RE*/'); return a >= 0 && b > a ? t.slice(a, b) : null; } catch (e) { return null; } })();
const CLUB = (() => {
  const { W, H } = WORLD;
  const sstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // ------------------------------------------------------------------ sprites
  // one cache entry per look: rgba pixels + the light band of every pixel (so the room can light it), canvas on demand.
  // opts.light (a quantized key-light direction) is part of the look: shading follows the light where they stand.
  const cache = new Map(), byLook = new Map();
  const keyOf = (cfg, pose, frame, opts) => JSON.stringify([cfg, pose, frame, opts.face || '', opts.yaw || 0, opts.food || '', opts.light || 0]);
  const lookOf = (cfg, pose, frame, opts) => JSON.stringify([cfg, pose, frame, opts.face || '', opts.yaw || 0, opts.food || '']);
  function make(cfg, pose, frame, opts, key) {
    const px = AV.render(cfg, pose, frame, opts);
    const data = new Uint8ClampedArray(AV.W * AV.H * 4);
    for (let i = 0; i < px.length; i++) { const h = px[i]; if (!h) continue; data[i * 4] = parseInt(h.slice(1, 3), 16); data[i * 4 + 1] = parseInt(h.slice(3, 5), 16); data[i * 4 + 2] = parseInt(h.slice(5, 7), 16); data[i * 4 + 3] = 255; }
    return store(cfg, pose, frame, opts, key, data, px.tone || new Int8Array(px.length).fill(2));
  }
  const waiters = new Map();
  function store(cfg, pose, frame, opts, key, data, tone) {
    const e = { data, tone, c: null, sil: null };
    if (cache.size > 1600) cache.delete(cache.keys().next().value);
    cache.set(key, e); if (opts.light) byLook.set(lookOf(cfg, pose, frame, opts), e);
    const w = waiters.get(key); if (w) { waiters.delete(key); for (const cb of w) cb(canvasOf(e)); }
    return e;
  }
  // ---- background thread: the same renderer, fed from the queue; the page never waits on a sprite
  // a small pool of threads (one per spare core, up to three), each kept two jobs deep and fed the moment it finishes
  let worker = null, inflight = 0; const pending = new Map(); const pool = [];
  const WORKER_MAIN = `self.onmessage = (ev) => { const j = ev.data; let data, tone; try { const px = AV.render(j.cfg, j.pose, j.frame, j.opts); data = new Uint8ClampedArray(AV.W * AV.H * 4);
    for (let i = 0; i < px.length; i++) { const h = px[i]; if (!h) continue; data[i * 4] = parseInt(h.slice(1, 3), 16); data[i * 4 + 1] = parseInt(h.slice(3, 5), 16); data[i * 4 + 2] = parseInt(h.slice(5, 7), 16); data[i * 4 + 3] = 255; }
    tone = px.tone ? Int8Array.from(px.tone) : new Int8Array(px.length).fill(2); } catch (e) { self.postMessage({ key: j.key, err: String(e) }); return; }
    self.postMessage({ key: j.key, data, tone }, [data.buffer, tone.buffer]); };`;
  function startWorker() {
    if (!RENDER_SRC || typeof Worker === 'undefined' || typeof Blob === 'undefined') return;
    try {
      const url = URL.createObjectURL(new Blob([RENDER_SRC, '\n', WORKER_MAIN], { type: 'text/javascript' }));
      const n = Math.max(1, Math.min(3, ((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2) - 1));
      for (let k = 0; k < n; k++) {
        const w = new Worker(url); const slot = { w, busy: 0 };
        w.onmessage = (ev) => {
          const m = ev.data, job = pending.get(m.key); slot.busy = Math.max(0, slot.busy - 1); inflight = Math.max(0, inflight - 1); pending.delete(m.key); queued.delete(m.key);
          if (job && !cache.has(m.key)) { if (m.err) make(job[0], job[1], job[2], job[3], job[4]); else store(job[0], job[1], job[2], job[3], job[4], m.data, m.tone); }
          pump();
        };
        // anything that goes wrong with a thread: draw on the page as before
        w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); worker = null; pool.length = 0; for (const job of pending.values()) { queue.unshift(job); queued.add(job[4]); } pending.clear(); inflight = 0; };
        pool.push(slot);
      }
      worker = pool[0].w;
    } catch (e) { worker = null; pool.length = 0; }
  }
  startWorker();
  function entry(cfg, pose, frame, opts) { const key = keyOf(cfg, pose, frame, opts); return cache.get(key) || make(cfg, pose, frame, opts, key); }
  function canvasOf(e) {
    if (e.c) return e.c;
    const c = document.createElement('canvas'); c.width = AV.W; c.height = AV.H;
    const x = c.getContext('2d'); const img = x.createImageData(AV.W, AV.H); img.data.set(e.data); x.putImageData(img, 0, 0);
    return (e.c = c);
  }
  function sprite(cfg, pose, frame, opts) { return canvasOf(entry(cfg, pose, frame, opts)); }

  // background rendering for sprites we'll want soon (turntables, warm-up, a new light direction)
  const queue = [], queued = new Set();
  function wantEntry(cfg, pose, frame, opts, soon) {
    const key = keyOf(cfg, pose, frame, opts);
    const e = cache.get(key); if (e) return e;
    if (!queued.has(key)) { queued.add(key); queue[soon ? 'unshift' : 'push']([cfg, pose, frame, opts, key]); }
    return null;
  }
  function want(cfg, pose, frame, opts, soon) { const e = wantEntry(cfg, pose, frame, opts, soon); return e ? canvasOf(e) : null; }
  // hand over a sprite when it's ready: at once if cached (or when there's no background thread), else when it lands
  // things on screen that wait for a sprite (portraits, tiles) go in their own queue, served before the world's
  // look-ahead: the world keeps asking for fresh frames, and must never starve a portrait that's waiting
  const uiq = [];
  function when(cfg, pose, frame, opts, cb) {
    const key = keyOf(cfg, pose, frame, opts), e = cache.get(key);
    if (e) { cb(canvasOf(e)); return; }
    if (!worker) { cb(canvasOf(make(cfg, pose, frame, opts, key))); return; }
    const w = waiters.get(key); if (w) w.push(cb); else waiters.set(key, [cb]);
    if (!pending.has(key) && !uiq.some((j) => j[4] === key)) {
      const i = queue.findIndex((j) => j[4] === key); if (i >= 0) queue.splice(i, 1);
      uiq.push([cfg, pose, frame, opts, key]); queued.add(key);
    }
    pump();
  }
  function pump(budgetMs = 6) {
    if (worker && pool.length) {
      // keep every thread busy two jobs deep; results land in the cache as they finish
      for (const slot of pool) {
        while ((uiq.length || queue.length) && slot.busy < 2) { const job = uiq.length ? uiq.shift() : queue.shift(); if (cache.has(job[4])) { queued.delete(job[4]); continue; } pending.set(job[4], job); slot.busy++; inflight++; try { slot.w.postMessage({ key: job[4], cfg: job[0], pose: job[1], frame: job[2], opts: job[3] }); } catch (e) { pending.delete(job[4]); slot.busy--; inflight--; queued.delete(job[4]); make(...job); } }
      }
      return;
    }
    const t0 = performance.now();
    while ((uiq.length || queue.length) && performance.now() - t0 < budgetMs) { const [cfg, pose, frame, opts, key] = uiq.length ? uiq.shift() : queue.shift(); queued.delete(key); if (!cache.has(key)) make(cfg, pose, frame, opts, key); }
  }
  // ------------------------------------------------------------------ places
  // the room's stations, beds and seats come from the world, so art and behaviour always agree
  const LY = WORLD.LAYOUT, LANE = WORLD.LANE; // LANE: the open floor that runs in front of all the furniture, end to end
  const FLOOR_MAX = WORLD.FLOOR_MAX;
  const SPOTS = {
    squat: LY.squat, curl: LY.curl, tread: LY.tread, mirror: LY.mirror, fridge: LY.fridge, counter: LY.counter, couch: LY.couch,
    beds: LY.beds.map((b, i) => ({ x: b.x, bed: i })), bag: LY.bag, mat: LY.mat, bowl: LY.bowl, bowlW: LY.bowlW,
  };
  const BEDS = LY.beds.map((b) => ({ x: b.x, who: null }));
  // keep x on the loft floor at row y (one open room now; refX is kept for the old call sites)
  const roomClamp = (x, y, refX, m = 14) => { const [lo, hi] = WORLD.floorX(y, m); return Math.max(lo, Math.min(hi, x)); };
  const FOODS = ['banana', 'shake', 'apple', 'drum'];
  const SMALL = ['leg day today?', 'who touched my chalk', 'the pump is unreal', 'protein shake?', "I'm so sore lol", 'spot me later?', 'cardio? never heard of her', 'gym at 6?', 'that playlist slaps', 'new shoes 👟', 'rest day = snack day', 'saw your squat. clean'];
  const REPLY = ['always', 'lol same', 'bet', 'facts', 'maybe tmrw', 'say less', 'ofc', "nah I'm cooked", 'real', 'you know it', '🙏'];
  const TALK = {
    nudge: { lines: ['gym. now. 👉', 'your bench misses you', "rack's open, get in here", 'you coming or what?'], reply: ['ok ok I’m going', 'fine. FINE.', '5 more minutes…'] },
    flex: { lines: ['315 for 5. light.', 'these arms? earned 💪', 'check the board 😮‍💨', 'new PR, no big deal'], reply: ['…show off', 'wait WHAT', 'ok that’s crazy'] },
    taunt: { lines: ['scared of the squat rack?', 'catch me if you can 😈', "I'm 3 days up on you", "you'll never pass me"], reply: ['say less.', "oh it's ON", 'we’ll see'] },
    mock: { lines: ['your PR is my warm-up 🤡', 'skipped legs again?', 'those arms are a rumor', 'is that the bar or a twig?'], reply: ['WOW.', "I'm telling the squad", 'that one hurt'] },
    glaze: { lines: ['form was CLEAN today 🍩', "you're actually {him}", 'that set was art', 'built different fr'], reply: ['stop 🥹', "ok you're too kind", 'ily'] },
  };
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  // screen direction of travel -> body yaw (0 faces the camera, 90 faces right, 180 faces away);
  // pure sideways walking sits a little open (72deg) so the face stays readable
  function walkYaw(dx, dy) { const th = (Math.atan2(dx, dy) * 180) / Math.PI, a = Math.abs(th); return Math.sign(th || 1) * (a <= 90 ? a * 0.8 : 72 + (a - 90) * 1.2); }
  const angDiff = (a, b) => ((b - a + 540) % 360) - 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ------------------------------------------------------------------ the club
  // opts (all optional, the demo page passes none): logs / pr seed the feed and the PR board,
  // clock () => Date drives the club's time of day from a real clock instead of the demo's fast one
  function create(cast, opts = {}) {
    const S = {
      t: 0, hour: 18, minute: 40, night: 0, nightT: 0, tw: 0, twT: 0, logs: opts.logs || [{ text: 'Maya finished a workout · +gains', kind: 'gain', who: 'maya', at: -720 }, { text: 'Marcus flexed on Jordan', kind: 'flex', who: 'marcus', at: -1560 }], particles: [], floaters: [],
      pr: opts.pr || [{ id: 'marcus', name: 'MARCUS', v: 315 }, { id: 'maya', name: 'MAYA', v: 275 }, { id: 'you', name: 'YOU', v: 225 }, { id: 'priya', name: 'PRIYA', v: 185 }],
      prFlash: null, tvFlash: 0, fridgeOpenUntil: 0, listeners: [], focus: null,
    };
    const clock = typeof opts.clock === 'function' ? opts.clock : null;
    if (clock) { const d = clock(); S.hour = d.getHours(); S.minute = d.getMinutes() + d.getSeconds() / 60; }
    const mkAgent = (c, i) => ({
      id: c.id, name: c.name, cfg: { ...c.cfg }, build: c.cfg.build, pump: 0, sleepSpot: c.sleep,
      x: c.x, y: c.y, path: [], speed: 30, state: 'idle', task: null, queue: [], wait: 1 + i * 0.7,
      pose: 'idle', frame: 0, face: 'normal', facing: 0, yaw: 0, yawT: 0, walkYaw: 0, stillFor: 0, food: null, bubble: null, emote: null,
      blinkAt: 1 + Math.random() * 3, anim: 0, training: false, status: 'Chilling', partner: null, color: c.color,
    });
    const agents = cast.map(mkAgent);
    const byId = Object.fromEntries(agents.map((a) => [a.id, a]));
    const log = (text, kind = 'info', who = null) => { S.logs.unshift({ text, kind, who, at: S.t }); S.logs = S.logs.slice(0, 12); S.listeners.forEach((f) => f('log')); };
    const say = (a, text, kind = 'chat', dur = 2.6) => { a.bubble = { text, kind, until: S.t + dur, born: S.t }; };
    const emote = (a, type, dur = 1.6) => { a.emote = { type, until: S.t + dur, born: S.t }; };
    const focus = (x, prio = 1, secs = 5) => { if (S.focus && S.focus.prio > prio && S.focus.until > S.t) return false; S.focus = { x, until: S.t + secs, prio }; return true; };
    const follow = (id, to, prio, secs = 12) => { if (S.focus && S.focus.prio > prio && S.focus.until > S.t) return; S.follow = { id, to, prio, until: S.t + secs }; };
    S.follow = null;

    // ---------------- movement
    // the floor beds, while they're out: walk round them, not through them
    const fbed = { bag: 0, mat: 0 };
    const out = () => ['bag', 'mat'].filter((k) => fbed[k] > 0 || agents.some((a) => a.state === 'sleep' && a.sleepAt && a.sleepAt.kind === k)).map((k) => LY.beddings[k]);
    const inside = (q, x, y) => x > q[0] && x < q[2] && y > q[1] && y < q[3];
    const blocked = (x, y) => out().some((q) => inside(q, x, y));
    // m: how much closer than a person's width you can pass (the cat fits where people don't)
    function detour(ax, ay, pts0, m = 0) {
      const obs = out().map((q) => [q[0] + m, q[1] + m, q[2] - m, q[3] - m]); if (!obs.length) return pts0;
      // straight up to (or down from) something behind a bed: step sideways first, then round the end of it
      const pts = [];
      pts0.forEach(([x, y], i) => {
        const p = i ? pts0[i - 1] : [ax, ay], n = pts0[i + 1], q = obs.find((o) => inside(o, x, y));
        if (q && n && p[1] < q[1] && Math.abs(p[0] - x) < 1) { const e = n[0] > x ? q[2] + 4 : q[0] - 4; pts.push([x, q[1] - 4], [e, q[1] - 4], [e, y]); }
        else if (q && n && n[1] < q[1] && Math.abs(n[0] - x) < 1) { const e = p[0] > x ? q[2] + 4 : q[0] - 4; pts.push([e, y], [e, q[1] - 4], [x, q[1] - 4]); }
        else pts.push([x, y]);
      });
      const res = []; let px = ax, py = ay;
      for (const [x, y] of pts) {
        const hits = obs.filter((q) => { if (inside(q, px, py) || inside(q, x, y)) return false; const n = Math.ceil(Math.hypot(x - px, y - py) / 3); for (let i = 1; i < n; i++) if (inside(q, px + ((x - px) * i) / n, py + ((y - py) * i) / n)) return true; return false; });
        hits.sort((p, q) => (x > px ? p[0] - q[0] : q[0] - p[0]));
        for (const q of hits) { const yb = Math.min(FLOOR_MAX, q[3] + 4), l = q[0] - 4, r = q[2] + 4; const [e1, e2] = x > px ? [l, r] : [r, l]; if (!(px > q[0] && px < q[2])) res.push([e1, yb]); if (!(x > q[0] && x < q[2])) res.push([e2, yb]); }
        res.push([x, y]); px = x; py = y;
      }
      return res;
    }
    // the couch is behind the coffee table: in and out past its left end
    const atCouch = (x, y) => y < LANE - 24 && LY.couch.some((c) => Math.abs(c.x - x) < 6 && Math.abs(c.y - y) < 6), COUCH_X = 463, COUCH_Y = 126;
    function routeTo(a, x, y) {
      // step out in front of the furniture, walk along the open floor, then in to the spot
      const pts = [], from = atCouch(a.x, a.y), to = atCouch(x, y);
      if (from && to) pts.push([a.x, COUCH_Y], [x, COUCH_Y], [x, y]);
      else {
        if (from) pts.push([a.x, COUCH_Y], [COUCH_X, COUCH_Y], [COUCH_X, LANE]);
        else if (a.y < LANE - 2 && Math.abs(x - a.x) > 6) pts.push([a.x, LANE]);
        if (to) pts.push([COUCH_X, LANE], [COUCH_X, COUCH_Y], [x, COUCH_Y], [x, y]);
        else if (y < LANE - 2 && Math.abs(x - a.x) > 6) { pts.push([x, LANE]); pts.push([x, y]); } else pts.push([x, y]);
      }
      a.path = detour(a.x, a.y, pts);
    }
    function walkTo(a, x, y, then) { routeTo(a, x, y); a.state = 'walk'; a.after = then || null; }
    function freeSpot(a) {
      for (let k = 0; k < 24; k++) {
        const y = LANE + 6 + Math.random() * (FLOOR_MAX - LANE - 6), [lo, hi] = WORLD.floorX(y, 18);
        // mostly stay in the part of the loft you're in, sometimes wander over to another
        let x;
        if (a && Math.random() < 0.65) { const z = WORLD.ZONES[WORLD.zoneAt(a.x, a.y)]; x = Math.max(lo, Math.min(hi, z.x0 + 14 + Math.random() * (z.x1 - z.x0 - 28))); }
        else x = lo + Math.random() * (hi - lo);
        if (!blocked(x, y) && agents.every((o) => Math.hypot(o.x - x, o.y - y) > 26 && (!o.path.length || Math.hypot(o.path[o.path.length - 1][0] - x, o.path[o.path.length - 1][1] - y) > 26))) return [x, y];
      }
      return [WORLD.W / 2, LANE + 14];
    }
    function stand(a) { release(a); a.state = 'idle'; a.pose = 'idle'; a.task = null; a.food = null; a.face = 'normal'; a.wait = 1.5 + Math.random() * 3; a.status = 'Chilling'; }
    // is anyone standing (or heading) within r of (x, y)?
    function crowdAt(a, x, y, r) { return agents.some((o) => { if (o === a || (o.state === 'sleep' && o.sleepAt && o.sleepAt.kind !== 'couch')) return false; const e = o.state === 'walk' ? (o.path.length ? o.path[o.path.length - 1] : null) : [o.x, o.y]; return e && Math.hypot(e[0] - x, e[1] - y) < r; }); }
    // start something on the spot, but step aside first if that spot is on top of someone
    function inPlace(a, fn) {
      if (!crowdAt(a, a.x, a.y, 12)) { a.path = []; fn(); return [a.x, a.y]; }
      for (const dx of [18, -18, 32, -32, 46, -46]) { const x = roomClamp(a.x + dx, Math.max(a.y, LANE), a.x); if (Math.abs(x - a.x) > 10 && !crowdAt(a, x, Math.max(a.y, LANE), 14)) { walkTo(a, x, Math.max(a.y, LANE), fn); return [x, Math.max(a.y, LANE)]; } }
      const [x, y] = freeSpot(a); walkTo(a, x, y, fn); return [x, y];
    }
    function busy(a) { return a.state === 'task' || a.state === 'walk' || a.state === 'sleep' || a.partner; }

    // ---------------- tasks: a task is { kind, until, onEnd }
    function doTask(a, kind, secs, opts = {}) {
      a.state = 'task'; a.task = { kind, until: S.t + secs, ...opts }; a.anim = 0;
      if (opts.status) a.status = opts.status;
    }

    // ---------------- autonomous life
    function think(a) {
      if (S.night > 0.5) return goSleep(a);
      const free = agents.filter((o) => o !== a && o.state === 'idle' && !o.partner && !o.training && !o.talking);
      const r = Math.random();
      if (r < 0.26 && free.length) return chat(a, rnd(free));
      if (r < 0.48) return snack(a);
      if (r < 0.62) return couch(a);
      if (r < 0.7 && !claims.mirror) { claim(a, 'mirror'); return walkTo(a, SPOTS.mirror.x + (Math.random() * 6 - 3), SPOTS.mirror.y, () => { a.facing = 0; doTask(a, 'pose', 2.6, { pose: 'flex', face: 'smug', status: 'Mirror check' }); emote(a, 'spark', 1.4); }); }
      const [x, y] = freeSpot(a);
      walkTo(a, x, y, () => stand(a));
    }
    function snack(a) {
      if (claims.fridge) { const [x, y] = freeSpot(a); return walkTo(a, x, y, () => stand(a)); }
      claim(a, 'fridge');
      a.status = 'Getting a snack';
      walkTo(a, SPOTS.fridge.x, SPOTS.fridge.y, () => {
        // the door is hinged on the left: stand by the handle, turn into the fridge and reach in
        S.fridgeOpenUntil = S.t + 2.3; a.facing = 0; kitkat.heardFridge(a);
        doTask(a, 'pose', 2.2, { pose: 'reach', face: 'happy', yaw: -126, status: 'Raiding the fridge', onEnd: () => {
          a.food = rnd(FOODS);
          release(a);
          const ci = Math.random() < 0.5 ? SPOTS.counter.findIndex((q, k) => !claims['counter' + k] && agents.every((o) => o === a || Math.hypot(o.x - q.x, o.y - q.y) > 12)) : -1;
          const c = ci >= 0 ? SPOTS.counter[ci] : null;
          if (c) { claim(a, 'counter' + ci); walkTo(a, c.x, c.y, () => eat(a, 'idle')); }
          else { const seat = openSeat(a); if (seat) walkTo(a, seat.x, seat.y, () => eat(a, 'sit')); else { const [x, y] = freeSpot(a); walkTo(a, x, y, () => eat(a, 'idle')); } }
        } });
      });
    }
    function eat(a, base) {
      const n = { banana: 'a banana', shake: 'a protein shake', apple: 'an apple', drum: 'a drumstick' }[a.food] || 'a snack';
      a.status = `Eating ${n}`;
      doTask(a, 'eat', 5 + Math.random() * 3, { base, onEnd: () => { a.food = null; if (Math.random() < 0.4) emote(a, 'heart', 1.2); stand(a); } });
    }
    const claims = {};
    const claim = (a, key) => { release(a); claims[key] = a.id; a.claim = key; };
    function release(a) { if (a.claim && claims[a.claim] === a.id) delete claims[a.claim]; a.claim = null; }
    function openSeat(a) {
      const i = SPOTS.couch.findIndex((s, k) => !claims['couch' + k] && agents.every((o) => o === a || Math.hypot(o.x - s.x, o.y - s.y) > 10));
      if (i < 0) return null;
      if (a) claim(a, 'couch' + i);
      return SPOTS.couch[i];
    }
    function couch(a) {
      const seat = openSeat(a); if (!seat) return walkTo(a, ...freeSpot(a), () => stand(a));
      walkTo(a, seat.x, seat.y, () => { a.status = 'Watching TV'; doTask(a, 'sit', 8 + Math.random() * 6, { onEnd: () => stand(a) }); });
    }
    function chat(a, b) {
      a.partner = b; b.partner = a;
      let my = clamp(Math.max(a.y, b.y, LANE + 10), LANE + 8, FLOOR_MAX - 4), mx = roomClamp((a.x + b.x) / 2, my, Math.random() < 0.5 ? a.x : b.x, 28);
      // find a patch of floor nobody else is using
      const clear = (x, y) => agents.every((o) => o === a || o === b || (Math.hypot(o.x - (x - 13), o.y - y) > 16 && Math.hypot(o.x - (x + 13), o.y - y) > 16 && (!o.path.length || Math.hypot(o.path[o.path.length - 1][0] - x, o.path[o.path.length - 1][1] - y) > 30)));
      for (let k = 0; k < 24 && !clear(mx, my); k++) { my = clamp(LANE + 8 + Math.random() * (FLOOR_MAX - LANE - 12), LANE + 8, FLOOR_MAX - 4); mx = roomClamp(mx + (Math.random() * 80 - 40), my, k < 12 ? mx : Math.random() * W, 28); }
      let arrived = 0;
      const go = () => { if (++arrived < 2 || a.partner !== b || b.partner !== a) return; converse(a, b); };
      a.status = b.status = 'Chatting';
      walkTo(a, mx - 13, my, go); walkTo(b, mx + 13, my, go);
    }
    function converse(a, b) {
      a.facing = 1; b.facing = -1;
      const lines = [[a, rnd(SMALL)], [b, rnd(REPLY)]];
      if (Math.random() < 0.5) lines.push([a, rnd(REPLY)]);
      let k = 0;
      doTask(a, 'chat', 99); doTask(b, 'chat', 99);
      const next = () => {
        if (a.partner !== b || b.partner !== a || !a.task || !b.task) return;
        if (k < lines.length) { const [who, txt] = lines[k++]; say(who, txt, 'chat', 2.1); if (who.task) who.task.talkUntil = S.t + 1.4; timer(2.3, next); return; }
        const five = Math.random() < 0.45;
        if (five) { a.task = { kind: 'pose', until: S.t + 0.9, pose: 'five' }; b.task = { kind: 'pose', until: S.t + 0.9, pose: 'five', facing: -1 }; timer(0.35, () => burst((a.x + b.x) / 2, a.y - 44, 'spark', 8)); }
        timer(five ? 1 : 0.2, () => { if (a.partner === b) { a.partner = b.partner = null; stand(a); stand(b); } });
      };
      next();
    }
    function goSleep(a) {
      a.status = 'Heading to bed';
      const s = a.sleepSpot;
      if (s.startsWith('bed')) { const i = +s.slice(3); const spot = SPOTS.beds[i]; walkTo(a, spot.x, LANE, () => { a.state = 'sleep'; a.sleepAt = { kind: 'bed', i }; BEDS[i].who = a.id; a.x = spot.x; a.y = LY.beds[i].sortY; a.status = 'Sleeping'; }); }
      else if (s === 'bag' || s === 'mat') {
        const L = LY[s], label = s === 'mat' ? 'Asleep on his futon' : 'Sleeping';
        walkTo(a, L.x, s === 'mat' ? L.standY : L.sortY + 6, () => {
          // roll it out, straighten the quilt, get in
          a.status = 'Rolling out the futon'; fbed[s] = Math.max(1, fbed[s]);
          for (const o of agents) {
            if (o === a) continue;
            if (o.state === 'walk') o.path = detour(o.x, o.y, o.path);
            // (someone standing right where it goes steps out of the way)
            else if (o.state === 'idle' && !o.partner && !o.talking && inside(LY.beddings[s], o.x, o.y)) { const [x, y] = freeSpot(o); walkTo(o, x, y, () => stand(o)); }
          }
          doTask(a, 'pose', 0.8, { pose: 'reach', yaw: 180, status: 'Rolling out the futon', onEnd: () => {
            fbed[s] = 2;
            doTask(a, 'pose', 0.8, { pose: 'reach', yaw: 180, status: 'Making the bed', onEnd: () => { if (S.night < 0.5) { rollUp(s); stand(a); return; } a.state = 'sleep'; a.sleepAt = { kind: s }; a.x = L.x; a.y = L.sortY; a.status = label; } });
          } });
        });
      }
      else { const k = s === 'couch0' ? 0 : 1; const seat = SPOTS.couch[k]; const sitter = agents.find((o) => o !== a && claims['couch' + k] === o.id); if (sitter) { interrupt(sitter); if (S.night > 0.5) goSleep(sitter); else stand(sitter); } kitkat.shoo('couch' + k); claim(a, 'couch' + k); walkTo(a, seat.x, seat.y, () => { a.state = 'sleep'; a.sleepAt = { kind: 'couch' }; a.status = 'Asleep on the couch'; }); }
    }
    // straight to bed, no walk (opening the clubhouse in the middle of the night)
    function sleepNow(a) {
      if (a.training) return;
      interrupt(a);
      const s = a.sleepSpot;
      a.path = []; a.yaw = 0; a.yawT = 0;
      if (s.startsWith('bed')) { const i = +s.slice(3); const spot = SPOTS.beds[i]; if (BEDS[i].who && BEDS[i].who !== a.id) { goSleep(a); return; } a.state = 'sleep'; a.sleepAt = { kind: 'bed', i }; BEDS[i].who = a.id; a.x = spot.x; a.y = LY.beds[i].sortY; a.status = 'Sleeping'; }
      else if (s === 'bag' || s === 'mat') { const L = LY[s]; a.state = 'sleep'; a.sleepAt = { kind: s }; a.x = L.x; a.y = L.sortY; a.status = s === 'mat' ? 'Asleep on his futon' : 'Sleeping'; }
      else { const k = s === 'couch0' ? 0 : 1; const seat = SPOTS.couch[k]; const sitter = agents.find((o) => o !== a && claims['couch' + k] === o.id); if (sitter) interrupt(sitter); kitkat.shoo('couch' + k); claim(a, 'couch' + k); a.x = seat.x; a.y = seat.y; a.state = 'sleep'; a.sleepAt = { kind: 'couch' }; a.status = 'Asleep on the couch'; }
    }
    // up: the quilt's thrown back, and if it's morning the futon gets rolled up again
    function rollUp(k) {
      fbed[k] = 2;
      const back = () => { if (agents.some((a) => a.state === 'sleep' && a.sleepAt && a.sleepAt.kind === k)) { fbed[k] = 0; return; } if (S.night > 0.5 && agents.some((a) => a.sleepSpot === k)) { timer(2, back); return; } fbed[k] = 1; timer(0.6, () => { if (fbed[k] === 1) fbed[k] = 0; }); };
      timer(1.7, back);
    }
    function wake(a, groggy) {
      if (a.state !== 'sleep') return;
      release(a);
      if (a.sleepAt.kind === 'bed') { BEDS[a.sleepAt.i].who = null; a.y = LANE; }
      const fb = a.sleepAt.kind === 'bag' || a.sleepAt.kind === 'mat' ? a.sleepAt.kind : null;
      if (fb) { a.y = fb === 'mat' ? LY.mat.standY : LY.bag.sortY + 6; if (groggy) rollUp(fb); else fbed[fb] = 2; }
      a.state = 'idle'; a.sleepAt = null;
      if (!groggy) { doTask(a, 'pose', 1.6, { pose: 'stretch', face: 'blink', status: 'Waking up', onEnd: () => {
          if (!fb) return stand(a);
          // and the futon gets rolled up again
          doTask(a, 'pose', 0.7, { pose: 'reach', yaw: 180, status: 'Rolling up the futon', onEnd: () => {
            if (S.night > 0.5) { a.state = 'idle'; a.wait = 0.2; return; }
            fbed[fb] = 1; doTask(a, 'pose', 0.7, { pose: 'reach', yaw: 180, status: 'Rolling up the futon', onEnd: () => { if (S.night < 0.5) fbed[fb] = 0; stand(a); } });
          } });
        } }); say(a, rnd(['*yawn*', 'morning squad', 'gm ☀️', 'up and at it']), 'chat', 2); }
    }

    // ---------------- timers
    const timers = [];
    function timer(sec, fn) { timers.push({ at: S.t + sec, fn }); }

    // ---------------- particles
    function burst(x, y, type, n = 20) {
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2, sp = 20 + Math.random() * 50;
        S.particles.push({ type, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - (type === 'confetti' ? 60 : 20), life: 1.2 + Math.random() * 1.2, age: 0, c: rnd(['#ef4444', '#f97316', '#fde047', '#22c55e', '#3b82f6', '#a855f7', '#f9a8d4', '#ffffff']) });
      }
    }
    function floatText(x, y, text, color) { S.floaters.push({ x, y, text, color, age: 0, life: 2 }); }

    // ---------------- public events
    function interrupt(a) {
      release(a); a.talking = null; a.hurry = 1;
      if (a.partner) { const p = a.partner; a.partner = null; p.partner = null; if (p.state !== 'sleep') { p.path = []; stand(p); } }
      if (a.state === 'sleep') wake(a, true);
      a.food = null; a.task = null; a.state = 'idle'; a.path = [];
    }
    // ---- Talk that Talk. One at a time: whoever's talking walks right up to the person it's for, says it, waits for
    // the reaction, and only then does the next one start (so an answer never cuts off the line it's answering).
    // If something pulls the speaker away on the way over, they set off again; the line always gets said.
    const talks = []; let cur = null;
    function talk(kind, fromId, toId, said) {
      if (!TALK[kind] || !byId[fromId] || !byId[toId] || fromId === toId) return false;
      talks.push({ kind, from: fromId, to: toId, said: said || '', at: S.t }); if (talks.length > 8) talks.shift();
      return true;
    }
    const nameTo = (b) => (b.id === 'you' ? 'you' : b.name);
    // the person it's for stops what they're doing and waits (someone training or asleep just stays there)
    function holdFor(c, b) {
      if (b.talking === c || b.state === 'sleep' || b.training) return;
      const seated = b.state === 'task' && b.task && (b.task.kind === 'sit' || (b.task.kind === 'eat' && b.task.base === 'sit')), held = b.claim;
      interrupt(b); if (held && seated) claim(b, held);
      b.talking = c; c.seated = seated;
      doTask(b, 'pose', 600, { pose: seated ? 'sit' : 'idle', status: 'Hanging out' });
    }
    function setOff(c) {
      const a = byId[c.from], b = byId[c.to]; c.tries = (c.tries || 0) + 1;
      interrupt(a); holdFor(c, b);
      // a spot beside them that's clear (and not squashed onto them by a wall)
      // (someone on their way to a station: meet them there)
      const bx = b.training ? SPOTS[b.trainAt].x : b.x, by = b.training ? SPOTS[b.trainAt].y : b.y;
      const ty = clamp(b.state === 'sleep' || by < LANE ? Math.max(LANE + 4, by) : by, LANE, FLOOR_MAX), s0 = a.x < bx ? -1 : 1;
      let tx = null;
      for (const [sd, dd] of [[s0, 25], [-s0, 25], [s0, 36], [-s0, 36], [s0, 50], [-s0, 50], [s0, 64], [-s0, 64]]) { const x = roomClamp(bx + sd * dd, ty, bx); if (Math.abs(x - bx) >= 18 && !blocked(x, ty) && !agents.some((o) => o !== a && o !== b && o.state !== 'walk' && Math.hypot(o.x - x, o.y - ty) < 13)) { tx = x; break; } }
      if (tx === null) tx = roomClamp(bx + (bx < W / 2 ? 30 : -30), ty, bx);
      c.phase = 'go'; a.talking = c; a.hurry = 1.7;
      a.status = `Going to ${c.kind === 'mock' ? 'roast' : c.kind} ${nameTo(b)}`;
      focus(b.x, 2); S.follow = null; follow(a.id, b.id, 2, 20);
      walkTo(a, tx, ty, () => {
        // they're still on their way to the rack: wait there for them
        if (b.training && b.state === 'walk') { c.phase = 'wait'; c.until = S.t + 7; a.facing = Math.sign(b.x - a.x) || 1; doTask(a, 'pose', 600, { pose: 'idle', status: a.status }); return; }
        reach(c);
      });
      a.talking = c; a.hurry = 1.7;
    }
    // there? then say it. They've wandered off in the meantime: after them
    function reach(c) { const a = byId[c.from], b = byId[c.to]; if (c.tries < 6 && Math.abs(a.x - b.x) > 72) setOff(c); else sayIt(c); }
    function sayIt(c) {
      const a = byId[c.from], b = byId[c.to], kind = c.kind, T = TALK[kind], side = a.x < b.x ? -1 : 1;
      holdFor(c, b); a.hurry = 1; a.talking = c; c.phase = 'say'; c.t0 = S.t; c.until = S.t + 4.4;
      const line = c.said || rnd(T.lines).replace('{him}', b.cfg.gender === 'f' ? 'HER' : 'HIM'), secs = clamp(1.8 + line.length * 0.045, 3, 4.6); c.until = S.t + Math.max(4.4, secs + 0.8);
      log(`${a.name} ${{ nudge: 'nudged', flex: 'flexed on', taunt: 'taunted', mock: 'roasted', glaze: 'glazed' }[kind]} ${nameTo(b)}`, kind, a.id);
      S.follow = null; focus((a.x + b.x) / 2, 2, 5); a.facing = -side;
      doTask(a, 'pose', 600, { pose: kind === 'flex' ? 'flex' : kind === 'glaze' ? 'clap' : kind === 'nudge' ? 'wave' : 'idle', face: { flex: 'smug', taunt: 'smug', mock: 'laugh', glaze: 'happy', nudge: 'talk' }[kind], talk: true, status: 'Talking that talk' });
      say(a, line, kind, secs);
      if (kind === 'flex') burst(a.x, a.y - 40, 'spark', 14);
      if (kind === 'glaze') { for (let i = 0; i < 6; i++) timer(i * 0.18, () => S.particles.push({ type: 'heart', x: b.x + (Math.random() * 20 - 10), y: b.y - 50, vx: Math.random() * 10 - 5, vy: -16, life: 1.6, age: 0, c: '#f472b6' })); }
      if (kind === 'mock') timer(0.6, () => burst(b.x, b.y - 52, 'fire', 10));
      timer(1.6, () => {
        if (cur !== c || !byId[c.to]) return;
        if (b.state === 'sleep') { emote(b, '!', 1.4); say(b, rnd(['…it’s 2am', 'zzz… go away', 'tomorrow. ZZZ']), 'chat', 2.6); return; }
        const rface = { nudge: 'shock', flex: 'shock', taunt: 'angry', mock: 'shock', glaze: 'happy' }[kind];
        b.facing = side;
        if (b.training) b.faceOverride = { face: rface, until: S.t + 2.4 };
        else if (b.talking === c) doTask(b, 'pose', 600, { pose: c.seated ? 'sit' : 'idle', face: rface, status: 'Reacting' });
        emote(b, { nudge: '!', flex: '!', taunt: 'anger', mock: 'sweat', glaze: 'heart' }[kind], 2);
        say(b, rnd(T.reply), 'chat', 2.6);
      });
    }
    // back to whatever they were up to
    function doneTalking(a, c) {
      if (!a || a.talking !== c) return;
      a.talking = null; a.hurry = 1;
      if (a.training) return backToTraining(a);
      if (S.night > 0.5) { a.task = null; a.state = 'idle'; a.wait = 0.4; return; }
      stand(a);
    }
    function tickTalk() {
      if (!cur) {
        // nobody gets pulled out of a PR or their move-in for this
        const i = talks.findIndex((c) => !byId[c.from] || !byId[c.to] || !(byId[c.from].big > S.t || byId[c.to].big > S.t));
        if (i < 0) return;
        const c = talks.splice(i, 1)[0]; if (!byId[c.from] || !byId[c.to]) return;
        cur = c; setOff(c); return;
      }
      const c = cur, a = byId[c.from], b = byId[c.to];
      if (!a || !b) { cur = null; if (a) doneTalking(a, c); if (b) doneTalking(b, c); return; }
      if (c.phase === 'go') {
        if (a.big > S.t) return;
        if (a.talking !== c || a.state !== 'walk') { if (c.tries < 5) setOff(c); else { interrupt(a); a.talking = c; sayIt(c); } }
        else if (b.talking !== c && b.state !== 'sleep' && !b.training) { if (Math.hypot(a.x - b.x, a.y - b.y) > 60 && c.tries < 5) setOff(c); else holdFor(c, b); }
      } else if (c.phase === 'wait') {
        if (a.talking !== c) setOff(c); else if (b.state !== 'walk' || S.t > c.until) reach(c);
      } else if (S.t >= c.until) {
        cur = null; doneTalking(a, c);
        const nudged = c.kind === 'nudge' && b.talking === c && !b.training && !c.seated && S.night < 0.5;
        doneTalking(b, c); if (nudged) jog(b.id);
      }
    }
    // a nudge gets you moving: a few seconds on the treadmill (not a workout: nothing's logged, no gains)
    function jog(id) {
      const a = byId[id]; if (!a || claims.tread || agents.some((o) => o.training && o.trainAt === 'tread')) return;
      claim(a, 'tread'); a.status = 'Fine, a quick jog'; const sp = SPOTS.tread;
      walkTo(a, sp.x, sp.y, () => { a.facing = 0; a.status = 'Quick jog'; doTask(a, 'jog', 8, { onEnd: () => stand(a) }); });
    }
    function train(id, ex = 'squat', secs = 12, quiet = false, label = '', since = 0) {
      const a = byId[id]; if (!a) return;
      interrupt(a); a._toBuild = undefined; a.liveSince = since || 0; a.trainLabel = label; a.trainEnd = S.t + secs;
      const spot = SPOTS[ex];
      const holder = agents.find((o) => o !== a && o.training && o.trainAt === ex);
      if (holder) ex = ['squat', 'curl', 'tread'].find((e) => !agents.some((o) => o.training && o.trainAt === e)) || ex;
      const jogger = ex === 'tread' && agents.find((o) => o !== a && claims.tread === o.id); if (jogger) { interrupt(jogger); stand(jogger); }
      const sp = SPOTS[ex];
      a.training = true; a.trainAt = ex; a.status = `Training · ${label || sp.label}`;
      if (!quiet) log(`${a.name === 'You' ? 'You' : a.name} started a workout`, 'train', a.id);
      focus(sp.x, 2); follow(a.id, null, 2, 10);
      atStation(a, secs, true);
      return spot;
    }
    function atStation(a, secs, fans) {
      const sp = SPOTS[a.trainAt];
      walkTo(a, sp.x, sp.y, () => {
        a.facing = 0;
        doTask(a, 'train', secs, { pose: sp.pose, onEnd: () => finishTraining(a, a._toBuild) });
        // squadmates cheer
        if (fans) timer(2.2, () => { if (a.training) cheer(a); });
      });
    }
    // after stepping away to say something: back to the same station, for whatever time was left
    function backToTraining(a) { a.task = null; a.state = 'idle'; a.status = `Training · ${a.trainLabel || SPOTS[a.trainAt].label}`; atStation(a, Math.max(4, a.trainEnd - S.t), false); }
    function cheer(a, big = false) {
      const fans = agents.filter((o) => o !== a && !o.training && !o.talking && o.state !== 'sleep' && (big || (o.state === 'idle' && !o.partner)));
      if (big) fans.forEach((f) => interrupt(f));
      fans.slice(0, big ? 4 : 1).forEach((f, i) => {
        timer(i * 0.25, () => {
          if (f.talking || f.training || f.state === 'sleep') return;
          if (f.partner || f.state !== 'idle') { if (!big) return; interrupt(f); }
          f.facing = f.x < a.x ? 1 : -1; inPlace(f, () => { f.facing = f.x < a.x ? 1 : -1; doTask(f, 'pose', 2.4, { pose: big ? 'cheer' : 'clap', face: 'laugh', onEnd: () => stand(f) }); }); say(f, rnd(big ? ["LET'S GOOO", 'PR!!! 🔥', 'beast mode', 'HE’S HIM'] : ['LET’S GO', 'up up UP', 'light weight!', 'you got this']), 'chat', 2); });
      });
    }
    function finishTraining(a, toBuild) {
      a.training = false; a.trainAt = null; a._toBuild = undefined;
      // gains only once a day: a second workout that day finishes without growing
      const known = toBuild !== undefined && toBuild !== null, grows = a._fakeGains || (known && toBuild > a.build + 0.0015);
      a._fakeGains = false;
      if (known) { a.morph = { from: a.build, to: clamp(toBuild, 0, 2), t0: S.t, dur: 1.2 }; }
      floatText(a.x, a.y - 20, grows ? '+GAINS' : 'DONE', grows ? '#4ade80' : '#e4e4e7'); a.flash = { t0: S.t, c: grows ? '#a3e635' : '#e4e4e7' }; burst(a.x, a.y - 30, 'spark', grows ? 16 : 8);
      log(`${a.name === 'You' ? 'You' : a.name} finished a workout${grows ? ' · +gains' : ''}`, grows ? 'gain' : 'train', a.id);
      emote(a, 'spark', 1.2);
      doTask(a, 'pose', 1.4, { pose: 'flex', face: 'happy', onEnd: () => stand(a) });
    }
    function pr(id, value, lift, toBuild) {
      const a = byId[id]; if (!a) return;
      a.big = S.t + 18;
      const entry = S.pr.find((e) => (e.id ? e.id === a.id : e.name === a.name.toUpperCase())) || (S.pr.push({ id: a.id, name: a.name.toUpperCase(), v: 135 }), S.pr[S.pr.length - 1]);
      const startPR = () => {
        const nv = value !== undefined && value !== null ? Math.round(value) : entry.v + 10;
        timer(3.0, () => {
          S.follow = null; focus(a.x, 3, 6);
          entry.v = Math.max(entry.v, nv); S.pr.sort((p, q) => q.v - p.v); S.prFlash = { name: entry.name, until: S.t + 4 }; S.tvFlash = S.t + 4;
          burst(a.x, a.y - 30, 'confetti', 60);
          for (let i = 1; i < 5; i++) timer(i * 0.25, () => burst(a.x + (Math.random() * 60 - 30), a.y - 70, 'confetti', 24));
          for (let i = 0; i < 70; i++) S.particles.push({ type: 'confetti', x: a.x + (Math.random() * 180 - 90), y: 8 + Math.random() * 30, vx: Math.random() * 16 - 8, vy: 10 + Math.random() * 30, life: 3 + Math.random() * 1.5, age: 0, c: rnd(['#ef4444', '#f97316', '#fde047', '#22c55e', '#3b82f6', '#a855f7', '#f9a8d4', '#ffffff']) });
          a.task = { kind: 'pose', until: S.t + 2.6, pose: 'flex', face: 'laugh', onEnd: () => finishTraining(a, toBuild) };
          say(a, rnd(['NEW PR!!! 💥', `${nv}. let’s GO`, 'I’M HIM 🔥']), 'flex', 2.8);
          kitkat.noise(a.x, true);
          log(`${a.name === 'You' ? 'You' : a.name} hit a ${lift ? `${lift} ` : 'squat '}PR · ${nv}`, 'pr', a.id);
          a.flash = { t0: S.t, c: '#fde047' };
          cheer(a, true);
        });
      };
      if (a.training && a.state === 'task') startPR();
      else { focus(SPOTS.squat.x, 3, 4); train(id, 'squat', 30, true); S.follow = { id: a.id, prio: 3, until: S.t + 12 }; let n = 0; const iv = () => { if (byId[id] !== a) return; if ((a.training && a.state === 'task' && a.task && a.task.kind === 'train') || (n > 3 && !a.training && a.state !== 'walk') || ++n > 60) startPR(); else timer(0.3, iv); }; timer(0.3, iv); }
    }
    function skip(id, toBuild) {
      const a = byId[id]; if (!a) return;
      interrupt(a);
      const from = a.build, to = clamp(toBuild !== undefined && toBuild !== null ? toBuild : a.build - 0.35, 0, 2);
      S.follow = null; focus(a.x, 3, 4);
      a.status = 'Losing gains';
      doTask(a, 'pose', 3, { pose: 'slouch', face: 'sad', onEnd: () => stand(a) });
      emote(a, 'sweat', 2.6);
      say(a, rnd(['where did my gains go…', 'my arms… 😭', 'one skipped day and THIS?', 'should’ve trained…']), 'chat', 2.8);
      a.morph = { from, to, t0: S.t, dur: 1.6 };
      floatText(a.x, a.y - 20, '-GAINS', '#f87171'); a.flash = { t0: S.t, c: '#f87171' };
      log(`${a.name === 'You' ? 'You' : a.name} missed training · lost gains`, 'loss', a.id);
      const heckler = agents.find((o) => o !== a && o.state === 'idle' && !o.talking && o.cfg.build > 1.5);
      if (heckler) timer(1.8, () => { if (heckler.state !== 'idle' || heckler.partner || heckler.talking || heckler.training) return; heckler.facing = heckler.x < a.x ? 1 : -1; inPlace(heckler, () => { heckler.facing = heckler.x < a.x ? 1 : -1; doTask(heckler, 'pose', 2, { pose: 'idle', face: 'laugh', onEnd: () => stand(heckler) }); }); say(heckler, rnd(['skipped leg day? 💀', 'deflated lol', 'the gym missed you']), 'mock', 2.4); });
    }
    // the sky outside (0 day .. 1 night, through golden hour, sunset and twilight): what you see and how the room
    // is lit. Lights out (setNight) is separate: that's when everyone goes to bed
    function setSky(tw, o = {}) { S.tw = clamp(tw, 0, 1); if (o.instant) S.twT = S.tw; }
    function setNight(on, o = {}) {
      const was = S.night > 0.5; S.night = on ? 1 : 0;
      if (o.instant) { fbed.bag = fbed.mat = 0; kitkat.settle(on); } else if (was !== on) kitkat.night(on);
      if (on) { if (!clock) { S.hour = 23; S.minute = 30; } agents.forEach((a) => { if (!a.training) { if (o.instant) sleepNow(a); else { interrupt(a); goSleep(a); } } }); if (o.instant) S.nightT = 1; if (!o.quiet) log('Lights out in the clubhouse', 'night'); }
      else { if (!clock) { S.hour = 7; S.minute = 30; } agents.forEach((a, i) => timer(0.3 + i * 0.5, () => wake(a))); if (!o.quiet) log('Morning. Everyone’s up', 'day'); }
    }
    // the app's extras: people joining and leaving, a workout that ends (live or seen after the fact),
    // real gains, the race on the gym screen and the PR board from real numbers
    function addAgent(c) {
      if (byId[c.id]) return byId[c.id];
      const a = mkAgent(c, agents.length); agents.push(a); byId[a.id] = a;
      if (S.night > 0.5) { a.wait = 0.2; }
      return a;
    }
    // someone new moves in (their avatar was just made): a burst, a wave, the squad cheers
    function arrive(id, line) {
      const a = byId[id]; if (!a) return;
      interrupt(a);
      S.follow = null; focus(a.x, 3, 5);
      burst(a.x, a.y - 30, 'confetti', 46); burst(a.x, a.y - 34, 'spark', 14);
      a.flash = { t0: S.t, c: '#fde047' };
      emote(a, 'heart', 2); a.big = S.t + 3; kitkat.noise(a.x, false);
      doTask(a, 'pose', 2.6, { pose: 'wave', face: 'laugh', status: 'Just moved in', onEnd: () => stand(a) });
      say(a, line || rnd(['I’m in 👋', 'what’s good squad', 'new fit who dis', 'let’s get it 💪']), 'chat', 2.8);
      log(`${a.name === 'You' ? 'You' : a.name} moved into the club`, 'gain', a.id);
      timer(0.9, () => cheer(a, false));
    }
    function removeAgent(id) {
      const a = byId[id]; if (!a) return;
      interrupt(a); release(a);
      for (const b of BEDS) if (b.who === id) b.who = null;
      for (const o of agents) if (o.partner === a) { o.partner = null; if (o.state === 'task') stand(o); }
      if (S.follow && (S.follow.id === id || S.follow.to === id)) S.follow = null;
      agents.splice(agents.indexOf(a), 1); delete byId[id];
    }
    function finish(id, toBuild) {
      const a = byId[id]; if (!a) return;
      if (a.training && a.state === 'task' && a.task && a.task.kind === 'train') { a._toBuild = toBuild; a.task.until = S.t; return; }
      if (a.state === 'sleep') { if (toBuild !== undefined && toBuild !== null) { a.build = clamp(toBuild, 0, 2); a.cfg.build = a.build; } return; }
      interrupt(a);
      finishTraining(a, toBuild);
    }
    function setRace(vals) { S.race = vals || null; }
    function setPR(list) { S.pr = (list || []).map((e) => ({ ...e })).sort((p, q) => q.v - p.v); }
    function wakeAll() { agents.forEach((a, i) => timer(0.3 + i * 0.5, () => wake(a))); }
    function setBuild(id, v) { const a = byId[id]; if (a) { a.build = v; a.cfg.build = v; } }
    function setCfg(id, cfg, quiet) { const a = byId[id]; if (a) { a.cfg = { ...cfg, build: a.build }; if (a.state !== 'sleep' && !quiet) { burst(a.x, a.y - 30, 'spark', 10); } } }

    // ---------------- the cat
    const kitkat = CATLIFE.create({ S, agents, claims, SPOTS, LY, LANE, FLOOR_MAX, WORLD, BEDS, detour, blocked, timer });
    const left = { bag: 0, mat: 0 };

    // ---------------- update
    function update(dt) {
      S.t += dt;
      if (clock) { const d = clock(); S.hour = d.getHours(); S.minute = d.getMinutes() + d.getSeconds() / 60; }
      else { S.minute += dt * 0.5; if (S.minute >= 60) { S.minute -= 60; S.hour = (S.hour + 1) % 24; } }
      S.nightT += (S.night - S.nightT) * Math.min(1, dt * 1.6);
      S.twT += (S.tw - S.twT) * Math.min(1, dt * 1.2);
      for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= S.t) { const t = timers.splice(i, 1)[0]; t.fn(); }
      for (const a of agents) {
        if (a.morph) { const k = clamp((S.t - a.morph.t0) / a.morph.dur, 0, 1); const e = 1 - Math.pow(1 - k, 3); a.build = a.morph.from + (a.morph.to - a.morph.from) * e; a.cfg.build = Math.round(a.build * 20) / 20; if (k >= 1) a.morph = null; }
        const pumpTarget = a.training && a.state === 'task' ? 0.15 : 0;
        a.pump += (pumpTarget - a.pump) * Math.min(1, dt * 0.8);
        if (a.bubble && a.bubble.until < S.t) a.bubble = null;
        if (a.emote && a.emote.until < S.t) a.emote = null;
        a.anim += dt;
        // where should this body face, and turn toward it
        let yt;
        if (a.state === 'walk') { yt = a.walkYaw; a.stillFor = 0; }
        else if (a.state === 'sleep') yt = 0;
        else if (a.state === 'task' && a.task && a.task.yaw !== undefined) yt = a.task.yaw;
        else if (a.state === 'task' && a.task && (a.task.kind === 'train' || a.task.kind === 'jog')) yt = a.task.kind === 'jog' || a.task.pose === 'run' ? 72 : 0;
        else if (a.state === 'task' && a.task && (a.task.kind === 'sit' || a.task.pose === 'sit' || a.task.base === 'sit')) yt = 0;
        else if (a.state === 'task' && a.task && a.task.facing) yt = a.task.facing * 40;
        else if (a.facing && (a.partner || (a.state === 'task' && a.task && (a.task.kind === 'chat' || a.task.kind === 'pose')))) yt = a.facing * 40;
        else { a.stillFor += dt; yt = a.stillFor < 0.9 ? a.yaw : a.stillFor < 6 ? Math.sign(a.yaw) * Math.min(Math.abs(a.yaw), 18) * (Math.abs(a.yaw) > 100 ? 0 : 1) : 0; }
        a.yawT = yt;
        const dd = angDiff(a.yaw, a.yawT), step = 520 * dt;
        a.yaw = Math.abs(dd) <= step ? a.yawT : a.yaw + Math.sign(dd) * step;
        if (a.yaw > 180) a.yaw -= 360; if (a.yaw < -180) a.yaw += 360;
        if (a.state === 'walk') {
          const p = a.path[0];
          if (!p) {
            // arrived on top of someone who got there first: take the next free spot over, then carry on
            if ((a.dodge || 0) < 2 && crowdAt(a, a.x, a.y, 8)) { a.dodge = (a.dodge || 0) + 1; const f0 = a.after; for (const dx of [16, -16, 28, -28]) { const x = roomClamp(a.x + dx, a.y, a.x); if (!crowdAt(a, x, a.y, 12)) { a.facing = dx > 0 ? -1 : 1; walkTo(a, x, a.y, f0); break; } } if (a.state === 'walk' && a.path.length) continue; }
            a.dodge = 0; a.state = 'idle'; const f = a.after; a.after = null; if (f) f(); else stand(a); continue;
          }
          const dx = p[0] - a.x, dy = p[1] - a.y, d = Math.hypot(dx, dy);
          const sp = a.speed * (a.hurry > 1 ? a.hurry : a.training ? 1.25 : 1);
          if (d < sp * dt) { a.x = p[0]; a.y = p[1]; a.path.shift(); }
          else { a.x += (dx / d) * sp * dt; a.y += (dy / d) * sp * dt; }
          if (Math.abs(dx) > Math.abs(dy) * 0.6 && Math.abs(dx) > 0.5) { a.facing = dx > 0 ? 1 : -1; a.vert = false; } else if (Math.abs(dy) > 0.5) a.vert = true;
          if (d > 0.3) a.walkYaw = walkYaw(dx, dy);
        } else if (a.state === 'task' && a.task && a.task.until <= S.t) {
          const f = a.task.onEnd; a.task = null; a.state = 'idle';
          if (f) f(); else stand(a);
        } else if (a.state === 'idle' && a.partner && (a.partner.partner !== a || a.partner.state !== 'walk')) {
          // a chat that fell through: back to their own thing
          const p = a.partner; a.partner = null; if (p.partner === a) { p.partner = null; if (p.state === 'idle') stand(p); } stand(a);
        } else if (a.state === 'idle' && !a.partner) {
          // never loiter on top of someone (e.g. left standing on the treadmill or at the mirror when interrupted)
          const crowd = crowdAt(a, a.x, a.y, 10);
          if (crowd && S.night < 0.5) { const [x, y] = freeSpot(a); walkTo(a, x, y, () => stand(a)); }
          else { a.wait -= dt; if (a.wait <= 0) think(a); }
        } else if (a.state === 'sleep') {
          if (Math.random() < dt * 0.9) S.particles.push({ type: 'z', x: a.x + 6, y: a.sleepAt.kind === 'bed' ? LY.beds[a.sleepAt.i].headY + 10 : a.sleepAt.kind === 'bag' ? LY.bag.headY + 10 : a.sleepAt.kind === 'mat' ? LY.mat.headY + 10 : a.y - 52, vx: 4, vy: -9, life: 2.2, age: 0, c: '#c7d2fe' });
          if (S.night < 0.5) wake(a);
        }
        if (a.state === 'idle' && S.night > 0.5 && !a.partner && !a.training && a.wait > 0.5) a.wait = 0.3;
        // a crown catches the light now and then
        const acc = a.cfg && a.cfg.acc;
        if (acc && (acc.hat === 'crown' || (acc.hat === undefined && acc.crown)) && a.state !== 'sleep' && Math.random() < dt * 0.6) {
          S.particles.push({ type: 'twinkle', x: a.x + Math.round(Math.random() * 14 - 7), y: a.y - 57 + Math.round(Math.random() * 6), vx: 0, vy: 0, life: 0.75, age: 0, c: Math.random() < 0.3 ? '#bfe9ff' : Math.random() < 0.5 ? '#ffd1dc' : '#fffbe0' });
        }
      }
      for (let i = S.particles.length - 1; i >= 0; i--) {
        const p = S.particles[i]; p.age += dt;
        if (p.type === 'confetti') { p.vy += 120 * dt; p.vx *= 0.98; }
        else if (p.type === 'fire') { p.vy -= 30 * dt; }
        else if (p.type === 'spark') { p.vx *= 0.9; p.vy *= 0.9; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.age > p.life) S.particles.splice(i, 1);
      }
      for (let i = S.floaters.length - 1; i >= 0; i--) { const f = S.floaters[i]; f.age += dt; f.y -= dt * 6; if (f.age > f.life) S.floaters.splice(i, 1); }
      tickTalk(); kitkat.update(dt);
      // a futon left out by someone who was called away gets rolled up
      for (const k of ['bag', 'mat']) {
        const using = agents.some((a) => a.sleepSpot === k && (a.state === 'sleep' || S.night > 0.5 || (a.task && a.task.pose === 'reach')));
        left[k] = fbed[k] > 0 && !using ? left[k] + dt : 0; if (left[k] > 4) { left[k] = 0; fbed[k] = fbed[k] > 1 ? 1 : 0; if (fbed[k]) left[k] = 3.4; }
      }
      if (S.prFlash && S.prFlash.until < S.t) S.prFlash = null;
      if (S.focus && S.focus.until < S.t) S.focus = null;
      if (S.follow) { const f = byId[S.follow.id]; if (!f || S.follow.until < S.t || f.state !== 'walk') S.follow = null; else { const o = S.follow.to ? byId[S.follow.to] : null; S.focus = { x: o && Math.abs(o.x - f.x) < 120 ? (o.x + f.x) / 2 : f.x, until: S.t + 2, prio: S.follow.prio }; } }
    }

    // ---------------- pose resolution for drawing
    function look(a) {
      let pose = 'idle', frame = 0, face = 'normal', facing = a.facing, food = a.food;
      const blink = (S.t % 4.2) > 4.05 + (a.id.length % 3) * 0.03;
      if (a.state === 'walk') { pose = a.training ? 'run' : 'walk'; frame = Math.floor(a.anim / (a.training ? 0.085 : 0.105)) % 6; if (a.vert) facing = 0; else if (Math.abs(a.facing) !== 1) facing = 1; }
      else if (a.state === 'sleep') { pose = a.sleepAt.kind === 'couch' ? 'sit' : 'idle'; face = 'sleep'; frame = Math.floor(S.t / 1.6) % 2 ? 3 : 0; facing = 0; }
      else if (a.state === 'task' && a.task) {
        const k = a.task;
        if (k.kind === 'jog') { pose = 'run'; frame = Math.floor(a.anim / 0.095) % 6; facing = 1; }
        else if (k.kind === 'train') { pose = k.pose; const per = pose === 'run' ? 0.085 : pose === 'squat' ? 0.75 : 0.6; frame = Math.floor(a.anim / per) % (pose === 'run' ? 6 : 2); face = frame % 2 ? 'strain' : 'normal'; if (pose === 'run') { face = 'normal'; facing = 1; } }
        else if (k.kind === 'eat') { pose = k.base === 'sit' ? 'sit' : 'eat'; frame = Math.floor(a.anim / 0.55) % 2; face = frame ? 'happy' : 'talk'; if (k.base === 'sit') { pose = 'eat'; } }
        else if (k.kind === 'sit') { pose = 'sit'; frame = 0; facing = 0; face = Math.sin(S.t * 0.7 + a.x) > 0.95 ? 'laugh' : 'normal'; }
        else if (k.kind === 'chat') { pose = 'idle'; face = k.talkUntil > S.t ? (Math.floor(S.t / 0.16) % 2 ? 'talk' : 'normal') : 'happy'; frame = Math.floor(S.t / 0.8) % 2 ? 0 : 0; }
        else if (k.kind === 'pose') { pose = k.pose || 'idle'; face = k.face || 'normal'; frame = Math.floor(a.anim / (pose === 'clap' ? 0.18 : pose === 'cheer' ? 0.26 : pose === 'wave' ? 0.22 : pose === 'reach' ? 0.55 : 0.45)) % (pose === 'reach' ? 2 : 4);
          if (pose === 'flex') { const seq = [[0, 0.16], [1, 0.42], [2, 0.34], [1, 0.3], [2, 0.34], [4, 0.36], [5, 0.4], [4, 0.3], [5, 0.4], [1, 0.4]]; let tt = a.anim % seq.reduce((q, z) => q + z[1], 0), k2 = 0; while (tt > seq[k2][1]) { tt -= seq[k2][1]; k2++; } frame = seq[k2][0]; if (frame === 2 || frame === 5) face = 'strain'; else if (face === 'normal') face = 'smug'; } if (k.facing) facing = k.facing; if (k.talk && a.bubble && (S.t - a.bubble.born) < 1.6 && pose === 'idle') face = Math.floor(S.t / 0.16) % 2 ? 'talk' : face; }
      } else { pose = Math.floor((S.t + a.x * 0.01) / 0.75) % 2 ? 'breath' : 'idle'; }
      if (a.faceOverride && a.faceOverride.until > S.t) face = a.faceOverride.face;
      if (blink && face === 'normal') face = 'blink';
      if (pose === 'sit' && a.state !== 'sleep' && a.task && a.task.kind === 'eat') pose = 'eat';
      return { pose, frame, face, facing, food, yaw: Math.round(a.yaw / 18) * 18 };
    }

    return { S, agents, byId, kitkat, fbed, talkQueue: () => talks.length + (cur ? 1 : 0), update, look, talk, train, pr, skip, setNight, setBuild, setCfg, focus, log, BEDS, SPOTS, burst, say, emote, on: (f) => S.listeners.push(f),
      addAgent, removeAgent, finish, arrive, setSky, sleepNow: (id) => { const a = byId[id]; if (a) sleepNow(a); }, setRace, setPR, wakeAll, interrupt, stand: (id) => { const a = byId[id]; if (a) { interrupt(a); a.training = false; a.trainAt = null; a._toBuild = undefined; if (S.night > 0.5) goSleep(a); else stand(a); } } };
  }

  // ------------------------------------------------------------------ renderer
  const EMOTES = {
    '!': { c: '#fde047', m: ['..##..', '..##..', '..##..', '..##..', '......', '..##..'] },
    '?': { c: '#93c5fd', m: ['.####.', '##..##', '...##.', '..##..', '......', '..##..'] },
    heart: { c: '#f472b6', m: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'] },
    anger: { c: '#ef4444', m: ['.#..#.', '##..##', '......', '......', '##..##', '.#..#.'] },
    sweat: { c: '#60a5fa', m: ['..#..', '.###.', '#####', '#####', '.###.'] },
    spark: { c: '#fde047', m: ['...#...', '...#...', '.#.#.#.', '#######', '.#.#.#.', '...#...', '...#...'] },
  };
  function drawIcon(g, m, x, y, c) {
    const h = m.length, w = m[0].length;
    g.fillStyle = '#0b0b10';
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (m[yy][xx] === '#') for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (m[yy + dy] || '')[xx + dx]; if (n !== '#') g.fillRect(x + xx + dx, y + yy + dy, 1, 1); }
    g.fillStyle = c;
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (m[yy][xx] === '#') g.fillRect(x + xx, y + yy, 1, 1);
    g.fillStyle = 'rgba(255,255,255,0.7)'; for (let xx = 0; xx < w; xx++) if (m[0][xx] === '#') { g.fillRect(x + xx, y, 1, 1); break; }
  }

  // ------------------------------------------------------------------ light on people
  // Probes give SH-L1 irradiance (A + B.n per colour channel) at three body heights where someone stands.
  // From that: the key light direction (shading bands are re-rendered to face it), and for every band a
  // colour/brightness factor per sprite row, normalised so "typical daylight" leaves the sprite exactly as drawn.
  const HTS = [0.25, 0.85, 1.45];
  const NL = [0.9, 0.78, 0.45, -0.02, -0.5];               // typical n.l of each shading band (0 lit .. 4 deep)
  const A_REF = 0.575, S_REF = 1.0;                       // typical daylight at chest height (exposure included)
  const aces = (x) => (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  const TK = 0.35, TN = aces(TK);
  // the room's tone curve, with a softer shoulder for people so bright light warms them up without bleaching them
  const knee = (x) => (x < 1 ? x : 1 + 0.3 * (1 - Math.exp(-(x - 1) / 0.3)));
  const TLUT = new Float32Array(1025); for (let i = 0; i <= 1024; i++) { const f = (i / 1024) * 12; TLUT[i] = knee(aces(TK * f) / TN); }
  const Tf = (f) => { const u = Math.max(0, f) * (1024 / 12); const i = Math.min(1023, u | 0); return TLUT[i] + (TLUT[i + 1] - TLUT[i]) * (u - i); };
  const S2L = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; S2L[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
  const L2S = new Uint8ClampedArray(4097); for (let i = 0; i <= 4096; i++) { const c = i / 4096; L2S[i] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); }
  const lum3 = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // the dominant light at height k: direction (world, unit), luminance strength, per-channel A and B.l
  function keyAt(L, k) {
    const o = k * 15, A = [L[o], L[o + 1], L[o + 2]], Bx = [L[o + 3], L[o + 4], L[o + 5]], By = [L[o + 6], L[o + 7], L[o + 8]], Bz = [L[o + 9], L[o + 10], L[o + 11]], Hd = [L[o + 12], L[o + 13], L[o + 14]];
    const bl = [lum3(...Bx), lum3(...By), lum3(...Bz)], n = Math.hypot(...bl), al = Math.max(1e-5, lum3(...A));
    const l = n > 1e-6 ? bl.map((v) => v / n) : [0, 1, 0];
    const b = [0, 1, 2].map((c) => Bx[c] * l[0] + By[c] * l[1] + Bz[c] * l[2]);
    const hn = Math.hypot(...Hd);
    return { A, b, l, s: n / al, al, bn: n, By, h: hn > 1e-6 ? Hd.map((v) => v / hn) : [0, 1, 0], hn, floor: Math.max(1e-4, al + lum3(...By)) };
  }
  // default sprite light for a yaw (the same one the avatar renderer uses on its own)
  function defLight(yaw) { const sy = Math.sin((yaw * Math.PI) / 180), cy0 = Math.cos((yaw * Math.PI) / 180); return [-0.5 + 0.95 * Math.max(0, sy), -0.64, 0.6 + 0.15 * Math.abs(sy) - 0.2 * Math.max(0, -cy0)]; }
  const nrm3 = (v) => { const n = Math.hypot(...v) || 1; return v.map((q) => q / n); };
  // key light in sprite view space (x right, y down, z toward us), leaning to the default when the light is flat
  function viewLight(K, yaw) {
    const d0 = nrm3(defLight(yaw)), v = [K.l[0], -K.l[1], -K.l[2]];
    const w = Math.min(0.88, Math.max(0, (K.s - 0.12) / 0.7)) ;
    let L = nrm3([v[0] * w + d0[0] * (1 - w), v[1] * w + d0[1] * (1 - w), v[2] * w + d0[2] * (1 - w)]);
    if (L[2] < -0.25) L = nrm3([L[0], L[1], -0.25]);   // backlight is fine, but keep a sliver of the face
    return L;
  }
  const Q = 15; // degrees per shading-direction step
  const qLight = (L) => { const az = Math.round(((Math.atan2(L[0], L[2]) * 180) / Math.PI) / Q) * Q, el = Math.round(((Math.asin(Math.max(-1, Math.min(1, -L[1]))) * 180) / Math.PI) / Q) * Q; const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; return [+(Math.sin(a) * Math.cos(e)).toFixed(3), +(-Math.sin(e)).toFixed(3), +(Math.cos(a) * Math.cos(e)).toFixed(3)]; };
  const angBetween = (p, q) => Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))) * 57.3;
  // per sprite row, per band: rgb multipliers (already through the room's tone curve)
  function bandRows(L, mPerPx, rowOff, out) {
    const Ks = [keyAt(L, 0), keyAt(L, 1), keyAt(L, 2)];
    const F = new Float32Array(3 * 5 * 3); // height, band, channel: the room's light relative to typical daylight
    for (let k = 0; k < 3; k++) for (let t = 0; t < 5; t++) for (let c = 0; c < 3; c++) {
      const K = Ks[k]; F[(k * 5 + t) * 3 + c] = Math.max(0, K.A[c] + K.b[c] * NL[t]) / (A_REF * (1 + S_REF * NL[t]));
    }
    for (let r = 0; r < AV.H; r++) {
      const h = (AV.AY - r + rowOff) * mPerPx; let k0 = 0, u = 0;
      if (h <= HTS[0]) { k0 = 0; u = 0; } else if (h >= HTS[2]) { k0 = 1; u = 1; } else if (h < HTS[1]) { k0 = 0; u = (h - HTS[0]) / (HTS[1] - HTS[0]); } else { k0 = 1; u = (h - HTS[1]) / (HTS[2] - HTS[1]); }
      for (let t = 0; t < 5; t++) {
        const f = [0, 1, 2].map((c) => F[(k0 * 5 + t) * 3 + c] * (1 - u) + F[((k0 + 1) * 5 + t) * 3 + c] * u), fl = lum3(...f);
        // eyes adapt a little: strongly coloured light (neon, TV) tints people a bit less than it tints the walls
        for (let c = 0; c < 3; c++) out[(r * 5 + t) * 3 + c] = Tf(fl + (f[c] - fl) * 0.78);
      }
    }
    return Ks;
  }
  // write the lit sprite into dst (ImageData) using the per-row band factors
  function relight(e, rows, dst, y0 = 0, y1 = AV.H) {
    const d = e.data, tone = e.tone, o = dst.data; o.fill(0);
    for (let y = y0; y < y1; y++) for (let x = 0; x < AV.W; x++) {
      const i = y * AV.W + x, p = i * 4; if (!d[p + 3]) continue;
      const t = tone[i] < 0 ? 3 : tone[i], f = (y * 5 + t) * 3;
      o[p] = L2S[Math.min(4096, (S2L[d[p]] * rows[f] * 4096) | 0)];
      o[p + 1] = L2S[Math.min(4096, (S2L[d[p + 1]] * rows[f + 1] * 4096) | 0)];
      o[p + 2] = L2S[Math.min(4096, (S2L[d[p + 2]] * rows[f + 2] * 4096) | 0)];
      o[p + 3] = 255;
    }
  }

  function makeRenderer(club) {
    const { S, agents } = club;
    const buf = document.createElement('canvas'); buf.width = W; buf.height = H;
    const g = buf.getContext('2d');
    const FRONT_EDGE = WORLD.rowOf(0);
    // per-agent scratch: lit sprite canvas, its pixels, band table, current shading direction
    function slot(a) {
      if (a._lit) return a._lit;
      const c = document.createElement('canvas'); c.width = AV.W; c.height = AV.H; const x = c.getContext('2d');
      const sc = document.createElement('canvas'); sc.width = AV.W; sc.height = AV.H; const sx = sc.getContext('2d');
      return (a._lit = { c, x, img: x.createImageData(AV.W, AV.H), rows: new Float32Array(AV.H * 15), LL: null, sc, sx, last: '' });
    }
    function silOf(e) {
      if (e.sil) return e.sil;
      const c = document.createElement('canvas'); c.width = AV.W; c.height = AV.H; const x = c.getContext('2d'); const im = x.createImageData(AV.W, AV.H);
      for (let i = 0; i < AV.W * AV.H; i++) if (e.data[i * 4 + 3]) { im.data[i * 4 + 3] = 255; }
      x.putImageData(im, 0, 0); return (e.sil = c);
    }
    // the look of an agent in this light: picks (and if needed, starts rendering) the sprite shaded toward the key light
    let syncLeft = 1; // at most one blocking sprite render per frame; everything else comes from the background queue
    // Shading follows the key light in 15-degree steps. A new step is rendered in the background for the whole
    // animation first and only then swapped in, so the bands never flicker between two lights mid-walk.
    function litEntry(a, cfg, look, K) {
      const sl = slot(a), want0 = viewLight(K, look.yaw);
      const base = { face: look.face, yaw: look.yaw, food: look.food };
      if (!sl.LL) sl.LL = qLight(want0);
      if (angBetween(sl.LL, want0) > Q * 0.75) {
        const nx = qLight(want0);
        if (!sl.next || angBetween(sl.next, nx) > 1) sl.next = nx;
        const n = cfg.cat ? CAT.FRAMES[look.pose] : (AV.FRAMES && AV.FRAMES[look.pose]) || 1; let ready = true;
        for (let f = 0; f < n; f++) if (!wantEntry(cfg, look.pose, f, { face: f === look.frame ? look.face : base.face, yaw: look.yaw, food: look.food, light: sl.next }, true)) ready = false;
        if (ready) { sl.LL = sl.next; sl.next = null; }
      } else sl.next = null;
      const hold = (e) => { sl.lastE = e; sl.lastCfg = cfg; return e; };
      const exact = cache.get(keyOf(cfg, look.pose, look.frame, { ...base, light: sl.LL }));
      if (exact) return hold(exact);
      // not ready: queue it, and meanwhile show this look in the nearest light we have (a frame or two at most)
      wantEntry(cfg, look.pose, look.frame, { ...base, light: sl.LL }, true);
      const near = byLook.get(lookOf(cfg, look.pose, look.frame, base)) || cache.get(keyOf(cfg, look.pose, look.frame, base));
      if (near) return hold(near);
      // with the background thread, hold the last look (same outfit) for the frame or two it takes; otherwise draw it now
      if (worker && sl.lastE && sl.lastCfg === cfg) return sl.lastE;
      if (syncLeft > 0) syncLeft--;
      return hold(entry(cfg, look.pose, look.frame, { ...base, light: sl.LL }));
    }
    // the shape someone's silhouette throws on the floor (feet at sprite row `ay`, standing at cx, y); returns its strength
    function castShadow(sl, e, K, cx, y, ay) {
      // only hard light (sun, lamps) throws a shape; soft window/sky light just leaves the contact shadow
      const hl = K.h, ly = Math.max(0.22, hl[1]);
      const z = WORLD.floorZ(y), kx = Math.max(-1.6, Math.min(1.6, -hl[0] / ly)), ky = Math.max(-0.9, Math.min(1.15, (hl[2] / ly) * (23.85 / (z + 30))));
      const alpha = Math.min(0.66, (0.85 * K.hn * Math.max(0, hl[1])) / K.floor) * Math.min(1, hl[1] / 0.2);
      if (alpha > 0.04) {
        const col = [1 - alpha * 0.95, 1 - alpha * 0.92, 1 - alpha * 0.84]; // shadows stay neutral, a touch cool
        sl.sx.globalCompositeOperation = 'copy'; sl.sx.drawImage(silOf(e), 0, 0);
        sl.sx.globalCompositeOperation = 'source-in'; sl.sx.fillStyle = `rgb(${col.map((v) => Math.round(255 * Math.max(0, Math.min(1, v)))).join(',')})`; sl.sx.fillRect(0, 0, AV.W, AV.H);
        g.save(); g.beginPath(); g.rect(0, 0, W, FRONT_EDGE); g.clip();
        g.imageSmoothingEnabled = false; g.globalCompositeOperation = 'multiply';
        const fx = cx, fy = y + 0.5;
        g.setTransform(1, 0, -kx, -ky, fx - AV.AX + kx * ay, fy + ky * ay);
        g.drawImage(sl.sc, 0, 0);
        g.restore();
      }
      return alpha;
    }
    // shadow the person casts on the floor from the key light, and the soft contact shadow under the feet
    function shadows(a, e, K, x, feetY) {
      const sl = slot(a), y = feetY;
      const alpha = castShadow(sl, e, K, x + AV.AX, y, AV.AY);
      // contact shadow: darkest right under the feet, a little wider than the stance
      const ao = 0.4 - 0.12 * Math.min(1, alpha / 0.5);
      g.save(); g.globalCompositeOperation = 'multiply';
      const cx = x + AV.AX, cy = Math.round(y);
      const rowsAO = [[-1, 8, 0.5], [0, 11, 0.55], [0, 8, 0.5], [1, 9, 0.5], [1, 6, 0.3], [2, 6, 0.28]];
      for (const [dy, hw, k] of rowsAO) { const v = Math.round(255 * (1 - ao * k)); g.fillStyle = `rgb(${v},${v},${Math.round(255 * (1 - ao * k * 0.85))})`; g.fillRect(cx - hw, cy + dy, hw * 2, 1); }
      g.restore();
    }
    // the gym mirror shows whoever stands in front of it: the back of them, flipped, further away, in their own light
    const MR = WORLD.MIRROR, mir = document.createElement('canvas'); mir.width = MR.w; mir.height = MR.h; const mg = mir.getContext('2d');
    const rc = document.createElement('canvas'); rc.width = AV.W; rc.height = AV.H; const rx = rc.getContext('2d'); const rimg = rx.createImageData(AV.W, AV.H);
    function reflections() {
      const near = agents.filter((a) => a.state !== 'sleep' && a._K && WORLD.floorZ(a.y) < MR.z - 0.25 && WORLD.floorZ(a.y) > MR.z - 2.6).sort((p, q) => q.y - p.y);
      if (!near.length) return;
      mg.clearRect(0, 0, MR.w, MR.h);
      let any = false;
      for (const a of near) {
        // mirror image: across the wall at the same distance (x shifts toward the vanishing point); drawn
        // at chest height so the reflection reads as their own (a camera this high would only catch legs)
        const zp = WORLD.floorZ(a.y), zv = 2 * MR.z - zp, Xw = WORLD.worldX(a.x, a.y);
        const vx = WORLD.screenX(Xw, WORLD.rowOf(zv)), vy = MR.y + MR.h + 33 + Math.min(4, (MR.z - zp) * 2.5);
        if (vx < MR.x - 14 || vx > MR.x + MR.w + 14) continue;
        const L = club.look(a);
        let yaw = L.yaw + 180; if (yaw > 180) yaw -= 360;
        const cfg = a.pump > 0.02 ? { ...a.cfg, build: Math.min(2, Math.round((a.cfg.build + a.pump) * 20) / 20) } : a.cfg;
        const e = wantEntry(cfg, L.pose, L.frame, { face: L.face, yaw, food: L.food }, true) || (a.refl && a.refl.cfg === cfg && a.refl.e);
        if (!e) continue;
        a.refl = { cfg, e };
        relight(e, slot(a).rows, rimg); rx.putImageData(rimg, 0, 0);
        const al = Math.max(0, Math.min(0.8, 1.2 - (zv - MR.z) * 0.35));
        mg.save(); mg.globalAlpha = al;
        mg.translate(Math.round(vx) - MR.x, 0); mg.scale(-1, 1);
        mg.drawImage(rc, -AV.AX, Math.round(vy) - MR.y - AV.AY);
        mg.restore(); any = true;
      }
      if (!any) return;
      mg.globalCompositeOperation = 'source-atop'; mg.fillStyle = `rgba(150,178,210,${0.26 + (st ? st.nt : S.nightT) * 0.16})`; mg.fillRect(0, 0, MR.w, MR.h);
      mg.globalCompositeOperation = 'source-over';
      g.drawImage(mir, MR.x, MR.y);
      WORLD.mirrorGlint(g, 0.7);
    }
    const inKitchen = (a) => WORLD.zoneAt(a.x, a.y) === 2;
    const mmss = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    let st = null;
    function frame() {
      syncLeft = 1;
      // dark outside (evening, before sunrise) or lights out: the lamps are on
      const tw = Math.max(S.twT, S.nightT), nt = Math.max(S.nightT, sstep(0.3, 0.86, S.twT));
      const trainer = agents.find((a) => a.training && a.state === 'task' && a.task && a.task.kind === 'train');
      const someoneTread = agents.some((a) => a.state === 'task' && a.task && (a.task.kind === 'jog' || (a.training && a.trainAt === 'tread' && a.task.kind === 'train')));
      const squatting = agents.some((a) => a.training && a.trainAt === 'squat' && a.state === 'task' && a.task && a.task.kind !== 'pose');
      const floorBed = (k) => (agents.some((a) => a.state === 'sleep' && a.sleepAt.kind === k) ? 3 : club.fbed[k]);
      const tvOn = nt > 0.15 && agents.some((a) => inKitchen(a) && ((a.state === 'sleep' && a.sleepAt.kind === 'couch') || (a.task && (a.task.kind === 'sit' || a.task.base === 'sit'))));
      const tvK = 0.72 + 0.28 * Math.abs(Math.sin(S.t * 3.1)) - (Math.sin(S.t * 13) > 0.8 ? 0.18 : 0);
      const race = agents.filter((a) => S.race && S.race[a.id] !== undefined).map((a) => ({ color: a.color, v: S.race[a.id] })).sort((p, q) => q.v - p.v);
      st = { t: S.t, now: S.t, nt, tw, beds: club.BEDS.map((b) => !!b.who), bag: floorBed('bag'), mat: floorBed('mat'), squatting, treadmill: someoneTread, fridgeOpen: S.fridgeOpenUntil > S.t,
        tv: tvOn, tvK, prs: S.pr, prFlash: S.tvFlash > S.t && S.prFlash ? { name: S.prFlash.name, v: (S.pr.find((e) => e.name === S.prFlash.name) || {}).v, t: S.tvFlash - 4 } : null,
        hour: S.hour, minute: S.minute, training: !!trainer, timer: trainer ? mmss(trainer.liveSince ? Math.max(0, (Date.now() - trainer.liveSince) / 1000) : trainer.anim) : `${String(S.hour).padStart(2, '0')}:${String(S.minute).padStart(2, '0')}`, race };
      WORLD.drawBase(g, st);
      reflections();
      WORLD.fx(g, S.t, nt);
      // people and the furniture that can stand in front of them, back to front
      const ents = [];
      for (const a of agents) ents.push({ y: a.state === 'sleep' && a.sleepAt.kind === 'bed' ? LY.beds[a.sleepAt.i].sortY : a.state === 'sleep' && a.sleepAt.kind === 'bag' ? LY.bag.sortY : a.y, a });
      ents.push({ y: club.kitkat.cat.y, cat: 1 });
      for (const f of WORLD.fronts(st)) ents.push(f);
      ents.sort((p, q) => p.y - q.y);
      for (const e of ents) { if (e.a) drawAgent(e.a); else if (e.cat) drawCat(); else e.draw(g); }
      WORLD.grade(g, S.twT, S.nightT);
      // particles
      for (const p of S.particles) {
        const k = 1 - p.age / p.life;
        if (p.type === 'confetti') { g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 1, Math.floor(p.age * 10) % 2 ? 2 : 1); }
        else if (p.type === 'spark') { g.fillStyle = k > 0.5 ? '#fff7c2' : '#fde047'; const x = Math.round(p.x), y = Math.round(p.y); g.fillRect(x, y, 1, 1); if (k > 0.6) { g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x, y - 1, 1, 1); g.fillRect(x, y + 1, 1, 1); } }
        else if (p.type === 'fire') { g.fillStyle = k > 0.6 ? '#fde047' : k > 0.3 ? '#f97316' : '#ef4444'; g.fillRect(Math.round(p.x), Math.round(p.y), k > 0.5 ? 2 : 1, k > 0.5 ? 2 : 1); }
        else if (p.type === 'heart') drawIcon(g, EMOTES.heart.m, Math.round(p.x) - 3, Math.round(p.y), '#f472b6');
        else if (p.type === 'z') { g.globalAlpha = Math.min(1, k * 2); FONT3.draw(g, 'Z', Math.round(p.x), Math.round(p.y), p.c); g.globalAlpha = 1; }
        else if (p.type === 'twinkle') {
          // a little four-point star that blooms and closes
          const x = Math.round(p.x), y = Math.round(p.y), s2 = Math.sin((1 - k) * Math.PI), arm = s2 > 0.75 ? 2 : s2 > 0.3 ? 1 : 0;
          g.fillStyle = '#ffffff'; g.fillRect(x, y, 1, 1);
          g.fillStyle = p.c; for (let i = 1; i <= arm; i++) { g.fillRect(x - i, y, 1, 1); g.fillRect(x + i, y, 1, 1); g.fillRect(x, y - i, 1, 1); g.fillRect(x, y + i, 1, 1); }
        }
      }
      for (const f of S.floaters) { const k = f.age / f.life; if (k > 0.85 && Math.floor(f.age * 12) % 2) continue; const w = FONT3.width(f.text); g.fillStyle = '#0b0b10'; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) FONT3.draw(g, f.text, Math.round(f.x - w / 2) + dx, Math.round(f.y) + dy, '#0b0b10'); FONT3.draw(g, f.text, Math.round(f.x - w / 2), Math.round(f.y), f.color); }
      { const c = club.kitkat.cat; if (c.emote && EMOTES[c.emote.type]) { const e = EMOTES[c.emote.type], age = S.t - c.emote.born, pop = age < 0.15 ? -2 : age < 0.3 ? 1 : 0; drawIcon(g, e.m, Math.round(c.x + 5), Math.round(c.y - c.z - 25 + pop + Math.sin(S.t * 6) * 0.6), e.c); } }
      for (const a of agents) {
        if (!a.emote) continue;
        const e = EMOTES[a.emote.type]; if (!e) continue;
        const age = S.t - a.emote.born, pop = age < 0.15 ? -2 : age < 0.3 ? 1 : 0;
        const hy = headY(a);
        drawIcon(g, e.m, Math.round(a.x + 7), Math.round(hy - 6 + pop + Math.sin(S.t * 6) * 0.6), e.c);
      }
      return buf;
    }
    function headY(a) {
      if (a.state === 'sleep') return a.sleepAt.kind === 'bed' ? LY.beds[a.sleepAt.i].bubbleY : a.sleepAt.kind === 'bag' ? LY.bag.headY + 4 : a.sleepAt.kind === 'mat' ? LY.mat.headY + 4 : a.y - 52;
      return a.y - 54;
    }
    // light where this person is: the floor grid under their feet, or a named point (pillow, sleeping bag, couch seat)
    function lightFor(a) {
      const s = st || { nt: Math.max(S.nightT, sstep(0.3, 0.86, S.twT)) };
      let at = null;
      if (a.state === 'sleep' && a.sleepAt.kind === 'bed') at = LY.beds[a.sleepAt.i].probe;
      else if (a.state === 'sleep' && a.sleepAt.kind === 'bag') at = LY.bag.probe;
      else if (a.state === 'sleep' && a.sleepAt.kind === 'mat') at = LY.mat.probe;
      else { const seat = LY.couch.find((c) => Math.abs(c.x - a.x) < 3 && Math.abs(c.y - a.y) < 3); if (seat && a.state !== 'walk') at = seat.probe; }
      return WORLD.light(a.x, a.y, { nt: s.nt, tv: s.tv, tvK: s.tvK, fridgeOpen: s.fridgeOpen }, at);
    }
    function drawAgent(a) {
      const L = club.look(a), sl = slot(a);
      const cfg = a.pump > 0.02 ? { ...a.cfg, build: Math.min(2, Math.round((a.cfg.build + a.pump) * 20) / 20) } : a.cfg;
      const LT = lightFor(a); if (!LT) return;
      const K = keyAt(LT, 1); a._K = K;
      const e = litEntry(a, cfg, L, K);
      const x = Math.round(a.x) - AV.AX;
      const lying = a.state === 'sleep' && a.sleepAt.kind !== 'couch';
      // metres per sprite pixel where they stand (people are drawn at one size; the loft's perspective is gentle)
      const mpp = 1 / WORLD.pxPerM(Math.min(a.y, WORLD.FLOOR_MAX));
      bandRows(LT, mpp, lying ? 40 : 0, sl.rows);
      if (lying) {
        const k = a.sleepAt.kind, top = k === 'bed' ? LY.beds[a.sleepAt.i].headY : k === 'mat' ? LY.mat.headY : LY.bag.headY, hh = k === 'bed' ? 28 : 29;
        relight(e, sl.rows, sl.img, 0, hh); sl.x.putImageData(sl.img, 0, 0);
        g.drawImage(sl.c, 0, 0, AV.W, hh, x, top, AV.W, hh);
        return;
      }
      relight(e, sl.rows, sl.img); sl.x.putImageData(sl.img, 0, 0);
      const seated = a.state !== 'walk' && LY.couch.some((c) => Math.abs(c.x - a.x) < 3 && Math.abs(c.y - a.y) < 3);
      if (!seated) shadows(a, e, keyAt(LT, 0), x, Math.round(a.y));
      if (a.flash && S.t - a.flash.t0 < 1.1) {
        const k = (S.t - a.flash.t0) / 1.1, on = Math.floor((S.t - a.flash.t0) * 12) % 2 === 0 || k > 0.5;
        if (on) { const sil = silhouette(canvasOf(e), a.flash.c); g.globalAlpha = 1 - k * 0.7; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(sil, x + ox, Math.round(a.y) - AV.AY + oy); g.globalAlpha = 1; }
      }
      g.drawImage(sl.c, x, Math.round(a.y) - AV.AY);
    }
    // Kitkat: lit by the same probes as everyone, his shadow on the floor even when he's in the air above it
    function drawCat() {
      const c = club.kitkat.cat, L = club.kitkat.look(), sl = slot(c), at = club.kitkat.light();
      const s = st || { nt: 0 }, LT = WORLD.light(c.x, Math.max(c.y, 100), { nt: s.nt, tv: s.tv, tvK: s.tvK, fridgeOpen: s.fridgeOpen }, at); if (!LT) return;
      const K = keyAt(LT, 0), e = litEntry(c, c.cfg, L, K), x = Math.round(c.x), y = Math.round(c.y - c.z);
      bandRows(LT, 1 / WORLD.pxPerM(Math.min(Math.max(c.y, 100), WORLD.FLOOR_MAX)), -CAT.LIFT, sl.rows);
      relight(e, sl.rows, sl.img); sl.x.putImageData(sl.img, 0, 0);
      const low = L.pose === 'sleep' || L.pose === 'twitch' || L.pose === 'loaf' || c.pos === 'curl', side = Math.abs(Math.sin((L.yaw * Math.PI) / 180));
      const floor = c.surf === 'floor' || c.air, gy = floor ? Math.round(c.y) : y;
      if (floor && !c.air) castShadow(sl, e, K, x, gy, AV.AY - CAT.LIFT);
      // the soft dark patch right under him (on whatever he's standing on)
      const k0 = (c.air ? 0.22 : 0.36) * (floor ? 1 : 0.8), hw = Math.round((low ? 8 : 4 + 4 * side) * (c.air ? 0.8 : 1));
      if (!c.air || c.surf === 'floor') {
        g.save(); g.globalCompositeOperation = 'multiply';
        for (const [dy, dw, k] of [[-2, -2, 0.5], [-1, 0, 0.8], [0, 1, 1], [1, 0, 0.9], [2, -2, 0.5]]) { const v = Math.round(255 * (1 - k0 * k)), w = Math.max(2, hw + dw); g.fillStyle = `rgb(${v},${v},${Math.round(255 * (1 - k0 * k * 0.85))})`; g.fillRect(x - w, gy + dy, w * 2, 1); }
        g.restore();
      }
      g.drawImage(sl.c, x - AV.AX, y - AV.AY + CAT.LIFT);
      if (L.face === 'sleep' && !c.lock && S.t - (c.zAt || 0) > 2.6) { c.zAt = S.t; S.particles.push({ type: 'z', x: x - 5, y: y - 14, vx: -2, vy: -6, life: 2, age: 0, c: '#fbd9b0' }); }
    }
    const silCache = new Map();
    function silhouette(img, c) {
      const key = c; let entry = silCache.get(img); if (entry && entry[key]) return entry[key];
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const x = cv.getContext('2d');
      x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = c; x.fillRect(0, 0, cv.width, cv.height);
      if (!entry) { entry = {}; silCache.set(img, entry); } entry[key] = cv; return cv;
    }
    // light where someone's head is, relative to typical daylight: [r, g, b] (for bubbles and other overlays)
    function headLight(a) {
      const LT = lightFor(a); if (!LT) return [1, 1, 1];
      const K = keyAt(LT, a.state === 'sleep' && a.sleepAt.kind !== 'couch' ? 0 : 2);
      return [0, 1, 2].map((c) => Math.max(0, K.A[c] + 0.6 * Math.abs(K.b[c])) / (A_REF * 1.6));
    }
    return { frame, headY, buf, headLight, keyOf: (a) => a._K };
  }

  return { create, makeRenderer, sprite, want, when, pump, SPOTS, entry, wantEntry, threaded: () => !!worker };
})();
if (typeof module !== 'undefined') module.exports = CLUB;
