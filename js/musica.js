/* ALÓ! · musica.js — cerebro del Reproductor de Aló! (cargado desde la 0.4; "Tu año en Aló!" en standby).
   1. leerNombre(): adivina bien artista y título aunque la descarga venga mal etiquetada.
      "Artista desconocido - Pepito Pérez - Mi canción (Video Oficial).mp3" → artista Pepito Pérez, título Mi canción.
      Si no hay cómo saberlo seguro, marca `dudoso` para que la persona lo corrija una vez (y se recuerde).
   2. leerEtiquetasID3(): lee título, artista y álbum de MP3 (ID3v2 / ID3v1) en vanilla JS sin librerías.
   2b. leerEtiquetas(archivo): lo mismo para MP3, M4A/MP4 y FLAC, con la carátula y sin cargar el archivo entero (0.7.6).
   3. resumenAnual(): "Tu año en Aló!", listo para cuando el autor decida activarlo (nada sale del equipo).
   Prueba: node test/prueba_musica.js */
"use strict";
const Musica = (() => {
  /* lo que ponen los reproductores cuando no saben el artista (comparado ya pasado por llave()) */
  const DESCONOCIDOS = ["artista desconocido", "interprete desconocido", "autor desconocido", "desconocido", "unknown artist", "unknown",
    "artist", "artista", "various artists", "varios artistas", "sin artista", "no artist", "aa vv", "va"];
  /* basura típica de las descargas */
  const BASURA = [
    /[([](?:official|oficial)[^)\]]*[)\]]/gi,
    /[([](?:video|audio|lyric|lyrics|letra|visualizer|hd|hq|4k|remaster(?:izado|ed)?(?: \d{4})?)[^)\]]*[)\]]/gi,
    /\b(?:320|256|192|128)\s?kbps\b/gi,
    /\b(?:www\.)?[a-z0-9-]+\.(?:com|net|org|cl|info|me|to)\b/gi,
    /[([]\s*[)\]]/g
  ];
  const SEP = /\s+[-–—~|]\s+/;
  const FEAT = /\s*[([]?\s*\b(?:feat\.?|ft\.?|featuring)\s+([^)\]]+)[)\]]?/i;
  const EXT = /\.(?:mp3|m4a|aac|ogg|opus|flac|wav|wma|mp4|webm|mkv|avi|mov)$/i;

  /* llave para contar: "Pepito Pérez", "pepito  perez" y "PEPITO PEREZ" son la misma persona */
  const llave = s => String(s || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const esDesconocido = s => !llave(s) || DESCONOCIDOS.includes(llave(s));

  function limpiar(t) {
    let s = String(t || "").replace(EXT, "").replace(/_/g, " ");
    BASURA.forEach(re => { s = s.replace(re, " "); });
    s = s.replace(/^\s*\d{1,2}\s*[-.)]\s+/, "");            /* número de pista: "01 - ", "03. " */
    return s.replace(/\s+/g, " ").replace(/^[\s\-–—|~]+|[\s\-–—|~]+$/g, "").trim();
  }
  /* "Pepito Pérez feat. Juana" → ["Pepito Pérez", ["Juana"]] */
  function sacarInvitados(t) {
    const m = String(t || "").match(FEAT);
    if (!m) return [String(t || "").trim(), []];
    return [String(t).replace(m[0], "").trim(), m[1].split(/\s*(?:,|&| y | and )\s*/).map(x => x.trim()).filter(Boolean)];
  }

  /* o = { archivo, artista, titulo } (las etiquetas del archivo, si tiene) → { artista, titulo, invitados, llaveArtista, dudoso, como } */
  function leerNombre(o = {}) {
    const fuente = o.titulo && !esDesconocido(o.titulo) ? o.titulo : o.archivo || o.titulo || "";
    const crudas = limpiar(fuente).split(SEP).map(x => x.trim()).filter(Boolean);
    const habiaHueco = crudas.length > 1 && esDesconocido(crudas[0]);  /* "Artista desconocido - Pepito Pérez" */
    let ps = crudas.filter(p => !esDesconocido(p));
    let artista = esDesconocido(o.artista) ? "" : limpiar(o.artista), titulo = "", como = "etiquetas", dudoso = false;
    if (artista) {
      if (ps.length > 1 && llave(ps[0]) === llave(artista)) ps = ps.slice(1);   /* el título repetía al artista */
      titulo = ps.join(" - ");
    } else if (ps.length >= 2) {
      artista = ps[0]; titulo = ps.slice(1).join(" - "); como = "nombre";
    } else if (ps.length === 1 && habiaHueco) {
      /* lo que quedó estaba donde va el artista: es el artista (regla del autor), pero se pregunta */
      artista = ps[0]; como = "nombre"; dudoso = true;
    } else {
      titulo = ps[0] || limpiar(o.archivo) || ""; como = "sin-artista"; dudoso = true;
    }
    const [principal, invA] = sacarInvitados(artista);
    const [tituloLimpio, invT] = sacarInvitados(titulo);
    return { artista: principal, titulo: tituloLimpio, invitados: invA.concat(invT), llaveArtista: llave(principal), dudoso, como };
  }

  /* Tu año en Aló!: reproducciones = [{ id, t (ms), seg }], canciones = { id: { artista, titulo } }.
     Cuenta como escuchada una canción oída 30 segundos o más, o completa si dura menos. */
  function resumenAnual(reproducciones, canciones, anio = new Date().getFullYear()) { return resumen(reproducciones, canciones, new Date(anio, 0, 1).getTime(), new Date(anio + 1, 0, 1).getTime()); }
  /* lo mismo para cualquier pedazo de tiempo (0.9): esta semana, este mes, siempre… */
  function resumen(reproducciones, canciones, desde, hasta) {
    const anio = new Date(desde).getFullYear(), cuenta = r => (r.seg >= 30 || r.completa) && canciones[r.id];
    const del = (reproducciones || []).filter(r => r.t >= desde && r.t < hasta && cuenta(r)).sort((a, b) => a.t - b.t), antes = new Set((reproducciones || []).filter(r => r.t < desde && cuenta(r)).map(r => llave(canciones[r.id].artista)));
    const contar = (f) => { const m = new Map(); del.forEach(r => { const k = f(r); m.set(k, (m.get(k) || 0) + 1); }); return m; };
    const top = (m, n) => Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, n);
    /* el nombre que se muestra es la forma en que más aparece escrito */
    const formas = new Map();
    del.forEach(r => { const a = canciones[r.id].artista, k = llave(a); const f = formas.get(k) || new Map(); f.set(a, (f.get(a) || 0) + 1); formas.set(k, f); });
    const nombre = k => top(formas.get(k) || new Map([[k, 1]]), 1)[0][0];
    const dias = Array.from(new Set(del.map(r => new Date(r.t).toDateString()))).map(d => new Date(d).getTime()).sort((a, b) => a - b);
    let racha = dias.length ? 1 : 0, seguidos = 1;
    for (let i = 1; i < dias.length; i++) { seguidos = Math.round((dias[i] - dias[i - 1]) / 864e5) === 1 ? seguidos + 1 : 1; racha = Math.max(racha, seguidos); }
    const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    const mes = top(contar(r => new Date(r.t).getMonth()), 1)[0], hora = top(contar(r => new Date(r.t).getHours()), 1)[0];
    return {
      anio, escuchadas: del.length, minutos: Math.round(del.reduce((s, r) => s + r.seg, 0) / 60), dias: dias.length, racha,
      artistas: top(contar(r => llave(canciones[r.id].artista)), 5).map(([k, n]) => ({ artista: nombre(k), veces: n, min: Math.round(del.filter(r => llave(canciones[r.id].artista) === k).reduce((s, r) => s + r.seg, 0) / 60), id: top(del.filter(r => llave(canciones[r.id].artista) === k).reduce((m, r) => m.set(r.id, (m.get(r.id) || 0) + 1), new Map()), 1)[0][0] })),
      canciones: top(contar(r => r.id), 5).map(([id, n]) => ({ id, titulo: canciones[id].titulo, artista: canciones[id].artista, veces: n })),
      mes: mes ? MESES[mes[0]] : null, hora: hora ? hora[0] : null,
      primera: del[0] ? canciones[del[0].id] : null, primeraT: del[0] ? del[0].t : 0,
      porHora: Array.from({ length: 24 }, (_, h) => del.filter(r => new Date(r.t).getHours() === h).length),
      porDia: del.reduce((m, r) => { const d = new Date(r.t), k = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); m[k] = (m[k] || 0) + r.seg / 60; return m; }, {}),
      porMes: Array.from({ length: 12 }, (_, m) => Math.round(del.filter(r => new Date(r.t).getMonth() === m).reduce((s, r) => s + r.seg, 0) / 60)),
      distintas: new Set(del.map(r => r.id)).size, distintosArtistas: formas.size, nuevos: antes.size ? Array.from(formas.keys()).filter(k => !antes.has(k)).length : 0, /* sin historia anterior no se puede decir que son nuevos */
      finde: del.length ? del.filter(r => [0, 6].includes(new Date(r.t).getDay())).length / del.length : 0
    };
  }
  /* cómo escuchas, dicho con cariño: sale de tus números, no de un cuestionario */
  function personalidad(r) {
    const n = r.escuchadas || 1, parte = (a, b) => r.porHora.slice(a, b).reduce((s, x) => s + x, 0) / n, a1 = (r.artistas[0] || { veces: 0 }).veces / n, c1 = (r.canciones[0] || { veces: 0 }).veces / n;
    const pc = x => Math.round(x * 100) + " %";
    const l = [
      [(parte(0, 5) + parte(22, 24)) / .42, "Búho con audífonos", "🦉", pc(parte(0, 5) + parte(22, 24)) + " de tu música suena cuando el resto duerme."],
      [parte(5, 9) / .38, "Gallo con parlante", "🐓", pc(parte(5, 9)) + " de tu música suena antes de las 9. Respeto."],
      [c1 / .3, "Disco rayado (con orgullo)", "💿", "Una sola canción es el " + pc(c1) + " de todo lo que pusiste. Cuando una pega, pega."],
      [a1 / .55, "Hincha de un solo club", "🎽", "El " + pc(a1) + " es " + ((r.artistas[0] || {}).artista || "") + ". Eso no es gusto: es camiseta."],
      [r.distintosArtistas / Math.max(8, n * .45), "Explorador de cassettes", "🧭", r.distintosArtistas + " artistas distintos en " + n + " canciones. Tú no escuchas: excavas."],
      [r.finde / .62, "Alma de fin de semana", "🎉", pc(r.finde) + " de tu música suena sábado y domingo."],
      [r.racha / 21, "Constancia de acero", "🔥", r.racha + " días seguidos con música. Ni la micro es tan puntual."]
    ].sort((x, y) => y[0] - x[0])[0];
    return l[0] >= .8 ? { nombre: l[1], icono: l[2], texto: l[3] } : { nombre: "Oído parejo", icono: "🎧", texto: "Ni muy tarde ni muy temprano, ni una sola canción ni mil: escuchas con criterio." };
  }

  /* Decodificador ligero de etiquetas ID3v2 / ID3v1 para archivos MP3 (sin librerías externas) */
  function textoID3(bytes, enc) {
    try {
      if (enc === 1 || enc === 2) {
        const le = enc === 1 && bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe;
        const ini = enc === 1 && bytes.length >= 2 && ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) ? 2 : 0;
        return new TextDecoder(le ? "utf-16le" : "utf-16be").decode(bytes.subarray(ini)).replace(/\0+$/g, "").trim();
      }
      return new TextDecoder(enc === 3 ? "utf-8" : "iso-8859-1").decode(bytes).replace(/\0+$/g, "").trim();
    } catch (e) { return ""; }
  }
  function leerEtiquetasID3(buffer) {
    const res = { titulo: "", artista: "", album: "" };
    if (!buffer || buffer.byteLength < 10) return res;
    const b = new Uint8Array(buffer);
    if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) { /* "ID3" (ID3v2) */
      const ver = b[3];
      const tam = ((b[6] & 0x7f) << 21) | ((b[7] & 0x7f) << 14) | ((b[8] & 0x7f) << 7) | (b[9] & 0x7f);
      let pos = 10, lim = Math.min(b.length, 10 + tam);
      const mapa = { TIT2: "titulo", TPE1: "artista", TALB: "album" };
      while (pos + 10 <= lim && b[pos] !== 0) {
        const id = String.fromCharCode(b[pos], b[pos + 1], b[pos + 2], b[pos + 3]);
        const fTam = ver === 4
          ? ((b[pos + 4] & 0x7f) << 21) | ((b[pos + 5] & 0x7f) << 14) | ((b[pos + 6] & 0x7f) << 7) | (b[pos + 7] & 0x7f)
          : (b[pos + 4] << 24) | (b[pos + 5] << 16) | (b[pos + 6] << 8) | b[pos + 7];
        pos += 10;
        if (fTam <= 0 || pos + fTam > lim) break;
        if (mapa[id] && !res[mapa[id]]) res[mapa[id]] = textoID3(b.subarray(pos + 1, pos + fTam), b[pos]);
        pos += fTam;
      }
    }
    if ((!res.titulo || !res.artista) && b.length >= 128) {
      const o = b.length - 128;
      if (b[o] === 0x54 && b[o + 1] === 0x41 && b[o + 2] === 0x47) { /* "TAG" (ID3v1) */
        const s = (a, l) => textoID3(b.subarray(o + a, o + a + l), 0);
        if (!res.titulo) res.titulo = s(3, 30);
        if (!res.artista) res.artista = s(33, 30);
        if (!res.album) res.album = s(63, 30);
      }
    }
    return res;
  }

  /* ---------- 0.7.6: etiquetas de verdad desde el archivo (MP3, M4A/MP4 y FLAC), con la carátula ----------
     Lee solo los pedazos que necesita (un video de 1 GB no se carga entero). Devuelve { titulo, artista, album, caratula: Blob|null }. */
  const sinc = (b, p) => ((b[p] & 0x7f) << 21) | ((b[p + 1] & 0x7f) << 14) | ((b[p + 2] & 0x7f) << 7) | (b[p + 3] & 0x7f);
  const u32 = (b, p) => ((b[p] << 24) >>> 0) + (b[p + 1] << 16) + (b[p + 2] << 8) + b[p + 3];
  const letras = (b, p, n) => String.fromCharCode.apply(null, b.subarray(p, p + n));
  const pedazo = async (f, a, z) => new Uint8Array(await f.slice(a, Math.min(z, f.size)).arrayBuffer());
  const TOPE_CARATULA = 6 * 1048576;
  /* el tipo se mira en los primeros bytes: muchas descargas dicen «image/jpg» y son PNG */
  function imagenDe(b) {
    if (!b || b.length < 24) return null;
    const tipo = b[0] === 0xff && b[1] === 0xd8 ? "image/jpeg" : b[0] === 0x89 && b[1] === 0x50 ? "image/png" : letras(b, 0, 4) === "RIFF" ? "image/webp" : letras(b, 0, 3) === "GIF" ? "image/gif" : "";
    return tipo ? new Blob([b], { type: tipo }) : null;
  }
  function caratulaID3(b) {
    if (letras(b, 0, 3) !== "ID3") return null;
    const ver = b[3], lim = Math.min(b.length, 10 + sinc(b, 6));
    let pos = 10;
    if (ver === 2) { /* ID3v2.2: marcos de 6 bytes («PIC») */
      while (pos + 6 <= lim && b[pos]) {
        const id = letras(b, pos, 3), n = (b[pos + 3] << 16) + (b[pos + 4] << 8) + b[pos + 5];
        pos += 6;
        if (n <= 0 || pos + n > lim) break;
        if (id === "PIC") return buscarImagen(b.subarray(pos + 5, pos + n));
        pos += n;
      }
      return null;
    }
    while (pos + 10 <= lim && b[pos]) {
      const id = letras(b, pos, 4), n = ver === 4 ? sinc(b, pos + 4) : u32(b, pos + 4);
      pos += 10;
      if (n <= 0 || pos + n > lim) break;
      if (id === "APIC") return buscarImagen(b.subarray(pos + 1, pos + n));
      pos += n;
    }
    return null;
  }
  /* antes de la imagen va el tipo y una descripción de largo variable: se busca dónde empieza de verdad */
  function buscarImagen(b) {
    for (let i = 0; i < Math.min(b.length - 24, 600); i++) {
      if ((b[i] === 0xff && b[i + 1] === 0xd8 && b[i + 2] === 0xff) || (b[i] === 0x89 && b[i + 1] === 0x50 && b[i + 2] === 0x4e && b[i + 3] === 0x47)) return imagenDe(b.slice(i));
    }
    return null;
  }
  async function etiquetasMp3(f) {
    const cab = await pedazo(f, 0, 10);
    const tam = cab.length === 10 && letras(cab, 0, 3) === "ID3" ? 10 + sinc(cab, 6) : 0;
    const b = await pedazo(f, 0, Math.min(tam, TOPE_CARATULA));
    const res = Object.assign({ caratula: null }, leerEtiquetasID3(b.buffer));
    if (tam) res.caratula = caratulaID3(b);
    if ((!res.titulo || !res.artista) && f.size > 128) { /* ID3v1: los últimos 128 bytes del archivo */
      const v1 = leerEtiquetasID3((await pedazo(f, f.size - 128, f.size)).buffer);
      ["titulo", "artista", "album"].forEach(k => { if (!res[k]) res[k] = v1[k]; });
    }
    return res;
  }
  /* M4A/MP4: cajas moov ▸ udta ▸ meta ▸ ilst (moov puede estar al final del archivo) */
  async function etiquetasM4a(f) {
    const res = { titulo: "", artista: "", album: "", caratula: null };
    let pos = 0, moov = null;
    for (let i = 0; i < 64 && pos + 8 <= f.size; i++) {
      const c = await pedazo(f, pos, pos + 16);
      let tam = u32(c, 0);
      if (tam === 1) tam = u32(c, 8) * 4294967296 + u32(c, 12); else if (tam === 0) tam = f.size - pos;
      if (tam < 8) break;
      if (letras(c, 4, 4) === "moov") { if (tam < 32 * 1048576) moov = await pedazo(f, pos + 8, pos + tam); break; }
      pos += tam;
    }
    if (!moov) return res;
    const hijas = (b, desde, hasta, ver) => { let p = desde; while (p + 8 <= hasta) { const n = u32(b, p); if (n < 8 || p + n > hasta) break; if (ver(letras(b, p + 4, 4), p + 8, p + n) === false) return; p += n; } };
    const bajar = (camino, d, h) => { if (!camino.length) return leerIlst(d, h); hijas(moov, d, h, (id, a, z) => { if (id === camino[0]) { bajar(camino.slice(1), id === "meta" ? a + 4 : a, z); return false; } }); };
    const leerIlst = (d, h) => hijas(moov, d, h, (id, a, z) => hijas(moov, a, z, (id2, a2, z2) => {
      if (id2 !== "data") return;
      const v = moov.slice(a2 + 8, z2), campo = { "\u00a9nam": "titulo", "\u00a9ART": "artista", "\u00a9alb": "album" }[id];
      if (campo && !res[campo]) res[campo] = new TextDecoder("utf-8").decode(v).trim();
      else if (id === "covr" && !res.caratula && v.length < TOPE_CARATULA) res.caratula = imagenDe(v);
    }));
    bajar(["udta", "meta", "ilst"], 0, moov.length);
    return res;
  }
  async function etiquetasFlac(f) {
    const res = { titulo: "", artista: "", album: "", caratula: null };
    if (letras(await pedazo(f, 0, 4), 0, 4) !== "fLaC") return res;
    let pos = 4;
    for (let i = 0; i < 64; i++) {
      const c = await pedazo(f, pos, pos + 4);
      if (c.length < 4) break;
      const tipo = c[0] & 0x7f, n = (c[1] << 16) + (c[2] << 8) + c[3];
      if ((tipo === 4 || tipo === 6) && n < TOPE_CARATULA) {
        const b = await pedazo(f, pos + 4, pos + 4 + n), v = new DataView(b.buffer);
        if (tipo === 6) res.caratula = res.caratula || buscarImagen(b);
        else {
          let p = 4 + v.getUint32(0, true); const cuantos = v.getUint32(p, true); p += 4;
          for (let k = 0; k < cuantos && p + 4 <= b.length; k++) {
            const l = v.getUint32(p, true), [llaveV, ...val] = new TextDecoder("utf-8").decode(b.subarray(p + 4, p + 4 + l)).split("=");
            const campo = { TITLE: "titulo", ARTIST: "artista", ALBUM: "album" }[String(llaveV).toUpperCase()];
            if (campo && !res[campo]) res[campo] = val.join("=").trim();
            p += 4 + l;
          }
        }
      }
      if (c[0] & 0x80) break;
      pos += 4 + n;
    }
    return res;
  }
  async function leerEtiquetas(f) {
    const vacio = { titulo: "", artista: "", album: "", caratula: null };
    try {
      if (/\.mp3$/i.test(f.name) || /mpeg|mp3/i.test(f.type) && !/^video/i.test(f.type)) return await etiquetasMp3(f);
      if (/\.(m4a|mp4|m4v|mov)$/i.test(f.name) || /mp4|m4a/i.test(f.type)) return await etiquetasM4a(f);
      if (/\.flac$/i.test(f.name) || /flac/i.test(f.type)) return await etiquetasFlac(f);
    } catch (e) { /* archivo raro: queda el nombre */ }
    return vacio;
  }

  function aplicarCorrecciones(info, mapa = {}) {
    const k = llave(info.archivo || info.titulo || "");
    const c = (k && mapa[k]) || (info.llaveArtista && mapa["a:" + info.llaveArtista]);
    if (!c) return info;
    const artista = c.artista || info.artista;
    const titulo = c.titulo || info.titulo;
    const album = c.album != null ? c.album : (info.album || "");
    return Object.assign({}, info, { artista, titulo, album, llaveArtista: llave(artista), dudoso: esDesconocido(artista) });
  }

  function formatearTiempo(seg) {
    if (!isFinite(seg) || seg < 0) return "0:00";
    const s = Math.floor(seg), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(r).padStart(2, "0");
  }

  return { leerNombre, leerEtiquetasID3, leerEtiquetas, aplicarCorrecciones, formatearTiempo, resumenAnual, resumen, personalidad, llave, limpiar, esDesconocido };
})();
if (typeof module !== "undefined") module.exports = Musica;
