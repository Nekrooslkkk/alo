"use strict";
// Genera img/logo.svg: el disco de teléfono antiguo (pelotas), el celular touch como ojo y el auricular como sonrisa.
// Uso: node scripts/logo.js   (desde la carpeta alo/)
const fs = require("fs");
const C = 128, CY = 126, R = 100;
const angulos = [95, 126, 157, 188, 219, 250, 282, 313, 344, 375];
const pos = a => [C + R * Math.cos(a * Math.PI / 180), CY + R * Math.sin(a * Math.PI / 180)].map(n => +n.toFixed(1));
const bolas = angulos.map((a, i) => {
  const [x, y] = pos(a);
  return `<circle cx="${x + 1.6}" cy="${y + 2.6}" r="12.5" fill="#05301f" opacity=".35"/>` +
    `<circle cx="${x}" cy="${y}" r="12" fill="url(#bola)" stroke="#075445" stroke-width="1.6"/>` +
    `<ellipse cx="${(x - 3.6).toFixed(1)}" cy="${(y - 5).toFixed(1)}" rx="5.4" ry="3.3" fill="#fff" opacity=".9"/>` +
    `<circle cx="${(x + 4).toFixed(1)}" cy="${(y + 4.5).toFixed(1)}" r="2.2" fill="#b8fff0" opacity=".55"/>`;
}).join("\n  ");
const [t1x, t1y] = [C + 86 * Math.cos(55 * Math.PI / 180), CY + 86 * Math.sin(55 * Math.PI / 180)].map(n => +n.toFixed(1));
const [t2x, t2y] = [C + 117 * Math.cos(55 * Math.PI / 180), CY + 117 * Math.sin(55 * Math.PI / 180)].map(n => +n.toFixed(1));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
<title>Aló!</title>
<defs>
  <radialGradient id="cara" cx="42%" cy="28%" r="78%"><stop offset="0" stop-color="#f3ffd8"/><stop offset=".26" stop-color="#a6f25e"/><stop offset=".6" stop-color="#3cb82a"/><stop offset="1" stop-color="#0b5214"/></radialGradient>
  <linearGradient id="aro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".48" stop-color="#e4f6ee"/><stop offset=".52" stop-color="#cdebdc"/><stop offset="1" stop-color="#8cc4a8"/></linearGradient>
  <radialGradient id="bola" cx="36%" cy="30%" r="72%"><stop offset="0" stop-color="#ffffff"/><stop offset=".2" stop-color="#dcfff7"/><stop offset=".58" stop-color="#33c7a4"/><stop offset="1" stop-color="#065e4c"/></radialGradient>
  <linearGradient id="brillo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="marfil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#f1f4f0"/><stop offset=".55" stop-color="#e2e8e3"/><stop offset="1" stop-color="#a9b6ad"/></linearGradient>
  <linearGradient id="marfilH" gradientUnits="userSpaceOnUse" x1="0" y1="146" x2="0" y2="178"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#eef2ee"/><stop offset="1" stop-color="#9fada3"/></linearGradient>
  <linearGradient id="pantalla" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c4350"/><stop offset=".45" stop-color="#0a1418"/><stop offset="1" stop-color="#000"/></linearGradient>
  <radialGradient id="iris" cx="40%" cy="34%" r="66%"><stop offset="0" stop-color="#f4ffe0"/><stop offset=".32" stop-color="#86ff5e"/><stop offset=".78" stop-color="#12a63a"/><stop offset="1" stop-color="#044a18"/></radialGradient>
  <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#b9c6cc"/><stop offset="1" stop-color="#6d7d86"/></linearGradient>
  <filter id="difuso" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
  <filter id="luz" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>
