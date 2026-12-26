// ============================================================================
// THE SQUAD LEAGUE
// Every week (Mon–Sun) you score points for training, scored against YOUR OWN
// plan, never on raw weight. Where you finish in the squad that week gives you
// league points; the most at the end of the month wins the season.
//
// A week's score (only workouts that count: 9+ sets, 30+ minutes):
//   Show up : 40 × (days ÷ your goal), up to 40
//   Days    : 4 for every day you train, so a bigger goal pays      → up to 28
//   Work    : 30 × (sets ÷ your usual week), up to 110%             → up to 33
//   PRs     : 5 each, up to 3                                       → up to 15
// Your usual week never drops below 9 sets a day, so slacking can't make it
// easy, and a lighter week Marcus asked for is held to a lighter bar.
//
// A finished week is final: its score is saved the first time you open the app
// afterwards and never worked out again. Plain functions, shared with the server.
// ============================================================================
import { getDateKey, getStartOfWeek, addDays } from './utils.js';
import { goalAt, pausedDaysIn, dayFromKey, shiftKey } from './trainPlan.js';
import { MIN_SETS, setsOf } from './rules.js';
import { dateText } from './textFormat.js';

export const LEAGUE_FROM = '2026-12-21'; // weeks before this keep the score they got under the old rules
export const SEASONS_FROM = '2027-01'; // the first season with a trophy (December is the preseason)
export const PLACE_POINTS = [10, 7, 5, 3, 1];
export const LIGHT_BAR = 0.7;
// 1st, 2nd, 3rd … (a squad goes up to 12)
export const ordinal = (n) => (n > 0 ? `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}` : '');
export const weekKeyOf = (date = new Date()) => getDateKey(getStartOfWeek(date));

const inRange = (w, start, end) => {
  const d = new Date(w.date);
  return d >= start && d < end;
};
export const weekStats = (workouts, weekStart) => {
  const end = addDays(weekStart, 7);
  const list = workouts.filter((w) => inRange(w, weekStart, end));
  const days = [...new Set(list.map((w) => getDateKey(w.date)))].sort();
  return {
    days,
    workouts: days.length,
    sets: list.reduce((n, w) => n + setsOf(w), 0),
    prs: list.reduce((n, w) => n + (Number(w.prsCount) || 0), 0),
    light: list.length > 0 && list.filter((w) => w.light).length * 2 >= list.length,
  };
};
// Average sets in the 4 weeks before this one (weeks you trained at all)
const usualSets = (workouts, weekStart) => {
  const totals = [];
  for (let i = 1; i <= 4; i++) {
    const s = weekStats(workouts, addDays(weekStart, -7 * i));
    if (s.sets > 0) totals.push(s.sets);
  }
  return totals.length ? totals.reduce((a, b) => a + b, 0) / totals.length : 0;
};

// How weeks were scored before the league (their results stand)
const oldScore = (workouts, weekStart, goal) => {
  const s = weekStats(workouts, weekStart);
  const baseline = Math.max(1, Math.round(usualSets(workouts, weekStart) || goal * 15));
  return Math.round(50 * Math.min(s.workouts / goal, 1.4)) + Math.round(40 * Math.min(s.sets / baseline, 1.5)) + 5 * Math.min(s.prs, 4);
};

// plan: your goals over time and your pauses (see trainPlan.js)
export function scoreWeek(workouts, weekStart, plan) {
  const start = getStartOfWeek(weekStart);
  const weekKey = getDateKey(start);
  const goal = goalAt(plan, start);
  const s = weekStats(workouts, start);
  if (weekKey < LEAGUE_FROM) return { weekKey, score: oldScore(workouts, start, goal), workouts: s.workouts, sets: s.sets, prCount: s.prs, goal, days: s.days, old: true };
  const paused = pausedDaysIn(plan, start);
  const out = paused >= 4; // mostly away: this week doesn't count for or against you
  // a few paused days: the goal and the bar shrink with them
  const goalNow = paused ? Math.max(1, Math.round((goal * (7 - paused)) / 7)) : goal;
  const usual = Math.max(goal * MIN_SETS, usualSets(workouts, start) || goal * 14);
  const bar = Math.max(1, usual * (goalNow / goal) * (s.light ? LIGHT_BAR : 1));
  const showUp = Math.round(40 * Math.min(1, s.workouts / goalNow));
  const dayPts = 4 * s.workouts;
  const work = Math.round(30 * Math.min(1.1, s.sets / bar));
  const prs = 5 * Math.min(3, s.prs);
  return {
    weekKey,
    score: showUp + dayPts + work + prs,
    showUp,
    dayPts,
    work,
    prs,
    workouts: s.workouts,
    days: s.days,
    sets: s.sets,
    prCount: s.prs,
    goal: goalNow,
    workPct: Math.round((s.sets / bar) * 100),
    ...(s.light ? { light: true } : {}),
    ...(out ? { out: true } : {}),
  };
}
// Roughly what one more workout adds, for "one more and you're ahead"
export const pointsPerWorkout = (goal) => Math.round(70 / Math.min(7, Math.max(1, Number(goal) || 5))) + 4;

