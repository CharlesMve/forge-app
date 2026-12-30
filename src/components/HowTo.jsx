// ============================================================================
// HOW TO DO IT: your own avatar does the lift, on the bench or machine it's done
// on, with two or three tips under it. Opens from the lift you're on, from its
// history, and from the exercise picker.
//   useHowTo()      -> open(lift), for anything inside the app
//   <HowToButton>   shows up only for lifts that have a demo, or a line on how it's done
// ============================================================================
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Info, Play, X } from 'lucide-react';
import { avatarOf, myDefaultAvatar } from '../club/clubData.js';
import { filmLift, frameFor, howTo, repAt } from '../lib/howTo.js';
import { triggerHaptic } from '../lib/feedback.js';
import { MuscleTags } from './MuscleTags.jsx';
import { PrepHow, PrepTag } from './PrepHow.jsx';
import { Sheet } from './Sheet.jsx';
import { LookContext } from './Trophies.jsx';
import '../styles/howto.css';

const HowToContext = createContext(null);
export const useHowTo = () => useContext(HowToContext);

export function HowToProvider({ profile, gains, children }) {
  const [lift, setLift] = useState(null);
  const mine = useMemo(() => avatarOf(profile), [profile.avatar, profile.avatarV]); // eslint-disable-line react-hooks/exhaustive-deps
  const build = Math.round((Number.isFinite(gains) ? gains : 1) * 20) / 20;
  const look = useMemo(() => ({ ...(mine || myDefaultAvatar(profile.avatarColor)), build }), [mine, build, profile.avatarColor]);
  const open = useCallback((meta) => {
    triggerHaptic(8);
    setLift(meta);
  }, []);
  return (
    <LookContext.Provider value={look}>
      <HowToContext.Provider value={open}>
        {children}
        {lift && <HowToSheet key={lift.id} meta={lift} look={look} yours={Boolean(mine)} onClose={() => setLift(null)} />}
      </HowToContext.Provider>
    </LookContext.Provider>
  );
}

// `kind`: 'chip' (next to + Set), 'row' (a line in a list) or 'dot' (just the triangle)
export function HowToButton({ meta, kind = 'chip', className = '', before }) {
  const open = useHowTo();
  const video = Boolean(howTo(meta?.id));
  const told = meta?.prep?.how || meta?.how; // (in words, when there's no video)
  if (!open || !(video || told)) return null;
  const go = (e) => {
    e.stopPropagation();
    before?.();
    open(meta);
  };
  if (kind === 'dot')
    return (
      <button type="button" onClick={go} className={`ht-dot vexel-tap ${className}`} aria-label={`How to do ${meta.name}`}>
        <i className={video ? '' : 'words'}>{video ? <Play /> : <Info />}</i>
      </button>
    );
  if (kind === 'row')
    return (
      <button type="button" onClick={go} className={`ht-row rounded-2xl bg-[#1C1C21] vexel-tap ${className}`}>
        <i className={video ? '' : 'words'}>{video ? <Play /> : <Info />}</i>
        <span>
          <b>How to do it</b>
          <small>{video ? howTo(meta.id).on : told}</small>
        </span>
      </button>
    );
  return (
    <button type="button" onClick={go} className={`chip vexel-tap ${className}`}>
      {video ? <Play className="w-3.5 h-3.5" fill="currentColor" strokeWidth={2} /> : <Info className="w-4 h-4" />} How to
    </button>
  );
}

