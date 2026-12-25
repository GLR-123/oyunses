/* OyunSes web: service worker.
   Uygulamanın ana ekrandan hızlı açılması için dosyaları önbelleğe alır. Her zaman önce internetten güncelini dener,
   internet yoksa önbellekteki sürümü açar. Bildirime dokununca uygulamayı öne getirir. */
const CACHE = 'oyunses-__VERSION__';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // Firebase, PeerJS, YouTube vb. doğrudan gider
  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const action = e.notification.data || null;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs[0];
    if (c) { c.postMessage({ type: 'notification-click', action }); return c.focus(); }
    return self.clients.openWindow('./');
  }));
});
