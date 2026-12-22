import { getDateKey, getStartOfWeek, addDays, clampNumber } from './utils.js';

// ============================================================================
// WEEKLY DUEL SCORING
// Fair across strength levels: you're scored against YOUR OWN usual week,
// never on raw weight. Hitting your goal and your usual sets ≈ 90 pts.
//   Show up : 50 × (workouts ÷ weekly goal), capped at 140%   → max 70
//   Work    : 40 × (working sets ÷ your usual weekly sets), capped at 150% → max 60
//   PRs     : 5 per PR, up to 4                                → max 20
// ============================================================================
export const weekKeyOf = (date = new Date()) => getDateKey(getStartOfWeek(date));

const inRange = (w, start, end) => {
  const d = new Date(w.date);
  return d >= start && d < end;
};

const workingSets = (w) =>
  (w.exercises || []).reduce((n, ex) => n + (ex.sets || []).filter((s) => s.completed && s.type !== 'W').length, 0);

export const weekStats = (workouts, weekStart) => {
  const end = addDays(weekStart, 7);
  const list = workouts.filter((w) => inRange(w, weekStart, end));
  return {
    workouts: new Set(list.map((w) => getDateKey(w.date))).size,
    sets: list.reduce((n, w) => n + workingSets(w), 0),
    prs: list.reduce((n, w) => n + (Number(w.prsCount) || 0), 0),
  };
};

// Average working sets in the 4 weeks before this one (weeks you trained at all)
export const baselineSets = (workouts, weekStart, weeklyTarget) => {
  const totals = [];
  for (let i = 1; i <= 4; i++) {
    const s = weekStats(workouts, addDays(weekStart, -7 * i));
    if (s.sets > 0) totals.push(s.sets);
  }
  if (totals.length === 0) return clampNumber(weeklyTarget, 1, 7) * 15;
  return Math.max(1, Math.round(totals.reduce((a, b) => a + b, 0) / totals.length));
};

export const duelScoreFor = (workouts, weekStart, weeklyTarget) => {
  const goal = clampNumber(weeklyTarget, 1, 7);
  const s = weekStats(workouts, weekStart);
  const baseline = baselineSets(workouts, weekStart, goal);
  const showUp = Math.round(50 * Math.min(s.workouts / goal, 1.4));
  const work = Math.round(40 * Math.min(s.sets / baseline, 1.5));
  const prs = 5 * Math.min(s.prs, 4);
  return {
    weekKey: getDateKey(weekStart),
    score: showUp + work + prs,
    showUp,
    work,
    prs,
    workouts: s.workouts,
    sets: s.sets,
    prCount: s.prs,
    baseline,
    goal,
    workPct: Math.round((s.sets / baseline) * 100),
  };
};

// This week + the last 12 finished weeks ({ weekKey: score })
export const buildDuelInfo = (workouts, weeklyTarget) => {
  const thisWeek = getStartOfWeek();
  const current = duelScoreFor(workouts, thisWeek, weeklyTarget);
  const history = {};
  for (let i = 1; i <= 12; i++) {
    const start = addDays(thisWeek, -7 * i);
    const r = duelScoreFor(workouts, start, weeklyTarget);
    if (r.workouts > 0) history[r.weekKey] = r.score;
  }
  return { current, history, prevWeekKey: getDateKey(addDays(thisWeek, -7)) };
};

// Rough value of one more workout this week, for the "swing" hint
export const pointsPerWorkout = (goal) => Math.round(90 / clampNumber(goal, 1, 7));

export const weekEndsIn = () => {
  const end = addDays(getStartOfWeek(), 7);
  const ms = Math.max(0, end - Date.now());
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  return d > 0 ? `${d}d ${h}h` : `${h}h ${Math.floor((ms % 3600000) / 60000)}m`;
};

// Head-to-head record over weeks you both have scores for
export const duelRecord = (mine, theirs, excludeKey) => {
  let w = 0;
  let l = 0;
  let t = 0;
  Object.keys(mine || {}).forEach((k) => {
    if (k === excludeKey || theirs?.[k] === undefined) return;
    if (mine[k] > theirs[k]) w++;
    else if (mine[k] < theirs[k]) l++;
    else t++;
  });
  return { w, l, t };
};

