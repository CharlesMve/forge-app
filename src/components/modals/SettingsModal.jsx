import { useRef } from 'react';
import { X, Volume2, VolumeX, Download, Upload, Sun, Moon, Palette, Target, Scale, User, Database, Check } from 'lucide-react';
import { getDateKey, readFileAsText, downloadTextFile } from '../../lib/utils.js';
import { ACCENT_THEMES, getAccentTheme, AVATAR_COLORS } from '../../constants.js';
import { triggerHaptic, playChime } from '../../lib/feedback.js';
import { Sheet } from '../Sheet.jsx';
import { Segmented, Toggle } from '../ui.jsx';

function Group({ icon: Icon, title, children, delay = 0 }) {
  return (
    <section className="rounded-2xl bg-[#1C1C21]/70 p-4 space-y-3.5 forge-list-in" style={{ animationDelay: `${delay}ms` }}>
      <h4 className="text-[12px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
        <Icon className="w-4 h-4 accent-text" /> {title}
      </h4>
      {children}
    </section>
  );
}

export function SettingsModal({ profile, workouts, updateProfile, onImportBackup, onClose, showToast }) {
  const fileRef = useRef(null);

  const exportJSON = () => {
    const ok = downloadTextFile(`forge-backup-${getDateKey()}.json`, JSON.stringify({ profile, workouts }, null, 2));
    showToast(ok ? 'Backup exported' : 'Export blocked by browser');
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await readFileAsText(file);
      let parsed;
      try {
        parsed = JSON.parse(raw || '{}');
      } catch {
        parsed = raw; // Fenced / annotated split files are handled by the split importer
      }
      onImportBackup(parsed);
    } catch {
      showToast('Invalid backup JSON file');
    }
  };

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
          <Group icon={User} title="You">
            <div className="flex items-center gap-3">
              <div key={`${initial}-${profile.avatarColor}`} className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-black flex-shrink-0 forge-avatar-pop ${profile.avatarColor || AVATAR_COLORS[0]}`}>
                {initial}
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
                    aria-label="Avatar colour"
                  >
                    {on && <Check className="w-4 h-4 forge-pop-in" />}
                  </button>
                );
              })}
            </div>
          </Group>

          {/* Look */}
          <Group icon={Palette} title="Look" delay={50}>
            <Segmented
              value={isLight ? 'light' : 'dark'}
              onChange={(v) => updateProfile({ colorMode: v })}
              options={[
                { value: 'dark', label: 'Dark', icon: Moon },
                { value: 'light', label: 'Light', icon: Sun },
              ]}
            />
            <div className="flex items-center justify-between">
              <span className="text-[14px] text-zinc-300 font-semibold">Accent</span>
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
          </Group>

          {/* Training */}
          <Group icon={Target} title="Training" delay={100}>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-[14px] text-zinc-300 font-semibold">Weekly goal</span>
                <span className="text-[12.5px] text-zinc-400">
                  {profile.weeklyTarget || 5} days · {7 - (profile.weeklyTarget || 5)} rest
                </span>
              </div>
              <Segmented
                size="sm"
                value={profile.weeklyTarget || 5}
                onChange={(v) => updateProfile({ weeklyTarget: v })}
                options={[3, 4, 5, 6, 7].map((n) => ({ value: n, label: String(n) }))}
              />
            </div>
            <div className="space-y-2">
              <span className="text-[14px] text-zinc-300 font-semibold flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-zinc-500" /> Weight unit
              </span>
              <Segmented
                size="sm"
                value={profile.unit}
                onChange={(u) => updateProfile({ unit: u, barWeight: u === 'lbs' ? 45 : 20 })}
                options={[
                  { value: 'lbs', label: 'LBS' },
                  { value: 'kg', label: 'KG' },
                ]}
              />
            </div>
            <div className="flex items-center justify-between min-h-[44px]">
              <span className="text-[14px] text-zinc-300 font-semibold flex items-center gap-2">
                {profile.soundEnabled ? <Volume2 className="w-4 h-4 accent-text" /> : <VolumeX className="w-4 h-4 text-zinc-500" />}
                Sounds & timer chimes
              </span>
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

          {/* Data */}
          <Group icon={Database} title="Your data" delay={150}>
            <div className="grid grid-cols-2 gap-2.5">
              <button onClick={exportJSON} className="min-h-[48px] rounded-2xl bg-[#131316] font-semibold text-sm flex items-center justify-center gap-2 forge-tap">
                <Download className="w-4 h-4 accent-text" /> Export JSON
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                className="min-h-[48px] rounded-2xl bg-[#131316] font-semibold text-sm flex items-center justify-center gap-2 forge-tap"
              >
                <Upload className="w-4 h-4 text-zinc-300" /> Import JSON
              </button>
              <input ref={fileRef} type="file" accept=".json,.txt,.md,application/json,text/plain" onChange={handleImportFile} className="hidden" />
            </div>
            <p className="text-[12px] text-zinc-500">
              {workouts.length} workouts · {profile.routines?.length || 0} days · {(profile.customExercises || []).length} custom lifts
            </p>
          </Group>

          <p className="text-center text-[11.5px] text-zinc-600 pt-1">FORGE · built for you and your squad 🏋️</p>
        </>
      )}
    </Sheet>
  );
}
