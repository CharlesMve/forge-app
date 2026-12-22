// ============================================================================
// THE SIGN: an old steel board with a neon tube on it, saying what's next. It
// lights the bricks behind it, one letter has a loose connection, and there's a
// chain to switch it off with.
//   lit     what's up next, or a workout that's running
//   dimmed  you've already trained today
//   off     you pulled the chain (this phone remembers)
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { triggerHaptic, playWheelClick } from '../lib/feedback.js';
import { readLocalJSON, writeLocalJSON } from '../lib/storage.js';
import { prefersReducedMotion } from '../hooks/useCountUp.js';
import { usePane } from '../app/pane.jsx';
import { Lamp } from '../app/Wall.jsx';
import { fitSign } from '../lib/neonType.js';

const KEY = 'forge_sign_off';

// The same words twice: the glass, and the light in it. One letter is its own light so it can stutter.
export function Tube({ text, bad = -1, badRef = null, className = '', style }) {
  return (
    <span className={`tube ${className}`} style={style}>
      <span className="tube-glass">{text}</span>
      <span className="tube-light" aria-hidden="true">
        {bad < 0 ? (
          text
        ) : (
          <>
            {text.slice(0, bad)}
            <span ref={badRef}>{text[bad]}</span>
            {text.slice(bad + 1)}
          </>
        )}
      </span>
    </span>
  );
}

