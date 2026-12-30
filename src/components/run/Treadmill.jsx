// ============================================================================
// THE TREADMILL, side on, with you on it: drawn pixel by pixel to go with your
// avatar. Runs while `on`; with the belt stopped you catch
// your breath, or just stand there ready (`still`).
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { usePane } from '../../app/pane.jsx';

const W = 120;
const H = 86;
const FEET = { x: 50, y: 70 }; // where you stand on the belt
const MAT = ['#17161A', '#211F25', '#2C2A31']; // the belt: under, top, its ridges
const STEEL = { hi: '#A9A5AE', a: '#7B7782', b: '#5A5661', c: '#3D3A43', d: '#28262D' };

const box = (g, c, x, y, w, h) => {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
};
// a leaning post, one row at a time
const post = (g, x0, y0, x1, y1, cols) => {
  for (let y = y0; y <= y1; y++) {
    const x = Math.round(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0));
    cols.forEach((c, i) => box(g, c, x + i, y, 1, 1));
  }
};

// what's behind you: the far rail and its post
function drawBack(g) {
  post(g, 93, 34, 89, 66, [STEEL.c, STEEL.d, STEEL.d]);
  box(g, STEEL.c, 72, 41, 21, 2);
  box(g, STEEL.d, 72, 43, 19, 1);
}
// the belt you're on (`k`: how far round it's gone, in pixels)
function drawBelt(g, k) {
  box(g, MAT[1], 14, 67, 82, 6);
  box(g, STEEL.c, 14, 66, 82, 1);
  box(g, MAT[0], 14, 72, 82, 1);
  for (let x = -14; x < 100; x += 14) {
    const at = x + 14 - (Math.floor(k) % 14);
    for (let r = 0; r < 5; r++) {
      const px = at + 2 - r;
      if (px >= 14 && px + 1 < 96) box(g, MAT[2], px, 67 + r, 2, 1);
    }
  }
}
// what's in front of you: the deck, the hood over the motor, the near post, the console
function drawFront(g, accent, on, blink) {
  // deck
  box(g, STEEL.hi, 11, 73, 86, 1);
  box(g, STEEL.a, 10, 74, 88, 2);
  box(g, STEEL.b, 10, 76, 88, 2);
  box(g, STEEL.d, 11, 78, 86, 1);
  box(g, accent, 20, 75, 46, 2);
  box(g, accent, 69, 75, 4, 2);
  box(g, accent, 75, 75, 2, 2);
  // the roller at the back
  box(g, STEEL.c, 8, 71, 5, 7);
  box(g, STEEL.b, 9, 70, 4, 1);
  box(g, STEEL.a, 9, 71, 2, 2);
  box(g, STEEL.d, 8, 77, 5, 1);
  // feet
  for (const x of [16, 88]) {
    box(g, STEEL.d, x, 79, 7, 1);
    box(g, '#19181C', x - 1, 80, 9, 2);
  }
  // the hood
  box(g, STEEL.b, 92, 66, 12, 1);
  box(g, STEEL.a, 90, 67, 17, 1);
  box(g, STEEL.b, 89, 68, 20, 4);
  box(g, STEEL.c, 88, 72, 22, 5);
  box(g, STEEL.d, 89, 77, 20, 2);
  box(g, STEEL.hi, 93, 67, 9, 1);
  for (let i = 0; i < 4; i++) box(g, STEEL.d, 98 + i * 2, 70, 1, 4);
  // the near post
  post(g, 102, 32, 97, 68, [STEEL.a, STEEL.b, STEEL.b, STEEL.c]);
  // the rail, with a grip on the end of it and a towel over it
  box(g, STEEL.hi, 76, 43, 24, 1);
  box(g, STEEL.b, 76, 44, 25, 2);
  box(g, STEEL.d, 72, 43, 5, 3);
  box(g, STEEL.c, 72, 43, 5, 1);
  box(g, '#8E877A', 83, 43, 10, 12);
  box(g, '#8E877A', 84, 55, 8, 1);
  box(g, '#E9E4D8', 84, 42, 8, 13);
  box(g, '#FFFDF6', 84, 42, 8, 1);
  box(g, '#CFC8B8', 90, 43, 2, 12);
  box(g, accent, 84, 50, 8, 1);
  box(g, accent, 84, 52, 8, 1);
  // the console: leaning back toward you, lit, a bottle in its holder
  for (let i = 0; i < 9; i++) {
    const x = 96 + Math.round(i * 0.55);
    box(g, STEEL.c, x, 25 + i, 11, 1);
    box(g, STEEL.a, x, 25 + i, 1, 1);
    if (i > 0 && i < 8) box(g, on ? (i % 3 === 1 && !blink ? '#FFC58A' : '#FF9A4A') : '#6B3A1C', x + 1, 25 + i, 2, 1);
  }
  box(g, STEEL.hi, 96, 24, 10, 1);
  box(g, STEEL.d, 101, 34, 11, 2);
  box(g, '#5FB7DE', 109, 24, 4, 9);
  box(g, '#A5DDF2', 109, 24, 1, 9);
  box(g, '#3B86AC', 112, 24, 1, 9);
  box(g, '#E9E4D8', 110, 22, 2, 2);
  box(g, STEEL.b, 107, 30, 7, 4);
  box(g, STEEL.d, 107, 33, 7, 1);
}

