/* Vexel shoes. On people's feet every shoe is pixel art, drawn by hand for the side, the front and the heel, and put
   together from those for every angle in between, so it reads as a shoe at this size and never breaks up. It's set into
   the figure with its own depth, so trouser hems fall over it and the other leg passes in front of it. The bigger
   pictures in Customize are in kickshots.js; both take their colours from the same colourways. */
const KICKS = (() => {
  const A = (typeof AV !== 'undefined') ? AV : require('./av3.js');
  const F = (typeof FIG !== 'undefined') ? FIG : require('./fig.js');
  const { R, W, AX, AY } = A; const V = F.V;
  const KR = { K1: 70, K2: 71, K3: 72, KL: 73, KS: 74, KS2: 75, KI: 98, K4: 99 };
  // one letter per pixel: what it's made of, and how light it is
  const LEG = {
    m: [KR.K1, 2], M: [KR.K1, 1], n: [KR.K1, 3], N: [KR.K1, 4], // the main upper
    a: [KR.K2, 2], A: [KR.K2, 1], b: [KR.K2, 3], B: [KR.K2, 4], // the second colour: overlays, heel, toe cap
    x: [KR.K3, 2], X: [KR.K3, 1], y: [KR.K3, 3],                // the accent
    l: [KR.KL, 2], L: [KR.KL, 1], j: [KR.KL, 3],                // laces
    s: [KR.KS, 2], S: [KR.KS, 1], t: [KR.KS, 3], T: [KR.KS, 4], // midsole
    o: [KR.KS2, 2], O: [KR.KS2, 1], p: [KR.KS2, 3],             // outsole
    i: [KR.KI, 2], I: [KR.KI, 3],                               // tongue and lining
    k: [KR.K4, 2], K: [KR.K4, 1], q: [KR.K4, 3],                // a last colour: patches, buckles, foxing
    g: [KR.KI, 2],                                              // the elastic on a slip-on
    z: [R.SOCK, 2], Z: [R.SOCK, 3],
  };
  const CH = Object.keys(LEG), CODES = CH.map((c) => LEG[c]), CODE = Object.fromEntries(CH.map((c, i) => [c, i]));
  // colours by part: m main, a second, x accent, l laces, s midsole, o outsole, i tongue, k last colour
  const C = (n, m, o = {}) => ({ n, m, ...o });
  const WH = '#f4f4f6', BK = '#1f2025', OFF = '#f1ebde', GUM = '#b9824a';
  /* S: the side, toe to the right (the ankle comes down into column 2, so the heel sits right under the leg). F: the front, toe to us. B: the heel.
     Bottom rows sit on the floor. Everything else (turned, tipped up) is made from these. */
  const STYLES = {
    // ---- clean court shoe: plain leather, a coloured heel and tongue
    low: { n: 'Low-tops',
      S: ['a...L...', 'aAmmnL..', 'abmmmmMm', 'SSssssst'],
      F: ['.aab.', 'mLjLn', 'MMmmn', 'Sssst'],
      B: ['.AAb.', 'mAabn', 'Mmmmn', 'Sssst'],
      ways: [C('White', WH, { a: '#dfe1e6' }), C('Panda', WH, { a: BK }), C('Black', BK, { a: '#2e3037', l: WH }), C('Fog', '#ececef', { a: '#a6a9b0' }), C('Varsity red', WH, { a: '#c3262e' }), C('Forest', WH, { a: '#275a3c' }), C('Royal', WH, { a: '#2f63c9' }), C('Pink', WH, { a: '#f3a6bf' })] },
    // ---- colour-blocked court low: overlays at the toe, eyelets and heel over a light base, two slanted bars on the side
    varsity: { n: 'Varsity lows',
      S: ['a...L...', 'aAmxaL..', 'aaxmmaMa', 'SSssssst'],
      F: ['.III.', 'aLjLb', 'aMMmb', 'Sssst'],
      B: ['.AAb.', 'aAabb', 'Aaabb', 'Sssst'],
      ways: [C('Black / white', WH, { a: BK, x: BK, i: BK }), C('Royal', WH, { a: '#2558c4', x: '#2558c4', i: WH }), C('Red', WH, { a: '#c8262f', x: '#c8262f', i: WH }), C('Forest', WH, { a: '#1f6b46', x: '#1f6b46', i: WH }), C('Orange', WH, { a: '#ee7a22', x: '#ee7a22', i: WH }), C('Sky', WH, { a: '#8dbfe9', x: '#8dbfe9', i: WH }), C('Plum / gold', '#f0c24a', { a: '#53308c', x: '#53308c', i: '#53308c', l: '#53308c', s: WH }), C('Sand', '#f3ead9', { a: '#c39d6d', x: '#7f5b38', i: '#f3ead9', s: '#f3ead9', o: GUM }), C('Pink', '#fbe9ee', { a: '#ee8fb0', x: '#ee8fb0', i: '#fbe9ee' }), C('Grey fog', '#f1f1f3', { a: '#9a9ea7', x: '#9a9ea7', i: '#f1f1f3' })] },
    // ---- low canvas-and-suede skate shoe on a thick foxed sole
    deck: { n: 'Skate lows',
      S: ['m...L...', 'mMaAaL..', 'mnaaammM', 'SSSSssst'],
      F: ['.III.', 'aLLLb', 'MMmmn', 'SSsst'],
      B: ['.MMn.', 'aMmnb', 'AMmnb', 'SSsst'],
      ways: [C('Black / white', BK, { a: '#2b2c33', x: BK, l: WH, s: OFF, k: WH }), C('Navy', '#263253', { a: '#31406a', x: '#263253', l: WH, s: OFF, k: WH }), C('Burgundy', '#6b2230', { a: '#7d2c3b', x: '#6b2230', l: WH, s: OFF, k: WH }), C('Forest', '#2b4f3a', { a: '#e9e0cc', x: '#2b4f3a', l: WH, s: OFF, k: '#e9e0cc' }), C('Black / gum', BK, { a: '#2b2c33', x: '#8c5a2c', l: BK, s: GUM, k: GUM }), C('Mustard', '#d9992f', { a: '#e2a840', x: '#d9992f', l: WH, s: OFF, k: WH }), C('Dusty blue', '#7d9bbd', { a: '#8eabca', x: '#7d9bbd', l: WH, s: OFF, k: WH }), C('Cream / brown', '#7a5236', { a: '#efe6d3', x: '#7a5236', l: OFF, s: OFF, k: OFF })] },
    // ---- laceless skate slip-on; the first few come in checks
    slipon: { n: 'Slip-ons',
      S: ['g...g...', 'mamgmM..', 'amamamam', 'SSSSssst'],
      F: ['.gIg.', 'mamam', 'amama', 'SSsst'],
      B: ['.ggg.', 'mamam', 'amama', 'SSsst'],
      ways: [C('Checks', '#f3efe6', { a: BK, x: BK, s: OFF, k: BK, i: BK }), C('Red checks', '#f3efe6', { a: '#c4303a', x: '#c4303a', s: OFF, k: '#c4303a', i: '#c4303a' }), C('Sky checks', '#f3efe6', { a: '#7fb2dc', x: '#7fb2dc', s: OFF, k: '#7fb2dc', i: '#5d8fba' }), C('Black', '#24252b', { a: '#24252b', x: '#24252b', s: OFF, k: WH }), C('White', '#f1f1f3', { a: '#f1f1f3', x: '#c9ccd3', s: WH, k: '#c4303a' }), C('Navy', '#283456', { a: '#283456', x: '#283456', s: OFF, k: WH }), C('Sage', '#8da07f', { a: '#8da07f', x: '#8da07f', s: OFF, k: OFF })] },
    // ---- slim retro running shoe: mesh with layered overlays, a sculpted heel and a pod in the sole
    retro: { n: 'Retro runners',
      S: ['x...L...', 'xAmxmL..', 'aaxmmaMa', 'kKSssSst'],
      F: ['.XXy.', 'aLjLb', 'AMmmb', 'aSssb'],
      B: ['.XXy.', 'aAxbb', 'Aaabb', 'SkKkt'],
      ways: [C('Cream / silver', '#f3eee1', { a: '#b9bec8', x: '#2e4a86', s: '#f5f1e7', k: '#c98a4a', o: '#5a4a3a' }), C('White / blue', '#f4f5f8', { a: '#d5dae3', x: '#2c62d6', s: WH, k: '#5d8df0', o: '#26324f' }), C('Silver / black', '#c9ced6', { a: '#8d939f', x: '#1f2025', s: '#eceef2', k: '#1f2025', o: '#1f2025' }), C('Sage', '#e9ead9', { a: '#93a585', x: '#4d6446', s: '#f3f0e2', k: '#d6a75c', o: '#5a5140' }), C('Midnight', '#2b3350', { a: '#46527a', x: '#d8dde8', s: '#e8eaf0', k: '#8fa6dd', o: '#1f2433' }), C('Shell pink', '#f7e6e3', { a: '#cfb3ae', x: '#c25d6f', s: '#f7f2ea', k: '#eaa9ae', o: '#6a5450' }), C('Graphite / lime', '#4a4e57', { a: '#2b2e35', x: '#b8d541', s: '#d9dce1', k: '#b8d541', o: '#1f2025' }), C('Clay', '#f1e4d3', { a: '#b36a43', x: '#5f3422', s: '#f4ecdd', k: '#e0b06c', o: '#4b3528' })] },
    // ---- big-soled runner
    runner: { n: 'Chunky runners',
      S: ['a...L...', 'aAmxaL..', 'abxmaaMm', 'SSaaSSst'],
      F: ['.III.', 'aLjLb', 'aMMmb', 'SSsst'],
      B: ['.AAb.', 'aAxbb', 'Aaabb', 'SSast'],
      ways: [C('Rain cloud', '#c6c9cf', { a: '#8d9199', s: '#f1eee6', x: '#5f646d' }), C('Sea salt', '#f0eadd', { a: '#c7b59a', s: '#f6f2e9', x: '#8b7355' }), C('Navy cream', '#efe9da', { a: '#2a3552', s: '#f4efe3', x: '#2a3552' }), C('Triple black', '#2b2c31', { a: '#1b1c1f', s: '#36383e', x: '#4a4c52', l: '#4a4c52', i: '#2b2c31' }), C('Silver', '#dfe2e7', { a: '#a6abb4', s: WH, x: '#5f7aa8' }), C('Moss', '#d9d8c3', { a: '#6d7a52', s: '#f1ecdd', x: '#4a4334' })] },
    // ---- padded skate high-top
    skatehi: { n: 'Skate high-tops', hi: true,
      S: ['MMmmL...', 'nnnnL...', 'mMaaaL..', 'mmakamL.', 'nmaaammM', 'SSSSssst'],
      F: ['.iLi.', 'mLLLn', 'mIIIn', 'aLLLb', 'MMmmn', 'SSsst'],
      B: ['.MMn.', 'nnnnN', 'MMmmn', 'aMmnb', 'AMmnb', 'SSsst'],
      ways: [C('Black / white', BK, { a: '#2b2c33', x: BK, s: OFF, l: WH, k: WH }), C('Navy', '#26304d', { a: '#324069', x: '#26304d', s: OFF, l: WH, k: WH }), C('Red', '#b7272f', { a: '#c9414a', x: '#b7272f', s: OFF, l: WH, k: WH }), C('All black', BK, { a: '#2b2c33', x: BK, s: '#2b2c33', l: BK, k: '#3b3d45', i: BK }), C('Olive', '#5b6242', { a: '#6d7551', x: '#5b6242', s: '#efe7d4', l: '#efe7d4', k: '#efe7d4' }), C('Cream / rust', '#efe6d3', { a: '#a9502f', x: '#a9502f', s: OFF, l: OFF, k: '#efe6d3', i: '#a9502f' })] },
    // ---- canvas high-top with a rubber toe
    canvas: { n: 'Canvas high-tops', hi: true,
      S: ['MmmmL...', 'mmmmL...', 'mmkkmL..', 'nmmmmmL.', 'nmmmmmSs', 'SSSSssst'],
      F: ['.iLi.', 'mLLLn', 'mIIIn', 'mLLLn', 'MSSsn', 'SSsst'],
      B: ['.MMn.', 'MmSmn', 'MmSmn', 'MmSmn', 'MmkmN', 'SSsst'],
      ways: [C('Black', '#24252b', { s: OFF, x: '#24252b', l: OFF, k: OFF }), C('Parchment', '#ece4d2', { s: '#f6f2e9', x: '#2a2a2e', l: '#f6f2e9', k: '#c4a878' }), C('Red', '#bf2b33', { s: '#f3eee3', x: BK, l: '#f3eee3', k: '#f3eee3' }), C('Navy', '#26304d', { s: '#f3eee3', x: '#b52f36', l: '#f3eee3', k: '#f3eee3' }), C('Pink', '#efb0c2', { s: '#f6f2e9', x: '#c4657f', l: '#f6f2e9', k: '#f6f2e9' }), C('Forest', '#2e5a41', { s: '#f3eee3', x: '#2e5a41', l: '#f3eee3', k: '#f3eee3' })] },
    // ---- colour-blocked basketball high-top
    court: { n: 'Court high-tops', hi: true,
      S: ['AaaaL...', 'xxxaL...', 'MmmaaL..', 'aamxmaL.', 'aaxmmaMa', 'SSssssst'],
      F: ['.iIi.', 'aLLLb', 'aIIIb', 'aLLLb', 'aMMmb', 'Sssst'],
      B: ['.AAb.', 'xXxxy', 'mMmmn', 'mAabn', 'Aaabb', 'Sssst'],
      ways: [C('Chicago', WH, { a: '#c8262f', x: BK, i: '#c8262f', o: '#c8262f' }), C('Bred', BK, { a: '#c8262f', x: BK, l: BK, i: BK }), C('Royal', BK, { a: '#2558c4', x: BK, l: BK, i: BK }), C('Mocha', '#f1eadc', { a: '#6b4a34', x: '#2a221d', i: '#f1eadc', s: '#f1eadc' }), C('Shadow', '#b4b7be', { a: '#2a2b31', x: '#8a8e97', i: '#2a2b31' }), C('Sky', WH, { a: '#8fbfe8', x: '#5d93c4', i: WH }), C('Pine', WH, { a: '#1f5a3d', x: BK, i: BK })] },
    // ---- lace-up work boot on a lugged sole
    boots: { n: 'Work boots', boot: true, hi: true,
      S: ['AaaaL...', 'bbbaL...', 'MmmmmL..', 'mmmmmL..', 'nmmmmmMm', 'kkkkkkkq', 'opoopoop'],
      F: ['.AAb.', 'bLLLb', 'MjjjN', 'MLLLn', 'MMmmn', 'kKkkq', 'opoop'],
      B: ['.AAb.', 'bbbbB', 'MMnmn', 'MmnmN', 'Mmmmn', 'kKkkq', 'opoop'],
      ways: [C('Wheat', '#c9994a', { a: '#6e4a2e', l: '#e8c98a', s: '#3a2a1e', o: '#3a2a1e', k: '#e6cb95', i: '#8a6238' }), C('Black', '#2a2b2f', { a: '#3b3d43', l: '#54575f', s: '#19191b', o: '#19191b', k: '#4a4c53', i: '#1c1d20' }), C('Brown', '#7a4e2d', { a: '#47301e', l: '#d3a565', s: '#2b1f17', o: '#2b1f17', k: '#c79a5a', i: '#5c3a22' }), C('Olive', '#666c49', { a: '#3b3d2a', l: '#cdb27f', s: '#2e261e', o: '#2e261e', k: '#c2a774', i: '#4a4e34' })] },
    // ---- polished lace-up with a low stacked heel
    leather: { n: 'Leather shoes',
      S: ['m...m...', 'mMmnnl..', 'mmmmmmMM', 'ooopoooo'],
      F: ['.mIn.', 'mlllN', 'mMMmn', 'ooooo'],
      B: ['.MMn.', 'MmnmN', 'mmnnn', 'ooooo'],
      ways: [C('Brown', '#744628', { s: '#2c1c12', o: '#2c1c12', l: '#3a2214', i: '#4a2a18' }), C('Black', '#26262b', { s: '#121214', o: '#121214', l: '#4b4c54', i: '#17171a' }), C('Burgundy', '#6a2431', { s: '#201417', o: '#201417', l: '#321016', i: '#3e141c' }), C('Tan', '#b27a47', { s: '#3a2617', o: '#3a2617', l: '#6a4423', i: '#7d522b' })] },
    // ---- suede clog, open at the heel, on a cork footbed
    clogs: { n: 'Clogs',
      S: ['...mMm..', 'zzkmmMm.', 'nmmmmmmm', 'SSssssst'],
      F: ['.zzz.', 'nIIIn', 'mMMmn', 'SSsst'],
      B: ['.zzZ.', '.zzZ.', 'nzzZn', 'SSsst'],
      ways: [C('Taupe', '#97866f', { s: '#d9bc8d', o: '#4a3d30', k: '#d9c27a' }), C('Mink', '#76624f', { s: '#d9bc8d', o: '#3f3329', k: '#d9c27a' }), C('Black', '#303136', { s: '#d9bc8d', o: '#26262a', k: '#c7ccd5' }), C('Olive', '#656c49', { s: '#d9bc8d', o: '#3b3728', k: '#d9c27a' }), C('Sand', '#d6bd94', { s: '#dcc199', o: '#6a5136', k: '#c7ccd5' })] },
    // ---- slides, socks on
    slides: { n: 'Slides',
      S: ['........', 'zzzMMm..', 'zZmxxmzz', 'SSSSssst'],
      F: ['.zzz.', 'MMMmm', 'mxxxm', 'SSsst'],
      B: ['.zzZ.', '.zzZ.', 'nzzZn', 'SSsst'],
      ways: [C('Black', '#26272c', { s: '#26272c', x: '#f4f4f6' }), C('White', '#f2f2f4', { s: '#f2f2f4', x: '#1d1e22' }), C('Bone', '#e9e0cf', { s: '#e9e0cf', x: '#8a735a' }), C('Olive', '#666d4a', { s: '#666d4a', x: '#ece3cf' }), C('Slate blue', '#5f7a9c', { s: '#5f7a9c', x: '#eef1f5' })] },
  };
  // a space in a map is a pixel with nothing in it, like a dot
  const clean = (map) => map.map((r) => r.replace(/ /g, '.'));
  for (const g of Object.values(STYLES)) { g.S = clean(g.S); g.F = clean(g.F); g.B = clean(g.B); }
  // checks and stripes: on a turned shoe the pattern is laid out fresh, so it stays even
  const cols = (map, list) => map.map((r) => list.map((c) => r[c] || '.').join(''));
  /* the angles between. Q: a little turned (the front, with a sliver of the side). T: three quarters (the side, a bit
     shorter, with a rounder toe). R: three quarters from behind (the heel, then the side running away). */
  const views = {};
  function view(id, k, small) {
    const key = id + k + (small ? 's' : ''); if (views[key]) return views[key];
    const g0 = STYLES[id], n = g0.S.length, g = small ? { ...g0, S: cols(g0.S, [0, 1, 2, 4, 5, 6, 7]) } : g0, wS = g.S[0].length;
    let m;
    if (k === 'F') m = g.F; else if (k === 'B') m = g.B; else if (k === 'S') m = g.S;
    else if (g[k]) m = clean(g[k]);
    else if (k === 'T') m = cols(g.S, small ? [0, 1, 2, 3, 5, 6] : [0, 1, 2, 3, 4, 6, 7]);
    else if (k === 'Q') m = g.F.map((r, y) => (y === 0 ? '.' : g.S[y][1] === '.' ? '.' : darker(g.S[y][1])) + r);
    else if (k === 'R') m = g.S.map((r, y) => g.B[y].slice(1, 4) + r.slice(wS - (small ? 3 : 4)));
    else if (k === 'P') m = g.B.map((r, y) => r + (y < 1 ? '.' : g.S[y][y > n - 3 ? wS - 2 : 4] === '.' ? '.' : darker(g.S[y][y > n - 3 ? wS - 2 : 4])));
    return (views[key] = m);
  }
  const DARK = { M: 'm', m: 'n', A: 'a', a: 'b', X: 'x', x: 'y', S: 's', s: 't', L: 'l', l: 'j', O: 'o', o: 'p', K: 'k', k: 'q', i: 'I', z: 'Z' };
  const darker = (c) => DARK[c] || c;

  const styleOf = (cfg) => (STYLES[cfg.shoe] ? cfg.shoe : 'low');
  function way(cfg) {
    const id = styleOf(cfg), g = STYLES[id], k = cfg.shoeWay;
    if (k != null && g.ways[k]) return g.ways[k];
    // older looks only had a shoe colour (and the accent stripe)
    if (!cfg.shoe && cfg.shoeColor) return { n: 'Custom', m: cfg.shoeColor, a: cfg.accent || cfg.shoeColor, x: cfg.accent || cfg.shoeColor };
    return g.ways[0];
  }
  const isHigh = (cfg) => { const g = STYLES[styleOf(cfg)]; return !!(g.hi || g.boot); };

  // ================================================================== ON A FOOT
  function build(prims, o) {
    const { cfg, s, leg, d, part, Ak } = o, small = !s.m, id = styleOf(cfg);
    const p = leg.pitch || 0, cp = Math.cos(p), sp = Math.sin(p);
    const fdir = [0, sp, cp], up = [0, -cp, sp], base = V.add(Ak, V.mul(up, -2.9));
    // under long trousers the top of the shoe is inside the leg, so a slim hem never has a high-top sticking out round it
    const bt = F.HOOK.wear && F.HOOK.wear.BOTTOMS[cfg.bottom], hem = bt && !bt.legacy && !bt.cut;
    leg._base = base; leg._fdir = fdir; leg._up = up;
    const paint = (vw) => {
      const yaw = ((vw.yaw % 360) + 540) % 360 - 180, a = Math.abs(yaw), dir = yaw < 0 ? -1 : 1, b = vw.to(base);
      const cx = b[0] + AX, by = b[1] + AY, out = [], tipped = p >= 0.3;
      const kind = a <= 10 ? 'F' : a <= 27 ? 'Q' : a <= 63 ? 'T' : a <= 114 ? 'S' : a <= 153 ? 'R' : a <= 171 ? 'P' : 'B';
      const put = (X, Y, z, ch) => { if (ch && ch !== '.') out.push([X, Y, z, CODE[ch]]); };
      // cross-legged, only the toes show from under the shins
      const tuck = (m) => (leg.tuck ? m.slice(-3) : m);
      // seen from the front or behind, the pair stands a clean two pixels apart
      const mid = Math.abs(b[0]) > 0.6 ? Math.sign(b[0]) * Math.max(0, 3.5 - Math.abs(b[0])) : 0;
      const zF = (r) => b[2] + (r < 2 ? 4.9 : r < 3 ? 3.2 : 2.2);
      if (kind === 'F' || kind === 'Q' || kind === 'B' || kind === 'P') {
        const back = kind === 'B' || kind === 'P', map = tuck(view(id, kind, small)), w = map[0].length, n = map.length;
        // the sliver of side goes on the side that's turned to us
        const flip = dir < 0 && w > 5, X0 = Math.round(cx + mid - 2.5) - (w > 5 ? (back ? (flip ? 1 : 0) : (flip ? 0 : 1)) : 0);
        let rows = map, bottom = Math.floor(by + 0.01);
        if (tipped && !back) { // the heel's up: we look down onto the laces
          const lift = Math.round(3 * sp), laces = [map[1].replace(/[Ll]/g, 'I'), map[1]]; rows = [map[0]]; for (let q = 0; q < lift; q++) rows.push(laces[q % 2]); rows.push(...map.slice(1, sp > 0.6 ? n - 1 : n)); bottom = Math.min(AY - 2, Math.floor(by + sp * 4.6));
        }
        for (let r = 0; r < (hem ? Math.min(rows.length, tipped ? rows.length - n + 3 : 3) : rows.length); r++) { const y = rows.length - 1 - r; for (let c = 0; c < w; c++) put(X0 + (flip ? w - 1 - c : c), bottom - r, back ? b[2] + 3.0 : zF(r), rows[y][c]); }
        if (tipped && back) { const len = Math.min(AY - 2 - bottom, Math.round(6.4 * sp)); for (let r = 1; r <= len; r++) for (let c = 0; c < 5; c++) if (!(r >= len && (c === 0 || c === 4))) put(X0 + (flip && w > 5 ? 1 : 0) + c, bottom + r, b[2] + 2.6, r % 2 ? 'o' : c % 2 ? 'p' : 'o'); }
        return out;
      }
      const map = tuck(view(id, kind, small)), n = map.length, w = map[0].length, ank = 2, near = kind === 'S' ? 2.3 : 2.9, dz = Math.cos((yaw * Math.PI) / 180);
      const X0 = Math.floor(cx + 0.001), depth = (u, r) => b[2] + near + u * dz * 0.8 - Math.max(0, r - 1) * 1.1;
      if (Math.abs(p) < 0.3) {
        const bottom = Math.floor(by + 0.01);
        for (let y = hem ? Math.max(0, n - 3) : 0; y < n; y++) for (let c = 0; c < w; c++) put(X0 + dir * (c - ank), bottom - (n - 1 - y), depth(c - ank, n - 1 - y), map[y][c]);
        return out;
      }
      // tipped onto the toe: the same drawing, turned
      for (let Y = Math.floor(by) - 14; Y <= Math.min(AY - 1, Math.ceil(by) + 12); Y++) for (let X = Math.floor(cx) - 14; X <= Math.ceil(cx) + 14; X++) {
        const dx = (X + 0.5 - (X0 + 0.5)) * dir, dy = Y + 0.5 - by, u = dx * cp + dy * sp, v = dx * sp - dy * cp, c = Math.round(u) + ank, r = Math.round(v);
        if (c < 0 || c >= w || r < 0 || r >= (hem ? Math.min(n, 4) : n)) continue;
        const ch = map[n - 1 - r][c]; put(X, Y, depth(u, r), ch === 'k' && id === 'canvas' ? 'm' : ch); // (the little label blurs into a cross when it's tipped)
      }
      return out;
    };
    const own = (q) => !leg.tuck && q.leg === d && q.mat === 'leg';
    prims.push({ t: 'stamp', part: part + 10, mat: 'k', leg: d, crisp: true, shoe: true, codes: CODES, paint, over: own });
  }

  function palette(cfg, pal) {
    const w = way(cfg), ramp = A.ramp, light = A.rgb2hsl(A.hex2(w.m))[2] > 0.55;
    const laces = w.l || (light ? '#fbfbfc' : WH);
    pal[KR.K1] = ramp(w.m); pal[KR.K2] = ramp(w.a || w.m); pal[KR.K3] = ramp(w.x || w.a || w.m); pal[KR.KL] = ramp(laces);
    pal[KR.KS] = ramp(w.s || WH); pal[KR.KS2] = ramp(w.o || F.shade(w.s || WH, -0.1)); pal[KR.KI] = ramp(w.i || (light ? F.shade(w.m, -0.05) : F.shade(w.m, 0.04))); pal[KR.K4] = ramp(w.k || w.a || w.m);
    if (cfg.bare) for (const r of [KR.K1, KR.K2, KR.K3, KR.K4, KR.KL, KR.KS, KR.KS2, KR.KI, R.SHOE, R.SOLE, R.LACE, R.SOCK, R.STRIPE]) pal[r] = pal[R.SKIN]; // (barefoot, for the water)
  }
  const material = () => [KR.K1, 0];

  const api = { build, material, palette, STYLES, way, styleOf, isHigh, KR, LEG, view };
  F.HOOK.kicks = api;
  return api;
})();
if (typeof module !== 'undefined') module.exports = KICKS;
