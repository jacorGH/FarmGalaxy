/* Galaxy Farm: lets the game open without internet once it has been played online.
   It always asks the internet first, so a new version shows up straight away. The saved copy is only used when there is no signal. */
const CACHE = 'galaxy-farm-2.2.1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'art/icons.webp', 'fonts/lilita-one.woff2', 'fonts/fredoka.woff2', 'icons/icon-192.png', 'icons/apple-touch-icon.png', 'lib/three.min.js', 'lib/peerjs.min.js',
  ...['boot', 'core', 'data', 'icons', 'gfx', 'shapes', 'models-nature', 'models-farm', 'models-life', 'models-pets', 'models-coop', 'sky', 'worlds', 'state', 'things', 'actions', 'actors', 'sheep', 'farm', 'player', 'pets', 'coop', 'bits', 'interact', 'audio', 'ui', 'controls', 'fishing', 'quests', 'market', 'panels', 'map', 'ending', 'net', 'save', 'main'].map((n) => `js/${n}.js`)];

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' })).catch(() => {}))))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('galaxy-farm-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url); if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try { const r = await fetch(new Request(e.request, { cache: 'no-cache' })); if (r.ok) c.put(url.pathname, r.clone()); return r; }
    catch (err) { const hit = (await c.match(url.pathname)) || (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' ? await c.match('./') : null); if (hit) return hit; throw err; }
  })());
});
