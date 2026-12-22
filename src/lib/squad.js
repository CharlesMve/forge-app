// ============================================================================
// SQUAD MEMBERSHIP: size cap, the squad's owner, removing people, leaving
// cleanly, and ignoring members who have gone quiet for a long time (deleted
// the app, switched phones...).
//
// Everything lives on the member docs (squad_members/{code}_{uid}):
//   ownerSince  set on the owner's doc. The earliest one wins, so two
//               people claiming at once can never leave two owners.
//   removed     set by the owner on someone they removed. The doc stays as
//               the record, so the code alone can't get them back in until
//               the owner lets them back.
// ============================================================================
import { collection, getDocs, query, where, doc, deleteDoc, setDoc, writeBatch, deleteField } from 'firebase/firestore';
import { db, appId } from './firebase.js';

export const SQUAD_MAX = 5;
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

// Can I join? { ok, why: 'full' | 'removed', empty: nobody's in it yet (so I'm starting it) }
// (offline or no database: let them in, the app syncs later)
export async function squadCheck(code, myUid) {
  if (!db || !code) return { ok: true, empty: false };
  try {
    const snap = await getDocs(query(membersCol(), where('squadCode', '==', code)));
    const all = snap.docs.map((d) => d.data()).filter((m) => m.squadCode === code);
    if (all.some((m) => m.uid === myUid && isRemoved(m))) return { ok: false, why: 'removed' };
    const others = all.filter((m) => m.uid !== myUid && !isRemoved(m) && isActiveMember(m, myUid));
    if (others.length >= SQUAD_MAX) return { ok: false, why: 'full' };
    return { ok: true, empty: others.length === 0 && !all.some((m) => m.uid !== myUid && !isRemoved(m)) };
  } catch {
    return { ok: true, empty: false };
  }
}

// Kept for older call sites: true when there's room for me
export async function squadHasRoom(code, myUid) {
  return (await squadCheck(code, myUid)).ok;
}

// Leaving takes you off the squad's leaderboard, duel and feed targets
export function removeMembership(code, uid) {
  if (!db || !code || !uid) return Promise.resolve();
  return deleteDoc(memberRef(code, uid)).catch(() => {});
}

// The owner takes someone out of the squad
export function kickMember(code, uid, byUid) {
  if (!db || !code || !uid) return Promise.resolve();
  return setDoc(
    memberRef(code, uid),
    { squadCode: code, uid, removed: true, removedAt: Date.now(), removedBy: byUid || '', ownerSince: deleteField(), live: { active: false, updatedAt: Date.now() } },
    { merge: true }
  );
}

// ...and can let them back (they rejoin with the code like anyone else)
export function readmitMember(code, uid) {
  if (!db || !code || !uid) return Promise.resolve();
  return deleteDoc(memberRef(code, uid));
}

// Become the owner (starting a squad, or claiming one that has nobody running it)
export function claimOwner(code, uid) {
  if (!db || !code || !uid) return Promise.resolve();
  return setDoc(memberRef(code, uid), { squadCode: code, uid, ownerSince: Date.now() }, { merge: true });
}

// Hand the squad to someone else
export function transferOwner(code, fromUid, toUid) {
  if (!db || !code || !fromUid || !toUid) return Promise.resolve();
  const b = writeBatch(db);
  b.set(memberRef(code, toUid), { ownerSince: Date.now() }, { merge: true });
  b.set(memberRef(code, fromUid), { ownerSince: deleteField() }, { merge: true });
  return b.commit();
}

// Not the owner after all (someone else claimed first): tidy my stale claim
export function dropOwnerClaim(code, uid) {
  if (!db || !code || !uid) return Promise.resolve();
  return setDoc(memberRef(code, uid), { ownerSince: deleteField() }, { merge: true }).catch(() => {});
}
