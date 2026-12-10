"use strict";
/* Mi Caja — PixelAndina · service worker
   Cachea solo el esqueleto de la app (HTML, manifest, íconos).
   Los datos del negocio viven en localStorage y NUNCA se tocan aquí:
   actualizar la app no borra ventas, fiados ni ajustes.
   Todas las rutas son relativas, para funcionar en una subruta
   (por ejemplo /mi-caja/ en GitHub Pages). */
var CACHE = "mi-caja-v1";
var SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* allSettled: si un ícono faltara, la app igual queda instalada */
      return Promise.allSettled(SHELL.map(function (url) { return cache.add(url); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        /* Solo cachés viejas de esta app; jamás datos del usuario */
        return (key !== CACHE && key.indexOf("mi-caja-") === 0) ? caches.delete(key) : null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* WhatsApp y demás: directo a la red */

  /* Red primero (actualizaciones llegan solas), caché si no hay conexión.
     Sin internet la app abre completa desde la caché. */
  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        if (req.mode === "navigate") return caches.match("./index.html");
        return new Response("", { status: 504, statusText: "Sin conexión" });
      });
    })
  );
});
