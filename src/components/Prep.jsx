// ============================================================================
// WARM-UPS AND COOL-DOWNS IN THE DAY EDITOR: added, moved and changed the same way
// as the lifts, plus circuits.
// ============================================================================
import { useState } from 'react';
import { ArrowLeftRight, ChevronDown, ChevronUp, Plus, Repeat, Sparkles, Trash2, X } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { PRESETS, circuitFrom, isCardio, listSecs, nameOfMove, nameOfPrep, prepSecs, secsText, sideOf } from '../lib/prep.js';
import { HowToButton } from './HowTo.jsx';
import { MuscleTags } from './MuscleTags.jsx';
import { KindIcon, PrepTag, kindName } from './PrepHow.jsx';
import { Sheet } from './Sheet.jsx';
import { Stepper, Toggle } from './ui.jsx';

export { KindIcon, PrepTag, kindName };

// ---------------------------------------------------------------- the day editor
const clock = (v) => secsText(v);
const TIMES = (cardio) => (cardio ? { min: 60, max: 5400, step: 60 } : { min: 5, max: 300, step: 5 });

function Tools({ name, first, last, onMove, onRemove }) {
  return (
    <div className="flex items-center flex-shrink-0">
      <button type="button" onClick={() => onMove(-1)} disabled={first} className="w-9 min-h-[44px] flex items-center justify-center text-zinc-400 disabled:opacity-20 forge-tap" aria-label={`Move ${name} up`}>
        <ChevronUp className="w-5 h-5" />
      </button>
      <button type="button" onClick={() => onMove(1)} disabled={last} className="w-9 min-h-[44px] flex items-center justify-center text-zinc-400 disabled:opacity-20 forge-tap" aria-label={`Move ${name} down`}>
        <ChevronDown className="w-5 h-5" />
      </button>
      <button type="button" onClick={onRemove} className="w-10 min-h-[44px] flex items-center justify-center text-zinc-500 forge-tap" aria-label={`Remove ${name}`}>
        <Trash2 className="w-5 h-5" />
      </button>
    </div>
  );
}

// one move: the same card a lift gets
export function MoveCard({ it, idx, n, meta, color, onPatch, onSwap, onMove, onRemove }) {
  const name = meta?.name || it.name;
  const cardio = isCardio(meta);
  const timed = Boolean(it.secs);
  return (
    <div className="relative rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={onSwap} className="flex items-center gap-2.5 min-w-0 text-left forge-tap" aria-label={`Change ${name}`}>
          <span className="w-8 h-8 rounded-xl font-black flex items-center justify-center flex-shrink-0 text-white text-[14px] forge-num-badge" style={{ background: color }}>
            {idx + 1}
          </span>
          <span className="block font-bold text-[16.5px] leading-[1.2] line-clamp-2">{name}</span>
        </button>
        <Tools name={name} first={!idx} last={idx === n - 1} onMove={onMove} onRemove={onRemove} />
      </div>
      {meta ? (
        <MuscleTags ex={meta} after={<span className="mus-gear ml-auto">{meta.prep ? kindName(meta.prep.kind) : meta.equipment}</span>} />
      ) : (
        <button type="button" onClick={onSwap} className="chip forge-tap">
          <ArrowLeftRight className="w-3.5 h-3.5" /> Pick it from the collection
        </button>
      )}
      {cardio ? (
        <div className="space-y-1">
          <span className="text-[12.5px] text-zinc-400 font-semibold">How long</span>
          <Stepper value={Number(it.secs) || 300} {...TIMES(true)} label="minutes" format={clock} onChange={(v) => onPatch({ secs: v, reps: undefined, sets: 1 })} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <span className="flex items-center h-[19px] text-[12.5px] text-zinc-400 font-semibold">Sets</span>
            <Stepper value={Number(it.sets) || 1} min={1} max={10} label="sets" onChange={(v) => onPatch({ sets: v })} />
          </div>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                onPatch(timed ? { secs: undefined, reps: '10' } : { secs: 30, reps: undefined });
              }}
              className="flex items-center gap-1 h-[19px] text-[12.5px] text-zinc-400 font-semibold"
              aria-label={timed ? 'Count reps instead' : 'Go by time instead'}
            >
              {timed ? 'Time' : 'Reps'} <ArrowLeftRight className="w-3 h-3" />
            </button>
            {timed ? (
              <Stepper value={Number(it.secs) || 30} {...TIMES(false)} label="time" format={clock} onChange={(v) => onPatch({ secs: v })} />
            ) : (
              <Stepper value={parseInt(it.reps, 10) || 10} min={1} max={100} label="reps" onChange={(v) => onPatch({ reps: String(v) })} />
            )}
          </div>
        </div>
      )}
      <div className="flex items-center gap-3 min-h-[34px]">
        {!cardio && (
          <label className="flex items-center gap-2 text-[13px] font-semibold text-zinc-300">
            <Toggle on={Boolean(it.sides)} label="Each side" onChange={(on) => onPatch({ sides: on || undefined })} />
            Each side
          </label>
        )}
        {it.note && <span className="text-[13px] text-zinc-400 truncate">{it.note}</span>}
        <span className="ml-auto flex items-center gap-2.5 flex-shrink-0">
          <span className="text-[11.5px] text-zinc-500 tabular-nums">~{Math.max(1, Math.round((prepSecs(it) + 12) / 60))} min</span>
          {meta && <HowToButton meta={meta} kind="dot" />}
        </span>
      </div>
    </div>
  );
}

