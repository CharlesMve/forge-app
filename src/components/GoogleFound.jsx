// That Google is on another account already, and there are workouts on this phone: what happens to them?
import { useState } from 'react';
import { Copy, X } from 'lucide-react';
import { Sheet } from './Sheet.jsx';

const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function GoogleFound({ workouts, weighIns, code, busy, onMove, onClose, showToast }) {
  const [out, setOut] = useState(false);
  const what = workouts ? many(workouts, 'workout') : many(weighIns, 'weigh-in');
  const copy = () => {
    navigator.clipboard?.writeText(code).then(() => showToast('Code copied'), () => {});
  };
  return (
    <Sheet onClose={busy ? () => {} : onClose} label="You already have an account" className="p-5 pt-6 space-y-4">
      {(close) => (
        <>
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-extrabold text-[21px] leading-[26px] tracking-tight pt-2">{out ? `Leave out ${what}?` : 'You already have a Vexel account'}</h3>
            {!busy && (
              <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
          {out ? (
            <>
              <p className="text-[15px] text-zinc-400">You can still get them back with this code. Save it first.</p>
              {code && (
                <div className="vexel-code-row">
                  <span className="vexel-code select-text">{code}</span>
                  <button onClick={copy} className="vexel-code-btn vexel-tap" aria-label="Copy code">
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              )}
              <button disabled={busy} onClick={() => onMove(false)} className="press w-full min-h-[54px] font-extrabold text-[16.5px]">
                {busy ? '…' : 'Leave them out'}
              </button>
              <button disabled={busy} onClick={() => setOut(false)} className="press steel w-full min-h-[50px] font-bold text-[15.5px]">Back</button>
            </>
          ) : (
            <>
              <p className="text-[15px] text-zinc-400">That Google account is connected to it. This phone has {what} too. Add {workouts + weighIns === 1 ? 'it' : 'them'}?</p>
              <button disabled={busy} onClick={() => onMove(true)} className="press w-full min-h-[54px] font-extrabold text-[16.5px]">
                {busy ? '…' : `Add ${what}`}
              </button>
              <button disabled={busy} onClick={() => setOut(true)} className="press steel w-full min-h-[50px] font-bold text-[15.5px]">Leave {workouts + weighIns === 1 ? 'it' : 'them'} out</button>
              <p className="text-[13.5px] text-zinc-500 text-center">Your plans, Plates and avatar will be the ones on that account.</p>
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
