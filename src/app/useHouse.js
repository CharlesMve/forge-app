// ============================================================================
// WHAT'S OPEN IN THE CLUB, and how many workouts the squad has done together
// (club/house.js says what opens when). Everybody's phone carries the list on its
// own member doc, so nothing closes when somebody leaves.
//   → { have: { id: { at, sq, n } }, total, did: [{ uid, name, n }], known, seen, sawIt }
// What you've watched come down into it is on your profile, for each squad: houseSeen: { <code>: { <id>: true } }
// ============================================================================
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { doc, setDoc, collection } from 'firebase/firestore';
import { db, appId } from '../lib/firebase.js';
import { isRemoved } from '../lib/squad.js';
import { didOf, squadTotal, workoutsSince } from '../lib/squads.js';
import { boughtFor, houseMissing, mergeHouse, openedBy } from '../club/house.js';

export function useHouse({ user, profile, updateProfile, squad, counted, ready, onOpened }) {
  const uid = user?.uid || 'me';
  const code = profile.squadCode || '';
  const { docs } = squad;
  const here = !code || docs.code === code;
  const entry = (profile.squads || []).find((s) => s.code === code);
  const mine = useMemo(() => workoutsSince(counted, entry?.at || 0), [counted, entry?.at]);
  const plates = profile.plates;
  const all = useMemo(() => {
    const list = code && here ? docs.list : [];
    const total = here ? squadTotal(list, { uid, mine }) : 0;
    const kept = mergeHouse([boughtFor(plates, code, Boolean(entry && !entry.at)), ...list.map((m) => m.house)]);
    const did = [{ uid, name: 'You', n: mine }, ...list.filter((m) => m.uid && m.uid !== uid && !isRemoved(m)).map((m) => ({ uid: m.uid, name: m.name || '', n: didOf(m) }))].filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
    return { have: { ...kept, ...openedBy(total, kept, code, 1) }, total, did };
  }, [plates?.ledger, plates?.house, uid, code, here, docs, mine, entry]); // eslint-disable-line react-hooks/exhaustive-deps
  // ---- what you've already watched arrive. (Until the squad's list is in, that's also what we know is there)
  const known = Boolean(ready && here && (!code || docs.fromServer || docs.local));
  const scope = code || 'me';
  const seenAll = useRef({});
  seenAll.current = profile.houseSeen || {};
  const mySeen = seenAll.current[scope];
  const sawIt = useCallback((ids) => updateProfile({ houseSeen: { ...seenAll.current, [scope]: { ...(seenAll.current[scope] || {}), ...Object.fromEntries(ids.map((id) => [id, true])) } } }), [updateProfile, scope]);
  const now = {
    ...all,
    have: known ? all.have : { ...Object.fromEntries(Object.keys(mySeen || {}).map((id) => [id, { at: 1, sq: code }])), ...all.have },
    known,
    seen: mySeen ? Object.keys(mySeen) : null,
  };
  // (the same object until something really changes: the Club redraws when it does)
  const key = JSON.stringify(now);
  const house = useMemo(() => now, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  // the first time with a squad: what it has already was there before you
  useEffect(() => {
    if (known && !mySeen) sawIt(Object.keys(all.have));
  }, [known, mySeen, sawIt]); // eslint-disable-line react-hooks/exhaustive-deps

  const told = useRef(new Set());
  const say = useRef(onOpened);
  say.current = onOpened;
  useEffect(() => {
    if (!code || !here || !ready) return;
    const list = docs.list;
    const me = list.find((m) => m.uid === uid);
    if (isRemoved(me)) return;
    const kept = mergeHouse(list.map((m) => m.house));
    const fresh = openedBy(house.total, kept, code);
    // it was your workout that did it: tell everybody (once)
    const before = squadTotal(list);
    const mineDid = Object.keys(fresh).filter((id) => me && before < fresh[id].n && !told.current.has(`${code}:${id}`));
    if (mineDid.length) {
      mineDid.forEach((id) => told.current.add(`${code}:${id}`));
      say.current?.(mineDid);
    }
    if (!user || !db || !docs.fromServer) return;
    const add = houseMissing(me?.house, { ...boughtFor(plates, code, Boolean(entry && !entry.at)), ...kept, ...fresh });
    if (!Object.keys(add).length) return;
    setDoc(doc(collection(db, 'artifacts', appId, 'public', 'data', 'squad_members'), `${code}_${user.uid}`), { squadCode: code, uid: user.uid, house: add }, { merge: true }).catch(() => {});
  }, [user, uid, code, here, docs, house, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  return useMemo(() => ({ ...house, sawIt }), [house, sawIt]);
}
