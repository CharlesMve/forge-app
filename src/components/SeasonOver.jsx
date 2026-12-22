// ============================================================================
// THE SEASON IS OVER: once, the first time you open the app in a new month
// ============================================================================
import { useEffect } from 'react';
import { Trophy } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { FaceIcon } from './FaceIcon.jsx';
import { Haptic } from './Haptic.jsx';
import { Sheet } from './Sheet.jsx';

export function SeasonOver({ news, onClose, onCelebrate }) {
  const { champ, name } = news;
  useEffect(() => {
    if (champ.mine) onCelebrate();
    else triggerHaptic([14, 60, 14]);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const who = String(champ.name || '').split(' ')[0];
  return (
    <Sheet onClose={onClose} label={`${name} season results`} className="p-6 pt-8 space-y-5 text-center">
      {(close) => (
        <>
          <div className="so-cup">
            <span className="so-rays" aria-hidden="true" />
            <FaceIcon uid={champ.uid} name={champ.name} className="w-[104px] h-[104px] text-[32px] so-face" />
            <span className="so-trophy">
              <Trophy className="w-7 h-7" />
            </span>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-[27px] leading-8 font-black tracking-tight text-balance">{champ.mine ? `${name} is yours` : `${who} won ${name}`}</h3>
            <p className="text-[16px] text-zinc-400">
              {champ.pts} league points{champ.mine ? '. The trophy sits next to your name now.' : '. A new season starts today, everyone at zero.'}
            </p>
          </div>
          <button onClick={close} className="relative w-full min-h-[54px] rounded-[18px] accent-bg font-extrabold text-[17px] forge-tap">
            {champ.mine ? 'Do it again' : 'New season'}
            <Haptic />
          </button>
        </>
      )}
    </Sheet>
  );
}
