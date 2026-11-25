/* M1M0NEY 2 — service worker: la app entera en caché, para que funcione sin conexión.
   Solo toca sus propias cachés («m1m0ney2-…»): la v1 vive en el mismo dominio.
   Vive en /v2/: los iconos son los de la raíz, que comparte con la v1. */
const CACHE = "m1m0ney2-v5";
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "../icon-180.png", "../icon-192.png", "../icon-512.png", "../icon-maskable-512.png", "../favicon-64.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("m1m0ney2-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== location.origin) return;   /* el cambio de divisas no se cachea */
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true }).then((hit) => {
    const red = fetch(e.request).then((res) => { if (res && res.ok) c.put(e.request, res.clone()); return res; });
    if (hit) { red.catch(() => {}); return hit; }
    return red.catch(() => e.request.mode === "navigate" ? c.match("./index.html") : Response.error());
  })));
});
