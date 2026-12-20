/* Offline support: cache the app files; network first so updates arrive when online. */
const CACHE = "hind-english-v1";
const FILES = ["./", "index.html", "manifest.webmanifest", "css/app.css", "css/shell.css", "css/dashboard.css", "css/mobile.css",
  "js/content.js", "js/speech.js", "js/charts.js", "js/engine.js", "js/views.js", "js/main.js", "icons/icon-192.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});
