// ============================================================================
// THE TWO WAYS TO LOOK AT A LIFT, on the ruler and on every graph of it:
//   did   what you really lifted: the heaviest set of each workout, however many
//         reps it was for
//   best  how strong that makes you: your est. max (or your reps, or how long)
// A lift with no weight to it (a push-up, a plank) only has the second.
// ============================================================================
import { useCallback, useSyncExternalStore } from 'react';
import { FOREVER, readSticky, writeSticky } from '../hooks/useSticky.js';
import { measureOf } from './exerciseData.js';
import { fmtSecs, fmtW, setText } from './records.js';

const round = (v) => String(Math.round(v));
const reps = { name: 'Most reps', unit: 'reps', fmt: round };
// what a lift is measured by, in words
export const yardstick = (meta, unit) => ({ reps: { name: 'Est. max', unit, fmt: round }, body: reps, assist: reps, time: { name: 'Longest hold', unit: '', fmt: fmtSecs }, carry: { name: 'Longest', unit: '', fmt: fmtSecs } })[measureOf(meta)];

const starsOf = (lift) => new Set((lift?.prs || []).filter((p) => !p.first).map((p) => p.date));
const timeOf = (h) => new Date(h.date).getTime();

export function viewsOf(meta, lift, unit) {
  const m = measureOf(meta);
  const history = lift?.history || [];
  const stars = starsOf(lift);
  const best = { id: 'best', ...yardstick(meta, unit), points: history.map((h) => ({ t: timeOf(h), v: h.e1rm, label: setText(meta, h), star: stars.has(h.date) })) };
  if ((m !== 'reps' && m !== 'body' && m !== 'carry') || !history.some((h) => h.did?.weight > 0)) return [best];
  const did = {
    id: 'did',
    name: m === 'body' ? 'Weight added' : 'What you lifted',
    unit,
    fmt: m === 'body' ? (v) => (v > 0 ? `+${fmtW(v)}` : '0') : fmtW,
    points: history.map((h) => ({ t: timeOf(h), v: h.did.weight, label: m === 'carry' ? `for ${fmtSecs(h.did.secs)}` : `${h.did.reps} rep${h.did.reps === 1 ? '' : 's'}`, star: stars.has(h.date) })),
  };
  return [did, best];
}

// which one you're looking at: the same on every lift, and it's remembered
const KEY = 'lift-view';
const hear = new Set();
const get = () => (readSticky(KEY) === 'best' ? 'best' : 'did');
const subscribe = (fn) => {
  hear.add(fn);
  return () => hear.delete(fn);
};
export function useLiftView() {
  const view = useSyncExternalStore(subscribe, get);
  const set = useCallback((v) => {
    writeSticky(KEY, v, { ttl: FOREVER });
    hear.forEach((fn) => fn());
  }, []);
  return [view, set];
}
