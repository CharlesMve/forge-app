// ============================================================================
// YOUR GOALS: up to three, in the order you picked them. They decide what a
// plan made for you looks like (planMaker.js), how many sets a week the Muscle
// Map asks of each muscle, and whether the weigh-in aims at a weight.
//
//   profile.goals = { list: [{ id: 'strong', parts: ['Legs'] }, { id: 'fast' }],
//                     gear: ['gym'] or any of GEAR, level: 0 | 1 | 2 }
// ============================================================================
export const MAX_GOALS = 3;

export const GOALS = [
  { id: 'muscle', name: 'Build muscle', short: 'Muscle', emoji: '💪' },
  { id: 'strong', name: 'Get stronger', short: 'Strength', emoji: '🏋️', parts: true },
  { id: 'lose', name: 'Lose weight', short: 'Fat loss', emoji: '⚖️', scale: 'down' },
  { id: 'gain', name: 'Gain weight', short: 'Size', emoji: '🍗', scale: 'up' },
  { id: 'calis', name: 'Calisthenics', short: 'Calisthenics', emoji: '🤸' },
  { id: 'jump', name: 'Plyometrics', short: 'Plyo', emoji: '🦘' },
  { id: 'fast', name: 'Get faster', short: 'Speed', emoji: '🏃' },
  { id: 'cardio', name: 'Better cardio', short: 'Cardio', emoji: '❤️' },
  { id: 'mobile', name: 'Move better', short: 'Mobility', emoji: '🧘' },
  { id: 'posture', name: 'Better posture', short: 'Posture', emoji: '🧍' },
  { id: 'health', name: 'Stay healthy', short: 'Health', emoji: '🍎' },
];
export const GOAL_BY_ID = Object.fromEntries(GOALS.map((g) => [g.id, g]));

const HG = 'Hamstrings/Glutes';
export const PARTS = [
  { id: 'Chest', muscles: ['Chest'] },
  { id: 'Back', muscles: ['Back'] },
  { id: 'Shoulders', muscles: ['Shoulders'] },
  { id: 'Arms', muscles: ['Biceps', 'Triceps'] },
  { id: 'Core', muscles: ['Core'] },
  { id: 'Legs', muscles: ['Quads', HG] },
  { id: 'Glutes', muscles: [HG] },
];
const PART = Object.fromEntries(PARTS.map((p) => [p.id, p]));
export const ALL_PARTS = PARTS.map((p) => p.id);

// (the gym has all of it)
export const GEAR = [
  { id: 'db', name: 'Dumbbells' },
  { id: 'bench', name: 'Bench' },
  { id: 'bar', name: 'Pull-up bar' },
  { id: 'kb', name: 'Kettlebell' },
  { id: 'band', name: 'Bands' },
];
export const LEVELS = [
  { id: 0, name: 'New', line: 'Under 6 months' },
  { id: 1, name: 'Been at it', line: '6 months to 2 years' },
  { id: 2, name: 'Experienced', line: 'Over 2 years' },
];

// ---------------------------------------------------------------- keeping them clean
const both = (list, a, b) => list.some((g) => g.id === a) && list.some((g) => g.id === b);
export function tidyGoals(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const seen = new Set();
  let list = (Array.isArray(raw.list) ? raw.list : [])
    .map((g) => (typeof g === 'string' ? { id: g } : g))
    .filter((g) => g && GOAL_BY_ID[g.id] && !seen.has(g.id) && seen.add(g.id))
    .map((g) => {
      if (!GOAL_BY_ID[g.id].parts) return { id: g.id };
      const parts = (Array.isArray(g.parts) ? g.parts : []).filter((p) => PART[p]);
      return { id: g.id, parts: parts.length ? [...new Set(parts)] : [...ALL_PARTS] };
    });
  if (both(list, 'lose', 'gain')) list = list.filter((g) => g.id !== 'gain');
  list = list.slice(0, MAX_GOALS);
  if (!list.length) return null;
  const gear = Array.isArray(raw.gear) ? (raw.gear.includes('gym') ? ['gym'] : GEAR.map((g) => g.id).filter((g) => raw.gear.includes(g))) : ['gym'];
  return { list, gear, level: [0, 1, 2].includes(raw.level) ? raw.level : 1 };
}
export const hasGoal = (goals, id) => Boolean(goals?.list?.some((g) => g.id === id));
export const weightGoalOf = (goals) => goals?.list?.map((g) => GOAL_BY_ID[g.id]?.scale).find(Boolean) || null; // 'down' | 'up' | null

