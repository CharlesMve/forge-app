// ============================================================================
// EXERCISE DATA: what every lift trains, and how it's measured.
//
//  · creditsOf(ex): how much a set counts for each muscle. 1 for the main one,
//    ½ for each helper (that's how the research that fits growth best counts
//    them). Three muscles at most, and a muscle that barely works isn't listed.
//  · measureOf(ex): 'reps'   weight × reps
//                   'body'   your bodyweight, plus whatever you add, × reps
//                   'assist' a machine that helps you (less help is better)
//                   'time'   held for seconds
//                   'carry'  weight held or moved for seconds
// ============================================================================
import { normalizeMuscle } from './muscleNames.js';

const HG = 'Hamstrings/Glutes';
// one main muscle, and up to two that really share the work
const c = (main, ...helpers) => Object.fromEntries([[main, 1], ...helpers.slice(0, 2).map((m) => [m, 0.5])]);

// By movement. (Helpers are listed most worked first.)
const BY_PATTERN = {
  'h-press': c('Chest', 'Triceps', 'Shoulders'),
  'incline-press': c('Chest', 'Shoulders', 'Triceps'),
  dip: c('Chest', 'Triceps', 'Shoulders'),
  fly: c('Chest'),
  row: c('Back', 'Biceps'),
  'v-pull': c('Back', 'Biceps'),
  pullover: c('Back'),
  shrug: c('Back'),
  'v-press': c('Shoulders', 'Triceps'),
  'rear-delt': c('Shoulders', 'Back'),
  'lat-raise': c('Shoulders'),
  'front-raise': c('Shoulders'),
  'upright-row': c('Shoulders', 'Back'),
  curl: c('Biceps'),
  'tri-ext': c('Triceps'),
  'tri-press': c('Triceps', 'Chest'),
  forearm: c('Forearms'),
  grip: c('Forearms'),
  carry: c('Forearms', 'Back', 'Core'),
  'core-anti': c('Core'),
  'core-flex': c('Core'),
  'core-rot': c('Core'),
  squat: c('Quads', HG),
  lunge: c('Quads', HG),
  'leg-press': c('Quads', HG),
  'leg-ext': c('Quads'),
  hinge: c(HG, 'Back'),
  'hip-thrust': c(HG),
  'leg-curl': c(HG),
  'back-ext': c(HG, 'Back'),
  'glute-iso': c(HG),
  adduction: c(HG),
  calf: c('Calves'),
  jump: c('Quads', HG, 'Calves'),
  sprint: c(HG, 'Quads', 'Calves'),
  throw: c('Chest', 'Triceps', 'Shoulders'),
};

