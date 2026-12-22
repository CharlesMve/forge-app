// ============================================================================
// THE COACH'S BRAIN: what to lift today, from what you did last time.
//
// Double progression, the way a good training partner does it:
//   · earn reps first, inside the lift's own rep range ("8-10")
//   · hit the top of the range on every set and the weight goes up
//   · how hard it felt nudges it: easy goes faster, hard gets one more week
//   · stuck for three sessions, or back after a break: a lighter reset
// Plain functions, no wording (Marcus's lines are in coachLines.js).
// ============================================================================
import { measureOf, isTimed } from './exerciseData.js';
import { secsOf } from './records.js';

export const EFFORTS = [
  { id: 'easy', emoji: '🪶', label: 'Easy' },
  { id: 'right', emoji: '👌', label: 'Just right' },
  { id: 'hard', emoji: '🥵', label: 'Brutal' },
];

// "8-10" → { lo: 8, hi: 10 }, "5" → { lo: 5, hi: 5 }, "AMRAP" → null
export function parseRange(text) {
  const nums = (String(text ?? '').match(/\d+/g) || []).map(Number).filter((n) => n > 0);
  if (!nums.length) return null;
  const lo = nums[0];
  const hi = nums[1] && nums[1] > lo ? nums[1] : lo;
  return { lo, hi };
}

const LOWER_BIG = new Set(['squat', 'hinge', 'hip-thrust', 'leg-press']);
const FREE = new Set(['Dumbbell', 'Kettlebell']);
// The smallest jump that makes sense on this lift
export function stepFor(ex, unit = 'lbs') {
  const big = LOWER_BIG.has(ex?.pattern) && !FREE.has(ex?.equipment) && measureOf(ex) === 'reps';
  if (unit === 'kg') return big ? 5 : FREE.has(ex?.equipment) ? 2 : 2.5;
  return big ? 10 : 5;
}
const snap = (w, unit) => {
  const inc = unit === 'kg' ? 1.25 : 2.5;
  const near = Math.round(w / inc) * inc;
  return Math.abs(near - w) < 0.01 ? near : Math.round(w / (inc * 2)) * inc * 2;
};
const down = (w, k, step, unit) => {
  const inc = unit === 'kg' ? 2.5 : 5;
  return Math.max(0, Math.min(w - step, Math.floor((w * k) / inc) * inc));
};
const epley = (w, r) => w * (1 + r / 30); // uncapped here: only to compare two loads
const daysBetween = (a, b) => Math.round((new Date(b).setHours(0, 0, 0, 0) - new Date(a).setHours(0, 0, 0, 0)) / 86400000);

// The sets that say something about your strength: no warm-ups, no drop sets
const honest = (sets) => {
  const s = (sets || []).filter((x) => x.type !== 'W');
  const main = s.filter((x) => x.type !== 'D');
  return main.length ? main : s;
};
const W = (s) => Number(s.weight) || 0;
const R = (s) => Number(s.reps) || 0;
const fill = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

// What a session was: its working weight and the reps at it
function readSession(sess, timed) {
  const sets = honest(sess.sets);
  const top = Math.max(0, ...sets.map(W));
  const atTop = sets.filter((s) => W(s) === top);
  const val = timed ? secsOf : R;
  return {
    date: sess.date,
    effort: sess.effort || null,
    top,
    straight: atTop.length >= Math.max(1, sets.length * 0.6),
    vals: atTop.map(val),
    all: sets.map((s) => ({ w: W(s), v: val(s) })),
    avg: atTop.reduce((a, s) => a + val(s), 0) / Math.max(1, atTop.length), // per set, so a day with extra sets compares fairly
    n: sets.length,
  };
}

