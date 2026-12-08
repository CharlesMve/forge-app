import { useState, useMemo } from 'react';
import { clampNumber } from '../../lib/utils.js';

// ============================================================================
// SUPPORTING MODALS (SAFE-AREA AWARE + 16PX INPUTS)
// ============================================================================
export function FinishWorkoutModal({ activeWorkout, elapsedSec, profile, isSubmitting, onClose, onConfirm }) {
  const [note, setNote] = useState('');
  const [saveTemplate, setSaveTemplate] = useState(false);

  const summary = useMemo(() => {
    let sets = 0;
    let vol = 0;
    activeWorkout.exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
        if (s.completed && s.type !== 'W') {
          sets++;
          vol += clampNumber(s.weight, 0, 2500) * clampNumber(s.reps, 0, 100);
        }
      });
    });
    return { sets, vol: Math.round(vol) };
  }, [activeWorkout.exercises]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
        className="w-full max-w-[440px] rounded-[28px] bg-[#131316] border border-white/10 p-6 space-y-4 forge-sheet"
      >
        <div className="text-center space-y-1">
          <h3 className="text-xl font-bold">Finish {activeWorkout.name}?</h3>
          <p className="text-sm text-zinc-400">
            {Math.max(1, Math.round(elapsedSec / 60))}m · {summary.sets} working sets · {summary.vol.toLocaleString()} {profile.unit}
          </p>
        </div>

        {summary.sets === 0 && (
          <p className="text-sm text-amber-400 bg-amber-400/10 p-3.5 rounded-2xl text-center">
            No completed working sets yet. Are you sure you want to log this session?
          </p>
        )}

        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional session note..."
          className="w-full bg-[#1C1C21] rounded-2xl px-4 py-3 text-base outline-none"
        />

        {activeWorkout.routineId !== 'custom' && (
          <label className="flex items-center gap-2.5 text-sm text-zinc-200 min-h-[44px]">
            <input
              type="checkbox"
              checked={saveTemplate}
              onChange={(e) => setSaveTemplate(e.target.checked)}
              className="w-5 h-5"
              style={{ accentColor: 'var(--accent)' }}
            />
            Update routine template with today&apos;s changes
          </label>
        )}

        <div className="flex gap-2.5">
          <button onClick={onClose} className="flex-1 min-h-[50px] rounded-2xl bg-[#1C1C21] text-zinc-200 text-base font-semibold forge-tap">
            Back
          </button>
          <button
            disabled={isSubmitting}
            onClick={() => onConfirm(note, saveTemplate, true)}
            className="flex-1 min-h-[50px] rounded-2xl accent-bg text-base font-bold disabled:opacity-50 forge-tap"
          >
            {isSubmitting ? 'Saving...' : 'Save Workout'}
          </button>
        </div>
      </div>
    </div>
  );
}
