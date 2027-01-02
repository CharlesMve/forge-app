// ============================================================================
// PUSH NOTIFICATIONS (client side)
// On iPhone, web push works for apps added to the Home Screen (iOS 16.4+), and
// permission can only be asked from a tap. Subscriptions + settings live in
// your private Firestore doc; the server (api/ on Vercel) reads them to send.
// ============================================================================
import { doc, setDoc } from 'firebase/firestore';
import { db, appId } from './firebase.js';
import { DEFAULT_NOTIFY_PREFS } from './notifyContent.js';

// Public half of the VAPID key pair (safe to ship). The private half is a
// Vercel environment variable (VAPID_PRIVATE_KEY) and never in this repo.
export const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';

const pushDocRef = (uid) => doc(db, 'artifacts', appId, 'users', uid, 'push', 'main');

export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches);

export const pushSupport = () => {
  if (typeof window === 'undefined') return { ok: false, reason: 'server' };
  if (import.meta.env.VITE_VEXEL_PREVIEW) return { ok: false, reason: 'preview' };
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    return { ok: false, reason: ios && !isStandalone() ? 'not-installed' : 'unsupported' };
  }
  if (!VAPID_PUBLIC_KEY) return { ok: false, reason: 'not-configured' };
  return { ok: true, permission: Notification.permission };
};

const urlBase64ToUint8Array = (base64) => {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

const timeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};

// Must be called straight from a tap (iOS rule)
export async function enablePush(user, { prefs = DEFAULT_NOTIFY_PREFS, name = '', squadCode = '' } = {}) {
  const support = pushSupport();
  if (!support.ok) return { ok: false, reason: support.reason };
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, reason: permission === 'denied' ? 'denied' : 'dismissed' };
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) });
  }
  const json = sub.toJSON();
  if (user && db) {
    await setDoc(
      pushDocRef(user.uid),
      {
        subs: [{ endpoint: json.endpoint, keys: json.keys, ua: navigator.userAgent.slice(0, 120), at: Date.now() }],
        prefs,
        tz: timeZone(),
        name,
        squadCode,
        enabledAt: Date.now(),
      },
      { merge: true }
    );
  }
  return { ok: true };
}

// Notifications were on in the account you've just signed in to: this phone gets them now, if it's allowed to
export async function rejoinPush(user, profile) {
  if (!user || !db || !profile.notify?.enabled || !pushSupport().ok || Notification.permission !== 'granted') return;
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager?.getSubscription();
  if (!sub) return;
  const json = sub.toJSON();
  await setDoc(pushDocRef(user.uid), { subs: [{ endpoint: json.endpoint, keys: json.keys, ua: navigator.userAgent.slice(0, 120), at: Date.now() }], tz: timeZone() }, { merge: true });
}

export async function disablePush(user) {
  try {
    const reg = await navigator.serviceWorker?.ready;
    const sub = await reg?.pushManager?.getSubscription();
    await sub?.unsubscribe();
  } catch {
    // already gone
  }
  if (user && db) await setDoc(pushDocRef(user.uid), { subs: [] }, { merge: true }).catch(() => {});
}

export const hasPushSubscription = async () => {
  try {
    if (!pushSupport().ok) return false;
    const reg = await navigator.serviceWorker.ready;
    return Boolean(await reg.pushManager.getSubscription());
  } catch {
    return false;
  }
};

// Settings, time zone, and a little summary the daily reminder / streak /
// duel notifications are written from (so the server needn't read workouts)
export function syncPushProfile(user, data) {
  if (!user || !db) return;
  setDoc(pushDocRef(user.uid), { ...data, tz: timeZone(), syncedAt: Date.now() }, { merge: true }).catch(() => {});
}

// "I'm looking at the app right now": the server skips pushes for a minute
// after this, since the in-app banner already shows them
export function heartbeat(user) {
  if (!user || !db) return;
  setDoc(pushDocRef(user.uid), { activeAt: Date.now() }, { merge: true }).catch(() => {});
}

async function post(user, path, body) {
  if (!user || !db || import.meta.env.VITE_VEXEL_PREVIEW) return null;
  try {
    const token = await user.getIdToken();
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      keepalive: true,
    });
    return res.ok ? res.json().catch(() => ({})) : null;
  } catch {
    return null; // offline or push not set up: the in-app feed still has it
  }
}

// Social pings: nudges, trash talk, reactions, live, finished
export const notifyServer = (user, payload) => post(user, '/api/notify', payload);

// Rest timer for when the app is closed or the phone is locked (usePushSync decides when to set one and when to call it off)
export function scheduleRestAlarm(user, alarm) {
  if (!user || !db) return;
  const a = { ...alarm, at: Date.now() };
  setDoc(pushDocRef(user.uid), { restAlarm: { ...a, cancelled: false } }, { merge: true }).catch(() => {});
  post(user, '/api/rest-alarm', a);
}
export function cancelRestAlarm(user, id) {
  if (!user || !db) return;
  setDoc(pushDocRef(user.uid), { restAlarm: { id, cancelled: true } }, { merge: true }).catch(() => {});
}

// App icon badge (unread squad stuff), iOS 16.4+ Home Screen apps
export const setBadge = (n) => {
  try {
    if (n > 0) navigator.setAppBadge?.(n);
    else navigator.clearAppBadge?.();
  } catch {
    // not supported
  }
};
