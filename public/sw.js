// Offline support for the home-screen app.
// Pages use the network first. Keep the previous offline page until the new app can boot offline.
// v2: the Google Fonts entries of v1 are dropped with the old cache on activate.
// v3: art files keep their names but are now cropped (placed by src/art/artRects.ts), so the old full-canvas copies go.
// v4: the room files keep their names but their right wall cap changed (P3), so the old copies go.
// Art is cached only as it is fetched: a device keeps just the set (1x, x2/, x3/, x5/ or x7/) its screen shows.
const CACHE = 'payroll-tycoon-v4'

function usableAsset(path, response) {
  if (!response?.ok) return false
  const type = response.headers.get('content-type') ?? ''
  if (path.endsWith('.js')) return /\b(?:java|ecma)script\b/i.test(type)
  if (path.endsWith('.css')) return type.startsWith('text/css')
  return true
}

async function cachePage(response) {
  if (!response.ok) throw new Error('Could not load the game page')
  const html = await response.clone().text()
  // Vite puts the entry script and styles in /assets with content hashes.
  const paths = new Set(Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"\s]+\.(?:js|css))"/g), (match) => match[1]))
  if (![...paths].some((path) => path.endsWith('.js'))) throw new Error('Game entry script missing')
  const cache = await caches.open(CACHE)
  await Promise.all([...paths].map(async (path) => {
    if (usableAsset(path, await cache.match(path))) return
    const asset = await fetch(path)
    if (!usableAsset(path, asset)) throw new Error(`Could not cache ${path}`)
    await cache.put(path, asset)
  }))
  await cache.put('/', response)
  // Hashed scripts and styles of older builds are never asked for again: drop them so the cache does not grow with every deploy.
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname
    if (/^\/assets\/[^/]+\.(?:js|css)$/.test(path) && !paths.has(path)) await cache.delete(request)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(Promise.all([
    fetch('/', { cache: 'reload' }).then(cachePage),
    caches.open(CACHE).then((cache) => cache.add('/manifest.webmanifest')),
  ]).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // Only the game's own files; the font ships inside the build, so no other host is cached.
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    const fresh = fetch(req).catch(() => Response.error())
    event.waitUntil(fresh.then((res) => res.ok ? cachePage(res.clone()) : undefined).catch(() => {}))
    event.respondWith(
      fresh.then(async (res) => res.ok ? res : (await caches.match('/')) ?? res),
    )
    return
  }

  const cache = caches.open(CACHE)
  const fresh = fetch(req).catch(() => Response.error())
  event.waitUntil(fresh.then((res) => {
    if (usableAsset(url.pathname, res)) {
      const copy = res.clone()
      return cache.then((store) => store.put(req, copy))
    }
  }).catch(() => {}))
  event.respondWith(cache.then(async (store) => {
    const cached = await store.match(req)
    return cached && usableAsset(url.pathname, cached) ? cached : fresh
  }).catch(() => fresh))
})
