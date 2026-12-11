/* ── AppNest · Cloudflare Pages fix (Oct 2026) ──
Cloudflare redirects *.html to clean URLs (/index.html -> /). Chrome refuses a
"redirected" response that a Service Worker hands to a page load (ERR_FAILED).
This strips the redirect flag from every response the SW fetches or reads from cache. */
(function(){
var NB={101:1,204:1,205:1,304:1};
function clean(r){
if(!r||!r.redirected||NB[r.status])return r;
return r.blob().then(function(b){return new Response(b,{status:r.status,statusText:r.statusText,headers:r.headers});});
}
var _fetch=self.fetch.bind(self);
self.fetch=function(input,init){
if(input&&typeof input==='object'&&input.mode==='navigate')input=input.url;
return _fetch(input,init).then(clean);
};
var cm=Cache.prototype.match;
Cache.prototype.match=function(){return cm.apply(this,arguments).then(clean);};
var sm=CacheStorage.prototype.match;
CacheStorage.prototype.match=function(){return sm.apply(this,arguments).then(clean);};
})();

/* ── ClockNest service worker ── */
var VERSION='1.1.0';
var CACHE='clocknest-'+VERSION;
var FILES=["./", "manifest.json", "privacy_policy.html", "bg-day.webp", "bg-night.webp", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "logo.webp", "scene-breakfast.webp", "scene-dinner.webp", "scene-lunch.webp", "scene-play.webp", "scene-school.webp", "scene-sleep.webp", "scene-teeth.webp", "scene-wake.webp", "shot-1.webp", "shot-2.webp", "shot-3.webp", "tiki-happy.webp", "tiki-hold.webp", "tiki-medal.webp", "tiki-point.webp", "tiki-sleep.webp", "tiki-think.webp", "tiki-wave.webp"];

self.addEventListener('install',function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    // one file at a time: a single failed image must not leave the cache empty
    return Promise.allSettled(FILES.map(function(f){ return fetch(f,{cache:'reload'}).then(function(r){ if(r.ok) return c.put(f,r); }); }));
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){return k.indexOf('clocknest-')===0&&k!==CACHE;}).map(function(k){return caches.delete(k);})); }).then(function(){return self.clients.claim();}));
});
function offlinePage(){
  return new Response('<!DOCTYPE html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ClockNest</title><body style="background:#0b0b0d;color:#f3efe3;font-family:system-ui,Arial;text-align:center;padding:3rem 1rem"><div style="font-size:4rem">🦉</div><h2>אין חיבור לאינטרנט</h2><p>No internet connection</p><button onclick="location.reload()" style="font:inherit;padding:.7rem 1.4rem;border-radius:1rem;border:2px solid #d4af37;background:#d4af37;color:#111;font-weight:700">נסו שוב · Retry</button></body></html>',{headers:{'Content-Type':'text/html; charset=utf-8'}});
}
self.addEventListener('fetch',function(e){
  var req=e.request, url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==self.location.origin) return; // never touch POST or other sites
  if(req.mode==='navigate'){
    // network-first with a timeout -> cached app page -> friendly offline page (never an error)
    e.respondWith(new Promise(function(resolve){
      var done=false, t=setTimeout(function(){ caches.match('./').then(function(c){ if(c&&!done){done=true;resolve(c);} }); },4000);
      fetch(req).then(function(r){ if(r&&r.ok){ var cp=r.clone(); caches.open(CACHE).then(function(c){c.put('./',cp);}); } if(!done){done=true;clearTimeout(t);resolve(r);} })
      .catch(function(){ caches.match('./').then(function(c){ if(!done){done=true;clearTimeout(t);resolve(c||offlinePage());} }); });
    }));
    return;
  }
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(function(c){
    return c || fetch(req).then(function(r){ if(r&&r.ok){ var cp=r.clone(); caches.open(CACHE).then(function(cc){cc.put(req,cp);}); } return r; });
  }));
});
