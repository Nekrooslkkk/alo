"use strict";
/* ALÓ! · js/mapa/guardado.js — los datos del mapa se bajan UNA vez y quedan en tu equipo: después funciona sin internet y a nadie le
   llega para dónde vas. Lo usan la ventana (js/rutas.js) y el hilo que calcula (js/mapa/hilo.js). */
(function (raiz) {
  const CAJA = "mapa-alo-1"; /* se cambia el número cuando cambian los datos de mapa/ (los viejos se borran solos) */
  const abrir = () => (raiz.caches ? raiz.caches.open(CAJA).catch(() => null) : Promise.resolve(null));
  async function traer(url, avance) {
    const caja = await abrir(), ya = caja && await caja.match(url);
    if (ya) return ya.arrayBuffer();
    const r = await fetch(url);
    if (!r.ok) throw new Error("no se pudo bajar " + url.split("/").pop() + " (" + r.status + ")");
    const total = +r.headers.get("Content-Length") || 0, l = r.body.getReader(), p = [];
    let n = 0;
    for (;;) { const { done, value } = await l.read(); if (done) break; p.push(value); n += value.length; if (avance) avance(n, total); }
    const b = new Blob(p);
    if (caja) caja.put(url, new Response(b)).catch(() => { /* sin espacio: igual sirve por esta vez */ });
    return b.arrayBuffer();
  }
  async function abrirGz(b) {
    const u = new Uint8Array(b);
    if (u[0] !== 0x1f || u[1] !== 0x8b) return b; /* el sitio ya lo entregó descomprimido */
    return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  const traerGz = (url, avance) => traer(url, avance).then(abrirGz);
  const traerJson = (url, avance) => traerGz(url, avance).then(b => JSON.parse(new TextDecoder().decode(b)));
  async function limpiar() { if (raiz.caches) for (const k of await raiz.caches.keys()) if (k.startsWith("mapa-alo-") && k !== CAJA) await raiz.caches.delete(k); const c = await abrir(); if (c) for (const r of await c.keys()) if (/\/(lugares|red)\.json\.gz$/.test(r.url)) await c.delete(r); /* 0.9.3: ahora es direcciones.json.gz */ }
  /* un trozo de un archivo grande: de lo guardado si está entero; si no, se pide solo ese pedazo */
  function trozos(url) {
    let entero = null, completo = null;
    const mirar = () => abrir().then(c => c && c.match(url)).then(r => r && r.blob()).then(b => { entero = b || null; return !!b; }).catch(() => false);
    const listo = mirar();
    return {
      mirar, guardado: () => !!entero,
      pedir: async (desde, largo, senal) => {
        await listo;
        if (entero) return entero.slice(desde, desde + largo).arrayBuffer();
        let r = null;
        if (!completo) {
          try { r = await fetch(url, { headers: { Range: "bytes=" + desde + "-" + (desde + largo - 1) }, signal: senal }); } catch (e) { if (senal && senal.aborted) throw e; }
          if (r && r.status === 206) return r.arrayBuffer();
        }
        /* este equipo (o el sitio) no sabe de pedazos: se baja entero una vez, y de ahí se corta */
        completo = completo || traer(url).then(b => new Blob([b])).catch(e => { completo = null; throw e; });
        entero = await completo;
        return entero.slice(desde, desde + largo).arrayBuffer();
      },
    };
  }
  raiz.Guardado = { traer, traerGz, traerJson, trozos, limpiar, abrir };
})(typeof self !== "undefined" ? self : globalThis);
