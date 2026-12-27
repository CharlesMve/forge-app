// ============================================================================
// WARM-UPS, COOL-DOWNS AND CIRCUITS: what a day keeps, how long it takes, and
// what it does for your muscles. Everything in them is a lift or a prep move
// from the Lift Collection.
//
//   a move     { id, ex: 'cat-cow', sets: 1, reps: '10' }  or  { …, secs: 30 }
//              sides: true when it's done on each side
//              (one nobody recognised keeps the name you gave it: { name } instead of ex)
//   a circuit  { id, circuit: true, name, work: 45, rest: 15, rounds: 1, moves: ['dead-bug', …] }
// ============================================================================
import { EXERCISE_LIBRARY, LIBRARY_BY_ID, guessExercise, searchExercises } from './exerciseLibrary.js';
import { creditsOf, isTimed } from './exerciseData.js';
import { clampNumber } from './utils.js';

let n = 0;
export const prepKey = (at) => `${at === 'cooldown' ? 'cd' : 'wu'}-${Date.now().toString(36)}-${(n++).toString(36)}`;
const LONG = 5400;
export const isCardio = (ex) => ex?.prep?.kind === 'cardio';

// ---------------------------------------------------------------- a fresh one, with a sensible dose
export function moveFor(ex, at) {
  const p = ex.prep;
  const it = { id: prepKey(at), ex: ex.id };
  if (p) return { ...it, sets: p.sets, ...(p.secs ? { secs: p.secs } : { reps: p.reps }), ...(p.sides ? { sides: true } : {}) };
  // any other lift: a light set or two before, a short one after
  return isTimed(ex) ? { ...it, sets: 1, secs: 30 } : { ...it, sets: at === 'cooldown' ? 1 : 2, reps: ex.compound ? '8' : '12' };
}
export const PRESETS = [
  { id: 'core7', name: '7-minute core', at: ['warmup', 'cooldown'], work: 45, rest: 15, rounds: 1, moves: ['dead-bug', 'hollow-hold', 'shoulder-taps', 'reverse-crunch', 'side-plank', 'side-plank', 'bicycle-crunch'] },
  { id: 'warm5', name: 'Get warm, no equipment', at: ['warmup'], work: 30, rest: 10, rounds: 2, moves: ['jumping-jacks', 'bw-squat', 'inchworm', 'high-knees'] },
  { id: 'hips', name: 'Loosen up your hips', at: ['warmup', 'cooldown'], work: 40, rest: 10, rounds: 1, moves: ['hip-switch', 'adductor-rock', 'fire-hydrant', 'fire-hydrant', 'worlds-greatest', 'deep-squat-hold'] },
  { id: 'shoulders', name: 'Wake up your shoulders', at: ['warmup'], work: 30, rest: 10, rounds: 1, moves: ['arm-circles', 'wall-slides', 'band-pull-apart', 'scap-pushup', 'ytw'] },
  { id: 'back', name: 'Happy lower back', at: ['warmup', 'cooldown'], work: 40, rest: 10, rounds: 1, moves: ['cat-cow', 'bird-dog', 'bw-glute-bridge', 'side-plank', 'side-plank', 'childs-pose'] },
  { id: 'unwind', name: 'Full-body unwind', at: ['cooldown'], work: 45, rest: 10, rounds: 1, moves: ['childs-pose', 'doorway-pec', 'hip-flexor', 'hip-flexor', 'figure-4', 'figure-4', 'toe-touch'] },
];
export const circuitFrom = (preset, at) => ({ id: prepKey(at), circuit: true, name: preset?.name || 'My circuit', work: preset?.work || 40, rest: preset?.rest ?? 15, rounds: preset?.rounds || 1, moves: [...(preset?.moves || [])] });

