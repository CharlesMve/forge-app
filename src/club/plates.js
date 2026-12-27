// ============================================================================
// PLATES: the Club's currency, its quests and milestones. Plain functions
// (no React, no engine) so the app, the Club tab and the tests share them.
// Everything here is fed workouts that count (9+ sets and 30+ minutes; see
// lib/rules.js), and `goal` can be a plan (your goals over time and pauses).
//
// Where Plates come from
//  · your first workout of the day (a second or third one that day earns nothing):
//    a base amount, a little more for more working sets (less and less per set),
//    and a bonus for PRs. Then your streak multiplies it: slowly at first, then
//    faster, up to 4× at a 15-day streak (≈27 on day 1, ≈110 on day 15+)
//  · levels: every day in your plan levels up the more you do it, and each new level pays
//  · quests: weekly ones, squad ones, and one-time milestones. Only your first
//    two workouts of a day count toward them. Easy ones pay little.
//  · when the Club arrives: 500 for everyone, plus back pay for your logged history
//    (up to 650)
// Where they go: unlocking clothes and accessories in Customize, and things for the whole squad's Club (house.js).
//
// The wallet is a ledger of keyed entries kept on your profile (balance = the
// sum). Writing an entry twice is harmless, so two phones or a retry can never
// pay the same thing twice:
//   w:<day>        your first workout that day        q:<week>:<quest>  a quest
//   m:<milestone>  a milestone                        o:<item>          an unlock (−price; 0 = grandfathered)
//   c:<thing>:<when>  put toward something for the whole squad's Club (house.js; −amount)   r:<thing>:<squad>  the part that wasn't needed
//   h:<thing>      something you paid for by yourself, from before you could share it (−price; 0 = paid back)
//   tut            the 400 the app gives you to try that out with (once)
//   l:<day of your plan>:<level>  a day of yours reached a level (0 = it was already there when levels started paying)
//   gift           the 500 everyone starts with       bp                back pay
// ============================================================================
import { getDateKey, getStartOfWeek, addDays } from '../lib/utils.js';
import { gainsFromWorkouts, gainsPct } from './clubData.js';
import { restDaysAt, pausedOn } from '../lib/trainPlan.js';
import { countsFull } from '../lib/rules.js';
import { itemsIn, priceOf } from './shop.js';
import { chippedInto } from './house.js';
import { MASTERY, masteryOf, timesDone } from '../lib/dayIdentity.js';

// v2: the wallet the Club launches with (a v1 wallet, from testing before launch, starts over)
export const PLATES_V = 2;
export const EARN = { base: 20, light: 5, setsMax: 14, setsK: 14, pr: [10, 6, 4, 2, 2], backPayCap: 650, gift: 500, streakCap: 15, streakMax: 4 };
export const QUEST_DAILY_CAP = 2; // workouts a day that count toward quests

export const weekKeyOf = (d = new Date()) => getDateKey(getStartOfWeek(d));
const dayOf = (key) => {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const num = (v) => Math.max(0, Number(v) || 0);
const prsIn = (w) => num(w?.prsCount ?? (Array.isArray(w?.prs) ? w.prs.length : 0));

// ---------------------------------------------------------------- earning
// The streak multiplier: 1× on day 1, climbing faster the longer it goes, 4× from a 15-day streak on
export function streakMult(streak) {
  const s = Math.max(1, Math.min(EARN.streakCap, Math.floor(Number(streak) || 1)));
  const k = (s - 1) / (EARN.streakCap - 1);
  return 1 + (EARN.streakMax - 1) * k * k;
}
// What a workout pays when it's your first of the day (streak: your streak that day, counting it)
export function earnFor(w, streak = 1) {
  if (!w) return 0;
  const sets = num(w.completedSets);
  const real = sets > 0 || num(w.durationSec) >= 600 || Boolean(w.runTime);
  const base = real ? EARN.base : EARN.light;
  const setBonus = Math.round(EARN.setsMax * (1 - Math.exp(-sets / EARN.setsK)));
  const prBonus = EARN.pr.slice(0, prsIn(w)).reduce((a, b) => a + b, 0);
  return Math.round((base + setBonus + prBonus) * streakMult(streak));
}
// did the streak add anything to this workout's pay?
export const streakBoosted = (w, streak) => earnFor(w, streak) > earnFor(w, 1);

// Your streak at the end of each day you trained (the app's rules: back-to-back days, or a skip while the
// week still has a rest day left; paused days are skipped over; today is never a skip)
export function streaksByDay(workouts, plan = 5, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = getDateKey(today);
  const set = new Set((workouts || []).map((w) => getDateKey(w?.date)).filter((k) => k && k <= todayKey));
  const out = new Map();
  if (!set.size) return out;
  const first = dayOf([...set].sort()[0]);
  let streak = 0;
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
    if (set.has(k)) {
      streak++;
      out.set(k, streak);
      continue;
    }
    if (k === todayKey || pausedOn(plan, k)) continue;
    skips++;
    if (skips > allowed) streak = 0;
  }
  return out;
}

