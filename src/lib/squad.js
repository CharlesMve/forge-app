// ============================================================================
// SQUAD MEMBERSHIP: how many fit (a bed each in the Club), the squad's owner, removing people, leaving
// cleanly, and ignoring members who have gone quiet for a long time (deleted
// the app, switched phones...).
//
// Everything lives on the member docs (squad_members/{code}_{uid}):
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
import { collection, getDocs, query, where, doc, deleteDoc, setDoc, deleteField } from 'firebase/firestore';
import { db, appId } from './firebase.js';
import { didOf, squadNameIn, squadTotal } from './squads.js';
import { hasHouse, houseMissing, mergeHouse, openedBy, roomFor, SQUAD_ROOM } from '../club/house.js';

const STALE_MS = 45 * 86400000;

const membersCol = () => collection(db, 'artifacts', appId, 'public', 'data', 'squad_members');
const memberRef = (code, uid) => doc(membersCol(), `${code}_${uid}`);

export const isActiveMember = (m, myUid) =>
  m.uid === myUid || !m.lastActive || Date.now() - new Date(m.lastActive).getTime() < STALE_MS;
export const isRemoved = (m) => Boolean(m && m.removed);

export const monthKeyOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

// Who runs the squad: the earliest claim among the people still in it
export function squadOwnerOf(members) {
  let best = null;
  (members || []).forEach((m) => {
    const t = Number(m.ownerSince);
    if (!m.uid || isRemoved(m) || !Number.isFinite(t) || t <= 0) return;
    if (!best || t < best.t || (t === best.t && m.uid < best.uid)) best = { uid: m.uid, t };
  });
  return best ? best.uid : null;
}

// Can I join? { ok, why: 'full' | 'removed' | 'gone', yard }
// (Offline or no database: let them in, the app syncs later)
export async function squadCheck(code, myUid) {
  if (!db || !code) return { ok: true };
  try {
    const snap = await getDocs(query(membersCol(), where('squadCode', '==', code)));
    const all = snap.docs.map((d) => d.data()).filter((m) => m.squadCode === code);
    if (all.some((m) => m.uid === myUid && isRemoved(m))) return { ok: false, why: 'removed' };
    if (!all.some((m) => !isRemoved(m))) return { ok: false, why: 'gone' }; // (everybody's left it, or there never was one)
    const others = all.filter((m) => m.uid !== myUid && !isRemoved(m) && isActiveMember(m, myUid));
    // (a yard makes room)
    const kept = mergeHouse(all.map((m) => m.house));
    const house = { ...kept, ...openedBy(squadTotal(all), kept, code) };
    if (others.length >= roomFor(house)) return { ok: false, why: 'full', yard: hasHouse(house, 'yard') };
    return { ok: true, name: squadNameIn(all)?.name || '' };
  } catch {
    return { ok: true };
  }
}

// (what to say when you can't)
export const joinTrouble = (chk, code) =>
  chk.why === 'gone'
    ? `There’s no squad with the code ${code}`
    : chk.why === 'removed'
    ? `You were removed from Squad ${code}`
    : chk.yard
      ? `Squad ${code} is full (${SQUAD_ROOM.yard} max)`
      : `Squad ${code} is full. ${SQUAD_ROOM.house} fit until they unlock the yard`;

// Kept for older call sites: true when there's room for me
export async function squadHasRoom(code, myUid) {
  return (await squadCheck(code, myUid)).ok;
}

