import { useState, useMemo } from 'react';
import { X, Minus, Plus } from 'lucide-react';
import { clampNumber, calculatePlates } from '../../lib/utils.js';
import { triggerHaptic } from '../../lib/feedback.js';
import { Sheet } from '../Sheet.jsx';

export function PlateCalculatorModal({ initialWeight, barWeight, unit, onClose }) {
  const [target, setTarget] = useState(initialWeight);
  const [bar, setBar] = useState(barWeight);
  const { plates, remainder } = useMemo(() => calculatePlates(target, bar, unit), [target, bar, unit]);
  const step = unit === 'kg' ? 2.5 : 5;
  const nudge = (d) => {
    triggerHaptic(6);
    setTarget((t) => clampNumber(Math.round(((Number(t) || 0) + d) / (step / 2)) * (step / 2), 0, 2000));
  };

  return (
    <Sheet onClose={onClose} label="Plate calculator" className="p-5 pt-6 space-y-4">
      {(close) => (
        <>
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-lg">Plate Calculator</h3>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={() => nudge(-step)} className="w-12 h-14 rounded-2xl bg-[#1C1C21] flex items-center justify-center forge-tap" aria-label={`Minus ${step}`}>
              <Minus className="w-5 h-5" />
            </button>
            <div className="flex-1 relative">
              <input
                type="number"
                inputMode="decimal"
                value={target}
                onChange={(e) => setTarget(clampNumber(e.target.value, 0, 2000))}
                className="w-full h-14 bg-[#1C1C21] rounded-2xl text-center font-black text-[26px] tabular-nums outline-none"
                aria-label="Target weight"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-zinc-500">{unit}</span>
            </div>
            <button onClick={() => nudge(step)} className="w-12 h-14 rounded-2xl bg-[#1C1C21] flex items-center justify-center forge-tap" aria-label={`Plus ${step}`}>
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <div className="flex gap-1.5 justify-center">
            {(unit === 'kg' ? [20, 15, 0] : [45, 35, 25, 0]).map((b) => (
              <button
                key={b}
                onClick={() => {
                  triggerHaptic(5);
                  setBar(b);
                }}
                className={`min-h-[34px] px-3 rounded-full text-[12.5px] font-bold forge-tap transition-colors ${bar === b ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-300'}`}
              >
                {b ? `${b} ${unit} bar` : 'No bar'}
              </button>
            ))}
          </div>

          <div className="p-4 rounded-2xl bg-[#09090B] flex items-center justify-center min-h-[124px] overflow-hidden forge-plate-stage">
            <div className="flex items-center">
              <div className="w-10 h-3 bg-gradient-to-b from-zinc-300 to-zinc-500 rounded-l" />
              <div className="w-2.5 h-8 bg-zinc-400 rounded-sm mr-1" />
              {plates.length === 0 ? (
                <span className="text-sm text-zinc-400 px-3 forge-pop-in">Empty bar</span>
              ) : (
                <div key={`${target}-${bar}`} className="flex items-center gap-1">
                  {plates.map((p, i) => (
                    <div
                      key={`${p.weight}-${i}`}
                      className={`${p.color} ${p.height} w-[18px] rounded-sm flex items-center justify-center forge-plate-in shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_10px_-4px_rgba(0,0,0,0.5)]`}
                      style={{ animationDelay: `${i * 55}ms` }}
                    >
                      <span className="text-xs font-black text-zinc-950 -rotate-90">{p.weight}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="w-8 h-3 bg-gradient-to-b from-zinc-300 to-zinc-500 rounded-r ml-1" />
            </div>
          </div>
          <p className="text-center text-sm font-semibold accent-text">
            Per side: {plates.length > 0 ? plates.map((p) => p.weight).join(' + ') + ` ${unit}` : 'Bar only'}
            {remainder > 0 ? ` (${remainder} ${unit} rem)` : ''}
          </p>
        </>
      )}
    </Sheet>
  );
}
