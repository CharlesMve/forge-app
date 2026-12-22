// A box that glides to its content's height when `on` changes (and just follows
// along when the content grows by itself, like a list folding open).
import { useLayoutEffect, useRef } from 'react';

export function AutoHeight({ on, children, className = '', max = null, ms = 380 }) {
  const box = useRef(null);
  const inner = useRef(null);
  const glideUntil = useRef(0);
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    glideUntil.current = performance.now() + ms;
    if (box.current) box.current.scrollTop = 0;
  }, [on, ms]);
  useLayoutEffect(() => {
    const el = box.current;
    const fit = () => {
      const h = inner.current?.offsetHeight || 0;
      const gliding = performance.now() < glideUntil.current;
      el.style.transition = gliding ? `height ${ms}ms var(--spring-soft)` : 'none';
      el.style.height = `${h}px`;
    };
    fit();
    if (typeof ResizeObserver !== 'function') {
      el.style.height = '';
      return undefined;
    }
    const ro = new ResizeObserver(fit);
    ro.observe(inner.current);
    return () => ro.disconnect();
  }, [ms]);
  return (
    <div ref={box} className={`overflow-x-hidden overflow-y-auto overscroll-contain ${className}`} style={max ? { maxHeight: max } : undefined}>
      <div ref={inner}>{children}</div>
    </div>
  );
}
