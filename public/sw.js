// TapSync Safe Service Worker
// Caches ONLY immutable static assets, icons, and the offline fallback page.
// NEVER intercepts /q/, /n/, /s/, /api/, /login, Server Actions, or cross-origin requests.

const CACHE_NAME = "tapsync-static-v8";
const OFFLINE_URL = "/offline.html";
const PRECACHE_URLS = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never touch dynamic redirects, auth, or APIs
  if (
    url.pathname.startsWith("/q/") ||
    url.pathname.startsWith("/n/") ||
    url.pathname.startsWith("/s/") ||
    url.pathname.startsWith("/h/") ||
    url.pathname.startsWith("/r/") ||
    url.pathname.startsWith("/portal") ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/login")
  ) {
    return;
  }

  // Immutable Next.js static bundles, icons & stand design artworks: cache-first for 0ms loads
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/designs/")
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // Do NOT intercept document navigations (`request.mode === "navigate"`):
  // letting the browser & Next.js router go straight to the network avoids 150-400ms
  // idle Service Worker boot latency on tab switches and cold opens.
});
