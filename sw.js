const C='dg-course-230';
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if((/^dg\d+$/.test(k)||k.startsWith('dg-course-'))&&k!==C)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
if(u.pathname.includes('/courses/')&&u.pathname.endsWith('.json')){e.respondWith((async()=>{const c=await caches.open(C);try{const r=await fetch(e.request,{cache:'no-store'});if(r.ok)await c.put(e.request,r.clone());return r}catch(err){return await c.match(e.request)||Response.error()}})());return;}
e.respondWith(fetch(e.request,{cache:'no-store'}));});
