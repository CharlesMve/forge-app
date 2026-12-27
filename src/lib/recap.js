import { countsStreak, isWorking } from './rules.js';
import { goalAt, dayFromKey, weekSatOut } from './trainPlan.js';
import { creditsOf, measureOf } from './exerciseData.js';
import { prepCredits, setWorth } from './prep.js';
import { prFigure, scoredPRs, secsOf } from './records.js';
import { seasonWeeks } from './league.js';
import { getDateKey, addDays, safe1RM, computeRestAwareStreak } from './utils.js';
import { dateText } from './textFormat.js';

// ============================================================================
// THE MONTHLY RECAP, in numbers. What it looks like is in src/recap.
// ============================================================================
export const monthKeyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const monthLabel = (d) => dateText(d, 'en-US', { month: 'long', year: 'numeric' });
export const monthName = (d) => dateText(d, 'en-US', { month: 'long' });

const LBS_OBJECTS = [
  { key: 'whale', name: 'blue whale', plural: 'blue whales', lbs: 300000 },
  { key: 'semi', name: 'loaded semi truck', plural: 'loaded semi trucks', lbs: 80000 },
  { key: 'bus', name: 'school bus', plural: 'school buses', lbs: 25000 },
  { key: 'elephant', name: 'African elephant', plural: 'African elephants', lbs: 13000 },
  { key: 'pickup', name: 'pickup truck', plural: 'pickup trucks', lbs: 5500 },
  { key: 'piano', name: 'grand piano', plural: 'grand pianos', lbs: 1000 },
  { key: 'bear', name: 'grizzly bear', plural: 'grizzly bears', lbs: 600 },
];
// "2.7 loaded semi trucks": the biggest thing you moved at least one and a half of
export const volumeComparison = (volume, unit) => {
  const lbs = unit === 'kg' ? volume * 2.20462 : volume;
  if (lbs <= 0) return null;
  const obj = LBS_OBJECTS.find((o) => lbs / o.lbs >= 1.5) || LBS_OBJECTS.find((o) => lbs / o.lbs >= 1) || LBS_OBJECTS[LBS_OBJECTS.length - 1];
  const count = lbs / obj.lbs;
  const shown = count >= 10 ? Math.round(count) : Math.round(count * 10) / 10;
  return { key: obj.key, count: shown, name: shown === 1 ? obj.name : obj.plural };
};

