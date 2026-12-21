/* ALÓ! · sw.js — guarda la app para que abra sin internet (se degrada, no se rompe). */
"use strict";
const CACHE = "alo-0.7.6";
const ARCHIVOS = ["./", "index.html", "alo-config.js?v=0.7.6", "css/alo.css?v=0.7.6", "img/logo.svg", "img/logo-chico.svg", "img/alo-letras.svg", "manifest.webmanifest",
  "js/util.js?v=0.7.6", "js/qr.js?v=0.7.6", "js/emoji.js?v=0.7.6", "js/fondo-hilo.js?v=0.7.6", "js/fondo.js?v=0.7.6", "js/ventanas.js?v=0.7.6", "js/redes.js?v=0.7.6",
  "js/demo.js?v=0.7.6", "js/matrix.js?v=0.7.6", "js/puentes.js?v=0.7.6", "js/musica.js?v=0.7.6", "js/reproductor.js?v=0.7.6", "js/medios.js?v=0.7.6", "js/visor.js?v=0.7.6", "js/llamadas.js?v=0.7.6", "js/personalizar.js?v=0.7.6", "js/app.js?v=0.7.6",
  "fonts/alo-sans.woff2", "fonts/alo-sans-bold.woff2"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("alo-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  /* lo del servidor y las descargas (el instalador pesa varios MB) no se guardan */
  if (r.method !== "GET" || u.pathname.includes("/_matrix/") || u.pathname.includes("/_alo/") || u.pathname.includes("/descargas/")) return;
  const fuente = u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";
  if (u.origin !== location.origin && !fuente) return;
  /* primero la red (para estar al día); si no hay internet, lo guardado */
  e.respondWith(fetch(r).then(resp => {
    if (resp.ok || resp.type === "opaque") { const copia = resp.clone(); caches.open(CACHE).then(c => c.put(r, copia)); }
    return resp;
  }).catch(() => caches.match(r).then(x => x || caches.match("index.html"))));
});
