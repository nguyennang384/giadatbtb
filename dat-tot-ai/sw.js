// Bộ nhớ đệm để mở app khi mạng yếu. Đổi CACHE khi phát hành bản mới.
const CACHE = 'dattot-v1';
const FILES = [
  'app.html', 'index.html', 'assets/app.css', 'assets/site.css', 'assets/icon.svg', 'manifest.webmanifest',
  'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css',
  'js/app.js', 'js/config.js', 'js/store.js', 'js/ui.js', 'js/map.js', 'js/case-logic.js', 'js/demo-data.js',
  'js/core/valuation.js', 'js/core/risk.js', 'js/core/quality.js', 'js/core/geo.js', 'js/core/format.js', 'js/core/analytics.js',
  'js/views/dashboard.js', 'js/views/workbench.js', 'js/views/cases.js', 'js/views/data.js', 'js/views/settings.js', 'js/views/report.js',
];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // mạng trước, lỗi mạng thì dùng bản đệm
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
