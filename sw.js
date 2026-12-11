/* =========================================
   ZUNO SERVICE WORKER
   Netz zuerst, bei fehlender Verbindung aus dem Speicher.
   So bekommt man online immer die neueste Version und
   offline die zuletzt geladene.

   Neue Datei in der App? -> unten in FILES eintragen.
========================================= */

const CACHE = "zuno-v1";

const FILES = [
  "./",
  "index.html",
  "css/app.css",
  "css/navigation.css",
  "games.css",
  "animations.css",
  "data/en.js",
  "data/fr.js",
  "data/de.js",
  "js/core.js",
  "js/enhancements.js",
  "js/speech.js",
  "js/navigation.js",
  "js/offline.js",
  "zuno-ai.js",
  "zuno-examples.js",
  "progress.js",
  "games.js",
  "app-icon.png",
  "IMG_2557.png",
  "IMG_2558.png",
  "IMG_2559.png",
  "IMG_2560.png",
  "IMG_2561.png",
  "IMG_2562.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key !== CACHE).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;

  /* Nur eigene Dateien; Supabase & Co. laufen normal übers Netz. */
  if (request.method !== "GET") return;
  if (new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request, { ignoreSearch: true }).then(cached =>
          cached ||
          (request.mode === "navigate" ? caches.match("index.html") : undefined) ||
          Response.error()
        )
      )
  );
});
