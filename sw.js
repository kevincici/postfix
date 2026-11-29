/* POSTFIX Service Worker: macht die App offline nutzbar. Bei jeder Änderung VERSION erhöhen. */
const VERSION = 'postfix-0.1.0';
const FILES = [
  './', 'index.html', 'styles.css', 'app.js', 'scanner.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'vendor/jspdf-4.2.1.umd.min.js', 'vendor/opencv-4.10.0.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
