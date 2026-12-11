"use strict";
/* Catálogo que vende — PixelAndina · service worker
   Actualización atómica y versionada:
   - El HTML se pide a la red sin caché HTTP; sin conexión se usa la copia local.
   - CSS/JS/manifest/ícono llevan la versión en la URL y se precargan
     completos con no-store antes de activar el worker nuevo.
   - Si falta cualquier archivo crítico, la instalación falla y sigue
     trabajando la versión anterior, sin mezclar archivos de dos versiones.
   Los datos viven en localStorage y nunca se tocan aquí. El catálogo público
   viaja en el hash del enlace, que el navegador no manda a la red: la misma
   copia local abre la tienda también sin conexión. */
var BUILD = "1.0-r2";
var CACHE = "catalogo-que-vende-" + BUILD;
var SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=" + BUILD,
  "./styles.css?v=" + BUILD,
  "./app.js?v=" + BUILD,
  "./icon.svg?v=" + BUILD
];

function absoluta(ruta) { return new URL(ruta, self.registration.scope).href; }
function redSinCache(url) {
  return fetch(url, { cache: "no-store", credentials: "same-origin" });
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (ruta) {
        var url = absoluta(ruta);
        return redSinCache(url).then(function (res) {
          if (!res || !res.ok) throw new Error("No se pudo precargar " + ruta);
          return cache.put(url, res);
        });
      }));
    }).then(function () {
      return self.skipWaiting();
    }).catch(function (err) {
      return caches.delete(CACHE).then(function () { throw err; });
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return (key !== CACHE && key.indexOf("catalogo-que-vende-") === 0) ? caches.delete(key) : null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.href.indexOf(self.registration.scope) !== 0) return;

  var indice = absoluta("./index.html");
  var raiz = absoluta("./");

  if (req.mode === "navigate") {
    event.respondWith(
      redSinCache(indice).then(function (res) {
        if (!res || !res.ok) return res;
        var copiaIndice = res.clone();
        var copiaRaiz = res.clone();
        return caches.open(CACHE).then(function (cache) {
          return Promise.all([
            cache.put(indice, copiaIndice),
            cache.put(raiz, copiaRaiz)
          ]);
        }).then(function () { return res; });
      }).catch(function () {
        return caches.match(indice).then(function (cached) {
          return cached || new Response("", { status: 504, statusText: "Sin conexión" });
        });
      })
    );
    return;
  }

  var esActivoVersionado = SHELL.slice(2).some(function (ruta) {
    return absoluta(ruta) === url.href;
  });

  if (esActivoVersionado) {
    event.respondWith(
      caches.match(url.href).then(function (cached) {
        if (cached) return cached;
        return redSinCache(url.href).then(function (res) {
          if (!res || !res.ok) return res;
          var copia = res.clone();
          return caches.open(CACHE).then(function (cache) {
            return cache.put(url.href, copia);
          }).then(function () { return res; });
        });
      })
    );
    return;
  }

  /* Cualquier otro archivo propio también evita la caché HTTP. La copia
     local solo se usa si la red no responde. */
  event.respondWith(
    redSinCache(url.href).catch(function () {
      return caches.match(url.href).then(function (cached) {
        return cached || new Response("", { status: 504, statusText: "Sin conexión" });
      });
    })
  );
});