const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
export const partsText = (parts) =>
  !parts?.length || parts.length >= ALL_PARTS.length ? 'all over' : parts.length === 1 ? lower(parts[0]) : `${parts.slice(0, -1).map(lower).join(', ')} and ${lower(parts[parts.length - 1])}`;
// 'Get stronger: chest and back'
export const goalName = (g) => (g.parts && g.parts.length < ALL_PARTS.length ? `${GOAL_BY_ID[g.id].name}: ${partsText(g.parts)}` : GOAL_BY_ID[g.id].name);
// what a plan made for them is called: 'Muscle + Speed'
export const planTitle = (goals) => {
  const words = (goals?.list || []).map((g) => (g.parts?.length === 1 ? `${g.parts[0]} strength` : GOAL_BY_ID[g.id].short));
  const all = words.join(' + ');
  return all.length <= 28 ? all : words.slice(0, 2).join(' + ').slice(0, 28);
};
export const goalsText = (goals) => (goals?.list || []).map(goalName).join(', ');
export const sameGoals = (a, b) => JSON.stringify(a?.list || null) === JSON.stringify(b?.list || null);
export const gearText = (gear) => (gear?.includes('gym') ? 'Full gym' : gear?.length ? GEAR.filter((g) => gear.includes(g.id)).map((g) => g.name).join(', ') : 'Just your body');

// ---------------------------------------------------------------- sets a week, for the Muscle Map
// What keeps everything ticking over...
const BASE = { Chest: [6, 12], Back: [8, 14], Shoulders: [6, 12], Quads: [6, 12], [HG]: [6, 12], Biceps: [4, 10], Triceps: [4, 10] };
// ...and what each goal wants on top. (Helpers count as half a set, like everywhere.)
const GROW = { Chest: [10, 18], Back: [12, 20], Shoulders: [10, 18], Quads: [10, 18], [HG]: [10, 18], Biceps: [6, 12], Triceps: [6, 12], Calves: [5, 12] };
const WANTS = {
  muscle: GROW,
  gain: GROW,
  lose: { Chest: [8, 14], Back: [8, 16], Shoulders: [8, 14], Quads: [8, 14], [HG]: [8, 14] },
  calis: { Back: [10, 18], Chest: [8, 16], Shoulders: [8, 14], Triceps: [6, 12], Core: [6, 12] },
  jump: { Quads: [10, 18], [HG]: [8, 16], Calves: [6, 14] },
  fast: { [HG]: [10, 18], Quads: [8, 16], Calves: [6, 14], Core: [5, 10] },
  cardio: { Core: [4, 10] },
  mobile: { Core: [4, 10] },
  posture: { Back: [12, 20], Shoulders: [8, 16], Core: [6, 12] },
  health: { Core: [4, 10], Calves: [3, 8] },
};
const STRONG = {
  Chest: { Chest: [10, 18] },
  Back: { Back: [12, 20] },
  Shoulders: { Shoulders: [10, 18] },
  Arms: { Biceps: [8, 16], Triceps: [8, 16] },
  Core: { Core: [8, 14] },
  Legs: { Quads: [10, 18], [HG]: [10, 18], Calves: [4, 10] },
  Glutes: { [HG]: [12, 20] },
};
const ALL_OVER = { Chest: [8, 16], Back: [8, 16], Shoulders: [8, 14], Quads: [8, 16], [HG]: [8, 16], Core: [4, 10] };
// Two days can't hold what five can, and somebody new grows on less
const BY_DAYS = { 1: 0.35, 2: 0.6, 3: 0.85 };
const BY_LEVEL = [0.8, 1, 1];

export function goalTargets(goals, days = 4) {
  if (!goals?.list?.length) return null;
  const out = {};
  const add = (map) =>
    Object.entries(map).forEach(([m, [lo, hi]]) => {
      const cur = out[m] || { min: 0, max: 0 };
      out[m] = { min: Math.max(cur.min, lo), max: Math.max(cur.max, hi) };
    });
  add(BASE);
  goals.list.forEach((g) => {
    if (g.id !== 'strong') add(WANTS[g.id]);
    else if (g.parts.length >= ALL_PARTS.length) add(ALL_OVER);
    else g.parts.forEach((p) => add(STRONG[p]));
  });
  const k = (BY_DAYS[days] || 1) * BY_LEVEL[goals.level ?? 1];
  Object.values(out).forEach((t) => {
    t.min = Math.max(2, Math.round(t.min * k));
    t.max = Math.max(t.min + 4, Math.round(t.max * Math.max(0.75, k)));
  });
  return out;
}
