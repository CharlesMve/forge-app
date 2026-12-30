// ============================================================================
// FINISH: a quick recap, how it felt, a note, save. Too early (under 30 minutes
// or 9 sets) and Marcus stops you at the door first: it won't count.
// ============================================================================
import { useMemo } from 'react';
import { Clock, Layers, Weight, Check, Lock } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { MIN_MINUTES, MIN_SETS } from '../../lib/rules.js';
import { setVolume } from '../../lib/records.js';
import { say } from '../../lib/coachLines.js';
import { Count } from '../Count.jsx';
import { shortNum } from '../../lib/textFormat.js';
import { useElapsed } from '../../app/clock.js';
import { Sheet } from '../Sheet.jsx';
import { Toggle } from '../ui.jsx';
import { Haptic } from '../Haptic.jsx';
import { CoachSays } from '../Marcus.jsx';
import { useSticky, HOUR } from '../../hooks/useSticky.js';
import { Pics } from '../DayIcon.jsx';
import { PicSlot } from '../GymPics.jsx';

export const FEELS = [
  { id: 1, emoji: '😮‍💨', label: 'Rough' },
  { id: 2, emoji: '🙂', label: 'Okay' },
  { id: 3, emoji: '💪', label: 'Solid' },
  { id: 4, emoji: '🔥', label: 'Great' },
  { id: 5, emoji: '🚀', label: 'Unreal' },
];
export const FEEL_EMOJI = Object.fromEntries(FEELS.map((f) => [f.id, f.emoji]));

// One of the two things a workout needs: a ring that fills as you get there
function Need({ value, goal, unit, label }) {
  const ok = value >= goal;
  const C = 2 * Math.PI * 34;
  return (
    <div className={`fin-need ${ok ? 'ok' : ''}`}>
      <span className="fin-ring">
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="34" className="t" />
          <circle cx="40" cy="40" r="34" className="f" strokeDasharray={C} strokeDashoffset={C * (1 - Math.min(1, value / goal))} />
        </svg>
        {ok ? <Check className="w-7 h-7 vexel-check-pop" strokeWidth={3.2} /> : <b>{value}</b>}
      </span>
      <span className="fin-need-l">
        {ok ? label : `of ${goal} ${unit}`}
        <small>{ok ? 'done' : `${goal - value} to go`}</small>
      </span>
    </div>
  );
}

