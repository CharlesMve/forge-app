// ============================================================================
// THE SAME THING STAYS THE SAME THING. Everything on screen is worked out from
// your data, and is worked out again whenever that data is new. The cloud sends
// everything afresh each time the app opens, and a friend's whole entry each time
// they log a set; most of it is exactly what was already here. These keep what
// hasn't changed as the very same object, so only what's new costs anything.
// ============================================================================
import { useRef } from 'react';

export const sameList = (a, b) => a === b || (a.length === b.length && a.every((x, i) => x === b[i]));
const sameData = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

// the documents in a snapshot from the cloud; whichever didn't change are the objects from `prev`
export function docsFrom(snap, prev, read = (d) => ({ ...d.data(), id: d.id })) {
  const was = new Map(prev.map((x) => [x.id, x]));
  const moved = new Set(snap.docChanges().map((c) => c.doc.id));
  return snap.docs.map((d) => {
    const old = was.get(d.id);
    if (old && !moved.has(d.id)) return old;
    const now = read(d);
    return old && sameData(old, now) ? old : now;
  });
}

// `next`, with every field that's the same as in `prev` being the one from `prev` (and `prev` itself if they all are)
export function keepFields(prev, next) {
  let changed = Object.keys(prev).length !== Object.keys(next).length;
  const out = {};
  for (const k in next) {
    out[k] = k in prev && sameData(prev[k], next[k]) ? prev[k] : next[k];
    if (out[k] !== prev[k] || !(k in prev)) changed = true;
  }
  return changed ? out : prev;
}

// a list made afresh with the same things in it: still the last one
export function useSame(list) {
  const ref = useRef(list);
  if (!sameList(ref.current, list)) ref.current = list;
  return ref.current;
}

// one answer per thing, for as long as `about` is the same (the day it is, say)
export function perItem(fn) {
  let was = {};
  let kept = new WeakMap();
  return (item, ...about) => {
    if (was.length !== about.length || about.some((v, i) => v !== was[i])) {
      was = about;
      kept = new WeakMap();
    }
    if (!kept.has(item)) kept.set(item, fn(item, ...about));
    return kept.get(item);
  };
}
