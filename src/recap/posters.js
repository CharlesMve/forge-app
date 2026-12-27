// ============================================================================
// THE POSTERS, fresh off the press. Each one is printed once and never moves: it's
// been on that wall longer than you've been going past it. (What's happened to it
// since is torch.js.)
//   slot   where on the wall it hangs
//   spots  bits the flashlight lands on before you've backed up enough to see it all
//          (from the middle of the sheet)
// ============================================================================
import { BODY } from '../lib/bodyMap.gen.js';
import { dateText, numText } from '../lib/textFormat.js';
import { clockText, volumeComparison } from '../lib/recap.js';
import { muscleLabel } from '../lib/muscleNames.js';
import { ordinal } from '../lib/league.js';
import { fmtW } from '../lib/records.js';
import { BONE, BRUSH, clamp, faded, flatOf, INK, inked, MARKER, mix, OCHRE, press, rand, RED, stand, STENCIL, TYPED, widthOf } from './kit.js';
import { thing } from './things.js';
import SLOTS from './slots.json';

const plural = (n, one, many = `${one}s`) => (n === 1 ? one : many);
const hours = (sec) => (sec >= 36000 ? String(Math.round(sec / 3600)) : (sec / 3600).toFixed(1).replace(/\.0$/, ''));
const sheet = (slot, color, k) => press(SLOTS.slots[slot].w, SLOTS.slots[slot].h, color, k);
const MANILA = '#B9A67E';
// you, stood in front of your own shadow, a hair out of line
const person = (g, p, x, y, s, { dark = INK, light = BONE, k = 0.72, gain = 0.96, off = 1 } = {}) => {
  if (off) stand(g, flatOf(p, dark), x + s * 1.1 * off, y + s * 0.7 * off, s);
  stand(g, inked(p, dark, light, k, gain), x, y, s);
};

// ============================================================================
// 1. Who's on the bill
// ============================================================================
// for words on black: it has to be louder than it looks
const LOUD = '#F6ECD2';
const NOTE = '#A32515'; // red pen, for small writing
export function bill(d) {
  const { recap, me, name } = d;
  const paper = mix(faded(d.accent, 0.42), INK, 0.22);
  const P = sheet('bill', paper, d.k);
  const { g, w, h } = P;
  const cx = w / 2;
  P.rays(0, 0, w, h, mix(paper, BONE, 0.16), cx, 372, 20, { from: 30, spin: 0.08 });
  P.dots(0, 60, w, h - 60, mix(paper, INK, 0.7), (x, y) => clamp(1.35 - Math.hypot((x - cx) / 1.05, y - 310) / 230) * 0.55, { step: 8 });
  P.frame(13, BONE, 3, 7, 1);
  P.line(`${recap.start.getFullYear()}, one month only`, cx, 48, 24, LOUD, { font: BRUSH });
  const month = recap.name.toUpperCase();
  P.block(month, cx + 3, 108 + 3, w - 62, 92, INK);
  P.block(month, cx, 108, w - 62, 92, BONE);
  person(g, me.flex[4] || me.flex[0], cx, 536, 5.7);
  P.fill(-6, 478, w + 12, 146, INK, -0.012);
  P.fill(22, 487, w - 44, 1.5, BONE, -0.012);
  P.line('starring', cx, 508, 21, BONE, { font: BRUSH, r: -0.02 });
  const who = (name || 'You').toUpperCase();
  P.block(who, cx, 538, Math.min(w - 64, 14 + who.length * 40), 46, LOUD);
  [[String(recap.sessions), plural(recap.sessions, 'workout')], [hours(recap.totalSec), 'hours'], recap.prCount ? [String(recap.prCount), plural(recap.prCount, 'PR')] : [String(recap.sets), plural(recap.sets, 'set')]].forEach(([a, b], i) => {
    const x = cx + (i - 1) * 100;
    P.line(a, x, 594, 35, mix(d.accent, LOUD, 0.68), { max: 92 });
    P.line(b, x, 612, 19, LOUD, { font: BRUSH, max: 92 });
    if (i) P.rule(x - 50, 572, x - 50, 610, mix(INK, BONE, 0.45), 1.2);
  });
  return { ...P, slot: 'bill', spots: [[0, -215, 1.9], [30, 40, 1.7], [-70, 250, 1.9]] };
}