// The ones their movement alone doesn't describe
const BY_ID = {
  // ---- pressing. A short range, a decline or a squeeze takes the front delts out of it
  'cg-bb-bench': c('Triceps', 'Chest', 'Shoulders'),
  'decline-bb-bench': c('Chest', 'Triceps'),
  'decline-db-press': c('Chest', 'Triceps'),
  'floor-press': c('Chest', 'Triceps'),
  'db-floor-press': c('Chest', 'Triceps'),
  'db-squeeze-press': c('Chest', 'Triceps'),
  'bench-dips': c('Triceps', 'Shoulders'),
  'tricep-dips': c('Triceps', 'Chest', 'Shoulders'),
  'landmine-press': c('Shoulders', 'Chest', 'Triceps'),
  'cuban-press': c('Shoulders'),
  // ---- rows with the elbows out hit the rear delts too
  'pendlay-row': c('Back', 'Biceps', 'Shoulders'),
  'bb-row': c('Back', 'Biceps', 'Shoulders'),
  'cs-db-row': c('Back', 'Biceps', 'Shoulders'),
  'seal-row': c('Back', 'Biceps', 'Shoulders'),
  'cs-tbar-row': c('Back', 'Biceps', 'Shoulders'),
  'meadows-row': c('Back', 'Biceps', 'Shoulders'),
  'wide-cable-row': c('Back', 'Biceps', 'Shoulders'),
  'db-pullover': c('Back', 'Chest'),
  'rack-pull': c('Back', HG, 'Forearms'),
  hyperextension: c('Back', HG),
  superman: c('Back', HG),
  // ---- shoulders: a fly is all rear delt, a pull brings the upper back in
  'rear-delt-fly': c('Shoulders'),
  'reverse-pec-deck': c('Shoulders'),
  'cable-rear-delt': c('Shoulders'),
  'cable-y-raise': c('Shoulders', 'Back'),
  'incline-y-raise': c('Shoulders', 'Back'),
  // ---- thumbs-up curls are half forearm
  'hammer-curl': c('Biceps', 'Forearms'),
  'cross-body-hammer': c('Biceps', 'Forearms'),
  'rope-hammer-curl': c('Biceps', 'Forearms'),
  'zottman-curl': c('Biceps', 'Forearms'),
  'reverse-curl': c('Forearms', 'Biceps'),
  // ---- core
  'suitcase-carry': c('Core', 'Forearms'),
  // ---- legs
  'spanish-squat': c('Quads'),
  'wall-sit': c('Quads'),
  'zercher-squat': c('Quads', HG, 'Core'),
  'curtsy-lunge': c(HG, 'Quads'),
  'sled-push': c('Quads', HG, 'Calves'),
  // ---- throws and jumps that aren't about what the rest of their kind are
  'mb-slam': c('Back', 'Core', 'Shoulders'),
  'mb-side-throw': c('Core', 'Shoulders'),
  'sl-hops': c('Calves', 'Quads'),
  'line-hops': c('Calves', 'Quads'),
  'sled-sprints': c('Quads', HG, 'Calves'),
  'wall-drives': c('Quads', 'Core', 'Calves'),
  'power-clean': c(HG, 'Quads', 'Back'),
  'db-snatch': c(HG, 'Shoulders', 'Quads'),
  'tuck-front-lever': c('Back', 'Core'),
  // ---- hinges that start from the floor use the quads as well
  'conv-deadlift': c(HG, 'Back', 'Quads'),
  'deficit-deadlift': c(HG, 'Back', 'Quads'),
  'sumo-deadlift': c(HG, 'Quads', 'Back'),
  'kb-deadlift': c(HG, 'Quads'),
  'cable-pull-through': c(HG),
  'sl-rdl': c(HG),
  'b-stance-rdl': c(HG),
};

export function creditsOf(ex) {
  if (!ex) return {};
  const known = BY_ID[ex.id] || (ex.recognizedAs && BY_ID[ex.recognizedAs]);
  if (known) return known;
  const own = normalizeMuscle(ex.muscle);
  if (ex.helpers) return c(own, ...ex.helpers);
  const byMove = BY_PATTERN[ex.pattern];
  if (!byMove) return { [own]: 1 };
  // what it's filed under is always the main one
  return byMove[own] === 1 ? byMove : c(own, ...Object.keys(byMove).filter((m) => m !== own));
}
// [{ m: 'Chest', main: true }, { m: 'Triceps', main: false }]: main first, then what helps most
export const musclesOf = (ex) => Object.entries(creditsOf(ex)).map(([m, k]) => ({ m, main: k === 1 }));

