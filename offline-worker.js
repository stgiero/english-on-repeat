/* global offlineBuild */
const scope = new URL(self.registration.scope)
const cachePrefix = 'english-on-repeat:' + scope.pathname + ':'
const cacheName = cachePrefix + offlineBuild.version
const shell = new URL('index.html', scope).href
const appFiles = new Set(offlineBuild.paths.map(path => new URL(path, scope).href))

async function saveMissingFiles() {
  const cache = await caches.open(cacheName)
  const savedUrls = new Set((await cache.keys()).map(request => request.url))
  const missingFiles = [...appFiles].filter(url => !savedUrls.has(url))
  if (missingFiles.length) {
    await cache.addAll(missingFiles.map(url => new Request(url, { cache: 'reload' })))
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    try {
      await saveMissingFiles()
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

self.addEventListener('message', event => {
  const port = event.ports[0]
  if (event.data?.type !== 'check-offline-cache' || !port) return

  event.waitUntil(saveMissingFiles().then(
    () => port.postMessage({ ready: true }),
    () => port.postMessage({ ready: false }),
  ))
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
