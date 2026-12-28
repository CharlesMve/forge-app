// ============================================================================
// SETTINGS: a control panel bolted to the wall. Real switches for the real things:
// a rocker for dark and light, a lamp for each color, a knob for the days a week.
// ============================================================================
import { useState } from 'react';
import { X, Sun, Moon, ChevronRight, Snowflake } from 'lucide-react';
import { ACCENT_THEMES, getAccentTheme, AVATAR_COLORS } from '../../constants.js';
import { triggerHaptic, playChime } from '../../lib/feedback.js';
import { Sheet } from '../Sheet.jsx';
import { Dial, Lamps, Panel, Rocker } from '../panel.jsx';
import { Toggle } from '../ui.jsx';
import { OnWall } from '../../app/Wall.jsx';
import { Bend } from '../../lib/glass/bend.jsx';
import { GlassPick } from './GlassPick.jsx';
import { NotificationSettings } from './NotificationSettings.jsx';
import { faceOfDoc } from '../../club/clubData.js';
import { activePause, dayFromKey, goalLogOf, pauseDaysLeft, pausesLeft, upcomingGoal, withGoal } from '../../lib/trainPlan.js';
import { dateText } from '../../lib/textFormat.js';

export function SettingsModal({ user, profile, workouts, updateProfile, onOpenBackup, onPreviewNotifications, onStreak, onClose, showToast }) {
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

  const isLight = profile.colorMode === 'light';
  const initial = (profile.displayName || 'A').trim().charAt(0).toUpperCase() || 'A';

  return (
    <Sheet onClose={onClose} label="Settings" wall>
      {(close) => (
        <>
          <button type="button" onClick={close} className="wall-x forge-head-btn glass cap forge-tap" aria-label="Close settings">
            <Bend />
            <span className="g-words" data-ink="">
              <X className="w-5 h-5" />
            </span>
          </button>
          <div className="wall-page">
            <div className="wall-in">
              <OnWall as="h3" className="tro-title">
                Settings
              </OnWall>
              <div className="cps">
                <Panel title="You">
                  <div className="cp-you">
                    <span key={`${initial}-${profile.avatarColor}`} className={`cp-face ${profile.avatarColor || AVATAR_COLORS[0]}`}>
                      {faceOfDoc(profile) ? (
                        <span className="forge-face" aria-hidden="true">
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
                    <span key={profile.accentColor} className="cp-note on forge-pop-in">{getAccentTheme(profile.accentColor).name}</span>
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
                    <p key={coming.goal} className="cp-note on forge-pop-in mt-2">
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
                </Panel>

                <Panel title="Notifications">
                  <NotificationSettings user={user} profile={profile} updateProfile={updateProfile} showToast={showToast} onPreviewDesigns={onPreviewNotifications} />
                </Panel>
              </div>
            </div>
          </div>
        </>
      )}
    </Sheet>
  );
}
