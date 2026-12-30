// ============================================================================
// MUSCLE GOALS: flexible weekly set targets for any kind of program
// ============================================================================
import { getStartOfWeek, addDays } from './utils.js';
import { MUSCLE_ORDER, normalizeMuscle, muscleSort } from './muscleNames.js';
import { creditsOf, isPower, isTimed } from './exerciseData.js';
import { goalTargets } from './goals.js';
import { isWorking, setsOf } from './rules.js';
import { prepCredits, setWorth } from './prep.js';

export { MUSCLE_ORDER, normalizeMuscle, muscleSort };

const BIG = ['Shoulders', 'Chest', 'Back', 'Quads', 'Hamstrings/Glutes'];
const SMALL = ['Biceps', 'Triceps', 'Calves'];
const preset = (big, small, extra = {}) => {
  const out = {};
  BIG.forEach((m) => (out[m] = { min: big[0], max: big[1] }));
  if (small) SMALL.forEach((m) => (out[m] = { min: small[0], max: small[1] }));
  return { ...out, ...extra };
};

export const GOAL_PRESETS = {
  goals: {
    label: 'My goals',
    emoji: '🎯',
    blurb: 'What each muscle needs for the goals you picked.',
  },
  plan: {
    label: 'Match my plan',
    emoji: '🧭',
    blurb: 'Your own days, with at least what each muscle needs to grow.',
  },
  muscle: {
    label: 'Build muscle',
    emoji: '💪',
    blurb: '10–18 hard sets for big muscles.',
    targets: preset([10, 18], [6, 12], { Back: { min: 12, max: 20 } }),
  },
  custom: {
    label: 'Custom',
    emoji: '🎛️',
    blurb: 'Pick the muscles you care about and set your own ranges.',
  },
};

// (two that used to be on the list: whoever had one keeps its numbers, as their own)
const WAS = {
  strength: preset([5, 10], null, { Back: { min: 6, max: 12 } }),
  fitness: preset([4, 8], [2, 6], { Core: { min: 3, max: 8 } }),
};
export const muscleGoalOf = (goal, routines, goals = null) => (!goal?.mode || (goal.mode === 'goals' && !goals) ? defaultMuscleGoal(routines, goals) : WAS[goal.mode] ? { mode: 'custom', custom: WAS[goal.mode] } : goal);

// The least weekly sets (helpers counted as half) a muscle needs to keep growing. A plan below this can't
// score 100% just by being followed.
export const MUSCLE_FLOOR = { Chest: 8, Back: 8, Shoulders: 8, Quads: 8, 'Hamstrings/Glutes': 8, Biceps: 6, Triceps: 6, Calves: 5, Core: 4, Forearms: 3 };
// Tracked even when a plan forgets them. The rest only count if you train them on purpose.
const ALWAYS = ['Shoulders', 'Chest', 'Back', 'Biceps', 'Triceps', 'Quads', 'Hamstrings/Glutes'];
const round1 = (n) => Math.round(n * 10) / 10;

