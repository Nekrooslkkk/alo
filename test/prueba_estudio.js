// ALÓ! · test/prueba_estudio.js — el Estudio del Reproductor (voz, tono, velocidad, bucle, medir, letra, grabarse) y «Tu año en Aló!».
// Uso: python3 test/estatico.py 8731 (en la carpeta del repo) y  node test/prueba_estudio.js
"use strict";
const { chromium, devices } = require('playwright');
const OUT = (process.env.SALIDA || require('os').tmpdir()) + '/', URL = (process.env.ALO || 'http://localhost:8731/') + '?v=' + Date.now();
const fallas = [], errores = [], revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
/* un WAV estéreo hecho aquí: f(t) → [izquierda, derecha] */
function wav(seg, f, fs = 44100) { const n = seg * fs, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(fs, 24); b.writeUInt32LE(fs * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++) { const [l, r] = f(i / fs); b.writeInt16LE(Math.round(l * 30000), 44 + i * 4); b.writeInt16LE(Math.round(r * 30000), 46 + i * 4); } return b; }
const S = (h, t) => Math.sin(2 * Math.PI * h * t);
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const nueva = async o => { const c = await b.newContext(o), p = await c.newPage(); p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); }); p.on('pageerror', e => errores.push('PAGEERROR: ' + e.message)); await p.goto(URL); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha'); await p.waitForSelector('#app .fila', { timeout: 90000 }); return p; };
  /* un año inventado para la prueba: 700 canciones repartidas en 10 meses */
  const anio = p => p.evaluate(async () => {
    await Reproductor.datos(); const E = Reproductor._E, N = [['Tren al sur de mentira', 'Banda Uno'], ['La micro no pasa', 'Banda Uno'], ['Sopaipilla con pebre', 'Los Dos'], ['Domingo en la feria', 'Tres Cuartos'], ['Último Metro', 'Cuatro Esquinas'], ['Cordillera', 'Cinco Sentidos']];
    N.forEach(([titulo, artista], i) => E.canciones.push({ id: 'z' + i, titulo, artista, album: '', dur: 200, muestra: i % 3, tipo: 'audio/wav', color: 'f1', reproducciones: 1 }));
    let s = 5; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, h = Date.now(), a = new Date(new Date().getFullYear(), 0, 1).getTime();
    for (let i = 0; i < 700; i++) { const t = new Date(a + az() * (h - a)); t.setHours([22, 23, 0, 1, 18, 21, 22, 9][Math.floor(az() * 8)]); if (t < h) E.reproducciones.push({ id: 'z' + Math.floor(az() * az() * 6), t: +t, seg: 60 + Math.floor(az() * 180) }); }
    for (let i = 0; i < 12; i++) E.reproducciones.push({ id: 'z0', t: h - i * 864e5 - 36e5, seg: 180 });
    E.reproducciones.sort((x, y) => x.t - y.t);
  });
  await Promise.all([(async () => {
    const p = await nueva({ viewport: { width: 1366, height: 860 }, permissions: ['microphone'] });
    /* 1 · medir: un compás de 100 BPM con acordes de La menor */
    const m = await p.evaluate(() => { const fs = 11025, n = fs * 40, x = new Float32Array(n), ac = [[220, 261.63, 329.63], [174.61, 220, 261.63], [146.83, 174.61, 220], [164.81, 196, 246.94]]; for (let i = 0; i < n; i++) { const t = i / fs, g = t % .6, a = ac[Math.floor(t / 2.4) % 4]; x[i] = a.reduce((s, f) => s + Math.sin(2 * Math.PI * f * t) * .12, 0) + Math.exp(-g * 38) * Math.sin(2 * Math.PI * 95 * g) * .8 + (g < .012 ? (Math.random() - .5) * .5 : 0); } const t0 = performance.now(), r = Estudio._.medir(x, fs); return Object.assign(r, { txt: Estudio._.nombreNota(r), ms: Math.round(performance.now() - t0) }); });
    revisar(Math.abs(m.bpm - 100) <= 1, 'mide el pulso: ' + m.bpm + ' BPM (eran 100) · ' + m.ms + ' ms'); revisar(m.txt === 'La menor (Am)', 'mide la tonalidad: ' + m.txt);
    /* 2 · «voz» de 1000 Hz al centro e «instrumento» de 600 Hz solo a un lado */
    await p.click('[data-abre=musica]'); await p.waitForSelector('#repArchivos', { state: 'attached' });
    await p.setInputFiles('#repArchivos', [{ name: 'Yo - Prueba.wav', mimeType: 'audio/wav', buffer: wav(16, t => [S(1000, t) * .4 + S(600, t) * .35, S(1000, t) * .4]) }]);
    const id = await p.waitForFunction(() => { const c = Reproductor._E.canciones.find(x => x.titulo === 'Prueba'); return c && c.id; }).then(h => h.jsonValue());
    await p.evaluate(i => Reproductor._probar.reproducir(i), id); await p.click('[data-rv=estudio]'); await p.waitForSelector('.es-mesa');
    const oir = async () => { await p.waitForTimeout(500); return p.evaluate(async () => { const n = Estudio._.nodos(), c = n.sale.context, a = c.createAnalyser(); a.fftSize = 8192; a.smoothingTimeConstant = 0; n.sale.connect(a); await new Promise(o => setTimeout(o, 350)); const d = new Float32Array(a.frequencyBinCount); a.getFloatFrequencyData(d); n.sale.disconnect(a); const en = f => { const k = Math.round(f * a.fftSize / c.sampleRate); return Math.max(...d.slice(k - 6, k + 7)); }; return { v: en(1000), i: en(600), v12: en(2000), i12: en(1200) }; }); };
    const perilla = async (k, v) => { const r = p.locator(`.es-ruedita[data-k=${k}]`); await r.focus(); for (let i = 0; i < Math.abs(v); i++) await p.keyboard.press(v > 0 ? 'ArrowUp' : 'ArrowDown'); };
    await perilla('voz', 1); const a0 = await oir(); await perilla('voz', 19); const a1 = await oir();
    revisar(a0.v - a1.v > 25 && a0.i - a1.i < 12, `quitar la voz: el centro baja ${Math.round(a0.v - a1.v)} dB y el instrumento ${Math.round(a0.i - a1.i)} dB`);
    await perilla('voz', -20); await perilla('tono', 12); const a2 = await oir(); revisar(a2.i12 - a2.i > 14, `subir una octava: 600 Hz pasa a 1200 Hz (${Math.round(a2.i12 - a2.i)} dB más fuerte)`); await perilla('tono', -12);
    await perilla('vel', -6); revisar(await p.evaluate(() => Reproductor._probar.medio().playbackRate) === .7, 'velocidad al 70 % sin cambiar el tono: ' + await p.evaluate(() => Reproductor._probar.medio().preservesPitch));
    await p.click('[data-es=a]'); await p.waitForTimeout(700); await p.click('[data-es=b]'); const q = await p.evaluate(() => Estudio._.bucle); await p.waitForTimeout(1500); const t = await p.evaluate(() => Reproductor._probar.medio().currentTime); revisar(t >= q.a - .1 && t <= q.b + .15, `el pedazo A–B se repite (${q.a.toFixed(1)}–${q.b.toFixed(1)} s, va en ${t.toFixed(1)})`);
    await p.selectOption('.es-cab select', 'Rock'); revisar(await p.evaluate(() => Estudio._.nodos().eq[0].gain !== undefined && Estudio._.A.eq[0] === 4), 'ecualizador con ajustes listos');
    await p.click('[data-es=medir]'); await p.waitForFunction(() => /\d/.test(document.querySelector('.es-datos b').textContent), null, { timeout: 20000 }); await p.screenshot({ path: OUT + 'estudio.png' });
    await p.click('[data-es=grabar]'); await p.waitForSelector('.es-graba.en'); await p.waitForTimeout(1900); await p.screenshot({ path: OUT + 'estudio_graba.png' }); await p.click('[data-es=grabar]'); await p.waitForSelector('.es-graba audio', { timeout: 8000 });
    const peso = await p.evaluate(() => Estudio._.G.blob.size); revisar(peso > 8000, 'grabarse encima: queda un audio de ' + Math.round(peso / 1024) + ' KB'); await p.click('[data-es=a-biblioteca]'); await p.waitForFunction(() => Reproductor._E.canciones.some(c => /cantada por mí/.test(c.archivo || '')), null, { timeout: 10000 }).then(() => revisar(true, 'y se guarda en tu música'), () => revisar(false, 'guardar la grabación'));
    await p.click('[data-es=normal]'); revisar(await p.evaluate(() => Estudio._.nodos().derecho), 'todo normal: el sonido vuelve a ir derecho (no gasta)');
    /* 3 · letra */
    await p.click('[data-rv=letra]'); await p.fill('.es-letra textarea', '[00:00.00]Primera frase\n[00:01.50]Segunda frase\n[00:14.00]La última'); await p.click('[data-es=guardar-letra]');
    await p.evaluate(() => { const m = Reproductor._probar.medio(); m.currentTime = 2; m.play(); }); await p.waitForFunction(() => { const v = document.querySelector('.es-versos .va'); return v && /Segunda/.test(v.textContent); }, null, { timeout: 5000 }).then(() => revisar(true, 'la letra avanza con la canción'), () => revisar(false, 'la letra avanza')); await p.screenshot({ path: OUT + 'letra.png' });
    await p.click('[data-es=marcar]'); await p.waitForTimeout(400); await p.click('[data-es=toca]'); await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(500); await p.click('[data-es=toca]'); const l = await p.evaluate(i => Reproductor._E.canciones.find(c => c.id === i).letra.map(x => x.t), id); revisar(l.length === 3 && l[0] < l[1] && l[1] < l[2], 'sincronizar tocando al ritmo: ' + l.join(' < '));
  })(), (async () => {
    const p = await nueva({ viewport: { width: 1366, height: 860 } }); await anio(p); await p.click('[data-abre=musica]'); await p.click('[data-anual]'); await p.waitForSelector('.an .l-portada'); await p.waitForTimeout(1300); await p.screenshot({ path: OUT + 'anual_pc.png' });
    const ids = await p.evaluate(() => Anual._().laminas.map(l => l.id)); revisar(ids.length >= 8, 'Tu año en Aló!: ' + ids.join(' → '));
    await p.click('[data-dale]'); await p.waitForTimeout(2400); revisar(/^\d\.\d{3}$/.test(await p.textContent('.an-cromo')), 'cuenta los minutos: ' + await p.textContent('.an-cromo'));
    await p.evaluate(() => { const a = Anual._(); a.ir(a.laminas.length - 1); }); await p.waitForTimeout(1500); await p.screenshot({ path: OUT + 'anual_final.png' });
    const col = await p.evaluate(() => { const d = document.querySelector('.an-afiche').getContext('2d').getImageData(0, 0, 1080, 1920).data, s = new Set(); for (let i = 0; i < d.length; i += 4003) s.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return s.size; }); revisar(col > 60, 'el afiche se dibuja (' + col + ' colores)');
    await p.click('[data-f=lista]'); revisar(await p.evaluate(() => Reproductor._E.playlists.some(x => /Lo mejor/.test(x.nombre) && x.ids.length === 5)), 'se vuelve playlist'); await p.click('[data-f=mandar]'); await p.waitForSelector('.el-fila'); await p.click('.el-fila'); revisar(true, 'se manda a un chat');
    await p.evaluate(() => Anual.abrir('semana')); await p.waitForSelector('.an .l-portada'); revisar(await p.locator('.an-per').count() === 0 && /^20\d\d$/.test((await p.textContent('.an-cromo')).trim()), 'por ahora, solo el resumen del año'); await p.keyboard.press('Escape'); revisar(!(await p.locator('.an').count()), 'Esc lo cierra');
  })(), (async () => {
    const d = devices['Pixel 7'], p = await nueva({ viewport: d.viewport, userAgent: d.userAgent, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true }); await anio(p); await p.evaluate(() => Anual.abrir());
    await p.waitForSelector('.an .l-portada'); const n = await p.evaluate(() => Anual._().laminas.length);
    for (let k = 0; k < n; k++) { await p.evaluate(i => Anual._().ir(i), k); await p.waitForTimeout(2300); await p.screenshot({ path: OUT + 'anual_' + k + '.png' }); const f = await p.evaluate(() => { const l = document.querySelector('.an-lamina'); return l.scrollHeight - l.clientHeight; }); if (f > 4) revisar(false, 'la lámina ' + k + ' no cabe en el celu (' + f + ' px)'); }
    revisar(true, 'todas las láminas en el celu'); await p.evaluate(() => Anual.cerrar()); await p.tap('.pestana[data-abre=musica]'); await p.tap('[data-rv=estudio]'); await p.waitForSelector('.es-mesa'); await p.waitForTimeout(500); await p.screenshot({ path: OUT + 'estudio_celu.png' });
  })()]);
  const e = errores.filter(x => !/favicon|net::/.test(x)); revisar(!e.length, 'sin errores en la consola' + (e.length ? ': ' + e.slice(0, 4).join(' | ') : ''));
  await b.close(); console.log(fallas.length ? '\nFALLAS: ' + fallas.length : '\nTODO BIEN'); process.exit(fallas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
