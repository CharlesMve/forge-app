// Little pieces a run is made of: numbers you type right on the LED, and the lamp that says it counts
import { useState } from 'react';
import { RUN_MILES, RUN_SECS, runMeets } from '../../lib/rules.js';
import { fromMiles } from '../../lib/runs.js';

// digits on the clock you can tap and change
export function LedNum({ value, onChange, label, max = 999, decimal = false, pad = 0, size = 3, empty = '0', align = 'center' }) {
  const [text, setText] = useState(null);
  const shown = text ?? (value === '' || value === null || value === undefined ? '' : pad ? String(value).padStart(pad, '0') : String(value));
  return (
    <input
      className="led-num"
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="done"
      autoComplete="off"
      aria-label={label}
      placeholder={empty}
      value={shown}
      style={{ width: `${Math.max(size, shown.length) + 0.2}ch`, textAlign: align }}
      onFocus={(e) => {
        setText(shown);
        const el = e.target;
        setTimeout(() => el.select?.(), 0);
      }}
      onChange={(e) => {
        let v = e.target.value.replace(',', '.').replace(decimal ? /[^\d.]/g : /\D/g, '');
        if (decimal) v = v.replace(/^(\d*\.?\d{0,2}).*$/, '$1');
        if (Number(v) > max) return;
        setText(v);
        onChange(v === '' || v === '.' ? '' : Number(v));
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
      onBlur={() => setText(null)}
    />
  );
}

// What's left before a run counts: whichever of the two is closer gets you there
export const runNeeds = (run, du) => {
  if (runMeets(run)) return null;
  const min = Math.max(1, Math.ceil((RUN_SECS - run.secs) / 60));
  const d = fromMiles(RUN_MILES - (run.mi || 0), du);
  const far = d <= 0 ? '' : `${Math.ceil(d * 10) / 10} ${du}`;
  return [`${min} min`, far].filter(Boolean).join(' or ');
};
export function RunLamp({ run, du, ok = 'it counts' }) {
  const needs = runNeeds(run, du);
  const lit = !needs;
  return (
    <p key={lit ? 'ok' : 'no'} className={`ws-need ${lit ? 'ok' : ''}`}>
      <i aria-hidden="true" />
      {lit ? ok : `${needs} to count`}
    </p>
  );
}
