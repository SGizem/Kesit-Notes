// Kesit: telefona kurulabilen uygulama için küçük service worker.
// Sayfalar her zaman önce internetten gelir (yeni sürüm hemen görünür); internet yoksa son açılan kabuk açılır.
// /assets/ altındaki dosyaların adı içeriğe göre değiştiği için bir kez indirilen saklanır.
// Supabase gibi başka adreslere giden isteklere dokunmaz.
const CACHE = 'kesit-kabuk-v1';

self.addEventListener('install', (e) => {
    self.skipWaiting();
    e.waitUntil(caches.open(CACHE).then((c) => c.add('/')));
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        (async () => {
            for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
            await self.clients.claim();
        })(),
    );
});

async function remember(req, res) {
    if (res.ok) {
        const cache = await caches.open(CACHE);
        await cache.put(req, res);
    }
}

self.addEventListener('fetch', (e) => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    if (req.mode === 'navigate') {
        // Bütün adresler aynı index.html'i döndürür; kabuk olarak "/" saklanır.
        e.respondWith(
            fetch(req)
                .then((res) => {
                    e.waitUntil(remember('/', res.clone()));
                    return res;
                })
                .catch(async () => (await caches.match('/')) ?? Response.error()),
        );
        return;
    }

    if (url.pathname.startsWith('/assets/')) {
        e.respondWith(
            caches.match(req).then(
                (hit) =>
                    hit ??
                    fetch(req).then((res) => {
                        e.waitUntil(remember(req, res.clone()));
                        return res;
                    }),
            ),
        );
    }
});
