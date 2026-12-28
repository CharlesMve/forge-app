// The metal you've earned for something, as a small cup
import { DayIcon } from './DayIcon.jsx';

export function TierMark({ tier, size = 22 }) {
  if (!tier) return null;
  return (
    <span title={tier.name} className="inline-flex">
      <DayIcon emoji={tier.medal} size={size} />
    </span>
  );
}
