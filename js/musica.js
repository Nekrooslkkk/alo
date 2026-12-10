/* ALÓ! · musica.js — PREPARADO para el Reproductor de Aló! (todavía NO se carga en index.html; ver PLAN.md ▸ 6).
   Dos cerebros, sin interfaz:
   1. leerNombre(): adivina bien artista y título aunque la descarga venga mal etiquetada.
      "Artista desconocido - Pepito Pérez - Mi canción (Video Oficial).mp3" → artista Pepito Pérez, título Mi canción.
      Si no hay cómo saberlo seguro, marca `dudoso` para que la persona lo corrija una vez (y se recuerde).
   2. resumenAnual(): "Tu año en Aló!", armado solo con lo que se escuchó en el reproductor (nada sale del equipo).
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
     Cuenta como escuchada una canción oída 30 segundos o más. */
  function resumenAnual(reproducciones, canciones, anio = new Date().getFullYear()) {
    const del = (reproducciones || []).filter(r => new Date(r.t).getFullYear() === anio && r.seg >= 30 && canciones[r.id]).sort((a, b) => a.t - b.t);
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
      artistas: top(contar(r => llave(canciones[r.id].artista)), 5).map(([k, n]) => ({ artista: nombre(k), veces: n })),
      canciones: top(contar(r => r.id), 5).map(([id, n]) => ({ titulo: canciones[id].titulo, artista: canciones[id].artista, veces: n })),
      mes: mes ? MESES[mes[0]] : null, hora: hora ? hora[0] : null,
      primera: del[0] ? canciones[del[0].id] : null
    };
  }

  return { leerNombre, resumenAnual, llave, limpiar, esDesconocido };
})();
if (typeof module !== "undefined") module.exports = Musica;
