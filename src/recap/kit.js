// ============================================================================
// THE PRINT SHOP: what the recap's posters are printed with. Cheap ink, wood type,
// two or three colors. They come off here fresh: what the years did to them
// (tears, folds, damp, the bricks behind) is in torch.js and the alley's pictures.
// ============================================================================
export const STENCIL = "'Saira Stencil One', Impact, sans-serif";
export const MARKER = "'Permanent Marker', 'Marker Felt', cursive";
export const BRUSH = "'Caveat Brush', 'Marker Felt', cursive";
export const TYPED = "'Special Elite', 'American Typewriter', 'Courier New', monospace";
export const INK = '#15110D';
export const BONE = '#D8CBAE';
export const RED = '#9C2F1D';
export const OCHRE = '#BC8630';

export const loadFonts = () =>
  Promise.race([Promise.all([[STENCIL, 400], [MARKER, 400], [BRUSH, 400], [TYPED, 400], ["'Vexel Neon'", 700]].map(([f, w]) => document.fonts?.load?.(`${w} 40px ${f}`, 'Aa0'))).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);

// the same "random" every time you look
export const rand = (seed) => {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
};
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const mix = (a, b, k) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(lerp(v, y[i], k)).toString(16).padStart(2, '0')).join('')}`;
};
// a color the way it looks after a few winters
export const faded = (hex, k = 0.34) => mix(hex, '#5C5346', k);

const probe = document.createElement('canvas').getContext('2d');
const setFont = (g, size, font, track = 0) => {
  g.font = `${size}px ${font}`;
  if ('letterSpacing' in g) g.letterSpacing = `${track}px`;
};
export const widthOf = (text, size, font = STENCIL, track = 0) => {
  setFont(probe, size, font, track);
  return probe.measureText(text).width;
};

// One sheet of paper on the press. w, h: its size on the wall. Everything's drawn in those units.
export function press(w, h, color, k = 2) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  g.textBaseline = 'alphabetic';

  // words in wood type, made to fill a box exactly (its middle's at x, y)
  const block = (text, x, y, bw, bh, ink, { font = STENCIL, track = 0, r = 0, sq = 3 } = {}) => {
    setFont(probe, 100, font, track);
    const m = probe.measureText(text);
    const [l, rr, t, b] = [m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent];
    // (only so far out of shape)
    const sy = bh / (t + b);
    const sx = Math.min(bw / (l + rr), sy * sq);
    g.save();
    g.translate(x, y);
    g.rotate(r);
    g.scale(sx, sy);
    setFont(g, 100, font, track);
    g.textAlign = 'left';
    g.fillStyle = ink;
    g.fillText(text, -(rr - l) / 2, (t - b) / 2);
    g.restore();
    return (l + rr) * sx;
  };
  // words that keep their shape: as big as asked, smaller if they have to be. y is the line they stand on
  const line = (text, x, y, size, ink, { font = STENCIL, max = w - 56, align = 'center', r = 0, track = 0, bold = 0 } = {}) => {
    const full = widthOf(text, size, font, track);
    const s = size * Math.min(1, max / full);
    g.save();
    g.translate(x, y);
    g.rotate(r);
    setFont(g, s, font, track * Math.min(1, max / full));
    g.textAlign = align;
    g.fillStyle = ink;
    g.fillText(text, 0, 0);
    if (bold) {
      g.strokeStyle = ink;
      g.lineWidth = bold;
      g.lineJoin = 'round';
      g.strokeText(text, 0, 0);
    }
    g.restore();
    return Math.min(full, max);
  };
  const rule = (x0, y0, x1, y1, ink, t = 2) => {
    g.fillStyle = ink;
    if (y0 === y1) g.fillRect(x0, y0 - t / 2, x1 - x0, t);
    else g.fillRect(x0 - t / 2, y0, t, y1 - y0);
  };
  const frame = (m, ink, t = 3, gap = 0, t2 = 1) => {
    g.strokeStyle = ink;
    g.lineWidth = t;
    g.strokeRect(m, m, w - m * 2, h - m * 2);
    if (gap) {
      g.lineWidth = t2;
      g.strokeRect(m + gap, m + gap, w - (m + gap) * 2, h - (m + gap) * 2);
    }
  };
  // dots, bigger where there's more ink (much: 0 to 1 at a spot)
  const dots = (x0, y0, dw, dh, ink, much, { step = 7, turn = 0.4 } = {}) => {
    g.save();
    g.beginPath();
    g.rect(x0, y0, dw, dh);
    g.clip();
    g.fillStyle = ink;
    const [cs, sn] = [Math.cos(turn), Math.sin(turn)];
    const R = Math.hypot(dw, dh) / 2 + step;
    g.beginPath();
    for (let v = -R; v < R; v += step)
      for (let u = -R; u < R; u += step) {
        const x = dw / 2 + u * cs - v * sn;
        const y = dh / 2 + u * sn + v * cs;
        if (x < -step || y < -step || x > dw + step || y > dh + step) continue;
        const r = Math.sqrt(clamp(much(x, y))) * step * 0.72;
        if (r < 0.35) continue;
        g.moveTo(x0 + x + r, y0 + y);
        g.arc(x0 + x, y0 + y, r, 0, 6.2832);
      }
    g.fill();
    g.restore();
  };
  const rays = (x0, y0, dw, dh, ink, cx, cy, n = 22, { from = 0, spin = 0 } = {}) => {
    g.save();
    g.beginPath();
    g.rect(x0, y0, dw, dh);
    g.clip();
    g.fillStyle = ink;
    const R = Math.hypot(dw, dh) * 1.2;
    for (let i = 0; i < n; i++) {
      const a = spin + (i / n) * Math.PI * 2;
      const b = a + Math.PI / n;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * from, cy + Math.sin(a) * from);
      g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      g.lineTo(cx + Math.cos(b) * R, cy + Math.sin(b) * R);
      g.lineTo(cx + Math.cos(b) * from, cy + Math.sin(b) * from);
      g.fill();
    }
    g.restore();
  };
  // keep clear: black and whatever the paper is
  const stripes = (x0, y0, dw, dh, ink, { step = 26 } = {}) => {
    g.save();
    g.beginPath();
    g.rect(x0, y0, dw, dh);
    g.clip();
    g.fillStyle = ink;
    for (let x = x0 - dh - step * 2; x < x0 + dw + step; x += step * 2) {
      g.beginPath();
      g.moveTo(x, y0 + dh);
      g.lineTo(x + dh, y0);
      g.lineTo(x + dh + step, y0);
      g.lineTo(x + step, y0 + dh);
      g.fill();
    }
    g.restore();
  };
  const fill = (x, y, bw, bh, ink, r = 0) => {
    g.save();
    g.translate(x + bw / 2, y + bh / 2);
    g.rotate(r);
    g.fillStyle = ink;
    g.fillRect(-bw / 2, -bh / 2, bw, bh);
    g.restore();
  };
  // a rubber stamp, not quite straight and not quite inked
  const stamp = (rows, x, y, ink, { r = -0.12, size = 22, pad = 9, a = 0.84, font = STENCIL, box = true } = {}) => {
    const bw = Math.max(...rows.map((t, i) => widthOf(t, size * (i ? 0.62 : 1), font, 1))) + pad * 2.4;
    const lh = rows.map((_, i) => size * (i ? 0.62 : 1) * 1.12);
    const bh = lh.reduce((p, q) => p + q, 0) + pad * 1.3;
    g.save();
    g.translate(x, y);
    g.rotate(r);
    g.globalAlpha *= a;
    if (box) {
      g.strokeStyle = ink;
      g.lineWidth = Math.max(1.6, size * 0.12);
      g.strokeRect(-bw / 2, -bh / 2, bw, bh);
    }
    let yy = -bh / 2 + pad * 0.55;
    rows.forEach((t, i) => {
      setFont(g, size * (i ? 0.62 : 1), font, 1);
      g.textAlign = 'center';
      g.fillStyle = ink;
      g.fillText(t, 0, yy + lh[i] * 0.82);
      yy += lh[i];
    });
    g.restore();
  };
  return { c, g, w, h, block, line, rule, frame, dots, rays, stripes, fill, stamp };
}

// ---------------------------------------------------------------- you, in pixels
// One pose from the Club's own renderer. edge: a border of paper round it, in pixels.
export function poseArt(eng, look, pose, frame = 0, { yaw = 0, edge = 0, edgeColor = BONE, face = 'normal' } = {}) {
  const { CLUB } = eng.clubEngine();
  return new Promise((done) => {
    CLUB.when(eng.canonLook(look), pose, frame, { face, yaw }, (img) => {
      const pad = edge + 1;
      const c = document.createElement('canvas');
      c.width = img.width + pad * 2;
      c.height = img.height + pad * 2;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = false;
      if (edge) {
        for (let y = -edge; y <= edge; y++) for (let x = -edge; x <= edge; x++) if (x * x + y * y <= edge * edge + 1) g.drawImage(img, x + pad, y + pad);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = edgeColor;
        g.fillRect(0, 0, c.width, c.height);
        g.globalCompositeOperation = 'source-over';
      }
      g.drawImage(img, pad, pad);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const box = { l: c.width, r: 0, t: c.height, b: 0 };
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++)
          if (d[(y * c.width + x) * 4 + 3] > 40) {
            box.l = Math.min(box.l, x);
            box.r = Math.max(box.r, x + 1);
            box.t = Math.min(box.t, y);
            box.b = Math.max(box.b, y + 1);
          }
      done({ c, w: c.width, h: c.height, ...box, mid: pad + img.width / 2, foot: box.b - edge });
    });
  });
}
// stand it on a spot: x is its middle, y is the ground, s is how big one pixel is
export const stand = (g, p, x, y, s, { flip = false, a = 1 } = {}) => {
  g.save();
  g.imageSmoothingEnabled = false;
  g.globalAlpha *= a;
  g.translate(x, y);
  if (flip) g.scale(-1, 1);
  g.drawImage(p.c, -p.mid * s, -p.foot * s, p.w * s, p.h * s);
  g.restore();
};
// the same shape in one flat color (a shadow that's printed, not cast)
export const flatOf = (p, color) => {
  const c = document.createElement('canvas');
  c.width = p.w;
  c.height = p.h;
  const g = c.getContext('2d');
  g.drawImage(p.c, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, p.w, p.h);
  return { ...p, c };
};
// Printed in the poster's own inks. k: how much of its real color is left. (Color printing was never what they paid for)
export const inked = (p, dark, light, k = 0.55, gain = 1) => {
  const c = document.createElement('canvas');
  c.width = p.w;
  c.height = p.h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(p.c, 0, 0);
  const px = g.getImageData(0, 0, p.w, p.h);
  const q = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [q(dark), q(light)];
  for (let i = 0; i < px.data.length; i += 4) {
    if (!px.data[i + 3]) continue;
    const l = clamp(((px.data[i] * 0.3 + px.data[i + 1] * 0.59 + px.data[i + 2] * 0.11) / 255) * gain);
    for (let j = 0; j < 3; j++) px.data[i + j] = lerp(lerp(a[j], b[j], l), (px.data[i + j] * (0.62 + (b[j] / 255) * 0.38) * gain), k);
  }
  g.putImageData(px, 0, 0);
  return { ...p, c };
};
