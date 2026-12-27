// ============================================================================
// EVERYTHING WORKED OUT FROM YOUR WORKOUTS
// ============================================================================
import { useMemo } from 'react';
import { clampNumber, getDateKey, getStartOfWeek, getStartOfMonth, computeRestAwareStreak } from '../lib/utils.js';
import { countsFull, countsStreak, isWorking } from '../lib/rules.js';
import { bestsOf } from '../lib/records.js';
import { liftStats } from '../lib/dayIdentity.js';
import { goalAt, pausedOn } from '../lib/trainPlan.js';
import { prepStats } from '../lib/prep.js';

export function useStats({ workouts, routines, plan, metaOf, todayKey }) {
  // the ones that count for everything, and the ones that count for the streak (a forgotten one added in time)
  const counted = useMemo(() => workouts.filter(countsFull), [workouts]);
  const streaked = useMemo(() => {
    const s = workouts.filter(countsStreak);
    return s.length === counted.length ? counted : s;
  }, [workouts, counted]);

  const lifts = useMemo(() => liftStats(workouts, metaOf), [workouts, metaOf]);
  const bests = useMemo(() => bestsOf(workouts, metaOf), [workouts, metaOf]);
  const preps = useMemo(() => prepStats(workouts), [workouts]);

  const stats = useMemo(() => {
    const startWeek = getStartOfWeek();
    const startMonth = getStartOfMonth();
    const today = getDateKey(new Date());
    const midnight = new Date().setHours(0, 0, 0, 0);

    const week = streaked.filter((w) => new Date(w.date) >= startWeek);
    const weekDays = new Set(week.map((w) => getDateKey(w.date)));
    const s = computeRestAwareStreak(streaked, plan);

    const weekStrip = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startWeek);
      d.setDate(startWeek.getDate() + i);
      const key = getDateKey(d);
      const done = weekDays.has(key);
      const paused = pausedOn(plan, key);
      return { label: 'MTWTFSS'[i], key, done, paused, isToday: key === today, rest: !done && !paused && d.getTime() < midnight };
    });

    const lastExerciseMap = {};
    const recentPRs = [];
    [...workouts].reverse().forEach((w) => {
      if (Array.isArray(w.prs)) w.prs.forEach((p) => p.scored !== false && recentPRs.push({ ...p, date: w.date, unit: w.unit }));
      (w.exercises || []).forEach((ex) => {
        const done = (ex.sets || []).filter(isWorking);
        if (done.length) lastExerciseMap[ex.id] = { date: w.date, sets: done };
      });
    });

    // the day after the last one you did (freestyle and quick sessions don't move the rotation)
    let nextRoutine = routines[0] || null;
    const lastDay = workouts.find((w) => routines.some((r) => r.id === w.routineId));
    const idx = lastDay ? routines.findIndex((r) => r.id === lastDay.routineId) : -1;
    if (idx !== -1) nextRoutine = routines[(idx + 1) % routines.length];

    const lastByRoutine = {};
    workouts.forEach((w) => {
      if (w.routineId && !lastByRoutine[w.routineId]) lastByRoutine[w.routineId] = w.date;
    });
    const lastOfRoutine = {};
    workouts.forEach((w) => {
      if (w.routineId && !lastOfRoutine[w.routineId]) lastOfRoutine[w.routineId] = w;
    });

    return {
      goal: goalAt(plan),
      weekVolume: workouts.filter((w) => new Date(w.date) >= startWeek).reduce((n, w) => n + (Number(w.totalVolume) || 0), 0),
      uniqueWeekDays: weekDays.size,
      uniqueMonthDays: new Set(streaked.filter((w) => new Date(w.date) >= startMonth).map((w) => getDateKey(w.date))).size,
      streak: s.streak,
      allowedRest: s.allowedRest,
      restDaysRemaining: s.restDaysRemaining,
      streakAliveThisWeek: s.streakAliveThisWeek,
      trainedToday: weekDays.has(today),
      weekStrip,
      lastExerciseMap,
      recentPRs: recentPRs.reverse().slice(0, 4),
      nextRoutine,
      lastByRoutine,
      lastOfRoutine,
      prsWeek: counted.filter((w) => new Date(w.date) >= startWeek).reduce((n, w) => n + clampNumber(w.prsCount || 0, 0, 99), 0),
    };
  }, [workouts, counted, streaked, routines, plan, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return { counted, streaked, lifts, preps, bests, stats };
}
