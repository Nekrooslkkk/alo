/* ALÓ! · test/prueba_aviso_pc.js — la ventanita de aviso de Windows (aviso.html): se ve de qué app es, junta los mensajes del
   mismo chat, se contesta ahí mismo, y no se va mientras la estás usando. Uso: node test/prueba_aviso_pc.js */
"use strict";
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const OUT = (process.env.SALIDA || '/tmp') + '/', P = 8172;
let fallas = 0; const revisar = (ok, q) => { if (!ok) fallas++; console.log((ok ? 'OK    ' : 'FALLA ') + q); };
(async () => {
  const w = spawn('python3', ['-m', 'http.server', String(P)], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); await new Promise(r => setTimeout(r, 700));
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 360, height: 160 }, deviceScaleFactor: 2 }); p.on('pageerror', e => revisar(false, 'error en la página: ' + e.message));
    await p.addInitScript(() => { window.hecho = []; for (const f of ['aloAvisoAccion', 'aloAvisoAbrir', 'aloAvisoOcultar', 'aloAvisoTeclado']) window[f] = x => window.hecho.push([f, x]); });
    await p.goto('http://127.0.0.1:' + P + '/aviso.html'); await p.waitForTimeout(400);
    const d = { titulo: 'Aló! · WhatsApp', quien: 'Isi en Los del curso', texto: '¿Quién se tira con la intro? 🙋', red: 'wa', chat: 'mx:!a:alo', inicial: 'L', responde: true };
    await p.evaluate(d => mostrar(d), d); await p.waitForTimeout(500);
    revisar(await p.evaluate(() => !!document.querySelector('.av i use[href="#r-wa"]') && !!document.querySelector('#r-wa') && !document.querySelector('#acc').hidden), 'sale con el logo de la app y con dónde contestar');
    await p.evaluate(d => mostrar(Object.assign({}, d, { texto: 'Es para el lunes 😱' })), d); await p.waitForTimeout(200);
    revisar(await p.evaluate(() => document.querySelectorAll('#texto span').length === 2), 'dos mensajes del mismo chat se ven juntos');
    await p.screenshot({ path: OUT + 'av1.png' });
    await p.click('#resp'); await p.fill('#resp', 'Yo la hago'); await p.screenshot({ path: OUT + 'av2.png' });
    await p.evaluate(d => mostrar(Object.assign({}, d, { chat: 'otro', quien: 'Mamá', texto: 'Hola' })), d);
    revisar(await p.evaluate(() => document.querySelector('#resp').value === 'Yo la hago' && /Isi/.test(document.querySelector('#quien').textContent)), 'si estás contestando, otro mensaje no te lo cambia');
    await p.keyboard.press('Enter');
    const h = await p.evaluate(() => window.hecho);
    revisar(h.some(x => x[0] === 'aloAvisoTeclado' && x[1] === true) && h.some(x => x[0] === 'aloAvisoAccion' && JSON.parse(x[1]).que === 'responder' && JSON.parse(x[1]).texto === 'Yo la hago' && JSON.parse(x[1]).chat === 'mx:!a:alo'), 'Enter lo manda a ese chat, sin abrir Aló!');
    await p.waitForTimeout(1900);
    revisar(await p.evaluate(() => document.querySelector('#t').hidden && window.hecho.some(x => x[0] === 'aloAvisoOcultar')), 'y se va sola');
    await p.evaluate(d => mostrar(Object.assign({}, d, { tema: 'claro', red: 'ig', titulo: 'Aló! · Instagram', quien: 'Cami', texto: '<img src=x onerror=alert(1)> jaja' })), d); await p.waitForTimeout(400);
    revisar(await p.evaluate(() => !document.querySelector('#texto img') && /onerror/.test(document.querySelector('#texto').textContent)), 'lo que te escriben es solo texto (nada se ejecuta)');
    await p.screenshot({ path: OUT + 'av3.png' });
    await p.click('#leido'); revisar(await p.evaluate(() => window.hecho.some(x => x[0] === 'aloAvisoAccion' && JSON.parse(x[1]).que === 'leido')), '✓ lo marca leído');
  } finally { await b.close(); w.kill(); }
  console.log(fallas ? '\n' + fallas + ' FALLAS' : '\nTODO BIEN'); process.exit(fallas ? 1 : 0);
})();
