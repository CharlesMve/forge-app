// ============================================================================
// CLUB DATA: plain functions shared by the app (what it publishes to the
// squad) and the Club tab (what it shows). No engine code in here, so the
// main bundle can use it without loading the clubhouse.
// ============================================================================
import { getDateKey, getStartOfWeek, addDays } from '../lib/utils.js';
import { restDaysAt, pausedOn } from '../lib/trainPlan.js';

// ---------------------------------------------------------------- gains
// Your avatar's build follows your training, one day at a time:
//  · a day you train adds a little (once a day, however many workouts)
//  · a day you don't train uses one of the week's rest days (7 − your weekly goal, Mon–Sun);
//    with none left, it costs a bit (a little less than a training day earns). Paused days cost nothing.
//  · past 55% every training day adds less and less, so the top end takes real consistency
// 0 = Skinny ... 1 = Average ... 2 = Buff (the renderer's range); shown as 0–100%.
// Everyone starts at 25% the day the Club starts for them (the launch, or the day they join): no head
// starts, everybody works for it.
export const GAINS = { start: 0.5, gain: 0.0166, loss: 0.014, soft: 1.1, curve: 1.5, min: 0, max: 2 };
const clampG = (g) => Math.max(GAINS.min, Math.min(GAINS.max, g));
const r3 = (g) => Math.round(g * 1000) / 1000;
export const gainsPct = (g) => Math.round((clampG(Number(g) || 0) / GAINS.max) * 100);

// one day of training / one missed day that wasn't a rest day
export const gainDay = (g) => {
  const k = g <= GAINS.soft ? 1 : Math.pow(Math.max(0, GAINS.max - g) / (GAINS.max - GAINS.soft), GAINS.curve);
  return clampG(g + GAINS.gain * k);
};
export const lossDay = (g) => clampG(g - GAINS.loss);

const dayOf = (key) => {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

// Replayed day by day from the day the Club started for you (`since`, a date key; without one, from
// your first workout).
// { current, max (the highest it's ever been), trainedToday, last (latest workout date),
//   snap: what the squad gets, so they can carry it forward on days you don't open the app }
export function gainsFromWorkouts(workouts, goal = 5, now = new Date(), since = null) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = getDateKey(today);
  const set = new Set();
  let lastIso = null;
  for (const w of workouts || []) {
    const k = getDateKey(w?.date);
    if (!k || k > todayKey || (since && k < since)) continue;
    set.add(k);
    if (!lastIso || new Date(w.date) > new Date(lastIso)) lastIso = w.date;
  }
  const trainedToday = set.has(todayKey);
  const start = since && since <= todayKey ? since : set.size ? [...set].sort()[0] : null;
  if (!start) {
    return { current: GAINS.start, max: GAINS.start, trainedToday: false, last: null, snap: { v: 2, g: GAINS.start, day: todayKey, trained: false, used: 0 } };
  }
  const first = dayOf(start);
  let g = GAINS.start;
  let max = g;
  let week = getStartOfWeek(first).getTime();
  let used = 0;
  let allowed = restDaysAt(goal, first);
  for (let d = first; d < today; d = addDays(d, 1)) {
    const wk = getStartOfWeek(d).getTime();
    if (wk !== week) {
      week = wk;
      used = 0;
      allowed = restDaysAt(goal, d);
    }
    const k = getDateKey(d);
    if (set.has(k)) g = gainDay(g);
    else if (pausedOn(goal, k)) continue;
    else if (used < allowed) used++;
    else g = lossDay(g);
    if (g > max) max = g;
  }
  if (getStartOfWeek(today).getTime() !== week) used = 0;
  if (trainedToday) g = gainDay(g);
  if (g > max) max = g;
  return { current: r3(g), max: r3(max), trainedToday, last: lastIso, snap: { v: 2, g: r3(g), day: todayKey, trained: trainedToday, used } };
}

