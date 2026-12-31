/* ALÓ! · sw.js — guarda la app para que abra sin internet (se degrada, no se rompe). */
"use strict";
const CACHE = "alo-0.9.14.2";
const ARCHIVOS = ["./", "index.html", "alo-config.js?v=0.9.14.2", "css/alo.css?v=0.9.14.2", "img/logo.svg", "img/logo-chico.svg", "img/logo-chico.webp", "img/alo-letras.svg", "manifest.webmanifest",
  "js/util.js?v=0.9.14.2", "js/tunel.js?v=0.9.14.2", "js/afuera.js?v=0.9.14.2", "js/unir.js?v=0.9.14.2", "js/invitar.js?v=0.9.14.2", "js/flujo.js?v=0.9.14.2", "js/videos.js?v=0.9.14.2", "css/videos.css?v=0.9.14.2", "js/ver-aqui.js?v=0.9.14.2", "js/compartido.js?v=0.9.14.2", "js/publicar.js?v=0.9.14.2", "js/avisos-web.js?v=0.9.14.2", "img/iconos/alo-ios-180.png", "js/qr.js?v=0.9.14.2", "js/emo-pixel.js?v=0.9.14.2", "js/emoji.js?v=0.9.14.2", "js/emoji-panel.js?v=0.9.14.2", "js/emojis-todos.js?v=0.9.14.2", "css/emojis.css?v=0.9.14.2", "js/tono.js?v=0.9.14.2", "js/fondo-hilo.js?v=0.9.14.2", "js/fondo.js?v=0.9.14.2", "js/ventanas.js?v=0.9.14.2", "js/redes.js?v=0.9.14.2",
  "js/cargas.js?v=0.9.14.2", "js/demo.js?v=0.9.14.2", "js/mapa.js?v=0.9.14.2", "js/rutas.js?v=0.9.14.2", "css/rutas.css?v=0.9.14.2", "js/mapa/guardado.js?v=0.9.14.2", "js/mapa/feriados.js?v=0.9.14.2", "js/mapa/estilo.js?v=0.9.14.2", "js/mapa/iconos.js?v=0.9.14.2", "js/mapa/vivo.js?v=0.9.14.2", "js/mapa/copiloto.js?v=0.9.14.2", "js/mapa/juicio.js?v=0.9.14.2", "js/mapa/observatorio.js?v=0.9.14.2", "js/mapa/micro3d.js?v=0.9.14.2", "js/mapa/hilo.js?v=0.9.14.2", "js/mapa/direcciones.js?v=0.9.14.2", "js/mapa/autos.js?v=0.9.14.2", "js/mapa/calles.js?v=0.9.14.2", "js/mapa/motor.js?v=0.9.14.2", "js/mapa/lib/maplibre-gl.js?v=0.9.14.2", "js/mapa/lib/maplibre-gl.css?v=0.9.14.2", "js/mapa/lib/pmtiles.js?v=0.9.14.2", "js/mapa/lib/basemaps.js?v=0.9.14.2", "js/stickers.js?v=0.9.14.2", "js/creador.js?v=0.9.14.2", "js/avisos-red.js?v=0.9.14.2", "js/memoria.js?v=0.9.14.2", "js/matrix.js?v=0.9.14.2", "js/puentes.js?v=0.9.14.2", "js/whatsapp.js?v=0.9.14.2", "js/copias.js?v=0.9.14.2", "js/observatorio.js?v=0.9.14.2", "js/musica.js?v=0.9.14.2", "js/estudio.js?v=0.9.14.2", "js/disquera.js?v=0.9.14.2", "js/doctor.js?v=0.9.14.2", "js/reproductor.js?v=0.9.14.2", "js/anual.js?v=0.9.14.2", "js/medios.js?v=0.9.14.2", "js/visor.js?v=0.9.14.2", "js/llamadas.js?v=0.9.14.2", "js/personalizar.js?v=0.9.14.2", "js/candado.js?v=0.9.14.2", "js/entrada.js?v=0.9.14.2", "js/motor.js?v=0.9.14.2", "js/actualizar.js?v=0.9.14.2", "js/paseo.js?v=0.9.14.2", "img/logo.webp", "img/alo-letras.webp", "js/app.js?v=0.9.14.2",
  "fonts/alo-sans.woff2", "fonts/alo-sans-bold.woff2"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("alo-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* 0.9.2 · lo que va para tu PC por la conexión directa (js/tunel.js): las fotos y los videos los pide el navegador, así que se le pasan a
   la ventana de Aló!, que tiene el cable, y ella los devuelve de a pedazos */
const TUNEL = new URL("pc/", self.registration.scope).href;
async function porElTunel(e) {
  const r = e.request, l = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const v = l.find(c => c.id === e.clientId) || l.find(c => c.visibilityState === "visible") || l[0];
  if (!v) return new Response("", { status: 503 });
  const h = {}; r.headers.forEach((x, k) => { h[k] = x; });
  const cuerpo = r.method === "GET" || r.method === "HEAD" ? null : await r.arrayBuffer(), m = new MessageChannel();
  return new Promise(ok => {
    let c = null, listo = false; const t = setTimeout(() => { if (!listo) ok(new Response("", { status: 504 })); }, 45000);
    const s = new ReadableStream({ start(x) { c = x; }, cancel() { m.port1.postMessage("cortar"); } });
    m.port1.onmessage = ({ data }) => {
      if (data instanceof Uint8Array) { try { c.enqueue(data); } catch (er) { /* ya nadie lo mira */ } }
      else if (data === "fin") { try { c.close(); } catch (er) { /* ya */ } m.port1.close(); }
      else if (data === "mal") { try { c.error(new Error("se cortó")); } catch (er) { /* ya */ } }
      else { listo = true; clearTimeout(t); const cab = new Headers(); Object.entries(data.h).forEach(([k, x]) => { try { cab.set(k, x); } catch (er) { /* rara */ } }); ok(new Response([204, 205, 304].includes(data.s) ? null : s, { status: data.s, headers: cab })); }
    };
    v.postMessage({ tunel: 1, m: r.method, u: r.url.slice(TUNEL.length - 1), h, c: cuerpo }, [m.port2]);
  });
}
/* 0.9.2 · avisos con Aló! cerrado (servidor/push.go): llegan cifrados y se abren aquí, en tu equipo */
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch (er) { d = { t: "Aló!", x: "Tienes mensajes nuevos" }; }
  e.waitUntil((async () => {
    if (self.navigator.setAppBadge) try { await self.navigator.setAppBadge(); } catch (er) { /* sin globito */ }
    await self.registration.showNotification((d.t || "Aló!") + (d.n > 1 ? " (" + d.n + ")" : ""), { body: d.x || "", tag: d.s || "alo", renotify: true, vibrate: /zumbido!?$/i.test(d.x || "") ? [90, 60, 90, 60, 90, 60, 220, 90, 90, 60, 320] : [160], data: { sala: d.s || "" }, icon: "img/iconos/alo-ios-180.png", badge: "img/iconos/alo-96.png" });
  })());
});
self.addEventListener("notificationclick", e => {
  e.notification.close(); const sala = (e.notification.data || {}).sala || "";
  e.waitUntil((async () => {
    const l = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (l[0]) { try { await l[0].focus(); } catch (er) { /* igual se avisa */ } return l[0].postMessage({ abrirSala: sala }); }
    return self.clients.openWindow("./" + (sala ? "?sala=" + encodeURIComponent(sala) : ""));
  })());
});
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (u.href.startsWith(TUNEL)) return e.respondWith(porElTunel(e));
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
