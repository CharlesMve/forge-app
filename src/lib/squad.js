// ============================================================================
// SQUAD MEMBERSHIP: how many fit (a bed each in the Club), the squad's owner, removing people, leaving
// cleanly, and ignoring members who have gone quiet for a long time (deleted
// the app, switched phones...).
//
// Everything lives on the member docs (squad_members/{code}_{uid}). Your phone only ever
// changes your own; all of this goes through the server (api/squad.js), which checks it first:
//   ownerSince  set on the owner's doc. The earliest one wins, so two
//               people claiming at once can never leave two owners. It goes
//               when they leave, and then anybody in the squad can claim it.
//   coOwner     the owner lets them help: removing people, letting them back
//               in and naming it. It's no head start on claiming the squad.
//   squadName   what the squad's called, on the doc of whoever named it,
//               with when (squadNameAt): the latest one counts.
//   did         how many workouts somebody's done since they joined. What people
//               who've left did stays with the squad, on `gone`: { uid: n }.
//   removed     set on someone who's been taken out of it. The doc stays as
//               the record, so the code alone can't get them back in until
//               they're let back.
// ============================================================================
import { doc, collection, deleteDoc } from 'firebase/firestore';
import { db, appId } from './firebase.js';
import { SQUAD_ROOM } from '../club/house.js';

export { isActiveMember, isRemoved, squadOwnerOf } from './squadPeople.js';

export const monthKeyOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

// Ask the server to do something about a squad: what it answers, { ok, why, ... }. No answer (no signal): it throws
export async function squadDo(user, body) {
  if (!user || !db) throw new Error('offline');
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 20000);
  try {
    const res = await fetch('/api/squad', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify(body),
      signal: stop.signal,
    });
    if (!res.ok) throw new Error(`squad ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}
// what goes on a new entry, until your phone fills in the rest
export const entryFor = (profile) => ({ name: profile.displayName || 'Athlete', avatarColor: profile.avatarColor || '' });

// Your squad spots come with you to another account. `how`: { token } (still signed in to the old one) or { from, key }
// (who it was, and its recovery code)
export const moveSquads = (user, how, codes, more = {}) => (codes.length ? squadDo(user, { do: 'move', ...how, codes, ...more }) : Promise.resolve({ ok: true, moved: [] }));

// (what to say when you can't join)
export const joinTrouble = (chk, code) =>
  chk.why === 'gone'
    ? `There’s no squad with the code ${code}`
    : chk.why === 'removed'
    ? `You were removed from Squad ${code}`
    : chk.yard
      ? `Squad ${code} is full (${SQUAD_ROOM.yard} max)`
      : `Squad ${code} is full. ${SQUAD_ROOM.house} fit until they unlock the yard`;

// A spot that's only left over (from before the server looked after them)
export function removeMembership(code, uid) {
  if (!db || !code || !uid) return Promise.resolve();
  return deleteDoc(doc(collection(db, 'artifacts', appId, 'public', 'data', 'squad_members'), `${code}_${uid}`)).catch(() => {});
}
