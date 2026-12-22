import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../hooks/useCountUp.js';

// The streak on a mechanical counter: it rolls to your number, and one further when you earn it
export function Roll({ value, from = 0, delay = 260 }) {
  const [shown, setShown] = useState(prefersReducedMotion() ? value : from);
  useEffect(() => {
    const t = setTimeout(() => setShown(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  const digits = String(Math.max(0, value)).padStart(2, '0');
  const at = String(Math.max(0, shown)).padStart(digits.length, '0');
  return (
    <span className="roll" aria-hidden="true">
      {digits.split('').map((_, i) => (
        <span key={digits.length - i}>
          <em style={{ transform: `translateY(${-42 * Number(at[i] || 0)}px)`, transitionDelay: `${(digits.length - 1 - i) * 90}ms` }}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <i key={n}>{n}</i>
            ))}
          </em>
        </span>
      ))}
    </span>
  );
}
