// Local storage fallback keys (keeps onboarding & workouts intact offline)
export const LOCAL_PROFILE_KEY = 'forge_profile_v2';
export const LOCAL_WORKOUTS_KEY = 'forge_workouts_v2';
export const LOCAL_BW_KEY = 'forge_bw_v2';
export const LOCAL_SESSION_KEY = 'forge_session_v2';
export const LOCAL_REST_KEY = 'forge_rest_v2';
export const readLocalJSON = (key, fallback = null) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};
export const writeLocalJSON = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
};
export const removeLocalKey = (key) => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
};
// Restores the rest timer only if it hasn't already run out
export const readSavedRest = () => {
  const saved = readLocalJSON(LOCAL_REST_KEY, null);
  if (saved && Number(saved.restEndTime) > Date.now()) {
    return { restEndTime: Number(saved.restEndTime), restTotalSec: Number(saved.restTotalSec) || 120 };
  }
  return { restEndTime: null, restTotalSec: 120 };
};

// The Workouts wheel spins in on its own at most once every 2 hours, so opening
// the tab mid-session (music on) stays quiet and still.
const WHEEL_AUTOSPIN_KEY = 'forge_wheel_autospin_v1';
export const WHEEL_AUTOSPIN_EVERY_MS = 2 * 60 * 60 * 1000;
export const lastWheelAutoSpin = () => Number(readLocalJSON(WHEEL_AUTOSPIN_KEY, 0)) || 0;
export const wheelAutoSpinDue = (now = Date.now()) => now - lastWheelAutoSpin() >= WHEEL_AUTOSPIN_EVERY_MS;
export const markWheelAutoSpin = (now = Date.now()) => writeLocalJSON(WHEEL_AUTOSPIN_KEY, now);
export const resetWheelAutoSpin = () => removeLocalKey(WHEEL_AUTOSPIN_KEY);
