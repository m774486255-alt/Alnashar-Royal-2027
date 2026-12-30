const cacheName='alnashar-shell-v36-dev';
const shell=['./','./royal.css','./index.html','./data.js','./assets.js','./poem.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll(shell.map(path=>new Request(new URL(path,self.location),{cache:'reload'}))))
));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for (const key of await caches.keys())
    if (key.startsWith('alnashar-shell-') && key!==cacheName) await caches.delete(key);
  await self.clients.claim();
})()));
const shellUrls=new Set(shell.map(path=>new URL(path,self.location).href));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if (request.method!=='GET') return;
  const url=new URL(request.url);
  // Share links use the same static document. Never store their query strings.
  if (request.mode==='navigate') url.search='';
  if (!shellUrls.has(url.href)) return;
  event.respondWith((async()=>{
    const cached=await caches.match(url.href,{cacheName}).catch(()=>null);
    return cached || fetch(request);
  })());
});