const WEEKS_KEPT = 14;
// Your weeks: this one, and the finished ones (saved: the ones already final, from your profile)
export function buildLeague(workouts, plan, saved = {}, now = new Date()) {
  const thisWeek = getStartOfWeek(now);
  const current = scoreWeek(workouts, thisWeek, plan);
  const history = {};
  const satOut = [];
  const first = workouts.length ? new Date(Math.min(...workouts.map((w) => new Date(w.date).getTime() || Infinity))) : null;
  for (let i = 1; i <= WEEKS_KEPT; i++) {
    const start = addDays(thisWeek, -7 * i);
    const key = getDateKey(start);
    if (saved[key] !== undefined) {
      if (saved[key] === 'out') satOut.push(key);
      else history[key] = Number(saved[key]) || 0;
      continue;
    }
    if (!first || addDays(start, 7) <= first) continue;
    const r = scoreWeek(workouts, start, plan);
    if (r.out) satOut.push(key);
    else if (r.workouts > 0 || key >= LEAGUE_FROM) history[key] = r.score;
  }
  return { current, history, satOut, prevWeekKey: getDateKey(addDays(thisWeek, -7)) };
}
// Finished weeks that still need saving for good: { weekKey: score | 'out' }
export const weeksToSave = (league, saved = {}) => {
  const add = {};
  Object.entries(league.history).forEach(([k, v]) => saved[k] === undefined && (add[k] = v));
  league.satOut.forEach((k) => saved[k] === undefined && (add[k] = 'out'));
  return add;
};
export const keepWeeks = (saved) => Object.fromEntries(Object.entries(saved || {}).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 60));

export const weekEndsIn = (now = Date.now()) => {
  const ms = Math.max(0, addDays(getStartOfWeek(new Date(now)), 7) - now);
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  return d > 0 ? `${d}d ${h}h` : `${h}h ${Math.floor((ms % 3600000) / 60000)}m`;
};

// ============================================================================
// STANDINGS
// people: [{ uid, name, avatarColor, isMe, history: { weekKey: score }, satOut: [weekKey], current: { weekKey, score, out } }]
// ============================================================================
// Someone's result for a week: a score, 'out' (paused), or null (not around yet)
export function resultOf(p, weekKey) {
  if (p.current?.weekKey === weekKey) return p.current.out ? 'out' : Number(p.current.score) || 0;
  if ((p.satOut || []).includes(weekKey)) return 'out';
  if (p.history?.[weekKey] !== undefined) return Number(p.history[weekKey]) || 0;
  // here before that week but nothing for it: they didn't show up
  return Object.keys(p.history || {}).some((k) => k < weekKey) ? 0 : null;
}
// Everyone's place in a week. Ties share a place. Paused people sit it out; a zero scores no points.
export function placeWeek(people, weekKey) {
  const rows = people.map((p) => ({ ...p, result: resultOf(p, weekKey) })).filter((r) => r.result !== null);
  const inIt = rows.filter((r) => r.result !== 'out').sort((a, b) => b.result - a.result || (a.isMe ? -1 : b.isMe ? 1 : 0));
  const placed = inIt.map((r) => {
    const place = inIt.findIndex((x) => x.result === r.result) + 1;
    return { ...r, score: r.result, place, pts: r.result > 0 && inIt.length > 1 ? PLACE_POINTS[place - 1] || 1 : 0 };
  });
  return [...placed, ...rows.filter((r) => r.result === 'out').map((r) => ({ ...r, score: 0, out: true, place: null, pts: 0 }))];
}
// Who won a week and who came last (null when it's a tie at the top, or nobody trained)
export function weekVerdict(rows) {
  const inIt = rows.filter((r) => !r.out);
  if (inIt.length < 2) return null;
  const top = inIt[0].score;
  const winners = inIt.filter((r) => r.score === top);
  if (top <= 0) return null;
  if (winners.length > 1) return { tied: true, winners, winner: null, losers: [] };
  const low = inIt[inIt.length - 1].score;
  return { tied: false, winner: winners[0], winners, losers: inIt.filter((r) => r.score === low) };
}

// ---------------------------------------------------------------- seasons: one calendar month
// A week belongs to the month its Sunday is in
export const seasonOf = (weekKey) => shiftKey(weekKey, 6).slice(0, 7);
export const seasonWeeks = (season) => {
  const [y, m] = season.split('-').map(Number);
  const out = [];
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) if (new Date(y, m - 1, d).getDay() === 0) out.push(shiftKey(`${season}-${String(d).padStart(2, '0')}`, -6));
  return out;
};
export const prevSeason = (season) => {
  const [y, m] = season.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};
