import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

// ============================================================================
// FIREBASE INITIALIZATION (SAFE, OUTSIDE COMPONENT)
// ============================================================================
let app = null;
export let auth = null;
export let db = null;
export const appId =
  typeof __app_id !== 'undefined'
    ? __app_id
    : typeof window !== 'undefined' && window.__app_id
    ? window.__app_id
    : 'forge-default-app';
try {
  const rawConfig =
    typeof __firebase_config !== 'undefined'
      ? __firebase_config
      : typeof window !== 'undefined' && window.__firebase_config
      ? window.__firebase_config
      : null;
  if (rawConfig) {
    const firebaseConfig = typeof rawConfig === 'string' ? JSON.parse(rawConfig) : rawConfig;
    // Signing in with Google goes out and comes back through the app's own address (vercel.json hands /__/auth on to
    // Firebase): an iPhone won't let it finish through any other one
    const { protocol, host, hostname } = window.location;
    if (protocol === 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(hostname)) firebaseConfig.authDomain = host;
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    try {
      // Persistent on-device cache: data loads and saves queue up even with no gym signal
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });
    } catch (cacheErr) {
      console.warn('Persistent cache unavailable, using memory cache:', cacheErr);
      db = getFirestore(app);
    }
  }
} catch (err) {
  console.error('Firebase init fallback (offline mode):', err);
}
