// Service worker : l'app s'ouvre même hors connexion (dernière version en cache).
const VERSION = "suivi-mode-v15";
const FICHIERS = [
  "./", "./index.html", "./styles.css?v=15", "./app.js?v=15", "./supabase.js?v=15",
  "./bricolage.woff2", "./manifest.webmanifest",
  "./icon-192.png", "./apple-touch-icon.png", "./favicon.png",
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

// Réseau d'abord, cache en secours. La page elle-même est toujours revalidée auprès du serveur,
// pour qu'une mise à jour publiée apparaisse dès la réouverture. Les appels Supabase ne passent pas ici.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  const reseau = e.request.mode === "navigate"
    ? fetch(url.href, { cache: "no-cache", credentials: "same-origin" })
    : fetch(e.request);
  e.respondWith(
    reseau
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
