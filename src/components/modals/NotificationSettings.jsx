import { useEffect, useState } from 'react';
import { BellRing, BellOff, Sparkles, Send, Moon } from 'lucide-react';
import { Toggle } from '../ui.jsx';
import { triggerHaptic } from '../../lib/feedback.js';
import { NOTIFY_CATEGORIES, DEFAULT_NOTIFY_PREFS } from '../../lib/notifyContent.js';
import { pushSupport, enablePush, disablePush, hasPushSubscription, notifyServer, syncPushProfile } from '../../lib/push.js';

const STATUS_COPY = {
  preview: {
    tone: 'info',
    title: 'Real notifications need the installed app',
    body: 'In this preview you can set everything up and see every design. On your phone they arrive on the Lock Screen.',
  },
  'not-installed': {
    tone: 'warn',
    title: 'Add FORGE to your Home Screen first',
    body: 'iPhone only allows notifications for apps opened from the Home Screen. In Safari: Share → Add to Home Screen, then open it from there.',
  },
  unsupported: { tone: 'warn', title: "This browser can't do notifications", body: 'On iPhone, use the FORGE icon on your Home Screen (iOS 16.4 or newer).' },
  'not-configured': {
    tone: 'warn',
    title: "Notifications aren't available yet",
    body: 'You’ll still see alerts while FORGE is open.',
  },
  denied: { tone: 'warn', title: 'Notifications are blocked', body: 'Turn them on in iPhone Settings → Notifications → FORGE, then come back here.' },
};

