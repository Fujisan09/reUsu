const scope = self.registration.scope
const door = new URL(scope).pathname.endsWith('/techo/')
const prefix = 'fuei-tech-record-' + new URL(scope).pathname + '-'
const name = prefix + 'dcce484cf2f4'
const assets = ["Inter-license.txt","Noto-license.txt","app.webmanifest","diagram.png","inter.woff2","mark-192.png","mark-512.png","mark.svg","report.ttf","sample/atelier.webp","sample/frame.webp","sample/hands.webp","sample/hoist.webp","sample/measure.webp","sample/pool.webp","sample/pump.webp","sample/rail.webp","sample/rig.webp","ocr/worker.min.js","ocr/tesseract-core-lstm.wasm.js","ocr/jpn.traineddata","vision/reader-v1.js","licenses.txt","work-76af0a182413.js","work-ee29a3f90a99.css","index.html"].map(
  (p) =>
    new URL(
      door && !['index.html', 'app.webmanifest', 'ocr/worker.min.js', 'vision/reader-v1.js'].includes(p)
        ? '../app/' + p
        : p,
      scope
    ).href
)
const home = new URL('index.html', scope).href
const core = assets.filter((url) => !url.includes('/ocr/'))
const ocr = assets.filter((url) => url.includes('/ocr/'))
const requests = (list) =>
  list.map((path) => new Request(path, { cache: 'reload', credentials: 'same-origin' }))
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(name)
      await cache.addAll(requests(core))
      const html = await (await cache.match(home)).text()
      const bundles = assets.filter((x) => /\/work-[0-9a-f]{12}\.(js|css)$/.test(x))
      if (!bundles.every((x) => html.includes(x.split('/').pop()))) throw Error('画面の更新中です。')
      // A slow or interrupted optional model download must not disable offline job entry.
      try {
        await cache.addAll(requests(ocr))
      } catch {}
      await self.skipWaiting()
    })()
  )
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== name) await caches.delete(key)
      await self.clients.claim()
    })()
  )
)
self.addEventListener('fetch', (e) => {
  const req = e.request,
    url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  const path = url.origin + url.pathname
  const key = path === scope || path === home ? home : path
  // No caching of parameters, private files, exports, or arbitrary navigations.
  if (!assets.includes(key)) return
  e.respondWith(
    (async () => {
      const cache = await caches.open(name)
      const result = await cache.match(key)
      if (result) return result
      const response = await fetch(req)
      if (response.ok && ocr.includes(key) && !url.search)
        await cache.put(key, response.clone()).catch(() => {})
      return response
    })()
  )
})
