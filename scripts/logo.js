"use strict";
// Genera img/logo.svg (v0.4.1):
// - Ruleta de teléfono antiguo con 10 hoyitos numerados (1-9, 0) y tope metálico curvo estilo Vista/7.
// - Cara de orbe verde esmeralda con brillo de vidrio Aero.
// - Ojo: celular touch antiguo en vertical con su botón físico ABAJO y un ojo luminoso en la pantalla.
// - Sonrisa: auricular clásico antiguo con forma de plátano y cápsulas con hoyitos acústicos.
// Uso: node scripts/logo.js   (desde la carpeta alo/)
const fs = require("fs");
const C = 128, CY = 126, R = 99;
const nums = ["0", "9", "8", "7", "6", "5", "4", "3", "2", "1"];
const angulos = [92, 122, 152, 182, 212, 242, 272, 302, 332, 362];
const pos = a => [C + R * Math.cos(a * Math.PI / 180), CY + R * Math.sin(a * Math.PI / 180)].map(n => +n.toFixed(1));

const hoyitos = angulos.map((a, i) => {
  const [x, y] = pos(a);
  return `<circle cx="${x}" cy="${y}" r="13.2" fill="url(#hueco)" stroke="#0f3d28" stroke-width="1.5"/>` +
    `<circle cx="${x}" cy="${y}" r="10.4" fill="url(#fondoNum)" stroke="#5b786a" stroke-width=".9"/>` +
    `<text x="${x}" y="${(y + 4.2).toFixed(1)}" text-anchor="middle" font-family="Tahoma,Arial,sans-serif" font-size="11.5" font-weight="700" fill="#172822">${nums[i]}</text>` +
    `<path d="M${(x - 8.2).toFixed(1)} ${(y - 5.2).toFixed(1)} A10 10 0 0 1 ${(x + 8.2).toFixed(1)} ${(y - 5.2).toFixed(1)}" fill="none" stroke="#fff" stroke-width="2" stroke-opacity=".78" stroke-linecap="round"/>`;
}).join("\n  ");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
<title>Aló!</title>
<defs>
  <radialGradient id="cara" cx="42%" cy="24%" r="78%">
    <stop offset="0" stop-color="#f2ffd0"/><stop offset=".24" stop-color="#9cf252"/>
    <stop offset=".58" stop-color="#2ea824"/><stop offset=".88" stop-color="#0d6319"/><stop offset="1" stop-color="#06360e"/>
  </radialGradient>
  <linearGradient id="aro" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#dcebe5"/>
    <stop offset=".52" stop-color="#9cb7ad"/><stop offset=".8" stop-color="#d2e4dc"/><stop offset="1" stop-color="#5d786d"/>
  </linearGradient>
  <linearGradient id="hueco" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#132d22"/><stop offset=".55" stop-color="#2a5744"/><stop offset="1" stop-color="#95c9b3"/>
  </linearGradient>
  <radialGradient id="fondoNum" cx="45%" cy="35%" r="70%">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#e5f2ec"/><stop offset="1" stop-color="#b4ccc0"/>
  </radialGradient>
  <linearGradient id="brillo" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".92"/><stop offset=".6" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="cromoTel" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".38" stop-color="#d7e1e8"/>
    <stop offset=".55" stop-color="#7c8b96"/><stop offset=".85" stop-color="#cfd9e0"/><stop offset="1" stop-color="#3d4952"/>
  </linearGradient>
  <linearGradient id="pantalla" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#2a404f"/><stop offset=".42" stop-color="#091218"/><stop offset="1" stop-color="#000000"/>
  </linearGradient>
  <radialGradient id="iris" cx="38%" cy="32%" r="68%">
    <stop offset="0" stop-color="#f5ffe6"/><stop offset=".3" stop-color="#7cff6e"/>
    <stop offset=".72" stop-color="#119e42"/><stop offset="1" stop-color="#033f1b"/>
  </radialGradient>
  <linearGradient id="platano" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".38" stop-color="#f3f6f2"/>
    <stop offset=".65" stop-color="#cfd9d2"/><stop offset="1" stop-color="#7c8b83"/>
  </linearGradient>
  <linearGradient id="topeMetal" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#b7c6cf"/><stop offset="1" stop-color="#4e5e68"/>
  </linearGradient>
  <filter id="sombra" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3.5" stdDeviation="3.2" flood-color="#03240b" flood-opacity=".55"/></filter>
  <filter id="luz" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.2"/></filter>
</defs>

<!-- sombra base estilo Vista -->
<ellipse cx="128" cy="244" rx="88" ry="8" fill="#021f11" opacity=".42" filter="url(#luz)"/>

<!-- disco giratorio (ruleta metálica/acrílica de teléfono antiguo) -->
<circle cx="128" cy="126" r="118" fill="url(#aro)" stroke="#143b28" stroke-width="3.2"/>
<circle cx="128" cy="126" r="114" fill="none" stroke="#fff" stroke-width="2.2" stroke-opacity=".8"/>
<path d="M26 106 A104 104 0 0 1 230 106" fill="none" stroke="#fff" stroke-width="6" stroke-opacity=".55" stroke-linecap="round"/>

