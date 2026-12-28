// ============================================================================
// THE HARDWARE: a trophy for every season, a medal for every week, in pixels.
// The art's in assets/hardware (one trophy for each month, the preseason's, and
// the medal). The month and year are stamped into the bar here.
// ============================================================================
import { memo, useState } from 'react';
import { PRESEASON } from '../lib/hardware.js';
import '../styles/hardware.css';

const FILES = import.meta.glob('../assets/hardware/*.png', { eager: true, query: '?url', import: 'default' });
const art = (name) => FILES[`../assets/hardware/${name}.png`];
export const TROPHY_W = 64;
export const TROPHY_H = 92;
export const MEDAL_W = 34;
export const MEDAL_H = 60;

// 3 × 5 letters, a row at a time
const FONT = {
  A: '.x.x.xxxxx.xx.x', B: 'xx.x.xxx.x.xxx.', C: '.xxx..x..x...xx', D: 'xx.x.xx.xx.xxx.', E: 'xxxx..xx.x..xxx', F: 'xxxx..xx.x..x..', G: '.xxx..x.xx.x.xx', J: '..x..x..xx.x.x.', L: 'x..x..x..x..xxx',
  M: 'x.xxxxxxxx.xx.x', N: 'xx.x.xx.xx.xx.x', O: '.x.x.xx.xx.x.x.', P: 'xx.x.xxx.x..x..', R: 'xx.x.xxx.x.xx.x', S: '.xxx...x...xxx.', T: 'xxx.x..x..x..x.', U: 'x.xx.xx.xx.xxxx', V: 'x.xx.xx.xx.x.x.', Y: 'x.xx.x.x..x..x.',
  0: 'xxxx.xx.xx.xxxx', 1: '.x.xx..x..x.xxx', 2: 'xx...x.x.x..xxx', 3: 'xx...x.x...xxx.', 4: 'x.xx.xxxx..x..x', 5: 'xxxx..xx...xxx.', 6: '.xxx..xxxx.xxxx', 7: 'xxx..x.x..x..x.', 8: 'xxxx.xxxxx.xxxx', 9: 'xxxx.xxxx..xxx.',
};
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const stampOf = (season) => `${season === PRESEASON ? 'PRE' : MONTHS[Number(season.slice(5)) - 1]} ${season.slice(2, 4)}`;
function stamp(text) {
  let d = '';
  let x = TROPHY_W / 2 - Math.floor((text.length * 4 - 1) / 2);
  for (const c of text) {
    [...(FONT[c] || '')].forEach((q, i) => {
      if (q === 'x') d += `M${x + (i % 3)} ${80 + Math.floor(i / 3)}h1v1h-1z`;
    });
    x += 4;
  }
  return d;
}

// How big a pixel of the art is, in points: whole pixels of the phone's screen, or they come out uneven
export const pixel = (want) => {
  const dpr = window.devicePixelRatio || 1;
  return Math.max(1, Math.floor(want * dpr + 0.02)) / dpr;
};
// ...the biggest that fits `n` across `room` points, up to `most`
export const useArtSize = (w, n, room, most = 1.7) => useState(() => pixel(Math.min(most, room() / n / w)))[0];

export const Trophy = memo(function Trophy({ season, px, className = '', glint = null, style }) {
  const src = art(season === PRESEASON ? 'pre' : season.slice(5));
  return (
    <span className={`hw ${className}`} style={{ width: TROPHY_W * px, height: TROPHY_H * px, '--px': `${px}px`, ...style }} aria-hidden="true">
      <img src={src} alt="" draggable={false} />
      <svg viewBox={`0 0 ${TROPHY_W} ${TROPHY_H}`} shapeRendering="crispEdges">
        <path d={stamp(stampOf(season))} fill="#241407" />
      </svg>
      {glint !== null && <i className="hw-glint" style={{ '--cut': `url(${src})`, '--gd': `${glint}ms` }} />}
    </span>
  );
});

export const Medal = memo(function Medal({ px, className = '', glint = null, style }) {
  return (
    <span className={`hw ${className}`} style={{ width: MEDAL_W * px, height: MEDAL_H * px, '--px': `${px}px`, ...style }} aria-hidden="true">
      <img src={art('medal')} alt="" draggable={false} />
      {glint !== null && <i className="hw-glint" style={{ '--cut': `url(${art('medal')})`, '--gd': `${glint}ms` }} />}
    </span>
  );
});
