// ============================================================================
// WHAT'S ON THE CONTROL PANEL (Settings and the muscle goals): a faceplate with
// its name engraved, a row of colored lamps to pick from, a rocker that stays
// pressed, and the knob for how many days a week. Look: styles/panel.css.
// ============================================================================
import { useRef } from 'react';
import { triggerHaptic } from '../lib/feedback.js';
import '../styles/panel.css';

export function Panel({ title, children, className = '' }) {
  return (
    <section className={`cp ${className}`}>
      <i className="bolt tl" aria-hidden="true" />
      <i className="bolt tr" aria-hidden="true" />
      <i className="bolt bl" aria-hidden="true" />
      <i className="bolt br" aria-hidden="true" />
      <h4 className="cp-name">{title}</h4>
      {children}
    </section>
  );
}

// `items`: [{ id, name, color }] or [{ id, name, cls }] (a class that has the color)
export function Lamps({ items, value, onChange, label }) {
  return (
    <div className="lamps" role="radiogroup" aria-label={label}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button
            key={it.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={it.name}
            className={`lamp ${on ? 'on' : ''}`}
            onClick={() => {
              if (on) return;
              triggerHaptic([8, 30, 8]);
              onChange(it.id);
            }}
          >
            <i aria-hidden="true">
              <b className={it.cls} style={it.color ? { background: it.color } : undefined} />
              <span className={it.cls} style={it.color ? { background: it.color } : undefined} />
            </i>
          </button>
        );
      })}
    </div>
  );
}

export function Rocker({ options, value, onChange, small = false, label }) {
  return (
    <div className={`rocker ${small ? 'small' : ''}`} role="group" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value;
        const Icon = o.icon;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            className={on ? 'on' : ''}
            onClick={() => {
              if (on) return;
              triggerHaptic([10, 20, 6]);
              onChange(o.value);
            }}
          >
            {Icon && <Icon aria-hidden="true" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// Turn the knob, or tap a number
const STEP = 34;
export function Dial({ values, value, onChange, label }) {
  const mid = (values.length - 1) / 2;
  const at = (i) => (i - mid) * STEP;
  const knob = useRef(null);
  const held = useRef(null);
  const set = (v) => {
    if (v === value) return;
    triggerHaptic(9);
    onChange(v);
  };
  const near = (e) => {
    const r = knob.current.parentElement.getBoundingClientRect();
    const deg = (Math.atan2(e.clientX - held.current.x, held.current.y - e.clientY) * 180) / Math.PI;
    if (Math.hypot(e.clientX - held.current.x, e.clientY - held.current.y) < 14 || !r.width) return;
    const i = Math.round(Math.max(-mid, Math.min(mid, (deg - held.current.off) / STEP)) + mid);
    set(values[i]);
  };
  const i = Math.max(0, values.indexOf(value));
  return (
    <div className="dial" role="radiogroup" aria-label={label} data-no-sheet-drag="">
      {values.map((v, k) => (
        <i key={`t${v}`} className="tick" style={{ '--at': `${at(k)}deg` }} aria-hidden="true" />
      ))}
      <span
        ref={knob}
        className="knob"
        style={{ '--turn': `${at(i)}deg` }}
        aria-hidden="true"
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const x = r.left + r.width / 2;
          const y = r.top + r.height / 2;
          // (it turns with your finger from wherever you took hold of it, unless you took it by the pointer)
          const deg = (Math.atan2(e.clientX - x, y - e.clientY) * 180) / Math.PI;
          held.current = { x, y, off: Math.hypot(e.clientX - x, e.clientY - y) < 14 || Math.abs(deg) > 90 ? 0 : deg - at(i) };
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.classList.add('held');
        }}
        onPointerMove={(e) => held.current && near(e)}
        onPointerUp={(e) => {
          held.current = null;
          e.currentTarget.classList.remove('held');
        }}
        onPointerCancel={(e) => {
          held.current = null;
          e.currentTarget.classList.remove('held');
        }}
      />
      {values.map((v, k) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} style={{ '--at': `${at(k)}deg` }} onClick={() => set(v)}>
          {v}
        </button>
      ))}
    </div>
  );
}