export function CircuitCard({ it, idx, n, metaOf, color, onPatch, onAddMove, onSwapMove, onMove, onRemove }) {
  const setMoves = (moves) => onPatch({ moves });
  const shift = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= it.moves.length) return;
    triggerHaptic(5);
    const next = [...it.moves];
    [next[i], next[j]] = [next[j], next[i]];
    setMoves(next);
  };
  return (
    <div className="relative rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2.5 min-w-0 flex-1">
          <span className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 text-white" style={{ background: color }}>
            <Repeat className="w-[17px] h-[17px]" strokeWidth={2.6} />
          </span>
          <input value={it.name} maxLength={40} onChange={(e) => onPatch({ name: e.target.value })} aria-label="Circuit name" className="bg-transparent font-bold text-[16.5px] flex-1 min-w-0 outline-none" />
        </span>
        <Tools name={it.name} first={!idx} last={idx === n - 1} onMove={onMove} onRemove={onRemove} />
      </div>
      <ol className="circ">
        {it.moves.map((m, i) => (
          <li key={`${m}-${i}`}>
            <b>{i + 1}</b>
            <button type="button" className="circ-n forge-tap" onClick={() => onSwapMove(i)} aria-label={`Change ${nameOfMove(m, metaOf)}`}>
              {nameOfMove(m, metaOf)}
              {sideOf(it.moves, i) && <small>{sideOf(it.moves, i)}</small>}
            </button>
            <button type="button" onClick={() => shift(i, -1)} disabled={!i} aria-label="Move up">
              <ChevronUp />
            </button>
            <button type="button" onClick={() => shift(i, 1)} disabled={i === it.moves.length - 1} aria-label="Move down">
              <ChevronDown />
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setMoves(it.moves.filter((_, j) => j !== i));
              }}
              aria-label={`Take out ${nameOfMove(m, metaOf)}`}
            >
              <X />
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="circ-add forge-tap" onClick={onAddMove}>
            <Plus /> Add a move
          </button>
        </li>
      </ol>
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Work', 'work', 5, 300, 5, clock],
          ['Rest', 'rest', 0, 300, 5, clock],
          ['Rounds', 'rounds', 1, 10, 1, (v) => v],
        ].map(([t, k, min, max, step, format]) => (
          <div key={k} className="space-y-1">
            <span className="text-[12.5px] text-zinc-400 font-semibold">{t}</span>
            <Stepper value={it[k]} min={min} max={max} step={step} label={t.toLowerCase()} format={format} onChange={(v) => onPatch({ [k]: v })} />
          </div>
        ))}
      </div>
      <p className="text-right text-[11.5px] text-zinc-500 tabular-nums">~{Math.max(1, Math.round(prepSecs(it) / 60))} min</p>
    </div>
  );
}

