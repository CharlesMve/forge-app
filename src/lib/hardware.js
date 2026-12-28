// ============================================================================
// WHAT YOU'VE WON: first in a week is a medal, first in a season is a trophy.
// Everywhere you've finished is written down in your profile, so it's still there
// after people come and go, and your squad gets a copy (that's how they can look in
// your Trophy Case). Plain functions, shared with the server.
//
//   placings: {
//     sq, from,                          the squad it's about, and the first week that isn't settled with it yet
//     w: { weekKey: [place, of, score, tied] }      place 0: on a break
//     s: { season: [place, of, points, tied] }
//   }
// ============================================================================
import { placeWeek, seasonOf, seasonTable, seasonWeeks } from './league.js';
import { shiftKey } from './trainPlan.js';

export const PRESEASON = '2026-12';
export const PAYS_FROM = '2026-12-28'; // weeks before this one won medals, but no Plates
export const PAYS = { week: 40, season: 250, pre: 150 };
export const payOf = (key) => (key.length > 7 ? (key >= PAYS_FROM ? PAYS.week : 0) : key === PRESEASON ? PAYS.pre : key > PRESEASON ? PAYS.season : 0);
export const wonKey = (key) => `won:${key}`; // in the Plates ledger

const WEEKS = 14; // how far back everybody's scores go

// Where everyone finished in a week that's over: { uid: [place, of, score, tied] }. Nothing if there was nobody to beat, or nobody trained
export function weekPlaces(people, weekKey) {
  const rows = placeWeek(people, weekKey);
  const inIt = rows.filter((r) => !r.out);
  if (inIt.length < 2 || !(inIt[0].score > 0)) return {};
  return Object.fromEntries(rows.map((r) => [r.uid, r.out ? [0, inIt.length, 0, 0] : [r.place, inIt.length, r.score, inIt.filter((x) => x.place === r.place).length > 1 ? 1 : 0]]));
}
// The same for a season. Level on points: more weeks won, then more scored in all of them. Level on that too, they share it
export function seasonPlaces(people, season, thisWeekKey) {
  if (season < PRESEASON || people.length < 2) return {};
  const t = seasonTable(people, season, thisWeekKey);
  const rows = t.rows.filter((r) => r.weeks.some((w) => w.pts !== null));
  if (!t.over || rows.length < 2 || !rows.some((r) => r.pts > 0)) return {};
  const beats = (a, b) => a.pts - b.pts || a.wins - b.wins || a.total - b.total;
  return Object.fromEntries(rows.map((r) => [r.uid, [1 + rows.filter((x) => beats(x, r) > 0).length, rows.length, r.pts, rows.filter((x) => beats(x, r) === 0).length > 1 ? 1 : 0]]));
}

