// ============================================================================
// RUNS: a workout of its own. No sets: how long, and how far if you know.
//   a workout   kind: 'run', run: { secs, mi, typed? }   (mi: always miles; 0 when you didn't say)
// What makes one count is in rules.js. The clock can be paused, so a run that's
// going keeps { paused: ms so far, at: when it was paused, or null } on `run`.
// ============================================================================
import { RULES_V, RUN_MAX_MI, RUN_MAX_SEC, runMeets } from './rules.js';

export const KM = 1.609344;
export const toMiles = (d, du) => (du === 'km' ? d / KM : d);
export const fromMiles = (mi, du) => (du === 'km' ? mi * KM : mi);
export const distUnit = (profile) => (profile.runUnit === 'km' || profile.runUnit === 'mi' ? profile.runUnit : profile.unit === 'kg' ? 'km' : 'mi');
export const RUN = { id: 'run', kind: 'run', name: 'Run' };

const r2 = (n) => Math.round(n * 100) / 100;
export const distText = (mi, du) => `${r2(fromMiles(mi, du))} ${du}`;
const clock = (s) => {
  const n = Math.max(0, Math.round(s));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(n % 60).padStart(2, '0')}`;
};
export const timeText = clock;
export const paceText = (secs, mi, du) => (mi > 0.04 && secs > 0 ? clock(secs / fromMiles(mi, du)) : '');
// "2.1 mi, 19:40, 9:22 a mile"
export const runLine = (run, du) => [run.mi > 0 ? distText(run.mi, du) : '', clock(run.secs), paceText(run.secs, run.mi, du) ? `${paceText(run.secs, run.mi, du)} a ${du === 'km' ? 'km' : 'mile'}` : ''].filter(Boolean).join(', ');

// how long one that's going has been going, without the time it was paused
export const runElapsed = (aw, now = Date.now()) => Math.max(0, Math.floor(((aw.run?.at || now) - aw.startedAt - (aw.run?.paused || 0)) / 1000));

const tidy = ({ secs, mi, typed }) => ({ secs: Math.max(0, Math.min(RUN_MAX_SEC, Math.round(Number(secs) || 0))), mi: Math.max(0, Math.min(RUN_MAX_MI, Math.round((Number(mi) || 0) * 1e5) / 1e5)), ...(typed ? { typed: true } : {}) });
const base = (run, { unit, note, feel }) => ({
  rv: RULES_V, kind: 'run', unit, routineId: 'run', name: 'Run', category: 'Cardio', durationSec: run.secs, totalVolume: 0, completedSets: 0, prsCount: 0, prs: [], exercises: [], run,
  warmupDone: false, cooldownDone: false, sessionNote: String(note || '').slice(0, 300), ...(feel ? { feel } : {}),
});
// one off the clock, or typed in today. Yours counts for everything
export function buildRun({ secs, mi, typed = false, unit, note = '', feel = null, picKey = null, endAt = Date.now() }) {
  const run = tidy({ secs, mi, typed });
  return { ...base(run, { unit, note, feel }), counts: runMeets(run), date: new Date(endAt).toISOString(), ...(picKey ? { picKey } : {}) };
}
// one you forgot, on another day: like any forgotten workout, your streak and nothing else
export function buildLateRun({ dayKey, secs, mi, unit, note = '' }) {
  const [y, m, d] = dayKey.split('-').map(Number);
  return { ...base(tidy({ secs, mi, typed: true }), { unit, note }), id: `late-${Date.now()}`, late: true, counts: false, loggedAt: new Date().toISOString(), date: new Date(y, m - 1, d, 18, 0, 0).toISOString() };
}
// fixing one: it can stop counting, but it can't start to
export function editRun(w, { secs, mi, note }) {
  const run = tidy({ secs, mi, typed: w.run?.typed });
  return { ...w, run, durationSec: run.secs, sessionNote: String(note || '').slice(0, 300), edited: true, editedAt: new Date().toISOString(), ...(w.late ? {} : { counts: w.counts !== false && runMeets(run) }) };
}
export const runRule = (du) => `20 minutes or ${du === 'km' ? '3.2 km' : '2 miles'}`;
