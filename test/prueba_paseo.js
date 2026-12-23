// ALÓ! · test/prueba_paseo.js — el Paseo completo (0.9.6), en el PC y en el celu: se hace de verdad, parada por parada. En las de la mano se aprieta el botón
// que muestra; en las de mirar, «Siguiente». Revisa que cada una apunte a algo que existe, que el globito quepa y no lo tape, y que al salir no quede nada.
// Uso: python3 test/estatico.py 8731 &  node test/prueba_paseo.js
"use strict";
const { chromium, devices } = require('playwright'), os = require('os');
const U = process.env.ALO || 'http://localhost:8731/', OUT = (process.env.SALIDA || os.tmpdir()) + '/', fallas = [], errores = [];
const revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
/* qué hace la persona en cada parada de la mano */
const HACE = {
  orbe: (p, t) => t('#orbe'), busca: p => p.fill('#buscar', 'práctica'), lista: (p, t) => t('.fila[data-chat=paseo]'), escribe: async (p, t, movil) => { await p.fill('#pChat textarea', '¿funciona?'); await (movil ? t('#pChat .orbe-enviar') : p.press('#pChat textarea', 'Enter')); },
  emo: (p, t) => t('#pChat .c-barra [data-a=emo]'), zumbido: (p, t) => t('#pChat .c-barra [data-a=zumbido]'), trespuntos: (p, t) => t('.fila[data-chat=paseo] .f-menu'), 'ver-estados': (p, t) => t('[data-ir=estados]:visible'),
};
async function recorrer(b, nombre, o) {
  let donde = ''; try {
  const c = await b.newContext(Object.assign({ serviceWorkers: 'block' }, o)), p = await c.newPage(), movil = !!o.hasTouch, t = s => (movil ? p.tap(s) : p.click(s)); p.setDefaultTimeout(5000); p.on('pageerror', e => errores.push(nombre + ': ' + e.message));
  await p.addInitScript(() => { window.ALO_PASEO = true; }); await p.goto(U); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await t('.flecha');
  await p.waitForSelector('#paseo.portada', { timeout: 15000 }); await p.waitForTimeout(500); revisar(true, nombre + ': a quien recién llega se le ofrece solo'); await p.screenshot({ path: OUT + nombre + '-00.png' }); await t('[data-p=partir]');
  const paradas = await p.evaluate(() => Paseo._.paradas().map(x => ({ id: x.id, cine: !!x.cine, ver: !!x.ver, haz: !!x.haz }))), malas = [], cortas = []; let hechas = 0;
  for (let k = 0; k < paradas.length; k++) {
    const q = paradas[k]; donde = nombre + ' en «' + q.id + '»: '; await p.waitForFunction(id => Paseo._.donde() === id && !document.querySelector('#paseo.portada'), q.id, { timeout: 12000 }).catch(() => { throw new Error(nombre + ': no llegó a «' + q.id + '»'); });
    if (q.cine) { if (['unir', 'llamada', 'musica', 'videos', 'todo', 'estados', 'salir', 'tuyo', 'fin'].includes(q.id)) { await p.waitForTimeout(q.id === 'unir' ? 3900 : 2600); await p.screenshot({ path: OUT + nombre + '-' + q.id + '.png' }); } if (q.id !== 'fin') await p.evaluate(() => document.querySelector('#paseo [data-p=prox]').click()); continue; }
    const hay = await p.waitForFunction(() => { const a = document.querySelector('.ps-aro'); const o = Paseo._.paradas().find(x => x.id === Paseo._.donde()).mira(); return o && o.offsetWidth > 0 && a && +getComputedStyle(a).opacity > .5 && a.offsetWidth > 12; }, null, { timeout: 3500 }).then(() => true).catch(() => false);
    if (!hay) { malas.push(q.id); await p.evaluate(() => document.querySelector('#paseo [data-p=prox]').click()); continue; }
    await p.waitForTimeout(600); const g = await p.evaluate(() => { const g = document.querySelector('.ps-globo').getBoundingClientRect(), a = document.querySelector('.ps-aro').getBoundingClientRect(), z = document.querySelector('.ps-barra').getBoundingClientRect(), pisa = (x, y) => x.left < y.right - 3 && y.left < x.right - 3 && x.top < y.bottom - 3 && y.top < x.bottom - 3; return { cabe: g.left >= -1 && g.right <= innerWidth + 1 && g.top >= -1 && g.bottom <= innerHeight + 1, tapa: pisa(g, a), barra: pisa(z, a) }; });
    if (!g.cabe || g.tapa || g.barra) cortas.push(q.id + JSON.stringify(g)); if (['menu-cuentas', 'filtros', 'emo', 'por', 'trespuntos', 'ver-videos', 'nuevo-estado', 'busca'].includes(q.id)) await p.screenshot({ path: OUT + nombre + '-' + q.id + '.png' });
    if (q.ver) await t('#paseo .ps-haz [data-p=prox]'); else { await HACE[q.id](p, t, movil); await p.waitForSelector('#paseo.hecho', { timeout: 5000 }).catch(() => malas.push(q.id + ' (no lo dio por hecho)')); if (q.id === 'trespuntos') await p.screenshot({ path: OUT + nombre + '-trespuntos.png' }); }
    hechas++;
  }
  revisar(!malas.length, nombre + ': las ' + paradas.length + ' paradas muestran algo que existe' + (malas.length ? '. FALTAN: ' + malas.join(', ') : '') + ' (' + hechas + ' con botones de verdad)'); revisar(!cortas.length, nombre + ': el globito cabe y no tapa lo que muestra' + (cortas.length ? ': ' + cortas.join(' ') : ''));
  await p.waitForTimeout(300); await t('.e-fin [data-p=conectar]'); await p.waitForTimeout(900);
  revisar(await p.evaluate(() => !document.querySelector('#paseo') && !App._S.chats.paseo && !App._S.busqueda && !document.querySelector('.inicio,.menu,.emo-panel') && document.querySelectorAll('.ventana').length === 1 && !document.querySelector('.app.en-chat')), nombre + ': «Conecta tu primera app» abre la ventana, y no queda nada del Paseo'); await p.screenshot({ path: OUT + nombre + '-zz.png' }); await c.close();
  } catch (e) { throw new Error(donde + e.message); }
}
(async () => {
  const b = await chromium.launch(), d = devices['Pixel 7'];
  await Promise.all([recorrer(b, 'PC', { viewport: { width: 1280, height: 760 } }), recorrer(b, 'celu', { viewport: d.viewport, userAgent: d.userAgent, isMobile: true, hasTouch: true })].map(x => x.catch(e => revisar(false, 'se cayó: ' + e.message.split('\n').filter(x => x.trim()).slice(0, 12).join(' ').slice(0, 700)))));
  revisar(!errores.length, 'sin errores' + (errores.length ? ': ' + [...new Set(errores)].slice(0, 3).join(' | ') : '')); await b.close(); console.log(fallas.length ? '\nFALLAS: ' + fallas.length : '\nTODO BIEN'); process.exit(fallas.length ? 1 : 0);
})();
