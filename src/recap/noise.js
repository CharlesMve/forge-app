// ============================================================================
// WHAT IT SOUNDS LIKE DOWN THERE: a switch, your own feet, water, something in the
// pipes, and the sign. Tiny synths like the rest of the app's sounds
// (lib/feedback.js), all of them in a big empty space.
// ============================================================================
import { audioCtx } from '../lib/feedback.js';

let hiss = null;
let hall = null;
const room = (ctx) => {
  if (hall?.context === ctx) return hall;
  // a long brick tunnel: noise, dying away, with the top knocked off it
  const len = Math.floor(ctx.sampleRate * 1.9);
  const b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let low = 0;
    for (let i = 0; i < len; i++) {
      const k = i / len;
      low += ((Math.random() * 2 - 1) - low) * (0.55 - 0.42 * k);
      d[i] = low * (1 - k) ** 3.2 * (i < 400 ? i / 400 : 1);
    }
  }
  const conv = ctx.createConvolver();
  conv.buffer = b;
  const wet = ctx.createGain();
  wet.gain.value = 0.75;
  conv.connect(wet);
  wet.connect(ctx.destination);
  hall = conv;
  return hall;
};
const burst = (len, peak, { f = 1800, to = f, q = 0.8, type = 'bandpass', rough = 0, late = 0, wet = 0.5, attack = 0.004 } = {}) => {
  try {
    const ctx = audioCtx();
    if (!ctx) return;
    if (!hiss || hiss.sampleRate !== ctx.sampleRate) {
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + late;
    const s = ctx.createBufferSource();
    const b = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = hiss;
    s.loop = true;
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    b.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    if (rough) for (let x = attack; x < len; x += 0.012 + Math.random() * 0.03) g.gain.linearRampToValueAtTime(peak * (0.25 + Math.random() * 0.9), t + x);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b);
    b.connect(g);
    g.connect(ctx.destination);
    if (wet) {
      const w = ctx.createGain();
      w.gain.value = wet;
      g.connect(w);
      w.connect(room(ctx));
    }
    s.start(t, Math.random() * 0.4);
    s.stop(t + len + 0.02);
  } catch {
    // no sound, then
  }
};
const tone = (f, len, peak, { type = 'sine', to = f, late = 0, wet = 0.5, wobble = 0, attack = 0.004 } = {}) => {
  try {
    const ctx = audioCtx();
    if (!ctx) return;
    const t = ctx.currentTime + late;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (wobble) for (let x = 0.05; x < len; x += 0.07) o.frequency.linearRampToValueAtTime((f + (to - f) * (x / len)) * (1 + (Math.random() - 0.5) * wobble), t + x);
    else o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(ctx.destination);
    if (wet) {
      const w = ctx.createGain();
      w.gain.value = wet;
      g.connect(w);
      w.connect(room(ctx));
    }
    o.start(t);
    o.stop(t + len + 0.02);
  } catch {
    // no sound, then
  }
};
const drop = (late = 0, loud = 1) => {
  const f = 900 + Math.random() * 700;
  tone(f, 0.05, 0.06 * loud, { to: f * 1.7, late, wet: 1.6 });
  tone(f * 0.72, 0.09, 0.036 * loud, { to: f * 1.2, late: late + 0.035, wet: 1.6 });
};

