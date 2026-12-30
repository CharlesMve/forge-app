// ============================================================================
// YOUR MONTH IS UP: a look down the alley, with you in the flashlight, where you'll
// see it (Today, for the first two weeks, and under a finished month in the calendar)
// ============================================================================
import { useMemo } from 'react';
import { Play } from 'lucide-react';
import { avatarOf, myDefaultAvatar } from '../club/clubData.js';
import { monthName } from '../lib/recap.js';
import { useCutOuts } from './PasteUp.jsx';

const PX = 2;
export function RecapCard({ month, profile, build, onPlay, className = '' }) {
  const look = useMemo(() => avatarOf(profile) || myDefaultAvatar(profile.avatarColor), [profile.avatar, profile.avatarV, profile.avatarColor]); // eslint-disable-line react-hooks/exhaustive-deps
  const [you] = useCutOuts([{ look, build, pose: 'flex', frame: 2 }]);
  const name = monthName(month);
  return (
    <button type="button" onClick={() => onPlay(month)} className={`rec-card vexel-tap ${className}`} aria-label={`Play your ${name} recap`}>
      <span className="rec-card-dark" aria-hidden="true" />
      {you && (
        <span className="rec-card-you" aria-hidden="true" style={{ width: (you.r - you.l) * PX, height: (you.b - you.t) * PX }}>
          <img src={you.url} alt="" draggable={false} style={{ width: you.w * PX, height: you.h * PX, left: -you.l * PX, top: -you.t * PX }} />
        </span>
      )}
      <span className="rec-card-say">
        <b style={{ '--n': name.length }}>{name}</b>
        <span>
          <Play /> Your recap’s up
        </span>
      </span>
    </button>
  );
}
