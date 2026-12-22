/* Service worker BioVigie : coquille applicative en cache, données jamais interceptées. */
const APP_SHELL = ['./', './index.html', './manifest.webmanifest'];

/**
 * Nom de cache dérivé des fichiers buildés référencés par index.html.
 * Chaque déploiement a un hash différent → l'ancien cache est purgé à l'activation
 * au lieu de s'accumuler indéfiniment. Si le réseau est indisponible, on réutilise
 * le cache existant pour ne pas perdre la coquille hors ligne.
 */
async function resolveCacheName() {
  try {
    const res = await fetch('./index.html', { cache: 'no-cache' });
    const html = await res.text();
    const match = /assets\/index-[^"'\\]+?\.js/.exec(html);
    if (match) return 'biovigie-' + match[0].replace(/[^a-z0-9]+/gi, '-');
  } catch {
    /* hors ligne : on retombe sur le cache déjà en place */
  }
  const existing = (await caches.keys()).find((key) => key.startsWith('biovigie-'));
  return existing ?? 'biovigie-offline';
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    resolveCacheName()
      .then((name) => caches.open(name).then((cache) => cache.addAll(APP_SHELL)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    resolveCacheName()
      .then((name) =>
        caches
          .keys()
          .then((keys) =>
            Promise.all(keys.filter((key) => key !== name).map((key) => caches.delete(key)))
          )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // API météo Open-Meteo et géocodage : toujours réseau, jamais de cache
  if (url.hostname.endsWith('open-meteo.com')) {
    return;
  }

  // Navigation SPA : toujours revalider la page (sinon un déploiement peut
  // rester invisible longtemps à cause du cache HTTP), repli sur le shell en cache
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          const copy = response.clone();
          resolveCacheName().then((name) =>
            caches.open(name).then((cache) => cache.put('./index.html', copy))
          );
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Assets buildés (js/css/fonts/icônes) : cache d'abord, puis réseau + mise en cache
  if (['style', 'script', 'image', 'font'].includes(request.destination)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok && url.origin === self.location.origin) {
              const copy = response.clone();
              resolveCacheName().then((name) =>
                caches.open(name).then((cache) => cache.put(request, copy))
              );
            }
            return response;
          })
      )
    );
  }
});
