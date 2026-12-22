/* FORGE Club world v4: one open loft (rest | gym | kitchen) modelled in 3D, lit (sun through four windows,
   sky, lamps, neon, screens) and rendered offline to pixel art as a single continuous image. The camera
   shows a third of it at a time and glides between the zones. At runtime we blend the baked day/night
   images, swap in baked patches for things that change (beds, fridge, bar, belt, TV light...), draw the live
   bits (sky, PR screen, clock, steam, dust) and hand back furniture "fronts" for depth sorting.
   People are lit from baked SH light probes: 3 body heights on a grid over the floor, so they pick up the
   colour, strength and direction of the light exactly where they stand. */
const WORLD = (() => {
  const D = WORLDDATA, LY0 = D.layout;
  const W = D.W, H = D.H, VW = D.VW, RW = VW;
  const [CF, CCX, CCY, CY, CD] = D.cam, [ROOM_W, ROOM_D] = D.room, HALF = ROOM_W / 2;
  // ---------------------------------------------------------------- floor geometry (same camera as the offline renderer)
  const floorZ = (y) => (CF * CY) / (y - CCY) - CD;                 // screen row -> depth (m, 0 = front edge)
  const rowOf = (z) => CCY + (CF * CY) / (z + CD);                  // depth -> screen row of the floor
  const worldX = (x, y) => ((x - CCX) * (floorZ(y) + CD)) / CF;     // screen -> metres across the loft
  const screenX = (X, y) => CCX + (CF * X) / (floorZ(y) + CD);
  const pxPerM = (y) => CF / (floorZ(y) + CD);
  const ZONES = [{ id: 'rest', label: 'Rest' }, { id: 'gym', label: 'Gym' }, { id: 'kitchen', label: 'Kitchen' }].map((z, i) => ({ ...z, x0: i * VW, x1: (i + 1) * VW }));
  const ROOMS = ZONES.map((z) => ({ name: z.id, x0: z.x0 }));
  const zoneAt = (x, y = 170) => { const X = worldX(x, y); return X < -2.5 ? 0 : X < 2.5 ? 1 : 2; }; // which part of the loft (by the columns)
  const roomAt = (x, y) => (y === undefined ? Math.max(0, Math.min(2, Math.floor(x / VW))) : zoneAt(x, y));
  const LANE = Math.round(rowOf(1.72)), FLOOR_MAX = Math.round(rowOf(0.22)), CROSS = LANE;
  // walkable x at screen row y: the whole loft, minus the walls and the two big corner plants up front
  function floorX(y, margin = 0) {
    const z = floorZ(y), m = z < 1.0 ? 0.95 : 0.42;
    return [screenX(-HALF + m, y) + margin, screenX(HALF - m, y) - margin];
  }

  // ---------------------------------------------------------------- stations & places
  const ST = LY0.stations, P = (a, extra) => ({ x: a[0], y: a[1], ...extra });
  const frontOf = (g) => D.fronts.find((f) => f.group === g);
  const LAYOUT = {
    squat: P(ST.squat, { pose: 'squat', label: 'Squats' }), curl: P(ST.curl, { pose: 'curl', label: 'Curls' }),
    mirror: P(ST.mirror, { pose: 'flex', label: 'Mirror check' }), tread: P(ST.tread, { pose: 'run', label: 'Treadmill' }),
    fridge: P(ST.fridge), counter: [P(ST.counter0), P(ST.counter1)], couch: [P(ST.couch0, { probe: 'couch0' }), P(ST.couch1, { probe: 'couch1' })],
    beds: LY0.beds.map((b, i) => ({ x: Math.round(b.head[0]), headY: Math.round(b.head[1]) - 19, bubbleY: Math.round(b.head[1]) - 15, sortY: frontOf('bed' + i).sortY - 0.1, probe: 'bed' + i })),
    bag: { x: Math.round(LY0.bag.head[0]), y: ST.bag[1], headY: Math.round(LY0.bag.head[1]) - 19, sortY: frontOf('bag').sortY - 0.1, probe: 'bag' },
    // Marcus's futon in the gym: rolled up by the rack by day, rolled out over the yoga mat at night
    mat: { x: Math.round(LY0.mbed.head[0]), y: ST.mbed[1], headY: Math.round(LY0.mbed.head[1]) - 19, sortY: frontOf('mbed').sortY - 0.1, standY: 197, probe: 'mbed' },
    // what the floor beds cover while they're out (nobody walks across them)
    beddings: { bag: [66, 126, 112, 186], mat: [186, 138, 242, 194] },
    // Kitkat: his window seat, the foot of each bed, the couch cushions (where he's drawn on them), his bowls
    catseat: LY0.catseat, bedfoot: LY0.bedfoot, couchtop: LY0.couchtop, bowl: P(ST.bowl), bowlW: P(ST.bowlW),
    night: 0, LANE,
  };

  // ---------------------------------------------------------------- images
  const IM = {}; let ready = 0; const want = 6;
  const onReady = [];
  function load(k, b64) { if (typeof Image === 'undefined') return; const im = new Image(); im.onload = () => { ready++; if (ready === want) init(); }; im.src = 'data:image/png;base64,' + b64; IM[k] = im; }
  load('day', D.img.day); load('night', D.img.night); load('aDay', D.img.atlasDay); load('aNight', D.img.atlasNight); load('win', D.img.win); load('probes', D.img.probes);
  let winMask = null, probe = null;
  const PRB = D.probe, PG = { gw: PRB.gw, gh: PRB.gh, NH: PRB.NH, PS: PRB.PS, gy0: PRB.gy0 };
  function init() {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.drawImage(IM.win, 0, 0); const id = g.getImageData(0, 0, W, H);
    for (let i = 0; i < W * H; i++) { id.data[i * 4 + 3] = id.data[i * 4]; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255; }
    g.putImageData(id, 0, 0); winMask = c;
    const pc = document.createElement('canvas'); pc.width = IM.probes.width; pc.height = IM.probes.height;
    const px = pc.getContext('2d'); px.drawImage(IM.probes, 0, 0);
    decodeProbes(px.getImageData(0, 0, pc.width, pc.height).data, pc.width);
    onReady.forEach((f) => f());
  }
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
    const { gw, gh, NH, PS, gy0 } = PG;
    const gx = Math.max(0, Math.min(gw - 1.001, x / PS)), gy = Math.max(0, Math.min(gh - 1.001, (y - gy0) / PS));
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
    if (st.fridgeOpen) { f('fridgeDay', 1 - nt); f('fridgeNight', nt); }
    return LIGHT;
  }
  // average light colour around a point (for bubbles and other overlays): A at head height, 0..~1.5
  function ambient(x, y, st) { const L = light(x, y, st); if (!L) return [1, 1, 1]; return [L[30] * 1.6, L[31] * 1.6, L[32] * 1.6]; }

  // ---------------------------------------------------------------- sky through the windows
  const sky = typeof document !== 'undefined' ? document.createElement('canvas') : null; if (sky) { sky.width = W; sky.height = H; } const kg = sky && sky.getContext('2d');
  let skyKey = '';
  const STARS = []; for (let i = 0; i < 420; i++) STARS.push([Math.random() * W, Math.random() * 120, Math.random()]);
  const BLD = []; { let x = -10; while (x < W + 20) { const w = 6 + Math.floor(Math.random() * 12); BLD.push([x, w, 6 + Math.floor(Math.random() * 18), Math.random()]); x += w + Math.floor(Math.random() * 3); } }
  const WINS = LY0.windows;
  // the sky through the day's turn: tw 0 = day, 1 = night, and between them golden hour, sunset pink,
  // twilight purple. Each row: tw, [top, middle, horizon], clouds, the buildings
  const SKY = [
    [0.00, ['#5a9fe6', '#9ccbf2', '#f2dcb8'], '#ffffff', ['#7d9cc4', '#93afd1']],
    [0.20, ['#6c9bd8', '#e7c79a', '#ffb867'], '#fff0c8', ['#7c86ab', '#9095b6']],
    [0.40, ['#5a64b2', '#ec8f8a', '#ff9552'], '#ffc6b4', ['#5f5784', '#6e6592']],
    [0.58, ['#33367f', '#a9599d', '#f2716c'], '#eb9dbc', ['#3f3666', '#4b4073']],
    [0.77, ['#181d58', '#3f2f7a', '#7a4585'], '#7d6aa8', ['#221f4b', '#2a2654']],
    [1.00, ['#0a0f2c', '#172259', '#2c3474'], '#2c3474', ['#151a38', '#1b2146']],
  ];
  const hx = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const lerpC = (a, b, k) => { const A = hx(a), B = hx(b); return A.map((v, i) => Math.round(v + (B[i] - v) * k)); };
  const rgbS = (c) => `rgb(${c.join(',')})`;
  function skyAt(tw) {
    let i = 0; while (i < SKY.length - 2 && tw > SKY[i + 1][0]) i++;
    const A = SKY[i], B = SKY[i + 1], k = Math.max(0, Math.min(1, (tw - A[0]) / (B[0] - A[0])));
    return { g: A[1].map((c, j) => rgbS(lerpC(c, B[1][j], k))), cloud: rgbS(lerpC(A[2], B[2], k)), bld: A[3].map((c, j) => rgbS(lerpC(c, B[3][j], k))) };
  }
  const sstep = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  function drawSky(t, nt, tw = nt) {
    const key = Math.floor(t * 2) + ':' + Math.round(nt * 20) + ':' + Math.round(tw * 60);
    if (key === skyKey || !winMask) return; skyKey = key;
    kg.globalCompositeOperation = 'source-over'; kg.clearRect(0, 0, W, H);
    const SK = skyAt(tw), cloudA = 1 - sstep(0.72, 0.95, tw), starA = sstep(0.62, 0.95, tw), moonA = sstep(0.7, 1, tw), litA = sstep(0.42, 0.8, tw);
    WINS.forEach(([x, y, w, h], wi) => {
      const side = w < 8; // the end-wall windows are seen almost edge-on
      const gr = kg.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, SK.g[0]); gr.addColorStop(0.58, SK.g[1]); gr.addColorStop(1, SK.g[2]);
      kg.fillStyle = gr; kg.fillRect(x, y, w, h);
      if (side) return;
      // the sun, low and huge, going down (or coming up) behind the buildings
      if (tw > 0.04 && tw < 0.52 && x < VW && w > 20) {
        const k = (tw - 0.04) / 0.48, sx = x + w * 0.38, sy = y + h * (0.3 + k * 0.78), R = 3.2 + k * 1.6;
        const halo = kg.createRadialGradient(sx, sy, 0, sx, sy, R * 3.4);
        halo.addColorStop(0, `rgba(255,214,140,${0.55 * (1 - k * 0.4)})`); halo.addColorStop(1, 'rgba(255,170,90,0)');
        kg.fillStyle = halo; kg.fillRect(x, y, w, h);
        kg.fillStyle = rgbS(lerpC('#fff4c8', '#ff9a4a', k)); kg.beginPath(); kg.arc(sx, sy, R, 0, 7); kg.fill();
        kg.fillStyle = rgbS(lerpC('#fffbe6', '#ffd08a', k)); kg.beginPath(); kg.arc(sx - R * 0.25, sy - R * 0.25, R * 0.55, 0, 7); kg.fill();
      }
      if (cloudA > 0.02) {
        kg.globalAlpha = cloudA;
        for (let k = 0; k < 3; k++) {
          const cx = x + ((t * 1.6 + k * 47 + wi * 53) % (w + 30)) - 15, cy = y + 3 + k * 4 + (k % 2) * 2;
          kg.fillStyle = SK.cloud; kg.fillRect(Math.round(cx), Math.round(cy), 9, 2); kg.fillRect(Math.round(cx) + 2, Math.round(cy) - 1, 5, 1);
          kg.globalAlpha = cloudA * 0.75; kg.fillRect(Math.round(cx) + 1, Math.round(cy) + 2, 8, 1); kg.globalAlpha = cloudA;
        }
        kg.globalAlpha = 1;
      }
      if (starA > 0.02) {
        kg.globalAlpha = starA;
        for (const [sx, sy, k] of STARS) if (sx >= x && sx < x + w && sy >= y && sy < y + h * 0.75) { const tw2 = Math.sin(t * 1.3 + k * 40) > 0.6; kg.fillStyle = tw2 ? '#ffffff' : k > 0.5 ? '#9fb0ff' : '#cfd8ff'; kg.fillRect(Math.floor(sx), Math.floor(sy), 1, 1); }
        kg.globalAlpha = 1;
      }
      if (moonA > 0.02 && (wi === 0 || (x < VW && w > 20))) { kg.globalAlpha = moonA; const mx = x + w * 0.74, my = y + h * 0.22; kg.fillStyle = '#fff4d0'; kg.beginPath(); kg.arc(mx, my, 3.2, 0, 7); kg.fill(); kg.fillStyle = SK.g[0]; kg.beginPath(); kg.arc(mx + 1.6, my - 1, 2.8, 0, 7); kg.fill(); kg.globalAlpha = 1; }
      const by = y + h;
      for (const [bx, bw, bh, k] of BLD) {
        if (bx + bw < x || bx > x + w) continue;
        const top = by - Math.round(bh * Math.min(1, h / 18) * 0.8);
        kg.fillStyle = SK.bld[k > 0.5 ? 0 : 1]; kg.fillRect(bx, top, bw, by - top);
        if (litA > 0.02) for (let wy = top + 2; wy < by - 1; wy += 3) for (let wx = bx + 1; wx < bx + bw - 1; wx += 3) if (((wx * 7 + wy * 13 + Math.floor(t / 6)) % 11) < 3) { kg.fillStyle = `rgba(255,214,130,${litA})`; kg.fillRect(wx, wy, 1, 1); }
      }
    });
    kg.globalCompositeOperation = 'destination-in'; kg.drawImage(winMask, 0, 0); kg.globalCompositeOperation = 'source-over';
  }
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
      g.globalCompositeOperation = mode; g.globalAlpha = a; g.fillStyle = c; g.fillRect(0, 0, W, H);
    }
    g.restore();
  }

  // ---------------------------------------------------------------- base, patches, fronts
  const atlas = D.atlas;
  const PATCH = Object.fromEntries(D.patches.map((p) => [p.key, p]));
  function drawPatch(g, key, nt, alpha = 1) { const p = PATCH[key]; if (p) blit2(g, p.key, p.x, p.y, nt, alpha); }
  function blit2(g, key, x, y, nt, alpha) {
    const a = atlas.day[key], b = atlas.night[key];
    if (nt < 1 && a) { g.globalAlpha = alpha; g.drawImage(IM.aDay, a[0], a[1], a[2], a[3], x, y, a[2], a[3]); }
    if (nt > 0 && b) { g.globalAlpha = alpha * (nt < 1 && a ? nt : 1); g.drawImage(IM.aNight, b[0], b[1], b[2], b[3], x, y, b[2], b[3]); }
    g.globalAlpha = 1;
  }
  // s: { t, nt, beds:[bool,bool], bag / mat (the floor beds: 0 rolled up, 1 half out, 2 made up, 3 someone's in it), squatting, treadmill, fridgeOpen, tv, tvK, prs, prFlash, training, race }
  function drawBase(g, s) {
    if (!isReady()) { g.fillStyle = '#0d0f14'; g.fillRect(0, 0, W, H); return; }
    const nt = s.nt;
    g.fillStyle = '#0d0f14'; g.fillRect(0, 0, W, H);
    drawSky(s.t, nt, s.tw != null ? s.tw : nt); g.drawImage(sky, 0, 0);
    if (nt < 1) g.drawImage(IM.day, 0, 0);
    if (nt > 0) { g.globalAlpha = nt; g.drawImage(IM.night, 0, 0); g.globalAlpha = 1; }
    // changes to the light first (each repaints a good part of the room), then the things that move on top of them
    if (nt > 0.3 && (Math.sin(s.t / 1.3) > 0.985 || (Math.sin(s.t * 10.3) > 0.96 && Math.sin(s.t / 2.1) > 0.6))) drawPatch(g, 'neonoff', 1, nt);
    if (s.fridgeOpen) { drawPatch(g, 'fo', nt); if (s.tv && nt > 0) drawPatch(g, 'fotv', 1, nt * (s.tvK || 1)); }
    else if (s.tv && nt > 0) drawPatch(g, 'tv', 1, nt * (s.tvK || 1));
    s.beds.forEach((occ, i) => { if (occ) drawPatch(g, `bed${i}occ`, nt); });
    if (s.bag) drawPatch(g, 'bag' + s.bag, nt);
    if (s.mat) drawPatch(g, 'mbed' + s.mat, nt);
    if (s.squatting) drawPatch(g, 'unracked', nt);
    if (s.treadmill) { const f = Math.floor(s.t * 14) % 3; if (f) drawPatch(g, 'belt' + f, nt); }
    board(g, s);
    if (LY0.clock) for (const [cx, cy] of LY0.clock) {
      const hr = ((s.hour || 0) % 12 + (s.minute || 0) / 60) / 12 * Math.PI * 2, mn = (s.minute || 0) / 60 * Math.PI * 2;
      const hand = (a, len, c) => { g.fillStyle = c; for (let i = 1; i <= len; i++) g.fillRect(Math.round(cx + Math.sin(a) * i), Math.round(cy - Math.cos(a) * i), 1, 1); };
      hand(mn, 4, nt > 0.5 ? '#6b7280' : '#3a3530'); hand(hr, 3, nt > 0.5 ? '#4b5563' : '#1f1b17');
      g.fillStyle = '#c0392b'; g.fillRect(Math.round(cx), Math.round(cy), 1, 1);
    }
  }
  // furniture that can stand in front of people: [{ y, draw(g) }]
  function fronts(s) {
    const out = [], nt = s.nt;
    const add = (key, alpha = 1) => { const f = D.fronts.find((q) => q.key === key); if (!f) return; out.push({ y: f.sortY, draw: (g) => blit2(g, key, f.x, f.y, nt, alpha) }); };
    s.beds.forEach((occ, i) => add(occ ? `bed${i}occ:occ${i}` : `bed${i}:base`));
    if (s.bag === 3) add('bag:bag3');
    if (s.mat === 3) add('mbed:mbed3');
    add('figL:base'); add('rackfront:base'); add('rail:base'); add('plantK:base');
    const cf = D.fronts.find((q) => q.key === 'couch:base');
    if (cf) out.push({ y: cf.sortY, draw: (g) => { blit2(g, cf.key, cf.x, cf.y, nt, 1); if (s.tv && nt > 0) blit2(g, 'couch:tv', cf.x, cf.y, 1, nt * (s.tvK || 1)); } });
    if (s.fridgeOpen) add('fdoor:fo');
    return out;
  }

  // ---------------------------------------------------------------- the gym's PR screen
  function board(g, s) {
    const b = LY0.board; if (!b) return; const [x, y, w, h] = b;
    const T = FONT3, nt = s.nt;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    const glowA = 0.55 + nt * 0.45;
    g.fillStyle = 'rgba(6,12,30,0.86)'; g.fillRect(x, y, w, h);
    const cyc = Math.floor(s.t / 7) % 2, cxm = (t) => x + Math.round((w - T.width(t)) / 2);
    if (s.prFlash && s.now - s.prFlash.t < 3.2) {
      const on = Math.floor(s.now * 5) % 2;
      T.draw(g, 'NEW PR!', cxm('NEW PR!'), y + 8, on ? '#fde047' : '#f59e0b');
      const nm = String(s.prFlash.name).slice(0, 7); T.draw(g, nm, cxm(nm), y + 17, '#e2e8f0');
      const v = String(s.prFlash.v); T.draw(g, v, cxm(v), y + 25, '#7dd3fc');
    } else if (cyc === 0 || !s.race) {
      const hdr = s.training ? s.timer : 'PR BOARD';
      T.draw(g, hdr, cxm(hdr), y + 3, s.training ? '#f87171' : '#7dd3fc');
      for (let xx = x + 3; xx < x + w - 3; xx += 2) { g.fillStyle = 'rgba(125,211,252,0.45)'; g.fillRect(xx, y + 10, 1, 1); }
      (s.prs || []).slice(0, 4).forEach((e, i) => {
        const yy = y + 13 + i * 6, top = i === 0;
        T.draw(g, String(e.name).slice(0, 6), x + 4, yy, top ? '#fde047' : '#e2e8f0');
        const v = String(e.v); T.draw(g, v, x + w - 4 - T.width(v), yy, top ? '#fde047' : '#93c5fd');
      });
    } else {
      T.draw(g, 'THIS WEEK', cxm('THIS WEEK'), y + 3, '#7dd3fc');
      s.race.slice(0, 5).forEach((r, i) => { const yy = y + 12 + i * 5; g.fillStyle = r.color; g.fillRect(x + 4, yy, Math.max(2, Math.round((w - 8) * r.v)), 3); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 4, yy, Math.max(2, Math.round((w - 8) * r.v)), 1); });
    }
    g.fillStyle = 'rgba(255,255,255,0.05)'; for (let yy = y + 1; yy < y + h; yy += 2) g.fillRect(x, yy, w, 1);
    g.fillStyle = 'rgba(190,220,255,0.10)'; for (let i = 0; i < 9; i++) g.fillRect(x + w - 12 + i, y + i, 1, 1);
    g.restore();
    if (nt > 0.05) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.18 * nt * glowA; g.fillStyle = '#4f7dff'; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }

  // ---------------------------------------------------------------- little live effects
  const motes = []; for (let i = 0; i < 26; i++) motes.push([Math.random(), Math.random(), 0.3 + Math.random() * 0.7, Math.random() * 7]);
  function fx(g, t, nt) {
    const d = LY0.dust; if (d) {
      const xs = d.map((p) => p[0]), ys = d.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      for (const [u, v, sp, ph] of motes) {
        const k = (v + t * 0.02 * sp) % 1, x = x0 + (x1 - x0) * ((u + Math.sin(t * 0.3 + ph) * 0.04 + 1) % 1), y = y1 - (y1 - y0) * k;
        if (Math.sin(t * 1.7 + ph * 3) < -0.2) continue;
        g.fillStyle = nt > 0.5 ? 'rgba(190,205,255,0.55)' : 'rgba(255,238,190,0.75)'; g.fillRect(Math.round(x + (y1 - y) * 0.25), Math.round(y), 1, 1);
      }
    }
    if (LY0.bulbs && nt > 0.2) LY0.bulbs.forEach(([bx, by], i) => {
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

  return { W, H, RW, VW, ROOMS, ZONES, LAYOUT, LANE, CROSS, FLOOR_MAX, MIRROR, roomAt, zoneAt, floorX, floorZ, rowOf, worldX, screenX, pxPerM,
    drawBase, fronts, fx, light, ambient, mirrorGlint, grade, isReady, onReady: (f) => (probe ? f() : onReady.push(f)) };
})();
if (typeof module !== 'undefined') module.exports = WORLD;
