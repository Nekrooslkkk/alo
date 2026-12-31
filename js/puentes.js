/* ALÓ! · puentes.js — "Conecta tus mensajerías": WhatsApp, Instagram, Messenger y Telegram adentro de Aló!.
   El Servidor de Aló! (el PC de la casa) corre un "puente" por cada app. Aquí está todo lo que ve la persona:
   las tarjetas de cada app (conectada o no), y el asistente paso a paso para entrar:
     - WhatsApp: escanear un QR desde el celular, o un código de 8 letras (si Aló! está en el mismo celular).
     - Instagram y Messenger: usuario y contraseña (y el código de verificación si lo piden).
     - Telegram: tu número y el código que te llega a Telegram (o un QR). Se activa una vez, con una clave gratis de my.telegram.org.
   La app le habla al servidor por /_alo/puentes; el servidor le pasa todo al puente a nombre de quien pide. */
"use strict";
const Puentes = (() => {
  const ORDEN = ["wa", "ig", "fb", "tg"];
  const INFO = {
    wa: { id: "whatsapp", flujos: () => (esMovil() ? ["phone", "qr"] : ["qr", "phone"]),
      bajada: "Se vincula como un dispositivo más, igual que WhatsApp Web. Tus chats siguen en el celular." },
    ig: { id: "instagram", flujos: () => ["android"],
      bajada: "Entras con tu usuario y contraseña de Instagram, como en la app del celu. Solo mensajes directos: sin reels ni feed." },
    fb: { id: "messenger", flujos: () => ["messenger-lite-android", "messenger-lite"],
      bajada: "Entras con el correo o teléfono y la contraseña de tu Facebook. Solo los chats de Messenger." },
    tg: { id: "telegram", flujos: () => (esMovil() ? ["phone", "qr"] : ["qr", "phone"]),
      bajada: "Entras con tu número: Telegram te manda un código a la app. Si tienes clave de 2 pasos, te la pide." }
  };
  const NOMBRE_FLUJO = { qr: "Escanear un QR", phone: "Con un código de 8 letras", android: "Usuario y contraseña (como en el celu)", "instagram-password": "Usuario y contraseña (web)",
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
      .then(async r => {
        /* en el celu: si algo de una app no alcanzó a copiarse del PC, se está trayendo (servidor/enlace.go ▸ reparar) */
        if (Motor.enUso()) try { r.enlace = (await api("GET", "/_alo/enlace")).enlace; } catch (e) { /* sin enlace */ }
        datos = r; (r.puentes || []).forEach(p => bots.add(p.bot)); if (conCuentas) { verSesion(); anotarFono(); } return r;
      })
      .catch(() => null)
      .finally(() => { cargando = null; });
    return cargando;
  }

  /* 0.9.5 · Instagram tiene dos sesiones: la «de la app» (deja todo) y la web antigua, que recibe y manda texto pero no publica estados y a
     veces no manda stickers ni fotos. Los que se conectaron antes tienen la antigua: se ofrece renovarla (entrar de nuevo una vez; los chats quedan) */
  let vieja = false, preguntado = 0;
  function verSesion() {
    const p = deRed("ig");
    if (!p || !(p.cuentas || []).length) { vieja = false; return; }
    if (Date.now() - preguntado < 10 * 60000) return;
    preguntado = Date.now();
    api("GET", "/_alo/puentes/instagram/v3/alo/estado").then(r => {
      const antes = vieja; vieja = r.nativa === false;
      if (antes !== vieja) App.refrescarPuentes();
      if (vieja && Date.now() - Almacen.leer("renovarIg", 0) > 3 * 86400000) {
        Almacen.escribir("renovarIg", Date.now());
        App.toast({ id: "renovar-ig", titulo: "Renueva tu Instagram", texto: "Está con el sistema antiguo, que no deja subir estados ni mandar todo. Es un minuto y una sola vez: tócame.", red: "ig", dura: 20000, alClick: () => renovar("ig") });
      }
    }).catch(() => { preguntado = Date.now() - 8 * 60000; /* puente de antes o apagado */ });
  }
  const porRenovar = red => red === "ig" && vieja;
  function renovar(red) { asistente(red, true); }

  /* tu número de WhatsApp y de Telegram, para no volver a escribirlo al conectar otro equipo. Se guarda solo en este */
  function anotarFono() { const f = Almacen.leer("misFonos", {}); let cambio = false; ["wa", "tg"].forEach(r => { const c = ((deRed(r) || {}).cuentas || [])[0], n = c && ((c.profile || {}).phone || (/^\d{8,15}$/.test(c.id || "") && r === "wa" ? "+" + c.id : "")); if (n && f[r] !== n) { f[r] = n; cambio = true; } }); if (cambio) Almacen.escribir("misFonos", f); }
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
      if (porRenovar(p.red)) return { txt: "Conectado con el sistema antiguo: renuévalo para subir estados y mandar stickers", cl: "ambar" };
      return { txt: "Conectado" + (nombreCuenta(c) ? " como " + nombreCuenta(c) : ""), cl: "verde" };
    }
    if (p.estado === "bajando") return { txt: "Preparando (se baja una sola vez)…", cl: "ambar" };
    if (p.estado === "encendiendo") return { txt: "Encendiendo…", cl: "ambar" };
    if (p.estado === "falta_config") return { txt: p.configurable ? "Actívala una vez (2 minutos)" : "Se activa una vez, desde Aló! en el PC", cl: "gris" };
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
        ${con && porRenovar(r) ? `<button type="button" class="btn-aero pt-conectar" data-renovar="${r}">Renovar</button>` : ""}${con && r === "wa" ? '<button type="button" class="btn pt-salir" data-ajustes="wa">Ajustes</button>' : r === "ig" ? '<button type="button" class="btn pt-salir" data-copia="ig">Copia</button>' : ""}${con ? `<button type="button" class="btn pt-salir" data-salir="${r}">Desconectar</button>` : `<button type="button" class="btn-aero pt-conectar" data-conectar="${r}">Conectar</button>`}
      </div>`;
    }).join("");
    cont.innerHTML = `<div class="pt-lista${opc.compacta ? " compacta" : ""}">${html}</div>`;
    cont.onclick = e => {
      const c = e.target.closest("[data-conectar]"), s = e.target.closest("[data-salir]"), t = e.target.closest(".pt-tarjeta");
      const rn = e.target.closest("[data-renovar]");
      if (rn) return renovar(rn.dataset.renovar);
      if (e.target.closest("[data-ajustes]")) return WhatsApp.abrir(); if (e.target.closest("[data-copia]")) return Copias.abrir();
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

  const servidorBonito = () => { const s = Matrix.sesion(); return s && !(typeof Tunel !== "undefined" && s.hs === Tunel.BASE) ? s.hs.replace(/^https?:\/\//, "") : "tu PC"; };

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
  function asistente(red, renueva) {
    if (!INFO[red]) return;
    const id = "conectar-" + red;
    const ctx = { renueva: !!renueva, red, info: INFO[red], login: null, vivo: true, ctrl: null, flujo: null };
    Ventanas.abrir({
      id, titulo: "Conectar " + R(red).nombre, icono: icoRed(REDES[red] ? red : "otro", false), ancho: 460, alto: 620,
      alCerrar: () => {
        ctx.vivo = false;
        if (ctx.ctrl) ctx.ctrl.abort();
        if (ctx.login && !ctx.listo) api("POST", "/_alo/puentes/" + ctx.info.id + "/v3/login/cancel/" + encodeURIComponent(ctx.login), {}).catch(() => {});
        preguntado = 0;
        cargar().then(App.refrescarPuentes);
      },
      contenido: cuerpo => {
        cuerpo.innerHTML = `<div class="v-scroll pt-asistente" style="--rc:${R(red).rc}"><div class="pt-cab">${icoRed(REDES[red] ? red : "otro", false)}<div><h2>${esc(R(red).nombre)}</h2><small>${esc(renueva ? "Entra una vez más y queda con la sesión nueva. Tus chats siguen donde están." : ctx.info.bajada)}</small></div></div><div class="pt-paso" aria-live="polite"></div></div>`;
        ctx.caja = $(".pt-paso", cuerpo);
        preparar(ctx);
      }
    });
  }

  const pintar = (ctx, html) => { if (ctx.vivo && ctx.caja) ctx.caja.innerHTML = html; return ctx.caja; };
  const cargandoHtml = t => `<div class="pt-espera"><span class="pt-rueda"></span><span>${esc(t)}</span></div>`;
  const errorHtml = (t, boton = "Intentar de nuevo") => `<div class="pt-error">⚠ ${esc(t)}</div><div class="pt-acciones"><button type="button" class="btn-aero" data-otra>${esc(boton)}</button></div>`;

  /* con cuánto lleva de verdad: antes decía «puede tardar un par de minutos» y no se sabía si estaba pegado */
  const vaHtml = (t, a, nota) => `<div class="pt-va">${icoRed("alo", false)}<span class="vista-progreso ${a > 0 ? "det" : "lenta"} grande"><i${a > 0 ? ` style="width:${Math.round(a * 100)}%"` : ""}></i></span><b>${esc(t)}</b>${nota ? `<small>${esc(nota)}</small>` : ""}</div>`;
  /* 1. que el puente esté encendido (la primera vez el servidor lo baja) */
  async function preparar(ctx, igual) {
    pintar(ctx, cargandoHtml("Preparando " + R(ctx.red).nombre + "…"));
    let p;
    /* 0.9.12.4 · en el celu, lo de esta app no alcanzó a copiarse del PC: primero se trae, o tus chats saldrían repetidos */
    const falta = () => ((((datos || {}).enlace || {}).apps) || {})[ctx.info.id];
    while (ctx.vivo && !igual && Motor.enUso() && falta()) {
      const f = falta(), n = R(ctx.red).nombre, c = pintar(ctx, vaHtml(f.fase === "esperando" ? "Falta traer lo de " + n + " desde tu PC" : "Trayendo lo de " + n + " desde tu PC", f.avance, f.fase === "esperando" ? "Prende el PC con Aló! abierto, en el mismo WiFi que este celu. Sigue solo." : "Así tus chats de " + n + " no salen repetidos.") + '<button type="button" class="lg-modo pt-otra" data-igual>Conectar igual (los chats pueden salir repetidos)</button>');
      if (c) $("[data-igual]", c).onclick = () => { igual = true; }; for (let i = 0; i < 6 && !igual && ctx.vivo; i++) await espera(250); await cargar();
    }
    try {
      p = await api("POST", "/_alo/puentes/" + ctx.info.id + "/encender", {});
      for (let i = 0; ctx.vivo && i < 600; i++) {
        p = await api("GET", "/_alo/puentes/" + ctx.info.id);
        if (p.estado === "listo" || p.estado === "falta_config") break;
        if (p.estado === "falla" && i > 3) break;
        pintar(ctx, vaHtml(p.estado === "bajando" ? "Bajando lo que falta para " + R(ctx.red).nombre : "Encendiendo " + R(ctx.red).nombre, p.avance || 0, p.estado === "bajando" ? "Es una sola vez." : p.lento ? "Este equipo está ocupado: va lento, pero va." : ""));
        await espera(700);
      }
    } catch (e) {
      const c = pintar(ctx, errorHtml(e.status === 404 ? "Tu servidor de Aló! es de una versión sin puentes: actualízalo (instala Aló! 0.6 en el PC del servidor)." : "No se pudo hablar con el servidor: " + (e.message || "sin conexión")));
      $("[data-otra]", c).onclick = () => preparar(ctx);
      return;
    }
    if (!ctx.vivo) return;
    if (p.estado === "falta_config") return telegramClave(ctx, p);
    if (p.estado !== "listo") {
      const c = pintar(ctx, errorHtml((p.detalle || "El puente no quiso encender.") + " Se sigue intentando solo."));
      $("[data-otra]", c).onclick = () => preparar(ctx, true);
      return;
    }
    const ya = (p.cuentas || [])[0];
    if (ya && !ctx.renueva && !["BAD_CREDENTIALS", "LOGGED_OUT"].includes(estadoCuenta(ya))) {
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
    const crudo = (e && (e.datos && e.datos.error || e.message)) || "";
    if (crudo) App.anotarError("Conectar " + R(ctx.red).nombre + ": " + crudo);
    const c = pintar(ctx, errorHtml(traducirError(e)) + (crudo ? `<details class="pt-detalle"><summary>Detalle (para Claude y Gemini)</summary><code>${esc(crudo)}</code></details>` : ""));
    $("[data-otra]", c).onclick = () => empezar(ctx);
  }

  /* lo que dicen los puentes (en inglés) → castellano. Lo que no se conoce se muestra tal cual. */
  const FRASES = {
    "Enter your Instagram email or username and password.": "Escribe tu usuario (o correo o teléfono) y tu contraseña de Instagram.",
    "Enter both your Instagram email or username and password.": "Falta el usuario o la contraseña.",
    "Email or username": "Usuario, correo o teléfono", "Password": "Contraseña", "Verification code": "Código de verificación",
    "The email address or username for your Instagram account.": "", "Your Instagram password.": "", "The verification code for your Instagram account.": "",
    "Enter your Instagram verification code.": "Escribe el código de verificación que te mandó Instagram.",
    "Enter the verification code Instagram sent to your phone by SMS.": "Instagram te mandó un código por SMS. Escríbelo aquí:",
    "Enter the verification code Instagram sent to your WhatsApp.": "Instagram te mandó un código por WhatsApp. Escríbelo aquí:",
    "Enter the verification code Instagram sent to your email.": "Instagram te mandó un código a tu correo. Escríbelo aquí:",
    "Enter the verification code Instagram sent to your phone by WhatsApp or SMS.": "Instagram te mandó un código por WhatsApp o SMS. Escríbelo aquí:",
    "Enter the verification code from your authenticator app.": "Escribe el código de tu app de autenticación (Google Authenticator, Authy…).",
    "Enter the verification code to continue creating the Instagram messaging session.": "Escribe el código para terminar de entrar.",
    "Choose one of the verification methods Instagram offered.": "¿Dónde quieres que Instagram te mande el código?",
    "Approve on another device": "Aprobar en la app de Instagram del celu",
    "Approve this login in the Instagram app on another device where you're signed in.": "Abre Instagram en tu celu: te va a preguntar si eras tú. Toca «Fui yo» / «Aprobar» y vuelve aquí.",
    "Instagram did not accept that code. Check that it is the latest code from Instagram, then try again.": "Instagram no aceptó ese código. Revisa que sea el último que te llegó y vuelve a escribirlo.",
    "Instagram did not accept that code. Check the latest code and try again, or go back to choose another method.": "Instagram no aceptó ese código. Prueba con el último que te llegó, o elige otra forma de recibirlo.",
    "Instagram rejected that code. A fresh SMS code was requested. Enter it when it arrives.": "Ese código no sirvió: Instagram te mandó uno nuevo por SMS. Escríbelo cuando llegue.",
    "The request did not complete on this device. Enter a fresh verification code and try again.": "No alcanzó a llegar. Escribe el código más nuevo y vuelve a intentar.",
    "The verification request did not complete on this device. Enter the code again to retry.": "No alcanzó a llegar. Escribe el código otra vez.",
    "The request did not complete on this device. Please try again.": "No alcanzó a llegar a Instagram. Vuelve a intentar.",
    "Instagram couldn't sign you in. Check your account in Instagram before trying again.": "Instagram no te dejó entrar. Abre Instagram en el celu (puede que te pregunte si eras tú) y vuelve a intentar.",
    "Instagram didn't accept that username or password. Check your credentials and try again.": "Instagram no aceptó ese usuario o contraseña. Revísalos y vuelve a intentar.",
    "Instagram is temporarily limiting login attempts from this network. Wait a while or try a different network before starting a new login.": "Instagram está frenando los intentos desde esta red. Espera un rato (o prueba con otra red) y vuelve a intentar.",
    "Instagram is temporarily limiting verification attempts. Wait a while before starting a new login.": "Instagram está frenando los intentos de código. Espera un rato antes de volver a intentar.",
    "Instagram is limiting code requests. You can still enter a code you've received or use another available method.": "Instagram no quiere mandar más códigos por ahora: escribe uno que ya te haya llegado o elige otra forma.",
    "Instagram couldn't send another code. Wait before trying again, or use another available method.": "Instagram no pudo mandar otro código. Espera un poco o elige otra forma.",
    "Instagram reported a problem with verification. Check the code or choose another available method.": "Instagram tuvo un problema con la verificación. Revisa el código o elige otra forma.",
    "Instagram couldn't complete this sign-in step. Try again.": "Instagram no pudo terminar este paso. Vuelve a intentar.",
    "Instagram needs you to finish a verification step. Complete it in the browser (you may need to sign in again), then your login will continue here.": "Instagram pide una verificación extra en su página.",
    "Instagram wants this sign-in approved on a device you've used before and isn't offering a code right now. Wait a few hours, then try once more.": "Instagram quiere que apruebes la entrada desde un celu donde ya usas Instagram, y ahora no manda código. Espera unas horas y vuelve a intentar.",
    "Instagram wants you to add a new email address to your account. Do that in the Instagram app or on instagram.com, then start a new login.": "Instagram pide que agregues un correo nuevo a tu cuenta (en la app o en instagram.com). Hazlo y vuelve a intentar.",
    "Instagram requires an interactive CAPTCHA check. This login flow cannot display that check yet.": "Instagram pide un «no soy un robot» que Aló! todavía no puede mostrar. Entra una vez a instagram.com desde este PC y vuelve a intentar.",
    "This Instagram login session expired. Start the login again.": "Se acabó el tiempo. Empieza de nuevo.",
    "Your device couldn't load the Instagram inbox. Check your connection and retry to finish signing in.": "No se pudieron cargar tus mensajes de Instagram. Revisa la conexión y reintenta.",
    "Finish signing in": "Terminar de entrar", "Retry loading inbox": "Reintentar", "Choose the Instagram profile to connect": "¿Qué perfil de Instagram conecto?",
    "Instagram profile": "Perfil de Instagram", "Verification method": "Cómo quieres verificar", "Enter code": "Escribir el código", "Resend code": "Mandarme otro código",
    "Try another method": "Probar otra forma", "Instagram didn't continue with that method. Choose it again or pick another one.": "Instagram no siguió con esa forma. Elígela de nuevo o prueba otra.",
    "Couldn't confirm whether Instagram sent another code. Check for a message before requesting another.": "No se sabe si Instagram mandó otro código. Revisa si te llegó antes de pedir otro.",
    "Complete a fresh CAPTCHA to continue this login.": "Completa de nuevo el «no soy un robot».",
    "Complete Instagram's CAPTCHA in the embedded browser. Your login will continue here afterwards.": "Instagram pide un «no soy un robot»."
  };
  const PATRONES = [
    [/^Enter your Instagram verification code from (.+?)\.?$/i, m => "Escribe el código que te mandó Instagram por " + metodo(m[1]) + ":"],
    [/^Instagram requires a verification code via (.+?)\.?$/i, m => "Instagram pide un código. Te lo manda por " + metodo(m[1]) + "."],
    [/^Instagram accepted the request for another code via (.+?)\.?$/i, m => "Listo: Instagram te va a mandar otro código por " + metodo(m[1]) + "."],
    [/^(.+?) If it hasn't arrived, go back and choose Resend code\.?$/i, m => tr(m[1]) + " Si no te llega, elige «Mandarme otro código»."],
    [/^Instagram sent a notification to your (.+?)\. Open it on that device, then tap (\S+) to approve this login\.?$/i, m => "📱 Instagram le mandó un aviso a tu " + m[1] + ". Ábrelo y toca el número <<" + m[2] + ">> para aprobar."],
    [/^Open the Instagram notification on your other device, then tap (\S+) to approve this login\.?$/i, m => "📱 Abre el aviso de Instagram en tu celu y toca el número <<" + m[1] + ">> para aprobar."],
    [/^Instagram sent a notification to your (.+?)\. Approve this login in the Instagram app on that device\.?$/i, m => "📱 Instagram le mandó un aviso a tu " + m[1] + ". Ábrelo y toca «Fui yo» / «Aprobar»."],
    [/^Instagram requires a verification code via (.+?)\. Choose an action below\.?$/i, m => "Instagram pide un código por " + metodo(m[1]) + ". ¿Qué hacemos?"],
    [/^SMS to (.+)$/i, m => "SMS al " + m[1]], [/^Text message to (.+)$/i, m => "SMS al " + m[1]], [/^WhatsApp to (.+)$/i, m => "WhatsApp al " + m[1]],
    [/^Email to (.+)$/i, m => "Correo a " + m[1]], [/^Authenticat(or|ion) app$/i, () => "App de autenticación"]
  ];
  const metodo = t => ({ sms: "SMS", "text message": "SMS", email: "correo", whatsapp: "WhatsApp", "authenticator app": "tu app de autenticación" }[String(t).toLowerCase()] || t);
  function tr(t) {
    if (!t) return "";
    if (Object.prototype.hasOwnProperty.call(FRASES, t)) return FRASES[t];
    for (const [re, f] of PATRONES) { const m = re.exec(t); if (m) return f(m); }
    return t;
  }

  function traducirError(e) {
    const t = tr((e && (e.datos && e.datos.error || e.message)) || "");
    if (/password|contraseña|credential/i.test(t)) return "La contraseña o el usuario no calzan. Revísalos y vuelve a intentar.";
    if (/code|código/i.test(t) && /invalid|incorrect|wrong/i.test(t)) return "Ese código no es. Revisa el último que te llegó.";
    if (/timed? ?out|expired|expir/i.test(t)) return "Se acabó el tiempo para escanear. Vuelve a intentar: sale un código nuevo.";
    if (/flood|rate|too many/i.test(t)) return "La app pidió esperar un rato antes de volver a intentar (muchos intentos seguidos).";
    if (t && /[áéíóúñ¿¡]/i.test(t)) return t; // ya venía traducido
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
    /* Instagram cambia el mensaje del mismo paso (código malo, código nuevo…): se muestra el suyo, traducido */
    const delPuente = tr(paso.instructions || "");
    const instr = ctx.red === "ig" && delPuente ? delPuente : (INSTRUCCION[paso.step_id] || (() => delPuente))();
    const fuisteTu = ctx.red === "ig" && paso.type === "user_input" ? '<p class="pt-nota-ig">📱 Ten Instagram abierto en tu celu. Si te pregunta <b>«¿Fuiste tú?»</b> o te pide aprobar un inicio de sesión, toca <b>«Fui yo»</b>: es Aló! entrando.</p>' : "";
    const otra = ctx.otras && ctx.otras.length && paso.type !== "complete" ? `<button type="button" class="lg-modo pt-otra" data-cambiar>${esc("Otra forma: " + (NOMBRE_FLUJO[ctx.otras[0]] || ctx.otras[0]))}</button>` : "";
    if (paso.type === "user_input") {
      const campos = ((paso.user_input || {}).fields || []).map(f => {
        const lab = esc(tr(f.name) !== f.name ? tr(f.name) : ETIQUETA[f.type] && !/[a-z]{3,} [a-z]/i.test(f.name || "") ? ETIQUETA[f.type] : (ETIQUETA[f.type] || f.name || f.id));
        /* elegir (dónde llega el código, qué perfil…): tarjetas grandes en vez de una lista que no da confianza */
        if (f.type === "select") return `<fieldset class="pt-opciones"><legend>${lab}</legend>${(f.options || []).map((o, k) => `<label class="pt-op"><input type="radio" name="${esc(f.id)}" value="${esc(o)}"${k === 0 ? " checked" : ""}><span>${esc(tr(o))}</span></label>`).join("")}</fieldset>`;
        /* el código nunca se autocompleta: el navegador ofrecía el de la vez anterior (y Instagram lo rechazaba) */
        const auto = { phone_number: "tel", password: "current-password", email: "email", username: "username" }[f.type] || "off";
        const ph = f.type === "phone_number" ? "+56 9 1234 5678" : "";
        return `<label class="campo">${lab}<input name="${esc(f.id)}" data-tipo="${esc(f.type)}" type="${TIPO_INPUT[f.type] || "text"}" autocomplete="${auto}" placeholder="${esc(ph)}" value="${f.type === "2fa_code" ? "" : esc(f.default_value || (f.type === "phone_number" && Almacen.leer("misFonos", {})[ctx.red]) || "")}" ${f.pattern ? `pattern="${esc(f.pattern)}"` : ""} required autocapitalize="none" spellcheck="false"${f.type === "2fa_code" ? ' inputmode="numeric" class="pt-codigo-in" maxlength="10"' : ""}></label>`;
      }).join("");
      const c = pintar(ctx, `<p class="pt-instr">${esc(instr).replace(/&lt;&lt;(\S+?)&gt;&gt;/g, '<b class="pt-tocar">$1</b>')}</p>${fuisteTu}<form class="pt-form" novalidate>${campos}<div class="pt-acciones"><button class="btn-aero" type="submit">Seguir</button></div></form>${otra}`);
      const form = $("form", c);
      form.addEventListener("submit", async e => {
        e.preventDefault();
        const datosForm = {};
        let vacio = false;
        $$("input,select", form).forEach(i => {
          if (i.type === "radio") { if (i.checked) datosForm[i.name] = i.value; return; } // la opción tal cual la mandó el puente
          const v = i.dataset.tipo === "2fa_code" ? i.value.replace(/\s+/g, "") : i.value.trim();
          datosForm[i.name] = i.dataset.tipo === "phone_number" ? normalizarFono(v) : v;
          if (!v) vacio = true;
        });
        if (vacio) return form.animate([{ transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "none" }], { duration: 240 });
        /* ¿el mismo código que ya se mandó? Instagram manda uno nuevo cada vez: hay que usar el último que llegó */
        const codigo = $$("input", form).filter(i => i.dataset.tipo === "2fa_code").map(i => i.value.replace(/\s+/g, ""))[0];
        if (codigo && (ctx.codigosUsados || []).includes(codigo)) {
          let av = $(".pt-aviso-codigo", form);
          if (!av) { av = document.createElement("p"); av.className = "pt-aviso-codigo"; form.insertBefore(av, $(".pt-acciones", form)); }
          av.textContent = "Ese código ya lo mandaste y no sirvió. Espera el código NUEVO (el último SMS, correo o aviso que te llegó) y escríbelo aquí.";
          return form.animate([{ transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "none" }], { duration: 240 });
        }
        if (codigo) (ctx.codigosUsados = ctx.codigosUsados || []).push(codigo);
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
      const c = pintar(ctx, `<p class="pt-instr">${esc(instr).replace(/&lt;&lt;(\S+?)&gt;&gt;/g, '<b class="pt-tocar">$1</b>')}</p>${vista}<div class="pt-espera chica"><span class="pt-rueda"></span><span>Esperando que lo confirmes en tu celular…</span></div>${otra}`);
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

  /* Telegram necesita una "clave de app" por servidor (gratis, en my.telegram.org) */
  function telegramClave(ctx, p) {
    if (!p.configurable) {
      pintar(ctx, `<p class="pt-instr"><b>Telegram se activa una sola vez, en el PC del servidor.</b></p><ol class="pt-pasos"><li>Abre Aló! en ese PC y entra con un clic.</li><li>Cuentas conectadas ▸ Telegram: son 2 minutos.</li><li>Vuelve aquí y pon tu número.</li></ol>`);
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

  /* 0.9.12.4 · una app no se pudo encender: qué pasó, y un botón para intentarlo ya */
  function quePaso(red) {
    const id = "paso-" + red;
    Ventanas.abrir({ id, titulo: R(red).nombre, icono: icoRed(red, false), ancho: 400, alto: 300, sinMax: true, redimensionable: false, contenido: cuerpo => {
      const p = deRed(red) || {}, d = String(p.detalle || ""), corto = d.replace(/Lo último que dijo:[\s\S]*/, "").trim(), largo = d.slice(corto.length).trim();
      cuerpo.innerHTML = `<div class="v-scroll pt-asistente"><div class="pt-error">⚠ ${esc(R(red).nombre)} no pudo encenderse.</div><p class="nota">${esc(corto || "Se sigue intentando solo.")}</p>${largo ? `<details class="pt-detalle"><summary>Detalle (para Claude)</summary><code>${esc(largo)}</code></details>` : ""}<div class="pt-acciones"><button type="button" class="btn-aero" data-ya>Intentar ahora</button></div></div>`;
      $("[data-ya]", cuerpo).onclick = async e => { e.target.disabled = true; try { await api("POST", "/_alo/puentes/" + INFO[red].id + "/reiniciar", {}); Ventanas.cerrar(id); await cargar(); App.refrescarPuentes(); } catch (er) { e.target.disabled = false; App.toast({ titulo: R(red).nombre, texto: er.message || "No se pudo." }); } };
    } });
  }

  return { quePaso, renovar, porRenovar, cargar, tarjetas, abrir, bienvenida, asistente, esBot, hay, datos: () => datos, conectadas, desconectar, textoEstado, deRed };
})();
