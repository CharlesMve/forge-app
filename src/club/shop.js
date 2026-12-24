// ============================================================================
// THE CLUB SHOP: what costs Plates in Customize, and what's free.
// Free for everyone, always: skin tones, every hairstyle, facial hair, eyebrows, natural hair
// colours, expressions, saved outfits, the body pick, and a few basics (tee, tank, crop tank, shorts,
// sweats, leggings, low-tops, slides, wristbands). Everything else is unlocked
// with Plates: the cooler it is, the more it costs (these are the starter pieces;
// more will come). Buying a piece unlocks all
// of its colourways. Plain data, no engine code (the app uses it too).
// ============================================================================

// price in Plates (0 = free); ids are `slot:style`
export const PRICES = {
  // hair dyes (natural colours are free)
  'hc:#3b82f6': 270,
  'hc:#ec4899': 270,
  // tops
  'top:tee': 0,
  'top:tank': 0,
  'top:crop': 0,
  'top:babytee': 180,
  'top:boxy': 225,
  'top:hoodie': 300,
  'top:graphic': 330,
  'top:pin': 270,
  'top:knit': 360,
  'top:polo': 390,
  'top:jersey': 420,
  'top:plaid': 390,
  'top:boxhood': 480,
  'top:crophood': 480,
  // jackets
  'outer:zipcrop': 450,
  'outer:wind': 570,
  'outer:denim': 600,
  'outer:work': 630,
  'outer:fur': 690,
  'outer:bomber': 750,
  'outer:studs': 840,
  'outer:flight': 870,
  'outer:varsity': 930,
  'outer:trapper': 960,
  // bottoms
  'bottom:shorts': 0,
  'bottom:sweats': 0,
  'bottom:leggings': 0,
  'bottom:jorts': 240,
  'bottom:straight': 300,
  'bottom:cargo': 360,
  'bottom:barrel': 390,
  'bottom:baggy': 420,
  'bottom:wind': 450,
  'bottom:para': 540,
  // shoes
  'shoe:low': 0,
  'shoe:slides': 0,
  'shoe:runner': 240,
  'shoe:slipon': 270,
  'shoe:deck': 330,
  'shoe:retro': 390,
  'shoe:varsity': 450,
  'shoe:canvas': 300,
  'shoe:clogs': 390,
  'shoe:skatehi': 420,
  'shoe:court': 480,
  'shoe:boots': 570,
  'shoe:leather': 630,
  // hats
  'hat:headband': 135,
  'hat:skully': 240,
  'hat:cap': 270,
  'hat:slouch': 300,
  'hat:durag': 330,
  'hat:fisher': 390,
  'hat:flap': 450,
  'hat:crown': 1800,
  // eyewear
  'eyes:glasses': 210,
  'eyes:wire': 270,
  'eyes:shades': 390,
  'eyes:slim': 480,
  // jewelry
  'ears:studs': 180,
  'acc:nose': 225,
  'acc:brow': 225,
  'acc:nring': 240,
  'acc:beads': 240,
  'ears:hoops': 300,
  'acc:rings': 390,
  'acc:cross': 570,
  'acc:pearls': 630,
  'acc:watch': 720,
  'acc:chain': 1050,
  // gear
  'acc:wrist': 0,
  'acc:belt': 330,
  'acc:phones': 420,
  'acc:bag': 480,
};
export const priceOf = (id) => PRICES[id] || 0;
export const isLocked = (id, owned) => priceOf(id) > 0 && !(owned && owned.has(id));

const ACC_FLAGS = ['nose', 'nring', 'brow', 'beads', 'rings', 'cross', 'pearls', 'watch', 'chain', 'wrist', 'belt', 'phones', 'bag'];
// one tidy view of the accessories (older saved looks used other keys); legacy keys removed
export function normAcc(acc = {}) {
  const a = { ...(acc || {}) };
  if (a.hat === undefined) a.hat = a.cap ? 'cap' : a.headband ? 'headband' : a.crown ? 'crown' : null;
  if (a.eyes === undefined) a.eyes = a.shades ? 'shades' : null;
  if (a.ears === undefined) a.ears = a.earrings ? 'studs' : null;
  if (a.wrist === undefined) a.wrist = Boolean(a.wristbands);
  delete a.cap;
  delete a.headband;
  delete a.crown;
  delete a.shades;
  delete a.earrings;
  delete a.wristbands;
  return a;
}

