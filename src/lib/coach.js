// ============================================================================
// THE COACH'S BRAIN: what to lift today. Before every workout he puts together
//
//   1. what he told you to do last time
//   2. what you really did (every set: its own weight, its own reps)
//   3. your history with this lift: how you like to do it, how big your jumps
//      are, whether it's moving
//
// and works it out from there:
//   · earn reps first, inside the lift's own rep range ("8-10")
//   · your sets fade the way yours fade: 10, 8, 7 becomes 10, 9, 8
//   · climbing sets stay climbing sets (135, 155, 175), and the climb moves up
//   · you went past him, or under: your numbers are the ones that count
//   · stuck, or back after a break: a lighter run at it
// He only plans. Once you start, what you lift is up to you.
// Plain functions, no wording (Marcus's lines are in coachLines.js).
// ============================================================================
import { measureOf, isPower, isTimed } from './exerciseData.js';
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

const avgOf = (l) => l.reduce((a, v) => a + v, 0) / Math.max(1, l.length);
const each = (l) => (l.every((v) => v === l[0]) ? l[0] : l.join(', ')); // 8, or "10, 9, 8"
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// What a session was: every set, its working weight and the reps at it, and the shape of the whole thing
//   straight  one weight (a lighter feeler set in front doesn't change that)
//   climb     heavier as it goes, on purpose          drop  the heavy one first, then lighter
//   mixed     anything else
export function readSession(sess, timed) {
  const sets = honest(sess.sets);
  const val = timed ? secsOf : R;
  const all = sets.map((s) => ({ w: W(s), v: val(s) }));
  const top = Math.max(0, ...all.map((s) => s.w));
  const vals = all.filter((s) => s.w === top).map((s) => s.v);
  const rises = all.every((s, i) => !i || s.w >= all[i - 1].w);
  const falls = all.every((s, i) => !i || s.w <= all[i - 1].w);
  const straight = vals.length >= Math.max(1, all.length * 0.6);
  return {
    date: sess.date,
    effort: sess.effort || null,
    top,
    vals,
    all,
    straight,
    shape: straight ? 'straight' : rises ? 'climb' : falls ? 'drop' : 'mixed',
    avg: avgOf(vals), // per set, so a day with extra sets compares fairly
    n: all.length,
    // how strong you were that day: the best two sets, so one bad one doesn't hide it
    power: top > 0 ? avgOf(all.map((s) => epley(s.w, s.v)).sort((x, y) => y - x).slice(0, 2)) : 0,
    asked: readAsked(sess.asked, timed),
  };
}
// What he'd told you to do that day
function readAsked(asked, timed) {
  const sets = (asked?.sets || []).map((s) => ({ w: W(s), v: timed ? Number(s.secs) || 0 : R(s) }));
  if (!sets.length) return null;
  const top = Math.max(0, ...sets.map((s) => s.w));
  return { kind: asked.kind || null, top, v: Math.max(...sets.filter((s) => s.w === top).map((s) => s.v)), sets };
}

// Did you do it his way? 'over' (heavier than he said), 'under' (lighter), or 'same'
const followed = (s, assist) => (!s.asked || !(s.asked.top > 0) || s.top === s.asked.top ? 'same' : s.top > s.asked.top !== assist ? 'over' : 'under');

// How big a jump is on THIS lift, from how you've really been loading it: a machine whose stack goes up in 15s,
// little plates, or somebody who always goes up by 10
function yourStep(ex, sessions, step, unit) {
  const small = unit === 'kg' ? 1.25 : 2.5;
  const loads = [...new Set(sessions.flatMap((s) => s.all.map((x) => x.w)).filter((w) => w > 0))].sort((a, b) => a - b);
  const gaps = loads.slice(1).map((w, i) => Math.round((w - loads[i]) * 100) / 100).filter((g) => g >= small);
  const pin = Math.min(...gaps, Infinity);
  if (/machine|cable/i.test(ex?.equipment || '') && loads.length >= 3 && pin >= step * 1.5 && pin <= step * 3) return pin;
  const ups = [];
  for (let i = 0; i + 1 < sessions.length && ups.length < 5; i++) {
    const d = Math.round((sessions[i].top - sessions[i + 1].top) * 100) / 100;
    if (d > 0) ups.push({ d, held: avgOf(sessions[i].vals) });
  }
  if (ups.length < 2) return step;
  const mid = ups.map((u) => u.d).sort((a, b) => a - b)[Math.floor((ups.length - 1) / 2)];
  if (mid < step) return Math.max(small, mid);
  return mid > step && ups.every((u) => u.held >= 5) ? Math.min(mid, step * 2) : step;
}

