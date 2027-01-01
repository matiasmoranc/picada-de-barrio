// TRAX: funciona sin conexión. La página y room.js se piden primero a la red (así llegan las actualizaciones);
// los autos, íconos y librerías se sirven del caché y se renuevan por detrás.
const CACHE='trax-v1',MAPA='trax-mapa-3'; // el suelo del mundo abierto no cambia: se baja una sola vez
const BASE=['./','./index.html','./manifest.webmanifest','./icono/icono-192.png','./icono/icono-512.png'];
const CDN=/^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com)\//;
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE&&k!==MAPA).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url),propio=u.origin===location.origin;
  if(!propio&&!CDN.test(r.url))return; // Firebase, Google y el resto van directo a la red
  const primeroRed=propio&&(r.mode==='navigate'||u.pathname.endsWith('.html')||u.pathname.endsWith('/')||u.pathname.endsWith('room.js'));
  if(primeroRed){
    e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(k=>k.put(r,c))}return res})
      .catch(()=>caches.match(r,{ignoreSearch:true}).then(x=>x||caches.match('./index.html'))));
    return;
  }
  if(propio&&u.pathname.includes('/mapa/')){
    e.respondWith(caches.open(MAPA).then(async k=>(await k.match(r))||fetch(r).then(res=>{if(res.ok)k.put(r,res.clone());return res})));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async k=>{
    const ya=await k.match(r);
    const red=fetch(r).then(res=>{if(res.ok||res.type==='opaque')k.put(r,res.clone());return res}).catch(()=>ya);
    return ya||red;
  }));
});
