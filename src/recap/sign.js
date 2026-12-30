// ============================================================================
// THE NEON SIGN over the wall: the month, in the app's own neon. One letter's not
// been right for years.
// ============================================================================
import { SIGN } from './torch.js';

const K = 1.25;
const FONT = (z) => `700 ${z}px 'Vexel Neon', 'Tilt Neon', sans-serif`;
export function makeSign(text) {
  const W = Math.round(SIGN.w * K);
  const H = Math.round(SIGN.h * K);
  const sheet = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    return { c, g };
  };
  const a = sheet();
  a.g.font = FONT(100);
  const m = a.g.measureText(text);
  const size = Math.min((100 * (SIGN.w - 130) * K) / m.width, (100 * 138 * K) / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent));
  const wide = (m.width * size) / 100;
  const tall = ((m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) * size) / 100;
  const x = (W - wide) / 2;
  const y = H / 2 + tall / 2;
  const write = (g, how) => {
    g.font = FONT(size);
    g.lineJoin = 'round';
    how(g);
  };
  // the gas, the glass round it, and the glow
  write(a.g, (g) => g.fillText(text, x, y));
  const b = sheet();
  write(b.g, (g) => {
    g.lineWidth = 5 * K;
    g.strokeText(text, x, y);
    g.fillText(text, x, y);
  });
  const c = sheet();
  const soft = (blur, alpha) => {
    // (drawn off the edge, so only its glow lands here)
    c.g.save();
    c.g.shadowColor = `rgba(0,0,0,${alpha})`;
    c.g.shadowBlur = blur * K;
    c.g.shadowOffsetX = W * 2;
    write(c.g, (g) => g.fillText(text, x - W * 2, y));
    c.g.restore();
  };
  soft(16, 0.9);
  soft(46, 0.9);
  soft(80, 0.8);
  const i = text.length > 3 ? text.length - 2 : 1;
  a.g.font = FONT(size);
  const fx0 = x + a.g.measureText(text.slice(0, i)).width;
  const fx1 = x + a.g.measureText(text.slice(0, i + 1)).width;
  const [A, B, C] = [a, b, c].map((q) => q.g.getImageData(0, 0, W, H).data);
  const px = new Uint8Array(W * H * 4);
  const tubes = [];
  for (let k = 0, v = 0; v < H; v++)
    for (let u = 0; u < W; u++, k += 4) {
      px[k] = A[k + 3];
      px[k + 1] = B[k + 3];
      px[k + 2] = C[k + 3];
      px[k + 3] = u > fx0 && u < fx1 ? 255 : 0;
      if (A[k + 3] > 150 && u % 7 === 0 && v % 7 === 0) tubes.push(SIGN.x + u / K - SIGN.w / 2, SIGN.y + v / K - SIGN.h / 2);
    }
  return { px, w: W, h: H, tubes };
}
// what color the gas is
export const gasOf = (hex) => {
  const c = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  const top = Math.max(...c, 0.05);
  return c.map((v) => 0.10 + 0.90 * (v / top));
};