// ============================================================================
// NOTIFICATIONS (inside Settings)
// ============================================================================
export function NotificationSettings({ user, profile, updateProfile, showToast, onPreviewDesigns }) {
  const notify = profile.notify || {};
  const prefs = { ...DEFAULT_NOTIFY_PREFS, ...(notify.prefs || {}) };
  const [support] = useState(() => pushSupport());
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    hasPushSubscription().then(setSubscribed);
  }, []);

  const on = support.ok ? subscribed && notify.enabled : Boolean(notify.enabled);
  const statusKey = blocked || (support.ok && support.permission === 'denied') ? 'denied' : support.ok ? null : support.reason;
  const status = statusKey ? STATUS_COPY[statusKey] : null;

  const savePrefs = (patch) => {
    const next = { ...prefs, ...patch };
    updateProfile({ notify: { ...notify, prefs: next } });
    if (on) syncPushProfile(user, { prefs: next });
  };

  const turnOn = async () => {
    triggerHaptic(10);
    if (!support.ok) {
      // Preview / not installed: remember the choice so the settings are ready
      updateProfile({ notify: { ...notify, enabled: true, prefs } });
      showToast(support.reason === 'preview' ? 'Saved. On your phone this asks for permission.' : STATUS_COPY[support.reason]?.title || 'Not available here');
      return;
    }
    setBusy(true);
    const res = await enablePush(user, { prefs, name: profile.displayName || '', squadCode: profile.squadCode || '' });
    setBusy(false);
    if (res.ok) {
      setSubscribed(true);
      updateProfile({ notify: { ...notify, enabled: true, prefs } });
      showToast('Notifications on 🔔 Your squad can reach you now');
    } else if (res.reason === 'denied') {
      setBlocked(true);
    } else {
      showToast('No permission given. You can turn them on any time.');
    }
  };
  const turnOff = async () => {
    triggerHaptic(8);
    await disablePush(user);
    setSubscribed(false);
    updateProfile({ notify: { ...notify, enabled: false, prefs } });
    showToast('Notifications off');
  };

  return (
    <div className="space-y-3.5">
      {status && (
        <div className={`forge-notify-status ${status.tone}`}>
          <p className="text-[14px] font-bold">{status.title}</p>
          <p className="text-[12.5px] opacity-80 mt-0.5 leading-snug">{status.body}</p>
        </div>
      )}

      <div className="flex gap-2">
        {on ? (
          <button onClick={turnOff} className="flex-1 min-h-[50px] rounded-2xl bg-[#131316] font-semibold text-[14.5px] flex items-center justify-center gap-2 forge-tap">
            <BellOff className="w-4 h-4 text-zinc-400" /> Turn off
          </button>
        ) : (
          <button
            onClick={turnOn}
            disabled={busy || statusKey === 'denied'}
            className="flex-1 min-h-[50px] rounded-2xl accent-bg font-extrabold text-[15px] flex items-center justify-center gap-2 forge-tap disabled:opacity-40"
          >
            <BellRing className="w-5 h-5 forge-bell" /> {busy ? 'Asking…' : 'Turn on notifications'}
          </button>
        )}
        {on && support.ok && (
          <button
            onClick={() => {
              triggerHaptic(8);
              notifyServer(user, { kind: 'test', to: [user?.uid] });
              showToast('Test sent. Lock your phone to see it.');
            }}
            className="min-h-[50px] px-4 rounded-2xl bg-[#131316] font-semibold text-[14px] flex items-center gap-1.5 forge-tap"
          >
            <Send className="w-4 h-4 accent-text" /> Test
          </button>
        )}
      </div>
      {onPreviewDesigns && (
        <button onClick={onPreviewDesigns} className="w-full min-h-[46px] rounded-2xl forge-notify-preview font-bold text-[14.5px] flex items-center justify-center gap-2 forge-tap">
          <Sparkles className="w-4 h-4" /> See every notification design
        </button>
      )}

      {/* (what to send, once there's something being sent) */}
      {on && ['squad', 'you'].map((group) => (
        <div key={group} className="space-y-1">
          <p className="text-[14px] font-bold text-zinc-400 px-0.5 pt-1">{group === 'squad' ? 'From your squad' : 'For you'}</p>
          <div className="rounded-2xl bg-[#131316] divide-y divide-white/[0.05]">
            {NOTIFY_CATEGORIES.filter((c) => c.group === group).map((c) => (
              <div key={c.id}>
                <div className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="text-[20px] w-7 text-center flex-shrink-0" aria-hidden="true">{c.emoji}</span>
                  <span className="flex-1 min-w-0 text-[14.5px] font-semibold text-zinc-100">{c.label}</span>
                  <Toggle on={prefs[c.id] !== false} onChange={(v) => savePrefs({ [c.id]: v })} label={c.label} />
                </div>
                {/* its time, right under the daily reminder */}
                {c.id === 'reminder' && prefs.reminder !== false && (
                  <label className="flex items-center gap-3 px-3.5 pb-3">
                    <span className="w-7 flex-shrink-0" />
                    <span className="flex-1 text-[14px] text-zinc-300">Remind me at</span>
                    <input
                      type="time"
                      value={prefs.reminderTime}
                      onChange={(e) => savePrefs({ reminderTime: e.target.value || '17:30' })}
                      className="bg-[#1C1C21] rounded-xl px-3 py-2 text-[15px] font-semibold outline-none accent-focus"
                    />
                  </label>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {on && <div className="rounded-2xl bg-[#131316] px-3.5 py-3 space-y-2.5">
        <div className="flex items-center gap-3">
          <Moon className="w-5 h-5 text-indigo-300 flex-shrink-0" />
          <span className="flex-1 min-w-0 text-[14.5px] font-semibold text-zinc-100">Quiet hours</span>
          <Toggle on={prefs.quiet !== false} onChange={(v) => savePrefs({ quiet: v })} label="Quiet hours" />
        </div>
        {prefs.quiet !== false && (
          <div className="flex items-center gap-2">
            <input type="time" value={prefs.quietFrom} onChange={(e) => savePrefs({ quietFrom: e.target.value || '22:30' })} className="flex-1 min-w-0 bg-[#1C1C21] rounded-xl px-2.5 py-2 text-[14.5px] font-semibold outline-none" aria-label="Quiet from" />
            <span className="text-zinc-500 text-sm">to</span>
            <input type="time" value={prefs.quietTo} onChange={(e) => savePrefs({ quietTo: e.target.value || '07:30' })} className="flex-1 min-w-0 bg-[#1C1C21] rounded-xl px-2.5 py-2 text-[14.5px] font-semibold outline-none" aria-label="Quiet until" />
          </div>
        )}
      </div>}
    </div>
  );
}