// Sets a week your routines give each muscle, scaled by how often you train
export const plannedSets = (routines = [], weeklyTarget = 4, getExerciseMeta) => {
  const out = {};
  if (!routines.length) return out;
  const scale = Math.max(1, weeklyTarget) / routines.length;
  const direct = {};
  routines.forEach((r) =>
    (r.exercises || []).forEach((ex) => {
      const sets = (Number(ex.targetSets) || 3) * scale;
      Object.entries(creditsOf(getExerciseMeta(ex.id))).forEach(([m, k]) => {
        out[m] = (out[m] || 0) + sets * k;
        if (k === 1) direct[m] = true;
      });
    })
  );
  Object.keys(out).forEach((m) => {
    if (!direct[m] && !ALWAYS.includes(m)) delete out[m];
    else out[m] = round1(out[m]);
  });
  return out;
};
export const planTargets = (routines = [], weeklyTarget = 4, getExerciseMeta) => {
  if (!routines.length) return null;
  const planned = plannedSets(routines, weeklyTarget, getExerciseMeta);
  if (!Object.keys(planned).length) return null;
  const out = {};
  [...new Set([...ALWAYS, ...Object.keys(planned)])].forEach((m) => {
    const p = planned[m] || 0;
    const floor = MUSCLE_FLOOR[m] || 4;
    const min = Math.max(floor, Math.round(p * 0.8));
    out[m] = { min, max: Math.max(min + 3, Math.round(p * 1.2)), planned: Math.round(p) };
  });
  return out;
};
// Jumps and sprints work your calves plenty without one lift being just for them
const helped = (routines, m, getExerciseMeta) => routines.some((r) => (r.exercises || []).some((e) => isPower(getExerciseMeta(e.id)) && creditsOf(getExerciseMeta(e.id))[m]));
// What a plan is short on, worst first: [{ m, planned, floor, short }]
// (`goals`: what your goals ask of each muscle, when that's what the map goes by)
export const planGaps = (routines = [], weeklyTarget = 4, getExerciseMeta, goals = null) => {
  if (!routines.length || !routines.some((r) => (r.exercises || []).length)) return [];
  const planned = plannedSets(routines, weeklyTarget, getExerciseMeta);
  return (goals ? Object.keys(goals) : [...new Set([...ALWAYS, ...Object.keys(planned)])])
    .map((m) => ({ m, planned: planned[m] || 0, floor: goals ? goals[m].min : MUSCLE_FLOOR[m] || 4 }))
    .filter((g) => !goals || g.planned || ALWAYS.includes(g.m) || !helped(routines, g.m, getExerciseMeta))
    .filter((g) => g.planned < g.floor - (goals ? 1 : 0.25))
    .map((g) => ({ ...g, short: round1(g.floor - g.planned) }))
    .sort((a, b) => b.short / b.floor - a.short / a.floor);
};
// Marcus's fix for a gap: a lift, and the day it fits best (the one already working that area)
const FIXES = {
  Chest: ['incline-db-bench', 'cable-fly', 'pec-deck'],
  Back: ['cs-db-row', 'lat-pulldown', 'seated-cable-row'],
  Shoulders: ['db-lat-raise', 'cable-lat-raise', 'cable-face-pulls'],
  Biceps: ['incline-db-curl', 'cable-curl', 'hammer-curl'],
  Triceps: ['rope-pushdown', 'cable-oh-tri', 'db-oh-tri'],
  Quads: ['leg-ext', 'leg-press', 'goblet-squat'],
  'Hamstrings/Glutes': ['seated-leg-curl', 'db-rdl', 'bb-hip-thrust'],
  Calves: ['standing-calf', 'seated-calf', 'sl-calf'],
  Core: ['cable-crunch', 'hanging-leg-raise', 'plank'],
  Forearms: ['wrist-curl', 'farmers-carry', 'reverse-curl'],
};
const NEAR = {
  Chest: ['Chest', 'Shoulders', 'Triceps'], Back: ['Back', 'Biceps'], Shoulders: ['Shoulders', 'Chest', 'Back'], Biceps: ['Back', 'Biceps'],
  Triceps: ['Chest', 'Triceps', 'Shoulders'], Quads: ['Quads', 'Hamstrings/Glutes'], 'Hamstrings/Glutes': ['Hamstrings/Glutes', 'Quads'], Calves: ['Calves', 'Quads', 'Hamstrings/Glutes'],
  Core: ['Core', 'Quads'], Forearms: ['Back', 'Biceps', 'Forearms'],
};
export const gapFix = (gap, routines, weeklyTarget, getExerciseMeta) => {
  const used = new Set(routines.flatMap((r) => (r.exercises || []).map((e) => e.id)));
  const id = (FIXES[gap.m] || []).find((x) => !used.has(x)) || (FIXES[gap.m] || [])[0];
  if (!id) return null;
  const near = NEAR[gap.m] || [gap.m];
  const best = routines
    .map((r) => {
      const load = (r.exercises || []).reduce((a, e) => a + (Number(e.targetSets) || 3), 0);
      const fit = (r.exercises || []).reduce((a, e) => {
        const cr = creditsOf(getExerciseMeta(e.id));
        return a + near.reduce((x, m, i) => x + (cr[m] || 0) * (3 - i), 0);
      }, 0);
      return { r, score: fit - load * 0.35 };
    })
    .sort((a, b) => b.score - a.score)[0];
  if (!best) return null;
  const perWeek = Math.max(1, weeklyTarget) / routines.length;
  const sets = Math.max(2, Math.min(4, Math.round(gap.short / perWeek)));
  return { exerciseId: id, routine: best.r, sets, reps: isTimed(getExerciseMeta(id)) ? '30-60' : ['Calves', 'Core', 'Forearms', 'Shoulders'].includes(gap.m) ? '12-15' : '10-12' };
};

