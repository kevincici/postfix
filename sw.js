/* POSTFIX Service Worker: macht die App offline nutzbar. Version steht in version.js. */
importScripts('version.js');
const VERSION = 'postfix-' + self.POSTFIX_VERSION;
const FILES = [
  './', 'index.html', 'styles.css', 'app.js', 'scanner.js', 'ocr.js', 'manifest.webmanifest', 'version.js', 'i18n.js',
  'config.js', 'classify.js', 'dateien.js', 'onedrive.js', 'weg.js', 'archiv.js', 'konto.js', 'dashboard.js', 'steuer.js', 'frage.js', 'fehlt.js', 'kontoauszuege.js', 'backup.js', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'vendor/jspdf-4.2.1.umd.min.js', 'vendor/opencv-4.10.0.js',
  'vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs',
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
// Eigene App-Dateien (Seite, JS, CSS): ERST NETZ, nur offline aus dem Speicher → nie eine alte Version.
// Große Bibliotheken (vendor/) und Bilder: erst Speicher (ändern sich nicht, sparen Datenvolumen).
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (/^\/(scanner|ablage)(\/|$)/.test(url.pathname)) return;      // Scanner/Ablage nie aus dem Speicher
  const merken = (res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return res;
  };
  const ausSpeicher = () => caches.match(e.request, { ignoreSearch: true });
  if (/\/(vendor|icons)\//.test(url.pathname)) {
    e.respondWith(ausSpeicher().then((hit) => hit || fetch(e.request).then(merken)));
  } else {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(merken).catch(() => ausSpeicher().then((hit) => hit || Response.error())));
  }
});