const byDate = (a, b) => new Date(a.date || 0) - new Date(b.date || 0);
// each day's first (earliest finished) workout
export function firstOfDay(workouts) {
  const map = new Map();
  for (const w of [...(workouts || [])].sort(byDate)) {
    const k = getDateKey(w?.date);
    if (k && !map.has(k)) map.set(k, w);
  }
  return map;
}
// the workouts that count toward quests: the first two of each day
export function countedWorkouts(workouts) {
  const per = new Map();
  const out = [];
  for (const w of [...(workouts || [])].sort(byDate)) {
    const k = getDateKey(w?.date);
    if (!k) continue;
    const n = per.get(k) || 0;
    if (n >= QUEST_DAILY_CAP) continue;
    per.set(k, n + 1);
    out.push(w);
  }
  return out;
}

// ---------------------------------------------------------------- the wallet
export const balanceOf = (ledger) => Object.values(ledger || {}).reduce((s, v) => s + (Number(v) || 0), 0);
export const ownedOf = (ledger) => new Set(Object.keys(ledger || {}).filter((k) => k.startsWith('o:')).map((k) => k.slice(2)));

// Workouts not paid yet (days after the wallet started, or a day whose first workout grew after a resume).
// allWorkouts: your whole history, for the streak on each day
export function workoutCredits(ledger, workouts, allWorkouts = workouts, goal = 5, now = new Date()) {
  const out = {};
  const streaks = streaksByDay(allWorkouts, goal, now);
  for (const [day, w] of firstOfDay(workouts)) {
    const key = `w:${day}`;
    const have = ledger?.[key];
    const amt = earnFor(w, streaks.get(day) || 1);
    // (a workout you've edited never earns more than it did)
    if (have === undefined || (Number(have) > 0 && amt > Number(have) && !w.edited)) out[key] = amt;
  }
  return out;
}
// The streak that counts for a just-saved workout (its day, with it)
export function streakWith(workoutDoc, workoutsBefore, goal = 5, now = new Date()) {
  const day = getDateKey(workoutDoc?.date);
  return streaksByDay([...(workoutsBefore || []), workoutDoc], goal, now).get(day) || 1;
}
// How much a just-saved workout adds (0 if you'd already trained today)
export function earnedBy(workoutDoc, workoutsBefore, ledger, goal = 5, now = new Date()) {
  const day = getDateKey(workoutDoc?.date);
  if (!day || !countsFull(workoutDoc)) return 0;
  const sameDay = (workoutsBefore || []).filter((w) => getDateKey(w.date) === day);
  const firstW = [...sameDay, workoutDoc].sort(byDate)[0];
  if (firstW !== workoutDoc) return 0;
  const have = Number(ledger?.[`w:${day}`]);
  const amt = earnFor(workoutDoc, streakWith(workoutDoc, workoutsBefore, goal, now));
  return Number.isFinite(have) && ledger?.[`w:${day}`] !== undefined ? (have > 0 ? Math.max(0, amt - have) : 0) : amt;
}

// ---------------------------------------------------------------- levels (one for each day of your plan)
export const LEVELS_V = 1;
export const levelKey = (routineId, level) => `l:${routineId}:${level}`;
// levels your days have reached and haven't been paid for. (`start`: the first time, so what you'd already reached is only marked)
export function levelCredits(ledger, routines, workouts, start = false) {
  const times = timesDone(workouts);
  const out = {};
  for (const r of routines || []) {
    const now = masteryOf(times[r.id] || 0).level;
    for (let l = 2; l <= now; l++) if (ledger?.[levelKey(r.id, l)] === undefined) out[levelKey(r.id, l)] = start ? 0 : MASTERY[l - 1].pay;
  }
  return out;
}
// did this just-saved workout take its day up a level? { level, name, pay }
export function levelUp(workoutDoc, workoutsBefore, ledger) {
  const id = workoutDoc?.routineId;
  if (!id || !countsFull(workoutDoc)) return null;
  const was = timesDone(workoutsBefore)[id] || 0;
  const [a, b] = [masteryOf(was), masteryOf(was + 1)];
  if (b.level <= a.level || ledger?.[levelKey(id, b.level)] !== undefined) return null;
  return { level: b.level, name: b.name, pay: MASTERY[b.level - 1].pay };
}

