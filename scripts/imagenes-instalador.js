// ALÓ! · scripts/imagenes-instalador.js — dibuja las imágenes del instalador (costado, cabecera y los dos avisos)
// con HTML y las guarda en PNG; scripts/instalador.sh las pasa a BMP (lo que entiende NSIS).
// Dibujos propios: sin logos de nadie. Uso: node scripts/imagenes-instalador.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..'), OUT = path.join(RAIZ, 'instalador', 'recursos');
const logo = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(RAIZ, 'img', 'logo.svg')).toString('base64');
const fuente = 'data:font/woff2;base64,' + fs.readFileSync(path.join(RAIZ, 'fonts', 'alo-sans-bold.woff2')).toString('base64');
const fuenteN = 'data:font/woff2;base64,' + fs.readFileSync(path.join(RAIZ, 'fonts', 'alo-sans.woff2')).toString('base64');
const base = `<style>@font-face{font-family:A;src:url(${fuenteN});font-weight:400}@font-face{font-family:A;src:url(${fuente});font-weight:700}*{box-sizing:border-box;margin:0}body{font-family:A,sans-serif;overflow:hidden}
.cubo{position:absolute;border:1px solid rgba(255,120,120,.5);background:linear-gradient(135deg,#d01c28,#5c050b 55%,#1d0003);box-shadow:inset 0 0 12px rgba(0,0,0,.6),0 0 16px rgba(255,40,60,.35)}
.cinta{position:absolute;inset:0}</style>`;
const cintas = (w, h, cols) => `<svg class="cinta" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${cols.map((c, i) => `<path d="M-10 ${h * (.55 + i * .09)} C ${w * .3} ${h * (.35 + i * .1)}, ${w * .6} ${h * (.9 - i * .08)}, ${w + 10} ${h * (.6 + i * .05)}" fill="none" stroke="${c}" stroke-width="${1.6 - i * .3}" opacity=".9"/>`).join('')}</svg>`;
const piezas = {
  costado: [164, 314, `<body style="width:164px;height:314px;background:radial-gradient(80% 60% at 60% 45%,#a3101b,#3a0207 55%,#000)">
    <div class="cubo" style="left:-12px;top:40px;width:46px;height:46px;transform:rotate(18deg)"></div>
    <div class="cubo" style="left:112px;top:150px;width:58px;height:58px;transform:rotate(-14deg)"></div>
    <div class="cubo" style="left:18px;top:250px;width:30px;height:30px;transform:rotate(32deg)"></div>
    ${cintas(164, 314, ['#ffb03a', '#3ad0ff', '#7dff6a'])}
    <img src="${logo}" style="position:absolute;left:22px;top:46px;width:120px;filter:drop-shadow(0 0 12px rgba(120,200,255,.6))">
    <div style="position:absolute;left:0;right:0;top:176px;text-align:center;font:bold 34px A;letter-spacing:1px;background:linear-gradient(180deg,#fff,#dfe6ee 35%,#8794a2 50%,#c7d0da 80%,#fff);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 2px 2px #000)">ALÓ!</div>
    <div style="position:absolute;left:0;right:0;top:220px;text-align:center;color:#ffd9d9;font:11px A;text-shadow:0 1px 2px #000">Tus chats en un solo lugar</div></body>`],
  cabecera: [150, 57, `<body style="width:150px;height:57px;background:linear-gradient(90deg,#fff 0%,#fff 18%,#7d0914 62%,#2a0105)">
    ${cintas(150, 57, ['#ffb03a', '#3ad0ff'])}
    <img src="${logo}" style="position:absolute;right:8px;top:4px;width:49px;filter:drop-shadow(0 0 6px rgba(120,200,255,.7))"></body>`],
  'aviso-cuidandroga': [216, 168, `<body style="width:216px;height:168px;background:radial-gradient(90% 60% at 25% 0%,#fff,transparent 60%),linear-gradient(180deg,#9ed9fb 0%,#d8f6ff 52%,#8fdc4e 53%,#3fa823 100%);border:1px solid #2f7d18">
    <div style="position:absolute;left:14px;top:18px;width:46px;height:38px;border-radius:50% 50% 50% 8px;background:radial-gradient(circle at 35% 30%,#fff,rgba(255,255,255,.3) 40%,rgba(120,220,255,.25));border:1px solid rgba(255,255,255,.9)"></div>
    <div style="position:absolute;right:18px;top:30px;width:26px;height:22px;border-radius:50% 50% 8px 50%;background:radial-gradient(circle at 35% 30%,#fff,rgba(255,255,255,.3) 40%,rgba(120,220,255,.25));border:1px solid rgba(255,255,255,.9)"></div>
    <div style="position:absolute;left:0;right:0;top:62px;text-align:center;font:bold 25px A;color:#fff;letter-spacing:1px;text-shadow:0 2px 0 #1e6e10,0 0 10px #1e6e10">CUIDANDROGA</div>
    <div style="position:absolute;left:0;right:0;top:96px;text-align:center;font:12px A;color:#0d3d07;font-weight:bold">El foro: publica, opina, participa</div>
    <div style="position:absolute;left:58px;right:58px;bottom:12px;height:24px;line-height:22px;text-align:center;font:bold 12px A;color:#fff;border:1px solid #1d5c10;border-radius:2px;background:linear-gradient(180deg,#9be86a,#45b324 50%,#2f9a18 51%,#5cc23a)">Visitar ▶</div></body>`],
  'aviso-futbolini': [216, 168, `<body style="width:216px;height:168px;background:repeating-linear-gradient(90deg,#2f9a3a 0 18px,#36a843 18px 36px);border:1px solid #145a1c">
    <div style="position:absolute;inset:10px;border:2px solid rgba(255,255,255,.8)"></div>
    <div style="position:absolute;left:50%;top:10px;bottom:10px;border-left:2px solid rgba(255,255,255,.8)"></div>
    <div style="position:absolute;left:78px;top:54px;width:60px;height:60px;border:2px solid rgba(255,255,255,.8);border-radius:50%"></div>
    <div style="position:absolute;left:0;right:0;top:22px;height:34px;background:linear-gradient(90deg,#0b3c8c 0 33%,#fff 33% 66%,#d21f2a 66%);opacity:.92"></div>
    <div style="position:absolute;left:0;right:0;top:24px;text-align:center;font:bold 24px A;color:#fff;letter-spacing:1px;text-shadow:0 2px 0 #000,0 0 8px #000">FUTBOLINI</div>
    <div style="position:absolute;left:8px;right:8px;top:72px;text-align:center;font:bold 12px A;color:#fff;text-shadow:0 1px 2px #000">Conduce un club chileno</div>
    <div style="position:absolute;left:8px;right:8px;top:90px;text-align:center;font:11px A;color:#eaffe0;text-shadow:0 1px 2px #000">1991 · 2026 · el histórico</div>
    <div style="position:absolute;left:58px;right:58px;bottom:12px;height:24px;line-height:22px;text-align:center;font:bold 12px A;color:#fff;border:1px solid #0a2a66;border-radius:2px;background:linear-gradient(180deg,#7fb6ff,#2f6fd6 50%,#1d55b8 51%,#3f86e8)">Jugar ▶</div></body>`]
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const [nombre, [w, h, html]] of Object.entries(piezas)) {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(base + html, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(OUT, nombre + '.png') });
  }
  await b.close();
  console.log('imágenes del instalador listas en instalador/recursos/');
})();
