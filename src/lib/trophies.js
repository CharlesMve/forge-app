// ============================================================================
// TROPHIES: every lift you've done is a little statue of you doing it, cast in
// bronze, silver, gold, platinum or diamond by how many times you have. The
// statue is one moment out of the lift's own drawing (see castLift in howTo.js);
// this says which moment, and what's engraved under it. lib/relief.js casts it.
// ============================================================================
import { castLift, howTo } from './howTo.js';
import { normalizeMuscle } from './muscleNames.js';

// the moment that looks most like the lift (0 the start, 1 the far end). Most are best near the far end
const MOMENT = {
  'bb-bench': 0, 'db-bench': 0, 'incline-bb-bench': 0, 'incline-db-bench': 0, 'smith-bench': 0, 'decline-bb-bench': 0, 'decline-db-press': 0, 'floor-press': 0, 'db-floor-press': 0, 'smith-incline': 0, 'cg-bb-bench': 0,
  pushups: 0.1, 'incline-pushups': 0.1, 'deficit-pushups': 0.1, 'diamond-pushups': 0.1, 'leg-press': 0.3, 'conv-deadlift': 0.3, 'kb-deadlift': 0.2, skullcrusher: 0.2, 'db-skullcrusher': 0.1, 'db-pullover': 0.5, 'step-up': 0.5, 'cross-body-hammer': 1, 'bb-row': 1, superman: 1, 'hollow-hold': 1,
};
// a lift that has no drawing of its own yet stands in for its closest relative
const KIN = {
  'paused-bench': 'bb-bench', 'larsen-press': 'bb-bench', 'spoto-press': 'bb-bench', 'guillotine-press': 'bb-bench', 'db-squeeze-press': 'db-bench', 'weighted-pushups': 'pushups', 'seated-cable-fly': 'cable-fly', 'svend-press': 'plate-front-raise',
  'yates-row': 'bb-row', 'meadows-row': 'tbar-row', 'machine-pulldown': 'lat-pulldown', 'kelso-shrug': 'db-shrug',
  'btn-press': 'strict-ohp', 'z-press': 'seated-bb-ohp', 'kb-press': 'standing-db-ohp', 'lean-away-lat-raise': 'db-lat-raise', 'btb-cable-lat-raise': 'cable-lat-raise', 'cable-y-raise': 'cable-rear-delt', 'incline-y-raise': 'cs-db-row', 'lu-raise': 'db-lat-raise', 'cable-upright-row': 'upright-row', 'cuban-press': 'db-upright-row',
  'bb-21s': 'bb-curl', 'waiter-curl': 'goblet-squat', 'jm-press': 'cg-bb-bench', 'tate-press': 'db-skullcrusher', 'machine-tri-ext': 'dip-machine', 'plate-pinch': 'farmers-carry', 'wrist-roller': 'plate-front-raise',
  woodchop: 'high-low-cable-fly', 'landmine-rotation': 'landmine-press', 'suitcase-carry': 'farmers-carry', 'l-sit': 'captains-chair', 'dragon-flag': 'lying-leg-raise', 'stir-the-pot': 'plank',
  'pause-squat': 'bb-back-squat', 'ssb-squat': 'bb-back-squat', 'zercher-squat': 'bb-front-squat', 'pendulum-squat': 'hack-squat', 'belt-squat': 'goblet-squat', 'v-squat': 'hack-squat', 'heel-elevated-squat': 'goblet-squat', 'sa-leg-press': 'leg-press', 'sa-leg-ext': 'leg-ext', 'smith-split-squat': 'smith-squat', 'sissy-squat': 'split-squat', 'spanish-squat': 'wall-sit', 'pistol-squat': 'curtsy-lunge', 'sled-push': 'landmine-press',
  'nordic-curl': 'ab-wheel', 'deficit-deadlift': 'conv-deadlift', 'snatch-grip-dl': 'sumo-deadlift', sldl: 'bb-rdl', 'b-stance-rdl': 'db-rdl', 'reverse-hyper': 'hyperextension', 'hip-ext-45': 'hyperextension', 'machine-hip-thrust': 'bb-hip-thrust', 'smith-hip-thrust': 'bb-hip-thrust', 'sl-hip-thrust': 'glute-bridge', 'frog-pump': 'glute-bridge', 'machine-glute-kickback': 'cable-glute-kickback', 'standing-leg-curl': 'seated-leg-curl', 'sb-leg-curl': 'glute-bridge',
  'donkey-calf': 'standing-calf', 'tibialis-raise': 'sl-calf',
};
// one you made up yourself: by what it's done with and what it works
const LIKE = {
  Chest: { Barbell: 'bb-bench', Dumbbell: 'db-bench', Cable: 'cable-fly', Machine: 'machine-chest-press', 'Smith Machine': 'smith-bench', any: 'pushups' },
  Back: { Barbell: 'bb-row', Dumbbell: 'sa-db-row', Cable: 'seated-cable-row', Machine: 'lat-pulldown', any: 'pullups' },
  Shoulders: { Barbell: 'strict-ohp', Dumbbell: 'standing-db-ohp', Cable: 'cable-lat-raise', Machine: 'machine-shoulder-press', 'Smith Machine': 'smith-ohp', any: 'db-lat-raise' },
  Biceps: { Barbell: 'bb-curl', 'EZ Bar': 'preacher-curl', Cable: 'cable-curl', Machine: 'machine-preacher-curl', any: 'db-curl' },
  Triceps: { Barbell: 'skullcrusher', Dumbbell: 'db-oh-tri', Machine: 'dip-machine', Bodyweight: 'tricep-dips', any: 'cable-pushdown' },
  Forearms: { any: 'farmers-carry' },
  Core: { Cable: 'cable-crunch', Machine: 'machine-crunch', any: 'situp' },
  Quads: { Barbell: 'bb-back-squat', Machine: 'leg-press', 'Smith Machine': 'smith-squat', any: 'goblet-squat' },
  'Hamstrings/Glutes': { Barbell: 'conv-deadlift', Machine: 'seated-leg-curl', Kettlebell: 'kb-swing', Cable: 'cable-pull-through', any: 'db-rdl' },
  Calves: { 'Smith Machine': 'smith-calf', any: 'standing-calf' },
};
export const statueOf = (ex) => {
  const like = LIKE[normalizeMuscle(ex?.muscle)] || {};
  const id = [ex?.id, KIN[ex?.id], ex?.recognizedAs, KIN[ex?.recognizedAs], like[ex?.equipment], like.any].find((x) => x && howTo(x)) || 'db-curl';
  return { id, u: MOMENT[id] ?? 0.8 };
};