// circuits to start from
export function CircuitSheet({ at, onPick, onClose }) {
  return (
    <Sheet onClose={onClose} label="Add a circuit" className="max-h-[86dvh] overflow-y-auto overscroll-contain p-5 pt-6 space-y-3">
      {(close) => (
        <>
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-extrabold text-[19px]">Add a circuit</h3>
              <p className="text-[14px] text-zinc-400">One move into the next, on a timer.</p>
            </div>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-2">
            {PRESETS.filter((p) => p.at.includes(at)).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  triggerHaptic([8, 30, 12]);
                  onPick(circuitFrom(p, at));
                  close();
                }}
                className="w-full rounded-2xl bg-[#1C1C21] px-4 py-3.5 text-left forge-tap"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <b className="text-[16px] font-bold">{p.name}</b>
                  <span className="text-[13.5px] font-semibold text-zinc-400 tabular-nums">{Math.round(prepSecs({ circuit: true, ...p }) / 60)} min</span>
                </span>
                <span className="block text-[13.5px] text-zinc-400 leading-snug mt-1">{[...new Set(p.moves)].map((m) => nameOfMove(m)).join(', ')}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                onPick(circuitFrom(null, at), true);
                close();
              }}
              className="w-full min-h-[52px] rounded-2xl border border-dashed border-white/15 text-[15px] font-bold flex items-center justify-center gap-2 forge-tap"
            >
              <Plus className="w-4 h-4 accent-text" /> Make my own
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}

const WORDS = {
  warmup: { add: 'Add a warm-up', none: 'Nothing to warm up with yet', build: 'Build my warm-up', again: 'warm-up' },
  cooldown: { add: 'Add a cool-down', none: 'Nothing to cool down with yet', build: 'Build my cool-down', again: 'cool-down' },
};
// a day's warm-up or cool-down, start to finish
export function PrepList({ at, list, metaOf, color, leaving, onChange, onPick, onRemove, onSuggest, dayName }) {
  const [circuits, setCircuits] = useState(false);
  const w = WORDS[at];
  const patch = (i, p) => {
    const next = { ...list[i], ...p };
    Object.keys(next).forEach((k) => next[k] === undefined && delete next[k]);
    onChange(list.map((x, j) => (j === i ? next : x)));
  };
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    triggerHaptic(6);
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-3 forge-fade">
      {list.length > 0 && (
        <p className="text-[14px] font-semibold text-zinc-400 px-1">
          About {Math.max(1, Math.round(listSecs(list) / 60))} min, and it counts on your muscle map.
        </p>
      )}
      {list.map((it, i) => (
        <div key={it.id} className={leaving === `${at}:${it.id}` ? 'forge-collapse-out' : ''}>
          {it.circuit ? (
            <CircuitCard
              it={it} idx={i} n={list.length} metaOf={metaOf} color={color}
              onPatch={(p) => patch(i, p)} onMove={(d) => move(i, d)} onRemove={() => onRemove(i, it.id, it.name)}
              onAddMove={() => onPick({ circuit: i })} onSwapMove={(m) => onPick({ circuit: i, move: m })}
            />
          ) : (
            <MoveCard
              it={it} idx={i} n={list.length} meta={it.ex ? metaOf(it.ex) : null} color={color}
              onPatch={(p) => patch(i, p)} onMove={(d) => move(i, d)} onRemove={() => onRemove(i, it.id, nameOfPrep(it, metaOf))}
              onSwap={() => onPick({ swap: i })}
            />
          )}
        </div>
      ))}
      {!list.length && (
        <div className="prep-empty">
          <p>{w.none}.</p>
          <button type="button" onClick={onSuggest} className="press w-full min-h-[52px] text-[16px] font-extrabold flex items-center justify-center gap-2">
            <Sparkles className="w-[18px] h-[18px]" /> {w.build}
          </button>
          <small>Picked to go with {dayName ? <b>{dayName}</b> : 'your day'}. Change anything you like.</small>
        </div>
      )}
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            onPick({});
          }}
          className="min-h-[56px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300 flex items-center justify-center gap-2 forge-tap forge-add-btn"
        >
          <Plus className="w-5 h-5 accent-text forge-add-plus" /> {w.add}
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            setCircuits(true);
          }}
          className="min-h-[56px] px-5 rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300 flex items-center justify-center gap-2 forge-tap"
        >
          <Repeat className="w-4 h-4 accent-text" /> Circuit
        </button>
      </div>
      {circuits && (
        <CircuitSheet
          at={at}
          onClose={() => setCircuits(false)}
          onPick={(c, own) => {
            onChange([...list, c]);
            if (own) setTimeout(() => onPick({ circuit: list.length }), 320);
          }}
        />
      )}
    </div>
  );
}
