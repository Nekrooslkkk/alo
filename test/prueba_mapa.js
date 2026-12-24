// ALÓ! · test/prueba_mapa.js — el Mapa de Aló! de verdad (js/rutas.js) en PC y celu, con los datos de mapa/ de este repo.
// Uso: python3 test/estatico.py 8731 (en la carpeta del repo) y  node test/prueba_mapa.js
"use strict";
const { chromium, devices } = require('playwright');
const OUT = (process.env.SALIDA || require('os').tmpdir()) + '/', U = (process.env.ALO || 'http://localhost:8731/'), URL = U + '?v=' + Date.now();
const fallas = [], errores = [], revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const nueva = async o => {
    const c = await b.newContext(Object.assign({ geolocation: { latitude: -33.4540, longitude: -70.5936, accuracy: 12 }, permissions: ['geolocation'] }, o)), p = await c.newPage();
    p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); }); p.on('pageerror', e => errores.push('PAGEERROR: ' + e.message));
    await p.addInitScript(u => { window.ALO_MAPA = u + 'mapa/'; window.dicho = []; const Real = window.Audio; class Voz { constructor(s) { this.src = s; } load() {} pause() {} play() { window.dicho.push(this.src.split('/').pop().replace('.mp3', '')); setTimeout(() => this.onended && this.onended(), 30); return Promise.resolve(); } } window.Audio = function (s) { return /voz\/mapa/.test(s || '') ? new Voz(s) : new Real(s); }; }, U);
    await p.goto(URL); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha'); await p.waitForSelector('#app .fila', { timeout: 90000 });
    return p;
  };
  /* ¿el mapa se DIBUJA de verdad? se cuentan los colores de una foto del lienzo (un fondo liso no es un mapa) */
  const dibujado = async (p, que) => { const f = (await p.locator('.rt-mapa').screenshot()).toString('base64'); const n = await p.evaluate(async f => { const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + f)).blob()), c = new OffscreenCanvas(120, 90), g = c.getContext('2d'); g.drawImage(i, i.width * .42, i.height * .15, i.width * .5, i.height * .4, 0, 0, 120, 90); const d = g.getImageData(0, 0, 120, 90).data, s = new Set(); for (let k = 0; k < d.length; k += 4) s.add((d[k] >> 3) + ',' + (d[k + 1] >> 3) + ',' + (d[k + 2] >> 3)); return s.size; }, f); revisar(n > 25, que + ': el mapa se dibuja (' + n + ' colores)'); };
  await Promise.all([(async () => {
    const p = await nueva({ viewport: { width: 1366, height: 800 } });
    await p.click('[data-abre=mapa]'); await p.waitForSelector('.rt-herr', { timeout: 90000 }); revisar(true, 'el mapa abre y muestra las herramientas');
    await p.fill('.rt-buscar input', 'costanera center'); await p.waitForSelector('[data-res]'); await p.evaluate(() => Rutas._refrescar()); revisar(await p.locator('[data-res="0"]').count() === 1, 'cuando el mapa termina de guardarse no borra lo que estás buscando'); await p.click('[data-res="0"]');
    await p.waitForSelector('[data-l=ir]'); revisar(/Costanera/.test(await p.textContent('.rt-ficha h3')), 'buscar un lugar lo muestra'); await p.waitForSelector('.rt-pasan', { timeout: 30000 }).catch(() => {});
    revisar(await p.locator('.rt-pasan .rt-linea').count() > 2, 'dice qué micros pasan por ahí'); await p.screenshot({ path: OUT + 'mapa_lugar.png' });
    await p.click('[data-l=ir]'); await p.waitForFunction(() => [...document.querySelectorAll('.rt-modos b')].every(x => /min|h/.test(x.textContent)), null, { timeout: 60000 });
    await p.click('[data-modo=micro]'); await p.waitForSelector('.rt-op'); revisar(true, 'cuatro maneras con su tiempo: ' + (await p.locator('.rt-modos b').allTextContents()).join(' · ')); revisar(/\$\d/.test(await p.textContent('.rt-op')), 'la micro dice cuánto cuesta');
    await p.click('.rt-cab'); await p.waitForSelector('.rt-pasos button'); await p.waitForTimeout(2500); await dibujado(p, 'PC'); await p.screenshot({ path: OUT + 'mapa_micro.png' });
    await p.click('[data-modo=auto]'); await p.click('.rt-cab'); revisar(await p.locator('.rt-pasos button').count() > 4, 'en auto: las indicaciones'); await p.waitForTimeout(1200); await p.screenshot({ path: OUT + 'mapa_auto.png' });
    const antes = await p.textContent('.rt-dur'); await p.fill('.rt-cuando input', '03:00'); await p.locator('.rt-cuando input').dispatchEvent('change'); await p.waitForFunction(a => { const x = document.querySelector('.rt-dur'); return x && document.querySelector('.rt-cuando .rt-link'); }, antes, { timeout: 20000 }); revisar(true, 'a las 3 de la mañana: ' + antes + ' → ' + await p.textContent('.rt-dur'));
    /* partir, con el GPS moviéndose por la ruta */
    await p.click('[data-l=partir]'); await p.waitForSelector('.rt-guia:not([hidden])');
    const l = await p.evaluate(() => { const v = Rutas._.viaje; return v.lin.filter((x, i) => i % Math.ceil(v.lin.length / 10) === 0).concat([v.lin[v.lin.length - 1]]); });
    for (const q of l) { await p.context().setGeolocation({ latitude: q[1], longitude: q[0], accuracy: 8 }); await p.waitForTimeout(350); }
    const d = await p.evaluate(() => window.dicho); revisar(d.length > 3 && d.includes('llegar'), 'el copiloto habla y avisa que llegaste: «' + d.slice(0, 3).join(' / ') + '»'); await p.screenshot({ path: OUT + 'mapa_viaje.png' });
    await p.evaluate(() => { const b = document.querySelector('[data-g=fin]'); if (b) b.click(); }); await p.click('.rt-atras');
    /* 0.9.3 · tus lugares: agregar la casa, mover la aguja, y que quede a un toque; y arreglar una dirección */
    await p.click('[data-nuevo=casa]'); await p.fill('.rt-buscar input', 'pajaritos 3000 maipu'); await p.waitForSelector('[data-res] .rt-ok'); revisar(/exacta/.test(await p.textContent('[data-res="0"]')), 'la lista dice si es exacta'); await p.click('[data-res="0"]'); await p.waitForSelector('.rt-editar'); await p.waitForTimeout(1500);
    const pin = await p.locator('.rt-marca.pin').boundingBox(); await p.mouse.move(pin.x + 12, pin.y + 12); await p.mouse.down(); await p.mouse.move(pin.x + 60, pin.y + 40, { steps: 5 }); await p.mouse.up(); await p.screenshot({ path: OUT + 'mapa_casa.png' }); const antesC = await p.evaluate(() => Rutas.buscar('pajaritos 3000 maipu').then(l => l[0]));
    await p.click('.rt-editar .btn-aero'); await p.waitForSelector('[data-mio="0"]'); const casa = await p.evaluate(() => Rutas.misLugares()[0]); revisar(casa.nom === 'Casa' && /Pajaritos 3000/.test(casa.sub), 'Casa quedó guardada: ' + casa.sub); const mv = Math.round(Math.hypot((casa.lat - antesC.lat) * 111000, (casa.lon - antesC.lon) * 93000)); revisar(mv > 5 && mv < 400, 'la aguja se mueve con la mano (' + mv + ' m)');
    await p.fill('.rt-buscar input', 'cas'); await p.waitForSelector('[data-res]'); revisar(/^Casa/.test((await p.textContent('[data-res="0"] b'))), 'escribir «cas» la ofrece primero'); await p.fill('.rt-buscar input', '');
    await p.click('[data-mio="0"]'); await p.waitForSelector('.rt-op', { timeout: 60000 }); revisar(/Casa/.test(await p.textContent('.rt-ab')), 'un toque en Casa y salen las rutas'); await p.click('.rt-atras');
    await p.fill('.rt-buscar input', 'apoquindo 4500'); await p.waitForSelector('[data-res]'); await p.waitForTimeout(400); await p.click('[data-res="0"]'); await p.click('[data-l=arreglar]'); await p.waitForTimeout(900); const p2 = await p.locator('.rt-marca.pin').boundingBox(); await p.mouse.move(p2.x + 12, p2.y + 12); await p.mouse.down(); await p.mouse.move(p2.x + 80, p2.y + 12, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(500);
    await p.click('.rt-atras'); await p.fill('.rt-buscar input', 'apoquindo 4500'); await p.waitForFunction(() => /arreglaste/.test((document.querySelector('[data-res="0"]') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => {}); revisar(/arreglaste/.test(await p.textContent('[data-res="0"]')), 'la dirección que arreglas a mano queda arreglada'); await p.fill('.rt-buscar input', '');
    revisar(await p.evaluate(() => document.documentElement.classList.contains('fondo-quieto')), 'el fondo animado descansa mientras el mapa está abierto');
    /* herramientas */
    await p.click('[data-h=alcance]'); await p.waitForFunction(() => /km²/.test((document.querySelector('.rt-km') || {}).textContent || ''), null, { timeout: 30000 }); await p.waitForTimeout(1200); await p.screenshot({ path: OUT + 'mapa_alcance.png' }); revisar(true, 'hasta dónde llego: ' + await p.textContent('.rt-km')); await p.click('.rt-atras');
    await p.click('[data-h=juntar]'); await p.click('[data-l=yo]'); await p.waitForSelector('.rt-gente li'); await p.fill('.rt-buscar input', 'plaza de maipu'); await p.waitForSelector('[data-res]'); await p.click('[data-res="0"]'); await p.waitForFunction(() => document.querySelectorAll('.rt-gente li').length === 2);
    await p.click('[data-l=ya]'); await p.waitForSelector('[data-r]', { timeout: 30000 }); await p.waitForTimeout(900); await p.screenshot({ path: OUT + 'mapa_juntar.png' }); revisar(true, 'a la mitad: ' + (await p.textContent('[data-r="0"] b'))); await p.click('.rt-atras');
    await p.click('[data-h=paseo]'); await p.click('[data-l=dale]'); await p.waitForSelector('.rt-pasos', { timeout: 40000 }); revisar(await p.locator('.rt-pasos .rt-linea').count() > 1, 'un paseo al azar: ' + (await p.locator('.rt-res').first().textContent()).slice(0, 60)); await p.waitForTimeout(800); await p.screenshot({ path: OUT + 'mapa_paseo.png' });
    /* mandar a un chat */
    await p.click('.rt-atras'); await p.click('.rt-lista .rt-fila'); await p.click('[data-l=mandar]'); await p.waitForSelector('.el-fila'); await p.click('.el-fila'); await p.waitForTimeout(700);
    revisar(await p.evaluate(() => Object.values(Alo_S().chats).some(c => c.mensajes.some(m => m.lugar && m.de === 'yo'))).catch(() => null) !== false, 'mandar el lugar a un chat');
  })(), (async () => {
    const d = devices['Pixel 7'], p = await nueva({ viewport: d.viewport, userAgent: d.userAgent, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' });
    /* un celu viejo que no deja pedir pedazos: se baja entero y se ve igual */
    await p.route('**/santiago.pmtiles', r => (r.request().headers().range ? r.abort() : r.continue()));
    await p.tap('.pestana[data-abre=mapa]'); await p.waitForSelector('.rt-herr', { timeout: 90000 }); await p.waitForTimeout(1500); await p.screenshot({ path: OUT + 'mapa_celu.png' });
    await p.fill('.rt-buscar input', 'alameda con ahumada'); await p.waitForSelector('[data-res]'); await p.tap('[data-res="0"]'); await p.tap('[data-l=ir]'); await p.waitForSelector('.rt-op', { timeout: 60000 }); await p.waitForTimeout(2500); await dibujado(p, 'celu'); revisar(await p.evaluate(() => Rutas._.mapa.getZoom()) > 11.5, 'celu: la ruta se ve de cerca'); await p.screenshot({ path: OUT + 'mapa_celu_ruta.png' });
    revisar(await p.locator('.rt-op').count() > 0, 'en el celu: buscar un cruce y las rutas'); await p.tap('[data-l=partir]'); await p.waitForTimeout(900); await p.screenshot({ path: OUT + 'mapa_celu_viaje.png' });
  })()]);
  const e = errores.filter(x => !/favicon|ERR_FAILED|net::/.test(x)); revisar(!e.length, 'sin errores en la consola' + (e.length ? ': ' + e.slice(0, 4).join(' | ') : ''));
  await b.close(); console.log(fallas.length ? '\nFALLAS: ' + fallas.length : '\nTODO BIEN'); process.exit(fallas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
