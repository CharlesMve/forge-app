// ============================================================================
// THE BODY: the figure on the muscle map, front and back. The shapes come from
// lib/bodyMap.gen.js (the right half: the left is the same thing turned over).
//
//   Figure    one side, lit however you like, every muscle can be tapped
//   MiniBody  both sides, small and still: which muscles a day hits
// ============================================================================
import { memo, useId } from 'react';
import { BODY } from '../lib/bodyMap.gen.js';

const flip = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${-x} ${y}`);
const side = (b) => ({
  skin: [...b.skin.flatMap((d) => [d, flip(d)]), b.head],
  groups: b.groups.map((g) => {
    const each = g.parts.flatMap((d) => [d, flip(d)]);
    return { m: g.m, y: g.y, each, all: each.join('') };
  }),
});
const SIDES = { front: side(BODY.front), back: side(BODY.back) };
export const BODY_H = 392;

const Skin = memo(function Skin({ view }) {
  return <g className="body-skin">{SIDES[view].skin.map((d, i) => <path key={i} d={d} />)}</g>;
});

// light(m) says how a muscle is lit: { fill, opacity }. `delay(y)` staggers it from head to toe
export function Figure({ view, light, delay, selected, onSelect, sweep, label, className = '' }) {
  const id = `body${useId().replace(/:/g, '')}`;
  const s = SIDES[view];
  return (
    <svg viewBox={`-86 0 172 ${BODY_H}`} className={`body-fig ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" className="body-hi" />
          <stop offset="1" className="body-lo" />
        </linearGradient>
      </defs>
      <Skin view={view} />
      {s.groups.map((g) => {
        const { fill, opacity } = light(g.m);
        const on = selected === g.m;
        return (
          <g
            key={g.m}
            className={`body-group ${on ? 'on' : ''} ${selected && !on ? 'off' : ''}`}
            onClick={
              onSelect
                ? (e) => {
                    e.stopPropagation();
                    onSelect(g.m);
                  }
                : undefined
            }
          >
            <path d={g.all} className="body-muscle" />
            <path d={g.all} className="body-lit" style={{ fill, fillOpacity: opacity, transitionDelay: delay ? `${delay(g.y / BODY_H)}ms` : undefined }} />
            {g.each.map((d, i) => <path key={i} d={d} fill={`url(#${id})`} className="body-shade" />)}
          </g>
        );
      })}
      {/* a light that runs down it, from head to toe (a new `sweep` runs it again) */}
      {sweep !== undefined && (
        <>
          <clipPath id={`${id}c`}>{s.skin.map((d, i) => <path key={i} d={d} />)}</clipPath>
          <linearGradient id={`${id}s`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0" />
            <stop offset="0.8" stopColor="var(--accent)" stopOpacity="0.6" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.95" />
          </linearGradient>
          <g clipPath={`url(#${id}c)`} pointerEvents="none">
            <rect key={sweep} className="body-sweep" x="-90" y="-100" width="180" height="96" fill={`url(#${id}s)`} />
          </g>
        </>
      )}
    </svg>
  );
}

export const MiniBody = memo(function MiniBody({ muscles = {}, color = 'var(--accent)', className = '' }) {
  const max = Math.max(1, ...Object.values(muscles));
  const half = (view) => (
    <>
      <Skin view={view} />
      {SIDES[view].groups.map((g) => {
        const v = muscles[g.m] || 0;
        return (
          <g key={g.m}>
            <path d={g.all} className="body-muscle" />
            <path d={g.all} className="body-lit" style={{ fill: color, fillOpacity: v ? 0.35 + 0.65 * (v / max) : 0 }} />
          </g>
        );
      })}
    </>
  );
  return (
    <svg viewBox={`-86 0 352 ${BODY_H}`} className={`body-fig ${className}`} aria-hidden="true">
      <g>{half('front')}</g>
      <g transform="translate(180 0)">{half('back')}</g>
    </svg>
  );
});
