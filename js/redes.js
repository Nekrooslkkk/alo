/* ALÓ! · redes.js — de qué app viene cada chat, sus iconos (dibujos propios, no los logos de las marcas), su color de brillo (rc)
   y los avatares estilo Messenger. */
"use strict";
const REDES = {
  alo: { nombre: "Aló!", corto: "Aló!", ico: "r-alo", rc: "96,224,128" },
  ig: { nombre: "Instagram", corto: "Insta", ico: "r-ig", rc: "236,72,140" },
  wa: { nombre: "WhatsApp", corto: "WhatsApp", ico: "r-wa", rc: "64,204,96" },
  fb: { nombre: "Messenger", corto: "Messenger", ico: "r-fb", rc: "150,104,255" },
  tg: { nombre: "Telegram", corto: "Telegram", ico: "r-tg", rc: "52,164,236" },
  mail: { nombre: "Correo", corto: "Correo", ico: "r-mail", rc: "240,182,44" },
  otro: { nombre: "Otra app", corto: "Otra", ico: "r-otro", rc: "150,166,180" }
};
const ESTADOS = {
  en_linea: "Disponible",
  ocupado: "Ocupado",
  ausente: "Ausente",
  desconectado: "Desconectado"
};
const COLOR_ESTADO = { en_linea: "#3fbf22", ocupado: "#d9361f", ausente: "#e6a116", desconectado: "#95a3a9" };

function icoRed(red, titulo = true) {
  const r = REDES[red] || REDES.otro;
  return `<svg class="red-ico" role="img" aria-label="${esc(r.nombre)}">${titulo ? `<title>${esc(r.nombre)}</title>` : ""}<use href="#${r.ico}"/></svg>`;
}

/* Avatar con el marco de color de Messenger (verde disponible, rojo ocupado, ámbar ausente, gris desconectado).
   Si la persona tiene foto (url o blob), se usa; si no, un dibujo con su emoji sobre fondo Aero. */
function avatarHtml(c, t = 40, opc = {}) {
  const estado = (c && c.estado) || "desconectado";
  let dentro;
  if (c && c.foto) dentro = `<img src="${esc(c.foto)}" alt="" loading="lazy" decoding="async">`;
  else if (c && c.emoji) dentro = emoHtml(c.emoji);
  else dentro = `<span class="ini">${esc(((c && c.nombre) || "?").trim().charAt(0).toUpperCase())}</span>`;
  const clases = ["av"];
  if (opc.historia) clases.push("historia");
  if (opc.vista) clases.push("vista");
  const titulo = opc.titulo === false ? "" : ` title="${esc(ESTADOS[estado] || "")}"`;
  return `<span class="${clases.join(" ")}" data-estado="${esc(estado)}"${titulo}><span class="av-foto ${esc((c && c.fondo) || "f2")}" style="--t:${t}px">${dentro}</span>${opc.punto === false ? "" : '<i class="av-dot"></i>'}</span>`;
}
