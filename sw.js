// NEXUS IDE — Service Worker v2.2
const CACHE = 'nexus-ide-v2';
const STATIC = ['/', '/index.html', '/manifest.json', '/icon.png'];
const CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs/loader.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'
];
const API_ORIGINS = [
  'api.anthropic.com','api.openai.com','generativelanguage.googleapis.com',
  'api.groq.com','api.perplexity.ai'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(STATIC).then(() => Promise.allSettled(CDN.map(u => c.add(u)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const { request } = e;
  if(request.method !== 'GET') return;
  const url = new URL(request.url);
  // Never cache AI API calls
  if(API_ORIGINS.some(o => url.hostname.includes(o))) return;
  // Navigation: network first, cache fallback
  if(request.mode === 'navigate') {
    e.respondWith(fetch(request).catch(() => caches.match('/index.html')));
    return;
  }
  // Assets: cache first, then network
  e.respondWith(
    caches.match(request).then(cached => {
      if(cached) return cached;
      return fetch(request).then(res => {
        if(res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(request, clone));
        }
        return res;
      }).catch(() => caches.match('/index.html'));
    })
  );
});

self.addEventListener('message', e => {
  if(e.data === 'SKIP_WAITING') self.skipWaiting();
  if(e.data === 'CLEAR_CACHE') caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k))));
});
