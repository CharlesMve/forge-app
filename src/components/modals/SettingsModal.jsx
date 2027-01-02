// ============================================================================
// SETTINGS: a control panel bolted to the wall. Real switches for the real things:
// a rocker for dark and light, a lamp for each color, a knob for the days a week.
//
// It's on the same wall as whatever page you were on. That page goes out a row at a
// time, left, right, left, and this comes in from the other side as there's room for
// it (app/shuffle.js); last of all the pipe drops down behind the plates. The X runs
// all of that backwards.
// ============================================================================
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, Sun, Moon, ChevronRight, Snowflake } from 'lucide-react';
import { ACCENT_THEMES, getAccentTheme, AVATAR_COLORS } from '../../constants.js';
import { triggerHaptic, playChime } from '../../lib/feedback.js';
import { Dial, Lamps, Panel, Rocker } from '../panel.jsx';
import { Toggle } from '../ui.jsx';
import { Layer } from '../../app/pane.jsx';
import { onTop } from '../../app/room.js';
import { makeShuffle } from '../../app/shuffle.js';
import { OnWall } from '../../app/Wall.jsx';
import { still } from '../../lib/slide.js';
import { Bend } from '../../lib/glass/bend.jsx';
import { GlassPick } from './GlassPick.jsx';
import { NotificationSettings } from './NotificationSettings.jsx';
import { faceOfDoc } from '../../club/clubData.js';
import { activePause, dayFromKey, goalLogOf, pauseDaysLeft, pausesLeft, upcomingGoal, withGoal } from '../../lib/trainPlan.js';
import { dateText } from '../../lib/textFormat.js';

// the page that's open under it, for app/room.js
const paneOf = (tab) => {
  const el = document.querySelector(`.vexel-pane[data-tab="${tab}"]`);
  return { scroller: () => el?.querySelector('.vexel-pane-scroll') || null, lamps: () => el?.querySelector('.wall-lamps') || null };
};

