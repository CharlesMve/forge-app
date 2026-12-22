import { est1RM } from './records.js';
import { restDaysAt, pausedOn } from './trainPlan.js';

// ============================================================================
// SAFE MATH & SANITIZATION UTILITIES
// ============================================================================
export const clampNumber = (val, min = 0, max = 99999) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
};
export const getDateKey = (dateInput = new Date()) => {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
export const getStartOfWeek = (dateInput = new Date()) => {
  const d = new Date(dateInput);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
};
export const getStartOfMonth = (dateInput = new Date()) => {
  const d = new Date(dateInput);
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
};
// Estimated 1-rep max, rounded. Reps past 12 don't raise it (see records.js)
export const safe1RM = (weight, reps) => Math.round(est1RM(weight, reps));
export const formatDuration = (totalSec = 0) => {
  const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
};
export const generateSquadCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
};
// ============================================================================
// SMART REST-DAY-AWARE STREAK ENGINE
// ============================================================================
export const addDays = (date, delta) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
  d.setHours(0, 0, 0, 0);
  return d;
};
// A streak only grows two ways: training on back-to-back days, or skipping a
// day while that week (Mon–Sun) still has a rest day left. The weekly goal
// each week was trained under sets its rest days (goal 5 → 2 a week). Every day
// without a workout uses one, and the first skip past them resets the streak
// to 0. Paused days are skipped over. Today never counts against you: the day
// isn't over yet. The streak is the number of days trained since it last reset.
// (plan: a goal, or your goals over time and pauses; see trainPlan.js)
export const computeRestAwareStreak = (workouts, plan = 5, now = new Date()) => {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = getStartOfWeek(today);
  const allowedRest = restDaysAt(plan, today);

  const logged = new Set();
  let first = null;
  (Array.isArray(workouts) ? workouts : []).forEach((w) => {
    if (!w?.date) return;
    const d = new Date(w.date);
    if (Number.isNaN(d.getTime())) return;
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    if (day > today) return;
    logged.add(getDateKey(day));
    if (!first || day < first) first = day;
  });

  // This week's rest days used so far (Monday to yesterday)
  let usedThisWeek = 0;
  for (let d = new Date(weekStart); d < today; d = addDays(d, 1)) {
    const k = getDateKey(d);
    if (!logged.has(k) && !pausedOn(plan, k)) usedThisWeek++;
  }
  const restDaysRemaining = Math.max(0, allowedRest - usedThisWeek);
  const streakAliveThisWeek = usedThisWeek <= allowedRest;

  let streak = 0;
  if (first) {
    let skips = 0;
    let week = null;
    let allowed = 0;
    for (let d = getStartOfWeek(first); d <= today; d = addDays(d, 1)) {
      const wk = getStartOfWeek(d).getTime();
      if (wk !== week) {
        week = wk;
        skips = 0;
        allowed = restDaysAt(plan, d);
      }
      const k = getDateKey(d);
      if (logged.has(k)) {
        streak++;
        continue;
      }
      if (d.getTime() === today.getTime()) continue; // still time to train today
      if (pausedOn(plan, k)) continue;
      skips++;
      if (skips > allowed) streak = 0; // out of rest days this week: the streak resets
    }
  }

  return {
    streak,
    allowedRest,
    missedDaysBeforeToday: usedThisWeek,
    restDaysRemaining,
    streakAliveThisWeek,
  };
};
// A squadmate's streak is only updated when they open the app. If they've skipped past their rest days since
// their last workout, it's over, whatever their last sync says. (pauses: theirs, if they have any)
export const streakNow = (streak, lastWorkoutAt, weeklyTarget = 5, now = new Date(), pauses = []) => {
  const n = Number(streak) || 0;
  const last = lastWorkoutAt ? new Date(lastWorkoutAt) : null;
  if (!n || !last || Number.isNaN(last.getTime())) return n;
  const allowed = Math.max(0, 7 - clampNumber(weeklyTarget, 1, 7));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const plan = { log: [], pauses };
  let week = null;
  let skips = 0;
  for (let d = addDays(last, 1); d < today; d = addDays(d, 1)) {
    const wk = getStartOfWeek(d).getTime();
    if (wk !== week) {
      week = wk;
      skips = 0;
    }
    if (pausedOn(plan, getDateKey(d))) continue;
    skips++;
    if (skips > allowed) return 0;
  }
  return n;
};
export const calculatePlates = (targetWeight, barWeight, unit = 'lbs') => {
  const plateSizes =
    unit === 'lbs'
      ? [
          { weight: 45, color: 'bg-blue-500', height: 'h-20' },
          { weight: 35, color: 'bg-amber-400', height: 'h-16' },
          { weight: 25, color: 'bg-emerald-500', height: 'h-14' },
          { weight: 10, color: 'bg-zinc-200', height: 'h-12' },
          { weight: 5, color: 'bg-rose-500', height: 'h-10' },
          { weight: 2.5, color: 'bg-zinc-400', height: 'h-8' },
          { weight: 1.25, color: 'bg-orange-400', height: 'h-7' },
        ]
      : [
          { weight: 25, color: 'bg-rose-500', height: 'h-20' },
          { weight: 20, color: 'bg-blue-500', height: 'h-[72px]' },
          { weight: 15, color: 'bg-amber-400', height: 'h-16' },
          { weight: 10, color: 'bg-emerald-500', height: 'h-14' },
          { weight: 5, color: 'bg-zinc-200', height: 'h-12' },
          { weight: 2.5, color: 'bg-zinc-400', height: 'h-10' },
          { weight: 1.25, color: 'bg-orange-400', height: 'h-8' },
        ];

  let perSide = (clampNumber(targetWeight, 0, 2000) - clampNumber(barWeight, 0, 100)) / 2;
  if (perSide <= 0) return { plates: [], remainder: 0 };

  const plates = [];
  for (const p of plateSizes) {
    while (perSide >= p.weight - 0.001 && plates.length < 16) {
      plates.push(p);
      perSide = Math.round((perSide - p.weight) * 100) / 100;
    }
  }
  return { plates, remainder: Math.max(0, perSide) };
};
// ============================================================================
// FILE / CLIPBOARD HELPERS
// ============================================================================
export const readFileAsText = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
export const downloadTextFile = (filename, text) => {
  try {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
};

// Quick, non-cryptographic fingerprint of a string (to notice "something changed")
export const hashText = (str = '') => {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return `${str.length.toString(36)}-${(h >>> 0).toString(36)}`;
};
