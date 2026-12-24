// ============================================================================
// WHAT YOUR SQUAD HAS IN THE CLUB: the yard, and everything anybody's bought for
// it (club/house.js says what there is, what it costs and who owns what).
//
// Everybody's phone carries the whole list on its own member doc, so a thing
// stays with the squad when the person who paid for it goes. This keeps your
// copy up to date; it only ever adds to it.
// ============================================================================
import { useEffect, useMemo } from 'react';
import { doc, setDoc, collection } from 'firebase/firestore';
import { db, appId } from '../lib/firebase.js';
import { isRemoved } from '../lib/squad.js';
import { houseMissing, mergeHouse, myHouse } from '../club/house.js';

export function useHouse({ user, profile, squad }) {
  const uid = user?.uid || 'me';
  const code = profile.squadCode || '';
  const { docs } = squad;
  const here = docs.code === code;
  const name = String(profile.displayName || '').trim().split(/\s+/)[0] || '';
  const ledger = profile.plates?.ledger;
  const bought = profile.plates?.house;
  const all = useMemo(
    () => mergeHouse([myHouse(profile.plates, { uid, name }), ...(code && here ? docs.list.map((m) => m.house) : [])], code),
    [ledger, bought, uid, name, code, here, docs] // eslint-disable-line react-hooks/exhaustive-deps
  );
  // (the same object until something really changes: the Club redraws when it does)
  const key = JSON.stringify(all);
  const house = useMemo(() => all, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user || !db || !code || !here) return;
    const mine = docs.list.find((m) => m.uid === user.uid);
    if (isRemoved(mine)) return;
    const add = houseMissing(mine?.house, house);
    if (!Object.keys(add).length) return;
    setDoc(doc(collection(db, 'artifacts', appId, 'public', 'data', 'squad_members'), `${code}_${user.uid}`), { squadCode: code, uid: user.uid, house: add }, { merge: true }).catch(() => {});
  }, [user, code, here, docs, house]);

  return house;
}
