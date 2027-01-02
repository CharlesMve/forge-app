// ============================================================================
// TAB 5: THE CLUB. The squad's pixel-art clubhouse: everyone's avatar lives
// here, trains when they train, gets buff (or loses it) with their real
// training, sleeps at night and acts out the squad's trash talk. Your Plates
// sit at the top, quests under the house.
// Only your squad lives here (once they've made their avatar); without a
// squad, the club regulars keep you company.
// Loaded on demand (it's the heaviest screen), and the clubhouse keeps living
// between visits.
// ============================================================================
import { squadTitle } from '../lib/squads.js';
import { Bend } from '../lib/glass/bend.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { House } from 'lucide-react';
import { tapPoint } from '../components/splash/Splash.jsx';
import { TabHeader } from '../components/TabHeader.jsx';
import { getClubView, RESIDENT, faceOf } from './ClubView.js';
import { usePane } from '../app/pane.jsx';
import { memberGains, avatarOf, myDefaultAvatar, avatarHex, fromLbs, toLbs, shortLift, talkFacts } from './clubData.js';
import { roomFor, hasHouse } from './house.js';
import { useFaces } from '../components/FaceIcon.jsx';
import { isLive } from '../components/LiveTraining.jsx';
import { ClubQuests, Plate } from './ClubQuests.jsx';
import { ClubSplash } from './ClubSplash.jsx';
import { triggerHaptic } from '../lib/feedback.js';

export { faceOf };

const first = (n) => String(n || 'Athlete').trim().split(/\s+/)[0].slice(0, 12);
const listNames = (names) => (names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

// Your Plates, counting up when they change
function PlatesPill({ value, onClick, small = false }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const a = from.current;
    from.current = value;
    if (a === value) return undefined;
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setShown(value);
      return undefined;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 900);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(a + (value - a) * e));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    // let the flying coins land first
    const t = setTimeout(() => (raf = requestAnimationFrame(step)), value > a ? 650 : 0);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [value]);
  const inner = (
    <>
      <Plate className="vexel-plates-ic" />
      <b>{shown.toLocaleString('en-US')}</b>
    </>
  );
  // the collapsed bar is one big button already: there it's just a label
  if (small) {
    return (
      <span className="vexel-plates-pill small" data-plates-pill="compact" aria-label={`${value} Plates`}>
        {inner}
      </span>
    );
  }
  return (
    <button className="vexel-plates-pill glass cap vexel-tap" onClick={onClick} data-plates-pill="big" aria-label={`${value} Plates. Open Customize`}>
      <Bend />
      {inner}
    </button>
  );
}

