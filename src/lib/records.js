// ============================================================================
// PERSONAL RECORDS
// Four kinds, so a PR always means something:
//   weight  the heaviest you've ever done it
//   max     your best estimated 1-rep max, from sets of 12 reps or fewer
//           (past that the maths is a guess, so 135×30 can't "beat" 225×5)
//   reps    more reps than ever at that weight. For bodyweight lifts it's a
//           full PR; for the rest it's a rep best (celebrated, not scored)
//   time    the longest you've held it
// The first time you do a lift sets the bar; it isn't a PR.
// ============================================================================
import { measureOf, bodyShare, isPower } from './exerciseData.js';
import { isWorking } from './rules.js';

export const MAX_REPS_FOR_1RM = 12;
const num = (v, hi = 99999) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(0, n)) : 0;
};
const weightOf = (s) => num(s?.weight, 2500);
const repsOf = (s) => num(s?.reps, 200);
// Holds from before seconds were a thing were typed in as reps
export const secsOf = (s) => (s?.secs !== undefined && s.secs !== '' ? num(s.secs, 7200) : num(s?.reps, 7200));

// Epley. Reps past 12 don't add anything.
export const est1RM = (weight, reps) => {
  const w = num(weight, 2500);
  const r = Math.min(MAX_REPS_FOR_1RM, num(reps, 200));
  if (w <= 0 || r <= 0) return 0;
  return r === 1 ? w : w * (1 + r / 30);
};

// What a set moved. Your own bodyweight counts for bodyweight lifts, once you've weighed in.
export function setVolume(ex, s, bw = 0) {
  const m = measureOf(ex);
  if (m === 'time' || m === 'carry') return 0;
  const w = weightOf(s);
  const r = repsOf(s);
  if (m === 'body') return (num(bw) * bodyShare(ex) + w) * r;
  if (m === 'assist') return Math.max(0, num(bw) * bodyShare(ex) - w) * r;
  return w * r;
}

// ---------------------------------------------------------------- your bests
const fresh = (measure, date) => ({ measure, best1RM: 0, raw1RM: 0, bestWeight: 0, leastHelp: null, bestSecs: 0, bestReps: 0, bestVolume: 0, tops: [], sessions: 0, date, maxDate: date });
// tops: the most reps ever done at each weight
const addTop = (cur, w, r) => {
  const t = cur.tops.find((x) => x[0] === w);
  if (t) t[1] = Math.max(t[1], r);
  else cur.tops.push([w, r]);
};
export function addSetToBest(cur, s, date) {
  const m = cur.measure;
  const w = weightOf(s);
  if (m === 'time' || m === 'carry') {
    const secs = secsOf(s);
    if (secs > cur.bestSecs) cur.bestSecs = secs;
    if (w > cur.bestWeight) cur.bestWeight = w;
    addTop(cur, w, secs);
    return cur;
  }
  const r = repsOf(s);
  if (r <= 0) return cur;
  if (m === 'reps') {
    const e = est1RM(w, r);
    if (e > cur.raw1RM) {
      cur.raw1RM = e;
      cur.best1RM = Math.round(e);
      cur.maxDate = date;
    }
  }
  if (m === 'assist') cur.leastHelp = cur.leastHelp === null ? w : Math.min(cur.leastHelp, w);
  if (w > cur.bestWeight) cur.bestWeight = w;
  if (r > cur.bestReps) cur.bestReps = r;
  if (w * r > cur.bestVolume) cur.bestVolume = Math.round(w * r);
  addTop(cur, w, r);
  return cur;
}
// { [exerciseId]: best }, from saved workouts. metaOf(id) → the lift.
export function bestsOf(workouts, metaOf) {
  const map = {};
  [...(workouts || [])]
    .sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0))
    .forEach((w) =>
      (w.exercises || []).forEach((ex) => {
        const done = (ex.sets || []).filter(isWorking);
        if (!done.length) return;
        const cur = (map[ex.id] = map[ex.id] || fresh(measureOf(metaOf(ex.id)), w.date));
        cur.sessions++;
        cur.date = w.date;
        done.forEach((s) => addSetToBest(cur, s, w.date));
      })
    );
  return map;
}

