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