// every priced piece a look is wearing
export function itemsIn(cfg) {
  if (!cfg) return [];
  const out = [];
  if (cfg.hairColor && PRICES[`hc:${cfg.hairColor}`] !== undefined) out.push(`hc:${cfg.hairColor}`);
  if (cfg.top) out.push(`top:${cfg.top}`);
  if (cfg.outer && cfg.outer !== 'none') out.push(`outer:${cfg.outer}`);
  if (cfg.bottom) out.push(`bottom:${cfg.bottom}`);
  out.push(`shoe:${cfg.shoe || 'low'}`);
  const a = normAcc(cfg.acc);
  if (a.hat) out.push(`hat:${a.hat}`);
  if (a.eyes) out.push(`eyes:${a.eyes}`);
  if (a.ears) out.push(`ears:${a.ears}`);
  for (const k of ACC_FLAGS) if (a[k]) out.push(`acc:${k}`);
  return out.filter((id) => PRICES[id] !== undefined);
}
export const lockedIn = (cfg, owned) => itemsIn(cfg).filter((id) => isLocked(id, owned));

const HAT_KEYS = ['hat', 'hatCol', 'brimCol', 'capBack', 'knit', 'fleck'];
const EYE_KEYS = ['eyes', 'tint', 'frame'];
const FREE_FALLBACK = { top: 'tee', bottom: 'shorts', shoe: 'low', hairColor: '#2c1f1f' };
// put back what `base` (a look you own) has in the slot this piece takes
export function stripItem(cfg, id, base = {}) {
  const c = { ...cfg, acc: normAcc(cfg.acc) };
  const b = { ...base, acc: normAcc(base.acc) };
  const [slot, style] = id.split(':');
  const copy = (keys, from = b, to = c) => keys.forEach((k) => (from[k] === undefined ? delete to[k] : (to[k] = from[k])));
  if (slot === 'hc') c.hairColor = b.hairColor && b.hairColor !== style ? b.hairColor : FREE_FALLBACK.hairColor;
  else if (slot === 'top') {
    copy(['top', 'topWay', 'topColor', 'print']);
    if (!c.top || c.top === style) {
      c.top = FREE_FALLBACK.top;
      delete c.topWay;
    }
  } else if (slot === 'outer') {
    copy(['outer', 'outerWay', 'outerOpen']);
    if (!c.outer || c.outer === style) c.outer = 'none';
  } else if (slot === 'bottom') {
    copy(['bottom', 'bottomWay', 'bottomColor', 'boxers']);
    if (!c.bottom || c.bottom === style) {
      c.bottom = FREE_FALLBACK.bottom;
      delete c.bottomWay;
    }
  } else if (slot === 'shoe') {
    copy(['shoe', 'shoeWay', 'shoeColor']);
    if ((c.shoe || 'low') === style) {
      c.shoe = FREE_FALLBACK.shoe;
      c.shoeWay = 0;
    }
  } else if (slot === 'hat') {
    copy(HAT_KEYS, b.acc, c.acc);
    if (c.acc.hat === style || c.acc.hat === undefined) c.acc.hat = null;
  } else if (slot === 'eyes') {
    copy(EYE_KEYS, b.acc, c.acc);
    if (c.acc.eyes === style || c.acc.eyes === undefined) c.acc.eyes = null;
  } else if (slot === 'ears') {
    c.acc.ears = b.acc.ears && b.acc.ears !== style ? b.acc.ears : null;
  } else if (slot === 'acc') {
    c.acc[style] = false;
  }
  return c;
}
// the same look with everything you haven't unlocked taken off (what gets saved and shown to the squad)
export function ownedOnly(cfg, owned, base = {}) {
  let c = cfg;
  for (let i = 0; i < 12; i++) {
    const locked = lockedIn(c, owned);
    if (!locked.length) return c;
    c = stripItem(c, locked[0], base);
  }
  return c;
}
