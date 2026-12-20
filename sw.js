const STATIC_CACHE = "jsvk-ink-and-gold-v8";

const PRECACHE_URLS = [
  "/",
  "/career",
  "/beyond-work",
  "/manifest.webmanifest?v=6",
  "/favicon.svg",
  "/icons/android/launchericon-192x192.png?v=6",
  "/icons/android/launchericon-512x512.png?v=6",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      await cache.addAll(PRECACHE_URLS.map(url => new Request(url, { cache: "reload" })));
      await self.skipWaiting();
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const stale = keys.filter((key) => key === "static-v2" || (key.startsWith("jsvk-ink-and-gold-") && key !== STATIC_CACHE));
    await Promise.all(stale.map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(STATIC_CACHE);
      return await cache.match(request) ?? await cache.match("/") ?? Response.error();
    }));
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(STATIC_CACHE);
    return await cache.match(request) ?? fetch(request);
  })());
});
