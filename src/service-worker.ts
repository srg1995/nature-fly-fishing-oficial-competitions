/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

/**
 * Service worker: permite abrir la plica digital del río sin cobertura.
 * - JS/CSS de la app y estáticos: caché primero (cambian con cada versión).
 * - Página "Plica en el río" y sus datos: red primero, caché si no hay red.
 * - Todo lo demás (APIs incluidas) va siempre a la red.
 */
import { build, files, version } from "$service-worker";

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `nff-${version}`;
const ASSETS = new Set([...build, ...files]);
const RUTA_RIO = /^\/panel\/competiciones\/[^/]+\/rio\/?(__data\.json)?$/;

sw.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([...ASSETS]))
      .then(() => sw.skipWaiting())
  );
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => sw.clients.claim())
  );
});

sw.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== sw.location.origin) return;

  if (ASSETS.has(url.pathname)) {
    event.respondWith(caches.match(request).then((r) => r ?? fetch(request)));
    return;
  }

  if (RUTA_RIO.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const res = await fetch(request);
          if (res.ok) await cache.put(request, res.clone());
          return res;
        } catch {
          const cached = await cache.match(request, { ignoreSearch: true });
          if (cached) return cached;
          throw new Error("Sin conexión y sin copia en caché");
        }
      })()
    );
  }
});
