// ALÓ! · scripts/imagenes-instalador.js VERSION — dibuja las pantallas del instalador (0.9.1: a página completa, con el vidrio del logo).
// Cada una sale en cuatro tamaños (100, 125, 150 y 200 %) para que se vea nítida en cualquier pantalla; scripts/instalador.sh las pasa a BMP,
// que es lo que entiende NSIS. Dibujos propios: sin logos de nadie. Uso: node scripts/imagenes-instalador.js 0.9.1
"use strict";
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..'), OUT = path.join(RAIZ, 'instalador', 'recursos', 'arte'), VERSION = process.argv[2] || '0.0.0';
const datos = (f, t) => `data:${t};base64,` + fs.readFileSync(path.join(RAIZ, f)).toString('base64');
const logo = datos('img/logo.webp', 'image/webp'), letras = datos('img/alo-letras.webp', 'image/webp');
const PW = 497, PH = 314, M = 10; /* la página de NSIS mide 497×314 al 100 %; M = lo que sobra por lado, por si Windows redondea distinto */
const base = `<style>@font-face{font-family:A;src:url(${datos('fonts/alo-sans.woff2', 'font/woff2')});font-weight:400}@font-face{font-family:A;src:url(${datos('fonts/alo-sans-bold.woff2', 'font/woff2')});font-weight:700}
*{box-sizing:border-box;margin:0}body{font-family:A,sans-serif;overflow:hidden;color:#fff;position:relative}
.p{position:absolute;inset:0;padding:${M}px;background:radial-gradient(70% 80% at 24% 46%,#c61626 0%,#6d0713 42%,#220206 76%,#0b0002 100%)}
.p::after{content:"";position:absolute;inset:0;background:linear-gradient(112deg,transparent 0 30%,rgba(255,255,255,.09) 30.2%,rgba(255,255,255,.03) 41%,transparent 41.2% 47%,rgba(255,255,255,.06) 47.2%,rgba(255,255,255,.015) 53%,transparent 53.2%)}
.cubo{position:absolute;border:1px solid rgba(255,120,120,.45);background:linear-gradient(135deg,rgba(226,34,48,.75),rgba(92,5,11,.7) 55%,rgba(29,0,3,.8));box-shadow:inset 0 0 14px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.35),0 0 18px rgba(255,40,60,.3)}
svg.c{position:absolute;inset:0;width:100%;height:100%}
h1{font:400 23px/1.15 A;letter-spacing:.1px;text-shadow:0 1px 3px rgba(0,0,0,.7),0 0 18px rgba(255,90,90,.35)}
p{font:400 12.5px/1.5 A;color:#ffe3e3;text-shadow:0 1px 2px rgba(0,0,0,.75)}
.logo{position:absolute;filter:drop-shadow(0 0 18px rgba(150,210,255,.5)) drop-shadow(0 10px 14px rgba(0,0,0,.55))}
.vidrio{position:absolute;border-radius:7px;background:linear-gradient(180deg,rgba(255,255,255,.3),rgba(255,255,255,.1) 49%,rgba(0,0,0,.1) 50%,rgba(255,255,255,.07));box-shadow:0 0 0 1px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.32),0 12px 30px rgba(0,0,0,.6)}
.apps{display:flex;gap:9px;margin-top:11px}.apps i{width:27px;height:27px;border-radius:7px;display:grid;place-items:center;background:linear-gradient(180deg,rgba(255,255,255,.75),rgba(255,255,255,.1) 48%,transparent 49%),var(--c);box-shadow:0 0 0 1px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.4),0 3px 7px rgba(0,0,0,.45)}.apps svg{width:17px;height:17px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 1px 1px rgba(0,0,0,.5))}</style>`;
const cintas = (w, h) => `<svg class="c" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${['#ffb03a', '#3ad0ff', '#ff5c9a'].map((c, i) => `<path d="M-10 ${h * (.72 + i * .05)} C ${w * .3} ${h * (.5 + i * .09)}, ${w * .62} ${h * (1.02 - i * .07)}, ${w + 10} ${h * (.7 + i * .05)}" fill="none" stroke="${c}" stroke-width="${1.7 - i * .35}" opacity=".75" style="filter:drop-shadow(0 0 4px ${c})"/>`).join('')}</svg>`;
const cubo = (x, y, t, g) => `<div class="cubo" style="left:${x}px;top:${y}px;width:${t}px;height:${t}px;transform:rotate(${g}deg)"></div>`;
/* las apps que junta, con dibujos nuestros: globo, cámara, avión, burbuja y sobre */
const apps = `<div class="apps">${[['#35b34a', '<path d="M12 4a8 8 0 0 0-7 12l-1 4 4-1a8 8 0 1 0 4-15z"/>'], ['#c23a8f', '<rect x="4" y="6" width="16" height="13" rx="3"/><circle cx="12" cy="12.500" r="3.500"/>'], ['#2f9be0', '<path d="M4 12 20 5l-3 14-5-4-2 3-1-5z"/>'], ['#7a55e8', '<path d="M5 6h14v9H11l-4 4v-4H5z"/>'], ['#e09a2c', '<rect x="4" y="6" width="16" height="12" rx="1.500"/><path d="m4 8 8 6 8-6"/>']].map(([c, d]) => `<i style="--c:${c}"><svg viewBox="0 0 24 24">${d}</svg></i>`).join('')}</div>`;
const pagina = x => [PW + 2 * M, PH + 2 * M, `<body style="width:${PW + 2 * M}px;height:${PH + 2 * M}px"><div class="p">${x}</div></body>`];
const piezas = {
  bienvenida: pagina(`${cubo(-14, 34, 62, 18)}${cubo(188, 246, 40, 32)}${cubo(452, 18, 54, -14)}${cintas(517, 334)}<img class="logo" src="${logo}" style="left:26px;top:58px;width:196px">
    <div style="position:absolute;left:246px;top:40px;width:240px"><img src="${letras}" style="width:172px;margin-left:-7px;filter:drop-shadow(0 4px 9px rgba(0,0,0,.6))"><h1 style="margin-top:9px">Todos tus chats, juntos</h1>
    <p style="margin-top:7px">Sin publicidad y sin pagar. No tienes que instalar nada más: lo que falte, Aló! lo trae solo.</p>${apps}</div>
    <p style="position:absolute;left:${M + 14}px;bottom:${M + 9}px;font-size:11px;opacity:.75">Versión ${VERSION}</p>`),
  cuidandroga: pagina(`${cubo(-20, 210, 74, 14)}${cubo(448, 12, 60, -18)}${cintas(517, 334)}
    <div class="vidrio" style="left:${M + 38}px;top:${M + 16}px;width:421px;height:234px;padding:28px 7px 7px"><div style="position:absolute;left:10px;top:6px;display:flex;align-items:center;gap:7px;font:400 12.5px A;color:#111;text-shadow:0 0 7px #fff,0 0 7px #fff,0 0 5px #fff"><i style="width:15px;height:15px;border-radius:50%;background:radial-gradient(circle at 35% 28%,#dbffc4,#4bbd22 58%,#1b6507);box-shadow:0 0 0 1px #0d3a02"></i>Cuidandroga · el foro</div>
      <div style="position:absolute;right:7px;top:0;width:44px;height:18px;border-radius:0 0 4px 4px;background:linear-gradient(180deg,#f0a592,#d0452c 49%,#a51c06 50%,#dd6a4c);box-shadow:0 0 0 1px rgba(0,0,0,.65),inset 0 0 0 1px rgba(255,255,255,.35);display:grid;place-items:center;font:700 11px A">✕</div>
      <div style="position:relative;width:100%;height:100%;border-radius:2px;overflow:hidden;box-shadow:0 0 0 1px rgba(0,0,0,.65);background:radial-gradient(75% 65% at 24% -6%,#fff,transparent 62%),linear-gradient(180deg,#7cc6f7 0%,#d3f3ff 55%,#8fdc4e 55.500%,#46ab27 100%)">
        ${[[26, 20, 54], [334, 34, 34], [294, 14, 20]].map(([x, y, t]) => `<i style="position:absolute;left:${x}px;top:${y}px;width:${t}px;height:${t}px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 8%,rgba(255,255,255,.55) 20%,rgba(255,255,255,.12) 55%,rgba(150,225,255,.45) 92%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.85),0 3px 9px rgba(20,90,140,.3)"></i>`).join('')}
        <div style="position:absolute;left:0;right:0;top:57px;text-align:center;font:700 45px/1 A;letter-spacing:1px;background:linear-gradient(180deg,#fff 0 46%,#d9f7c4 50%,#fff);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 2px 0 #1e6e10) drop-shadow(0 0 7px #1e6e10)">CUIDANDROGA</div>
        <div style="position:absolute;left:0;right:0;top:113px;text-align:center;font:700 14px A;color:#0c3a06;text-shadow:0 1px 0 rgba(255,255,255,.4)">El foro: publica, opina, participa</div></div></div>
    <p style="position:absolute;left:0;right:0;bottom:${M + 14}px;text-align:center;font-size:11.5px;opacity:.85">También hecho por Nekrodeinas. Se abre en tu navegador: no se instala nada extra.</p>`),
  fin: pagina(`${cubo(-14, 34, 62, 18)}${cubo(188, 246, 40, 32)}${cubo(452, 18, 54, -14)}${cintas(517, 334)}<img class="logo" src="${logo}" style="left:26px;top:58px;width:196px">
    <div style="position:absolute;left:246px;top:58px;width:240px"><img src="${letras}" style="width:172px;margin-left:-7px;filter:drop-shadow(0 4px 9px rgba(0,0,0,.6))"><h1 style="margin-top:9px">¡Quedó instalado!</h1><p style="margin-top:7px">Ábrelo y entra con un toque. Para tenerlo también en el celu, busca «Conectar mi celu» adentro.</p></div>`),
  instalando: [450, 128, `<body style="width:450px;height:128px"><div class="p" style="padding:0;border-radius:4px">${cubo(396, -14, 56, 20)}${cintas(450, 128)}<img class="logo" src="${logo}" style="left:16px;top:8px;width:108px"><div style="position:absolute;left:144px;top:19px;width:294px"><h1 style="font-size:17.5px">WhatsApp, Instagram, Telegram, Messenger y correo en una sola ventana</h1><p style="margin-top:6px;font-size:11.5px">Tus chats se guardan en tu PC, no en una nube nuestra.</p></div></div></body>`],
  futbolini: [150, 36, `<body style="width:150px;height:36px;background:repeating-linear-gradient(90deg,#2b9437 0 15px,#35a742 15px 30px)"><div style="position:absolute;left:0;right:0;top:0;height:4px;background:linear-gradient(90deg,#0b3c8c 0 33.300%,#fff 33.300% 66.600%,#d21f2a 66.600%)"></div>
    <div style="position:absolute;inset:4px 0 0;display:flex;align-items:center;justify-content:center;gap:8px"><i style="width:19px;height:19px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 30%,#d6dde3 60%,#8f9aa4);box-shadow:0 0 0 1px #12350f,0 2px 3px rgba(0,0,0,.5);display:grid;place-items:center"><b style="width:7px;height:7px;background:#16191c;clip-path:polygon(50% 0,100% 38%,82% 100%,18% 100%,0 38%)"></b></i><b style="font:700 15px A;letter-spacing:.5px;text-shadow:0 1px 0 #000,0 0 5px #0d3a10">FUTBOLINI</b></div>
    <div style="position:absolute;inset:0 0 52%;background:linear-gradient(180deg,rgba(255,255,255,.42),rgba(255,255,255,.1))"></div></body>`],
  cabecera: [150, 57, `<body style="width:150px;height:57px;background:linear-gradient(90deg,#fff 0%,#fff 12%,#a3101b 60%,#3a0207)">${cintas(150, 57)}<img src="${logo}" style="position:absolute;right:9px;top:3px;width:51px;filter:drop-shadow(0 0 6px rgba(190,225,255,.7))"></body>`]
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  await Promise.all([1, 1.25, 1.5, 2].map(async e => {
    const p = await (await b.newContext({ deviceScaleFactor: e, viewport: { width: 520, height: 340 } })).newPage();
    for (const [nombre, [w, h, html]] of Object.entries(piezas)) {
      await p.setViewportSize({ width: w, height: h }); await p.setContent(base + html, { waitUntil: 'load' }); await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
      await p.screenshot({ path: path.join(OUT, `${nombre}-${e * 100}.png`) });
    }
  }));
  await b.close(); console.log('pantallas del instalador listas en instalador/recursos/arte/');
})();