const lastSeasons = (thisWeekKey) => {
  const out = [];
  for (let k = shiftKey(thisWeekKey, -7 * WEEKS); k < thisWeekKey; k = shiftKey(k, 7)) {
    const s = seasonOf(k);
    if (s >= PRESEASON && !out.includes(s) && seasonWeeks(s).every((w) => w < thisWeekKey)) out.push(s);
  }
  return out;
};
// Everything someone's finished, from everybody's scores. Weeks from before `from` are settled: whoever joins later wasn't in them
export function placesOf(uid, people, thisWeekKey, saved = null) {
  const from = saved?.from || '';
  const w = { ...(saved?.w || {}) };
  const s = { ...(saved?.s || {}) };
  for (let i = 1; i <= WEEKS; i++) {
    const k = shiftKey(thisWeekKey, -7 * i);
    // (last week can still get better for you, never worse: somebody's last score of it may have come in late)
    if (w[k] ? i > 1 || w[k][0] === 1 : k < from) continue;
    const got = weekPlaces(people, k)[uid];
    if (got && (!w[k] || !w[k][0] || (got[0] && got[0] < w[k][0]))) w[k] = got;
  }
  for (const k of lastSeasons(thisWeekKey)) {
    if (s[k] || seasonWeeks(k).at(-1) < from) continue;
    const got = seasonPlaces(people, k, thisWeekKey)[uid];
    if (got) s[k] = got;
  }
  return { w, s };
}
// What there is to write down that isn't yet (null: nothing). `code`: the squad you're in now
export function placingsToSave(saved, { uid, code, people, thisWeekKey }) {
  const same = saved && saved.sq === code;
  // the first time, everything so far counts. In a different squad it starts from this week
  const start = same ? saved : { from: saved ? thisWeekKey : '', w: saved?.w, s: saved?.s };
  const now = { sq: code, from: thisWeekKey, ...(code ? placesOf(uid, people, thisWeekKey, start) : { w: start.w || {}, s: start.s || {} }) };
  return same && saved.from === thisWeekKey && JSON.stringify([saved.w || {}, saved.s || {}]) === JSON.stringify([now.w, now.s]) ? null : now;
}
// What the squad gets a copy of: every win, and the last half a year of the rest
export const placingsOut = (p) => ({ w: Object.fromEntries(Object.entries(p?.w || {}).sort(([a], [b]) => (a < b ? 1 : -1)).filter(([, v], i) => i < 26 || v[0] === 1)), s: p?.s || {} });

// Whose trophy stands in the Club: the winners of the last season that had one, if they're still here.
// { season, uids } (null: nobody's won one yet)
export function championsOf(people, thisWeekKey) {
  for (const season of lastSeasons(thisWeekKey).reverse()) {
    const at = seasonPlaces(people, season, thisWeekKey);
    // (what they've written down themselves counts: whoever really won it may have left since)
    const uids = people.filter((p) => (p.placings?.s?.[season] || at[p.uid])?.[0] === 1).map((p) => p.uid);
    if (Object.keys(at).length || uids.length) return uids.length ? { season, uids } : null;
  }
  return null;
}

const first = (o) => Object.entries(o || {}).filter(([, v]) => Array.isArray(v) && v[0] === 1);
// The hardware itself, newest first
export const medalsOf = (p) => first(p?.w).map(([key, v]) => ({ key, of: v[1], score: v[2], tied: Boolean(v[3]) })).sort((a, b) => (a.key < b.key ? 1 : -1));
export const trophiesOf = (p) => first(p?.s).map(([key, v]) => ({ key, of: v[1], pts: v[2], tied: Boolean(v[3]) })).sort((a, b) => (a.key < b.key ? 1 : -1));
// Wins that pay and haven't yet: { ledgerKey: Plates }
export function winsToPay(placings, ledger) {
  const out = {};
  for (const [key] of [...first(placings?.w), ...first(placings?.s)]) if (payOf(key) > 0 && ledger?.[wonKey(key)] === undefined) out[wonKey(key)] = payOf(key);
  return out;
}
// Everywhere someone's finished, a season at a time, newest first: [{ season, place, of, pts, tied, weeks: [{ key, place, of, score, tied }] }]
export function historyOf(placings) {
  const by = {};
  const sOf = (key) => (seasonOf(key) < PRESEASON ? '' : seasonOf(key)); // ('': before there were seasons)
  for (const [key, v] of Object.entries(placings?.w || {})) (by[sOf(key)] = by[sOf(key)] || []).push({ key, place: v[0], of: v[1], score: v[2], tied: Boolean(v[3]) });
  for (const k of Object.keys(placings?.s || {})) by[k] = by[k] || [];
  return Object.keys(by).sort((a, b) => (a < b ? 1 : -1)).map((season) => {
    const v = placings?.s?.[season];
    return { season, place: v?.[0] || null, of: v?.[1] || 0, pts: v?.[2] ?? null, tied: Boolean(v?.[3]), weeks: by[season].sort((a, b) => (a.key < b.key ? 1 : -1)) };
  });
}
