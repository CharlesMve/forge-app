// ============================================================================
// THE TOUR, on screen: the card that says what's new, then the real app with
// everything darkened except the one thing to tap.
//
// The dark sheet covers everything and takes every touch. The bright spot isn't
// a hole in it: a tap there is passed on to the thing underneath, so there's no
// way to scroll, drag or press anything else by accident.
// ============================================================================
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Layer } from '../app/pane.jsx';
import { Splash } from './splash/Splash.jsx';
import { ChipInArt, GiftArt, TossArt } from './splash/art.jsx';
import { TOUR, tourPutIn } from '../club/tour.js';
import { chipLeft, hasHouse, housePrice, theThing } from '../club/house.js';
import { flyCoins, bump } from '../club/coinFx.js';
import { triggerHaptic, playCoin, playTone } from '../lib/feedback.js';
import '../styles/tour.css';

const WAIT = 9000; // nothing to point at for this long: set the screen up again
const GIVE_UP = 24000;

export function ClubTour({ tour, squad, plates, house, sound }) {
  const { mode, target } = tour;
  if (mode === 'hello')
    return (
      <Splash
        must
        label="Paying for things together"
        pages={[
          {
            k: 'chip',
            tone: '#22C55E',
            title: 'Chip in together',
            body: squad ? 'The yard, the hot tub, everything for the Club: your whole squad can pay for it together now. Put in a little or a lot.' : 'The yard, the hot tub, everything for the Club: pay a little at a time now. In a squad, everybody can chip in.',
            art: (on) => <TossArt on={on} />,
          },
          { k: 'gift', tone: '#F59E0B', title: `${TOUR.gift} Plates, on us`, body: 'So you can try it right now without spending your own.', art: (on) => <GiftArt on={on} n={TOUR.gift} /> },
        ]}
        cta={{ label: 'Take the Plates' }}
        onClose={tour.go}
      />
    );
  if (mode === 'back')
    return (
      <Splash
        must
        label="Back to the tour"
        pages={[
          {
            k: 'back',
            bleed: true,
            tone: '#22C55E',
            title: 'Pick up where you left off',
            body: tourPutIn(plates.ledger) ? 'Your Plates are in. There’s one last thing to see in the Club.' : `You were about to put ${TOUR.put} Plates toward ${theThing(target)}. The ones we gave you are still there.`,
            art: (on) => <ChipInArt on={on} price={housePrice('yard')} />,
          },
        ]}
        cta={{ label: 'Keep going' }}
        onClose={tour.go}
      />
    );
  if (mode === 'go') return <Guide tour={tour} squad={squad} plates={plates} house={house} sound={sound} />;
  return null;
}

// what each step says. `next`: a button to go on with, instead of something to tap
const say = ({ id, squad, steps, amt }) => ({
  gift: { t: `+${TOUR.gift} Plates`, d: 'All yours. Let’s put some of them to use.' },
  lock: { t: 'The yard’s locked', d: 'Tap the lock.' },
  put: amt < TOUR.put ? { t: `Put in ${amt}`, d: 'That’s all it still needs, and you keep the rest.' } : { t: `Put in ${amt}`, d: 'You can put in any amount, whenever you like.' },
  in: { t: 'You’re in', d: squad ? 'Everybody in your squad can add to it. Once it’s full, it’s there for all of you.' : 'Add more whenever you like. In a squad, everybody can add to it.', next: 'Next' },
  custom: steps.includes('item') ? { t: 'Your squad has the yard', d: 'There’s more to get together. Open Customize.' } : { t: 'There’s a lot more', d: 'Open Customize.' },
  club: { t: 'Now tap Club', d: 'It’s the last one.' },
  item: { t: `Pick ${theThing(id)}`, d: 'Everything you can get has its own price.' },
  chip: { t: 'Chip in', d: 'This is where you put Plates in.' },
  bye: { t: 'So much more to get', d: 'Put Plates toward any of these, or buy one outright. It’s all right here in Customize, under Club.', next: 'Got it' },
});

