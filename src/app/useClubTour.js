// ============================================================================
// WHEN THE TOUR RUNS (club/tour.js says what it is). It starts the first time
// you're in the Club after the update that announced it, and once it's started
// it has to be finished: close the app halfway, and it's the first thing you
// see when you're back. It never gets in the way of a workout.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { tourPaid, tourSteps, tourTarget } from '../club/tour.js';

const STILL_FOR = 700; // not under a moving finger
const AFTER_OPENING = 900; // let the page land first

// ready: your profile, your wallet and your squad are all in. free: nothing else is open. training: a workout's going. covered: what counts as open (a selector)
export function useClubTour({ plates, house, ready, free, training, tab, goTab, hasAvatar, announced, covered }) {
  const t = plates.tour || {};
  const [mode, setMode] = useState(null); // null | 'hello' | 'back' | 'go'
  const begun = Boolean(t.on);
  const open = Boolean(ready && plates.started && hasAvatar && !t.done);
  const target = useMemo(() => (open ? tourTarget(house, t.id) : null), [open, house, t.id]);
  const [off, setOff] = useState(false); // (see letGo)
  const due = !off && open && Boolean(target) && (begun || (announced && tab === 'club'));

  // (everything got paid off while you were halfway: there's nothing left to show)
  useEffect(() => {
    if (open && begun && !target && mode !== 'go') plates.setTour({ done: Date.now() });
  }, [open, begun, target, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const touched = useRef(0);
  const opened = useRef(Date.now());
  useEffect(() => {
    const on = () => (touched.current = Date.now());
    const o = { passive: true, capture: true };
    const E = ['touchstart', 'touchmove', 'pointerdown', 'scroll', 'keydown'];
    E.forEach((e) => window.addEventListener(e, on, o));
    return () => E.forEach((e) => window.removeEventListener(e, on, o));
  }, []);

  const now = useRef({});
  now.current = { plates, target, begun, ledger: plates.ledger };
  useEffect(() => {
    if (!due || !free || mode) return undefined;
    const since = Date.now();
    const iv = setInterval(() => {
      const q = now.current;
      if (document.visibilityState !== 'visible' || Date.now() - Math.max(touched.current, since) < STILL_FOR || Date.now() - opened.current < AFTER_OPENING || document.querySelector(covered)) return;
      // (the first time: once the clubhouse is up)
      if (!q.begun && !document.querySelector('.forge-pane:not([data-off]) .world:not(.gated) .world-wait.gone')) return;
      if (!q.begun) q.plates.setTour({ on: Date.now(), id: q.target });
      setMode(tourPaid(q.ledger) ? 'back' : 'hello');
    }, 250);
    return () => clearInterval(iv);
  }, [due, free, mode, covered]);

  // (a workout turned up after all, from the cloud: that comes first, and this waits)
  useEffect(() => {
    if (training) setMode(null);
  }, [training]);

  const [steps, setSteps] = useState([]);
  const go = useCallback(() => {
    goTab('club');
    setSteps(tourSteps({ ledger: now.current.ledger, target: now.current.target }));
    setMode('go');
  }, [goTab]);
  const end = useCallback(() => {
    now.current.plates.setTour({ done: Date.now() });
    setMode(null);
  }, []);
  // (something's wrong and there's nothing to point at: let go. It comes back the next time the app opens)
  const letGo = useCallback(() => {
    setOff(true);
    setMode(null);
  }, []);

  return { on: mode !== null, mode, target, steps, go, end, letGo };
}