// history: newest first, [{ date, sets, effort, light, asked }]. plan: { targetSets, targetReps }
// → { kind, sets: [{ weight, reps | secs }], last, change, why: {...numbers for the words} }
export function targetFor({ ex, plan, history = [], unit = 'lbs', now = new Date(), light = false }) {
  const measure = measureOf(ex);
  const timed = isTimed(ex);
  const assist = measure === 'assist';
  const planned = clamp(Number(plan?.targetSets) || 3, 1, 20);
  const range = parseRange(plan?.targetReps) || (timed ? { lo: 30, hi: 60 } : { lo: 8, hi: 12 });
  let { lo, hi } = range;
  const key = timed ? 'secs' : 'reps';
  const mk = (weight, v) => ({ weight: weight === '' || weight === null ? '' : weight, [key]: v });

  // a stretch, a drill, a run: the plan is the plan. He's got nothing to say about it
  // (nor about jumps and sprints: how good each one is matters, not one more)
  if (ex?.prepOnly || (isPower(ex) && !history.some((h) => (h.sets || []).some((s) => Number(s.weight) > 0)))) return { kind: 'plain', sets: fill(planned, () => mk('', lo)), last: null, why: { lo, hi, timed, measure } };

  const solid = history.filter((h) => !h.light);
  const base = solid[0] || history[0];
  if (!base) return { kind: 'new', sets: fill(planned, () => mk('', lo)), last: null, why: { lo, hi, timed, measure } };

  const past = (solid.length ? solid : history).slice(0, 12).map((h) => readSession(h, timed));
  const last = past[0];
  const prev = solid[1] ? past[1] : null;
  const gap = daysBetween(history[0].date, now);
  const usesWeight = measure === 'reps' || measure === 'carry' || assist || (measure === 'body' && last.top > 0);
  const step = usesWeight ? yourStep(ex, past, stepFor(ex, unit), unit) : stepFor(ex, unit);
  const w = usesWeight ? snap(last.top, unit) : 0;
  const weightOut = usesWeight ? w : '';
  const went = usesWeight ? followed(last, assist) : 'same';
  const often = (k) => past.slice(0, 3).filter((s) => followed(s, assist) === k).length >= 2;
  // an extra set you did both of the last two times is part of how you do this lift (cutting it short once isn't)
  const extra = prev && last.n > planned && prev.n > planned ? Math.min(last.n, prev.n, planned + 2) : 0;
  const n = extra || planned;

  // You always land well under (or over) the plan's reps, with weight that's holding or climbing? Then that's your range.
  let own = null;
  if (usesWeight && !timed && !assist && past.length >= 3) {
    const three = past.slice(0, 3);
    const least = Math.min(...three.map((s) => s.avg));
    const lows = three.every((s) => s.avg <= lo - 1 && s.effort !== 'hard') && least <= lo - 1.5 && three[0].top >= three[1].top && three[1].top >= three[2].top && three[0].power >= three[2].power * 0.99;
    if (lows) own = { lo: Math.max(1, Math.round(least)), hi: Math.max(1, Math.round(least)) + 2 };
    if (own) ({ lo, hi } = own);
  }

  const since = past.length >= 5 && usesWeight && !assist ? { up: Math.round((last.top - past[past.length - 1].top) * 10) / 10, date: past[past.length - 1].date } : null;
  const out = (kind, sets, why = {}) => ({
    kind,
    sets,
    last: { date: base.date, sets: honest(base.sets), effort: last.effort },
    why: {
      lo, hi, timed, measure, step, w, vals: last.vals, all: last.all, shape: last.shape, gap, n, effort: last.effort, own: Boolean(own), extra: Boolean(extra),
      ...(last.asked ? { said: { w: last.asked.top, v: last.asked.v }, went } : {}),
      ...(since && since.up >= step * 2 ? { since } : {}),
      ...why,
    },
  });
  const up = (k = 1) => (assist ? Math.max(0, w - step * k) : snap(w + step * k, unit));

  // a lighter week: less of everything, on purpose
  if (light) {
    const lw = usesWeight && !assist ? down(w, 0.85, step, unit) : weightOut;
    return out('light', fill(Math.max(2, planned - 1), () => mk(lw, timed ? Math.max(10, Math.round(lo * 0.75)) : lo)), { to: lw });
  }
  // been a while
  if (gap >= 14 && usesWeight && w > step && !assist) {
    const k = gap >= 35 ? 0.8 : gap >= 21 ? 0.85 : 0.9;
    const bw = down(w, k, step, unit);
    if (!last.straight && !timed && last.n > 1) return out('return', shapeOf(last, n).map((s) => mk(s.w ? down(s.w, k, 0, unit) : '', s.v)), { to: bw });
    return out('return', fill(planned, () => mk(bw, lo)), { to: bw });
  }

  const vals = fill(n, (i) => last.vals[i] ?? Math.min(...last.vals));
  const done = last.vals.length >= Math.min(n, 2) || last.vals.length >= last.n;
  const worst = Math.min(...vals);
  const best = Math.max(...vals);
  const hard = last.effort === 'hard';
  const easy = last.effort === 'easy';

  // ---- different weights per set: that's how you do this lift. Keep the shape and move the heavy end of it.
  if (usesWeight && !last.straight && !timed) {
    const topV = Math.max(...last.vals);
    // the reps you started with at this top weight: two more than that has earned the next one
    let from = topV;
    for (const s of past) {
      if (s.top !== last.top || s.straight) break;
      from = Math.min(from, Math.max(...s.vals));
    }
    const ready = !hard && (topV >= hi || topV >= from + 2 || (easy && topV >= Math.min(lo, 5)));
    const sets = shapeOf(last, n);
    const feeler = (s) => !assist && s.w <= last.top * 0.55; // the light ones in front don't need to grow
    if (ready) {
      const back = topV >= hi ? lo : from;
      return out('up', sets.map((s) => (feeler(s) ? mk(s.w || '', s.v) : mk(assist ? Math.max(0, snap(s.w - step, unit)) : snap(s.w + step, unit), s.w === last.top ? back : s.v))), { to: up(), r: back, climb: true });
    }
    if (hard) return out('own', sets.map((s) => mk(s.w || '', s.v)), { r: topV, climb: true });
    let given = false;
    const next = sets.map((s) => {
      if (s.w !== last.top || given || s.v >= hi) return mk(s.w || '', s.v);
      given = true;
      return mk(s.w, s.v + 1);
    });
    return out('reps', next, { to: w, r: Math.min(hi, topV + 1), climb: true });
  }

  // ---- holds and carries: more time first, then more weight
  if (timed) {
    if (worst >= hi && !hard) {
      if (measure === 'carry' && w > 0) return out('up', fill(n, () => mk(up(), lo)), { to: up(), r: lo });
      const t = worst + (worst >= 60 ? 10 : 5);
      return out('time', fill(n, () => mk(weightOut, t)), { r: t, more: t - worst });
    }
    if (hard || worst < lo) return out('hold', fill(n, () => mk(weightOut, Math.max(lo, worst))), { r: Math.max(lo, worst) });
    const t = Math.min(hi, worst + 5);
    return out('time', vals.map((v) => mk(weightOut, Math.max(t, Math.min(hi, v)))), { r: t, more: t - worst });
  }

  // a little more than last time, on the sets that have room for it, fading the way yours fade
  const more = (add = easy ? 2 : 1, cap = hi) => {
    if (hard) {
      const i = vals.lastIndexOf(worst);
      return vals.map((v, j) => (j === i ? Math.min(Math.max(cap, v), v + 1) : v));
    }
    const room = vals.some((v) => v < cap);
    return vals.map((v) => (room ? Math.max(v, Math.min(cap, v + add)) : v + 1));
  };
  const fades = best > worst;

  // ---- just your bodyweight: reps, then (for pull-ups and dips) something hanging off you
  if (measure === 'body' && !usesWeight) {
    if (worst >= Math.max(hi, 8) && ['v-pull', 'dip'].includes(ex.pattern) && !hard) return out('addweight', fill(n, () => mk(step, lo)), { to: step, r: lo });
    if (hard) return out('hold', vals.map((v) => mk('', v)), { r: worst });
    const next = vals.map((v) => v + 1);
    return out('reps', next.map((v) => mk('', v)), { r: each(next), level: fades });
  }

  // ---- you went your own way last time. What you did is what counts.
  const reach = (load, v) => (assist ? v : Math.floor(30 * ((load > 0 ? epley(w, v) / load : 1) - 1) + 1e-6)); // reps to expect with another weight
  if (went === 'over' && worst < hi) {
    // too far: more than a couple of reps short, so meet in the middle (unless heavy is simply how you like it)
    if (!assist && best < lo - 1 && !often('over')) {
      const fit = Math.floor(epley(w, best) / (1 + lo / 30) / 2.5) * 2.5;
      const mid = snap(clamp(fit, last.asked.top, w - step), unit);
      if (mid < w) return out('meet', fill(n, () => mk(mid, lo)), { to: mid, r: lo });
    }
    const next = vals.map((v) => (hard ? v : v + (v < lo ? Math.min(2, lo - v) : v < hi ? 1 : 0)));
    return out('past', next.map((v) => mk(weightOut, v)), { r: each(next) });
  }
  if (went === 'under' && !assist && !hard) {
    // lighter, but the reps say the heavier one is there
    const ask = last.asked.top;
    if (reach(ask, worst) >= lo && !often('under')) return out('back', fill(n, (i) => mk(ask, clamp(reach(ask, vals[i]) - 1, lo, hi))), { to: ask, r: lo });
  }

  // ---- the top of the range: on every set, or clear past it on the first ones with the last just behind
  const carried = !hard && done && vals.length >= 3 && avgOf(vals) >= hi && worst >= Math.max(lo, hi - 1) && best > hi;
  if (done && (worst >= hi || carried)) {
    const provedIt = prev && prev.top === last.top && Math.min(...prev.vals) >= hi;
    if (hard && !provedIt) return out('own', fill(n, () => mk(weightOut, hi)), { r: hi });
    // told to go up twice and stayed both times: fine, more reps with this one
    const stays = prev && [last, prev].every((s) => s.asked && ['up', 'back'].includes(s.asked.kind) && followed(s, assist) === 'under') && last.top === prev.top;
    if (stays) return out('stay', vals.map((v) => mk(weightOut, v + 1)), { r: each(vals.map((v) => v + 1)) });
    // does the next weight actually fit? (a 5 lb jump is a lot on a 20 lb dumbbell)
    const moving = past.length >= 3 && last.power > past[1].power * 1.01 && past[1].power > past[2].power * 1.01;
    const need = easy ? 0.9 : moving ? 0.93 : 0.95;
    const fits = assist || measure === 'body' || epley(w, carried ? avgOf(vals) : worst) >= epley(up(), lo) * need || worst >= hi + 3;
    if (!fits) return out('stretch', vals.map((v) => mk(weightOut, v + 1)), { to: up(), r: each(vals.map((v) => v + 1)) });
    const twice = easy && measure === 'reps' && epley(w, worst) >= epley(up(2), lo) * 0.93;
    const nw = up(twice ? 2 : 1);
    // the first sets can carry a little more than the bottom of the range if yours usually do
    const at = vals.map((v) => (fades && !assist && measure === 'reps' ? clamp(reach(nw, v) - 1, lo, hi) : lo));
    return out('up', at.map((v) => mk(nw, v)), { to: nw, r: Math.min(...at), twice });
  }

  // ---- came up short
  const missed = vals.filter((v) => v < lo).length;
  if (missed >= Math.ceil(n / 2)) {
    const again = prev && prev.top <= last.top && Math.min(...prev.vals) < lo && avgOf(prev.vals.slice(0, n)) < lo;
    const way = best <= lo * 0.65; // nowhere near: no point in a rematch
    if ((again || way) && w > step && !assist) {
      const mid = Math.round((lo + hi) / 2);
      const bw = way ? Math.min(down(w, 0.92, step, unit), Math.floor(epley(w, best) / (1 + lo / 30) / 2.5) * 2.5) : down(w, 0.92, step, unit);
      return out('drop', fill(n, () => mk(bw, way ? lo : mid)), { to: bw, r: way ? lo : mid, way });
    }
    const next = vals.map((v) => (v >= lo ? v : Math.min(lo, v + 2)));
    return out('miss', next.map((v) => mk(weightOut, v)), { r: each(next) });
  }

  // ---- not moving: three times at the same weight for nothing, or four sessions no stronger than the first
  const flat3 = past.length >= 3 && past.slice(0, 3).every((s) => s.top === last.top) && last.avg <= past[2].avg && past[1].avg <= past[2].avg;
  const flat4 = past.length >= 5 && past.slice(0, 4).every((s) => s.straight && s.power <= past[4].power * 1.005) && daysBetween(past[4].date, last.date) >= 14;
  if ((flat3 || flat4) && w > step && !assist) {
    const bw = down(w, 0.9, step, unit);
    return out('reset', fill(n, () => mk(bw, hi)), { to: bw, r: hi, sessions: flat3 ? 3 : 4 });
  }

  // ---- a rep or two more
  const next = more();
  return out('reps', next.map((v) => mk(weightOut, v)), { r: hard ? worst + 1 : each(next), one: hard, level: fades });
}
// Last time's sets, as many as today needs (the heavy ones are the ones that stay)
function shapeOf(last, n) {
  const a = last.all;
  if (a.length === n) return a;
  if (a.length > n) return last.shape === 'climb' ? a.slice(-n) : a.slice(0, n);
  return [...a, ...fill(n - a.length, () => a[a.length - 1])];
}
// What gets saved with the workout, so next time he knows what he'd said
export const askedOf = (t) => (t?.last && t.sets?.length ? { kind: t.kind, sets: t.sets.map((s) => ({ weight: s.weight ?? '', ...(s.secs !== undefined ? { secs: s.secs } : { reps: s.reps ?? '' }) })) } : null);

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
export const targetTrend = (t) => ({ up: 'up', addweight: 'up', back: 'up', reps: 'more', past: 'more', stay: 'more', time: 'more', stretch: 'more', own: 'same', hold: 'same', miss: 'same', meet: 'down', light: 'down', drop: 'down', reset: 'down', return: 'down', new: 'new' })[t?.kind] || 'same';
