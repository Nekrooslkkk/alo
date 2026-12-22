// ALÓ! · test/prueba_ventanas.js — 0.9.2: en Windows las ventanas salen de la app. Aquí el navegador hace de Windows: cada window.open es una ventana aparte
// y aloAfuera() anota lo que la app le pide. La parte de Windows (escritorio/ventanas.go) se prueba en un Windows de verdad.
// Uso: python3 test/estatico.py 8731 &  node test/prueba_ventanas.js
"use strict";
const { chromium } = require('playwright'), os = require('os'), OUT = (process.env.SALIDA || os.tmpdir()) + '/', APP = process.env.ALO || 'http://localhost:8731/';
const fallas = [], revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
const hasta = async (f, s = 8) => { const z = Date.now() + s * 1000; while (Date.now() < z) { try { const r = await f(); if (r) return r; } catch (e) { /* aún no */ } await new Promise(o => setTimeout(o, 80)); } return null; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1200, height: 800 } }), errores = [];
  await ctx.addInitScript(() => { if (window.opener) return; window.pedidos = []; window.ALO_CONFIG = { nativo: 'windows', marco: 'propio', ventana: { marco: 'propio', bandeja: true, avisos: true }, afuera: { vidrio: true } }; window.aloVentana = async () => 'normal'; window.aloConfigVentana = async () => '{}'; window.aloAfuera = async (a, id, d) => { window.pedidos.push([a, id, d]); return a === 'cerrar' ? 'no' : 'si'; }; });
  const p = await ctx.newPage(); ctx.on('page', x => x.on('pageerror', e => errores.push('afuera: ' + e.message))); p.on('pageerror', e => errores.push(e.message));
  await p.goto(APP); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha'); await p.waitForSelector('#app .fila'); await p.waitForTimeout(1200);
  const abre = async fn => { const [w] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }), p.evaluate(fn)]); await w.waitForSelector('.ventana.afuera', { timeout: 6000 }); await w.setViewportSize({ width: 560, height: 520 }); return w; };
  /* un chat aparte */
  const id = await p.evaluate(() => Object.values(App._S.chats).find(c => /juanito/i.test((App._S.contactos[c.contacto] || {}).nombre || '')).id);
  const w = await abre(`window.aloAparte('${id}')`).catch(() => null);
  revisar(!!w, 'un chat aparte sale como ventana de verdad'); if (!w) throw new Error('no salió');
  const u = decodeURIComponent(w.url()); revisar(/^about:blank#alo:chat:.+:\d+,\d+,\d+,\d+:.+/.test(u), 'le dice a Windows qué es, dónde y de qué porte: ' + u.slice(12));
  revisar(await w.evaluate(() => document.compatMode === 'CSS1Compat' && document.documentElement.classList.contains('vidrio-real') && getComputedStyle(document.querySelector('.ventana')).position === 'absolute' && !!document.querySelector('symbol, #g-x')), 'lleva el diseño, los íconos y el vidrio');
  revisar(await p.evaluate(() => !document.querySelector('.ventana') && window.pedidos.some(x => x[0] === 'lista')), 'adentro de la app no queda nada, y se muestra recién cuando está lista');
  await w.waitForTimeout(500); await w.screenshot({ path: OUT + 'ventanas_chat.png' });
  await w.fill('.ventana textarea', 'desde afuera'); await w.press('.ventana textarea', 'Enter'); revisar(!!await hasta(() => w.evaluate(() => [...document.querySelectorAll('.burbuja')].some(x => /desde afuera/.test(x.textContent)))), 'se escribe y se manda desde ahí');
  await w.click('.ventana [data-a=emo]'); revisar(!!await hasta(() => w.evaluate(() => { const e = document.querySelector('.emo-panel'); if (!e) return false; const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0; })), 'los emojis se abren en esa ventana, sin salirse'); await w.screenshot({ path: OUT + 'ventanas_emojis.png' }); await w.mouse.click(330, 100);
  revisar(!!await hasta(() => w.evaluate(() => !document.querySelector('.emo-panel'))), 'y se cierran con un clic afuera');
  /* mover, achicar, minimizar */
  await w.mouse.move(200, 14); await w.mouse.down(); await w.mouse.up(); await w.click('.cb.min'); await w.click('.cb.max'); const bo = await w.$('.af-se'); const r = await bo.boundingBox(); await w.mouse.move(r.x + 6, r.y + 6); await w.mouse.down(); await w.mouse.up();
  const ped = await p.evaluate(() => window.pedidos.map(x => x[0] + (x[2] ? ':' + x[2] : ''))); revisar(['arrastrar', 'min', 'max', 'redim:17'].every(x => ped.includes(x)), 'se arrastra por la barra, se minimiza, se maximiza y se achica desde la esquina: ' + ped.join(' '));
  await p.evaluate(i => window.AloAfuera({ id: 'chat:' + i, que: 'lugar', x: -900, y: 40, w: 500, h: 420 }), id);
  /* otras ventanas */
  const o = await abre(() => { window.aloOpciones(); }).catch(() => null); if (o) { await o.waitForTimeout(500); await o.screenshot({ path: OUT + 'ventanas_opciones.png' }); revisar(await o.evaluate(() => document.querySelectorAll('.ventana .op-act, .ventana label').length > 5), 'Opciones también sale, completa'); } else revisar(false, 'Opciones también sale, completa');
  await p.evaluate(() => { document.documentElement.dataset.tema = 'claro'; }); revisar(!!await hasta(() => w.evaluate(() => document.documentElement.dataset.tema === 'claro' && document.documentElement.classList.contains('vidrio-real'))), 'si cambias el tema, todas cambian'); await p.evaluate(() => { document.documentElement.dataset.tema = 'oscuro'; });
  await Promise.all([w.waitForEvent('close', { timeout: 5000 }).catch(() => {}), w.click('.cb.cerrar').catch(() => {})]); revisar(w.isClosed() && await p.evaluate(i => !Ventanas.existe('chat:' + i) && DOCS.size === 1, id), 'la X la cierra y no deja nada atrás');
  await p.waitForTimeout(2200); await p.evaluate(`window.aloAparte('${id}')`); revisar(await p.evaluate(i => window.pedidos.some(x => x[0] === 'usar' && x[2].startsWith('chat:' + i + '|-900,40,500,420|')), id), 'la próxima vez aparece donde la dejaste, aunque sea en la otra pantalla');
  /* la de repuesto */
  const [rep] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }), p.waitForTimeout(100)]); const ms = await p.evaluate(() => { const t = performance.now(); Ventanas.abrir({ id: 'rapida', titulo: 'Rápida', contenido: '<p id="hola">hola</p>' }); return performance.now() - t; });
  revisar(await rep.evaluate(() => !!document.querySelector('.ventana.afuera #hola') && document.title === 'Rápida') && await p.evaluate(() => window.pedidos.some(x => x[0] === 'usar' && /^rapida\|\d+,\d+,\d+,\d+\|Rápida$/.test(x[2]))), 'la próxima usa una que ya estaba lista (' + ms.toFixed(0) + ' ms)'); await p.evaluate(() => Ventanas.cerrar('rapida'));
  await p.evaluate(() => window.AloAfuera({ id: [...document.querySelectorAll('x')].length ? '' : Ventanas.lista()[0].id, que: 'cerrar' })); revisar(await p.evaluate(() => Ventanas.lista().length === 1), 'cerrarla desde la barra de tareas también funciona');
  /* si Windows no puede, quedan adentro como siempre */
  await p.evaluate(() => { window.open = () => null; Ventanas.abrir({ id: 'x', titulo: 'Adentro', contenido: 'hola' }); }); revisar(await p.evaluate(() => !!document.querySelector('#escritorio .ventana[data-id=x]')), 'si algo falla, la ventana se abre adentro de la app');
  /* optimizada: si estás en otro programa, el fondo descansa. Y el botón de los gráficos */
  await p.evaluate(() => { Fondo.mirar(true); }); const andaba = await p.evaluate(() => !Fondo.quieto()); await p.evaluate(() => { document.hasFocus = () => false; DOCS.forEach(d => { d.hasFocus = () => false; }); window.dispatchEvent(new Event('blur')); }); revisar(andaba && !!await hasta(() => p.evaluate(() => Fondo.quieto() && document.documentElement.classList.contains('fondo-quieto')), 5), 'si te vas a otro programa, el fondo deja de gastar'); await p.evaluate(() => { document.hasFocus = () => true; window.dispatchEvent(new Event('focus')); }); revisar(await p.evaluate(() => !Fondo.quieto()), 'y vuelve apenas la tocas');
  await p.click('#orbe'); await p.click('[data-m=graficos]'); revisar(await p.evaluate(() => document.documentElement.classList.contains('liviano') && Ventanas.lista().filter(v => v.afuera).every(v => !v.el.ownerDocument.documentElement.classList.contains('vidrio-real'))), 'el botón «Bajar los gráficos» los baja en todas las ventanas'); await p.click('#orbe'); revisar(/Subir los gráficos/.test(await p.textContent('[data-m=graficos]')), 'y el mismo botón los sube');
  revisar(!errores.length, 'sin errores' + (errores.length ? ': ' + [...new Set(errores)].slice(0, 4).join(' | ') : '')); await b.close();
})().catch(e => revisar(false, 'la prueba se cayó: ' + e.message.split('\n')[0])).finally(() => { console.log(fallas.length ? '\nFALLAS: ' + fallas.length : '\nTODO BIEN'); process.exit(fallas.length ? 1 : 0); });