// ---------------------------------------------------------------- streak replay (for milestones)
export function bestStreak(workouts, plan = 5, now = new Date()) {
  return Math.max(0, ...streaksByDay(workouts, plan, now).values());
}

// ---------------------------------------------------------------- milestones (one-time)
export const MILESTONES = [
  { id: 'first', title: 'First rep', desc: 'Log your first workout', reward: 5, stat: 'workouts', target: 1 },
  { id: 'avatar', title: 'Fresh fit', desc: 'Make your Club avatar', reward: 5, stat: 'avatar', target: 1 },
  { id: 'squad', title: 'Squad up', desc: 'Join or start a squad', reward: 5, stat: 'squad', target: 1 },
  { id: 'pr1', title: 'First PR', desc: 'Hit your first PR', reward: 10, stat: 'prs', target: 1 },
  { id: 'w10', title: 'Regular', desc: 'Log 10 workouts', reward: 20, stat: 'workouts', target: 10 },
  { id: 'chip2', title: 'Team player', desc: 'Put Plates toward 2 things for the Club', reward: 50, stat: 'chips', target: 2 },
  { id: 's7', title: 'On a roll', desc: 'Reach a 7-day streak', reward: 25, stat: 'streak', target: 7 },
  { id: 'g50', title: 'Halfway jacked', desc: 'Reach 50% gains', reward: 30, stat: 'gains', target: 50 },
  { id: 'w25', title: 'Committed', desc: 'Log 25 workouts', reward: 40, stat: 'workouts', target: 25 },
  { id: 'pr10', title: 'PR machine', desc: 'Hit 10 PRs', reward: 40, stat: 'prs', target: 10 },
  { id: 'w50', title: 'Dedicated', desc: 'Log 50 workouts', reward: 75, stat: 'workouts', target: 50 },
  { id: 'pr25', title: 'Record breaker', desc: 'Hit 25 PRs', reward: 80, stat: 'prs', target: 25 },
  { id: 's30', title: 'Unbreakable', desc: 'Reach a 30-day streak', reward: 100, stat: 'streak', target: 30 },
  { id: 'g75', title: 'Swole', desc: 'Reach 75% gains', reward: 100, stat: 'gains', target: 75 },
  { id: 'w100', title: 'Centurion', desc: 'Log 100 workouts', reward: 150, stat: 'workouts', target: 100 },
  { id: 'g90', title: 'Peak physique', desc: 'Reach 90% gains', reward: 250, stat: 'gains', target: 90 },
  { id: 'w250', title: 'Iron will', desc: 'Log 250 workouts', reward: 300, stat: 'workouts', target: 250 },
  { id: 's100', title: 'Legend', desc: 'Reach a 100-day streak', reward: 300, stat: 'streak', target: 100 },
];

// lifetime numbers milestones look at (workouts and PRs: first two workouts a day only)
export function lifetimeStats({ workouts, streakWorkouts = workouts, goal, hasAvatar, inSquad, gainsSince = null, ledger = null, now = new Date() }) {
  const counted = countedWorkouts(workouts);
  return {
    workouts: counted.length,
    prs: counted.reduce((s, w) => s + prsIn(w), 0),
    streak: bestStreak(streakWorkouts, goal, now),
    // gains only count from the Club's start (everyone begins at 25%)
    gains: gainsSince ? gainsPct(gainsFromWorkouts(workouts, goal, now, gainsSince).max) : 0,
    avatar: hasAvatar ? 1 : 0,
    squad: inSquad ? 1 : 0,
    chips: chippedInto(ledger),
  };
}
export function milestoneList(life, ledger) {
  return MILESTONES.map((m) => {
    const progress = Math.min(m.target, num(life[m.stat]));
    const reached = progress >= m.target;
    const key = `m:${m.id}`;
    return { ...m, key, progress, reached, claimed: ledger?.[key] !== undefined };
  });
}

