import { useEffect, useRef, useState } from 'react';
import { usePane } from '../app/pane.jsx';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Animates a number from where it was to its new value (eased), e.g. stats ticking up. On a tab you can't see there's
// nobody to count for: it's simply the number.
// (Whatever calls this is drawn again every frame while it counts. Use <Count>, which is only the number itself.)
export const useCountUp = (target, { duration = 900, delay = 0, decimals = 0, from = 0 } = {}) => {
  const end = Number(target) || 0;
  const { active } = usePane();
  const still = useRef(false);
  still.current = !active || prefersReducedMotion();
  const [value, setValue] = useState(still.current ? end : from);
  const fromRef = useRef(still.current ? end : from);

  useEffect(() => {
    if (still.current) {
      setValue(end);
      fromRef.current = end;
      return undefined;
    }
    const from = fromRef.current;
    let raf = 0;
    let start = 0;
    const timer = setTimeout(() => {
      const step = (now) => {
        if (!start) start = now;
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const v = from + (end - from) * eased;
        setValue(Number(v.toFixed(decimals)));
        if (t < 1) raf = requestAnimationFrame(step);
        else fromRef.current = end;
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      fromRef.current = end;
    };
  }, [end, duration, delay, decimals]);

  return value;
};

// True once the component has painted (for "grow from zero" transitions)
export const useMounted = (delay = 30) => {
  const [mounted, setMounted] = useState(prefersReducedMotion());
  useEffect(() => {
    const t = setTimeout(() => setMounted(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return mounted;
};
