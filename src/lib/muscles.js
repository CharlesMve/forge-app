// ============================================================================
// MUSCLE GOALS: flexible weekly set targets for any kind of program
// ============================================================================
import { getStartOfWeek, addDays } from './utils.js';

// The order muscles are listed in everywhere (top of the body to the bottom)
export const MUSCLE_ORDER = [
  'Shoulders',
  'Chest',
  'Back',
  'Biceps',
  'Triceps',
  'Forearms',
  'Core',
  'Quads',
  'Hamstrings/Glutes',
  'Calves',
];

// Friendly names people (or imported plans) might use, mapped onto the body map
const ALIASES = {
  delts: 'Shoulders',
  deltoids: 'Shoulders',
  shoulder: 'Shoulders',
  pecs: 'Chest',
  pectorals: 'Chest',
  lats: 'Back',
  traps: 'Back',
  'upper back': 'Back',
  'lower back': 'Back',
  bicep: 'Biceps',
  tricep: 'Triceps',
  forearm: 'Forearms',
  grip: 'Forearms',
  abs: 'Core',
  abdominals: 'Core',
  obliques: 'Core',
  core: 'Core',
  quadriceps: 'Quads',
  quad: 'Quads',
  legs: 'Quads',
  hamstrings: 'Hamstrings/Glutes',
  hamstring: 'Hamstrings/Glutes',
  glutes: 'Hamstrings/Glutes',
  glute: 'Hamstrings/Glutes',
  posterior: 'Hamstrings/Glutes',
  calf: 'Calves',
};

export const normalizeMuscle = (raw) => {
  const m = String(raw || 'Other').trim();
  if (MUSCLE_ORDER.includes(m)) return m;
  return ALIASES[m.toLowerCase()] || m;
};

export const muscleSort = (a, b) => {
  const ia = MUSCLE_ORDER.indexOf(a);
  const ib = MUSCLE_ORDER.indexOf(b);
  if (ia === -1 && ib === -1) return a.localeCompare(b);
  if (ia === -1) return 1;
  if (ib === -1) return -1;
  return ia - ib;
};

const BIG = ['Shoulders', 'Chest', 'Back', 'Quads', 'Hamstrings/Glutes'];
const SMALL = ['Biceps', 'Triceps', 'Calves'];
const preset = (big, small, extra = {}) => {
  const out = {};
  BIG.forEach((m) => (out[m] = { min: big[0], max: big[1] }));
  if (small) SMALL.forEach((m) => (out[m] = { min: small[0], max: small[1] }));
  return { ...out, ...extra };
};

export const GOAL_PRESETS = {
  plan: {
    label: 'Match my plan',
    emoji: '🧭',
    blurb: 'Targets come from your own routines and weekly goal. Works for any split.',
  },
  muscle: {
    label: 'Build muscle',
    emoji: '💪',
    blurb: 'Classic hypertrophy volume: 10–18 hard sets for big muscles.',
    targets: preset([10, 18], [6, 12], { Back: { min: 12, max: 20 } }),
  },
  strength: {
    label: 'Get strong',
    emoji: '🏋️',
    blurb: 'Fewer, heavier sets on the big movers. Arms are a bonus.',
    targets: preset([5, 10], null, { Back: { min: 6, max: 12 } }),
  },
  fitness: {
    label: 'Stay fit',
    emoji: '⚡',
    blurb: 'A balanced, lighter dose that keeps everything moving.',
    targets: preset([4, 8], [2, 6], { Core: { min: 3, max: 8 } }),
  },
  custom: {
    label: 'Custom',
    emoji: '🎛️',
    blurb: 'Pick the muscles you care about and set your own ranges.',
  },
};

// Sets per week your routines plan for each muscle, scaled by how often you train
export const planTargets = (routines = [], weeklyTarget = 4, getExerciseMeta) => {
  if (!routines.length) return null;
  const perCycle = {};
  routines.forEach((r) =>
    (r.exercises || []).forEach((ex) => {
      const m = normalizeMuscle(getExerciseMeta(ex.id).muscle);
      perCycle[m] = (perCycle[m] || 0) + (Number(ex.targetSets) || 3);
    })
  );
  const scale = Math.max(1, weeklyTarget) / routines.length;
  const out = {};
  Object.entries(perCycle).forEach(([m, sets]) => {
    const planned = sets * scale;
    if (planned < 1) return;
    out[m] = { min: Math.max(1, Math.round(planned * 0.8)), max: Math.max(2, Math.round(planned * 1.15)), planned: Math.round(planned) };
  });
  return Object.keys(out).length ? out : null;
};

