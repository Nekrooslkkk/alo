/* ALÓ! · matrix.js — conexión REAL a un servidor (protocolo Matrix, abierto).
   El servidor puede ser el de Aló! (servidor/: el PC de la casa) o cualquier servidor Matrix (Synapse, etc.).
   - Cuentas: entrar, crear cuenta (con código de invitación si el servidor lo pide), salir.
   - Chats: cada sala es un chat; las salas de puentes (mautrix-whatsapp, -meta, -telegram) llevan el icono de su app
     (evento m.bridge). Las invitaciones a chats se aceptan solas, como en Messenger.
   - Escribiendo…, recibos de lectura, presencia (con el estado de Aló!: disponible, ocupado, ausente, invisible),
     tu imagen (emoji y fondo) y tu mensaje personal viajan en la presencia para que tus contactos los vean.
   Pendiente: cifrado de extremo a extremo (las salas cifradas muestran un aviso). */
"use strict";
const Matrix = (() => {
  const id = "matrix";
  let ses = null, corriendo = false, since = null, ctrl = null, directos = {}, cuentaDirectos = {};
  let reglasSilencio = {}, ignorados = {}, cargado = false;
  const inicioRed = {};        // cuándo llegó el primer chat de cada app (lo de antes es historial, no "solicitudes")
  const RECIENTE = 3 * 60 * 1000; // solo avisa mensajes de los últimos 3 minutos (lo demás es historial que trae el puente)
  const salas = {};
  const presencias = {};
  const uniendo = new Set();
  const txnPropias = new Set();
  const fotos = new Map(), sinBajar = new Set();
  const PROTOCOLOS = { whatsapp: "wa", instagram: "ig", telegram: "tg", facebook: "fb", messenger: "fb", email: "mail", imap: "mail", gmail: "mail" };
  /* la red también se sabe por el bot del puente (@instagrambot, @whatsappbot…): así nunca sale «Otra app» por un
     nombre de protocolo que cambió en una versión nueva del puente */
  const POR_BOT = { whatsapp: "wa", instagram: "ig", messenger: "fb", facebook: "fb", meta: "fb", telegram: "tg" };
  const redDeBot = uid => POR_BOT[(/^@([a-z]+?)(bot|_)/.exec(uid || "") || [])[1]] || null;
  const medios = new Map(); // mxc → blob url de fotos, audios y archivos ya bajados
  const A_MATRIX = { en_linea: "online", ausente: "unavailable", ocupado: "unavailable", desconectado: "offline" };

  /* "192.168.1.5:8008" → http://… (en la casa no hay certificado); "matrix.org" → https://… */
  function normalizar(servidor) {
    let hs = String(servidor || "").trim().replace(/\/+$/, "");
    if (!hs) return "";
    if (!/^https?:\/\//i.test(hs)) {
      const local = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(hs) || /:\d+$/.test(hs);
      hs = (local ? "http://" : "https://") + hs;
    }
    return hs;
  }
  /* desde una página https (GitHub Pages) el navegador no deja hablarle a un servidor http de la casa.
     En la APK y el .exe sí se puede (la app nativa lo permite), así que ahí no se bloquea. */
  const bloqueadoPorHttps = hs => !(window.ALO_CONFIG || {}).nativo && location.protocol === "https:" && /^http:/i.test(hs) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(hs);
  /* AbortSignal.timeout no existe en WebView viejos: se arma a mano */
  const limite = ms => { if (AbortSignal.timeout) return AbortSignal.timeout(ms); const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };

  async function api(metodo, ruta, cuerpo, opc = {}) {
    const base = opc.hs || ses.hs, token = opc.hs ? opc.token : ses.token;
    const r = await fetch(base + ruta, {
      method: metodo,
      headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}),
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: opc.signal
    });
    const datos = await (opc.avance && r.ok && r.body && r.body.getReader ? leerContando(r, opc.avance) : r.json()).catch(e => { if (opc.avance) throw e; return {}; });
    if (!r.ok) { const e = new Error(datos.error || ("Error " + r.status)); e.codigo = datos.errcode; e.status = r.status; e.datos = datos; throw e; }
    return datos;
  }

  /* lee la respuesta de a pedazos, contando cuánto va (el servidor dice al principio cuánto pesa) */
  async function leerContando(r, avance) {
    const total = Number(r.headers.get("X-Alo-Bytes")) || 0, l = r.body.getReader(), d = new TextDecoder(), t = [];
    let hecho = 0;
    avance(0, total);
    for (;;) { const { done, value } = await l.read(); if (done) break; hecho += value.length; t.push(d.decode(value, { stream: true })); avance(hecho, total); }
    t.push(d.decode());
    return JSON.parse(t.join(""));
  }

  async function descubrir(servidor) {
    const hs = normalizar(servidor);
    try {
      const r = await fetch(new URL("/.well-known/matrix/client", hs), { signal: limite(4000) });
      if (r.ok) { const j = await r.json(); const base = j && j["m.homeserver"] && j["m.homeserver"].base_url; if (base) return base.replace(/\/+$/, ""); }
    } catch (e) { /* sin .well-known: usamos la dirección tal cual */ }
    return hs;
  }

  /* ¿responde el servidor? → { ok, alo: { version, pide_invitacion, nombre } | null, motivo } */
  async function probar(servidor) {
    const hs = normalizar(servidor);
    if (!hs) return { ok: false, motivo: "sin-servidor" };
    if (bloqueadoPorHttps(hs)) return { ok: false, motivo: "https", hs };
    try {
      const r = await fetch(hs + "/_matrix/client/versions", { signal: limite(4500) });
      if (!r.ok) return { ok: false, motivo: "no-matrix", hs };
      let alo = null;
      try { const e = await fetch(hs + "/_alo/estado", { signal: limite(3000) }); if (e.ok) alo = await e.json(); } catch (e) { /* no es servidor de Aló!: igual sirve */ }
      return { ok: true, alo, hs };
    } catch (e) { return { ok: false, motivo: "sin-respuesta", hs }; }
  }

  function guardarSesion(datos, hs) {
    const vieja = Almacen.leer("matrix", null);
    ses = { hs, token: datos.access_token, usuario: datos.user_id, dispositivo: datos.device_id };
    Almacen.escribir("matrix", ses);
    /* la sesión anterior de este equipo ya no sirve: se cierra en el servidor */
    if (vieja && vieja.token && vieja.token !== ses.token && vieja.hs) api("POST", "/_matrix/client/v3/logout", {}, { hs: vieja.hs, token: vieja.token }).catch(() => {});
  }

  async function entrar(servidor, usuario, clave) {
    const hs = await descubrir(servidor);
    if (bloqueadoPorHttps(hs)) throw Object.assign(new Error("https"), { codigo: "ALO_HTTPS" });
    const datos = await api("POST", "/_matrix/client/v3/login", {
      type: "m.login.password", identifier: { type: "m.id.user", user: usuario.trim().replace(/^@/, "").split(":")[0] }, password: clave, initial_device_display_name: dispositivo()
    }, { hs });
    guardarSesion(datos, hs);
    arrancar();
    return Object.assign({ nombre: await nombrePropio() }, ses);
  }

  /* entrar con el código que mostró otro equipo donde ya entraste (sin usuario ni contraseña) */
  async function entrarConCodigo(servidor, codigo) {
    const hs = await descubrir(servidor);
    if (bloqueadoPorHttps(hs)) throw Object.assign(new Error("https"), { codigo: "ALO_HTTPS" });
    const datos = await api("POST", "/_alo/vincular/entrar", { codigo, equipo: dispositivo() }, { hs });
    guardarSesion(datos, hs);
    arrancar();
    return Object.assign({ nombre: await nombrePropio() }, ses);
  }

  /* 0.7.7 · entrar con la sesión que ya dio el servidor (desde su PC, o porque en el PC dijeron que sí) */
  async function entrarConDatos(servidor, datos) {
    const hs = normalizar(servidor);
    guardarSesion(datos, hs);
    if (Array.isArray(datos.direcciones)) Almacen.escribir("direcciones", { id: "", direcciones: datos.direcciones });
    arrancar();
    return Object.assign({ nombre: await nombrePropio() }, ses);
  }
  const equipo = () => { const m = /Android[^;]*;\s*([^;)]+?)(?:\s+Build|\))/.exec(navigator.userAgent); return dispositivo() + (m && !/^(K|wv)$/.test(m[1].trim()) ? " · " + m[1].trim() : ""); };
  const pedirEntrar = hs => api("POST", "/_alo/entrar/pedir", { equipo: equipo() }, { hs, signal: limite(8000) });
  const esperarEntrar = (hs, pedido) => api("POST", "/_alo/entrar/esperar", { id: pedido }, { hs, signal: limite(8000) });

  /* ---------- las direcciones de tu servidor: en la casa, afuera, o la nueva si el router se la cambió ----------
     Antes de mandarle tu sesión a otra dirección se comprueba que sea TU servidor: tiene que firmar un número al azar con la
     clave de esta sesión, que solo él conoce. Así un equipo ajeno del WiFi no puede hacerse pasar por él. */
  async function esElMio(hs) {
    if (!ses || !hs || bloqueadoPorHttps(hs) || !(crypto && crypto.subtle)) return false;
    try {
      const reto = Array.from(crypto.getRandomValues(new Uint8Array(24))).map(b => b.toString(16).padStart(2, "0")).join("");
      const r = await api("POST", "/_alo/soy-yo", { dispositivo: ses.dispositivo, reto }, { hs, signal: limite(4000) });
      const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(ses.token), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const f = Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("alo:" + reto)))).map(b => b.toString(16).padStart(2, "0")).join("");
      return r.firma === f;
    } catch (e) { return false; }
  }
  async function aprenderDirecciones() {
    try { const d = await api("GET", "/_alo/direcciones"); if (d.id) { Almacen.escribir("direcciones", { id: d.id, direcciones: d.direcciones || [] }); App.avisosCelu(); } } catch (e) { /* servidor de antes de la 0.7.7 */ }
  }
  async function otraDireccion() {
    const probar = async l => { const r = await Promise.all(l.map(async hs => (await esElMio(hs)) && hs)); return r.find(Boolean); };
    const d = Almacen.leer("direcciones", null) || {}, actual = ses.hs;
    let hs = await probar([...new Set((d.direcciones || []).filter(x => x !== actual))]);
    if (!hs && Entrada.enCelu() && Date.now() - (otraDireccion.busco || 0) > 60000) {
      otraDireccion.busco = Date.now();
      hs = await probar((await Entrada.buscar()).map(x => x.hs).filter(x => x !== actual));
    }
    if (!hs || !ses || ses.hs !== actual) return false;
    ses.hs = hs; Almacen.escribir("matrix", ses); Almacen.escribir("servidor", hs); App.avisosCelu();
    return true;
  }

  /* 0.9 · tu Aló! se mudó a otro servidor tuyo (el de este celu): misma sesión, mismos chats. Se parte de nuevo con él */
  function mudar(hs) { if (!ses) return; corriendo = false; if (ctrl) ctrl.abort(); Almacen.escribir("matrix", Object.assign({}, ses, { hs })); Almacen.escribir("direcciones", {}); setTimeout(() => location.reload(), 1600); }

  /* crear cuenta: primero pregunta qué pide el servidor (invitación o nada) y después la crea */
  async function crearCuenta(servidor, usuario, clave, invitacion) {
    const hs = await descubrir(servidor);
    if (bloqueadoPorHttps(hs)) throw Object.assign(new Error("https"), { codigo: "ALO_HTTPS" });
    const cuerpo = { username: usuario.trim().toLowerCase(), password: clave, initial_device_display_name: dispositivo() };
    let flujo = null;
    try { await api("POST", "/_matrix/client/v3/register", cuerpo, { hs }); } catch (e) {
      if (e.status !== 401 || !e.datos || !e.datos.flows) throw e;
      flujo = e.datos;
    }
    if (!flujo) throw new Error("El servidor respondió algo inesperado.");
    const etapas = (flujo.flows || []).map(f => (f.stages || [])[0]);
    const auth = etapas.includes("m.login.registration_token") ? { type: "m.login.registration_token", token: (invitacion || "").trim(), session: flujo.session }
      : etapas.includes("m.login.dummy") ? { type: "m.login.dummy", session: flujo.session } : null;
    if (!auth) throw new Error("Este servidor no deja crear cuentas desde aquí.");
    if (auth.type === "m.login.registration_token" && !auth.token) throw Object.assign(new Error("Este servidor pide un código de invitación."), { codigo: "ALO_INVITACION" });
    const datos = await api("POST", "/_matrix/client/v3/register", Object.assign(cuerpo, { auth }), { hs });
    guardarSesion(datos, hs);
    arrancar();
    return Object.assign({ nombre: await nombrePropio() }, ses);
  }

  const dispositivo = () => "Aló! " + ({ windows: "para Windows", android: "para Android" }[(window.ALO_CONFIG || {}).nativo] || "web");
  async function nombrePropio() {
    try { return (await api("GET", "/_matrix/client/v3/profile/" + encodeURIComponent(ses.usuario))).displayname || null; } catch (e) { return null; }
  }

  /* 0.9.12.1 · la memoria del equipo (js/memoria.js): los últimos mensajes de cada chat, tal como llegaron, cifrados. Desde la 0.9.12.4 también con el servidor en este mismo
     equipo: en un PC recién prendido demora en partir, y mientras tanto ya ves tus chats */
  const LINEA = 25, lineas = new Map(), porGuardar = new Set(); let relojMemoria = 0;
  const conMemoria = () => !!ses && Memoria.hay();
  function anotarMemoria(d, inicial) {
    if (!conMemoria()) return; const j = (d.rooms && d.rooms.join) || {}, hora = r => ((r.timeline && r.timeline.events || []).slice(-1)[0] || {}).origin_server_ts || 0;
    let l = Object.entries(j); if (inicial) l = l.sort((a, b) => hora(b[1]) - hora(a[1])).slice(0, Memoria.SALAS);
    l.forEach(([rid, r]) => { const v = inicial ? [] : lineas.get(rid) || [], ya = new Set(v.map(e => e.event_id)); lineas.set(rid, v.concat((r.timeline && r.timeline.events || []).filter(e => !ya.has(e.event_id))).slice(-LINEA)); porGuardar.add(rid); });
    if (!relojMemoria && (porGuardar.size || inicial)) relojMemoria = setTimeout(guardarMemoria, inicial ? 5000 : 3000);
  }
  async function guardarMemoria() {
    relojMemoria = 0; if (!conMemoria() || !cargado) return; const u = ses.usuario, l = [...porGuardar], cosas = [], fuera = []; porGuardar.clear();
    l.forEach(rid => { const s = salas[rid], v = lineas.get(rid) || []; if (!s || s.oculta || s.estados) { fuera.push("s:" + rid); return; } const t = (v[v.length - 1] || {}).origin_server_ts || s.creada || 0, c = App._S.chats["mx:" + rid]; cosas.push(["s:" + rid, t, { s: Object.assign({}, s, { previo: undefined, guardada: undefined }), l: v, n: (c && c.noLeidos) || 0 }]); });
    cosas.push(["general", Date.now(), { usuario: u, hasta: Date.now(), cuentaDirectos, directos, reglasSilencio, ignorados, redesMias: Almacen.leer("redesMias", []) }]);
    try { await Memoria.guardar(cosas); if (fuera.length) await Memoria.olvidar(fuera); } catch (e) { App.anotarError("guardar tus chats en este equipo: " + ((e && e.message) || e)); }
  }
  /* al abrir: primero lo guardado, al tiro; después el servidor pone al día lo que falte */
  async function recordar() {
    if (!conMemoria() || since || cargado) return; const u = ses.usuario, m = await Memoria.leer(u); if (!m || !m.salas.length || !ses || ses.usuario !== u || since) return;
    const g = m.general; cuentaDirectos = g.cuentaDirectos || {}; directos = g.directos || {}; reglasSilencio = g.reglasSilencio || {}; ignorados = g.ignorados || {};
      m.salas.forEach(x => { if (!salas[x.s.id]) salas[x.s.id] = Object.assign({}, x.s, { guardada: true }); }); let reloj = performance.now(); const tocados = new Set();
      for (const x of m.salas) {
        const s = salas[x.s.id], chat = "mx:" + x.s.id; if (!s || !s.guardada) continue;
        try { if (s.creada && s.puente) inicioRed[s.red] = Math.min(inicioRed[s.red] || Infinity, s.creada); publicarSala(s); lineas.set(s.id, x.l); x.l.map(e => aMensaje(s, e, true)).filter(Boolean).forEach(y => App.recibir(chat, y, { sinPintar: true, silencioso: true, sinAviso: true })); App.noLeidos(chat, x.n || 0); tocados.add(chat); } catch (e) { App.anotarError("recordar un chat: " + ((e && e.message) || e)); }
        if (performance.now() - reloj > 12) { await respiro(); if (!ses) return; reloj = performance.now(); }
      }
      App.tanda(tocados); cargado = true; App.yaCargo(true); App.recordado(g.hasta || 0);
  }

  function reanudar() {
    const s = Almacen.leer("matrix", null);
    if (s && s.token) { ses = s; arrancar(); return true; }
    return false;
  }

  async function salir() {
    corriendo = false;
    if (ctrl) ctrl.abort();
    if (ses && ses.token) { try { await api("POST", "/_matrix/client/v3/logout", {}); } catch (e) { /* ya no importa */ } }
    ses = null; since = null; clearTimeout(relojMemoria); relojMemoria = 0; lineas.clear(); porGuardar.clear(); Memoria.borrar().catch(() => {}); Almacen.escribir("porEnviar", []);
    if (typeof Tunel !== "undefined" && Tunel.enUso()) Tunel.olvidar(); /* la llave de la conexión directa era de esta sesión */
    Almacen.escribir("avisosWeb", false);
    Almacen.escribir("matrix", null);
    fotos.forEach(u => { if (u) URL.revokeObjectURL(u); }); fotos.clear();
    Object.keys(salas).forEach(k => delete salas[k]);
    App.quitarConector(id);
    App.conector(id, { ok: false, texto: "Desconectado" });
  }

  function arrancar() {
    if (corriendo) return;
    corriendo = true;
    App.conector(id, { ok: true, texto: "Conectando como " + ses.usuario + "…" });
    /* lo guardado se muestra primero; si se demora, no se espera */
    Promise.race([recordar(), new Promise(ok => setTimeout(ok, 3000))]).catch(e => App.anotarError("recordar tus chats: " + ((e && e.message) || e))).then(() => { if (corriendo) bucle(); });
    setTimeout(() => { if (corriendo) aprenderDirecciones(); }, 8000);
    if (!arrancar.t) arrancar.t = setInterval(() => { if (corriendo) aprenderDirecciones(); }, 3600000);
  }

  /* 0.9.14.1 · dormir entre intentos, pero que la señal despierte: volvió internet, o volviste a la app */
  let despierta = null, ultimaVez = 0, apuro = false;
  const dormir = ms => new Promise(ok => { const fin = () => { clearTimeout(t); despierta = null; ok(); }, t = setTimeout(fin, ms); despierta = fin; });
  const volvioLaSenal = () => { if (!corriendo) return; apuro = true; if (despierta) return despierta(); if (since && ctrl && ultimaVez && Date.now() - ultimaVez > 45000) { ultimaVez = Date.now(); ctrl.abort(); } /* la espera de antes quedó colgada de una conexión muerta. Una vez: la nueva también puede estar 30 s sin novedades */ };
  if (typeof window !== "undefined" && window.addEventListener) { window.addEventListener("online", volvioLaSenal); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") volvioLaSenal(); }); }
  async function bucle() {
    let espera = 1000, fallas = 0, sinConexion = 0;
    const filtro = JSON.stringify({ room: { timeline: { limit: 30 }, state: { lazy_load_members: true } } });
    while (corriendo && ses) {
      ctrl = new AbortController();
      /* 0.9.5 · con el PC apagado, el celu se quedaba minutos esperando sin decir nada. Antes de cargar (y después de una falla) se pregunta corto:
         ¿hay alguien? Y una espera normal (30 s) que pasa de 50 s también es una falla */
      let tarde = 0;
      try {
        if (!since || sinConexion) await fetch(ses.hs + "/_matrix/client/versions", { signal: limite(6000), cache: "no-store" }).catch(() => { throw new TypeError("no contesta"); });
        if (!corriendo) return;
        if (since) { const c = ctrl; tarde = setTimeout(() => c.abort(), 50000); }
        const q = "?timeout=" + (since ? 30000 : 0) + "&filter=" + encodeURIComponent(filtro) + (since ? "&since=" + encodeURIComponent(since) : "");
        const inicial = !since;
        const d = await api("GET", "/_matrix/client/v3/sync" + q, null, inicial ? { signal: ctrl.signal, avance: (h, t) => App.entrada({ fase: "trayendo", hecho: h, total: t }) } : { signal: ctrl.signal });
        if (inicial) { App.entrada({ fase: "ordenando" }); await new Promise(ok => setTimeout(ok, 30)); } /* que alcance a pintarse antes de ponerse a ordenar */
        clearTimeout(tarde); ultimaVez = Date.now();
        since = d.next_batch;
        await procesar(d, inicial);
        try { anotarMemoria(d, inicial); } catch (e) { App.anotarError("memoria: " + ((e && e.message) || e)); }
        if (inicial || sinConexion) { sinBajar.forEach(m => fotos.delete(m)); sinBajar.clear(); setTimeout(App.volvio, 0); }
        if (d["cl.alo"]) App.novedadServidor(d["cl.alo"], inicial);
        if (inicial || espera > 1000) App.conector(id, { ok: true, texto: "Conectado como " + ses.usuario + " · " + Object.keys(salas).length + " chats" });
        espera = 1000; fallas = 0; sinConexion = 0;
      } catch (e) {
        clearTimeout(tarde);
        if (!corriendo) return;
        if (e.name === "AbortError") e = new TypeError("se demoró demasiado");
        if (e.codigo === "M_UNKNOWN_TOKEN") { App.conector(id, { ok: false, texto: "La sesión expiró: vuelve a entrar." }); corriendo = false; Almacen.escribir("matrix", null); Memoria.borrar().catch(() => {}); if (App.sesionExpirada) App.sesionExpirada(); return; }
        /* Aló! para Windows con el servidor en el mismo PC: si no responde es que está partiendo; se enciende y se reintenta al tiro */
        const enCelu = Motor.enUso(), local = enCelu || ((window.ALO_CONFIG || {}).servidorLocal && /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(ses.hs));
        if (enCelu) Motor.despertar();
        if (local && typeof window.aloEncenderServidor === "function" && Date.now() - (bucle.encendido || 0) > 15000) { bucle.encendido = Date.now(); try { window.aloEncenderServidor(); } catch (er) { /* sin .exe */ } }
        const leyendo = e.codigo === "ALO_ENCENDIENDO", av = leyendo && e.datos && e.datos.avance > 0 ? " " + Math.round(e.datos.avance * 100) + " %" : "";
        App.entrada({ fase: leyendo ? "encendiendo" : !local && sinConexion >= 1 ? "nadie" : "buscando", hecho: leyendo ? Math.round((e.datos.avance || 0) * 100) : 0, total: leyendo ? 100 : 0 });
        App.conector(id, { ok: false, cargando: true, fallas: ++sinConexion, local, texto: leyendo ? "Tu servidor se está encendiendo" + (av ? ": leyendo tus chats," + av : "…") : local ? "Encendiendo el servidor de este PC…" : "Buscando tu servidor… (se reintenta solo)" });
        if (leyendo && e.datos && e.datos.cofre === "cerrado") { App.conector(id, { ok: false, cargando: true, fallas: sinConexion, local, texto: "Tus chats están con llave: falta tu código de rescate" }); if (e.datos.aqui) Candado.cerradoConLlave(ses.hs); await new Promise(r => setTimeout(r, 3000)); continue; }
        if (leyendo) { await new Promise(r => setTimeout(r, 1200)); continue; }
        /* no contesta por esta dirección: ¿estará en otra? (saliste de la casa, volviste, o el router le cambió el número) */
        if (!local && e instanceof TypeError && ++fallas % 3 === 2 && await otraDireccion()) { espera = 1000; continue; }
        await dormir(local ? Math.min(espera, 1500) : espera);
        espera = apuro ? 1000 : Math.min(espera * 2, local ? 4000 : 30000); apuro = false; /* recién volvió la señal: el WiFi puede demorar un par de segundos más, y se insiste seguido */
      }
    }
  }

  /* 0.9.5 · suelta el hilo un momento: que alcancen a pasar tus clics y a dibujarse las cosas entre un chat y el siguiente */
  const respiro = () => (window.scheduler && scheduler.yield ? scheduler.yield() : new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => ok(); c.port2.postMessage(0); }));
  async function procesar(d, inicial) {
    const cuenta = (d.account_data && d.account_data.events) || [];
    const md = cuenta.find(e => e.type === "m.direct");
    if (md) { cuentaDirectos = md.content || {}; directos = {}; Object.entries(cuentaDirectos).forEach(([u, rs]) => (rs || []).forEach(r => { directos[r] = u; })); }
    /* silenciados con reglas de avisos (lo que usan Element y otros) */
    const pr = cuenta.find(e => e.type === "m.push_rules");
    if (pr) {
      reglasSilencio = {};
      (((pr.content || {}).global || {}).room || []).forEach(x => {
        if (x && x.enabled !== false && !(x.actions || []).some(a => a === "notify")) reglasSilencio[x.rule_id] = true;
      });
    }
    const un = cuenta.find(e => e.type === "cl.alo.uniones"); if (un) setTimeout(() => Unir.deCuenta(un.content), 0);
    const ig = cuenta.find(e => e.type === "m.ignored_user_list");
    if (ig) ignorados = (ig.content && ig.content.ignored_users) || {};
    (d.presence && d.presence.events || []).forEach(e => { presencias[e.sender] = e.content || {}; historiasAlo(e.sender); });
    const unidas = (d.rooms && d.rooms.join) || {};
    const porRed = {}; /* cuántos chats y mensajes llegaron de cada app en esta vuelta */
    const deEstados = []; /* los estados van al final: primero hay que conocer los chats, para calzar cada estado con su persona */
    const tocados = new Set();
    let reloj = performance.now();
    const unaSala = (rid, r) => {
      const nueva = !salas[rid];
      const s = salas[rid] || (salas[rid] = { id: rid, miembros: {}, nombre: null, avatar: null, red: "alo", heroes: [], cifrada: false, otro: null,
        tags: {}, mute: 0, puente: null, creada: 0, espacio: false, aceptada: false, mios: 0, tema: "", estados: false });
      const linea = (r.timeline && r.timeline.events) || [];
      /* lo que estaba guardado en este equipo se pone al día con lo que dice el servidor */
      const guardada = s.guardada && inicial; if (guardada) { delete s.guardada; s.previo = undefined; Object.assign(s, { tags: {}, mute: 0, mios: 0, marcada: false }); }
      /* desde dónde pedir lo más viejo («Ver mensajes anteriores»): se anota la primera vez que se ve la sala */
      if (s.previo === undefined && r.timeline) s.previo = r.timeline.limited && r.timeline.prev_batch ? r.timeline.prev_batch : null;
      const estado = (r.state && r.state.events || []).concat(linea.filter(e => e.state_key !== undefined));
      estado.forEach(e => aplicarEstado(s, e));
      ((r.account_data && r.account_data.events) || []).forEach(e => datoSala(s, e));
      if (r.summary && r.summary["m.heroes"]) s.heroes = r.summary["m.heroes"];
      const g = gentes(s); s.otro = directos[rid] || (s.heroes.length === 1 ? s.heroes[0] : s.puente && s.puente.tipo === "dm" && g.length === 1 ? g[0] : null);
      if (s.creada && s.puente) inicioRed[s.red] = Math.min(inicioRed[s.red] || Infinity, s.creada);
      /* la sala de control de un puente (solo tú y su bot) no es un chat: no se muestra */
      const gente = Object.keys(s.miembros).filter(u => u !== ses.usuario && ["join", "invite"].includes(s.miembros[u].membresia));
      s.oculta = gente.length > 0 && gente.every(u => typeof Puentes !== "undefined" && Puentes.esBot(u));
      if (s.oculta) { App.quitarChat("mx:" + rid); return; }
      /* los estados de WhatsApp llegan a una sala aparte: van a Estados, no a la lista de chats */
      s.estados = !!((s.puente && s.puente.canal === "status@broadcast") || s.tags["cl.alo.estados"]);
      if (s.estados) { App.quitarChat("mx:" + rid); deEstados.push(() => { linea.forEach(e => estadoDeWhatsApp(s, e)); if (r.timeline && r.timeline.limited && r.timeline.prev_batch) estadosDelDia(s, r.timeline.prev_batch); }); return; }
      linea.forEach(e => { if (e.sender === ses.usuario && (e.type === "m.room.message" || e.type === "m.sticker")) s.mios++; });
      if (!inicial) { const x = porRed[s.red] || (porRed[s.red] = { salas: 0, msjs: 0 }); if (nueva) x.salas++; x.msjs += linea.filter(e => e.type === "m.room.message" || e.type === "m.sticker").length; }
      publicarSala(s);
      /* llegó la comunidad: sus grupos se vuelven a pintar con su nombre y su foto */
      if (tipoSala(s) === "comunidad" && s.puente) Object.values(salas).forEach(x => { if (x !== s && x.puente && x.puente.comunidad && x.puente.comunidad.id === s.puente.canal && !x.oculta && !x.estados) publicarSala(x); });
      const chat = "mx:" + rid, callada = callado(s);
      if (guardada && linea.length) App.empalmar(chat, linea.map(e => e.event_id)); /* si pasaron muchos mensajes entremedio, queda lo nuevo y «Ver anteriores» trae el resto */
      /* llamadas Aló! a Aló!: las señales (m.call.*) del otro van a la ventana de llamada, no al chat */
      if (!inicial) linea.forEach(e => { if (/^m\.call\./.test(e.type) && e.sender !== ses.usuario && Date.now() - (e.origin_server_ts || 0) < 90000) App.senalLlamada("mx:" + rid, e); });
      const nuevos = linea.map(e => aMensaje(s, e, inicial)).filter(Boolean);
      /* avisa solo lo que de verdad es nuevo: no el historial que trae el puente, ni lo archivado o silenciado */
      if (nuevos.length) tocados.add(chat);
      nuevos.forEach(m => App.recibir(chat, m, { sinPintar: true, silencioso: inicial || nueva, sinAviso: callada || ignorados[m.de] || Date.now() - m.t > RECIENTE }));
      /* lo no leído lo cuenta el servidor: al entrar, en chats nuevos y cuando lo leíste en otro lado (el celu) */
      const leidoAfuera = ((r.ephemeral && r.ephemeral.events) || []).some(e => e.type === "m.receipt" && Object.values(e.content || {}).some(x => x && x["m.read"] && x["m.read"][ses.usuario]));
      if (r.unread_notifications && (inicial || nueva || leidoAfuera)) App.noLeidos(chat, r.unread_notifications.notification_count || 0, !inicial && !nueva);
      const tecleando = (r.ephemeral && r.ephemeral.events || []).find(e => e.type === "m.typing");
      if (tecleando) {
        const otros = (tecleando.content.user_ids || []).filter(u => u !== ses.usuario);
        App.escribiendo(chat, otros.length > 0, otros.map(nombreDe(s)).join(", "));
      }
    };
    for (const [rid, r] of Object.entries(unidas)) {
      try { unaSala(rid, r); } catch (e) { App.anotarError("leer un chat: " + ((e && e.message) || e)); } /* uno malo no se lleva a los demás */
      if (performance.now() - reloj > 10) { if (tocados.size > 40) { App.tanda(new Set(tocados)); tocados.clear(); } await respiro(); if (!ses) return; reloj = performance.now(); }
    }
    if (inicial) Object.values(salas).forEach(s => { if (s.guardada) { delete salas[s.id]; App.quitarChat("mx:" + s.id); Memoria.olvidar(["s:" + s.id]).catch(() => {}); } }); /* ya no estás en ese chat */
    App.tanda(tocados);
    deEstados.forEach(f => f());
    /* la presencia cambió: se repinta a quien corresponda */
    if (!inicial) (d.presence && d.presence.events || []).forEach(e => Object.values(salas).forEach(s => { if (s.otro === e.sender && !s.estados && !s.oculta) publicarSala(s); }));
    /* las reglas de silencio cambiaron: se repintan todos */
    if (pr && !inicial) Object.values(salas).forEach(s => { if (!s.estados && !s.oculta) publicarSala(s); });
    /* invitaciones: se aceptan solas (Messenger no preguntaba si querías chatear) */
    Object.entries((d.rooms && d.rooms.invite) || {}).forEach(([rid, r]) => aceptar(rid, r));
    Object.keys((d.rooms && d.rooms.leave) || {}).forEach(rid => { delete salas[rid]; App.quitarChat("mx:" + rid); });
    if (inicial) { cargado = true; App.yaCargo(); } else App.llegando(porRed);
  }

  /* datos de la sala que son solo tuyos: archivado/fijado (m.tag), silenciado (com.beeper.mute) y solicitudes aceptadas */
  function datoSala(s, e) {
    const c = e.content || {};
    if (e.type === "m.tag") s.tags = c.tags || {};
    else if (e.type === "com.beeper.mute") s.mute = Number(c.muted_until) || 0;
    else if (e.type === "cl.alo.aceptada") s.aceptada = c.aceptada !== false;
    else if (e.type === "cl.alo.aspecto") s.aspecto = c;
    else if (e.type === "m.marked_unread" || e.type === "com.famedly.marked_unread") s.marcada = !!c.unread;
  }
  const silenciada = s => s.mute === -1 || s.mute > Date.now() || !!reglasSilencio[s.id];
  const callado = s => silenciada(s) || !!s.tags["m.lowpriority"] || s.estados || esSolicitud(s);

  /* ¿qué es este chat? persona (dm), grupo o comunidad (el "espacio" que agrupa grupos de WhatsApp) */
  function tipoSala(s) {
    if (s.espacio || (s.puente && s.puente.tipo === "space")) return "comunidad";
    if (s.puente) return s.puente.tipo === "dm" || (!s.puente.tipo && s.otro) ? "dm" : "grupo";
    if (s.otro) return "dm";
    const n = Object.values(s.miembros).filter(m => m.membresia === "join" || m.membresia === "invite").length;
    return n > 2 ? "grupo" : "dm";
  }
  /* solicitudes: lo que la app marca como solicitud (Instagram, Messenger) y, en WhatsApp, los chats NUEVOS de números
     que no están en tus contactos (salen con "~" como en WhatsApp) donde todavía no escribes. Nunca grupos, nunca el
     historial del principio (ahí los nombres todavía se están cargando) */
  function esSolicitud(s) {
    if (s.aceptada || s.estados || tipoSala(s) !== "dm") return false;
    if (s.puente && s.puente.solicitud) return true;
    if (s.red !== "wa" || s.mios > 0) return false;
    const otro = s.otro && s.miembros[s.otro];
    const nombre = s.nombre || (otro && otro.nombre) || "";
    if (!/^~/.test(nombre)) return false;
    const inicio = inicioRed.wa;
    return !!(s.creada && inicio && s.creada - inicio > 30 * 60 * 1000);
  }

  /* un estado de WhatsApp (la sala "status@broadcast"): se lo pasa a Estados como historia de esa persona */
  const diag = { estados: 0, estadosViejos: 0 };
  /* la conexión trae solo los últimos 30: con muchos contactos, eso es media tarde. Aquí se traen todos los de las últimas 24 h */
  async function estadosDelDia(s, desde) {
    try {
      for (let vuelta = 0; desde && vuelta < 12; vuelta++) {
        const r = await api("GET", "/_matrix/client/v3/rooms/" + encodeURIComponent(s.id) + "/messages?dir=b&limit=60&from=" + encodeURIComponent(desde)), l = r.chunk || [];
        l.forEach(e => { if (e.state_key === undefined) estadoDeWhatsApp(s, e); });
        if (!l.length || Date.now() - (l[l.length - 1].origin_server_ts || 0) > 24 * 3600 * 1000) return;
        desde = r.end;
      }
    } catch (e) { App.anotarError("estados de WhatsApp: " + e.message); }
  }
  function estadoDeWhatsApp(s, e) {
    if (e.type !== "m.room.message" || !e.content || !e.content.msgtype) return;
    diag.estados++;
    if (Date.now() - (e.origin_server_ts || 0) > 24 * 3600 * 1000) diag.estadosViejos++;
    if (e.unsigned && e.unsigned.redacted_because) return App.quitarHistoria(e.event_id);
    const c = e.content, t = e.origin_server_ts || Date.now(), mia = e.sender === ses.usuario;
    if (Date.now() - t > 24 * 3600 * 1000) return;
    const dm = Object.values(salas).find(x => x.otro === e.sender && !x.estados && !x.oculta);
    const h = { id: e.event_id, t, red: "wa", sala: s.id, evento: e.event_id, redes: ["wa"] };
    if ((c.msgtype === "m.image" || c.msgtype === "m.video") && c.url) {
      h.mxc = c.url; h.tipoMedio = c.msgtype === "m.video" ? "video" : "imagen";
      h.texto = c.filename && c.body && c.body !== c.filename ? c.body : "";
    } else h.texto = textoDe(c);
    if (mia) return App.miHistoriaRecibida(h, e.unsigned && e.unsigned.transaction_id);
    const nombre = nombreDe(s)(e.sender).replace(/^~\s*/, "");
    App.historiaRecibida({ contacto: dm ? "mx:" + dm.id : "mxp:" + e.sender, persona: "mx:" + e.sender, nombre, red: "wa", foto: null }, h);
  }

  /* 0.9.1 · los estados de Aló!: viajan en la presencia de cada persona (servidor/api.go ▸ ponerHistorias) */
  function historiasAlo(quien) {
    const l = (presencias[quien] || {})["cl.alo.historias"], lista = (Array.isArray(l) ? l : []).filter(h => h && h.id && h.t && Date.now() - h.t < 86400000)
      .map(h => ({ id: String(h.id), t: +h.t, red: "alo", redes: ["alo"], texto: String(h.texto || ""), fondo: FONDO_OK.test(h.fondo || "") ? h.fondo : "f9", emoji: String(h.emoji || "").slice(0, 16), mxc: /^mxc:/.test(h.mxc || "") ? h.mxc : "", tipoMedio: h.mxc ? "imagen" : "" }));
    if (quien === ses.usuario) return lista.forEach(h => App.miHistoriaRecibida(h));
    const dm = Object.values(salas).find(x => x.otro === quien && !x.estados && !x.oculta && tipoSala(x) === "dm");
    if (dm || lista.length) App.historiasAlo({ contacto: dm ? "mx:" + dm.id : "mxp:" + quien, persona: "mx:" + quien, nombre: dm ? nombreSala(dm) : quien.replace(/^@/, "").split(":")[0], usuario: "", red: "alo", foto: "" }, lista);
  }
  async function publicarEstadoAlo(h) {
    if (h.foto && !h.mxcAlo) h.mxcAlo = await subir(new File([await (await fetch(h.foto)).blob()], "estado.jpg", { type: "image/jpeg" }));
    await historiasMias(App.misHistoriasAlo(h)); return "";
  }
  const historiasMias = l => api("PUT", "/_alo/historias/mias", { historias: l.map(h => ({ id: h.id, t: h.t, mxc: h.mxcAlo || "", texto: h.texto || "", fondo: h.fondo || "", emoji: h.emoji || "" })) });

  /* 0.7.5 · historias de Instagram (las trae el puente, ver servidor/historias.go): cada persona se calza con su chat por su
     usuario de Matrix; las fotos y videos pasan por tu servidor (la app nunca le habla directo a Instagram) */
  function historiasDeRed(red, lista) {
    if (!ses) return 0;
    const medio = u => (u ? ses.hs + "/_alo/historias/medio?u=" + encodeURIComponent(u) + "&access_token=" + encodeURIComponent(ses.token) : "");
    const ids = new Set();
    (lista || []).forEach(p => {
      const dm = p.mxid && Object.values(salas).find(x => x.otro === p.mxid && !x.estados && !x.oculta && tipoSala(x) === "dm");
      const info = { contacto: dm ? "mx:" + dm.id : p.mxid ? "mxp:" + p.mxid : red + "p:" + p.pk, persona: "mx:" + (p.mxid || red + ":" + p.pk),
        nombre: p.nombre || p.usuario || "Alguien", usuario: p.usuario || "", red, foto: medio(p.foto) };
      (p.items || []).forEach(it => {
        if (!it || !it.url || !it.t) return;
        const h = { id: red + ":" + it.id, t: it.t, red, redes: [red], deRed: true, tipoMedio: it.tipo === "video" ? "video" : "imagen" };
        if (h.tipoMedio === "video") { h.video = medio(it.url); h.miniatura = medio(it.miniatura); } else h.foto = medio(it.url);
        ids.add(h.id);
        if (p.mia) { h.vistas = it.vistas || 0; App.miHistoriaRecibida(h); } else App.historiaRecibida(info, h);
      });
    });
    App.limpiarHistorias(red, ids);
    return ids.size;
  }

  async function aceptar(rid, r) {
    if (uniendo.has(rid)) return;
    uniendo.add(rid);
    try {
      const mio = (r.invite_state && r.invite_state.events || []).find(e => e.type === "m.room.member" && e.state_key === ses.usuario);
      await api("POST", "/_matrix/client/v3/rooms/" + encodeURIComponent(rid) + "/join", {});
      if (mio && mio.content && mio.content.is_direct && mio.sender) await marcarDirecto(mio.sender, rid);
    } catch (e) { /* si falla, vuelve a llegar la invitación en el próximo sync */ uniendo.delete(rid); }
  }

  async function marcarDirecto(usuario, rid) {
    const lista = new Set(cuentaDirectos[usuario] || []);
    directos[rid] = usuario;
    if (lista.has(rid)) return;
    lista.add(rid);
    cuentaDirectos = Object.assign({}, cuentaDirectos, { [usuario]: Array.from(lista) });
    await api("PUT", "/_matrix/client/v3/user/" + encodeURIComponent(ses.usuario) + "/account_data/m.direct", cuentaDirectos).catch(() => {});
  }

  function aplicarEstado(s, e) {
    const c = e.content || {};
    if (e.type === "m.room.name") s.nombre = c.name || null;
    else if (e.type === "m.room.avatar") s.avatar = c.url || null;
    else if (e.type === "m.room.encryption") s.cifrada = true;
    else if (e.type === "m.room.create") { s.creada = e.origin_server_ts || 0; s.espacio = c.type === "m.space"; }
    else if (e.type === "m.room.topic") s.tema = c.topic || "";
    else if (e.type === "m.room.member") s.miembros[e.state_key] = { nombre: c.displayname || null, avatar: c.avatar_url || null, membresia: c.membership };
    else if (e.type === "io.element.functional_members") s.servicio = c.service_members || [];
    else if (e.type === "m.bridge" || e.type === "uk.half-shot.bridge") {
      s.bot = c.bridgebot || s.bot;
      const p = ((c.protocol && c.protocol.id) || "").toLowerCase();
      s.red = redDeBot(c.bridgebot) || PROTOCOLOS[p] || (p ? "otro" : "alo");
      const canal = c.channel || {}, n = c.network;
      s.puente = { canal: String(canal.id || ""), tipo: c["com.beeper.room_type.v2"] || c["com.beeper.room_type"] || "",
        solicitud: !!canal["com.beeper.message_request"], bloqueado: !!canal["com.beeper.user_blocked"],
        comunidad: n && n.id ? { id: String(n.id), nombre: String(n.displayname || "Comunidad"), avatar: n.avatar_url || "" } : null };
    }
  }

  const nombreDe = s => u => (s.miembros[u] && s.miembros[u].nombre) || u.replace(/^@/, "").split(":")[0];

  /* la gente de un chat: sin ti, y sin el robot del puente (está en todas las salas, y no es nadie) */
  const gentes = s => s.heroes.filter(u => u !== ses.usuario && u !== s.bot && !(s.servicio || []).includes(u));
  function nombreSala(s) {
    if (s.nombre) return s.nombre;
    /* 0.9.14.1 · cuando el puente crea dos chats con la misma persona a la vez, a uno le puede faltar el nombre: se veía «Ana, WhatsApp bridge bot» */
    const g = gentes(s), otros = g.length ? g : s.heroes.filter(u => u !== ses.usuario);
    if (otros.length) return otros.map(nombreDe(s)).join(", ");
    return "Sala sin nombre";
  }

  const FONDO_OK = /^f([1-9]|10)$/;
  function publicarSala(s) {
    const otro = s.otro && s.miembros[s.otro];
    const mxc = s.avatar || (otro && otro.avatar) || null;
    const p = (s.otro && presencias[s.otro]) || null;
    const estado = (p && ESTADOS[p["cl.alo.estado"]] && p.presence !== "offline" ? p["cl.alo.estado"] : null) ||
      ({ online: "en_linea", unavailable: "ausente", offline: "desconectado" }[p && p.presence]) || (s.red === "alo" ? "desconectado" : "en_linea");
    const mensaje = s.cifrada ? "🔒 Sala cifrada" : (p && p.status_msg) || (s.red === "alo" ? "" : (REDES[s.red] || REDES.otro).nombre + " · vía puente");
    const tipo = tipoSala(s), crudo = nombreSala(s);
    const c = {
      id: "mx:" + s.id, persona: "mx:" + (s.otro || s.id), red: s.red, con: id, nombre: crudo.replace(/^~\s*/, ""), estado, usuario: s.otro || "",
      mensaje: s.tema && tipo !== "dm" ? s.tema : mensaje, fondo: (p && FONDO_OK.test(p["cl.alo.fondo"] || "") && p["cl.alo.fondo"]) || "f" + (1 + (hash(s.id) % 8)),
      emoji: (p && typeof p["cl.alo.emoji"] === "string" && p["cl.alo.emoji"] && p["cl.alo.emoji"].length <= 16) ? p["cl.alo.emoji"] : undefined,
      grupo: tipo !== "dm", desconocido: s.red === "wa" && tipo === "dm" && /^~/.test(crudo), mxc: mxc || "", foto: (mxc && fotos.get(mxc)) || null
    };
    App.upsertContacto(c);
    App.upsertChat({ id: "mx:" + s.id, contacto: c.id, red: s.red, con: id, tipo, archivado: !!s.tags["m.lowpriority"], fijado: !!s.tags["m.favourite"],
      silenciado: silenciada(s), solicitud: esSolicitud(s), comunidad: comunidadDe(s), bloqueado: !!(s.puente && s.puente.bloqueado),
      oculto: tipo === "comunidad", creado: s.creada || 0, aspecto: s.aspecto || null });
    if (mxc && !fotos.has(mxc)) bajarFoto(mxc).then(url => { if (url) { c.foto = url; App.upsertContacto(c); } });
  }

  /* la comunidad de un grupo (WhatsApp): su nombre, su foto y su sala (para abrir la info de la comunidad) */
  function comunidadDe(s) {
    const c = s.puente && s.puente.comunidad;
    if (!c || tipoSala(s) === "comunidad") return null;
    const e = Object.values(salas).find(x => x.puente && x.puente.canal === c.id && tipoSala(x) === "comunidad");
    return e ? { id: c.id, chat: "mx:" + e.id, nombre: nombreSala(e) !== "Sala sin nombre" ? nombreSala(e) : c.nombre, avatar: e.avatar || c.avatar } : c;
  }

  function hash(t) { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }

  /* las fotos de Matrix van con el token (media autenticada): se bajan y se muestran como blob */
  async function bajarFoto(mxc) {
    fotos.set(mxc, null); let sinRed = false;
    const m = /^mxc:\/\/([^/]+)\/([^/?#]+)/.exec(mxc);
    if (!m) return null;
    if (conMemoria()) try { const b = await Memoria.foto(mxc); if (b) { const url = URL.createObjectURL(b); fotos.set(mxc, url); return url; } } catch (e) { /* se pide al servidor */ }
    const rutas = ["/_matrix/client/v1/media/thumbnail/" + m[1] + "/" + m[2] + "?width=96&height=96&method=crop",
      "/_matrix/media/v3/thumbnail/" + m[1] + "/" + m[2] + "?width=96&height=96&method=crop"];
    for (const ruta of rutas) {
      try {
        const r = await fetch(ses.hs + ruta, { headers: { Authorization: "Bearer " + ses.token } });
        if (r.ok) { const b = await r.blob(), url = URL.createObjectURL(b); fotos.set(mxc, url); if (conMemoria()) Memoria.guardarFoto(mxc, b).catch(() => {}); return url; }
      } catch (e) { sinRed = true; /* probamos la otra ruta */ }
    }
    if (sinRed) sinBajar.add(mxc); /* no hubo conexión: se prueba de nuevo cuando vuelva */
    return null;
  }

  /* el zumbido de Aló! viaja como texto ("🔔 ¡Zumbido!"): si llega por WhatsApp, Telegram o lo que sea, igual suena */
  const ZUMBIDO = /^\s*🔔\s*¡?\s*zumbido\s*!?\s*$/iu;

  /* "> <@ana:alo> hola\n\nrespuesta" → "respuesta" (el texto citado que agregan las apps viejas) */
  const sinCita = t => String(t || "").replace(/^(> .*\n)+\n?/, "");
  const textoDe = c => {
    if (!c) return "";
    if (c.msgtype === "m.emote") return "* " + (c.body || "");
    return Compartido.limpiar(sinCita(c.body));
  };

  function aMensaje(s, e, inicial) {
    const chat = "mx:" + s.id, c = e.content || {}, rel = c["m.relates_to"] || {};
    if (e.unsigned && e.unsigned.transaction_id && txnPropias.has(e.unsigned.transaction_id)) {
      App.confirmarEnvio(chat, e.unsigned.transaction_id, e.event_id);
      if (e.type === "m.reaction") App.reaccion(chat, rel.event_id, rel.key, "yo", e.event_id);
      return null;
    }
    const de = e.sender === ses.usuario ? "yo" : e.sender;
    /* lo que no es un mensaje nuevo: borrados, reacciones y ediciones */
    if (e.type === "m.room.redaction") { App.borrarMensaje(chat, e.redacts || c.redacts); return null; }
    if (e.type === "m.reaction") {
      if (rel.rel_type === "m.annotation" && rel.event_id && rel.key) App.reaccion(chat, rel.event_id, rel.key, de, e.event_id, nombreDe(s)(e.sender));
      return null;
    }
    if (e.type === "m.room.message" && rel.rel_type === "m.replace" && rel.event_id) {
      const nc = c["m.new_content"] || c, me = { "m.image": "imagen", "m.video": "video" }[nc.msgtype];
      App.editarMensaje(chat, rel.event_id, textoDe(nc), { media: me && nc.url ? medio(nc, me) : null, callado: !!(c["com.beeper.dont_render_edited"] || nc["com.beeper.dont_render_edited"]) });
      return null;
    }
    if (e.type === "com.beeper.message_send_status") { /* 0.9.5: ¿la otra app recibió lo que mandaste? */
      if (rel.event_id) App.estadoEnvio(chat, rel.event_id, /^FAIL/.test(c.status || "") ? "mal" : "bien", AvisosRed.envio(c.message || c.reason || "", c.error || c.internal_error || "", s.red));
      return null;
    }
    const base = { id: e.event_id, t: e.origin_server_ts || Date.now(), de, nombre: nombreDe(s)(e.sender) };
    if (e.unsigned && e.unsigned.redacted_because && (e.type === "m.room.message" || e.type === "m.sticker")) return Object.assign(base, { borrado: true, texto: "" });
    if (e.type === "m.room.encrypted") return Object.assign(base, { texto: "🔒 Mensaje cifrado: Aló! todavía no descifra salas cifradas." });
    if (e.type === "m.sticker") { const st = medio(c, "sticker"); App.stickerVisto(st); return Object.assign(base, { texto: "", media: st }); }
    if (e.type !== "m.room.message") return null;
    if (!c.msgtype || c["cl.alo.oculto"]) return null; /* el enlace que acompaña al mapa en Instagram: aquí ya se ve el mapa */
    const lla = /^Incoming (?:(\w+) )?call\. Use the WhatsApp app/i.exec(c.body || "");
    if (lla) return Object.assign(base, { tipo: "sistema", llamada: /video/i.test(lla[1] || "") ? "video" : "voz", texto: (de === "yo" ? "📞 Llamaste" : "📞 " + base.nombre.replace(/^~\s*/, "") + " te llamó") + " por WhatsApp" });
    if (c["cl.alo.zumbido"] || (c.msgtype === "m.text" && ZUMBIDO.test(c.body || ""))) {
      if (base.de !== "yo" && !inicial && Date.now() - base.t < 60000) setTimeout(() => App.zumbidoRecibido(chat, null, base.nombre), 0);
      return Object.assign(base, { tipo: "zumbido", texto: "" });
    }
    const m = base;
    const MEDIOS = { "m.image": "imagen", "m.video": "video", "m.audio": "audio", "m.file": "archivo" };
    if (MEDIOS[c.msgtype] && c.url) {
      m.media = medio(c, MEDIOS[c.msgtype]);
      /* el texto que acompaña la foto (si el nombre del archivo va aparte, el body es el texto) */
      m.texto = c.filename && c.body && c.body !== c.filename && !(m.media.tipo === "audio" && /^(nota de voz|voice message|audio)$/i.test(c.body)) ? Compartido.limpiar(sinCita(c.body)) : "";
      if (m.media.voz) m.texto = "";
    } else if (c.msgtype === "m.location") {
      m.lugar = Mapa.deEvento(c);
      if (!m.lugar) m.texto = "📍 " + (c.body || "Ubicación");
    } else m.texto = textoDe(c) || (MEDIOS[c.msgtype] ? "📎 " + (c.body || "Archivo") : "");
    if (c["cl.alo.lugar"]) { const l = c["cl.alo.lugar"]; if (isFinite(l.lat) && isFinite(l.lon)) { m.lugar = { lat: +l.lat, lon: +l.lon, nombre: String(l.nombre || "").slice(0, 120), dir: "" }; m.media = null; m.texto = ""; } }
    if (!m.media && !m.lugar && m.texto) { const l = Mapa.deTexto(m.texto); if (l) { m.lugar = l; if (l.solo) m.texto = ""; } }
    if (c.msgtype === "m.notice") { m.aviso = true; const a = AvisosRed.leer(m.texto, c, s.red); if (a) { m.avisoRed = a; m.texto = a.texto; } }
    const resp = rel["m.in_reply_to"] && rel["m.in_reply_to"].event_id;
    if (resp) m.responde = resp;
    if (c["com.beeper.unresolved_media"] && typeof c["com.beeper.unresolved_media"] === "object") m.pide = c["com.beeper.unresolved_media"];
    const cp = Compartido.leer(c, de); /* respondió tu historia, te mencionó, te mandó un reel… */
    if (cp) { m.comp = cp; const ti = cp.autor || (m.media ? "" : cp.titulo); if (ti && cp.que === "publicacion" && m.texto.replace(/^@/, "").startsWith(ti)) m.texto = m.texto.replace(/^@/, "").slice(ti.length).trim(); }
    const ci = c["cl.alo.cita"];
    if (ci && typeof ci === "object") m.cita = { emoji: String(ci.emoji || ""), texto: String(ci.texto || ""), foto: !!ci.foto, red: REDES[ci.red] ? ci.red : s.red };
    return m;
  }

  /* lo que hace falta para mostrar una foto, video, audio o archivo */
  function medio(c, tipo) {
    const i = c.info || {};
    const au = c["org.matrix.msc1767.audio"] || {};
    return { tipo, mxc: c.url || "", nombre: c.filename || c.body || "", mime: i.mimetype || "", tam: i.size || 0, w: i.w || 0, h: i.h || 0, dur: i.duration || au.duration || 0,
      mini: (i.thumbnail_url && /^mxc:/.test(i.thumbnail_url)) ? i.thumbnail_url : "",
      copia: !!i["cl.alo.copia"], voz: !!c["org.matrix.msc3245.voice"], gif: !!(i["fi.mau.gif"] || i.mimetype === "image/gif"), onda: Array.isArray(au.waveform) ? au.waveform.slice(0, 128).map(n => Math.max(0, Math.min(1024, +n || 0))) : null };
  }

  /* baja un archivo de Matrix (con el token) y devuelve una dirección local (blob) para mostrarlo */
  async function bajarMedio(mxc) {
    if (medios.has(mxc)) return medios.get(mxc);
    const m = /^mxc:\/\/([^/]+)\/([^/?#]+)/.exec(mxc || "");
    if (!m || !ses) return null;
    const pedido = (async () => {
      for (const ruta of ["/_matrix/client/v1/media/download/" + m[1] + "/" + m[2], "/_matrix/media/v3/download/" + m[1] + "/" + m[2]]) {
        try {
          const r = await fetch(ses.hs + ruta, { headers: { Authorization: "Bearer " + ses.token } });
          if (r.ok) return URL.createObjectURL(await r.blob());
        } catch (e) { /* probamos la otra ruta */ }
      }
      medios.delete(mxc);
      return null;
    })();
    medios.set(mxc, pedido);
    const url = await pedido;
    if (url) medios.set(mxc, url);
    return url;
  }
  /* la dirección directa de un archivo (con la sesión), para que un video se vea o se corte sin bajarlo entero */
  function direccionMedio(mxc) { const m = /^mxc:\/\/([^/]+)\/([^/?#]+)/.exec(mxc || ""); return m && ses ? ses.hs + "/_matrix/client/v1/media/download/" + m[1] + "/" + m[2] + "?access_token=" + encodeURIComponent(ses.token) : ""; }
  const medioListo = mxc => { const v = medios.get(mxc); return typeof v === "string" ? v : null; };

  function enviarContenido(chat, contenido, txn) {
    const rid = chat.id.slice(3);
    txnPropias.add(txn);
    return api("PUT", "/_matrix/client/v3/rooms/" + encodeURIComponent(rid) + "/send/m.room.message/" + encodeURIComponent(txn), contenido);
  }
  function enviar(chat, msg) {
    const c = { msgtype: "m.text", body: msg.texto };
    if (msg.cita) c["cl.alo.cita"] = msg.cita;
    if (msg.responde) c["m.relates_to"] = { "m.in_reply_to": { event_id: msg.responde } };
    return enviarContenido(chat, c, msg.id);
  }
  const salaDe = chat => encodeURIComponent(chat.id.slice(3));
  function reaccionar(chat, evento, emoji) {
    const txn = uid();
    txnPropias.add(txn);
    return api("PUT", "/_matrix/client/v3/rooms/" + salaDe(chat) + "/send/m.reaction/" + txn, { "m.relates_to": { rel_type: "m.annotation", event_id: evento, key: emoji } });
  }
  function borrar(chat, evento) {
    return api("PUT", "/_matrix/client/v3/rooms/" + salaDe(chat) + "/redact/" + encodeURIComponent(evento) + "/" + uid(), {});
  }
  /* sube un archivo al servidor y devuelve su dirección mxc:// */
  async function subir(archivo) {
    const r = await fetch(ses.hs + "/_matrix/media/v3/upload?filename=" + encodeURIComponent(archivo.name || "archivo"), {
      method: "POST", headers: { Authorization: "Bearer " + ses.token, "Content-Type": archivo.type || "application/octet-stream" }, body: archivo
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "No se pudo subir (" + r.status + ")");
    medios.set(j.content_uri, URL.createObjectURL(archivo));
    return j.content_uri;
  }
  /* sube una foto o archivo y lo manda (como foto, video, audio o archivo según lo que sea).
     extra.voz = nota de voz (WhatsApp la muestra como audio grabado, con su duración y su onda) */
  async function enviarArchivo(chat, archivo, txn, texto, extra = {}) {
    const url = await subir(archivo);
    const mime = (archivo.type || "application/octet-stream").split(";")[0];
    const tipo = /^image\//.test(mime) ? "m.image" : /^video\//.test(mime) ? "m.video" : /^audio\//.test(mime) ? "m.audio" : "m.file";
    const info = { mimetype: mime, size: archivo.size };
    if (tipo === "m.image") await new Promise(ok => { const i = new Image(); i.onload = () => { info.w = i.naturalWidth; info.h = i.naturalHeight; ok(); }; i.onerror = ok; i.src = medios.get(url); });
    if (extra.duracion) info.duration = Math.round(extra.duracion);
    const c = { msgtype: tipo, body: texto || archivo.name || "archivo", filename: archivo.name || "archivo", url, info };
    if (extra.voz) {
      c["org.matrix.msc3245.voice"] = {};
      c["org.matrix.msc1767.audio"] = { duration: Math.round(extra.duracion || 0), waveform: extra.onda || [] };
    }
    return enviarContenido(chat, c, txn);
  }
  /* un sticker (WebP de 512×512, como los de WhatsApp): uno que ya está en el servidor o uno nuevo */
  async function enviarSticker(chat, st, txn) {
    const url = st.mxc || await subir(st.archivo);
    const info = { mimetype: st.mime || "image/webp", w: st.w || 512, h: st.h || 512, size: st.tam || (st.archivo && st.archivo.size) || 0 };
    /* sticker de Instagram: con esto el puente lo manda como sticker de Instagram de verdad (no como imagen) */
    if (st.puente && st.puente.network) info["fi.mau.bridged_sticker"] = st.puente;
    if (st.copia) info["cl.alo.copia"] = true; /* convertido para esta app: el bueno ya está en «Mis stickers» */
    txnPropias.add(txn);
    await api("PUT", "/_matrix/client/v3/rooms/" + salaDe(chat) + "/send/m.sticker/" + encodeURIComponent(txn), { body: st.nombre || "Sticker", url, info });
    return { mxc: url, info };
  }
  /* una ubicación: como mapa de verdad en WhatsApp, Telegram y Aló!. Instagram y Messenger no reciben mapas desde afuera: ahí va
     la foto del mapa (con su aguja y el nombre) y debajo el enlace para abrirlo. En Aló! las dos cosas se ven como un solo mapa */
  async function enviarLugar(chat, l, mini, txn) {
    if ((chat.red === "ig" || chat.red === "fb") && mini) {
      const url = await subir(new File([mini], "mapa.jpg", { type: "image/jpeg" }));
      await enviarContenido(chat, { msgtype: "m.image", body: "mapa.jpg", filename: "mapa.jpg", url, info: { mimetype: "image/jpeg", w: 720, h: 480, size: mini.size }, "cl.alo.lugar": { lat: l.lat, lon: l.lon, nombre: l.nombre || "" } }, txn);
      return enviarContenido(chat, { msgtype: "m.text", body: "📍 " + (l.nombre || "Ubicación") + "\nhttps://maps.google.com/?q=" + l.lat + "," + l.lon, "cl.alo.oculto": true }, uid());
    }
    if (chat.red === "ig" || chat.red === "fb") return enviarContenido(chat, { msgtype: "m.text", body: "📍 " + (l.nombre || "Ubicación") + "\n" + "https://maps.google.com/?q=" + l.lat + "," + l.lon }, txn);
    const geo = "geo:" + l.lat + "," + l.lon, c = { msgtype: "m.location", body: l.nombre || "Ubicación", geo_uri: geo, "org.matrix.msc3488.location": { uri: geo, description: l.nombre || "" } };
    if (mini) try { c.info = { thumbnail_url: await subir(new File([mini], "mapa.jpg", { type: "image/jpeg" })), thumbnail_info: { mimetype: "image/jpeg", w: 300, h: 180, size: mini.size } }; } catch (e) { /* sin la foto chica igual llega el mapa */ }
    return enviarContenido(chat, c, txn);
  }
  function editar(chat, evento, texto) {
    return enviarContenido(chat, { msgtype: "m.text", body: "* " + texto, "m.new_content": { msgtype: "m.text", body: texto },
      "m.relates_to": { rel_type: "m.replace", event_id: evento } }, uid());
  }

  /* ---------- ordenar chats: archivar, fijar, silenciar, solicitudes, bloquear, eliminar ---------- */
  const rutaYo = () => "/_matrix/client/v3/user/" + encodeURIComponent(ses.usuario);
  const salaChat = chat => salas[String(chat.id || chat).slice(3)];
  function etiqueta(chat, tag, on) {
    const ruta = rutaYo() + "/rooms/" + salaDe(chat) + "/tags/" + encodeURIComponent(tag);
    return on ? api("PUT", ruta, { order: 0.5 }) : api("DELETE", ruta);
  }
  /* como en WhatsApp: un chat archivado no queda fijado, y fijar lo saca del archivo */
  async function archivar(chat, on) {
    const s = salaChat(chat);
    if (s) { s.tags = Object.assign({}, s.tags); if (on) { s.tags["m.lowpriority"] = {}; delete s.tags["m.favourite"]; } else delete s.tags["m.lowpriority"]; publicarSala(s); }
    if (on) await etiqueta(chat, "m.favourite", false).catch(() => {});
    return etiqueta(chat, "m.lowpriority", on);
  }
  async function fijar(chat, on) {
    const s = salaChat(chat);
    if (s) { s.tags = Object.assign({}, s.tags); if (on) { s.tags["m.favourite"] = {}; delete s.tags["m.lowpriority"]; } else delete s.tags["m.favourite"]; publicarSala(s); }
    if (on) await etiqueta(chat, "m.lowpriority", false).catch(() => {});
    return etiqueta(chat, "m.favourite", on);
  }
  /* hasta: -1 = siempre, 0 = quitar el silencio, o la hora (ms) en que vuelve a sonar */
  function silenciar(chat, hasta) {
    const s = salaChat(chat);
    if (s) { s.mute = hasta || 0; publicarSala(s); }
    const pasos = [api("PUT", rutaYo() + "/rooms/" + salaDe(chat) + "/account_data/com.beeper.mute", hasta ? { muted_until: hasta } : {})];
    if (!hasta && s && reglasSilencio[s.id]) pasos.push(api("DELETE", "/_matrix/client/v3/pushrules/global/room/" + encodeURIComponent(s.id)).catch(() => {}));
    return Promise.all(pasos);
  }
  /* el fondo y el color del chat: dato tuyo de la sala, así te sigue del PC al celu */
  function ponerAspecto(chat, a) {
    const s = salaChat(chat);
    if (s) s.aspecto = a || {};
    return api("PUT", rutaYo() + "/rooms/" + salaDe(chat) + "/account_data/cl.alo.aspecto", a || {});
  }
  function marcarNoLeido(chat, on) {
    return api("PUT", rutaYo() + "/rooms/" + salaDe(chat) + "/account_data/m.marked_unread", { unread: !!on }).catch(() => {});
  }
  function enviarEvento(chat, tipo, contenido) {
    const txn = uid();
    txnPropias.add(txn);
    return api("PUT", "/_matrix/client/v3/rooms/" + salaDe(chat) + "/send/" + encodeURIComponent(tipo) + "/" + txn, contenido);
  }
  function aceptarSolicitud(chat) {
    const s = salaChat(chat);
    if (s) { s.aceptada = true; publicarSala(s); }
    const pasos = [api("PUT", rutaYo() + "/rooms/" + salaDe(chat) + "/account_data/cl.alo.aceptada", { aceptada: true })];
    if (s && s.puente && s.puente.solicitud) pasos.push(enviarEvento(chat, "com.beeper.accept_message_request", {}));
    return Promise.all(pasos);
  }
  /* bloquear: en WhatsApp, Instagram, Messenger y Telegram lo hace la app de verdad; en Aló!, sus mensajes no se muestran */
  function bloquear(chat, on) {
    const s = salaChat(chat);
    if (s && s.puente) return enviarEvento(chat, "com.beeper.block_user", { block: !!on });
    if (!s || !s.otro) return Promise.resolve();
    const l = Object.assign({}, ignorados);
    if (on) l[s.otro] = {}; else delete l[s.otro];
    ignorados = l;
    publicarSala(s);
    return api("PUT", rutaYo() + "/account_data/m.ignored_user_list", { ignored_users: l });
  }
  const bloqueado = chat => { const s = salaChat(chat); return !!(s && ((s.puente && s.puente.bloqueado) || (s.otro && ignorados[s.otro]))); };
  /* eliminar: en las apps conectadas también se borra allá (como en WhatsApp Web); el chat vuelve si te escriben */
  async function eliminarChat(chat, paraTodos) {
    const s = salaChat(chat);
    if (s && s.puente) await enviarEvento(chat, "com.beeper.delete_chat", paraTodos ? { delete_for_everyone: true } : {}).catch(() => {});
    await api("POST", "/_matrix/client/v3/rooms/" + salaDe(chat) + "/leave", {}).catch(() => {});
    if (s) delete salas[s.id];
    App.quitarChat(chat.id || chat);
  }
  /* la información de un chat o grupo: nombre, descripción, foto y quiénes están */
  function infoChat(chat) {
    const s = salaChat(chat);
    if (!s) return null;
    const miembros = Object.entries(s.miembros).filter(([u, m]) => m.membresia === "join" || m.membresia === "invite")
      .filter(([u]) => !(typeof Puentes !== "undefined" && Puentes.esBot(u)))
      .map(([u, m]) => ({ id: u, yo: u === ses.usuario, nombre: (m.nombre || u.replace(/^@/, "").split(":")[0]).replace(/^~\s*/, ""), desconocido: /^~/.test(m.nombre || ""), mxc: m.avatar || "", invitado: m.membresia === "invite" }))
      .sort((a, b) => (b.yo - a.yo) || a.nombre.localeCompare(b.nombre, "es"));
    return { nombre: nombreSala(s).replace(/^~\s*/, ""), tema: s.tema, mxc: s.avatar || (s.otro && s.miembros[s.otro] && s.miembros[s.otro].avatar) || "",
      red: s.red, tipo: tipoSala(s), comunidad: s.puente && s.puente.comunidad, creada: s.creada, miembros, silenciada: silenciada(s), bloqueado: bloqueado(chat) };
  }
  /* una foto chica (avatar) por su mxc, con aviso cuando llega */
  /* la foto de alguien que está en un grupo */
  function fotoDe(chatId, uid, listo) { const s = salas[String(chatId).slice(3)], m = s && s.miembros[uid]; return m && m.avatar ? foto(m.avatar, listo) : null; }
  function foto(mxc, listo) {
    if (!mxc) return null;
    const ya = fotos.get(mxc);
    if (ya) return ya;
    if (!fotos.has(mxc)) bajarFoto(mxc).then(u => { if (u && listo) listo(u); });
    return null;
  }
  /* habla con el bot de un puente (en una sala solo con él, que se crea si no existe): órdenes como
     «!wa sync appstate». Esa sala no se muestra como chat. */
  async function ordenPuente(bot, texto) {
    const gente = x => Object.keys(x.miembros).filter(u => ["join", "invite"].includes(x.miembros[u].membresia));
    const s = Object.values(salas).find(x => { const g = gente(x); return !x.puente && g.length === 2 && g.includes(bot); }); // nunca un chat del puente
    let rid = s && s.id;
    if (!rid) {
      rid = (await api("POST", "/_matrix/client/v3/createRoom", { preset: "private_chat", is_direct: true, invite: [bot] })).room_id;
      for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 250));
        const x = salas[rid];
        if (x && x.miembros[bot] && x.miembros[bot].membresia === "join") break;
      }
    }
    await enviarContenido({ id: "mx:" + rid }, { msgtype: "m.text", body: texto }, uid());
    return rid;
  }
  /* lo último que dijo el bot en su sala (para mostrar la respuesta del puente) */
  async function respuestasPuente(rid, desde) {
    const r = await api("GET", "/_matrix/client/v3/rooms/" + encodeURIComponent(rid) + "/messages?dir=b&limit=20").catch(() => ({ chunk: [] }));
    return (r.chunk || []).filter(e => e.sender !== ses.usuario && e.type === "m.room.message" && e.origin_server_ts >= desde).map(e => (e.content || {}).body || "").reverse();
  }

  /* lo más viejo de un chat, desde el servidor (al abrir Aló! cada chat trae solo lo último) */
  const hayAnteriores = chat => { const s = salas[String(chat.id).slice(3)]; return !!(s && s.previo); };
  async function anteriores(chat, cuantos = 60) {
    const s = salas[String(chat.id).slice(3)];
    if (!s || !s.previo) return 0;
    const r = await api("GET", "/_matrix/client/v3/rooms/" + encodeURIComponent(s.id) + "/messages?dir=b&limit=" + cuantos + "&from=" + encodeURIComponent(s.previo));
    const chunk = r.chunk || [];
    s.previo = chunk.length && r.end ? r.end : null;
    let n = 0;
    /* del más viejo al más nuevo: así las ediciones y reacciones encuentran su mensaje */
    chunk.slice().reverse().forEach(e => {
      if (e.state_key !== undefined) return;
      const m = aMensaje(s, e, true);
      if (m) { App.recibir("mx:" + s.id, m, { silencioso: true, sinAviso: true, sinPintar: true }); n++; }
    });
    return n;
  }

  /* publicar tu estado en WhatsApp (va a la sala «status@broadcast»; existe desde que llega el primer estado) */
  async function publicarEstadoWa(h) {
    const s = Object.values(salas).find(x => x.estados && x.red === "wa");
    if (!s) throw Object.assign(new Error("Todavía no existe la sala de estados de WhatsApp."), { sinSala: true });
    const chat = { id: "mx:" + s.id };
    if (h.foto) {
      const b = await (await fetch(h.foto)).blob();
      return enviarArchivo(chat, new File([b], "estado.jpg", { type: b.type || "image/jpeg" }), uid(), h.texto || "");
    }
    return enviarContenido(chat, { msgtype: "m.text", body: ((h.emoji ? h.emoji + " " : "") + (h.texto || "")).trim() }, uid());
  }
  /* todos los stickers de tus chats (los busca el servidor en la historia completa, no solo en lo cargado) */
  async function stickersDelServidor() {
    const r = await api("GET", "/_alo/stickers").catch(() => null);
    return (r && r.stickers) || [];
  }

  /* marcar un estado de WhatsApp como visto (tu contacto ve que lo viste, como en el celu) */
  function leerEvento(sala, evento) {
    if (!ses || !sala || !evento) return;
    api("POST", "/_matrix/client/v3/rooms/" + encodeURIComponent(sala) + "/receipt/m.read/" + encodeURIComponent(evento), {}).catch(() => {});
  }
  function zumbido(chat) { return enviarContenido(chat, { msgtype: "m.text", body: "🔔 ¡Zumbido!", "cl.alo.zumbido": true }, uid()); }
  function leer(chat) {
    const ult = chat.mensajes.slice().reverse().find(m => m.id && m.id.startsWith("$"));
    if (!ult || !ses) return;
    api("POST", "/_matrix/client/v3/rooms/" + encodeURIComponent(chat.id.slice(3)) + "/receipt/m.read/" + encodeURIComponent(ult.id), {}).catch(() => {});
  }
  function teclear(chat, on) {
    if (!ses) return;
    api("PUT", "/_matrix/client/v3/rooms/" + encodeURIComponent(chat.id.slice(3)) + "/typing/" + encodeURIComponent(ses.usuario), on ? { typing: true, timeout: 8000 } : { typing: false }).catch(() => {});
  }

  /* tu estado de Aló! viaja en la presencia: así tus contactos ven tu estado, tu mensaje y tu imagen */
  function presencia(y) {
    if (!ses) return Promise.resolve();
    const c = { presence: A_MATRIX[y.estado] || "online", status_msg: y.mensaje || "", "cl.alo.estado": y.estado || "en_linea", "cl.alo.emoji": y.emoji || "", "cl.alo.fondo": y.fondo || "" };
    return api("PUT", "/_matrix/client/v3/presence/" + encodeURIComponent(ses.usuario) + "/status", c).catch(() => {});
  }
  function perfil(nombre) {
    if (!ses || !nombre) return Promise.resolve();
    return api("PUT", "/_matrix/client/v3/profile/" + encodeURIComponent(ses.usuario) + "/displayname", { displayname: nombre }).catch(() => {});
  }
  async function buscar(termino) {
    const r = await api("POST", "/_matrix/client/v3/user_directory/search", { search_term: termino || "", limit: 20 });
    return (r.results || []).filter(x => x.user_id !== ses.usuario);
  }
  /* abre (o crea) el chat con alguien y devuelve su id de chat en Aló! */
  async function chatCon(usuario) {
    const ya = Object.values(salas).find(s => s.otro === usuario && s.miembros[usuario] && ["join", "invite"].includes(s.miembros[usuario].membresia));
    if (ya) return "mx:" + ya.id;
    const { room_id } = await api("POST", "/_matrix/client/v3/createRoom", { preset: "trusted_private_chat", is_direct: true, invite: [usuario] });
    await marcarDirecto(usuario, room_id);
    for (let i = 0; i < 50 && !salas[room_id]; i++) await new Promise(r => setTimeout(r, 100));
    return "mx:" + room_id;
  }

  function detener() { corriendo = false; if (ctrl) ctrl.abort(); }

  /* para lo propio del Servidor de Aló! (/_alo/…): los puentes */
  function alo(metodo, ruta, cuerpo, opc = {}) {
    if (!ses) return Promise.reject(new Error("Sin sesión"));
    return api(metodo, ruta, cuerpo, opc);
  }

  /* para «Errores y problemas»: lo que sirve para saber por qué algo no se ve (por ejemplo, los estados) */
  function diagnostico() {
    const l = Object.values(salas);
    return { salas: l.length, puentes: l.filter(s => s.puente).length, salaEstados: l.some(s => s.estados), estados: diag.estados, estadosViejos: diag.estadosViejos,
      sinMensajes: l.filter(s => s.puente && !s.estados && !s.oculta && !s.espacio).length };
  }
  /* el ID del chat en la otra app (para Instagram: instagram.com/direct/t/<este>/) */
  const canalPuente = chat => { const s = salaChat(chat); return (s && s.puente && s.puente.canal) || ""; };
  return { mudar, enviarLugar, entrarConDatos, pedirEntrar, esperarEntrar, esElMio, subir, fotoDe, ponerAspecto, evento: enviarEvento, historiasDeRed, canalPuente, diagnostico, id, entrar, entrarConCodigo, crearCuenta, probar, normalizar, reanudar, salir, detener, enviar, zumbido, leer, teclear, presencia, perfil, buscar, chatCon,
    reaccionar, borrar, enviarArchivo, enviarSticker, editar, bajarMedio, direccionMedio, medioListo, alo, sesion: () => ses, listo: () => cargado, conectado: () => !!since,
    archivar, fijar, silenciar, aceptarSolicitud, bloquear, bloqueado, eliminarChat, infoChat, foto, leerEvento, ordenPuente, respuestasPuente, publicarEstadoWa, publicarEstadoAlo, historiasMias, stickersDelServidor, marcarNoLeido, hayAnteriores, anteriores };
})();
