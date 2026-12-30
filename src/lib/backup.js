// ============================================================================
// BACKUPS
// Your history lives under an anonymous account. If the Home Screen icon is
// deleted (or Safari data is cleared) that account is gone, so Vexel keeps:
//  1. A RECOVERY CODE backup: your data, gzipped and encrypted on the phone
//     with a key made from the code, stored in Firestore under a hash of the
//     code. Nobody can read it without the code. Restore it on any phone.
//  2. A BACKUP FILE you save to Files / iCloud Drive (plain JSON).
// ============================================================================
import { doc, getDoc, setDoc, deleteDoc, collection, writeBatch } from 'firebase/firestore';
import { db, appId } from './firebase.js';
import { readLocalJSON, writeLocalJSON } from './storage.js';

export const BACKUP_VERSION = 1;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // no 0/O, 1/I/L, U
const CHUNK = 600 * 1024; // characters of base64 per Firestore doc (limit is ~1 MiB)
const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------- recovery code ----------
export const generateRecoveryCode = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  return `VEXEL-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
};
// Codes from before the app was called Vexel start with FORGE-. Only the 12 letters after it matter, so either works.
const PREFIX = /^(VEXEL|FORGE)/;
export const normalizeCode = (raw) => {
  const all = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const clean = all.replace(PREFIX, '');
  if (clean.length !== 12) return null;
  if ([...clean].some((c) => !CODE_ALPHABET.includes(c))) return null;
  return `${all.match(PREFIX)?.[1] || 'VEXEL'}-${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8, 12)}`;
};
// Typing "vexel7k2m..." turns into VEXEL-7K2M-...
export const formatCode = (raw) => {
  let rest = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  let pre = 'VEXEL';
  let n = 0;
  for (let m; (m = rest.match(PREFIX)); n++) {
    pre = m[1];
    rest = rest.slice(5);
  }
  const groups = rest.slice(0, 12).match(/.{1,4}/g);
  if (groups) return `${pre}-${groups.join('-')}`;
  return n > 1 || (n && /-$/.test(raw)) ? `${pre}-` : ''; // (you typed the first part yourself)
};
// what a code is locked and filed under: the same whichever name is on it
const lockOf = (code) => String(code).replace(PREFIX, 'FORGE');

const b64 = (buf) => {
  let s = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

const backupId = async (code) => hex(await crypto.subtle.digest('SHA-256', enc.encode(`forge-id:${lockOf(code)}`))).slice(0, 40);
const keyFor = async (code) => {
  const base = await crypto.subtle.importKey('raw', enc.encode(lockOf(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: enc.encode(`forge-backup-v1:${appId}`), iterations: 150000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
};

const gzip = async (bytes) => {
  if (typeof CompressionStream === 'undefined') return { data: bytes, gz: false };
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return { data: new Uint8Array(await new Response(stream).arrayBuffer()), gz: true };
};
const gunzip = async (bytes) => {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

// ---------- what goes in a backup ----------
const stripLocal = (p) => {
  const { onboarded, ...rest } = p || {};
  return { ...rest, onboarded: onboarded !== false };
};
export function buildBackup({ uid, profile, workouts, bodyweight }) {
  return {
    app: 'vexel',
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    uid: uid || null,
    profile: stripLocal(profile),
    workouts: (workouts || []).map((w) => ({ ...w })),
    bodyweight: (bodyweight || []).map((b) => ({ ...b })),
  };
}
export const backupSummary = (data) => {
  const workouts = Array.isArray(data?.workouts) ? data.workouts : [];
  const dates = workouts.map((w) => new Date(w.date).getTime()).filter(Boolean).sort((a, b) => a - b);
  return {
    name: data?.profile?.displayName || 'Athlete',
    workouts: workouts.length,
    days: Array.isArray(data?.profile?.routines) ? data.profile.routines.length : 0,
    bodyweight: Array.isArray(data?.bodyweight) ? data.bodyweight.length : 0,
    first: dates.length ? new Date(dates[0]) : null,
    last: dates.length ? new Date(dates[dates.length - 1]) : null,
    createdAt: data?.createdAt ? new Date(data.createdAt) : null,
    squadCode: data?.profile?.squadCode || '',
  };
};
export const isVexelBackup = (data) => data && ['vexel', 'forge'].includes(data.app) && Array.isArray(data.workouts) && data.profile;

// ---------- where cloud backups live ----------
// Firestore in the real app; the phone's storage in the preview (no Firebase there)
const PREVIEW_STORE = 'forge_preview_cloud_backups';
const store = {
  async put(id, docs) {
    if (!db) {
      const all = readLocalJSON(PREVIEW_STORE, {}) || {};
      all[id] = docs;
      writeLocalJSON(PREVIEW_STORE, all);
      return;
    }
    const col = collection(db, 'artifacts', appId, 'public', 'data', 'backups');
    // Old extra chunks from a bigger previous backup get removed
    const prev = await getDoc(doc(col, id)).catch(() => null);
    const prevN = prev?.exists() ? Number(prev.data().n) || 1 : 0;
    await Promise.all(docs.map((d, i) => setDoc(doc(col, i === 0 ? id : `${id}_c${i}`), d)));
    for (let i = docs.length; i < prevN; i++) deleteDoc(doc(col, `${id}_c${i}`)).catch(() => {});
  },
  async get(id) {
    if (!db) {
      const all = readLocalJSON(PREVIEW_STORE, {}) || {};
      return all[id] || null;
    }
    const col = collection(db, 'artifacts', appId, 'public', 'data', 'backups');
    const first = await getDoc(doc(col, id));
    if (!first.exists()) return null;
    const meta = first.data();
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, (Number(meta.n) || 1) - 1) }, (_, i) => getDoc(doc(col, `${id}_c${i + 1}`)).then((s) => s.data()))
    );
    return [meta, ...rest];
  },
};

// ---------- cloud backup with a recovery code ----------
export async function cloudBackup(code, data) {
  const json = enc.encode(JSON.stringify(data));
  const { data: packed, gz } = await gzip(json);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(code), packed);
  const text = b64(cipher);
  const parts = [];
  for (let i = 0; i < text.length; i += CHUNK) parts.push(text.slice(i, i + CHUNK));
  const id = await backupId(code);
  const docs = parts.map((p, i) => (i === 0 ? { v: BACKUP_VERSION, iv: b64(iv), gz, n: parts.length, at: Date.now(), d: p } : { d: p }));
  await store.put(id, docs);
  return { bytes: text.length, chunks: parts.length };
}

export async function cloudRestore(rawCode) {
  const code = normalizeCode(rawCode);
  if (!code) throw new Error('bad-code');
  const docs = await store.get(await backupId(code));
  if (!docs || !docs[0]) throw new Error('not-found');
  const meta = docs[0];
  const cipher = unb64(docs.map((d) => d?.d || '').join(''));
  let plain;
  try {
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(meta.iv) }, await keyFor(code), cipher));
  } catch {
    throw new Error('wrong-code');
  }
  const bytes = meta.gz ? await gunzip(plain) : plain;
  const data = JSON.parse(dec.decode(bytes));
  if (!isVexelBackup(data)) throw new Error('not-vexel');
  return { data, code, at: meta.at ? new Date(meta.at) : null };
}

// ---------- backup file ----------
export async function saveBackupFile(data) {
  const name = `Vexel backup ${new Date().toISOString().slice(0, 10)}.json`;
  const text = JSON.stringify(data, null, 1);
  const file = new File([text], name, { type: 'application/json' });
  // iPhone: the share sheet has "Save to Files" (iCloud Drive)
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Vexel backup' });
      return { ok: true, via: 'share' };
    }
  } catch (err) {
    if (err?.name === 'AbortError') return { ok: false, reason: 'cancelled' };
  }
  try {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return { ok: true, via: 'download' };
  } catch {
    return { ok: false, reason: 'blocked' };
  }
}

export async function readBackupFile(file) {
  const text = await file.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('not-json');
  }
  // Older exports: { profile, workouts }
  if (!data.app && data.profile && Array.isArray(data.workouts)) data = { app: 'vexel', version: 0, ...data, bodyweight: data.bodyweight || [] };
  if (!isVexelBackup(data)) throw new Error('not-vexel');
  return data;
}

// ---------- putting a backup back ----------
// mode 'merge': add everything from the backup, keep what's here
// mode 'replace': this phone ends up exactly like the backup
export async function restoreIntoAccount({ user, data, mode = 'merge', currentWorkouts = [], currentBodyweight = [], onProgress }) {
  const uid = user?.uid;
  const prof = { ...data.profile, onboarded: true };
  if (!uid || !db) return { local: true, profile: prof, workouts: data.workouts, bodyweight: data.bodyweight || [] };

  const base = ['artifacts', appId, 'users', uid];
  const writes = [];
  writes.push((b) => b.set(doc(db, ...base, 'profile', 'main'), prof, { merge: mode === 'merge' }));
  (data.workouts || []).forEach((w, i) => {
    const { id, ...rest } = w;
    writes.push((b) => b.set(doc(db, ...base, 'workouts', id || `restored-${Date.now()}-${i}`), rest));
  });
  (data.bodyweight || []).forEach((bw, i) => {
    const { id, ...rest } = bw;
    writes.push((b) => b.set(doc(db, ...base, 'bodyweight', id || `restored-bw-${Date.now()}-${i}`), rest));
  });
  if (mode === 'replace') {
    const keepW = new Set((data.workouts || []).map((w) => w.id));
    const keepB = new Set((data.bodyweight || []).map((b) => b.id));
    currentWorkouts.filter((w) => !keepW.has(w.id) && !String(w.id).startsWith('local-')).forEach((w) => writes.push((b) => b.delete(doc(db, ...base, 'workouts', w.id))));
    currentBodyweight.filter((x) => !keepB.has(x.id)).forEach((x) => writes.push((b) => b.delete(doc(db, ...base, 'bodyweight', x.id))));
  }
  for (let i = 0; i < writes.length; i += 400) {
    const batch = writeBatch(db);
    writes.slice(i, i + 400).forEach((w) => w(batch));
    await batch.commit();
    onProgress?.(Math.min(1, (i + 400) / writes.length));
  }

  // The old account's squad spot would show up as a ghost member: remove it
  if (data.uid && data.uid !== uid) {
    new Set([prof.squadCode, ...(Array.isArray(prof.squads) ? prof.squads.map((s) => s?.code) : [])].filter(Boolean)).forEach((code) =>
      deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'squad_members', `${code}_${data.uid}`)).catch(() => {})
    );
  }
  return { local: false, profile: prof };
}
