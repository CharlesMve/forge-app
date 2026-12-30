// ============================================================================
// QUICK BUILDER: "I have N minutes". Either builds a session aimed at the
// muscles that are behind this week (skipping ones still recovering), or
// squeezes your next planned day into the time you have.
// ============================================================================
import { muscleWeeks, resolveTargets, normalizeMuscle, daysAgo, MUSCLE_ORDER } from './muscles.js';
import { isCompound } from './exerciseLibrary.js';
import { creditsOf, isTimed } from './exerciseData.js';
import { MIN_MINUTES, MIN_SETS } from './rules.js';
import { realTime } from './dayIdentity.js';

export const FOCUS = [
  { id: 'auto', label: 'Smart', emoji: '🧭', pool: null },
  { id: 'upper', label: 'Upper', emoji: '💪', pool: ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps'] },
  { id: 'lower', label: 'Lower', emoji: '🦵', pool: ['Quads', 'Hamstrings/Glutes', 'Calves', 'Core'] },
  { id: 'push', label: 'Push', emoji: '💥', pool: ['Chest', 'Shoulders', 'Triceps'] },
  { id: 'pull', label: 'Pull', emoji: '🧲', pool: ['Back', 'Biceps', 'Forearms', 'Shoulders'] },
  { id: 'full', label: 'Full body', emoji: '⚡', pool: ['Quads', 'Chest', 'Back', 'Hamstrings/Glutes', 'Shoulders', 'Core'] },
  { id: 'arms', label: 'Arms', emoji: '🦾', pool: ['Biceps', 'Triceps', 'Forearms', 'Shoulders'] },
  { id: 'core', label: 'Core', emoji: '🎯', pool: ['Core'] },
];
const BIG = new Set(['Chest', 'Back', 'Quads', 'Hamstrings/Glutes', 'Shoulders']);

export const exerciseSeconds = (sets, rest, supersetted = false) =>
  sets * (supersetted ? 40 : 45) + Math.max(0, sets - 1) * rest * (supersetted ? 0.5 : 1) + 60;
// in real gym time, like everywhere else the app says how long something takes
const secondsOf = (items) => realTime(items.reduce((a, it) => a + exerciseSeconds(it.sets, it.rest, Boolean(it.superset)), 0), items.length);
const sumMin = (items) => Math.round(secondsOf(items) / 60);

// Few lifts, done properly: 3 or 4 when you're short on time, 4 or 5 most days, never more than 6.
// More time buys sets, heavier reps and rest, not another machine.
export const MAX_LIFTS = 6;
const HEAVY = /barbell|dumbbell|smith|machine|bodyweight/i; // what you can sensibly go heavy on
export const liftCount = (minutes) => (minutes < 40 ? 3 : minutes < 60 ? 4 : minutes < 85 ? 5 : MAX_LIFTS);

// How a lift is done depends on how long you've got. `lead` is the first big lift of the day.
const styleOf = (ex, { minutes, lead, light }) => {
  const long = minutes >= 75;
  const brief = minutes < 50;
  if (isTimed(ex)) return { reps: '30-60', rest: brief ? 45 : 60 };
  if (normalizeMuscle(ex.muscle) === 'Core') return { reps: long ? '10-15' : '12-20', rest: brief ? 45 : 60 };
  if (isCompound(ex)) {
    if (light) return { reps: '10-12', rest: 90 };
    if (lead) return brief ? { reps: '6-10', rest: 120 } : long ? { reps: '4-6', rest: 180 } : { reps: '5-8', rest: 150 };
    return brief ? { reps: '8-12', rest: 90 } : long ? { reps: '6-8', rest: 150 } : { reps: '6-10', rest: 120 };
  }
  return brief ? { reps: '12-15', rest: 60 } : long ? { reps: '8-12', rest: 90 } : { reps: '10-15', rest: 75 };
};

const pickWeighted = (list, weight) => {
  const total = list.reduce((a, x) => a + weight(x), 0);
  let r = Math.random() * total;
  for (const x of list) {
    r -= weight(x);
    if (r <= 0) return x;
  }
  return list[list.length - 1];
};

// ---------------------------------------------------------------------------
// SMART: fill this week's gaps
// ---------------------------------------------------------------------------
export function planSmartSession({
  workouts,
  routines,
  weeklyTarget,
  muscleGoal,
  goals = null,
  getExerciseMeta,
  allExercises,
  lastExerciseMap,
  minutes,
  focus = 'auto',
  keep = [], // locked items to keep
}) {
  const weeks = muscleWeeks(workouts, getExerciseMeta, 2);
  const targets = resolveTargets(muscleGoal, routines, weeklyTarget, getExerciseMeta, goals) || {};
  const thisWeek = weeks.byWeek[0] || {};
  const want = Math.max(liftCount(minutes), Math.min(MAX_LIFTS, keep.length));
  const focusDef = FOCUS.find((f) => f.id === focus) || FOCUS[0];
  let pool = focusDef.pool;
  if (!pool) {
    pool = Object.keys(targets);
    if (pool.length < 4) pool = [...new Set([...pool, ...MUSCLE_ORDER.filter((m) => BIG.has(m))])];
  }
  const byMuscle = {};
  allExercises.forEach((e) => {
    if (e.prepOnly) return; // (stretches and cardio aren't lifts)
    const m = normalizeMuscle(e.muscle);
    (byMuscle[m] = byMuscle[m] || []).push(e);
  });
  pool = pool.filter((m) => byMuscle[m]?.length);

  const needs = pool
    .map((m) => {
      const t = targets[m];
      const done = thisWeek[m] || 0;
      const deficit = t ? Math.max(0, t.min - done) : 0;
      const ago = daysAgo(weeks.lastTrained[m]);
      const age = ago === null ? 9 : ago;
      const recovering = age <= 1;
      let score = deficit * 3 + Math.min(age, 9) * 1.6 + (t ? 3 : 0) + (BIG.has(m) ? (want <= 4 ? 7 : 4) : 0) + Math.random() * 2.5;
      if (recovering) score -= focusDef.pool ? 8 : 30;
      if (t && done >= t.max) score -= 22;
      return { m, t, done, deficit, age, ago, recovering, score };
    })
    .sort((a, b) => b.score - a.score);

  const reasonFor = (n) => {
    if (n.recovering) return { text: n.ago === 0 ? 'Trained today, kept light' : 'Hit yesterday, kept light', tone: 'recover' };
    if (n.deficit > 0) return { text: `${Math.ceil(n.deficit)} set${Math.ceil(n.deficit) === 1 ? '' : 's'} short this week`, tone: 'gap' };
    if (n.ago === null) return { text: 'Not trained yet', tone: 'gap' };
    if (n.age >= 5) return { text: `${n.age} days since you hit it`, tone: 'gap' };
    return { text: 'Fresh and ready', tone: 'fresh' };
  };

  const budget = minutes * 60;
  const items = keep.slice(0, MAX_LIFTS).map((k) => ({ ...k, kept: true }));
  const usedIds = new Set(items.map((it) => it.ex.id));
  const usedPatterns = new Set(items.map((it) => `${normalizeMuscle(it.ex.muscle)}:${it.ex.pattern}`));
  const perMuscle = {};
  items.forEach((it) => (perMuscle[normalizeMuscle(it.ex.muscle)] = (perMuscle[normalizeMuscle(it.ex.muscle)] || 0) + 1));

  // Visit muscles by need; the neediest can get a second lift
  // (a focus on one or two muscles goes round them more than twice)
  const maxPer = pool.length <= 1 ? 6 : pool.length <= 3 ? 3 : 2;
  const order = [...needs, ...needs.filter((n) => n.deficit >= 6 || pool.length <= 3)];
  for (let k = 2; k < maxPer; k++) order.push(...needs);
  const loose = { on: false }; // once the varied lifts run out, a second lift of the same kind is fine
  for (const n of [...order, loose, ...order]) {
    if (items.length >= want) break;
    if (n === loose) {
      loose.on = true;
      continue;
    }
    if ((perMuscle[n.m] || 0) >= maxPer) continue;
    const wantCompound = BIG.has(n.m) && !perMuscle[n.m] && !n.recovering;
    const cands = (byMuscle[n.m] || []).filter((e) => !usedIds.has(e.id) && (loose.on || !usedPatterns.has(`${n.m}:${e.pattern}`)));
    if (!cands.length) continue;
    // there's always one big lift in it, if there's anything big to train
    const bigOnes = wantCompound && !items.some((it) => isCompound(it.ex)) ? cands.filter(isCompound) : [];
    const ex = pickWeighted(bigOnes.length ? bigOnes : cands, (e) => {
      let w = 1;
      if (lastExerciseMap[e.id]) w *= 4; // you know your weights
      if (wantCompound && isCompound(e)) w *= 5;
      if (!wantCompound && !isCompound(e)) w *= 2.5;
      return w;
    });
    usedIds.add(ex.id);
    usedPatterns.add(`${n.m}:${ex.pattern}`);
    perMuscle[n.m] = (perMuscle[n.m] || 0) + 1;
    const reason = reasonFor(n);
    items.push({ ex, sets: n.recovering ? 2 : 3, light: n.recovering, claim: n.recovering ? -3 : Math.min(2, n.deficit / 6), muscle: n.m, reason: reason.text, tone: reason.tone });
  }

  // Reps and rest: the first big lift leads, the others follow
  const big = items.filter((it) => isCompound(it.ex) && !it.light);
  const lead = big.find((it) => HEAVY.test(it.ex.equipment || '')) || null;
  items.forEach((it) => {
    if (!it.kept) Object.assign(it, styleOf(it.ex, { minutes, lead: it === lead, light: it.light }));
  });

  // Then the time goes into sets, wherever they're needed most. Never hand out a session too short to count.
  const seconds = () => secondsOf(items);
  const setCount = () => items.reduce((x, it) => x + it.sets, 0);
  const most = (it) => (it.light ? 3 : isCompound(it.ex) ? (minutes >= 75 ? 6 : 5) : minutes >= 60 ? 5 : 4);
  const owed = (it) => it.sets - (it.claim || 0) - (isCompound(it.ex) ? 1 : 0) - (it === lead ? 0.5 : 0);
  for (let guard = 0; guard < 60; guard++) {
    const must = setCount() < MIN_SETS || seconds() < MIN_MINUTES * 60;
    const next = items
      .filter((it) => it.sets < (must ? Math.max(5, most(it)) : most(it)) && (must || seconds() + realTime(45 + it.rest, items.length) <= budget * 1.03))
      .sort((x, y) => owed(x) - owed(y))[0];
    if (!next) break;
    next.sets += 1;
  }
  // A focus with few lifts can run out of sets to add: then you simply rest longer
  for (let guard = 0; guard < 8 && seconds() < budget * 0.93; guard++) items.forEach((it) => (it.rest = Math.min(isCompound(it.ex) ? 210 : 120, it.rest + 15)));
  // and when the sets that have to be there run past it, a little less rest
  for (let guard = 0; guard < 8 && seconds() > budget * 1.06; guard++) items.forEach((it) => (it.rest = Math.max(isCompound(it.ex) ? 75 : 45, it.rest - 15)));
  items.forEach((it) => {
    delete it.kept;
    delete it.light;
    delete it.claim;
  });

  // Big lifts first, then the rest
  const sorted = [...items].sort((a, b) => (isCompound(b.ex) ? 1 : 0) - (isCompound(a.ex) ? 1 : 0));
  // How many muscles this pushes onto target (helpers count half, like everywhere)
  const after = { ...thisWeek };
  sorted.forEach((it) => Object.entries(creditsOf(it.ex)).forEach(([m, k]) => (after[m] = (after[m] || 0) + it.sets * k)));
  const newlyOnTarget = Object.keys(targets).filter((m) => (thisWeek[m] || 0) < targets[m].min && (after[m] || 0) >= targets[m].min);
  return { items: sorted, minutes: sumMin(sorted), newlyOnTarget, cut: [], mode: 'smart' };
}

// ---------------------------------------------------------------------------
// SQUEEZE: fit your next planned day into the time you have
// ---------------------------------------------------------------------------
export function squeezeRoutine(routine, minutes, getExerciseMeta) {
  const budget = minutes * 60;
  let items = (routine.exercises || []).map((ex, i) => {
    const meta = getExerciseMeta(ex.id);
    const compound = isCompound(meta);
    return {
      ex: meta,
      sets: Number(ex.targetSets) || 3,
      rest: Number(ex.restSec) || 90,
      reps: ex.targetReps || '8-10',
      plannedSets: Number(ex.targetSets) || 3,
      plannedRest: Number(ex.restSec) || 90,
      note: ex.note || '',
      supersetGroup: ex.supersetGroup || null,
      muscle: normalizeMuscle(meta.muscle),
      compound,
      priority: (compound ? 100 : 0) - i * 4 + (i === 0 ? 25 : 0),
      superset: null,
    };
  });
  const total = () => secondsOf(items);
  const cut = [];
  const fullMin = Math.round(total() / 60);

  const byPriority = () => [...items].sort((a, b) => a.priority - b.priority);
  // Better four lifts done properly than seven rushed: the least important ones go first
  const room = Math.max(liftCount(minutes), 3);
  while (items.length > room && (total() > budget || items.length > MAX_LIFTS)) {
    const drop = byPriority()[0];
    cut.push(drop.ex.name);
    items = items.filter((it) => it !== drop);
  }
  if (total() > budget) items.forEach((it) => (it.rest = Math.min(it.rest, it.compound ? 120 : 75)));
  // trim isolation sets, then compound sets
  for (const floor of [[false, 2], [true, 3], [true, 2]]) {
    for (const it of byPriority()) {
      if (total() <= budget) break;
      if (it.compound === floor[0] && it.sets > floor[1]) it.sets -= 1;
    }
    if (total() <= budget) break;
  }
  // pair up neighbouring isolation lifts as supersets
  if (total() > budget) {
    let tagN = 0;
    for (let i = 0; i + 1 < items.length && total() > budget; i++) {
      const x = items[i];
      const y = items[i + 1];
      if (x.compound || y.compound || x.superset || y.superset || x.supersetGroup || y.supersetGroup) continue;
      const tag = `qb-${tagN++}`;
      x.superset = tag;
      y.superset = tag;
      i++;
    }
  }
  // finally drop the least important lifts
  while (total() > budget && items.length > 1) {
    const drop = byPriority()[0];
    cut.push(drop.ex.name);
    items = items.filter((it) => it !== drop);
  }

  // Cut too far to count? Give the lifts that stayed their sets back
  for (let guard = 0; guard < 20 && items.reduce((x, it) => x + it.sets, 0) < MIN_SETS; guard++) {
    const it = items.find((x) => x.sets < x.plannedSets) || [...items].sort((x, y) => x.sets - y.sets)[0];
    if (!it) break;
    it.sets += 1;
  }

  // a superset whose partner went is just a lift
  items.forEach((it) => {
    if (it.supersetGroup && items.filter((x) => x.supersetGroup === it.supersetGroup).length < 2) it.supersetGroup = null;
  });

  const out = items.map((it) => {
    const changes = [];
    if (it.sets < it.plannedSets) changes.push(`${it.plannedSets} → ${it.sets} sets`);
    if (it.rest < it.plannedRest) changes.push(`rest ${it.plannedRest}s → ${it.rest}s`);
    if (it.superset) changes.push('paired as a superset');
    return {
      ...it,
      reason: changes.length ? changes.join(' · ') : it.compound ? 'Main lift, kept as planned' : 'Kept as planned',
      tone: changes.length ? 'trim' : 'plan',
    };
  });
  return { items: out, minutes: Math.round(total() / 60), fullMin, cut, mode: 'squeeze' };
}

// Turn a plan into a routine the workout screen can start
export const planToRoutine = (plan, { name, subtitle, id, warmup = [], cooldown = [] }) => ({
  id,
  name,
  subtitle,
  category: 'Custom',
  warmup,
  cooldown,
  express: true,
  exercises: plan.items.map((it) => ({
    id: it.ex.id,
    targetSets: it.sets,
    targetReps: it.reps,
    restSec: it.rest,
    supersetGroup: it.superset || it.supersetGroup || null,
    note: it.note || '',
  })),
});
