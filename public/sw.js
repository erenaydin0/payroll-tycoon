// Offline support for the home-screen app.
// Pages use the network first. Keep the previous offline page until the new app can boot offline.
// v2: the Google Fonts entries of v1 are dropped with the old cache on activate.
// v3: art files keep their names but are now cropped (placed by src/art/artRects.ts), so the old full-canvas copies go.
// v4: the room files keep their names but their right wall cap changed (P3), so the old copies go.
// Art is cached only as it is fetched: a device keeps just the set (1x, x2/, x3/, x5/ or x7/) its screen shows.
// Hashed scripts and styles (/assets/*.js, *.css; the hash changes with the content) are cache-first and stay until a
// newer build no longer lists them in /build-files.json (written by vite.config.ts); the listed files the device has not
// fetched yet are downloaded once in the background. Until H3b every script index.html did not name was dropped on each
// page load, so the lazy chunks of the tabs and sheets were lost offline. Nothing the v4 cache holds is wrong, so the
// cache name stays.
const CACHE = 'payroll-tycoon-v4'
const HASHED = /^\/assets\/[^/]+\.(?:js|css)$/
// Hosts may answer with `Vary: Origin`; a module script asks with an Origin header and the cache fill without one, and
// the file is the same either way, so the cache ignores Vary (without this nothing matched offline).
const MATCH = { ignoreVary: true }

function usableAsset(path, response) {
  if (!response?.ok) return false
  const type = response.headers.get('content-type') ?? ''
  if (path.endsWith('.js')) return /\b(?:java|ecma)script\b/i.test(type)
  if (path.endsWith('.css')) return type.startsWith('text/css')
  return true
}

/**
 * Brings the cached hashed files in line with this build: drops those of older builds and downloads the ones still
 * missing (the lazy chunks of tabs and sheets not opened yet), so every screen opens offline. Only when this build's
 * list is at hand and names every file the cached page loads (a deploy between the page and the list fetch leaves the
 * cache as it is until the next load). A file that fails to download is tried again on the next page load.
 */
async function syncBuild(cache, pagePaths) {
  let files
  try {
    const res = await fetch('/build-files.json', { cache: 'no-store' })
    if (!res.ok) return
    files = new Set((await res.json()).files)
  } catch {
    return
  }
  if (![...pagePaths].every((path) => files.has(path))) return
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname
    if (HASHED.test(path) && !files.has(path)) await cache.delete(request)
  }
  for (const path of files) {
    if (!HASHED.test(path) || usableAsset(path, await cache.match(path, MATCH))) continue
    try {
      const asset = await fetch(path)
      if (usableAsset(path, asset)) await cache.put(path, asset)
    } catch { /* offline or a failed download: the next page load tries again */ }
  }
}

async function cachePage(response) {
  if (!response.ok) throw new Error('Could not load the game page')
  const html = await response.clone().text()
  // Vite puts the entry script and styles in /assets with content hashes.
  const paths = new Set(Array.from(html.matchAll(/(?:src|href)="(\/assets\/[^"\s]+\.(?:js|css))"/g), (match) => match[1]))
  if (![...paths].some((path) => path.endsWith('.js'))) throw new Error('Game entry script missing')
  const cache = await caches.open(CACHE)
  await Promise.all([...paths].map(async (path) => {
    if (usableAsset(path, await cache.match(path, MATCH))) return
    const asset = await fetch(path)
    if (!usableAsset(path, asset)) throw new Error(`Could not cache ${path}`)
    await cache.put(path, asset)
  }))
  await cache.put('/', response)
  await syncBuild(cache, paths)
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
      fresh.then(async (res) => res.ok ? res : (await caches.match('/', MATCH)) ?? res),
    )
    return
  }

  const cache = caches.open(CACHE)

  // A hashed file never changes: the cached copy is the answer; the network only fills a gap.
  if (HASHED.test(url.pathname)) {
    let copy = null
    const answer = cache.then(async (store) => {
      const cached = await store.match(req, MATCH)
      if (cached && usableAsset(url.pathname, cached)) return cached
      const res = await fetch(req)
      if (usableAsset(url.pathname, res)) copy = res.clone()
      return res
    })
    event.respondWith(answer)
    event.waitUntil(answer.then(async () => { if (copy) await (await cache).put(req, copy) }).catch(() => {}))
    return
  }

  // Art and the other files keep their names: answer from the cache when possible and refresh it from the network.
  const fresh = fetch(req).catch(() => Response.error())
  event.waitUntil(fresh.then((res) => {
    if (usableAsset(url.pathname, res)) {
      const copy = res.clone()
      return cache.then((store) => store.put(req, copy))
    }
  }).catch(() => {}))
  event.respondWith(cache.then(async (store) => {
    const cached = await store.match(req, MATCH)
    return cached && usableAsset(url.pathname, cached) ? cached : fresh
  }).catch(() => fresh))
})
