// TRAX: funciona sin conexión. La página y room.js se piden primero a la red (así llegan las actualizaciones);
// los autos, íconos y librerías se sirven del caché y se renuevan por detrás.
const CACHE='trax-v1',MAPA='trax-mapa-3',PAG='./index.html'; // el suelo del mundo abierto no cambia: se baja una sola vez
const BASE=[PAG,'./manifest.webmanifest','./icono/icono-192.png','./icono/icono-512.png'];
// Baldosas del suelo que cambiaron en esta versión: se vuelven a bajar
const CAMBIO=['14_27','19_25','18_25','18_26','19_26','15_27','14_26','15_26','16_26','16_25','17_25','17_24','18_24','13_26','13_27','19_27','20_27','20_28','20_26','21_28','21_29','21_30','22_29','22_30','20_29','21_31','22_31','21_32','22_28','15_25','22_32'];
const CDN=/^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com)\//;
// De la página se guarda una sola copia, siempre la última. Antes quedaba una por dirección y sin señal podía abrir la más vieja
const raiz=new URL('./',self.registration.scope).pathname,esJuego=u=>u.pathname===raiz||u.pathname===raiz+'index.html';
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(BASE.map(u=>new Request(u,{cache:'no-cache'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==CACHE&&k!==MAPA)await caches.delete(k);
  const c=await caches.open(CACHE),una=new URL(PAG,self.registration.scope).href;
  for(const r of await c.keys())if(esJuego(new URL(r.url))&&r.url!==una)await c.delete(r);
  const m=await caches.open(MAPA);await Promise.all(CAMBIO.map(b=>m.delete('./mapa/'+b+'.webp')));
  await self.clients.claim()})())});
const espera=t=>new Promise(r=>setTimeout(r,t));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url),propio=u.origin===location.origin;
  if(!propio&&!CDN.test(r.url))return; // Firebase, Google y el resto van directo a la red
  const primeroRed=propio&&(r.mode==='navigate'||u.pathname.endsWith('.html')||u.pathname.endsWith('/')||u.pathname.endsWith('room.js'));
  if(primeroRed){
    const clave=esJuego(u)?PAG:r,pide=()=>fetch(r.url,{cache:'no-cache',credentials:'same-origin'});
    e.respondWith((async()=>{
      // Con mala señal se intenta de nuevo antes de abrir la copia guardada
      for(let i=0;i<3;i++){try{const res=await pide();if(res.ok&&!res.redirected){const c=res.clone();e.waitUntil(caches.open(CACHE).then(k=>k.put(clave,c)).catch(()=>{}))}return res.redirected?Response.redirect(res.url):res}catch{if(i<2)await espera(500+i*900)}}
      const c=await caches.open(CACHE);return await c.match(clave)||(r.mode==='navigate'?await c.match(PAG):null)||Response.error()})());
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
