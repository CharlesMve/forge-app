// ============================================================================
// YOUR DAYS: making, editing, copying and reordering the ones in the plan that's on the wheel
// ============================================================================
import { useCallback, useRef, useState } from 'react';
import { sanitizeRoutine, dayHasWork } from '../lib/routines.js';
import { MAX_DAYS, putDays } from '../lib/plans.js';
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
  const whole = useRef(profile);
  whole.current = profile;
  // `plan`: which one these days are in. An Undo still on screen after you've put another plan up goes back into its own
  const write = useCallback(
    (routines, plan = whole.current.planId) => {
      const patch = putDays(whole.current, plan, routines);
      if (patch.routines) now.current = patch.routines;
      updateProfile(patch);
    },
    [updateProfile]
  );
  const undo = (before) => {
    const plan = whole.current.planId;
    return () => write(before, plan);
  };
  const full = useCallback(() => {
    if (now.current.length < MAX_DAYS) return false;
    showToast(`${MAX_DAYS} days is the most a plan can have`);
    return true;
  }, [showToast]);
  // a new day isn't in the wheel until it's saved, and saving one with nothing in it takes it out
  const save = useCallback(
    (day) => {
      const before = now.current;
      const was = before.some((r) => r.id === day.id);
      if (!dayHasWork(day)) {
        if (!was) return;
        write(before.filter((r) => r.id !== day.id));
        showToast('Nothing left in it, so the day is gone', undo(before));
        return;
      }
      const clean = sanitizeRoutine(day);
      write(was ? before.map((r) => (r.id === day.id ? clean : r)) : [...before, clean]);
      showToast(was ? 'Saved' : `${clean.name} is in your wheel`);
    },
    [write, showToast]
  );
  const create = useCallback(() => {
    if (full()) return;
    setEditing({ day: { id: `day-${Date.now()}`, name: `Day ${now.current.length + 1}`, subtitle: '', category: 'Custom', warmup: [], exercises: [], cooldown: [] } });
    goTab('workouts');
  }, [setEditing, goTab, full]);
  const duplicate = useCallback(
    (r) => {
      if (full()) return;
      const copy = { ...sanitizeRoutine(r), id: `day-${Date.now()}`, name: `${r.name} copy`.slice(0, 40) };
      write([...now.current, copy]);
      setEditing(copy.id);
      showToast('Copied. This is the new one');
    },
    [write, setEditing, showToast, full]
  );
  const remove = useCallback(
    (id) => {
      const before = now.current;
      dropDraft();
      write(before.filter((r) => r.id !== id));
      setEditing(null);
      showToast('Day deleted', undo(before));
    },
    [write, setEditing, showToast]
  );
  const keep = useCallback(
    (r) => {
      if (full()) return;
      const day = sanitizeRoutine({ ...r, id: `day-${Date.now()}` });
      write([...now.current, day]);
      celebrate(false);
      showToast(`Saved “${day.name}” to your days`);
    },
    [write, celebrate, showToast, full]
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
      showToast(`Added to ${routine.name}`, undo(before));
    },
    [write, showToast]
  );
  return { save, create, duplicate, remove, keep, addCustom, addLift, reorder: (routines) => write(routines) };
}