function HowToSheet({ meta, look, yours, onClose }) {
  const how = howTo(meta.id);
  return (
    <Sheet onClose={onClose} label={`How to do ${meta.name}`} z={64} className="max-h-[92dvh] overflow-y-auto overscroll-contain p-5 pt-6">
      {(close) => (
        <>
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="font-extrabold text-[20px] leading-tight text-zinc-50 text-balance">{meta.name}</h3>
              {how ? <p className="text-[14.5px] font-semibold text-zinc-400 mt-1">{how.on}</p> : meta.prepOnly ? <PrepTag className="mt-2" /> : null}
            </div>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
          {how ? (
            <>
              <Stage id={meta.id} box={how.box} look={look} name={meta.name} />
              <ul className="ht-tips">
                {how.tips.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </>
          ) : (
            <PrepHow meta={meta} />
          )}
          <div className="ht-foot">
            <MuscleTags ex={meta} />
            {how && !yours && <p>Make your avatar in the Club and this will be you.</p>}
          </div>
        </>
      )}
    </Sheet>
  );
}

const TALL = 300; // the stage, in points
const BIGGEST = 5; // one pixel of the drawing is never bigger than this many points
const SLOW = 0.4;

function Stage({ id, box, look, name }) {
  const [x0, y0, x1, y1] = box;
  const w = x1 - x0;
  const h = y1 - y0;
  const still = useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches, []);
  const [slow, setSlow] = useState(false);
  const [paused, setPaused] = useState(still);
  const [state, setState] = useState('wait'); // wait | on | off (couldn't load)
  const [size, setSize] = useState(null);
  const wrap = useRef(null);
  const canvas = useRef(null);
  const knob = useRef(null);
  const track = useRef(null);
  const p = useRef({ t: 0, u: 0, hand: false, slow: false, paused: still, shown: null, blinkAt: 2 });
  p.current.slow = slow;
  p.current.paused = paused;

  // whole pixels only, as big as fits
  useEffect(() => {
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      const k = Math.max(1, Math.floor(Math.min(((wrap.current?.clientWidth || 390) - 12) / w, (TALL - 18) / h, BIGGEST) * dpr));
      setSize({ width: (w * k) / dpr, height: (h * k) / dpr });
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [w, h]);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const show = (img) => {
      if (!img || img === p.current.shown) return;
      p.current.shown = img;
      const g = canvas.current?.getContext('2d');
      if (!g) return;
      g.clearRect(0, 0, w, h);
      g.putImageData(img, -x0, -y0);
    };
    const { film, stop } = filmLift(id, look, () => setState((s) => (s === 'on' ? s : 'on')), () => setState('off'));
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const s = p.current;
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      if (!film.about) return;
      if (!s.hand && !s.paused) {
        s.t += dt * (s.slow ? SLOW : 1);
        s.u = repAt(film.about, s.t);
      }
      const n = film.about.count;
      // a blink now and then, only while they're at the start of the rep
      const blink = s.u === 0 && !s.hand && !film.about.loop && film.frames[n] && s.t > s.blinkAt && s.t < s.blinkAt + 0.12;
      if (s.t > s.blinkAt + 0.12) s.blinkAt = s.t + 2.5 + (s.t % 1) * 3;
      show(blink ? film.frames[n] : frameFor(film, s.u));
      if (knob.current) knob.current.style.transform = `translateX(${s.u * (track.current?.clientWidth || 0)}px)`;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      stop();
    };
  }, [id, look]); // eslint-disable-line react-hooks/exhaustive-deps

  // the line under it is the rep, end to end: take hold and move them through it yourself
  const grab = (e) => {
    const r = track.current.getBoundingClientRect();
    p.current.hand = true;
    p.current.u = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  };
  const drop = () => {
    if (!p.current.hand) return;
    p.current.hand = false;
    if (!p.current.paused) p.current.t = 0;
  };

  return (
    <>
      <div className="ht-stage rounded-2xl bg-[#1C1C21]" ref={wrap} style={{ height: TALL }}>
        <button
          type="button"
          className="ht-tap"
          aria-label={paused ? 'Play' : 'Pause'}
          onClick={() => {
            triggerHaptic(5);
            setPaused((v) => !v);
          }}
        />
        <canvas ref={canvas} width={w} height={h} style={size || undefined} className={state === 'on' ? 'on' : ''} role="img" aria-label={`Your avatar doing ${name}`} />
        {state === 'off' && <p className="ht-off">Couldn’t load this one. Check your connection and open it again.</p>}
        {paused && state === 'on' && (
          <span className="ht-paused" aria-hidden="true">
            <Play fill="currentColor" />
          </span>
        )}
      </div>
      <div className="ht-under">
        <div
          className="ht-rep"
          data-no-sheet-drag
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            triggerHaptic(5);
            grab(e);
          }}
          onPointerMove={(e) => p.current.hand && grab(e)}
          onPointerUp={drop}
          onPointerCancel={drop}
          aria-hidden="true"
        >
          <div ref={track}>
            <i ref={knob} />
          </div>
        </div>
        <button
          type="button"
          className={`ht-slow vexel-tap ${slow ? 'on' : ''}`}
          aria-pressed={slow}
          onClick={() => {
            triggerHaptic(5);
            setSlow((v) => !v);
          }}
        >
          Slow
        </button>
      </div>
    </>
  );
}