// Carry a published snapshot forward to today: the days since then that they didn't train use their
// rest days, then cost them (their latest workout, if it's newer than the snapshot, counts as a training day)
export function projectGains(snap, goal = 5, workoutDay = '', now = new Date()) {
  const todayKey = getDateKey(now);
  let g = clampG(Number(snap?.g));
  if (!Number.isFinite(g)) g = GAINS.start;
  const from = String(snap?.day || '');
  if (!from || from >= todayKey) return r3(g);
  const allowed = restDaysAt(goal, now);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let d = dayOf(from);
  let week = getStartOfWeek(d).getTime();
  let used = Math.max(0, Number(snap.used) || 0);
  for (let n = 0; d < today && n < 800; d = addDays(d, 1), n++) {
    const wk = getStartOfWeek(d).getTime();
    if (wk !== week) {
      week = wk;
      used = 0;
    }
    const k = getDateKey(d);
    if (k === from && snap.trained) continue;
    if (k === workoutDay) {
      g = gainDay(g);
      continue;
    }
    if (pausedOn(goal, k)) continue;
    if (used < allowed) used++;
    else g = lossDay(g);
  }
  if (workoutDay === todayKey && from < todayKey) g = gainDay(g);
  return r3(g);
}

// A squadmate's gains today, from what they publish (carried forward over the days they haven't opened
// the app). Older app versions published { g, last } (their gains after their last workout).
export function memberGains(m, now = new Date()) {
  const c = m?.club;
  // their goal and pauses, as they publish them
  const goal = { log: [{ from: '0000-00-00', goal: Number(m?.weeklyTarget) || 5 }], pauses: Array.isArray(m?.pauses) ? m.pauses : [] };
  const workoutDay = getDateKey(m?.lastWorkoutAt) || '';
  if (c && c.v === 2 && c.day && Number.isFinite(Number(c.g))) return projectGains(c, goal, workoutDay, now);
  if (c && Number.isFinite(Number(c.g))) {
    const day = getDateKey(c.last || m?.lastWorkoutAt) || getDateKey(now);
    return projectGains({ g: c.g, day, trained: true, used: 0 }, goal, workoutDay, now);
  }
  return projectGains({ g: GAINS.start, day: workoutDay || getDateKey(now), trained: Boolean(workoutDay), used: 0 }, goal, workoutDay, now);
}

