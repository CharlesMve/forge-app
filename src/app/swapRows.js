// ============================================================================
// THE SAME PAGE, SOMEBODY ELSE'S: every row goes out one side while the same row
// for the other squad comes in from the other, and the next one down goes the
// other way round. (Squad tab, when you switch squads. The side-to-side of
// shuffle.js, but the page makes way for itself.)
//   const s = swapRows(el)      (el is alone in a box it's placed by) a picture of how it is now goes over the top, and what's under it is out of sight
//   s.go()                      once the new one's in place: off they go     s.stop()
// ============================================================================
import { rowsIn } from './shuffle.js';
import { slide, still } from '../lib/slide.js';

const OUT = { ms: 430, ease: 'cubic-bezier(0.55, 0, 0.3, 1)' };
const IN = { ms: 520, ease: 'cubic-bezier(0.22, 0.8, 0.26, 1)' };
const BEAT = 95; // from one row to the next
const AFTER = 110; // and from a row setting off to the one that takes its place

export function swapRows(el) {
  if (!el || still()) return { go: (done) => done?.(), stop: () => {} };
  const old = rowsIn(el);
  old.forEach((r, i) => r.els.forEach((x) => x.setAttribute('data-swap', i)));
  const pic = el.cloneNode(true);
  // (a copy of a canvas comes out blank)
  const from = el.querySelectorAll('canvas');
  pic.querySelectorAll('canvas').forEach((c, i) => {
    try {
      c.getContext('2d').drawImage(from[i], 0, 0);
    } catch {
      // nothing on it
    }
  });
  old.forEach((r) => r.els.forEach((x) => x.removeAttribute('data-swap')));
  pic.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
  Object.assign(pic.style, { position: 'absolute', left: 0, right: 0, top: 0, margin: 0, pointerEvents: 'none', zIndex: 1 });
  pic.classList.add('swap-pic'); // (nothing on it plays again: styles/pager.css)
  pic.setAttribute('aria-hidden', 'true');
  pic.inert = true;
  el.parentNode.appendChild(pic);
  const high = el.offsetHeight;
  el.style.minHeight = `${high}px`; // (so the page doesn't jump up while there's nothing in it)
  el.style.visibility = 'hidden';
  const W = window.innerWidth + 60;
  let timer = 0;
  const stop = () => {
    clearTimeout(timer);
    pic.remove();
    el.style.minHeight = '';
    el.style.visibility = '';
  };
  const go = (done) => {
    el.style.visibility = '';
    const now = rowsIn(el);
    const n = Math.max(old.length, now.length);
    const side = (i) => (i % 2 ? 1 : -1);
    now.forEach((r, i) => r.els.forEach((x) => slide(x, 0, { axis: 'x', from: -side(i) * W, wait: i * BEAT + AFTER, ...IN })));
    pic.querySelectorAll('[data-swap]').forEach((x) => {
      const i = Number(x.getAttribute('data-swap'));
      slide(x, side(i) * W, { axis: 'x', from: 0, wait: i * BEAT, ...OUT });
    });
    timer = setTimeout(() => {
      stop();
      done?.();
    }, Math.max(0, n - 1) * BEAT + AFTER + IN.ms + 40);
  };
  return { go, stop };
}
