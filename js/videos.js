/* ALÓ! · videos.js — Videos de Aló! (0.9.6, pedido de Vicente): solo videos, de más de 10 minutos, sin cuenta y sin tragarte la tarde.
   · Cinco para ti cada día y un buscador. El «algoritmo» vive en este equipo: son tus temas, lo que viste y lo que te gustó. Dice por qué sale
     cada uno, y nadie más lo ve.
   · Dos partes: «Sin anuncios» (PeerTube e Internet Archive: reproductor propio, parten al toque y se descargan) y YouTube (se busca con yt-dlp en tu
     servidor, servidor/bajador.go, sin cuenta ni clave; y se ve aquí mismo, sin anuncios: servidor/bajador_video.go. Si YouTube no deja, no se insiste: va su
     reproductor oficial).
   · El reproductor: sigue donde quedaste, velocidad, repetir un pedazo (A-B), marcas con nota, dormir, bajar la calidad solo si se corta. */
"use strict";
const Videos = (() => {
  const MIN = 600, HORA = 3600000, DIA = 86400000;
  const TEMAS = { historia: ["🏛️", "Historia", "historia documental completo", "historia"], chile: ["🇨🇱", "Chile", "documental chile", "chile"], politica: ["🌎", "Geopolítica", "geopolítica análisis", "política internacional"], musica: ["🎸", "Conciertos", "concierto completo en vivo", "concierto"],
    cocina: ["🍳", "Cocina", "cocina receta paso a paso", "cocina"], futbol: ["⚽", "Fútbol", "fútbol documental análisis", "fútbol"], tecno: ["💻", "Tecnología", "tecnología explicada", "software libre"], ciencia: ["🔭", "Ciencia", "ciencia documental espacio", "ciencia"],
    cine: ["🎬", "Cine", "análisis de cine ensayo", "película"], humor: ["😂", "Humor", "stand up comedia completo", "humor"], juegos: ["🎮", "Juegos", "historia de los videojuegos documental", "videojuegos"], viajes: ["🧭", "Viajes", "viaje documental recorriendo", "viaje"], libros: ["📚", "Libros", "literatura charla libro", "literatura"], hacking: ["🛡️", "Ciberseguridad", "ciberseguridad charla español", "seguridad informática"] };
  const G = { play: '<svg viewBox="0 0 24 24"><path d="M7 4.500v15L20 12z"/></svg>', pausa: '<svg viewBox="0 0 24 24"><path d="M6 4.500h4.300v15H6zM13.700 4.500H18v15h-4.300z"/></svg>', atras: '<svg viewBox="0 0 24 24"><path d="M12 5v14L3 12zM21 5v14l-9-7z"/></svg>', adel: '<svg viewBox="0 0 24 24"><path d="M12 5v14l9-7zM3 5v14l9-7z"/></svg>', vol: '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="M15 8.500a5 5 0 0 1 0 7M17.500 6a8.500 8.500 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.900"/></svg>', mudo: '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z"/><path d="m15.500 9.500 5 5m0-5-5 5" stroke="currentColor" stroke-width="2"/></svg>', completa: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.300"/></svg>' };
  const mia = Object.assign({ temas: {}, vistos: {}, guardados: [], no: {}, hoy: {}, marcas: {}, fuente: "" }, Almacen.leer("videos", {}));
  const guardar = () => { clearTimeout(guardar.t); guardar.t = setTimeout(() => { const v = Object.entries(mia.vistos).sort((a, b) => b[1].t - a[1].t); if (v.length > 300) mia.vistos = Object.fromEntries(v.slice(0, 300)); Almacen.escribir("videos", mia); }, 400); };
  let caja = null, yt = null, ver = null, turno = 0;
  const q = s => $(s, caja), clave = v => v.de + ":" + v.id;
  const tiempo = s => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0"); };
  const cuenta = n => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",").replace(",0", "") + " M de vistas" : n >= 1000 ? Math.round(n / 1000) + " mil vistas" : n ? n + " vistas" : "");
  const conServidor = () => !!(Matrix.sesion() && Matrix.alo);

  /* ---------- de dónde salen ---------- */
  async function estadoYt() { const b = await Disquera.mirarBajador(); return (yt = { clave: !!b.listo, bajando: b.bajando }); }
  const deYt = l => l.map(v => Object.assign({ de: "yt" }, v));
  const buscarYt = t => Matrix.alo("GET", "/_alo/bajador/buscar?n=40&min=" + MIN + "&q=" + encodeURIComponent(t)).then(r => deYt(r.videos || []));
  const pedir = async (u, ms = 12000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(u, { signal: c.signal, referrerPolicy: "no-referrer" }); if (!r.ok) throw new Error("contestó " + r.status); return await r.json(); } finally { clearTimeout(t); } };
  async function dePeertube(t, idioma) {
    const r = await pedir("https://sepiasearch.org/api/v1/search/videos?count=25&nsfw=false&sort=-match&durationMin=" + MIN + (idioma ? "&languageOneOf=" + idioma : "") + "&search=" + encodeURIComponent(t));
    return (r.data || []).filter(v => !v.isLive && v.uuid && v.account && /^[\w.-]+$/.test(v.account.host)).map(v => ({ de: "pt", id: v.uuid + "@" + v.account.host, titulo: v.name, canal: (v.channel && v.channel.displayName) || v.account.displayName || v.account.host, canalId: v.account.name + "@" + v.account.host, seg: v.duration, vistas: v.views, fecha: v.publishedAt, foto: /^https:/.test(v.thumbnailUrl || "") ? v.thumbnailUrl : "", temas: (v.tags || []).slice(0, 8) }));
  }
  const segDe = t => { t = String(t || ""); const p = t.split(":").map(Number); if (p.length > 1 && p.every(x => !isNaN(x))) return p.reduce((a, x) => a * 60 + x, 0); const m = /(\d+)\s*(min|m\b)/i.exec(t), h = /(\d+)\s*(h|hr|hour)/i.exec(t); return (h ? h[1] * 3600 : 0) + (m ? m[1] * 60 : 0); };
  /* solo lo que de verdad trae un archivo que se ve (Internet Archive tiene fichas sin video): si no, tocas uno y «no tenía archivo». Primero en español */
  const SE_VE = ' AND format:("h.264" OR "h.264 IA" OR "512Kb MPEG4")', EN_ESP = ' AND language:(spa OR spanish OR "español" OR es)';
  const deArchivo = t => archivo(t, EN_ESP).then(l => (l.length > 7 ? l : archivo(t, "").then(m => l.concat(m)).catch(() => l)));
  async function archivo(t, idioma) {
    const r = await pedir("https://archive.org/advancedsearch.php?output=json&rows=25&sort[]=downloads+desc&" + ["identifier", "title", "creator", "runtime", "downloads", "date", "subject"].map(x => "fl[]=" + x).join("&") + "&q=" + encodeURIComponent((x => "(title:(" + x + ") OR subject:(" + x + "))")(t.replace(/[^\p{L}\p{N} ]/gu, " ")) + " AND mediatype:movies AND licenseurl:*creativecommons* AND NOT collection:(tvnews OR tvarchive)" + SE_VE + idioma));
    const uno = x => String(Array.isArray(x) ? x[0] : x || "");
    return ((r.response || {}).docs || []).map(d => ({ de: "ia", id: d.identifier, titulo: uno(d.title), canal: uno(d.creator) || "Internet Archive", canalId: uno(d.creator), seg: segDe(uno(d.runtime)), vistas: d.downloads || 0, fecha: d.date || "", foto: "https://archive.org/services/img/" + encodeURIComponent(d.identifier), temas: [].concat(d.subject || []).slice(0, 8) })).filter(v => !v.seg || v.seg >= MIN);
  }
  /* propaganda de odio que anda suelta en los archivos abiertos, disfrazada de documental: aquí no se muestra ni se recomienda */
  const VENENO = /david duke|holocuento|holohoax|sabios de si[oó]n|raza (aria|blanca)|poder blanco|white power|ku klux|hitler.{0,30}(jam[aá]s contada|never told|ten[ií]a raz)|greatest story never told|[uú]ltima batalla.{0,20}europa|europa.{0,20}([uú]ltima batalla|last battle)/i, limpio = l => l.filter(v => !VENENO.test(v.titulo + " " + v.canal));
  async function buscarLibres(t) {
    const p = [dePeertube(t, "es").then(l => (l.length > 4 ? l : dePeertube(t).then(m => l.concat(m)))).then(limpio).catch(() => null), deArchivo(t).then(limpio).catch(() => null)], r = [];
    /* si uno ya trajo harto, al otro se lo espera un segundo y medio más, no hasta el final */
    p.forEach((x, i) => x.then(l => { r[i] = l; })); await Promise.race([Promise.all(p), Promise.race(p.map(x => x.then(l => (l && l.length > 7 ? new Promise(ok => setTimeout(ok, 1500)) : new Promise(() => {})))))]); const [a, b] = r;
    if (!a && !b) throw new Error("No hay internet, o los videos libres no contestan ahora.");
    const l = []; for (let i = 0; i < 30; i++) { if (a && a[i]) l.push(a[i]); if (b && b[i]) l.push(b[i]); }
    return sinRepetir(l);
  }
  const sinRepetir = l => { const s = new Set(); return l.filter(v => v && !s.has(clave(v)) && s.add(clave(v))); };
  const buscarEn = (f, t) => (f === "yt" ? buscarYt(t) : buscarLibres(t));

  /* ---------- cinco para ti: lo que te gusta pesa, lo que ya viste no vuelve, y uno por canal ---------- */
  const norm = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const palabras = t => (norm(t || "").match(/[a-zñ]{5,}/g) || []);
  function gustos() { const p = {}; Object.values(mia.vistos).forEach(v => { const k = (v.gusta ? 3 : 1) * Math.min(1, (v.pos || 0) / 600) * Math.pow(.5, (Date.now() - v.t) / (30 * DIA)); palabras(v.titulo + " " + (v.temas || []).join(" ")).forEach(w => { p[w] = (p[w] || 0) + k; }); }); return p; }
  function puntaje(v, p) {
    const w = palabras(v.titulo + " " + (v.temas || []).join(" ")), afin = w.reduce((a, x) => a + (p[x] || 0), 0) / Math.sqrt(w.length || 1);
    return afin * 2 + Math.log10((v.vistas || 0) + 10) * .5 + (v.seg > 5400 ? -.8 : v.seg > 900 ? .4 : 0) - (mia.no[v.canalId] || 0) * 3 + Math.random() * 1.6;
  }
  const porQue = (v, k, p) => { const w = palabras(v.titulo).sort((a, b) => (p[b] || 0) - (p[a] || 0))[0], g = Object.values(mia.vistos).find(x => x.gusta && x.canalId && x.canalId === v.canalId); return g ? "Te gustó otro de " + v.canal : w && p[w] > .8 ? "Porque has visto cosas de «" + w + "»" : "Porque elegiste " + TEMAS[k][1]; };
  async function paraTi(otros) {
    const f = fuente(), dia = new Date().toDateString(), h = mia.hoy[f];
    if (!otros && h && h.dia === dia && h.l.length) return h.l;
    const k = Object.keys(mia.temas).filter(x => TEMAS[x]).sort(() => Math.random() - .5).slice(0, 3), p = gustos(), ya = new Set((h && h.dia === dia ? h.vio || [] : []));
    const r = await Promise.all(k.map(x => buscarEn(f, TEMAS[x][f === "yt" ? 2 : 3]).then(l => l.map(v => Object.assign(v, { tema: x }))).catch(e => { k.falla = e; return []; })));
    const todos = sinRepetir(r.flat()).filter(v => !mia.vistos[clave(v)] && !ya.has(clave(v)) && (mia.no[v.canalId] || 0) < 2); if (!todos.length && k.falla) throw k.falla;
    const canales = new Set(), temas = {}, l = []; todos.map(v => [v, puntaje(v, p)]).sort((a, b) => b[1] - a[1]).forEach(([v]) => { if (l.length >= 5 || canales.has(v.canalId || v.canal) || (temas[v.tema] || 0) >= Math.ceil(5 / k.length)) return; canales.add(v.canalId || v.canal); temas[v.tema] = (temas[v.tema] || 0) + 1; l.push(Object.assign(v, { porque: porQue(v, v.tema, p) })); });
    /* se miran sus archivos antes de mostrarlos: los cinco que salen, parten. (Y al tocarlos ya está todo listo) */
    if (f === "libre") { const van = await Promise.all(l.map(v => Promise.race([archivosDe(v).then(c => c.l.length > 0, () => false), new Promise(ok => setTimeout(ok, 6000, false))]))); for (let i = l.length - 1; i >= 0; i--) if (!van[i]) { const o = todos.find(v => !l.some(y => clave(y) === clave(v)) && !canales.has(v.canalId || v.canal) && !malos.has(clave(v))); malos.add(clave(l[i])); if (o && await archivosDe(o).then(c => c.l.length > 0, () => false)) { canales.add(o.canalId || o.canal); l[i] = Object.assign(o, { porque: porQue(o, o.tema, p) }); } else l.splice(i, 1); } }
    mia.hoy[f] = { dia, l, vio: [...ya, ...l.map(clave)].slice(-60) }; guardar(); return l;
  }

  /* ---------- la ventana ---------- */
  const fuente = () => mia.fuente || "libre";
  function abrir(v) {
    if (caja && caja.isConnected) { Ventanas.enfocar("videos"); if (v) verVideo(v); return; }
    Ventanas.abrir({ id: "videos", titulo: "Videos de Aló!", icono: glifo("g-video", ""), ancho: Math.min(1060, innerWidth - 40), alto: Math.min(740, innerHeight - 40), clase: "v-videos", alCerrar: () => { soltar(); caja = null; }, contenido: async c => {
      caja = c; hoja(c); c.innerHTML = '<div class="vi"></div>'; caja = $(".vi", c);
      caja.addEventListener("click", clic); ["pointerover", "pointerdown", "focusin"].forEach(t => caja.addEventListener(t, adelantarse, { passive: true })); caja.addEventListener("submit", e => { e.preventDefault(); if (e.target.matches(".vi-buscar")) buscar($("input", e.target).value.trim()); });
      if (v) return verVideo(v);
      inicio(); if (!yt) { await estadoYt(); if (caja && !ver) inicio(); }
    } });
  }
  function hoja(c) { if (!$('link[data-vi]')) document.head.appendChild(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "css/videos.css?v=" + VERSION })).dataset.vi = "1"; if (typeof Afuera !== "undefined") Afuera.vestir(docDe(c), "css/videos.css?v=" + VERSION); }
  let mostrados = new Map();
  function tarjeta(v, grande) {
    const k = clave(v), x = mia.vistos[k], a = x && x.dur ? Math.min(100, x.pos / x.dur * 100) : 0; mostrados.set(k, v);
    return `<article class="vi-t${grande ? " grande" : ""}"><button type="button" class="vi-ver" data-ver="${esc(k)}"><span class="vi-foto">${v.foto ? `<img src="${esc(v.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}<span class="m-play">▶</span>${v.seg ? `<em>${tiempo(v.seg)}</em>` : ""}${a > 1 ? `<i class="vi-av"><i style="width:${a}%"></i></i>` : ""}</span><span class="vi-tx"><b>${esc(v.titulo)}</b><small>${esc(v.canal || "")}${v.vistas ? " · " + cuenta(v.vistas) : ""}</small>${v.porque ? `<small class="vi-pq">${esc(v.porque)}</small>` : ""}</span></button>${v.porque ? `<button type="button" class="vi-no" data-no="${esc(k)}" title="No me interesa" aria-label="No me interesa">✕</button>` : ""}</article>`;
  }
  const cab = t => `<form class="vi-buscar" role="search"><input type="search" enterkeyhint="search" autocomplete="off" placeholder="Busca un video, o pega un enlace" aria-label="Buscar videos" value="${esc(t || "")}"><button type="submit" class="btn-aero">Buscar</button></form>
    <div class="vi-fuentes" role="tablist">${[["libre", "Sin anuncios"], ["yt", "YouTube"]].map(([k, n]) => `<button type="button" role="tab" data-fuente="${k}" aria-selected="${fuente() === k}">${n}</button>`).join("")}</div>`;
  const cargando = t => `<div class="vi-espera"><span class="vista-progreso lenta"><i></i></span><small>${t}</small></div>`;
  async function inicio(otros) {
    soltar(); ver = null; if (!caja) return; const n = ++turno, f = fuente(), conTemas = Object.keys(mia.temas).length;
    const sigue = Object.entries(mia.vistos).filter(([, v]) => v.pos > 30 && v.dur && v.pos < v.dur - 60).sort((a, b) => b[1].t - a[1].t).slice(0, 4).map(([k, v]) => Object.assign({ seg: v.dur }, v, { de: k.split(":")[0], id: k.slice(k.indexOf(":") + 1) }));
    caja.innerHTML = `<div class="v-scroll vi-inicio">${cab()}
      ${f === "yt" && !(yt && yt.clave) ? sinClave() : conTemas ? `<h2 class="vi-tit">Para ti, hoy <small>cinco, y se acaba</small> <button type="button" class="btn" data-v="otros">Otros cinco</button></h2><div class="vi-cinco">${cargando("Eligiendo tus cinco…")}</div>` : `<h2 class="vi-tit">¿Qué te gusta?</h2><p class="nota">Elige unos cuantos y te muestro cinco videos al día, de más de 10 minutos. Esto se queda en tu equipo.</p>`}
      ${sigue.length ? `<h2 class="vi-tit">Seguir viendo</h2><div class="vi-fila">${sigue.map(v => tarjeta(v)).join("")}</div>` : ""}
      ${mia.guardados.length ? `<h2 class="vi-tit">Para después</h2><div class="vi-fila">${mia.guardados.slice(0, 8).map(v => tarjeta(v)).join("")}</div>` : ""}
      <h2 class="vi-tit chico">Tus temas</h2><div class="vi-temas">${Object.entries(TEMAS).map(([k, t]) => `<button type="button" data-tema="${k}" aria-pressed="${!!mia.temas[k]}">${emoHtml(t[0])}${t[1]}</button>`).join("")}</div>${conTemas ? "" : '<div class="pt-acciones"><button type="button" class="btn-aero" data-v="listo" disabled>Mostrarme los cinco</button></div>'}
      <p class="nota vi-pie">${f === "yt" ? "YouTube sin tu cuenta y sin anuncios, en el reproductor de Aló!. Lo busca tu PC con yt-dlp; si YouTube no deja, se abre en su reproductor (y ahí sí puede haber anuncios)." : "Sin anuncios: se ven en el reproductor de Aló!, directo desde PeerTube e Internet Archive, y se pueden descargar. La licencia la pone quien subió cada uno."} Lo que ves no sale de este equipo.</p></div>`;
    const c = q(".vi-cinco"); if (!c) return;
    try { const l = await paraTi(otros); if (n !== turno || !c.isConnected) return; c.innerHTML = l.length ? l.map((v, i) => tarjeta(v, !i)).join("") : '<p class="nota">Hoy no encontré videos nuevos de tus temas. Prueba con otros temas o con el buscador.</p>'; }
    catch (e) { if (n === turno && c.isConnected) c.innerHTML = `<p class="nota">⚠ ${esc(e.message)}</p>`; }
  }
  const sinClave = () => `<div class="vi-guia">${Disquera.activarHtml("Busca en YouTube sin cuenta ni clave")}<p class="nota">Mientras tanto, pega arriba cualquier enlace de YouTube, o usa <b>Sin anuncios</b>.</p></div>`;
  async function buscar(t, mas) {
    if (!t) return inicio(); const enl = VerAqui.leer(t); if (enl) { if (enl.de === "yt") return verVideo({ de: "yt", id: enl.id }); return VerAqui.abrir(enl); }
    soltar(); ver = null; const n = ++turno, f = fuente();
    caja.innerHTML = `<div class="v-scroll vi-inicio"><button type="button" class="vi-volver" data-v="inicio">‹ Inicio</button>${cab(t)}<div class="vi-res">${f === "yt" && !(yt && yt.clave) ? sinClave() : cargando("Buscando «" + esc(t) + "»…")}</div></div>`; if (f === "yt" && !(yt && yt.clave)) return;
    const c = q(".vi-res");
    try {
      const l = await buscarEn(f, t); if (n !== turno || !c.isConnected) return; let van = 5;
      /* los que salen se revisan mientras los miras: el que no trae video, o está en una página caída, se va solo */
      const revisa = () => { if (f !== "libre") return; l.slice(0, van).forEach(v => { if (v._ok) return; v._ok = 1; archivosDe(v).then(x => x.l.length > 0, () => false).then(bien => { if (bien || n !== turno || !c.isConnected) return; malos.add(clave(v)); const i = l.indexOf(v), x = $(`[data-ver="${CSS.escape(clave(v))}"]`, c); if (i < 0) return; l.splice(i, 1); if (x) x.closest(".vi-t").remove(); if (l[van - 1]) { const li = $(".vi-lista", c); if (li) li.insertAdjacentHTML("beforeend", tarjeta(l[van - 1])); } else if (!l.length) pinta(); revisa(); }); }); };
      const pinta = () => { revisa(); c.innerHTML = l.length ? `<div class="vi-lista">${l.slice(0, van).map(v => tarjeta(v)).join("")}</div>${van < l.length ? '<div class="pt-acciones"><button type="button" class="btn" data-mas>Cinco más</button></div>' : ""}` : `<p class="nota">Nada de más de 10 minutos con «${esc(t)}»${f === "libre" ? " entre los videos libres. Prueba en YouTube." : "."}</p>`; const b = $("[data-mas]", c); if (b) b.onclick = () => { van += 5; pinta(); }; };
      pinta();
    } catch (e) { if (n === turno && c.isConnected) c.innerHTML = `<p class="nota">⚠ ${esc(e.message)}</p>`; }
  }
  function clic(e) {
    const b = e.target.closest("button"); if (!b || !caja) return; const d = b.dataset;
    if (d.ver) return verVideo(mostrados.get(d.ver));
    if (d.no) { const v = mostrados.get(d.no); mia.no[v.canalId] = (mia.no[v.canalId] || 0) + 1; const h = mia.hoy[fuente()]; if (h) h.l = h.l.filter(x => clave(x) !== d.no); guardar(); b.closest(".vi-t").remove(); return App.toast({ mini: true, titulo: "Anotado", texto: "Menos de " + v.canal + ".", dura: 2500 }); }
    if (d.fuente) { mia.fuente = d.fuente; guardar(); const i = q(".vi-buscar input"), res = q(".vi-res"); return res && i.value.trim() ? buscar(i.value.trim()) : inicio(); }
    if (d.tema) { if (mia.temas[d.tema]) delete mia.temas[d.tema]; else mia.temas[d.tema] = 1; mia.hoy = {}; guardar(); b.setAttribute("aria-pressed", !!mia.temas[d.tema]); const l = q("[data-v=listo]"); if (l) l.disabled = !Object.keys(mia.temas).length; return; }
    if ("activar" in d) return Disquera.activar(() => { const g = caja && q(".vi-guia"); if (g) g.outerHTML = sinClave(); }).then(estadoYt).then(() => { if (yt.clave && !ver) { mia.fuente = "yt"; guardar(); inicio(); } });
    if (d.v === "otros") return inicio(true); if (d.v === "inicio" || d.v === "listo") return inicio();
    if (ver && d.c) return ver.accion(d.c, b);
  }

  /* ---------- los dos motores, con los mismos mandos ---------- */
  function motorVideo(el, alCambiar) {
    const v = $("video", el); ["play", "pause", "timeupdate", "progress", "loadedmetadata", "volumechange", "ratechange", "ended"].forEach(t => v.addEventListener(t, () => alCambiar(t)));
    return { v, tocar: () => v.play().catch(() => {}), pausa: () => v.pause(), ir: s => { v.currentTime = s; }, vel: x => { v.playbackRate = x; }, volumen: x => { v.volume = x; v.muted = !x; }, mudo: x => { v.muted = x; },
      get t() { return v.currentTime || 0; }, get dur() { return isFinite(v.duration) ? v.duration : 0; }, get quieto() { return v.paused; }, get callado() { return v.muted; }, get rap() { return v.playbackRate; }, soltar: () => { v.pause(); v.removeAttribute("src"); v.load(); } };
  }
  /* el reproductor oficial de YouTube se maneja con mensajes (lo mismo que hace su iframe_api, sin traer su programa) */
  function motorYt(el, alCambiar) {
    const f = $("iframe", el), w = vistaDe(el), st = { t: 0, dur: 0, estado: -1, rap: 1, callado: false, cuando: 0 };
    const mandar = (func, args = []) => { try { f.contentWindow.postMessage(JSON.stringify({ event: "command", func, args }), "*"); } catch (e) { /* aún no carga */ } };
    const oir = e => { if (e.source !== f.contentWindow || !/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return; let d; try { d = JSON.parse(e.data); } catch (er) { return; } st.oyo = true;
      if (d.event === "onError") return alCambiar("error", d.info); const i = d.info; if (!i || typeof i !== "object") return;
      if (i.currentTime != null) { st.t = i.currentTime; st.cuando = performance.now(); } if (i.duration) st.dur = i.duration; if (i.playbackRate) st.rap = i.playbackRate; if (i.muted != null) st.callado = i.muted;
      if (i.playerState != null && i.playerState !== st.estado) { st.estado = i.playerState; alCambiar(i.playerState === 0 ? "ended" : i.playerState === 1 ? "play" : "pause"); } alCambiar("timeupdate"); };
    w.addEventListener("message", oir); const t = setInterval(() => { if (st.oyo || !f.isConnected) return clearInterval(t); try { f.contentWindow.postMessage('{"event":"listening","id":1,"channel":"widget"}', "*"); } catch (e) { /* cargando */ } }, 400);
    return { tocar: () => mandar("playVideo"), pausa: () => mandar("pauseVideo"), ir: s => { st.t = s; mandar("seekTo", [s, true]); }, vel: x => { st.rap = x; mandar("setPlaybackRate", [x]); }, volumen: x => { mandar(x ? "unMute" : "mute"); mandar("setVolume", [Math.round(x * 100)]); }, mudo: x => { st.callado = x; mandar(x ? "mute" : "unMute"); },
      get t() { return st.t + (st.estado === 1 ? Math.min(1.5, (performance.now() - st.cuando) / 1000) * st.rap : 0); }, get dur() { return st.dur; }, get quieto() { return st.estado !== 1; }, get callado() { return st.callado; }, get rap() { return st.rap; }, soltar: () => { clearInterval(t); w.removeEventListener("message", oir); f.src = "about:blank"; } };
  }
  /* las calidades de un video libre, de mejor a peor. Se guardan: con el mouse encima ya se van pidiendo, y al tocarlo parte altiro */
  const fichas = new Map(), malos = new Set(), caidos = new Set();
  function archivosDe(v) { const k = clave(v); if (!fichas.has(k)) { if (fichas.size > 80) fichas.clear(); const p = calidades(v); fichas.set(k, p); p.catch(() => fichas.delete(k)); } return fichas.get(k); }
  function adelantarse(e) { const b = e.target.closest && e.target.closest("[data-ver]"), v = b && mostrados.get(b.dataset.ver); if (v && (v.de !== "yt" || e.type === "pointerdown" && yt && yt.clave && Flujo.puede())) archivosDe(v).catch(() => {}); }
  async function calidades(v) {
    if (v.de === "yt") { /* lo pide tu servidor con yt-dlp (servidor/bajador_video.go), y los pedazos pasan por él: igual en el PC, Android y iPhone */
      const s = Matrix.sesion(), d = await Matrix.alo("GET", "/_alo/bajador/video/" + encodeURIComponent(v.id)), raizV = s.hs.replace(/\/$/, "") + "/_alo/bajador/", M = window.ManagedMediaSource || window.MediaSource, l = (d.videos || []).filter(x => M.isTypeSupported('video/mp4; codecs="' + x.codecs + '"'));
      return { indice: true, cab: { Authorization: "Bearer " + s.token }, flujo: l.map(x => ({ url: raizV + "video/" + v.id + "/" + x.f, alto: x.alto, ritmo: x.ritmo, codecs: x.codecs + ", " + d.audio.codecs, audio: raizV + "video/" + v.id + "/" + d.audio.f })), l: l.map((x, i) => ({ n: x.alto, nombre: x.alto + "p" + (x.fps > 30 ? x.fps : ""), url: "", baja: raizV + "guardar/" + v.id + "/" + x.f, tam: (x.bytes || 0) + (d.audio.bytes || 0), flujo: i })), licencia: "", desc: "", pagina: "https://www.youtube.com/watch?v=" + v.id, datos: { titulo: d.titulo, canal: d.canal, seg: d.seg } };
    }
    if (v.de === "pt") {
      const [uuid, host] = v.id.split("@"); if (caidos.has(host)) throw new Error("su página no contesta"); let d; try { d = await pedir("https://" + host + "/api/v1/videos/" + encodeURIComponent(uuid), 7000); } catch (e) { if (!/^contestó \d/.test(e.message)) caidos.add(host); throw e; }
      const pl = (d.streamingPlaylists || [])[0] || {}, orden = l => (l || []).filter(x => /^https:/.test(x.fileUrl) && x.resolution.id).sort((a, b) => b.resolution.id - a.resolution.id), web = orden(d.files), trozos = orden(pl.files), sonido = (pl.files || []).find(x => !x.resolution.id);
      /* bajar: si viene con el sonido aparte, su página los junta */
      const baja = x => (!d.downloadEnabled ? "" : x.hasAudio === false && sonido ? "https://" + host + "/download/videos/generate/" + encodeURIComponent(uuid) + "?videoFileIds=" + x.id + "&videoFileIds=" + sonido.id : x.fileUrl), archivo = x => ({ n: x.resolution.id, nombre: x.resolution.label || x.resolution.id + "p", url: x.fileUrl, baja: baja(x), tam: x.size });
      let l = web.map(archivo), flujo = null;
      /* en pedacitos (HLS): los lee el motor de Aló! (js/flujo.js). El iPhone lo entiende solo */
      if (!l.length && /^https:/.test(pl.playlistUrl || "")) {
        if (Flujo.puede()) { const c = await Flujo.calidades(pl.playlistUrl); flujo = c; l = c.map((x, i) => { const y = trozos.find(z => z.resolution.id === x.alto) || trozos[i]; return Object.assign(y ? archivo(y) : { tam: 0, baja: "" }, { n: x.alto, nombre: x.alto + "p", url: pl.playlistUrl, flujo: i }); }); }
        else if (document.createElement("video").canPlayType("application/vnd.apple.mpegurl")) l = [{ n: 720, nombre: "Automática", url: pl.playlistUrl, baja: trozos[0] ? baja(trozos[0]) : "", tam: 0 }];
      }
      return { l, flujo, licencia: (d.licence || {}).label || "", desc: d.description || "", pagina: d.url || "https://" + host + "/w/" + uuid, datos: { titulo: d.name, canal: (d.channel || {}).displayName, seg: d.duration } };
    }
    const d = await pedir("https://archive.org/metadata/" + encodeURIComponent(v.id)), f = (d.files || []).filter(x => /\.(mp4|webm|ogv)$/i.test(x.name) && !/sample|trailer/i.test(x.name)).map(x => ({ n: +x.height || 360, nombre: (x.height || 360) + "p", url: "https://archive.org/download/" + encodeURIComponent(v.id) + "/" + x.name.split("/").map(encodeURIComponent).join("/"), tam: +x.size || 0, seg: segDe(x.length) || +x.length || 0, listo: x.source === "derivative" && /\.mp4$/i.test(x.name) })).sort((a, b) => b.n - a.n || b.listo - a.listo), m = d.metadata || {};
    return { l: f.filter((x, i) => f.findIndex(y => y.n === x.n) === i).map(x => Object.assign(x, { baja: x.url })), licencia: /publicdomain/.test(m.licenseurl || "") ? "Dominio público" : m.licenseurl ? "Creative Commons" : "", desc: String(Array.isArray(m.description) ? m.description[0] : m.description || "").replace(/<[^>]+>/g, " "), pagina: "https://archive.org/details/" + encodeURIComponent(v.id), datos: { titulo: m.title, canal: String(m.creator || ""), seg: f[0] && f[0].seg } };
  }

  /* ---------- ver uno ---------- */
  function soltar() { if (ver) { ver.recordar(true); if (ver.flujo) ver.flujo.soltar(); ver.motor && ver.motor.soltar(); clearInterval(ver.reloj); clearTimeout(ver.espera); clearTimeout(ver.dormir); ver = null; if (typeof Reproductor !== "undefined" && Reproductor.callar) Reproductor.callar(false); } }
  async function verVideo(v0) {
    if (!v0 || !caja) return; soltar(); if (v0.de === "yt" && !yt) await estadoYt().catch(() => {});
    /* YouTube: con el buscador activado en tu PC, se ve en el reproductor de Aló!, sin anuncios. Si YouTube no quiere, en el suyo */
    const oficial = v0.de === "yt" && (v0.oficial || !(yt && yt.clave) || !Flujo.puede()), n = ++turno, v = Object.assign({}, v0), k = clave(v), ya = mia.vistos[k] || {}, desde = v.desde || ya.pos > 30 && !(ya.dur && ya.pos > ya.dur - 60) ? v.desde || Math.max(0, ya.pos - 4) : 0;
    if (typeof Reproductor !== "undefined" && Reproductor.callar) Reproductor.callar(true);
    const b = (c, h, t, x = "") => `<button type="button" class="wmp-b ${x}" data-c="${c}" title="${t}" aria-label="${t}">${h}</button>`;
    caja.innerHTML = `<div class="v-scroll vi-cine"><button type="button" class="vi-volver" data-v="inicio">‹ Videos</button><div class="vi-pantalla ${oficial ? "yt" : "libre"}">${oficial ? `<iframe allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" title="Reproductor de YouTube" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?enablejsapi=1&autoplay=1&playsinline=1&rel=0&hl=es-419&cc_lang_pref=es&start=${Math.floor(desde)}${/^https?:/.test(location.origin) ? "&origin=" + encodeURIComponent(location.origin) : ""}"></iframe>` : `<video playsinline preload="auto"></video>${cargando("Abriendo el video…")}`}</div><div class="vi-dice" role="status" hidden></div>
      <div class="vi-mandos"><div class="wmp-linea vi-linea"><span class="wmp-cargado"></span><span class="vi-ab"></span><span class="wmp-hecho"></span><input type="range" class="wmp-buscar" min="0" max="1000" value="0" aria-label="Avanzar o retroceder"><span class="vi-puntos"></span></div>
        <div class="vi-bts"><span class="vi-reloj">0:00 / ${tiempo(v.seg)}</span><span class="vi-centro">${b("atras", G.atras, "Retroceder 10 s (J)")}<button type="button" class="wmp-play" data-c="play" title="Reproducir o pausar (K)" aria-label="Reproducir">${G.play}</button>${b("adel", G.adel, "Adelantar 10 s (L)")}${b("mudo", G.vol, "Silenciar (M)")}<input type="range" class="wmp-vol" min="0" max="100" value="${Almacen.leer("videosVol", 100)}" aria-label="Volumen"></span>
          <span class="vi-mas">${b("vel", "1×", "Velocidad (< y >)", "wmp-txt")}${b("ab", "A-B", "Repetir un pedazo: toca al principio y al final", "wmp-txt")}${b("marca", "🔖", "Marcar este momento (B)", "wmp-txt")}${!oficial ? b("cal", "Auto", "Calidad", "wmp-txt") : ""}${b("dormir", "🌙", "Apagar solo", "wmp-txt")}${docDe(caja) === document && !esMovil() ? b("mini", "▣", "Chiquito en una esquina", "wmp-txt") : ""}${b("completa", G.completa, "Pantalla completa (F)")}</span></div></div>
      <div class="vi-info"><h2>${esc(v.titulo || "Video")}</h2><p class="vi-canal">${esc(v.canal || "")}</p><div class="vi-acc"><button type="button" class="btn" data-c="gusta" aria-pressed="${!!ya.gusta}">👍 Me gusta</button><button type="button" class="btn" data-c="despues" aria-pressed="${mia.guardados.some(x => clave(x) === k)}">🕒 Para después</button><button type="button" class="btn" data-c="mandar">${glifo("g-enviar", "")} Mandar</button>${v.de === "yt" ? '<button type="button" class="btn" data-c="musica">🎵 A mi música</button>' : ""}${!oficial ? `<button type="button" class="btn" data-c="bajar" hidden>⬇ Descargar</button>` : ""}<a class="vi-fuera" target="_blank" rel="noopener" href="${v.de === "yt" ? "https://www.youtube.com/watch?v=" + encodeURIComponent(v.id) : "#"}">${v.de === "yt" ? "Ver en YouTube" : "Ver en su página"}</a></div><div class="vi-marcas"></div><p class="vi-desc"></p></div></div>`;
    if (v.foto && !oficial) $("video", caja).poster = v.foto;
    const pant = q(".vi-pantalla"), linea = q(".wmp-buscar"), dice = t => { const x = q(".vi-dice"); if (!x) return; x.textContent = t; x.hidden = false; clearTimeout(dice.t); dice.t = setTimeout(() => { x.hidden = true; }, 2600); };
    let arrastra = false, ab = [], cortes = [], cal = null, cualCal = 0, partio = false;
    const cambio = (que, dato) => {
      if (!ver || ver.n !== n || !caja) return; const m = ver.motor, d = m.dur || v.seg || 0, t = m.t;
      if (que === "error") { dice(dato === 150 || dato === 101 ? "Su dueño no deja verlo fuera de YouTube." : dato === 153 ? "YouTube no reconoció la app." : "Este video no se puede ver aquí."); return; }
      q(".vi-reloj").textContent = tiempo(t) + " / " + tiempo(d); if (!arrastra) linea.value = d ? Math.round(t / d * 1000) : 0; q(".wmp-hecho").style.width = (d ? t / d * 100 : 0) + "%";
      if (m.v && m.v.buffered.length) q(".wmp-cargado").style.width = (d ? m.v.buffered.end(m.v.buffered.length - 1) / d * 100 : 0) + "%";
      const p = q("[data-c=play]"); p.innerHTML = m.quieto ? G.play : G.pausa; q("[data-c=mudo]").innerHTML = m.callado ? G.mudo : G.vol; q("[data-c=vel]").textContent = m.rap + "×";
      if (ab.length === 2 && t >= ab[1]) m.ir(ab[0]);
      if (que === "play" && !partio) { partio = true; if (desde) dice("Sigues donde quedaste: " + tiempo(desde)); }
      if (que === "ended") { ver.recordar(true); if (ver.finDuerme) return; }
      if (que === "timeupdate" && Date.now() - (ver.guardo || 0) > 5000) { ver.guardo = Date.now(); ver.recordar(); }
    };
    const pintarMarcas = () => { const l = mia.marcas[k] || [], d = (ver && ver.motor && ver.motor.dur) || v.seg || 0, c = q(".vi-marcas"); if (!c) return; q(".vi-puntos").innerHTML = d ? l.map(x => `<i style="left:${x.s / d * 100}%"></i>`).join("") : ""; c.innerHTML = l.length ? `<h3>Tus marcas</h3>${l.map((x, i) => `<div><button type="button" class="vi-ir" data-c="ir" data-s="${x.s}">${tiempo(x.s)}</button><input type="text" value="${esc(x.txt || "")}" placeholder="Escribe una nota…" maxlength="160" data-nota="${i}" aria-label="Nota de ${tiempo(x.s)}"><button type="button" class="wmp-b" data-c="sacar" data-i="${i}" aria-label="Quitar">✕</button></div>`).join("")}` : ""; };
    const accion = (a, bt) => {
      const m = ver.motor; if (a === "musica") { bt.disabled = true; dice("Bajando a tu música…"); return Disquera.bajarSuelta({ id: v.id, titulo: v.titulo || "", canal: v.canal || "" }).then(ok => { bt.disabled = false; if (ok) { bt.textContent = "✓ En tu música"; } }); } if (!m && !["gusta", "despues", "mandar"].includes(a)) return; const d = m ? m.dur || v.seg || 0 : 0, salto = s => { m.ir(Math.max(0, Math.min(d ? d - 1 : 1e9, m.t + s))); dice((s > 0 ? "+" : "−") + Math.abs(s) + " s"); };
      if (a === "play") { if (m.quieto) m.tocar(); else m.pausa(); } else if (a === "atras") salto(-10); else if (a === "adel") salto(10); else if (a === "atras5") salto(-5); else if (a === "adel5") salto(5); else if (a === "mudo") { m.mudo(!m.callado); cambio(); }
      else if (a === "ir") { m.ir(+bt.dataset.s); m.tocar(); } else if (a === "sacar") { mia.marcas[k].splice(+bt.dataset.i, 1); if (!mia.marcas[k].length) delete mia.marcas[k]; guardar(); pintarMarcas(); }
      else if (a === "vel") menuDe(bt, [.25, .5, .75, .9, 1, 1.1, 1.25, 1.5, 1.75, 2].concat(oficial ? [] : [2.5, 3]).map(x => [String(x).replace(".", ",") + "×" + (x === 1 ? " (normal)" : ""), () => { m.vel(x); cambio(); }]));
      else if (a === "mas" || a === "menos") { m.vel(Math.max(.25, Math.min(oficial ? 2 : 3, m.rap + (a === "mas" ? .25 : -.25)))); dice("Velocidad " + m.rap + "×"); cambio(); }
      else if (a === "ab") { if (ab.length === 2) ab = []; else ab.push(m.t); if (ab.length === 2 && ab[1] < ab[0] + 1) ab = []; bt.setAttribute("aria-pressed", ab.length > 0); const x = q(".vi-ab"); x.style.left = d && ab.length ? ab[0] / d * 100 + "%" : "0"; x.style.width = d && ab.length === 2 ? (ab[1] - ab[0]) / d * 100 + "%" : ab.length ? "3px" : "0"; dice(ab.length === 2 ? "Repitiendo de " + tiempo(ab[0]) + " a " + tiempo(ab[1]) : ab.length ? "Empieza en " + tiempo(ab[0]) + ". Toca A-B de nuevo donde termina" : "Sin repetir"); }
      else if (a === "marca") { const l = mia.marcas[k] || (mia.marcas[k] = []); l.push({ s: Math.floor(m.t), txt: "" }); l.sort((x, y) => x.s - y.s); guardar(); pintarMarcas(); dice("Marcado en " + tiempo(m.t)); }
      else if (a === "dormir") menuDe(bt, [["En 15 minutos", 15], ["En 30 minutos", 30], ["En 1 hora", 60], ["Al terminar el video", 0], ["No apagar", -1]].map(([t, x]) => [t, () => { clearTimeout(ver.dormir); ver.finDuerme = x === 0; if (x > 0) ver.dormir = setTimeout(() => { if (ver) { ver.motor.pausa(); ver.recordar(true); } }, x * 60000); bt.setAttribute("aria-pressed", x >= 0); dice(x > 0 ? "Se apaga en " + x + " minutos. Buenas noches 🌙" : x ? "No se apaga solo" : "Se apaga al terminar"); }]));
      else if (a === "completa") { const w = oficial ? pant : q(".vi-cine"), doc = docDe(w); (doc.fullscreenElement ? doc.exitFullscreen() : w.requestFullscreen ? w.requestFullscreen() : Promise.reject(new Error("no"))).catch(() => { if (m.v && m.v.webkitEnterFullscreen) m.v.webkitEnterFullscreen(); }); }
      else if (a === "mini") { const w = caja.closest(".ventana"); w.classList.toggle("vi-mini"); bt.setAttribute("aria-pressed", w.classList.contains("vi-mini")); }
      else if (a === "cal") menuDe(bt, [["Automática", () => { ver.fija = false; if (ver.flujo) ver.flujo.automatica(); bt.textContent = "Auto"; }]].concat(cal.l.map((x, i) => [x.nombre + (x.tam ? " · " + Math.round(x.tam / 1048576) + " MB" : ""), () => { ver.fija = true; poner(i); bt.textContent = x.nombre; }])));
      else if (a === "bajar" && bajandoV.has(k)) bajandoV.get(k).abort();
      else if (a === "bajar") menuDe(bt, cal.l.filter(x => x.baja).map(x => [x.nombre + (x.tam ? " · " + Math.round(x.tam / 1048576) + " MB" : ""), () => descargar(x, v, vistaDe(caja), cal.cab)]));
      else if (a === "gusta") { const x = mia.vistos[k] || (mia.vistos[k] = base()); x.gusta = !x.gusta; if (x.gusta) mia.no[v.canalId] = 0; guardar(); bt.setAttribute("aria-pressed", x.gusta); }
      else if (a === "despues") { const i = mia.guardados.findIndex(x => clave(x) === k); if (i < 0) mia.guardados.unshift(ficha()); else mia.guardados.splice(i, 1); mia.guardados = mia.guardados.slice(0, 60); guardar(); bt.setAttribute("aria-pressed", i < 0); }
      else if (a === "mandar" && window.aloMandarTexto) { const s = m ? Math.floor(m.t) : 0; window.aloMandarTexto((v.titulo ? v.titulo + "\n" : "") + (v.de === "yt" ? "https://youtu.be/" + v.id + (s > 20 ? "?t=" + s : "") : (cal && cal.pagina) || ""), v.titulo || "el video"); }
    };
    const ficha = () => ({ de: v.de, id: v.id, titulo: v.titulo, canal: v.canal, canalId: v.canalId, seg: v.seg, foto: v.foto, temas: v.temas, vistas: v.vistas }), base = () => Object.assign(ficha(), { t: Date.now(), pos: 0, dur: v.seg || 0 });
    ver = { n, v, motor: null, accion, reloj: 0, recordar(ya2) { const m = this.motor; if (!m || !m.t) return; const x = mia.vistos[k] = Object.assign(base(), mia.vistos[k] || {}, ficha(), { t: Date.now(), pos: Math.floor(m.t), dur: Math.floor(m.dur || v.seg || 0) }); if (ya2 && x.dur && x.pos > x.dur - 60) { mia.guardados = mia.guardados.filter(y => clave(y) !== k); } guardar(); } };
    linea.addEventListener("input", () => { arrastra = true; const d = ver && ver.motor && ver.motor.dur; if (d) { q(".wmp-hecho").style.width = linea.value / 10 + "%"; dice(tiempo(linea.value / 1000 * d)); if (!oficial) ver.motor.ir(linea.value / 1000 * d); } });
    linea.addEventListener("change", () => { const m = ver && ver.motor; if (m && m.dur) m.ir(linea.value / 1000 * m.dur); arrastra = false; });
    q(".wmp-vol").addEventListener("input", e => { if (ver && ver.motor) ver.motor.volumen(e.target.value / 100); Almacen.escribir("videosVol", +e.target.value); });
    q(".vi-marcas").addEventListener("change", e => { if (e.target.dataset.nota) { mia.marcas[k][+e.target.dataset.nota].txt = e.target.value; guardar(); } });
    const vent = caja.closest(".ventana"); vent.tabIndex = -1; vent.onkeydown = e => { if (!ver || e.target.closest("input[type=text],input[type=search],textarea") || e.ctrlKey || e.metaKey || e.altKey) return; const a = { " ": "play", k: "play", j: "atras", l: "adel", ArrowLeft: "atras5", ArrowRight: "adel5", m: "mudo", f: "completa", b: "marca", ">": "mas", "<": "menos" }[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!a || (a === "play" && e.target.tagName === "BUTTON" && e.key === " ")) return; e.preventDefault(); accion(a, q(`[data-c="${a}"]`) || q("[data-c=play]")); };
    vent.focus({ preventScroll: true });
    const datos = d => { if (!d) return; v.titulo = v.titulo || d.titulo; v.canal = v.canal || d.canal; v.seg = v.seg || d.seg || 0; if (q(".vi-info h2")) { q(".vi-info h2").textContent = v.titulo || "Video"; q(".vi-canal").textContent = [v.canal, cuenta(v.vistas), v.fecha && String(v.fecha).slice(0, 4)].filter(Boolean).join(" · "); } };
    datos({}); pintarMarcas();
    if (oficial) {
      if (v0.motivo) dice(v0.motivo);
      ver.motor = motorYt(pant, cambio); v.foto = v.foto || "https://i.ytimg.com/vi/" + encodeURIComponent(v.id) + "/mqdefault.jpg";
      if (!v.titulo) pedir("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + v.id)).then(r => { if (ver && ver.n === n) datos({ titulo: r.title, canal: r.author_name }); }).catch(() => {});
      return;
    }
    /* no partió: se dice, y se ofrece seguir con otro. Nunca un cuadro negro */
    const noPartio = t => { if (!ver || ver.n !== n) return; if (v.de === "yt") { window.aloAnotar && aloAnotar("YouTube en Aló!: " + t); fichas.delete(k); return verVideo(Object.assign({}, v0, { oficial: true, desde: ver.motor ? ver.motor.t : desde, motivo: "YouTube no dejó verlo aquí esta vez: va en su reproductor" })); } clearTimeout(ver.espera); malos.add(k); if (ver.flujo) { ver.flujo.soltar(); ver.flujo = null; } const otro = [...mostrados.values()].find(x => x.de !== "yt" && clave(x) !== k && !malos.has(clave(x))); pant.innerHTML = `<div class="vi-nopartio"><p>${esc(t)}</p>${otro ? '<button type="button" class="btn-aero" data-otro>Ver otro parecido</button>' : ""}<button type="button" class="btn" data-reintenta>Probar de nuevo</button></div>`; const o = $("[data-otro]", pant); if (o) o.onclick = () => verVideo(otro); $("[data-reintenta]", pant).onclick = () => { malos.delete(k); fichas.delete(k); verVideo(v0); }; };
    const vigilar = () => { clearTimeout(ver.espera); ver.espera = setTimeout(() => { const el = $("video", pant); if (!ver || ver.n !== n || !el || partio && el.currentTime > desde || el.readyState > 2 || el.paused && el.readyState > 1) return; if (!ver.flujo && cualCal < cal.l.length - 1) { poner(cualCal + 1); dice("Va lento: probando en " + cal.l[cualCal].nombre); } else noPartio("Este video no quiso partir: su página está lenta o caída."); }, 9000); };
    function poner(i) {
      const x = cal.l[i]; if (ver.flujo) { cualCal = i; return ver.flujo.cambiar(x.flujo); } vigilar();
      const m = ver.motor, t = m ? m.t : desde, va = !m || !m.quieto; cualCal = i; const el = $("video", pant); if (!m) ver.motor = motorVideo(pant, cambio);
      if (x.flujo != null) { ver.flujo = Flujo.abrir(el, cal.flujo, x.flujo, { indice: cal.indice, cab: cal.cab, desde: t, tope, alCambiar: n => { cualCal = cal.l.findIndex(y => y.flujo === n); }, alFallar: () => noPartio("Este video se cortó: su página dejó de contestar.") }); if (va) el.play().catch(() => {}); el.addEventListener("loadedmetadata", pintarMarcas, { once: true }); return; }
      el.src = x.url; el.onloadedmetadata = () => { if (t) el.currentTime = t; if (va) el.play().catch(() => {}); pintarMarcas(); }; }
    try { cal = await archivosDe(v); if (!ver || ver.n !== n) return; if (!cal.l.length) throw new Error("no trae un archivo que se pueda ver"); }
    catch (e) { if (ver && ver.n === n) noPartio("Este video no se puede ver ahora: " + (e.name === "AbortError" || e.name === "TypeError" ? "su página no contesta" : /^contestó \d/.test(e.message) ? "su página está con problemas" : e.message) + "."); return; }
    const esp = $(".vi-espera", pant), el = $("video", pant); datos(cal.datos); const red = navigator.connection || {}, tope = red.saveData ? 360 : red.downlink && red.downlink < 3 ? 480 : esMovil() ? 720 : 1080;
    q(".vi-fuera").href = cal.pagina; q("[data-c=bajar]").hidden = !cal.l.some(x => x.baja); q(".vi-desc").textContent = (cal.licencia ? "Licencia: " + cal.licencia + ". " : "") + cal.desc.slice(0, 700);
    el.volume = Almacen.leer("videosVol", 100) / 100; el.addEventListener("playing", () => { if (esp) esp.remove(); /* solo se oye: su formato de imagen no lo entiende este equipo */ setTimeout(() => { if (!ver || ver.n !== n || el.videoHeight || el.readyState < 2) return; if (!ver.flujo && cualCal < cal.l.length - 1) poner(cualCal + 1); else noPartio("Este video viene en un formato que este equipo no puede mostrar."); }, 700); }); el.addEventListener("error", () => { if (!ver || ver.n !== n) return; if (!ver.flujo && cualCal < cal.l.length - 1) poner(cualCal + 1); else noPartio("Este video no se pudo reproducir."); });
    /* si se corta dos veces en medio minuto, baja un poco la calidad y sigue en el mismo segundo */
    el.addEventListener("waiting", () => { if (!ver || ver.n !== n || !partio || ver.fija || ver.flujo || el.seeking) return; const z = Date.now(); cortes = cortes.filter(x => z - x < 30000).concat(z); if (cortes.length >= 2 && cualCal < cal.l.length - 1) { cortes = []; poner(cualCal + 1); dice("Bajé a " + cal.l[cualCal].nombre + " para que no se corte"); } });
    /* para partir: la mejor que aguante tu conexión, y que no pese una locura (los originales a veces vienen a 20 megas por segundo) */
    const ligera = x => !x.tam || !v.seg || x.tam * 8 / v.seg < 6e6, cual = cal.l.findIndex(x => x.n <= tope && ligera(x)); poner(cual >= 0 ? cual : cal.l.length - 1);
    if (navigator.mediaSession) try { navigator.mediaSession.metadata = new MediaMetadata({ title: v.titulo || "Video", artist: v.canal || "Aló!", artwork: v.foto ? [{ src: v.foto }] : [] }); } catch (e) { /* sin carátula */ }
  }
  /* guardar un video. En el PC va directo al disco mientras baja (aunque pese gigas); donde no se puede, se junta y se entrega entero */
  const bajandoV = new Map();
  async function descargar(x, v, w, cab) {
    const nombre = (v.titulo || "video").replace(/[\\/:*?"<>|]/g, "").trim().slice(0, 110) + "." + ((/\.(mp4|webm|ogv)(?:$|\?)/i.exec(x.baja) || [])[1] || "mp4").toLowerCase(), k = clave(v); if (bajandoV.has(k)) return bajandoV.get(k).abort();
    const c = new AbortController(), cuenta2 = t => { const b = caja && ver && clave(ver.v) === k && q("[data-c=bajar]"); if (b) b.textContent = t; }; let disco = null;
    try {
      if (w.showSaveFilePicker) disco = await (await w.showSaveFilePicker({ suggestedName: nombre })).createWritable();
      bajandoV.set(k, c); cuenta2("Bajando… 0 %"); if (cab) cuenta2("Preparándolo en tu PC… ✕"); const r = await fetch(x.baja, { signal: c.signal, referrerPolicy: "no-referrer", headers: cab || {} }); if (!r.ok) throw new Error("su página contestó " + r.status);
      const total = +r.headers.get("content-length") || x.tam || 0, l = r.body.getReader(), partes = []; let va = 0, antes = 0; if (!disco && total > 6e8) { l.cancel(); throw new Error("pesa " + Math.round(total / 1048576) + " MB: elige una calidad más baja, o bájalo en el PC"); }
      for (;;) { const { done, value } = await l.read(); if (done) break; if (disco) await disco.write(value); else partes.push(value); va += value.length; if (Date.now() - antes > 400) { antes = Date.now(); cuenta2("Bajando… " + (total ? Math.min(99, Math.round(va / total * 100)) + " %" : Math.round(va / 1048576) + " MB") + " ✕"); } }
      if (disco) { await disco.close(); disco = null; } else Medios.guardar(new Blob(partes, { type: r.headers.get("content-type") || "video/mp4" }), nombre);
      App.toast({ titulo: "Video guardado", texto: nombre, dura: 6000 });
    } catch (e) { if (disco) disco.abort().catch(() => {}); if (e.name === "AbortError") App.toast({ mini: true, titulo: "Descarga cancelada", dura: 2500 }); else App.toast({ titulo: "No se pudo descargar", texto: e.message + ".", dura: 8000 }); } finally { bajandoV.delete(k); cuenta2("⬇ Descargar"); }
  }
  /* el menú chico de los botones, en la ventana que sea */
  function menuDe(b, l) {
    const doc = docDe(b); $$(".vi-menu", doc.body).forEach(x => x.remove()); const m = nodo(`<div class="vi-menu" role="menu">${l.map((x, i) => `<button type="button" role="menuitem" data-i="${i}">${esc(x[0])}</button>`).join("")}</div>`), r = b.getBoundingClientRect(), w = vistaDe(b);
    (doc.fullscreenElement || doc.body).appendChild(m); m.style.left = Math.max(6, Math.min(r.left, w.innerWidth - m.offsetWidth - 6)) + "px"; m.style.top = Math.max(6, r.top - m.offsetHeight - 6) + "px"; const fuera = e => { if (!m.contains(e.target)) quitar(); }, quitar = () => { m.remove(); doc.removeEventListener("pointerdown", fuera, true); };
    setTimeout(() => doc.addEventListener("pointerdown", fuera, true), 0); m.onclick = e => { const x = e.target.closest("[data-i]"); if (x) { quitar(); l[+x.dataset.i][1](); } };
  }
  return { abrir, tiempo, _: { buscarLibres, mia, segDe, puntaje, get ver() { return ver; } } };
})();