// ---------------------------------------------------------------- when you train
// (minutes past midnight, with the small hours counted as part of the night before)
export const SHIFTS = {
  early: { name: 'Early shift', from: 4 * 60, to: 9 * 60 },
  day: { name: 'Day shift', from: 9 * 60, to: 16 * 60 },
  evening: { name: 'Evening shift', from: 16 * 60, to: 21 * 60 },
  night: { name: 'Night shift', from: 21 * 60, to: 28 * 60 },
};
const shiftOf = (min) => Object.keys(SHIFTS).find((k) => min >= SHIFTS[k].from && min < SHIFTS[k].to) || 'night';
const minutesOf = (d) => {
  const m = d.getHours() * 60 + d.getMinutes();
  return m < 240 ? m + 1440 : m;
};
export const clockText = (min, short = false) => {
  const m = Math.round(min) % 1440;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  return short ? `${h % 12 || 12}:${mm}${h < 12 ? 'a' : 'p'}` : `${h % 12 || 12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
};
const middle = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

// ---------------------------------------------------------------- the job you did this month, from what stood out
const MUSCLE_JOBS = {
  Chest: ['Press Operator', 'Chest got the most of you.'],
  Back: ['Backbone', 'Nobody pulled more than your back did.'],
  Shoulders: ['Overhead Crane', 'Shoulders carried the month.'],
  Quads: ['Legs Department', 'You never skipped the bottom half.'],
  'Hamstrings/Glutes': ['Rear Loader', 'Hams and glutes did the heavy lifting.'],
  Biceps: ['Arms Dealer', 'Curls came first this month.'],
  Triceps: ['Arms Dealer', 'Triceps got more work than anything else.'],
  Core: ['Core Engineer', 'The middle of you did overtime.'],
  Calves: ['Ground Floor', 'Calves got the most sets. Rare.'],
  Forearms: ['Grip Tester', 'Your forearms outworked everything else.'],
};
function jobOf(r, { first, weekend, avgReps, topShare }) {
  const all = r.weeks >= 3 && r.weeksHit === r.weeks;
  const list = [
    first && ['Apprentice', 'Your first month on the job.'],
    r.record.volume && r.sessions >= 8 && ['Heavy Hauler', 'More weight moved than any month before it.'],
    r.prCount >= 12 && ['Demolition Crew', `${r.prCount} records broken in one month.`],
    r.avgSec >= 80 * 60 && ['Overtime Boss', `${Math.round(r.avgSec / 60)} minutes a shift, on average.`],
    all && r.streakBest >= 20 && ['Foreman', 'Every weekly goal hit. You run this place.'],
    weekend >= 0.6 && r.sessions >= 4 && ['Weekend Warrior', 'Most of your work happened Saturday and Sunday.'],
    avgReps > 0 && avgReps <= 6 && ['Ironworker', 'Heavy weight, low reps, no small talk.'],
    r.fresh.length >= 8 && ['Test Engineer', `${r.fresh.length} lifts you’d never done before.`],
    all && ['Foreman', 'Every weekly goal hit. You run this place.'],
    r.avgSec <= 42 * 60 && r.sessions >= 6 && ['Rapid Response', 'In, done and out before the chalk settles.'],
    avgReps >= 13 && ['Machine Operator', `${Math.round(avgReps)} reps a set, on average.`],
    r.topMuscle && topShare >= 0.2 && MUSCLE_JOBS[r.topMuscle.name],
    ['Steelworker', 'Showed up, picked it up, put it down.'],
  ].filter(Boolean);
  const [title, why] = list[0];
  return { title, why };
}

const ON_BODY = new Set(['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings/Glutes', 'Biceps', 'Triceps', 'Forearms', 'Core', 'Calves']);
// (nobody's forearms are missing)
const OFTEN = ['Chest', 'Back', 'Shoulders', 'Quads', 'Hamstrings/Glutes', 'Biceps', 'Triceps', 'Core', 'Calves'];
const repsIn = (s) => Math.min(200, Math.max(0, Number(s.reps) || 0));

export const buildMonthlyRecap = (workouts, metaOf, plan, monthStart, unit = 'lbs') => {
  const start = new Date(monthStart.getFullYear(), monthStart.getMonth(), 1);
  const end = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);
  const prevStart = new Date(start.getFullYear(), start.getMonth() - 1, 1);
  const byDate = workouts.map((w) => ({ w, at: new Date(w.date) })).filter((x) => !Number.isNaN(x.at.getTime()));
  const inMonth = byDate.filter((x) => x.at >= start && x.at < end).sort((a, b) => a.at - b.at);
  if (inMonth.length === 0) return null;
  const before = byDate.filter((x) => x.at < start);
  const inPrev = before.filter((x) => x.at >= prevStart);
  const sum = (list, f) => list.reduce((n, x) => n + (Number(f(x.w)) || 0), 0);

  const size = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const dayVolume = Array(size).fill(0);
  const punches = [];
  inMonth.forEach(({ w, at }) => {
    const sets = (w.exercises || []).reduce((m, ex) => m + (ex.sets || []).filter(isWorking).length, 0);
    const sec = Math.max(0, Number(w.durationSec) || 0);
    const vol = Math.max(0, Number(w.totalVolume) || 0);
    dayVolume[at.getDate() - 1] += Math.max(vol, 1);
    // (one added later has no real time of day)
    punches.push({ day: at.getDate(), min: w.late ? null : minutesOf(new Date(at.getTime() - sec * 1000)), sec, sets, volume: vol, name: w.name || 'Workout', prs: Math.min(99, Number(w.prsCount) || 0) });
  });
  const days = new Set(inMonth.map((x) => getDateKey(x.at)));
  const totalSec = punches.reduce((n, p) => n + p.sec, 0);
  const volume = punches.reduce((n, p) => n + p.volume, 0);
  const prevVolume = sum(inPrev, (w) => w.totalVolume);

  // ---- lifts: how much of each, and what got stronger
  const best = {};
  const seen = new Set();
  before.forEach(({ w }) =>
    (w.exercises || []).forEach((ex) =>
      (ex.sets || []).filter(isWorking).forEach((s) => {
        seen.add(ex.id);
        best[ex.id] = Math.max(best[ex.id] || 0, safe1RM(s.weight, s.reps));
      })
    )
  );
  const lifts = {};
  const muscles = {};
  const weekday = Array(7).fill(0);
  let heaviest = null;
  let repSets = 0;
  inMonth.forEach(({ w, at }) => {
    weekday[at.getDay()] += 1;
    (w.exercises || []).forEach((ex) => {
      const done = (ex.sets || []).filter(isWorking);
      if (!done.length) return;
      const meta = metaOf(ex.id);
      const kind = measureOf(meta);
      const l = (lifts[ex.id] = lifts[ex.id] || { id: ex.id, name: meta.name, sets: 0, reps: 0, secs: 0, best: 0, prep: Boolean(meta.prepOnly) });
      l.sets += done.length;
      done.forEach((s) => {
        if (kind === 'time' || kind === 'carry') l.secs += secsOf(s);
        else {
          l.reps += repsIn(s);
          repSets += 1;
        }
        const kg = Number(s.weight) || 0;
        if (kind === 'reps') {
          l.best = Math.max(l.best, safe1RM(s.weight, s.reps));
          if (kg > 0 && repsIn(s) > 0 && (!heaviest || kg > heaviest.weight || (kg === heaviest.weight && repsIn(s) > heaviest.reps))) heaviest = { id: ex.id, name: meta.name, weight: kg, reps: repsIn(s) };
        }
      });
      const worth = setWorth(meta, done);
      Object.entries(creditsOf(meta)).forEach(([m, k]) => (muscles[m] = (muscles[m] || 0) + worth * k));
    });
    (w.prep || []).forEach((p) => Object.entries(prepCredits(p, metaOf).credits).forEach(([m, n]) => (muscles[m] = (muscles[m] || 0) + n)));
  });
  Object.keys(muscles).forEach((m) => (muscles[m] = Math.round(muscles[m] * 10) / 10));
  const all = Object.values(lifts);
  const reps = all.reduce((n, l) => n + l.reps, 0);
  const sets = all.reduce((n, l) => n + l.sets, 0);
  const most = all.filter((l) => !l.prep).sort((a, b) => b.sets - a.sets || b.reps - a.reps);
  const jumps = all
    .filter((l) => l.best > 0 && best[l.id] > 0 && l.best > best[l.id])
    .map((l) => ({ id: l.id, name: l.name, from: best[l.id], to: l.best, gain: l.best - best[l.id], pct: (l.best - best[l.id]) / best[l.id] }))
    .sort((a, b) => b.pct - a.pct);
  const fresh = before.length ? all.filter((l) => !seen.has(l.id) && !l.prep).map((l) => l.name) : [];
  // the one you left out, if there is one, and when it last got some work
  const top = Math.max(0, ...Object.values(muscles));
  const cold = inMonth.length >= 4 ? OFTEN.map((m) => [m, muscles[m] || 0]).sort((a, b) => a[1] - b[1])[0] : null;
  let missing = null;
  if (cold && cold[1] < top * 0.22) {
    let last = null;
    byDate.forEach(({ w, at }) => {
      if (at < end && (!last || at > last) && (w.exercises || []).some((ex) => (ex.sets || []).some(isWorking) && creditsOf(metaOf(ex.id))[cold[0]] === 1)) last = at;
    });
    missing = { name: cold[0], sets: cold[1], last };
  }
  const ranked = Object.entries(muscles).filter(([m]) => ON_BODY.has(m)).sort((a, b) => b[1] - a[1]);
  const prs = inMonth.flatMap(({ w, at }) => scoredPRs(w.prs).map((p) => ({ name: p.name, id: p.exerciseId, day: at.getDate(), ...prFigure(p, w.unit || unit) }))).filter((p) => p.name && p.big);
  const prCount = punches.reduce((n, p) => n + p.prs, 0);

  // ---- weeks that ended this month: did you hit your goal?
  const firstEver = byDate.reduce((a, x) => (!a || x.at < a ? x.at : a), null);
  const streaked = workouts.filter(countsStreak);
  const weekRows = seasonWeeks(monthKeyOf(start))
    .map(dayFromKey)
    .filter((d) => addDays(d, 7) > firstEver && !weekSatOut(plan, d))
    .map((d) => {
      const until = addDays(d, 7);
      const n = new Set(streaked.filter((w) => new Date(w.date) >= d && new Date(w.date) < until).map((w) => getDateKey(w.date))).size;
      return { days: n, goal: goalAt(plan, d), hit: n >= goalAt(plan, d) };
    });
  const weeks = weekRows.length;
  const weeksHit = weekRows.filter((x) => x.hit).length;
  let streakBest = 0;
  for (let i = 1; i <= size; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), i, 23, 59);
    if (dayVolume[i - 1] > 0) streakBest = Math.max(streakBest, computeRestAwareStreak(streaked, plan, d).streak);
  }

  // ---- against every month before it
  const months = {};
  before.forEach(({ w, at }) => {
    const m = (months[monthKeyOf(at)] = months[monthKeyOf(at)] || { volume: 0, days: new Set() });
    m.volume += Number(w.totalVolume) || 0;
    m.days.add(getDateKey(at));
  });
  const past = Object.values(months);
  const record = { volume: past.length >= 2 && volume > 0 && past.every((m) => volume > m.volume), days: past.length >= 2 && past.every((m) => days.size > m.days.size) };

  // ---- the clock
  const timed = punches.filter((p) => p.min !== null);
  const tally = {};
  timed.forEach((p) => (tally[shiftOf(p.min)] = (tally[shiftOf(p.min)] || 0) + 1));
  const shift = Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0] || null;
  const by = (f) => timed.reduce((a, p) => (!a || f(p, a) ? p : a), null);
  const bigDay = punches.reduce((a, p) => (!a || p.volume > a.volume ? p : a), null);
  const topDay = weekday.indexOf(Math.max(...weekday));

  const out = {
    monthKey: monthKeyOf(start),
    label: monthLabel(start),
    name: monthName(start),
    start,
    end,
    size,
    sessions: inMonth.length,
    days: days.size,
    punches,
    dayVolume,
    totalSec,
    avgSec: Math.round(totalSec / inMonth.length),
    volume: Math.round(volume),
    volumeChangePct: prevVolume > 0 ? Math.round(((volume - prevVolume) / prevVolume) * 100) : null,
    daysChange: inPrev.length > 0 ? days.size - new Set(inPrev.map((x) => getDateKey(x.at))).size : null,
    prevName: monthName(prevStart),
    record,
    sets,
    reps,
    prCount,
    prs,
    jumps,
    heaviest,
    most: most.slice(0, 5),
    fresh,
    muscles,
    topMuscle: ranked[0] ? { name: ranked[0][0], sets: ranked[0][1] } : null,
    ranked,
    missing,
    weeks,
    weeksHit,
    streakBest,
    shift: shift ? { key: shift, ...SHIFTS[shift], share: tally[shift] / timed.length } : null,
    usual: timed.length ? middle(timed.map((p) => p.min)) : null,
    earliest: by((p, a) => p.min < a.min),
    latest: by((p, a) => p.min > a.min),
    bigDay: bigDay?.volume > 0 ? bigDay : null,
    topDay: ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'][topDay],
    topDayCount: weekday[topDay],
  };
  const total = ranked.reduce((n, [, v]) => n + v, 0);
  out.job = jobOf(out, { first: before.length === 0, weekend: (weekday[0] + weekday[6]) / inMonth.length, avgReps: repSets ? reps / repSets : 0, topShare: total ? (ranked[0]?.[1] || 0) / total : 0 });
  return out;
};

// Months (newest first) that have at least one workout, excluding the current month
export const recapMonths = (workouts, limit = 6) => {
  const now = new Date();
  const current = monthKeyOf(now);
  const keys = new Set();
  workouts.forEach((w) => {
    const d = new Date(w.date);
    if (!Number.isNaN(d.getTime())) keys.add(monthKeyOf(d));
  });
  return [...keys]
    .filter((k) => k < current)
    .sort()
    .reverse()
    .slice(0, limit)
    .map((k) => {
      const [y, m] = k.split('-').map(Number);
      return new Date(y, m - 1, 1);
    });
};
