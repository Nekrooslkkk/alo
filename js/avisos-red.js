/* ALÓ! · avisos-red.js — cuando una app no le entrega algo a Aló! (0.9, pedido de Vicente: «entonces no tiene sentido»).
   Los puentes lo decían en inglés y te mandaban al celu. Aquí se dice qué es, en castellano, se rescata lo que sí venía (el
   título, el enlace), y hay un botón para verlo SIN salir de Aló!. */
"use strict";
const AvisosRed = (() => {
  /* [qué dice el puente, ícono, qué se muestra, ¿se puede ver en la ventana de la app?] */
  const REGLAS = [
    [/view once|only be (viewed|played|replayed)|restricted.*once/i, "👁️", "Una foto o video para ver una sola vez", true],
    [/restricted chat/i, "🔒", "Este chat es privado: WhatsApp solo lo muestra en el celu", false],
    [/^poll: (.+)/i, "📊", "Encuesta: $1", false],
    [/live location|live updates/i, "📍", "Está compartiendo su ubicación en vivo", false],
    [/invitation to join/i, "👥", "Te invitó a un grupo", false],
    [/mentioned this chat in a status/i, "💬", "Mencionó este chat en su estado", false],
    [/created the group/i, "👥", "Se creó el grupo", false],
    [/bumped a message/i, "⬆️", "Subió un mensaje de antes", true],
    [/^game: (.+?)\./i, "🎮", "Un juego: $1", false],
    [/contact|vcard/i, "👤", "Compartió un contacto", true],
    [/too large/i, "📦", "Un archivo muy pesado para traerlo", true],
    [/not found on your phone/i, "📵", "Ese archivo ya no está en el celu de donde venía", false],
    [/failed to (transfer|bridge|reupload|decrypt)|media/i, "⏳", "Un archivo que no alcanzó a llegar", true],
    [/unrecognized (\w+) attachment|unsupported|unknown message|not (yet )?supported/i, "✨", "Algo nuevo que Instagram muestra a su manera", true],
    [/(use|open|see|view|check).{0,30}(instagram|messenger|facebook) (app|website)/i, "✨", "Algo que Instagram muestra a su manera", true],
    [/^empty message$/i, "💭", "Un mensaje vacío", false],
    [/hasn't been seen in over/i, "📱", "Hace días que no abres WhatsApp en el celu. Ábrelo un momento o se va a desconectar de Aló!", false]
  ];
  const NOMBRE = { ig: "Instagram", wa: "WhatsApp", fb: "Messenger", tg: "Telegram" };
  /* lo que venía adentro y se puede rescatar: el primer título y el primer enlace de verdad */
  function rescatar(x) {
    let titulo = "", enlace = "", pasos = 0;
    const mirar = (o, k) => {
      if (++pasos > 4000 || (titulo && enlace)) return;
      if (typeof o === "string") {
        if (!enlace && /^https:\/\/[^ ]+$/.test(o) && !/cdninstagram|fbcdn|\.(jpg|png|webp|mp4)(\?|$)/i.test(o)) enlace = o;
        else if (!titulo && /title|headline|caption|snippet|text|body|name$/i.test(k) && !/typename|type|id$|url/i.test(k) && o.trim().length > 2 && o.length < 400 && !/^https?:/.test(o)) titulo = o.trim();
      } else if (o && typeof o === "object") Object.entries(o).forEach(([k2, v]) => mirar(v, k2));
    };
    mirar(x, "");
    return { titulo, enlace };
  }
  function leer(texto, c, red) {
    const t = String(texto || ""), r = REGLAS.find(x => x[0].test(t));
    if (!r) return null;
    const m = r[0].exec(t), a = { icono: r[1], texto: r[2].replace("$1", (m && m[1]) || "").replace("Instagram", NOMBRE[red] || "esa app"), ver: r[3] && red === "ig", titulo: "", enlace: "" };
    Object.keys(c || {}).filter(k => /unsupported|undecryptable|raw/.test(k)).forEach(k => { const x = rescatar(c[k]); a.titulo = a.titulo || x.titulo; a.enlace = a.enlace || x.enlace; });
    return a;
  }
  /* 0.9.5 · por qué la otra app no recibió un mensaje tuyo (lo dice el puente en inglés) */
  const ENVIO = [
    [/IGIDs|thread id|chat not found/i, "Instagram no encontró el chat: renueva tu conexión en Cuentas conectadas ▸ Instagram"],
    [/logged out|not logged in|login_required|invalidated/i, "# cerró tu sesión: renueva la conexión en Cuentas conectadas"],
    [/check your account|challenge|checkpoint/i, "# quiere que revises tu cuenta en su app (un aviso o un captcha)"],
    [/rate limit|too many/i, "# pide ir más lento: prueba en unos minutos"],
    [/not connected|failed to reach|no response|didn't respond|timed? ?out|deadline|connection/i, "# no contestó: prueba de nuevo"],
    [/restricted your account|messaging new contacts/i, "# te limitó por un rato escribirle a gente nueva"],
    [/permission|denied/i, "# no te deja hacer eso en este chat"],
    [/convert|unsupported|not supported/i, "# no acepta este tipo de archivo"],
    [/too large|too big/i, "es muy pesado para #"],
    [/media|upload/i, "# no recibió el archivo"],
    [/rejected/i, "# lo rechazó"]
  ];
  const envio = (dice, detalle, red) => { const t = dice + " " + detalle, r = ENVIO.find(x => x[0].test(t)); return (r ? r[1] : "# no lo recibió" + (dice ? " (" + dice.slice(0, 80) + ")" : "")).replace("#", NOMBRE[red] || "La otra app"); };
  const html = (a, id) => `<span class="ar"><span class="ar-ico">${emoHtml(a.icono)}</span><span class="ar-txt"><b>${esc(a.texto)}</b>${a.titulo ? `<span>${esc(a.titulo)}</span>` : ""}</span>${a.enlace ? `<a class="btn-aero" href="${esc(a.enlace)}" target="_blank" rel="noopener">Abrir</a>` : a.ver ? `<button type="button" class="btn-aero" data-ver-ig="${esc(id)}">Verlo aquí</button>` : ""}</span>`;
  return { leer, html, envio };
})();
