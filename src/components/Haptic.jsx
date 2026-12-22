// ============================================================================
// HAPTIC: a real tap you can feel on iPhone. Safari has no vibration API, but a
// native switch ticks when a finger flips it (since iOS 26.5 it has to be a real
// finger: a script can't do it any more). So the buttons worth feeling carry an
// invisible switch on top: your tap flips it, the phone ticks, and the tap still
// reaches the button underneath. Nothing at all on phones that can vibrate.
// The button it sits in needs `relative` (and should not be tiny).
// ============================================================================
import { canVibrate } from '../lib/feedback.js';

const isApple = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const useSwitch = isApple && !canVibrate;

export function Haptic() {
  if (!useSwitch) return null;
  return (
    <input
      type="checkbox"
      // eslint-disable-next-line react/no-unknown-property
      switch=""
      aria-hidden="true"
      tabIndex={-1}
      onChange={() => {}}
      className="forge-haptic"
    />
  );
}