<!-- 10 hoyitos numerados de la ruleta -->
  ${hoyitos}

<!-- tope metálico curvo del disco antiguo -->
<path d="M180 189 Q198 202 214 218" fill="none" stroke="#1b2a30" stroke-width="14" stroke-linecap="round"/>
<path d="M180 189 Q198 202 214 218" fill="none" stroke="url(#topeMetal)" stroke-width="9.5" stroke-linecap="round"/>
<path d="M183 188 Q198 199 211 213" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>

<!-- orbe interior verde Aero (cara) -->
<circle cx="128" cy="126" r="81" fill="#072b0d" opacity=".4" transform="translate(0 3)"/>
<circle cx="128" cy="126" r="80" fill="url(#cara)" stroke="#083d11" stroke-width="3"/>
<circle cx="128" cy="126" r="76.5" fill="none" stroke="#e4ffd0" stroke-opacity=".55" stroke-width="1.8"/>
<path d="M58 106 A70 70 0 0 1 198 106 Q128 82 58 106Z" fill="url(#brillo)" opacity=".78"/>

<!-- OJO: celular touch antiguo en vertical con su botón físico ABAJO -->
<g filter="url(#sombra)">
  <rect x="99" y="59" width="58" height="78" rx="9" fill="url(#cromoTel)" stroke="#1e2a33" stroke-width="2.5"/>
  <rect x="101.4" y="61.4" width="53.2" height="73.2" rx="7" fill="none" stroke="#fff" stroke-width="1.3" stroke-opacity=".8"/>
  <!-- auricular arriba del celular -->
  <rect x="120" y="64.5" width="16" height="2.8" rx="1.4" fill="#3a4a54"/>
  <circle cx="141" cy="65.9" r="1.5" fill="#2c6b96"/>
  <!-- pantalla touch negra brillante con el ojo -->
  <rect x="105" y="70.5" width="46" height="51" rx="2.5" fill="url(#pantalla)" stroke="#0c141a" stroke-width="1.3"/>
  <circle cx="128" cy="96" r="17" fill="#5aff78" opacity=".32" filter="url(#luz)"/>
  <circle cx="128" cy="96" r="14.2" fill="url(#iris)" stroke="#053816" stroke-width="1.2"/>
  <circle cx="128.5" cy="96.6" r="6" fill="#021908"/>
  <circle cx="123.6" cy="91.2" r="3.4" fill="#fff"/>
  <circle cx="133.2" cy="101" r="1.5" fill="#fff" opacity=".82"/>
  <!-- reflejo de vidrio diagonal en la pantalla -->
  <path d="M106 71.5 H134 L116 120.5 H106Z" fill="#fff" opacity=".15"/>
  <!-- botón físico Home ABAJO (estilo Galaxy S2 / touch antiguo) -->
  <rect x="120.5" y="125" width="15" height="6.8" rx="3.2" fill="url(#fondoNum)" stroke="#50606b" stroke-width="1.3"/>
  <rect x="122.5" y="126.4" width="11" height="2.4" rx="1.2" fill="#fff" opacity=".88"/>
</g>

<!-- SONRISA: auricular clásico antiguo con forma de plátano -->
<g filter="url(#sombra)">
  <!-- cuerpo curvo tipo plátano -->
  <path d="M77 146 C92 184, 164 184, 179 146 C183 137, 170 131, 162 138 C153 146, 146 157, 128 157 C110 157, 103 146, 94 138 C86 131, 73 137, 77 146 Z" fill="url(#platano)" stroke="#233138" stroke-width="2.6" stroke-linejoin="round"/>
  <!-- cápsulas acústicas redondeadas de los extremos del auricular -->
  <ellipse cx="83" cy="143" rx="14.5" ry="10.5" transform="rotate(-38 83 143)" fill="url(#platano)" stroke="#233138" stroke-width="2.4"/>
  <ellipse cx="173" cy="143" rx="14.5" ry="10.5" transform="rotate(38 173 143)" fill="url(#platano)" stroke="#233138" stroke-width="2.4"/>
  <!-- hoyitos acústicos de auricular antiguo -->
  <g fill="#53636c" opacity=".85">
    <circle cx="80" cy="142" r="1.4"/><circle cx="84" cy="140" r="1.4"/><circle cx="85" cy="144" r="1.4"/>
    <circle cx="176" cy="142" r="1.4"/><circle cx="172" cy="140" r="1.4"/><circle cx="171" cy="144" r="1.4"/>
  </g>
  <!-- brillo especular superior a lo largo del plátano -->
  <path d="M90 152 Q128 177 166 152" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".9"/>
  <ellipse cx="79" cy="138" rx="6.2" ry="2.8" transform="rotate(-38 79 138)" fill="#fff" opacity=".92"/>
  <ellipse cx="170" cy="138" rx="6.2" ry="2.8" transform="rotate(38 170 138)" fill="#fff" opacity=".92"/>
</g>
</svg>
`;
fs.writeFileSync(__dirname + "/../img/logo.svg", svg);
console.log("img/logo.svg listo (" + svg.length + " bytes)");
