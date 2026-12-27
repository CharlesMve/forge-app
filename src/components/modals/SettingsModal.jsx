import { useState } from 'react';
import { X, Sun, Moon, Check, ChevronRight, Snowflake } from 'lucide-react';
import { ACCENT_THEMES, getAccentTheme, AVATAR_COLORS } from '../../constants.js';
import { triggerHaptic, playChime } from '../../lib/feedback.js';
import { Sheet } from '../Sheet.jsx';
import { Segmented, Toggle } from '../ui.jsx';
import { GlassPick } from './GlassPick.jsx';
import { NotificationSettings } from './NotificationSettings.jsx';
import { faceOfDoc } from '../../club/clubData.js';
import { activePause, dayFromKey, goalLogOf, pauseDaysLeft, pausesLeft, upcomingGoal, withGoal } from '../../lib/trainPlan.js';
import { dateText } from '../../lib/textFormat.js';

function Group({ title, children, delay = 0 }) {
  return (
    <section className="rounded-[20px] bg-[#1C1C21]/70 p-4 space-y-3.5 forge-list-in" style={{ animationDelay: `${delay}ms` }}>
      <h4 className="text-[16px] font-extrabold tracking-tight">{title}</h4>
      {children}
    </section>
  );
}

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
    <Sheet onClose={onClose} label="Settings" className="max-h-[90dvh] overflow-y-auto overscroll-contain p-5 pt-6 space-y-3.5">
      {(close) => (
        <>
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-xl">Settings</h3>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close settings">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* You */}
          <Group title="You">
            <div className="flex items-center gap-3">
              <div key={`${initial}-${profile.avatarColor}`} className={`relative w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-black flex-shrink-0 forge-avatar-pop ${profile.avatarColor || AVATAR_COLORS[0]}`}>
                {faceOfDoc(profile) ? (
                  <span className="forge-face rounded-2xl" aria-hidden="true">
                    <img src={faceOfDoc(profile)} alt="" draggable={false} />
                  </span>
                ) : (
                  initial
                )}
              </div>
              <input
                value={profile.displayName}
                onChange={(e) => updateProfile({ displayName: e.target.value.slice(0, 24) })}
                placeholder="Your name"
                aria-label="Display name"
                className="flex-1 min-w-0 bg-[#131316] rounded-2xl px-4 py-3 text-base font-semibold outline-none"
              />
            </div>
            <div className="flex gap-2">
              {AVATAR_COLORS.map((c) => {
                const on = (profile.avatarColor || AVATAR_COLORS[0]) === c;
                return (
                  <button
                    key={c}
                    onClick={() => {
                      triggerHaptic(6);
                      updateProfile({ avatarColor: c });
                    }}
                    className={`w-8 h-8 rounded-full flex items-center justify-center forge-tap ${c} ${on ? 'scale-110 ring-2 ring-white/80 ring-offset-2 ring-offset-[#131316]' : 'opacity-75'}`}
                    aria-label="Avatar color"
                  >
                    {on && <Check className="w-4 h-4 forge-pop-in" />}
                  </button>
                );
              })}
            </div>
          </Group>

          {/* Look */}
          <Group title="Look" delay={50}>
            <Segmented
              value={isLight ? 'light' : 'dark'}
              onChange={(v) => updateProfile({ colorMode: v })}
              options={[
                { value: 'dark', label: 'Dark', icon: Moon },
                { value: 'light', label: 'Light', icon: Sun },
              ]}
            />
            <div className="flex items-center justify-between">
              <span className="text-[15px] text-zinc-300 font-semibold">Accent</span>
              <span key={profile.accentColor} className="text-[13px] font-bold accent-text forge-pop-in">{getAccentTheme(profile.accentColor).name}</span>
            </div>
            <div className="flex items-center justify-between gap-1.5">
              {ACCENT_THEMES.map((theme, i) => {
                const active = (profile.accentColor || 'cobalt') === theme.id;
                return (
                  <button
                    key={theme.id}
                    onClick={() => {
                      triggerHaptic([8, 30, 8]);
                      updateProfile({ accentColor: theme.id });
                    }}
                    className={`relative w-9 h-9 rounded-full flex items-center justify-center forge-tap forge-swatch ${active ? 'forge-swatch-on' : ''}`}
                    style={{ backgroundColor: isLight ? theme.lightAccent : theme.accent, animationDelay: `${i * 30}ms` }}
                    title={theme.name}
                    aria-label={theme.name}
                    aria-pressed={active}
                  >
                    {active && <Check className="w-4 h-4 text-white forge-pop-in drop-shadow" />}
                  </button>
                );
              })}
            </div>
            <span className="block pt-0.5 text-[15px] text-zinc-300 font-semibold">Glass</span>
            <GlassPick value={profile.glass} onChange={(v) => updateProfile({ glass: v })} />
          </Group>

          {/* Training */}
          <Group title="Training" delay={100}>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-[15px] text-zinc-300 font-semibold">Days a week</span>
                <span className="text-[13.5px] text-zinc-400">
                  {7 - goal} rest day{7 - goal === 1 ? '' : 's'}
                </span>
              </div>
              <Segmented size="sm" value={goal} onChange={setGoal} options={[3, 4, 5, 6, 7].map((n) => ({ value: n, label: String(n) }))} />
              {coming ? (
                <p key={coming.goal} className="text-[13.5px] font-semibold accent-text forge-pop-in">
                  Starts {dateText(dayFromKey(coming.from), 'en-US', { weekday: 'long', month: 'short', day: 'numeric' })}. This week stays at {profile.weeklyTarget || 5}.
                </p>
              ) : asked !== null ? (
                <p className="text-[13.5px] font-semibold text-zinc-400">Past weeks keep the goal they had.</p>
              ) : null}
            </div>
            <button
              onClick={() => {
                triggerHaptic(8);
                onStreak();
              }}
              className="w-full min-h-[52px] rounded-2xl bg-[#131316] px-4 flex items-center gap-3 text-left forge-tap"
            >
              <Snowflake className="w-5 h-5 text-sky-400 flex-shrink-0" />
              <span className="flex-1 text-[15px] font-semibold">{pause ? 'Streak is paused' : 'Pause my streak'}</span>
              <span className="text-[13.5px] font-semibold text-zinc-400">{pause ? `${pauseDaysLeft(pause)} day${pauseDaysLeft(pause) === 1 ? '' : 's'} left` : `${pausesLeft(profile.pauses)} left`}</span>
              <ChevronRight className="w-4 h-4 text-zinc-500" />
            </button>
            <div className="space-y-2">
              <span className="text-[15px] text-zinc-300 font-semibold">Weights in</span>
              <Segmented
                size="sm"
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
            </div>
            <div className="flex items-center justify-between min-h-[44px]">
              <span className="text-[15px] text-zinc-300 font-semibold">Sounds</span>
              <Toggle
                on={Boolean(profile.soundEnabled)}
                label="Sounds"
                onChange={(on) => {
                  updateProfile({ soundEnabled: on });
                  if (on) playChime();
                }}
              />
            </div>
          </Group>

          {/* Backup */}
          <Group title="Backup" delay={150}>
            <button
              onClick={() => {
                triggerHaptic(8);
                onOpenBackup();
              }}
              className={`w-full rounded-2xl p-3.5 flex items-center gap-3 text-left forge-tap ${backedUp ? 'bg-emerald-500/10' : 'bg-white/[0.04]'}`}
            >
              <span className="text-[26px]" aria-hidden="true">{backedUp ? '🛡️' : '☁️'}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-bold text-zinc-100">{autoOn ? 'Backing up by itself' : 'Back up or restore'}</span>
                <span className="block text-[13.5px] text-zinc-400">
                  {agoText}, {workouts.length} workouts
                </span>
              </span>
              <ChevronRight className="w-5 h-5 text-zinc-400" />
            </button>
          </Group>

          {/* Notifications */}
          <Group title="Notifications" delay={200}>
            <NotificationSettings
              user={user}
              profile={profile}
              updateProfile={updateProfile}
              showToast={showToast}
              onPreviewDesigns={onPreviewNotifications}
            />
          </Group>

          
        </>
      )}
    </Sheet>
  );
}
