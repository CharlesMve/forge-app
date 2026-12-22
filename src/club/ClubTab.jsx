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
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { House } from 'lucide-react';
import { TabHeader } from '../components/TabHeader.jsx';
import { getClubView, DEMO_CAST, faceOf } from './ClubView.js';
import { memberGains, avatarOf, myDefaultAvatar, avatarHex, fromLbs, toLbs, shortLift } from './clubData.js';
import { isLive } from '../components/LiveTraining.jsx';
import { ClubQuests, Plate } from './ClubQuests.jsx';
import { ClubSplash } from './ClubSplash.jsx';
import { triggerHaptic } from '../lib/feedback.js';

export { faceOf, DEMO_CAST };

const first = (n) => String(n || 'Athlete').replace(' (Demo)', '').trim().split(/\s+/)[0].slice(0, 12);
const DEMO_RACE = { 'demo-rival': 0.92, 'demo-maya': 0.78, 'demo-priya': 0.5, 'demo-jordan': 0.22 };
const DEMO_PR = { 'demo-rival': 315, 'demo-maya': 275, 'demo-priya': 185, 'demo-jordan': 155 };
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
      <Plate className="forge-plates-ic" />
      <b>{shown.toLocaleString('en-US')}</b>
    </>
  );
  // the collapsed bar is one big button already: there it's just a label
  if (small) {
    return (
      <span className="forge-plates-pill small" data-plates-pill="compact" aria-label={`${value} Plates`}>
        {inner}
      </span>
    );
  }
  return (
    <button className="forge-plates-pill glass forge-tap" onClick={onClick} data-plates-pill="big" aria-label={`${value} Plates. Open Customize`}>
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
  members = [],
  weekKey,
  todayKey,
  demo,
  demoPeople = [],
  demoLive,
  demoDoneAt,
  feedItems = [],
  theme,
  onSaveAvatar,
  plates,
  splashSeen,
  onSplashSeen,
  goTab,
}) {
  const host = useRef(null);
  const viewRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('');
  const [splash, setSplash] = useState(!splashSeen);
  const unit = profile.unit || 'lbs';
  const myAvatar = useMemo(() => avatarOf(profile), [profile.avatar, profile.avatarV]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasAvatar = Boolean(myAvatar);
  const inSquad = Boolean(profile.squadCode);
  const mode = inSquad ? 'squad' : demo ? 'demo' : 'solo';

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
      lastPR: myLastPR ? { at: myLastPR.at, board: Math.round(myLastPR.weight || 0), short: shortLift(myLastPR.name) } : null,
    };
    const board = (v) => Math.round(fromLbs(v, unit));
    const base = { me, hasAvatar, feed: feedItems, myUid, sound: profile.soundEnabled !== false };
    const myRace = Math.max(0.04, Math.min(1, myWeek / goal));
    const myPR = myBest ? [{ id: 'you', name: 'YOU', v: Math.round(myBest.v) }] : [];
    // the demo squad (the same people as in the Squad tab), or the club regulars when you're on your own
    if (mode !== 'squad') {
      const ids = mode === 'demo' ? demoPeople.map((p) => p.uid) : DEMO_CAST.map((c) => c.id);
      const cast = DEMO_CAST.filter((c) => ids.includes(c.id)).map((c) => ({
        id: c.id,
        name: c.name,
        cfg: (({ build: _b, ...rest }) => rest)(c.cfg),
        build: c.cfg.build,
        color: c.color,
        live: mode === 'demo' && c.id === 'demo-rival' && demoLive ? { active: true, name: demoLive.name, startedAt: demoLive.startedAt } : null,
        lastWorkoutAt: mode === 'demo' && c.id === 'demo-rival' && demoDoneAt ? new Date(demoDoneAt).toISOString() : null,
        lastPR: null,
      }));
      return {
        ...base,
        cast,
        ambient: cast.map((c) => c.id).filter((id) => !(mode === 'demo' && id === 'demo-rival' && demoLive)),
        demo: true,
        pr: [...cast.map((c) => ({ id: c.id, name: c.name.toUpperCase(), v: board(DEMO_PR[c.id] || 135) })), ...myPR],
        race: { ...Object.fromEntries(cast.map((c) => [c.id, DEMO_RACE[c.id] || 0.3])), you: myRace },
        note: mode === 'solo' ? 'The club regulars hang out here until you’re in a squad.' : '',
      };
    }
    // a real squad: you + the people who've made their avatar (most recently active first)
    const others = [...members].sort((a, b) => new Date(b.lastActive || 0) - new Date(a.lastActive || 0));
    const withAvatar = others.filter((m) => avatarOf(m));
    const without = others.filter((m) => !avatarOf(m));
    const shown = withAvatar.slice(0, 4);
    const now = new Date(`${todayKey}T12:00:00`);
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
        lastPR: m.lastPR?.at ? { at: m.lastPR.at, board: Math.round(fromLbs(toLbs(Number(m.lastPR.weight) || 0, mUnit), unit)), short: shortLift(m.lastPR.name) } : null,
      };
    });
    const weekCount = (m) => (!m.duelWeek || m.duelWeek === weekKey ? Number(m.workoutsCountWeek) || 0 : 0);
    const counts = { you: myWeek, ...Object.fromEntries(shown.map((m) => [m.uid, weekCount(m)])) };
    const top = Math.max(goal, ...Object.values(counts));
    const race = Object.fromEntries(Object.entries(counts).map(([id, n]) => [id, Math.max(0.04, n / top)]));
    const pr = [
      ...myPR,
      ...shown.filter((m) => m.club?.best?.v > 0).map((m) => ({ id: m.uid, name: first(m.name).toUpperCase(), v: board(Number(m.club.best.v)) })),
    ];
    const hidden = withAvatar.length - shown.length;
    const notes = [];
    if (without.length) notes.push(`${listNames(without.map((m) => first(m.name)))} ${without.length === 1 ? 'hasn’t' : 'haven’t'} made ${without.length === 1 ? 'an avatar' : 'their avatars'} yet.`);
    if (hidden > 0) notes.push(`${hidden} more ${hidden === 1 ? 'member isn’t' : 'members aren’t'} in the clubhouse (it fits 5).`);
    if (!others.length) notes.push('Your squad moves in here once they join with your code.');
    // Marcus lives here whatever happens (he's chill): he trains and talks on his own time, but he's not
    // on your boards or in your squad
    const marcus = DEMO_CAST.find((c) => c.id === 'demo-rival');
    if (marcus && !cast.some((c) => c.id === marcus.id)) {
      cast.push({
        id: marcus.id,
        name: marcus.name,
        cfg: (({ build: _b, ...rest }) => rest)(marcus.cfg),
        build: marcus.cfg.build,
        color: marcus.color,
        live: null,
        lastWorkoutAt: null,
        lastPR: null,
        resident: true,
      });
    }
    return { ...base, cast, ambient: marcus ? [marcus.id] : [], demo: false, pr, race, note: notes.join(' ') };
  }, [mode, myAvatar, hasAvatar, profile.avatarColor, profile.weeklyTarget, profile.soundEnabled, unit, myGains, myLive, myLastWorkoutAt, myLastPR, myBest, myWeek, members, weekKey, todayKey, demoPeople, demoLive, demoDoneAt, feedItems, myUid]);

  // ---- boot (after the first paint, so the tab appears at once) and attach
  const dataRef = useRef(data);
  dataRef.current = data;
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
    if (ready) viewRef.current?.setData(data);
  }, [ready, data]);

  // the clubhouse is this tab's moving picture: the page's drifting background holds still meanwhile
  useEffect(() => {
    document.documentElement.classList.add('club-tab-on');
    return () => document.documentElement.classList.remove('club-tab-on');
  }, []);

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
    const compact = window.scrollY > 74;
    return document.querySelector(`[data-plates-pill="${compact ? 'compact' : 'big'}"]`) || document.querySelector('[data-plates-pill]');
  };
  const openCustomize = () => {
    triggerHaptic(6);
    viewRef.current?.openSheet();
  };
  const closeSplash = () => {
    setSplash(false);
    if (!splashSeen) onSplashSeen?.();
  };

  const statusBits = (s) => (
    <>
      {s && <span aria-hidden="true">·</span>}
      {s && <span>{s}</span>}
    </>
  );
  const label =
    mode === 'squad' ? (
      <>
        <span>
          Squad <b className="font-mono tracking-wider">{profile.squadCode}</b>
        </span>
        {statusBits(status)}
      </>
    ) : (
      <>
        <span>{mode === 'demo' ? 'Demo squad' : 'Club regulars'}</span>
        {statusBits(status)}
      </>
    );
  const look = myAvatar || myDefaultAvatar(profile.avatarColor);

  return (
    <div className="flex flex-col">
      <TabHeader
        onSettings={onOpenSettings}
        onHelp={() => setSplash(true)}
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
      {splash && <ClubSplash look={look} hasAvatar={hasAvatar} theme={theme} onClose={closeSplash} onCreate={() => viewRef.current?.openSheet({ mode: 'create' })} />}
    </div>
  );
}
