/* M1M0NEY 1 (guardada en /v1/ desde el 28 dic 2026) — service worker: la app entera cabe en la cache, asi funciona sin conexion. */
const CACHE = "m1m0ney1-v1";
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./favicon-64.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("m1m0ney1-") && k !== CACHE).map((k) => caches.delete(k))))   // solo las de la v1: la v2 usa «m1m0ney2-»
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (new URL(e.request.url).origin !== location.origin) return;   // nada de terceros
  e.respondWith(
    caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => {
      if (hit) {
        fetch(e.request).then((res) => {
          if (res && res.ok) caches.open(CACHE).then((c) => c.put(e.request, res.clone()));
        }).catch(() => {});
        return hit;
      }
      return fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => {
        /* Solo la navegacion cae de vuelta al HTML; una imagen o un CSS, no. */
        return e.request.mode === "navigate" ? caches.open(CACHE).then((c) => c.match("./index.html")) : Response.error();
      });
    })
  );
});