// ---------------------------------------------------------------- how it's measured
const TIMED = new Set(['plank', 'side-plank', 'dead-hang', 'hollow-hold', 'superman', 'wall-sit', 'l-sit', 'stir-the-pot', 'mountain-climbers', 'wall-handstand', 'tuck-front-lever', 'accel-sprints', 'flying-sprints', 'hill-sprints', 'shuttle-runs', 'sled-sprints', 'wall-drives']);
const CARRIED = new Set(['farmers-carry', 'suitcase-carry', 'sled-push', 'plate-pinch']);
const ASSISTED = new Set(['assisted-dips', 'assisted-pullups']);
const TIMED_NAME = /\b(plank|dead ?hang|hollow (body )?hold|wall ?sit|l-?sit|isometric|iso hold|handstand hold)\b/i;
const CARRY_NAME = /\b(carry|farmer'?s walk|sled (push|pull|drag)|yoke)\b/i;
const ASSIST_NAME = /\bassisted\b/i;

export function measureOf(ex) {
  if (!ex) return 'reps';
  if (ex.prepOnly) return ex.prep.secs ? 'time' : 'body';
  const id = ex.recognizedAs || ex.id;
  if (TIMED.has(id)) return 'time';
  if (CARRIED.has(id)) return 'carry';
  if (ASSISTED.has(id)) return 'assist';
  const custom = String(ex.id).startsWith('custom');
  if (custom) {
    if (TIMED_NAME.test(ex.name)) return 'time';
    if (CARRY_NAME.test(ex.name)) return 'carry';
    if (ASSIST_NAME.test(ex.name)) return 'assist';
  }
  if (ex.equipment === 'Bodyweight' || ex.equipment === 'Weighted BW') return 'body';
  return 'reps';
}
// Jumps, throws and sprints are about how good each one is, never about doing more of them or going on for longer
export const isPower = (ex) => ['jump', 'throw', 'sprint'].includes(ex?.pattern);
export const isTimed = (ex) => ['time', 'carry'].includes(measureOf(ex));
// A sensible target for a lift nobody has planned yet (seconds, for the ones you hold)
export const repsFor = (ex) => (ex?.prepOnly ? String(ex.prep.secs || ex.prep.reps) : ex?.pattern === 'sprint' ? '10-20' : isPower(ex) ? '3-5' : isTimed(ex) ? '30-60' : ex?.compound ? '6-10' : '8-12');
// ...and when one lift stands in for another: keep the plan's reps, unless one is held and the other isn't
export const swapReps = (from, to, planned) => (isTimed(from) === isTimed(to) ? planned : repsFor(to));

// How much of you a bodyweight lift moves
const BODY_SHARE = {
  pullups: 1, chinups: 1, 'neutral-pullups': 1, 'weighted-pullups': 1, 'weighted-chinups': 1, 'assisted-pullups': 1,
  'weighted-dips': 1, 'bw-dips': 1, 'tricep-dips': 1, 'assisted-dips': 1, 'bench-dips': 0.6,
  pushups: 0.65, 'weighted-pushups': 0.65, 'deficit-pushups': 0.65, 'diamond-pushups': 0.65, 'incline-pushups': 0.5,
  'inverted-row': 0.6, 'pistol-squat': 0.85, 'sissy-squat': 0.7, 'nordic-curl': 0.65, 'sl-hip-thrust': 0.55, 'frog-pump': 0.4,
  'negative-pullups': 1, 'archer-pullups': 1, 'muscle-ups': 1, 'pike-pushups': 0.6, 'wall-hspu': 0.9, 'table-row': 0.6, 'bw-curl': 0.5, 'bw-tri-ext': 0.45, 'sliding-leg-curl': 0.45, 'clap-pushups': 0.65,
  hyperextension: 0.5, 'hip-ext-45': 0.5, 'dragon-flag': 0.6, 'hanging-leg-raise': 0.35, 'lying-leg-raise': 0.3, 'v-ups': 0.4,
  situp: 0.45, 'decline-situp': 0.45, crunch: 0.25, 'reverse-crunch': 0.25, 'bicycle-crunch': 0.2, 'dead-bug': 0.15, 'tibialis-raise': 0.1,
};
const SHARE_BY_PATTERN = { 'v-pull': 1, dip: 1, 'h-press': 0.65, 'incline-press': 0.65, 'tri-press': 0.65, row: 0.6, squat: 0.85, lunge: 0.85, 'core-flex': 0.35, 'core-rot': 0.2, 'core-anti': 0.2, calf: 1, jump: 0.6, sprint: 0, throw: 0 };
export const bodyShare = (ex) => {
  if (ex?.prepOnly) return 0; // (a stretch doesn't lift anything)
  const id = ex?.recognizedAs || ex?.id;
  return BODY_SHARE[id] ?? SHARE_BY_PATTERN[ex?.pattern] ?? 0.5;
};
