// ============================================================================
// SQUAD MEMBERSHIP: size cap, leaving cleanly, and ignoring members who have
// gone quiet for a long time (deleted the app, switched phones...).
// ============================================================================
import { collection, getDocs, query, where, doc, deleteDoc } from 'firebase/firestore';
import { db, appId } from './firebase.js';

export const SQUAD_MAX = 15;
const STALE_MS = 45 * 86400000;

const membersCol = () => collection(db, 'artifacts', appId, 'public', 'data', 'squad_members');

export const isActiveMember = (m, myUid) =>
  m.uid === myUid || !m.lastActive || Date.now() - new Date(m.lastActive).getTime() < STALE_MS;

export const monthKeyOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

// Room for one more? (offline or no database: let them in, the app syncs later)
export async function squadHasRoom(code, myUid) {
  if (!db || !code) return true;
  try {
    const snap = await getDocs(query(membersCol(), where('squadCode', '==', code)));
    const others = snap.docs.map((d) => d.data()).filter((m) => m.squadCode === code && m.uid !== myUid && isActiveMember(m, myUid));
    return others.length < SQUAD_MAX;
  } catch {
    return true;
  }
}

// Leaving takes you off the squad's leaderboard, duel and feed targets
export function removeMembership(code, uid) {
  if (!db || !code || !uid) return Promise.resolve();
  return deleteDoc(doc(membersCol(), `${code}_${uid}`)).catch(() => {});
}
