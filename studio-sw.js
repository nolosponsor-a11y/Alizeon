'use strict';
const CACHE='alizeon-studio-shell-v091',OFFLINE='/offline-studio.html';
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.add(new Request(OFFLINE,{cache:'reload'})))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('alizeon-studio-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('message',event=>{if(event.data?.type==='ALIZEON_SKIP_WAITING')self.skipWaiting()});
self.addEventListener('fetch',event=>{const r=event.request,u=new URL(r.url);if(r.method!=='GET'||r.mode!=='navigate'||u.origin!==self.location.origin||!['/studio-prive','/studio-prive.html'].includes(u.pathname))return;event.respondWith(fetch(r,{cache:'no-store'}).catch(async()=>await caches.match(OFFLINE)||new Response('Alizéon Studio — connexion Internet requise.',{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}})))});
