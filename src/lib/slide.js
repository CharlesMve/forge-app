// ============================================================================
// SLIDE: moves a thing up or down from wherever it is right now, even if it's in
// the middle of going somewhere else. Uses `translate`, so a tilt or a scale it
// already has is left alone.
// ============================================================================
const going = new WeakMap(); // el -> what's moving it

export const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// how far off its place it is, in pixels
export const offBy = (el) => {
  const t = getComputedStyle(el).translate;
  return !t || t === 'none' ? 0 : parseFloat(t.split(' ')[1]) || 0;
};

const put = (el, y) => {
  el.style.translate = y ? `0 ${y}px` : '';
};

// from: where it starts (left out: where it is). via: stops on the way, [{ y, at: 0..1, ease }]
export function slide(el, y, { from = null, ms = 400, wait = 0, ease = 'ease', via = [] } = {}) {
  if (!el) return null;
  const a = from === null ? offBy(el) : from;
  going.get(el)?.cancel();
  put(el, y);
  if (!el.animate || still() || (Math.abs(a - y) < 0.5 && !via.length)) return null;
  const at = (v) => `0 ${v}px`;
  const anim = el.animate([{ translate: at(a), easing: via[0]?.easeIn || ease }, ...via.map((v) => ({ translate: at(v.y), offset: v.at, easing: v.ease || 'ease-out' })), { translate: at(y) }], { duration: ms, delay: wait, fill: 'backwards' });
  going.set(el, anim);
  anim.onfinish = () => going.get(el) === anim && going.delete(el);
  return anim;
}

// straight there (a finger's on it)
export function hold(el, y) {
  going.get(el)?.cancel();
  going.delete(el);
  put(el, y);
}
export const letGo = (el) => hold(el, 0);
