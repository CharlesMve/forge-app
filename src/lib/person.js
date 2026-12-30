// ============================================================================
// A PERSON'S PAGE: what it shows about somebody's training, sent along with the
// rest of what the squad sees of you (useSquad.js, usePublishMe). Weigh-ins, goal
// weight and notes aren't in it.
//   story: { u: 'lbs', recent: [{ id, at, name, mins, sets, prs, lifts: [{ n, c, m, w, r, s }] }], tops: [{ id, n, w, r }] }
//     recent   the last five workouts that counted (a run has `run` instead of lifts). lifts: name, how many sets, how it's measured, and the heaviest one
//     tops     the three heaviest lifts they do, at what they really lifted
// ============================================================================
import { isCompound } from './exerciseLibrary.js';
import { measureOf } from './exerciseData.js';
import { fmtSecs, fmtW, secsOf } from './records.js';
import { isRun, isWorking } from './rules.js';
import { convertWeight } from './units.js';

const RECENT = 5;
const LIFTS = 12;
const num = (v) => Number(v) || 0;

// the heaviest set of some, with the most reps (or the longest)
function heaviest(m, sets) {
  let top = null;
  for (const s of sets) {
    const it = { w: num(s.weight), r: num(s.reps), s: secsOf(s) };
    const n = m === 'time' || m === 'carry' ? it.s : it.r;
    if (n > 0 && (!top || it.w > top.w || (it.w === top.w && n > top.n))) top = { ...it, n };
  }
  return top;
}
export function liftsOf(w, metaOf) {
  return (w.exercises || [])
    .map((ex) => {
      const sets = (ex.sets || []).filter(isWorking);
      const meta = metaOf(ex.id);
      const m = measureOf(meta);
      const top = sets.length && heaviest(m, sets);
      return top ? { n: String(meta.name || '').slice(0, 48), c: sets.length, m, w: top.w, r: top.r, ...(m === 'time' || m === 'carry' ? { s: top.s } : {}) } : null;
    })
    .filter(Boolean)
    .slice(0, LIFTS);
}
export const recentOf = (counted, metaOf) =>
  counted.slice(0, RECENT).map((w) => ({
    id: String(w.id),
    at: w.date,
    name: String(w.name || 'Workout').slice(0, 40),
    mins: Math.round(num(w.durationSec) / 60),
    sets: num(w.completedSets),
    prs: num(w.prsCount),
    ...(isRun(w) ? { run: { secs: num(w.run.secs), mi: num(w.run.mi) } } : {}),
    lifts: liftsOf(w, metaOf),
  }));

// the heaviest you've really lifted on one lift: { w, r }
export function bestDone(lift) {
  let top = null;
  for (const h of lift?.history || []) if (h.did?.weight > 0 && (!top || h.did.weight > top.w || (h.did.weight === top.w && h.did.reps > top.r))) top = { w: h.did.weight, r: h.did.reps };
  return top;
}
// (a leg press isn't a squat: the free weights come first)
const FREE = new Set(['Barbell', 'Dumbbell', 'Kettlebell', 'Trap Bar', 'EZ Bar']);
export function topLifts(lifts, metaOf, n = 3) {
  return Object.values(lifts || {})
    .map((l) => ({ meta: metaOf(l.id), top: bestDone(l), id: l.id }))
    .filter(({ meta, top }) => top && !meta.prepOnly && measureOf(meta) === 'reps')
    .map((x) => ({ ...x, tier: (FREE.has(x.meta.equipment) ? 2 : 0) + (isCompound(x.meta) ? 1 : 0) }))
    .sort((a, b) => b.tier - a.tier || b.top.w - a.top.w)
    .slice(0, n)
    .sort((a, b) => b.top.w - a.top.w)
    .map(({ id, meta, top }) => ({ id, n: String(meta.name || '').slice(0, 48), w: top.w, r: top.r }));
}
export const storyOf = ({ counted, lifts, metaOf, unit }) => ({ u: unit, recent: recentOf(counted, metaOf), tops: topLifts(lifts, metaOf) });

// "4 sets, up to 225 × 4", in the unit whoever's reading it uses
export function liftLine(l, from, to) {
  const w = convertWeight(num(l.w), from, to);
  const big =
    l.m === 'time' ? fmtSecs(l.s) : l.m === 'carry' ? (w ? `${fmtW(w)} for ${fmtSecs(l.s)}` : fmtSecs(l.s)) : l.m === 'body' ? (w ? `+${fmtW(w)} × ${l.r}` : `${l.r} reps`) : l.m === 'assist' ? (w ? `−${fmtW(w)} × ${l.r}` : `${l.r} reps`) : w ? `${fmtW(w)} × ${l.r}` : `${l.r} reps`;
  return [`${l.c} set${l.c === 1 ? '' : 's'}`, big];
}
