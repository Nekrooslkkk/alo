/* ALÓ! · emoji.js
   1) Atajos estilo Messenger: (y) → 👍, :) → 🙂 ...
   2) Emoticonos retro brillantes 3D estilo Windows Live Messenger / Vista (2006-2009) en SVG propio,
      conservando el texto Unicode accesible para copiar/pegar y pruebas.
   3) Para cualquier otro emoji nuevo que llegue desde otra app, respaldo con Noto Color Emoji (OFL) o emoji del sistema
      con autoprueba, así nunca sale el cuadrado vacío ("tofu"). */
"use strict";
const ATAJOS = [
  [":)", "🙂"], [":-)", "🙂"], [":D", "😃"], [";)", "😉"], [":(", "🙁"], [":P", "😛"], [":p", "😛"], [":O", "😮"], [":o", "😮"],
  [":@", "😠"], [":$", "😳"], [":S", "😕"], [":'(", "😢"], ["<3", "❤️"], ["</3", "💔"],
  ["(h)", "😎"], ["(a)", "😇"], ["(6)", "😈"], ["(y)", "👍"], ["(n)", "👎"], ["(l)", "❤️"], ["(u)", "💔"], ["(k)", "💋"],
  ["(f)", "🌹"], ["(*)", "⭐"], ["(8)", "🎵"], ["(t)", "📞"], ["(mp)", "📱"], ["(co)", "💻"], ["(e)", "✉️"], ["(m)", "💬"],
  ["(so)", "⚽"], ["(pi)", "🍕"], ["(^)", "🎂"], ["(g)", "🎁"], ["(c)", "☕"], ["(b)", "🍺"], ["(i)", "💡"], ["(s)", "🌙"],
  ["(#)", "☀️"], ["(r)", "🌈"], ["(@)", "🐱"], ["(&)", "🐶"], ["(z)", "👦"], ["(x)", "👧"], ["(o)", "🕒"], ["(ap)", "✈️"], ["(st)", "🌧️"], ["|-)", "😴"], ["8o|", "😡"], ["8-|", "🤓"], ["+o(", "🤢"], [":-#", "🤐"], [":|", "😐"], ["^o)", "🤨"], ["(ci)", "🚬"], ["(sn)", "🐌"], ["(bah)", "🐑"], ["(pl)", "🍽️"], ["(yn)", "🤞"], ["(h5)", "🙌"]
];
/* 0.9.10 · el selector, por pestañas: [dibujo de la pestaña, nombre, emojis] */
const PANEL_EMO = [
  ["🙂", "Los del Messenger", "🙂 😊 😀 😃 😄 😆 😂 🤣 😉 😎 😇 😍 🥰 😘 😛 😜 😋 😏 😌 🤗 🤔 🤫 😐 🙄 😳 😕 😬 🙁 😢 😭 🥺 😠 😡 😮 😱 🤯 😈 😴 🤤 🥳 🫡 🤢 🤮 🥶 🥵 🙃 💀 👻"],
  ["🤪", "Más caras", "🤪 🤩 😙 😚 😝 🤑 🤭 🤐 🤨 😶 😒 😞 😔 😟 😣 😖 😫 😩 😤 🤬 😰 😥 😓 😨 😧 😦 😯 😲 🥱 😪 😵 🤒 🤕 🤧 😷 🤠 🤓 🧐 🥸 🤥 🫠 🫢 🫣 🤡 👽 🤖 👾 👹 👺 💩 😺 😸 😹 😻 😼 😽 🙀 😿 😾 🙈 🙉 🙊"],
  ["👍", "Gestos y gente", "👍 👎 👌 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 🤏 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🙏 🤝 💪 🫶 🫰 🫵 🖕 ✍️ 💅 🤳 👀 👁️ 👄 👅 👂 👃 🧠 🦷 🦴 👶 🧒 👦 👧 🧑 👨 👩 🧓 👴 👵 🙋 🙆 🙅 🤷 🤦 🙇 💁 💃 🕺 👯 🏃 🚶 🧍 🛌 🧑‍🍳 🧑‍🎤 🧑‍💻 🧑‍🎓 👮 🕵️ 🦸 🧙 🧟 🧜 👑"],
  ["❤️", "Corazones y brillos", "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 🩷 🩵 💔 ❤️‍🔥 ❤️‍🩹 💕 💞 💓 💗 💖 💘 💝 💟 💋 💌 🔥 ✨ ⭐ 🌟 💫 💥 💢 💦 💨 💤 🎉 🎊 🎈 🎁 🎂 🏆 🥇 🥈 🥉 💯 ✅ ❌ ❗ ❓ ⚠️ 💬 💭"],
  ["🐶", "Animales y naturaleza", "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐴 🦄 🐝 🦋 🐌 🐞 🐢 🐍 🦎 🐙 🦑 🦀 🐠 🐬 🐳 🦈 🐊 🦒 🐘 🦙 🐎 🐕 🐈 🦭 🌵 🌲 🌳 🌴 🌱 🌿 🍀 🍁 🍂 🌷 🌹 🌺 🌸 🌼 🌻 🍄 🌙 ☀️ ⛅ ☁️ 🌧️ ⛈️ ❄️ ⛄ 🌈 🌊 🌋 🌎 🌅"],
  ["🍕", "Comida", "🍕 🍔 🍟 🌭 🥪 🌮 🌯 🥙 🥟 🍝 🍜 🍲 🥘 🍛 🍣 🍤 🍚 🥗 🍿 🥚 🍳 🥞 🥓 🥩 🍗 🍖 🧀 🍞 🥖 🥐 🥑 🍅 🌽 🥕 🥔 🧄 🧅 🌶️ 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥥 🥝 🍦 🍨 🍩 🍪 🍰 🧁 🥧 🍫 🍬 🍭 ☕ 🍵 🧉 🥤 🧃 🍺 🍻 🥂 🍷 🥃 🍹 🍾"],
  ["⚽", "Jugar, viajar y cosas", "⚽ 🏀 🏈 ⚾ 🎾 🏐 🏓 🥊 🏋️ 🚴 🏊 ⛷️ 🎮 🕹️ 🎲 🧩 🎯 🎳 🎵 🎶 🎤 🎧 🎸 🎹 🥁 🎺 🎻 🎬 🎨 📸 📷 🎥 📺 📻 📚 📖 📝 ✏️ 📰 💡 🔔 🔑 🔒 💰 💸 💳 📞 📱 ☎️ 💻 🖥️ ⌨️ 💾 💿 📼 📀 🔋 🧭 ⏰ ⌛ 🚗 🚕 🚌 🚇 🚆 🚲 🛵 🏍️ ✈️ 🚀 🛸 ⛵ 🚢 🏠 🏡 🏢 🏫 🏥 ⛪ 🏔️ 🏖️ 🏕️ 🎡 🎢 🗿 ⚒️ ✉️ 📦 🩹 💊 🧪 🧻 🪑 👕 👖 👗 👟 🎒 👓 🕶️ 💍"],
  ["🏁", "Banderas y señales", "🇨🇱 🇦🇷 🇵🇪 🇧🇴 🇨🇴 🇻🇪 🇪🇨 🇺🇾 🇵🇾 🇧🇷 🇲🇽 🇨🇺 🇭🇹 🇩🇴 🇵🇷 🇵🇦 🇨🇷 🇳🇮 🇭🇳 🇸🇻 🇬🇹 🇪🇸 🇮🇹 🇫🇷 🇩🇪 🇵🇹 🇬🇧 🇮🇪 🇺🇸 🇨🇦 🇨🇳 🇯🇵 🇰🇷 🇷🇺 🇺🇦 🇵🇸 🇮🇳 🇿🇦 🇦🇺 🏁 🚩 🏳️ 🏴 🏳️‍🌈 🏳️‍⚧️ 🏴‍☠️ ♻️ ☮️ ☯️ ☭ ⚛️ ♾️ ➕ ➖ 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🔺 🔻 🆗 🆒 🆕 🔞 🚫 ⛔"],
];