<ellipse cx="128" cy="242" rx="86" ry="9" fill="#032" opacity=".35" filter="url(#difuso)"/>
<!-- aro del disco de marcar -->
<circle cx="128" cy="126" r="117" fill="url(#aro)" stroke="#174d31" stroke-width="3"/>
<circle cx="128" cy="126" r="113" fill="none" stroke="#fff" stroke-width="2.2"/>
<path d="M28 108 A101 101 0 0 1 228 108" fill="none" stroke="#fff" stroke-width="5" stroke-opacity=".55" stroke-linecap="round"/>
<!-- cara verde -->
<circle cx="128" cy="126" r="85" fill="#0a3d12" opacity=".35" transform="translate(0 3)"/>
<circle cx="128" cy="126" r="84" fill="url(#cara)" stroke="#0b4714" stroke-width="3"/>
<circle cx="128" cy="126" r="80" fill="none" stroke="#e2ffc8" stroke-opacity=".5" stroke-width="2"/>
<path d="M56 112 A72 72 0 0 1 200 112 Q128 90 56 112Z" fill="url(#brillo)" opacity=".75"/>
<!-- pelotas del disco -->
  ${bolas}
<!-- tope del dedo -->
<line x1="${t1x}" y1="${t1y}" x2="${t2x}" y2="${t2y}" stroke="#2c3a40" stroke-width="10" stroke-linecap="round"/>
<line x1="${t1x}" y1="${t1y}" x2="${t2x}" y2="${t2y}" stroke="url(#metal)" stroke-width="6.5" stroke-linecap="round"/>
<!-- ojo: celular touch antiguo, de los con botón abajo -->
<rect x="86" y="80" width="84" height="44" rx="12" fill="#06260c" opacity=".35" transform="translate(1.5 3)"/>
<rect x="86" y="78" width="84" height="44" rx="12" fill="url(#marfil)" stroke="#2e3d45" stroke-width="2.6"/>
<rect x="88.6" y="80.6" width="78.8" height="38.8" rx="9.6" fill="none" stroke="#fff" stroke-width="1.6"/>
<rect x="90.5" y="94" width="3" height="12" rx="1.5" fill="#56656d"/>
<rect x="98" y="84.5" width="57" height="31" rx="3" fill="url(#pantalla)" stroke="#11191d" stroke-width="1.2"/>
<circle cx="126.5" cy="100" r="13" fill="#5cff6a" opacity=".35" filter="url(#luz)"/>
<circle cx="126.5" cy="100" r="10.5" fill="url(#iris)" stroke="#063d16" stroke-width="1"/>
<circle cx="127" cy="100.6" r="4.4" fill="#021d0a"/>
<circle cx="123.4" cy="96.6" r="2.4" fill="#fff"/>
<circle cx="130.4" cy="104" r="1.1" fill="#fff" opacity=".8"/>
<path d="M98.6 85 H124 L108 115 H98.6Z" fill="#fff" opacity=".13"/>
<rect x="159.5" y="92.5" width="6.5" height="15" rx="3.2" fill="#f6f9fa" stroke="#7a8992" stroke-width="1.3"/>
<rect x="161" y="94.5" width="3.5" height="5" rx="1.7" fill="#fff"/>
<!-- boca: auricular de teléfono antiguo, como sonrisa -->
<path d="M90 151 Q128 189 166 151" fill="none" stroke="#06260c" stroke-opacity=".35" stroke-width="22" stroke-linecap="round" transform="translate(1.5 3)"/>
<path d="M90 150 Q128 188 166 150" fill="none" stroke="#2e3d45" stroke-width="22" stroke-linecap="round"/>
<path d="M90 150 Q128 188 166 150" fill="none" stroke="url(#marfilH)" stroke-width="16.6" stroke-linecap="round"/>
<g stroke="#2e3d45" stroke-width="2.6">
  <ellipse cx="85" cy="145" rx="18" ry="12" transform="rotate(-34 85 145)" fill="url(#marfil)"/>
  <ellipse cx="171" cy="145" rx="18" ry="12" transform="rotate(34 171 145)" fill="url(#marfil)"/>
</g>
<path d="M95 148.5 Q128 180 161 148.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".9"/>
<ellipse cx="80" cy="140" rx="8" ry="3.6" transform="rotate(-34 80 140)" fill="#fff" opacity=".95"/>
<ellipse cx="166" cy="139" rx="8" ry="3.6" transform="rotate(34 166 139)" fill="#fff" opacity=".95"/>
</svg>
`;
fs.writeFileSync(__dirname + "/../img/logo.svg", svg);
console.log("img/logo.svg listo (" + svg.length + " bytes)");
