/* ALÓ! · puentes.js — "Conecta tus mensajerías": WhatsApp, Instagram, Messenger y Telegram adentro de Aló!.
   El Servidor de Aló! (el PC de la casa) corre un "puente" por cada app. Aquí está todo lo que ve la persona:
   las tarjetas de cada app (conectada o no), y el asistente paso a paso para entrar:
     - WhatsApp: escanear un QR desde el celular, o un código de 8 letras (si Aló! está en el mismo celular).
     - Instagram y Messenger: usuario y contraseña (y el código de verificación si lo piden).
     - Telegram: tu número y el código que te llega a Telegram (o un QR). El dueño del servidor la activa una vez.
   La app le habla al servidor por /_alo/puentes; el servidor le pasa todo al puente a nombre de quien pide. */
"use strict";
const Puentes = (() => {
  const ORDEN = ["wa", "ig", "fb", "tg"];
  const INFO = {
    wa: { id: "whatsapp", flujos: () => (esMovil() ? ["phone", "qr"] : ["qr", "phone"]),
      bajada: "Se vincula como un dispositivo más, igual que WhatsApp Web. Tus chats siguen en el celular." },
    ig: { id: "instagram", flujos: () => ["android", "instagram-password"],
      bajada: "Entras con tu usuario y contraseña de Instagram. Solo mensajes directos: sin reels ni feed." },
    fb: { id: "messenger", flujos: () => ["messenger-lite-android", "messenger-lite"],
      bajada: "Entras con el correo o teléfono y la contraseña de tu Facebook. Solo los chats de Messenger." },
    tg: { id: "telegram", flujos: () => (esMovil() ? ["phone", "qr"] : ["qr", "phone"]),
      bajada: "Entras con tu número: Telegram te manda un código a la app. Si tienes clave de 2 pasos, te la pide." }
  };
  const NOMBRE_FLUJO = { qr: "Escanear un QR", phone: "Con un código de 8 letras", android: "Usuario y contraseña", "instagram-password": "Usuario y contraseña (web)",
    "messenger-lite-android": "Correo o teléfono y contraseña", "messenger-lite": "Correo o teléfono y contraseña (otra vía)" };
  /* la red de prueba (solo aparece si el servidor la tiene: test/puente-prueba) */
  INFO.prueba = { id: "prueba", flujos: () => ["nombre"], bajada: "Una red de mentira para probar Aló! sin celular." };
  const R = r => REDES[r] || Object.assign({}, REDES.otro, { nombre: (deRed(r) || {}).nombre || "Otra app" });
  const BOT_POR_DEFECTO = /^@(whatsapp|instagram|messenger|telegram|prueba)bot:/;
  let datos = null, cargando = null;
  const bots = new Set();

  const api = (metodo, ruta, cuerpo, opc) => Matrix.alo(metodo, ruta, cuerpo, opc);
  const deRed = red => (datos && datos.puentes || []).find(p => p.red === red) || null;
  const esBot = uid => bots.has(uid) || BOT_POR_DEFECTO.test(uid || "");
  const hay = () => !!(datos && datos.puentes);

  /* lo que hay en el servidor (y, si se pide, las cuentas de cada app) */
  function cargar(conCuentas = true) {
    if (cargando) return cargando;
    cargando = api("GET", "/_alo/puentes" + (conCuentas ? "" : "?cuentas=no"))
      .then(r => { datos = r; (r.puentes || []).forEach(p => bots.add(p.bot)); return r; })
      .catch(() => null)
      .finally(() => { cargando = null; });
    return cargando;
  }

  const estadoCuenta = c => (c && (c.state && c.state.state_event)) || (c && c.state_event) || "";
  const nombreCuenta = c => { const p = (c && c.profile) || {}; return p.name || p.phone || p.username || p.email || c.name || c.id || ""; };
  const conectadas = () => (datos && datos.puentes || []).reduce((n, p) => n + (p.cuentas || []).length, 0);

  function textoEstado(p) {
    if (!p) return { txt: "Tu servidor no tiene puentes todavía", cl: "gris" };
    const c = (p.cuentas || [])[0];
    if (c) {
      const e = estadoCuenta(c);
      if (e === "BAD_CREDENTIALS" || e === "LOGGED_OUT") return { txt: "Se desconectó: vuelve a entrar", cl: "rojo" };
      if (e === "TRANSIENT_DISCONNECT" || e === "UNKNOWN_ERROR") return { txt: "Reconectando…", cl: "ambar" };
      return { txt: "Conectado" + (nombreCuenta(c) ? " como " + nombreCuenta(c) : ""), cl: "verde" };
    }
    if (p.estado === "bajando") return { txt: "Preparando (se baja una sola vez)…", cl: "ambar" };
    if (p.estado === "encendiendo") return { txt: "Encendiendo…", cl: "ambar" };
    if (p.estado === "falta_config") return { txt: p.configurable ? "Actívala una vez (2 minutos)" : "El dueño del servidor tiene que activarla", cl: "gris" };
    if (p.estado === "falla") return { txt: "Tuvo un problema: toca para ver", cl: "rojo" };
    return { txt: "Sin conectar", cl: "gris" };
  }

  /* las tarjetas de las cuatro apps, en cualquier contenedor (bienvenida, Cuentas, pantalla vacía) */
  function tarjetas(cont, opc = {}) {
    if (!cont) return;
    const extra = (datos && datos.puentes || []).map(p => p.red).filter(r => !ORDEN.includes(r) && INFO[r]);
    const html = ORDEN.concat(extra).map(r => {
      const p = deRed(r), e = textoEstado(p), con = p && (p.cuentas || []).length;
      return `<div class="pt-tarjeta" data-red="${r}" style="--rc:${R(r).rc}">
        <span class="pt-ico">${icoRed(REDES[r] ? r : "otro", false)}</span>
        <span class="pt-txt"><b>${esc(R(r).nombre)}</b><small class="pt-est ${e.cl}">${esc(e.txt)}</small></span>
        ${con ? `<button type="button" class="btn pt-salir" data-salir="${r}">Desconectar</button>` : `<button type="button" class="btn-aero pt-conectar" data-conectar="${r}">Conectar</button>`}
      </div>`;
    }).join("");
    cont.innerHTML = `<div class="pt-lista${opc.compacta ? " compacta" : ""}">${html}</div>`;
    cont.onclick = e => {
      const c = e.target.closest("[data-conectar]"), s = e.target.closest("[data-salir]"), t = e.target.closest(".pt-tarjeta");
      if (s) return desconectar(s.dataset.salir, () => tarjetas(cont, opc));
      if (c) asistente(c.dataset.conectar);
      else if (t) asistente(t.dataset.red);
    };
  }

  /* la ventana "Conecta tus mensajerías" (también es la bienvenida la primera vez) */
  async function abrir(opc = {}) {
    const el = Ventanas.abrir({
      id: "mensajerias", titulo: "Conecta tus mensajerías", icono: glifo("g-cuentas", ""), ancho: 520, alto: 600,
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll pt-bienvenida">
          ${opc.bienvenida ? `<div class="pt-hola"><img src="img/logo.svg" alt=""><div><h2>¡Bienvenido a Aló!</h2><p>Trae tus chats para tenerlos todos juntos, sin reels ni feed. Puedes conectar una, varias o ninguna: lo cambias cuando quieras desde el menú ▸ Cuentas conectadas.</p></div></div>` : `<p class="nota">Tus chats de cada app llegan a Aló! con su ícono. Lo que respondes desde aquí sale por esa app.</p>`}
          <div id="ptTarjetas"><div class="vacio-lista">Revisando tu servidor…</div></div>
          <p class="nota pt-letra">Ojo: WhatsApp, Instagram y Messenger no tienen una puerta oficial para esto, así que se entra igual que una app no oficial (como WhatsApp Web). Funciona bien, pero esas empresas podrían pedirte verificar tu cuenta. Tus mensajes pasan por el Servidor de Aló! de ${esc(servidorBonito())}, no por empresas de afuera.</p>
          ${opc.bienvenida ? '<div class="pt-pie"><button type="button" class="btn" id="ptDespues">Después</button></div>' : ""}
        </div>`;
        const d = $("#ptDespues", cuerpo);
        if (d) d.addEventListener("click", () => Ventanas.cerrar("mensajerias"));
      }
    });
    await cargar();
    if (el.isConnected) tarjetas($("#ptTarjetas", el));
  }

  const servidorBonito = () => { const s = Matrix.sesion(); return s ? s.hs.replace(/^https?:\/\//, "") : "tu PC"; };

  /* la primera vez que alguien entra con cuenta del servidor: se ofrece conectar sus apps (una vez por equipo) */
  async function bienvenida(usuario) {
    const clave = "bienvenidaPuentes:" + usuario;
    if (Almacen.leer(clave, false)) return;
    const r = await cargar();
    if (!r || !r.puentes) return;
    Almacen.escribir(clave, true);
    if (conectadas() === 0) abrir({ bienvenida: true });
  }

  async function desconectar(red, luego) {
    const p = deRed(red), c = p && (p.cuentas || [])[0];
    if (!c) return;
    if (!confirm("¿Desconectar " + R(red).nombre + " (" + nombreCuenta(c) + ") de Aló!? Tus chats siguen en tu celular.")) return;
    try {
      await api("POST", "/_alo/puentes/" + p.id + "/v3/logout/" + encodeURIComponent(c.id), {});
      App.toast({ titulo: R(red).nombre, texto: "Listo: " + R(red).nombre + " quedó desconectado de Aló!." });
    } catch (e) { App.toast({ titulo: "No se pudo desconectar", texto: e.message || "Revisa la conexión." }); }
    await cargar();
    if (luego) luego();
    App.refrescarPuentes();
  }

  /* ================= EL ASISTENTE ================= */
  function asistente(red) {
    if (!INFO[red]) return;
    const id = "conectar-" + red;
    const ctx = { red, info: INFO[red], login: null, vivo: true, ctrl: null, flujo: null };
    Ventanas.abrir({
      id, titulo: "Conectar " + R(red).nombre, icono: icoRed(REDES[red] ? red : "otro", false), ancho: 460, alto: 620,
      alCerrar: () => {
        ctx.vivo = false;
        if (ctx.ctrl) ctx.ctrl.abort();
        if (ctx.login && !ctx.listo) api("POST", "/_alo/puentes/" + ctx.info.id + "/v3/login/cancel/" + encodeURIComponent(ctx.login), {}).catch(() => {});
        cargar().then(App.refrescarPuentes);
      },
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll pt-asistente" style="--rc:${R(red).rc}"><div class="pt-cab">${icoRed(REDES[red] ? red : "otro", false)}<div><h2>${esc(R(red).nombre)}</h2><small>${esc(ctx.info.bajada)}</small></div></div><div class="pt-paso" aria-live="polite"></div></div>`;
        ctx.caja = $(".pt-paso", cuerpo);
        preparar(ctx);
      }
    });
  }

  const pintar = (ctx, html) => { if (ctx.vivo && ctx.caja) ctx.caja.innerHTML = html; return ctx.caja; };
  const cargandoHtml = t => `<div class="pt-espera"><span class="pt-rueda"></span><span>${esc(t)}</span></div>`;
  const errorHtml = (t, boton = "Intentar de nuevo") => `<div class="pt-error">⚠ ${esc(t)}</div><div class="pt-acciones"><button type="button" class="btn-aero" data-otra>${esc(boton)}</button></div>`;

  /* 1. que el puente esté encendido (la primera vez el servidor lo baja) */
  async function preparar(ctx) {
    pintar(ctx, cargandoHtml("Preparando " + R(ctx.red).nombre + "…"));
    let p;
    try {
      p = await api("POST", "/_alo/puentes/" + ctx.info.id + "/encender", {});
      for (let i = 0; ctx.vivo && i < 600; i++) {
        p = await api("GET", "/_alo/puentes/" + ctx.info.id);
        if (p.estado === "listo" || p.estado === "falta_config") break;
        if (p.estado === "falla" && i > 3) break;
        pintar(ctx, cargandoHtml(p.estado === "bajando" ? "Bajando el puente de " + R(ctx.red).nombre + " al servidor (una sola vez, puede tardar un par de minutos)…" : "Encendiendo el puente…"));
        await espera(1500);
      }
    } catch (e) {
      const c = pintar(ctx, errorHtml(e.status === 404 ? "Tu servidor de Aló! es de una versión sin puentes: actualízalo (instala Aló! 0.6 en el PC del servidor)." : "No se pudo hablar con el servidor: " + (e.message || "sin conexión")));
      $("[data-otra]", c).onclick = () => preparar(ctx);
      return;
    }
    if (!ctx.vivo) return;
    if (p.estado === "falta_config") return telegramClave(ctx, p);
    if (p.estado !== "listo") {
      const c = pintar(ctx, errorHtml((p.detalle || "El puente no quiso encender.") + " Si sigue pasando, reinicia el Servidor de Aló! en el PC."));
      $("[data-otra]", c).onclick = () => preparar(ctx);
      return;
    }
    const ya = (p.cuentas || [])[0];
    if (ya && !["BAD_CREDENTIALS", "LOGGED_OUT"].includes(estadoCuenta(ya))) {
      const c = pintar(ctx, `<div class="pt-listo">✓ Ya estás conectado como <b>${esc(nombreCuenta(ya))}</b>.</div><div class="pt-acciones"><button type="button" class="btn" data-otra>Conectar otra cuenta</button></div>`);
      $("[data-otra]", c).onclick = () => elegir(ctx, p);
      return;
    }
    elegir(ctx, p);
  }

  /* 2. la forma de entrar (la más cómoda primero; "otra forma" cambia a la siguiente) */
  function elegir(ctx, p, saltar) {
    const disp = (p.flujos || []).map(f => f.id);
    const orden = ctx.info.flujos().filter(f => disp.includes(f));
    if (!orden.length) {
      const c = pintar(ctx, errorHtml("Este puente no ofrece una forma de entrar que Aló! sepa mostrar todavía."));
      $("[data-otra]", c).onclick = () => preparar(ctx);
      return;
    }
    const i = saltar ? (orden.indexOf(ctx.flujo) + 1) % orden.length : 0;
    ctx.flujo = orden[i];
    ctx.otras = orden.filter(f => f !== ctx.flujo);
    ctx.p = p;
    empezar(ctx);
  }

  async function empezar(ctx) {
    pintar(ctx, cargandoHtml("Conectando con " + R(ctx.red).nombre + "…"));
    if (ctx.login) api("POST", "/_alo/puentes/" + ctx.info.id + "/v3/login/cancel/" + encodeURIComponent(ctx.login), {}).catch(() => {});
    ctx.login = null;
    try {
      const paso = await api("POST", "/_alo/puentes/" + ctx.info.id + "/v3/login/start/" + encodeURIComponent(ctx.flujo), {});
      ctx.login = paso.login_id;
      mostrar(ctx, paso);
    } catch (e) { fallo(ctx, e); }
  }

  function fallo(ctx, e) {
    if (!ctx.vivo || (e && e.name === "AbortError")) return;
    const c = pintar(ctx, errorHtml(traducirError(e)));
    $("[data-otra]", c).onclick = () => empezar(ctx);
  }

  function traducirError(e) {
    const t = (e && (e.datos && e.datos.error || e.message)) || "";
    if (/password|contraseña|credential/i.test(t)) return "La contraseña o el usuario no calzan. Revísalos y vuelve a intentar.";
    if (/code|código/i.test(t) && /invalid|incorrect|wrong/i.test(t)) return "Ese código no es. Revisa el último que te llegó.";
    if (/timed? ?out|expired|expir/i.test(t)) return "Se acabó el tiempo para escanear. Vuelve a intentar: sale un código nuevo.";
    if (/flood|rate|too many/i.test(t)) return "La app pidió esperar un rato antes de volver a intentar (muchos intentos seguidos).";
    return t ? "No se pudo: " + t : "No se pudo. Revisa tu conexión y vuelve a intentar.";
  }

  /* textos en castellano para cada paso conocido (si no, se usa el del puente) */
  const INSTRUCCION = {
    "fi.mau.whatsapp.login.qr": () => (esMovil() ? "En OTRO celular con tu WhatsApp, o pídele a alguien que te lo muestre: " : "") + "En tu celular abre WhatsApp ▸ Ajustes (o ⋮) ▸ Dispositivos vinculados ▸ Vincular un dispositivo, y apunta la cámara a este código.",
    "fi.mau.whatsapp.login.phone": () => "Escribe tu número de WhatsApp con el código del país (Chile: +56 9 …). WhatsApp te va a pedir un código en el celular.",
    "fi.mau.whatsapp.login.code": () => "En tu celular abre WhatsApp ▸ Ajustes ▸ Dispositivos vinculados ▸ Vincular un dispositivo ▸ «Vincular con el número de teléfono» y escribe este código:",
    "fi.mau.telegram.login.show_qr": () => "En tu celular abre Telegram ▸ Ajustes ▸ Dispositivos ▸ Vincular dispositivo de escritorio, y escanea este código.",
    "fi.mau.telegram.login.phone_number": () => "Escribe tu número de Telegram con el código del país (Chile: +56 9 …).",
    "fi.mau.telegram.login.code": () => "Telegram te mandó un código a la app (en el chat «Telegram»). Escríbelo aquí:",
    "fi.mau.telegram.login.code.incorrect": () => "Ese código no era. Escribe el último que te llegó:",
    "fi.mau.telegram.login.password": () => "Tu cuenta tiene verificación en dos pasos: escribe tu clave de Telegram.",
    "fi.mau.telegram.login.password.incorrect": () => "Esa clave no es. Inténtalo otra vez:",
    "fi.mau.meta.instagram.credentials": () => "Escribe tu usuario (o correo/teléfono) y tu contraseña de Instagram.",
    "fi.mau.meta.instagram.web_two_factor": () => "Instagram te mandó un código de verificación (SMS o app de autenticación). Escríbelo aquí:",
    "fi.mau.meta.credentials": () => "Escribe el correo o teléfono y la contraseña de tu cuenta de Facebook/Messenger.",
    "fi.mau.meta.history_pin": () => "Messenger pide el PIN de tus chats cifrados (el de 6 números que elegiste en Messenger) para traer la historia."
  };
  const ETIQUETA = { phone_number: "Número de teléfono", password: "Contraseña", "2fa_code": "Código", email: "Correo", username: "Usuario", token: "Código", captcha_code: "Lo que dice la imagen", url: "Dirección", domain: "Dominio" };
  const TIPO_INPUT = { phone_number: "tel", password: "password", email: "email", "2fa_code": "text", url: "url" };

  /* 3. cada paso: pedir datos, mostrar un QR o un código y esperar, o listo */
  function mostrar(ctx, paso) {
    if (!ctx.vivo) return;
    const instr = (INSTRUCCION[paso.step_id] || (() => paso.instructions || ""))();
    const otra = ctx.otras && ctx.otras.length && paso.type !== "complete" ? `<button type="button" class="lg-modo pt-otra" data-cambiar>${esc("Otra forma: " + (NOMBRE_FLUJO[ctx.otras[0]] || ctx.otras[0]))}</button>` : "";
    if (paso.type === "user_input") {
      const campos = ((paso.user_input || {}).fields || []).map(f => {
        const lab = esc(ETIQUETA[f.type] && !/[a-z]{3,} [a-z]/i.test(f.name || "") ? ETIQUETA[f.type] : (ETIQUETA[f.type] || f.name || f.id));
        if (f.type === "select") return `<label class="campo">${lab}<select name="${esc(f.id)}">${(f.options || []).map(o => `<option>${esc(o)}</option>`).join("")}</select></label>`;
        const auto = { phone_number: "tel", password: "current-password", email: "email", username: "username", "2fa_code": "one-time-code" }[f.type] || "off";
        const ph = f.type === "phone_number" ? "+56 9 1234 5678" : "";
        return `<label class="campo">${lab}<input name="${esc(f.id)}" type="${TIPO_INPUT[f.type] || "text"}" autocomplete="${auto}" placeholder="${esc(ph)}" value="${esc(f.default_value || "")}" ${f.pattern ? `pattern="${esc(f.pattern)}"` : ""} required autocapitalize="none" spellcheck="false"${f.type === "2fa_code" ? ' inputmode="numeric"' : ""}></label>`;
      }).join("");
      const c = pintar(ctx, `<p class="pt-instr">${esc(instr)}</p><form class="pt-form" novalidate>${campos}<div class="pt-acciones"><button class="btn-aero" type="submit">Seguir</button></div></form>${otra}`);
      const form = $("form", c);
      form.addEventListener("submit", async e => {
        e.preventDefault();
        const datosForm = {};
        let vacio = false;
        $$("input,select", form).forEach(i => { datosForm[i.name] = i.value.trim(); if (!i.value.trim()) vacio = true; });
        if (vacio) return form.animate([{ transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "none" }], { duration: 240 });
        if (datosForm.phone || Object.keys(datosForm).some(k => /phone/i.test(k))) Object.keys(datosForm).forEach(k => { if (/phone/i.test(k)) datosForm[k] = normalizarFono(datosForm[k]); });
        $("button[type=submit]", form).disabled = true;
        pintar(ctx, cargandoHtml("Revisando…"));
        enviarPaso(ctx, paso, "user_input", datosForm);
      });
      setTimeout(() => { const i = $("input", c); if (i && !esMovil()) i.focus(); }, 60);
    } else if (paso.type === "display_and_wait") {
      const d = paso.display_and_wait || {};
      let vista = "";
      if (d.type === "qr") {
        try { vista = `<div class="pt-qr">${QR.svg(d.data || "", { nivel: "L", tam: 236, etiqueta: "Código QR para vincular " + R(ctx.red).nombre })}</div>`; }
        catch (e) { vista = `<div class="pt-error">No se pudo dibujar el código.</div>`; }
      } else if (d.type === "code") vista = `<div class="pt-codigo" aria-label="Código">${esc(d.data || "")}</div><button type="button" class="btn pt-copiar" data-copiar="${esc(d.data || "")}">Copiar código</button>`;
      else if (d.type === "emoji") vista = `<div class="pt-codigo">${esc(d.data || "")}</div>`;
      const c = pintar(ctx, `<p class="pt-instr">${esc(instr)}</p>${vista}<div class="pt-espera chica"><span class="pt-rueda"></span><span>Esperando que lo confirmes en tu celular…</span></div>${otra}`);
      const cp = $("[data-copiar]", c);
      if (cp) cp.onclick = () => { try { navigator.clipboard.writeText(cp.dataset.copiar); cp.textContent = "¡Copiado!"; } catch (e) { /* sin portapapeles */ } };
      enviarPaso(ctx, paso, "display_and_wait", {});
    } else if (paso.type === "complete") {
      ctx.listo = true;
      pintar(ctx, `<div class="pt-listo">${icoRed(REDES[ctx.red] ? ctx.red : "otro", false)}<h3>¡${esc(R(ctx.red).nombre)} conectado!</h3><p>Tus chats van a ir apareciendo en la lista en unos segundos (los más recientes primero). Lo que respondas desde Aló! sale por ${esc(R(ctx.red).nombre)}.</p><div class="pt-acciones"><button type="button" class="btn-aero" data-cerrar>Ver mis chats</button></div></div>`);
      $("[data-cerrar]", ctx.caja).onclick = () => { Ventanas.cerrar("conectar-" + ctx.red); Ventanas.cerrar("mensajerias"); App.irAChats(ctx.red); };
      Sonido.tocar("mensaje");
      cargar().then(App.refrescarPuentes);
    } else if (paso.type === "cookies") {
      const c = pintar(ctx, errorHtml(R(ctx.red).nombre + " pidió una verificación extra que se hace en su página. Abre " + ((paso.cookies || {}).url || "la app") + " en el navegador, confirma que eras tú, y vuelve a intentar aquí.", "Volver a intentar"));
      $("[data-otra]", c).onclick = () => empezar(ctx);
    } else {
      const c = pintar(ctx, errorHtml("Este paso todavía no se puede hacer desde Aló! (" + paso.type + "). Prueba la otra forma de entrar.", "Otra forma"));
      $("[data-otra]", c).onclick = () => elegir(ctx, ctx.p, true);
    }
    const cambiar = $("[data-cambiar]", ctx.caja);
    if (cambiar) cambiar.onclick = () => elegir(ctx, ctx.p, true);
  }

  async function enviarPaso(ctx, paso, tipo, cuerpo) {
    ctx.ctrl = new AbortController();
    try {
      const sig = await api("POST", "/_alo/puentes/" + ctx.info.id + "/v3/login/step/" + encodeURIComponent(paso.login_id || ctx.login) + "/" + encodeURIComponent(paso.step_id) + "/" + tipo, cuerpo, { signal: ctx.ctrl.signal });
      if (!sig.login_id) sig.login_id = paso.login_id || ctx.login;
      mostrar(ctx, sig);
    } catch (e) { fallo(ctx, e); }
  }

  /* +56 9 1234 5678 → +56912345678; si escriben 9 1234 5678 se asume Chile */
  function normalizarFono(t) {
    let n = String(t || "").replace(/[^\d+]/g, "");
    if (!n.startsWith("+")) n = /^9\d{8}$/.test(n) ? "+56" + n : "+" + n.replace(/^0+/, "");
    return n;
  }

  /* Telegram necesita una "clave de app" del dueño del servidor (gratis, en my.telegram.org) */
  function telegramClave(ctx, p) {
    if (!p.configurable) {
      pintar(ctx, `<div class="pt-error">Telegram todavía no está activado en este servidor.</div><p class="pt-instr">Pídele al dueño del servidor de Aló! que entre a Aló! ▸ Cuentas conectadas ▸ Telegram, y siga los pasos (le toma 2 minutos, una sola vez).</p>`);
      return;
    }
    const c = pintar(ctx, `<p class="pt-instr">Telegram pide que cada servidor tenga su propia «clave de app». Es gratis y se hace una sola vez:</p>
      <ol class="pt-pasos"><li>Abre <a href="https://my.telegram.org/apps" target="_blank" rel="noopener">my.telegram.org/apps</a> y entra con tu número (el código te llega a Telegram).</li>
        <li>Llena «App title» (por ejemplo <i>Alo casa</i>) y «Short name» (<i>alocasa</i>). Lo demás puede quedar igual. Toca «Create application».</li>
        <li>Copia aquí los dos datos que aparecen:</li></ol>
      <form class="pt-form"><label class="campo">App api_id (solo números)<input name="api_id" inputmode="numeric" required autocomplete="off"></label>
        <label class="campo">App api_hash (32 letras y números)<input name="api_hash" required autocomplete="off" spellcheck="false" autocapitalize="none" maxlength="40"></label>
        <div class="pt-acciones"><button class="btn-aero" type="submit">Activar Telegram</button></div></form>
      <p class="nota">Esa clave queda guardada solo en tu PC (el servidor). Sirve para todas las personas de tu servidor.</p>`);
    $("form", c).addEventListener("submit", async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api("POST", "/_alo/puentes/telegram/clave", { api_id: f.api_id.value.trim(), api_hash: f.api_hash.value.trim() });
        preparar(ctx);
      } catch (err) {
        let er = $(".pt-error", c);
        if (!er) { er = nodo('<div class="pt-error"></div>'); c.prepend(er); }
        er.textContent = "⚠ " + (err.message || "No se pudo guardar.");
      }
    });
  }

  const espera = ms => new Promise(r => setTimeout(r, ms));

  return { cargar, tarjetas, abrir, bienvenida, asistente, esBot, hay, datos: () => datos, conectadas, desconectar, textoEstado, deRed };
})();