// history: newest first, [{ date, sets, effort, light }]. plan: { targetSets, targetReps }
// → { kind, sets: [{ weight, reps | secs }], last, change, why: {...numbers for the words} }
export function targetFor({ ex, plan, history = [], unit = 'lbs', now = new Date(), light = false }) {
  const measure = measureOf(ex);
  const timed = isTimed(ex);
  const n = Math.max(1, Math.min(20, Number(plan?.targetSets) || 3));
  const range = parseRange(plan?.targetReps) || (timed ? { lo: 30, hi: 60 } : { lo: 8, hi: 12 });
  const { lo, hi } = range;
  const step = stepFor(ex, unit);
  const key = timed ? 'secs' : 'reps';
  const mk = (weight, v) => ({ weight: weight === '' || weight === null ? '' : weight, [key]: v });

  const solid = history.filter((h) => !h.light);
  const base = solid[0] || history[0];
  if (!base) return { kind: 'new', sets: fill(n, () => mk('', lo)), last: null, why: { lo, hi, timed, measure } };

  const last = readSession(base, timed);
  const prev = solid[1] ? readSession(solid[1], timed) : null;
  const gap = daysBetween(history[0].date, now);
  const usesWeight = measure === 'reps' || measure === 'carry' || measure === 'assist' || (measure === 'body' && last.top > 0);
  const w = usesWeight ? snap(last.top, unit) : 0;
  const weightOut = usesWeight ? w : '';
  const out = (kind, sets, why = {}) => ({
    kind,
    sets,
    last: { date: base.date, sets: honest(base.sets), effort: last.effort },
    why: { lo, hi, timed, measure, step, w, vals: last.vals, gap, n, effort: last.effort, ...why },
  });
  const up = (k = 1) => (measure === 'assist' ? Math.max(0, w - step * k) : w + step * k);

  // a lighter week: less of everything, on purpose
  if (light) {
    const lw = usesWeight && measure !== 'assist' ? down(w, 0.85, step, unit) : weightOut;
    return out('light', fill(Math.max(2, n - 1), () => mk(lw, timed ? Math.max(10, Math.round(lo * 0.75)) : lo)), { to: lw });
  }
  // been a while
  if (gap >= 14 && usesWeight && w > step && measure !== 'assist') {
    const k = gap >= 35 ? 0.8 : gap >= 21 ? 0.85 : 0.9;
    const bw = down(w, k, step, unit);
    return out('return', fill(n, () => mk(bw, lo)), { to: bw });
  }

  const vals = fill(n, (i) => last.vals[i] ?? Math.min(...last.vals));
  const done = last.vals.length >= Math.min(n, 2) || last.vals.length >= last.n;
  const worst = Math.min(...vals);
  const best = Math.max(...vals);

  // ramps and back-off sets (different weights per set): keep the shape, move the top set
  if (usesWeight && !last.straight && !timed) {
    const topV = Math.max(...last.vals);
    const go = topV >= hi && last.effort !== 'hard';
    const shape = fill(n, (i) => last.all[i] || last.all[last.all.length - 1]);
    const sets = shape.map((s) => (go ? mk(s.w ? snap(s.w + (measure === 'assist' ? -step : step), unit) : '', Math.max(lo, s.w === last.top ? lo : s.v)) : mk(s.w || '', s.w === last.top ? Math.min(hi, s.v + 1) : s.v)));
    return out(go ? 'up' : 'reps', sets, { to: go ? up() : w, r: go ? lo : Math.min(hi, topV + 1), shape: true });
  }

  // holds and carries: more time first, then more weight
  if (timed) {
    if (worst >= hi && last.effort !== 'hard') {
      if (measure === 'carry' && w > 0) return out('up', fill(n, () => mk(up(), lo)), { to: up(), r: lo });
      const t = worst + (worst >= 60 ? 10 : 5);
      return out('time', fill(n, () => mk(weightOut, t)), { r: t, more: t - worst });
    }
    if (last.effort === 'hard' || worst < lo) return out('hold', fill(n, () => mk(weightOut, Math.max(lo, worst))), { r: Math.max(lo, worst) });
    const t = Math.min(hi, worst + 5);
    return out('time', fill(n, () => mk(weightOut, t)), { r: t, more: t - worst });
  }

  // just your bodyweight: reps, then (for pull-ups and dips) something hanging off you
  if (measure === 'body' && !usesWeight) {
    if (worst >= Math.max(hi, 8) && ['v-pull', 'dip'].includes(ex.pattern) && last.effort !== 'hard') return out('addweight', fill(n, () => mk(step, lo)), { to: step, r: lo });
    if (last.effort === 'hard') return out('hold', vals.map((v) => mk('', v)), { r: worst });
    const goal = best > worst ? best : worst + 1;
    return out('reps', vals.map((v) => mk('', Math.max(v, Math.min(goal, v + 2)))), { r: goal, level: best > worst });
  }

  // the top of the range on every set
  if (done && worst >= hi) {
    const provedIt = prev && prev.top === last.top && Math.min(...prev.vals) >= hi;
    if (last.effort === 'hard' && !provedIt) return out('own', fill(n, () => mk(weightOut, hi)), { r: hi });
    // does the next weight actually fit? (a 5 lb jump is a lot on a 20 lb dumbbell)
    const fits = measure === 'assist' || measure === 'body' || epley(w, worst) >= epley(up(), lo) * (last.effort === 'easy' ? 0.9 : 0.95) || worst >= hi + 3;
    if (!fits) return out('stretch', vals.map((v) => mk(weightOut, v + 1)), { to: up(), r: worst + 1 });
    const twice = last.effort === 'easy' && measure === 'reps' && epley(w, worst) >= epley(up(2), lo) * 0.93;
    const nw = up(twice ? 2 : 1);
    return out('up', fill(n, () => mk(nw, lo)), { to: nw, r: lo, twice });
  }

  // came up short
  const missed = vals.filter((v) => v < lo).length;
  if (missed >= Math.ceil(n / 2)) {
    const again = prev && prev.top <= last.top && Math.min(...prev.vals) < lo;
    if (again && w > step && measure !== 'assist') {
      const bw = down(w, 0.92, step, unit);
      return out('drop', fill(n, () => mk(bw, Math.round((lo + hi) / 2))), { to: bw, r: Math.round((lo + hi) / 2) });
    }
    return out('miss', fill(n, () => mk(weightOut, lo)), { r: lo });
  }

  // three sessions at the same weight and nothing to show for it
  const three = solid.slice(0, 3).map((h) => readSession(h, timed));
  if (three.length === 3 && three.every((s) => s.top === last.top) && last.avg <= three[2].avg && three[1].avg <= three[2].avg && w > step && measure !== 'assist') {
    const bw = down(w, 0.9, step, unit);
    return out('reset', fill(n, () => mk(bw, hi)), { to: bw, r: hi });
  }

  // one more rep
  if (last.effort === 'hard') {
    const i = vals.indexOf(worst);
    return out('reps', vals.map((v, j) => mk(weightOut, j === i ? Math.min(hi, v + 1) : v)), { r: worst + 1, one: true });
  }
  const goal = best > worst ? Math.min(hi, best) : Math.min(hi, worst + (last.effort === 'easy' ? 2 : 1));
  return out('reps', vals.map((v) => mk(weightOut, Math.max(Math.min(v, hi), Math.min(goal, v + 2)))), { r: goal, level: best > worst });
}

