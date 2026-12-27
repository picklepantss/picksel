// Picksel service worker: network-first so updates arrive immediately; cached copies keep it working offline.
const CACHE = 'picksel-v2.1.0';
const FILES = ['./', 'index.html', 'js/core.js', 'js/render.js', 'js/tools.js', 'js/history.js', 'js/color.js', 'js/assist.js', 'js/worlds.js', 'js/objects.js', 'js/extra.js', 'js/snap.js', 'js/nav.js', 'js/input.js', 'js/ui.js', 'js/touch.js', 'js/panels.js', 'js/io.js', 'js/animation.js', 'js/street.js', 'js/play.js', 'js/light.js', 'js/studio.js', 'street.png', 'js/house.js', 'js/skyline.js', 'js/stage.js', 'js/scene.js', 'phone.css', 'scene.css', 'js/main.js', 'js/formats.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('picksel-') && k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
// Network first (always the latest when online), cache as the offline fallback.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.url.includes('version.json')) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
