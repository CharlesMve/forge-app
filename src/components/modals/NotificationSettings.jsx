import { useEffect, useState } from 'react';
import { BellRing, BellOff, Sparkles, Send, Moon } from 'lucide-react';
import { Toggle } from '../ui.jsx';
import { triggerHaptic } from '../../lib/feedback.js';
import { NOTIFY_CATEGORIES, DEFAULT_NOTIFY_PREFS } from '../../lib/notifyContent.js';
import { pushSupport, enablePush, disablePush, hasPushSubscription, notifyServer, syncPushProfile } from '../../lib/push.js';
import { Pics } from '../DayIcon.jsx';

const STATUS_COPY = {
  preview: {
    tone: 'info',
    title: 'Real notifications need the installed app',
    body: 'In this preview you can set everything up and see every design. On your phone they arrive on the Lock Screen.',
  },
  'not-installed': {
    tone: 'warn',
    title: 'Add Vexel to your Home Screen first',
    body: 'iPhone only allows notifications for apps opened from the Home Screen. In Safari: Share → Add to Home Screen, then open it from there.',
  },
  unsupported: { tone: 'warn', title: "This browser can't do notifications", body: 'On iPhone, use the Vexel icon on your Home Screen (iOS 16.4 or newer).' },
  'not-configured': {
    tone: 'warn',
    title: "Notifications aren't available yet",
    body: 'You’ll still see alerts while Vexel is open.',
  },
  denied: { tone: 'warn', title: 'Notifications are blocked', body: 'Turn them on in iPhone Settings → Notifications → Vexel, then come back here.' },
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
        <div className={`vexel-notify-status ${status.tone}`}>
          <p className="text-[14px] font-bold">{status.title}</p>
          <p className="text-[12.5px] opacity-80 mt-0.5 leading-snug">{status.body}</p>
        </div>
      )}

      <div className="flex gap-2">
        {on ? (
          <button onClick={turnOff} className="press steel flex-1 min-h-[50px] font-bold text-[14.5px] flex items-center justify-center gap-2">
            <BellOff className="w-4 h-4 text-zinc-400" /> Turn off
          </button>
        ) : (
          <button
            onClick={turnOn}
            disabled={busy || statusKey === 'denied'}
            className="press flex-1 min-h-[50px] font-extrabold text-[15px] flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <BellRing className="w-5 h-5 vexel-bell" /> {busy ? 'Asking…' : 'Turn on notifications'}
          </button>
        )}
        {on && support.ok && (
          <button
            onClick={() => {
              triggerHaptic(8);
              notifyServer(user, { kind: 'test', to: [user?.uid] });
              showToast('Test sent. Lock your phone to see it.');
            }}
            className="press steel min-h-[50px] px-4 font-bold text-[14px] flex items-center gap-1.5"
          >
            <Send className="w-4 h-4 accent-text" /> Test
          </button>
        )}
      </div>
      {onPreviewDesigns && (
        <button onClick={onPreviewDesigns} className="w-full min-h-[46px] rounded-2xl vexel-notify-preview font-bold text-[14.5px] flex items-center justify-center gap-2 vexel-tap">
          <Sparkles className="w-4 h-4" /> See every notification design
        </button>
      )}

      {/* (what to send, once there's something being sent) */}
      {on && ['squad', 'you'].map((group) => (
        <div key={group}>
          <p className="cp-s mb-2 mt-1">{group === 'squad' ? 'From your squad' : 'For you'}</p>
          <div className="cp-well cp-list">
            {NOTIFY_CATEGORIES.filter((c) => c.group === group).map((c) => (
              <div key={c.id}>
                <div className="cp-line">
                  <span className="text-[20px] leading-none w-6 flex-shrink-0" aria-hidden="true"><Pics>{c.emoji}</Pics></span>
                  <span className="flex-1 min-w-0 cp-l">{c.label}</span>
                  <Toggle on={prefs[c.id] !== false} onChange={(v) => savePrefs({ [c.id]: v })} label={c.label} />
                </div>
                {/* its time, right under the daily reminder */}
                {c.id === 'reminder' && prefs.reminder !== false && (
                  <label className="flex items-center gap-3 pl-[50px] pr-3 pb-3">
                    <span className="flex-1 cp-s">Remind me at</span>
                    <input type="time" value={prefs.reminderTime} onChange={(e) => savePrefs({ reminderTime: e.target.value || '17:30' })} className="cp-time" />
                  </label>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}

      {on && (
        <div className="cp-well">
          <div className="cp-line">
            <Moon className="w-5 h-5 text-indigo-300 flex-shrink-0" />
            <span className="flex-1 min-w-0 cp-l">Quiet hours</span>
            <Toggle on={prefs.quiet !== false} onChange={(v) => savePrefs({ quiet: v })} label="Quiet hours" />
          </div>
          {prefs.quiet !== false && (
            <div className="flex items-center gap-2 px-3 pb-3">
              <input type="time" value={prefs.quietFrom} onChange={(e) => savePrefs({ quietFrom: e.target.value || '22:30' })} className="cp-time flex-1 min-w-0" aria-label="Quiet from" />
              <span className="cp-s">to</span>
              <input type="time" value={prefs.quietTo} onChange={(e) => savePrefs({ quietTo: e.target.value || '07:30' })} className="cp-time flex-1 min-w-0" aria-label="Quiet until" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