// ---------------------------------------------------------------- is this set a PR?
const KIND_RANK = { weight: 4, max: 3, time: 3, reps: 2 };
const topAt = (best, w, assist) => {
  let r = 0;
  for (const [tw, tr] of best.tops) if (assist ? tw <= w : tw >= w) r = Math.max(r, tr);
  return r;
};
// The best thing about a set against your record before it: { kind, scored, gain } or null
export function prOfSet(ex, s, best) {
  if (ex?.prepOnly || (isPower(ex) && !(weightOf(s) > 0))) return null; // nobody sets a record on a stretch, and doing more jumps isn't jumping higher
  if (!best || !best.tops.length) return null; // first time: this is the bar to beat
  const m = measureOf(ex);
  const w = weightOf(s);
  if (m === 'time' || m === 'carry') {
    const secs = secsOf(s);
    if (secs <= 0) return null;
    if (m === 'carry' && w > best.bestWeight && best.bestWeight > 0) return { kind: 'weight', scored: true, gain: w - best.bestWeight };
    const prev = m === 'carry' ? topAt(best, w) : best.bestSecs;
    if (prev > 0 && secs > prev) return { kind: 'time', scored: m === 'time' || w >= best.bestWeight, gain: secs - prev };
    return null;
  }
  const r = repsOf(s);
  if (r <= 0) return null;
  if (m === 'assist') {
    if (best.leastHelp !== null && w < best.leastHelp && r >= 3) return { kind: 'weight', scored: true, gain: best.leastHelp - w };
    const prev = topAt(best, w, true);
    return prev > 0 && r > prev ? { kind: 'reps', scored: true, gain: r - prev } : null;
  }
  if (m === 'body') {
    if (w > best.bestWeight) return { kind: 'weight', scored: true, gain: w - best.bestWeight };
    const prev = topAt(best, w);
    return prev > 0 && r > prev ? { kind: 'reps', scored: w >= best.bestWeight || w === 0, gain: r - prev } : null;
  }
  if (w <= 0) return null;
  if (w > best.bestWeight && best.bestWeight > 0) return { kind: 'weight', scored: true, gain: w - best.bestWeight };
  const e = est1RM(w, r);
  if (r <= MAX_REPS_FOR_1RM && best.raw1RM > 0 && e > best.raw1RM + 0.01) return { kind: 'max', scored: true, gain: Math.round(e - best.raw1RM) };
  const prev = topAt(best, w);
  if (prev > 0 && r > prev && w >= best.bestWeight * 0.5) return { kind: 'reps', scored: false, gain: r - prev };
  return null;
}

// The one PR a lift earned in a workout (its best set wins): what gets saved with the workout
export function prOfLift(ex, sets, best) {
  let top = null;
  for (const s of (sets || []).filter(isWorking)) {
    const p = prOfSet(ex, s, best);
    if (!p) continue;
    const rank = KIND_RANK[p.kind] + (p.scored ? 10 : 0);
    if (!top || rank > top.rank || (rank === top.rank && p.gain > top.gain)) top = { ...p, rank, set: s };
  }
  if (!top) return null;
  const { rank, set, ...p } = top;
  const m = measureOf(ex);
  return {
    ...p,
    measure: m,
    weight: weightOf(set),
    ...(m === 'time' || m === 'carry' ? { secs: secsOf(set) } : { reps: repsOf(set) }),
  };
}

// ---------------------------------------------------------------- words
export const fmtSecs = (s) => {
  const n = Math.max(0, Math.round(Number(s) || 0));
  return n >= 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : `${n}s`;
};
export const fmtW = (w) => {
  const n = Number(w) || 0;
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
};
// "225 × 5", "12 reps", "+25 × 8", "1:05", "70 for 40s"
export function setText(ex, s, unit = '') {
  const m = measureOf(ex);
  const w = weightOf(s);
  const u = unit ? ` ${unit}` : '';
  if (m === 'time') return fmtSecs(secsOf(s));
  if (m === 'carry') return w ? `${fmtW(w)}${u} · ${fmtSecs(secsOf(s))}` : fmtSecs(secsOf(s));
  if (m === 'body') return w ? `+${fmtW(w)}${u} × ${repsOf(s)}` : `${repsOf(s)} reps`;
  if (m === 'assist') return w ? `−${fmtW(w)}${u} × ${repsOf(s)}` : `${repsOf(s)} reps`;
  return w ? `${fmtW(w)}${u} × ${repsOf(s)}` : `${repsOf(s)} reps`;
}
export const PR_LABEL = { weight: 'Weight PR', max: 'Max PR', reps: 'Rep PR', time: 'Time PR' };
export const prLabel = (p) => (p?.kind === 'reps' && p.scored === false ? 'Rep best' : PR_LABEL[p?.kind] || 'PR');
// Big number + small label for a saved PR (older PRs only know their estimated max)
export function prFigure(p, unit) {
  if (!p) return { big: '', small: '' };
  if (!p.kind) return { big: String(p.best1RM || ''), small: `${unit} est. max` };
  if (p.kind === 'time') return { big: fmtSecs(p.secs), small: p.weight ? `with ${fmtW(p.weight)} ${unit}` : 'held' };
  if (p.kind === 'reps') return { big: `${p.reps}`, small: p.weight ? `reps at ${fmtW(p.weight)}` : 'reps' };
  if (p.kind === 'max') return { big: String(p.best1RM), small: `${unit} est. max` };
  if (p.measure === 'assist') return { big: `−${fmtW(p.weight)}`, small: `${unit} of help` };
  return { big: `${p.measure === 'body' ? '+' : ''}${fmtW(p.weight)}`, small: p.secs ? `${unit} · ${fmtSecs(p.secs)}` : `${unit} × ${p.reps}` };
}
// The scored PRs of a workout (older workouts: all of them)
export const scoredPRs = (prs) => (Array.isArray(prs) ? prs.filter((p) => p.scored !== false) : []);
