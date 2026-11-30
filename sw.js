// Picksel service worker: offline-first, refreshes cache in the background.
const CACHE = 'picksel-v1.5.0';
const FILES = ['./', 'index.html', 'js/core.js', 'js/render.js', 'js/tools.js', 'js/history.js', 'js/color.js', 'js/assist.js', 'js/worlds.js', 'js/input.js', 'js/ui.js', 'js/panels.js', 'js/io.js', 'js/main.js', 'js/formats.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
