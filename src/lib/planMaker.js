// ============================================================================
// PLAN MAKER: your goals, how many days, what you've got and how long you've
// been at it, turned into a week of days. About an hour each.
//
//   makePlan({ goals, days, turn }) -> [{ name, subtitle, category, emoji, exercises, warmup, cooldown }]
//   `turn` picks the next lifts that would do the same job ("Try other lifts").
//
// How it works: a week starts from a shape that fits the number of days, your
// goals decide what goes first and how heavy, then sets are added wherever a
// muscle is short of what your goals ask of it (goalTargets), and taken off
// wherever there's more than there's time for.
// ============================================================================
import { LIBRARY_BY_ID, isCompound } from './exerciseLibrary.js';
import { creditsOf, isPower, isTimed } from './exerciseData.js';
import { estimateMinutes } from './dayIdentity.js';
import { ALL_PARTS, goalTargets, hasGoal } from './goals.js';
import { moveFor, suggestPrep } from './prep.js';

const HG = 'Hamstrings/Glutes';
const meta = (id) => LIBRARY_BY_ID[id];
export const PLAN_DAYS = [2, 3, 4, 5, 6];
const LONGEST = 70; // minutes, warm-up and stretches in it
const AIM = 62;
const MOST_LIFTS = 7;

// ---------------------------------------------------------------- what would do for each job
// Best first. `id@1` needs some experience, `id@2` a lot, and `id@0-1` is one you grow out of. (What each one needs to be there: needs().)
const JOBS = {
  squat: 'bb-back-squat@1 hack-squat leg-press goblet-squat pendulum-squat@1 bb-front-squat@2 heel-elevated-squat belt-squat@1 pistol-squat@2 shrimp-squat@2 assisted-pistol@1-1 bw-bss bw-step-up@0-1',
  squatHeavy: 'bb-back-squat bb-front-squat@2 box-squat@1 pause-squat@1 hack-squat leg-press goblet-squat pistol-squat@2 shrimp-squat@2 assisted-pistol@1-1 bw-bss bw-step-up@0-1',
  hinge: 'bb-rdl@1 db-rdl conv-deadlift@1 b-stance-rdl@1 kb-swing@1 kb-deadlift@0-1 sl-hip-thrust',
  hingeHeavy: 'conv-deadlift sumo-deadlift@1 bb-rdl db-rdl kb-deadlift@0-1 sl-rdl@1 sl-hip-thrust',
  thrust: 'bb-hip-thrust@1 machine-hip-thrust smith-hip-thrust cable-pull-through sl-hip-thrust',
  lunge: 'db-bss@1 walking-lunge reverse-lunge step-up split-squat bw-bss bw-step-up@0-1',
  quad: 'leg-ext sa-leg-ext@1 sissy-squat@2 spanish-squat wall-sit',
  ham: 'seated-leg-curl standing-leg-curl nordic-curl@2 sb-leg-curl sliding-leg-curl',
  calf: 'standing-calf seated-calf leg-press-calf smith-calf sl-calf bw-calf',
  press: 'bb-bench@1 db-bench machine-chest-press smith-bench@1 paused-bench@2 weighted-dips@2 db-floor-press deficit-pushups@1 archer-pushups@2 pushups incline-pushups@0-0',
  pressHeavy: 'bb-bench paused-bench@1 db-bench cg-bb-bench@1 machine-chest-press weighted-pushups@1 archer-pushups@2 db-floor-press deficit-pushups@1 pushups',
  incline: 'incline-db-bench incline-bb-bench@1 incline-machine-press smith-incline@1 decline-pushups@1 pushups incline-pushups@0-0',
  overhead: 'seated-db-ohp machine-shoulder-press strict-ohp@1 arnold-press@1 standing-db-ohp kb-press wall-hspu@2 pike-pushups',
  overheadHeavy: 'strict-ohp seated-bb-ohp@1 push-press@1 seated-db-ohp standing-db-ohp kb-press wall-hspu@2 pike-pushups',
  fly: 'cable-fly pec-deck low-high-cable-fly@1 db-fly',
  row: 'seated-cable-row cs-db-row bb-row@1 machine-row cs-tbar-row sa-db-row wide-cable-row@1 inverted-row table-row',
  rowHeavy: 'bb-row pendlay-row@1 tbar-row@1 cs-tbar-row cs-db-row sa-db-row inverted-row table-row',
  pull: 'lat-pulldown cg-pulldown pullups@1 assisted-pullups@0-0 neutral-pullups@1 chinups@1 band-pullups@0-1 negative-pullups@0-0 sa-db-row db-pullover table-row',
  pullHeavy: 'weighted-pullups@2 pullups@1 weighted-chinups@2 chinups@1 lat-pulldown assisted-pullups@0-0 band-pullups@0-1 negative-pullups@0-0 sa-db-row db-pullover table-row',
  side: 'db-lat-raise cable-lat-raise machine-lat-raise lean-away-lat-raise@1 btb-cable-lat-raise@2',
  rear: 'cable-face-pulls reverse-pec-deck cable-rear-delt rear-delt-fly band-pull-apart',
  curl: 'incline-db-curl@1 cable-curl db-curl bb-curl hammer-curl preacher-curl bayesian-curl@1 concentration-curl bw-curl',
  tri: 'rope-pushdown cable-oh-tri cable-pushdown skullcrusher@1 db-oh-tri db-skullcrusher bench-dips@0-1 bw-tri-ext diamond-pushups@1',
  abs: 'cable-crunch hanging-leg-raise@1 machine-crunch captains-chair reverse-crunch lying-leg-raise v-ups@1 bicycle-crunch',
  brace: 'pallof-press ab-wheel@1 side-plank dead-bug@0-1 hollow-hold@1 plank',
  carry: 'farmers-carry suitcase-carry',
  // ---- calisthenics
  cPull: 'pullups@1 chinups@1 archer-pullups@2 assisted-pullups@0-0 band-pullups@0-1 negative-pullups@0-0 weighted-pullups@2 sa-db-row db-pullover table-row',
  cRow: 'inverted-row tuck-front-lever@2 table-row',
  cPress: 'bw-dips@1 pseudo-planche-pushups@2 archer-pushups@2 pushups deficit-pushups@1 assisted-dips@0-0 decline-pushups@1 incline-pushups@0-0',
  cOver: 'wall-hspu@2 pike-pushups',
  cLegs: 'pistol-squat@2 shrimp-squat@2 assisted-pistol@1-1 bw-bss bw-step-up@0-1',
  cHam: 'nordic-curl@2 sliding-leg-curl sl-hip-thrust',
  cCore: 'hanging-leg-raise@1 l-sit@1 hollow-hold dragon-flag@2 lying-leg-raise v-ups@1 reverse-crunch',
  cSkill: 'muscle-ups@2 wall-handstand tuck-front-lever@2',
  // ---- jumps, throws and sprints
  jumpUp: 'box-jump vertical-jump depth-jump@2 trapbar-jump@2 squat-jump tuck-jump@1 hurdle-hops@1',
  jumpOut: 'broad-jump skater-jump bounds@1 split-jump@1 sl-hops@1',
  bounce: 'line-hops sl-hops@1 hurdle-hops@1',
  throw: 'mb-chest-throw mb-slam mb-side-throw clap-pushups@1',
  explode: 'power-clean@2 kb-swing@1 db-snatch@2 trapbar-jump@1 db-squat-jump@1 squat-jump',
  sprint: 'accel-sprints hill-sprints flying-sprints@1 sled-sprints@1 shuttle-runs',
};
const LIST = Object.fromEntries(Object.entries(JOBS).map(([k, s]) => [k, s.split(' ').map((x) => x.split('@')).map(([id, lvl = '0-2']) => ({ id, level: Number(lvl[0]), upTo: Number(lvl[2] ?? 2) }))]));

