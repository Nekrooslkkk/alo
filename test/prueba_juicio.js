// ALÓ! · test/prueba_juicio.js — 0.9.13: Aló! dice lo que piensa de cada ruta. El caso de Vicente (31 dic): de El Ulmo 1180 a Metro Vicente Valdés, de noche.
// Rojo si es incoherente, «¿Por qué?», «Compara con…», y el viaje entero con voz en un PC que no tiene GPS.
// Uso: python3 test/estatico.py 8731 &  node test/prueba_juicio.js      (ALO=dirección)
"use strict";
const { chromium } = require('playwright'), os = require('os');
const U = process.env.ALO || 'http://localhost:8731/', OUT = (process.env.SALIDA || os.tmpdir()) + '/', errores = [], fallas = [];
const revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
const CASA = { nom: 'El Ulmo 1180', lat: -33.5171, lon: -70.5928 };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const nueva = async (o, cuando = '2026-12-30T10:00:00-03:00') => {
    const c = await b.newContext(Object.assign({ serviceWorkers: 'block', timezoneId: 'America/Santiago' }, o)), p = await c.newPage(); p.on('pageerror', e => errores.push(e.message));
    /* un miércoles a las 10: la hora corre, pero la prueba da lo mismo cualquier día */
    await p.addInitScript(q => { const D = Date, off = new D(q).getTime() - D.now(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; }, cuando);
    await p.addInitScript(u => { window.ALO_MAPA = u + 'mapa/'; window.oido = []; const t = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.oido.push(this.src.split('/').pop()); return t.call(this); }; }, U);
    await p.goto(U); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha'); await p.waitForSelector('#app .fila', { timeout: 60000 });
    await p.evaluate(() => { Rutas.abrir(); }); await p.waitForFunction(() => window.Juicio && Rutas._.mapa, null, { timeout: 60000 });
    return p;
  };
  /* parte de El Ulmo y llega a donde diga, a la hora que diga */
  const viaje = async (p, destino, hora) => {
    await p.evaluate(async ({ casa, destino, hora }) => { const E = Rutas._, d = (await Rutas._pedir('buscar', { q: destino }))[0]; E.A = casa; E.B = d; E.hora = hora; E.sinEstas = []; E.modo = 'micro'; E.vista = 'rutas'; Rutas.probar(); }, { casa: CASA, destino, hora });
    await p.waitForFunction(() => { const r = Rutas._.res.micro; return r && r.ops && document.querySelector('.rt-op.act'); }, null, { timeout: 60000 }); await p.waitForTimeout(700);
  };
  const tarjetas = p => p.evaluate(() => [...document.querySelectorAll('.rt-op')].map(x => ({ t: x.innerText.replace(/\s+/g, ' '), mal: !!x.querySelector('.rt-camina.mal') })));
  /* 0.9.14.2 · el 1 de enero a las 6:40: el Metro todavía no abre, y los supermercados no abren en todo el día */
  const feriado = async () => {
    const p = await nueva({ viewport: { width: 1280, height: 820 } }, '2027-01-01T06:40:00-03:00'); await viaje(p, 'Metro Tobalaba', null);
    const f = await p.evaluate(() => ({ dice: (document.querySelector('.rt-fer') || {}).textContent, pie: document.querySelector('.rt-pie').textContent, sube: Rutas._.res.micro.ops.map(o => o.tramos.filter(t => t.tipo === 'metro').map(t => t.sube)).flat() }));
    revisar(f.dice === 'Hoy es feriado: Año Nuevo' && /de un feriado \(Red, [a-z]+ de 20\d\d\)/.test(f.pie), 'el 1 de enero lo dice: ' + f.dice); const q = await p.evaluate(() => ({ t: document.querySelector('.rt-op.act').innerText, pie: document.querySelector('.rt-pie').innerText, url: (document.querySelector('.rt-pie a') || {}).href, hasta: Rutas._.info.precios.vale_hasta })); if (q.hasta && q.hasta < '2027-01-01') revisar(/≈ \$\d/.test(q.t) && /valían hasta el 31-12-2026 y pueden haber subido/.test(q.pie) && /^https:\/\/www\.red\.cl\//.test(q.url), 'los pasajes estaban congelados hasta el 31 de diciembre: ahora dice ≈ y por qué'); else revisar(!/≈ \$/.test(q.t), 'los pasajes están al día'); revisar(f.sube.every(t => t >= 27000), 'y nadie te sube al Metro antes de las 7:30 (' + f.sube.length + ' formas con Metro)'); await p.screenshot({ path: OUT + 'feriado.png' });
    await p.evaluate(() => { Rutas._.hora = 300; Rutas.probar(); }); await p.waitForFunction(() => Rutas._.res.micro && /Volver a ahora/.test(document.querySelector('.rt-cuando').textContent)); const m = await p.evaluate(() => document.querySelector('.rt-cuando').textContent); revisar(/mañana/.test(m) && !/feriado/.test(m), 'una hora que ya pasó es de mañana (sábado 2, que no es feriado)');
    await p.fill('.rt-buscar input[type=search]', 'Unimarc'); await p.locator('.rt-fila').filter({ hasText: 'Unimarc' }).first().click({ timeout: 20000 }); await p.waitForSelector('.rt-abre', { timeout: 15000 }); const s = await p.textContent('.rt-abre'); revisar(/irrenunciable \(Año Nuevo\): casi todo el comercio cierra/.test(s), 'un supermercado: ' + s); await p.screenshot({ path: OUT + 'feriado-super.png' });
  };
  const uno = async () => {
    const p = await nueva({ viewport: { width: 1280, height: 820 } });
    /* de noche: solo quedan las raras */
    await viaje(p, 'Metro Vicente Valdes', 80); let l = await tarjetas(p);
    revisar(l[0].mal && /Incoherente/.test(l[0].t), 'a la 1:20 lo dice en rojo, antes de tocar nada: ' + l[0].t.slice(0, 90)); revisar(/Ruta incoherente, pero tú eliges…/.test(l[0].t), 'con las palabras de Vicente');
    revisar(await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.rt-ojo.mal .rt-al')).backgroundImage; return /224, 40, 60/.test(c); }), 'y es rojo de verdad');
    await p.click('.rt-op.act [data-porque]'); await p.waitForSelector('.rt-razon'); const r = (await p.textContent('.rt-razon')).replace(/\s+/g, ' '); revisar(/no tiene mucho sentido/.test(r) && /A pie llegas en 1\d minutos/.test(r), '«¿Por qué?» lo explica con números: ' + r.slice(0, 120));
    await p.waitForTimeout(700); await p.screenshot({ path: OUT + 'juicio_noche.png' }); await p.click('.rt-op.act [data-porque]'); revisar(await p.locator('.rt-razon').count() === 0, 'y se esconde al tocarlo de nuevo'); revisar(await p.locator('.rt-op.act [data-l=partir], .rt-op.act [data-l=ensayo]').count() === 2, 'igual te deja ir por ahí');
    /* de día: la buena dice por qué conviene, y la otra se compara */
    await viaje(p, 'Metro Vicente Valdes', 600); l = await tarjetas(p); revisar(!l[0].mal && !/incoherente/i.test(l[0].t), 'de día la primera no se queja: ' + l[0].t.slice(0, 80));
    await p.click('.rt-op.act [data-porque]'); await p.waitForSelector('.rt-razon.bien'); revisar(/Caminando .*(cuadra|metros)/.test(await p.textContent('.rt-razon')), 'explica por qué conviene, en cuadras y metros: ' + (await p.textContent('.rt-razon li')).slice(0, 120));
    await p.waitForTimeout(700); await p.screenshot({ path: OUT + 'juicio_bien.png' });
    await p.click('.rt-op:nth-of-type(2) .rt-cab'); await p.waitForFunction(() => Rutas._.op === 1); await p.waitForSelector('.rt-op.act [data-comparar]'); const con = (await p.textContent('.rt-op.act [data-comparar]')).trim(); revisar(/^⇄ Compara con la /.test(con), 'la segunda ofrece comparar: ' + con);
    await p.click('.rt-op.act [data-comparar]'); await p.waitForSelector('.rt-cmp'); const c = await p.evaluate(() => ({ filas: [...document.querySelectorAll('.rt-cmp tbody tr')].map(x => x.innerText.replace(/\s+/g, ' ')), gana: document.querySelectorAll('.rt-cmp .gana').length, frase: document.querySelector('.rt-cmp p').textContent }));
    revisar(c.filas.length >= 3, 'una tabla corta: ' + c.filas.join(' | ')); revisar(/^(Con la .*(antes|más|menos)|.*es prácticamente lo mismo)/.test(c.frase), 'y una frase que lo resume: ' + c.frase); await p.evaluate(() => document.querySelector('.rt-cmp').scrollIntoView({ block: 'end' })); await p.waitForTimeout(700); await p.screenshot({ path: OUT + 'juicio_compara.png' });
    /* la del Metro sí tiene diferencias: se marca quién gana en cada cosa */
    await p.evaluate(() => { const i = Rutas._.res.micro.ops.findIndex(o => o.tramos.some(t => t.ruta === 'L4')); document.querySelectorAll('.rt-op')[i].querySelector('.rt-cab').click(); }); await p.waitForFunction(() => /L4/.test(document.querySelector('.rt-op.act').innerText)); await p.click('.rt-op.act [data-comparar]'); await p.waitForSelector('.rt-cmp');
    const m = await p.evaluate(() => ({ gana: [...document.querySelectorAll('.rt-cmp .gana')].map(x => x.textContent), frase: document.querySelector('.rt-cmp p').textContent })); revisar(m.gana.length >= 2 && /^Con la 225 .*(menos|antes)/.test(m.frase), 'contra el Metro marca quién gana (' + m.gana.join(', ') + '): ' + m.frase); await p.evaluate(() => document.querySelector('.rt-cmp').scrollIntoView({ block: 'end' })); await p.waitForTimeout(700); await p.screenshot({ path: OUT + 'juicio_metro.png' });
    await p.click('[data-elegir]'); await p.waitForFunction(() => Rutas._.op === 0, null, { timeout: 8000 }); revisar(await p.locator('.rt-cmp').count() === 0, 'y se elige de un toque');
    /* sacando micros quedan las locas: se compara con la mejor que había */
    await p.evaluate(() => { Rutas._.sinEstas = ['L4', '225', '244', '325', 'E15c', '323', 'E07', 'E08', 'E13', 'E14', 'E03', '103']; Rutas.probar(); }); await p.waitForFunction(() => { const r = Rutas._.res.micro; return r && r.ops; }, null, { timeout: 60000 }); await p.waitForTimeout(700);
    const s = await p.evaluate(() => { const x = document.querySelector('.rt-op.act') || document.querySelector('.rt-panel,.rt-lista'), q = document.querySelector('.rt-op.act [data-comparar]'); return { t: x ? x.innerText.replace(/\s+/g, ' ').slice(0, 160) : '', con: q ? q.textContent.trim() : '' }; });
    revisar(/la 225/.test(s.con), 'sacaste las buenas: te deja comparar con la que había antes (' + s.con + ') · ' + s.t.slice(0, 70)); await p.context().close();
  };
  const dos = async () => { /* el PC de Vicente: sin GPS. Antes «Partir» decía una frase y se quedaba callado */
    const p = await nueva({ viewport: { width: 1280, height: 820 } }); await viaje(p, 'Metro Vicente Valdes', 600);
    const bt = await p.textContent('.rt-op.act .rt-bts .btn-aero'); revisar(/Ver y escuchar/.test(bt), 'en el PC el botón grande es «' + bt.trim() + '»');
    await p.click('.rt-op.act [data-l=ensayo]'); await p.waitForFunction(() => Rutas._.viaje, null, { timeout: 8000 }); await p.waitForTimeout(2500); const m1 = await p.evaluate(() => { const m = document.querySelector('.rt-marca.yo').getBoundingClientRect(); return { oido: window.oido.slice(), en: Rutas._.viaje && Rutas._.viaje.en, visto: Rutas._.visto && Rutas._.visto.lat, ancho: m.width }; });
    revisar(m1.oido.some(x => /camina|salir|sube/.test(x)), 'parte hablando: ' + m1.oido.filter(x => !/^(alo|entra)/.test(x)).slice(0, 4).join(', ')); await p.screenshot({ path: OUT + 'juicio_ensayo.png' });
    await p.waitForTimeout(3000); const v2 = await p.evaluate(() => Rutas._.visto && Rutas._.visto.lat); revisar(v2 && v2 !== m1.visto, 'y el mapa avanza solo por el camino');
    await p.waitForFunction(() => window.oido.some(x => /^llegar/.test(x)), null, { timeout: 90000 }).catch(() => {}); const o = await p.evaluate(() => window.oido.map(x => x.replace('.mp3', ''))); revisar(o.includes('llegar') && o.some(x => /^sube-/.test(x)) && o.includes('baja'), 'dice el viaje entero: ' + o.join(' · '));
    await p.waitForFunction(() => !Rutas._.viaje, null, { timeout: 15000 }).catch(() => {}); revisar(await p.evaluate(() => !Rutas._.viaje && !document.querySelector('.rt-marca.yo')), 'al llegar se termina solo, y no deja un «tú» de mentira en el mapa'); await p.context().close();
  };
  const tres = async () => { const p = await nueva({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, geolocation: { latitude: CASA.lat, longitude: CASA.lon, accuracy: 12 }, permissions: ['geolocation'] }); await viaje(p, 'Metro Vicente Valdes', 80);
    revisar(await p.evaluate(() => { const x = document.querySelector('.rt-ojo.mal').getBoundingClientRect(); return x.right <= innerWidth + 1 && x.left >= 0 && x.height < 90; }), 'celu: el aviso rojo cabe'); revisar(/^▶ Partir$/.test((await p.textContent('.rt-op.act .rt-bts .btn-aero')).trim()), 'en el celu el botón grande sigue siendo «Partir»');
    await p.screenshot({ path: OUT + 'juicio_celu.png' }); await viaje(p, 'Metro Vicente Valdes', 600); await p.click('.rt-op:nth-of-type(2) .rt-cab'); await p.waitForSelector('.rt-op.act [data-comparar]'); await p.click('.rt-op.act [data-comparar]'); await p.waitForSelector('.rt-cmp'); await p.waitForTimeout(400);
    revisar(await p.evaluate(() => { const x = document.querySelector('.rt-cmp').getBoundingClientRect(); return x.right <= innerWidth + 1 && document.querySelector('.rt-cmp').scrollWidth <= x.width + 1; }), 'celu: la comparación cabe entera'); await p.evaluate(() => document.querySelector('.rt-cmp').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); await p.screenshot({ path: OUT + 'juicio_celu2.png' }); await p.context().close(); };
  await Promise.all([uno(), dos(), tres(), feriado()].map(x => x.catch(e => revisar(false, 'la prueba se cayó: ' + e.message.split('\n').slice(0, 3).join(' ')))));
  revisar(!errores.length, 'sin errores' + (errores.length ? ': ' + errores[0] : '')); await b.close(); console.log(fallas.length ? '\nFALLAS: ' + fallas.length : '\nTODO BIEN'); process.exit(fallas.length ? 1 : 0);
})();
