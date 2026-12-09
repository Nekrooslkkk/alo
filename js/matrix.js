/* ALÓ! · matrix.js — conexión REAL a un servidor Matrix (protocolo abierto).
   La idea: tu servidor Matrix corre "puentes" (mautrix-whatsapp, mautrix-meta para Instagram, mautrix-telegram...)
   y cada chat de esas apps aparece como una sala. Aló! lee de qué app viene cada sala (evento m.bridge) y le pone su icono.
   Sin servidor propio, esto también sirve para chatear entre cuentas Matrix (la red propia de Aló!).
   Pendiente: cifrado de extremo a extremo (salas cifradas muestran un aviso). */
"use strict";
const Matrix = (() => {
  const id = "matrix";
  let ses = null, corriendo = false, since = null, ctrl = null, directos = {};
  const salas = {};
  const txnPropias = new Set();
  const fotos = new Map();
  const PROTOCOLOS = { whatsapp: "wa", instagram: "ig", telegram: "tg", email: "mail", imap: "mail", gmail: "mail" };

  async function api(metodo, ruta, cuerpo, opc = {}) {
    const r = await fetch(ses.hs + ruta, {
      method: metodo,
      headers: Object.assign({ "Content-Type": "application/json" }, ses.token ? { Authorization: "Bearer " + ses.token } : {}),
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: opc.signal
    });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(datos.error || ("Error " + r.status)); e.codigo = datos.errcode; e.status = r.status; throw e; }
    return datos;
  }

  async function descubrir(servidor) {
    let hs = servidor.trim().replace(/\/+$/, "");
    if (!/^https?:\/\//.test(hs)) hs = "https://" + hs;
    try {
      const r = await fetch(new URL("/.well-known/matrix/client", hs));
      if (r.ok) { const j = await r.json(); const base = j && j["m.homeserver"] && j["m.homeserver"].base_url; if (base) return base.replace(/\/+$/, ""); }
    } catch (e) { /* sin .well-known: usamos la dirección tal cual */ }
    return hs;
  }

  async function entrar(servidor, usuario, clave) {
    ses = { hs: await descubrir(servidor), token: null };
    const u = usuario.trim();
    const datos = await api("POST", "/_matrix/client/v3/login", {
      type: "m.login.password", identifier: { type: "m.id.user", user: u.replace(/^@/, "").split(":")[0] }, password: clave, initial_device_display_name: "Aló!"
    });
    ses = { hs: ses.hs, token: datos.access_token, usuario: datos.user_id, dispositivo: datos.device_id };
    Almacen.escribir("matrix", ses);
    arrancar();
    return ses;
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
    fotos.forEach(u => URL.revokeObjectURL(u)); fotos.clear();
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
        if (inicial) App.conector(id, { ok: true, texto: "Conectado como " + ses.usuario + " · " + Object.keys(salas).length + " chats" });
        espera = 1000;
      } catch (e) {
        if (!corriendo) return;
        if (e.codigo === "M_UNKNOWN_TOKEN") { App.conector(id, { ok: false, texto: "La sesión expiró: vuelve a entrar." }); corriendo = false; Almacen.escribir("matrix", null); return; }
        App.conector(id, { ok: false, texto: "Sin conexión con el servidor (" + (e.message || "error") + "). Reintentando…" });
        await new Promise(r => setTimeout(r, espera));
        espera = Math.min(espera * 2, 30000);
      }
    }
  }

  function procesar(d, inicial) {
    const md = d.account_data && (d.account_data.events || []).find(e => e.type === "m.direct");
    if (md) { directos = {}; Object.entries(md.content || {}).forEach(([u, rs]) => rs.forEach(r => { directos[r] = u; })); }
    (d.presence && d.presence.events || []).forEach(e => {
      Object.values(salas).forEach(s => { if (s.otro === e.sender) { s.presencia = e.content.presence; publicarSala(s); } });
    });
    const unidas = (d.rooms && d.rooms.join) || {};
    Object.entries(unidas).forEach(([rid, r]) => {
      const s = salas[rid] || (salas[rid] = { id: rid, miembros: {}, nombre: null, avatar: null, red: "alo", heroes: [], cifrada: false, presencia: null, otro: null });
      const estado = (r.state && r.state.events || []).concat((r.timeline && r.timeline.events || []).filter(e => e.state_key !== undefined));
      estado.forEach(e => aplicarEstado(s, e));
      if (r.summary && r.summary["m.heroes"]) s.heroes = r.summary["m.heroes"];
      s.otro = directos[rid] || (s.heroes.length === 1 ? s.heroes[0] : null);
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
    Object.keys((d.rooms && d.rooms.leave) || {}).forEach(rid => { delete salas[rid]; App.quitarChat("mx:" + rid); });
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

  function publicarSala(s) {
    const otro = s.otro && s.miembros[s.otro];
    const mxc = s.avatar || (otro && otro.avatar) || null;
    const estado = { online: "en_linea", unavailable: "ausente", offline: "desconectado" }[s.presencia] || (s.red === "alo" ? "desconectado" : "en_linea");
    const c = {
      id: "mx:" + s.id, persona: "mx:" + (s.otro || s.id), red: s.red, con: id, nombre: nombreSala(s), estado,
      mensaje: s.cifrada ? "🔒 Sala cifrada" : (REDES[s.red] || REDES.otro).nombre + " · vía puente Matrix", fondo: "f" + (1 + (hash(s.id) % 8)), historias: [],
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

  function aMensaje(s, e, inicial) {
    if (e.unsigned && e.unsigned.transaction_id && txnPropias.has(e.unsigned.transaction_id)) {
      App.confirmarEnvio("mx:" + s.id, e.unsigned.transaction_id, e.event_id);
      return null;
    }
    const base = { id: e.event_id, t: e.origin_server_ts || Date.now(), de: e.sender === ses.usuario ? "yo" : e.sender, nombre: nombreDe(s)(e.sender) };
    if (e.type === "m.room.encrypted") return Object.assign(base, { texto: "🔒 Mensaje cifrado: Aló! todavía no descifra salas cifradas." });
    if (e.type === "m.sticker") return Object.assign(base, { texto: "🏷️ Sticker" });
    if (e.type !== "m.room.message") return null;
    const c = e.content || {};
    if (!c.msgtype) return null;
    if (c["cl.alo.zumbido"]) {
      if (base.de !== "yo" && !inicial) setTimeout(() => App.zumbidoRecibido("mx:" + s.id, null, base.nombre), 0);
      return Object.assign(base, { tipo: "zumbido", texto: "" });
    }
    const tipos = { "m.image": "📷 Foto", "m.video": "🎬 Video", "m.audio": "🎤 Audio", "m.file": "📎 " + (c.body || "Archivo"), "m.location": "📍 Ubicación" };
    return Object.assign(base, { texto: tipos[c.msgtype] || (c.msgtype === "m.emote" ? "* " + base.nombre + " " + c.body : c.body || "") });
  }

  function enviarContenido(chat, contenido, txn) {
    const rid = chat.id.slice(3);
    txnPropias.add(txn);
    return api("PUT", "/_matrix/client/v3/rooms/" + encodeURIComponent(rid) + "/send/m.room.message/" + encodeURIComponent(txn), contenido);
  }
  function enviar(chat, msg) { return enviarContenido(chat, { msgtype: "m.text", body: msg.texto }, msg.id); }
  function zumbido(chat) { return enviarContenido(chat, { msgtype: "m.text", body: "🔔 ¡Zumbido!", "cl.alo.zumbido": true }, uid()); }
  function leer(chat) {
    const ult = chat.mensajes.slice().reverse().find(m => m.id && m.id.startsWith("$"));
    if (!ult || !ses) return;
    api("POST", "/_matrix/client/v3/rooms/" + encodeURIComponent(chat.id.slice(3)) + "/receipt/m.read/" + encodeURIComponent(ult.id), {}).catch(() => {});
  }

  function detener() { corriendo = false; if (ctrl) ctrl.abort(); }

  return { id, entrar, reanudar, salir, detener, enviar, zumbido, leer, sesion: () => ses };
})();
