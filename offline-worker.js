/* global offlineBuild */
const scope = new URL(self.registration.scope)
const cachePrefix = 'english-on-repeat:' + scope.pathname + ':'
const cacheName = cachePrefix + offlineBuild.version
const shell = new URL('index.html', scope).href
const appFiles = new Set(offlineBuild.paths.map(path => new URL(path, scope).href))

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    try {
      await cache.addAll([...appFiles].map(url => new Request(url, { cache: 'reload' })))
    } catch (error) {
      await caches.delete(cacheName)
      throw error
    }
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys
      .filter(key => key.startsWith(cachePrefix) && key !== cacheName)
      .map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  const isAppPage = request.mode === 'navigate' && url.origin === scope.origin
    && (url.pathname === scope.pathname || url.pathname === new URL(shell).pathname)
  if (!isAppPage && !appFiles.has(url.href)) return

  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return await cache.match(isAppPage ? shell : request) ?? fetch(request)
  })())
})
