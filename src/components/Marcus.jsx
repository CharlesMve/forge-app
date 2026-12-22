// ============================================================================
// MARCUS, THE COACH. The guy who lives in the Club, drawn from one small sheet
// of pixel frames: he blinks, talks while his words appear, and reacts.
//   <Marcus mood="grin" size={64} />           just him
//   <CoachSays line="..." why="..." mood />    him and a speech bubble (tap him)
// ============================================================================
import { memo, useEffect, useRef, useState } from 'react';
import sheet from '../assets/marcus.png';
import { triggerHaptic } from '../lib/feedback.js';
import { pokeLine } from '../lib/coachLines.js';
import { Haptic } from './Haptic.jsx';

const CELL = 44;
const FRAMES = 20;
const F = { smile: 0, talk: 1, blink: 2, laugh: 3, grin: 4, smug: 5, shock: 6, wink: 7, chill: 8, mean: 9, sleep: 18, breath: 19 };
// moods that move: [frames, ms per frame]
const MOVES = { flex: [[10, 11], 420], cheer: [[12, 13], 210], clap: [[14, 15], 190], wave: [[16, 17], 260] };

export const Marcus = memo(function Marcus({ mood = 'smile', size = 64, talking = false, crop = 'bust', className = '' }) {
  const [frame, setFrame] = useState(F[mood] ?? 0);
  useEffect(() => {
    const move = MOVES[mood];
    let t = 0;
    let n = 0;
    if (talking && !move) {
      const loop = () => {
        n++;
        setFrame(n % 2 ? F.talk : F[mood] ?? 0);
        t = setTimeout(loop, 95 + ((n * 37) % 60));
      };
      loop();
    } else if (move) {
      const loop = () => {
        setFrame(move[0][n % 2]);
        n++;
        // a few beats, then he settles
        t = setTimeout(n < 14 ? loop : () => setFrame(F.grin), move[1]);
      };
      loop();
    } else {
      const rest = F[mood] ?? 0;
      setFrame(rest);
      if (mood === 'sleep') return undefined;
      // he blinks every few seconds
      const blink = () => {
        setFrame(F.blink);
        t = setTimeout(() => {
          setFrame(rest);
          t = setTimeout(blink, 2600 + Math.random() * 3600);
        }, 130);
      };
      t = setTimeout(blink, 1400 + Math.random() * 2400);
    }
    return () => clearTimeout(t);
  }, [mood, talking]);
  // 'face': just the head, for small round spots
  const k = crop === 'face' ? size / 27 : size / CELL;
  const x = crop === 'face' ? 8.5 : 0;
  const y = crop === 'face' ? 0.5 : 0;
  return (
    <span
      aria-hidden="true"
      className={`forge-marcus ${className}`}
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${sheet})`,
        backgroundSize: `${CELL * FRAMES * k}px ${CELL * k}px`,
        backgroundPosition: `${-(frame * CELL + x) * k}px ${-y * k}px`,
      }}
    />
  );
});

// Words that arrive a few letters at a time (the full line is there for screen readers and layout from the start)
export function useTyped(text, on = true) {
  const [n, setN] = useState(on ? 0 : text.length);
  useEffect(() => {
    if (!on || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setN(text.length);
      return undefined;
    }
    setN(0);
    let i = 0;
    const iv = setInterval(() => {
      i += 2;
      setN(i);
      if (i >= text.length) clearInterval(iv);
    }, 26);
    return () => clearInterval(iv);
  }, [text, on]);
  return Math.min(n, text.length);
}
export function Typed({ text, n }) {
  return (
    <>
      <span aria-hidden="true">
        {text.slice(0, n)}
        <span style={{ opacity: 0 }}>{text.slice(n)}</span>
      </span>
      <span className="sr-only">{text}</span>
    </>
  );
}

// Marcus with a bubble. Tap him: the reason behind what he said (or, with nothing to explain, he answers back)
export function CoachSays({ line, title = null, why = null, mood = 'smile', size = 64, type = true, children = null, className = '', tone = '', onTap = null }) {
  const [poke, setPoke] = useState(null); // null | { text, n }
  const pokes = useRef(0);
  const said = poke ? poke.text : line || '';
  useEffect(() => setPoke(null), [line]);
  const n = useTyped(said, type || Boolean(poke));
  const talking = n < said.length;
  return (
    <div className={`coach ${tone} ${className}`}>
      <button
        type="button"
        className="coach-him relative forge-tap"
        aria-label={why ? 'Ask Marcus why' : 'Marcus'}
        onClick={() => {
          triggerHaptic(8);
          onTap?.();
          if (why && (!poke || poke.text !== why)) setPoke({ text: why, kind: 'why' });
          else if (why) setPoke(null);
          else {
            setPoke({ text: pokeLine(pokes.current), kind: 'poke' });
            pokes.current += 1;
          }
        }}
      >
        <Marcus mood={poke?.kind === 'poke' ? (pokes.current > 6 ? 'mean' : pokes.current > 3 ? 'smug' : 'chill') : mood} size={size} talking={talking} />
        <Haptic />
      </button>
      <div className="coach-bubble">
        {title && <p className="coach-title">{poke?.kind === 'why' ? 'Why' : title}</p>}
        <p className="coach-line">
          <Typed text={said} n={n} />
        </p>
        {children}
      </div>
    </div>
  );
}
