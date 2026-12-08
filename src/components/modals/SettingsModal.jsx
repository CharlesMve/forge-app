import { useRef } from 'react';
import {
  X,
  Volume2,
  VolumeX,
  Download,
  Upload,
  Smartphone,
  Sun,
  Moon,
} from 'lucide-react';
import { getDateKey, readFileAsText, downloadTextFile } from '../../lib/utils.js';
import { ACCENT_THEMES, getAccentTheme } from '../../constants.js';

export function SettingsModal({ profile, workouts, updateProfile, onImportBackup, onOpenAddToHome, onClose, showToast }) {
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

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
        className="w-full max-w-[440px] max-h-[88vh] overflow-y-auto rounded-[28px] bg-[#131316] border border-white/10 p-6 space-y-5 forge-sheet"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-xl">Settings</h3>
          <button onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <label className="text-zinc-400 font-semibold">Display Name</label>
            <input
              value={profile.displayName}
              onChange={(e) => updateProfile({ displayName: e.target.value.slice(0, 24) })}
              className="w-full mt-1.5 bg-[#1C1C21] rounded-2xl px-4 py-3 text-base font-semibold outline-none"
            />
          </div>

          {/* Light / Dark Mode */}
          <div className="flex items-center justify-between">
            <span className="text-zinc-200 font-semibold">Appearance</span>
            <div className="flex gap-1.5">
              {[
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'light', label: 'Light', icon: Sun },
              ].map((m) => {
                const Icon = m.icon;
                const active = (isLight ? 'light' : 'dark') === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => updateProfile({ colorMode: m.id })}
                    className={`min-h-[42px] px-3.5 rounded-xl font-bold text-sm flex items-center gap-1.5 forge-tap ${
                      active ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" /> {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7-Color Accent Theme Picker */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-zinc-200 font-semibold">Accent Color</span>
              <span className="text-zinc-400">{getAccentTheme(profile.accentColor).name}</span>
            </div>
            <div className="flex items-center justify-between gap-2 bg-[#09090B] p-3 rounded-2xl border border-white/[0.06]">
              {ACCENT_THEMES.map((theme) => {
                const active = (profile.accentColor || 'cobalt') === theme.id;
                return (
                  <button
                    key={theme.id}
                    onClick={() => {
                      updateProfile({ accentColor: theme.id });
                      showToast(`Theme set to ${theme.name}`);
                    }}
                    className={`w-8 h-8 rounded-full transition active:scale-90 ${
                      active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#09090B] scale-110' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: isLight ? theme.lightAccent : theme.accent }}
                    title={theme.name}
                    aria-label={theme.name}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-zinc-200 font-semibold">Weekly Goal</span>
            <select
              value={profile.weeklyTarget || 5}
              onChange={(e) => updateProfile({ weeklyTarget: Number(e.target.value) })}
              className="bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base font-semibold outline-none"
            >
              {[3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n} days/wk ({7 - n} rest)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-zinc-200 font-semibold">Weight Unit</span>
            <div className="flex gap-1.5">
              {['lbs', 'kg'].map((u) => (
                <button
                  key={u}
                  onClick={() => updateProfile({ unit: u, barWeight: u === 'lbs' ? 45 : 20 })}
                  className={`min-h-[42px] px-4 rounded-xl font-bold text-sm forge-tap ${
                    profile.unit === u ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-400'
                  }`}
                >
                  {u.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-zinc-200 font-semibold">Timer Chimes</span>
            <button
              onClick={() => updateProfile({ soundEnabled: !profile.soundEnabled })}
              className="min-h-[42px] px-4 rounded-xl bg-[#1C1C21] font-semibold flex items-center gap-2 forge-tap"
            >
              {profile.soundEnabled ? <Volume2 className="w-4 h-4 accent-text" /> : <VolumeX className="w-4 h-4 text-zinc-500" />}
              {profile.soundEnabled ? 'On' : 'Muted'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button onClick={exportJSON} className="min-h-[48px] rounded-2xl bg-[#1C1C21] font-semibold flex items-center justify-center gap-2 forge-tap">
              <Download className="w-4 h-4 accent-text" /> Export JSON
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="min-h-[48px] rounded-2xl bg-[#1C1C21] font-semibold flex items-center justify-center gap-2 forge-tap"
            >
              <Upload className="w-4 h-4 text-zinc-300" /> Import JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.txt,.md,application/json,text/plain"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          <button
            onClick={onOpenAddToHome}
            className="w-full min-h-[50px] rounded-2xl accent-muted-bg font-bold flex items-center justify-center gap-2 forge-tap"
          >
            <Smartphone className="w-4 h-4" /> Add FORGE to iPhone Home Screen
          </button>
        </div>
      </div>
    </div>
  );
}
