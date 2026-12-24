/* FORGE accessories: headwear, eyewear, jewellery and gear, built from the same 3D primitives as the body and
   clothes (eyewear and the nose stud are drawn onto the face like the eyes). Everything sits on the outermost
   layer, so a chain lies over a hoodie and headphones rest on a jacket collar. */
const GEAR = (() => {
  const A = (typeof AV !== 'undefined') ? AV : require('./av3.js');
  const F = (typeof FIG !== 'undefined') ? FIG : require('./fig.js');
  const { R, P, W, H, AX, AY } = A; const V = F.V;
  const GR = { HAT: 50, HAT2: 51, HAT3: 52, WB: 53, FRAME: 54, LENSX: 55, BEAD1: 56, BEAD2: 57, BEAD3: 58, PEARL: 59, PHONE: 60, PHONE2: 61, BAG: 62, BAG2: 63, METAL: 64, METAL2: 65, WATCH: 66, OPEN: 67, FLK1: 68, FLK2: 69, FLK3: 76, HB: 77,
    // the crown: its gold, the bezels the stones sit in, the stones, and the velvet cap inside
    CG: 77, CGD: 78, RUBY: 79, SAPH: 80, EMER: 81, AMET: 82, DIAM: 83 };
  // the crown's stones, front first and round: a big ruby in front, then sapphire, emerald, amethyst...
  const STONES = [GR.RUBY, GR.SAPH, GR.EMER, GR.AMET, GR.EMER, GR.SAPH];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const DEG = 180 / Math.PI;
  const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

  // ================================================================== OPTIONS
  const HATCOL = [{ n: 'Black', m: '#1e1f23' }, { n: 'White', m: '#ecebe6' }, { n: 'Navy', m: '#26304d' }, { n: 'Red', m: '#b8282f' }, { n: 'Forest', m: '#2c4a36' }, { n: 'Cream', m: '#e6dbc4' }, { n: 'Brown', m: '#6b4a34' }, { n: 'Grey', m: '#8d9096' }, { n: 'Baby pink', m: '#f0b4c4' }, { n: 'Lilac', m: '#c3b0e2' }, { n: 'Orange', m: '#e2742c' }, { n: 'Sky', m: '#94b9de' }];
  const BANDCOL = [{ n: 'Black', m: '#1e1f23' }, { n: 'White', m: '#ecebe6' }, { n: 'Red', m: '#d83a3a' }, { n: 'Blue', m: '#3b82f6' }, { n: 'Green', m: '#22a355' }, { n: 'Pink', m: '#ec4899' }, { n: 'Orange', m: '#f97316' }, { n: 'Yellow', m: '#f5c542' }, { n: 'Purple', m: '#8b5cf6' }];
  const TINTS = [{ n: 'Black', m: '#16181f' }, { n: 'Smoke', m: '#3a3f4b' }, { n: 'Purple', m: '#5b3d8f' }, { n: 'Red', m: '#9c2833' }, { n: 'Amber', m: '#b9772a' }, { n: 'Blue', m: '#2f5f9e' }];
  const FRAMES = [{ n: 'Black', m: '#16171b' }, { n: 'Tortoise', m: '#3a2216' }, { n: 'Clear', m: '#d9dde3' }, { n: 'Gold', m: '#d7a93f' }, { n: 'Silver', m: '#b9bec8' }];
  const PHONECOL = [{ n: 'Black', m: '#1d1e22' }, { n: 'White', m: '#ecebe7' }, { n: 'Cream', m: '#e3d6bd' }, { n: 'Silver', m: '#aeb3bd' }];
  const BAGCOL = [{ n: 'Black', m: '#1f2024' }, { n: 'Olive', m: '#5b6242' }, { n: 'Tan', m: '#b08a5e' }, { n: 'Silver', m: '#aab0ba' }];
  const HATS = { cap: 'Cap', skully: 'Beanie', fisher: 'Fisherman', slouch: 'Slouchy', flap: 'Flap beanie', durag: 'Durag', headband: 'Headband', crown: 'Crown' };
  const EYES = { shades: 'Shades', slim: 'Slim shades', glasses: 'Glasses', wire: 'Wire frames' };
  const NECKS = { chain: 'Cuban', cross: 'Cross', beads: 'Beads', pearls: 'Pearls' };

  // one tidy view of the accessories, whatever shape an older saved look used
  function norm(acc = {}) {
    const a = { ...acc };
    if (a.hat === undefined) a.hat = acc.cap ? 'cap' : acc.headband ? 'headband' : acc.crown ? 'crown' : null;
    if (a.eyes === undefined) a.eyes = acc.shades ? 'shades' : null;
    if (a.ears === undefined) a.ears = acc.earrings ? 'studs' : null;
    if (a.wrist === undefined) a.wrist = !!acc.wristbands;
    a.metal = a.metal || 'gold';
    return a;
  }
  // gold or silver, piece by piece (an older look had one metal for everything)
  const isSilver = (acc, id) => (acc['ag_' + id] != null ? !!acc['ag_' + id] : acc.metal === 'silver');
  const PIECE = { cuban: 'chain', thin: 'cross', cross: 'cross', ring: 'rings', stud: 'studs', hoop: 'hoops', face: 'watch' };
  // where a hat's rim sits on the head, by angle (0 = front)
  function rimOf(hat) {
    const f = (fr, sd, bk) => (ph) => { const c = Math.cos(ph); return c >= 0 ? sd + (fr - sd) * c * c : sd + (bk - sd) * c * c; };
    if (hat === 'cap') return f(-45.4, -44.5, -43.9);
    if (hat === 'skully' || hat === 'slouch') return f(-45.7, -40.9, -38.8);
    if (hat === 'flap') return f(-45.4, -41.8, -39.6);
    if (hat === 'fisher') return f(-46.6, -45.8, -45.0);
    if (hat === 'durag') return f(-46.5, -41.6, -39.4);
    return null;
  }
  const covers = (hat) => hat === 'cap' || hat === 'skully' || hat === 'slouch' || hat === 'flap' || hat === 'fisher' || hat === 'durag';

  // ================================================================== THE CROWN
  // A proper king's crown: a gold band round the head studded with stones in dark bezels, eight points (tall in
  // front and back) each tipped with a stone, the hair showing between them. Sized to the hair it sits on, so it
  // fits any hairstyle; on big hair it rides higher.
  const TIPS = [GR.DIAM, GR.EMER, GR.AMET, GR.RUBY, GR.AMET, GR.EMER];
  const PSTONES = [GR.SAPH, GR.RUBY, GR.SAPH, GR.EMER, GR.SAPH, GR.RUBY];
  function crown(prims, X) {
    const { hy, hz, hair } = X, yb = (y) => y + hy, BAND = 2.45, N = 6, STEP = (2 * Math.PI) / N;
    // it sits up on the head (higher on big hair), never so high that it leaves the picture
    const front = Math.max(-52.0, Math.min(-49.4, (hair && hair.crownY != null ? hair.crownY : -53.6) + 4.3));
    const rim = (ph) => { const c = Math.cos(ph); return c >= 0 ? front - 0.15 + 0.15 * c * c : front - 0.15 - 0.15 * c * c; };
    const gold = (piece, extra = {}) => ({ gp: piece, cloth: 'crown', piece: 'gold', seam: [GR.CGD, 0], ...extra });
    // how far out the hair reaches round the band's lower edge (lofts and curls), smoothed so the band runs true
    const NA = 72, tab = new Float32Array(NA);
    const lofts = prims.filter((p) => p.part === P.HAIR && p.t === 'loft');
    const balls = prims.filter((p) => p.part === P.HAIR && p.t === 'sph');
    const idx = (ph) => ((Math.round(((ph + Math.PI) / (2 * Math.PI)) * NA) % NA) + NA) % NA;
    for (let i = 0; i < NA; i++) {
      const ph = (i / NA) * 2 * Math.PI - Math.PI;
      let r = 0;
      for (const dy of [-0.4, 0.4, 1.0]) {
        const yl = rim(ph) + dy, y = yl + hy;
        r = Math.max(r, A.headR(ph, Math.max(yl, -51.3)) + 0.2);
        for (const p of lofts) {
          if (y < p.y0 || y > p.y1) continue;
          const sl = p.slice(y);
          if (!sl || !sl.r || Math.abs((sl.cz || 0) - hz) > 0.6) continue;
          const v = sl.r(ph);
          if (v > 0) r = Math.max(r, v);
        }
      }
      tab[i] = r;
    }
    for (const b of balls) {
      const dx = b.c[0], dz = b.c[2] - hz, ph = Math.atan2(dx, dz), yl = b.c[1] - hy;
      if (yl - b.r > rim(ph) + 1.0 || yl + b.r < rim(ph) - 0.4) continue;
      const i = idx(ph);
      tab[i] = Math.max(tab[i], Math.hypot(dx, dz) + b.r * 0.85);
    }
    const sm = new Float32Array(NA);
    for (let i = 0; i < NA; i++) { let mx = 0; for (let k = -4; k <= 4; k++) mx = Math.max(mx, tab[(i + k + NA) % NA]); sm[i] = mx; }
    const RB = new Float32Array(NA);
    for (let i = 0; i < NA; i++) { let a = 0; for (let k = -3; k <= 3; k++) a += sm[(i + k + NA) % NA]; RB[i] = a / 7 + 0.35; }
    const bandR = (ph) => { const f = ((ph + Math.PI) / (2 * Math.PI)) * NA, k = Math.floor(f), t = f - k; return RB[((k % NA) + NA) % NA] * (1 - t) + RB[(((k + 1) % NA) + NA) % NA] * t; };
    const flare = 0.2; // the band widens a touch toward the top
    const topOf = (ph) => rim(ph) - BAND;
    // the front point is the tallest; the one behind it a little shorter, so its stone hides behind the diamond
    const HT = (k) => (k === 0 ? 4.4 : k === 3 ? 3.85 : 3.55);
    const yTop = front - 0.3 - BAND - 4.5, yBot = front + 0.05;
    // ---- the band, with a raised moulding along its top and bottom edges
    prims.push(A.loft(yb(yTop), yb(yBot), (y) => {
      const yl = y - hy;
      return { cx: 0, cz: hz, R: 17, r: (ph) => { const h = rim(ph) - yl; if (h < 0 || h > BAND) return 0; const edge = h < 0.45 || h > BAND - 0.42 ? 0.24 : 0; return bandR(ph) + h * flare + edge; } };
    }, P.ACC, 'g', gold('cband')));
    // ---- six points (front and back the tallest): flat gold plates, broad at the base and tapering to a tip,
    // leaning out a little. Six, so the ones behind line up with the ones in front and the gaps stay open
    for (let k = 0; k < N; k++) {
      const ph = k * STEP, out = [Math.sin(ph), 0, Math.cos(ph)], H = HT(k), R0 = bandR(ph) + BAND * flare + 0.05;
      const a = [out[0] * R0, yb(topOf(ph) + 0.05), hz + out[2] * R0];
      const b = [out[0] * (R0 + 0.45), yb(topOf(ph) - H), hz + out[2] * (R0 + 0.45)];
      const w = k === 0 ? 3.0 : k === 3 ? 2.8 : 2.65;
      const clip = [
        { c: [a[0] + out[0] * 0.42, a[1], a[2] + out[2] * 0.42], n: out },
        { c: [a[0] - out[0] * 0.42, a[1], a[2] - out[2] * 0.42], n: [-out[0], 0, -out[2]] },
        { c: a, n: [0, 1, 0] },
      ];
      prims.push(A.limb(a, b, (t) => w * Math.pow(1 - t, 1.25) + 0.1, P.ACC, 'g', gold('cpoint', { clip, k })));
    }
    // ---- a little stone set into every point
    for (let k = 0; k < N; k++) {
      const ph = k * STEP, out = [Math.sin(ph), 0, Math.cos(ph)], side = [Math.cos(ph), 0, -Math.sin(ph)], R0 = bandR(ph) + BAND * flare + 0.55;
      prims.push(A.ell([out[0] * R0, yb(topOf(ph) - HT(k) * 0.34), hz + out[2] * R0], k === 0 ? [0.78, 0.78, 0.4] : [0.62, 0.66, 0.36], [side, [0, 1, 0], out], P.ACC, 'g', { gp: 'pstone', k, cloth: 'crown', piece: 'ps' + k, seam: [-2, 1], sheen: true }));
    }
    // ---- pearls along the top edge between the points
    for (let k = 0; k < N; k++) {
      const ph = (k + 0.5) * STEP, R0 = bandR(ph) + BAND * flare + 0.2;
      prims.push(A.sph([Math.sin(ph) * R0, yb(topOf(ph) - 0.35), hz + Math.cos(ph) * R0], 0.62, P.ACC, 'g', { gp: 'cpearl', cloth: 'crown', piece: 'pearl' + k, sheen: true }));
    }
    const at = (ph, yl, out = 0) => { const h = Math.min(BAND, Math.max(0, rim(ph) - yl)), up = Math.max(0, topOf(ph) - yl); const rr = bandR(ph) + h * flare + up * 0.09 + out; return [Math.sin(ph) * rr, yb(yl), hz + Math.cos(ph) * rr]; };
    // ---- stones set in the band, one under every point (front and back big)
    for (let k = 0; k < N; k++) {
      const ph = k * STEP, big = k % 3 === 0, mid = rim(ph) - BAND / 2;
      const c = at(ph, mid, big ? 0.4 : 0.32), out = [Math.sin(ph), 0, Math.cos(ph)], side = [Math.cos(ph), 0, -Math.sin(ph)];
      prims.push(A.ell(c, big ? [1.35, 1.15, 0.7] : [1.0, 0.95, 0.55], [side, [0, 1, 0], out], P.ACC, 'g', { gp: 'stone', k, cloth: 'crown', piece: 'stone' + k, seam: [-2, 1], sheen: true }));
    }
    // ---- little diamonds along the band between them
    for (let k = 0; k < N; k++) {
      const ph = (k + 0.5) * STEP;
      prims.push(A.sph(at(ph, rim(ph) - BAND / 2, 0.18), 0.5, P.ACC, 'g', { gp: 'cdiam', cloth: 'crown', piece: 'chip' + k, sheen: true }));
    }
    // ---- a stone on every tip (a big diamond up front)
    for (let k = 0; k < N; k++) {
      const ph = k * STEP, tall = k % 3 === 0;
      const R0 = bandR(ph) + BAND * flare + 0.5;
      prims.push(A.sph([Math.sin(ph) * R0, yb(topOf(ph) - HT(k) - (tall ? 0.65 : 0.5)), hz + Math.cos(ph) * R0], k === 0 ? 1.15 : tall ? 0.92 : 0.85, P.ACC, 'g', { gp: 'tip', k, cloth: 'crown', piece: 'tip' + k, seam: [-2, 1], sheen: true }));
    }
  }

  // ================================================================== BUILD (called from the figure builder)
  function build(prims, X) {
    const { cfg, J, s, hy, hz, by, hair, lean, Wk, BKu } = X, acc = norm(cfg.acc);
    // hood up: earrings are under it, and headphones come down round the neck
    if (Wk && Wk.hoodUp) { acc.ears = null; if (acc.phonesOn === 'head') acc.phonesOn = 'neck'; }
    const cs = (hair && hair.capScale) || 1, hat = acc.hat;
    const yb = (y) => y + hy;
    const meta = (piece, extra = {}) => ({ gp: piece, ...extra });
    // ---------------- headwear
    if (covers(hat)) {
      const rim = rimOf(hat);
      const fisher = hat === 'fisher', capH = hat === 'cap';
      // a dome over the (hair-swollen) head: lifted a little above the crown, thicker for knits
      const lift = capH ? 1.12 : fisher ? 1.0 : hat === 'durag' ? 1.03 : 1.1;
      const th = capH ? 0.85 : hat === 'durag' ? 0.42 : fisher ? 0.75 : 0.62 + (acc.knit !== false ? 0.15 : 0);
      const YC = -44;
      // (above the skull's flat crown there's nothing to cover: no sliver of a peak on top)
      const domeR = (ph, yl) => { const yy = yl < YC ? YC + (yl - YC) / lift : yl; if (yy < -51.45) return 0; const h = A.headR(ph, yy); if (h <= 0.01) return 0; return h * cs + th; };
      const top = YC - 7.7 * lift - (cs - 1) * 6;
      prims.push(A.loft(yb(top - 0.6), yb(-38.0), (y) => {
        const yl = y - hy;
        return { cx: 0, cz: hz, R: 14, r: (ph) => { if (yl > rim(ph)) return 0; let r = domeR(ph, yl); if (r <= 0) return 0; if (yl > rim(ph) - (fisher ? 1.4 : 1.5) && !capH && hat !== 'durag') r += 0.22; return r; } };
      }, P.ACC, 'g', meta('dome', { hat, sheen: hat === 'durag' })));
      // cap visor: a run of thin plates following the forehead's curve, the ends drooping, the whole brim pitched down
      if (capH) {
        const back = !!acc.capBack, sgn = back ? -1 : 1, rimF = back ? -44.2 : -45.4;
        for (let k = -4; k <= 4; k++) {
          const th0 = (k * 11) / DEG + (back ? Math.PI : 0), u = Math.abs(k) / 4;
          const base = domeR(th0, rimF) - 0.45, reach = 2.1 + 0.8 * (1 - u * u);
          const dir = [Math.sin(th0), 0, Math.cos(th0)], pitch = (back ? 12 : 19) / DEG + 0.12 * u * u;
          const fwd = [dir[0] * Math.cos(pitch), Math.sin(pitch), dir[2] * Math.cos(pitch)], nrm = [-dir[0] * Math.sin(pitch), Math.cos(pitch), -dir[2] * Math.sin(pitch)], side = V.cross(nrm, fwd);
          const c = [dir[0] * (base + reach * 0.92), yb(rimF + 0.1 + 0.32 * u * u + Math.sin(pitch) * reach * 0.85), hz + dir[2] * (base + reach * 0.92)];
          prims.push(A.ell(c, [2.3, 0.55, reach + 0.3], [side, nrm, fwd], P.ACC, 'g', meta('brim', { hat, k })));
        }
        void sgn;
      }
      // the slouchy beanie's extra length drooping off the back of the crown
      if (hat === 'slouch') {
        prims.push(A.limb([0, yb(top + 3.4), hz - 3.2], [0, yb(-45.4), hz - 9.6], (t) => 3.9 - 0.5 * t, P.ACC, 'g', meta('slouch', { hat })));
        prims.push(A.ell([0, yb(-44.8), hz - 9.3], [3.7, 2.7, 2.8], I3, P.ACC, 'g', meta('slouch', { hat })));
      }
      // the mall beanie: its square top folds into two little corner ears
      if (hat === 'flap') {
        for (const d of [-1, 1]) {
          const tl = 0.5 * d, ax = [Math.cos(tl), Math.sin(tl), 0], ay = [-Math.sin(tl), Math.cos(tl), 0];
          prims.push(A.ell([d * 6.5, yb(top + 1.5), hz - 0.4], [1.55, 2.5, 1.5], [ax, ay, [0, 0, 1]], P.ACC, 'g', meta('ear', { hat, d })));
        }
      }
      // durag tails down the back of the neck
      if (hat === 'durag') {
        for (const d of [-1, 1]) prims.push(A.limb([d * 0.8, yb(-41.0), hz - 8.4], [d * 1.9, yb(-31.5), hz - 7.6 + 0.4 * d], (t) => 1.05 - 0.15 * t, P.ACC, 'g', meta('tail', { hat, sheen: true })));
        prims.push(A.sph([0, yb(-41.4), hz - 8.9], 1.4, P.ACC, 'g', meta('knot', { hat, sheen: true })));
      }
    }
    if (hat === 'headband' && hair) {
      const bY = hair.band != null ? hair.band : -46.6, bR = hair.bandR != null ? hair.bandR : 1.0;
      prims.push(A.loft(yb(bY - 0.6), yb(bY + 0.6), (y) => { const yl = y - hy; return { cx: 0, cz: hz, R: 16, r: (phi) => A.headR(phi, Math.max(yl, -50.8)) + bR }; }, P.ACC, 'g', meta('band')));
    }
    if (hat === 'crown') crown(prims, X);
    // ---------------- ears
    if (acc.ears === 'studs') {
      // a stud on each lobe. Straight on, the lobe is right at the edge of the face, so there it comes round to the front
      const ex = A.headRX(-39.3) + (cfg.gender !== 'f' && cfg.beard === 'full' ? 0.95 : 0), w = Math.max(0, Math.min(1, (Math.cos(((X.J.yaw || 0) * Math.PI) / 180) - 0.9) / 0.08));
      for (const d of [-1, 1]) prims.push(A.sph([d * (ex + 0.3 * (1 - w) + (Math.floor(ex - 0.5) + 0.5 - ex) * w), yb(-39.3), hz - 0.6 + 5.2 * w], 0.66, P.ACC, 'g', meta('stud')));
    }
    if (acc.ears === 'hoops') for (const d of [-1, 1]) for (let k = 0; k < 10; k++) { const a = (k / 10) * 2 * Math.PI; prims.push(A.sph([d * (A.headRX(-41.4) - 0.15), yb(-37.6 + 1.05 * Math.cos(a)), -0.5 + hz + 1.05 * Math.sin(a)], 0.36, P.ACC, 'g', meta('hoop'))); }
    // ---------------- necklaces (each rides on whatever the outermost layer is there)
    const lift = (yy, x, z, gap = 0.42) => { if (!Wk) return [x, z]; const cz = lean(yy), ph = Math.atan2(x, z - cz), rr = Math.hypot(x, z - cz), sr = Wk.surfR(yy, ph) + gap; if (sr <= rr) return [x, z]; return [Math.sin(ph) * sr, cz + Math.cos(ph) * sr]; };
    // the mall beanie's long flat knit flaps: from over the ears, down past the jaw, then lying on the chest
    if (hat === 'flap') {
      const H = (y, x, z) => [x, yb(y), hz + z];
      for (const d of [-1, 1]) {
        // centreline: head part in head space, the rest pressed onto whatever the outer layer is
        const P = [H(-43.6, d * 9.7, 0.9), H(-40.6, d * 10.35, 1.5), H(-37.4, d * 10.35, 2.3), H(-34.6, d * 9.9, 3.2)];
        // down over the front of the shoulder and onto the chest (a little inside the shoulder line), ending flat
        for (let k = 1; k <= 5; k++) {
          const yy = -33.6 + k * 1.8, x0 = d * (8.9 - k * 0.62), z0 = lean(yy) + 2.4 + k * 0.85;
          const [x, z] = lift(yy, x0, z0, 0.9);
          P.push([x, yy + by, z]);
        }
        for (let i = 0; i < P.length - 1; i++) {
          const a = P[i], b = P[i + 1], c = V.lerp(a, b, 0.5), al = V.norm(V.sub(b, a)), t = i / (P.length - 2);
          // faces outward over the ear, turning to face forward as it hangs down the chest
          const n0 = V.norm(V.lerp([d, 0, 0.45], [d * 0.22, 0, 1], Math.min(1, t * 1.6)));
          const ac = V.norm(V.cross(al, n0)), nn = V.cross(ac, al);
          const half = V.len(V.sub(b, a)) / 2 + 0.55, wid = 2.15 + 0.35 * t;
          prims.push(A.ell(c, [wid, 0.62, half], [ac, nn, al], P.ACC, 'g', meta('flap', { hat, side: d, c, ac, i })));
        }
      }
    }
    const loop = (drop, nk, rad, piece, n = 64, gap = 0.42, every = 1) => {
      const out = [];
      for (let k = 0; k <= n; k += every) {
        const th = -Math.PI + (k / n) * 2 * Math.PI, fr = Math.max(0, Math.cos(th));
        const zr = Math.cos(th) > 0 ? s.chestD * 0.86 + 0.35 : BKu * 0.75, yy = -33.0 + drop * fr * fr;
        const [x, z] = lift(yy, Math.sin(th) * (nk + 0.6 * fr), Math.cos(th) * (Math.cos(th) > 0 ? zr * (0.55 + 0.45 * fr) : zr) + lean(-31) + 0.25, gap);
        out.push([x, yy, z, k, fr]);
      }
      for (const [x, yy, z, k] of out) prims.push(A.sph([x, yy + by, z], rad, P.ACC, 'g', meta(piece, { k })));
      return out;
    };
    if (acc.chain) loop(2.4, s.neck + 0.85, 0.62, 'cuban');
    if (acc.pearls) loop(1.4, s.neck + 0.55, 0.5, 'pearl', 40, 0.38);
    if (acc.beads) loop(4.0, s.neck + 1.1, 0.55, 'bead', 44, 0.4);
    if (acc.cross) {
      loop(5.0, s.neck + 1.25, 0.36, 'thin', 72, 0.36);
      const yy = -28.0 + 0.2, [x, z] = lift(yy, 0, s.chestD * 0.9 + 0.75 + lean(-28), 0.5);
      prims.push(A.ell([x, yy + by + 0.9, z + 0.1], [0.42, 1.55, 0.32], I3, P.ACC, 'g', meta('cross')));
      prims.push(A.ell([x, yy + by + 0.4, z + 0.12], [1.05, 0.38, 0.32], I3, P.ACC, 'g', meta('cross')));
    }
    // ---------------- headphones on: the band runs over the top of whatever's there (hair, cap, beanie) and the cups sit over
    // the ears. Under a crown the band goes underneath, so only its sides show.
    if (acc.phones && acc.phonesOn === 'head') {
      const zb = hz - 0.5, over = prims.filter((p) => (p.part === P.HAIR || p.part === P.HEAD || (p.part === P.ACC && p.gp === 'dome')) && !p.nose);
      // half the width of the head and everything on it at one height, in the plane of the band
      const wide = (yl) => {
        const y = yl + hy; let w = 0, cw = 0;
        for (const p of over) {
          if (p.t === 'loft') { if (y < p.y0 || y > p.y1) continue; const sl = p.slice(y); if (sl && sl.r) w = Math.max(w, sl.r(Math.PI / 2) + (sl.cx || 0), sl.r(-Math.PI / 2) - (sl.cx || 0)); }
          else if (p.fit) { for (const [x, fy, z, r] of p.fit) if (Math.abs(y - fy) < r && Math.abs(z - zb) < 3.2) w = Math.max(w, Math.abs(x) + Math.sqrt(r * r - (y - fy) ** 2) * 0.8); }
          else if (p.t === 'limb' && p.curl) for (const t of [0.25, 0.6, 1]) { const c = V.lerp(p.a, p.b, t), r = p.rf(t), dy = y - c[1], dz = zb - c[2], q = r * r - dy * dy - dz * dz; if (q > 0) cw = Math.max(cw, Math.abs(c[0]) + Math.sqrt(q)); }
        }
        return cw > w ? w + (cw - w) * 0.55 : w; // (it sinks into curls a bit)
      };
      const YE = -41.6, ear = A.headRX(-41.4) + 0.4, side = Math.max(ear, wide(YE), wide(YE - 1.5), wide(YE + 1.5)), prof = [];
      let topY = -51.6; for (let y = -61; y < -43; y += 0.5) { const w = wide(y); if (w > 2.2) { topY = Math.min(topY, y); prof.push([y, w]); } }
      // a flattened arch, let out until it clears all of it
      let a0 = side + 0.5, b0 = YE - 1.4 - topY + 0.5; const N2 = 2.7, YC = YE - 1.4;
      for (let q = 0; q < 14; q++) { const bad = prof.some(([y, w]) => y < YC && Math.pow(Math.min(1, w / a0), N2) + Math.pow(Math.min(1, (YC - y) / b0), N2) > 1.03); if (!bad) break; a0 += 0.12; b0 += 0.14; }
      const pt = (t) => { const c = Math.cos(t), q = Math.sin(t); return [Math.sign(c) * a0 * Math.pow(Math.abs(c), 2 / N2), YC - b0 * Math.pow(Math.abs(q), 2 / N2)]; };
      for (let k = 0; k <= 64; k++) { const [x, y] = pt((k / 64) * Math.PI), pad = Math.abs(k - 32) < 15; prims.push(A.sph([x, yb(y), zb], pad ? 0.92 : 0.72, P.ACC, 'g', meta(pad ? 'pband2' : 'pband', { cloth: 'phones', piece: 'band' }))); }
      // big loose hair is pressed down under the band: whatever would stick out past it at the front goes, and the rest puffs up behind
      const past = (x, y) => (y > YC ? Math.abs(x) / a0 : Math.pow(Math.pow(Math.abs(x) / a0, N2) + Math.pow((YC - y) / b0, N2), 1 / N2));
      for (let i = prims.length - 1; i >= 0; i--) {
        const p = prims[i]; if (p.part !== P.HAIR || p.t !== 'limb' || !p.curl) continue;
        if ([0, 0.5, 1].some((t) => { const c = V.lerp(p.a, p.b, t), y = c[1] - hy, r = p.rf(t); return c[2] + r > zb - 3.4 && y < YE + 3.2 && past(Math.abs(c[0]) + r * 0.85, y - (y < YC ? r * 0.85 : 0)) > 0.99; })) prims.splice(i, 1);
      }
      // the cups: a soft pad against the head, and a round shell outside it with a flat face
      const disc = (cx, rx, R0, soft, m) => A.loft(yb(YE - R0), yb(YE + R0), (y) => { const v = (y - yb(YE)) / R0; if (Math.abs(v) > 1) return null; const rz = R0 * Math.sqrt(1 - v * v), x = Math.abs(v) > soft ? rx * 0.55 : rx; return { cx, cz: zb + 0.2, R: R0 + 1, r: (ph) => Math.min(x / Math.max(1e-3, Math.abs(Math.sin(ph))), rz / Math.max(1e-3, Math.abs(Math.cos(ph)))) }; }, P.ACC, 'g', m);
      for (const d of [-1, 1]) {
        prims.push(disc(d * (a0 - 0.2), 1.15, 3.0, 0.8, meta('pad', { cloth: 'phones', piece: 'pad' })));
        prims.push(disc(d * (a0 + 0.95), 0.95, 2.6, 0.72, meta('shell', { d, cc: [d * (a0 + 0.95), yb(YE), zb + 0.2], cloth: 'phones', piece: 'shell', seam: [GR.PHONE2, 1] })));
      }
    }
    // ---------------- headphones resting round the neck
    if (acc.phones && acc.phonesOn !== 'head') {
      // big over-ear cups resting on the collarbones, turned a little outward, sitting in front of any collar or hood
      const cup = (d) => { const yy = -31.6, x0 = d * (s.neck + 1.9), [x, z] = lift(yy, x0, s.chestD * 0.7 + lean(-32), 1.15); return [x, yy, z]; };
      for (const d of [-1, 1]) { const [x, yy, z] = cup(d); const ry = 0.42 * d; prims.push(A.ell([x, yy + by, z], [1.95, 2.1, 1.15], [[Math.cos(ry), 0, -Math.sin(ry)], [0, 1, 0], [Math.sin(ry), 0, Math.cos(ry)]], P.ACC, 'g', meta('cup', { d, cc: [x, yy + by, z], ry }))); }
      const nk = s.neck + 1.05;
      for (let k = 0; k <= 24; k++) { const th = Math.PI / 2 + (k / 24) * Math.PI, yy = -33.4 - 0.4 * Math.sin((k / 24) * Math.PI); const [x, z] = lift(yy, Math.sin(th) * nk, Math.cos(th) * (BKu * 0.8) + lean(-33), 0.5); prims.push(A.sph([x, yy + by, z], 0.55, P.ACC, 'g', meta('pband'))); }
    }
    // ---------------- crossbody bag: strap over the right shoulder, pouch at the left hip
    if (acc.bag) {
      const path = [];
      for (let k = 0; k <= 30; k++) { const t = k / 30, yy = -33.2 + 10.6 * t, x0 = 5.6 - 10.4 * t, ph0 = Math.atan2(x0, 4); const sr = Wk ? Wk.surfR(yy, ph0) : 6; const [x, z] = lift(yy, Math.sin(ph0) * sr, lean(yy) + Math.cos(ph0) * sr, 0.3); path.push([x, yy, z]); }
      for (const [x, yy, z] of path) prims.push(A.sph([x, yy + by, z], 0.48, P.ACC, 'g', meta('strap')));
      for (let k = 0; k <= 16; k++) { const t = k / 16, yy = -33.2 + 10.6 * t, x0 = 5.6 - 10.4 * t, ph0 = Math.PI - Math.atan2(x0, 4); const sr = Wk ? Wk.surfR(yy, ph0) : 5; const [x, z] = lift(yy, Math.sin(ph0) * sr, lean(yy) + Math.cos(ph0) * sr, 0.3); prims.push(A.sph([x, yy + by, z], 0.48, P.ACC, 'g', meta('strap'))); }
      const yy = -22.0, [x, z] = lift(yy, -4.6, lean(yy) + 4.5, 1.1);
      prims.push(A.ell([x, yy + by, z], [2.5, 1.7, 1.05], I3, P.ACC, 'g', meta('pouch')));
    }
    return acc;
  }
  // wrist and hand pieces, built with each arm
  function arm(prims, a, X) {
    const acc = norm(X.cfg.acc), d = a.d, part = a.part, s = X.s;
    const longSleeve = X.Wk && [X.Wk.outer, X.Wk.top].some((L) => L && L.G.sleeve && L.G.sleeve.type === 'long');
    if (acc.wrist && !longSleeve) prims.push(A.limb(V.lerp(a.E, a.Wr, 0.66), V.lerp(a.E, a.Wr, 0.88), () => s.wrist + 0.5, part, 'g', { gp: 'wrist', arm: d }));
    if (acc.watch && d < 0) {
      const p0 = V.lerp(a.E, a.Wr, longSleeve ? 0.98 : 0.86), p1 = V.lerp(a.E, a.Wr, longSleeve ? 1.08 : 0.96);
      prims.push(A.limb(p0, p1, () => s.wrist + (longSleeve ? 0.95 : 0.32), part, 'g', { gp: 'strap2', arm: d }));
      const out = V.norm(V.sub(a.outv, V.mul(a.fa, V.dot(a.outv, a.fa))));
      prims.push(A.ell(V.add(V.lerp(p0, p1, 0.5), V.mul(out, s.wrist + (longSleeve ? 1.0 : 0.42))), [0.75, 0.75, 0.38], [V.cross(a.fa, out), a.fa, out], part, 'g', { gp: 'face', arm: d }));
    }
    if (acc.rings && a.fist) { const f = a.fist, up = [0, 0, 1]; prims.push(A.sph(V.add(f, V.add(V.mul(up, s.fist * 0.92), [d * -0.35, 0.25, 0])), 0.5, part, 'g', { gp: 'ring', arm: d })); }
  }

  // paint flecks on a knit (the mall beanie's speckles): sparse, stable in head space
  function fleck(m, ctx, acc) {
    if (!acc.fleck || acc.knit === false) return 0;
    const J = ctx.J, x = Math.floor(m[0] * 0.95 + 50), y = Math.floor((m[1] - J.hy) * 0.95 + 80), z = Math.floor((m[2] - J.lean * 1.2) * 0.95 + 50);
    let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = (h ^ (h >>> 16)) >>> 0;
    if (h % 1000 >= 55) return 0;
    return [GR.FLK1, GR.FLK2, GR.FLK3][(h >>> 10) % 3];
  }

  // ================================================================== MATERIAL
  function material(pr, m, ctx) {
    const acc = norm(ctx.cfg.acc), J = ctx.J, hz = J.lean * 1.2, yl = m[1] - J.hy;
    const metalR = PIECE[pr.gp] && isSilver(acc, PIECE[pr.gp]) ? R.STEEL : R.GOLD;
    const knit = acc.knit !== false;
    switch (pr.gp) {
      case 'dome': {
        const ph = Math.atan2(m[0], m[2] - hz), c = Math.cos(ph), hat = pr.hat, rim = rimOf(hat)(ph);
        if (hat === 'cap') {
          const back = !!acc.capBack, fc = back ? -c : c, fx = back ? -m[0] : m[0];
          // the snapback opening at the back of the cap, the strap across it
          if (fc < -0.9 && yl > rim - 2.1) { const w = Math.sqrt(Math.max(0, 1 - ((yl - rim) / 2.1) ** 2)) * 1.6; if (Math.abs(fx) < w + 0.2) return [yl > rim - 0.6 ? GR.HAT2 : R.HAIR, yl > rim - 0.6 ? 1 : 2]; }
          // six panels: seams fanning from the top button, the front left plain for the logo
          const pan = Math.floor(((ph + (back ? 0 : Math.PI)) * 3) / Math.PI + 0.5);
          const field = [pan, Math.abs(Math.sin(ph * 3)) < 0.35 && fc < 0.55 ? -2 : -1, 1];
          if (fc > 0.85 && yl > rim - 4.6 && yl < rim - 2.3 && Math.abs(fx) < 1.6) { const u = Math.floor(fx + 1.6), v = Math.floor(yl - rim + 4.6); const L = ['.o.', 'ooo']; if ((L[v] || '')[u] === 'o') return [GR.HAT3, 0, ...field]; }
          return [GR.HAT, 0, ...field];
        }
        if (hat === 'durag') { const seam = Math.abs(m[0]) < 0.5 && c > 0; return [seam ? GR.HAT2 : GR.HAT, 0, Math.abs(ph) < 0.02 ? 0 : ph > 0 ? 1 : 2, c > 0 ? -2 : -1, 1]; }
        // beanies: a folded cuff, ribbed knit (or smooth jersey), a small woven label on the cuff
        const cuffH = hat === 'fisher' ? 1.4 : hat === 'flap' ? 2.3 : 1.5, inCuff = yl > rim - cuffH;
        const rib = Math.floor(((ph + Math.PI) / (2 * Math.PI)) * 34) % 2;
        const sh = knit ? (rib ? 1 : 0) : 0;
        if ((hat === 'fisher' || hat === 'flap') && inCuff && c > 0.88 && Math.abs(m[0]) < (hat === 'flap' ? 1.9 : 1.25) && (hat !== 'flap' || yl < rim - 0.35)) return [GR.HAT3, 0, 1, -2, 1];
        { const f = fleck(m, ctx, acc); if (f) return [f, 0, inCuff ? 1 : 0, -2, 1]; }
        return [inCuff && hat === 'flap' ? GR.HAT : GR.HAT, sh, inCuff ? 1 : 0, -2, knit ? 1 : 1];
      }
      case 'brim': return [GR.HAT2, 0];
      case 'slouch': { const f = fleck(m, ctx, acc); if (f) return [f, 0]; const rib = Math.floor((Math.atan2(m[0], m[2] - hz) + Math.PI) * 6) % 2; return [GR.HAT, knit && rib ? 1 : 0]; }
      case 'flap': { const u = V.dot(V.sub(m, pr.c), pr.ac); const f = fleck(m, ctx, acc); if (f) return [f, 0]; return [GR.HAT, knit && Math.floor(u * 1.5 + 10) % 2 ? 1 : 0]; }
      case 'ear': { const f = fleck(m, ctx, acc); if (f) return [f, 0]; const rib = Math.floor((m[0] * pr.d + 10) * 1.5) % 2; return [GR.HAT, knit && rib ? 1 : 0]; }
      case 'tail': case 'knot': return [GR.HAT, 0];
      case 'band': return [GR.HB, 0];
      case 'wrist': return [GR.WB, 0];
      case 'stud': return [metalR, -1];
      case 'hoop': case 'cuban': case 'thin': case 'cross': case 'ring': return [metalR, pr.gp === 'cuban' && pr.k % 2 ? 1 : 0];
      case 'pearl': return [GR.PEARL, 0];
      case 'bead': return [[GR.BEAD1, GR.BEAD2, GR.BEAD1, GR.BEAD3][pr.k % 4], 0];
      case 'cup': { const rel = V.sub(m, pr.cc), fw = [Math.sin(pr.ry), 0, Math.cos(pr.ry)], rad = Math.hypot(rel[0] * Math.cos(pr.ry) - rel[2] * Math.sin(pr.ry), rel[1]); return [rad > 1.45 || V.dot(rel, fw) < 0.1 ? GR.PHONE2 : GR.PHONE, rad > 1.45 ? 1 : 0]; }
      case 'pband': return [GR.PHONE2, 0];
      case 'pband2': return [GR.PHONE, 0];
      case 'pad': return [GR.PHONE2, 1];
      case 'shell': { const r = Math.hypot(m[1] - pr.cc[1], m[2] - pr.cc[2]); return r < 0.95 && Math.abs(m[0] - pr.cc[0]) > 0.6 ? [GR.PHONE2, 0] : [GR.PHONE, 0]; }
      case 'strap': return [GR.BAG2, 0];
      case 'pouch': { const zipLine = Math.abs(m[1] - (pr.c[1] - 0.6)) < 0.35; return [zipLine ? R.STEEL : GR.BAG, 0]; }
      case 'strap2': return [GR.WATCH, 0];
      case 'cband': return [GR.CG, pr.flat ? 1 : 0];
      case 'cpoint': return [GR.CG, 0];
      case 'cpearl': return [GR.PEARL, 0];
      case 'stone': return [STONES[pr.k % STONES.length], 0];
      case 'tip': return [TIPS[pr.k % TIPS.length], 0];
      case 'pstone': return [PSTONES[pr.k % PSTONES.length], 0];
      case 'cdiam': return [GR.DIAM, 0];
      case 'face': return [metalR, -1];
      default: return [GR.HAT, 0];
    }
  }

  // ================================================================== PALETTE
  function palette(cfg, pal) {
    const acc = norm(cfg.acc), ramp = A.ramp;
    const hc = HATCOL[(acc.hatCol | 0) % HATCOL.length].m;
    pal[GR.HAT] = ramp(hc);
    const L = A.rgb2hsl(A.hex2(hc))[2];
    pal[GR.HAT2] = ramp(acc.hat === 'cap' ? (acc.brimCol != null ? HATCOL[acc.brimCol % HATCOL.length].m : hc) : acc.hat === 'durag' ? F.shade(hc, -0.06) : F.shade(hc, -0.04));
    pal[GR.HAT3] = ramp(acc.hat === 'cap' ? (L > 0.6 ? '#1e1f23' : '#ecebe6') : acc.hat === 'flap' ? (L > 0.86 ? '#2a2a2e' : '#f3f1ec') : L > 0.6 ? '#2a2a2e' : '#ecebe6');
    // flecks: three paint colours that stand off the hat colour
    { const pool = ['#f2c94c', '#e0533d', '#3f7fd9', '#3aa76d', '#f2f0ea']; const far = pool.map((c) => [c, Math.abs(A.rgb2hsl(A.hex2(c))[2] - L) + (A.rgb2hsl(A.hex2(c))[0] - A.rgb2hsl(A.hex2(hc))[0] ? 0.15 : 0)]).sort((a, b) => b[1] - a[1]); for (const [k, r] of [[GR.FLK1, 0], [GR.FLK2, 1], [GR.FLK3, 2]]) pal[k] = { ...ramp(far[r][0]), line: pal[GR.HAT].line }; }
    pal[GR.WB] = ramp(BANDCOL[(acc.bandCol != null ? acc.bandCol : 3) % BANDCOL.length].m);
    pal[GR.PEARL] = { spec: '#ffffff', hi: '#ffffff', base: '#f1ede4', sh: '#cfc8ba', deep: '#a59d8f', line: '#4a453c' };
    pal[GR.BEAD1] = ramp('#6b4229'); pal[GR.BEAD2] = ramp('#efe6d2'); pal[GR.BEAD3] = ramp('#2f9e9a');
    pal[GR.PHONE] = ramp(PHONECOL[(acc.phoneCol | 0) % PHONECOL.length].m); pal[GR.PHONE2] = ramp(F.shade(PHONECOL[(acc.phoneCol | 0) % PHONECOL.length].m, A.rgb2hsl(A.hex2(PHONECOL[(acc.phoneCol | 0) % PHONECOL.length].m))[2] > 0.5 ? -0.12 : 0.1));
    const bc = BAGCOL[(acc.bagCol | 0) % BAGCOL.length].m; pal[GR.BAG] = ramp(bc); pal[GR.BAG2] = ramp(F.shade(bc, -0.08));
    pal[GR.HB] = ramp(BANDCOL[(acc.hbCol != null ? acc.hbCol : acc.bandCol != null ? acc.bandCol : 3) % BANDCOL.length].m);
    pal[GR.WATCH] = ramp(isSilver(acc, 'watch') ? '#9aa1ad' : '#2a2421');
    if (acc.hat === 'crown') {
      pal[GR.CG] = { spec: '#fffbe3', hi: '#ffe27a', base: '#f5b72e', sh: '#c9851c', deep: '#8d5512', line: '#3b2206' };
      pal[GR.CGD] = { spec: '#b57a1c', hi: '#9a6314', base: '#7a4a0e', sh: '#5e370a', deep: '#452707', line: '#2a1604' };
      pal[GR.RUBY] = { spec: '#ffe3ea', hi: '#ff5c78', base: '#e8163f', sh: '#a80c2f', deep: '#6c061f', line: '#2e020e' };
      pal[GR.SAPH] = { spec: '#e8f2ff', hi: '#5fa8ff', base: '#2563eb', sh: '#1840a8', deep: '#0d2670', line: '#060f33' };
      pal[GR.EMER] = { spec: '#e6fff1', hi: '#56f0a0', base: '#10b964', sh: '#0a8548', deep: '#06582f', line: '#022614' };
      pal[GR.AMET] = { spec: '#f7e9ff', hi: '#cf94ff', base: '#a046f2', sh: '#7027bd', deep: '#47147d', line: '#1d0734' };
      pal[GR.DIAM] = { spec: '#ffffff', hi: '#ffffff', base: '#dff6ff', sh: '#a6dcf2', deep: '#6fb2d4', line: '#1d3a4a' };
    }
  }

  // ================================================================== FACE PIECES (eyewear, nose stud): pixels at face anchors
  function face(out, B, prims, ctx, pal, put, anchor, opts) {
    const acc = norm(ctx.cfg.acc), fem = ctx.cfg.gender === 'f';
    // NOSE: a stud or a ring only looks right on a nose, so with one in you get the soft shadow of a nose tip, and the
    // piercing sits on the wing of it: the stud a bright dot with its own small shadow, the ring hugging the nostril
    if (acc.nose || acc.nring) {
      const S = pal[R.SKIN], sd = acc.noseL ? -1 : 1, rad = (ctx.view.yaw * Math.PI) / 180, sn = Math.sin(rad), cs = Math.cos(rad), t = anchor(0, -39.6), y = Math.round(t.y - 0.5);
      const fairS = A.rgb2hsl(A.hex2(S.base))[2] > 0.62, sv = isSilver(acc, acc.nring ? 'nring' : 'nose'), wing = A.mix(S.sh, S.deep, 0.65);
      const M = sv ? (fairS ? ['#a9b5c9', '#8794ab', '#66728a'] : ['#dfe6f0', '#b3bccb', '#868fa1']) : fairS ? ['#f0b62e', '#d9971c', '#a4691a'] : ['#ffe27a', '#efb733', '#b67a1e'];
      // (dx: which way along the nose the piercing is from its middle)
      const wear = (x, dx) => { if (acc.nring) { put(x, y - 1, M[0]); put(x, y, M[1]); put(x - dx, y, M[2]); } else put(x, y, M[0]); };
      if (cs > 0.42) {
        const c0 = Math.round(t.x - 1), near = sn > 0.28 ? -1 : sn < -0.28 ? 1 : 0; // (the side turned to us)
        put(c0, y - 2, S.hi); put(c0, y - 1, S.hi); put(c0, y, S.sh); put(c0 + 1, y, S.sh);
        if (near >= 0) put(c0 + 2, y, wing); if (near <= 0) put(c0 - 1, y, wing);
        if (near === 0 || near === sd || cs > 0.72) wear(sd > 0 ? c0 + 2 : c0 - 1, sd);
      } else if (cs > -0.35 && (sn > 0) === (sd < 0)) {
        // from the side: on the wing, just behind the tip
        const d = sn > 0 ? 1 : -1; let x = Math.round(t.x - 0.5), g = 0; while (!put.on(x, y - 1) && g++ < 6) x -= d; while (put.on(x + d, y - 1) && g++ < 10) x += d;
        x -= d; put(x, y, wing); if (acc.nring) { put(x - d, y - 1, M[0]); put(x - d, y, M[1]); put(x, y, M[2]); } else { put(x - d, y, wing); put(x, y, M[0]); }
      }
    }
    if (!acc.eyes) return;
    const tint = TINTS[(acc.tint | 0) % TINTS.length].m, frame = FRAMES[(acc.frame | 0) % FRAMES.length].m;
    const lens = A.ramp(tint), fr = A.ramp(frame);
    let lastX = null, lastY = null;
    for (const side of [-1, 1]) {
      const a = anchor(side * 29, -41.6); if (a.nz < 0.12) continue;
      const wide = a.nz > 0.6, cx = wide ? Math.round(a.x - 1) : Math.round(a.x - 0.5), cy = Math.round(a.y - 1.5);
      const kind = acc.eyes;
      if (kind === 'shades') {
        const w = wide ? 4 : 2, x0 = wide ? cx - 1 : cx;
        for (let k = 0; k < w; k++) { put(x0 + k, cy, fr.base); put(x0 + k, cy + 1, lens.base); put(x0 + k, cy + 2, k === 0 || k === w - 1 ? lens.sh : lens.base); }
        if (wide) { put(x0 + 1, cy + 1, lens.spec); put(x0 + 2, cy + 3 - 1, lens.sh); }
        if (lastX !== null && wide) for (let x = Math.min(lastX, x0) + 1; x < Math.max(lastX, x0); x++) put(x, cy + 1, fr.base);
        lastX = wide ? x0 + w - 1 : null; lastY = cy;
        if (!wide) { const dir = Math.sign(a.x - AX) || 1; for (let k = 1; k <= 4; k++) put(cx - dir * k, cy, fr.base); }
      } else if (kind === 'slim') {
        const w = wide ? 4 : 2, x0 = wide ? cx - 1 : cx;
        for (let k = 0; k < w; k++) put(x0 + k, cy + 1, k === 1 && wide ? lens.hi : lens.base);
        if (wide) { put(x0, cy + 2, lens.sh); put(x0 + w - 1, cy + 2, lens.sh); for (let k = 1; k < w - 1; k++) put(x0 + k, cy + 2, lens.deep); }
        if (lastX !== null && wide) for (let x = Math.min(lastX, x0) + 1; x < Math.max(lastX, x0); x++) put(x, cy + 1, fr.base);
        lastX = wide ? x0 + w - 1 : null;
        if (!wide) { const dir = Math.sign(a.x - AX) || 1; for (let k = 1; k <= 4; k++) put(cx - dir * k, cy + 1, fr.base); }
      } else {
        // clear glasses (bold frames) and thin wire frames, drawn round the eye so it still shows
        const wire = kind === 'wire', col = wire ? fr.hi : fr.base, top = fem ? cy - 1 : cy;
        if (wide) {
          const x0 = cx - 1, x1 = cx + 2;
          for (let x = x0 + (wire ? 1 : 0); x <= x1 - (wire ? 1 : 0); x++) { put(x, top, col); put(x, cy + 3, col); }
          for (let y = top + 1; y <= cy + 2; y++) { put(x0, y, col); put(x1, y, col); }
          if (!wire) { put(x0 + 1, cy + 3, fr.sh); }
          if (lastX !== null) for (let x = Math.min(lastX, x0) + 1; x < Math.max(lastX, x0); x++) put(x, cy + 1, col);
          lastX = x1;
        } else {
          const dir = Math.sign(a.x - AX) || 1, xf = cx + (dir > 0 ? 1 : -1);
          for (let y = top; y <= cy + 3; y++) put(xf, y, col);
          for (let k = 1; k <= 4; k++) put(xf - dir * (k + 1), top + (wire ? 1 : 0), col);
          lastX = null;
        }
      }
    }
    void lastY; void opts; void B; void prims; void out; void pal; void W; void H; void AY;
  }

  const api = { build, arm, material, palette, face, norm, isSilver, rimOf, covers, GR, HATS, EYES, NECKS, HATCOL, BANDCOL, TINTS, FRAMES, PHONECOL, BAGCOL };
  F.HOOK.gear = api;
  return api;
})();
if (typeof module !== 'undefined') module.exports = GEAR;
