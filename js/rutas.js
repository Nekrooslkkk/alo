/* ALÓ! · rutas.js — el Mapa de Aló! (0.9, pedido de Vicente): cómo llegar en micro, Metro, tren, auto, bici o a pie por toda la Región
   Metropolitana, y lo que otros mapas no traen: juntarse a la mitad, hasta dónde llego, paseos al azar,
   tus colectivos y las calles que TÚ sabes que están cerradas.
   Todo se calcula en tu equipo (js/mapa/hilo.js, en un hilo aparte): a ningún servidor le llega para dónde vas. Los datos se bajan una
   vez y quedan guardados. Mapa: © OpenStreetMap (ODbL) · dibujo: MapLibre y Protomaps · micros: GTFS de la Red (DTPM). */
"use strict";
const Rutas = (() => {
  const BASE = window.ALO_MAPA || (/(^|\.)github\.io$/.test(location.hostname) ? new URL("mapa/", location.href).href : "https://nekrooslkkk.github.io/alo/mapa/");
  const REGION = [-71.72, -34.30, -69.76, -32.92], CENTRO = [-70.6506, -33.4372];
  const cubre = l => l && l.lon > REGION[0] && l.lon < REGION[2] && l.lat > REGION[1] && l.lat < REGION[3];

  /* ---------- hablar con el hilo ---------- */
  let hilo = null, turno = 0, alCargar = () => {};
  const esperan = new Map();
  function pedir(que, d) {
    if (!hilo) {
      hilo = new Worker("js/mapa/hilo.js?v=" + VERSION);
      hilo.onmessage = ({ data }) => { if (data.carga) return alCargar(data.carga); const e = esperan.get(data.n); if (!e) return; esperan.delete(data.n); if (data.error) e[1](new Error(data.error)); else e[0](data.r); };
      hilo.onerror = ev => { esperan.forEach(e => e[1](new Error(ev.message || "el mapa no pudo partir"))); esperan.clear(); hilo = null; };
    }
    return new Promise((si, no) => { esperan.set(++turno, [si, no]); hilo.postMessage({ n: turno, que, d }); });
  }

  /* ---------- dibujos: los cuatro modos y las flechas ---------- */
  const brillo = '<defs><linearGradient id="rtg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".49" stop-color="#e2e8ef"/><stop offset=".5" stop-color="#b9c4cf"/><stop offset="1" stop-color="#eef3f7"/></linearGradient></defs>';
  const MODOS = {
    micro: ["Micro y Metro", '<path d="M6 3h20c2 0 3 1 3 3v19H3V6c0-2 1-3 3-3z"/><path d="M6 8h20v8H6z" class="v"/><circle cx="9" cy="21" r="2" class="l"/><circle cx="23" cy="21" r="2" class="l"/><path d="M5 25h5v4H5zM22 25h5v4h-5z"/><path d="M11 5h10" class="r"/>'],
    auto: ["Auto", '<path d="M7 8c.6-2 1.700-3 4-3h10c2.300 0 3.400 1 4 3l2.200 6.500c1.500.6 2.300 1.700 2.300 3.500v7H2.500v-7c0-1.800.8-2.900 2.300-3.500z"/><path d="M9 9h14l1.700 5H7.300z" class="v"/><circle cx="7.500" cy="19.500" r="2.100" class="l"/><circle cx="24.500" cy="19.500" r="2.100" class="l"/><path d="M4 25h5v4H4zM23 25h5v4h-5z"/>'],
    bici: ["Bici", '<path d="M7.500 14.500a6 6 0 1 0 .01 0zM24.500 14.500a6 6 0 1 0 .01 0z" class="r"/><path d="M7.500 20.500 12 10h8l4.500 10.500M12 10l4.500 10.500H7.500M16.500 20.500 21 10M10 8h5M20 10l-1-4h4" class="r"/>'],
    pie: ["A pie", '<circle cx="17.500" cy="4.800" r="2.900"/><path d="M13 10c2-1.600 5-1.600 6.200.4l1.800 3.300 4 1.600-.9 2.300-5.200-2-1-1.700-.9 4.600 3.900 3.700 1.700 7.200-3 .7-1.500-6.200-4.600-4L11 28.800l-2.900-1 2.700-7.500 1.200-6.200-2 1.500-.8 3.800-2.500-.5 1-5z"/>'],
  };
  const ESTRELLA = '<path d="m16 2 4.300 9.200 10 1.200-7.400 6.900 2 9.900L16 24.300 7.100 29.200l2-9.900L1.700 12.400l10-1.200z"/>';
  const icoModo = m => m === "mejor" ? `<svg class="rt-modo-ico" viewBox="0 0 32 32" aria-hidden="true">${brillo}${ESTRELLA}</svg>` : `<svg class="rt-modo-ico" viewBox="0 0 32 32" aria-hidden="true">${brillo}${MODOS[m][1]}</svg>`;
  const FLECHA = { der: "M9 28V14c0-2 1-3 3-3h8V5l9 8.500L20 22v-6h-6v12z", "der-suave": "M13 28V17l6.500-6.500L15 6h13v13l-4.600-4.600L18 19.800V28z", seguir: "M13 28V13H7l9-10 9 10h-6v15z", u: "M7 28V13c0-5 3-8 7.500-8S22 8 22 13v5h5l-7.500 9L12 18h5v-5c0-2-1-3-2.500-3S12 11 12 13v15z", rotonda: "M16 4a9 9 0 1 1-7.800 13.500l3.700-2.200A4.700 4.700 0 1 0 16 8.300V12l-7-6 7-6zM14 25h4v7h-4z", llegar: "M16 2c5.500 0 9.500 4 9.500 9.500C25.500 19 16 30 16 30S6.500 19 6.500 11.500C6.500 6 10.500 2 16 2zm0 5.500a4 4 0 1 0 0 8 4 4 0 0 0 0-8z" };
  FLECHA.salir = FLECHA.entrar = FLECHA.seguir; FLECHA["salida-der"] = FLECHA["der-suave"];
  const flecha = q => { const iz = /izq/.test(q), k = q.replace("izq", "der"); return `<svg class="rt-fl${iz ? " iz" : ""}" viewBox="0 0 32 32" aria-hidden="true"><path d="${FLECHA[k] || FLECHA.seguir}"/></svg>`; };
  const largo = m => (m < 20 ? "unos pasos" : m < 1000 ? Math.round(m / 10) * 10 + " m" : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace(".", ",") + " km");
  const dura = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : ""); };
  const reloj = s => { const m = Math.floor(s / 60) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
  const plata = n => "$" + Math.round(n).toLocaleString("es-CL");
  const en = c => (c ? " en " + c : "");
  function decir(p) { /* la indicación, como la diría un copiloto */
    return ({ salir: "Parte por " + (p.calle || "esta calle"), seguir: "Sigue por " + (p.calle || "la misma"), der: "Dobla a la derecha" + en(p.calle), izq: "Dobla a la izquierda" + en(p.calle), "der-suave": "Ve por la derecha" + en(p.calle), "izq-suave": "Ve por la izquierda" + en(p.calle), u: "Da la vuelta en U" + en(p.calle), "salida-der": "Toma la salida de la derecha" + (p.calle ? " hacia " + p.calle : ""), "salida-izq": "Toma la salida de la izquierda" + (p.calle ? " hacia " + p.calle : ""), entrar: "Entra a " + (p.calle || "la autopista"), rotonda: "En la rotonda, toma la " + (["1.ª", "2.ª", "3.ª", "4.ª", "5.ª"][Math.max(0, (p.salida || 1) - 1)] || "última") + " salida" + (p.calle ? ", " + p.calle : ""), llegar: "Llegaste" })[p.que] || p.que;
  }

  /* ---------- lo tuyo (se queda en este equipo) ---------- */
  const mio = { get: (k, d) => Almacen.leer("rutas." + k, d), set: (k, v) => Almacen.escribir("rutas." + k, v) };
  const recordar = l => { if (!l.nom || l.tipo === "yo" || l.tipo === "mio") return; const c = l => ({ nom: l.nom, sub: l.sub || "", lat: l.lat, lon: l.lon }); mio.set("ultimos", [c(l)].concat(mio.get("ultimos", []).filter(x => x.nom !== l.nom)).slice(0, 6)); };

  const E = { mapa: null, listo: false, vista: "inicio", A: null, B: null, modo: mio.get("como", "mejor"), paradas: [], hora: null, res: {}, op: 0, abierta: -1, yo: null, viaje: null, juntar: [], turno: 0, pila: [] };
  let caja = null;
  const $r = s => $(s, caja);

  /* ---------- la ventana ---------- */
  function abrir(o = {}) {
    if (o.a) { E.B = Object.assign({ nom: "El lugar" }, o.a); E.A = null; E.paradas = []; E.vista = "rutas"; }
    if (caja && caja.isConnected) { /* isConnected y no document.contains(): en Windows vive en otra ventana */ Ventanas.enfocar("rutas"); if (o.a) { mostrar(); buscarRutas(); } return; }
    Ventanas.abrir({ id: "rutas", titulo: "Mapa de Aló!", icono: glifo("g-lugar", ""), ancho: Math.min(1180, innerWidth - 40), alto: Math.min(780, innerHeight - 40), clase: "v-rutas", contenido: c => {
      hoja("css/rutas.css"); Afuera.vestir(docDe(c), "css/rutas.css?v=" + VERSION); caja = c; c.classList.add("rt"); Fondo.ceder("mapa", true);
      const carga = Cargas.crear({ de: "nube", a: esMovil() ? "celu" : "pc", vuelan: ["alo"], titulo: "Trayendo el mapa de la Región Metropolitana", nota: "Es una sola vez: después abre al tiro y funciona sin internet." });
      const tapa = nodo('<div class="rt-carga"></div>'); tapa.appendChild(carga.el); c.appendChild(tapa);
      alCargar = x => carga.poner({ hecho: Math.min(x.hecho, x.total), total: x.total, unidad: "bytes" });
      partir(c, o).then(() => { tapa.remove(); alCargar = () => {}; }).catch(e => { carga.falla("No se pudo traer el mapa"); carga.poner({ nota: navigator.onLine === false ? "Parece que no hay internet. La primera vez se necesita; después no." : e.message }); if (typeof console !== "undefined") console.warn("mapa:", e); tapa.appendChild(nodo('<button type="button" class="btn-aero">Probar de nuevo</button>')).onclick = () => { Ventanas.cerrar("rutas"); setTimeout(() => abrir(o), 60); }; });
    }, alCerrar: () => { Fondo.ceder("mapa", false); parar(); clearTimeout(vivoT); vivoDe = null; fuiste = null; miraste = null; vivoEst = ""; if (E.vivo) E.vivo.parar(); if (E.brujulaTel) { E.brujulaTel(); E.brujulaTel = null; } if (E.mapa) E.mapa.remove(); E.mapa = null; E.listo = false; caja = null; if (E.ojo) navigator.geolocation.clearWatch(E.ojo); E.ojo = 0; } });
  }
  const guion = src => new Promise((si, no) => { if ($$("script").some(s => s.dataset.rt === src)) return si(); const s = document.createElement("script"); s.dataset.rt = src; s.src = src + "?v=" + VERSION; s.onload = si; s.onerror = () => { s.remove(); no(new Error("no se pudo abrir " + src)); }; document.head.appendChild(s); });
  const hoja = href => { if (!$(`link[data-rt="${href}"]`)) { const l = document.createElement("link"); l.rel = "stylesheet"; l.dataset.rt = href; l.href = href + "?v=" + VERSION; document.head.appendChild(l); } };
  let glifos = null, trozos = null;
  async function partir(c, o) {
    hoja("js/mapa/lib/maplibre-gl.css");
    await Promise.all(["js/mapa/lib/maplibre-gl.js", "js/mapa/lib/pmtiles.js", "js/mapa/lib/basemaps.js", "js/mapa/guardado.js", "js/mapa/feriados.js"].map(guion)); await Promise.all(["js/mapa/estilo.js", "js/mapa/iconos.js", "js/mapa/vivo.js", "js/mapa/copiloto.js", "js/mapa/juicio.js", "js/mapa/observatorio.js", "js/mapa/micro3d.js"].map(guion));
    const cerebro = pedir("empezar", { base: BASE, cole: mio.get("colectivos", []), cerradas: mio.get("cerradas", []), corregidos: mio.get("corregidos", {}) });
    if (!glifos) {
      glifos = await Guardado.traerJson(BASE + "glifos.json.gz");
      trozos = Guardado.trozos(BASE + "santiago.pmtiles");
      const pm = new pmtiles.PMTiles({ getKey: () => "santiago", getBytes: async (d, l, s) => ({ data: await trozos.pedir(d, l, s) }) }), pr = new pmtiles.Protocol();
      pr.add(pm); maplibregl.addProtocol("pmtiles", pr.tile); maplibregl.addProtocol("glifo", EstiloMapa.protocoloGlifos(glifos));
    }
    if (!c.isConnected) return;
    const doc = docDe(c); Afuera.prestarRaton(doc);
    await Promise.all(["css/rutas.css", "js/mapa/lib/maplibre-gl.css"].map(h => Afuera.vestir(doc, h + "?v=" + VERSION)));
    c.insertAdjacentHTML("afterbegin", `<div class="rt-mapa"></div>
      <div class="rt-guia" hidden></div>
      <button type="button" class="rt-chipvivo" hidden></button><section class="rt-arriba" aria-label="La micro en que vas" hidden></section>
      <section class="rt-panel" aria-label="Buscar y rutas"><form class="rt-buscar" role="search"><button type="button" class="rt-volver" aria-label="Volver un paso" title="Volver un paso" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="3.200"/></svg></button><span class="rt-lupa">${glifo("g-buscar", "")}</span><input type="search" enterkeyhint="search" autocomplete="off" placeholder="¿A dónde vamos?" aria-label="Buscar un lugar, una dirección, un cruce o una micro"><button type="button" class="rt-atras" aria-label="Cerrar" title="Cerrar" hidden>${glifo("g-x", "")}</button></form><div class="rt-cuerpo" aria-live="polite"></div></section>
      <button type="button" class="rt-centrar btn-aero" hidden>Volver a mi camino</button>
      <div class="rt-mandos"><button type="button" data-z="norte" class="rt-norte" aria-label="Norte arriba" title="Norte arriba" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 4.500 10h-9z" fill="#d8202e"/><path d="m12 22 4.500-10h-9z" fill="currentColor"/></svg></button><button type="button" data-z="1" aria-label="Acercar" title="Acercar">+</button><button type="button" data-z="-1" aria-label="Alejar" title="Alejar">−</button><button type="button" data-z="yo" class="rt-yo" aria-label="Dónde estoy" title="Dónde estoy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="currentColor" stroke-width="2.200"/><circle cx="12" cy="12" r="6.200" fill="none" stroke="currentColor" stroke-width="2.200"/><circle cx="12" cy="12" r="2.600" fill="currentColor"/></svg></button></div>`);
    const est = tema(), ult = mio.get("vista", null);
    E.mapa = new maplibregl.Map({ container: $r(".rt-mapa"), style: est, center: ult ? ult.c : CENTRO, zoom: ult ? ult.z : 11.5, minZoom: 7, maxZoom: 19, maxBounds: [[-73.2, -35.3], [-68.4, -31.9]], attributionControl: false, fadeDuration: 0, trackResize: false, validateStyle: false, crossSourceCollisions: false, renderWorldCopies: false, maxTileCacheZoomLevels: 7, pixelRatio: Math.min(vistaDe(c).devicePixelRatio || 1, document.documentElement.classList.contains("liviano") ? 1 : 2), localIdeographFontFamily: "sans-serif" });
    E.mapa.scrollZoom.setWheelZoomRate(1 / 300);
    E.mapa.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    E.mapa.on("styleimagemissing", ev => { if (!E.mapa.hasImage(ev.id)) E.mapa.addImage(ev.id, { width: 1, height: 1, data: new Uint8Array(4) }); });
    E.mapa.on("moveend", () => { const p = E.mapa.getCenter(); mio.set("vista", { c: [p.lng, p.lat], z: E.mapa.getZoom() }); verNumeros(); verLugares(); if (!E.viaje) verMicros(); });
    E.mapa.on("movestart", ev => { if (!ev.alAbrir) E.tocado = true; });
    $r(".rt-chipvivo").onclick = tocarChip;
    /* apenas tú mueves el mapa, deja de seguirte: nunca te quita la cámara de las manos */
    ["dragstart", "rotatestart", "pitchstart", "zoomstart", "wheel"].forEach(q => E.mapa.on(q, ev => { if (ev.originalEvent && E.sigo) { E.sigo = false; if (E.viaje) $r(".rt-centrar").hidden = false; } }));
    const brujula = () => { const b = $r(".rt-norte"); if (!b || !E.mapa) return; const g = E.mapa.getBearing(), q = E.mapa.getPitch(); b.hidden = !E.viaje && Math.abs(g) < 1 && q < 1; b.firstChild.style.transform = `rotate(${-g}deg)`; };
    E.mapa.on("rotate", brujula); E.mapa.on("pitch", brujula); E.brujula = brujula;
    E.vivo = MicrosVivo.crear({ pedir, mapa: () => E.mapa, nodo, alTocar: verMicro, guardado: { leer: () => mio.get("demora", []), escribir: l => mio.set("demora", l) }, cuaderno: Cuadernos.cuaderno }); if (!apagadas()) E.vivo.calentar();
    E.mapa.on("click", clicMapa);
    eventos(c);
    await Promise.all([cerebro.then(x => { E.info = x; }), new Promise(ok => E.mapa.once("load", ok))]);
    const d = await pedir("dibujo"); E.dibujo = d; capas(); E.listo = true; verLugares();
    { const i = $r("input"); if (i.value.trim().length > 1 && !o.a && !o.lugar) i.dispatchEvent(new Event("input")); /* ya estabas escribiendo mientras cargaba */ else mostrar(); } if (o.a) buscarRutas(); if (o.lugar) verLugar(o.lugar);
    pedir("ruedas").then(() => guardarTodo()).catch(() => {});
    E.tocado = false; permiso().then(si => { if (si && caja) seguirme(false, !o.a && !o.lugar); });
  }
  const oscuro = () => document.documentElement.dataset.tema !== "claro";
  function tema() { const e = EstiloMapa.estiloMapa(oscuro() ? "noche" : "dia", new URL("js/mapa/lib/", location.href).href); delete e.sources.protomaps.attribution; e.sources.protomaps.attribution = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · Protomaps · Red (DTPM)'; return e; }
  /* algo terminó por detrás: el inicio se pinta de nuevo solo si de verdad es lo que se ve. Antes borraba lo que estabas buscando (0.9.11) */
  const refrescar = () => { if (caja && E.vista === "inicio" && !$r("input").value.trim() && $r(".rt-cuerpo .rt-chips")) mostrar(); };
  /* con calma y solo si no te gasta el plan de datos: el dibujo completo, para que abra sin internet */
  async function guardarTodo() {
    const red = navigator.connection || {};
    if (!trozos || trozos.guardado() || red.saveData || red.type === "cellular" || mio.get("sinGuardar", false)) return;
    await new Promise(ok => setTimeout(ok, 2500)); /* mientras no esté guardado, cada pedazo del mapa se pide por internet: por eso se sentía lento */
    try { await pedir("todosLosNumeros").catch(() => {}); await Guardado.traer(BASE + "santiago.pmtiles"); await trozos.mirar(); refrescar(); } catch (e) { /* se intenta la próxima vez */ }
  }

  /* ---------- las capas propias ---------- */
  const VACIO = { type: "FeatureCollection", features: [] };
  function capas() {
    const m = E.mapa, f = (id, data) => { if (!m.getSource(id)) m.addSource(id, { type: "geojson", data }); }, borde = oscuro() ? "#05080c" : "#ffffff";
    f("metro", E.dibujo.metro); f("paraderos", E.dibujo.paraderos); f("otras", VACIO); f("ruta", VACIO); f("puntos", VACIO); f("cerradas", cerradasGeo()); f("numeros", VACIO); f("textos", VACIO); f("hallazgos", VACIO);
    const l = x => { if (!m.getLayer(x.id)) m.addLayer(x); }, redonda = { "line-cap": "round", "line-join": "round" };
    l({ id: "metro", type: "line", source: "metro", layout: redonda, paint: { "line-color": ["get", "c"], "line-width": ["interpolate", ["linear"], ["zoom"], 9, 1.5, 13, 4, 17, 7], "line-opacity": .75 } });
    l({ id: "otras", type: "line", source: "otras", layout: redonda, paint: { "line-color": oscuro() ? "#8b97a5" : "#7d8a98", "line-width": 6, "line-opacity": .7 } });
    l({ id: "ruta-b", type: "line", source: "ruta", filter: ["!=", ["get", "p"], 1], layout: redonda, paint: { "line-color": borde, "line-width": 11 } });
    l({ id: "ruta", type: "line", source: "ruta", filter: ["!=", ["get", "p"], 1], layout: redonda, paint: { "line-color": ["get", "c"], "line-width": 7 } });
    l({ id: "ruta-pb", type: "line", source: "ruta", filter: ["==", ["get", "p"], 1], layout: { "line-cap": "round" }, paint: { "line-color": borde, "line-width": 11.5, "line-dasharray": [.1, .89], "line-opacity": .9 } });
    l({ id: "ruta-p", type: "line", source: "ruta", filter: ["==", ["get", "p"], 1], layout: { "line-cap": "round" }, paint: { "line-color": oscuro() ? "#4db5ff" : "#1a73e8", "line-width": 7.5, "line-dasharray": [.1, 1.36] } });
    l({ id: "puntos", type: "circle", source: "puntos", paint: { "circle-radius": 5, "circle-color": "#fff", "circle-stroke-color": ["get", "c"], "circle-stroke-width": 3 } });
    l({ id: "textos", type: "symbol", source: "textos", layout: { "text-field": ["get", "t"], "text-font": ["Noto Sans Medium"], "text-size": 13, "text-offset": [0, -1.2], "text-padding": 4, "text-allow-overlap": false }, paint: { "text-color": ["get", "c"], "text-halo-color": oscuro() ? "#05080c" : "#fff", "text-halo-width": 2.2 } });
    l({ id: "hallazgos", type: "circle", source: "hallazgos", paint: { "circle-radius": 12, "circle-color": "#d8202e", "circle-stroke-color": "#fff", "circle-stroke-width": 2.5 } });
    l({ id: "hallazgos-n", type: "symbol", source: "hallazgos", layout: { "text-field": ["get", "n"], "text-font": ["Noto Sans Medium"], "text-size": 13, "text-allow-overlap": true }, paint: { "text-color": "#fff" } });
    l({ id: "cerradas", type: "circle", source: "cerradas", paint: { "circle-radius": 8, "circle-color": "#d8202e", "circle-stroke-color": "#fff", "circle-stroke-width": 2.5 } });
    l({ id: "paraderos", type: "circle", source: "paraderos", minzoom: 14.3, filter: ["==", ["get", "t"], 0], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 14.3, 2.5, 18, 7], "circle-color": "#1d74d6", "circle-stroke-color": "#fff", "circle-stroke-width": 1.5 } });
    l({ id: "estaciones", type: "circle", source: "paraderos", minzoom: 10.5, filter: ["!=", ["get", "t"], 0], paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 10.5, 2.5, 15, 7], "circle-color": "#fff", "circle-stroke-color": "#c8102e", "circle-stroke-width": 2.5 } });
    l({ id: "numeros", type: "symbol", source: "numeros", minzoom: 16.5, layout: { "text-field": ["get", "n"], "text-font": ["Noto Sans Regular"], "text-size": ["interpolate", ["linear"], ["zoom"], 16.5, 9.5, 19, 13], "text-padding": 1 }, paint: { "text-color": oscuro() ? "#a9c3dc" : "#5a6673", "text-halo-color": oscuro() ? "#0b1520" : "#fff", "text-halo-width": 1.3 } });
    l({ id: "est-nom", type: "symbol", source: "paraderos", minzoom: 13, filter: ["!=", ["get", "t"], 0], layout: { "text-field": ["get", "n"], "text-font": ["Noto Sans Medium"], "text-size": 12, "text-offset": [0, 1.1], "text-anchor": "top" }, paint: { "text-color": oscuro() ? "#ffd8dc" : "#8c0b1f", "text-halo-color": oscuro() ? "#0b1520" : "#fff", "text-halo-width": 1.6 } });
    LugaresMapa.capa(m, oscuro());
  }
  /* 0.9.9 · los lugares de lo que estás mirando, los más importantes primero */
  let lugT = 0;
  function verLugares() {
    clearTimeout(lugT); lugT = setTimeout(async () => {
      if (!E.mapa || !E.listo || !E.mapa.getSource("lugares")) return; const z = E.mapa.getZoom(); if (z < 12.5) return;
      const b = E.mapa.getBounds(), f = await pedir("lugaresEn", { o: b.getWest(), e: b.getEast(), s: b.getSouth(), n: b.getNorth(), z: E.viaje ? Math.min(z, 13.9) : z }).catch(() => null); if (f) poner("lugares", f); /* andando, solo los que sirven para ubicarse */
    }, 90);
  }
  /* de cerca se ven los números de las casas: así se comprueba a ojo que la dirección está bien */
  let numT = 0;
  function verNumeros() {
    clearTimeout(numT); numT = setTimeout(async () => {
      if (!E.mapa || !E.listo) return;
      if (E.mapa.getZoom() < 16.6) { if (E.conNumeros) { poner("numeros", []); E.conNumeros = false; } return; }
      const b = E.mapa.getBounds(), l = await pedir("numerosEn", { o: b.getWest(), e: b.getEast(), s: b.getSouth(), n: b.getNorth() }).catch(() => []);
      E.conNumeros = true; poner("numeros", l.map(x => ({ type: "Feature", properties: { n: x[0] }, geometry: { type: "Point", coordinates: [x[1], x[2]] } })));
    }, 220);
  }
  const cerradasGeo = () => ({ type: "FeatureCollection", features: mio.get("cerradas", []).map((c, i) => ({ type: "Feature", properties: { i }, geometry: { type: "Point", coordinates: [c.lon, c.lat] } })) });
  const poner = (id, f) => { const s = E.mapa && E.mapa.getSource(id); if (s) s.setData({ type: "FeatureCollection", features: f }); };
  const linea = (c, p) => ({ type: "Feature", properties: p || {}, geometry: { type: "LineString", coordinates: c } });
  const marcas = {};
  /* la partida, las paradas y el destino: quedan quietas mientras no cambien (si no, se te soltaban de la mano) y se arrastran */
  function marcaViva(k, l, alSoltar, texto) {
    const m = marcas[k]; if (m && m._l === l) return;
    const n = marca(k, l, k[0]); if (!n) return; n._l = l; n.setDraggable(true); const e = n.getElement(); e.classList.add("arrastra"); e.title = "Arrástrala para cambiarla"; if (texto) $("i", e).textContent = texto;
    n.on("dragstart", quitarGlobo);
    n.on("dragend", async () => { const p = n.getLngLat(); alSoltar(await queHayEn({ lat: p.lat, lon: p.lng })); E.vista = "rutas"; buscarRutas(true); });
  }
  function marca(k, l, clase) { if (marcas[k]) { marcas[k].remove(); delete marcas[k]; } if (l && E.mapa) marcas[k] = new maplibregl.Marker({ element: nodo(`<span class="rt-marca ${clase || k}"><i></i></span>`), anchor: clase === "pin" || k === "B" ? "bottom" : "center" }).setLngLat([l.lon, l.lat]).addTo(E.mapa); return marcas[k]; }
  const movible = m => { m.setDraggable(true); m.getElement().classList.add("movible"); };
  function encuadrar(p) {
    if (!p.length) return;
    const b = new maplibregl.LngLatBounds(p[0], p[0]); p.forEach(q => b.extend(q));
    const t = caja.getBoundingClientRect(), mv = esMovil();
    E.mapa.fitBounds(b, { padding: mv ? { top: 90, left: 40, right: 60, bottom: Math.min(t.height * .5, 380) } : { top: 60, bottom: 60, right: 80, left: Math.min(430, t.width * .5) }, maxZoom: 16.5, duration: 600 });
  }

  /* ---------- tus lugares: Casa, Trabajo y los que quieras (se quedan en este equipo) ---------- */
  const DIB = {
    casa: ["Casa", "#c9421d", "M16 4 3 15.500h4V28h7v-8h4v8h7V15.500h4z"], trabajo: ["Trabajo", "#1d6fb8", "M12 5h8a2 2 0 0 1 2 2v3h5a2 2 0 0 1 2 2v5H18v-2h-4v2H3v-5a2 2 0 0 1 2-2h5V7a2 2 0 0 1 2-2zm0 5h8V7h-8zM3 19h11v2h4v-2h11v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"],
    estudio: ["Estudio", "#7a3fb0", "M16 5 1 12l15 7 11-5.200V22h2V12zM7 17v6c2 3 5 4 9 4s7-1 9-4v-6l-9 4.200z"], amor: ["Pareja", "#d61f5a", "M16 28C6 20 3 16 3 11.500A6.500 6.500 0 0 1 16 9a6.500 6.500 0 0 1 13 2.500C29 16 26 20 16 28z"],
    familia: ["Familia", "#2f9e1a", "M10 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm12 0a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-6 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM2 27c0-7 3-12 8-12 1 0 2 .3 3 .8a5 5 0 0 0 .3 5.700C11 23 10 25 10 27zm28 0h-8c0-2-1-4-3.300-5.500a5 5 0 0 0 .3-5.700c1-.5 2-.8 3-.8 5 0 8 5 8 12zM12 27c0-3 1.500-5 4-5s4 2 4 5z"],
    cancha: ["Cancha", "#11885c", "M16 3a13 13 0 1 1 0 26 13 13 0 0 1 0-26zm0 6-5 3.700 2 5.800h6l2-5.800zM16 5l-3 1.800 3 2 3-2zM5.500 15l1 3.300 3.300-.2 1-3.300-2.800-2zm21 0-2.500-2.200-2.800 2 1 3.300 3.300.2zM11 25.500l3.300 1.300 1.700-3-1.700-2.800H12zm10 0-1-4.500h-2.300L16 23.800l1.700 3z"], gym: ["Gimnasio", "#5d6875", "M3 12h3V9h4v14H6v-3H3zm26 0h-3V9h-4v14h4v-3h3zM11 14.500h10v3H11z"],
    compras: ["Compras", "#c77d00", "M3 5h4l1 4h20l-3 11H10L6 7H3zm8 17a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm12 0a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"], estrella: ["Favorito", "#c79a00", "m16 2 4.300 9.200 10 1.200-7.400 6.900 2 9.900L16 24.300 7.100 29.200l2-9.900L1.700 12.400l10-1.200z"],
  };
  const ladrillo = (k, clase = "") => `<span class="baldosa ${clase}" style="--bc:${(DIB[k] || DIB.estrella)[1]}"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="${(DIB[k] || DIB.estrella)[2]}"/></svg></span>`;
  const misLugares = () => {
    let l = mio.get("lugares", null);
    if (!l) { l = mio.get("guardados", []).map(x => ({ id: uid(), ico: "estrella", nom: x.nom, dir: x.sub || "", lat: x.lat, lon: x.lon })); if (l.length) mio.set("lugares", l); } /* los que ya tenías con estrella */
    return l;
  };
  const guardarLugar = x => { const l = misLugares().filter(y => y.id !== x.id && !(["casa", "trabajo"].includes(x.ico) && y.ico === x.ico)); const i = misLugares().findIndex(y => y.id === x.id); l.splice(i < 0 ? l.length : i, 0, x); const o = { casa: 0, trabajo: 1 }; l.sort((a, b) => (o[a.ico] ?? 2) - (o[b.ico] ?? 2)); mio.set("lugares", l.slice(0, 40)); };
  const deMio = x => ({ nom: x.nom, sub: x.dir, lat: x.lat, lon: x.lon, tipo: "mio", mio: x.id, ico: x.ico });
  const elMio = l => misLugares().find(x => (l.mio ? x.id === l.mio : Math.hypot((x.lat - l.lat) * 111000, (x.lon - l.lon) * 93000) < 12));
  /* las direcciones que TÚ arreglaste a mano mandan sobre el registro */
  const arreglada = x => { const a = x.clave && mio.get("arregladas", {})[x.clave]; return a ? Object.assign({}, x, { lat: a.lat, lon: a.lon, ok: "tuya", nota: "" }) : x; };
  const certeza = x => (x.ok === "exacta" ? '<em class="rt-ok">✓ exacta</em>' : x.ok === "tuya" ? '<em class="rt-ok">✓ la arreglaste tú</em>' : x.ok === "aprox" ? '<em class="rt-ok mas">≈ aproximada</em>' : x.ok === "calle" ? '<em class="rt-ok mas">solo la calle</em>' : "");

  /* ---------- lo que se ve en el panel ---------- */
  const cuerpo = (h, vivo) => { const c = $r(".rt-cuerpo"); if (!c) return null; c.innerHTML = h; c.scrollTop = 0; $r(".rt-atras").hidden = E.vista === "inicio" && !$r("input").value; const v = $r(".rt-volver"); v.hidden = !E.pila.length; $r(".rt-lupa").hidden = !v.hidden; vivoDe = vivo || null; if (!E.viaje) verMicros(!!vivo); chipVivo(); return c; };
  /* ---------- las micros en vivo ---------- */
  /* 0.9.12.3 · a Vicente le pasó una micro por delante y no salió en el mapa. UN solo lugar decide cuáles se miran, en cualquier pantalla: siempre las que pasan cerca de TI,
     las de donde estás mirando, y las de tu viaje. (Antes cada pantalla miraba lo suyo: con una ruta puesta, la que pasaba frente a ti no existía.) */
  let vivoT = 0, vivoEst = "", vivoDe = null, fuiste = null, miraste = null, lineasVivas = []; /* vivoDe: lo propio de la pantalla (un paradero, un recorrido, la lista) */
  const apagadas = () => mio.get("vivoApagado", false), entre = (a, b) => Math.hypot((a.lon - b.lon) * DX, (a.lat - b.lat) * DY);
  const miLugar = () => (E.yo && cubre(E.yo) && (E.ojo || Date.now() - (E.yo.t || 0) < 240000) ? E.yo : null);
  /* lo que de verdad se ve del mapa: en el celu el panel tapa la mitad de abajo, y en el PC la izquierda */
  function loQueSeVe() {
    const m = E.mapa.getContainer().getBoundingClientRect(), mv = esMovil(), e = $r(mv ? ".rt-cuerpo" : ".rt-panel"), r = e && !E.viaje ? e.getBoundingClientRect() : null; let x0 = 0, y1 = m.height;
    if (r && r.height > 40) { if (mv) y1 = Math.max(m.height * .3, Math.min(y1, r.top - m.top)); else if (r.right - m.left < m.width * .7) x0 = r.right - m.left; }
    const c = E.mapa.unproject([(x0 + m.width) / 2, y1 / 2]); return { lat: c.lat, lon: c.lng, radio: Math.max(m.width - x0, y1) / 2 * 65300 / Math.pow(2, E.mapa.getZoom()) };
  }
  function verMicros(ya) { clearTimeout(vivoT); if (E.mapa && E.listo && E.vivo && caja) vivoT = setTimeout(mirarMicros, ya ? 0 : 260); }
  function mirarMicros() {
    if (!E.mapa || !E.listo || !E.vivo || !caja) return; const z = E.mapa.getZoom(), v = E.viaje, ruedas = v && (v.op.modo === "auto" || v.op.modo === "bici"); caja.classList.toggle("de-lejos", z < 12.8);
    if (apagadas() || ruedas) { E.vivo.parar(); vivoEst = ruedas ? "" : "no"; lineasVivas = []; return chipVivo(); }
    if (vivoDe && vivoDe.solo && !v) { lineasVivas = []; vivoEst = ""; chipVivo(); return E.vivo.mirar({ fijos: vivoDe.cods, solo: vivoDe.solo, hacia: vivoDe.hacia, listo: alLlegar }); }
    const focos = [], mira = v ? null : loQueSeVe(), yo = miLugar();
    /* un paso no cambia a quién preguntarle: solo si te moviste unos 70 metros, o moviste el mapa de verdad */
    if (yo && (!fuiste || entre(yo, fuiste) > 70)) fuiste = { lat: yo.lat, lon: yo.lon }; if (mira && (!miraste || entre(mira, miraste) > Math.min(mira.radio, miraste.radio) * .22 || Math.abs(Math.log(mira.radio / miraste.radio)) > .25)) miraste = mira;
    if (yo && (v || E.arriba || (z >= 9.6 && entre(fuiste, miraste) < Math.max(1800, miraste.radio * 1.2)))) focos.push({ lat: fuiste.lat, lon: fuiste.lon, radio: 350 });
    if (mira && z >= 9.6) { if (focos.length && entre(fuiste, miraste) < 170 && miraste.radio < 560) focos[0].radio = Math.max(350, Math.round(miraste.radio)); else focos.push({ lat: miraste.lat, lon: miraste.lon, radio: Math.round(Math.min(14000, Math.max(300, miraste.radio))) }); }
    const lineas = v ? (v.espera ? [v.espera.t] : []).map(x => ({ n: x.ruta, hacia: x.hacia, cod: x.cod })) : E.vista === "rutas" ? lineasDeRutas() : []; lineasVivas = lineas.map(x => x.n);
    const fijos = v ? (v.espera ? (v.espera.antes ? [v.espera.t.cod] : [v.espera.t.codBaja, v.espera.t.cod]) : []).filter(Boolean) : (vivoDe && vivoDe.cods) || [];
    if (!focos.length && !fijos.length && !lineas.length) { E.vivo.parar(); vivoEst = "lejos"; return chipVivo(); }
    if (!E.vivo.cuantas() && vivoEst !== "nada") { vivoEst = "va"; chipVivo(); }
    E.vivo.mirar({ focos, lineas, fijos, siempre: !!v, seguido: !v && !!vivoDe && !!vivoDe.seguido, listo: alLlegar });
  }
  /* las líneas de la ruta que elegiste, y de las otras opciones: hasta tres. Planeando para otra hora no se miran (las de ahora no sirven) */
  function lineasDeRutas() {
    const ops = opciones(), act = ops[E.op], l = [], ya = new Set(); if (!act || !act.tramos || E.hora != null) return l;
    [act].concat(ops).forEach(o => (o.tramos || []).forEach(t => { const k = t.ruta + "|" + t.hacia; if (t.tipo === "bus" && t.cod && l.length < 3 && !ya.has(k)) { ya.add(k); l.push({ n: t.ruta, hacia: t.hacia, cod: t.cod }); } })); return l;
  }
  /* contestó red.cl (cada pocos segundos): r, lo que dijo de cada paradero · l, las micros y dónde van ahora · falla, si no se pudo */
  function alLlegar(r, l, falla) {
    if (!caja || !E.mapa) return; vivoEst = l.length ? "si" : falla || "nada"; chipVivo(); const v = E.viaje; if (vivoDe && vivoDe.listo && !v) vivoDe.listo(r, l, falla);
    if (!v && E.vista === "rutas") { const q = E.hora == null && microDe(opciones()[E.op]); if (q) ponerVivo(q)(r, l, falla); } if (v) avisosDelViaje(r, l, falla); if (E.arriba) pintarArriba();
  }
  function chipVivo() {
    const c = caja && $r(".rt-chipvivo"), enRutas = E.vista === "rutas"; if (!c) return; c.hidden = !(E.vista === "inicio" || enRutas) || !!E.viaje || !vivoEst; if (c.hidden) return;
    const cuales = lineasVivas.slice(0, -1).join(", ") + (lineasVivas.length > 1 ? " y " : "") + lineasVivas.slice(-1), deMias = enRutas && cuales, b = E.mapa.getBounds(), n = !E.vivo ? 0 : deMias ? E.vivo.cuantas(true) : E.vivo.lista().filter(x => b.contains([x.lon, x.lat])).length, est = vivoEst === "si" && !n ? "nada" : vivoEst;
    const t = (deMias && { si: "● " + n + (n === 1 ? " micro" : " micros") + " en vivo: " + cuales, nada: "Ninguna " + cuales.replace(/ y ([^ ]*)$/, " ni $1") + " en la calle ahora" }[est]) || { si: "● " + n + (n === 1 ? " micro" : " micros") + " en vivo" + (E.mapa.getZoom() < 12.8 ? " en el mapa" : " por aquí") + " ›", va: "Buscando micros en vivo…", lejos: "Acércate para ver las micros en vivo", nada: "Ninguna micro en vivo por aquí ahora", no: "Micros en vivo apagadas · toca para prenderlas", apk: "Falta la app nueva para ver las micros · toca aquí", sin: "Entra a tu cuenta para ver las micros en vivo", viejo: "Actualiza Aló! para ver las micros en vivo" }[est] || (navigator.onLine === false ? "Sin internet: no se ven las micros en vivo" : "red.cl no contesta: sin micros en vivo por ahora");
    if (c.textContent !== t) c.textContent = t; c.classList.toggle("si", est === "si");
  }
  /* tocar la ficha NO las apaga (en la 0.9.12.2 sí, y para siempre: así se perdían). Muestra cuáles hay cerca */
  function tocarChip() {
    if (vivoEst === "lejos") return E.mapa.easeTo({ zoom: 12, duration: 500 }); if (vivoEst === "no") { mio.set("vivoApagado", false); vivoEst = "va"; chipVivo(); return verMicros(true); }
    if (vivoEst === "apk") { const u = "https://nekrooslkkk.github.io/alo/descargas/Alo.apk"; return window.AloAndroid && window.AloAndroid.abrirFuera ? window.AloAndroid.abrirFuera(u) : window.open(u); }
    if (E.vista === "rutas" && lineasVivas.length) { const o = opciones()[E.op], l = E.vivo.lista().filter(x => x.mia).map(x => [x.lon, x.lat]); return l.length && o ? encuadrar(l.concat(lineasDe(o).reduce((a, f) => a.concat(f.geometry.coordinates), []))) : undefined; }
    verCerca();
  }
  /* «¿pasó una y no salió?»: lo que hace falta para saber por qué, listo para pegar. Nada se manda solo, y no dice dónde estás: solo los paraderos que se miraron */
  function faltoUna() {
    const ps = E.vivo.paraderos(), ya = Date.now(), l = E.vivo.lista(), d = E.vivo.demora(), malas = ps.filter(p => p.falla), t = ["Aló! " + VERSION + " · micros en vivo · " + new Date().toLocaleString("es-CL"), "Pregunta " + E.vivo.como() + " · " + ps.length + " paraderos, " + ps.filter(p => p.visto).length + " contestaron" + (malas.length ? ", " + malas.length + " fallaron (" + malas[0].falla + ")" : "") + " · la última respuesta, hace " + Math.round((ya - Math.max(0, ...ps.map(p => p.visto || 0))) / 1000) + " s", "Paraderos: " + ps.map(p => p.c).join(" "), "En el mapa: " + (l.map(b => b.n + " " + b.pat + " (hace " + b.hace + " s)").slice(0, 40).join(", ") || "ninguna"), "Demora del GPS: " + d.segundos + " s (" + d.medidas + " medidas)"].join("\n");
    const listo = () => aviso("Copiado. Pégaselo a Claude y dile qué número pasó: con eso se ve por qué."); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(listo, () => copiarViejo(t, listo)); else copiarViejo(t, listo);
  }
  function copiarViejo(t, listo) { const a = docDe(caja).createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; caja.appendChild(a); a.select(); try { docDe(caja).execCommand("copy"); listo(); } catch (e) { aviso("No se pudo copiar."); } a.remove(); }
  /* las que andan cerca, de la más próxima a la más lejos: tocas una y el mapa va a buscarla */
  function verCerca() {
    entrar("cerca", verCerca); quitarGlobo(); E.vista = "lugar"; E.lugar = null; const yo = miLugar(), aTi = yo && entre(yo, loQueSeVe()) < 2500;
    const c = cuerpo(`<div class="rt-ficha"><h3>Micros cerca de ${aTi ? "ti" : "donde miras"}</h3><ul class="rt-cerca"><li class="nada">Buscando…</li></ul><p class="rt-pie">El GPS de cada micro llega cada 30 segundos. Entre uno y otro, Aló! calcula por dónde va: puede errar unos 100 metros. <button type="button" class="rt-link" data-falto>¿Pasó una y no salió?</button> · <button type="button" class="rt-link" data-obs>Observatorio de micros</button> · <button type="button" class="rt-link" data-apaga>Apagar las micros en vivo</button></p></div>`, { cods: [], seguido: true, listo: (r, l, falla) => {
      const u = $r(".rt-cerca"); if (!u || Date.now() - (u._dedo || 0) < 900) return; /* que no se te mueva justo bajo el dedo */ const d = (aTi && miLugar()) || loQueSeVe(), x = l.map(b => Object.assign(b, { d: entre(b, d) })).filter(b => b.d < 2500).sort((p, q) => p.d - q.d).slice(0, 16);
      const va = b => { const g = Math.atan2((d.lon - b.lon) * DX, (d.lat - b.lat) * DY) * 180 / Math.PI, f = Math.abs((g - b.giro + 540) % 360 - 180); return b.d < 110 ? "pasando por aquí" : f < 75 ? "viene hacia acá" : f > 105 ? "se aleja" : "va pasando"; };
      const h = x.map(b => `<li><button type="button" data-pat="${esc(b.pat)}"><em class="rt-linea" style="background:${b.color};color:${b.texto}">${esc(b.n)}</em><span><b>hacia ${esc(b.hacia)}</b><small>${va(b)} · ${esc(b.pat)}</small></span><b>${b.d < 40 ? "aquí" : MicrosVivo.lejos(b.d)}</b></button></li>`).join("") || `<li class="nada">${falla ? "red.cl no contesta ahora. Se sigue intentando." : "Ninguna a menos de 2 kilómetros, según red.cl."}</li>`; if (u._h !== h) { u._h = h; u.innerHTML = h; }
    } });
    if (!c) return; $(".rt-cerca", c).onpointerdown = ev => { ev.currentTarget._dedo = Date.now(); }; c.onclick = e => {
      if (e.target.closest("[data-falto]")) return faltoUna(); if (e.target.closest("[data-obs]")) return Cuadernos.abrir();
      if (e.target.closest("[data-apaga]")) { mio.set("vivoApagado", true); quitarGlobo(); atras(); return verMicros(true); }
      const b = e.target.closest("[data-pat]"), v = b && E.vivo.una(b.dataset.pat); if (!v) return; const x = E.vivo.lista().find(y => y.pat === b.dataset.pat); E.sigo = false; E.mapa.easeTo({ center: v.p, zoom: Math.max(16, E.mapa.getZoom()), offset: esMovil() ? [0, -110] : [190, 0], duration: 500 }); verMicro(x, v);
    };
  }
  /* 0.9.9 · volver UN paso. Cada pantalla se anota con lo que hace falta para mostrarla igual; antes «volver» borraba el viaje entero */
  function entrar(k, f) { if (E.volviendo) return; const u = E.pila[E.pila.length - 1]; if (u && u.k === k) u.f = f; else E.pila.push({ k, f }); if (E.pila.length > 30) E.pila.shift(); }
  const viajeDe = () => { const s = { A: E.A, B: E.B, paradas: E.paradas.slice(), res: E.res, op: E.op, abierta: E.abierta, modo: E.modo, hora: E.hora }; return () => { Object.assign(E, s, { paradas: s.paradas.slice(), vista: "rutas", hallados: null }); marca("pin"); quitarGlobo(); poner("hallazgos", []); if (Object.keys(E.res).length < 4) buscarRutas(true); else pintarRutas(true); }; };
  function atras() {
    if (!caja || !E.listo) return false; const inp = $r("input");
    if (E.viaje) { parar(); pintarRutas(true); return true; }
    if (globo) { quitarGlobo(); return true; }
    if (inp.value) { inp.value = ""; inp.dispatchEvent(new Event("input")); if (!E.pila.length) mostrar(); else volverA(); return true; }
    if (E.pide || E.repintar) { E.pide = null; E.repintar = null; inp.placeholder = "¿A dónde vamos?"; volverA(); return true; }
    if (!E.pila.length) return false;
    E.pila.pop(); volverA(); return true;
  }
  function volverA() { const u = E.pila[E.pila.length - 1]; if (!u) return alInicio(); E.volviendo = true; try { u.f(); } finally { E.volviendo = false; } }
  function alInicio() { E.pila = []; E.vista = "inicio"; E.A = E.B = null; E.paradas = []; E.hallados = null; E.res = {}; marca("pin"); quitarGlobo(); mostrar(); }
  const icoDe = l => (l.tipo === "mio" ? ladrillo(l.ico, "chica") : l.tipo === "yo" ? '<i class="rt-aqui"></i>' : l.tipo === "metro" ? '<b class="rt-m">M</b>' : l.tipo === "cruce" ? "✛" : glifo("g-lugar", ""));
  const fila = (l, i, que = "lugar", ico) => `<button type="button" class="rt-fila" data-${que}="${i}"><span class="rt-fi">${ico || icoDe(l)}</span><span><b>${esc(l.nom)}</b><small>${esc(l.sub || "")}</small>${l.ok ? `<small>${certeza(l)}${l.nota ? " " + esc(l.nota) : ""}</small>` : ""}</span></button>`;
  const HERR = [["juntar", "Juntémonos a la mitad", "Dónde se junta un grupo sin que nadie se mate viajando", "#1d6fb8", "M9 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm14 0a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM2 26c0-6 3-9 7-9 3 0 5 1.500 6 4 1-2.500 3-4 6-4h2c4 0 7 3 7 9z"], ["alcance", "Hasta dónde llego", "Todo lo que queda a 30 minutos de aquí en micro y Metro", "#2f9e1a", "M16 3a13 13 0 1 1 0 26 13 13 0 0 1 0-26zm-1.500 5v9l7 4 1.500-2.500-5.500-3.200V8z"], ["paseo", "Paseo al azar", "Súbete a lo que venga y conoce la ciudad", "#8a2fb0", "M7 5h18a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zm3 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm12 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-6 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-6 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm12 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"], ["cole", "Mis colectivos", "Agrega los de tu barrio y entran a las rutas con su precio", "#c79a00", "M12 3h8v4h2.500l3 7c1.600.6 2.500 1.800 2.500 3.500V26h-3v3h-4v-3H11v3H7v-3H4v-8.500C4 15.800 4.900 14.600 6.500 14l3-7H12zm-1 7-1.700 4h13.400L21 10z"]];
  function mostrar() {
    if (!caja || !E.listo) return;
    if (E.vista === "rutas") return pintarRutas();
    if (E.vista === "lugar") return;
    marca("B"); marca("A"); [0, 1, 2].forEach(i => marca("P" + i)); poner("ruta", []); poner("otras", []); poner("puntos", []); poner("textos", []); if (!E.hallados) poner("hallazgos", []); quitarMancha();
    const g = misLugares(), u = mio.get("ultimos", []).filter(x => !g.some(y => y.nom === x.nom)).slice(0, 3), falta = ["casa", "trabajo"].filter(k => !g.some(x => x.ico === k));
    const c = cuerpo(`${E.dejado ? `<button type="button" class="rt-fila rt-dejado" data-seguir><span class="rt-fi">↩</span><span><b>Seguir con tu viaje</b><small>A ${esc(E.dejado.nom)}</small></span></button>` : ""}<div class="rt-chips" role="group" aria-label="Buscar cerca">${CERCA.map(([q, t]) => `<button type="button" data-cerca="${q}">${emoHtml(t.split(" ")[0])}${esc(t.slice(t.indexOf(" ") + 1))}</button>`).join("")}</div><h4 class="rt-tit">Mis lugares</h4><div class="rt-mios">${g.map((x, i) => `<div class="rt-mio"><button type="button" data-mio="${i}" title="Cómo llegar a ${esc(x.nom)}">${ladrillo(x.ico)}<b>${esc(x.nom)}</b><small>${esc(x.dir)}</small></button><button type="button" class="rt-lapiz" data-editar="${i}" aria-label="Cambiar ${esc(x.nom)}" title="Cambiar">✎</button></div>`).join("")}${falta.map(k => `<div class="rt-mio falta"><button type="button" data-nuevo="${k}">${ladrillo(k)}<b>${DIB[k][0]}</b><small>Agregar dirección</small></button></div>`).join("")}<div class="rt-mio falta"><button type="button" data-nuevo="estrella"><span class="baldosa mas">+</span><b>Otro</b><small>El que quieras</small></button></div></div>
      ${u.length ? `<h4 class="rt-tit">Lo último que buscaste <button type="button" class="rt-link" data-olvida>Borrar</button></h4><div class="rt-lista">${u.map((l, i) => fila(l, i, "ultimo")).join("")}</div>` : '<p class="rt-ayuda">Busca una dirección («Apoquindo 4500»), un cruce («Alameda con Ahumada»), un lugar, una «farmacia» o una micro («210», «L5»). También puedes tocar el mapa.</p>'}
      <h4 class="rt-tit">Para salir</h4><div class="rt-herr">${HERR.map(([k, t, s, col, d]) => `<button type="button" data-h="${k}"><span class="baldosa" style="--bc:${col}"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="${d}"/></svg></span><span><b>${t}</b><small>${s}</small></span></button>`).join("")}</div>
      <p class="rt-pie">${trozos && trozos.guardado() ? "✓ Guardado en este equipo: funciona sin internet. " : ""}Las rutas se calculan aquí mismo: nadie sabe para dónde vas. Direcciones: © INE (CC BY 4.0) y © OpenStreetMap.</p>`);
    if (!c) return;
    c.onclick = e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if (d.seguir != null) { const f = E.dejado.f; E.dejado = null; entrar("rutas", f); f(); }
      else if (d.mio != null) irA(deMio(g[+d.mio]));
      else if (d.cerca) hallar(d.cerca);
      else if (d.editar != null) editarLugar(g[+d.editar]);
      else if (d.nuevo) agregarLugar(d.nuevo);
      else if (d.olvida != null) { mio.set("ultimos", []); mostrar(); }
      else if (d.ultimo != null) verLugar(u[+d.ultimo]); else if (d.h) ({ juntar: verJuntar, alcance: verAlcance, paseo: verPaseo, cole: verColectivos })[d.h](); };
  }
  /* 0.9.5 · lo que hay cerca, con sus puntos en el mapa */
  const CERCA = [["farmacia", "💊 Farmacia"], ["supermercado", "🛒 Súper"], ["restaurante", "🍽️ Comer"], ["cafe", "☕ Café"], ["bencinera", "⛽ Bencina"], ["banco", "🏦 Banco"], ["plaza", "🌳 Plaza"], ["hospital", "🏥 Hospital"]];
  async function hallar(q) {
    const n = ++E.turno, l = (await pedir("buscar", { q, cerca: E.yo && cubre(E.yo) && E.mapa.getZoom() < 12.5 ? E.yo : centro() }).catch(() => [])).filter(x => x.tipo === "lugar"); if (n !== E.turno || !caja) return;
    if (!l.length) return aviso("No encontré ninguno cerca de aquí");
    E.vista = "hallados"; E.hallados = l; entrar("cerca:" + q, () => hallar(q));
    poner("hallazgos", l.map((x, i) => ({ type: "Feature", properties: { i, n: String(i + 1) }, geometry: { type: "Point", coordinates: [x.lon, x.lat] } })));
    const c = cuerpo(`<h4 class="rt-tit">Cerca de ${E.yo && E.mapa.getZoom() < 12.5 ? "ti" : "lo que miras"} <button type="button" class="rt-link" data-otra>Buscar en esta zona</button></h4><div class="rt-lista">${l.map((x, i) => fila(x, i, "h", `<b class="rt-num">${i + 1}</b>`)).join("")}</div>`);
    c.onclick = e => { if (e.target.closest("[data-otra]")) return hallar(q); const b = e.target.closest("[data-h]"); if (b) verLugar(l[+b.dataset.h]); };
    encuadrar(l.map(x => [x.lon, x.lat]));
  }

  /* ---------- 0.9.5 · el viaje: partida, paradas y destino. Se cambian escribiendo, tocando el mapa o arrastrando sus marcas ---------- */
  function irA(l) { E.B = l; E.A = null; E.paradas = []; viajar(); }
  function viajar() { E.vista = "rutas"; E.dejado = null; marca("pin"); quitarGlobo(); poner("hallazgos", []); E.hallados = null; return buscarRutas(); }
  function agregarParada(l) { if (E.paradas.length < 3) E.paradas.push(l); viajar(); }
  const queHayEn = p => pedir("queHay", { lat: p.lat, lon: p.lon, t: ahora().min * 60 }).then(x => ({ nom: x.nom, sub: x.sub, lat: p.lat, lon: p.lon })).catch(() => ({ nom: "Este punto", lat: p.lat, lon: p.lon }));
  let globo = null;
  function quitarGlobo() { if (globo) { globo.remove(); globo = null; } }
  /* tocaste el mapa con una ruta puesta: no se pierde la ruta, se pregunta qué quieres hacer ahí */
  async function globoPunto(l) {
    quitarGlobo();
    const n = nodo(`<div class="rt-globo"><b>…</b><button type="button" data-g="B">Ir aquí</button><button type="button" data-g="A">Salir de aquí</button>${E.paradas.length < 3 ? '<button type="button" data-g="P">Pasar por aquí</button>' : ""}<button type="button" class="rt-link" data-g="ver">Ver qué hay</button></div>`);
    const g = globo = new maplibregl.Popup({ closeButton: false, offset: 8, maxWidth: "230px", className: "rt-pop" }).setLngLat([l.lon, l.lat]).setDOMContent(n).addTo(E.mapa);
    let x = Object.assign({ nom: "Este punto" }, l); const listo = queHayEn(l).then(y => { x = y; $("b", n).textContent = y.nom; });
    n.onclick = async e => { const b = e.target.closest("[data-g]"); if (!b) return; await listo; if (globo !== g) return; quitarGlobo(); const q = b.dataset.g; if (q === "A") E.A = x; else if (q === "B") E.B = x; else if (q === "P") return agregarParada(x); else return verLugar(x); viajar(); };
  }
  /* elegir un lugar para algo (de dónde sales, dónde queda tu casa…): lo tuyo a mano, y el buscador listo para escribir */
  function elegirLugar(pregunta, listo, ayuda = "") {
    const inp = $r("input"), g = misLugares().map(deMio), u = mio.get("ultimos", []).filter(x => !g.some(y => y.nom === x.nom)).slice(0, 4), l = [{ tipo: "yo", nom: "Donde estoy", sub: "Con el GPS o el WiFi de este equipo" }].concat(g, u), vista = E.vista;
    E.vista = "elegir"; inp.value = ""; inp.placeholder = pregunta;
    const da = x => { E.pide = null; E.repintar = null; inp.placeholder = "¿A dónde vamos?"; E.vista = vista; listo(x); };
    E.pide = da;
    E.repintar = () => {
      const c = cuerpo(`<div class="rt-ficha"><h3>${esc(pregunta)}</h3><p>${esc(ayuda || "Escríbelo arriba, elígelo de aquí o toca el punto en el mapa.")}</p></div><div class="rt-lista">${l.map((x, i) => fila(x, i, "e")).join("")}</div>`);
      if (c) c.onclick = async e => { const b = e.target.closest("[data-e]"); if (!b) return; const x = l[+b.dataset.e]; if (x.tipo !== "yo") return da(x); b.disabled = true; const y = await dondeEstoy().catch(er => { aviso(er && er.code === 1 ? "No diste el permiso de ubicación." : "No se pudo saber dónde estás."); return null; }); b.disabled = false; if (!y) return; const q = await pedir("queHay", { lat: y.lat, lon: y.lon, t: 0 }).catch(() => null); da({ tipo: "yo", nom: "Donde estoy", dir: q ? q.nom + (q.sub ? ", " + q.sub : "") : "", lat: y.lat, lon: y.lon }); };
    };
    E.repintar(); inp.focus();
  }
  const agregarLugar = k => elegirLugar({ casa: "¿Dónde queda tu casa?", trabajo: "¿Dónde trabajas?" }[k] || "¿Qué lugar quieres guardar?", x => editarLugar({ ico: k, nom: k === "estrella" ? (x.tipo === "lugar" ? x.nom : "") : DIB[k][0], dir: x.dir || (x.tipo === "lugar" || x.tipo === "metro" ? [x.nom, x.sub].filter(Boolean).join(", ") : x.nom + (x.sub ? ", " + x.sub.split(" · ")[0] : "")), lat: x.lat, lon: x.lon, ok: x.ok }));
  /* un lugar tuyo: nombre, dibujo y la aguja justo donde es */
  function editarLugar(x) {
    parar(); E.vista = "editar"; const y = Object.assign({ id: uid() }, x), nuevo = !x.id; poner("ruta", []); poner("otras", []); poner("puntos", []); quitarMancha(); marca("A"); marca("B");
    const c = cuerpo(`<form class="rt-ficha rt-editar"><h3>${nuevo ? "Guardar este lugar" : "Cambiar «" + esc(x.nom) + "»"}</h3><p>${esc(y.dir)}</p><p class="rt-mueve">👉 <b>Arrastra la aguja</b> si no quedó justo en la puerta.</p>
      <label class="campo">Nombre<input type="text" name="nom" maxlength="40" required value="${esc(y.nom)}" placeholder="Casa de la abuela, la U, la cancha…"></label>
      <div class="rt-dibujos" role="radiogroup" aria-label="Dibujo">${Object.keys(DIB).map(k => `<button type="button" role="radio" aria-checked="${k === y.ico}" data-ico="${k}" title="${DIB[k][0]}">${ladrillo(k)}</button>`).join("")}</div>
      <div class="rt-bts"><button type="submit" class="btn-aero">Guardar</button>${nuevo ? "" : '<button type="button" class="btn" data-otra>Cambiar dirección</button><button type="button" class="btn peligro" data-borrar>Borrar</button>'}</div></form>`);
    const m = marca("pin", y, "pin"); movible(m); m.on("dragend", () => { const p = m.getLngLat(); y.lat = p.lat; y.lon = p.lng; y.movido = true; });
    centrar(y, 17.4);
    c.onclick = e => { const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.ico) { const antes = DIB[y.ico][0], n = $("input", c); y.ico = b.dataset.ico; $$("[data-ico]", c).forEach(z => z.setAttribute("aria-checked", z === b)); if (!n.value || n.value === antes) n.value = y.ico === "estrella" ? "" : DIB[y.ico][0]; }
      else if (b.hasAttribute("data-borrar")) { mio.set("lugares", misLugares().filter(z => z.id !== y.id)); volver(); aviso("«" + x.nom + "» ya no está en tus lugares"); }
      else if (b.hasAttribute("data-otra")) elegirLugar("¿Dónde queda ahora?", z => editarLugar(Object.assign({}, y, { dir: z.dir || z.nom + (z.sub ? ", " + z.sub.split(" · ")[0] : ""), lat: z.lat, lon: z.lon }))); };
    c.onsubmit = null; $("form", c).onsubmit = e => { e.preventDefault(); const nom = $("input", c).value.trim(); if (!nom) return; guardarLugar({ id: y.id, ico: y.ico, nom, dir: y.dir, lat: +y.lat.toFixed(6), lon: +y.lon.toFixed(6) }); volver(); aviso("Listo: «" + nom + "» quedó en tus lugares"); };
    if (nuevo && !y.nom) $("input", c).focus();
  }
  const volver = () => { E.vista = "inicio"; E.pide = null; E.repintar = null; marca("pin"); mostrar(); };
  const centrar = (l, z) => E.mapa.easeTo({ center: [l.lon, l.lat], zoom: Math.max(z, E.mapa.getZoom()), offset: esMovil() ? [0, -110] : [190, 0], duration: 500 });
  function eventos(c) {
    const inp = $r("input"); let t = 0, l = [];
    const buscar = async ya => {
      clearTimeout(t); const q = inp.value.trim();
      if (q.length < 2) { E.turno++; if (E.repintar) E.repintar(); else if (E.vista === "inicio") mostrar(); return; }
      t = setTimeout(async () => {
        const n = ++E.turno, hay = await pedir("buscar", { q, cerca: E.yo && cubre(E.yo) && E.mapa.getZoom() < 12.5 ? E.yo : centro() }).catch(() => []); if (n !== E.turno || !caja) return;
        /* lo tuyo va primero: «casa», «la u»… */
        const nq = sinTildes(q), r = misLugares().filter(x => sinTildes(x.nom).split(" ").some(w => w.startsWith(nq)) || sinTildes(x.nom).startsWith(nq)).map(deMio).concat(hay.map(arreglada)).slice(0, 10); l = r; const k = cuerpo(r.length ? `<div class="rt-lista">${r.map((x, i) => fila(x, i, "res", x.tipo === "recorrido" ? `<em class="rt-linea" style="background:${x.color}">${esc(x.ruta)}</em>` : "")).join("")}</div>` : `<p class="rt-ayuda">No encontré «${esc(q)}» en la Región Metropolitana. Prueba con la calle, el número y la comuna, o toca el punto en el mapa.</p>`);
        if (k) k.onclick = e => { const b = e.target.closest("[data-res]"); if (b) elegir(l[+b.dataset.res]); };
        if (ya && l[0]) elegir(l[0]);
      }, ya ? 0 : 90);
    };
    const sinTildes = x => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    const elegir = x => { if (x.tipo === "fuera") return; inp.blur(); inp.value = ""; if (x.tipo === "recorrido") return verRecorrido(x.i); if (E.pide) { const f = E.pide; E.pide = null; return f(x); } if (x.tipo === "paradero") return verParadero(x.stop); verLugar(x); };
    inp.oninput = () => buscar(false);
    $r(".rt-buscar").onsubmit = e => { e.preventDefault(); buscar(true); };
    $r(".rt-atras").onclick = () => { if (inp.value) return atras(); if (E.B) E.dejado = { nom: E.B.nom, f: viajeDe() }; /* se cierra, pero no se pierde: queda a un toque */ parar(); E.pide = null; E.repintar = null; inp.placeholder = "¿A dónde vamos?"; alInicio(); };
    $r(".rt-volver").onclick = () => atras();
    $r(".rt-centrar").onclick = () => { E.sigo = true; $r(".rt-centrar").hidden = true; if (E.yo) seguirCamara(E.visto || E.yo); };
    $r(".rt-mandos").onclick = e => { const b = e.target.closest("[data-z]"); if (!b) return; if (b.dataset.z === "yo") return seguirme(true); if (b.dataset.z === "norte") { if (E.viaje) { E.norte = !E.norte; aviso(E.norte ? "Norte arriba" : "Tu camino hacia arriba"); if (E.sigo && E.yo) return seguirCamara(E.visto || E.yo); } return E.mapa.easeTo({ bearing: 0, pitch: 0, duration: 350 }); } E.mapa.easeTo({ zoom: E.mapa.getZoom() + +b.dataset.z, duration: 200 }); };
    new (vistaDe(c).ResizeObserver)(() => { if (E.mapa) E.mapa.resize(); }).observe(c);
    E.temaOjo && E.temaOjo.disconnect();
    E.temaOjo = new MutationObserver(() => { if (!E.mapa) return; const antes = E.ultima; E.mapa.setStyle(tema()); E.mapa.once("styledata", () => setTimeout(() => { capas(); if (antes) antes(); }, 60)); });
    E.temaOjo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
  }
  const centro = () => { const p = E.mapa.getCenter(); return { lat: p.lat, lon: p.lng }; };
  function clicMapa(ev) {
    if (E.viaje) return;
    const l = { lat: ev.lngLat.lat, lon: ev.lngLat.lng }, q = E.mapa.queryRenderedFeatures([[ev.point.x - 8, ev.point.y - 8], [ev.point.x + 8, ev.point.y + 8]], { layers: ["cerradas", "paraderos", "estaciones"].filter(x => E.mapa.getLayer(x)) })[0];
    if (E.toca) return E.toca(l);
    if (E.vista === "rutas" && !E.pide) {
      const o = E.mapa.queryRenderedFeatures([[ev.point.x - 7, ev.point.y - 7], [ev.point.x + 7, ev.point.y + 7]], { layers: ["otras"] })[0];
      if (o && o.properties.i != null) { E.op = o.properties.i; E.abierta = -1; return pintarRutas(); }
      if (globo) return quitarGlobo();
      if (q && q.layer.id !== "cerradas") return verParadero(q.properties.s);
      const z = enLugar(ev); if (z) return pedir("elLugar", { i: z.properties.i }).then(globoPunto);
      return globoPunto(l);
    }
    const h = E.hallados && E.mapa.queryRenderedFeatures([[ev.point.x - 10, ev.point.y - 10], [ev.point.x + 10, ev.point.y + 10]], { layers: ["hallazgos"] })[0];
    if (h) return verLugar(E.hallados[h.properties.i]);
    if (q && q.layer.id === "cerradas") return abrirCalle(q.properties.i);
    if (q && !E.pide) return verParadero(q.properties.s);
    const z = enLugar(ev); if (z) return pedir("elLugar", { i: z.properties.i }).then(x => { if (E.pide) { const f = E.pide; E.pide = null; return f(x); } verLugar(x); });
    pedir("queHay", Object.assign({ t: ahora().min * 60 }, l)).then(x => { if (E.pide) { const f = E.pide; E.pide = null; return f(x); } verLugar(x, x); }).catch(() => {});
  }

  const enLugar = ev => E.mapa.getLayer("lugares") && E.mapa.queryRenderedFeatures([[ev.point.x - 6, ev.point.y - 6], [ev.point.x + 6, ev.point.y + 6]], { layers: ["lugares"] })[0];
  /* tocaste una micro que va andando */
  function verMicro(b, v) {
    if (!b) return; quitarGlobo(); const n = nodo(`<div class="rt-globo"><b><em class="rt-linea" style="background:${b.color};color:${b.texto}">${esc(b.n)}</em> hacia ${esc(b.hacia)}</b><small>Patente ${esc(b.pat)} · ${b.m > 60 ? MicrosVivo.lejos(b.m) + " de " : "pasando por "}${esc(b.en)}</small><small class="rt-hace">Su GPS es de hace ${Math.max(5, Math.round(b.hace / 5) * 5)} s: se calcula dónde va</small><button type="button" data-g="arriba">🚌 Voy en esta micro</button>${E.viaje ? "" : '<button type="button" data-g="rec">Ver todo el recorrido</button>'}</div>`);
    globo = new maplibregl.Popup({ closeButton: false, offset: 16, maxWidth: "240px", className: "rt-pop" }).setLngLat([b.lon, b.lat]).setDOMContent(n).addTo(E.mapa); if (v) v.globo = globo;
    n.onclick = async e => { const q = e.target.closest("[data-g]"); if (!q) return; if (q.dataset.g === "arriba") { quitarGlobo(); return subirse(b, true); } const l = await pedir("buscar", { q: b.n }), x = l.find(y => y.tipo === "recorrido" && y.ruta === b.n); quitarGlobo(); if (x) verRecorrido(x.i, b.hacia); };
  }

  /* ---------- un lugar ---------- */
  const pasan = (p, n = 6) => p.pasan.slice(0, n).map(x => `<em class="rt-linea" style="background:${x.color};color:${x.texto}" title="${esc("Hacia " + x.hacia)}">${esc(x.n)}</em>`).join("") + (p.pasan.length > n ? `<small>+${p.pasan.length - n}</small>` : "");
  async function verLugar(l, ya) {
    parar(); entrar("lugar:" + l.nom + l.lat, () => verLugar(l, ya)); E.vista = "lugar"; E.lugar = l; recordar(l); poner("ruta", []); poner("otras", []); poner("puntos", []); poner("textos", []); quitarGlobo(); quitarMancha(); marca("A"); marca("B"); [0, 1, 2].forEach(i => marca("P" + i)); marca("pin", l, "pin");
    centrar(l, l.ok === "exacta" || l.ok === "tuya" ? 17 : l.ok === "aprox" ? 16.4 : 15); const es = elMio(l);
    const pintar = x => {
      const c = cuerpo(`<div class="rt-ficha"><h3>${esc(l.nom)}</h3><p>${esc(l.sub || (x && x.sub) || "")}${l.dir ? " · " + esc(l.dir) : ""}</p>${horario(l)}${l.ok ? `<p class="rt-sello">${certeza(l)} ${esc(l.nota || "")}${l.clave ? ` <button type="button" class="rt-link" data-l="arreglar">¿No es justo ahí? Muévela</button>` : ""}</p>` : ""}
        ${E.B ? `<div class="rt-enviaje"><small>Tu viaje a <b>${esc(E.B.nom)}</b></small><button type="button" class="btn" data-l="destino">Ir aquí en vez</button><button type="button" class="btn" data-l="salir">Salir de aquí</button>${E.paradas.length < 3 ? '<button type="button" class="btn" data-l="parada">Pasar por aquí</button>' : ""}<button type="button" class="rt-link" data-l="volver">Volver al viaje</button></div>` : ""}
        <div class="rt-bts"><button type="button" class="btn-aero" data-l="ir">${glifo("g-flecha", "")} Cómo llegar</button><button type="button" class="btn" data-l="mandar">${glifo("g-enviar", "")} Mandar a un chat</button><button type="button" class="btn" data-l="estrella" aria-pressed="${!!es}">${es ? "★ " + esc(es.nom) : "☆ Guardar"}</button></div>
        ${x && x.paraderos.length ? `<h4>Qué pasa por aquí</h4><div class="rt-lista">${x.paraderos.map((p, i) => `<button type="button" class="rt-fila" data-par="${i}"><span class="rt-fi">${p.tipo ? "Ⓜ" : glifo("g-lugar", "")}</span><span><b>${esc(p.nom)}</b><small>${p.cod ? esc(p.cod) + " · " : ""}a ${largo(p.m)}</small><span class="rt-pasan">${pasan(p)}</span></span></button>`).join("")}</div>` : ""}
        ${l.lug ? `<p class="rt-fuente">${esc(deDonde(l))} <button type="button" class="rt-link" data-l="noesta">¿Ya no está, o cambió?</button></p>` : ""}<button type="button" class="rt-link" data-l="cerrada">🚧 Por esta calle no se puede pasar</button></div>`);
      if (!c) return;
      c.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.par) return verParadero(x.paraderos[+b.dataset.par].stop); const q = b.dataset.l;
        if (q === "ir") irA(l); else if (q === "volver") { if (Object.keys(E.res).length < 4) viajar(); else { E.vista = "rutas"; marca("pin"); pintarRutas(true); } } else if (q === "salir") { E.A = l; viajar(); } else if (q === "destino") { E.B = l; viajar(); } else if (q === "parada") agregarParada(l); else if (q === "mandar") mandar(l); else if (q === "cerrada") cerrarCalle(l); else if (q === "noesta") corregir(l, b);
        else if (q === "estrella") editarLugar(es || { ico: "estrella", nom: l.tipo === "lugar" ? l.nom : "", dir: l.nom + (l.sub ? ", " + l.sub.split(" · ")[0] : ""), lat: l.lat, lon: l.lon });
        else if (q === "arreglar") { const m = marcas.pin; movible(m); b.replaceWith("Arrastra la aguja hasta el lugar exacto…"); m.on("dragend", () => { const p = m.getLngLat(), a = mio.get("arregladas", {}); a[l.clave] = { lat: +p.lat.toFixed(6), lon: +p.lng.toFixed(6) }; const k = Object.keys(a); if (k.length > 300) delete a[k[0]]; mio.set("arregladas", a); aviso("Anotado: la próxima vez «" + l.nom + "» va a salir ahí"); verLugar(arreglada(l)); }); } };
    };
    pintar(ya); if (!ya) pedir("queHay", { lat: l.lat, lon: l.lon, t: ahora().min * 60 }).then(x => { if (E.lugar === l && E.vista === "lugar") pintar(x); }).catch(() => {});
  }
  /* abierto o cerrado a esta hora, si se sabe */
  const CIERRA = { super: 1, tienda: 1, mall: 1, belleza: 1, auto: 1 }; /* ley 19.973: el comercio cierra en los irrenunciables. Restaurantes, cines, bencineras y farmacias de turno, no */
  function horario(l) {
    const fer = Feriados.es(), h = l.abre && LugaresMapa.abierto(l.abre), hoy = fer && `Hoy es feriado${Feriados.irrenunciable() ? " irrenunciable" : ""} (${esc(fer)})`;
    if (fer && Feriados.irrenunciable() && (CIERRA[l.cl] || l.cl === "farmacia")) return `<p class="rt-abre no">${hoy}: ${l.cl === "farmacia" ? "solo abren las farmacias de turno" : "casi todo el comercio cierra"}.</p>`;
    if (!h) return ""; return `<p class="rt-abre ${h.ab ? (h.pronto || h.duda ? "luego" : "si") : "no"}">${h.siempre ? "Abierto las 24 horas" : h.ab ? (h.pronto ? "Cierra luego, a las " : "Abierto · cierra a las ") + h.a : "Cerrado" + (h.a ? " · abre " + (h.dia ? h.dia + " " : "") + "a las " + h.a : "")}${h.duda ? "<br>" + hoy + ": puede cambiar." : ""}</p>`; }
  const deDonde = l => (l.fu === 3 ? "Lo corregiste tú." : l.fu === 1 ? "Está en la lista de locales de la misma cadena (dic. 2026)." : l.fu === 2 ? "Sin confirmar: puede haber cerrado o cambiado." : l.viejo ? `Dato de ${l.anio}, y nadie más lo confirma.` : `OpenStreetMap, revisado en ${l.anio}.`);
  /* lo que tú sabes manda: si un lugar cerró o cambió de nombre, se arregla aquí mismo y queda en tu equipo */
  function corregir(l, b) {
    const f = nodo(`<form class="rt-corrige"><label>¿Qué hay ahora?<input maxlength="60" placeholder="Déjalo vacío si ya no hay nada" value=""></label><button type="submit" class="btn">Guardar</button></form>`); b.closest("p").replaceWith(f); $("input", f).focus();
    f.onsubmit = async e => { e.preventDefault(); const n = $("input", f).value.trim(), c = mio.get("corregidos", {}); c[l.lug] = n || null; const k = Object.keys(c); if (k.length > 500) delete c[k[0]]; mio.set("corregidos", c); await pedir("corregir", { corregidos: c }); verLugares(); if (n) { aviso("Listo: en tu mapa ahora dice «" + n + "»"); E.pila.pop(); verLugar(Object.assign({}, l, { nom: n, fu: 3, abre: "" })); } else { aviso("Listo: ya no sale en tu mapa"); atras(); } };
  }
  /* lo que viene al paradero ahora mismo, y debajo lo que dice el horario */
  function filasVivas(p, r) {
    const d = r && r[p.cod], hay = new Map(), sin = x => x.toLowerCase();
    if (d && !d.falla) d.servicios.forEach(x => { const k = sin(x.n), y = hay.get(k); if (!y || x.micros.length) hay.set(k, x); });
    const l = p.pasan.map(x => ({ x, v: hay.get(sin(x.n)) })); hay.forEach((v, k) => { if (!l.some(y => sin(y.x.n) === k)) l.push({ x: { n: v.n, color: v.color || "#5d6875", texto: "#fff", hacia: v.hacia }, v }); });
    const m = y => (y.v && y.v.micros[0] ? (y.v.micros[0].max ? (y.v.micros[0].min + y.v.micros[0].max) / 2 : y.v.micros[0].min + 5) + y.v.micros[0].m / 1e5 : y.v && y.v.aviso ? 900 : 500 + (y.x.cada || 9e4) / 600);
    return l.sort((a, b) => m(a) - m(b)).map(({ x, v }) => { const a = v && v.micros[0], z = v && v.micros[1]; return `<li${a ? ' class="viva"' : ""}><em class="rt-linea" style="background:${x.color};color:${x.texto}">${esc(x.n)}</em><span>${esc(x.hacia)}${a ? `<small>${MicrosVivo.lejos(a.m)} · ${esc(a.pat)}${z ? " · la otra, en " + MicrosVivo.llega(z) : ""}</small>` : v && v.aviso ? `<small class="ojo">${esc(v.aviso)}</small>` : ""}</span><b>${a ? MicrosVivo.llega(a) : d && !d.falla && hay.size && v ? "no viene ninguna" : x.cada ? "cada " + dura(x.cada) : "ahora no pasa"}</b></li>`; }).join("");
  }
  const pieVivo = (r, falla) => (r && !falla ? "● En vivo, de red.cl. Se actualiza solo." : falla === "sin" ? "Entra a tu servidor de Aló! para ver las micros en vivo. Esto es la frecuencia oficial." : falla === "viejo" ? "Tu servidor se está poniendo al día: en un rato salen las micros en vivo." : falla ? "red.cl no está dando los datos en vivo ahora. Esto es la frecuencia oficial." : "Preguntando qué viene…");
  const conViaje = () => (E.B ? `<div class="rt-enviaje"><small>Tu viaje a <b>${esc(E.B.nom)}</b></small><button type="button" class="rt-link" data-l="volver">Volver al viaje</button></div>` : "");
  const alViaje = () => { while (E.pila.length && E.pila[E.pila.length - 1].k !== "rutas") E.pila.pop(); if (E.pila.length) volverA(); else viajar(); };
  async function verParadero(s) {
    entrar("paradero:" + s, () => verParadero(s)); const p = await pedir("paradero", { s, t: ahora().min * 60 }); parar(); quitarGlobo(); E.vista = "lugar"; E.lugar = p; marca("pin", p, "pin"); E.mapa.easeTo({ center: [p.lon, p.lat], zoom: Math.max(15.5, E.mapa.getZoom()), duration: 400 });
    const l = { nom: (p.tipo === 1 ? "Metro " : p.tipo ? "Estación " : "") + p.nom, sub: p.cod || "", lat: p.lat, lon: p.lon };
    const c = cuerpo(`<div class="rt-ficha"><h3>${esc(l.nom)}</h3><p>${p.cod ? "Paradero " + esc(p.cod) : "Estación"} · lo que pasa a esta hora</p>${conViaje()}<div class="rt-bts"><button type="button" class="btn-aero" data-l="ir">${glifo("g-flecha", "")} Cómo llegar</button><button type="button" class="btn" data-l="mandar">${glifo("g-enviar", "")} Mandar</button></div>
      <ul class="rt-horas">${filasVivas(p) || "<li>No hay datos de este paradero.</li>"}</ul><p class="rt-pie rt-envivo">${p.tipo ? "Es la frecuencia oficial de la línea." : pieVivo()}</p></div>`, p.tipo || !p.cod ? null : { cods: [p.cod], listo: (r, b, falla) => { const u = $r(".rt-horas"); if (!u) return; u.innerHTML = filasVivas(p, r); const q = $r(".rt-envivo"); q.textContent = pieVivo(r, falla); q.classList.toggle("si", !!r && !falla);
      /* la primera vez se abre un poco, para que veas la que viene (si no te moviste ya) */
      const y = r && r[p.cod], prox = y && !y.falla && (y.servicios || []).reduce((a, x) => a.concat(x.micros), []).sort((x, w) => x.m - w.m)[0], z = prox && b.find(x => x.pat === prox.pat); if (z && prox.m < 3500 && !p.visto) { p.visto = true; const m = E.mapa.getCenter(); if (Math.hypot((m.lng - p.lon) * DX, (m.lat - p.lat) * DY) < 60) encuadrar([[p.lon, p.lat], [z.lon, z.lat]]); } } });
    if (!c) return; c.onclick = e => { const b = e.target.closest("[data-l]"); if (!b) return; if (b.dataset.l === "mandar") return mandar(l); if (b.dataset.l === "volver") return alViaje(); irA(l); };
  }
  async function verRecorrido(i, hacia) {
    entrar("recorrido:" + i, () => verRecorrido(i, hacia)); const r = await pedir("recorrido", { i, t: ahora().min * 60 }); parar(); E.vista = "lugar"; let s = Math.max(0, r.sentidos.findIndex(x => x.hacia === hacia));
    const pintar = async () => {
      const cods = r.tipo ? [] : await pedir("preguntarA", { i, hacia: r.sentidos[s].hacia }).catch(() => []);
      const d = r.sentidos[s]; E.ultima = () => { poner("ruta", [linea(d.linea, { c: r.color })]); poner("puntos", d.en.map(p => ({ type: "Feature", properties: { c: r.color }, geometry: { type: "Point", coordinates: [p[0], p[1]] } }))); };
      E.ultima(); poner("otras", []); marca("pin"); encuadrar(d.linea);
      const c = cuerpo(`<div class="rt-ficha"><h3><em class="rt-linea" style="background:${r.color};color:${r.texto}">${esc(r.nom)}</em> ${esc(r.largo)}</h3><div class="rt-bts">${r.sentidos.map((x, k) => `<button type="button" class="btn" data-s="${k}" aria-pressed="${k === s}">Hacia ${esc(x.hacia)}</button>`).join("")}</div><p>${d.cada ? "A esta hora pasa cada " + dura(d.cada) : "A esta hora no pasa"} · de punta a punta ${dura(d.min * 60)} · ${d.en.length} ${r.tipo ? "estaciones" : "paraderos"}</p>${r.tipo ? "" : `<p class="rt-pie rt-envivo">${pieVivo()}</p>`}<ol class="rt-paradas" style="--c:${r.color}">${d.en.map((p, k) => `<li><button type="button" data-p="${k}">${esc(p[2])}</button></li>`).join("")}</ol></div>`, { cods, solo: r.nom, hacia: d.hacia, listo: (x, b, falla) => { const q = $r(".rt-envivo"); if (!q) return; q.textContent = x && !falla ? (b.length ? `● En vivo: ${b.length} ${b.length === 1 ? "micro va" : "micros van"} en camino. Míralas en el mapa.` : "● En vivo: ahora no va ninguna.") : pieVivo(x, falla); q.classList.toggle("si", !!x && !falla); } });
      if (!c) return; c.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.s) { s = +b.dataset.s; hacia = r.sentidos[s].hacia; pintar(); } else if (b.dataset.p) { const p = d.en[+b.dataset.p]; E.mapa.easeTo({ center: [p[0], p[1]], zoom: 15.5 }); } };
    };
    pintar();
  }

  /* ---------- cómo llegar ---------- */
  /* 0.9.14.2 · qué día es para el transporte: un feriado anda como domingo. mas: 1 es mañana (elegiste una hora que hoy ya pasó) */
  const elDia = mas => { const d = new Date(); d.setDate(d.getDate() + mas); return { dia: Feriados.dia(d), feriado: Feriados.es(d), mas }; };
  function ahora() { const d = new Date(); return Object.assign({ min: d.getHours() * 60 + d.getMinutes() }, elDia(0)); }
  const cuando = () => { const a = ahora(); return E.hora == null ? a : Object.assign({ min: E.hora }, elDia(E.hora < a.min - 5 ? 1 : 0)); };
  const COLOR = { auto: "#1e88ff", bici: "#29a634", pie: "#1565c0" };
  async function buscarRutas(quieto) {
    if (!E.B) return;
    if (!E.A) { const y = E.yo || await dondeEstoy().catch(() => null); if (y && cubre(y)) E.A = Object.assign({ tipo: "yo", nom: "Donde estoy" }, y); }
    if (!E.A) { E.res = {}; pintarRutas(); return; }
    quitarGlobo();
    E.cerca = Math.round(Math.hypot((E.A.lat - E.B.lat) * 111000, (E.A.lon - E.B.lon) * 93000));
    recordar(E.B);
    const n = ++E.turno, k = cuando(), quien = mio.get("quien", "adulto"), viaje = [E.A.lat, E.A.lon, E.B.lat, E.B.lon].join(); if (E.deViaje !== viaje) { E.deViaje = viaje; E.sinEstas = []; } E.mas = 0; E.res = {}; E.op = 0; E.abierta = E.porque = E.comparo = -1; pintarRutas();
    /* primero lo que elegiste, y altiro los demás para comparar tiempos */
    const orden = E.cerca < 2500 ? ["pie", "micro", "auto", "bici"] : ["micro", "auto", "bici", "pie"];
    for (const m of (E.modo === "mejor" ? orden : [E.modo].concat(orden.filter(x => x !== E.modo)))) {
      const r = await rutaCon(m, k, quien).catch(e => ({ error: e.message }));
      if (n !== E.turno || E.vista !== "rutas" || !caja) return;
      E.res[m] = r; if (m === "micro") guardarBase(r); const todo = Object.keys(E.res).length;
      pintarRutas(!quieto && (m === E.modo || (E.modo === "mejor" && (todo === 1 || todo === 4))));
    }
  }
  /* 0.9.12.1 · la persona manda: qué medios usar, qué micro no quiere, y más formas de ir. Solo se recalcula la micro; lo demás queda como estaba */
  const MEDIOS = [["bus", "Micro"], ["metro", "Metro"], ["tren", "Tren"]], misMedios = () => { const l = mio.get("medios", null); return Array.isArray(l) && l.length ? l : MEDIOS.map(x => x[0]); };
  async function otrasFormas(cambio) {
    if (cambio) cambio(); const n = ++E.turno, faltan = ["pie", "auto", "bici"].filter(m => !E.res[m]); E.op = 0; E.abierta = -1; delete E.res.micro; E.modo = E.modo === "mejor" ? "mejor" : "micro"; pintarRutas();
    for (const m of ["micro"].concat(faltan)) { const r = await rutaCon(m, cuando(), mio.get("quien", "adulto")).catch(e => ({ error: e.message })); if (n !== E.turno || E.vista !== "rutas" || !caja) return; E.res[m] = r; pintarRutas(m === "micro"); }
  }
  /* 0.9.13 · la mejor de este viaje sin sacar ninguna micro: con ella se compara cuando vas sacando y quedan las raras */
  const esteViaje = () => [E.A, E.B].map(p => (p ? p.lat.toFixed(4) + "," + p.lon.toFixed(4) : "")).join("|") + (E.hora == null ? "" : "|" + E.hora), sinSacar = () => !(E.sinEstas || []).length && misMedios().length === MEDIOS.length;
  const guardarBase = r => { if (r && r.ops && r.ops[0] && r.ops[0].tramos && sinSacar() && !E.paradas.length) E.base = { k: esteViaje(), o: r.ops[0] }; }, laBase = () => (E.base && E.base.k === esteViaje() && !sinSacar() ? E.base.o : null);
  /* de la partida al destino pasando por las paradas: un pedazo después del otro, contando la hora a la que llegas a cada una */
  async function rutaCon(m, k, quien) {
    const l = [E.A].concat(E.paradas, [E.B]), partes = []; let min = k.min, dia = k.dia, mas = k.mas || 0;
    for (let i = 0; i < l.length - 1; i++) {
      const p = x => ({ lat: x.lat, lon: x.lon, nom: x.nom }), r = await pedir("ruta", { A: p(l[i]), B: p(l[i + 1]), modo: m, min, dia, quien, sinTag: mio.get("sinTag", false), medios: misMedios(), sinEstas: E.sinEstas || [], mas: E.mas || 0 });
      if (l.length === 2 || r.error) return r;
      const o = r.ops[0]; partes.push(o); min += Math.ceil((o.t1 ? o.t1 - min * 60 : o.seg) / 60); if (min >= 1440) { min -= 1440; dia = elDia(++mas).dia; }
    }
    return { ops: [juntarPartes(partes, l)] };
  }
  function juntarPartes(partes, l) {
    const s = c => partes.reduce((a, o) => a + (o[c] || 0), 0), o = Object.assign({}, partes[0], { seg: s("seg"), m: s("m"), pie: s("pie"), tag: s("tag"), litros: partes[0].litros == null ? undefined : Math.round(s("litros") * 10) / 10, t1: partes[partes.length - 1].t1 });
    if (partes[0].precio) o.precio = { total: partes.reduce((a, x) => a + ((x.precio || {}).total || 0), 0), aparte: partes.some(x => (x.precio || {}).aparte) };
    if (partes[0].tramos) o.tramos = partes.reduce((a, x, i) => a.concat(x.tramos, i < partes.length - 1 ? [{ tipo: "parada", nom: l[i + 1].nom, linea: [], seg: 0, m: 0 }] : []), []);
    else { o.linea = []; o.pasos = []; partes.forEach((x, i) => { const z = Math.max(0, o.linea.length - (i ? 1 : 0)); o.linea = o.linea.concat(i ? x.linea.slice(1) : x.linea); o.pasos = o.pasos.concat(x.pasos.map(p => Object.assign({}, p, { i: p.i + z }, p.que === "llegar" && i < partes.length - 1 ? { parada: l[i + 1].nom } : {}))); }); }
    return o;
  }
  /* «Mejor»: la mejor forma de cada modo, ordenadas como lo pensaría una persona (estacionar cuesta, caminar 10 minutos no es nada) */
  function mejores() {
    const deUno = m => { const l = (E.res[m] || {}).ops || []; if (m !== "micro" || l.length < 2) return l.slice(0, 1); const que = o => (o.tramos || []).some(t => t.tipo === "metro" || t.tipo === "tren"), a = l[0]; return [a].concat(l.filter(o => o !== a && que(o) !== que(a) && o.seg < a.seg * 1.8 + 600).slice(0, 1), l.filter(o => o !== a && que(o) === que(a) && o.seg < a.seg * 1.4 + 300).slice(0, 1)); };
    const l = Object.keys(MODOS).reduce((a, m) => a.concat(deUno(m).map(o => Object.assign({}, o, { m0: m }))), []).filter(o => o && !(o.m0 === "micro" && o.tramos && !o.tramos.some(t => t.ruta)) && !(o.m0 === "pie" && o.seg > 5400) && !(o.m0 === "bici" && o.seg > 7200));
    if (!l.length) return l;
    const vale = o => o.seg + { auto: 360, micro: 0, bici: 240, pie: o.seg < 1080 ? -600 : 120 }[o.m0], rapido = Math.min(...l.map(o => o.seg));
    l.sort((a, b) => vale(a) - vale(b)); l.forEach((o, i) => { o.sellos = (o.sellos || []).filter(s => /^S/.test(s)).slice(0, 1); if (!i) o.sellos.push("Te conviene"); if (o.seg === rapido && l.length > 1) o.sellos.push("Más rápido"); o.sellos.reverse(); if (o.m0 === "pie") o.sellos.push("Gratis"); });
    return l;
  }
  const opciones = () => (E.modo === "mejor" ? mejores() : ((E.res[E.modo] || {}).ops || []));
  const medio = c => c[Math.floor(c.length / 2)];
  /* los letreritos sobre la línea: cuánto caminas en cada pedazo y qué micro es */
  function textosDe(op) {
    const claro = !oscuro(), pie = claro ? "#0b57b8" : "#8fd2ff", T = (t, p, c) => ({ type: "Feature", properties: { t, c }, geometry: { type: "Point", coordinates: p } });
    if (!op.tramos) return op.linea.length ? [T(dura(op.seg) + (op.modo === "pie" ? " a pie" : ""), medio(op.linea), op.modo === "pie" ? pie : claro ? "#1b2733" : "#fff")] : [];
    return op.tramos.filter(t => t.linea.length > 1 && (t.ruta || t.m > 60)).map(t => T(t.ruta ? t.ruta : dura(t.seg) + " a pie", medio(t.linea), t.ruta ? (claro ? "#1b2733" : "#fff") : pie));
  }
  const lineasDe = op => (op.tramos ? op.tramos.filter(t => t.linea.length > 1).map(t => linea(t.linea, t.tipo === "pie" ? { p: 1 } : { c: t.color })) : [linea(op.linea, op.modo === "pie" ? { p: 1 } : { c: COLOR[op.modo] })]);
  function dibujar(encuadre) {
    const ops = opciones(), op = ops[E.op];
    marcaViva("A", E.A, x => { E.A = x; }); marcaViva("B", E.B, x => { E.B = x; });
    [0, 1, 2].forEach(i => { const p = E.paradas[i]; if (p) marcaViva("P" + i, p, x => { E.paradas[i] = x; }, String(i + 1)); else marca("P" + i); }); quitarMancha();
    E.ultima = () => {
      poner("otras", ops.reduce((a, x, i) => (i === E.op ? a : a.concat((x.tramos ? x.tramos.filter(t => t.linea.length > 1).map(t => t.linea) : [x.linea]).map(z => linea(z, { i })))), []));
      poner("textos", op ? textosDe(op) : []);
      poner("ruta", op ? lineasDe(op) : []);
      poner("puntos", op && op.tramos ? op.tramos.filter(t => t.en && t.en.length).reduce((a, t) => a.concat([t.en[0], t.en[t.en.length - 1]].map(p => ({ type: "Feature", properties: { c: t.color }, geometry: { type: "Point", coordinates: [p[0], p[1]] } }))), []) : []);
    };
    E.ultima();
    if (encuadre && op) encuadrar(lineasDe(op).reduce((a, f) => a.concat(f.geometry.coordinates), []));
  }
  const minimo = m => { if (m === "mejor") { const l = mejores(); return l.length ? dura(l[0].seg) : Object.keys(E.res).length === 4 ? "—" : "…"; } const r = E.res[m]; return r ? (r.ops ? dura(Math.min(...r.ops.map(o => o.seg))) : "—") : "…"; };
  const QUIEN = { adulto: "Tarifa normal", estudiante: "TNE (media y superior)", basica: "TNE básica", mayor: "bip! Adulto Mayor" };
  /* la primera micro del viaje elegido: a qué paradero preguntarle y cuánto te demoras en llegar ahí */
  function microDe(op, desde = 0) { let pie = 0; for (const [i, t] of (op && op.tramos || []).entries()) { if (i < desde) continue; if (t.tipo === "pie") pie += t.seg; else if (t.ruta) return t.tipo === "bus" && t.cod ? { t, i, pie } : null; } return null; }
  function textoVivo(q, r) {
    const d = r && r[q.t.cod]; if (!d || d.falla) return ""; const x = d.servicios.filter(y => y.n.toLowerCase() === q.t.ruta.toLowerCase()), con = x.find(y => y.micros.length); if (!con) return x.length ? (x[0].aviso ? "⚠ " + x[0].aviso : "Ahora no viene ninguna " + q.t.ruta) : "";
    const m = q.pie / 60, a = con.micros.find(b => (b.max || b.min) + .5 >= m); return a ? `la ${q.t.ruta} llega en ${MicrosVivo.llega(a)} (${MicrosVivo.lejos(a.m)})${a !== con.micros[0] ? "; la de antes no la alcanzas" : ""}` : `la que viene (${MicrosVivo.llega(con.micros[0])}) no la alcanzas caminando`;
  }
  const ponerVivo = q => (r, b, falla) => { const e = $r(".rt-op.act .rt-vivo"); if (!e) return; const t = falla ? "" : textoVivo(q, r); e.textContent = t && !t.startsWith("⚠") ? "● En vivo: " + t : t; e.hidden = !t; };
  function pintarRutas(encuadre) {
    entrar("rutas", viajeDe());
    const mj = E.modo === "mejor", lm = mj ? mejores() : null, r = mj ? (lm.length ? { ops: lm } : Object.keys(E.res).length === 4 ? { error: "no-hay" } : null) : E.res[E.modo], k = cuando(), inicio = k.min * 60;
    const punto = (id, ico, nom, tit) => `<div class="rt-pto"><button type="button" data-de="${id}" title="${tit}">${ico}<span>${esc(nom)}</span><em aria-hidden="true">✎</em></button>${id[0] === "P" ? `<button type="button" class="rt-quitar" data-quitar="${id[1]}" aria-label="Quitar esta parada" title="Quitar">✕</button>` : ""}</div>`;
    const c = cuerpo(`<div class="rt-ab">${punto("A", '<i class="rt-pa"></i>', E.A ? E.A.nom : "¿Desde dónde?", "Cambiar de dónde sales")}${E.paradas.map((p, i) => punto("P" + i, `<i class="rt-pp">${i + 1}</i>`, p.nom, "Cambiar esta parada")).join("")}${punto("B", '<i class="rt-pb"></i>', E.B.nom, "Cambiar a dónde vas")}<button type="button" class="rt-dar" data-l="vuelta" aria-label="Dar vuelta el viaje" title="Dar vuelta el viaje">⇅</button>
        <p class="rt-tip">${E.paradas.length < 3 ? '<button type="button" class="rt-link" data-l="parada">＋ Agregar parada</button> · ' : ""}También puedes arrastrar las marcas del mapa.</p></div>
      <div class="rt-modos" role="tablist">${["mejor"].concat(Object.keys(MODOS)).map(m => `<button type="button" role="tab" aria-selected="${m === E.modo}" data-modo="${m}" title="${m === "mejor" ? "La mejor forma de ir" : MODOS[m][0]}">${icoModo(m)}<b>${minimo(m)}</b></button>`).join("")}</div>
      <div class="rt-cuando"><label>Salir <input type="time" value="${reloj(inicio)}" aria-label="Hora de salida"></label>${E.hora == null ? "<span>ahora</span>" : (k.mas ? "<span>mañana</span>" : "") + '<button type="button" class="rt-link" data-l="ahora">Volver a ahora</button>'}${k.feriado ? `<em class="rt-fer">${k.mas ? "Mañana" : "Hoy"} es feriado: ${esc(k.feriado)}</em>` : ""}${E.modo === "micro" || mj ? `<select aria-label="Cómo pagas">${Object.entries(QUIEN).map(([v, t]) => `<option value="${v}"${v === mio.get("quien", "adulto") ? " selected" : ""}>${t}</option>`).join("")}</select>` : ""}</div>
      ${E.A && (E.modo === "micro" || mj) ? `<div class="rt-medios" role="group" aria-label="En qué quieres ir">${MEDIOS.map(([m, t]) => `<button type="button" data-medio="${m}" aria-pressed="${misMedios().includes(m)}">${t}</button>`).join("")}${(E.sinEstas || []).map(x => `<button type="button" class="sin" data-con="${esc(x)}" title="Volver a considerarla">Sin la ${esc(x)} ✕</button>`).join("")}</div>` : ""}
      ${!E.A ? '<p class="rt-ayuda">No sé dónde estás. Toca «¿Desde dónde?» y escribe una dirección, o toca el punto en el mapa.</p>' : !r ? '<div class="rt-calcula"><span class="vista-progreso lenta"><i></i></span><small>Buscando el mejor camino…</small></div>' : r.error ? `<p class="rt-ayuda">${E.cerca < 160 ? "Ya estás ahí: queda a unos " + Math.max(10, Math.round(E.cerca / 10) * 10) + " metros." : r.error === "al-lado" ? "Está tan cerca que para tomar la micro caminarías más que yendo a pie." : r.error === "no-hay" ? (misMedios().length < 3 || (E.sinEstas || []).length ? "Con lo que elegiste arriba no hay forma de llegar a esa hora. Prende otro medio." : "No hay forma de llegar así a esa hora.") : r.error === "origen" || r.error === "destino" ? "No hay una calle cerca del " + r.error + "." : "No se pudo calcular: " + esc(r.error)}</p>` : r.ops.map((o, i) => tarjeta(o, i, inicio, r)).join("")}
      ${r && r.ops && E.modo === "micro" ? '<div class="rt-bts rt-masf"><button type="button" class="btn" data-l="mas">Más formas de ir</button></div>' : mj && E.res.micro && (E.res.micro.ops || []).length > 1 ? `<div class="rt-bts rt-masf"><button type="button" class="btn" data-modo="micro">Ver las ${E.res.micro.ops.length} formas en micro y Metro</button></div>` : ""}
      ${r && r.ops ? `<p class="rt-pie">${E.modo === "micro" ? "Horarios y frecuencias oficiales " + Feriados.nombre(k.dia, k.feriado) + " (Red, " + esc(deCuando(E.info.feed)) + "). " + (E.info.precios && !vencidos() ? "Precios revisados el " + dma(E.info.precios.revisado) + "." : "") : E.modo === "auto" ? "El tiempo cuenta el taco normal de esa hora, no el de este minuto. Respeta sentidos, giros prohibidos, calles privadas y las que cierran por horario." : ""}${vencidos() && r.ops.some(o => o.precio) ? ` <b class="rt-ojop">Los pasajes son los que valían hasta el ${dma(E.info.precios.vale_hasta)} y pueden haber subido:</b> <a href="${esc(E.info.precios.fuente)}" target="_blank" rel="noopener">míralos en red.cl</a>.` : ""}</p>` : ""}`);
    if (!c) return; verMicros(true);
    c.onclick = e => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if (d.porque != null) { E.porque = E.porque === E.op ? -1 : E.op; return pintarRutas(); }
      if (d.comparar != null) { E.comparo = E.comparo === E.op ? -1 : E.op; return pintarRutas(); }
      if (d.elegir != null) { const l = opciones(), o = l[E.op], rv = rivalDe(o, l, juicioDe(o, l)), k = l.indexOf(rv); E.porque = E.comparo = -1; if (k >= 0) { E.op = k; return pintarRutas(true); } return otrasFormas(() => { E.sinEstas = []; E.mas = 0; mio.set("medios", null); }); }
      if (d.op) E.porque = E.comparo = -1;
      if (d.modo) { E.porque = E.comparo = -1; E.modo = d.modo; mio.set("como", E.modo); E.op = 0; E.abierta = -1; pintarRutas(true); }
      else if (d.de) elegirLugar(d.de === "A" ? "¿Desde dónde sales?" : d.de === "B" ? "¿A dónde vas?" : "¿Por dónde pasas?", x => { if (d.de[0] === "P") E.paradas[+d.de[1]] = x; else E[d.de] = x; viajar(); });
      else if (d.quitar) { E.paradas.splice(+d.quitar, 1); buscarRutas(); }
      else if (d.medio) { const l = misMedios(), z = l.includes(d.medio) ? l.filter(x => x !== d.medio) : l.concat(d.medio); if (!z.length) return aviso("Deja por lo menos uno prendido."); otrasFormas(() => { mio.set("medios", z); E.mas = 0; }); }
      else if (d.sin) otrasFormas(() => { E.sinEstas = (E.sinEstas || []).concat(d.sin); });
      else if (d.con) otrasFormas(() => { E.sinEstas = E.sinEstas.filter(x => x !== d.con); });
      else if (d.l === "mas") { const antes = (E.res.micro.ops || []).length; otrasFormas(() => { E.mas = (E.mas || 0) + 1; }).then(() => { const m = E.res.micro; if (m && m.ops && m.ops.length <= antes) aviso("Esas son todas las que tienen sentido a esta hora."); }); }
      else if (d.l === "parada") elegirLugar("¿Por dónde quieres pasar?", agregarParada);
      else if (d.op) { const i = +d.op; E.abierta = E.abierta === i ? -1 : i; E.op = i; pintarRutas(true); }
      else if (d.l === "vuelta") { [E.A, E.B] = [E.B, E.A || E.B]; E.paradas.reverse(); buscarRutas(); }
      else if (d.l === "ahora") { E.hora = null; buscarRutas(); }
      else if (d.l === "partir") empezarViaje(); else if (d.l === "ensayo") ensayar(); else if (d.l === "mandar") mandarViaje(); else if (d.paso) { const p = opActual().linea[+d.paso]; E.mapa.easeTo({ center: p, zoom: 17 }); } else if (d.tr) { const t = opActual().tramos[+d.tr]; if (t.linea.length) encuadrar(t.linea); }
    };
    $("input[type=time]", c).onchange = e => { const [h, m] = e.target.value.split(":").map(Number); if (!isNaN(h)) { E.hora = h * 60 + m; buscarRutas(); } };
    const s = $("select", c); if (s) s.onchange = () => { mio.set("quien", s.value); buscarRutas(); };
    dibujar(encuadre);
  }
  const opActual = () => opciones()[E.op];
  const pasosDe = m => (Math.round(m / .72 / 100) * 100).toLocaleString("es-CL"); /* un paso de adulto: unos 72 cm */
  const sello = t => (t.tipo === "pie" ? `<span class="rt-sp">${icoModo("pie")}<small>${Math.max(1, Math.round(t.seg / 60))}</small></span>` : `<em class="rt-linea" style="background:${t.color};color:${t.texto}">${t.tipo === "metro" ? "Ⓜ " : ""}${esc(t.ruta)}</em>`);
  /* 0.9.13 · ¿tiene sentido? (pedido de Vicente). Aló! no esconde ninguna ruta, pero dice lo que piensa: rojo si es incoherente, naranjo si da para pensarlo, y siempre un «¿Por qué?» */
  const TITULO = { mal: "Por qué no tiene mucho sentido", ojo: "Por qué pensarlo", bien: "Por qué conviene" };
  const juicioDe = (o, ops) => (window.Juicio && o.tramos && !E.paradas.length ? Juicio.mirar(o, { A: E.A, B: E.B, ops: ops.filter(x => x.tramos), base: laBase(), sin: E.sinEstas || [] }) : { nivel: "bien", frases: [] });
  const rivalDe = (o, ops, j) => (window.Juicio && o.tramos && !E.paradas.length ? Juicio.rival(o, (laBase() ? [laBase()] : []).concat(ops.filter(x => x.tramos)), j.nivel) : null);
  function luces(o, i, r, j) {
    const p = E.porque === i, boton = `<button type="button" class="rt-pq" data-porque aria-expanded="${p}">¿Por qué?</button>`;
    return (j.nivel === "mal" ? `<p class="rt-ojo mal"><i class="rt-al">!</i><span><b>Ruta incoherente,</b> pero tú eliges…</span>${boton}</p>` : o.aPie ? `<p class="rt-ojo">${icoModo("pie")}<span>A pie son <b>${dura(o.aPie)}</b> y así te demoras ${dura(o.seg)}. Pero tú mandas.</span>${boton}</p>` : j.nivel === "ojo" ? `<p class="rt-ojo"><i class="rt-al">!</i><span>${esc(j.frases[0])} Pero tú mandas.</span>${j.frases.length > 1 ? boton : ""}</p>` : "")
      + (p && j.frases.length ? `<div class="rt-razon ${j.nivel}"><b>${TITULO[j.nivel]}</b><ul>${j.frases.map(f => `<li>${esc(f)}</li>`).join("")}</ul></div>` : "");
  }
  function comparacion(o, rv) {
    const c = Juicio.comparar(o, rv), n = Juicio.queEs(rv), N = n.charAt(0).toUpperCase() + n.slice(1);
    return `<div class="rt-cmp"><table><thead><tr><td></td><th>Esta</th><th>${esc(N)}</th></tr></thead><tbody>${c.filas.map(([q, a, b, g]) => `<tr><td>${q}</td><td${g === "a" ? ' class="gana"' : ""}>${esc(a)}</td><td${g === "b" ? ' class="gana"' : ""}>${esc(b)}</td></tr>`).join("")}</tbody></table><p>${esc(c.frase)}</p><button type="button" class="btn-aero" data-elegir>Elegir ${esc(n)}</button></div>`;
  }
  /* 0.9.14.2 · los pasajes valen hasta una fecha (mapa/precios.json ▸ vale_hasta). Pasado ese día se dice, en vez de darlos por buenos */
  const dma = f => f.split("-").reverse().join("-");
  /* «V173.20261226» no le dice nada a nadie: «diciembre de 2026» */
  const deCuando = f => { const m = /(\d{4})(\d\d)\d\d$/.exec(f || ""); return m ? new Date(+m[1], m[2] - 1, 1).toLocaleDateString("es-CL", { month: "long", year: "numeric" }) : f || ""; };
  function vencidos() { const p = E.info && E.info.precios; if (!p || !p.vale_hasta) return false; const d = new Date(); d.setDate(d.getDate() + (cuando().mas || 0)); return Feriados.clave(d) > p.vale_hasta; }
  function tarjeta(o, i, inicio, r) {
    const ab = E.abierta === i, act = E.op === i, fin = o.t1 || inicio + o.seg, j = juicioDe(o, r.ops), rv = act ? rivalDe(o, r.ops, j) : null;
    const cab = o.tramos ? o.tramos.filter(t => t.tipo !== "espera" && t.tipo !== "parada" && !(t.tipo === "pie" && (t.m < 60 || t.dentro))).map(sello).join('<i class="rt-gt">›</i>') : `<span>${largo(o.m)}${o.sinTag ? " · sin TAG" : o.tag > 300 ? " · " + largo(o.tag) + " con TAG" : ""}${o.litros ? " · " + String(o.litros).replace(".", ",") + " L de bencina" : ""}</span>`;
    return `<article class="rt-op${act ? " act" : ""}"><button type="button" class="rt-cab" data-op="${i}" aria-expanded="${ab}">${o.m0 ? `<span class="rt-mj">${icoModo(o.m0)}</span>` : ""}<b class="rt-dur">${dura(o.seg)}</b><span class="rt-det">${o.sellos && o.sellos.length ? `<span class="rt-sellos">${o.sellos.map((s, q) => `<i class="${s === "Te conviene" ? "si" : ""}">${s}</i>`).join("")}</span>` : ""}<span class="rt-res">${cab}</span><small>Llegas a las ${reloj(fin)}${o.precio ? " · <b>" + (o.precio.aparte && !o.precio.total ? "tren a Rancagua: se paga por tramo" : (vencidos() ? "≈ " : "") + plata(o.precio.total) + (o.precio.aparte ? " + el tren a Rancagua" : "")) + "</b>" : ""}${o.pie > 60 ? " · caminas " + largo(o.pie) : ""}${o.modo === "pie" ? " · unos " + pasosDe(o.m) + " pasos" : ""}${o.privada ? " · pasa por una calle privada" : ""}</small></span>${j.nivel === "mal" ? '<i class="rt-camina mal" title="No tiene mucho sentido, pero puedes">Incoherente</i>' : o.aPie ? '<i class="rt-camina" title="A pie llegas antes">Mejor caminando</i>' : ""}</button>
      ${act ? luces(o, i, r, j) : ""}
      ${ab ? `<div class="rt-pasos">${o.tramos ? o.tramos.map((t, k) => pasoMicro(t, k)).join("") : o.pasos.map(p => `<button type="button" data-paso="${p.i}">${flecha(p.que)}<span>${esc(p.parada ? "Llegaste a tu parada: " + p.parada : decir(p))}</span><small>${p.m ? largo(p.m) : ""}</small></button>`).join("") || '<p class="rt-ayuda">Sigue la línea del mapa.</p>'}</div>` : ""}
      ${act ? `<p class="rt-vivo" hidden></p><div class="rt-bts">${conGps() ? '<button type="button" class="btn-aero" data-l="partir">▶ Partir</button>' : '<button type="button" class="btn-aero" data-l="ensayo" title="El viaje entero, con la voz de Aló!, sin moverte">▶ Ver y escuchar el viaje</button>'}<button type="button" class="btn" data-l="mandar">${glifo("g-enviar", "")} Avisar que voy</button>${conGps() ? '<button type="button" class="btn" data-l="ensayo" title="El viaje entero, con la voz de Aló!, sin moverte">Ensayar</button>' : '<button type="button" class="btn" data-l="partir">Partir</button>'}</div>${j.nivel === "bien" && j.frases.length || rv ? `<div class="rt-pie2">${j.nivel === "bien" && j.frases.length ? `<button type="button" class="rt-link" data-porque aria-expanded="${E.porque === i}">ⓘ ¿Por qué conviene?</button>` : ""}${rv ? `<button type="button" class="rt-link" data-comparar aria-expanded="${E.comparo === i}">⇄ Compara con ${esc(Juicio.queEs(rv))}</button>` : ""}</div>` : ""}${rv && E.comparo === i ? comparacion(o, rv) : ""}` : ""}</article>`;
  }
  function pasoMicro(t, k) {
    if (t.tipo === "parada") return `<div class="rt-paradita">📍 <b>${esc(t.nom)}</b> · tu parada</div>`;
    if (t.tipo === "pie") return `<button type="button" data-tr="${k}">${icoModo("pie")}<span>${t.dentro ? "Cambia de andén" : "Camina hasta " + esc(t.hasta || "tu destino")}</span><small>${largo(t.m)} · ${dura(t.seg)}</small></button>`;
    if (t.tipo === "espera") return `<button type="button" data-tr="${k}"><span class="rt-esp">◷</span><span>Espera</span><small>${dura(t.seg)}</small></button>`;
    return `<button type="button" data-tr="${k}"><em class="rt-linea" style="background:${t.color};color:${t.texto}">${esc(t.ruta)}</em><span><b>${esc(t.desde)}</b> ${t.hacia ? "hacia " + esc(t.hacia) : ""}<br>Bájate en <b>${esc(t.hasta)}</b></span><small>${reloj(t.sube)} → ${reloj(t.baja)}<br>${t.paradas} ${t.tipo === "bus" || t.tipo === "colectivo" ? "paradero" + (t.paradas === 1 ? "" : "s") : t.paradas === 1 ? "estación" : "estaciones"}${t.cada ? "<br>cada " + dura(t.cada) : ""}</small></button>${t.tambien || t.tipo === "bus" ? `<div class="rt-tb">${t.tambien ? "También te sirve" + (t.tambien.length > 1 ? "n" : "") + ": " + t.tambien.map(x => `<b>${esc(x)}</b>`).join(", ") + " · " : ""}<button type="button" class="rt-link" data-sin="${esc(t.ruta)}">Sin la ${esc(t.ruta)}</button></div>` : ""}`;
  }

  /* ---------- partir: te va diciendo qué hacer, con voz ---------- */
  const DX = 111320 * Math.cos(-33.45 * Math.PI / 180), DY = 110540;
  function empezarViaje(ensayo) {
    const op = opActual(); if (!op) return;
    const lin = [], hitos = [];
    if (op.tramos) op.tramos.filter(t => t.tipo !== "parada").forEach(t => { const i = Math.max(0, lin.length - 1); t.linea.forEach(p => lin.push(p)); if (t.tipo === "pie") hitos.push({ i, f: lin.length - 1, que: "seguir", pie: true, texto: "Camina hasta " + (t.hasta || E.B.nom) }); else if (t.ruta) { hitos.push({ i, f: lin.length - 1, que: "entrar", tramo: t, texto: "Súbete a " + (t.tipo === "metro" ? "la " + t.ruta : t.tipo === "colectivo" ? t.ruta : "la " + t.ruta) + (t.hacia ? " hacia " + t.hacia : "") }); hitos.push({ i: lin.length - 1, f: lin.length - 1, que: "llegar", baja: true, texto: "Bájate en " + t.hasta }); } });
    else { op.linea.forEach(p => lin.push(p)); op.pasos.forEach(p => hitos.push({ i: p.i, que: p.que, calle: p.calle || "", salida: p.salida, parada: p.parada, texto: decir(p) })); }
    if (op.tramos || !op.pasos.length) hitos.push({ i: lin.length - 1, que: "llegar", texto: "Llegaste a " + E.B.nom });
    const ac = [0]; for (let i = 1; i < lin.length; i++) ac.push(ac[i - 1] + Math.hypot((lin[i][0] - lin[i - 1][0]) * DX, (lin[i][1] - lin[i - 1][1]) * DY));
    E.viaje = { op, lin, ac, hitos, en: 0, dicho: new Set(), fuera: 0, voz: mio.get("voz", true), rec: 0 };
    E.turno++; /* las otras rutas que se estaban calculando ya no hacen falta: el hilo queda libre para las micros en vivo */ Copiloto.voz(E.viaje.voz); Copiloto.partir(ensayo); if (!ensayo) gpsDelCelu(true); E.viaje.ensayo = !!ensayo;
    caja.classList.add("viajando"); quitarGlobo(); $r(".rt-guia").hidden = false; $r(".rt-centrar").hidden = true; E.norte = false; vivoDelViaje(0); brujulaDelCelu(); E.brujula(); guia({ d: ac[hitos[1] ? hitos[1].i : 0], h: hitos[1] || hitos[0], falta: op.seg });
    /* una caminata dice a dónde: el paradero, la estación o tu destino */
    hitos.forEach((h, k) => { const s = hitos[k + 1]; h.clave = h.pie ? (s && s.tramo ? (s.tramo.tipo === "metro" || s.tramo.tipo === "tren" ? "camina-estacion" : "camina-paradero") : "camina-destino") : h.tramo ? (h.tramo.tipo === "metro" || h.tramo.tipo === "tren" ? "sube-metro" : h.tramo.tipo === "colectivo" ? "sube-cole" : "sube-micro") : h.baja ? "baja" : h.que === "rotonda" ? "rot" + Math.max(1, Math.min(5, h.salida || 1)) : h.que === "llegar" ? (h.parada ? "parada" : "llegar") : h.que; });
    hablar([hitos[0].clave], hitos[0].calle); if (ensayo) { E.sigo = true; return; } seguirme(true); queLaCuide(true);
    if (navigator.wakeLock) navigator.wakeLock.request("screen").then(w => { if (E.viaje) E.viaje.luz = w; else w.release(); }).catch(() => {});
  }
  /* 0.9.13 · el ensayo: el viaje entero, con la voz y el mapa andando solo. Vicente partió uno en el PC, que no tiene GPS: la voz dijo una frase y se calló. Va rápido entre una indicación y
     otra, y cerca de cada una espera a que la voz termine, como cuando alguien te explica el camino con el dedo */
  const conGps = () => !!window.AloAndroid || esMovil() || !!(E.yo && E.yo.margen < 120);
  function ensayar() {
    empezarViaje(true); const v = E.viaje; if (!v) return; const total = v.ac[v.ac.length - 1], punta = Math.max(60, total / 26); let m = 0, antes = performance.now(), dijo = 0, i = 0; v.ensayo = true; v.pausa = false;
    const paso = t => {
      if (E.viaje !== v || !caja) return; requestAnimationFrame(paso); const dt = Math.min(.25, (t - antes) / 1000); if (dt < .045) return; antes = t; if (v.pausa) return;
      const h = v.hitos.find((q, k) => k > 0 && v.ac[q.i] > m + 2), d = h ? v.ac[h.i] - m : 1e9, tr = v.hitos.slice().reverse().find(q => q.f != null && v.ac[q.i] <= m + 1), enRuedas = v.op.modo === "auto" || v.op.modo === "bici" || !!(tr && tr.tramo);
      if (Copiloto.hablando() && d < (enRuedas ? 170 : 45)) return; /* que alcance a decirlo */ m = Math.min(total, m + Math.max(enRuedas ? 22 : 9, Math.min(punta, d * .75)) * dt);
      while (i < v.ac.length - 2 && v.ac[i + 1] < m) i++; const a = v.lin[i], b = v.lin[i + 1] || a, u = Math.max(0, Math.min(1, (m - v.ac[i]) / (v.ac[i + 1] - v.ac[i] || 1))), y = { lon: a[0] + (b[0] - a[0]) * u, lat: a[1] + (b[1] - a[1]) * u, vel: enRuedas ? 9 : 1.4, rumbo: (Math.atan2((b[0] - a[0]) * DX, (b[1] - a[1]) * DY) * 180 / Math.PI + 360) % 360, margen: 5, t: Date.now() };
      if (t - dijo > 180) { dijo = t; avanzar(y); }
    };
    if (!marcas.yo) { v.puse = true; marcas.yo = new maplibregl.Marker({ element: nodo('<span class="rt-marca yo"><u></u><i></i></span>'), rotationAlignment: "map", pitchAlignment: "map" }).setLngLat(v.lin[0]).addTo(E.mapa); }
    requestAnimationFrame(paso);
  }
  function parar() {
    if (!E.viaje) return;
    if (E.viaje.luz) E.viaje.luz.release().catch(() => {});
    if (E.viaje.puse && marcas.yo) { marcas.yo.remove(); delete marcas.yo; } /* el puntito del ensayo no eres tú */
    E.viaje = null; E.visto = null; E.sigo = false; Copiloto.parar(); queLaCuide(false); bajarse(); fuiste = null; verMicros(true);
    if (caja) { caja.classList.remove("viajando"); $r(".rt-guia").hidden = true; $r(".rt-centrar").hidden = true; if (E.mapa) { E.mapa.easeTo({ bearing: 0, pitch: 0, duration: 400 }); E.brujula(); } }
  }
  /* la voz de Aló! (js/mapa/copiloto.js): claves de frases grabadas, y el nombre de la calle por si quieres oírlo */
  const hablar = (claves, nombre) => { if (E.viaje && E.viaje.voz) Copiloto.decir(claves.filter(Boolean), nombre); };
  function guia({ d, h, falta }) {
    const g = $r(".rt-guia"); if (!g || !E.viaje) return;
    g.innerHTML = `${flecha(h.que)}<span><b>${esc(h.texto)}</b><small>${d > 15 ? "en " + largo(d) : "ahora"} · llegas a las ${reloj(ahora().min * 60 + falta)}</small>${E.viaje.vivo ? `<small class="rt-gv">● ${esc(E.viaje.vivo)}</small>` : ""}</span><button type="button" data-g="voz" aria-pressed="${E.viaje.voz}" title="Voz">${glifo(E.viaje.voz ? "g-volumen" : "g-mute-on", "")}</button><button type="button" data-g="fin" class="btn">Terminar</button>`;
    g.onclick = e => { const b = e.target.closest("[data-g]"); if (!b) return; if (b.dataset.g === "fin") { parar(); return pintarRutas(true); } E.viaje.voz = !E.viaje.voz; mio.set("voz", E.viaje.voz); Copiloto.voz(E.viaje.voz); guia({ d, h, falta }); };
    /* el aviso que queda fuera de Aló!, con lo mismo que dice la tarjeta */
    Copiloto.avisar({ titulo: h.texto, texto: (d > 15 ? "En " + largo(d) : "Ahora") + " · llegas a las " + reloj(ahora().min * 60 + falta) + (E.viaje.vivo ? " · " + E.viaje.vivo : ""), que: h.que });
  }
  /* la micro que te toca ahora: se ve venir en el mapa y dice cuánto le falta. Las demás que pasen cerca también se ven (mirarMicros) */
  function vivoDelViaje(mm) {
    const v = E.viaje; if (!v || !E.vivo || v.ensayo) return; const q = v.op.tramos && v.hitos.find(h => h.tramo && h.tramo.tipo === "bus" && h.tramo.cod && v.ac[h.f] > mm + 60);
    const t = q && q.tramo, antes = !!q && !E.arriba && v.ac[q.i] > mm - 90; /* parado en el paradero también la estás esperando */ const k = q ? t.cod + antes : "nada"; if (v.mira === k) return; v.mira = k; v.espera = q ? { t, antes } : null; v.vivo = "";
    verMicros(true); /* esperándola, se pregunta en tu paradero; ya arriba, en el que te bajas: si no, la micro desaparece apenas pasa el tuyo */
  }
  function avisosDelViaje(r, l, falla) {
    const v = E.viaje, w = v && v.espera; if (!w) return; const t = w.t; v.vivo = falla || !w.antes ? "" : textoVivo({ t, pie: 0 }, r); if (v.guia) guia(v.guia); if (!w.antes) return;
    const d = r && r[t.cod], x = d && !d.falla && (d.servicios || []).filter(y => y.n.toLowerCase() === t.ruta.toLowerCase()).reduce((a, y) => a.concat(y.micros), []).sort((p, q) => p.m - q.m)[0], k = "viene" + t.cod; if (!x || x.m >= 1500 || v.dicho.has(k)) return;
    v.dicho.add(k); hablar([x.m < 600 ? "cerca" : "viene"]); Copiloto.avisar({ titulo: "Ya viene tu " + t.ruta, texto: "Está " + MicrosVivo.lejos(x.m) + " · patente " + x.pat, que: "entrar", alerta: true });
  }
  /* hacia dónde apunta el celu (la brújula), para cuando estás parado y el GPS no sabe */
  function brujulaDelCelu() {
    if (E.brujulaTel || !window.DeviceOrientationEvent || !esMovil()) return; let t = 0;
    const f = ev => { let g = ev.webkitCompassHeading; if (g == null) { if (ev.type !== "deviceorientationabsolute" && !ev.absolute || ev.alpha == null) return; g = 360 - ev.alpha; } g = (g + (screen.orientation && screen.orientation.angle || 0)) % 360; const n = Date.now(); if (n - t < 120) return; t = n; const a = E.compas == null ? g : E.compas; E.compas = (a + ((g - a + 540) % 360 - 180) * .3 + 360) % 360; if (E.yo && !(E.yo.vel > 1.2)) girarYo(E.compas); };
    const poner = () => { window.addEventListener("deviceorientationabsolute", f); window.addEventListener("deviceorientation", f); }; E.brujulaTel = () => { window.removeEventListener("deviceorientationabsolute", f); window.removeEventListener("deviceorientation", f); E.compas = null; };
    if (DeviceOrientationEvent.requestPermission) DeviceOrientationEvent.requestPermission().then(x => { if (x === "granted") poner(); }).catch(() => {}); else poner();
  }
  /* con el camino andando, en el celu el GPS lo lleva un servicio: sigue con otra app abierta o la pantalla apagada */
  /* el iPhone duerme la app al salir: ahí es tu servidor el que mira la micro y te avisa (servidor/viaje_micro.go) */
  function queLaCuide(si) {
    if (window.AloAndroid || !Matrix.sesion()) return; const h = si && E.viaje.hitos.find(q => q.tramo && q.tramo.tipo === "bus" && q.tramo.cod); if (si && !h) return; if (!si && !queLaCuide.va) return; queLaCuide.va = !!si;
    Matrix.alo(si ? "POST" : "DELETE", "/_alo/micros/cuidar", si ? { n: h.tramo.ruta, cod: h.tramo.cod, baja: h.tramo.codBaja || "", hasta: h.tramo.hasta } : undefined).catch(() => {});
  }
  function gpsDelCelu(si) { const A = window.AloAndroid; if (A && A.viaje && si) A.viaje(JSON.stringify({ si: true, titulo: "En camino a " + (E.B ? E.B.nom : "tu destino"), texto: "Aló! te va avisando aquí", que: "seguir" })); }

  /* ---------- 0.9.12 · arriba de la micro ---------- */
  /* se nota solo: te mueves por el recorrido, más rápido que caminando, dos veces seguidas. La patente es la de la micro en vivo que va contigo */
  function notarQueSubiste(v, y, mm) {
    if (E.arriba || !v.op.tramos) return; const h = v.hitos.find(q => q.tramo && (q.tramo.tipo === "bus" || q.tramo.tipo === "colectivo") && mm > v.ac[q.i] + 40 && mm < v.ac[q.f] - 80); if (!h || !(y.vel > 3.4)) { v.rapido = 0; return; }
    if ((v.rapido = (v.rapido || 0) + 1) < 3 || v.noArriba === h) return; const t = h.tramo, b = masCerca(y, t.ruta, 420, t.hacia);
    subirse(b || { n: t.ruta, hacia: t.hacia, color: t.color, texto: t.texto, pat: "" }, false, h);
  }
  const masCerca = (y, n, tope, hacia) => { let r = null, m = tope; (E.vivo ? E.vivo.donde() : []).forEach(x => { if (n && x.n !== n || hacia && !x.b.mia && x.b.hacia !== hacia) return; const d = Math.hypot((x.p[0] - y.lon) * DX, (x.p[1] - y.lat) * DY); if (d < m) { m = d; r = x.b; } }); return r; };
  function subirse(b, aMano, hito) {
    bajarse(); E.arriba = { b, hito, t: Date.now(), sig: null }; const v = E.viaje; if (v) hablar(["arriba"]); if (aMano && !E.viaje) seguirme(true);
    const c = $r(".rt-arriba"); c.hidden = false; caja.classList.add("arriba"); c.innerHTML = `<canvas class="rt-3d" aria-label="La micro en 3D: gírala con el dedo"></canvas><div class="rt-ar"><b><em class="rt-linea" style="background:${b.color};color:${b.texto}">${esc(b.n)}</em> <span>hacia ${esc(b.hacia || "")}</span></b><div class="rt-datos"><span><b class="rt-kmh">–</b><small>km/h</small></span><span><b class="rt-pat">${esc(b.pat || "–")}</b><small>patente</small></span><span><b class="rt-quedan">–</b><small>paraderos</small></span></div><ol class="rt-sig"></ol></div><div class="rt-arbts"><button type="button" class="btn" data-ar="no">${hito && !aMano ? "No voy en micro" : "Me bajé"}</button></div>`;
    E.micro3d = null; try { E.micro3d = Micro3D.crear($(".rt-3d", c), { n: b.n, hacia: b.hacia }); } catch (e) { window.aloAnotar && aloAnotar("micro 3D: " + e.message); } if (!E.micro3d) $(".rt-3d", c).hidden = true;
    c.onclick = e => { if (!e.target.closest("[data-ar]")) return; if (v && hito) v.noArriba = hito; bajarse(); }; if (E.yo) enLaMicro(E.yo); else pintarArriba();
  }
  function bajarse() { if (E.micro3d) { E.micro3d.soltar(); E.micro3d = null; } E.arriba = null; if (!caja) return; caja.classList.remove("arriba"); const c = $r(".rt-arriba"); if (c && !c.hidden) { c.hidden = true; c.innerHTML = ""; } }
  async function enLaMicro(y) {
    const a = E.arriba; if (!a) return; a.kmh = Math.max(0, Math.round((y.vel || 0) * 3.6)); if (E.micro3d) E.micro3d.velocidad(a.kmh);
    if (!a.b.pat) { const b = masCerca(y, a.b.n, 260, a.b.hacia); if (b) { a.b.pat = b.pat; } }
    if (!a.cuando || Date.now() - a.cuando > 4000) { a.cuando = Date.now(); const s = await pedir("siguientes", { n: a.b.n, hacia: a.b.hacia, lat: y.lat, lon: y.lon, baja: a.hito ? a.hito.tramo.codBaja : "" }).catch(() => null); if (E.arriba !== a) return; a.sig = s; }
    if (a.b.pat && E.vivo && y.vel > 1.5 && (y.margen || 99) < 40) E.vivo.aprender(a.b.pat, y.lon, y.lat, y.t || Date.now()); /* tu GPS le enseña a Aló! cuánto se atrasa el de las micros */
    pintarArriba();
    /* llegaste a donde te bajabas, o caminas hace rato: ya no vas arriba */
    const v = E.viaje; if (v && a.hito && v.en >= a.hito.f - 1) return bajarse(); a.lento = y.vel < 1.8 && a.sig && a.sig.lejos > 70 ? (a.lento || Date.now()) : 0; if (a.lento && Date.now() - a.lento > 40000) bajarse();
  }
  function pintarArriba() {
    const a = E.arriba, c = $r(".rt-arriba"); if (!a || !c || c.hidden) return; const s = a.sig, baja = a.hito ? a.hito.tramo.codBaja : "", k = s && baja ? s.todos.indexOf(baja) : -1, pon = (q, t) => { const x = $(q, c); if (x && x.textContent !== String(t)) x.textContent = t; };
    pon(".rt-kmh", a.kmh == null ? "–" : a.kmh); pon(".rt-pat", a.b.pat || "–"); pon(".rt-quedan", !s ? "–" : k >= 0 ? k + 1 : s.quedan); pon(".rt-quedan + small", k >= 0 ? (k ? "y te bajas" : "¡te bajas aquí!") : "quedan");
    const h = !s ? "<li>Buscando por dónde va…</li>" : s.l.slice(0, 3).map(x => `<li${x.cod && x.cod === baja ? ' class="baja"' : ""}><b>${esc(x.nom)}</b><small>${largo(x.m)}${x.cod && x.cod === baja ? " · te bajas aquí" : ""}</small></li>`).join(""), o = $(".rt-sig", c); if (o._h !== h) { o._h = h; o.innerHTML = h; }
  }
  const girarYo = g => { const m = marcas.yo; if (!m || g == null) return; m.setRotation(g); m.getElement().classList.add("apunta"); };
  function seguirCamara(y) {
    const v = E.viaje, auto = v && v.op.modo === "auto", r = E.norte ? 0 : y.rumbo; E.sigo = true;
    E.mapa.easeTo(Object.assign({ center: [y.lon, y.lat], zoom: v ? (auto ? 16.3 : 17) : Math.max(15.5, E.mapa.getZoom()), duration: 700, easing: x => x }, v ? { pitch: E.norte ? 0 : auto ? 50 : 38, offset: [0, E.norte ? 0 : caja.clientHeight * .17] } : {}, v && r != null ? { bearing: r } : {}));
  }
  function avanzar(y) { /* cada vez que el GPS dice dónde vas */
    const v = E.viaje, x = y.lon * DX, z = y.lat * DY; let md = 1e9, mi = 0, mm = 0, px = y.lon, pz = y.lat;
    for (let i = Math.max(0, v.en - 12); i < v.lin.length - 1; i++) { if (v.ac[i] - v.ac[v.en] > 2500 && md < 60) break; const ax = v.lin[i][0] * DX, ay = v.lin[i][1] * DY, dx = v.lin[i + 1][0] * DX - ax, dy = v.lin[i + 1][1] * DY - ay, l = dx * dx + dy * dy || 1e-9, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - ay) * dy) / l)), d = Math.hypot(ax + u * dx - x, ay + u * dy - z); if (d < md - .5) { md = d; mi = i; mm = v.ac[i] + u * Math.sqrt(l); px = (ax + u * dx) / DX; pz = (ay + u * dy) / DY; } }
    const lejos = v.op.tramos ? 220 : 55;
    if (md > Math.max(lejos, y.margen || 0)) { if (++v.fuera >= 3 && Date.now() - v.rec > 15000) { v.rec = Date.now(); v.fuera = 0; hablar(["fuera"]); E.A = Object.assign({ tipo: "yo", nom: "Donde estoy" }, y); const m = E.modo; parar(); return buscarRutas().then(() => { if (E.modo === m && opActual()) empezarViaje(); }); } }
    else { v.fuera = 0; v.en = mi; }
    /* el GPS se corre a la calle del lado: si vas cerca de tu camino, se te muestra EN tu camino y mirando hacia donde sigue */
    const pega = md < Math.max(v.op.tramos ? 45 : 30, Math.min(60, y.margen || 0)); let k0 = mi; while (k0 < v.lin.length - 2 && v.ac[k0 + 1] - mm < 12) k0++; const calle = (Math.atan2((v.lin[k0 + 1][0] - px) * DX, (v.lin[k0 + 1][1] - pz) * DY) * 180 / Math.PI + 360) % 360;
    const parado = !(y.vel > 1.2), rumbo = pega && (!parado || E.compas == null) ? calle : parado && E.compas != null ? E.compas : y.rumbo; E.visto = { lon: pega ? px : y.lon, lat: pega ? pz : y.lat, rumbo: pega ? calle : rumbo };
    if (marcas.yo) { marcas.yo.setLngLat([E.visto.lon, E.visto.lat]); girarYo(rumbo); } vivoDelViaje(mm);
    const total = v.ac[v.ac.length - 1], falta = v.op.seg * (1 - mm / total), h = v.hitos.find((q, i) => i > 0 && v.ac[q.i] > mm - 12 && !(q.que === "salir")) || v.hitos[v.hitos.length - 1], d = Math.max(0, v.ac[h.i] - mm), k = v.hitos.indexOf(h);
    guia(v.guia = { d, h, falta }); if (E.vivo) E.vivo.pulso(); notarQueSubiste(v, y, mm);
    const antes = v.op.modo === "auto" ? 260 : h.baja ? 500 : 70, cerca = v.op.modo === "auto" ? 45 : h.baja ? 160 : 20;
    if (d < antes && d > cerca * 1.4 && !v.dicho.has(k + "a")) { v.dicho.add(k + "a"); hablar(h.baja ? ["prepara"] : [Copiloto.metros(d), h.clave], h.calle); if (h.baja) Copiloto.avisar({ titulo: "Prepárate: te bajas en la próxima", texto: h.texto, que: "llegar", alerta: true }); if (h.baja && navigator.vibrate) navigator.vibrate([200, 100, 200]); }
    if (d <= cerca && !v.dicho.has(k)) { v.dicho.add(k); hablar([h.clave], h.calle); Copiloto.avisar({ titulo: h.texto, texto: h.que === "llegar" && !h.baja ? "Llegaste 🎉" : "Ahora", que: h.que, alerta: true }); if (navigator.vibrate) navigator.vibrate(h.baja || h.que === "llegar" ? [400, 120, 400] : 120); if (h.que === "llegar" && !h.baja) setTimeout(() => { parar(); if (E.vista === "rutas") pintarRutas(); }, 6000); }
    if (E.sigo) seguirCamara(E.visto);
  }

  /* ---------- dónde estoy ---------- */
  /* adentro de la app de Android el navegador no sabe decirlo: se pide, y Android contesta (o pregunta, la primera vez). Si dijiste que no, no se insiste al abrir */
  const permiso = async () => { if (mio.get("gpsNo", false)) return false; if (window.AloAndroid || esMovil()) return true; try { return (await navigator.permissions.query({ name: "geolocation" })).state === "granted"; } catch (e) { return false; } };
  const dondeEstoy = () => new Promise((si, no) => { if (E.yo && Date.now() - (E.yo.t || 0) < 30000) return si(E.yo); /* recién lo supimos: no se pregunta de nuevo */ if (!navigator.geolocation) return no(new Error("sin ubicación")); navigator.geolocation.getCurrentPosition(p => { E.yo = { lat: p.coords.latitude, lon: p.coords.longitude, margen: p.coords.accuracy, t: Date.now() }; si(E.yo); }, no, { enableHighAccuracy: true, timeout: 9000, maximumAge: 20000 }); });
  function seguirme(centrar, alAbrir) {
    if (!navigator.geolocation) return aviso("Este equipo no sabe dónde está. Escribe tu dirección o toca el mapa.");
    E.sigo = centrar; let una = centrar || !!alAbrir; if (centrar && !E.viaje) brujulaDelCelu(); if (caja && E.viaje) $r(".rt-centrar").hidden = true;
    if (centrar && E.yo) { E.mapa.easeTo({ center: [E.yo.lon, E.yo.lat], zoom: Math.max(15.5, E.mapa.getZoom()) }); una = false; }
    if (E.ojo) return;
    const llego = p => {
      if (!E.mapa) return; const a = E.yo, y = { lat: p.coords.latitude, lon: p.coords.longitude, margen: p.coords.accuracy, vel: p.coords.speed, rumbo: p.coords.speed > 1.2 && p.coords.heading != null && !isNaN(p.coords.heading) ? p.coords.heading : null, t: Date.now() };
      /* una señal mucho peor que la de hace un momento no te mueve */
      if (a && y.margen > 70 && y.margen > (a.margen || 0) * 2 && y.t - a.t < 12000) return;
      if (a) { const m = Math.hypot((y.lon - a.lon) * DX, (y.lat - a.lat) * DY), s = (y.t - a.t) / 1000; if (y.vel == null && s > .4) y.vel = m > Math.max(4, (y.margen || 0) * .25) ? m / s : 0; if (y.rumbo == null) y.rumbo = m > Math.max(8, (y.margen || 0) * .5) ? (Math.atan2((y.lon - a.lon) * DX, (y.lat - a.lat) * DY) * 180 / Math.PI + 360) % 360 : a.rumbo; }
      E.yo = y; if (!marcas.yo) marcas.yo = new maplibregl.Marker({ element: nodo('<span class="rt-marca yo"><u></u><i></i></span>'), rotationAlignment: "map", pitchAlignment: "map" }).setLngLat([y.lon, y.lat]).addTo(E.mapa);
      if (E.viaje) return avanzar(y);
      marcas.yo.setLngLat([y.lon, y.lat]); if (y.vel > 1.2) girarYo(y.rumbo);
      if (!mio.get("gpsSi", false)) { mio.set("gpsSi", true); mio.set("gpsNo", false); }
      if (una) { una = false; if (!centrar && E.tocado) { /* ya estabas mirando otra cosa: no se te mueve el mapa */ } else if (cubre(y)) E.mapa.easeTo({ center: [y.lon, y.lat], zoom: 15.5, offset: esMovil() ? [0, -110] : [190, 0], duration: centrar ? 600 : 0 }, { alAbrir: !centrar }); else if (centrar) aviso("Estás fuera de la Región Metropolitana: por ahora el mapa llega hasta ahí."); }
      if (E.arriba) enLaMicro(y); if (!fuiste || entre(y, fuiste) > 70) verMicros(); /* te moviste: hay otras micros cerca */
    };
    window.AloFinViaje = () => { parar(); if (E.vista === "rutas") pintarRutas(true); };
    window.AloGps = (la, lo, ac, ve, ru) => { E.nativo = Date.now(); llego({ coords: { latitude: la, longitude: lo, accuracy: ac, speed: ve < 0 ? null : ve, heading: ru < 0 ? null : ru } }); };
    E.ojo = navigator.geolocation.watchPosition(p => { if (E.nativo && Date.now() - E.nativo < 6000) return; llego(p); }, e => { E.ojo = 0; if (e.code === 1) mio.set("gpsNo", true); if (centrar) aviso(e.code === 1 ? "No diste el permiso de ubicación. Puedes escribir tu dirección o tocar el mapa." : "No se pudo saber dónde estás."); }, { enableHighAccuracy: true, maximumAge: 2000 });
  }
  function aviso(t) { if (!caja) return; const a = $r(".rt-aviso") || caja.appendChild(nodo('<div class="rt-aviso" role="status"></div>')); a.textContent = t; clearTimeout(a._t); a._t = setTimeout(() => a.remove(), 5200); }

  /* ---------- mandar a un chat ---------- */
  const mandar = (l, texto) => { if (window.aloMandarLugar) window.aloMandarLugar({ lat: +l.lat.toFixed(6), lon: +l.lon.toFixed(6), nombre: l.nom, dir: l.sub || "" }, texto || ""); };
  function mandarViaje() { const o = opActual(); if (!o) return; const c = cuando(), fin = o.t1 || c.min * 60 + o.seg, como = o.tramos ? o.tramos.filter(t => t.ruta).map(t => t.ruta).join(" → ") || "a pie" : MODOS[o.modo][0].toLowerCase(); mandar(E.B, `Voy para ${E.B.nom} (${como}). Llego como a las ${reloj(fin)}.`); }

  /* ---------- las calles que tú cierras ---------- */
  function cerrarCalle(l) { const c = mio.get("cerradas", []); c.push({ lat: l.lat, lon: l.lon, nom: l.nom, t: Date.now() }); mio.set("cerradas", c); E.mapa.getSource("cerradas").setData(cerradasGeo()); pedir("cerradas", { cerradas: c }); aviso("Anotado: tus rutas en auto y en bici no pasarán por ahí. Toca el punto rojo para abrirla de nuevo."); }
  function abrirCalle(i) { const c = mio.get("cerradas", []); const x = c[i]; if (!x) return; E.vista = "lugar"; const k = cuerpo(`<div class="rt-ficha"><h3>🚧 ${esc(x.nom || "Calle cerrada")}</h3><p>La marcaste el ${new Date(x.t).toLocaleDateString("es-CL")}. Tus rutas la evitan.</p><div class="rt-bts"><button type="button" class="btn-aero">Ya se puede pasar</button></div></div>`); $("button", k).onclick = () => { c.splice(i, 1); mio.set("cerradas", c); E.mapa.getSource("cerradas").setData(cerradasGeo()); pedir("cerradas", { cerradas: c }); E.vista = "inicio"; mostrar(); }; }

  /* ---------- juntarse a la mitad ---------- */
  function verJuntar() {
    E.vista = "juntar"; const inp = $r("input");
    const pedirMas = () => { inp.placeholder = "¿Desde dónde sale " + (E.juntar.length ? "la persona " + (E.juntar.length + 1) : "cada persona") + "?"; E.pide = x => { E.juntar.push(x); verJuntar(); }; };
    const c = cuerpo(`<div class="rt-ficha"><h3>Juntémonos a la mitad</h3><p>Agrega de dónde sale cada persona (escribe arriba o toca el mapa) y busco dónde se demoran todos parecido, en micro y Metro.</p><ul class="rt-gente">${E.juntar.map((p, i) => `<li><i style="--h:${i * 67}">${i + 1}</i><span>${esc(p.nom)}</span><button type="button" data-q="${i}" aria-label="Quitar">×</button></li>`).join("")}</ul><div class="rt-bts"><button type="button" class="btn" data-l="yo">+ Donde estoy</button><button type="button" class="btn-aero" data-l="ya"${E.juntar.length < 2 ? " disabled" : ""}>Buscar el lugar</button></div><div class="rt-res-j"></div></div>`);
    Object.keys(marcas).filter(k => k[0] === "p" && k !== "pin").forEach(k => marca(k)); E.juntar.forEach((p, i) => { marca("p" + i, p, "gente"); $("i", marcas["p" + i].getElement()).textContent = i + 1; });
    pedirMas(); if (!esMovil()) inp.focus();
    c.onclick = async e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.q) { E.juntar.splice(+b.dataset.q, 1); return verJuntar(); }
      if (b.dataset.l === "yo") { try { E.juntar.push(Object.assign({ nom: "Donde estoy" }, await dondeEstoy())); } catch (er) { aviso("No se pudo saber dónde estás: escribe la dirección."); } return verJuntar(); }
      if (b.dataset.l === "ya") {
        E.pide = null; b.disabled = true; const r = await pedir("mitad", { puntos: E.juntar, min: cuando().min, dia: cuando().dia }), d = $(".rt-res-j", c);
        d.innerHTML = r.length ? r.map((x, i) => `<button type="button" class="rt-fila" data-r="${i}"><span class="rt-fi">${i ? glifo("g-lugar", "") : "🏆"}</span><span><b>${esc(x.nom)}</b><small>${esc(x.sub)} · ${x.tiempos.map((t, k) => (k + 1) + ": " + dura(t)).join(" · ")}</small>${x.cerca.length ? `<small>Cerca: ${esc(x.cerca.map(y => y.nom).join(", "))}</small>` : ""}</span></button>`).join("") : '<p class="rt-ayuda">No encontré un punto razonable a esta hora.</p>';
        b.disabled = false; if (r[0]) { marca("B", r[0], "B"); encuadrar(E.juntar.concat(r[0]).map(p => [p.lon, p.lat])); }
        d.onclick = ev => { const q = ev.target.closest("[data-r]"); if (q) { ev.stopPropagation(); Object.keys(marcas).filter(k => /^p\d/.test(k)).forEach(k => marca(k)); verLugar(r[+q.dataset.r]); } };
      }
    };
  }

  /* ---------- hasta dónde llego ---------- */
  function quitarMancha() { if (E.mapa && E.mapa.getLayer("mancha")) { E.mapa.removeLayer("mancha"); E.mapa.removeSource("mancha"); } }
  async function verAlcance(l) {
    E.vista = "alcance"; const A = l && l.lat ? l : E.yo && cubre(E.yo) ? Object.assign({ nom: "Donde estoy" }, E.yo) : Object.assign({ nom: "El centro del mapa" }, centro()); let tope = mio.get("tope", 30);
    const pintar = async () => {
      const c = cuerpo(`<div class="rt-ficha"><h3>¿Hasta dónde llego en <output>${tope}</output> minutos?</h3><p>Desde <b>${esc(A.nom)}</b>, en micro, Metro y a pie, saliendo a las ${reloj(cuando().min * 60)}. Toca el mapa para cambiar el punto.</p><input type="range" min="10" max="90" step="5" value="${tope}" aria-label="Minutos"><p class="rt-esc"><i style="background:#46d63c"></i>cerca <i style="background:#face28"></i>a medio camino <i style="background:#f06e1e"></i>justo</p><p class="rt-km"></p></div>`), r = $("input[type=range]", c);
      r.oninput = () => { $("output", c).textContent = r.value; }; r.onchange = () => { tope = +r.value; mio.set("tope", tope); pintar(); };
      marca("A", A, "A"); const x = await pedir("alcance", { A, min: cuando().min, dia: cuando().dia, tope }); if (E.vista !== "alcance" || !caja) return;
      const cv = document.createElement("canvas"); cv.width = x.w; cv.height = x.h; cv.getContext("2d").putImageData(new ImageData(x.px, x.w, x.h), 0, 0);
      E.ultima = () => { quitarMancha(); E.mapa.addSource("mancha", { type: "image", url: cv.toDataURL(), coordinates: x.esquinas }); E.mapa.addLayer({ id: "mancha", type: "raster", source: "mancha", paint: { "raster-opacity": .8, "raster-fade-duration": 0 } }, E.mapa.getLayer("metro") ? "metro" : undefined); };
      E.ultima(); encuadrar(x.esquinas); $(".rt-km", c).innerHTML = `Son <b>${x.km2} km²</b> y ${x.paraderos.toLocaleString("es-CL")} paraderos.`;
    };
    E.toca = p => pedir("queHay", Object.assign({ t: 0 }, p)).then(q => { E.toca = null; if (E.vista === "alcance") verAlcance(q); });
    pintar();
  }

  /* ---------- paseo al azar ---------- */
  function verPaseo() {
    E.vista = "paseo"; let h = 2, est = "caos"; const EST = { caos: "Lo que venga", comunas: "Conocer comunas", micros: "Muchas micros", km: "Lo más lejos" };
    const pintar = r => {
      const o = r && r.ops && r.ops[0], c = cuerpo(`<div class="rt-ficha"><h3>Paseo al azar</h3><p>Partes y vuelves a ${E.yo && cubre(E.yo) ? "donde estás" : "este punto del mapa"}, sin saber por dónde.</p><div class="rt-bts">${[1, 2, 4].map(x => `<button type="button" class="btn" data-hs="${x}" aria-pressed="${x === h}">${x} h</button>`).join("")}</div><div class="rt-bts">${Object.entries(EST).map(([k, t]) => `<button type="button" class="btn" data-e="${k}" aria-pressed="${k === est}">${t}</button>`).join("")}</div><div class="rt-bts"><button type="button" class="btn-aero" data-l="dale">🎲 ${o ? "Otro" : "¡Dale!"}</button></div></div>${o ? tarjeta(Object.assign(o), 0, cuando().min * 60, r) + `<p class="rt-pie">Pasas por ${o.comunas.length} comunas: ${esc(o.comunas.slice(0, 9).join(", "))}.</p>` : r ? '<p class="rt-ayuda">A esta hora no hay cómo armar un paseo desde aquí.</p>' : ""}`);
      c.onclick = async e => {
        const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
        if (d.hs) { h = +d.hs; return pintar(r); } if (d.e) { est = d.e; return pintar(r); } if (d.op) { E.abierta = E.abierta === 0 ? -1 : 0; return pintar(r); } if (d.tr) { const t = o.tramos[+d.tr]; if (t.linea.length) encuadrar(t.linea); return; }
        if (d.l === "partir") return empezarViaje(); if (d.l === "mandar") return mandarViaje();
        if (d.l === "dale") { b.disabled = true; b.textContent = "Tirando los dados…"; const A = Object.assign({ nom: "Donde parto" }, E.yo && cubre(E.yo) ? E.yo : centro()), k = cuando(); const x = await pedir("paseo", { A, min: k.min, dia: k.dia, horas: h, estilo: est, semilla: Math.floor(Math.random() * 1e9), quien: mio.get("quien", "adulto") }).catch(() => ({ error: 1 })); if (E.vista !== "paseo") return; E.A = E.B = A; E.modo = "micro"; E.op = 0; E.abierta = 0; E.res = { micro: x }; pintar(x); if (x.ops) dibujar(true); }
      };
    };
    pintar();
  }

  /* ---------- los colectivos de tu barrio ---------- */
  function verColectivos() {
    E.vista = "cole"; const l = mio.get("colectivos", []);
    const c = cuerpo(`<div class="rt-ficha"><h3>Mis colectivos</h3><p>No existe una lista pública de los colectivos de Santiago, así que aquí los pones tú: por dónde pasan y cuánto cobran. Después salen en tus rutas, combinados con micro y Metro.</p>${l.map((x, i) => `<div class="rt-fila"><span class="rt-fi"><em class="rt-linea" style="background:#111;color:#ffd21f">${esc(x.nombre)}</em></span><span><b>${plata(x.precio)}</b><small>${esc(x.hacia || "")}</small></span><button type="button" class="btn" data-ver="${i}">Ver</button><button type="button" class="btn" data-x="${i}" aria-label="Borrar ${esc(x.nombre)}">×</button></div>`).join("")}<form class="rt-cole"><input name="n" required maxlength="24" placeholder="Nombre o número (ej: 3001)" aria-label="Nombre"><input name="p" type="number" min="0" max="20000" required placeholder="Precio $" aria-label="Precio"><input name="h" maxlength="60" placeholder="Hacia dónde va" aria-label="Hacia"><button class="btn-aero">Dibujar el recorrido</button></form></div>`);
    c.onclick = e => { const b = e.target.closest("[data-x],[data-ver]"); if (!b) return; if (b.dataset.ver) { const x = l[+b.dataset.ver]; poner("ruta", [linea(x.linea, { c: "#ffd21f" })]); return encuadrar(x.linea); } l.splice(+b.dataset.x, 1); mio.set("colectivos", l); pedir("colectivos", { cole: l }); verColectivos(); };
    $("form", c).onsubmit = e => {
      e.preventDefault(); const f = e.target, x = { nombre: f.n.value.trim(), precio: +f.p.value, hacia: f.h.value.trim() }, pts = [];
      const k = cuerpo(`<div class="rt-ficha"><h3>${esc(x.nombre)}</h3><p>Toca el mapa donde parte, después dos o tres calles del camino, y al final donde termina. Yo lo uno por las calles.</p><p class="rt-km">0 puntos</p><div class="rt-bts"><button type="button" class="btn" data-l="menos">Quitar el último</button><button type="button" class="btn-aero" data-l="listo" disabled>Guardar</button></div></div>`); let lin = null;
      const trazar = async () => { poner("puntos", pts.map(p => ({ type: "Feature", properties: { c: "#e0a800" }, geometry: { type: "Point", coordinates: p } }))); $(".rt-km", k).textContent = pts.length + (pts.length === 1 ? " punto" : " puntos"); lin = null; if (pts.length > 1) { const r = await pedir("trazar", { puntos: pts }); if (r.linea) { lin = r.linea; poner("ruta", [linea(lin, { c: "#ffd21f" })]); } else aviso("Por ahí no pude seguir la calle: prueba con un punto sobre la calzada."); } else poner("ruta", []); $("[data-l=listo]", k).disabled = !lin; };
      E.toca = p => { pts.push([p.lon, p.lat]); trazar(); };
      k.onclick = async ev => { const b = ev.target.closest("[data-l]"); if (!b) return; if (b.dataset.l === "menos") { pts.pop(); return trazar(); } x.linea = lin; l.push(x); const r = await pedir("colectivos", { cole: l }); if (!r[r.length - 1]) { l.pop(); return aviso("Queda muy lejos de los paraderos conocidos: revisa el recorrido."); } mio.set("colectivos", l); E.toca = null; poner("puntos", []); verColectivos(); };
    };
  }
  /* al cambiar de pantalla, el mapa vuelve a tocarse normal */
  const vuelve = f => (...a) => { E.toca = null; return f(...a); };
  /* buscar un lugar desde otra parte de la app (mandar una ubicación): mismos datos, sin abrir el mapa grande */
  let base = null;
  const buscarSolo = async (q, cerca) => { if (!E.listo) await (base = base || pedir("base", { base: BASE }).catch(e => { base = null; throw e; })); return (await pedir("buscar", { q, cerca })).filter(x => x.lat).map(arreglada); };
  return { abrir, atras, buscar: buscarSolo, misLugares: () => misLugares().map(deMio), cubre, ir: vuelve(l => abrir({ a: { lat: l.lat, lon: l.lon, nom: l.nombre || "La ubicación", sub: l.dir || "" } })), _: E, _pedir: pedir, _refrescar: refrescar, probar: () => buscarRutas() };
})();
