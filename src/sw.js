// Cache only the fixed public learning shell: never auth, account/API responses,
// requests with credentials embedded in URLs, or unrelated origin routes.
const prefix='fullstack-learn-shell:'+self.registration.scope+':';
const CACHE=prefix+'__OFFLINE_VERSION__';
const paths=['','app.js','app.css','runner.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png'];
const urls=paths.map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{await cache.addAll(urls.map(url=>new Request(url,{cache:'reload',credentials:'omit'})));}catch(error){await caches.delete(CACHE);throw error;}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const url=new URL(req.url),shell=new URL(self.registration.scope);
 const isShell=req.mode==='navigate'&&url.origin===shell.origin&&url.pathname===shell.pathname;
 const key=isShell?shell.href:req.url;
 if(!urls.includes(key))return; // APIs and sign-in always use network.
 event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(key)||fetch(req);})());
});
self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('One small step, whenever you’re ready.',{
  body:'A five-minute lesson or a quick review is here for you. No catching up required.',
  icon:new URL('icon-192.png',self.registration.scope).pathname,badge:new URL('icon-192.png',self.registration.scope).pathname,tag:'learning-reminder',renotify:false,silent:true,data:{url:new URL(self.registration.scope).pathname}
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const scopePath=new URL(self.registration.scope).pathname;
  for(const client of windows){const url=new URL(client.url);if(url.origin===self.location.origin&&url.pathname.startsWith(scopePath)){await client.focus();return;}}
  await self.clients.openWindow(scopePath);
 })());
});
