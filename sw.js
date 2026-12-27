const CACHE='forge-v28';
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./apple-touch-icon-180.png','./favicon.svg','./favicon-64.png'];
const NETWORK_WAIT=3000;
self.addEventListener('install',function(e){e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(ASSETS);}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(keys){return Promise.all(keys.map(function(k){if(k.indexOf('forge-')===0&&k!==CACHE&&k!=='forge-guides-v32')return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
// Pages: give the network a moment so updates arrive, but never let a dead
// connection in the gym hold the launch. Only good responses replace the cached app.
// Only the app's own page may replace the cached app, not some other file opened in a tab.
function isApp(req){
  var path=new URL(req.url).pathname, base=new URL(self.registration.scope).pathname;
  return path===base || path===base+'index.html';
}
function page(req){
  var network=fetch(req).then(function(resp){
    if(resp && resp.ok && isApp(req)){var copy=resp.clone();caches.open(CACHE).then(function(c){c.put('./index.html',copy);});}
    return resp;
  });
  var wait=new Promise(function(res){setTimeout(res,NETWORK_WAIT);});
  return Promise.race([network.catch(function(){return null;}),wait.then(function(){return null;})]).then(function(resp){
    if(resp && resp.ok) return resp;
    return caches.match('./index.html').then(function(r){return r||caches.match('./');}).then(function(cached){
      return cached||resp||network;
    });
  });
}
self.addEventListener('fetch',function(e){
  if(e.request.method!=='GET')return;
  var req=e.request;
  // Guide downloads use their own persistent cache, independent of shell upgrades.
  if(req.url.startsWith(self.registration.scope+'guides/'))return;
  var isNav=req.mode==='navigate'||(req.headers.get('accept')||'').indexOf('text/html')>=0;
  if(isNav){ e.respondWith(page(req)); return; }
  e.respondWith(caches.match(req).then(function(cached){return cached||fetch(req).then(function(resp){if(resp && resp.ok){var copy=resp.clone();caches.open(CACHE).then(function(c){c.put(req,copy);});}return resp;}).catch(function(){});}));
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
