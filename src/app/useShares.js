// ============================================================================
// PLANS AND DAYS your squads send each other. One waits in "Shared to you" until
// you take it or say no thanks. (On its way it's an entry in the squad's feed with
// your name on it, one for each person it's sent to.)
// ============================================================================
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { addDoc, collection, deleteDoc, doc } from 'firebase/firestore';
import { db, appId } from '../lib/firebase.js';
import { readLocalJSON, writeLocalJSON } from '../lib/storage.js';
import { AVATAR_COLORS } from '../constants.js';
import { buildNotification, firstName } from '../lib/notifyContent.js';
import { notifyServer } from '../lib/push.js';
import { triggerHaptic } from '../lib/feedback.js';
import { openShare, packShare, withCustoms } from '../lib/shares.js';

const SEEN = 'forge_shares_seen';
const feed = () => collection(db, 'artifacts', appId, 'public', 'data', 'squad_feed');

export function useShares({ user, profile, squad, comms, plans, showToast, onOpen }) {
  const { sent, setSent, others, away, squads, code } = squad;
  const inbox = useMemo(() => sent.map(openShare).filter(Boolean), [sent]);
  // everybody you could send one to, once each, from every squad you're in
  const people = useMemo(() => {
    const list = others.map((m) => ({ uid: m.uid, name: m.name || 'Athlete', avatarColor: m.avatarColor, squad: code }));
    for (const s of squads) for (const p of away[s.code]?.people || []) if (!list.some((x) => x.uid === p.uid)) list.push({ ...p, squad: s.code });
    return list;
  }, [others, away, squads, code]);

  // a new one: a pop-up. (One that was already there when you opened the app only gets one if your phone couldn't have told you)
  const first = useRef(true);
  const pushOn = Boolean(profile.notify?.enabled);
  const { pushNotice } = comms;
  const openRef = useRef(onOpen);
  openRef.current = onOpen;
  useEffect(() => {
    if (!inbox.length) return;
    const seen = new Set(readLocalJSON(SEEN, []) || []);
    const fresh = inbox.filter((s) => !seen.has(s.id));
    const quiet = first.current && pushOn;
    first.current = false;
    if (!fresh.length) return;
    writeLocalJSON(SEEN, [...seen, ...fresh.map((s) => s.id)].slice(-80));
    if (quiet) return;
    const s = fresh[0];
    const n = buildNotification(s.kind === 'plan' ? 'sharePlan' : 'shareDay', { fromName: s.from, what: s.name, days: s.days.length, id: s.id });
    pushNotice({ id: `share:${s.id}`, kind: 'share', title: n.title.replace('📥 ', ''), body: n.body, fromName: s.from, fromUid: s.fromUid, avatarColor: s.avatarColor, go: () => openRef.current() });
  }, [inbox, pushOn, pushNotice]);

  const send = useCallback(
    (what, to) => {
      const pack = packShare(what, profile.customExercises);
      if (!to.length || !pack.days.length) return;
      triggerHaptic([10, 30, 16]);
      const names = to.map((p) => firstName(p.name));
      const who = names.length < 3 ? names.join(' and ') : `${names.length} people`;
      showToast(`Sent ${pack.name} to ${who}`);
      if (!db || !user) return;
      const base = { type: 'share', ...pack, uid: user.uid, userName: profile.displayName || 'Athlete', avatarColor: profile.avatarColor || AVATAR_COLORS[0], createdAt: new Date().toISOString() };
      Promise.all(to.map((p) => addDoc(feed(), { ...base, squadCode: p.squad, toUid: p.uid, toName: p.name })))
        .then((refs) => notifyServer(user, { kind: pack.kind === 'plan' ? 'sharePlan' : 'shareDay', to: to.map((p) => p.uid), what: pack.name, days: pack.days.length, itemId: refs[0].id }))
        .catch((err) => {
          console.error('Share error:', err);
          showToast('That didn’t send. Try again in a bit.');
        });
    },
    [user, profile.customExercises, profile.displayName, profile.avatarColor, showToast]
  );
  // it's yours now, or it isn't: either way it's done waiting
  const drop = useCallback(
    (id) => {
      setSent((q) => q.filter((s) => s.id !== id));
      if (db && user) deleteDoc(doc(feed(), id)).catch(() => {});
    },
    [setSent, user]
  );
  // `into`: the plan a day goes in
  const take = useCallback(
    (s, into = null) => {
      const more = s.customs.length ? { customExercises: withCustoms(profile.customExercises, s.customs) } : {};
      const done = s.kind === 'plan' ? plans.add({ name: s.name, kind: 'sent', from: s.from, days: s.days, fresh: true }, { more, on: false, say: false }) : plans.addDay(into, s.days[0], more);
      if (done) drop(s.id);
      return done;
    },
    [plans, profile.customExercises, drop]
  );
  return { inbox, people, send, take, drop, look: squad.lookIn };
}