export function FinishWorkoutModal({ activeWorkout, metaOf, profile, bw = 0, busy, onClose, onConfirm, canSaveTemplate = true, pics }) {
  // Closing this to squeeze in one more set keeps what you typed and picked
  const draft = { ttl: 12 * HOUR, scope: activeWorkout.startedAt };
  const [note, setNote] = useSticky('finish-note', '', draft);
  const [saveTemplate, setSaveTemplate] = useSticky('finish-template', false, draft);
  const [feel, setFeel] = useSticky('finish-feel', null, draft);
  const [anyway, setAnyway] = useSticky('finish-anyway', false, draft);
  const elapsed = useElapsed(activeWorkout.startedAt);
  const mins = Math.floor(elapsed / 60);

  const sum = useMemo(() => {
    let sets = 0;
    let vol = 0;
    const per = activeWorkout.exercises.map((ex) => {
      const meta = metaOf(ex.id);
      const working = ex.sets.filter((s) => s.type !== 'W');
      const done = working.filter((s) => s.completed);
      done.forEach((s) => {
        sets++;
        vol += setVolume(meta, s, bw);
      });
      return { k: ex.k || ex.id, done: done.length, total: working.length };
    });
    return { sets, vol: Math.round(vol), per };
  }, [activeWorkout.exercises, metaOf, bw]);
  const short = mins < MIN_MINUTES || sum.sets < MIN_SETS;

  const left = sum.per.filter((e) => e.total > 0 && e.done < e.total).length;
  const seed = `${activeWorkout.startedAt}`;

  if (short && !anyway) {
    return (
      <Sheet onClose={onClose} label="Not long enough yet" className="p-5 pt-7 space-y-4">
        {(close) => (
          <>
            <CoachSays size={104} mood="shock" title="Hold on" line={sum.sets < MIN_SETS && mins >= MIN_MINUTES ? say('fewSets', { sets: sum.sets, need: MIN_SETS }, seed) : say('early', { mins: mins < 1 ? 'Not even a minute' : `${mins} minute${mins === 1 ? '' : 's'}`, min: Math.max(1, mins) }, seed)} />
            <div className="grid grid-cols-2 gap-2.5">
              <Need value={mins} goal={MIN_MINUTES} unit="min" label={`${mins} min`} />
              <Need value={sum.sets} goal={MIN_SETS} unit="sets" label={`${sum.sets} sets`} />
            </div>
            <ul className="fin-lose" aria-label="What you'd miss">
              {['No Plates', 'No streak day', 'No league points', 'No gains'].map((t) => (
                <li key={t}>
                  <Lock className="w-3.5 h-3.5" strokeWidth={2.6} /> {t}
                </li>
              ))}
            </ul>
            <button onClick={close} className="relative w-full min-h-[56px] rounded-2xl accent-bg font-extrabold text-[17px] vexel-tap">
              Keep going
              <Haptic />
            </button>
            <button
              onClick={() => {
                triggerHaptic(10);
                setAnyway(true);
              }}
              className="w-full min-h-[44px] text-[14.5px] font-semibold text-zinc-400"
            >
              Finish anyway, for nothing
            </button>
          </>
        )}
      </Sheet>
    );
  }

  return (
    <Sheet onClose={onClose} label="Finish workout" className="p-5 pt-7 space-y-4">
      {(close) => (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-[23px] leading-7 font-extrabold tracking-tight text-balance">{activeWorkout.name}</h3>
              {short && <p className="text-[14.5px] font-semibold text-zinc-400 mt-0.5">Too short to count. It still goes in your history.</p>}
              {!short && left > 0 && <p className="text-[14.5px] font-semibold text-zinc-400 mt-0.5">{left} lift{left === 1 ? '' : 's'} not finished</p>}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[
              [Clock, <Count key="m" to={Math.max(1, mins)} duration={700} delay={150} show={(v) => `${Math.round(v)}m`} />, 'Time'],
              [Layers, <Count key="s" to={sum.sets} duration={800} delay={220} />, sum.sets === 1 ? 'Set' : 'Sets'],
              [Weight, <Count key="v" to={sum.vol} duration={1000} delay={290} show={shortNum} />, profile.unit],
            ].map(([Icon, v, l]) => (
              <div key={l} className="rounded-2xl bg-[#1C1C21] py-3 text-center">
                <Icon className="w-4 h-4 accent-text mx-auto" />
                <p className="text-[21px] font-extrabold tabular-nums leading-tight mt-1">{v}</p>
                <p className="text-[13px] font-semibold text-zinc-400">{l}</p>
              </div>
            ))}
          </div>

          {sum.per.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex gap-1">
                {sum.per.map((e, i) => (
                  <span key={`${e.k}-${i}`} className="flex-1 h-2 rounded-full bg-[#1C1C21] overflow-hidden">
                    <span className={`block h-full rounded-full ${e.done >= e.total ? 'bg-emerald-500' : 'accent-bg'}`} style={{ width: `${e.total ? (e.done / e.total) * 100 : 0}%` }} />
                  </span>
                ))}
              </div>
              {left > 0 && (
                <p className="text-[13.5px] text-zinc-400 text-center">
                  {left} lift{left === 1 ? '' : 's'} not fully done
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <p className="text-[14.5px] font-bold text-center">How was it?</p>
            <div className="grid grid-cols-5 gap-1.5">
              {FEELS.map((f) => {
                const on = feel === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => {
                      triggerHaptic(8);
                      setFeel(on ? null : f.id);
                    }}
                    aria-pressed={on}
                    className={`relative min-h-[60px] rounded-2xl flex flex-col items-center justify-center gap-0.5 vexel-tap ${on ? 'accent-muted-bg' : 'bg-[#1C1C21] text-zinc-400'}`}
                  >
                    <span className={`text-[24px] leading-none ${on ? 'vexel-feel-on' : feel ? 'opacity-50 grayscale-[60%]' : ''}`}><Pics>{f.emoji}</Pics></span>
                    <span className="text-[11.5px] font-bold">{f.label}</span>
                    <Haptic />
                  </button>
                );
              })}
            </div>
          </div>

          {!short && <PicSlot pics={pics} />}

          <input
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 300))}
            placeholder="A note for next time"
            aria-label="A note for next time"
            className="w-full bg-[#1C1C21] rounded-2xl px-4 py-3.5 text-base outline-none"
          />

          {canSaveTemplate && !activeWorkout.express && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-[14.5px] text-zinc-300 leading-snug">Keep today&apos;s changes for next time</span>
              <Toggle on={saveTemplate} onChange={setSaveTemplate} label="Keep today's changes" />
            </div>
          )}

          <div className="grid grid-cols-[1fr_1.7fr] gap-2">
            <button onClick={close} className="min-h-[54px] rounded-2xl bg-[#1C1C21] font-bold text-[16px] vexel-tap">
              Back
            </button>
            <button disabled={busy} onClick={() => onConfirm({ note, saveTemplate, feel })} className="relative min-h-[54px] rounded-2xl accent-bg font-extrabold text-[16px] vexel-tap disabled:opacity-60">
              {busy ? 'Saving…' : 'Save workout'}
              <Haptic />
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