export const defaultMuscleGoal = (routines, goals = null) => ({ mode: goals ? 'goals' : routines?.length ? 'plan' : 'muscle', custom: {} });

// Resolve the goal setting into { muscle: {min, max} }
export const resolveTargets = (goal, routines, weeklyTarget, getExerciseMeta, goals = null) => {
  const g = muscleGoalOf(goal, routines, goals);
  if (g.mode === 'goals') return goalTargets(goals, weeklyTarget);
  if (g.mode === 'plan') return planTargets(routines, weeklyTarget, getExerciseMeta) || GOAL_PRESETS.muscle.targets;
  if (g.mode === 'custom') {
    const c = g.custom || {};
    return Object.keys(c).length ? c : GOAL_PRESETS.muscle.targets;
  }
  return GOAL_PRESETS[g.mode]?.targets || GOAL_PRESETS.muscle.targets;
};

// Sets per muscle (helpers count half), by week, for the last `weeks` weeks (index 0 = this week)
export const muscleWeeks = (workouts, getExerciseMeta, weeks = 8) => {
  const thisWeek = getStartOfWeek();
  const starts = Array.from({ length: weeks }, (_, i) => addDays(thisWeek, -7 * i));
  const byWeek = starts.map(() => ({}));
  const exByWeek = starts.map(() => ({}));
  const done = starts.map(() => 0); // sets you did, each one once (a set of bench is one set, even if it's for three muscles)
  const lastTrained = {};
  const earliest = starts[starts.length - 1];

  workouts.forEach((w) => {
    const d = new Date(w.date);
    const at = d < earliest ? -1 : starts.findIndex((s) => d >= s);
    if (at >= 0) done[at] += setsOf(w);
    (w.exercises || []).forEach((ex) => {
      const good = (ex.sets || []).filter(isWorking);
      if (!good.length) return;
      const meta = getExerciseMeta(ex.id);
      const sets = setWorth(meta, good);
      const idx = at;
      // full credit for what the lift is for, half for the muscles helping
      Object.entries(creditsOf(meta)).forEach(([m, k]) => {
        if (k === 1 && (!lastTrained[m] || d > lastTrained[m])) lastTrained[m] = d;
        if (idx === -1) return;
        byWeek[idx][m] = (byWeek[idx][m] || 0) + sets * k;
        const exMap = (exByWeek[idx][m] = exByWeek[idx][m] || {});
        exMap[meta.name] = (exMap[meta.name] || 0) + sets * k;
      });
    });
    // warm-ups, cool-downs and circuits: worth less than a hard set, but they're work too
    (w.prep || []).forEach((p) => {
      const { meta, worth, credits } = prepCredits(p, getExerciseMeta);
      const idx = d < earliest ? -1 : starts.findIndex((s) => d >= s);
      Object.entries(credits).forEach(([m, n]) => {
        if (worth >= 1 && n === worth && (!lastTrained[m] || d > lastTrained[m])) lastTrained[m] = d; // (a stretch isn't training it)
        if (idx === -1 || !(n > 0)) return;
        byWeek[idx][m] = (byWeek[idx][m] || 0) + n;
        const exMap = (exByWeek[idx][m] = exByWeek[idx][m] || {});
        exMap[meta.name] = (exMap[meta.name] || 0) + n;
      });
    });
  });
  // (tidy: thirds and quarters add up to crumbs)
  const round = (o) => Object.keys(o).forEach((k) => (o[k] = Math.round(o[k] * 100) / 100));
  byWeek.forEach(round);
  exByWeek.forEach((e) => Object.values(e).forEach(round));
  return { starts, byWeek, exByWeek, done, lastTrained };
};

// Pick the numbers for one view of the map
export const muscleView = (weeksData, range) => {
  const { byWeek, exByWeek, done } = weeksData;
  if (range === 'last') return { sets: byWeek[1] || {}, exercises: exByWeek[1] || {}, done: done[1] || 0 };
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
    return { sets, exercises, done: Math.round((done[1] + done[2] + done[3] + done[4]) / 4) };
  }
  return { sets: byWeek[0] || {}, exercises: exByWeek[0] || {}, done: done[0] || 0 };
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