export const seasonName = (season, long = false) => {
  if (season < SEASONS_FROM) return 'Preseason';
  const d = dayFromKey(`${season}-01`);
  return dateText(d, 'en-US', long ? { month: 'long', year: 'numeric' } : { month: 'long' });
};
// The table: finished weeks, plus what you'd add if this week ended now (`live`).
// A week you were paused scores the average of your other weeks.
export function seasonTable(people, season, thisWeekKey) {
  const weeks = seasonWeeks(season);
  const doneWeeks = weeks.filter((k) => k < thisWeekKey);
  const byWeek = Object.fromEntries(weeks.filter((k) => k <= thisWeekKey).map((k) => [k, placeWeek(people, k)]));
  const rows = people.map((p) => {
    const played = doneWeeks.map((k) => byWeek[k].find((r) => r.uid === p.uid)).filter(Boolean);
    const scored = played.filter((r) => !r.out);
    const avg = scored.length ? Math.round(scored.reduce((a, r) => a + r.pts, 0) / scored.length) : 0;
    const now = byWeek[thisWeekKey]?.find((r) => r.uid === p.uid);
    return {
      ...p,
      pts: scored.reduce((a, r) => a + r.pts, 0) + (played.length - scored.length) * avg,
      live: now ? (now.out ? avg : now.pts) : 0,
      total: scored.reduce((a, r) => a + r.score, 0),
      wins: scored.filter((r) => r.place === 1 && r.score > 0).length,
      weeks: weeks.map((k) => {
        const r = byWeek[k]?.find((x) => x.uid === p.uid);
        return { key: k, state: k > thisWeekKey ? 'later' : k === thisWeekKey ? 'now' : 'done', place: r?.place || null, pts: r ? (r.out ? avg : r.pts) : null, out: Boolean(r?.out) };
      }),
    };
  });
  const sum = (r) => r.pts + r.live;
  rows.sort((a, b) => sum(b) - sum(a) || b.pts - a.pts || b.wins - a.wins || b.total - a.total || (a.isMe ? -1 : b.isMe ? 1 : 0));
  rows.forEach((r, i) => (r.place = i > 0 && sum(rows[i - 1]) === sum(r) && rows[i - 1].wins === r.wins ? rows[i - 1].place : i + 1));
  return { season, weeks, week: Math.max(1, weeks.filter((k) => k <= thisWeekKey).length), rows, over: weeks.every((k) => k < thisWeekKey) };
}
// Who won a finished season (null: too few weeks or people, a dead heat, or before seasons had trophies)
export function seasonChampion(people, season, thisWeekKey) {
  if (season < SEASONS_FROM) return null;
  const t = seasonTable(people, season, thisWeekKey);
  if (!t.over || people.length < 2) return null;
  const [a, b] = t.rows;
  if (!a || a.pts <= 0 || (b && b.pts === a.pts && b.wins === a.wins && b.total === a.total)) return null;
  return a;
}

// Weeks you both have a score for
export const headToHead = (mine, theirs, excludeKey) => {
  let w = 0;
  let l = 0;
  let t = 0;
  Object.keys(mine || {}).forEach((k) => {
    if (k === excludeKey || theirs?.[k] === undefined) return;
    if (mine[k] > theirs[k]) w++;
    else if (mine[k] < theirs[k]) l++;
    else t++;
  });
  return { w, l, t };
};
// A squadmate as the league sees them, from what they publish
export const leaguePerson = (m, thisWeekKey) => ({
  uid: m.uid,
  name: m.name || 'Athlete',
  avatarColor: m.avatarColor,
  streak: m.streak || 0,
  trophies: Array.isArray(m.trophies) ? m.trophies : [],
  pausedUntil: (Array.isArray(m.pauses) ? m.pauses : []).find((p) => p && p.from <= getDateKey(new Date()) && getDateKey(new Date()) <= p.to)?.to || null,
  // a score from an older week: they haven't opened the app since, so that week is final and this one is empty
  history: { ...(m.duelHistory || {}), ...(m.duelWeek && m.duelWeek < thisWeekKey && m.duel && !m.duel.out ? { [m.duelWeek]: Number(m.duel.score) || 0 } : {}) },
  satOut: [...(m.satOut || []), ...(m.duelWeek && m.duelWeek < thisWeekKey && m.duel?.out ? [m.duelWeek] : [])],
  current:
    m.duelWeek === thisWeekKey && m.duel
      ? { ...m.duel, score: Number(m.duel.score) || 0, days: Array.isArray(m.duel.days) ? m.duel.days : [], weekKey: thisWeekKey }
      : { weekKey: thisWeekKey, score: 0, workouts: 0, days: [], sets: 0, prCount: 0, goal: Number(m.weeklyTarget) || 5, workPct: 0 },
});
