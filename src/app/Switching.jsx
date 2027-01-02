// ============================================================================
// GOING OVER to the account your Google is on (lib/google.js). The app waits for it.
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { LOCAL_PROFILE_KEY, readLocalJSON } from '../lib/storage.js';
import { finishMove } from '../lib/google.js';
import { DoorFrame } from './Gate.jsx';

export function Switching() {
  const [look] = useState(() => readLocalJSON(LOCAL_PROFILE_KEY, null) || {});
  const [stuck, setStuck] = useState(false);
  const [done, setDone] = useState(0);
  const busy = useRef(false);
  const go = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setStuck(false);
    try {
      await finishMove(setDone);
      window.location.reload();
    } catch (err) {
      console.error('Switching accounts:', err);
      busy.current = false;
      setStuck(true);
    }
  }, []);
  useEffect(() => {
    go();
  }, [go]);
  return (
    <DoorFrame look={look}>
      {(theme) => (
        <div className="min-h-[100dvh] relative z-[1] flex flex-col items-center justify-center text-center gap-5 px-8">
          <span className={`w-16 h-16 rounded-[22px] flex items-center justify-center ${stuck ? '' : 'animate-pulse'}`} style={{ backgroundColor: theme.accent, color: theme.fg }}>
            <Dumbbell className="w-8 h-8" />
          </span>
          <p className="text-[19px] font-extrabold" role="status">{stuck ? 'That didn’t go through' : 'Getting your account'}</p>
          {stuck ? (
            <>
              <p className="text-[15px] text-zinc-400 -mt-2 text-balance">Nothing’s lost. Check your connection and try again.</p>
              <button onClick={go} className="press min-h-[52px] px-8 font-extrabold text-[16.5px]">Try again</button>
            </>
          ) : done > 0 && done < 1 ? (
            <span className="block w-44 h-2 rounded-full bg-[#1C1C21] overflow-hidden">
              <span className="block h-full accent-bg transition-all" style={{ width: `${Math.round(done * 100)}%` }} />
            </span>
          ) : null}
        </div>
      )}
    </DoorFrame>
  );
}
