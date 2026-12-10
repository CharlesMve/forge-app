/* FORGE push notifications: loaded into the app's service worker.
   Shows each push (iPhone requires every push to show something), keeps the
   app icon badge in sync, and opens the right screen when tapped. */
/* eslint-disable no-restricted-globals */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'FORGE', body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'FORGE';
  const options = {
    body: data.body || '',
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    timestamp: Date.now(),
    data: { url: data.url || '/', kind: data.kind || '' },
  };
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(title, options);
      if (typeof data.badge === 'number' && self.navigator && self.navigator.setAppBadge) {
        try {
          await self.navigator.setAppBadge(data.badge);
        } catch (e) {
          /* badges not allowed */
        }
      }
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        if ('focus' in client) {
          client.postMessage({ type: 'forge-open', url: target });
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })()
  );
});
