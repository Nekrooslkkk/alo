// ALÓ! · scripts/iconos.js — dibuja el logo (img/logo.svg) en PNG de varios tamaños para el .exe, el instalador y la APK.
// Uso: node scripts/iconos.js   (necesita Playwright con Chromium). Deja img/iconos/alo-<tamaño>.png
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
(async () => {
  const svg = fs.readFileSync(path.join(RAIZ, 'img', 'logo.svg'), 'utf8');
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const t of [16, 24, 32, 48, 64, 72, 96, 128, 144, 192, 256]) {
    await p.setViewportSize({ width: t, height: t });
    await p.setContent(`<html><body style="margin:0;background:transparent"><img style="width:${t}px;height:${t}px;display:block" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body></html>`);
    await p.waitForTimeout(80);
    await p.screenshot({ path: path.join(RAIZ, 'img', 'iconos', `alo-${t}.png`), omitBackground: true });
  }
  await b.close();
  console.log('iconos listos en img/iconos/');
})();
