/* ALÓ! · reproductor.js — Reproductor de Aló! (v0.4.0)
   Inspirado en Windows Media Player 11 + tarjeta de música de Windows Mobile 6.5 sobre Dark Aero / Frutiger Aero.
   Soporta archivos de audio y video locales (sin subir nada), playlists propias, edición de artista/título/álbum
   y edición directa de reproducciones (para corregir "Artista desconocido" y preparar futuros resúmenes).
   "Tu año en Aló!" queda en standby por petición del autor; el historial y los conteos igual se guardan ordenados. */
"use strict";
const Reproductor = (() => {
  const DB_NOM = "alo_musica_v1";
  let db = null, listo = false;
  let audioEl = null, videoEl = null, medio = null;
  let actx = null, anal = null, fuenteAudio = null, rafViz = 0;
  let urlActiva = null, contVentana = null;
  let segAcum = 0, ultTick = 0, contadoPista = false;

  const E = {
    canciones: [],     /* [{ id, titulo, artista, album, dur, archivo, tipo, muestra, dudoso, reproducciones, color }] */
    playlists: [],     /* [{ id, nombre, ids: [] }] */
    reproducciones: [],/* [{ id, t, seg }] */
    correcciones: {},  /* { llave: { artista, titulo, album } } */
    vista: "todas",    /* "todas" | "dudosos" | "artistas" | "pl:<id>" */
    artistaFiltro: "",
    busqueda: "",
    actualId: null,
    sonando: false,
    aleatorio: false,
    repetir: "no",     /* "no" | "todo" | "una" */
    volumen: 0.82,
    editandoId: null
  };

  const COLORES = ["f9", "f1", "f5", "f6", "f3", "f4", "f2", "f7"];

  /* ---------- IndexedDB (con respaldo en Almacen si el navegador bloquea IDB) ---------- */
  function abrirDB() {
    if (db) return Promise.resolve(db);
    return new Promise(ok => {
      if (typeof indexedDB === "undefined") return ok(null);
      try {
        const req = indexedDB.open(DB_NOM, 1);
        req.onupgradeneeded = () => {
          const d = req.result;
          if (!d.objectStoreNames.contains("meta")) d.createObjectStore("meta");
          if (!d.objectStoreNames.contains("archivos")) d.createObjectStore("archivos");
        };
        req.onsuccess = () => { db = req.result; ok(db); };
        req.onerror = () => ok(null);
      } catch (e) { ok(null); }
    });
  }
  function idbLeer(tienda, clave) {
    return abrirDB().then(d => {
      if (!d) return null;
      return new Promise(ok => {
        try {
          const r = d.transaction(tienda, "readonly").objectStore(tienda).get(clave);
          r.onsuccess = () => ok(r.result == null ? null : r.result);
          r.onerror = () => ok(null);
        } catch (e) { ok(null); }
      });
    });
  }
  function idbGuardar(tienda, clave, val) {
    return abrirDB().then(d => {
      if (!d) return false;
      return new Promise(ok => {
        try {
          const tx = d.transaction(tienda, "readwrite");
          tx.objectStore(tienda).put(val, clave);
          tx.oncomplete = () => ok(true);
          tx.onerror = () => ok(false);
        } catch (e) { ok(false); }
      });
    });
  }
  function idbBorrar(tienda, clave) {
    return abrirDB().then(d => {
      if (!d) return;
      return new Promise(ok => {
        try {
          const tx = d.transaction(tienda, "readwrite");
          tx.objectStore(tienda).delete(clave);
          tx.oncomplete = () => ok();
          tx.onerror = () => ok();
        } catch (e) { ok(); }
      });
    });
  }

  /* ---------- sintetizador WAV liviano para las 3 pistas de muestra (100% original y offline) ---------- */
  const cacheDemo = {};
  function generarWavDemo(semilla) {
    if (cacheDemo[semilla]) return cacheDemo[semilla];
    const sr = 22050, dur = 6, n = sr * dur;
    const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const txt = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    txt(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); txt(8, "WAVE"); txt(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    txt(36, "data"); v.setUint32(40, n * 2, true);
    const acordes = [
      [[220, 261.63, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63], [164.81, 246.94, 329.63]],
      [[261.63, 329.63, 392], [293.66, 349.23, 440], [246.94, 293.66, 392], [220, 261.63, 329.63]],
      [[329.63, 392, 493.88], [293.66, 369.99, 440], [261.63, 329.63, 392], [329.63, 440, 523.25]]
    ][semilla % 3];
    for (let i = 0; i < n; i++) {
      const t = i / sr, compas = Math.min(3, Math.floor((t / dur) * 4)), local = (t % (dur / 4)) / (dur / 4);
      const env = Math.sin(Math.min(1, local * 6) * Math.PI * .5) * (1 - local * .55);
      const notas = acordes[compas];
      let s = 0;
      for (let j = 0; j < notas.length; j++) s += Math.sin(2 * Math.PI * notas[j] * t) * .22;
      s += Math.sin(2 * Math.PI * (notas[0] * .5) * t) * .2;
      const fin = t > dur - .25 ? (dur - t) / .25 : 1;
      v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s * env * fin * .7)) * 32767, true);
    }
    return (cacheDemo[semilla] = new Blob([buf], { type: "audio/wav" }));
  }

  function sembrarMuestra() {
    E.canciones = [
      { id: "m-demo-1", titulo: "Aero Nocturno (Muestra)", artista: "Nekrodeinas", album: "Sesiones Aló!", dur: 6, archivo: "Nekrodeinas - Aero Nocturno.wav", tipo: "audio/wav", muestra: 0, dudoso: false, reproducciones: 4, color: "f9" },
      { id: "m-demo-2", titulo: "Pista 02 sin etiqueta (Muestra)", artista: "Artista desconocido", album: "Descargas", dur: 6, archivo: "Artista desconocido - Pista 02.wav", tipo: "audio/wav", muestra: 1, dudoso: true, reproducciones: 2, color: "f5" },
      { id: "m-demo-3", titulo: "Brisa Frutiger (Muestra)", artista: "Aló! Synth", album: "Aero Claro", dur: 6, archivo: "Alo Synth - Brisa Frutiger.wav", tipo: "audio/wav", muestra: 2, dudoso: false, reproducciones: 1, color: "f1" }
    ];
    E.playlists = [
      { id: "pl-favoritas", nombre: "Favoritas Aero", ids: ["m-demo-1", "m-demo-3"] }
    ];
  }

  async function cargarEstado() {
    if (listo) return;
    listo = true;
    const g = (await idbLeer("meta", "estado")) || Almacen.leer("musica_estado", null);
    if (g && Array.isArray(g.canciones)) {
      E.canciones = g.canciones;
      E.playlists = Array.isArray(g.playlists) ? g.playlists : [];
      E.reproducciones = Array.isArray(g.reproducciones) ? g.reproducciones : [];
      E.correcciones = g.correcciones || {};
      if (typeof g.volumen === "number") E.volumen = g.volumen;
    } else {
      sembrarMuestra();
      guardarEstado();
    }
    if (!E.actualId && E.canciones.length) E.actualId = E.canciones[0].id;
  }

  function guardarEstado() {
    const snap = { canciones: E.canciones, playlists: E.playlists, reproducciones: E.reproducciones.slice(-2000), correcciones: E.correcciones, volumen: E.volumen };
    Almacen.escribir("musica_estado", snap);
    idbGuardar("meta", "estado", snap);
  }

  /* ---------- helpers de biblioteca y playlists ---------- */
  const pistaPorId = id => E.canciones.find(c => c.id === id) || null;
  const playlistPorId = id => E.playlists.find(p => p.id === id) || null;
  const norm = s => Musica.llave(s || "");

  function pistasVisibles() {
    let lista = E.canciones.slice();
    if (E.vista === "dudosos") lista = lista.filter(c => c.dudoso || Musica.esDesconocido(c.artista));
    else if (E.vista === "artistas" && E.artistaFiltro) lista = lista.filter(c => norm(c.artista) === E.artistaFiltro);
    else if (E.vista.startsWith("pl:")) {
      const pl = playlistPorId(E.vista.slice(3));
      lista = pl ? pl.ids.map(pistaPorId).filter(Boolean) : [];
    }
    const q = norm(E.busqueda);
    if (q) lista = lista.filter(c => norm(c.titulo).includes(q) || norm(c.artista).includes(q) || norm(c.album).includes(q));
    return lista;
  }

  function resumenArtistas() {
    const mapa = new Map();
    E.canciones.forEach(c => {
      const a = c.artista && !Musica.esDesconocido(c.artista) ? c.artista : "Artista desconocido";
      const k = norm(a) || "_desconocido";
      const it = mapa.get(k) || { llave: k, nombre: a, pistas: 0, reps: 0, dudoso: Musica.esDesconocido(a) };
      it.pistas++;
      it.reps += Number(c.reproducciones) || 0;
      mapa.set(k, it);
    });
    return Array.from(mapa.values()).sort((a, b) => b.reps - a.reps || b.pistas - a.pistas);
  }

  /* ---------- agregar archivos locales (audio y video) ---------- */
  async function agregarArchivos(archivos) {
    const lista = Array.from(archivos || []).filter(f => /^(audio|video)\//i.test(f.type) || /\.(mp3|m4a|aac|ogg|opus|flac|wav|wma|mp4|webm|mkv|mov)$/i.test(f.name));
    if (!lista.length) return;
    let agregadas = 0;
    for (const f of lista) {
      let tags = { titulo: "", artista: "", album: "" };
      if (/\.mp3$/i.test(f.name) || f.type === "audio/mpeg") {
        try {
          const trozo = f.size > 262144 ? f.slice(0, 262144) : f;
          tags = Musica.leerEtiquetasID3(await trozo.arrayBuffer());
        } catch (e) { /* sigue con el nombre del archivo */ }
      }
      let info = Musica.leerNombre({ archivo: f.name, artista: tags.artista, titulo: tags.titulo });
      info.archivo = f.name;
      info.album = tags.album || "";
      info = Musica.aplicarCorrecciones(info, E.correcciones);
      const id = "m-" + uid();
      const pista = {
        id,
        titulo: info.titulo || Musica.limpiar(f.name) || f.name,
        artista: info.artista || "Artista desconocido",
        album: info.album || "Sin álbum",
        dur: 0,
        archivo: f.name,
        tipo: f.type || (/\.mp4|webm|mkv|mov$/i.test(f.name) ? "video/mp4" : "audio/mpeg"),
        muestra: null,
        dudoso: !!info.dudoso || Musica.esDesconocido(info.artista),
        reproducciones: 0,
        color: COLORES[E.canciones.length % COLORES.length]
      };
      await idbGuardar("archivos", id, f);
      E.canciones.push(pista);
      if (E.vista.startsWith("pl:")) {
        const pl = playlistPorId(E.vista.slice(3));
        if (pl && !pl.ids.includes(id)) pl.ids.push(id);
      }
      if (!E.actualId) E.actualId = id;
      agregadas++;
    }
    guardarEstado();
    pintar();
    if (agregadas && typeof App !== "undefined" && App.toast) {
      App.toast({ titulo: "Reproductor de Aló!", texto: agregadas === 1 ? "Se agregó 1 archivo a tu biblioteca." : `Se agregaron ${agregadas} archivos a tu biblioteca.` });
    }
  }

  /* ---------- reproducción real (audio / video) + visualizador ---------- */
  function asegurarMedios() {
    if (!audioEl) {
      audioEl = document.createElement("audio");
      audioEl.preload = "metadata";
      enlazarEventosMedio(audioEl);
    }
    if (!videoEl && contVentana) {
      videoEl = $("#repVideo", contVentana);
      if (videoEl) enlazarEventosMedio(videoEl);
    }
  }
  function enlazarEventosMedio(el) {
    if (el._enlazado) return;
    el._enlazado = true;
    el.volume = E.volumen;
    el.addEventListener("loadedmetadata", () => {
      const p = pistaPorId(E.actualId);
      if (p && isFinite(el.duration) && el.duration > 0 && !p.dur) { p.dur = Math.round(el.duration); guardarEstado(); actualizarProgreso(); }
    });
    el.addEventListener("timeupdate", () => {
      if (el !== medio) return;
      const ahora = performance.now();
      if (E.sonando && ultTick) segAcum += Math.min(2, (ahora - ultTick) / 1000);
      ultTick = ahora;
      const p = pistaPorId(E.actualId);
      const umbral = p && p.dur > 0 && p.dur < 30 ? Math.max(3, p.dur * .65) : 30;
      if (p && !contadoPista && segAcum >= umbral) registrarReproduccion(p, Math.round(segAcum));
      actualizarProgreso();
    });
    el.addEventListener("ended", () => {
      if (el !== medio) return;
      const p = pistaPorId(E.actualId);
      if (p && !contadoPista && segAcum >= 2) registrarReproduccion(p, Math.round(segAcum));
      if (E.repetir === "una") { el.currentTime = 0; segAcum = 0; contadoPista = false; el.play().catch(() => {}); return; }
      siguiente(true);
    });
    el.addEventListener("play", () => { if (el === medio) { E.sonando = true; ultTick = performance.now(); actualizarEstadoPlay(); iniciarViz(); } });
    el.addEventListener("pause", () => { if (el === medio) { E.sonando = false; ultTick = 0; actualizarEstadoPlay(); } });
  }

  function registrarReproduccion(p, seg) {
    contadoPista = true;
    p.reproducciones = (Number(p.reproducciones) || 0) + 1;
    E.reproducciones.push({ id: p.id, t: Date.now(), seg: Math.max(30, seg) });
    guardarEstado();
    pintarLista();
    pintarHero();
  }

  function prepararAnalizador(el) {
    if (el !== audioEl || document.documentElement.classList.contains("liviano")) return;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      if (!fuenteAudio) {
        fuenteAudio = actx.createMediaElementSource(audioEl);
        anal = actx.createAnalyser();
        anal.fftSize = 64;
        fuenteAudio.connect(anal);
        anal.connect(actx.destination);
      }
    } catch (e) { /* sin analizador */ }
  }

  async function reproducir(id, autoPlay = true) {
    const p = pistaPorId(id);
    if (!p) return;
    asegurarMedios();
    if (medio) { try { medio.pause(); } catch (e) { /* nada */ } }
    if (urlActiva) { URL.revokeObjectURL(urlActiva); urlActiva = null; }
    E.actualId = p.id;
    segAcum = 0; ultTick = 0; contadoPista = false;
    const esVideo = /^video\//i.test(p.tipo || "");
    const blob = p.muestra != null ? generarWavDemo(p.muestra) : await idbLeer("archivos", p.id);
    if (!blob) {
      E.sonando = false;
      pintar();
      if (typeof App !== "undefined" && App.toast) App.toast({ titulo: "Archivo no encontrado", texto: "Vuelve a agregar «" + p.titulo + "» desde tu equipo." });
      return;
    }
    urlActiva = URL.createObjectURL(blob);
    medio = esVideo && videoEl ? videoEl : audioEl;
    if (videoEl) videoEl.hidden = !esVideo;
    medio.src = urlActiva;
    medio.volume = E.volumen;
    if (!esVideo) prepararAnalizador(audioEl);
    actualizarMediaSession(p);
    pintarHero();
    pintarLista();
    if (autoPlay) {
      try { await medio.play(); E.sonando = true; } catch (e) { E.sonando = false; }
      actualizarEstadoPlay();
      iniciarViz();
    }
  }

  function alternarPlay() {
    if (!E.actualId && E.canciones.length) return reproducir(E.canciones[0].id, true);
    if (!medio || !medio.src) return reproducir(E.actualId, true);
    if (medio.paused) {
      if (actx && actx.state === "suspended") actx.resume();
      medio.play().catch(() => {});
    } else medio.pause();
  }

  function siguiente(desdeFin = false) {
    const lista = pistasVisibles().length ? pistasVisibles() : E.canciones;
    if (!lista.length) return;
    let idx = lista.findIndex(c => c.id === E.actualId);
    if (E.aleatorio && lista.length > 1) {
      let n = idx;
      while (n === idx) n = Math.floor(Math.random() * lista.length);
      return reproducir(lista[n].id, true);
    }
    idx++;
    if (idx >= lista.length) {
      if (desdeFin && E.repetir === "no") { E.sonando = false; actualizarEstadoPlay(); return; }
      idx = 0;
    }
    reproducir(lista[idx].id, true);
  }

  function anterior() {
    if (medio && medio.currentTime > 3) { medio.currentTime = 0; return; }
    const lista = pistasVisibles().length ? pistasVisibles() : E.canciones;
    if (!lista.length) return;
    let idx = lista.findIndex(c => c.id === E.actualId);
    idx = idx <= 0 ? lista.length - 1 : idx - 1;
    reproducir(lista[idx].id, true);
  }

  function actualizarMediaSession(p) {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: p.titulo, artist: p.artista, album: p.album });
      navigator.mediaSession.setActionHandler("play", alternarPlay);
      navigator.mediaSession.setActionHandler("pause", alternarPlay);
      navigator.mediaSession.setActionHandler("previoustrack", anterior);
      navigator.mediaSession.setActionHandler("nexttrack", () => siguiente(false));
    } catch (e) { /* nada */ }
  }

  /* ---------- visualizador de barras estilo WMP11 / Aero ---------- */
  function iniciarViz() {
    cancelAnimationFrame(rafViz);
    if (!contVentana) return;
    const cv = $("#repViz", contVentana);
    if (!cv) return;
    const g = cv.getContext("2d");
    const datos = anal ? new Uint8Array(anal.frequencyBinCount) : null;
    const paso = t => {
      rafViz = 0;
      if (!contVentana || !contVentana.isConnected) return;
      const w = cv.width, h = cv.height;
      g.clearRect(0, 0, w, h);
      const barras = 20, bw = (w - (barras - 1) * 2) / barras;
      if (anal && E.sonando) anal.getByteFrequencyData(datos);
      for (let i = 0; i < barras; i++) {
        let v = E.sonando ? (datos ? datos[i] / 255 : (.25 + .55 * Math.abs(Math.sin(t * .006 + i * .6)))) : .08;
        if (E.sonando && datos && v < .06) v = .14 + .28 * Math.abs(Math.sin(t * .005 + i * .5));
        const bh = Math.max(3, Math.round(v * (h - 4)));
        const gr = g.createLinearGradient(0, h - bh, 0, h);
        gr.addColorStop(0, "#7ce2ff"); gr.addColorStop(.45, "#2892f0"); gr.addColorStop(1, "#c8182e");
        g.fillStyle = gr;
        g.fillRect(i * (bw + 2), h - bh, bw, bh);
        g.fillStyle = "rgba(255,255,255,.75)";
        g.fillRect(i * (bw + 2), h - bh, bw, 2);
      }
      if (E.sonando && !document.documentElement.classList.contains("liviano")) rafViz = requestAnimationFrame(paso);
    };
    rafViz = requestAnimationFrame(paso);
  }

  /* ---------- playlists y edición de pistas ---------- */
  function crearPlaylist(nombre) {
    const limpio = String(nombre || "").trim();
    if (!limpio) return null;
    const pl = { id: "pl-" + uid(), nombre: limpio.slice(0, 40), ids: [] };
    E.playlists.push(pl);
    E.vista = "pl:" + pl.id;
    guardarEstado();
    pintar();
    return pl;
  }

  function agregarAPlaylist(pistaId, plId) {
    const pl = playlistPorId(plId);
    if (!pl) return;
    if (!pl.ids.includes(pistaId)) pl.ids.push(pistaId);
    guardarEstado();
    pintar();
  }

  function quitarDePlaylist(pistaId, plId) {
    const pl = playlistPorId(plId);
    if (!pl) return;
    pl.ids = pl.ids.filter(x => x !== pistaId);
    guardarEstado();
    pintar();
  }

  function guardarEdicion(id, { titulo, artista, album, reproducciones, recordar }) {
    const p = pistaPorId(id);
    if (!p) return;
    const artAnterior = p.artista;
    p.titulo = String(titulo || "").trim() || p.titulo;
    p.artista = String(artista || "").trim() || "Artista desconocido";
    p.album = String(album || "").trim() || "Sin álbum";
    p.dudoso = Musica.esDesconocido(p.artista);
    const nRep = Math.max(0, Math.min(999999, parseInt(reproducciones, 10) || 0));
    p.reproducciones = nRep;
    if (recordar && !p.dudoso) {
      const kArch = Musica.llave(p.archivo || p.titulo);
      if (kArch) E.correcciones[kArch] = { artista: p.artista, titulo: p.titulo, album: p.album };
      if (!Musica.esDesconocido(artAnterior) && Musica.llave(artAnterior) !== Musica.llave(p.artista)) {
        E.correcciones["a:" + Musica.llave(artAnterior)] = { artista: p.artista };
      }
    }
    E.editandoId = null;
    guardarEstado();
    pintar();
  }

  async function borrarPista(id) {
    E.canciones = E.canciones.filter(c => c.id !== id);
    E.playlists.forEach(pl => { pl.ids = pl.ids.filter(x => x !== id); });
    if (E.actualId === id) {
      if (medio) { try { medio.pause(); } catch (e) { /* nada */ } }
      E.sonando = false;
      E.actualId = E.canciones[0] ? E.canciones[0].id : null;
    }
    if (E.editandoId === id) E.editandoId = null;
    await idbBorrar("archivos", id);
    guardarEstado();
    pintar();
  }

  /* ---------- interfaz (WMP11 + Windows Mobile 6.5 sobre Aero) ---------- */
  function abrir() {
    cargarEstado().then(() => {
      Ventanas.abrir({
        id: "reproductor",
        titulo: "Reproductor de Aló!",
        icono: glifo("g-musica", ""),
        ancho: 860,
        alto: 620,
        clase: "v-reproductor",
        alCerrar: () => {
          if (medio) { try { medio.pause(); } catch (e) { /* nada */ } }
          E.sonando = false;
          cancelAnimationFrame(rafViz);
          contVentana = null;
          videoEl = null;
        },
        contenido: cuerpo => {
          contVentana = cuerpo;
          montarUI(cuerpo);
          asegurarMedios();
          pintar();
          iniciarViz();
        }
      });
    });
  }

  function montarUI(cuerpo) {
    cuerpo.innerHTML = `<div class="rep-shell">
      <div class="rep-barra-top">
        <label class="btn-aero rep-subir">${glifo("g-mas", "")}<span>Agregar música / video</span><input type="file" id="repArchivos" multiple accept="audio/*,video/*" hidden></label>
        <button type="button" class="btn" id="repNuevaPl">${glifo("g-playlist", "")} Nueva playlist</button>
        <label class="rep-busca"><span class="sr">Buscar en tu música</span><input type="search" id="repBuscar" placeholder="Buscar canción, artista o álbum…" value="${esc(E.busqueda)}">${glifo("g-buscar", "")}</label>
      </div>
      <div class="rep-cuerpo">
        <aside class="rep-nav" id="repNav" aria-label="Biblioteca y playlists"></aside>
        <div class="rep-centro">
          <div class="rep-hero" id="repHero"></div>
          <div class="rep-editor" id="repEditor" hidden></div>
          <div class="rep-lista-wrap" id="repLista"></div>
        </div>
      </div>
      <div class="rep-controles">
        <div class="rep-prog">
          <span class="rep-t" id="repTAhora">0:00</span>
          <input type="range" id="repBarra" min="0" max="1000" value="0" aria-label="Posición de reproducción">
          <span class="rep-t" id="repTTotal">0:00</span>
        </div>
        <div class="rep-botones">
          <div class="rep-izq-ctrl">
            <button type="button" class="cromo chico" id="repAleat" title="Aleatorio" aria-pressed="${E.aleatorio}">${glifo("g-aleatorio", "")}</button>
            <button type="button" class="cromo chico" id="repRep" title="Repetir: no" aria-pressed="false">${glifo("g-repetir", "")}</button>
          </div>
          <div class="rep-transporte">
            <button type="button" class="cromo" id="repPrev" title="Anterior" aria-label="Anterior">${glifo("g-prev", "")}</button>
            <button type="button" class="orbe-enviar rep-play" id="repPlay" title="Reproducir / Pausar" aria-label="Reproducir o pausar">${glifo("g-play", "")}</button>
            <button type="button" class="cromo" id="repSig" title="Siguiente" aria-label="Siguiente">${glifo("g-sig", "")}</button>
          </div>
          <div class="rep-vol">
            ${glifo("g-volumen", "ico")}
            <input type="range" id="repVol" min="0" max="1" step="0.02" value="${E.volumen}" aria-label="Volumen">
          </div>
        </div>
        <div class="rep-pie-nota">Tus archivos viven solo en este equipo (sin subir nada). «Tu año en Aló!» está en pausa por ahora, pero tus reproducciones y nombres corregidos ya quedan guardados.</div>
      </div>
    </div>`;

    const q = s => $(s, cuerpo);
    q("#repArchivos").addEventListener("change", e => { agregarArchivos(e.target.files); e.target.value = ""; });
    q("#repBuscar").addEventListener("input", e => { E.busqueda = e.target.value; pintarLista(); });
    q("#repNuevaPl").addEventListener("click", () => mostrarFormPlaylist());
    q("#repPlay").addEventListener("click", alternarPlay);
    q("#repPrev").addEventListener("click", anterior);
    q("#repSig").addEventListener("click", () => siguiente(false));
    q("#repAleat").addEventListener("click", () => { E.aleatorio = !E.aleatorio; q("#repAleat").setAttribute("aria-pressed", E.aleatorio); });
    q("#repRep").addEventListener("click", () => {
      const orden = ["no", "todo", "una"];
      E.repetir = orden[(orden.indexOf(E.repetir) + 1) % orden.length];
      const b = q("#repRep");
      b.setAttribute("aria-pressed", E.repetir !== "no");
      b.title = "Repetir: " + (E.repetir === "no" ? "no" : E.repetir === "todo" ? "lista" : "una canción");
    });
    q("#repVol").addEventListener("input", e => {
      E.volumen = parseFloat(e.target.value);
      if (audioEl) audioEl.volume = E.volumen;
      if (videoEl) videoEl.volume = E.volumen;
      guardarEstado();
    });
    q("#repBarra").addEventListener("input", e => {
      if (medio && isFinite(medio.duration) && medio.duration > 0) {
        medio.currentTime = (parseFloat(e.target.value) / 1000) * medio.duration;
        actualizarProgreso();
      }
    });
    q("#repNav").addEventListener("click", clicNav);
    q("#repLista").addEventListener("click", clicLista);
    q("#repHero").addEventListener("click", e => {
      const ed = e.target.closest("[data-rep-editar]");
      if (ed) { E.editandoId = ed.dataset.repEditar; pintarEditor(); }
    });
  }

  function mostrarFormPlaylist(plEditar = null) {
    if (!contVentana) return;
    const caja = $("#repEditor", contVentana);
    caja.hidden = false;
    caja.innerHTML = `<form class="rep-ed-form" id="repPlForm">
      <div class="rep-ed-tit">${glifo("g-playlist", "ico")} <b>${plEditar ? "Renombrar playlist" : "Nueva playlist"}</b></div>
      <div class="rep-ed-fila">
        <label class="campo" style="flex:1">Nombre de la playlist<input type="text" id="repPlNom" maxlength="40" placeholder="Ej: Para estudiar, Rock chileno…" value="${esc(plEditar ? plEditar.nombre : "")}" required></label>
      </div>
      <div class="rep-ed-acc"><button type="submit" class="btn-aero">${plEditar ? "Guardar nombre" : "Crear playlist"}</button><button type="button" class="btn" id="repEdCancel">Cancelar</button></div>
    </form>`;
    const inp = $("#repPlNom", caja);
    if (inp) inp.focus();
    $("#repEdCancel", caja).addEventListener("click", () => { caja.hidden = true; });
    $("#repPlForm", caja).addEventListener("submit", e => {
      e.preventDefault();
      const nom = inp.value.trim();
      if (!nom) return;
      if (plEditar) { plEditar.nombre = nom; guardarEstado(); pintar(); }
      else crearPlaylist(nom);
      caja.hidden = true;
    });
  }

  function pintar() {
    if (!contVentana || !contVentana.isConnected) return;
    pintarNav();
    pintarHero();
    pintarEditor();
    pintarLista();
    actualizarEstadoPlay();
    actualizarProgreso();
  }

  function pintarNav() {
    const nav = $("#repNav", contVentana);
    if (!nav) return;
    const dudosos = E.canciones.filter(c => c.dudoso || Musica.esDesconocido(c.artista)).length;
    const cur = v => E.vista === v;
    nav.innerHTML = `<div class="a-tit">Biblioteca</div>
      <button type="button" class="a-item" data-rv="todas" aria-current="${cur("todas")}">${glifo("g-musica", "")}<span>Todas las pistas</span><b>${E.canciones.length}</b></button>
      <button type="button" class="a-item" data-rv="artistas" aria-current="${cur("artistas")}">${glifo("g-perfil", "")}<span>Por artista</span><b>${resumenArtistas().length}</b></button>
      <button type="button" class="a-item" data-rv="dudosos" aria-current="${cur("dudosos")}">${glifo("g-lapiz", "")}<span>Sin identificar</span>${dudosos ? `<b>${dudosos}</b>` : ""}</button>
      <div class="a-tit">Mis playlists</div>
      ${E.playlists.length ? E.playlists.map(pl => `<button type="button" class="a-item" data-rv="pl:${esc(pl.id)}" aria-current="${cur("pl:" + pl.id)}">${glifo("g-playlist", "")}<span>${esc(pl.nombre)}</span><b>${pl.ids.length}</b></button>`).join("") :
        '<div class="rep-nav-vacio">Crea tu primera playlist arriba.</div>'}`;
  }

  function pintarHero() {
    const hero = $("#repHero", contVentana);
    if (!hero) return;
    const lista = pistasVisibles(), p = pistaPorId(E.actualId) || lista[0] || E.canciones[0];
    const idx = p ? Math.max(0, lista.findIndex(c => c.id === p.id)) : 0;
    const esVideo = p && /^video\//i.test(p.tipo || "");
    if (!p) {
      hero.innerHTML = `<div class="rep-card-vacio">${glifo("g-musica", "ico")}<div><b>Tu biblioteca está vacía</b><small>Agrega archivos MP3, WAV, M4A o videos desde tu computador.</small></div></div>`;
      return;
    }
    const alerta = p.dudoso || Musica.esDesconocido(p.artista);
    const vid = $("#repVideo", hero);
    const keepVid = vid && esVideo;
    if (!keepVid) {
      hero.innerHTML = `<div class="rep-wm-card">
        <div class="rep-wm-top">
          <span class="rep-wm-estado">${E.sonando ? "▶ Reproduciendo" : "❚❚ En pausa"} <span id="repTiempoHero">(${Musica.formatearTiempo(medio ? medio.currentTime : 0)})</span></span>
          <span class="rep-wm-pos">◄ ${idx + 1}/${Math.max(1, lista.length)} ►</span>
        </div>
        <div class="rep-wm-cuerpo">
          <div class="rep-caratula ${esc(p.color || "f9")}">
            <video id="repVideo" playsinline ${esVideo ? "" : "hidden"}></video>
            <canvas id="repViz" width="120" height="84"${esVideo ? " hidden" : ""}></canvas>
            <span class="rep-car-ico"${esVideo ? " hidden" : ""}>${glifo("g-musica", "")}</span>
          </div>
          <div class="rep-info">
            <div class="rep-titulo">${esc(p.titulo)}</div>
            <div class="rep-artista">${esc(p.artista)}${alerta ? ' <span class="rep-tag-alerta">⚠ Sin identificar</span>' : ""}</div>
            <div class="rep-meta-linea">${esc(p.album || "Sin álbum")} · <b class="rep-reps-badge">▶ ${Number(p.reproducciones) || 0} reproducciones</b>${p.muestra != null ? ' · <span class="rep-tag-muestra">Muestra</span>' : ""}</div>
            <div class="rep-hero-acc">
              <button type="button" class="btn" data-rep-editar="${esc(p.id)}">${glifo("g-lapiz", "")} Editar nombre / reproducciones</button>
            </div>
          </div>
        </div>
      </div>`;
      videoEl = $("#repVideo", hero);
      if (videoEl) enlazarEventosMedio(videoEl);
    }
  }

  function pintarEditor() {
    const caja = $("#repEditor", contVentana);
    if (!caja) return;
    if (!E.editandoId) { caja.hidden = true; caja.innerHTML = ""; return; }
    const p = pistaPorId(E.editandoId);
    if (!p) { E.editandoId = null; caja.hidden = true; return; }
    caja.hidden = false;
    caja.innerHTML = `<form class="rep-ed-form" id="repEdForm">
      <div class="rep-ed-tit">${glifo("g-lapiz", "ico")} <b>Propiedades de la pista</b> <small>Corrige el cantante o ajusta las reproducciones</small></div>
      <div class="rep-ed-grid">
        <label class="campo">Título<input type="text" id="edTitulo" value="${esc(p.titulo)}" maxlength="120" required></label>
        <label class="campo">Artista / Cantante<input type="text" id="edArtista" value="${esc(p.artista)}" maxlength="100" placeholder="Ej: Los Bunkers, Nekrodeinas…" required></label>
        <label class="campo">Álbum<input type="text" id="edAlbum" value="${esc(p.album || "")}" maxlength="100"></label>
        <label class="campo">Reproducciones
          <div class="rep-num-ctrl">
            <button type="button" class="btn" data-delta="-1">−</button>
            <input type="number" id="edReps" min="0" max="999999" value="${Number(p.reproducciones) || 0}">
            <button type="button" class="btn" data-delta="1">+</button>
          </div>
        </label>
      </div>
      <label class="rep-ed-rec"><input type="checkbox" id="edRecordar" checked> Recordar este cantante si vuelves a cargar archivos con nombre parecido</label>
      <div class="rep-ed-acc">
        <button type="submit" class="btn-aero" id="edGuardar">Guardar cambios</button>
        <button type="button" class="btn" id="edCancelar">Cancelar</button>
      </div>
    </form>`;
    const inpR = $("#edReps", caja);
    $$("[data-delta]", caja).forEach(b => b.addEventListener("click", () => {
      inpR.value = Math.max(0, (parseInt(inpR.value, 10) || 0) + parseInt(b.dataset.delta, 10));
    }));
    $("#edCancelar", caja).addEventListener("click", () => { E.editandoId = null; pintarEditor(); });
    $("#repEdForm", caja).addEventListener("submit", e => {
      e.preventDefault();
      guardarEdicion(p.id, {
        titulo: $("#edTitulo", caja).value,
        artista: $("#edArtista", caja).value,
        album: $("#edAlbum", caja).value,
        reproducciones: inpR.value,
        recordar: $("#edRecordar", caja).checked
      });
    });
  }

  function pintarLista() {
    const wrap = $("#repLista", contVentana);
    if (!wrap) return;
    if (E.vista === "artistas" && !E.artistaFiltro) {
      const arts = resumenArtistas();
      wrap.innerHTML = `<div class="rep-subcab"><b>Artistas en tu biblioteca (${arts.length})</b></div>
        <div class="rep-art-grid">${arts.map(a => `<button type="button" class="rep-art-card" data-art="${esc(a.llave)}">
          <b>${esc(a.nombre)}</b>
          <small>${a.pistas} pista${a.pistas === 1 ? "" : "s"} · ▶ ${a.reps} rep.</small>
          ${a.dudoso ? '<span class="rep-tag-alerta">Sin identificar</span>' : ""}
        </button>`).join("")}</div>`;
      return;
    }
    const lista = pistasVisibles();
    let cab = "";
    if (E.vista.startsWith("pl:")) {
      const pl = playlistPorId(E.vista.slice(3));
      if (pl) {
        cab = `<div class="rep-subcab"><span>${glifo("g-playlist", "ico")} <b>${esc(pl.nombre)}</b> (${lista.length})</span>
          <span class="rep-subcab-acc"><button type="button" class="btn" data-pl-ren="${esc(pl.id)}">Renombrar</button>
          <button type="button" class="btn peligro" data-pl-del="${esc(pl.id)}">Eliminar playlist</button></span></div>`;
      }
    } else if (E.vista === "artistas" && E.artistaFiltro) {
      cab = `<div class="rep-subcab"><button type="button" class="btn" data-art-volver>← Todos los artistas</button><b>${esc(lista[0] ? lista[0].artista : "")}</b></div>`;
    } else if (E.vista === "dudosos") {
      cab = `<div class="rep-subcab"><b>Pistas sin identificar (${lista.length})</b> <small>Toca el lápiz para poner el cantante real</small></div>`;
    } else {
      cab = `<div class="rep-subcab"><b>Todas las pistas (${lista.length})</b></div>`;
    }
    const enPl = E.vista.startsWith("pl:") ? E.vista.slice(3) : null;
    wrap.innerHTML = cab + (lista.length ? `<div class="rep-tabla">${lista.map((p, i) => {
      const act = p.id === E.actualId;
      const dud = p.dudoso || Musica.esDesconocido(p.artista);
      return `<div class="rep-fila${act ? " activa" : ""}" data-pista="${esc(p.id)}">
        <button type="button" class="rep-fila-play" data-tocar="${esc(p.id)}" title="Reproducir">${act && E.sonando ? "❚❚" : (i + 1)}</button>
        <div class="rep-fila-main" data-tocar="${esc(p.id)}">
          <div class="rep-f-tit">${esc(p.titulo)}${p.muestra != null ? ' <span class="rep-tag-muestra">Muestra</span>' : ""}</div>
          <div class="rep-f-sub">${esc(p.artista)}${dud ? ' <span class="rep-tag-alerta">⚠ Corregir</span>' : ""} · ${esc(p.album || "Sin álbum")}</div>
        </div>
        <span class="rep-f-reps" title="Reproducciones">▶ ${Number(p.reproducciones) || 0}</span>
        <div class="rep-f-acc">
          <button type="button" class="cromo chico" data-ed="${esc(p.id)}" title="Editar título, artista y reproducciones">${glifo("g-lapiz", "")}</button>
          ${enPl ? `<button type="button" class="cromo chico" data-quitar-pl="${esc(p.id)}" title="Quitar de esta playlist">${glifo("g-x", "")}</button>` :
            `<button type="button" class="cromo chico" data-mas-pl="${esc(p.id)}" title="Agregar a una playlist">${glifo("g-playlist", "")}</button>`}
          <button type="button" class="cromo chico" data-del="${esc(p.id)}" title="Eliminar de la biblioteca">${glifo("g-borrar", "")}</button>
        </div>
      </div>`;
    }).join("")}</div>` : `<div class="vacio-lista">${enPl ? "Esta playlist no tiene canciones todavía. Agrégalas desde «Todas las pistas» con el botón de playlist." : "No hay canciones que coincidan."}</div>`);
  }

  function clicNav(e) {
    const b = e.target.closest("[data-rv]");
    if (!b) return;
    E.vista = b.dataset.rv;
    E.artistaFiltro = "";
    pintarNav();
    pintarHero();
    pintarLista();
  }

  function clicLista(e) {
    const bArt = e.target.closest("[data-art]");
    if (bArt) { E.artistaFiltro = bArt.dataset.art; return pintarLista(); }
    if (e.target.closest("[data-art-volver]")) { E.artistaFiltro = ""; return pintarLista(); }
    const bRen = e.target.closest("[data-pl-ren]");
    if (bRen) { const pl = playlistPorId(bRen.dataset.plRen); if (pl) mostrarFormPlaylist(pl); return; }
    const bDelPl = e.target.closest("[data-pl-del]");
    if (bDelPl) {
      E.playlists = E.playlists.filter(p => p.id !== bDelPl.dataset.plDel);
      E.vista = "todas";
      guardarEstado();
      return pintar();
    }
    const bEd = e.target.closest("[data-ed]");
    if (bEd) { E.editandoId = bEd.dataset.ed; return pintarEditor(); }
    const bDel = e.target.closest("[data-del]");
    if (bDel) return borrarPista(bDel.dataset.del);
    const bQPl = e.target.closest("[data-quitar-pl]");
    if (bQPl && E.vista.startsWith("pl:")) return quitarDePlaylist(bQPl.dataset.quitarPl, E.vista.slice(3));
    const bMPl = e.target.closest("[data-mas-pl]");
    if (bMPl) return abrirMenuPlaylist(bMPl, bMPl.dataset.masPl);
    const bTocar = e.target.closest("[data-tocar]");
    if (bTocar) {
      if (bTocar.dataset.tocar === E.actualId && medio && medio.src) alternarPlay();
      else reproducir(bTocar.dataset.tocar, true);
    }
  }

  function abrirMenuPlaylist(ancla, pistaId) {
    if (!E.playlists.length) {
      const pl = crearPlaylist("Mi playlist");
      if (pl) agregarAPlaylist(pistaId, pl.id);
      return;
    }
    $$(".rep-pop").forEach(x => x.remove());
    const pop = nodo(`<div class="menu rep-pop" role="menu">${E.playlists.map(pl => {
      const ya = pl.ids.includes(pistaId);
      return `<button type="button" role="menuitem" data-pl="${esc(pl.id)}"><span class="marca-m">${ya ? "✓" : "+"}</span><span>${esc(pl.nombre)}</span></button>`;
    }).join("")}</div>`);
    document.body.appendChild(pop);
    const r = ancla.getBoundingClientRect();
    pop.style.left = Math.max(6, Math.min(r.left - 120, innerWidth - pop.offsetWidth - 8)) + "px";
    pop.style.top = Math.min(r.bottom + 4, innerHeight - pop.offsetHeight - 8) + "px";
    const cerrar = ev => { if (!ev.target.closest(".rep-pop")) { pop.remove(); document.removeEventListener("click", cerrar, true); } };
    setTimeout(() => document.addEventListener("click", cerrar, true), 0);
    pop.addEventListener("click", ev => {
      const b = ev.target.closest("[data-pl]");
      if (!b) return;
      const pl = playlistPorId(b.dataset.pl);
      if (pl) {
        if (pl.ids.includes(pistaId)) quitarDePlaylist(pistaId, pl.id);
        else agregarAPlaylist(pistaId, pl.id);
      }
      pop.remove();
      document.removeEventListener("click", cerrar, true);
    });
  }

  function actualizarEstadoPlay() {
    if (!contVentana) return;
    const b = $("#repPlay", contVentana);
    if (b) b.innerHTML = glifo(E.sonando ? "g-pausa" : "g-play", "");
    const est = $(".rep-wm-estado", contVentana);
    if (est) est.innerHTML = `${E.sonando ? "▶ Reproduciendo" : "❚❚ En pausa"} <span id="repTiempoHero">(${Musica.formatearTiempo(medio ? medio.currentTime : 0)})</span>`;
    pintarLista();
  }

  function actualizarProgreso() {
    if (!contVentana) return;
    const ta = $("#repTAhora", contVentana), tt = $("#repTTotal", contVentana), br = $("#repBarra", contVentana), th = $("#repTiempoHero", contVentana);
    const cur = medio && isFinite(medio.currentTime) ? medio.currentTime : 0;
    const p = pistaPorId(E.actualId);
    const tot = (medio && isFinite(medio.duration) && medio.duration > 0) ? medio.duration : (p && p.dur) || 0;
    if (ta) ta.textContent = Musica.formatearTiempo(cur);
    if (tt) tt.textContent = Musica.formatearTiempo(tot);
    if (th) th.textContent = "(" + Musica.formatearTiempo(cur) + ")";
    if (br) br.value = tot > 0 ? Math.round((cur / tot) * 1000) : 0;
  }

  return { abrir, _E: E };
})();
