// Draws the two figures of the muscle map. Everything is the right half (x = 0 is the middle of the
// body, 1 unit is about half a centimetre); the app mirrors it. node body.mjs writes src/lib/bodyMap.gen.js
import fs from 'fs';
import { FRONT, BACK, BASE_FRONT, BASE_BACK } from './shapes.mjs';

const P = (s) => s.trim().split(/\s+/).map((t) => { const c = t.endsWith('*'); const [x, y] = t.replace('*', '').split(',').map(Number); return { x, y, c }; });
const f = (n) => { const s = (Math.round(n * 10) / 10).toString(); return s === '-0' ? '0' : s.replace(/^(-?)0\./, '$1.'); };
// a smooth closed line through the points; a point with * is a corner
function smooth(pts, k = 0.5) {
  const n = pts.length;
  const tan = (i) => { const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], p = pts[i]; if (p.c) return null; const d1 = Math.hypot(p.x - a.x, p.y - a.y) ** k, d2 = Math.hypot(b.x - p.x, b.y - p.y) ** k; return { x: (p.x - a.x) / d1 - (b.x - a.x) / (d1 + d2) + (b.x - p.x) / d2, y: (p.y - a.y) / d1 - (b.y - a.y) / (d1 + d2) + (b.y - p.y) / d2 }; };
  let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], w = Math.hypot(q.x - p.x, q.y - p.y) ** k / 3, t = tan(i), u = tan((i + 1) % n); const a = t ? [p.x + t.x * w, p.y + t.y * w] : [p.x + (q.x - p.x) / 3, p.y + (q.y - p.y) / 3], b = u ? [q.x - u.x * w, q.y - u.y * w] : [q.x - (q.x - p.x) / 3, q.y - (q.y - p.y) / 3]; d += `C${f(a[0])} ${f(a[1])} ${f(b[0])} ${f(b[1])} ${f(q.x)} ${f(q.y)}`; }
  return d + 'Z';
}
const half = (s) => smooth(P(s));
// the head is drawn whole, or there'd be a crease down the middle
const whole = (s) => { const r = P(s).map((p) => (p.x === 0 ? { ...p, c: false } : p)); return smooth([...r, ...r.slice(1, -1).reverse().map((p) => ({ ...p, x: -p.x }))]); };
const side = (b, groups) => ({ skin: b.skin.slice(0, -1).map(half), head: whole(b.skin[b.skin.length - 1]), groups: groups.map((g) => ({ m: g.m, y: g.y, parts: g.parts.map(half) })) });
const js = `// Drawn by club-engine/body/body.mjs (don't edit by hand): the right half of the figure, front and back.\n// skin: the body itself. head: drawn whole. groups: the muscles\nexport const BODY = ${JSON.stringify({ front: side(BASE_FRONT, FRONT), back: side(BASE_BACK, BACK) })};\n`;
fs.writeFileSync(new URL('../../src/lib/bodyMap.gen.js', import.meta.url), js);
console.log('bytes', js.length);