// Demo rival so the duel is visible before you link a squad
export const DEMO_DUEL = {
  uid: 'demo-rival',
  name: 'Marcus (Demo)',
  avatarColor: 'bg-sky-400 text-zinc-950',
  duel: { score: 58, showUp: 30, work: 28, prs: 0, workouts: 3, sets: 31, prCount: 0, goal: 5, workPct: 70 },
};
export const demoRivalHistory = (myHistory) => {
  // Mirrors your weeks with a believable spread so the record has something to show
  const out = {};
  Object.keys(myHistory || {}).forEach((k, i) => {
    out[k] = Math.max(20, Math.round(myHistory[k] + [-14, 9, -6, 11, -3, 7, -10, 4][i % 8]));
  });
  return out;
};

// Build a believable demo-rival week for a given score
export const makeDemoDuel = (score, goal = 5, workouts = null) => {
  const s = Math.max(0, Math.round(score));
  const prs = s >= 95 ? 10 : s >= 75 ? 5 : 0;
  const showUp = Math.min(70, Math.round((s - prs) * 0.55));
  const work = Math.max(0, s - prs - showUp);
  return {
    score: s,
    showUp,
    work,
    prs,
    workouts: workouts ?? Math.max(0, Math.round((showUp / 50) * goal)),
    sets: Math.round((work / 40) * 32),
    prCount: prs / 5,
    goal,
    workPct: Math.round((work / 40) * 100),
  };
};

// Demo squadmates beyond Marcus (Squad tab demo / Test Lab), up to a full squad
// (the first three are the Club's demo cast, so the Squad and Club demos show the same people)
const DEMO_NAMES = ['Priya', 'Jordan', 'Maya', 'Sam', 'Leo', 'Theo', 'Ines', 'Kai', 'Zoe', 'Omar', 'Nina', 'Eli', 'Ruby'];
const DEMO_COLORS = [
  'bg-emerald-400 text-zinc-950',
  'bg-fuchsia-400 text-zinc-950',
  'bg-amber-400 text-zinc-950',
  'bg-rose-400 text-zinc-950',
  'bg-violet-400 text-zinc-950',
  'bg-lime-400 text-zinc-950',
  'bg-orange-400 text-zinc-950',
  'bg-teal-400 text-zinc-950',
];
export const makeDemoSquad = (size) =>
  DEMO_NAMES.slice(0, Math.max(0, Math.min(3, size - 2))).map((name, i) => {
    // (no more workouts than there have been days this week)
    const workouts = Math.min(((new Date().getDay() + 6) % 7) + 1, [4, 2, 3, 1, 5, 0, 3, 2, 4, 1, 2, 3, 0][i]);
    const score = Math.round(workouts * 17 + ((i * 7) % 13));
    return {
      uid: `demo-${name.toLowerCase()}`,
      name: `${name} (Demo)`,
      avatarColor: DEMO_COLORS[i % DEMO_COLORS.length],
      duel: makeDemoDuel(score, 5, workouts),
      history: {},
      workoutsCountWeek: workouts,
      workoutsCountMonth: workouts * 3 + (i % 4),
      weeklyTarget: 5,
      streak: [12, 4, 7, 1, 20, 0, 9, 3, 15, 2, 5, 8, 0][i],
      prsWeek: i % 3 === 0 ? 1 : 0,
      lastWorkoutAt: new Date(Date.now() - ((i % 5) + (workouts ? 0 : 6)) * 86400000).toISOString(),
    };
  });

// Marcus's line on the Attendance Race in the demo squad
export const DEMO_SQUAD_MARCUS = {
  uid: 'demo-rival',
  name: 'Marcus (Demo)',
  avatarColor: 'bg-sky-400 text-zinc-950',
  workoutsCountWeek: 3,
  workoutsCountMonth: 11,
  streak: 10,
  prsWeek: 2,
};
