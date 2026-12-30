// ============================================================================
// COIN FX: little pixel Plates that fly from where you earned or spent them
// to your balance. Shared by the Club tab, its quests and the Customize sheet.
// ============================================================================
import { PLATE_SVG } from './plateIcon.js';

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// (toEnd: they land where a bar has filled up to, not where it starts. middle: in the middle of it)
export function flyCoins(from, to, { n = 7, onLand, onEach, reverse = false, toEnd = false, middle = false } = {}) {
  const a = from?.getBoundingClientRect?.();
  const b = to?.getBoundingClientRect?.();
  if (!a || !b || !a.width || (!b.width && !toEnd) || reduced() || typeof document === 'undefined' || !document.body.animate) {
    onLand?.();
    return;
  }
  const [p, q] = reverse ? [b, a] : [a, b];
  const layer = document.createElement('div');
  layer.className = 'vexel-coin-layer';
  document.body.append(layer);
  let landed = 0;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'vexel-coin';
    c.innerHTML = PLATE_SVG;
    layer.append(c);
    const sx = p.left + p.width / 2 + (Math.random() - 0.5) * Math.min(80, p.width * 0.6);
    const sy = p.top + p.height / 2 + (Math.random() - 0.5) * 8;
    const ex = toEnd ? q.right : q.left + (middle ? q.width / 2 : Math.min(16, q.width / 2));
    const ey = q.top + q.height / 2;
    const up = Math.min(sy, ey) - 50 - Math.random() * 70;
    const mx = (sx + ex) / 2 + (Math.random() - 0.5) * 110;
    const anim = c.animate(
      [
        { transform: `translate(${sx}px, ${sy}px) scale(0.3) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${sx + (Math.random() - 0.5) * 70}px, ${sy - 26 - Math.random() * 36}px) scale(1.15) rotate(${(Math.random() - 0.5) * 60}deg)`, opacity: 1, offset: 0.24 },
        { transform: `translate(${mx}px, ${up}px) scale(1) rotate(${(Math.random() - 0.5) * 180}deg)`, opacity: 1, offset: 0.62 },
        { transform: `translate(${ex}px, ${ey}px) scale(0.55) rotate(0deg)`, opacity: 0.85 },
      ],
      { duration: 760 + i * 60, delay: i * 55, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both' }
    );
    anim.onfinish = () => {
      c.remove();
      onEach?.(i);
      if (++landed === n) {
        layer.remove();
        onLand?.();
      }
    };
  }
}

// where your Plates are, from wherever you are: the balance in the Club, the Club's button on every other tab
function wallet() {
  const pane = document.querySelector('.vexel-pane:not([data-off])');
  const compact = (pane?.querySelector('.vexel-pane-scroll')?.scrollTop || 0) > 74;
  return pane?.querySelector(`[data-plates-pill="${compact ? 'compact' : 'big'}"]`) || document.querySelector('.tb-hits [data-tab="club"]');
}
// Plates you got outside the Club: off to where they're kept. (from: an element, or the box it was in)
export function coinsHome(from, amount, onLand) {
  const to = wallet();
  if (!from || !to) return;
  const box = from.getBoundingClientRect ? from : { getBoundingClientRect: () => from };
  flyCoins(box, to, {
    n: Math.min(12, 4 + Math.round(amount / 12)),
    middle: true,
    onLand: () => {
      if (to.dataset.tab) document.querySelectorAll('.tb-cell[data-cell="club"] .tb-icon').forEach((el) => bump(el));
      else bump(to);
      onLand?.();
    },
  });
}

// a quick squash on whatever the coins landed on
export function bump(el, cls = 'vexel-bump') {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
