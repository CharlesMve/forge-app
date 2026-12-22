// ============================================================================
// INK: marks somebody made with a pen. They draw themselves the first time you
// see them (a parent with the class `inked` starts them), in the order of --i.
// ============================================================================

// Crossed off. `press` 1..3 is how hard: a light day gets a quick cross, a heavy one gets gone over twice.
const CROSSES = [
  ['M7 8 C14 15 24 25 34 33', 'M33 6 C25 15 15 25 6 34', 'M8 5 C17 15 26 23 35 30'],
  ['M6 10 C16 16 25 26 33 35', 'M34 9 C26 14 14 27 8 33', 'M35 5 C25 13 14 23 5 31'],
  ['M9 6 C15 17 23 23 35 32', 'M32 7 C22 17 17 22 5 32', 'M6 8 C14 18 22 26 32 35'],
  ['M5 7 C13 14 27 24 34 34', 'M35 8 C24 18 13 24 7 35', 'M34 4 C24 15 15 22 5 30'],
];
export function Cross({ press = 2, seed = 0, i = 0, className = '' }) {
  const c = CROSSES[seed % CROSSES.length];
  return (
    <svg viewBox="0 0 40 40" className={`ink cross p${press} ${className}`} style={{ '--i': i }} aria-hidden="true">
      <path d={c[0]} pathLength="1" />
      <path d={c[1]} pathLength="1" />
      {press === 3 && <path d={c[2]} pathLength="1" />}
    </svg>
  );
}

// Circled, a bit past where it started
export function Ring({ i = 0, className = '' }) {
  return (
    <svg viewBox="0 0 48 48" className={`ink circled ${className}`} style={{ '--i': i }} aria-hidden="true">
      <path d="M31 5 C16 1 4 11 4 24 C4 38 15 45 26 44 C38 43 45 34 44 22 C43 12 36 5 24 4" pathLength="1" />
    </svg>
  );
}

export function Tick({ i = 0, className = '' }) {
  return (
    <svg viewBox="0 0 32 32" className={`ink tick ${className}`} style={{ '--i': i }} aria-hidden="true">
      <path d="M5 17 C8 19 11 23 13 27 C16 18 21 10 29 4" pathLength="1" />
    </svg>
  );
}

// A star the way you draw one without lifting the pen
export function PenStar({ i = 0, className = '' }) {
  return (
    <svg viewBox="0 0 32 32" className={`ink star ${className}`} style={{ '--i': i }} aria-hidden="true">
      <path d="M7 28 L16 3 L25 28 L3 12 L29 11.4 Z" pathLength="1" />
    </svg>
  );
}

// Tally marks: four strokes and one across. `of` shows how many there'll be, faintly.
const LEAN = [-0.6, 0.9, 0.2, -1.1, 0.5, 1.2, -0.3];
const GATE = 54;
const stroke = (k) => {
  const x0 = Math.floor(k / 5) * GATE;
  const j = k % 5;
  if (j === 4) return `M${x0 + 1} 25 C${x0 + 13} 20 ${x0 + 28} 13 ${x0 + 42} 7`;
  const x = x0 + 7 + j * 9;
  const l = LEAN[k % LEAN.length];
  return `M${x + l} ${3 + Math.abs(l)} C${x + 1.2} 12 ${x - 1} 22 ${x - l} ${30 - l}`;
};
export function Tally({ n, of = n, label = '', className = '' }) {
  const all = Math.max(n, of, 1);
  const w = Math.floor(all / 5) * GATE + (all % 5 ? 8 + (all % 5) * 9 : -8);
  return (
    <svg viewBox={`0 0 ${w} 34`} preserveAspectRatio="xMinYMid meet" className={`tally ${className}`} role="img" aria-label={label || `${n} of ${of}`}>
      <g className="tally-left">
        {Array.from({ length: Math.max(0, all - n) }, (_, k) => (
          <path key={n + k} d={stroke(n + k)} />
        ))}
      </g>
      <g className="ink">
        {Array.from({ length: n }, (_, k) => (
          <path key={k} d={stroke(k)} pathLength="1" style={{ '--i': k }} />
        ))}
      </g>
    </svg>
  );
}
