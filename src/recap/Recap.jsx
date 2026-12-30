// ============================================================================
// THE MONTHLY RECAP: a dark alley, a flashlight, and a wall with your month on it.
// (What's on the posters: posters.js. How you find them: show.js. How light lands
// on things: torch.js.) It's a file of its own that loads the first time you play one.
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Share2, X } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { useWakeLock } from '../hooks/useWakeLock.js';
import { prefersReducedMotion } from '../hooks/useCountUp.js';
import { loadPlates, loadWall, warmWall } from './alley.js';
import { castFilm, castMates, castMe } from './cast.js';
import { loadFonts } from './kit.js';
import { ambience, NOISE } from './noise.js';
import * as PRINT from './posters.js';
import { makeShow } from './show.js';
import { gasOf, makeSign } from './sign.js';
import { makeTorch } from './torch.js';

export const warm = warmWall;
const breathe = () => new Promise((r) => setTimeout(r, 0));
const PANEL = 176; // what's under the wall at the end: a line, two buttons and one more
const LONG = { bill: 6, days: 7.5, weight: 6.5, reps: 6.5, prs: 7.5, muscles: 6.5, missing: 6.5, squad: 7, title: 7 }; // seconds, if you don't tap

export default function Recap({ recap, crew = null, bodies = {}, look, name = '', unit, accent, soundEnabled = true, onClose }) {
  const root = useRef(null);
  const canvas = useRef(null);
  const show = useRef(null);
  const air = useRef(null);
  const bars = useRef(null);
  const [spot, setSpot] = useState(null); // { at, wall, open }, once it's up
  const [count, setCount] = useState(0);
  const [held, setHeld] = useState(false);
  const [off, setOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [oops, setOops] = useState(false);
  const [pic, setPic] = useState(null); // for when there's no share sheet
  const ears = useRef(soundEnabled);
  ears.current = soundEnabled;
  useWakeLock(true);
  useEffect(() => () => pic && URL.revokeObjectURL(pic), [pic]);

  // the light goes off, and then you're out
  const leaving = useRef(false);
  const leave = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    if (show.current && ears.current) NOISE.click();
    air.current?.end();
    setOff(true);
    setTimeout(() => onClose(), show.current ? 260 : 0);
  }, [onClose]);

  // ---------------------------------------------------------------- printing, pasting, and finding your flashlight
  useEffect(() => {
    let over = false;
    let raf = 0;
    let torch = null;
    let k = 1;
    const still = prefersReducedMotion();
    const inset = (edge) => parseFloat(getComputedStyle(root.current).getPropertyValue(`padding-${edge}`)) || 0;
    const fit = () => {
      const r = root.current.getBoundingClientRect();
      show.current?.size(r.width, r.height, k, inset('top') + 48, PANEL + inset('bottom'));
    };
    // as sharp as the phone can take: about two million dots, and fewer if it struggles
    const best = () => {
      const r = root.current.getBoundingClientRect();
      return Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2.4e6 / Math.max(1, r.width * r.height)));
    };
    const quiet = () => air.current?.quiet(document.hidden);
    const lost = (e) => {
      e.preventDefault();
      if (!over) onClose(true);
    };
    const c = canvas.current;
    c.addEventListener('webglcontextlost', lost);
    document.addEventListener('visibilitychange', quiet);
    if (ears.current) air.current = ambience();
    (async () => {
      const top = recap.most.find((l) => l.reps > 0);
      const list = [['bill', 1], ['days', 1], ['weight', recap.volume > 0], ['reps', top], ['prs', 1], ['muscles', recap.ranked.length > 0 && recap.ranked[0][1] > 0], ['missing', recap.missing || recap.sessions >= 4], ['squad', crew], ['title', 1], ['squad', !crew]].filter((x) => x[1]).map((x) => x[0]);
      const film = top ? castFilm(top.id, look, 3200) : null;
      const [art, plates, eng] = await Promise.all([loadWall(), loadPlates(list), import('../club/ClubView.js'), loadFonts()]);
      const me = await castMe(eng, look);
      const d = { recap, crew, me, name, unit, accent, k: 2, top, second: recap.most.find((l) => l !== top && l.reps > 0), film: null, mates: [] };
      if (crew) d.mates = await castMates(eng, crew.rows.slice(0, 5).map((x) => (x.isMe ? look : bodies[x.uid]?.look ? { ...bodies[x.uid].look, build: bodies[x.uid].build ?? 1 } : null)));
      if (film) d.film = await film;
      if (over) return;
      torch = makeTorch(c, art);
      const posters = [];
      for (const which of list) {
        await breathe();
        if (over) return;
        const p = PRINT[which](d);
        torch.hang(p.slot, p.c, plates[p.slot], p.core);
        // (it's up: hand the paper back, phones only have so much room)
        p.c.width = p.c.height = 0;
        posters.push({ slot: p.slot, spots: p.spots, long: LONG[p.slot], extra: p.slot === 'squad' && !crew });
      }
      await breathe();
      if (over) return;
      torch.sign(makeSign(recap.name.toUpperCase()), gasOf(accent));
      show.current = makeShow(torch, {
        posters, still, haptic: triggerHaptic,
        noise: (what, i) => ears.current && NOISE[what]?.(i),
        onAt: (s) => {
          setSpot(s);
          air.current?.hum(s.wall);
        },
      });
      k = best();
      fit();
      setCount(posters.filter((p) => !p.extra).length);
      show.current.begin();
      let last = 0;
      let slow = 0;
      let seen = 0;
      let cuts = 0;
      const tick = (ms) => {
        raf = requestAnimationFrame(tick);
        const dt = last ? (ms - last) / 1000 : 0.016;
        last = ms;
        if (leaving.current) return;
        show.current.frame(dt);
        const bar = bars.current?.querySelector('.now i');
        if (bar) bar.style.transform = `scaleX(${show.current.part().toFixed(3)})`;
        // a phone that can't keep up gets fewer dots
        if (dt < 0.2 && cuts < 2 && seen++ > 20) {
          slow = slow * 0.96 + dt * 0.04;
          if (seen > 90 && slow > 0.026) {
            cuts += 1;
            seen = 0;
            slow = 0;
            k *= 0.76;
            fit();
          }
        }
      };
      raf = requestAnimationFrame(tick);
    })().catch(() => !over && onClose(true));
    const resized = () => {
      if (!show.current) return;
      k = Math.min(k, best());
      fit();
    };
    window.addEventListener('resize', resized);
    return () => {
      over = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resized);
      document.removeEventListener('visibilitychange', quiet);
      c.removeEventListener('webglcontextlost', lost);
      air.current?.end();
      air.current = null;
      show.current = null;
      torch?.end();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------- fingers: tap on, tap back, flick either way, hold to stop, drag to point the light
  const press = useRef(null);
  const where = (e) => {
    const r = root.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top, r.width];
  };
  const hold = useCallback((on) => {
    setHeld(on);
    show.current?.hold(on);
  }, []);
  const down = (e) => {
    if (!show.current || e.button > 0 || press.current || e.target.closest('button, .rc-pic')) return;
    const [x, y] = where(e);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = { id: e.pointerId, x, y, lx: x, vx: 0, t0: e.timeStamp, at: e.timeStamp, drag: false, held: false };
    p.timer = setTimeout(() => {
      if (p.drag) return;
      p.held = true;
      hold(true);
    }, 260);
    press.current = p;
  };
  const move = (e) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    const [x, y] = where(e);
    const now = e.timeStamp;
    p.vx = 0.5 * p.vx + (0.5 * ((x - p.lx) * 1000)) / Math.max(4, now - p.at);
    p.lx = x;
    p.at = now;
    if (!p.drag && Math.hypot(x - p.x, y - p.y) > 9) {
      p.drag = true;
      clearTimeout(p.timer);
      if (!p.held) hold(true);
      p.held = true;
    }
    if (p.drag) show.current?.point(x, y);
  };
  const up = (e) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    clearTimeout(p.timer);
    if (p.held) hold(false);
    const s = show.current;
    if (!s) return;
    if (p.drag) {
      s.letGo();
      if (e.timeStamp - p.t0 < 340 && Math.abs(p.lx - p.x) > 44 && Math.abs(p.vx) > 260 && !s.onWall()) s.go(p.vx < 0 ? 1 : -1);
    } else if ((!p.held || e.timeStamp - p.t0 < 260) && e.type !== 'pointercancel') {
      // (a quick tap's a tap, even if the phone was too busy to notice it was quick)
      if (s.onWall()) s.pick(p.x, p.y);
      else {
        const [, , w] = where(e);
        triggerHaptic(5);
        s.go(p.x < w * 0.28 && spot?.open < 0 ? -1 : 1);
      }
    }
  };
  useEffect(() => {
    const key = (e) => {
      if (e.key === 'Escape') leave();
      else if (e.key === 'ArrowRight' || (e.key === ' ' && !e.target.closest?.('button'))) show.current?.go(1);
      else if (e.key === 'ArrowLeft') show.current?.go(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [leave]);

  // ---------------------------------------------------------------- the wall if you're at the wall, the poster if you're on one
  const share = async () => {
    if (busy || !spot) return;
    setBusy(true);
    setOops(false);
    try {
      const blob = await show.current.picture(spot.wall ? -1 : spot.open >= 0 ? spot.open : Math.min(spot.at, count - 1));
      const file = new File([blob], `vexel-${recap.monthKey}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }
      setPic(URL.createObjectURL(blob));
    } catch {
      setOops(true);
    } finally {
      setBusy(false);
    }
  };

  const goal = recap.weeks > 0 ? (recap.weeksHit === recap.weeks ? (recap.weeks === 1 ? 'You hit your weekly goal.' : `You hit your goal all ${recap.weeks} weeks.`) : recap.weeksHit > 0 ? `You hit your goal ${recap.weeksHit} of ${recap.weeks} weeks.` : `That was ${recap.name}. Next one’s wide open.`) : `That was ${recap.name}.`;
  const at = spot ? (spot.at >= count ? count : spot.at) : 0;
  const inWall = spot?.wall || spot?.open >= 0;
  return (
    <div
      ref={root} role="dialog" aria-modal="true" aria-label={`${recap.name} recap`} className={`rc ${spot ? 'lit' : ''} ${held ? 'held' : ''} ${off ? 'off' : ''} ${inWall ? 'at-wall' : ''}`}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}
    >
      <canvas ref={canvas} aria-hidden="true" />
      {!spot && <p className="rc-wait">Finding your flashlight</p>}
      <div className="rc-top">
        <div className="rc-bars" ref={bars} aria-hidden="true">
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={spot && !inWall && i === spot.at ? 'now' : ''}>
              <i style={{ transform: `scaleX(${i < at ? 1 : 0})` }} />
            </span>
          ))}
        </div>
        <div className="rc-tools">
          <p>{spot?.wall ? '' : spot?.open >= 0 ? 'Tap to go back to the wall' : at === 0 ? 'Tap for the next one, drag to aim' : at >= count ? '' : recap.label}</p>
          {spot && !spot.wall && at < count + (spot.open >= 0 ? 1 : 0) && (
            <button type="button" onClick={share} disabled={busy} aria-label="Share this poster">
              <Share2 />
            </button>
          )}
          <button type="button" onClick={leave} aria-label="Close recap">
            <X />
          </button>
        </div>
      </div>
      {spot?.wall && (
        <div className="rc-end">
          <p className="rc-say">
            <b>{goal}</b>
            <br />
            {oops ? 'Couldn’t make the picture that time. Try again.' : 'Tap a poster to go back to it.'}
          </p>
          <div>
            <button type="button" className="press" onClick={share} disabled={busy}>
              <Share2 /> {busy ? 'Making it…' : 'Share the wall'}
            </button>
            <button type="button" className="press steel" onClick={leave}>
              Done
            </button>
          </div>
          <button type="button" className="rc-again" onClick={() => show.current.again()}>
            <RotateCcw /> Play it again
          </button>
        </div>
      )}
      <p className="sr-only">
        {`${recap.label}: ${recap.sessions} workouts over ${recap.days} days, ${Math.round(recap.volume).toLocaleString('en-US')} ${unit} moved, ${recap.reps} reps, ${recap.prCount} PRs. ${goal} ${recap.job.title}: ${recap.job.why}`}
      </p>
      {pic && (
        <div className="rc-pic">
          <img src={pic} alt={`${recap.name} posters`} />
          <button type="button" className="press steel" onClick={() => setPic(null)}>
            Close
          </button>
        </div>
      )}
    </div>
  );
}
