const CACHE_NAME = "apsan-management-shell-v1";
const APP_SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icons/apsan-icon.svg"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // HTML navigation: network first, cached app shell as a fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put("/", copy));
        }
        return response;
      }).catch(() => caches.match("/").then(cached => cached || new Response(
        "<!doctype html><html lang='pt'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>APSAN Management</title><body style='font-family:Arial,sans-serif;padding:2rem;color:#082b5b'><h1>APSAN Management</h1><p>Está sem ligação à internet. Verifique a sua ligação e tente novamente.</p></body></html>",
        { headers: { "Content-Type": "text/html; charset=utf-8" } }
      )))
    );
    return;
  }

  // Cache only same-origin static shell assets; let Firebase/API traffic stay network-only.
  const isShellAsset = /\.(?:css|js|svg|png|jpg|jpeg|webp|woff2?)$/i.test(url.pathname)
    || url.pathname === "/manifest.webmanifest";
  if (isShellAsset) {
    event.respondWith(
      caches.match(request).then(cached => {
        const network = fetch(request).then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        });
        return cached || network;
      })
    );
  }
});