// Hit it? 'beat' | 'hit' | 'under' | null (against one target set)
export function versusTarget(ex, set, target) {
  if (!target) return null;
  const assist = measureOf(ex) === 'assist';
  const w = Number(set.weight) || 0;
  const tw = Number(target.weight) || 0;
  const v = isTimed(ex) ? secsOf(set) : Number(set.reps) || 0;
  const tv = Number(target.secs ?? target.reps) || 0;
  const heavier = assist ? w < tw : w > tw;
  const lighter = assist ? w > tw : w < tw;
  if (heavier && v >= Math.min(tv, 5)) return 'beat';
  if (!lighter && v > tv) return 'beat';
  if (!lighter && v >= tv) return 'hit';
  return 'under';
}

// Everything for a day: { [exerciseIndex]: target }, and whether it's time to go lighter
export function planDay({ exercises, historyOf, metaOf, unit, now = new Date(), light = false }) {
  return (exercises || []).map((ex) => targetFor({ ex: metaOf(ex.id), plan: ex, history: historyOf(ex.id), unit, now, light }));
}
// Lots of lifts stuck, or two brutal sessions running: he'll suggest a lighter one (at most every 4 weeks)
export function wantsLight(targets, workouts, now = new Date()) {
  const recent = (workouts || []).slice(0, 40);
  if (recent.some((w) => w.light && daysBetween(w.date, now) < 28)) return null;
  const days = new Set(recent.filter((w) => daysBetween(w.date, now) <= 28).map((w) => String(w.date).slice(0, 10))).size;
  if (days < 8) return null; // not enough training behind you to need one
  const stuck = targets.filter((t) => ['reset', 'drop'].includes(t.kind)).length;
  if (stuck >= 3) return 'stuck';
  const brutal = recent.slice(0, 3).filter((w) => {
    const rated = (w.exercises || []).filter((e) => e.effort);
    return rated.length >= 3 && rated.filter((e) => e.effort === 'hard').length / rated.length >= 0.6;
  }).length;
  return brutal >= 3 ? 'tired' : null;
}

// "190 × 8", "8, 8, 7", "1:00": the target in the fewest characters
export function targetText(ex, t) {
  if (!t || !t.sets?.length) return '';
  const first = t.sets[0];
  const same = (k) => t.sets.every((s) => s[k] === first[k]);
  const timed = isTimed(ex);
  const clock = (n) => (n >= 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : `${n}s`);
  const top = Math.max(0, ...t.sets.map((s) => Number(s.weight) || 0));
  const heavy = t.sets.find((s) => (Number(s.weight) || 0) === top) || first;
  const v = timed ? clock(heavy.secs) : same('reps') ? first.reps : same('weight') && t.sets.length <= 4 ? t.sets.map((s) => s.reps).join(', ') : heavy.reps;
  if (!top) return timed ? v : `${v} reps`;
  const sign = measureOf(ex) === 'body' ? '+' : measureOf(ex) === 'assist' ? '−' : '';
  return `${sign}${top} × ${v}`;
}
// ▲ more weight, + more reps, = same, ▼ lighter on purpose
export const targetTrend = (t) => ({ up: 'up', addweight: 'up', reps: 'more', time: 'more', stretch: 'more', own: 'same', hold: 'same', miss: 'same', light: 'down', drop: 'down', reset: 'down', return: 'down', new: 'new' })[t?.kind] || 'same';
