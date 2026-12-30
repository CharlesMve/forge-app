// ============================================================================
// DAY IDENTITY, MASTERY & LIFT STATS for the Workouts tab
// ============================================================================
import { normalizeMuscle } from './muscles.js';
import { creditsOf, measureOf } from './exerciseData.js';
import { est1RM, secsOf, setVolume, addSetToBest, prOfLift } from './records.js';
import { listSecs } from './prep.js';
import { countsFull } from './rules.js';

export const DAY_COLORS = ['#3B82F6', '#8B5CF6', '#EC4899', '#F97316', '#10B981', '#06B6D4', '#EAB308', '#EF4444'];
export const DAY_EMOJIS = ['💪', '💥', '🧲', '🦵', '⚡', '🔥', '🏋️', '🦍', '🚀', '🎯', '🗿', '🐉', '🌋', '🧠', '🥷', '👑'];

const UPPER = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms'];
const PUSH = ['Chest', 'Shoulders', 'Triceps'];
const PULL = ['Back', 'Biceps', 'Forearms'];
const LOWER = ['Quads', 'Hamstrings/Glutes', 'Calves'];

// Sets by what each lift is for: enough to tell a push day from a pull day
const dayMains = (routine, getExerciseMeta) => {
  const out = {};
  (routine.exercises || []).forEach((ex) => {
    const m = normalizeMuscle(getExerciseMeta(ex.id).muscle);
    out[m] = (out[m] || 0) + (Number(ex.targetSets) || 3);
  });
  return out;
};

// Sets each muscle gets out of a day, helpers counted as half
export const dayMuscles = (routine, getExerciseMeta) => {
  const out = {};
  (routine.exercises || []).forEach((ex) =>
    Object.entries(creditsOf(getExerciseMeta(ex.id))).forEach(([m, k]) => (out[m] = (out[m] || 0) + (Number(ex.targetSets) || 3) * k))
  );
  return out;
};

// Real gym time runs over the maths: walking over, waiting for a bench, loading the bar, a chat. The more lifts
// there are the more of that there is: 15% on a short day, about 26% on a long one.
export const realTime = (sec, lifts) => sec * (1.15 + 0.11 * Math.max(0, Math.min(1, (lifts - 2) / 5)));

// How long a day takes: work + rest for every set, plus warm-up and cool-down, in real gym time
export const estimateMinutes = (routine) => {
  let sec = 0;
  (routine.exercises || []).forEach((ex) => {
    const sets = Number(ex.targetSets) || 3;
    sec += sets * 45 + Math.max(0, sets - 1) * (Number(ex.restSec) || 90) + 60;
  });
  sec = realTime(sec, (routine.exercises || []).length);
  sec += listSecs(routine.warmup) + listSecs(routine.cooldown);
  return Math.max(5, Math.round(sec / 60 / 5) * 5);
};

export const dayType = (muscles) => {
  const total = Object.values(muscles).reduce((a, b) => a + b, 0);
  if (!total) return { label: 'Empty day', emoji: '✨' };
  const share = (list) => list.reduce((a, m) => a + (muscles[m] || 0), 0) / total;
  const lower = share(LOWER);
  const upper = share(UPPER);
  if (lower >= 0.7) return { label: 'Legs', emoji: '🦵' };
  if (upper >= 0.7) {
    if (share(PUSH) / upper >= 0.7) return { label: 'Push', emoji: '💥' };
    if (share(PULL) / upper >= 0.7) return { label: 'Pull', emoji: '🧲' };
    return { label: 'Upper body', emoji: '💪' };
  }
  return { label: 'Full body', emoji: '⚡' };
};

// Each day in a split gets its own colour. Colours follow the day's id (not its
// position), so reordering a split never repaints it.
export const splitColors = (routines) => {
  const ids = routines.map((r) => r.id).sort();
  const map = {};
  routines.forEach((r) => {
    map[r.id] = r.color || DAY_COLORS[ids.indexOf(r.id) % DAY_COLORS.length];
  });
  return map;
};

export const dayIdentity = (routine, getExerciseMeta, color) => {
  const mains = dayMains(routine, getExerciseMeta);
  const type = dayType(mains);
  const totalSets = Object.values(mains).reduce((a, b) => a + b, 0);
  return {
    color,
    emoji: routine.emoji || type.emoji,
    typeLabel: type.label,
    muscles: dayMuscles(routine, getExerciseMeta),
    totalSets,
    estMin: estimateMinutes(routine),
  };
};

