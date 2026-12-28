/* FORGE Club world v5: a lodge by the lake. One open house (bunk room | bedroom | gym | kitchen) and the yard outside,
   modelled in 3D, lit (sun, sky, lamps, neon, screens, a camp fire) and rendered offline to pixel art as one continuous
   picture, six screens wide. The camera shows one screen at a time and glides between them. At runtime we blend the baked
   day/night pictures, swap in baked patches for things that change (beds, fridge, bar, belt, TV light...), draw the live
   bits (PR screen, clock, steam, dust; everything past the bank and the yard's own life is in outdoors.js) and hand back
   furniture "fronts" for depth sorting. People are lit from baked SH light probes: 3 body heights on a grid over the
   floor, so they pick up the colour, strength and direction of the light exactly where they stand.
   World x runs from -180 (the bunk room's end wall) to 900 (the pines); 0 is where the first bedroom starts. */
const WORLD = (() => {
  const D = WORLDDATA, LY0 = D.layout;
  const W = D.W, H = D.H, VW = D.VW, RW = VW, X0 = D.X0, X1 = D.X0 + D.W;
  const [CF, CCX, CCY, CY, CD] = D.cam, [, ROOM_D] = D.room, PM = CF / CD; // PM: pixels per metre at the front edge
  // ---------------------------------------------------------------- floor geometry (same camera as the offline renderer)
  const floorZ = (y) => (CF * CY) / (y - CCY) - CD;                 // screen row -> depth (m, 0 = front edge)
  const rowOf = (z) => CCY + (CF * CY) / (z + CD);                  // depth -> screen row of the floor
  // how far a sight line drifts sideways per metre of depth, by where it crosses the front plane: one vanishing point over
  // the middle rooms, straightening out past both ends
  const slope = (x0) => (x0 < -7.5 ? -(0.25 + 0.04 * (1 - Math.exp((7.5 + x0) / 1.2))) : x0 > 7.5 ? 0.25 - 0.012 * (x0 - 7.5) : x0 / 30);
  const worldX = (x, y) => { const f = (x - CCX) / PM; return f + slope(f) * floorZ(y); };     // screen -> metres
  function screenX(X, y) {
    const z = floorZ(y), c = (X * 30) / (30 + z); if (Math.abs(c) <= 7.5) return CCX + PM * c;
    if (X > 0) return CCX + (PM * (X - 0.34 * z)) / (1 - 0.012 * z);
    let a = X + 0.27 * z; for (let i = 0; i < 8; i++) if (a < -7.5) a = X - slope(a) * z; return CCX + PM * a;
  }
  const pxPerM = (y) => CF / (floorZ(y) + CD);
  // the places you can go to. `stops`: where the camera rests (the bedroom and the yard are two screens each)
  const ZONES = [{ id: 'rest', label: 'Bedroom', x0: X0, x1: VW }, { id: 'gym', label: 'Gym', x0: VW, x1: 2 * VW }, { id: 'kitchen', label: 'Kitchen', x0: 2 * VW, x1: 3 * VW }, { id: 'yard', label: 'Yard', x0: 3 * VW, x1: X1 }].map((z) => ({ ...z, stops: Array.from({ length: (z.x1 - z.x0) / VW }, (_, i) => z.x0 + i * VW) }));
  const ROOMS = ZONES.map((z) => ({ name: z.id, x0: z.x0 }));
  const zoneAt = (x, y = 170) => { const X = worldX(x, y); return X < -2.5 ? 0 : X < 2.5 ? 1 : X < 7.58 ? 2 : 3; }; // which part of the place
  const roomAt = (x, y) => (y === undefined ? Math.max(X0 / VW, Math.min(X1 / VW - 1, Math.floor(x / VW))) : zoneAt(x, y)); // (without y: which screen, -1 .. 4)
  const outside = (x, y = 170) => zoneAt(x, y) === 3;
  const LANE = Math.round(rowOf(1.72)), FLOOR_MAX = Math.round(rowOf(0.22)), CROSS = LANE;
  // ---- the end wall, and the door in it: where it stands at each row, and the rows you can walk through at
  const DOORZ = [0.78, 2.08], wall = (y) => [screenX(7.5, y), screenX(7.66, y)], DOOR = { y0: Math.round(rowOf(DOORZ[1])), y1: Math.round(rowOf(DOORZ[0])), in0: Math.round(rowOf(DOORZ[1])) + 7, in1: Math.round(rowOf(DOORZ[0])) - 6 };
  const wallX = (y) => { const [a, b] = wall(y); return (a + b) / 2; };
  // (further on the outside: the door swings out over the deck)
  const inDoorway = (x, y, m = 27, out = 48) => { const d = x - wallX(y); return y > DOOR.y0 - 6 && y < DOOR.y1 + 5 && d > -m && d < out; };
  // in the way: the wall, for somebody this wide, anywhere but at the door (and there too while the yard's locked)
  const atWall = (x, y, m = 9) => { const [a, b] = wall(y); return x > a - m && x < b + m && !(!shutOut && y >= DOOR.in0 && y <= DOOR.in1); };
  let shutOut = false; // the yard hasn't been unlocked: the house ends at that wall
  // walkable x at screen row y: from the bunk room's wall to the edge of the pines. Above the lawn there's only the dock,
  // which narrows on its way out into the lake
  const DE = LY0.dockedge, DOCK = { y0: Math.ceil(DE[DE.length - 1][0][1]) + 1, y1: 113, at: (y) => { let i = 0; while (i < DE.length - 2 && y < DE[i + 1][0][1]) i++; const [p, q] = [DE[i], DE[i + 1]], u = Math.max(0, Math.min(1, (y - p[0][1]) / (q[0][1] - p[0][1]))); return [p[0][0] + (q[0][0] - p[0][0]) * u, p[1][0] + (q[1][0] - p[1][0]) * u]; } };
  function floorX(y, margin = 0) {
    if (y < DOCK.y1) { const [a, b] = DOCK.at(y), k = scaleAt(y); return shutOut ? [0, -1] : [a + margin * 0.3 * k, b - margin * 0.3 * k]; }
    return [screenX(-12.5 + 0.3, y) + margin, (shutOut ? wall(y)[0] - 2 : screenX(17.55, y)) - margin];
  }
  // how big somebody looks, by the row they're standing at: one size in the house and the yard, then smaller and smaller
  // out along the dock and into the lake
  const scaleAt = (y) => (y >= 104 ? 1 : Math.max(0.3, (y - 50) / 54));

  // ---------------------------------------------------------------- stations & places
  const ST = LY0.stations, P = (a, extra) => ({ x: a[0], y: a[1], ...extra });
  const frontOf = (g) => D.fronts.find((f) => f.group === g);
  const LAYOUT = {
    squat: P(ST.squat, { pose: 'squat', label: 'Squats' }), curl: P(ST.curl, { pose: 'curl', label: 'Curls' }),
    mirror: P(ST.mirror, { pose: 'flex', label: 'Mirror check' }), tread: P(ST.tread, { pose: 'run', label: 'Treadmill' }),
    fridge: P(ST.fridge), counter: [P(ST.counter0), P(ST.counter1)], couch: [P(ST.couch0, { probe: 'couch0' }), P(ST.couch1, { probe: 'couch1' })].map((q) => ({ ...q, y: q.y + 2 })), // (feet on the floor, right in front of it)
    // the couch from the front: whoever's at it (sitting, or just getting there) is in front of its cushions, never in them
    sofa: (() => { const f = frontOf('couch'); return { x0: f.x, x1: f.x + f.w, y0: ST.couch0[1] - 6, row: f.sortY }; })(),
    // 0, 1: the beds. 2..5: the bunks (first one low, up; second one low, up). 6..8: the sleeping bags in the tent
    beds: [
      ...LY0.beds.map((b, i) => ({ b, k: 'bed' + i, base: 'bed' + i + ':base', occ: `bed${i}occ:occ${i}`, patch: `bed${i}occ`, probe: 'bed' + i, lit: 'bedfoot' + i })),
      ...LY0.bunks.map((b, i) => ({ b, k: 'bk' + i, base: `bk${i}:base`, occ: `bk${i}occ:bk${i}`, patch: `bk${i}occ`, probe: 'bunk' + i, up: i % 2 === 1, lift: i % 2 ? 4 : 4, sy: LANE, sx: i % 2 ? LY0.stations.ladder[0] : b.foot[0], name: i % 2 ? 'a top bunk' : 'a bunk' })),
      ...LY0.tentbeds.map((b, i) => ({ b, k: 'tb' + i, base: `tb${i}:base`, occ: `tb${i}occ:tb${i}`, patch: `tb${i}occ`, probe: 'tent' + i, tent: true, sx: b.foot[0], sy: LY0.stations.tentin[1], name: 'the tent' })),
    ].map((q) => ({ ...q, x: Math.round(q.b.head[0]), headY: Math.round(q.b.head[1]) - 19 - (q.lift || 0), bubbleY: Math.round(q.b.head[1]) - 15 - (q.lift || 0), sortY: frontOf(q.k).sortY - (q.up ? 0.02 : 0.1), sx: q.sx === undefined ? Math.round(q.b.head[0]) : Math.round(q.sx), sy: q.sy === undefined ? LANE : Math.round(q.sy) })),
    ladder: { x: Math.round(LY0.stations.ladder[0]), y: Math.round(LY0.stations.ladder[1]), top: LY0.bunks[1].top },
    bag: { x: Math.round(LY0.bag.head[0]), y: ST.bag[1], headY: Math.round(LY0.bag.head[1]) - 19, sortY: frontOf('bag').sortY - 0.1, probe: 'bag' },
    // Marcus's futon in the gym: rolled up by the rack by day, rolled out over the yoga mat at night
    mat: { x: Math.round(LY0.mbed.head[0]), y: ST.mbed[1], headY: Math.round(LY0.mbed.head[1]) - 19, sortY: frontOf('mbed').sortY - 0.1, standY: 197, probe: 'mbed' },
    // what the floor beds cover while they're out (nobody walks across them)
    beddings: { bag: [66, 126, 112, 186], mat: [186, 138, 242, 194] },
    // Kitkat: his window seat, the foot of each bed, the couch cushions (where he's drawn on them), his bowls
    catseat: LY0.catseat, bedfoot: LY0.bedfoot, couchtop: LY0.couchtop, bowl: P(ST.bowl), bowlW: P(ST.bowlW),
    // the living room table: solid (nobody walks over it), with a top he can get up on and a mug he can't leave alone
    table: { top: LY0.tabletop, x0: LY0.tablebox[2][0], x1: LY0.tablebox[1][0], y0: LY0.tablebox[2][1], y1: LY0.tablebox[0][1], sortY: frontOf('ctable').sortY, probe: 'ctable', mug: LY0.mugat },
    // the jump box: solid, with a top to land on
    box: { x: LY0.plyotop[0], topY: LY0.plyotop[1], x0: LY0.plyobox[2][0], x1: LY0.plyobox[1][0], y0: LY0.plyobox[2][1], y1: LY0.plyobox[0][1], sortY: frontOf('plyo').sortY, probe: 'plyo' },
    // everything on the floor that isn't floor: [x0, y0, x1, y1, how much room to leave at the sides, in front]. The
    // beds that come out at night and Marcus's rolled up futon change places, so they're named
    solids: {
      fixed: [[22, 0, 60, 153], [68, 0, 137, 111], [80, 0, 126, 120], [130, 0, 167, 153], [184, 0, 196, 113], [196, 0, 236, 124], [230, 0, 240, 149.3, 5, 2], [240, 0, 296, 112], [245, 0, 261, 122, 4, 2], [292, 0, 304, 136.3, 5, 2], [299, 0, 333, 119.5], [313, 133, 321, 148.3, 5, 1.5], [342, 0, 354, 113], [364, 0, 392, 119], [391, 0, 458, 116], [401, 135, 420, 143.5, 5, 1.5], [454, 0, 509, 118.5], [508, 0, 526, 142.5],
        // the bunk room and the yard: the box round each thing's own footprint
        ...['bunkA', 'ladder', 'bunkB', 'dresser', 'rail', 'bankL', 'bankR', 'tent', 'bush4'].map((k) => { const q = LY0.solidbox[k]; return [q[0], 0, q[2], q[3]]; }),
        ...['bean', 'figL'].map((k) => [...LY0.solidbox[k], 5, 2, 1])], // (the 1: too big for the cat to go under)
      // these are only there once somebody's bought them
      bought: Object.fromEntries(Object.entries({ arcade: ['arcade'], grill: ['grill', 'cooler'], tub: ['tub'], hoop: ['hoop'], fire: ['fire', 'benchL', 'benchR', 'benchB'], scope: ['scope'], rods: ['rods'] }).map(([id, L]) => [id, L.map((k) => { const q = LY0.solidbox[k]; return ['arcade', 'grill', 'tub'].includes(k) ? [q[0], 0, q[2], q[3]] : [...q, 5, 2, ...(['scope', 'benchL', 'benchR', 'benchB'].includes(k) ? [] : [1])]; })])),
      box: [LY0.plyobox[2][0], LY0.plyobox[2][1], LY0.plyobox[1][0], LY0.plyobox[0][1]], table: [LY0.tablebox[2][0], LY0.tablebox[2][1], LY0.tablebox[1][0], LY0.tablebox[0][1]],
      roll: [190, 0, 214, 149], bag: [66, 126, 112, 186], mat: [186, 138, 242, 194],
    },
    night: 0, LANE, DOCK,
    out: Object.fromEntries(['grill', 'grill2', 'scope', 'tubin', 'tub0', 'tub1', 'hoop', 'fireL', 'fireR', 'fireB0', 'fireB1', 'dock0', 'dock1', 'dockin', 'startline', 'finish', 'planter', 'planter2', 'cooler', 'tentin', 'rods', 'mat'].map((k) => [k, P(ST[k])])),
    // two at the end of the dock, side by side
    dockseats: [-1, 1].map((d) => { const y = DOCK.y0 + 3, [p, q] = DOCK.at(y); return { x: Math.round((p + q) / 2 + d * 7), y }; }),
    arcade: P(ST.arcade), dresser: P(ST.dresser), bean: P(ST.bean, { probe: 'bean' }), port: P(ST.port),
    DOOR, fireat: LY0.fireat, grillat: LY0.grillat, tubat: LY0.tubat, rimat: LY0.rimat, dockend: LY0.dockend, screen: LY0.arcade, record: LY0.record,
  };

  // ---------------------------------------------------------------- images
  const IM = {}, KEYS = Object.keys(D.img); let ready = 0; const want = KEYS.length + 1;
  const onReady = [];
  function load(k, b64) { if (typeof Image === 'undefined') return; const im = new Image(); im.onload = () => { ready++; if (ready === want) init(); }; im.src = 'data:image/png;base64,' + b64; IM[k] = im; }
  KEYS.forEach((k) => load(k, D.img[k])); load('champs', CHAMPS.img);
  let winMask = null, probe = null;
  const PRB = D.probe, PG = { gw: PRB.gw, gh: PRB.gh, NH: PRB.NH, PS: PRB.PS, gx0: PRB.gx0, gy0: PRB.gy0 };
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const bits = (im) => { const c = cv(im.width, im.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height); };
  function init() {
    const c = cv(W, H); const g = c.getContext('2d');
    g.drawImage(IM.win, 0, 0); const id = g.getImageData(0, 0, W, H);
    for (let i = 0; i < W * H; i++) { id.data[i * 4 + 3] = id.data[i * 4]; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255; }
    g.putImageData(id, 0, 0); winMask = c;
    for (const k of ['h_day', 'h_night', 'y_day', 'y_night', 'ah_day', 'ah_night', 'ay_day', 'ay_night', 'depth', 'idepth']) RAW[k] = bits(IM[k]);
    furnish();
    const pc = document.createElement('canvas'); pc.width = IM.probes.width; pc.height = IM.probes.height;
    const px = pc.getContext('2d'); px.drawImage(IM.probes, 0, 0);
    decodeProbes(px.getImageData(0, 0, pc.width, pc.height).data, pc.width);
    onReady.forEach((f) => f());
  }
  // ---------------------------------------------------------------- the house and the yard, with what's been bought in them
  // The pictures come as an empty house, an empty yard, and every bought thing as the pixels it changes: itself, its
  // shadow and its light. Here they're put together: things over the ground, shadows and light multiplied into it.
  // DEPTH: how near each pixel is, as the row of floor under it (0 ground, 1 the view): nobody's drawn over what's in front of them
  const RAW = {}, PIC = {}, DEPTH = new Uint8Array(W * H), CUT = {}, ITEMS = D.items, ITEM = Object.fromEntries(ITEMS.map((q) => { q.main = q.id === 'grill' ? [q.box[0], q.box[1], 36, q.box[3]] : q.box; return [q.id, q]; })) /* (main: the thing itself; the grill's cooler sits off by the tent) */, LIT = { fire: 1, tub: 1, arcade: 1 };
  let HAVE = new Set(ITEMS.map((q) => q.id)), version = 0, ground = null, yardMask = null;
  const GLASS_DAY = [214, 234, 244, 78], GLASS_NIGHT = [120, 150, 205, 66];
  function furnish() {
    if (!RAW.depth) return;
    for (let i = 0; i < W * H; i++) DEPTH[i] = RAW.depth.data[i * 4];
    for (const kind of ['h', 'y']) {
      const bx = D.base[kind][0], src = RAW[kind + '_day'], w = src.width, n = w * H, mineOf = new Uint8Array(n), L0 = ITEMS.filter((q) => q.s === kind && HAVE.has(q.id));
      // who each pixel belongs to: the nearest thing there
      L0.forEach((q, i) => { const [ax, ay] = D.dpos[q.id], dw = RAW.idepth.width; for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const d = RAW.idepth.data[((ay + y) * dw + ax + x) * 4]; if (!d) continue; const p = (q.y + y) * w + q.x - bx + x, P = (q.y + y) * W + q.x - X0 + x; if (mineOf[p] && DEPTH[P] > d) continue; mineOf[p] = i + 1; DEPTH[P] = d === 2 ? 0 : d; } });
      for (const nm of ['day', 'night']) {
        const E = RAW[`${kind}_${nm}`].data, A = RAW[`a${kind}_${nm}`], pos = atlas[kind][nm], out = new ImageData(new Uint8ClampedArray(E), w, H), o = out.data, light = new Float32Array(n * 3).fill(1), hi = kind === 'y' && nm === 'night' && HAVE.has('fire') ? [new ImageData(w, H), new ImageData(w, H)] : null;
        L0.forEach((q, i) => {
          const a = pos['item:' + q.id]; if (!a) return;
          // how much a thing that glows lights up whatever else is standing there: from the ground round it, smoothed out
          const CS = 12, cw = Math.ceil(q.w / CS) + 1, ch = Math.ceil(q.h / CS) + 1, sum = new Float32Array(cw * ch * 4), glow = nm === 'night' && LIT[q.id];
          if (glow) { for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const s4 = ((a[1] + y) * A.width + a[0] + x) * 4, p = (q.y + y) * w + q.x - bx + x; if (mineOf[p] === i + 1 || !E[p * 4 + 3]) continue; const c4 = (Math.round(y / CS) * cw + Math.round(x / CS)) * 4; for (let c = 0; c < 3; c++) sum[c4 + c] += A.data[s4 + 3] ? Math.min(2.4, (A.data[s4 + c] + 10) / (E[p * 4 + c] + 10)) : 1; sum[c4 + 3]++; } for (let k = 0; k < cw * ch; k++) for (let c = 0; c < 3; c++) sum[k * 4 + c] = sum[k * 4 + 3] ? sum[k * 4 + c] / sum[k * 4 + 3] : 1; }
          const near = (x, y, c) => { const gx = x / CS, gy = y / CS, ix = Math.min(cw - 2, gx | 0), iy = Math.min(ch - 2, gy | 0), fx = gx - ix, fy = gy - iy, o4 = (iy * cw + ix) * 4 + c; return (sum[o4] * (1 - fx) + sum[o4 + 4] * fx) * (1 - fy) + (sum[o4 + cw * 4] * (1 - fx) + sum[o4 + cw * 4 + 4] * fx) * fy; };
          for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) {
            const s4 = ((a[1] + y) * A.width + a[0] + x) * 4; const p = (q.y + y) * w + q.x - bx + x, p4 = p * 4; if (mineOf[p] && mineOf[p] !== i + 1) { if (glow) for (let c = 0; c < 3; c++) light[p * 3 + c] *= Math.max(1, Math.min(1.9, near(x, y, c))); continue; } if (!A.data[s4 + 3]) continue;
            if (mineOf[p] === i + 1) { o[p4] = A.data[s4]; o[p4 + 1] = A.data[s4 + 1]; o[p4 + 2] = A.data[s4 + 2]; o[p4 + 3] = 255; }
            else if (E[p4 + 3]) for (let c = 0; c < 3; c++) { const r = (A.data[s4 + c] + 4) / (E[p4 + c] + 4); light[p * 3 + c] *= Math.max(0.3, Math.min(3.2, r)); }
          }
        });
        for (let p = 0; p < n; p++) { const l = p * 3; if (light[l] !== 1 || light[l + 1] !== 1 || light[l + 2] !== 1) { const p4 = p * 4; o[p4] = (o[p4] + 4) * light[l] - 4; o[p4 + 1] = (o[p4 + 1] + 4) * light[l + 1] - 4; o[p4 + 2] = (o[p4 + 2] + 4) * light[l + 2] - 4; } }
        const put = (key, im) => { const c = PIC[key] && PIC[key].width === im.width && PIC[key].height === im.height ? PIC[key] : (PIC[key] = cv(im.width, im.height)); c.getContext('2d').putImageData(im, 0, 0); };
        // the camp fire breathing: the same picture a little brighter and a little darker where its light falls
        if (hi) { const q = ITEM.fire, a = pos['item:fire'], h2 = ['firehi', 'firelo'].map((k) => pos['item:' + k]); for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const s0 = ((a[1] + y) * A.width + a[0] + x) * 4; if (!A.data[s0 + 3]) continue; const p4 = ((q.y + y) * w + q.x - bx + x) * 4; if (!o[p4 + 3]) continue; h2.forEach((b, k) => { const s1 = ((b[1] + y) * A.width + b[0] + x) * 4, t = hi[k].data; if (!A.data[s1 + 3]) return; const own = mineOf[p4 / 4], other = own && L0[own - 1].id !== 'fire'; for (let c = 0; c < 3; c++) t[p4 + c] = (o[p4 + c] + 4) * (other ? (k ? 0.93 : 1.06) : (A.data[s1 + c] + 4) / (A.data[s0 + c] + 4)) - 4; t[p4 + 3] = 255; }); } put('firehi', hi[0]); put('firelo', hi[1]); }
        // the loose pieces (beds, doors, whatever moves) in the same light; the ones that are part of the picture, exactly as they are in it
        const B = new ImageData(new Uint8ClampedArray(A.data), A.width, A.height), b = B.data, gl = nm === 'day' ? GLASS_DAY : GLASS_NIGHT;
        const redo = (key, x0, y0, same) => { const a = pos[key]; if (!a) return; for (let y = 0; y < a[3]; y++) for (let x = 0; x < a[2]; x++) { const s4 = ((a[1] + y) * A.width + a[0] + x) * 4; if (!b[s4 + 3]) continue; const p = (y0 + y) * w + x0 - bx + x, p4 = p * 4; if (same) { b[s4] = o[p4]; b[s4 + 1] = o[p4 + 1]; b[s4 + 2] = o[p4 + 2]; } else for (let c = 0; c < 3; c++) b[s4 + c] = (b[s4 + c] + 4) * light[p * 3 + c] - 4; } };
        for (const f of D.fronts) if (f.s === kind) { if (f.group === 'door') { const a = pos[f.key]; for (let y = 0; y < a[3]; y++) for (let x = 0; x < a[2]; x++) { const s4 = ((a[1] + y) * A.width + a[0] + x) * 4; if (b[s4 + 3] && b[s4] > 250 && b[s4 + 1] < 5 && b[s4 + 2] > 250) { b[s4] = gl[0]; b[s4 + 1] = gl[1]; b[s4 + 2] = gl[2]; b[s4 + 3] = (x * 2 + y) % 23 < 3 ? gl[3] * 2 : gl[3]; } } } else redo(f.key, f.x, f.y, f.variant === 'base' && !f.key.startsWith('mug')); }
        for (const q of D.patches) if (q.s === kind) redo(q.key, q.x, q.y, false);
        put(`${kind}_${nm}`, out); put(`a${kind}_${nm}`, B);
        // each thing on its own, for dropping it in and for the shop
        for (const q of ITEMS) if (q.s === kind && !CUT[q.id + nm]) { const a = pos['item:' + q.id], [ix, iy] = D.dpos[q.id], bb = q.box, c = cv(bb[2], bb[3]), g = c.getContext('2d'), im = g.createImageData(bb[2], bb[3]); for (let y = 0; y < bb[3]; y++) for (let x = 0; x < bb[2]; x++) { const lx = bb[0] - q.x + x, ly = bb[1] - q.y + y, s4 = ((a[1] + ly) * A.width + a[0] + lx) * 4, d = RAW.idepth.data[((iy + ly) * RAW.idepth.width + ix + lx) * 4], t = (y * bb[2] + x) * 4; if (d && A.data[s4 + 3]) { im.data[t] = A.data[s4]; im.data[t + 1] = A.data[s4 + 1]; im.data[t + 2] = A.data[s4 + 2]; im.data[t + 3] = 255; } } g.putImageData(im, 0, 0); CUT[q.id + nm] = c; }
      }
    }
    // where shadows can land, and what's yard (for keeping it dark until it's yours)
    const G = ground || (ground = cv(W, H)), gg = G.getContext('2d'), gi = gg.createImageData(W, H), hb = RAW.h_day, yb = RAW.y_day; for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; if (!DEPTH[i] && ((x < hb.width && hb.data[(y * hb.width + x) * 4 + 3]) || (x >= D.base.y[0] - X0 && yb.data[(y * yb.width + x - D.base.y[0] + X0) * 4 + 3]))) gi.data[i * 4 + 3] = 255; } gg.putImageData(gi, 0, 0);
    if (!yardMask) { yardMask = cv(W, H); const g = yardMask.getContext('2d'), m = g.createImageData(W, H), wn = winMask.getContext('2d').getImageData(0, 0, W, H).data; for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; if (x + X0 >= 498 && (wn[i * 4 + 3] > 127 || (x >= D.base.y[0] - X0 && yb.data[(y * yb.width + x - D.base.y[0] + X0) * 4 + 3])) && !(x < hb.width && hb.data[(y * hb.width + x) * 4 + 3])) m.data[i * 4 + 3] = 255; } g.putImageData(m, 0, 0); }
    if (typeof OUTDOORS !== 'undefined') OUTDOORS.rest();
  }
  // what the squad has: 'yard', and the things in it (and in the house)
  function setHave(set) { const L = new Set([...set].filter((k) => ITEM[k])), same = L.size === HAVE.size && [...L].every((k) => HAVE.has(k)), out = !set.has('yard'); if (same && out === shutOut) return false; shutOut = out; HAVE = L; version++; if (!same) furnish(); return true; }

  // probe layers -> Float32 [gy][gx][k][15] (A rgb, Bx rgb, By rgb, Bz rgb, hard-light xyz), exposure already folded in
  function decodeProbes(pd, pw) {
    const { gw, gh, NH } = PG; probe = {};
    PRB.layers.forEach((name, li) => {
      const [amax, bmax] = PRB.scales[name], a = new Float32Array(gw * gh * NH * 15);
      for (let k = 0; k < NH; k++) for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
        const row = li * gh * NH + k * gh + gy, o = ((gy * gw + gx) * NH + k) * 15;
        for (let t = 0; t < 5; t++) for (let ch = 0; ch < 3; ch++) {
          const v = pd[(row * pw + t * gw + gx) * 4 + ch];
          a[o + t * 3 + ch] = t === 0 ? (v / 255) ** 2 * amax : Math.sign(v - 128) * ((Math.abs(v - 128) / 127) ** 2) * bmax;
        }
      }
      probe[name] = a;
    });
  }
  const isReady = () => !!probe;

  // ---------------------------------------------------------------- light on people
  // returns 45 floats: for each body height (0.25, 0.85, 1.45 m) the SH-L1 irradiance A(rgb) + B(3x rgb) + the hard-light vector
  const LIGHT = new Float32Array(45);
  function sample(name, x, y, out, w) {
    const a = probe[name]; if (!a || !w) return;
    const { gw, gh, NH, PS, gx0, gy0 } = PG;
    const gx = Math.max(0, Math.min(gw - 1.001, (x - gx0) / PS)), gy = Math.max(0, Math.min(gh - 1.001, (y - gy0) / PS));
    const x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
    const w00 = (1 - fx) * (1 - fy) * w, w10 = fx * (1 - fy) * w, w01 = (1 - fx) * fy * w, w11 = fx * fy * w;
    const o00 = (y0 * gw + x0) * NH * 15, o10 = o00 + NH * 15, o01 = o00 + gw * NH * 15, o11 = o01 + NH * 15;
    for (let i = 0; i < NH * 15; i++) out[i] += a[o00 + i] * w00 + a[o10 + i] * w10 + a[o01 + i] * w01 + a[o11 + i] * w11;
  }
  function samplePoint(pname, out, layer, w) {
    const pts = PRB.pts[pname] && PRB.pts[pname][layer]; if (!pts || !w) return;
    for (let k = 0; k < 3; k++) { const p = pts[Math.min(pts.length - 1, k)]; for (let i = 0; i < 15; i++) out[k * 15 + i] += p[i] * w; }
  }
  // st: { nt, tv, tvK, fridgeOpen }; at: optional named probe point (beds, bag, couch seats)
  function light(x, y, st, at) {
    LIGHT.fill(0); if (!probe) return null;
    const nt = st.nt || 0, f = at ? (L, w) => samplePoint(at, LIGHT, L, w) : (L, w) => sample(L, x, y, LIGHT, w);
    f('day', 1 - nt); f('night', nt);
    if (st.tv && nt > 0) f('tv', nt * (st.tvK || 1));
    if (nt > 0 && HAVE.has('fire') && (st.fireK || 0) > 0 && (at || x > 540)) f('fire', nt * st.fireK);
    if (nt > 0 && HAVE.has('tub') && (at || x > 540)) f('tub', nt);
    if (nt > 0 && HAVE.has('arcade') && (at || x < 60)) f('arc', nt);
    if (st.fridgeOpen) { f('fridgeDay', 1 - nt); f('fridgeNight', nt); }
    return LIGHT;
  }
  // average light colour around a point (for bubbles and other overlays): A at head height, 0..~1.5
  function ambient(x, y, st) { const L = light(x, y, st); if (!L) return [1, 1, 1]; return [L[30] * 1.6, L[31] * 1.6, L[32] * 1.6]; }

  const sstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // golden hour / sunset / twilight: wash the whole picture (room and people) in the light of the sky: warm gold
  // while the sun is low, a rosy cast as it goes, then the blue-violet of the evening as the lamps come on
  const bump = (v, a, p, b) => (v <= a || v >= b ? 0 : v < p ? sstep(a, p, v) : 1 - sstep(p, b, v));
  const WASH = [
    // [weight(tw), mode, colour, strength]
    [(tw) => bump(tw, 0.0, 0.24, 0.5), 'soft-light', '#ff9636', 0.6],
    [(tw) => bump(tw, 0.08, 0.26, 0.48), 'multiply', '#ffd9a8', 0.22],
    [(tw) => bump(tw, 0.3, 0.47, 0.68), 'soft-light', '#ff6c9c', 0.38],
    [(tw) => bump(tw, 0.3, 0.5, 0.72), 'multiply', '#f4a8c4', 0.3],
    [(tw) => bump(tw, 0.5, 0.7, 0.97), 'multiply', '#8070ff', 0.26],
  ];
  function grade(g, tw, lightsOut = 0) {
    if (tw <= 0.005 || tw >= 0.995) return;
    g.save();
    for (const [wf, mode, c, k] of WASH) {
      const a = wf(tw) * k * (1 - lightsOut);
      if (a < 0.01) continue;
      g.globalCompositeOperation = mode; g.globalAlpha = a; g.fillStyle = c; g.fillRect(X0, 0, W, H);
    }
    g.restore();
  }

  // ---------------------------------------------------------------- base, patches, fronts
  const atlas = D.atlas;
  const PATCH = Object.fromEntries(D.patches.map((p) => [p.key, p])), FRONT = Object.fromEntries(D.fronts.map((f) => [f.key, f]));
  let V0 = X0, V1 = X1; // the stretch being drawn: whatever's off it is skipped
  // draw something small standing at floor row `row`, without covering whatever's nearer than that
  let mc = null, mx = null;
  function masked(g, row, x, y, w, h, draw, tol = 1.5) {
    if (!mc) { mc = cv(96, 96); mx = mc.getContext('2d', { willReadFrequently: true }); } if (mc.width < w || mc.height < h) { mc.width = Math.max(mc.width, w); mc.height = Math.max(mc.height, h); }
    mx.setTransform(1, 0, 0, 1, 0, 0); mx.globalAlpha = 1; mx.clearRect(0, 0, w, h); mx.save(); mx.translate(-x, -y); draw(mx); mx.restore();
    const im = mx.getImageData(0, 0, w, h), d = im.data; let hid = false; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = x + i - X0, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H || !d[(j * w + i) * 4 + 3]) continue; if (DEPTH[Y * W + X] > row + tol) { d[(j * w + i) * 4 + 3] = 0; hid = true; } }
    if (hid) mx.putImageData(im, 0, 0); g.drawImage(mc, 0, 0, w, h, x, y, w, h);
  }
  const hides = (x, y, row, tol = 1.5) => { const X = Math.round(x) - X0, Y = Math.round(y); return X >= 0 && Y >= 0 && X < W && Y < H && DEPTH[Y * W + X] > row + tol; };
  const inView = (x, w) => x < V1 && x + w > V0;
  function drawPatch(g, key, nt, alpha = 1) { const p = PATCH[key]; if (p && inView(p.x, p.w)) blit2(g, p.key, p.x, p.y, nt, alpha, p.s); }
  function blit2(g, key, x, y, nt, alpha, s = 'h') {
    const a = atlas[s].day[key], b = atlas[s].night[key];
    if (nt < 1 && a) { g.globalAlpha = alpha; g.drawImage(PIC['a' + s + '_day'], a[0], a[1], a[2], a[3], x, y, a[2], a[3]); }
    if (nt > 0 && b) { g.globalAlpha = alpha * (nt < 1 && a ? nt : 1); g.drawImage(PIC['a' + s + '_night'], b[0], b[1], b[2], b[3], x, y, b[2], b[3]); }
    g.globalAlpha = 1;
  }
  // s: { t, nt, beds:[bool x9], bag / mat (the floor beds: 0 rolled up, 1 half out, 2 made up, 3 someone's in it), squatting, treadmill, fridgeOpen, tv, tvK, prs, prFlash, training, race, view: [x0, x1] }
  function drawBase(g, s) {
    [V0, V1] = s.view || [X0, X1];
    g.fillStyle = '#0d0f14'; g.fillRect(V0, 0, V1 - V0, H);
    if (!isReady()) return;
    const nt = s.nt;
    OUTDOORS.view(g, s, V0, V1);
    for (const k of ['h', 'y']) {
      const bx = D.base[k][0], im = PIC[k + '_day']; if (!inView(bx, im.width)) continue;
      if (nt < 1) g.drawImage(im, bx, 0);
      if (nt > 0) { g.globalAlpha = nt; g.drawImage(PIC[k + '_night'], bx, 0); g.globalAlpha = 1; }
    }
    // changes to the light first (each repaints a good part of the room), then the things that move on top of them
    if (nt > 0.3 && (Math.sin(s.t / 1.3) > 0.985 || (Math.sin(s.t * 10.3) > 0.96 && Math.sin(s.t / 2.1) > 0.6))) drawPatch(g, 'neonoff', 1, nt);
    if (s.fridgeOpen) { drawPatch(g, 'fo', nt); if (s.tv && nt > 0) drawPatch(g, 'fotv', 1, nt * (s.tvK || 1)); }
    else if (s.tv && nt > 0) drawPatch(g, 'tv', 1, nt * (s.tvK || 1));
    // the camp fire: its light breathes over the lawn
    if (nt > 0.05 && s.fireK && HAVE.has('fire') && V1 > 500) { const k = s.fireK - 1; g.globalAlpha = nt * Math.min(1, Math.abs(k) / 0.25); g.drawImage(PIC[k > 0 ? 'firehi' : 'firelo'], D.base.y[0], 0); g.globalAlpha = 1; }
    s.beds.forEach((occ, i) => { if (occ) drawPatch(g, LAYOUT.beds[i].patch, nt); });
    if (s.bag) drawPatch(g, 'bag' + s.bag, nt);
    if (s.mat) drawPatch(g, 'mbed' + s.mat, nt);
    if (s.boxClear) drawPatch(g, 'plyo1', nt);
    if (s.squatting) drawPatch(g, 'unracked', nt);
    if (s.treadmill) { const f = Math.floor(s.t * 14) % 3; if (f) drawPatch(g, 'belt' + f, nt); }
    if (inView(180, 180)) { board(g, s); kitShelf(g, s); }
    if (LY0.clock && inView(360, 180)) for (const [cx, cy] of LY0.clock) {
      const hr = ((s.hour || 0) % 12 + (s.minute || 0) / 60) / 12 * Math.PI * 2, mn = (s.minute || 0) / 60 * Math.PI * 2;
      const hand = (a, len, c) => { g.fillStyle = c; for (let i = 1; i <= len; i++) g.fillRect(Math.round(cx + Math.sin(a) * i), Math.round(cy - Math.cos(a) * i), 1, 1); };
      hand(mn, 4, nt > 0.5 ? '#6b7280' : '#3a3530'); hand(hr, 3, nt > 0.5 ? '#4b5563' : '#1f1b17');
      g.fillStyle = '#c0392b'; g.fillRect(Math.round(cx), Math.round(cy), 1, 1);
    }
    OUTDOORS.room(g, s, V0, V1);
    if (s.lock > 0 && V1 > 498) lockedYard(g, s);
  }
  // the yard before it's yours: the colour gone, and darker the further you look. lock: 1 locked .. 0 open (the colour
  // comes back from the door outward)
  let greyC = null, darkC = null;
  function lockedYard(g, s) {
    if (!greyC) {
      greyC = cv(W, H); let c = greyC.getContext('2d'); c.drawImage(yardMask, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#808080'; c.fillRect(0, 0, W, H);
      darkC = cv(W, H); c = darkC.getContext('2d'); c.drawImage(yardMask, 0, 0); c.globalCompositeOperation = 'source-in'; const q = c.createLinearGradient(500 - X0, 0, 770 - X0, 0); [[0, 0.3], [0.16, 0.36], [0.45, 0.66], [0.75, 0.93], [1, 1]].forEach(([u, a]) => q.addColorStop(u, `rgba(6,7,12,${a})`)); c.fillStyle = q; c.fillRect(0, 0, W, H);
    }
    const x0 = Math.max(V0, 498, Math.round(498 + (1 - s.lock) * 410)); if (x0 >= V1) return; g.save();
    if (s.lock < 1) { g.beginPath(); for (let y = 0; y < H; y += 3) { const e = x0 + Math.round(Math.sin(y * 0.21 + s.t * 9) * 5 + Math.sin(y * 0.63) * 4); g.rect(e, y, V1 - e + 20, 3); } g.clip(); }
    const w = V1 - x0; g.globalCompositeOperation = 'saturation'; g.globalAlpha = 0.94; g.drawImage(greyC, x0 - X0 - 12, 0, w + 12, H, x0 - 12, 0, w + 12, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(darkC, x0 - X0 - 12, 0, w + 12, H, x0 - 12, 0, w + 12, H); g.restore();
  }
  // furniture that can stand in front of people: [{ y, draw(g) }]
  function fronts(s) {
    if (!isReady()) return [];
    const out = [], nt = s.nt;
    const add = (key, dy = 0) => { const f = FRONT[key]; if (!f || !inView(f.x, f.w)) return; out.push({ y: f.sortY + dy, draw: (g) => blit2(g, key, f.x, f.y, nt, 1, f.s) }); };
    s.beds.forEach((occ, i) => (i > 5 && s.lock >= 1) || add(occ ? LAYOUT.beds[i].occ : LAYOUT.beds[i].base, i > 1 && i < 6 && i % 2 ? 0.05 : 0));
    if (s.bag === 3) add('bag:bag3');
    if (s.mat === 3) add('mbed:mbed3');
    // the things on the gym floor only need drawing again when somebody's behind them (they're in the picture already)
    const kit = (key) => { const f = FRONT[key]; if (!f || !s.behind) return; if (s.behind.some(([x, y]) => y < f.sortY && y > f.sortY - 40 && x > f.x - 24 && x < f.x + f.w + 24)) add(key); };
    for (const k of ['bean', 'ladder']) kit(k + ':base');
    kit(s.boxClear ? 'plyo:plyo1' : s.fridgeOpen ? 'plyo:fo' : 'plyo:base'); kit('medball:base'); kit('roller:base'); if (!s.mat) kit('mbedroll:base'); if (!s.mat) kit('lantern:base');
    add('figL:base'); add('rackfront:base'); add('rail:base'); add(`door:door${Math.max(0, Math.min(3, Math.round((s.door || 0) * 3)))}`);
    const cf = FRONT['couch:base'], ck = inView(360, 180);
    if (cf && ck) out.push({ y: cf.sortY, draw: (g) => { blit2(g, cf.key, cf.x, cf.y, nt, 1); if (s.tv && nt > 0) blit2(g, 'couch:tv', cf.x, cf.y, 1, nt * (s.tvK || 1)); } });
    if (s.fridgeOpen) add('fdoor:fo');
    // the living room table stands in front of whoever's between it and the couch
    const ct = FRONT['ctable:base'];
    if (ct && ck) out.push({ y: ct.sortY, draw: (g) => { blit2(g, ct.key, ct.x, ct.y, nt, 1); if (s.tv && nt > 0) blit2(g, 'ctable:tv', ct.x, ct.y, 1, nt * (s.tvK || 1)); } });
    if (s.mug) {
      const mp = PATCH.mug, m = s.mug;
      if (m.at === 'table') out.push({ y: ct.sortY + 0.1, draw: (g) => blit2(g, 'mug', mp.x, mp.y, nt, 1) });
      else if (m.at !== 'gone') out.push({ y: m.y + 0.2, draw: (g) => { const [, , w, h] = atlas.h.day['mug:mug']; g.save(); g.translate(Math.round(m.x), Math.round(m.y - (m.z || 0)) - Math.floor(h / 2)); g.rotate((Math.round((m.r || 0) / 90) * Math.PI) / 2); blit2(g, 'mug:mug', -Math.floor(w / 2), -Math.floor(h / 2), nt, 1); g.restore(); } });
    }
    OUTDOORS.fronts(out, s, V0, V1, { blit2, FRONT });
    return out;
  }

  // ---------------------------------------------------------------- the gym's PR screen
  function board(g, s) {
    const b = LY0.board; if (!b) return; const [x, y, w, h] = b;
    const T = FONT3, nt = s.nt;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    const glowA = 0.55 + nt * 0.45;
    g.fillStyle = 'rgba(6,12,30,0.86)'; g.fillRect(x, y, w, h);
    const prs = s.prs || [], race = s.race || [], pp = Math.max(1, Math.ceil(Math.min(prs.length, 12) / 4)), rn = race.length > 5 ? 6 : 5, rp = s.race ? Math.max(1, Math.ceil(race.length / rn)) : 0, won = (s.champ && s.champ.names) || [], cp = won.length ? 1 : 0, all = pp + cp + rp, page = Math.floor(s.t / (all > 2 ? 5 : 7)) % all, cxm = (t) => x + Math.round((w - T.width(t)) / 2);
    if (s.prFlash && s.now - s.prFlash.t < 3.2) {
      const on = Math.floor(s.now * 5) % 2;
      T.draw(g, 'NEW PR!', cxm('NEW PR!'), y + 8, on ? '#fde047' : '#f59e0b');
      const nm = String(s.prFlash.name).slice(0, 7); T.draw(g, nm, cxm(nm), y + 17, '#e2e8f0');
      const v = String(s.prFlash.v); T.draw(g, v, cxm(v), y + 25, '#7dd3fc');
    } else if (page < pp) {
      const hdr = s.training ? s.timer : 'PR BOARD';
      T.draw(g, hdr, cxm(hdr), y + 2, s.training ? '#f87171' : '#7dd3fc');
      for (let xx = x + 3; xx < x + w - 3; xx += 2) { g.fillStyle = 'rgba(125,211,252,0.45)'; g.fillRect(xx, y + 9, 1, 1); }
      prs.slice(page * 4, page * 4 + 4).forEach((e, i) => {
        const yy = y + 11 + i * 6, top = i === 0 && page === 0;
        T.draw(g, String(e.name).slice(0, 6), x + 2, yy, top ? '#fde047' : '#e2e8f0');
        const v = String(e.v); T.draw(g, v, x + w - 4 - T.width(v), yy, top ? '#fde047' : '#93c5fd');
      });
    } else if (page < pp + cp) {
      // who won the last season (level all the way: they share it)
      const h1 = won.length > 1 ? 'CHAMPIONS' : 'CHAMPION', k = s.champ.key, m = k === 'pre' ? 'PRESEASON' : ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'][k - 1], few = won.length < 3;
      T.draw(g, h1, cxm(h1), y + 2, '#7dd3fc');
      for (let xx = x + 3; xx < x + w - 3; xx += 2) { g.fillStyle = 'rgba(125,211,252,0.45)'; g.fillRect(xx, y + 9, 1, 1); }
      if (few) T.draw(g, m, cxm(m), y + 12, '#93c5fd');
      won.slice(0, 4).forEach((n, i) => { const t = String(n).slice(0, 9); T.draw(g, t, cxm(t), y + (few ? (won.length > 1 ? 20 : 22) + i * 7 : 11 + i * 6), '#fde047'); });
    } else {
      T.draw(g, 'THIS WEEK', cxm('THIS WEEK'), y + 2, '#7dd3fc');
      const q = page - pp - cp, dy = rn > 5 ? 4 : 5; race.slice(q * rn, q * rn + rn).forEach((r, i) => { const yy = y + 11 + (rn > 5 ? 0 : 1) + i * dy; g.fillStyle = r.color; g.fillRect(x + 4, yy, Math.max(2, Math.round((w - 8) * r.v)), 3); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 4, yy, Math.max(2, Math.round((w - 8) * r.v)), 1); });
    }
    if (all > 2) for (let i = 0; i < all; i++) { g.fillStyle = i === page ? '#e2e8f0' : 'rgba(125,211,252,0.35)'; g.fillRect(x + w - 3, y + h - 3 - (all - 1 - i) * 3, 1, 2); }
    g.fillStyle = 'rgba(255,255,255,0.05)'; for (let yy = y + 1; yy < y + h; yy += 2) g.fillRect(x, yy, w, 1);
    g.fillStyle = 'rgba(190,220,255,0.10)'; for (let i = 0; i < 9; i++) g.fillRect(x + w - 12 + i, y + i, 1, 1);
    g.restore();
    if (nt > 0.05) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.18 * nt * glowA; g.fillStyle = '#4f7dff'; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }

  // ---------------------------------------------------------------- the kit shelf under it, by the dumbbells
  // There all the time, with the towels on it. s.champ: { key: '01'..'12' or 'pre', names: [...] }: the last season's trophy
  // stands on it until somebody else wins one (whose it is goes round on the screen above, board())
  function onShelf(g, key, nt) {
    const [x, y, w, h, ax, ay] = CHAMPS.at[key];
    if (nt < 1) g.drawImage(IM.champs, ax, ay, w, h, x, y, w, h);
    if (nt > 0) { g.globalAlpha = nt; g.drawImage(IM.champs, ax + w + 1, ay, w, h, x, y, w, h); g.globalAlpha = 1; }
  }
  function kitShelf(g, s) { onShelf(g, 'kit', s.nt); if (s.champ && CHAMPS.at[s.champ.key]) onShelf(g, s.champ.key, s.nt); }

  // ---------------------------------------------------------------- little live effects
  const motes = []; for (let i = 0; i < 26; i++) motes.push([Math.random(), Math.random(), 0.3 + Math.random() * 0.7, Math.random() * 7]);
  function fx(g, t, nt, lock = 0) {
    const d = LY0.dust; if (d) {
      const xs = d.map((p) => p[0]), ys = d.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      for (const [u, v, sp, ph] of motes) {
        const k = (v + t * 0.02 * sp) % 1, x = x0 + (x1 - x0) * ((u + Math.sin(t * 0.3 + ph) * 0.04 + 1) % 1), y = y1 - (y1 - y0) * k;
        if (Math.sin(t * 1.7 + ph * 3) < -0.2) continue;
        g.fillStyle = nt > 0.5 ? 'rgba(190,205,255,0.55)' : 'rgba(255,238,190,0.75)'; g.fillRect(Math.round(x + (y1 - y) * 0.25), Math.round(y), 1, 1);
      }
    }
    if (LY0.bulbs && nt > 0.2) LY0.bulbs.forEach(([bx, by], i) => {
      if (lock >= 1 && bx > 500) return;
      const k = Math.sin(t * (1.3 + (i % 5) * 0.37) + i * 2.1);
      if (k > 0.82) { g.globalAlpha = nt * (k - 0.82) * 5; g.fillStyle = '#fff6d8'; g.fillRect(Math.round(bx), Math.round(by), 1, 1); g.fillStyle = 'rgba(255,214,140,0.5)'; g.fillRect(Math.round(bx) - 1, Math.round(by), 1, 1); g.fillRect(Math.round(bx) + 1, Math.round(by), 1, 1); g.fillRect(Math.round(bx), Math.round(by) - 1, 1, 1); g.fillRect(Math.round(bx), Math.round(by) + 1, 1, 1); g.globalAlpha = 1; }
    });
    if (LY0.steam) for (const [sx, sy] of LY0.steam) for (let i = 0; i < 4; i++) { const k = (t * 0.45 + i / 4) % 1; g.fillStyle = `rgba(255,255,255,${0.55 * (1 - k)})`; g.fillRect(Math.round(sx + Math.sin(k * 6 + i) * 1.5), Math.round(sy - k * 10), 1, 1); }
  }
  const MIRROR = LY0.mirror ? { x: LY0.mirror[0], y: LY0.mirror[1], w: LY0.mirror[2], h: LY0.mirror[3], z: ROOM_D - 0.04 } : null;
  function mirrorGlint(g, k) {
    if (!MIRROR) return; const m = MIRROR;
    g.fillStyle = `rgba(255,255,255,${0.35 * k})`;
    for (let i = 0; i < Math.min(m.h, 18); i++) g.fillRect(m.x + 6 + i, m.y + m.h - 4 - i, 1, 1);
    for (let i = 0; i < Math.min(m.h, 10); i++) g.fillRect(m.x + 14 + i, m.y + m.h - 4 - i, 1, 1);
  }

  return { W, H, X0, X1, RW, VW, IM, D, DEPTH, ITEM, CUT, masked, hides, setHave, has: (k) => HAVE.has(k), version: () => version, locked: () => shutOut, ground: () => ground, wall, wallX, atWall, inDoorway, DOOR, scaleAt, blit: blit2, drawFront: (g, k, nt) => { const f = FRONT[k]; if (f) blit2(g, k, f.x, f.y, nt, 1, f.s); }, mask: () => winMask, outside, DOCK, ROOMS, ZONES, LAYOUT, LANE, CROSS, FLOOR_MAX, MIRROR, roomAt, zoneAt, floorX, floorZ, rowOf, worldX, screenX, pxPerM,
    drawBase, fronts, fx, light, ambient, mirrorGlint, grade, isReady, onReady: (f) => (probe ? f() : onReady.push(f)) };
})();
if (typeof module !== 'undefined') module.exports = WORLD;
