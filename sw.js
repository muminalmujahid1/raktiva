/* RAKTIVA service worker — নতুন আপডেট দিলে VERSION বদলান */
const VERSION = 'raktiva-v5';
const ASSETS = ['./', 'index.html', 'index-app.js', 'raktiva-store.js', 'firebase-config.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(ASSETS.map(a => c.add(a).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // Firebase/Google অনুরোধ কখনো ধরা হবে না
  if (/\/admin(-app)?\.(html|js)$/.test(url.pathname)) return;        // admin কখনো cache হবে না
  // network-first: অনলাইনে সবসময় নতুন ফাইল, অফলাইনে cache
  e.respondWith(fetch(req).then(res => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
});
