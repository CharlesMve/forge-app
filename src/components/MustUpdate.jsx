// There's a newer Vexel on the phone. The sign's been playing up, and this is the only way on
import { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { OnWall } from '../app/Wall.jsx';
import { Haptic } from './Haptic.jsx';
import { Tube } from './NeonSign.jsx';
import '../styles/getapp.css';

export function MustUpdate({ onUpdate }) {
  const [busy, setBusy] = useState(false);
  const button = useRef(null);
  useEffect(() => {
    document.activeElement?.blur?.();
    button.current?.focus?.({ preventScroll: true });
  }, []);
  return (
    <div className={`vexel-solo mu ${busy ? 'off' : ''}`} role="alertdialog" aria-modal="true" aria-label="Update Vexel">
      <div className="mu-in">
        <h1 className="sign on onb-sign" aria-label="Vexel">
          <span className="sign-board" aria-hidden="true">
            <i className="bolt tl" />
            <i className="bolt tr" />
            <i className="bolt bl" />
            <i className="bolt br" />
          </span>
          <span className="sign-sheen" aria-hidden="true" />
          <Tube text="Vexel" className="line" bad={3} />
        </h1>
        <OnWall as="p" className="w-head !text-[28px] mt-9">
          {busy ? 'Back in a second' : 'New version'}
        </OnWall>
        <OnWall as="p" className="w-note !text-[21px] mt-2">
          {busy ? ' ' : 'Update to keep going. It takes a second.'}
        </OnWall>
      </div>
      <button
        ref={button}
        disabled={busy}
        onClick={() => {
          triggerHaptic([10, 40, 14]);
          setBusy(true);
          setTimeout(onUpdate, 650);
        }}
        className="press w-full min-h-[58px] font-extrabold text-[18px] flex items-center justify-center gap-2.5"
      >
        <RotateCw className={`w-5 h-5 ${busy ? 'animate-spin' : ''}`} strokeWidth={2.6} /> {busy ? 'Updating' : 'Update'}
        <Haptic />
      </button>
    </div>
  );
}