// ============================================================================
// 2. The month, clocked in and out of
// ============================================================================
export function days(d) {
  const { recap, name } = d;
  const P = sheet('days', MANILA, d.k);
  const { g, w } = P;
  const line = mix(MANILA, INK, 0.55);
  P.fill(0, 20, w, 30, INK);
  P.line('TIME CARD', 30, 43, 23, LOUD, { align: 'left', track: 3 });
  P.line(recap.label.toUpperCase(), w - 42, 42, 17, LOUD, { bold: 0.5, align: 'right', font: TYPED, max: 160 });
  const nw = Math.min(136, 62 * String(recap.days).length + 8);
  P.block(String(recap.days), 28 + nw / 2, 114, nw, 100, INK, { sq: 1.6 });
  const left = 28 + nw + 16;
  P.block(recap.days === 1 ? 'DAY' : 'DAYS', left + (w - 28 - left) / 2, 87, w - 28 - left, 46, INK, { sq: 1.7 });
  [[`${name || 'You'}`, 136], [`out of ${recap.size}`, 162]].forEach(([t, y]) => {
    P.line(t, left + 3, y - 4, 19, NOTE, { font: TYPED, align: 'left', max: w - 34 - left, bold: 0.7 });
    P.rule(left, y, w - 28, y, line, 1);
  });
  // the month
  const first = new Date(recap.start.getFullYear(), recap.start.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const rows = Math.ceil((lead + recap.size) / 7);
  const cw = 45;
  const x0 = (w - cw * 7) / 2;
  const y0 = 200;
  const ch = Math.min(62, 338 / rows);
  const y1 = y0 + rows * ch;
  ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((t, i) => P.line(t, x0 + (i + 0.5) * cw, y0 - 7, 15, INK, { font: STENCIL }));
  for (let i = 0; i <= 7; i++) P.rule(x0 + i * cw, y0, x0 + i * cw, y1, line, i % 7 ? 1 : 2);
  for (let i = 0; i <= rows; i++) P.rule(x0, y0 + i * ch, x0 + 7 * cw, y0 + i * ch, line, i % rows ? 1 : 2);
  const hue = mix(faded(d.accent, 0.3), INK, 0.36);
  const r = rand(recap.days * 31 + recap.size);
  const by = {};
  recap.punches.forEach((p) => {
    const q = (by[p.day] = by[p.day] || { min: null, prs: 0 });
    if (p.min !== null && (q.min === null || p.min < q.min)) q.min = p.min;
    q.prs += p.prs;
  });
  for (let i = 0; i < recap.size; i++) {
    const at = lead + i;
    const x = x0 + (at % 7) * cw;
    const y = y0 + Math.floor(at / 7) * ch;
    const p = by[i + 1];
    if (!p) {
      P.line(String(i + 1), x + 4, y + 13, 12, line, { font: TYPED, align: 'left', max: 40 });
      continue;
    }
    // stamped: never quite in the box
    const ink = p.prs ? RED : hue;
    P.fill(x + 1 + (r() - 0.5) * 3, y + 1 + (r() - 0.5) * 3, cw - 2, ch - 2, ink, (r() - 0.5) * 0.05);
    P.line(String(i + 1), x + 4, y + 13, 12, BONE, { font: TYPED, align: 'left', max: 40 });
    if (p.min === null) P.line('IN', x + cw / 2, y + ch / 2 + 11, 20, BONE);
    else {
      const [t, half] = clockText(p.min).split(' ');
      P.line(t, x + cw / 2, y + ch / 2 + 7, 17, BONE, { max: cw - 5 });
      P.line(half || '', x + cw / 2, y + ch / 2 + 18, 11, BONE, { font: TYPED });
    }
  }
  // (whatever's worth saying goes in the empty end of the month)
  const best = recap.record.days ? ['BEST MONTH', 'so far'] : recap.daysChange > 0 ? [`${recap.daysChange} MORE ${plural(recap.daysChange, 'DAY')}`.toUpperCase(), `than ${recap.prevName}`] : null;
  const tail = (7 - ((lead + recap.size) % 7)) % 7;
  if (best && lead >= 3) P.stamp(best, x0 + (Math.min(lead, 4) * cw) / 2 + 4, y0 + ch / 2, faded(RED, 0.1), { size: 17, r: -0.09 });
  else if (best && tail >= 3) P.stamp(best, x0 + (7 - tail / 2) * cw - 4, y1 - ch / 2, faded(RED, 0.1), { size: 17, r: -0.09 });
  const shift = recap.shift ? recap.shift.name.toUpperCase() : 'ANY TIME, ANY DAY';
  P.line(shift, w / 2, y1 + 42, 35, INK, { max: w - 60 });
  const spread = recap.earliest && recap.latest && recap.latest.min - recap.earliest.min > 75;
  P.line(!recap.shift ? 'No clock on these.' : spread ? `Earliest ${clockText(recap.earliest.min)}, latest ${clockText(recap.latest.min)}` : `Usually in around ${clockText(recap.usual)}`, w / 2, y1 + 64, 16, INK, { font: TYPED, max: w - 56 });
  if (recap.punches.some((p) => p.prs)) P.line('Red means a PR.', w / 2, y1 + 84, 16, NOTE, { font: TYPED, bold: 0.6 });
  g.globalAlpha = 1;
  return { ...P, slot: 'days', spots: [[-110, -210, 1.9], [20, 10, 1.8], [40, 250, 1.8]] };
}

// ============================================================================
// 3. Everything you moved, held over your head
// ============================================================================
export function weight(d) {
  const { recap, me, unit } = d;
  const like = volumeComparison(recap.volume, unit) || { key: 'bear', count: 1, name: 'grizzly bear' };
  const it = thing(like.key);
  const whole = Math.max(1, Math.floor(like.count + 0.05));
  const part = like.count - whole > 0.12 && whole < 6 ? like.count - whole : 0;
  const n = Math.min(whole, 7);
  const paper = mix(OCHRE, '#5C5346', 0.12);
  const P = sheet('weight', paper, d.k);
  const { g, w, h } = P;
  const cx = w / 2;
  P.rays(0, 190, w, 400, mix(paper, INK, 0.13), cx, 440, 26, { from: 24 });
  P.dots(0, 330, w, 260, mix(paper, RED, 0.75), (x, y) => clamp(y / 420) * 0.5, { step: 8, turn: 0.3 });
  P.stripes(0, 16, w, 26, INK, { step: 22 });
  P.block('HEAVY LOAD', cx, 74, w - 60, 40, INK);
  P.block(numText(recap.volume), cx, 141, w - 52, 74, INK, { sq: 1.9 });
  P.line(`${unit} moved in ${recap.name}`, cx, 202, 25, INK, { font: BRUSH, r: -0.012 });
  // as big as they'll go
  const rows = n + (part ? 1 : 0);
  const ground = 574;
  const S = Math.min(3.6, (ground - 214) / (it.h * rows + 58), (w - 40) / it.w);
  const bit = !part ? null : (() => {
    // (part of one is one that's been sawn through)
    const cut = Math.round(it.w * part);
    const c = document.createElement('canvas');
    c.width = cut;
    c.height = it.h;
    const q = c.getContext('2d', { willReadFrequently: true });
    q.drawImage(it.c, 0, 0);
    const px = q.getImageData(cut - 1, 0, 1, it.h).data;
    q.fillStyle = INK;
    for (let y = 0; y < it.h; y++) if (px[y * 4 + 3] > 40) q.fillRect(cut - 1, y, 1, 1);
    return { c, w: cut, h: it.h };
  })();
  person(g, me.strain, cx, ground, S, { light: '#E4D6B4' });
  let y = ground - 55 * S;
  for (let i = 0; i < rows; i++) {
    const pic = i === rows - 1 && bit ? bit : it;
    g.save();
    g.translate(cx + [0, 7, -6, 5, -8, 6, -4, 3][i % 8], y);
    g.rotate([-0.028, 0.034, -0.02, 0.03, -0.036, 0.018, -0.02, 0.02][i % 8]);
    if (i % 2) g.scale(-1, 1);
    g.imageSmoothingEnabled = false;
    const x0 = -(pic.w * S) / 2;
    g.drawImage(flatOf(pic, INK).c, x0 + 4 * (i % 2 ? -1 : 1), -it.h * S + 4, pic.w * S, it.h * S);
    g.drawImage(inked(pic, INK, '#E4D6B4', 0.62).c, x0, -it.h * S, pic.w * S, it.h * S);
    g.restore();
    y -= it.h * S - S * 1.5;
  }
  P.fill(-6, 580, w + 12, 68, INK, -0.01);
  const day = recap.bigDay && recap.days > 2;
  P.line(`That’s ${like.count} ${like.name}`.toUpperCase(), cx, day ? 613 : 624, 29, mix(paper, LOUD, 0.5), { max: w - 60, r: -0.01 });
  if (day) P.line(`heaviest day: ${recap.bigDay.name}, the ${ordinal(recap.bigDay.day)}`, cx, 636, 20, LOUD, { font: BRUSH, max: w - 60, r: -0.01 });
  const best = recap.record.volume ? ['BIGGEST MONTH', 'so far'] : recap.volumeChangePct > 0 ? [`UP ${recap.volumeChangePct}%`, `from ${recap.prevName}`] : null;
  if (best) P.stamp(best, 82, 540, INK, { size: best[0].length > 9 ? 13 : 20, r: -0.2, a: 1 });
  g.globalAlpha = 1;
  return { ...P, slot: 'weight', h, spots: [[0, -195, 1.9], [-20, -40, 1.7], [0, 170, 1.8]] };
}

// ============================================================================
// 4. The lift you did most: a mark on the wall for every rep of it
// ============================================================================
export function reps(d) {
  const { recap, me, film, top } = d;
  const paper = '#211D19';
  const P = sheet('reps', paper, d.k);
  const { g, w } = P;
  const cx = w / 2;
  const chalk = mix(paper, LOUD, 0.7);
  const r = rand(top.reps + 5);
  const title = top.name.toUpperCase();
  const cutAt = title.length > 19 ? [...title].map((c, i) => (c === ' ' ? [Math.abs(i - title.length / 2), i] : null)).filter(Boolean).sort((a, b) => a[0] - b[0])[0]?.[1] : undefined;
  const hue = mix(faded(d.accent, 0.12), BONE, 0.42);
  if (cutAt !== undefined) [title.slice(0, cutAt), title.slice(cutAt + 1)].forEach((l, i) => P.block(l, cx, 44 + i * 34, Math.min(w - 60, l.length * 26), 27, hue));
  else P.block(title, cx, 56, w - 60, title.length > 16 ? 36 : 46, hue);
  const num = numText(top.reps);
  P.block(num, cx, 164, w - 56, 124, BONE, { sq: 1.75 });
  P.line('every single rep of it', cx, 254, 24, BONE, { font: BRUSH, r: -0.015 });
  // five to a gate, all of them
  const gates = Math.ceil(top.reps / 5);
  const box = [28, 268, w - 56, 292];
  let s = 30;
  while (Math.floor(box[2] / (s * 1.3)) * Math.floor(box[3] / (s * 1.22)) < gates && s > 5) s -= 0.5;
  const cols = Math.floor(box[2] / (s * 1.3));
  const gap = box[2] / cols;
  g.strokeStyle = chalk;
  g.lineCap = 'round';
  for (let i = 0; i < gates; i++) {
    const x = box[0] + (i % cols) * gap + gap * 0.14;
    const y = box[1] + Math.floor(i / cols) * s * 1.22 + 4;
    const marks = i === gates - 1 ? top.reps - i * 5 : 5;
    g.lineWidth = Math.max(0.8, s * 0.075);
    for (let j = 0; j < Math.min(4, marks); j++) {
      g.globalAlpha = 0.6 + r() * 0.4;
      g.beginPath();
      g.moveTo(x + j * s * 0.25 + (r() - 0.5) * s * 0.07, y + (r() - 0.5) * s * 0.1);
      g.lineTo(x + j * s * 0.25 + (r() - 0.5) * s * 0.09, y + s * 0.92 + (r() - 0.5) * s * 0.1);
      g.stroke();
    }
    if (marks === 5) {
      g.beginPath();
      g.moveTo(x - s * 0.13, y + s * (0.68 + r() * 0.12));
      g.lineTo(x + s * 0.92, y + s * (0.16 + r() * 0.12));
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  const pic = film ? film.at(film.about.loop ? 0.2 : 0.55) : me.curl[1];
  const S = film ? Math.min(3.3, 300 / (film.box[2] - film.box[0]), 262 / (film.box[3] - film.box[1])) : 4;
  person(g, pic, cx, 566, S, { dark: '#0F0C0A', k: 0.62 });
  P.fill(-6, 572, w + 12, 54, mix(faded(d.accent, 0.3), BONE, 0.14), 0.01);
  P.line(`${numText(recap.reps)} REPS IN ALL`, cx, d.second ? 597 : 608, 27, INK, { max: w - 60, r: 0.01 });
  if (d.second) P.line(`then ${d.second.name}, ${numText(d.second.reps)}`, cx, 616, 19, INK, { font: BRUSH, max: w - 60, r: 0.01, bold: 0.6 });
  return { ...P, slot: 'reps', spots: [[-60, -165, 1.8], [80, 20, 1.9], [0, 180, 1.7]] };
}

// ============================================================================
// 5. PRs. They've got your picture up.
// ============================================================================
export function prs(d) {
  const { recap, me, unit, name } = d;
  const n = recap.prCount;
  if (!n) return rematch(d);
  const paper = '#BDA87C';
  const P = sheet('prs', paper, d.k);
  const { g, w } = P;
  const cx = w / 2;
  P.frame(16, INK, 4, 8, 1);
  P.block('WANTED', cx, 78, w - 76, 82, INK);
  P.line(n === 1 ? 'FOR BREAKING A RECORD' : `FOR BREAKING ${n} RECORDS`, cx, 146, 24, RED, { max: w - 76 });
  // the photo: against the wall with the heights on it
  const [x0, y0, pw, ph] = [58, 160, w - 116, 262];
  const back = '#8D8064';
  P.fill(x0, y0, pw, ph, INK);
  P.fill(x0 + 5, y0 + 5, pw - 10, ph - 10, back);
  g.save();
  g.beginPath();
  g.rect(x0 + 5, y0 + 5, pw - 10, ph - 10);
  g.clip();
  for (let i = 0; i < 8; i++) {
    const y = y0 + 26 + i * 32;
    P.rule(x0, y, x0 + pw, y, mix(back, INK, i % 2 ? 0.28 : 0.5), i % 2 ? 1 : 2);
    if (i % 2 === 0) [x0 + 12, x0 + pw - 12].forEach((x, k) => (k && i < 2 && recap.jumps[0]) || P.line(String(6.5 - i / 2).replace('.5', '½'), x, y - 4, 15, mix(back, INK, 0.62), { font: TYPED, align: k ? 'right' : 'left' }));
  }
  P.dots(x0, y0, pw, ph, mix(back, INK, 0.5), (x, y) => clamp((y - 60) / 340) * 0.5, { step: 6 });
  const S = 6.6;
  const who = me.face.smug;
  person(g, who, cx, y0 + ph + (who.foot - who.t) * S - 214, S, { k: 0.5, light: '#D6C8A6' });
  const plate = (name || 'You').toUpperCase();
  const bw = Math.min(pw - 30, 34 + widthOf(plate, 26));
  P.fill(cx - bw / 2, y0 + ph - 50, bw, 38, INK, -0.02);
  P.line(plate, cx, y0 + ph - 22, 26, BONE, { max: bw - 20, r: -0.02 });
  g.restore();
  const heavy = recap.heaviest;
  const list = recap.jumps.length ? recap.jumps.slice(0, 3).map((q) => [q.name, `${fmtW(q.from)} to ${fmtW(q.to)}`]) : recap.prs.length ? recap.prs.slice(0, 3).map((x) => [x.name, `${x.big} ${x.small}`]) : heavy ? [[heavy.name, `${fmtW(heavy.weight)} × ${heavy.reps}`]] : [];
  list.forEach(([a, b], i) => {
    const y = 452 + i * 27;
    const bwid = P.line(b, w - 38, y, 20, RED, { align: 'right', max: 118 });
    const aw = P.line(a, 38, y, 17, INK, { font: TYPED, align: 'left', max: w - 76 - bwid - 14 });
    g.strokeStyle = mix(paper, INK, 0.5);
    g.lineWidth = 1.2;
    g.setLineDash([1.5, 4]);
    g.beginPath();
    g.moveTo(38 + aw + 5, y - 3);
    g.lineTo(w - 38 - bwid - 5, y - 3);
    g.stroke();
    g.setLineDash([]);
  });
  const y1 = 452 + (list.length - 1) * 27 + 18;
  P.rule(38, y1, w - 38, y1, INK, 2);
  const mid = (y1 + 640) / 2;
  P.block('REWARD', cx, mid - 14, 196, 44, INK);
  P.line('more weight next month', cx, mid + 36, 25, INK, { font: BRUSH });
  const j = recap.jumps[0];
  if (j) P.stamp([`+${fmtW(j.gain)} ${unit}`.toUpperCase(), 'biggest jump'], x0 + pw - 22, y0 + 40, RED, { size: 23, r: 0.16, a: 0.92 });
  return { ...P, slot: 'prs', core: [0.80, 0.73, 0.58], spots: [[0, -262, 1.8], [0, -80, 1.9], [60, 130, 1.8]] };
}
// (a month without one)
function rematch(d) {
  const { recap, me, unit } = d;
  const paper = mix(RED, '#5C5346', 0.16);
  const P = sheet('prs', paper, d.k);
  const { g, w, h } = P;
  const cx = w / 2;
  P.dots(0, 160, w, h - 160, mix(paper, INK, 0.75), (x, y) => clamp(y / 480) * 0.7, { step: 8 });
  P.frame(15, INK, 4, 8, 1);
  P.block('REMATCH', cx + 3, 89, w - 72, 92, INK);
  P.block('REMATCH', cx, 86, w - 72, 92, BONE);
  P.line('no PRs this month. the weights got lucky', cx, 160, 23, LOUD, { font: BRUSH, max: w - 64 });
  person(g, me.box[0], cx, 552, 6);
  P.fill(-6, 530, w + 12, 112, BONE, -0.012);
  const top = recap.heaviest;
  P.line(top ? `${fmtW(top.weight)} ${unit}${top.reps > 1 ? ` × ${top.reps}` : ''}`.toUpperCase() : 'NEXT MONTH', cx, 582, 42, RED, { max: w - 70 });
  P.line(top ? `the heaviest you went: ${top.name}` : 'same wall, same time', cx - 18, 611, 20, INK, { font: BRUSH, max: w - 116, bold: 0.4 });
  return { ...P, slot: 'prs', spots: [[0, -250, 1.8], [0, -40, 1.8], [0, 250, 1.8]] };
}

// ============================================================================
// 6. The inspection: more ink where there was more work
// ============================================================================
const flip = (p) => p.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${-x} ${y}`);
const HOT = ['#4C574D', '#6F4C36', '#97351F', '#B5602B', '#CDA04C'];
export function muscles(d) {
  const { recap } = d;
  const paper = '#26322B';
  const P = sheet('muscles', paper, d.k);
  const { g, w, h } = P;
  const cx = w / 2;
  const chalk = mix(paper, BONE, 0.72);
  g.globalAlpha = 0.5;
  for (let x = 2; x <= w; x += 18) P.rule(x, 0, x, h, mix(paper, BONE, 0.16), 0.7);
  for (let y = 6; y <= h; y += 18) P.rule(0, y, w, y, mix(paper, BONE, 0.16), 0.7);
  g.globalAlpha = 1;
  P.frame(16, chalk, 1.6);
  const most = recap.ranked[0][1];
  const level = (m) => {
    const v = (recap.muscles[m] || 0) / most;
    return v <= 0.05 ? 0 : v < 0.3 ? 1 : v < 0.55 ? 2 : v < 0.85 ? 3 : 4;
  };
  P.line(`DAMAGE REPORT, ${recap.name}`.toUpperCase(), cx, 46, 18, LOUD, { font: TYPED, max: w - 72, bold: 0.4 });
  const [m1, s1] = recap.ranked[0];
  P.block(muscleLabel(m1).toUpperCase(), cx, 84, w - 72, 52, HOT[4]);
  P.line(`took the most of it: ${numText(Math.round(s1))} sets`, cx, 136, 23, BONE, { font: BRUSH });
  const Z = 0.98;
  ['front', 'back'].forEach((key, i) => {
    const b = BODY[key];
    g.save();
    g.translate(cx + (i ? 1 : -1) * 80, 152);
    g.scale(Z, Z);
    g.fillStyle = mix(paper, BONE, 0.2);
    [...b.skin.flatMap((p) => [p, flip(p)]), b.head].forEach((p) => g.fill(new Path2D(p)));
    b.groups.forEach((q) => {
      const n = level(q.m);
      g.fillStyle = n ? HOT[n] : mix(paper, BONE, 0.34);
      q.parts.forEach((p) => [p, flip(p)].forEach((z) => g.fill(new Path2D(z))));
    });
    g.restore();
  });
  const rest = recap.ranked.slice(1, 4);
  rest.forEach(([m, v], i) => {
    const x = cx + (i - (rest.length - 1) / 2) * 104;
    P.line(String(Math.round(v)), x, 584, 34, HOT[Math.max(2, level(m))], { max: 96 });
    P.line(muscleLabel(m), x, 604, 20, LOUD, { font: BRUSH, max: 98 });
  });
  return { ...P, slot: 'muscles', core: [0.62, 0.62, 0.55], spots: [[0, -235, 1.8], [-80, -60, 1.8], [70, 240, 1.8]] };
}

// ============================================================================
// (sometimes) The one you left out
// ============================================================================
const TRY = { Chest: 'BENCH PRESS', Back: 'ROWS', Shoulders: 'LATERAL RAISES', Quads: 'SQUATS', 'Hamstrings/Glutes': 'DEADLIFTS', Biceps: 'CURLS', Triceps: 'PUSHDOWNS', Core: 'PLANKS', Calves: 'CALF RAISES' };
// the bits you tear off (some of them have been: that's in the alley's picture of this one)
function tabs(P, paper, list) {
  const { g, w, h } = P;
  const TY = h - 100;
  const tw = w / list.length;
  P.rule(0, TY, w, TY, mix(paper, INK, 0.6), 1.2);
  list.forEach((t, i) => {
    g.save();
    g.translate((i + 0.5) * tw, (TY + h) / 2 - 1);
    g.rotate(-Math.PI / 2);
    let s = 17;
    while (widthOf(t, s) > h - TY - 20 && s > 7) s -= 0.5;
    g.font = `${s}px ${STENCIL}`;
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.fillText(t, 0, s * 0.36);
    g.restore();
  });
}
// (a month where nothing got left out)
function found(d) {
  const { recap } = d;
  const paper = '#C9C2AF';
  const P = sheet('missing', paper, d.k);
  const { g, w } = P;
  const cx = w / 2;
  P.block('FOUND', cx, 58, w - 72, 72, INK, { sq: 1.9 });
  P.line('Every muscle, alive and well.', cx, 116, 18, INK, { font: TYPED, max: w - 84 });
  const [pw, ph] = [222, 206];
  g.save();
  g.translate(cx, 234);
  g.rotate(-0.012);
  g.fillStyle = INK;
  g.fillRect(-pw / 2, -ph / 2, pw, ph);
  g.beginPath();
  g.rect(-pw / 2 + 6, -ph / 2 + 6, pw - 12, ph - 12);
  g.clip();
  g.fillStyle = '#A39B89';
  g.fillRect(-pw / 2, -ph / 2, pw, ph);
  P.dots(-pw / 2, -ph / 2, pw, ph, '#6B6456', (x, y) => clamp(0.1 + y / ph) * 0.5, { step: 6 });
  ['front', 'back'].forEach((key, i) => {
    const b = BODY[key];
    g.save();
    g.translate(i ? 52 : -52, -98);
    g.scale(0.5, 0.5);
    g.fillStyle = '#34302A';
    [...b.skin.flatMap((p) => [p, flip(p)]), b.head].forEach((p) => g.fill(new Path2D(p)));
    g.fillStyle = RED;
    b.groups.forEach((q) => q.parts.forEach((p) => [p, flip(p)].forEach((z) => g.fill(new Path2D(z)))));
    g.restore();
  });
  g.restore();
  P.block('ALL OF THEM', cx, 370, 246, 42, RED);
  P.line('Not one of them skipped.', cx, 417, 18, INK, { font: TYPED });
  P.line(`${recap.sets} sets between them.`, cx, 440, 18, INK, { font: TYPED });
  tabs(P, paper, ['CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'QUADS', 'CORE', 'CALVES']);
  return { ...P, slot: 'missing', core: [0.84, 0.82, 0.76], spots: [[0, -220, 1.8], [0, -40, 1.9], [40, 230, 1.8]] };
}
export function missing(d) {
  const { recap } = d;
  if (!recap.missing) return found(d);
  const { name: m, sets, last } = recap.missing;
  const paper = '#C9C2AF';
  const P = sheet('missing', paper, d.k);
  const { g, w, h } = P;
  const cx = w / 2;
  P.block('MISSING', cx, 58, w - 56, 72, INK);
  const one = ['Chest', 'Back', 'Core'].includes(m);
  P.line(`Have you seen ${one ? (m === 'Back' ? 'this back' : `this ${m.toLowerCase()}`) : `these ${muscleLabel(m).toLowerCase()}`}?`, cx, 116, 19, INK, { font: TYPED, max: w - 60 });
  // the photo: a bad photocopy, close up on what's gone
  const view = BODY.back.groups.some((q) => q.m === m) && !['Chest', 'Quads', 'Biceps', 'Core', 'Shoulders'].includes(m) ? 'back' : 'front';
  const b = BODY[view];
  const parts = b.groups.filter((q) => q.m === m).flatMap((q) => q.parts.flatMap((p) => [p, flip(p)]));
  const xs = [];
  const ys = [];
  parts.join(' ').replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => (xs.push(+x), ys.push(+y), ''));
  const [bx, by] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const [pw, ph] = [222, 206];
  const zoom = Math.min(2.2, 172 / Math.max(Math.max(...xs) - Math.min(...xs), (Math.max(...ys) - Math.min(...ys)) * 1.05));
  g.save();
  g.translate(cx, 234);
  g.rotate(-0.012);
  g.fillStyle = INK;
  g.fillRect(-pw / 2, -ph / 2, pw, ph);
  g.beginPath();
  g.rect(-pw / 2 + 6, -ph / 2 + 6, pw - 12, ph - 12);
  g.clip();
  g.fillStyle = '#8E8778';
  g.fillRect(-pw / 2, -ph / 2, pw, ph);
  P.dots(-pw / 2, -ph / 2, pw, ph, '#625C50', (x, y) => clamp(0.2 + y / ph) * 0.5, { step: 6 });
  g.scale(zoom, zoom);
  g.translate(-bx, -by);
  g.fillStyle = '#34302A';
  [...b.skin.flatMap((p) => [p, flip(p)]), b.head].forEach((p) => g.fill(new Path2D(p)));
  b.groups.forEach((q) => {
    if (q.m === m) return;
    g.fillStyle = '#585247';
    q.parts.forEach((p) => [p, flip(p)].forEach((z) => g.fill(new Path2D(z))));
  });
  // cut out of the picture, with a dotted line where it was
  parts.forEach((p) => {
    const z = new Path2D(p);
    g.fillStyle = paper;
    g.fill(z);
    g.strokeStyle = RED;
    g.lineWidth = 2.4 / zoom;
    g.setLineDash([6 / zoom, 4 / zoom]);
    g.stroke(z);
  });
  g.restore();
  g.setLineDash([]);
  const who = muscleLabel(m).toUpperCase();
  P.block(who, cx, 370, Math.min(w - 60, who.length * 34), 42, RED);
  const inMonth = last && last >= recap.start;
  const n = Math.round(sets);
  P.line(!last ? (sets >= 0.5 ? 'Only ever seen helping out.' : 'Never been seen in here.') : inMonth ? `Last seen ${dateText(last, 'en-US', { weekday: 'long' })} the ${ordinal(last.getDate())}.` : `Last seen in ${dateText(last, 'en-US', { month: 'long' })}.`, cx, 417, 18, INK, { font: TYPED, max: w - 56 });
  P.line(n < 1 ? 'No sets all month.' : `${n} ${plural(n, 'set')} all month.`, cx, 440, 18, INK, { font: TYPED });
  tabs(P, paper, Array(8).fill(TRY[m]));
  return { ...P, slot: 'missing', core: [0.84, 0.82, 0.76], spots: [[0, -220, 1.8], [0, -40, 1.9], [40, 230, 1.8]] };
}

// ============================================================================
// 7. The squad, biggest name first
// ============================================================================
// (nobody else was in it. You don't get walked to this one: it's just there, at the end)
function alone(d) {
  const { me } = d;
  const paper = '#B3A27C';
  const P = sheet('squad', paper, d.k);
  const { g, w, h } = P;
  const cx = w / 2;
  P.block('HELP WANTED', cx, 66, w - 60, 60, INK, { sq: 2.2 });
  P.line('one person can only lift so much', cx, 128, 24, INK, { font: BRUSH, max: w - 60 });
  P.dots(0, 200, w, 340, mix(paper, INK, 0.42), (x, y) => clamp(1.2 - Math.hypot((x - cx) / 1.1, y - 170) / 210) * 0.5, { step: 8 });
  const it = thing('piano');
  const ground = 494;
  const S = Math.min(3.7, (w - 60) / it.w);
  person(g, me.strain, cx, ground, S, { light: '#E4D6B4' });
  g.save();
  g.translate(cx + 4, ground - 55 * S);
  g.rotate(-0.05);
  g.imageSmoothingEnabled = false;
  g.drawImage(flatOf(it, INK).c, (-it.w * S) / 2 + 4, -it.h * S + 4, it.w * S, it.h * S);
  g.drawImage(inked(it, INK, '#E4D6B4', 0.6).c, (-it.w * S) / 2, -it.h * S, it.w * S, it.h * S);
  g.restore();
  P.fill(-6, 500, w + 12, 78, INK, 0.012);
  P.block('START A SQUAD', cx, 528, w - 84, 32, LOUD, { r: 0.012, sq: 2.2 });
  P.line('ask around in the Squad tab', cx - 6, 566, 21, LOUD, { font: BRUSH, r: 0.012 });
  return { ...P, h, slot: 'squad', spots: [[0, -250, 1.8], [0, 0, 1.8], [0, 250, 1.8]] };
}
export function squad(d) {
  const { crew, mates } = d;
  if (!crew) return alone(d);
  const rows = crew.rows.slice(0, 6);
  const paper = '#2C2325';
  const P = sheet('squad', paper, d.k);
  const { g, w, h } = P;
  const cx = w / 2;
  P.dots(0, 300, w, h - 300, mix(paper, RED, 0.6), (x, y) => clamp(y / 420) * 0.42, { step: 8 });
  P.line(`${d.recap.name} LEAGUE`.toUpperCase(), cx, 52, 36, BONE, { max: w - 60 });
  P.line(crew.me.place === 1 ? 'you ran the squad' : 'the squad, biggest name first', cx, 78, 23, BONE, { font: BRUSH });
  // the group photo
  const [x0, y0, pw, ph] = [28, 92, w - 56, 236];
  const back = '#6E5A44';
  P.fill(x0, y0, pw, ph, BONE);
  P.fill(x0 + 5, y0 + 5, pw - 10, ph - 10, back);
  g.save();
  g.beginPath();
  g.rect(x0 + 5, y0 + 5, pw - 10, ph - 10);
  g.clip();
  P.rays(x0, y0, pw, ph, mix(back, BONE, 0.12), cx, y0 + 150, 18, { from: 10, spin: 0.1 });
  P.dots(x0, y0, pw, ph, mix(back, INK, 0.7), (x, y) => clamp((y - 30) / 250) * 0.62, { step: 6 });
  const where = rows.length === 2 ? [[-56, 3.6], [64, 3.2]] : [[0, 3.7], [-74, 3], [78, 3], [-126, 2.55], [126, 2.55]];
  const floor = y0 + ph - 14;
  [...rows.keys()].reverse().forEach((i) => {
    const m = mates[i];
    if (!m || !where[i]) return;
    const [dx, s] = where[i];
    person(g, m, cx + dx, floor + (i ? -Math.floor((i + 1) / 2) * 6 : 6), s, { k: 0.5, light: '#DCC9A2' });
    if (!i) {
      // whoever was first
      const top = floor + 6 - (m.foot - m.t) * s;
      g.save();
      g.translate(cx + dx, top - 8);
      g.rotate(-0.08);
      g.fillStyle = INK;
      g.beginPath();
      [[-24, 6], [-27, -15], [-13, -3], [0, -21], [13, -3], [27, -15], [24, 6]].forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.lineWidth = 5;
      g.strokeStyle = INK;
      g.stroke();
      g.fillStyle = '#C69A3E';
      g.fill();
      g.restore();
    }
  });
  g.restore();
  const first = (r) => (r.isMe ? 'You' : String(r.name || 'Athlete').split(' ')[0]).toUpperCase().slice(0, 12);
  const H = rows.length > 4 ? [44, 30, 25, 21, 19, 17] : [52, 36, 29, 25];
  const W = [w - 64, 234, 196, 166, 148, 138];
  const under = 21;
  const spare = 268 - rows.reduce((a, _, i) => a + H[i] + under, 0);
  const more = Math.min(14, Math.max(0, spare / rows.length));
  let y = 346 + Math.max(0, (spare - more * rows.length) / 2);
  rows.forEach((r, i) => {
    P.block(first(r), cx, y + H[i] / 2, Math.min(W[i], first(r).length * H[i] * 0.86), H[i], r.isMe ? '#CDA04C' : BONE);
    P.line(`${r.pts} ${plural(r.pts, 'point')}${r.wins ? `, ${r.wins} ${plural(r.wins, 'week')} won` : ''}`, cx, y + H[i] + 15, 18, LOUD, { font: BRUSH });
    y += H[i] + under + more;
  });
  return { ...P, slot: 'squad', core: [0.70, 0.64, 0.54], spots: [[0, -260, 1.8], [-20, -110, 1.8], [0, 80, 1.8]] };
}

// ============================================================================
// 8. Employee of the month
// ============================================================================
export function title(d) {
  const { recap, me } = d;
  const paper = mix('#7A2C1D', '#5C5346', 0.1);
  const P = sheet('title', paper, d.k);
  const { g, w } = P;
  const cx = w / 2;
  P.dots(0, 260, w, 368, mix(paper, INK, 0.7), (x, y) => clamp(y / 460) * 0.6, { step: 8 });
  P.frame(14, BONE, 3, 7, 1);
  P.block('EMPLOYEE', cx, 56, w - 72, 42, BONE);
  P.block('OF THE MONTH', cx, 97, w - 72, 24, BONE);
  const [x0, y0, pw, ph] = [62, 122, w - 124, 270];
  const back = '#97825A';
  P.fill(x0 + 5, y0 + 6, pw, ph, INK);
  P.fill(x0, y0, pw, ph, '#C9B684');
  P.fill(x0 + 7, y0 + 7, pw - 14, ph - 14, INK);
  P.fill(x0 + 10, y0 + 10, pw - 20, ph - 20, back);
  g.save();
  g.beginPath();
  g.rect(x0 + 10, y0 + 10, pw - 20, ph - 20);
  g.clip();
  P.rays(x0, y0, pw, ph, mix(back, BONE, 0.2), cx, y0 + 140, 16, { from: 10, spin: 0.2 });
  P.dots(x0, y0, pw, ph, mix(back, INK, 0.6), (x, y) => clamp((y - 70) / 300) * 0.55, { step: 6 });
  const S = 6.9;
  const who = me.face.normal;
  person(g, who, cx, y0 + ph + (who.foot - who.t) * S - 238, S, { k: 0.56 });
  g.restore();
  // what they call you: on a strip of tape, in marker
  const tw = w - 60;
  g.save();
  g.translate(cx, 412);
  g.rotate(-0.028);
  g.fillStyle = 'rgba(15,10,7,0.5)';
  g.fillRect(-tw / 2 + 3, -25, tw, 58);
  g.fillStyle = '#CDBF98';
  g.beginPath();
  g.moveTo(-tw / 2, -29);
  g.lineTo(tw / 2, -29);
  [-20, -12, -3, 6, 15, 24, 29].forEach((yy, i) => g.lineTo(tw / 2 + (i % 2 ? 4 : -2), yy));
  g.lineTo(-tw / 2, 29);
  [22, 13, 4, -5, -14, -22].forEach((yy, i) => g.lineTo(-tw / 2 + (i % 2 ? 4 : -3), yy));
  g.fill();
  g.restore();
  P.line(recap.job.title, cx, 427, 46, '#1B2036', { font: MARKER, max: tw - 26, r: -0.028 });
  // why, over two lines if it has to be
  const words = recap.job.why.split(' ');
  const lines = [''];
  words.forEach((t) => {
    const next = `${lines[lines.length - 1]} ${t}`.trim();
    if (widthOf(next, 23, BRUSH) > w - 70 && lines[lines.length - 1]) lines.push(t);
    else lines[lines.length - 1] = next;
  });
  lines.forEach((t, i) => P.line(t, cx, 480 + i * 24 + (lines.length === 1 ? 10 : 0), 23, LOUD, { font: BRUSH, max: w - 60 }));
  P.rule(40, 530, w - 40, 530, mix(paper, BONE, 0.5), 1.2);
  const facts = [recap.streakBest > 1 && [String(recap.streakBest), 'day best streak'], recap.topDayCount > 1 && [String(recap.topDayCount), recap.topDay]].filter(Boolean);
  facts.forEach(([a, b], i) => {
    const x = cx + (i - (facts.length - 1) / 2) * 144;
    P.line(a, x, 572, 38, '#CDA04C', { max: 90 });
    P.line(b, x, 593, 20, LOUD, { font: BRUSH, max: 136 });
  });
  return { ...P, slot: 'title', spots: [[0, -240, 1.8], [0, -60, 1.9], [30, 110, 1.8]] };
}
