// ============================================================================
// WHAT COUNTS. One place for the rules the whole app (and the server) follows.
//
//  · A workout counts (streak, league, Plates, quests, gains) with at least
//    9 working sets AND 30 minutes. Anything less is only history.
//  · A run counts at 20 minutes or 2 miles, whichever comes first (runs.js).
//  · Any other workout with no sets counts for nothing, ever.
//  · You can edit a workout for 7 days. Then it's locked for good.
//  · Forgot to log one? You can add it until 48 hours after that day ended.
//    It counts for history, charts and your streak, never for Plates, the
//    league, quests or gains.
//
// Workouts from before these rules (no `rv` on them) keep counting.
// ============================================================================
export const RULES_V = 2;
export const MIN_SETS = 9;
export const MIN_MINUTES = 30;
export const RUN_SECS = 20 * 60;
export const RUN_MILES = 2;
export const RUN_MAX_SEC = 12 * 3600;
export const RUN_MAX_MI = 100;
const FASTEST = 220; // seconds a mile. Nobody's quicker than that: a typo, so the distance doesn't count
export const EDIT_DAYS = 7;
export const ADD_HOURS = 48;
const DAY = 86400000;

export const isWorking = (s) => Boolean(s && s.completed && s.type !== 'W');
export const setsOf = (w) => {
  if (!w) return 0;
  if (Array.isArray(w.exercises)) {
    const n = w.exercises.reduce((a, ex) => a + (ex.sets || []).filter(isWorking).length, 0);
    if (n || w.exercises.length) return n;
  }
  return Number(w.completedSets) || 0;
};

export const isRun = (w) => w?.kind === 'run' && Boolean(w.run);
export const plausible = (run) => (Number(run?.secs) || 0) >= (Number(run?.mi) || 0) * FASTEST;
export const runMeets = (run) => {
  const secs = Number(run?.secs) || 0;
  const mi = Number(run?.mi) || 0; // (a hair under: 3.2 km is two miles to anybody)
  return secs >= RUN_SECS || (mi >= RUN_MILES - 0.015 && plausible(run));
};
// How much work it was, in sets: a run that only just counts is worth as much as a workout that only just does
export const workOf = (w) => {
  if (!isRun(w)) return setsOf(w);
  if (!runMeets(w.run)) return 0;
  const mi = plausible(w.run) ? Number(w.run.mi) || 0 : 0;
  return Math.min(24, Math.round(MIN_SETS * Math.max(1, w.run.secs / RUN_SECS, mi / RUN_MILES)));
};

// Enough for a workout to count? (while it's going, or as it's saved)
export const meetsRules = (sets, seconds) => sets >= MIN_SETS && seconds >= MIN_MINUTES * 60;

// Plates, league, quests, gains
export function countsFull(w) {
  if (isRun(w)) return !w.late && w.counts !== false && runMeets(w.run);
  const n = setsOf(w);
  if (n <= 0) return false;
  if ((Number(w.rv) || 0) < RULES_V) return true;
  return !w.late && w.counts !== false && n >= MIN_SETS;
}
// The streak (a forgotten workout you added in time counts here too)
export function countsStreak(w) {
  if (w?.late) return isRun(w) ? runMeets(w.run) : setsOf(w) >= MIN_SETS;
  return countsFull(w);
}

// ---------------------------------------------------------------- editing
export const editableUntil = (w) => new Date(w?.date || 0).getTime() + EDIT_DAYS * DAY;
export const canEdit = (w, now = Date.now()) => Number.isFinite(editableUntil(w)) && now < editableUntil(w);

// ---------------------------------------------------------------- adding a forgotten one
const startOf = (key) => {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, m - 1, d);
};
// The last moment a workout can still be added to that day
export const addDeadline = (dayKey) => {
  const d = startOf(dayKey);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() + ADD_HOURS * 3600000;
};
// Past days only: today is for training, not for typing it in
export const canAddTo = (dayKey, now = new Date()) => {
  const end = new Date(startOf(dayKey).getFullYear(), startOf(dayKey).getMonth(), startOf(dayKey).getDate() + 1).getTime();
  return end <= now.getTime() && now.getTime() < addDeadline(dayKey);
};
export const leftText = (ms) => {
  const h = Math.floor(ms / 3600000);
  if (h >= 48) return `${Math.floor(h / 24)} days`;
  if (h >= 24) return `1 day ${h - 24 ? `${h - 24}h` : ''}`.trim();
  if (h >= 1) return `${h} hour${h === 1 ? '' : 's'}`;
  return `${Math.max(1, Math.floor(ms / 60000))} min`;
};
