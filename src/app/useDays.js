// ============================================================================
// YOUR DAYS: making, editing, copying, reordering, and bringing in a plan
// ============================================================================
import { useCallback, useRef, useState } from 'react';
import { sanitizeRoutine, dayHasWork } from '../lib/routines.js';
import { triggerHaptic } from '../lib/feedback.js';
import { clearSticky, readSticky, writeSticky, HOUR } from '../hooks/useSticky.js';

// ---------------------------------------------------------------- the day being edited
// Nothing is saved until you say so. What you've changed so far is kept on the phone, so iOS closing the app
// halfway through doesn't throw it away: the editor opens again with it, still waiting to be saved.
const DRAFT = 'day-draft';
const KEEP = 72 * HOUR;
export const readDraft = (id) => {
  const d = readSticky(DRAFT);
  return d && d.day?.id === id ? d.day : null;
};
export const keepDraft = (day, isNew) => writeSticky(DRAFT, { day, isNew }, { ttl: KEEP });
export const dropDraft = () => clearSticky(DRAFT);
// what the Workouts tab opens on after a reload: `{ day }` for one that isn't in the wheel yet, or the id of one that is
export const draftLeft = () => {
  const d = readSticky(DRAFT);
  return d?.day?.id ? (d.isNew ? { day: d.day } : d.day.id) : null;
};
// the same day, whatever order things were typed in
export const sameDay = (a, b) => JSON.stringify(sanitizeRoutine(a)) === JSON.stringify(sanitizeRoutine(b));

// Leaving the editor, whichever way you go: straight out if there's nothing to save, otherwise ask first.
// then(day) runs once you're out, with the day as it now stands.
export function useLeaving(onQuiet) {
  const editor = useRef(null); // what's in the editor right now: { day, was, dirty, isNew, save }
  const [ask, setAsk] = useState(null);
  const leave = useCallback(
    (then, title) => {
      const e = editor.current;
      if (e?.dirty) {
        triggerHaptic(8);
        setAsk({ then, title, name: e.day.name, isNew: e.isNew, empty: !dayHasWork(e.day) });
        return;
      }
      if (e) onQuiet();
      dropDraft();
      then(e?.was || null);
    },
    [onQuiet]
  );
  const answer = useCallback(
    (how) => {
      const e = editor.current;
      setAsk(null);
      if (how === 'cancel' || !ask) return;
      if (how === 'save' && e) e.save();
      else onQuiet(); // (an Undo still on screen has nothing left to undo)
      dropDraft();
      ask.then((how === 'save' ? e?.day : e?.was) || null);
    },
    [ask, onQuiet]
  );
  return { editor, ask, leave, answer };
}

export function useDays({ profile, updateProfile, showToast, celebrate, setEditing, goTab }) {
  const { customExercises } = profile;
  // the list as of this instant: two changes in a row build on each other
  const now = useRef(profile.routines);
  now.current = profile.routines;
  const write = useCallback(
    (routines, more) => {
      now.current = routines;
      updateProfile({ routines, ...more });
    },
    [updateProfile]
  );
  // a new day isn't in the wheel until it's saved, and saving one with nothing in it takes it out
  const save = useCallback(
    (day) => {
      const before = now.current;
      const was = before.some((r) => r.id === day.id);
      if (!dayHasWork(day)) {
        if (!was) return;
        write(before.filter((r) => r.id !== day.id));
        showToast('Nothing left in it, so the day is gone', () => write(before));
        return;
      }
      const clean = sanitizeRoutine(day);
      write(was ? before.map((r) => (r.id === day.id ? clean : r)) : [...before, clean]);
      showToast(was ? 'Saved' : `${clean.name} is in your wheel`);
    },
    [write, showToast]
  );
  const create = useCallback(() => {
    setEditing({ day: { id: `day-${Date.now()}`, name: `Day ${now.current.length + 1}`, subtitle: '', category: 'Custom', warmup: [], exercises: [], cooldown: [] } });
    goTab('workouts');
  }, [setEditing, goTab]);
  const duplicate = useCallback(
    (r) => {
      const copy = { ...sanitizeRoutine(r), id: `day-${Date.now()}`, name: `${r.name} copy`.slice(0, 40) };
      write([...now.current, copy]);
      setEditing(copy.id);
      showToast('Copied. This is the new one');
    },
    [write, setEditing, showToast]
  );
  const remove = useCallback(
    (id) => {
      const before = now.current;
      dropDraft();
      write(before.filter((r) => r.id !== id));
      setEditing(null);
      showToast('Day deleted', () => write(before));
    },
    [write, setEditing, showToast]
  );
  const keep = useCallback(
    (r) => {
      const day = sanitizeRoutine({ ...r, id: `day-${Date.now()}` });
      write([...now.current, day]);
      celebrate(false);
      showToast(`Saved “${day.name}” to your days`);
    },
    [write, celebrate, showToast]
  );
  const bring = useCallback(
    ({ routines: all, newCustomExercises = [], mode }) => {
      const routines = now.current;
      const incoming = all.filter(dayHasWork);
      const customs = [...customExercises, ...newCustomExercises.filter((ex) => !customExercises.some((c) => c.id === ex.id))];
      const used = new Set(routines.map((r) => r.id));
      const next = mode === 'append' ? [...routines, ...incoming.map((r, i) => (used.has(r.id) ? { ...r, id: `day-${Date.now()}-${i}` } : r))] : incoming;
      write(next.map(sanitizeRoutine), { customExercises: customs });
      triggerHaptic(14);
      const n = `${incoming.length} day${incoming.length === 1 ? '' : 's'}`;
      showToast(mode === 'append' ? `Added ${n}` : `Your plan: ${n}`, routines.length ? () => write(routines, { customExercises }) : null);
    },
    [customExercises, write, showToast]
  );
  const addCustom = useCallback(
    (ex) => {
      updateProfile({ customExercises: [...customExercises, ex] });
      showToast(`Added ${ex.name}`);
    },
    [customExercises, updateProfile, showToast]
  );
  // The fix for a muscle the plan leaves behind
  const addLift = useCallback(
    ({ exerciseId, routine, sets, reps }) => {
      const before = now.current;
      write(before.map((r) => (r.id === routine.id ? { ...r, exercises: [...r.exercises, { id: exerciseId, targetSets: sets, targetReps: reps, restSec: 75, supersetGroup: null, note: '' }] } : r)));
      showToast(`Added to ${routine.name}`, () => write(before));
    },
    [write, showToast]
  );
  return { save, create, duplicate, remove, keep, bring, addCustom, addLift, reorder: write };
}