export const NOISE = {
  // the switch on the flashlight
  click: () => {
    burst(0.018, 0.2, { f: 3200, q: 1.4, wet: 0.25 });
    burst(0.014, 0.13, { f: 2100, q: 1.4, late: 0.045, wet: 0.25 });
  },
  step: (i = 0) => {
    burst(0.07, 0.3, { f: i ? 240 : 205, to: 120, q: 0.7, type: 'lowpass', wet: 0.7 });
    burst(0.09, 0.07, { f: 2300, to: 1200, q: 0.6, late: 0.02, rough: 1, wet: 0.5 });
  },
  groan: () => {
    tone(92, 1.25, 0.075, { type: 'sawtooth', to: 71, wobble: 0.07, attack: 0.22, wet: 1.1 });
    tone(187, 1.0, 0.018, { type: 'triangle', to: 150, wobble: 0.12, attack: 0.3, late: 0.08, wet: 1.4 });
  },
  fizz: () => burst(0.34, 0.05, { f: 5200, to: 2600, q: 1, rough: 1, wet: 0.3 }),
  smack: (i = 0) => {
    burst(0.05, 0.2, { f: 900 + i * 160, to: 420, q: 0.8, wet: 0.4 });
    tone(170 + i * 20, 0.07, 0.12, { to: 110, wet: 0.4 });
  },
  scuttle: () => {
    for (let i = 0; i < 13; i++) burst(0.016, 0.07 + Math.random() * 0.05, { f: 3600 + Math.random() * 1600, q: 3, late: 0.05 + i * 0.062 + Math.random() * 0.02 + (i > 5 ? 0.45 : 0), wet: 0.9 });
    tone(2900, 0.07, 0.022, { to: 3700, late: 0.62, wet: 0.8 });
  },
  thump: () => {
    tone(58, 0.42, 0.24, { to: 38, wet: 0.5 });
    tone(58, 0.36, 0.15, { to: 38, late: 0.2, wet: 0.5 });
    [0, 0.2].forEach((late) => tone(116, 0.16, 0.07, { to: 74, late, wet: 0.5 })); // (a phone can't play the low part)
  },
  drip: () => {
    drop();
    drop(0.55, 0.7);
  },
  flutter: () => burst(0.7, 0.05, { f: 1500, to: 900, q: 0.6, rough: 1, attack: 0.08, wet: 0.3 }),
  zap: () => {
    tone(120, 0.09, 0.05, { type: 'sawtooth', wet: 0.7 });
    burst(0.05, 0.07, { f: 4200, q: 1.5, wet: 0.7 });
    tone(120, 0.05, 0.04, { type: 'sawtooth', late: 0.16, wet: 0.7 });
    burst(0.03, 0.05, { f: 5200, q: 1.5, late: 0.16, wet: 0.7 });
  },
  buzz: () => {
    tone(120, 0.05, 0.016, { type: 'sawtooth', wet: 0.4 });
    burst(0.025, 0.022, { f: 4600, q: 1.5, wet: 0.4 });
  },
  // tubes catching, one after another, and then the lot
  strike: () => {
    [0, 0.05, 0.24, 0.42].forEach((late, i) => {
      burst(0.03, 0.09, { f: 4000 + i * 300, q: 1.4, late, wet: 0.8 });
      tone(120, 0.07, 0.055, { type: 'sawtooth', late, wet: 0.7 });
    });
    tone(60, 0.9, 0.15, { late: 0.6, to: 55, wet: 0.6, attack: 0.02 });
    [220, 330, 440].forEach((f, i) => tone(f, 1.7, 0.026, { type: 'triangle', late: 0.62 + i * 0.05, wet: 1.2, attack: 0.05 }));
  },
};

// The place itself: air moving a long way off, water every few seconds, and the sign's hum once it's lit.
export function ambience() {
  const ctx = audioCtx();
  if (!ctx) return { hum: () => {}, quiet: () => {}, end: () => {} };
  let over = false;
  const all = ctx.createGain();
  all.gain.value = 0.0001;
  all.connect(ctx.destination);
  const parts = [];
  try {
    const len = ctx.sampleRate * 3;
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let low = 0;
    for (let i = 0; i < len; i++) {
      low += ((Math.random() * 2 - 1) - low) * 0.02;
      d[i] = low * 6;
    }
    // (its end runs into its start)
    for (let i = 0; i < 9000; i++) d[i] = d[i] * (i / 9000) + d[len - 9000 + i] * (1 - i / 9000);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.loop = true;
    s.loopEnd = (len - 9000) / ctx.sampleRate;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 260;
    s.connect(f);
    f.connect(all);
    s.start();
    parts.push(s);
  } catch {
    // no air, then
  }
  all.gain.linearRampToValueAtTime(0.065, ctx.currentTime + 1.6);
  let humming = null;
  let wait = 0;
  let on = true;
  const water = () => {
    if (over) return;
    if (on) drop(0, 0.5 + Math.random() * 0.5);
    wait = setTimeout(water, 2300 + Math.random() * 4800);
  };
  wait = setTimeout(water, 300);
  const fade = (g, v, sec) => {
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ctx.currentTime);
    g.gain.linearRampToValueAtTime(Math.max(0.0001, v), ctx.currentTime + sec);
  };
  return {
    hum(up) {
      if (up && !humming) {
        const g = ctx.createGain();
        g.gain.value = 0.0001;
        g.connect(ctx.destination);
        const list = [[120, 0.5], [240, 0.25], [360, 0.1]].map(([f, v]) => {
          const o = ctx.createOscillator();
          const k = ctx.createGain();
          o.type = 'sine';
          o.frequency.value = f;
          k.gain.value = v;
          o.connect(k);
          k.connect(g);
          o.start();
          return o;
        });
        humming = { g, list };
        fade(g, 0.02, 1.2);
      } else if (!up && humming) {
        const h = humming;
        humming = null;
        fade(h.g, 0, 0.4);
        setTimeout(() => h.list.forEach((o) => o.stop()), 600);
      }
    },
    quiet(q) {
      on = !q;
      fade(all, q ? 0 : 0.065, 0.4);
      if (humming) fade(humming.g, q ? 0 : 0.02, 0.4);
    },
    end() {
      if (over) return;
      over = true;
      clearTimeout(wait);
      fade(all, 0, 0.5);
      this.hum(false);
      setTimeout(() => {
        parts.forEach((p) => p.stop());
        all.disconnect();
      }, 700);
    },
  };
}
