/* POSTFIX Service Worker: macht die App offline nutzbar. Bei jeder Änderung VERSION erhöhen. */
const VERSION = 'postfix-1.3.1';
const FILES = [
  './', 'index.html', 'styles.css', 'app.js', 'scanner.js', 'ocr.js', 'manifest.webmanifest',
  'config.js', 'classify.js', 'onedrive.js', 'archiv.js', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'vendor/jspdf-4.2.1.umd.min.js', 'vendor/opencv-4.10.0.js',
];

self.addEventListener('install', (e) => {
  // immer frisch vom Server holen (nicht aus dem Browser-Zwischenspeicher), sonst bleiben alte Dateien hängen
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Erst Speicher, sonst Netz. Eigene Dateien, die nachgeladen werden (z. B. Texterkennung), werden mitgespeichert.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (/^\/(scanner|ablage)(\/|$)/.test(url.pathname)) return;      // Scanner/Ablage nie aus dem Speicher
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => {
    if (hit) return hit;
    return fetch(e.request).then((res) => {
      if (res.ok && url.origin === self.location.origin) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
      }
      return res;
    });
  }));
});
