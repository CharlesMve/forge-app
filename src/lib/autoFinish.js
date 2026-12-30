// ============================================================================
// AUTO-FINISH: a workout you forgot to finish. Once you're at least halfway
// through and haven't touched it for 90 minutes, it finishes itself, and the
// 90 idle minutes don't count: it ends when you last did something.
// You can resume it the same day (until 2 AM, for late-night sessions).
//
// Plain JS (no browser APIs): the app runs it while it's open, and the
// server's scheduled check runs the very same code when the app is closed.
// ============================================================================
import { prOfLift, scoredPRs, setVolume } from './records.js';
import { RULES_V, isWorking, meetsRules } from './rules.js';
import { askedOf } from './coach.js';
import { prepDone } from './prep.js';

export const IDLE_MS = 90 * 60 * 1000;
export const IDLE_MIN = 90;

// How far through: working sets done / planned (warm-up sets don't count).
// A session with no sets yet (warm-up or cooldown only) counts those items instead.
export function workoutProgress(aw) {
  let done = 0;
  let total = 0;
  (aw?.exercises || []).forEach((ex) =>
    (ex.sets || []).forEach((s) => {
      if (s.type === 'W') return;
      total++;
      if (s.completed) done++;
    })
  );
  if (total === 0) {
    const items = [...(aw?.warmup || []), ...(aw?.cooldown || [])];
    total = items.length;
    done = items.filter((i) => i.completed).length;
  }
  return { done, total, frac: total > 0 ? done / total : 0 };
}

export const lastProgressAt = (aw) => Number(aw?.lastProgressAt) || Number(aw?.startedAt) || 0;

export function autoFinishDue(aw, now = Date.now()) {
  // needs a progress stamp (sessions from before this existed get one the next time the app opens)
  if (!aw || !aw.startedAt || !Number(aw.lastProgressAt)) return false;
  const p = workoutProgress(aw);
  return p.total > 0 && p.frac >= 0.5 && now - lastProgressAt(aw) >= IDLE_MS;
}

// The same id wherever it's finished (this phone, another phone, the server): never saved twice
export const autoFinishId = (aw) => `auto-${Math.round(Number(aw?.startedAt) || 0)}`;
export const autoFeedId = (uid, aw) => `auto-${uid}-${Math.round(Number(aw?.startedAt) || 0)}`;

// Resume until the end of the day you started, plus 2 hours after midnight
// (local time: the app works this out, the server passes the person's time zone offset)
export function resumeDeadline(startedAt) {
  const d = new Date(Number(startedAt) || Date.now());
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 2, 0, 0, 0).getTime();
}
export const canResume = (w, now = Date.now()) => Boolean(w?.autoFinished?.session && now < (Number(w.autoFinished.resumeBy) || 0));

// Sets, volume and PRs of a workout's lifts, against your bests before it ({ [id]: best } from bestsOf)
export function tallyLifts(exercises, { bests = {}, metaOf, bw = 0 }) {
  let volume = 0;
  let sets = 0;
  const prs = [];
  (exercises || []).forEach((ex) => {
    const meta = metaOf(ex.id);
    (ex.sets || []).filter(isWorking).forEach((s) => {
      sets++;
      volume += setVolume(meta, s, bw);
    });
    const pr = prOfLift(meta, ex.sets, bests[ex.id]);
    if (!pr) return;
    prs.push({ exerciseId: ex.id, name: meta.name || ex.id, ...pr, best1RM: pr.measure === 'reps' ? Math.round(pr.weight * (pr.reps === 1 ? 1 : 1 + Math.min(12, pr.reps) / 30)) : 0, bestWeight: pr.weight });
  });
  return { sets, volume: Math.round(volume), prs, prsCount: scoredPRs(prs).length };
}

const cleanSet = (s) => ({
  type: s.type || 'N',
  weight: s.weight ?? '',
  reps: s.reps ?? '',
  ...(s.secs !== undefined && s.secs !== '' ? { secs: Number(s.secs) || 0 } : {}),
  completed: true,
});

// The saved workout, exactly as Finish builds it.
// opts: { bests, metaOf, bw (your bodyweight, in the workout's unit), unit, endAt, sessionNote, feel, auto }
export function buildWorkoutDoc(aw, { bests = {}, metaOf, bw = 0, unit = 'lbs', endAt = Date.now(), sessionNote = '', feel = null, auto = null } = {}) {
  const durationSec = Math.max(60, Math.floor((endAt - aw.startedAt) / 1000));
  const { sets, volume, prs, prsCount } = tallyLifts(aw.exercises, { bests, metaOf, bw });
  const prep = prepDone(aw);
  const doc = {
    rv: RULES_V,
    unit: aw.unit || unit,
    counts: meetsRules(sets, durationSec),
    routineId: aw.routineId || 'custom',
    name: aw.name,
    category: aw.category || 'Custom',
    date: new Date(endAt).toISOString(),
    durationSec,
    totalVolume: volume,
    completedSets: sets,
    prsCount,
    prs,
    warmupDone: (aw.warmup || []).some((w) => w.completed),
    cooldownDone: (aw.cooldown || []).some((c) => c.completed),
    ...(prep.length ? { prep } : {}),
    runTime: aw.runTime || '',
    sessionNote: String(sessionNote || '').slice(0, 300),
    ...(feel ? { feel } : {}),
    ...(bw > 0 ? { bw } : {}),
    ...(aw.light ? { light: true } : {}),
    ...(aw.pic ? { picKey: String(aw.pic) } : {}), // (its gym picture: app/usePics.js)
    exercises: (aw.exercises || [])
      .map((ex) => ({
        id: ex.id,
        supersetGroup: ex.supersetGroup || null,
        ...(ex.effort ? { effort: ex.effort } : {}),
        // what Marcus had said, so he can compare next time
        ...(askedOf(ex.coach) ? { asked: askedOf(ex.coach) } : {}),
        sets: (ex.sets || []).filter((s) => s.completed).map(cleanSet),
      }))
      .filter((ex) => ex.sets.length),
    ...(auto ? { autoFinished: auto } : {}),
  };
  return { doc, newPRs: prs, completedSets: sets, totalVolume: volume, durationSec };
}

// Everything an auto-finish saves: the workout (ending when you last did something) + what's
// needed to resume it today
export function buildAutoFinish(aw, { bests, metaOf, bw, unit, now = Date.now(), resumeBy } = {}) {
  const endAt = Math.max(Number(aw.startedAt) + 60000, Math.min(now, lastProgressAt(aw)));
  const auto = {
    at: Math.min(now, lastProgressAt(aw) + IDLE_MS),
    idleMin: IDLE_MIN,
    resumeBy: resumeBy || resumeDeadline(aw.startedAt),
    session: aw,
  };
  return buildWorkoutDoc(aw, { bests, metaOf, bw, unit, endAt, auto });
}
