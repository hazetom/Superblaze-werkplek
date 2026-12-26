// Houdt de app zelf beschikbaar, ook met slecht bereik.
// Eerst het netwerk, zodat een nieuwe versie meteen binnenkomt. GitHub zelf wordt nooit bewaard.

const CACHE = 'superblaze-werkplek-v10';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const kopie = res.clone();
          caches.open(CACHE).then((c) => c.put(event.request, kopie));
        }
        return res;
      })
      .catch(() => caches.match(event.request)),
  );
});
