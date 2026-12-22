// ============================================================================
// FIXING THE PAST: editing a saved workout (7 days) and adding one you forgot
// to log (48 hours after that day ended). Plain functions; the rules live in
// rules.js. An edit can fix your history but never earns Plates, and never
// turns a workout that didn't count into one that does.
// ============================================================================
import { bestsOf } from './records.js';
import { tallyLifts } from './autoFinish.js';
import { RULES_V, MIN_SETS, setsOf } from './rules.js';

const before = (list, w) => (list || []).filter((x) => x.id !== w.id && new Date(x.date || 0) < new Date(w.date || 0));
const samePRs = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);

// A workout with its totals and PRs worked out again
export function retally(w, history, metaOf) {
  const t = tallyLifts(w.exercises, { bests: bestsOf(before(history, w), metaOf), metaOf, bw: w.bw || 0 });
  return { ...w, completedSets: t.sets, totalVolume: t.volume, prs: t.prs, prsCount: t.prsCount };
}

// Save an edit: { doc, others } where others are later workouts whose PRs changed because of it
export function applyEdit(original, edited, history, metaOf) {
  const doc = retally({ ...original, ...edited, id: original.id, date: original.date, edited: true, editedAt: new Date().toISOString() }, history, metaOf);
  // counting is decided when you finish: an edit can lose it, never win it
  if ((Number(original.rv) || 0) >= RULES_V && doc.counts !== false && setsOf(doc) < MIN_SETS) doc.counts = false;
  return { doc, others: ripple([...(history || []).filter((x) => x.id !== doc.id), doc], doc, metaOf) };
}
// Later workouts with any of the same lifts: their PRs were judged against the old numbers
export function ripple(history, changed, metaOf) {
  const ids = new Set((changed.exercises || []).map((e) => e.id));
  return (history || [])
    .filter((w) => w.id !== changed.id && new Date(w.date) > new Date(changed.date) && (w.exercises || []).some((e) => ids.has(e.id)))
    .filter((w) => (Number(w.rv) || 0) >= RULES_V) // older PRs were counted under the old rules: left alone
    .map((w) => ({ was: w, now: retally(w, history, metaOf) }))
    .filter(({ was, now }) => was.prsCount !== now.prsCount || !samePRs(was.prs, now.prs))
    .map(({ now }) => now);
}

// A forgotten workout, on the day it happened (at the time of day you usually train, or noon)
export function buildLate({ dayKey, routine, exercises, minutes, unit, bw = 0, note = '', history, metaOf }) {
  const [y, m, d] = dayKey.split('-').map(Number);
  const day = new Date(y, m - 1, d, 18, 0, 0);
  const doc = {
    id: `late-${Date.now()}`,
    rv: RULES_V,
    unit,
    late: true,
    counts: false,
    loggedAt: new Date().toISOString(),
    routineId: routine?.id || 'custom',
    name: routine?.name || 'Freestyle Session',
    category: routine?.category || 'Custom',
    date: day.toISOString(),
    durationSec: Math.max(1, Math.round(Number(minutes) || 0)) * 60,
    runTime: '',
    warmupDone: false,
    cooldownDone: false,
    sessionNote: String(note || '').slice(0, 300),
    ...(bw > 0 ? { bw } : {}),
    exercises,
  };
  return retally(doc, history, metaOf);
}
