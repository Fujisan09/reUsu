const prefix='fuei-tech-record-'+new URL(self.registration.scope).pathname+'-'
const name=prefix+'0026f01dc4fd'
const assets=["Inter-license.txt","Noto-license.txt","app.webmanifest","diagram.png","inter.woff2","mark-192.png","mark-512.png","mark.svg","report.ttf","sample/atelier.webp","sample/frame.webp","sample/hands.webp","sample/hoist.webp","sample/measure.webp","sample/pool.webp","sample/pump.webp","sample/rail.webp","sample/rig.webp","licenses.txt","work-1ac455e49fc9.js","work-1e16fcf65506.css","index.html"].map(p=>new URL(p,self.registration.scope).href)
const home=new URL('index.html',self.registration.scope).href
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(name)
 await cache.addAll(assets.map(path=>new Request(path,{cache:'reload',credentials:'same-origin'})))
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return
 const path=url.origin+url.pathname
 const key=(path===self.registration.scope||path===home)?home:path
 if(!assets.includes(key))return
 e.respondWith((async()=>{
  const cache=await caches.open(name)
  const result=await cache.match(key)
  if(result)return result
  return fetch(req)
 })())
})
