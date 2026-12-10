/* ALÓ! · app.js — todo lo que se ve: inicio de sesión (como Windows 7), la ventana principal (un Explorador:
   dirección, comandos, árbol de redes, lista agrupada, chat y panel de detalles), estados, perfiles, globos de aviso,
   zumbido, cuentas, Personalizar, superbar y menú Inicio. Los conectores (demo.js, matrix.js) le hablan a App.* */
"use strict";
const App = (() => {
  const DIA = 24 * 3600 * 1000;
  const ORDEN = ["alo", "ig", "wa", "tg", "mail", "otro"];
  const PREFS_BASE = { v: 2, tema: "oscuro", tinte: "grafito", intensidad: 62, fondo: "auto", transparencia: true, liviano: false, sonido: true, globos: false, atajos: true,
    demo: true, demoVivo: true, panelNav: true, panelDet: true, redesDemo: { alo: true, ig: true, wa: true, tg: true, mail: true } };
  const TINTES = [["grafito", "Grafito", "#2b2f36"], ["rubi", "Rubí", "#8d0f1b"], ["zafiro", "Zafiro", "#16437f"], ["esmeralda", "Esmeralda", "#0f6a34"], ["amatista", "Amatista", "#5a2690"], ["ambar", "Ámbar", "#a8650c"]];
  const FONDOS = [["aurora", "Aurora"], ["rubi", "Rubí"], ["horizonte", "Horizonte"], ["cielo", "Cielo"]];
  function cargarPrefs() {
    const p = Almacen.leer("prefs", {}) || {};
    /* de la 0.1 a la 0.2: se estrena el Dark Aero profundo y la transcripción ordenada */
    if (p.v !== 2) Object.assign(p, { v: 2, tema: "oscuro", globos: false });
    return Object.assign({}, PREFS_BASE, p, { redesDemo: Object.assign({}, PREFS_BASE.redesDemo, p.redesDemo || {}) });
  }
  const S = {
    cuenta: Almacen.leer("cuenta", null), prefs: cargarPrefs(),
    contactos: {}, chats: {}, misHistorias: [], vistas: {}, silenciados: {},
    actual: null, pestana: "chats", filtro: "todo", busqueda: "",
    escribiendo: {}, vistasChat: new Set(), conectores: {}, ultimoZumbido: {}
  };
  const nav = { hist: [{ pestana: "chats", filtro: "todo" }], pos: 0 };
  const CONECTORES = { demo: Demo, matrix: Matrix };
  const norm = s => String(s || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const yo = () => Object.assign({ estado: "en_linea", emoji: "😎", fondo: "f1", mensaje: "" }, S.cuenta || {});
  const LOGO = '<img src="img/logo.svg" alt="">';
  const G_X = '<svg viewBox="0 0 15 13" aria-hidden="true"><path d="M3.3 1.6 7.5 5l4.2-3.4 1.6 1.6L9.4 6.5l3.9 3.3-1.6 1.6-4.2-3.4-4.2 3.4-1.6-1.6 3.9-3.3L1.7 3.2Z"/></svg>';

  /* ---------- datos ---------- */
  function cargarDatos() {
    const d = Almacen.leer("datos", null);
    if (d && d.contactos && d.chats) Object.assign(S, { contactos: d.contactos, chats: d.chats, misHistorias: d.misHistorias || [], vistas: d.vistas || {}, silenciados: d.silenciados || {} });
    else Object.assign(S, Demo.sembrar());
    Demo.refrescar(S.contactos);
  }
  function guardarDatos() {
    clearTimeout(guardarDatos.t);
    guardarDatos.t = setTimeout(() => {
      const locales = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v.con === "demo" || v.con === "local"));
      const chats = locales(S.chats);
      Object.values(chats).forEach(c => { if (c.mensajes.length > 300) c.mensajes = c.mensajes.slice(-300); });
      Almacen.escribir("datos", { contactos: locales(S.contactos), chats, misHistorias: S.misHistorias, vistas: S.vistas, silenciados: S.silenciados });
    }, 400);
  }
  const guardarPrefs = () => Almacen.escribir("prefs", S.prefs);
  const guardarCuenta = () => Almacen.escribir("cuenta", S.cuenta);
  const conectorDe = ch => CONECTORES[ch.con] || Demo;
  const visibleChat = ch => ch.con !== "demo" || (S.prefs.demo && S.prefs.redesDemo[ch.red] !== false);
  const visibleContacto = c => c.con !== "demo" || (S.prefs.demo && S.prefs.redesDemo[c.red] !== false);
  const historiasVivas = c => ((c && c.historias) || []).filter(h => Date.now() - h.t < DIA).sort((a, b) => a.t - b.t);
  const misVivas = () => S.misHistorias.filter(h => Date.now() - h.t < DIA);
  const todoVisto = c => historiasVivas(c).every(h => S.vistas[h.id]);
  const ultimo = ch => ch.mensajes[ch.mensajes.length - 1];
  const chatDe = cid => Object.values(S.chats).find(ch => ch.contacto === cid);
  const red = r => REDES[r] || REDES.otro;
  const chatsVis = () => Object.values(S.chats).filter(visibleChat);
  const noLeidosDe = (lista, r = "todo") => lista.filter(ch => (r === "todo" || ch.red === r) && !S.silenciados[ch.id]).reduce((n, ch) => n + (ch.noLeidos || 0), 0);
  const totalNoLeidos = () => noLeidosDe(chatsVis());
  const redesVisibles = () => { const l = chatsVis(); return ORDEN.filter(r => l.some(ch => ch.red === r)); };
  const estadosNuevos = () => Object.values(S.contactos).filter(c => visibleContacto(c) && historiasVivas(c).length && !todoVisto(c)).length;
  const conteo = n => (n > 99 ? "99+" : String(n));

  function nombreAutor(m, c) {
    if (m.de === "yo") return yo().nombre || "Tú";
    if (c && c.grupo && c.miembros && c.miembros[m.de]) return c.miembros[m.de];
    return m.nombre || (c && c.nombre) || "Alguien";
  }

  /* ---------- tema, color de ventana y fondo ---------- */
  const fondoReal = () => (S.prefs.fondo && S.prefs.fondo !== "auto" ? S.prefs.fondo : S.prefs.tema === "oscuro" ? "aurora" : "cielo");
  function aplicarTema() {
    const r = document.documentElement, p = S.prefs;
    r.dataset.tema = p.tema; r.dataset.tinte = p.tinte; r.dataset.fondo = fondoReal();
    r.classList.toggle("liviano", !!p.liviano);
    r.classList.toggle("sin-vidrio", !p.transparencia);
    const k = Math.min(100, Math.max(0, +p.intensidad || 0)) / 100;
    r.style.setProperty("--alfa", (p.tema === "oscuro" ? .3 + k * .65 : .2 + k * .62).toFixed(3));
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = p.tema === "oscuro" ? "#0b0d10" : "#cfe0f2";
    $$("[data-tema-btn]").forEach(b => { b.title = p.tema === "oscuro" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"; });
    const ed = $(".lg-edicion");
    if (ed) ed.innerHTML = "<b>Aló!</b> " + (p.tema === "oscuro" ? "Dark Aero" : "Frutiger");
  }
  function alternarTema() { S.prefs.tema = S.prefs.tema === "oscuro" ? "claro" : "oscuro"; guardarPrefs(); aplicarTema(); refrescarOpciones(); }

  /* ---------- menú contextual de Windows 7 ---------- */
  function menu(ancla, items) {
    if (ancla && ancla.getAttribute("aria-expanded") === "true") return cerrarMenus();
    cerrarMenus();
    const m = nodo(`<div class="menu" role="menu">${items.map((it, i) => it === "-" ? "<hr>" :
      `<button type="button" role="menuitem" data-i="${i}">${it[0] || '<span class="marca-m"></span>'}<span>${esc(it[1])}</span></button>`).join("")}</div>`);
    document.body.appendChild(m);
    const r = ancla.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    let y = r.bottom + 2;
    if (y + h > innerHeight - 4) y = Math.max(4, r.top - h - 2);
    m.style.left = Math.max(4, Math.min(r.left, innerWidth - w - 4)) + "px";
    m.style.top = y + "px";
    m._ancla = ancla;
    ancla.setAttribute("aria-expanded", "true");
    m.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (!b) return; cerrarMenus(); items[+b.dataset.i][2](); });
    const p = $("button", m); if (p && !esMovil()) p.focus();
  }
  function cerrarMenus() { $$(".menu").forEach(m => { if (m._ancla) m._ancla.setAttribute("aria-expanded", "false"); m.remove(); }); }
  const marca = on => (on ? '<span class="marca-m">✓</span>' : "");
  const bolita = on => (on ? '<span class="marca-m">●</span>' : "");

  /* ================= LOGIN (como Windows 7) ================= */
  function pintarLogin(error = "") {
    const L = $("#login"), c = S.cuenta;
    document.documentElement.classList.add("en-login");
    $("#escritorio").hidden = true; $("#tareas").hidden = true; $("#bienvenida").hidden = true;
    document.documentElement.style.setProperty("--tareas-alto", "0px");
    L.hidden = false;
    const estados = Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}"${(c && c.estado === k) ? " selected" : ""}>${k === "desconectado" ? "Aparecer sin conexión" : v}</option>`).join("");
    L.innerHTML = `<div class="lg-caja">
      <div class="lg-tile"><div class="lg-logo"><img src="img/logo.svg" alt="Logo de Aló!: un celular antiguo de ojo, un auricular de sonrisa y el disco de un teléfono de rueda"></div></div>
      <h1 class="marca">ALÓ!</h1>
      <form class="lg-form" novalidate>
        <div class="lg-fila"><input type="text" id="lgNombre" placeholder="Nombre" aria-label="Nombre" autocomplete="username" maxlength="40" value="${esc(c ? c.nombre : "")}"></div>
        <div class="lg-fila"><input type="password" id="lgClave" placeholder="Contraseña" aria-label="Contraseña" autocomplete="${c ? "current-password" : "new-password"}">
          <button class="flecha" type="submit" aria-label="Entrar" title="Entrar">${glifo("g-flecha", "")}</button></div>
        <button type="button" class="lg-olvide" id="lgOlvide">¿Olvidaste tu contraseña?</button>
        <div class="lg-como">Entrar como: <select id="lgEstado" aria-label="Estado al entrar">${estados}</select></div>
        <label class="lg-recordar"><input type="checkbox" id="lgRecordar"> Recordarme en este equipo</label>
        <div class="lg-error${error ? " mal" : ""}" role="alert">${esc(error || (c ? "" : "Primera vez: elige un nombre y una contraseña y tu cuenta se crea en este equipo."))}</div>
      </form>
      <div class="lg-redes">${["ig", "wa", "tg"].map(r => `<div><button type="button" class="lg-red" data-red="${r}" aria-pressed="${S.prefs.redesDemo[r] !== false}" title="${esc(red(r).nombre)}: mostrar sus chats">${icoRed(r, false)}</button><div class="lg-red-txt">${esc(red(r).corto)}</div></div>`).join("")}</div>
    </div>
    <div class="lg-pie"><button class="orbe-btn" data-tema-btn>${glifo("g-tema", "")}</button>
      <span class="lg-edicion"></span>
      <button class="orbe-btn" id="lgAyuda" title="Ayuda">${glifo("g-ayuda", "")}</button></div>`;
    aplicarTema();
    $(".lg-form", L).addEventListener("submit", e => { e.preventDefault(); entrar(); });
    $("[data-tema-btn]", L).addEventListener("click", alternarTema);
    $("#lgOlvide").addEventListener("click", olvideClave);
    $("#lgAyuda").addEventListener("click", mostrarAyudaEnLogin);
    $$(".lg-red", L).forEach(b => b.addEventListener("click", () => {
      const r = b.dataset.red, on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", on); S.prefs.redesDemo[r] = on; guardarPrefs();
    }));
    setTimeout(() => { const i = c ? $("#lgClave") : $("#lgNombre"); if (i && !esMovil()) i.focus(); }, 50);
  }

  async function entrar() {
    Sonido.despertar();
    const nombre = $("#lgNombre").value.trim(), clave = $("#lgClave").value, err = $(".lg-error");
    const fallar = t => { err.textContent = t; err.classList.add("mal"); $(".lg-logo").classList.remove("marcando"); $(".lg-form").animate([{ transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "translateX(-5px)" }, { transform: "none" }], { duration: 320 }); };
    if (!nombre) return fallar("Escribe tu nombre.");
    if (clave.length < 4) return fallar("La contraseña necesita al menos 4 caracteres.");
    $(".lg-logo").classList.add("marcando");
    if (!S.cuenta) {
      const sal = uid();
      S.cuenta = { nombre, sal, clave: await huella(clave, sal), estado: $("#lgEstado").value, mensaje: "", emoji: "😎", fondo: "f1", creada: Date.now() };
    } else {
      if (norm(nombre) !== norm(S.cuenta.nombre)) return fallar("En este equipo la cuenta es de " + S.cuenta.nombre + ".");
      if (await huella(clave, S.cuenta.sal) !== S.cuenta.clave) return fallar("Contraseña incorrecta.");
      S.cuenta.estado = $("#lgEstado").value;
    }
    guardarCuenta();
    Almacen.escribir("sesion", $("#lgRecordar").checked);
    err.textContent = ""; err.classList.remove("mal");
    setTimeout(bienvenida, 1150);
  }

  function olvideClave() {
    const L = $("#login");
    if ($(".lg-olv", L)) return;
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
    setTimeout(() => { B.hidden = true; mostrarEscritorio(); }, 1100);
  }

  /* ================= ESCRITORIO ================= */
  function mostrarEscritorio() {
    document.documentElement.classList.remove("en-login");
    $("#login").hidden = true;
    $("#escritorio").hidden = false;
    const tareas = !esMovil();
    $("#tareas").hidden = !tareas;
    document.documentElement.style.setProperty("--tareas-alto", tareas ? "40px" : "0px");
    abrirPrincipal();
    if (S.prefs.demo) Demo.arrancar(S.prefs);
    Matrix.reanudar();
    Sonido.tocar("conectar");
    pintarTareas();
  }

  function cerrarSesion() {
    Demo.detener();
    Matrix.detener();
    Ventanas.cerrarTodas();
    cerrarVisor();
    cerrarMenus();
    $$(".inicio").forEach(m => m.remove());
    S.actual = null;
    Almacen.escribir("sesion", false);
    pintarLogin();
  }

  /* ================= VENTANA PRINCIPAL: un Explorador ================= */
  function abrirPrincipal() {
    Ventanas.abrir({
      id: "principal", titulo: "Aló!", icono: LOGO, ancho: 1100, alto: 690,
      clase: "principal" + (S.prefs.panelNav ? "" : " sin-arbol") + (S.prefs.panelDet ? "" : " sin-detalles"),
      alCerrar: () => { Ventanas.minimizar("principal"); return false; },
      vidrio: vv => {
        vv.innerHTML = `<div class="nav-v"><span class="nav-orbes"><button class="orbe-nav" data-nav="-1" aria-label="Atrás" title="Atrás">${glifo("g-atras", "")}</button><button class="orbe-nav" data-nav="1" aria-label="Adelante" title="Adelante">${glifo("g-flecha", "")}</button></span>
          <div class="direccion" id="direccion" aria-label="Dónde estás"></div>
          <label class="busca-v"><span class="sr">Buscar</span><input type="search" id="buscar" placeholder="Buscar en Aló!" autocomplete="off">${glifo("g-buscar", "")}</label></div>`;
        $$("[data-nav]", vv).forEach(b => b.addEventListener("click", () => navegar(+b.dataset.nav)));
        $("#direccion", vv).addEventListener("click", e => { const b = e.target.closest("[data-ir]"); if (b) irA(b.dataset.ir, b.dataset.f); });
        $("#buscar", vv).addEventListener("input", e => { S.busqueda = e.target.value; if (S.pestana !== "chats") S.pestana = "chats"; pintarLista(); });
      },
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="explorador">
          <div class="mando" role="toolbar" aria-label="Comandos">
            <button class="m-btn" id="mOrganizar" aria-haspopup="menu" aria-expanded="false">Organizar <span class="tri">▼</span></button>
            <button class="m-btn" id="mNuevo">${glifo("g-mas", "")}Nuevo estado</button>
            <button class="m-btn" id="btnCuentas">${glifo("g-cuentas", "")}Cuentas</button>
            <button class="m-btn" id="mVer" aria-haspopup="menu" aria-expanded="false">Ver <span class="tri">▼</span></button>
            <span class="m-hueco"></span>
            <button class="m-btn" id="yoBtn" aria-haspopup="menu" aria-expanded="false" title="Tu estado"></button>
            <span class="m-sep"></span>
            <button class="orbe-btn chico" data-tema-btn>${glifo("g-tema", "")}</button>
            <button class="orbe-btn chico" id="btnAyuda" title="Ayuda" style="margin-left:4px">${glifo("g-ayuda", "")}</button>
          </div>
          <nav class="arbol" id="arbol" aria-label="Panel de navegación"></nav>
          <div class="p-lista"><div class="chips" id="chips"></div><div class="info-barra" id="demoCinta" hidden></div><div class="items" id="items" role="list"></div></div>
          <div class="p-chat" id="pChat"></div>
          <div class="detalles" id="detalles" aria-label="Detalles"></div>
          <div class="softkeys" id="softkeys"></div></div>`;
        const q = s => $(s, cuerpo);
        q("#mOrganizar").addEventListener("click", e => menu(e.currentTarget, [
          [glifo("g-mas"), "Nuevo estado", abrirNuevoEstado], [glifo("g-perfil"), "Mi perfil", abrirMiPerfil], [glifo("g-cuentas"), "Cuentas conectadas", abrirCuentas],
          [glifo("g-opciones"), "Opciones y Personalizar", abrirOpciones], "-", [glifo("g-salir"), "Cerrar sesión", cerrarSesion]]));
        q("#mVer").addEventListener("click", e => menu(e.currentTarget, [
          [marca(S.prefs.panelNav), "Panel de navegación", () => alternarPanel("panelNav", "sin-arbol")],
          [marca(S.prefs.panelDet), "Panel de detalles", () => alternarPanel("panelDet", "sin-detalles")], "-",
          [bolita(!S.prefs.globos), "Transcripción ordenada", () => ponerGlobos(false)], [bolita(S.prefs.globos), "Mensajes en globos", () => ponerGlobos(true)], "-",
          [glifo("g-tema"), S.prefs.tema === "oscuro" ? "Modo claro" : "Modo oscuro", alternarTema], [marca(S.prefs.liviano), "Modo liviano", () => { S.prefs.liviano = !S.prefs.liviano; guardarPrefs(); aplicarTema(); }]]));
        q("#mNuevo").addEventListener("click", abrirNuevoEstado);
        q("#btnCuentas").addEventListener("click", () => abrirCuentas());
        q("#yoBtn").addEventListener("click", e => menu(e.currentTarget, [
          ...Object.entries(ESTADOS).map(([k, t]) => [`<i class="punto" style="background:${COLOR_ESTADO[k]};color:${COLOR_ESTADO[k]};margin:0 3px"></i>`, k === "desconectado" ? "Aparecer sin conexión" : t, () => { S.cuenta.estado = k; guardarCuenta(); pintarYo(); pintarLista(); }]),
          "-", [glifo("g-perfil"), "Mi perfil…", abrirMiPerfil], [glifo("g-salir"), "Cerrar sesión", cerrarSesion]]));
        q("#btnAyuda").addEventListener("click", abrirAyuda);
        q("[data-tema-btn]").addEventListener("click", alternarTema);
        q("#arbol").addEventListener("click", clicArbol);
        q("#chips").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (b) irA("chats", b.dataset.f); });
        q("#items").addEventListener("click", clicLista);
        q("#softkeys").addEventListener("click", clicSoftkey);
        aplicarTema(); pintarYo(); pintarLista(); pintarVacio();
      }
    });
    const extra = $('.principal .cap-extra');
    if (extra && !$("#capReloj")) extra.innerHTML = '<span class="cap-reloj" id="capReloj"></span>';
    tic();
  }

  function alternarPanel(clave, clase) {
    S.prefs[clave] = !S.prefs[clave]; guardarPrefs();
    const p = $(".principal"); if (p) p.classList.toggle(clase, !S.prefs[clave]);
  }
  function ponerGlobos(on) {
    S.prefs.globos = on; guardarPrefs();
    S.vistasChat.forEach(v => { const m = $(".c-msjs", v.cont); if (m) m.classList.toggle("globos", on); });
    refrescarOpciones();
  }

  function pintarYo() {
    const b = $("#yoBtn");
    if (!b) return;
    const y = yo(), c = COLOR_ESTADO[y.estado] || "#999";
    b.innerHTML = `<i class="punto" style="background:${c};color:${c}"></i>${esc(y.nombre)} · ${esc(ESTADOS[y.estado] || "")} <span class="tri">▼</span>`;
  }

  /* ---------- navegación: atrás / adelante, como el Explorador ---------- */
  function irA(pestana, filtro = "todo", empujar = true) {
    S.pestana = pestana; S.filtro = pestana === "chats" ? filtro || "todo" : "todo";
    if (empujar) {
      const a = nav.hist[nav.pos];
      if (!a || a.pestana !== S.pestana || a.filtro !== S.filtro) { nav.hist = nav.hist.slice(0, nav.pos + 1); nav.hist.push({ pestana: S.pestana, filtro: S.filtro }); nav.pos = nav.hist.length - 1; }
    }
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
    const ruta = [["Aló!", "chats", "todo"]];
    if (S.pestana === "estados") ruta.push(["Estados", "estados", "todo"]);
    else { ruta.push(["Chats", "chats", "todo"]); if (S.filtro !== "todo") ruta.push([red(S.filtro).nombre, "chats", S.filtro]); }
    if (S.busqueda.trim()) ruta.push(["Resultados de «" + S.busqueda.trim() + "»", "chats", S.filtro]);
    const ico = S.pestana === "estados" ? glifo("g-estados", "") : S.filtro !== "todo" ? icoRed(S.filtro, false) : LOGO;
    d.innerHTML = `<span class="dir-ico">${ico}</span>` + ruta.map(([t, p, f], i) => (i ? '<span class="sep">▶</span>' : "") + `<button type="button" data-ir="${p}" data-f="${f}">${esc(t)}</button>`).join("");
    const [at, ad] = $$("[data-nav]");
    if (at) at.disabled = nav.pos <= 0;
    if (ad) ad.disabled = nav.pos >= nav.hist.length - 1;
  }

  /* ---------- panel de navegación (árbol de redes) ---------- */
  function pintarArbol() {
    const a = $("#arbol");
    if (!a) return;
    const lista = chatsVis(), est = estadosNuevos(), y = yo();
    const cur = (p, f) => S.pestana === p && (p !== "chats" || S.filtro === f);
    const n = noLeidosDe(lista);
    a.innerHTML = `<button class="a-sec" data-ir="chats" data-f="todo" aria-current="${cur("chats", "todo")}"><span class="tri">◢</span>${LOGO}<span>Todos los chats</span>${n ? `<b>${conteo(n)}</b>` : ""}</button>
      ${redesVisibles().map(r => { const k = noLeidosDe(lista, r); return `<button class="a-item" data-ir="chats" data-f="${r}" aria-current="${cur("chats", r)}">${icoRed(r, false)}<span>${esc(red(r).nombre)}</span>${k ? `<b>${conteo(k)}</b>` : ""}</button>`; }).join("")}
      <button class="a-sec" data-ir="estados" data-p="estados" aria-current="${S.pestana === "estados"}"><span class="tri"></span>${glifo("g-estados", "")}<span>Estados</span>${est ? `<b>${est}</b>` : ""}</button>
      <button class="a-sec" data-acc="yo"><span class="tri"></span>${glifo("g-perfil", "")}<span>${esc(y.nombre)}</span></button>
      <button class="a-sec" data-acc="cuentas"><span class="tri"></span>${glifo("g-cuentas", "")}<span>Cuentas</span></button>
      <button class="a-sec" data-acc="opciones"><span class="tri"></span>${glifo("g-opciones", "")}<span>Personalizar</span></button>`;
  }
  function clicArbol(e) {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.ir) return irA(b.dataset.ir, b.dataset.f);
    ({ yo: abrirMiPerfil, cuentas: abrirCuentas, opciones: abrirOpciones }[b.dataset.acc] || (() => {}))();
  }
  /* en ventanas angostas y en el celular, las redes son fichas */
  function pintarChips() {
    const f = $("#chips");
    if (!f) return;
    const lista = chatsVis(), redes = redesVisibles();
    if (S.filtro !== "todo" && !redes.includes(S.filtro)) S.filtro = "todo";
    f.hidden = S.pestana === "estados";
    f.innerHTML = `<button class="chip" data-f="todo" aria-pressed="${S.filtro === "todo"}">Todo</button>` + redes.map(r => {
      const n = noLeidosDe(lista, r);
      return `<button class="chip" data-f="${r}" aria-pressed="${S.filtro === r}">${icoRed(r)}${esc(red(r).corto)}${n ? ` <b>${n}</b>` : ""}</button>`;
    }).join("");
  }

  /* ---------- lista ---------- */
  let ultClic = { id: null, t: 0 };
  function clicLista(e) {
    const ch = e.target.closest("[data-chat]");
    if (ch) {
      const id = ch.dataset.chat, ahora = Date.now();
      /* doble clic hecho a mano: la lista se repinta con el primer clic y el dblclick del navegador se pierde */
      if (!esMovil() && ultClic.id === id && ahora - ultClic.t < 450) { ultClic = { id: null, t: 0 }; return abrirChatVentana(id); }
      ultClic = { id, t: ahora };
      return abrirChat(id);
    }
    const est = e.target.closest("[data-c]");
    if (est) { const ids = idsEstados(); const k = ids.indexOf(est.dataset.c); return abrirVisor(k >= 0 ? ids : [est.dataset.c], Math.max(0, k)); }
    if (e.target.closest("[data-mi]")) return misVivas().length ? abrirVisor([], 0, true) : abrirNuevoEstado();
    if (e.target.closest("[data-nuevo]")) return abrirNuevoEstado();
  }

  function chatsVisibles() {
    const q = norm(S.busqueda.trim());
    return chatsVis().filter(ch => {
      if (S.filtro !== "todo" && ch.red !== S.filtro) return false;
      if (!q) return true;
      const c = S.contactos[ch.contacto] || {};
      return norm(c.nombre).includes(q) || norm(c.usuario).includes(q) || ch.mensajes.some(m => norm(m.texto).includes(q));
    }).sort((a, b) => ((ultimo(b) || {}).t || 0) - ((ultimo(a) || {}).t || 0));
  }

  function pintarLista() {
    const caja = $("#items");
    if (!caja) return;
    pintarArbol(); pintarChips(); pintarDireccion(); pintarCinta(); pintarDetalles(); pintarSoftkeys();
    if (S.pestana === "estados") pintarEstados(caja);
    else {
      const lista = chatsVisibles();
      caja.innerHTML = lista.length ? agrupar(lista) :
        `<div class="vacio-lista">${S.busqueda ? "Nada calza con «" + esc(S.busqueda) + "»." : "No hay chats todavía. Conecta tus cuentas en " + glifo("g-cuentas") + " Cuentas."}</div>`;
    }
    actualizarTitulo();
  }
  /* grupos como en el Explorador: Sin leer, Hoy, Ayer, Esta semana, Antes */
  function agrupar(lista) {
    const h = new Date(); h.setHours(0, 0, 0, 0);
    const h0 = h.getTime(), grupos = [["Sin leer", []], ["Hoy", []], ["Ayer", []], ["Esta semana", []], ["Antes", []]];
    lista.forEach(ch => {
      const t = (ultimo(ch) || {}).t || 0, n = S.silenciados[ch.id] ? 0 : ch.noLeidos || 0;
      grupos[n ? 0 : t >= h0 ? 1 : t >= h0 - DIA ? 2 : t >= h0 - 6 * DIA ? 3 : 4][1].push(ch);
    });
    return grupos.filter(g => g[1].length).map(([t, l]) => `<div class="g-cab">${esc(t)} <small>(${l.length})</small></div>` + l.map(itemChat).join("")).join("");
  }

  function itemChat(ch) {
    const c = S.contactos[ch.contacto] || { nombre: "?" }, u = ultimo(ch), n = S.silenciados[ch.id] ? 0 : (ch.noLeidos || 0);
    let previa = "";
    if (S.escribiendo[ch.id]) previa = "<i>escribiendo…</i>";
    else if (u) {
      const quien = u.de === "yo" ? "Tú: " : (c.grupo ? esc(nombreAutor(u, c)) + ": " : "");
      previa = quien + (u.tipo === "zumbido" ? previaHtml("🔔 Zumbido") : previaHtml(u.texto, S.prefs.atajos));
    }
    return `<button class="fila${n ? " no-leidos" : ""}" role="listitem" data-chat="${esc(ch.id)}" aria-current="${S.actual === ch.id}">${avatarHtml(c, 38)}
      <span class="f-nom">${esc(c.nombre)}</span><span class="f-hora">${u ? esc(horaCorta(u.t)) : ""}${icoRed(ch.red)}</span>
      <span class="f-msj">${previa}</span><span class="f-der">${S.silenciados[ch.id] ? glifo("g-silencio", "silencio") : ""}${n ? `<span class="perla">${conteo(n)}</span>` : ""}</span></button>`;
  }

  function pintarCinta() {
    const c = $("#demoCinta");
    if (!c) return;
    const real = Object.values(S.conectores).some(x => x && x.ok);
    const hayDemo = S.prefs.demo && chatsVis().some(ch => ch.con === "demo");
    c.hidden = !hayDemo || real || S.pestana === "estados" || sessionStorageSeguro("alo1_cinta");
    if (c.hidden || c.dataset.ok) return;
    c.dataset.ok = "1";
    c.innerHTML = `${glifo("g-info", "")}<span>Estás viendo <b>chats de muestra</b> (inventados). Conecta tus cuentas reales en <a href="#" data-cuentas>Cuentas</a>.</span><button class="orbe-btn chico" data-cerrar title="Ocultar" style="margin-left:auto;width:20px;height:20px">${glifo("g-x", "")}</button>`;
    $("[data-cuentas]", c).onclick = e => { e.preventDefault(); abrirCuentas(); };
    $("[data-cerrar]", c).onclick = () => { try { sessionStorage.setItem("alo1_cinta", "1"); } catch (e) { /* nada */ } c.hidden = true; };
  }
  function sessionStorageSeguro(k) { try { return !!sessionStorage.getItem(k); } catch (e) { return false; } }

  let ultimoTitulo = -1;
  function actualizarTitulo() {
    const n = totalNoLeidos();
    document.title = n ? "(" + n + ") Aló!" : "Aló!";
    if (n !== ultimoTitulo) { ultimoTitulo = n; pintarTareas(); }
  }

  /* ---------- panel de detalles ---------- */
  function pintarDetalles() {
    const d = $("#detalles");
    if (!d) return;
    const ch = S.actual && S.chats[S.actual], c = ch && S.contactos[ch.contacto];
    if (c) {
      const u = ultimo(ch);
      d.innerHTML = `${avatarHtml(c, 42, { punto: false })}<div class="d-nom"><b>${esc(c.nombre)}</b><small>${c.grupo ? "Grupo" : esc(ESTADOS[c.estado] || "")}</small></div>
        <div class="d-datos"><div>Red: <b>${icoRed(ch.red)} ${esc(red(ch.red).nombre)}</b></div><div>Usuario: <b>${esc(c.usuario || "—")}</b></div>
          <div>Mensajes: <b>${ch.mensajes.length}</b></div><div>Último: <b>${u ? esc(horaCorta(u.t)) : "—"}</b></div>
          <div>Estados hoy: <b>${historiasVivas(c).length}</b></div><div>Avisos: <b>${S.silenciados[ch.id] ? "Silenciado" : "Activados"}</b></div></div>`;
    } else {
      const y = yo(), mx = S.conectores.matrix;
      const con = mx && mx.ok ? "Matrix" : S.prefs.demo ? "Muestra (sin cuentas reales)" : "Sin conexión";
      d.innerHTML = `${avatarHtml(y, 42, { punto: false })}<div class="d-nom"><b>${esc(y.nombre)}</b><small>${esc(ESTADOS[y.estado] || "")}</small></div>
        <div class="d-datos"><div>Chats: <b>${chatsVis().length}</b></div><div>Sin leer: <b>${totalNoLeidos()}</b></div>
          <div>Redes: <b>${redesVisibles().map(r => icoRed(r)).join(" ")}</b></div><div>Conexión: <b>${esc(con)}</b></div>
          <div>Reels vistos hoy: <b>0</b></div><div>Versión: <b>Aló! ${esc(VERSION)}</b></div></div>`;
    }
  }

  /* ---------- softkeys de Windows Mobile (celular) ---------- */
  function pintarSoftkeys() {
    const s = $("#softkeys");
    if (!s) return;
    const enChat = !!$(".principal.en-chat");
    const izq = enChat ? ["atras", "Atrás"] : S.pestana === "estados" ? ["chats", "Chats"] : ["estados", "Estados"];
    const der = enChat ? ["perfil", "Perfil"] : ["menu", "Menú"];
    s.innerHTML = `<button class="sk izq" data-sk="${izq[0]}">${izq[1]}</button><button class="sk-orbe" data-sk="inicio" aria-label="Menú de Aló!">${LOGO}</button><button class="sk der" data-sk="${der[0]}" aria-haspopup="${der[0] === "menu" ? "menu" : "false"}">${der[1]}</button>`;
  }
  function clicSoftkey(e) {
    const b = e.target.closest("[data-sk]");
    if (!b) return;
    const k = b.dataset.sk;
    if (k === "atras") cerrarChatMovil();
    else if (k === "chats" || k === "estados") irA(k);
    else if (k === "perfil") { const ch = S.chats[S.actual]; if (ch) abrirPerfil(ch.contacto); }
    else if (k === "inicio") { e.stopPropagation(); menuInicio(); }
    else if (k === "menu") menu(b, [[glifo("g-perfil"), "Mi perfil", abrirMiPerfil], [glifo("g-mas"), "Nuevo estado", abrirNuevoEstado], [glifo("g-cuentas"), "Cuentas", abrirCuentas],
      [glifo("g-opciones"), "Opciones y Personalizar", abrirOpciones], [glifo("g-tema"), S.prefs.tema === "oscuro" ? "Modo claro" : "Modo oscuro", alternarTema], [glifo("g-ayuda"), "Ayuda", abrirAyuda], "-", [glifo("g-salir"), "Cerrar sesión", cerrarSesion]]);
  }

  /* ---------- estados ---------- */
  function idsEstados() {
    const con = Object.values(S.contactos).filter(c => visibleContacto(c) && historiasVivas(c).length);
    const ult = c => historiasVivas(c).slice(-1)[0].t;
    const nuevos = con.filter(c => !todoVisto(c)).sort((a, b) => ult(b) - ult(a));
    const vistos = con.filter(todoVisto).sort((a, b) => ult(b) - ult(a));
    return nuevos.concat(vistos).map(c => c.id);
  }
  function pintarEstados(caja) {
    const ids = idsEstados(), mias = misVivas(), y = yo();
    const fila = c => {
      const h = historiasVivas(c), visto = todoVisto(c);
      return `<button class="est-item" data-c="${esc(c.id)}">${avatarHtml(c, 42, { historia: true, vista: visto, punto: false })}<span class="est-txt"><b>${esc(c.nombre)}</b>
        <small>${h.length} ${h.length === 1 ? "estado" : "estados"} · ${esc(haceCuanto(h[h.length - 1].t))}</small></span>${icoRed(c.red)}</button>`;
    };
    const nuevos = ids.filter(id => !todoVisto(S.contactos[id])), vistos = ids.filter(id => todoVisto(S.contactos[id]));
    caja.innerHTML = `<div class="g-cab">Mi estado</div><button class="est-item" data-mi><span style="position:relative">${avatarHtml(y, 42, { historia: mias.length > 0, vista: true, punto: false })}<span class="mas">+</span></span>
        <span class="est-txt"><b>${esc(y.nombre)}</b><small>${mias.length ? mias.length + " publicado" + (mias.length > 1 ? "s" : "") + " · " + esc(haceCuanto(mias[mias.length - 1].t)) : "Toca para contar algo (dura 24 horas)"}</small></span></button>
      ${mias.length ? '<button class="btn" data-nuevo style="margin:4px 8px 2px">' + glifo("g-mas") + " Nuevo estado</button>" : ""}
      ${nuevos.length ? `<div class="g-cab">Recientes <small>(${nuevos.length})</small></div>` + nuevos.map(id => fila(S.contactos[id])).join("") : ""}
      ${vistos.length ? `<div class="g-cab">Vistos <small>(${vistos.length})</small></div>` + vistos.map(id => fila(S.contactos[id])).join("") : ""}
      ${ids.length ? "" : '<div class="vacio-lista">Nadie ha subido estados hoy.</div>'}
      <p class="nota" style="padding:10px 8px">Aquí llegan las historias de Instagram y los estados de WhatsApp de tus contactos, sin reels ni publicidad.</p>`;
  }

  /* ---------- chat ---------- */
  function abrirChat(chatId) {
    const ch = S.chats[chatId];
    if (!ch) return;
    const cuerpo = $(".principal .v-cuerpo");
    if (!esMovil() && cuerpo && cuerpo.clientWidth < 560) return abrirChatVentana(chatId);
    S.actual = chatId;
    marcarLeido(ch);
    const panel = $("#pChat");
    if (panel) montarChat(panel, chatId, false);
    const p = $(".principal");
    if (p) p.classList.add("en-chat");
    pintarLista();
    if (!esMovil()) { const t = panel && $("textarea", panel); if (t) t.focus(); }
  }
  function cerrarChatMovil() {
    const p = $(".principal");
    if (p) p.classList.remove("en-chat");
    S.actual = null;
    pintarLista();
  }
  function marcarLeido(ch) {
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
    p.innerHTML = `<div class="c-vacio"><img src="img/logo.svg" alt=""><h3>Elige una conversación</h3>
      <p>Todos tus chats en un solo lugar: Aló!, Instagram, WhatsApp, Telegram y correo. Sin reels, sin feed. Solo tu gente.</p>
      <div class="reels">Reels vistos hoy en Aló!: <b>0</b> <span class="emo">😎</span></div></div>`;
  }

  function plantillaChat(ch, c, enVentana) {
    const r = red(ch.red), conH = historiasVivas(c).length > 0, col = COLOR_ESTADO[c.estado] || "#999";
    return `<div class="c-cab"><div class="banda-lineas"></div>
        ${enVentana ? "" : `<button class="orbe-btn atras" data-a="atras" aria-label="Volver a la lista">${glifo("g-atras", "")}</button>`}
        <span class="c-av" title="${conH ? "Ver sus estados" : "Ver perfil"}">${avatarHtml(c, 52, { historia: conH, vista: todoVisto(c), titulo: false })}</span>
        <div class="c-quien"><div class="c-nom">${esc(c.nombre)}</div><button class="c-estado" data-a="estado">${previaHtml(c.mensaje || ESTADOS[c.estado] || "", S.prefs.atajos)}</button></div>
        <div class="c-der"><div class="c-online"><i class="punto" style="background:${col};color:${col}"></i><span>${c.grupo ? "Grupo" : esc(ESTADOS[c.estado] || "")}</span>${icoRed(ch.red)}</div>
          <div class="c-acc"><button class="orbe-btn" data-a="perfil" title="Ver perfil">${glifo("g-perfil", "")}</button><button class="orbe-btn" data-a="zumbido" title="Enviar un zumbido">${glifo("g-zumbido", "")}</button>${enVentana ? "" : `<button class="orbe-btn solo-pc" data-a="ventana" title="Abrir en ventana aparte">${glifo("g-ventana", "")}</button>`}</div></div>
      </div>
      <div class="c-msjs${S.prefs.globos ? " globos" : ""}" aria-live="polite"></div>
      <div class="escribiendo"></div>
      <div class="c-barra"><button class="orbe-btn chico" data-a="emo" title="Emoticonos" aria-expanded="false">${glifo("g-emo", "")}</button><button class="orbe-btn chico" data-a="zumbido" title="Zumbido">${glifo("g-zumbido", "")}</button>
        <span class="por"><span>Se envía por</span> ${icoRed(ch.red)} <b>${esc(r.nombre)}</b></span></div>
      <form class="c-entrada"><textarea rows="1" placeholder="Escribe un mensaje…" aria-label="Mensaje para ${esc(c.nombre)}" maxlength="4000"></textarea><button class="orbe-enviar" type="submit" aria-label="Enviar" title="Enviar">${glifo("g-enviar", "")}</button></form>`;
  }

  function montarChat(cont, chatId, enVentana) {
    const ch = S.chats[chatId], c = S.contactos[ch.contacto];
    S.vistasChat.forEach(v => { if (v.cont === cont) S.vistasChat.delete(v); });
    cont.style.setProperty("--rc", red(ch.red).rc);
    cont.innerHTML = plantillaChat(ch, c, enVentana);
    const v = { chatId, cont, enVentana };
    S.vistasChat.add(v);
    const q = s => $(s, cont);
    const verAv = () => (historiasVivas(S.contactos[ch.contacto]).length ? abrirVisor([ch.contacto]) : abrirPerfil(ch.contacto));
    q(".c-av").addEventListener("click", verAv);
    q("[data-a=estado]").addEventListener("click", verAv);
    q("[data-a=perfil]").addEventListener("click", () => abrirPerfil(ch.contacto));
    $$("[data-a=zumbido]", cont).forEach(b => b.addEventListener("click", () => enviarZumbido(v)));
    if (q("[data-a=ventana]")) q("[data-a=ventana]").addEventListener("click", () => abrirChatVentana(chatId));
    if (q("[data-a=atras]")) q("[data-a=atras]").addEventListener("click", cerrarChatMovil);
    q("[data-a=emo]").addEventListener("click", e => { e.stopPropagation(); panelEmo(v); });
    const ta = q("textarea");
    ta.addEventListener("input", () => autoAlto(ta));
    ta.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !esMovil()) { e.preventDefault(); enviarTexto(v); } });
    q("form").addEventListener("submit", e => { e.preventDefault(); enviarTexto(v); });
    pintarMensajes(v);
    pintarEscribiendo(v);
    return v;
  }

  function vistasDe(chatId) {
    return Array.from(S.vistasChat).filter(v => {
      if (!v.cont.isConnected) { S.vistasChat.delete(v); return false; }
      return v.chatId === chatId;
    });
  }
  function autoAlto(ta) { ta.style.height = "46px"; ta.style.height = Math.min(ta.scrollHeight + 2, 140) + "px"; }

  function pintarMensajes(v) {
    const ch = S.chats[v.chatId], caja = $(".c-msjs", v.cont);
    if (!ch || !caja) return;
    const c = S.contactos[ch.contacto] || {}, at = S.prefs.atajos;
    let html = "", g = null, dia = null;
    const cerrar = () => { if (g) { html += g.html + "</div></div>"; g = null; } };
    ch.mensajes.forEach(m => {
      const d = new Date(m.t).toDateString();
      if (d !== dia) { cerrar(); dia = d; html += `<div class="c-dia">${esc(etiquetaDia(m.t))}</div>`; }
      if (m.tipo === "zumbido" || m.tipo === "sistema") {
        cerrar();
        const txt = m.tipo === "zumbido" ? (m.de === "yo" ? "Enviaste un zumbido." : esc(nombreAutor(m, c)) + " te envió un zumbido.") : esc(m.texto);
        html += `<div class="sistema ${m.tipo}">${m.tipo === "zumbido" ? glifo("g-zumbido") : ""}<span>${txt}</span><small>${esc(soloHora(m.t))}</small></div>`;
        return;
      }
      if (!g || g.de !== m.de || m.t - g.t > 5 * 60000) {
        cerrar();
        g = { de: m.de, t: m.t, html: `<div class="grupo ${m.de === "yo" ? "yo" : "el"}"><div class="g-quien"><b>${esc(nombreAutor(m, c))}</b> dice:</div><div class="g-msjs">` };
      }
      g.t = m.t;
      const cita = m.cita ? `<span class="cita-est">${m.de === "yo" ? "Respondiste a su estado" : "Respondió a tu estado"}: ${previaHtml(((m.cita.emoji || "") + " " + (m.cita.texto || "")).trim(), false)}</span>` : "";
      const estado = m.error ? " · ⚠ no se envió" : m.pendiente ? " · enviando…" : "";
      g.html += `<div class="burbuja${!m.cita && soloEmoji(m.texto, at) ? " solo-emo" : ""}${m.error ? " error" : ""}"><span class="txt">${cita}${textoAHtml(m.texto, at)}</span><span class="hora">${esc(soloHora(m.t))}${estado}</span></div>`;
    });
    cerrar();
    if (!ch.mensajes.length) html = `<div class="sistema">Aquí empieza tu conversación con ${esc(c.nombre)}.</div>`;
    caja.innerHTML = html;
    caja.style.scrollBehavior = "auto";
    caja.scrollTop = caja.scrollHeight;
    caja.style.scrollBehavior = "";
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
    if (av) av.innerHTML = avatarHtml(c, 52, { historia: historiasVivas(c).length > 0, vista: todoVisto(c), titulo: false });
    if (est) est.innerHTML = previaHtml(c.mensaje || ESTADOS[c.estado] || "", S.prefs.atajos);
  }

  function actualizar(chatId) {
    vistasDe(chatId).forEach(v => { pintarMensajes(v); pintarEscribiendo(v); });
    pintarLista();
    guardarDatos();
  }

  async function enviarTexto(v) {
    const ta = $("textarea", v.cont), crudo = ta.value.replace(/\s+$/, "");
    if (!crudo.trim()) return;
    // Los atajos (y) :) se convierten ANTES de enviar: así el otro lado ve 👍 aunque esté en WhatsApp.
    const texto = S.prefs.atajos ? aplicarAtajos(crudo) : crudo;
    ta.value = ""; autoAlto(ta);
    cerrarPanelEmo();
    await enviarMensaje(v.chatId, { texto });
  }

  async function enviarMensaje(chatId, extra) {
    const ch = S.chats[chatId];
    if (!ch) return;
    const m = Object.assign({ id: uid(), de: "yo", t: Date.now(), pendiente: ch.con !== "demo" }, extra);
    ch.mensajes.push(m);
    Sonido.tocar("enviar");
    actualizar(chatId);
    try {
      const r = await conectorDe(ch).enviar(ch, m);
      m.pendiente = false;
      if (r && r.event_id) m.id = r.event_id;
    } catch (e) {
      m.pendiente = false; m.error = true;
      toast({ titulo: "No se pudo enviar", texto: (e && e.message) || "Revisa tu conexión.", red: ch.red });
    }
    actualizar(chatId);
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
    Ventanas.temblar(v.enVentana ? "chat:" + v.chatId : "principal");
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
  function panelEmo(v) {
    const barra = $(".c-barra", v.cont), boton = $("[data-a=emo]", v.cont);
    if ($(".emo-panel", barra)) return cerrarPanelEmo();
    cerrarPanelEmo();
    const codigos = new Map(ATAJOS.map(([k, e]) => [e, k]).reverse());
    const p = nodo(`<div class="emo-panel" role="dialog" aria-label="Emoticonos">${PANEL_EMO.map(([t, l]) => `<h4>${esc(t)}</h4><div class="emo-grid">${l.split(" ").map(e => `<button type="button" data-e="${esc(e)}" title="${esc(codigos.get(e) ? "Atajo: " + codigos.get(e) : e)}"><span class="emo">${esc(e)}</span></button>`).join("")}</div>`).join("")}</div>`);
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
    document.body.appendChild(el);
    visor = { el, ids, k, i: 0, inicio: 0, hecho: 0, pausa: false, raf: 0, propias };
    visor.i = primerNoVisto();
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
    v.el.innerHTML = `<div class="h-card ${esc(h.fondo || "f2")}">
      <div class="h-barras">${lista.map((x, j) => `<i class="${j < v.i ? "lista" : ""}"><b></b></i>`).join("")}</div>
      <div class="h-cab">${avatarHtml(c, 34, { titulo: false, punto: false })}<div><b>${esc(c.nombre)}</b><br><small>${esc(haceCuanto(h.t))} · ${v.propias ? "Tu estado" : esc(red(c.red).nombre)}</small></div>
        ${v.propias ? '<button class="btn-ico" data-h="borrar" title="Borrar este estado"><span class="emo" style="font-size:18px">🗑️</span><span class="sr">Borrar</span></button>' : ""}<button class="btn-ico" data-h="cerrar" aria-label="Cerrar">${glifo("g-x", "")}</button></div>
      <div class="h-cuerpo">${h.emoji ? `<div class="h-emo"><span class="emo">${esc(h.emoji)}</span></div>` : ""}<div class="h-texto">${textoAHtml(h.texto || "", S.prefs.atajos)}</div></div>
      <button class="h-zona izq" data-h="ant" aria-label="Estado anterior"></button><button class="h-zona der" data-h="sig" aria-label="Estado siguiente"></button>
      ${v.propias ? "" : `<form class="h-resp"><input type="text" placeholder="Responder a ${esc(c.nombre)}…" aria-label="Responder al estado" maxlength="500"><button class="orbe-enviar" type="submit" aria-label="Enviar">${glifo("g-enviar", "")}</button></form>`}</div>`;
    v.el.querySelector(".h-card").addEventListener("click", e => {
      const b = e.target.closest("[data-h]");
      if (!b) return;
      e.stopPropagation();
      const a = b.dataset.h;
      if (a === "cerrar") cerrarVisor();
      else if (a === "sig") siguienteHistoria();
      else if (a === "ant") anteriorHistoria();
      else if (a === "borrar") { S.misHistorias = S.misHistorias.filter(x => x.id !== h.id); guardarDatos(); mostrarHistoria(); pintarLista(); }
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
        if (!t || !ch) return;
        enviarMensaje(ch.id, { texto: t, cita: { emoji: h.emoji || "", texto: h.texto || "" } });
        inp.value = ""; inp.placeholder = "Enviado ✓"; inp.blur();
      });
    }
    v.inicio = performance.now(); v.hecho = 0; v.pausa = false;
    cancelAnimationFrame(v.raf);
    v.raf = requestAnimationFrame(avanzarVisor);
    pintarLista();
  }
  function pausar(on) {
    const v = visor;
    if (!v) return;
    if (on && !v.pausa) { v.hecho += performance.now() - v.inicio; v.pausa = true; }
    else if (!on && v.pausa && document.activeElement !== $(".h-resp input", v.el)) { v.inicio = performance.now(); v.pausa = false; }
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

  function abrirNuevoEstado() {
    const FONDOS_H = ["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8"], EMOS = ["✨", "🔥", "😎", "🎵", "☕", "📚", "⚽", "🌅", "🍕", "💚", "🥳", "🫠"];
    const sel = { fondo: "f2", emoji: "✨" };
    Ventanas.abrir({
      id: "nuevo-estado", titulo: "Nuevo estado", icono: glifo("g-estados", ""), ancho: 460, alto: 600,
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll">
          <div style="display:flex;gap:14px;align-items:flex-start">
            <div class="mini-h ${sel.fondo}" id="neVista" style="width:110px;flex:none"><span class="emo">${sel.emoji}</span><span>…</span></div>
            <label class="campo" style="flex:1">¿Qué quieres contar?<textarea id="neTexto" rows="4" maxlength="140" placeholder="Hoy…"></textarea><small class="nota">Dura 24 horas.</small></label></div>
          <h2 class="sec">Dibujo</h2><div class="emo-elegir" id="neEmo">${EMOS.map(e => `<button type="button" data-e="${e}" aria-pressed="${e === sel.emoji}"><span class="emo">${e}</span></button>`).join("")}</div>
          <h2 class="sec">Fondo</h2><div class="fondos-elegir" id="neFondo">${FONDOS_H.map(f => `<button type="button" class="${f}" data-f="${f}" aria-pressed="${f === sel.fondo}" aria-label="Fondo ${f.slice(1)}"></button>`).join("")}</div>
          <p class="nota">Por ahora tu estado vive en Aló! (en este equipo). Publicarlo en Instagram o WhatsApp llegará con las conexiones reales.</p>
          <button class="btn-aero" id="nePublicar" type="button">Publicar estado</button></div>`;
        const vista = $("#neVista", cuerpo), txt = $("#neTexto", cuerpo);
        const refrescar = () => { vista.className = "mini-h " + sel.fondo; vista.innerHTML = `<span class="emo">${esc(sel.emoji)}</span><span>${previaHtml(txt.value || "…")}</span>`; };
        txt.addEventListener("input", refrescar);
        $("#neEmo", cuerpo).addEventListener("click", e => { const b = e.target.closest("[data-e]"); if (!b) return; sel.emoji = b.dataset.e; $$("#neEmo button", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); refrescar(); });
        $("#neFondo", cuerpo).addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; sel.fondo = b.dataset.f; $$("#neFondo button", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); refrescar(); });
        $("#nePublicar", cuerpo).addEventListener("click", () => {
          const t = txt.value.trim();
          if (!t) { txt.focus(); return; }
          S.misHistorias.push({ id: uid(), t: Date.now(), fondo: sel.fondo, emoji: sel.emoji, texto: t });
          guardarDatos();
          Ventanas.cerrar("nuevo-estado");
          irA("estados");
          toast({ titulo: "Aló!", texto: "Publicaste tu estado " + sel.emoji, contacto: yo() });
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
        cuerpo.innerHTML = `<div class="pf-cab banda"><div class="banda-lineas"></div><div class="banda-brillo"></div>${avatarHtml(c, 96, { historia: hist.length > 0, vista: todoVisto(c) })}
            <div><div class="pf-nom">${esc(c.nombre)}</div><div class="pf-msj">${previaHtml(c.mensaje || "", S.prefs.atajos)}</div><div class="pf-msj">${esc(c.grupo ? "Grupo" : ESTADOS[c.estado] || "")}</div></div></div>
          <div class="v-scroll">
            <h2 class="sec">Está en</h2><div class="pf-redes">${misma.map(x => `<div class="pf-red">${icoRed(x.red)}<div><b>${esc(red(x.red).nombre)}</b><small>${esc(x.usuario || x.nombre)}</small></div><button class="btn" data-chat="${esc((chatDe(x.id) || {}).id || "")}">Abrir chat</button></div>`).join("")}</div>
            ${misma.length > 1 ? '<p class="nota">Aló! junta a la misma persona aunque te hable por distintas apps.</p>' : ""}
            <h2 class="sec">Estados de hoy</h2>${hist.length ? `<div class="pf-hist">${hist.map(({ h, x }) => `<button class="mini-h ${esc(h.fondo || "f2")}" data-ver="${esc(x.id)}"><span class="emo">${esc(h.emoji || "")}</span><span>${previaHtml(h.texto || "")}</span></button>`).join("")}</div>` : '<p class="nota">No ha subido estados hoy.</p>'}
            <h2 class="sec">Avisos</h2><label class="opcion"><input type="checkbox" id="pfMute"${S.silenciados[(chatDe(cid) || {}).id] ? " checked" : ""}><span>Silenciar este chat<small>No suena ni aparece el globito cuando escribe.</small></span></label>
          </div>`;
        cuerpo.addEventListener("click", e => {
          const b = e.target.closest("[data-chat]");
          if (b && b.dataset.chat) { Ventanas.cerrar("perfil:" + cid); Ventanas.restaurar("principal"); abrirChat(b.dataset.chat); }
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

  function abrirMiPerfil() {
    const EMOS = ["😎", "🦆", "⚽", "🎸", "🌻", "🐱", "🐶", "🦊", "🐧", "🎧", "🌈", "🚀", "🍕", "👾", "🌙", "🔥"];
    Ventanas.abrir({
      id: "yo", titulo: "Mi perfil", icono: glifo("g-perfil", ""), ancho: 470, alto: 640,
      contenido: cuerpo => {
        const y = yo();
        cuerpo.style.setProperty("--rc", "var(--ac)");
        cuerpo.innerHTML = `<div class="pf-cab banda"><div class="banda-lineas"></div><div class="banda-brillo"></div><span id="miAv">${avatarHtml(y, 96)}</span>
            <div><div class="pf-nom" id="miNom">${esc(y.nombre)}</div><div class="pf-msj">Así te ven tus contactos de Aló!</div></div></div>
          <div class="v-scroll" style="display:grid;gap:12px">
            <label class="campo">Mi estado<select id="miEstado">${Object.entries(ESTADOS).map(([k, t]) => `<option value="${k}"${y.estado === k ? " selected" : ""}>${k === "desconectado" ? "Aparecer sin conexión" : t}</option>`).join("")}</select></label>
            <label class="campo">Nombre para mostrar<input type="text" id="miNombre" maxlength="40" value="${esc(y.nombre)}"></label>
            <label class="campo">Mensaje personal<input type="text" id="miMensaje" maxlength="120" placeholder="Escribe un mensaje personal" value="${esc(y.mensaje || "")}"></label>
            <div><h2 class="sec">Imagen para mostrar</h2><div class="emo-elegir" id="miEmo">${EMOS.map(e => `<button type="button" data-e="${e}" aria-pressed="${e === y.emoji}"><span class="emo">${e}</span></button>`).join("")}</div></div>
            <div><h2 class="sec">Fondo de la imagen</h2><div class="fondos-elegir" id="miFondo">${["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8"].map(f => `<button type="button" class="${f}" data-f="${f}" aria-pressed="${f === y.fondo}" aria-label="Fondo ${f.slice(1)}"></button>`).join("")}</div></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" id="miEstados">${glifo("g-estados")} Mis estados</button><button class="btn peligro" type="button" id="miSalir">${glifo("g-salir")} Cerrar sesión</button></div>
          </div>`;
        const refrescar = () => { guardarCuenta(); $("#miAv", cuerpo).innerHTML = avatarHtml(yo(), 96); $("#miNom", cuerpo).textContent = yo().nombre; pintarYo(); pintarLista(); };
        $("#miEstado", cuerpo).addEventListener("change", e => { S.cuenta.estado = e.target.value; refrescar(); });
        $("#miNombre", cuerpo).addEventListener("input", e => { if (e.target.value.trim()) { S.cuenta.nombre = e.target.value.trim(); refrescar(); } });
        $("#miMensaje", cuerpo).addEventListener("input", e => { S.cuenta.mensaje = e.target.value; refrescar(); });
        $("#miEmo", cuerpo).addEventListener("click", e => { const b = e.target.closest("[data-e]"); if (!b) return; S.cuenta.emoji = b.dataset.e; $$("#miEmo button", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); refrescar(); });
        $("#miFondo", cuerpo).addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; S.cuenta.fondo = b.dataset.f; $$("#miFondo button", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); refrescar(); });
        $("#miEstados", cuerpo).addEventListener("click", () => { Ventanas.cerrar("yo"); irA("estados"); });
        $("#miSalir", cuerpo).addEventListener("click", cerrarSesion);
      }
    });
  }

  /* ================= CUENTAS ================= */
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
  function pintarCuentas() {
    const caja = $("#ctaCuerpo");
    if (!caja) return;
    const mx = S.conectores.matrix, ses = Matrix.sesion();
    caja.innerHTML = `<h2 class="sec">Tus apps</h2>
      ${["alo", "ig", "wa", "tg", "mail"].map(r => `<div class="cta">${icoRed(r)}<b>${esc(red(r).nombre)}</b>
        <small>${esc(COMO[r])}</small>
        <div class="acc"><label class="estado-con"><input type="checkbox" data-demo="${r}"${S.prefs.redesDemo[r] !== false ? " checked" : ""}> Muestra</label></div></div>`).join("")}
      <h2 class="sec">Conexión real · puente Matrix</h2>
      <p class="nota">Aló! habla Matrix, un protocolo abierto. En un servidor tuyo se instalan los puentes de WhatsApp, Instagram y Telegram, y cada chat llega aquí con su icono. Sin servidor propio puedes usar cualquier cuenta Matrix para chatear por la red de Aló!.</p>
      <div class="aviso" style="margin:8px 0">${mx ? (mx.ok ? "🟢 " : "🟠 ") + esc(mx.texto) : "Sin conexión real todavía."}</div>
      ${ses ? `<button class="btn peligro" id="mxSalir" type="button">${glifo("g-salir")} Desconectar</button>` :
        `<form class="form-matrix" id="mxForm"><label class="campo">Servidor<input type="url" id="mxServidor" placeholder="https://matrix.tu-servidor.cl" required></label>
          <label class="campo">Usuario<input type="text" id="mxUsuario" placeholder="@tu_usuario:tu-servidor.cl" autocomplete="username" required></label>
          <label class="campo">Contraseña<input type="password" id="mxClave" autocomplete="current-password" required></label>
          <div><button class="btn-aero" type="submit">${glifo("g-cuentas")} Conectar</button></div>
          <p class="nota">La contraseña va directo a tu servidor y no se guarda; Aló! guarda solo el token de la sesión en este equipo.</p></form>`}
      <h2 class="sec">Muestra</h2>
      <label class="opcion"><input type="checkbox" id="ctaDemo"${S.prefs.demo ? " checked" : ""}><span>Mostrar chats de muestra<small>Contactos inventados para probar la app.</small></span></label>`;
    $$("[data-demo]", caja).forEach(i => i.addEventListener("change", () => { S.prefs.redesDemo[i.dataset.demo] = i.checked; guardarPrefs(); pintarLista(); }));
    $("#ctaDemo", caja).addEventListener("change", e => { S.prefs.demo = e.target.checked; guardarPrefs(); if (S.prefs.demo) Demo.arrancar(S.prefs); else Demo.detener(); pintarLista(); });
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

  /* ================= OPCIONES Y PERSONALIZAR ================= */
  function abrirOpciones() {
    Ventanas.abrir({
      id: "opciones", titulo: "Opciones · Personalizar", icono: glifo("g-opciones", ""), ancho: 540, alto: 680,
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
      <label class="opcion"><input type="radio" name="tema" value="oscuro"${p.tema === "oscuro" ? " checked" : ""}><span>Dark Aero<small>Vidrio negro, cintas de luz y profundidad.</small></span></label>
      <label class="opcion"><input type="radio" name="tema" value="claro"${p.tema === "claro" ? " checked" : ""}><span>Aero claro<small>Vidrio brillante sobre el cielo Frutiger.</small></span></label>
      <h2 class="sec">Color de ventana</h2>
      <div class="tintes">${TINTES.map(([k, n, m]) => `<button type="button" class="tinte" data-tinte="${k}" aria-pressed="${p.tinte === k}" title="${esc(n)}" aria-label="${esc(n)}" style="--m:${m}"></button>`).join("")}</div>
      <div class="rango" style="margin-top:10px">Intensidad del color <input type="range" id="opIntensidad" min="0" max="100" value="${p.intensidad}"></div>
      ${op("opVidrio", p.transparencia, "Habilitar transparencia", "El vidrio esmerilado deja ver el fondo detrás de las ventanas.")}
      <h2 class="sec">Fondo de escritorio</h2>
      <div class="fondos">${FONDOS.map(([k, n]) => `<button type="button" class="fondo-m" data-fondo="${k}" aria-pressed="${fondoReal() === k}"><i class="m-${k}"></i>${esc(n)}</button>`).join("")}</div>
      ${op("opLiviano", p.liviano, "Modo liviano", "Fondo quieto y sin vidrio esmerilado. Para celulares o computadores lentos.")}
      <h2 class="sec">Mensajes</h2>
      ${op("opGlobos", p.globos, "Mensajes en globos", "Apagado: transcripción ordenada, con el nombre, una línea de color y la hora a la derecha.")}
      ${op("opAtajos", p.atajos, "Convertir atajos en emoticonos", "(y) → 👍, :) → 🙂, (l) → ❤️ … la lista está en Ayuda.")}
      ${op("opSonido", p.sonido, "Sonidos", "Campanita al llegar un mensaje y el zumbido.")}
      <h2 class="sec">Muestra</h2>
      ${op("opDemo", p.demo, "Chats de muestra", "Contactos inventados para probar la app.")}
      ${op("opVivo", p.demoVivo, "Mensajes de muestra en vivo", "De vez en cuando te escribe alguien de la muestra.")}
      <button class="btn" id="opReiniciar" type="button" style="margin-top:8px">Restablecer la muestra</button>
      <h2 class="sec">Tu cuenta</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="opSalir" type="button">${glifo("g-salir")} Cerrar sesión</button><button class="btn peligro" id="opBorrar" type="button">Borrar todo de este equipo</button></div>
      <p class="nota" style="margin-top:14px">Aló! ${VERSION} · prototipo · todo se guarda solo en este navegador.</p>`;
    cuerpo.scrollTop = top;
    $$("input[name=tema]", cuerpo).forEach(r => r.addEventListener("change", () => { S.prefs.tema = r.value; guardarPrefs(); aplicarTema(); pintarOpciones(); }));
    $$("[data-tinte]", cuerpo).forEach(b => b.addEventListener("click", () => { S.prefs.tinte = b.dataset.tinte; guardarPrefs(); aplicarTema(); $$("[data-tinte]", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); }));
    $$("[data-fondo]", cuerpo).forEach(b => b.addEventListener("click", () => { S.prefs.fondo = b.dataset.fondo; guardarPrefs(); aplicarTema(); $$("[data-fondo]", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); }));
    $("#opIntensidad", cuerpo).addEventListener("input", e => { S.prefs.intensidad = +e.target.value; aplicarTema(); });
    $("#opIntensidad", cuerpo).addEventListener("change", guardarPrefs);
    const enlazar = (id, clave, despues) => $("#" + id, cuerpo).addEventListener("change", e => { S.prefs[clave] = e.target.checked; guardarPrefs(); if (despues) despues(); });
    enlazar("opVidrio", "transparencia", aplicarTema);
    enlazar("opLiviano", "liviano", aplicarTema);
    enlazar("opGlobos", "globos", () => ponerGlobos(S.prefs.globos));
    enlazar("opAtajos", "atajos", () => { S.vistasChat.forEach(pintarMensajes); pintarLista(); });
    enlazar("opSonido", "sonido", () => { Sonido.activo = S.prefs.sonido; });
    enlazar("opDemo", "demo", () => { if (S.prefs.demo) Demo.arrancar(S.prefs); else Demo.detener(); pintarLista(); });
    enlazar("opVivo", "demoVivo", () => { if (S.prefs.demo) Demo.arrancar(S.prefs); });
    $("#opReiniciar", cuerpo).addEventListener("click", () => {
      Object.keys(S.chats).forEach(k => { if (S.chats[k].con === "demo") delete S.chats[k]; });
      Object.keys(S.contactos).forEach(k => { if (S.contactos[k].con === "demo") delete S.contactos[k]; });
      const d = Demo.sembrar(); Object.assign(S.contactos, d.contactos); Object.assign(S.chats, d.chats);
      S.vistas = {}; S.actual = null; guardarDatos(); pintarVacio(); pintarLista();
    });
    $("#opSalir", cuerpo).addEventListener("click", cerrarSesion);
    const borrar = $("#opBorrar", cuerpo);
    borrar.addEventListener("click", () => {
      if (borrar.dataset.seguro) { Matrix.salir(); Almacen.borrarTodo(); location.reload(); return; }
      borrar.dataset.seguro = "1"; borrar.textContent = "¿Seguro? Toca otra vez para borrar";
    });
  }

  /* ================= AYUDA ================= */
  function abrirAyuda() {
    Ventanas.abrir({
      id: "ayuda", titulo: "Ayuda de Aló!", icono: glifo("g-ayuda", ""), ancho: 580, alto: 660,
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll">
          <h2 class="sec">¿Qué es Aló!?</h2>
          <p class="nota">Un solo lugar para los mensajes que te manda la gente por Instagram, WhatsApp, Telegram, correo y la red propia de Aló!. Sin reels, sin feed, sin publicidad. Cada chat lleva el icono de la app por la que llegó, y al responder se envía por esa misma app.</p>
          <h2 class="sec">Lo básico</h2>
          <p class="nota">• A la izquierda está el <b>panel de navegación</b>: todos tus chats, cada red y tus estados. Las flechas azules de arriba van atrás y adelante, como en el Explorador.<br>
          • Toca un chat para abrirlo. Con doble clic se abre en una ventana aparte, como el Messenger de antes.<br>
          • Toca la foto de alguien para ver sus estados (el anillo brillante significa que hay estados nuevos).<br>
          • El botón ${glifo("g-zumbido")} manda un <b>zumbido</b>: la ventana del otro tiembla.<br>
          • En <b>Ver</b> eliges entre transcripción ordenada y globos, y qué paneles mostrar.</p>
          <h2 class="sec">Las ventanas</h2>
          <p class="nota">• Arrástralas desde la barra de título. Si la llevas al <b>borde de arriba</b> se maximiza, y si la llevas a un <b>lado</b> ocupa media pantalla (Aero Snap).<br>
          • <b>Sacude</b> una ventana y las demás se minimizan; sacúdela de nuevo y vuelven (Aero Shake).<br>
          • El rectángulo de la esquina derecha de la barra muestra el escritorio. En <b>Personalizar</b> cambias el color del vidrio, su intensidad y el fondo.</p>
          <h2 class="sec">Teclado</h2>
          <p class="nota"><kbd>Enter</kbd> envía · <kbd>Shift</kbd>+<kbd>Enter</kbd> salto de línea · <kbd>Ctrl</kbd>+<kbd>K</kbd> buscar · <kbd>Esc</kbd> cierra lo último · <kbd>Alt</kbd>+<kbd>←</kbd> <kbd>→</kbd> atrás y adelante · <kbd>←</kbd> <kbd>→</kbd> en los estados</p>
          <h2 class="sec">Atajos de emoticonos</h2>
          <div class="cols-atajos">${ATAJOS.filter((a, i, l) => l.findIndex(b => b[1] === a[1]) === i).map(([k, e]) => `<table class="tabla-atajos"><tr><td>${esc(k)}</td><td><span class="emo">${esc(e)}</span></td></tr></table>`).join("")}</div>
          <h2 class="sec">Privacidad</h2>
          <p class="nota">Tu cuenta, tus estados y los chats de muestra se guardan solo en este navegador. Si conectas un servidor Matrix, los mensajes viven en ese servidor (el tuyo), no en Aló!.</p>
          <h2 class="sec">En qué va esto</h2>
          <p class="nota">Prototipo ${VERSION}. Funciona: diseño, ventanas, estados, zumbido, emoticonos, avisos, y la conexión real a un servidor Matrix (con sus puentes). Falta: salas cifradas, fotos y audios dentro del chat, correo, y la app instalable para el celular.</p></div>`;
      }
    });
  }

  /* ================= GLOBOS DE AVISO ================= */
  function toast(o) {
    const caja = $("#toasts");
    while (caja.children.length >= 3) caja.firstElementChild.remove();
    const t = nodo(`<div class="toast" role="status"><div class="cap"><span class="cap-ico">${LOGO}</span><span class="cap-titulo">${esc(o.titulo || "Aló!")}</span><span class="cap-btns"><button class="cb cerrar" aria-label="Cerrar aviso">${G_X}</button></span></div>
      <div class="t-cuerpo">${o.contacto ? avatarHtml(o.contacto, 38, { titulo: false }) : ""}<div class="t-txt">${o.quien ? `<b>${esc(o.quien)} dice:</b>` : ""}<span>${previaHtml(o.texto || "", S.prefs.atajos)}</span></div>${o.red ? icoRed(o.red) : ""}</div></div>`);
    const fuera = () => { if (!t.isConnected) return; t.classList.add("saliendo"); setTimeout(() => t.remove(), 300); };
    $(".cb", t).addEventListener("click", e => { e.stopPropagation(); fuera(); });
    t.addEventListener("click", () => { fuera(); if (o.alClick) o.alClick(); });
    caja.appendChild(t);
    setTimeout(fuera, o.dura || 6500);
  }

  function avisar(ch, m) {
    if (S.silenciados[ch.id] || !visibleChat(ch)) return;
    const c = S.contactos[ch.contacto] || {};
    if (m.tipo !== "zumbido") Sonido.tocar("mensaje");
    toast({
      titulo: ch.red === "alo" ? "Aló!" : "Aló! · " + red(ch.red).nombre, contacto: c, red: ch.red,
      quien: c.grupo ? nombreAutor(m, c) + " en " + c.nombre : c.nombre,
      texto: m.tipo === "zumbido" ? "🔔 ¡Te envió un zumbido!" : m.texto,
      alClick: () => { Ventanas.restaurar("principal"); S.pestana = "chats"; abrirChat(ch.id); }
    });
    const b = $('.t-btn[data-v="principal"]');
    if (b) { b.classList.remove("aviso-t"); void b.offsetWidth; b.classList.add("aviso-t"); }
  }

  /* ================= SUPERBAR Y MENÚ INICIO ================= */
  function botonTarea(v, n) {
    const id = v.id;
    let icono, hc = "var(--ac)";
    if (id === "principal") { icono = LOGO; hc = REDES.alo.rc; }
    else if (id.startsWith("chat:")) {
      const ch = S.chats[id.slice(5)], c = ch && S.contactos[ch.contacto];
      icono = c ? avatarHtml(c, 26, { punto: false, titulo: false }) : `<svg aria-hidden="true"><use href="#${red(ch && ch.red).ico}"/></svg>`;
      hc = red(ch && ch.red).rc;
    } else icono = glifo({ yo: "g-perfil", opciones: "g-opciones", ayuda: "g-ayuda", cuentas: "g-cuentas", "nuevo-estado": "g-estados" }[id] || (id.startsWith("perfil:") ? "g-perfil" : "g-chats"), "");
    const activo = !v.min && v.el.classList.contains("foco");
    return `<button class="t-btn${activo ? " activo" : ""}${v.min ? " min" : ""}" data-v="${esc(id)}" data-titulo="${esc(v.o.titulo)}" aria-label="${esc(v.o.titulo)}" style="--hc:${hc}">${icono}${id === "principal" && n ? `<span class="perla">${conteo(n)}</span>` : ""}</button>`;
  }
  function pintarTareas() {
    const T = $("#tareas");
    if (!T || T.hidden) return;
    const redes = redesVisibles();
    T.innerHTML = `<button class="orbe" id="orbe" aria-label="Menú de Aló!" aria-expanded="${!!$(".inicio")}" title="Inicio">${LOGO}</button>
      <div class="t-botones">${Ventanas.lista().map(v => botonTarea(v, totalNoLeidos())).join("")}</div>
      <div class="bandeja">${redes.map(r => icoRed(r)).join("")}<span class="reloj" id="reloj"></span></div><button class="ver-escritorio" id="verEscritorio" title="Mostrar escritorio" aria-label="Mostrar escritorio"></button>`;
    $("#orbe").addEventListener("click", e => { e.stopPropagation(); menuInicio(); });
    $("#verEscritorio").addEventListener("click", () => Ventanas.escritorio());
    const tb = $(".t-botones", T);
    tb.addEventListener("click", e => {
      const b = e.target.closest("[data-v]");
      if (!b) return;
      const v = Ventanas.lista().find(x => x.id === b.dataset.v);
      if (!v) return;
      if (v.min) Ventanas.restaurar(v.id);
      else if (v.el.classList.contains("foco")) Ventanas.minimizar(v.id);
      else Ventanas.enfocar(v.id);
    });
    /* el brillo de color sigue al mouse, como en la superbar de Windows 7 */
    tb.addEventListener("pointermove", e => { const b = e.target.closest(".t-btn"); if (b) b.style.setProperty("--hx", (e.clientX - b.getBoundingClientRect().left) + "px"); });
    tic();
  }
  function tic() {
    const d = new Date(), hora = esc(d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));
    const r = $("#reloj");
    if (r) r.innerHTML = hora + "<br>" + esc(d.toLocaleDateString("es-CL"));
    const c = $("#capReloj");
    if (c) c.innerHTML = redesVisibles().slice(0, 4).map(x => icoRed(x)).join("") + "<span>" + hora + "</span>";
  }
  function menuInicio() {
    if ($(".inicio")) return cerrarInicio();
    cerrarMenus();
    const y = yo();
    const prog = (m, g, t) => `<button class="prog" data-m="${m}" role="menuitem"><span class="orbe-btn">${glifo(g, "")}</span><span>${t}</span></button>`;
    const m = nodo(`<div class="inicio" role="menu" aria-label="Inicio"><div class="inicio-izq">
        ${prog("chats", "g-chats", "Chats")}${prog("estados", "g-estados", "Estados")}${prog("nuevo", "g-mas", "Nuevo estado")}<hr>
        ${prog("cuentas", "g-cuentas", "Cuentas conectadas")}${prog("opciones", "g-opciones", "Personalizar")}${prog("ayuda", "g-ayuda", "Ayuda y atajos")}
        <div class="inicio-busca"><input type="search" id="inicioBuscar" placeholder="Buscar chats y contactos" aria-label="Buscar chats y contactos"></div></div>
      <div class="inicio-der">${avatarHtml(y, 48, { punto: false })}<button class="yo-nom" data-m="yo" role="menuitem">${esc(y.nombre)}</button>
        <button data-m="estados" role="menuitem">Mis estados</button><button data-m="cuentas" role="menuitem">Cuentas</button><button data-m="opciones" role="menuitem">Personalizar</button>
        <hr><button data-m="tema" role="menuitem">${S.prefs.tema === "oscuro" ? "Modo claro" : "Modo oscuro"}</button><button data-m="liviano" role="menuitem">${S.prefs.liviano ? "Modo completo" : "Modo liviano"}</button>
        <button class="apagar" data-m="salir" role="menuitem">Cerrar sesión ${glifo("g-salir", "")}</button></div></div>`);
    document.body.appendChild(m);
    const o = $("#orbe"); if (o) o.setAttribute("aria-expanded", "true");
    const b = $("#inicioBuscar", m);
    if (!esMovil()) b.focus();
    b.addEventListener("keydown", e => {
      if (e.key !== "Enter") return;
      cerrarInicio(); Ventanas.restaurar("principal");
      const i = $("#buscar"); if (i) { i.value = b.value; S.busqueda = b.value; } irA("chats");
    });
    m.addEventListener("click", e => {
      const x = e.target.closest("[data-m]");
      if (!x) return;
      cerrarInicio();
      const a = x.dataset.m;
      if (a === "chats" || a === "estados") { Ventanas.restaurar("principal"); irA(a); }
      else if (a === "nuevo") abrirNuevoEstado();
      else if (a === "cuentas") abrirCuentas();
      else if (a === "opciones") abrirOpciones();
      else if (a === "ayuda") abrirAyuda();
      else if (a === "yo") abrirMiPerfil();
      else if (a === "tema") alternarTema();
      else if (a === "liviano") { S.prefs.liviano = !S.prefs.liviano; guardarPrefs(); aplicarTema(); refrescarOpciones(); }
      else if (a === "salir") cerrarSesion();
    });
  }
  function cerrarInicio() { $$(".inicio").forEach(m => m.remove()); const o = $("#orbe"); if (o) o.setAttribute("aria-expanded", "false"); }

  /* ================= API PARA LOS CONECTORES ================= */
  const repintar = (() => { let f = 0; return () => { if (!f) f = requestAnimationFrame(() => { f = 0; pintarLista(); S.vistasChat.forEach(pintarCabecera); }); }; })();
  function recibir(chatId, msg, opc = {}) {
    const ch = S.chats[chatId];
    if (!ch || ch.mensajes.some(m => m.id === msg.id)) return;
    const i = ch.mensajes.findIndex(m => m.t > msg.t);
    if (i < 0) ch.mensajes.push(msg); else ch.mensajes.splice(i, 0, msg);
    if (msg.de !== "yo") delete S.escribiendo[chatId];
    if (msg.de !== "yo" && !opc.silencioso) {
      if (estaViendo(chatId)) marcarLeido(ch);
      else { ch.noLeidos = (ch.noLeidos || 0) + 1; avisar(ch, msg); }
    }
    actualizar(chatId);
  }
  function estaViendo(chatId) {
    if (document.visibilityState !== "visible") return false;
    return vistasDe(chatId).some(v => {
      const w = v.cont.closest(".ventana");
      if (!w || w.hidden) return false;
      return v.enVentana || !esMovil() || w.classList.contains("en-chat");
    });
  }
  function escribiendo(chatId, on, nombre) {
    const ch = S.chats[chatId];
    if (!ch) return;
    if (on) S.escribiendo[chatId] = nombre || (S.contactos[ch.contacto] || {}).nombre || "Alguien";
    else delete S.escribiendo[chatId];
    vistasDe(chatId).forEach(pintarEscribiendo);
    pintarLista();
  }
  function zumbidoRecibido(chatId, contactoId) {
    const ch = S.chats[chatId];
    if (!ch) return;
    if (ch.con === "demo") recibir(chatId, { id: uid(), t: Date.now(), de: contactoId || ch.contacto, tipo: "zumbido", texto: "" });
    if (S.silenciados[chatId]) return;
    Sonido.tocar("zumbido");
    Ventanas.temblar(Ventanas.existe("chat:" + chatId) ? "chat:" + chatId : "principal");
  }
  function upsertContacto(c) { S.contactos[c.id] = Object.assign(S.contactos[c.id] || {}, c); repintar(); }
  function upsertChat(ch) {
    if (!S.chats[ch.id]) S.chats[ch.id] = Object.assign({ mensajes: [], noLeidos: 0 }, ch);
    else Object.assign(S.chats[ch.id], { red: ch.red, contacto: ch.contacto, con: ch.con });
    repintar();
  }
  function noLeidos(chatId, n) { if (S.chats[chatId]) { S.chats[chatId].noLeidos = n; repintar(); } }
  function quitarChat(chatId) {
    delete S.chats[chatId];
    if (S.actual === chatId) { S.actual = null; pintarVacio(); }
    Ventanas.cerrar("chat:" + chatId);
    repintar();
  }
  function quitarConector(id) {
    Object.keys(S.chats).forEach(k => { if (S.chats[k].con === id) quitarChat(k); });
    Object.keys(S.contactos).forEach(k => { if (S.contactos[k].con === id) delete S.contactos[k]; });
    repintar();
  }
  function conector(id, estado) { S.conectores[id] = estado; pintarCuentas(); pintarCinta(); pintarDetalles(); pintarTareas(); }
  function confirmarEnvio(chatId, txn, eventId) {
    const ch = S.chats[chatId], m = ch && ch.mensajes.find(x => x.id === txn);
    if (m) { m.id = eventId; m.pendiente = false; actualizar(chatId); }
  }

  /* ================= ARRANQUE ================= */
  function teclado(e) {
    if (e.key === "Escape") {
      if ($(".menu")) return cerrarMenus();
      if (visor) return cerrarVisor();
      if ($(".emo-panel")) return cerrarPanelEmo();
      if ($(".inicio")) return cerrarInicio();
      const p = $(".principal");
      if (esMovil() && p && p.classList.contains("en-chat") && !Ventanas.lista().some(v => v.id !== "principal")) return cerrarChatMovil();
      const ult = Ventanas.lista().filter(v => v.id !== "principal" && !v.min).sort((a, b) => (+b.el.style.zIndex) - (+a.el.style.zIndex))[0];
      if (ult) Ventanas.cerrar(ult.id);
      return;
    }
    if (visor && document.activeElement && document.activeElement.tagName !== "INPUT") {
      if (e.key === "ArrowRight") siguienteHistoria();
      if (e.key === "ArrowLeft") anteriorHistoria();
      return;
    }
    if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight") && $("#direccion")) { e.preventDefault(); navegar(e.key === "ArrowLeft" ? -1 : 1); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && $("#buscar")) {
      e.preventDefault(); Ventanas.restaurar("principal"); if (S.pestana !== "chats") irA("chats"); $("#buscar").focus();
    }
  }

  function iniciar() {
    aplicarTema();
    Sonido.activo = S.prefs.sonido;
    Fondo.montar();
    probarFuenteEmoji();
    cargarDatos();
    Ventanas.alCambiar(pintarTareas);
    document.addEventListener("keydown", teclado);
    document.addEventListener("click", e => {
      if (!e.target.closest(".emo-panel,[data-a=emo]")) cerrarPanelEmo();
      if (!e.target.closest(".menu,[aria-haspopup=menu]")) cerrarMenus();
      if (!e.target.closest(".inicio,#orbe,[data-sk=inicio]") && $(".inicio")) cerrarInicio();
    });
    document.addEventListener("pointerdown", () => Sonido.despertar(), { passive: true });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.actual && S.chats[S.actual] && estaViendo(S.actual)) { marcarLeido(S.chats[S.actual]); pintarLista(); } });
    window.addEventListener("resize", () => {
      const T = $("#tareas"), dentro = !$("#escritorio").hidden;
      if (!T || !dentro) return;
      T.hidden = esMovil();
      document.documentElement.style.setProperty("--tareas-alto", esMovil() ? "0px" : "40px");
      pintarTareas();
    }, { passive: true });
    setInterval(tic, 20000);
    setInterval(() => { if (S.pestana === "estados") pintarLista(); }, 60000);
    if (S.cuenta && Almacen.leer("sesion", false)) mostrarEscritorio();
    else pintarLogin();
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      try { navigator.serviceWorker.register("sw.js").catch(() => {}); } catch (e) { /* la vista previa no deja: no importa */ }
    }
  }
  document.addEventListener("DOMContentLoaded", iniciar);

  return { recibir, escribiendo, zumbidoRecibido, upsertContacto, upsertChat, noLeidos, quitarChat, quitarConector, conector, confirmarEnvio, toast, _S: S };
})();
