/* ALÓ! · util.js — ayudas chicas que usa todo el resto. */
"use strict";
const VERSION = "0.9.12.2";
/* 0.9.2 · en Windows cada ventana de Aló! es una ventana de verdad, con su propio documento (js/afuera.js). Sin decir dónde, se busca en todos */
const DOCS = new Set();
let docAhora = document;
const $ = (s, r) => { if (r) return r.querySelector(s); let x = document.querySelector(s); if (!x) for (const d of DOCS) if ((x = d.querySelector(s))) break; return x; };
const $$ = (s, r) => { if (r) return Array.from(r.querySelectorAll(s)); const l = Array.from(document.querySelectorAll(s)); DOCS.forEach(d => l.push(...d.querySelectorAll(s))); return l; };
const docDe = el => (el && el.ownerDocument) || document; /* el documento de un elemento */
const vistaDe = el => docDe(el).defaultView || window; /* y su ventana (para innerWidth, IntersectionObserver…) */
const docActivo = () => (docAhora === document || DOCS.has(docAhora) ? docAhora : document); /* donde está usando el mouse o el teclado */
const ponerDocActivo = d => { docAhora = d; };
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
/* Aló! para Windows nunca es un celular: minimizada mide casi nada, y se creía uno (0.9.3) */
const esMovil = () => !(window.ALO_CONFIG && window.ALO_CONFIG.nativo === "windows") && window.matchMedia("(max-width: 760px)").matches;
const glifo = (id, clase = "ico") => `<svg class="${clase}" aria-hidden="true"><use href="#${id}"/></svg>`;

/* abre un enlace afuera: en el .exe y la APK, en el navegador del equipo; en la web, en una pestaña nueva */
function abrirFuera(url) {
  try {
    if (typeof window.aloAbrirFuera === "function") return window.aloAbrirFuera(url);
    if (window.AloAndroid && window.AloAndroid.abrirFuera) return window.AloAndroid.abrirFuera(url);
  } catch (e) { /* cae a la pestaña nueva */ }
  window.open(url, "_blank", "noopener");
}

function nodo(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/* localStorage puede no existir o tirar error (modo privado, iframe): nunca rompemos por eso. */
const Almacen = {
  pref: "alo1_",
  leer(k, def) {
    try { const v = localStorage.getItem(this.pref + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; }
  },
  escribir(k, v) {
    try { localStorage.setItem(this.pref + k, JSON.stringify(v)); return true; } catch (e) { return false; }
  },
  borrarTodo() {
    try { Object.keys(localStorage).filter(k => k.startsWith(this.pref)).forEach(k => localStorage.removeItem(k)); } catch (e) { /* nada */ }
  }
};

/* las voces de Aló! (Opciones ▸ La voz de Aló!). La de Vicente es su grabación del Paseo hecha voz de mujer; en el mapa, que él no grabó, sigue ella: es el mismo timbre */
const VOCES = { ella: ["Ella", "voz/"], vicente: ["Vicente", "voz/vicente/"], el: ["Él", "voz/el/"] };
const vozElegida = () => { const v = Almacen.leer("voz", "ella"); return VOCES[v] ? v : "ella"; };

function mismoDia(a, b) { const x = new Date(a), y = new Date(b); return x.getDate() === y.getDate() && x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear(); }
const _dosNum = n => (n < 10 ? "0" : "") + n, _diaMes = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short" }); /* pedirle la hora al navegador cada vez costaba 30 veces más */
function horaCorta(t) {
  const d = new Date(t), hoy = new Date();
  if (mismoDia(d, hoy)) return soloHora(d);
  const ayer = new Date(hoy); ayer.setDate(hoy.getDate() - 1);
  if (mismoDia(d, ayer)) return "ayer";
  return isNaN(d) ? "" : _diaMes.format(d);
}
function soloHora(t) { const d = new Date(t); return _dosNum(d.getHours()) + ":" + _dosNum(d.getMinutes()); }
function etiquetaDia(t) {
  const d = new Date(t), hoy = new Date(), ayer = new Date(); ayer.setDate(hoy.getDate() - 1);
  if (mismoDia(d, hoy)) return "Hoy";
  if (mismoDia(d, ayer)) return "Ayer";
  return d.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" });
}
function haceCuanto(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "recién";
  if (m < 60) return "hace " + m + " min";
  const h = Math.round(m / 60);
  if (h < 24) return "hace " + h + " h";
  return "hace " + Math.round(h / 24) + " d";
}

/* Huella de la contraseña: SHA-256 con sal. Si el navegador no da crypto.subtle (página sin https), cae a FNV. */
async function huella(texto, sal) {
  const datos = sal + "·" + texto;
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(datos));
    return "s256:" + Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  } catch (e) {
    let h = 0x811c9dc5;
    for (let i = 0; i < datos.length; i++) { h ^= datos.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return "fnv:" + h.toString(16);
  }
}

/* Sonidos hechos con WebAudio (propios, sin archivos): campanita de mensaje, acorde de conexión y el zumbido. */
const Sonido = {
  ctx: null,
  activo: true,
  despertar() {
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === "suspended") this.ctx.resume();
    } catch (e) { this.ctx = null; }
  },
  nota(frec, ini, dur, tipo = "sine", vol = .16) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + ini;
    o.type = tipo; o.frequency.setValueAtTime(frec, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + .05);
  },
  tocar(tipo) {
    if (!this.activo || !this.ctx || this.ctx.state !== "running") return;
    try {
      if (tipo === "mensaje") { this.nota(1318.5, 0, .32); this.nota(987.8, .11, .45); }
      else if (tipo === "conectar") { [659.3, 830.6, 987.8, 1318.5].forEach((f, i) => this.nota(f, i * .09, .5, "triangle", .1)); }
      else if (tipo === "zumbido") { for (let i = 0; i < 9; i++) this.nota(i % 2 ? 92 : 78, i * .055, .09, "sawtooth", .07); }
      else if (tipo === "enviar") { this.nota(1760, 0, .08, "sine", .05); }
    } catch (e) { /* sin sonido */ }
  }
};
