/* FORGE wardrobe. Every garment is a real 3D shell round the avatar body, built from the same primitives as
   the body and drawn by the same renderer, so clothes turn with the figure, bend with every pose, take the
   room's light and stay consistent from every angle.

   Layers, inside out: body -> trousers (seat + two legs) -> top -> jacket. Each layer's cross-section is the
   larger of its own cut (boxy, cropped, wide...) and the layer under it plus a little ease, so nothing ever
   pokes through. Arms hanging beside a bulky layer are nudged out a touch, and the layer is pressed in where
   the arm rests, so sleeves read in front of the body instead of sinking into it.

   Detail lines (zips, seams, pockets, piping, stripes) are boundaries between id regions on a surface: wherever
   two ids meet on screen exactly one pixel of line is drawn, so lines stay crisp and unbroken at any angle. */
const WEAR = (() => {
  const A = (typeof AV !== 'undefined') ? AV : require('./av3.js');
  const F = (typeof FIG !== 'undefined') ? FIG : require('./fig.js');
  const { R, P } = A; const V = F.V, bump = F.bump;
  const RG = { TOP2: 22, TOPL: 23, OUT: 24, OUT2: 25, OUTT: 26, OUTL: 27, BRASS: 28, SILVER: 29, BOT2: 30, BOTL: 31, BOTF: 32, BOX: 33, BOX2: 34, PR1: 35, PR2: 36, PR3: 37, PR4: 38, OUTF: 39, OLIN: 40, TOPF: 41, OUT3: 42, PATCH: 43, PATCH2: 44, BELT: 45, FUR: 46, FUR2: 47, SNAP: 48, RIBL: 49 };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  // superellipse radius toward angle phi (0 = front): n = 2 is an ellipse, higher is boxier
  function sup(phi, rx, rf, rb, n) { const s = Math.abs(Math.sin(phi)), c = Math.abs(Math.cos(phi)), rz = Math.cos(phi) >= 0 ? rf : rb; const a = Math.pow(s / rx, n) + Math.pow(c / rz, n); return a > 0 ? Math.pow(a, -1 / n) : Math.max(rx, rz); }
  // the same superellipse asked for at many angles: tabulate it once (241 angles, linear in between)
  const TN = 240, TW = (2 * Math.PI) / TN;
  function supTab(rx, rf, rb, n) { const t = new Float32Array(TN + 1); for (let k = 0; k <= TN; k++) t[k] = sup(-Math.PI + k * TW, rx, rf, rb, n); return (phi) => { let f = (phi + Math.PI) / TW; if (f < 0) f = 0; if (f > TN - 1e-6) f = TN - 1e-6; const k = Math.floor(f); return t[k] + (t[k + 1] - t[k]) * (f - k); }; }
  // garment rows are kept at half that resolution (3 degrees): plenty for cloth, half the work
  const RN = 120, RW = (2 * Math.PI) / RN;
  const rowAt = (t, phi) => { let f = (phi + Math.PI) / RW; if (f < 0) f = 0; if (f > RN - 1e-6) f = RN - 1e-6; const k = Math.floor(f); return t[k] + (t[k + 1] - t[k]) * (f - k); };
  const tabAt = (t, phi) => { let f = (phi + Math.PI) / TW; if (f < 0) f = 0; if (f > TN - 1e-6) f = TN - 1e-6; const k = Math.floor(f); return t[k] + (t[k + 1] - t[k]) * (f - k); };
  // far hit of a ray from the slice centre with an ellipse (cross-section of a muscle form)
  function ellRay(sn, c, ex, ez, ax, az) { const A2 = (sn / ax) ** 2 + (c / az) ** 2, B2 = -2 * ((sn * ex) / (ax * ax) + (c * ez) / (az * az)), C2 = (ex / ax) ** 2 + (ez / az) ** 2 - 1; const D = B2 * B2 - 4 * A2 * C2; if (D < 0) return 0; return Math.max(0, (-B2 + Math.sqrt(D)) / (2 * A2)); }
  const hash = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function vnoise(x, y, z) { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf); let s = 0; for (let k = 0; k < 8; k++) { const dx = k & 1, dy = (k >> 1) & 1, dz = (k >> 2) & 1; s += hash(xi + dx, yi + dy, zi + dz) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w); } return s; }

  // ================================================================== PRINTS (original pixel graphics, 7 px wide)
  const PRINTS = {
    flame: { n: 'Flame', map: ['.r..r..', '.rr.rr.', 'rryrryr', 'ryyyyyr', 'ryyoyyr', '.ryoyr.', '..rrr..'], col: { r: '#e5462e', y: '#f4a428', o: '#fde68a' } },
    star: { n: 'Star', map: ['...o...', '...o...', '..ooo..', 'ooowooo', '..ooo..', '.oo.oo.', '.o...o.'], col: { o: 'ink', w: 'pop' } },
    spiral: { n: 'Spiral', map: ['.ooooo.', 'o.....o', 'o.ooo.o', 'o.o.o.o', 'o..oo.o', '.o....o', '..oooo.'], col: { o: 'ink' } },
    rose: { n: 'Rose', map: ['..rrr..', '.rRrRr.', '.rrRrr.', '..rrr..', '.g.g...', '..gg.g.', '...g...'], col: { r: '#cf3242', R: '#8c1a28', g: '#3f8a47' } },
    skull: { n: 'Skull', map: ['.wwwww.', 'wwwwwww', 'wkkwkkw', 'wwwwwww', '.ww.ww.', '.wwwww.', '.w.w.w.'], col: { w: '#ecebe4', k: '#1c1c20' } },
    sunset: { n: 'Sunset', map: ['..yyy..', '.yyyyy.', 'ooooooo', '.......', 'rrrrrrr', '.......', 'ppppppp'], col: { y: '#f6c945', o: '#f08a32', r: '#e04b4b', p: '#8b5cf6' } },
    bolt: { n: 'Bolt', map: ['....yy.', '...yy..', '..yy...', '.yyyyy.', '...yy..', '..yy...', '.yy....'], col: { y: '#f5c542' } },
    barbell: { n: 'Barbell', map: ['.......', 'a.....a', 'aa...aa', 'aaoooaa', 'aa...aa', 'a.....a', '.......'], col: { a: 'pop', o: 'ink' } },
  };
  const PRINT_IDS = Object.keys(PRINTS);
  // plaid: 4-unit checks, a 2-wide dark band each way (darkest where they cross) and a thin light overcheck line
  function plaid(u, v, RS) {
    const a = (((u % 4) + 4) % 4), b = (((v % 4) + 4) % 4);
    const bu = a < 2, bv = b < 2;
    if ((a > 2.55 && a < 3.4) || (b > 2.55 && b < 3.4)) return [RS.l, bu || bv ? 1 : 0];
    if (bu && bv) return [RS.a, 0];
    if (bu || bv) return [RS.m, 1];
    return [RS.m, 0];
  }
  const TINY = { dot: ['.o.', 'ooo'], emblem: ['ooo.', '.ooo'] };

  // fur: short tufts, two pixels long, some catching the light and some in shade (u across, v down the cloth)
  function tuft(u, v) { const cu = Math.floor(u / 2), w = v + (cu & 1), cv = Math.floor(w / 2), h = hash(cu, cv, 7), a = Math.floor(u) - 2 * cu, b = Math.floor(w) - 2 * cv; if (a !== b) return 0; return h < 0.42 ? -1 : h > 0.64 ? 1 : 0; }
  // leather: long folds, each a bright ridge with a dark valley beside it
  const FOLDS_F = [[2.0, -30.6, 4.6, -26.4], [5.6, -27.2, 2.6, -22.4], [3.0, -21.9, 4.4, -20.4]], FOLDS_B = [[1.4, -30.4, 3.2, -25.2], [4.9, -28.6, 3.4, -22.0]];
  function crease(x, yy, front) {
    const ax = Math.abs(x), o = x > 0 ? 0 : 0.7, L = front ? FOLDS_F : FOLDS_B;
    for (const [x0, y0, x1, y1] of L) { const u = (yy - y0 - o) / (y1 - y0); if (u < 0 || u > 1) continue; const d = ax - (x0 + (x1 - x0) * u); if (Math.abs(d) < 0.5) return -1; if (d > 0.5 && d < 1.5 && u > 0.15) return 1; }
    return 0;
  }
  // lettering for chests, drawn at true pixel size: [seen straight on, seen turned]
  const DIG = { 0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'], 6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '..#', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'] };
  const numOf = (cfg) => { const n = cfg.num; return Number.isInteger(n) && n >= 0 && n < 100 ? n : 26; };
  const digits = (n) => String(n).padStart(2, '0');
  const WORDS = {
    lift: [['#..#.###.###', '#..#.#....#.', '#..#.##...#.', '##.#.#....#.'], ['#..#.##.###', '#..#.#...#.', '#..#.##..#.', '##.#.#...#.']],
    fit: [['####.##.####', '##...##..##.', '###..##..##.', '##...##..##.'], ['###.#.###', '#...#..#.', '##..#..#.', '#...#..#.']],
  };

  // ================================================================== GARMENTS
  // ways (colourways): m main, t trim/rib, a second colour, l lines (piping, strings, stitching), f fade, k lining, z metal ('b' brass, 's' silver)
  const BASIC = [['White', '#e9eaee'], ['Black', '#222428'], ['Heather', '#a3a7ae'], ['Navy', '#28344f'], ['Forest', '#2b5a3d'], ['Brick', '#a3482f'], ['Sky', '#93b8db'], ['Cream', '#ebe1cb'], ['Blue', '#3b82f6'], ['Red', '#ef4444'], ['Green', '#16a34a'], ['Purple', '#8b5cf6'], ['Orange', '#f97316'], ['Pink', '#ec4899']].map(([n, m]) => ({ n, m }));
  const WINDWAYS = [{ n: 'Grey', m: '#7d827e', l: '#f1f1ee' }, { n: 'Black', m: '#1f2023', l: '#f0f0f0' }, { n: 'Navy', m: '#27304b', l: '#ece3cf' }, { n: 'Olive', m: '#5d6447', l: '#ece3cf' }, { n: 'Retro', m: '#1f2023', a: '#2aa6a6', a2: '#7650c4', l: '#f0f0f0' }, { n: 'Red block', m: '#27304b', a: '#c3333c', l: '#f0f0f0' }];
  const TOPS = {
    tee: { n: 'Tee', y0: -33.5, dip: 1.1, collarH: 0.75, hem: -18.4, ease: 0.38, drape: 0.93, bulk: 0.2, logo: 'F', sleeve: { type: 'short', T: 0.56, ease: 0.48, flare: 0.25, cap: 0.1, hemLine: true }, ways: BASIC },
    graphic: { n: 'Graphic tee', y0: -33.6, dip: 1.0, collarH: 0.85, hem: -18.0, ease: 0.62, drape: 1.0, box: 0.45, n2: 2.4, bulk: 0.5, print: true, sleeve: { type: 'short', T: 0.7, ease: 0.78, flare: 0.5, cap: 0.5, hemLine: true }, ways: [{ n: 'Vintage black', m: '#2b2b30' }, { n: 'White', m: '#ecebe7' }, { n: 'Washed grey', m: '#7e8188' }, { n: 'Cream', m: '#e7dcc4' }, { n: 'Brick', m: '#9d4636' }, { n: 'Washed navy', m: '#33405d' }, { n: 'Sage', m: '#8e9b80' }] },
    boxy: { n: 'Boxy tee', y0: -33.6, dip: 0.9, collarH: 1.05, hem: -21.2, ease: 0.78, drape: 1.06, box: 1, n2: 2.8, bulk: 1.0, straight: true, sleeve: { type: 'short', T: 0.95, ease: 1.0, flare: 0.85, cap: 0.9 }, ways: [{ n: 'Clay', m: '#b8775e' }, { n: 'Bone', m: '#e5dccb' }, { n: 'Black', m: '#222327' }, { n: 'Ash', m: '#a6a9ad' }, { n: 'Sage', m: '#899a7c' }, { n: 'Chocolate', m: '#5b4032' }, { n: 'Navy', m: '#29334c' }, { n: 'Butter', m: '#eedc9c' }] },
    babytee: { n: 'Baby tee', y0: -33.4, dip: 1.4, collarH: 0.7, hem: -24.6, ease: 0.26, drape: 0.82, bulk: 0, ringer: true, sleeve: { type: 'short', T: 0.42, ease: 0.3, flare: 0, cap: 0, band: 0.7 }, ways: [{ n: 'White / black', m: '#f0f0f2', t: '#1f2024' }, { n: 'Baby pink', m: '#f6bccb', t: '#fbe7ec' }, { n: 'Baby blue', m: '#bcd6f2', t: '#2c3e66' }, { n: 'Cream / brown', m: '#ece2cc', t: '#6b4a35' }, { n: 'Black / white', m: '#202125', t: '#eeeeef' }, { n: 'Cherry', m: '#b8303b', t: '#f3e9e1' }, { n: 'Lilac', m: '#cdb9e6', t: '#6b4f99' }] },
    hoodie: { n: 'Hoodie', y0: -33.6, dip: 0.3, hem: -17.0, ease: 0.86, drape: 1.05, box: 0.65, n2: 2.4, rib: 1.15, ribIn: 0.35, bulk: 0.9, hood: 'full', strings: 'long', pocket: 'kangaroo', logo: 'dot', sleeve: { type: 'long', ease: 0.95, flare: 0.3, cap: 0.8, cuff: 0.85, bunch: 0.55 }, ways: [{ n: 'Oat', m: '#e3d1b6' }, { n: 'Heather', m: '#9ea2a9' }, { n: 'Black', m: '#202125' }, { n: 'Navy', m: '#28314b' }, { n: 'Forest', m: '#2d4c37' }, { n: 'Mocha', m: '#6c5040' }, { n: 'Dusty rose', m: '#d6a2a4' }, { n: 'Brick', m: '#9f4b3b' }] },
    // the men's cropped pullover: boxy, dropped shoulders, cut at the waistband with a deep rib
    boxhood: { n: 'Cropped hoodie', y0: -33.6, dip: 0.3, hem: -20.8, ease: 0.82, drape: 1.06, box: 0.95, n2: 2.6, straight: true, rib: 1.15, ribIn: 0.35, bulk: 1.0, hood: 'full', strings: 'long', pocket: 'kangaroo', sleeve: { type: 'long', ease: 1.1, flare: 0.45, cap: 1.0, cuff: 0.9, bunch: 0.6 }, ways: [{ n: 'Washed black', m: '#2c2c30' }, { n: 'Heather', m: '#a2a5ab' }, { n: 'Faded brick', m: '#b25a5c' }, { n: 'Olive', m: '#646a4b' }, { n: 'Cream', m: '#e5dac6' }, { n: 'Navy', m: '#2c3651' }, { n: 'Mocha', m: '#6c5040' }, { n: 'Sage', m: '#93a186' }] },
    crophood: { n: 'Crop top hoodie', y0: -33.5, dip: 0.3, hem: -23.6, ease: 0.5, drape: 0.95, rib: 0.9, ribIn: 0.25, bulk: 0.3, hood: 'small', strings: 'short', sleeve: { type: 'long', ease: 0.62, flare: 0.15, cap: 0.3, cuff: 0.8, bunch: 0.4 }, ways: [{ n: 'Heather', m: '#a7abb2' }, { n: 'Black', m: '#222326' }, { n: 'Baby pink', m: '#f2b5c5' }, { n: 'Sage', m: '#9fb092' }, { n: 'Lilac', m: '#c6b3e3' }, { n: 'Cream', m: '#ece3d0' }, { n: 'Cherry', m: '#b7313c' }] },
    knit: { n: 'Knit crop', y0: -33.6, dip: 0.9, collarH: 0.8, hem: -24.0, ease: 0.46, drape: 0.96, rib: 0.8, ribIn: 0.2, bulk: 0.3, stripes: true, motif: 'spiral', sleeve: { type: 'long', ease: 0.56, flare: 0.1, cap: 0.3, cuff: 0.9, bunch: 0.3 }, ways: [{ n: 'Black / white', m: '#1d1d20', a: '#efefef' }, { n: 'Brown / cream', m: '#5d4031', a: '#eadfc8' }, { n: 'Navy / white', m: '#26314f', a: '#eceeef' }, { n: 'Pink / brown', m: '#f0b3c2', a: '#5d4031' }, { n: 'Red / black', m: '#b52f36', a: '#1d1d20' }] },
    plaid: { n: 'Plaid shirt', y0: -33.6, dip: 1.7, hem: -17.6, ease: 0.8, drape: 1.03, box: 0.75, n2: 2.4, bulk: 0.8, plaid: true, collar: 'point', placket: true, sleeve: { type: 'long', ease: 0.85, flare: 0.2, cap: 0.7, cuff: 0.9, bunch: 0.25, button: true }, ways: [{ n: 'Brown', m: '#6b4d38', a: '#3b2a20', l: '#b08d64' }, { n: 'Buffalo', m: '#b2262e', a: '#1c1c1f', l: '#d24a50' }, { n: 'Forest', m: '#2f5240', a: '#1f2a44', l: '#d9b84a' }, { n: 'Grey', m: '#8a8d92', a: '#2a2b2f', l: '#e4e4e6' }, { n: 'Navy', m: '#2b3a5e', a: '#16203a', l: '#d6dbe6' }] },
    // open-knit polo in wide bands, the word sitting on the widest one
    polo: { n: 'Knit polo', y0: -33.6, dip: 1.5, hem: -17.4, ease: 0.8, drape: 1.02, box: 0.85, n2: 2.6, bulk: 0.9, bands: [[-31.0, 0], [-29.0, 1], [-27.0, 0], [-23.0, 1], [-21.0, 0], [-19.0, 1], [0, 0]], collar: 'polo', tab: true, word: 'fit', under: true, sleeve: { type: 'short', T: 0.92, ease: 0.95, flare: 0.8, cap: 0.7, bands: true }, ways: [{ n: 'Blue / white', m: '#eeeae2', a: '#2263b3', t: '#f4f1ea', p: '#f0b02c' }, { n: 'Forest / cream', m: '#ece3cf', a: '#245240', t: '#f2ead8', p: '#e9b64a' }, { n: 'Burgundy / pink', m: '#efc9cc', a: '#7a2436', t: '#f6dfe0', p: '#fbf1e6' }, { n: 'Black / bone', m: '#e4dccb', a: '#26262a', t: '#ece5d6', p: '#d8492f' }, { n: 'Navy / sky', m: '#bcd3ea', a: '#22335a', t: '#dce8f3', p: '#f6f2e8' }, { n: 'Orange / cream', m: '#f0e4cc', a: '#cf6326', t: '#f6eddb', p: '#2c2420' }] },
    // heavy long sleeve with fine pinstripes round it
    pin: { n: 'Striped long sleeve', y0: -33.6, dip: 1.0, collarH: 0.95, hem: -17.8, ease: 0.78, drape: 1.02, box: 0.8, n2: 2.6, bulk: 0.9, pins: 2.9, sleeve: { type: 'long', ease: 0.95, flare: 0.3, cap: 0.8, cuff: 1.1, bunch: 0.35 }, ways: [{ n: 'Charcoal', m: '#2f3135', l: '#d9dadd' }, { n: 'Cream', m: '#ebe2cf', l: '#3a3a3e' }, { n: 'Navy', m: '#26314f', l: '#cfd8e6' }, { n: 'Forest', m: '#27493a', l: '#e2dcc4' }, { n: 'Burgundy', m: '#5e2430', l: '#e8c9c4' }, { n: 'Grey', m: '#9a9da3', l: '#2b2c30' }, { n: 'Brown', m: '#553d2f', l: '#e0c9a6' }] },
    // retro football jersey: up-and-down stripes, a deep collar and your number
    jersey: { n: 'Retro jersey', y0: -33.6, dip: 2.0, hem: -17.4, ease: 0.8, drape: 1.02, box: 0.85, n2: 2.6, bulk: 0.9, vert: true, collar: 'polo', vneck: true, number: true, script: true, badge: true, sleeve: { type: 'short', T: 0.92, ease: 0.95, flare: 0.8, cap: 0.7, vert: true }, ways: [{ n: 'Rose / cream', m: '#e6b3b4', a: '#efe1cd', t: '#c9777f', p: '#bb6470', l: '#fbf7f2' }, { n: 'Sky / white', m: '#a5c8e6', a: '#eef2f4', t: '#4a7fb3', p: '#2d5f97', l: '#ffffff' }, { n: 'Red / black', m: '#b52b33', a: '#232226', t: '#232226', p: '#f0ebe2', l: '#f7d9a0' }, { n: 'Green / cream', m: '#3d7a57', a: '#ebe2cb', t: '#265240', p: '#1f4434', l: '#fbf7ee' }, { n: 'Navy / gold', sw: '#e0ad45', m: '#28355b', a: '#33446f', t: '#e0ad45', p: '#eab94f', l: '#f7f1e2' }, { n: 'Lilac / cream', m: '#c4b0df', a: '#efe6da', t: '#7f62ad', p: '#6f529d', l: '#ffffff' }] },
    tank: { n: 'Tank', legacy: true, ways: BASIC },
    crop: { n: 'Crop tank', legacy: true, ways: BASIC },
  };
  const OUTERS = {
    zipcrop: { n: 'Crop zip-up', opens: 2.2, y0: -33.6, dip: 0.3, hem: -20.6, ease: 0.72, drape: 1.05, box: 0.9, n2: 2.6, straight: true, rib: 1.1, ribIn: 0.35, bulk: 1.0, open: { y: -28.0, w: 2.2 }, zip: 's', hood: 'full', strings: 'knot', pocket: 'split', sleeve: { type: 'long', ease: 1.1, flare: 0.45, cap: 1.0, cuff: 0.9, bunch: 0.65 }, ways: [{ n: 'Faded brick', m: '#b25a5c' }, { n: 'Washed black', m: '#2c2c30' }, { n: 'Heather', m: '#a2a5ab' }, { n: 'Olive', m: '#646a4b' }, { n: 'Navy', m: '#2c3651' }, { n: 'Cream', m: '#e5dac6' }, { n: 'Mauve', m: '#8f6a78' }] },
    work: { n: 'Work jacket', opens: 2.2, y0: -33.7, dip: 0.3, hem: -18.6, ease: 0.95, drape: 1.04, box: 0.85, n2: 2.5, rib: 1.0, ribIn: 0.45, bulk: 1.2, open: { y: -29.8, w: 2.0 }, zip: 'b', hood: 'lined', pocket: 'work', patch: true, sleeve: { type: 'long', ease: 1.15, flare: 0.2, cap: 1.0, cuff: 0.95, bunch: 0.35 }, ways: [{ n: 'Hamilton brown', m: '#9c6b3b', k: '#3b2b21', t: '#8a5d33', p: '#d97a2b' }, { n: 'Black', m: '#29292d', k: '#48484c', p: '#d97a2b' }, { n: 'Moss', m: '#5f6443', k: '#2f2b22', p: '#d97a2b' }, { n: 'Navy', m: '#2d3652', k: '#1d2131', p: '#d97a2b' }, { n: 'Gravel', m: '#8b8982', k: '#3a3936', p: '#d97a2b' }, { n: 'Natural', m: '#d8c8a5', k: '#5b4a3a', p: '#d97a2b' }] },
    bomber: { n: 'Bomber', opens: 2.2, y0: -33.4, dip: 0, hem: -20.2, ease: 1.05, drape: 1.06, box: 0.6, rib: 1.1, ribIn: 0.95, blouse: 0.85, bulk: 1.2, zip: 's', collar: 'rib', sheen: true, sleeve: { type: 'long', ease: 1.2, flare: 0.2, cap: 0.6, cuff: 1.0, bunch: 0.6, pocket: true }, ways: [{ n: 'Sage', m: '#6e7a5b', k: '#e8742c', t: '#4f5843' }, { n: 'Black', m: '#1f2024', k: '#e8742c', t: '#18191c' }, { n: 'Navy', m: '#28314d', k: '#e8742c', l: '#e3d7bf' }, { n: 'Burgundy', m: '#5c2431', k: '#2b2b2e', l: '#e3d7bf' }, { n: 'Cream', m: '#e3d7bf', k: '#5b4636', t: '#5b4636', l: '#e3d7bf' }, { n: 'Grey', m: '#8d9096', k: '#e8742c' }] },
    denim: { n: 'Denim jacket', opens: 2.0, y0: -33.6, dip: 0.3, hem: -18.8, ease: 0.86, drape: 1.02, box: 0.85, n2: 2.6, band: 1.0, bulk: 1.0, open: { y: -30.6, w: 1.7 }, buttons: true, collar: 'point', pocket: 'flap', denim: true, sleeve: { type: 'long', ease: 1.0, flare: 0.15, cap: 0.8, cuff: 1.0, bunch: 0.2, button: true }, ways: [{ n: 'Light wash', m: '#8cacce', f: '#b7cde4', z: 'b' }, { n: 'Mid blue', m: '#5a7ea9', f: '#86a5c9', z: 'b' }, { n: 'Dark rinse', m: '#2d3d62', f: '#43577f', l: '#c9974e', z: 'b' }, { n: 'Washed black', m: '#3a3b41', f: '#5d5f66', z: 's' }, { n: 'Sherpa', m: '#5a7ea9', f: '#86a5c9', a: '#efe6d3', z: 'b', sherpa: true }, { n: 'Ecru', m: '#e2d8c3', f: '#efe8da', z: 'b' }] },
    wind: { n: 'Windbreaker', opens: 2.1, y0: -33.4, dip: 0, hem: -20.4, ease: 1.0, drape: 1.05, box: 0.5, rib: 0.9, ribIn: 0.65, blouse: 0.6, bulk: 1.1, zip: 's', collar: 'stand', piping: true, emblem: true, sheen: true, sleeve: { type: 'long', ease: 1.1, flare: 0.2, cap: 0.6, cuff: 0.8, bunch: 0.65, raglan: true }, ways: WINDWAYS },
  };
  const LEATHER = { leather: true, sheen: true };
  Object.assign(OUTERS, {
    // plush all over, ribbed at the hem and cuffs
    fur: { n: 'Fur hoodie', y0: -33.6, dip: 0.3, hem: -19.3, ease: 1.0, drape: 1.05, box: 0.8, n2: 2.5, rib: 1.1, ribIn: 0.5, bulk: 1.25, fur: true, open: { y: -30.6, w: 1.7 }, zip: 's', hood: 'full', opens: 2.3, startOpen: true, sleeve: { type: 'long', ease: 1.25, flare: 0.3, cap: 1.0, cuff: 1.0, bunch: 0.55 }, ways: [{ n: 'Caramel', m: '#a78462', t: '#8a6a4c', k: '#6d5139' }, { n: 'Taupe', m: '#a39285', t: '#8d7c70', k: '#6a5b51' }, { n: 'Black', m: '#2d2c30', t: '#222226', k: '#161619' }, { n: 'Cream', m: '#e4d8c3', t: '#cfc0a6', k: '#a9977a' }, { n: 'Chocolate', m: '#5d4335', t: '#4a3429', k: '#33231b' }, { n: 'Grey', m: '#8b8d93', t: '#74767c', k: '#505258' }, { n: 'Rose', m: '#d3a3a8', t: '#bb878d', k: '#935f67' }] },
    // team jacket in leather: big letters, two bands and your number on the sleeve, striped ribs
    varsity: { n: 'Leather varsity', ...LEATHER, y0: -33.6, dip: 0.3, hem: -19.1, ease: 0.95, drape: 1.05, box: 0.85, n2: 2.6, rib: 2.1, ribIn: 0.5, ribLine: true, bulk: 1.15, snaps: true, open: { y: -31.0, w: 1.4 }, collar: 'point', word: 'lift', script: true, spine: true, opens: 2.2, sleeve: { type: 'long', ease: 1.15, flare: 0.25, cap: 0.95, cuff: 1.75, bunch: 0.5, team: true }, ways: [{ n: 'Black / bone', m: '#2a2829', a: '#ece0cd', t: '#232122', p: '#c2283a' }, { n: 'Chocolate / cream', m: '#47302a', a: '#ead9bd', t: '#38251f', p: '#d08a2e' }, { n: 'Navy / white', m: '#24304f', a: '#eceff2', t: '#1b2540', p: '#c93440' }, { n: 'Forest / cream', m: '#234234', a: '#ebe0c6', t: '#1a3328', p: '#d8a035' }, { n: 'Burgundy / bone', m: '#5a1f2b', a: '#ecdfcb', t: '#461721', p: '#dc9d3a' }, { n: 'Bone / black', m: '#ded2bd', a: '#29282a', t: '#cfc1a9', p: '#c2283a' }] },
    // distressed leather with a thick fur edge on the hood and a gathered waist
    trapper: { n: 'Fur-trim leather', ...LEATHER, y0: -33.6, dip: 0.3, hem: -19.6, ease: 1.1, drape: 1.06, box: 0.75, n2: 2.5, rib: 1.6, ribIn: 0.6, gather: true, blouse: 0.45, bulk: 1.3, zip: 's', open: { y: -32.4, w: 1.0 }, hood: 'fur', pocket: 'curve', worn: true, opens: 2.2, sleeve: { type: 'long', ease: 1.3, flare: 0.25, cap: 1.0, cuff: 1.25, bunch: 0.7, plain: true, seamed: true }, ways: [{ n: 'Dark brown', m: '#42322b', f: '#7d6350', k: '#2a2325', h: '#b48f62', sw: '#b48f62', h2: '#5a4030' }, { n: 'Black', m: '#28282b', f: '#5b5b60', k: '#1a1a1d', h: '#9c8d7c', sw: '#9c8d7c', h2: '#40362e' }, { n: 'Tan', m: '#9a6c43', f: '#c79a6a', k: '#4b3524', h: '#eadcc2', sw: '#eadcc2', h2: '#b39a74' }, { n: 'Oxblood', m: '#592329', f: '#8f4b4c', k: '#2b1518', h: '#3a3134', sw: '#3a3134', h2: '#201b1e' }, { n: 'Olive', m: '#4b4c36', f: '#7b7b58', k: '#2a2a20', h: '#c2a477', sw: '#c2a477', h2: '#6b5136' }, { n: 'Stone', m: '#b9ab97', f: '#dbd0bf', k: '#6d6152', h: '#efe6d6', sw: '#efe6d6', h2: '#b8a88f' }] },
    // leather cut like a zip hoodie, a row of studs down each arm and across the back
    studs: { n: 'Studded hoodie', ...LEATHER, y0: -33.6, dip: 0.3, hem: -19.8, ease: 0.98, drape: 1.05, box: 0.85, n2: 2.5, rib: 1.2, ribIn: 0.5, gather: true, bulk: 1.15, open: { y: -28.4, w: 2.2 }, zip: 's', hood: 'full', strings: 'long', stringCol: 'dark', pocket: 'split', studs: true, backArt: true, opens: 2.3, sleeve: { type: 'long', ease: 1.15, flare: 0.3, cap: 1.0, cuff: 1.0, bunch: 0.6, plain: true, raglanCut: true }, ways: [{ n: 'Black', m: '#2b2c2d', k: '#17181a', l: '#121315' }, { n: 'Espresso', m: '#3f2f29', k: '#221815', l: '#1a1210' }, { n: 'Ash', m: '#6a6c6e', k: '#38393c', l: '#26272a' }, { n: 'Oxblood', m: '#561f26', k: '#2a0f13', l: '#1e0a0d' }, { n: 'Cobalt', m: '#27437c', k: '#14223f', l: '#0f1a31' }, { n: 'Cream', m: '#e2d8c6', k: '#9c8f7a', l: '#f7f2e8' }] },
    // a worn-in pilot's jacket: shirt collar, slanted flap pockets, brass everywhere
    flight: { n: 'Flight jacket', ...LEATHER, y0: -33.6, dip: 0.3, hem: -19.3, ease: 1.05, drape: 1.06, box: 0.8, n2: 2.5, rib: 1.35, ribIn: 0.6, blouse: 0.3, bulk: 1.25, zip: 'b', open: { y: -31.0, w: 1.5 }, collar: 'point', pocket: 'slant', studPatch: true, worn: true, opens: 2.2, startOpen: true, sleeve: { type: 'long', ease: 1.25, flare: 0.2, cap: 1.0, cuff: 1.2, bunch: 0.55, pocket: true }, ways: [{ n: 'Worn brown', m: '#40302a', f: '#6f4f3b', t: '#222123', p: '#5a3b28', z: 'b' }, { n: 'Black', m: '#29282a', f: '#5e5a56', t: '#1d1d20', p: '#3a3432', z: 'b' }, { n: 'Cognac', m: '#8c5429', f: '#c28748', t: '#3a261a', p: '#6a3d1d', z: 'b' }, { n: 'Olive', m: '#4c4d38', f: '#80805c', t: '#2a2b22', p: '#37372a', z: 'b' }, { n: 'Midnight', m: '#25304a', f: '#506084', t: '#181f33', p: '#18203a', z: 'b' }, { n: 'Sand', m: '#c2a57c', f: '#e2cba6', t: '#6b563c', p: '#97794f', z: 'b' }] },
  });
  const BOTTOMS = {
    shorts: { n: 'Shorts', legacy: true, ways: BASIC },
    leggings: { n: 'Leggings', legacy: true, ways: BASIC },
    baggy: { n: 'Baggy jeans', rise: -19.9, riseF: -20.4, band: 1.0, hipEase: 0.75, legR: [3.75, 3.6, 3.65], out: 0.55, hem: { L: 1.6, tilt: 0.42, back: 0.55, stack: 1 }, denim: true, low: true, fly: true, jeanPockets: true, ways: [{ n: 'Light vintage', m: '#8ba7c6', f: '#bccfe3' }, { n: 'Mid blue', m: '#4f709b', f: '#7896bd' }, { n: 'Dark indigo', m: '#252f4b', f: '#34436a', l: '#cf9f52' }, { n: 'Washed black', m: '#3b3c42', f: '#696b72' }, { n: 'Washed brown', m: '#7b5b44', f: '#9a7a60', studs: true }, { n: 'Acid flame', m: '#b2c6da', f: '#d4e1ee', a: '#16171b', flame: true }, { n: 'Grey', m: '#8a8d93', f: '#aeb1b6' }] },
    straight: { n: 'Straight jeans', rise: -20.9, band: 0.95, hipEase: 0.42, legR: [0, 0, 2.75], fit: [0.75, 0.7], out: 0.1, hem: { L: 0.9, tilt: 0.3, back: 0.3, stack: 0.35 }, denim: true, fly: true, jeanPockets: true, ways: [{ n: 'Indigo', m: '#2f3f66', f: '#465a85' }, { n: 'Mid blue', m: '#58799f', f: '#7e9cc0' }, { n: 'Light', m: '#9db6d0', f: '#c3d4e6' }, { n: 'Black', m: '#232428', f: '#3a3c42' }, { n: 'Grey', m: '#77797f', f: '#9b9da2' }, { n: 'Ecru', m: '#e2d9c5', f: '#eee8dc' }] },
    sweats: { n: 'Sweats', rise: -21.3, band: 1.2, hipEase: 0.8, legR: [3.6, 3.45, 3.55], out: 0.45, hem: { L: 1.7, tilt: 0.42, back: 0.5, stack: 0.8 }, elastic: true, strings: true, panel: true, ways: [{ n: 'Forest track', m: '#1f4a31', a: '#16171a', l: '#b8d541' }, { n: 'Black track', m: '#1c1d20', l: '#ededed', twin: true }, { n: 'Heather', m: '#9da1a8' }, { n: 'Oat', m: '#e2d0b5' }, { n: 'Navy', m: '#28314c', l: '#e9e9e9' }, { n: 'Brown', m: '#5b4334' }] },
    // balloon-leg sweats: full through the knee, drawn in again at the hem, a seam curving down each front
    barrel: { n: 'Barrel sweats', rise: -21.3, band: 1.2, hipEase: 0.7, legR: [3.65, 4.1, 3.2], out: 1.0, hem: { L: 1.75, tilt: 0.4, back: 0.5, stack: 0.55 }, elastic: true, strings: true, arc: true, ways: [{ n: 'Cobalt', m: '#23508f', l: '#17396b' }, { n: 'Washed black', m: '#303136', l: '#1d1e22' }, { n: 'Ash', m: '#a4a7ad', l: '#7d8087' }, { n: 'Oat', m: '#dccbb0', l: '#b9a585' }, { n: 'Chocolate', m: '#573f32', l: '#3b2920' }, { n: 'Moss', m: '#5c6446', l: '#3f4630' }, { n: 'Burgundy', m: '#642634', l: '#441722' }] },
    cargo: { n: 'Cargos', rise: -20.4, band: 1.0, hipEase: 0.7, legR: [3.55, 3.35, 3.4], out: 0.4, hem: { L: 1.5, tilt: 0.4, back: 0.45, stack: 0.8 }, cargo: true, fly: true, ways: [{ n: 'Olive', m: '#5b6242' }, { n: 'Khaki', m: '#b29f7b' }, { n: 'Black', m: '#232428' }, { n: 'Charcoal', m: '#4b4d52' }, { n: 'Camo', m: '#626b47', a: '#3b3a2b', f: '#8e8158', l: '#25241f', camo: true }, { n: 'Sand', m: '#cdbb97' }] },
    // nylon parachute pants: baggy, cargo pockets, the hem cinched by a toggle so the leg balloons above it
    para: { n: 'Parachute pants', rise: -20.8, band: 1.1, hipEase: 0.85, legR: [3.7, 3.6, 3.55], out: 0.45, hem: { L: 0.55, tilt: 0.06, back: 0.15, stack: 0.55, cinch: 2.45 }, cargo: true, elastic: true, strings: true, sheen: true, ways: [{ n: 'Black', m: '#1d1e22', l: '#e9e9ec' }, { n: 'Olive', m: '#59603f', l: '#1d1e22' }, { n: 'Silver', m: '#a8adb6', l: '#1d1e22' }, { n: 'Khaki', m: '#b8a37c', l: '#1d1e22' }, { n: 'Navy', m: '#27304b', l: '#e9e9ec' }, { n: 'Grey', m: '#6c7077', l: '#1d1e22' }] },
    jorts: { n: 'Jorts', rise: -19.9, riseF: -20.4, band: 1.0, hipEase: 0.8, legR: [3.75, 3.75, 3.85], out: 0.5, cut: 0.4, denim: true, low: true, fly: true, jeanPockets: true, socks: -8.2, ways: [{ n: 'Washed black', m: '#35363c', f: '#5e6068' }, { n: 'Light vintage', m: '#8ca8c7', f: '#bccfe3' }, { n: 'Mid blue', m: '#53749f', f: '#7c99be' }, { n: 'Dark indigo', m: '#252f4b', f: '#34436a', l: '#cf9f52' }, { n: 'Washed brown', m: '#7b5b44', f: '#9a7a60' }] },
    wind: { n: 'Wind pants', rise: -21.3, band: 1.1, hipEase: 0.8, legR: [3.55, 3.5, 3.65], out: 0.5, hem: { L: 1.7, tilt: 0.42, back: 0.5, stack: 0.9 }, elastic: true, strings: true, piping: true, sheen: true, pleats: true, ways: WINDWAYS },
  };
  const BOXERS = [{ n: 'Grey band', m: '#b8bbc1', l: '#2a2b30' }, { n: 'Black band', m: '#1f2024', l: '#ececef' }, { n: 'White band', m: '#eff0f2', l: '#26272b' }, { n: 'Red band', m: '#b32d35', l: '#f2f2f2' }, { n: 'Navy band', m: '#26314e', l: '#ececec' }];

  // the colourway a slot is wearing (index), falling back to a plain colour for older saved looks
  const isWornOpen = (cfg) => { const g = OUTERS[cfg.outer]; return !!(g && g.opens && (cfg.outerOpen != null ? cfg.outerOpen : g.startOpen)); };
  function way(cfg, slot) {
    const id = cfg[slot], defs = slot === 'top' ? TOPS : slot === 'outer' ? OUTERS : BOTTOMS, g = defs[id]; if (!g) return null;
    const k = cfg[slot + 'Way'];
    if (k != null && g.ways[k]) return g.ways[k];
    const legacy = slot === 'top' ? cfg.topColor : slot === 'bottom' ? cfg.bottomColor : cfg.outerColor;
    if (legacy && !g.ways[0].p) return { n: 'Custom', m: legacy }; // (a print or a number needs its own set of colours)
    return g.ways[0];
  }
  const lum = (hex) => A.rgb2hsl(A.hex2(hex))[2];
  const shade = (hex, dl) => F.shade(hex, dl);

  // ================================================================== PALETTE
  function palette(cfg, pal) {
    const ramp = A.ramp;
    const tw = TOPS[cfg.top] && !TOPS[cfg.top].legacy ? way(cfg, 'top') : null;
    if (tw) {
      pal[R.TOP] = ramp(tw.m); pal[R.TRIM] = ramp(tw.t || shade(tw.m, lum(tw.m) > 0.8 ? -0.07 : -0.05));
      pal[RG.TOP2] = ramp(tw.a || shade(tw.m, -0.16)); pal[RG.TOPL] = ramp(tw.l || (lum(tw.m) > 0.7 ? shade(tw.m, -0.24) : '#ecebe7')); pal[RG.TOPF] = ramp(tw.f || shade(tw.m, 0.06));
      // print colours: 'ink' contrasts with the shirt, 'pop' is the wearer's accent
      const pr = PRINTS[PRINT_IDS[(cfg.print | 0) % PRINT_IDS.length]], light = lum(tw.m) > 0.55;
      const pc = (c) => (c === 'ink' ? (light ? '#1f2024' : '#ecebe6') : c === 'pop' ? (cfg.accent || '#3b82f6') : c);
      const keys = Object.keys(pr.col); keys.forEach((k, i) => { pal[RG.PR1 + i] = ramp(pc(pr.col[k])); });
      if (TOPS[cfg.top].logo === 'F') pal[RG.PR4] = ramp(cfg.accent || '#3b82f6');
      if (TOPS[cfg.top].logo === 'dot') pal[RG.PR4] = ramp(light ? '#2d4a36' : '#d9d3c4');
      if (TOPS[cfg.top].under) pal[RG.PR3] = ramp(tw.a);
      if (TOPS[cfg.top].motif) { const c = tw.a || '#efefef'; pal[RG.PR1] = ramp(c); }
    }
    const ow = OUTERS[cfg.outer] ? way(cfg, 'outer') : null;
    if (ow) {
      const g = OUTERS[cfg.outer];
      pal[RG.OUT] = ramp(ow.m); pal[RG.OUTT] = ramp(ow.t || shade(ow.m, g.denim ? -0.08 : -0.06)); pal[RG.OUT2] = ramp(ow.a || ow.m); pal[RG.OUT3] = ramp(ow.a2 || ow.m);
      pal[RG.OUTL] = ramp(ow.l || (g.denim ? (lum(ow.m) > 0.6 ? '#b48a52' : '#c99a58') : g.strings ? (lum(ow.m) > 0.7 ? shade(ow.m, -0.24) : '#ecebe7') : shade(ow.m, -0.14))); pal[RG.OLIN] = ramp(ow.k || shade(ow.m, -0.2)); pal[RG.OUTF] = ramp(ow.f || shade(ow.m, 0.08));
      pal[RG.PATCH] = ramp(ow.p || shade(ow.m, -0.25)); pal[RG.PATCH2] = ramp(lum(ow.m) > 0.5 ? '#2a2622' : '#e9e4da');
      if (ow.sherpa) pal[RG.OUT2] = ramp(ow.a);
      pal[RG.FUR] = ramp(ow.h || ow.m); pal[RG.FUR2] = ramp(ow.h2 || shade(ow.m, -0.12)); pal[RG.SNAP] = ramp(g.snaps ? ow.a : '#c7ccd5');
    }
    const bw = BOTTOMS[cfg.bottom] && !BOTTOMS[cfg.bottom].legacy ? way(cfg, 'bottom') : null;
    if (bw) {
      const g = BOTTOMS[cfg.bottom];
      pal[R.BOT] = ramp(bw.m); pal[R.WAIST] = ramp(g.elastic ? shade(bw.m, -0.05) : shade(bw.m, g.denim ? -0.06 : -0.05));
      pal[RG.BOT2] = ramp(bw.a || shade(bw.m, -0.12)); pal[RG.BOTL] = ramp(bw.l || (g.denim ? shade(bw.m, lum(bw.m) > 0.5 ? -0.16 : -0.1) : shade(bw.m, -0.12))); pal[RG.BOTF] = ramp(bw.f || shade(bw.m, 0.07));
    }
    pal[RG.BELT] = ramp('#202024');
    if (bw && cfg.boxers != null && cfg.boxers >= 0) { const b = BOXERS[cfg.boxers % BOXERS.length]; pal[RG.BOX] = ramp(b.m); pal[RG.BOX2] = ramp(b.l); }
    const mz = (ow && (ow.z === 's' || (OUTERS[cfg.outer] && OUTERS[cfg.outer].zip === 's'))) ? 's' : 'b';
    pal[RG.BRASS] = { spec: '#fff2b8', hi: '#f2cf6a', base: '#c99a3c', sh: '#9a7128', deep: '#6e4f1c', line: '#3a290c' };
    pal[RG.SILVER] = { spec: '#ffffff', hi: '#eef0f4', base: '#c7ccd5', sh: '#9198a6', deep: '#6b7282', line: '#272a33' };
    void mz;
  }

  // ================================================================== PLAN (one per render)
  const NOHOOD = ['crown', 'slouch', 'flap']; // (hats a hood won't go over)
  function plan(cfg, J, s, Bd) {
    const { sl, by, lean } = Bd;
    // arms up: the cloth goes with them, so hems ride up a little and short sleeves slide back to the shoulder
    const upBy = (a) => sstep(-25.6, -30.4, a.e[1] - by), lift = (upBy(J.armL) + upBy(J.armR)) * 0.55;
    const cutOf = (g) => (g && lift > 0.05 ? { ...g, hem: g.hem - lift * (g.hem < -20 ? 1.5 : 1) } : g);
    const topG = cutOf(TOPS[cfg.top] && !TOPS[cfg.top].legacy ? TOPS[cfg.top] : null);
    // a jacket can hang open (its own way of being worn unless you choose)
    const og0 = OUTERS[cfg.outer] || null, isOpen = !!og0 && isWornOpen(cfg);
    const outG = cutOf(og0 && isOpen ? { ...og0, open: { all: true, w: og0.opens, y: 99 } } : og0);
    const gapAt = (G, yy) => G.open.w * (0.72 + 0.4 * clamp((yy + 32) / 12, 0, 1)) * (s.m ? 1 : 0.88) + 0.15 * Math.max(0, s.b - 0.8);
    const botG = BOTTOMS[cfg.bottom] && !BOTTOMS[cfg.bottom].legacy ? BOTTOMS[cfg.bottom] : null;
    const bw = botG ? way(cfg, 'bottom') : null, ow = outG ? way(cfg, 'outer') : null, tw = topG ? way(cfg, 'top') : null;
    // the body slice at one height is asked for hundreds of times in a row: remember the last one
    let lastY = NaN, lastB = null; const slc = (y) => (y === lastY ? lastB : ((lastY = y), (lastB = sl(y))));
    const czAt = (yy) => { const b = slc(yy + by); return b ? b.cz : lean(yy); };
    // body envelope (torso + chest forms) at a height, toward angle phi, from the slice centre
    const env = (yy, phi) => {
      const b = slc(yy + by); if (!b) return 0;
      let r = b.r(phi); const sn = Math.sin(phi), c = Math.cos(phi);
      if (c > 0.05) {
        if (s.pec > 0.3) r += (0.3 + 0.3 * s.pec) * bump(yy, -29.4, 1.5) * clamp(c * 1.5 - 0.2, 0, 1);
        if (s.abs > 0.05) r += 0.55 * s.abs * bump(yy, -23.6, 2.4) * clamp(c * 2 - 1, 0, 1);
        if (s.bust > 0.05) { const vy = (yy + 28) / 1.9; if (vy > -1 && vy < 1) { const k = Math.sqrt(1 - vy * vy), ez = s.chestD - 1.2 + s.bust * 0.7 - b.cz; for (const d of [-1, 1]) if (sn * d > -0.25) r = Math.max(r, ellRay(sn, c, d * 2.5, ez, 2.1 * k + 0.05, 1.5 * k + 0.05)); } }
      }
      if (s.trap > 0.2) { const ry = 1 + s.trap * 0.45, vy = (yy + 32.8) / ry; if (vy > -1 && vy < 1) { const k = Math.sqrt(1 - vy * vy), d = sn > 0 ? 1 : -1; r = Math.max(r, ellRay(sn, c, d * (s.neck + 1.2), -0.6 - b.cz, 2.2 * k + 0.05, 2.0 * k + 0.05)); } }
      return r;
    };
    const ho = Math.abs(J.legR.h[0]);
    const layers = [];
    // ---------------------------------------------------------------- trousers: the seat (waist to crotch)
    let pants = null;
    if (botG) {
      const G = botG, rise = s.m ? G.rise : (G.riseF || G.rise) - 0.2, legR0 = G.legR[0] || s.thigh + (G.fit ? G.fit[0] : 0.7);
      const sc = (s.m ? 1 : 0.94) * (0.94 + 0.04 * s.b);
      const RX = Math.max(s.hips + G.hipEase, ho + legR0 * sc * 0.9 + G.out * 0.25), RF = s.hipD + G.hipEase, RB = s.hipD + s.glute * 0.5 + G.hipEase + 0.15;
      const yTop = (phi) => rise + (G.low && s.m ? 0.25 * Math.max(0, -Math.cos(phi)) : 0);
      const seatT = supTab(RX, RF, RB, 2.3);
      const shape = (yy, phi, inner) => {
        if (yy > -15.0 || yy < yTop(phi)) return 0;
        const e = inner(yy, phi); if (e <= 0) return 0;
        const snug = e + 0.32, w = sstep(rise + 0.5, -18.4, yy);
        const seat = seatT(phi) * (1 - 0.06 * sstep(-16.4, -15.0, yy));
        return Math.max(snug, lerp(snug, seat, w));
      };
      pants = mkLayer('bot', G, shape, [], { rise, y0: rise, y1: -15.0, part: P.PANTS, lay: 1, off: -0.5, sc, legR0 });
    }
    // ---------------------------------------------------------------- tops and jackets
    function torsoShape(G, chestOf) {
      return (yy, phi, inner, L) => {
        const yT = G.y0 + (G.dip || 0) * Math.pow(Math.max(0, Math.cos(phi)), 3);
        if (yy > G.hem || yy < yT) return 0;
        const inn = inner(yy, phi); if (inn <= 0) return 0;
        const wS = sstep(-30.8, -28.4, yy);
        let r = inn + G.ease * (0.45 + 0.55 * wS);
        if (wS > 0) {
          const k = clamp((yy + 28) / (G.hem + 28), 0, 1);
          let dr = L.chestAt(phi) * (1 + ((G.drape || 1) - 1) * k) + G.ease;
          if (G.box) dr = lerp(dr, Math.max(dr, L.boxT(phi)), G.box);
          // loose cloth hangs from the chest and shoulders and falls in toward the waist: roomy all the way down, never a barrel
          const w = clamp((yy + 29.6) / (L.hangY + 29.6), 0, 1); if (w > 0) dr = Math.min(dr, lerp(dr, L.hangT(phi), Math.pow(w, 0.9)));
          r = Math.max(r, lerp(r, dr, wS));
        }
        const ribTop = G.rib ? G.hem - G.rib : G.band ? G.hem - G.band : 99;
        if (G.rib && yy > ribTop) r = Math.max(inn + 0.22, r - (G.ribIn || 0) * sstep(ribTop - 0.1, ribTop + 0.3, yy));
        else if (G.blouse) r += G.blouse * (1 - 0.35 * clamp(s.b - 0.6, 0, 1.4)) * (1 - 0.6 * clamp(lift, 0, 1)) * bump(yy, ribTop - 0.7, 0.9);
        // worn open: the front parts above the zip/buttons, showing the layer underneath
        if (G.fur) r += 0.3 * tuft(phi * 7.5 + 40, yy + 60) * (yy > ribTop ? 0 : 1);
        if (G.open && G.open.all) { if (Math.cos(phi) > 0 && Math.abs(r * Math.sin(phi)) < gapAt(G, yy)) return Math.max(0.02, inn - 0.04); }
        else if (G.open && yy < G.open.y && Math.cos(phi) > 0) { const hw = G.open.w * sstep(G.open.y, G.open.y - 3.6, yy) + 0.15; if (Math.abs(r * Math.sin(phi)) < hw) return Math.max(0.02, inn - 0.04); }
        return r;
      };
    }
    let top = null, outer = null;
    if (topG) top = mkLayer('top', topG, torsoShape(topG), pants ? [pants] : [], { y0: topG.y0, y1: topG.hem, part: P.TOPS, lay: 2, off: -0.25 });
    if (outG) outer = mkLayer('out', outG, torsoShape(outG), [pants, top].filter(Boolean), { y0: outG.y0, y1: outG.hem, part: P.OUTS, lay: 3, off: 0 });
    function mkLayer(kind, G, shape, below, o) {
      const L = { kind, G, part: o.part, lay: o.lay, y0: o.y0, y1: o.y1, off: o.off, rise: o.rise, sc: o.sc, legR0: o.legR0, xl: null };
      const innerD = (yy, phi) => { let r = env(yy, phi); for (const b of below) { const v = b.d(yy, phi); if (v > r) r = v; } return r; };
      const innerP = (yy, phi) => { let r = env(yy, phi); for (const b of below) { const v = b.p(yy, phi); if (v > r) r = v; } return r; };
      if (kind !== 'bot') {
        const NT = 96, tab = new Float32Array(NT + 1);
        for (let k = 0; k <= NT; k++) { const ph = -Math.PI + (k * 2 * Math.PI) / NT; tab[k] = Math.max(innerD(-30.0, ph), innerD(-28.4, ph), innerD(-26.8, ph)); }
        L.chestAt = (ph) => { const f = ((ph + Math.PI) / (2 * Math.PI)) * NT, k = clamp(Math.floor(f), 0, NT - 1), t = f - k; return tab[k] + (tab[k + 1] - tab[k]) * t; };
        L.BX = Math.max(L.chestAt(Math.PI / 2), L.chestAt(-Math.PI / 2), s.sh + 0.2 + s.lat * 0.3) + G.ease * 0.9 / (1 + 0.5 * clamp(s.b - 0.8, 0, 1.2)); L.BF = L.chestAt(0) + G.ease; L.BB = L.chestAt(Math.PI) + G.ease;
        if (G.box) L.boxT = supTab(L.BX, L.BF, L.BB, G.n2 || 2.4);
        // where it hangs at the waist: the waist itself plus the room this cut has (its bag)
        { const bag = G.ease * 0.9 + 0.35 + 0.4 * (G.box || 0), hy = (L.hangY = Math.min(-21.8, G.hem)), at = (ph) => Math.max(innerD(hy - 1.0, ph), innerD(hy, ph)); L.hangT = supTab(Math.max(at(Math.PI / 2), at(-Math.PI / 2)) + bag, at(0) + bag * 0.8, at(Math.PI) + bag * 0.7, G.box ? G.n2 || 2.4 : 2.2); }
      }
      L.d = (yy, phi) => shape(yy, phi, innerD, L);
      // finished rows are kept as angle tables: the raster fills one per row, and the layers outside read them back
      L.rows = new Map();
      L.row = (yy) => { let t = L.rows.get(yy); if (!t) { t = new Float32Array(RN + 1); for (let k = 0; k <= RN; k++) t[k] = L.pd(yy, -Math.PI + k * RW); L.rows.set(yy, t); } return t; };
      L.p = (yy, phi) => { const t = L.rows.get(yy); return t ? rowAt(t, phi) : L.pd(yy, phi); };
      L.pd = (yy, phi) => {
        let r = shape(yy, phi, innerP, L); if (r <= 0 || !L.xl || yy < -28.6) return r;
        const sn = Math.sin(phi), asn = Math.abs(sn); if (asn < 0.3) return r;
        const xl = L.xl(sn > 0 ? 1 : 0, yy); if (xl <= 0) return r;
        const lim = (xl + L.off) / asn; if (r > lim) r = Math.max(innerP(yy, phi) + 0.18, lim);
        return r;
      };
      layers.push(L);
      return L;
    }
    const outerMost = () => [outer, top, pants].filter(Boolean);
    // ---------------------------------------------------------------- arms: nudge out of bulky layers, then press the layers in where they rest
    const sleeveOf = (L) => L && L.G.sleeve;
    const longS = [top, outer].some((L) => sleeveOf(L) && sleeveOf(L).type === 'long');
    for (const [arm, d] of [[J.armL, -1], [J.armR, 1]]) {
      if (arm.tuck) continue;
      let pushE = 0;
      for (const key of ['e', 'w']) {
        const Pp = arm[key], yy = Pp[1] - by; let need = key === 'w' ? pushE : 0;
        const limbR = key === 'e' ? s.upper + (longS ? 1.2 : 0.4) : s.wrist + (longS ? 1.3 : 0.2);
        for (const L of layers) {
          if (yy < L.y0 || yy > L.y1 || Math.abs(Pp[2] - czAt(yy)) > 4.2) continue;
          const side = L.d(yy, (d * Math.PI) / 2); if (side <= 0) continue;
          const want = side + limbR * 0.3 - Math.abs(Pp[0]);
          need = Math.max(need, Math.min(want, L.G.bulk != null ? L.G.bulk : 0.6));
        }
        if (need > 0.01) { arm[key] = [Pp[0] + d * need, Pp[1], Pp[2]]; if (key === 'e') pushE = need * 0.85; }
      }
    }
    // where each arm hangs beside the body: its inner edge (x) by height, used to press the layers in
    const armEdge = [];
    for (const [arm, d] of [[J.armL, -1], [J.armR, 1]]) {
      const tbl = new Float32Array(64).fill(0);
      const segs = [[arm.s, arm.e, s.upper + (longS || top ? 1.0 : 0.2)], [arm.e, arm.w, longS ? s.fore + 1.1 : s.fore]];
      for (let k = 0; k < 64; k++) {
        const yy = -28.6 + k * 0.25; let best = 0;
        for (const [a, b, rr] of segs) {
          const ya = a[1] - by, yb = b[1] - by; if ((yy - ya) * (yy - yb) > 0 || Math.abs(yb - ya) < 0.5) continue;
          const t = (yy - ya) / (yb - ya), px = a[0] + (b[0] - a[0]) * t, pz = a[2] + (b[2] - a[2]) * t;
          if (Math.abs(pz - czAt(yy)) > rr + 2.4 || px * d < 2) continue;
          const xe = Math.abs(px) - rr * 0.82; if (xe > 0 && (best === 0 || xe < best)) best = xe;
        }
        tbl[k] = best;
      }
      armEdge[d < 0 ? 0 : 1] = tbl;
    }
    const xl = (side, yy) => { const t = armEdge[side], f = (yy + 28.6) / 0.25; if (f < 0 || f >= 63) return 0; const k = Math.floor(f); const a = t[k], b = t[k + 1]; if (!a || !b) return a || b; return a + (b - a) * (f - k); };
    const xlStraight = (() => { const tb = [new Float32Array(64), new Float32Array(64)]; for (const sd of [0, 1]) { let m = 0; for (let k = 0; k < 64; k++) { const v = armEdge[sd][k]; if (v > m) m = v; tb[sd][k] = v > 0 || m > 0 ? Math.max(v, m) : 0; } } return (side, yy) => { const f = (yy + 28.6) / 0.25; if (f < 0 || f >= 63) return 0; const k = Math.floor(f); return tb[side][k] + (tb[side][k + 1] - tb[side][k]) * (f - k); }; })();
    for (const L of layers) L.xl = L.G.straight ? xlStraight : xl;
    // outermost surface (for the chain, which lies on top of everything)
    // (round the back of the neck a hood lies over the chain, so only the front rides on the hood roll)
    const surfR = (yy, phi) => { if (hoodUp && Math.cos(phi) < 0.3) return 0; let r = env(yy, phi); for (const L of layers) { const v = L.p(yy, phi); if (v > r) r = v; } if (Math.cos(phi) > -0.15) { const hr = hoodRing(yy, phi); if (hr > r) r = hr; } return r; };
    // ---------------------------------------------------------------- hood ring / collars (around the neck)
    const neckZ = -0.78;
    const hoodL = [outer, top].find((L) => L && L.G.hood) || null;
    const hoodSmall = hoodL && hoodL.G.hood === 'small';
    // the hood bunches round the neck: a thick roll sitting on top of the garment's shoulders, centred on the torso
    const furHood = !!hoodL && hoodL.G.hood === 'fur';
    const ringTop = (phi) => (furHood ? 0.42 * tuft(phi * 6.5 + 40, 3) - 0.35 : 0) + (hoodSmall ? -34.4 : -35.0) + (hoodSmall ? 1.2 : furHood ? 1.15 : 1.55) * Math.pow(Math.max(0, Math.cos(phi)), 1.5);
    // (a hoodie under a hoodless jacket wears its hood outside, over the jacket's collar)
    const ringBase = (phi) => { let r = s.neck + 1.1; for (const L of [hoodL, outer]) if (L) { const v = L.p(-32.9, phi) || L.p(-32.4, phi); r = Math.max(r, v); } return r; };
    const ringR = (phi) => ringBase(phi) + (hoodSmall ? 0.42 : 0.55) + (hoodSmall ? 0.2 : 0.45) * Math.abs(Math.sin(phi)) + 0.25 * (1 - Math.cos(phi)) * 0.5 + (furHood ? 0.75 : hoodL && hoodL.G.fur ? 0.3 : 0);
    // (hanging open, the two sides of the hood part at the throat)
    // ---------------------------------------------------------------- hood up: a shell over the head, open round the face
    const hoodUp = !!hoodL && !!cfg.hoodUp && !NOHOOD.includes((cfg.acc || {}).hat), OPEN = furHood ? 0.96 : 1.03, OY = -41.3, OH = furHood ? 7.9 : 8.6;
    const hoodRim = (ph) => { const c = Math.cos(ph); return c >= 0 ? -40 - 9.5 * c * c : -39; };
    const faceAt = (phi, yl) => { const u = phi / OPEN, v = (yl - OY) / OH; return u * u + v * v; }; // (under 1: inside the opening)
    const hairCs = ((F.HAIRS[cfg.hair] || {}).capScale) || 1;
    const hoodR = (phi, yl) => {
      const yy = yl < -44 ? -44 + (yl + 44) / 1.13 : yl; if (yy < -51.5) return 0;
      const h = A.headR(phi, Math.min(yy, -42.5)) * Math.min(1.08, hairCs) + 1.35 + 0.5 * Math.max(0, -Math.cos(phi));
      const t = sstep(-40.5, -32.4, yl), low = Math.max(s.neck + 2.6, (hoodL.p(-32.2, phi) || 6) * 0.98);
      return lerp(h, low, t);
    };
    function tuckHair(prims, h0, hy, hz) {
      for (let i = prims.length - 1; i >= h0; i--) {
        const p = prims[i];
        if (p.t === 'loft') { const sl = p.slice; p.slice = (y, row) => { const q = sl(y, row); if (!q) return q; const yl = y - hy; if (yl > -36) return null; const r = q.r; return { ...q, r: (phi) => (faceAt(phi, yl) < 1.1 ? Math.min(r(phi), hoodR(phi, yl) - 0.4) : 0) }; }; continue; }
        const c = p.c || V.lerp(p.a, p.b, 0.5), phi = Math.atan2(c[0], c[2] - hz), yl = c[1] - hy;
        if (faceAt(phi, yl) > 0.95 || yl > -36.5) prims.splice(i, 1);
      }
    }
    const furBot = (phi) => -30.9 + 1.7 * Math.pow(Math.max(0, Math.cos(phi)), 2);
    const throat = (r, phi) => hoodL.G.open && hoodL.G.open.all && Math.cos(phi) > 0 && Math.abs(r * Math.sin(phi)) < gapAt(hoodL.G, -32) * 0.92;
    function hoodRing(yy, phi) { if (!hoodL || hoodUp || yy > (furHood ? furBot(phi) : -32.0) || yy < ringTop(phi)) return 0; const r = furHood ? Math.max(ringR(phi), hoodL.p(yy, phi) + 1.2) : ringR(phi); return throat(r, phi) ? 0 : r; }
    const collarL = [outer, top].find((L) => L && L.G.collar) || null;

    // ================================================================ meta for prims
    const meta = (L, piece, extra = {}) => ({ wl: L.kind, wp: piece, cloth: L.kind, piece: piece === 'string' || piece === 'knot' ? piece : piece === 'hoodup' || piece === 'trim' ? 'hood' : piece === 'hood' || piece === 'ring' || piece === 'collar' ? piece : piece === 'cargo' ? 'cargo' : L.kind === 'bot' ? 'pants' : piece === 'body' ? 'body' : 'sleeve', lay: L.lay, seam: piece === 'string' || piece === 'knot' ? null : L.kind === 'out' && L.G.piping && piece !== 'ring' && piece !== 'body' ? [RG.OUTL, 0] : [-2, 2], sheen: !!L.G.sheen, leather: !!L.G.leather, crisp: !!L.G.fur || (L.G.hood === 'fur' && (piece === 'ring' || piece === 'hood' || piece === 'trim')), ...extra });

    // ================================================================ SLEEVES
    const G0 = (L) => L.G.ease * (L.kind === 'out' ? 1.5 : 1);
    function sleeves(prims, a) {
      let innerU = null, innerF = null, innerD = null, innerCap = null;
      for (const L of [top, outer]) {
        if (!L || !L.G.sleeve) continue;
        const SG = L.G.sleeve, d = a.d, part = L.kind === 'out' ? (d < 0 ? P.OSL : P.OSR) : d < 0 ? P.TSL : P.TSR;
        // bigger arms fill the sleeve: the extra cloth (ease, flare, dropped-shoulder cap) shrinks as the build grows
        const big = clamp(s.b - 0.8, 0, 1.2), slim = 1 / (1 + 0.7 * big);
        const upA = upBy(a.arm), T = SG.type === 'long' ? 1 : lerp(SG.T, Math.min(SG.T, 0.22 + 0.1 * SG.T), upA), ext = SG.ease * slim * (1 - 0.35 * Math.max(upA, a.arm.calm ? 1 : 0)), cap = (SG.cap || 0) * slim * slim, flare = (SG.flare || 0) * slim;
        // every sleeve layer shares one centreline (shoulder point -> elbow) and is cut square to it, so a sleeve
        // over another can be sized against it point for point
        const sA = V.add(a.S0, [d * (0.3 + s.b * 0.15), 0.7, 0]), sB = V.lerp(sA, a.E, T), sAxis = V.norm(V.sub(a.E, sA));
        const sAx = V.sub(sB, sA), sL = V.len(sAx) || 1, sN = V.mul(sAx, 1 / sL), dv = V.sub(a.dC, sA), u0 = V.dot(dv, sN), dOff = V.len(V.sub(dv, V.mul(sN, u0)));
        const wrapD = (t) => { const q = a.dR * a.dR - (t * sL - u0) ** 2; return q > 0 ? Math.sqrt(q) + dOff + 0.2 : 0; };
        const armR = (aa) => { const o = a.upOff(aa); let m = 0; for (const da of [-0.1, -0.05, 0, 0.05, 0.1]) { const b = clamp(aa + da, 0, 1); m = Math.max(m, a.upR(b) + V.len(V.sub(a.upOff(b), o))); } return m; };
        // a loose sleeve hangs from the shoulder, so its opening is as wide as the shoulder is round (never pinched in under it)
        const iU = innerU, iF = innerF, fuzzF = L.G.fur ? 0.22 : 0, hang = SG.type !== 'long' && upA < 0.5 && SG.T > 0.5, capR0 = a.dR + 0.15 + cap * 0.4;
        const U = (aa) => { if (aa > T + 1e-6 + (T < 1 ? 0.18 : 0)) return 0; aa = Math.min(aa, T); let r = armR(aa) + ext + flare * (aa / T) ** 2; if (hang) r = Math.max(r, lerp(capR0, capR0 + ext * 0.45 + flare * 0.6, aa / T)); if (iU) { const v = iU(aa); if (v > 0) r = Math.max(r, v + 0.62); } return r; };
        const capC = V.add(a.dC, [d * cap * 0.35, cap * 0.45, 0]);
        let capR = a.dR + 0.25 + cap * 0.55 + (L.kind === 'out' ? 0.25 : 0);
        if (innerCap) capR = Math.max(capR, innerCap.r + V.len(V.sub(innerCap.c, capC)) + 0.4);
        // the cloth runs in one line from the neck out over the shoulder: no dip between the two
        const nk = [d * (s.neck + 1.3), -31.75 + by, -0.7], nr = 1.35 + s.trap * 0.35 + G0(L) * 0.55;
        prims.push(A.limb(nk, V.lerp(nk, capC, 0.72), (t) => lerp(nr, capR - 0.05, t * 0.72), L.part, 'w', meta(L, 'yoke', { piece: 'body' })));
        const frame = { ou: a.outv, fw: a.fold, ua: a.ua, fa: a.fa, arm: d, T, ...(upA > 0.5 && !(L.kind === 'out' && L.G.piping) ? { seam: [-2, 1] } : {}) };
        prims.push(A.sph(capC, capR, part, 'w', meta(L, 'cap', frame)));
        // the whole sleeve, as a radius by distance down the arm; a sleeve over it must clear every part of it
        const iD = innerD, fz = L.G.fur ? (t) => 0.22 * hash(Math.floor(t * sL * 1.1), 3, 5) : () => 0, full = (t) => { let r = fz(t) + Math.max(U(t * T), (a.dR + ext * 0.7 + cap * 0.4) * (1 - t * 1.5), wrapD(t)); if (iD) { const v = iD(t * sL); if (v > 0) r = Math.max(r, v + 0.5); } return r; };
        prims.push(A.limb(sA, sB, full, part, 'w', meta(L, 'up', { ...frame, a0: a.S0, a1: a.E, clip: T < 1 ? [{ c: sB, n: sAxis }] : null }), (t) => a.upOff(t * T)));
        if (a.ball && SG.type === 'long') prims.push(A.ell(a.ball.c, [1.12, 1, 0.95].map((q) => a.ball.r * q + 0.35 + ext * 0.4 + (iU ? 0.62 : 0)), a.ball.ax, part, 'w', meta(L, 'bi', { ...frame, piece: 'bi', seam: [-2, 2] })));
        innerD = (dist) => (dist > sL + 1.0 ? 0 : full(Math.min(1, dist / sL))); innerCap = { c: capC, r: capR };
        let Fr = null;
        if (SG.type === 'long') {
          const Lf = V.len(V.sub(a.Wr, a.E)) || 1, extW = L.kind === 'out' ? 0.5 : 0.2, Wq = V.add(a.Wr, V.mul(a.fa, extW)), kk = (Lf + extW) / Lf;
          const cuff = (SG.cuff || 0.8) / (Lf + extW), bunch = SG.bunch || 0;
          Fr = (b) => { if (b > kk + 1e-6) return 0; const bb = clamp(b, 0, 1); let r = fuzzF * hash(Math.floor(b * Lf * 1.1), 9, 5) + a.foreR(bb) + 0.5 * a.br(bb) + ext * 0.85 + flare * 0.4 + bunch * 0.55 * sstep(0.35, 0.8, b / kk) * (1 - sstep(1 - cuff * 1.4, 1 - cuff * 0.6, b / kk)); const cu = sstep(1 - cuff * 1.25, 1 - cuff * 0.7, b / kk); r = lerp(r, s.wrist + 0.62 + (L.kind === 'out' ? 0.25 : 0) + (iF ? 0.28 : 0), cu); if (iF) { const v = iF(b); if (v > 0) r = Math.max(r, v + 0.45); } return r; };
          prims.push(A.sph(a.E, Math.max(U(1), Fr(0)) - (L.G.sleeve.ease > 1 ? 0.3 : 0.05), part, 'w', meta(L, 'elbow', frame)));
          prims.push(A.limb(a.E, Wq, (t) => Fr(t * kk), part, 'w', meta(L, 'fore', { ...frame, a0: a.E, a1: Wq, kk, cuffT: 1 - cuff, clip: [{ c: Wq, n: a.fa }] })));
        }
        innerU = U; innerF = Fr;
      }
    }

    // ================================================================ TROUSER LEGS
    function legs(prims, a) {
      if (!pants) return;
      const G = pants.G, d = a.d, part = d < 0 ? P.LGL : P.LGR, sc = pants.sc;
      const fit = G.fit;
      const r0 = Math.max((G.legR[0] || 0) * sc, a.thR(0) + (fit ? fit[0] : 0.55)), rk = Math.max((G.legR[1] || 0) * sc, s.knee + (fit ? fit[1] : 0.75), a.thR(1) + 0.5), rh = Math.max(G.legR[2] * sc, s.ankle + 0.95);
      const Hs = V.add(a.Hp, [0, -0.9, 0]);
      const sd = V.norm(V.sub(a.Ak, a.K)), td = V.norm(V.sub(a.K, Hs));
      const frameOf = (ax) => { const fw = V.norm(V.sub([0, 0, 1], V.mul(ax, ax[2]))), ou = V.norm(V.sub([d, 0, 0], V.mul(ax, ax[0] * d))); return { fw, ou: V.mul(ou, d), leg: d }; };
      const oT = G.out * 0.3;
      // (standing or walking, the top of a leg stays under a long shirt instead of pushing out through it)
      const over = outer || top, hemY = over && td[1] > 0.8 ? Math.max(outer ? outer.y1 : -99, top ? top.y1 : -99) : -99, under = hemY > -20.6 ? [{ c: [0, hemY - 0.6 + by, 0], n: [0, -1, 0] }] : null;
      prims.push(A.limb(Hs, a.K, (t) => Math.max(r0 + (rk - r0) * t, a.thR(t) + 0.42), part, 'w', meta(pants, 'thigh', { ...frameOf(td), a0: Hs, a1: a.K, clip: under }), (t) => [d * oT * t, 0, 0]));
      prims.push(A.sph(V.add(a.K, [d * oT, 0, 0]), rk + 0.04, part, 'w', meta(pants, 'knee', { ...frameOf(sd) })));
      const shinLen = V.len(V.sub(a.Ak, a.K));
      if (G.cut) {
        const C = V.lerp(a.K, a.Ak, G.cut), off = (t) => [d * (oT + G.out * 0.4 * t), 0, 0];
        prims.push(A.limb(a.K, C, (t) => rk + (rh - rk) * t, part, 'w', meta(pants, 'shin', { ...frameOf(sd), a0: a.K, a1: C, cut: true, clip: [{ c: V.add(C, off(1)), n: sd }] }), off));
      } else {
        const Hm = G.hem; let C = V.add(a.Ak, V.mul(sd, Hm.L));
        if (C[1] > -2.4) C = V.add(C, V.mul(sd, (-2.4 - C[1]) / Math.max(0.3, sd[1])));
        const off = (t) => [d * (oT + G.out * 0.7 * t), 0, -Hm.back * t * t];
        const Lsh = V.len(V.sub(C, a.K));
        const stack = (t) => Hm.stack * (0.28 * sstep(0.62, 1, t) + 0.17 * Math.sin(t * Lsh * 4.3) * sstep(0.6, 0.82, t));
        const nrm = V.norm(V.add(sd, [0, 0, Hm.tilt]));
        // a cinched hem pulls the last stretch in to the ankle (the cloth above it balloons)
        const cin = Hm.cinch ? (t) => 1 - (1 - (Math.max(Hm.cinch * sc, s.ankle + 0.8)) / (rh + 0.3)) * sstep(0.84, 0.97, t) : () => 1;
        prims.push(A.limb(a.K, C, (t) => (rk + (rh - rk) * sstep(0, 0.8, t) + stack(t)) * cin(t), part, 'w', meta(pants, 'shin', { ...frameOf(sd), a0: a.K, a1: C, Lsh, cinch: !!Hm.cinch, clip: [{ c: V.add(C, off(1)), n: nrm }] }), off));
        if (Hm.cinch) { const fr = frameOf(sd), tc = V.add(V.add(C, off(0.95)), V.mul(fr.ou, d * (Math.max(Hm.cinch * sc, s.ankle + 0.8) + 0.1))); prims.push(A.sph(V.add(tc, V.mul(sd, -0.4)), 0.62, part, 'w', meta(pants, 'toggle'))); }
      }
      // cargo pocket on the outside of the thigh
      if (G.cargo) {
        const t0 = 0.56, c0 = V.lerp(Hs, a.K, t0), fr = frameOf(td), rr = Math.max(r0 + (rk - r0) * t0, a.thR(t0) + 0.42);
        const c = V.add(V.add(c0, [d * oT * t0, 0, 0]), V.mul(fr.ou, d * (rr - 0.45)));
        prims.push(A.ell(c, [1.0, 1.95, 1.55], [V.mul(fr.ou, d), td, fr.fw], part, 'w', meta(pants, 'cargo', { ...fr, cc: c, ax: td })));
      }
      void shinLen;
    }

    // ================================================================ SHELLS (seat, top, jacket, hood, collars, strings)
    function shells(prims) {
      for (const L of layers) {
        prims.push(A.loft(L.y0 - 0.6 + by, L.y1 + by, (y, row) => { const yy = y - by; const b = slc(y); if (!b) return null; if (!row) return { cx: 0, cz: b.cz, R: 16, r: (phi) => L.p(yy, phi) }; const t = L.row(yy); return { cx: 0, cz: b.cz, R: 16, r: (phi) => rowAt(t, phi) }; }, L.part, 'w', meta(L, 'body', upBy(J.armL) > 0.5 && upBy(J.armR) > 0.5 ? { seam: [-2, 1] } : {})));
      }
      const yb = (yy) => yy + by;
      if (hoodL) {
        const L = hoodL, small = hoodSmall;
        const backR = Math.max(L.p(-31.0, Math.PI), outer ? outer.p(-31.0, Math.PI) : 0) || env(-31.0, Math.PI) + 0.8, cz = czAt(-31.0);
        if (hoodUp) {
          const hy = J.hy, hz = J.lean * 1.2, fuzzy = L.G.fur;
          prims.push(A.loft(-54.4 + hy, yb(-31.6), (y) => { const yl = y - hy; return { cx: 0, cz: yl > -36 ? lerp(hz, czAt(-32), sstep(-36, -32, yl)) : hz, R: 16, r: (phi) => (faceAt(phi, yl) < 1 && yl < OY + OH ? 0 : hoodR(phi, yl) + (fuzzy ? 0.3 * tuft(phi * 9 + 40, yl + 70) : 0)) }; }, P.ACC, 'w', meta(L, 'hoodup', { hy, hz })));
          // its edge round the face: a rolled hem, or thick fur
          const N1 = furHood ? 46 : 40, rr = furHood ? 1.5 : 0.75;
          for (let k = 0; k < N1; k++) { const a = (k / N1) * 2 * Math.PI, phi = OPEN * Math.cos(a), yl = OY + OH * Math.sin(a), r = hoodR(phi, yl) - (furHood ? 0.1 : 0.35), q = furHood ? 0.35 * hash(k, 3, 8) : 0; prims.push(A.sph([Math.sin(phi) * r, yl + hy, hz + Math.cos(phi) * r], rr + q, P.ACC, 'w', meta(L, 'trim', { k, hy }))); }
        } else {
        // the hood lying down the upper back
        prims.push(A.ell([0, yb(small ? -31.4 : -31.0), cz - backR * 0.74], small ? [3.0 + 0.2 * s.b, 2.5, 1.7] : [3.8 + 0.3 * s.b, 3.2, 2.15], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], L.part, 'w', meta(L, 'hood')));
        // and bunched round the neck (its opening shows the lining)
        { const NT2 = 96, rt = new Float32Array(NT2 + 1); for (let k = 0; k <= NT2; k++) rt[k] = ringR(-Math.PI + (k * 2 * Math.PI) / NT2);
          const rAt = (phi) => { const f = ((phi + Math.PI) / (2 * Math.PI)) * NT2, k = clamp(Math.floor(f), 0, NT2 - 1); return rt[k] + (rt[k + 1] - rt[k]) * (f - k); };
          // the roll is rounded: thinner at its top edge, full where it rests on the shoulders
          prims.push(A.loft(yb(furHood ? -36.2 : -35.4), yb(furHood ? -28.8 : -32.0), (y) => { const yy = y - by; return { cx: 0, cz: czAt(Math.max(yy, -33.5)), R: 9, r: (phi) => { const t0 = ringTop(phi); if (yy < t0) return 0; const u = clamp((yy - t0) / 0.9, 0, 1);
            if (furHood) { const b0 = furBot(phi) + 0.3 * tuft(phi * 6.5 + 40, 7); if (yy > b0) return 0; const q = tuft(phi * 6.5 + 40, yy + 60), r = Math.max(rAt(phi), L.p(yy, phi) + 1.35) - 0.3 * q; if (throat(r, phi)) return 0; return r - 0.6 * (1 - Math.sqrt(u)) - 0.55 * sstep(b0 - 0.9, b0, yy); }
            const r = rAt(phi); if (throat(r, phi)) return 0; return r - 0.55 * (1 - Math.sqrt(u)) - 0.35 * sstep(-32.6, -32.0, yy); } }; }, L.part, 'w', meta(L, 'ring'))); }
        }
        // drawstrings
        if (L.G.strings) {
          const knot = L.G.strings === 'knot', len = L.G.strings === 'short' ? 2.6 : knot ? 2.4 : 3.6;
          for (const dd of [-1, 1]) {
            const x0 = dd * (L.G.open && L.G.open.all ? L.G.open.w + 0.7 : small ? 0.9 : 1.05), y0 = small ? -32.6 : -32.4;
            const fz = (yy, x) => { const ph = Math.atan2(x, 4.5); return czAt(yy) + Math.max(L.p(yy, ph), hoodRing(yy, ph)) * Math.cos(ph); };
            const p0 = [x0, yb(y0), fz(y0, x0) + 0.15], y1 = y0 + len, x1 = L.G.open && L.G.open.all ? x0 + dd * 0.3 : dd * (small ? 1.1 : 1.35), p1 = [x1, yb(y1), fz(y1, x1) + 0.55];
            prims.push(A.limb(p0, p1, () => 0.48, L.part, 'w', meta(L, 'string', { y1: p1[1] })));
            if (knot) prims.push(A.sph(p1, 0.72, L.part, 'w', meta(L, 'knot')));
          }
        }
      }
      if (collarL) {
        const L = collarL, kind = L.G.collar;
        const y0 = kind === 'stand' ? -35.6 : kind === 'rib' ? -34.7 : -35.0, add = kind === 'stand' ? 0.85 : kind === 'rib' ? 1.0 : 0.95;
        prims.push(A.loft(yb(y0), yb(-32.6), (y) => { const yy = y - by; return { cx: 0, cz: neckZ + lean(yy), R: 8, r: (phi) => { const flat = kind === 'point' || kind === 'polo'; if (flat && Math.cos(phi) > 0.72) return 0; if (L.G.open && L.G.open.all && Math.cos(phi) > 0 && Math.abs((s.neck + add) * Math.sin(phi)) < gapAt(L.G, -33) * 0.9) return 0; if (flat && yy < y0 + 1.6 * Math.max(0, Math.cos(phi))) return 0; return s.neck + add + 0.18 * (1 - Math.cos(phi)) * 0.5; } }; }, L.part, 'w', meta(L, 'collar', { kind })));
      }
    }

    // ================================================================ MATERIALS
    const NOF = [-1, -1, 0];
    const RGS = {
      top: { m: R.TOP, t: R.TRIM, a: RG.TOP2, l: RG.TOPL, k: RG.TOP2, f: RG.TOPF },
      out: { m: RG.OUT, t: RG.OUTT, a: RG.OUT2, l: RG.OUTL, k: RG.OLIN, f: RG.OUTF },
      bot: { m: R.BOT, t: R.WAIST, a: RG.BOT2, l: RG.BOTL, k: RG.BOT2, f: RG.BOTF },
    };
    const layerOf = (k) => (k === 'top' ? top : k === 'out' ? outer : pants);
    const wayOf = (k) => (k === 'top' ? tw : k === 'out' ? ow : bw);
    const metal = (L) => (L.G.zip === 'b' || (wayOf(L.kind) && wayOf(L.kind).z === 'b') ? RG.BRASS : RG.SILVER);
    const pack = (reg, sh, fa, fb, fc) => { fa = fa || NOF; fb = fb || NOF; fc = fc || NOF; return [reg, sh, fa[0], fa[1], fa[2], fb[0], fb[1], fb[2], fc[0], fc[1], fc[2]]; };
    // pixel-art stamp lookup: grid cell at (u,v) in model units, top-left at (u0,v0)
    const stamp = (map, u, v) => { const gx = Math.floor(u), gy = Math.floor(v); if (gy < 0 || gy >= map.length || gx < 0 || gx >= map[0].length) return '.'; return map[gy][gx]; };

    function material(pr, m, ctx) {
      const L = layerOf(pr.wl); if (!L) return [R.SKIN, 0];
      const G = L.G, RS = RGS[L.kind], W8 = wayOf(L.kind) || {};
      if (L.kind === 'bot') return matPants(pr, m, L, G, RS, W8);
      if (pr.wp === 'string') { const end = m[1] > pr.y1 - 0.75; return pack(end ? (L.G.strings === 'knot' ? RS.l : metal(L)) : RS.l, 0); }
      if (pr.wp === 'knot') return pack(RS.l, 0);
      const yy = m[1] - by;
      if (pr.wp === 'trim') { if (G.hood !== 'fur') return pack(RS.m, G.fur ? tuft(m[0] + 40, m[1] + 60) : 0); const q = tuft(m[0] + 40, m[1] + 60); return pack(q > 0 || hash(pr.k >> 1, 4, 2) > 0.72 ? RG.FUR2 : RG.FUR, q > 0 ? 0 : q); }
      if (pr.wp === 'hoodup') {
        const ph = Math.atan2(m[0], m[2] - pr.hz), yl = m[1] - pr.hy;
        // (the inside of the hood, seen past its edge)
        if (faceAt(ph, yl) < 0.98 && ctx.view.to([0, 0, 1])[2] < 0) return pack(RS.k, 1);
        const seamAt = [Math.abs(ph) > 2.2 ? (ph > 0 ? 1 : 2) : 3, -2, 1]; // two seams over the crown and down the back
        return pack(RS.m, G.fur ? tuft(ph * 9 + 40, yl + 70) : G.leather && Math.abs(Math.sin(ph * 2.3 + yl * 0.55)) > 0.965 ? -1 : 0, seamAt);
      }
      if (pr.wp === 'yoke') { let reg = RS.m, sh = 0; if (G.stripes && Math.floor((yy + 40.2) / 1.5) % 2) reg = RS.a; if (G.plaid) [reg, sh] = plaid(Math.atan2(m[0], m[2] - czAt(yy)) * 5.8 + 0.6, yy + 40.3, RS); if (G.piping && W8.a) reg = RG.OUT2;
        if (G.fur) return pack(reg, tuft(m[0] + 40, yy + 60));
        if (G.bands) return pack(bandAt(G, yy) ? RS.a : RS.m, 0);
        if (G.vert) return pack(vertAt(m[0]) ? RS.a : RS.m, 0);
        if (G.pins) return pack(reg, sh, null, null, [Math.floor((yy + 60) / G.pins), RS.l, 0]);
        return pack(reg, sh); }
      if ((pr.wp === 'ring' || pr.wp === 'hood') && (G.hood === 'fur' || G.fur)) {
        const ph = Math.atan2(m[0], m[2] - czAt(Math.max(yy, -33.5))), tr = G.hood === 'fur';
        if (pr.wp === 'ring' && yy < ringTop(ph) + 0.8 && Math.cos(ph) > -0.1 && Math.cos(ph) < (tr ? 0.5 : 2) && ctx.view.to([0, 0, 1])[2] > 0.3) return pack(RS.k, 1);
        // a leather hood with a fur edge: the fur is the roll round the neck and the rim of the hood behind
        if (pr.wp === 'hood' && tr && yy > -33.4) return pack(RS.m, crease(m[0] * 1.2, yy + 4, false));
        const q = tuft(pr.wp === 'hood' ? m[0] + 40 : ph * 6.5 + 40, yy + 60);
        return tr ? pack(q > 0 ? RG.FUR2 : RG.FUR, q > 0 ? 0 : q) : pack(RS.m, q);
      }
      if (pr.wp === 'ring') { const ph = Math.atan2(m[0], m[2] - czAt(Math.max(yy, -33.5))), top0 = ringTop(ph); const lined = G.hood === 'lined' ? 1.15 : 0.7; const inL = yy < top0 + lined && Math.cos(ph) > -0.2; return pack(inL ? RS.k : RS.m, inL && G.hood !== 'lined' ? 1 : 0); }
      if (pr.wp === 'hood') return pack(RS.m, G.leather ? crease(m[0] * 1.3, yy + 3.6, false) : 0);
      if (pr.wp === 'collar') {
        const ph = Math.atan2(m[0], m[2] - neckZ - lean(yy)), fr = Math.cos(ph) > 0;
        if (pr.kind === 'rib') { const mid = Math.abs(yy - -33.65) < 0.3 && W8.l; return pack(mid ? RS.l : RS.t, 0, fr ? [m[0] > 0 ? 1 : 0, metal(L), 1] : null); }
        if (pr.kind === 'stand') return pack(L.G.piping && W8.a ? RG.OUT2 : RS.m, 0, fr ? [m[0] > 0 ? 1 : 0, metal(L), 1] : null);
        if (pr.kind === 'polo') return pack(RS.t, 0);
        return pack(W8.sherpa ? RS.a : RS.m, W8.sherpa ? (hash(Math.round(m[0] * 2), Math.round(m[1] * 2), Math.round(m[2] * 2)) > 0.6 ? -1 : 0) : 0);
      }
      if (pr.wp === 'body') return matTorso(pr, m, L, G, RS, W8, yy);
      return matSleeve(pr, m, L, G, RS, W8);
    }

    // the wide bands of a knit (which band a height is in), and the upright stripes of a jersey
    const bandAt = (G, yy) => { for (const [y, k] of G.bands) if (yy < y) return k; return 0; };
    const vertAt = (x) => { const u = (((x + 41.5) % 5) + 5) % 5; return u < 2 ? 1 : 0; };
    const pale = !!ow && lum(ow.m) > 0.55;
    const drape = { r: upBy(J.armR), l: upBy(J.armL), x0: s.sh + s.lat * 0.5 }, zipOf = (G) => G.zip || G.buttons || G.placket;
    function matTorso(pr, m, L, G, RS, W8, yy) {
      const x = m[0], cz = czAt(yy), z = m[2] - cz, phi = Math.atan2(x, z), c = Math.cos(phi), front = c > 0.2;
      const yT = G.y0 + (G.dip || 0) * Math.pow(Math.max(0, c), 3);
      let reg = RS.m, sh = 0, fA = null, fB = null, fC = null;
      const ribTop = G.rib ? G.hem - G.rib : G.band ? G.hem - G.band : 99;
      // ---- fabric pattern first (stripes, plaid), then trims and details on top
      if (G.stripes) { const k = Math.floor((yy + 40.2) / 1.5); if (k % 2) reg = RS.a; }
      if (G.plaid) { const q = plaid(phi * 5.8 + 0.6, yy + 40.3, RS); reg = q[0]; sh = q[1]; }
      // denim: worn lighter down the front panels and across the shoulders, deeper toward the seams
      if (G.denim) { const ax = Math.abs(x); if ((front && ax > 0.9 && ax < 3.4 && yy > -26.1 && yy < ribTop - 0.5) || (c < -0.4 && Math.abs(x) < 3.2 && yy > -28.6 && yy < ribTop - 1.2)) reg = RS.f; }
      if (G.bands && bandAt(G, yy)) reg = RS.a;
      if (G.vert && vertAt(x)) reg = RS.a;
      if (G.pins) fC = [Math.floor((yy + 60) / G.pins), RS.l, 0];
      if (G.fur && yy < ribTop) sh = tuft(phi * 7.5 + 40, yy + 60);
      if (G.leather && yy < ribTop - 0.2) { sh = crease(x, yy, c > 0); if (sh > 0 && pale) sh = 0; }
      // ---- how it falls: creases running down from the armpits where raised arms pull on it
      if (drape && reg === RS.m && c > 0.15 && yy < ribTop - 0.8 && !(zipOf(G) && Math.abs(x) < 1.2)) {
        const ax = Math.abs(x);
        const pull = x > 0 ? drape.r : drape.l;
        if (pull > 0.3) { const u = (yy + 28.6) / 5.2, xo = drape.x0 - 1.2 - u * 3.4; if (u > 0 && u < 0.85 && Math.abs(ax - xo) < 0.55) sh = Math.max(sh, 1); }
      }
      // ---- collar band (crew necks), hem rib or waistband
      if (G.collarH && !G.hood && yy < yT + G.collarH) { reg = RS.t; sh = 0; }
      if (G.rib && yy > ribTop) { reg = RS.t; sh = 0; if (G.collar === 'rib' && W8.l && Math.abs(yy - (ribTop + G.rib * 0.5)) < 0.3) reg = RS.l;
        if (G.gather) { reg = RS.m; sh = Math.floor(phi * 8.2 + 60) % 2 ? 1 : 0; fA = [2, -2, 1]; }
        if (G.ribLine && yy > ribTop + 0.7 && yy < ribTop + 1.7) reg = RS.a; }
      if (G.band && yy > ribTop) { reg = RS.m; sh = 0; fA = [yy > ribTop + 0.05 ? 3 : 0, -2, 1]; }
      // ---- prints and logos
      if (G.print && front) { const pr2 = PRINTS[PRINT_IDS[(cfg.print | 0) % PRINT_IDS.length]], ch = stamp(pr2.map, x + 3.5, yy + 30.0); if (ch !== '.') { reg = RG.PR1 + Object.keys(pr2.col).indexOf(ch); sh = 0; } }
      if (G.print && c < -0.3) { const pr2 = PRINTS[PRINT_IDS[(cfg.print | 0) % PRINT_IDS.length]], ch = stamp(pr2.map, -x + 3.5, yy + 30.8); if (ch !== '.') { reg = RG.PR1 + Object.keys(pr2.col).indexOf(ch); sh = 0; } }
      // a solid panel on the chest with the spiral knitted into it (the fit in the mall photo)
      if (G.motif && front && Math.abs(x) < 4.5 && yy > -31.1 && yy < -23.5) { const ch = stamp(PRINTS.spiral.map, x + 3.5, yy + 30.6); reg = ch !== '.' ? RS.a : RS.m; sh = 0; fB = [1, -1, 0]; }
      else if (G.motif) fB = [0, -1, 0];
      if (G.logo === 'dot' && front) { if (stamp(TINY.dot, x + 1.5, yy + 27.9) === 'o') { reg = RG.PR4; sh = 0; } }
      // ---- ringer crop tee: contrast band at the neck (already trim) and a thin hem line
      // ---- kangaroo / split pouch pockets
      if (G.pocket === 'kangaroo' && front) { const pt = Math.max(ribTop - 5.2, -25.2), t = clamp((yy - pt) / (ribTop - pt), 0, 1), hw = 2.3 + 1.3 * t; fB = [yy > pt && yy < ribTop && Math.abs(x) < hw ? 1 : 0, -2, 1]; }
      if (G.pocket === 'split' && front) { const t = clamp((yy + 23.6) / (ribTop + 23.6), 0, 1), xo = 2.5 + 1.1 * t; const ax = Math.abs(x); fB = [yy > -23.6 && yy < ribTop && ax > 0.9 && ax < xo ? (x > 0 ? 1 : 2) : 0, -2, 1]; }
      if (G.pocket === 'work' && front) {
        // slanted hand-warmer welts low on each side, and a chest pocket with a small patch on the wearer's left
        const ax = Math.abs(x), lx = 2.2 + 0.42 * (yy + 23.4);
        fB = [ax > lx ? (x > 0 ? 1 : 2) : 0, yy > -23.6 && yy < ribTop - 0.2 ? -2 : -1, 1];
        if (x > 0.9 && x < 3.9 && yy > -30.0 && yy < -26.6) { fC = [x > 1.0 && x < 3.8 && yy > -29.9 && yy < -26.7 ? 1 : 0, -2, 1]; } else fC = [0, -2, 1];
        if (G.patch && x > 1.9 && x < 3.1 && yy > -29.1 && yy < -27.9) { reg = RG.PATCH; sh = 0; if (x > 2.3 && x < 2.7 && yy > -28.7 && yy < -28.3) reg = RG.PATCH2; }
      }
      if (G.pocket === 'flap' && front) {
        // denim jacket: yoke seam across the chest, two flap pockets, seams down from them
        const ax = Math.abs(x), inP = ax > 1.0 && ax < 3.9 && yy > -29.4 && yy < -26.4, flap = inP && yy < -28.4 + 0.25 * (2.45 - Math.abs(ax - 2.45));
        fB = [inP ? (flap ? 2 : 1) : 0, RS.l === RG.OUTL ? -2 : -2, 1];
        if (flap) sh = -1;
        if (Math.abs(ax - 2.45) < 0.45 && Math.abs(yy + 28.1) < 0.45) { reg = metal(L); sh = 0; }
        fC = [yy < -30.1 + 0.05 * ax * ax ? 1 : ax > 2.45 && yy > -26.4 ? 2 : 0, -2, 1];
      }
      if (G.pocket === 'slant' && front) {
        // slanted flap pockets, a snap at the point of each
        const ax = Math.abs(x), v = yy + 23.4 - (ax - 4.1) * 0.95, inP = ax > 2.4 && ax < 5.6 && v > -1.0 && v < 1.0;
        fB = [inP ? 1 : 0, -2, 1]; if (inP) { reg = RS.f; sh = 1; }
      }
      if (G.pocket === 'curve' && front) {
        // a seam curving in from under each arm and running down to the waist
        const ax = Math.abs(x), t = clamp((yy + 27.6) / 2.2, 0, 1), e = 7.4 - 3.6 * Math.sqrt(1 - (1 - t) * (1 - t));
        fB = [yy > -27.6 && ax > e ? 1 : 0, RS.f, 0];
      }
      if (G.spine && c < -0.3) fB = [x > 0 ? 1 : 0, RS.a, 0];
      if (G.collar === 'polo' && front) {
        // a soft knit collar lying open, over a short placket or a V
        const ax = Math.abs(x), u = (ax - 0.4) / 3.1, v = (yy - yT) / 2.7, inC = u > 0 && v > -0.3 && v < 1 - u * 0.5 && v < 0.3 + u * 1.3;
        if (inC) { reg = RS.t; sh = 0; }
        fA = [inC ? (x > 0 ? 4 : 5) : 0, -2, 1];
        if (!inC && G.tab && x > -0.9 && x < 1.1 && yy < -28.9) { reg = RS.t; sh = 0; fA = [6, -2, 0]; }
        if (!inC && G.vneck && ax < 1.3 && yy < yT + 1.7 - ax * 0.7) { reg = RS.t; sh = 0; fA = [7, -2, 1]; }
      }
      if (G.collar === 'point' && front) {
        // collar points lying on the chest
        const ax = Math.abs(x), u = (ax - 0.5) / 3.2, v = (yy - yT) / 3.0, inC = u > 0 && v > -0.2 && v < 1 - u * 0.55 && v < 0.35 + u * 1.25;
        if (inC) { reg = W8.sherpa ? RS.a : RS.m; sh = W8.sherpa || G.leather ? 0 : -1; }
        fA = G.leather ? [inC ? (x > 0 ? 4 : 5) : 0, RS.f, 1] : [inC ? 4 : 0, -2, 1];
      }
      // ---- zips, plackets, buttons, emblem, piping
      // hanging open: the zip runs down the edge of each side
      if (G.open && G.open.all) {
        const e = gapAt(G, yy), ax = Math.abs(x);
        if (front && ax < e + 0.95) { if (G.zip) { reg = metal(L) === RG.BRASS ? RS.f : metal(L); sh = 1; } else if (G.snaps || G.buttons) { reg = yy < ribTop + 0.4 && ((yy + 40) % 2.6) < 0.95 && x > 0 ? (G.snaps ? RG.SNAP : metal(L)) : reg; sh = 0; } }
      } else if (G.snaps && front) {
        fB = [x > 0.75 ? 1 : 0, -2, 1];
        if (Math.abs(x) < 0.55 && ((yy + 41) % 3) < 0.95 && (yy < -29 || yy > -24.6)) { reg = RG.SNAP; sh = 0; }
      }
      const zipped = G.zip && front && (!G.open || yy > G.open.y - 0.2) && !(G.open && G.open.all);
      if (zipped) fA = [x > 0 ? 1 : 2, metal(L), metal(L) === RG.SILVER ? 1 : 0];
      if (G.zip && G.open && !G.open.all && front && yy < G.open.y && yy > G.open.y - 0.9 && Math.abs(x) < 0.6) { reg = metal(L); sh = 0; }
      if (G.buttons && front && !(G.open && G.open.all)) { const bx = Math.abs(x - 0.0) < 0.55; if (!fA || fA[0] === 0) fA = [x > 0.75 ? 1 : 0, -2, 1]; if (bx && yy > G.open.y && ((yy + 40) % 2.6) < 0.95) { reg = metal(L); sh = 0; } }
      if (G.placket && front) { if (!fA || fA[0] === 0) fA = [x > 0.7 ? 1 : 0, -2, 1]; if (Math.abs(x) < 0.5 && ((yy + 40) % 2.4) < 0.9 && yy > yT + 0.6) { reg = RS.l; sh = -1; } }
      if (G.emblem && front && stamp(TINY.emblem, x - 2.0, yy + 28.4) === 'o') { reg = RS.l; sh = 0; }
      if (G.piping) {
        // yoke piping across the chest, sweeping down toward the underarm; colour-blocked above it
        const yk = -29.3 + 0.09 * x * x;
        if (yy < yk && W8.a) reg = RG.OUT2;
        fC = [yy < yk ? 1 : 0, RS.l, 0];
      }
      return pack(reg, sh, fA, fB, fC);
    }

    function matSleeve(pr, m, L, G, RS, W8) {
      const SG = G.sleeve; let reg = RS.m, sh = 0, fA = null, fB = null, fC = null;
      const yy = m[1] - by;
      if (G.stripes) { const k = Math.floor((yy + 40.2) / 1.5); if (k % 2) reg = RS.a; }


      if (G.piping && W8.a2) reg = RG.OUT3;
      if (pr.wp === 'bi') { if (J.squeeze && V.dot(V.sub(m, pr.c), pr.axes[1]) > pr.rad[1] * 0.45) sh = -1; if (G.plaid) { const q = plaid(m[0] + 40, yy + 41, RS); return pack(q[0], q[1]); } return pack(G.denim ? RS.f : reg, sh); }
      if (pr.wp === 'cap' || pr.wp === 'elbow') {
        if (G.fur) sh = tuft(m[0] + m[2] + 40, yy + 60);
        if (SG.bands && bandAt(G, yy)) reg = RS.a;
        if (SG.vert && vertAt(m[0] * 1.3 + 1)) reg = RS.a;
        if (SG.team && pr.wp === 'elbow' && yy < pr.c[1] - by) reg = RS.a;
        return pack(reg, sh, fA, fB, fC);
      }
      const t = axisT(pr, m);
      // around-the-arm angle: 0 = the forward fold side, +-pi/2 = outside/inside
      const ax = V.norm(V.sub(pr.b, pr.a)), base = V.lerp(pr.a, pr.b, t), rv = V.sub(m, base);
      const ou = V.sub(pr.ou, V.mul(ax, V.dot(pr.ou, ax))), fw = V.sub(pr.fw, V.mul(ax, V.dot(pr.fw, ax)));
      const th = Math.atan2(V.dot(rv, V.norm(ou)), V.dot(rv, V.norm(fw)));
      if (G.plaid) { const len = V.len(V.sub(pr.b, pr.a)), q = plaid(th * 2.6 + 40, t * len + (pr.wp === 'fore' ? 0.5 : 2.1), RS); reg = q[0]; sh = q[1]; }
      if (G.denim && Math.abs(th - 0.35) < 0.75 && t > 0.15 && t < 0.78) reg = RS.f;
      const along = t * V.len(V.sub(pr.b, pr.a)), down = along + (pr.wp === 'fore' ? 5.8 : 0);
      if (G.fur) sh = tuft(th * 2.6 + 40, down + 60);
      if (G.leather && !(pr.wp === 'fore' && t > pr.cuffT)) { const q = Math.sin(down * 1.75 + th * 1.1 + (pr.arm > 0 ? 0.6 : 0)), bent = clamp(1 - Math.abs(down - 5.8) / 3.4, 0, 1); if (q > 0.9 - 0.35 * bent) sh = -1; else if (q < -0.95 + 0.3 * bent && !pale) sh = 1; }
      if (SG.bands) reg = bandAt(G, by + pr.a[1] - by + along) ? RS.a : RS.m;
      if (SG.vert && ((((th * 2.4 + 41) % 4) + 4) % 4) < 1.7) reg = RS.a;
      if (G.pins) fA = [Math.floor((down + 60) / G.pins), RS.l, 0];
      if (SG.team) { if (pr.wp === 'up' ? t > 0.52 : t > 0.16 && t < 0.4) { reg = RS.a; sh = 0; } }
      if (SG.seamed) fA = [th > 0.35 ? 1 : 0, Math.abs(th - 0.35) < 1.2 ? RS.f : -1, 0];
      if (pr.wp === 'up') {
        const aa = t * pr.T;
        if (SG.band && aa > pr.T - SG.band / 4) { reg = RS.t; sh = 0; }
        if (SG.hemLine) fC = [aa > pr.T - 0.14 ? 1 : 0, -2, 1];
        if (SG.raglan || G.piping) fC = [th > 0 ? 1 : 0, Math.abs(th) < 1.2 ? RS.l : -1, 0];
        if (SG.pocket && pr.arm > 0) { const inP = aa > 0.3 && aa < 0.62 && Math.abs(th - Math.PI / 2) < 0.55; fB = [inP ? 1 : 0, -2, 1]; if (inP && aa < 0.36) { reg = metal(L); sh = 1; } }
        if (isCap(pr, m)) return pack(reg, 2);
        return pack(reg, sh, fA, fB, fC);
      }
      // forearm: bunched folds above a rib cuff
      if (t > pr.cuffT) { reg = G.denim || G.plaid || SG.plain ? reg : RS.t; sh = SG.plain && Math.floor(th * 2.6 + 40) % 2 ? 1 : 0; if (SG.plain || G.pins) fA = [99, -2, 1]; if (SG.team && t > pr.cuffT + (1 - pr.cuffT) * 0.42) reg = RS.a; if (G.denim || SG.button) { fC = [1, -2, 1]; if (Math.abs(th - Math.PI / 2) < 0.45 && t > pr.cuffT + (1 - pr.cuffT) * 0.35) { reg = G.plaid ? RS.l : metal(L); sh = 0; } } }
      else if (G.denim || SG.button) fC = [0, -2, 1];
      if (SG.bunch && !G.fur && !G.leather && t < pr.cuffT && t > 0.4) { const ph = (t - 0.4) * 24; if (Math.sin(ph + th * 0.6) > 0.8) sh = 1; }
      if (SG.raglan || G.piping) fA = [th > 0 ? 1 : 0, Math.abs(th) < 1.2 ? RS.l : -1, 0];
      if (isCap(pr, m)) return pack(reg, 2);
      return pack(reg, sh, fA, fB, fC);
    }
    const axisT = (pr, mm) => { const ab = V.sub(pr.b, pr.a); return clamp(V.dot(V.sub(mm, pr.a), ab) / (V.dot(ab, ab) || 1), 0, 1); };
    const isCap = (pr, mm) => { if (!pr.clip) return false; for (const cl of pr.clip) { const v = V.dot(V.sub(mm, cl.c), cl.n); if (v > -0.06) return true; } return false; };

    function matPants(pr, m, L, G, RS, W8) {
      let reg = RS.m, sh = 0, fA = null, fB = null, fC = null;
      const yy = m[1] - by;
      // camo: big soft blobs in three colours, fixed to the cloth
      if (W8.camo) { const n1 = vnoise(m[0] * 0.42 + 3, m[1] * 0.3, m[2] * 0.42), n2 = vnoise(m[0] * 0.5 + 11, m[1] * 0.36 + 5, m[2] * 0.5); reg = n1 > 0.62 ? RS.a : n2 > 0.64 ? RS.f : n1 < 0.3 && n2 < 0.4 ? RS.l : RS.m; }
      if (pr.wp === 'toggle') return pack(RS.l, 0);
      if (pr.wp === 'cargo') {
        // bellows pocket: flap on top, button under it
        const rel = V.sub(m, pr.cc), v = V.dot(rel, pr.ax); fB = [v < -0.75 ? 1 : 0, -2, 1]; if (v < -0.75) sh = -1; if (Math.abs(v + 0.6) < 0.3 && Math.abs(V.dot(rel, pr.fw)) < 0.45) { reg = RS.l; }
        return pack(reg, sh, fA, fB, fC);
      }
      if (pr.wp === 'body') {
        const x = m[0], cz = czAt(yy), z = m[2] - cz, phi = Math.atan2(x, z), c = Math.cos(phi), front = c > 0.25, back = c < -0.35;
        const yT = L.rise + (G.low && s.m ? 0.25 * Math.max(0, -c) : 0), band = (G.band || 1.0) + (belt ? 0.45 : 0);
        if (yy < yT + band) {
          // a studded belt through the loops (the mall fit): black leather, a row of studs, a silver buckle
          if (belt) { const ph = phi, stud = Math.abs(((ph * 5.2 + 40) % 1.0) - 0.5) < 0.2 && Math.abs(yy - (yT + band * 0.5)) < 0.35; if (front && Math.abs(x) < 1.1) return pack(RG.SILVER, Math.abs(x) < 0.4 ? 1 : 0, [1, -2, 1]); return pack(stud ? RG.SILVER : RG.BELT, 0, [1, -2, 1]); }
          reg = RS.t; sh = 0;
          if (G.elastic) { if (Math.abs(((phi * 6 + 40) % 1.0) - 0.5) < 0.12) sh = 1; }
          else { const lp = [0.62, 1.32, 2.05].some((a) => Math.abs(Math.abs(phi) - a) < 0.08); if (lp) sh = 1; if (front && Math.abs(x) < 0.5) { reg = metal({ G: { zip: 'b' } }); sh = 0; } }
          fA = [0, -2, 1];
          if (G.strings && front && Math.abs(Math.abs(x) - 0.9) < 0.42 && yy > yT + band * 0.5) { reg = RG.BOTL; if (!W8.l) reg = R.SOCK; }
          return pack(reg, sh, [1, -2, 1]);
        }
        if (G.strings && front && Math.abs(Math.abs(x) - 0.9 - (yy - yT - band) * 0.12) < 0.42 && yy < yT + band + 2.0) { reg = W8.l ? RS.l : R.SOCK; return pack(reg, 0, [0, -2, 1]); }
        fA = [0, -2, 1];
        if (G.fly && front) { const fx = x - 0.55; fC = [fx > 0 && yy < -16.4 ? 1 : 0, Math.abs(fx) < 0.6 || (yy > -17.4 && fx > -0.2 && fx < 1.2) ? (W8.l ? RS.l : -2) : -1, W8.l ? 0 : 1]; }
        if (G.jeanPockets && front) { const ax = Math.abs(x), ex = (ax - L.legR0 - 2.4) / (L.legR0 - 0.9), ey = (yy - yT) / 2.6; fB = [ex * ex + ey * ey < 1 ? 1 : 0, W8.l ? RS.l : -2, W8.l ? 0 : 1]; }
        if (G.jeanPockets && back) { const ax = Math.abs(x), inP = ax > 1.0 && ax < 3.9 && yy > yT + band + 0.6 && yy < -16.2 + (ax - 1) * 0.15; fB = [inP ? 1 : 0, W8.l ? RS.l : -2, W8.l ? 0 : 1]; }
        if (G.panel || W8.twin || G.piping) return sideDetail(reg, sh, phi, Math.abs(Math.sin(phi)), fA, fB, fC, W8, G, RS, yy, L, true, x);
        return pack(reg, sh, fA, fB, fC);
      }
      // ---- trouser legs
      const t = pr.t === 'limb' ? axisT(pr, m) : 0.5;
      let th = 0;
      if (pr.wp === 'knee') { const rv = V.sub(m, pr.c); th = Math.atan2(V.dot(rv, pr.ou) * pr.leg, V.dot(rv, pr.fw)); }
      else { const base = V.lerp(pr.a, pr.b, t), rv = V.sub(m, base); th = Math.atan2(V.dot(rv, pr.ou) * pr.leg, V.dot(rv, pr.fw)); }
      // th: 0 = front of the leg, +pi/2 = outside, -pi/2 = inside
      const Lp = pr.wp === 'thigh' ? t * 0.5 : pr.wp === 'knee' ? 0.5 : 0.5 + t * 0.5; // 0 at the hip .. 1 at the hem
      if (G.denim) {
        // fades: worn lighter down the front of the thighs and over the knees, darker toward the seams
        const fr = Math.cos(th), fade = (pr.wp === 'thigh' && t > 0.12 && t < 0.92 && fr > 0.55 - 0.2 * bump(t, 0.5, 0.3)) || (pr.wp === 'knee' && fr > 0.72) || (pr.wp === 'shin' && t < 0.3 && fr > 0.8);
        if (fade && !W8.flame) reg = RS.f;
        // whiskers at the top of the thighs
        if (pr.wp === 'thigh' && t > 0.06 && t < 0.3 && th < 0.1 && th > -1.1 && Math.abs(((t * 9 + th * 0.8) % 1) - 0.5) < 0.12 && !W8.flame) reg = RS.f;
        if (W8.flame) { const fl = flame(th, Lp); if (fl) reg = RS.a; }
        // outer side seam (with studs on the studded wash)
        fC = [th > Math.PI / 2 ? 1 : 0, Math.abs(th - Math.PI / 2) < 0.9 ? (W8.l ? RS.l : -2) : -1, W8.l ? 0 : 1];
        if (W8.studs && Math.abs(th - 1.12) < 0.26 && ((Lp * 26) % 2) < 0.85 && Lp > 0.04 && Lp < 0.97) { reg = RG.SILVER; sh = 0; }
      }
      if (G.arc) { const u = 0.95 - 0.75 * Math.sin(Math.PI * clamp(Lp, 0, 1)) ; fC = [th > u ? 1 : 0, Math.abs(th - u) < 0.9 ? RS.l : -1, 0]; }
      if (G.cargo) { fC = [th > Math.PI / 2 ? 1 : 0, Math.abs(th - Math.PI / 2) < 0.9 ? -2 : -1, 1]; if (pr.wp === 'knee') fB = [m[1] > pr.c[1] - 0.2 ? 1 : 0, -2, 1]; }
      if (G.pleats && pr.wp === 'shin' && t > 0.55) { if (Math.sin((th * 3.2 + t * 9)) > 0.8) sh = 1; }
      if (pr.cinch && t > 0.72 && t < 0.97) { if (Math.sin(th * 5 + t * 30) > 0.62) sh = 1; }
      if (pr.wp === 'shin') {
        if (pr.cut) { if (t > 0.9) fB = [1, -2, 1]; else fB = [0, -2, 1]; }
        else if (G.hem && G.hem.stack && t > 0.6) { const ph = t * pr.Lsh * 4.3; if (Math.sin(ph) < -0.55) sh = Math.max(sh, 1); }
      }
      if (pr.wp !== 'thigh' && isCap(pr, m)) { return pack(reg, 3); }
      if (G.panel || W8.twin || G.piping) return sideDetail(reg, sh, th, 0, fA, fB, fC, W8, G, RS, Lp, L, false);
      return pack(reg, sh, fA, fB, fC);
    }
    // side panel / track stripes / wind-pant piping, on the seat (phi) or the leg (th); the side stripe sits a little
    // forward of the true side seam, as on real track pants, so it shows from the front too
    const SIDE = 1.25;
    function sideDetail(reg, sh, ang, _s, fA, fB, fC, W8, G, RS, Lp, L, seat, x) {
      if (seat) {
        const side = Math.abs(ang) - SIDE;
        if (W8.a && G.panel && Math.abs(side) < 0.26) reg = RS.a;
        if (G.panel && W8.l) { if (W8.twin) fC = [Math.abs(side) < 0.08 ? 1 : side > 0.24 ? 2 : side < -0.24 ? 0 : 1, RS.l, 0]; else fC = [side < -0.26 ? 0 : 1, RS.l, 0]; }
        if (G.piping) { const yk = L.rise + (G.band || 1) + 1.3 + 0.035 * x * x; fC = [Lp < yk ? 1 : 0, Math.cos(ang) > 0.3 ? RS.l : -1, 0]; }
        return pack(reg, sh, fA, fB, fC);
      }
      const th = ang, side = th - SIDE;
      if (W8.a && G.panel && side > -0.22 && side < 0.5) reg = RS.a;
      if (G.panel && W8.l) { if (W8.twin) fC = [side < -0.2 ? 0 : side < 0.2 ? 1 : 2, Math.abs(side) < 0.7 ? RS.l : -1, 0]; else fC = [side < -0.22 ? 0 : 1, Math.abs(side) < 1.0 ? RS.l : -1, 0]; }
      if (G.piping) { const tp = 0.2 + 0.55 * sstep(0.35, 0.75, Lp); fC = [th > tp ? 1 : 0, Math.abs(th - tp) < 1.0 ? RS.l : -1, 0]; }
      return pack(reg, sh, fA, fB, fC);
    }
    // flame print rising from the hem on the front of each leg (light acid wash)
    // three tongues per leg, each widening from a hooked tip near the knee toward a solid base at the hem, with thorns
    const TONGUES = [[-0.72, 0.34], [0.02, 0.24], [0.74, 0.38]];
    function flame(th, Lp) {
      if (Math.abs(th) > 1.35) return false;
      for (const [c0, tip] of TONGUES) {
        const v = Lp - tip; if (v < 0) continue;
        const c = c0 + 0.16 * Math.sin(v * 9 + c0 * 3) * (1 - v), w = 0.36 * Math.min(1, v / 0.32) + 0.05;
        const thorn = ((v * 30) % 3) < 0.9 && v > 0.08 ? 0.12 : 0;
        if (Math.abs(th - c) < w + thorn) return true;
      }
      return Lp > 0.93;
    }

    // ================================================================ COVERED (body under cloth reads as cloth)
    const boxers = botG && cfg.boxers != null && cfg.boxers >= 0;
    const belt = !!(cfg.acc && cfg.acc.belt) && botG && !botG.elastic;
    function covered(pr, m) {
      const yy = m[1] - by;
      if (pr.mat === 'torso') {
        if (outer && yy >= outer.y0 && yy <= outer.y1) return [RG.OUT, 0];
        if (top && yy >= top.y0 && yy <= top.y1) return [yy < top.y0 + 0.8 && top.G.collarH ? R.TRIM : R.TOP, 0];
        if (pants && yy >= pants.rise) return [yy < pants.rise + (pants.G.band || 1) ? R.WAIST : R.BOT, 0];
        if (boxers && yy >= pants.rise - 1.5) { const mid = yy > pants.rise - 1.05 && yy < pants.rise - 0.35; const ph = Math.atan2(m[0], m[2] - czAt(yy)); return [mid && Math.floor((ph + 4) * 7) % 3 !== 0 ? RG.BOX2 : RG.BOX, 0]; }
        return null;
      }
      if (pr.mat === 'arm') {
        const Ls = [outer, top].filter((L) => L && L.G.sleeve);
        if (!Ls.length) return null;
        const reg = Ls[0].kind === 'out' ? RG.OUT : R.TOP;
        if (pr.seg === 'delt') return [reg, 0];
        if (pr.seg === 'up' || pr.seg === 'bi') { const t = axisT(pr, m); for (const L of Ls) if (L.G.sleeve.type === 'long' || t < (pr.seg === 'bi' ? 0.2 : L.G.sleeve.T - 0.05)) return [L.kind === 'out' ? RG.OUT : R.TOP, 0]; return null; }
        if (pr.seg === 'fore') { for (const L of Ls) if (L.G.sleeve.type === 'long') return [L.kind === 'out' ? RG.OUT : R.TOP, 0]; return null; }
        return null;
      }
      if (pr.mat === 'leg' && pants) {
        if (pr.seg === 'thigh' || pr.seg === 'knee') return [R.BOT, 0];
        if (pr.seg === 'calf') { if (!pants.G.cut) return [R.BOT, 0]; const t = axisT(pr, m); if (t < pants.G.cut - 0.04) return [R.BOT, 0]; }
      }
      return null;
    }

    // ================================================================ ART (words, numbers, studs: placed pixel by pixel, so they never break up)
    function art(out, B, prims, ctx, pal) {
      const { view } = ctx, W = A.W, H = A.H, tone0 = out.tone0;
      const at = (p) => { const v = view.to(p); return [Math.floor(v[0] + (view.tx || 0) + A.AX + 1e-4), Math.floor(v[1] + (view.ty || 0) + A.AY + 1e-4), v[2]]; };
      const own = (x, y, test) => { if (x < 0 || y < 0 || x >= W || y >= H) return -1; const i = y * W + x, k = B.prim[i]; return k >= 0 && test(prims[k]) ? i : -1; };
      // (each dot takes the light the cloth under it has)
      const inkAt = (i, rp, flat) => { const t = tone0[i]; out[i] = flat ? (t >= 4 ? rp.sh : rp.base) : t >= 3 ? rp.sh : t <= 1 ? rp.hi : rp.base; };
      const facing = (n) => view.to(n)[2];
      for (const L of [top, outer]) {
        if (!L) continue; const G = L.G, W8 = wayOf(L.kind), RS = RGS[L.kind], cloth = (pr) => pr.wl === L.kind && pr.wp === 'body';
        // where a drawing on the chest or back goes: centred on the seam, its rows a set distance down the body
        const spot = (yy, back) => { const phi = back ? Math.PI : 0, r = L.p(yy, phi) || L.p(yy, phi + 0.5) || 5; return at([0, yy + by, czAt(yy) + (back ? -r : r)]); };
        const lay = (map, rp, X, Y, back, flat) => map.forEach((row, dy) => [...row].forEach((ch, dx) => { if (ch !== '#') return; const i = own(X + dx, Y + dy, cloth); if (i >= 0) inkAt(i, rp, flat); }));
        const f = facing([0, 0, 1]), sx = view.to([0, 0, 1])[0], turned = f < 0.93, isOpen2 = G.open && G.open.all;
        if (G.word && f > 0.55) {
          const [X, Y] = spot(G.bands ? -25.5 : -27.4, false); let lo = X, hi = X;
          const seen = (x) => own(x, Y, (p2) => p2.wl === L.kind && p2.wp === 'body') >= 0 || (isOpen2 && Math.abs(x - X) < 5); while (seen(lo - 1)) lo--; while (seen(hi + 1)) hi++;
          const room = hi - lo + 1, mp = WORDS[G.word][room < WORDS[G.word][0][0].length + (turned ? 1 : 0) ? 1 : 0], w = mp[0].length, x0 = Math.max(Math.min(X - Math.floor(w / 2) - (turned ? Math.round(sx * 2.4) : 0), Math.max(hi - w + 1, lo)), lo), y0 = Y - 1;
          if (!isOpen2) lay(mp, A.ramp(L.kind === 'top' ? W8.p : W8.a), x0, y0, false, true);
          else { const e = Math.round(gapAt(G, -27)) + 1; lay(mp.map((r) => [...r].map((c, k) => (Math.abs(k - w / 2 + 0.5) < e ? '.' : c)).join('')), A.ramp(W8.a), x0, y0, false, true); }
          if (G.under) lay(['#..#..#..#'], pal[RG.PR3], x0 + (w >> 1) - 4, y0 + 4, false, true);
          if (G.script && !isOpen2) lay(turned ? ['..#..#.', '##.##.#'] : ['...#..#..', '##.##.###'], A.ramp(W8.p), x0 + w - (turned ? 7 : 8), y0 + 4, false, true);
        }
        if (G.number) {
          const mp = [0, 1, 2, 3, 4].map((r) => digits(numOf(cfg)).split('').map((c) => DIG[c][r]).join(turned ? '.' : '..'));
          for (const back of [false, true]) { const ff = back ? -f : f; if (ff < 0.55) continue; const [X, Y] = spot(-24.6, back), w = mp[0].length, x0 = X - Math.floor(w / 2) - (Math.abs(ff) < 0.93 ? Math.sign(back ? -sx : sx) : 0); lay(mp, A.ramp(W8.p), x0, Y - 1 - (back ? 2 : 0), back, true);
            if (!back && G.script) lay(turned ? ['#.#..#.', '.#.##.#'] : ['#..#.#..#', '.##.#.##.'], A.ramp(W8.l), x0 + (turned ? 0 : 0), Y - 4, false, true); }
          if (G.badge && f > 0.4) { const ph = 0.62, r = L.p(-29.0, ph), [X, Y] = at([r * Math.sin(ph), -29.0 + by, czAt(-29) + r * Math.cos(ph)]); lay(['##', '##'], A.ramp(W8.p), X, Y - 1, false, true); }
        }
        // studs: one pixel each, a set distance apart along a line on the cloth
        const metalR = pal[metal(L)], stud = (p, zs, test) => { const [X, Y, z] = at(p), i = own(X, Y, test); if (i >= 0 && Math.abs(B.z[i] - z) < zs) { const t = tone0[i]; out[i] = t >= 4 ? metalR.deep : t === 3 ? metalR.sh : metalR.hi; } };
        if (G.studs) {
          for (const pr of prims) {
            if (pr.wl !== L.kind || (pr.wp !== 'up' && pr.wp !== 'fore')) continue;
            const ax = V.norm(V.sub(pr.b, pr.a)), len = V.len(V.sub(pr.b, pr.a)), ou = V.norm(V.sub(pr.ou, V.mul(ax, V.dot(pr.ou, ax)))), fw = V.norm(V.sub(pr.fw, V.mul(ax, V.dot(pr.fw, ax)))), ang = 0.95, dir = V.add(V.mul(fw, Math.cos(ang)), V.mul(ou, Math.sin(ang)));
            for (let q = pr.wp === 'up' ? 0.6 : 1.4; q < len * (pr.wp === 'fore' ? pr.cuffT - 0.05 : 0.98); q += 2) { const t = q / len, o = pr.off ? pr.off(t) : [0, 0, 0]; stud(V.add(V.add(V.lerp(pr.a, pr.b, t), o), V.mul(dir, pr.rf(t))), 1.1, (p2) => p2.wl === L.kind && p2.arm === pr.arm); }
          }
          if (f < 0.2) for (let k = -4; k <= 4; k++) { const ph = Math.PI + k * 0.26, yy = -22.2 + 0.055 * k * k, r = L.p(yy, ph); stud([r * Math.sin(ph), yy + by, czAt(yy) + r * Math.cos(ph)], 1.2, cloth); }
        }
        if (G.backArt && f < -0.55) { const [X, Y] = spot(-26.4, true), rp = pal[RS.m]; const mp = turnedArt(f); mp.forEach((row, dy) => [...row].forEach((ch, dx) => { if (ch === '.') return; const i = own(X + dx - Math.floor(row.length / 2), Y - 2 + dy, cloth); if (i >= 0) out[i] = ch === '#' ? A.mix(rp.spec, rp.hi, 0.4) : A.mix(rp.hi, rp.base, 0.35); })); }
        if (G.studPatch && f > 0.3) { const ph = 0.6; for (let r0 = 0; r0 < 3; r0++) for (let c0 = 0; c0 < 3; c0++) { const yy = -28.9 + r0, r = L.p(yy, ph); if (!r) continue; const [X, Y] = at([r * Math.sin(ph), yy + by, czAt(yy) + r * Math.cos(ph)]), i = own(X + c0 - 1, Y, cloth); if (i >= 0) { const q = (r0 + c0) % 2 === 0; out[i] = q ? (tone0[i] >= 3 ? metalR.sh : metalR.base) : pal[RG.PATCH].sh; } } }
        if (G.pocket === 'slant' && f > 0.3 && !0) for (const d of [-1, 1]) { const x = 3.0, yy = -24.0, ph = Math.asin(clamp((d * x) / (L.p(yy, 0.4 * d) || 8), -0.95, 0.95)), r = L.p(yy, ph); stud([r * Math.sin(ph), yy + by, czAt(yy) + r * Math.cos(ph)], 1.2, cloth); }
        // the number patch on a team jacket's sleeve
        if (G.sleeve && G.sleeve.team) for (const pr of prims) {
          if (pr.wl !== L.kind || pr.wp !== 'up') continue; const n = V.norm(pr.ou), g = view.to(n)[2]; if (g < -0.15) continue;
          const dir = V.norm(V.add(V.mul(V.norm(pr.fw), g > 0.75 ? 0 : 0.75), n)), t = 0.76, [X, Y] = at(V.add(V.lerp(pr.a, pr.b, t), V.mul(dir, pr.rf(t)))), rp = A.ramp(W8.p), test = (p2) => p2.wl === L.kind && p2.arm === pr.arm;
          const mp = g > 0.75 ? ['###', '###'] : ['##', '##']; mp.forEach((row, dy) => [...row].forEach((ch, dx) => { if (ch !== '#') return; const i = own(X + dx - Math.floor(row.length / 2), Y - 1 + dy, test); if (i >= 0) inkAt(i, rp, true); }));
        }
      }
    }
    const turnedArt = (f) => (f < -0.93 ? ['#..o.#..o..#', '#o.#.#o.#.o#', '.#o##.##o#.#', '.###o##.###.', '..#.o#.#.#..', '..o..#...o..'] : ['#.o.#..#', '#o##.#o#', '.##o###.', '.#.#o.#.', '.o..#...']);

    return { hoodUp, hoodRim, tuckHair, layers, top, outer, pants, surfR, art, sleeves, legs, shells, material, covered, sockTop: botG && botG.socks ? botG.socks : -7.2 };
  }

  const api = { NOHOOD, shade, isWornOpen, DIG, plan, palette, TOPS, OUTERS, BOTTOMS, PRINTS, PRINT_IDS, BOXERS, way, RG };
  F.HOOK.wear = api;
  return api;
})();
if (typeof module !== 'undefined') module.exports = WEAR;
