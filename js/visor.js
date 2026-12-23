/* ALÓ! · visor.js — el Visualizador de fotos (como el de Windows Vista / 7) y el Reproductor de video (como el
   Windows Media Player 11), con el vidrio oscuro de Aló!.
   Fotos: zoom con la rueda, pellizcando o con la lupa (de 2 % a 6400 %, hasta ver los píxeles), arrastrar, tamaño
   real, ajustar, girar, presentación, copiar y guardar en PNG, JPG o WebP además del original.
   Video: el botón redondo grande, avanzar y retroceder, velocidad, zoom adentro del video (rueda), repetir,
   pantalla completa, imagen en imagen, foto del cuadro y guardar en varios formatos (original, WebM, solo audio
   en WAV u OGG, y el cuadro en PNG/JPG). */
"use strict";
const Visor = (() => {
  const G = {
    menos: '<svg viewBox="0 0 16 16"><path d="M3 7h10v2H3z"/></svg>',
    mas: '<svg viewBox="0 0 16 16"><path d="M7 3h2v4h4v2H9v4H7V9H3V7h4z"/></svg>',
    lupa: '<svg viewBox="0 0 16 16"><path d="M6.5 1a5.5 5.5 0 0 1 4.4 8.8l3.6 3.6-1.4 1.4-3.6-3.6A5.5 5.5 0 1 1 6.5 1zm0 2a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/></svg>',
    real: '<svg viewBox="0 0 16 16"><path d="M1 2h14v12H1zm2 2v8h10V4zm2 2h2v4H5zm4 0h2v4H9z"/></svg>',
    ajustar: '<svg viewBox="0 0 16 16"><path d="M1 1h5v2H3v3H1zm9 0h5v5h-2V3h-3zM1 10h2v3h3v2H1zm12 0h2v5h-5v-2h3z"/></svg>',
    ant: '<svg viewBox="0 0 16 16"><path d="M10.5 2 4.5 8l6 6 1.4-1.4L7.3 8l4.6-4.6z"/></svg>',
    sig: '<svg viewBox="0 0 16 16"><path d="M5.5 2 4.1 3.4 8.7 8l-4.6 4.6L5.5 14l6-6z"/></svg>',
    play: '<svg viewBox="0 0 16 16"><path d="M4 2.5v11L13.5 8z"/></svg>',
    pausa: '<svg viewBox="0 0 16 16"><path d="M3.5 2.5h3.2v11H3.5zm5.8 0h3.2v11H9.3z"/></svg>',
    stop: '<svg viewBox="0 0 16 16"><path d="M3.5 3.5h9v9h-9z"/></svg>',
    girarI: '<svg viewBox="0 0 16 16"><path d="M8 2a6 6 0 1 1-6 6h2a4 4 0 1 0 4-4v2.5L4.5 3 8 0z"/></svg>',
    girarD: '<svg viewBox="0 0 16 16"><path d="M8 2a6 6 0 1 0 6 6h-2a4 4 0 1 1-4-4v2.5L11.5 3 8 0z"/></svg>',
    guardar: '<svg viewBox="0 0 16 16"><path d="M7 1h2v7.2l2.6-2.6L13 7l-5 5-5-5 1.4-1.4L7 8.2zM2 13h12v2H2z"/></svg>',
    copiar: '<svg viewBox="0 0 16 16"><path d="M5 1h9v10h-2V3H5zM2 4h9v11H2zm2 2v7h5V6z"/></svg>',
    x: '<svg viewBox="0 0 15 13"><path d="M3.3 1.6 7.5 5l4.2-3.4 1.6 1.6L9.4 6.5l3.9 3.3-1.6 1.6-4.2-3.4-4.2 3.4-1.6-1.6 3.9-3.3L1.7 3.2Z"/></svg>',
    vol: '<svg viewBox="0 0 16 16"><path d="M1 5.5h3L8 2v12L4 10.5H1zm9.5-.6a4 4 0 0 1 0 6.2l-1-1.2a2.4 2.4 0 0 0 0-3.8zm1.8-2.2a7 7 0 0 1 0 10.6l-1-1.2a5.4 5.4 0 0 0 0-8.2z"/></svg>',
    mudo: '<svg viewBox="0 0 16 16"><path d="M1 5.5h3L8 2v12L4 10.5H1zm9.3.6 1.2-1.2L13 6.4l1.5-1.5 1.2 1.2L14.2 7.6l1.5 1.5-1.2 1.2L13 8.8l-1.5 1.5-1.2-1.2 1.5-1.5z"/></svg>',
    completa: '<svg viewBox="0 0 16 16"><path d="M1 1h5v2H3v3H1zm9 0h5v5h-2V3h-3zM1 10h2v3h3v2H1zm12 0h2v5h-5v-2h3z"/></svg>',
    pip: '<svg viewBox="0 0 16 16"><path d="M1 2h14v12H1zm2 2v8h10V4zm4 4h5v3H7z"/></svg>',
    repetir: '<svg viewBox="0 0 16 16"><path d="M3 5h8V3l3 3-3 3V7H5v2H3zm10 6H5v2l-3-3 3-3v2h6V7h2z"/></svg>',
    foto: '<svg viewBox="0 0 16 16"><path d="M5.5 2h5l1 2H15v10H1V4h3.5zM8 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>',
    presenta: '<svg viewBox="0 0 16 16"><path d="M1 2h14v10H9v1.5l2 1.5H5l2-1.5V12H1zm5 2.5v5L10.5 7z"/></svg>'
  };
  const MIN = 0.02, MAX = 64;
  const pct = k => (k >= 10 ? Math.round(k * 100) : Math.round(k * 1000) / 10) + " %";
  const ext = mime => ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "audio/ogg": "ogg" }[(mime || "").split(";")[0]] || "");
  const sinExt = n => String(n || "archivo").replace(/\.[a-z0-9]{2,5}$/i, "");

  /* ================= VISUALIZADOR DE FOTOS ================= */
  let vf = null;
  /* lista: [{ url, nombre, mime }] (o una función que la trae de a poco), k: cuál se abre */
  function fotos(lista, k = 0) {
    cerrarFotos();
    const el = nodo(`<div class="vf" role="dialog" aria-modal="true" aria-label="Visualizador de fotos de Aló!" tabindex="-1">
      <div class="vf-cab"><span class="vf-titulo"></span><span class="vf-cuenta"></span>
        <span class="vf-menu"><button type="button" data-f="guardar" class="vf-mb">${G.guardar}<span>Guardar como…</span></button><button type="button" data-f="copiar" class="vf-mb">${G.copiar}<span>Copiar</span></button></span>
        <button type="button" class="cb cerrar vf-x" data-f="cerrar" aria-label="Cerrar" title="Cerrar (Esc)">${G.x}</button></div>
      <div class="vf-area"><img class="vf-img" alt="" draggable="false"><div class="vf-zoom" hidden></div><div class="vf-cargando" hidden><span class="vista-progreso"><i></i></span></div></div>
      <div class="vf-barra" role="toolbar" aria-label="Controles de la foto">
        <span class="vf-grupo"><span class="vf-lupa-caja"><button type="button" class="vf-b" data-f="lupa" title="Zoom (rueda del mouse o pellizcar)" aria-label="Zoom">${G.lupa}</button>
          <span class="vf-deslizador" hidden><input type="range" min="0" max="1000" step="1" aria-label="Nivel de zoom"><b></b></span></span>
          <button type="button" class="vf-b" data-f="real" title="Tamaño real (1)" aria-label="Tamaño real">${G.real}</button>
          <button type="button" class="vf-b" data-f="ajustar" title="Ajustar a la ventana (0)" aria-label="Ajustar a la ventana">${G.ajustar}</button></span>
        <span class="vf-grupo vf-centro"><button type="button" class="vf-b" data-f="ant" title="Anterior (←)" aria-label="Anterior">${G.ant}</button>
          <button type="button" class="vf-redondo" data-f="presenta" title="Presentación" aria-label="Presentación">${G.presenta}</button>
          <button type="button" class="vf-b" data-f="sig" title="Siguiente (→)" aria-label="Siguiente">${G.sig}</button></span>
        <span class="vf-grupo"><button type="button" class="vf-b" data-f="girarI" title="Girar a la izquierda" aria-label="Girar a la izquierda">${G.girarI}</button>
          <button type="button" class="vf-b" data-f="girarD" title="Girar a la derecha" aria-label="Girar a la derecha">${G.girarD}</button></span>
      </div></div>`);
    docActivo().body.appendChild(el);
    vf = { el, lista, k, z: 1, x: 0, y: 0, giro: 0, ajustado: true, toques: new Map(), presenta: 0 };
    const img = $(".vf-img", el), area = $(".vf-area", el);
    img.addEventListener("load", () => { $(".vf-cargando", el).hidden = true; ajustar(); });
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-f]");
      if (!b) { if (e.target === area) cerrarFotos(); return; }
      e.stopPropagation(); /* que la app no cierre el menú que se acaba de abrir */
      accionFoto(b.dataset.f, b);
    });
    /* rueda: zoom hacia donde está el mouse */
    area.addEventListener("wheel", e => {
      e.preventDefault();
      const k = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018));
      zoomEn(vf.z * k, e.clientX, e.clientY);
    }, { passive: false });
    area.addEventListener("dblclick", e => { if (vf.ajustado) zoomEn(1, e.clientX, e.clientY); else ajustar(); });
    /* arrastrar con un dedo o el mouse; pellizcar con dos */
    area.addEventListener("pointerdown", e => {
      if (e.target.closest("button")) return;
      area.setPointerCapture(e.pointerId);
      vf.toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
      vf.mueve = { x: e.clientX, y: e.clientY, ox: vf.x, oy: vf.y };
      if (vf.toques.size === 2) { const [a, b] = [...vf.toques.values()]; vf.pellizco = { d: Math.hypot(a.x - b.x, a.y - b.y), z: vf.z }; }
      area.classList.add("arrastrando");
    });
    area.addEventListener("pointermove", e => {
      if (!vf || !vf.toques.has(e.pointerId)) return;
      vf.toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (vf.toques.size === 2 && vf.pellizco) {
        const [a, b] = [...vf.toques.values()];
        zoomEn(vf.pellizco.z * Math.hypot(a.x - b.x, a.y - b.y) / vf.pellizco.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      } else if (vf.mueve) {
        vf.x = vf.mueve.ox + e.clientX - vf.mueve.x; vf.y = vf.mueve.oy + e.clientY - vf.mueve.y;
        vf.ajustado = false; pintarFoto();
      }
    });
    const soltar = e => {
      if (!vf) return;
      vf.toques.delete(e.pointerId);
      if (vf.toques.size < 2) vf.pellizco = null;
      if (!vf.toques.size) { vf.mueve = null; area.classList.remove("arrastrando"); }
      else { const t = [...vf.toques.values()][0]; vf.mueve = { x: t.x, y: t.y, ox: vf.x, oy: vf.y }; }
    };
    area.addEventListener("pointerup", soltar);
    area.addEventListener("pointercancel", soltar);
    const desl = $(".vf-deslizador input", el);
    desl.addEventListener("input", () => { const r = area.getBoundingClientRect(); zoomEn(MIN * Math.pow(MAX / MIN, desl.value / 1000), r.left + r.width / 2, r.top + r.height / 2); });
    el.addEventListener("keydown", teclaFoto);
    vistaDe(el).addEventListener("resize", alCambiarTam);
    mostrarFoto();
    el.focus();
  }
  const alCambiarTam = () => { if (vf && vf.ajustado) ajustar(); };
  function teclaFoto(e) {
    if (!vf) return;
    const k = e.key;
    if (k === "Escape") cerrarFotos();
    else if (k === "ArrowLeft") accionFoto("ant");
    else if (k === "ArrowRight" || k === " ") accionFoto("sig");
    else if (k === "+" || k === "=") { const r = $(".vf-area", vf.el).getBoundingClientRect(); zoomEn(vf.z * 1.25, r.left + r.width / 2, r.top + r.height / 2); }
    else if (k === "-") { const r = $(".vf-area", vf.el).getBoundingClientRect(); zoomEn(vf.z / 1.25, r.left + r.width / 2, r.top + r.height / 2); }
    else if (k === "0") ajustar();
    else if (k === "1") accionFoto("real");
    else return;
    e.preventDefault();
  }
  async function mostrarFoto() {
    const f = vf.lista[vf.k];
    if (!f) return;
    $(".vf-titulo", vf.el).textContent = f.nombre || "Foto";
    $(".vf-cuenta", vf.el).textContent = vf.lista.length > 1 ? (vf.k + 1) + " de " + vf.lista.length : "";
    $$("[data-f=ant],[data-f=sig],[data-f=presenta]", vf.el).forEach(b => { b.disabled = vf.lista.length < 2; });
    const img = $(".vf-img", vf.el);
    vf.giro = 0;
    let url = f.url;
    if (!url && f.traer) { $(".vf-cargando", vf.el).hidden = false; url = f.url = await f.traer().catch(() => null); }
    if (!vf || vf.lista[vf.k] !== f) return;
    if (!url) { $(".vf-cargando", vf.el).hidden = true; $(".vf-titulo", vf.el).textContent = "No se pudo abrir la foto"; return; }
    if (img.src === url && img.complete) ajustar(); else { img.src = url; }
  }
  /* medidas de la foto ya girada */
  const medidas = img => (vf.giro % 180 ? [img.naturalHeight, img.naturalWidth] : [img.naturalWidth, img.naturalHeight]);
  function ajustar() {
    if (!vf) return;
    const img = $(".vf-img", vf.el), r = $(".vf-area", vf.el).getBoundingClientRect();
    const [w, h] = medidas(img);
    if (!w || !h) return;
    vf.z = Math.min(1, (r.width - 24) / w, (r.height - 24) / h);
    vf.x = (r.width - w * vf.z) / 2; vf.y = (r.height - h * vf.z) / 2;
    vf.ajustado = true;
    pintarFoto();
  }
  function zoomEn(z, cx, cy) {
    if (!vf) return;
    z = Math.max(MIN, Math.min(MAX, z));
    const r = $(".vf-area", vf.el).getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
    vf.x = px - (px - vf.x) * z / vf.z; vf.y = py - (py - vf.y) * z / vf.z;
    vf.z = z; vf.ajustado = false;
    pintarFoto(true);
  }
  function pintarFoto(avisar) {
    const img = $(".vf-img", vf.el), [w, h] = medidas(img);
    /* se gira alrededor del centro y se escala desde la esquina: así el zoom va hacia el mouse */
    const g = vf.giro;
    img.style.transform = `translate(${vf.x}px,${vf.y}px) scale(${vf.z}) translate(${w / 2}px,${h / 2}px) rotate(${g}deg) translate(${-img.naturalWidth / 2}px,${-img.naturalHeight / 2}px)`;
    img.classList.toggle("pixeles", vf.z >= 3);
    const desl = $(".vf-deslizador", vf.el);
    $("input", desl).value = Math.round(1000 * Math.log(vf.z / MIN) / Math.log(MAX / MIN));
    $("b", desl).textContent = pct(vf.z);
    if (avisar) {
      const zz = $(".vf-zoom", vf.el);
      zz.textContent = pct(vf.z); zz.hidden = false;
      clearTimeout(vf.tz); vf.tz = setTimeout(() => { zz.hidden = true; }, 900);
    }
  }
  async function accionFoto(a, b) {
    if (!vf) return;
    const n = vf.lista.length, r = $(".vf-area", vf.el).getBoundingClientRect();
    if (a === "cerrar") return cerrarFotos();
    if (a === "ant" && n > 1) { vf.k = (vf.k - 1 + n) % n; return mostrarFoto(); }
    if (a === "sig" && n > 1) { vf.k = (vf.k + 1) % n; return mostrarFoto(); }
    if (a === "ajustar") return ajustar();
    if (a === "real") return zoomEn(1, r.left + r.width / 2, r.top + r.height / 2);
    if (a === "lupa") { const d = $(".vf-deslizador", vf.el); d.hidden = !d.hidden; return; }
    if (a === "girarI" || a === "girarD") { vf.giro = (vf.giro + (a === "girarI" ? -90 : 90) + 360) % 360; return ajustar(); }
    if (a === "presenta") {
      if (vf.presenta) { clearInterval(vf.presenta); vf.presenta = 0; vf.el.classList.remove("presentando"); return; }
      vf.el.classList.add("presentando");
      vf.presenta = setInterval(() => accionFoto("sig"), 3500);
      return;
    }
    if (a === "copiar") {
      try {
        const blob = await aFormato($(".vf-img", vf.el), "image/png");
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        avisoFoto("Copiada: ya la puedes pegar en otro lado");
      } catch (e) { avisoFoto("Este equipo no deja copiar fotos"); }
      return;
    }
    if (a === "guardar") return menuGuardarFoto(b);
  }
  function avisoFoto(t) {
    const zz = $(".vf-zoom", vf.el);
    zz.textContent = t; zz.hidden = false;
    clearTimeout(vf.tz); vf.tz = setTimeout(() => { zz.hidden = true; }, 2200);
  }
  /* guardar: el original o convertido a otro formato (con el giro puesto) */
  function menuGuardarFoto(boton) {
    const f = vf.lista[vf.k], img = $(".vf-img", vf.el);
    menu(boton, [
      ["Original" + (ext(f.mime) ? " (." + ext(f.mime) + ")" : ""), () => fetch(img.src).then(r => r.blob()).then(b => Medios.guardar(b, sinExt(f.nombre) + "." + (ext(b.type) || ext(f.mime) || "jpg")))],
      ["PNG (sin pérdida)", () => aFormato(img, "image/png").then(b => Medios.guardar(b, sinExt(f.nombre) + ".png"))],
      ["JPG (liviano)", () => aFormato(img, "image/jpeg", 0.92).then(b => Medios.guardar(b, sinExt(f.nombre) + ".jpg"))],
      ["WebP (moderno)", () => aFormato(img, "image/webp", 0.9).then(b => Medios.guardar(b, sinExt(f.nombre) + ".webp"))]
    ]);
  }
  function aFormato(img, tipo, calidad) {
    const g = vf ? vf.giro : 0, w = img.naturalWidth, h = img.naturalHeight;
    const c = document.createElement("canvas");
    c.width = g % 180 ? h : w; c.height = g % 180 ? w : h;
    const x = c.getContext("2d");
    if (tipo === "image/jpeg") { x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); }
    x.translate(c.width / 2, c.height / 2); x.rotate(g * Math.PI / 180); x.drawImage(img, -w / 2, -h / 2);
    return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("No se pudo convertir"))), tipo, calidad));
  }
  function cerrarFotos() {
    if (!vf) return;
    clearInterval(vf.presenta);
    window.removeEventListener("resize", alCambiarTam);
    vf.el.remove();
    vf = null;
  }

  /* un menú chico de vidrio al lado de un botón */
  function menu(boton, items) {
    $$(".menu").forEach(m => m.remove());
    const m = nodo(`<div class="menu" role="menu">${items.map(([t], i) => (t === "-" ? "<hr>" : `<button type="button" role="menuitem" data-i="${i}">${esc(t)}</button>`)).join("")}</div>`);
    docActivo().body.appendChild(m);
    const r = boton.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(6, Math.min(docActivo().defaultView.innerWidth - w - 6, r.left)) + "px";
    m.style.top = (r.top - h - 6 > 6 ? r.top - h - 6 : r.bottom + 6) + "px";
    m.style.zIndex = 400;
    m.addEventListener("click", e => {
      const b = e.target.closest("[data-i]");
      if (!b) return;
      m.remove();
      Promise.resolve(items[+b.dataset.i][1]()).catch(err => alert((err && err.message) || "No se pudo"));
    });
    setTimeout(() => docDe(m).addEventListener("pointerdown", function fuera(e) { if (!m.contains(e.target)) { m.remove(); docDe(m).removeEventListener("pointerdown", fuera, true); } }, true), 0);
  }

  /* ================= REPRODUCTOR DE VIDEO (estilo Windows Media Player 11) ================= */
  const VELOCIDADES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  let rv = 0;
  /* o: { url, nombre, mime } */
  function video(o) {
    const id = "video:" + (++rv);
    Ventanas.abrir({
      id, titulo: (o.nombre || "Video") + " · Reproductor de Aló!", icono: G.play, ancho: 720, alto: 520, clase: "v-wmp",
      alCerrar: () => { const v = document.querySelector(`[data-id="${id}"] video`); if (v) { v.pause(); v.removeAttribute("src"); v.load(); } },
      contenido: (cuerpo, ventana) => montarVideo(cuerpo, ventana, o, id)
    });
  }
  function montarVideo(cuerpo, ventana, o, id) {
    cuerpo.innerHTML = `<div class="wmp">
      <div class="wmp-pantalla"><video playsinline preload="auto"></video><div class="wmp-aviso" hidden></div><div class="wmp-grande">${G.play}</div></div>
      <div class="wmp-barra">
        <div class="wmp-linea"><span class="wmp-cargado"></span><span class="wmp-hecho"></span><input type="range" class="wmp-buscar" min="0" max="1000" value="0" aria-label="Avanzar o retroceder"></div>
        <div class="wmp-ctrl">
          <span class="wmp-info"><b class="wmp-nom"></b><span class="wmp-tiempo">0:00 / 0:00</span></span>
          <span class="wmp-centro">
            <button type="button" class="wmp-b" data-v="repetir" title="Repetir" aria-pressed="false">${G.repetir}</button>
            <button type="button" class="wmp-b" data-v="stop" title="Detener">${G.stop}</button>
            <button type="button" class="wmp-b" data-v="atras" title="Retroceder 10 s (←)">${G.ant}${G.ant}</button>
            <button type="button" class="wmp-play" data-v="play" title="Reproducir (espacio)" aria-label="Reproducir">${G.play}</button>
            <button type="button" class="wmp-b" data-v="adelante" title="Adelantar 10 s (→)">${G.sig}${G.sig}</button>
            <button type="button" class="wmp-b" data-v="mudo" title="Silenciar (M)">${G.vol}</button>
            <input type="range" class="wmp-vol" min="0" max="100" value="100" aria-label="Volumen">
          </span>
          <span class="wmp-der">
            <button type="button" class="wmp-b wmp-txt" data-v="vel" title="Velocidad">1×</button>
            <button type="button" class="wmp-b wmp-txt" data-v="zoom" title="Zoom (o la rueda del mouse sobre el video)">100 %</button>
            <button type="button" class="wmp-b" data-v="foto" title="Foto de este cuadro">${G.foto}</button>
            <button type="button" class="wmp-b" data-v="guardar" title="Guardar…">${G.guardar}</button>
            ${document.pictureInPictureEnabled ? `<button type="button" class="wmp-b" data-v="pip" title="Imagen en imagen">${G.pip}</button>` : ""}
            <button type="button" class="wmp-b" data-v="completa" title="Pantalla completa (F o doble clic)">${G.completa}</button>
          </span>
        </div>
      </div></div>`;
    const q = s => $(s, cuerpo), v = q("video"), pant = q(".wmp-pantalla"), buscar = q(".wmp-buscar");
    const st = { z: 1, x: 0, y: 0, modo: "ajustar" };
    $(".wmp-nom", cuerpo).textContent = o.nombre || "Video";
    v.src = o.url;
    const aviso = t => { const a = q(".wmp-aviso"); a.textContent = t; a.hidden = false; clearTimeout(st.ta); st.ta = setTimeout(() => { a.hidden = true; }, 1100); };
    const pintar = () => {
      const d = v.duration || 0;
      q(".wmp-tiempo").textContent = Medios.minutos(v.currentTime * 1000) + " / " + Medios.minutos(d * 1000);
      if (!st.arrastra) buscar.value = d ? Math.round(v.currentTime / d * 1000) : 0;
      q(".wmp-hecho").style.width = (d ? v.currentTime / d * 100 : 0) + "%";
      const b = v.buffered;
      q(".wmp-cargado").style.width = (d && b.length ? b.end(b.length - 1) / d * 100 : 0) + "%";
      const play = q("[data-v=play]");
      play.innerHTML = v.paused ? G.play : G.pausa;
      play.setAttribute("aria-label", v.paused ? "Reproducir" : "Pausa");
      pant.classList.toggle("pausado", v.paused);
      q("[data-v=mudo]").innerHTML = v.muted || !v.volume ? G.mudo : G.vol;
    };
    ["timeupdate", "play", "pause", "progress", "loadedmetadata", "volumechange", "ended"].forEach(t => v.addEventListener(t, pintar));
    v.addEventListener("loadedmetadata", () => { v.play().catch(() => {}); });
    v.addEventListener("error", () => aviso("No se pudo reproducir este video"));
    const zoomVideo = () => {
      v.style.transform = `translate(${st.x}px,${st.y}px) scale(${st.z})`;
      v.classList.toggle("llenar", st.modo === "llenar");
      q("[data-v=zoom]").textContent = st.modo === "llenar" ? "Llenar" : Math.round(st.z * 100) + " %";
    };
    pant.addEventListener("wheel", e => {
      e.preventDefault();
      const r = pant.getBoundingClientRect(), px = e.clientX - r.left - r.width / 2, py = e.clientY - r.top - r.height / 2;
      const z = Math.max(1, Math.min(8, st.z * Math.exp(-e.deltaY * 0.0018)));
      st.x = px - (px - st.x) * z / st.z; st.y = py - (py - st.y) * z / st.z; st.z = z; st.modo = "zoom";
      if (z === 1) { st.x = 0; st.y = 0; st.modo = "ajustar"; }
      zoomVideo(); aviso("Zoom " + Math.round(z * 100) + " %");
    }, { passive: false });
    let arr = null;
    pant.addEventListener("pointerdown", e => { if (st.z > 1) { arr = { x: e.clientX, y: e.clientY, ox: st.x, oy: st.y, movio: false }; pant.setPointerCapture(e.pointerId); } });
    pant.addEventListener("pointermove", e => { if (!arr) return; st.x = arr.ox + e.clientX - arr.x; st.y = arr.oy + e.clientY - arr.y; arr.movio = arr.movio || Math.abs(e.clientX - arr.x) + Math.abs(e.clientY - arr.y) > 4; zoomVideo(); });
    pant.addEventListener("pointerup", () => { setTimeout(() => { arr = null; }, 0); });
    pant.addEventListener("click", () => { if (arr && arr.movio) return; if (v.paused) v.play().catch(() => {}); else v.pause(); });
    pant.addEventListener("dblclick", () => accion("completa"));
    buscar.addEventListener("input", () => { st.arrastra = true; if (v.duration) v.currentTime = buscar.value / 1000 * v.duration; });
    buscar.addEventListener("change", () => { st.arrastra = false; });
    q(".wmp-vol").addEventListener("input", e => { v.volume = e.target.value / 100; v.muted = false; });
    const accion = (a, b) => {
      if (a === "play") { if (v.paused) v.play().catch(() => {}); else v.pause(); }
      else if (a === "stop") { v.pause(); v.currentTime = 0; }
      else if (a === "atras") { v.currentTime = Math.max(0, v.currentTime - 10); aviso("−10 s"); }
      else if (a === "adelante") { v.currentTime = Math.min(v.duration || 0, v.currentTime + 10); aviso("+10 s"); }
      else if (a === "mudo") v.muted = !v.muted;
      else if (a === "repetir") { v.loop = !v.loop; b.setAttribute("aria-pressed", v.loop); aviso(v.loop ? "Repetir: sí" : "Repetir: no"); }
      else if (a === "vel") menu(b, VELOCIDADES.map(x => [x + "×" + (x === 1 ? " (normal)" : ""), () => { v.playbackRate = x; b.textContent = x + "×"; aviso("Velocidad " + x + "×"); }]));
      else if (a === "zoom") menu(b, [["Ajustar a la ventana", () => { Object.assign(st, { z: 1, x: 0, y: 0, modo: "ajustar" }); zoomVideo(); }], ["Llenar la ventana (recorta)", () => { Object.assign(st, { z: 1, x: 0, y: 0, modo: "llenar" }); zoomVideo(); }],
        ["150 %", () => { Object.assign(st, { z: 1.5, x: 0, y: 0, modo: "zoom" }); zoomVideo(); }], ["200 %", () => { Object.assign(st, { z: 2, x: 0, y: 0, modo: "zoom" }); zoomVideo(); }], ["300 %", () => { Object.assign(st, { z: 3, x: 0, y: 0, modo: "zoom" }); zoomVideo(); }]]);
      else if (a === "foto") cuadro(v, "image/png").then(bl => { Medios.guardar(bl, sinExt(o.nombre) + "-" + Math.floor(v.currentTime) + "s.png"); aviso("Foto guardada"); }).catch(() => aviso("No se pudo sacar la foto"));
      else if (a === "pip") { (document.pictureInPictureElement ? document.exitPictureInPicture() : v.requestPictureInPicture()).catch(() => {}); }
      else if (a === "completa") { const w = cuerpo.closest(".ventana") || cuerpo; const d = docDe(w); if (d.fullscreenElement) d.exitFullscreen().catch(() => {}); else (w.requestFullscreen ? w.requestFullscreen() : Promise.reject()).catch(() => Ventanas.maximizar(id)); }
      else if (a === "guardar") menuGuardarVideo(b, v, o, aviso);
    };
    cuerpo.addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (b) { e.stopPropagation(); accion(b.dataset.v, b); } });
    ventana.addEventListener("keydown", e => {
      if (e.target.closest("input[type=text],textarea")) return;
      const k = e.key.toLowerCase();
      if (k === " ") accion("play");
      else if (k === "arrowleft") { v.currentTime = Math.max(0, v.currentTime - 5); aviso("−5 s"); }
      else if (k === "arrowright") { v.currentTime = Math.min(v.duration || 0, v.currentTime + 5); aviso("+5 s"); }
      else if (k === "arrowup") { v.volume = Math.min(1, v.volume + 0.1); aviso("Volumen " + Math.round(v.volume * 100) + " %"); }
      else if (k === "arrowdown") { v.volume = Math.max(0, v.volume - 0.1); aviso("Volumen " + Math.round(v.volume * 100) + " %"); }
      else if (k === "m") accion("mudo");
      else if (k === "f") accion("completa");
      else return;
      e.preventDefault();
    });
    ventana.tabIndex = -1;
    ventana.focus();
    pintar();
  }
  /* un cuadro del video como imagen */
  function cuadro(v, tipo, calidad) {
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("sin cuadro"))), tipo, calidad));
  }
  function menuGuardarVideo(boton, v, o, aviso) {
    const base = sinExt(o.nombre || "video");
    const original = () => fetch(o.url).then(r => r.blob());
    menu(boton, [
      ["Original" + (ext(o.mime) ? " (." + ext(o.mime) + ")" : ""), () => original().then(b => Medios.guardar(b, base + "." + (ext(b.type) || ext(o.mime) || "mp4")))],
      ["Video WebM (se graba en vivo)", () => grabarWebm(v, base, aviso)],
      ["-"],
      ["Solo el audio · WAV (sin pérdida)", () => { aviso("Sacando el audio…"); return original().then(Medios.decodificar).then(a => Medios.guardar(Medios.wav(a), base + ".wav")); }],
      ...(Medios.hayOpus() ? [["Solo el audio · OGG (liviano)", () => { aviso("Comprimiendo el audio…"); return original().then(Medios.decodificar).then(a => Medios.opusDeAudio(a, 96)).then(b => Medios.guardar(b, base + ".ogg")); }]] : []),
      ["-"],
      ["Este cuadro · PNG", () => cuadro(v, "image/png").then(b => Medios.guardar(b, base + "-" + Math.floor(v.currentTime) + "s.png"))],
      ["Este cuadro · JPG", () => cuadro(v, "image/jpeg", 0.92).then(b => Medios.guardar(b, base + "-" + Math.floor(v.currentTime) + "s.jpg"))]
    ]);
  }
  /* convertir a WebM: se reproduce el video de punta a cabo y se graba (sin sonido por los parlantes) */
  async function grabarWebm(v0, base, aviso) {
    if (typeof MediaRecorder === "undefined") throw new Error("Este equipo no deja grabar video");
    const v = document.createElement("video");
    v.src = v0.currentSrc || v0.src; v.playsInline = true; v.crossOrigin = "anonymous";
    await new Promise((ok, no) => { v.onloadedmetadata = ok; v.onerror = () => no(new Error("No se pudo abrir el video")); });
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const dest = ctx.createMediaStreamDestination();
    try { ctx.createMediaElementSource(v).connect(dest); } catch (e) { /* sin audio */ }
    const vs = v.captureStream ? v.captureStream() : v.mozCaptureStream();
    const flujo = new MediaStream([...vs.getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const tipo = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(t => MediaRecorder.isTypeSupported(t)) || "";
    const rec = new MediaRecorder(flujo, Object.assign({ videoBitsPerSecond: 3000000 }, tipo ? { mimeType: tipo } : {}));
    const trozos = [];
    rec.ondataavailable = e => { if (e.data.size) trozos.push(e.data); };
    const fin = new Promise(ok => { rec.onstop = ok; });
    const t = setInterval(() => aviso("Convirtiendo a WebM… " + Math.round(v.currentTime / (v.duration || 1) * 100) + " %"), 1000);
    rec.start(1000);
    await v.play();
    await new Promise(ok => { v.onended = ok; });
    rec.stop();
    await fin;
    clearInterval(t);
    ctx.close().catch(() => {});
    Medios.guardar(new Blob(trozos, { type: "video/webm" }), base + ".webm");
    aviso("WebM listo");
  }

  return { fotos, video, cerrarFotos };
})();
