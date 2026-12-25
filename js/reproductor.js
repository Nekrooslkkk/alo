/* ALÓ! · reproductor.js — Reproductor de Aló! (Gemini 0.4.0, revisado por Claude en la 0.7.6)
   Inspirado en Windows Media Player 11 + tarjeta de música de Windows Mobile 6.5 sobre Dark Aero / Frutiger Aero.
   Audio y video de tu equipo (sin subir nada), carátulas de verdad, playlists propias, edición de artista/título/álbum.
   Al cerrar la ventana la música SIGUE: queda un reproductor chico al pie de la lista de chats (0.7.6).
   Las reproducciones y los segundos oídos se cuentan solos, para «Tu año en Aló!» (en standby por petición del autor). */
"use strict";
const Reproductor = (() => {
  const DB_NOM = "alo_musica_v1";
  let db = null, listo = false;
  let audioEl = null, videoEl = null, medio = null;
  let actx = null, anal = null, fuenteAudio = null, rafViz = 0;
  let urlActiva = null, contVentana = null, turno = 0;
  let segAcum = 0, ultTick = 0, contadoPista = false, registro = null, ultGuardado = 0;
  const caratulas = new Map(); /* id → url de la carátula ("" = no tiene) */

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
    cola: [],          /* la lista desde la que pusiste la canción: «siguiente» sigue por ahí aunque mires otra cosa */
    previas: [],       /* lo que ya sonó (para «anterior» en aleatorio) */
    miniCerrado: true, /* el reproductor chico se muestra cuando la música sigue con la ventana cerrada */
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
          tx.onerror = tx.onabort = () => ok(false); /* sin espacio, IndexedDB «aborta»: sin esto se colgaba */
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
          tx.oncomplete = tx.onerror = tx.onabort = () => ok();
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
      { id: "m-demo-1", titulo: "Aero Nocturno (Muestra)", artista: "Nekrodeinas", album: "Sesiones Aló!", dur: 6, archivo: "Nekrodeinas - Aero Nocturno.wav", tipo: "audio/wav", muestra: 0, dudoso: false, reproducciones: 0, color: "f9" },
      { id: "m-demo-2", titulo: "Pista 02 sin etiqueta (Muestra)", artista: "Artista desconocido", album: "Descargas", dur: 6, archivo: "Artista desconocido - Pista 02.wav", tipo: "audio/wav", muestra: 1, dudoso: true, reproducciones: 0, color: "f5" },
      { id: "m-demo-3", titulo: "Brisa Frutiger (Muestra)", artista: "Aló! Synth", album: "Aero Claro", dur: 6, archivo: "Alo Synth - Brisa Frutiger.wav", tipo: "audio/wav", muestra: 2, dudoso: false, reproducciones: 0, color: "f1" }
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
      /* 0.7.6: las muestras venían con reproducciones inventadas: quedan solo las que oíste de verdad */
      E.canciones.forEach(c => { if (c.muestra != null) c.reproducciones = E.reproducciones.filter(r => r.id === c.id).length; });
    } else {
      sembrarMuestra();
      guardarEstado();
    }
    if (!E.actualId && E.canciones.length) E.actualId = E.canciones[0].id;
  }

  function guardarEstado() {
    const snap = { canciones: E.canciones, playlists: E.playlists, reproducciones: E.reproducciones.slice(-20000), correcciones: E.correcciones, volumen: E.volumen };
    idbGuardar("meta", "estado", snap).then(ok => { if (!ok) Almacen.escribir("musica_estado", Object.assign({}, snap, { reproducciones: snap.reproducciones.slice(-2000) })); });
  }
  function guardarLuego() { clearTimeout(guardarLuego.t); guardarLuego.t = setTimeout(guardarEstado, 600); }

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
  const EXT_VIDEO = /\.(mp4|m4v|webm|mkv|mov)$/i;
  const avisar = (titulo, texto, dura) => { if (typeof App !== "undefined" && App.toast) App.toast({ titulo, texto, dura }); };
  /* cuánto dura, sin tocarla (los .wma y otros que el navegador no conoce quedan en 0) */
  function duracionDe(archivo, esVideo) {
    return new Promise(ok => {
      const m = document.createElement(esVideo ? "video" : "audio"), u = URL.createObjectURL(archivo);
      const fin = d => { clearTimeout(t); m.removeAttribute("src"); URL.revokeObjectURL(u); ok(d); };
      const t = setTimeout(() => fin(0), 5000);
      m.preload = "metadata";
      m.onloadedmetadata = () => fin(isFinite(m.duration) ? Math.round(m.duration) : 0);
      m.onerror = () => fin(0);
      m.src = u;
    });
  }
  let agregando = false;
  async function agregarArchivos(archivos) {
    const lista = Array.from(archivos || []).filter(f => /^(audio|video)\//i.test(f.type) || /\.(mp3|m4a|aac|ogg|opus|flac|wav|wma|mp4|m4v|webm|mkv|mov)$/i.test(f.name));
    if (!lista.length) return avisar("Reproductor de Aló!", "Eso no es música ni video.");
    if (agregando) return avisar("Reproductor de Aló!", "Espera a que termine de agregar lo anterior.");
    agregando = true;
    /* que el navegador no borre tu música cuando le falte espacio */
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* no se puede: igual sigue */ }
    const plDestino = E.vista.startsWith("pl:") ? E.vista.slice(3) : null;
    let agregadas = 0, repetidas = 0, sinEspacio = false, hechas = 0;
    for (const f of lista) {
      progresoAgregar(++hechas, lista.length, f.name);
      const igual = E.canciones.find(c => c.archivo === f.name && c.peso === f.size);
      if (igual) {
        repetidas++;
        const pl = plDestino && playlistPorId(plDestino);
        if (pl && !pl.ids.includes(igual.id)) pl.ids.push(igual.id);
        continue;
      }
      const tags = await Musica.leerEtiquetas(f);
      let info = Musica.leerNombre({ archivo: f.name, artista: tags.artista, titulo: tags.titulo });
      info.archivo = f.name;
      info.album = tags.album || "";
      info = Musica.aplicarCorrecciones(info, E.correcciones);
      const id = "m-" + uid(), esVideo = /^video\//i.test(f.type) || (!f.type && EXT_VIDEO.test(f.name));
      if (!(await idbGuardar("archivos", id, f))) { sinEspacio = true; break; }
      if (tags.caratula) await idbGuardar("archivos", "cov:" + id, tags.caratula);
      E.canciones.push({
        id,
        titulo: info.titulo || Musica.limpiar(f.name) || f.name,
        artista: info.artista || "Artista desconocido",
        album: info.album || "Sin álbum",
        dur: await duracionDe(f, esVideo),
        archivo: f.name,
        peso: f.size,
        tipo: f.type || (esVideo ? "video/mp4" : "audio/mpeg"),
        muestra: null,
        etiq: 2,
        dudoso: !!info.dudoso || Musica.esDesconocido(info.artista),
        reproducciones: 0,
        color: COLORES[E.canciones.length % COLORES.length]
      });
      const pl = plDestino && playlistPorId(plDestino);
      if (pl && !pl.ids.includes(id)) pl.ids.push(id);
      if (!E.actualId) E.actualId = id;
      agregadas++;
      if (lista.length <= 60 || agregadas % 20 === 0) guardarEstado(); /* si se corta a la mitad, no se pierde lo que ya entró */
    }
    agregando = false;
    progresoAgregar(0, 0);
    guardarEstado();
    pintar();
    const partes = [];
    if (agregadas) partes.push(agregadas === 1 ? "Se agregó 1 archivo a tu biblioteca." : `Se agregaron ${agregadas} archivos a tu biblioteca.`);
    if (repetidas) partes.push(repetidas === 1 ? "1 ya estaba." : `${repetidas} ya estaban.`);
    if (sinEspacio) partes.push("No cupieron todos: a este equipo no le queda espacio para guardar más.");
    avisar("Reproductor de Aló!", partes.join(" "), sinEspacio ? 9000 : undefined);
  }
  function progresoAgregar(n, total, nombre) {
    const b = contVentana && $("#repAgregando", contVentana);
    if (!b) return;
    b.hidden = !total;
    if (total) b.innerHTML = `<span class="vista-progreso det"><i style="width:${Math.round(n * 100 / total)}%"></i></span><span>Agregando ${n} de ${total}: ${esc(nombre || "")}</span>`;
  }

  /* ---------- carátulas ---------- */
  async function caratulaDe(p) {
    if (!p || p.muestra != null) return "";
    if (caratulas.has(p.id)) return caratulas.get(p.id);
    let b = await idbLeer("archivos", "cov:" + p.id);
    if (!b && p.etiq !== 2) { /* las que agregaste antes de la 0.7.6: se le busca la carátula una vez */
      const f = await idbLeer("archivos", p.id);
      if (f) {
        b = (await Musica.leerEtiquetas(f instanceof File ? f : new File([f], p.archivo || "x.mp3", { type: p.tipo }))).caratula;
        if (b) await idbGuardar("archivos", "cov:" + p.id, b);
        p.etiq = 2; guardarLuego();
      }
    }
    const u = b ? URL.createObjectURL(b) : "";
    if (caratulas.size > 40) { const [k, v] = caratulas.entries().next().value; caratulas.delete(k); if (v) URL.revokeObjectURL(v); }
    caratulas.set(p.id, u);
    return u;
  }

  /* ---------- reproducción real (audio / video) + visualizador ---------- */
  /* un solo <audio> y un solo <video> para siempre: el video se mueve a la ventana cuando está abierta */
  function asegurarMedios() {
    if (!audioEl) { audioEl = document.createElement("audio"); audioEl.preload = "metadata"; enlazarEventosMedio(audioEl); }
    if (!videoEl) {
      videoEl = document.createElement("video");
      videoEl.id = "repVideo"; videoEl.playsInline = true; videoEl.hidden = true;
      videoEl.addEventListener("dblclick", () => { try { const d = docDe(videoEl); (d.fullscreenElement ? d.exitFullscreen() : videoEl.requestFullscreen()).catch(() => {}); } catch (e) { /* no se puede */ } });
      enlazarEventosMedio(videoEl);
    }
    const hueco = contVentana && $("#repCaratula", contVentana);
    if (hueco && videoEl.parentNode !== hueco) hueco.prepend(videoEl);
  }
  function enlazarEventosMedio(el) {
    if (el._enlazado) return;
    el._enlazado = true;
    el.volume = E.volumen;
    el.addEventListener("loadedmetadata", () => {
      const p = pistaPorId(E.actualId);
      if (el === medio) Estudio.aplicar(); /* al cargar otra, el navegador vuelve la velocidad a 100 % */
      if (p && isFinite(el.duration) && el.duration > 0 && !p.dur) { p.dur = Math.round(el.duration); guardarEstado(); actualizarProgreso(); }
    });
    el.addEventListener("timeupdate", () => {
      if (el !== medio) return;
      const ahora = performance.now();
      if (E.sonando && ultTick) segAcum += Math.min(2, (ahora - ultTick) / 1000);
      ultTick = ahora;
      const p = pistaPorId(E.actualId);
      const umbral = p && p.dur > 0 && p.dur < 30 ? Math.max(3, p.dur * .65) : 30;
      if (p && !contadoPista && segAcum >= umbral) registrarReproduccion(p);
      if (registro) { /* los segundos de verdad que llevas oídos (se guardan cada 15 s) */
        registro.seg = Math.round(segAcum);
        if (ahora - ultGuardado > 15000) { ultGuardado = ahora; guardarEstado(); }
      }
      actualizarProgreso();
    });
    el.addEventListener("ended", () => {
      if (el !== medio) return;
      const p = pistaPorId(E.actualId);
      if (p && !contadoPista && segAcum >= 2) registrarReproduccion(p);
      if (registro) { registro.seg = Math.round(segAcum); registro.completa = true; guardarLuego(); }
      if (E.repetir === "una") { el.currentTime = 0; segAcum = 0; contadoPista = false; registro = null; el.play().catch(() => {}); return; }
      siguiente(true);
    });
    el.addEventListener("play", () => { if (el === medio) { E.sonando = true; ultTick = performance.now(); actualizarEstadoPlay(); iniciarViz(); } });
    el.addEventListener("pause", () => { if (el === medio) { E.sonando = false; ultTick = 0; if (registro) guardarLuego(); actualizarEstadoPlay(); } });
  }

  function registrarReproduccion(p) {
    contadoPista = true;
    p.reproducciones = (Number(p.reproducciones) || 0) + 1;
    registro = { id: p.id, t: Date.now(), seg: Math.round(segAcum) };
    E.reproducciones.push(registro);
    guardarEstado();
    const n = contVentana && contVentana.querySelector(`[data-pista="${CSS.escape(p.id)}"] .rep-f-reps`);
    if (n) n.textContent = "▶ " + p.reproducciones;
    pintarHero();
  }

  function prepararAnalizador(el, siempre = false) {
    if (el !== audioEl || (!siempre && document.documentElement.classList.contains("liviano"))) return;
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      if (!fuenteAudio) {
        fuenteAudio = actx.createMediaElementSource(audioEl);
        anal = actx.createAnalyser();
        anal.fftSize = 256;
        anal.smoothingTimeConstant = .72;
        fuenteAudio.connect(anal);
        anal.connect(actx.destination);
      }
    } catch (e) { /* sin analizador */ }
  }

  async function reproducir(id, autoPlay = true) {
    const p = pistaPorId(id);
    if (!p) return;
    const mio = ++turno; /* si tocas otra canción mientras esta se lee del disco, gana la última */
    asegurarMedios();
    if (medio) { try { medio.pause(); } catch (e) { /* nada */ } }
    if (E.actualId && E.actualId !== p.id) { E.previas.push(E.actualId); E.previas = E.previas.slice(-50); }
    E.actualId = p.id;
    E.sonando = false;
    segAcum = 0; ultTick = 0; contadoPista = false; registro = null;
    const esVideo = /^video\//i.test(p.tipo || "");
    const blob = p.muestra != null ? generarWavDemo(p.muestra) : await idbLeer("archivos", p.id);
    if (mio !== turno) return;
    soltarMedio();
    if (!blob) {
      pintar();
      avisar("Archivo no encontrado", "Vuelve a agregar «" + p.titulo + "» desde tu equipo.");
      return;
    }
    urlActiva = URL.createObjectURL(blob);
    medio = esVideo ? videoEl : audioEl;
    medio.src = urlActiva;
    medio.volume = E.volumen;
    if (!esVideo) prepararAnalizador(audioEl);
    Estudio.cambio();
    if (esVideo && !contVentana) abrir(); /* un video sin ventana no se ve */
    actualizarMediaSession(p);
    pintarHero();
    marcarFila();
    if (autoPlay) {
      try { await medio.play(); if (mio === turno) E.sonando = true; }
      catch (e) {
        if (mio !== turno) return;
        E.sonando = false;
        if (e && e.name === "NotSupportedError") avisar("No se puede tocar", "Este equipo no entiende el formato de «" + p.titulo + "» (" + (p.archivo || "").split(".").pop() + ").");
      }
      actualizarEstadoPlay();
      iniciarViz();
    }
  }
  function soltarMedio() {
    [audioEl, videoEl].forEach(m => { if (m && m.getAttribute("src")) { m.pause(); m.removeAttribute("src"); m.load(); } });
    if (urlActiva) { URL.revokeObjectURL(urlActiva); urlActiva = null; }
    medio = null;
  }
  /* la llaman las llamadas y las notas de voz: se calla mientras hablas y después sigue */
  let callada = false;
  function callar(on) {
    if (on) { if (medio && !medio.paused) { callada = true; medio.pause(); } }
    else if (callada) { callada = false; if (medio && medio.paused) medio.play().catch(() => {}); }
  }

  function alternarPlay() {
    if (!E.actualId && E.canciones.length) return reproducir(E.canciones[0].id, true);
    callada = false;
    if (!medio) return reproducir(E.actualId, true);
    if (medio.paused) {
      if (actx && actx.state === "suspended") actx.resume();
      medio.play().catch(() => {});
    } else medio.pause();
  }

  function ponerCola() { E.cola = pistasVisibles().map(c => c.id); }
  const colaViva = () => { const l = E.cola.map(pistaPorId).filter(Boolean); return l.length ? l : E.canciones; };
  function siguiente(desdeFin = false) {
    const lista = colaViva();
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
    const lista = colaViva();
    if (!lista.length) return;
    if (E.aleatorio && E.previas.length) {
      const id = E.previas.pop();
      if (pistaPorId(id)) return reproducir(id, true).then(() => { E.previas.pop(); });
    }
    let idx = lista.findIndex(c => c.id === E.actualId);
    idx = idx <= 0 ? lista.length - 1 : idx - 1;
    reproducir(lista[idx].id, true);
  }

  function actualizarMediaSession(p) {
    if (!("mediaSession" in navigator)) return;
    try {
      const poner = art => { navigator.mediaSession.metadata = new MediaMetadata({ title: p.titulo, artist: p.artista, album: p.album, artwork: art ? [{ src: art, sizes: "512x512" }] : [] }); };
      poner("");
      caratulaDe(p).then(u => { if (u && E.actualId === p.id) poner(u); }).catch(() => {});
      navigator.mediaSession.setActionHandler("play", alternarPlay);
      navigator.mediaSession.setActionHandler("pause", alternarPlay);
      navigator.mediaSession.setActionHandler("previoustrack", anterior);
      navigator.mediaSession.setActionHandler("nexttrack", () => siguiente(false));
    } catch (e) { /* nada */ }
  }

  /* ---------- visualizador «Barras y ondas» de WMP: el sonido de verdad, con la puntita que cae despacio ---------- */
  const BARRAS = 32, picos = new Float32Array(BARRAS);
  function iniciarViz() {
    cancelAnimationFrame(rafViz);
    rafViz = 0;
    const cv = contVentana && $("#repViz", contVentana);
    if (!cv) return;
    const w = cv.width = Math.max(120, Math.round(cv.clientWidth)), h = cv.height = Math.max(40, Math.round(cv.clientHeight));
    const g = cv.getContext("2d"), paso = (w + 3) / BARRAS, bw = Math.max(2, paso - 3);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#d6f4ff"); gr.addColorStop(.35, "#4db5ff"); gr.addColorStop(.75, "#1a5fd0"); gr.addColorStop(1, "#c8182e");
    const datos = anal ? new Uint8Array(anal.frequencyBinCount) : null;
    const quieto = document.documentElement.classList.contains("liviano") || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ant = 0;
    const cuadro = t => {
      rafViz = 0;
      if (!contVentana || !contVentana.isConnected) return;
      const vivo = E.sonando && medio === audioEl && datos && !quieto;
      if (vivo && t - ant < 32) { rafViz = requestAnimationFrame(cuadro); return; } /* 30 por segundo: alcanza y no cansa al PC */
      ant = t;
      if (vivo) anal.getByteFrequencyData(datos);
      g.clearRect(0, 0, w, h);
      let queda = false;
      for (let i = 0; i < BARRAS; i++) {
        const v = vivo ? datos[Math.min(datos.length - 1, Math.floor(Math.pow(i / BARRAS, 1.6) * datos.length * .8) + 1)] / 255 : 0;
        picos[i] = Math.max(v, picos[i] - .022);
        if (picos[i] > .01) queda = true;
        const bh = Math.max(2, v * (h - 6));
        g.fillStyle = gr; g.fillRect(i * paso, h - bh, bw, bh);
        g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(i * paso, h - 3 - picos[i] * (h - 6), bw, 2);
      }
      if (vivo || (queda && !quieto)) rafViz = requestAnimationFrame(cuadro);
    };
    rafViz = requestAnimationFrame(cuadro);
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

  function guardarEdicion(id, { titulo, artista, album, recordar }) {
    const p = pistaPorId(id);
    if (!p) return;
    const artAnterior = p.artista;
    p.titulo = String(titulo || "").trim() || p.titulo;
    p.artista = String(artista || "").trim() || "Artista desconocido";
    p.album = String(album || "").trim() || "Sin álbum";
    p.dudoso = Musica.esDesconocido(p.artista);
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
      turno++; soltarMedio(); /* antes seguía cargada: «play» tocaba la canción borrada */
      E.sonando = false;
      E.actualId = E.canciones[0] ? E.canciones[0].id : null;
    }
    if (E.editandoId === id) E.editandoId = null;
    await idbBorrar("archivos", id);
    await idbBorrar("archivos", "cov:" + id);
    const u = caratulas.get(id); if (u) URL.revokeObjectURL(u); caratulas.delete(id);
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
        ancho: 900,
        alto: 640,
        clase: "v-reproductor",
        alCerrar: () => {
          cancelAnimationFrame(rafViz);
          contVentana = null;
          if (medio && medio === videoEl) medio.pause(); /* la música sigue; un video sin ventana, no */
          E.miniCerrado = !(E.sonando && medio === audioEl);
          pintarMini();
        },
        contenido: cuerpo => {
          contVentana = cuerpo;
          montarUI(cuerpo);
          asegurarMedios();
          pintar();
          pintarMini();
          iniciarViz();
        }
      });
    });
  }

  /* el reproductor chico: al pie de la lista de chats mientras suena música con la ventana cerrada */
  function pintarMini() {
    const cont = $(".p-lista"), p = pistaPorId(E.actualId);
    let m = $("#miniRep");
    if (!cont || contVentana || E.miniCerrado || !p) { if (m) m.remove(); return; }
    if (!m || m.parentNode !== cont) {
      if (m) m.remove();
      m = nodo(`<div class="mini-rep" id="miniRep" role="region" aria-label="Reproductor chico"><i class="mr-prog"></i>
        <button type="button" class="mr-abrir" data-mr="abrir" title="Abrir el Reproductor de Aló!"><span class="mr-car">${glifo("g-musica", "")}</span><span class="mr-txt"><b></b><small></small></span></button>
        <button type="button" class="cromo chico" data-mr="prev" title="Anterior" aria-label="Anterior">${glifo("g-prev", "")}</button>
        <button type="button" class="cromo mr-play" data-mr="play" aria-label="Reproducir o pausar"></button>
        <button type="button" class="cromo chico" data-mr="sig" title="Siguiente" aria-label="Siguiente">${glifo("g-sig", "")}</button>
        <button type="button" class="mr-x" data-mr="cerrar" title="Parar la música" aria-label="Parar la música">×</button></div>`);
      m.addEventListener("click", e => {
        const b = e.target.closest("[data-mr]");
        if (!b) return;
        ({ abrir, prev: anterior, play: alternarPlay, sig: () => siguiente(false), cerrar: () => { if (medio) medio.pause(); E.miniCerrado = true; pintarMini(); } })[b.dataset.mr]();
      });
      cont.appendChild(m);
    }
    $("b", m).textContent = p.titulo;
    $("small", m).textContent = p.artista;
    $(".mr-play", m).innerHTML = glifo(E.sonando ? "g-pausa" : "g-play", "");
    if (m._id !== p.id) {
      m._id = p.id;
      const c = $(".mr-car", m); c.style.backgroundImage = ""; c.classList.remove("con");
      caratulaDe(p).then(u => { if (u && E.actualId === p.id) { c.style.backgroundImage = `url("${u}")`; c.classList.add("con"); } }).catch(() => {});
    }
  }

  function montarUI(cuerpo) {
    cuerpo.innerHTML = `<div class="rep-shell">
      <div class="rep-barra-top">
        <label class="btn-aero rep-subir">${glifo("g-mas", "")}<span>Agregar música / video</span><input type="file" id="repArchivos" multiple accept="audio/*,video/*" hidden></label>
        <button type="button" class="btn" id="repNuevaPl">${glifo("g-playlist", "")} Nueva playlist</button>
        <span class="rep-agregando" id="repAgregando" hidden></span>
        <label class="rep-busca"><span class="sr">Buscar en tu música</span><input type="search" id="repBuscar" placeholder="Buscar canción, artista o álbum…" value="${esc(E.busqueda)}">${glifo("g-buscar", "")}</label>
      </div>
      <div class="rep-cuerpo">
        <aside class="rep-nav" id="repNav" aria-label="Biblioteca y playlists"></aside>
        <div class="rep-centro">
          <div class="rep-hero" id="repHero"><div class="rep-wm-card">
            <div class="rep-caratula" id="repCaratula"><span class="rep-car-ico">${glifo("g-musica", "")}</span></div>
            <div class="rep-info">
              <div class="rep-wm-top"><span class="rep-wm-estado"></span><span class="rep-wm-pos"></span></div>
              <div class="rep-titulo"></div><div class="rep-artista"></div><div class="rep-meta-linea"></div>
              <canvas id="repViz" aria-hidden="true"></canvas>
            </div>
          </div><div class="rep-card-vacio" hidden>${glifo("g-musica", "ico")}<div><b>Tu biblioteca está vacía</b><small>Agrega o arrastra hasta aquí archivos MP3, M4A, FLAC, WAV o videos.</small></div></div></div>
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
            <input type="range" id="repVol" min="0" max="1" step="0.02" value="${E.volumen}" style="--v:${E.volumen * 100}%" aria-label="Volumen">
          </div>
        </div>
        <div class="rep-pie-nota">Tus archivos viven solo en este equipo (no se suben). Puedes cerrar esta ventana: la música sigue.</div>
      </div>
    </div>`;

    const q = s => $(s, cuerpo);
    q("#repArchivos").addEventListener("change", e => { agregarArchivos(e.target.files); e.target.value = ""; });
    q("#repBuscar").addEventListener("input", e => { E.busqueda = e.target.value; E.tope = TOPE; pintarLista(); });
    /* soltar archivos encima de la ventana */
    const shell = q(".rep-shell"); let dentro = 0;
    const conArchivos = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files");
    shell.addEventListener("dragenter", e => { if (conArchivos(e)) { e.preventDefault(); dentro++; shell.classList.add("soltar"); } });
    shell.addEventListener("dragover", e => { if (conArchivos(e)) e.preventDefault(); });
    shell.addEventListener("dragleave", () => { if (dentro && !--dentro) shell.classList.remove("soltar"); });
    shell.addEventListener("drop", e => { if (!conArchivos(e)) return; e.preventDefault(); dentro = 0; shell.classList.remove("soltar"); agregarArchivos(e.dataTransfer.files); });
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
      e.target.style.setProperty("--v", E.volumen * 100 + "%");
      if (audioEl) audioEl.volume = E.volumen;
      if (videoEl) videoEl.volume = E.volumen;
      guardarLuego();
    });
    q("#repBarra").addEventListener("input", e => {
      if (medio && isFinite(medio.duration) && medio.duration > 0) {
        medio.currentTime = (parseFloat(e.target.value) / 1000) * medio.duration;
        actualizarProgreso();
      }
    });
    q("#repNav").addEventListener("click", clicNav);
    q("#repLista").addEventListener("click", clicLista);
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
      <div class="a-tit">Música nueva</div>
      <button type="button" class="a-item" data-rv="disquera" aria-current="${cur("disquera")}">${glifo("g-estrella", "")}<span>La Disquera</span><b>gratis</b></button>
      <div class="a-tit">Con esta canción</div>
      <button type="button" class="a-item" data-rv="estudio" aria-current="${cur("estudio")}">${glifo("g-engranaje", "")}<span>Estudio</span></button>
      <button type="button" class="a-item" data-rv="letra" aria-current="${cur("letra")}">${glifo("g-mic", "")}<span>Letra</span></button>
      <button type="button" class="a-item rep-anual" data-anual>${glifo("g-estrella", "")}<span>Tu año en Aló!</span></button>
      <div class="a-tit">Mis playlists</div>
      ${E.playlists.length ? E.playlists.map(pl => `<button type="button" class="a-item" data-rv="pl:${esc(pl.id)}" aria-current="${cur("pl:" + pl.id)}">${glifo("g-playlist", "")}<span>${esc(pl.nombre)}</span><b>${pl.ids.length}</b></button>`).join("") :
        '<div class="rep-nav-vacio">Crea tu primera playlist arriba.</div>'}`;
  }

  /* la tarjeta se arma una vez y después solo cambian los textos: así un video no se corta al repintar */
  function pintarHero() {
    pintarMini();
    const hero = contVentana && $("#repHero", contVentana);
    if (!hero) return;
    const p = pistaPorId(E.actualId) || E.canciones[0];
    $(".rep-wm-card", hero).hidden = !p; $(".rep-card-vacio", hero).hidden = !!p;
    if (!p) return;
    const lista = E.cola.length ? colaViva() : pistasVisibles(), idx = lista.findIndex(c => c.id === p.id), esVideo = /^video\//i.test(p.tipo || "");
    $(".rep-titulo", hero).textContent = p.titulo;
    $(".rep-artista", hero).innerHTML = esc(p.artista) + (p.dudoso || Musica.esDesconocido(p.artista) ? ' <span class="rep-tag-alerta">⚠ Sin identificar</span>' : "");
    $(".rep-meta-linea", hero).innerHTML = `${esc(p.album || "Sin álbum")} · <b class="rep-reps-badge">▶ ${Number(p.reproducciones) || 0} ${Number(p.reproducciones) === 1 ? "reproducción" : "reproducciones"}</b>${p.muestra != null ? ' <span class="rep-tag-muestra">Muestra</span>' : ""}`;
    $(".rep-wm-pos", hero).textContent = idx >= 0 ? `${idx + 1} de ${lista.length}` : "";
    $(".rep-wm-estado", hero).textContent = E.sonando ? "Reproduciendo" : "En pausa";
    if (videoEl) videoEl.hidden = !esVideo;
    hero.classList.toggle("es-video", esVideo);
    const c = $("#repCaratula", hero);
    if (c._id === p.id) return;
    c._id = p.id;
    c.className = "rep-caratula " + (p.color || "f9");
    hero.style.removeProperty("--car");
    if (!esVideo) caratulaDe(p).then(u => { if (u && c._id === p.id) { hero.style.setProperty("--car", `url("${u}")`); c.classList.add("con-foto"); } }).catch(() => {});
  }

  function pintarEditor() {
    const caja = $("#repEditor", contVentana);
    if (!caja) return;
    if (!E.editandoId) { caja.hidden = true; caja.innerHTML = ""; return; }
    const p = pistaPorId(E.editandoId);
    if (!p) { E.editandoId = null; caja.hidden = true; return; }
    caja.hidden = false;
    caja.innerHTML = `<form class="rep-ed-form" id="repEdForm">
      <div class="rep-ed-tit">${glifo("g-lapiz", "ico")} <b>Propiedades de la pista</b> <small>Corrige el cantante o el título (las reproducciones se cuentan solas al escuchar)</small></div>
      <div class="rep-ed-grid">
        <label class="campo">Título<input type="text" id="edTitulo" value="${esc(p.titulo)}" maxlength="120" required></label>
        <label class="campo">Artista / Cantante<input type="text" id="edArtista" value="${esc(p.artista)}" maxlength="100" placeholder="Ej: Los Bunkers, Nekrodeinas…" required></label>
        <label class="campo" style="grid-column:1/-1">Álbum<input type="text" id="edAlbum" value="${esc(p.album || "")}" maxlength="100"></label>
      </div>
      <label class="rep-ed-rec"><input type="checkbox" id="edRecordar" checked> Recordar este cantante si vuelves a cargar archivos con nombre parecido</label>
      <div class="rep-ed-acc">
        <button type="submit" class="btn-aero" id="edGuardar">Guardar cambios</button>
        <button type="button" class="btn" id="edCancelar">Cancelar</button>
      </div>
    </form>`;
    $("#edCancelar", caja).addEventListener("click", () => { E.editandoId = null; pintarEditor(); });
    $("#repEdForm", caja).addEventListener("submit", e => {
      e.preventDefault();
      guardarEdicion(p.id, {
        titulo: $("#edTitulo", caja).value,
        artista: $("#edArtista", caja).value,
        album: $("#edAlbum", caja).value,
        recordar: $("#edRecordar", caja).checked
      });
    });
  }

  const TOPE = 200; /* con miles de canciones se pintan de a 200 (en un PC lento se nota) */
  function pintarLista() {
    const wrap = contVentana && $("#repLista", contVentana);
    if (!wrap) return;
    if (E.vista !== "disquera") Disquera.soltar();
    if (E.vista === "estudio" || E.vista === "letra") return Estudio.montar(wrap, E.vista);
    Estudio.soltar();
    if (E.vista === "disquera") return $(".dq", wrap) ? null : Disquera.montar(wrap);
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
    const todas = pistasVisibles(), lista = todas.slice(0, E.tope || TOPE), n = todas.length;
    const total = todas.reduce((s, c) => s + (c.dur || 0), 0), cuanto = total ? ` <small>${Musica.formatearTiempo(total)}</small>` : "";
    let cab = "";
    if (E.vista.startsWith("pl:")) {
      const pl = playlistPorId(E.vista.slice(3));
      if (pl) {
        cab = `<div class="rep-subcab"><span>${glifo("g-playlist", "ico")} <b>${esc(pl.nombre)}</b> (${n})${cuanto}</span>
          <span class="rep-subcab-acc"><button type="button" class="btn" data-pl-ren="${esc(pl.id)}">Renombrar</button>
          <button type="button" class="btn peligro" data-pl-del="${esc(pl.id)}">Eliminar playlist</button></span></div>`;
      }
    } else if (E.vista === "artistas" && E.artistaFiltro) {
      cab = `<div class="rep-subcab"><button type="button" class="btn" data-art-volver>← Todos los artistas</button><b>${esc(lista[0] ? lista[0].artista : "")}</b></div>`;
    } else if (E.vista === "dudosos") {
      cab = `<div class="rep-subcab"><b>Pistas sin identificar (${n})</b> <small>Toca el lápiz para poner el cantante real</small></div>`;
    } else {
      cab = `<div class="rep-subcab"><span><b>Todas las pistas (${n})</b>${cuanto}</span></div>`;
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
        <span class="rep-f-dur">${p.dur ? Musica.formatearTiempo(p.dur) : ""}</span>
        <span class="rep-f-reps" title="Reproducciones">▶ ${Number(p.reproducciones) || 0}</span>
        <div class="rep-f-acc">
          <button type="button" class="cromo chico" data-ed="${esc(p.id)}" title="Editar título y artista">${glifo("g-lapiz", "")}</button>
          ${enPl ? `<button type="button" class="cromo chico" data-quitar-pl="${esc(p.id)}" title="Quitar de esta playlist">${glifo("g-x", "")}</button>` :
            `<button type="button" class="cromo chico" data-mas-pl="${esc(p.id)}" title="Agregar a una playlist">${glifo("g-playlist", "")}</button>`}
          <button type="button" class="cromo chico" data-del="${esc(p.id)}" title="Eliminar de la biblioteca">${glifo("g-borrar", "")}</button>
        </div>
      </div>`;
    }).join("")}</div>${n > lista.length ? `<button type="button" class="btn rep-mas" data-rep-mas>Ver ${Math.min(TOPE, n - lista.length)} más (quedan ${n - lista.length})</button>` : ""}` : `<div class="vacio-lista">${enPl ? "Esta playlist no tiene canciones todavía. Agrégalas desde «Todas las pistas» con el botón de playlist." : "No hay canciones que coincidan."}</div>`);
  }

  function clicNav(e) {
    if (e.target.closest("[data-anual]")) return Anual.abrir();
    const b = e.target.closest("[data-rv]");
    if (!b) return;
    E.vista = b.dataset.rv;
    E.artistaFiltro = "";
    E.tope = TOPE;
    pintarNav();
    pintarHero();
    pintarLista();
  }

  function clicLista(e) {
    const bArt = e.target.closest("[data-art]");
    if (bArt) { E.artistaFiltro = bArt.dataset.art; return pintarLista(); }
    if (e.target.closest("[data-rep-mas]")) { E.tope = (E.tope || TOPE) + TOPE; return pintarLista(); }
    if (e.target.closest("[data-art-volver]")) { E.artistaFiltro = ""; return pintarLista(); }
    const bRen = e.target.closest("[data-pl-ren]");
    if (bRen) { const pl = playlistPorId(bRen.dataset.plRen); if (pl) mostrarFormPlaylist(pl); return; }
    const bDelPl = e.target.closest("[data-pl-del]");
    if (bDelPl) {
      const pl = playlistPorId(bDelPl.dataset.plDel);
      if (pl && pl.ids.length && !confirm("¿Eliminar la playlist «" + pl.nombre + "»? Las canciones quedan en tu biblioteca.")) return;
      E.playlists = E.playlists.filter(p => p.id !== bDelPl.dataset.plDel);
      E.vista = "todas";
      guardarEstado();
      return pintar();
    }
    const bEd = e.target.closest("[data-ed]");
    if (bEd) { E.editandoId = bEd.dataset.ed; return pintarEditor(); }
    const bDel = e.target.closest("[data-del]");
    if (bDel) {
      const p = pistaPorId(bDel.dataset.del);
      if (p && p.muestra == null && !confirm("¿Sacar «" + p.titulo + "» de tu biblioteca? (El archivo original de tu equipo no se toca.)")) return;
      return borrarPista(bDel.dataset.del);
    }
    const bQPl = e.target.closest("[data-quitar-pl]");
    if (bQPl && E.vista.startsWith("pl:")) return quitarDePlaylist(bQPl.dataset.quitarPl, E.vista.slice(3));
    const bMPl = e.target.closest("[data-mas-pl]");
    if (bMPl) return abrirMenuPlaylist(bMPl, bMPl.dataset.masPl);
    const bTocar = e.target.closest("[data-tocar]");
    if (bTocar) {
      ponerCola();
      if (bTocar.dataset.tocar === E.actualId && medio) alternarPlay();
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
    docActivo().body.appendChild(pop);
    const r = ancla.getBoundingClientRect();
    pop.style.left = Math.max(6, Math.min(r.left - 120, docActivo().defaultView.innerWidth - pop.offsetWidth - 8)) + "px";
    pop.style.top = Math.min(r.bottom + 4, docActivo().defaultView.innerHeight - pop.offsetHeight - 8) + "px";
    const cerrar = ev => { if (!ev.target.closest(".rep-pop")) { pop.remove(); document.removeEventListener("click", cerrar, true); } };
    setTimeout(() => docDe(pop).addEventListener("click", cerrar, true), 0);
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
    if (typeof App !== "undefined" && App.escuchando) App.escuchando();
    pintarMini();
    if (!contVentana) return;
    const b = $("#repPlay", contVentana), est = $(".rep-wm-estado", contVentana);
    if (b) b.innerHTML = glifo(E.sonando ? "g-pausa" : "g-play", "");
    if (est) est.textContent = E.sonando ? "Reproduciendo" : "En pausa";
    marcarFila();
  }
  /* cambia solo la fila que suena (antes se rehacía la lista entera con cada pausa) */
  function marcarFila() {
    if (!contVentana) return;
    $$("#repLista .rep-fila", contVentana).forEach((f, i) => {
      const act = f.dataset.pista === E.actualId, b = $(".rep-fila-play", f);
      f.classList.toggle("activa", act);
      const t = act && E.sonando ? "❚❚" : String(i + 1);
      if (b && b.textContent !== t) b.textContent = t;
    });
  }

  function actualizarProgreso() {
    const cur = medio && isFinite(medio.currentTime) ? medio.currentTime : 0;
    const p = pistaPorId(E.actualId);
    const tot = (medio && isFinite(medio.duration) && medio.duration > 0) ? medio.duration : (p && p.dur) || 0;
    if (!contVentana) { const i = $("#miniRep .mr-prog"); if (i) i.style.transform = "scaleX(" + (tot > 0 ? cur / tot : 0) + ")"; return; }
    const ta = $("#repTAhora", contVentana), tt = $("#repTTotal", contVentana), br = $("#repBarra", contVentana);
    if (ta) ta.textContent = Musica.formatearTiempo(cur);
    if (tt) tt.textContent = Musica.formatearTiempo(tot);
    if (br) { br.value = tot > 0 ? Math.round((cur / tot) * 1000) : 0; br.style.setProperty("--v", (tot > 0 ? cur * 100 / tot : 0) + "%"); }
  }

  /* lo que el Estudio (js/estudio.js) y «Tu año en Aló!» (js/anual.js) necesitan de aquí */
  const archivoDe = async id => { const p = pistaPorId(id); return p ? (p.muestra != null ? generarWavDemo(p.muestra) : idbLeer("archivos", id)) : null; };
  Estudio.usar({ sonido: () => { prepararAnalizador(audioEl, true); return { ctx: actx, fuente: fuenteAudio, anal }; }, medio: () => (medio === audioEl ? medio : null), pista: () => pistaPorId(E.actualId) || E.canciones[0], avisar, guardar: guardarEstado, archivo: archivoDe, agregar: l => agregarArchivos(l), vista: () => (contVentana ? E.vista : "") });
  /* una canción que llega de la Disquera o de un chat, con sus datos ya sabidos */
  async function agregarUna(f, d = {}, foto = null) { await cargarEstado(); const antes = new Set(E.canciones.map(c => c.id)); await agregarArchivos([f]); const c = E.canciones.find(x => !antes.has(x.id)); if (c) { ["titulo", "artista", "album"].forEach(k => { if (d[k]) c[k] = d[k]; }); c.dudoso = Musica.esDesconocido(c.artista); if (foto) { await idbGuardar("archivos", "cov:" + c.id, foto); caratulas.delete(c.id); } guardarEstado(); if (E.vista !== "disquera") pintar(); } return !!c; }
  Disquera.usar({ avisar, volumen: () => E.volumen, agregar: agregarUna, tengo: (n, p) => E.canciones.some(c => c.archivo === n && (!p || c.peso === p)) });
  const datos = () => cargarEstado().then(() => ({ reproducciones: E.reproducciones, canciones: Object.fromEntries(E.canciones.map(c => [c.id, c])) }));
  const hacerPlaylist = (nombre, ids) => { const ya = E.playlists.find(p => p.nombre === nombre); if (ya) { ya.ids = ids; guardarEstado(); } else { const pl = crearPlaylist(nombre); if (pl) { pl.ids = ids; guardarEstado(); } } pintar(); };

  const verDisquera = () => { E.vista = "disquera"; abrir(); if (contVentana) pintar(); };
  return { verDisquera, agregarUna, sonando: () => { const p = E.sonando && pistaPorId(E.actualId); return p ? { titulo: p.titulo, artista: Musica.esDesconocido(p.artista) ? "" : p.artista } : null; }, abrir, callar, pintarMini, archivoDe, caratulaDe: id => { const p = pistaPorId(id); return p ? caratulaDe(p) : Promise.resolve(""); }, datos, hacerPlaylist, _E: E, _probar: { agregarArchivos, reproducir, siguiente, medio: () => medio } };
})();