// What has to be there for each one, on top of what the lift library calls it
const HOME = { Dumbbell: 'db', Kettlebell: 'kb', Band: 'band', Bodyweight: '' };
const ALSO = {
  'db-bench': ['bench'], 'incline-db-bench': ['bench'], 'cs-db-row': ['bench'], 'incline-db-curl': ['bench'], 'seated-db-ohp': ['bench'], 'arnold-press': ['bench'], 'db-fly': ['bench'], 'db-skullcrusher': ['bench'],
  'bench-dips': ['bench'], 'db-pullover': ['bench'],
  pullups: ['bar'], chinups: ['bar'], 'neutral-pullups': ['bar'], 'archer-pullups': ['bar'], 'negative-pullups': ['bar'], 'band-pullups': ['bar', 'band'], 'muscle-ups': ['bar'], 'tuck-front-lever': ['bar'], 'hanging-leg-raise': ['bar'],
  'inverted-row': ['gym'], 'bw-dips': ['gym'], 'bw-curl': ['bar'], 'weighted-pushups': ['gym'], 'hyperextension': ['gym'], 'depth-jump': ['gym'], 'box-jump': ['gym'], 'hurdle-hops': ['gym'],
  'spanish-squat': ['band'],
};
const has = (id, gear) => {
  if (gear.includes('gym')) return !['table-row', 'negative-pullups', 'band-pullups', 'db-pullover'].includes(id);
  const main = HOME[meta(id).equipment];
  if (main === undefined || (main && !gear.includes(main))) return false;
  return (ALSO[id] || []).every((g) => gear.includes(g));
};