// Leaving takes you off the squad's leaderboard, duel and feed targets
// (what's open in the Club, and the workouts you did toward the rest, stay with them: handed on first)
export function handOnHouse(code, uid, list) {
  if (!db || !code || !uid) return Promise.resolve();
  const rest = (list || []).filter((m) => m.uid && m.uid !== uid && !isRemoved(m));
  if (!rest.length) return Promise.resolve();
  const mine = (list || []).find((m) => m.uid === uid);
  const named = squadNameIn(list);
  const add = houseMissing(mergeHouse(rest.map((m) => m.house)), mergeHouse((list || []).map((m) => m.house)));
  const to = rest.find((m) => m.uid === squadOwnerOf(rest)) || rest[0];
  // the workouts you did for it still count, and so do those of anybody you were carrying it for. And it keeps its name
  const gone = { ...(mine?.gone || {}), [uid]: didOf(mine) };
  const name = Number(mine?.squadNameAt) && Number(mine.squadNameAt) === named?.at ? { squadName: named.name, squadNameAt: named.at } : {};
  return setDoc(memberRef(code, to.uid), { house: add, gone, ...name }, { merge: true }).catch(() => {});
}
// The last one out: the squad's gone, and what was on its wall with it (a plan somebody hasn't opened yet still waits for them)
export async function endSquad(code) {
  if (!db || !code) return;
  try {
    const feed = collection(db, 'artifacts', appId, 'public', 'data', 'squad_feed');
    const [left, said] = await Promise.all([membersCol(), feed].map((c) => getDocs(query(c, where('squadCode', '==', code)))));
    if (left.docs.some((d) => !isRemoved(d.data()))) return; // (somebody joined just now)
    const gone = [...left.docs.map((d) => doc(membersCol(), d.id)), ...said.docs.filter((d) => d.data().type !== 'share').map((d) => doc(feed, d.id))];
    await Promise.all(gone.map((ref) => deleteDoc(ref).catch(() => {})));
  } catch {
    // offline: nobody can see it anyway
  }
}
export function removeMembership(code, uid) {
  if (!db || !code || !uid) return Promise.resolve();
  return deleteDoc(memberRef(code, uid)).catch(() => {});
}

// Taking someone out of the squad
export function kickMember(code, uid, byUid) {
  if (!db || !code || !uid) return Promise.resolve();
  return setDoc(
    memberRef(code, uid),
    { squadCode: code, uid, removed: true, removedAt: Date.now(), removedBy: byUid || '', ownerSince: deleteField(), coOwner: deleteField(), live: { active: false, updatedAt: Date.now() } },
    { merge: true }
  );
}

// ...and can let them back (they rejoin with the code like anyone else)
export function readmitMember(code, uid) {
  if (!db || !code || !uid) return Promise.resolve();
  return deleteDoc(memberRef(code, uid));
}

// Starting a squad: it's yours
export function claimOwner(code, uid, name = '') {
  if (!db || !code || !uid) return Promise.resolve();
  return setDoc(memberRef(code, uid), { squadCode: code, uid, ownerSince: Date.now(), ...(name ? { squadName: name, squadNameAt: Date.now() } : {}) }, { merge: true });
}
// What it's called: on the doc of whoever named it, with when (the latest one counts)
export function setSquadName(code, uid, name) {
  if (!db || !code || !uid) return Promise.resolve();
  return setDoc(memberRef(code, uid), { squadCode: code, uid, squadName: name, squadNameAt: Date.now() }, { merge: true });
}

// Claim a squad that has nobody running it. First one in gets it: { ok } or { ok: false, by: who has it }
export async function takeOwner(code, uid) {
  if (!db || !code || !uid) return { ok: true };
  const snap = await getDocs(query(membersCol(), where('squadCode', '==', code)));
  const all = snap.docs.map((d) => d.data()).filter((m) => m.squadCode === code);
  const has = squadOwnerOf(all.filter((m) => isActiveMember(m, uid)));
  if (has && has !== uid) return { ok: false, by: all.find((m) => m.uid === has) };
  await setDoc(memberRef(code, uid), { squadCode: code, uid, ownerSince: Date.now(), coOwner: deleteField() }, { merge: true });
  // (an owner who's been gone for months doesn't get it back by opening the app)
  await Promise.all(all.filter((m) => m.uid !== uid && !isRemoved(m) && Number(m.ownerSince) > 0 && !isActiveMember(m, uid)).map((m) => dropOwnerClaim(code, m.uid)));
  return { ok: true };
}

// Somebody the owner picks to help run it, or not any more
export function setCoOwner(code, uid, on) {
  if (!db || !code || !uid) return Promise.resolve();
  return setDoc(memberRef(code, uid), { coOwner: on ? true : deleteField() }, { merge: true });
}

// Not the owner after all (someone else claimed first): tidy my stale claim
export function dropOwnerClaim(code, uid) {
  if (!db || !code || !uid) return Promise.resolve();
  return setDoc(memberRef(code, uid), { ownerSince: deleteField() }, { merge: true }).catch(() => {});
}
