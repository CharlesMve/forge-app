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
export const safe1RM = (weight, reps) => {
  const w = clampNumber(weight, 0, 2500);
  const r = clampNumber(reps, 0, 100);
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return Math.round(w);
  return Math.round(w * (1 + Math.min(r, 30) / 30));
};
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
export const computeRestAwareStreak = (workouts, weeklyTarget = 5) => {
  const goal = clampNumber(weeklyTarget, 1, 7);
  const allowedRest = Math.max(0, 7 - goal);

  if (!Array.isArray(workouts) || workouts.length === 0) {
    return {
      streak: 0,
      allowedRest,
      missedDaysBeforeToday: 0,
      restDaysRemaining: allowedRest,
      streakAliveThisWeek: true,
    };
  }

  const loggedSet = new Set();
  let firstWorkoutDate = null;

  workouts.forEach((w) => {
    if (!w?.date) return;
    const d = new Date(w.date);
    if (Number.isNaN(d.getTime())) return;
    const norm = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    loggedSet.add(getDateKey(norm));
    if (!firstWorkoutDate || norm < firstWorkoutDate) {
      firstWorkoutDate = norm;
    }
  });

  if (!firstWorkoutDate) {
    return {
      streak: 0,
      allowedRest,
      missedDaysBeforeToday: 0,
      restDaysRemaining: allowedRest,
      streakAliveThisWeek: true,
    };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = addDays(today, -1);
  const currentWeekMonday = getStartOfWeek();

  // 1. Evaluate the current week, Monday through yesterday.
  // Every day without a workout uses one of this week's rest days, including days
  // before your very first workout (so a first workout on Tuesday still leaves
  // Monday counted as a rest day). Only days from your first workout on can
  // break the streak, so starting mid-week never costs you a streak.
  const curStart = firstWorkoutDate > currentWeekMonday ? firstWorkoutDate : currentWeekMonday;
  let missedDaysBeforeToday = 0; // rest days used this week (shown on Today)
  let missedSinceStart = 0; // the ones that count against the streak
  let lastMissedInCurrentWeek = null;

  for (let d = new Date(currentWeekMonday); d <= yesterday; d = addDays(d, 1)) {
    if (loggedSet.has(getDateKey(d))) continue;
    missedDaysBeforeToday++;
    if (d >= curStart) {
      missedSinceStart++;
      lastMissedInCurrentWeek = new Date(d);
    }
  }

  const restDaysRemaining = Math.max(0, allowedRest - missedDaysBeforeToday);
  let streak = 0;

  // Count workouts in current week (including today if logged)
  if (missedSinceStart > allowedRest) {
    for (let d = addDays(lastMissedInCurrentWeek, 1); d <= today; d = addDays(d, 1)) {
      if (loggedSet.has(getDateKey(d))) streak++;
    }
    return {
      streak,
      allowedRest,
      missedDaysBeforeToday,
      restDaysRemaining: 0,
      streakAliveThisWeek: false,
    };
  }

  for (let d = new Date(curStart); d <= today; d = addDays(d, 1)) {
    if (loggedSet.has(getDateKey(d))) streak++;
  }

  // 2. Walk backward through completed prior weeks (Monday–Sunday)
  let weekMonday = addDays(currentWeekMonday, -7);
  for (let w = 0; w < 104; w++) {
    const weekSunday = addDays(weekMonday, 6);
    if (weekSunday < firstWorkoutDate) break;

    const evalStart = firstWorkoutDate > weekMonday ? firstWorkoutDate : weekMonday;
    let missed = 0;
    let lastMissed = null;
    let loggedInWeek = 0;

    for (let d = new Date(evalStart); d <= weekSunday; d = addDays(d, 1)) {
      if (loggedSet.has(getDateKey(d))) {
        loggedInWeek++;
      } else {
        missed++;
        lastMissed = new Date(d);
      }
    }

    if (missed <= allowedRest) {
      streak += loggedInWeek;
      weekMonday = addDays(weekMonday, -7);
    } else {
      if (lastMissed) {
        for (let d = addDays(lastMissed, 1); d <= weekSunday; d = addDays(d, 1)) {
          if (loggedSet.has(getDateKey(d))) streak++;
        }
      }
      break;
    }
  }

  return {
    streak,
    allowedRest,
    missedDaysBeforeToday,
    restDaysRemaining,
    streakAliveThisWeek: true,
  };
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
