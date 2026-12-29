// Each published build gets a distinct, complete set of offline assets.
const prefix='street-rush-shell-',version=prefix+'8c86c92a9d150c79';
const assets=['/','/pad36.js','/style36.css','/pacific.jpg','/coast.jpg','/engine36.js','/sound36.js','/manifest.webmanifest','/rush-192.png','/rush-512.png','/rush-mask.png','/rush-ios.png','/ranges.jpg','/ranges.bin'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(version);
 const mobile=/iPhone|iPad|iPod|Macintosh.*Mobile/i.test(self.navigator?.userAgent||'');
 for(const path of assets){
  if(path==='/ranges.jpg'&&mobile)continue;
  const res=await fetch(new Request(new URL(path,self.location.origin),{cache:'reload'}));
  if(!res.ok)throw Error('Offline asset failed '+path);
  await cache.put(path,res)
 }
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==version)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin)return;
 const path=url.pathname==='/index.html'?'/':url.pathname==='/iphone/'?'/iphone':url.pathname;
 if(/^\/(cars|world|sounds|tex|sky|people)\//.test(path)){ // Models and scenery are kept after first use.
  e.respondWith((async()=>{
   const cache=await caches.open(version),hit=await cache.match(req);if(hit)return hit;
   const res=await fetch(req);if(res.ok)await cache.put(req,res.clone());return res
  })());return
 }
 if(!assets.includes(path))return; // Race rooms always use the network.
 e.respondWith((async()=>{
  const cache=await caches.open(version);
  if(path==='/'||path==='/iphone'){
   try{
    const res=await Promise.race([fetch(req),new Promise(resolve=>setTimeout(()=>resolve(null),2500))]);
    if(res?.ok&&res.headers.get('Content-Type')?.includes('text/html'))return res;
   }catch{}
  }
  return await cache.match(path)||fetch(req);
 })());
});
