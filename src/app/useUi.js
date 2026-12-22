// ============================================================================
// TOASTS, CHEERS AND CONFETTI: the things that pop up over everything
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react';
import { playCelebrationChord, playExerciseComplete, triggerHaptic } from '../lib/feedback.js';

export function useUi(sound) {
  const soundRef = useRef(sound);
  soundRef.current = sound;

  // one toast at a time, with an Undo when there's something to undo
  const [toast, setToast] = useState(null);
  const t1 = useRef(0);
  const t2 = useRef(0);
  const dismissToast = useCallback(() => {
    clearTimeout(t1.current);
    clearTimeout(t2.current);
    setToast((x) => (x ? { ...x, leaving: true } : null));
    t2.current = setTimeout(() => setToast(null), 240);
  }, []);
  const showToast = useCallback((msg, undoFn = null) => {
    clearTimeout(t1.current);
    clearTimeout(t2.current);
    const id = Date.now() + Math.random();
    setToast({ msg, undoFn, id, leaving: false });
    const hold = undoFn ? 4400 : 2300 + Math.max(0, String(msg).length - 34) * 40;
    t1.current = setTimeout(() => setToast((x) => (x?.id === id ? { ...x, leaving: true } : x)), hold);
    t2.current = setTimeout(() => setToast((x) => (x?.id === id ? null : x)), hold + 240);
  }, []);
  useEffect(
    () => () => {
      clearTimeout(t1.current);
      clearTimeout(t2.current);
    },
    []
  );

  const [burst, setBurst] = useState({ n: 0, big: false });
  const celebrate = useCallback((big = false) => {
    setBurst((b) => ({ n: b.n + 1, big: Boolean(big) }));
    triggerHaptic([14, 40, 22]);
    if (soundRef.current) playCelebrationChord();
  }, []);

  // incoming cheers: one at a time, about three seconds each, even mid-workout
  const [cheers, setCheers] = useState([]);
  const addCheers = useCallback((items) => setCheers((q) => [...q, ...items.map((c, i) => ({ ...c, id: c.id || `${Date.now()}-${i}` }))].slice(0, 6)), []);
  const cheer = cheers[0] || null;
  useEffect(() => {
    if (!cheer) return undefined;
    triggerHaptic([12, 50, 12]);
    if (soundRef.current) playExerciseComplete();
    const t = setTimeout(() => setCheers((q) => q.slice(1)), 2900);
    return () => clearTimeout(t);
  }, [cheer?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return { toast, showToast, dismissToast, burst, celebrate, cheer, addCheers };
}
