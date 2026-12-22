/* ALÓ! · sw.js — guarda la app para que abra sin internet (se degrada, no se rompe). */
"use strict";
const CACHE = "alo-0.8.1";
const ARCHIVOS = ["./", "index.html", "alo-config.js?v=0.8.1", "css/alo.css?v=0.8.1", "img/logo.svg", "img/logo-chico.svg", "img/logo-chico.webp", "img/alo-letras.svg", "manifest.webmanifest",
  "js/util.js?v=0.8.1", "js/qr.js?v=0.8.1", "js/emoji.js?v=0.8.1", "js/fondo-hilo.js?v=0.8.1", "js/fondo.js?v=0.8.1", "js/ventanas.js?v=0.8.1", "js/redes.js?v=0.8.1",
  "js/cargas.js?v=0.8.1", "js/demo.js?v=0.8.1", "js/mapa.js?v=0.8.1", "js/rutas.js?v=0.8.1", "css/rutas.css?v=0.8.1", "js/mapa/guardado.js?v=0.8.1", "js/mapa/estilo.js?v=0.8.1", "js/mapa/hilo.js?v=0.8.1", "js/mapa/autos.js", "js/mapa/calles.js", "js/mapa/motor.js", "js/mapa/guardado.js", "js/mapa/lib/maplibre-gl.js?v=0.8.1", "js/mapa/lib/maplibre-gl.css?v=0.8.1", "js/mapa/lib/pmtiles.js?v=0.8.1", "js/mapa/lib/basemaps.js?v=0.8.1", "js/stickers.js?v=0.8.1", "js/avisos-red.js?v=0.8.1", "js/matrix.js?v=0.8.1", "js/puentes.js?v=0.8.1", "js/musica.js?v=0.8.1", "js/estudio.js?v=0.8.1", "js/reproductor.js?v=0.8.1", "js/anual.js?v=0.8.1", "js/medios.js?v=0.8.1", "js/visor.js?v=0.8.1", "js/llamadas.js?v=0.8.1", "js/personalizar.js?v=0.8.1", "js/candado.js?v=0.8.1", "js/entrada.js?v=0.8.1", "js/motor.js?v=0.8.1", "js/actualizar.js?v=0.8.1", "js/app.js?v=0.8.1",
  "fonts/alo-sans.woff2", "fonts/alo-sans-bold.woff2"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("alo-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  /* lo del servidor y las descargas (el instalador pesa varios MB) no se guardan */
  if (r.method !== "GET" || u.pathname.includes("/_matrix/") || u.pathname.includes("/_alo/") || u.pathname.includes("/descargas/") || (u.pathname.includes("/mapa/") && !u.pathname.includes("/js/"))) return; /* los datos del mapa los guarda js/mapa/guardado.js */
  const fuente = u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";
  if (u.origin !== location.origin && !fuente) return;
  /* primero la red (para estar al día); si no hay internet, lo guardado */
  e.respondWith(fetch(r).then(resp => {
    if (resp.ok || resp.type === "opaque") { const copia = resp.clone(); caches.open(CACHE).then(c => c.put(r, copia)); }
    return resp;
  }).catch(() => caches.match(r).then(x => x || caches.match("index.html"))));
});
