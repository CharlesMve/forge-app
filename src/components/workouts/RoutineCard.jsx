// ============================================================================
// ROUTINE CARD: a day as a collectible card. Front: muscles it hits, time,
// sets and your mastery level. Tap to flip for the lift list.
// ============================================================================
import { useState } from 'react';
import { Play, Pencil, RotateCw, Clock, Layers, CalendarCheck } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { masteryOf } from '../../lib/dayIdentity.js';
import { MiniBody } from '../MuscleMap.jsx';
import { supersetLayout } from '../../lib/supersets.js';

export function RoutineCard({ r, identity, isNext, lastDate, sessions, getExerciseMeta, onEdit, onStart, index = 0 }) {
  const [flipped, setFlipped] = useState(false);
  const m = masteryOf(sessions);
  const ssLayout = supersetLayout(r.exercises);
  const color = identity.color;

  const flip = () => {
    triggerHaptic(8);
    setFlipped((f) => !f);
  };

  return (
    <div
      className={`relative rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3.5 forge-pop-in forge-routine-card ${isNext ? 'forge-routine-next' : ''}`}
      style={{ '--day': color, animationDelay: `${index * 70}ms` }}
    >
      <div className="forge-routine-glow" aria-hidden="true" />

      {/* Title row */}
      <div className="relative flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-[24px] flex-shrink-0 forge-day-badge" style={{ animationDelay: `${index * 300}ms` }}>
          {identity.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[18px] font-extrabold text-zinc-50 leading-tight truncate">{r.name}</h3>
          <p className="text-[13px] text-zinc-400 truncate">{r.subtitle || identity.typeLabel}</p>
        </div>
        {isNext ? (
          <span className="text-[10.5px] font-black tracking-[0.14em] px-2.5 py-1 rounded-full accent-bg forge-next-badge flex-shrink-0">UP NEXT</span>
        ) : (
          <span className="text-[11.5px] font-semibold text-zinc-400 bg-[#1C1C21] px-2.5 py-1 rounded-full flex-shrink-0">{identity.typeLabel}</span>
        )}
      </div>

      {/* Flip area */}
      <button onClick={flip} className="relative w-full text-left forge-flip" aria-label={flipped ? 'Show day overview' : 'Show the lifts in this day'}>
        <div className={`forge-flip-inner ${flipped ? 'is-flipped' : ''}`}>
          {/* FRONT */}
          <div className="forge-flip-face flex items-center gap-3 min-h-[132px]">
            <MiniBody muscles={identity.muscles} color={color} className="w-[118px] flex-shrink-0" />
            <div className="flex-1 min-w-0 space-y-1.5">
              <p className="text-[13.5px] text-zinc-200 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-zinc-400" /> ~{identity.estMin} min
              </p>
              <p className="text-[13.5px] text-zinc-200 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-zinc-400" /> {identity.totalSets} sets · {r.exercises.length} lifts
              </p>
              <p className="text-[13.5px] text-zinc-200 flex items-center gap-1.5">
                <CalendarCheck className="w-3.5 h-3.5 text-zinc-400" />
                {lastDate ? `Last ${new Date(lastDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : 'Not done yet'}
              </p>
              {/* Mastery */}
              <div className="pt-1">
                <div className="flex items-baseline justify-between text-[12px] font-bold">
                  <span style={{ color }}>Lv {m.level} · {m.name}</span>
                  <span className="text-zinc-500 font-semibold tabular-nums">{sessions}×</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1C1C21] overflow-hidden mt-1">
                  <div className="h-full rounded-full forge-xp-fill" style={{ width: `${Math.max(4, m.progress * 100)}%`, background: color, animationDelay: `${200 + index * 70}ms` }} />
                </div>
                <p className="text-[11px] text-zinc-500 mt-1">{m.next ? `${m.toNext} more to ${m.next.name}` : 'Max level. Legendary.'}</p>
              </div>
            </div>
          </div>
          {/* BACK */}
          <div className="forge-flip-face forge-flip-back">
            <div className="h-full overflow-y-auto pr-1 space-y-1">
              {r.exercises.length === 0 && <p className="text-[13px] text-zinc-400">No lifts yet. Tap Edit to add some.</p>}
              {r.exercises.map((ex, i) => {
                const ss = ssLayout[i];
                return (
                <div key={`${ex.id}-${i}`} className="relative flex items-center justify-between gap-2 text-[13.5px]">
                  {ss && !ss.last && <span className="absolute left-[9px] top-[18px] h-[10px] w-[2px] rounded-full" style={{ background: ss.color }} aria-hidden="true" />}
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-5 rounded-md font-black flex items-center justify-center flex-shrink-0 ${ss ? 'px-1 min-w-[20px] text-[10px]' : 'w-5 text-[11px]'}`}
                      style={{ background: ss ? ss.color : color, color: '#fff' }}
                    >
                      {ss ? ss.label : i + 1}
                    </span>
                    <span className="truncate text-zinc-200">{getExerciseMeta(ex.id).name}</span>
                  </span>
                  <span className="text-zinc-400 font-mono text-[12px] flex-shrink-0">
                    {ex.targetSets}×{ex.targetReps}
                  </span>
                </div>
                );
              })}
              {(r.warmup.length > 0 || r.cooldown.length > 0) && (
                <p className="text-[12px] text-zinc-500 pt-1">
                  + {r.warmup.length} warm-up · {r.cooldown.length} cool-down
                </p>
              )}
            </div>
          </div>
        </div>
        <span className="absolute -bottom-1 right-0 text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
          <RotateCw className="w-3 h-3" /> {flipped ? 'Overview' : 'Lifts'}
        </span>
      </button>

      {/* Actions */}
      <div className="relative grid grid-cols-[1fr_1.4fr] gap-2.5">
        <button
          onClick={() => onEdit(r.id)}
          className="min-h-[46px] rounded-2xl bg-[#1C1C21] text-zinc-200 text-sm font-semibold flex items-center justify-center gap-1.5 forge-tap"
        >
          <Pencil className="w-4 h-4" /> Edit
        </button>
        <button
          onClick={() => onStart(r)}
          className="min-h-[46px] rounded-2xl text-sm font-bold flex items-center justify-center gap-1.5 forge-tap forge-shine forge-day-start"
        >
          <Play className="w-4 h-4 fill-current" /> Start
        </button>
      </div>
    </div>
  );
}
