// ============================================================================
// WHAT YOUR SQUAD HAS IN THE CLUB, and what everybody's put toward the rest of it
// (club/house.js says what there is, what it costs and who owns what).
//
// Everybody's phone carries both lists on its own member doc, so nothing goes
// missing when somebody leaves. This keeps your copy up to date; it only ever
// adds to it.
//   → { have: { id: { by, name, at } }, chips: { id: { uid: { n, at, name } } } }
// ============================================================================
import { useEffect, useMemo } from 'react';
import { doc, setDoc, collection } from 'firebase/firestore';
import { db, appId } from '../lib/firebase.js';
import { isRemoved } from '../lib/squad.js';
import { chipsMissing, houseMissing, mergeChips, mergeHouse, myChips, myHouse, paidOff } from '../club/house.js';

export function useHouse({ user, profile, squad }) {
  const uid = user?.uid || 'me';
  const code = profile.squadCode || '';
  const { docs } = squad;
  const here = docs.code === code;
  const name = String(profile.displayName || '').trim().split(/\s+/)[0] || '';
  const ledger = profile.plates?.ledger;
  const bought = profile.plates?.house;
  const puts = profile.plates?.puts;
  const all = useMemo(() => {
    const docsHere = code && here ? docs.list : [];
    const chips = mergeChips([myChips(profile.plates, { uid, name, code }), ...docsHere.map((m) => m.chips)]);
    const have = mergeHouse([myHouse(profile.plates, { uid, name }), ...docsHere.map((m) => m.house)], code);
    return { have: { ...have, ...paidOff(chips, have, code) }, chips };
  }, [ledger, bought, puts, uid, name, code, here, docs]); // eslint-disable-line react-hooks/exhaustive-deps
  // (the same object until something really changes: the Club redraws when it does)
  const key = JSON.stringify(all);
  const house = useMemo(() => all, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user || !db || !code || !here) return;
    const mine = docs.list.find((m) => m.uid === user.uid);
    if (isRemoved(mine)) return;
    const add = houseMissing(mine?.house, house.have);
    const put = chipsMissing(mine?.chips, house.chips);
    if (!Object.keys(add).length && !Object.keys(put).length) return;
    setDoc(
      doc(collection(db, 'artifacts', appId, 'public', 'data', 'squad_members'), `${code}_${user.uid}`),
      { squadCode: code, uid: user.uid, ...(Object.keys(add).length ? { house: add } : {}), ...(Object.keys(put).length ? { chips: put } : {}) },
      { merge: true }
    ).catch(() => {});
  }, [user, code, here, docs, house]);

  return house;
}
