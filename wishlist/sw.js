// Service worker de Wishlist : l'app s'ouvre même hors connexion (dernière version en cache).
// Ne touche qu'à ses propres caches (« wishlist-… ») : Suivi mode partage la même origine.
const VERSION = "wishlist-v1";
const FICHIERS = [
  "./", "./index.html", "./styles.css?v=1", "./app.js?v=1", "../supabase.js?v=17",
  "./bodoni.woff2", "./bodoni-italique.woff2", "../bricolage.woff2", "./manifest.webmanifest",
  "./icon-192.png", "./apple-touch-icon.png", "./favicon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k.startsWith("wishlist-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Réseau d'abord, cache en secours ; la page est toujours revalidée pour voir les mises à jour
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