function Chain({ on, onPull }) {
  const ref = useRef(null);
  const pull = () => {
    ref.current?.animate?.([{ transform: 'none' }, { transform: 'translateY(11px)', offset: 0.3 }, { transform: 'translateY(-3px)', offset: 0.62 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    setTimeout(onPull, 110);
  };
  return (
    <button type="button" className="sign-chain" role="switch" aria-checked={on} aria-label="Neon sign" onClick={pull}>
      <span ref={ref}>
        <i />
        <b />
      </span>
    </button>
  );
}

export function NeonSign({ eyebrow, name, sub = null, dim = false, sound = false, aside = null, children }) {
  const pane = usePane();
  const [off, setOff] = useState(() => readLocalJSON(KEY, false) === true);
  const on = !off;
  const light = useRef(null); // the tubes
  const lamp = useRef(null); // what they throw on the wall
  const sheen = useRef(null); // and on the board
  const letter = useRef(null);
  const fit = useMemo(() => fitSign(name, Math.min(480, window.innerWidth) - 80), [name]);
  // always the same letter, and never the first: that one's the first you read
  const bad = useMemo(() => {
    const spots = fit.lines.flatMap((l, li) => [...l].map((c, i) => (/\S/.test(c) && li + i > 0 ? [li, i] : null)).filter(Boolean));
    return spots.length ? spots[(name.length * 7 + name.charCodeAt(name.length - 1)) % spots.length] : [-1, -1];
  }, [fit, name]);

  // coming on: two false starts, then it catches
  const struck = useRef(false);
  const strike = () => {
    if (prefersReducedMotion()) return;
    const k = [0, 0.75, 0.08, 0.1, 0.9, 0.2, 0.95, 1].map((opacity, i) => ({ opacity, offset: [0, 0.08, 0.14, 0.34, 0.4, 0.5, 0.62, 1][i] }));
    [...(light.current?.querySelectorAll('.tube-light') || []), lamp.current, sheen.current].forEach((el) => {
      if (!el?.animate) return;
      const full = Number(getComputedStyle(el).opacity) || 1;
      el.animate(k.map((f) => ({ ...f, opacity: f.opacity * full })), { duration: 780 });
    });
  };
  useEffect(() => {
    if (!pane.active || off || struck.current) return undefined;
    struck.current = true;
    const t = setTimeout(strike, 120);
    return () => clearTimeout(t);
  }, [pane.active, off]);

  // It's an old sign: every few seconds something in it stutters. Usually the loose letter,
  // sometimes the whole tube. It keeps going while the rest of the page is resting (useStillness):
  // it's one short blink every five seconds or so.
  useEffect(() => {
    if (!pane.active || off || prefersReducedMotion()) return undefined;
    let t = 0;
    const lights = () => light.current?.querySelectorAll('.sign-name .tube-light') || [];
    const dipWall = (to, ms) => {
      [lamp.current, sheen.current].forEach((el) => {
        if (!el?.animate) return;
        const full = Number(getComputedStyle(el).opacity) || 0;
        el.animate([{ opacity: full }, { opacity: full * to, offset: 0.18 }, { opacity: full * 0.96, offset: 0.34 }, { opacity: full * (to + 0.15), offset: 0.5 }, { opacity: full }], { duration: ms });
      });
    };
    const stutter = () => {
      if (document.visibilityState !== 'visible') return;
      const r = Math.random();
      if (r < 0.62 && letter.current?.animate) {
        // the loose letter: a quick double blink, or it drops out for a beat
        const beat = Math.random() < 0.4;
        letter.current.animate(
          beat
            ? [{ opacity: 1 }, { opacity: 0.1, offset: 0.05 }, { opacity: 0.8, offset: 0.12 }, { opacity: 0.08, offset: 0.18 }, { opacity: 0.08, offset: 0.7 }, { opacity: 0.9, offset: 0.76 }, { opacity: 0.3, offset: 0.84 }, { opacity: 1 }]
            : [{ opacity: 1 }, { opacity: 0.12, offset: 0.12 }, { opacity: 0.9, offset: 0.26 }, { opacity: 0.2, offset: 0.42 }, { opacity: 1, offset: 0.6 }, { opacity: 1 }],
          { duration: beat ? 1100 : 480 }
        );
        dipWall(0.86, 480);
      } else {
        lights().forEach((el) => {
          const full = Number(getComputedStyle(el).opacity) || 1;
          el.animate?.([{ opacity: full }, { opacity: full * 0.35, offset: 0.14 }, { opacity: full, offset: 0.3 }, { opacity: full * 0.55, offset: 0.44 }, { opacity: full }], { duration: 340 });
        });
        dipWall(0.45, 340);
      }
    };
    const next = (first) => {
      t = setTimeout(() => {
        stutter();
        next(false);
      }, first ? 2400 : 2800 + Math.random() * 4400);
    };
    next(true);
    return () => clearTimeout(t);
  }, [pane.active, off, bad]);

  const flip = () => {
    triggerHaptic([8, 30, 10]);
    if (sound) playWheelClick(off);
    writeLocalJSON(KEY, !off);
    setOff(!off);
    if (off) requestAnimationFrame(strike);
  };

  return (
    <section className={`sign ${on ? 'on' : ''} ${dim ? 'dim' : ''}`}>
      <span className="sign-board" aria-hidden="true">
        <i className="bolt tl" />
        <i className="bolt tr" />
        <i className="bolt bl" />
        <i className="bolt br" />
      </span>
      <span ref={sheen} className="sign-sheen" aria-hidden="true" />
      <div className="sign-in">
        <div className="sign-head" ref={light}>
          <Lamp color="var(--accent)" w={700} h={430} power={on ? (dim ? 0.4 : 1) : 0} lampRef={lamp} className="ease" />
          <div className="min-w-0">
            <p className="sign-eyebrow">
              <Tube text={eyebrow} />
            </p>
            <h2 className="sign-name" style={{ fontSize: fit.size, fontWeight: fit.weight }} aria-label={name}>
              {fit.lines.map((l, i) => (
                <Tube key={`${i}-${l}`} text={l} className="line" bad={bad[0] === i ? bad[1] : -1} badRef={letter} />
              ))}
            </h2>
          </div>
        </div>
        {aside}
        {sub && <p className="sign-sub">{sub}</p>}
        {children}
      </div>
      <i className="weep" style={{ left: 11, '--l': '40px' }} aria-hidden="true" />
      <i className="weep" style={{ left: '46%', width: 6, '--l': '22px' }} aria-hidden="true" />
      <Chain on={on} onPull={flip} />
    </section>
  );
}
