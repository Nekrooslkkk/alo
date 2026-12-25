// Prueba del Reproductor de Aló! con archivos de verdad (test/musica, hechos con ffmpeg: sin derechos de nadie).
// Uso: python3 -m http.server 8731 (en la carpeta del repo) y  node test/prueba_reproductor.js
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = (process.env.SALIDA || require('os').tmpdir()) + '/', URL = (process.env.ALO || 'http://localhost:8731/') + '?v=' + Date.now();
const fallas = [], M = n => path.join(__dirname, 'musica', n);
const revisar = (ok, que) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + que); if (!ok) fallas.push(que); };
const entrar = async p => { await p.goto(URL); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha'); await p.waitForSelector('#app .fila', { timeout: 9000 }); };
const E = (p, f) => p.evaluate('(() => { const E = Reproductor._E, R = Reproductor._probar; return ' + f + '; })()');
const hasta = (p, f, ms = 8000) => p.waitForFunction('(() => { const E = Reproductor._E, R = Reproductor._probar; return ' + f + '; })()', null, { timeout: ms }).then(() => true, () => false);
/* un MP3 grande (más de 256 KB) con la etiqueta vieja ID3v1 al final, como muchas descargas */
function mp3Viejo() {
  const b = fs.readFileSync(M('uno.mp3')), t = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | b[9] & 127), solo = b.subarray(t);
  const tag = Buffer.alloc(128); tag.write('TAG', 0); tag.write('Solo ID3v1', 3, 'latin1'); tag.write('Etiqueta Vieja', 33, 'latin1');
  return Buffer.concat(Array(Math.ceil(300000 / solo.length)).fill(solo).concat(tag));
}
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errores = [];
  const hook = p => { p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); }); p.on('pageerror', e => errores.push('PAGEERROR: ' + e.message)); };
  const pc = async () => { const c = await b.newContext({ viewport: { width: 1366, height: 800 } }), p = await c.newPage(); hook(p); p.on('dialog', d => d.accept()); await entrar(p); await p.evaluate(() => Reproductor.abrir()); await p.waitForSelector('#repLista .rep-fila'); return p; };

  await Promise.all([
    /* 1: agregar, etiquetas, carátulas, repetidas */
    (async () => {
      const p = await pc();
      revisar(await E(p, 'E.canciones.every(c => c.muestra == null || c.reproducciones === 0)'), 'las muestras no traen reproducciones inventadas');
      await p.setInputFiles('#repArchivos', [M('uno.mp3'), M('descarga_rara.m4a'), M('x.flac'), M('Video Uno - Clip.webm')].map(f => f));
      revisar(await hasta(p, 'E.canciones.length === 7', 20000), 'agrega MP3, M4A, FLAC y WebM');
      const c = await E(p, 'E.canciones.slice(3).map(c => [c.titulo, c.artista, c.album, c.dur, c.tipo.split("/")[0]].join("|"))');
      revisar(/^Canción Uno\|Banda de Prueba\|Disco A\|4\|audio/.test(c[0]), 'MP3: título, artista, álbum y duración · ' + c[0]);
      revisar(/^Tema M4A\|Señor Ñandú\|Disco B\|36\|/.test(c[1]), 'M4A: lee las etiquetas (antes salía «descarga rara») · ' + c[1]);
      revisar(/^Tema FLAC\|Los Sin Pérdida\|/.test(c[2]), 'FLAC: lee las etiquetas · ' + c[2]);
      revisar(/^Clip\|Video Uno\|.*\|5\|video/.test(c[3]), 'video: por el nombre, y se reconoce como video · ' + c[3]);
      await p.setInputFiles('#repArchivos', [{ name: 'viejo.mp3', mimeType: 'audio/mpeg', buffer: mp3Viejo() }]);
      await hasta(p, 'E.canciones.length === 8', 15000);
      revisar(await E(p, 'E.canciones[7].titulo === "Solo ID3v1" && E.canciones[7].artista === "Etiqueta Vieja"'), 'MP3 grande con etiqueta vieja (ID3v1 al final): la lee');
      await p.setInputFiles('#repArchivos', [M('uno.mp3')]); await p.waitForTimeout(500);
      revisar(await E(p, 'E.canciones.length === 8'), 'agregar dos veces el mismo archivo no lo repite');
      for (const n of [3, 4, 5]) {
        await p.click(`[data-tocar="${await E(p, `E.canciones[${n}].id`)}"].rep-fila-main`);
        revisar(await p.waitForSelector('.rep-caratula.con-foto', { timeout: 4000 }).then(() => true, () => false), 'carátula de verdad en ' + ['MP3', 'M4A', 'FLAC'][n - 3]);
        if (n === 4) { await p.waitForTimeout(1500); await p.screenshot({ path: OUT + 'rep1-pc.png' }); }
        await p.evaluate(() => { document.querySelector('#repCaratula').classList.remove('con-foto'); });
      }
      /* soltar un archivo encima */
      const datos = fs.readFileSync(M('uno.mp3')).toString('base64');
      await p.evaluate(d => { const dt = new DataTransfer(), u = Uint8Array.from(atob(d), x => x.charCodeAt(0)); dt.items.add(new File([u], 'soltada.mp3', { type: 'audio/mpeg' })); const s = document.querySelector('.rep-shell'); s.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); }, datos);
      revisar(await hasta(p, 'E.canciones.length === 9'), 'soltar un archivo encima de la ventana lo agrega');
      await p.waitForTimeout(500); /* lo que se demora el disco en guardarla: nadie alcanza a cerrar antes */ await p.reload(); await p.waitForTimeout(600);
      if (await p.isVisible('#lgClave')) { await p.fill('#lgClave', 'clave123'); await p.click('.flecha'); }
      await p.waitForSelector('#app .fila'); await p.evaluate(() => Reproductor.abrir()); await p.waitForSelector('#repLista .rep-fila');
      revisar(await E(p, 'E.canciones.length === 9'), 'al reabrir Aló! la biblioteca sigue ahí');
    })(),
    /* 2: audio → video → audio, borrar la que suena, tocar rápido dos canciones */
    (async () => {
      const p = await pc();
      await p.setInputFiles('#repArchivos', [M('Video Uno - Clip.webm'), M('uno.mp3')]); await hasta(p, 'E.canciones.length === 5', 15000);
      await p.click('[data-tocar="m-demo-1"].rep-fila-main'); await hasta(p, 'E.sonando');
      const [vid, uno] = await E(p, '[E.canciones[3].id, E.canciones[4].id]');
      await p.click(`[data-tocar="${vid}"].rep-fila-main`);
      await hasta(p, 'R.medio() && R.medio().tagName === "VIDEO" && R.medio().currentTime > .3');
      revisar(await p.isVisible('#repVideo') && (await p.textContent('.rep-titulo')) === 'Clip', 'de una canción a un video: se ve el video y cambia el título (antes quedaba el de la canción)');
      await p.screenshot({ path: OUT + 'rep2-video.png' });
      await p.evaluate(() => document.querySelector('[data-rv="todas"]').click()); await p.waitForTimeout(300);
      revisar(await E(p, '!R.medio().paused'), 'repintar la ventana no corta el video');
      await p.evaluate(([a, z]) => { const t = id => document.querySelector(`.rep-fila-main[data-tocar="${id}"]`).click(); t(a); t(z); t(a); t(z); }, [vid, uno]);
      await hasta(p, 'E.sonando');
      revisar(await E(p, 'R.medio().tagName === "AUDIO"') && (await p.textContent('.rep-titulo')) === 'Canción Uno' && await p.evaluate(() => document.querySelector('#repVideo').paused), 'tocar rápido varias: suena solo la última y el título calza');
      await p.click(`[data-del="${uno}"]`); await p.waitForTimeout(300);
      revisar(await E(p, 'R.medio() === null && !E.sonando'), 'borrar la que suena la suelta (antes «play» tocaba la borrada)');
    })(),
    /* 3: música de fondo, cuenta de verdad, cola */
    (async () => {
      const p = await pc();
      await p.setInputFiles('#repArchivos', [M('descarga_rara.m4a')]); await hasta(p, 'E.canciones.length === 4', 15000);
      const id = await E(p, 'E.canciones[3].id');
      await p.click(`[data-tocar="${id}"].rep-fila-main`); await hasta(p, 'E.sonando');
      await p.click('[data-id="reproductor"] .cb.cerrar'); await p.waitForTimeout(500);
      revisar(await E(p, '!R.medio().paused') && await p.isVisible('#miniRep') && (await p.textContent('#miniRep b')) === 'Tema M4A', 'cerrar la ventana no corta la música: queda el reproductor chico');
      await p.screenshot({ path: OUT + 'rep3-mini.png' });
      await p.click('[data-chat="d-juanito-wa"]'); await p.waitForTimeout(300);
      revisar(await E(p, '!R.medio().paused'), 'abrir un chat no corta la música');
      await p.evaluate(() => Reproductor.callar(true)); await p.waitForTimeout(150);
      const callada = await E(p, 'R.medio().paused'); await p.evaluate(() => Reproductor.callar(false)); await p.waitForTimeout(250);
      revisar(callada && await E(p, '!R.medio().paused'), 'en una llamada se calla y después sigue');
      await p.evaluate(() => { Reproductor._probar.medio().playbackRate = 1; });
      revisar(await hasta(p, 'E.reproducciones.some(r => r.id === "' + id + '" && r.completa)', 45000), 'al terminar queda anotada como oída completa');
      const r = await E(p, 'E.reproducciones.find(r => r.id === "' + id + '")');
      revisar(r && r.seg >= 33 && r.seg <= 38, 'anota los segundos de verdad (antes siempre 30) · ' + (r && r.seg));
      await p.click('#miniRep [data-mr="cerrar"]'); await p.waitForTimeout(200);
      revisar(!(await p.$('#miniRep')) && await E(p, '!R.medio() || R.medio().paused'), 'la × del reproductor chico para la música');
      /* cola: pones una de la playlist, miras otra vista, y «siguiente» sigue en la playlist */
      await p.evaluate(() => Reproductor.abrir()); await p.waitForSelector('[data-rv="pl:pl-favoritas"]');
      await p.click('[data-rv="pl:pl-favoritas"]'); await p.click('[data-tocar="m-demo-1"].rep-fila-main'); await hasta(p, 'E.sonando');
      await p.click('[data-rv="todas"]'); await p.click('#repSig'); await p.waitForTimeout(300);
      revisar(await E(p, 'E.actualId === "m-demo-3"'), '«siguiente» sigue la playlist aunque estés mirando otra lista');
    })(),
    /* 4: sin espacio y celular */
    (async () => {
      const p = await pc();
      await p.evaluate(() => { const o = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, k) { const r = o.call(this, v, k); if (v instanceof File) this.transaction.abort(); return r; }; });
      await p.setInputFiles('#repArchivos', [M('x.flac')]);
      const avisa = await p.waitForFunction(() => /no le queda espacio/.test(document.body.textContent), null, { timeout: 6000 }).then(() => true, () => false);
      revisar(avisa && await E(p, 'E.canciones.length === 3'), 'sin espacio en el disco: avisa y no se queda pegado');
      const c = await b.newContext({ ...devices['Pixel 7'] }), m = await c.newPage(); hook(m);
      await entrar(m); await m.evaluate(() => Reproductor.abrir()); await m.waitForSelector('#repLista .rep-fila'); await m.waitForTimeout(400);
      const hoyo = await m.evaluate(() => document.querySelector('.rep-hero').getBoundingClientRect().top - document.querySelector('.rep-nav').getBoundingClientRect().bottom + (document.querySelector('.rep-nav').getBoundingClientRect().height - document.querySelector('.rep-nav .a-item').getBoundingClientRect().height));
      revisar(hoyo < 24, 'celular: sin hoyo entre las pestañas y la carátula (' + Math.round(hoyo) + ' px)');
      await m.click('#repPlay'); await m.waitForTimeout(700);
      await m.screenshot({ path: OUT + 'rep4-celu.png' });
      await m.click('[data-id="reproductor"] .cb.cerrar'); await m.waitForTimeout(500);
      revisar(await m.isVisible('#miniRep'), 'celular: el reproductor chico queda sobre las pestañas');
      await m.screenshot({ path: OUT + 'rep5-celu-mini.png' });
    })()
  ]);
  revisar(!errores.length, 'sin errores de consola' + (errores.length ? ':\n  ' + errores.join('\n  ') : ''));
  await b.close();
  console.log(fallas.length ? `\n${fallas.length} falla(s).` : '\nTodo verde.');
  process.exit(fallas.length ? 1 : 0);
})();