// ---------------------------------------------------------------- your best lift (PR board)
const LBS = 2.20462;
export const toLbs = (v, unit) => (unit === 'kg' ? v * LBS : v);
export const fromLbs = (v, unit) => (unit === 'kg' ? v / LBS : v);
// "Barbell Back Squat" -> "Back Squat"
export const shortLift = (name = '') =>
  String(name)
    .replace(/\(.*?\)/g, '')
    .replace(/\b(barbell|dumbbell|db|bb|cable|machine|smith|ez[- ]?bar|kettlebell|kb)\b/gi, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .join(' ') || 'Lift';
export function bestLift(prMap, nameOf) {
  let best = null;
  Object.entries(prMap || {}).forEach(([id, p]) => {
    if (p.measure === 'assist' || p.measure === 'carry') return; // (help from a machine isn't weight you lifted)
    const v = Number(p.bestWeight) || 0;
    if (v > 0 && (!best || v > best.v)) best = { v, id };
  });
  return best ? { v: best.v, lift: shortLift(nameOf(best.id)) } : null;
}

// ---------------------------------------------------------------- avatars
const AVATAR_HEX = {
  'bg-blue-500': '#3b82f6', 'bg-emerald-500': '#10b981', 'bg-violet-500': '#8b5cf6', 'bg-rose-500': '#f43f5e', 'bg-cyan-400': '#22d3ee', 'bg-amber-400': '#fbbf24',
  'bg-sky-400': '#38bdf8', 'bg-emerald-400': '#34d399', 'bg-fuchsia-400': '#e879f9', 'bg-rose-400': '#fb7185', 'bg-violet-400': '#a78bfa',
  'bg-lime-400': '#a3e635', 'bg-orange-400': '#fb923c', 'bg-teal-400': '#2dd4bf',
};
export const avatarHex = (cls) => AVATAR_HEX[String(cls || '').split(' ')[0]] || '#3b82f6';

const hashOf = (s) => [...String(s || 'x')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) >>> 0;
const pickH = (arr, h, salt) => arr[(h >>> salt) % arr.length];
// Someone who hasn't made their avatar yet still gets a look of their own (stable per person)
export function defaultAvatar(uid, colorCls) {
  const h = hashOf(uid);
  const col = avatarHex(colorCls);
  const f = h % 2 === 1;
  return {
    gender: f ? 'f' : 'm',
    skin: pickH(['pale', 'light', 'tan', 'brown', 'deep'], h, 3),
    hair: f ? pickH(['ponytail', 'bun', 'long', 'curly', 'twists'], h, 6) : pickH(['crop', 'buzz', 'fade', 'curly', 'afro', 'twists'], h, 6),
    hairColor: pickH(['#17110f', '#2c1f1f', '#5a3825', '#2c1f1f'], h, 9),
    top: f ? pickH(['tee', 'crop', 'babytee', 'hoodie'], h, 12) : pickH(['tee', 'tank', 'hoodie', 'boxy'], h, 12),
    topColor: col,
    bottom: f ? pickH(['leggings', 'sweats', 'shorts'], h, 15) : pickH(['shorts', 'sweats', 'cargo'], h, 15),
    bottomColor: '#25283a',
    shoe: pickH(['low', 'runner', 'court'], h, 18),
    shoeWay: 0,
    shoeColor: '#f4f4f6',
    accent: col,
    expr: pickH(['smile', 'grin', 'chill', 'smirk'], h, 21),
    acc: {},
  };
}
export const myDefaultAvatar = (colorCls) => ({ gender: 'm', skin: 'brown', hair: 'crop', hairColor: '#2c1f1f', top: 'tee', topColor: '#dde0e8', bottom: 'shorts', bottomColor: '#30364a', shoeColor: avatarHex(colorCls), accent: avatarHex(colorCls), expr: 'smile', shoe: 'low', shoeWay: 6, acc: { wrist: true, bandCol: 3 } });

// Only the fields an avatar uses, with sane types (what we save and what we accept from the squad)
const AV_KEYS = ['gender', 'skin', 'hair', 'hairColor', 'top', 'topWay', 'topColor', 'print', 'outer', 'outerWay', 'bottom', 'bottomWay', 'bottomColor', 'boxers', 'shoe', 'shoeWay', 'shoeColor', 'accent', 'expr', 'acc'];
// Avatars count from the Club's launch: anything saved before it (testing) is ignored, so everyone makes theirs.
// Your profile marks a launch look with avatarV; a squad member's doc with club.av
export const AVATAR_V = 1;
const launchLook = (p) => Boolean(p && (p.avatarV === AVATAR_V || (p.club && p.club.av === AVATAR_V)));
export const avatarOf = (p) => (launchLook(p) ? cleanAvatar(p.avatar) : null);
export const faceOfDoc = (p) => (launchLook(p) && typeof p.face === 'string' && p.face.startsWith('data:image/') ? p.face : null);

export function cleanAvatar(cfg) {
  if (!cfg || typeof cfg !== 'object') return null;
  const out = {};
  for (const k of AV_KEYS) {
    const v = cfg[k];
    if (v === undefined || v === null) continue;
    if (k === 'acc') {
      if (typeof v !== 'object') continue;
      const acc = {};
      Object.entries(v).forEach(([ak, av]) => {
        if (av === null || av === undefined) return;
        if (['string', 'number', 'boolean'].includes(typeof av) && String(ak).length < 20) acc[ak] = typeof av === 'string' ? av.slice(0, 24) : av;
      });
      out.acc = acc;
    } else if (typeof v === 'string') out[k] = v.slice(0, 24);
    else if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  }
  return out.gender ? out : null;
}
