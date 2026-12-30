// ============================================================================
// SLIDE: moves a thing up or down (or sideways: axis 'x') from wherever it is
// right now, even if it's in the middle of going somewhere else. Uses
// `translate`, so a tilt or a scale it already has is left alone.
// ============================================================================
const going = new WeakMap(); // el -> what's moving it

export const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// how far off its place it is, in pixels
export const offBy = (el, axis = 'y') => {
  const t = getComputedStyle(el).translate;
  return !t || t === 'none' ? 0 : parseFloat(t.split(' ')[axis === 'x' ? 0 : 1]) || 0;
};

const at = (v, axis) => (axis === 'x' ? `${v}px 0` : `0 ${v}px`);
const put = (el, v, axis) => {
  el.style.translate = v ? at(v, axis) : '';
};

// from: where it starts (left out: where it is). via: stops on the way, [{ y, at: 0..1, ease }]
export function slide(el, to, { from = null, ms = 400, wait = 0, ease = 'ease', via = [], axis = 'y' } = {}) {
  if (!el) return null;
  const a = from === null ? offBy(el, axis) : from;
  going.get(el)?.cancel();
  put(el, to, axis);
  if (!el.animate || still() || (Math.abs(a - to) < 0.5 && !via.length)) return null;
  const anim = el.animate([{ translate: at(a, axis), easing: via[0]?.easeIn || ease }, ...via.map((v) => ({ translate: at(v.y, axis), offset: v.at, easing: v.ease || 'ease-out' })), { translate: at(to, axis) }], { duration: ms, delay: wait, fill: 'backwards' });
  going.set(el, anim);
  anim.onfinish = () => going.get(el) === anim && going.delete(el);
  return anim;
}

// straight there (a finger's on it)
export function hold(el, v, axis = 'y') {
  going.get(el)?.cancel();
  going.delete(el);
  put(el, v, axis);
}
export const letGo = (el) => hold(el, 0);
