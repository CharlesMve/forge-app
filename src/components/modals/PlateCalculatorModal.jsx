import { useState, useMemo } from 'react';
import { X } from 'lucide-react';
import { clampNumber, calculatePlates } from '../../lib/utils.js';

export function PlateCalculatorModal({ initialWeight, barWeight, unit, onClose }) {
  const [target, setTarget] = useState(initialWeight);
  const [bar, setBar] = useState(barWeight);
  const { plates, remainder } = useMemo(() => calculatePlates(target, bar, unit), [target, bar, unit]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
        className="w-full max-w-[440px] rounded-[28px] bg-[#131316] border border-white/10 p-6 space-y-4 forge-sheet"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg">Plate Calculator</h3>
          <button onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input
            type="number"
            inputMode="decimal"
            value={target}
            onChange={(e) => setTarget(clampNumber(e.target.value, 0, 2000))}
            className="bg-[#1C1C21] rounded-2xl px-4 py-3 font-bold text-base outline-none"
          />
          <select
            value={bar}
            onChange={(e) => setBar(Number(e.target.value))}
            className="bg-[#1C1C21] rounded-2xl px-3.5 py-3 font-semibold text-base outline-none"
          >
            {unit === 'lbs' ? (
              <>
                <option value={45}>45 lb Bar</option>
                <option value={35}>35 lb Bar</option>
                <option value={25}>25 lb EZ Bar</option>
                <option value={0}>0 lb</option>
              </>
            ) : (
              <>
                <option value={20}>20 kg Bar</option>
                <option value={15}>15 kg Bar</option>
                <option value={0}>0 kg</option>
              </>
            )}
          </select>
        </div>
        <div className="p-4 rounded-2xl bg-[#09090B] flex items-center justify-center min-h-[112px]">
          <div className="flex items-center">
            <div className="w-8 h-3 bg-zinc-500 rounded-l" />
            <div className="w-2.5 h-7 bg-zinc-400 rounded-sm mr-1" />
            {plates.length === 0 ? (
              <span className="text-sm text-zinc-400 px-3">Empty Bar</span>
            ) : (
              <div className="flex items-center gap-1">
                {plates.map((p, i) => (
                  <div key={i} className={`${p.color} ${p.height} w-4 rounded-sm flex items-center justify-center`}>
                    <span className="text-xs font-black text-zinc-950 -rotate-90">{p.weight}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="w-6 h-3 bg-zinc-500 rounded-r ml-1" />
          </div>
        </div>
        <p className="text-center text-sm font-semibold accent-text">
          Per side: {plates.length > 0 ? plates.map((p) => p.weight).join(' + ') + ` ${unit}` : 'Bar only'}
          {remainder > 0 ? ` (${remainder} ${unit} rem)` : ''}
        </p>
      </div>
    </div>
  );
}
