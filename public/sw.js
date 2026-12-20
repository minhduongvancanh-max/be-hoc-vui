// Only cache public static files and high-quality neural lesson audio (never cache no-store fallback audio).
const PREFIX = 'behocvui-public-';
const CACHE = PREFIX + 'v8';
const MAX_ENTRIES = 220;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const audio = url.pathname === '/api/tts';
  const asset = /^\/(assets|images)\//.test(url.pathname);
  if ((!asset && !audio) || request.headers.has('authorization')) return;
  if (request.headers.has('range') && request.headers.get('range') !== 'bytes=0-') return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    const age = cached ? Date.now() - Date.parse(cached.headers.get('date') || '') : Infinity;
    if (cached && (url.pathname.startsWith('/assets/') || age < 86400000)) return cached;

    const response = await fetch(request);
    const type = response.headers.get('content-type') || '';
    const cacheControl = response.headers.get('cache-control') || '';
    const allowCache = !/no-store/i.test(cacheControl);
    if (response.status === 200 && allowCache && (audio ? type.startsWith('audio/') : /javascript|css|image\/|font\//.test(type))) {
      const copy = response.clone();
      event.waitUntil((async () => {
        await cache.put(request, copy);
        const keys = await cache.keys();
        await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES)).map(key => cache.delete(key)));
      })().catch(() => {}));
    }
    return response;
  })().catch(() => fetch(request)));
});
