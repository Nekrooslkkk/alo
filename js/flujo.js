/* ALÓ! · flujo.js — el motor de video propio de Aló! (0.9.10).
   La mayoría de los videos de PeerTube no son «un archivo»: son una lista de pedazos de unos segundos (HLS), en varias calidades y a veces con el sonido
   aparte. Hasta la 0.9.9 se le daba al navegador el archivo entero, y para entenderlo lo recorría completo: por eso demoraban 20 segundos o no partían.
   Aquí se lee la lista, se piden solo los pedazos que vienen, y se arma el video con Media Source. Parte con lo primero que llega, salta sin esperar, y
   sube o baja la calidad según tu conexión, sin cortarse. No es un programa de otros: son estas líneas. */
"use strict";
const Flujo = (() => {
  const ADELANTE = 40, ATRAS = 30;
  const MS = () => window.ManagedMediaSource || window.MediaSource, puede = () => !!MS();
  const pedir = async (u, c, rango, cab) => { const r = await fetch(u, { signal: c, referrerPolicy: "no-referrer", headers: Object.assign({}, cab, rango ? { Range: "bytes=" + rango[0] + "-" + rango[1] } : {}) }); if (!r.ok) throw new Error("contestó " + r.status); return r; };
  const atributos = l => { const o = {}; l.replace(/([A-Z0-9-]+)=("[^"]*"|[^,]*)/g, (_, k, v) => { o[k] = v.replace(/^"|"$/g, ""); }); return o; };
  /* la lista de calidades */
  function leerMaestro(t, base) {
    const l = t.split(/\r?\n/), audios = {}, o = [];
    l.forEach((x, i) => {
      if (x.startsWith("#EXT-X-MEDIA:")) { const a = atributos(x.slice(13)); if (a.TYPE === "AUDIO" && a.URI && (!audios[a["GROUP-ID"]] || a.DEFAULT === "YES")) audios[a["GROUP-ID"]] = new URL(a.URI, base).href; }
      if (x.startsWith("#EXT-X-STREAM-INF:")) { const a = atributos(x.slice(18)), u = l.slice(i + 1).find(y => y && y[0] !== "#"); if (u) o.push({ url: new URL(u, base).href, ritmo: +a.BANDWIDTH || 0, alto: +(a.RESOLUTION || "").split("x")[1] || 0, codecs: a.CODECS || "", grupo: a.AUDIO }); }
    });
    return o.map(x => Object.assign(x, { audio: audios[x.grupo] || "" })).sort((a, b) => b.alto - a.alto || b.ritmo - a.ritmo);
  }
  /* los pedazos de una calidad */
  function leerLista(t, base) {
    const o = { init: null, l: [], dur: 0 }; let d = 0, r = null, fin = 0;
    const rango = x => { const [n, a] = x.split("@"), z = a != null ? +a : fin; fin = z + +n; return [z, fin - 1]; };
    for (const x of t.split(/\r?\n/)) {
      if (x.startsWith("#EXT-X-KEY:") && !/METHOD=NONE/.test(x)) throw new Error("viene con candado");
      else if (x.startsWith("#EXT-X-MAP:")) { const a = atributos(x.slice(11)); o.init = { url: new URL(a.URI, base).href, rango: a.BYTERANGE ? rango(a.BYTERANGE) : null }; }
      else if (x.startsWith("#EXTINF:")) d = parseFloat(x.slice(8)) || 0;
      else if (x.startsWith("#EXT-X-BYTERANGE:")) r = rango(x.slice(17));
      else if (x && x[0] !== "#") { o.l.push({ url: new URL(x, base).href, rango: r, t: o.dur, d }); o.dur += d; r = null; }
    }
    if (!o.init || !o.l.length) throw new Error("una lista que Aló! no entiende");
    return o;
  }
  /* 0.9.12 · un mp4 que trae su propio índice adentro (la caja «sidx», al principio): dice dónde empieza cada pedazo y cuánto dura */
  async function leerIndice(u, corte, cab) {
    let b = new DataView(await (await pedir(u, corte, [0, 65535], cab)).arrayBuffer()), i = 0;
    while (i + 8 <= b.byteLength) {
      const n = b.getUint32(i), t = String.fromCharCode(b.getUint8(i + 4), b.getUint8(i + 5), b.getUint8(i + 6), b.getUint8(i + 7)); if (n < 8) break;
      if (t === "moof" || t === "mdat") break; if (t !== "sidx") { i += n; continue; }
      if (i + n > b.byteLength) b = new DataView(await (await pedir(u, corte, [0, i + n - 1], cab)).arrayBuffer());
      const v = b.getUint8(i + 8), escala = b.getUint32(i + 16), g64 = p => b.getUint32(p) * 4294967296 + b.getUint32(p + 4); let p = i + 20, t0, de; if (v) { t0 = g64(p); de = g64(p + 8); p += 16; } else { t0 = b.getUint32(p); de = b.getUint32(p + 4); p += 8; }
      const o = { init: { url: u, rango: [0, i - 1] }, l: [], dur: 0 }, cuantos = b.getUint16(p + 2); p += 4; let pos = i + n + de, s = t0 / escala;
      for (let k = 0; k < cuantos; k++, p += 12) { const w = b.getUint32(p), z = w & 0x7fffffff, d = b.getUint32(p + 4) / escala; if (w >>> 31) throw new Error("un índice que Aló! no entiende"); o.l.push({ url: u, rango: [pos, pos + z - 1], t: s, d }); pos += z; s += d; }
      o.dur = s; if (!o.l.length) break; return o;
    }
    throw new Error("vino sin índice");
  }
  const separar = c => { const l = c.split(",").map(x => x.trim()).filter(Boolean), a = l.filter(x => /^(mp4a|opus|ac-3|ec-3|flac)/i.test(x)); return { v: l.filter(x => !a.includes(x)).join(","), a: a.join(",") }; };
  /* las calidades que este equipo sabe leer */
  async function calidades(maestro, corte) { const l = leerMaestro(await (await pedir(maestro, corte)).text(), maestro), M = MS(); return l.filter(x => x.alto && (!x.codecs || M && M.isTypeSupported('video/mp4; codecs="' + x.codecs + '"'))); }

  /* v: el <video> · l: calidades · i: con cuál partir · ops: {fija, tope, desde, alCambiar(i), alFallar(texto), indice: cada calidad es un mp4 con su índice adentro, cab: cabeceras} */
  function abrir(v, l, i, ops = {}) {
    const fin = new AbortController(), M = MS(), ms = new M(), listas = new Map(), url = URL.createObjectURL(ms); let pistas = [], cual = i, ido = false, fija = !!ops.fija, vel = 0, dur = 0;
    v.disableRemotePlayback = true; v.src = url;
    const morir = e => { if (ido || e && e.name === "AbortError") return; soltar(); if (ops.alFallar) ops.alFallar((e && e.message) || "se cortó"); };
    const lista = u => { if (!listas.has(u)) { const p = ops.indice ? leerIndice(u, fin.signal, ops.cab) : pedir(u, fin.signal, null, ops.cab).then(async r => leerLista(await r.text(), u)); listas.set(u, p); p.catch(() => listas.delete(u)); } return listas.get(u); };
    const hecho = sb => new Promise((ok, mal) => { if (!sb.updating) return ok(); const t = () => { sb.removeEventListener("updateend", t); sb.removeEventListener("error", x); ok(); }, x = () => { sb.removeEventListener("updateend", t); sb.removeEventListener("error", x); mal(new Error("un pedazo vino malo")); }; sb.addEventListener("updateend", t); sb.addEventListener("error", x); });
    /* hasta dónde está cargado, seguido, desde t */
    const cargado = (sb, t) => { const b = sb.buffered; for (let k = 0; k < b.length; k++) if (t >= b.start(k) - .3 && t < b.end(k)) return b.end(k); return t; };
    async function poner(p, dato) {
      for (let n = 0; ; n++) {
        await hecho(p.sb); if (ido) return;
        try { p.sb.appendBuffer(dato); await hecho(p.sb); return; }
        catch (e) { if (e.name !== "QuotaExceededError" || n > 3) throw e; await quitar(p, 0, v.currentTime - 6); await new Promise(ok => setTimeout(ok, 1200)); }
      }
    }
    async function quitar(p, a, z) { if (z <= a || ido) return; await hecho(p.sb); if (ido) return; p.sb.remove(a, z); await hecho(p.sb); }
    /* cada pista (video, y sonido si viene aparte) pide lo suyo */
    async function andar(p) {
      while (!ido) {
        const t = v.currentTime, hasta = cargado(p.sb, t), k = p.lista.l.findIndex(s => s.t + s.d > hasta + .08);
        if (k < 0 || hasta - t > ADELANTE && p.init === p.lista) { p.lleno = k < 0; if (pistas.every(x => x.lleno) && ms.readyState === "open" && pistas.every(x => !x.sb.updating)) ms.endOfStream(); await new Promise(ok => { p.despierta = ok; setTimeout(ok, 900); }); continue; }
        p.lleno = false; const s = p.lista.l[k], de = p.lista; p.corte = new AbortController(); const corta = () => p.corte.abort(); fin.signal.addEventListener("abort", corta, { once: true });
        try {
          const z = performance.now(), partes = [de.init !== p.puesto ? pedir(de.init.url, p.corte.signal, de.init.rango, ops.cab).then(r => r.arrayBuffer()) : null, pedir(s.url, p.corte.signal, s.rango, ops.cab).then(r => r.arrayBuffer())], [cab, dato] = await Promise.all(partes);
          if (ido) return; if (de !== p.lista) continue; /* cambió la calidad mientras llegaba */
          if (cab) { if (p.tipo !== p.tipoSb && p.sb.changeType) { await hecho(p.sb); p.sb.changeType(p.tipo); p.tipoSb = p.tipo; } await poner(p, cab); p.puesto = de.init; p.init = de; }
          await poner(p, dato); p.fallas = 0; if (ido) return;
          if (p.video) { const seg = Math.max(.02, (performance.now() - z) / 1000), x = dato.byteLength * 8 / seg; vel = vel ? vel * .6 + x * .4 : x; medir(); }
          if (v.currentTime - ATRAS > 5 && p.sb.buffered.length && p.sb.buffered.start(0) < v.currentTime - ATRAS - 10) await quitar(p, 0, v.currentTime - ATRAS);
        } catch (e) { if (ido) return; if (e.name === "AbortError") continue; if (++p.fallas > 4) return morir(e); await new Promise(ok => setTimeout(ok, 500 * p.fallas)); } finally { fin.signal.removeEventListener("abort", corta); }
      }
    }
    /* la calidad se acomoda sola: baja si no alcanza, sube si sobra harto */
    function medir() {
      if (fija || ido || !vel) return; const falta = cargado(pistas[0].sb, v.currentTime) - v.currentTime, x = l[cual];
      if (vel < x.ritmo * 1.1 && falta < 15 && cual < l.length - 1) cambiar(cual + 1); else if (vel > (l[cual - 1] || {}).ritmo * 2.2 && falta > 18 && l[cual - 1].alto <= (ops.tope || 1080)) cambiar(cual - 1);
    }
    async function cambiar(n) {
      if (ido || !l[n] || n === cual || !pistas.length) return; const era = cual; cual = n; const x = l[n], c = separar(x.codecs);
      try { const nueva = await lista(x.url), p = pistas[0]; if (ido || cual !== n) return; p.tipo = 'video/mp4; codecs="' + (x.audio ? c.v : x.codecs) + '"'; p.lista = nueva; p.corte && p.corte.abort(); const t = v.currentTime, z = cargado(p.sb, t); if (z > t + 6) await quitar(p, t + 6, Infinity); p.despierta && p.despierta(); if (ops.alCambiar) ops.alCambiar(n); }
      catch (e) { if (cual === n) cual = era; }
    }
    const buscar = () => { for (const p of pistas) { if (ms.readyState !== "closed" && cargado(p.sb, v.currentTime) - v.currentTime < .3 && p.corte) p.corte.abort(); p.despierta && p.despierta(); } };
    v.addEventListener("seeking", buscar);
    ms.addEventListener("sourceopen", async () => {
      try {
        URL.revokeObjectURL(url); const x = l[cual], c = separar(x.codecs), [lv, la] = await Promise.all([lista(x.url), x.audio ? lista(x.audio) : null]); if (ido) return; dur = lv.dur; ms.duration = dur;
        const una = (li, tipo, video) => { const sb = ms.addSourceBuffer(tipo); sb.mode = "segments"; return { sb, lista: li, tipo, tipoSb: tipo, video, puesto: null, init: null, fallas: 0, lleno: false }; };
        pistas = [una(lv, 'video/mp4; codecs="' + (la ? c.v : x.codecs) + '"', true)]; if (la) pistas.push(una(la, 'audio/mp4; codecs="' + (c.a || "mp4a.40.2") + '"', false));
        if (ops.desde) v.currentTime = ops.desde; pistas.forEach(p => { andar(p).catch(morir); });
      } catch (e) { morir(e); }
    }, { once: true });
    function soltar() { if (ido) return; ido = true; fin.abort(); pistas.forEach(p => p.despierta && p.despierta()); v.removeEventListener("seeking", buscar); }
    return { soltar, cambiar: n => { fija = true; return cambiar(n); }, automatica: () => { fija = false; medir(); }, get cual() { return cual; }, get vel() { return vel; } };
  }
  return { puede, calidades, abrir, _: { leerMaestro, leerLista, leerIndice } };
})();
