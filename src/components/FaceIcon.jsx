import { createContext, useContext } from 'react';
import { AVATAR_COLORS } from '../constants.js';

// ============================================================================
// FACE ICON: someone's Club avatar face wherever they show up (leaderboard,
// feed, trash talk, live, duel, notifications...). Anyone who hasn't made an
// avatar yet keeps their initials on their colour.
// The app provides everyone's faces by uid (FaceContext), so call sites only
// pass who it is.
// ============================================================================
export const FaceContext = createContext({});
export const useFaces = () => useContext(FaceContext);

const initialsOf = (n) => String(n || 'A').replace(' (Demo)', '').trim().slice(0, 2).toUpperCase() || 'A';

export function FaceIcon({ uid, name, color, face: faceProp = null, className = '', square = false, children = null, title }) {
  const faces = useContext(FaceContext);
  const face = faceProp || (uid ? faces[uid] : null) || null;
  const shape = square ? 'rounded-2xl' : 'rounded-full';
  return (
    <div className={`relative ${shape} font-bold flex items-center justify-center flex-shrink-0 ${color || AVATAR_COLORS[0]} ${className}`} title={title}>
      {face ? (
        <span className={`forge-face ${shape}`} aria-hidden="true">
          <img src={face} alt="" draggable={false} />
        </span>
      ) : (
        initialsOf(name)
      )}
      {children}
    </div>
  );
}