export default function ClubTab({
  onOpenSettings,
  isCloudSynced,
  profile,
  myUid,
  myGains,
  myLive,
  myLastWorkoutAt,
  myLastPR,
  myBest,
  myWeek,
  myStreak = 0,
  myLastWorkoutName = '',
  members = [],
  champ = null, // whose trophy's on the shelf in the gym (useSquad.js)
  weekKey,
  todayKey,
  feedItems = [],
  theme,
  onSaveAvatar,
  onPerson,
  plates,
  house: squadHouse = null, // { have, total, did }: see app/useHouse.js
  splashSeen,
  onSplashSeen,
  goTab,
}) {
  const host = useRef(null);
  const viewRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('');
  const [splash, setSplash] = useState(splashSeen ? null : { from: null }); // the ? (and the first visit)
  const unit = profile.unit || 'lbs';
  const myAvatar = useMemo(() => avatarOf(profile, true), [profile.avatar, profile.avatarV]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasAvatar = Boolean(myAvatar);
  const inSquad = Boolean(profile.squadCode);
  const pane = usePane();
  const faces = useFaces();
  const house = squadHouse?.have || null;

  // ---- who's in the club, in the shape the clubhouse wants
  const data = useMemo(() => {
    const goal = Math.max(1, Number(profile.weeklyTarget) || 5);
    const me = {
      cfg: myAvatar,
      draft: myDefaultAvatar(profile.avatarColor),
      build: myGains,
      color: avatarHex(profile.avatarColor),
      live: myLive,
      lastWorkoutAt: myLastWorkoutAt || null,
      lastWorkoutName: myLastWorkoutName,
      lastPR: myLastPR ? { at: myLastPR.at, board: Math.round(myLastPR.weight || 0), short: shortLift(myLastPR.name) } : null,
      facts: talkFacts({ uid: myUid, feed: feedItems, lastWorkoutAt: myLastWorkoutAt, lastPR: myLastPR, pr: myLastPR?.weight, week: myWeek, goal, streak: myStreak }),
    };
    const board = (v) => Math.round(fromLbs(v, unit));
    const base = { me, unit, hasAvatar, inSquad, feed: feedItems, myUid, sound: profile.soundEnabled !== false };
    const myRace = Math.max(0.04, Math.min(1, myWeek / goal));
    const myPR = myBest ? [{ id: 'you', name: 'YOU', v: Math.round(myBest.v) }] : [];
    // Marcus lives here whatever happens (he's chill): he trains and talks on his own time, but he's not
    // on your boards or in your squad
    const marcus = {
      id: RESIDENT.id,
      name: RESIDENT.name,
      cfg: (({ build: _b, ...rest }) => rest)(RESIDENT.cfg),
      build: RESIDENT.cfg.build,
      color: RESIDENT.color,
      live: null,
      lastWorkoutAt: null,
      lastPR: null,
      resident: true,
    };
    // on your own: just the two of you (and the cat)
    if (!inSquad) return { ...base, cast: [marcus], ambient: [marcus.id], pr: myPR, race: { you: myRace }, note: 'Your friends move in here when you start a squad.' };
    // a squad: you + the people who've made their avatar (most recently active first)
    const others = [...members].sort((a, b) => new Date(b.lastActive || 0) - new Date(a.lastActive || 0));
    const withAvatar = others.filter((m) => avatarOf(m));
    const without = others.filter((m) => !avatarOf(m));
    const fits = roomFor(house); // (a bed each: nine in the house, twelve once there's a yard with a tent in it, and Marcus)
    const shown = withAvatar.slice(0, fits - 1);
    const now = new Date(`${todayKey}T12:00:00`);
    const weekOf = (m) => (!m.duelWeek || m.duelWeek === weekKey ? Number(m.workoutsCountWeek) || 0 : 0);
    const cast = shown.map((m) => {
      const mUnit = m.club?.unit || 'lbs';
      return {
        id: m.uid,
        name: first(m.name),
        cfg: avatarOf(m),
        build: memberGains(m, now),
        color: avatarHex(m.avatarColor),
        live: isLive(m.live) ? { active: true, name: m.live.name || '', startedAt: m.live.startedAt } : null,
        lastWorkoutAt: m.lastWorkoutAt || null,
        lastWorkoutName: m.lastWorkoutName || '',
        // (`lastActive` until they're on a version that says)
        seenAt: Number(m.seenAt) || new Date(m.lastActive || 0).getTime() || 0,
        here: Boolean(m.here),
        facts: talkFacts({ uid: m.uid, feed: feedItems, lastWorkoutAt: m.lastWorkoutAt, lastPR: m.lastPR, pr: m.lastPR ? fromLbs(toLbs(Number(m.lastPR.weight) || 0, mUnit), unit) : 0, week: weekOf(m), goal: Number(m.weeklyTarget) || 0, streak: Number(m.streak) || 0 }),
        lastPR: m.lastPR?.at ? { at: m.lastPR.at, board: Math.round(fromLbs(toLbs(Number(m.lastPR.weight) || 0, mUnit), unit)), short: shortLift(m.lastPR.name) } : null,
      };
    });
    const counts = { you: myWeek, ...Object.fromEntries(shown.map((m) => [m.uid, weekOf(m)])) };
    const top = Math.max(goal, ...Object.values(counts));
    const race = Object.fromEntries(Object.entries(counts).map(([id, n]) => [id, Math.max(0.04, n / top)]));
    const pr = [
      ...myPR,
      ...shown.filter((m) => m.club?.best?.v > 0).map((m) => ({ id: m.uid, name: first(m.name).toUpperCase(), v: board(Number(m.club.best.v)) })),
    ];
    const hidden = withAvatar.length - shown.length;
    const notes = [];
    if (without.length) notes.push(`${listNames(without.map((m) => first(m.name)))} ${without.length === 1 ? 'hasn’t' : 'haven’t'} made ${without.length === 1 ? 'an avatar' : 'their avatars'} yet.`);
    if (hidden > 0) notes.push(`${hidden} more ${hidden === 1 ? 'member isn’t' : 'members aren’t'} in the clubhouse. There’s room for ${fits}${hasHouse(house, 'yard') ? '' : ', and 12 once you unlock the yard'}.`);
    if (!others.length) notes.push('Your squad moves in here once they join with your code.');
    return { ...base, cast: [...cast, marcus], ambient: [marcus.id], pr, race, champ, note: notes.join(' ') };
  }, [champ, inSquad, myAvatar, hasAvatar, profile.avatarColor, profile.weeklyTarget, profile.soundEnabled, unit, myGains, myLive, myLastWorkoutAt, myLastPR, myBest, myWeek, members, weekKey, todayKey, feedItems, myUid, myStreak, myLastWorkoutName, house]);

  // ---- boot (after the first paint, so the tab appears at once) and attach
  const dataRef = useRef(data);
  dataRef.current = data;
  // what's open in the Club, and how many workouts everybody's put in toward the rest
  const houseRef = useRef(null);
  const people = useMemo(
    () => Object.fromEntries([[myUid, { name: first(profile.displayName), face: faces.me || faces[myUid], hex: avatarHex(profile.avatarColor) }], ...members.map((m) => [m.uid, { name: first(m.name), face: faces[m.uid], hex: avatarHex(m.avatarColor) }])]),
    [myUid, profile.displayName, profile.avatarColor, members, faces]
  );
  houseRef.current = [house || {}, { me: myUid, total: squadHouse?.total || 0, did: squadHouse?.did || [], people, scope: profile.squadCode || 'me', known: squadHouse?.known, seen: squadHouse?.seen, onSeen: squadHouse?.sawIt }];
  useEffect(() => {
    let alive = true;
    let r2 = 0;
    let t = 0;
    const go = () => {
      if (!alive || !host.current) return;
      const v = getClubView();
      viewRef.current = v;
      v.onStatus = setStatus;
      v.setTheme(theme);
      v.house.setHouse(...houseRef.current);
      v.setData(dataRef.current);
      v.attach(host.current);
      setReady(true);
    };
    // two frames: the header and the card placeholder are on screen before the engine starts
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => {
        t = setTimeout(go, 0);
      });
    });
    return () => {
      alive = false;
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
      clearTimeout(t);
      const v = viewRef.current;
      if (v) {
        v.onStatus = null;
        v.detach();
      }
    };
  }, []);

  useEffect(() => {
    if (ready) viewRef.current?.house.setHouse(...houseRef.current);
  }, [ready, squadHouse, people, profile.squadCode]);
  // tap somebody: their page (Marcus and Kitkat have a card right there)
  useEffect(() => {
    if (viewRef.current) viewRef.current.onPerson = onPerson;
  }, [ready, onPerson]);

  useEffect(() => {
    if (ready) viewRef.current?.setData(data);
  }, [ready, data]);

  useEffect(() => {
    if (ready) viewRef.current?.setAsleep(!pane.active);
  }, [ready, pane.active]);

  // the clubhouse is this tab's moving picture: the page's drifting background holds still meanwhile
  useEffect(() => {
    if (!pane.active) return undefined;
    document.documentElement.classList.add('club-tab-on');
    return () => document.documentElement.classList.remove('club-tab-on');
  }, [pane.active]);

  useEffect(() => {
    if (ready) viewRef.current?.setTheme(theme);
  }, [ready, theme]);

  useEffect(() => {
    if (ready) viewRef.current?.setWallet({ balance: plates.balance, owned: plates.owned, started: plates.started });
  }, [ready, plates.balance, plates.owned, plates.started]);

  const platesRef = useRef(plates);
  platesRef.current = plates;
  useEffect(() => {
    const v = viewRef.current;
    if (!ready || !v) return;
    v.onSave = (look, face) => onSaveAvatar(look, face, false);
    v.onCreate = (look, face) => onSaveAvatar(look, face, true);
    v.onBuy = (id) => platesRef.current.buy(id);
  }, [ready, onSaveAvatar]);

  // coins fly to whichever balance is on screen (the big header, or the bar once you've scrolled)
  const coinTarget = () => {
    const compact = (pane.scroller()?.scrollTop || 0) > 74;
    return document.querySelector(`[data-plates-pill="${compact ? 'compact' : 'big'}"]`) || document.querySelector('[data-plates-pill]');
  };
  const openCustomize = () => {
    triggerHaptic(6);
    viewRef.current?.openSheet();
  };
  const closeSplash = () => {
    setSplash(null);
    if (!splashSeen) onSplashSeen?.();
  };

  const statusBits = (s) => (
    <>
      {s && <span aria-hidden="true">·</span>}
      {s && <span>{s}</span>}
    </>
  );
  const label =
    inSquad ? (
      <>
        <span>
          <b>{squadTitle(profile.squads?.find((s) => s.code === profile.squadCode) || { code: profile.squadCode })}</b>
        </span>
        {statusBits(status)}
      </>
    ) : (
      <>
        <span>You and Marcus</span>
        {statusBits(status)}
      </>
    );
  const look = myAvatar || myDefaultAvatar(profile.avatarColor);

  return (
    <div className="flex flex-col">
      <TabHeader
        onSettings={onOpenSettings}
        onHelp={(e) => setSplash({ from: tapPoint(e) })}
        title="Club"
        icon={House}
        fx="club"
        synced={isCloudSynced}
        eyebrow={label}
        aside={<PlatesPill value={plates.balance} onClick={openCustomize} />}
        compactExtra={<PlatesPill value={plates.balance} small />}
      />
      <div className="px-4 pt-2">
        {!ready && (
          <div className="club" aria-hidden="true">
            <div className="world" style={{ height: 'auto', aspectRatio: '180 / 216' }}>
              <div className="world-wait">
                <i />
                <i />
                <i />
              </div>
            </div>
          </div>
        )}
        <div ref={host} />
        {ready &&
          viewRef.current?.qslot &&
          createPortal(<ClubQuests plates={plates} coinTarget={coinTarget} sound={profile.soundEnabled !== false} goTab={goTab} inSquad={inSquad} />, viewRef.current.qslot)}
      </div>
      {splash && pane.active && <ClubSplash look={look} hasAvatar={hasAvatar} from={splash.from} onClose={closeSplash} onCreate={() => viewRef.current?.openSheet({ mode: 'create' })} />}
    </div>
  );
}
