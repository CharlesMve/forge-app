// ============================================================================
// WARM-UP AND COOL-DOWN: tick things off, with the timers they need. The timers
// belong to the workout, so they keep running if you put it away.
// ============================================================================
import { useEffect, useState } from 'react';
import { RotateCcw, SkipForward, ArrowRight } from 'lucide-react';
import { playTone, playChime, triggerHaptic, playSetPop } from '../../lib/feedback.js';
import { formatDuration } from '../../lib/utils.js';
import { DEFAULT_ABS_MOVES } from '../../constants.js';
import { useSticky, HOUR } from '../../hooks/useSticky.js';
import { Haptic } from '../Haptic.jsx';
import { Tick } from '../ink.jsx';
import { OnWall } from '../../app/Wall.jsx';

const movesOf = (w) => (w?.moves?.length ? w.moves : DEFAULT_ABS_MOVES);
const TickBox = ({ on, label, onClick }) => (
  <button type="button" onClick={onClick} aria-pressed={on} aria-label={`${label}${on ? ', done' : ''}`} className="ph-box">
    {on && <Tick />}
    <Haptic />
  </button>
);
const NO_STRETCH = { idx: null, endTime: null, halfAlerted: false, perSide: false, totalSec: 45 };

export function Phases({ aw, edit, sound, showToast, phase, onNext }) {
  const opts = { ttl: 12 * HOUR, scope: aw.startedAt };
  const [abs, setAbs] = useSticky('wk-abs', { running: false, moveIdx: 0, phase: 'work', endTime: null }, opts);
  const [run, setRun] = useSticky('wk-run', { running: false, startTime: null, accumulatedSec: 0 }, opts);
  const [stretch, setStretch] = useSticky('wk-stretch', NO_STRETCH, opts);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!abs.running && !run.running && stretch.idx === null) return undefined;
    const iv = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (abs.running && abs.endTime && t >= abs.endTime) {
        if (sound) playChime();
        const item = aw.warmup.find((w) => w.type === 'Circuit Timer');
        const moves = movesOf(item);
        if (abs.phase === 'work') setAbs((s) => ({ ...s, phase: 'rest', endTime: t + (item?.restSec || 15) * 1000 }));
        else if (abs.moveIdx + 1 < moves.length) setAbs((s) => ({ ...s, moveIdx: s.moveIdx + 1, phase: 'work', endTime: t + (item?.workSec || 45) * 1000 }));
        else {
          setAbs({ running: false, moveIdx: 0, phase: 'work', endTime: null, left: null });
          if (item) edit((p) => ({ ...p, warmup: p.warmup.map((w) => (w.id === item.id ? { ...w, completed: true } : w)) }));
          showToast(`${item?.name || 'Circuit'} done`);
        }
      }
      if (stretch.idx !== null && stretch.endTime) {
        const left = Math.ceil((stretch.endTime - t) / 1000);
        if (stretch.perSide && !stretch.halfAlerted && left <= Math.floor(stretch.totalSec / 2)) {
          if (sound) playTone(660, 0.14);
          triggerHaptic([10, 40, 10]);
          setStretch((s) => ({ ...s, halfAlerted: true }));
          showToast('Switch sides');
        }
        if (t >= stretch.endTime) {
          if (sound) playChime();
          const i = stretch.idx;
          edit((p) => ({ ...p, cooldown: p.cooldown.map((c, j) => (j === i ? { ...c, completed: true } : c)) }));
          setStretch(NO_STRETCH);
        }
      }
    }, 300);
    return () => clearInterval(iv);
  }, [abs, run.running, stretch, aw.warmup, sound, edit, showToast, setAbs, setStretch]);

  const ran = run.accumulatedSec + (run.running && run.startTime ? Math.floor((now - run.startTime) / 1000) : 0);
  const card = 'niche ph-card';
  const tick = (field, idx) => {
    const was = aw[field][idx].completed;
    edit((p) => ({ ...p, [field]: p[field].map((x, i) => (i === idx ? { ...x, completed: !x.completed } : x)) }));
    triggerHaptic(8);
    if (!was && sound) playSetPop(idx + 1);
  };

  if (phase === 'warmup') {
    return (
      <div className="space-y-3 forge-fade">
        {aw.warmup.length === 0 && <OnWall as="p" className="w-note text-center py-10 px-4">Nothing planned to warm up with. Do a few light sets first anyway.</OnWall>}
        {aw.warmup.map((w, i) => (
          <div key={w.id} className={`${card} space-y-3`}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-[16px]">{w.name}</p>
                {w.detail && <p className="text-[14.5px] text-zinc-400">{String(w.detail).replace(/ · /g, ', ')}</p>}
              </div>
              <TickBox on={w.completed} label={w.name} onClick={() => tick('warmup', i)} />
            </div>
            {w.type === 'Circuit Timer' && (
              <div className="ph-timer space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold accent-text">
                      Move {abs.moveIdx + 1} of {movesOf(w).length}, {abs.phase === 'work' ? 'work' : 'rest'}
                    </p>
                    <p className="text-[16px] font-bold mt-0.5">{movesOf(w)[abs.moveIdx]}</p>
                  </div>
                  <span className="led">
                    <b>{abs.running && abs.endTime ? Math.max(0, Math.ceil((abs.endTime - now) / 1000)) : abs.left || w.workSec || 45}</b> sec
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      triggerHaptic(10);
                      setNow(Date.now());
                      if (abs.running) setAbs((s) => ({ ...s, running: false, endTime: null, left: Math.max(1, Math.ceil((s.endTime - Date.now()) / 1000)) }));
                      else setAbs((s) => ({ ...s, running: true, endTime: Date.now() + (s.left || w.workSec || 45) * 1000, left: null }));
                    }}
                    className="press flex-1 min-h-[48px] font-bold text-[15.5px]"
                  >
                    {abs.running ? 'Pause' : abs.left ? 'Keep going' : 'Start circuit'}
                    <Haptic />
                  </button>
                  <button
                    onClick={() => setAbs({ running: false, moveIdx: (abs.moveIdx + 1) % movesOf(w).length, phase: 'work', endTime: null, left: null })}
                    className="press steel min-w-[48px] min-h-[48px] flex items-center justify-center"
                    aria-label="Next move"
                  >
                    <SkipForward className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
            {w.type === 'Run / Cardio' && (
              <div className="ph-timer space-y-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="led" aria-label="Stopwatch">
                      <b>{formatDuration(ran)}</b>
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        triggerHaptic(10);
                        if (run.running) {
                          setRun({ running: false, startTime: null, accumulatedSec: ran });
                          edit((p) => ({ ...p, runTime: formatDuration(ran) }));
                        } else {
                          setNow(Date.now());
                          setRun((s) => ({ ...s, running: true, startTime: Date.now() }));
                        }
                      }}
                      className="press min-h-[48px] px-5 font-bold text-[15.5px]"
                    >
                      {run.running ? 'Stop' : ran > 0 ? 'Keep going' : 'Start'}
                      <Haptic />
                    </button>
                    <button onClick={() => setRun({ running: false, startTime: null, accumulatedSec: 0 })} className="press steel min-w-[48px] min-h-[48px] flex items-center justify-center" aria-label="Reset the stopwatch">
                      <RotateCcw className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <input
                  value={aw.runTime}
                  onChange={(e) => {
                    const v = e.target.value;
                    edit((p) => ({ ...p, runTime: v }));
                  }}
                  placeholder="Or type your time"
                  aria-label="Your time"
                  className="w-full field px-3.5 py-2.5 text-base outline-none"
                />
              </div>
            )}
          </div>
        ))}
        <button onClick={onNext} className="press w-full min-h-[54px] font-extrabold text-[17px] flex items-center justify-center gap-2">
          On to the lifts <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    );
  }
  return (
    <div className="space-y-3 forge-fade">
      {aw.cooldown.length === 0 && <OnWall as="p" className="w-note text-center py-10 px-4">No stretches for this day. You can finish whenever you like.</OnWall>}
      {aw.cooldown.map((cd, i) => {
        const on = stretch.idx === i;
        const left = on && stretch.endTime ? Math.max(0, Math.ceil((stretch.endTime - now) / 1000)) : cd.durationSec;
        return (
          <div key={cd.id} className={`${card} flex items-center justify-between gap-3 relative overflow-hidden`}>
            {on && <span className="absolute inset-y-0 left-0 bg-[color:var(--accent-muted)]" style={{ width: `${100 - (left / Math.max(1, stretch.totalSec)) * 100}%`, transition: 'width 320ms linear' }} aria-hidden="true" />}
            <div className="relative min-w-0">
              <p className="font-bold text-[16px]">{cd.name}</p>
              <p className="text-[14px] text-zinc-400">
                {cd.durationSec}s{cd.perSide ? ' each side' : ''}
              </p>
            </div>
            <div className="relative flex items-center gap-2">
              <button
                onClick={() => {
                  triggerHaptic(8);
                  if (on) {
                    setStretch(NO_STRETCH);
                    return;
                  }
                  const total = cd.perSide ? cd.durationSec * 2 : cd.durationSec;
                  setNow(Date.now());
                  setStretch({ idx: i, endTime: Date.now() + total * 1000, halfAlerted: false, perSide: cd.perSide, totalSec: total });
                }}
                className={`press min-h-[44px] px-4 text-[15px] font-bold tabular-nums ${on ? '' : 'steel'}`}
              >
                {on ? `${left}s` : 'Time it'}
              </button>
              <TickBox on={cd.completed} label={cd.name} onClick={() => tick('cooldown', i)} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
