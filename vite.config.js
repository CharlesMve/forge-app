import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    // Offline support: caches the app on the phone so it opens with no signal.
    // A new version downloads by itself, then waits: the app asks for it (src/app/useNewVersion.js).
    VitePWA({
      registerType: 'prompt',
      injectRegister: false, // (the app does it itself, once you're in)
      manifest: false, // the app manifest + icons live in public/ (manifest.webmanifest)
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,woff2}'],
        globIgnores: ['**/icon-512.png'], // only the Home Screen install needs the big icon
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        // The server functions under /api must never be answered by the offline page, and neither must Google sign-in (/__/auth)
        navigateFallbackDenylist: [/^\/api\//, /^\/__\//],
        cleanupOutdatedCaches: true,
        // Push notifications: shows them, badges the icon, opens the right screen on tap
        importScripts: ['push-sw.js'],
      },
    }),
  ],
});