/* Un "racimo" de emoji: banderas, teclas 1️⃣, tonos de piel y uniones con ZWJ. */
const RE_EMOJI = /\p{Regional_Indicator}{2}|[#*0-9]️?⃣|\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?(?:[\u{E0020}-\u{E007E}]+\u{E007F})?(?:‍\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier})?)*/gu;
const RE_URL = /\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g;
const SOLO_TEXTO = new Set(["©", "®", "™"]);

/* ---------- Emoticonos clásicos brillantes estilo Windows Live Messenger / Vista ---------- */
const CARA_ORO = '<circle cx="12" cy="12.2" r="9.8" fill="url(#gEsferaOro)" stroke="#7a3f00" stroke-width="1.2"/><ellipse cx="12" cy="7.4" rx="6.6" ry="3.4" fill="url(#gBrillo)" opacity=".92"/>';
const CARA_ROJA = '<circle cx="12" cy="12.2" r="9.8" fill="url(#gEsferaRoja)" stroke="#5c0606" stroke-width="1.2"/><ellipse cx="12" cy="7.4" rx="6.6" ry="3.4" fill="url(#gBrillo)" opacity=".88"/>';
const OJOS_BASE = '<ellipse cx="8.6" cy="10.2" rx="1.45" ry="2.1" fill="#2b1400"/><circle cx="8.1" cy="9.4" r=".55" fill="#fff"/><ellipse cx="15.4" cy="10.2" rx="1.45" ry="2.1" fill="#2b1400"/><circle cx="14.9" cy="9.4" r=".55" fill="#fff"/>';
const MEJILLAS = '<ellipse cx="6.2" cy="13.2" rx="2.1" ry="1.2" fill="#ff5a36" opacity=".52"/><ellipse cx="17.8" cy="13.2" rx="2.1" ry="1.2" fill="#ff5a36" opacity=".52"/>';

const RETRO_EMO = {
  "🙂": CARA_ORO + OJOS_BASE + '<path d="M7.6 14.3q4.4 4.1 8.8 0" fill="none" stroke="#5e2a00" stroke-width="1.6" stroke-linecap="round"/>',
  "😊": CARA_ORO + MEJILLAS + '<path d="M6.8 10.6q1.8-2.2 3.4 0M13.8 10.6q1.8-2.2 3.4 0" fill="none" stroke="#472000" stroke-width="1.6" stroke-linecap="round"/><path d="M7.6 14.3q4.4 4.1 8.8 0" fill="none" stroke="#5e2a00" stroke-width="1.6" stroke-linecap="round"/>',
  "😀": CARA_ORO + OJOS_BASE + '<path d="M7 13.4h10a5 4.8 0 0 1-10 0Z" fill="#fff" stroke="#5e2a00" stroke-width="1.2" stroke-linejoin="round"/><path d="M8.8 16.4q3.2 1.6 6.4 0" fill="#e64538"/>',
  "😃": CARA_ORO + OJOS_BASE + '<path d="M6.8 13.2h10.4a5.2 5 0 0 1-10.4 0Z" fill="#fff" stroke="#5e2a00" stroke-width="1.2" stroke-linejoin="round"/><path d="M9 16.3q3 1.5 6 0" fill="#ff5e52"/>',
  "😄": CARA_ORO + '<path d="M6.8 10.6q1.8-2.2 3.4 0M13.8 10.6q1.8-2.2 3.4 0" fill="none" stroke="#472000" stroke-width="1.6" stroke-linecap="round"/><path d="M7 13.4h10a5 4.8 0 0 1-10 0Z" fill="#fff" stroke="#5e2a00" stroke-width="1.2"/>',
  "😆": CARA_ORO + '<path d="M6.8 8.8l3.2 1.6-3.2 1.5M17.2 8.8L14 10.4l3.2 1.5" fill="none" stroke="#472000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 13.5h10a5 4.6 0 0 1-10 0Z" fill="#fff" stroke="#5e2a00" stroke-width="1.2"/>',
  "😂": CARA_ORO + '<path d="M6.8 10.4q1.8-2 3.2 0M14 10.4q1.8-2 3.2 0" fill="none" stroke="#472000" stroke-width="1.6" stroke-linecap="round"/><path d="M7 13.6h10a5 4.6 0 0 1-10 0Z" fill="#fff" stroke="#5e2a00" stroke-width="1.2"/><path d="M5.4 11.4c-1.8 1.5-2.6 3.5-1.4 4.2 1.1.6 2.2-.8 2.2-2.4ZM18.6 11.4c1.8 1.5 2.6 3.5 1.4 4.2-1.1.6-2.2-.8-2.2-2.4Z" fill="url(#gEsferaAzul)" stroke="#093870" stroke-width=".6"/>',
  "🤣": CARA_ORO + '<path d="M6.8 8.8l3.2 1.6-3.2 1.5M17.2 8.8L14 10.4l3.2 1.5" fill="none" stroke="#472000" stroke-width="1.5" stroke-linecap="round"/><path d="M7 13.5h10a5 4.6 0 0 1-10 0Z" fill="#fff" stroke="#5e2a00" stroke-width="1.2"/><circle cx="4.8" cy="13.6" r="1.8" fill="url(#gEsferaAzul)"/><circle cx="19.2" cy="13.6" r="1.8" fill="url(#gEsferaAzul)"/>',
  "😉": CARA_ORO + '<ellipse cx="8.6" cy="10.2" rx="1.45" ry="2.1" fill="#2b1400"/><circle cx="8.1" cy="9.4" r=".55" fill="#fff"/><path d="M13.6 10.4q2-1.9 3.8 0" fill="none" stroke="#472000" stroke-width="1.7" stroke-linecap="round"/><path d="M7.8 14.3q4.4 4.1 8.8-.3" fill="none" stroke="#5e2a00" stroke-width="1.6" stroke-linecap="round"/>',
  "😎": CARA_ORO + '<path d="M4 9.2h16v1.6h-.9c-.4 2.4-2.2 3.8-4.1 3.8-1.8 0-2.6-1.4-3-2.5-.4 1.1-1.2 2.5-3 2.5-1.9 0-3.7-1.4-4.1-3.8H4Z" fill="#101822" stroke="#000" stroke-width=".8"/><path d="M6.2 10.1h3.4l-1.8 2.8H5.8ZM14.2 10.1h3.4l-1.8 2.8h-2Z" fill="#fff" opacity=".32"/><path d="M8.5 16q3.8 2.7 7.6-.2" fill="none" stroke="#5e2a00" stroke-width="1.5" stroke-linecap="round"/>',
  "😇": '<ellipse cx="12" cy="3.6" rx="7.2" ry="2.1" fill="none" stroke="#59d4ff" stroke-width="2.1"/><ellipse cx="12" cy="3.6" rx="7.2" ry="2.1" fill="none" stroke="#fff" stroke-width=".8" opacity=".85"/>' + CARA_ORO + '<path d="M6.8 10.6q1.8-2 3.4 0M13.8 10.6q1.8-2 3.4 0" fill="none" stroke="#472000" stroke-width="1.5" stroke-linecap="round"/><path d="M8.2 14.5q3.8 3.4 7.6 0" fill="none" stroke="#5e2a00" stroke-width="1.5" stroke-linecap="round"/>',
  "😍": CARA_ORO + '<path d="M8.4 12.2c-1.8-1.4-2.8-2.4-2.8-3.4a1.5 1.5 0 0 1 2.8-.7 1.5 1.5 0 0 1 2.8.7c0 1-1 2-2.8 3.4ZM15.6 12.2c-1.8-1.4-2.8-2.4-2.8-3.4a1.5 1.5 0 0 1 2.8-.7 1.5 1.5 0 0 1 2.8.7c0 1-1 2-2.8 3.4Z" fill="url(#gRojo)" stroke="#630404" stroke-width=".5"/><path d="M8 14.5q4 4 8 0" fill="#fff" stroke="#5e2a00" stroke-width="1.2"/>',
  "🥰": CARA_ORO + MEJILLAS + '<path d="M6.8 10.6q1.8-2 3.4 0M13.8 10.6q1.8-2 3.4 0" fill="none" stroke="#472000" stroke-width="1.5" stroke-linecap="round"/><path d="M8.5 14.6q3.5 3.2 7 0" fill="none" stroke="#5e2a00" stroke-width="1.5" stroke-linecap="round"/><circle cx="4.8" cy="6.6" r="2" fill="url(#gRojo)"/><circle cx="19.2" cy="7.2" r="1.8" fill="url(#gRojo)"/>',
  "😘": CARA_ORO + '<ellipse cx="8.6" cy="10.2" rx="1.4" ry="2" fill="#2b1400"/><path d="M13.8 10.4q1.8-1.8 3.4 0" fill="none" stroke="#472000" stroke-width="1.6" stroke-linecap="round"/><path d="M10.5 13.8c1.5-.3 2.2.7 1 1.4 1.3.5.7 1.7-1 1.4" fill="none" stroke="#5e2a00" stroke-width="1.4" stroke-linecap="round"/><path d="M18.6 18.6c-2-1.5-3.2-2.6-3.2-3.8a1.7 1.7 0 0 1 3.2-.8 1.7 1.7 0 0 1 3.2.8c0 1.2-1.2 2.3-3.2 3.8Z" fill="url(#gRojo)" stroke="#630404" stroke-width=".6"/>',
  "😛": CARA_ORO + OJOS_BASE + '<path d="M7.6 13.8q4.4 2.4 8.8 0" fill="none" stroke="#5e2a00" stroke-width="1.5" stroke-linecap="round"/><path d="M10 14.8v2.8a2.2 2.2 0 0 0 4.4 0v-2.8Z" fill="url(#gRojo)" stroke="#700a14" stroke-width=".9"/><path d="M12.2 15v3.2" stroke="#991624" stroke-width=".8"/>',
  "😜": CARA_ORO + '<ellipse cx="8.6" cy="10.2" rx="1.45" ry="2.1" fill="#2b1400"/><path d="M13.6 10.4q1.9-1.8 3.6 0" fill="none" stroke="#472000" stroke-width="1.7" stroke-linecap="round"/><path d="M7.6 13.8q4.4 2.4 8.8 0" fill="none" stroke="#5e2a00" stroke-width="1.5" stroke-linecap="round"/><path d="M10.4 14.8v3a2.1 2.1 0 0 0 4.2 0v-3Z" fill="url(#gRojo)" stroke="#700a14" stroke-width=".9"/>',
  "😳": CARA_ORO + MEJILLAS + '<circle cx="8.6" cy="10.2" r="2.6" fill="#fff" stroke="#5e2a00" stroke-width=".9"/><circle cx="8.6" cy="10.2" r="1.1" fill="#2b1400"/><circle cx="15.4" cy="10.2" r="2.6" fill="#fff" stroke="#5e2a00" stroke-width=".9"/><circle cx="15.4" cy="10.2" r="1.1" fill="#2b1400"/><path d="M9.4 16h5.2" stroke="#5e2a00" stroke-width="1.5" stroke-linecap="round"/>',
  "😕": CARA_ORO + OJOS_BASE + '<path d="M7.4 15.8q2.2-1.8 4.6 0t4.6-.4" fill="none" stroke="#5e2a00" stroke-width="1.6" stroke-linecap="round"/>',
  "😬": CARA_ORO + OJOS_BASE + '<rect x="6.8" y="13.8" width="10.4" height="3.8" rx="1.6" fill="#fff" stroke="#5e2a00" stroke-width="1.1"/><path d="M9.4 14v3.4M12 14v3.4M14.6 14v3.4M7 15.7h10" stroke="#996420" stroke-width=".7"/>',
  "🙁": CARA_ORO + OJOS_BASE + '<path d="M7.8 16.8q4.2-3.4 8.4 0" fill="none" stroke="#5e2a00" stroke-width="1.6" stroke-linecap="round"/>',
  "😢": CARA_ORO + OJOS_BASE + '<path d="M8.2 16.8q3.8-3 7.6 0" fill="none" stroke="#5e2a00" stroke-width="1.5" stroke-linecap="round"/><path d="M16.4 12.6c1.5 1.8 2 3.3.9 4.2-1.1.8-2.3-.4-1.8-2Z" fill="url(#gEsferaAzul)" stroke="#093870" stroke-width=".6"/>',
  "😭": CARA_ORO + '<path d="M7 10.2h3.4M13.6 10.2H17" stroke="#472000" stroke-width="1.6" stroke-linecap="round"/><path d="M7.5 11.4v8.2h2.2v-8.2ZM14.3 11.4v8.2h2.2v-8.2Z" fill="url(#gAzul)" opacity=".75"/><ellipse cx="12" cy="16.2" rx="3" ry="2.2" fill="#5e1b08" stroke="#471400" stroke-width=".9"/>',
  "😠": CARA_ROJA + '<path d="M6.4 8.2l4.2 2M17.6 8.2l-4.2 2" stroke="#2d0202" stroke-width="1.8" stroke-linecap="round"/><circle cx="8.8" cy="11.2" r="1.4" fill="#2d0202"/><circle cx="15.2" cy="11.2" r="1.4" fill="#2d0202"/><path d="M8 16.8q4-2.8 8 0" fill="none" stroke="#2d0202" stroke-width="1.7" stroke-linecap="round"/>',
  "😮": CARA_ORO + OJOS_BASE + '<ellipse cx="12" cy="15.6" rx="2.5" ry="3.1" fill="#4f1c05" stroke="#5e2a00" stroke-width="1.1"/>',
  "😈": '<path d="M5 6.5L3.4 2.2l4.4 2.2ZM19 6.5l1.6-4.3-4.4 2.2Z" fill="url(#gRojo)" stroke="#4f0404" stroke-width=".9"/>' + CARA_ROJA + '<path d="M6.8 8.8l3.8 1.6M17.2 8.8l-3.8 1.6" stroke="#2a0202" stroke-width="1.5" stroke-linecap="round"/><circle cx="8.8" cy="11" r="1.3" fill="#fff"/><circle cx="15.2" cy="11" r="1.3" fill="#fff"/><path d="M7.6 14.5q4.4 3.6 8.8 0" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
  "😴": CARA_ORO + '<path d="M6.8 11q1.8 1.5 3.4 0M13.8 11q1.8 1.5 3.4 0" fill="none" stroke="#472000" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="15.6" r="1.6" fill="#5e2a00"/><text x="15.8" y="8.2" font-family="Tahoma,sans-serif" font-size="6.2" font-weight="700" fill="#59c8ff" stroke="#08305c" stroke-width=".4">Z</text>',
  "🥳": CARA_ORO + '<path d="M6 7.5L11.5 1.8l4.5 5.4Z" fill="url(#gAzul)" stroke="#083266" stroke-width=".9"/><circle cx="11.5" cy="1.8" r="1.5" fill="url(#gOro)"/><path d="M7.2 10.8q1.6-1.6 3.2 0M13.6 10.8q1.6-1.6 3.2 0" fill="none" stroke="#472000" stroke-width="1.5" stroke-linecap="round"/><path d="M8.6 14.8q3.4 3 6.8 0" fill="none" stroke="#5e2a00" stroke-width="1.5" stroke-linecap="round"/>',
  "🫡": CARA_ORO + OJOS_BASE + '<path d="M8.5 15.2q3.5 1.8 7 .2" fill="none" stroke="#5e2a00" stroke-width="1.5" stroke-linecap="round"/><path d="M13.5 7.4l7-1.2.6 2.8-6.4 1.6Z" fill="url(#gOro)" stroke="#6e3800" stroke-width=".9" stroke-linejoin="round"/>',
  "💀": '<circle cx="12" cy="10.4" r="8" fill="url(#gPapel)" stroke="#2c3844" stroke-width="1.2"/><rect x="7.8" y="16" width="8.4" height="5" rx="1.4" fill="url(#gPapel)" stroke="#2c3844" stroke-width="1.1"/><circle cx="9" cy="10.8" r="2.2" fill="#182028"/><circle cx="15" cy="10.8" r="2.2" fill="#182028"/><path d="M10.4 16.4v4.2M13.6 16.4v4.2" stroke="#2c3844" stroke-width="1"/>',
  "👍": '<rect x="2.6" y="11" width="4.4" height="9.4" rx="1" fill="url(#gAzul)" stroke="#072b59" stroke-width="1"/><path d="M7.5 11.4l3.6-7c.8-1.5 2.7-1 2.7.7V9h4.6c1.5 0 2.4 1.3 2 2.8l-1.5 6.4c-.3 1.3-1.4 2.2-2.7 2.2H7.5Z" fill="url(#gEsferaOro)" stroke="#753d00" stroke-width="1.1" stroke-linejoin="round"/><path d="M10.6 9.8h6.8v2.2h-6.8Z" fill="url(#gBrillo)" opacity=".65"/>',
  "👎": '<rect x="2.6" y="3.6" width="4.4" height="9.4" rx="1" fill="url(#gAzul)" stroke="#072b59" stroke-width="1"/><path d="M7.5 12.6l3.6 7c.8 1.5 2.7 1 2.7-.7V15h4.6c1.5 0 2.4-1.3 2-2.8l-1.5-6.4c-.3-1.3-1.4-2.2-2.7-2.2H7.5Z" fill="url(#gEsferaOro)" stroke="#753d00" stroke-width="1.1" stroke-linejoin="round"/>',
  "❤️": '<path d="M12 20.6C6.4 16.4 3 13 3 8.8A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 9 2.8c0 4.2-3.4 7.6-9 11.8Z" fill="url(#gEsferaRoja)" stroke="#5c0406" stroke-width="1.2"/><ellipse cx="8.6" cy="8.2" rx="3" ry="1.8" transform="rotate(-24 8.6 8.2)" fill="#fff" opacity=".78"/>',
  "💚": '<path d="M12 20.6C6.4 16.4 3 13 3 8.8A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 9 2.8c0 4.2-3.4 7.6-9 11.8Z" fill="url(#gEsferaVerde)" stroke="#0a4210" stroke-width="1.2"/><ellipse cx="8.6" cy="8.2" rx="3" ry="1.8" transform="rotate(-24 8.6 8.2)" fill="#fff" opacity=".78"/>',
  "💔": '<path d="M12 20.6C6.4 16.4 3 13 3 8.8A4.8 4.8 0 0 1 12 6a4.8 4.8 0 0 1 9 2.8c0 4.2-3.4 7.6-9 11.8Z" fill="url(#gEsferaRoja)" stroke="#5c0406" stroke-width="1.2"/><path d="M12.6 6.4L10 10.6l3.4 1.6-2.4 5.4" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  "🔥": '<path d="M12.4 2.2c2.8 3.2 6.8 6.4 6.8 11.4a7.2 7.2 0 1 1-14.4 0c0-3.1 1.6-5.8 3.4-7.6.2 1.8 1 2.8 2 3.2-.4-2.6.6-5.2 2.2-7Z" fill="url(#gEsferaRoja)" stroke="#6e0d04" stroke-width="1.1"/><path d="M12 10.2c2 2 3.6 3.8 3.6 6a3.6 3.6 0 1 1-7.2 0c0-1.8 1.2-3.8 3.6-6Z" fill="url(#gEsferaOro)"/>',
  "✨": '<path d="M11 2.2l2 6.2 6.2 2-6.2 2-2 6.2-2-6.2-6.2-2 6.2-2Z" fill="url(#gEsferaOro)" stroke="#824800" stroke-width=".9" stroke-linejoin="round"/><path d="M18.6 13.8l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9Z" fill="url(#gAzul)"/>',
  "⭐": '<path d="M12 2.2l2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.2l-5.9 3.1 1.2-6.6-4.8-4.6 6.6-.9Z" fill="url(#gEsferaOro)" stroke="#7a4200" stroke-width="1.1" stroke-linejoin="round"/><ellipse cx="11.4" cy="8.4" rx="4.2" ry="1.8" fill="#fff" opacity=".68"/>',
  "🎵": '<path d="M9.5 4.2l10.2-2v12.8a3.2 3.2 0 1 1-2-2.9V6.8l-6.2 1.3v9.2a3.2 3.2 0 1 1-2-2.9Z" fill="url(#gAzul)" stroke="#072854" stroke-width="1" stroke-linejoin="round"/>',
  "🎧": '<path d="M4.2 14v-2a7.8 7.8 0 0 1 15.6 0v2" fill="none" stroke="url(#gCromo)" stroke-width="2.6"/><rect x="2.6" y="12.5" width="4.4" height="7.6" rx="1.6" fill="url(#gAzul)" stroke="#072752" stroke-width="1"/><rect x="17" y="12.5" width="4.4" height="7.6" rx="1.6" fill="url(#gAzul)" stroke="#072752" stroke-width="1"/>',
  "🎸": '<path d="M18.4 2.4l3.2 3.2-7.8 7.8c1 2.2.3 5-1.6 6.8-2.2 2.2-5.8 2.2-7.8.2s-2-5.6.2-7.8c1.8-1.9 4.6-2.6 6.8-1.6Z" fill="url(#gRojo)" stroke="#590606" stroke-width="1.1"/><circle cx="8.6" cy="15.8" r="2.2" fill="#181d24" stroke="#fff" stroke-width=".7"/>',
  "⚽": '<circle cx="12" cy="12" r="9.6" fill="url(#gPapel)" stroke="#232c36" stroke-width="1.2"/><polygon points="12,7.6 15.6,10.2 14.2,14.4 9.8,14.4 8.4,10.2" fill="#1a222a"/><path d="M12 7.6V3M15.6 10.2l4.8-1.6M14.2 14.4l3 4.2M9.8 14.4l-3 4.2M8.4 10.2L3.6 8.6" stroke="#1a222a" stroke-width="1.2"/><ellipse cx="10.5" cy="6.6" rx="5.2" ry="2.4" fill="url(#gBrillo)" opacity=".8"/>',
  "☕": '<path d="M4 9h12v6.6a5.4 5.4 0 0 1-5.4 5.4H9.4A5.4 5.4 0 0 1 4 15.6Z" fill="url(#gPapel)" stroke="#3b4854" stroke-width="1.1"/><path d="M16 10.6h2.2a2.4 2.4 0 0 1 0 4.8H16" fill="none" stroke="url(#gCromo)" stroke-width="2"/><ellipse cx="10" cy="9.4" rx="5.4" ry="1.6" fill="#5c3310"/><path d="M7.6 6.2q1-1.6 0-3M11.6 6.2q1-1.6 0-3" fill="none" stroke="#d8ecff" stroke-width="1.2" stroke-linecap="round"/>',
  "🍕": '<path d="M12 3L21 19.6a16 16 0 0 1-18 0Z" fill="url(#gEsferaOro)" stroke="#7a4200" stroke-width="1.1" stroke-linejoin="round"/><path d="M4.2 18.2a14 14 0 0 0 15.6 0" fill="none" stroke="#b86416" stroke-width="2.8" stroke-linecap="round"/><circle cx="11" cy="11.6" r="1.6" fill="url(#gRojo)"/><circle cx="14.6" cy="14.6" r="1.5" fill="url(#gRojo)"/><circle cx="9.2" cy="15.4" r="1.4" fill="url(#gRojo)"/>',
  "🍲": '<path d="M3.5 11h17v4.4a6.6 6.6 0 0 1-6.6 6.6h-3.8a6.6 6.6 0 0 1-6.6-6.6Z" fill="url(#gRojo)" stroke="#5c0808" stroke-width="1.1"/><ellipse cx="12" cy="11.2" rx="8.4" ry="2.4" fill="url(#gOro)" stroke="#7a4200" stroke-width="1"/><path d="M9 6.8q1-1.6 0-3M13 6.2q1-1.6 0-3" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>',
  "📚": '<rect x="3.5" y="13.8" width="16.5" height="6.2" rx="1.2" fill="url(#gAzul)" stroke="#072b59" stroke-width="1"/><rect x="4.5" y="8.8" width="16" height="5.6" rx="1.2" fill="url(#gVerde)" stroke="#0b4a12" stroke-width="1"/><rect x="3.8" y="3.8" width="15.8" height="5.6" rx="1.2" fill="url(#gRojo)" stroke="#5c0808" stroke-width="1"/><path d="M6.5 6.5h10M7.2 11.5h10M6.2 16.8h10" stroke="#fff" stroke-opacity=".6" stroke-width="1.1"/>',
  "🌅": '<rect x="2.6" y="3.6" width="18.8" height="16.8" rx="2.4" fill="url(#gOro)" stroke="#6e3a00" stroke-width="1.1"/><circle cx="12" cy="13.5" r="5" fill="#fff4b8"/><path d="M2.8 14.5h18.4v5.7H2.8Z" fill="url(#gAzul)"/><path d="M6 16.8h12M8.5 18.8h7" stroke="#ffe49e" stroke-width="1.2" stroke-linecap="round"/>',
  "☀️": '<circle cx="12" cy="12" r="5.8" fill="url(#gEsferaOro)" stroke="#804500" stroke-width="1"/><g stroke="url(#gOro)" stroke-width="2" stroke-linecap="round"><path d="M12 2.2v2.4M12 19.4v2.4M2.2 12h2.4M19.4 12h2.4M5 5l1.7 1.7M17.3 17.3L19 19M19 5l-1.7 1.7M6.7 17.3L5 19"/></g>',
  "🌙": '<path d="M15.6 3.2a9 9 0 1 0 5.4 14.8 7.4 7.4 0 0 1-5.4-14.8Z" fill="url(#gEsferaOro)" stroke="#7a4200" stroke-width="1.1"/>',
  "🌈": '<path d="M3 18a9 9 0 0 1 18 0" fill="none" stroke="#f23c30" stroke-width="2.6"/><path d="M5.4 18a6.6 6.6 0 0 1 13.2 0" fill="none" stroke="#ffd23a" stroke-width="2.4"/><path d="M7.8 18a4.2 4.2 0 0 1 8.4 0" fill="none" stroke="#3aa8ff" stroke-width="2.4"/>',
  "👀": '<ellipse cx="8" cy="12" rx="4.4" ry="6.2" fill="url(#gPapel)" stroke="#2c3a48" stroke-width="1.1"/><ellipse cx="16" cy="12" rx="4.4" ry="6.2" fill="url(#gPapel)" stroke="#2c3a48" stroke-width="1.1"/><circle cx="9.2" cy="12.6" r="2.2" fill="#101824"/><circle cx="17.2" cy="12.6" r="2.2" fill="#101824"/><circle cx="8.4" cy="11.6" r=".8" fill="#fff"/><circle cx="16.4" cy="11.6" r=".8" fill="#fff"/>',
  "🌻": '<circle cx="12" cy="12" r="9" fill="url(#gEsferaOro)" stroke="#8c5000" stroke-width="1.2" stroke-dasharray="3.2 1.6"/><circle cx="12" cy="12" r="4.6" fill="#4f290a" stroke="#2c1402" stroke-width="1"/>',
  "🌷": '<path d="M12 13v8.5M12 18.5c-3-.4-5-2.2-5.4-4.2 2.4.2 4.2 1.6 5.4 4.2ZM12 18.5c3-.4 5-2.2 5.4-4.2-2.4.2-4.2 1.6-5.4 4.2Z" fill="url(#gVerde)" stroke="#0c4f14" stroke-width="1"/><path d="M6.5 6.5c0 4.6 2.4 7.4 5.5 7.4s5.5-2.8 5.5-7.4l-2.6 2.2L12 4.2 9.1 8.7Z" fill="url(#gIg)" stroke="#5c0830" stroke-width="1" stroke-linejoin="round"/>',
  "🌹": '<path d="M12 13v8.5" stroke="#188c28" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="8.5" r="5.6" fill="url(#gEsferaRoja)" stroke="#5c0406" stroke-width="1.1"/><path d="M9.6 8.2a2.5 2.5 0 0 1 4.8.4c0 1.8-2 2.6-3.6 1.8" fill="none" stroke="#ffbab8" stroke-width="1.2" stroke-linecap="round"/>',
  "🐧": '<ellipse cx="12" cy="13.5" rx="7.6" ry="8.4" fill="#1d242c" stroke="#080c10" stroke-width="1.1"/><ellipse cx="12" cy="15.2" rx="4.8" ry="5.8" fill="url(#gPapel)"/><circle cx="9.4" cy="9.6" r="1.4" fill="#fff"/><circle cx="9.6" cy="9.6" r=".7" fill="#000"/><circle cx="14.6" cy="9.6" r="1.4" fill="#fff"/><circle cx="14.4" cy="9.6" r=".7" fill="#000"/><polygon points="10.2,11.8 13.8,11.8 12,14.2" fill="url(#gOro)" stroke="#7a3e00" stroke-width=".6"/>',
  "🦆": '<ellipse cx="11.5" cy="15.6" rx="7.8" ry="5" fill="url(#gVerde)" stroke="#0a4a12" stroke-width="1.1"/><circle cx="15" cy="8.4" r="4.4" fill="url(#gEsferaVerde)" stroke="#0a4a12" stroke-width="1"/><path d="M18.6 8.2h3.4l-1.2 2.2h-2.6Z" fill="url(#gOro)" stroke="#7a3e00" stroke-width=".7"/><circle cx="16" cy="7.6" r=".9" fill="#111"/>',
  "🚀": '<path d="M19.5 4.5c-4.8.2-9 2.6-11.6 6.4l5.2 5.2c3.8-2.6 6.2-6.8 6.4-11.6Z" fill="url(#gPapel)" stroke="#233040" stroke-width="1.1"/><circle cx="14.2" cy="9.8" r="2.1" fill="url(#gEsferaAzul)" stroke="#092d5c" stroke-width=".8"/><path d="M6.4 13.6l-2.6 5.6 5.6-2.6Z" fill="url(#gEsferaRoja)"/>',
  "🔔": '<path d="M12 3a6 6 0 0 1 6 6v5.2l2 2v1.3H4v-1.3l2-2V9a6 6 0 0 1 6-6Z" fill="url(#gEsferaOro)" stroke="#7a4200" stroke-width="1.1"/><circle cx="12" cy="19.5" r="2" fill="url(#gOro)"/>'
};
/* Alias para variaciones con selector FE0F */
Object.keys(RETRO_EMO).forEach(k => {
  const sin = k.replace(/\uFE0F/g, "");
  if (sin !== k && !RETRO_EMO[sin]) RETRO_EMO[sin] = RETRO_EMO[k];
});

/* 0.9.10 · los emoticonos en píxeles, como los del Messenger: los nuestros vienen dibujados (js/emo-pixel.js, algunos con movimiento), y los demás se achican aquí
   mismo a 19×19 con la letra de emojis de tu equipo, para que todos se vean de la misma familia */
const PIXELES = new Map();
/* 0.9.12 · la letra de emojis viene en pedazos: si el que hace falta no ha llegado, se pide, y al llegar se dibujan de nuevo los que esperaban */
const EmojiFuente = (() => {
  const espera = new Set(), vistos = new Map(); let reloj = 0;
  const hay = e => { try { return !document.fonts || !document.fonts.check || document.documentElement.classList.contains("emo-sistema") || document.fonts.check('16px "Noto Color Emoji"', e); } catch (er) { return true; } };
  function pedir(e) {
    if (espera.has(e)) return; espera.add(e);
    /* si este equipo no la entiende (el iPhone), se usan los suyos y no se pide más */
    document.fonts.load('16px "Noto Color Emoji"', e).then(l => { if (!l.length) throw new Error("no sirve"); }).catch(() => { document.documentElement.classList.add("emo-sistema"); }).then(() => { clearTimeout(reloj); reloj = setTimeout(refrescar, 60); });
  }
  function refrescar() {
    const l = [...espera].filter(hay); if (!l.length) return; l.forEach(e => { espera.delete(e); PIXELES.delete(e.replace(/\uFE0F/g, "")); });
    const ya = new Set(l); (typeof DOCS !== "undefined" ? [document, ...DOCS] : [document]).forEach(d => d.querySelectorAll(".emo[data-pide]").forEach(x => { if (ya.has(x.dataset.pide)) { const t = d.createElement("template"); t.innerHTML = emoHtml(x.dataset.pide); x.replaceWith(d.importNode(t.content, true)); } }));
  }
  /* ¿este equipo lo puede dibujar? false: saldría un cuadrito, o los pedazos sueltos. undefined: todavía no se sabe */
  let g = null, ancho = 0;
  function ve(e) {
    if (vistos.has(e)) return vistos.get(e); if (!hay(e)) { pedir(e); return undefined; }
    try {
      if (!g) { const c = document.createElement("canvas"); c.width = 60; c.height = 24; g = c.getContext("2d", { willReadFrequently: true }); g.textBaseline = "alphabetic"; g.fillStyle = "#f0f"; }
      g.font = '16px ' + (getComputedStyle(document.documentElement).getPropertyValue("--emo") || "sans-serif"); ancho = g.measureText("😀").width; let si = g.measureText(e).width < ancho * 1.35;
      if (si) { g.clearRect(0, 0, 60, 24); g.fillText(e, 2, 18); const d = g.getImageData(0, 0, 60, 24).data; let n = 0, m = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n++; if (d[i] > 235 && d[i + 1] < 25 && d[i + 2] > 235) m++; } si = n > 12 && m < n * .9; }
      vistos.set(e, si); return si;
    } catch (er) { return true; }
  }
  return { hay, pedir, ve };
})();
function pixelado(e) {
  const k = e.replace(/\uFE0F/g, ""); let s = PIXELES.get(k); if (s !== undefined) return s; s = "";
  const d = typeof EMO_PIXEL !== "undefined" && (EMO_PIXEL[e] || EMO_PIXEL[k] || EMO_PIXEL[k + "\uFE0F"]);
  if (d) { const [png, n, a, b] = d; s = `background-image:url(data:image/png;base64,${png})`; if (n) { const p = a / (a + b), c = p > .82 ? 88 : p > .7 ? 75 : p > .6 ? 65 : 50; s += `;background-size:${n * 100}% 100%;--ea:emo${c} ${a + b}ms steps(1) infinite`; } }
  else try {
    const g = document.createElement("canvas"), x = g.getContext("2d", { willReadFrequently: true }); g.width = g.height = 19; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.font = '16px ' + (getComputedStyle(document.documentElement).getPropertyValue("--emo") || "sans-serif");
    const m = x.measureText(e), w = m.width || 19, z = Math.min(1, 18.5 / w); x.setTransform(z, 0, 0, z, 9.5, 9.5); x.fillText(e, 0, ((m.actualBoundingBoxAscent || 12) - (m.actualBoundingBoxDescent || 3)) / 2);
    const f = x.getImageData(0, 0, 19, 19), D = f.data; let n = 0; for (let i = 0; i < D.length; i += 4) { if (D[i + 3] < 96) { D[i + 3] = 0; continue; } n++; const u = D[i + 3] / 255; D[i + 3] = u > .55 ? 255 : 170; for (let c = 0; c < 3; c++) D[i + c] = Math.max(0, Math.min(255, Math.round(((D[i + c] - 128) * 1.12 + 128) / 24) * 24)); }
    if (n > 20) { x.putImageData(f, 0, 0); s = `background-image:url(${g.toDataURL("image/png")})`; }
  } catch (er) { /* sin lienzo: queda el emoji normal */ }
  PIXELES.set(k, s); return s;
}
function emoHtml(e) {
  const crudo = String(e || ""), propio = typeof EMO_PIXEL !== "undefined" && (EMO_PIXEL[crudo] || EMO_PIXEL[crudo.replace(/\uFE0F/g, "")] || EMO_PIXEL[crudo.replace(/\uFE0F/g, "") + "\uFE0F"]);
  if (!propio && crudo && !EmojiFuente.hay(crudo)) { EmojiFuente.pedir(crudo); return `<span class="emo" data-pide="${esc(crudo)}">${esc(crudo)}</span>`; }
  const px = pixelado(crudo);
  if (px) return `<span class="emo emo-retro emo-px" data-e="${esc(crudo)}"><i style="${px}"></i><span class="sr">${esc(crudo)}</span></span>`;
  const art = RETRO_EMO[crudo] || RETRO_EMO[crudo.replace(/\uFE0F/g, "")];
  if (art) {
    return `<span class="emo emo-retro" data-e="${esc(crudo)}"><svg class="emo-svg" viewBox="0 0 24 24" aria-hidden="true">${art}</svg><span class="sr">${esc(crudo)}</span></span>`;
  }
  return `<span class="emo">${esc(crudo)}</span>`;
}

const reAtajos = (() => {
  const escapar = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const caras = ATAJOS.filter(a => !a[0].startsWith("(")).map(a => a[0]).sort((a, b) => b.length - a.length).map(escapar);
  const parens = ATAJOS.filter(a => a[0].startsWith("(")).map(a => a[0]).sort((a, b) => b.length - a.length).map(escapar);
  return {
    caras: new RegExp("(^|\\s)(" + caras.join("|") + ")(?=$|\\s|[.,!?])", "gi"),
    /* «hola(y)» no es un pulgar. Los iPhone viejos (antes de iOS 16.4) no conocen (?<!…) y se caía la app entera: ahí va sin esa fineza */
    parens: (() => { try { return new RegExp("(?<![\\p{L}\\d])(?:" + parens.join("|") + ")", "giu"); } catch (e) { return new RegExp("(?:" + parens.join("|") + ")", "giu"); } })(),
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
    html += SOLO_TEXTO.has(m) ? esc(m) : emoHtml(m);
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
    if (!cargadas) return; if (!cargadas.length) throw new Error("este equipo no la entiende");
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
  } catch (e) { raiz.classList.add("emo-sistema"); /* no se pudo cargar: los del equipo */ }
}