export const defaultMuscleGoal = (routines) => ({ mode: routines?.length ? 'plan' : 'muscle', custom: {} });

// Resolve the goal setting into { muscle: {min, max} }
export const resolveTargets = (goal, routines, weeklyTarget, getExerciseMeta) => {
  const g = goal && goal.mode ? goal : defaultMuscleGoal(routines);
  if (g.mode === 'plan') return planTargets(routines, weeklyTarget, getExerciseMeta) || GOAL_PRESETS.muscle.targets;
  if (g.mode === 'custom') {
    const c = g.custom || {};
    return Object.keys(c).length ? c : GOAL_PRESETS.muscle.targets;
  }
  return GOAL_PRESETS[g.mode]?.targets || GOAL_PRESETS.muscle.targets;
};

// Working sets per muscle, by week, for the last `weeks` weeks (index 0 = this week)
export const muscleWeeks = (workouts, getExerciseMeta, weeks = 8) => {
  const thisWeek = getStartOfWeek();
  const starts = Array.from({ length: weeks }, (_, i) => addDays(thisWeek, -7 * i));
  const byWeek = starts.map(() => ({}));
  const exByWeek = starts.map(() => ({}));
  const lastTrained = {};
  const earliest = starts[starts.length - 1];

  workouts.forEach((w) => {
    const d = new Date(w.date);
    (w.exercises || []).forEach((ex) => {
      const sets = (ex.sets || []).filter((s) => s.completed && s.type !== 'W').length;
      if (!sets) return;
      const meta = getExerciseMeta(ex.id);
      const m = normalizeMuscle(meta.muscle);
      if (!lastTrained[m] || d > lastTrained[m]) lastTrained[m] = d;
      if (d < earliest) return;
      const idx = starts.findIndex((s) => d >= s);
      if (idx === -1) return;
      byWeek[idx][m] = (byWeek[idx][m] || 0) + sets;
      const exMap = (exByWeek[idx][m] = exByWeek[idx][m] || {});
      exMap[meta.name] = (exMap[meta.name] || 0) + sets;
    });
  });
  return { starts, byWeek, exByWeek, lastTrained };
};

// Pick the numbers for one view of the map
export const muscleView = (weeksData, range) => {
  const { byWeek, exByWeek } = weeksData;
  if (range === 'last') return { sets: byWeek[1] || {}, exercises: exByWeek[1] || {} };
  if (range === 'avg') {
    const sets = {};
    const exercises = {};
    for (let i = 1; i <= 4; i++) {
      Object.entries(byWeek[i] || {}).forEach(([m, n]) => (sets[m] = (sets[m] || 0) + n / 4));
      Object.entries(exByWeek[i] || {}).forEach(([m, ex]) => {
        exercises[m] = exercises[m] || {};
        Object.entries(ex).forEach(([name, n]) => (exercises[m][name] = (exercises[m][name] || 0) + n / 4));
      });
    }
    Object.keys(sets).forEach((m) => (sets[m] = Math.round(sets[m] * 10) / 10));
    return { sets, exercises };
  }
  return { sets: byWeek[0] || {}, exercises: exByWeek[0] || {} };
};

// 'none' | 'low' | 'hit' | 'over'
export const muscleStatus = (count, target) => {
  if (!target) return count > 0 ? 'extra' : 'none';
  if (count <= 0) return 'none';
  if (count > target.max) return 'over';
  if (count >= target.min) return 'hit';
  return 'low';
};

export const daysAgo = (date) => {
  if (!date) return null;
  const a = new Date();
  a.setHours(0, 0, 0, 0);
  const b = new Date(date);
  b.setHours(0, 0, 0, 0);
  return Math.round((a - b) / 86400000);
};
