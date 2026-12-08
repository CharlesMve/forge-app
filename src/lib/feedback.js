// ============================================================================
// SAFE WEB AUDIO API CHIMES (iOS SAFARI FRIENDLY)
// ============================================================================
let sharedAudioCtx = null;
export const playTone = (freq = 784, duration = 0.14, type = 'sine', volume = 0.14) => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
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
export const playCelebrationChord = () => {
  playTone(523.25, 0.14, 'triangle', 0.12);
  setTimeout(() => playTone(659.25, 0.14, 'triangle', 0.12), 90);
  setTimeout(() => playTone(783.99, 0.22, 'triangle', 0.14), 180);
};
export const triggerHaptic = (pattern = 10) => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
      return;
    }
    // iPhone fallback (iOS 18+): Safari has no vibration API, but toggling a native
    // <input switch> plays the system tap haptic. Must run inside a tap handler.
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
