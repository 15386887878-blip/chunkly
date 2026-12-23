'use strict';
// Every release has an immutable shell. Existing tabs finish using their original version.
const PREFIX='chunkly-shell-'+self.registration.scope+'-';
const CURRENT=PREFIX+'8d80ae0d969001c1';
const url=key=>new URL(key,self.registration.scope).href;
const files=["index.html","manifest.webmanifest","icon-192.png","icon-512.png","maskable.png","apple-touch-icon.png","cafe.webp","scenes.webp","share.png","CMUDICT_LICENSE.txt"].map(url);
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CURRENT).then(cache=>cache.addAll(files.map(s=>new Request(s,{cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CURRENT)await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const u=new URL(req.url);
  u.hash='';u.search='';
  const key=u.href===url('./')?url('index.html'):u.href;
  if(!files.includes(key))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CURRENT);
    const hit=await cache.match(key);
    if(hit)return hit;
    const res=await fetch(req);
    if(res.ok&&res.type==='basic')await cache.put(key,res.clone()).catch(()=>{});
    return res;
  })());
});
