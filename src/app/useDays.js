// ============================================================================
// YOUR DAYS: making, editing, copying, reordering, and bringing in a plan
// ============================================================================
import { useCallback } from 'react';
import { sanitizeRoutine } from '../lib/routines.js';
import { triggerHaptic } from '../lib/feedback.js';

export function useDays({ profile, updateProfile, showToast, celebrate, setEditing, goTab }) {
  const { routines, customExercises } = profile;
  const save = useCallback((day) => updateProfile({ routines: routines.map((r) => (r.id === day.id ? sanitizeRoutine(day) : r)) }), [routines, updateProfile]);
  const create = useCallback(() => {
    const fresh = { id: `day-${Date.now()}`, name: `Day ${routines.length + 1}`, subtitle: '', category: 'Custom', warmup: [], exercises: [], cooldown: [] };
    updateProfile({ routines: [...routines, fresh] });
    setEditing(fresh.id);
    goTab('workouts');
  }, [routines, updateProfile, setEditing, goTab]);
  const duplicate = useCallback(
    (r) => {
      const copy = { ...sanitizeRoutine(r), id: `day-${Date.now()}`, name: `${r.name} copy`.slice(0, 40) };
      updateProfile({ routines: [...routines, copy] });
      setEditing(copy.id);
      showToast('Copied. This is the new one');
    },
    [routines, updateProfile, setEditing, showToast]
  );
  const remove = useCallback(
    (id) => {
      const before = routines;
      updateProfile({ routines: routines.filter((r) => r.id !== id) });
      setEditing(null);
      showToast('Day deleted', () => updateProfile({ routines: before }));
    },
    [routines, updateProfile, setEditing, showToast]
  );
  const keep = useCallback(
    (r) => {
      const day = sanitizeRoutine({ ...r, id: `day-${Date.now()}` });
      updateProfile({ routines: [...routines, day] });
      celebrate(false);
      showToast(`Saved “${day.name}” to your days`);
    },
    [routines, updateProfile, celebrate, showToast]
  );
  const bring = useCallback(
    ({ routines: incoming, newCustomExercises = [], mode }) => {
      const before = { routines, customExercises };
      const customs = [...customExercises, ...newCustomExercises.filter((ex) => !customExercises.some((c) => c.id === ex.id))];
      const used = new Set(routines.map((r) => r.id));
      const next = mode === 'append' ? [...routines, ...incoming.map((r, i) => (used.has(r.id) ? { ...r, id: `day-${Date.now()}-${i}` } : r))] : incoming;
      updateProfile({ routines: next.map(sanitizeRoutine), customExercises: customs });
      triggerHaptic(14);
      const n = `${incoming.length} day${incoming.length === 1 ? '' : 's'}`;
      showToast(mode === 'append' ? `Added ${n}` : `Your plan: ${n}`, before.routines.length ? () => updateProfile(before) : null);
    },
    [routines, customExercises, updateProfile, showToast]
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
      const before = routines;
      updateProfile({
        routines: routines.map((r) => (r.id === routine.id ? { ...r, exercises: [...r.exercises, { id: exerciseId, targetSets: sets, targetReps: reps, restSec: 75, supersetGroup: null, note: '' }] } : r)),
      });
      showToast(`Added to ${routine.name}`, () => updateProfile({ routines: before }));
    },
    [routines, updateProfile, showToast]
  );
  return { save, create, duplicate, remove, keep, bring, addCustom, addLift, reorder: (next) => updateProfile({ routines: next }) };
}
