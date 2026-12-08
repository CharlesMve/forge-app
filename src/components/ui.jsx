// ============================================================================
// SMALL SHARED CONTROLS: sliding segmented picker, springy switch, stepper
// ============================================================================
import { Minus, Plus } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';

export function Segmented({ options, value, onChange, className = '', size = 'md' }) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const h = size === 'sm' ? 'min-h-[36px] text-[13px]' : 'min-h-[42px] text-sm';
  return (
    <div className={`relative grid p-1 rounded-2xl bg-[#1C1C21] ${className}`} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        className="absolute top-1 bottom-1 left-1 rounded-xl accent-bg forge-seg-pill shadow-sm"
        style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${idx * 100}%)` }}
        aria-hidden="true"
      />
      {options.map((o) => {
        const Icon = o.icon;
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => {
              if (on) return;
              triggerHaptic(6);
              onChange(o.value);
            }}
            className={`relative z-[1] ${h} rounded-xl font-bold flex items-center justify-center gap-1.5 transition-colors duration-200 ${on ? 'forge-seg-on' : 'text-zinc-400'}`}
            aria-pressed={on}
          >
            {Icon && <Icon className={`w-4 h-4 ${on ? 'forge-seg-icon' : ''}`} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({ on, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => {
        triggerHaptic(8);
        onChange(!on);
      }}
      className={`relative w-[52px] h-[32px] rounded-full flex-shrink-0 transition-colors duration-300 ${on ? 'accent-bg' : 'bg-zinc-700'}`}
    >
      <span
        className="absolute top-[3px] left-[3px] w-[26px] h-[26px] rounded-full bg-white shadow-md forge-toggle-knob"
        style={{ transform: `translateX(${on ? 20 : 0}px)` }}
      />
    </button>
  );
}

export function Stepper({ value, onChange, min = 1, max = 99, step = 1, format = (v) => v, label }) {
  const set = (v) => {
    const n = Math.max(min, Math.min(max, v));
    if (n === value) {
      triggerHaptic([6, 30, 6]);
      return;
    }
    triggerHaptic(5);
    onChange(n);
  };
  return (
    <div className="flex items-center rounded-xl bg-[#1C1C21] h-[46px]" aria-label={label}>
      <button type="button" onClick={() => set(value - step)} className="w-10 h-full flex items-center justify-center text-zinc-400 forge-tap" aria-label={`Lower ${label || ''}`}>
        <Minus className="w-4 h-4" />
      </button>
      <span key={value} className="flex-1 text-center text-base font-bold tabular-nums forge-num-bump">
        {format(value)}
      </span>
      <button type="button" onClick={() => set(value + step)} className="w-10 h-full flex items-center justify-center text-zinc-400 forge-tap" aria-label={`Raise ${label || ''}`}>
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
}
