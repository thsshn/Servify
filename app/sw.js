/* Servify app service worker: app shell offline, network-first for everything else.
   Never caches API calls or auth (Supabase is a different origin and is not touched). */
const V = 'servify-app-v1.0.0';
const SHELL = ['./', 'index.html', 'app.css', 'config.js', 'strings.js', 'vendor/supabase.js', 'js/main.js', 'js/core.js', 'js/browse.js', 'js/chat.js', 'js/account.js', 'js/provider.js', 'js/auth.js',
  'fonts/dm-sans-latin-400-normal.woff2', 'fonts/dm-sans-latin-500-normal.woff2', 'fonts/dm-sans-latin-700-normal.woff2', 'fonts/syne-latin-700-normal.woff2', 'fonts/syne-latin-800-normal.woff2', 'img/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/app/')) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((ca) => ca.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((m) => m || caches.match('index.html'))));
});
