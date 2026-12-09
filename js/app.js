/* ALÓ! · app.js — todo lo que se ve: inicio de sesión, ventana principal (lista + chat), estados, perfiles,
   avisos de Messenger, zumbido, cuentas, opciones y ayuda. Los conectores (demo.js, matrix.js) le hablan a App.* */
"use strict";
const App = (() => {
  const DIA = 24 * 3600 * 1000;
  const PREFS_BASE = { tema: "claro", liviano: false, sonido: true, globos: true, atajos: true, demo: true, demoVivo: true, redesDemo: { alo: true, ig: true, wa: true, tg: true, mail: true } };
  const S = {
    cuenta: Almacen.leer("cuenta", null),
    prefs: Object.assign({}, PREFS_BASE, Almacen.leer("prefs", {})),
    contactos: {}, chats: {}, misHistorias: [], vistas: {}, silenciados: {},
    actual: null, pestana: "chats", filtro: "todo", busqueda: "",
    escribiendo: {}, vistasChat: new Set(), conectores: {}, ultimoZumbido: {}
  };
  const CONECTORES = { demo: Demo, matrix: Matrix };
  const norm = s => String(s || "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const yo = () => Object.assign({ estado: "en_linea", emoji: "😎", fondo: "f1", mensaje: "" }, S.cuenta || {});
  const LOGO = '<img src="img/logo.svg" alt="">';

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

  function nombreAutor(m, c) {
    if (m.de === "yo") return yo().nombre || "Tú";
    if (c && c.grupo && c.miembros && c.miembros[m.de]) return c.miembros[m.de];
    return m.nombre || (c && c.nombre) || "Alguien";
  }

  /* ---------- tema ---------- */
  function aplicarTema() {
    const r = document.documentElement;
    r.dataset.tema = S.prefs.tema;
    r.classList.toggle("liviano", !!S.prefs.liviano);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = S.prefs.tema === "oscuro" ? "#04140a" : "#3fae12";
  }
  function alternarTema() {
    S.prefs.tema = S.prefs.tema === "oscuro" ? "claro" : "oscuro";
    guardarPrefs(); aplicarTema();
    $$("[data-tema-btn]").forEach(b => { b.title = S.prefs.tema === "oscuro" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"; });
  }

  /* ================= LOGIN ================= */
  function pintarLogin(error = "") {
    const L = $("#login"), c = S.cuenta;
    $("#escritorio").hidden = true; $("#tareas").hidden = true; $("#bienvenida").hidden = true;
    document.documentElement.style.setProperty("--tareas-alto", "0px");
    L.hidden = false;
    const estados = Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}"${(c && c.estado === k) ? " selected" : ""}>${k === "desconectado" ? "Aparecer sin conexión" : v}</option>`).join("");
    L.innerHTML = `<div class="lg-caja">
      <div class="lg-logo"><img src="img/logo.svg" alt="Logo de Aló!: un celular antiguo de ojo, un auricular de sonrisa y el disco de un teléfono de rueda"></div>
      <h1 class="marca">ALÓ!</h1>
      <form class="lg-form" novalidate>
        <div class="lg-fila"><input type="text" id="lgNombre" placeholder="Nombre" aria-label="Nombre" autocomplete="username" maxlength="40" value="${esc(c ? c.nombre : "")}"></div>
        <div class="lg-fila"><input type="password" id="lgClave" placeholder="Contraseña" aria-label="Contraseña" autocomplete="${c ? "current-password" : "new-password"}">
          <button class="flecha" type="submit" aria-label="Entrar" title="Entrar"><svg aria-hidden="true"><use href="#g-flecha"/></svg></button></div>
        <button type="button" class="lg-olvide" id="lgOlvide">¿Olvidaste tu contraseña?</button>
        <div class="lg-como">Entrar como: <select id="lgEstado" aria-label="Estado al entrar">${estados}</select></div>
        <label class="lg-recordar"><input type="checkbox" id="lgRecordar"> Recordarme en este equipo</label>
        <div class="lg-error" role="alert">${esc(error || (c ? "" : "Primera vez: elige un nombre y una contraseña y tu cuenta se crea en este equipo."))}</div>
      </form>
      <div class="lg-redes">${["ig", "wa", "tg"].map(r => `<div><button type="button" class="lg-red" data-red="${r}" aria-pressed="${S.prefs.redesDemo[r] !== false}" title="${esc(REDES[r].nombre)}: mostrar sus chats">${icoRed(r, false)}</button><div class="lg-red-txt">${esc(REDES[r].corto)}</div></div>`).join("")}</div>
    </div>
    <div class="lg-pie"><button class="btn-redondo" data-tema-btn title="${S.prefs.tema === "oscuro" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}">${glifo("g-tema", "")}</button>
      <span class="lg-edicion"><b>Aló!</b> Edición Nostalgia</span>
      <button class="btn-redondo" id="lgAyuda" title="Ayuda">${glifo("g-ast", "")}</button></div>`;
    if (!c) $(".lg-error", L).style.cssText = "font-weight:400;text-shadow:0 1px 2px rgba(0,40,0,.8)";
    const form = $(".lg-form", L);
    form.addEventListener("submit", e => { e.preventDefault(); entrar(); });
    $("[data-tema-btn]", L).addEventListener("click", alternarTema);
    $("#lgOlvide").addEventListener("click", olvideClave);
    $("#lgAyuda").addEventListener("click", () => { mostrarAyudaEnLogin(); });
    $$(".lg-red", L).forEach(b => b.addEventListener("click", () => {
      const r = b.dataset.red, on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", on); S.prefs.redesDemo[r] = on; guardarPrefs();
    }));
    setTimeout(() => { const i = c ? $("#lgClave") : $("#lgNombre"); if (i && !esMovil()) i.focus(); }, 50);
  }

  async function entrar() {
    Sonido.despertar();
    const nombre = $("#lgNombre").value.trim(), clave = $("#lgClave").value, err = $(".lg-error");
    err.removeAttribute("style");
    const fallar = t => { err.textContent = t; const f = $(".lg-form"); f.classList.remove("temblor"); void f.offsetWidth; f.animate([{ transform: "translateX(-8px)" }, { transform: "translateX(8px)" }, { transform: "translateX(-5px)" }, { transform: "none" }], { duration: 320 }); };
    if (!nombre) return fallar("Escribe tu nombre.");
    if (clave.length < 4) return fallar("La contraseña necesita al menos 4 caracteres.");
    $(".lg-logo").classList.add("marcando");
    if (!S.cuenta) {
      const sal = uid();
      S.cuenta = { nombre, sal, clave: await huella(clave, sal), estado: $("#lgEstado").value, mensaje: "", emoji: "😎", fondo: "f1", creada: Date.now() };
    } else {
      if (norm(nombre) !== norm(S.cuenta.nombre)) { $(".lg-logo").classList.remove("marcando"); return fallar("En este equipo la cuenta es de " + S.cuenta.nombre + "."); }
      if (await huella(clave, S.cuenta.sal) !== S.cuenta.clave) { $(".lg-logo").classList.remove("marcando"); return fallar("Contraseña incorrecta."); }
      S.cuenta.estado = $("#lgEstado").value;
    }
    guardarCuenta();
    Almacen.escribir("sesion", $("#lgRecordar").checked);
    err.textContent = "";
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
    B.innerHTML = `<div class="rueda">${Array.from({ length: 10 }, (_, i) => { const a = (i * 36 - 90) * Math.PI / 180; return `<i style="transform:translate(${(Math.cos(a) * 18).toFixed(1)}px,${(Math.sin(a) * 18).toFixed(1)}px);opacity:${(.25 + i * .075).toFixed(2)}"></i>`; }).join("")}</div><div>¡Aló, ${esc(S.cuenta.nombre)}!</div>`;
    setTimeout(() => { B.hidden = true; mostrarEscritorio(); }, 1100);
  }

  /* ================= ESCRITORIO ================= */
  function mostrarEscritorio() {
    $("#login").hidden = true;
    $("#escritorio").hidden = false;
    const tareas = !esMovil();
    $("#tareas").hidden = !tareas;
    document.documentElement.style.setProperty("--tareas-alto", tareas ? "42px" : "0px");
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
    $$(".menu,.inicio").forEach(m => m.remove());
    S.actual = null;
    Almacen.escribir("sesion", false);
    pintarLogin();
  }

  function abrirPrincipal() {
    Ventanas.abrir({
      id: "principal", titulo: "Aló!", icono: LOGO, ancho: 1100, alto: 720, clase: "principal",
      alCerrar: () => { Ventanas.minimizar("principal"); return false; },
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="p-lista">
            <div class="l-cab"><img class="l-logo" src="img/logo.svg" alt=""><h1 class="marca">ALÓ!</h1><button class="yo-btn" id="yoBtn" title="Mi perfil y estado"></button></div>
            <div class="buscar">${glifo("g-buscar", "")}<input type="search" id="buscar" placeholder="Buscar" aria-label="Buscar chats y contactos" autocomplete="off"></div>
            <div class="pestanas" role="tablist"><button class="pestana" role="tab" data-p="chats">${glifo("g-chats")} Chats <span class="cuenta" hidden></span></button><button class="pestana" role="tab" data-p="estados">${glifo("g-estados")} Estados <span class="cuenta" hidden></span></button></div>
            <div class="filtros" id="filtros"></div>
            <div class="demo-cinta" id="demoCinta" hidden></div>
            <div class="items" id="items" role="list"></div>
            <div class="l-pie"><button class="ayuda" id="btnAyuda"><span class="ast">${glifo("g-ast", "")}</span>Ayuda</button><span class="hueco"></span>
              <button class="btn-ico" id="btnCuentas" title="Cuentas conectadas">${glifo("g-cuentas", "")}</button><button class="btn-ico" data-tema-btn title="Cambiar tema">${glifo("g-tema", "")}</button><button class="btn-ico" id="btnOpciones" title="Opciones">${glifo("g-opciones", "")}</button></div>
          </div>
          <div class="p-chat" id="pChat"></div>`;
        $("#buscar", cuerpo).addEventListener("input", e => { S.busqueda = e.target.value; pintarLista(); });
        $$(".pestana", cuerpo).forEach(b => b.addEventListener("click", () => { S.pestana = b.dataset.p; pintarLista(); }));
        $("#filtros", cuerpo).addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (b) { S.filtro = b.dataset.f; pintarLista(); } });
        $("#items", cuerpo).addEventListener("click", clicLista);
        $("#yoBtn", cuerpo).addEventListener("click", abrirMiPerfil);
        $("#btnAyuda", cuerpo).addEventListener("click", abrirAyuda);
        $("#btnCuentas", cuerpo).addEventListener("click", () => abrirCuentas());
        $("#btnOpciones", cuerpo).addEventListener("click", abrirOpciones);
        $("[data-tema-btn]", cuerpo).addEventListener("click", alternarTema);
        pintarYo(); pintarLista(); pintarVacio();
      }
    });
  }

  function pintarYo() {
    const b = $("#yoBtn");
    if (!b) return;
    const y = yo();
    b.innerHTML = `${avatarHtml(y, 30)}<span class="yo-txt"><b>${esc(y.nombre)}</b><small>${esc(ESTADOS[y.estado])} ▾</small></span>`;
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
    return Object.values(S.chats).filter(visibleChat).filter(ch => {
      if (S.filtro !== "todo" && ch.red !== S.filtro) return false;
      if (!q) return true;
      const c = S.contactos[ch.contacto] || {};
      return norm(c.nombre).includes(q) || norm(c.usuario).includes(q) || ch.mensajes.some(m => norm(m.texto).includes(q));
    }).sort((a, b) => ((ultimo(b) || {}).t || 0) - ((ultimo(a) || {}).t || 0));
  }

  function pintarLista() {
    const caja = $("#items");
    if (!caja) return;
    $$(".pestana").forEach(p => p.setAttribute("aria-selected", p.dataset.p === S.pestana));
    const noLeidos = Object.values(S.chats).filter(visibleChat).reduce((n, ch) => n + (S.silenciados[ch.id] ? 0 : (ch.noLeidos || 0)), 0);
    const estNuevos = Object.values(S.contactos).filter(c => visibleContacto(c) && historiasVivas(c).length && !todoVisto(c)).length;
    const [cc, ce] = $$(".pestana .cuenta");
    if (cc) { cc.hidden = !noLeidos; cc.textContent = noLeidos > 99 ? "99+" : noLeidos; }
    if (ce) { ce.hidden = !estNuevos; ce.textContent = estNuevos; }
    pintarFiltros();
    pintarCinta();
    if (S.pestana === "estados") pintarEstados(caja);
    else {
      const lista = chatsVisibles();
      caja.innerHTML = lista.length ? lista.map(itemChat).join("") :
        `<div class="vacio-lista">${S.busqueda ? "Nada calza con «" + esc(S.busqueda) + "»." : "No hay chats todavía. Conecta tus cuentas en " + glifo("g-cuentas") + " Cuentas."}</div>`;
    }
    actualizarTitulo(noLeidos);
  }

  function itemChat(ch) {
    const c = S.contactos[ch.contacto] || { nombre: "?" }, u = ultimo(ch), n = S.silenciados[ch.id] ? 0 : (ch.noLeidos || 0);
    let previa = "";
    if (S.escribiendo[ch.id]) previa = "<i>escribiendo…</i>";
    else if (u) {
      const quien = u.de === "yo" ? "Tú: " : (c.grupo ? esc(nombreAutor(u, c)) + ": " : "");
      previa = quien + (u.tipo === "zumbido" ? previaHtml("🔔 Zumbido") : previaHtml(u.texto, S.prefs.atajos));
    }
    return `<button class="item${n ? " no-leidos" : ""}" role="listitem" data-chat="${esc(ch.id)}" aria-current="${S.actual === ch.id}">${avatarHtml(c, 42)}
      <span class="i-nom">${esc(c.nombre)}</span><span class="i-hora">${u ? esc(horaCorta(u.t)) : ""}</span>
      <span class="i-msj">${previa}</span><span class="i-der">${S.silenciados[ch.id] ? glifo("g-silencio", "silencio") : ""}${n ? `<span class="burbuja-n">${n > 99 ? "99+" : n}</span>` : ""}${icoRed(ch.red)}</span></button>`;
  }

  function pintarFiltros() {
    const f = $("#filtros");
    if (!f) return;
    const orden = ["alo", "ig", "wa", "tg", "mail", "otro"];
    const chats = Object.values(S.chats).filter(visibleChat);
    const redes = orden.filter(r => chats.some(ch => ch.red === r));
    if (S.filtro !== "todo" && !redes.includes(S.filtro)) S.filtro = "todo";
    f.hidden = S.pestana === "estados";
    f.innerHTML = `<button class="chip" data-f="todo" aria-pressed="${S.filtro === "todo"}">Todo</button>` + redes.map(r => {
      const n = chats.filter(ch => ch.red === r && !S.silenciados[ch.id]).reduce((a, ch) => a + (ch.noLeidos || 0), 0);
      return `<button class="chip" data-f="${r}" aria-pressed="${S.filtro === r}">${icoRed(r)}${esc(REDES[r].corto)}${n ? ` <b>${n}</b>` : ""}</button>`;
    }).join("");
  }

  function pintarCinta() {
    const c = $("#demoCinta");
    if (!c) return;
    const real = Object.values(S.conectores).some(x => x && x.ok);
    const hayDemo = S.prefs.demo && Object.values(S.chats).some(ch => ch.con === "demo" && visibleChat(ch));
    c.hidden = !hayDemo || real || S.pestana === "estados";
    c.innerHTML = `Estás viendo <b>chats de muestra</b> (inventados) para probar Aló!. Conecta tus cuentas reales en <a href="#" data-cuentas>Cuentas</a>.`;
    const a = $("[data-cuentas]", c);
    if (a) a.onclick = e => { e.preventDefault(); abrirCuentas(); };
  }

  function actualizarTitulo(n) {
    if (n == null) n = Object.values(S.chats).filter(visibleChat).reduce((a, ch) => a + (S.silenciados[ch.id] ? 0 : (ch.noLeidos || 0)), 0);
    document.title = n ? "(" + n + ") Aló!" : "Aló!";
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
      return `<button class="est-item" data-c="${esc(c.id)}">${avatarHtml(c, 46, { historia: true, vista: visto, punto: false })}<span class="est-txt"><b>${esc(c.nombre)}</b>
        <small>${h.length} ${h.length === 1 ? "estado" : "estados"} · ${esc(haceCuanto(h[h.length - 1].t))}</small></span>${icoRed(c.red)}</button>`;
    };
    const nuevos = ids.filter(id => !todoVisto(S.contactos[id])), vistos = ids.filter(id => todoVisto(S.contactos[id]));
    caja.innerHTML = `<button class="est-item" data-mi><span style="position:relative">${avatarHtml(y, 46, { historia: mias.length > 0, vista: true, punto: false })}<span class="mas">+</span></span>
        <span class="est-txt"><b>Mi estado</b><small>${mias.length ? mias.length + " publicado" + (mias.length > 1 ? "s" : "") + " · " + esc(haceCuanto(mias[mias.length - 1].t)) : "Toca para contar algo (dura 24 horas)"}</small></span></button>
      ${mias.length ? '<button class="btn" data-nuevo style="margin:2px 8px 6px">' + glifo("g-mas") + " Nuevo estado</button>" : ""}
      ${nuevos.length ? '<div class="est-sep">Recientes</div>' + nuevos.map(id => fila(S.contactos[id])).join("") : ""}
      ${vistos.length ? '<div class="est-sep">Vistos</div>' + vistos.map(id => fila(S.contactos[id])).join("") : ""}
      ${ids.length ? "" : '<div class="vacio-lista">Nadie ha subido estados hoy.</div>'}
      <p class="nota" style="padding:10px 8px">Aquí llegan las historias de Instagram y los estados de WhatsApp de tus contactos, sin reels ni publicidad.</p>`;
  }

  /* ---------- chat ---------- */
  function abrirChat(chatId) {
    const ch = S.chats[chatId];
    if (!ch) return;
    S.actual = chatId;
    marcarLeido(ch);
    const panel = $("#pChat");
    if (panel) montarChat(panel, chatId, false);
    $(".principal") && $(".principal").classList.add("en-chat");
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
    p.innerHTML = `<div class="c-vacio frag"><img src="img/logo.svg" alt=""><h3>Elige una conversación</h3>
      <p>Todos tus chats en un solo lugar: Aló!, Instagram, WhatsApp, Telegram y correo. Sin reels, sin feed. Solo tu gente.</p>
      <div class="reels">Reels vistos hoy en Aló!: <b>0</b> <span class="emo">😎</span></div></div>`;
  }

  function plantillaChat(ch, c, enVentana) {
    const red = REDES[ch.red] || REDES.otro, conH = historiasVivas(c).length > 0;
    return `<div class="c-cab banda"><div class="banda-lineas"></div><div class="banda-brillo"></div>
        ${enVentana ? "" : `<button class="btn-ico atras" data-a="atras" aria-label="Volver a la lista" style="color:var(--banda-txt)">${glifo("g-atras", "")}</button>`}
        <span class="c-av" title="${conH ? "Ver sus estados" : "Ver perfil"}">${avatarHtml(c, 64, { historia: conH, vista: todoVisto(c), titulo: false })}</span>
        <div class="c-quien"><div class="c-nom">${esc(c.nombre)}</div><button class="c-estado" data-a="estado">${previaHtml(c.mensaje || ESTADOS[c.estado] || "", S.prefs.atajos)}</button></div>
        <div class="c-der"><div class="c-online"><span>${c.grupo ? "Grupo" : esc(ESTADOS[c.estado] || "")}</span><i class="punto" style="background:${COLOR_ESTADO[c.estado] || "#999"}"></i>${icoRed(ch.red)}</div>
          <div class="c-acc"><button class="btn-ico" data-a="perfil" title="Ver perfil">${glifo("g-perfil", "")}</button><button class="btn-ico" data-a="zumbido" title="Enviar un zumbido">${glifo("g-zumbido", "")}</button>${enVentana ? "" : `<button class="btn-ico solo-pc" data-a="ventana" title="Abrir en ventana aparte">${glifo("g-ventana", "")}</button>`}</div></div>
      </div>
      <div class="c-msjs frag${S.prefs.globos ? "" : " clasico"}" aria-live="polite"></div>
      <div class="escribiendo"></div>
      <div class="c-barra"><button class="btn-ico" data-a="emo" title="Emoticonos" aria-expanded="false">${glifo("g-emo", "")}</button><button class="btn-ico" data-a="zumbido" title="Zumbido">${glifo("g-zumbido", "")}</button>
        <span class="por"><span>Se envía por</span> ${icoRed(ch.red)} <b>${esc(red.nombre)}</b></span></div>
      <form class="c-entrada"><textarea rows="1" placeholder="Escribe un mensaje…" aria-label="Mensaje para ${esc(c.nombre)}" maxlength="4000"></textarea><button class="btn-aero" type="submit">${glifo("g-enviar", "")}Enviar</button></form>`;
  }

  function montarChat(cont, chatId, enVentana) {
    const ch = S.chats[chatId], c = S.contactos[ch.contacto];
    S.vistasChat.forEach(v => { if (v.cont === cont) S.vistasChat.delete(v); });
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
  function autoAlto(ta) { ta.style.height = "44px"; ta.style.height = Math.min(ta.scrollHeight + 2, 140) + "px"; }

  function pintarMensajes(v) {
    const ch = S.chats[v.chatId], caja = $(".c-msjs", v.cont);
    if (!ch || !caja) return;
    const c = S.contactos[ch.contacto] || {}, at = S.prefs.atajos;
    let html = "", g = null, dia = null;
    const cerrar = () => { if (g) { html += g.html + "</div></div>"; g = null; } };
    ch.mensajes.forEach(m => {
      const d = new Date(m.t).toDateString();
      if (d !== dia) { cerrar(); dia = d; html += `<div class="c-dia"><span>${esc(etiquetaDia(m.t))}</span></div>`; }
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
      g.html += `<div class="burbuja${!m.cita && soloEmoji(m.texto, at) ? " solo-emo" : ""}${m.error ? " error" : ""}">${cita}${textoAHtml(m.texto, at)}<span class="hora">${esc(soloHora(m.t))}${estado}</span></div>`;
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
    if (av) av.innerHTML = avatarHtml(c, 64, { historia: historiasVivas(c).length > 0, vista: todoVisto(c), titulo: false });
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
      id: "chat:" + chatId, titulo: c.nombre + " · Conversación", icono: `<svg aria-hidden="true"><use href="#${(REDES[ch.red] || REDES.otro).ico}"/></svg>`, ancho: 540, alto: 600, clase: "v-chat",
      contenido: cuerpo => { cuerpo.style.cssText = "display:flex;flex-direction:column"; montarChat(cuerpo, chatId, true); }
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
    barra.style.position = "relative";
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
      <div class="h-cab">${avatarHtml(c, 34, { titulo: false, punto: false })}<div><b>${esc(c.nombre)}</b><br><small>${esc(haceCuanto(h.t))} · ${v.propias ? "Tu estado" : esc((REDES[c.red] || REDES.otro).nombre)}</small></div>
        ${v.propias ? `<button class="btn-ico" data-h="borrar" title="Borrar este estado">${glifo("g-x", "")}<span class="sr">Borrar</span></button>` : ""}<button class="btn-ico" data-h="cerrar" aria-label="Cerrar">${glifo("g-x", "")}</button></div>
      <div class="h-cuerpo">${h.emoji ? `<div class="h-emo"><span class="emo">${esc(h.emoji)}</span></div>` : ""}<div class="h-texto">${textoAHtml(h.texto || "", S.prefs.atajos)}</div></div>
      <button class="h-zona izq" data-h="ant" aria-label="Estado anterior"></button><button class="h-zona der" data-h="sig" aria-label="Estado siguiente"></button>
      ${v.propias ? "" : `<form class="h-resp"><input type="text" placeholder="Responder a ${esc(c.nombre)}…" aria-label="Responder al estado" maxlength="500"><button class="btn-aero" type="submit" aria-label="Enviar">${glifo("g-enviar", "")}</button></form>`}</div>`;
    if (v.propias) { const b = $("[data-h=borrar]", v.el); b.innerHTML = '<span class="emo" style="font-size:18px">🗑️</span>'; }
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
    const FONDOS = ["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8"], EMOS = ["✨", "🔥", "😎", "🎵", "☕", "📚", "⚽", "🌅", "🍕", "💚", "🥳", "🫠"];
    const sel = { fondo: "f2", emoji: "✨" };
    Ventanas.abrir({
      id: "nuevo-estado", titulo: "Nuevo estado", icono: glifo("g-estados", ""), ancho: 440, alto: 600,
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll">
          <div style="display:flex;gap:14px;align-items:flex-start">
            <div class="mini-h ${sel.fondo}" id="neVista" style="width:110px;flex:none"><span class="emo">${sel.emoji}</span><span>…</span></div>
            <label class="campo" style="flex:1">¿Qué quieres contar?<textarea id="neTexto" rows="4" maxlength="140" placeholder="Hoy…"></textarea><small class="nota">Dura 24 horas.</small></label></div>
          <h2 class="sec">Dibujo</h2><div class="emo-elegir" id="neEmo">${EMOS.map(e => `<button type="button" data-e="${e}" aria-pressed="${e === sel.emoji}"><span class="emo">${e}</span></button>`).join("")}</div>
          <h2 class="sec">Fondo</h2><div class="fondos-elegir" id="neFondo">${FONDOS.map(f => `<button type="button" class="${f}" data-f="${f}" aria-pressed="${f === sel.fondo}" aria-label="Fondo ${f.slice(1)}"></button>`).join("")}</div>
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
          S.pestana = "estados";
          pintarLista();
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
    const hist = misma.flatMap(x => historiasVivas(x).map(h => ({ h, x })));
    Ventanas.abrir({
      id: "perfil:" + cid, titulo: "Perfil de " + c.nombre, icono: glifo("g-perfil", ""), ancho: 460, alto: 600,
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="pf-cab banda"><div class="banda-lineas"></div><div class="banda-brillo"></div>${avatarHtml(c, 96, { historia: hist.length > 0, vista: todoVisto(c) })}
            <div><div class="pf-nom">${esc(c.nombre)}</div><div class="pf-msj">${previaHtml(c.mensaje || "", S.prefs.atajos)}</div><div class="pf-msj">${esc(c.grupo ? "Grupo" : ESTADOS[c.estado] || "")}</div></div></div>
          <div class="v-scroll">
            <h2 class="sec">Está en</h2><div class="pf-redes">${misma.map(x => `<div class="pf-red">${icoRed(x.red)}<div><b>${esc(REDES[x.red] ? REDES[x.red].nombre : "Otra app")}</b><small>${esc(x.usuario || x.nombre)}</small></div><button class="btn" data-chat="${esc((chatDe(x.id) || {}).id || "")}">Abrir chat</button></div>`).join("")}</div>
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
      id: "yo", titulo: "Mi perfil", icono: glifo("g-perfil", ""), ancho: 460, alto: 640,
      contenido: cuerpo => {
        const y = yo();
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
        const refrescar = () => { guardarCuenta(); $("#miAv", cuerpo).innerHTML = avatarHtml(yo(), 96); $("#miNom", cuerpo).textContent = yo().nombre; pintarYo(); pintarTareas(); };
        $("#miEstado", cuerpo).addEventListener("change", e => { S.cuenta.estado = e.target.value; refrescar(); });
        $("#miNombre", cuerpo).addEventListener("input", e => { if (e.target.value.trim()) { S.cuenta.nombre = e.target.value.trim(); refrescar(); } });
        $("#miMensaje", cuerpo).addEventListener("input", e => { S.cuenta.mensaje = e.target.value; refrescar(); });
        $("#miEmo", cuerpo).addEventListener("click", e => { const b = e.target.closest("[data-e]"); if (!b) return; S.cuenta.emoji = b.dataset.e; $$("#miEmo button", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); refrescar(); });
        $("#miFondo", cuerpo).addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; S.cuenta.fondo = b.dataset.f; $$("#miFondo button", cuerpo).forEach(x => x.setAttribute("aria-pressed", x === b)); refrescar(); });
        $("#miEstados", cuerpo).addEventListener("click", () => { Ventanas.cerrar("yo"); S.pestana = "estados"; pintarLista(); });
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
      id: "cuentas", titulo: "Cuentas conectadas", icono: glifo("g-cuentas", ""), ancho: 560, alto: 660,
      contenido: cuerpo => { cuerpo.innerHTML = '<div class="v-scroll" id="ctaCuerpo"></div>'; pintarCuentas(); }
    });
  }
  function pintarCuentas() {
    const caja = $("#ctaCuerpo");
    if (!caja) return;
    const mx = S.conectores.matrix, ses = Matrix.sesion();
    caja.innerHTML = `<h2 class="sec">Tus apps</h2>
      ${["alo", "ig", "wa", "tg", "mail"].map(r => `<div class="cta">${icoRed(r)}<b>${esc(REDES[r].nombre)}</b>
        <small>${esc(COMO[r])}</small>
        <div class="acc"><label class="estado-con"><input type="checkbox" data-demo="${r}"${S.prefs.redesDemo[r] !== false ? " checked" : ""}> Muestra</label></div></div>`).join("")}
      <h2 class="sec">Conexión real · puente Matrix</h2>
      <p class="nota">Aló! habla Matrix, un protocolo abierto. En un servidor tuyo se instalan los puentes de WhatsApp, Instagram y Telegram, y cada chat llega aquí con su icono. Sin servidor propio puedes usar cualquier cuenta Matrix para chatear por la red de Aló!.</p>
      <div class="aviso" style="margin:8px 0">${mx ? (mx.ok ? "🟢 " : "🟠 ") + esc(mx.texto) : "Sin conexión real todavía."}</div>
      ${ses ? `<button class="btn peligro" id="mxSalir" type="button">${glifo("g-salir")} Desconectar</button>` :
        `<form class="form-matrix" id="mxForm"><label class="campo">Servidor<input type="url" id="mxServidor" placeholder="https://matrix.tu-servidor.cl" required></label>
          <label class="campo">Usuario<input type="text" id="mxUsuario" placeholder="@tu_usuario:tu-servidor.cl" autocomplete="username" required></label>
          <label class="campo">Contraseña<input type="password" id="mxClave" autocomplete="current-password" required></label>
          <button class="btn-aero" type="submit">${glifo("g-cuentas")} Conectar</button>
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

  /* ================= OPCIONES ================= */
  function abrirOpciones() {
    Ventanas.abrir({
      id: "opciones", titulo: "Opciones", icono: glifo("g-opciones", ""), ancho: 480, alto: 640,
      contenido: cuerpo => {
        const p = S.prefs;
        const op = (id, on, t, s) => `<label class="opcion"><input type="checkbox" id="${id}"${on ? " checked" : ""}><span>${t}<small>${s}</small></span></label>`;
        cuerpo.innerHTML = `<div class="v-scroll">
          <h2 class="sec">Apariencia</h2>
          <label class="opcion"><input type="radio" name="tema" value="claro"${p.tema === "claro" ? " checked" : ""}><span>Frutiger verde<small>Claro, vidrio y pasto.</small></span></label>
          <label class="opcion"><input type="radio" name="tema" value="oscuro"${p.tema === "oscuro" ? " checked" : ""}><span>Dark Aero<small>Oscuro, horizonte de luz y neón.</small></span></label>
          ${op("opLiviano", p.liviano, "Modo liviano", "Fondo quieto y sin vidrio esmerilado. Para celulares o computadores lentos.")}
          ${op("opGlobos", p.globos, "Mensajes en globos", "Apágalo para el estilo clásico de Messenger: «Juanito dice:» y el texto abajo.")}
          <h2 class="sec">Mensajes</h2>
          ${op("opAtajos", p.atajos, "Convertir atajos en emoticonos", "(y) → 👍, :) → 🙂, (l) → ❤️ … la lista está en Ayuda.")}
          ${op("opSonido", p.sonido, "Sonidos", "Campanita al llegar un mensaje y el zumbido.")}
          <h2 class="sec">Muestra</h2>
          ${op("opDemo", p.demo, "Chats de muestra", "Contactos inventados para probar la app.")}
          ${op("opVivo", p.demoVivo, "Mensajes de muestra en vivo", "De vez en cuando te escribe alguien de la muestra.")}
          <button class="btn" id="opReiniciar" type="button" style="margin-top:8px">Restablecer la muestra</button>
          <h2 class="sec">Tu cuenta</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="opSalir" type="button">${glifo("g-salir")} Cerrar sesión</button><button class="btn peligro" id="opBorrar" type="button">Borrar todo de este equipo</button></div>
          <p class="nota" style="margin-top:14px">Aló! ${VERSION} · prototipo · todo se guarda solo en este navegador.</p></div>`;
        $$("input[name=tema]", cuerpo).forEach(r => r.addEventListener("change", () => { S.prefs.tema = r.value; guardarPrefs(); aplicarTema(); }));
        const enlazar = (id, clave, despues) => $("#" + id, cuerpo).addEventListener("change", e => { S.prefs[clave] = e.target.checked; guardarPrefs(); if (despues) despues(); });
        enlazar("opLiviano", "liviano", aplicarTema);
        enlazar("opGlobos", "globos", () => S.vistasChat.forEach(v => { const m = $(".c-msjs", v.cont); if (m) m.classList.toggle("clasico", !S.prefs.globos); }));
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
    });
  }

  /* ================= AYUDA ================= */
  function abrirAyuda() {
    Ventanas.abrir({
      id: "ayuda", titulo: "Ayuda de Aló!", icono: glifo("g-ast", ""), ancho: 560, alto: 660,
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll">
          <h2 class="sec">¿Qué es Aló!?</h2>
          <p class="nota">Un solo lugar para los mensajes que te manda la gente por Instagram, WhatsApp, Telegram, correo y la red propia de Aló!. Sin reels, sin feed, sin publicidad. Cada chat lleva el icono de la app por la que llegó, y al responder se envía por esa misma app.</p>
          <h2 class="sec">Lo básico</h2>
          <p class="nota">• Toca un chat para abrirlo. En el computador, doble clic lo abre en una ventana aparte, como el Messenger de antes.<br>
          • Toca la foto de alguien para ver sus estados (el anillo brillante significa que hay estados nuevos).<br>
          • El botón ${glifo("g-zumbido")} manda un <b>zumbido</b>: la ventana del otro tiembla.<br>
          • En <b>Estados</b> están las historias de todos juntas. Mantén apretado para pausar, toca los lados para avanzar o volver.<br>
          • Las ventanas se arrastran desde la barra de arriba, se agrandan con doble clic y se estiran desde la esquina.</p>
          <h2 class="sec">Teclado</h2>
          <p class="nota"><kbd>Enter</kbd> envía · <kbd>Shift</kbd>+<kbd>Enter</kbd> salto de línea · <kbd>Ctrl</kbd>+<kbd>K</kbd> buscar · <kbd>Esc</kbd> cierra lo último · <kbd>←</kbd> <kbd>→</kbd> en los estados</p>
          <h2 class="sec">Atajos de emoticonos</h2>
          <div class="cols-atajos">${ATAJOS.filter((a, i, l) => l.findIndex(b => b[1] === a[1]) === i).map(([k, e]) => `<table class="tabla-atajos"><tr><td>${esc(k)}</td><td><span class="emo">${esc(e)}</span></td></tr></table>`).join("")}</div>
          <h2 class="sec">Privacidad</h2>
          <p class="nota">Tu cuenta, tus estados y los chats de muestra se guardan solo en este navegador. Si conectas un servidor Matrix, los mensajes viven en ese servidor (el tuyo), no en Aló!.</p>
          <h2 class="sec">En qué va esto</h2>
          <p class="nota">Prototipo ${VERSION}. Funciona: diseño, ventanas, estados, zumbido, emoticonos, avisos, y la conexión real a un servidor Matrix (con sus puentes). Falta: salas cifradas, fotos y audios dentro del chat, correo, y la app instalable para el celular.</p></div>`;
      }
    });
  }

  /* ================= AVISOS (globos de Messenger) ================= */
  function toast(o) {
    const caja = $("#toasts");
    while (caja.children.length >= 3) caja.firstElementChild.remove();
    const t = nodo(`<div class="toast" role="status"><div class="cap"><span class="cap-ico">${LOGO}</span><span class="cap-titulo">${esc(o.titulo || "Aló!")}</span><span class="cap-btns"><button class="cb cerrar" aria-label="Cerrar aviso"></button></span></div>
      <div class="t-cuerpo">${o.contacto ? avatarHtml(o.contacto, 40, { titulo: false }) : ""}<div class="t-txt">${o.quien ? `<b>${esc(o.quien)} dice:</b>` : ""}<span>${previaHtml(o.texto || "", S.prefs.atajos)}</span></div>${o.red ? icoRed(o.red) : ""}</div></div>`);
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
      titulo: ch.red === "alo" ? "Aló!" : "Aló! · " + (REDES[ch.red] || REDES.otro).nombre, contacto: c, red: ch.red,
      quien: c.grupo ? nombreAutor(m, c) + " en " + c.nombre : c.nombre,
      texto: m.tipo === "zumbido" ? "🔔 ¡Te envió un zumbido!" : m.texto,
      alClick: () => { Ventanas.restaurar("principal"); S.pestana = "chats"; abrirChat(ch.id); }
    });
    const b = $('.t-btn[data-v="principal"]');
    if (b) { b.classList.remove("aviso-t"); void b.offsetWidth; b.classList.add("aviso-t"); }
  }

  /* ================= BARRA DE TAREAS ================= */
  function pintarTareas() {
    const T = $("#tareas");
    if (!T || T.hidden) return;
    const icono = id => id === "principal" ? LOGO : id.startsWith("chat:") ? `<svg aria-hidden="true"><use href="#${(REDES[(S.chats[id.slice(5)] || {}).red] || REDES.otro).ico}"/></svg>` :
      glifo({ yo: "g-perfil", opciones: "g-opciones", ayuda: "g-ast", cuentas: "g-cuentas", "nuevo-estado": "g-estados" }[id] || (id.startsWith("perfil:") ? "g-perfil" : "g-chats"), "");
    const redes = new Set(Object.values(S.chats).filter(visibleChat).map(ch => ch.red));
    T.innerHTML = `<button class="orbe" id="orbe" aria-label="Menú de Aló!" aria-expanded="false">${LOGO}</button>
      <div class="t-botones">${Ventanas.lista().map(v => `<button class="t-btn${!v.min && v.el.classList.contains("foco") ? " activo" : ""}" data-v="${esc(v.id)}" title="${esc(v.o.titulo)}">${icono(v.id)}<span>${esc(v.o.titulo)}</span></button>`).join("")}</div>
      <div class="bandeja">${["alo", "ig", "wa", "tg", "mail", "otro"].filter(r => redes.has(r)).map(r => icoRed(r)).join("")}<span class="reloj" id="reloj"></span></div>`;
    $("#orbe").addEventListener("click", e => { e.stopPropagation(); menuInicio(); });
    $(".t-botones", T).addEventListener("click", e => {
      const b = e.target.closest("[data-v]");
      if (!b) return;
      const v = Ventanas.lista().find(x => x.id === b.dataset.v);
      if (!v) return;
      if (v.min) Ventanas.restaurar(v.id);
      else if (v.el.classList.contains("foco")) Ventanas.minimizar(v.id);
      else Ventanas.enfocar(v.id);
    });
    tic();
  }
  function tic() {
    const r = $("#reloj");
    if (!r) return;
    const d = new Date();
    r.innerHTML = esc(d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })) + "<br>" + esc(d.toLocaleDateString("es-CL"));
  }
  function menuInicio() {
    if ($(".inicio")) { $(".inicio").remove(); $("#orbe").setAttribute("aria-expanded", "false"); return; }
    const y = yo();
    const m = nodo(`<div class="inicio" role="menu"><div class="inicio-izq">
        <button data-m="chats" role="menuitem">${glifo("g-chats")} Chats</button><button data-m="estados" role="menuitem">${glifo("g-estados")} Estados</button>
        <button data-m="nuevo" role="menuitem">${glifo("g-mas")} Nuevo estado</button><button data-m="cuentas" role="menuitem">${glifo("g-cuentas")} Cuentas</button>
        <button data-m="opciones" role="menuitem">${glifo("g-opciones")} Opciones</button><button data-m="ayuda" role="menuitem">${glifo("g-ast", "ico")} Ayuda</button></div>
      <div class="inicio-der">${avatarHtml(y, 48)}<button data-m="yo" role="menuitem">${esc(y.nombre)}</button><button data-m="tema" role="menuitem">Cambiar tema</button><button data-m="liviano" role="menuitem">${S.prefs.liviano ? "Modo completo" : "Modo liviano"}</button><button data-m="salir" role="menuitem">Cerrar sesión</button></div></div>`);
    document.body.appendChild(m);
    $("#orbe").setAttribute("aria-expanded", "true");
    m.addEventListener("click", e => {
      const b = e.target.closest("[data-m]");
      if (!b) return;
      m.remove(); $("#orbe") && $("#orbe").setAttribute("aria-expanded", "false");
      const a = b.dataset.m;
      if (a === "chats" || a === "estados") { Ventanas.restaurar("principal"); S.pestana = a; pintarLista(); }
      else if (a === "nuevo") abrirNuevoEstado();
      else if (a === "cuentas") abrirCuentas();
      else if (a === "opciones") abrirOpciones();
      else if (a === "ayuda") abrirAyuda();
      else if (a === "yo") abrirMiPerfil();
      else if (a === "tema") alternarTema();
      else if (a === "liviano") { S.prefs.liviano = !S.prefs.liviano; guardarPrefs(); aplicarTema(); }
      else if (a === "salir") cerrarSesion();
    });
  }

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
  function zumbidoRecibido(chatId, contactoId, nombre) {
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
  function conector(id, estado) { S.conectores[id] = estado; pintarCuentas(); pintarCinta(); pintarTareas(); }
  function confirmarEnvio(chatId, txn, eventId) {
    const ch = S.chats[chatId], m = ch && ch.mensajes.find(x => x.id === txn);
    if (m) { m.id = eventId; m.pendiente = false; actualizar(chatId); }
  }

  /* ================= ARRANQUE ================= */
  function teclado(e) {
    if (e.key === "Escape") {
      if (visor) return cerrarVisor();
      if ($(".emo-panel")) return cerrarPanelEmo();
      if ($(".inicio")) return $(".inicio").remove();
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
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && $("#buscar")) {
      e.preventDefault(); Ventanas.restaurar("principal"); S.pestana = "chats"; pintarLista(); $("#buscar").focus();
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
      if (!e.target.closest(".inicio,#orbe") && $(".inicio")) { $(".inicio").remove(); const o = $("#orbe"); if (o) o.setAttribute("aria-expanded", "false"); }
    });
    document.addEventListener("pointerdown", () => Sonido.despertar(), { passive: true });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.actual && S.chats[S.actual] && estaViendo(S.actual)) { marcarLeido(S.chats[S.actual]); pintarLista(); } });
    window.addEventListener("resize", () => {
      const T = $("#tareas"), dentro = !$("#escritorio").hidden;
      if (!T || !dentro) return;
      T.hidden = esMovil();
      document.documentElement.style.setProperty("--tareas-alto", esMovil() ? "0px" : "42px");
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