export const castTrophy = (ex, look) => {
  const { id, u } = statueOf(ex);
  return castLift(id, [u], look).then((all) => all[0]);
};
// the whole lift, for one that moves: there in REP steps (it comes back the same way)
export const REP = 9;
export const castRep = (ex, look) => castLift(statueOf(ex).id, Array.from({ length: REP }, (_, i) => i / (REP - 1)), look);

// what's engraved on its plate: the name, short enough for two lines
const OWN = { 'bb-curl': 'Barbell Curl', 'conv-deadlift': 'Deadlift', 'seated-leg-curl': 'Leg Curl' };
export const plateName = (ex) => {
  if (OWN[ex?.id]) return OWN[ex.id];
  // (a barbell goes without saying: the dumbbell, cable and machine ones say so)
  const t = (String(ex?.name || '').split(/\s*[(/]/)[0].trim() || String(ex?.name || '')).replace(/^(.*\b)?Barbell\s+(?=\S)/, '$1');
  if (t.length < 17) return t;
  return t.replace(/\bDumbbell\b/, 'DB').replace('Smith Machine', 'Smith').replace('Single-Arm', '1-Arm').replace('Single-Leg', '1-Leg').replace('Overhead Tricep Ext.', 'Overhead Extension').replace('Tricep Extension', 'Extension').replace('Behind-the-Back Cable Lateral', 'Behind-Back Cable Raise');
};
