// ============================================================================
// MUSCLE NAMES: the ten groups everything is counted in, and the nicknames
// people (or imported plans) use for them
// ============================================================================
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

export const muscleLabel = (m) => (m === 'Hamstrings/Glutes' ? 'Hams & glutes' : m);

export const muscleSort = (a, b) => {
  const ia = MUSCLE_ORDER.indexOf(a);
  const ib = MUSCLE_ORDER.indexOf(b);
  if (ia === -1 && ib === -1) return a.localeCompare(b);
  if (ia === -1) return 1;
  if (ib === -1) return -1;
  return ia - ib;
};