// ---------------------------------------------------------------- weekly quests
const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
// a stable shuffle per person and week: everyone gets their own mix, the same all week
const shuffled = (list, seed) => {
  const a = [...list];
  let h = hash(seed) || 1;
  for (let i = a.length - 1; i > 0; i--) {
    h = (Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const longestRun = (days) => {
  let best = 0;
  for (const k of days) {
    let n = 1;
    let d = dayOf(k);
    while (days.has(getDateKey(addDays(d, 1)))) {
      n++;
      d = addDays(d, 1);
    }
    if (n > best) best = n;
  }
  return best;
};
const niceUp = (v, step) => Math.max(step, Math.ceil(v / step) * step);

// this week's numbers (and the last few weeks', for the volume target)
export function weekFacts(workouts, weekKey, unit = 'lbs') {
  const counted = countedWorkouts(workouts);
  const start = dayOf(weekKey);
  const end = addDays(start, 7);
  const inWeek = (w, a, b) => {
    const d = new Date(w.date);
    return d >= a && d < b;
  };
  const week = counted.filter((w) => inWeek(w, start, end));
  const days = new Set(week.map((w) => getDateKey(w.date)));
  // the four weeks before: average volume of the weeks you trained
  const vols = [];
  for (let i = 1; i <= 4; i++) {
    const a = addDays(start, -7 * i);
    const v = counted.filter((w) => inWeek(w, a, addDays(a, 7))).reduce((s, w) => s + num(w.totalVolume), 0);
    if (v > 0) vols.push(v);
  }
  const step = unit === 'kg' ? 250 : 500;
  const volTarget = vols.length >= 2 ? niceUp((vols.reduce((s, v) => s + v, 0) / vols.length) * 1.1, step) : 0;
  return {
    week,
    days,
    sets: week.reduce((s, w) => s + num(w.completedSets), 0),
    prs: week.reduce((s, w) => s + prsIn(w), 0),
    volume: week.reduce((s, w) => s + num(w.totalVolume), 0),
    biggest: week.reduce((m, w) => Math.max(m, num(w.completedSets)), 0),
    run: longestRun(days),
    weekend: [...days].some((k) => [0, 6].includes(dayOf(k).getDay())),
    volTarget,
    unit,
  };
}

const fmtK = (v) => (v >= 10000 ? `${Math.round(v / 1000)}k` : v.toLocaleString('en-US'));
const WEEKLY = [
  { id: 'goal', reward: 30, title: 'Hit your goal', desc: (f, g) => `Train ${g} days this week`, target: (f, g) => g, progress: (f) => f.days.size },
  { id: 'b2b', reward: 10, title: 'Back-to-back', desc: () => 'Train 2 days in a row', target: () => 2, progress: (f) => Math.min(2, f.run) },
  { id: 'sets', reward: 25, title: 'Volume week', desc: (f, g) => `Log ${g * 12} working sets`, target: (f, g) => g * 12, progress: (f) => f.sets },
  { id: 'pr', reward: 30, title: 'New PR', desc: () => 'Hit a PR this week', target: () => 1, progress: (f) => Math.min(1, f.prs) },
  { id: 'weekend', reward: 10, title: 'Weekend warrior', desc: () => 'Train on a Saturday or Sunday', target: () => 1, progress: (f) => (f.weekend ? 1 : 0) },
  { id: 'big', reward: 20, title: 'Big session', desc: () => 'Log 20+ working sets in one workout', target: () => 20, progress: (f) => Math.min(20, f.biggest) },
  { id: 'three', reward: 30, title: 'Three-peat', desc: () => 'Train 3 days in a row', target: () => 3, progress: (f) => Math.min(3, f.run), ok: (f, g) => g >= 4 },
  { id: 'volume', reward: 35, title: 'Heavy hauler', desc: (f) => `Move ${fmtK(f.volTarget)} ${f.unit} this week`, target: (f) => f.volTarget, progress: (f) => Math.round(f.volume), ok: (f) => f.volTarget > 0 },
];
export function weeklyQuests({ uid, weekKey, facts, goal = 5, ledger, done }) {
  const g = Math.max(1, Math.min(7, Number(goal) || 5));
  const extra = shuffled(WEEKLY.filter((q) => q.id !== 'goal' && (!q.ok || q.ok(facts, g))), `${uid}|${weekKey}|w`).slice(0, 2);
  return [WEEKLY[0], ...extra].map((q) => {
    const key = `q:${weekKey}:${q.id}`;
    const target = q.target(facts, g);
    const progress = Math.min(target, q.progress(facts, g));
    return { id: q.id, key, kind: 'weekly', title: q.title, desc: q.desc(facts, g), reward: q.reward, target, progress, reached: progress >= target || done?.[key] !== undefined, claimed: ledger?.[key] !== undefined };
  });
}

// squad quests: facts about the squad this week
const SQUAD = [
  { id: 'sameday', reward: 25, title: 'Same-day sweat', desc: () => 'Train on the same day as a squadmate, twice', target: () => 2, progress: (s) => s.sameDays },
  { id: 'together', reward: 20, title: 'Train together', desc: () => 'Work out while a squadmate is training live', target: () => 1, progress: (s) => (s.together ? 1 : 0) },
  { id: 'talk', reward: 8, title: 'Talk that talk', desc: () => 'Send 2 trash talks', target: () => 2, progress: (s) => s.talks },
  { id: 'allin', reward: 30, title: 'All hands', desc: (s) => `Everyone trains this week (${s.size} of you)`, target: (s) => s.size, progress: (s) => s.trained },
];
export function squadQuests({ uid, weekKey, squad, ledger, done }) {
  if (!squad || squad.size < 2) return [];
  return shuffled(SQUAD, `${uid}|${weekKey}|s`)
    .slice(0, 2)
    .map((q) => {
      const key = `q:${weekKey}:s-${q.id}`;
      const target = q.target(squad);
      const progress = Math.min(target, q.progress(squad));
      return { id: `s-${q.id}`, key, kind: 'squad', title: q.title, desc: q.desc(squad), reward: q.reward, target, progress, reached: progress >= target || done?.[key] !== undefined, claimed: ledger?.[key] !== undefined };
    });
}
// the squad's week from what the app has: the feed (workouts + trash talk), member docs, and the live mark
export function squadFacts({ myUid, weekKey, myDays, feed, members, liveMark }) {
  const start = dayOf(weekKey);
  const end = addDays(start, 7);
  const inWeek = (iso) => {
    const d = new Date(iso || 0);
    return d >= start && d < end;
  };
  const theirDays = new Set();
  for (const f of feed || []) if (f.type === 'workout' && f.uid !== myUid && inWeek(f.createdAt)) theirDays.add(getDateKey(f.createdAt));
  for (const m of members || []) if (m.lastWorkoutAt && inWeek(m.lastWorkoutAt)) theirDays.add(getDateKey(m.lastWorkoutAt));
  const talks = (feed || []).filter((f) => (f.type === 'talk' || f.type === 'nudge') && f.uid === myUid && inWeek(f.createdAt)).length;
  const trainedOthers = (members || []).filter((m) => (m.duelWeek === weekKey ? num(m.workoutsCountWeek) : 0) > 0 || (m.lastWorkoutAt && inWeek(m.lastWorkoutAt))).length;
  return {
    size: (members || []).length + 1,
    sameDays: [...myDays].filter((k) => theirDays.has(k)).length,
    talks,
    trained: trainedOthers + (myDays.size > 0 ? 1 : 0),
    together: Boolean(liveMark),
  };
}

// ---------------------------------------------------------------- starting the wallet (update day)
// Everyone gets 500 to start. Back pay: what your history would have earned (first workout each day,
// no streak bonus) plus milestones you'd already reached, up to the cap. Those days and milestones are
// marked paid so nothing is paid twice, and anything you're already wearing that costs Plates stays yours.
// Both are collected from the welcome card in the Club.
export function startWallet({ workouts, goal, avatar, hasAvatar, inSquad, now = new Date() }) {
  const ledger = {};
  let earned = 0;
  for (const [day, w] of firstOfDay(workouts)) {
    ledger[`w:${day}`] = 0;
    earned += earnFor(w);
  }
  // milestones already behind you roll into the back pay (a brand-new account claims its own)
  const workoutsCount = firstOfDay(workouts).size;
  if (workoutsCount > 0) {
    const life = lifetimeStats({ workouts, goal, hasAvatar, inSquad, now });
    for (const m of milestoneList(life, {})) {
      if (!m.reached) continue;
      ledger[m.key] = 0;
      earned += m.reward;
    }
  }
  for (const id of itemsIn(avatar)) if (priceOf(id) > 0) ledger[`o:${id}`] = 0;
  return { v: PLATES_V, since: now.toISOString(), gift: EARN.gift, backPay: Math.min(EARN.backPayCap, earned), backPayDays: workoutsCount, ledger };
}
