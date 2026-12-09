// Service worker : l'app s'ouvre même hors connexion (dernière version en cache).
const VERSION = "suivi-mode-v1";
const FICHIERS = [
  "./", "./index.html", "./styles.css", "./app.js", "./vendor/supabase.js",
  "./fonts/bricolage.woff2", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/apple-touch-icon.png", "./icons/favicon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Réseau d'abord (toujours la dernière version), cache en secours. Les appels Supabase ne passent pas ici.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((rep) => {
        if (rep.ok) {
          const copie = rep.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copie));
        }
        return rep;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("./index.html"))),
  );
});