function Guide({ tour, squad, plates, house, sound }) {
  const [id, setId] = useState(tour.target);
  const [steps, setSteps] = useState(tour.steps);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const step = steps[i];
  const amt = Math.min(TOUR.put, Math.max(1, chipLeft(house.chips, id)));
  const words = useMemo(() => say({ id, squad, steps, amt })[step], [id, squad, steps, amt, step]);
  const view = useRef(null);
  const spot = useRef(null);
  const hit = useRef(null);
  const note = useRef(null);
  const busy = useRef(false);
  const now = useRef({});
  now.current = { step, id, plates, sound, words };

  const pill = () => document.querySelector('.forge-pane:not([data-off]) [data-plates-pill="big"]');
  const sheetOn = (v) => v.sheet.classList.contains('on');
  const popOn = (v) => v.house.pop.classList.contains('on');
  const next = useCallback(() => {
    busy.current = false;
    setShown(false);
    setI((n) => n + 1);
  }, []);
  const finish = useCallback(() => {
    const v = view.current;
    if (v) {
      v.house.hold = false;
      v.userHold = v.club.S.t + 6;
    }
    triggerHaptic([10, 40, 14]);
    if (now.current.sound) [784, 1046.5].forEach((f, k) => setTimeout(() => playTone(f, 0.2, 'triangle', 0.08), k * 110));
    tour.end();
  }, [tour.end]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the clubhouse (its code comes with the tab)
  useEffect(() => {
    let live = true;
    import('../club/ClubView.js').then((m) => live && (view.current = m.getClubView()));
    return () => {
      live = false;
      if (view.current) view.current.house.hold = false;
    };
  }, []);

  // ---- have the right thing on screen for this step (also when you come back to it later)
  const setUp = useCallback((v) => {
    const { step: st, id: what } = now.current;
    const h = v.house;
    h.hold = true;
    const top = () => {
      if (popOn(v)) h.closePop();
      if (sheetOn(v)) v.closeSheet();
      const sc = v.root.closest('.forge-pane-scroll');
      if (sc && sc.scrollTop > 2) sc.scrollTo({ top: 0, behavior: 'smooth' });
    };
    const customize = (cat) => {
      if (popOn(v)) h.closePop();
      if (!sheetOn(v)) {
        v.cat = cat;
        v.openSheet();
      } else if (cat === 'Club' && v.cat !== 'Club') v.sheetRoot.querySelector('.cat[data-c="Club"]').click();
    };
    if (st === 'gift' || st === 'custom') top();
    if (st === 'lock') {
      top();
      v.camTarget = h.camMax();
      v.userHold = v.club.S.t + 900;
      v.kick();
    }
    if (st === 'club') customize('Hair');
    if (st === 'item') {
      customize('Club');
      if (h.pick === what) h.choose('disc' === what ? 'rods' : 'disc');
    }
    if (st === 'chip') {
      customize('Club');
      h.choose(what);
    }
    if (st === 'put') {
      if (what !== 'yard' && !popOn(v)) customize('Club');
      if (!popOn(v) || h.popId !== what) h.openPop(what);
      h.setAmt(TOUR.put);
    }
    if (st === 'bye') {
      customize('Club');
      v.optsEl.scrollTo({ top: 0, behavior: 'smooth' }); // (all of it, from the top)
    }
  }, []);

  const find = useCallback((v) => {
    const { step: st, id: what } = now.current;
    const h = v.house;
    if (st === 'gift') return pill();
    if (st === 'lock') return h.lockEl.hidden || popOn(v) || Math.abs(v.camX - h.camMax()) > 0.5 ? null : h.lockEl;
    if (st === 'put') return popOn(v) ? h.pop.querySelector('.yp-go') : null;
    if (st === 'in') return popOn(v) ? h.pop.querySelector('.yp-prog') : null;
    if (st === 'custom') return popOn(v) || sheetOn(v) ? null : v.dressBtn;
    if (!sheetOn(v)) return null;
    if (st === 'club') return v.sheetRoot.querySelector('.cat[data-c="Club"]');
    if (popOn(v)) return null;
    if (st === 'item') return v.optsEl.querySelector(`.tile[data-id="${what}"]`);
    if (st === 'chip') return v.buyBar.querySelector('.bb-go');
    return v.optsEl;
  }, []);

  // ---- follow it: the spot opens up on it once it's there and has stopped moving
  useEffect(() => {
    let raf = 0;
    let still = 0;
    let last = '';
    let set = false;
    let up = false;
    let moved = 0;
    let seen = performance.now();
    const place = (r, el) => {
      const pad = ['lock', 'bye'].includes(step) ? 0 : 7;
      const W = window.innerWidth;
      const H = window.innerHeight;
      let { left, top, right, bottom } = r;
      if (step === 'bye') {
        top = Math.min(top, view.current.sheetRoot.querySelector('.cats').getBoundingClientRect().top - 6); // (with the tabs: this is where it is)
        left = Math.max(6, left);
        right = Math.min(W - 6, right);
        bottom = Math.min(H - 8, bottom);
      }
      const box = { left: left - pad, top: top - pad, width: right - left + pad * 2, height: bottom - top + pad * 2 };
      const rad = step === 'lock' || step === 'gift' ? 30 : step === 'bye' ? 24 : Math.min(box.height / 2, (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12) + pad);
      for (const q of [spot.current, hit.current]) Object.assign(q.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: `${rad}px` });
      // the words go wherever there's more room, with the arrow on what they're about
      const n = note.current;
      const h = n.offsetHeight;
      const w = n.offsetWidth;
      const mid = box.left + box.width / 2;
      const x = Math.max(14, Math.min(W - w - 14, mid - w / 2));
      const below = box.top + box.height + 16;
      const room = step === 'put' ? 66 : 16; // (the amounts are right above: they're part of it)
      const under = step !== 'bye' && below + h < H - 24 && (box.top - h - 16 < 54 || box.top < H * 0.45);
      n.style.left = `${x}px`;
      n.style.top = `${under ? below : Math.max(14, box.top - h - room)}px`;
      n.style.setProperty('--ax', `${Math.max(22, Math.min(w - 22, mid - x))}px`);
      n.dataset.at = under ? 'under' : 'over';
    };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const v = view.current;
      if (!v || !v.attached || v.asleep || !v.E.WORLD.isReady()) return;
      if (!set) {
        set = true;
        // (somebody else just paid off what we were on our way to)
        setUp(v);
      }
      const el = find(v);
      const r = el?.getBoundingClientRect();
      const t = performance.now();
      if (!r || !r.width) {
        still = 0;
        if (step === 'in' && t - seen > 700) {
          // (your 150 paid off the last of it: the page has closed by itself)
          cancelAnimationFrame(raf);
          next();
          return;
        }
        if (t - seen > GIVE_UP) {
          cancelAnimationFrame(raf);
          tour.letGo();
        } else if (t - seen > WAIT && set !== 2) {
          set = 2;
          setUp(v);
        }
        return;
      }
      seen = t;
      const sig = [r.left, r.top, r.width, r.height].map((q) => q.toFixed(1)).join();
      still = sig === last ? still + 1 : 0;
      last = sig;
      if (up) {
        if (still === 0) place(r, el);
        return;
      }
      if (still === 1 && step === 'club') el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      if (still < 7) return;
      if (step === 'item' && moved < 4) {
        // (halfway between the tabs and the bar at the bottom, or as near as it goes)
        const at = v.optsEl.scrollTop;
        v.optsEl.scrollTop += (r.top + r.bottom) / 2 - (v.optsEl.getBoundingClientRect().top + v.buyBar.getBoundingClientRect().top) / 2;
        moved++;
        if (Math.abs(v.optsEl.scrollTop - at) > 2) {
          still = 0;
          return;
        }
      }
      up = true;
      place(r, el);
      setShown(true);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step, id, setUp, find, next, tour.letGo]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the 400: they fly in, and it moves on by itself
  const gave = useRef(false);
  useEffect(() => {
    if (!shown || step !== 'gift') return undefined;
    if (!gave.current) {
      gave.current = true;
      const from = { getBoundingClientRect: () => ({ left: window.innerWidth / 2 - 40, top: window.innerHeight * 0.62, width: 80, height: 30 }) };
      flyCoins(from, pill(), { n: 14, onLand: () => bump(pill()) });
      plates.tourGift();
      triggerHaptic([12, 50, 12, 50, 20]);
      if (sound) {
        playCoin();
        setTimeout(playCoin, 240);
      }
    }
    const t = setTimeout(next, 2900);
    return () => clearTimeout(t);
  }, [shown, step, next]); // eslint-disable-line react-hooks/exhaustive-deps

  // somebody else paid it off before you got there: on to the next thing, or that was it
  const { have } = house;
  useEffect(() => {
    const at = steps.indexOf('put');
    if (at < 0 || i > at || !hasHouse(have, id) || tourPutIn(plates.ledger)) return; // (or you did, just now)
    if (!tour.target) {
      finish();
      return;
    }
    const v = view.current;
    if (v && popOn(v)) v.house.closePop();
    setShown(false);
    setId(tour.target);
    setSteps(['custom', 'club', 'item', 'chip', 'put', 'in', 'bye']);
    setI(0);
  }, [have, id, steps, i, tour.target, finish, plates.ledger]);

  const act = useCallback(() => {
    const v = view.current;
    const { step: st, id: what } = now.current;
    if (!v || busy.current || !shown) return;
    const h = v.house;
    if (st === 'gift') return;
    busy.current = true;
    triggerHaptic(10);
    if (st === 'lock') h.openPop('yard', { amt: TOUR.put });
    if (st === 'custom') {
      v.cat = 'Hair';
      v.openSheet();
    }
    if (st === 'club' || st === 'item') find(v)?.click();
    if (st === 'chip') h.openPop(what, { amt: TOUR.put });
    if (st === 'in') h.closePop();
    if (st === 'bye') {
      finish();
      return;
    }
    if (st === 'put') {
      const got = h.putIn('tut');
      if (!got) {
        busy.current = false;
        return;
      }
      setShown(false);
      setTimeout(next, got.done ? 1700 : 1250);
      return;
    }
    next();
  }, [shown, find, finish, next]);

  // ---- nothing else can be touched or typed
  const root = useRef(null);
  useLayoutEffect(() => {
    const el = root.current;
    const stop = (e) => e.cancelable && e.preventDefault();
    el.addEventListener('touchmove', stop, { passive: false });
    el.addEventListener('wheel', stop, { passive: false });
    const key = (e) => {
      if (e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) act();
    };
    window.addEventListener('keydown', key, true);
    return () => {
      el.removeEventListener('touchmove', stop);
      el.removeEventListener('wheel', stop);
      window.removeEventListener('keydown', key, true);
    };
  }, [act]);
  const miss = () => {
    if (!shown) return;
    const el = spot.current;
    triggerHaptic(5);
    el.classList.remove('here');
    void el.offsetWidth;
    el.classList.add('here');
  };
  const tappable = shown && !words.next && step !== 'gift';
  const count = steps.filter((s) => s !== 'gift');
  return (
    <Layer>
      <div ref={root} className={`tour ${shown ? 'on' : ''}`} role="dialog" aria-modal="true" aria-label="A quick tour" onClick={miss}>
        <i ref={spot} className={`tour-spot ${tappable ? 'tap' : ''}`} aria-hidden="true" />
        <button
          ref={hit}
          className="tour-hit"
          hidden={!tappable}
          aria-label={`${words.t}. ${words.d}`}
          onClick={(e) => {
            e.stopPropagation();
            act();
          }}
        />
        <div ref={note} className="tour-note" key={step} aria-live="polite" onClick={(e) => e.stopPropagation()}>
          <b>{words.t}</b>
          <p>{words.d}</p>
          {(words.next || step !== 'gift') && (
            <div className="tour-r">
              <span className="tour-dots" aria-hidden="true">
                {count.map((s) => (
                  <i key={s} className={s === step ? 'on' : count.indexOf(s) < count.indexOf(step) ? 'was' : ''} />
                ))}
              </span>
              {words.next && (
                <button className="tour-next" onClick={act}>
                  {words.next}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </Layer>
  );
}
