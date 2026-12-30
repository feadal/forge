const CACHE='forge-shell:'+new URL(self.registration.scope).pathname+':v33';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./apple-touch-icon-180.png','./favicon.svg','./favicon-64.png'];
const NETWORK_WAIT=3000;
const scope=new URL(self.registration.scope);
const shellURLs=new Set(ASSETS.map(a=>new URL(a,scope).href));
self.addEventListener('install',function(e){
  e.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    const entries=await Promise.all([...shellURLs].map(async url=>{
      const req=new Request(url,{cache:'reload',redirect:'error'}),resp=await fetch(req);
      if(!good(resp,req)||(appURL(url)&&!(resp.headers.get('Content-Type')||'').includes('text/html')))throw Error('Invalid shell response');
      return [req,resp];
    }));
    await Promise.all(entries.map(([req,resp])=>cache.put(req,resp)));
    return self.skipWaiting();
  })());
});
self.addEventListener('activate',function(e){
  e.waitUntil((async()=>{
    for(const k of await caches.keys()){
      if(k.startsWith('forge-shell:'+scope.pathname+':v')&&k!==CACHE){await caches.delete(k);continue;}
      // Old cache names were not scoped. Only remove entries belonging to this app,
      // never arbitrary other caches or their contents.
      if(/^forge-v(?:[0-9]+)$/.test(k)){
        const c=await caches.open(k),keys=await c.keys(),ours=keys.filter(r=>shellURLs.has(r.url));
        if(ours.length===keys.length&&ours.length){await caches.delete(k);continue;}
        await Promise.all(ours.map(r=>c.delete(r)));
      }
    }
    return self.clients.claim();
  })());
});
function appURL(raw){
  const u=new URL(raw);
  return u.origin===scope.origin && !u.search && (u.pathname===scope.pathname || u.pathname===scope.pathname+'index.html');
}
function good(resp,req){
  return resp && resp.ok && resp.status===200 && !resp.redirected &&
    resp.type!=='opaque' && resp.url===req.url;
}
function page(req){
  var network=fetch(req).then(async function(resp){
    if(good(resp,req) && (resp.headers.get('Content-Type')||'').includes('text/html')){
      var copy=resp.clone();await caches.open(CACHE).then(c=>c.put(new URL('./index.html',scope).href,copy)).catch(()=>{});
    }
    return resp;
  });
  var wait=new Promise(res=>setTimeout(()=>res(null),NETWORK_WAIT));
  return Promise.race([network.catch(()=>null),wait]).then(async function(resp){
    if(resp && resp.ok)return resp;
    const c=await caches.open(CACHE);
    return await c.match(new URL('./index.html',scope).href)||await c.match(scope.href)||resp||network;
  });
}
self.addEventListener('fetch',function(e){
  const req=e.request;
  if(req.method!=='GET'||req.headers.has('Range'))return;
  const isNav=req.mode==='navigate';
  if(isNav){
    // Strip query only for actual app navigation. Queries/redirects must never overwrite
    // canonical shell entries, and all other pages are left to the network.
    const u=new URL(req.url);
    if(u.origin!==scope.origin||!(u.pathname===scope.pathname||u.pathname===scope.pathname+'index.html'))return;
    if(appURL(req.url))e.respondWith(page(req));
    else e.respondWith(fetch(req).catch(async()=>{const c=await caches.open(CACHE);return c.match(new URL('./index.html',scope).href);}));
    return;
  }
  if(!shellURLs.has(req.url)||appURL(req.url))return;
  e.respondWith(caches.open(CACHE).then(async function(c){
    const cached=await c.match(req);if(cached)return cached;
    const resp=await fetch(req);
    if(good(resp,req))await c.put(req,resp.clone()).catch(()=>{});
    return resp;
  }));
});

// Every push is a visible notification. No exercise or profile is sent in the payload.
self.addEventListener('push',function(e){
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(clients){
    var visible=clients.some(function(c){return c.url.indexOf(self.registration.scope)===0&&c.visibilityState==='visible';});
    // In the foreground the existing FORGE chime plays; do not make a second sound.
    return self.registration.showNotification('FORGE · Отдых завершён',{body:'Пора делать следующий подход.',tag:'forge-rest',icon:'./icon-192.png',silent:visible,data:{url:self.registration.scope}});
  }));
});
self.addEventListener('notificationclick',function(e){
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(clients){
    var app=clients.find(function(c){return c.url.indexOf(self.registration.scope)===0;});
    if(app&&app.focus)return app.focus();
    return self.clients.openWindow(self.registration.scope);
  }));
});