// ---------------------------------------------------------------- reading what's there
export const known = (id, metaOf) => (metaOf ? metaOf(id) : LIBRARY_BY_ID[id]);
export const nameOfMove = (m, metaOf) => {
  const meta = metaOf ? metaOf(m) : LIBRARY_BY_ID[m];
  return meta?.name || LIBRARY_BY_ID[m]?.name || String(m);
};
export const nameOfPrep = (it, metaOf) => (it.circuit ? it.name : it.ex ? nameOfMove(it.ex, metaOf) : it.name || 'Warm-up');
// the same move twice in a row is one for each side
export const sideOf = (moves, i) => (moves[i + 1] === moves[i] && moves[i - 1] !== moves[i] ? 'left side' : moves[i - 1] === moves[i] && moves[i - 2] !== moves[i] ? 'right side' : '');

export const secsText = (s) => (s < 60 || s % 60 ? (s > 90 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`) : `${s / 60} min`);
export function doseText(it) {
  if (it.circuit) return `${it.moves.length} move${it.moves.length === 1 ? '' : 's'}, ${secsText(it.work)} each${it.rounds > 1 ? `, ${it.rounds} rounds` : ''}`;
  const one = it.secs ? secsText(it.secs) : it.reps ? `${it.reps}${/^\d+$/.test(it.reps) && Number(it.sets || 1) === 1 ? ' reps' : ''}` : '';
  const much = Number(it.sets) > 1 ? `${it.sets} × ${one}` : one;
  return [`${much}${it.sides && much ? ' each side' : ''}`, it.note].filter(Boolean).join(', ');
}
// how long it takes, in seconds
export function prepSecs(it) {
  if (it.circuit) return Math.max(0, it.rounds * it.moves.length * (it.work + it.rest) - it.rest);
  const sets = Math.max(1, Number(it.sets) || 1);
  const one = it.secs ? Number(it.secs) : Math.max(1, parseInt(it.reps, 10) || 10) * 2.6;
  return Math.round(sets * one * (it.sides ? 2 : 1) + (sets - 1) * 10);
}
// ...with a moment to get into place for each one
export const listSecs = (list) => (list || []).reduce((a, it) => a + prepSecs(it) + 12, 0);

// ---------------------------------------------------------------- tidying (and older days, from before all this)
const PREP_FIRST = (ex) => (ex.prep ? 9 : 0);
export function matchPrep(name) {
  const clean = String(name || '').replace(/\((left|right|slow control|each side)\)/gi, ' ').replace(/\b\d+\s*(min(ute)?s?|secs?|seconds?|s|m)\b/gi, ' ');
  const top = searchExercises(EXERCISE_LIBRARY, clean, 1, PREP_FIRST)[0];
  return top && top.score >= 78 ? top.ex : null;
}
// "2 × 10 reps", "3x30s", "5 min", "10 each side", "90 seconds"
export function readDose(text) {
  const t = String(text || '').toLowerCase().replace(/[×✕]/g, 'x');
  const m = t.match(/(?:(\d+)\s*(?:sets?\s*(?:of)?|x)\s*)?(\d+(?::\d\d)?)(?:\s*-\s*\d+)?\s*(seconds?|secs?|s|minutes?|mins?|m)?(?![a-z0-9])/);
  if (!m) return null;
  if (/\b(mile|miles|km|k|meters?|laps?|cal|calories)\b/.test(t)) return { note: String(text).trim().slice(0, 40) };
  const sides = /(each|per)\s*(side|leg|arm)|\/\s*(side|leg|arm)|e\/s/.test(t);
  const [a, b] = m[2].split(':');
  const v = b ? Number(a) * 60 + Number(b) : Number(a);
  const unit = m[3] || (b ? 's' : '');
  const out = { sets: clampNumber(m[1] || 1, 1, 10), ...(sides ? { sides: true } : {}) };
  return unit ? { ...out, secs: clampNumber(unit.startsWith('m') ? v * 60 : v, 5, LONG) } : { ...out, reps: String(clampNumber(v, 1, 200)) };
}
const text = (v, max = 60) => String(v ?? '').trim().slice(0, max);

export function tidyPrep(raw, at) {
  if (!raw) return null;
  if (typeof raw === 'string') return tidyPrep({ name: raw.trim() }, at);
  const id = text(raw.id, 80) || prepKey(at);
  // a circuit (the older kind had its moves written out)
  if (raw.circuit || raw.type === 'Circuit Timer') {
    const moves = (Array.isArray(raw.moves) ? raw.moves : []).map((m) => text(m, 60)).filter(Boolean).slice(0, 30);
    return {
      id,
      circuit: true,
      name: text(raw.name, 40) || 'Circuit',
      work: clampNumber(raw.work ?? raw.workSec ?? 45, 5, 300),
      rest: clampNumber(raw.rest ?? raw.restSec ?? 15, 0, 300),
      rounds: clampNumber(raw.rounds ?? 1, 1, 10),
      moves: (raw.circuit ? moves : moves.length ? moves : PRESETS[0].moves).map((m) => (LIBRARY_BY_ID[m] || m.startsWith('custom-') ? m : matchPrep(m)?.id || m)),
    };
  }
  const note = text(raw.note, 80);
  if (raw.ex || raw.sets !== undefined) {
    const timed = raw.secs !== undefined && raw.secs !== '' && raw.secs !== null;
    return {
      id,
      ...(raw.ex ? { ex: text(raw.ex, 80) } : { name: text(raw.name) || 'Warm-up' }),
      sets: clampNumber(raw.sets ?? 1, 1, 10),
      ...(timed ? { secs: clampNumber(raw.secs, 5, LONG) } : { reps: text(raw.reps, 12) || '10' }),
      ...(raw.sides ? { sides: true } : {}),
      ...(note ? { note } : {}),
    };
  }
  // from an older day: a name, and how much of it in words (or seconds, for a stretch)
  const ex = matchPrep(raw.name);
  const base = ex ? moveFor(ex, at) : { sets: 1, ...(at === 'cooldown' ? { secs: 45 } : { reps: '10' }) };
  const said = raw.durationSec ? { sets: 1, secs: clampNumber(raw.durationSec, 5, LONG), sides: Boolean(raw.perSide) } : readDose(raw.detail);
  const dose = said && !said.note ? said : base;
  const words = note || said?.note || (raw.detail && !said ? text(raw.detail, 40) : '');
  return {
    id,
    ...(ex ? { ex: ex.id } : { name: text(raw.name) || (at === 'cooldown' ? 'Stretch' : 'Warm-up') }),
    sets: dose.sets || 1,
    ...(dose.secs ? { secs: dose.secs } : { reps: dose.reps || '10' }),
    ...((said && !said.note ? (raw.durationSec ? said.sides : said.sides || (base.sides && !said.secs)) : base.sides) ? { sides: true } : {}),
    ...(words ? { note: words } : {}),
  };
}
export const tidyPrepList = (list, at) => (Array.isArray(list) ? list : []).map((x) => tidyPrep(x, at)).filter(Boolean).slice(0, 40);
// a workout that was already going
export const tidyPrepIn = (aw) => {
  if (!aw) return aw;
  const go = (list, at) => (list || []).map((x) => ({ ...tidyPrep(x, at), completed: Boolean(x.completed), ...(x.did ? { did: x.did } : {}), ...(x.doneSets ? { doneSets: x.doneSets } : {}) }));
  return { ...aw, warmup: go(aw.warmup, 'warmup'), cooldown: go(aw.cooldown, 'cooldown') };
};

// ---------------------------------------------------------------- what gets saved with the workout, and what it's worth
export function prepDone(aw) {
  const out = [];
  [['warmup', aw?.warmup], ['cooldown', aw?.cooldown]].forEach(([at, list]) =>
    (list || []).forEach((it) => {
      if (!it.completed) return;
      if (it.circuit) {
        const tally = {};
        it.moves.forEach((m) => (tally[m] = (tally[m] || 0) + it.rounds));
        Object.entries(tally).forEach(([m, sets]) => out.push({ ...(LIBRARY_BY_ID[m] || m.startsWith('custom-') ? { id: m } : { name: m }), at, sets, secs: it.work, in: it.name }));
        return;
      }
      out.push({
        ...(it.ex ? { id: it.ex } : { name: it.name }),
        at,
        sets: Number(it.sets) || 1,
        ...(it.secs ? { secs: it.did || it.secs } : { reps: String(it.reps) }),
        ...(it.sides ? { sides: true } : {}),
      });
    })
  );
  return out;
}
// How many hard sets it's worth. A circuit move or a plank is a set. Cardio is one for every ten minutes.
// Drills are half of one, and a stretch is a quarter.
export function prepWorth(entry, meta) {
  const sets = Math.max(1, Number(entry.sets) || 1);
  if (isCardio(meta)) return Math.min(12, entry.in ? sets : (sets * (Number(entry.secs) || 0)) / 600);
  if (entry.in) return ['stretch', 'roll'].includes(meta?.prep?.kind) && meta.prepOnly ? sets * 0.25 : sets;
  if (meta?.prepOnly) return sets * (['stretch', 'roll'].includes(meta.prep.kind) ? 0.25 : 0.5);
  return ['Bodyweight', 'Band'].includes(meta?.equipment) || meta?.muscle === 'Core' || isTimed(meta) ? sets : sets * 0.5;
}
// the same for a prep move somebody put in with their lifts
export const setWorth = (meta, sets) => {
  if (!meta?.prepOnly) return sets.length;
  if (isCardio(meta)) return sets.reduce((a, s) => a + (Number(s.secs) || 0), 0) / 600;
  return sets.length * (['stretch', 'roll'].includes(meta.prep.kind) ? 0.25 : 0.5);
};
export const metaOfPrep = (entry, metaOf) => (entry.id ? metaOf(entry.id) : { id: entry.name, name: entry.name, ...guessExercise(entry.name) });
export const prepCredits = (entry, metaOf) => {
  const meta = metaOfPrep(entry, metaOf);
  const w = prepWorth(entry, meta);
  return { meta, worth: w, credits: Object.fromEntries(Object.entries(creditsOf(meta)).map(([m, k]) => [m, k * w])) };
};

// { [id]: { id, sessions, last } }, from saved workouts
export function prepStats(workouts) {
  const out = {};
  (workouts || []).forEach((w) =>
    new Set((w.prep || []).map((p) => p.id).filter(Boolean)).forEach((id) => {
      const s = (out[id] = out[id] || { id, sessions: 0, last: null });
      s.sessions++;
      if (!s.last || new Date(w.date) > new Date(s.last)) s.last = w.date;
    })
  );
  return out;
}

// ---------------------------------------------------------------- one that fits the day
// (each line is one spot, with a few that would do: `turn` picks the next ones)
const WARM = {
  push: [['bike', 'rower', 'treadmill-walk', 'jumping-jacks'], ['arm-circles', 'arm-swings', 'pass-throughs'], ['band-pull-apart', 'band-er', 'band-face-pull'], ['scap-pushup', 'incline-pushups', 'wall-slides'], ['open-book', 'quad-tspine', 'roller-extension']],
  pull: [['rower', 'ski-erg', 'bike', 'jumping-jacks'], ['cat-cow', 'open-book', 'dog-to-cobra'], ['band-pull-apart', 'band-face-pull', 'ytw'], ['scap-pullup', 'dead-hang', 'wall-slides'], ['bird-dog', 'wrist-circles', 'thread-needle']],
  upper: [['rower', 'bike', 'ski-erg', 'jumping-jacks'], ['arm-swings', 'arm-circles', 'pass-throughs'], ['band-pull-apart', 'band-face-pull', 'band-er'], ['scap-pushup', 'wall-slides', 'ytw'], ['cat-cow', 'open-book', 'quad-tspine']],
  legs: [['bike', 'incline-walk', 'treadmill-walk', 'march'], ['leg-swings', 'hip-circles', 'worlds-greatest'], ['bw-glute-bridge', 'clamshell', 'band-walk'], ['ankle-rocks', 'deep-squat-hold', 'bw-calf-raise'], ['bw-squat', 'cossack', 'lunge-twist']],
  hinge: [['bike', 'incline-walk', 'rower', 'march'], ['cat-cow', 'hip-circles', 'worlds-greatest'], ['bw-glute-bridge', 'bird-dog', 'donkey-kick'], ['hinge-drill', 'toy-soldiers', 'ham-sweeps'], ['bw-squat', 'squat-to-stand', 'deep-squat-hold']],
  full: [['bike', 'rower', 'treadmill-walk', 'jumping-jacks'], ['worlds-greatest', 'inchworm', 'spiderman-lunge'], ['band-pull-apart', 'arm-circles', 'wall-slides'], ['bw-glute-bridge', 'leg-swings', 'band-walk'], ['bw-squat', 'lunge-twist', 'cossack']],
};
const COOL = {
  push: [['doorway-pec', 'lying-pec', 'clasp-stretch'], ['cross-body-stretch', 'sleeper-stretch'], ['tri-stretch'], ['childs-pose', 'thread-needle', 'side-neck-stretch']],
  pull: [['kneeling-lat', 'doorway-lat', 'band-lat'], ['upper-back-hug', 'thread-needle'], ['biceps-stretch', 'wrist-flexor'], ['childs-pose-side', 'supine-twist', 'side-neck-stretch']],
  upper: [['doorway-pec', 'clasp-stretch', 'lying-pec'], ['kneeling-lat', 'doorway-lat', 'childs-pose'], ['cross-body-stretch', 'tri-stretch', 'biceps-stretch'], ['side-neck-stretch', 'upper-back-hug', 'thread-needle']],
  legs: [['hip-flexor', 'couch-stretch', 'quad-stretch'], ['strap-ham', 'seated-ham', 'toe-touch'], ['figure-4', 'pigeon', 'stretch-9090'], ['wall-calf', 'soleus-stretch', 'down-dog']],
  hinge: [['strap-ham', 'toe-touch', 'seated-ham'], ['figure-4', 'pigeon', 'stretch-9090'], ['hip-flexor', 'couch-stretch', 'quad-stretch'], ['childs-pose', 'supine-twist', 'knees-to-chest']],
  full: [['hip-flexor', 'couch-stretch', 'quad-stretch'], ['doorway-pec', 'clasp-stretch', 'lying-pec'], ['figure-4', 'strap-ham', 'pigeon'], ['childs-pose', 'supine-twist', 'kneeling-lat']],
};
const PUSH = ['Chest', 'Shoulders', 'Triceps'];
const UPPER = [...PUSH, 'Back', 'Biceps', 'Forearms'];
export function kindOfDay(exercises, metaOf) {
  let push = 0;
  let upper = 0;
  let hinge = 0;
  let all = 0;
  (exercises || []).forEach((e) => {
    const meta = metaOf(e.id);
    const s = Number(e.targetSets) || (e.sets || []).length || 3;
    all += s;
    if (UPPER.includes(meta.muscle)) upper += s;
    if (PUSH.includes(meta.muscle)) push += s;
    if (meta.pattern === 'hinge') hinge += s;
  });
  if (!all) return 'full';
  if (upper / all >= 0.7) return push / upper >= 0.7 ? 'push' : push / upper <= 0.3 ? 'pull' : 'upper';
  if (upper / all <= 0.3) return hinge / Math.max(1, all - upper) >= 0.4 ? 'hinge' : 'legs';
  return 'full';
}
export function suggestPrep(exercises, metaOf, at, turn = 0) {
  const spots = (at === 'cooldown' ? COOL : WARM)[kindOfDay(exercises, metaOf)];
  const used = new Set();
  return spots.map((ids, k) => {
    const id = ids.map((_, j) => ids[(turn + j) % ids.length]).find((x) => !used.has(x)) || ids[k % ids.length];
    used.add(id);
    return moveFor(LIBRARY_BY_ID[id], at);
  });
}
