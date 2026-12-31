/* ALÓ! · app.js — todo lo que se ve: inicio de sesión (como Windows 7) y la app a pantalla completa:
   barra de vidrio con el orbe de Aló! (abre el menú), flechas, dirección y búsqueda; árbol de redes, lista agrupada,
   chat, estados (galería), perfiles, globos de aviso, zumbido, cuentas y opciones.
   Regla de la 0.3: cada acción vive en UN solo lugar (nada de botones repetidos).
   Los conectores (demo.js, matrix.js) le hablan a App.* */
"use strict";
const App = (() => {
  const DIA = 24 * 3600 * 1000;
  const ORDEN = ["alo", "wa", "ig", "fb", "tg", "mail", "otro"];
  const REDES_ESTADO = ["alo", "wa", "ig", "tg"];
  const PREFS_BASE = { v: 4, tema: "oscuro", transparencia: true, liviano: false, fondoVivo: true, sonido: true, globos: false, atajos: true,
    demo: true, demoVivo: true, panelNav: true, redesDemo: { alo: true, ig: true, wa: true, tg: true, mail: true } };
  function cargarPrefs() {
    const p = Almacen.leer("prefs", {}) || {};
    /* 0.1 → oscuro y transcripción; 0.2 → se van el color de ventana y los fondos a elegir (ahora hay un solo diseño) */
    if (p.v !== 2 && p.v !== 3 && p.v !== 4) Object.assign(p, { tema: "oscuro", globos: false });
    /* 0.6.1: el fondo ya no da lag (hilo aparte): vuelve a moverse, y se deshace el modo liviano que se prendía solo */
    if (p.v !== 4) { p.fondoVivo = true; if (p.autoLiviano) { p.liviano = false; p.autoLiviano = false; } p.fluidezProbada = false; }
    ["tinte", "intensidad", "fondo", "panelDet"].forEach(k => delete p[k]);
    p.v = 4;
    return Object.assign({}, PREFS_BASE, p, { redesDemo: Object.assign({}, PREFS_BASE.redesDemo, p.redesDemo || {}) });
  }
  const S = {
    cuenta: Almacen.leer("cuenta", null), prefs: cargarPrefs(),
    contactos: {}, chats: {}, misHistorias: [], vistas: {}, silenciados: {},
    actual: null, pestana: "chats", filtro: "todo", carpetaCorreo: "entrada", filtroCorreo: "todos", busqueda: "",
    carpeta: null, tipo: "todos", cargando: null, zumbidoDe: {},
    stickers: Almacen.leer("stickers", []) || [], stkPara: Almacen.leer("stickersPara", {}) || {}, ocultos: new Set(Almacen.leer("ocultos", []) || []),
    escribiendo: {}, vistasChat: new Set(), conectores: {}, ultimoZumbido: {},
    relPend: {}, evReac: {} // reacciones/ediciones/borrados que llegaron antes que su mensaje, y de qué mensaje es cada reacción
  };
  const nav = { hist: [{ pestana: "chats", filtro: "todo" }], pos: 0 };
  const CONECTORES = { demo: Demo, matrix: Matrix };
  const norm = s => String(s || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const yo = () => Object.assign({ estado: "en_linea", emoji: "😎", fondo: "f1", mensaje: "" }, S.cuenta || {});
  const LOGO = '<img src="img/logo-chico.svg" alt="">'; // el logo simplificado: se lee bien en 16–40 px
  const G_X = '<svg viewBox="0 0 15 13" aria-hidden="true"><path d="M3.3 1.6 7.5 5l4.2-3.4 1.6 1.6L9.4 6.5l3.9 3.3-1.6 1.6-4.2-3.4-4.2 3.4-1.6-1.6 3.9-3.3L1.7 3.2Z"/></svg>';
  const nombreEstado = k => (k === "desconectado" ? "Aparecer sin conexión" : ESTADOS[k] || "");
  /* ---------- servidor de Aló! (o cualquier servidor Matrix) ---------- */
  const CFG = window.ALO_CONFIG || {};
  const servidorActual = () => (CFG.servidorFijo ? CFG.servidor || "" : (Almacen.leer("servidor", null) ?? CFG.servidor ?? "") || "");
  const enServidor = () => !!(S.cuenta && S.cuenta.modo === "servidor");
  const mostrarServidor = hs => (typeof Tunel !== "undefined" && hs === Tunel.BASE ? "tu PC (conexión directa)" : String(hs || "").replace(/^https?:\/\//, ""));
  /* en Aló! para Windows con el servidor en el mismo PC: van juntos, no hay nada que cambiar */
  const esteServidor = hs => !!(CFG.servidorLocal && /\/\/(localhost|127\.0\.0\.1)(:|$)/.test(hs || ""));
  const DESCARGAS = "https://nekrooslkkk.github.io/alo/descargas/";

  /* ---------- datos ---------- */
  function cargarDatos() {
    const d = Almacen.leer("datos", null);
    if (d && d.contactos && d.chats) {
      Object.assign(S, { contactos: d.contactos, chats: d.chats, misHistorias: d.misHistorias || [], vistas: d.vistas || {}, silenciados: d.silenciados || {} });
      /* 0.4: suma los nuevos correos de muestra si el equipo traía datos anteriores */
      const sem = Demo.sembrar();
      ["d-taller-mail", "d-sello-mail", "d-alo-mail", "d-spam-mail"].forEach(id => {
        if (!S.chats[id] && sem.chats[id]) { S.contactos[id] = sem.contactos[id]; S.chats[id] = sem.chats[id]; }
      });
      Object.values(S.chats).forEach(ch => { if (ch.red === "mail" && !ch.carpeta) ch.carpeta = "entrada"; });
    } else Object.assign(S, Demo.sembrar());
    Demo.refrescar(S.contactos);
  }
  function guardarDatos() { clearTimeout(guardarDatos.t); guardarDatos.t = setTimeout(guardarDatosYa, 400); }
  /* devuelve false si no cupo (localStorage lleno, por ejemplo con muchas fotos) */
  function guardarDatosYa() {
    clearTimeout(guardarDatos.t);
    const locales = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v.con === "demo" || v.con === "local"));
    const chats = locales(S.chats);
    Object.values(chats).forEach(c => { if (c.mensajes.length > 300) c.mensajes = c.mensajes.slice(-300); });
    S.misHistorias = S.misHistorias.filter(h => Date.now() - h.t < DIA);
    return Almacen.escribir("datos", { contactos: locales(S.contactos), chats, misHistorias: S.misHistorias.filter(h => !h.deRed), vistas: S.vistas, silenciados: S.silenciados });
  }
  const guardarPrefs = () => Almacen.escribir("prefs", S.prefs);
  const guardarCuenta = () => Almacen.escribir("cuenta", S.cuenta);
  const conectorDe = ch => CONECTORES[ch.con] || Demo;
  const visibleChat = ch => ch.con !== "demo" || (S.prefs.demo && S.prefs.redesDemo[ch.red] !== false);
  const visibleContacto = c => c.con !== "demo" || (S.prefs.demo && S.prefs.redesDemo[c.red] !== false);
  /* lo que falla mientras usas Aló! se anota SOLO: queda aquí (los últimos 60) y se manda al servidor
     (errores.jsonl del dueño), de a tandas y sin repetir. Nadie tiene que apretar nada. */
  const errores = [], colaErrores = [];
  function anotarError(t) {
    const linea = String(t).slice(0, 400);
    errores.push(new Date().toLocaleTimeString("es-CL") + " " + linea);
    if (errores.length > 60) errores.shift();
    if (!colaErrores.includes(linea) && colaErrores.length < 50) colaErrores.push(linea);
    clearTimeout(anotarError.t);
    anotarError.t = setTimeout(mandarErrores, 4000);
  }
  function mandarErrores() {
    if (!colaErrores.length || typeof Matrix === "undefined" || !Matrix.sesion()) return;
    const tanda = colaErrores.splice(0);
    Matrix.alo("POST", "/_alo/errores", { errores: tanda, equipo: (CFG.nativo || "web") + " · " + (esMovil() ? "celu" : "pc"), version: VERSION })
      .catch(() => { colaErrores.unshift(...tanda.slice(0, 50 - colaErrores.length)); });
  }
  window.addEventListener("error", e => anotarError("error: " + (e.message || "") + (e.filename ? " (" + e.filename.split("/").pop() + ":" + e.lineno + ")" : "")));
  window.addEventListener("unhandledrejection", e => anotarError("promesa: " + ((e.reason && (e.reason.message || e.reason)) || "")));
  const historiasVivas = c => ((c && c.historias) || []).filter(h => Date.now() - h.t < DIA).sort((a, b) => a.t - b.t);
  const misVivas = () => S.misHistorias.filter(h => Date.now() - h.t < DIA).sort((a, b) => a.t - b.t);
  const todoVisto = c => historiasVivas(c).every(h => S.vistas[h.id]);
  const ultimo = ch => ch.mensajes[ch.mensajes.length - 1];
  const PREVIA_MEDIO = { imagen: "📷 Foto", video: "🎬 Video", gif: "🎞️ GIF", audio: "🎤 Audio", sticker: "🏷️ Sticker" };
  /* lo que se ve de un mensaje en la lista y en los avisos */
  function textoCorto(m) {
    if (!m) return "";
    if (m.borrado) return "🚫 Mensaje eliminado";
    if (m.lugar && !m.texto) return "📍 " + (m.lugar.nombre || "Ubicación");
    if (m.comp && Compartido.corto(m)) return Compartido.corto(m);
    if (m.media) return (PREVIA_MEDIO[m.media.gif ? "gif" : m.media.tipo] || "📎 " + (m.media.nombre || "Archivo")) + (m.texto ? " " + m.texto : "");
    return m.texto || "";
  }
  const chatDe = cid => Object.values(S.chats).find(ch => ch.contacto === cid);
  const red = r => REDES[r] || REDES.otro;
  const chatsVis = () => Object.values(S.chats).filter(ch => visibleChat(ch) && !ch.oculto);
  /* silenciado: lo que dice el servidor (y el celu, vía puente) o lo que marcaste en este equipo (chats de muestra) */
  const silenciado = ch => !!(ch && (ch.silenciado || S.silenciados[ch.id]));
  /* lo archivado, las solicitudes y lo silenciado no suman en los contadores (como en WhatsApp) */
  const cuenta = ch => !silenciado(ch) && !ch.archivado && !ch.solicitud;
  const tipoChat = ch => ch.tipo || ((S.contactos[ch.contacto] || {}).grupo ? "grupo" : "dm");
  const noLeidosDe = (lista, r = "todo") => lista.filter(ch => (r === "todo" || ch.red === r) && cuenta(ch)).reduce((n, ch) => n + (ch.noLeidos || 0), 0);
  const totalNoLeidos = () => noLeidosDe(chatsVis());
  /* el Correo siempre está a mano con servidor (ahí se agregan las cuentas), aunque todavía no haya correos */
  const redesVisibles = () => { const l = chatsVis(); return ORDEN.filter(r => l.some(ch => ch.red === r) || (r === "mail" && typeof Matrix !== "undefined" && !!Matrix.sesion())); };
  const estadosNuevos = () => Object.values(S.contactos).filter(c => visibleContacto(c) && historiasVivas(c).length && !todoVisto(c)).length;
  const conteo = n => (n > 99 ? "99+" : String(n));
  const app = () => $("#app");

  /* cada persona de un grupo tiene su color, siempre el mismo (12 tonos que se distinguen bien entre sí) */
  const COLORES_GENTE = ["255,96,112", "255,150,60", "236,196,40", "140,212,70", "50,204,138", "40,198,214", "76,164,255", "126,132,255", "180,118,255", "236,104,226", "255,112,168", "196,160,116"];
  const colorPersona = k => { let h = 7; for (const x of String(k)) h = (h * 31 + x.codePointAt(0)) >>> 0; return COLORES_GENTE[h % 12]; };
  function nombreAutor(m, c) {
    if (m.de === "yo") return yo().nombre || "Tú";
    if (c && c.grupo && c.miembros && c.miembros[m.de]) return c.miembros[m.de];
    return m.nombre || (c && c.nombre) || "Alguien";
  }

  /* ---------- tema: un diseño oscuro y uno claro ---------- */
  function aplicarTema() {
    const r = document.documentElement, p = S.prefs;
    r.dataset.tema = p.tema;
    r.classList.toggle("liviano", !!p.liviano);
    r.classList.toggle("sin-vidrio", !p.transparencia);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = p.tema === "oscuro" ? "#1a0408" : "#bfe6fb";
    $$("[data-tema-btn]").forEach(b => { b.title = p.tema === "oscuro" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"; });
    const ed = $(".lg-edicion");
    if (ed) ed.innerHTML = "<b>Aló!</b> " + (p.tema === "oscuro" ? "Dark Aero" : "Frutiger Aero");
  }
  function ponerTema(t) { S.prefs.tema = t; guardarPrefs(); aplicarTema(); refrescarOpciones(); }

  /* ---------- menú contextual de Windows 7 ---------- */
  function menu(ancla, items) {
    if (ancla && ancla.getAttribute("aria-expanded") === "true") return cerrarMenus();
    cerrarMenus();
    const m = nodo(`<div class="menu" role="menu">${items.map((it, i) => it === "-" ? "<hr>" :
      `<button type="button" role="menuitem" data-i="${i}">${it[0] || '<span class="marca-m"></span>'}<span>${esc(it[1])}</span></button>`).join("")}</div>`);
    docActivo().body.appendChild(m);
    const r = ancla.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    let y = r.bottom + 2;
    if (y + h > docActivo().defaultView.innerHeight - 4) y = Math.max(4, r.top - h - 2);
    m.style.left = Math.max(4, Math.min(r.left, docActivo().defaultView.innerWidth - w - 4)) + "px";
    m.style.top = y + "px";
    m._ancla = ancla;
    ancla.setAttribute("aria-expanded", "true");
    m.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (!b) return; cerrarMenus(); items[+b.dataset.i][2](); });
    const p = $("button", m); if (p && !esMovil()) p.focus();
  }
  function cerrarMenus() { $$(".menu").forEach(m => { if (m._ancla) m._ancla.setAttribute("aria-expanded", "false"); m.remove(); }); }

  /* ================= LOGIN (como Windows 7) =================
     Con servidor: entra o crea la cuenta en el servidor de Aló! (la misma cuenta sirve en el PC, el celu y la web).
     Sin servidor: la cuenta vive solo en este equipo (modo local, con chats de muestra). */
  let modoLogin = Entrada.modoInicial(), pruebaServidor = null;
  function pintarLogin(error = "") {
    const L = $("#login"), c = S.cuenta, hs = servidorActual(), crear = !!hs && modoLogin === "crear";
    document.documentElement.classList.add("en-login");
    $("#app").hidden = true; $("#bienvenida").hidden = true;
    Fondo.congelar(false);
    L.hidden = false;
    const estados = Object.keys(ESTADOS).map(k => `<option value="${k}"${(c && c.estado === k) ? " selected" : ""}>${esc(nombreEstado(k))}</option>`).join("");
    const usuario = hs ? (c && c.modo === "servidor" && !crear ? String(c.usuario || "").replace(/^@/, "").split(":")[0] : "") : (c && c.modo !== "servidor" ? c.nombre : "");
    const recordar = Almacen.leer("recordar", !!CFG.nativo);
    const pide = !pruebaServidor || !pruebaServidor.ok || !pruebaServidor.alo || pruebaServidor.alo.pide_invitacion;
    const pista = hs ? (crear ? "Elige un nombre de usuario (sin espacios) y una contraseña de 6 caracteres o más." : "") :
      (c && c.modo !== "servidor" ? "" : "Primera vez: elige un nombre y una contraseña y tu cuenta se crea en este equipo.");
    const facil = ["pc", "buscar", "iphone", "invitado"].includes(modoLogin);
    L.innerHTML = `<div class="lg-caja">
      <div class="lg-tile"><div class="lg-logo"><img src="img/logo.svg" alt="Logo de Aló!: un celular antiguo de ojo, un auricular de sonrisa y el disco de un teléfono de rueda"></div></div>
      <h1 class="marca letras"><img src="img/alo-letras.svg" alt="Aló!"></h1>
      ${facil ? `${error ? `<div class="lg-error mal" role="alert">${esc(error)}</div>` : ""}<div class="lg-facil" id="lgFacil"></div></div>` : `
      <form class="lg-form" novalidate>
        <div class="lg-fila"><input type="text" id="lgNombre" placeholder="${hs ? "Usuario" : "Nombre"}" aria-label="${hs ? "Usuario" : "Nombre"}" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="40" value="${esc(usuario || "")}"></div>
        <div class="lg-fila"><input type="password" id="lgClave" placeholder="Contraseña" aria-label="Contraseña" autocomplete="${crear || !c ? "new-password" : "current-password"}">
          ${crear ? "" : `<button class="flecha" type="submit" aria-label="Entrar" title="Entrar">${glifo("g-flecha", "")}</button>`}</div>
        ${crear ? `<div class="lg-fila"><input type="password" id="lgClave2" placeholder="Repite la contraseña" aria-label="Repite la contraseña" autocomplete="new-password"></div>
          <div class="lg-inv"${pide ? "" : " hidden"}><div class="lg-fila"><input type="text" id="lgInvitacion" placeholder="Código de invitación (ALO-XXXX-XXXX)" aria-label="Código de invitación" autocomplete="off" autocapitalize="characters" maxlength="20"></div>
            <small class="lg-pista" id="lgPistaInv">El código te lo da quien tiene el servidor (en su Aló!: Cuentas conectadas ▸ Invita a tus amigos).</small></div>
          <button class="btn-aero lg-crear" type="submit">Crear cuenta</button>` : `<button type="button" class="lg-olvide" id="lgOlvide">¿Olvidaste tu contraseña?</button>`}
        <div class="lg-como">Entrar como: <select id="lgEstado" aria-label="Estado al entrar">${estados}</select></div>
        <label class="lg-recordar"><input type="checkbox" id="lgRecordar"${recordar ? " checked" : ""}> Recordarme en este equipo</label>
        <div class="lg-error${error ? " mal" : ""}" role="alert">${esc(error || pista)}</div>
        ${hs ? `<button type="button" class="lg-modo" id="lgModo">${crear ? "Ya tengo cuenta: entrar" : "¿No tienes cuenta? Crea una"}</button>` : ""}
      </form>
      <div class="lg-servidor" id="lgServidor"><span class="lg-luz" id="lgLuz" data-luz="${hs ? "probando" : "local"}"></span>
        <span class="lg-srv-txt">${esteServidor(hs) ? "Servidor de este PC" : hs ? "Servidor: <b>" + esc(mostrarServidor(hs)) + "</b>" : "Sin servidor: tu cuenta vive solo en este equipo"}</span>
        ${CFG.servidorFijo || esteServidor(hs) ? "" : `<button type="button" class="lg-srv-cambiar" id="lgSrvCambiar">${hs ? "Cambiar" : "Conectar a un servidor"}</button>`}</div>
      <form class="lg-srv-form" id="lgSrvForm" hidden><input type="text" id="lgSrvInput" placeholder="Ej: 192.168.1.5:8008" aria-label="Dirección del servidor" autocapitalize="none" spellcheck="false" value="${esc(mostrarServidor(hs))}">
        <button class="btn" type="submit">Usar</button>${hs ? '<button class="btn" type="button" id="lgSrvQuitar">Sin servidor</button>' : ""}</form>
      <div class="lg-srv-msj" id="lgSrvMsj"></div>
      ${hs ? "" : `<div class="lg-redes">${["ig", "wa", "tg"].map(r => `<div><button type="button" class="lg-red" data-red="${r}" aria-pressed="${S.prefs.redesDemo[r] !== false}" title="${esc(red(r).nombre)}: mostrar sus chats de muestra">${icoRed(r, false)}</button><div class="lg-red-txt">${esc(red(r).corto)}</div></div>`).join("")}</div>`}
      ${Entrada.enPC() || Entrada.enCelu() || Entrada.conTunel() ? `<button type="button" class="lg-modo" id="lgFacilVolver">${Entrada.enPC() ? "Entrar sin contraseña (estás en tu PC)" : Entrada.enCelu() ? "Buscar mi Aló! en el WiFi" : "Conectar con mi PC (código de 12 letras)"}</button>` : ""}
    </div>`}
    <div class="lg-pie"><button class="cromo" data-tema-btn>${glifo("g-tema", "")}</button>
      <span class="lg-centro"><span class="lg-edicion"></span>${CFG.nativo ? "" : `<span class="lg-descargas">Aló! para <a href="${DESCARGAS}Alo-Instalador.exe" data-descarga="windows">Windows</a> · <a href="${DESCARGAS}Alo.apk" data-descarga="android">Android</a></span>`}</span>
      <button class="cromo" id="lgAyuda" title="Ayuda">${glifo("g-ayuda", "")}</button></div>`;
    aplicarTema();
    $("[data-tema-btn]", L).addEventListener("click", () => ponerTema(S.prefs.tema === "oscuro" ? "claro" : "oscuro"));
    $("#lgAyuda").addEventListener("click", mostrarAyudaEnLogin);
    if (facil) return Entrada.pintar(modoLogin, { panel: $("#lgFacil"), usuario: c && c.modo === "servidor" ? c : null, modo: m => { modoLogin = m; pintarLogin(); },
      entrarCon: async (servidor, datos) => { Sonido.despertar(); Almacen.escribir("servidor", servidor); terminarEntrada(await Matrix.entrarConDatos(servidor, datos), { recordar: true }); },
      entrarLlave: async (servidor, llave) => { Sonido.despertar(); Almacen.escribir("servidor", servidor); terminarEntrada(await Matrix.entrarConCodigo(servidor, llave), { recordar: true }); } });
    if (Entrada.ventanaVieja()) { const v = nodo('<div class="lg-facil"></div>'); $(".lg-form", L).before(v); Entrada.avisarVentanaVieja(v); }
    $(".lg-form", L).addEventListener("submit", e => { e.preventDefault(); entrar(); });
    if ($("#lgFacilVolver")) $("#lgFacilVolver").addEventListener("click", () => { const m = Entrada.modoInicial(); modoLogin = m === "entrar" ? "iphone" : m; pintarLogin(); });
    if ($("#lgOlvide")) $("#lgOlvide").addEventListener("click", olvideClave);
    if ($("#lgModo")) $("#lgModo").addEventListener("click", () => { modoLogin = modoLogin === "entrar" ? "crear" : "entrar"; pintarLogin(); });
    /* entrar con un código de otro equipo (el celu: sin escribir usuario ni contraseña) */
    if (servidorActual() && modoLogin !== "crear") {
      const f = $(".lg-form", L);
      if (modoLogin === "codigo") {
        $$(".lg-fila", f).forEach(x => { x.hidden = true; });
        if ($("#lgOlvide", f)) $("#lgOlvide", f).hidden = true;
        f.insertAdjacentHTML("afterbegin", `<div class="lg-fila lg-fila-codigo"><input type="text" id="lgCodigo" class="lg-codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000 000" aria-label="Código de 6 números"><button class="flecha" type="submit" aria-label="Entrar" title="Entrar">${glifo("g-flecha", "")}</button></div>
          <small class="lg-pista lg-pista-codigo">En el equipo donde ya entraste: orbe de Aló! ▸ <b>Conectar mi celu</b>. Te da un código de 6 números (dura 5 minutos). Entras con tu misma cuenta y con tu WhatsApp, Instagram y todo lo conectado.</small>`);
        if ($("#lgModo")) $("#lgModo").textContent = "Entrar con usuario y contraseña";
        setTimeout(() => { const c = $("#lgCodigo"); if (c) c.focus(); }, 50);
      } else f.insertAdjacentHTML("beforeend", '<button type="button" class="lg-modo" id="lgCodigoBtn">Entrar con un código de otro equipo</button>');
      const cb = $("#lgCodigoBtn", f);
      if (cb) cb.addEventListener("click", () => { modoLogin = "codigo"; pintarLogin(); });
    }
    $$(".lg-red", L).forEach(b => b.addEventListener("click", () => {
      const r = b.dataset.red, on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", on); S.prefs.redesDemo[r] = on; guardarPrefs();
    }));
    const f = $("#lgSrvForm");
    if ($("#lgSrvCambiar")) $("#lgSrvCambiar").addEventListener("click", () => { f.hidden = !f.hidden; if (!f.hidden) $("#lgSrvInput").focus(); });
    f.addEventListener("submit", e => {
      e.preventDefault();
      const v = Matrix.normalizar($("#lgSrvInput").value);
      if (!v) return;
      Almacen.escribir("servidor", v); pruebaServidor = null; modoLogin = "entrar"; pintarLogin();
    });
    if ($("#lgSrvQuitar")) $("#lgSrvQuitar").addEventListener("click", () => { Almacen.escribir("servidor", ""); pruebaServidor = null; pintarLogin(); });
    if (hs) revisarServidor(hs);
    /* el cursor va al primer campo, pero solo si todavía no estás escribiendo en otro (si no, te robaba lo tecleado) */
    setTimeout(() => { const i = usuario ? $("#lgClave") : $("#lgNombre"), a = document.activeElement; if (i && !esMovil() && (!a || a === document.body || !a.matches("input,select,textarea"))) i.focus(); }, 50);
  }

  /* la luz del servidor: verde responde, roja no; si pide código de invitación, se muestra el campo */
  async function revisarServidor(hs) {
    const r = pruebaServidor && pruebaServidor.para === hs ? pruebaServidor : Object.assign(await Matrix.probar(hs), { para: hs });
    if (servidorActual() !== hs || !$("#lgLuz")) return;
    const antes = pruebaServidor;
    pruebaServidor = r;
    $("#lgLuz").dataset.luz = r.ok ? "ok" : "mal";
    $("#lgLuz").title = r.ok ? "El servidor responde" : "El servidor no responde";
    const msj = $("#lgSrvMsj");
    if (!r.ok && Entrada.enCelu() && !revisarServidor.busco) { revisarServidor.busco = true; modoLogin = "buscar"; return pintarLogin(); } /* cambió de dirección: se busca solo */
    if (msj) msj.textContent = r.ok ? "" : r.motivo === "https"
      ? "Esta página es segura (https) y el navegador no la deja hablar con un servidor de la casa (http). Abre Aló! desde " + mostrarServidor(hs) + " o usa la app para Windows o Android."
      : "No responde. ¿Está encendido el servidor de Aló! en tu PC? ¿Estás en la misma red WiFi?";
    const fila = $("#lgInvitacion") && $("#lgInvitacion").closest(".lg-inv");
    if (fila) fila.hidden = !!(r.ok && r.alo && !r.alo.pide_invitacion);
    if (r.ok && fila && !fila.hidden) ponerInvitacionLocal(hs);
    /* en el .exe: si el servidor de este mismo PC está apagado, se enciende con un clic */
    if (!r.ok && msj && CFG.servidorLocal && typeof window.aloEncenderServidor === "function" && /\/\/(localhost|127\.0\.0\.1)(:|$)/.test(hs)) {
      msj.textContent = "El servidor de este PC está apagado. ";
      /* se enciende solo (una vez por pantalla); el botón queda por si no partió */
      if (!pintarLogin.encendido) { pintarLogin.encendido = true; setTimeout(() => { const b = $("#lgEncender"); if (b) b.click(); }, 50); }
      const b = nodo('<button type="button" class="lg-srv-cambiar" id="lgEncender">Encender el servidor de este PC</button>');
      msj.appendChild(b);
      b.addEventListener("click", async () => {
        b.disabled = true; b.textContent = "Encendiendo…";
        try { await window.aloEncenderServidor(); } catch (e) { /* lo intentamos igual */ }
        for (let i = 0; i < 8; i++) {
          await new Promise(ok => setTimeout(ok, 1200));
          pruebaServidor = null;
          const otra = await Matrix.probar(hs);
          if (otra.ok) { pruebaServidor = Object.assign(otra, { para: hs }); pintarLogin(); return; }
        }
        b.disabled = false; b.textContent = "Probar de nuevo";
      });
    }
    if (!antes) return;
  }

  /* en el .exe del PC que también es el servidor, el código se pone solo (lo entrega la propia app, no internet) */
  async function ponerInvitacionLocal(hs) {
    if (!CFG.servidorLocal || !/\/\/(localhost|127\.0\.0\.1)(:|$)/.test(hs)) return;
    try {
      const r = await fetch("_alo/invitacion-local", { cache: "no-store" });
      const j = r.ok ? await r.json() : {};
      const inp = $("#lgInvitacion");
      if (j.codigo && inp && !inp.value) {
        inp.value = j.codigo;
        const p = $("#lgPistaInv");
        if (p) p.textContent = "Código puesto solo: estás en el PC del servidor. ✓";
      }
    } catch (e) { /* sin código: se escribe a mano */ }
  }

  async function entrar() {
    Sonido.despertar();
    const hs = servidorActual();
    if (!hs) return entrarLocal();
    const conCodigo = modoLogin === "codigo", codigo = conCodigo ? ($("#lgCodigo").value || "").replace(/\D/g, "") : "";
    const nombre = conCodigo ? "" : $("#lgNombre").value.trim(), clave = $("#lgClave").value, err = $(".lg-error"), crear = modoLogin === "crear";
    const fallar = t => { err.textContent = t; err.classList.add("mal"); $(".lg-logo").classList.remove("marcando"); $(".lg-form").animate([{ transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "translateX(-5px)" }, { transform: "none" }], { duration: 320 }); };
    if (conCodigo && codigo.length !== 6) return fallar("El código tiene 6 números.");
    if (!conCodigo && !nombre) return fallar("Escribe tu nombre de usuario.");
    if (conCodigo) { /* nada más que revisar */ } else if (crear) {
      if (!/^[a-zA-Z0-9._=-]{2,32}$/.test(nombre)) return fallar("El usuario solo puede tener letras sin tilde, números, punto, guion y guion bajo (2 a 32), sin espacios.");
      if (clave.length < 6) return fallar("La contraseña necesita al menos 6 caracteres.");
      if (clave !== $("#lgClave2").value) return fallar("Las dos contraseñas no son iguales.");
    } else if (!clave) return fallar("Escribe tu contraseña.");
    $(".lg-logo").classList.add("marcando");
    err.classList.remove("mal");
    err.textContent = crear ? "Creando tu cuenta…" : "Entrando…";
    try {
      const ses = conCodigo ? await Matrix.entrarConCodigo(hs, codigo) : crear ? await Matrix.crearCuenta(hs, nombre, clave, ($("#lgInvitacion") || {}).value) : await Matrix.entrar(hs, nombre, clave);
      terminarEntrada(ses, { nombre, estado: $("#lgEstado").value, recordar: $("#lgRecordar").checked });
      err.textContent = "";
    } catch (e) { fallar(mensajeError(e, hs, crear)); }
  }
  /* ya hay sesión (con clave, con código, desde el PC o porque lo dejaron entrar): se arma la cuenta y se abre la app */
  function terminarEntrada(ses, o = {}) {
      const previa = S.cuenta && S.cuenta.usuario === ses.usuario ? S.cuenta : null, nombre = o.nombre || "";
      /* primera vez de esta cuenta en este equipo: sin chats de muestra (se prenden en Cuentas conectadas) */
      if (!previa) { S.prefs.demo = false; guardarPrefs(); Demo.detener(); }
      S.cuenta = Object.assign({ emoji: "😎", fondo: "f1", mensaje: "" }, previa || {}, {
        nombre: ses.nombre || (previa && previa.nombre) || nombre || ses.usuario.replace(/^@/, "").split(":")[0], usuario: ses.usuario, servidor: ses.hs, modo: "servidor",
        estado: o.estado || (previa && previa.estado) || "en_linea", creada: (previa && previa.creada) || Date.now()
      });
      delete S.cuenta.clave; delete S.cuenta.sal;
      guardarCuenta();
      Almacen.escribir("recordar", !!o.recordar);
      Almacen.escribir("sesion", !!o.recordar);
      Matrix.presencia(yo());
      modoLogin = Entrada.modoInicial();
      setTimeout(bienvenida, 500);
  }
  function mensajeError(e, hs, crear) {
    if (e.codigo === "ALO_HTTPS") return "Esta página es segura (https) y el navegador no la deja hablar con un servidor de la casa (http). Abre Aló! desde " + mostrarServidor(hs) + " o usa la app para Windows o Android.";
    if (e instanceof TypeError) return "No responde el servidor " + mostrarServidor(hs) + ". ¿Está encendido? ¿Estás en la misma red WiFi?";
    if (e.codigo === "M_FORBIDDEN" && modoLogin === "codigo") return e.message || "Ese código no sirve: pide uno nuevo.";
    if (e.codigo === "M_FORBIDDEN" && !crear) return "Usuario o contraseña incorrectos.";
    if (e.codigo === "M_LIMIT_EXCEEDED") return "Demasiados intentos. Espera un minuto y prueba de nuevo.";
    return e.message || "Algo salió mal.";
  }

  /* modo local: la cuenta vive solo en este equipo */
  async function entrarLocal() {
    const nombre = $("#lgNombre").value.trim(), clave = $("#lgClave").value, err = $(".lg-error");
    const fallar = t => { err.textContent = t; err.classList.add("mal"); $(".lg-logo").classList.remove("marcando"); $(".lg-form").animate([{ transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "translateX(-5px)" }, { transform: "none" }], { duration: 320 }); };
    if (!nombre) return fallar("Escribe tu nombre.");
    if (clave.length < 4) return fallar("La contraseña necesita al menos 4 caracteres.");
    $(".lg-logo").classList.add("marcando");
    if (!S.cuenta || S.cuenta.modo === "servidor") {
      const sal = uid();
      S.cuenta = { nombre, sal, clave: await huella(clave, sal), estado: $("#lgEstado").value, mensaje: "", emoji: "😎", fondo: "f1", creada: Date.now(), modo: "local" };
    } else {
      if (norm(nombre) !== norm(S.cuenta.nombre)) return fallar("En este equipo la cuenta es de " + S.cuenta.nombre + ".");
      if (await huella(clave, S.cuenta.sal) !== S.cuenta.clave) return fallar("Contraseña incorrecta.");
      S.cuenta.estado = $("#lgEstado").value;
    }
    guardarCuenta();
    Almacen.escribir("recordar", $("#lgRecordar").checked);
    Almacen.escribir("sesion", $("#lgRecordar").checked);
    err.textContent = ""; err.classList.remove("mal");
    setTimeout(bienvenida, 1150);
  }

  function olvideClave() {
    const L = $("#login");
    if ($(".lg-olv", L)) return;
    /* en tu PC o en el celu no hace falta recordarla: se entra sin ella */
    if (Entrada.enPC() || (Entrada.enCelu() && servidorActual())) { modoLogin = Entrada.modoInicial(); return pintarLogin(); }
    if (servidorActual()) {
      const caja = nodo(`<div class="aviso lg-olv" style="max-width:300px;margin-top:12px">Tu cuenta vive en el servidor de Aló!. Pídele a quien lo maneja que te ponga una contraseña nueva: en el PC del servidor, en <b>Inicio ▸ Aló! ▸ Cambiar una contraseña</b> (o <code>AloServidor -cambiar-clave usuario:claveNueva</code>).
        <button class="btn" type="button" data-no style="margin-top:8px">Entendido</button></div>`);
      $(".lg-caja", L).appendChild(caja);
      $("[data-no]", caja).addEventListener("click", () => caja.remove());
      return;
    }
    const caja = nodo(`<div class="aviso lg-olv" style="max-width:300px;margin-top:12px">Tu cuenta de Aló! vive solo en este equipo (todavía no hay servidor), así que nadie puede mandarte un correo para recuperarla.
      Si la olvidaste puedes <b>empezar de nuevo</b>: se borran tu cuenta, tus estados y los chats guardados aquí. Tus cuentas de Instagram, WhatsApp y Telegram no se tocan.
      <div style="display:flex;gap:6px;margin-top:8px"><button class="btn peligro" type="button" data-si>Empezar de nuevo</button><button class="btn" type="button" data-no>Mejor no</button></div></div>`);
    $(".lg-caja", L).appendChild(caja);
    $("[data-no]", caja).addEventListener("click", () => caja.remove());
    $("[data-si]", caja).addEventListener("click", () => { Almacen.borrarTodo(); location.reload(); });
  }

  function mostrarAyudaEnLogin() {
    const L = $("#login");
    if ($(".lg-olv", L)) return;
    const caja = nodo(`<div class="aviso lg-olv" style="max-width:300px;margin-top:12px"><b>Aló!</b> junta tus chats de Instagram, WhatsApp, Telegram y correo en un solo lugar, sin reels.
      Primera vez: pon un nombre y una contraseña y listo. Los tres botones de abajo eligen qué chats de muestra ver. <button class="btn" type="button" data-no style="margin-top:8px">Entendido</button></div>`);
    $(".lg-caja", L).appendChild(caja);
    $("[data-no]", caja).addEventListener("click", () => caja.remove());
  }

  function bienvenida() {
    $("#login").hidden = true;
    const B = $("#bienvenida");
    B.hidden = false;
    B.innerHTML = `<div class="rueda" aria-hidden="true"></div><div>¡Aló, ${esc(S.cuenta.nombre)}!</div>`;
    setTimeout(() => { B.hidden = true; mostrarApp(true); }, 1100);
  }

  /* ================= LA APP (pantalla completa) ================= */
  /* el fondo se mueve también dentro de la app: lo dibuja un hilo aparte, así que no da lag.
     En el celular queda quieto (la app lo tapa entero: animarlo solo gastaría batería). */
  const fondoQuieto = () => esMovil() || !S.prefs.fondoVivo;
  function mostrarApp(recienLlega) {
    document.documentElement.classList.remove("en-login");
    $("#login").hidden = true; S.entro = false; cxVan.clear();
    montarApp();
    app().hidden = false;
    /* en el celular la app tapa el fondo: se congela para no gastar batería */
    Fondo.congelar(fondoQuieto());
    if (S.prefs.demo) Demo.arrancar(S.prefs);
    Matrix.reanudar();
    if (enServidor()) {
      if (!Matrix.sesion()) return pintarLogin("Tu sesión se cerró: vuelve a entrar.");
      Matrix.presencia(yo());
      Puentes.cargar().then(r => { revisarPuentesCaidos(); if (r) Paseo.despues(() => Puentes.bienvenida(S.cuenta.usuario)); setTimeout(resincronizarWhatsApp, 12000); setTimeout(Invitar.revisar, 9000); });
      clearInterval(mostrarApp.t);
      /* cada 5 minutos: ¿alguna app se desconectó? (por ejemplo, cerraron la sesión desde el celular) */
      mostrarApp.t = setInterval(() => Puentes.cargar().then(() => { revisarPuentesCaidos(); resincronizarWhatsApp(); Invitar.revisar(); }), 5 * 60000);
    }
    if (recienLlega === true && !Almacen.leer("paseoVisto", 0) && !S.volviendo) Paseo.ofrecer(true); else setTimeout(() => { if (!Candado.puesto()) Paseo.ofrecer(false); }, 9000);
    setTimeout(ofrecerExeNuevo, 4000);
    setTimeout(() => Motor.ofrecer(), 45000);
    Candado.alPartir();
    setTimeout(traerStickers, 6000);
    avisosCelu();
    Motor.despertar();
    Motor.alPartir(); /* 0.9.12.4: lo que falta por conectar en este celu es una fila de la lista, no una ventana que tapa todo cada vez que abres */
    window.AloAbrirSala = abrirSalaPendiente;
    abrirSalaPendiente();
    Actualizar.boton();
    volverDondeEstaba();
    Sonido.tocar("conectar");
  }
  function refrescarPuentes() { pintarLista(); pintarCuentas(); }
  const avisadas = new Set();
  /* 0.9.5 · los chats que tienes archivados o fijados en el WhatsApp del celu quedan igual aquí. Una vez por cuenta (antes, al archivar, el
     puente deshacía la etiqueta solo) y a mano en Opciones ▸ WhatsApp. El puente ya sabe cómo está cada chat: contesta al tiro (alo_etiqueta.go) */
  async function ordenarComoElCelu(aMano) {
    const ses = Matrix.sesion();
    if (!ses || !Puentes.hay() || !Matrix.listo()) return false;
    const wa = Puentes.deRed("wa");
    if (!wa || !wa.bot || !(wa.cuentas || []).length) return false;
    const ruta = "/_matrix/client/v3/user/" + encodeURIComponent(ses.usuario) + "/account_data/cl.alo.migracion";
    let hecho = {};
    try { hecho = await Matrix.alo("GET", ruta); } catch (e) { if (e.status !== 404) return false; }
    if (!aMano && hecho && hecho.wa_orden_095) return false;
    try {
      const r = await Matrix.alo("POST", "/_alo/puentes/whatsapp/v3/alo/orden", {}), n = r.archivados || 0, f = r.fijados || 0;
      await Matrix.alo("PUT", ruta, Object.assign({}, hecho, { wa_orden_072: hecho.wa_orden_072 || Date.now(), wa_orden_095: Date.now() }));
      if (n || f || aMano) toast({ id: "ordenando", titulo: "Aló! · WhatsApp", red: "wa", dura: 7000, texto: n || f ? "Tus chats quedaron como en el celu: " + n + " archivado" + (n === 1 ? "" : "s") + " y " + f + " fijado" + (f === 1 ? "" : "s") + "." : "En tu WhatsApp no hay chats archivados ni fijados." });
      if (!aMano) return true;
    } catch (e) { if (!aMano) return false; /* puente apagado o de antes: se prueba en la próxima entrada */ }
    try {
      toast({ id: "ordenando", titulo: "Aló! · WhatsApp", texto: "Ordenando tus chats como en el celu (archivados, fijados y silenciados)…", red: "wa", dura: 6000 });
      const desde = Date.now();
      const sala = await Matrix.ordenPuente(wa.bot, "!wa sync appstate regular_low regular_high");
      await new Promise(r => setTimeout(r, 15000)); // que termine de traer el estado del celu
      await Matrix.ordenPuente(wa.bot, "!wa sync groups");
      await Matrix.alo("PUT", ruta, Object.assign({}, hecho, { wa_orden_072: Date.now() }));
      setTimeout(async () => {
        const dijo = await Matrix.respuestasPuente(sala, desde).catch(() => []);
        const grupos = dijo.map(t => /Queued syncs for (\d+) groups/i.exec(t)).find(Boolean);
        toast({ id: "ordenando", titulo: "Aló! · WhatsApp", red: "wa", dura: 7000,
          texto: grupos ? "Listo: se están ordenando " + grupos[1] + " grupos como en el celu. Los chats de personas se ordenan solos cuando les llega un mensaje." : dijo.length ? "WhatsApp respondió: " + dijo[dijo.length - 1] : "Listo. Si algún chat sigue fuera de Archivados, archívalo con clic derecho." });
      }, 8000);
      return true;
    } catch (e) { return false; }
  }
  const resincronizarWhatsApp = () => ordenarComoElCelu(false);
  /* el .exe viejo no trae la barra estilo Vista, los avisos afuera ni la bandeja: se ofrece el instalador nuevo (una vez) */
  function ofrecerExeNuevo() {
    if (CFG.nativo !== "windows" || typeof window.aloVentana === "function" || Almacen.leer("ofrecidoExe07", false)) return;
    Almacen.escribir("ofrecidoExe07", true);
    toast({ titulo: "Aló! para Windows nuevo", texto: "Trae la barra con los botones de Aló! (estilo Vista), los avisos abajo a la derecha aunque cierres la ventana y el ícono en la bandeja. Toca para bajar el instalador: se instala encima y no se pierde nada.", dura: 30000,
      alClick: () => abrirFuera(DESCARGAS + "Alo-Instalador.exe") });
  }

  /* después de actualizarse sola, la app vuelve al mismo chat y con lo que estabas escribiendo */
  function volverDondeEstaba() {
    const m = Actualizar.volver();
    if (!m) return;
    let n = 0;
    const probar = () => {
      if (m.pestana && m.pestana !== "chats") irA(m.pestana, m.filtro);
      else if (m.chat && S.chats[m.chat]) {
        abrirChat(m.chat);
        const v = [...S.vistasChat].find(x => x.chatId === m.chat), t = v && $("textarea", v.cont), b = (m.borradores || {})[m.chat];
        if (t && b && !t.value) { t.value = b; t.dispatchEvent(new Event("input")); }
      } else if (m.chat && n++ < 40) setTimeout(probar, 500);
    };
    probar();
  }
  /* el servidor avisa por la conexión abierta: hay una app más nueva, o una de tus apps se cayó o volvió */
  function novedadServidor(x, inicial) {
    if (x.app && Actualizar.mayor(x.app, VERSION)) {
      if (CFG.servidorFijo) Actualizar.hay("app", x.app);
      else { Actualizar.revisar(); if (typeof window.aloRevisarActualizacion === "function") window.aloRevisarActualizacion(); }
    }
    if (!inicial) Puentes.cargar().then(revisarPuentesCaidos);
  }
  /* cómo va la conexión con tus apps: una franja arriba de la lista. Se ve mientras dure, no un aviso que se va */
  /* 0.9 · la entrada: se ve qué está pasando (buscando → encendiendo → trayendo → ordenando) y cuánto falta */
  let escena = null, entradaVa = { fase: "buscando" };
  const ENTRADAS = { nadie: ["Tu PC no contesta", "Sigo probando solo"], buscando: ["Conectándose", "Buscando tu servidor"], encendiendo: ["Encendiendo tu servidor", "Está leyendo tus chats"], trayendo: ["Trayendo tus chats", "Vienen de tu servidor a este equipo"], ordenando: ["Ordenando tus chats", "Ya casi"] };
  function entrada(x) {
    entradaVa = x;
    if (!escena || !escena.el.isConnected) return;
    const t = ENTRADAS[x.fase] || ENTRADAS.buscando;
    /* 0.9.5: si no contesta se dice al tiro, con lo que hay que mirar; apenas vuelve, se borra solo */
    let ojo = $(".cp-nadie", escena.el);
    if (x.fase !== "nadie") { if (ojo) ojo.remove(); }
    else if (!ojo) {
      escena.el.insertAdjacentHTML("beforeend", `<div class="cp-nadie" role="alert"><ol class="le-pasos"><li>¿El PC está <b>prendido</b> y con Aló! abierto?</li><li>¿Están en el <b>mismo WiFi</b>? ${CFG.nativo === "android" ? "Fuera de tu casa, el celu solo llega si activaste la entrada de afuera (está en la Ayuda)." : ""}</li></ol></div>`);
      const b = $(".cp-sinpc", escena.el); if (b) b.hidden = false;
    }
    escena.poner({ titulo: t[0], nota: t[1], hecho: x.hecho || 0, total: x.total || 0, unidad: x.fase === "trayendo" ? "bytes" : "" });
  }
  function pintarEntrada(caja) {
    caja._html = null;
    if (escena && caja.contains(escena.el)) return;
    const mias = Almacen.leer("redesMias", []);
    escena = Cargas.crear({ de: Motor.enUso() ? "carpeta" : "pc", a: esMovil() ? "celu" : "carpeta", vuelan: ["alo"].concat(mias), clase: "cp-lista" });
    caja.innerHTML = ""; caja.appendChild(escena.el);
    entrada(entradaVa);
    if (Matrix.sesion() && !Motor.enUso() && Motor.puede()) { const b = nodo('<button type="button" class="btn-aero cp-sinpc" hidden>Usar Aló! sin el PC</button>'); b.onclick = () => Motor.abrir(); escena.el.appendChild(b); setTimeout(() => { if (b.isConnected) b.hidden = false; }, 9000); }
  }
  /* se cortó con tu servidor (con los chats ya a la vista): una franja que se nota, con vida */
  function franjaServidor() {
    const m = S.conectores.matrix;
    if (!m || m.ok || !m.cargando || (m.fallas || 0) < 2 || !Matrix.listo() || m.local) return "";
    return `<div class="cx-fila cx-servidor"><span class="cx-anim" aria-hidden="true">${LOGO}</span><div class="cx-txt"><b>${S.recordado ? "Sin tu PC: ves lo guardado" : "Conectándose con tu PC…"}</b>${S.recordado ? "<small>Se conecta solo. Lo que escribas sale cuando vuelva.</small>" : ""}<span class="vista-progreso lenta"><i></i></span></div>${Motor.puede() ? '<button type="button" class="btn-aero" data-sin-pc>Sin el PC</button>' : ""}</div>`;
  }
  /* 0.9.12.4 · cómo va cada app, SIN PALABRAS (pedido de Vicente). Su ícono parte apagado y se llena de su color con lo que lleva de verdad (servidor/gestor.go ▸ avance): lo bajado, en
     bytes; encenderse, comparado con la vez anterior. Lleno y con un salto: conectada. Rojo y temblando: falló, y al tocarlo dice qué pasó. Ámbar: va lento, pero va. El numerito son los
     mensajes que van llegando. Cuando están todas, se va. Solo hay palabras si TÚ tienes que hacer algo */
  const cxVan = new Map(); // las que están en la franja: red → { a: lo más que ha llegado, lista: desde cuándo }
  function pintarConexion() {
    const c = $("#conex");
    if (!c) return;
    const m = S.conectores.matrix, d = Puentes.datos() || {}, ya = Date.now(), filas = [], apps = [], mias = new Set(Almacen.leer("redesMias", [])); /* solo las apps que esta persona conectó */
    const va = (r, a, cl, que) => { const x = cxVan.get(r) || { a: 0 }; if (cl === "mal") x.a = 0; else x.a = Math.max(x.a, Math.min(.97, a)); x.lista = 0; cxVan.set(r, x); apps.push({ red: r, a: x.a, cl, que }); };
    /* mientras tu servidor no contesta, el primero que se llena es Aló! mismo, y las demás esperan */
    const sinServidor = !!m && !m.ok && !!m.cargando && ((m.fallas || 0) >= 2 || m.local) && Matrix.listo();
    if (sinServidor && m.local) { const e = entradaVa; va("alo", e.fase === "encendiendo" ? .1 + .85 * (e.total ? e.hecho / e.total : 0) : .08, (m.fallas || 0) > 40 ? "lenta" : "va", "Aló! se está encendiendo en este equipo"); mias.forEach(r => { if (r !== "alo") va(r, .02, "va", red(r).nombre + " espera a que Aló! encienda"); }); }
    else if (m && m.ok) (d.puentes || []).forEach(p => {
      const n = red(p.red).nombre, cuentas = p.cuentas || [], traer = d.enlace && d.enlace.apps && d.enlace.apps[p.id];
      if (cuentas.length) mias.add(p.red); else if (p.estado === "listo" && !p.error_cuentas) mias.delete(p.red);
      const con = cuentas.map(x => (x.state && x.state.state_event) || x.state_event || "");
      if (con.some(e => e === "BAD_CREDENTIALS" || e === "LOGGED_OUT")) { cxVan.delete(p.red); return void filas.push({ red: p.red, t: n + " cerró la sesión de Aló!.", b: "Volver a conectar" }); }
      if (traer) return va(p.red, traer.avance, traer.fase === "esperando" ? "espera" : "va", traer.fase === "esperando" ? "Falta traer lo de " + n + " desde tu PC: que esté prendido, con Aló! abierto" : "Trayendo lo de " + n + " desde tu PC");
      if (con.some(e => ["TRANSIENT_DISCONNECT", "UNKNOWN_ERROR", "CONNECTING"].includes(e)) || (p.conexion && p.conexion.estado === "reconectando" && con.length)) return va(p.red, .92, p.lento ? "lenta" : "va", n + " se está reconectando");
      if (cuentas.length) { const x = cxVan.get(p.red); if (x) { if (!x.lista) x.lista = ya; apps.push({ red: p.red, a: 1, cl: "lista", que: n + " conectada" }); } return; }
      if (!mias.has(p.red)) return void cxVan.delete(p.red);
      if (p.estado === "falla") va(p.red, 0, "mal", n + " no pudo encenderse. " + (p.detalle || "") + " Se intenta de nuevo sola.");
      else if (["encendiendo", "bajando", "listo"].includes(p.estado)) va(p.red, p.avance || .05, p.lento ? "lenta" : "va", n + (p.estado === "bajando" ? " se está bajando (una sola vez)" : p.fase === "cola" ? " espera su turno" : " se está encendiendo"));
    });
    Almacen.escribir("redesMias", [...mias]);
    /* llegan muchos mensajes de una app que ya está: su ícono con la cuenta */
    llegan.forEach((l, r) => { if (l.n < 15 || ya - l.t > 6000 || filas.some(f => f.red === r)) return; const x = apps.find(y => y.red === r); if (x) x.n = l.n; else if (!sinServidor) apps.push({ red: r, a: 1, cl: "llegan", n: l.n, que: "Llegan mensajes de " + red(r).nombre + ": " + l.n }); });
    /* están todas: un momento para verlo, y se va */
    const faltan = apps.some(x => x.cl !== "lista"); if (!faltan && apps.length && apps.every(x => ya - (cxVan.get(x.red) || { lista: 0 }).lista > 1700)) { cxVan.clear(); apps.length = 0; }
    const franja = franjaServidor(), palabras = franja + filas.map(x => `<div class="cx-fila mal" style="--rc:${red(x.red).rc}">${icoRed(x.red)}<span>${esc(x.t)}</span><button type="button" class="btn-aero" data-reconectar="${esc(x.red)}">${x.b}</button></div>`).join("");
    if (!$(".cx-apps", c)) c.innerHTML = '<div class="cx-palabras"></div><div class="cx-apps" role="status"></div>';
    ponerHtml(c.firstChild, palabras); ponerApps(c.lastChild, apps); c.hidden = !palabras && !apps.length;
    clearTimeout(pintarConexion.t); pintarConexion.t = 0;
    if (apps.length || filas.length) pintarConexion.t = setTimeout(() => { if (m && m.ok && apps.some(x => ["va", "lenta", "mal", "espera"].includes(x.cl))) Puentes.cargar().then(revisarPuentesCaidos); else pintarConexion(); }, document.visibilityState !== "visible" ? 8000 : apps.some(x => ["va", "lenta"].includes(x.cl)) || !faltan ? 1100 : 3500);
  }
  /* los íconos no se rehacen: se les cambia lo que lleva, y así el color sube parejo */
  function ponerApps(caja, l) {
    const quedan = new Set(l.map(x => x.red)); [...caja.children].forEach(e => { if (!quedan.has(e.dataset.cx)) e.remove(); });
    l.forEach((x, i) => {
      let e = caja.querySelector(`[data-cx="${x.red}"]`);
      if (!e) { e = nodo(`<button type="button" class="cx-app" data-cx="${x.red}" style="--rc:${red(x.red).rc}"><span class="cx-g">${icoRed(x.red, false)}</span><span class="cx-c" style="clip-path:inset(100% 0 0 0)">${icoRed(x.red, false)}</span><i class="cx-n" hidden></i></button>`); caja.appendChild(e); void e.offsetWidth; }
      if (caja.children[i] !== e) caja.insertBefore(e, caja.children[i]);
      const cl = "cx-app cx-" + x.cl, t = x.que + (x.cl === "va" || x.cl === "lenta" ? ": " + Math.round(x.a * 100) + " %" : ""), n = $(".cx-n", e); if (e.className !== cl) e.className = cl; e.title = t; e.setAttribute("aria-label", t); e._que = x.que;
      $(".cx-c", e).style.clipPath = `inset(${((1 - x.a) * 100).toFixed(1)}% 0 0 0)`; n.hidden = !x.n; if (x.n) n.textContent = x.n > 999 ? "999+" : x.n;
    });
  }
  /* tocaste un ícono de la franja: ahí sí, con palabras */
  function tocarApp(r) {
    const e = $(`#conex [data-cx="${r}"]`), p = Puentes.deRed(r); if (!e) return;
    if (e.classList.contains("cx-mal") && p) return Puentes.quePaso(r);
    toast({ id: "cx", titulo: red(r).nombre, texto: e._que + ".", red: r, dura: 5000 });
  }

  /* 0.8.1 · avisos con Aló! cerrado en el celu: la APK queda conectada a tu servidor, sin pasar por Google (ServicioAvisos.java) */
  function avisosCelu() {
    const A = window.AloAndroid, s = Matrix.sesion();
    if (!A || !A.avisos) return;
    const si = !!(s && s.token && enServidor() && S.prefs.avisosCelu !== false);
    A.avisos(JSON.stringify(si ? { si, hs: s.hs, token: s.token, dispositivo: s.dispositivo || "", direcciones: (Almacen.leer("direcciones", {}) || {}).direcciones || [], oculto: !!Candado.local() } : { si: false }));
  }
  /* tocaste un aviso: abre ese chat (puede que los chats todavía estén cargando) */
  function abrirSalaPendiente() {
    const A = window.AloAndroid, sala = A && A.salaPendiente ? A.salaPendiente() : "";
    if (!sala) return;
    let n = 0;
    const probar = () => { if (S.chats["mx:" + sala]) window.aloAbrirChat("mx:" + sala); else if (n++ < 40) setTimeout(probar, 500); };
    probar();
  }
  function revisarPuentesCaidos() {
    pintarConexion();
    refrescarPuentes();
    ((Puentes.datos() || {}).puentes || []).forEach(p => (p.cuentas || []).forEach(c => {
      const e = (c.state && c.state.state_event) || c.state_event;
      if ((e === "BAD_CREDENTIALS" || e === "LOGGED_OUT") && !avisadas.has(p.id + c.id)) {
        avisadas.add(p.id + c.id);
        toast({ titulo: "Aló! · " + red(p.red).nombre, texto: red(p.red).nombre + " se desconectó. Toca para volver a conectarlo.", red: p.red, dura: 15000, alClick: () => Puentes.asistente(p.red) });
      }
    }));
  }
  function irAChats(r) { if (S.pestana !== "chats" || (r && S.filtro !== r)) irA("chats", r && chatsVis().some(ch => ch.red === r) ? r : "todo"); }
  /* el servidor dijo que la sesión ya no vale (se cerró en otro lado o se borró) */
  function sesionExpirada() { if (enServidor()) { Almacen.escribir("sesion", false); Ventanas.cerrarTodas(); cerrarInicio(); pintarLogin("La sesión se cerró en el servidor: vuelve a entrar."); } }

  function cerrarSesion() {
    Demo.detener();
    if (window.AloAndroid && window.AloAndroid.avisos) window.AloAndroid.avisos('{"si":false}');
    if (enServidor()) Matrix.salir(); else Matrix.detener();
    Ventanas.cerrarTodas();
    cerrarVisor();
    cerrarMenus();
    cerrarInicio();
    S.actual = null;
    Almacen.escribir("sesion", false);
    pintarLogin();
  }

  function montarApp() {
    const A = app();
    A.className = "app" + (S.prefs.panelNav ? "" : " sin-arbol");
    A.innerHTML = `<header class="barra">
        <button class="orbe" id="orbe" aria-label="Menú de Aló!" aria-haspopup="menu" aria-expanded="false" title="Menú de Aló!">${LOGO}</button>
        <span class="barra-titulo" id="barraTitulo">Chats</span>
        <span class="nav-orbes"><button class="orbe-nav" data-nav="-1" aria-label="Atrás" title="Atrás">${glifo("g-atras", "")}</button><button class="orbe-nav" data-nav="1" aria-label="Adelante" title="Adelante">${glifo("g-flecha", "")}</button></span>
        <div class="direccion" id="direccion" aria-label="Dónde estás"></div>
        <label class="busca-v"><span class="sr">Buscar</span><input type="search" id="buscar" placeholder="Buscar en Aló!" autocomplete="off">${glifo("g-buscar", "")}</label>
      </header>
      <div class="app-cuerpo">
        <nav class="arbol" id="arbol" aria-label="Panel de navegación"></nav>
        <section class="p-lista" aria-label="Lista"><div class="chips" id="chips"></div><div class="tipos" id="tipos" hidden></div><div class="conex" id="conex" role="status" hidden></div><div class="cargando-barra" id="cargando" hidden></div><div class="correo-barra" id="correoBarra" hidden></div><div class="info-barra" id="demoCinta" hidden></div><div class="items" id="items" role="list"></div></section>
        <section class="p-chat" id="pChat" aria-label="Conversación"></section>
      </div>
      <nav class="pestanas" id="pestanas" aria-label="Secciones"></nav>`;
    $("#orbe").addEventListener("click", e => { e.stopPropagation(); menuInicio(); });
    $$("[data-nav]", A).forEach(b => b.addEventListener("click", () => navegar(+b.dataset.nav)));
    $("#direccion").addEventListener("click", e => { const b = e.target.closest("[data-ir]"); if (b) irA(b.dataset.ir, b.dataset.f); });
    $("#buscar").addEventListener("input", e => { S.busqueda = e.target.value; pintarLista(); });
    $("#arbol").addEventListener("click", e => { if (e.target.closest("[data-carpeta]")) return clicBarraCorreo(e); const b = e.target.closest("[data-ir]"); if (b) irA(b.dataset.ir, b.dataset.f); });
    $("#chips").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (b) irA(S.pestana, b.dataset.f); });
    $("#correoBarra").addEventListener("click", clicBarraCorreo);
    $("#conex").addEventListener("click", e => { const b = e.target.closest("[data-reconectar]"); if (b) return Puentes.asistente(b.dataset.reconectar); if (e.target.closest("[data-sin-pc]")) return Motor.abrir(); const x = e.target.closest("[data-cx]"); if (x) tocarApp(x.dataset.cx); });
    $("#tipos").addEventListener("click", e => { const b = e.target.closest("[data-tipo]"); if (b) { S.tipo = b.dataset.tipo; caja0().scrollTop = 0; pintarLista(); } });
    $("#items").addEventListener("click", clicLista);
    /* al bajar aparecen los chats más viejos (de a 90) */
    document.addEventListener("scroll", e => {
      const c = $("#items"), s = e.target;
      if (!c || !s || s.nodeType !== 1 || !(s === c || s.contains(c)) || s.scrollHeight - s.scrollTop - s.clientHeight > 900) return;
      const hay = c.querySelectorAll("[data-chat]").length; if (hay >= (S.filas || FILAS) - 5) { S.filas = hay + 90; repintar(); }
    }, { capture: true, passive: true });
    $("#items").addEventListener("contextmenu", e => {
      const f = e.target.closest("[data-chat]");
      if (!f || esVistaCorreo()) return;
      e.preventDefault();
      menuChat(f.dataset.chat, e.clientX, e.clientY);
    });
    /* en el celu: mantener apretado un chat abre su menú (como en WhatsApp) */
    let apretado = null;
    $("#items").addEventListener("pointerdown", e => {
      const f = e.target.closest("[data-chat]");
      if (!f || e.pointerType === "mouse" || esVistaCorreo()) return;
      clearTimeout(apretado);
      const x = e.clientX, y = e.clientY;
      apretado = setTimeout(() => { apretado = "listo"; if (navigator.vibrate) try { navigator.vibrate(25); } catch (er) { /* sin vibrar */ } menuChat(f.dataset.chat, x, y); }, 550);
    });
    ["pointerup", "pointercancel", "pointermove"].forEach(t => $("#items").addEventListener(t, e => {
      if (t === "pointermove" && apretado && apretado !== "listo" && (Math.abs(e.movementX) + Math.abs(e.movementY) < 6)) return;
      if (apretado !== "listo") clearTimeout(apretado);
    }));
    $("#items").addEventListener("click", e => { if (apretado === "listo") { apretado = null; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    $("#items").addEventListener("dblclick", e => {
      const ch = e.target.closest("[data-chat]");
      if (ch && !esMovil()) abrirChatVentana(ch.dataset.chat);
    });
    $("#pestanas").addEventListener("click", e => { const b = e.target.closest("[data-ir]"); if (b) irA(b.dataset.ir, "todo"); });
    S.actual = null;
    aplicarTema(); pintarLista(); pintarVacio();
  }

  function alternarPanel() {
    S.prefs.panelNav = !S.prefs.panelNav; guardarPrefs();
    const A = app(); if (A) A.classList.toggle("sin-arbol", !S.prefs.panelNav);
  }
  function ponerGlobos(on) {
    S.prefs.globos = on; guardarPrefs();
    S.vistasChat.forEach(v => { const m = $(".c-msjs", v.cont); if (m) m.classList.toggle("globos-chat", on); });
  }

  /* ---------- navegación: atrás / adelante, como el Explorador ---------- */
  function irA(pestana, filtro = "todo", empujar = true) {
    S.pestana = pestana; S.filtro = filtro || "todo";
    if (empujar) {
      const a = nav.hist[nav.pos];
      if (!a || a.pestana !== S.pestana || a.filtro !== S.filtro) { nav.hist = nav.hist.slice(0, nav.pos + 1); nav.hist.push({ pestana: S.pestana, filtro: S.filtro }); nav.pos = nav.hist.length - 1; }
    }
    if (pestana === "estados" && esMovil()) cerrarChatMovil(true);
    if (pestana === "estados") traerHistoriasRedes(Date.now() - historiasRedes.cuando > 2 * 60000);
    pintarLista();
  }
  function navegar(d) {
    const p = nav.pos + d;
    if (p < 0 || p >= nav.hist.length) return;
    nav.pos = p;
    irA(nav.hist[p].pestana, nav.hist[p].filtro, false);
  }
  function pintarDireccion() {
    const d = $("#direccion");
    if (!d) return;
    const sec = S.pestana === "estados" ? "Estados" : "Chats";
    const ruta = [["Aló!", "chats", "todo"], [sec, S.pestana, "todo"]];
    if (S.filtro !== "todo") ruta.push([red(S.filtro).nombre, S.pestana, S.filtro]);
    if (S.busqueda.trim()) ruta.push(["Resultados de «" + S.busqueda.trim() + "»", S.pestana, S.filtro]);
    const ico = S.filtro !== "todo" ? icoRed(S.filtro, false) : S.pestana === "estados" ? glifo("g-estados", "") : LOGO;
    d.innerHTML = `<span class="dir-ico">${ico}</span>` + ruta.map(([t, p, f], i) => (i ? '<span class="sep">▶</span>' : "") + `<button type="button" data-ir="${p}" data-f="${f}">${esc(t)}</button>`).join("");
    const [at, ad] = $$("[data-nav]");
    if (at) at.disabled = nav.pos <= 0;
    if (ad) ad.disabled = nav.pos >= nav.hist.length - 1;
    const bt = $("#barraTitulo");
    if (bt) bt.textContent = sec + (S.filtro !== "todo" ? " · " + red(S.filtro).corto : "");
  }

  /* ---------- panel de navegación (árbol de vidrio) ---------- */
  function pintarArbol() {
    const a = $("#arbol");
    if (!a) return;
    const lista = chatsVis(), est = estadosNuevos(), n = noLeidosDe(lista);
    const cur = (p, f) => S.pestana === p && S.filtro === f;
    a.innerHTML = `<div class="a-tit">Chats</div>
      <button class="a-item" data-ir="chats" data-f="todo" aria-current="${cur("chats", "todo")}">${LOGO}<span>Todos los chats</span>${n ? `<b>${conteo(n)}</b>` : ""}</button>
      ${redesVisibles().map(r => { const k = noLeidosDe(lista, r); return `<button class="a-item" data-ir="chats" data-f="${r}" aria-current="${cur("chats", r)}">${icoRed(r, false)}<span>${esc(red(r).nombre)}</span>${k ? `<b>${conteo(k)}</b>` : ""}</button>${r === "mail" && esVistaCorreo() ? arbolCorreo() : ""}`; }).join("")}
      <div class="a-tit">Estados</div>
      <button class="a-item" data-ir="estados" data-f="todo" aria-current="${S.pestana === "estados"}">${glifo("g-estados", "")}<span>Estados de hoy</span>${est ? `<b>${est}</b>` : ""}</button>
      <div class="a-tit">Para ti</div>
      <button class="a-item" data-abre="mapa">${glifo("g-lugar", "")}<span>Mapa y cómo llegar</span></button>
      <button class="a-item" data-abre="musica">${glifo("g-musica", "")}<span>Tu música</span></button>
      <button class="a-item" data-abre="videos">${glifo("g-video", "")}<span>Videos</span></button>`;
  }
  const CARPETAS_CORREO = [["entrada", "Entrada", "g-correo-nuevo"], ["destacados", "Destacados", "g-estrella"], ["enviados", "Enviados", "g-reenviar"], ["borradores", "Borradores", "g-lapiz"], ["spam", "Correo no deseado", "g-spam"], ["papelera", "Papelera", "g-borrar"]];
  function arbolCorreo() {
    const mails = chatsVis().filter(ch => ch.red === "mail" && (!S.cuentaCorreo || ch.cuentaCorreo === S.cuentaCorreo));
    return `<div class="a-sub">${CARPETAS_CORREO.map(([k, nom, ico]) => {
      const n = k === "destacados" ? 0 : mails.filter(ch => (ch.carpeta || "entrada") === k && (k === "borradores" || ch.noLeidos > 0)).length;
      return `<button type="button" class="a-item" data-carpeta="${k}" aria-current="${S.carpetaCorreo === k}">${glifo(ico, "")}<span>${nom}</span>${n ? `<b>${conteo(n)}</b>` : ""}</button>`;
    }).join("")}</div>`;
  }
  /* fichas de redes: en pantallas angostas, en el celular y siempre en Estados */
  function pintarChips() {
    const f = $("#chips");
    if (!f) return;
    const lista = chatsVis(), redes = S.pestana === "estados" ? REDES_ESTADO.filter(r => redesVisibles().includes(r) || r === "alo") : redesVisibles();
    if (S.filtro !== "todo" && !redes.includes(S.filtro)) S.filtro = "todo";
    f.innerHTML = `<button class="chip" data-f="todo" aria-pressed="${S.filtro === "todo"}">Todo</button>` + redes.map(r => {
      const n = S.pestana === "chats" ? noLeidosDe(lista, r) : 0;
      return `<button class="chip" data-f="${r}" aria-pressed="${S.filtro === r}">${icoRed(r)}${esc(red(r).corto)}${n ? ` <b>${n}</b>` : ""}</button>`;
    }).join("");
  }
  /* pestañas de abajo (celular) */
  function pintarPestanas() {
    const p = $("#pestanas");
    if (!p) return;
    const n = totalNoLeidos(), e = estadosNuevos();
    p.innerHTML = `<button class="pestana" data-ir="chats" aria-selected="${S.pestana === "chats"}">${glifo("g-chats", "")}Chats${n ? `<span class="perla">${conteo(n)}</span>` : ""}</button>
      <button class="pestana" data-ir="estados" aria-selected="${S.pestana === "estados"}">${glifo("g-estados", "")}Estados${e ? `<span class="perla">${e}</span>` : ""}</button>
      <button class="pestana" data-abre="mapa">${glifo("g-lugar", "")}Mapa</button><button class="pestana" data-abre="musica">${glifo("g-musica", "")}Música</button><button class="pestana" data-abre="videos">${glifo("g-video", "")}Videos</button>`;
  }

  /* ---------- lista ---------- */
  let ultClic = { id: null, t: 0 };
  function clicLista(e) {
    const mc = e.target.closest("[data-menu-chat]");
    if (mc) { e.stopPropagation(); const r = mc.getBoundingClientRect(); return menuChat(mc.dataset.menuChat, r.left, r.bottom); }
    const com = e.target.closest("[data-comunidad]");
    if (com) return abrirInfoChat(com.dataset.comunidad);
    const carp = e.target.closest("[data-carpeta-chats]");
    if (carp) { S.carpeta = carp.dataset.carpetaChats || null; caja0().scrollTop = 0; return pintarLista(); }
    const star = e.target.closest("[data-estrella]");
    if (star) {
      e.stopPropagation();
      const c = S.chats[star.dataset.estrella];
      if (c) { c.destacado = !c.destacado; if (esCorreoReal(c)) correoMarcar(c, { destacado: c.destacado }); guardarDatos(); pintarLista(); if (S.actual === c.id) actualizar(c.id); }
      return;
    }
    const ch = e.target.closest("[data-chat]");
    if (ch) {
      const id = ch.dataset.chat, ahora = Date.now();
      /* doble clic hecho a mano: la lista se repinta con el primer clic y el dblclick del navegador se pierde */
      if (!esMovil() && ultClic.id === id && ahora - ultClic.t < 600) { ultClic = { id: null, t: 0 }; return abrirChatVentana(S.filtro === "todo" ? Unir.cual(id) : id); }
      ultClic = { id, t: ahora };
      return abrirChat(S.filtro === "todo" ? Unir.cual(id) : id);
    }
    const est = e.target.closest("[data-c]");
    if (est) { const ids = idsEstados(); const k = ids.indexOf(est.dataset.c); return abrirVisor(k >= 0 ? ids : [est.dataset.c], Math.max(0, k)); }
    if (e.target.closest("[data-mi]")) return abrirVisor([], 0, true);
    if (e.target.closest("[data-nuevo]")) return abrirNuevoEstado();
    if (e.target.closest("[data-nuevo-chat]")) return abrirNuevoChat();
    if (e.target.closest("[data-ocultar-conectar]")) { Almacen.escribir("ocultarConectar", true); return pintarLista(); }
    if (e.target.closest("[data-conectar-apps]")) return Puentes.abrir();
    if (e.target.closest("[data-ocultar-aqui]")) { Almacen.escribir("faltaOculta", true); return pintarLista(); }
    if (e.target.closest("[data-conectar-aqui]")) return Motor.faltan();
  }

  const esVistaCorreo = () => S.pestana === "chats" && S.filtro === "mail";
  const caja0 = () => $("#items") || document.body;

  /* ---------- el menú de un chat (clic derecho, mantener apretado o ⋯): fijar, archivar, silenciar, bloquear… ---------- */
  function menuChat(chatId, x, y) {
    const ch = S.chats[chatId];
    if (!ch) return;
    cerrarMenus();
    const real = ch.con === "matrix", dm = tipoChat(ch) === "dm", mudo = silenciado(ch);
    const it = (a, txt, extra = "") => `<button type="button" role="menuitem" data-accion="${a}"${extra}>${txt}</button>`;
    const menu = nodo(`<div class="menu menu-chat" role="menu" aria-label="Opciones del chat">
      ${ch.solicitud ? it("aceptar", "✅ Aceptar solicitud") : ""}
      ${it("fijar", ch.fijado ? "📌 Desfijar" : "📌 Fijar arriba")}
      ${it("archivar", ch.archivado ? "📤 Sacar de Archivados" : "🗃️ Archivar")}
      ${mudo ? it("silenciar", "🔔 Quitar el silencio", ' data-hasta="0"') : it("silenciar", "🔕 Silenciar 8 horas", ` data-hasta="${8 * 3600 * 1000}"`) + it("silenciar", "🔕 Silenciar 1 semana", ` data-hasta="${7 * DIA}"`) + it("silenciar", "🔕 Silenciar siempre", ' data-hasta="-1"')}
      ${(ch.noLeidos || 0) > 0 ? it("leido", "✔ Marcar como leído") : it("noleido", "● Marcar como no leído")}
      <hr>${dm && ch.red !== "mail" ? it("unir", Unir.vivos(chatId).length > 1 ? "🔗 Unir con otro más…" : "🔗 Es la misma persona que…") + (Matrix.sesion() && ch.red !== "alo" ? it("invitar", "📞 Invitar a Aló!") : "") : ""}${ch.red === "mail" || tipoChat(ch) === "comunidad" ? "" : it("personalizar", "🎨 Personalizar este chat")}${it("info", dm ? "ℹ️ Info del contacto" : tipoChat(ch) === "grupo" ? "ℹ️ Info del grupo" : "ℹ️ Info")}
      ${dm && (real || ch.con === "demo") ? it("bloquear", ch.bloqueado ? "✅ Desbloquear" : "⛔ Bloquear") : ""}
      ${it("eliminar", dm ? "🗑 Eliminar chat" : "🚪 Salir y eliminar")}</div>`);
    docActivo().body.appendChild(menu);
    const w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = Math.max(6, Math.min(docActivo().defaultView.innerWidth - w - 6, x)) + "px";
    menu.style.top = Math.max(6, Math.min(docActivo().defaultView.innerHeight - h - 6, y)) + "px";
    const p = $("button", menu); if (p && !esMovil()) p.focus();
    menu.addEventListener("click", ev => {
      const b = ev.target.closest("[data-accion]");
      if (!b) return;
      cerrarMenus();
      accionChat(chatId, b.dataset.accion, b.dataset.hasta != null ? Number(b.dataset.hasta) : null);
    });
  }
  async function accionChat(chatId, a, arg) {
    const ch = S.chats[chatId];
    if (!ch) return;
    const real = ch.con === "matrix", c = S.contactos[ch.contacto] || {};
    try {
      if (a === "fijar") {
        if (real) await Matrix.fijar(ch, !ch.fijado); else { ch.fijado = !ch.fijado; if (ch.fijado) ch.archivado = false; }
      } else if (a === "archivar") {
        const on = !ch.archivado;
        if (real) await Matrix.archivar(ch, on); else { ch.archivado = on; if (on) ch.fijado = false; }
        if (on && S.actual === chatId && !esMovil()) { S.actual = null; pintarVacio(); }
        toast({ titulo: on ? "Chat archivado" : "Chat fuera del archivo", texto: on ? c.nombre + " quedó en Archivados." : c.nombre + " volvió a tus chats.", dura: 3000 });
      } else if (a === "silenciar") {
        const hasta = arg === -1 ? -1 : arg ? Date.now() + arg : 0;
        if (real) await Matrix.silenciar(ch, hasta);
        if (hasta) S.silenciados[ch.id] = true; else delete S.silenciados[ch.id];
        if (real && !hasta) delete S.silenciados[ch.id];
      } else if (a === "leido") marcarLeido(ch);
      else if (a === "noleido") { ch.noLeidos = Math.max(1, ch.noLeidos || 0); ch.marcado = true; if (real) Matrix.marcarNoLeido(ch, true); }
      else if (a === "info") return abrirInfoChat(chatId);
      else if (a === "personalizar") return personalizarChat(chatId);
      else if (a === "unir") return Unir.elegir(chatId);
      else if (a === "invitar") return Invitar.abrir(chatId);
      else if (a === "aceptar") { await Matrix.aceptarSolicitud(ch); toast({ titulo: "Solicitud aceptada", texto: c.nombre + " ahora está en tus chats.", dura: 3000 }); }
      else if (a === "bloquear") {
        const on = !ch.bloqueado;
        if (on && !confirm("¿Bloquear a " + c.nombre + "?" + (real && ch.red !== "alo" ? " Se bloquea también en " + red(ch.red).nombre + "." : "") + " No te podrá escribir.")) return;
        if (real) await Matrix.bloquear(ch, on);
        ch.bloqueado = on;
      } else if (a === "eliminar") {
        const dm = tipoChat(ch) === "dm";
        if (!confirm(dm ? "¿Eliminar el chat con " + c.nombre + "?" + (real && ch.red !== "alo" ? " También se borra en " + red(ch.red).nombre + " (como en WhatsApp Web). Si te vuelve a escribir, el chat vuelve." : "") : "¿Salir de «" + c.nombre + "» y eliminarlo de tu lista?")) return;
        if (real) await Matrix.eliminarChat(ch); else quitarChat(chatId);
      }
    } catch (e) { anotarError("chat " + a + ": " + ((e && e.message) || e)); toast({ titulo: "No se pudo", texto: (e && e.message) || "Revisa la conexión con el servidor." }); }
    guardarDatos();
    pintarLista();
    vistasDe(chatId).forEach(pintarCabecera);
  }
  /* ---------- el fondo y el color de cada chat (js/personalizar.js): con servidor te siguen a todos tus equipos ---------- */
  const urlFondo = a => (a.foto === "local" ? Almacen.leer("fondoFoto:" + (a.de || "todos"), "") : /^mxc:/.test(a.foto || "") ? Matrix.bajarMedio(a.foto) : "");
  const aspectoDe = ch => (ch.aspecto && ch.aspecto.ninguno ? null : Personalizar.limpio(ch.aspecto) ? ch.aspecto : S.prefs.aspecto || null);
  function pintarAspecto(v) {
    const ch = S.chats[v.chatId];
    if (ch && !v.correo) { const a = aspectoDe(ch); Personalizar.aplicar(v.cont, a, () => urlFondo(a)); }
  }
  function personalizarChat(chatId) {
    const ch = S.chats[chatId], c = S.contactos[ch.contacto] || { nombre: "Chat" }, real = ch.con === "matrix" && !!Matrix.sesion();
    let nueva = null; /* sin servidor: la foto recién elegida, hasta que guardes */
    Personalizar.abrir({
      nombre: c.nombre, aspecto: aspectoDe(ch), urlFoto: a => (a.foto === "local" && nueva ? nueva : urlFondo(Object.assign({}, aspectoDe(ch), a))),
      subirFoto: async f => {
        const chica = await achicarFoto(f, 1600);
        if (!real) { nueva = chica; return "local"; }
        return Matrix.subir(new File([await (await fetch(chica)).blob()], "fondo.jpg", { type: "image/jpeg" }));
      },
      alGuardar: async (a, todos) => {
        if (a && a.foto === "local") {
          const de = todos ? "todos" : chatId, foto = nueva || urlFondo(aspectoDe(ch) || {});
          if (!Almacen.escribir("fondoFoto:" + de, foto)) throw new Error("no queda espacio en este equipo para esa foto (prueba con una más chica).");
          a.de = de;
        }
        if (todos) { S.prefs.aspecto = a; guardarPrefs(); }
        /* «El de Aló!» en un chat cuando hay otro puesto para todos: se anota que ese chat va sin nada */
        const propio = todos ? null : a || (S.prefs.aspecto ? { ninguno: true } : null);
        if (real) await Matrix.ponerAspecto(ch, propio);
        ch.aspecto = propio; guardarDatos();
        S.vistasChat.forEach(pintarAspecto);
        toast({ titulo: "Personalizar", texto: todos ? "Listo: todos tus chats se ven así (los que tienen el suyo propio lo conservan)." : "Listo: el chat con " + c.nombre + " quedó a tu pinta.", dura: 3500 });
      }
    });
  }
  function asuntoCorreo(ch) {
    const m = (ch && ch.mensajes && ch.mensajes[0]) || {};
    if (m.asunto) return m.asunto;
    const match = String(m.texto || "").match(/^Asunto:\s*(.+)/i);
    return match ? match[1].trim() : "(Sin asunto)";
  }
  function cuerpoCorreo(texto) {
    return String(texto || "").replace(/^Asunto:[^\n]*\n*/i, "").trim();
  }
  /* el texto va con white-space:pre-wrap: los saltos son "\n" (antes además iba un <br> y cada línea en blanco salía doble) */
  function formatoCorreoHtml(texto) {
    let sal = "", cita = [];
    const cerrar = () => { if (cita.length) { sal = sal.replace(/\n$/, "") + `<blockquote class="hm-cita">${cita.join("\n")}</blockquote>`; cita = []; } };
    cuerpoCorreo(texto).split("\n").forEach(lin => {
      if (/^>/.test(lin)) return cita.push(textoAHtml(lin.replace(/^[>\s]+/, ""), false));
      cerrar();
      sal += textoAHtml(lin, false).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|\s)_([^_]+)_(?=\s|[.,!?;:]|$)/g, "$1<em>$2</em>") + "\n";
    });
    cerrar();
    return sal.replace(/\n+$/, "");
  }
  /* 0.7.6 · el correo con su diseño: HTML ya limpio por el servidor, en un marco sin scripts y sin permiso de salir a internet.
     Las imágenes de afuera se piden solo si tocas «Mostrar imágenes» (muchas avisan a quien lo mandó que lo abriste). */
  async function traerHtmlCorreo(ch) {
    if (!CORREO.html.has(ch.id)) {
      if (CORREO.html.size > 40) CORREO.html.delete(CORREO.html.keys().next().value);
      CORREO.html.set(ch.id, Matrix.alo("GET", "/_alo/correo/html?" + new URLSearchParams({ cuenta: ch.cuentaCorreo, carpeta: ch.carpeta, uid: ch.uid })).catch(() => { CORREO.html.delete(ch.id); return null; }));
    }
    return CORREO.html.get(ch.id);
  }
  function documentoCorreo(html, imagenes) {
    if (imagenes) html = html.replace(/ data-alo-(src|background)="/g, ' $1="'); /* el servidor las deja apagadas */
    return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:${imagenes ? " https: http:" : ""}"><meta name="referrer" content="no-referrer">` +
      `<style>html,body{margin:0;background:#fff;color:#16202a;font:13px/1.5 Tahoma,Geneva,sans-serif;overflow-wrap:anywhere}body{padding:14px 16px;overflow:hidden}img{max-width:100%}a{color:#1a5fb4}</style></head><body>${html}</body></html>`;
  }
  async function vestirCorreo(cont, ch) {
    const d = await traerHtmlCorreo(ch), caja = $(".hm-cuerpo", cont);
    if (!d || !d.html || !caja || !caja.isConnected) return;
    const f = document.createElement("iframe"), txt = $(".hm-msg", caja);
    f.className = "hm-marco"; f.title = "El correo con su diseño"; f.setAttribute("sandbox", "allow-same-origin"); /* sin allow-scripts: adentro no corre nada */
    f.onload = () => {
      const doc = f.contentDocument;
      if (!doc || !doc.body) return;
      const medir = () => {
        doc.body.style.zoom = 1;
        const w = doc.documentElement.scrollWidth, z = w > f.clientWidth + 2 ? Math.max(.4, f.clientWidth / w) : 1; /* los que son más anchos que el celu se achican */
        if (z < 1) doc.body.style.zoom = z;
        f.style.height = Math.ceil(doc.body.getBoundingClientRect().height * (doc.body.currentCSSZoom ? 1 : z)) + 2 + "px";
      };
      medir();
      $$("img", doc).forEach(i => { if (!i.complete) i.addEventListener("load", medir, { once: true }); });
      doc.addEventListener("click", e => { const a = e.target.closest("a[href]"); if (a) { e.preventDefault(); if (/^(https?|mailto):/i.test(a.href)) abrirFuera(a.href); } });
    };
    f.srcdoc = documentoCorreo(d.html, false);
    const barra = nodo(`<div class="hm-barra-marco">${d.remotas ? `<span class="hm-bloq">${glifo("g-info", "")} Se bloque${d.remotas === 1 ? "ó 1 imagen" : "aron " + d.remotas + " imágenes"} de internet, para que quien lo mandó no sepa que lo abriste.</span><button type="button" class="btn" data-m="img">Mostrar imágenes</button>` : ""}<button type="button" class="btn" data-m="txt" aria-pressed="false">Solo texto</button></div>`);
    barra.addEventListener("click", e => {
      const b = e.target.closest("[data-m]");
      if (!b) return;
      if (b.dataset.m === "img") { f.srcdoc = documentoCorreo(d.html, true); const s = $(".hm-bloq", barra); if (s) s.remove(); b.remove(); return; }
      const solo = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", solo); f.hidden = solo; txt.hidden = !solo;
    });
    txt.hidden = true;
    txt.before(barra, f);
  }
  /* imprimir solo el correo (antes salía la app entera en el papel) */
  function imprimirCorreo(ch, cab) {
    Promise.resolve(esCorreoReal(ch) ? traerHtmlCorreo(ch) : null).then(d => {
      const f = document.createElement("iframe");
      f.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
      f.setAttribute("sandbox", "allow-same-origin allow-modals");
      f.srcdoc = documentoCorreo(`<div style="border-bottom:1px solid #999;margin-bottom:12px;padding-bottom:8px">${cab}</div>` + (d && d.html ? d.html : ch.mensajes.map(m => `<div style="white-space:pre-wrap">${formatoCorreoHtml(m.texto)}</div>`).join("<hr>")), false);
      f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { toast({ titulo: "Aló! Mail", texto: "Este equipo no deja imprimir desde Aló!." }); } setTimeout(() => f.remove(), 60000); };
      docActivo().body.appendChild(f);
    });
  }
  /* ================= CORREO DE VERDAD (tus cuentas, por tu servidor: IMAP y SMTP) ================= */
  const CORREO = { cuentas: [], cargado: false, msApp: "", html: new Map() };
  const esCorreoReal = ch => ch && ch.con === "correo";
  async function cargarCorreo() {
    if (!Matrix.sesion()) return;
    let d;
    try { d = await Matrix.alo("GET", "/_alo/correo"); } catch (e) { return; }
    CORREO.cuentas = d.cuentas || []; CORREO.cargado = true; CORREO.msApp = d.microsoft_app || "";
    const vivos = new Set();
    (d.mensajes || []).forEach(m => {
      const id = "co:" + m.cuenta + ":" + m.carpeta + ":" + m.uid, enviado = m.carpeta === "enviados";
      const otro = enviado ? (m.para || [])[0] || { correo: "?" } : m.de || { correo: "?" };
      const cid = "co:" + String(otro.correo).toLowerCase();
      vivos.add(id);
      if (!S.contactos[cid]) S.contactos[cid] = { id: cid, persona: "p-" + cid, red: "mail", con: "correo", nombre: otro.nombre || otro.correo, usuario: otro.correo, estado: "desconectado", mensaje: otro.correo, emoji: "✉️", fondo: "f1", historias: [] };
      const ch = S.chats[id] || (S.chats[id] = { id, contacto: cid, red: "mail", con: "correo", mensajes: [] });
      Object.assign(ch, { carpeta: m.carpeta, cuentaCorreo: m.cuenta, uid: m.uid, messageId: m.message_id || "", destacado: !!m.destacado, noLeidos: m.leido || enviado ? 0 : 1,
        para: (m.para || []).map(x => x.correo), cc: (m.cc || []).map(x => x.correo).join(", ") || undefined });
      ch.mensajes = [{ id, de: enviado ? "yo" : cid, t: m.fecha || Date.now(), asunto: m.asunto || "(Sin asunto)", texto: m.texto || "",
        adjuntos: (m.adjuntos || []).map((a, n) => ({ nombre: a.nombre, n, peso: a.tam > 1048576 ? (a.tam / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round((a.tam || 0) / 1024)) + " KB" })) }];
    });
    Object.keys(S.chats).forEach(id => { if (S.chats[id].con === "correo" && !vivos.has(id)) delete S.chats[id]; });
    pintarLista();
    if (S.actual && S.chats[S.actual] && S.chats[S.actual].con === "correo") vistasDe(S.actual).forEach(v => v.correo && montarCorreo(v.cont, S.actual, v.enVentana));
    pintarCuentasCorreo();
  }
  async function correoMarcar(ch, cambio) {
    try { await Matrix.alo("POST", "/_alo/correo/marcar", Object.assign({ cuenta: ch.cuentaCorreo, carpeta: ch.carpeta, uid: ch.uid }, cambio)); }
    catch (e) { anotarError("correo: " + e.message); toast({ titulo: "Aló! Mail", texto: "No se pudo: " + e.message }); }
  }
  /* traer un adjunto de verdad (con tu sesión): para guardarlo o para reenviarlo */
  async function traerAdjuntoCorreo(ch, a) {
    const s = Matrix.sesion();
    const r = await fetch(s.hs + "/_alo/correo/adjunto?" + new URLSearchParams({ cuenta: ch.cuentaCorreo, carpeta: ch.carpeta, uid: ch.uid, n: a.n }), { headers: { Authorization: "Bearer " + s.token } });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "error " + r.status);
    return r.blob();
  }
  async function bajarAdjuntoCorreo(ch, a) {
    toast({ titulo: "Aló! Mail", texto: "Bajando " + a.nombre + "…", dura: 2500 });
    try {
      const u = URL.createObjectURL(await traerAdjuntoCorreo(ch, a)), l = document.createElement("a");
      l.href = u; l.download = a.nombre; docActivo().body.appendChild(l); l.click(); l.remove();
      setTimeout(() => URL.revokeObjectURL(u), 60000);
    } catch (e) { toast({ titulo: "No se pudo bajar el adjunto", texto: e.message }); }
  }
  const leerBase64 = f => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = mal; r.readAsDataURL(f); });

  /* «Cuentas de correo»: agregar (Gmail, la U, Outlook…), ver cómo van y quitar */
  function abrirCuentasCorreo() {
    Ventanas.abrir({ id: "cuentas-correo", titulo: "Cuentas de correo", icono: icoRed("mail", false), ancho: 520, alto: 600, contenido: () => pintarCuentasCorreo() });
  }
  function pintarCuentasCorreo() {
    const v = $('.ventana[data-id="cuentas-correo"] .v-cuerpo');
    if (!v) return;
    const abierto = v.querySelector("#ccCorreo") && docDe(v).activeElement && v.contains(docDe(v).activeElement);
    if (abierto) return; // no se le borra lo que está escribiendo
    const fila = k => {
      const e = k.estado || {};
      const est = e.espera ? `<div class="cc-ms">Entra a <a href="${esc(e.espera.url)}" target="_blank" rel="noopener">${esc(e.espera.url.replace(/^https?:\/\//, ""))}</a> y escribe este código:<b>${esc(e.espera.codigo)}</b></div>`
        : e.error ? `<small class="cc-mal">⚠ ${esc(e.error)}</small>` : e.revisando ? "<small>Revisando…</small>" : e.ultima && !/^0001/.test(e.ultima) ? `<small>Al día · revisada a las ${esc(new Date(e.ultima).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }))}</small>` : "<small>Esperando la primera revisión…</small>";
      return `<div class="cc-fila"><span class="cc-ico">${k.proveedor === "gmail" ? "G" : k.proveedor === "microsoft" ? "O" : "@"}</span><div class="cc-txt"><b>${esc(k.correo)}</b>${est}</div><button type="button" class="btn" data-cc-quitar="${esc(k.id)}">Quitar</button></div>`;
    };
    v.innerHTML = `<div class="v-scroll cuentas-correo">
      ${CORREO.cuentas.length ? `<h3 class="sec">Tus cuentas</h3>${CORREO.cuentas.map(fila).join("")}` : '<p class="nota">Junta todos tus correos aquí: Gmail, el de la U, Outlook… los que quieras. Aló! los revisa cada 3 minutos desde tu servidor.</p>'}
      <h3 class="sec">Agregar una cuenta</h3>
      <form class="cc-form" id="ccForm" novalidate>
        <label class="campo">Correo<input type="email" id="ccCorreo" placeholder="tu@gmail.com" autocomplete="email" autocapitalize="none" spellcheck="false" required></label>
        <div class="cc-ayuda" id="ccAyuda"></div>
        <label class="campo" id="ccClaveCampo">Contraseña de aplicación<input type="password" id="ccClave" placeholder="xxxx xxxx xxxx xxxx" autocomplete="off"></label>
        <label class="campo" id="ccMsCampo" hidden>ID de la app de Microsoft<input type="text" id="ccMs" placeholder="00000000-0000-0000-0000-000000000000" value="${esc(Almacen.leer("msApp", "") || CORREO.msApp)}" autocomplete="off" spellcheck="false"></label>
        <label class="campo">Tu nombre (como lo ven los demás)<input type="text" id="ccNombre" placeholder="${esc(yo().nombre || "")}" value="${esc(yo().nombre || "")}"></label>
        <details><summary>Ajustes avanzados (si tu correo no es de los conocidos)</summary>
          <label class="campo">Servidor IMAP (entrada)<input type="text" id="ccImap" placeholder="imap.tudominio.cl:993"></label>
          <label class="campo">Servidor SMTP (salida)<input type="text" id="ccSmtp" placeholder="smtp.tudominio.cl:465"></label>
          <label class="campo">Usuario (si no es el correo)<input type="text" id="ccLogin" autocomplete="off"></label></details>
        <div class="pt-acciones"><button type="submit" class="btn-aero" id="ccAgregar">Agregar cuenta</button></div>
        <p class="nota" id="ccRes"></p>
      </form></div>`;
    const correo = $("#ccCorreo", v), ayuda = $("#ccAyuda", v);
    const tipo = () => { const d = (correo.value.split("@")[1] || "").toLowerCase(); return /^(gmail|googlemail)\./.test(d) ? "gmail" : /^(outlook|hotmail|live|msn)\./.test(d) ? "microsoft" : /^(yahoo|ymail)\./.test(d) ? "yahoo" : /^(icloud|me|mac)\.com$/.test(d) ? "icloud" : d ? "otro" : ""; };
    const mostrar = () => {
      const t = tipo(), ms = t === "microsoft" || (t === "otro" && $("#ccMsCampo", v).dataset.forzado === "1");
      $("#ccClaveCampo", v).hidden = ms; $("#ccMsCampo", v).hidden = !ms;
      ayuda.innerHTML = t === "gmail" ? 'Gmail pide una <b>contraseña de aplicación</b> (no tu clave normal): activa la verificación en 2 pasos y créala en <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener">myaccount.google.com/apppasswords</a> (ponle de nombre «Aló!»). Son 16 letras.'
        : t === "yahoo" ? 'Yahoo pide una <b>contraseña de aplicación</b>: Seguridad de la cuenta ▸ Generar contraseña de app.'
        : t === "icloud" ? 'iCloud pide una <b>contraseña específica de app</b>: <a href="https://account.apple.com" target="_blank" rel="noopener">account.apple.com</a> ▸ Inicio de sesión y seguridad.'
        : ms ? 'Outlook, Hotmail y Microsoft 365 (el de la U) ya no dejan entrar con contraseña: se entra con <b>Microsoft</b> (te da un código para <i>microsoft.com/devicelogin</i>). Hace falta el ID de una app registrada en Azure (gratis, una sola vez): ver <b>LEEME.md ▸ Correo</b>. Si tu U es Outlook, puede que su administrador tenga que aprobarla.'
        : t === "otro" ? 'Correo de la U u otro: prueba con tu contraseña (o la de aplicación). Si tu correo de la U es de Google o de Microsoft, Aló! lo nota solo. <button type="button" class="lg-modo cc-forzar">Mi correo es de Microsoft</button>' : "";
      const f = $(".cc-forzar", ayuda); if (f) f.onclick = () => { $("#ccMsCampo", v).dataset.forzado = "1"; mostrar(); };
    };
    correo.addEventListener("input", mostrar);
    v.addEventListener("click", async e => {
      const q = e.target.closest("[data-cc-quitar]");
      if (!q || !confirm("¿Quitar esta cuenta de Aló!? (Tu correo no se borra: solo deja de verse aquí.)")) return;
      try { await Matrix.alo("DELETE", "/_alo/correo/cuentas/" + encodeURIComponent(q.dataset.ccQuitar)); } catch (er) { toast({ titulo: "No se pudo", texto: er.message }); }
      cargarCorreo();
    });
    $("#ccForm", v).addEventListener("submit", async e => {
      e.preventDefault();
      const res = $("#ccRes", v), boton = $("#ccAgregar", v), ms = !$("#ccMsCampo", v).hidden;
      if (!/@/.test(correo.value)) return correo.focus();
      if (!ms && !$("#ccClave", v).value) return $("#ccClave", v).focus();
      if (ms && !$("#ccMs", v).value.trim()) return $("#ccMs", v).focus();
      if (ms) Almacen.escribir("msApp", $("#ccMs", v).value.trim());
      boton.disabled = true; res.textContent = ms ? "Pidiéndole el código a Microsoft…" : "Probando la cuenta…";
      try {
        await Matrix.alo("POST", "/_alo/correo/cuentas", { correo: correo.value.trim(), clave: ms ? "" : $("#ccClave", v).value, nombre: $("#ccNombre", v).value.trim(),
          imap: $("#ccImap", v).value.trim(), smtp: $("#ccSmtp", v).value.trim(), login: $("#ccLogin", v).value.trim(), microsoft_app: ms ? $("#ccMs", v).value.trim() : "" });
        res.textContent = ms ? "Listo: sigue las instrucciones de arriba." : "¡Lista! Trayendo tus correos…";
        correo.value = ""; docDe(correo).activeElement && docDe(correo).activeElement.blur();
        await cargarCorreo(); pintarCuentasCorreo();
        setTimeout(cargarCorreo, 6000);
      } catch (er) { res.textContent = "No se pudo: " + er.message; boton.disabled = false; }
    });
  }

  function clicBarraCorreo(e) {
    if (e.target.closest("[data-correo='nuevo']")) return abrirNuevoCorreo();
    if (e.target.closest("[data-correo='cuentas']")) return abrirCuentasCorreo();
    if (e.target.closest("[data-correo='revisar']")) { Matrix.alo("POST", "/_alo/correo/revisar", {}).then(() => setTimeout(cargarCorreo, 4000)).catch(() => {}); return toast({ titulo: "Aló! Mail", texto: "Revisando tus correos…", dura: 2500 }); }
    const cu = e.target.closest("[data-ccuenta]");
    if (cu) { S.cuentaCorreo = cu.dataset.ccuenta || null; S.actual = null; pintarVacio(); return pintarLista(); }
    const fc = e.target.closest("[data-fcorreo]");
    if (fc) { S.filtroCorreo = fc.dataset.fcorreo; return pintarLista(); }
    const c = e.target.closest("[data-carpeta]");
    if (c) { S.carpetaCorreo = c.dataset.carpeta; S.actual = null; pintarVacio(); pintarLista(); }
  }
  function pintarBarraCorreo() {
    const b = $("#correoBarra");
    if (!b) return;
    const on = esVistaCorreo();
    b.hidden = !on;
    if (!on) return;
    const mails = chatsVis().filter(ch => ch.red === "mail");
    const cnt = k => k === "destacados"
      ? mails.filter(ch => ch.destacado && ch.carpeta !== "papelera" && ch.carpeta !== "spam").length
      : mails.filter(ch => (ch.carpeta || "entrada") === k).length;
    const carpeta = (k, nom, ico = "g-carpeta") => `<button type="button" class="c-carpeta" data-carpeta="${k}" aria-pressed="${S.carpetaCorreo === k}">${glifo(ico, "")}<span>${nom}</span><b>${cnt(k)}</b></button>`;
    const filt = (k, nom) => `<button type="button" class="c-fbtn" data-fcorreo="${k}" aria-pressed="${S.filtroCorreo === k}">${nom}</button>`;
    const cuentas = CORREO.cuentas, cuentaChip = (id, nom) => `<button type="button" class="c-fbtn" data-ccuenta="${esc(id)}" aria-pressed="${(S.cuentaCorreo || "") === id}">${esc(nom)}</button>`;
    b.innerHTML = `<div class="correo-bar-top"><button type="button" class="btn-aero" data-correo="nuevo">${glifo("g-correo-nuevo", "")} Nuevo correo</button>${Matrix.sesion() ? `<button type="button" class="btn" data-correo="cuentas" title="Agregar o quitar cuentas de correo">Cuentas${cuentas.length ? " (" + cuentas.length + ")" : ""}</button>${cuentas.length ? '<button type="button" class="btn" data-correo="revisar" title="Revisar ahora">↻</button>' : ""}` : ""}${Matrix.sesion() ? "" : '<span class="correo-marca">Aló! Mail</span>'}</div>
      ${cuentas.length > 1 ? `<div class="correo-filtros correo-cuentas"><span>Cuenta:</span>${cuentaChip("", "Todas")}${cuentas.map(k => cuentaChip(k.id, k.correo)).join("")}</div>` : ""}
      <div class="correo-carpetas">${carpeta("entrada", "Entrada")}${carpeta("destacados", "Destacados", "g-estrella")}${carpeta("enviados", "Enviados")}${carpeta("borradores", "Borradores")}${carpeta("spam", "Spam", "g-spam")}${carpeta("papelera", "Papelera", "g-borrar")}</div>
      <div class="correo-filtros"><span>Ver:</span>${filt("todos", "Todos")}${filt("noleidos", "No leídos")}${filt("adjuntos", "Con adjuntos")}</div>`;
  }

  function chatsVisibles() {
    const q = norm(S.busqueda.trim());
    return chatsVis().filter(ch => {
      if (esVistaCorreo()) {
        if (ch.red !== "mail") return false;
        if (S.cuentaCorreo && ch.cuentaCorreo !== S.cuentaCorreo) return false;
        const carp = ch.carpeta || "entrada";
        if (S.carpetaCorreo === "destacados") { if (!ch.destacado || carp === "papelera" || carp === "spam") return false; }
        else if (carp !== S.carpetaCorreo) return false;
        if (S.filtroCorreo === "noleidos" && !(ch.noLeidos > 0)) return false;
        if (S.filtroCorreo === "adjuntos" && !ch.mensajes.some(m => m.adjuntos && m.adjuntos.length)) return false;
      } else {
        if (ch.red === "mail" && ch.carpeta && ch.carpeta !== "entrada") return false;
        if (S.filtro !== "todo" && ch.red !== S.filtro) return false;
        if (S.filtro === "todo" && !q && Unir.escondido(ch.id)) return false; /* unida con otra app: sale una sola fila */
        /* al buscar se busca en todo (también en lo archivado); si no, cada chat vive en su carpeta */
        if (!q) {
          /* las comunidades son su propia vista: se ven aunque sus grupos estén archivados (como en WhatsApp) */
          if (S.tipo === "comunidades" && !S.carpeta) return !!ch.comunidad && !ch.solicitud;
          const carpeta = ch.archivado ? "archivados" : ch.solicitud ? "solicitudes" : null;
          if (carpeta !== S.carpeta) return false;
          if (!S.carpeta && !pasaTipo(ch)) return false;
        }
      }
      if (!q) return true;
      const c = S.contactos[ch.contacto] || {};
      return norm(c.nombre).includes(q) || norm(c.usuario).includes(q) || norm(asuntoCorreo(ch)).includes(q) || ch.mensajes.some(m => norm(m.texto).includes(q));
    }).sort((a, b) => (!!b.fijado - !!a.fijado) || (horaChat(b) - horaChat(a)));
  }
  const horaChat = ch => { const u = S.filtro === "todo" && Unir.ultimoDe(ch.id); return u ? u[1].t : (ultimo(ch) || {}).t || ch.creado || 0; };
  /* Todos · No leídos · Contactos · Grupos · Comunidades (como los filtros de arriba de WhatsApp) */
  function pasaTipo(ch) {
    switch (S.tipo) {
      case "noleidos": return Unir.sinLeer(ch.id) > 0;
      case "contactos": return tipoChat(ch) === "dm";
      case "grupos": return tipoChat(ch) === "grupo";
      case "comunidades": return !!ch.comunidad;
      default: return true;
    }
  }
  /* lo que hay en cada carpeta (para las filas de arriba) */
  function carpetas() {
    const l = chatsVis().filter(ch => ch.red !== "mail" && (S.filtro === "todo" || ch.red === S.filtro));
    const arch = l.filter(ch => ch.archivado), sol = l.filter(ch => !ch.archivado && ch.solicitud);
    return { arch, sol, archNuevos: arch.filter(ch => (ch.noLeidos || 0) > 0).length, solNuevas: sol.filter(ch => (ch.noLeidos || 0) > 0).length };
  }
  function pintarTipos() {
    const t = $("#tipos");
    if (!t) return;
    const on = S.pestana === "chats" && !esVistaCorreo() && !S.carpeta && !S.busqueda.trim();
    t.hidden = !on;
    if (!on) return;
    const enRed = ch => S.filtro === "todo" || ch.red === S.filtro;
    const hayCom = Object.values(S.chats).some(ch => enRed(ch) && (ch.comunidad || ch.tipo === "comunidad"));
    if (S.tipo === "comunidades" && !hayCom) S.tipo = "todos";
    const b = (k, nom) => `<button type="button" class="chip tipo" data-tipo="${k}" aria-pressed="${S.tipo === k}">${nom}</button>`;
    ponerHtml(t, b("todos", "Todos") + b("noleidos", "No leídos") + b("contactos", "Contactos") + b("grupos", "Grupos") + (hayCom ? b("comunidades", "Comunidades") : ""));
  }
  /* "Trayendo tus chats…": mientras el puente trae el historial (la primera vez que conectas una app) */
  function pintarCargando() {
    const c = $("#cargando");
    if (!c) return;
    const x = S.cargando, ver = !!x && S.pestana === "chats";
    if (!ver) {
      /* se va con un fundido, no de golpe */
      if (c.hidden || c.classList.contains("saliendo")) return;
      c.classList.add("saliendo");
      pintarCargando.t = setTimeout(() => { c.hidden = true; c.classList.remove("saliendo"); }, 420);
      return;
    }
    clearTimeout(pintarCargando.t);
    c.classList.remove("saliendo");
    const pr = progresoChats();
    if (!c.hidden && $(".vista-progreso", c)) { actualizarProgreso(c, pr); actualizarProgreso($("#pChat .c-carga-grande"), pr); return; } // ya está: solo los números (la barra no se reinicia)
    c.hidden = false;
    ponerHtml(c, `<span class="vista-progreso det"><i style="width:${pr.pct}%"></i></span><span class="cg-txt">Cargando tus mensajes… <b class="cg-n">${pr.listos}</b> de <b class="cg-t">${pr.total}</b> chats</span>`);
    c.title = "Esto puede tardar unos minutos: cada app manda su historial de a poco. Puedes usar Aló! mientras tanto.";
    if (!S.actual && !S.cargaOculta && pr.total - pr.listos > 5) pintarVacio();
  }
  /* cuántos chats ya tienen sus mensajes (los de las apps conectadas) */
  const llegada = { vistos: null, ultimo: "", marcas: [] };
  function progresoChats() {
    const l = chatsVis().filter(ch => ch.con === "matrix" && ch.red !== "alo" && ch.red !== "mail" && tipoChat(ch) !== "comunidad" && (!S.cargando || S.cargando.redes.has(ch.red)));
    const con = l.filter(ch => ch.mensajes.length), listos = con.length, redes = {};
    l.forEach(ch => { const x = redes[ch.red] || (redes[ch.red] = { red: ch.red, total: 0, listos: 0 }); x.total++; if (ch.mensajes.length) x.listos++; });
    /* el último que llegó, y a qué ritmo van (para decir cuánto falta con datos, no al ojo) */
    const antes = llegada.vistos; llegada.vistos = new Set(con.map(ch => ch.id));
    if (antes) con.forEach(ch => { if (!antes.has(ch.id)) llegada.ultimo = (S.contactos[ch.contacto] || {}).nombre || llegada.ultimo; });
    const ahora = Date.now(), m = llegada.marcas;
    if (!m.length || m[m.length - 1].n !== listos) m.push({ t: ahora, n: listos });
    while (m.length > 2 && ahora - m[0].t > 90000) m.shift();
    const n = m.length > 1 ? m[m.length - 1].n - m[0].n : 0, seg = m.length > 1 ? (ahora - m[0].t) / 1000 : 0, min = n > 2 && seg > 5 ? (l.length - listos) / (n / seg) / 60 : 0;
    const falta = listos >= l.length ? "listo" : !min ? "calculando cuánto falta…" : min < 1 ? "queda menos de un minuto" : min < 60 ? "quedan unos " + Math.ceil(min) + " min" : "queda más de una hora";
    return { total: l.length, listos, pct: l.length ? Math.max(4, Math.round(listos * 100 / l.length)) : 4, redes: Object.values(redes).sort((a, b) => b.total - a.total), ultimo: llegada.ultimo, falta };
  }
  function actualizarProgreso(c, pr) {
    if (!c) return;
    const i = $(".vista-progreso.det i", c), pon = (s, v) => { const x = $(s, c); if (x && x.textContent !== String(v)) x.textContent = v; };
    if (i) i.style.width = pr.pct + "%";
    pon(".cg-n", pr.listos); pon(".cg-t", pr.total); pon(".cg-falta", pr.falta);
    if (pr.ultimo && $(".cg-ultimo", c)) { const u = $(".cg-ultimo", c); if (u._de !== pr.ultimo) { u._de = pr.ultimo; u.innerHTML = "Recién llegó: <b>" + esc(pr.ultimo) + "</b>"; } }
    pr.redes.forEach(x => { const f = $(`.cg-red[data-red="${x.red}"]`, c); if (f) { $(".cg-b i", f).style.transform = "scaleX(" + x.listos / x.total + ")"; $("small", f).textContent = x.listos + " de " + x.total; } });
  }
  const cargaActiva = () => !!S.cargando || (typeof Matrix !== "undefined" && !!Matrix.sesion() && !Matrix.listo());
  /* 0.9.12.4 · la PRIMERA vez que una app trae su historial se ve cuánto lleva, sin parpadear: parte cuando empiezan a llegar chats nuevos y termina a los 25 s sin novedades. Después, nunca más:
     antes esa ventana volvía con cualquier montón de mensajes (y siempre después de varios días sin abrir), porque bastaba con que llegaran 80 seguidos. Ahora eso es un numerito (pintarConexion) */
  const llegan = new Map(); // red → { n: mensajes de esta racha, salas: chats nuevos, t: el último }
  function llegando(porRed) {
    const ya = Date.now(), hechas = Almacen.leer("cargadas", {}); let algo = false, primera = false;
    Object.entries(porRed).forEach(([r, x]) => {
      if (r === "alo" || r === "mail" || (!x.msjs && !x.salas)) return; algo = true;
      const l = llegan.get(r) || { n: 0, salas: 0, t: 0 }; if (ya - l.t > 20000) { l.n = 0; l.salas = 0; } l.n += x.msjs; l.salas += x.salas; l.t = ya; llegan.set(r, l);
      if (!hechas[r] && l.salas >= 3) primera = true;
    });
    if (!algo) return;
    if (primera || S.cargando) { S.cargando = S.cargando || { redes: new Set() }; llegan.forEach((l, r) => { if (!hechas[r] && l.salas >= 3) S.cargando.redes.add(r); }); clearTimeout(llegando.fin); llegando.fin = setTimeout(terminoDeLlegar, 25000); pintarCargando(); }
    if ([...llegan.values()].some(l => l.n >= 15 && l.t === ya)) pintarConexion();
  }
  function terminoDeLlegar() {
    if (!S.cargando) return; const h = Almacen.leer("cargadas", {}); S.cargando.redes.forEach(r => { h[r] = Date.now(); }); Almacen.escribir("cargadas", h);
    S.cargando = null; pintarCargando(); pintarLista(); if (!S.actual) pintarVacio(); else vistasDe(S.actual).forEach(pintarMensajes);
  }
  /* tus chats ya están a la vista: las apps que ya venían con los suyos no se vuelven a mostrar cargando */
  function yaCargo(guardados) {
    S.entro = true; const h = Almacen.leer("cargadas", {}), n = {}; chatsVis().forEach(ch => { if (ch.con === "matrix" && ch.mensajes.length) n[ch.red] = (n[ch.red] || 0) + 1; });
    let cambio = false; Object.keys(n).forEach(r => { if (n[r] >= 5 && !h[r]) { h[r] = Date.now(); cambio = true; } }); if (cambio) Almacen.escribir("cargadas", h);
    pintarLista(); if (!S.actual) pintarVacio(); if (!guardados) pintarConexion();
  }

  function pintarLista() {
    const caja = $("#items");
    if (!caja) return;
    const A = app();
    if (A) {
      A.classList.toggle("ver-estados", S.pestana === "estados");
      A.classList.toggle("ver-correo", esVistaCorreo());
    }
    if (S.carpeta && (S.pestana !== "chats" || esVistaCorreo())) S.carpeta = null;
    pintarArbol(); pintarChips(); pintarTipos(); pintarCargando(); pintarBarraCorreo(); pintarDireccion(); pintarCinta(); pintarPestanas();
    if (S.pestana === "estados") { caja._html = null; pintarEstados(caja); }
    else if (esVistaCorreo()) {
      const lista = chatsVisibles();
      const nomCarp = { entrada: "Bandeja de entrada", destacados: "Destacados", enviados: "Enviados", borradores: "Borradores", spam: "Correo no deseado", papelera: "Papelera" }[S.carpetaCorreo] || "Correo";
      caja._html = null;
      caja.innerHTML = `<div class="hm-cols"><span>De / Asunto</span><span>Fecha</span></div>` +
        (lista.length
          ? agruparCorreo(lista)
          : `<div class="vacio-lista">No hay correos en ${esc(nomCarp)}.</div>`);
      if (!S.actual) pintarVacio();
    } else {
      const lista = chatsVisibles();
      /* "Nuevo chat" vive solo aquí, arriba de la lista, cuando hay servidor */
      const nuevo = Matrix.sesion() && (S.filtro === "todo" || S.filtro === "alo") && !S.busqueda.trim()
        ? `<button class="fila fila-carpeta nuevo-chat" data-nuevo-chat title="Busca a alguien de tu servidor de Aló!"><span class="fc-ico nc-mas">+</span><span class="f-nom">Nuevo chat</span></button>` : "";
      /* si hay puentes y todavía no conectas ninguna app: la invitación va arriba de la lista */
      const aqui = S.busqueda.trim() || S.filtro !== "todo" ? [] : Motor.porConectar();
      const puentes = aqui.length ? `<div class="fila conectar-apps aqui"><button type="button" class="ca-abrir" data-conectar-aqui><span class="ca-icos">${aqui.map(r => icoRed(r, false)).join("")}</span><span class="f-nom">Conecta tus apps en este celu</span><span class="f-msj">Tus chats ya están. Falta que entres una vez en cada una</span></button><button type="button" class="ca-x" data-ocultar-aqui aria-label="Ocultar" title="Ocultar (sigue en Opciones ▸ Aló! sin el PC)">×</button></div>`
        : Matrix.sesion() && Puentes.hay() && !S.busqueda.trim() && Puentes.conectadas() === 0 && !Almacen.leer("ocultarConectar", false)
        ? `<div class="fila conectar-apps"><button type="button" class="ca-abrir" data-conectar-apps><span class="ca-icos">${["wa", "ig", "fb", "tg"].map(r => icoRed(r, false)).join("")}</span><span class="f-nom">Conecta tus mensajerías</span><span class="f-msj">WhatsApp, Instagram, Messenger y Telegram, todo aquí</span></button><button type="button" class="ca-x" data-ocultar-conectar aria-label="Ocultar" title="Ocultar (sigue en el menú ▸ Cuentas conectadas)">×</button></div>` : "";
      const busca = !!S.busqueda.trim(), k = carpetas();
      /* arriba, como en WhatsApp: Archivados y Solicitudes (o, si estás adentro de una, la vuelta) */
      const filaCarpeta = (id, ico, nom, n, nuevos, sub) => `<button type="button" class="fila fila-carpeta" data-carpeta-chats="${id}"><span class="fc-ico">${ico}</span><span class="f-nom">${nom}</span><span class="f-hora"><small class="fc-n">${n}</small></span><span class="f-msj">${sub}</span><span class="f-der">${nuevos ? `<span class="perla">${conteo(nuevos)}</span>` : ""}</span></button>`;
      const arriba = S.carpeta ? `<button type="button" class="fila fila-volver" data-carpeta-chats=""><span class="fc-ico">${glifo("g-atras", "")}</span><span class="f-nom">${S.carpeta === "archivados" ? "Archivados" : "Solicitudes de mensajes"}</span><span class="f-hora"></span><span class="f-msj">${S.carpeta === "archivados" ? "Siguen archivados aunque te escriban (como en el celu). Clic derecho para sacarlos." : "Gente que no está en tus contactos. No suenan hasta que aceptes o respondas."}</span></button>`
        : busca || S.tipo === "comunidades" ? "" : (k.arch.length ? filaCarpeta("archivados", "🗃️", "Archivados", k.arch.length, k.archNuevos, k.archNuevos ? k.archNuevos + " con mensajes nuevos" : k.arch.length + " chats") : "") +
          (k.sol.length ? filaCarpeta("solicitudes", "✉️", "Solicitudes de mensajes", k.sol.length, k.solNuevas, k.sol.length === 1 ? "1 persona que no está en tus contactos" : k.sol.length + " personas que no están en tus contactos") : "");
      /* 0.9.12.4 · la escena de entrada se queda hasta que haya con qué llenar la pantalla, y cuando se va no vuelve. Antes bastaba un chat para sacarla, y si ese chat resultaba ser la sala
         de un puente (que se esconde) volvía: aparecía uno y desaparecía */
      const esperando = Matrix.sesion() && !Matrix.listo(), cargandoInicio = esperando && !S.entro && !busca && lista.length < 8;
      if (esperando && S.entro && !lista.length) return actualizarTitulo(); if (esperando && !cargandoInicio) S.entro = true;
      const vacio = `<div class="vacio-lista">${busca ? "Nada calza con «" + esc(S.busqueda) + "»." : S.carpeta ? "No hay nada aquí." : S.tipo !== "todos" ? "No hay chats con este filtro." : Matrix.sesion() ? (Puentes.hay() && S.filtro !== "alo" && S.filtro !== "todo" ? "Todavía no llegan chats de " + esc(red(S.filtro).nombre) + "." : "Todavía no hay chats. Empieza uno con «Nuevo chat»" + (Puentes.hay() ? " o conecta tus apps." : ".")) : "No hay chats todavía. Conecta tus cuentas desde el orbe de Aló! ▸ Cuentas conectadas."}</div>`;
      const comunidades = S.tipo === "comunidades" && !S.carpeta && !busca;
      /* arriba, como en WhatsApp: Archivados y Solicitudes primero; «Nuevo chat» chiquito debajo */
      if (cargandoInicio) pintarEntrada(caja);
      else if (comunidades) ponerHtml(caja, arriba + (porComunidad(lista) || vacio));
      else ponerFilas(caja, [(aqui.length && !S.carpeta ? puentes : "") + arriba + (S.carpeta ? "" : nuevo + (aqui.length ? "" : puentes))].concat(lista.length ? agrupar(lista) : vacio));
      if (!S.actual) pintarVacio();
    }
    actualizarTitulo();
  }
  /* solo se toca la página si el contenido cambió (las listas largas no parpadean ni gastan) */
  /* 0.9.5 · la lista, fila por fila: solo se cambia la que cambió, y ninguna se rehace si está igual. Antes se borraba y se escribía entera con
     cada mensaje: mientras cargaban los chats se trababa, y el clic se perdía porque la fila que estabas apretando ya no existía */
  function ponerFilas(caja, piezas) {
    if (caja._html !== "filas") { caja.textContent = ""; caja._filas = new Map(); caja._html = "filas"; }
    const antes = caja._filas, ahora = new Map();
    piezas.forEach((html, i) => {
      if (!html) return;
      const k = (/ data-chat="([^"]+)"/.exec(html) || /class="g-cab">([^<]+)/.exec(html) || [0, "p" + i])[1];
      /* elegir otra fila no la rehace: solo cambia la marca */
      const cual = / aria-current="(true|false)"/.exec(html); if (cual) html = html.replace(cual[0], ' aria-current="false"');
      let f = antes.get(k);
      if (!f || f.html !== html) { const t = document.createElement("template"); t.innerHTML = html; f = { html, els: [...t.content.childNodes] }; } else antes.delete(k);
      if (cual) { const e = f.els.find(x => x.dataset && x.dataset.chat); if (e && e.getAttribute("aria-current") !== cual[1]) e.setAttribute("aria-current", cual[1]); }
      ahora.set(k, f);
    });
    antes.forEach(f => f.els.forEach(e => e.remove()));
    let pos = caja.firstChild;
    ahora.forEach(f => f.els.forEach(e => { if (e === pos) pos = pos.nextSibling; else caja.insertBefore(e, pos); }));
    caja._filas = ahora;
  }
  function ponerHtml(caja, html) {
    if (caja._html === html) return false;
    caja.innerHTML = html;
    caja._html = html;
    return true;
  }
  function itemCorreo(ch) {
    const c = S.contactos[ch.contacto] || { nombre: "?" }, u = ultimo(ch), n = silenciado(ch) ? 0 : (ch.noLeidos || 0);
    const asunto = asuntoCorreo(ch), texto = u ? cuerpoCorreo(u.texto).replace(/\*\*|_/g, "").replace(/^>\s*/gm, "") : "";
    const tieneAdj = ch.mensajes.some(m => m.adjuntos && m.adjuntos.length);
    const etiqueta = ch.carpeta === "enviados" ? "Para: " + c.nombre : ch.carpeta === "borradores" ? "[Borrador] " + c.nombre : c.nombre;
    return `<div class="fila fila-correo${n ? " no-leidos" : ""}" role="listitem" tabindex="0" data-chat="${esc(ch.id)}" aria-current="${S.actual === ch.id}">
      <span class="sobre-ico${n ? " nuevo" : ""}">${icoRed("mail", false)}</span>
      <span class="f-nom">${ch.prioridad === "alta" ? '<b class="hm-prio-mini" title="Prioridad alta">!</b> ' : ""}${esc(etiqueta)}</span>
      <span class="f-hora">${tieneAdj ? glifo("g-adjunto", "adj-mini") : ""}${u ? esc(horaCorta(u.t)) : ""}</span>
      <span class="f-asunto">${esCorreoReal(ch) && CORREO.cuentas.length > 1 && !S.cuentaCorreo ? `<i class="f-cuenta">${esc((CORREO.cuentas.find(k => k.id === ch.cuentaCorreo) || { correo: "" }).correo.split("@")[1] || "")}</i>` : ""}${esc(asunto)}</span>
      <span class="f-msj">${previaHtml(texto, false)}</span>
      <span class="f-der"><button type="button" class="hm-star${ch.destacado ? " on" : ""}" data-estrella="${esc(ch.id)}" title="${ch.destacado ? "Quitar destacado" : "Destacar correo"}" aria-label="Destacar">${ch.destacado ? "★" : "☆"}</button>${n ? `<span class="perla">${conteo(n)}</span>` : ""}</span></div>`;
  }
  const FILAS = 90, busco = () => !!S.busqueda.trim();
  /* grupos como en el Explorador: Sin leer, Hoy, Ayer, Esta semana, Antes */
  function agrupar(lista) {
    const h = new Date(); h.setHours(0, 0, 0, 0);
    const h0 = h.getTime(), grupos = [["📌 Fijados", []], ["Sin leer", []], ["Hoy", []], ["Ayer", []], ["Esta semana", []], ["Antes", []]];
    lista.forEach(ch => {
      const t = horaChat(ch), n = silenciado(ch) ? 0 : ch.noLeidos || 0;
      grupos[ch.fijado && !S.carpeta ? 0 : n ? 1 : t >= h0 ? 2 : t >= h0 - DIA ? 3 : t >= h0 - 6 * DIA ? 4 : 5][1].push(ch);
    });
    /* de los más viejos se dibuja un pedazo; el resto aparece al bajar */
    let quedan = busco() ? 400 : S.filas || FILAS;
    return grupos.filter(g => g[1].length).flatMap(([t, l]) => { const v = l.slice(0, Math.max(0, quedan)); quedan -= v.length; return v.length ? [`<div class="g-cab">${esc(t)} <small>(${l.length})</small></div>`].concat(v.map(itemChat)) : []; });
  }
  /* el correo, por fecha como en Windows Live Mail (lo no leído va en negrita, en su día) */
  function agruparCorreo(lista) {
    const h = new Date(); h.setHours(0, 0, 0, 0);
    const h0 = h.getTime(), sem = h0 - ((h.getDay() + 6) % 7) * DIA, g = [["Hoy", []], ["Ayer", []], ["Esta semana", []], ["La semana pasada", []], ["Más antiguos", []]];
    lista.forEach(ch => { const t = horaChat(ch); g[t >= h0 ? 0 : t >= h0 - DIA ? 1 : t >= sem ? 2 : t >= sem - 7 * DIA ? 3 : 4][1].push(ch); });
    return g.filter(x => x[1].length).map(([n, l]) => `<div class="g-cab">${n} <small>(${l.length})</small></div>` + l.map(itemCorreo).join("")).join("");
  }
  /* las comunidades de WhatsApp: cada una con sus grupos adentro */
  function porComunidad(lista) {
    const com = new Map();
    /* todas las comunidades (aunque todavía no lleguen sus grupos) */
    Object.values(S.chats).filter(x => x.tipo === "comunidad" && visibleChat(x) && (S.filtro === "todo" || x.red === S.filtro)).forEach(x => { const k = S.contactos[x.contacto] || {}; com.set("sala:" + x.id, { c: { id: x.id, chat: x.id, nombre: k.nombre || "Comunidad", avatar: k.mxc || "" }, l: [] }); });
    lista.forEach(ch => { const k = ch.comunidad.chat ? "sala:" + ch.comunidad.chat : ch.comunidad.id; if (!com.has(k)) com.set(k, { c: ch.comunidad, l: [] }); com.get(k).l.push(ch); });
    const hora = l => (l.length ? Math.max(...l.map(horaChat)) : 0);
    return [...com.values()].sort((a, b) => hora(b.l) - hora(a.l)).map(({ c, l }) => {
      const foto = c.avatar && Matrix.foto(c.avatar, () => repintar());
      const av = foto ? `<img src="${esc(foto)}" alt="">` : `<span>${esc((c.nombre || "?").slice(0, 1).toUpperCase())}</span>`;
      const narch = l.filter(x => x.archivado).length;
      const sub = (l.length ? l.length + " grupo" + (l.length === 1 ? "" : "s") : "Sin grupos todavía") + (narch ? " · " + narch + " archivado" + (narch === 1 ? "" : "s") : "");
      return `<button type="button" class="g-comunidad"${c.chat ? ` data-comunidad="${esc(c.chat)}" title="Ver la comunidad y sus grupos"` : ""}><span class="com-av">${av}</span><span class="com-txt"><b>${esc(c.nombre)}</b><small>${esc(sub)}</small></span>${c.chat ? '<span class="com-ver" aria-hidden="true">›</span>' : ""}</button>` + l.map(itemChat).join("");
    }).join("");
  }

  function itemChat(ch) {
    const c = S.contactos[ch.contacto] || { nombre: "?" }, un = S.filtro === "todo" && !S.busqueda.trim() ? Unir.vivos(ch.id) : [ch.id], uu = un.length > 1 && Unir.ultimoDe(ch.id), u = uu ? uu[1] : ultimo(ch), n = un.length > 1 ? Unir.sinLeer(ch.id) : ch.noLeidos || 0, mudo = silenciado(ch);
    const icos = un.length > 1 ? [...new Set(un.map(x => S.chats[x].red))].map(r => icoRed(r)).join("") : icoRed(ch.red);
    let previa = "";
    if (S.escribiendo[ch.id]) previa = "<i>escribiendo…</i>";
    else if (ch.red === "mail" && u) previa = esc(asuntoCorreo(ch));
    else if (u) {
      const quien = u.de === "yo" ? "Tú: " : (c.grupo ? esc(nombreAutor(u, c)) + ": " : "");
      previa = quien + (u.tipo === "zumbido" ? previaHtml("🔔 Zumbido") : previaHtml(textoCorto(u), S.prefs.atajos));
    } else if (ch.con === "matrix" && ch.red !== "alo" && tipoChat(ch) !== "comunidad") previa = cargaActiva() ? '<i class="f-cargando">Cargando mensajes…</i>' : "<i>Sin mensajes todavía</i>";
    const marcas = (ch.fijado ? '<i class="f-pin" title="Fijado">📌</i>' : "") + (mudo ? glifo("g-silencio", "silencio") : "") + (ch.bloqueado ? '<i class="f-bloq" title="Bloqueado">⛔</i>' : "");
    return `<button class="fila${n ? " no-leidos" : ""}${mudo ? " muda" : ""}" role="listitem" data-chat="${esc(ch.id)}" aria-current="${Unir.misma(S.actual, ch.id)}">${avatarHtml(c, 38)}
      <span class="f-nom">${c.desconocido ? '<i class="f-tilde" title="No está en tus contactos">~</i>' : ""}${esc(c.nombre)}</span><span class="f-hora">${u ? esc(horaCorta(u.t)) : ""}${icos}</span>
      <span class="f-msj">${previa}</span><span class="f-der">${marcas}${n ? `<span class="perla${mudo ? " gris" : ""}">${conteo(n)}</span>` : ""}<span class="f-menu" data-menu-chat="${esc(ch.id)}" role="button" tabindex="-1" title="Opciones del chat" aria-label="Opciones del chat">⋯</span></span></button>`;
  }

  function pintarCinta() {
    const c = $("#demoCinta");
    if (!c) return;
    const real = Object.values(S.conectores).some(x => x && x.ok);
    const hayDemo = S.prefs.demo && chatsVis().some(ch => ch.con === "demo");
    c.hidden = !hayDemo || real || S.pestana === "estados" || sessionStorageSeguro("alo1_cinta");
    if (c.hidden || c.dataset.ok) return;
    c.dataset.ok = "1";
    c.innerHTML = `${glifo("g-info", "")}<span>Estás viendo <b>chats de muestra</b> (inventados). Tus cuentas reales se conectan en el orbe de Aló! ▸ <b>Cuentas conectadas</b>.</span><button class="cromo" data-cerrar title="Ocultar" aria-label="Ocultar">${glifo("g-x", "")}</button>`;
    $("[data-cerrar]", c).onclick = () => { try { sessionStorage.setItem("alo1_cinta", "1"); } catch (e) { /* nada */ } c.hidden = true; };
  }
  function sessionStorageSeguro(k) { try { return !!sessionStorage.getItem(k); } catch (e) { return false; } }

  function actualizarTitulo() {
    const n = totalNoLeidos();
    document.title = n ? "(" + n + ") Aló!" : "Aló!";
  }

  /* ================= ESTADOS: galería de cuadros ================= */
  function idsEstados() {
    const q = norm(S.busqueda.trim());
    const con = Object.values(S.contactos).filter(c => visibleContacto(c) && historiasVivas(c).length &&
      (S.filtro === "todo" || c.red === S.filtro) && (!q || norm(c.nombre).includes(q)));
    const ult = c => historiasVivas(c).slice(-1)[0].t;
    const nuevos = con.filter(c => !todoVisto(c)).sort((a, b) => ult(b) - ult(a));
    const vistos = con.filter(todoVisto).sort((a, b) => ult(b) - ult(a));
    return nuevos.concat(vistos).map(c => c.id);
  }
  function miniEstado(h, extra = "") {
    const img = h.foto || h.miniatura, fondo = img ? "f10" : (h.fondo || "f2");
    return `<span class="est-mini ${esc(fondo)}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">${h.video ? '<span class="est-play" aria-hidden="true">▶</span>' : ""}` : (h.emoji ? emoHtml(h.emoji) : "")}${h.texto ? `<span class="est-txt">${previaHtml(h.texto, S.prefs.atajos)}</span>` : ""}${extra}</span>`;
  }
  const redesIcos = rs => `<span class="redes-m">${(rs || ["alo"]).map(r => icoRed(r)).join("")}</span>`;
  function pintarEstados(caja) {
    const ids = idsEstados(), y = yo();
    const mias = misVivas().filter(h => S.filtro === "todo" || (h.redes || ["alo"]).includes(S.filtro));
    const tile = c => {
      const h = historiasVivas(c), u = h[h.length - 1];
      return `<button class="est-tile${todoVisto(c) ? " visto" : ""}" data-c="${esc(c.id)}">${miniEstado(u, h.length > 1 ? `<span class="cuenta">${h.length}</span>` : "")}
        <span class="est-nom">${icoRed(c.red)}<span>${esc(c.nombre)}</span></span><span class="est-meta">${esc(haceCuanto(u.t))}</span></button>`;
    };
    const nuevos = ids.filter(id => !todoVisto(S.contactos[id])), vistos = ids.filter(id => todoVisto(S.contactos[id]));
    const ultMia = mias[mias.length - 1];
    caja.innerHTML = `<div class="g-cab">Mi estado</div><div class="est-grid">
        ${ultMia ? `<button class="est-tile visto" data-mi>${miniEstado(ultMia, redesIcos(ultMia.redes) + (mias.length > 1 ? `<span class="cuenta">${mias.length}</span>` : ""))}
          <span class="est-nom"><span>${esc(y.nombre)}</span></span><span class="est-meta">${mias.length} publicado${mias.length > 1 ? "s" : ""} · ${esc(haceCuanto(ultMia.t))}</span></button>` : ""}
        <button class="est-tile" data-nuevo><span class="est-mini nuevo"><span class="mas">+</span></span><span class="est-nom"><span>Nuevo estado</span></span><span class="est-meta">Foto o texto · dura 24 h</span></button></div>
      ${nuevos.length ? `<div class="g-cab">Recientes <small>(${nuevos.length})</small></div><div class="est-grid">${nuevos.map(id => tile(S.contactos[id])).join("")}</div>` : ""}
      ${vistos.length ? `<div class="g-cab">Vistos <small>(${vistos.length})</small></div><div class="est-grid">${vistos.map(id => tile(S.contactos[id])).join("")}</div>` : ""}
      ${ids.length ? "" : `<div class="vacio-lista">${S.filtro === "todo" ? "Nadie ha subido estados hoy." : "Nadie ha subido estados hoy en " + esc(red(S.filtro).nombre) + "."}</div>`}
      <p class="nota est-pie">Aquí llegan los estados de WhatsApp, las historias de Instagram y los estados de Telegram y Aló!, sin reels ni publicidad. Al responder, tu mensaje se va por la misma app.</p>`;
  }

  /* ================= CHAT ================= */
  function abrirChat(chatId) {
    const ch = S.chats[chatId];
    if (!ch) return;
    const cambioLeidos = !!ch.noLeidos;
    S.actual = chatId;
    Unir.vivos(chatId).forEach(x => marcarLeido(S.chats[x]));
    const panel = $("#pChat");
    if (panel) montarChat(panel, chatId, false);
    const A = app();
    if (A) A.classList.add("en-chat");
    if (cambioLeidos) pintarLista();
    else {
      $$("#items [data-chat]").forEach(b => b.setAttribute("aria-current", Unir.misma(b.dataset.chat, chatId)));
      actualizarTitulo();
    }
    if (!esMovil()) { const t = panel && $("textarea", panel); if (t) t.focus(); }
  }
  function cerrarChatMovil(sinRepintar) {
    const A = app();
    if (A) A.classList.remove("en-chat");
    if (esMovil()) S.actual = null;
    if (!sinRepintar) pintarLista();
  }
  function marcarLeido(ch) {
    if (esCorreoReal(ch) && ch.noLeidos && ch.carpeta === "entrada") correoMarcar(ch, { leido: true });
    if (ch.marcado) { ch.marcado = false; if (ch.con === "matrix") Matrix.marcarNoLeido(ch, false); }
    if (!ch.noLeidos) return;
    ch.noLeidos = 0;
    const con = conectorDe(ch);
    if (con.leer) con.leer(ch);
    guardarDatos();
  }

  function pintarVacio() {
    const p = $("#pChat");
    if (!p || S.actual) return;
    S.vistasChat.forEach(v => { if (v.cont === p) S.vistasChat.delete(v); });
    p.style.removeProperty("--rc");
    if (esVistaCorreo()) {
      p.innerHTML = `<div class="c-vacio c-vacio-correo">${icoRed("mail", false)}<h3>Aló! Mail · Bandeja clásica</h3>
        <p>Tu correo ordenado al estilo Hotmail / Windows Live Mail de antes, con la estética de Aló! y sin publicidad. Elige un correo a la izquierda para leerlo o escribe uno nuevo.</p></div>`;
      return;
    }
    const pr = progresoChats();
    if (cargaActiva() && S.cargando && !S.cargaOculta && pr.total - pr.listos > 5) {
      p.innerHTML = `<div class="c-vacio c-carga-grande"><div class="cg-caja">
          <div class="cg-vuelo" aria-hidden="true"><span class="cg-desde">${glifo("g-tel", "")}</span>${pr.redes.slice(0, 4).map((x, n) => `<i class="cg-h" style="--n:${n}"><i class="cg-v">${icoRed(x.red, false)}</i></i>`).join("")}<img class="cg-hasta" src="img/logo-chico.svg" alt=""></div>
          <h3>Trayendo tus chats a Aló!</h3>
          <p class="cg-grande"><b class="cg-n">${pr.listos}</b> de <b class="cg-t">${pr.total}</b> chats listos · <span class="cg-falta">${esc(pr.falta)}</span></p>
          <span class="vista-progreso det grande"><i style="width:${pr.pct}%"></i></span>
          <div class="cg-redes">${pr.redes.map(x => `<div class="cg-red" data-red="${x.red}" style="--rc:${red(x.red).rc}">${icoRed(x.red, false)}<span>${esc(red(x.red).nombre)}</span><i class="cg-b"><i style="transform:scaleX(${x.total ? x.listos / x.total : 0})"></i></i><small>${x.listos} de ${x.total}</small></div>`).join("")}</div>
          <p class="cg-ultimo" role="status">${pr.ultimo ? "Recién llegó: <b>" + esc(pr.ultimo) + "</b>" : "Esperando el primero…"}</p>
        </div>
        <p class="nota">Cada app manda su historial de a poco. Los chats que ya llegaron se pueden abrir y usar normal.</p>
        <button type="button" class="btn-aero" id="cgVer">Ver mis chats mientras tanto</button></div>`;
      $("#cgVer", p).onclick = () => { S.cargaOculta = true; pintarVacio(); const f = $("#items .fila[data-chat]"); if (f) f.focus(); };
      return;
    }
    const conectar = Matrix.sesion() && Puentes.hay() && Puentes.conectadas() === 0;
    p.innerHTML = `<div class="c-vacio"><img src="img/logo.svg" alt=""><h3>${conectar ? "Trae tus chats a Aló!" : "Elige una conversación"}</h3>
      <p>Todos tus chats en un solo lugar: Aló!, WhatsApp, Instagram, Messenger, Telegram y correo. Solo tu gente.</p>
      ${conectar ? '<div class="c-vacio-apps" id="vacioApps"></div>' : ""}</div>`;
    if (conectar) Puentes.tarjetas($("#vacioApps", p), { compacta: true });
  }

  function plantillaChat(ch, c, enVentana) {
    const r = red(ch.red), conH = historiasVivas(c).length > 0, col = COLOR_ESTADO[c.estado] || "#999";
    return `<div class="c-cab"><div class="banda-lineas"></div>
        ${enVentana ? "" : `<button class="cromo atras" data-a="atras" aria-label="Volver a la lista">${glifo("g-atras", "")}</button>`}
        <button class="c-av" title="${conH ? "Ver sus estados" : "Ver perfil"}">${avatarHtml(c, 50, { historia: conH, vista: todoVisto(c), titulo: false })}</button>
        <div class="c-quien"><button class="c-nom" data-a="perfil" title="Ver perfil">${esc(c.nombre)}</button><button class="c-estado" data-a="estado">${previaHtml(c.mensaje || ESTADOS[c.estado] || "", S.prefs.atajos)}</button></div>
        <div class="c-der"><div class="c-online"><i class="punto" style="background:${col};color:${col}"></i><span>${c.grupo ? "Grupo" : esc(ESTADOS[c.estado] || "")}</span>${icoRed(ch.red)}</div>
          ${enVentana ? "" : `<button class="cromo solo-pc" data-a="ventana" title="Abrir en una ventana aparte (o doble clic en el chat)">${glifo("g-ventana", "")}</button>`}${numeroWa(ch, c) || numeroTg(ch, c) || esAloDm(ch) || hiloIg(ch) ? `<button class="cromo c-llamar" data-a="llamar" title="Llamar por ${esc(red(ch.red).nombre)}" aria-label="Llamar">${glifo("g-tel", "")}</button><button class="cromo c-llamar" data-a="video" title="Videollamada por ${esc(red(ch.red).nombre)}" aria-label="Videollamada">${glifo("g-video", "")}</button>` : grupoWa(ch) ? `<button class="cromo c-llamar" data-a="llamar" title="Llamar al grupo por WhatsApp" aria-label="Llamar al grupo">${glifo("g-tel", "")}</button><button class="cromo c-llamar" data-a="video" title="Videollamada con el grupo" aria-label="Videollamada con el grupo">${glifo("g-video", "")}</button>` : ""}<button class="cromo c-mas" data-a="menu" title="Opciones del chat" aria-label="Opciones del chat">⋯</button></div>
      </div>
      <div class="c-solicitud"${ch.solicitud ? "" : " hidden"}><span>${glifo("g-info", "")}<b>${esc(c.nombre)}</b> no está en tus contactos. No suena hasta que lo aceptes o le respondas.</span><button type="button" class="btn" data-a="aceptar">Aceptar</button><button type="button" class="btn" data-a="bloquear">Bloquear</button><button type="button" class="btn" data-a="eliminar">Eliminar</button></div>
      <div class="c-msjs${S.prefs.globos ? " globos-chat" : ""}" aria-live="polite"></div>
      <div class="escribiendo"></div>
      <div class="c-barra"><button class="cromo chico" data-a="emo" title="Emoticonos" aria-expanded="false">${glifo("g-emo", "")}</button><button class="cromo chico" data-a="zumbido" title="Enviar un zumbido">${glifo("g-zumbido", "")}</button>${ch.con === "matrix" || ch.con === "paseo" /* en el Paseo se muestran, para contar qué hacen */ ? `<button class="cromo chico" data-a="adjuntar" title="Mandar una foto o un archivo">${glifo("g-adjunto", "")}</button><input type="file" class="c-archivo" multiple hidden><button class="cromo chico" data-a="lugar" title="Mandar una ubicación">${glifo("g-lugar", "")}</button><button class="cromo chico" data-a="voz" title="Grabar una nota de voz">${glifo("g-mic", "")}</button><button class="cromo chico" data-a="stickers" title="Stickers" aria-expanded="false">${glifo("g-sticker", "")}</button>` : ""}
        ${c.grupo || ch.red === "mail" ? `<span class="por"><span>Se envía por</span> ${icoRed(ch.red)} <b>${esc(r.nombre)}</b></span>` : `<button type="button" class="por por-cual" data-a="por" title="Cambiar por cuál app se envía" aria-haspopup="menu"><span>Se envía por</span> ${icoRed(ch.red)} <b>${esc(r.nombre)}</b><i aria-hidden="true">▾</i></button>`}</div>
      <div class="c-responde" hidden></div>
      <form class="c-entrada"><textarea rows="1" placeholder="Escribe un mensaje…" aria-label="Mensaje para ${esc(c.nombre)}" maxlength="4000"></textarea><button class="orbe-enviar" type="submit" aria-label="Enviar" title="Enviar">${glifo("g-enviar", "")}</button></form>`;
  }

  function montarChat(cont, chatId, enVentana) {
    const ch = S.chats[chatId], c = S.contactos[ch.contacto];
    if (ch && ch.red === "mail") return montarCorreo(cont, chatId, enVentana);
    S.vistasChat.forEach(v => { if (v.cont === cont) S.vistasChat.delete(v); });
    cont.style.setProperty("--rc", red(ch.red).rc);
    cont.innerHTML = plantillaChat(ch, c, enVentana);
    const v = { chatId, cont, enVentana };
    S.vistasChat.add(v);
    const q = s => $(s, cont);
    const verAv = () => (historiasVivas(S.contactos[ch.contacto]).length ? abrirVisor([ch.contacto]) : abrirPerfil(ch.contacto));
    q(".c-av").addEventListener("click", verAv);
    q("[data-a=estado]").addEventListener("click", verAv);
    q("[data-a=perfil]").addEventListener("click", () => (ch.con === "matrix" ? abrirInfoChat(chatId) : abrirPerfil(ch.contacto)));
    ["llamar", "video"].forEach(a => { const b = q(`[data-a=${a}]`); if (b) b.addEventListener("click", () => llamar(chatId, a === "video")); });
    q("[data-a=menu]").addEventListener("click", e => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); menuChat(chatId, r.right - 200, r.bottom + 4); });
    ["aceptar", "bloquear", "eliminar"].forEach(a => q(`.c-solicitud [data-a=${a}]`).addEventListener("click", () => accionChat(chatId, a)));
    q("[data-a=zumbido]").addEventListener("click", () => enviarZumbido(v));
    if (q("[data-a=ventana]")) q("[data-a=ventana]").addEventListener("click", () => abrirChatVentana(chatId));
    if (q("[data-a=atras]")) q("[data-a=atras]").addEventListener("click", () => cerrarChatMovil());
    q("[data-a=emo]").addEventListener("click", e => { e.stopPropagation(); panelEmo(v); });
    if (q("[data-a=adjuntar]")) {
      const inp = q(".c-archivo");
      q("[data-a=adjuntar]").addEventListener("click", () => inp.click());
      inp.addEventListener("change", () => { Array.from(inp.files || []).forEach(f => aCuales(v).forEach(w => enviarArchivo(w, f))); inp.value = ""; });
      /* pegar una foto o un GIF (Ctrl+V, o el teclado del celu) */
      q("textarea").addEventListener("paste", e => { const f = Array.from((e.clipboardData && e.clipboardData.files) || []).filter(x => /^(image|video|audio)\//.test(x.type)); if (f.length) { e.preventDefault(); f.forEach(x => aCuales(v).forEach(w => enviarArchivo(w, x))); } });
      q("[data-a=voz]").addEventListener("click", () => grabarVoz(v));
      q("[data-a=lugar]").addEventListener("click", () => Mapa.elegir(c.nombre, (l, mini) => enviarLugar(v, l, mini), ch.red === "ig" || ch.red === "fb"));
      q("[data-a=stickers]").addEventListener("click", e => { e.stopPropagation(); panelStickers(v, e.currentTarget); });
    }
    if (q("[data-a=por]")) q("[data-a=por]").addEventListener("click", e => Unir.menu(chatId, e.currentTarget, otro => { const g = Almacen.leer("unidosTodas", {}); delete g[Unir.cabeza(chatId)]; Almacen.escribir("unidosTodas", g); cambiarApp(v, otro); }, () => pestanasApps(v)));
    q(".c-msjs").addEventListener("click", e => clicEnMensajes(v, e));
    const ta = q("textarea");
    ta.addEventListener("input", () => { autoAlto(ta); avisarTeclas(chatId, ta.value.trim().length > 0); });
    ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !esMovil()) { e.preventDefault(); enviarTexto(v); } });
    q("form").addEventListener("submit", e => { e.preventDefault(); enviarTexto(v); });
    pintarAspecto(v);
    pintarMensajes(v);
    pintarEscribiendo(v);
    return v;
  }

  /* a quién(es) va lo que mandas: a la app elegida, o a todas las de esa persona */
  const aCuales = v => (Unir.aTodas(v.chatId) ? [v].concat(Unir.vivos(v.chatId).filter(x => x !== v.chatId).map(x => Object.assign({}, v, { chatId: x }))) : [v]);
  /* la misma conversación, por otra app: queda lo que estabas escribiendo */
  function cambiarApp(v, otro) {
    const txt = ($("textarea", v.cont) || {}).value || "", w = montarChat(v.cont, otro, v.enVentana); marcarLeido(S.chats[otro]);
    if (!v.enVentana) { S.actual = otro; actualizarTitulo(); }
    const ta = $("textarea", w.cont); if (ta) { ta.value = txt; autoAlto(ta); if (!esMovil()) ta.focus(); }
    return w;
  }

  /* ================= CORREO ESTILO HOTMAIL / WINDOWS LIVE MAIL ================= */
  function montarCorreo(cont, chatId, enVentana) {
    const ch = S.chats[chatId], c = S.contactos[ch.contacto] || { nombre: "?", usuario: "" };
    S.vistasChat.forEach(v => { if (v.cont === cont) S.vistasChat.delete(v); });
    cont.style.setProperty("--rc", red("mail").rc);
    const asunto = asuntoCorreo(ch), y = yo(), carp = ch.carpeta || "entrada";
    const real = esCorreoReal(ch), cuenta = real && CORREO.cuentas.find(k => k.id === ch.cuentaCorreo);
    const miDir = cuenta ? cuenta.correo : (y.nombre || "usuario").toLowerCase().replace(/\s+/g, ".") + "@alo.local";
    const prim = ch.mensajes[0] || {}, ult = ultimo(ch) || prim;
    const adj = ch.mensajes.flatMap(m => m.adjuntos || []);
    const fechaLarga = t => t ? new Date(t).toLocaleString("es-CL", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "";
    const enEspecial = carp === "spam" || carp === "papelera";
    cont.innerHTML = `<div class="hm-vista">
      <div class="hm-toolbar">
        ${enVentana ? "" : `<button class="cromo atras" data-a="atras" aria-label="Volver a la bandeja">${glifo("g-atras", "")}</button>`}
        ${carp === "borradores" ? `<button type="button" class="btn-aero" data-hm="editar-borr">${glifo("g-correo-nuevo", "")} Seguir escribiendo</button>` : ""}
        <span class="hm-grupo"><button type="button" class="btn" data-hm="responder">${glifo("g-responder", "")} Responder</button>
        ${ch.cc || (real && (ch.para || []).length > 1) ? `<button type="button" class="btn" data-hm="responder-todos">${glifo("g-responder", "")} A todos</button>` : ""}
        <button type="button" class="btn" data-hm="reenviar">${glifo("g-reenviar", "")} Reenviar</button></span>
        <span class="hm-grupo"><button type="button" class="btn peligro" data-hm="borrar">${glifo("g-borrar", "")} ${carp === "papelera" ? "Borrar definitivo" : "Eliminar"}</button>
        ${enEspecial ? `<button type="button" class="btn" data-hm="restaurar">${glifo("g-restaurar", "")} Mover a Entrada</button>` : carp === "entrada" ? `<button type="button" class="btn" data-hm="spam">${glifo("g-spam", "")} Spam</button>` : ""}</span>
        <span class="hm-grupo"><button type="button" class="btn" data-hm="destacar" aria-pressed="${!!ch.destacado}">${glifo("g-estrella", "")} ${ch.destacado ? "Destacado" : "Destacar"}</button>
        ${carp === "enviados" || carp === "borradores" ? "" : '<button type="button" class="btn" data-hm="noleido">No leído</button>'}
        ${CFG.nativo === "android" ? "" : `<button type="button" class="btn" data-hm="imprimir" title="Imprimir correo">${glifo("g-imprimir", "")} Imprimir</button>`}</span>
      </div>
      <div class="hm-cab banda"><div class="banda-lineas"></div>
        <div class="hm-cab-top">
          <h2 class="hm-asunto">${ch.prioridad === "alta" ? '<span class="hm-prio-badge">! Prioridad alta</span> ' : ""}${esc(asunto)}</h2>
          <span class="hm-carp-tag">${esc({ entrada: "Entrada", enviados: "Enviados", borradores: "Borradores", spam: "Spam", papelera: "Papelera" }[carp] || carp)}</span>
        </div>
        <div class="hm-meta">
          ${avatarHtml(c, 42, { punto: false, titulo: false })}
          <div class="hm-campos">
            <div><b>De:</b> ${carp === "enviados" || carp === "borradores" ? esc(y.nombre) + " &lt;" + esc(miDir) + "&gt;" : esc(c.nombre) + (c.usuario ? " &lt;" + esc(c.usuario) + "&gt;" : "")}</div>
            <div><b>Para:</b> ${real && ch.para && ch.para.length ? esc(ch.para.join(", ")) : carp === "enviados" || carp === "borradores" ? esc(c.nombre) + (c.usuario ? " &lt;" + esc(c.usuario) + "&gt;" : "") : esc(y.nombre) + " &lt;" + esc(miDir) + "&gt;"}</div>
            ${ch.cc ? `<div><b>CC:</b> ${esc(ch.cc)}</div>` : ""}
            <div><b>Fecha:</b> ${esc(fechaLarga(ult.t))}</div>
          </div>
        </div>
        ${adj.length ? `<div class="hm-adjuntos">${adj.map((a, i) => `<button type="button" class="hm-adj" data-adj="${i}">${glifo("g-adjunto", "")} <b>${esc(a.nombre)}</b> <small>(${esc(a.peso || "")})</small></button>`).join("")}</div>` : ""}
      </div>
      <div class="hm-cuerpo">
        ${ch.mensajes.map((m, idx) => `<article class="hm-msg${m.de === "yo" ? " yo" : ""}">
          ${idx > 0 ? `<div class="hm-msg-sep"><b>${esc(nombreAutor(m, c))}</b> · <small>${esc(fechaLarga(m.t))}</small></div>` : ""}
          <div class="hm-texto">${formatoCorreoHtml(m.texto)}</div>
        </article>`).join("")}
      </div>
      <div class="hm-pie-info">${glifo("g-info", "ico")} <span>${real ? "Cuenta " + esc(miDir) + ": Aló! la revisa cada 3 minutos desde tu servidor." : "Correo de muestra (guardado solo en este equipo). Agrega tus cuentas de verdad en «Cuentas de correo»."}</span></div>
    </div>`;
    const v = { chatId, cont, enVentana, correo: true };
    S.vistasChat.add(v);
    const q = s => $(s, cont);
    const citar = () => "\n\n> " + c.nombre + " escribió:\n" + cuerpoCorreo(ult.texto).split("\n").slice(0, 40).map(l => "> " + l).join("\n");
    if (q("[data-a=atras]")) q("[data-a=atras]").addEventListener("click", () => cerrarChatMovil());
    if (q("[data-hm=editar-borr]")) q("[data-hm=editar-borr]").addEventListener("click", () => abrirNuevoCorreo({ para: c.usuario || c.nombre, cc: ch.cc || "", asunto, cuerpo: cuerpoCorreo(ult.texto), prioridad: ch.prioridad || "normal", borradorId: chatId }));
    q("[data-hm=responder]").addEventListener("click", () => abrirNuevoCorreo({ para: c.usuario || c.nombre, asunto: /^Re:/i.test(asunto) ? asunto : "Re: " + asunto, hiloId: chatId,
      cuenta: ch.cuentaCorreo, responde: ch.messageId, cuerpo: real ? citar() : "" }));
    if (q("[data-hm=responder-todos]")) q("[data-hm=responder-todos]").addEventListener("click", () => {
      /* desde la cuenta que lo recibió, a todos menos a ti (antes salía de la primera cuenta y sin la cita) */
      const para = [c.usuario || c.nombre].concat(real ? (ch.para || []).filter(x => x.toLowerCase() !== miDir.toLowerCase() && x !== c.usuario) : []);
      abrirNuevoCorreo({ para: para.join(", "), cc: ch.cc, asunto: /^Re:/i.test(asunto) ? asunto : "Re: " + asunto, hiloId: chatId, cuenta: ch.cuentaCorreo, responde: ch.messageId, cuerpo: real ? citar() : "" });
    });
    q("[data-hm=reenviar]").addEventListener("click", () => abrirNuevoCorreo({
      asunto: /^Fwd:/i.test(asunto) ? asunto : "Fwd: " + asunto,
      cuerpo: `\n\n> ---------- Mensaje reenviado ----------\n> De: ${c.nombre} <${c.usuario || ""}>\n> Asunto: ${asunto}\n>\n` + cuerpoCorreo(ult.texto).split("\n").map(l => "> " + l).join("\n"),
      cuenta: ch.cuentaCorreo,
      adjuntos: adj.map(a => (real ? Object.assign({ deCorreo: ch }, a) : a)) /* al mandar se bajan y van de verdad */
    }));
    q("[data-hm=destacar]").addEventListener("click", () => { ch.destacado = !ch.destacado; if (real) correoMarcar(ch, { destacado: ch.destacado }); guardarDatos(); montarCorreo(cont, chatId, enVentana); pintarLista(); });
    if (q("[data-hm=noleido]")) q("[data-hm=noleido]").addEventListener("click", () => { ch.noLeidos = Math.max(1, (ch.noLeidos || 0) + 1); if (real) correoMarcar(ch, { leido: false }); S.actual = null; guardarDatos(); pintarVacio(); pintarLista(); });
    /* mover: en tus cuentas se mueve el correo de verdad; en los de muestra, solo aquí */
    const salir = txt => { S.actual = null; guardarDatos(); if (enVentana) Ventanas.cerrar("chat:" + chatId); cerrarChatMovil(true); pintarVacio(); pintarLista(); toast({ titulo: "Aló! Mail", texto: txt, dura: 3000 }); };
    const mover = (a, txt) => {
      if (real) { correoMarcar(ch, { mover: a }).then(() => setTimeout(cargarCorreo, 1500)); delete S.chats[chatId]; }
      else ch.carpeta = a;
      salir(txt);
    };
    const al = (a, f) => { const b = q(`[data-hm=${a}]`); if (b) b.addEventListener("click", f); };
    al("spam", () => mover("spam", "Movido a Correo no deseado."));
    al("restaurar", () => mover("entrada", "Movido a la Bandeja de entrada."));
    al("borrar", () => {
      if (carp !== "papelera") return mover("papelera", "Movido a la Papelera.");
      if (!confirm("¿Borrar este correo para siempre?" + (real ? " Se borra también en tu cuenta." : ""))) return;
      if (real) { correoMarcar(ch, { borrar: true }).then(() => setTimeout(cargarCorreo, 1500)); delete S.chats[chatId]; } else quitarChat(chatId);
      salir("Correo borrado para siempre.");
    });
    al("imprimir", () => imprimirCorreo(ch, $(".hm-campos", cont).innerHTML + `<div><b>Asunto:</b> ${esc(asunto)}</div>`));
    $$("[data-adj]", cont).forEach(b => b.addEventListener("click", () => {
      const a = adj[+b.dataset.adj];
      if (real) bajarAdjuntoCorreo(ch, a); else toast({ titulo: "Adjunto de muestra", texto: a.nombre + " es de un correo inventado: los de tus cuentas sí se bajan." });
    }));
    if (real) vestirCorreo(cont, ch).catch(e => anotarError("correo con diseño: " + e.message));
    return v;
  }

  function abrirNuevoCorreo(opc = {}) {
    const adjs = Array.isArray(opc.adjuntos) ? opc.adjuntos.slice() : [];
    Ventanas.abrir({
      id: "nuevo-correo", titulo: opc.hiloId ? "Responder correo" : opc.borradorId ? "Editar borrador" : "Nuevo correo", icono: glifo("g-correo-nuevo", ""), ancho: 620, alto: 580,
      contenido: cuerpo => {
        const reales = CORREO.cuentas.filter(k => !(k.estado || {}).espera);
        cuerpo.innerHTML = `<form class="v-scroll hm-redactar" id="hmForm">
          ${reales.length ? `<label class="campo">De<select id="hmDe">${reales.map(k => `<option value="${esc(k.id)}"${k.id === opc.cuenta ? " selected" : ""}>${esc(k.correo)}</option>`).join("")}</select></label>` : ""}
          <div class="hm-red-grid">
            <label class="campo">Para<input type="text" id="hmPara" placeholder="nombre@ejemplo.cl" value="${esc(opc.para || "")}" required></label>
            <label class="campo">CC (copia)<input type="text" id="hmCC" placeholder="opcional@ejemplo.cl" value="${esc(opc.cc || "")}"></label>
          </div>
          <div class="hm-red-grid hm-red-asu">
            <label class="campo">Asunto<input type="text" id="hmAsunto" placeholder="Asunto del correo" value="${esc(opc.asunto || "")}" maxlength="160" required></label>
            <label class="campo">Prioridad<select id="hmPrio"><option value="normal"${opc.prioridad === "normal" ? " selected" : ""}>Normal</option><option value="alta"${opc.prioridad === "alta" ? " selected" : ""}>Alta (!)</option><option value="baja"${opc.prioridad === "baja" ? " selected" : ""}>Baja</option></select></label>
          </div>
          <div class="hm-fmt-bar">
            <button type="button" class="btn" data-fmt="b" title="Negrita"><b>N</b></button>
            <button type="button" class="btn" data-fmt="i" title="Cursiva"><i>K</i></button>
            <button type="button" class="btn" data-fmt="q" title="Citar línea">❝ Cita</button>
            <label class="btn hm-adj-btn">${glifo("g-adjunto", "")} Adjuntar archivo<input type="file" id="hmAdjInp" multiple hidden></label>
          </div>
          <div class="hm-adjuntos" id="hmAdjLista"></div>
          <label class="campo">Mensaje<textarea id="hmTexto" rows="9" placeholder="Escribe tu correo aquí…">${esc(opc.cuerpo || "")}</textarea></label>
          <p class="nota">${reales.length ? "Se manda de verdad desde la cuenta elegida (y queda en Enviados). Adjuntos hasta 25 MB en total." : "Sin cuentas de correo conectadas: queda guardado solo en este equipo. Agrégalas en «Cuentas de correo»."}</p>
          <div class="hm-red-acc">
            <button type="submit" class="btn-aero" id="hmEnviar">${glifo("g-correo-nuevo", "")} Enviar correo</button>
            <button type="button" class="btn" id="hmBorrador">Guardar borrador</button>
          </div>
        </form>`;
        const ta = $("#hmTexto", cuerpo), listaAdj = $("#hmAdjLista", cuerpo);
        const pintarAdjs = () => {
          listaAdj.innerHTML = adjs.map((a, i) => `<span class="hm-adj">${glifo("g-adjunto", "")} <b>${esc(a.nombre)}</b> <small>(${esc(a.peso || "")})</small> <button type="button" data-qadj="${i}" aria-label="Quitar">×</button></span>`).join("");
        };
        pintarAdjs();
        listaAdj.addEventListener("click", e => { const q = e.target.closest("[data-qadj]"); if (q) { adjs.splice(+q.dataset.qadj, 1); pintarAdjs(); } });
        $("#hmAdjInp", cuerpo).addEventListener("change", e => {
          Array.from(e.target.files || []).forEach(f => adjs.push({ nombre: f.name, archivo: f, peso: f.size > 1048576 ? (f.size / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(f.size / 1024)) + " KB" }));
          e.target.value = "";
          pintarAdjs();
        });
        $$("[data-fmt]", cuerpo).forEach(b => b.addEventListener("click", () => {
          const ini = ta.selectionStart, fin = ta.selectionEnd, sel = ta.value.slice(ini, fin) || "texto";
          const ins = b.dataset.fmt === "b" ? "**" + sel + "**" : b.dataset.fmt === "i" ? "_" + sel + "_" : "> " + sel;
          ta.value = ta.value.slice(0, ini) + ins + ta.value.slice(fin);
          ta.focus();
        }));
        const guardar = carpeta => {
          const para = $("#hmPara", cuerpo).value.trim(), cc = $("#hmCC", cuerpo).value.trim(), asu = $("#hmAsunto", cuerpo).value.trim() || "(Sin asunto)", prio = $("#hmPrio", cuerpo).value, txt = ta.value.trim();
          if (!para) { $("#hmPara", cuerpo).focus(); return; }
          if (carpeta === "enviados" && !txt) { ta.focus(); return; }
          const ahora = Date.now();
          if (opc.borradorId && S.chats[opc.borradorId]) quitarChat(opc.borradorId);
          if (opc.hiloId && S.chats[opc.hiloId] && carpeta === "enviados") {
            S.chats[opc.hiloId].mensajes.push({ id: uid(), de: "yo", t: ahora, asunto: asu, texto: txt, adjuntos: adjs.slice() });
            if (cc) S.chats[opc.hiloId].cc = cc;
            guardarDatos();
            Ventanas.cerrar("nuevo-correo");
            abrirChat(opc.hiloId);
            toast({ titulo: "Aló! Mail", texto: "Respuesta enviada a " + para });
            return;
          }
          const cid = "mail-" + uid(), nombre = para.split("@")[0] || para;
          S.contactos[cid] = { id: cid, persona: "p-" + cid, red: "mail", con: "local", nombre, usuario: para, estado: "desconectado", mensaje: para, emoji: "✉️", fondo: "f1", historias: [] };
          S.chats[cid] = { id: cid, contacto: cid, red: "mail", con: "local", carpeta, prioridad: prio, cc: cc || undefined, noLeidos: 0, mensajes: [{ id: uid(), de: "yo", t: ahora, asunto: asu, texto: "Asunto: " + asu + "\n\n" + txt, adjuntos: adjs.slice() }] };
          guardarDatos();
          Ventanas.cerrar("nuevo-correo");
          S.carpetaCorreo = carpeta;
          irA("chats", "mail");
          abrirChat(cid);
          toast({ titulo: "Aló! Mail", texto: carpeta === "borradores" ? "Guardado en Borradores." : "Correo guardado en Enviados." });
        };
        /* de verdad: por SMTP desde la cuenta elegida */
        const mandar = async () => {
          const para = $("#hmPara", cuerpo).value.trim(), txt = ta.value.trim(), boton = $("#hmEnviar", cuerpo);
          if (!para) return $("#hmPara", cuerpo).focus();
          if (!txt) return ta.focus();
          boton.disabled = true; boton.lastChild.textContent = " Mandando…";
          const falla = (titulo, texto) => { boton.disabled = false; boton.lastChild.textContent = " Enviar correo"; toast({ titulo, texto }); };
          try { for (const a of adjs) if (!a.archivo && a.deCorreo) a.archivo = await traerAdjuntoCorreo(a.deCorreo, a); }
          catch (er) { return falla("No se pudo adjuntar", "No se pudo traer un archivo del correo original: " + er.message); }
          const archivos = adjs.filter(a => a.archivo);
          if (archivos.reduce((n, a) => n + a.archivo.size, 0) > 25 * 1048576) return falla("Aló! Mail", "Los adjuntos pasan de 25 MB.");
          try {
            const adjuntos = await Promise.all(archivos.map(async a => ({ nombre: a.nombre, tipo: a.archivo.type, datos: await leerBase64(a.archivo) })));
            await Matrix.alo("POST", "/_alo/correo/enviar", { cuenta: $("#hmDe", cuerpo).value, para, cc: $("#hmCC", cuerpo).value.trim(), asunto: $("#hmAsunto", cuerpo).value.trim() || "(Sin asunto)", texto: txt, responde_a: opc.responde || "", adjuntos });
            if (opc.borradorId && S.chats[opc.borradorId]) quitarChat(opc.borradorId);
            Ventanas.cerrar("nuevo-correo");
            toast({ titulo: "Aló! Mail", texto: "Correo enviado a " + para + " ✓" });
            setTimeout(cargarCorreo, 5000);
          } catch (er) { falla("No se pudo mandar", er.message); }
        };
        $("#hmForm", cuerpo).addEventListener("submit", e => { e.preventDefault(); if ($("#hmDe", cuerpo)) mandar(); else guardar("enviados"); });
        $("#hmBorrador", cuerpo).addEventListener("click", () => guardar("borradores"));
      }
    });
  }

  function vistasDe(chatId) {
    return Array.from(S.vistasChat).filter(v => {
      if (!v.cont.isConnected) { S.vistasChat.delete(v); return false; }
      return v.chatId === chatId || Unir.misma(v.chatId, chatId);
    });
  }
  function autoAlto(ta) { ta.style.height = "44px"; ta.style.height = Math.min(ta.scrollHeight + 2, 140) + "px"; }

  /* 0.9.10 · unidos: una pestaña por app con SUS mensajes, y «Todas» para verlos juntos. La que eliges es también por donde sale lo que escribes */
  function pestanasApps(v) {
    const l = Unir.vivos(v.chatId); let e = $(".c-apps", v.cont); if (l.length < 2) { if (e) e.remove(); v.todas = false; return; }
    if (v.todas == null) v.todas = !!Almacen.leer("unidosTodas", {})[Unir.cabeza(v.chatId)];
    const h = [`<button type="button" role="tab" data-app="todas" aria-selected="${v.todas}">Todas</button>`].concat(l.map(x => { const n = S.chats[x].noLeidos || 0, rep = l.filter(y => S.chats[y].red === S.chats[x].red).length > 1; return `<button type="button" role="tab" data-app="${esc(x)}" aria-selected="${!v.todas && x === v.chatId}">${icoRed(S.chats[x].red, false)} ${esc(red(S.chats[x].red).nombre)}${rep ? " · " + esc((S.contactos[S.chats[x].contacto] || {}).nombre || "") : ""}${n && x !== v.chatId ? `<i>${n}</i>` : ""}</button>`; })).join("");
    if (!e) { e = nodo('<div class="c-apps" role="tablist" aria-label="Por app"></div>'); $(".c-msjs", v.cont).before(e); e.addEventListener("click", ev => { const b = ev.target.closest("[data-app]"); if (!b) return; const t = b.dataset.app === "todas", k = Unir.cabeza(v.chatId), g = Almacen.leer("unidosTodas", {}); if (t) g[k] = 1; else delete g[k]; Almacen.escribir("unidosTodas", g); if (t) { v.todas = true; v.alFinal = true; return pintarMensajes(v); } if (b.dataset.app === v.chatId) { v.todas = false; v.alFinal = true; return pintarMensajes(v); } cambiarApp(v, b.dataset.app); }); }
    if (e._h !== h) { e._h = h; e.innerHTML = h; }
    const por = $("[data-a=por]", v.cont); if (por) { const v2 = Unir.aTodas(v.chatId); por.classList.toggle("varias", v2); $("b", por).textContent = v2 ? "todas (" + l.length + ")" : red(S.chats[v.chatId].red).nombre; }
  }

  function pintarMensajes(v) {
    const ch = S.chats[v.chatId], caja = $(".c-msjs", v.cont);
    if (!ch || !caja) return;
    const c0 = S.contactos[ch.contacto] || {}, c = c0, at = S.prefs.atajos;
    let html = "", g = null, dia = null;
    const cerrar = () => { if (g) { html += g.html + "</div></div>"; g = null; } };
    /* los chats largos (WhatsApp) se pintan de a 200: el resto aparece con "Ver mensajes anteriores" */
    pestanasApps(v); const juntos = v.todas ? Unir.mensajes(ch.id) : null, todos = juntos || ch.mensajes.map(m => [m, ch]), ch0 = ch;
    const cuantos = v.cuantos || 200, desde = Math.max(0, todos.length - cuantos);
    const real = ch.con === "matrix";
    if (desde > 0) html += `<button type="button" class="c-anteriores" data-anteriores>Ver mensajes anteriores (${desde})</button>`;
    else if (real && Matrix.hayAnteriores(ch)) html += `<button type="button" class="c-anteriores" data-anteriores="servidor">${v.trayendo ? "Trayendo mensajes anteriores…" : "Ver mensajes anteriores"}</button>`;
    todos.slice(desde).forEach(([m, ch]) => {
      const c = ch === ch0 ? c0 : S.contactos[ch.contacto] || c0;
      if (S.ocultos.has(m.id)) return;
      const d = new Date(m.t).toDateString();
      if (d !== dia) { cerrar(); dia = d; html += `<div class="c-dia">${esc(etiquetaDia(m.t))}</div>`; }
      if (m.tipo === "zumbido" || m.tipo === "sistema") {
        cerrar();
        const txt = m.tipo === "zumbido" ? (m.de === "yo" ? "Enviaste un zumbido." : esc(nombreAutor(m, c)) + " te envió un zumbido.") : esc(m.texto);
        html += `<div class="sistema ${m.tipo}">${m.tipo === "zumbido" ? glifo("g-zumbido") : ""}<span>${txt}</span>${m.llamada && m.de !== "yo" && numeroWa(ch, c) ? `<button type="button" class="btn sis-llamar" data-devolver="${m.llamada}">Devolver</button>` : ""}<small>${esc(soloHora(m.t))}</small></div>`;
        return;
      }
      if (!g || g.de !== m.de || g.ch !== ch || m.t - g.t > 5 * 60000) {
        cerrar();
        const nomG = nombreAutor(m, c), enGrupo = c && c.grupo && m.de !== "yo", fotoG = enGrupo && real ? Matrix.fotoDe(ch.id, m.de, u => $$(`.g-av[data-av="${CSS.escape(m.de)}"] .av-foto`).forEach(x => { x.innerHTML = `<img src="${esc(u)}" alt="">`; })) : "";
        g = { de: m.de, t: m.t, ch, html: `<div class="grupo ${m.de === "yo" ? "yo" : "el"}${enGrupo ? " de-grupo" : ""}"${enGrupo ? ` style="--pc:${colorPersona(m.de === "el" ? nomG : m.de)}"` : ""}>${enGrupo ? `<span class="g-av" data-av="${esc(m.de)}" aria-hidden="true">${avatarHtml({ nombre: nomG.replace(/^~/, ""), foto: fotoG }, 30, { titulo: false, punto: false })}</span>` : ""}<div class="g-quien">${c && c.grupo && real && /^@/.test(m.de) ? `<button type="button" class="g-hablar" data-hablar="${esc(m.de)}" data-nombre="${esc(nombreAutor(m, c))}" title="Hablar con ${esc(nombreAutor(m, c))}">${esc(nombreAutor(m, c))}</button>` : `<b>${esc(nombreAutor(m, c))}</b>`} dice:</div><div class="g-msjs">` };
      }
      g.t = m.t;
      const ci = m.cita;
      const cita = ci ? `<span class="cita-est">${ci.red ? icoRed(ci.red) : ""}<span>${m.de === "yo" ? "Respondiste a su estado" : "Respondió a tu estado"}: ${previaHtml(((ci.foto ? "📷 Foto " : "") + (ci.emoji || "") + " " + (ci.texto || "")).trim(), false)}</span></span>` : "";
      const pegado = m.comp && !m.borrado ? Compartido.html(m, icoRed(ch.red), id => (S.misHistorias.find(h => h.id === ch.red + ":" + id || (h.enRed || {})[ch.red] === ch.red + ":" + id) || {}).foto || "") : "";
      const estado = m.noLlego || m.error ? "" : m.enCola ? (S.conectores.matrix && S.conectores.matrix.ok ? " · se cortó: sale sola en un ratito" : " · sale cuando vuelva tu PC") : m.pendiente ? " · enviando…" : "", falla = (m.noLlego || m.error) && m.de === "yo" && !m.borrado ? `<span class="m-falla"><span title="${esc(m.noLlego || m.porque || "")}">⚠ No salió.${m.noLlego && /renuev/i.test(m.noLlego) ? " " + esc(m.noLlego) : ""}</span><button type="button" data-reenviar="${esc(m.id)}">Mándalo de nuevo</button></span>` : "";
      const cuerpo = m.borrado ? '<span class="borrado">🚫 Se eliminó este mensaje</span>'
        : m.avisoRed ? AvisosRed.html(m.avisoRed, m.id) : (m.lugar ? Mapa.tarjeta(m) : "") + medioHtml(m) + (m.texto && !(m.comp && m.comp.solo) ? (m.enlace ? `<a href="${esc(m.enlace)}" target="_blank" rel="noopener">${textoAHtml(m.texto, false)}</a>` : textoAHtml(m.texto, at)) : "");
      const acc = real && !m.borrado && /^\$/.test(m.id) ? `<button type="button" class="b-acc" data-acc="${esc(m.id)}" aria-label="Opciones del mensaje" title="Reaccionar, responder, editar, borrar…">${glifo("g-engranaje", "")}</button>` : "";
      const clases = (!ci && !m.comp && !m.media && !m.borrado && soloEmoji(m.texto, at) ? " solo-emo" : "") + (m.error ? " error" : "") + (m.avisoRed ? " aviso-red" : m.aviso ? " aviso-puente" : "") + (m.media || m.lugar ? " con-medio" : "") + (m.borrado ? " es-borrado" : "");
      g.html += `<div class="burbuja${clases}" data-id="${esc(m.id)}"${juntos ? ` data-ch="${esc(ch.id)}"` : ""}>${acc}<span class="txt">${cita}${m.comp && m.comp.que === "enlace" ? "" : pegado}${m.responde ? citaRespuesta(ch, m.responde, c) : ""}${cuerpo}${m.comp && m.comp.que === "enlace" ? pegado : ""}</span><span class="hora">${juntos ? icoRed(ch.red, false) : ""}${m.editado ? "editado · " : ""}${esc(soloHora(m.t))}${estado}</span>${falla}${reaccionesHtml(m, c)}</div>`;
    });
    cerrar();
    if (!ch.mensajes.length) html = real && ch.red !== "alo" && cargaActiva()
      ? `<div class="c-cargando-chat"><span class="vista-progreso lenta"><i></i></span><b>Este chat todavía se está cargando…</b><small>${esc(red(ch.red).nombre)} manda el historial de a poco. Los mensajes aparecen solos aquí: no tienes que hacer nada.</small></div>`
      : `<div class="sistema">Aquí empieza tu conversación con ${esc(c.nombre)}.</div>`;
    /* si estabas leyendo más arriba, no se te mueve la pantalla cuando llega algo */
    if (caja._html === html && caja.childElementCount) return;
    const abajo = caja.scrollHeight - caja.scrollTop - caja.clientHeight < 80 || !caja.childElementCount;
    const antes = caja.scrollHeight - caja.scrollTop;
    caja.innerHTML = html;
    caja._html = html;
    /* solo lo recién llegado entra con animación (antes todo el chat parpadeaba con cada mensaje) */
    const n = todos.length;
    if (v.n != null && n > v.n) { const ult = caja.querySelector(".grupo:last-of-type") || [...caja.querySelectorAll(".grupo")].pop(); if (ult) ult.classList.add("entra"); }
    v.n = n;
    activarMedios(caja);
    caja.style.scrollBehavior = "auto";
    caja.scrollTop = abajo || v.alFinal ? caja.scrollHeight : caja.scrollHeight - antes;
    v.alFinal = false;
    caja.style.scrollBehavior = "";
  }

  /* ---------- fotos, videos, audios y archivos dentro del chat ---------- */
  const pesoBonito = n => n > 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : n > 1024 ? Math.round(n / 1024) + " KB" : n ? n + " B" : "";
  const duracion = ms => { const s = Math.round((ms || 0) / 1000); return s ? " · " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : ""; };
  function medioHtml(m) {
    const d = m.media;
    if (!d) return "";
    /* 0.9.5: de los reels de antes Instagram manda solo la foto. Se ve con su ▶, y al tocarla llega el video */
    if (d.tipo === "imagen" && ((m.comp && m.comp.ver && m.comp.reel) || (m.pide && m.pide.media_type === "video"))) {
      const k = Math.min(1, 264 / (d.w || 200), 340 / (d.h || 340)), li = d.local || Matrix.medioListo(d.mxc) || "";
      return `<button type="button" class="m-medio m-video" data-ver-aqui="${esc(m.id)}" style="--an:${Math.max(150, Math.round((d.w || 200) * k))}px;--al:${Math.max(120, Math.round((d.h || 340) * k))}px"><img class="mv-mini" ${li ? `src="${esc(li)}"` : `data-mxc="${esc(d.mxc)}"`} alt=""><span class="m-play">▶</span><span class="mv-txt">${m.comp && m.comp.reel ? "Reel" : "Historia"}</span></button>`;
    }
    const src = d.local || (d.mxc && Matrix.medioListo(d.mxc)) || "";
    if (d.tipo === "imagen" || d.tipo === "sticker") {
      const max = d.tipo === "sticker" ? 140 : 240;
      let w = d.w || 220, h = d.h || 160;
      const k = Math.min(1, max / w, (max + 40) / h);
      w = Math.round(w * k); h = Math.round(h * k);
      return `<img class="m-img${d.tipo === "sticker" ? " m-sticker" : ""}" ${src ? `src="${esc(src)}"` : `data-mxc="${esc(d.mxc)}"`} data-full="${esc(d.mxc || "")}" alt="${esc(d.nombre || "Foto")}" width="${w}" height="${h}" decoding="async">`;
    }
    const nom = esc(d.nombre || "archivo");
    if (d.tipo === "video" && d.gif) { /* los GIF de WhatsApp e Instagram son videos mudos: aquí se mueven solos, como allá */
      const k = Math.min(1, 240 / (d.w || 240), 280 / (d.h || 180)), li = d.local || Matrix.medioListo(d.mxc) || "";
      return `<video class="m-gif" ${li ? `src="${esc(li)}"` : `data-mxcv="${esc(d.mxc)}"`} width="${Math.round((d.w || 240) * k)}" height="${Math.round((d.h || 180) * k)}" muted loop playsinline${matchMedia("(prefers-reduced-motion: reduce)").matches ? " controls" : " autoplay"} aria-label="GIF"></video>`;
    }
    if (d.tipo === "video") {
      const cuadro = portadas.get(d.mxc || d.local), mini = typeof cuadro === "string" ? cuadro : d.mini && (Matrix.medioListo(d.mini) || ""), k = Math.min(1, 264 / (d.w || 264), 300 / (d.h || 168)), an = Math.round((d.w || 264) * k), al = Math.round((d.h || 168) * k);
      return `<button type="button" class="m-medio m-video" data-video="${esc(m.id)}" style="--an:${Math.max(150, an)}px;--al:${Math.max(96, al)}px"${typeof cuadro === "string" ? "" : ` data-portada="${esc(d.mxc || d.local || "")}"`}><img class="mv-mini" ${mini ? `src="${esc(mini)}"` : d.mini ? `data-mxc="${esc(d.mini)}"` : "hidden"} alt=""><span class="m-play">▶</span><span class="mv-txt">Video${esc(duracion(d.dur))}</span></button>`;
    }
    if (d.tipo === "audio") return vozHtml(m);
    return `<button type="button" class="m-medio m-archivo" data-bajar="${esc(d.mxc)}" data-nombre="${nom}">${glifo("g-adjunto", "")}<span>${nom}</span><small>${esc(pesoBonito(d.tam))}</small></button>`;
  }
  /* notas de voz y audios: botón, la onda (la que manda WhatsApp, o una inventada con el id) y la velocidad */
  function vozHtml(m) {
    const d = m.media, n = 36;
    let onda = d.onda && d.onda.length ? d.onda : null;
    if (!onda) { let h = 0; const k = String(d.mxc || m.id); onda = Array.from({ length: n }, (x, i) => { h = (h * 31 + k.charCodeAt(i % k.length) + i) >>> 0; return 200 + (h % 700); }); }
    const barras = Array.from({ length: n }, (x, i) => onda[Math.floor(i * onda.length / n)] || 0);
    const max = Math.max(1, ...barras);
    const sonando = voz.id === m.id;
    return `<span class="m-voz${d.voz ? " es-voz" : ""}${sonando && !voz.a.paused ? " sonando" : ""}" data-voz="${esc(m.id)}"><button type="button" class="mv-play" data-voz-play aria-label="Reproducir">${sonando && !voz.a.paused ? "❚❚" : "▶"}</button>
      <span class="mv-onda" data-voz-onda>${barras.map(b => `<i style="height:${Math.round(18 + 82 * b / max)}%"></i>`).join("")}</span>
      <span class="mv-t">${esc(Medios.minutos(sonando ? voz.a.currentTime * 1000 : d.dur || 0))}</span><button type="button" class="mv-vel" data-voz-vel title="Velocidad">${voz.vel}×</button>${d.voz ? '<span class="mv-mic" title="Nota de voz">🎤</span>' : ""}</span>`;
  }
  /* un solo reproductor para las notas de voz (si pones otra, la anterior se detiene) */
  const voz = { a: new Audio(), id: null, chat: null, vel: 1 };
  voz.a.preload = "auto";
  voz.a.addEventListener("play", () => Reproductor.callar(true)); /* tu música se calla mientras escuchas un audio */
  ["pause", "ended"].forEach(x => voz.a.addEventListener(x, () => setTimeout(() => { if (voz.a.paused) Reproductor.callar(false); }, 700)));
  ["timeupdate", "play", "pause", "ended"].forEach(t => voz.a.addEventListener(t, () => {
    const el = voz.id && $$(`.m-voz[data-voz="${CSS.escape(voz.id)}"]`);
    (el || []).forEach(x => {
      const d = voz.a.duration || 0, p = d ? voz.a.currentTime / d : 0, bs = x.querySelectorAll(".mv-onda i");
      bs.forEach((b, i) => b.classList.toggle("on", i / bs.length < p));
      x.classList.toggle("sonando", !voz.a.paused);
      x.querySelector(".mv-play").textContent = voz.a.paused ? "▶" : "❚❚";
      x.querySelector(".mv-t").textContent = Medios.minutos((voz.a.paused && !voz.a.currentTime ? d : voz.a.currentTime) * 1000);
    });
    if (t === "ended") { voz.a.currentTime = 0; siguienteVoz(); }
  }));
  /* como WhatsApp: al terminar una nota de voz, sigue la siguiente que no has escuchado */
  function siguienteVoz() {
    const ch = S.chats[voz.chat];
    if (!ch) return;
    const i = ch.mensajes.findIndex(m => m.id === voz.id), sig = ch.mensajes.slice(i + 1).find(m => m.media && m.media.tipo === "audio" && m.media.voz && m.de !== "yo");
    if (sig && i >= 0) tocarVoz(voz.chat, sig.id);
  }
  async function tocarVoz(chatId, id, en) {
    const ch = S.chats[chatId], m = ch && ch.mensajes.find(x => x.id === id);
    if (!m || !m.media) return;
    if (voz.id === id) { if (en == null) { if (voz.a.paused) voz.a.play().catch(() => {}); else voz.a.pause(); } else if (voz.a.duration) voz.a.currentTime = en * voz.a.duration; return; }
    voz.a.pause();
    const url = m.media.local || (m.media.mxc && await Matrix.bajarMedio(m.media.mxc));
    if (!url) return toast({ titulo: "No se pudo abrir", texto: "El audio no se pudo bajar del servidor." });
    voz.id = id; voz.chat = chatId;
    voz.a.src = url; voz.a.playbackRate = voz.vel;
    if (en != null) voz.a.addEventListener("loadedmetadata", () => { voz.a.currentTime = en * voz.a.duration; }, { once: true });
    voz.a.play().catch(() => {});
  }

  /* las fotos se bajan recién cuando se ven en pantalla (los chats con muchas fotos no se ponen lentos) */
  const miradores = new WeakMap();
  function activarMedios(caja) {
    Mapa.activar(caja);
    $$("video[data-mxcv]", caja).forEach(x => { const m = x.dataset.mxcv; x.removeAttribute("data-mxcv"); Matrix.bajarMedio(m).then(u => { if (u) { x.src = u; if (x.autoplay) x.play().catch(() => {}); } }); });
    const imgs = $$("img[data-mxc],[data-portada]", caja);
    if (!imgs.length) return;
    /* cada ventana necesita el suyo: uno de la principal no ve lo que pasa en las de afuera */
    const vista = vistaDe(caja); let mirador = miradores.get(vista);
    if (!mirador && "IntersectionObserver" in vista) miradores.set(vista, mirador = new vista.IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      mirador.unobserve(e.target);
      if (e.target.dataset.portada) pedirPortada(e.target); else cargarImg(e.target);
    }), { rootMargin: "300px" }));
    imgs.forEach(i => (mirador ? mirador.observe(i) : i.dataset.portada ? pedirPortada(i) : cargarImg(i)));
  }
  /* 0.9 · la portada de un video: un cuadro del mismo video (se piden solo los pedacitos que hacen falta). De a dos a la vez */
  const portadas = new Map(), colaPortadas = [];
  let sacando = 0;
  function pedirPortada(b) {
    const k = b.dataset.portada;
    if (!k || portadas.has(k)) return ponerPortada(k);
    portadas.set(k, null); colaPortadas.push(k); sacarPortada();
  }
  function ponerPortada(k) { const u = portadas.get(k); if (u) $$(`.m-video[data-portada="${CSS.escape(k)}"]`).forEach(b => { const i = $(".mv-mini", b); i.removeAttribute("data-mxc"); i.hidden = false; i.src = u; b.removeAttribute("data-portada"); }); }
  async function sacarPortada() {
    if (sacando >= 2 || !colaPortadas.length) return;
    sacando++;
    const k = colaPortadas.shift(), v = document.createElement("video");
    try {
      Object.assign(v, { muted: true, preload: "auto", playsInline: true, crossOrigin: "anonymous", src: /^mxc:/.test(k) ? Matrix.medioListo(k) || Matrix.direccionMedio(k) : k });
      const espera = (ev, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error("tope")), ms); v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true }); v.addEventListener("error", () => { clearTimeout(t); no(new Error("video")); }, { once: true }); });
      await espera("loadeddata", 20000);
      const en = Math.min(1, (v.duration || 2) / 3); /* el primer cuadro suele ser negro */
      if (en > 0.05) { const s = espera("seeked", 12000); v.currentTime = en; await s; }
      const e = Math.min(1, 528 / v.videoWidth), c = document.createElement("canvas");
      c.width = Math.round(v.videoWidth * e); c.height = Math.round(v.videoHeight * e);
      c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
      const f = await new Promise(ok => c.toBlob(ok, "image/jpeg", .82));
      if (f) { portadas.set(k, URL.createObjectURL(f)); ponerPortada(k); }
    } catch (e) { /* este equipo no sabe leer ese video: queda la foto chica que mandó la red */ }
    v.removeAttribute("src"); v.load();
    sacando--; sacarPortada();
  }
  function cargarImg(img) {
    const mxc = img.dataset.mxc;
    if (!mxc) return;
    Matrix.bajarMedio(mxc).then(url => { if (url) { img.src = url; img.removeAttribute("data-mxc"); } else img.classList.add("m-falla"); });
  }
  function citaRespuesta(ch, id, c) {
    const o = ch.mensajes.find(x => x.id === id);
    const quien = o ? (o.de === "yo" ? "Tú" : nombreAutor(o, c)) : "Mensaje";
    return `<span class="m-resp" data-ir-a="${esc(id)}"><b>${esc(quien)}</b><span>${o ? previaHtml(textoCorto(o), false) : "Un mensaje anterior"}</span></span>`;
  }
  function reaccionesHtml(m, c) {
    const r = m.reacciones;
    if (!r) return "";
    const ok = Object.entries(r).filter(([, l]) => l.length);
    if (!ok.length) return "";
    return `<span class="reacs">${ok.map(([k, l]) => {
      const quienes = l.map(x => (x.de === "yo" ? "Tú" : nombreAutor({ de: x.de, nombre: x.nombre }, c))).join(", ");
      return `<button type="button" class="reac${l.some(x => x.de === "yo") ? " mia" : ""}" data-reac="${esc(k)}" data-msg="${esc(m.id)}" title="${esc(quienes)}">${emoHtml(k)}${l.length > 1 ? `<small>${l.length}</small>` : ""}</button>`;
    }).join("")}</span>`;
  }

  function clicEnMensajes(v, e) {
    /* contactos unidos: el mensaje puede ser de otra de sus apps */
    const suyo = e.target.closest("[data-ch]"); if (suyo && suyo.dataset.ch !== v.chatId && S.chats[suyo.dataset.ch]) v = Object.assign(Object.create(v), { chatId: suyo.dataset.ch, deOtra: v });
    const ch = S.chats[v.chatId];
    if (!ch) return;
    const t = e.target;
    if (t.closest("[data-anteriores]")) {
      const caja = $(".c-msjs", v.cont), alto = caja.scrollHeight, ch = S.chats[v.chatId];
      if (t.closest("[data-anteriores]").dataset.anteriores !== "servidor") { v.cuantos = (v.cuantos || 200) + 200; pintarMensajes(v); caja.scrollTop = caja.scrollHeight - alto; return; }
      if (v.trayendo || !ch) return;
      v.trayendo = true; pintarMensajes(v);
      Matrix.anteriores(ch).then(n => { v.cuantos = (v.cuantos || 200) + n; }).catch(e => anotarError("mensajes anteriores: " + e.message))
        .finally(() => { v.trayendo = false; const a2 = caja.scrollHeight; pintarMensajes(v); caja.scrollTop = caja.scrollHeight - a2 + caja.scrollTop; });
      return;
    }
    const img = t.closest(".m-img");
    if (img && !img.classList.contains("m-sticker")) { const b = img.closest(".burbuja"), mi = b && ch.mensajes.find(x => x.id === b.dataset.id); return b && (mi && mi.pide ? verAqui(v.chatId, mi.id) : abrirMedioDe(v.chatId, b.dataset.id)); }
    const ha = t.closest("[data-hablar]");
    if (ha) return hablarCon(ha.dataset.hablar, ha.dataset.nombre);
    const dev = t.closest("[data-devolver]");
    if (dev) return llamar(v.chatId, dev.dataset.devolver === "video");
    const lug = t.closest("[data-lugar]");
    if (lug) { if (t.closest(".mp-credito")) return; const m = ch.mensajes.find(x => x.id === lug.dataset.lugar); return m && Mapa.ver(m.lugar, m.de === "yo" ? "" : nombreAutor(m, S.contactos[ch.contacto])); }
    const vig = t.closest("[data-ver-ig]");
    if (vig) return llamarIg(v.chatId, false, true); /* la ventana de Instagram de Aló!, en ese chat */
    const va = t.closest("[data-ver-aqui]");
    if (va) return verAqui(v.chatId, va.dataset.verAqui);
    const cp = t.closest("[data-cmp]");
    if (cp) { const m = ch.mensajes.find(x => x.id === cp.dataset.cmp), i = $("img", cp); return m && Visor.fotos([{ nombre: m.comp.frase, mime: "image/jpeg", url: i ? i.src : "", traer: () => Matrix.bajarMedio(m.comp.foto) }], 0); }
    const vid = t.closest("[data-video]");
    if (vid) return abrirMedioDe(v.chatId, vid.dataset.video);
    const vz = t.closest("[data-voz]");
    if (vz) {
      if (t.closest("[data-voz-vel]")) { voz.vel = { 1: 1.5, 1.5: 2, 2: 1 }[voz.vel] || 1; voz.a.playbackRate = voz.vel; $$("[data-voz-vel]").forEach(b => { b.textContent = voz.vel + "×"; }); return; }
      const onda = t.closest("[data-voz-onda]");
      if (onda) { const r = onda.getBoundingClientRect(); return tocarVoz(v.chatId, vz.dataset.voz, Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); }
      return tocarVoz(v.chatId, vz.dataset.voz);
    }
    const baj = t.closest("[data-bajar]");
    if (baj) {
      Matrix.bajarMedio(baj.dataset.bajar).then(url => {
        if (!url) return toast({ titulo: "No se pudo bajar", texto: "El archivo no se pudo bajar del servidor." });
        const a = document.createElement("a");
        a.href = url; a.download = baj.dataset.nombre || "archivo"; docActivo().body.appendChild(a); a.click(); a.remove();
      });
      return;
    }
    const re = t.closest("[data-reenviar]");
    if (re) { e.stopPropagation(); const b = re.closest("[data-ch]"), q = S.chats[(b && b.dataset.ch) || v.chatId], x = q && q.mensajes.find(y => y.id === re.dataset.reenviar); re.disabled = true; if (x) reenviar(v, q, x); return; }
    const reac = t.closest("[data-reac]");
    if (reac) return alternarReaccion(ch, reac.dataset.msg, reac.dataset.reac);
    const ir = t.closest("[data-ir-a]");
    if (ir) { const b = $(`.burbuja[data-id="${CSS.escape(ir.dataset.irA)}"]`, v.cont); if (b) { b.scrollIntoView({ block: "center", behavior: "smooth" }); b.classList.add("resaltada"); setTimeout(() => b.classList.remove("resaltada"), 1400); } return; }
    const acc = t.closest("[data-acc]");
    if (acc) { e.stopPropagation(); return menuMensaje(v, acc.dataset.acc, acc); }
  }

  /* el menú de un mensaje: reaccionar, responder, borrar */
  const REACCIONES = ["❤️", "😂", "👍", "😮", "😢", "🙏", "🔥", "👏", "🎉", "💀"];
  /* las de siempre, y si usas otras seguido, esas van primero */
  const misReacciones = () => { const u = Object.entries(Almacen.leer("reacUsadas", {})).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 4); return [...new Set(u.concat(REACCIONES))].slice(0, esMovil() ? 7 : 10); };
  function reaccionarCon(ch, id, e) { const u = Almacen.leer("reacUsadas", {}); u[e] = (u[e] || 0) + 1; Almacen.escribir("reacUsadas", u); return alternarReaccion(ch, id, e); }
  function menuMensaje(v, id, boton) {
    cerrarMenus();
    const ch = S.chats[v.chatId], m = ch && ch.mensajes.find(x => x.id === id);
    if (!m) return;
    const menu = nodo(`<div class="menu menu-msj" role="menu"><div class="mm-reacs">${misReacciones().map(r => `<button type="button" data-r="${esc(r)}" aria-label="Reaccionar con ${esc(r)}">${emoHtml(r)}</button>`).join("")}<button type="button" class="mm-mas" data-r-mas aria-label="Reaccionar con otro" title="Cualquier otro">＋</button></div>
      <button type="button" role="menuitem" data-m="responder">↩ Responder</button>${m.texto ? '<button type="button" role="menuitem" data-m="copiar">📋 Copiar texto</button>' : ""}
      ${m.de === "yo" && m.texto && !m.media && m.tipo !== "zumbido" ? '<button type="button" role="menuitem" data-m="editar">✏️ Editar</button>' : ""}
      ${m.media && m.media.tipo !== "sticker" ? '<button type="button" role="menuitem" data-m="guardar">💾 Guardar</button>' : ""}${m.media && m.media.tipo === "audio" ? '<button type="button" role="menuitem" data-m="wav">💾 Guardar como WAV</button>' : ""}
      ${m.media && (m.media.tipo === "sticker" || m.media.gif) ? '<button type="button" role="menuitem" data-m="sticker">🏷️ Guardar en mis stickers</button>' : m.media && m.media.tipo === "imagen" ? '<button type="button" role="menuitem" data-m="crear">✂️ Hacer un sticker</button>' : ""}
      ${m.media && m.media.tipo === "audio" && !m.media.voz ? '<button type="button" role="menuitem" data-m="musica">🎵 Agregar a Tu música</button>' : ""}<button type="button" role="menuitem" data-m="ocultar">🙈 Eliminar para mí</button>${m.de === "yo" ? '<button type="button" role="menuitem" data-m="borrar">🗑 Eliminar para todos</button>' : ""}</div>`);
    docActivo().body.appendChild(menu);
    const r = boton.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = Math.max(6, Math.min(docActivo().defaultView.innerWidth - w - 6, r.left - w / 2)) + "px";
    menu.style.top = (r.top - h - 6 > 6 ? r.top - h - 6 : r.bottom + 6) + "px";
    menu.addEventListener("click", ev => {
      const b = ev.target.closest("button");
      if (!b) return;
      if ("rMas" in b.dataset) { ev.stopPropagation(); const s = selectorEmo(); s.classList.add("en-menu"); $$(":scope > :not(.mm-reacs)", menu).forEach(x => x.remove()); menu.appendChild(s); s.addEventListener("click", x => { const y = x.target.closest("[data-e]"); if (!y) return; x.stopPropagation(); cerrarMenus(); reaccionarCon(ch, id, y.dataset.e); }); const q = menu.getBoundingClientRect(), W = docActivo().defaultView; menu.style.left = Math.max(6, Math.min(W.innerWidth - q.width - 6, q.left)) + "px"; menu.style.top = Math.max(6, Math.min(W.innerHeight - q.height - 6, q.top)) + "px"; return; }
      if (b.closest(".emo-panel")) return;
      cerrarMenus();
      if (b.dataset.r) return reaccionarCon(ch, id, b.dataset.r);
      /* responder o editar algo que llegó por otra de sus apps: se sigue por esa */
      if (v.deOtra && /^(responder|editar)$/.test(b.dataset.m)) v = cambiarApp(v.deOtra, ch.id);
      if (b.dataset.m === "responder") return responderA(v, m);
      if (b.dataset.m === "crear") return Promise.resolve(m._archivo || bajarBlob(m.media.mxc)).then(bl => Creador.abrir(bl, s => enviarSticker(Object.assign({}, v, { chatId: ch.id }), { archivo: s, nuevo: true }))).catch(er => toast({ titulo: "No se pudo abrir la foto", texto: er.message }));
      if (b.dataset.m === "copiar") { try { navigator.clipboard.writeText(m.texto); } catch (e) { /* sin portapapeles */ } return; }
      if (b.dataset.m === "editar") return editarEn(v, m);
      if (b.dataset.m === "ocultar") { S.ocultos.add(id); Almacen.escribir("ocultos", [...S.ocultos].slice(-3000)); return actualizar(ch.id); }
      if (b.dataset.m === "sticker" && m.media.tipo !== "sticker") return bajarBlob(m.media.mxc).then(bl => guardarSticker(bl, m.media.mime || bl.type)).then(() => toast({ titulo: "GIF guardado", texto: "Quedó como sticker en 🏷️ Stickers.", dura: 2500 }), e => toast({ titulo: "No se pudo guardar", texto: e.message }));
      if (b.dataset.m === "sticker") { stickerVisto(m.media); Almacen.escribir("stickers", S.stickers); return toast({ titulo: "Sticker guardado", texto: "Está en 🏷️ Stickers, para mandarlo cuando quieras.", dura: 2500 }); }
      if (b.dataset.m === "musica") return bajarBlob(m.media.mxc).then(bl => Reproductor.agregarUna(new File([bl], m.media.nombre || "cancion.mp3", { type: bl.type || m.media.mime }))).catch(er => toast({ titulo: "No se pudo agregar", texto: er.message }));
      if (b.dataset.m === "guardar" || b.dataset.m === "wav") {
        const d = m.media, base = String(d.nombre || "archivo").replace(/\.[a-z0-9]{2,5}$/i, "");
        return Promise.resolve(d.local || Matrix.bajarMedio(d.mxc)).then(u => u && fetch(u)).then(r => r && r.blob()).then(bl => {
          if (!bl) throw new Error("No se pudo bajar");
          if (b.dataset.m === "wav") return Medios.decodificar(bl).then(a => Medios.guardar(Medios.wav(a), base + ".wav"));
          const ex = (bl.type.split("/")[1] || "").split(";")[0].replace("jpeg", "jpg").replace("quicktime", "mov");
          Medios.guardar(bl, /\.[a-z0-9]{2,5}$/i.test(d.nombre || "") ? d.nombre : base + (ex ? "." + ex : ""));
        }).catch(err => toast({ titulo: "No se pudo guardar", texto: err.message || "" }));
      }
      if (b.dataset.m === "borrar" && confirm("¿Eliminar este mensaje para todos?")) {
        Matrix.borrar(ch, id).then(() => borrarMensaje(ch.id, id)).catch(err => toast({ titulo: "No se pudo eliminar", texto: err.message || "Revisa la conexión." }));
      }
    });
  }
  function alternarReaccion(ch, id, emoji) {
    const m = ch.mensajes.find(x => x.id === id);
    if (!m) return;
    const mia = ((m.reacciones || {})[emoji] || []).find(x => x.de === "yo");
    if (mia) {
      m.reacciones[emoji] = m.reacciones[emoji].filter(x => x !== mia);
      actualizar(ch.id);
      if (mia.ev && /^\$/.test(mia.ev)) Matrix.borrar(ch, mia.ev).catch(() => {});
      return;
    }
    reaccion(ch.id, id, emoji, "yo", "tmp-" + uid());
    Matrix.reaccionar(ch, id, emoji).then(r => { const x = ((m.reacciones || {})[emoji] || []).find(y => y.de === "yo"); if (x && r && r.event_id) { x.ev = r.event_id; S.evReac[r.event_id] = { chatId: ch.id, msgId: id, key: emoji }; } })
      .catch(err => { m.reacciones[emoji] = (m.reacciones[emoji] || []).filter(x => x.de !== "yo"); actualizar(ch.id); toast({ titulo: "No se pudo reaccionar", texto: err.message || "Revisa la conexión." }); });
  }
  /* editar: el texto vuelve a la cajita y al mandarlo se cambia (WhatsApp deja editar hasta 15 minutos después) */
  function editarEn(v, m) {
    v.respondiendo = null; v.editando = m.id;
    const barra = $(".c-responde", v.cont), ta = $("textarea", v.cont);
    barra.innerHTML = `<span><b><i class="lapiz-vivo">✏️</i> Editando tu mensaje</b> ${previaHtml(textoCorto(m), false)}</span><button type="button" aria-label="No editar">×</button>`;
    barra.hidden = false;
    barra.classList.add("editando");
    $("button", barra).onclick = () => { v.editando = null; barra.hidden = true; barra.classList.remove("editando"); ta.value = ""; autoAlto(ta); };
    ta.value = m.texto; autoAlto(ta); ta.focus();
  }
  function responderA(v, m) {
    const ch = S.chats[v.chatId], c = S.contactos[ch.contacto] || {};
    v.editando = null;
    v.respondiendo = m.id;
    $(".c-responde", v.cont).classList.remove("editando");
    const barra = $(".c-responde", v.cont);
    barra.innerHTML = `<span><b>Respondiendo a ${esc(m.de === "yo" ? "ti" : nombreAutor(m, c))}</b> ${previaHtml(textoCorto(m), false)}</span><button type="button" aria-label="No responder">×</button>`;
    barra.hidden = false;
    $("button", barra).onclick = () => { v.respondiendo = null; barra.hidden = true; };
    const ta = $("textarea", v.cont);
    if (ta) ta.focus();
  }
  function verFoto(url, alt) { Visor.fotos([{ url, nombre: alt || "Foto" }], 0); }
  /* 0.9.5 · lo que Instagram no soltó a la primera: se le pide de nuevo al tocarlo. Llega como una corrección del mensaje y queda en el chat */
  async function verAqui(chatId, id) {
    const ch = S.chats[chatId], m = ch && ch.mensajes.find(x => x.id === id);
    if (!m) return;
    if (m.pide && /^\$/.test(m.id) && ch.red === "ig" && !m.pidiendo) {
      m.pidiendo = true;
      toast({ id: "reel", titulo: "Pidiéndoselo a Instagram…", texto: "Puedes seguir usando Aló! mientras llega.", red: "ig", dura: 30000 });
      try {
        await Matrix.alo("POST", "/_alo/puentes/instagram/v3/resolve_media/" + encodeURIComponent(m.id), { "com.beeper.unresolved_media": m.pide });
        for (let i = 0; i < 40 && m.pide; i++) await new Promise(ok => setTimeout(ok, 150)); /* la corrección viene por el mismo camino que los mensajes */
      } catch (e) { anotarError("pedir de nuevo a Instagram: " + e.message); if (!(m.comp && m.comp.ver)) toast({ titulo: "Instagram no lo entregó", texto: /isn't available|not found/i.test(e.message) ? "Ya no está disponible: lo borraron o era una historia de más de 24 horas." : "Prueba de nuevo en un rato.", red: "ig" }); }
      finally { m.pidiendo = false; quitarToast("reel"); }
      if (!m.pide) return abrirMedioDe(chatId, id);
    }
    if (m.comp && m.comp.ver) return VerAqui.abrir(m.comp.ver);
    if (m.media) return abrirMedioDe(chatId, id);
  }
  /* abre una foto (con todas las del chat para pasar con las flechas) o un video del chat */
  function abrirMedioDe(chatId, id) {
    const ch = S.chats[chatId], m = ch && ch.mensajes.find(x => x.id === id);
    if (!m || !m.media) return;
    const d = m.media;
    if (d.tipo === "video") {
      const url = d.local || (d.mxc && Matrix.medioListo(d.mxc));
      if (url) return Visor.video({ url, nombre: d.nombre || "Video", mime: d.mime });
      toast({ id: "bajando", titulo: "Abriendo el video…", texto: d.nombre || "", dura: 2000 });
      return Matrix.bajarMedio(d.mxc).then(u => (u ? Visor.video({ url: u, nombre: d.nombre || "Video", mime: d.mime }) : toast({ titulo: "No se pudo abrir", texto: "El video no se pudo bajar del servidor." })));
    }
    const fotos = ch.mensajes.filter(x => x.media && !x.borrado && x.media.tipo === "imagen" && !S.ocultos.has(x.id));
    const lista = fotos.map(x => ({ nombre: x.media.nombre && !/^(image|foto|img)[._-]?\w*$/i.test(x.media.nombre) ? x.media.nombre : "Foto de " + (x.de === "yo" ? "ti" : x.nombre || "tu contacto") + " · " + soloHora(x.t),
      mime: x.media.mime, url: x.media.local || (x.media.mxc && Matrix.medioListo(x.media.mxc)) || "", traer: () => Matrix.bajarMedio(x.media.mxc) }));
    Visor.fotos(lista, Math.max(0, fotos.indexOf(m)));
  }
  /* 0.9.10 · «Mándalo de nuevo»: el que falló se va y sale otro igual, con lo mismo adentro */
  async function reenviar(v, ch, m) {
    const w = Object.assign({}, v, { chatId: ch.id }); ch.mensajes = ch.mensajes.filter(x => x !== m); if (/^\$/.test(m.id)) { S.ocultos.add(m.id); Matrix.borrar(ch, m.id).catch(() => {}); } /* estaba en tu servidor, pero la otra app no lo recibió */
    actualizar(ch.id); v.alFinal = true;
    try {
      if (m.lugar && m.lugar.lat != null) return enviarLugar(w, m.lugar, null);
      if (m.media) { const d = m.media; if (d.tipo === "sticker") return enviarSticker(w, m._st || { mxc: d.mxc, mime: d.mime, w: d.w, h: d.h, nombre: d.nombre }); const b = m._archivo || new File([await bajarBlob(d.mxc)], d.nombre || "archivo", { type: d.mime || "" }); return enviarArchivo(w, b); }
      return enviarMensaje(ch.id, Object.assign({ texto: m.texto }, m.responde ? { responde: m.responde } : {}, m.cita ? { cita: m.cita } : {}));
    } catch (e) { anotarError("mandar de nuevo: " + e.message); toast({ titulo: "Sigue sin salir", texto: "Revisa la conexión y prueba en un rato.", red: ch.red }); }
  }
  async function enviarArchivo(v, archivo) {
    const ch = S.chats[v.chatId];
    if (!ch) return;
    if (archivo.type === "image/gif" && archivo.size < 20 * 1048576) return enviarSticker(v, { archivo, nuevo: true }); /* un GIF sale como sticker, en la app que sea */
    if (archivo.size > 100 * 1048576) return toast({ titulo: "Muy pesado", texto: "El archivo pesa más de 100 MB." });
    const tipo = /^image\//.test(archivo.type) ? "imagen" : /^video\//.test(archivo.type) ? "video" : /^audio\//.test(archivo.type) ? "audio" : "archivo";
    const local = tipo === "imagen" ? URL.createObjectURL(archivo) : "";
    /* se mide la foto antes de mostrarla (así no aparece un cuadro vacío del tamaño equivocado) */
    const [w, h] = local ? await new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok([0, 0]); i.src = local; }) : [0, 0];
    const m = { id: uid(), de: "yo", t: Date.now(), pendiente: true, texto: "", media: { tipo, local, nombre: archivo.name, tam: archivo.size, mxc: "", w, h }, _archivo: archivo };
    ch.mensajes.push(m);
    v.alFinal = true;
    actualizar(v.chatId);
    try {
      const r = await Matrix.enviarArchivo(ch, archivo, m.id);
      m.pendiente = false;
      if (r && r.event_id) m.id = r.event_id;
    } catch (e) {
      m.pendiente = false; m.error = true; m.porque = (e && e.message) || ""; anotarError("mandar archivo: " + m.porque);
    }
    actualizar(v.chatId);
  }

  /* ---------- notas de voz: grabar con el micrófono y mandarlas como en WhatsApp ---------- */
  async function grabarVoz(v) {
    const ch = S.chats[v.chatId];
    if (!ch || v.grabando) return;
    const form = $(".c-entrada", v.cont);
    const barra = nodo(`<div class="c-grabando grabadora" role="group" aria-label="Grabando una nota de voz"><button type="button" class="gr-boton gr-botar" data-rec="cancelar" title="Botar la grabación" aria-label="Botar la grabación">${glifo("g-x", "")}</button>
      <span class="gr-orbe" aria-hidden="true"><i></i></span>
      <span class="gr-lcd"><span class="gr-rec">● REC</span><span class="rec-t">0:00</span></span>
      <span class="gr-vu" aria-hidden="true">${"<i></i>".repeat(16)}</span>
      <span class="rec-onda"></span>
      <button type="button" class="orbe-enviar" data-rec="enviar" title="Mandar la nota de voz" aria-label="Mandar la nota de voz">${glifo("g-enviar", "")}</button></div>`);
    form.appendChild(barra);
    form.classList.add("grabando");
    const onda = $(".rec-onda", barra), tiempo = $(".rec-t", barra);
    let g;
    try {
      const vu = $$(".gr-vu i", barra);
      g = await Medios.grabar((nivel, ms) => {
        tiempo.textContent = Medios.minutos(ms);
        const n = Math.round(nivel * vu.length);
        vu.forEach((s, k) => s.classList.toggle("on", k < n));
        const i = document.createElement("i");
        i.style.height = Math.round(12 + nivel * 88) + "%";
        onda.appendChild(i);
        while (onda.children.length > 70) onda.firstElementChild.remove();
      });
    } catch (e) {
      barra.remove(); form.classList.remove("grabando");
      return toast({ titulo: "No se pudo grabar", texto: e && e.name === "NotAllowedError" ? "Aló! no tiene permiso para usar el micrófono. Dale permiso y prueba otra vez." : (e && e.message) || "Este equipo no tiene micrófono." });
    }
    v.grabando = g;
    barra.addEventListener("click", async e => {
      const b = e.target.closest("[data-rec]");
      if (!b) return;
      barra.remove(); form.classList.remove("grabando"); v.grabando = null;
      if (b.dataset.rec !== "enviar") return g.cancelar();
      let r;
      try { r = await g.detener(); } catch (er) { return toast({ titulo: "No se pudo grabar", texto: (er && er.message) || "" }); }
      if (r.duracion < 700) return toast({ titulo: "Muy cortita", texto: "Graba al menos un segundo.", dura: 2500 });
      enviarVoz(v, r);
    });
  }
  async function enviarVoz(v, r) {
    const ch = S.chats[v.chatId];
    if (!ch) return;
    const archivo = new File([r.blob], "nota-de-voz.ogg", { type: "audio/ogg" });
    const m = { id: uid(), de: "yo", t: Date.now(), pendiente: true, texto: "", media: { tipo: "audio", voz: true, local: URL.createObjectURL(r.blob), nombre: "Nota de voz", tam: r.blob.size, mxc: "", dur: r.duracion, onda: r.onda } };
    ch.mensajes.push(m);
    v.alFinal = true;
    Sonido.tocar("enviar");
    actualizar(v.chatId);
    try {
      const res = await Matrix.enviarArchivo(ch, archivo, m.id, "Nota de voz", { voz: true, duracion: r.duracion, onda: r.onda });
      m.pendiente = false;
      if (res && res.event_id) m.id = res.event_id;
    } catch (e) { m.pendiente = false; m.error = true; toast({ titulo: "No se pudo mandar", texto: (e && e.message) || "Revisa tu conexión.", red: ch.red }); }
    actualizar(v.chatId);
  }

  /* ---------- stickers: los que pasan por tus chats y los que creas con una foto ---------- */
  /* los de todos tus chats, guardados en el servidor: se traen una vez, poco después de entrar. Devuelve cuántos nuevos hay */
  function traerStickers() {
    if (traerStickers.p || !Matrix.sesion()) return Promise.resolve(0);
    return (traerStickers.p = Matrix.stickersDelServidor().then(l => { const antes = S.stickers.length; l.forEach(x => stickerVisto(x, true)); return S.stickers.length - antes; }).catch(() => { traerStickers.p = null; return 0; }));
  }
  function cerrarStickers() { $$(".panel-stickers").forEach(p => { if (p._boton) p._boton.setAttribute("aria-expanded", "false"); p.remove(); }); }
  /* stickers: los tuyos (de todos tus chats) y, si tienes Instagram conectado, tus paquetes de Instagram
     (esos salen en Instagram como sticker de verdad; en otras apps, como imagen) */
  function panelStickers(v, boton, pestana = "mios") {
    if ($(".panel-stickers", v.cont) && !panelStickers.cambiando) return cerrarStickers();
    panelStickers.cambiando = false;
    cerrarStickers(); cerrarPanelEmo();
    const ig = Matrix.sesion() && Puentes.deRed("ig") && (Puentes.deRed("ig").cuentas || []).length;
    const tabs = ig ? `<div class="ps-tabs"><button type="button" data-ps-tab="mios" aria-pressed="${pestana === "mios"}">Mis stickers</button><button type="button" data-ps-tab="ig" aria-pressed="${pestana === "ig"}">${icoRed("ig", false)} Instagram</button></div>` : "";
    const grilla = (l, desde = 0) => l.map((x, i) => `<button type="button" class="ps-st" data-st="${i + desde}" title="${esc(x.nombre || "Sticker")}"><img ${Matrix.medioListo(x.mxc) ? `src="${esc(Matrix.medioListo(x.mxc))}"` : `data-mxc="${esc(x.mxc)}"`} alt="${esc(x.nombre || "Sticker")}" loading="lazy"></button>`).join("");
    const p = nodo(`<div class="panel-stickers" role="dialog" aria-label="Stickers">${tabs}<div class="ps-cab"><b>${pestana === "ig" ? "Stickers de Instagram" : "Stickers"}</b><small>${pestana === "ig" ? "Salen como sticker de Instagram" : S.stickers.length ? S.stickers.length + " de todos tus chats · sirven en cualquier app" : ""}</small>${pestana === "mios" ? '<button type="button" class="btn" data-ps="crear">＋ Crear de una foto</button>' + '<input type="file" accept="image/*" hidden>' : ""}</div>
      <div class="ps-grilla">${pestana === "ig" ? '<p class="nota">Trayendo tus paquetes de Instagram…</p>' : S.stickers.length ? grilla(S.stickers) : '<p class="nota">Aquí van a aparecer los stickers que te manden, para que los reutilices. También puedes crear uno con cualquier foto.</p>'}</div></div>`);
    p._boton = boton;
    let lista = pestana === "mios" ? S.stickers : [];
    boton.setAttribute("aria-expanded", "true");
    if (pestana === "mios") traerStickers().then(nuevos => {
      /* llegaron más mientras mirabas: van al final, sin redibujar los que ya estaban (si no, se pierde el toque) */
      if (!nuevos || !p.isConnected) return;
      const g2 = $(".ps-grilla", p), ya = $$("[data-st]", g2).length;
      if (!ya) g2.innerHTML = grilla(S.stickers, 0); else g2.insertAdjacentHTML("beforeend", grilla(S.stickers.slice(ya), ya));
      activarMedios(p);
    });
    $(".c-barra", v.cont).appendChild(p);
    activarMedios(p);
    const g = $(".ps-grilla", p);
    /* Instagram: primero los paquetes; al elegir uno, sus stickers */
    const verPaquete = async pk => {
      g.innerHTML = '<p class="nota">Abriendo el paquete…</p>';
      try {
        const r = await stickersIg(pk);
        lista = r;
        g.innerHTML = `<button type="button" class="ps-volver" data-ps-volver>‹ Paquetes</button>` + (r.length ? grilla(r) : '<p class="nota">Este paquete viene vacío.</p>');
        activarMedios(p);
      } catch (e) { g.innerHTML = `<p class="nota">No se pudo abrir: ${esc(e.message)}</p>`; anotarError("stickers de Instagram: " + e.message); }
    };
    const verPaquetes = async () => {
      try {
        const l = await paquetesIg();
        g.innerHTML = l.length ? l.map((x, i) => `<button type="button" class="ps-paquete" data-pk="${i}">${x.avatar_url ? `<img data-mxc="${esc(x.avatar_url)}" alt="">` : "<span>🏷️</span>"}<small>${esc(x.display_name || "Paquete")}</small></button>`).join("") : '<p class="nota">Instagram no devolvió paquetes de stickers.</p>';
        activarMedios(p);
      } catch (e) { g.innerHTML = `<p class="nota">No se pudieron traer: ${esc(e.message)}</p>`; anotarError("paquetes de Instagram: " + e.message); }
    };
    if (pestana === "ig") verPaquetes();
    const inp = $("input", p);
    p.addEventListener("click", async e => {
      e.stopPropagation();
      const t = e.target.closest("[data-ps-tab]");
      if (t) { panelStickers.cambiando = true; return panelStickers(v, boton, t.dataset.psTab); }
      if (e.target.closest("[data-ps-volver]")) return verPaquetes();
      const pk = e.target.closest("[data-pk]");
      if (pk) return verPaquete((await paquetesIg())[+pk.dataset.pk]);
      const st = e.target.closest("[data-st]");
      if (st) { cerrarStickers(); return aCuales(v).forEach(w => enviarSticker(w, lista[+st.dataset.st])); }
      if (e.target.closest("[data-ps=crear]") && inp) inp.click();
    });
    if (inp) inp.addEventListener("change", async () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      cerrarStickers();
      if (/^image\/(?!gif)/.test(f.type)) return Creador.abrir(f, s => enviarSticker(v, { archivo: s, nuevo: true }));
      enviarSticker(v, { archivo: f, nuevo: true });
    });
    setTimeout(() => docDe(p).addEventListener("pointerdown", function fuera(e) { if (!p.contains(e.target) && e.target !== boton) { cerrarStickers(); document.removeEventListener("pointerdown", fuera, true); } }, true), 0);
  }
  /* los paquetes de Instagram (los pide al puente; se guardan mientras la app esté abierta) */
  async function paquetesIg() {
    if (!paquetesIg.l) paquetesIg.l = await Matrix.alo("GET", "/_alo/puentes/instagram/v3/image_pack/list").then(r => (Array.isArray(r) ? r : (r && r.packs) || []).filter(x => x && x["fi.mau.bridged_pack"]));
    return paquetesIg.l;
  }
  async function stickersIg(pk) {
    const url = pk["fi.mau.bridged_pack"].url;
    stickersIg.c = stickersIg.c || {};
    if (!stickersIg.c[url]) {
      const r = await Matrix.alo("GET", "/_alo/puentes/instagram/v3/image_pack/import?pack_url=" + encodeURIComponent(url));
      stickersIg.c[url] = Object.entries((r && r.images) || {}).map(([k, im]) => {
        const i = im.info || {};
        return { mxc: im.url, w: i.w || 256, h: i.h || 256, mime: i.mimetype || "image/webp", tam: i.size || 0, nombre: im.body || k, puente: i["fi.mau.bridged_sticker"] || null };
      }).filter(x => /^mxc:/.test(x.mxc));
    }
    return stickersIg.c[url];
  }
  /* 0.8.1 · hablarle a alguien de un grupo: si ya tienes chat con esa persona, se abre; si no, la red lo crea y se abre */
  async function hablarCon(u, nombre) {
    if (!u || !Matrix.sesion() || u === Matrix.sesion().usuario) return false;
    const ir = id => { if (S.chats[id].solicitud) Matrix.aceptarSolicitud(S.chats[id]).catch(() => {}); if (S.pestana !== "chats") irA("chats"); S.carpeta = null; quitarToast("hablar"); abrirChat(id); return true; };
    const dm = () => Object.values(S.chats).find(x => x.con === "matrix" && tipoChat(x) === "dm" && (S.contactos[x.contacto] || {}).usuario === u);
    if (dm()) return ir(dm().id);
    const p = ((Puentes.datos() || {}).puentes || []).find(x => x.prefijo && u.startsWith("@" + x.prefijo));
    toast({ id: "hablar", titulo: nombre || "Chat nuevo", texto: "Abriendo el chat…", red: p ? p.red : "alo", dura: 20000 });
    try {
      const id = p ? "mx:" + (await Matrix.alo("POST", "/_alo/puentes/" + p.id + "/v3/create_dm/" + encodeURIComponent(u), {})).dm_room_mxid : await Matrix.chatCon(u);
      for (let i = 0; i < 80; i++) { if (S.chats[id]) return ir(id); if (dm()) return ir(dm().id); await new Promise(ok => setTimeout(ok, 200)); }
      throw new Error("El chat se está creando: va a aparecer en tu lista.");
    } catch (e) { quitarToast("hablar"); anotarError("hablarle a alguien de un grupo: " + e.message); toast({ titulo: "No se pudo abrir el chat", texto: e.message, dura: 7000 }); return false; }
  }
  async function enviarLugar(v, l, mini) {
    const ch = S.chats[v.chatId], txn = uid(), m = { id: txn, de: "yo", t: Date.now(), pendiente: true, texto: "", lugar: l };
    ch.mensajes.push(m); v.alFinal = true; actualizar(v.chatId);
    try { await Matrix.enviarLugar(ch, l, mini, txn); m.pendiente = false; }
    catch (e) { m.pendiente = false; m.error = true; anotarError("mandar ubicación: " + e.message); toast({ titulo: "No se pudo mandar la ubicación", texto: e.message || "Revisa tu conexión.", red: ch.red }); }
    actualizar(v.chatId);
  }
  /* el mismo sticker, como lo quiere cada app (js/stickers.js). Lo ya convertido no se convierte de nuevo */
  async function stickerPara(redS, st) {
    if (st.mxc && Stickers.sirve(redS, st)) return st;
    const ya = st.mxc && S.stkPara[redS + "|" + st.mxc];
    if (ya) return Object.assign({ nombre: st.nombre, copia: true }, ya);
    const blob = st.archivo || await bajarBlob(st.mxc);
    return Object.assign({ nombre: st.nombre || "Sticker", copia: true }, await Stickers.para(redS, blob, (st.mime && st.mime !== "application/octet-stream" && !st.archivo ? st.mime : "") || blob.type));
  }
  async function bajarBlob(mxc) {
    const u = await Matrix.bajarMedio(mxc);
    if (!u) throw new Error("no se pudo bajar del servidor");
    return (await fetch(u)).blob();
  }
  /* a «Mis stickers» va siempre la versión buena (WebP de 512, con movimiento si lo tenía) */
  async function guardarSticker(blob, tipo = blob.type) {
    const s = await Stickers.para("alo", blob, tipo), mxc = await Matrix.subir(s.archivo);
    stickerVisto({ mxc, w: s.w, h: s.h, mime: s.mime, tam: s.tam, nombre: "Mi sticker" });
    Almacen.escribir("stickers", S.stickers);
  }
  async function enviarSticker(v, st) {
    const ch = S.chats[v.chatId];
    if (!ch || !st) return;
    const redS = ch.red, txn = uid(), local = st.archivo ? URL.createObjectURL(st.archivo) : (Matrix.medioListo(st.mxc) || "");
    const m = { id: txn, de: "yo", t: Date.now(), pendiente: true, texto: "", media: { tipo: "sticker", local, mxc: st.mxc || "", w: 512, h: 512, nombre: "Sticker" } };
    ch.mensajes.push(m);
    v.alFinal = true;
    actualizar(v.chatId);
    m._st = st;
    try {
      if (st.archivo) guardarSticker(st.archivo).catch(e => anotarError("guardar sticker: " + e.message)); /* queda en tu panel, para mandarlo en cualquier app */
      /* si no sale, se convierte de nuevo desde cero (lo recordado puede estar vencido), y al final se manda tal cual vino */
      const formas = [() => stickerPara(redS, st), async () => { if (st.mxc) delete S.stkPara[redS + "|" + st.mxc]; return Object.assign({ nombre: st.nombre || "Sticker", copia: true }, await Stickers.para(redS, st.archivo || await bajarBlob(st.mxc))); }].concat(st.mxc ? [async () => st] : []); let r = null, ult = null;
      for (const f of formas) { try { r = await Matrix.enviarSticker(ch, await f(), txn); break; } catch (e) { ult = e; anotarError("sticker, intento (" + redS + "): " + ((e && e.message) || e)); } }
      if (!r) throw ult;
      if (st.mxc && r.mxc !== st.mxc) { S.stkPara[redS + "|" + st.mxc] = { mxc: r.mxc, mime: r.info.mimetype, w: r.info.w, h: r.info.h, tam: r.info.size }; Almacen.escribir("stickersPara", S.stkPara); }
      m.pendiente = false;
    } catch (e) { anotarError("mandar sticker (" + redS + "): " + ((e && e.message) || e)); m.pendiente = false; m.error = true; m.porque = (e && e.message) || ""; }
    actualizar(v.chatId);
  }

  function pintarEscribiendo(v) {
    const e = $(".escribiendo", v.cont), quien = S.escribiendo[v.chatId];
    if (e) e.innerHTML = quien ? `${glifo("g-lapiz", "")}${esc(quien)} está escribiendo un mensaje…` : "";
  }

  function pintarCabecera(v) {
    const ch = S.chats[v.chatId], c = ch && S.contactos[ch.contacto];
    if (!c) return;
    const nom = $(".c-nom", v.cont), av = $(".c-av", v.cont), est = $(".c-estado", v.cont);
    if (nom) nom.textContent = c.nombre;
    const sol = $(".c-solicitud", v.cont);
    if (sol) sol.hidden = !ch.solicitud;
    if (av) av.innerHTML = avatarHtml(c, 50, { historia: historiasVivas(c).length > 0, vista: todoVisto(c), titulo: false });
    if (est) est.innerHTML = previaHtml(c.mensaje || ESTADOS[c.estado] || "", S.prefs.atajos);
  }

  function actualizar(chatId) {
    vistasDe(chatId).forEach(v => {
      if (v.correo) montarCorreo(v.cont, chatId, v.enVentana);
      else { pintarMensajes(v); pintarEscribiendo(v); }
    });
    pintarLista();
    guardarDatos();
  }

  /* avisa "escribiendo…" al servidor (cada 4 s mientras escribes; se apaga a los 5 s quieto o al enviar) */
  const teclas = {};
  function avisarTeclas(chatId, on) {
    const ch = S.chats[chatId], con = ch && conectorDe(ch);
    if (!con || !con.teclear) return;
    const t = teclas[chatId] || (teclas[chatId] = { ult: 0, fin: 0 });
    clearTimeout(t.fin);
    if (on) {
      if (Date.now() - t.ult > 4000) { t.ult = Date.now(); con.teclear(ch, true); }
      t.fin = setTimeout(() => { t.ult = 0; con.teclear(ch, false); }, 5000);
    } else if (t.ult) { t.ult = 0; con.teclear(ch, false); }
  }
  async function enviarTexto(v) {
    const ta = $("textarea", v.cont), crudo = ta.value.replace(/\s+$/, "");
    if (!crudo.trim()) return;
    const tk = teclas[v.chatId];
    if (tk) { clearTimeout(tk.fin); tk.ult = 0; } /* al enviar, el servidor ya apaga el "escribiendo…" */
    // Los atajos (y) :) se convierten ANTES de enviar: así el otro lado ve 👍 aunque esté en WhatsApp.
    const texto = S.prefs.atajos ? aplicarAtajos(crudo) : crudo;
    ta.value = ""; autoAlto(ta);
    cerrarPanelEmo();
    if (v.editando) {
      const id = v.editando, ch = S.chats[v.chatId], viejo = ch && ch.mensajes.find(x => x.id === id);
      v.editando = null; const b = $(".c-responde", v.cont); if (b) b.hidden = true;
      if (!ch || !viejo || viejo.texto === texto) return;
      const antes = viejo.texto;
      editarMensaje(ch.id, id, texto);
      return Matrix.editar(ch, id, texto).catch(err => { viejo.texto = antes; viejo.editado = false; actualizar(ch.id); toast({ titulo: "No se pudo editar", texto: err.message || "Revisa la conexión." }); });
    }
    /* si es una solicitud de WhatsApp y le respondes, pasa a tus chats */
    const chS = S.chats[v.chatId];
    if (chS && chS.solicitud && chS.con === "matrix") Matrix.aceptarSolicitud(chS).catch(() => {});
    const extra = { texto };
    if (v.respondiendo) { extra.responde = v.respondiendo; v.respondiendo = null; const b = $(".c-responde", v.cont); if (b) b.hidden = true; }
    v.alFinal = true;
    const otras = Unir.aTodas(v.chatId) ? Unir.vivos(v.chatId).filter(x => x !== v.chatId) : []; otras.forEach(x => enviarMensaje(x, { texto }));
    await enviarMensaje(v.chatId, extra);
  }

  async function enviarMensaje(chatId, extra) {
    const ch = S.chats[chatId];
    if (!ch) return;
    const m = Object.assign({ id: uid(), de: "yo", t: Date.now(), pendiente: ch.con !== "demo" }, extra);
    ch.mensajes.push(m);
    Sonido.tocar("enviar");
    /* se sabe que tu servidor no está: a la fila altiro. Y si la respuesta no llega en 9 s, también (el mismo número de envío: nunca sale dos veces) */
    const mx = enServidor() && String(chatId).startsWith("mx:") && !!m.texto, aLaFila = () => { m.enCola = true; ponerEnCola(chatId, m); actualizar(chatId); };
    if (mx && S.conectores.matrix && !S.conectores.matrix.ok) return aLaFila();
    actualizar(chatId); const tarde = mx ? setTimeout(() => { if (m.pendiente) aLaFila(); }, 9000) : 0;
    try {
      const r = await conectorDe(ch).enviar(ch, m);
      clearTimeout(tarde); if (m.enCola) { delete m.enCola; Almacen.escribir("porEnviar", (Almacen.leer("porEnviar", []) || []).filter(x => x.id !== m.id)); }
      m.pendiente = false;
      if (r && r.event_id) m.id = r.event_id;
    } catch (e) {
      /* sin conexión con tu servidor: queda en la fila y sale solo cuando vuelva, aunque cierres Aló! (0.9.12.1) */
      clearTimeout(tarde); if (m.enCola) return; if (e instanceof TypeError && mx) return aLaFila();
      else { m.pendiente = false; m.error = true; m.porque = (e && e.message) || ""; anotarError("mandar mensaje (" + ch.red + "): " + m.porque); }
    }
    actualizar(chatId);
  }
  const cola = () => (Almacen.leer("porEnviar", []) || []).filter(x => x.u === (Matrix.sesion() || {}).usuario); /* solo lo tuyo, si en este equipo entró otra persona */
  function ponerEnCola(chat, m) { const l = cola().filter(x => x.id !== m.id); l.push({ u: (Matrix.sesion() || {}).usuario, chat, id: m.id, t: m.t, texto: m.texto, responde: m.responde, cita: m.cita }); Almacen.escribir("porEnviar", l.slice(-200)); setTimeout(volvio, 12000); }
  /* los que quedaron esperando de otra vez se vuelven a ver en su chat */
  function verCola() { cola().forEach(x => { const ch = S.chats[x.chat]; if (ch && !ch.mensajes.some(m => m.id === x.id)) { ch.mensajes.push({ id: x.id, de: "yo", t: x.t, texto: x.texto, responde: x.responde, cita: x.cita, pendiente: true, enCola: true }); actualizar(x.chat); } }); }
  async function volvio() {
    if (volvio.va || !cola().length || !Matrix.conectado()) return; volvio.va = true; verCola();
    try {
      for (const x of cola()) {
        const ch = S.chats[x.chat], m = ch && ch.mensajes.find(y => y.id === x.id); if (!ch) continue; /* ese chat todavía no llega */
        try { const r = await conectorDe(ch).enviar(ch, m || x); if (m) { m.pendiente = false; delete m.enCola; if (r && r.event_id) m.id = r.event_id; } }
        catch (e) { if (e instanceof TypeError) break; if (m) { m.pendiente = false; delete m.enCola; m.error = true; m.porque = (e && e.message) || ""; } anotarError("mandar lo que esperaba (" + ch.red + "): " + ((e && e.message) || "")); }
        Almacen.escribir("porEnviar", cola().filter(y => y.id !== x.id)); actualizar(x.chat);
      }
    } finally { volvio.va = false; }
  }
  /* lo guardado en este equipo ya está a la vista */
  function recordado(hasta) { S.recordado = hasta; verCola(); pintarConexion(); }
  /* lo guardado y lo que llegó no se tocan: se queda solo lo nuevo, para que no falten mensajes al medio sin que se note */
  function empalmar(chatId, ids) { const ch = S.chats[chatId]; if (!ch || !ch.mensajes.length) return; const l = new Set(ids); if (!ch.mensajes.some(m => l.has(m.id))) ch.mensajes = ch.mensajes.filter(m => m.enCola); }

  /* el zumbido hace temblar la ventana del chat; si el chat está en la app, tiembla su panel */
  function temblarChat(chatId) {
    if (Ventanas.existe("chat:" + chatId)) return Ventanas.temblar("chat:" + chatId);
    const p = $("#pChat");
    if (p) { p.classList.remove("temblor"); void p.offsetWidth; p.classList.add("temblor"); setTimeout(() => p.classList.remove("temblor"), 900); }
    if (navigator.vibrate) try { navigator.vibrate([60, 40, 60, 40, 90]); } catch (e) { /* sin vibrar */ }
  }
  function enviarZumbido(v) {
    const ch = S.chats[v.chatId], ahora = Date.now();
    if (ahora - (S.ultimoZumbido[v.chatId] || 0) < 8000) {
      const e = $(".escribiendo", v.cont);
      if (e) { e.textContent = "Espera un poquito antes de mandar otro zumbido."; setTimeout(() => pintarEscribiendo(v), 2500); }
      return;
    }
    S.ultimoZumbido[v.chatId] = ahora;
    ch.mensajes.push({ id: uid(), de: "yo", tipo: "zumbido", texto: "", t: ahora });
    actualizar(v.chatId);
    Sonido.tocar("zumbido");
    if (v.enVentana) Ventanas.temblar("chat:" + v.chatId); else temblarChat(v.chatId);
    Promise.resolve(conectorDe(ch).zumbido(ch)).catch(() => {});
  }

  function abrirChatVentana(chatId) {
    const ch = S.chats[chatId], c = ch && S.contactos[ch.contacto];
    if (!c) return;
    if (S.actual === chatId) { S.actual = null; pintarVacio(); }
    marcarLeido(ch);
    Ventanas.abrir({
      id: "chat:" + chatId, titulo: c.nombre + " · Conversación", icono: `<svg aria-hidden="true"><use href="#${red(ch.red).ico}"/></svg>`, ancho: 560, alto: 620, clase: "v-chat",
      contenido: cuerpo => { montarChat(cuerpo, chatId, true); }
    });
    pintarLista();
  }

  /* ---------- emoticonos ---------- */
  /* el selector vive en js/emoji-panel.js */
  function panelEmo(v) {
    const barra = $(".c-barra", v.cont), boton = $("[data-a=emo]", v.cont);
    if ($(".emo-panel", barra)) return cerrarPanelEmo();
    cerrarPanelEmo();
    const codigos = new Map(ATAJOS.map(([k, e]) => [e, k]).reverse());
    const p = selectorEmo(codigos);
    barra.appendChild(p);
    boton.setAttribute("aria-expanded", "true");
    p.addEventListener("click", e => {
      e.stopPropagation();
      const b = e.target.closest("[data-e]");
      if (!b) return;
      const ta = $("textarea", v.cont), ini = ta.selectionStart, fin = ta.selectionEnd;
      ta.value = ta.value.slice(0, ini) + b.dataset.e + ta.value.slice(fin);
      ta.selectionStart = ta.selectionEnd = ini + b.dataset.e.length;
      if (!esMovil()) ta.focus();
    });
  }
  function cerrarPanelEmo() {
    $$(".emo-panel").forEach(p => p.remove());
    $$("[data-a=emo]").forEach(b => b.setAttribute("aria-expanded", "false"));
  }

  /* ================= VISOR DE ESTADOS ================= */
  let visor = null;
  const DURA = 5500;
  function abrirVisor(ids, k = 0, propias = false) {
    cerrarVisor();
    const el = nodo('<div class="visor" role="dialog" aria-modal="true" aria-label="Estados"></div>');
    docActivo().body.appendChild(el);
    visor = { el, ids, k, i: 0, inicio: 0, hecho: 0, pausa: false, raf: 0, propias };
    visor.i = propias ? 0 : primerNoVisto();
    el.addEventListener("click", e => { if (e.target === el) cerrarVisor(); });
    mostrarHistoria();
  }
  function listaVisor() { return visor.propias ? misVivas() : historiasVivas(S.contactos[visor.ids[visor.k]]); }
  function primerNoVisto() { const l = listaVisor(); const i = l.findIndex(h => !S.vistas[h.id]); return i < 0 ? 0 : i; }
  function mostrarHistoria() {
    const v = visor, lista = listaVisor();
    if (!lista.length) return cerrarVisor();
    v.i = Math.min(v.i, lista.length - 1);
    const h = lista[v.i], c = v.propias ? yo() : S.contactos[v.ids[v.k]];
    S.vistas[h.id] = true; guardarDatos();
    if (h.sala && h.evento && !h.leido) { h.leido = true; Matrix.leerEvento(h.sala, h.evento); }
    /* la foto o el video del estado se bajan recién al verlo */
    if (h.mxc && !h.foto && !h.video) {
      const cual = h;
      Matrix.bajarMedio(h.mxc).then(u => { if (!u) return; if (cual.tipoMedio === "video") cual.video = u; else cual.foto = u; if (visor && listaVisor()[visor.i] === cual) mostrarHistoria(); });
    }
    const de = v.propias ? `Tu estado · ${(h.redes || ["alo"]).map(r => icoRed(r)).join("")}` : `${icoRed(c.red)} ${esc(red(c.red).nombre)}`;
    const pie = v.propias ? pieEnvio(h) :
      `<form class="h-resp"><input type="text" placeholder="Responder a ${esc(c.nombre)}…" aria-label="Responder al estado" maxlength="500"><button class="orbe-enviar" type="submit" aria-label="Enviar">${glifo("g-enviar", "")}</button></form>
       <div class="h-por">Se responde por ${icoRed(c.red)} <b>${esc(red(c.red).nombre)}</b></div>`;
    v.el.innerHTML = `<div class="h-card ${esc(h.foto ? "f10" : h.fondo || "f2")}">${h.foto ? `<img class="h-foto" src="${esc(h.foto)}" alt="">` : ""}
      <div class="h-barras">${lista.map((x, j) => `<i class="${j < v.i ? "lista" : ""}"><b></b></i>`).join("")}</div>
      <div class="h-cab">${avatarHtml(c, 32, { titulo: false, punto: false })}<div><b>${esc(c.nombre)}</b><br><small>${esc(haceCuanto(h.t))} · ${de}</small></div>
        ${v.propias && !h.deRed ? '<button class="btn-ico" data-h="borrar" title="Borrar este estado"><span class="emo" style="font-size:17px">🗑️</span><span class="sr">Borrar</span></button>' : ""}<button class="btn-ico" data-h="cerrar" aria-label="Cerrar">${glifo("g-x", "")}</button></div>
      <div class="h-cuerpo${h.foto || h.video ? " con-foto" : ""}">${h.video ? `<video class="h-video" src="${esc(h.video)}"${h.miniatura ? ` poster="${esc(h.miniatura)}"` : ""} autoplay playsinline></video>` : ""}${!h.foto && !h.video && h.emoji ? `<div class="h-emo">${emoHtml(h.emoji)}</div>` : ""}${h.mxc && !h.foto && !h.video ? '<div class="h-cargando"><span class="vista-progreso"><i></i></span></div>' : ""}${h.texto ? `<div class="h-texto">${textoAHtml(h.texto, S.prefs.atajos)}</div>` : ""}</div>
      <button class="h-zona izq" data-h="ant" aria-label="Estado anterior"></button><button class="h-zona der" data-h="sig" aria-label="Estado siguiente"></button>
      <div class="h-pie">${pie}</div></div>`;
    v.el.querySelector(".h-card").addEventListener("click", e => {
      const b = e.target.closest("[data-h]");
      if (!b) return;
      e.stopPropagation();
      const a = b.dataset.h;
      if (a === "cerrar") cerrarVisor();
      else if (a === "sig") siguienteHistoria();
      else if (a === "ant") anteriorHistoria();
      else if (a === "borrar") {
        S.misHistorias = S.misHistorias.filter(x => x.id !== h.id); guardarDatos(); mostrarHistoria(); pintarLista();
        if (Matrix.sesion()) Matrix.historiasMias(misHistoriasAlo()).catch(() => {});
        const otras = (h.redes || []).filter(r => r !== "alo" && (h.envio || {})[r] && h.envio[r].e === "listo"); if (otras.length) toast({ titulo: "Borrado de Aló!", texto: "En " + otras.map(r => red(r).nombre).join(" y ") + " sigue arriba: ahí se borra desde su app.", dura: 6000 });
      }
      else if (a === "reintentar") { const malas = Object.keys(h.envio || {}).filter(r => h.envio[r].e === "mal"); pausar(true); Publicar.mandar(h, malas, () => { guardarDatos(); pintarEnvioVisor(h); }); }
    });
    const cuerpo = $(".h-cuerpo", v.el);
    cuerpo.addEventListener("pointerdown", () => pausar(true));
    ["pointerup", "pointerleave", "pointercancel"].forEach(t => cuerpo.addEventListener(t, () => pausar(false)));
    const f = $(".h-resp", v.el);
    if (f) {
      const inp = $("input", f);
      inp.addEventListener("focus", () => pausar(true));
      inp.addEventListener("blur", () => pausar(false));
      f.addEventListener("submit", e => {
        e.preventDefault();
        const t = inp.value.trim(), ch = chatDe(c.id);
        if (!t || !ch) { if (t && !ch) { inp.value = ""; inp.placeholder = "Todavía no tienes un chat con " + c.nombre + " en Aló!"; } return; }
        enviarMensaje(ch.id, Object.assign({ texto: S.prefs.atajos ? aplicarAtajos(t) : t, cita: { emoji: h.emoji || "", texto: h.texto || "", foto: !!(h.foto || h.mxc), red: c.red } }, h.evento ? { responde: h.evento } : {}));
        inp.value = ""; inp.placeholder = "Enviado por " + red(c.red).nombre + " ✓"; inp.blur();
      });
    }
    v.inicio = performance.now(); v.hecho = 0; v.pausa = false;
    const vid = $(".h-video", v.el);
    if (vid || (h.mxc && !h.foto)) {
      v.pausa = true; /* el contador se queda quieto mientras carga o mientras corre el video */
      if (vid) vid.addEventListener("ended", () => siguienteHistoria());
    }
    cancelAnimationFrame(v.raf);
    v.raf = requestAnimationFrame(avanzarVisor);
    pintarLista();
  }
  const pieEnvio = h => `<div class="h-por" data-envio="${esc(h.id)}">${(h.redes || ["alo"]).map(r => { const x = (h.envio || {})[r]; return icoRed(r) + " " + esc(red(r).corto) + (x && x.e === "mal" ? ' <b class="h-mal">no se publicó</b>' : x && x.e === "va" ? " <i>subiendo…</i>" : "") + ((h.vistas || {})[r] ? ` <b>· 👁 ${h.vistas[r]}</b>` : ""); }).join(" &nbsp; ")}${Object.values(h.envio || {}).some(x => x.e === "mal") ? ' <button type="button" class="btn" data-h="reintentar">Reintentar</button>' : ""}</div>`;
  function pintarEnvioVisor(h) { const p = visor && $(`[data-envio="${CSS.escape(h.id)}"]`, visor.el); if (p) p.outerHTML = pieEnvio(h); }
  /* las mías de Aló! que siguen vivas (y la que se está subiendo) */
  const misHistoriasAlo = extra => misVivas().filter(h => !h.deRed && (h.redes || ["alo"]).includes("alo") && (h === extra || !h.foto || h.mxcAlo));
  function historiasAlo(info, lista) {
    const k = S.contactos[info.contacto], ids = new Set(lista.map(h => h.id));
    if (k && k.historias && k.historias.some(h => h.red === "alo" && !ids.has(h.id))) { k.historias = k.historias.filter(h => h.red !== "alo" || ids.has(h.id)); repintar(); }
    lista.forEach(h => historiaRecibida(info, h));
  }
  function pausar(on) {
    const v = visor;
    if (!v) return;
    if (on && !v.pausa) { v.hecho += performance.now() - v.inicio; v.pausa = true; }
    else if (!on && v.pausa && docDe(v.el).activeElement !== $(".h-resp input", v.el)) { v.inicio = performance.now(); v.pausa = false; }
  }
  function avanzarVisor(t) {
    const v = visor;
    if (!v) return;
    if (!v.pausa) {
      const p = Math.min(1, (v.hecho + t - v.inicio) / DURA);
      const b = $$(".h-barras b", v.el)[v.i];
      if (b) b.style.width = (p * 100).toFixed(1) + "%";
      if (p >= 1) return siguienteHistoria();
    }
    v.raf = requestAnimationFrame(avanzarVisor);
  }
  function siguienteHistoria() {
    const v = visor;
    if (!v) return;
    v.i++;
    if (v.i >= listaVisor().length) {
      v.k++;
      if (v.propias || v.k >= v.ids.length) return cerrarVisor();
      v.i = primerNoVisto();
    }
    mostrarHistoria();
  }
  function anteriorHistoria() {
    const v = visor;
    if (!v) return;
    if (v.i > 0) v.i--;
    else if (v.k > 0) { v.k--; v.i = 0; }
    mostrarHistoria();
  }
  function cerrarVisor() {
    if (!visor) return;
    cancelAnimationFrame(visor.raf);
    visor.el.remove();
    visor = null;
    pintarLista();
    S.vistasChat.forEach(pintarCabecera);
  }

  /* ---------- nuevo estado: texto o foto, y en qué apps ---------- */
  /* la foto se achica antes de guardarla (el navegador guarda poco: unos 5 MB en total) */
  function achicarFoto(archivo, max = 900) {
    return new Promise((ok, mal) => {
      const url = URL.createObjectURL(archivo), img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL("image/jpeg", .78));
      };
      img.onerror = () => { URL.revokeObjectURL(url); mal(new Error("No se pudo leer esa imagen.")); };
      img.src = url;
    });
  }
  /* 0.9.1 · cómo va en cada app: barra mientras sube, ✓ cuando la app confirmó, o el motivo y «Reintentar» */
  function seguirEnvio(cuerpo, h, redes, archivo) {
    const pintar = () => {
      guardarDatos(); if (visor && visor.propias) pintarEnvioVisor(h); if (S.pestana === "estados") pintarLista();
      if (!cuerpo.isConnected) return;
      const l = redes.map(r => [r, h.envio[r]]), van = l.some(([, x]) => x.e === "va"), malas = l.filter(([, x]) => x.e === "mal");
      cuerpo.innerHTML = `<div class="v-scroll ev"><h2 class="ev-tit">${van ? "Publicando tu estado…" : malas.length ? (malas.length === l.length ? "No se pudo publicar" : "Publicado, menos en " + esc(malas.map(([r]) => red(r).nombre).join(" y "))) : "¡Tu estado ya está arriba!"}</h2>
        ${l.map(([r, x]) => `<div class="ev-red ${x.e}" data-red="${r}" style="--rc:${red(r).rc}">${icoRed(r)}<div><b>${esc(red(r).nombre)}</b>${x.e === "va" ? '<span class="vista-progreso"><i></i></span>' : `<small>${x.e === "listo" ? (r !== "alo" ? "Publicado" : Matrix.sesion() ? "Lo ven tus contactos de Aló!" : "Queda en este equipo (estás sin servidor)") : esc(x.msj)}</small>`}</div>${x.e === "listo" ? '<span class="ev-ok" aria-label="Listo">✓</span>' : x.e === "mal" ? `${r === "ig" && /renueva/i.test(x.msj) ? '<button type="button" class="btn-aero" data-renovar-ig>Renovar</button>' : ""}<button type="button" class="btn" data-otra="${r}">Reintentar</button>` : ""}</div>`).join("")}
        ${van ? '<p class="nota">Puedes cerrar esta ventana: sigue subiendo igual.</p>' : `<div class="pt-acciones"><button type="button" class="btn-aero" data-listo>Listo</button></div>`}</div>`;
      $$("[data-otra]", cuerpo).forEach(b => { b.onclick = () => subir([b.dataset.otra]); });
      const rn = $("[data-renovar-ig]", cuerpo); if (rn) rn.onclick = () => Puentes.renovar("ig");
      const f = $("[data-listo]", cuerpo); if (f) f.onclick = () => Ventanas.cerrar("nuevo-estado");
    };
    const subir = async rs => {
      const malas = await Publicar.mandar(h, rs, pintar, archivo); malas.forEach(r => anotarError("estado " + red(r).nombre + ": " + h.envio[r].msj));
      if (!redes.some(r => h.envio[r].e !== "listo")) { Sonido.tocar("conectar"); if (cuerpo.isConnected) setTimeout(() => { if (cuerpo.isConnected && $(".ev", cuerpo)) Ventanas.cerrar("nuevo-estado"); }, 2200); /* esta ventana, no otra que hayas abierto después */ else toast({ titulo: "Aló!", texto: "Tu estado ya está en " + redes.map(r => red(r).corto).join(", ") + " ✓", dura: 3500 }); }
      else if (!cuerpo.isConnected && malas.length) toast({ titulo: "No se pudo publicar en " + malas.map(r => red(r).nombre).join(" y "), texto: h.envio[malas[0]].msj + " Tócame para reintentar.", dura: 9000, alClick: () => abrirVisor(["yo"], 0, true) });
    };
    return subir(redes);
  }
  function abrirNuevoEstado() {
    const FONDOS_H = ["f2", "f1", "f3", "f4", "f5", "f6", "f7", "f8", "f9"], EMOS = ["✨", "🔥", "😎", "🎵", "☕", "📚", "⚽", "🌅", "🍕", "💚", "🥳", "🫠"];
    const sel = { modo: "texto", fondo: "f9", emoji: "🔥", foto: null };
    Ventanas.abrir({
      id: "nuevo-estado", titulo: "Nuevo estado", icono: glifo("g-estados", ""), ancho: 620, alto: 600,
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll"><div class="ne">
          <div class="ne-vista ${sel.fondo}" id="neVista"></div>
          <div>
            <div class="pestanas-v" role="tablist"><button type="button" role="tab" data-t="texto" aria-selected="true">Texto</button><button type="button" role="tab" data-t="foto" aria-selected="false">Foto</button></div>
            <div class="panel-v">
              <div data-panel="texto">
                <label class="campo">¿Qué quieres contar?<textarea id="neTexto" rows="3" maxlength="140" placeholder="Hoy…"></textarea></label>
                <h2 class="sec">Dibujo</h2><div class="emo-elegir" id="neEmo">${EMOS.map(e => `<button type="button" data-e="${e}" aria-pressed="${e === sel.emoji}">${emoHtml(e)}</button>`).join("")}</div>
                <h2 class="sec">Fondo</h2><div class="fondos-elegir" id="neFondo">${FONDOS_H.map(f => `<button type="button" class="${f}" data-f="${f}" aria-pressed="${f === sel.fondo}" aria-label="Fondo ${f.slice(1)}"></button>`).join("")}</div>
              </div>
              <div data-panel="foto" hidden>
                <label class="foto-elegir"><input type="file" id="neFoto" accept="image/*"><span class="emo" style="font-size:30px">📷</span><b>Elegir una foto</b><small>De la galería o la cámara</small></label>
                <label class="campo" style="margin-top:8px">Texto sobre la foto (opcional)<input type="text" id="neLeyenda" maxlength="120" placeholder="Escribe algo…"></label>
                <div class="lg-error" id="neError" style="color:#ff8a7a;text-shadow:none;text-align:left"></div>
              </div>
            </div>
            <h2 class="sec">Publicar en</h2>
            <div class="redes-elegir" id="neRedes"><label><input type="checkbox" data-todas checked> <b>Todas</b></label>${REDES_ESTADO.map(r => { const si = Publicar.conectada(r); return `<label${si ? "" : ' class="sin" title="Conéctala en Cuentas conectadas"'}><input type="checkbox" data-r="${r}"${si ? " checked" : " disabled"}> ${icoRed(r)} ${esc(red(r).nombre)}${si ? "" : " <small>(sin conectar)</small>"}</label>`; }).join("")}</div>
            <p class="nota">Se publica de verdad en cada app y dura 24 horas. En Telegram, publicar historias depende de lo que Telegram le permita a tu cuenta.</p>
            <button class="btn-aero" id="nePublicar" type="button">${glifo("g-estados")} Publicar estado</button>
          </div></div></div>`;
        const q = s => $(s, cuerpo), vista = q("#neVista"), txt = q("#neTexto"), ley = q("#neLeyenda");
        const refrescar = () => {
          if (sel.modo === "foto") {
            vista.className = "ne-vista f10";
            vista.innerHTML = sel.foto ? `<img src="${esc(sel.foto)}" alt="">${ley.value ? `<span style="margin-top:auto;background:rgba(0,0,0,.45);padding:3px 6px">${previaHtml(ley.value)}</span>` : ""}` : '<span class="emo">📷</span><span>Tu foto aquí</span>';
          } else {
            vista.className = "ne-vista " + sel.fondo;
            vista.innerHTML = `${emoHtml(sel.emoji)}<span>${previaHtml(txt.value || "…")}</span>`;
          }
        };
        refrescar();
        txt.addEventListener("input", refrescar);
        ley.addEventListener("input", refrescar);
        q(".pestanas-v").addEventListener("click", e => {
          const b = e.target.closest("[data-t]");
          if (!b) return;
          sel.modo = b.dataset.t;
          $$(".pestanas-v [data-t]", cuerpo).forEach(x => x.setAttribute("aria-selected", x === b));
          $$("[data-panel]", cuerpo).forEach(p => { p.hidden = p.dataset.panel !== sel.modo; });
          refrescar();
        });
        q("#neEmo").addEventListener("click", e => { const b = e.target.closest("[data-e]"); if (!b) return; sel.emoji = b.dataset.e; $$("#neEmo button", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); refrescar(); });
        q("#neFondo").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; sel.fondo = b.dataset.f; $$("#neFondo button", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); refrescar(); });
        q("#neFoto").addEventListener("change", async e => {
          const f = e.target.files && e.target.files[0];
          q("#neError").textContent = "";
          if (!f) return;
          try { sel.foto = await achicarFoto(f); sel.archivo = f; refrescar(); } catch (err) { q("#neError").textContent = err.message; }
        });
        /* "Todas" marca o desmarca todo; si se desmarca una, "Todas" se apaga */
        const cajas = $$("#neRedes [data-r]", cuerpo), todas = q("[data-todas]");
        todas.addEventListener("change", () => cajas.forEach(x => { x.checked = todas.checked && !x.disabled; }));
        cajas.forEach(x => x.addEventListener("change", () => { todas.checked = cajas.every(y => y.checked || y.disabled); }));
        q("#nePublicar").addEventListener("click", () => {
          const redes = cajas.filter(x => x.checked).map(x => x.dataset.r);
          if (!redes.length) { todas.focus(); return; }
          const h = { id: uid(), t: Date.now(), redes };
          if (sel.modo === "foto") {
            if (!sel.foto) { q("#neError").textContent = "Elige una foto primero."; return; }
            Object.assign(h, { foto: sel.foto, texto: ley.value.trim() });
          } else {
            const t = txt.value.trim();
            if (!t) { txt.focus(); return; }
            Object.assign(h, { fondo: sel.fondo, emoji: sel.emoji, texto: t });
          }
          S.misHistorias.push(h);
          if (!guardarDatosYa()) {
            S.misHistorias.pop();
            toast({ titulo: "No cupo", texto: "El navegador se quedó sin espacio para guardar la foto. Borra estados viejos o usa una foto más chica." });
            return;
          }
          irA("estados");
          seguirEnvio(cuerpo, h, redes, sel.modo === "foto" ? sel.archivo : null);
        });
      }
    });
  }

  /* ================= PERFILES ================= */
  function abrirPerfil(cid) {
    const c = S.contactos[cid];
    if (!c) return;
    const misma = Object.values(S.contactos).filter(x => x.persona && x.persona === c.persona && visibleContacto(x));
    if (!misma.length) misma.push(c);
    const hist = misma.flatMap(x => historiasVivas(x).map(h => ({ h, x })));
    Ventanas.abrir({
      id: "perfil:" + cid, titulo: "Perfil de " + c.nombre, icono: glifo("g-perfil", ""), ancho: 470, alto: 600,
      contenido: cuerpo => {
        cuerpo.style.setProperty("--rc", red(c.red).rc);
        cuerpo.innerHTML = `<div class="pf-cab banda"><div class="banda-lineas"></div>${avatarHtml(c, 92, { historia: hist.length > 0, vista: todoVisto(c) })}
            <div><div class="pf-nom">${esc(c.nombre)}</div><div class="pf-msj">${previaHtml(c.mensaje || "", S.prefs.atajos)}</div><div class="pf-msj">${esc(c.grupo ? "Grupo" : ESTADOS[c.estado] || "")}</div></div></div>
          <div class="v-scroll">
            <h2 class="sec">Está en</h2><div class="pf-redes">${misma.map(x => `<div class="pf-red">${icoRed(x.red)}<div><b>${esc(red(x.red).nombre)}</b><small>${esc(x.usuario || x.nombre)}</small></div><button class="btn" data-chat="${esc((chatDe(x.id) || {}).id || "")}">Abrir chat</button></div>`).join("")}</div>
            ${misma.length > 1 ? '<p class="nota">Aló! junta a la misma persona aunque te hable por distintas apps.</p>' : ""}
            <h2 class="sec">Estados de hoy</h2>${hist.length ? `<div class="pf-hist">${hist.map(({ h, x }) => `<button class="mini-h ${esc(h.foto ? "f10" : h.fondo || "f2")}" data-ver="${esc(x.id)}">${h.foto ? `<img src="${esc(h.foto)}" alt="">` : emoHtml(h.emoji || "")}<span>${previaHtml(h.texto || "")}</span></button>`).join("")}</div>` : '<p class="nota">No ha subido estados hoy.</p>'}
            <h2 class="sec">Avisos</h2><label class="opcion"><input type="checkbox" id="pfMute"${S.silenciados[(chatDe(cid) || {}).id] ? " checked" : ""}><span>Silenciar este chat<small>No suena ni aparece el globito cuando escribe.</small></span></label>
          </div>`;
        cuerpo.addEventListener("click", e => {
          const b = e.target.closest("[data-chat]");
          if (b && b.dataset.chat) { Ventanas.cerrar("perfil:" + cid); if (S.pestana !== "chats") irA("chats"); abrirChat(b.dataset.chat); }
          const ver = e.target.closest("[data-ver]");
          if (ver) abrirVisor([ver.dataset.ver]);
        });
        $("#pfMute", cuerpo).addEventListener("change", e => {
          const ch = chatDe(cid);
          if (!ch) return;
          if (e.target.checked) S.silenciados[ch.id] = true; else delete S.silenciados[ch.id];
          guardarDatos(); pintarLista();
        });
      }
    });
  }

  /* quién es en WhatsApp la persona de un chat. Desde 2025 WhatsApp usa un código (LID) en vez del número: @whatsapp_lid-123…;
     hasta la 0.8.0 aquí se buscaba solo el número y por eso no salía el botón de llamar (test/prueba_puentes.js) */
  function numeroWa(ch, c) {
    if (!ch || ch.red !== "wa" || tipoChat(ch) !== "dm") return "";
    return (/^@whatsapp_((?:lid-)?\d{5,20}):/.exec((c && c.usuario) || "") || [])[1] || "";
  }
  /* 0.9.11: un grupo de WhatsApp al que se puede llamar (el puente guarda su código) */
  const grupoWa = ch => { if (!ch || ch.red !== "wa" || ch.con !== "matrix" || tipoChat(ch) !== "grupo") return ""; const g = Matrix.canalPuente(ch); return /^\d[\d-]{4,40}@g\.us$/.test(g) ? g : ""; };
  /* ================= LLAMADAS DE WHATSAPP DENTRO DE ALÓ! (voz) =================
     Van en el mismo puente, con el WhatsApp que ya tienes conectado: nada que activar (0.8.1). El audio y el video van por
     llamadas.js. Si este equipo no deja usar el micrófono, queda el plan B: abrirla en WhatsApp. */
  const LL = { ventana: null, estado: null, sondeo: 0, vista: null };
  const nombrePorNumero = num => { const c = Object.values(S.contactos).find(x => new RegExp("^@whatsapp_" + num + ":").test(x.usuario || "")); return c ? c.nombre : "+" + num; };
  const contactoPorNumero = (num, red = "wa", nombre = "") => Object.values(S.contactos).find(x => new RegExp("^@" + (red === "tg" ? "telegram" : "whatsapp") + "_" + num + ":").test(x.usuario || "")) || { nombre: String(nombre || "").replace(/^~\s*/, "") || (red === "tg" ? "Alguien de Telegram" : /^\d/.test(num) ? "+" + num : "Alguien de WhatsApp"), emoji: "📞", fondo: "f1" };
  /* WhatsApp y Telegram hablan con el mismo programa (alo-llamadas): Telegram va bajo /tg/ */
  const rutaLl = (x, red = LL.red) => "/_alo/llamadas/" + (red === "tg" ? "tg/" : "") + x;
  async function estadoLlamadas(red = "wa") { try { return await Matrix.alo("GET", rutaLl("estado", red)); } catch (e) { return null; } }
  const numeroTg = (ch, c) => (!ch || ch.red !== "tg" || tipoChat(ch) !== "dm") ? "" : ((/^@telegram_(\d{3,20}):/.exec((c && c.usuario) || "") || [])[1] || "");
  const esAloDm = ch => !!ch && ch.con === "matrix" && ch.red === "alo" && tipoChat(ch) === "dm";
  /* 0.7.5 · Instagram: el chat en instagram.com (el puente guarda su ID) */
  const hiloIg = ch => (!ch || ch.red !== "ig" || ch.con !== "matrix") ? "" : (/^\d{3,40}$/.test(Matrix.canalPuente(ch)) ? Matrix.canalPuente(ch) : "");
  /* Instagram no tiene un protocolo de llamadas abierto: Aló! abre el cliente de llamadas de instagram.com en una ventana
     suya (en Windows y en el celu), con tu sesión guardada, y toca solo el botón de llamar. Cerrarla corta la llamada. */
  function llamarIg(chatId, video, soloVer) {
    const ch = S.chats[chatId], c = ch && S.contactos[ch.contacto], hilo = hiloIg(ch);
    if (!hilo) return;
    const url = "https://www.instagram.com/direct/t/" + hilo + "/", datos = JSON.stringify({ url, video: !!video, nombre: (c && c.nombre) || "", usuario: (Matrix.sesion() || {}).usuario || "", solo: !!soloVer });
    const aviso = () => { if (!soloVer) toast({ titulo: (video ? "🎥 Videollamada" : "📞 Llamada") + " de Instagram", red: "ig", texto: "Llamando a " + ((c && c.nombre) || "esa persona") + "… Cerrar la ventana corta." }); };
    if (typeof window.aloLlamadaInstagram === "function") { aviso(); return window.aloLlamadaInstagram(datos); }
    if (window.AloAndroid && typeof window.AloAndroid.llamadaInstagram === "function") { aviso(); return window.AloAndroid.llamadaInstagram(datos); }
    /* en un navegador: la misma página de Instagram en una ventanita aparte */
    const w = window.open(url + "?alo_llamar=" + (video ? "video" : "audio"), "alo-instagram", "popup,width=520,height=780");
    if (!w) abrirFuera(url);
    toast({ titulo: "Llamada de Instagram", red: "ig", dura: 9000, texto: "Se abrió el chat en Instagram: toca " + (video ? "🎥" : "📞") + " arriba a la derecha. (En Aló! para Windows y en la APK se toca solo.)" });
  }
  async function llamar(chatId, video) {
    if (esAloDm(S.chats[chatId])) return llamarAlo(chatId, video);
    if (hiloIg(S.chats[chatId])) return llamarIg(chatId, video);
    { const ch = S.chats[chatId], c = ch && S.contactos[ch.contacto], id = numeroTg(ch, c); if (id) return llamarTg(id, video); }
    if (grupoWa(S.chats[chatId])) return elegirParaLlamar(chatId, !!video && Llamadas.hayVideo());
    const ch = S.chats[chatId], c = ch && S.contactos[ch.contacto], num = numeroWa(ch, c);
    if (!num) return;
    if (!Llamadas.disponible()) return planB(c, num, video, "Este navegador no deja usar el micrófono: las llamadas dentro de Aló! andan en Aló! para Windows, en la APK y por https.");
    if (enLlamada()) return toast({ titulo: "Aló!", texto: "Ya estás en una llamada." });
    const conVideo = !!video && Llamadas.hayVideo();
    abrirVentanaLlamada({ num, saliente: true, video: conVideo, red: "wa" });
    try { await Matrix.alo("POST", rutaLl("llamar", "wa"), { a: num, video: conVideo }); }
    catch (er) { anotarError("llamar: " + er.message); actualizarVentanaLlamada({ estado: "terminada", motivo: er.message }); }
  }
  /* llamar a un grupo: eliges a quiénes les suena. Hasta 31 vienen todos marcados; si son más, WhatsApp no deja, y eliges */
  const TOPE_GRUPAL = 31;
  function elegirParaLlamar(chatId, video) {
    const ch = S.chats[chatId], c = S.contactos[ch.contacto], info = Matrix.infoChat(ch), num = u => (/^@whatsapp_((?:lid-)?\d{5,20}):/.exec(u) || [])[1];
    if (!Llamadas.disponible()) return toast({ titulo: "Llamada grupal", texto: "Este navegador no deja usar el micrófono: funciona en Aló! para Windows, en la app del celu y por https." });
    if (enLlamada()) return toast({ titulo: "Aló!", texto: "Ya estás en una llamada." });
    const gente = ((info && info.miembros) || []).filter(m => !m.yo && num(m.id)).map(m => ({ num: num(m.id), id: m.id, nombre: m.nombre })), todos = gente.length <= TOPE_GRUPAL, van = new Set(todos ? gente.map(g => g.num) : []);
    if (!gente.length) return toast({ titulo: "Llamada grupal", texto: "Todavía están llegando los integrantes de este grupo. Prueba en un momento." });
    Ventanas.abrir({ id: "llamar-grupo", titulo: (video ? "Videollamar a " : "Llamar a ") + c.nombre, icono: glifo(video ? "g-video" : "g-tel", ""), ancho: 400, alto: 540, clase: "v-lg", sinMax: true, contenido: cuerpo => {
      cuerpo.innerHTML = `<div class="lg"><p class="nota">${todos ? "Les va a sonar a los que dejes marcados. Está en prueba: parte con dos o tres amigos." : `Son ${gente.length}, y WhatsApp deja hasta ${TOPE_GRUPAL + 1} en una llamada: elige a quiénes les suena.`}</p><input type="search" class="lg-buscar" placeholder="Buscar en el grupo" aria-label="Buscar en el grupo">
        <div class="lg-lista v-scroll">${gente.map(g => `<label class="lg-p" data-n="${esc(g.nombre.toLowerCase())}"><input type="checkbox" value="${g.num}"${van.has(g.num) ? " checked" : ""}><span class="lg-foto" data-av="${esc(g.id)}">${esc((g.nombre.trim()[0] || "?").toUpperCase())}</span><b>${esc(g.nombre)}</b></label>`).join("")}</div>
        <div class="pt-acciones"><button type="button" class="btn" data-lg="ninguno">${todos ? "Desmarcar todos" : "Limpiar"}</button><button type="button" class="btn-aero" data-lg="llamar">${glifo(video ? "g-video" : "g-tel", "")} <span></span></button></div></div>`;
      const bt = $('[data-lg="llamar"]', cuerpo), pinta = () => { $("span", bt).textContent = van.size ? "Llamar a " + van.size : "Elige a quién"; bt.disabled = !van.size || van.size > TOPE_GRUPAL; if (van.size > TOPE_GRUPAL) $("span", bt).textContent = "Máximo " + TOPE_GRUPAL; }; pinta();
      $$(".lg-foto", cuerpo).forEach(x => { const pon = u => { if (u) x.innerHTML = `<img src="${esc(u)}" alt="">`; }; pon(Matrix.fotoDe(ch.id, x.dataset.av, pon)); });
      cuerpo.addEventListener("change", e => { if (e.target.type !== "checkbox") return; if (e.target.checked) van.add(e.target.value); else van.delete(e.target.value); pinta(); });
      $(".lg-buscar", cuerpo).addEventListener("input", e => { const t = e.target.value.trim().toLowerCase(); $$(".lg-p", cuerpo).forEach(x => { x.hidden = !!t && !x.dataset.n.includes(t); }); });
      cuerpo.addEventListener("click", e => { const b = e.target.closest("[data-lg]"); if (!b) return; if (b.dataset.lg === "ninguno") { van.clear(); $$("input[type=checkbox]", cuerpo).forEach(x => { x.checked = false; }); return pinta(); } Ventanas.cerrar("llamar-grupo"); llamarGrupo(chatId, gente.filter(g => van.has(g.num)), video); });
    } });
  }
  async function llamarGrupo(chatId, gente, video) {
    const ch = S.chats[chatId]; LL.gente = {}; gente.forEach(g => { const x = LL.gente[g.num] = { nombre: g.nombre }; x.foto = Matrix.fotoDe(ch.id, g.id, u => { x.foto = u; }) || ""; });
    abrirVentanaLlamada({ num: gente[0].num, saliente: true, red: "wa", video: !!video, grupo: gente.length > 1 ? S.contactos[ch.contacto] : null, gente: gente.map(g => ({ con: g.num, nombre: g.nombre, estado: "" })) });
    /* si quedó una sola persona, es una llamada de a dos */
    try { await Matrix.alo("POST", rutaLl("llamar", "wa"), gente.length > 1 ? { grupo: grupoWa(ch), con: gente.map(g => g.num), video: !!video } : { a: gente[0].num, video: !!video }); }
    catch (er) { anotarError("llamar al grupo: " + er.message); actualizarVentanaLlamada({ estado: "terminada", motivo: er.message }); }
  }
  /* quiénes están: prendido el que ya entró, apagado al que todavía le suena */
  function genteLlamada(l) {
    /* el nombre: tu contacto; si no lo tienes, el que trae el grupo; si no, el que diga WhatsApp. Y su foto del grupo */
    const con = x => { const c = contactoPorNumero(x.con, "wa", x.nombre), g = LL.gente && LL.gente[x.con]; return c.id || !g ? (c.id ? c : Object.assign({}, c, { emoji: "" })) : { nombre: g.nombre, foto: g.foto || "", emoji: "", fondo: "f1" }; }, entro = x => x.estado === "connected";
    return l.slice().sort((a, b) => entro(b) - entro(a)).map(x => { const c = con(x); return `<span class="ll-p${entro(x) ? " entro" : ""}" title="${esc(c.nombre)}: ${entro(x) ? "en la llamada" : "le está sonando"}">${avatarHtml(c, 40, { titulo: false, punto: false })}<small>${esc(String(c.nombre).split(" ")[0].slice(0, 12))}</small></span>`; }).join("");
  }
  /* 0.7.6 · la ventana de llamada (una sola para todas las redes): auroras del color de la red, tu contacto en su marco de
     vidrio con reflejo, ondas mientras suena y los dos medidores de voz de verdad. Todo se mueve con transform/opacity. */
  function vistaLlamada(o) {
    const c = o.c, av = avatarHtml(c, 128, { titulo: false, punto: false });
    return `<div class="llamada${o.enCurso === false ? "" : " en-curso"}${o.video ? " con-video" : ""}" style="--rc:${red(o.red).rc}">
      <div class="ll-fondo" aria-hidden="true"><i></i><i></i></div>
      ${o.medios || ""}
      <div class="ll-centro">
        <div class="ll-marco"><div class="ll-ondas" aria-hidden="true"><i></i><i></i><i></i></div><i class="ll-voz" id="llVoz" aria-hidden="true"></i>${av}</div>
        <div class="ll-reflejo" aria-hidden="true">${av}</div>
        <div class="ll-datos"><div class="ll-nom">${esc(c.nombre)}</div><div class="ll-sub">${icoRed(o.red)} <span id="llEstado" role="status">${o.texto}</span></div></div>
        ${o.niveles ? `<div class="ll-niveles"><label>Tú<span><i id="llYo"></i></span></label><label>${esc(String(c.nombre).split(" ")[0].slice(0, 12))}<span><i id="llEl"></i></span></label></div>` : ""}
        <div class="ll-gente" id="llGente" role="group" aria-label="Quiénes están"${o.gente ? "" : " hidden"}>${o.gente ? genteLlamada(o.gente) : ""}</div>
        ${o.nota || ""}
      </div>
      <div class="ll-panel"><div class="ll-botones" id="llBotones">${o.botones || ""}</div></div></div>`;
  }
  const btnLl = {
    colgar: (txt = "Colgar") => `<button type="button" class="ll-colgar" data-ll="colgar" title="${txt}">${glifo("g-tel", "")}<span>${txt}</span></button>`,
    contestar: video => `<button type="button" class="ll-contestar" data-ll="contestar" title="Contestar">${glifo(video ? "g-video" : "g-tel", "")}<span>Contestar</span></button>`,
    mudo: () => `<button type="button" class="ll-mudo" data-ll="mudo" aria-pressed="${!!vistaLlamada.mudo}" title="Silenciar mi micrófono">${glifo("g-mic", "")}<span>Silenciar</span></button>`,
    llenar: () => '<button type="button" class="ll-mudo ll-llenar" data-ll="llenar" title="Ver el video completo o llenando la ventana" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span>Entero</span></button>',
    camara: on => `<button type="button" class="ll-mudo ll-cam" data-ll="camara" aria-pressed="${!!on}" title="Prender o apagar mi cámara">${glifo("g-video", "")}<span>Cámara</span></button>`
  };
  const duracionLl = desde => { const s = Math.max(0, Math.floor((Date.now() - desde) / 1000)); return (s >= 3600 ? Math.floor(s / 3600) + ":" + String(Math.floor(s / 60) % 60).padStart(2, "0") : Math.floor(s / 60)) + ":" + String(s % 60).padStart(2, "0"); };
  /* las luces de voz: tu micrófono, su voz, y el marco que se prende cuando habla */
  function nivelesLlamada(vista, yo, el) {
    if (!vista) return;
    const poner = (id, v) => { const i = $(id, vista); if (i) i.style.transform = "scaleX(" + Math.min(1, v * 3) + ")"; };
    if (yo != null) poner("#llYo", yo);
    if (el != null) { poner("#llEl", el); const m = $("#llVoz", vista); if (m) { m.style.opacity = Math.min(1, el * 4); m.style.transform = "scale(" + (1 + Math.min(.16, el * .4)) + ")"; } }
  }
  /* con video: los controles se esconden solos, tu cámara se arrastra a cualquier esquina y doble clic = pantalla completa */
  /* 0.9.5 · su video llena la ventana. Si es muy angosto o muy ancho para ella, se recorta un poco (mirando a la cara, no al centro exacto);
     con «Entero» se ve completo, y atrás va la misma imagen borrosa en vez de negro */
  function acomodarVideo(cuerpo) {
    const caja = $("#llVideo", cuerpo), v = caja && ($("#llRemoto", caja) || $("#llRemotoV", caja)), an = v && (v.videoWidth || v.width), al = v && (v.videoHeight || v.height);
    if (!an || !al || !caja.clientWidth) return;
    const r = an / al, R = caja.clientWidth / caja.clientHeight, pierde = 1 - Math.min(r / R, R / r), entero = acomodarVideo.modo ? acomodarVideo.modo === "entero" : pierde > .55;
    v.style.objectFit = entero ? "contain" : "cover"; v.style.objectPosition = r < R ? "50% 32%" : "50% 50%";
    caja.classList.toggle("entero", entero && pierde > .03);
    const b = $('[data-ll="llenar"]', cuerpo); if (b) { b.hidden = pierde < .06; b.setAttribute("aria-pressed", String(!entero)); $("span", b).textContent = entero ? "Llenar" : "Entero"; }
  }
  function moverVideoLlamada(cuerpo, mio) {
    const ll = $(".llamada", cuerpo);
    { const cv = $(".ll-video", cuerpo), atras = $("#llAtras", cuerpo); acomodarVideo.modo = "";
      if (cv) new ResizeObserver(() => acomodarVideo(cuerpo)).observe(cv);
      if (atras) { const x = atras.getContext("2d"), tic = setInterval(() => { if (!atras.isConnected) return clearInterval(tic); if (!cv.classList.contains("entero")) return; const f = $("#llRemoto", cv) || $("#llRemotoV", cv); try { x.drawImage(f, 0, 0, 24, 24); } catch (e) { /* aún sin imagen */ } }, 400); } }
    let t = 0;
    const despertar = () => { ll.classList.remove("quieta"); clearTimeout(t); t = setTimeout(() => { if (ll.classList.contains("viendo") && ll.classList.contains("activa")) ll.classList.add("quieta"); }, 3500); };
    ["pointermove", "pointerdown", "keydown", "focusin"].forEach(e => ll.addEventListener(e, despertar));
    despertar();
    const caja = $(".ll-video", cuerpo);
    if (caja) caja.addEventListener("dblclick", e => { if (e.target === mio) return; try { const d = docDe(ll); (d.fullscreenElement ? d.exitFullscreen() : ll.requestFullscreen()).catch(() => {}); } catch (er) { /* no se puede */ } });
    if (!mio) return;
    let ini = null;
    mio.addEventListener("pointerdown", e => { ini = { x: e.clientX, y: e.clientY }; mio.setPointerCapture(e.pointerId); mio.classList.add("moviendo"); });
    mio.addEventListener("pointermove", e => { if (ini) { mio.style.setProperty("--dx", e.clientX - ini.x + "px"); mio.style.setProperty("--dy", e.clientY - ini.y + "px"); } });
    ["pointerup", "pointercancel"].forEach(x => mio.addEventListener(x, () => {
      if (!ini) return;
      ini = null;
      const r = mio.getBoundingClientRect(), k = caja.getBoundingClientRect();
      mio.dataset.x = r.left + r.width / 2 < k.left + k.width / 2 ? "izq" : "der";
      mio.dataset.y = r.top + r.height / 2 < k.top + k.height / 2 ? "arr" : "aba";
      mio.classList.remove("moviendo"); mio.style.removeProperty("--dx"); mio.style.removeProperty("--dy");
    }));
  }
  /* plan B: la ventana de siempre, que la pasa a WhatsApp */
  function planB(c, num, video, motivo) {
    Ventanas.abrir({ id: "llamada:b" + num, titulo: (video ? "Videollamada" : "Llamada") + " · " + c.nombre, icono: glifo("g-tel", ""), ancho: 400, alto: 500, clase: "v-llamada", sinMax: true, redimensionable: false,
      contenido: cuerpo => {
        cuerpo.innerHTML = vistaLlamada({ c, red: "wa", enCurso: false, texto: (video ? "Videollamada" : "Llamada") + " por WhatsApp",
          nota: `<p class="nota">${esc(motivo)} Puedes llamarla en tu WhatsApp con un toque:</p>`,
          botones: `<button type="button" class="ll-mudo ll-ancho" data-ll="no"><span>Cancelar</span></button><button type="button" class="ll-contestar" data-ll="si">${glifo(video ? "g-video" : "g-tel", "")}<span>Abrir en WhatsApp</span></button>` });
        cuerpo.addEventListener("click", e => { const b = e.target.closest("[data-ll]"); if (!b) return; if (b.dataset.ll === "si") personaWa(num).then(p => abrirFuera(p.telefono ? "https://wa.me/" + p.telefono : "https://web.whatsapp.com/")); Ventanas.cerrar("llamada:b" + num); });
      } });
  }
  function abrirVentanaLlamada(e) {
    LL.red = e.red || "wa";
    const c = e.grupo || contactoPorNumero(e.num, LL.red, e.nombre);
    LL.estado = { grupal: !!e.grupo || !!e.grupal, estado: e.saliente ? "llamando" : "sonando", entrante: !e.saliente, con: e.num, video: !!e.video };
    LL.videoVivo = false;
    vistaLlamada.mudo = false;
    Ventanas.cerrar("llamada");
    Reproductor.callar(true);
    Ventanas.abrir({ id: "llamada", titulo: (e.video ? (LL.estado.grupal ? "Videollamada grupal · " : "Videollamada · ") : LL.estado.grupal ? "Llamada grupal · " : "Llamada · ") + c.nombre, icono: glifo(e.video ? "g-video" : "g-tel", ""), ancho: e.video ? 560 : 400, alto: e.video ? 680 : 520, clase: "v-llamada", sinMax: !e.video, redimensionable: !!e.video,
      /* cerrar con la X (o «atrás» en el celu) cuelga y suelta el micrófono: antes la llamada seguía sin ventana */
      alCerrar: () => {
        clearInterval(LL.sondeo); Llamadas.sonar(false); Llamadas.pararAudio(); Llamadas.pararVideo(); Reproductor.callar(false);
        if (LL.estado && LL.estado.estado !== "terminada") { LL.estado.estado = "terminada"; Matrix.alo("POST", rutaLl("colgar"), {}).catch(() => {}); }
        LL.vista = null;
      },
      contenido: cuerpo => {
        cuerpo.innerHTML = vistaLlamada({ c, red: LL.red, video: e.video, niveles: true, gente: LL.estado.grupal ? e.gente || [] : null,
          texto: e.saliente ? "Llamando…" : LL.estado.grupal ? "Te invita a una " + (e.video ? "video" : "") + "llamada grupal de " + red(LL.red).nombre : (e.video ? "Videollamada de " : "Te está llamando por ") + red(LL.red).nombre,
          medios: `<div class="ll-video" id="llVideo"${e.video ? "" : " hidden"}><canvas id="llAtras" class="ll-atras" width="24" height="24" aria-hidden="true"></canvas><canvas id="llRemoto"></canvas><span class="ll-yo"><video id="llLocal" autoplay muted playsinline></video></span></div>` });
        moverVideoLlamada(cuerpo, $(".ll-yo", cuerpo));
        LL.vista = cuerpo;
        pintarBotonesLlamada();
        cuerpo.addEventListener("click", ev => {
          const b = ev.target.closest("[data-ll]");
          if (!b) return;
          const a = b.dataset.ll;
          if (a === "llenar") { acomodarVideo.modo = b.getAttribute("aria-pressed") === "true" ? "entero" : "llenar"; return acomodarVideo(cuerpo); }
          if (a === "contestar") contestarLlamada();
          else if (a === "colgar") colgarLlamada();
          else if (a === "mudo") { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); vistaLlamada.mudo = on; Llamadas.silenciar(on); if (LL.red !== "tg") Matrix.alo("POST", rutaLl("silencio"), { on }).catch(() => {}); }
          else if (a === "camara") {
            const on = b.getAttribute("aria-pressed") !== "true";
            b.setAttribute("aria-pressed", on);
            if (LL.red !== "tg") Matrix.alo("POST", rutaLl("video/camara"), { on }).catch(er => anotarError("cámara: " + er.message));
            if (on && !LL.videoVivo) empezarVideoLlamada(); else Llamadas.camara(on);
          }
        });
      } });
    if (e.saliente) empezarAudioLlamada();
    clearInterval(LL.sondeo);
    LL.sondeo = setInterval(async () => { const s = await estadoLlamadas(LL.red); if (s) actualizarVentanaLlamada(s.llamada || { estado: "terminada" }); }, 1000);
  }
  function pintarBotonesLlamada() {
    const b = LL.vista && $("#llBotones", LL.vista);
    if (!b) return;
    const sonando = LL.estado.entrante && LL.estado.estado === "sonando";
    LL.vista.querySelector(".llamada").classList.toggle("sonando", sonando);
    b.innerHTML = sonando ? btnLl.colgar("Rechazar") + btnLl.contestar(LL.estado.video) : btnLl.mudo() + (Llamadas.hayVideo() && (!LL.estado.grupal || LL.estado.video) ? btnLl.camara(LL.videoVivo) + (LL.estado.grupal ? "" : btnLl.llenar()) : "") + btnLl.colgar();
    acomodarVideo(LL.vista);
  }
  function actualizarVentanaLlamada(info) {
    if (!LL.vista || !LL.vista.isConnected) { clearInterval(LL.sondeo); return; }
    const antes = LL.estado.estado;
    Object.assign(LL.estado, info);
    const t = $("#llEstado", LL.vista), est = LL.estado.estado;
    if (info.gente) { const g = $("#llGente", LL.vista), h = genteLlamada(info.gente); if (g && g._h !== h) { g._h = h; g.innerHTML = h; g.hidden = false; } }
    LL.vista.querySelector(".llamada").classList.toggle("activa", est === "en-llamada");
    if (est === "en-llamada") { if (info.activa) LL.estado.desde = info.activa; t.textContent = "En llamada · " + duracionLl(LL.estado.desde || Date.now()); }
    /* video: el otro prendió su cámara, pidió pasar a video, o la llamada ya era con video */
    if (est === "en-llamada" && Llamadas.hayVideo() && (!LL.estado.grupal || LL.estado.video)) {
      if (info.quiere_video && LL.red !== "tg") Matrix.alo("POST", rutaLl("video/aceptar"), {}).catch(() => {});
      if ((LL.estado.video || info.video_suyo || info.quiere_video) && !LL.videoVivo) empezarVideoLlamada();
      if (info.orientacion != null) Llamadas.girar(info.orientacion);
    }
    if (est === "en-llamada") { /* el tiempo ya quedó escrito arriba */ }
    else if (est === "terminada") {
      LL.vista.querySelector(".llamada").classList.add("terminada");
      t.textContent = "Llamada terminada" + (antes === "en-llamada" && LL.estado.desde ? " · duró " + duracionLl(LL.estado.desde) : "") + (info.motivo && !/hangup|terminate|colg/i.test(info.motivo) ? " (" + info.motivo + ")" : "");
      clearInterval(LL.sondeo); Llamadas.pararAudio(); Llamadas.pararVideo(); Llamadas.sonar(false);
      { const v = LL.vista; setTimeout(() => { if (LL.vista === v) Ventanas.cerrar("llamada"); }, 2500); } /* si ya partió otra llamada, esa no se cierra */
    } else t.textContent = { llamando: "Llamando…", sonando: LL.estado.entrante ? (LL.estado.grupal ? "Te invita a una llamada grupal de " : "Te está llamando por ") + red(LL.red).nombre : "Sonando…", conectando: "Conectando…", esperando: "Esperando…" }[est] || est;
    if (antes !== est) { pintarBotonesLlamada(); if (est !== "sonando") quitarToast("llamada"); }
  }
  async function empezarAudioLlamada() {
    const s = Matrix.sesion();
    const url = s.hs.replace(/^http/, "ws").replace(/\/$/, "") + rutaLl("audio") + "?access_token=" + encodeURIComponent(s.token);
    try {
      await Llamadas.empezarAudio(url, (yo, el) => {
        nivelesLlamada(LL.vista, yo, el);
      }, { opus: LL.red === "tg" });
      if (!LL.vista) Llamadas.pararAudio(); /* cerraste mientras se prendía el micrófono */
    } catch (e) { anotarError("audio de la llamada: " + e.message); toast({ titulo: "Sin micrófono", texto: "Aló! no pudo usar tu micrófono: " + e.message }); }
  }
  /* la videollamada: tu cámara chica en la esquina y su video grande */
  async function empezarVideoLlamada() {
    if (!LL.vista || LL.videoVivo) return;
    LL.videoVivo = true;
    const s = Matrix.sesion(), caja = $("#llVideo", LL.vista);
    caja.hidden = false;
    LL.vista.querySelector(".llamada").classList.add("con-video");
    const url = s.hs.replace(/^http/, "ws").replace(/\/$/, "") + rutaLl("video") + "?access_token=" + encodeURIComponent(s.token);
    try {
      if (LL.estado.grupal) { caja.classList.add("grupal"); if (!$(".ll-grilla", caja)) caja.insertAdjacentHTML("beforeend", '<div class="ll-grilla"></div>'); }
      await Llamadas.empezarVideo(url, $("#llLocal", caja), $("#llRemoto", caja), { cuadro: cuadroDe, vp8: LL.red === "tg", alError: t => anotarError("video de la llamada: " + t), alMedir: () => LL.vista && acomodarVideo(LL.vista), alVer: () => { caja.classList.add("viendo"); if (caja.parentNode) caja.parentNode.classList.add("viendo"); } });
      if (!LL.vista) return Llamadas.pararVideo();
      const b = $('[data-ll="camara"]', LL.vista); if (b) b.setAttribute("aria-pressed", "true");
    } catch (e) { LL.videoVivo = false; anotarError("cámara: " + e.message); toast({ titulo: "Sin cámara", texto: "Aló! no pudo usar tu cámara: " + e.message }); }
  }
  /* en una videollamada grupal, un cuadro por persona: aparece cuando llega su primera imagen */
  function cuadroDe(con) {
    const g = LL.vista && $(".ll-grilla", LL.vista); if (!g) return null; let c = $(`[data-con="${CSS.escape(con)}"]`, g); if (c) return $("canvas", c);
    const x = (LL.estado.gente || []).find(y => y.con === con) || { con }, p = contactoPorNumero(con, "wa", x.nombre), n = p.id ? p.nombre : (LL.gente && LL.gente[con] || p).nombre;
    c = nodo(`<div class="ll-casilla" data-con="${esc(con)}"><canvas></canvas><b>${esc(n)}</b></div>`); g.appendChild(c); g.dataset.n = g.children.length; return $("canvas", c);
  }
  async function contestarLlamada() {
    Llamadas.sonar(false);
    await empezarAudioLlamada();
    if (LL.estado.video) empezarVideoLlamada();
    try { await Matrix.alo("POST", rutaLl("contestar"), {}); } catch (e) { toast({ titulo: "No se pudo contestar", texto: e.message }); }
  }
  async function colgarLlamada() {
    Llamadas.sonar(false); Llamadas.pararVideo();
    try { await Matrix.alo("POST", rutaLl("colgar"), {}); } catch (e) { /* igual se cierra */ }
    actualizarVentanaLlamada({ estado: "terminada" });
  }
  /* ---------- TELEGRAM: alo-llamadas con su propia sesión de Telegram (QR una vez) ---------- */
  async function llamarTg(id, video) {
    if (!(await soyDueno()) || !Llamadas.disponible()) return toast({ titulo: "Telegram", texto: "Las llamadas de Telegram funcionan desde Aló! para Windows (y una vez que entras ahí con tu cuenta, también desde tu celu)." });
    const e = await estadoLlamadas("tg");
    if (!e || e.activo === false || !e.vinculado) return activarTelegram(() => llamarTg(id, video));
    const conVideo = !!video && Llamadas.hayVideo();
    abrirVentanaLlamada({ num: id, saliente: true, video: conVideo, red: "tg" });
    empezarAudioLlamada();
    try { await Matrix.alo("POST", rutaLl("llamar", "tg"), { usuario: id, video: conVideo }); }
    catch (er) { anotarError("llamar por Telegram: " + er.message); actualizarVentanaLlamada({ estado: "terminada", motivo: er.message }); }
  }
  function activarTelegram(despues) {
    Ventanas.abrir({ id: "activar-telegram", titulo: "Llamadas de Telegram en Aló!", icono: icoRed("tg", false), ancho: 460, alto: 600, sinMax: true,
      contenido: async cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll act-llamadas"><div class="al-cab tg">${icoRed("tg", false)}<b>Llama por Telegram sin salir de Aló!</b></div>
          <p>Aló! abre su propia sesión de Telegram solo para las llamadas (como Telegram para PC). Se hace <b>una sola vez</b>.</p>
          <ol><li>Abre Telegram en tu celu ▸ <b>Ajustes</b> ▸ <b>Dispositivos</b> ▸ <b>Vincular dispositivo de escritorio</b>.</li><li>Escanea este código:</li></ol>
          <div class="al-qr" id="tgQr"><span class="vista-progreso lenta"><i></i></span><small>Encendiendo…</small></div>
          <form class="tg-clave" id="tgClave" hidden><label class="campo">Tu contraseña de Telegram (verificación en dos pasos)<input type="password" id="tgClaveIn" autocomplete="current-password"></label><button class="btn-aero" type="submit">Seguir</button></form>
          <p class="nota" id="tgNota">Llamadas de voz y video 1 a 1. Como los puentes, es una forma no oficial: Telegram la permite con tu propia clave de app.</p></div>`;
        const qr = $("#tgQr", cuerpo), form = $("#tgClave", cuerpo);
        try { await Matrix.alo("POST", "/_alo/llamadas/activar", {}); } catch (er) { qr.innerHTML = `<small>No se pudo: ${esc(er.message)}</small>`; return; }
        form.onsubmit = ev => { ev.preventDefault(); Matrix.alo("POST", rutaLl("clave", "tg"), { clave: $("#tgClaveIn", cuerpo).value }).catch(() => {}); form.hidden = true; qr.innerHTML = '<small>Revisando…</small>'; };
        let ultimo = "";
        const t = setInterval(async () => {
          if (!cuerpo.isConnected) return clearInterval(t);
          const e = await estadoLlamadas("tg");
          if (!e) return;
          if (e.vinculado) { clearInterval(t); qr.innerHTML = '<b class="al-listo">✓ ¡Listo! Telegram vinculado.</b>'; setTimeout(() => { Ventanas.cerrar("activar-telegram"); if (despues) despues(); }, 1200); }
          else if (e.falla && !e.qr) qr.innerHTML = `<small>${esc(e.falla)}</small>`;
          else if (e.pide_clave) { form.hidden = false; qr.innerHTML = "<small>Telegram pide tu contraseña de dos pasos (abajo).</small>"; }
          else if (e.qr && e.qr !== ultimo) { ultimo = e.qr; try { qr.innerHTML = QR.svg(e.qr, { nivel: "L", tam: 236, etiqueta: "Código QR para vincular Telegram" }); } catch (er) { qr.textContent = "No se pudo dibujar el código."; } }
        }, 1500);
      } });
  }

  /* ---------- Aló! a Aló!: WebRTC directo (voz y video), señales por el chat ---------- */
  const AL = { vista: null, reloj: 0, chat: null };
  function uiAlo() {
    const v = AL.vista;
    return {
      local: v && $("#llLocalV", v), remoto: v && $("#llRemotoV", v),
      nivel: (yo, el) => nivelesLlamada(AL.vista, yo, el),
      alEstado: info => {
        if (!AL.vista || !AL.vista.isConnected) return;
        const t = $("#llEstado", AL.vista), est = info.estado;
        if (est !== "sonando") quitarToast("llamada");
        AL.estado = est;
        clearInterval(AL.reloj);
        if (est === "en-llamada") {
          AL.vista.querySelector(".llamada").classList.add("activa");
          AL.desde = info.activa || Date.now();
          const tic = () => { t.textContent = "En llamada · " + duracionLl(AL.desde); };
          tic(); AL.reloj = setInterval(tic, 1000);
        } else if (est === "terminada") {
          AL.vista.querySelector(".llamada").classList.add("terminada");
          t.textContent = "Llamada terminada" + (AL.desde ? " · duró " + duracionLl(AL.desde) : "");
          Llamadas.sonar(false);
          { const v = AL.vista; setTimeout(() => { if (AL.vista === v) Ventanas.cerrar("llamada"); }, 2200); }
        } else t.textContent = { llamando: "Llamando…", conectando: "Conectando…", sonando: "Te está llamando por Aló!" }[est] || est;
        pintarBotonesAlo();
      }
    };
  }
  function abrirVentanaAlo(chatId, saliente, video) {
    const ch = S.chats[chatId], c = S.contactos[ch.contacto] || { nombre: "?" };
    AL.chat = chatId; AL.estado = saliente ? "llamando" : "sonando"; AL.saliente = saliente; AL.desde = 0;
    vistaLlamada.mudo = false;
    Ventanas.cerrar("llamada");
    Reproductor.callar(true);
    Ventanas.abrir({ id: "llamada", titulo: (video ? "Videollamada · " : "Llamada · ") + c.nombre, icono: glifo(video ? "g-video" : "g-tel", ""), ancho: video ? 640 : 400, alto: video ? 600 : 520, clase: "v-llamada", sinMax: !video, redimensionable: !!video,
      alCerrar: () => {
        clearInterval(AL.reloj); Llamadas.sonar(false); Reproductor.callar(false);
        const manda = mandaAlo(chatId);
        AL.vista = null;
        if (Llamadas.pendienteRTC()) Llamadas.rechazarRTC(manda); else Llamadas.colgarRTC();
      },
      contenido: cuerpo => {
        cuerpo.innerHTML = vistaLlamada({ c, red: "alo", video, niveles: true, texto: saliente ? "Llamando…" : "Te está llamando por Aló!",
          medios: `<div class="ll-video" id="llVideo"${video ? "" : " hidden"}><canvas id="llAtras" class="ll-atras" width="24" height="24" aria-hidden="true"></canvas><video id="llRemotoV" autoplay playsinline></video><span class="ll-yo"><video id="llLocalV" autoplay muted playsinline></video></span></div>` });
        moverVideoLlamada(cuerpo, $(".ll-yo", cuerpo));
        { const rv = $("#llRemotoV", cuerpo), ver = () => { if (rv.videoWidth) { $("#llVideo", cuerpo).classList.add("viendo"); $(".llamada", cuerpo).classList.add("viendo"); acomodarVideo(cuerpo); } }; ["loadedmetadata", "resize", "playing"].forEach(x => rv.addEventListener(x, ver)); }
        AL.vista = cuerpo;
        if (!video) { const r = $("#llRemotoV", cuerpo); cuerpo.querySelector(".llamada").appendChild(r); r.hidden = true; } // sin video: el <video> solo suena
        pintarBotonesAlo();
        cuerpo.addEventListener("click", ev => {
          const b = ev.target.closest("[data-ll]");
          if (!b) return;
          const a = b.dataset.ll, manda = mandaAlo(chatId);
          if (a === "llenar") { acomodarVideo.modo = b.getAttribute("aria-pressed") === "true" ? "entero" : "llenar"; return acomodarVideo(cuerpo); }
          if (a === "contestar") { Llamadas.sonar(false); Llamadas.contestarRTC(manda, uiAlo()).catch(er => { if (er.message === "colgada") return; anotarError("contestar Aló!: " + er.message); toast({ titulo: "No se pudo contestar", texto: er.message }); }); }
          else if (a === "colgar") { Llamadas.sonar(false); if (Llamadas.pendienteRTC()) { Llamadas.rechazarRTC(manda); uiAlo().alEstado({ estado: "terminada" }); } else Llamadas.colgarRTC(); }
          else if (a === "mudo") { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); vistaLlamada.mudo = on; Llamadas.silenciarRTC(on); }
          else if (a === "camara") { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); Llamadas.camaraRTC(on); }
        });
      } });
  }
  function pintarBotonesAlo() {
    const b = AL.vista && $("#llBotones", AL.vista);
    if (!b) return;
    const sonando = !AL.saliente && AL.estado === "sonando", r = Llamadas.rtc();
    AL.vista.querySelector(".llamada").classList.toggle("sonando", sonando);
    b.innerHTML = sonando ? btnLl.colgar("Rechazar") + btnLl.contestar($(".llamada", AL.vista).classList.contains("con-video")) : btnLl.mudo() + (r && r.video ? btnLl.camara(true) + btnLl.llenar() : "") + btnLl.colgar();
    acomodarVideo(AL.vista);
  }
  const mandaAlo = chatId => (tipo, contenido) => Matrix.evento(S.chats[chatId], tipo, contenido);
  async function llamarAlo(chatId, video) {
    if (!Llamadas.disponible()) return toast({ titulo: "Sin micrófono", texto: "Este equipo no deja usar el micrófono (hace falta Aló! para Windows, la APK nueva o https)." });
    if (Llamadas.rtc()) return toast({ titulo: "Aló!", texto: "Ya estás en una llamada." });
    abrirVentanaAlo(chatId, true, !!video);
    try { await Llamadas.llamarRTC(mandaAlo(chatId), uiAlo(), !!video); pintarBotonesAlo(); }
    catch (e) { if (e.message === "colgada") return; anotarError("llamar Aló!: " + e.message); toast({ titulo: "No se pudo llamar", texto: e.message }); uiAlo().alEstado({ estado: "terminada" }); }
  }
  /* una señal de llamada que llegó por el chat (alguien te llama, contesta o cuelga) */
  function senalLlamada(chatId, e) {
    Llamadas.senalRTC(e, pend => {
      if (!Llamadas.disponible()) return Llamadas.rechazarRTC(mandaAlo(chatId));
      if (enLlamada()) {
        toast({ titulo: "📞 " + (S.contactos[(S.chats[chatId] || {}).contacto] || { nombre: "Alguien" }).nombre, texto: "Te llamó por Aló! mientras hablabas: le salió ocupado.", dura: 9000 });
        return Llamadas.rechazarRTC(mandaAlo(chatId));
      }
      abrirVentanaAlo(chatId, false, pend.video);
      pend.ui = uiAlo();
      Llamadas.sonar(true);
      const c = S.contactos[(S.chats[chatId] || {}).contacto] || { nombre: "Alguien" };
      toast({ id: "llamada", titulo: (pend.video ? "🎥 " : "📞 ") + c.nombre, texto: "Te está llamando por Aló!", dura: 20000, alClick: () => abrirChat(chatId) });
      if (typeof window.aloParpadear === "function") try { window.aloParpadear(); } catch (er) { /* sin parpadeo */ }
    }).catch(er => anotarError("señal de llamada: " + er.message));
  }

  /* las que te llegan: Aló! suena y te muestra quién llama (cada 3 s mira si hay una) */
  async function vigilarLlamadas() {
    if (!Matrix.sesion() || !Llamadas.disponible() || !conCuenta("tg") || !(await soyDueno())) return;
    const e = await estadoLlamadas("tg");
    if (e && e.activo !== false && e.llamada) sonarSiLlaman(e.llamada, "tg");
  }
  const conCuenta = r => !!(Puentes.deRed(r) && (Puentes.deRed(r).cuentas || []).length);
  /* WhatsApp: el puente no contesta hasta que algo cambia (?espera=), así que suena al tiro y sin preguntar a cada rato */
  async function vigilarWa() {
    const dormir = ms => new Promise(ok => setTimeout(ok, ms));
    for (let v = 0; ;) {
      if (!Matrix.sesion() || !Llamadas.disponible() || !(conCuenta("wa") || conCuenta("prueba"))) { v = 0; await dormir(3000); continue; }
      let e = null;
      try { e = await Matrix.alo("GET", rutaLl("estado", "wa") + "?v=" + v + "&espera=25000"); } catch (er) { v = 0; await dormir(6000); continue; }
      if (!e || e.activo === false) { v = 0; await dormir(8000); continue; }
      if (e.llamada) sonarSiLlaman(e.llamada, "wa");
      if (e.v) v = e.v; else await dormir(3000);
    }
  }
  /* el teléfono y el nombre de alguien de WhatsApp (se pregunta una vez) */
  function personaWa(id) {
    if (/^\d+$/.test(id)) return Promise.resolve({ telefono: id });
    const c = personaWa.c = personaWa.c || {};
    return c[id] || (c[id] = Matrix.alo("GET", "/_alo/puentes/whatsapp/v3/alo/persona?id=" + encodeURIComponent(id)).catch(() => { delete c[id]; return {}; }));
  }
  const enLlamada = () => !!((LL.vista && LL.estado.estado !== "terminada") || (AL.vista && AL.estado !== "terminada"));
  function sonarSiLlaman(l, redL) {
    if (l.entrante && l.estado === "sonando" && LL.ultima !== l.id) {
      LL.ultima = l.id;
      if (enLlamada()) { /* ya estás hablando: avisa y no te corta la que tienes */
        const c = contactoPorNumero(l.con, redL, l.nombre);
        return toast({ titulo: "📞 " + c.nombre, texto: "Te está llamando por " + red(redL).nombre + ". Toca para colgar la que tienes y ver esta.", dura: 20000, red: redL,
          alClick: () => { abrirVentanaLlamada({ num: l.con, nombre: l.nombre, saliente: false, video: !!l.video && Llamadas.hayVideo(), red: redL, grupal: !!l.grupal, gente: l.gente }); Llamadas.sonar(true); } });
      }
      abrirVentanaLlamada({ num: l.con, nombre: l.nombre, saliente: false, video: !!l.video && Llamadas.hayVideo(), red: redL, grupal: !!l.grupal, gente: l.gente });
      Llamadas.sonar(true);
      const c = contactoPorNumero(l.con, redL, l.nombre);
      toast({ id: "llamada", titulo: (l.video ? "🎥 " : "📞 ") + c.nombre, texto: (l.video ? "Videollamada de " : "Te está llamando por ") + red(redL).nombre, dura: 20000, red: redL, alClick: () => contestarLlamada() });
      if (typeof window.aloParpadear === "function") try { window.aloParpadear(); } catch (er) { /* sin parpadeo */ }
    }
  }

  /* ---------- Registro de errores y «Contar un problema» (todo queda en el servidor; nada sale a internet) ----------
     Los errores se anotan solos (anotarError → el servidor, errores.jsonl). «Contar un problema» es para lo que uno
     nota a mano: le llega a quien maneja el servidor, adentro de Aló!. El dueño ve todo junto en «Registro de errores». */
  async function datosDelEquipo() {
    const datos = ["Aló! " + VERSION + " · " + (CFG.nativo || "web") + " · " + navigator.userAgent.replace(/^Mozilla\/5.0 /, "").slice(0, 120)];
    if (Matrix.sesion()) {
      try { const e = await Matrix.alo("GET", "/_alo/estado"); datos.push("Servidor " + e.version + " · app " + e.app); } catch (er) { datos.push("Servidor: no responde (" + er.message + ")"); }
      const p = Puentes.datos();
      if (p && p.puentes) datos.push("Apps: " + p.puentes.map(x => x.id + "=" + x.estado + (x.version ? " v" + x.version : "") + ((x.cuentas || []).length ? " (conectada)" : "")).join(" · "));
      const d = Matrix.diagnostico();
      datos.push("Chats del servidor: " + d.salas + " (" + d.puentes + " de las apps) · sala de estados de WhatsApp: " + (d.salaEstados ? "sí" : "todavía no") + " · estados recibidos: " + d.estados + (d.estadosViejos ? " (" + d.estadosViejos + " de hace más de 24 h)" : "") + " · correo: " + CORREO.cuentas.length + " cuenta(s)");
    }
    if (errores.length) datos.push("--- errores en esta app ---\n" + errores.slice(-20).join("\n"));
    return datos.join("\n");
  }
  async function soyDueno() {
    if (soyDueno.v != null) return soyDueno.v;
    try { soyDueno.v = !!(await Matrix.alo("GET", "/_alo/yo")).dueno; } catch (e) { soyDueno.v = false; }
    return soyDueno.v;
  }
  async function reportarError() {
    if (Matrix.sesion() && await soyDueno()) return abrirRegistro();
    const anexo = await datosDelEquipo();
    Ventanas.abrir({ id: "reporte", titulo: "Contar un problema", icono: glifo("g-info", ""), ancho: 500, alto: 400,
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll reporte"><p class="nota">Cuenta qué pasó (qué tocaste, qué esperabas y qué salió). Le llega a quien maneja tu servidor de Aló!, con la versión y los errores que la app anotó sola. No va tu contraseña ni tus mensajes.</p>
          <textarea id="rpTexto" rows="5" placeholder="Ej: al tocar Archivados me sale vacío, y en el celu tengo 20 chats archivados"></textarea>
          <details><summary>Lo que se adjunta</summary><pre class="rp-anexo">${esc(anexo)}</pre></details>
          <div class="pt-acciones"><button type="button" class="btn-aero" id="rpMandar">Mandar</button></div><p class="nota" id="rpRes"></p></div>`;
        $("#rpMandar", cuerpo).onclick = async () => {
          const t = $("#rpTexto", cuerpo).value.trim();
          if (!t) return $("#rpTexto", cuerpo).focus();
          try {
            await Matrix.alo("POST", "/_alo/reporte", { titulo: t.split("\n")[0].slice(0, 90), texto: t + "\n\n" + anexo });
            $("#rpRes", cuerpo).textContent = "¡Listo! Le llegó a quien maneja el servidor. Gracias 🙌";
            $("#rpMandar", cuerpo).disabled = true;
          } catch (e) { $("#rpRes", cuerpo).textContent = "No se pudo mandar: " + e.message; }
        };
      } });
  }
  /* el dueño: todo lo que falló (solo) y lo que le contaron sus amigos, con un botón para copiarlo entero */
  async function abrirRegistro() {
    Ventanas.abrir({ id: "registro", titulo: "Registro de errores", icono: glifo("g-info", ""), ancho: 640, alto: 560,
      contenido: async cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll registro"><p class="nota">Cargando…</p></div>`;
        let r;
        try { r = await Matrix.alo("GET", "/_alo/errores"); } catch (e) { cuerpo.innerHTML = `<div class="v-scroll registro"><p class="nota">No se pudo leer: ${esc(e.message)}</p></div>`; return; }
        Almacen.escribir("reportesVistos", (r.reportes[0] || {}).fecha || "");
        const fecha = f => { const d = new Date(f); return isNaN(d) ? "" : d.toLocaleString("es-CL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); };
        const ORIGEN = { app: "App", servidor: "Servidor", whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Messenger", telegram: "Telegram", prueba: "Prueba" };
        const texto = ["Registro de errores de Aló!", await datosDelEquipo(), "Archivo: " + r.archivo, ""]
          .concat(r.reportes.map(x => "[reporte " + x.fecha + " · " + (x.nombre || x.usuario) + "] " + x.texto))
          .concat(r.errores.map(x => "[" + x.fecha + " · " + (ORIGEN[x.origen] || x.origen) + (x.usuario ? " · " + x.usuario : "") + (x.equipo ? " · " + x.equipo : "") + "] " + x.texto)).join("\n");
        cuerpo.innerHTML = `<div class="v-scroll registro">
          <p class="nota">Se anota solo: lo que falla en la app (la tuya y la de tus amigos), en el servidor y en cada app conectada. Todo queda en tu PC, en <code>${esc(r.archivo || "errores.jsonl")}</code>.</p>
          <div class="pt-acciones"><button type="button" class="btn-aero" id="rgCopiar">Copiar todo (para Claude o Gemini)</button><button type="button" class="btn" id="rgContar">Contar un problema</button></div>
          <h3 class="sec">Lo que te contaron <small>(${r.reportes.length})</small></h3>
          ${r.reportes.length ? r.reportes.map(x => `<div class="rg-item rg-reporte"><b>${esc(x.nombre || x.usuario)}</b> <small>${esc(fecha(x.fecha))}</small><p>${esc(String(x.texto).split("\n\n")[0])}</p></div>`).join("") : '<p class="nota">Nadie te ha contado nada todavía.</p>'}
          <h3 class="sec">Errores anotados solos <small>(${r.errores.length})</small></h3>
          ${r.errores.length ? r.errores.map(x => `<div class="rg-item"><span class="rg-origen o-${esc(x.origen)}">${esc(ORIGEN[x.origen] || x.origen)}</span> <small>${esc(fecha(x.fecha))}${x.usuario ? " · " + esc(x.usuario) : ""}</small><code>${esc(x.texto)}</code></div>`).join("") : '<p class="nota">No hay errores anotados. 🎉</p>'}
          <p class="nota" id="rgRes"></p></div>`;
        $("#rgCopiar", cuerpo).onclick = () => { try { navigator.clipboard.writeText(texto); $("#rgRes", cuerpo).textContent = "Copiado: pégaselo a Claude o a Gemini."; } catch (e) { /* sin portapapeles */ } };
        $("#rgContar", cuerpo).onclick = () => { soyDueno.v = false; reportarError().finally(() => { soyDueno.v = true; }); };
      } });
  }
  /* «Conectar mi celu»: la guía (el celu encuentra este PC solo y aquí se le dice que sí) y, de respaldo, el código de 6 números */
  function abrirVincular() {
    Ventanas.abrir({ id: "vincular", titulo: "Conectar mi celu", icono: glifo("g-cuentas", ""), ancho: 480, alto: 640, sinMax: true,
      contenido: cuerpo => {
        let reloj = 0, dejar = () => {};
        /* Android o iPhone: cada uno se conecta a su manera */
        const pestanas = cual => {
          cuerpo.firstElementChild.insertAdjacentHTML("afterbegin", `<div class="pestanas-v vc-cual" role="tablist">${[["android", "Android"], ["iphone", "iPhone"]].map(([k, t]) => `<button type="button" role="tab" data-cual="${k}" aria-selected="${k === cual}">${t}</button>`).join("")}</div>`);
          $(".vc-cual", cuerpo).onclick = e => {
            const b = e.target.closest("[data-cual]"); if (!b || b.dataset.cual === cual) return;
            dejar(); dejar = () => {}; clearInterval(reloj);
            if (b.dataset.cual === "android") return pedir();
            cuerpo.innerHTML = '<div class="v-scroll vincular"><div class="ip-zona"></div></div>'; pestanas("iphone"); dejar = Entrada.guiaIphone($(".ip-zona", cuerpo));
          };
        };
        const pedir = async () => {
          clearInterval(reloj);
          cuerpo.innerHTML = '<div class="v-scroll vincular"><p class="nota">Pidiendo un código…</p></div>';
          let r;
          try { r = await Matrix.alo("POST", "/_alo/vincular", {}); } catch (e) { cuerpo.innerHTML = `<div class="v-scroll vincular"><p class="nota">No se pudo: ${esc(e.message)}</p></div>`; return; }
          const fin = Date.now() + r.segundos * 1000;
          cuerpo.innerHTML = `<div class="v-scroll vincular">
            <h2 class="sec">¿No te encuentra, o no estás en el mismo WiFi?</h2>
            <p>En el celu: <b>Otras formas de entrar</b> ▸ <b>Tengo un código de 6 números</b>, y escribe:</p>
            <div class="vc-codigo" aria-label="Código">${esc(r.codigo.slice(0, 3))}<span></span>${esc(r.codigo.slice(3))}</div>
            <div class="vc-reloj"><span class="vista-progreso det"><i style="width:100%"></i></span><small id="vcQueda"></small></div>
            <p class="nota">Entras con <b>tu misma cuenta</b>: tus chats de WhatsApp, Instagram y todo lo que conectaste ya están ahí (viven en tu servidor, no en el equipo). El código sirve una sola vez.</p>
            ${(r.direcciones || []).length ? `<p class="nota">Si el celu te pregunta el servidor, usa ${r.direcciones.length > 1 ? "una de estas (la primera si estás fuera de la casa)" : "esta"}:</p><ul class="vc-dirs">${r.direcciones.map(d => `<li><code>${esc(d)}</code></li>`).join("")}</ul>` : ""}
            <div class="pt-acciones"><button type="button" class="btn" id="vcOtro">Otro código</button></div></div>`;
          $("#vcOtro", cuerpo).onclick = pedir;
          Entrada.guiaCelu($(".vincular", cuerpo), r);
          pestanas("android");
          const i = $(".vista-progreso i", cuerpo), q = $("#vcQueda", cuerpo);
          const tic = () => {
            const s = Math.max(0, Math.round((fin - Date.now()) / 1000));
            if (!cuerpo.isConnected) return clearInterval(reloj);
            i.style.width = (s * 100 / r.segundos) + "%";
            q.textContent = s ? "Vence en " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : "Venció: pide otro código";
            if (!s) clearInterval(reloj);
          };
          tic(); reloj = setInterval(tic, 1000);
        };
        pedir();
      } });
  }
  /* al abrir: si un amigo te contó algo nuevo, te avisa */
  async function revisarReportes() {
    if (!Matrix.sesion() || !(await soyDueno())) return;
    try {
      const r = await Matrix.alo("GET", "/_alo/errores");
      const nuevo = (r.reportes || [])[0];
      if (nuevo && nuevo.fecha !== Almacen.leer("reportesVistos", "")) toast({ titulo: (nuevo.nombre || nuevo.usuario) + " te contó un problema", texto: String(nuevo.titulo || nuevo.texto).slice(0, 120), dura: 12000, alClick: abrirRegistro });
    } catch (e) { /* sin servidor */ }
  }


  /* Info del chat o del grupo (chats reales): foto grande, descripción, comunidad, participantes, fotos y videos */
  function abrirInfoChat(chatId) {
    const ch = S.chats[chatId], c = ch && S.contactos[ch.contacto];
    if (!c) return;
    if (ch.con !== "matrix") return abrirPerfil(ch.contacto);
    const pintar = cuerpo => {
      const i = Matrix.infoChat(ch);
      if (!i) return;
      const tipo = i.tipo === "dm" ? "Chat" : i.tipo === "comunidad" ? "Comunidad" : "Grupo";
      const idw = numeroWa(ch, c), fono = /^\d/.test(idw) ? idw : "";
      const medios = ch.mensajes.filter(m => m.media && !m.borrado && (m.media.tipo === "imagen" || m.media.tipo === "video")).slice(-48).reverse();
      /* los enlaces que se mandaron en el chat (los más nuevos primero, sin repetir) */
      const enlaces = [], vistos = new Set();
      ch.mensajes.slice().reverse().forEach(m => {
        if (m.borrado || enlaces.length >= 40) return;
        (String(m.texto || "").match(/https?:\/\/[^\s<>"']+/g) || []).concat(m.enlace ? [m.enlace] : []).forEach(u => {
          u = u.replace(/[).,;:!?]+$/, "");
          if (!vistos.has(u) && enlaces.length < 40) { vistos.add(u); enlaces.push({ u, t: m.t, de: m.de === "yo" ? "Tú" : nombreAutor(m, c) }); }
        });
      });
      const gente = i.miembros.map(m => {
        const f = m.mxc && Matrix.foto(m.mxc, () => { const g = $(`[data-persona="${CSS.escape(m.id)}"] .ig-av`, cuerpo); if (g) g.innerHTML = `<img src="${esc(Matrix.foto(m.mxc))}" alt="">`; });
        const et = m.yo ? "div" : "button"; /* un clic y le hablas */
        return `<${et}${m.yo ? "" : ' type="button" title="Hablar con ' + esc(m.nombre) + '"'} class="ig-fila${m.yo ? "" : " ig-hablar"}" data-persona="${esc(m.id)}"${m.yo ? "" : ` data-hablar="${esc(m.id)}" data-nombre="${esc(m.nombre)}"`}><span class="ig-av">${f ? `<img src="${esc(f)}" alt="">` : `<span>${esc(m.nombre.slice(0, 1).toUpperCase())}</span>`}</span><span class="ig-nom">${m.desconocido ? '<i class="f-tilde">~</i>' : ""}${esc(m.nombre)}${m.yo ? " <small>(Tú)</small>" : ""}${m.invitado ? " <small>(invitado)</small>" : ""}</span>${m.yo ? "" : glifo("g-chats", "")}</${et}>`;
      }).join("");
      const b = (a, txt) => `<button type="button" class="btn info-btn" data-i="${a}">${txt}</button>`;
      cuerpo.style.setProperty("--rc", red(ch.red).rc);
      cuerpo.innerHTML = `<div class="info-cab banda"><div class="banda-lineas"></div>
          <button type="button" class="info-foto" data-i="foto" title="Ver la foto">${avatarHtml(c, 112, { titulo: false, punto: false })}</button>
          <div class="info-nom">${c.desconocido ? '<i class="f-tilde">~</i>' : ""}${esc(i.nombre)}</div>
          <div class="info-sub">${icoRed(ch.red)} ${esc(tipo)} de ${esc(red(ch.red).nombre)}${i.tipo !== "dm" ? " · " + i.miembros.length + " participante" + (i.miembros.length === 1 ? "" : "s") : fono ? " · +" + esc(fono) : idw ? ' <span id="infoFono"></span>' : ""}</div>
          ${i.comunidad ? `<div class="info-sub">Parte de la comunidad <b>${esc(i.comunidad.nombre)}</b></div>` : ""}
          ${c.desconocido ? '<div class="info-sub">No está en los contactos de tu celular</div>' : ""}</div>
        <div class="v-scroll">
          <div class="info-acciones">${b("silenciar", silenciado(ch) ? "🔔 Quitar silencio" : "🔕 Silenciar")}${b("fijar", ch.fijado ? "📌 Desfijar" : "📌 Fijar")}${b("archivar", ch.archivado ? "📤 Desarchivar" : "🗃️ Archivar")}${i.tipo === "dm" ? b("bloquear", ch.bloqueado ? "✅ Desbloquear" : "⛔ Bloquear") : ""}${b("eliminar", i.tipo === "dm" ? "🗑 Eliminar" : "🚪 Salir")}</div>
          ${i.tema ? `<h2 class="sec">Descripción</h2><p class="info-tema">${textoAHtml(i.tema, false)}</p>` : ""}
          ${i.tipo === "comunidad" ? (() => { const gs = Object.values(S.chats).filter(x => x.comunidad && x.comunidad.chat === chatId).sort((a, b) => horaChat(b) - horaChat(a));
            return `<h2 class="sec">Grupos de la comunidad <small>(${gs.length})</small></h2><div class="info-grupos">${gs.map(x => { const k = S.contactos[x.contacto] || {}; return `<button type="button" class="ig-fila ig-grupo" data-abrir-chat="${esc(x.id)}">${avatarHtml(k, 32, { titulo: false, punto: false })}<span class="ig-nom">${esc(k.nombre || "Grupo")}<small>${esc(textoCorto(ultimo(x)) || "")}</small></span>${x.noLeidos && !silenciado(x) ? `<span class="perla">${conteo(x.noLeidos)}</span>` : ""}</button>`; }).join("") || '<p class="nota">Todavía no llegan los grupos de esta comunidad.</p>'}</div>`; })() : ""}
          ${i.tipo !== "dm" ? `<h2 class="sec">${i.tipo === "comunidad" ? "Miembros" : "Participantes"} <small>(${i.miembros.length})</small></h2><div class="info-gente">${gente}</div>` : ""}
          <h2 class="sec">Enlaces <small>(${enlaces.length})</small></h2>
          ${enlaces.length ? `<div class="info-enlaces">${enlaces.map(x => { let h = x.u; try { h = new URL(x.u).hostname.replace(/^www\./, ""); } catch (e) { /* tal cual */ } return `<a class="ie-fila" href="${esc(x.u)}" target="_blank" rel="noopener"><span class="ie-ico">🔗</span><span class="ie-txt"><b>${esc(h)}</b><small>${esc(x.u)}</small></span><span class="ie-de">${esc(x.de)} · ${esc(horaCorta(x.t))}</span></a>`; }).join("")}</div>` : '<p class="nota">Todavía no se han mandado enlaces en este chat.</p>'}
          <h2 class="sec">Fotos y videos <small>(${medios.length})</small></h2>
          ${medios.length ? `<div class="info-medios">${medios.map(m => `<button type="button" class="im-cuadro${m.media.tipo === "video" ? " es-video" : ""}" data-medio="${esc(m.id)}">${m.media.tipo === "imagen" ? `<img ${m.media.local || Matrix.medioListo(m.media.mxc) ? `src="${esc(m.media.local || Matrix.medioListo(m.media.mxc))}"` : `data-mxc="${esc(m.media.mxc)}"`} alt="">` : "<span>▶</span>"}</button>`).join("")}</div>` : '<p class="nota">Todavía no hay fotos ni videos en lo que se ha cargado de este chat.</p>'}
          ${i.creada ? `<p class="nota">Chat en Aló! desde el ${esc(new Date(i.creada).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" }))}.</p>` : ""}
        </div>`;
      activarMedios(cuerpo);
      if (idw && !fono) personaWa(idw).then(p => { const x = $("#infoFono", cuerpo); if (x && p.telefono) x.textContent = " · +" + p.telefono; });
    };
    Ventanas.abrir({
      id: "info:" + chatId, titulo: (tipoChat(ch) === "dm" ? "Info de " : tipoChat(ch) === "comunidad" ? "Comunidad · " : "Info del grupo · ") + c.nombre, icono: glifo("g-info", ""), ancho: 440, alto: 620, clase: "v-info",
      contenido: cuerpo => {
        pintar(cuerpo);
        cuerpo.addEventListener("click", e => {
          const x = e.target.closest("[data-i]");
          if (x) {
            const a = x.dataset.i;
            if (a === "foto") { const i = Matrix.infoChat(ch); if (i && i.mxc) Matrix.bajarMedio(i.mxc).then(u => { if (u) verFoto(u, c.nombre); }); else if (c.foto) verFoto(c.foto, c.nombre); return; }
            if (a === "silenciar") return accionChat(chatId, "silenciar", silenciado(ch) ? 0 : -1).then(() => pintar(cuerpo));
            if (a === "eliminar") return accionChat(chatId, "eliminar").then(() => { if (!S.chats[chatId]) Ventanas.cerrar("info:" + chatId); });
            return accionChat(chatId, a).then(() => pintar(cuerpo));
          }
          const m = e.target.closest("[data-medio]");
          if (m) abrirMedioDe(chatId, m.dataset.medio);
          const ha = e.target.closest("[data-hablar]");
          if (ha) return hablarCon(ha.dataset.hablar, ha.dataset.nombre).then(ok => { if (ok) Ventanas.cerrar("info:" + chatId); });
          const g = e.target.closest("[data-abrir-chat]");
          if (g) { Ventanas.cerrar("info:" + chatId); if (S.pestana !== "chats") irA("chats"); S.carpeta = null; abrirChat(g.dataset.abrirChat); }
        });
      }
    });
  }

  /* Mi perfil: nombre, mensaje e imagen. (El estado Disponible/Ocupado se cambia en el menú de Aló!.) */
  function abrirMiPerfil() {
    const EMOS = ["😎", "🦆", "⚽", "🎸", "🌻", "🐱", "🐶", "🦊", "🐧", "🎧", "🌈", "🚀", "🍕", "👾", "🌙", "🔥"];
    Ventanas.abrir({
      id: "yo", titulo: "Mi perfil", icono: glifo("g-perfil", ""), ancho: 470, alto: 600,
      contenido: cuerpo => {
        const y = yo();
        cuerpo.style.setProperty("--rc", "var(--ac)");
        cuerpo.innerHTML = `<div class="pf-cab banda"><div class="banda-lineas"></div><span id="miAv">${avatarHtml(y, 92)}</span>
            <div><div class="pf-nom" id="miNom">${esc(y.nombre)}</div><div class="pf-msj">Así te ven tus contactos de Aló!</div></div></div>
          <div class="v-scroll" style="display:grid;gap:12px">
            <label class="campo">Nombre para mostrar<input type="text" id="miNombre" maxlength="40" value="${esc(y.nombre)}"></label>
            <label class="campo">Mensaje personal<input type="text" id="miMensaje" maxlength="120" placeholder="Escribe un mensaje personal" value="${esc(y.mensaje || "")}"></label>
            <div><h2 class="sec">Imagen para mostrar</h2><div class="emo-elegir" id="miEmo">${EMOS.map(e => `<button type="button" data-e="${e}" aria-pressed="${e === y.emoji}">${emoHtml(e)}</button>`).join("")}</div></div>
            <div><h2 class="sec">Fondo de la imagen</h2><div class="fondos-elegir" id="miFondo">${["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9"].map(f => `<button type="button" class="${f}" data-f="${f}" aria-pressed="${f === y.fondo}" aria-label="Fondo ${f.slice(1)}"></button>`).join("")}</div></div>
          </div>`;
        let alServidor = 0, nombreAntes = yo().nombre;
        const refrescar = () => {
          guardarCuenta(); $("#miAv", cuerpo).innerHTML = avatarHtml(yo(), 92); $("#miNom", cuerpo).textContent = yo().nombre; pintarLista();
          if (!enServidor()) return;
          clearTimeout(alServidor);
          alServidor = setTimeout(() => { Matrix.presencia(yo()); if (yo().nombre !== nombreAntes) { nombreAntes = yo().nombre; Matrix.perfil(nombreAntes); } }, 700);
        };
        $("#miNombre", cuerpo).addEventListener("input", e => { if (e.target.value.trim()) { S.cuenta.nombre = e.target.value.trim(); refrescar(); } });
        $("#miMensaje", cuerpo).addEventListener("input", e => { S.cuenta.mensaje = e.target.value; refrescar(); });
        $("#miEmo", cuerpo).addEventListener("click", e => { const b = e.target.closest("[data-e]"); if (!b) return; S.cuenta.emoji = b.dataset.e; $$("#miEmo button", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); refrescar(); });
        $("#miFondo", cuerpo).addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; S.cuenta.fondo = b.dataset.f; $$("#miFondo button", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); refrescar(); });
      }
    });
  }

  /* ================= NUEVO CHAT (con alguien de tu servidor de Aló!) ================= */
  function abrirNuevoChat() {
    Ventanas.abrir({
      id: "nuevo-chat", titulo: "Nuevo chat", icono: glifo("g-chats", ""), ancho: 440, alto: 540,
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll"><label class="campo">¿Con quién quieres hablar?<input type="search" id="ncBuscar" placeholder="Nombre o usuario" autocomplete="off" autocapitalize="none"></label>
          <div class="nc-lista" id="ncLista" role="list"><div class="vacio-lista">Buscando…</div></div>
          <p class="nota">Aparecen las personas con cuenta en tu servidor de Aló! (${esc(mostrarServidor((S.cuenta && S.cuenta.servidor) || ""))}). Si alguien no está, que cree su cuenta con el código de invitación.</p></div>`;
        const inp = $("#ncBuscar", cuerpo), lista = $("#ncLista", cuerpo);
        let pedido = 0;
        const pintar = async () => {
          const n = ++pedido;
          try {
            const r = await Matrix.buscar(inp.value.trim());
            if (n !== pedido) return;
            lista.innerHTML = r.length ? r.map(x => `<button class="fila nc-persona" role="listitem" data-u="${esc(x.user_id)}">${avatarHtml({ nombre: x.display_name || x.user_id, estado: "en_linea", fondo: "f1" }, 34, { punto: false, titulo: false })}<span class="f-nom">${esc(x.display_name || x.user_id)}</span><span class="f-msj">${esc(x.user_id)}</span></button>`).join("")
              : '<div class="vacio-lista">Nadie calza. Pídele a esa persona que cree su cuenta en tu servidor de Aló!.</div>';
          } catch (e) { if (n === pedido) lista.innerHTML = '<div class="vacio-lista">No se pudo buscar: ' + esc(e.message || "sin conexión") + "</div>"; }
        };
        let espera = 0;
        inp.addEventListener("input", () => { clearTimeout(espera); espera = setTimeout(pintar, 250); });
        lista.addEventListener("click", async e => {
          const b = e.target.closest("[data-u]");
          if (!b) return;
          b.disabled = true;
          try {
            const id = await Matrix.chatCon(b.dataset.u);
            Ventanas.cerrar("nuevo-chat");
            if (S.pestana !== "chats") irA("chats");
            abrirChat(id);
          } catch (err) { toast({ titulo: "No se pudo abrir el chat", texto: err.message || "Revisa la conexión." }); b.disabled = false; }
        });
        pintar();
        setTimeout(() => { if (!esMovil()) inp.focus(); }, 60);
      }
    });
  }

  /* ================= CUENTAS (y todo lo de la muestra) ================= */
  const COMO = {
    alo: "Tu red propia. Hoy funciona con cualquier cuenta Matrix (protocolo abierto): conéctala abajo.",
    tg: "Telegram permite clientes propios de forma oficial (API con api_id propio y TDLib). Mientras llega, entra por el puente mautrix-telegram.",
    wa: "Por puente (mautrix-whatsapp): se vincula como un dispositivo, igual que WhatsApp Web. No es oficial: WhatsApp podría bloquear la cuenta.",
    ig: "Por puente (mautrix-meta). La API oficial de Meta solo da mensajes a cuentas profesionales (empresa o creador). No oficial: hay riesgo de bloqueo.",
    mail: "Con un puente de correo en tu servidor (IMAP). Está en la lista de pendientes."
  };
  function abrirCuentas() {
    Ventanas.abrir({
      id: "cuentas", titulo: "Cuentas conectadas", icono: glifo("g-cuentas", ""), ancho: 580, alto: 660,
      contenido: cuerpo => { cuerpo.innerHTML = '<div class="v-scroll" id="ctaCuerpo"></div>'; pintarCuentas(); }
    });
  }
  /* el dueño del servidor ve el código para invitar y la dirección para entrar desde afuera */
  async function pintarInvitar(cont) {
    if (!cont) return;
    let r;
    try { r = await Matrix.alo("GET", "/_alo/invitacion"); } catch (e) { return; }
    if (!cont.isConnected) return;
    const dir = r.direccion_afuera || (r.direcciones || [])[0] || "";
    const texto = `¡Te invito a Aló! 📞 Baja la app: ${DESCARGAS} · Servidor: ${dir || "(pídeme la dirección)"} · Código para crear tu cuenta: ${r.codigo || "(no hace falta)"}`;
    cont.innerHTML = `<h2 class="sec">Invita a tus amigos</h2>
      <div class="cta invitar"><b>Código para crear cuentas</b><span class="inv-codigo">${esc(r.codigo || "Sin código (cualquiera puede crear cuenta)")}</span>
        <small>${r.direccion_afuera ? "Desde cualquier lado: <b>" + esc(r.direccion_afuera) + "</b>" : "En tu casa (mismo WiFi): <b>" + esc(dir || "la IP de tu PC") + "</b>. Para amigos que están lejos, mira «Abrir Aló! a tus amigos» en la Ayuda."}</small>
        <div class="acc"><button type="button" class="btn" data-copiar-inv>Copiar invitación</button></div></div>`;
    $("[data-copiar-inv]", cont).onclick = e => { try { navigator.clipboard.writeText(texto); e.target.textContent = "¡Copiada!"; } catch (err) { prompt("Copia la invitación:", texto); } };
  }
  function pintarCuentas() {
    const caja = $("#ctaCuerpo");
    if (!caja) return;
    const mx = S.conectores.matrix, ses = Matrix.sesion();
    caja.innerHTML = (enServidor() ? `<h2 class="sec">Tus mensajerías</h2><div id="ctaPuentes"><div class="vacio-lista">Revisando tu servidor…</div></div><div id="ctaInvitar"></div>` : `<h2 class="sec">Tus apps</h2>
      ${["alo", "ig", "wa", "tg", "mail"].map(r => `<div class="cta">${icoRed(r)}<b>${esc(red(r).nombre)}</b>
        <small>${esc(COMO[r])}</small>
        <div class="acc"><label class="estado-con" title="Mostrar los chats de muestra de esta app"><input type="checkbox" data-demo="${r}"${S.prefs.redesDemo[r] !== false ? " checked" : ""}> Muestra</label></div></div>`).join("")}`) + `
      ${enServidor() ? `<h2 class="sec">Tu cuenta de Aló!</h2>
      <div class="cta">${icoRed("alo")}<b>${esc(S.cuenta.usuario || "")}</b><small>Servidor: ${esc(mostrarServidor(S.cuenta.servidor))}. La misma cuenta sirve en el PC, el celu y la web.</small></div>
      <div class="aviso" style="margin:8px 0">${mx ? (mx.ok ? "🟢 " : "🟠 ") + esc(mx.texto) : "Conectando…"}</div>
      <p class="nota">WhatsApp, Instagram, Messenger y Telegram llegan por «puentes» que corren en tu Servidor de Aló! (el PC). Lo que conectas es tuyo: cada persona del servidor conecta sus propias apps.</p>` : `
      <h2 class="sec">Conexión real · puente Matrix</h2>
      <p class="nota">Aló! habla Matrix, un protocolo abierto. En un servidor tuyo se instalan los puentes de WhatsApp, Instagram y Telegram, y cada chat llega aquí con su icono. Sin servidor propio puedes usar cualquier cuenta Matrix para chatear por la red de Aló!.</p>
      <div class="aviso" style="margin:8px 0">${mx ? (mx.ok ? "🟢 " : "🟠 ") + esc(mx.texto) : "Sin conexión real todavía."}</div>
      ${ses ? `<button class="btn peligro" id="mxSalir" type="button">${glifo("g-salir")} Desconectar</button>` :
        `<form class="form-matrix" id="mxForm"><label class="campo">Servidor<input type="url" id="mxServidor" placeholder="https://matrix.tu-servidor.cl" required></label>
          <label class="campo">Usuario<input type="text" id="mxUsuario" placeholder="@tu_usuario:tu-servidor.cl" autocomplete="username" required></label>
          <label class="campo">Contraseña<input type="password" id="mxClave" autocomplete="current-password" required></label>
          <div><button class="btn-aero" type="submit">${glifo("g-cuentas")} Conectar</button></div>
          <p class="nota">La contraseña va directo a tu servidor y no se guarda; Aló! guarda solo el token de la sesión en este equipo.</p></form>`}`}
      <h2 class="sec">Muestra</h2>
      <label class="opcion"><input type="checkbox" id="ctaDemo"${S.prefs.demo ? " checked" : ""}><span>Mostrar chats de muestra<small>Contactos inventados para probar la app.</small></span></label>
      <label class="opcion"><input type="checkbox" id="ctaVivo"${S.prefs.demoVivo ? " checked" : ""}><span>Mensajes de muestra en vivo<small>De vez en cuando te escribe alguien de la muestra.</small></span></label>
      <button class="btn" id="ctaReiniciar" type="button" style="margin-top:8px">Restablecer la muestra</button>`;
    $$("[data-demo]", caja).forEach(i => i.addEventListener("change", () => { S.prefs.redesDemo[i.dataset.demo] = i.checked; guardarPrefs(); pintarLista(); }));
    if (enServidor()) {
      const dib = () => { const d = Puentes.datos(); if (!$("#ctaPuentes", caja)) return; if (d && d.puentes) Puentes.tarjetas($("#ctaPuentes", caja)); else $("#ctaPuentes", caja).innerHTML = '<div class="vacio-lista">Tu servidor de Aló! no tiene puentes todavía: instala Aló! 0.6 (o más nuevo) en el PC del servidor.</div>'; };
      dib();
      if (!pintarCuentas.pidiendo) { pintarCuentas.pidiendo = true; Puentes.cargar().then(() => { pintarCuentas.pidiendo = false; dib(); }); }
      pintarInvitar($("#ctaInvitar", caja));
    }
    $("#ctaDemo", caja).addEventListener("change", e => { S.prefs.demo = e.target.checked; guardarPrefs(); if (S.prefs.demo) Demo.arrancar(S.prefs); else Demo.detener(); pintarLista(); });
    $("#ctaVivo", caja).addEventListener("change", e => { S.prefs.demoVivo = e.target.checked; guardarPrefs(); if (S.prefs.demo) Demo.arrancar(S.prefs); });
    $("#ctaReiniciar", caja).addEventListener("click", () => {
      Object.keys(S.chats).forEach(k => { if (S.chats[k].con === "demo") delete S.chats[k]; });
      Object.keys(S.contactos).forEach(k => { if (S.contactos[k].con === "demo") delete S.contactos[k]; });
      const d = Demo.sembrar(); Object.assign(S.contactos, d.contactos); Object.assign(S.chats, d.chats);
      S.vistas = {}; S.actual = null; guardarDatos(); pintarVacio(); pintarLista();
    });
    const f = $("#mxForm", caja);
    if (f) f.addEventListener("submit", async e => {
      e.preventDefault();
      const b = $("button[type=submit]", f);
      b.disabled = true; b.textContent = "Conectando…";
      try { await Matrix.entrar($("#mxServidor", f).value, $("#mxUsuario", f).value, $("#mxClave", f).value); }
      catch (err) {
        const bloqueado = err instanceof TypeError;
        conector("matrix", { ok: false, texto: bloqueado ? "No se pudo llegar al servidor. Revisa la dirección (si estás en la vista previa de Claude, esa página no puede salir a internet: usa la versión instalada)." : "El servidor dijo: " + err.message });
      }
    });
    const s = $("#mxSalir", caja);
    if (s) s.addEventListener("click", () => Matrix.salir());
  }

  /* ================= OPCIONES ================= */
  /* un solo botón (pedido de Vicente): el menú con cada cosa por separado queda para después */
  function alternarGraficos() {
    S.prefs.liviano = !S.prefs.liviano; S.prefs.autoLiviano = false; guardarPrefs(); aplicarTema();
    toast({ id: "graficos", titulo: S.prefs.liviano ? "Gráficos bajos" : "Gráficos altos", texto: S.prefs.liviano ? "Fondo quieto y vidrio sólido. Se vuelve a subir en el mismo botón." : "Volvieron el vidrio, el fondo animado y todo lo demás.", dura: 4000 });
  }
  function abrirOpciones() {
    Ventanas.abrir({
      id: "opciones", titulo: "Opciones", icono: glifo("g-opciones", ""), ancho: 540, alto: 660,
      contenido: cuerpo => { cuerpo.innerHTML = '<div class="v-scroll" id="opCuerpo"></div>'; pintarOpciones(); }
    });
  }
  function refrescarOpciones() { if ($("#opCuerpo")) pintarOpciones(); }
  function pintarOpciones() {
    const cuerpo = $("#opCuerpo");
    if (!cuerpo) return;
    const p = S.prefs, top = cuerpo.scrollTop;
    const op = (id, on, t, s) => `<label class="opcion"><input type="checkbox" id="${id}"${on ? " checked" : ""}><span>${t}<small>${s}</small></span></label>`;
    cuerpo.innerHTML = `
      <h2 class="sec">Tema</h2>
      <div class="temas"><button type="button" class="tema-m" data-tema="oscuro" aria-pressed="${p.tema === "oscuro"}"><i class="m-oscuro"></i><b>Dark Aero</b><small>Vidrio negro Vista/7, rubí intenso y cintas infinitas.</small></button>
        <button type="button" class="tema-m" data-tema="claro" aria-pressed="${p.tema === "claro"}"><i class="m-claro"></i><b>Frutiger Aero</b><small>Vidrio celeste, cielo luminoso y burbujas.</small></button></div>
      <h2 class="sec">Vidrio y rendimiento</h2>
      ${op("opVidrio", p.transparencia, "Vidrio esmerilado", "Las barras dejan ver el fondo, desenfocado. Apagado: vidrio sólido (más rápido).")}
      ${op("opLiviano", p.liviano, "Modo liviano", p.autoLiviano ? "Se prendió solo porque este equipo iba lento. Fondo quieto y sin desenfoque." : "Fondo quieto y sin desenfoque. Para computadores lentos.")}
      ${op("opFondoVivo", p.fondoVivo, "Fondo animado también dentro de la app", "Se dibuja en un hilo aparte: se mueve sin quitarle fluidez a la app. Apágalo si quieres ahorrar batería en un notebook.")}
      ${op("opArbol", p.panelNav, "Panel de navegación", "La columna de la izquierda con tus redes y los estados (en PC).")}
      <h2 class="sec">Mensajes</h2>
      ${op("opGlobos", p.globos, "Mensajes en globos", "Apagado: transcripción ordenada, con el nombre, una línea de color y la hora a la derecha.")}
      ${op("opAtajos", p.atajos, "Convertir atajos en emoticonos", "(y) → 👍, :) → 🙂, (l) → ❤️ … la lista está en Ayuda.")}
      ${op("opSonido", p.sonido, "Sonidos", "Campanita al llegar un mensaje y el zumbido.")}
      ${op("opEscuchando", !!p.escuchando, "♪ Mostrar lo que escucho", "Como en MSN: tus contactos de Aló! ven la canción que tienes puesta en el Reproductor.")}
      ${CFG.nativo === "windows" && CFG.ventana && typeof window.aloConfigVentana === "function" ? `<h2 class="sec">Ventana de Aló! (Windows)</h2>
      ${op("opMarco", CFG.ventana.marco !== "windows", "Barra de Aló! con los botones estilo Vista", "Apagado: la barra normal de Windows. Se estrena al reabrir Aló!.")}
      ${op("opBandeja", CFG.ventana.bandeja, "Seguir en la bandeja al cerrar", "Aló! queda al lado del reloj y te sigue avisando. Para salir del todo: clic derecho en su ícono ▸ Salir de Aló!.")}
      ${op("opAvisosAfuera", CFG.ventana.avisos, "Avisos afuera de la app", "El globito de Aló! abajo a la derecha (como el de MSN) cuando la ventana no está al frente. Se estrena al reabrir Aló!.")}
      ${op("opInicio", CFG.ventana.inicio, "Abrir Aló! al encender el PC", "Parte escondido en la bandeja, listo para avisarte.")}
      ${op("opDespierto", !CFG.ventana.duerme, "Que el PC no se suspenda solo mientras Aló! está abierto", "Si el PC se duerme, se cortan WhatsApp, Instagram y tu celu. Solo cuando está enchufado; la pantalla sí se apaga.")}
      <div class="op-act"><button class="btn" id="opReabrir" type="button" hidden>Reabrir Aló! ahora</button><button class="btn" id="opProbarGlobo" type="button">Probar el globito</button><small id="opGloboRes"></small></div>` : ""}
      ${Matrix.sesion() && Puentes.hay() && Puentes.deRed("wa") && (Puentes.deRed("wa").cuentas || []).length ? `<h2 class="sec">WhatsApp</h2><div class="op-act"><div><b>Los ajustes de tu WhatsApp</b><small>Quién ve tu última vez, tu foto y tu info, los checks azules, los bloqueados… Cambian en la app de verdad.</small></div><button class="btn-aero" id="opWhatsApp" type="button">Abrir</button></div>` : ""}
      ${AvisosWeb.puede() ? `<h2 class="sec">Avisos con Aló! cerrado</h2>${op("opAvisosWeb", Almacen.leer("avisosWeb", false), "Avisarme aunque Aló! esté cerrado", "Los avisos van cifrados de tu PC a este equipo. En el iPhone funciona en la app de la pantalla de inicio.")}<p class="nota" id="opAvisosWebMsj"></p>` : ""}
      ${!CFG.nativo && !AvisosWeb.puede() && "Notification" in window && Notification.permission !== "granted" ? `<h2 class="sec">Avisos</h2><div class="op-act"><div><b>Avisos del navegador</b><small>${Notification.permission === "denied" ? "Este navegador tiene bloqueados los avisos de Aló!: se cambia en el candado de la barra de direcciones." : "Para que te avise aunque estés en otra pestaña."}</small></div>${Notification.permission === "denied" ? "" : '<button class="btn" id="opNotif" type="button">Permitir avisos</button>'}</div>` : ""}
      ${window.AloAndroid && window.AloAndroid.avisos ? `<h2 class="sec">Avisos con Aló! cerrado</h2>
      ${op("opAvisosCelu", p.avisosCelu !== false, "Avisarme aunque Aló! esté cerrado", "Tu celu queda conectado a tu servidor, sin pasar por Google. Por eso Android muestra una línea fija que dice «Aló! está atento».")}<div class="op-act" id="opAvisosFalta"></div>` : ""}
      ${enServidor() && Matrix.sesion() ? `<h2 class="sec" id="opSeguridad">Privacidad</h2><div class="op-act"><div><b>Tu candado, tu contraseña y tus equipos</b><small>${(Candado.local() || {}).tipo ? "Tienes un candado puesto. Ahí eliges cada cuánto te lo pide." : "Ponle un patrón o una contraseña a Aló!, si quieres. Es opcional."}</small></div><button class="btn-aero" id="opPrivacidad" type="button">Abrir</button></div>` : ""}
      <h2 class="sec">La voz de Aló!</h2><div class="op-act"><div><b>Quién te habla</b><small>En el mapa y en el Paseo. Toca para escuchar. La de Vicente es su voz, hecha de mujer con IA.</small></div><span class="op-voz" role="group" aria-label="La voz de Aló!">${Object.keys(VOCES).map(k => `<button class="btn" type="button" data-voz="${k}" aria-pressed="${vozElegida() === k}">${VOCES[k][0]}</button>`).join("")}</span></div>
      ${Motor.hay() && Matrix.sesion() ? `<h2 class="sec">Aló! sin el PC</h2><div class="op-act"><div><b>${Motor.enUso() ? "Vive en este celu" : "Llevar Aló! completo a este celu"}</b><small>${Motor.enUso() ? "Tus apps se conectan desde aquí. El PC puede estar apagado." : "Para que funcione con el PC apagado. Se copia todo lo tuyo."}</small></div><button class="btn-aero" id="opMotor" type="button">${Motor.enUso() ? "Ver cómo está" : "Traer todo aquí"}</button></div>` : ""}
      <h2 class="sec">Observatorio de micros</h2><div class="op-act"><div><b>${Cuadernos.si() ? "Anotando lo raro mientras miras el mapa" : "Ayuda a medir lo que hacen las micros"}</b><small>Las que se quedan paradas, las que vienen pegadas, las que desaparecen y las que se salen de su recorrido.</small></div><button class="btn" id="opObs" type="button">Abrir</button></div>
      <h2 class="sec">Tus copias</h2><div class="op-act"><div><b>Instagram y WhatsApp, guardados por si acaso</b><small>Pide tu copia a Instagram y ábrela aquí, con todos tus mensajes y fotos. También abre chats exportados de WhatsApp.</small></div><button class="btn" id="opCopias" type="button">Abrir</button></div>
      <h2 class="sec">Actualizaciones</h2>
      <div class="op-act"><div><b>Aló! ${VERSION}</b><small id="opVersiones">${enServidor() ? "Preguntándole al servidor…" : "Se actualiza sola desde internet."}</small></div><button class="btn" id="opBuscarAct" type="button">Buscar actualizaciones ahora</button></div>
      <p class="nota" id="opDisco"></p>
      ${Actualizar.sola() === "permiso" ? '<div class="op-act"><div><b>Falta un permiso para que se actualice sola</b><small>Es una vez, y no te pregunta nunca más.</small></div><button class="btn-aero" id="opSola" type="button">Dar permiso</button></div>' : ""}
      <p class="nota" id="opActRes" aria-live="polite"></p>
      <h2 class="sec">Este equipo</h2>
      <button class="btn peligro" id="opBorrar" type="button">Borrar todo de este equipo</button>
      <p class="nota" style="margin-top:14px">Aló! ${VERSION} · prototipo · todo se guarda solo en este navegador. Los chats de muestra se manejan en Cuentas conectadas.</p>`;
    cuerpo.scrollTop = top;
    if ($("#opPrivacidad", cuerpo)) $("#opPrivacidad", cuerpo).onclick = () => { Ventanas.cerrar("opciones"); Candado.privacidad(); };
    if ($("#opSola", cuerpo)) $("#opSola", cuerpo).onclick = () => Actualizar.pedirPermiso();
    $$("[data-voz]", cuerpo).forEach(b => { b.onclick = () => { Almacen.escribir("voz", b.dataset.voz); $$("[data-voz]", cuerpo).forEach(x => x.setAttribute("aria-pressed", String(x === b))); if (pintarOpciones.oye) pintarOpciones.oye.pause(); const a = pintarOpciones.oye = new Audio(VOCES[b.dataset.voz][1] + "hola.mp3"); a.play().catch(() => {}); }; });
    if ($("#opMotor", cuerpo)) $("#opMotor", cuerpo).onclick = () => { Ventanas.cerrar("opciones"); Motor.abrir(); };
    revisarDisco().then(d => { const x = $("#opDisco", cuerpo); if (d && x) x.textContent = "Disco de tu PC: quedan " + gigas(d.libre) + " de " + gigas(d.total) + "." + (d.juntando ? " Aló! está juntando los videos repetidos de tus chats: va a quedar más espacio." : d.recuperado + d.ahorrado > 10485760 ? " Aló! se ha ahorrado " + gigas(d.recuperado + d.ahorrado) + " al no guardar dos veces lo mismo." : ""); });
    if ($("#opAvisosWeb", cuerpo)) $("#opAvisosWeb", cuerpo).onchange = async e => {
      const x = e.target, m = $("#opAvisosWebMsj", cuerpo); x.disabled = true; m.textContent = "";
      try { if (x.checked) { await AvisosWeb.activar(); m.textContent = "Listo: te va a avisar aunque Aló! esté cerrado."; } else await AvisosWeb.apagar(); } catch (er) { x.checked = !x.checked; m.textContent = er.message; }
      x.disabled = false;
    };
    if ($("#opAvisosCelu", cuerpo)) {
      const falta = $("#opAvisosFalta", cuerpo), ver = () => {
        let e = {}; try { e = JSON.parse(window.AloAndroid.avisosEstado()); } catch (er) { /* sin datos */ }
        falta.innerHTML = S.prefs.avisosCelu === false ? "" : !e.permiso ? '<div><b>Falta el permiso de Android</b><small>Sin él no se puede mostrar ningún aviso.</small></div><button class="btn-aero" type="button" data-av="permiso">Dar permiso</button>' : !e.bateria ? '<div><b>El ahorro de batería los puede cortar</b><small>Dile a Android que deje a Aló! atento.</small></div><button class="btn-aero" type="button" data-av="bateria">Permitir</button>' : "";
      };
      $("#opAvisosCelu", cuerpo).addEventListener("change", e => { S.prefs.avisosCelu = e.target.checked; guardarPrefs(); avisosCelu(); setTimeout(ver, 400); });
      falta.addEventListener("click", e => { const b = e.target.closest("[data-av]"); if (b) { window.AloAndroid.avisosAjustes(b.dataset.av); setTimeout(ver, 6000); } });
      ver();
    }
    $$("[data-tema]", cuerpo).forEach(b => b.addEventListener("click", () => ponerTema(b.dataset.tema)));
    const enlazar = (id, clave, despues) => $("#" + id, cuerpo).addEventListener("change", e => { S.prefs[clave] = e.target.checked; guardarPrefs(); if (despues) despues(); });
    enlazar("opVidrio", "transparencia", aplicarTema);
    enlazar("opLiviano", "liviano", () => { S.prefs.autoLiviano = false; aplicarTema(); });
    enlazar("opFondoVivo", "fondoVivo", () => { const A = app(); if (A && !A.hidden) Fondo.congelar(fondoQuieto()); });
    $("#opArbol", cuerpo).addEventListener("change", alternarPanel);
    enlazar("opGlobos", "globos", () => ponerGlobos(S.prefs.globos));
    enlazar("opAtajos", "atajos", () => { S.vistasChat.forEach(pintarMensajes); pintarLista(); });
    enlazar("opSonido", "sonido", () => { Sonido.activo = S.prefs.sonido; });
    enlazar("opEscuchando", "escuchando", () => escuchando());
    $("#opBuscarAct", cuerpo).addEventListener("click", e => buscarActualizaciones(e.currentTarget, $("#opActRes", cuerpo)));
    if ($("#opNotif", cuerpo)) $("#opNotif", cuerpo).addEventListener("click", () => Notification.requestPermission().then(refrescarOpciones));
    $("#opObs", cuerpo).onclick = () => { Ventanas.cerrar("opciones"); Cuadernos.abrir(); };
    $("#opCopias", cuerpo).onclick = () => { Ventanas.cerrar("opciones"); Copias.abrir(); };
    if ($("#opWhatsApp", cuerpo)) $("#opWhatsApp", cuerpo).onclick = () => { Ventanas.cerrar("opciones"); WhatsApp.abrir(); };
    if ($("#opProbarGlobo", cuerpo)) $("#opProbarGlobo", cuerpo).addEventListener("click", async () => {
      const res = $("#opGloboRes", cuerpo);
      let v = {};
      try { v = JSON.parse(await window.aloConfigVentana("")); } catch (e) { /* sin datos */ }
      if (!v.hayAviso) { res.textContent = "El globito no se pudo crear en este PC (anotado en %LOCALAPPDATA%\\Alo\\ventana.log). Reabre Aló! y prueba de nuevo."; return; }
      res.textContent = "Mira abajo a la derecha 👉";
      try { window.aloAviso(JSON.stringify({ titulo: "Aló! · prueba", quien: "Aló!", texto: "Así se ven tus avisos afuera de la app 🔥", red: "alo", inicial: "A", tema: S.prefs.tema })); } catch (e) { res.textContent = "No se pudo mostrar."; }
    });
    if ($("#opMarco", cuerpo)) {
      const v = CFG.ventana, reabrir = $("#opReabrir", cuerpo);
      const guardar = async () => {
        const nuevo = { marco: $("#opMarco", cuerpo).checked ? "propio" : "windows", bandeja: $("#opBandeja", cuerpo).checked, avisos: $("#opAvisosAfuera", cuerpo).checked, inicio: $("#opInicio", cuerpo).checked, duerme: !$("#opDespierto", cuerpo).checked };
        try { Object.assign(v, JSON.parse(await window.aloConfigVentana(JSON.stringify(nuevo)))); } catch (e) { /* sin cambios */ }
        reabrir.hidden = !((nuevo.marco === "propio") !== (CFG.marco === "propio") || (nuevo.avisos && !v.hayAviso));
      };
      ["opMarco", "opBandeja", "opAvisosAfuera", "opInicio", "opDespierto"].forEach(id => $("#" + id, cuerpo).addEventListener("change", guardar));
      reabrir.addEventListener("click", () => window.aloReiniciar && window.aloReiniciar());
    }
    if (enServidor() && Matrix.sesion()) Matrix.alo("GET", "/_alo/estado").then(e => {
      const x = $("#opVersiones", cuerpo), r = e.revision || {};
      if (x) x.textContent = "Servidor " + e.version + " · app del servidor " + (e.app || e.version) + (r.cuando ? " · revisó " + haceCuanto(r.cuando) : "");
    }).catch(() => { const x = $("#opVersiones", cuerpo); if (x) x.textContent = "Este servidor no dice su versión."; });
    const borrar = $("#opBorrar", cuerpo);
    borrar.addEventListener("click", () => {
      if (borrar.dataset.seguro) { Matrix.salir(); Almacen.borrarTodo(); location.reload(); return; }
      borrar.dataset.seguro = "1"; borrar.textContent = "¿Seguro? Toca otra vez para borrar";
    });
  }

  /* el botón "Buscar actualizaciones ahora": el servidor revisa al tiro (si eres quien lo maneja), y el .exe o la APK también */
  /* se actualiza solo cada 5 minutos: este botón es para quien quiere ver que está al día */
  async function buscarActualizaciones(btn, res) {
    btn.disabled = true; res.textContent = "Revisando…";
    const listo = x => { res.textContent = x; btn.disabled = false; };
    if (typeof window.aloRevisarActualizacion === "function") try { window.aloRevisarActualizacion(); } catch (e) { /* sin revisión nativa */ }
    if (enServidor() && Matrix.sesion()) try { await Matrix.alo("POST", "/_alo/actualizar", {}); } catch (e) { /* no manda en el servidor: igual se actualiza solo */ }
    await Actualizar.revisar();
    for (let i = 0; i < 80; i++) {
      await new Promise(ok => setTimeout(ok, 1500));
      const p = Actualizar.pendiente();
      if (p) return listo("Aló! " + p.v + " está lista" + (Actualizar.ocupado() ? ": se pone sola cuando termines (" + Actualizar.ocupado() + "), o toca «Actualizar» arriba." : ": se pone sola en un segundo."));
      let e = null;
      if (enServidor() && Matrix.sesion()) try { e = await Matrix.alo("GET", "/_alo/estado"); } catch (er) { res.textContent = "El servidor se está reiniciando con la versión nueva…"; continue; }
      const r = (e && e.revision) || {};
      if (r.revisando) { res.textContent = r.resultado || "Revisando…"; continue; }
      return listo("Estás al día: Aló! " + VERSION + (e ? " · servidor " + e.version : "") + ".");
    }
    listo("Se está demorando: sigue solo por su cuenta.");
  }

  /* ================= AYUDA ================= */
  function abrirAyuda() {
    Ventanas.abrir({
      id: "ayuda", titulo: "Ayuda de Aló!", icono: glifo("g-ayuda", ""), ancho: 580, alto: 660,
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll">
          <p style="margin:0 0 12px"><button type="button" class="btn-aero" data-paseo>▶ Hacer el Paseo por Aló!</button></p>
          <h2 class="sec">¿Qué es Aló!?</h2>
          <p class="nota">Un solo lugar para los mensajes que te manda la gente por WhatsApp, Instagram, Messenger, Telegram, correo y la red propia de Aló!. Sin reels, sin feed, sin publicidad. Cada chat lleva el icono de la app por la que llegó, y al responder se envía por esa misma app.</p>
          <h2 class="sec">Dónde está cada cosa</h2>
          <p class="nota">• El <b>orbe de Aló!</b> (arriba a la izquierda) abre el menú: Mi perfil, Reproductor de Aló!, Cuentas conectadas, Opciones, Ayuda, tu estado (Disponible, Ocupado…) y Cerrar sesión.<br>
          • A la izquierda, el <b>panel de navegación</b>: todos tus chats, cada red, Correo estilo Hotmail clásico y los estados de hoy. Las flechas azules van atrás y adelante, como en el Explorador.<br>
          • En el celular y pantallas angostas, abajo están las pestañas <b>Chats</b> y <b>Estados</b>.</p>
          <h2 class="sec">Chats</h2>
          <p class="nota">• Toca un chat para abrirlo. En el PC, con doble clic se abre en una ventana aparte, como el Messenger de antes.<br>
          • Toca la foto de alguien para ver sus estados (el marco brillante significa que hay nuevos).<br>
          • El botón ${glifo("g-zumbido")} manda un <b>zumbido</b>: la ventana del otro tiembla.<br>
          • Las ventanas aparte se arrastran por el título: al <b>borde de arriba</b> se maximizan y a un <b>lado</b> ocupan media pantalla (Aero Snap).</p>
          <h2 class="sec">WhatsApp, Instagram, Messenger y Telegram</h2>
          <p class="nota">• Menú del orbe ▸ <b>Cuentas conectadas</b> ▸ <b>Conectar</b> en la app que quieras. La primera vez el Servidor de Aló! (tu PC) baja el «puente» de esa app.<br>
          • <b>WhatsApp:</b> escaneas un QR con tu celular (WhatsApp ▸ Dispositivos vinculados), o usas el código de 8 letras si Aló! está en el mismo celular.<br>
          • <b>Instagram y Messenger:</b> usuario y contraseña. <b>Telegram:</b> tu número y el código que te llega (el dueño del servidor lo activa una vez).<br>
          • En un mensaje, el botón ${glifo("g-emo")} sirve para <b>reaccionar</b>, <b>responder</b> o <b>eliminar</b> (si es tuyo). El ${glifo("g-adjunto")} manda fotos y archivos.</p>
          <h2 class="sec">Abrir Aló! a tus amigos</h2>
          <p class="nota">• En la casa, tus amigos y tu familia entran con la dirección del PC (la ventana del servidor la muestra).<br>
          • Para amigos que están lejos: en el PC del servidor, Inicio ▸ Aló! ▸ <b>Abrir Aló! a tus amigos</b> (usa Tailscale Funnel, gratis). Tu dirección y el código para invitar aparecen en Cuentas conectadas ▸ <b>Invita a tus amigos</b>, con un botón para copiar la invitación.<br>
          • Aló! se <b>actualiza sola</b>: cuando sale una versión nueva, el servidor, la app de Windows y la de Android la bajan y te avisan.</p>
          <h2 class="sec">Estados</h2>
          <p class="nota">• En Estados, el cuadro <b>+ Nuevo estado</b> publica una foto o un texto, y eliges en qué apps (Aló!, WhatsApp, Instagram, Telegram o todas).<br>
          • Al ver el estado de alguien puedes responderle abajo: la respuesta se va por la app de donde vino el estado.</p>
          <h2 class="sec">Teclado</h2>
          <p class="nota"><kbd>Enter</kbd> envía · <kbd>Shift</kbd>+<kbd>Enter</kbd> salto de línea · <kbd>Ctrl</kbd>+<kbd>K</kbd> buscar · <kbd>Esc</kbd> cierra lo último · <kbd>Alt</kbd>+<kbd>←</kbd> <kbd>→</kbd> atrás y adelante · <kbd>←</kbd> <kbd>→</kbd> en los estados</p>
          <h2 class="sec">Atajos de emoticonos</h2>
          <div class="cols-atajos">${ATAJOS.filter((a, i, l) => l.findIndex(b => b[1] === a[1]) === i).map(([k, e]) => `<table class="tabla-atajos"><tr><td>${esc(k)}</td><td>${emoHtml(e)}</td></tr></table>`).join("")}</div>
          <h2 class="sec">Privacidad</h2>
          <p class="nota">Sin servidor, tu cuenta, tus estados y los chats de muestra se guardan solo en este equipo. Con el servidor de Aló!, tus chats viven en ese servidor (tu PC): nadie más los guarda. La contraseña viaja al servidor y allá se guarda cifrada (bcrypt).</p>
          <h2 class="sec">Servidor de Aló!</h2>
          <p class="nota">• En la pantalla de inicio, <b>Servidor</b> dice a qué servidor entras (la luz verde es que responde). En el celu, escribe la dirección que muestra la ventana del servidor en tu PC (por ejemplo <b>192.168.1.5:8008</b>) y estén en el mismo WiFi.<br>
          • Para crear una cuenta hace falta el <b>código de invitación</b> que muestra el servidor.<br>
          • «<b>Nuevo chat</b>», arriba de la lista, busca a la gente de tu servidor.</p>
          <h2 class="sec">En qué va esto</h2>
          <p class="nota">Prototipo ${VERSION}. Funciona: diseño, estados con fotos, zumbido, emoticonos, avisos, cuentas reales en el servidor de Aló! (tu PC) con chats entre personas, y la conexión a cualquier servidor Matrix (con sus puentes). Hay versión para Windows (.exe con instalador) y para Android (APK). Falta: salas cifradas, fotos y audios dentro del chat, correo real, publicar estados en las otras apps y avisos con la app cerrada.</p></div>`;
        $("[data-paseo]", cuerpo).onclick = () => { Ventanas.cerrar("ayuda"); Paseo.abrir(); };
      }
    });
  }

  /* ================= GLOBOS DE AVISO ================= */
  const quitarToast = id => $$(`#toasts .toast[data-id="${id}"]`).forEach(t => t.remove());
  /* 0.9 · en el celu, un mensaje que llega con Aló! abierto es una barrita: el logo de su app, de quién y qué. Nada más */
  function toastMini(o) {
    const caja = $("#toasts"), igual = $(".toast-mini", caja);
    const t = igual || nodo('<button type="button" class="toast-mini" role="status"></button>');
    const n = igual && igual._chat === o.chat ? (igual._n || 1) + 1 : 1;
    Object.assign(t, { _chat: o.chat, _n: n });
    t.innerHTML = `${o.red ? icoRed(o.red, false) : LOGO}<b>${esc(o.quien || o.titulo || "Aló!")}</b><span>${previaHtml(o.texto || "", S.prefs.atajos)}</span>${n > 1 ? `<i class="perla">+${n}</i>` : ""}`;
    t.onclick = () => { fuera(); if (o.alClick) o.alClick(); };
    const fuera = () => { clearTimeout(t._t); t.classList.add("saliendo"); setTimeout(() => t.remove(), 220); };
    clearTimeout(t._t); t.classList.remove("saliendo");
    if (!igual) caja.appendChild(t);
    t._t = setTimeout(fuera, 2600);
    const p = $('.pestana[data-ir="chats"]'); if (p) { p.classList.remove("late"); void p.offsetWidth; p.classList.add("late"); }
  }
  function toast(o) {
    if (o.mini && esMovil()) return toastMini(o);
    const caja = $("#toasts");
    if (o.id) quitarToast(o.id);
    while (caja.children.length >= 3) caja.firstElementChild.remove();
    const t = nodo(`<div class="toast" role="status"${o.id ? ` data-id="${esc(o.id)}"` : ""}><div class="cap"><span class="cap-ico">${LOGO}</span><span class="cap-titulo">${esc(o.titulo || "Aló!")}</span><span class="cap-btns"><button class="cb cerrar" aria-label="Cerrar aviso">${G_X}</button></span></div>
      <div class="t-cuerpo">${o.contacto ? avatarHtml(o.contacto, 36, { titulo: false }) : ""}<div class="t-txt">${o.quien ? `<b>${esc(o.quien)} dice:</b>` : ""}<span>${previaHtml(o.texto || "", S.prefs.atajos)}</span></div>${o.red ? icoRed(o.red) : ""}</div></div>`);
    const fuera = () => { if (!t.isConnected) return; t.classList.add("saliendo"); setTimeout(() => t.remove(), 300); };
    $(".cb", t).addEventListener("click", e => { e.stopPropagation(); fuera(); });
    t.addEventListener("click", () => { fuera(); if (o.alClick) o.alClick(); });
    caja.appendChild(t);
    setTimeout(fuera, o.dura || 6500);
  }

  /* 0.9.3 · ¿estás mirando Aló!? Windows dice «visible» aunque esté minimizada: lo que vale es tener el teclado, y que no esté abajo en la barra */
  let minimizada = false;
  const mirandoDoc = d => (d === document ? !minimizada && document.visibilityState === "visible" : !d.hidden) && d.hasFocus();
  const avisoDeWindows = () => typeof window.aloAviso === "function" && CFG.ventana && CFG.ventana.avisos !== false;
  const rafaga = { n: 0, chats: new Set(), t: 0, sonido: 0, timer: 0 };
  function avisar(ch, m) {
    if (!cuenta(ch) || ch.bloqueado || !visibleChat(ch)) return;
    if (S.noMolestarHasta && Date.now() < S.noMolestarHasta) return; // «No molestar» (bandeja de Windows)
    const c = S.contactos[ch.contacto] || {}, ahora = Date.now();
    if (ahora - rafaga.t > 5000) { rafaga.n = 0; rafaga.chats.clear(); }
    rafaga.t = ahora; rafaga.n++; rafaga.chats.add(ch.id);
    if (m.tipo !== "zumbido" && ahora - rafaga.sonido > 1500) { Sonido.tocar("mensaje"); rafaga.sonido = ahora; }
    const afuera = !mirandoDoc(document);
    if (typeof window.aloParpadear === "function" && afuera) try { window.aloParpadear(); } catch (e) { /* sin parpadeo */ }
    /* si llegan muchos de golpe: un solo globito que dice cuántos (nada de lluvia de avisos) */
    if (rafaga.n > 3) {
      clearTimeout(rafaga.timer);
      rafaga.timer = setTimeout(() => {
        const o = { mini: true, id: "rafaga", titulo: "Aló!", texto: rafaga.n + " mensajes nuevos en " + rafaga.chats.size + (rafaga.chats.size === 1 ? " chat" : " chats"), alClick: () => irA("chats") };
        repartir(o);
      }, 500);
      return;
    }
    if (esMovil() && S.actual === ch.id) return; /* ya lo estás viendo */
    const o = { mini: true,
      titulo: ch.red === "alo" ? "Aló!" : "Aló! · " + red(ch.red).nombre, contacto: c, red: ch.red, chat: ch.id,
      quien: c.grupo ? nombreAutor(m, c) + " en " + c.nombre : c.nombre,
      texto: m.tipo === "zumbido" ? "🔔 ¡Te envió un zumbido!" : textoCorto(m),
      alClick: () => { if (S.pestana !== "chats") irA("chats"); S.carpeta = null; abrirChat(ch.id); }
    };
    repartir(o);
  }
  /* uno solo: adentro si estás mirando la app, afuera si no. (Antes salían los dos, y el de adentro quedaba esperándote cuando la abrías) */
  function repartir(o) {
    const afuera = !mirandoDoc(document);
    if (!afuera || !avisoDeWindows()) toast(o);
    if (afuera) avisoAfuera(o);
  }
  /* el aviso afuera de la app: en Windows, el globito de Aló! (abajo a la derecha, como el de MSN);
     en el navegador, el aviso del sistema. Solo cuando no estás mirando la app. */
  async function avisoAfuera(o) {
    /* con el candado puesto, el aviso no cuenta quién ni qué */
    if (Candado.puesto()) o = { titulo: "Aló!", texto: "Tienes mensajes nuevos.", id: "candado", alClick: o.alClick };
    const foto = o.contacto && o.contacto.foto ? await fotoChica(o.contacto.foto).catch(() => "") : "";
    if (typeof window.aloAviso === "function") {
      try { window.aloAviso(JSON.stringify({ titulo: o.titulo || "Aló!", quien: o.quien || "", texto: o.texto || "", red: o.red || "", chat: o.chat || "", foto, responde: !!(o.chat && o.red !== "mail" && S.chats[o.chat]),
        inicial: ((o.contacto && o.contacto.nombre) || "A").slice(0, 1).toUpperCase(), tema: S.prefs.tema })); } catch (e) { /* sin globito afuera */ }
      return;
    }
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    try {
      const n = new Notification(o.quien ? o.quien : o.titulo || "Aló!", { body: o.texto || "", icon: foto || "img/iconos/icono-192.png", tag: o.chat || o.id || "alo", silent: true });
      n.onclick = () => { window.focus(); n.close(); if (o.alClick) o.alClick(); };
    } catch (e) { /* el navegador no deja */ }
  }
  /* la foto de perfil chiquita (64 px) como texto, para mandarla al globito de afuera */
  function fotoChica(url) {
    return new Promise((ok, no) => {
      const i = new Image();
      setTimeout(() => no(new Error("tope")), 700); /* el aviso no espera a una foto lenta */
      i.crossOrigin = "anonymous"; /* las de Instagram vienen del servidor (otra dirección): sin esto no se pueden copiar, y el aviso se quedaba esperando para siempre */
      i.onload = () => { try { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); const k = Math.max(64 / i.naturalWidth, 64 / i.naturalHeight); const w = i.naturalWidth * k, h = i.naturalHeight * k; x.drawImage(i, (64 - w) / 2, (64 - h) / 2, w, h); ok(c.toDataURL("image/jpeg", 0.85)); } catch (e) { no(e); } };
      i.onerror = no;
      i.src = url;
    });
  }
  /* lo llama el globito de afuera (Windows) cuando le haces clic: abre ese chat */
  /* 0.9 · desde la ventanita de aviso de Windows: contestar o marcar leído sin abrir Aló! */
  window.aloDesdeAviso = d => { const ch = d && S.chats[d.chat]; if (!ch) return; if (d.que === "responder" && String(d.texto || "").trim()) enviarMensaje(ch.id, { texto: S.prefs.atajos ? aplicarAtajos(String(d.texto)) : String(d.texto) }); marcarLeido(ch); pintarLista(); };
  /* elegir a quién mandarle algo (un lugar del mapa, una canción…): los chats de siempre, con los de más arriba primero */
  function elegirChat(titulo, alElegir) {
    Ventanas.cerrar("elegir-chat");
    Ventanas.abrir({ id: "elegir-chat", titulo, icono: glifo("g-enviar", ""), ancho: 420, alto: 520, clase: "v-elegir", contenido: c => {
      c.innerHTML = '<input type="search" class="el-buscar" placeholder="¿A quién?" aria-label="Buscar un chat" autocomplete="off"><div class="el-lista"></div>';
      const l = chatsVis().filter(ch => ch.red !== "mail" && !ch.solicitud && !ch.archivado && !ch.soloLectura).sort((a, b) => (!!b.fijado - !!a.fijado) || horaChat(b) - horaChat(a)), nom = ch => (S.contactos[ch.contacto] || {}).nombre || ch.nombre || "Chat", inp = $("input", c), caja = $(".el-lista", c);
      const pintar = () => { const q = norm(inp.value.trim()), v = l.filter(ch => !q || norm(nom(ch)).includes(q)).slice(0, 60); caja.innerHTML = v.map(ch => `<button type="button" class="rt-fila el-fila" data-c="${esc(ch.id)}">${avatarHtml(S.contactos[ch.contacto] || {}, 36, { punto: false })}<span><b>${esc(nom(ch))}</b><small>${esc(red(ch.red).nombre)}</small></span></button>`).join("") || '<p class="nota" style="padding:14px">No hay un chat con ese nombre.</p>'; };
      inp.oninput = pintar; pintar(); if (!esMovil()) inp.focus();
      caja.onclick = e => { const b = e.target.closest("[data-c]"); if (!b) return; Ventanas.cerrar("elegir-chat"); alElegir(S.chats[b.dataset.c]); };
    } });
  }
  window.aloMandarLugar = (l, texto) => elegirChat("Mandar «" + l.nombre + "»", async ch => {
    if (texto) await enviarMensaje(ch.id, { texto: "📍 " + texto });
    if (ch.con === "demo") { const m = { id: uid(), de: "yo", t: Date.now(), texto: "", lugar: l }; ch.mensajes.push(m); actualizar(ch.id); }
    else await enviarLugar({ chatId: ch.id }, l, null);
    toast({ mini: true, titulo: "Mandado a " + ((S.contactos[ch.contacto] || {}).nombre || "tu chat"), texto: l.nombre, red: ch.red, alClick: () => window.aloAbrirChat(ch.id) });
  });
  /* 0.9.6 · «♪ escuchando…», el de MSN Messenger. Solo si lo prendes; se ofrece una vez */
  let sonaba = "";
  function escuchando() {
    const r = Reproductor.sonando(); if (!enServidor()) return;
    if (r && S.prefs.escuchando == null && !Almacen.leer("ofreciEscuchando", false)) { Almacen.escribir("ofreciEscuchando", true); toast({ titulo: "♪ Como en MSN", texto: "¿Muestro la canción que escuchas a tus contactos de Aló!? Tócame para prenderlo (se apaga en Opciones).", dura: 12000, alClick: () => { S.prefs.escuchando = true; guardarPrefs(); escuchando(); } }); }
    const t = r && S.prefs.escuchando ? "♪ " + (r.artista ? r.artista + " – " : "") + r.titulo : ""; if (t === sonaba) return; sonaba = t;
    clearTimeout(escuchando.t); escuchando.t = setTimeout(() => Matrix.presencia(Object.assign({}, yo(), t ? { mensaje: t.slice(0, 120) } : {})), 1500); /* saltando canciones no se manda una por una */
  }
  window.aloMandarTexto = (texto, que) => elegirChat("Mandar «" + que + "»", async ch => { await enviarMensaje(ch.id, { texto }); toast({ mini: true, titulo: "Mandado a " + ((S.contactos[ch.contacto] || {}).nombre || "tu chat"), texto: que, red: ch.red, alClick: () => window.aloAbrirChat(ch.id) }); });
  /* mandar un archivo que sale de otra parte de Aló! (tu voz del Estudio, el afiche de tu año) */
  window.aloMandarArchivo = f => elegirChat("Mandar «" + f.name + "»", async ch => { await enviarArchivo({ chatId: ch.id }, f); toast({ mini: true, titulo: "Mandado", texto: f.name, red: ch.red, alClick: () => window.aloAbrirChat(ch.id) }); });
  /* con quién hablaste y cuánto, para «Tu año en Aló!»: solo con lo que hay en este equipo */
  window.aloResumenChats = (desde, hasta) => {
    const per = [], emo = new Map(); let total = 0, mios = 0;
    Object.values(S.chats).forEach(ch => {
      if (ch.red === "mail" || ch.solicitud) return; const l = ch.mensajes.filter(m => m.t >= desde && m.t < hasta && !m.sistema && !m.avisoRed); if (!l.length) return;
      const m = l.filter(x => x.de === "yo"); total += l.length; mios += m.length; const c = S.contactos[ch.contacto] || {};
      if (m.length) per.push({ nombre: c.nombre || "Chat", red: red(ch.red).nombre, n: l.length, av: avatarHtml(c, 40, { punto: false, titulo: false }) });
      m.forEach(x => (String(x.texto || "").match(/\p{Extended_Pictographic}(?:\u200d\p{Extended_Pictographic}|\ufe0f|[\u{1f3fb}-\u{1f3ff}])*/gu) || []).forEach(e => emo.set(e, (emo.get(e) || 0) + 1)));
    });
    return { total, mios, personas: per.sort((a, b) => b.n - a.n).slice(0, 6), emojis: [...emo].sort((a, b) => b[1] - a[1]).slice(0, 6) };
  };
  const abreAlgo = e => { const b = e.target.closest("[data-abre]"); if (!b) return; if (b.dataset.abre === "mapa") Rutas.abrir(); else if (b.dataset.abre === "musica") Reproductor.abrir(); else if (b.dataset.abre === "videos") Videos.abrir(); };
  document.addEventListener("click", abreAlgo); Afuera.alNacer(d => d.addEventListener("click", abreAlgo));
  window.aloAnotar = anotarError; window.aloAparte = abrirChatVentana; window.aloOpciones = () => abrirOpciones();
  window.aloAbrirChat = chatId => { if (S.chats[chatId]) { if (S.pestana !== "chats") irA("chats"); S.carpeta = S.chats[chatId].archivado ? "archivados" : S.chats[chatId].solicitud ? "solicitudes" : null; abrirChat(chatId); } };

  /* ================= EL MENÚ DE ALÓ! (sale del orbe) ================= */
  function menuInicio() {
    if ($(".inicio")) return cerrarInicio();
    cerrarMenus();
    const y = yo();
    /* 0.9.12 · en el celu, Mapa, Música y Videos ya están en la barra de abajo: aquí no se repiten */
    const abajo = esMovil() ? new Set(["reproductor", "videos", "mapa"]) : new Set();
    const prog = (m, g, t, s, color) => abajo.has(m) ? "" : `<button class="prog" data-m="${m}" role="menuitem"><span class="baldosa" style="--bc:${color}">${glifo(g, "")}</span><b>${t}</b> <small>${s}</small></button>`;
    const estados = Object.keys(ESTADOS).map(k => `<button type="button" role="menuitemradio" data-est="${k}" aria-checked="${y.estado === k}"><i class="punto" style="background:${COLOR_ESTADO[k]};color:${COLOR_ESTADO[k]}"></i>${esc(nombreEstado(k))}</button>`).join("");
    const m = nodo(`<div class="inicio" role="menu" aria-label="Menú de Aló!">
      <div class="inicio-izq">${prog("yo", "g-perfil", "Mi perfil", "Tu nombre, tu imagen y tu mensaje", "#2f9e1a")}${prog("reproductor", "g-musica", "Reproductor de Aló!", "Tu música, playlists y edición de pistas", "#9c162b")}${prog("videos", "g-video", "Videos", "Cinco al día, o busca en YouTube", "#7a3fb0")}${prog("mapa", "g-lugar", "Mapa de Aló!", "Micro, Metro, auto, bici: cómo llegar", "#12829c")}${prog("cuentas", "g-cuentas", "Cuentas conectadas", "WhatsApp, Instagram, Telegram, Matrix", "#1d6fb8")}${prog("unir", "g-perfil", "Ordenar mis contactos", "La misma persona en varias apps, en un solo chat", "#2b8a8a")}
        ${prog("opciones", "g-opciones", "Opciones", "Tema, vidrio, mensajes y sonidos", "#5d6875")}${enServidor() ? prog("privacidad", "g-candado", "Privacidad", "Candado, contraseña y tus equipos", "#8a6a12") : ""}${prog("graficos", "g-tema", S.prefs.liviano ? "Subir los gráficos" : "Bajar los gráficos", S.prefs.liviano ? "Vuelven el vidrio y el fondo animado" : "Para que vuele en un PC lento", "#0f8a5f")}${prog("paseo", "g-estrella", "Paseo por Aló!", "Cada parte y cada botón, de la mano", "#c2185b")}${prog("ayuda", "g-ayuda", "Ayuda", "Dónde está cada cosa y los atajos", "#c88a0a")}${enServidor() ? prog("vincular", "g-cuentas", "Conectar mi celu", "Te encuentra solo, sin contraseña", "#1f7a3a") : ""}${prog("reporte", "g-info", "Revisar Aló!", "¿Algo anda mal? Lo busca, te dice qué es y lo arregla", "#b3261e")}</div>
      <div class="inicio-der"><div class="yo">${avatarHtml(y, 40, { punto: false })}<b>${esc(y.nombre)}</b></div>
        <div class="tit">Mi estado</div>${estados}<hr>
        <button class="apagar" data-m="salir" role="menuitem">${glifo("g-salir", "")} Cerrar sesión</button></div></div>`);
    docActivo().body.appendChild(m);
    const o = $("#orbe"); if (o) o.setAttribute("aria-expanded", "true");
    const p = $(".prog", m); if (p && !esMovil()) p.focus();
    m.addEventListener("click", e => {
      const est = e.target.closest("[data-est]");
      if (est) { S.cuenta.estado = est.dataset.est; guardarCuenta(); if (enServidor()) Matrix.presencia(yo()); cerrarInicio(); pintarLista(); return; }
      const x = e.target.closest("[data-m]");
      if (!x) return;
      cerrarInicio();
      ({ yo: abrirMiPerfil, reproductor: () => Reproductor.abrir(), videos: () => Videos.abrir(), unir: () => Unir.ordenar(), mapa: () => Rutas.abrir(), cuentas: abrirCuentas, opciones: abrirOpciones, privacidad: () => Candado.privacidad(), ayuda: abrirAyuda, paseo: () => Paseo.abrir(), graficos: alternarGraficos, reporte: () => Doctor.abrir(), vincular: abrirVincular, salir: cerrarSesion }[x.dataset.m] || (() => {}))();
    });
  }
  function cerrarInicio() { $$(".inicio").forEach(m => m.remove()); const o = $("#orbe"); if (o) o.setAttribute("aria-expanded", "false"); }

  /* ================= API PARA LOS CONECTORES ================= */
  /* 0.9.5 · se dibuja a lo más una vez por cuadro, y si dibujar costó caro (un equipo lento, o cientos de chats llegando) se espera más: así siempre
     queda tiempo para lo que tú aprietas. Con el dedo o el mouse apretado en la lista no se mueve nada: no vas a abrir el chat de al lado */
  let apretando = 0;
  ["pointerdown", "pointerup", "pointercancel"].forEach(t => document.addEventListener(t, e => { apretando = t === "pointerdown" && e.target.closest && e.target.closest("#items") ? performance.now() : 0; }, true));
  const repintar = (() => {
    let f = 0, libre = 0;
    const ya = () => {
      if (apretando && performance.now() - apretando < 1500) { f = setTimeout(ya, 60); return; }
      f = 0; const a = performance.now();
      pintarLista(); S.vistasChat.forEach(pintarCabecera);
      const b = performance.now(); libre = b + Math.min(900, (b - a) * 5);
    };
    return () => { if (f) return; const falta = libre - performance.now(); f = document.hidden ? setTimeout(ya, 250) : falta > 16 ? setTimeout(ya, falta) : requestAnimationFrame(ya); };
  })();
  /* llegó una tanda del servidor: cada chat que esté a la vista se dibuja UNA vez */
  function tanda(ids) { ids.forEach(id => vistasDe(id).forEach(v => { if (v.correo) montarCorreo(v.cont, id, v.enVentana); else { pintarMensajes(v); pintarEscribiendo(v); } })); if (ids.size || ids.length) { repintar(); guardarDatos(); } }
  function recibir(chatId, msg, opc = {}) {
    const ch = S.chats[chatId];
    if (!ch || ch.mensajes.some(m => m.id === msg.id)) return;
    const ult = ch.mensajes[ch.mensajes.length - 1], i = !ult || ult.t <= msg.t ? -1 : ch.mensajes.findIndex(m => m.t > msg.t);
    if (i < 0) ch.mensajes.push(msg); else ch.mensajes.splice(i, 0, msg);
    const pend = S.relPend[chatId + "|" + msg.id];
    if (pend) { delete S.relPend[chatId + "|" + msg.id]; pend.forEach(f => f()); }
    if (msg.de !== "yo") delete S.escribiendo[chatId];
    if (msg.de !== "yo" && !opc.silencioso) {
      if (estaViendo(chatId)) marcarLeido(ch);
      else { ch.noLeidos = (ch.noLeidos || 0) + 1; if (!opc.sinAviso) avisar(ch, msg); }
    }
    if (!opc.sinPintar) actualizar(chatId);
  }
  function estaViendo(chatId) {
    if (document.visibilityState !== "visible" && !DOCS.size) return false;
    return vistasDe(chatId).some(v => {
      if (!esMovil() && !mirandoDoc(docDe(v.cont))) return false; /* minimizada o en otro programa: todavía no lo lees */
      if (v.enVentana) { const w = v.cont.closest(".ventana"); return !!w && !w.hidden; }
      const A = app();
      return !!A && !A.hidden && Unir.misma(S.actual, chatId) && (!esMovil() || A.classList.contains("en-chat"));
    });
  }
  /* volviste a mirar: el chat que tenías abierto queda leído recién ahora */
  function alMirar() { Object.values(S.chats).forEach(ch => { if (ch.noLeidos && estaViendo(ch.id)) { marcarLeido(ch); pintarLista(); } }); }
  function escribiendo(chatId, on, nombre) {
    const ch = S.chats[chatId];
    if (!ch) return;
    if (on) S.escribiendo[chatId] = nombre || (S.contactos[ch.contacto] || {}).nombre || "Alguien";
    else delete S.escribiendo[chatId];
    vistasDe(chatId).forEach(pintarEscribiendo);
    repintar();
  }
  const zumbidosRecientes = [];
  function zumbidoRecibido(chatId, contactoId) {
    const ch = S.chats[chatId];
    if (!ch) return;
    if (ch.con === "demo") recibir(chatId, { id: uid(), t: Date.now(), de: contactoId || ch.contacto, tipo: "zumbido", texto: "" });
    if (silenciado(ch) || ch.archivado || ch.solicitud || ch.bloqueado) return;
    /* anti-abuso: un zumbido cada 15 s por chat y máximo 4 por minuto en total (más que eso no tiembla ni suena) */
    const ahora = Date.now();
    if (ahora - (S.zumbidoDe[chatId] || 0) < 15000) return;
    while (zumbidosRecientes.length && ahora - zumbidosRecientes[0] > 60000) zumbidosRecientes.shift();
    if (zumbidosRecientes.length >= 4) return;
    zumbidosRecientes.push(ahora);
    S.zumbidoDe[chatId] = ahora;
    Sonido.tocar("zumbido");
    temblarChat(chatId);
    if (typeof window.aloTemblar === "function" && !document.hasFocus()) try { window.aloTemblar(); } catch (e) { /* sin temblar la ventana */ }
  }
  /* estados de WhatsApp (y de otras apps): llegan como historias de esa persona */
  /* 0.9 · la que subí yo desde el celu (WhatsApp, Instagram): va en «Mi estado» con las demás mías, no como otra persona */
  function miHistoriaRecibida(h, txn) {
    const m = S.misHistorias;
    let ya = m.find(x => x.id === h.id);
    /* ¿es una que mandé desde aquí? (la misma red, con pocos minutos de diferencia): se queda la de Aló!, que ya se ve */
    if (!ya) ya = m.find(x => !x.deRed && (x.redes || []).includes(h.red) && Math.abs(x.t - h.t) < 4 * 60000 && !(x.enRed || {})[h.red]);
    if (ya && ya.id === h.id && h.red === "alo") return; /* la misma, de vuelta */
    if (ya) { if (ya.deRed) Object.assign(ya, { foto: h.foto || ya.foto, video: h.video || ya.video, miniatura: h.miniatura || ya.miniatura }); else (ya.enRed = ya.enRed || {})[h.red] = h.id; if (h.vistas) (ya.vistas = ya.vistas || {})[h.red] = h.vistas; return repintar(); }
    const n = Object.assign({}, h, { deRed: true, redes: [h.red], vistas: h.vistas ? { [h.red]: h.vistas } : {} });
    if (n.tipoMedio === "video" && !n.texto) n.emoji = "🎬";
    m.push(n); m.sort((a, b) => a.t - b.t);
    if (n.mxc && n.tipoMedio === "imagen") Matrix.bajarMedio(n.mxc).then(u => { if (u) { n.foto = u; repintar(); } });
    repintar();
  }
  function historiaRecibida(info, h) {
    let k = S.contactos[info.contacto];
    /* antes no tenía chat contigo y ahora sí: sus estados de antes se juntan con los de ahora (una persona, una ficha) */
    const suelto = "mxp:" + String(info.persona || "").slice(3), s = info.contacto !== suelto && S.contactos[suelto];
    if (k && s) { k.historias = (k.historias || []).concat((s.historias || []).filter(x => !(k.historias || []).some(y => y.id === x.id))); delete S.contactos[suelto]; }
    if (!k) k = S.contactos[info.contacto] = { id: info.contacto, persona: info.persona, red: info.red, con: "matrix", nombre: info.nombre, estado: "en_linea", mensaje: info.usuario ? "@" + info.usuario : "", fondo: "f" + (1 + (Math.abs(String(info.persona).length * 7) % 8)) };
    if (info.foto && !k.foto && !k.mxc) k.foto = info.foto;
    const ya = (k.historias || []).find(x => x.id === h.id);
    if (ya) { if (h.deRed) Object.assign(ya, { foto: h.foto, video: h.video, miniatura: h.miniatura }); return; } /* las direcciones de Instagram vencen: se renuevan */
    if (h.tipoMedio === "video" && !h.texto) h.emoji = "🎬";
    k.historias = (k.historias || []).concat([h]).filter(x => Date.now() - x.t < DIA);
    if (h.mxc && h.tipoMedio === "imagen") Matrix.bajarMedio(h.mxc).then(u => { if (u) { h.foto = u; repintar(); } });
    repintar();
  }
  /* las historias de una red que ya no están (las borraron o vencieron) se van */
  function limpiarHistorias(redH, vivas) {
    let cambio = false;
    Object.values(S.contactos).forEach(c => {
      if (!c.historias) return;
      const n = c.historias.filter(h => !(h.deRed && h.red === redH && !vivas.has(h.id)));
      if (n.length !== c.historias.length) { c.historias = n; cambio = true; }
    });
    const antes = S.misHistorias.length;
    S.misHistorias = S.misHistorias.filter(h => !(h.deRed && h.red === redH && !h.mxc && !vivas.has(h.id)));
    if (S.misHistorias.length !== antes) cambio = true;
    if (cambio) repintar();
  }
  /* 0.7.5 · historias de Instagram: el puente las trae (sin reels ni publicidad) cada 10 minutos, y al abrir Estados */
  const REDES_HISTORIAS = ["ig", "prueba"];
  let historiasRedes = { cuando: 0, va: null };
  function traerHistoriasRedes(fresco) {
    if (!enServidor() || !Matrix.sesion() || historiasRedes.va) return historiasRedes.va;
    if (!fresco && Date.now() - historiasRedes.cuando < 9 * 60000) return null;
    historiasRedes.va = (async () => {
      const d = (typeof Puentes !== "undefined") && (Puentes.datos() || await Puentes.cargar(false));
      const ps = ((d && d.puentes) || []).filter(p => REDES_HISTORIAS.includes(p.red) && p.estado === "listo");
      let n = 0;
      for (const p of ps) {
        try {
          const r = await Matrix.alo("GET", "/_alo/puentes/" + p.id + "/v3/alo/historias" + (fresco ? "?fresco=1" : ""));
          n += Matrix.historiasDeRed(p.red, (r && r.historias) || []);
        } catch (e) { if (e && e.status !== 400 && e.status !== 404) anotarError("historias de " + p.id + ": " + (e.message || e)); }
      }
      historiasRedes.cuando = Date.now();
      return n;
    })().finally(() => { historiasRedes.va = null; });
    return historiasRedes.va;
  }
  function quitarHistoria(id) { S.misHistorias = S.misHistorias.filter(h => h.id !== id); Object.values(S.contactos).forEach(c => { if (c.historias && c.historias.some(h => h.id === id)) c.historias = c.historias.filter(h => h.id !== id); }); repintar(); }
  /* los stickers que pasan por tus chats quedan a mano para mandarlos (los últimos 60) */
  function stickerVisto(st, alFinal) {
    if (!st || !st.mxc || st.copia || S.stickers.some(x => x.mxc === st.mxc)) return; /* copia: la versión convertida para otra app */
    S.stickers[alFinal ? "push" : "unshift"]({ mxc: st.mxc, w: st.w || 512, h: st.h || 512, mime: st.mime || "image/webp", tam: st.tam || 0, nombre: st.nombre || "Sticker" });
    if (S.stickers.length > 240) S.stickers.length = 240;
    clearTimeout(stickerVisto.t);
    stickerVisto.t = setTimeout(() => Almacen.escribir("stickers", S.stickers), 1500);
  }
  function upsertContacto(c) { S.contactos[c.id] = Object.assign(S.contactos[c.id] || {}, c); repintar(); }
  function upsertChat(ch) {
    if (!S.chats[ch.id]) S.chats[ch.id] = Object.assign({ mensajes: [], noLeidos: 0 }, ch);
    else {
      const x = Object.assign({}, ch), antes = JSON.stringify(S.chats[ch.id].aspecto || null);
      delete x.mensajes; delete x.noLeidos; Object.assign(S.chats[ch.id], x);
      if (JSON.stringify(S.chats[ch.id].aspecto || null) !== antes) vistasDe(ch.id).forEach(pintarAspecto); /* lo cambiaste en otro equipo */
    }
    repintar();
  }
  /* desdeAfuera: el servidor dice cuánto falta por leer porque lo leíste en otro lado (el celu): no si lo estás viendo */
  function noLeidos(chatId, n, desdeAfuera) {
    const ch = S.chats[chatId];
    if (!ch || (desdeAfuera && estaViendo(chatId))) return;
    if (ch.noLeidos !== n) { ch.noLeidos = n; repintar(); }
  }
  function quitarChat(chatId) {
    delete S.chats[chatId];
    if (S.actual === chatId) { const A = app(); if (A) A.classList.remove("en-chat"); /* en el celu quedabas adentro de un chat que ya no existe, mirando el panel vacío del PC */ S.actual = null; pintarVacio(); }
    Ventanas.cerrar("chat:" + chatId);
    repintar();
  }
  function quitarConector(id) {
    Object.keys(S.chats).forEach(k => { if (S.chats[k].con === id) quitarChat(k); });
    Object.keys(S.contactos).forEach(k => { if (S.contactos[k].con === id) delete S.contactos[k]; });
    repintar();
  }
  /* 0.9.4 · la conversación de práctica del Paseo (js/paseo.js): vive solo mientras dura */
  function practica(contacto, chat, con) { CONECTORES[chat.con] = con; S.contactos[contacto.id] = contacto; S.chats[chat.id] = chat; S.carpeta = null; S.busqueda = ""; irA("chats", "todo"); pintarLista(); }
  function conector(id, estado) { S.conectores[id] = estado; pintarCuentas(); pintarCinta(); if (id === "matrix") pintarConexion(); }
  /* reacciones, ediciones y borrados (si su mensaje no llegó todavía, quedan esperándolo) */
  const buscarMsj = (chatId, id) => { const ch = S.chats[chatId]; return ch && ch.mensajes.find(m => m.id === id); };
  function esperarMsj(chatId, id, f) {
    const k = chatId + "|" + id;
    const l = S.relPend[k] || (S.relPend[k] = []);
    if (l.length < 50) l.push(f);
  }
  function reaccion(chatId, msgId, key, de, evId, nombre) {
    if (!msgId || !key) return;
    const m = buscarMsj(chatId, msgId);
    if (!m) return esperarMsj(chatId, msgId, () => reaccion(chatId, msgId, key, de, evId, nombre));
    if (m.borrado) return;
    m.reacciones = m.reacciones || {};
    const l = m.reacciones[key] || (m.reacciones[key] = []);
    const ya = l.find(x => x.de === de);
    if (ya) ya.ev = evId || ya.ev; else l.push({ de, ev: evId, nombre });
    if (evId) S.evReac[evId] = { chatId, msgId, key };
    actualizar(chatId);
  }
  function borrarMensaje(chatId, id) {
    const r = S.evReac[id];
    if (r) {
      const m = buscarMsj(r.chatId, r.msgId);
      if (m && m.reacciones && m.reacciones[r.key]) m.reacciones[r.key] = m.reacciones[r.key].filter(x => x.ev !== id);
      delete S.evReac[id];
      return actualizar(r.chatId);
    }
    const m = buscarMsj(chatId, id);
    if (!m) return esperarMsj(chatId, id, () => borrarMensaje(chatId, id));
    Object.assign(m, { borrado: true, texto: "", media: null, reacciones: null });
    actualizar(chatId);
    repintar();
  }
  function editarMensaje(chatId, id, texto, mas) {
    const m = buscarMsj(chatId, id);
    if (!m) return esperarMsj(chatId, id, () => editarMensaje(chatId, id, texto, mas));
    if (m.borrado) return;
    if (mas && mas.media) { m.media = mas.media; m.pide = null; m.avisoRed = null; } /* llegó el video que faltaba */
    if (!(mas && mas.media && m.comp)) m.texto = texto;
    if (!(mas && mas.callado)) m.editado = true;
    actualizar(chatId);
    repintar();
  }
  /* 0.9.5 · el puente avisa si la otra app recibió tu mensaje. Si no, se marca ESE mensaje con el motivo (antes llegaba otro mensaje, en inglés) */
  function estadoEnvio(chatId, id, est, motivo) {
    const m = buscarMsj(chatId, id);
    if (!m) return est === "mal" && esperarMsj(chatId, id, () => estadoEnvio(chatId, id, est, motivo));
    if (est === "mal" ? m.noLlego === motivo : !m.noLlego) return;
    m.noLlego = est === "mal" ? motivo : "";
    m.error = est === "mal";
    actualizar(chatId); repintar();
    const ch = S.chats[chatId];
    if (est === "mal" && Date.now() - m.t < 5 * 60000) {
      anotarError("no llegó a " + red(ch.red).nombre + ": " + motivo);
      toast({ id: "nollego:" + chatId, titulo: "No le llegó a " + ((S.contactos[ch.contacto] || {}).nombre || "tu contacto"), texto: /renuev/i.test(motivo) ? motivo : "Mándalo de nuevo: el botón está en el mensaje.", red: ch.red, dura: 9000, alClick: ch.red === "ig" && /renuev/i.test(motivo) ? () => Puentes.renovar("ig") : () => window.aloAbrirChat(chatId) });
    }
  }
  function confirmarEnvio(chatId, txn, eventId) {
    const ch = S.chats[chatId], m = ch && ch.mensajes.find(x => x.id === txn);
    if (m) { m.id = eventId; m.pendiente = false; actualizar(chatId); }
  }

  /* ================= ARRANQUE ================= */
  /* "atrás": Esc en el PC y el botón atrás del celular. Devuelve true si cerró algo. */
  function atras() {
    if ($(".visor-foto")) { $$(".visor-foto").forEach(x => x.remove()); return true; }
    if ($(".menu")) { cerrarMenus(); return true; }
    if (visor) { cerrarVisor(); return true; }
    if ($(".emo-panel")) { cerrarPanelEmo(); return true; }
    if ($(".inicio")) { cerrarInicio(); return true; }
    const ult = Ventanas.lista().sort((a, b) => (+b.el.style.zIndex) - (+a.el.style.zIndex))[0];
    if (ult && ult.id === "rutas" && Rutas.atras()) return true; /* el mapa vuelve un paso; recién al final se cierra */
    if (ult) { Ventanas.cerrar(ult.id); return true; }
    const A = app();
    if (esMovil() && A && !A.hidden && A.classList.contains("en-chat")) { cerrarChatMovil(); return true; }
    if (A && !A.hidden && S.pestana !== "chats") { irA("chats"); return true; }
    return false;
  }
  function teclado(e) {
    if (e.key === "Escape") { atras(); return; }
    if (visor && docDe(visor).activeElement && docDe(visor).activeElement.tagName !== "INPUT") {
      if (e.key === "ArrowRight") siguienteHistoria();
      if (e.key === "ArrowLeft") anteriorHistoria();
      return;
    }
    if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight") && $("#direccion")) { e.preventDefault(); navegar(e.key === "ArrowLeft" ? -1 : 1); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && $("#buscar")) { e.preventDefault(); $("#buscar").focus(); }
  }

  /* ---------- Aló! para Windows: la barra con los botones de Aló! (los de Vista, no los de Windows 11) ---------- */
  const HT = { o: 10, e: 11, n: 12, no: 13, ne: 14, s: 15, so: 16, se: 17 }; // los códigos de Windows para cada borde
  function montarMarco() {
    if (CFG.marco !== "propio" || typeof window.aloVentana !== "function" || $("#marco")) return;
    document.documentElement.classList.add("marco-propio");
    const G_MIN = '<svg viewBox="0 0 14 12" aria-hidden="true"><path d="M3.5 7.4h7v2.6h-7z"/></svg>';
    const G_MAX = '<svg class="g-max" viewBox="0 0 14 12" aria-hidden="true"><path fill-rule="evenodd" d="M2.6 1.6h8.8v8.8H2.6zM4.3 4.4v4.3h5.4V4.4z"/></svg>' +
      '<svg class="g-rest" viewBox="0 0 14 12" aria-hidden="true"><path fill-rule="evenodd" d="M4.6.8h7.2v6.6H10V2.8H4.6zM2.2 3.6h7.2v7.4H2.2zm1.5 2.4v3.6h4.2V6z"/></svg>';
    const m = nodo(`<div id="marco"><div class="m-arrastre"></div><span class="m-btns"><button type="button" class="cb min" data-mv="min" aria-label="Minimizar" title="Minimizar">${G_MIN}</button><button type="button" class="cb max" data-mv="max" aria-label="Maximizar" title="Maximizar">${G_MAX}</button><button type="button" class="cb cerrar" data-mv="cerrar" aria-label="Cerrar" title="Cerrar">${G_X}</button></span>${Object.keys(HT).map(b => `<i class="m-borde m-${b}" data-ht="${HT[b]}"></i>`).join("")}</div>`);
    document.body.appendChild(m);
    const pedir = a => Promise.resolve(window.aloVentana(a)).then(r => { document.documentElement.classList.toggle("maximizada", r === "max"); }).catch(() => {});
    m.addEventListener("click", e => { const b = e.target.closest("[data-mv]"); if (b) pedir(b.dataset.mv); });
    m.addEventListener("pointerdown", e => { const b = e.target.closest("[data-ht]"); if (b && e.button === 0) { e.preventDefault(); pedir("redim:" + b.dataset.ht); } });
    /* arrastrar la ventana desde la barra de arriba de la app (o la franja de arriba en el inicio de sesión) */
    const esZona = t => t.closest(".barra, .m-arrastre") && !t.closest("button, input, a, select, textarea, label, .direccion, .busca-v");
    document.addEventListener("pointerdown", e => { if (e.button === 0 && e.detail < 2 && esZona(e.target)) pedir("arrastrar"); });
    document.addEventListener("dblclick", e => { if (esZona(e.target)) pedir("max"); });
    document.addEventListener("contextmenu", e => { if (esZona(e.target)) { e.preventDefault(); pedir("menu"); } });
    window.AloVentana = est => { if (est && "min" in est) { minimizada = !!est.min; if (!minimizada) alMirar(); } if (est && "max" in est) document.documentElement.classList.toggle("maximizada", !!est.max); };
    pedir("");
  }

  /* 0.9.1 · el disco del PC (servidor/disco.go): si queda poco, si se llenó, y cuánto devolvió Aló! al juntar lo repetido. Solo al dueño */
  const gigas = n => (n >= 1073741824 ? (n / 1073741824).toFixed(1).replace(".", ",") + " GB" : Math.round(n / 1048576) + " MB");
  let discoAvisado = 0;
  async function revisarDisco() {
    if (!Matrix.sesion() || !enServidor()) return null;
    const d = await Matrix.alo("GET", "/_alo/disco").catch(() => null); if (!d) return null;
    if (d.recuperado > 104857600 && Almacen.leer("discoRecuperado", 0) !== d.recuperado) { Almacen.escribir("discoRecuperado", d.recuperado); toast({ titulo: "Te devolví " + gigas(d.recuperado), texto: "En tus grupos se repiten los mismos videos y cada uno se guardaba aparte. Ahora se guarda uno solo. No se borró nada.", dura: 12000 }); }
    if (d.lleno) toast({ id: "disco", titulo: "El disco de tu PC se llenó", texto: "Tus mensajes nuevos están esperando en memoria. Libera espacio sin apagar el PC y se guardan solos.", dura: 20000 });
    else if (d.poco && !d.juntando && Date.now() - discoAvisado > 6 * 3600000) { discoAvisado = Date.now(); toast({ id: "disco", titulo: "A tu PC le quedan " + gigas(d.libre), texto: "Con el disco casi lleno, todo falla al guardar. Mira en Configuración ▸ Sistema ▸ Almacenamiento qué ocupa más.", dura: 12000 }); }
    return d;
  }
  function iniciar() {
    aplicarTema();
    montarMarco();
    Afuera.preparar();
    Sonido.activo = S.prefs.sonido;
    Fondo.montar();
    /* ¿alguna ventana de Aló! tiene el teclado? Si no, en un par de segundos el fondo descansa */
    if (!esMovil()) {
      let t = 0; const mira = () => { clearTimeout(t); if ([document, ...DOCS].some(d => d.hasFocus())) Fondo.mirar(true); else t = setTimeout(() => Fondo.mirar([document, ...DOCS].some(d => d.hasFocus())), 2500); };
      const oir = (d, w) => { w.addEventListener("focus", mira); w.addEventListener("blur", mira); d.addEventListener("pointermove", () => { if (Fondo.quieto()) Fondo.mirar(true); }, { passive: true }); d.addEventListener("pointerleave", mira); };
      oir(document, window); Afuera.alNacer(oir);
      const leer = (d, w) => w.addEventListener("focus", () => setTimeout(alMirar, 60)); leer(document, window); Afuera.alNacer(leer);
    }
    probarFuenteEmoji();
    cargarDatos();
    guardarPrefs();
    const enTodas = fn => { fn(document); Afuera.alNacer(fn); };
    enTodas(d => d.addEventListener("keydown", teclado));
    /* con el mouse se cierra al apretar: si justo llega un mensaje y se redibuja lo que hay debajo, el navegador no avisa del clic */
    const afueraDe = e => {
      if (!e.target.closest(".emo-panel,[data-a=emo]")) cerrarPanelEmo();
      if (!e.target.closest(".menu,[aria-haspopup=menu]")) cerrarMenus();
      if (!e.target.closest(".inicio,#orbe") && $(".inicio")) cerrarInicio();
    };
    enTodas(d => { d.addEventListener("click", afueraDe); d.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && !e.target.closest("#paseo")) afueraDe(e); }); });
    enTodas(d => d.addEventListener("pointerdown", () => Sonido.despertar(), { passive: true }));
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.actual && S.chats[S.actual] && estaViendo(S.actual)) { marcarLeido(S.chats[S.actual]); pintarLista(); } });
    window.addEventListener("resize", () => { const A = app(); if (A && !A.hidden) Fondo.congelar(fondoQuieto()); }, { passive: true });
    /* solo en navegadores viejos sin hilo aparte para el fondo: si la animación va a tirones, se pasa a modo liviano */
    if (!Fondo.enHilo() && !S.prefs.liviano && !S.prefs.fluidezProbada) setTimeout(() => Fondo.medirFluidez(fps => {
      S.prefs.fluidezProbada = true;
      if (fps < 30) { S.prefs.liviano = true; S.prefs.autoLiviano = true; aplicarTema(); }
      guardarPrefs();
    }), 1200);
    setInterval(() => { if (S.pestana === "estados") pintarLista(); }, 60000);
    if (typeof Tunel !== "undefined") Tunel.iniciar(); /* iPhone y navegador: la conexión directa con el PC, antes que nada */
    if (S.cuenta && Almacen.leer("sesion", false)) mostrarApp();
    else pintarLogin();
    window.AloAtras = atras;
    Actualizar.iniciar(); /* versiones nuevas: se ponen solas (js/actualizar.js) */
    Candado.iniciar();
    AvisosWeb.iniciar();
    /* el menú de la bandeja de Windows (la flechita al lado del reloj) le pide cosas a la app */
    window.AloBandeja = accion => {
      const [qué, arg] = String(accion).split(":");
      if (qué === "nuevo") { irA("chats"); if (Matrix.sesion()) abrirNuevoChat(); }
      else if (["chats", "estados", "correo"].includes(qué)) irA(qué === "correo" ? "chats" : qué, qué === "correo" ? "mail" : "todo");
      else if (qué === "estado" && ESTADOS[arg]) { S.cuenta.estado = arg; guardarCuenta(); if (enServidor()) Matrix.presencia(yo()); pintarLista(); toast({ titulo: "Mi estado", texto: nombreEstado(arg), dura: 2500 }); }
      else if (qué === "silencio") { S.noMolestarHasta = +arg || 0; toast({ titulo: S.noMolestarHasta > Date.now() ? "No molestar" : "Avisos de vuelta", texto: S.noMolestarHasta > Date.now() ? "Sin globitos ni sonidos hasta las " + new Date(S.noMolestarHasta).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }) + "." : "Aló! vuelve a avisarte.", dura: 3500 }); }
      else if (qué === "errores") reportarError();
      else if (qué === "actualizar") { toast({ titulo: "Aló!", texto: "Buscando actualizaciones… si hay una, se pone sola.", dura: 3500 }); Actualizar.revisar(); }
      else if (qué === "servidor") toast({ titulo: "Servidor de Aló!", texto: arg === "ok" ? "Reiniciado: se reconecta solo en unos segundos." : "No se pudo reiniciar. Revisa «Errores y problemas».", dura: 5000 });
    };
    setTimeout(revisarReportes, 25000);
    setTimeout(cargarCorreo, 3000);
    setInterval(vigilarLlamadas, 3000);
    setTimeout(revisarDisco, 12000); setInterval(revisarDisco, 5 * 60000);
    vigilarWa();
    if (Entrada.enPC()) setInterval(Entrada.vigilarPedidos, 2500); /* ¿un celu pide entrar? */
    setTimeout(() => traerHistoriasRedes(false), 15000);
    setInterval(() => { if (document.visibilityState === "visible") traerHistoriasRedes(false); }, 10 * 60000);
    setInterval(() => { if (document.visibilityState === "visible") cargarCorreo(); }, 120000);
    setInterval(mandarErrores, 60000);
    /* en el .exe y la APK los enlaces de afuera se abren en el navegador del equipo */
    if (CFG.nativo) enTodas(d => d.addEventListener("click", e => {
      const a = e.target.closest("a[href]");
      if (!a || !/^https?:/i.test(a.href) || (a.target !== "_blank" && new URL(a.href).origin === location.origin)) return;
      e.preventDefault(); abrirFuera(a.href);
    }, true));
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && !CFG.nativo) {
      try { navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (e) { /* la vista previa no deja: no importa */ }
    }
  }
  document.addEventListener("DOMContentLoaded", iniciar);

  return { ordenarComoElCelu, volvio, recordado, empalmar, graficos: alternarGraficos, abrirRegistro, irA, abrirCuentas, abrirOpciones, escuchando, enviarMensaje, abrirChat, pintarLista, quitarToast, tanda, estadoEnvio, recibir, escribiendo, zumbidoRecibido, upsertContacto, upsertChat, noLeidos, quitarChat, practica, quitarConector, conector, confirmarEnvio, novedadServidor, avisosCelu, entrada, toast, sesionExpirada,
    reaccion, borrarMensaje, editarMensaje, refrescarPuentes, irAChats, llegando, yaCargo, anotarError, reportarError, senalLlamada, historiaRecibida, historiasAlo, misHistoriasAlo, miHistoriaRecibida, quitarHistoria, limpiarHistorias, traerHistoriasRedes, stickerVisto, menuChat, accionChat, abrirInfoChat, _S: S };
})();
