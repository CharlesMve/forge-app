// ============================================================================
// Every piece keeps its own colour. A look says what colour the things you're
// WEARING are (topWay, shoeWay, hatCol...); `cols` remembers everything else
// you've had on, so putting it back on brings back the colour you gave it, and
// recolouring one thing never touches another.
//   cols: { 'top:hoodie': 3, 'shoe:retro': 1, 'hat:cap': 5, 'brim:cap': 2, 'eyes:shades': 1 }
// (a plain hex colour instead of a number: an older look's custom colour)
// ============================================================================
const WAY = { top: 'topWay', outer: 'outerWay', bottom: 'bottomWay', shoe: 'shoeWay' };
const PLAIN = { top: 'topColor', bottom: 'bottomColor' };
const HEX = /^#[0-9a-f]{6}$/i;

export function cleanCols(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out = {};
  for (const k of Object.keys(v).sort().slice(0, 140)) {
    const c = v[k];
    if (/^[a-z]{3,6}:[a-z0-9]{2,12}$/.test(k) && ((Number.isInteger(c) && c >= 0 && c < 100) || (typeof c === 'string' && HEX.test(c)))) out[k] = c;
  }
  return Object.keys(out).length ? out : null;
}

const defsOf = (E) => ({ top: E.WEAR.TOPS, outer: E.WEAR.OUTERS, bottom: E.WEAR.BOTTOMS, shoe: E.KICKS.STYLES });

// which colourway the piece in a slot is wearing (-1: a colour of its own from an older look)
export function wayOf(E, look, slot) {
  const g = defsOf(E)[slot][look[slot]];
  if (!g) return -1;
  const k = look[WAY[slot]];
  if (k != null && g.ways[k]) return k;
  return PLAIN[slot] ? g.ways.findIndex((w) => w.m === look[PLAIN[slot]]) : 0;
}

export const hatColOf = (a) => (a.hat === 'headband' ? (a.hbCol != null ? a.hbCol : a.bandCol != null ? a.bandCol : 3) : a.hatCol | 0);
const tinted = (id) => id === 'shades' || id === 'slim';

// the colours of everything this look has on
export function noted(E, look) {
  const out = {};
  for (const slot of Object.keys(WAY)) {
    const id = look[slot];
    if (!id || !defsOf(E)[slot][id]) continue;
    const k = wayOf(E, look, slot);
    if (k >= 0) out[`${slot}:${id}`] = k;
    else if (HEX.test(look[PLAIN[slot]] || '')) out[`${slot}:${id}`] = look[PLAIN[slot]];
  }
  // (the beads and hair tie each hairstyle has)
  const H = E.FIG.HAIRS[look.hair];
  if (H && H.bead != null && look.bead != null) out[`bead:${look.hair}`] = look.bead | 0;
  if (H && H.tie != null && look.tie != null) out[`tie:${look.hair}`] = look.tie | 0;
  // (and whether each jacket hangs open)
  if (E.WEAR.OUTERS[look.outer] && look.outerOpen != null) out[`open:${look.outer}`] = look.outerOpen ? 1 : 0;
  const a = E.GEAR.norm(look.acc);
  if (a.hat && a.hat !== 'crown') out[`hat:${a.hat}`] = hatColOf(a);
  if (a.hat === 'cap' && a.brimCol != null) out['brim:cap'] = a.brimCol;
  if (a.eyes) out[`eyes:${a.eyes}`] = (tinted(a.eyes) ? a.tint : a.frame) | 0;
  return out;
}

// what changes when a piece goes on, in its own colour (or `way`, to choose one)
export function putOn(E, look, slot, id, way = null) {
  const g = defsOf(E)[slot][id];
  if (!g) return { [slot]: id };
  const kept = way != null ? way : id === look[slot] ? wayOf(E, look, slot) : look.cols?.[`${slot}:${id}`];
  if (PLAIN[slot] && (typeof kept === 'string' || kept === -1)) return { [slot]: id, [WAY[slot]]: null, [PLAIN[slot]]: typeof kept === 'string' ? kept : look[PLAIN[slot]] };
  const k = g.ways[kept] ? kept : 0;
  // a jacket goes back on the way you last wore it: open or closed
  const open = slot !== 'outer' ? {} : { outerOpen: id === look.outer ? look.outerOpen : (look.cols?.[`open:${id}`] ?? null) };
  return { ...open, [slot]: id, [WAY[slot]]: k, ...(PLAIN[slot] ? { [PLAIN[slot]]: g.ways[k].m } : {}) };
}

// a hairstyle goes on with the beads or hair tie you last gave it
export const hairOn = (look, id) => ({ hair: id, bead: look.cols?.[`bead:${id}`] ?? null, tie: look.cols?.[`tie:${id}`] ?? null });

// the same for hats and eyewear, which live in `acc`
export function hatOn(look, id) {
  if (!id || id === 'crown') return { hat: id };
  const c = look.cols || {};
  const k = typeof c[`hat:${id}`] === 'number' ? c[`hat:${id}`] : id === 'headband' ? 3 : 0;
  if (id === 'headband') return { hat: id, hbCol: k };
  return { hat: id, hatCol: k, brimCol: id === 'cap' && typeof c['brim:cap'] === 'number' ? c['brim:cap'] : null };
}
export function eyesOn(look, id) {
  if (!id) return { eyes: null };
  const k = typeof look.cols?.[`eyes:${id}`] === 'number' ? look.cols[`eyes:${id}`] : 0;
  return { eyes: id, [tinted(id) ? 'tint' : 'frame']: k };
}
