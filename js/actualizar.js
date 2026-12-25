/* ALÓ! · actualizar.js — estar siempre al día sin apretar nada (0.8, pedido de Vicente).
   Lo nuevo se baja solo y se pone APENAS puede: si estás en una llamada, grabando, escribiendo o escuchando música, espera a
   que termines. Vuelve al mismo chat, con lo que tenías escrito. Si lleva un rato sin poder, aparece el botón verde
   «Actualizar» arriba (y ahí manda tu dedo). Tres cosas se actualizan: la app (se recarga), Aló!.exe (se reabre) y la APK
   (se instala al salir de Aló!; en Android 11 o más viejo hay que decirle que sí a Android). */
"use strict";
const Actualizar = (() => {
  const CFG = window.ALO_CONFIG || {}, DESCARGAS = "https://nekrooslkkk.github.io/alo/descargas/";
  const REVISA = 5 * 60000, PACIENCIA = 20000;
  let pend = null, tecla = 0, dedo = 0, reloj = 0; /* pend = { que: app|ventana|apk, v, desde, sola } */
  const mayor = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };

  /* ¿por qué no ahora? "" = se puede */
  function ocupado() {
    const suena = m => m && !m.paused && !m.ended;
    if (Llamadas.enCurso() || Llamadas.rtc() || Llamadas.pendienteRTC() || $('.ventana[data-id="llamada"]')) return "en una llamada";
    if ($(".grabadora")) return "grabando";
    if ($(".visor video") || $$("video").some(suena)) return "viendo un video";
    if (Reproductor._E.sonando) return "escuchando música";
    if ($('.ventana[data-id="nuevo-correo"]')) return "escribiendo un correo";
    if (pend && pend.subiendo && pend.subiendo()) return "mandando un archivo";
    if (Date.now() - tecla < 6000) return "escribiendo";
    if (Date.now() - dedo < 3000) return "usando Aló!"; /* que no se recargue justo bajo tu dedo */
    return "";
  }
  /* lo que hay que recordar para volver al mismo lugar */
  function recordar() {
    const S = App._S, b = {};
    $$(".p-chat textarea,.ventana textarea").forEach(t => { const v = [...S.vistasChat].find(x => x.cont.contains(t)); if (v && t.value.trim()) b[v.chatId] = t.value; });
    try { sessionStorage.setItem("alo_volver", JSON.stringify({ t: Date.now(), v: pend && pend.v, chat: S.actual, pestana: S.pestana, filtro: S.filtro, carpetaCorreo: S.carpetaCorreo, borradores: b })); } catch (e) { /* sin memoria: igual se actualiza */ }
    Almacen.escribir("actualizadoA", { v: pend && pend.v, t: Date.now() }); /* sobrevive a reabrir la ventana */
  }
  /* al partir: ¿venimos de una actualización? (la llama app.js con la app ya armada) */
  function volver() {
    let m = null;
    try { m = JSON.parse(sessionStorage.getItem("alo_volver") || "null"); sessionStorage.removeItem("alo_volver"); } catch (e) { /* nada que recordar */ }
    const a = Almacen.leer("actualizadoA", null);
    if (a && Date.now() - a.t < 5 * 60000 && !mayor(a.v || "0", VERSION)) App.toast({ titulo: "Aló! se actualizó solo", texto: "Ya estás en la " + VERSION + ". No tuviste que hacer nada.", dura: 5000 });
    Almacen.escribir("actualizadoA", null);
    return m && Date.now() - m.t < 60000 ? m : null;
  }

  /* ¿ya se intentó dos veces en la última hora y sigue la misma? Entonces solo no: queda el botón (nunca recargar en círculos) */
  function agotada(p) { const i = Almacen.leer("intentoAct", null); return !!i && i.que === p.que && i.v === p.v && i.n >= 2 && Date.now() - i.t < 3600000; }
  function contar(p) { const i = Almacen.leer("intentoAct", null); Almacen.escribir("intentoAct", { que: p.que, v: p.v, t: Date.now(), n: i && i.que === p.que && i.v === p.v && Date.now() - i.t < 3600000 ? i.n + 1 : 1 }); }
  /* lo guardado por el navegador puede ser de la versión anterior: se bota antes de recargar (es solo la app, no tus chats) */
  async function sinCache() {
    try { if ("caches" in window) await Promise.all((await caches.keys()).filter(k => k.startsWith("alo-")).map(k => caches.delete(k))); } catch (e) { /* sin caché */ }
    try { if (navigator.serviceWorker) { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); } } catch (e) { /* sin servicio */ }
  }
  async function aplicar(aMano) {
    if (!pend || pend.yendo) return;
    const p = pend;
    if (p.que === "apk") { if (sola() === "permiso") return pedirPermiso(); if (aMano || !p.sola) { if (window.AloAndroid.instalarLista) window.AloAndroid.instalarLista(); else window.AloAndroid.instalarApk(p.url, p.v); } return; } /* si es sola, la APK la pone al salir */
    p.yendo = true;
    contar(p); recordar();
    if (p.que === "ventana") { boton("Reabriendo…"); return window.aloReiniciar(); }
    boton("Actualizando…");
    await Promise.race([sinCache(), new Promise(ok => setTimeout(ok, 2500))]);
    location.reload();
  }
  function boton(texto) {
    /* en el celu, dentro de un chat la barra de arriba no se ve: va como franja bajo el nombre del chat */
    const cab = $("#app .barra"), enChat = $(".app.en-chat .p-chat .c-cab");
    const barra = cab && !cab.offsetHeight && enChat ? enChat.parentNode : cab || $(".lg-pie");
    let b = $("#btnActualizar");
    if (!pend || !barra) { if (b) b.remove(); return; }
    if (!b || !barra.contains(b)) {
      if (b) b.remove();
      b = nodo('<button type="button" class="btn-actualizar" id="btnActualizar"></button>');
      b.addEventListener("click", () => aplicar(true));
      const busca = $(".busca-v", barra);
      if (barra !== cab && enChat) { b.classList.add("ancho"); enChat.after(b); }
      else if (busca) busca.before(b); else barra.appendChild(b);
    }
    b.textContent = texto || "Actualizar";
    b.title = "Aló! " + pend.v + " está lista. " + (ocupado() ? "Se pone sola cuando termines (" + ocupado() + "), o toca para hacerlo ahora." : "");
    b.disabled = /…$/.test(texto || "");
  }
  function tic() {
    if (!pend) { clearInterval(reloj); reloj = 0; return; }
    const no = ocupado();
    if (pend.que === "apk") { if (!pend.sola) boton(); return; }
    if (document.visibilityState === "hidden") dedo = 0;
    if (!no && !agotada(pend)) return aplicar(false);
    if (Date.now() - pend.desde > PACIENCIA) boton();
  }
  /* 0.9 · Android deja que Aló! se actualice sola (12 o más nuevo) si le das ese permiso UNA vez. Sin él, pregunta siempre */
  const sola = () => { try { return window.AloAndroid && window.AloAndroid.actualizaSola ? window.AloAndroid.actualizaSola() : ""; } catch (e) { return ""; } };
  function pedirPermiso() {
    Ventanas.abrir({ id: "permiso-act", titulo: "Que se actualice sola", icono: glifo("g-celu", ""), ancho: 400, alto: 330, sinMax: true, redimensionable: false, contenido: cuerpo => {
      cuerpo.innerHTML = `<div class="mt"><p class="mt-intro">Dale este permiso una vez y Aló! se pone al día sola, sin preguntarte nunca más.</p>
        <div class="mt-switch" aria-hidden="true"><span><img src="img/logo-chico.svg" alt=""><b>Permitir desde esta fuente</b></span><i></i></div>
        <div class="le-botones"><button type="button" class="btn-aero" data-p="si">Dar permiso</button><button type="button" class="btn" data-p="no">Ahora no</button></div><p class="nota">Android se asegura de que cada versión venga firmada por Aló!: con esto no puede entrar otra app.</p></div>`;
      cuerpo.onclick = e => { const b = e.target.closest("[data-p]"); if (!b) return; Ventanas.cerrar("permiso-act"); if (b.dataset.p === "si") window.AloAndroid.dejarActualizar(); else { Almacen.escribir("sinPermisoAct", Date.now()); if (pend && window.AloAndroid.instalarLista) window.AloAndroid.instalarLista(); } };
    } });
  }
  /* hay algo nuevo listo para usar */
  function hay(que, v, extra = {}) {
    if (!v || (pend && pend.que === que && !mayor(v, pend.v))) return;
    if (pend && pend.que === "ventana" && que === "app") return; /* al reabrir la ventana ya viene la app nueva */
    pend = Object.assign({ que, v, desde: Date.now() }, extra);
    if (!reloj) reloj = setInterval(tic, 1500);
    tic();
  }

  /* ---------- quién avisa ---------- */
  async function revisar() {
    try {
      if (CFG.nativo === "android" && window.AloAndroid) {
        if (window.AloAndroid.revisar) window.AloAndroid.revisar();
        if (!window.AloAndroid.apkNueva) return apkVieja();
        const f = await ficha(), a = f.android;
        if (a && mayor(a.nativo || a.version || f.version, window.AloAndroid.version())) window.AloAndroid.apkNueva(DESCARGAS + a.archivo, a.sha256, a.version || f.version);
        return;
      }
      if (CFG.nativo === "windows") {
        if (typeof window.aloExeListo === "function") { const v = await window.aloExeListo(); if (v) hay("ventana", v); }
        return; /* Aló!.exe revisa solo cada 5 minutos y avisa */
      }
      if (CFG.servidorFijo) { const r = await fetch("/_alo/estado", { cache: "no-store" }).then(x => x.json()); if (mayor(r.app || "0", VERSION)) hay("app", r.app); return; }
      if (/github\.io$/.test(location.hostname)) { const f = await ficha(); if (f.app && mayor(f.app.version, VERSION)) hay("app", f.app.version); }
    } catch (e) { /* sin internet: se revisa después */ }
  }
  const ficha = () => fetch(DESCARGAS + "version.json?t=" + Date.now(), { cache: "no-store" }).then(x => x.json());
  /* la APK de antes de la 0.8 no sabe instalarse sola: se le ofrece bajar la nueva, con el botón */
  async function apkVieja() {
    const f = await ficha(), a = f.android;
    if (!a || !mayor(a.nativo || a.version || f.version, window.AloAndroid.version())) return;
    pend = { que: "apk", v: a.version || f.version, desde: 0, sola: false, url: DESCARGAS + a.archivo };
    boton();
  }
  function iniciar() {
    window.AloActualizada = v => { if (mayor(v, VERSION)) hay("app", v); };
    window.AloExeNuevo = v => { if (!Entrada.llegoExe()) hay("ventana", v); };
    window.AloApkLista = (v, sola) => { if (sola) { const b = $("#btnActualizar"); if (b) b.remove(); } if (pend && pend.que === "apk" && pend.sola && !sola) pend = null; hay("apk", v, { sola }); };
    window.AloApkFalla = t => App.anotarError("actualizar la APK: " + t);
    window.AloHayInstalador = () => {}; /* lo reemplaza lo de arriba */
    Afuera.enTodos(d => { d.addEventListener("keydown", () => { tecla = Date.now(); }, true); d.addEventListener("input", () => { tecla = Date.now(); }, true); });
    ["pointerdown", "pointermove", "wheel", "touchmove"].forEach(t => Afuera.enTodos(d => d.addEventListener(t, () => { dedo = Date.now(); }, { passive: true, capture: true })));
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") revisar(); });
    setTimeout(revisar, 3000);
    setInterval(revisar, REVISA);
  }
  return { iniciar, revisar, sola, pedirPermiso, hay, volver, ocupado, boton: () => boton(), aplicar, pendiente: () => pend, mayor };
})();
