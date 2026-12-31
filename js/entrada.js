/* ALÓ! · entrada.js — entrar sin saberse direcciones ni contraseñas (0.7.7, pedido de Vicente: «que sea más fácil»).
   · En el PC del servidor (Aló! para Windows): se ve cómo va el servidor y se entra con un clic. Tener el PC es ser el dueño.
   · En el celu (APK): busca solo el Aló! de tu casa en el WiFi, pide entrar, sale un número, y en el PC dices que sí.
   · Siempre quedan las otras formas: usuario y contraseña, código de 6 números y escribir la dirección. */
"use strict";
const Entrada = (() => {
  const CFG = window.ALO_CONFIG || {};
  const enPC = () => !!CFG.servidorLocal && typeof window.aloServidor === "function";
  const enCelu = () => !!(window.AloAndroid && typeof window.AloAndroid.buscarServidor === "function");
  const espera = ms => new Promise(ok => setTimeout(ok, ms));
  /* con qué pantalla parte el login en este equipo */
  const modoInicial = () => (enPC() ? "pc" : enCelu() ? "buscar" : conTunel() && invDeUrl().length === 12 ? "invitado" : enIphone() ? "iphone" : "entrar");
  /* 0.9.1 · la app web (iPhone y navegadores): se conecta directo al PC con un código (js/tunel.js) */
  const conTunel = () => !CFG.nativo && !CFG.servidorFijo && typeof Tunel !== "undefined" && Tunel.puede();
  const codigoDeUrl = () => { const g = /[#&?]t=([A-Za-z0-9-]{12,16})/.exec(location.hash + location.search); return g ? Tunel.limpiar(g[1]) : ""; };
  const invDeUrl = () => { const g = /[#&?]inv=([A-Za-z0-9-]{12,16})/.exec(location.hash + location.search); return g ? Tunel.limpiar(g[1]) : ""; };
  const enIphone = () => conTunel() && (Tunel.esIphone() || !!codigoDeUrl());
  /* la app ya es nueva pero la ventana (Aló!.exe) todavía es la vieja: esa no sabe prender el servidor. Hay que reabrirla. */
  const ventanaVieja = () => CFG.nativo === "windows" && typeof window.aloServidor !== "function" && typeof window.aloReiniciar === "function";
  let exeListo = false, repintarVieja = () => false;
  /* la avisa app.js cuando el Aló!.exe nuevo ya se bajó. true = ya se ve en el login (no hace falta el globito) */
  const llegoExe = () => { exeListo = true; return repintarVieja(); };
  function avisarVentanaVieja(caja) {
    const pintar = repintarVieja = () => {
      if (!caja.isConnected) return false;
      caja.innerHTML = cartel(exeListo ? "Aló! está listo para reabrir" : "Aló! se está actualizando…", exeListo ? "La versión nueva prende tu servidor sola y te deja entrar sin contraseña." : "Es una versión que arregla tu servidor y te deja entrar sin contraseña. Son unos 9 MB: espera un momento.", exeListo ? '<div class="le-botones"><button type="button" class="btn-aero" data-e="reabrir">Reabrir Aló!</button></div>' : barra(0));
      oir(caja, { reabrir: () => window.aloReiniciar() });
      return true;
    };
    if (typeof window.aloRevisarActualizacion === "function") window.aloRevisarActualizacion();
    pintar();
  }

  /* ---------- buscar en el WiFi (lo hace la APK: Buscador.java) ---------- */
  let busqueda = null;
  function buscar(alHallar = () => {}) {
    if (!enCelu()) return Promise.resolve([]);
    if (busqueda) { busqueda.oyentes.push(alHallar); busqueda.hallados.forEach(alHallar); return busqueda.fin; }
    const b = busqueda = { hallados: [], oyentes: [alHallar] };
    b.fin = new Promise(ok => {
      const terminar = redes => { if (busqueda !== b) return; busqueda = null; b.hallados.redes = redes; ok(b.hallados); };
      window.AloEncontrado = x => {
        const s = { hs: String(x.hs || ""), id: (x.estado || {}).id || "", de: (x.estado || {}).de || "", version: (x.estado || {}).version || "", encendiendo: (x.estado || {}).errcode === "ALO_ENCENDIENDO" };
        if (!/^https?:\/\//.test(s.hs) || b.hallados.some(h => h.hs === s.hs || (s.id && h.id === s.id))) return;
        b.hallados.push(s); b.oyentes.forEach(f => f(s));
      };
      window.AloBusquedaFin = terminar;
      setTimeout(() => terminar(-1), 20000);
      try { window.AloAndroid.buscarServidor(JSON.stringify({ primero: [Almacen.leer("servidor", "") || ""].concat((Almacen.leer("direcciones", {}) || {}).direcciones || []).filter(Boolean) })); } catch (e) { terminar(-1); }
    });
    return b.fin;
  }

  /* ---------- el login fácil ----------
     o = { panel, entrarCon(hs, datos) → entra con la sesión que dio el servidor, modo(m) → cambia de pantalla, usuario } */
  const enlace = (a, t) => `<button type="button" class="lg-modo" data-e="${a}">${t}</button>`;
  const oir = (p, acciones) => { p.onclick = e => { const b = e.target.closest("[data-e]"); if (b && acciones[b.dataset.e]) acciones[b.dataset.e](b); }; };
  const cartel = (titulo, texto, extra = "") => `<div class="le-caja"><b class="le-tit">${titulo}</b>${texto ? `<p>${texto}</p>` : ""}${extra}</div>`;
  const barra = av => (av > 0 ? `<span class="vista-progreso det le-barra"><i style="width:${Math.round(av * 100)}%"></i></span>` : '<span class="vista-progreso lenta le-barra"><i></i></span>');

  async function pintarPC(o) {
    const p = o.panel, hs = CFG.servidor, otras = enlace("clave", "Entrar con usuario y contraseña");
    let pedido = false, puesto = "";
    const poner = (marca, html) => { if (puesto !== marca) { puesto = marca; p.innerHTML = html; } };
    const acciones = {
      clave: () => o.modo("entrar"), crear: () => o.modo("crear"),
      reintentar: () => { puesto = ""; window.aloEncenderServidor(); poner("va", cartel("Encendiendo tu servidor…", "", barra(0))); },
      copiar: async b => { const t = await window.aloRegistros(); try { await navigator.clipboard.writeText(t); b.textContent = "Copiado ✓"; } catch (e) { b.textContent = "No se pudo copiar"; } },
      entrar: async b => {
        b.disabled = true; b.classList.add("va");
        let j = await window.aloEntrarPC(b.dataset.usuario);
        if (esCandado(j) && typeof window.aloEntrarPCCon !== "function") return o.modo("entrar"); /* ventana vieja: con la contraseña */
        if (esCandado(j)) { puesto = ""; j = await abrirCandado(p, j, k => window.aloEntrarPCCon(b.dataset.usuario, k), pintarCuentas); if (!j) return; Candado.recordar(j.tipoCandado, j.claveCandado).catch(() => {}); }
        if (j.error || !j.access_token) { puesto = ""; pintarCuentas(); return falla(j.error || "No se pudo entrar."); }
        o.entrarCon(hs, j).catch(e => falla(e.message));
      },
      nueva: () => claveNueva(o, cuentas, () => { puesto = ""; pintarCuentas(); })
    };
    const falla = t => { const x = $(".le-error", p); if (x) x.textContent = t; };
    oir(p, acciones);
    let cuentas = [];
    const pintarCuentas = () => {
      const ficha = c => `<button type="button" class="le-cuenta" data-e="entrar" data-usuario="${esc(c.usuario)}">${avatarHtml(o.usuario && o.usuario.usuario === c.usuario ? o.usuario : { nombre: c.nombre || c.usuario.slice(1) }, 54, { titulo: false, punto: false })}<span><b>${esc(c.nombre || c.usuario)}</b><small>${c.candado ? "Entrar con tu " + Candado.TIPOS[c.candado].toLowerCase() : "Entrar · estás en tu PC, no necesitas contraseña"}</small></span>${glifo("g-flecha", "")}</button>`;
      const primera = cuentas.find(c => o.usuario && c.usuario === o.usuario.usuario) || cuentas[0], resto = cuentas.filter(c => c !== primera);
      poner("cuentas", `${ficha(primera)}<div class="le-error" role="alert"></div>${resto.length ? `<details class="le-otras"><summary>No soy ${esc(primera.nombre || primera.usuario)}</summary>${resto.map(ficha).join("")}</details>` : ""}<div class="le-enlaces">${enlace("nueva", "Poner una contraseña nueva")}${otras}${enlace("crear", "Crear otra cuenta")}</div>`);
    };
    while (p.isConnected) {
      let e;
      try { e = await window.aloServidor(); } catch (er) { e = { estado: "apagado" }; }
      if (!p.isConnected) return;
      if (e.estado === "listo") {
        const r = await window.aloCuentasPC();
        if (!p.isConnected) return;
        if (r.cuentas && r.cuentas.length) { cuentas = r.cuentas; return pintarCuentas(); }
        if (r.cuentas) return o.modo("crear"); /* servidor nuevo: todavía no hay nadie */
        poner("sin-admin", cartel("Tu servidor está encendido", esc(r.error || ""), `<div class="le-enlaces">${otras}</div>`));
      } else if (e.estado === "encendiendo" && e.puerto && await conLlave("http://localhost:" + e.puerto)) {
        poner("llave", cartel("Tus chats están con llave 🔒", "Están cifrados, y este equipo perdió la llave. Se abren con tu código de rescate.", '<div class="le-botones"><button type="button" class="btn-aero" data-e="rescate">Escribir mi código</button></div>')); const b = $("[data-e=rescate]", p); if (b) b.onclick = ev => { ev.stopPropagation(); Candado.rescate("http://localhost:" + e.puerto); };
      } else if (e.estado === "encendiendo") {
        poner("va", cartel("Encendiendo tu servidor…", '<span class="le-av">Un momento.</span>', barra(e.avance > 0 ? e.avance : 0)));
        if (e.avance > 0) {
          $(".le-av", p).textContent = "Leyendo tus chats: " + Math.round(e.avance * 100) + " %";
          const b = $(".le-barra", p); if (!b.classList.contains("det")) b.outerHTML = barra(e.avance); else $("i", b).style.width = Math.round(e.avance * 100) + "%";
        }
      } else if (e.estado === "bajando") poner("baja", cartel("Bajando el servidor de Aló!…", "Faltaba el programa en este PC. Se baja solo, y tus chats siguen guardados.", barra(0)));
      else if (e.estado === "falla" && pedido) poner("falla", cartel("El servidor no parte", esc(e.falla || ""), `<div class="le-botones"><button type="button" class="btn-aero" data-e="reintentar">Probar de nuevo</button><button type="button" class="btn" data-e="copiar">Copiar qué pasó</button></div>`));
      else { poner("va", cartel("Encendiendo tu servidor…", '<span class="le-av">Un momento.</span>', barra(0))); if (!pedido) { pedido = true; window.aloEncenderServidor(); } }
      await espera(900);
    }
  }
  /* ¿está encendido, pero con los chats cerrados? (servidor/cofre.go) */
  const conLlave = hs => fetch(hs + "/_matrix/client/versions").then(r => r.json()).then(j => j.cofre === "cerrado", () => false);
  /* el candado de la cuenta (servidor/candado.go): se pide las veces que haga falta. null = se arrepintió */
  const esCandado = r => !!r && /^ALO_CANDADO/.test(r.errcode || "");
  async function abrirCandado(p, r, probar, volver) {
    let aviso = "", seguir = true;
    while (seguir) {
      p.innerHTML = `<div class="le-caja"><div class="cd-aqui"></div><p class="le-chica" role="alert">${esc(aviso)}</p><div class="le-enlaces"><button type="button" class="lg-modo" data-dejar>Volver</button></div><p class="le-chica">¿Lo olvidaste? En este PC: Inicio ▸ Aló! ▸ «Cambiar una contraseña» lo saca.</p></div>`;
      const dejar = new Promise(ok => { $("[data-dejar]", p).addEventListener("click", ev => { ev.stopPropagation(); ok(null); }); });
      const k = await Promise.race([Candado.pedir($(".cd-aqui", p), r.tipo || "pin", "Abre tu candado para entrar"), dejar]);
      if (!k) { seguir = false; break; }
      const n = await probar(k.clave);
      if (!esCandado(n)) return Object.assign(n, { tipoCandado: r.tipo, claveCandado: k.clave });
      r = n; aviso = n.errcode === "ALO_CANDADO_ESPERA" ? "Demasiados intentos. Espera " + n.segundos + " s." : "No es ese. Prueba de nuevo.";
    }
    volver();
    return null;
  }
  function claveNueva(o, cuentas, volver) {
    const p = o.panel, u = cuentas.find(c => o.usuario && c.usuario === o.usuario.usuario) || cuentas[0];
    p.innerHTML = `<form class="le-caja le-clave"><b class="le-tit">Contraseña nueva para ${esc(u.nombre || u.usuario)}</b><p>Solo la necesitas para entrar con usuario y contraseña en otro equipo. Tu usuario es <b>${esc(u.usuario.slice(1).split(":")[0])}</b>.</p>
      <div class="lg-fila"><input type="text" id="leClave" placeholder="6 caracteres o más" aria-label="Contraseña nueva" autocomplete="new-password" autocapitalize="none" spellcheck="false"></div>
      <div class="le-error" role="alert"></div><div class="le-botones"><button type="submit" class="btn-aero">Guardar y entrar</button><button type="button" class="btn" data-e="volver">Volver</button></div></form>`;
    $("#leClave", p).focus();
    oir(p, { volver });
    $("form", p).onsubmit = async ev => {
      ev.preventDefault();
      const c = $("#leClave", p).value, mal = t => { const x = $(".le-error", p); if (x) x.textContent = t; };
      if (c.length < 6) return mal("Tiene que tener 6 caracteres o más.");
      let r = await window.aloClaveNueva(u.usuario, c), k = "";
      if (esCandado(r)) { r = await abrirCandado(p, r, x => { k = x; return window.aloClaveNuevaCon(u.usuario, c, x); }, volver); if (!r) return; }
      if (r.error) return mal(r.error);
      const j = k ? await window.aloEntrarPCCon(u.usuario, k) : await window.aloEntrarPC(u.usuario);
      if (j.error) return mal(j.error);
      o.entrarCon(CFG.servidor, j).catch(e => mal(e.message));
    };
  }

  /* 0.9.5 · llegaste con el QR del PC (alo://entrar): se prueban todas las direcciones a la vez y se entra con la llave */
  function leerEnlace(t) {
    const m = /^alo:\/\/entrar\/?[#?](.+)$/.exec(t || ""); if (!m) return null;
    const q = new URLSearchParams(m[1]), llave = q.get("c") || "", dirs = (q.get("h") || "").split(",").filter(x => /^https?:\/\/[^\s"'<>]{3,120}$/.test(x)).slice(0, 4);
    return /^[A-Za-z0-9]{32}$/.test(llave) && dirs.length ? { llave, dirs } : null;
  }
  const tomarEnlace = () => { try { return enCelu() && typeof window.AloAndroid.enlacePendiente === "function" ? leerEnlace(window.AloAndroid.enlacePendiente()) : null; } catch (e) { return null; } };
  function pintarEnlace(o, x) {
    const p = o.panel, donde = x.dirs[0].replace(/^https?:\/\//, "");
    p._pidiendo = true;
    p.innerHTML = cartel("¿Entrar al Aló! de tu PC?", `Está en <b>${esc(donde)}</b>. Es el del código que acabas de escanear.`, '<div class="le-error" role="alert"></div><div class="le-botones"><button type="button" class="btn-aero grande" data-e="entrarQr">Entrar</button><button type="button" class="btn" data-e="noQr">No</button></div>');
    oir(p, {
      noQr: () => { p._pidiendo = false; o.modo("buscar"); },
      entrarQr: async b => {
        b.disabled = true; b.textContent = "Entrando…";
        const mal = t => { b.disabled = false; b.textContent = "Probar de nuevo"; $(".le-error", p).textContent = t; };
        const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
        let hs = "";
        try { hs = await Promise.any(x.dirs.map(d => fetch(d.replace(/\/$/, "") + "/_alo/estado", { signal: c.signal }).then(r => { if (!r.ok && r.status !== 503) throw new Error("no"); return d.replace(/\/$/, ""); }))); } catch (e) { /* ninguna */ } finally { clearTimeout(t); }
        if (!hs) return mal("Tu PC no contesta. Revisa que esté prendido, con Aló! abierto, y que este celu esté en el mismo WiFi.");
        try { await o.entrarLlave(hs, x.llave); } catch (e) { mal(e.status === 403 ? "Ese QR ya se usó o venció. En el PC toca «Otro código» y escanéalo de nuevo." : e.message || "No se pudo entrar."); }
      }
    });
  }

  /* el celu */
  async function pintarBuscar(o) {
    const conQr = tomarEnlace();
    window.AloEnlace = () => { const x = tomarEnlace(); if (x && o.panel.isConnected) pintarEnlace(o, x); };
    if (conQr) return pintarEnlace(o, conQr);
    const p = o.panel, hallados = [];
    const aqui = Motor.puede() ? `<button type="button" class="le-cuenta le-aqui" data-e="aqui"><span class="le-logo"><img src="img/logo-chico.svg" alt=""></span><span><b>Usar Aló! en este celu</b><small>Sin computador: conectas tus apps y listo</small></span>${glifo("g-flecha", "")}</button>` : "";
    const otras = `<div class="le-enlaces">${enlace("clave", "Entrar con usuario y contraseña")}${enlace("codigo", "Tengo un código de 6 números")}${enlace("direccion", "Escribir la dirección del servidor")}${enlace("solo", "Usar Aló! sin servidor")}</div>`;
    const usar = s => { Almacen.escribir("servidor", s.hs); };
    const pintarHallados = buscando => {
      p.innerHTML = aqui + hallados.map((s, i) => `<button type="button" class="le-cuenta" data-e="mio" data-n="${i}"><span class="le-logo"><img src="img/logo-chico.svg" alt=""></span><span><b>${s.de ? "El Aló! de " + esc(s.de) : "Un servidor de Aló!"}</b><small>${s.encendiendo ? "Se está encendiendo…" : "Es mío: entrar a mi cuenta"}</small></span>${glifo("g-flecha", "")}</button>`).join("") +
        `<div class="le-error" role="alert"></div>${buscando ? '<p class="le-chica">Buscando otros…</p>' : ""}<div class="le-enlaces">${enlace("crear", "No es mío: crear mi cuenta aquí")}</div><details class="le-otras"><summary>Otras formas de entrar</summary>${otras}</details>`;
    };
    const conServidor = f => () => { const s = hallados[0]; if (s) { usar(s); f(); } else if (Almacen.leer("servidor", "")) f(); else pedirDireccion(); };
    const pedirDireccion = () => {
      p.innerHTML = `<form class="le-caja"><b class="le-tit">Dirección del servidor</b><p>Sale en el PC: orbe de Aló! ▸ <b>Conectar mi celu</b>.</p><div class="lg-fila"><input type="text" id="leDir" inputmode="url" placeholder="Ej: 192.168.1.5:8008" aria-label="Dirección del servidor" autocapitalize="none" spellcheck="false" value="${esc(String(Almacen.leer("servidor", "") || "").replace(/^https?:\/\//, ""))}"></div><div class="le-botones"><button type="submit" class="btn-aero">Usar</button><button type="button" class="btn" data-e="buscar">Volver a buscar</button></div></form>`;
      $("form", p).onsubmit = ev => { ev.preventDefault(); const hs = Matrix.normalizar($("#leDir", p).value); if (hs) { Almacen.escribir("servidor", hs); o.modo("entrar"); } };
    };
    const ir = async () => {
      hallados.length = 0;
      p.innerHTML = aqui + cartel("Buscando el de tu PC…", "Miro en el WiFi si está tu PC. Son unos segundos.", barra(0)) + `<details class="le-otras"><summary>Otras formas de entrar</summary>${otras}</details>`;
      const l = await buscar(s => { hallados.push(s); if (p.isConnected && !p._pidiendo) pintarHallados(true); });
      if (!p.isConnected || p._pidiendo) return;
      if (hallados.length) return pintarHallados(false);
      p.innerHTML = aqui + cartel("No encontré el de tu PC en este WiFi", "", `<ol class="le-pasos"><li>El PC tiene que estar prendido y con Aló! abierto${l.redes === 0 ? ", y <b>este celu conectado al WiFi</b> (ahora no lo está)" : ""}.</li><li>Los dos en el <b>mismo WiFi</b> (no el de invitados).</li><li>Lo más fácil: en el PC, orbe de Aló! ▸ <b>Conectar mi celu</b>, y escanea ese QR con la cámara.</li><li>En el PC: orbe de Aló! ▸ <b>Conectar mi celu</b>. Ahí le das permiso en Windows.</li></ol>
        <div class="le-botones"><button type="button" class="btn-aero" data-e="buscar">Buscar de nuevo</button></div>`) + `<details class="le-otras"><summary>Otras formas de entrar</summary>${otras}</details>`;
    };
    /* pedir permiso: sale un número aquí y en el PC, y en el PC dices que sí */
    const mio = async b => {
      const s = hallados[+b.dataset.n], mal = t => { p._pidiendo = false; pintarHallados(false); $(".le-error", p).textContent = t; };
      if (!s) return;
      p._pidiendo = true; b.disabled = true; usar(s);
      let r;
      try { r = await Matrix.pedirEntrar(s.hs); }
      catch (e) { if (e.status === 403) { p._pidiendo = false; return o.modo("codigo"); } return mal(e.status === 404 ? "Ese servidor es de una versión anterior: abre Aló! en el PC para que se actualice." : e.codigo ? e.message : "El PC dejó de contestar. Prueba de nuevo."); }
      p.innerHTML = cartel("Mira tu PC", "Aló! te pregunta ahí si dejas entrar a este celu. Revisa que salga este número y toca <b>Sí</b>:", `<div class="le-numero" aria-label="Número ${esc(r.numero)}">${esc(r.numero)}</div>${barra(0)}<p class="le-chica">En el PC tiene que estar abierto Aló!, con tu cuenta.</p><div class="le-botones"><button type="button" class="btn" data-e="buscar">Cancelar</button></div>`);
      const fin = Date.now() + r.segundos * 1000, numero = $(".le-numero", p);
      while (numero.isConnected && Date.now() < fin + 3000) {
        await espera(1300);
        let q;
        try { q = await Matrix.esperarEntrar(s.hs, r.id); } catch (e) { continue; }
        if (!numero.isConnected) { p._pidiendo = false; return; }
        if (q.estado === "si") return o.entrarCon(s.hs, q).catch(e => mal(e.message));
        if (q.estado === "no") return mal("En el PC dijeron que no.");
        if (q.estado === "vencido") return mal("Se acabó el tiempo. Toca de nuevo.");
      }
      p._pidiendo = false;
    };
    oir(p, { mio, aqui: () => { p._pidiendo = true; Motor.pintarNuevo(Object.assign({}, o, { modo: m => { p._pidiendo = false; o.modo(m); } })); }, buscar: () => { p._pidiendo = false; ir(); }, direccion: pedirDireccion, solo: () => { Almacen.escribir("servidor", ""); o.modo("entrar"); }, clave: conServidor(() => o.modo("entrar")), codigo: conServidor(() => o.modo("codigo")), crear: conServidor(() => o.modo("crear")) });
    ir();
  }

  /* ---------- en el PC: «¿dejas entrar a este equipo?» ---------- */
  const vistos = new Set();
  async function vigilarPedidos() {
    if (!Matrix.sesion() || !Matrix.listo()) return;
    let r;
    try { r = await Matrix.alo("GET", "/_alo/entrar/pedidos"); } catch (e) { return; }
    const vivos = new Set((r.pedidos || []).map(x => x.id));
    vistos.forEach(id => { if (!vivos.has(id)) { vistos.delete(id); Ventanas.cerrar("entrar:" + id); } });
    (r.pedidos || []).forEach(x => { if (!vistos.has(x.id)) { vistos.add(x.id); preguntar(x); } });
  }
  function preguntar(x) {
    if (typeof window.aloTraer === "function") try { window.aloTraer(); } catch (e) { /* igual se ve al abrir Aló! */ }
    Sonido.tocar("conectar");
    Ventanas.abrir({ id: "entrar:" + x.id, titulo: "¿Dejas entrar a este equipo?", icono: glifo("g-cuentas", ""), ancho: 420, alto: 470, sinMax: true, redimensionable: false, contenido: cuerpo => {
      cuerpo.innerHTML = `<div class="le-pregunta"><b class="le-tit">${esc(x.equipo)} quiere entrar a tu cuenta</b><p>En ese equipo tiene que salir este mismo número:</p><div class="le-numero">${esc(x.numero)}</div>
        <p class="nota">Va a ver <b>todos tus chats</b>, también los de WhatsApp e Instagram. Si no eres tú quien lo está pidiendo, di que no.</p>
        <div class="le-botones"><button type="button" class="btn-aero" data-r="si">Sí, soy yo</button><button type="button" class="btn" data-r="no">No</button></div></div>`;
      cuerpo.addEventListener("click", async e => {
        const b = e.target.closest("[data-r]");
        if (!b) return;
        $$("button", cuerpo).forEach(y => { y.disabled = true; });
        const si = b.dataset.r === "si";
        const mandar = candado => Matrix.alo("POST", "/_alo/entrar/responder", { id: x.id, si, candado }).catch(er => { if (esCandado({ errcode: er.codigo })) return Object.assign({ errcode: er.codigo }, er.datos); throw er; });
        try {
          let r = await mandar("");
          if (esCandado(r)) { r = await abrirCandado($(".le-pregunta", cuerpo), r, mandar, () => Ventanas.cerrar("entrar:" + x.id)); if (!r) return; }
          if (si) App.toast({ titulo: "Listo", texto: x.equipo + " ya puede entrar." });
        } catch (er) { App.toast({ titulo: "No se pudo", texto: er.message }); }
        Ventanas.cerrar("entrar:" + x.id);
        if (si) Ventanas.cerrar("vincular");
      });
    } });
  }

  /* ---------- «Conectar mi celu» (en el PC): el permiso de Windows y los pasos ---------- */
  function guiaCelu(cuerpo, r = {}) {
    /* 0.9.5: un solo QR para todo: baja la app y entra sola. Lo de atrás del # no sale del celu (la página no lo manda a ninguna parte) */
    const apk = r.llave ? "https://nekrooslkkk.github.io/alo/celu.html#h=" + encodeURIComponent((r.direcciones || []).slice(0, 4).join(",")) + "&c=" + r.llave : "https://nekrooslkkk.github.io/alo/descargas/Alo.apk";
    let qr = "";
    try { qr = QR.svg(apk, { nivel: "L", tam: 190, etiqueta: "Código QR para entrar a Aló! en el celu" }); } catch (e) { /* sin QR: queda el enlace */ }
    if (r.llave && qr) {
      cuerpo.insertAdjacentHTML("afterbegin", `<div class="le-permiso" id="lePermiso" hidden></div><div class="le-unqr"><span class="le-qr">${qr}</span><div><b class="le-tit">Escanéalo con la cámara del celu</b><ol class="le-pasos"><li>Baja Aló! (si no la tienes).</li><li>Toca <b>Abrir Aló!</b> y listo: entra sola a tu cuenta.</li></ol><p class="nota">El celu tiene que estar en <b>este mismo WiFi</b>. Dura 30 minutos y sirve una vez: no se lo mandes a nadie, es la llave de tu cuenta.</p></div></div>`);
    } else
    cuerpo.insertAdjacentHTML("afterbegin", `<div class="le-permiso" id="lePermiso" hidden></div><ol class="le-pasos le-guia"><li><span>Pon el celu en <b>este mismo WiFi</b> y abre Aló!. <small>¿No lo tienes? Escanea este código para bajarlo.</small></span><span class="le-qr">${qr}</span></li><li>Te va a mostrar <b>tu Aló!</b>: tócalo.</li><li>Aquí te pregunto si lo dejas entrar. Dices que sí y listo.</li></ol>`);
    if (typeof window.aloCeluPuede !== "function" || !enPC()) return;
    const caja = $("#lePermiso", cuerpo);
    window.AloCeluPuede = puede => {
      if (!caja.isConnected || puede) return;
      caja.hidden = false;
      caja.innerHTML = `${glifo("g-info", "")}<span>Falta un permiso: Windows no deja que otros equipos lleguen a este PC. Es una sola vez, y vale solo para los de tu WiFi.</span><button type="button" class="btn-aero">Dar permiso</button>`;
      $("button", caja).onclick = e => { e.target.disabled = true; e.target.textContent = "Dile que sí a Windows…"; window.aloDejarCelu(); };
    };
    window.AloCeluListo = ok => {
      if (!caja.isConnected) return;
      caja.classList.toggle("ok", ok);
      caja.innerHTML = ok ? "<span>✓ Listo: tu celu ya puede llegar a este PC.</span>" : '<span>Windows no dio el permiso. Toca de nuevo y elige <b>Sí</b> en la ventana que aparece.</span><button type="button" class="btn-aero">Dar permiso</button>';
      const b = $("button", caja); if (b) b.onclick = () => { b.disabled = true; window.aloDejarCelu(); };
    };
    window.aloCeluPuede();
  }

  /* ---------- el iPhone (0.9.1) ----------
     1. en Safari: se explica cómo dejarla como app (Apple no permite que la instale un botón). El código viaja en la dirección, así la app
        ya abre conectándose;  2. adentro de la app: el código de 12 letras que sale en el PC, y listo. */
  const COMPARTIR = '<svg class="ip-ico" viewBox="0 0 24 24" aria-label="Compartir"><path d="M12 3v12M8 6.500 12 2.700l4 3.800M7.500 10H6a1.500 1.500 0 0 0-1.500 1.500v8A1.500 1.500 0 0 0 6 21h12a1.500 1.500 0 0 0 1.500-1.500v-8A1.500 1.500 0 0 0 18 10h-1.500" fill="none" stroke="#2f8cff" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const AGREGAR = '<svg class="ip-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.500" y="3.500" width="17" height="17" rx="4" fill="none" stroke="#fff" stroke-width="1.800"/><path d="M12 8v8M8 12h8" stroke="#fff" stroke-width="1.900" stroke-linecap="round"/></svg>';
  function pintarIphone(o) {
    const p = o.panel, deUrl = codigoDeUrl(), otras = `<details class="le-otras"><summary>Otras formas de entrar</summary><div class="le-enlaces">${enlace("clave", "Entrar con usuario y contraseña")}</div></details>`;
    const guardarEnLaDireccion = c => { /* para que la app de la pantalla de inicio abra con el código puesto */
      const abs = new URL("./?t=" + c, location.href).href, m = $('link[rel="manifest"]');
      history.replaceState(null, "", "?t=" + c);
      if (m) fetch(new URL("manifest.webmanifest", location.href)).then(r => r.json()).then(j => { const base = new URL("./", location.href).href; j.start_url = abs; j.scope = base; j.id = base; j.icons.forEach(i => { i.src = new URL(i.src, base).href; }); m.href = "data:application/manifest+json," + encodeURIComponent(JSON.stringify(j)); }).catch(() => {});
    };
    const instalar = () => {
      if (deUrl) guardarEnLaDireccion(deUrl);
      $("#login").classList.add("lg-iphone");
      p.innerHTML = `<div class="ip-guia"><div class="ip-tel" aria-hidden="true"><span class="ip-pant"><i class="ip-app"><img src="img/iconos/alo-ios-180.png" alt=""><b>Aló!</b></i>${Array.from({ length: 7 }, (_, i) => `<i class="ip-otra" style="--i:${i}"></i>`).join("")}</span></div>
        <b class="le-tit">Deja Aló! como app en tu iPhone</b>
        <ol class="ip-pasos"><li><span>1</span><div>Toca <b>Compartir</b> ${COMPARTIR}<small>Abajo en Safari. Si no lo ves, está en los tres puntitos.</small></div></li>
          <li><span>2</span><div>Baja y toca <b>Agregar a inicio</b> ${AGREGAR}<small>Si pregunta «Abrir como app», déjalo prendido.</small></div></li>
          <li><span>3</span><div>Abre <b>Aló!</b> desde tu pantalla de inicio<small>${deUrl ? "Se conecta sola con tu PC." : "Ahí pones el código que sale en tu PC."}</small></div></li></ol></div>
        <details class="le-otras"><summary>Prefiero usarla aquí en Safari</summary><p class="le-chica">Funciona igual, pero sin avisos y con las barras de Safari.</p><div class="le-enlaces">${enlace("aqui", "Seguir aquí")}${enlace("clave", "Entrar con usuario y contraseña")}</div></details>`;
      oir(p, { aqui: () => (deUrl.length === 12 ? ir(deUrl) : pedirCodigo()), clave: () => o.modo("entrar") });
    };
    const pedirCodigo = (c = "", mal = "") => {
      $("#login").classList.remove("lg-iphone");
      const v = Tunel.limpiar(c).replace(/(.{4})(?=.)/g, "$1-");
      p.innerHTML = `<form class="le-caja ip-cod"><b class="le-tit">Conecta con tu PC</b><p>En el PC: orbe de Aló! ▸ <b>Conectar mi celu</b> ▸ <b>iPhone</b>. Escribe el código que sale:</p>
        <input id="ipCodigo" class="ip-input" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="14" placeholder="XXXX-XXXX-XXXX" aria-label="Código del PC" value="${esc(v)}">
        <div class="le-error" role="alert">${esc(mal)}</div><div class="le-botones"><button class="btn-aero">Conectar</button></div></form>${otras}`;
      const i = $("#ipCodigo", p), f = $("form", p);
      i.oninput = () => { const fin = i.selectionStart === i.value.length, x = Tunel.limpiar(i.value).slice(0, 12).replace(/(.{4})(?=.)/g, "$1-"); if (i.value !== x) { i.value = x; if (fin) i.setSelectionRange(x.length, x.length); } if (Tunel.limpiar(x).length === 12) { i.blur(); ir(x); } };
      f.onsubmit = e => { e.preventDefault(); ir(i.value); };
      oir(p, { clave: () => o.modo("entrar") });
      if (!Tunel.esIphone()) i.focus(); /* iOS no abre el teclado solo */
    };
    let andando = false;
    const ir = async c => {
      if (andando) return; andando = true;
      const k = Cargas.crear({ de: "celu", a: "pc", vuelan: ["alo"], titulo: "Buscando tu PC", nota: "Se conectan directo, sin pasar por nadie." });
      p.innerHTML = ""; p.appendChild(k.el);
      try {
        const r = await Tunel.vincular(c, t => k.poner({ titulo: t }));
        history.replaceState(null, "", location.pathname); k.listo("¡Conectado!"); await espera(700); await o.entrarCon(Tunel.BASE, r);
        setTimeout(ofrecerAvisos, 2500);
      } catch (e) { pedirCodigo(c, e.message); } finally { andando = false; }
    };
    if (Tunel.esIphone() && !Tunel.instalada()) instalar(); else { pedirCodigo(deUrl); if (deUrl.length === 12) ir(deUrl); }
  }
  /* 0.9.6 · abriste el enlace de una invitación: tu nombre, una contraseña, y adentro. Con tu cuenta, no con la de quien te invitó */
  function pintarInvitado(o) {
    const p = o.panel, c = invDeUrl();
    if (Tunel.esIphone() && !Tunel.instalada() && !pintarInvitado.aqui) { /* en Safari la cuenta quedaría solo ahí: primero, como app */
      const m = $('link[rel="manifest"]'), abs = new URL("./?inv=" + c, location.href).href; if (m) fetch(new URL("manifest.webmanifest", location.href)).then(r => r.json()).then(j => { const base = new URL("./", location.href).href; j.start_url = abs; j.scope = base; j.id = base; j.icons.forEach(i => { i.src = new URL(i.src, base).href; }); m.href = "data:application/manifest+json," + encodeURIComponent(JSON.stringify(j)); }).catch(() => {});
      p.innerHTML = `<b class="le-tit">¡Te invitaron a Aló! 📞</b><ol class="ip-pasos"><li><span>1</span><div>Toca <b>Compartir</b> ${COMPARTIR}</div></li><li><span>2</span><div>Baja y toca <b>Agregar a inicio</b> ${AGREGAR}</div></li><li><span>3</span><div>Abre <b>Aló!</b> desde tu pantalla de inicio y escribe tu nombre</div></li></ol><div class="le-enlaces">${enlace("aqui", "Prefiero entrar aquí mismo")}</div>`;
      return oir(p, { aqui: () => { pintarInvitado.aqui = true; pintarInvitado(o); } });
    }
    p.innerHTML = `<form class="le-caja mt-nuevo"><b class="le-tit">¡Te invitaron a Aló! 📞</b><p>Escribe tu nombre y ya. Quedas con tu propia cuenta.</p><label class="campo">Tu nombre<input type="text" id="ivNombre" maxlength="40" autocomplete="name" required></label><label class="campo">Una contraseña<input type="password" id="ivClave" minlength="6" autocomplete="new-password" placeholder="6 caracteres o más" required></label><div class="le-error" role="alert"></div><div class="le-botones"><button type="submit" class="btn-aero grande">Entrar</button></div><p class="le-chica">Los mensajes viajan directo entre tu equipo y el de quien te invitó. Aló! no tiene servidores ni ve nada.</p></form><div class="le-enlaces">${enlace("clave", "Ya tengo cuenta")}</div>`;
    oir(p, { clave: () => { history.replaceState(null, "", location.pathname); o.modo("entrar"); } });
    $("form", p).onsubmit = async e => {
      e.preventDefault(); const f = $("form", p), nombre = $("#ivNombre", p).value.trim(), clave = $("#ivClave", p).value, mal = t => { $(".le-error", p).textContent = t; };
      if (nombre.length < 2) return mal("Escribe tu nombre."); if (clave.length < 6) return mal("La contraseña necesita 6 caracteres o más."); f.hidden = true;
      const k = Cargas.crear({ de: "celu", a: "pc", vuelan: ["alo"], titulo: "Tocando el timbre", nota: "Se conectan directo, sin pasar por nadie." }); p.appendChild(k.el);
      try { const r = await Tunel.vincular(c, t => k.poner({ titulo: t === "Buscando tu PC" ? "Tocando el timbre" : "Creando tu cuenta" }), { nombre, clave }); history.replaceState(null, "", location.pathname); k.listo("¡Adentro!"); await espera(600); await o.entrarCon(Tunel.BASE, r); if (r.invito) setTimeout(() => Matrix.chatCon(r.invito).then(id => { if (App._S.chats[id]) App.abrirChat(id); }).catch(() => {}), 2500); setTimeout(ofrecerAvisos, 6000); }
      catch (er) { k.el.remove(); f.hidden = false; mal(er.message); }
    };
    $("#ivNombre", p).focus();
  }
  /* recién conectada: los avisos se piden con un toque (iOS no deja de otra forma) */
  async function ofrecerAvisos() {
    if (!AvisosWeb.puede() || Notification.permission !== "default") return;
    while ($("#escritorio .ventana, .ps-capa")) await espera(1500); /* de a una cosa: primero lo que esté abierto */
    if (!Matrix.sesion()) return;
    Ventanas.abrir({ id: "avisos-web", titulo: "Que te avise", icono: glifo("g-info", ""), ancho: 380, alto: 330, sinMax: true, redimensionable: false, contenido: c => {
      c.innerHTML = `<div class="mt"><div class="ip-campana" aria-hidden="true"><img src="img/iconos/alo-ios-180.png" alt=""><span><b>Cami</b><small>¿Llegaste bien?</small></span></div><p class="mt-intro">Para que te lleguen los mensajes con Aló! cerrado. Van cifrados: nadie más los puede leer.</p><div class="le-error" role="alert"></div><div class="le-botones"><button type="button" class="btn-aero">Sí, avísame</button><button type="button" class="btn">Ahora no</button></div></div>`;
      const [si, no] = $$("button", c); no.onclick = () => Ventanas.cerrar("avisos-web");
      si.onclick = async () => { si.disabled = true; try { await AvisosWeb.activar(); si.textContent = "Listo ✓"; setTimeout(() => Ventanas.cerrar("avisos-web"), 900); } catch (e) { $(".le-error", c).textContent = e.message; si.disabled = false; } };
    } });
  }
  /* en el PC: el código para el iPhone, con su QR y avisando cuando ya entró */
  function guiaIphone(cuerpo) {
    let vivo = true;
    const pedir = async () => {
      cuerpo.innerHTML = '<p class="nota">Pidiendo un código…</p>';
      let r; try { r = await Matrix.alo("POST", "/_alo/tunel/parear", {}); } catch (e) { cuerpo.innerHTML = `<p class="nota">No se pudo: ${esc(e.message)}</p>`; return; }
      const dir = "https://nekrooslkkk.github.io/alo/#t=" + r.codigo.replace(/-/g, ""); let qr = ""; try { qr = QR.svg(dir, { nivel: "L", tam: 190, etiqueta: "Código QR para el iPhone" }); } catch (e) { /* queda el código escrito */ }
      cuerpo.innerHTML = `<div class="ip-pc"><div class="ip-qr">${qr}</div><ol class="le-pasos"><li>Apunta la <b>cámara del iPhone</b> a este código y abre el enlace.</li><li>Sigue los dos toques que salen ahí para dejarla <b>como app</b>.</li><li>Ábrela: se conecta sola. Si pide el código, es este:</li></ol></div>
        <div class="vc-codigo ip-largo" aria-label="Código">${r.codigo.split("-").map(esc).join("<span></span>")}</div>
        <p class="nota" id="ipEstado">Esperando al iPhone… El código dura 10 minutos y sirve una vez.</p>
        <p class="nota">Funciona <b>desde cualquier lado</b> mientras este PC esté prendido, no solo en tu WiFi. Los dos se conectan directo y cifrado, sin cuentas ni pagar nada.</p>
        <div class="pt-acciones"><button type="button" class="btn" data-otro>Otro código</button></div>`;
      $("[data-otro]", cuerpo).onclick = pedir;
      while (vivo && cuerpo.isConnected) {
        let e; try { e = await Matrix.alo("GET", "/_alo/tunel/parear?codigo=" + r.codigo); } catch (er) { await espera(3000); continue; }
        const x = $("#ipEstado", cuerpo); if (!x || !cuerpo.innerHTML.includes(esc(r.codigo.split("-")[0]))) return;
        if (e.estado === "listo") { Sonido.tocar("conectar"); cuerpo.innerHTML = `<div class="ip-ok"><img src="img/iconos/alo-ios-180.png" alt=""><h2>¡${esc(e.equipo.replace(" · app", ""))} conectado!</h2><p>Ya puedes guardar el celu en el bolsillo: tus chats van contigo.</p></div>`; return; }
        if (e.estado === "vencio") { x.innerHTML = "<b>El código venció.</b> Pide otro."; return; }
      }
    };
    pedir(); return () => { vivo = false; };
  }

  return { conTunel, guiaIphone, ofrecerAvisos, enPC, enCelu, modoInicial, ventanaVieja, avisarVentanaVieja, llegoExe, buscar, pintar: (modo, o) => (modo === "pc" ? pintarPC(o) : modo === "invitado" ? pintarInvitado(o) : modo === "iphone" ? pintarIphone(o) : pintarBuscar(o)), vigilarPedidos, guiaCelu };
})();
