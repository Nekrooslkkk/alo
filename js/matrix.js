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
  const salas = {};
  const presencias = {};
  const uniendo = new Set();
  const txnPropias = new Set();
  const fotos = new Map();
  const PROTOCOLOS = { whatsapp: "wa", instagram: "ig", telegram: "tg", facebook: "fb", messenger: "fb", email: "mail", imap: "mail", gmail: "mail" };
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
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(datos.error || ("Error " + r.status)); e.codigo = datos.errcode; e.status = r.status; e.datos = datos; throw e; }
    return datos;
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

  function reanudar() {
    const s = Almacen.leer("matrix", null);
    if (s && s.token) { ses = s; arrancar(); return true; }
    return false;
  }

  async function salir() {
    corriendo = false;
    if (ctrl) ctrl.abort();
    if (ses && ses.token) { try { await api("POST", "/_matrix/client/v3/logout", {}); } catch (e) { /* ya no importa */ } }
    ses = null; since = null;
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
    bucle();
  }

  async function bucle() {
    let espera = 1000;
    const filtro = JSON.stringify({ room: { timeline: { limit: 30 }, state: { lazy_load_members: true } } });
    while (corriendo && ses) {
      ctrl = new AbortController();
      try {
        const q = "?timeout=" + (since ? 30000 : 0) + "&filter=" + encodeURIComponent(filtro) + (since ? "&since=" + encodeURIComponent(since) : "");
        const d = await api("GET", "/_matrix/client/v3/sync" + q, null, { signal: ctrl.signal });
        const inicial = !since;
        since = d.next_batch;
        procesar(d, inicial);
        if (inicial || espera > 1000) App.conector(id, { ok: true, texto: "Conectado como " + ses.usuario + " · " + Object.keys(salas).length + " chats" });
        espera = 1000;
      } catch (e) {
        if (!corriendo) return;
        if (e.codigo === "M_UNKNOWN_TOKEN") { App.conector(id, { ok: false, texto: "La sesión expiró: vuelve a entrar." }); corriendo = false; Almacen.escribir("matrix", null); if (App.sesionExpirada) App.sesionExpirada(); return; }
        App.conector(id, { ok: false, texto: "Sin conexión con el servidor (" + (e.message || "error") + "). Reintentando…" });
        await new Promise(r => setTimeout(r, espera));
        espera = Math.min(espera * 2, 30000);
      }
    }
  }

  function procesar(d, inicial) {
    const md = d.account_data && (d.account_data.events || []).find(e => e.type === "m.direct");
    if (md) { cuentaDirectos = md.content || {}; directos = {}; Object.entries(cuentaDirectos).forEach(([u, rs]) => (rs || []).forEach(r => { directos[r] = u; })); }
    (d.presence && d.presence.events || []).forEach(e => { presencias[e.sender] = e.content || {}; });
    const unidas = (d.rooms && d.rooms.join) || {};
    Object.entries(unidas).forEach(([rid, r]) => {
      const s = salas[rid] || (salas[rid] = { id: rid, miembros: {}, nombre: null, avatar: null, red: "alo", heroes: [], cifrada: false, otro: null });
      const estado = (r.state && r.state.events || []).concat((r.timeline && r.timeline.events || []).filter(e => e.state_key !== undefined));
      estado.forEach(e => aplicarEstado(s, e));
      if (r.summary && r.summary["m.heroes"]) s.heroes = r.summary["m.heroes"];
      s.otro = directos[rid] || (s.heroes.length === 1 ? s.heroes[0] : null);
      /* la sala de control de un puente (solo tú y su bot) no es un chat: no se muestra */
      const gente = Object.keys(s.miembros).filter(u => u !== ses.usuario && ["join", "invite"].includes(s.miembros[u].membresia));
      s.oculta = gente.length > 0 && gente.every(u => typeof Puentes !== "undefined" && Puentes.esBot(u));
      if (s.oculta) { App.quitarChat("mx:" + rid); return; }
      publicarSala(s);
      const nuevos = (r.timeline && r.timeline.events || []).map(e => aMensaje(s, e, inicial)).filter(Boolean);
      nuevos.forEach(m => App.recibir("mx:" + rid, m, { silencioso: inicial }));
      if (inicial && r.unread_notifications) App.noLeidos("mx:" + rid, r.unread_notifications.notification_count || 0);
      const tecleando = (r.ephemeral && r.ephemeral.events || []).find(e => e.type === "m.typing");
      if (tecleando) {
        const otros = (tecleando.content.user_ids || []).filter(u => u !== ses.usuario);
        App.escribiendo("mx:" + rid, otros.length > 0, otros.map(nombreDe(s)).join(", "));
      }
    });
    /* la presencia cambió: se repinta a quien corresponda */
    if (!inicial) (d.presence && d.presence.events || []).forEach(e => Object.values(salas).forEach(s => { if (s.otro === e.sender) publicarSala(s); }));
    /* invitaciones: se aceptan solas (Messenger no preguntaba si querías chatear) */
    Object.entries((d.rooms && d.rooms.invite) || {}).forEach(([rid, r]) => aceptar(rid, r));
    Object.keys((d.rooms && d.rooms.leave) || {}).forEach(rid => { delete salas[rid]; App.quitarChat("mx:" + rid); });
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
    else if (e.type === "m.room.member") s.miembros[e.state_key] = { nombre: c.displayname || null, avatar: c.avatar_url || null, membresia: c.membership };
    else if (e.type === "m.bridge" || e.type === "uk.half-shot.bridge") {
      const p = ((c.protocol && c.protocol.id) || "").toLowerCase();
      s.red = PROTOCOLOS[p] || (p ? "otro" : "alo");
    }
  }

  const nombreDe = s => u => (s.miembros[u] && s.miembros[u].nombre) || u.replace(/^@/, "").split(":")[0];

  function nombreSala(s) {
    if (s.nombre) return s.nombre;
    const otros = s.heroes.filter(u => u !== ses.usuario);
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
    const c = {
      id: "mx:" + s.id, persona: "mx:" + (s.otro || s.id), red: s.red, con: id, nombre: nombreSala(s), estado, usuario: s.otro || "",
      mensaje, fondo: (p && FONDO_OK.test(p["cl.alo.fondo"] || "") && p["cl.alo.fondo"]) || "f" + (1 + (hash(s.id) % 8)), historias: [],
      emoji: (p && typeof p["cl.alo.emoji"] === "string" && p["cl.alo.emoji"] && p["cl.alo.emoji"].length <= 16) ? p["cl.alo.emoji"] : undefined,
      grupo: !s.otro && s.heroes.length > 1, foto: (mxc && fotos.get(mxc)) || null
    };
    App.upsertContacto(c);
    App.upsertChat({ id: "mx:" + s.id, contacto: c.id, red: s.red, con: id });
    if (mxc && !fotos.has(mxc)) bajarFoto(mxc).then(url => { if (url) { c.foto = url; App.upsertContacto(c); } });
  }

  function hash(t) { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }

  /* las fotos de Matrix van con el token (media autenticada): se bajan y se muestran como blob */
  async function bajarFoto(mxc) {
    fotos.set(mxc, null);
    const m = /^mxc:\/\/([^/]+)\/([^/?#]+)/.exec(mxc);
    if (!m) return null;
    const rutas = ["/_matrix/client/v1/media/thumbnail/" + m[1] + "/" + m[2] + "?width=96&height=96&method=crop",
      "/_matrix/media/v3/thumbnail/" + m[1] + "/" + m[2] + "?width=96&height=96&method=crop"];
    for (const ruta of rutas) {
      try {
        const r = await fetch(ses.hs + ruta, { headers: { Authorization: "Bearer " + ses.token } });
        if (r.ok) { const url = URL.createObjectURL(await r.blob()); fotos.set(mxc, url); return url; }
      } catch (e) { /* probamos la otra ruta */ }
    }
    return null;
  }

  /* "> <@ana:alo> hola\n\nrespuesta" → "respuesta" (el texto citado que agregan las apps viejas) */
  const sinCita = t => String(t || "").replace(/^(> .*\n)+\n?/, "");
  const textoDe = c => {
    if (!c) return "";
    if (c.msgtype === "m.emote") return "* " + (c.body || "");
    return sinCita(c.body);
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
      App.editarMensaje(chat, rel.event_id, textoDe(c["m.new_content"] || c));
      return null;
    }
    const base = { id: e.event_id, t: e.origin_server_ts || Date.now(), de, nombre: nombreDe(s)(e.sender) };
    if (e.unsigned && e.unsigned.redacted_because && (e.type === "m.room.message" || e.type === "m.sticker")) return Object.assign(base, { borrado: true, texto: "" });
    if (e.type === "m.room.encrypted") return Object.assign(base, { texto: "🔒 Mensaje cifrado: Aló! todavía no descifra salas cifradas." });
    if (e.type === "m.sticker") return Object.assign(base, { texto: "", media: medio(c, "sticker") });
    if (e.type !== "m.room.message") return null;
    if (!c.msgtype) return null;
    if (c["cl.alo.zumbido"]) {
      if (base.de !== "yo" && !inicial) setTimeout(() => App.zumbidoRecibido(chat, null, base.nombre), 0);
      return Object.assign(base, { tipo: "zumbido", texto: "" });
    }
    const m = base;
    const MEDIOS = { "m.image": "imagen", "m.video": "video", "m.audio": "audio", "m.file": "archivo" };
    if (MEDIOS[c.msgtype] && c.url) {
      m.media = medio(c, MEDIOS[c.msgtype]);
      /* el texto que acompaña la foto (si el nombre del archivo va aparte, el body es el texto) */
      m.texto = c.filename && c.body && c.body !== c.filename ? c.body : "";
    } else if (c.msgtype === "m.location") {
      m.texto = "📍 " + (c.body || "Ubicación");
      const g = /^geo:([-\d.]+),([-\d.]+)/.exec(c.geo_uri || "");
      if (g) m.enlace = "https://www.openstreetmap.org/?mlat=" + g[1] + "&mlon=" + g[2] + "#map=16/" + g[1] + "/" + g[2];
    } else m.texto = textoDe(c) || (MEDIOS[c.msgtype] ? "📎 " + (c.body || "Archivo") : "");
    if (c.msgtype === "m.notice") m.aviso = true;
    const resp = rel["m.in_reply_to"] && rel["m.in_reply_to"].event_id;
    if (resp) m.responde = resp;
    const ci = c["cl.alo.cita"];
    if (ci && typeof ci === "object") m.cita = { emoji: String(ci.emoji || ""), texto: String(ci.texto || ""), foto: !!ci.foto, red: REDES[ci.red] ? ci.red : s.red };
    return m;
  }

  /* lo que hace falta para mostrar una foto, video, audio o archivo */
  function medio(c, tipo) {
    const i = c.info || {};
    return { tipo, mxc: c.url || "", nombre: c.filename || c.body || "", mime: i.mimetype || "", tam: i.size || 0, w: i.w || 0, h: i.h || 0, dur: i.duration || 0,
      mini: (i.thumbnail_url && /^mxc:/.test(i.thumbnail_url)) ? i.thumbnail_url : "" };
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
  /* sube una foto o archivo y lo manda (como foto, video, audio o archivo según lo que sea) */
  async function enviarArchivo(chat, archivo, txn, texto) {
    const r = await fetch(ses.hs + "/_matrix/media/v3/upload?filename=" + encodeURIComponent(archivo.name || "archivo"), {
      method: "POST", headers: { Authorization: "Bearer " + ses.token, "Content-Type": archivo.type || "application/octet-stream" }, body: archivo
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "No se pudo subir (" + r.status + ")");
    const tipo = /^image\//.test(archivo.type) ? "m.image" : /^video\//.test(archivo.type) ? "m.video" : /^audio\//.test(archivo.type) ? "m.audio" : "m.file";
    const info = { mimetype: archivo.type || "application/octet-stream", size: archivo.size };
    if (tipo === "m.image") await new Promise(ok => { const i = new Image(); i.onload = () => { info.w = i.naturalWidth; info.h = i.naturalHeight; ok(); }; i.onerror = ok; i.src = URL.createObjectURL(archivo); });
    medios.set(j.content_uri, URL.createObjectURL(archivo));
    const c = { msgtype: tipo, body: texto || archivo.name || "archivo", filename: archivo.name || "archivo", url: j.content_uri, info };
    return enviarContenido(chat, c, txn);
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

  return { id, entrar, crearCuenta, probar, normalizar, reanudar, salir, detener, enviar, zumbido, leer, teclear, presencia, perfil, buscar, chatCon,
    reaccionar, borrar, enviarArchivo, bajarMedio, medioListo, alo, sesion: () => ses };
})();
