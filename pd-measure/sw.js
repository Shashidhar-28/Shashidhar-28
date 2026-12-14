// Offline cache. Big assets (wasm, model, images) cache-first; code and pages network-first so updates arrive.
const C = 'pdm-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const put = r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); } return r; };
  const big = /\.(wasm|task|jpg|png)$/.test(u.pathname);
  e.respondWith(big
    ? caches.match(e.request).then(hit => hit || fetch(e.request).then(put))
    : fetch(e.request).then(put).catch(() => caches.match(e.request)));
});