export function Treadmill({ look, build = 1, on = false, still: calm = false, scale = 3, accent = '#3b82f6', className = '' }) {
  const canvas = useRef(null);
  const pane = usePane();
  const [eng, setEng] = useState(null);
  const dpr = typeof window === 'undefined' ? 2 : window.devicePixelRatio || 2;
  const s = Math.max(1, Math.round(scale * dpr)) / dpr; // whole phone pixels, or it blurs
  const awake = pane.active;
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => import('../../club/ClubView.js').then((m) => live && setEng(m), () => {}), 60);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, []);
  const lookKey = JSON.stringify(look);
  useEffect(() => {
    const g = canvas.current?.getContext('2d');
    if (!g) return undefined;
    const still = calm || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const frames = [];
    const pose = on ? 'run' : calm ? 'idle' : 'pant';
    const many = on ? 6 : calm ? 1 : 2;
    let raf = 0;
    let from = 0;
    let last = '';
    const draw = (t) => {
      if (!from) from = t;
      const sec = (t - from) / 1000;
      const f = still ? 0 : Math.floor(sec / (on ? 0.1 : 0.5)) % many;
      const k = on && !still ? sec * 58 : 0;
      const key = `${f}|${Math.floor(k)}|${Boolean(frames[f])}`;
      if (key !== last) {
        last = key;
        g.clearRect(0, 0, W, H);
        drawBack(g);
        drawBelt(g, k);
        const img = frames[f] || frames.find(Boolean);
        if (img) g.drawImage(img, FEET.x - 22, FEET.y - 62);
        drawFront(g, accent, on, Math.floor(sec * 2) % 2 === 1);
      }
      if (!still || !frames.filter(Boolean).length) raf = awake ? requestAnimationFrame(draw) : 0;
    };
    raf = requestAnimationFrame(draw);
    if (eng && look) {
      const { CLUB } = eng.clubEngine();
      const cfg = { ...eng.canonLook(look), build: Math.round(Math.max(0, Math.min(2, build)) * 5) / 5 };
      for (let i = 0; i < many; i++) CLUB.when(cfg, pose, i, { face: on || calm ? 'normal' : 'strain', yaw: 78 }, (img) => { frames[i] = img; last = ''; });
    }
    return () => cancelAnimationFrame(raf);
  }, [eng, lookKey, build, on, calm, accent, awake]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={canvas} width={W} height={H} aria-hidden="true" className={`tread ${className}`} style={{ width: W * s, height: H * s }} />;
}
