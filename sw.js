const cacheName='alnashar-shell-v36-2';
const shell=['./','./royal.css','./index.html','./data.js','./assets.js','./poem.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll(shell))
));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for (const key of await caches.keys())
    if (key.startsWith('alnashar-shell-') && key!==cacheName) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if (request.method!=='GET' || !shell.some(path=>new URL(path,self.location).href===request.url)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try {
      const response=await fetch(request);
      if (response.ok) await cache.put(request,response.clone());
      return response;
    } catch {
      return await cache.match(request) || Response.error();
    }
  })());
});
