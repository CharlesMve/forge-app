// ============================================================================
// AUTO-FINISH: a workout you forgot to finish. Once you're at least halfway
// through and haven't touched it for 90 minutes, it finishes itself, and the
// 90 idle minutes don't count: it ends when you last did something.
// You can resume it the same day (until 2 AM, for late-night sessions).
//
// Plain JS (no browser APIs): the app runs it while it's open, and the
// server's scheduled check runs the very same code when the app is closed.
// ============================================================================
export const IDLE_MS = 90 * 60 * 1000;
export const IDLE_MIN = 90;

const clamp = (v, lo, hi) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.min(hi, Math.max(lo, n));
};
const e1rm = (weight, reps) => {
  const w = clamp(weight, 0, 2500);
  const r = clamp(reps, 0, 100);
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return Math.round(w);
  return Math.round(w * (1 + Math.min(r, 30) / 30));
};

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

// Best lifts so far (to spot PRs), from your saved workouts: { [exerciseId]: { best1RM, bestWeight } }
export function prMapOf(workouts) {
  const map = {};
  [...(workouts || [])]
    .sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0))
    .forEach((w) =>
      (w.exercises || []).forEach((ex) =>
        (ex.sets || [])
          .filter((s) => s.completed && s.type !== 'W')
          .forEach((s) => {
            const wv = clamp(s.weight, 0, 2500);
            const rv = clamp(s.reps, 0, 100);
            const cur = map[ex.id] || { best1RM: 0, bestWeight: 0 };
            cur.best1RM = Math.max(cur.best1RM, e1rm(wv, rv));
            cur.bestWeight = Math.max(cur.bestWeight, wv);
            map[ex.id] = cur;
          })
      )
    );
  return map;
}

// The saved workout, exactly as Finish builds it. opts: { prMap, nameOf, endAt, sessionNote, feel, auto }
export function buildWorkoutDoc(aw, { prMap = {}, nameOf = (id) => id, endAt = Date.now(), sessionNote = '', feel = null, auto = null } = {}) {
  const durationSec = Math.max(60, Math.floor((endAt - aw.startedAt) / 1000));
  let totalVolume = 0;
  let completedSets = 0;
  const newPRs = [];
  (aw.exercises || []).forEach((ex) => {
    const prevPR = prMap[ex.id]; // undefined = first time logging this lift
    let exBest1RM = 0;
    let exBestWeight = 0;
    (ex.sets || []).forEach((s) => {
      if (s.completed && s.type !== 'W') {
        const w = clamp(s.weight, 0, 2500);
        const r = clamp(s.reps, 0, 100);
        totalVolume += w * r;
        completedSets++;
        const est = e1rm(w, r);
        if (est > exBest1RM) exBest1RM = est;
        if (w > exBestWeight) exBestWeight = w;
      }
    });
    if (prevPR && exBest1RM > 0 && (exBest1RM > prevPR.best1RM || exBestWeight > prevPR.bestWeight)) {
      newPRs.push({ exerciseId: ex.id, name: nameOf(ex.id), best1RM: exBest1RM, bestWeight: exBestWeight });
    }
  });
  const doc = {
    routineId: aw.routineId,
    name: aw.name,
    category: aw.category,
    date: new Date(endAt).toISOString(),
    durationSec,
    totalVolume: Math.round(totalVolume),
    completedSets,
    prsCount: newPRs.length,
    prs: newPRs,
    warmupDone: (aw.warmup || []).some((w) => w.completed),
    cooldownDone: (aw.cooldown || []).some((c) => c.completed),
    runTime: aw.runTime || '',
    sessionNote: String(sessionNote || '').slice(0, 300),
    ...(feel ? { feel } : {}),
    exercises: (aw.exercises || []).map((ex) => ({
      id: ex.id,
      supersetGroup: ex.supersetGroup || null,
      sets: (ex.sets || []).filter((s) => s.completed),
    })),
    ...(auto ? { autoFinished: auto } : {}),
  };
  return { doc, newPRs, completedSets, totalVolume: Math.round(totalVolume), durationSec };
}

// Everything an auto-finish saves: the workout (ending when you last did something) + what's
// needed to resume it today
export function buildAutoFinish(aw, { prMap, nameOf, now = Date.now(), resumeBy } = {}) {
  const endAt = Math.max(Number(aw.startedAt) + 60000, Math.min(now, lastProgressAt(aw)));
  const auto = {
    at: Math.min(now, lastProgressAt(aw) + IDLE_MS),
    idleMin: IDLE_MIN,
    resumeBy: resumeBy || resumeDeadline(aw.startedAt),
    session: aw,
  };
  return buildWorkoutDoc(aw, { prMap, nameOf, endAt, auto });
}
