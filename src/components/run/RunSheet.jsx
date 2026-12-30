// ============================================================================
// SAVING A RUN: off the clock, typed in (today, or a day you forgot), or fixing
// one from this week. The same two numbers every time: how long and how far.
// ============================================================================
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { dateText } from '../../lib/textFormat.js';
import { addDeadline, countsFull, editableUntil, leftText, plausible, runMeets } from '../../lib/rules.js';
import { distUnit, fromMiles, paceText, runElapsed, toMiles } from '../../lib/runs.js';
import { dayFromKey } from '../../lib/trainPlan.js';
import { FEELS } from '../modals/FinishWorkoutModal.jsx';
import { Pics } from '../DayIcon.jsx';
import { PicSlot } from '../GymPics.jsx';
import { Haptic } from '../Haptic.jsx';
import { Sheet } from '../Sheet.jsx';
import { LedNum, RunLamp } from './RunBits.jsx';
import '../../styles/run.css';

const r2 = (n) => Math.round(n * 100) / 100;
const FORGOT = 3 * 3600; // still going after three hours: more likely you forgot it

// aw: the run you're finishing. workout: one you're fixing. dayKey: a day you forgot. None of them: today, typed in
export function RunSheet({ aw = null, workout = null, dayKey = null, profile, pics, busy = false, onUnit, onSave, onClose }) {
  const du = distUnit(profile);
  const [clock] = useState(() => (aw ? runElapsed(aw) : workout ? workout.run.secs : 0));
  const forgot = aw && clock > FORGOT;
  const from = forgot ? 0 : clock;
  const [min, setMin] = useState(from ? Math.floor(from / 60) : '');
  const [sec, setSec] = useState(from ? from % 60 : '');
  const [mi, setMi] = useState(Number(aw?.run.mi || workout?.run.mi) || 0);
  const [note, setNote] = useState(workout?.sessionNote || '');
  const [feel, setFeel] = useState(null);
  const run = { secs: (Number(min) || 0) * 60 + (Number(sec) || 0), mi };
  const good = runMeets(run);
  const late = Boolean(dayKey);
  const pace = paceText(run.secs, mi, du);
  const day = late ? dayFromKey(dayKey) : workout ? new Date(workout.date) : null;
  const tooFast = run.secs > 0 && !plausible(run);
  return (
    <Sheet onClose={onClose} label={aw ? 'Finish your run' : workout ? 'Edit your run' : 'Add a run'} className="p-5 pt-7 space-y-4 max-h-[92dvh] overflow-y-auto">
      {(close) => (
        <>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[23px] leading-7 font-extrabold tracking-tight">{aw ? 'Your run' : workout ? 'Edit your run' : 'Add a run'}</h3>
              <p className="text-[14.5px] font-semibold text-zinc-400 mt-0.5">
                {forgot
                  ? 'The clock was left on. How long was it?'
                  : late
                    ? `${dateText(day, 'en-US', { weekday: 'long', month: 'short', day: 'numeric' })}, ${leftText(addDeadline(dayKey) - Date.now())} left to add it`
                    : workout
                      ? `${dateText(day, 'en-US', { weekday: 'long', month: 'short', day: 'numeric' })}, ${leftText(editableUntil(workout) - Date.now())} left to change it`
                      : aw
                        ? ''
                        : 'One you did today'}
              </p>
            </div>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-zinc-400 flex-shrink-0" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="rf-read">
            <div>
              <span className="led">
                <LedNum value={min} onChange={setMin} label="Minutes" max={720} size={2} align="right" empty="00" />
                <i aria-hidden="true">:</i>
                <LedNum value={sec} onChange={setSec} label="Seconds" max={59} size={2} pad={2} align="left" empty="00" />
              </span>
              <small>Time</small>
            </div>
            <div>
              <label className="led">
                <LedNum value={mi ? r2(fromMiles(mi, du)) : ''} onChange={(v) => setMi(v === '' ? 0 : toMiles(v, du))} label={`Distance, ${du}`} max={160} decimal size={3} empty="0.0" />
              </label>
              <span className="rf-du" role="group" aria-label="Miles or kilometers">
                {['mi', 'km'].map((u) => (
                  <button key={u} type="button" aria-pressed={du === u} onClick={() => { triggerHaptic(6); onUnit(u); }}>
                    {u}
                  </button>
                ))}
              </span>
            </div>
          </div>
          <div className="rf-line">
            {workout && !workout.late && !countsFull(workout) ? <p className="ws-need">stays in your history</p> : tooFast ? <p className="ws-need">check the time</p> : <RunLamp run={run} du={du} ok={late || workout?.late ? 'counts for your streak' : undefined} />}
            {pace && !tooFast && <span>{`${pace} a ${du === 'km' ? 'km' : 'mile'}`}</span>}
          </div>

          {late && (
            <div className="flex flex-wrap gap-1.5" aria-label="What it counts for">
              {[['History', run.secs > 0], ['Streak', good], ['Plates', false], ['League', false]].map(([l, ok]) => (
                <span key={l} className={`past-chip ${ok ? 'ok' : ''}`}>
                  {ok ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : <X className="w-3.5 h-3.5" strokeWidth={2.6} />} {l}
                </span>
              ))}
            </div>
          )}

          {!late && !workout && (
            <div className="space-y-2">
              <p className="text-[14.5px] font-bold text-center">How was it?</p>
              <div className="grid grid-cols-5 gap-1.5">
              {FEELS.map((f) => {
                const on = feel === f.id;
                return (
                  <button key={f.id} onClick={() => { triggerHaptic(8); setFeel(on ? null : f.id); }} aria-pressed={on} className={`relative min-h-[60px] rounded-2xl flex flex-col items-center justify-center gap-0.5 vexel-tap ${on ? 'accent-muted-bg' : 'bg-[#1C1C21] text-zinc-400'}`}>
                    <span className={`text-[24px] leading-none ${on ? 'vexel-feel-on' : feel ? 'opacity-50 grayscale-[60%]' : ''}`}><Pics>{f.emoji}</Pics></span>
                    <span className="text-[11.5px] font-bold">{f.label}</span>
                    <Haptic />
                  </button>
                );
              })}
              </div>
            </div>
          )}
          {!late && !workout && good && <PicSlot pics={pics} what="run" />}

          <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} placeholder="A note (optional)" aria-label="A note" className="w-full bg-[#1C1C21] rounded-2xl px-4 py-3.5 text-base outline-none" />

          <button
            disabled={busy || run.secs < 1}
            onClick={() => {
              onSave({ secs: run.secs, mi, note, feel });
              if (!aw) close();
            }}
            className="press relative w-full min-h-[56px] font-extrabold text-[17px] disabled:opacity-50"
          >
            {busy ? 'Saving…' : workout ? 'Save changes' : 'Save run'}
            <Haptic />
          </button>
        </>
      )}
    </Sheet>
  );
}
