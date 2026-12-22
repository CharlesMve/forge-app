// ============================================================================
// A LIFT, mid-workout. Closed, it's one line: name, sets, today's target. Open
// (the one you're on), Marcus is in it with his number and the sets to tap.
// ============================================================================
import { memo, useMemo } from 'react';
import { Check, MoreHorizontal, Plus, TrendingUp } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { targetText, targetTrend, EFFORTS } from '../../lib/coach.js';
import { onTarget, say } from '../../lib/coachLines.js';
import { setText } from '../../lib/records.js';
import { isTimed, measureOf } from '../../lib/exerciseData.js';
import { CoachSays } from '../Marcus.jsx';
import { Haptic } from '../Haptic.jsx';
import { SetOpen, SetRow, targetSetFor } from './SetEditor.jsx';

function Ring({ done, total }) {
  const C = 2 * Math.PI * 20;
  return (
    <svg className="ws-ring" viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r="20" strokeDasharray={C} strokeDashoffset={C * (1 - done / Math.max(1, total))} />
    </svg>
  );
}

export const LiftCard = memo(function LiftCard({
  ex, meta, index, open, unit, barWeight, sound, seed, ss, nextSS, note, react, fx, focusId, glow, swapped, prev,
  quiet = false, onOpen, onFocusSet, onEditSet, onDoneSet, onUndoSet, onDeleteSet, onTypeSet, onAddSet, onEffort, onMenu, onHistory, onPlates, cardRef,
}) {
  const working = ex.sets.filter((s) => s.type !== 'W');
  const done = working.filter((s) => s.completed).length;
  const over = ex.sets.length > 0 && ex.sets.every((s) => s.completed);
  const timed = isTimed(meta);
  const measure = measureOf(meta);
  const talk = useMemo(() => onTarget(ex.coach, meta, unit, seed), [ex.coach, meta, unit, seed]);
  const active = ex.sets.find((s) => s.id === focusId) || (over ? null : ex.sets.find((s) => !s.completed));
  const summary = over ? working.map((s) => setText(meta, s)).join(', ') : `${working.length} set${working.length === 1 ? '' : 's'} · ${ex.targetReps}${timed ? 's' : ' reps'}`;
  const effort = EFFORTS.find((e) => e.id === ex.effort);
  return (
    <div
      ref={cardRef}
      style={ss ? { '--ss': ss.color } : undefined}
      className={`ws-card ${open ? 'now' : ''} ${over ? 'over' : ''} ${ss ? 'forge-ss-card' : ''} ${glow ? 'forge-ex-complete' : ''} ${swapped ? 'forge-swap-in' : ''}`}
    >
      <div className="ws-head">
        <button type="button" className="flex-1 min-w-0 flex items-center gap-3 text-left" onClick={onOpen} aria-expanded={open}>
          <span className="ws-badge" style={ss ? { background: ss.color, color: '#fff' } : undefined}>
            {over ? <Check className="w-5 h-5 forge-check-pop" strokeWidth={3.2} /> : ss ? ss.label : index + 1}
            {!over && done > 0 && <Ring done={done} total={working.length} />}
          </span>
          <span className="flex-1 min-w-0">
            <span className="ws-name block">{meta.name}</span>
            <span className={`ws-sub block ${over && !open ? 'truncate' : ''}`}>
              {done > 0 && (open || !over) ? `${done} of ${working.length} done` : summary}
              {effort && over ? ` ${effort.emoji}` : ''}
            </span>
          </span>
        </button>
        {open ? (
          <span className="flex gap-1.5">
            <button type="button" className="ws-tool forge-tap" onClick={onHistory} aria-label={`${meta.name} history`}>
              <TrendingUp className="w-[18px] h-[18px]" />
            </button>
            <button type="button" className="ws-tool forge-tap" onClick={onMenu} aria-label="Lift options">
              <MoreHorizontal className="w-[18px] h-[18px]" />
            </button>
          </span>
        ) : (
          !over &&
          ex.coach && (
            <span className={`ws-target ${targetTrend(ex.coach)}`}>
              <i aria-hidden="true" />
              {targetText(meta, ex.coach)}
            </span>
          )
        )}
      </div>

      {open && (
        <div className="ws-body space-y-2">
          {over && !ex.effort ? (
            <CoachSays className="flat" size={74} mood={react?.mood || 'clap'} line={say('liftDone', {}, `${seed}|${ex.id}`)}>
              <div className="ws-feel" role="group" aria-label="How did that feel?">
                {EFFORTS.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic([8, 30, 8]);
                      onEffort(e.id);
                    }}
                  >
                    <span aria-hidden="true">{e.emoji}</span>
                    {e.label}
                    <Haptic />
                  </button>
                ))}
              </div>
            </CoachSays>
          ) : react ? (
            <CoachSays className="flat" size={74} mood={react.mood} line={react.line} />
          ) : (
            talk && (quiet ? (
              <p className="text-[14.5px] font-bold accent-text px-1">{talk.title} · {targetText(meta, ex.coach)}</p>
            ) : <CoachSays className="flat" size={74} mood={{ up: 'grin', twice: 'smug', return: 'wave', new: 'smile', miss: 'chill', light: 'chill' }[talk.kind] || 'smile'} title={`${talk.title} · ${targetText(meta, ex.coach)}`} line={talk.line} why={talk.why} type={done === 0} />)
          )}

          {note && <p className="text-[14px] leading-snug text-zinc-300 bg-[#1C1C21] px-3.5 py-2.5 rounded-2xl">📌 {note}</p>}

          {ex.sets.map((s, i) => {
            const num = ex.sets.slice(0, i + 1).filter((x) => x.type !== 'W').length;
            if (active && s.id === active.id) {
              return (
                <SetOpen
                  key={s.id}
                  ex={ex}
                  meta={meta}
                  set={s}
                  num={num}
                  total={working.length}
                  target={targetSetFor(ex, s)}
                  last={s.type === 'W' ? null : prev?.sets?.[num - 1] || null}
                  unit={unit}
                  barWeight={barWeight}
                  sound={sound}
                  timed={timed}
                  measure={measure}
                  onChange={(p) => onEditSet(i, p)}
                  onDone={(p) => onDoneSet(i, p)}
                  onUndo={() => onUndoSet(i)}
                  onType={() => onTypeSet(i)}
                  onPlates={onPlates}
                />
              );
            }
            return (
              <SetRow
                key={s.id}
                meta={meta}
                set={s}
                num={num}
                unit={unit}
                fx={fx?.[s.id]}
                onOpen={() => onFocusSet(s.id)}
                onDelete={() => onDeleteSet(i)}
                canDelete={ex.sets.length > 1}
              />
            );
          })}

          <div className="flex items-center justify-between pt-0.5">
            <button type="button" onClick={onAddSet} className="min-h-[42px] text-[14px] font-bold text-zinc-300 px-3.5 rounded-[14px] bg-[#1C1C21] flex items-center gap-1.5 forge-tap">
              <Plus className="w-4 h-4" strokeWidth={2.6} /> Set
            </button>
            <span className="text-[13px] font-semibold text-zinc-500">{ss && !ss.last ? `No rest, straight into ${nextSS?.label}` : `${ex.restSec >= 60 ? `${Math.floor(ex.restSec / 60)}:${String(ex.restSec % 60).padStart(2, '0')}` : `${ex.restSec}s`} rest`}</span>
          </div>
        </div>
      )}
    </div>
  );
});