export function SettingsModal({ tab, pager, user, profile, workouts, updateProfile, onOpenBackup, google, onPreviewNotifications, onStreak, onClose, showToast }) {
  const log = goalLogOf(profile);
  const coming = upcomingGoal(log);
  const goal = coming?.goal ?? (profile.weeklyTarget || 5);
  const [asked, setAsked] = useState(null);
  const pause = activePause(profile.pauses);
  const setGoal = (g) => {
    const next = withGoal(log, g, { fresh: workouts.length === 0 });
    setAsked(g);
    updateProfile({ goalLog: next, ...(workouts.length === 0 ? { weeklyTarget: g } : {}) });
  };
  const backup = profile.backup || {};
  const lastBackup = Math.max(backup.lastCloudAt || 0, backup.lastFileAt || 0);
  const autoOn = backup.auto !== false && Boolean(backup.code);
  const backedUp = Boolean(lastBackup) && (autoOn || Date.now() - lastBackup < 8 * 86400000);
  const agoText = (() => {
    if (!lastBackup) return autoOn ? 'Backing up…' : 'Not backed up yet';
    const h = Math.round((Date.now() - lastBackup) / 3600000);
    return h < 1 ? 'Backed up just now' : h < 24 ? `Backed up ${h}h ago` : `Backed up ${Math.round(h / 24)}d ago`;
  })();

  // ---------------------------------------------------------------- in and out
  const r = useRef({}).current; // { room, page, title, x, plates }
  const ref = (k) => (el) => { r[k] = el; };
  const st = useRef({ mode: 'in', timers: [] }).current; // mode: in | open | out
  const later = (fn, ms) => st.timers.push(setTimeout(fn, still() ? 0 : ms));
  const things = () => [r.title, r.x, ...r.plates.children];
  const [set, setSet] = useState(false); // the page has gone, and this is all there is
  const [piped, setPiped] = useState(false);
  useLayoutEffect(() => {
    const s = makeShuffle(paneOf(tab), r.page);
    st.move = s;
    const at = s.in(things(), (ms) => later(() => triggerHaptic(9), ms));
    later(() => { setSet(true); st.mode = 'open'; }, at.clear);
    later(() => setPiped(true), at.done - 90);
    later(() => triggerHaptic([10, 50, 16]), at.done + 250);
    r.room.focus({ preventScroll: true });
    return () => {
      st.timers.forEach(clearTimeout);
      s.clear();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (set) st.move.cover(true);
  }, [set, st]);
  const close = useCallback(() => {
    if (st.mode === 'out') return;
    const open = st.mode === 'open';
    st.mode = 'out';
    st.timers.forEach(clearTimeout);
    st.timers = [];
    triggerHaptic(8);
    document.activeElement?.blur?.();
    setPiped(false);
    later(() => {
      // (the wall's been scrolled in here: the page's bricks go to where these ones are)
      if (open) pager.shiftWall(-r.page.scrollTop);
      setSet(false);
      later(onClose, st.move.out(things(), open) + 30);
    }, open ? 170 : 0);
  }, [onClose, pager]); // eslint-disable-line react-hooks/exhaustive-deps
  // something else sent you to another page
  const from = useRef(tab);
  useEffect(() => {
    if (tab !== from.current) onClose();
  }, [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const key = (e) => e.key === 'Escape' && onTop(r.room) && close();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [close]); // eslint-disable-line react-hooks/exhaustive-deps
  // pulling it down from the very top shuts it too
  useEffect(() => {
    const el = r.page;
    let g = null;
    const down = (e) => { g = e.touches.length === 1 && el.scrollTop <= 0 && !e.target.closest('input, [role="slider"]') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; };
    const up = (e) => {
      const t = e.changedTouches[0];
      if (g && st.mode === 'open' && el.scrollTop <= 0 && t.clientY - g.y > 110 && t.clientY - g.y > 2 * Math.abs(t.clientX - g.x)) close();
      g = null;
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchend', up, { passive: true });
    return () => {
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchend', up);
    };
  }, [close]); // eslint-disable-line react-hooks/exhaustive-deps

  const isLight = profile.colorMode === 'light';
  const initial = (profile.displayName || 'A').trim().charAt(0).toUpperCase() || 'A';

  return (
    <Layer>
      <div ref={ref('room')} className={`tc-room ${set ? 'set' : ''}`} role="dialog" aria-modal="true" aria-label="Settings" tabIndex={-1}>
        <button ref={ref('x')} type="button" onClick={close} className="wall-x vexel-head-btn glass cap vexel-tap" aria-label="Close settings">
          <Bend />
          <span className="g-words" data-ink="">
            <X className="w-5 h-5" />
          </span>
        </button>
        <div ref={ref('page')} className="wall-page">
          <div className="wall-in">
            <div ref={ref('title')}>
              <OnWall as="h3" className="tro-title">
                Settings
              </OnWall>
            </div>
            <div ref={ref('plates')} className={`cps ${piped ? '' : 'loose'}`}>
              <Panel title="You">
                <div className="cp-you">
                  <span key={`${initial}-${profile.avatarColor}`} className={`cp-face ${profile.avatarColor || AVATAR_COLORS[0]}`}>
                    {faceOfDoc(profile) ? (
                      <span className="vexel-face" aria-hidden="true">
                        <img src={faceOfDoc(profile)} alt="" draggable={false} />
                      </span>
                    ) : (
                      initial
                    )}
                  </span>
                  <span className="cp-plate">
                    <input value={profile.displayName} onChange={(e) => updateProfile({ displayName: e.target.value.slice(0, 24) })} placeholder="Your name" aria-label="Display name" />
                  </span>
                </div>
                <div className="cp-gap">
                  <Lamps label="Avatar color" value={profile.avatarColor || AVATAR_COLORS[0]} onChange={(c) => updateProfile({ avatarColor: c })} items={AVATAR_COLORS.map((c) => ({ id: c, cls: c, name: (c.match(/bg-(\w+)/) || [])[1] || 'Avatar color' }))} />
                </div>
              </Panel>

              <Panel title="Look">
                <Rocker
                  label="Dark or light"
                  value={isLight ? 'light' : 'dark'}
                  onChange={(v) => updateProfile({ colorMode: v })}
                  options={[
                    { value: 'dark', label: 'Dark', icon: Moon },
                    { value: 'light', label: 'Light', icon: Sun },
                  ]}
                />
                <div className="cp-row cp-gap">
                  <span className="cp-l">Accent</span>
                  <span key={profile.accentColor} className="cp-note on vexel-pop-in">{getAccentTheme(profile.accentColor).name}</span>
                </div>
                <Lamps label="Accent" value={profile.accentColor || 'cobalt'} onChange={(id) => updateProfile({ accentColor: id })} items={ACCENT_THEMES.map((t) => ({ id: t.id, name: t.name, color: t.accent }))} />
                <p className="cp-l cp-gap mb-2.5">Glass</p>
                <GlassPick value={profile.glass} onChange={(v) => updateProfile({ glass: v })} />
              </Panel>

              <Panel title="Training">
                <div className="dial-row">
                  <Dial label="Days a week" values={[3, 4, 5, 6, 7]} value={goal} onChange={setGoal} />
                  <div className="dial-say">
                    <span className="led">
                      <b>{goal}</b> days
                    </span>
                    <span className="cp-s">
                      a week, {goal === 7 ? 'no rest days' : `${7 - goal} rest day${7 - goal === 1 ? '' : 's'}`}
                    </span>
                  </div>
                </div>
                {coming ? (
                  <p key={coming.goal} className="cp-note on vexel-pop-in mt-2">
                    Starts {dateText(dayFromKey(coming.from), 'en-US', { weekday: 'long', month: 'short', day: 'numeric' })}. This week stays at {profile.weeklyTarget || 5}.
                  </p>
                ) : asked !== null ? (
                  <p className="cp-note mt-2">Past weeks keep the goal they had.</p>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onStreak();
                  }}
                  className="press steel cp-key cp-gap"
                >
                  <Snowflake className="w-5 h-5 text-sky-400 flex-shrink-0" />
                  <span className="flex-1 cp-l">{pause ? 'Streak is paused' : 'Pause my streak'}</span>
                  <span className="cp-s">{pause ? `${pauseDaysLeft(pause)} day${pauseDaysLeft(pause) === 1 ? '' : 's'} left` : `${pausesLeft(profile.pauses)} left`}</span>
                  <ChevronRight className="go" />
                </button>
                <div className="cp-row cp-gap">
                  <span className="cp-l">Weights in</span>
                  <span className="w-[164px]">
                    <Rocker
                      small
                      label="Weights in"
                      value={profile.unit}
                      onChange={(u) => {
                        updateProfile({ unit: u, unitBase: profile.unitBase || profile.unit, barWeight: u === 'lbs' ? 45 : 20 });
                        if (workouts.length) showToast(`Everything you've logged is in ${u} now`);
                      }}
                      options={[
                        { value: 'lbs', label: 'lbs' },
                        { value: 'kg', label: 'kg' },
                      ]}
                    />
                  </span>
                </div>
                <div className="cp-row mt-2">
                  <span className="cp-l">Sounds</span>
                  <Toggle
                    on={Boolean(profile.soundEnabled)}
                    label="Sounds"
                    onChange={(on) => {
                      updateProfile({ soundEnabled: on });
                      if (on) playChime();
                    }}
                  />
                </div>
              </Panel>

              <Panel title="Backup">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    onOpenBackup();
                  }}
                  className="press steel cp-key"
                >
                  <i className={`pilot ${backedUp ? 'good' : 'warn'}`} aria-hidden="true" />
                  <span className="flex-1 min-w-0">
                    <span className="block cp-l">{autoOn ? 'Backing up by itself' : 'Back up or restore'}</span>
                    <span className="block cp-s">
                      {agoText}, {workouts.length} workouts
                    </span>
                  </span>
                  <ChevronRight className="go" />
                </button>
                {google.email === null ? (
                  <button
                    type="button"
                    disabled={google.busy}
                    onClick={() => {
                      triggerHaptic(8);
                      google.connect();
                    }}
                    className="press steel cp-key cp-gap"
                  >
                    <i className="pilot" aria-hidden="true" />
                    <span className="flex-1 min-w-0">
                      <span className="block cp-l">Connect Google</span>
                      <span className="block cp-s">Sign in on any phone</span>
                    </span>
                    <ChevronRight className="go" />
                  </button>
                ) : (
                  <div className="cp-row cp-gap cp-goog">
                    <i className="pilot good" aria-hidden="true" />
                    <span className="flex-1 min-w-0">
                      <span className="block cp-l">Google connected</span>
                      <span className="block cp-s truncate">{google.email || 'Sign in on any phone'}</span>
                    </span>
                  </div>
                )}
              </Panel>

              <Panel title="Notifications">
                <NotificationSettings user={user} profile={profile} updateProfile={updateProfile} showToast={showToast} onPreviewDesigns={onPreviewNotifications} />
              </Panel>
            </div>
          </div>
        </div>
      </div>
    </Layer>
  );
}
