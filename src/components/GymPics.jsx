// ============================================================================
// GYM PICTURES on screen: the camera in a workout, Polaroids taped to the wall,
// and one of them up close. (What happens to a picture: app/usePics.js)
// ============================================================================
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { picDaysLeft } from '../lib/picRules.js';
import { dayText } from '../club/clubData.js';
import { Haptic } from './Haptic.jsx';
import { Sheet } from './Sheet.jsx';
import '../styles/pics.css';

// { load(uid, key), open({ uid, k, at, name, what }), myUid }
export const PicsContext = createContext(null);
export const usePicsHere = () => useContext(PicsContext);

// straight to the camera (a computer has no such thing, so it asks for a file)
function Shutter({ onFile, className = '', label, children, disabled }) {
  const input = useRef(null);
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      className={className}
      onClick={() => {
        triggerHaptic(8);
        input.current?.click();
      }}
    >
      {children}
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          onFile(f);
        }}
      />
    </button>
  );
}

// in the workout's header: a camera, then the picture you took
export function CameraButton({ pics }) {
  const [open, setOpen] = useState(false);
  if (!pics.now)
    return (
      <Shutter onFile={pics.take} disabled={pics.busy} label="Take a gym picture" className="press steel cam-btn">
        <Camera className={`w-5 h-5 ${pics.busy ? 'animate-pulse' : ''}`} strokeWidth={2.2} />
        <Haptic />
      </Shutter>
    );
  return (
    <>
      <button type="button" className="cam-got vexel-pop-in" aria-label="Your gym picture" onClick={() => { triggerHaptic(6); setOpen(true); }}>
        <img src={pics.now} alt="" />
      </button>
      {open && (
        <Sheet onClose={() => setOpen(false)} label="Your gym picture" z={60} className="pic-sheet p-5 pt-7">
          {(close) => (
            <>
              <figure className="pola big">
                <img src={pics.now} alt="Your gym picture" />
                <figcaption>Goes up when you finish</figcaption>
              </figure>
              <div className="grid grid-cols-2 gap-2.5 mt-5">
                <button onClick={() => { close(); setTimeout(pics.untake, 240); }} className="press steel min-h-[52px] font-bold text-[15.5px] flex items-center justify-center gap-2">
                  <Trash2 className="w-[18px] h-[18px]" /> Remove
                </button>
                <Shutter onFile={(f) => { if (f) pics.take(f); }} label="Take another" className="press relative min-h-[52px] font-extrabold text-[15.5px] flex items-center justify-center gap-2">
                  <Camera className="w-[18px] h-[18px]" /> Take another
                </Shutter>
              </div>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}

// on the way out: an empty Polaroid, if there isn't one yet
export function PicSlot({ pics, what = 'gym' }) {
  if (pics.now)
    return (
      <div className="pic-slot got">
        <figure className="pola mini">
          <img src={pics.now} alt="" />
        </figure>
        <span>
          <b>You were here</b>
          <small>Your squad can see it for 14 days</small>
        </span>
      </div>
    );
  return (
    <Shutter onFile={pics.take} disabled={pics.busy} label={`Take a ${what} picture`} className="pic-slot vexel-tap">
      <figure className="pola mini empty" aria-hidden="true">
        <Camera className={pics.busy ? 'animate-pulse' : ''} strokeWidth={2} />
      </figure>
      <span>
        <b>{what === 'run' ? 'Take a picture' : 'Take a gym picture'}</b>
        <small>Your squad can see it for 14 days</small>
      </span>
    </Shutter>
  );
}

// somebody's picture, once there's one to show. (Only fetched when it's about to be on screen.)
function useShot(uid, k, eager = false) {
  const here = usePicsHere();
  const box = useRef(null);
  const [near, setNear] = useState(eager);
  const [shot, setShot] = useState(null); // the picture, or 'gone'
  useEffect(() => {
    if (near || !box.current) return undefined;
    const io = new IntersectionObserver((all) => all.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '240px' });
    io.observe(box.current);
    return () => io.disconnect();
  }, [near]);
  useEffect(() => {
    if (!near || !here) return undefined;
    let on = true;
    setShot(null);
    here.load(uid, k).then(
      (d) => on && setShot(d || 'gone'),
      (e) => on && setShot(e?.status === 404 ? 'gone' : 'off')
    );
    return () => {
      on = false;
    };
  }, [near, uid, k]); // eslint-disable-line react-hooks/exhaustive-deps
  return [box, shot];
}

export function Polaroid({ uid, pic, name, what = '', caption = '', className = '' }) {
  const here = usePicsHere();
  const [box, shot] = useShot(uid, pic.k);
  if (shot === 'gone') return null;
  const ok = shot && shot !== 'off';
  return (
    <button ref={box} type="button" className={`pola ${ok ? '' : 'dark'} ${className}`} aria-label={`${name === 'You' ? 'Your' : `${name}’s`} gym picture`} onClick={(e) => { e.stopPropagation(); triggerHaptic(8); here?.open({ uid, name, what, ...pic }); }}>
      <i className="tape" aria-hidden="true" />
      {ok ? <img src={shot} alt="" className="vexel-fade" draggable={false} /> : <span className="pola-wait" />}
      {caption && <em>{caption}</em>}
    </button>
  );
}

// one of them, up close
export function PicView({ pic, isMe, onRemove, onClose }) {
  const [box, shot] = useShot(pic.uid, pic.k, true);
  const [sure, setSure] = useState(false);
  const left = picDaysLeft(pic.at);
  const day = dayText(new Date(pic.at));
  const clock = new Date(pic.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return (
    <Sheet onClose={onClose} label="Gym picture" z={62} className="pic-sheet p-5 pt-7">
      {(close) => (
        <div ref={box}>
          <button onClick={close} className="absolute right-3 top-3 z-[2] min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
          <figure className={`pola big ${shot && shot !== 'gone' && shot !== 'off' ? '' : 'dark'}`}>
            <i className="tape" aria-hidden="true" />
            {shot && shot !== 'gone' && shot !== 'off' ? <img src={shot} alt={`${pic.name} at the gym`} className="vexel-fade" /> : <span className="pola-wait">{shot === 'gone' ? 'This one’s gone' : shot === 'off' ? 'Can’t load it right now' : ''}</span>}
            <figcaption>
              {pic.name === 'You' ? 'You' : pic.name}
              {pic.what ? `, ${pic.what}` : ''}
            </figcaption>
          </figure>
          <p className="pic-when">
            {day} at {clock}. Gone in {left} day{left === 1 ? '' : 's'}.
          </p>
          {isMe &&
            (sure ? (
              <div className="grid grid-cols-2 gap-2.5 mt-3">
                <button onClick={() => setSure(false)} className="press steel min-h-[50px] font-bold text-[15px]">Keep it</button>
                <button onClick={() => onRemove(pic.k).then((ok) => ok && close())} className="min-h-[50px] rounded-xl bg-rose-500 text-white font-bold text-[15px] vexel-tap">Delete it</button>
              </div>
            ) : (
              <button onClick={() => setSure(true)} className="w-full min-h-[46px] mt-1 text-[14.5px] font-semibold text-zinc-400 flex items-center justify-center gap-2">
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            ))}
        </div>
      )}
    </Sheet>
  );
}
