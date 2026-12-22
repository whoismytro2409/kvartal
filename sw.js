'use strict';
const CACHE='kvartal-2-0', FILES=['./index.html','./style.css','./game.js','./levels.js','./cities.js','./traffic.js','./sandbox.js','./sandbox.css','./engine.js','./render.js','./sound.js','./manifest.webmanifest','./brand.svg','./title-graphic.svg','./icon-192.png','./icon-512.png'];
const scope=new URL(self.registration.scope);
const url=f=>new URL(f,scope);
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(FILES.map(f=>new Request(url(f),{cache:'reload'})));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('kvartal-')&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==scope.origin||!u.href.startsWith(scope.href))return;
 if(r.mode==='navigate'){
  e.respondWith((async()=>{try{const res=await fetch(r);if(!res.ok)throw Error('Unavailable');const c=await caches.open(CACHE);await c.put(url('./index.html'),res.clone());return res}catch{return await caches.match(url('./index.html'))||Response.error()}})());return;
 }
 const f=FILES.find(n=>url(n).pathname===u.pathname);if(!f)return;
 e.respondWith((async()=>{try{const res=await fetch(r);if(!res.ok)throw Error('Unavailable');const c=await caches.open(CACHE);await c.put(url(f),res.clone());return res}catch{return await caches.match(url(f))||Response.error()}})());
});
