// ============================================================================
// SWAP SHEET: bench taken? Pick a stand-in that trains the same thing.
// Same-movement lifts first, then same-muscle ones; lifts you've done before
// float up and show your last set so you know what to load.
// ============================================================================
import { useMemo, useState } from 'react';
import { X, ArrowLeftRight, Search, Sparkles } from 'lucide-react';
import { Sheet } from './Sheet.jsx';
import { triggerHaptic } from '../lib/feedback.js';
import { normalizeMuscle } from '../lib/muscles.js';

export const swapAlternatives = (current, allExercises, lastMap) => {
  const muscle = normalizeMuscle(current.muscle);
  const out = [];
  allExercises.forEach((e) => {
    if (e.id === current.id) return;
    const samePattern = Boolean(current.pattern && e.pattern === current.pattern);
    const sameMuscle = normalizeMuscle(e.muscle) === muscle;
    if (!samePattern && !sameMuscle) return;
    const last = lastMap[e.id];
    let score = (samePattern ? 50 : 0) + (sameMuscle ? 20 : 0) + (last ? 25 : 0);
    if (e.equipment !== current.equipment) score += 6; // the usual reason to swap
    if (current.compound && e.compound) score += 8;
    out.push({ ex: e, samePattern, last, score });
  });
  return out.sort((a, b) => b.score - a.score || a.ex.name.localeCompare(b.ex.name));
};

export function SwapSheet({ current, allExercises, lastExerciseMap, onClose, onPick, onSearchAll }) {
  const [equip, setEquip] = useState('Any');
  const alts = useMemo(() => swapAlternatives(current, allExercises, lastExerciseMap), [current, allExercises, lastExerciseMap]);
  const equipments = useMemo(() => ['Any', ...new Set(alts.map((a) => a.ex.equipment))], [alts]);
  const shown = alts.filter((a) => equip === 'Any' || a.ex.equipment === equip);
  const same = shown.filter((a) => a.samePattern);
  const other = shown.filter((a) => !a.samePattern).slice(0, 14);

  const row = (a, i) => {
    const lastSet = a.last?.sets?.[0];
    return (
      <button
        key={a.ex.id}
        onClick={() => {
          triggerHaptic([8, 30, 12]);
          onPick(a.ex);
        }}
        className="w-full min-h-[58px] px-3.5 py-2.5 rounded-2xl bg-[#1C1C21] text-left flex items-center gap-3 forge-tap forge-list-in"
        style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-[15px] text-zinc-100 truncate">{a.ex.name}</span>
          <span className="block text-[12.5px] text-zinc-400">{a.ex.equipment}{a.samePattern ? ' · same movement' : ''}</span>
        </span>
        {lastSet ? (
          <span className="text-right flex-shrink-0">
            <span className="block text-[13px] font-bold text-zinc-100 tabular-nums">{lastSet.weight || 0}×{lastSet.reps || 0}</span>
            <span className="block text-[11px] text-zinc-500">last time</span>
          </span>
        ) : (
          <span className="text-[11px] font-bold px-2 py-1 rounded-full accent-muted-bg flex-shrink-0">NEW</span>
        )}
      </button>
    );
  };

  return (
    <Sheet onClose={onClose} label={`Swap ${current.name}`} className="max-h-[86dvh] flex flex-col pt-6 px-5 gap-3">
      {(close) => (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-extrabold text-lg flex items-center gap-2">
                <ArrowLeftRight className="w-5 h-5 accent-text forge-swap-icon" /> Swap it out
              </h3>
              <p className="text-[13px] text-zinc-400 truncate">
                Instead of <span className="text-zinc-200 font-semibold">{current.name}</span>
              </p>
            </div>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>

          {equipments.length > 2 && (
            <div className="flex gap-1.5 overflow-x-auto -mx-5 px-5 no-scrollbar flex-shrink-0" data-no-sheet-drag>
              {equipments.map((e) => (
                <button
                  key={e}
                  onClick={() => {
                    triggerHaptic(5);
                    setEquip(e);
                  }}
                  className={`flex-shrink-0 min-h-[34px] px-3 rounded-full text-[12.5px] font-semibold forge-tap ${equip === e ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-300'}`}
                >
                  {e}
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-1.5 -mx-1 px-1 overscroll-contain">
            {same.length > 0 && (
              <p className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-500 px-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Same movement
              </p>
            )}
            {same.map(row)}
            {other.length > 0 && (
              <p className="text-[11.5px] font-bold uppercase tracking-wider text-zinc-500 px-1 pt-2">Also hits {normalizeMuscle(current.muscle)}</p>
            )}
            {other.map((a, i) => row(a, i + same.length))}
            {shown.length === 0 && <p className="text-[14px] text-zinc-400 text-center py-4">No matches with that equipment.</p>}
          </div>

          <button
            onClick={onSearchAll}
            className="w-full min-h-[48px] rounded-2xl bg-[#1C1C21] text-[14px] font-semibold text-zinc-200 flex items-center justify-center gap-2 forge-tap flex-shrink-0"
          >
            <Search className="w-4 h-4" /> Search every lift
          </button>
          <p className="text-[11.5px] text-zinc-500 text-center -mt-1">Sets you already finished stay logged under {current.name}.</p>
        </>
      )}
    </Sheet>
  );
}
