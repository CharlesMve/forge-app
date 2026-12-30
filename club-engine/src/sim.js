/* Clubhouse simulation: avatars wander, chat, snack, sleep, train when their
   owner trains, react to Talk that Talk, and grow or shrink with their gains. */
// the renderer's own source, cut from this script while it runs, so sprites can be drawn on a background thread
const RENDER_SRC = (typeof __RENDER_SRC === 'string' && __RENDER_SRC) || (() => { try { const t = document.currentScript && document.currentScript.text; if (!t) return null; const a = t.indexOf('/*@@' + 'RS*/'), b = t.indexOf('/*@@' + 'RE*/'); return a >= 0 && b > a ? t.slice(a, b) : null; } catch (e) { return null; } })();
const CLUB = (() => {
  const { W, H, X0, X1 } = WORLD, TX = -X0; // (TX: where world 0 is in the picture)
  const sstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // ------------------------------------------------------------------ sprites
  // one cache entry per look: rgba pixels + the light band of every pixel (so the room can light it), canvas on demand.
  // opts.light (a quantized key-light direction) is part of the look: shading follows the light where they stand.
  const cache = new Map(), byLook = new Map();
  const keyOf = (cfg, pose, frame, opts) => JSON.stringify([cfg, pose, frame, opts.face || '', opts.yaw || 0, opts.food || '', opts.light || 0]);
  const lookOf = (cfg, pose, frame, opts) => JSON.stringify([cfg, pose, frame, opts.face || '', opts.yaw || 0, opts.food || '']);
  // (the gym's moves are drawn on a bigger canvas: gymlifts.js)
  const paint = (cfg, pose, frame, opts) => (AV.isBig(pose) ? __gymdraw(cfg, pose.slice(2), frame, opts) : AV.render(cfg, pose, frame, opts));
  function make(cfg, pose, frame, opts, key) {
    const px = paint(cfg, pose, frame, opts);
    const data = new Uint8ClampedArray(px.length * 4);
    for (let i = 0; i < px.length; i++) { const h = px[i]; if (!h) continue; data[i * 4] = parseInt(h.slice(1, 3), 16); data[i * 4 + 1] = parseInt(h.slice(3, 5), 16); data[i * 4 + 2] = parseInt(h.slice(5, 7), 16); data[i * 4 + 3] = 255; }
    return store(cfg, pose, frame, opts, key, data, px.tone || new Int8Array(px.length).fill(2));
  }
  const waiters = new Map();
  function store(cfg, pose, frame, opts, key, data, tone) {
    const z = AV.isBig(pose) ? AV.BIG : AV, e = { data, tone, c: null, sil: null, w: z.W, h: z.H, ax: z.AX, ay: z.AY };
    if (cache.size > 2400) cache.delete(cache.keys().next().value);
    cache.set(key, e); if (opts.light) byLook.set(lookOf(cfg, pose, frame, opts), e);
    const w = waiters.get(key); if (w) { waiters.delete(key); for (const cb of w) cb(canvasOf(e)); }
    return e;
  }
  // ---- background thread: the same renderer, fed from the queue; the page never waits on a sprite
  // a small pool of threads (one per spare core, up to three), each kept two jobs deep and fed the moment it finishes
  let worker = null, inflight = 0; const pending = new Map(); const pool = [];
  const WORKER_MAIN = `let __gd = null; const __paint = (cfg, pose, frame, opts) => (AV.isBig(pose) ? (__gd || (__gd = __big(AV.BIG).GYMLIFTS.setUp(AV, FIG)))(cfg, pose.slice(2), frame, opts) : AV.render(cfg, pose, frame, opts));
    self.onmessage = (ev) => { const j = ev.data; let data, tone; try { const px = __paint(j.cfg, j.pose, j.frame, j.opts); data = new Uint8ClampedArray(px.length * 4);
    for (let i = 0; i < px.length; i++) { const h = px[i]; if (!h) continue; data[i * 4] = parseInt(h.slice(1, 3), 16); data[i * 4 + 1] = parseInt(h.slice(3, 5), 16); data[i * 4 + 2] = parseInt(h.slice(5, 7), 16); data[i * 4 + 3] = 255; }
    tone = px.tone ? Int8Array.from(px.tone) : new Int8Array(px.length).fill(2); } catch (e) { self.postMessage({ key: j.key, err: String(e) }); return; }
    self.postMessage({ key: j.key, data, tone }, [data.buffer, tone.buffer]); };`;
  function startWorker() {
    if (!RENDER_SRC || typeof Worker === 'undefined' || typeof Blob === 'undefined') return;
    try {
      const url = URL.createObjectURL(new Blob([RENDER_SRC, '\nconst __big = (STAGE_SIZE) => {\n', RENDER_SRC, '\n;\n', typeof __GYM_SRC === 'string' ? __GYM_SRC : '', '\n; return { AV, FIG, GYMLIFTS }; };\n', WORKER_MAIN], { type: 'text/javascript' }));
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
    const c = document.createElement('canvas'); c.width = e.w; c.height = e.h;
    const x = c.getContext('2d'); const img = x.createImageData(e.w, e.h); img.data.set(e.data); x.putImageData(img, 0, 0);
    return (e.c = c);
  }
  function sprite(cfg, pose, frame, opts) { return canvasOf(entry(cfg, pose, frame, opts)); }

  // background rendering for sprites we'll want soon (turntables, warm-up, a new light direction)
  const queue = [], queued = new Set();
  function wantEntry(cfg, pose, frame, opts, soon) {
    const key = keyOf(cfg, pose, frame, opts);
    const e = cache.get(key); if (e) return e;
    if (!queued.has(key)) { queued.add(key); queue[soon ? 'unshift' : 'push']([cfg, pose, frame, opts, key]); }
    // it was waiting its turn, and now it's needed: to the front
    else if (soon === true && queue.length && queue[0][4] !== key) { const i = queue.findIndex((j) => j[4] === key); if (i > 0) queue.unshift(queue.splice(i, 1)[0]); }
    return null;
  }
  function want(cfg, pose, frame, opts, soon) { const e = wantEntry(cfg, pose, frame, opts, soon); return e ? canvasOf(e) : null; }
  // hand over a sprite when it's ready: at once if cached (or when there's no background thread), else when it lands
  // things on screen that wait for a sprite (portraits, tiles) go in their own queue, served before the world's
  // look-ahead: the world keeps asking for fresh frames, and must never starve a portrait that's waiting
  const uiq = [];
  function when(cfg, pose, frame, opts, cb, first) {
    const key = keyOf(cfg, pose, frame, opts), e = cache.get(key);
    if (e) { cb(canvasOf(e)); return; }
    if (!worker) { cb(canvasOf(make(cfg, pose, frame, opts, key))); return; }
    const w = waiters.get(key); if (w) w.push(cb); else waiters.set(key, [cb]);
    if (!pending.has(key)) {
      const u = uiq.findIndex((j) => j[4] === key), job = u >= 0 ? uiq[u] : [cfg, pose, frame, opts, key];
      if (u < 0) { const i = queue.findIndex((j) => j[4] === key); if (i >= 0) queue.splice(i, 1); queued.add(key); if (!first) uiq.push(job); }
      if (first) { if (u > 0) uiq.splice(u, 1); if (u !== 0) uiq.unshift(job); }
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
    bench: LY.bench, cable: LY.cable, row: LY.row, punch: LY.punch,
    beds: LY.beds.map((b, i) => ({ x: b.x, bed: i })), bag: LY.bag, mat: LY.mat, bowl: LY.bowl, bowlW: LY.bowlW,
  };
  const BEDS = LY.beds.map((b) => ({ x: b.x, who: null }));
  // keep x on the loft floor at row y (one open room now; refX is kept for the old call sites)
  const roomClamp = (x, y, refX, m = 14) => { const [lo, hi] = WORLD.floorX(y, m); return Math.max(lo, Math.min(hi, x)); };
  const FOODS = ['banana', 'shake', 'apple', 'drum'];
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
      mug: { at: 'table' }, laser: null, catTread: false, have: new Set(opts.have || ['yard', ...WORLD.D.items.map((q) => q.id), 'disc']), doorK: 0, doorTill: 0, lockK: 0, drops: [], coming: new Set(), said: (opts.memory && opts.memory.load && opts.memory.load()) || [],
    };
    WORLD.setHave(S.have); if (!S.have.has('yard')) S.lockK = 1;
    const clock = typeof opts.clock === 'function' ? opts.clock : null;
    if (clock) { const d = clock(); S.hour = d.getHours(); S.minute = d.getMinutes() + d.getSeconds() / 60; }
    const mkAgent = (c, i) => ({
      id: c.id, name: c.name, cfg: { ...c.cfg }, build: c.cfg.build, pump: 0, sleepSpot: c.sleep,
      x: c.x, y: c.y, path: [], speed: 30, state: 'idle', task: null, queue: [], wait: 1 + i * 0.7,
      pose: 'idle', frame: 0, face: 'normal', facing: 0, yaw: 0, yawT: 0, walkYaw: 0, stillFor: 0, food: null, bubble: null, emote: null,
      blinkAt: 1 + Math.random() * 3, anim: 0, withCat: null, catThere: false, hiCat: 40 + Math.random() * 120, last: [], quietUntil: 10 + Math.random() * 30, z: 0, facts: c.facts || null, training: false, status: 'Chilling', partner: null, color: c.color,
    });
    const agents = cast.map(mkAgent);
    const byId = Object.fromEntries(agents.map((a) => [a.id, a]));
    const log = (text, kind = 'info', who = null) => { S.logs.unshift({ text, kind, who, at: S.t }); S.logs = S.logs.slice(0, 12); S.listeners.forEach((f) => f('log')); };
    const isCoach = (a) => a.id === 'marcus';
    const lineBy = (key, a) => CHATTER.line(key, a && isCoach(a));
    const readTime = (t) => clamp(1.25 + t.length * 0.052, 1.8, 4.4);
    const say = (a, text, kind = 'chat', dur = 2.6) => { a.bubble = { text, kind, until: S.t + dur, born: S.t }; };
    const emote = (a, type, dur = 1.6) => { a.emote = { type, until: S.t + dur, born: S.t }; };
    const focus = (x, prio = 1, secs = 5) => { if (S.focus && S.focus.prio > prio && S.focus.until > S.t) return false; S.focus = { x, until: S.t + secs, prio }; return true; };
    const follow = (id, to, prio, secs = 12) => { if (S.focus && S.focus.prio > prio && S.focus.until > S.t) return; S.follow = { id, to, prio, until: S.t + secs }; };
    S.follow = null;

    // ---------------- movement
    // the floor beds, while they're out: solid, like the rest of the furniture (LY.solids)
    const fbed = { bag: 0, mat: 0 };
    const isOut = (k) => fbed[k] > 0 || agents.some((a) => a.state === 'sleep' && a.sleepAt && a.sleepAt.kind === k);
    const inside = (q, x, y) => x > q[0] && x < q[2] && y > q[1] && y < q[3];
    const nav = NAV.create({ X0, W, y0: 81.5, y1: FLOOR_MAX, bounds: (y) => WORLD.floorX(y, 0) }); let maps = {}, mapsAt = -1;
    // what can't be stood on right now, for a person and for the cat (he fits under the table and past the small stuff)
    function floorMap(who = 'man', a = null) {
      if (mapsAt !== WORLD.version()) { maps = {}; mapsAt = WORLD.version(); } // (something's been bought, or the yard's just been unlocked)
      const T = S.track && !(a && a.outing && a.outing.kind === 'race') ? S.track : null, k = `${who}${isOut('bag') ? 1 : 0}${isOut('mat') ? 1 : 0}${T ? 't' : ''}`; if (maps[k]) return maps[k];
      const Q = LY.solids, beds = [...(isOut('bag') ? Q.bag : []), ...(isOut('mat') ? Q.mat : []), T].filter(Boolean), all = [...Q.fixed, ...Object.keys(Q.bought).filter((q) => WORLD.has(q) || S.coming.has(q)).flatMap((q) => Q.bought[q])], m = who === 'cat' ? 6 : 10;
      const wall = (x, y) => WORLD.atWall(x, y, m);
      return (maps[k] = who === 'cat' ? nav.blockMap([...all.filter((q) => (q[4] == null && q[3] < 160) || q[6]), Q.box, ...beds], 4, 1, 3, wall) : nav.blockMap([...all, Q.box, Q.table, ...beds], 7, 2.5, 6, wall));
    }
    const has = (k) => S.have.has(k);
    // somewhere to stop? (not in the doorway, that's for walking through, and not right up against the outside of the house: the wall would hide half of them)
    const blocked = (x, y) => { if (nav.isShut(floorMap(), x, y) || WORLD.inDoorway(x, y)) return true; const w = WORLD.wall(Math.max(104, y)); return x > (w[0] + w[1]) / 2 && x < w[1] + 17; };
    // how much floor somebody takes up (from their middle): nobody else walks through that
    const WIDE = { 'g:bench': 22, 'g:row': 26, 'g:bagL': 20, 'g:pushup': 26, 'g:swing': 20, floorzen: 16, rope: 16, dance: 15, sweep: 15, water: 14, floor: 15, floorread: 15, floorphone: 15 };
    const girth = (o) => (o.state === 'task' && o.task && WIDE[o.task.pose]) || 13;
    const off = (o) => (o.state === 'sleep' && o.sleepAt && o.sleepAt.kind !== 'couch') || o.z > 0 || !!o.dip; // in bed, up on the box, or in the water
    const apart = (ax, ay, o, x = o.x, y = o.y) => Math.hypot((ax - x) / girth(o), (ay - y) / 5.5);
    const catBody = () => { const c = kitkat.cat; return c.surf === 'floor' && !c.air ? c : null; };
    // everybody a has to walk round. (the one they're with doesn't count, and nor does the cat when it's him they're going to)
    function bodies(a) {
      const L = []; for (const o of agents) if (o !== a) { if (o.keep) L.push({ x: o.keep[0], y: o.keep[1], state: 'task', task: o.task }); else if (!off(o)) L.push(o); } // (keep: a spot they're coming back to, between jumps)
      const c = catBody(); if (c && !a.withCat && !(c.scene && c.scene.a === a)) L.push(c);
      return L;
    }
    // the last steps to places the floor plan would say no to: in to the rack, up on the treadmill, between table and couch
    const COUCH_X = Math.round(LY.table.x0 - 11), COUCH_Y = 125, atCouch = (x, y) => y < LANE - 4 && x > COUCH_X + 2;
    // (stop: they stand next to that one, and get on from there: MOVES' `on`)
    const beside = (k) => { const q = MOVES[SPOTS[k].pose.slice(2)].on.at || [0, 0]; return [SPOTS[k].x + q[0], SPOTS[k].y + q[1]]; };
    const DOCKS = [
      { at: SPOTS.squat, by: [[SPOTS.squat.x, 146], [SPOTS.squat.x, 138]] },
      { at: SPOTS.mirror, by: [[SPOTS.mirror.x - 5, 162]] },
      { at: SPOTS.tread, by: [[SPOTS.tread.x - 5, 162], [LY.treadin.x, LY.treadin.y]] },
      { at: SPOTS.cable, stop: 1, by: [[362, 150], [346, 141], beside('cable')] },
      { low: 1, at: SPOTS.bench, stop: 1, by: [beside('bench')] },
      { low: 1, at: SPOTS.row, stop: 1, by: [beside('row')] },
      ...SPOTS.couch.map((q) => ({ at: q, by: [[q.x, COUCH_Y]] })),
      ...OUTINGS.DOCKS,
    ];
    // which stretch of the way in to d they're on (-1: not on it)
    const legOf = (d, x, y) => {
      const P0 = [...d.by, [d.at.x, d.at.y]]; if (d.low ? !nav.isShut(floorMap(), x, y) : y >= LANE - 6) return -1;
      for (let i = P0.length - 2; i >= 0; i--) { const [x0, y0] = P0[i], [x1, y1] = P0[i + 1], L = (x1 - x0) ** 2 + (y1 - y0) ** 2 || 1, t = clamp(((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / L, 0, 1); if (Math.hypot(x0 + (x1 - x0) * t - x, y0 + (y1 - y0) * t - y) < 4) return i; }
      return -1;
    };
    const dockOf = (x, y) => DOCKS.find((d) => legOf(d, x, y) >= 0);
    function route(ax, ay, bx, by, map, avoid) {
      const pts = [], d1 = DOCKS.find((d) => Math.hypot(d.at.x - bx, d.at.y - by) < 3), on = d1 ? legOf(d1, ax, ay) : -1; let sx = ax, sy = ay;
      // already on the way in: carry on
      if (on >= 0) return [...d1.by.slice(on + 1), ...(d1.stop ? [] : [[d1.at.x, d1.at.y]])];
      // out the way they came in (from wherever along it they are)
      const d0 = dockOf(ax, ay); if (d0) for (let i = legOf(d0, ax, ay); i >= 0; i--) { pts.push(d0.by[i]); [sx, sy] = d0.by[i]; }
      const [ex, ey] = d1 ? d1.by[0] : [bx, by]; pts.push(...nav.find(map, sx, sy, ex, ey, avoid));
      if (d1) pts.push(...d1.by.slice(1), ...(d1.stop ? [] : [[d1.at.x, d1.at.y]]));
      return pts;
    }
    const standing = (a) => bodies(a).filter((o) => o.isCat || o.state !== 'walk' || o.held > 0).map((o) => ({ x: o.x, y: o.y, rx: girth(o) + 1.5, ry: 6.5 }));
    function reroute(a, extra = []) { if (!a.goal) return; a.path = route(a.x, a.y, a.goal[0], a.goal[1], floorMap('man', a), [...standing(a), ...extra]); a.planned = S.t; }
    function walkTo(a, x, y, then) { a.goal = [x, y]; a.held = 0; a.ghost = 0; a.gate = 0; a.gap = 0; a.queued = 0; reroute(a); a.state = 'walk'; a.after = then || null; }
    const inNook = (x, y) => x > COUCH_X - 7 && y < 144 && x < 512;
    // the door to the yard: somebody on their way through it opens it, and it swings shut behind them
    function doorWanted() {
      if (WORLD.locked()) return false; const D = WORLD.DOOR;
      const near = (x, y, m) => WORLD.inDoorway(x, y, m, m + 27);
      for (const a of agents) { if (a.state === 'sleep' || a.dip) continue; if (near(a.x, a.y, 19)) return true; if (a.state !== 'walk') continue; let x = a.x, y = a.y, left = (a.x > WORLD.wallX(clamp(a.y, 104, 204)) ? 100 : 60) * Math.max(1, (a.hurry || 1) * 0.8); for (const p of a.path) { const w0 = WORLD.wallX(clamp(y, 104, 204)), w1 = WORLD.wallX(clamp(p[1], 104, 204)); if ((x - w0) * (p[0] - w1) < 0) { if (Math.abs(x - w0) < left) return true; break; } left -= Math.hypot(p[0] - x, p[1] - y); if (left < 0) break; [x, y] = p; } }
      const c = kitkat.cat; return c.surf === 'floor' && near(c.x, c.y, 34);
    }
    function tickDoor(dt) { if (doorWanted()) S.doorTill = S.t + 1.1; const to = S.t < S.doorTill && !WORLD.locked() ? 1 : 0; S.doorK = clamp(S.doorK + Math.sign(to - S.doorK) * Math.min(Math.abs(to - S.doorK), dt / 0.36), 0, 1); }
    const GAPWAIT = [764, 158], inGap = (x, y) => x > 742 && x < 771 && y > 114 && y < 150, wayOf = (o) => { const q = o.path.find((v) => Math.abs(v[1] - o.y) > 2) || o.path[0]; return q ? Math.sign(q[1] - o.y) : 0; };
    const gapBusy = (a, d) => agents.some((o) => o !== a && o.state === 'walk' && inGap(o.x, o.y) && wayOf(o) * d <= 0);
    // one step along the path, without walking into anybody. Somebody in the way: go round them if they're standing,
    // and if they're walking too, one of the two lets the other by
    const yields = (a, o) => (o.isCat ? true : o.held > 0 ? false : (a.training ? 1 : 0) !== (o.training ? 1 : 0) ? !a.training : (a.hurry > 1) !== (o.hurry > 1) ? !(a.hurry > 1) : agents.indexOf(a) > agents.indexOf(o));
    function mayStep(a, nx, ny, sp, dt) {
      if (S.doorK < 0.62) { const w = WORLD.wallX(clamp(a.y, 104, 204)), d0 = Math.abs(a.x - w), d1 = Math.abs(nx - w); if (d1 < 21 && d1 < d0 - 0.01 && a.y > WORLD.DOOR.y0 - 6 && a.path.slice(0, 2).some((p) => (p[0] - w) * (a.x - w) < 0)) return false; } // (it isn't open yet)
      if (a.ghost > S.t) return true;
      // the way in to the couch is one person wide: whoever's coming out goes first
      // (they wait off to the side, out of the way of whoever that is)
      const full = agents.some((o) => o !== a && o.state === 'walk' && inNook(o.x, o.y)); if (!full && a.gate) { a.gate = 0; reroute(a); return false; }
      if (full && !inNook(a.x, a.y)) {
        if (a.gate && Math.hypot(a.x - 438, a.y - 151) < 3 && a.path[0][0] !== 438 && (a.queued = (a.queued || 0) + dt) < 12) { a.held = 0.5; return false; }
        if (inNook(nx, ny)) { if (!a.gate) { a.gate = 1; a.path.unshift([438, 151]); return false; } if ((a.queued = (a.queued || 0) + dt) < 12) { a.held = 0.5; return false; } }
      }
      if (a.y < COUCH_Y - 3 && inNook(a.x, a.y) && agents.some((o) => o !== a && o.state === 'walk' && inNook(o.x, o.y) && o.y > COUCH_Y - 3) && (a.queued = (a.queued || 0) + dt) < 12) { a.held = 0.5; return false; } // (and nobody gets up while somebody's squeezing past)
      // the gap between the logs round the fire and the cooler: one way at a time. Whoever's in it finishes first
      if (has('fire')) {
        if (a.gap && !inGap(a.x, a.y) && a.path[0] && a.path[0][0] === GAPWAIT[0] && Math.hypot(a.x - GAPWAIT[0], a.y - GAPWAIT[1]) < 3 && gapBusy(a, a.gap) && (a.queued = (a.queued || 0) + dt) < 9) { a.held = 0.5; return false; }
        if (inGap(nx, ny) && !inGap(a.x, a.y)) { const d = wayOf(a); if (gapBusy(a, d) && (a.queued = (a.queued || 0) + dt) < 9) { if (d < 0 && !a.gap && a.y > 146) { a.gap = d; a.path.unshift([...GAPWAIT]); } else a.held = 0.5; return false; } }
        if (a.gap && !gapBusy(a, a.gap)) a.gap = 0;
      }
      a.queued = 0;
      const L = bodies(a), hit = L.find((o) => { const e = apart(nx, ny, o); return e < 1 && e < apart(a.x, a.y, o); });
      if (hit) {
        a.held = (a.held || 0) + dt; const moving = !hit.isCat && hit.state === 'walk' && !(hit.held > 0);
        if (!(moving && yields(a, hit)) && S.t - a.planned > 0.35) reroute(a, [{ x: hit.x, y: hit.y, rx: girth(hit) + 2, ry: 7 }]);
        // as good as there, and somebody's standing on the very spot: this'll do
        if (a.held > 0.6 && !moving && a.goal && a.goal[1] > LANE - 2 && !a.claim && Math.abs(a.goal[0] - a.x) < 15 && Math.abs(a.goal[1] - a.y) < 9) { a.path = []; a.held = 0; return false; }
        // somebody's in the spot they were going to use: something else, then
        if (a.held > 1.3 && !moving && a.claim && !a.training && a.goal[1] > LANE - 2 && Math.hypot(a.goal[0] - hit.x, a.goal[1] - hit.y) < 16) { a.after = null; stand(a); return false; }
        if (a.held > 3.2) { a.ghost = S.t + 0.7; a.held = 0; S.squeezed = (S.squeezed || 0) + 1; }
        return false;
      }
      a.held = Math.max(0, (a.held || 0) - dt * 3);
      // look where they're going: about to meet somebody? step round early
      if (S.t > (a.lookAt || 0)) {
        a.lookAt = S.t + 0.24; const d = Math.hypot(nx - a.x, ny - a.y) || 1, vx = ((nx - a.x) / d) * sp, vy = ((ny - a.y) / d) * sp;
        for (const o of L) {
          const w = !o.isCat && o.state === 'walk' && !(o.held > 0) && o.path[0], od = w ? Math.hypot(w[0] - o.x, w[1] - o.y) || 1 : 1, os = w ? o.speed * (o.hurry > 1 ? o.hurry : 1) : 0, ox = w ? ((w[0] - o.x) / od) * os : 0, oy = w ? ((w[1] - o.y) / od) * os : 0;
          if (!w && S.t - a.planned < 0.7) continue; if (w && !yields(a, o)) continue;
          for (let t = 0.2; t <= 1.1; t += 0.15) if (apart(a.x + vx * t, a.y + vy * t, o, o.x + ox * t, o.y + oy * t) < 1.05) { if (S.t - a.planned > 0.5) reroute(a, [{ x: o.x + ox * t, y: o.y + oy * t, rx: girth(o) + 3, ry: 7.5 }, { x: o.x + ox * (t + 0.5), y: o.y + oy * (t + 0.5), rx: girth(o) + 1, ry: 6.5 }]); return false; } // (a new way: start on it next step)
        }
      }
      return true;
    }
    // nobody hangs about right in front of what's in the gym: whoever's on it, you can see them
    const SHOW = [[4, 72, 187], [72, 146, 210], [122, 174, 178], [184, 278, 183], [278, 352, 210]], inShow = (x, y, w = 0) => SHOW.some(([l, r, b]) => x + w > l && x - w < r && y < b);
    function freeSpot(a) {
      for (let k = 0; k < 24; k++) {
        const y = LANE + 6 + Math.random() * (FLOOR_MAX - LANE - 6), [lo, hi] = WORLD.floorX(y, 18);
        // mostly stay in the part of the loft you're in, sometimes wander over to another
        let x;
        if (a && Math.random() < 0.65) { const z = WORLD.ZONES[WORLD.zoneAt(a.x, a.y)]; x = Math.max(lo, Math.min(hi, z.x0 + 14 + Math.random() * (z.x1 - z.x0 - 28))); }
        else x = lo + Math.random() * (hi - lo);
        if (!blocked(x, y) && !inShow(x, y, 6) && !inGame(a, x, y) && agents.every((o) => Math.hypot(o.x - x, o.y - y) > 26 && (!o.path.length || Math.hypot(o.path[o.path.length - 1][0] - x, o.path[o.path.length - 1][1] - y) > 26))) return [x, y];
      }
      return [-150 - Math.random() * 60, LANE + 30];
    }
    function stand(a) { offBox(a); release(a); a.withCat = null; a.catThere = false; a.bell = false; a.state = 'idle'; a.pose = 'idle'; a.task = null; a.food = null; a.face = 'normal'; a.wait = 1.5 + Math.random() * 3; a.status = 'Chilling'; }
    function offBox(a) { a.keep = null; if (a.z > 0 || a.dip) { const q = a.back || [LY.box.x0 - 17, LY.box.y1 - 2]; a.x = q[0]; a.y = q[1]; } if (a.lit === 'bean') a.y = LY.bean.y + 6; a.back = null; a.dip = null; a.lit = null; a.seatYaw = undefined; a.outing = null; a.bob = null; a.swim = false; a.z = 0; if (a.claim === 'box' && claims.box === a.id) S.boxClear = false; }
    // is anyone standing (or heading) within r of (x, y)?
    // (a game of frisbee needs its room, wherever the players happen to be running this second)
    const inGame = (a, x, y, pad = 0) => (S.games || []).some((G) => G.kind === 'frisbee' && !G.over && !G.who.includes(a) && (G.spots || G.spots0 || []).some((q) => Math.abs(q[0] - x) < 40 + pad && Math.abs(q[1] - y) < 14));
    function crowdAt(a, x, y, r) { return inGame(a, x, y) || agents.some((o) => { if (o === a || (o.state === 'sleep' && o.sleepAt && o.sleepAt.kind !== 'couch')) return false; const e = o.state === 'walk' ? (o.path.length ? o.path[o.path.length - 1] : null) : [o.x, o.y]; return e && Math.hypot(e[0] - x, e[1] - y) < r; }); }
    // start something on the spot, but step aside first if that spot is on top of someone
    function inPlace(a, fn) {
      if (!crowdAt(a, a.x, a.y, 12)) { a.path = []; fn(); return [a.x, a.y]; }
      for (const dx of [18, -18, 32, -32, 46, -46]) { const x = roomClamp(a.x + dx, Math.max(a.y, LANE), a.x); if (Math.abs(x - a.x) > 10 && !blocked(x, Math.max(a.y, LANE)) && !crowdAt(a, x, Math.max(a.y, LANE), 14)) { walkTo(a, x, Math.max(a.y, LANE), fn); return [x, Math.max(a.y, LANE)]; } }
      const [x, y] = freeSpot(a); walkTo(a, x, y, fn); return [x, y];
    }
    function busy(a) { return a.state === 'task' || a.state === 'walk' || a.state === 'sleep' || a.partner; }

    // ---------------- tasks: a task is { kind, until, onEnd }
    function doTask(a, kind, secs, opts = {}) {
      a.state = 'task'; a.task = { kind, until: S.t + secs, ...opts }; a.anim = 0;
      if (opts.status) a.status = opts.status;
    }

    // ---------------- how much talking there is
    // Never more than two conversations at once, never on top of each other, and nobody goes straight from one to the
    // next. (Talk that Talk counts as one.)
    const MAX_TALKS = 2, ROOM_TO_TALK = 118;
    let nextTalk = 8 + Math.random() * 10, nextWord = 6;
    // the conversations going on (or being walked to): where they are and who's in them
    function convos() {
      const L = []; for (const a of agents) if (a.partner && agents.indexOf(a) < agents.indexOf(a.partner)) L.push({ who: [a, a.partner], x: a.meet ? a.meet[0] : (a.x + a.partner.x) / 2, y: a.meet ? a.meet[1] : a.y });
      if (cur) { const a = byId[cur.from], b = byId[cur.to]; if (a && b) L.push({ who: [a, b], x: b.x, y: b.y, talk: true }); }
      return L;
    }
    const roomToTalk = (x, but = []) => { const L = convos().filter((c) => !c.who.some((o) => but.includes(o))); return L.length < MAX_TALKS && L.every((c) => Math.abs(c.x - x) >= ROOM_TO_TALK); };
    const talkedOut = (a) => S.t < (a.quietUntil || 0);
    // done talking: back to their own thing for a good while
    const hushFor = (a) => { a.quietUntil = S.t + 80 + Math.random() * 90; a.last = ['talk', ...(a.last || [])].slice(0, 4); };
    // something said to nobody in particular: only now and then, and never while there's plenty being said already
    const canRemark = (gap = 24) => { if (S.t < nextWord || agents.filter((o) => o.bubble).length > 1) return false; nextWord = S.t + gap + Math.random() * gap; return true; };
    function mutter(a, key, force) { if (a.bubble || (!force && !canRemark(34))) return; const t = lineBy(key, a); say(a, t, 'chat', readTime(t)); }

    // ---------------- autonomous life: everybody has things to do. One thing after another, not the same thing twice
    // in a row, and talking is just one of them
    const R1 = (a, b) => a + Math.random() * (b - a);
    const act = (a, pose, secs, o = {}) => doTask(a, 'pose', secs, { pose, ...o, onEnd: o.then || (() => stand(a)) });
    const free2 = (k) => !claims[k];
    const puff = (x, y, c, n = 3) => { for (let i = 0; i < n; i++) S.particles.push({ type: 'dust', x: x + R1(-3, 3), y: y - R1(0, 2), vx: R1(-7, 7), vy: R1(-6, -2), life: R1(0.5, 0.9), age: 0, c }); };
    // ---- the gym: anybody can have a go on anything that's free, whether or not they're really training
    const GYMKEYS = ['bench', 'cable', 'row', 'punch'], TRAINING_AT = ['squat', 'curl', 'tread', ...GYMKEYS];
    const FACE = { bench: 'On the bench', cable: 'On the pulldown', row: 'Rowing', punch: 'On the punching bag' };
    const warm = (a, pose) => { a.warm = pose; }; // (its pictures are drawn while they're on their way: sim's renderer does it)
    const useIt = (a, k, secs) => { claim(a, k); a.status = 'Off to the gym'; warm(a, SPOTS[k].pose); walkTo(a, SPOTS[k].x, SPOTS[k].y, () => { if (claims[k] !== a.id) return stand(a); a.facing = 0; act(a, SPOTS[k].pose, secs, { yaw: 0, status: FACE[k], then: () => { if (k === 'bench' || k === 'row') return stand(a); a.facing = 0; doTask(a, 'pose', 1.5, { pose: 'idle', yaw: 0, status: FACE[k], onEnd: () => stand(a) }); return undefined; } }); if (Math.random() < 0.35) timer(secs * 0.6, () => { if (a.task && a.task.pose === SPOTS[k].pose) mutter(a, 'gym'); }); return undefined; }); };
    const inUse = (k) => !free2(k) || agents.some((o) => o.training && o.trainAt === k);
    // the ring's a step up, with ropes round it: in through the corner, one at a time, and out the same way
    const RING = LY.ring;
    // the beanbag gives when somebody drops into it, bounces once and settles; and fills out again when they get up.
    // bean(): how squashed it is (0 as it was, 1 half, 2 right down) and how far above where they'll end up they are
    const inBean = (a) => a.lit === 'bean' && a.state === 'task' && !(a.z > 0);
    let beanIn = -9, beanOut = -9, beaner = null;
    function tickBean() {
      const a = agents.find(inBean) || null; if (a === beaner) return; if (a) { beanIn = S.t + 0.24; timer(0.26, () => { if (!inBean(a)) return; for (let i = 0; i < 9; i++) S.particles.push({ type: 'dust', x: a.x + (i % 2 ? 1 : -1) * R1(12, 20), y: a.y - R1(0, 7), vx: (i % 2 ? 1 : -1) * R1(6, 20), vy: R1(-9, -1), life: R1(0.35, 0.7), age: 0, c: '#d9d2c6' }); if (club.sfx) club.sfx('thud'); }); } else beanOut = S.t; beaner = a;
    }
    const bean = () => { if (!beaner) { const u = S.t - beanOut; return { d: u < 0.3 ? 1 : 0, up: 0 }; } const u = S.t - beanIn; if (u < 0) return { d: 0, up: 5 }; return { d: u < 0.1 ? 1 : u < 0.36 ? 2 : u < 0.52 ? 1 : 2, up: u < 0.1 ? 8 - u * 60 : u < 0.36 ? -1 : u < 0.52 ? 1 : 0 }; };
    const RSTEP = [[RING.inX, RING.inY - 5, Math.round(RING.z * 0.36)], [RING.inX, RING.inY - 10, Math.round(RING.z * 0.7)]], IN = [RING.inX - 3, RING.box[3] - 7, RING.z];
    const ropes = (a, x, y, status, then) => {
      const on = () => { a.back = [RING.inX, RING.inY]; a.lit = 'ring'; }; on();
      hop(a, RSTEP[0], 0.24, 2, { pose: 'walk', yaw: 180, status }, () => { on(); hop(a, RSTEP[1], 0.24, 2, { pose: 'walk', yaw: 180, status }, () => { on(); hop(a, IN, 0.62, 4, { pose: 'scoop', yaw: 180, status }, () => { on(); glide(a, x, y, status, then); }); }); });
    };
    const glide = (a, x, y, status, then) => { const t0 = S.t, x0 = a.x, y0 = a.y, d = Math.hypot(x - x0, (y - y0) * 1.5), secs = Math.max(0.2, d / 30); doTask(a, 'pose', secs, { pose: 'walk', yaw: walkYaw(x - x0, y - y0), status, move: () => { const u = clamp((S.t - t0) / secs, 0, 1); a.x = x0 + (x - x0) * u; a.y = y0 + (y - y0) * u; a.z = RING.z; }, onEnd: () => { a.x = x; a.y = y; a.z = RING.z; then(); } }); };
    const intoRing = (a, x, y, status, then) => walkTo(a, RING.inX, RING.inY, () => ropes(a, x, y, status, then));
    const outOfRing = (a, then) => { const o = (pose) => ({ pose, yaw: 0, status: 'Climbing out' }); glide(a, IN[0], IN[1], 'Climbing out', () => hop(a, RSTEP[1], 0.6, 4, o('scoop'), () => hop(a, RSTEP[0], 0.24, 1, o('walk'), () => hop(a, [RING.inX, RING.inY, 0], 0.24, 1, o('walk'), () => { a.z = 0; a.back = null; a.lit = null; then(); })))); };
    // two of them, gloves on, a few friendly rounds. bout: { a, b, step, next, left }
    let bout = null;
    const ringFree = () => free2('ring') && !bout && !kitkat.on('ring');
    function spar(a, b) {
      claim(a, 'ring'); claim(b, 'ring2'); const G = (bout = { a, b, on: 0, until: S.t + 45 }); warm(a, 'g:sparR'); warm(b, 'g:sparL');
      const mine = (o) => bout === G && byId[o.id] === o && claims[o === a ? 'ring' : 'ring2'] === o.id;
      const go = (o, x, y, yaw) => { o.status = 'Off to the ring'; intoRing(o, x, y, 'Getting in the ring', () => { if (!mine(o)) return; doTask(o, 'pose', 60, { pose: 'idle', yaw, status: 'In the ring' }); if (++G.on === 2) { say(rnd([a, b]), lineBy('spar', a), 'chat', 2.2); G.next = S.t + 1.9; G.left = 16 + Math.floor(Math.random() * 12); G.go = true; } }); };
      go(a, RING.L[0], RING.L[1], 60); timer(1.3, () => { if (mine(b)) go(b, RING.R[0], RING.R[1], -60); }); return true;
    }
    // one exchange: somebody throws something, and the other one blocks it, slips it, or wears it
    const THROW = { jab: [2, 3], cross: [4, 5], hook: [6, 7], body: [8, 9] }, TAKE = { block: [10, 11], slip: [12, 13], hit: [14, 15] };
    function endBout(why) {
      const G = bout; if (!G) return; bout = null; for (const o of [G.a, G.b]) { if (byId[o.id] !== o || !(claims.ring === o.id || claims.ring2 === o.id)) continue; release(o); if (o.z > 0 && o.state !== 'walk' && !o.training && !o.talking) { if (why === 'done') { doTask(o, 'pose', 1.7, { pose: 'five', facing: o === G.a ? 1 : -1, yaw: o === G.a ? 60 : -60, face: 'laugh', status: 'Good round', onEnd: () => {} }); timer(o === G.a ? 1.75 : 3.1, () => { if (byId[o.id] === o && o.z > 0 && !o.training && !o.talking) { release(o); outOfRing(o, () => stand(o)); } }); if (o === G.b) { doTask(o, 'pose', 3.2, { pose: 'five', yaw: -60, facing: -1, face: 'laugh', status: 'Good round', onEnd: () => {} }); } } else outOfRing(o, () => stand(o)); } else if (o.state === 'walk') stand(o); }
      if (why === 'done') timer(0.35, () => burst((G.a.x + G.b.x) / 2, G.a.y - RING.z - 44, 'spark', 8));
    }
    function tickBout() {
      const G = bout; if (!G) return; const { a, b } = G, ok = (o, k) => byId[o.id] === o && claims[k] === o.id && !o.training && !o.talking && (!G.go || o.z > 0);
      if (!ok(a, 'ring') || !ok(b, 'ring2') || S.night > 0.5 || (!G.go && S.t > G.until)) return endBout('off');
      if (!G.go) return undefined;
      const set = (o, at) => { const p = o === a ? 'g:sparR' : 'g:sparL'; if (o.state === 'task' && o.task && o.task.pose === p) o.task.at = at; else doTask(o, 'pose', 60, { pose: p, at, yaw: 0, status: 'Sparring' }); };
      if (!G.ready) { set(a, 0); set(b, 1); G.ready = 1; }
      if (G.do) { const u = S.t - G.do.t0, [h, d] = G.do.a ? [a, b] : [b, a], T1 = THROW[G.do.what], T2 = TAKE[G.do.how]; set(h, u < 0.11 ? T1[0] : u < 0.27 ? T1[1] : u < 0.38 ? T1[0] : 0); set(d, u < 0.07 ? 0 : u < 0.13 ? T2[0] : u < 0.36 ? T2[1] : u < 0.46 ? T2[0] : 1); if (!G.do.said && u > 0.12) { G.do.said = 1; const sx = (h.x + d.x) / 2 + (G.do.a ? 5 : -5), sy = d.y - RING.z - (G.do.what === 'body' ? 27 : 38); if (G.do.how !== 'slip') burst(sx, sy, 'spark', G.do.how === 'hit' ? 5 : 2); if (G.do.how === 'hit' && club.sfx) club.sfx('thud'); } if (u > 0.5) G.do = null; return undefined; }
      // shuffling about between punches
      set(a, Math.floor(S.t * 4.2) % 2); set(b, Math.floor(S.t * 4.2 + 1) % 2);
      if (S.t > G.next) { if (--G.left <= 0) return endBout('done'); const k = Math.random(); G.do = { t0: S.t, a: Math.random() < 0.5, what: rnd(['jab', 'jab', 'jab', 'cross', 'cross', 'hook', 'body']), how: k < 0.5 ? 'block' : k < 0.78 ? 'slip' : 'hit' }; G.next = S.t + (Math.random() < 0.4 ? 0.56 : R1(0.8, 1.7)); }
      return undefined;
    }
    // what each move does to the things round it: the bag swings, the stack goes up
    function tickMoves() {
      S.lift = 0; for (const a of agents) {
        const L = a.seq || (a.state === 'task' && a.task) ? look(a) : null, id = L && AV.isBig(L.pose) ? L.pose.slice(2) : null, m = id && MOVES[id]; if (!m || !m.per) { a.lastAt = -1; continue; }
        const at = L.frame, was = a.lastAt; if (id === 'pulldown') { const u = a.seq ? at / m.n : (a.anim / m.per / m.n) % 1; S.lift = u < 0.5 ? Math.min(1, u / 0.44) : 1 - Math.min(1, (u - 0.5) / 0.44); S.lift = S.lift * S.lift * (3 - 2 * S.lift); } if (at === was) continue; a.lastAt = at; if (was < 0) continue;
        if (m.hits && m.hits[at]) { const d = id === 'bagR' ? 1 : -1, k = m.hits[at]; GYMLIFE.hitBag(d, k, S.t); for (let i = 0; i < 2 + k * 2; i++) S.particles.push({ type: 'dust', x: a.x + d * 25 + R1(-1, 1), y: a.y - (k === 1.1 ? 25 : 36) + R1(-3, 3), vx: d * R1(-14, 6), vy: R1(-10, 4), life: R1(0.25, 0.5), age: 0, c: '#d8c3a4' }); if (club.sfx) club.sfx('thud'); }
      }
    }
    const DO = {
      bench: { w: 0.9, ok: () => !inUse('bench'), go: (a) => useIt(a, 'bench', R1(12, 20)) },
      cable: { w: 0.8, ok: () => !inUse('cable'), go: (a) => useIt(a, 'cable', R1(12, 20)) },
      row: { w: 0.8, ok: () => !inUse('row') && !kitkat.on('row'), go: (a) => useIt(a, 'row', R1(12, 22)) },
      punch: { w: 1.3, ok: () => !inUse('punch'), go: (a) => useIt(a, 'punch', R1(12, 22)) },
      kettle: { w: 0.6, ok: () => free2('bell'), go: (a) => {
        // off the floor with it, over to some open space, a few swings, and back where it came from
        const p = floorSpot(a); if (!p) return stand(a); claim(a, 'bell'); a.status = 'Getting a kettlebell'; warm(a, 'g:swing'); const mine = () => claims.bell === a.id, [bx, by] = LY.bellat;
        const down = (pose, secs, then) => act(a, pose, secs, { yaw: 180, status: 'Getting a kettlebell', then: () => { if (mine()) then(); else stand(a); } });
        return walkTo(a, bx, by, () => down('scoop', 0.6, () => { a.bell = true; down('scoopbell', 0.3, () => walkTo(a, ...(floorSpot(a) || p), () => act(a, 'g:swing', R1(8, 14), { yaw: 0, status: 'Swinging a kettlebell', then: () => { if (!mine()) return stand(a); a.status = 'Putting it back'; return walkTo(a, bx, by, () => down('scoopbell', 0.5, () => { a.bell = false; down('scoop', 0.12, () => stand(a)); })); } }))); })); } },
      pushup: { w: 0.6, go: (a) => floorMove(a, 'g:pushup', 'Doing push-ups', R1(8, 14)) },
      spar: { w: 1.2, coach: 1.7, ok: () => ringFree(), go: (a) => { const L = agents.filter((o) => o !== a && !o.partner && !o.training && !o.talking && !o.withCat && !o.outing && !(o.z > 0) && !o.dip && o.x < 540 && (o.state === 'idle' || (o.state === 'task' && o.task && o.task.soft))).sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x)); if (!L.length) return DO.punch.ok() ? DO.punch.go(a) : stand(a); const b = L[0]; release(b); b.path = []; return spar(...(Math.random() < 0.5 ? [a, b] : [b, a])); } },
      phone: { w: 0.9, go: (a) => { const [x, y] = freeSpot(a); walkTo(a, x, y, () => act(a, 'phone', R1(9, 18), { yaw: R1(-22, 22), face: 'normal', soft: true, status: 'On their phone' })); } },
      rug: { w: 1.1, ok: () => S.night < 0.5 && !isOut('bag') && (free2('rug0') || free2('rug1')), go: (a) => {
        const k = free2('rug0') && (!free2('rug1') || Math.random() < 0.5) ? 0 : 1; claim(a, 'rug' + k); a.status = 'Off to the rug'; const what = rnd(['floorread', 'floorread', 'floorphone', 'floor']);
        walkTo(a, k ? -67 : -102, k ? 170 : 163, () => act(a, what, R1(18, 34), { yaw: k ? -14 : 14, face: what === 'floor' ? 'blink' : 'normal', status: what === 'floorread' ? 'Reading a book' : what === 'floor' ? 'Taking a minute' : 'On their phone, on the rug' })); } },
      couch: { w: 1.5, go: (a) => couch(a) },
      snack: { w: 1.0, ok: () => free2('fridge'), go: (a) => snack(a) },
      cook: { w: 0.6, ok: () => free2('counter1'), go: (a) => { claim(a, 'counter1'); a.status = 'Off to the kitchen'; const c = SPOTS.counter[1]; walkTo(a, c.x, c.y, () => { const n = R1(10, 16); act(a, 'stir', n, { yaw: 126, status: 'Cooking something', then: () => { a.food = rnd(['drum', 'shake']); release(a); const seat = openSeat(a); if (seat) walkTo(a, seat.x, seat.y, () => eat(a, 'sit')); else { const [x, y] = freeSpot(a); walkTo(a, x, y, () => eat(a, 'idle')); } } }); for (let t = 0.6; t < n; t += 0.5) timer(t, () => { if (a.task && a.task.pose === 'stir') S.particles.push({ type: 'steam', x: c.x + 12 + R1(-2, 2), y: c.y - 25, vx: R1(-2, 2), vy: -9, life: 1.3, age: 0, c: '#ffffff' }); }); }); } },
      coffee: { w: 0.8, ok: () => free2('counter0'), go: (a) => { claim(a, 'counter0'); a.status = 'Making a coffee'; const c = SPOTS.counter[0]; walkTo(a, c.x, c.y, () => act(a, 'reach', 2.6, { yaw: 170, status: 'Making a coffee', then: () => { release(a); a.food = 'coffee'; const win = Math.random() < 0.5 && free2('window1'), [x, y] = win ? [494, 163] : freeSpot(a); if (win) claim(a, 'window1'); walkTo(a, x, y, () => { a.facing = win ? 1 : a.facing; doTask(a, 'eat', R1(9, 15), { base: 'idle', yaw: win ? 40 : undefined, status: win ? 'Coffee by the window' : 'Having a coffee', onEnd: () => { a.food = null; stand(a); } }); }); } })); } },
      window: { w: 0.5, ok: () => free2('window0') && !isOut('bag'), go: (a) => { claim(a, 'window0'); a.status = 'Looking outside'; walkTo(a, -59, 140, () => act(a, 'idle', R1(6, 11), { yaw: -158, status: 'Looking out the window' })); } },
      rope: { w: 0.8, ok: () => free2('floor0'), go: (a) => { claim(a, 'floor0'); a.status = 'Finding the jump rope'; walkTo(a, ...LY.ropeat, () => act(a, 'rope', R1(8, 14), { yaw: R1(-16, 16), face: 'happy', status: 'Jumping rope' })); } },
      // a few minutes on the round rug in the bunk room: get comfy, close the eyes, breathe
      meditate: { w: 1.0, ok: () => free2('zen'), go: (a) => { claim(a, 'zen'); a.status = 'Off to the rug'; walkTo(a, -260, 176, () => { const n = R1(15, 26); act(a, 'floor', 1.2, { yaw: 0, status: 'Getting comfy', then: () => { act(a, 'floorzen', n, { yaw: 0, face: 'calm', status: 'Meditating', then: () => act(a, 'floor', 0.9, { yaw: 0, face: 'happy', status: 'Feeling lighter' }) }); for (let t = 1.6; t < n - 1; t += R1(1.3, 2.4)) timer(t, () => { if (a.task && a.task.pose === 'floorzen') S.particles.push({ type: 'steam', x: a.x + (Math.random() < 0.5 ? -1 : 1) * R1(13, 19), y: a.y - R1(14, 30), vx: R1(-0.8, 0.8), vy: -5, life: 2.4, age: 0, c: '#ffe9b0' }); }); } }); }); } },
      box: { w: 1.0, ok: () => free2('box') && !kitkat.on('box'), go: (a) => boxJumps(a) },
      mirror: { w: 0.7, ok: () => !inUse('tread'), go: (a) => { claim(a, 'tread'); a.status = 'Checking the mirror'; walkTo(a, SPOTS.mirror.x + R1(-3, 3), SPOTS.mirror.y, () => { a.facing = 0; act(a, 'flex', 3.6, { yaw: 172, face: 'smug', status: 'Mirror check' }); emote(a, 'spark', 1.4); if (Math.random() < 0.4) mutter(a, 'mirror'); }); } },
      stretch: { w: 0.6, go: (a) => { const [x, y] = freeSpot(a); walkTo(a, x, y, () => act(a, 'stretch', R1(4, 6), { face: 'blink', soft: true, status: 'Stretching' })); } },
      dance: { w: 0.5, ok: () => !agents.some((o) => o.task && o.task.pose === 'dance'), go: (a) => { const [x, y] = freeSpot(a); a.status = 'This is their song'; walkTo(a, x, y, () => { const n = R1(6, 11); act(a, 'dance', n, { sway: 18, face: 'laugh', status: 'Dancing' }); for (let t = 0.3; t < n; t += 0.8) timer(t, () => { if (a.task && a.task.pose === 'dance') S.particles.push({ type: 'note', x: a.x + R1(-13, 13), y: a.y - R1(44, 54), vx: R1(-4, 4), vy: -9, life: 1.4, age: 0, c: rnd(['#fde047', '#7dd3fc', '#f9a8d4', '#a3e635']) }); }); }); } },
      plants: { w: 0.6, ok: () => free2('plants'), go: (a) => { claim(a, 'plants'); a.status = 'Fetching the watering can'; const left = a.x < 180 || !has('yard'), d = left ? -1 : 1; walkTo(a, ...PLANTS[left ? 0 : 1], () => { const n = R1(5, 8); act(a, 'water', n, { yaw: d * 74, face: 'happy', status: 'Watering the plants' }); for (let t = 0.5; t < n - 0.3; t += 0.09) timer(t, () => { if (a.task && a.task.pose === 'water') S.particles.push({ type: 'drop', x: a.x + d * R1(14, 17), y: a.y - 21, vx: d * R1(6, 14), vy: R1(-4, 6), life: 0.4, age: 0, c: rnd(['#7dd3fc', '#bae6fd', '#38bdf8']) }); }); }); } },
      sweep: { w: 0.4, coach: 1.5, ok: () => !agents.some((o) => o.task && o.task.pose === 'sweep'), go: (a) => { let n = 3; const d = Math.random() < 0.5 ? 1 : -1, y = R1(LANE + 12, FLOOR_MAX - 6); a.status = 'Getting the broom'; const [x0] = freeSpot(a); const go = () => { act(a, 'sweep', 4.4, { yaw: d * 24, status: 'Sweeping up', then: () => { if (--n > 0) { const x = roomClamp(a.x + d * 24, y, a.x, 26); if (!blocked(x, y) && !crowdAt(a, x, y, 24)) { a.status = 'Sweeping up'; return walkTo(a, x, y, go); } } return stand(a); } }); for (let t = 0.5; t < 4.2; t += 1.1) timer(t, () => { if (a.task && a.task.pose === 'sweep') puff(a.x + d * 8, a.y, 'rgba(220,205,180,0.6)', 2); }); }; walkTo(a, blocked(x0, y) ? 280 : x0, y, go); } },
      stroll: { w: 0.7, go: (a) => { const [x, y] = freeSpot(a); walkTo(a, x, y, () => { stand(a); a.wait = R1(4, 9); }); } },
    };
    // (somebody already standing about where that happens: not now)
    const AT = { rope: LY.ropeat, meditate: [-260, 176], window: [-59, 140], box: [LY.box.x0 - 17, LY.box.y1 - 2], ...Object.fromEntries(GYMKEYS.map((k) => [k, [SPOTS[k].x, SPOTS[k].y]])), plants: (a) => (a.x < 180 || !has('yard') ? PLANTS[0] : PLANTS[1]) }, atOf = (k) => AT[k] || OUT.AT[k];
    const taken = (a, x, y) => agents.some((o) => { if (o === a || off(o)) return false; const e = o.state === 'walk' && o.goal ? o.goal : [o.x, o.y]; return Math.abs(e[0] - x) < 26 && Math.abs(e[1] - y) < 9; });
    // something that only needs a bit of open floor in the gym
    function floorSpot(a) {
      let p = null; for (let k = 0; k < 30 && !p; k++) { const x = R1(26, 340), y = R1(LANE + 18, FLOOR_MAX - 5); if (!blocked(x, y) && !blocked(x - 16, y) && !blocked(x + 16, y) && !inShow(x, y, 8) && !crowdAt(a, x, y, 36)) p = [x, y]; }
      return p;
    }
    function floorMove(a, pose, status, secs) {
      const p = floorSpot(a); if (!p) return stand(a); a.status = 'Off to the gym'; warm(a, pose); return walkTo(a, p[0], p[1], () => act(a, pose, secs, { yaw: 0, status }));
    }
    // up on the jump box and back down, a few times (whoever's towel that is gets moved first)
    function boxJumps(a) {
      claim(a, 'box'); const B = LY.box, x0 = B.x0 - 17, y0 = B.y1 - 2, z1 = B.sortY + 0.2 - B.topY; let n = 4 + Math.floor(Math.random() * 3); a.status = 'Eyeing the jump box';
      const mine = () => claims.box === a.id && byId[a.id] === a, onTop = B.sortY + 0.2;
      // one move: a pose for so long, on the way from one place to another if it's a jump
      const move = (at, secs, then, o = {}) => {
        const t0 = S.t, [fx, fy, fz] = [a.x, a.y, a.z || 0], to = o.to;
        const go = to && (() => { const u = clamp((S.t - t0) / secs, 0, 1), d = fy - fz + (to[1] - to[2] - fy + fz) * u - Math.sin(u * Math.PI) * o.up; a.x = fx + (to[0] - fx) * u; a.y = Math.max(fy, to[1]); a.z = Math.max(0.01, a.y - d); });
        doTask(a, 'pose', secs, { pose: at === null ? 'idle' : 'box', at, yaw: 74, status: 'Box jumps', jump: true, move: go, onEnd: () => { if (!mine()) return; if (to) [a.x, a.y, a.z] = to; then(); } });
      };
      const TOP = [B.x, onTop, z1], FLOOR = [x0, y0, 0];
      const round = () => {
        if (--n < 0) { S.boxClear = false; stand(a); return; }
        // load up, jump, land, stand tall; then hop back down
        const steps = [[0, 0.34], [1, 0.42, { to: TOP, up: 15 }], [2, 0.26], [null, 0.6], [1, 0.36, { to: FLOOR, up: 5 }], [2, 0.24], [null, 0.5]];
        const next = () => { const q = steps.shift(); if (q) move(q[0], q[1], next, q[2]); else round(); }; next();
      };
      walkTo(a, x0, y0, () => { if (!mine()) return; a.z = 0; a.keep = [x0, y0]; act(a, 'reach', 0.9, { yaw: 74, status: 'Moving the towel', then: () => { if (!mine()) return; S.boxClear = true; round(); } }); });
    }
    function think(a) {
      if (S.night > 0.5) return goSleep(a);
      const free = agents.filter((o) => o !== a && !o.partner && !o.training && !o.talking && !o.withCat && !talkedOut(o) && (o.state === 'idle' || (o.state === 'task' && o.task && o.task.soft)));
      if (S.mug.at === 'floor' && !S.mug.by && S.t - S.mug.t > 3 && Math.random() < 0.6) return pickMug(a);
      let r = Math.random();
      if (S.t > catNext && r < 0.3 && kitkat.open()) { catNext = S.t + 40 + Math.random() * 55; const k = Math.random(), what = k < 0.66 ? 'pet' : k < 0.88 || S.t < dinnerNext ? 'laser' : 'dinner'; if (what === 'dinner') dinnerNext = S.t + 420; kitkat.scene(what, a); a.wait = 2.5; return undefined; }
      if (S.t > admireNext && r < 0.2 && kitkat.asleep() && S.night < 0.5) { admireNext = S.t + 140 + Math.random() * 160; return admire(a); }
      // a word with somebody, when it's been quiet for a bit and neither of them has just been talking
      if (S.t > nextTalk && !talkedOut(a) && free.length && !talks.length && chat(a, rnd(free))) return undefined;
      // or something of their own: whatever they haven't done lately
      const last = a.last || [], opt = Object.entries({ ...DO, ...OUT.DO }).filter(([k, d]) => !last.slice(0, 3).includes(k) && (!d.ok || d.ok(a)) && !(atOf(k) && taken(a, ...(typeof atOf(k) === 'function' ? atOf(k)(a) : atOf(k))))).map(([k, d]) => [k, isCoach(a) && d.coach ? d.coach : typeof d.w === 'function' ? d.w() : d.w]);
      r = Math.random() * opt.reduce((t, o) => t + o[1], 0); let k = 'stroll'; for (const [n, w] of opt) if ((r -= w) <= 0) { k = n; break; }
      a.last = [k, ...last].slice(0, 4); return (DO[k] || OUT.DO[k]).go(a);
    }
    // ---- Kitkat's people: he asks for them through these (see "him and the people" in catlife.js)
    let catNext = 14, dinnerNext = 60, admireNext = 30;
    const onSeat = (a) => a.claim && a.claim.startsWith('couch') && a.state !== 'walk';
    const folk = {
      free: (a) => byId[a.id] === a && !a.training && !a.talking && !a.partner && !a.withCat && (a.state === 'idle' || (a.state === 'task' && a.task && a.task.kind === 'sit')),
      take(a) { if (!folk.free(a)) return false; const seated = onSeat(a); if (!seated) release(a); a.path = []; a.food = null; a.withCat = true; a.catThere = false; doTask(a, 'pose', 600, { pose: seated ? 'sit' : 'idle' }); return true; },
      ok: (a) => byId[a.id] === a && a.withCat && !a.training && !a.talking,
      go(a, x, y, yaw) { if (!folk.ok(a)) return; a.catThere = false; walkTo(a, x, clamp(y, LANE - 1, FLOOR_MAX), () => { a.catThere = true; a.facing = Math.sign(yaw); doTask(a, 'pose', 600, { pose: 'idle', yaw }); }); },
      there: (a) => a.catThere,
      pose(a, pose, o = {}) { if (!folk.ok(a)) return; const same = a.state === 'task' && a.task && a.task.pose === pose, t = a.anim; doTask(a, 'pose', 600, { pose, ...o }); if (same) a.anim = t; },
      say(a, t) { if (!kitkat.cat.firm && Math.random() < 0.4) return; if (byId[a.id] === a) say(a, t, 'chat', readTime(t) + 0.3); },
      emote: (a, t, d) => emote(a, t, d),
      done(a) { if (a.withCat && byId[a.id] === a) stand(a); a.withCat = null; a.catThere = false; },
    };
    // whoever's near enough to see what he just did has something to say about it
    function crowd(key, r) {
      if (key !== 'mug' && !canRemark(18)) return;
      const c = kitkat.cat, L = agents.filter((a) => a.state !== 'sleep' && !a.talking && !a.partner && !a.withCat && a.state !== 'walk' && Math.abs(a.x - c.x) < r).sort((p, q) => Math.abs(p.x - c.x) - Math.abs(q.x - c.x)).slice(0, key === 'mug' || key === 'cardio' ? 2 : 1);
      L.forEach((a, i) => timer(0.25 + i * 1.7, () => {
        if (byId[a.id] !== a || a.state === 'sleep' || a.partner || a.talking) return;
        const t = lineBy(key, a); say(a, t, 'chat', readTime(t) + 0.4); a.faceOverride = { face: key === 'cardio' ? 'laugh' : key === 'mug' ? 'shock' : 'smug', until: S.t + 1.8 };
        if (a.state === 'idle') { a.facing = a.x < c.x ? 1 : -1; a.yaw = a.facing * 40; a.stillFor = -2.4; a.wait = Math.max(a.wait, 2.6); }
      }));
    }
    function clink(x, y) {
      burst(x, y - 2, 'spark', 6); for (let i = 0; i < 9; i++) S.particles.push({ type: 'drop', x: x + Math.random() * 4 - 2, y: y - 3, vx: Math.random() * 40 - 20, vy: -26 - Math.random() * 26, life: 0.55, age: 0, c: rnd(['#6b4023', '#8a5632', '#4e2d17']) });
      log('Kitkat knocked the mug off the table', 'cat', 'kitkat'); if (club.sfx) club.sfx('clink');
    }
    // somebody picks the mug up and puts it back
    function pickMug(a) {
      const m = S.mug; m.by = a.id; a.status = 'Picking up the mug';
      const mine = () => m.by === a.id, lost = () => { if (m.at === 'hand') { m.at = 'table'; } m.by = null; };
      a.mugJob = lost; const side = m.x > 300 ? -1 : 1, y = clamp(m.y + 1, LANE - 14, FLOOR_MAX);
      walkTo(a, m.x + side * 12, Math.max(y, 143), () => {
        if (!mine() || m.at !== 'floor') { stand(a); return; }
        doTask(a, 'pose', 1.1, { pose: 'pet', yaw: -side * 60, status: 'Picking up the mug', onEnd: () => {
          m.at = 'hand'; const t = lineBy('mugpick', a); say(a, t, 'chat', readTime(t) + 0.3);
          walkTo(a, COUCH_X, 137, () => { doTask(a, 'pose', 0.9, { pose: 'reach', yaw: 74, status: 'Putting the mug back', onEnd: () => { if (mine()) { m.at = 'table'; m.by = null; m.r = 0; } a.mugJob = null; stand(a); } }); });
        } });
      });
    }
    // he's asleep on his window seat: go and look at him
    function admire(a) {
      const s = kitkat.SURF.seat; a.status = 'Checking on Kitkat';
      walkTo(a, s.x + (a.x < s.x ? -13 : 15), LANE - 7, () => { a.facing = 0; if (!kitkat.asleep()) { stand(a); return; } const t = lineBy('asleep', a); doTask(a, 'pose', 4.2, { pose: 'idle', yaw: a.x < s.x ? 150 : -150, status: 'Watching Kitkat sleep', onEnd: () => stand(a) }); say(a, t, 'chat', readTime(t) + 0.8); emote(a, 'heart', 1.6); });
    }
    function snack(a) {
      if (claims.fridge) { const [x, y] = freeSpot(a); return walkTo(a, x, y, () => stand(a)); }
      claim(a, 'fridge');
      a.status = 'Getting a snack';
      walkTo(a, SPOTS.fridge.x, SPOTS.fridge.y, () => {
        // the door is hinged on the left: stand by the handle, turn into the fridge and reach in
        S.fridgeOpenUntil = S.t + 2.3; a.facing = 0; kitkat.heardFridge(a); if (Math.random() < 0.5) mutter(a, 'fridge');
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
      a.status = `Eating ${n}`; if (Math.random() < 0.3) timer(1.6, () => { if (a.state === 'task' && a.task && a.task.kind === 'eat') mutter(a, 'eat'); });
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
      a.status = 'Off to the couch';
      return walkTo(a, seat.x, seat.y, () => {
        // somebody's already there: now and then they get talking
        const o = agents.find((q) => q !== a && q.state === 'task' && q.task && q.task.kind === 'sit' && !q.withCat && !q.partner && onSeat(q)), k = Math.random();
        if (o && k < 0.5 && S.t > nextTalk && !talkedOut(a) && !talkedOut(o) && roomToTalk(seat.x)) { watchTV(a, 14); nextTalk = S.t + 13 + Math.random() * 30; timer(1.4, () => { const sits = (q) => byId[q.id] === q && q.state === 'task' && q.task && q.task.kind === 'sit' && !q.withCat && !q.partner; if (sits(a) && sits(o) && roomToTalk(seat.x)) { a.partner = o; o.partner = a; converse(a, o, true); } }); return; }
        if (k < 0.45) doTask(a, 'sit', R1(16, 28), { pose: 'read', status: 'Reading a book', onEnd: () => stand(a) });
        else if (k < 0.65) doTask(a, 'sit', R1(12, 20), { pose: 'sitphone', status: 'On their phone', onEnd: () => stand(a) });
        else { watchTV(a, R1(14, 26)); if (Math.random() < 0.3) timer(2, () => { if (a.state === 'task' && a.task && a.task.kind === 'sit') mutter(a, 'tv'); }); }
      });
    }
    function watchTV(a, secs) { a.status = 'Watching TV'; doTask(a, 'sit', secs, { onEnd: () => stand(a) });
    }
    // two people meet somewhere nobody else is, well away from any other conversation. false: not now
    function chat(a, b, force) {
      if (!force && convos().length >= MAX_TALKS) return false;
      let best = null;
      for (let k = 0; k < 70; k++) {
        const y = LANE + 9 + Math.random() * (FLOOR_MAX - LANE - 14), mid = (a.x + b.x) / 2, x = roomClamp(k < 40 ? mid + (Math.random() * 2 - 1) * (30 + k * 5) : X0 + Math.random() * W, y, mid, 30);
        if (blocked(x - 13, y) || blocked(x + 13, y) || blocked(x, y) || inShow(x, y, 20) || inGame(a, x, y, 13)) continue;
        if (convos().some((c) => Math.abs(c.x - x) < ROOM_TO_TALK && !c.who.includes(a) && !c.who.includes(b))) continue;
        // (nobody else's spot, or on the way to being it)
        if (agents.some((o) => { if (o === a || o === b) return false; const e = o.state === 'walk' && o.goal ? o.goal : [o.x, o.y]; return Math.abs(e[0] - x) < 40 && Math.abs(e[1] - y) < 13; })) continue;
        const cost = Math.abs(a.x - x) + Math.abs(b.x - x) + Math.random() * 30; if (!best || cost < best[2]) best = [x, y, cost];
      }
      if (!best) return false;
      const [mx, my] = best; if (b.state === 'task' || b.state === 'walk') interrupt(b);
      a.partner = b; b.partner = a; a.meet = b.meet = [mx, my]; nextTalk = S.t + 13 + Math.random() * 30;
      let arrived = 0;
      const go = (o) => { doTask(o, 'pose', 99, { pose: 'idle', facing: o.x < mx ? 1 : -1 }); if (++arrived < 2 || a.partner !== b || b.partner !== a) return; converse(a, b); };
      a.status = `Going to talk to ${b.id === 'you' ? 'you' : b.name}`; b.status = `Going to talk to ${a.id === 'you' ? 'you' : a.name}`;
      const s = a.x <= b.x ? -1 : 1; walkTo(a, mx + s * 13, my, () => go(a)); walkTo(b, mx - s * 13, my, () => go(b));
      return true;
    }
    const nowSec = () => Math.round((clock ? clock() : new Date()).getTime() / 1000);
    function converse(p, q, seated) {
      p.facing = p.x <= q.x ? 1 : -1; q.facing = -p.facing; p.meet = q.meet = [(p.x + q.x) / 2, p.y];
      for (const [o, w] of [[p, q], [q, p]]) o.status = `Talking to ${w.id === 'you' ? 'you' : w.name}`;
      const coach = isCoach(p) ? p : isCoach(q) ? q : null, flip = Math.random() < 0.5, A = coach ? (coach === p ? q : p) : flip ? q : p, B = coach || (A === p ? q : p);
      // somebody close enough to butt in (not you: they'd have to say your name)
      const near = agents.find((o) => o !== p && o !== q && o.id !== 'you' && !isCoach(o) && !o.partner && !o.talking && !o.withCat && !o.training && !o.bubble && (o.state === 'idle' || (o.state === 'task' && o.task && (o.task.kind === 'sit' || o.task.kind === 'eat'))) && Math.abs(o.x - (p.x + q.x) / 2) < 96);
      const liveOne = agents.find((o) => o.training && o !== p && o !== q && o.id !== 'you'), d = clock ? clock() : new Date(), now = nowSec(), last = (k) => (S[k] ? S.t - S[k] : 1e9);
      const C = CHATTER.pick({ marcus: coach, seated: seated && !coach, fire: seated && !coach && Boolean(OUT.byFire(p)), c: near, A: CHATTER.view(A.facts, now), B: CHATTER.view(B.facts, now), hour: S.hour, dow: d.getDay(), month: d.getMonth(), day: d.getDate(), live: liveOne && liveOne.name, unit: opts.unit && opts.unit(), cat: { asleep: kitkat.asleep(), mug: last('mugAt'), cardio: last('cardioAt') }, names: { a: A.name, b: B.name, c: near && near.name }, seen: S.said });
      const who = { a: A, b: B, m: coach, c: near }, lines = C ? C.lines : [];
      if (C) { S.said.push(C.id); if (S.said.length > 220) S.said.splice(0, S.said.length - 220); if (opts.memory && opts.memory.save) opts.memory.save(S.said); }
      S.lastChat = C && { id: C.id, who: [A.id, B.id], lines };
      for (const o of [p, q]) doTask(o, 'chat', 99, seated ? { base: 'sit' } : {});
      let k = 0;
      const next = () => {
        if (p.partner !== q || q.partner !== p || !p.task || !q.task) return;
        if (k < lines.length) {
          const l = lines[k++], w = who[l.who], dur = readTime(l.text), hears = w === A ? B : A;
          say(w, l.text, 'chat', dur + 0.25);
          if (w === near) { w.faceOverride = { face: l.face || 'talk', until: S.t + dur }; if (w.state === 'idle') { w.facing = w.x < p.x ? 1 : -1; w.yaw = w.facing * 40; w.stillFor = -dur - 1; w.wait = Math.max(w.wait, dur + 1.6); } if (l.other) for (const o of [p, q]) if (o.task) o.task.mood = l.other; }
          else if (w.task) { w.task.talkUntil = S.t + Math.min(dur * 0.8, 0.35 + l.text.length * 0.05); w.task.mood = l.face || 'normal'; if (l.other && hears.task) timer(dur * 0.7, () => { if (hears.task && hears.partner) hears.task.mood = l.other; }); else if (hears.task && hears.task.mood && k > 1) hears.task.mood = null; }
          timer(dur + 0.12, next); return;
        }
        const five = !seated && !coach && C && C.kind !== 'g' && Math.random() < 0.3;
        if (five) { p.task = { kind: 'pose', until: S.t + 3, pose: 'five' }; q.task = { kind: 'pose', until: S.t + 3, pose: 'five', facing: q.facing }; timer(0.35, () => burst((p.x + q.x) / 2, p.y - 44, 'spark', 8)); }
        timer(five ? 1 : 0.8, () => { if (p.partner !== q) return; p.partner = q.partner = null; for (const o of [p, q]) { hushFor(o); if (seated && OUT.byFire(o)) OUT.sitOn(o); else if (seated) watchTV(o, 5 + Math.random() * 8); else stand(o); } });
      };
      timer(0.35, next);
    }
    // up onto the bed, and in under the quilt: they slide up to the pillow from wherever they got in (a.tuck: { from: [x, y] of the top of their picture })
    const slip = (a, low = 0) => { a.tuck = { from: [a.x, a.y - (a.z || 0) - AV.AY + low], t0: S.t }; a.z = 0; a.back = null; a.lit = null; };
    function climbIn(a, B, then) { const x = B.sx + (B.x - B.sx) * 0.4; a.back = [B.sx, B.sy]; hop(a, [x, B.sy, 14], 0.4, 4, { pose: 'sit', yaw: 0, status: 'Getting into bed' }, () => { a.back = [B.sx, B.sy]; doTask(a, 'pose', 0.45, { pose: 'sit', yaw: 0, face: 'blink', status: 'Getting into bed', onEnd: () => { slip(a, 3); then(); } }); }); }
    // (and the futons, from beside them)
    const futonTop = (k) => { const L = LY[k], y = Math.round(L.sortY) + 1; return [L.x - 3, y, Math.max(2, y - (L.headY + 19 + 17))]; };
    function tuckIn(a, i) { const B = LY.beds[i]; a.state = 'sleep'; a.sleepAt = { kind: 'bed', i }; BEDS[i].who = a.id; a.x = B.x; a.y = B.sortY; a.status = B.tent ? 'Asleep in the tent' : i > 1 ? 'Asleep in a bunk' : 'Sleeping'; }
    // up the ladder between the bunks (or down it)
    function climb(a, up, then) { const L = LY.ladder; a.x = L.x; a.y = L.y + 3; a.back = [L.x, L.y + 3]; a.z = up ? 0 : 58; hop(a, [L.x + 2, L.y + 3, up ? 58 : 0], 1.7, 0, { pose: 'climb', yaw: 180, status: up ? 'Climbing into bed' : 'Climbing down' }, then); }
    // where somebody stands to roll out a futon (or roll it up): x, y, and which way they're facing
    const bedside = (k) => (k === 'mat' ? [LY.mat.standX, LY.mat.standY, -112] : [LY.bag.x, LY.bag.sortY + 6, 180]);
    function goSleep(a) {
      a.status = 'Heading to bed';
      const s = a.sleepSpot;
      if (s.startsWith('bed')) {
        const i = +s.slice(3), B = LY.beds[i];
        if (!B.up) walkTo(a, B.sx, B.sy, () => { if (S.night < 0.5) return stand(a); if (B.tent) { slip(a); return tuckIn(a, i); } return climbIn(a, B, () => tuckIn(a, i)); });
        // a top bunk: one at a time on the ladder
        else if (claims.ladder && claims.ladder !== a.id) { const x = LY.ladder.x + (i > 3 ? 40 : -34); walkTo(a, x, LANE + 9, () => doTask(a, 'pose', 1.4, { pose: 'idle', yaw: 180, status: 'Waiting for the ladder', onEnd: () => (S.night > 0.5 ? goSleep(a) : stand(a)) })); }
        else { claim(a, 'ladder'); walkTo(a, LY.ladder.x, LY.ladder.y + 3, () => { if (S.night < 0.5) return stand(a); return climb(a, true, () => { release(a); slip(a); tuckIn(a, i); }); }); }
      }
      else if (s === 'bag' || s === 'mat') {
        const L = LY[s], label = s === 'mat' ? 'Asleep on his futon' : 'Sleeping';
        // (at the foot of the one, beside the other: there's no room in front of that)
        const [bx, by, byaw] = bedside(s), to = (then) => walkTo(a, bx, by, then);
        to(() => {
          // roll it out, straighten the quilt, get in
          a.status = 'Rolling out the futon'; fbed[s] = Math.max(1, fbed[s]);
          for (const o of agents) {
            if (o === a) continue;
            if (o.state === 'walk') reroute(o);
            // (someone standing right where it goes steps out of the way)
            else if (o.state !== 'sleep' && !o.withCat && (LY.solids[s].some((q) => inside(q, o.x, o.y)) || blocked(o.x, o.y)) && !dockOf(o.x, o.y) && o.y > LANE - 8) { interrupt(o); const [x, y] = freeSpot(o); walkTo(o, x, y, () => stand(o)); }
          }
          doTask(a, 'pose', 0.8, { pose: 'reach', yaw: byaw, status: 'Rolling out the futon', onEnd: () => {
            fbed[s] = 2;
            doTask(a, 'pose', 0.8, { pose: 'reach', yaw: byaw, status: 'Making the bed', onEnd: () => { if (S.night < 0.5) { rollUp(s); stand(a); return; } a.back = [bx, by]; hop(a, futonTop(s), 0.4, 3, { pose: 'floor', yaw: 0, status: 'Getting into bed' }, () => { a.back = [bx, by]; doTask(a, 'pose', 0.55, { pose: 'floor', yaw: 0, face: 'blink', status: 'Getting into bed', onEnd: () => { slip(a, 12); a.state = 'sleep'; a.sleepAt = { kind: s }; a.x = L.x; a.y = L.sortY; a.status = label; } }); }); } });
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
      if (s.startsWith('bed')) { const i = +s.slice(3); if (BEDS[i].who && BEDS[i].who !== a.id) { goSleep(a); return; } tuckIn(a, i); }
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
      release(a); a.tuck = null;
      const B = a.sleepAt.kind === 'bed' ? LY.beds[a.sleepAt.i] : null; if (B) { BEDS[a.sleepAt.i].who = null; a.x = B.up ? LY.ladder.x : B.sx; a.y = B.up ? LY.ladder.y + 3 : B.sy; }
      const fb = a.sleepAt.kind === 'bag' || a.sleepAt.kind === 'mat' ? a.sleepAt.kind : null;
      if (fb) { [a.x, a.y] = bedside(fb); if (groggy) rollUp(fb); else fbed[fb] = 2; }
      a.state = 'idle'; a.sleepAt = null;
      // from a top bunk: down the ladder first (and wait your turn for it)
      if (!groggy && B && B.up) { const down = () => { if (claims.ladder && claims.ladder !== a.id) { a.z = 58; a.back = [LY.ladder.x, LY.ladder.y + 3]; BEDS[a.bunk].who = a.id; a.state = 'sleep'; a.sleepAt = { kind: 'bed', i: a.bunk }; a.x = B.x; a.y = B.sortY; a.z = 0; return; } claim(a, 'ladder'); climb(a, false, () => { release(a); a.z = 0; a.back = null; doTask(a, 'pose', 1.6, { pose: 'stretch', face: 'blink', status: 'Waking up' }); if (canRemark(6)) { const t = lineBy('wake', a); say(a, t, 'chat', readTime(t)); } }); }; a.bunk = LY.beds.indexOf(B); down(); return; }
      // sit up on the edge of it, then down onto the floor
      if (!groggy && B && !B.tent) { const x = B.sx + (B.x - B.sx) * 0.4; a.x = x; a.z = 14; a.back = [B.sx, B.sy]; doTask(a, 'pose', 0.7, { pose: 'sit', yaw: 0, face: 'blink', status: 'Waking up', onEnd: () => hop(a, [B.sx, B.sy, 0], 0.36, 3, { pose: 'sit', yaw: 0, status: 'Waking up' }, () => { a.z = 0; a.back = null; rise(); }) }); }
      else if (!groggy && fb) { const [x, y, z] = futonTop(fb), to = [a.x, a.y]; a.x = x; a.y = y; a.z = z; a.back = to; doTask(a, 'pose', 0.8, { pose: 'floor', yaw: 0, face: 'blink', status: 'Waking up', onEnd: () => hop(a, [...to, 0], 0.4, 4, { pose: 'idle', yaw: to[0] > x ? 60 : -60, status: 'Waking up' }, () => { a.z = 0; a.back = null; rise(); }) }); }
      else if (!groggy) rise();
      function rise() { doTask(a, 'pose', 1.6, { pose: 'stretch', face: 'blink', status: 'Waking up', onEnd: () => {
          if (!fb) return stand(a);
          // and the futon gets rolled up again
          doTask(a, 'pose', 0.7, { pose: 'reach', yaw: bedside(fb)[2], status: 'Rolling up the futon', onEnd: () => {
            if (S.night > 0.5) { a.state = 'idle'; a.wait = 0.2; return; }
            fbed[fb] = 1; doTask(a, 'pose', 0.7, { pose: 'reach', yaw: bedside(fb)[2], status: 'Rolling up the futon', onEnd: () => { if (S.night < 0.5) fbed[fb] = 0; stand(a); } });
          } });
        } }); { const t = lineBy('wake', a); say(a, t, 'chat', readTime(t)); } }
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
      offBox(a); release(a); a.talking = null; a.hurry = 1; a.withCat = null; a.catThere = false; a.bell = false;
      if (a.partner) { const p = a.partner; a.partner = null; p.partner = null; hushFor(a); hushFor(p); if (p.state !== 'sleep') { p.path = []; stand(p); } }
      if (a.state === 'sleep') wake(a, true);
      a.food = null; a.task = null; a.state = 'idle'; a.path = [];
    }
    // ---- Talk that Talk. One at a time: whoever's talking walks right up to the person it's for, says it, waits for
    // the reaction, and only then does the next one start (so an answer never cuts off the line it's answering).
    // If something pulls the speaker away on the way over, they set off again; the line always gets said.
    const talks = []; let cur = null;
    function talk(kind, fromId, toId, said) {
      if (!CHATTER.TALK[kind] || !byId[fromId] || !byId[toId] || fromId === toId) return false;
      talks.push({ kind, from: fromId, to: toId, said: said || '', at: S.t }); if (talks.length > 8) talks.shift();
      return true;
    }
    // Nobody typed this one: somebody in here feels like it. Who, to whom and what about goes by how they're doing: a new
    // PR gets shown off or cheered, somebody who hasn't trained in days gets nudged, and mostly it's just friends being friends
    let lastStir = [];
    function stir() {
      if (S.night > 0.5 || cur || talks.length) return false;
      const up = (o) => o.state !== 'sleep' && !o.partner && !o.talking && !o.withCat && !(o.big > S.t) && (o.state === 'idle' || o.state === 'walk' || (o.state === 'task' && o.task && o.task.soft));
      const who = agents.filter((o) => up(o) && !o.training); if (!who.length || agents.length < 2) return false;
      const other = who.filter((o) => !lastStir.includes(o.id)), a = rnd(other.length ? other : who), to = agents.filter((o) => o !== a && (up(o) || (o.training && o.state !== 'walk'))); if (!to.length) return false;
      const b = to.find((o) => o.id === 'you' && Math.random() < 0.4) || rnd(to), now = nowSec(), A = CHATTER.view(a.facts, now), B = CHATTER.view(b.facts, now), DAY = 86400;
      const w = { mock: 3, taunt: 3, flex: 2.4, glaze: 2.4, nudge: 1.6 };
      if (B.idle >= 3 && B.idle < 60) { w.nudge += 3; w.mock += 1.5; } if (b.training || B.ago < 6 * 3600) { w.nudge = 0; w.glaze += 2; } if (B.pr && B.prAgo < 3 * DAY) w.glaze += 2.5; if (A.pr && A.prAgo < 3 * DAY) w.flex += 2.5; if (isCoach(a)) { w.nudge += 1; w.taunt -= 1.5; }
      let q = Math.random() * Object.values(w).reduce((x, y) => x + y, 0), kind = 'taunt'; for (const k in w) if ((q -= w[k]) <= 0) { kind = k; break; }
      lastStir = [a.id, ...lastStir].slice(0, Math.max(1, agents.length - 2)); talks.push({ kind, from: a.id, to: b.id, said: '', at: S.t, own: 1 }); return kind;
    }
    const nameTo = (b) => (b.id === 'you' ? 'you' : b.name);
    // the person it's for stops what they're doing and waits (someone training or asleep just stays there)
    function holdFor(c, b) {
      if (b.talking === c || b.state === 'sleep' || b.training) return;
      const seated = b.state === 'task' && b.task && (b.task.kind === 'sit' || (b.task.kind === 'eat' && b.task.base === 'sit') || b.seatYaw !== undefined), held = b.claim, sy = b.seatYaw, lt = b.lit;
      interrupt(b); if (held && seated) { claim(b, held); b.seatYaw = sy; b.lit = lt; }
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
      for (const [sd, dd] of [[s0, 25], [-s0, 25], [s0, 36], [-s0, 36], [s0, 50], [-s0, 50], [s0, 64], [-s0, 64]]) { const x = roomClamp(bx + sd * dd, ty, bx); if (Math.abs(x - bx) >= 18 && !blocked(x, ty) && !agents.some((o) => o !== a && o !== b && o.state !== 'walk' && Math.hypot(o.x - x, (o.y - ty) * 1.4) < 18)) { tx = x; break; } }
      if (tx === null) tx = roomClamp(bx + (bx < 270 ? 30 : -30), ty, bx);
      c.phase = 'go'; a.talking = c; a.hurry = 1.7;
      a.status = `Going to ${c.kind === 'mock' ? 'roast' : c.kind} ${nameTo(b)}`;
      // (one of their own doesn't pull the camera away from what you're looking at)
      if (!c.own) { focus(b.x, 2); S.follow = null; follow(a.id, b.id, 2, 20); } else focus(b.x, 1);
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
      const a = byId[c.from], b = byId[c.to], kind = c.kind, own = c.said ? null : CHATTER.talkLine(kind, isCoach(a), { A: CHATTER.view(a.facts, nowSec()), B: CHATTER.view(b.facts, nowSec()) }), side = a.x < b.x ? -1 : 1;
      holdFor(c, b); a.hurry = 1; a.talking = c; c.phase = 'say'; c.t0 = S.t; c.until = S.t + 4.4;
      const line = c.said || own.text.replace('{him}', b.cfg.gender === 'f' ? 'HER' : 'HIM'), secs = clamp(1.8 + line.length * 0.045, 3, 4.6); c.until = S.t + Math.max(4.4, secs + 0.8);
      log(`${a.name} ${{ nudge: 'nudged', flex: 'flexed on', taunt: 'taunted', mock: 'roasted', glaze: 'glazed' }[kind]} ${nameTo(b)}`, kind, a.id);
      if (!c.own) { S.follow = null; focus((a.x + b.x) / 2, 2, 5); } else focus((a.x + b.x) / 2, 1, 5); a.facing = -side;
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
        { const t = own ? rnd(own.replies) : CHATTER.talkReply(kind); say(b, t, 'chat', Math.max(2.4, readTime(t))); }
      });
    }
    // a conversation too close to this one breaks up, and so does the longest one if there'd be a third
    function endChat(c) { const [p, q] = c.who; if (p.partner !== q) return; p.partner = q.partner = null; for (const o of [p, q]) { const sat = o.task && o.task.base === 'sit'; o.bubble = null; hushFor(o); if (sat) watchTV(o, 8); else stand(o); } }
    function makeRoom(x, but = []) { const L = convos().filter((c) => !c.talk && !c.who.some((o) => but.includes(o))); L.filter((c) => Math.abs(c.x - x) < ROOM_TO_TALK).forEach(endChat); const M = convos().filter((c) => !c.who.some((o) => but.includes(o))); if (M.length >= MAX_TALKS) { const c = M.find((q) => !q.talk); if (c) endChat(c); } }
    // back to whatever they were up to
    function doneTalking(a, c) {
      if (!a || a.talking !== c) return;
      a.talking = null; a.hurry = 1; hushFor(a);
      if (a.training) return backToTraining(a);
      if (S.night > 0.5) { a.task = null; a.state = 'idle'; a.wait = 0.4; return; }
      stand(a);
    }
    function tickTalk() {
      if (!cur) {
        // nobody gets pulled out of a PR or their move-in for this
        const i = talks.findIndex((c) => !byId[c.from] || !byId[c.to] || !(byId[c.from].big > S.t || byId[c.to].big > S.t));
        if (i < 0) return;
        const c = talks[i], two = [byId[c.from], byId[c.to]];
        if (convos().filter((q) => !q.who.some((o) => two.includes(o))).length >= MAX_TALKS && S.t - c.at < 14) return; // (two going already: when one of them's done)
        talks.splice(i, 1); cur = c; makeRoom(two[1].x, two); setOff(c); return;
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
      kitkat.shoo('tread'); claim(a, 'tread'); a.status = 'Fine, a quick jog'; const sp = SPOTS.tread;
      walkTo(a, sp.x, sp.y, () => { a.facing = 0; a.status = 'Quick jog'; doTask(a, 'jog', 8, { onEnd: () => stand(a) }); timer(3, () => { if (a.task && a.task.kind === 'jog') mutter(a, 'jog', true); }); });
    }
    function train(id, ex = 'squat', secs = 12, quiet = false, label = '', since = 0) {
      const a = byId[id]; if (!a) return;
      interrupt(a); a._toBuild = undefined; a.liveSince = since || 0; a.trainLabel = label; a.trainEnd = S.t + secs;
      const spot = SPOTS[ex];
      const holder = agents.find((o) => o !== a && o.training && o.trainAt === ex);
      if (holder) ex = TRAINING_AT.find((e) => !agents.some((o) => o.training && o.trainAt === e)) || ex;
      const user = agents.find((o) => o !== a && claims[ex] === o.id); if (user) { interrupt(user); stand(user); } if (SPOTS[ex].pose[1] === ':') warm(a, SPOTS[ex].pose);
      const sp = SPOTS[ex]; if (ex === 'tread') kitkat.shoo('tread');
      a.training = true; a.trainAt = ex; a.status = `Training · ${label || sp.label}`;
      if (!quiet) log(`${a.name === 'You' ? 'You' : a.name} started a workout`, 'train', a.id);
      focus(sp.x, 2); follow(a.id, null, 2, 10);
      atStation(a, secs, true);
      return spot;
    }
    function atStation(a, secs, fans, fetch) {
      const sp = SPOTS[a.trainAt];
      walkTo(a, sp.x, sp.y, () => {
        a.facing = 0;
        if (a.trainAt === 'curl' && fetch !== 1) { doTask(a, 'pose', 0.9, { pose: 'reach', yaw: 180, onEnd: () => atStation(a, secs, fans, 1) }); return; } // (the dumbbells are right behind them)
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
          f.facing = f.x < a.x ? 1 : -1; inPlace(f, () => { f.facing = f.x < a.x ? 1 : -1; doTask(f, 'pose', 2.4, { pose: big ? 'cheer' : 'clap', face: 'laugh', onEnd: () => stand(f) }); }); say(f, lineBy(big ? 'cheerbig' : 'cheer', f), 'chat', 2); });
      });
    }
    function finishTraining(a, toBuild) {
      a.training = false; a.trainAt = null; a._toBuild = undefined;
      // what they did is something to talk about (for the regulars; the app says it for everybody else)
      if (!a.facts || !a.facts.real) a.facts = { ...(a.facts || {}), workout: a.trainLabel || 'a workout', at: nowSec(), week: ((a.facts && a.facts.week) || 0) + 1 };
      // gains only once a day: a second workout that day finishes without growing
      const known = toBuild !== undefined && toBuild !== null, grows = a._fakeGains || (known && toBuild > a.build + 0.0015);
      a._fakeGains = false;
      if (known) { a.morph = { from: a.build, to: clamp(toBuild, 0, 2), t0: S.t, dur: 1.2 }; }
      floatText(a.x, a.y - 20, grows ? '+GAINS' : 'DONE', grows ? '#4ade80' : '#e4e4e7'); a.flash = { t0: S.t, c: grows ? '#a3e635' : '#e4e4e7' }; burst(a.x, a.y - 30, 'spark', grows ? 16 : 8);
      log(`${a.name === 'You' ? 'You' : a.name} finished a workout${grows ? ' · +gains' : ''}`, grows ? 'gain' : 'train', a.id);
      emote(a, 'spark', 1.2);
      doTask(a, 'pose', 1.9, { pose: 'flex', face: 'happy', onEnd: () => stand(a) });
    }
    function pr(id, value, lift, toBuild) { if (S.twT > 0.4 && S.night < 0.5) timer(1.2, () => OUT.show(12, 7)); // (after dark, the whole lake hears about it)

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
          a.task = { kind: 'pose', until: S.t + 3.8, pose: 'flex', face: 'laugh', onEnd: () => finishTraining(a, toBuild) };
          say(a, rnd(['NEW PR!!! 💥', `${nv}. let’s GO`, a.cfg.gender === 'f' ? 'I’M HER 🔥' : 'I’M HIM 🔥']), 'flex', 2.8);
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
      const a = inHouse(mkAgent(c, agents.length)); agents.push(a); byId[a.id] = a;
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
    function setChamp(c) { S.champ = c || null; } // whose trophy's on the shelf (world.js kitShelf, board)
    function setPR(list) { S.pr = (list || []).map((e) => ({ ...e })).sort((p, q) => q.v - p.v); }
    function wakeAll() { agents.forEach((a, i) => timer(0.3 + i * 0.5, () => wake(a))); }
    function setBuild(id, v) { const a = byId[id]; if (a) { a.build = v; a.cfg.build = v; } }
    function setCfg(id, cfg, quiet) { const a = byId[id]; if (a) { a.cfg = { ...cfg, build: a.build }; if (a.state !== 'sleep' && !quiet) { burst(a.x, a.y - 30, 'spark', 10); } } }

    // ---------------- the cat
    const kitkat = CATLIFE.create({ has, S, agents, claims, SPOTS, LY, LANE, FLOOR_MAX, WORLD, BEDS, blocked, inBed: isOut, catWay: (x0, y0, x1, y1, mate) => nav.find(floorMap('cat'), x0, y0, x1, y1, agents.filter((o) => o !== mate && !off(o)).map((o) => ({ x: o.x, y: o.y, rx: girth(o), ry: 5.5 }))), catHits: (x0, y0, x1, y1, mate) => agents.find((o) => o !== mate && !off(o) && o.y > LANE - 14 && apart(x1, y1, o) < 0.85 && apart(x1, y1, o) < apart(x0, y0, o)), timer, folk, line: lineBy, clink: (x, y) => { S.mugAt = S.t; clink(x, y); }, crowd: (k, r) => { if (k === 'cardio') S.cardioAt = S.t; crowd(k, r); } });
    // (nobody starts out in a yard that isn't theirs yet)
    const inHouse = (a) => { if (!has('yard') && a.x > WORLD.wallX(clamp(a.y, 104, 204)) - 14) { const [x, y] = freeSpot(a); a.x = x; a.y = y; } return a; };
    agents.forEach(inHouse);
    const left = { bag: 0, mat: 0 };
    // ---------------- the yard
    // through the air (or up a ladder): to [x, y, z] in so many seconds, `up` pixels high on the way
    function hop(a, to, secs, up, o, then) { const t0 = S.t, [fx, fy, fz] = [a.x, a.y, a.z || 0]; doTask(a, 'pose', secs, { jump: true, ...o, move: () => { const u = clamp((S.t - t0) / secs, 0, 1); a.x = fx + (to[0] - fx) * u; a.y = fy + (to[1] - fy) * u; a.z = Math.max(0.01, fz + ((to[2] || 0) - fz) * u + Math.sin(u * Math.PI) * up); }, onEnd: () => { [a.x, a.y] = to; a.z = to[2] || 0; then(); } }); }
    const inTrack = (x, y) => S.track && inside([S.track[0] - 7, S.track[1] - 3, S.track[2] + 7, S.track[3] + 3], x, y);
    const PLANTS = [[-326, 192], [872, 166]];
    const OUT = OUTINGS.create({ S, agents, byId, claims, claim, release, free2, act, doTask, walkTo, stand, interrupt, say, emote, burst, floatText, log, focus, timer, lineBy, readTime, canRemark, hop, crowdAt, blocked, LANE, talkedOut, eat, freeSpot,
      talkTo: (a, o) => { if (S.t < nextTalk || !roomToTalk((a.x + o.x) / 2)) return false; nextTalk = S.t + 13 + Math.random() * 30; a.partner = o; o.partner = a; converse(a, o, true); return true; },
      catNear: (x, y) => { const c = catBody(); return !!c && Math.abs(c.x - x) < 24 && Math.abs(c.y - y) < 10; },
      // a race is on: whoever's on the lawn makes way, and everyone else goes round
      clearTrack: (G) => { for (const o of agents) { if (G.who.includes(o) || o.state === 'sleep') continue; if (o.state === 'walk') { if (o.goal && inTrack(o.goal[0], o.goal[1])) { const f = o.after, [x, y] = freeSpot(o); void f; walkTo(o, x, y, () => stand(o)); } else reroute(o); } else if (inTrack(o.x, o.y) && !o.training && !o.talking && !off(o)) { interrupt(o); const [x, y] = freeSpot(o); walkTo(o, x, y, () => stand(o)); } } const c = kitkat.cat; if (c.surf === 'floor' && inTrack(c.x, c.y)) kitkat.noise(c.x, true); },
      trackBusy: (G) => { const c = catBody(); return agents.some((o) => !G.who.includes(o) && !off(o) && inTrack(o.x, o.y)) || (!!c && inTrack(c.x, c.y)); },
      light: () => lightNow, has, actor: (...q) => club.actor(...q) }); S.games = OUT.groups;
    let lightNow = { nt: 0 };
    // ---------------- what the squad has: the yard, and the things in it (and in the house)
    const USES = { arcade: ['arcade'], record: ['dresser'], grill: ['grill', 'plate0', 'plate1', 'plate2', 'cooler'], tub: ['tub0', 'tub1'], hoop: ['hoop'], fire: ['fireL', 'fireR', 'fireB0', 'fireB1'], scope: ['scope'], rods: ['dock0'], disc: [] };
    function setHave(set, o = {}) {
      const was = S.have; S.have = new Set(set); if (o.quiet) { S.drops = S.drops.filter((d) => d.down); S.coming.clear(); maps = {}; } const opened = !was.has('yard') && has('yard'), shut = was.has('yard') && !has('yard'); WORLD.setHave(S.have);
      if (opened) S.lockK = o.quiet ? 0 : 1; if (shut) { S.lockK = 1; S.doorK = 0; OUT.groups.slice().forEach((q) => { q.over = true; }); S.track = null; S.disc = null; S.ball = null; }
      // (whatever was going on it stops with it: the song, the fire, the smoke off the grill)
      if (!has('record')) S.musicT = 0; if (!has('fire')) S.fireT = 0; if (!has('grill')) S.grillT = 0;
      for (const a of agents) {
        const out = a.x > WORLD.wallX(clamp(a.y, 104, 204)) || (a.state === 'walk' && a.goal && a.goal[0] > 520), gone = a.claim && Object.keys(USES).some((k) => was.has(k) && !has(k) && USES[k].includes(a.claim)) && !(a.claim === 'dock0' && has('yard'));
        if (shut && out) { interrupt(a); if (a.state === 'sleep') wake(a, true); const [x, y] = freeSpot(a); a.x = x; a.y = y; stand(a); }
        else if (gone && a.state !== 'sleep') { interrupt(a); stand(a); }
        else if (a.state === 'walk') reroute(a);
        // (standing where the new thing goes)
        else if (inWay(a)) stepAside(a);
      }
      if (shut) kitkat.home && kitkat.home();
      return { opened };
    }
    const inWay = (a) => a.state !== 'sleep' && !a.z && !a.dip && !a.training && a.y >= 104 && nav.isShut(floorMap(), a.x, a.y);
    function stepAside(a) {
      let best = null; for (let k = 0; k < 14; k++) { const q = freeSpot(a), d = Math.hypot(q[0] - a.x, (q[1] - a.y) * 1.6); if (!best || d < best[2]) best = [q[0], q[1], d]; }
      interrupt(a); walkTo(a, best[0], best[1], () => stand(a)); a.hurry = 1.6;
    }
    // something new: everybody clears the spot, it comes down from above, lands with a bump, and somebody goes straight over to try it
    function place(id, by) {
      if (has(id)) return; if (!WORLD.ITEM[id]) { setHave([...S.have, id]); if (id !== 'yard') { const p = id === 'disc' ? [672, 176] : null; if (p) { burst(p[0], p[1] - 20, 'confetti', 40); focus(p[0], 4, 7); } } timer(1.4, () => OUT.start(OUT.FOR[id])); return; }
      const q = WORLD.ITEM[id].main; focus(q[0] + q[2] / 2, 4, 9);
      S.coming.add(id); maps = {}; for (const a of agents) { if (inWay(a)) stepAside(a); else if (a.state === 'walk') reroute(a); } kitkat.noise(q[0] + q[2] / 2, true);
      S.drops.push({ id, by, wait: S.t + 3.2, from: S.t + 0.5, t0: Infinity, down: false });
    }
    function land(d) {
      d.down = true; const q = WORLD.ITEM[d.id].main, cx = q[0] + q[2] / 2, y = q[1] + q[3]; S.coming.delete(d.id); setHave([...S.have, d.id]); S.bump = S.t;
      for (let i = 0; i < 26; i++) S.particles.push({ type: 'dust', x: cx + R1(-0.5, 0.5) * q[2], y: y - R1(0, 4), vx: R1(-34, 34), vy: R1(-12, -2), life: R1(0.4, 0.9), age: 0, c: rnd(['#d8cbb0', '#b9ab90', '#efe6d2']) });
      burst(cx, y - q[3] * 0.6, 'confetti', 44); burst(cx, y - q[3] * 0.5, 'spark', 14); kitkat.noise(cx, true); timer(1.3, () => OUT.start(OUT.FOR[d.id])); if (club.sfx) club.sfx('land');
    }

    // ---------------- update
    function update(dt) {
      S.t += dt; if (S.lights0 === undefined) S.lights0 = (clock ? clock() : new Date()).getDate() % 4 === 0 ? 0.85 : 0; // (northern lights, one night in four)
      if (clock) { const d = clock(); S.hour = d.getHours(); S.minute = d.getMinutes() + d.getSeconds() / 60; }
      else { S.minute += dt * 0.5; if (S.minute >= 60) { S.minute -= 60; S.hour = (S.hour + 1) % 24; } }
      S.nightT += (S.night - S.nightT) * Math.min(1, dt * 1.6);
      S.twT += (S.tw - S.twT) * Math.min(1, dt * 1.2);
      for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= S.t) { const t = timers.splice(i, 1)[0]; t.fn(); }
      for (const a of agents) {
        tickLook(a);
        if (a.morph) { const k = clamp((S.t - a.morph.t0) / a.morph.dur, 0, 1); const e = 1 - Math.pow(1 - k, 3); a.build = a.morph.from + (a.morph.to - a.morph.from) * e; a.cfg.build = Math.round(a.build * 20) / 20; if (k >= 1) a.morph = null; }
        const pumpTarget = a.training && a.state === 'task' ? 0.15 : 0;
        a.pump += (pumpTarget - a.pump) * Math.min(1, dt * 0.8);
        if (a.bubble && a.bubble.until < S.t) a.bubble = null;
        if (a.emote && a.emote.until < S.t) a.emote = null;
        // getting on something, or off it: that first, and then on with whatever's next
        if (a.seq) { if (a.task) a.task.until += dt; const G = a.seq, dd = angDiff(a.yaw, G.yaw), st = 420 * dt; a.yawT = G.yaw; a.yaw = Math.abs(dd) <= st ? G.yaw : a.yaw + Math.sign(dd) * st; if (G.t0 === null) { if (Math.abs(angDiff(a.yaw, G.yaw)) < 8) { G.t0 = S.t + 0.05; if (G.on && G.home) { a.x = G.home[0]; a.y = G.home[1]; } } } else if (S.t >= G.t0 + G.len) endSeq(a); continue; }
        a.anim += dt;
        // where should this body face, and turn toward it
        let yt;
        if (a.state === 'walk') { yt = a.walkYaw; a.stillFor = 0; }
        else if (a.state === 'sleep') yt = 0;
        else if (a.state === 'task' && a.task && a.task.yaw !== undefined) yt = a.task.yaw;
        else if (a.state === 'task' && a.task && a.task.sway) yt = Math.sin(S.t * 3.4) > 0 ? a.task.sway : -a.task.sway;
        else if (a.state === 'task' && a.task && (a.task.kind === 'train' || a.task.kind === 'jog')) yt = a.task.kind === 'jog' || a.task.pose === 'run' ? 172 : 0; // (the gym's own moves have their angle built in)
        else if (a.state === 'task' && a.task && (a.task.kind === 'sit' || a.task.pose === 'sit' || a.task.base === 'sit')) yt = a.seatYaw || 0;
        else if (a.state === 'task' && a.task && a.task.facing) yt = a.task.facing * 40;
        else if (a.facing && (a.partner || (a.state === 'task' && a.task && (a.task.kind === 'chat' || a.task.kind === 'pose')))) yt = a.facing * 40;
        else { a.stillFor += dt; yt = a.stillFor < 0.9 ? a.yaw : a.stillFor < 6 ? Math.sign(a.yaw) * Math.min(Math.abs(a.yaw), 18) * (Math.abs(a.yaw) > 100 ? 0 : 1) : 0; }
        a.yawT = yt;
        const dd = angDiff(a.yaw, a.yawT), step = 520 * dt;
        a.yaw = Math.abs(dd) <= step ? a.yawT : a.yaw + Math.sign(dd) * step;
        if (a.yaw > 180) a.yaw -= 360; if (a.yaw < -180) a.yaw += 360;
        // (up off the floor or out of a chair first, then off they go)
        if (a.state === 'walk' && a.tw && a.tw.hold && S.t < a.tw.end) continue;
        if (a.state === 'walk') {
          const p = a.path[0];
          if (!p) {
            // arrived on top of someone who got there first: take the next free spot over, then carry on
            if ((a.dodge || 0) < 2 && crowdAt(a, a.x, a.y, 8)) { a.dodge = (a.dodge || 0) + 1; const f0 = a.after; for (const dx of [16, -16, 28, -28]) { const x = roomClamp(a.x + dx, a.y, a.x); if (!crowdAt(a, x, a.y, 12) && !blocked(x, a.y)) { a.facing = dx > 0 ? -1 : 1; walkTo(a, x, a.y, f0); break; } } if (a.state === 'walk' && a.path.length) continue; }
            a.dodge = 0; a.state = 'idle'; const f = a.after; a.after = null; if (f) f(); else stand(a); continue;
          }
          const dx = p[0] - a.x, dy = p[1] - a.y, d = Math.hypot(dx, dy);
          const sp = a.speed * (a.hurry > 1 ? a.hurry : a.training ? 1.25 : 1);
          const nx = d < sp * dt ? p[0] : a.x + (dx / d) * sp * dt, ny = d < sp * dt ? p[1] : a.y + (dy / d) * sp * dt;
          if (!mayStep(a, nx, ny, sp, dt)) continue;
          a.x = nx; a.y = ny; if (d < sp * dt) a.path.shift();
          if (Math.abs(dx) > Math.abs(dy) * 0.6 && Math.abs(dx) > 0.5) { a.facing = dx > 0 ? 1 : -1; a.vert = false; } else if (Math.abs(dy) > 0.5) a.vert = true;
          if (d > 0.3) a.walkYaw = walkYaw(dx, dy);
          // walking right past him: say hi (some of the time)
          if (S.t > a.hiCat && !a.training && !a.talking && !a.withCat && !a.partner && !a.bubble) { const c = kitkat.cat; if (c.surf === 'floor' && !c.scene && c.pos !== 'curl' && Math.abs(c.x - a.x) < 20 && Math.abs(c.y - a.y) < 16) { a.hiCat = S.t + 150 + Math.random() * 150; if (canRemark(24)) { const t = lineBy('pass', a); say(a, t, 'chat', 1.9); a.faceOverride = { face: 'happy', until: S.t + 1.6 }; if (Math.random() < 0.6) timer(0.7, () => { if (!c.bubble) kitkat.mew('hi'); }); } } }
        } else if (a.state === 'task' && a.task && a.task.move && a.task.until > S.t) { a.task.move();
        } else if (a.state === 'task' && a.task && a.task.until <= S.t) {
          const f = a.task.onEnd; a.task = null; a.state = 'idle';
          if (f) f(); else stand(a);
        } else if (a.state === 'idle' && a.partner && (a.partner.partner !== a || a.partner.state !== 'walk')) {
          // a chat that fell through: back to their own thing
          const p = a.partner; hushFor(a); a.partner = null; if (p.partner === a) { hushFor(p); p.partner = null; if (p.state === 'idle') stand(p); } stand(a);
        } else if (a.state === 'idle' && !a.partner) {
          // never loiter on top of someone (e.g. left standing on the treadmill or at the mirror when interrupted)
          const crowd = crowdAt(a, a.x, a.y, 10) || (!a.withCat && agents.some((o) => o !== a && !off(o) && o.state !== 'walk' && Math.abs(o.x - a.x) < 24 && Math.abs(o.y - a.y) < 9));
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
        else if (p.type === 'drop') { p.vy += 190 * dt; }
        else if (p.type === 'fire') { p.vy -= 30 * dt; }
        else if (p.type === 'spark') { p.vx *= 0.9; p.vy *= 0.9; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.age > p.life) S.particles.splice(i, 1);
      }
      for (let i = S.floaters.length - 1; i >= 0; i--) { const f = S.floaters[i]; f.age += dt; f.y -= dt * 6; if (f.age > f.life) S.floaters.splice(i, 1); }
      tickTalk(); tickBout(); tickMoves(); tickBean(); GYMLIFE.tick(dt); kitkat.update(dt); OUT.update(dt); tickDoor(dt); if (S.lockK > 0 && !WORLD.locked()) S.lockK = Math.max(0, S.lockK - dt / 2.6);
      // (nobody's ever left outside a locked house)
      if (!has('yard')) for (const a of agents) if (a.x > WORLD.wall(clamp(a.y, 104, 204))[1] + 1) { interrupt(a); if (a.state === 'sleep') wake(a, true); const [x, y] = freeSpot(a); a.x = x; a.y = y; stand(a); }
      for (const d of S.drops) if (d.wait && S.t > d.from && (S.t > d.wait || !agents.some(inWay))) { d.wait = 0; d.t0 = S.t; }
      for (const d of S.drops) if (!d.down && S.t - d.t0 > 0.5) land(d); if (S.drops.length) S.drops = S.drops.filter((d) => S.t - d.t0 < 1.2);
      // a futon left out by someone who was called away gets rolled up
      for (const k of ['bag', 'mat']) {
        const using = agents.some((a) => a.sleepSpot === k && (a.state === 'sleep' || S.night > 0.5 || (a.task && a.task.pose === 'reach')));
        left[k] = fbed[k] > 0 && !using ? left[k] + dt : 0; if (left[k] > 4) { left[k] = 0; fbed[k] = fbed[k] > 1 ? 1 : 0; if (fbed[k]) left[k] = 3.4; }
      }
      // whoever was carrying the mug got called away: it's back on the table; and nobody leaves it on the floor for good
      { const m = S.mug, w = m.by && byId[m.by]; if (m.by && (!w || w.training || w.talking || w.state === 'sleep' || w.state === 'idle')) { if (m.at === 'hand') m.at = 'table'; m.by = null; } if (m.at === 'floor' && !m.by && S.t - m.t > 90 && S.night > 0.5) m.at = 'table'; }
      if (S.prFlash && S.prFlash.until < S.t) S.prFlash = null;
      if (S.focus && S.focus.until < S.t) S.focus = null;
      if (S.eye) { const o = byId[S.eye.id]; if (!o || S.eye.until < S.t) S.eye = null; else S.focus = { x: o.x, until: S.t + 0.6, prio: 4 }; }
      if (S.catWatch > S.t) S.focus = { x: kitkat.cat.x, until: S.t + 0.6, prio: 4 };
      if (S.follow) { const f = byId[S.follow.id]; if (!f || S.follow.until < S.t || f.state !== 'walk') S.follow = null; else { const o = S.follow.to ? byId[S.follow.to] : null; S.focus = { x: o && Math.abs(o.x - f.x) < 120 ? (o.x + f.x) / 2 : f.x, until: S.t + 2, prio: S.follow.prio }; } }
    }

    // ---------------- pose resolution for drawing
    const PER = { scoop: 99, scoopbell: 99, phone: 1.3, sitphone: 1.3, floorphone: 1.3, read: 6, floorread: 6, floor: 1, rope: 0.095, box: 1, floorzen: 1.05, water: 0.6, stir: 0.19, dance: 0.21, sweep: 0.3,
      throw: 1, catch: 1, leap: 1, shoot: 1, fish: 1, ready: 1, held: 1, dribble: 0.3, roast: 1.4, guitar: 0.21, soak: 0.9, soakr: 0.9, swim: 0.28, peer: 1.6, play: 0.16, pant: 0.42, flip: 0.34, climb: 0.17, run: 0.085, walk: 0.105 };
    // which way they'll be facing `ah` seconds from now: on round to where they're turning, or round the next corner
    function yawIn(a, ah) {
      let y = a.yaw, to = a.yawT === undefined ? a.yaw : a.yawT, left = ah; const go = (secs) => { const dd = angDiff(y, to), st = 520 * secs; y = Math.abs(dd) <= st ? to : y + Math.sign(dd) * st; };
      const [p, q] = a.state === 'walk' ? a.path : [];
      if (p && q) { const t = Math.hypot(p[0] - a.x, p[1] - a.y) / (a.speed * (a.hurry > 1 ? a.hurry : a.training ? 1.25 : 1)); if (t < left) { go(t); left -= t; to = walkYaw(q[0] - p[0], q[1] - p[1]); } }
      go(left); return y > 180 ? y - 360 : y < -180 ? y + 360 : y;
    }
    // ---------------- from one thing to the next. Nobody ever just switches from one pose to another: tickLook notices when
    // what they're doing has changed, and look() draws what's in between: a blend (fig.js), or getting on or off a machine
    const UP = (p) => (p.startsWith('bean_') ? 1.6 : /^(sit|read|lappet|siteat|sitphone|roast|guitar|fish|soak|soakr)$/.test(p) ? 1 : p.startsWith('floor') ? 2 : /^(pet|rub|scoop|scoopbell|ready)$/.test(p) ? 1.3 : 0); // (how far down they are)
    const same = (p) => (p === 'breath' ? 'idle' : p), PACE = { squat: 0.36, curl: 0.3, reach: 0.22, stretch: 0.34, throw: 0.12, catch: 0.14, shoot: 0.14, hold: 0.3, eat: 0.14, siteat: 0.14, water: 0.24, fish: 0.3, roast: 0.3, box: 0.09, wave: 0.1, floorzen: 0.4, lappet: 0.12, pet: 0.1 }; // (and the ones that go back and forth slowly enough to see: how long each way takes)
    const HOME = { bench: 'bench', row: 'row', pulldown: 'cable' };
    function tickLook(a) {
      if (a.isCat) return; const L = raw(a, 0), was = a.was, now = { pose: same(L.pose), frame: L.frame, food: L.food }, big = AV.isBig(now.pose); a.was = now; if (!was) return;
      if (a.state === 'sleep' || was.gone) { now.gone = a.state === 'sleep' && a.sleepAt && a.sleepAt.kind !== 'couch'; if (now.gone || was.gone) { a.tw = null; a.seq = null; return; } }
      const wasBig = AV.isBig(was.pose), other = now.pose !== was.pose;
      if (a.seq) { if (other && a.seq.on && now.pose !== a.seq.pose) turnBack(a); return; }
      if (big || wasBig) { if (other) { if (wasBig) getOff(a, was); else getOnTo(a, now.pose); } return; }
      if (!other && !(PACE[now.pose] && now.frame !== was.frame)) return;
      if (now.pose === 'walk' && was.pose === 'run') return; if (now.pose === 'run' && was.pose === 'walk') return;
      const d = Math.abs(UP(now.pose) - UP(was.pose)), secs = !other ? PACE[now.pose] : d >= 1 ? 0.4 : d > 0.2 ? 0.32 : now.pose === 'box' || was.pose === 'box' || now.pose === 'climb' ? 0.12 : /walk$/.test(now.pose) || /walk$/.test(was.pose) ? 0.13 : 0.19;
      let from = was; if (a.tw && S.t < a.tw.end) from = S.t - a.tw.t0 < a.tw.secs / 2 ? a.tw.from : a.tw.to; if (from.pose === now.pose && from.frame === now.frame) { a.tw = null; return; }
      const n = Math.max(3, Math.round(secs / 0.047)), P = `${from.pose}~${from.frame}`, Q2 = `${now.pose}~${now.frame}`, back = P > Q2; // (there and back are the same pictures)
      a.tw = { from, to: now, name: back ? `${Q2}~${P}~${n}` : `${P}~${Q2}~${n}`, back, n, t0: S.t + 0.035, secs, end: S.t + 0.035 + secs, hold: d >= 0.8 };
    }
    // on: next to it, facing the right way, and through the pictures of getting on. off: whatever they're in the middle of
    // gets finished (quickly), and then the same pictures backwards
    function getOnTo(a, pose) {
      const id = pose.slice(2), o = MOVES[id].on; a.tw = null; if (!o) return; const k = HOME[id];
      a.seq = { on: 1, pose, id, yaw: o.yaw, home: k ? [SPOTS[k].x, SPOTS[k].y] : null, t0: null, list: Array.from({ length: o.n }, (_, i) => [pose + '+', i]), per: Array(o.n).fill(o.per), len: o.n * o.per };
    }
    function getOff(a, was, from) {
      const id = was.pose.slice(2), o = MOVES[id].on, m = MOVES[id]; a.tw = null; if (!o) return; const k = HOME[id], list = [], per = [];
      if (from === undefined) { let f = was.frame, n = 0; const fwd = o.rest.map((r) => (r - f + m.n) % m.n).sort((p, q) => p - q)[0], bk = o.turn ? o.rest.map((r) => (f - r + m.n) % m.n).sort((p, q) => p - q)[0] : 99, d = bk < fwd ? -1 : 1; while (!o.rest.includes(f) && n++ < m.n) { f = (f + d + m.n) % m.n; list.push([was.pose, f]); per.push((m.per || 0.1) * 0.62); } }
      for (let i = from === undefined ? o.n - 1 : from; i >= 0; i--) { list.push([was.pose + '+', i]); per.push(o.per * 0.85); }
      a.seq = { on: 0, pose: was.pose, id, yaw: o.yaw, home: k ? [SPOTS[k].x, SPOTS[k].y] : null, t0: S.t, list, per, len: per.reduce((t, v) => t + v, 0) }; a.yaw = o.yaw;
    }
    // (called away before they'd even got on)
    function turnBack(a) { const G = a.seq; if (G.t0 === null || S.t < G.t0) { a.seq = null; a.tw = null; return; } getOff(a, { pose: G.pose, frame: 0 }, seqAt(G, S.t)); }
    const seqAt = (G, T) => { let u = T - G.t0, i = 0; while (i < G.list.length - 1 && u >= G.per[i]) { u -= G.per[i]; i++; } return i; };
    function endSeq(a) {
      const G = a.seq; a.seq = null; a.yaw = a.yawT = G.yaw; a.anim = 0;
      if (!G.on) { if (G.home) { const [x, y] = beside(HOME[G.id]); a.x = x; a.y = y; } a.was = { pose: a.bell ? 'lug' : 'idle', frame: 0 }; }
    }
    function look(a, ah = 0) {
      const T = S.t + ah, G = a.seq, w = a.tw;
      if (G) {
        const face = a.faceOverride && a.faceOverride.until > T ? a.faceOverride.face : (T % 4.2) > 4.05 ? 'blink' : 'normal';
        if (G.t0 === null || T < G.t0) { const y = a.yaw + clamp(angDiff(a.yaw, G.yaw), -420 * ah, 420 * ah); if (G.t0 === null && Math.abs(angDiff(y, G.yaw)) > 4) return { pose: a.bell ? 'lug' : 'idle', frame: 0, face, facing: 0, food: null, yaw: Math.round(y / 18) * 18 }; if (G.t0 !== null || !ah) return { pose: a.bell ? 'lug' : 'idle', frame: 0, face, facing: 0, food: null, yaw: Math.round(G.yaw / 18) * 18 }; return { pose: G.list[0][0], frame: 0, face, facing: 0, food: null, yaw: 0 }; }
        if (T >= G.t0 + G.len) return G.on ? { pose: G.pose, frame: 0, face, facing: 0, food: null, yaw: 0 } : { pose: a.bell ? 'lug' : 'idle', frame: 0, face, facing: 0, food: null, yaw: Math.round(G.yaw / 18) * 18 };
        const i = seqAt(G, T), [pose, frame] = G.list[i], o = MOVES[G.id].on.at, far = pose.endsWith('+') && o ? 1 - Math.min(1, frame / (MOVES[G.id].on.n * 0.55)) : 0; return { pose, frame, face, facing: 0, food: null, yaw: 0, off: far ? [o[0] * far, o[1] * far] : null };
      }
      const L = raw(a, ah); if (!w || T >= w.end || AV.isBig(L.pose) || (L.pose !== 'idle' && L.pose !== 'breath' && L.pose !== w.to.pose)) return L;
      if (T < w.t0) return { ...L, pose: w.from.pose, frame: w.from.frame, food: w.from.food || L.food };
      const k = Math.min(w.n - 1, 1 + Math.floor(((T - w.t0) / w.secs) * (w.n - 1))); return { ...L, pose: w.name, frame: w.back ? w.n - k : k, food: L.food || (k < w.n / 2 ? w.from.food : null) };
    }
    // (`ah`: how they'll look that many seconds from now, if they carry on: so the picture's ready by then)
    function raw(a, ah = 0) {
      const T = S.t + ah, AN = a.anim + ah, yaw = ah ? yawIn(a, ah) : a.yaw;
      let pose = 'idle', frame = 0, face = 'normal', facing = a.facing, food = a.food;
      const blink = (T % 4.2) > 4.05 + (a.id.length % 3) * 0.03;
      if (a.state === 'walk' && a.held > 0.06) { pose = SPOTS.couch.some((q) => Math.abs(q.x - a.x) < 3 && Math.abs(q.y - a.y) < 3) ? 'sit' : a.bell ? 'lug' : Math.floor((T + a.x * 0.01) / 0.75) % 2 ? 'breath' : 'idle'; facing = a.facing; }
      else if (a.state === 'walk') { pose = a.training ? 'run' : a.bell ? 'lugwalk' : 'walk'; frame = Math.floor(AN / (a.training ? 0.085 : 0.105)) % 6; if (a.vert) facing = 0; else if (Math.abs(a.facing) !== 1) facing = 1; }
      else if (a.state === 'sleep') { pose = a.sleepAt.kind === 'couch' ? 'sit' : 'idle'; face = 'sleep'; frame = Math.floor(T / 1.6) % 2 ? 3 : 0; facing = 0; }
      else if (a.state === 'task' && a.task) {
        const k = a.task;
        if (k.kind === 'jog') { const slow = AN < 1.5 || k.until - T < 1.3; pose = slow ? 'walk' : 'run'; frame = Math.floor(AN / (slow ? 0.125 : 0.095)) % 6; facing = 1; }
        else if (k.pose && AV.isBig(k.pose)) { const m = MOVES[k.pose.slice(2)]; return { pose: k.pose, frame: k.at != null ? k.at : Math.floor(AN / m.per) % m.n, face: a.faceOverride && a.faceOverride.until > T ? a.faceOverride.face : 'normal', facing: 0, food: null, yaw: 0 }; }
        else if (k.kind === 'train') { pose = k.pose; const per = pose === 'run' ? 0.085 : pose === 'squat' ? 0.75 : 0.6; frame = Math.floor(AN / per) % (pose === 'run' ? 6 : 2); face = frame % 2 ? 'strain' : 'normal'; if (pose !== 'run' && Math.abs(yaw) > 24) { pose = 'idle'; frame = 0; face = 'normal'; a.anim = 0; } /* (turn round first) */ if (pose === 'run') { face = 'normal'; facing = 1; if (AN < 2.2 || k.until - T < 1.4) { pose = 'walk'; frame = Math.floor(AN / 0.125) % 6; } } }
        else if (k.kind === 'eat') { const q = AV.eatAt(T - (ah ? k.t0 || T : (k.t0 = k.t0 || S.t)), a.food); pose = k.base === 'sit' ? 'siteat' : 'eat'; frame = q.f; face = q.face; food = q.food; if (k.base === 'sit') facing = 0; }
        else if (k.kind === 'sit') { pose = k.pose && k.pose !== 'sit' ? k.pose : 'sit'; frame = PER[pose] ? Math.floor(AN / PER[pose]) % 2 : 0; facing = 0; face = Math.sin(T * 0.7 + a.x) > 0.95 ? 'laugh' : 'normal'; }
        else if (k.kind === 'chat') { pose = k.base === 'sit' ? 'sit' : 'idle'; const rest = k.mood || 'happy'; face = k.talkUntil > T ? (Math.floor(T / 0.16) % 2 ? 'talk' : k.mood || 'normal') : rest; frame = 0; if (k.base === 'sit') facing = 0; }
        else if (k.kind === 'pose' && PER[k.pose]) { pose = k.pose; face = k.face || 'normal'; frame = k.at != null ? k.at : Math.floor(AN / PER[pose]) % AV.FRAMES[pose]; if (pose === 'read' || pose === 'floorread') frame = AN % 6.4 > 5.9 ? 1 : 0; }
        else if (k.kind === 'pose') { pose = k.pose || 'idle'; face = k.face || 'normal'; frame = Math.floor(AN / (pose === 'clap' ? 0.18 : pose === 'cheer' ? 0.26 : pose === 'wave' ? 0.22 : pose === 'reach' ? 0.55 : pose === 'pet' ? 0.2 : pose === 'rub' ? 0.13 : pose === 'lappet' ? 0.3 : pose === 'hold' ? 0.9 : pose === 'point' ? 0.24 : pose === 'stretch' ? 1.2 : 0.45)) % (pose === 'reach' || pose === 'hold' || pose === 'point' ? 2 : 4);
          if (pose === 'flex' && Math.abs(angDiff(yaw, k.yaw || 0)) > 40 && !k.facing) { pose = 'idle'; frame = 0; if (!ah) k.t0 = 0; } // (turn round first, then flex)
          else if (pose === 'flex') { const q = AV.flexAt(T - (ah ? k.t0 || T : (k.t0 = k.t0 || S.t)), face === 'normal' ? 'smug' : face); frame = q.f; face = q.face; } if (k.facing) facing = k.facing; if (k.talk && a.bubble && (T - a.bubble.born) < 1.6 && pose === 'idle') face = Math.floor(T / 0.16) % 2 ? 'talk' : face; }
      } else { pose = a.bell ? 'lug' : Math.floor((T + a.x * 0.01) / 0.75) % 2 ? 'breath' : 'idle'; }
      // (just got to the couch: turn round first, then sit down)
      if (Math.abs(yaw) > 50 && a.state !== 'walk' && ['sit', 'sitphone', 'read', 'siteat', 'lappet'].includes(pose) && SPOTS.couch.some((q) => Math.abs(q.x - a.x) < 3 && Math.abs(q.y - a.y) < 3)) { pose = 'idle'; frame = 0; food = null; }
      if (a.lit === 'bean' && !a.isCat && AV.FRAMES['bean_' + pose]) { pose = 'bean_' + pose; facing = 0; }
      if (a.faceOverride && a.faceOverride.until > T) face = a.faceOverride.face;
      if (blink && face === 'normal') face = 'blink';
      return { pose, frame, face, facing, food, yaw: Math.round(yaw / 18) * 18 };
    }

    // what the app knows about somebody: { workout, at, pr, lift, prAt, week, goal, streak } (at / prAt: seconds since 1970)
    function setFacts(id, f) { const a = byId[id]; if (a) a.facts = f ? { ...f, real: true } : null; }
    // start a conversation between two people right now (the test page)
    function gossip(x, y) { const a = byId[x], b = byId[y]; if (!a || !b || a === b || S.night > 0.5) return false; for (const o of [a, b]) { interrupt(o); o.training = false; o.trainAt = null; } { const L = convos().filter((c) => !c.talk); if (convos().length >= MAX_TALKS && L[0]) endChat(L[0]); } if (!chat(a, b, true)) return false; focus(a.meet[0], 3, 9); follow(a.id, b.id, 3, 9); return true; }
    const club = { sfx: null, watchCat(secs = 12) { S.catWatch = S.t + secs; S.eye = null; },
      // the test page: keep the camera on somebody; have them do a certain thing (whoever's using that spot makes way)
      watch(id, secs = 12) { S.eye = byId[id] ? { id, until: S.t + secs } : null; S.catWatch = 0; },
      doing: () => [...Object.keys(DO), ...Object.keys(OUT.DO)],
      have(id, k) {
        const a = byId[id], spot = { rug: 'rug0', box: 'box', meditate: 'zen', rope: 'floor0', bench: 'bench', cable: 'cable', row: 'row', punch: 'punch', spar: 'ring', cook: 'counter1', coffee: 'counter0', window: 'window0', plants: 'plants', mirror: 'tread', snack: 'fridge', hoops: 'hoop', grill: 'grill', scope: 'scope', arcade: 'arcade', bean: 'bean', record: 'dresser', tub: 'tub0', fish: 'dock0', cannonball: 'lake', cooler: 'cooler' }[k], what = DO[k] || OUT.DO[k];
        const need = { ...OUT.NEEDS, dock: 'yard', lawn: 'yard', cooler: 'grill' }[k];
        if (!a || !what || S.night > 0.5 || (need && !has(need))) return false; if (k === 'spar' && bout) { if (bout.a === a || bout.b === a) return true; endBout('off'); } interrupt(a); a.training = false; a.trainAt = null; stand(a);
        if (k === 'couch' && claims.couch0 && claims.couch1) { kitkat.shoo('couch0'); kitkat.shoo('couch1'); const o = byId[claims.couch1] || byId[claims.couch0]; if (o && o !== a) { interrupt(o); stand(o); } }
        const h = spot && claims[spot] && byId[claims[spot]]; if (h && h !== a) { interrupt(h); h.training = false; stand(h); } if (spot === 'box' && kitkat.on('box')) kitkat.act('wander');
        if (k === 'cannonball' || k === 'fish') for (const q of ['dock0', 'dock1', 'lake']) { const o = byId[claims[q]]; if (o && o !== a) { interrupt(o); stand(o); } }
        if (k === 'record') S.musicT = 0; if (k === 'fire' && ['fireL', 'fireR', 'fireB0', 'fireB1'].every((q) => claims[q])) { const o = byId[claims.fireL]; interrupt(o); stand(o); }
        a.last = [k, ...(a.last || [])].slice(0, 4); what.go(a); return true;
      },
      // onto the couch, and then
// (he waits for them: nobody else gets him meanwhile, and if they're called away they try again)
      seat(id, then) {
        kitkat.shoo('couch0'); kitkat.shoo('couch1'); const cat = kitkat.cat, T0 = S.t; let done = false; cat.firm = true;
        const sit = () => {
          const a = byId[id]; if (!a || done) return; if (S.t - T0 > 62) { cat.firm = false; return; } if (a.state === 'walk' && a.claim && a.claim.startsWith('couch') && S.t - T0 > 1) { timer(6, sit); return; } // (nearly there)
          interrupt(a); let q = openSeat(a);
          // (both seats taken: one of them gives theirs up, and goes)
          if (!q) { const o = agents.find((x) => x !== a && claims.couch0 === x.id); if (o) { interrupt(o); const [x, y] = freeSpot(o); walkTo(o, x, y, () => stand(o)); } q = openSeat(a); if (!q) { claim(a, 'couch0'); q = SPOTS.couch[0]; } }
          a.hurry = 1.7; walkTo(a, q.x, q.y, () => { a.hurry = 1; watchTV(a, 40); done = true; cat.firm = false; if (then) then(); }); timer(20, sit);
        };
        sit();
      } };
    // somebody for a staged picture (they don't live here)
    const actor = (cfg, x, y, o = {}) => { const a = mkAgent({ id: 'x' + Math.round(x * 7 + y), name: '', cfg, x, y, color: '#fff' }, 0); a.state = 'task'; a.task = { kind: 'pose', until: 1e9, pose: 'idle', yaw: 0, ...o.task }; a.yaw = a.task.yaw; return Object.assign(a, o.is || {}); };
    return Object.assign(club, { docks: DOCKS, bean, inBean, actor, stir, setHave, place, has, send: (a, x, y) => { interrupt(a); walkTo(a, x, y, () => stand(a)); }, S, agents, byId, kitkat, OUT, outing: (k) => OUT.start(k), setLight: (l) => { lightNow = l; }, setFacts, gossip, folk, fbed, tickLook, talkQueue: () => talks.length + (cur ? 1 : 0), update, look, talk, train, pr, skip, setNight, setBuild, setCfg, focus, log, BEDS, SPOTS, burst, say, emote, on: (f) => S.listeners.push(f),
      addAgent, removeAgent, finish, arrive, setSky, sleepNow: (id) => { const a = byId[id]; if (a) sleepNow(a); }, setRace, setChamp, setPR, wakeAll, interrupt, stand: (id) => { const a = byId[id]; if (a) { interrupt(a); a.training = false; a.trainAt = null; a._toBuild = undefined; if (S.night > 0.5) goSleep(a); else stand(a); } } });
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
  function bandRows(L, mPerPx, rowOff, out, H1 = AV.H, AY = AV.AY) {
    const Ks = [keyAt(L, 0), keyAt(L, 1), keyAt(L, 2)];
    const F = new Float32Array(3 * 5 * 3); // height, band, channel: the room's light relative to typical daylight
    for (let k = 0; k < 3; k++) for (let t = 0; t < 5; t++) for (let c = 0; c < 3; c++) {
      const K = Ks[k]; F[(k * 5 + t) * 3 + c] = Math.max(0, K.A[c] + K.b[c] * NL[t]) / (A_REF * (1 + S_REF * NL[t]));
    }
    for (let r = 0; r < H1; r++) {
      const h = (AY - r + rowOff) * mPerPx; let k0 = 0, u = 0;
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
  // (occ: { x, y, row } where the sprite's corner goes in the world and the row its owner stands at: pixels behind
  // something nearer than that are left out, so nobody's ever drawn over what's in front of them)
  function relight(e, rows, dst, y0 = 0, y1 = e.h, occ = null) {
    const d = e.data, tone = e.tone, o = dst.data, Z = WORLD.DEPTH, lim = occ ? occ.row + 1.5 : 0; o.fill(0);
    const w = e.w; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, p = i * 4; if (!d[p + 3]) continue;
      if (occ) { const X = occ.x + x - X0, Y = occ.y + y; if (X >= 0 && X < W && Y >= 0 && Y < H && Z[Y * W + X] > lim) continue; }
      const t = tone[i] < 0 ? 3 : tone[i], f = (y * 5 + t) * 3;
      o[p] = L2S[Math.min(4096, (S2L[d[p]] * rows[f] * 4096) | 0)];
      o[p + 1] = L2S[Math.min(4096, (S2L[d[p + 1]] * rows[f + 1] * 4096) | 0)];
      o[p + 2] = L2S[Math.min(4096, (S2L[d[p + 2]] * rows[f + 2] * 4096) | 0)];
      o[p + 3] = 255;
    }
  }

  // somebody in the water. What's above it stays as it is; below it you see the rest of them through it: bent by the ripples,
  // shallower than it is, the colour of the water, and fainter the deeper it goes. The water comes round them in a curve, with a
  // thin line of foam where it meets them. im: their picture (w x h, drawn at X, Y); clip: the water's row; cx: their middle
  const wetBuf = { d: null };
  function wet(im, w, h, X, Y, o) {
    const s = im.data, n = w * h * 4; if (!wetBuf.d || wetBuf.d.length < n) wetBuf.d = new Uint8ClampedArray(n); const b = wetBuf.d; b.set(n === s.length ? s : s.subarray(0, n)); const { clip, cx, t, nt, tub, k = 1 } = o, [tr, tg, tb] = tub ? [0.72 - 0.1 * nt, 0.9, 0.92 + 0.08 * nt] : [0.42, 0.62, 0.72], [ar, ag, ab] = tub ? [22, 96, 116] : [16, 62, 84];
    for (let x = 0; x < w; x++) {
      const px = X + x, u = (px + 0.5 - cx) / (10 * k), c = clip + Math.round(2.4 * k * Math.sqrt(Math.max(0, 1 - u * u)) + (tub ? Math.sin(t * 1.7 + px * 0.5) * 0.35 : 0)), at = c - Y - 1, body = at >= 0 && at < h && b[(at * w + x) * 4 + 3] > 0;
      for (let y = 0; y < h; y++) {
        const p = (y * w + x) * 4, row = Y + y;
        if (row < c) { if (s[p + 3] && tub && row > clip - 11 && !WORLD.onRim(px, row)) s[p + 3] = 0; continue; }
        if (tub ? !WORLD.inTub(px, row) : WORLD.hides(px, row, o.row)) { s[p + 3] = 0; continue; }
        const dep = row - c; if (dep === 0 && body) { const f = (px * 3 + Math.floor(t * 3.2)) % 7; s[p] = nt > 0.5 ? 214 : 240; s[p + 1] = 252; s[p + 2] = 255; s[p + 3] = f < 2 ? 130 : 225; continue; }
        const sy = Math.round(c - Y + dep / 0.72), sx = x + Math.round((Math.sin(t * 2.3 + row * 0.8) * 0.62 + Math.sin(t * 1.4 - row * 0.41) * 0.42) * Math.min(1, dep / 2)), q = (sy * w + sx) * 4;
        if (sy >= h || sx < 0 || sx >= w || !b[q + 3]) { s[p + 3] = 0; continue; }
        const dark = b[q] + b[q + 1] + b[q + 2] < 130, li = Math.sin(px * 0.62 + t * 1.5 + Math.sin(row * 0.8 + t * 0.9) * 1.3) + Math.sin(row * 1.25 - t * 1.2 + px * 0.27), hot = li > 1.66 ? 0.34 : 0;
        const m = (v, k1, a) => { const c1 = v * k1 * 0.8 + a * 0.55; return c1 + (255 - c1) * hot; };
        s[p] = m(b[q], tr, ar); s[p + 1] = m(b[q + 1], tg, ag); s[p + 2] = m(b[q + 2], tb, ab); s[p + 3] = 255 * Math.max(0, (tub ? 0.86 : 0.62) - dep * (tub ? 0.028 : 0.06) / k) * (dark ? 0.72 : 1);
      }
    }
  }

  // somebody further off: the same picture, smaller. Each pixel is the average of the ones it stands for (and there or not, never half)
  function shrink(src, k, dst, sw, sh) {
    const s = src.data, o = dst.data, AX = AV.AX, AY = AV.AY, ax = Math.round(AX * k), ay = Math.round(AY * k); o.fill(0);
    for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
      const x0 = (i - ax) / k + AX, x1 = (i + 1 - ax) / k + AX, y0 = (j - ay) / k + AY, y1 = (j + 1 - ay) / k + AY; let r = 0, g = 0, b = 0, w = 0, all = 0;
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(AV.H, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(AV.W, x1); x++) { const c = (Math.min(x + 1, x1) - Math.max(x, x0)) * (Math.min(y + 1, y1) - Math.max(y, y0)), p = (y * AV.W + x) * 4; if (c <= 0) continue; all += c; if (s[p + 3]) { r += s[p] * s[p] * c; g += s[p + 1] * s[p + 1] * c; b += s[p + 2] * s[p + 2] * c; w += c; } }
      if (w < all * 0.46 || !w) continue; const p = (j * sw + i) * 4; o[p] = Math.sqrt(r / w); o[p + 1] = Math.sqrt(g / w); o[p + 2] = Math.sqrt(b / w); o[p + 3] = 255;
    }
  }
  function hideIn(im, w, h, ox, oy, row) { const Z = WORLD.DEPTH, d = im.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = ox + x - X0, Y = oy + y; if (X >= 0 && X < W && Y >= 0 && Y < H && Z[Y * W + X] > row + 1.5) d[(y * w + x) * 4 + 3] = 0; } }
  // how big they look where they are (in steps, so walking down the dock doesn't make them shimmer)
  const sizeOf = (y) => { const k = WORLD.scaleAt(y); return k >= 0.985 ? 1 : Math.round(k * 24) / 24; };

  function makeRenderer(club) {
    const { S } = club; let agents = club.agents, staged = false;
    const buf = document.createElement('canvas'); buf.width = W; buf.height = H;
    const g = buf.getContext('2d'); g.translate(TX, 0);
    const FRONT_EDGE = WORLD.rowOf(0);
    // per-agent scratch: lit sprite canvas, its pixels, band table, current shading direction
    const sheets = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), sc = document.createElement('canvas'); sc.width = w; sc.height = h; return { c, x, img: x.createImageData(w, h), rows: new Float32Array(h * 15), sc, sx: sc.getContext('2d') }; };
    function slot(a) { return a._lit || (a._lit = { ...sheets(AV.W, AV.H), LL: null, last: '' }); }
    // (the sheets the size of this picture)
    const sized = (sl, e) => (e.w === AV.W ? sl : sl.big || (sl.big = sheets(e.w, e.h)));
    function silOf(e) {
      if (e.sil) return e.sil;
      const c = document.createElement('canvas'); c.width = e.w; c.height = e.h; const x = c.getContext('2d'); const im = x.createImageData(e.w, e.h);
      for (let i = 0; i < e.w * e.h; i++) if (e.data[i * 4 + 3]) { im.data[i * 4 + 3] = 255; }
      x.putImageData(im, 0, 0); return (e.sil = c);
    }
    // the look of an agent in this light: picks (and if needed, starts rendering) the sprite shaded toward the key light
    let syncLeft = 1; // at most one blocking sprite render per frame; everything else comes from the background queue
    // Shading follows the key light in 15-degree steps. A new step is rendered in the background for the whole
    // animation first and only then swapped in, so the bands never flicker between two lights mid-walk.
    // (`early`: they're about to be in view. Nothing's drawn yet, it only gets things ready)
    function litEntry(a, cfg, look, K, early) {
      const sl = slot(a), want0 = viewLight(K, look.yaw);
      const base = { face: look.face, yaw: look.yaw, food: look.food };
      if (!sl.LL) sl.LL = qLight(want0);
      const mid = look.pose.indexOf('~') > 0, long = mid || (cfg.cat && CAT.FRAMES[look.pose] > 60); // (a long one keeps the light it started in)
      if (!long && angBetween(sl.LL, want0) > Q * 0.75) {
        const nx = qLight(want0);
        if (!sl.next || angBetween(sl.next, nx) > 1) sl.next = nx;
        const n = cfg.cat ? CAT.FRAMES[look.pose] : (AV.FRAMES && AV.FRAMES[look.pose]) || 1; let ready = true;
        for (let f = 0; f < n; f++) if (!wantEntry(cfg, look.pose, f, { face: f === look.frame ? look.face : base.face, yaw: look.yaw, food: look.food, light: sl.next }, 1)) ready = false;
        if (ready) { sl.LL = sl.next; sl.next = null; }
      } else sl.next = null;
      const hold = (e) => { sl.lastE = e; sl.lastCfg = cfg; sl.late = 0; return e; };
      const exact = cache.get(keyOf(cfg, look.pose, look.frame, { ...base, light: sl.LL }));
      if (exact) return hold(exact);
      // not ready: queue it, and meanwhile show this look in the nearest light we have (a frame or two at most)
      wantEntry(cfg, look.pose, look.frame, { ...base, light: sl.LL }, true);
      const near = byLook.get(lookOf(cfg, look.pose, look.frame, base)) || cache.get(keyOf(cfg, look.pose, look.frame, base));
      if (near) return hold(near);
      if (early) return null;
      if (mid && worker && sl.lastE && sl.lastCfg === cfg) return sl.lastE; // (one of the pictures in between isn't there yet: the one before it, a moment longer)
      // something nobody could see coming: the background thread gets one frame to draw it, and then it's drawn right here,
      // so nobody's ever left standing in their last picture (one of these a frame, so a crowd can't hold everything up)
      if (worker && sl.lastE && sl.lastCfg === cfg && (!sl.late || syncLeft < 1)) { sl.late = 1; return sl.lastE; }
      if (syncLeft > 0) syncLeft--;
      return hold(entry(cfg, look.pose, look.frame, { ...base, light: sl.LL }));
    }
    // What somebody will look like in a moment (the next step, partway round a turn, about to blink) gets drawn now, so it's
    // there the moment it's needed and nobody's ever caught in their last picture
    const AHEAD = [0.3, 0.25, 0.21, 0.17, 0.14, 0.09, 0.05]; // (seconds. Furthest first: whatever's asked for last is drawn first)
    function ahead(a, cfg, L, see = club.look) {
      if (!worker || staged) return; const sl = slot(a); let was = '';
      for (const t of AHEAD) { const N = see(a, t), k = `${N.pose}|${N.frame}|${N.yaw}|${N.face}|${N.food}`; if (k === was || (N.pose === L.pose && N.frame === L.frame && N.yaw === L.yaw && N.face === L.face && N.food === L.food)) continue; was = k; wantEntry(cfg, N.pose, N.frame, { face: N.face, yaw: N.yaw, food: N.food, light: sl.LL }, 1); }
    }
    // somebody just out of view, on their way in (or you're on your way to them): ready before they are
    function soonSeen(a) { const LT = lightFor(a); if (!LT) return; const L = club.look(a), cfg = dressed(a); litEntry(a, cfg, L, keyAt(LT, 1), true); ahead(a, cfg, L); }
    const dressed = (a) => (a.dip && a.dip.ring ? swimwear(a) : a.pump > 0.02 ? { ...a.cfg, build: Math.min(2, Math.round((a.cfg.build + a.pump) * 20) / 20) } : a.cfg);
    // the shape someone's silhouette throws on the floor (feet at sprite row `ay`, standing at cx, y); returns its strength
    const hs = document.createElement('canvas'); hs.width = W; hs.height = H; const hg = hs.getContext('2d');
    function castShadow(sl0, e, K, cx, y, ay, k = 1) {
      const sl = sized(sl0, e);
      // only hard light (sun, lamps) throws a shape; soft window/sky light just leaves the contact shadow
      const hl = K.h, ly = Math.max(0.22, hl[1]);
      const z = WORLD.floorZ(y), kx = Math.max(-1.6, Math.min(1.6, -hl[0] / ly)), ky = Math.max(-0.9, Math.min(1.15, (hl[2] / ly) * (23.85 / (z + 30))));
      const alpha = Math.min(cx > 545 ? 0.5 : 0.66, (0.85 * K.hn * Math.max(0, hl[1])) / K.floor) * Math.min(1, hl[1] / 0.2);
      if (alpha > 0.04) {
        const col = [1 - alpha * 0.95, 1 - alpha * 0.92, 1 - alpha * 0.84]; // shadows stay neutral, a touch cool
        sl.sx.globalCompositeOperation = 'copy'; sl.sx.drawImage(silOf(e), 0, 0);
        sl.sx.globalCompositeOperation = 'source-in'; sl.sx.fillStyle = `rgb(${col.map((v) => Math.round(255 * Math.max(0, Math.min(1, v)))).join(',')})`; sl.sx.fillRect(0, 0, e.w, e.h);
        const fx = cx, fy = y + 0.5, side = e.w > AV.W ? 62 : 34, wide = Math.ceil(70 * Math.abs(kx) * k + side + 6), bx = Math.max(0, Math.round(TX + fx - (kx > 0 ? side : wide))), bw = Math.min(W - bx, wide + side), by = Math.max(0, Math.round(fy - Math.max(0, -ky) * 70 * k) - 4), bh = Math.max(1, Math.min(FRONT_EDGE, Math.round(fy + Math.max(0.02, ky) * 70 * k) + 6) - by);
        // (cut out on a sheet of its own first: it falls on the ground, not up the side of whatever's standing there)
        hg.setTransform(1, 0, 0, 1, 0, 0); hg.globalCompositeOperation = 'source-over'; hg.save(); hg.beginPath(); hg.rect(bx, by, bw, bh); hg.clip(); hg.clearRect(bx, by, bw, bh);
        hg.imageSmoothingEnabled = false; hg.setTransform(k, 0, -kx * k, -ky * k, TX + fx - (e.ax - kx * ay) * k, fy + ky * ay * k); hg.drawImage(sl.sc, 0, 0);
        hg.setTransform(1, 0, 0, 1, 0, 0); hg.globalCompositeOperation = 'destination-in'; hg.drawImage(WORLD.ground(), 0, 0); hg.restore();
        g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(hs, bx, by, bw, bh, bx + X0, by, bw, bh); g.restore();
      }
      return alpha;
    }
    // shadow the person casts on the floor from the key light, and the soft contact shadow under the feet
    function shadows(a, e, K, x, feetY, k = 1, off = null) {
      const sl = slot(a), y = feetY;
      const alpha = castShadow(sl, e, K, x, y, e.ay, k);
      // contact shadow: darkest right under the feet, a little wider than the stance
      const ao = 0.4 - 0.12 * Math.min(1, alpha / 0.5);
      g.save(); g.globalCompositeOperation = 'multiply';
      const cx = Math.round(x + (off ? off[0] : 0)), cy = Math.round(y + (off ? off[1] : 0));
      const rowsAO = [[-1, 8, 0.5], [0, 11, 0.55], [0, 8, 0.5], [1, 9, 0.5], [1, 6, 0.3], [2, 6, 0.28]];
      for (const [dy, hw0, q] of rowsAO) { const v = Math.round(255 * (1 - ao * q)), hw = Math.round(hw0 * k); if (k < 1 && dy * k > 1.2) continue; g.fillStyle = `rgb(${v},${v},${Math.round(255 * (1 - ao * q * 0.85))})`; let x0 = null; for (let i = cx - hw; i <= cx + hw; i++) { const no = i === cx + hw || WORLD.hides(i, cy + dy, y); if (!no && x0 === null) x0 = i; else if (no && x0 !== null) { g.fillRect(x0, cy + dy, i - x0, 1); x0 = null; } } }
      g.restore();
    }
    // on the couch: the soft shade where they sink into the cushion, down the front of it behind their legs, and under their feet
    const SETTLE = [[-19, 11, 0.12], [-18, 12, 0.2], [-17, 12, 0.26], [-16, 13, 0.32], [-15, 13, 0.34], [-14, 12, 0.32], [-13, 11, 0.26], [-12, 9, 0.24], ...Array.from({ length: 10 }, (_, i) => [i - 11, 8, 0.2]), [-1, 9, 0.28], [0, 9, 0.34], [1, 8, 0.24]];
    function settle(cx, cy) {
      g.save(); g.globalCompositeOperation = 'multiply';
      for (const [dy, hw, q] of SETTLE) { const v = Math.round(255 * (1 - q)), x0 = Math.max(cx - hw, LY.sofa.x0 + 5), x1 = Math.min(cx + hw, LY.sofa.x1 - 4); g.fillStyle = `rgb(${v},${v},${Math.round(255 * (1 - q * 0.85))})`; g.fillRect(x0, cy + dy, x1 - x0, 1); }
      g.restore();
    }
    // the gym mirror shows whoever's in front of it: them from the other side, flipped, as far behind the glass as they are in
    // front of it, in their own light. The treadmill's in front of it, so its console covers part of whoever that is
    const MR = WORLD.MIRROR, mir = document.createElement('canvas'); mir.width = MR.w; mir.height = MR.h; const mg = mir.getContext('2d');
    const rc = document.createElement('canvas'); rc.width = AV.W; rc.height = AV.H; const rx = rc.getContext('2d'); const rimg = rx.createImageData(AV.W, AV.H);
    const TM = LY.tread, CONSOLE = [WORLD.rowUp(1.33, 2 * MR.z - 3.43), WORLD.rowUp(1.07, 2 * MR.z - 3.43)]; // (the rows its console takes up in there)
    function reflections() {
      const nt = st ? st.nt : S.nightT, near = agents.filter((a) => a.state !== 'sleep' && a._K && !(a.z > 0) && WORLD.floorZ(a.y) < MR.z - 0.25 && WORLD.floorZ(a.y) > MR.z - 2.9).sort((p, q) => q.y - p.y);
      mg.clearRect(0, 0, MR.w, MR.h); let any = false;
      for (const a of near) {
        const on = Math.abs(a.x - TM.x) < 3 && Math.abs(a.y - TM.y) < 3, zp = on ? 2.85 : WORLD.floorZ(a.y), zv = 2 * MR.z - zp, vx = WORLD.screenX(WORLD.worldX(a.x, a.y), WORLD.rowOf(zv)), vy = on ? WORLD.rowUp(0.194, zv) + 2 : Math.max(WORLD.rowOf(zv), MR.y + 53); // (on: up on the belt. Anybody else: far enough down that you can see their face)
        if (vx < MR.x - 14 || vx > MR.x + MR.w + 14) continue;
        const L = club.look(a); if (AV.isBig(L.pose)) continue;
        let yaw = L.yaw + 180; if (yaw > 180) yaw -= 360;
        const cfg = a.pump > 0.02 ? { ...a.cfg, build: Math.min(2, Math.round((a.cfg.build + a.pump) * 20) / 20) } : a.cfg;
        const e = wantEntry(cfg, L.pose, L.frame, { face: L.face, yaw, food: L.food }, true) || (a.refl && a.refl.cfg === cfg && a.refl.e);
        if (!e) continue;
        a.refl = { cfg, e };
        relight(e, slot(a).rows, rimg); rx.putImageData(rimg, 0, 0);
        mg.save(); mg.translate(Math.round(vx) - MR.x, 0); mg.scale(-1, 1);
        mg.drawImage(rc, -AV.AX, Math.round(vy) - MR.y - AV.AY); mg.restore(); any = true;
        // whoever's behind the treadmill in there is hidden by it from the console down; whoever's on it, only by the console
        const hx = Math.max(0, Math.round(TM.x) - 12 - MR.x), hw = 24, r0 = Math.round(CONSOLE[0]) - MR.y, r1 = Math.round(CONSOLE[1]) - MR.y; if (on) mg.clearRect(hx, r0, hw, r1 - r0); else mg.clearRect(0, r0, MR.w, MR.h);
      }
      // the glass takes a little of the light, and its own shine lies over all of it
      if (any) { mg.globalCompositeOperation = 'source-atop'; mg.fillStyle = nt > 0.5 ? 'rgba(50,58,84,0.24)' : 'rgba(120,140,165,0.12)'; mg.fillRect(0, 0, MR.w, MR.h); mg.globalCompositeOperation = 'source-over'; g.drawImage(mir, MR.x, MR.y); }
      WORLD.mirrorGlint(g, nt);
    }
    // how far down in the squat (0 to 1)
    const down = (a) => { const L = club.look(a); if (L.pose === 'squat') return L.frame % 2; const q = L.pose.split('~'); if (q.length < 5) return 0; const u = L.frame / q[4], s = u * u * (3 - 2 * u), d = (p, f) => (p === 'squat' ? f % 2 : 0); return d(q[0], +q[1]) * (1 - s) + d(q[2], +q[3]) * s; };
    const inKitchen = (a) => WORLD.zoneAt(a.x, a.y) === 2;
    const mmss = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    let st = null;
    // ---- for the gym's TV. A head: cut from their picture (looking straight out), kept until they change how they look
    const heads = new Map();
    function faceOf(id) {
      const a = club.byId[id]; if (!a) return null; const h = heads.get(id); if (h && h.cfg === a.cfg) return h.c; const e = wantEntry(a.cfg, 'idle', 0, { face: 'normal', yaw: 0 }, true); if (!e) return h ? h.c : null;
      const c = document.createElement('canvas'); c.width = 24; c.height = 27; c.getContext('2d').drawImage(canvasOf(e), AV.AX - 12, 5, 24, 27, 0, 0, 24, 27); heads.set(id, { cfg: a.cfg, c }); return c;
    }
    // live: them, as they are this moment, from the waist up (or all of it, for the ones who lie down)
    function onCamera(o, a, x, y, w, h) {
      const K = club.look(a), L = Math.abs(K.yaw || 0) > 120 ? { ...K, yaw: K.yaw > 0 ? K.yaw - 180 : K.yaw + 180 } : K; // (with their back to the room: the camera's on the far side)
      const sl = a._lit, cfg = dressed(a), e = (sl && sl.LL && cache.get(keyOf(cfg, L.pose, L.frame, { face: L.face, yaw: L.yaw, food: L.food, light: sl.LL }))) || wantEntry(cfg, L.pose, L.frame, { face: L.face, yaw: L.yaw, food: L.food }, 1) || (a.shown && a.shown.cfg === cfg && a.shown.e); if (!e) return;
      a.shown = { cfg, e };
      // (from the waist up. The ones who lie or sit down for it: all of them, the camera closer to the floor)
      const [mx, up] = { 'g:bench': [-12, 38], 'g:row': [5, 55], 'g:pushup': [0, 34], 'g:pulldown': [4, 57] }[L.pose] || [0, 57]; o.save(); o.beginPath(); o.rect(x, y, w, h); o.clip(); o.drawImage(canvasOf(e), x + Math.round(w / 2) - e.ax - mx, y - e.ay + up); o.restore();
    }
    // the row somebody counts as being at when it comes to what's in front of what: on the couch it's the front of the couch
    // (they sit on it, with their legs down the front of it), everywhere else it's where their feet are
    const atSofa = (x, y) => x > LY.sofa.x0 && x < LY.sofa.x1 && y > LY.sofa.y0 && y <= LY.sofa.row;
    const rowOf = (a) => (a.z > 0 || a.dip || !atSofa(a.x, a.y) ? a.y : LY.sofa.row + 0.05 + a.y * 0.0001);
    const catRow = (c) => (c.surf !== 'floor' && atSofa(c.x, c.y) ? LY.sofa.row + 0.1 : c.y);
    // view: [x0, x1], the stretch of the world the camera can see (nothing else gets drawn)
    let lastV0 = 0; // (which way the camera's going)
    function frame(view = null) {
      syncLeft = 1; if (!staged) for (const a of agents) club.tickLook(a); const [V0, V1] = view || [X0, X1], slid = staged ? 0 : Math.sign(V0 - lastV0), seen = (x, m = 30) => x > V0 - m && x < V1 + m;
      // dark outside (evening, before sunrise) or lights out: the lamps are on
      const tw = Math.max(S.twT, S.nightT), nt = Math.max(S.nightT, sstep(0.3, 0.86, S.twT));
      const trainer = agents.find((a) => a.training && a.state === 'task' && a.task && a.task.kind === 'train');
      const runner = agents.find((a) => a.state === 'task' && a.task && (a.task.kind === 'jog' || (a.training && a.trainAt === 'tread' && a.task.kind === 'train'))), someoneTread = S.catTread || !!runner; if (someoneTread && !staged) S.belt = (S.belt || 0) + Math.max(0, Math.min(0.1, S.t - (S.beltAt || S.t))) * (runner && club.look(runner).pose !== 'run' ? 7 : 14); S.beltAt = S.t;
      const lifter = agents.find((a) => a.training && a.trainAt === 'squat' && a.state === 'task' && a.task && a.task.kind !== 'pose'), squatting = lifter && club.look(lifter).pose.includes('squat') && !(lifter.tw && lifter.tw.from.pose !== 'squat' && S.t < lifter.tw.t0 + lifter.tw.secs / 2) ? { down: down(lifter) } : null;
      const floorBed = (k) => (agents.some((a) => a.state === 'sleep' && a.sleepAt.kind === k) ? 3 : club.fbed[k]);
      const tvOn = nt > 0.15 && agents.some((a) => inKitchen(a) && ((a.state === 'sleep' && a.sleepAt.kind === 'couch') || (a.task && (a.task.kind === 'sit' || a.task.base === 'sit'))));
      const tvK = 0.72 + 0.28 * Math.abs(Math.sin(S.t * 3.1)) - (Math.sin(S.t * 13) > 0.8 ? 0.18 : 0);
      const race = agents.filter((a) => S.race && S.race[a.id] !== undefined).map((a) => ({ id: a.id, name: a.name, color: a.color, v: S.race[a.id] })).sort((p, q) => q.v - p.v);
      const shown = (...L) => agents.some((a) => a.seq || (a.state === 'task' && a.task) ? L.includes(club.look(a).pose) : false), task = (p) => agents.some((a) => a.state === 'task' && a.task && a.task.pose === p), doing = task;
      // the gym's TV: everybody's face, and whoever's training live on camera
      const wall = V0 < 280 && V1 > 180 ? { face: faceOf, live: trainer && { name: trainer.id === 'you' ? 'YOU' : trainer.name, what: trainer.trainLabel || (SPOTS[trainer.trainAt] || {}).label || '', time: mmss(trainer.liveSince ? Math.max(0, (Date.now() - trainer.liveSince) / 1000) : trainer.anim), draw: (o, x, y, w, h) => onCamera(o, trainer, x, y, w, h) } } : null;
      st = { view: [V0, V1], out: S.nightT, door: S.doorK, lock: S.lockK, fire: !club.has('fire') ? 0 : S.night > 0.5 ? 0.6 : nt > 0.12 || S.fireT > S.t ? 1 : 0, fireK: 1 + 0.12 * Math.sin(S.t * 7.3) + 0.07 * Math.sin(S.t * 13.7 + 1) + 0.06 * Math.sin(S.t * 2.1), grill: S.grillT > S.t, tub: agents.filter((a) => a.dip && a.dip.tub).length, arcade: task('play'), arcadeT: S.t - (S.arcadeT0 || 0), music: S.musicT > S.t, bf: S.bf, aurora: S.aurora != null ? S.aurora : S.lights0 || 0, t: S.t, now: S.t, nt, tw, mug: S.mug.at === 'hand' ? null : S.mug, beds: club.BEDS.map((b) => !!b.who), bag: floorBed('bag'), mat: floorBed('mat'), squatting, treadmill: someoneTread, belt: S.belt || 0, benching: shown('g:bench'), rowing: shown('g:row', 'g:row+'), pulling: shown('g:pulldown'), bellOut: agents.some((a) => a.bell), lift: S.lift || 0, wall, bean: staged ? 0 : club.bean().d || (club.kitkat.on('bean') ? 1 : 0), beaner: agents.some(club.inBean), boxClear: S.boxClear, behind: [...agents.filter((a) => a.state !== 'sleep' && !(a.z > 0)).map((a) => [a.x, a.y]), [club.kitkat.cat.x, club.kitkat.cat.y]], fridgeOpen: S.fridgeOpenUntil > S.t,
        tv: tvOn, tvK, champ: S.champ || null, prs: S.pr, prFlash: S.tvFlash > S.t && S.prFlash ? { name: S.prFlash.name, v: (S.pr.find((e) => e.name === S.prFlash.name) || {}).v, t: S.tvFlash - 4 } : null,
        hour: S.hour, minute: S.minute, training: !!trainer, timer: trainer ? mmss(trainer.liveSince ? Math.max(0, (Date.now() - trainer.liveSince) / 1000) : trainer.anim) : `${String(S.hour).padStart(2, '0')}:${String(S.minute).padStart(2, '0')}`, race };
      club.setLight(st);
      WORLD.drawBase(g, st);
      if (V0 < MR.x + MR.w && V1 > MR.x) reflections();
      WORLD.fx(g, S.t, nt, S.lockK);
      // people and the furniture that can stand in front of them, back to front
      const ents = []; if (!staged) lastV0 = V0;
      for (const a of agents) if (seen(a.x)) ents.push({ y: a.state === 'sleep' && a.sleepAt.kind === 'bed' ? LY.beds[a.sleepAt.i].sortY : a.state === 'sleep' && a.sleepAt.kind === 'bag' ? LY.bag.sortY : rowOf(a), a }); else if (!staged && worker && a.state !== 'sleep' && (slid ? (a.x - V0) * slid > 0 && seen(a.x, 110) : a.state === 'walk' && a.path[0] && (V0 - a.x) * (a.path[0][0] - a.x) > 0 && seen(a.x, 50))) soonSeen(a);
      if (!staged && seen(club.kitkat.cat.x)) ents.push({ y: catRow(club.kitkat.cat), cat: 1 });
      for (const f of WORLD.fronts(st)) ents.push(f);
      if (V1 > 540 && S.lockK < 1) club.OUT.toys(ents, agents);
      // something new, on its way down
      for (const d of S.drops) if (!d.down) { const q = WORLD.ITEM[d.id].box, mn = WORLD.ITEM[d.id].main, u = clamp((S.t - d.t0) / 0.5, 0, 1), y = q[1] - (1 - u * u) * (q[1] + q[3] + 10); if (u > 0) ents.push({ y: q[1] + q[3], draw: (o) => { o.globalAlpha = 0.28 * u; o.fillStyle = '#0a0c10'; o.fillRect(Math.round(mn[0] + mn[2] * 0.5 * (1 - u)), mn[1] + mn[3] - 3, Math.round(mn[2] * u), 3); o.globalAlpha = 1; for (const [nm, al] of [['day', 1], ['night', nt]]) if (al > 0) { o.globalAlpha = al; o.drawImage(WORLD.CUT[d.id + nm], q[0], Math.round(y)); } o.globalAlpha = 1; } }); }
      ents.sort((p, q) => p.y - q.y);
      for (const e of ents) { if (e.a) drawAgent(e.a); else if (e.cat) drawCat(); else e.draw(g); }
      if (!staged) warmCat();
      OUTDOORS.air(g, st, V0, V1); GYMLIFE.air(g, st, V0, V1);
      WORLD.grade(g, S.twT, S.nightT);
      // the laser's dot on the floor
      if (S.laser && S.laser.on) { const x = Math.round(S.laser.x + Math.sin(S.t * 31) * 0.5), y = Math.round(S.laser.y); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,40,40,0.22)'; g.fillRect(x - 2, y - 1, 5, 3); g.fillRect(x - 1, y - 2, 3, 5); g.restore(); g.fillStyle = '#ff3b3b'; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); g.fillStyle = '#ffd9d9'; g.fillRect(x, y, 1, 1); }
      // particles
      for (const p of S.particles) {
        if (!seen(p.x) || (p.row && WORLD.hides(p.x, p.y, p.row))) continue; const k = 1 - p.age / p.life;
        if (p.type === 'confetti') { g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 1, Math.floor(p.age * 10) % 2 ? 2 : 1); }
        else if (p.type === 'spark') { g.fillStyle = k > 0.5 ? '#fff7c2' : '#fde047'; const x = Math.round(p.x), y = Math.round(p.y); g.fillRect(x, y, 1, 1); if (k > 0.6) { g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x, y - 1, 1, 1); g.fillRect(x, y + 1, 1, 1); } }
        else if (p.type === 'fire') { g.fillStyle = k > 0.6 ? '#fde047' : k > 0.3 ? '#f97316' : '#ef4444'; g.fillRect(Math.round(p.x), Math.round(p.y), k > 0.5 ? 2 : 1, k > 0.5 ? 2 : 1); }
        else if (p.type === 'drop') { g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
        else if (p.type === 'dust') { g.globalAlpha = k * 0.8; g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 2, 1); g.globalAlpha = 1; }
        else if (p.type === 'steam') { g.globalAlpha = 0.4 * k; g.fillStyle = p.c; const q = k > 0.6 ? 1 : 2; g.fillRect(Math.round(p.x + Math.sin(p.age * 6) * 1.5), Math.round(p.y), q, q); g.globalAlpha = 1; }
        else if (p.type === 'note') { const x = Math.round(p.x + Math.sin(p.age * 5) * 2), y = Math.round(p.y); g.globalAlpha = Math.min(1, k * 2); g.fillStyle = '#14161c'; g.fillRect(x - 1, y + 2, 4, 4); g.fillRect(x + 1, y - 2, 4, 5); g.fillStyle = p.c; g.fillRect(x, y + 3, 2, 2); g.fillRect(x + 2, y - 1, 1, 5); g.fillRect(x + 3, y - 1, 1, 1); g.globalAlpha = 1; }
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
      if (!staged) { const c = club.kitkat.cat; if (c.emote && EMOTES[c.emote.type]) { const e = EMOTES[c.emote.type], age = S.t - c.emote.born, pop = age < 0.15 ? -2 : age < 0.3 ? 1 : 0; drawIcon(g, e.m, Math.round(c.x + 5), Math.round(c.y - c.z - 25 + pop + Math.sin(S.t * 6) * 0.6), e.c); } }
      for (const a of agents) {
        if (!a.emote) continue;
        const e = EMOTES[a.emote.type]; if (!e) continue;
        const age = S.t - a.emote.born, pop = age < 0.15 ? -2 : age < 0.3 ? 1 : 0;
        const hy = headY(a);
        drawIcon(g, e.m, Math.round(a.x + 7), Math.round(hy - 6 + pop + Math.sin(S.t * 6) * 0.6), e.c);
      }
      return buf;
    }
    // a staged picture: these people doing this, at this time of day, whatever's going on in the house (the shop's
    // previews, and the yard before it's yours). sc: { t, tw, cast, S: anything else that's happening }
    function scene(view, sc) {
      const over = { t: sc.t, twT: sc.tw || 0, nightT: 0, lockK: 0, doorK: 0, drops: [], particles: [], floaters: [], disc: null, ball: null, jet: null, laser: null, bf: null, fireT: 0, grillT: 0, musicT: 0, ...(sc.S || {}) }, keep = Object.fromEntries(Object.keys(over).map((k) => [k, S[k]]));
      Object.assign(S, over); agents = sc.cast; staged = true; try { return frame(view); } finally { Object.assign(S, keep); agents = club.agents; staged = false; }
    }
    function headY(a) {
      const k = a.isCat ? 1 : WORLD.scaleAt(a.y); if (a.dip) return a.dip.y - (a.swim ? 56 : 48) * k; if (!a.isCat && club.inBean(a)) return a.y - 40;
      if (a.isCat) return a.y - a.z - (a.pos === 'curl' ? 9 : a.pos === 'loaf' || a.pos === 'belly' ? 11 : 15);
      if (a.state === 'sleep') return a.sleepAt.kind === 'bed' ? LY.beds[a.sleepAt.i].bubbleY : a.sleepAt.kind === 'bag' ? LY.bag.headY + 4 : a.sleepAt.kind === 'mat' ? LY.mat.headY + 4 : a.y - 52;
      return a.y - (a.z || 0) - (a.state === 'task' && a.task && a.task.pose && a.task.pose.startsWith('floor') ? 42 : 54) * k;
    }
    // light where this person is: the floor grid under their feet, or a named point (pillow, sleeping bag, couch seat)
    function lightFor(a) {
      const s = st || { nt: Math.max(S.nightT, sstep(0.3, 0.86, S.twT)) };
      let at = null;
      if (a.state === 'sleep' && a.sleepAt.kind === 'bed') at = LY.beds[a.sleepAt.i].probe;
      else if (a.state === 'sleep' && a.sleepAt.kind === 'bag') at = LY.bag.probe;
      else if (a.state === 'sleep' && a.sleepAt.kind === 'mat') at = LY.mat.probe;
      else if (a.lit && a.state !== 'walk') at = a.lit;
      else { const seat = LY.couch.find((c) => Math.abs(c.x - a.x) < 3 && Math.abs(c.y - a.y) < 3); if (seat && a.state !== 'walk') at = seat.probe; }
      return WORLD.light(a.x, a.y, { nt: s.nt, tv: s.tv, tvK: s.tvK, fridgeOpen: s.fridgeOpen, fireK: s.fireK }, at);
    }
    const mk = () => { const c = document.createElement('canvas'); c.width = AV.W + 8; c.height = AV.H + 8; return c; }, bgc = mk(), bg = bgc.getContext('2d'), bkc = mk(), bk = bkc.getContext('2d');
    function drawAgent(a) {
      const L = club.look(a), sl0 = slot(a);
      const cfg = dressed(a);
      const LT = lightFor(a); if (!LT) return;
      const K = keyAt(LT, 1); a._K = K;
      const e = litEntry(a, cfg, L, K), sl = sized(sl0, e);
      ahead(a, cfg, L);
      const x = Math.round(a.x) - AV.AX;
      const lying = a.state === 'sleep' && a.sleepAt.kind !== 'couch';
      // metres per sprite pixel where they stand (people are drawn at one size; the loft's perspective is gentle)
      const mpp = 1 / WORLD.pxPerM(Math.min(a.y, WORLD.FLOOR_MAX));
      bandRows(LT, mpp, lying ? 40 : 0, sl.rows, e.h, e.ay); if (sl !== sl0) bandRows(LT, mpp, 0, sl0.rows);
      if (lying) {
        const k = a.sleepAt.kind, top = k === 'bed' ? LY.beds[a.sleepAt.i].headY : k === 'mat' ? LY.mat.headY : LY.bag.headY, hh = k === 'bed' ? 28 : 29;
        const q = a.tuck ? sstep(0, 1, (S.t - a.tuck.t0) / 0.6) : 1; if (q >= 1) a.tuck = null; const X = q < 1 ? Math.round(a.tuck.from[0] - AV.AX + (x - a.tuck.from[0] + AV.AX) * q) : x, Y = q < 1 ? Math.round(Math.min(a.tuck.from[1], top + 13) * (1 - q) + top * q) : top, h1 = clamp(top + hh - Y, 1, e.h); // (as much of them as there is above the quilt)
        relight(e, sl.rows, sl.img, 0, h1); sl.x.putImageData(sl.img, 0, 0); g.drawImage(sl.c, 0, 0, AV.W, h1, X, Y, AV.W, h1);
        return;
      }
      const k = sizeOf(a.y), ax = Math.round(e.ax * k), ay = Math.round(e.ay * k), px = Math.round(a.x);
      // feet at row `fy`, as somebody standing at row a.y; `clip`: nothing below this row (the water's there)
      const put = (fy, clip) => {
        const X = px - ax, Y = fy - ay;
        const row = rowOf(a) + (L.off ? L.off[1] : 0) + (L.pose.startsWith('g:row') ? 7 : 0); // (the rower's rail is in their own picture: a leg goes either side of it)
        const pool = a.dip && a.dip.ring && { clip, cx: a.x, t: S.t, nt: st ? st.nt : 0, tub: a.dip.tub, k, row: a.y };
        if (k === 1) { const hh = clip == null || pool ? e.h : Math.max(0, Math.min(e.h, clip - Y)); if (!hh) return; relight(e, sl.rows, sl.img, 0, hh, pool ? null : { x: X, y: Y, row }); if (pool) wet(sl.img, e.w, e.h, X, Y, pool); sl.x.putImageData(sl.img, 0, 0); g.drawImage(sl.c, X, Y); return; }
        const w = Math.ceil(AV.W * k), h = Math.ceil(AV.H * k), hh = clip == null || pool ? h : Math.max(0, Math.min(h, clip - Y)); if (!hh) return;
        relight(e, sl.rows, sl.img); if (!sl.far || sl.far.width !== w || sl.far.height !== h) { sl.far = new ImageData(w, h); sl.fc = document.createElement('canvas'); sl.fc.width = w; sl.fc.height = h; }
        shrink(sl.img, k, sl.far, w, h); hideIn(sl.far, w, h, X, Y, a.y); if (pool) wet(sl.far, w, h, X, Y, pool); sl.fc.getContext('2d').putImageData(sl.far, 0, 0); g.drawImage(sl.fc, 0, 0, w, hh, X, Y, w, hh);
      };
      // in the water (or sitting on the end of the dock): only what's above it
      if (a.dip) {
        put(Math.round(a.dip.y), a.dip.clip);
        if (a.dip.ring) { const r = a.dip.ring, q = (S.t * 0.8 + a.x) % 1; g.fillStyle = (st && st.nt > 0.5) ? '#aef1f7' : '#ffffff'; for (const [m, al] of a.dip.tub ? [[1.1 + q * 0.7, 0.55 * (1 - q)]] : [[1, 0.75], [1.25 + q * 0.5, 0.5 * (1 - q)]]) for (let i = 0, was = ''; i < 72; i++) { const an = (i / 72) * 6.283; if (Math.sin(an) < -0.25) continue; const rx = Math.round(a.x + Math.cos(an) * r * m), ry = Math.round(a.dip.clip + (a.dip.tub ? 2 : 0) + Math.sin(an) * r * m * 0.26); if (was === `${rx},${ry}`) continue; was = `${rx},${ry}`; if (a.dip.tub ? !WORLD.inTub(rx, ry) : WORLD.hides(rx, ry, a.y)) continue; g.globalAlpha = al * (0.6 + 0.4 * Math.sin(S.t * 4 + i * 0.36)); g.fillRect(rx, ry, 1, 1); } g.globalAlpha = 1; }
        return;
      }
      // in the beanbag: down in the middle of it, the bag pressed dark round them, and its sides (drawn after them) coming up over their hips
      if (club.inBean(a)) {
        const q = club.bean(), by = Math.round(a.y) + 6 - Math.round(q.up), X = px - ax, Y = by - ay; relight(e, sl.rows, sl.img); sl.x.putImageData(sl.img, 0, 0);
        bg.clearRect(0, 0, e.w + 8, e.h + 8); bg.globalCompositeOperation = 'source-over'; for (const [dx, dy] of [[-3, 1], [3, 1], [-2, 0], [2, 0], [-2, 2], [2, 2], [0, -1]]) bg.drawImage(sl.c, 4 + dx, 4 + dy); bg.globalCompositeOperation = 'source-in'; bg.fillStyle = 'rgb(6,30,34)'; bg.fillRect(0, 0, e.w + 8, e.h + 8);
        bg.globalCompositeOperation = 'destination-in'; bk.clearRect(0, 0, e.w + 8, e.h + 8); bk.save(); bk.translate(4 - X, 4 - Y); WORLD.drawFront(bk, 'beans:sunk' + Math.max(1, q.d), 0); bk.restore(); bg.drawImage(bkc, 0, 0);
        g.globalAlpha = 0.36; g.drawImage(bgc, 0, 0, e.w + 8, e.h + 8, X - 4, Y - 4, e.w + 8, e.h + 8); g.globalAlpha = 1; g.drawImage(sl.c, X, Y); return;
      }
      const seated = a.state !== 'walk' && LY.couch.some((c) => Math.abs(c.x - a.x) < 3 && Math.abs(c.y - a.y) < 3);
      const fy = Math.round(a.y - (a.z || 0)); // (up on the box, or on the way: drawn higher than where they count as being)
      if (!seated && !(a.task && a.task.jump && a.task.at === 1)) shadows(a, e, keyAt(LT, 0), px, fy, k, L.off);
      if (seated) settle(px, fy);
      if (a.flash && k === 1 && S.t - a.flash.t0 < 1.1) {
        const u = (S.t - a.flash.t0) / 1.1, on = Math.floor((S.t - a.flash.t0) * 12) % 2 === 0 || u > 0.5;
        if (on) { const sil = silhouette(canvasOf(e), a.flash.c); g.globalAlpha = 1 - u * 0.7; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(sil, px - ax + ox, fy - ay + oy); g.globalAlpha = 1; }
      }
      put(fy);
    }
    // Kitkat: lit by the same probes as everyone, his shadow on the floor even when he's in the air above it
    // he's on his way to bed: draw every picture of him settling down (in the light of that spot) before he gets there
    let warmed = null, warmLL = null;
    function warmCat() {
      const c = club.kitkat.cat, k = c.soon; if (!k || k === warmed) return; warmed = k;
      const q = club.kitkat.SURF[k.surf], s = st || { nt: 0 }, LT = WORLD.light(q.x, Math.max(q.sortY, 100), { nt: s.nt, tv: s.tv, tvK: s.tvK, fridgeOpen: false }, q.light); if (!LT) { warmed = null; return; }
      warmLL = qLight(viewLight(keyAt(LT, 0), 0));
      for (let f = 0; f < CAT.FRAMES[k.pose]; f++) wantEntry(c.cfg, k.pose, f, { face: 'half', yaw: 0, food: undefined, light: warmLL });
    }
    function drawCat() {
      const c = club.kitkat.cat, L = club.kitkat.look(), sl = slot(c), at = club.kitkat.light();
      const s = st || { nt: 0 }, LT = WORLD.light(c.x, Math.max(c.y, 100), { nt: s.nt, tv: s.tv, tvK: s.tvK, fridgeOpen: s.fridgeOpen, fireK: s.fireK }, at); if (!LT) return;
      const settling = L.pose.startsWith('settle'); if (settling && warmLL && !sl.settling) { sl.LL = warmLL; sl.next = null; } sl.settling = settling;
      const K = keyAt(LT, c.surf === 'arms' ? 1 : 0), e = litEntry(c, c.cfg, L, K), next = settling || ahead(c, c.cfg, L, (_, t) => club.kitkat.look(t)), mv = settling ? CAT.offset(L.pose, L.frame) : [0, 0], x = Math.round(c.x), y = Math.round(c.y - c.z);
      bandRows(LT, 1 / WORLD.pxPerM(Math.min(Math.max(c.y, 100), WORLD.FLOOR_MAX)), -CAT.LIFT, sl.rows);
      const k = c.surf === 'floor' ? sizeOf(c.y) : 1; relight(e, sl.rows, sl.img, 0, AV.H, k === 1 && c.surf === 'floor' ? { x: x - AV.AX, y: y - AV.AY + CAT.LIFT, row: c.y } : null); sl.x.putImageData(sl.img, 0, 0);
      const low = settling || L.pose === 'belly' || L.pose === 'sleep' || L.pose === 'twitch' || L.pose === 'loaf' || c.pos === 'curl', side = Math.abs(Math.sin((L.yaw * Math.PI) / 180));
      const floor = c.surf === 'floor' || c.air, gy = floor ? Math.round(c.y) : y;
      if (floor && !c.air) castShadow(sl, e, K, x, gy, AV.AY - CAT.LIFT, k);
      // the soft dark patch right under him (on whatever he's standing on)
      const k0 = (c.air ? 0.22 : 0.36) * (floor ? 1 : 0.8), hw = Math.round((low ? 8 : 4 + 4 * side) * (c.air ? 0.8 : 1) * k);
      if (c.surf !== 'arms' && (!c.air || c.surf === 'floor')) {
        g.save(); g.globalCompositeOperation = 'multiply';
        for (const [dy, dw, k] of [[-2, -2, 0.5], [-1, 0, 0.8], [0, 1, 1], [1, 0, 0.9], [2, -2, 0.5]]) { const v = Math.round(255 * (1 - k0 * k)), w = Math.max(2, hw + dw); g.fillStyle = `rgb(${v},${v},${Math.round(255 * (1 - k0 * k * 0.85))})`; g.fillRect(x - w + Math.round(mv[0]), gy + dy + Math.round(mv[1]), w * 2, 1); }
        g.restore();
      }
      if (k < 1) { const w = Math.ceil(AV.W * k), h = Math.ceil(AV.H * k); if (!sl.far || sl.far.width !== w) { sl.far = new ImageData(w, h); sl.fc = document.createElement('canvas'); sl.fc.width = w; sl.fc.height = h; } shrink(sl.img, k, sl.far, w, h); const X = x - Math.round(AV.AX * k), Y = y - Math.round((AV.AY - CAT.LIFT) * k); sl.fc.getContext('2d').putImageData(sl.far, 0, 0); g.drawImage(sl.fc, X, Y); }
      else g.drawImage(sl.c, x - AV.AX, y - AV.AY + CAT.LIFT);
      if (L.face === 'sleep' && !c.lock && S.t - (c.zAt || 0) > 2.6) { c.zAt = S.t; S.particles.push({ type: 'z', x: x - 5, y: y - 14, vx: -2, vy: -6, life: 2, age: 0, c: '#fbd9b0' }); }
    }
    // for the water: a tank instead of whatever's on top, hats and coats left on the dock
    function swimwear(a) { const k = a.cfg; if (a._wet && a._wet.of === k) return a._wet.cfg; const cfg = { ...k, top: k.gender === 'f' ? 'crop' : 'tank', topColor: k.gender === 'f' ? k.accent || '#e85d8a' : k.topColor, outer: undefined, bottom: 'shorts', bottomWay: undefined, bottomColor: k.accent || (k.gender === 'f' ? '#e85d8a' : k.bottomColor), bare: 1, shoe: undefined, shoeWay: undefined, acc: { ...(k.acc || {}), hat: undefined, cap: undefined, crown: undefined, bag: undefined, phones: undefined } }; a._wet = { of: k, cfg }; return cfg; }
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
    return { frame, scene, headY, buf, headLight, keyOf: (a) => a._K };
  }

  return { create, makeRenderer, sprite, want, when, pump, SPOTS, entry, wantEntry, threaded: () => !!worker, backlog: () => queue.length + pending.size };
})();
if (typeof module !== 'undefined') module.exports = CLUB;