// ---------------------------------------------------------------- the shape of a week
// Each spot is a job and its sets; the first ones are what the day's about.
const s = (job, sets) => ({ job, sets });
const SHAPES = {
  2: [
    { kind: 'full', spots: [s('squat', 4), s('press', 4), s('row', 4), s('ham', 3), s('side', 3), s('tri', 2)] },
    { kind: 'full', spots: [s('hinge', 4), s('overhead', 3), s('pull', 4), s('lunge', 3), s('incline', 3), s('curl', 2)] },
  ],
  3: [
    { kind: 'full', spots: [s('squat', 4), s('press', 4), s('row', 4), s('ham', 3), s('side', 3), s('tri', 2)] },
    { kind: 'full', spots: [s('hinge', 3), s('overhead', 3), s('pull', 4), s('lunge', 3), s('curl', 3), s('calf', 3)] },
    { kind: 'full', spots: [s('squat', 3), s('incline', 4), s('row', 4), s('thrust', 3), s('rear', 3), s('tri', 3)] },
  ],
  4: [
    { kind: 'upper', spots: [s('press', 4), s('row', 4), s('overhead', 3), s('pull', 3), s('curl', 3), s('tri', 3)] },
    { kind: 'lower', spots: [s('squat', 4), s('hinge', 3), s('quad', 3), s('ham', 3), s('calf', 3), s('abs', 3)] },
    { kind: 'upper', spots: [s('incline', 4), s('pull', 4), s('side', 3), s('row', 3), s('curl', 3), s('tri', 3)] },
    { kind: 'lower', spots: [s('hinge', 4), s('squat', 3), s('lunge', 3), s('ham', 3), s('calf', 3), s('brace', 3)] },
  ],
  5: [
    { kind: 'push', spots: [s('press', 4), s('overhead', 3), s('incline', 3), s('side', 3), s('tri', 3)] },
    { kind: 'pull', spots: [s('pull', 4), s('row', 4), s('rear', 3), s('curl', 3), s('abs', 3)] },
    { kind: 'lower', spots: [s('squat', 4), s('hinge', 3), s('quad', 3), s('ham', 3), s('calf', 3)] },
    { kind: 'upper', spots: [s('incline', 3), s('row', 3), s('side', 3), s('pull', 3), s('curl', 3), s('tri', 3)] },
    { kind: 'lower', spots: [s('thrust', 3), s('squat', 3), s('lunge', 3), s('ham', 3), s('calf', 3), s('brace', 3)] },
  ],
  6: [
    { kind: 'push', spots: [s('press', 4), s('overhead', 3), s('fly', 3), s('side', 3), s('tri', 3)] },
    { kind: 'pull', spots: [s('row', 4), s('pull', 3), s('rear', 3), s('curl', 3), s('abs', 3)] },
    { kind: 'lower', spots: [s('squat', 4), s('hinge', 3), s('quad', 3), s('ham', 3), s('calf', 3)] },
    { kind: 'push', spots: [s('incline', 4), s('overhead', 3), s('side', 3), s('tri', 3)] },
    { kind: 'pull', spots: [s('pull', 4), s('row', 3), s('rear', 3), s('curl', 3)] },
    { kind: 'lower', spots: [s('hinge', 3), s('squat', 3), s('lunge', 3), s('ham', 3), s('calf', 3), s('brace', 3)] },
  ],
};
// With next to nothing at home there aren't enough lifts for a whole push day or a whole pull day
const UP = [s('press', 4), s('row', 4), s('overhead', 3), s('pull', 3), s('tri', 3), s('abs', 3)];
const LOW = [s('squat', 4), s('thrust', 4), s('lunge', 3), s('ham', 3), s('calf', 4), s('brace', 3)];
const BARE = {
  4: [{ kind: 'upper', spots: UP }, { kind: 'lower', spots: LOW }, { kind: 'upper', spots: UP }, { kind: 'lower', spots: LOW }],
  5: [{ kind: 'upper', spots: UP }, { kind: 'lower', spots: LOW }, SHAPES[3][1], { kind: 'upper', spots: UP }, { kind: 'lower', spots: LOW }],
  6: [{ kind: 'upper', spots: UP }, { kind: 'lower', spots: LOW }, { kind: 'upper', spots: UP }, { kind: 'lower', spots: LOW }, { kind: 'upper', spots: UP }, { kind: 'lower', spots: LOW }],
};
const CALIS = { press: 'cPress', incline: 'cPress', overhead: 'cOver', pull: 'cPull', row: 'cRow', squat: 'cLegs', lunge: 'cLegs', ham: 'cHam', abs: 'cCore', brace: 'cCore' };
const HEAVY = { squat: 'squatHeavy', hinge: 'hingeHeavy', press: 'pressHeavy', overhead: 'overheadHeavy', row: 'rowHeavy', pull: 'pullHeavy' };
// which big job is about which part, and what to put in when a muscle's still short
const PART_JOBS = { Chest: ['press', 'incline'], Back: ['row', 'pull'], Shoulders: ['overhead'], Legs: ['squat', 'hinge'], Glutes: ['hinge', 'thrust'] };
const MORE = { Chest: ['incline', 'press', 'fly'], Back: ['row', 'pull'], Shoulders: ['side', 'rear', 'overhead'], Quads: ['quad', 'lunge', 'squat'], [HG]: ['ham', 'thrust', 'hinge'], Biceps: ['curl'], Triceps: ['tri'], Calves: ['calf'], Core: ['abs', 'brace'] };
const FITS = { full: null, upper: ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Core'], push: ['Chest', 'Shoulders', 'Triceps', 'Core'], pull: ['Back', 'Biceps', 'Shoulders', 'Core'], lower: ['Quads', HG, 'Calves', 'Core'] };
const BIG_JOBS = ['squat', 'hinge', 'press', 'overhead', 'row', 'pull', 'incline', 'thrust', 'lunge'];

// ---------------------------------------------------------------- how each one's done
function dose(ex, { job, heavy, goals, first }) {
  const lvl = goals.level;
  if (ex.pattern === 'sprint') return { targetReps: ex.id === 'shuttle-runs' ? '15-20' : '8-12', restSec: 120 };
  if (isPower(ex)) return { targetReps: ex.id === 'line-hops' ? '15-20' : '3-5', restSec: job === 'bounce' ? 60 : 90 };
  if (job === 'explode') return { targetReps: ex.id === 'kb-swing' ? '10-12' : '3-5', restSec: 120 };
  if (isTimed(ex)) return ['l-sit', 'tuck-front-lever', 'wall-handstand', 'hollow-hold'].includes(ex.id) ? { targetReps: lvl ? '15-30' : '10-20', restSec: 75 } : ex.pattern === 'carry' ? { targetReps: '30-45', restSec: 75 } : { targetReps: '30-60', restSec: 60 };
  if (job === 'calf') return { targetReps: '10-15', restSec: 60 };
  if (['abs', 'brace', 'cCore'].includes(job)) return { targetReps: ex.id === 'dragon-flag' ? '3-6' : '10-15', restSec: 60 };
  if (['negative-pullups', 'archer-pullups', 'muscle-ups', 'nordic-curl', 'wall-hspu'].includes(ex.id)) return { targetReps: ex.id === 'muscle-ups' ? '2-5' : '3-6', restSec: 120 };
  const body = ex.equipment === 'Bodyweight' || ex.equipment === 'Weighted BW';
  if (isCompound(ex)) {
    if (heavy && !body) return lvl === 0 ? { targetReps: '5-8', restSec: 150 } : { targetReps: first ? '3-5' : '4-6', restSec: 180 };
    if (heavy) return { targetReps: '5-8', restSec: 150 };
    if (body) return { targetReps: ex.pattern === 'v-pull' ? '5-10' : '8-15', restSec: 90 };
    if (hasGoal(goals, 'lose') && !first) return { targetReps: '8-12', restSec: 90 };
    if (lvl === 0) return { targetReps: '8-12', restSec: 105 };
    return first ? { targetReps: '6-8', restSec: 150 } : { targetReps: '8-12', restSec: 105 };
  }
  return { targetReps: body ? '8-15' : ['side', 'rear', 'fly', 'quad'].includes(job) ? '12-15' : '10-12', restSec: 60 };
}

// ---------------------------------------------------------------- putting it together
export function makePlan({ goals, days = 4, turn = 0 }) {
  const n = PLAN_DAYS.includes(days) ? days : days < 2 ? 2 : 6;
  const { gear, level } = goals;
  const calis = hasGoal(goals, 'calis');
  const jump = hasGoal(goals, 'jump');
  const fast = hasGoal(goals, 'fast');
  const strong = goals.list.find((g) => g.id === 'strong');
  const parts = strong ? strong.parts : [];
  const heavyJobs = new Set(strong ? (parts.length >= ALL_PARTS.length ? ['squat', 'press', 'row', 'pull', 'hinge', 'overhead'] : parts.flatMap((p) => PART_JOBS[p] || [])) : []);
  const used = {}; // lift -> times this week
  const targets = goalTargets(goals, n);
  const core = parts.length < ALL_PARTS.length && parts.includes('Core');

  // the next lift for a job: one you can do, with what you've got, and not one that's already in the week if it can be helped
  const pick = (job, day, skip = 0) => {
    const taken = new Set(day.items.map((it) => it.id));
    const can = LIST[job].filter((c) => c.level <= level && has(c.id, gear) && !taken.has(c.id));
    const right = can.filter((c) => c.upTo >= level);
    const ok = right.length ? right : can;
    if (!ok.length) return null;
    const least = Math.min(...ok.map((c) => used[c.id] || 0));
    const fresh = ok.filter((c) => (used[c.id] || 0) === least);
    return fresh[(turn + skip) % Math.min(fresh.length, turn ? 3 : 1 + skip)] || fresh[0];
  };
  const put = (day, job, sets, at = null) => {
    const heavy = heavyJobs.has(job);
    const how = calis && CALIS[job] && !heavy ? CALIS[job] : heavy && HEAVY[job] ? HEAVY[job] : job;
    const c = pick(how, day) || pick(job, day);
    if (!c) return null;
    used[c.id] = (used[c.id] || 0) + 1;
    const ex = meta(c.id);
    const it = { id: c.id, job, sets, heavy, ex };
    if (at === null) day.items.push(it);
    else day.items.splice(at, 0, it);
    return it;
  };

  const bare = !gear.includes('gym') && !(gear.includes('db') && gear.includes('bench'));
  const week = ((bare && BARE[n]) || SHAPES[n]).map((shape) => ({ ...shape, items: [] }));
  week.forEach((day) => {
    // what you want to be strongest at goes first
    const spots = [...day.spots].sort((a, b) => (heavyJobs.has(b.job) ? 1 : 0) - (heavyJobs.has(a.job) ? 1 : 0));
    spots.forEach(({ job, sets }) => put(day, job, level === 0 && sets > 3 ? 3 : sets + (heavyJobs.has(job) && level === 2 && BIG_JOBS.includes(job) ? 1 : 0)));
  });

  // Jumps and sprints: always first, while you're fresh, never two hard days of them in a row
  if (jump || fast) {
    const legs = week.map((d, i) => i).filter((i) => ['full', 'lower'].includes(week[i].kind));
    legs.forEach((i, k) => {
      const day = week[i];
      const front = [];
      if (fast) front.push(['sprint', level ? 5 : 4]);
      if (jump) front.push([k % 2 ? 'jumpOut' : 'jumpUp', level ? 4 : 3]);
      if (jump && !fast) front.push([k % 2 ? 'bounce' : level === 2 ? 'explode' : 'jumpOut', 3]);
      if (fast && !jump) front.push([k % 2 ? 'jumpOut' : 'bounce', 3]);
      front.reverse().forEach(([job, sets]) => put(day, job, sets, 0));
    });
    if (jump) week.filter((d) => ['upper', 'push'].includes(d.kind)).slice(0, 2).forEach((day) => put(day, 'throw', 3, 0));
  }
  // The skill you're working toward, fresh, a few minutes of it
  if (calis) week.filter((d) => ['full', 'upper', 'push'].includes(d.kind)).slice(0, 2).forEach((day) => put(day, 'cSkill', 3, 0));
  if (core) week.forEach((day) => !day.items.some((it) => ['abs', 'brace'].includes(it.job)) && put(day, day.kind === 'lower' ? 'brace' : 'abs', 3));
  if (hasGoal(goals, 'posture')) week.filter((d) => d.kind !== 'lower').forEach((day) => !day.items.some((it) => it.job === 'rear') && put(day, 'rear', 3));

  // ---- the numbers: what the week gives each muscle, and how long each day is
  const sum = () => {
    const out = {};
    week.forEach((d) => d.items.forEach((it) => Object.entries(creditsOf(it.ex)).forEach(([m, k]) => (out[m] = (out[m] || 0) + it.sets * k))));
    return out;
  };
  const minutes = (d) => estimateMinutes(shapeDay(d, 0, goals, true));
  const short = (tot) =>
    Object.entries(targets)
      .map(([m, t]) => ({ m, miss: t.min - (tot[m] || 0), rel: (t.min - (tot[m] || 0)) / t.min }))
      .filter((x) => x.miss > 0.4)
      .sort((a, b) => b.rel - a.rel);
  const power = (it) => isPower(it.ex) || ['explode', 'cSkill'].includes(it.job);
  const spare = (it, tot) => Object.entries(creditsOf(it.ex)).every(([m, k]) => !targets[m] || (tot[m] || 0) - k >= targets[m].min);

  // Too long? Sets come off where there's plenty, then whole lifts, smallest jobs first
  const slim = (cap, hard) => {
    week.forEach((day) => {
      for (let g = 0; g < 40 && minutes(day) > cap; g++) {
        const tot = sum();
        const loose = day.items.filter((it) => !power(it) && (hard || spare(it, tot)));
        const weight = (it) => (BIG_JOBS.includes(it.job) ? 10 : 0) + (it.heavy ? 20 : 0) - it.sets;
        const cut = loose.filter((it) => it.sets > (hard ? 2 : 3)).sort((a, b) => weight(a) - weight(b))[0] || (day.items.length > 5 ? loose.filter((it) => !it.heavy).sort((a, b) => weight(a) - weight(b))[0] : null) || loose.filter((it) => it.sets > 2).sort((a, b) => weight(a) - weight(b))[0];
        if (!cut) break;
        if (cut.sets > (hard ? 2 : 3) || day.items.length <= 5) cut.sets -= 1;
        else {
          day.items = day.items.filter((it) => it !== cut);
          used[cut.id] -= 1;
        }
      }
    });
  };
  slim(AIM + 8, false);
  // Short somewhere? Another set where it's already being trained, or one more lift where it isn't
  let swaps = 0;
  for (let g = 0; g < 90; g++) {
    const list = short(sum());
    let did = false;
    for (const { m } of list) {
      const open = week.map((d, i) => ({ d, i, min: minutes(d) })).filter((x) => x.min < LONGEST && (!FITS[x.d.kind] || FITS[x.d.kind].includes(m)));
      const most = (it) => (power(it) ? 0 : isCompound(it.ex) ? (level ? 5 : 4) : 4);
      const grow = open.flatMap((x) => x.d.items.filter((it) => creditsOf(it.ex)[m] === 1 && it.sets < most(it)).map((it) => ({ it, x }))).sort((a, b) => a.it.sets - b.it.sets || a.x.min - b.x.min)[0];
      if (grow) {
        grow.it.sets += 1;
        did = true;
        break;
      }
      const room = open.filter((x) => x.d.items.length < MOST_LIFTS && x.min < LONGEST - 8).sort((a, b) => a.min - b.min)[0];
      const job = room && (MORE[m] || []).find((j) => !room.d.items.some((it) => it.job === j));
      if (job && put(room.d, job, 3)) {
        did = true;
        break;
      }
      // no room: something there's plenty of makes way for it
      const tot = sum();
      const swap = swaps < 8 && week
        .filter((d) => !FITS[d.kind] || FITS[d.kind].includes(m))
        .flatMap((d) => d.items.filter((it) => !power(it) && !it.heavy && creditsOf(it.ex)[m] !== 1 && Object.entries(creditsOf(it.ex)).every(([x, k]) => !targets[x] || (tot[x] || 0) - k * it.sets >= targets[x].min)).map((it) => ({ d, it })))
        .sort((a, b) => (BIG_JOBS.includes(a.it.job) ? 1 : 0) - (BIG_JOBS.includes(b.it.job) ? 1 : 0) || minutes(b.d) - minutes(a.d))
        .find(({ d }) => (MORE[m] || []).some((j) => !d.items.some((it) => it.job === j) && pick(j, d)));
      if (swap) {
        swaps++;
        swap.d.items = swap.d.items.filter((it) => it !== swap.it);
        used[swap.it.id] -= 1;
        const j = MORE[m].find((x) => !swap.d.items.some((it) => it.job === x) && pick(x, swap.d));
        put(swap.d, j, 3);
        did = true;
        break;
      }
    }
    if (!did) break;
  }
  slim(LONGEST, false);
  slim(LONGEST, true);
  // (sprints and jumps give way last)
  week.forEach((d) => {
    for (let g = 0; g < 6 && minutes(d) > LONGEST; g++) {
      const it = d.items.filter((x) => power(x) && x.sets > 3)[0];
      if (!it) break;
      it.sets -= 1;
    }
    if (d.items.length > MOST_LIFTS + 1) d.items = d.items.filter((x) => x !== [...d.items].reverse().find((y) => !power(y) && !BIG_JOBS.includes(y.job)));
  });
  // nothing gets left out altogether: two sets of it, for a set each off whatever has the most
  for (const { m } of short(sum()).filter((x) => !((sum()[x.m] || 0) > 0))) {
    const fits = week.filter((d) => !FITS[d.kind] || FITS[d.kind].includes(m)).sort((x, y) => x.items.length - y.items.length || minutes(x) - minutes(y));
    const day = fits.find((d) => (MORE[m] || []).some((j) => pick(j, d)));
    if (!day) continue;
    put(day, MORE[m].find((j) => pick(j, day)), 2);
    for (let g = 0; g < 6 && minutes(day) > LONGEST; g++) {
      const most = day.items.filter((it) => !power(it) && it.sets > 2).sort((x, y) => y.sets - x.sets)[0];
      if (!most) break;
      most.sets -= 1;
    }
  }
  return week.map((d, i) => shapeDay(d, i, goals, false, turn));
}

// ---------------------------------------------------------------- one day, the way the app keeps them
const JOB_WORD = { squat: 'squat', hinge: 'hinge', thrust: 'glutes', lunge: 'legs', press: 'press', overhead: 'shoulders', incline: 'incline', row: 'row', sprint: 'sprints', jumpUp: 'jumps', jumpOut: 'jumps', bounce: 'jumps', throw: 'throws', explode: 'power', cSkill: 'skills', quad: 'quads', ham: 'hamstrings', side: 'side delts', rear: 'rear delts', curl: 'arms', tri: 'arms', abs: 'core', brace: 'core', calf: 'calves', fly: 'chest' };
const PAIRS = ['side', 'rear', 'curl', 'tri', 'abs', 'brace', 'calf', 'quad', 'ham', 'fly'];
function shapeDay(day, at, goals, rough, turn = 0) {
  // jumps and sprints, then the big ones, then everything else
  const order = (it) => (isPower(it.ex) ? (it.ex.pattern === 'sprint' ? 0 : 1) : it.job === 'explode' || it.job === 'cSkill' ? 2 : it.heavy ? 3 : BIG_JOBS.includes(it.job) ? 4 : ['abs', 'brace'].includes(it.job) ? 6 : 5);
  const items = day.items.map((it, i) => ({ it, i })).sort((a, b) => order(a.it) - order(b.it) || a.i - b.i).map((x) => x.it);
  let lead = false;
  const exercises = items.map((it) => {
    const first = !lead && BIG_JOBS.includes(it.job);
    if (first) lead = true;
    return { id: it.id, targetSets: it.sets, ...dose(it.ex, { job: it.job, heavy: it.heavy, goals, first }), supersetGroup: null, note: '' };
  });
  // small lifts for different muscles go back to back, which saves the wait
  let tag = 0;
  for (let i = 0; i + 1 < exercises.length; i++) {
    const [a, b] = [items[i], items[i + 1]];
    if (!PAIRS.includes(a.job) || !PAIRS.includes(b.job) || a.ex.muscle === b.ex.muscle || a.sets !== b.sets) continue;
    exercises[i].supersetGroup = exercises[i + 1].supersetGroup = `s${tag++}`;
    i++;
  }
  const lift = (id) => LIBRARY_BY_ID[id];
  const mobile = hasGoal(goals, 'mobile');
  const warm = suggestPrep(exercises, lift, 'warmup', at + turn).slice(0, mobile ? 6 : 4);
  const cool = suggestPrep(exercises, lift, 'cooldown', at + turn).slice(0, mobile ? 4 : 3);
  const gym = goals.gear.includes('gym');
  const home = (list, w) => (gym ? list : list.map((m) => (okAtHome(m.ex, goals.gear) ? m : swapHome(m, w, list, day.kind))).filter(Boolean));
  const extra = (id, w, over = {}) => ({ ...moveFor(LIBRARY_BY_ID[id], w), ...over });
  const warmup = home(warm, 'warmup');
  let cooldown = home(cool, 'cooldown');
  if (mobile) warmup.push(extra(['hip-switch', 'spiderman-lunge', 'cossack'][at % 3], 'warmup'));
  if (mobile) cooldown.push(extra(['pigeon', 'couch-stretch', 'thread-needle'][at % 3], 'cooldown'), extra('childs-pose', 'cooldown'));
  if (hasGoal(goals, 'posture')) warmup.push(extra(['wall-angels', 'chin-tucks', 'open-book'][at % 3], 'warmup'));
  // cardio goes after the lifts, before you stretch
  const run = hasGoal(goals, 'cardio') ? (hasGoal(goals, 'fast') || hasGoal(goals, 'jump') ? 600 : at % 2 ? 1200 : 900) : hasGoal(goals, 'lose') ? 900 : hasGoal(goals, 'health') && at % 2 === 0 ? 600 : 0;
  if (run) {
    const kinds = gym ? ['bike', 'incline-walk', 'rower', 'elliptical', 'stairs', 'run'] : ['run', 'treadmill-walk'];
    cooldown.unshift(extra(kinds[(at + turn) % kinds.length], 'cooldown', { sets: 1, secs: run }));
  }
  const once = (list) => list.filter((m, i) => list.findIndex((x) => x.ex === m.ex) === i);
  cooldown = once(cooldown);
  if (rough) return { exercises, warmup, cooldown };
  return { ...nameDay(day, at, items), exercises, warmup: once(warmup), cooldown };
}
const okAtHome = (id, gear) => {
  const e = LIBRARY_BY_ID[id]?.equipment;
  if (e === 'Band') return gear.includes('band');
  if (e === 'Kettlebell') return gear.includes('kb');
  if (['dead-hang', 'scap-pullup'].includes(id)) return gear.includes('bar');
  return e === 'Bodyweight' || id === 'treadmill-walk';
};
const AT_HOME = { lower: ['leg-swings', 'bw-glute-bridge', 'bw-squat', 'ankle-rocks'], any: ['arm-circles', 'scap-pushup', 'cat-cow', 'wall-slides', 'inchworm'] };
function swapHome(m, w, list, kind) {
  if (w !== 'warmup') return null;
  if (LIBRARY_BY_ID[m.ex]?.prep?.kind === 'cardio') return moveFor(LIBRARY_BY_ID['jumping-jacks'], w);
  const pool = AT_HOME[kind] || AT_HOME.any;
  const free = pool.filter((id) => !list.some((x) => x.ex === id));
  const id = free[list.indexOf(m) % Math.max(1, free.length)];
  return id ? moveFor(LIBRARY_BY_ID[id], w) : null;
}

const KIND = { full: ['Full body', 'Custom', '🏋️'], upper: ['Upper', 'Upper', '💪'], push: ['Push', 'Upper', '💥'], pull: ['Pull', 'Upper', '🧲'], lower: ['Lower', 'Lower', '🦵'] };
function nameDay(day, at, items) {
  const [name, category, emoji] = KIND[day.kind];
  const words = [...new Set(items.map((it) => (it.job === 'pull' ? (/pullup|chinup/.test(it.id) ? 'pull-ups' : it.ex.pattern === 'v-pull' ? 'pulldown' : 'row') : JOB_WORD[it.job])))].slice(0, 3);
  const line = words.join(', ');
  return { name, category, emoji, subtitle: line.charAt(0).toUpperCase() + line.slice(1) };
}

// Ready to save: names that tell the days apart, and ids of their own
export function plantDays(days, seed = Date.now()) {
  const count = {};
  days.forEach((d) => (count[d.name] = (count[d.name] || 0) + 1));
  const at = {};
  const MARKS = ['🏋️', '⚡', '🔥', '💪'];
  return days.map((d, i) => {
    const k = (at[d.name] = (at[d.name] || 0) + 1);
    const full = d.name === 'Full body';
    return {
      ...d,
      id: `day-${seed}-${i}`,
      name: count[d.name] > 1 ? `${d.name} ${full ? 'ABC'[k - 1] : k}` : d.name,
      emoji: full ? MARKS[(k - 1) % 4] : k > 1 ? { Upper: '🔥', Lower: '⚡', Push: '🔥', Pull: '💪' }[d.name] || d.emoji : d.emoji,
      exercises: d.exercises.map((e) => ({ ...e, supersetGroup: e.supersetGroup ? `ss-${seed}-${i}-${e.supersetGroup}` : null })),
    };
  });
}
