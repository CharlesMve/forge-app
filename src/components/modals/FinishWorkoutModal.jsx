import { useMemo } from 'react';
import { Clock, Layers, Weight, Check } from 'lucide-react';
import { clampNumber } from '../../lib/utils.js';
import { triggerHaptic } from '../../lib/feedback.js';
import { useCountUp } from '../../hooks/useCountUp.js';
import { Sheet } from '../Sheet.jsx';
import { Toggle } from '../ui.jsx';
import { useSticky, HOUR } from '../../hooks/useSticky.js';

const FEELS = [
  { id: 1, emoji: '😮‍💨', label: 'Rough' },
  { id: 2, emoji: '🙂', label: 'Okay' },
  { id: 3, emoji: '💪', label: 'Solid' },
  { id: 4, emoji: '🔥', label: 'Great' },
  { id: 5, emoji: '🚀', label: 'Unreal' },
];
export const FEEL_EMOJI = Object.fromEntries(FEELS.map((f) => [f.id, f.emoji]));

// ============================================================================
// FINISH WORKOUT: quick recap, how it felt, note, save
// ============================================================================
export function FinishWorkoutModal({ activeWorkout, elapsedSec, profile, isSubmitting, onClose, onConfirm, canSaveTemplate = true }) {
  // Closing this to squeeze in one more set keeps what you typed and picked
  const draftOpts = { ttl: 12 * HOUR, scope: activeWorkout.startedAt };
  const [note, setNote] = useSticky('finish-note', '', draftOpts);
  const [saveTemplate, setSaveTemplate] = useSticky('finish-template', false, draftOpts);
  const [feel, setFeel] = useSticky('finish-feel', null, draftOpts);

  const summary = useMemo(() => {
    let sets = 0;
    let vol = 0;
    const perEx = activeWorkout.exercises.map((ex) => {
      const working = ex.sets.filter((s) => s.type !== 'W');
      const done = working.filter((s) => s.completed);
      done.forEach((s) => {
        sets++;
        vol += clampNumber(s.weight, 0, 2500) * clampNumber(s.reps, 0, 100);
      });
      return { id: ex.id, done: done.length, total: working.length };
    });
    return { sets, vol: Math.round(vol), perEx };
  }, [activeWorkout.exercises]);

  const mins = Math.max(1, Math.round(elapsedSec / 60));
  const cMin = useCountUp(mins, { duration: 700, delay: 150 });
  const cSets = useCountUp(summary.sets, { duration: 800, delay: 220 });
  const cVol = useCountUp(summary.vol, { duration: 1000, delay: 290 });
  const unfinished = summary.perEx.filter((e) => e.total > 0 && e.done < e.total).length;

  return (
    <Sheet onClose={onClose} label="Finish workout" className="p-5 pt-7 space-y-4">
      {(close) => (
        <>
          <div className="text-center space-y-1">
            <div className="text-[40px] leading-none forge-finish-flag">🏁</div>
            <h3 className="text-[21px] font-extrabold tracking-tight">Finish {activeWorkout.name}?</h3>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              [Clock, `${Math.round(cMin)}m`, 'Time'],
              [Layers, Math.round(cSets), 'Sets'],
              [Weight, Math.round(cVol).toLocaleString(), profile.unit],
            ].map(([Icon, v, l], i) => (
              <div key={l} className="rounded-2xl bg-[#1C1C21] py-3 text-center forge-pop-in" style={{ animationDelay: `${80 + i * 60}ms` }}>
                <Icon className="w-4 h-4 mx-auto accent-text mb-1" />
                <p className="text-[19px] font-black tabular-nums text-zinc-50 leading-tight">{v}</p>
                <p className="text-[11px] font-semibold text-zinc-400">{l}</p>
              </div>
            ))}
          </div>

          {/* progress per exercise */}
          {summary.perEx.length > 0 && (
            <div className="flex gap-1" aria-label="Exercise progress">
              {summary.perEx.map((e, i) => (
                <div key={`${e.id}-${i}`} className="flex-1 h-2 rounded-full bg-[#1C1C21] overflow-hidden">
                  <div
                    className={`h-full rounded-full forge-xp-fill ${e.done >= e.total && e.total > 0 ? 'bg-emerald-500' : 'accent-bg'}`}
                    style={{ width: `${e.total ? (e.done / e.total) * 100 : 0}%`, animationDelay: `${200 + i * 50}ms` }}
                  />
                </div>
              ))}
            </div>
          )}
          {summary.sets === 0 ? (
            <p className="text-sm text-amber-400 bg-amber-400/10 p-3.5 rounded-2xl text-center">
              No completed working sets yet. Are you sure you want to log this session?
            </p>
          ) : unfinished > 0 ? (
            <p className="text-[12.5px] text-zinc-400 text-center -mt-1">
              {unfinished} lift{unfinished === 1 ? '' : 's'} not fully done. That’s fine, it all still counts.
            </p>
          ) : (
            <p className="text-[12.5px] text-emerald-400 font-semibold text-center -mt-1 flex items-center justify-center gap-1">
              <Check className="w-4 h-4" /> Every set done. Beast.
            </p>
          )}

          {/* how did it feel */}
          <div className="space-y-2">
            <p className="text-[12px] font-bold uppercase tracking-wider text-zinc-400 text-center">How did it feel?</p>
            <div className="grid grid-cols-5 gap-1.5">
              {FEELS.map((f) => {
                const on = feel === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => {
                      triggerHaptic(on ? 6 : [8, 30, 10]);
                      setFeel(on ? null : f.id);
                    }}
                    className={`rounded-2xl py-2 flex flex-col items-center gap-0.5 forge-tap transition-colors ${on ? 'accent-muted-bg ring-2 ring-[color:var(--accent)]' : 'bg-[#1C1C21]'}`}
                    aria-pressed={on}
                  >
                    <span className={`text-[24px] leading-none ${on ? 'forge-feel-on' : feel ? 'opacity-50 grayscale-[60%]' : ''}`}>{f.emoji}</span>
                    <span className={`text-[10.5px] font-bold ${on ? 'accent-text' : 'text-zinc-500'}`}>{f.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional session note..."
            className="w-full bg-[#1C1C21] rounded-2xl px-4 py-3 text-base outline-none"
          />

          {canSaveTemplate && activeWorkout.routineId !== 'custom' && !activeWorkout.express && (
            <div className="flex items-center justify-between gap-3 min-h-[44px]">
              <span className="text-sm text-zinc-200">Update this day’s template with today’s changes</span>
              <Toggle on={saveTemplate} onChange={setSaveTemplate} label="Update template" />
            </div>
          )}

          <div className="flex gap-2.5">
            <button onClick={close} className="flex-1 min-h-[52px] rounded-2xl bg-[#1C1C21] text-zinc-200 text-base font-semibold forge-tap">
              Back
            </button>
            <button
              disabled={isSubmitting}
              onClick={() => onConfirm(note, saveTemplate, true, feel)}
              className="flex-[1.6] min-h-[52px] rounded-2xl accent-bg text-base font-bold disabled:opacity-50 forge-tap forge-shine"
            >
              {isSubmitting ? 'Saving...' : 'Save Workout'}
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
