// ============================================================================
// A NUMBER COUNTING UP. Only the number is drawn again as it counts, not the
// screen it's on.  <Count to={42} duration={900} delay={80} show={(v) => …} />
// ============================================================================
import { useCountUp } from '../hooks/useCountUp.js';

export function Count({ to, duration = 900, delay = 0, show = Math.round }) {
  return <>{show(useCountUp(to, { duration, delay }))}</>;
}
