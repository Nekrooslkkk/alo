// ALÓ! · test/prueba_pasa.js — 0.9.12.3: «pasó una micro adelante mío y no se vio». La app de verdad en un celu Android, la persona parada en un paradero, y micros que
// andan de verdad por su recorrido: red.cl (de mentira) contesta como el real, con el GPS cada 30 segundos y 15 de atraso.
// Uso: python3 test/estatico.py 8731 &  node test/prueba_pasa.js
"use strict";
const { chromium, devices } = require('playwright'), os = require('os');
const U = process.env.ALO || 'http://localhost:8731/', OUT = (process.env.SALIDA || os.tmpdir()) + '/', errores = [], fallas = [];
const revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
const hasta = (p, f, a, ms = 15000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const YO = { latitude: -33.4445, longitude: -70.6535 }; /* Alameda, frente a La Moneda */
  const nueva = async (celu, guardado) => {
    const c = await b.newContext(Object.assign({ geolocation: Object.assign({ accuracy: 10 }, YO), permissions: ['geolocation'], serviceWorkers: 'block' }, devices['Pixel 7'])), p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errores.push(e.message));
    await p.addInitScript(([u, celu]) => {
      window.ALO_MAPA = u + 'mapa/'; window.afuera = []; window.preguntas = []; window.micros = []; window.hipo = false; const A = window.AloAndroid = { abrirFuera: x => window.afuera.push(x) }; if (celu === 'viejo') return;
      /* red.cl: cada micro anda por su línea, su GPS sale cada 30 s y llega 15 s después; a cada paradero le nombra las que VIENEN, y a la que ya pasó no la nombra más */
      A.micros = async (id, cods) => {
        const o = {}; for (const cod of cods.split(',')) { window.preguntas.push([Date.now(), cod]); const s = []; for (const m of window.micros) {
          const x = await Rutas._pedir('enVivo', { paraderos: { [cod]: { nombre: cod, servicios: [{ n: m.n, hacia: m.hacia, micros: [{ m: 0, min: 1, max: 2, pat: 'X' }] }] } } }), a = x.l[0]; if (!a || a.k !== m.k && a.hacia !== m.hacia) continue;
          const t = (Date.now() - m.t0) / 1000, dato = Math.floor((t - 15 + m.fase) / 30) * 30 - m.fase, d = Math.round(a.s - (m.s0 + m.v * dato)); if (d > 0 && !window.hipo) s.push({ n: m.n, hacia: m.hacia, micros: [{ m: d, min: Math.floor(d / 400), max: Math.floor(d / 300) + 1, pat: m.pat }] }); } o[cod] = { nombre: 'PARADA ' + cod, hora: '14:02', servicios: s }; }
        if (window.caida) for (const c in o) o[c] = { falla: 'red.cl no contesta', servicios: [] }; setTimeout(() => window.AloMicros && window.AloMicros(id, { paraderos: o }), 250 + Math.random() * 500);
      };
      /* pone a andar una micro que pasará frente a la persona en «en» segundos */
      window.echarAndar = async (n, hacia, pat, v, en) => { const l = await Rutas._pedir('vigilar', { focos: [{ lat: YO.latitude, lon: YO.longitude, radio: 350 }] }); let g = null, k = 0, h = ''; for (const { c } of l) { const x = await Rutas._pedir('enVivo', { paraderos: { [c]: { nombre: c, servicios: [{ n, hacia, micros: [{ m: 0, min: 1, max: 2, pat: 'X' }] }] } } }); if (x.l[0]) { k = x.l[0].k; g = x.g[k]; h = x.l[0].hacia; break; } }
        let md = 1e9, s = 0; for (let i = 0; i < g.g.length - 1; i++) { const X = 93000, Y = 111000, ax = g.g[i][0] * X, ay = g.g[i][1] * Y, dx = g.g[i + 1][0] * X - ax, dy = g.g[i + 1][1] * Y - ay, L = dx * dx + dy * dy || 1e-9, q = Math.max(0, Math.min(1, ((YO.longitude * X - ax) * dx + (YO.latitude * Y - ay) * dy) / L)), d = Math.hypot(ax + q * dx - YO.longitude * X, ay + q * dy - YO.latitude * Y); if (d < md) { md = d; s = g.ac[i] + q * Math.sqrt(L); } } const m = { n, hacia: h, k, pat, v, t0: Date.now(), s0: s - v * en, fase: 12, pasa: Date.now() + en * 1000 }; window.micros.push(m); return { md: Math.round(md), hacia: h, pasa: m.pasa }; };
      const YO = { latitude: -33.4445, longitude: -70.6535 };
    }, [U, celu]);
    await p.goto(U); await p.evaluate(g => { Almacen.escribir('paseoAvisado', Date.now()); Almacen.escribir('paseoVisto', 1); Almacen.escribir('sesion', true); Almacen.escribir('cuenta', { nombre: 'V', usuario: 'v', modo: 'practica', estado: 'en_linea' }); const q = Almacen.leer('prefs', {}) || {}; q.demo = false; Almacen.escribir('prefs', q); Object.entries(g || {}).forEach(([k, v]) => Almacen.escribir(k, v)); }, guardado); await p.reload();
    await p.waitForFunction(() => { const a = document.querySelector('#app'); return a && !a.hidden; }); await p.waitForTimeout(300); await p.evaluate(() => { document.querySelectorAll('#ptDespues').forEach(x => x.click()); Rutas.abrir({}); }); await p.waitForFunction(() => Rutas._.listo, null, { timeout: 60000 }); return { p, c };
  };
  /* se mira la pantalla cada medio segundo, desde antes de que pase hasta después: ¿estaba dibujada, y a cuánto de la persona? */
  const mirar = (p, pat, pasa) => p.evaluate(async ([pat, pasa, YO]) => {
    const o = []; while (Date.now() < pasa + 9000) { const v = Rutas._.vivo.una(pat), t = (Date.now() - pasa) / 1000; if (t > -8) { const r = v && v.e.isConnected ? v.e.getBoundingClientRect() : null, m = document.querySelector('.rt-mapa').getBoundingClientRect(), c = document.querySelector('.rt-cuerpo').getBoundingClientRect(); o.push({ t, hay: !!v, m: v ? Math.hypot((v.p[0] - YO.longitude) * 93000, (v.p[1] - YO.latitude) * 111000) : null, ve: !!r && r.left < m.right && r.right > m.left && r.top > m.top && r.top < (c.height ? c.top : m.bottom), otra: v && v.e.classList.contains('otra') }); } await new Promise(k => setTimeout(k, 500)); } return o; }, [pat, pasa, YO]);
  try {
    /* 1 · la trampa de la versión anterior (tocar la ficha las apagaba para siempre) y el mapa en otra parte de la ciudad */
    const { p, c } = await nueva('nuevo', { 'rutas.sinVivo': true, 'rutas.vista': { c: [-70.57, -33.52], z: 13 } });
    revisar(await hasta(p, YO => { const m = Rutas._.mapa.getCenter(); return Math.hypot((m.lng - YO.longitude) * 93000, (m.lat - YO.latitude) * 111000) < 400 && Rutas._.mapa.getZoom() > 15; }, YO), 'el mapa abre donde estás tú, no donde lo dejaste');
    const m1 = await p.evaluate(() => echarAndar('405', 'Cantagallo', 'PASA-01', 8, 27)); revisar(m1.md < 120, 'una 405 viene por tu calle (pasa a ' + m1.md + ' m)'); const v1 = await mirar(p, 'PASA-01', m1.pasa), en = v1.filter(x => Math.abs(x.t) < 3), cerca = Math.round(Math.min(...en.map(x => x.m == null ? 9999 : x.m)));
    await p.screenshot({ path: OUT + 'pasa-inicio.png' }); revisar(en.length > 5 && en.every(x => x.hay && x.ve), 'cuando pasa frente a ti, SE VE en la pantalla'); revisar(cerca < 170, 'y a ' + cerca + ' m de ti'); revisar(v1.filter(x => x.t > 1).every(x => x.hay), 'después de pasar no desaparece'); revisar(v1.some(x => x.t < -5 && x.hay), 'y se veía venir de antes'); revisar(/● \d+ micro/.test(await p.textContent('.rt-chipvivo')), 'la ficha la cuenta: ' + await p.textContent('.rt-chipvivo'));
    /* 2 · un hipo de red.cl («no viene ninguna») no la borra */
    await p.evaluate(() => { window.hipo = true; }); await p.waitForTimeout(7000); revisar(await p.evaluate(() => !!Rutas._.vivo.una('PASA-01')), 'si red.cl se equivoca unos segundos, la micro sigue ahí'); await p.evaluate(() => { window.hipo = false; });
    /* 2b · se cae la señal: se tantea de a poco, y apenas vuelve, vuelven todas */
    const c0 = await p.evaluate(() => { window.caida = true; return preguntas.length; }); await p.waitForTimeout(14000); const c1 = await p.evaluate(() => preguntas.length), quieto = await p.evaluate(async () => { const n = preguntas.length; await new Promise(k => setTimeout(k, 5000)); return preguntas.length - n; }); revisar(c1 - c0 <= 22 && quieto <= 2, 'sin señal no insiste a lo loco: ' + (c1 - c0) + ' preguntas en 14 s, y después ' + quieto + ' en 5 s');
    await p.evaluate(() => { window.caida = false; window.dispatchEvent(new Event('online')); }); revisar(await hasta(p, () => { const l = Rutas._.vivo.paraderos(); return l.length > 3 && l.every(x => !x.falla); }, null, 9000), 'y cuando vuelve la señal, en unos segundos contestan todos');
    /* 3 · con una ruta puesta para otro lado, la que pasa frente a ti también se ve */
    await p.evaluate(() => Rutas.abrir({ a: { nom: 'Costanera Center', lat: -33.4177, lon: -70.6066 } })); await p.waitForFunction(() => Object.keys(Rutas._.res).length === 4, null, { timeout: 60000 }); const m2 = await p.evaluate(() => echarAndar('210', 'Estacion Central', 'PASA-02', 8, 20)), v2 = await mirar(p, 'PASA-02', m2.pasa), e2 = v2.filter(x => Math.abs(x.t) < 3);
    revisar(e2.length > 5 && e2.every(x => x.hay && x.m < 260), 'pidiendo una ruta, la 210 que pasa por delante también existe (a ' + Math.round(Math.min(...e2.map(x => x.m == null ? 9999 : x.m))) + ' m)'); await p.screenshot({ path: OUT + 'pasa-ruta.png' });
    /* 4 · a red.cl no se le carga la mano */
    const pr = await p.evaluate(() => { const l = preguntas, t = (l[l.length - 1][0] - l[0][0]) / 1000; return { n: l.length, t, xs: l.length / t, cuantos: new Set(l.map(x => x[1])).size }; }); revisar(pr.xs < 1.35, `preguntó ${pr.n} veces en ${Math.round(pr.t)} s (${pr.xs.toFixed(2)} por segundo)`); await c.close();
    /* 5 · un celu con la app vieja, y el PC apagado: se dice qué falta, y con un toque se baja */
    const v = await nueva('viejo'); revisar(await hasta(v.p, () => /app nueva/.test((document.querySelector('.rt-chipvivo') || {}).textContent || '')), 'con la app vieja y sin PC, lo dice: ' + await v.p.textContent('.rt-chipvivo')); await v.p.click('.rt-chipvivo'); revisar(await v.p.evaluate(() => /Alo\.apk$/.test(window.afuera[0] || '')), 'y un toque baja la nueva'); await v.c.close();
  } catch (e) { fallas.push('se cayó'); console.log('FALLA la prueba se cayó: ' + e.message.split('\n').slice(0, 3).join(' ')); }
  if (errores.length) console.log(errores.slice(0, 5)); console.log(fallas.length || errores.length ? 'FALLAS: ' + (fallas.length + errores.length) : 'TODO BIEN'); await b.close(); process.exit(fallas.length || errores.length ? 1 : 0);
})();
