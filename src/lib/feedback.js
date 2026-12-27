// ============================================================================
// SAFE WEB AUDIO API CHIMES (iOS SAFARI FRIENDLY)
// ============================================================================
let sharedAudioCtx = null;
const getAudioCtx = () => {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
};
export const audioCtx = getAudioCtx; // (for the recap's own noises, src/recap/noise.js)
export const playTone = (freq = 784, duration = 0.14, type = 'sine', volume = 0.14) => {
  try {
    if (!getAudioCtx()) return;
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, sharedAudioCtx.currentTime);
    gain.gain.setValueAtTime(volume, sharedAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, sharedAudioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start();
    osc.stop(sharedAudioCtx.currentTime + duration);
  } catch {
    // Gracefully ignore audio restrictions
  }
};
export const playChime = () => {
  playTone(587.33, 0.12, 'triangle', 0.15);
  setTimeout(() => playTone(880, 0.24, 'triangle', 0.16), 130);
};
// Plates landing in your wallet: a bright two-step coin blip (spending: down instead of up)
export const playCoin = (spend = false) => {
  playTone(spend ? 1318.5 : 987.77, 0.07, 'square', 0.05);
  setTimeout(() => playTone(spend ? 987.77 : 1318.5, 0.16, 'square', 0.05), 75);
};
// Kitkat purring: a slow buzz (about 26 pulses a second), breathing in and out, pitched where a phone speaker can play it
export const playPurr = () => {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const band = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(26, t);
    osc.frequency.linearRampToValueAtTime(23, t + 1.2);
    osc.frequency.linearRampToValueAtTime(27, t + 2.4);
    band.type = 'bandpass';
    band.frequency.setValueAtTime(330, t);
    band.Q.setValueAtTime(0.9, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.35);
    gain.gain.linearRampToValueAtTime(0.05, t + 1.15);
    gain.gain.linearRampToValueAtTime(0.15, t + 1.6);
    gain.gain.linearRampToValueAtTime(0.0001, t + 2.6);
    osc.connect(band);
    band.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 2.65);
  } catch {
    // Gracefully ignore audio restrictions
  }
};
export const playCelebrationChord = () => {
  playTone(523.25, 0.14, 'triangle', 0.12);
  setTimeout(() => playTone(659.25, 0.14, 'triangle', 0.12), 90);
  setTimeout(() => playTone(783.99, 0.22, 'triangle', 0.14), 180);
};
// Phones that can vibrate (Android). iPhone can't: see components/Haptic.jsx
export const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
export const triggerHaptic = (pattern = 10) => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
      return;
    }
    // iPhones before iOS 26.5: flipping a native <input switch> from a tap handler plays the system tick.
    // (Newer ones only tick for a real finger on the switch, which is what <Haptic /> is for.)
    if (typeof document === 'undefined') return;
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.head.appendChild(label);
    label.click();
    document.head.removeChild(label);
  } catch {
    // Ignore on browsers without haptics
  }
};

// ============================================================================
// GAME-FEEL SOUND DESIGN (all tiny Web Audio synths, no files)
// ============================================================================
const NOTE = (semitones) => 523.25 * Math.pow(2, semitones / 12); // from C5
const MAJOR = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

// Each completed set in an exercise plays the next note up a major scale
export const playSetPop = (setNumber = 1) => {
  const step = MAJOR[Math.min(MAJOR.length - 1, Math.max(0, setNumber - 1))];
  playTone(NOTE(step), 0.09, 'sine', 0.12);
  setTimeout(() => playTone(NOTE(step + 12), 0.07, 'triangle', 0.05), 45);
};

// Exercise finished: quick rising arpeggio
export const playExerciseComplete = () => {
  [0, 4, 7, 12].forEach((s, i) => setTimeout(() => playTone(NOTE(s), 0.14, 'triangle', 0.11), i * 70));
};

// New personal record: little fanfare
export const playPRFanfare = () => {
  const seq = [
    [7, 0], [7, 110], [7, 220], [12, 330], [16, 560], [19, 700],
  ];
  seq.forEach(([s, t]) => setTimeout(() => playTone(NOTE(s), s === 19 ? 0.42 : 0.13, 'triangle', 0.13), t));
};

// Rest countdown tick (last 3 seconds)
export const playTick = (high = false) => playTone(high ? 1046.5 : 880, 0.05, 'square', 0.035);

// ============================================================================
// SPLIT WHEEL SOUNDS: a soft wooden clicker instead of a beep
// ============================================================================
let clickNoise = null;
let lastClickAt = 0;

// One peg passing the flapper: a short filtered "tk" with a little woody body.
// Fast spins are thinned out so they purr instead of buzzing.
export const playWheelClick = (accent = false) => {
  try {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - lastClickAt < 55) return;
    lastClickAt = nowMs;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    if (!clickNoise) {
      const len = Math.floor(ctx.sampleRate * 0.025);
      clickNoise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = clickNoise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    }
    const src = ctx.createBufferSource();
    src.buffer = clickNoise;
    src.playbackRate.value = 0.92 + Math.random() * 0.16;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = accent ? 1500 : 1250;
    band.Q.value = 1.4;
    const hiss = ctx.createGain();
    hiss.gain.value = 0.16;
    src.connect(band);
    band.connect(hiss);
    hiss.connect(ctx.destination);
    src.start(t);

    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(accent ? 560 : 480, t);
    body.frequency.exponentialRampToValueAtTime(240, t + 0.03);
    bodyGain.gain.setValueAtTime(0.022, t);
    bodyGain.gain.exponentialRampToValueAtTime(0.0005, t + 0.04);
    body.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    body.start(t);
    body.stop(t + 0.05);
  } catch {
    // Gracefully ignore audio restrictions
  }
};

// The wheel lands: a soft two-note marimba "bloop"
export const playWheelLand = () => {
  playTone(392, 0.16, 'sine', 0.045);
  setTimeout(() => playTone(587.33, 0.22, 'sine', 0.038), 70);
};
