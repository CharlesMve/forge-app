import { useMemo, useRef, useState } from 'react';
import { X, ShieldCheck, ShieldAlert, Copy, Eye, EyeOff, CloudUpload, FileDown, FileUp, KeyRound, History, ChevronLeft, LogIn } from 'lucide-react';
import { Sheet } from '../Sheet.jsx';
import { Toggle } from '../ui.jsx';
import { triggerHaptic, playCelebrationChord } from '../../lib/feedback.js';
import {
  generateRecoveryCode,
  normalizeCode,
  formatCode,
  buildBackup,
  backupSummary,
  cloudBackup,
  cloudRestore,
  saveBackupFile,
  readBackupFile,
} from '../../lib/backup.js';
import { dateText } from '../../lib/textFormat.js';
import { Pics } from '../DayIcon.jsx';

const ago = (ts) => {
  if (!ts) return 'never';
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? 'day' : 'days'} ago`;
};
const fmtDate = (d) => (d ? dateText(d, undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—');

function RestoreView({ onBack, onRestore, initialCode = '', showToast, google }) {
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState(null); // { data, source, at }
  const [error, setError] = useState('');
  const [mode, setMode] = useState('merge');
  const [armed, setArmed] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileRef = useRef(null);
  const summary = useMemo(() => (found ? backupSummary(found.data) : null), [found]);

  const find = async () => {
    setError('');
    if (!normalizeCode(code)) {
      setError("That code isn’t right. It has 12 letters and numbers after the first dash.");
      return;
    }
    setBusy(true);
    try {
      const res = await cloudRestore(code);
      triggerHaptic([10, 40, 10]);
      setFound({ data: res.data, source: 'code', at: res.at });
    } catch (err) {
      setError(
        err.message === 'not-found'
          ? 'No backup found for that code. Check for typos (it never has O, I, L or U).'
          : err.message === 'wrong-code'
          ? "Found it, but couldn't unlock it. Double-check the code."
          : "Couldn't reach your backup. Check your signal and try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const data = await readBackupFile(file);
      triggerHaptic([10, 40, 10]);
      setFound({ data, source: 'file', at: data.createdAt ? new Date(data.createdAt) : null });
    } catch {
      setError("That file isn't a Vexel backup.");
    }
  };

  const restore = async () => {
    if (mode === 'replace' && !armed) {
      triggerHaptic(8);
      setArmed(true);
      return;
    }
    setBusy(true);
    try {
      await onRestore(found.data, mode, setProgress);
      playCelebrationChord();
      triggerHaptic([20, 60, 20, 60, 40]);
      showToast(`Restored ${summary.workouts} workouts. Welcome back 💪`);
    } catch (err) {
      console.error(err);
      setError("Restore didn't finish. Nothing was lost; try again with signal.");
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="min-h-[40px] -ml-1 flex items-center gap-1 text-[15px] font-semibold text-zinc-400 vexel-tap">
        <ChevronLeft className="w-5 h-5" /> Backup
      </button>
      <div>
        <h3 className="text-[22px] font-black tracking-tight">Restore your history</h3>
      </div>

      {!found ? (
        <>
          {google && google.email === null && (
            <>
              <button onClick={google.connect} disabled={google.busy} className="press steel w-full min-h-[52px] font-bold text-[15.5px] flex items-center justify-center gap-2">
                <LogIn className="w-5 h-5 accent-text" /> {google.busy ? '…' : 'Sign in with Google'}
              </button>
              <div className="flex items-center gap-3 text-[14px] font-semibold text-zinc-500">
                <span className="flex-1 h-px bg-white/10" /> or <span className="flex-1 h-px bg-white/10" />
              </div>
            </>
          )}
          <div className="vexel-backup-card space-y-3">
            <p className="text-[14px] font-semibold text-zinc-400 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 accent-text" /> Recovery code
            </p>
            <input
              value={code}
              onChange={(e) => setCode(formatCode(e.target.value))}
              placeholder="VEXEL-XXXX-XXXX-XXXX"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              className="w-full bg-[#1C1C21] rounded-2xl px-4 py-3.5 text-[18px] font-mono font-bold tracking-wider outline-none accent-focus text-center"
              aria-label="Recovery code"
            />
            <button onClick={find} disabled={busy || !code} className="w-full min-h-[52px] rounded-2xl accent-bg font-bold text-[16px] vexel-tap disabled:opacity-40">
              {busy ? 'Looking…' : 'Find my backup'}
            </button>
          </div>
          <div className="flex items-center gap-3 text-[14px] font-semibold text-zinc-500">
            <span className="flex-1 h-px bg-white/10" /> or <span className="flex-1 h-px bg-white/10" />
          </div>
          <button onClick={() => fileRef.current?.click()} className="w-full min-h-[52px] rounded-2xl bg-[#1C1C21] font-semibold text-[15px] flex items-center justify-center gap-2 vexel-tap">
            <FileUp className="w-5 h-5 accent-text" /> Choose a backup file
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" onChange={onFile} className="hidden" />
        </>
      ) : (
        <div className="space-y-3.5">
          <div className="vexel-backup-found">
            <p className="text-[14px] font-semibold text-emerald-400">
              {found.source === 'code' ? <Pics>Backup found 🎉</Pics> : 'Backup file loaded'}
            </p>
            <p className="text-[24px] font-black tracking-tight mt-1">{summary.name}</p>
            <div className="grid grid-cols-3 gap-2 mt-3">
              {[
                [summary.workouts, 'workouts'],
                [summary.days, 'days'],
                [summary.bodyweight, 'weigh-ins'],
              ].map(([n, l]) => (
                <div key={l} className="rounded-2xl bg-black/20 px-2 py-2.5 text-center">
                  <p className="text-[22px] font-black tabular-nums leading-none">{n}</p>
                  <p className="text-[11.5px] text-zinc-400 mt-1">{l}</p>
                </div>
              ))}
            </div>
            <p className="text-[12.5px] text-zinc-400 mt-3">
              Last workout {fmtDate(summary.last)} · backed up {fmtDate(found.at || summary.createdAt)}
              {summary.squadCode ? ` · squad ${summary.squadCode}` : ''}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="How to restore">
            {[
              ['merge', 'Add to this phone', 'Keeps anything already here'],
              ['replace', 'Replace everything', 'This phone matches the backup'],
            ].map(([id, t, h]) => (
              <button
                key={id}
                role="radio"
                aria-checked={mode === id}
                onClick={() => {
                  setMode(id);
                  setArmed(false);
                }}
                className={`vexel-restore-mode ${mode === id ? 'on' : ''} ${id === 'replace' ? 'danger' : ''}`}
              >
                <span className="block text-[14px] font-bold">{t}</span>
                <span className="block text-[12px] opacity-75 mt-0.5">{h}</span>
              </button>
            ))}
          </div>

          {busy && progress > 0 && (
            <div className="h-2 rounded-full bg-[#1C1C21] overflow-hidden">
              <div className="h-full accent-bg transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
          <button
            onClick={restore}
            disabled={busy}
            className={`w-full min-h-[54px] rounded-2xl font-extrabold text-[16px] vexel-tap disabled:opacity-50 ${
              armed ? 'bg-rose-500 text-white vexel-wiggle' : 'accent-bg'
            }`}
          >
            {busy ? 'Restoring…' : armed ? 'Tap again to replace everything' : `Restore ${summary.workouts} workouts`}
          </button>
          <button onClick={() => setFound(null)} className="w-full min-h-[44px] text-[14px] text-zinc-400 font-semibold">
            Use a different backup
          </button>
        </div>
      )}
      {error && <p className="text-[13.5px] text-rose-400 font-semibold text-center">{error}</p>}
    </div>
  );
}

// ============================================================================
// BACKUP & RESTORE
// ============================================================================
export function BackupSheet({ profile, workouts, bodyweightLogs, user, updateProfile, onRestore, showToast, onClose, startOnRestore = false, canRestore = true, google = null }) {
  const [view, setView] = useState(startOnRestore ? 'restore' : 'home');
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [justDone, setJustDone] = useState(false);
  const backup = profile.backup || {};
  const code = backup.code || '';
  const autoOn = backup.auto !== false && Boolean(code);
  const protectedNow = Boolean(backup.lastCloudAt) && (autoOn || Date.now() - backup.lastCloudAt < 8 * 86400000);

  const ensureCode = () => {
    if (code) return code;
    const fresh = generateRecoveryCode();
    updateProfile({ backup: { ...backup, code: fresh, auto: true, createdAt: Date.now() } });
    return fresh;
  };

  const backupNow = async () => {
    const c = ensureCode();
    setBusy(true);
    try {
      await cloudBackup(c, buildBackup({ uid: user?.uid, profile, workouts, bodyweight: bodyweightLogs }));
      updateProfile({ backup: { ...backup, code: c, auto: backup.auto !== false, lastCloudAt: Date.now() } });
      setReveal(true);
      setJustDone(true);
      triggerHaptic([12, 50, 12]);
      showToast('Backed up 🛡️ Save your code somewhere safe');
    } catch (err) {
      console.error(err);
      showToast(String(err?.code || '').includes('permission') ? "That backup didn't go through. You can save a file instead." : "Backup didn't go through. Try again with signal.");
    } finally {
      setBusy(false);
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      showToast('Code copied. Paste it in Notes or your passwords app.');
    } catch {
      setReveal(true);
      showToast('Long-press the code to copy it');
    }
  };
  const shareCode = async () => {
    try {
      await navigator.share({ title: 'Vexel recovery code', text: `My Vexel recovery code: ${code}\nRestore it in Vexel → Settings → Backup → Restore.` });
    } catch {
      copyCode();
    }
  };
  const saveFile = async () => {
    const res = await saveBackupFile(buildBackup({ uid: user?.uid, profile, workouts, bodyweight: bodyweightLogs }));
    if (res.ok) {
      updateProfile({ backup: { ...backup, lastFileAt: Date.now() } });
      showToast(res.via === 'share' ? 'Pick "Save to Files" to keep it in iCloud Drive' : 'Backup file saved');
    } else if (res.reason !== 'cancelled') {
      showToast("Couldn't save the file here. Use your recovery code instead.");
    }
  };

  return (
    <Sheet onClose={onClose} label="Backup and restore" className="max-h-[92dvh] overflow-y-auto overscroll-contain p-5 pt-6">
      {(close) => (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-xl flex items-center gap-2">
              <History className="w-5 h-5 accent-text" /> Backup & restore
            </h3>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>

          {view === 'restore' ? (
            <RestoreView
              onBack={() => setView('home')}
              showToast={showToast}
              google={google}
              onRestore={async (data, mode, onProgress) => {
                await onRestore(data, mode, onProgress);
                close();
              }}
            />
          ) : (
            <>
              <div className={`vexel-shield ${protectedNow ? 'safe' : 'warn'} ${justDone ? 'pop' : ''}`}>
                <span className="vexel-shield-icon" aria-hidden="true">
                  {protectedNow ? <ShieldCheck className="w-8 h-8" /> : <ShieldAlert className="w-8 h-8" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[18px] font-black tracking-tight">
                    {protectedNow ? (autoOn ? 'Backing up automatically' : 'Backed up') : backup.lastCloudAt ? 'Automatic backup is off' : 'Not backed up yet'}
                  </span>
                  <span className="block text-[13px] opacity-80 mt-0.5">
                    {workouts.length} workouts · last backup {ago(backup.lastCloudAt || backup.lastFileAt)}
                  </span>
                </span>
              </div>

              {/* Recovery code */}
              <div className="vexel-backup-card space-y-3">
                <p className="text-[14px] font-semibold text-zinc-400 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 accent-text" /> Recovery code
                </p>
                {code ? (
                  <div className="vexel-code-row">
                    <button
                      onClick={() => setReveal(!reveal)}
                      className={`vexel-code ${reveal ? '' : 'hidden-code'}`}
                      aria-label={reveal ? 'Hide code' : 'Show code'}
                    >
                      {code}
                    </button>
                    <div className="flex gap-2">
                      <button onClick={() => setReveal(!reveal)} className="vexel-code-btn vexel-tap" aria-label={reveal ? 'Hide' : 'Show'}>
                        {reveal ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button onClick={copyCode} className="vexel-code-btn vexel-tap" aria-label="Copy code">
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[14px] text-zinc-400">Making your code…</p>
                )}
                {code && (
                  <button onClick={shareCode} className="w-full min-h-[42px] rounded-xl bg-white/[0.05] text-[13.5px] font-semibold text-zinc-300 vexel-tap">
                    Save it to Notes or Passwords →
                  </button>
                )}
                <button onClick={backupNow} disabled={busy} className="w-full min-h-[52px] rounded-2xl accent-bg font-extrabold text-[16px] flex items-center justify-center gap-2 vexel-tap disabled:opacity-50">
                  <CloudUpload className={`w-5 h-5 ${busy ? 'vexel-spin-slow' : ''}`} /> {busy ? 'Backing up…' : code ? 'Back up now' : 'Back up & get my code'}
                </button>
                {code && (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="min-w-0 text-[14.5px] font-semibold text-zinc-100">Back up automatically</span>
                    <Toggle
                      on={backup.auto !== false}
                      onChange={(v) => updateProfile({ backup: { ...backup, auto: v } })}
                      label="Back up automatically"
                    />
                  </div>
                )}
              </div>

              <div className={`grid gap-2.5 ${canRestore ? 'grid-cols-2' : ''}`}>
                <button onClick={saveFile} className="min-h-[56px] rounded-2xl bg-[#1C1C21] font-semibold text-[14px] flex flex-col items-center justify-center gap-0.5 vexel-tap">
                  <FileDown className="w-5 h-5 accent-text" /> Save a file
                </button>
                {canRestore && (
                  <button onClick={() => setView('restore')} className="min-h-[56px] rounded-2xl bg-[#1C1C21] font-semibold text-[14px] flex flex-col items-center justify-center gap-0.5 vexel-tap">
                    <History className="w-5 h-5 text-zinc-300" /> Restore
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}
