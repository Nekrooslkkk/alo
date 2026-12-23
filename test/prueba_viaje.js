// ALÓ! · test/prueba_viaje.js — 0.9.5: el viaje a tu pinta. «Mejor» compara caminar, micro, auto y bici; la partida, el destino y las paradas se
// cambian escribiendo, tocando el mapa o arrastrando; y lo que hay cerca sale con sus puntos.
// Uso: python3 test/estatico.py 8731 &  node test/prueba_viaje.js      (ALO=dirección)
"use strict";
const { chromium } = require('playwright'), os = require('os');
const U = process.env.ALO || 'http://localhost:8731/', OUT = (process.env.SALIDA || os.tmpdir()) + '/', errores = [], fallas = [];
const revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const nueva = async o => {
    const c = await b.newContext(Object.assign({ geolocation: { latitude: -33.4372, longitude: -70.6506, accuracy: 12 }, permissions: ['geolocation'], serviceWorkers: 'block' }, o)), p = await c.newPage();
    p.on('pageerror', e => errores.push(e.message)); await p.addInitScript(u => { window.ALO_MAPA = u + 'mapa/'; }, U);
    await p.goto(U); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha'); await p.waitForSelector('#app .fila', { timeout: 60000 });
    await p.evaluate(() => Rutas.abrir({ a: { nom: 'Cerro Santa Lucía', lat: -33.4403, lon: -70.6440 } })); /* desde la Plaza de Armas: 10 minutos caminando */
    return p;
  };
  const listo = p => p.waitForFunction(() => { const l = [...document.querySelectorAll('.rt-modos b')]; return l.length === 5 && l.every(x => /min|h|—/.test(x.textContent)); }, null, { timeout: 60000 });
  const uno = async () => {
    const p = await nueva({ viewport: { width: 1280, height: 800 } }); await listo(p); await p.waitForTimeout(900);
    const t1 = await p.evaluate(() => ({ modos: [...document.querySelectorAll('.rt-modos b')].map(x => x.textContent), primera: document.querySelector('.rt-op').innerText.replace(/\s+/g, ' '), cuantas: document.querySelectorAll('.rt-op').length }));
    revisar(/Te conviene/.test(t1.primera) && /pasos/.test(t1.primera), 'un viaje corto: lo primero que recomienda es caminar: ' + t1.primera); revisar(t1.cuantas >= 3, 'y compara con las otras formas: ' + t1.modos.join(' · '));
    await p.screenshot({ path: OUT + 'viaje_mejor.png' });
    /* arrastrar el destino */
    const antes = await p.textContent('[data-de=B] span'), m = await p.locator('.rt-marca.B').boundingBox();
    await p.mouse.move(m.x + m.width / 2, m.y + m.height / 2); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(m.x + m.width / 2 + i * 16, m.y + m.height / 2 + i * 14); await p.mouse.up();
    await p.waitForFunction(a => { const x = document.querySelector('[data-de=B] span'); return x && x.textContent !== a; }, antes, { timeout: 15000 }).catch(() => {}); await listo(p);
    revisar(await p.textContent('[data-de=B] span') !== antes, 'arrastras el destino y cambia: ' + antes + ' → ' + await p.textContent('[data-de=B] span'));
    /* tocar el mapa: no se pierde la ruta */
    await p.mouse.click(980, 250); await p.waitForSelector('.rt-globo'); await p.waitForFunction(() => document.querySelector('.rt-globo b').textContent !== '…'); await p.screenshot({ path: OUT + 'viaje_globo.png' });
    await p.click('.rt-globo [data-g=P]'); await p.waitForSelector('[data-de=P0]'); await listo(p); await p.waitForTimeout(700);
    revisar(await p.locator('.rt-marca.P').count() === 1, 'tocas el mapa, «Pasar por aquí», y queda de parada'); await p.click('.rt-op .rt-cab'); await p.waitForSelector('.rt-pasos'); revisar(/parada/i.test(await p.textContent('.rt-pasos')), 'las indicaciones pasan por la parada'); await p.screenshot({ path: OUT + 'viaje_parada.png' });
    await p.click('[data-quitar="0"]'); await listo(p); revisar(await p.locator('.rt-marca.P').count() === 0, 'y se quita');
    await p.mouse.click(1000, 600); await p.waitForSelector('.rt-globo'); await p.click('.rt-globo [data-g=A]'); await p.waitForFunction(() => !/Donde estoy/.test(document.querySelector('[data-de=A] span').textContent)); revisar(true, '«Salir de aquí» cambia la partida'); await listo(p);
    /* cambiar el destino escribiendo */
    await p.click('[data-de=B]'); await p.fill('.rt-buscar input', 'aeropuerto'); await p.waitForSelector('[data-res="0"]'); await p.click('[data-res="0"]'); await p.waitForFunction(() => /erop/i.test((document.querySelector('[data-de=B] span') || {}).textContent || ''), null, { timeout: 20000 }); await listo(p); await p.waitForTimeout(900);
    const t2 = await p.evaluate(() => [...document.querySelectorAll('.rt-op')].map(x => x.innerText.replace(/\s+/g, ' '))); revisar(!/pasos/.test(t2[0]), 'lejos ya no recomienda caminar: ' + t2[0]);
    await p.click('[data-modo=micro]'); await p.waitForSelector('.rt-op'); await p.waitForTimeout(900); revisar(/caminas/.test(await p.textContent('.rt-op')), 'en micro dice cuánto caminas'); await p.screenshot({ path: OUT + 'viaje_micro.png' });
    await p.context().close();
  };
  const dos = async () => {
    const p = await nueva({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await listo(p); await p.waitForTimeout(900); await p.screenshot({ path: OUT + 'viaje_celu.png' });
    revisar(await p.evaluate(() => { const r = document.querySelector('.rt-op').getBoundingClientRect(); return r.right <= innerWidth + 1 && r.height > 30; }), 'celu: se ve entero');
    await p.click('.rt-atras'); await p.waitForSelector('[data-cerca=farmacia]'); await p.click('[data-cerca=farmacia]'); await p.waitForSelector('.rt-num'); await p.waitForTimeout(900);
    revisar(await p.locator('.rt-num').count() >= 3, '«Farmacia»: las que hay cerca, numeradas'); await p.screenshot({ path: OUT + 'viaje_cerca.png' });
    await p.click('[data-h="0"]'); await p.waitForSelector('[data-l=ir]'); await p.click('[data-l=ir]'); await listo(p); revisar(true, 'y de ahí a cómo llegar'); await p.context().close();
  };
  await Promise.all([uno(), dos()].map(x => x.catch(e => revisar(false, 'la prueba se cayó: ' + e.message.split('\n')[0]))));
  revisar(!errores.length, 'sin errores' + (errores.length ? ': ' + errores[0] : '')); await b.close(); console.log(fallas.length ? '\nFALLAS: ' + fallas.length : '\nTODO BIEN'); process.exit(fallas.length ? 1 : 0);
})();
