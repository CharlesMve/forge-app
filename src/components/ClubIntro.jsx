import { useEffect, useState } from 'react';
import { House, ArrowRight, Shirt, Trophy, Users, Sparkles } from 'lucide-react';
import { PLATE_SVG } from '../club/plateIcon.js';
import { triggerHaptic } from '../lib/feedback.js';

// ============================================================================
// NEW: THE CLUB. Shown once, the first time someone opens the app after the
// update. "Take me there" opens the Club tab; "Maybe later" just closes it.
// ============================================================================
const coin = { __html: PLATE_SVG };

export function ClubIntro({ onGo, onLater }) {
  const [out, setOut] = useState(false);
  const leave = (fn) => {
    if (out) return;
    triggerHaptic(8);
    setOut(true);
    setTimeout(fn, 240);
  };
  useEffect(() => {
    triggerHaptic([10, 60, 14]);
    const onKey = (e) => {
      if (e.key === 'Escape') leave(onLater);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`forge-whatsnew${out ? ' out' : ''}`} role="dialog" aria-modal="true" aria-label="New: the Club">
      <div className="forge-whatsnew-shade" onClick={() => leave(onLater)} />
      <div className="forge-whatsnew-card">
        <span className="forge-whatsnew-new">
          <Sparkles className="w-3.5 h-3.5" /> NEW TAB
        </span>
        <div className="forge-whatsnew-art" aria-hidden="true">
          <span className="forge-whatsnew-orbit a" dangerouslySetInnerHTML={coin} />
          <span className="forge-whatsnew-orbit b" dangerouslySetInnerHTML={coin} />
          <span className="forge-whatsnew-orbit c" dangerouslySetInnerHTML={coin} />
          <span className="forge-whatsnew-house">
            <House strokeWidth={2.2} />
          </span>
        </div>
        <h2>Meet the Club</h2>
        <p>Your squad now has its own pixel clubhouse. Make your avatar, bulk it up by training, and spend your 500 starting Plates on fits and gear.</p>
        <div className="forge-whatsnew-chips">
          {[
            [Shirt, 'Your avatar'],
            [Trophy, 'Quests'],
            [Users, 'Squad, live'],
          ].map(([Icon, t], i) => (
            <span key={t} style={{ animationDelay: `${380 + i * 90}ms` }}>
              <Icon /> {t}
            </span>
          ))}
        </div>
        <button className="forge-whatsnew-go forge-tap" onClick={() => leave(onGo)}>
          Take me to the Club <ArrowRight className="w-5 h-5" />
        </button>
        <button className="forge-whatsnew-later forge-tap" onClick={() => leave(onLater)}>
          Maybe later
        </button>
      </div>
    </div>
  );
}
