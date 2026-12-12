// CRITICAL: You MUST change this string (e.g., v3, v4) every time you deploy a new update!
const CACHE_NAME = "nexplay-2026-12-13-2504051";

const ASSETS = [
  "/",
  "/nexplay",
  "/nexplay.css",
  "/css/crosswordnexus.css",
  "/css/crossword.shared.css",
  "/css/crossword.mobile.css",
  "/js/crosswords.js",
  "/js/crossword.shared.js",
  "/js/crossword.mobile.js",
  "/lib/jquery.js",
  "/lib/bz2.min.js",
  "/lib/jscrossword_combined.js",
  "/lib/jszip.min.js",
  "/lib/lscache.min.js",
  "/lib/localforage.min.js",
  "/manifest.json",
  "/images/xw-solve-icon-192.png",
  "/images/xw-solve-icon-512.png",
  "/images/nexplay.svg",
  "/images/nexus2.png",
  "/volumes.json",
  "/help/aide.html",
  "/help/aide-bureau.html",
  "/help/aide-mobile.html",
  "/help/aide.css",
  "/help/img/volumes.png",
  "/help/img/crosswords.png",
  "/help/img/qr-export.png",
  "/help/img/desktop-main.png",
  "/help/img/desktop-check-menu.png",
  "/help/img/desktop-reveal-menu.png",
  "/help/img/desktop-settings.png",
  "/help/img/mobile-main.png",
  "/help/img/mobile-drawer.png",
  "/help/img/mobile-list.png",
  "/help/img/mobile-settings.png"
];

// Chrome refuses to serve a response flagged `redirected` to a navigation
// (Cloudflare Pages 308-redirects /x.html -> /x). Re-wrap it so the flag is gone.
async function clean(response) {
  if (!response.redirected) return response;
  return new Response(await response.blob(), {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    for (const url of ASSETS) {
      try {
        const response = await fetch(url);
        if (response.ok) await cache.put(url, await clean(response));
      } catch (e) {
        console.warn(`Failed to pre-cache: ${url}`);
      }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => key !== CACHE_NAME ? caches.delete(key) : Promise.resolve()));
    await clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url); // Extract the URL object from the request

  // checks whether a requested file is hosted on own server or on a third-party server (like a CDN).
  // location.origin: The domain where  Service Worker is actually running (website's home address).
  // url.origin: The scheme, domain, and port of the file being requested.
  if (req.method !== "GET" || url.origin !== location.origin) {
    return; // Let the browser handle these normally via network
  }

  if (req.mode === "navigate") { //Filters out background asset requests (like images, CSS, or API calls) and triggers only when the user is loading an HTML page.
    event.respondWith((async () => {
      try {
        const response = await fetch(req);
        // opaqueredirect: hand it back untouched and let the browser follow it
        if (response.type === "opaqueredirect") return response;
        if (response.ok) return await clean(response);
      } catch {}
      const exact = await caches.match(req, { ignoreSearch: true }); // ex. pages d'aide hors ligne
      if (exact) return exact;
      const cached = await caches.match("/");
      return cached || caches.match("/nexplay");
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;

    try {
      return await fetch(req);
    } catch (e) {
      // Return a graceful error instead of an uncaught rejection
      return new Response("Offline and not cached", { status: 503 });
    }
  })());
});
