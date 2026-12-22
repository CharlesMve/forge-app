// ============================================================================
// READY-MADE PLANS: three, four or five days. Every one hits each muscle hard
// enough at its own number of days (the Muscle Map's plan check agrees), and
// fits in about an hour.
// ============================================================================
const x = (id, targetSets, targetReps, restSec, g = null) => ({ id, targetSets, targetReps, restSec, supersetGroup: g, note: '' });
const warm = (name, detail, type = 'Mobility / Reps') => ({ name, detail, type });

export const STARTER_PLANS = [
  {
    id: 'full3',
    days: 3,
    name: 'Full body',
    pitch: 'The whole body every time. Miss a day and nothing falls behind.',
    routines: [
      {
        name: 'Full Body A', subtitle: 'Squat, bench, row', category: 'Custom', emoji: '🏋️',
        warmup: [warm('Easy bike or walk', '5 min', 'Run / Cardio')],
        exercises: [x('bb-back-squat', 3, '5-8', 180), x('bb-bench', 4, '6-8', 150), x('seated-cable-row', 4, '8-10', 120), x('seated-leg-curl', 3, '10-12', 75), x('db-lat-raise', 3, '12-15', 60, 'a'), x('cable-pushdown', 3, '10-12', 75, 'a'), x('standing-calf', 3, '10-15', 60)],
      },
      {
        name: 'Full Body B', subtitle: 'Hinge, press, pulldown', category: 'Custom', emoji: '⚡',
        warmup: [warm('Easy bike or walk', '5 min', 'Run / Cardio')],
        exercises: [x('bb-rdl', 3, '6-10', 150), x('seated-db-ohp', 3, '8-10', 120), x('lat-pulldown', 4, '8-12', 120), x('leg-press', 3, '10-12', 120), x('db-curl', 4, '10-12', 60, 'a'), x('cable-crunch', 4, '10-15', 60, 'a'), x('seated-calf', 3, '12-15', 60)],
      },
      {
        name: 'Full Body C', subtitle: 'Legs, incline, arms', category: 'Custom', emoji: '🔥',
        warmup: [warm('Easy bike or walk', '5 min', 'Run / Cardio')],
        exercises: [x('hack-squat', 3, '8-10', 150), x('incline-db-bench', 4, '8-12', 120), x('sa-db-row', 4, '8-12', 90), x('bb-hip-thrust', 3, '8-12', 120), x('cable-face-pulls', 3, '12-15', 60), x('hammer-curl', 3, '10-12', 60, 'a'), x('cable-oh-tri', 3, '10-12', 75, 'a')],
      },
    ],
  },
  {
    id: 'ul4',
    days: 4,
    name: 'Upper / Lower',
    pitch: 'Everything twice a week. The best mix of results and free days.',
    routines: [
      {
        name: 'Upper 1', subtitle: 'Heavy', category: 'Upper', emoji: '💪',
        warmup: [warm('Band pull-aparts', '2 × 15')],
        exercises: [x('bb-bench', 4, '5-8', 180), x('bb-row', 4, '6-8', 150), x('seated-db-ohp', 3, '8-10', 120), x('lat-pulldown', 3, '8-12', 120), x('bb-curl', 3, '8-12', 75, 'a'), x('cable-pushdown', 3, '10-12', 75, 'a')],
      },
      {
        name: 'Lower 1', subtitle: 'Squat', category: 'Lower', emoji: '🦵',
        warmup: [warm('Easy bike', '5 min', 'Run / Cardio')],
        exercises: [x('bb-back-squat', 4, '5-8', 180), x('bb-rdl', 3, '8-10', 150), x('leg-ext', 3, '10-15', 75), x('seated-leg-curl', 3, '10-12', 75), x('standing-calf', 4, '10-15', 60), x('hanging-leg-raise', 3, '8-15', 60)],
      },
      {
        name: 'Upper 2', subtitle: 'Volume', category: 'Upper', emoji: '🔥',
        warmup: [warm('Band pull-aparts', '2 × 15')],
        exercises: [x('incline-db-bench', 4, '8-12', 120), x('cs-db-row', 4, '8-12', 120), x('cable-lat-raise', 4, '12-15', 60), x('cable-face-pulls', 3, '12-15', 60), x('incline-db-curl', 3, '10-12', 75, 'a'), x('cable-oh-tri', 3, '10-12', 75, 'a')],
      },
      {
        name: 'Lower 2', subtitle: 'Hinge', category: 'Lower', emoji: '⚡',
        warmup: [warm('Easy bike', '5 min', 'Run / Cardio')],
        exercises: [x('conv-deadlift', 3, '4-6', 180), x('leg-press', 4, '8-12', 150), x('db-bss', 3, '8-10', 120), x('seated-leg-curl', 3, '10-15', 75), x('seated-calf', 4, '12-15', 60), x('cable-crunch', 3, '10-15', 60)],
      },
    ],
  },
  {
    id: 'ppl5',
    days: 5,
    name: 'Push, pull, legs and more',
    pitch: 'For when the gym is the plan. More sets, more variety.',
    routines: [
      {
        name: 'Push', subtitle: 'Chest, shoulders, triceps', category: 'Upper', emoji: '💥',
        warmup: [warm('Band pull-aparts', '2 × 15')],
        exercises: [x('bb-bench', 4, '5-8', 180), x('seated-db-ohp', 3, '8-10', 120), x('incline-db-bench', 3, '8-12', 120), x('db-lat-raise', 4, '12-15', 60, 'a'), x('cable-pushdown', 4, '10-12', 75, 'a')],
      },
      {
        name: 'Pull', subtitle: 'Back and biceps', category: 'Upper', emoji: '🧲',
        warmup: [warm('Dead hang', '2 × 20s')],
        exercises: [x('pullups', 4, '5-10', 150), x('bb-row', 4, '6-10', 150), x('seated-cable-row', 3, '10-12', 90), x('cable-face-pulls', 3, '12-15', 60, 'a'), x('bb-curl', 4, '8-12', 75, 'a')],
      },
      {
        name: 'Legs', subtitle: 'Quads, hamstrings, calves', category: 'Lower', emoji: '🦵',
        warmup: [warm('Easy bike', '5 min', 'Run / Cardio')],
        exercises: [x('bb-back-squat', 4, '5-8', 180), x('bb-rdl', 3, '8-10', 150), x('leg-press', 3, '10-12', 120), x('seated-leg-curl', 3, '10-12', 75), x('standing-calf', 4, '10-15', 60)],
      },
      {
        name: 'Upper', subtitle: 'Everything again, lighter', category: 'Upper', emoji: '🔥',
        warmup: [warm('Arm circles', '1 min')],
        exercises: [x('incline-bb-bench', 4, '6-10', 150), x('lat-pulldown', 4, '8-12', 120), x('cable-lat-raise', 3, '12-15', 60), x('hammer-curl', 3, '10-12', 60, 'a'), x('cable-oh-tri', 3, '10-12', 75, 'a')],
      },
      {
        name: 'Lower', subtitle: 'Hinge and abs', category: 'Lower', emoji: '⚡',
        warmup: [warm('Easy bike', '5 min', 'Run / Cardio')],
        exercises: [x('bb-hip-thrust', 4, '6-10', 150), x('hack-squat', 3, '8-12', 150), x('leg-ext', 3, '12-15', 75), x('seated-calf', 4, '12-15', 60), x('hanging-leg-raise', 3, '8-15', 60), x('cable-crunch', 3, '10-15', 60)],
      },
    ],
  },
];

// Fresh copies, ready to save as your days
export const plantPlan = (plan, seed = Date.now()) =>
  plan.routines.map((r, i) => ({
    ...r,
    id: `day-${seed}-${i}`,
    warmup: r.warmup.map((w, k) => ({ ...w, id: `wu-${seed}-${i}-${k}` })),
    exercises: r.exercises.map((e) => ({ ...e, supersetGroup: e.supersetGroup ? `ss-${seed}-${i}-${e.supersetGroup}` : null })),
    cooldown: [],
  }));
