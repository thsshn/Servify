// Servify Admin: notifications + quick open
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Servify Admin', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Servify Admin', {
    body: d.body || 'Something needs your review', tag: d.tag || 'servify', renotify: true,
    icon: '/admin-app/icon-192.png', badge: '/admin-app/badge-96.png', data: { url: d.url || '/admin-app/' }, vibrate: [120, 60, 120],
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || '/admin-app/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    for (const c of cs) if (c.url.includes('/admin-app/')) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
self.addEventListener('fetch', () => {}); // needed for install; always uses the network
