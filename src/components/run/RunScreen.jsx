// ============================================================================
// A RUN THAT'S GOING: the clock up on the wall, you on the treadmill under it.
// Pause stops both. Type the distance in whenever you know it.
// ============================================================================
import { useState } from 'react';
import { ChevronDown, Pause, Play } from 'lucide-react';
import { plausible } from '../../lib/rules.js';
import { triggerHaptic } from '../../lib/feedback.js';
import { useNow } from '../../app/clock.js';
import { distUnit, fromMiles, paceText, runElapsed, timeText, toMiles } from '../../lib/runs.js';
import { OnWall } from '../../app/Wall.jsx';
import { CameraButton } from '../GymPics.jsx';
import { Haptic } from '../Haptic.jsx';
import { Tube } from '../NeonSign.jsx';
import { signText } from '../../lib/neonType.js';
import { LedNum, RunLamp } from './RunBits.jsx';
import { Treadmill } from './Treadmill.jsx';
import '../../styles/run.css';

const r2 = (n) => Math.round(n * 100) / 100;

export function RunScreen({ aw, edit, profile, look, build, accent, pics, onMinimize, onFinish, onDiscard }) {
  const du = distUnit(profile);
  const paused = Boolean(aw.run.at);
  const now = useNow(1000, !paused);
  const secs = runElapsed(aw, paused ? aw.run.at : now);
  const mi = Number(aw.run.mi) || 0;
  const [dropping, setDropping] = useState(false);
  const wide = Math.min(480, window.innerWidth);
  const tall = (window.innerHeight - 462) / 86; // what's left under the clock

  const toggle = () => {
    triggerHaptic(paused ? 14 : [10, 40, 10]);
    edit((p) => ({ ...p, run: p.run.at ? { ...p.run, paused: (p.run.paused || 0) + (Date.now() - p.run.at), at: null } : { ...p.run, at: Date.now() } }));
  };
  return (
    <div className="fixed inset-0 z-50 ws rn inked text-zinc-100 flex flex-col w-full max-w-[480px] mx-auto vexel-sheet">
      <header style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 10px), 16px)' }} className="ws-top">
        <i className="bolt l" aria-hidden="true" />
        <i className="bolt r" aria-hidden="true" />
        <div className="flex items-center gap-3">
          <button onClick={onMinimize} className="press steel w-[42px] h-[42px] flex-shrink-0 flex items-center justify-center" aria-label="Put the run away">
            <ChevronDown className="w-6 h-6" />
          </button>
          <div className="ws-title">
            <h1 style={{ fontSize: 28 }} aria-label="Run">
              <Tube text={signText('Run')} />
            </h1>
            <RunLamp run={{ secs, mi }} du={du} />
          </div>
          <button onClick={onFinish} className="press min-h-[42px] px-[18px] font-bold text-[15.5px]">
            Finish
            <Haptic />
          </button>
        </div>
      </header>

      <div className="rn-room">
        <section className={`plate rn-clock ${paused ? 'paused' : ''}`}>
          <i className="bolt tl" aria-hidden="true" />
          <i className="bolt tr" aria-hidden="true" />
          <i className="bolt bl" aria-hidden="true" />
          <i className="bolt br" aria-hidden="true" />
          <span className="led rn-time" role="timer" aria-label="Time so far">
            <b className={secs >= 3600 ? 'long' : ''}>{timeText(secs)}</b>
          </span>
          <div className="rn-pair">
            <label className="led">
              <LedNum value={mi ? r2(fromMiles(mi, du)) : ''} onChange={(v) => edit((p) => ({ ...p, run: { ...p.run, mi: v === '' ? 0 : toMiles(v, du) } }))} label={`Distance, ${du}`} max={160} decimal size={4} empty="0.0" />
              <small>{du}</small>
            </label>
            <span className="led">
              <b>{(plausible({ secs, mi }) && paceText(secs, mi, du)) || '-:--'}</b>
              <small>/{du}</small>
            </span>
          </div>
        </section>
        <div className="rn-floor">
          <Treadmill look={look} build={build} on={!paused} accent={accent} scale={Math.max(1.6, Math.min((wide - 24) / 120, tall))} />
        </div>
      </div>

      <footer className="rn-foot">
        <div className="rn-go">
          <button onClick={toggle} className={`press ${paused ? '' : 'steel'} flex-1 min-h-[60px] font-extrabold text-[18px] flex items-center justify-center gap-2.5`}>
            {paused ? <Play className="w-6 h-6 fill-current" /> : <Pause className="w-6 h-6 fill-current" />}
            {paused ? 'Keep running' : 'Pause'}
            <Haptic />
          </button>
          <CameraButton pics={pics} />
        </div>
        <div className="text-center">
          {!dropping ? (
            <OnWall as="button" onClick={() => setDropping(true)} className="w-note min-h-[44px] px-4">
              Drop this run
            </OnWall>
          ) : (
            <div className="niche inline-flex items-center gap-2.5 pl-4 pr-2 py-2 vexel-pop-in">
              <span className="text-[14px] text-rose-400 font-bold">Nothing gets saved</span>
              <button onClick={onDiscard} className="min-h-[40px] px-4 rounded-xl bg-rose-500 text-white text-[14px] font-bold">
                Drop it
              </button>
              <button onClick={() => setDropping(false)} className="min-h-[40px] px-3 rounded-xl bg-[#1C1C21] text-zinc-200 text-[14px] font-semibold">
                Keep
              </button>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
