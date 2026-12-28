// All game assets are inline. Cache only the two launch pages and the install files.
const base=self.registration.scope
const prefix='frostrun:'+base+':'
const cacheId=prefix+'__CACHE_VERSION__'
const urls=['./','ru.html','manifest.webmanifest','icon-192.png','icon-512.png'].map(file=>new URL(file,base).href)
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheId)
    await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys()
    await Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==cacheId).map(key=>caches.delete(key)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET')return
  const url=new URL(request.url)
  url.search=url.hash=''
  const key=url.href===base+'index.html'?base:url.href===base+'ru'?base+'ru.html':url.href
  if(!urls.includes(key))return
  // Leave the actual navigation URL intact so an offline ?track= still works.
  event.respondWith((async()=>{
    try{return await fetch(request)}
    catch(error){
      const fallback=await caches.match(key,{cacheName:cacheId})
      if(!fallback)throw error
      return fallback
    }
  })())
})