// (pay: the Plates a day pays when it gets there, once)
export const MASTERY = [
  { min: 0, name: 'Rookie', pay: 0 },
  { min: 3, name: 'Regular', pay: 10 },
  { min: 8, name: 'Grinder', pay: 20 },
  { min: 15, name: 'Veteran', pay: 35 },
  { min: 25, name: 'Master', pay: 60 },
  { min: 40, name: 'Legend', pay: 100 },
];
// how many times you've done each day (the ones that count)
export const timesDone = (workouts) => {
  const c = {};
  (workouts || []).forEach((w) => {
    if (w.routineId && countsFull(w)) c[w.routineId] = (c[w.routineId] || 0) + 1;
  });
  return c;
};
export const masteryOf = (count) => {
  let lvl = 0;
  MASTERY.forEach((t, i) => {
    if (count >= t.min) lvl = i;
  });
  const cur = MASTERY[lvl];
  const next = MASTERY[lvl + 1] || null;
  const progress = next ? (count - cur.min) / (next.min - cur.min) : 1;
  return { level: lvl + 1, name: cur.name, min: cur.min, next, progress, toNext: next ? next.min - count : 0 };
};

// ---------- lift collection ----------
export const TIERS = [
  { min: 1, name: 'Bronze', medal: '🥉', cls: 'vexel-tier-bronze' },
  { min: 5, name: 'Silver', medal: '🥈', cls: 'vexel-tier-silver' },
  { min: 10, name: 'Gold', medal: '🥇', cls: 'vexel-tier-gold' },
  { min: 20, name: 'Platinum', medal: '💠', cls: 'vexel-tier-plat' },
  { min: 35, name: 'Diamond', medal: '💎', cls: 'vexel-tier-diamond' },
];
export const tierOf = (sessions) => {
  let idx = -1;
  TIERS.forEach((t, i) => {
    if (sessions >= t.min) idx = i;
  });
  if (idx === -1) return null;
  const next = TIERS[idx + 1] || null;
  return {
    ...TIERS[idx],
    index: idx,
    next,
    progress: next ? (sessions - TIERS[idx].min) / (next.min - TIERS[idx].min) : 1,
    toNext: next ? next.min - sessions : 0,
  };
};

// Everything about each lift you've done: { [id]: { sessions, history, best, volume, last, prs, recent } }
//   history: one point per session (best estimated max; reps or seconds for bodyweight lifts and holds), and `did`: the
//            heaviest set of it
export const liftStats = (workouts, metaOf) => {
  const out = {};
  [...workouts]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .forEach((w) => {
      (w.exercises || []).forEach((ex) => {
        const sets = (ex.sets || []).filter((s) => s.completed && s.type !== 'W');
        if (!sets.length) return;
        const meta = metaOf ? metaOf(ex.id) : { id: ex.id };
        const measure = measureOf(meta);
        const s = (out[ex.id] = out[ex.id] || { id: ex.id, measure, sessions: 0, history: [], best: null, volume: 0, last: null, prs: [], recent: [], rec: null });
        // what the chart follows
        const value = (st) => (measure === 'reps' ? est1RM(st.weight, st.reps) : measure === 'time' || measure === 'carry' ? secsOf(st) : Number(st.reps) || 0);
        let top = null;
        let did = null; // the heaviest one, however many reps
        sets.forEach((st) => {
          s.volume += setVolume(meta, st, w.bw);
          const v = value(st);
          const wt = Number(st.weight) || 0;
          if (!top || (measure === 'body' && wt !== top.weight ? wt > top.weight : v > top.v)) top = { v, weight: wt, reps: Number(st.reps) || 0, secs: secsOf(st) };
          const n = measure === 'carry' ? secsOf(st) : Number(st.reps) || 0;
          if (n > 0 && (!did || wt > did.weight || (wt === did.weight && n > did.n))) did = { weight: wt, reps: Number(st.reps) || 0, secs: secsOf(st), n };
        });
        s.sessions += 1;
        s.last = w.date;
        s.recent.unshift({ date: w.date, name: w.name, sets, note: ex.note || '', effort: ex.effort || null, light: Boolean(w.light), asked: ex.asked || null });
        if (s.recent.length > 12) s.recent.pop();
        const pr = prOfLift(meta, ex.sets, s.rec);
        if (top && top.v > 0) {
          const pt = { date: w.date, e1rm: Math.round(top.v), weight: top.weight, reps: top.reps, secs: top.secs };
          s.history.push({ ...pt, did: did || pt });
          if (!s.best) s.prs.push({ ...pt, first: true });
          else if (pr && pr.scored) s.prs.push({ ...pt, ...pr, secs: pr.secs, best1RM: pt.e1rm }); // (secs: only when it was timed)
          if (!s.best || top.v > s.best.e1rm) s.best = { ...pt };
        }
        s.rec = s.rec || { measure, best1RM: 0, raw1RM: 0, bestWeight: 0, leastHelp: null, bestSecs: 0, bestReps: 0, bestVolume: 0, tops: [], sessions: 0 };
        sets.forEach((st) => addSetToBest(s.rec, st, w.date));
      });
    });
  return out;
};

// Weight you could likely lift for N reps given an estimated 1RM (Epley, rounded to the plate step)
export const repMax = (e1rm, reps, unit = 'lbs') => {
  const step = unit === 'kg' ? 2.5 : 5;
  const raw = reps <= 1 ? e1rm : e1rm / (1 + reps / 30);
  return Math.max(0, Math.round(raw / step) * step);
};
