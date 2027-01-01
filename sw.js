// Guarda o app no celular para abrir rápido e funcionar sem internet.
const CACHE = "estoque-v43";
const SHELL = ["./", "index.html", "style.css?v=43", "guias.css?v=43", "escuro.css?v=43", "cores.css?v=43", "guias.js?v=43", "app.js?v=43", "config.js?v=43", "catalogo.js?v=43", "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon.ico"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.includes("/videos/")) return; // vídeo vai direto da internet: é pesado e o navegador pede em pedaços
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
