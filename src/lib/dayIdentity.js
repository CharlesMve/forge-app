// ============================================================================
// DAY IDENTITY, MASTERY & LIFT STATS for the Workouts tab
// ============================================================================
import { normalizeMuscle } from './muscles.js';
import { safe1RM, clampNumber } from './utils.js';

export const DAY_COLORS = ['#3B82F6', '#8B5CF6', '#EC4899', '#F97316', '#10B981', '#06B6D4', '#EAB308', '#EF4444'];
export const DAY_EMOJIS = ['💪', '💥', '🧲', '🦵', '⚡', '🔥', '🏋️', '🦍', '🚀', '🎯', '🗿', '🐉', '🌋', '🧠', '🥷', '👑'];

const UPPER = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms'];
const PUSH = ['Chest', 'Shoulders', 'Triceps'];
const PULL = ['Back', 'Biceps', 'Forearms'];
const LOWER = ['Quads', 'Hamstrings/Glutes', 'Calves'];

export const dayMuscles = (routine, getExerciseMeta) => {
  const out = {};
  (routine.exercises || []).forEach((ex) => {
    const m = normalizeMuscle(getExerciseMeta(ex.id).muscle);
    out[m] = (out[m] || 0) + (Number(ex.targetSets) || 3);
  });
  return out;
};

// Rough session length: work + rest for every set, plus warm-up and cool-down
export const estimateMinutes = (routine) => {
  let sec = 0;
  (routine.exercises || []).forEach((ex) => {
    const sets = Number(ex.targetSets) || 3;
    sec += sets * 45 + Math.max(0, sets - 1) * (Number(ex.restSec) || 90) + 60;
  });
  sec += (routine.warmup || []).length * 120;
  (routine.cooldown || []).forEach((c) => (sec += (Number(c.durationSec) || 45) * (c.perSide ? 2 : 1) + 10));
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
  const muscles = dayMuscles(routine, getExerciseMeta);
  const type = dayType(muscles);
  const totalSets = Object.values(muscles).reduce((a, b) => a + b, 0);
  return {
    color,
    emoji: routine.emoji || type.emoji,
    typeLabel: type.label,
    muscles,
    totalSets,
    estMin: estimateMinutes(routine),
  };
};

export const MASTERY = [
  { min: 0, name: 'Rookie' },
  { min: 3, name: 'Regular' },
  { min: 8, name: 'Grinder' },
  { min: 15, name: 'Veteran' },
  { min: 25, name: 'Master' },
  { min: 40, name: 'Legend' },
];
export const masteryOf = (count) => {
  let lvl = 0;
  MASTERY.forEach((t, i) => {
    if (count >= t.min) lvl = i;
  });
  const cur = MASTERY[lvl];
  const next = MASTERY[lvl + 1] || null;
  const progress = next ? (count - cur.min) / (next.min - cur.min) : 1;
  return { level: lvl + 1, name: cur.name, next, progress, toNext: next ? next.min - count : 0 };
};

// ---------- lift collection ----------
export const TIERS = [
  { min: 1, name: 'Bronze', medal: '🥉', cls: 'forge-tier-bronze' },
  { min: 5, name: 'Silver', medal: '🥈', cls: 'forge-tier-silver' },
  { min: 10, name: 'Gold', medal: '🥇', cls: 'forge-tier-gold' },
  { min: 20, name: 'Platinum', medal: '💠', cls: 'forge-tier-plat' },
  { min: 35, name: 'Diamond', medal: '💎', cls: 'forge-tier-diamond' },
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

export const liftStats = (workouts) => {
  const out = {};
  [...workouts]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .forEach((w) => {
      (w.exercises || []).forEach((ex) => {
        const sets = (ex.sets || []).filter((s) => s.completed && s.type !== 'W');
        if (!sets.length) return;
        const s = (out[ex.id] = out[ex.id] || { id: ex.id, sessions: 0, history: [], best: null, volume: 0, last: null, prs: [] });
        let sessBest = null;
        sets.forEach((st) => {
          const wv = clampNumber(st.weight, 0, 2500);
          const rv = clampNumber(st.reps, 0, 100);
          s.volume += wv * rv;
          const e = safe1RM(wv, rv);
          if (!sessBest || e > sessBest.e1rm) sessBest = { e1rm: e, weight: wv, reps: rv };
        });
        s.sessions += 1;
        s.last = w.date;
        if (sessBest && sessBest.e1rm > 0) {
          s.history.push({ date: w.date, e1rm: sessBest.e1rm });
          if (!s.best || sessBest.e1rm > s.best.e1rm) {
            s.prs.push({ date: w.date, ...sessBest, gain: s.best ? sessBest.e1rm - s.best.e1rm : 0, first: !s.best });
            s.best = { ...sessBest, date: w.date };
          }
        }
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
