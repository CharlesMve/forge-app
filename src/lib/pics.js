// ============================================================================
// GYM PICTURES, on the phone: taking one, making it small, keeping it until it's
// up, and getting other people's. (Where they live and who can see them: api/pic.js)
//   a workout   picKey: which picture is its own. pic: { at } once it's up
// A picture that isn't up yet waits on the phone (no signal in a basement gym).
// Somebody else's is only ever kept while the app is open.
// ============================================================================
import { readLocalJSON, writeLocalJSON } from './storage.js';
import { PIC_MAX, picAlive } from './picRules.js';

const WAIT_KEY = 'forge_pics_wait_v1'; // { [key]: { at, data } }
const FRESH_MS = 10 * 60000; // just taken, not one from last summer
const LONG = 1000; // its longest side, in pixels

export const newPicKey = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8).padEnd(6, '0')}`;

const waiting = () => readLocalJSON(WAIT_KEY, null) || {};
export const picWaiting = (key) => (key && waiting()[key]) || null;
export const keepPic = (key, pic) => {
  // (a couple at most: one that never got used goes)
  const all = Object.entries({ ...waiting(), [key]: pic }).filter(([, p]) => picAlive(p?.at)).sort((a, b) => b[1].at - a[1].at).slice(0, 4);
  writeLocalJSON(WAIT_KEY, Object.fromEntries(all));
  return Boolean(picWaiting(key));
};
export const dropPic = (key) => {
  const { [key]: _gone, ...rest } = waiting();
  writeLocalJSON(WAIT_KEY, rest);
};

const open = async (file) => {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // (older phones: the long way round)
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
};
// From the camera to something small enough to send. Drawing it again also drops where it was taken, and with what.
export async function shrink(file, now = Date.now()) {
  if (!file || !String(file.type || 'image/').startsWith('image/')) throw new Error('kind');
  if (file.lastModified && now - file.lastModified > FRESH_MS) throw new Error('old');
  const img = await open(file);
  const w = img.width;
  const h = img.height;
  if (!w || !h) throw new Error('kind');
  let side = LONG;
  let q = 0.74;
  for (let i = 0; i < 8; i++) {
    const k = Math.min(1, side / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', q);
    if (data.length <= PIC_MAX * 0.6 || (i > 5 && data.length <= PIC_MAX)) {
      img.close?.();
      return data;
    }
    if (q > 0.56) q -= 0.09;
    else side *= 0.82;
  }
  throw new Error('big');
}

// ---------------------------------------------------------------- the server
async function call(user, method, path, body = null) {
  const token = await user.getIdToken();
  const res = await fetch(`/api/pic${path}`, { method, cache: 'no-store', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || 'failed'), { status: res.status });
  return out;
}
export const sendPic = (user, key, pic) => call(user, 'POST', '', { key, at: pic.at, data: pic.data });
export const erasePic = (user, key) => call(user, 'DELETE', `?k=${encodeURIComponent(key)}`);

const seen = new Map(); // "who key" → the picture, or it on its way
export function getPic(user, uid, key) {
  const id = `${uid} ${key}`;
  if (!seen.has(id)) {
    const p = call(user, 'GET', `?u=${encodeURIComponent(uid)}&k=${encodeURIComponent(key)}`).then((r) => r.data);
    seen.set(id, p);
    p.catch(() => seen.delete(id));
    if (seen.size > 40) seen.delete(seen.keys().next().value);
  }
  return seen.get(id);
}
export const forgetPic = (uid, key) => seen.delete(`${uid} ${key}`);

// ---------------------------------------------------------------- who has one
// yours, newest first: what your squad's told about. [{ k, at, d: the day it's for, n: the workout }]
export const picsOf = (workouts, dayOf, now = Date.now()) =>
  workouts
    .filter((w) => w.picKey && picAlive(w.pic?.at, now))
    .slice(0, 20)
    .map((w) => ({ k: w.picKey, at: w.pic.at, d: dayOf(w.date), n: String(w.name || '').slice(0, 40) }));
export const alivePics = (list, now = Date.now()) => (Array.isArray(list) ? list : []).filter((p) => p && p.k && picAlive(p.at, now)).sort((a, b) => b.at - a.at);
