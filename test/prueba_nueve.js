// ALÓ! · test/prueba_nueve.js — lo que Vicente pidió ver bien en la 0.9: la portada de los videos (no un cuadro negro), quién habla en un
// grupo, los avisos chicos en el celu, su propia historia de Instagram en «Mi estado» y los mensajes que «no se pueden ver».
// Uso: python3 test/estatico.py 8731 (en la carpeta del repo) y  node test/prueba_nueve.js
"use strict";
const { chromium, devices } = require('playwright'), fs = require('fs'), path = require('path');
const OUT = (process.env.SALIDA || require('os').tmpdir()) + '/', URL = (process.env.ALO || 'http://localhost:8731/') + '?v=' + Date.now();
const fallas = [], errores = [], revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
(async () => {
  const b = await chromium.launch(), d = devices['Pixel 7'], c = await b.newContext({ viewport: d.viewport, userAgent: d.userAgent, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }), p = await c.newPage();
  p.on('pageerror', e => errores.push(e.message)); await p.goto(URL); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha'); await p.waitForSelector('#app .fila', { timeout: 60000 });
  const grupo = await p.evaluate(() => Object.values(App._S.chats).find(x => (App._S.contactos[x.contacto] || {}).grupo && x.red === 'wa').id);
  /* 1 · el video */
  await p.evaluate(([g, v]) => { const u = URL.createObjectURL(new Blob([Uint8Array.from(atob(v), x => x.charCodeAt(0))], { type: 'video/webm' })); window.aloAbrirChat(g); App.recibir(g, { id: 'v1', de: 'Isi', t: Date.now(), texto: '', media: { tipo: 'video', local: u, nombre: 'clip.webm', dur: 5, w: 320, h: 180 } }); }, [grupo, fs.readFileSync(path.join(__dirname, 'musica/Video Uno - Clip.webm')).toString('base64')]);
  const cubre = await p.waitForFunction(() => { const i = document.querySelector('.m-video .mv-mini'); return i && !i.hidden && i.naturalWidth > 0; }, null, { timeout: 15000 }).then(() => true, () => false);
  const col = cubre ? await p.evaluate(() => { const i = document.querySelector('.m-video .mv-mini'), k = new OffscreenCanvas(40, 24), g = k.getContext('2d'); g.drawImage(i, 0, 0, 40, 24); const d = g.getImageData(0, 0, 40, 24).data; let l = 0; const s = new Set(); for (let x = 0; x < d.length; x += 4) { l += d[x] + d[x + 1] + d[x + 2]; s.add((d[x] >> 4) + ',' + (d[x + 1] >> 4) + ',' + (d[x + 2] >> 4)); } return [Math.round(l / d.length * 4 / 3), s.size]; }) : [0, 0];
  revisar(cubre && col[0] > 25 && col[1] > 3, `el video muestra su portada (brillo ${col[0]}, ${col[1]} colores): no es un cuadro negro`);
  /* 2 · quién habla */
  await p.evaluate(g => { ['Isi', 'Benja', 'Isi'].forEach((a, i) => App.recibir(g, { id: 'g' + i, de: a, t: Date.now() + i, texto: 'Mensaje de ' + a })); }, grupo); await p.waitForTimeout(500);
  const q = await p.evaluate(() => [...document.querySelectorAll('#pChat .grupo.de-grupo')].slice(-3).map(x => [getComputedStyle(x).getPropertyValue('--pc').trim(), x.textContent.slice(0, 20)])); revisar(q.length === 3 && q[0][0] === q[2][0] && q[0][0] !== q[1][0], 'en el grupo cada persona tiene su color: ' + JSON.stringify(q)); await p.screenshot({ path: OUT + 'n_grupo.png' });
  /* 3 · el aviso chico */
  const otro = await p.evaluate(g => { const x = Object.values(App._S.chats).find(k => k.id !== g && k.red === 'wa' && !(App._S.contactos[k.contacto] || {}).grupo); App.recibir(x.id, { id: 'z1', de: 'el', t: Date.now(), texto: 'Oye, ¿llegaste?' }); return x.id; }, grupo);
  const t = await p.waitForSelector('.toast-mini, .tm', { timeout: 5000 }).then(h => h.boundingBox(), () => null); await p.screenshot({ path: OUT + 'n_aviso.png' }); revisar(t && t.height <= 60, 'el aviso en el celu es una barrita (' + (t ? Math.round(t.height) : '?') + ' px de alto)');
  /* 4 · tu historia de Instagram */
  await p.evaluate(() => App.miHistoriaRecibida({ id: 'ig-mia-1', t: Date.now() - 6e5, red: 'ig', tipo: 'texto', texto: 'La mía de Insta', fondo: 'f3', vistas: 7 })); await p.evaluate(() => document.querySelector('#pChat [data-a=atras]')?.click()); await p.waitForTimeout(500); await p.click('.pestana[data-ir=estados]', { timeout: 8000 }); await p.waitForTimeout(700); await p.screenshot({ path: OUT + 'n_estados.png' });
  const e = await p.evaluate(() => { const l = document.querySelector('.p-lista').innerText; return { mio: /Mi estado/i.test(l), pos: l.slice(0, 260).replace(/\n+/g, ' | ') }; }); revisar(e.mio, 'tu historia de Instagram queda en «Mi estado»: ' + e.pos);
  /* 5 · los avisos raros de la red */
  const a = await p.evaluate(() => ['Pixel 8 inició sesión en tu cuenta', 'Unsupported message type, please view on native app'].map(x => { const r = AvisosRed.leer(x, {}, 'ig'); return r ? r.texto : null; })); revisar(a[1] && !/native|unsupported/i.test(a[1]), 'lo que Instagram no entrega se dice en chileno: ' + JSON.stringify(a));
  revisar(!errores.length, 'sin errores' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : '')); await b.close(); console.log(fallas.length ? '\nFALLAS: ' + fallas.length : '\nTODO BIEN'); process.exit(fallas.length ? 1 : 0);
})().catch(e => { console.error(String(e.message).split('\n')[0]); process.exit(1); });
