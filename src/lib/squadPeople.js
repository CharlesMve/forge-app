// ============================================================================
// WHO'S IN A SQUAD, and who runs it. Plain rules, no database code: the app and the
// server (api/squad.js) both go by these.
// ============================================================================
const STALE_MS = 45 * 86400000;

export const isActiveMember = (m, myUid) =>
  m.uid === myUid || !m.lastActive || Date.now() - new Date(m.lastActive).getTime() < STALE_MS;
export const isRemoved = (m) => Boolean(m && m.removed);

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
