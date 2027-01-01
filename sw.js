// ออนไลน์ใช้ของใหม่เสมอ ออฟไลน์ใช้สำเนาล่าสุด
const CACHE = 'harmonies-v1';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/safety.js', 'js/data.js', 'js/app.js', 'js/stats.js', 'js/profiles.js', 'js/scoresheet.js',
    'favicon.webp', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') return;
    const network = fetch(e.request).then(res => {
        if (res.ok || res.type === 'opaque') {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
    });
    const cached = () => caches.match(e.request, { ignoreSearch: true });
    // เน็ตช้าเกิน 3 วินาทีใช้สำเนาก่อน ถ้าไม่มีสำเนาค่อยรอเน็ตต่อ
    const slow = new Promise(done => setTimeout(done, 3000));
    e.waitUntil(network.catch(() => { }));
    e.respondWith(Promise.race([network, slow])
        .then(async res => res || await cached() || network)
        .catch(async () => await cached() || Response.error()));
});
