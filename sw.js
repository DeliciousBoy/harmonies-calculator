// ออนไลน์ใช้ของใหม่เสมอ ออฟไลน์ใช้สำเนาล่าสุด
const CACHE = 'harmonies-v1';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/safety.js', 'js/data.js', 'js/app.js', 'js/stats.js', 'js/profiles.js', 'js/scoresheet.js',
    'favicon.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
    if (e.request.method !== 'GET') return;
    e.respondWith(fetch(e.request).then(res => {
        if (res.ok || res.type === 'opaque') {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
