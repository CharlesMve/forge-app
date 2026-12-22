// ============================================================================
// TRAIN PLAN: your weekly goal over time, and your pauses. Plain functions.
//
//  · Every week keeps the goal it was trained under. A new goal starts next
//    Monday, so changing it can never rewrite a streak, a league week or gains.
//  · A pause (sick or away) freezes the streak: paused days don't use rest
//    days and don't break anything, and they don't add anything either.
//
// Everything that needs a goal takes a "plan": a number (one goal for always),
// or { log: [{ from: 'YYYY-MM-DD', goal }], pauses: [{ from, to, why }] }.
// ============================================================================
export const PAUSES_PER_YEAR = 2;
export const PAUSE_MAX_DAYS = 7;
export const GOAL_MIN = 3;
export const GOAL_MAX = 7;

const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayFromKey = (key) => {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const shiftKey = (key, days) => {
  const d = dayFromKey(key);
  d.setDate(d.getDate() + days);
  return keyOf(d);
};
export const mondayOf = (date = new Date()) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};
const clampGoal = (g, lo = 1) => Math.max(lo, Math.min(7, Math.round(Number(g) || 5)));

// ---------------------------------------------------------------- the goal
// The goal a week is held to (date: any day of that week)
export function goalAt(plan, date = new Date()) {
  if (plan === null || plan === undefined) return 5;
  if (typeof plan !== 'object') return clampGoal(plan);
  const log = Array.isArray(plan) ? plan : plan.log;
  if (!Array.isArray(log) || !log.length) return clampGoal(plan.goal);
  const key = keyOf(mondayOf(date));
  let g = log[0].goal;
  for (const e of log) if (String(e.from) <= key) g = e.goal;
  return clampGoal(g);
}
export const restDaysAt = (plan, date) => Math.max(0, 7 - goalAt(plan, date));

const START = '0000-00-00';
// A tidy log from the profile (an account from before goals were locked: its goal today, for every week so far)
export function goalLogOf(profile) {
  const log = Array.isArray(profile?.goalLog) ? profile.goalLog.filter((e) => e && e.from !== undefined && Number(e.goal)) : [];
  if (!log.length) return [{ from: START, goal: clampGoal(profile?.weeklyTarget) }];
  return [...log].sort((a, b) => (String(a.from) < String(b.from) ? -1 : 1));
}
// Next week's goal, when it's going to change: { goal, from } or null
export function upcomingGoal(log, now = new Date()) {
  const key = keyOf(mondayOf(now));
  const next = (log || []).find((e) => String(e.from) > key);
  return next && clampGoal(next.goal) !== goalAt({ log }, now) ? { goal: clampGoal(next.goal), from: next.from } : null;
}
// Pick a new goal: from next Monday (fresh: nothing trained yet, so right away)
export function withGoal(log, goal, { fresh = false, now = new Date() } = {}) {
  const g = clampGoal(goal, GOAL_MIN);
  if (fresh) return [{ from: START, goal: g }];
  const thisWeek = keyOf(mondayOf(now));
  const past = (log || []).filter((e) => String(e.from) <= thisWeek);
  if (g === goalAt({ log: past }, now)) return past;
  return [...past, { from: shiftKey(thisWeek, 7), goal: g }];
}

// ---------------------------------------------------------------- pauses
const pausesOf = (plan) => (plan && typeof plan === 'object' && Array.isArray(plan.pauses) ? plan.pauses : []);
export const pausedOn = (plan, dayKey) => pausesOf(plan).some((p) => p && p.from <= dayKey && dayKey <= p.to);
export const activePause = (pauses, now = new Date()) => {
  const k = keyOf(now);
  return (pauses || []).find((p) => p && p.from <= k && k <= p.to) || null;
};
export const pausedDaysIn = (plan, weekStart) => {
  let n = 0;
  const key = keyOf(mondayOf(weekStart));
  for (let i = 0; i < 7; i++) if (pausedOn(plan, shiftKey(key, i))) n++;
  return n;
};
// Mostly paused (4+ days): the week sits out of the league
export const weekSatOut = (plan, weekStart) => pausedDaysIn(plan, weekStart) >= 4;
export const pausesLeft = (pauses, now = new Date()) => {
  const y = String(now.getFullYear());
  return Math.max(0, PAUSES_PER_YEAR - (pauses || []).filter((p) => p && String(p.from).startsWith(y)).length);
};
// Start one today (tomorrow if you've already trained today). Returns the new list, or null when there's none left.
export function startPause(pauses, { days, why = 'sick', trainedToday = false, now = new Date() }) {
  if (activePause(pauses, now) || pausesLeft(pauses, now) <= 0) return null;
  const from = shiftKey(keyOf(now), trainedToday ? 1 : 0);
  const n = Math.max(1, Math.min(PAUSE_MAX_DAYS, Math.round(Number(days) || 1)));
  return [...(pauses || []), { from, to: shiftKey(from, n - 1), why, at: now.toISOString() }];
}
// Back early: it ends yesterday. A pause you call off before it covered a single day doesn't count as used.
export function endPause(pauses, now = new Date()) {
  const k = keyOf(now);
  return (pauses || [])
    .map((p) => (p && p.to >= k && p.from <= k ? { ...p, to: shiftKey(k, -1) } : p))
    .filter((p) => p && p.from <= p.to);
}
export const pauseDaysLeft = (p, now = new Date()) => (p ? Math.round((dayFromKey(p.to) - dayFromKey(keyOf(now))) / 86400000) + 1 : 0);

export const planOf = (profile) => ({ log: goalLogOf(profile), pauses: Array.isArray(profile?.pauses) ? profile.pauses : [] });
