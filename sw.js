const V='curso-bnb-219c3a1c40',F=["./", "app.js", "aulas.js", "estado.js", "fontes/jetbrains-mono-latin-wght-normal.woff2", "fontes/schibsted-grotesk-latin-wght-normal.woff2", "fontes/source-sans-3-latin-wght-italic.woff2", "fontes/source-sans-3-latin-wght-normal.woff2", "icone-180.png", "icone-192.png", "icone-512.png", "index.html", "lista.js", "manifest.webmanifest", "tinta.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('curso-bnb-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(V).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
