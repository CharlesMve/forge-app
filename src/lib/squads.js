// ============================================================================
// YOUR SQUADS: up to three, one open at a time. Each has a Club, a league, medals
// and trophies of its own.
//
//   profile.squads     = [{ code, name, at }]   at: when you joined (0: before there could be more than one)
//   profile.squadCode  = the one that's open
//   profile.placings   = where you've finished in the one that's open (hardware.js)
//   profile.placingsBy = the same for the others, by code (and for ones you've left)
//
// Every change here is a patch for updateProfile that replaces what it names
// whole, or one squad's medals would end up among another's.
// ============================================================================
export const MAX_SQUADS = 3;
export const NAME_LONG = 20;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
export const tidySquadName = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_LONG);

export function tidySquads(raw, squadCode) {
  const seen = new Set();
  const list = (Array.isArray(raw) ? raw : [])
    .filter((s) => s && typeof s.code === 'string' && s.code && !seen.has(s.code) && seen.add(s.code))
    .map((s) => ({ code: s.code, name: tidySquadName(s.name), at: Math.max(0, Number(s.at) || 0) }));
  const open = String(squadCode || '');
  // (from before there was a list, or an older version of the app joined one since)
  if (open && !seen.has(open)) list.unshift({ code: open, name: '', at: Array.isArray(raw) && raw.length ? Date.now() : 0 });
  const squads = list.length > MAX_SQUADS ? [...list.filter((s) => s.code === open), ...list.filter((s) => s.code !== open)].slice(0, MAX_SQUADS) : list;
  return { squads, squadCode: open || squads[0]?.code || '' };
}
export const squadCodes = (profile) => (profile.squads || []).map((s) => s.code);
export const squadTitle = (s) => s?.name || s?.code || '';
export const roomForSquad = (profile) => (profile.squads || []).length < MAX_SQUADS;

// everywhere you've finished, in every squad
export const everyPlacing = (profile) => [profile.placings, ...Object.values(obj(profile.placingsBy) || {})].filter(Boolean);
// ...and the same as one list, for when you aren't in a squad at all
export function placingsAll(profile) {
  const best = (a, b) => (!a ? b : !b ? a : b[0] && (!a[0] || b[0] < a[0]) ? b : a);
  const out = { w: {}, s: {} };
  for (const p of everyPlacing(profile)) for (const k of ['w', 's']) for (const [key, v] of Object.entries(p[k] || {})) out[k][key] = best(out[k][key], v);
  return out;
}

// what there is about the squad you're coming from goes on its own shelf, and the other one's comes down
const swap = (profile, code, thisWeek) => {
  const by = { ...(obj(profile.placingsBy) || {}) };
  const p = profile.placings;
  if (p?.sq && p.sq !== code) by[p.sq] = p;
  const next = p?.sq === code ? p : by[code] || (code ? { sq: code, from: thisWeek, w: {}, s: {} } : null);
  if (code) delete by[code];
  return { placings: next, placingsBy: by };
};
export function openSquad(profile, code, thisWeek) {
  if (code === profile.squadCode || !squadCodes(profile).includes(code)) return null;
  return { squadCode: code, ...swap(profile, code, thisWeek) };
}
export function enterSquad(profile, { code, name = '' }, thisWeek, now = Date.now()) {
  if (squadCodes(profile).includes(code)) return openSquad(profile, code, thisWeek) || {};
  if (!roomForSquad(profile)) return null;
  const first = !(profile.squads || []).length && !Object.keys(obj(profile.placingsBy) || {}).length;
  return {
    squads: [...(profile.squads || []), { code, name: tidySquadName(name), at: now }],
    squadCode: code,
    // (your very first one: what was written down while you were on your own simply carries on)
    ...(first ? { placings: profile.placings || null, placingsBy: {} } : swap(profile, code, thisWeek)),
  };
}
export function exitSquad(profile, code, thisWeek) {
  const at = squadCodes(profile).indexOf(code);
  if (at < 0) return null;
  const squads = profile.squads.filter((s) => s.code !== code);
  if (code !== profile.squadCode) return { squads };
  const next = squads[Math.min(at, squads.length - 1)]?.code || '';
  return { squads, squadCode: next, ...swap(profile, next, thisWeek) };
}
export const nameSquad = (profile, code, name) => ({ squads: (profile.squads || []).map((s) => (s.code === code ? { ...s, name: tidySquadName(name) } : s)) });

// ---------------------------------------------------------------- what a squad's called: whoever named it last
export function squadNameIn(docs) {
  let best = null;
  (docs || []).forEach((m) => {
    const at = Number(m?.squadNameAt) || 0;
    if (at && (!best || at > best.at)) best = { at, name: tidySquadName(m.squadName) };
  });
  return best;
}
// how many of your workouts are this squad's: the ones since you joined
export const workoutsSince = (counted, at) => (at ? (counted || []).filter((w) => new Date(w.date).getTime() >= at).length : (counted || []).length);
// a workout's entry in each squad's feed: its own id in the one that's open, and one of its own in the others
export const feedIn = (id, code, open) => (code === open ? id : `${id}-${code}`);

// ---------------------------------------------------------------- the squad's workouts, all of you put together
// (somebody whose app is older only says how many they've ever done)
export const didOf = (m) => Math.max(0, Math.round(Number(m?.did ?? m?.workoutsCountAll) || 0));
// everybody who's in it or was: people who left are still counted, and nobody is counted twice.
// `mine`: what this phone knows you've done, which the squad's copy may not have heard yet
export function squadTotal(docs, { uid = '', mine = 0 } = {}) {
  const by = {};
  (docs || []).forEach((m) => {
    for (const [id, n] of Object.entries(obj(m?.gone) || {})) by[id] = Math.max(by[id] || 0, Number(n) || 0);
  });
  // (somebody who left and came back: what they did the first time, and since)
  const here = {};
  (docs || []).forEach((m) => m?.uid && (here[m.uid] = didOf(m)));
  if (uid) here[uid] = mine;
  return Object.values(by).reduce((a, n) => a + n, 0) + Object.values(here).reduce((a, n) => a + n, 0);
}
