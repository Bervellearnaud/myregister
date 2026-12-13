const CACHE_NAME = 'coti-shell-v1'
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-512x512-maskable.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    await cache.addAll(APP_SHELL)

    // Pre-cache the hashed Vite JS/CSS entry files so the app opens offline
    // after its first successful online visit.
    const html = await (await cache.match('/index.html')).text()
    const assetPaths = [...html.matchAll(/(?:src|href)="(\/[^\"]+)"/g)]
      .map((match) => match[1])
      .filter((path) => path.startsWith('/assets/'))

    await Promise.all(assetPaths.map(async (path) => {
      try {
        const response = await fetch(path, { cache: 'reload' })
        if (response.ok) await cache.put(path, response)
      } catch {
        // Keep install successful when an optional asset cannot be fetched.
      }
    }))

    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((key) => key.startsWith('coti-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      const copy = response.clone()
      caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy))
      return response
    }).catch(async () => (await caches.match('/index.html')) || Response.error()))
    return
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone()
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
    }
    return response
  }).catch(() => Response.error())))
})
