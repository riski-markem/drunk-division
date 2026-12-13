const CACHE='drunx-shell-v1';
const SHELL=[
  './',
  'index.html',
  'css/style.css',
  'js/firebase.js',
  'js/core.js',
  'js/admin.js',
  'js/kasir.js',
  'js/stock.js',
  'js/sales.js',
  'js/cash.js',
  'js/history.js',
  'js/data.js',
  'js/app.js',
  'assets/logo.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'manifest.json'
];
const STATIC_HOSTS=['www.gstatic.com','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'];
const FIREBASE_PATHS=['/v1/projects/','/google.firestore','/identitytoolkit','/securetoken'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',e=>{
  e.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
      .then(()=>self.clients.claim())
  );
});

function networkFirst(req){
  return fetch(req).then(res=>{
    if(res&&res.ok){
      const copy=res.clone();
      caches.open(CACHE).then(c=>c.put(req,copy));
    }
    return res;
  }).catch(()=>caches.match(req).then(hit=>hit||caches.match('index.html')));
}

function staleWhileRevalidate(req){
  return caches.match(req).then(hit=>{
    const fresh=fetch(req).then(res=>{
      if(res&&(res.ok||res.type==='opaque')){
        const copy=res.clone();
        caches.open(CACHE).then(c=>c.put(req,copy));
      }
      return res;
    }).catch(()=>hit);
    return hit||fresh;
  });
}

self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin===self.location.origin){
    e.respondWith(networkFirst(req));
    return;
  }
  if(STATIC_HOSTS.indexOf(url.hostname)>=0&&!FIREBASE_PATHS.some(p=>url.pathname.indexOf(p)>=0)){
    e.respondWith(staleWhileRevalidate(req));
  }
});