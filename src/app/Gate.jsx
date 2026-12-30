// ============================================================================
// THE DOOR. Vexel runs off an iPhone's Home Screen; in a browser this is all
// there is (lib/device.js says who's let in).
// ============================================================================
import { useEffect, useMemo, useState } from 'react';
import { getAccentTheme } from '../constants.js';
import { LOCAL_PROFILE_KEY, readLocalJSON } from '../lib/storage.js';
import { GetApp } from '../components/GetApp.jsx';
import { BackupSheet } from '../components/modals/BackupSheet.jsx';
import { useCloud } from './useCloud.js';

const noop = () => {};

export function DoorFrame({ look = {}, children }) {
  const light = look.colorMode === 'light';
  const theme = useMemo(() => getAccentTheme(look.accentColor || 'cobalt', light ? 'light' : 'dark'), [look.accentColor, light]);
  return (
    <div
      className={`vexel-shell text-zinc-100 font-sans antialiased ${light ? 'vexel-light' : ''}`}
      style={{ '--accent': theme.accent, '--accent-soft': theme.soft, '--accent-muted': theme.muted, '--accent-border': theme.border, '--accent-fg': theme.fg, WebkitTapHighlightColor: 'transparent' }}
    >
      <div className="vexel-solo">{children(theme)}</div>
      <div id="vexel-layers" />
    </div>
  );
}

// Somebody's been using it in this browser. The Home Screen app starts empty (iPhone keeps the two apart), so what's in
// here gets a backup to bring along
function Moving({ gate }) {
  const cloud = useCloud({ onSession: noop });
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState(null);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <DoorFrame look={cloud.profile}>
      {(theme) => (
        <>
          <GetApp {...gate} accent={theme.accent} onBackup={() => setOpen(true)} />
          {open && (
            <BackupSheet
              user={cloud.user} profile={cloud.profile} workouts={cloud.rawWorkouts} bodyweightLogs={cloud.rawWeighIns} updateProfile={cloud.updateProfile}
              onRestore={noop} canRestore={false} showToast={setToast} onClose={() => setOpen(false)}
            />
          )}
          {toast && (
            <div className="toast-at" style={{ bottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 24px), 30px)' }}>
              <div className="vexel-toast-pill glass vexel-pill-in" role="status">
                <span>{toast}</span>
              </div>
            </div>
          )}
        </>
      )}
    </DoorFrame>
  );
}

export function Gate({ gate }) {
  const saved = readLocalJSON(LOCAL_PROFILE_KEY, null);
  if (saved?.onboarded) return <Moving gate={gate} />;
  return <DoorFrame look={saved || {}}>{(theme) => <GetApp {...gate} accent={theme.accent} />}</DoorFrame>;
}
