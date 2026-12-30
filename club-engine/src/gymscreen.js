// The gym's TV, and the name plate over the trophy. Everything's drawn pixel by pixel.
const GYMSCREEN = (() => {
  // 5x7 letters: big enough to read across the room (I, 1 and the dots are narrower)
  const G5 = {
    A: '.###.|#...#|#...#|#####|#...#|#...#|#...#', B: '####.|#...#|#...#|####.|#...#|#...#|####.', C: '.####|#....|#....|#....|#....|#....|.####', D: '####.|#...#|#...#|#...#|#...#|#...#|####.',
    E: '#####|#....|#....|####.|#....|#....|#####', F: '#####|#....|#....|####.|#....|#....|#....', G: '.####|#....|#....|#..##|#...#|#...#|.####', H: '#...#|#...#|#...#|#####|#...#|#...#|#...#',
    I: '###|.#.|.#.|.#.|.#.|.#.|###', J: '...##|....#|....#|....#|....#|#...#|.###.', K: '#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#', L: '#....|#....|#....|#....|#....|#....|#####',
    M: '#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#', N: '#...#|##..#|##..#|#.#.#|#..##|#..##|#...#', O: '.###.|#...#|#...#|#...#|#...#|#...#|.###.', P: '####.|#...#|#...#|####.|#....|#....|#....',
    Q: '.###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#', R: '####.|#...#|#...#|####.|#.#..|#..#.|#...#', S: '.####|#....|#....|.###.|....#|....#|####.', T: '#####|..#..|..#..|..#..|..#..|..#..|..#..',
    U: '#...#|#...#|#...#|#...#|#...#|#...#|.###.', V: '#...#|#...#|#...#|#...#|.#.#.|.#.#.|..#..', W: '#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#', X: '#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#',
    Y: '#...#|#...#|.#.#.|..#..|..#..|..#..|..#..', Z: '#####|....#|...#.|..#..|.#...|#....|#####',
    0: '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.', 1: '.#.|##.|.#.|.#.|.#.|.#.|###', 2: '.###.|#...#|....#|...#.|..#..|.#...|#####', 3: '.###.|#...#|....#|..##.|....#|#...#|.###.', 4: '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.',
    5: '#####|#....|####.|....#|....#|#...#|.###.', 6: '.###.|#....|#....|####.|#...#|#...#|.###.', 7: '#####|....#|...#.|..#..|..#..|.#...|.#...', 8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.', 9: '.###.|#...#|#...#|.####|....#|....#|.###.',
    ' ': '..|..|..|..|..|..|..', '.': '.|.|.|.|.|.|#', ':': '.|.|#|.|#|.|.', '-': '...|...|...|###|...|...|...', "'": '#|#|.|.|.|.|.', '&': '.##..|#..#.|#.#..|.#...|#.#.#|#..#.|.##.#', '!': '#|#|#|#|#|.|#', '_': '....|....|....|....|....|....|####', '/': '....#|....#|...#.|..#..|.#...|#....|#....', '+': '.....|..#..|..#..|#####|..#..|..#..|.....',
  };
  for (const k of Object.keys(G5)) G5[k] = G5[k].split('|');
  const plain = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const width5 = (s) => { let n = 0; for (const c of plain(s)) { const q = G5[c]; if (q) n += q[0].length + 1; } return Math.max(0, n - 1); };
  function draw5(g, s, x, y, col) {
    g.fillStyle = col; let cx = x;
    for (const c of plain(s)) { const q = G5[c]; if (!q) continue; q.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') { let n = 1; while (row[i + n] === '#') n++; g.fillRect(cx + i, y + j, n, 1); i += n; } }); cx += q[0].length + 1; }
  }
  // small letters where the big ones don't fit; a name that's too long ends in a dot
  const small = (s, room) => { let t = plain(s).trim(), cut = false; while (t.length > 1 && FONT3.width(cut ? t + '.' : t) > room) { t = t.slice(0, -1).trim(); cut = true; } return cut ? t + '.' : t; };

  // ---------------------------------------------------------------- the little bronze plate over the trophy: whose it is
  // b: [x0, y0, x1, y1]. two or more who shared it take turns
  function plate(g, b, names, t, nt) {
    if (!b) return; const [x, y] = b, w = b[2] - x, h = b[3] - y, list = (names || []).filter(Boolean); if (!list.length) return;
    const each = 4.5, i = Math.floor(Math.abs(t) / each) % list.length, room = w - 4; let s = small(list[i], room); const screws = FONT3.width(s) > w - 9;
    const X = x + Math.round((w - FONT3.width(s)) / 2), Y = y + Math.floor((h - 5) / 2), k = list.length > 1 ? Math.min(1, Math.min(t % each, each - (t % each)) / 0.35) : 1;
    if (screws) { g.fillStyle = nt > 0.5 ? '#4c2812' : '#53331b'; g.fillRect(x + 1, Y + 2, 3, 1); g.fillRect(x + w - 4, Y + 2, 3, 1); } // (a long name goes right across: no screws showing)
    g.save(); g.globalAlpha = k; FONT3.draw(g, s, X, Y + 1, '#22120a'); FONT3.draw(g, s, X, Y, nt > 0.5 ? '#f3c877' : '#f6dc9a'); g.restore();
  }

  // ---------------------------------------------------------------- the TV
  // s.wall: { face(id): their head as a picture (or null), live: { name, what, time, draw(g, x, y, w, h) } or null }
  const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  const PALE = '#eef3fb', GOLD = '#ffd84a', DIM = '#8ea4c6';
  const T = { draw: (g, t, x, y, c) => FONT3.draw(g, plain(t), x, y, c), width: (t) => FONT3.width(plain(t)) };
  const mid = (t, x, w) => x + Math.round((w - T.width(t)) / 2);
  let cups = null; if (typeof Image !== 'undefined' && typeof CHAMPS !== 'undefined') { const im = new Image(); im.onload = () => { cups = im; }; im.src = 'data:image/png;base64,' + CHAMPS.img; }
  // a colour fading down in bands
  function fade(g, x, y, w, h, a, b) { for (let j = 0; j < h; j++) { const k = Math.floor((j / h) * 8) / 7; g.fillStyle = `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`; g.fillRect(x, y + j, w, 1); } }
  // the bar along the top: its name, on a strip with a slanted end
  function bar(g, w, t, c, lit, text = '#fff') { g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(0, 0, w, 9); const n = T.width(t) + 7; for (let j = 0; j < 9; j++) { g.fillStyle = j === 0 ? lit : c; g.fillRect(0, j, n + 4 - Math.floor(j / 2), 1); } T.draw(g, t, 4, 2, text); }
  // four lines to a page, shared out so the last page is never just one of them
  function split(n) { const of = Math.max(1, Math.ceil(n / 4)), out = []; let at = 0; for (let i = 0; i < of; i++) { const k = Math.ceil((n - at) / (of - i)); out.push({ i, of, from: at, n: k }); at += k; } return out; }
  function pages(s) {
    const out = [], prs = s.prs || [], race = s.race || [], won = (s.champ && s.champ.names) || [];
    if (s.wall && s.wall.live) out.push({ k: 'live', secs: 10 });
    for (const q of split(Math.min(prs.length, 12))) out.push({ k: 'prs', ...q });
    if (s.race && race.length) for (const q of split(race.length)) out.push({ k: 'week', ...q });
    if (won.length) out.push({ k: 'champ' });
    return out;
  }
  // how much light each one throws into the room
  const GLOW = { live: 0.86, prs: 0.74, week: 0.8, champ: 1.0 };
  function page(g, p, w, h, s, on) {
    const t = s.t, up = (i, d = 0.07) => 1 - (1 - Math.max(0, Math.min(1, (on - 0.25 - i * d) / 0.3))) ** 3; // (each line slides in after the one before)
    if (p.k === 'live') {
      // a camera on whoever's training: them, their name along the bottom, how long they've been at it
      const L = s.wall.live; fade(g, 0, 0, w, h, [66, 74, 92], [24, 27, 38]); g.fillStyle = 'rgba(12,14,22,0.42)'; for (let j = 2; j < h - 8; j += 4) g.fillRect(0, j, w, 1); for (let j = 0; j < 6; j++) for (let i = (j % 2) * 5 + 3; i < w; i += 10) g.fillRect(i, j * 4 + 2, 1, 4);
      g.fillStyle = 'rgba(120,170,255,0.10)'; g.fillRect(w - 26, 0, 14, h); L.draw(g, 2, 0, w - 8, h - 10);
      g.fillStyle = '#10131d'; g.fillRect(0, h - 11, w, 11); g.fillStyle = '#d6322f'; g.fillRect(0, h - 11, 2, 11); g.fillRect(0, h - 12, w, 1); const n = small(L.name, w - 7 - T.width(L.time)); T.draw(g, n, 5, h - 9, '#fff'); T.draw(g, L.time, w - 2 - T.width(L.time), h - 9, GOLD); void n;
      g.fillStyle = 'rgba(8,10,16,0.62)'; g.fillRect(1, 1, 22, 7); if (Math.floor(t * 1.4) % 2) { g.fillStyle = '#ff4a3d'; g.fillRect(3, 3, 3, 3); } T.draw(g, 'LIVE', 8, 2, '#fff');
    } else if (p.k === 'prs') {
      const prs = (s.prs || []).slice(p.from, p.from + p.n), n = p.of, top = p.i === 0, rh = p.n > 3 ? 7 : 9; fade(g, 0, 0, w, h, [24, 62, 138], [8, 18, 52]);
      const face = top && prs[0] && s.wall && s.wall.face(prs[0].id), lx = face ? 27 : 3;
      if (face) { fade(g, 0, 9, 25, h - 9, [92, 142, 226], [30, 62, 142]); g.fillStyle = 'rgba(255,255,255,0.09)'; for (let j = 9; j < h; j++) for (const q of [4, 15]) { const X = q + Math.floor((h - j) / 3); g.fillRect(X, j, 4, 1); } g.drawImage(face, 0, h - face.height); g.fillStyle = GOLD; g.fillRect(25, 9, 1, h - 9); }
      bar(g, w, 'TOP PRS', '#1b6fe0', '#6fb2ff'); if (n > 1) T.draw(g, `${p.i + 1}/${n}`, w - 3 - T.width(`${p.i + 1}/${n}`), 2, '#bcd4ff');
      prs.forEach((e, i) => { const r = p.from + i, u = up(i); if (u <= 0) return; const X = lx + Math.round((1 - u) * 24), Y = (rh > 7 ? 12 : 11) + i * rh, v = String(e.v); g.fillStyle = r === 0 ? 'rgba(255,216,74,0.20)' : i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)'; g.fillRect(lx - 1, Y - 1, w - lx + 1, rh > 7 ? 7 : rh); T.draw(g, String(r + 1), X, Y, r === 0 ? '#ffb01f' : DIM); T.draw(g, small(e.name, w - lx - 10 - T.width(v) - 3), X + 6, Y, r === 0 ? GOLD : PALE); T.draw(g, v, w - 2 - T.width(v), Y, r === 0 ? GOLD : '#a9ceff'); });
    } else if (p.k === 'champ') {
      const won = s.champ.names, k = s.champ.key === 'pre' ? 'pre' : String(s.champ.key).padStart(2, '0'), m = k === 'pre' ? 'PRESEASON' : MONTHS[Number(k) - 1] || ''; fade(g, 0, 0, w, h, [142, 88, 22], [34, 17, 10]);
      // light turning behind it, and bits of gold coming down
      for (let i = 0; i < 9; i++) { const q = i * 0.698 + t * 0.22; g.fillStyle = 'rgba(255,214,110,0.13)'; for (let r = 5; r < 34; r++) { const X = Math.round(17 + Math.cos(q) * r), Y = Math.round(19 + Math.sin(q) * r); if (X >= 0 && X < 36 && Y >= 0 && Y < h) g.fillRect(X, Y, 2, 1); } }
      if (cups && CHAMPS.at[k]) { const [cx, cy, cw, ch] = CHAMPS.at[k]; g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(17 - 10, h - 3, 20, 2); g.drawImage(cups, cx, cy, cw, ch, 17 - (cw >> 1), h - 3 - ch, cw, ch); }
      T.draw(g, won.length > 1 ? 'CHAMPIONS' : 'CHAMPION', 35, 9, GOLD); const n = won[Math.floor(Math.abs(t) / 2.2) % won.length], big = width5(n) <= w - 37; g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(33, 16, w - 33, 11); if (big) draw5(g, n, 35, 18, '#fffbe6'); else T.draw(g, small(n, w - 37), 35, 19, '#fffbe6'); T.draw(g, m, 35, 30, '#f0be63');
      for (let i = 0; i < 9; i++) { const u = (t * 0.24 + i * 0.137) % 1, X = (i * 37 + 9) % w, Y = Math.floor(u * h); g.fillStyle = ['#ffe27a', '#f97316', '#fff7d6'][i % 3]; g.fillRect(X + Math.round(Math.sin(t * 3 + i) * 1.4), Y, 1, 1); }
    } else {
      const race = (s.race || []).slice(p.from, p.from + p.n), rh = p.n > 3 ? 7 : 9; fade(g, 0, 0, w, h, [14, 98, 104], [7, 32, 46]); bar(g, w, 'THIS WEEK', '#0f9d8c', '#6ff0da');
      race.forEach((r, i) => { const u = up(i, 0.1), Y = (rh > 7 ? 12 : 11) + i * rh, bx = 35, bw = w - 37, full = Math.max(1, Math.round(bw * r.v * u)); T.draw(g, small(r.name || '', 30), 3, Y, PALE); g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(bx, Y, bw, 5); g.fillStyle = r.color; g.fillRect(bx, Y, full, 5); g.fillStyle = 'rgba(255,255,255,0.38)'; g.fillRect(bx, Y, full, 1); g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(bx, Y + 4, full, 1); });
    }
  }
  // a new PR takes the whole picture: rings of light going out from the middle, then the number
  function newPR(g, w, h, s, f) {
    const hot = Math.floor(s.now * 7) % 2; g.fillStyle = hot ? '#7a2c06' : '#3d1604'; g.fillRect(0, 0, w, h); const cx = w / 2, cy = h / 2;
    for (let q = 0; q < 4; q++) { const R = (f * 34 + q * 16) % 64, n = 90; g.fillStyle = ['rgba(253,224,71,0.6)', 'rgba(249,115,22,0.55)', 'rgba(239,68,68,0.5)', 'rgba(253,224,71,0.4)'][q]; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; g.fillRect(Math.round(cx + Math.cos(a) * R), Math.round(cy + Math.sin(a) * R * 0.62), 2, 1); } }
    const nm = small(s.prFlash.name, w - 10), v = String(s.prFlash.v), T1 = 'NEW PR'; g.fillStyle = 'rgba(10,5,2,0.72)'; g.fillRect(10, 4, w - 20, h - 8);
    draw5(g, T1, Math.round((w - width5(T1)) / 2), 6, hot ? '#fde047' : '#f59e0b'); T.draw(g, nm, mid(nm, 0, w), 16, PALE); draw5(g, v, Math.round((w - width5(v)) / 2), 24, '#8fdcff');
  }
  // ---- the set itself: the picture's made on its own, then goes through the TV (its lines, a band rolling down it, a wobble
  // now and then, snow between channels) and out behind the glass
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let pic = null, pg = null, out = null, og = null, snow = null, glass = null, state = { i: 0, u: 9, all: [], f: -1, glow: 0.8 };
  function setUp(w, h) {
    pic = cv(w, h); pg = pic.getContext('2d'); out = cv(w, h); og = out.getContext('2d');
    // four pictures of snow
    snow = [0, 1, 2, 3].map(() => { const c = cv(w, h), g = c.getContext('2d'), im = g.createImageData(w, h); for (let k = 0; k < w * h; k++) { const v = Math.random() < 0.5 ? Math.random() * 70 : 110 + Math.random() * 145; im.data[k * 4] = v * 0.94; im.data[k * 4 + 1] = v * 0.98; im.data[k * 4 + 2] = Math.min(255, v * 1.08); im.data[k * 4 + 3] = 255; } g.putImageData(im, 0, 0); return c; });
    // what the tube does to every picture: thin dark lines, darker into the corners, the corners themselves rounded off
    glass = cv(w, h); const g = glass.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = Math.abs(x + 0.5 - w / 2) / (w / 2), dy = Math.abs(y + 0.5 - h / 2) / (h / 2), v = Math.max(0, dx ** 4 * 0.34 + dy ** 4 * 0.30) + (y % 2 ? 0.17 : 0), cx = Math.min(x, w - 1 - x), cy = Math.min(y, h - 1 - y); im.data[(y * w + x) * 4 + 3] = cx + cy < 2 ? 255 : Math.min(200, v * 255); } g.putImageData(im, 0, 0);
  }
  // where it's up to. Gives back how bright the picture is: the light it throws goes with it
  function tick(s) {
    const f = s.prFlash && s.now - s.prFlash.t < 5 ? s.now - s.prFlash.t : -1, all = pages(s), sum = all.reduce((n, p) => n + (p.secs || 7), 0); let u = ((s.t % sum) + sum) % sum, i = 0; while (u >= (all[i].secs || 7)) { u -= all[i].secs || 7; i++; }
    const cut = all.length > 1 && f < 0 && u < 0.55, wob = 0.03 * Math.sin(s.t * 9.1) + 0.02 * Math.sin(s.t * 23.7);
    state = { i, u, all, f, cut, glow: f >= 0 ? (Math.floor(s.now * 7) % 2 ? 1.0 : 0.78) : cut && u < 0.3 ? 0.7 + Math.random() * 0.3 : Math.min(1, (GLOW[all[i].k] || 0.8) + wob) }; return state.glow;
  }
  function tv(g, b, s, box) {
    if (!b) return; const [x, y, w, h] = b, nt = s.nt || 0, t = s.t, Q = state; if (!pic || pic.width !== w || pic.height !== h) setUp(w, h);
    pg.globalAlpha = 1; pg.fillStyle = '#05070c'; pg.fillRect(0, 0, w, h);
    if (Q.f >= 0) newPR(pg, w, h, s, Q.f); else if (Q.all[Q.i]) page(pg, Q.all[Q.i], w, h, s, Q.all.length > 1 ? Q.u : 9);
    // onto the screen a stretch at a time: straight across, unless it's changing channels (it rolls and tears, then holds) or having a wobble
    og.globalAlpha = 1; og.fillStyle = '#05070c'; og.fillRect(0, 0, w, h);
    const hic = (t % 17.3) < 0.13 && Q.f < 0, k = Q.cut ? 1 - Math.min(1, Math.max(0, (Q.u - 0.14) / 0.41)) : 0, roll = Math.round(k * k * h * 0.9), hash = (n) => { const q = Math.sin(n * 91.7) * 43758.5; return q - Math.floor(q); };
    if (!k && !hic) og.drawImage(pic, 0, 0);
    else for (let j = 0; j < h; j += 3) { const n = Math.floor(t * 24) * 13 + j, dx = k ? Math.round((hash(n) - 0.5) * 22 * k) : Math.abs(j - (hash(Math.floor(t / 17.3)) * h)) < 6 ? Math.round((hash(n) - 0.5) * 6) : 0, sy = (j + roll) % h, hh = Math.min(3, h - sy); og.drawImage(pic, 0, sy, w, hh, dx, j, w, hh); }
    if (Q.cut) { const a = Q.u < 0.14 ? 1 : k * 0.7; og.globalAlpha = a; og.drawImage(snow[Math.floor(t * 22) & 3], 0, 0); og.globalAlpha = 1; }
    // a pale band rolling slowly down, and the snow that's always in the picture, only just
    const by = Math.floor((t * 7) % (h + 34)) - 12; og.fillStyle = 'rgba(210,228,255,0.055)'; og.fillRect(0, by, w, 9); og.fillRect(0, by + 2, w, 5); og.globalAlpha = 0.035; og.drawImage(snow[Math.floor(t * 12) & 3], 0, 0); og.globalAlpha = 1;
    // which channel, up in the corner, for a moment after it changes
    if (Q.all.length > 1 && Q.f < 0 && Q.u > 0.14 && Q.u < 1.5) { const c = `CH ${Q.i + 1}`, cx = w - 3 - T.width(c); og.fillStyle = 'rgba(0,0,0,0.55)'; og.fillRect(cx - 2, 1, T.width(c) + 4, 7); T.draw(og, c, cx, 2, '#7dff8f'); }
    og.drawImage(glass, 0, 0);
    g.drawImage(out, x, y);
    // the room in the glass: the window's light lying across it by day, hardly anything at night
    g.fillStyle = `rgba(255,255,255,${0.075 - 0.045 * nt})`; for (let j = 1; j < h - 1; j++) { const X = Math.floor((h - j) * 0.62); g.fillRect(x + 1 + Math.max(0, X - 9), y + j, Math.min(X + 1, 10), 1); if (X + 5 < w) g.fillRect(x + X + 5, y + j, 3, 1); }
    if (box) { g.fillStyle = '#7fe08a'; g.globalAlpha = 0.85; g.fillRect(box[0] + box[2] - 6, box[1] + box[3] - 4, 1, 1); g.globalAlpha = 1; }
  }
  return { plate, tv, tick, glow: () => state.glow, draw5, width5, pages, small };
})();
if (typeof module !== 'undefined') module.exports = GYMSCREEN;
