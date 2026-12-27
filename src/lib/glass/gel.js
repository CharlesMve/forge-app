// ============================================================================
// Glass under a finger. Press a pill and it swells and lights up where you touch it;
// slide your finger and it leans after you like something soft; let go and it springs
// back. One set of listeners for all of it, and nothing runs while nothing's touched.
// ============================================================================
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const live = new Map(); // element -> its spring
let raf = 0;
let last = 0;
let held = null;

const SPRING = 420;
const DAMP = 24;

function step(now) {
  raf = 0;
  const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
  last = now;
  for (const [el, g] of live) {
    const n = Math.max(1, Math.round(dt / 0.004));
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      for (const k of ['s', 'x', 'y', 'l']) {
        const a = g[k];
        a.v += (SPRING * (a.to - a.p) - (k === 'l' ? 40 : DAMP) * a.v) * h;
        a.p += a.v * h;
      }
    }
    const still = ['s', 'x', 'y', 'l'].every((k) => Math.abs(g[k].to - g[k].p) < 0.002 && Math.abs(g[k].v) < 0.02);
    if ((still && g !== held) || !el.isConnected) {
      live.delete(el);
      el.style.transform = '';
      el.style.removeProperty('--gl');
      el.classList.remove('gel');
      continue;
    }
    // it grows by the same few pixels whatever its size, and stretches the way it's pulled
    const { w, h } = g;
    const pull = Math.hypot(g.x.p, g.y.p) / 60;
    const ax = Math.abs(g.x.p) > Math.abs(g.y.p) ? pull : -pull * 0.6;
    const sx = 1 + (g.grow / w) * g.s.p + ax * (h / w) * 1.2;
    const sy = 1 + (g.grow / h) * g.s.p - ax * 0.7;
    el.style.transform = `translate3d(${g.x.p.toFixed(2)}px,${g.y.p.toFixed(2)}px,0) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
    el.style.setProperty('--gl', Math.max(0, g.l.p).toFixed(3));
  }
  if (live.size) raf = requestAnimationFrame(step);
}
function kick() {
  if (raf) return;
  last = performance.now();
  raf = requestAnimationFrame(step);
}

const soft = (v, max) => Math.sign(v) * max * (1 - Math.exp(-Math.abs(v) / (max * 3.2)));

function down(target, x, y) {
  const el = target?.closest?.('.glass[data-gel], .glass.forge-tap');
  if (!el || calm()) return;
  const r = el.getBoundingClientRect();
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const g = live.get(el) || { s: { p: 0, v: 0 }, x: { p: 0, v: 0 }, y: { p: 0, v: 0 }, l: { p: 0, v: 0 } };
  Object.assign(g, { el, w, h, x0: x, y0: y, box: r, grow: Math.min(8, h * 0.17) });
  g.s.to = 1;
  g.l.to = 1;
  g.x.to = 0;
  g.y.to = 0;
  el.style.setProperty('--gx', `${(x - r.left).toFixed(1)}px`);
  el.style.setProperty('--gy', `${(y - r.top).toFixed(1)}px`);
  el.classList.add('gel');
  live.set(el, g);
  held = g;
  kick();
}
function move(x, y) {
  if (!held) return;
  const dx = x - held.x0;
  const dy = y - held.y0;
  held.x.to = soft(dx, 8);
  held.y.to = soft(dy, 7);
  held.el.style.setProperty('--gx', `${(x - held.box.left).toFixed(1)}px`);
  held.el.style.setProperty('--gy', `${(y - held.box.top).toFixed(1)}px`);
  kick();
}
function up() {
  if (!held) return;
  // (a quick tap still gets its swell: it's thrown up a little before it falls back)
  if (held.s.p < 0.5) held.s.v = Math.max(held.s.v, 13);
  if (held.l.p < 0.5) held.l.v = Math.max(held.l.v, 12);
  held.s.to = 0;
  held.l.to = 0;
  held.x.to = 0;
  held.y.to = 0;
  held = null;
  kick();
}

let on = false;
export function startGel() {
  if (on || typeof document === 'undefined') return;
  on = true;
  const o = { passive: true, capture: true };
  document.addEventListener('touchstart', (e) => (e.touches.length === 1 ? down(e.target, e.touches[0].clientX, e.touches[0].clientY) : up()), o);
  document.addEventListener('touchmove', (e) => held && move(e.touches[0].clientX, e.touches[0].clientY), o);
  document.addEventListener('touchend', up, o);
  document.addEventListener('touchcancel', up, o);
  let touch = 0;
  document.addEventListener('touchstart', () => (touch = performance.now()), o);
  document.addEventListener('mousedown', (e) => performance.now() - touch > 900 && !e.button && down(e.target, e.clientX, e.clientY), o);
  document.addEventListener('mousemove', (e) => held && move(e.clientX, e.clientY), o);
  document.addEventListener('mouseup', up, o);
  window.addEventListener('blur', up);
}
