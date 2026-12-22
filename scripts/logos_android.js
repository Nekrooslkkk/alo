/* ALÓ! · scripts/logos_android.js — los logos de cada app para los avisos del celu (android/res/drawable-nodpi/logo_*.png),
   sacados de los mismos dibujos de la app (index.html ▸ #r-wa, #r-ig…). Córrelo si cambian esos dibujos. */
"use strict";
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const RAIZ = path.join(__dirname, "..");
(async () => {
  const html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8"), defs = html.slice(html.indexOf("<svg"), html.indexOf("</svg>", html.lastIndexOf("<symbol")) + 6);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 192, height: 192 } });
  for (const r of ["wa", "ig", "fb", "tg", "mail"]) {
    await p.setContent(`<style>html,body{margin:0;background:transparent}#x{position:absolute;inset:0}</style>${defs}<svg id="x" width="192" height="192" viewBox="-1 -1 34 34"><use href="#r-${r}"/></svg>`);
    await p.screenshot({ path: path.join(RAIZ, "android/res/drawable-nodpi/logo_" + r + ".png"), omitBackground: true });
  }
  await b.close();
  fs.copyFileSync(path.join(RAIZ, "img/iconos/alo-192.png"), path.join(RAIZ, "android/res/drawable-nodpi/logo_alo.png")); /* el nuestro sale del dibujo en 3D (scripts/logo3d) */
})();
