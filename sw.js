// Picksel service worker. The app starts from its own saved copy, with a good network, a bad one or none.
// A new version is fetched whole and beside the old one, so it is never half old and half new. It takes over when the page asks, or once the app was closed.
const VERSION = '2.2.0', CACHE = 'picksel-v' + VERSION;
const FILES = ['./', 'index.html', 'play.html', 'phone.css', 'scene.css', 'game.css', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'street.png', 'hood.png',
  ...'formats core render tools history color assist worlds terrain objects extra repeat text snap nav input ui touch panels io real picture animation street board kit green town people pets pieces place looks pose daylight plan merge shared synth engine codec game pack parts area behavior motion moves hub reach check audio share keep hood starters play light studio house skyline stage scene main'.split(' ').map(f => 'js/' + f + '.js')];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => { if (!self.registration.active) return self.skipWaiting(); })));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('picksel-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'now') self.skipWaiting(); if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage(VERSION); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('version.json')) return;
  const page = e.request.mode === 'navigate' ? (u.pathname.endsWith('play.html') ? 'play.html' : /(\/|index\.html)$/.test(u.pathname) ? 'index.html' : null) : null;
  e.respondWith(caches.open(CACHE).then(c => c.match(page || e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
