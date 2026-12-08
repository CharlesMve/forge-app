// ============================================================================
// useSticky: a useState that survives tab switches and iOS reloading the app.
//
// Values live in localStorage with an expiry. The clock restarts whenever the
// value changes or the screen holding it goes away, so "1 hour" means an hour
// after you last saw it. `scope` ties a value to one thing (e.g. one workout):
// a saved value with a different scope is ignored.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { readLocalJSON, writeLocalJSON, removeLocalKey } from '../lib/storage.js';

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const FOREVER = Infinity;
const PREFIX = 'forge_sticky_v1:';

export const readSticky = (key, scope) => {
  const rec = readLocalJSON(PREFIX + key, null);
  if (!rec || typeof rec !== 'object' || !('v' in rec)) return undefined;
  if (rec.e && Date.now() > rec.e) {
    removeLocalKey(PREFIX + key);
    return undefined;
  }
  if (scope !== undefined && rec.s !== scope) return undefined;
  return rec.v;
};

export const writeSticky = (key, value, { ttl = HOUR, scope } = {}) => {
  const now = Date.now();
  writeLocalJSON(PREFIX + key, {
    v: value,
    t: now,
    e: Number.isFinite(ttl) ? now + ttl : 0,
    ...(scope !== undefined ? { s: scope } : {}),
  });
};

export const clearSticky = (key) => removeLocalKey(PREFIX + key);

// Drop anything that has expired (runs once at launch)
export const pruneSticky = () => {
  try {
    const now = Date.now();
    const dead = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(PREFIX)) continue;
      const rec = readLocalJSON(k, null);
      if (!rec || (rec.e && now > rec.e)) dead.push(k);
    }
    dead.forEach(removeLocalKey);
  } catch {
    // storage unavailable
  }
};

export function useSticky(key, initial, { ttl = HOUR, scope } = {}) {
  const [value, setValue] = useState(() => {
    const saved = readSticky(key, scope);
    if (saved !== undefined) return saved;
    return typeof initial === 'function' ? initial() : initial;
  });
  const latest = useRef(value);
  const touched = useRef(readSticky(key, scope) !== undefined);
  const first = useRef(true);
  const optsRef = useRef({ ttl, scope });
  optsRef.current = { ttl, scope };

  useEffect(() => {
    latest.current = value;
    if (first.current) {
      first.current = false;
      return;
    }
    touched.current = true;
    writeSticky(key, value, optsRef.current);
  }, [key, value]);

  // Leaving the screen restarts the clock
  useEffect(
    () => () => {
      if (touched.current) writeSticky(key, latest.current, optsRef.current);
    },
    [key]
  );

  return [value, setValue];
}
