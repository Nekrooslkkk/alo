/* ALÓ! · emoji.js
   1) Atajos estilo Messenger: (y) → 👍, :) → 🙂 ...
   2) Cada emoji va envuelto en <span class="emo"> con la fuente Noto Color Emoji (libre, OFL):
      así un emoji nuevo que llega desde otra app se ve igual en todos lados y nunca sale el cuadrado vacío ("tofu"). */
"use strict";
const ATAJOS = [
  [":)", "🙂"], [":-)", "🙂"], [":D", "😃"], [";)", "😉"], [":(", "🙁"], [":P", "😛"], [":p", "😛"], [":O", "😮"], [":o", "😮"],
  [":@", "😠"], [":$", "😳"], [":S", "😕"], [":'(", "😢"], ["<3", "❤️"], ["</3", "💔"],
  ["(h)", "😎"], ["(a)", "😇"], ["(6)", "😈"], ["(y)", "👍"], ["(n)", "👎"], ["(l)", "❤️"], ["(u)", "💔"], ["(k)", "💋"],
  ["(f)", "🌹"], ["(*)", "⭐"], ["(8)", "🎵"], ["(t)", "📞"], ["(mp)", "📱"], ["(co)", "💻"], ["(e)", "✉️"], ["(m)", "💬"],
  ["(so)", "⚽"], ["(pi)", "🍕"], ["(^)", "🎂"], ["(g)", "🎁"], ["(c)", "☕"], ["(b)", "🍺"], ["(i)", "💡"], ["(s)", "🌙"],
  ["(#)", "☀️"], ["(r)", "🌈"], ["(@)", "🐱"], ["(&)", "🐶"], ["(z)", "👦"], ["(x)", "👧"], ["(o)", "🕒"], ["(ap)", "✈️"], ["(st)", "🌧️"]
];
const PANEL_EMO = [
  ["Caras", "😀 😃 😄 😁 😆 😂 🤣 🙂 😉 😊 😇 🥰 😍 😘 😛 😜 🤪 😎 🤓 🥳 😏 😒 😕 🙁 😢 😭 😤 😠 😳 🥺 🥹 😮 😴 🤔 🫠 🤐 🤫 🫡 😈 💀"],
  ["Gestos", "👍 👎 👏 🙌 🙏 🤝 👋 ✌️ 🤞 🫶 💪 👀 🤙 👌 ☝️"],
  ["Corazones", "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💕 💖 ❤️‍🔥"],
  ["Cosas", "📞 📱 💻 ✉️ 💬 ⚽ 🎵 🎸 🎧 🍕 🍔 ☕ 🍺 🎂 🎁 🌹 🌈 ☀️ 🌙 ⭐ ✨ 🔥 💡 🕒 ✈️ 🚌 🏠 🐱 🐶 🇨🇱"]
];

/* Un "racimo" de emoji: banderas, teclas 1️⃣, tonos de piel y uniones con ZWJ (👨‍👩‍👧, ❤️‍🔥, 🏳️‍🌈). */
const RE_EMOJI = /\p{Regional_Indicator}{2}|[#*0-9]️?⃣|\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?(?:[\u{E0020}-\u{E007E}]+\u{E007F})?(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?)*/gu;
const RE_URL = /\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g;
const SOLO_TEXTO = new Set(["©", "®", "™"]);

const reAtajos = (() => {
  const escapar = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const caras = ATAJOS.filter(a => !a[0].startsWith("(")).map(a => a[0]).sort((a, b) => b.length - a.length).map(escapar);
  const parens = ATAJOS.filter(a => a[0].startsWith("(")).map(a => a[0]).sort((a, b) => b.length - a.length).map(escapar);
  return {
    caras: new RegExp("(^|\\s)(" + caras.join("|") + ")(?=$|\\s|[.,!?])", "gi"),
    parens: new RegExp("(?<![\\p{L}\\d])(?:" + parens.join("|") + ")", "giu"),
    mapa: new Map(ATAJOS.map(([k, v]) => [k.toLowerCase(), v]))
  };
})();

function aplicarAtajos(texto) {
  return texto
    .replace(reAtajos.parens, m => reAtajos.mapa.get(m.toLowerCase()) || m)
    .replace(reAtajos.caras, (m, antes, cod) => antes + (reAtajos.mapa.get(cod.toLowerCase()) || reAtajos.mapa.get(cod) || cod));
}

function envolverEmoji(texto) {
  let html = "", ult = 0;
  texto.replace(RE_EMOJI, (m, i) => {
    html += esc(texto.slice(ult, i));
    html += SOLO_TEXTO.has(m) ? esc(m) : '<span class="emo">' + esc(m) + "</span>";
    ult = i + m.length;
    return m;
  });
  return html + esc(texto.slice(ult));
}

/* Texto crudo → HTML seguro: links, atajos y emoji envueltos. Nunca se mete HTML del mensaje. */
function textoAHtml(texto, conAtajos = true) {
  const t = String(texto == null ? "" : texto);
  let html = "", ult = 0;
  const trozo = s => envolverEmoji(conAtajos ? aplicarAtajos(s) : s);
  t.replace(RE_URL, (url, i) => {
    html += trozo(t.slice(ult, i));
    html += '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(url) + "</a>";
    ult = i + url.length;
    return url;
  });
  return html + trozo(t.slice(ult));
}

/* ¿El mensaje es solo 1 a 3 emoji? Entonces se muestra grande, como en el celular. */
function soloEmoji(texto, conAtajos = true) {
  const t = (conAtajos ? aplicarAtajos(String(texto)) : String(texto)).trim();
  if (!t || t.length > 40) return false;
  const encontrados = t.match(RE_EMOJI) || [];
  return encontrados.length > 0 && encontrados.length <= 3 && t.replace(RE_EMOJI, "").trim() === "";
}

/* Vista previa en una línea (lista de chats, avisos): sin links, con emoji envueltos. */
function previaHtml(texto, conAtajos = true) {
  const t = String(texto == null ? "" : texto).replace(/\s+/g, " ").slice(0, 120);
  return envolverEmoji(conAtajos ? aplicarAtajos(t) : t);
}

/* Autoprueba: dibuja 😀 con la fuente de internet en un canvas. Si sale en blanco (fuente que este navegador no sabe pintar),
   se cambia a los emoji del sistema. Así nunca queda el cuadro vacío ni el hueco. */
async function probarFuenteEmoji() {
  const raiz = document.documentElement;
  try {
    if (!document.fonts || !document.fonts.load) return;
    const cargadas = await Promise.race([document.fonts.load('32px "Noto Color Emoji"', "😀"), new Promise(r => setTimeout(() => r(null), 6000))]);
    if (!cargadas || !cargadas.length) return;
    const c = document.createElement("canvas");
    c.width = c.height = 48;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.font = '32px "Noto Color Emoji"';
    x.textBaseline = "top";
    x.fillText("😀", 4, 4);
    const d = x.getImageData(0, 0, 48, 48).data;
    let pintados = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 40) pintados++;
    raiz.classList.toggle("emo-sistema", pintados < 60);
  } catch (e) { /* si el canvas falla, dejamos la fuente como está */ }
}
