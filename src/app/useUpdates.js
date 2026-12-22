// ============================================================================
// UPDATE SPLASHES: one at a time, oldest first, each person exactly once.
//
//  · only on the Today tab, with no workout going, nothing else open, and not
//    while you're in the middle of touching something
//  · 7 minutes between two of them (counted from when the last one was finished,
//    trip to the Club included), so coming back after a while isn't a lecture
//  · closing the app halfway doesn't count as seeing it
//
// "Seen" lives on the profile (clubSeen), so it follows you to a new phone.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UPDATES } from '../components/splash/updates.jsx';

export const SPLASH_GAP = 7 * 60 * 1000;
const AFTER_OPENING = 1100; // let the page land first
const STILL_FOR = 1400; // no splash under a finger that's mid-scroll
const AFTER_MOMENT = 60 * 1000; // you just finished a workout or won a season: that gets its minute

export function useUpdates({ profile, updateProfile, ready, free, moment = false, me, gap = SPLASH_GAP }) {
  const seen = profile.clubSeen || {};
  const [open, setOpen] = useState(null); // { id, from, auto }
  const openedAt = useRef(Date.now());
  const lastTouch = useRef(0);
  const lastBusy = useRef(0);
  const lastMoment = useRef(0);

  const mark = useCallback(
    (keys, rest = true) => updateProfile({ clubSeen: { ...(profile.clubSeen || {}), ...Object.fromEntries(keys.map((k) => [k, true])), ...(rest ? { at: Date.now() } : {}) } }),
    [updateProfile, profile.clubSeen]
  );

  useEffect(() => {
    const on = () => (lastTouch.current = Date.now());
    const opts = { passive: true, capture: true };
    ['touchstart', 'touchmove', 'pointerdown', 'scroll', 'keydown'].forEach((e) => window.addEventListener(e, on, opts));
    return () => ['touchstart', 'touchmove', 'pointerdown', 'scroll', 'keydown'].forEach((e) => window.removeEventListener(e, on, opts));
  }, []);

  // nothing left to tell them about it: ticked off quietly
  const moot = ready ? UPDATES.filter((u) => !seen[u.key] && u.moot?.(me)).map((u) => u.key) : [];
  const mootKey = moot.join();
  useEffect(() => {
    if (mootKey) mark(mootKey.split(','), false);
  }, [mootKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = ready ? UPDATES.find((u) => !seen[u.key] && !u.moot?.(me)) || null : null;
  const nextId = next?.id;
  const at = Number(seen.at) || 0;
  useEffect(() => {
    if (!free) lastBusy.current = Date.now();
  }, [free]);
  const wasMoment = useRef(false);
  useEffect(() => {
    if (wasMoment.current && !moment) lastMoment.current = Date.now();
    wasMoment.current = moment;
  }, [moment]);
  useEffect(() => {
    if (!nextId || !free || open) return undefined;
    let t = 0;
    const look = () => {
      const now = Date.now();
      const wait = Math.max(
        at + gap - now,
        openedAt.current + AFTER_OPENING - now,
        lastTouch.current + STILL_FOR - now,
        lastBusy.current ? lastBusy.current + STILL_FOR - now : 0,
        lastMoment.current ? lastMoment.current + AFTER_MOMENT - now : 0
      );
      if (wait > 0 || document.visibilityState !== 'visible') t = setTimeout(look, Math.max(250, Math.min(wait, 15000)));
      else setOpen({ id: nextId, from: null, auto: true });
    };
    look();
    return () => clearTimeout(t);
  }, [nextId, free, open, at, gap]);

  const close = useCallback(() => {
    if (!open) return;
    const u = UPDATES.find((x) => x.id === open.id);
    // looked up from the list counts as seeing it too
    if (open.auto || !seen[u.key]) mark([u.key]);
    setOpen(null);
  }, [open, seen, mark]);

  const shown = useMemo(() => UPDATES.find((u) => u.id === open?.id) || null, [open]);
  return { open: shown, from: open?.from || null, show: useCallback((id, from = null) => setOpen({ id, from, auto: false }), []), close, mark, fresh: UPDATES.some((u) => !seen[u.key]) };
}
