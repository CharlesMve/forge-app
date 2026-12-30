// ============================================================================
// LOOK, A CAMERA: the first workout somebody opens, everything goes dark except
// the camera button. One line on what it's for, and "Got it" is the only thing
// that does anything until it's been tapped. Then never again (clubSeen.cam).
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react';
import { Layer } from '../app/pane.jsx';
import { triggerHaptic } from '../lib/feedback.js';
import { Haptic } from './Haptic.jsx';
import '../styles/camspot.css';

const CAM = 'M4 1h5l1 2h2.2v7H.8V3H3z'; // (the one on the board)
const ROOM = 7; // light round the button

export function CamSpot({ inSquad, onDone }) {
  const [at, setAt] = useState(null); // the button: { x, y, w, h, up } once it's stopped moving
  const [lit, setLit] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [lost, setLost] = useState(false); // no button to point at: never leave somebody stuck behind this
  const ok = useRef(null);
  const gone = useRef(false);

  // the page slides in, so wait for the button to come to rest; and keep up if the screen changes
  useEffect(() => {
    let raf = 0;
    let last = '';
    let still = 0;
    const look = () => {
      const r = document.querySelector('.ws .cam-btn, .ws .cam-got')?.getBoundingClientRect();
      const now = r && r.width ? [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 2) / 2) : null;
      still = now && String(now) === last ? still + 1 : 0;
      last = String(now);
      if (still === 6) setAt({ x: now[0] - ROOM, y: now[1] - ROOM, w: now[2] + ROOM * 2, h: now[3] + ROOM * 2, up: now[1] > window.innerHeight / 2, W: window.innerWidth, H: window.innerHeight });
      if (still < 6) raf = requestAnimationFrame(look);
    };
    const again = () => {
      cancelAnimationFrame(raf);
      last = '';
      still = 0;
      raf = requestAnimationFrame(look);
    };
    again();
    window.addEventListener('resize', again);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', again);
    };
  }, []);
  const found = Boolean(at);
  useEffect(() => {
    if (!found) {
      const t = setTimeout(() => setLost(true), 3000);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setLit(true);
      ok.current?.focus({ preventScroll: true });
    }, 60);
    return () => clearTimeout(t);
  }, [found]);
  // nor with a keyboard
  useEffect(() => {
    const key = (e) => {
      if (gone.current || lost) return;
      if (e.target === ok.current && (e.key === 'Enter' || e.key === ' ')) return;
      e.preventDefault();
      e.stopPropagation();
      ok.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [lost]);
  const done = useCallback(() => {
    if (gone.current) return;
    gone.current = true;
    triggerHaptic(8);
    setLeaving(true);
    setTimeout(onDone, 300);
  }, [onDone]);

  if (lost) return null;
  // the arrow: out of the words, round to the button
  const mid = at ? at.x + at.w / 2 : 0;
  const edge = at ? (at.up ? at.y - 11 : at.y + at.h + 11) : 0;
  const dir = at?.up ? 1 : -1;
  const from = at ? { x: Math.min(mid - 62, at.W / 2 + 62), y: edge - dir * 58 } : null;
  return (
    <Layer>
      <div className={`cs-spot ${lit ? 'lit' : ''} ${leaving ? 'out' : ''} ${at?.up ? 'up' : ''}`} role="dialog" aria-modal="true" aria-labelledby="cs-spot-t" aria-describedby="cs-spot-b">
        {at && (
          <>
            <i className="cs-hole" style={{ left: at.x, top: at.y, width: at.w, height: at.h }} aria-hidden="true" />
            <i className="cs-ring" style={{ left: at.x, top: at.y, width: at.w, height: at.h }} aria-hidden="true" />
            <svg className="cs-arrow" aria-hidden="true">
              <path pathLength="1" d={`M${from.x} ${from.y} C${from.x + 34} ${from.y + dir * 2} ${mid + 1} ${edge - dir * 40} ${mid} ${edge}`} />
              <path pathLength="1" className="tip" d={`M${mid - 11} ${edge - dir * 13} L${mid} ${edge} L${mid + 10} ${edge - dir * 14}`} />
            </svg>
            <div className="cs-say" style={at.up ? { bottom: at.H - from.y + 8 } : { top: from.y + 8 }}>
              <span className="cs-x" aria-hidden="true">
                <i />
                <i className="gold">
                  <svg viewBox="0 0 13 11">
                    <path d={CAM} fill="currentColor" />
                    <circle cx="6.5" cy="6.3" r="1.9" fill="#120F0C" />
                  </svg>
                </i>
              </span>
              <h2 id="cs-spot-t">Show up, show off</h2>
              <p id="cs-spot-b">Take a picture mid-workout. Prove you weren’t slacking, or flex the gains, the gym fit, whatever you’ve got.{inSquad ? ' Your X turns gold for the squad.' : ''}</p>
              <button ref={ok} type="button" className="press cs-ok" onClick={done}>
                Got it
                <Haptic />
              </button>
            </div>
          </>
        )}
      </div>
    </Layer>
  );
}
