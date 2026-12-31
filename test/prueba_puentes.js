// Prueba de punta a punta de los PUENTES (WhatsApp, Instagram, Messenger, Telegram) con el puente de prueba:
// el Servidor de Aló! enciende el puente (bridgev2 de verdad, la misma base que los de WhatsApp y compañía) y la app
// hace todo como una persona: crea su cuenta, ve "Conecta tus mensajerías", conecta la red de prueba con el asistente,
// le llegan los chats (con reacción, edición, borrado, foto y lo escrito "desde el celu"), responde, reacciona,
// manda una foto, borra un mensaje, y los bots de los puentes no aparecen como chats.
// Si además hay un mautrix-whatsapp en la carpeta de puentes, abre el asistente de WhatsApp y revisa que el QR
// que dibuja la app sea el QR de verdad que entrega WhatsApp.
// Uso:  bash scripts/puente-prueba.sh          (arma test/puente-prueba/bin/puente-prueba)
//       bash scripts/empaquetar.sh servidor ; python3 -m http.server 8731 & ; node test/prueba_puentes.js
// Variables: ALO (app, por defecto http://localhost:8731/), ALO_SERVIDOR (binario), ALO_PUENTES (carpeta con los
// programas de los puentes; por defecto test/puente-prueba/bin), SALIDA (capturas).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const OUT = (process.env.SALIDA || os.tmpdir()) + '/';
const APP = process.env.ALO || 'http://localhost:8731/';
const BIN = process.env.ALO_SERVIDOR || path.join(__dirname, '..', 'servidor', 'AloServidor');
const PUENTES = process.env.ALO_PUENTES || path.join(__dirname, 'puente-prueba', 'bin');
const PUERTO = 8098, SRV = 'http://localhost:' + PUERTO + '/';
const fallas = [];
const revisar = (ok, que) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + que); if (!ok) fallas.push(que); };
const espera = ms => new Promise(r => setTimeout(r, ms));
/* los «…» de un mensaje: aparecen al pasar el mouse. Si justo llega otro mensaje, la lista se acomoda: se pasa el mouse de nuevo */
const opciones = async (p, id) => { for (let i = 0; i < 6; i++) { try { await p.hover(`#pChat .burbuja[data-id="${id}"]`, { timeout: 3000 }); await p.click(`#pChat .burbuja[data-id="${id}"] .b-acc`, { timeout: 1500 }); return; } catch (e) { await p.waitForTimeout(300); } } throw new Error('no se pudieron abrir las opciones de ' + id); };
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'alo-puentes-'));
fs.writeFileSync(path.join(datos, 'config.json'), JSON.stringify({ nombre_servidor: 'alo', puerto: PUERTO, invitacion: 'ALO-PUEN-TE22' }));
let proceso = null;
async function encender() {
  proceso = spawn(BIN, ['-datos', datos, '-sin-actualizar', '-sin-pausa', '-puentes', PUENTES], { stdio: ['ignore', 'pipe', 'pipe'], env: Object.assign({}, process.env, { ALO_PUENTE_PRUEBA: '1', ALO_LLAMADAS_PRUEBA: '1', ALO_LLAMADAS_PUERTO: '29398' }) });
  proceso.stdout.on('data', d => fs.appendFileSync(OUT + 'puentes-servidor.log', d));
  proceso.stderr.on('data', d => fs.appendFileSync(OUT + 'puentes-servidor.log', d));
  for (let i = 0; i < 50; i++) { try { if ((await fetch(SRV + '_matrix/client/versions')).ok) return; } catch (e) { /* todavía no */ } await espera(100); }
  throw new Error('el servidor no encendió');
}
const hasta = async (p, fn, arg, ms = 10000) => { try { await p.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };

/* 0.7: chats ordenados, solicitudes, comunidades, estados, zumbido, editar, notas de voz, stickers, visor y reproductor */
const chatDe = (a, nombre) => a.evaluate(n => { const ch = Object.values(App._S.chats).find(x => (App._S.contactos[x.contacto] || {}).nombre === n); return ch ? ch.id : null; }, nombre);
async function pruebas07(a, chatAna) {
  revisar(await hasta(a, () => ['Carla Archivada', 'Dani Silenciado', 'Eva Desconocida', 'Vecinos'].every(n => Object.values(App._S.contactos).some(c => c.nombre === n)), null, 20000), '0.7: llegan los chats nuevos (archivado, silenciado, solicitud, grupo de comunidad)');
  const g = await a.evaluate(() => window.__globos);
  revisar(g <= 3, '0.7: al conectar la red no hay lluvia de avisos (' + g + ' globitos)');
  const carla = await chatDe(a, 'Carla Archivada'), dani = await chatDe(a, 'Dani Silenciado'), eva = await chatDe(a, 'Eva Desconocida');
  revisar(await hasta(a, id => App._S.chats[id].archivado, carla, 10000), 'archivado en «el celu» = archivado en Aló! (la etiqueta llega del puente y la guarda el servidor)');
  revisar(await hasta(a, id => App._S.chats[id].silenciado, dani, 10000), 'silenciado en «el celu» = silenciado en Aló!');
  revisar(await a.evaluate(id => App._S.chats[id].solicitud, eva), 'la solicitud de Eva queda en Solicitudes');
  revisar(await a.evaluate(() => !Object.values(App._S.chats).some(ch => /Status Broadcast/.test((App._S.contactos[ch.contacto] || {}).nombre || ''))), 'la sala de estados de WhatsApp no aparece como chat');
  await a.evaluate(() => { App._S.busqueda = ''; App._S.carpeta = null; App._S.tipo = 'todos'; });
  await a.click('#pestanas [data-ir="chats"]').catch(() => {});
  await a.evaluate(() => document.querySelector('[data-ir="chats"][data-f="todo"]') && document.querySelector('[data-ir="chats"][data-f="todo"]').click());
  revisar(await hasta(a, x => !document.querySelector(`#items .fila[data-chat="${x}"]`) && !!document.querySelector('[data-carpeta-chats="archivados"]'), carla, 8000), 'Carla no está en la lista principal y arriba aparece la fila «Archivados»');
  revisar(await a.isVisible('[data-carpeta-chats="solicitudes"]'), 'arriba aparece la fila «Solicitudes de mensajes»');
  await a.screenshot({ path: OUT + 'p8-lista-ordenada.png' });
  await a.click('[data-carpeta-chats="archivados"]');
  revisar(await hasta(a, x => !!document.querySelector(`#items .fila[data-chat="${x}"]`), carla), 'adentro de Archivados está Carla');
  await a.screenshot({ path: OUT + 'p9-archivados.png' });
  await a.click('[data-carpeta-chats=""]');
  await a.click('[data-carpeta-chats="solicitudes"]');
  await a.click(`#items .fila[data-chat="${eva}"]`);
  revisar(await hasta(a, () => { const b = document.querySelector('#pChat .c-solicitud'); return b && !b.hidden; }), 'al abrir la solicitud aparece «no está en tus contactos» con Aceptar / Bloquear / Eliminar');
  await a.screenshot({ path: OUT + 'p10-solicitud.png' });
  await a.click('#pChat .c-solicitud [data-a="aceptar"]');
  revisar(await hasta(a, id => !App._S.chats[id].solicitud, eva, 10000), 'aceptar la solicitud la pasa a tus chats');
  await a.click('[data-carpeta-chats=""]').catch(() => {});
  /* filtros por tipo y comunidades */
  await a.click('#tipos [data-tipo="contactos"]');
  revisar(await a.evaluate(() => [...document.querySelectorAll('#items .fila[data-chat]')].every(f => App._S.chats[f.dataset.chat].tipo === 'dm')), 'el filtro «Contactos» muestra solo chats de personas');
  await a.click('#tipos [data-tipo="grupos"]');
  revisar(await a.evaluate(() => { const l = [...document.querySelectorAll('#items .fila[data-chat]')]; return l.length > 0 && l.every(f => App._S.chats[f.dataset.chat].tipo === 'grupo'); }), 'el filtro «Grupos» muestra solo grupos');
  revisar(await hasta(a, () => !!document.querySelector('#tipos [data-tipo="comunidades"]')), 'aparece el filtro «Comunidades» (hay una comunidad de WhatsApp)');
  await a.click('#tipos [data-tipo="comunidades"]');
  revisar(await hasta(a, () => /Comunidad del Barrio/.test((document.querySelector('#items .g-comunidad') || {}).textContent || '') && /Vecinos/.test(document.querySelector('#items').textContent)), 'Comunidades: «Comunidad del Barrio» con su grupo «Vecinos» adentro');
  await a.screenshot({ path: OUT + 'p11-comunidades.png' });
  /* 0.7.3: las comunidades se ven aunque sus grupos estén archivados (en el celu casi siempre lo están) */
  const vecinos = await chatDe(a, 'Vecinos');
  await a.evaluate(id => Matrix.archivar(App._S.chats[id], true), vecinos);
  await hasta(a, id => App._S.chats[id].archivado, vecinos, 8000);
  await a.click('#tipos [data-tipo="contactos"]'); await a.click('#tipos [data-tipo="comunidades"]');
  revisar(await hasta(a, id => !!document.querySelector(`#items .fila[data-chat="${id}"]`) && /archivado/.test((document.querySelector('#items .g-comunidad') || {}).textContent || '') && !document.querySelector('[data-carpeta-chats="archivados"]'), vecinos, 8000), '0.7.3: Comunidades muestra «Vecinos» aunque esté archivado (y sin la fila Archivados)');
  await a.evaluate(id => Matrix.archivar(App._S.chats[id], false), vecinos);
  await hasta(a, id => !App._S.chats[id].archivado, vecinos, 8000);
  await a.click('#tipos [data-tipo="todos"]');
  /* menú del chat (clic derecho): fijar, silenciar, archivar */
  await a.click(`#items .fila[data-chat="${chatAna}"]`, { button: 'right' });
  revisar(await a.isVisible('.menu-chat'), 'clic derecho en un chat abre su menú');
  await a.screenshot({ path: OUT + 'p12-menu-chat.png' });
  await a.click('.menu-chat [data-accion="fijar"]');
  revisar(await hasta(a, id => App._S.chats[id].fijado && /Fijados/.test(document.querySelector('#items').textContent), chatAna, 8000), 'fijar: Ana sube a «📌 Fijados»');
  await a.click(`#items .fila[data-chat="${chatAna}"]`, { button: 'right' });
  await a.click('.menu-chat [data-accion="archivar"]');
  revisar(await hasta(a, id => App._S.chats[id].archivado && !App._S.chats[id].fijado, chatAna, 8000), 'archivar Ana: queda archivada (y se desfija, como en WhatsApp)');
  revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'la red vio: archivado=true fijado=false'), chatAna, 15000), '0.7.3: archivar en Aló! LLEGA A LA RED (el puente lo recibe: en WhatsApp se archiva en el celu)');
  await a.click('[data-carpeta-chats="archivados"]');
  await a.click(`#items .fila[data-chat="${chatAna}"]`, { button: 'right' });
  await a.click('.menu-chat [data-accion="archivar"]');
  await a.click('[data-carpeta-chats=""]').catch(() => {});
  revisar(await hasta(a, id => !App._S.chats[id].archivado, chatAna, 8000), 'sacar del archivo: Ana vuelve');
  await a.click(`#items .fila[data-chat="${chatAna}"]`, { button: 'right' });
  await a.click('.menu-chat [data-accion="fijar"]');
  revisar(await hasta(a, id => App._S.chats[id].fijado, chatAna, 8000), 'fijar otra vez (para ver que sobrevive a recargar)');
  revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'la red vio: archivado=false fijado=true'), chatAna, 15000), '0.7.3: sacar del archivo y fijar también llegan a la red');
  await a.evaluate(id => Matrix.silenciar(App._S.chats[id], -1), chatAna);
  revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'la red vio: silenciado=true'), chatAna, 15000), '0.7.3: silenciar en Aló! llega a la red');
  await a.evaluate(id => Matrix.silenciar(App._S.chats[id], 0), chatAna);
  revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'la red vio: silenciado=false'), chatAna, 15000), '0.7.3: quitar el silencio también llega');
  /* el servidor guardó las etiquetas */
  const tagsServidor = id => a.evaluate(async id => { const s = Matrix.sesion(); const r = await fetch(s.hs + '/_matrix/client/v3/user/' + encodeURIComponent(s.usuario) + '/rooms/' + encodeURIComponent(id.slice(3)) + '/tags', { headers: { Authorization: 'Bearer ' + s.token } }); return (await r.json()).tags; }, id);
  let tags = null;
  for (let i = 0; i < 25 && !(tags && tags['m.favourite'] && !tags['m.lowpriority']); i++) { tags = await tagsServidor(chatAna); await espera(200); }
  revisar(tags && tags['m.favourite'] && !tags['m.lowpriority'], 'el servidor guarda las etiquetas del chat (GET …/tags): ' + JSON.stringify(tags));
  /* zumbido que llega como texto (por WhatsApp u otra app) */
  await a.click(`#items .fila[data-chat="${chatAna}"]`);
  await a.fill('#pChat textarea', 'zumbame'); await a.keyboard.press('Enter');
  revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.tipo === 'zumbido' && m.de !== 'yo') && App._S.zumbidoDe[id], chatAna, 10000), 'el «🔔 ¡Zumbido!» que llega por otra app hace zumbido de verdad');
  /* 0.7.4: lo que mandaste desde Aló! y borras en el celu (anular envío) también se borra en Aló! */
  await a.fill('#pChat textarea', 'borralo desde el celu'); await a.keyboard.press('Enter');
  revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.de === 'yo' && m.borrado && /^\$/.test(m.id)) && !App._S.chats[id].mensajes.some(m => m.texto === 'borralo desde el celu'), chatAna, 12000), '0.7.4: borrado en el celu (anular envío) = borrado en Aló!');
  /* nota de voz recibida: onda y play */
  revisar(await hasta(a, () => document.querySelectorAll('#pChat .m-voz.es-voz .mv-onda i').length > 10), 'la nota de voz de Ana se ve con su onda');
  await a.click('#pChat .m-voz.es-voz [data-voz-play]');
  revisar(await hasta(a, () => document.querySelector('#pChat .m-voz.es-voz.sonando') || [...document.querySelectorAll('#pChat .m-voz.es-voz .mv-onda i.on')].length > 0, null, 8000), 'la nota de voz suena (la onda se va pintando)');
  /* grabar y mandar una nota de voz (micrófono de mentira) */
  await a.click('#pChat [data-a="voz"]');
  revisar(await hasta(a, () => !!document.querySelector('#pChat .c-grabando'), null, 5000), 'grabar: aparece la barra roja con el tiempo y la onda');
  await a.waitForTimeout(1800);
  await a.screenshot({ path: OUT + 'p13-grabando.png' });
  await a.click('#pChat .c-grabando [data-rec="enviar"]');
  revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.de === 'yo' && m.media && m.media.voz && /^\$/.test(m.id)), chatAna, 15000), 'la nota de voz sube al servidor y sale');
  const ogg = await a.evaluate(async id => {
    const m = App._S.chats[id].mensajes.filter(x => x.de === 'yo' && x.media && x.media.voz).pop();
    const bl = await (await fetch(m.media.local)).blob(), b = new Uint8Array(await bl.arrayBuffer());
    const txt = String.fromCharCode(...b.slice(0, 4)), head = String.fromCharCode(...b.slice(28, 36));
    let dur = 0; try { dur = (await Medios.decodificar(bl)).duration; } catch (e) { dur = -1; }
    return { txt, head, tipo: bl.type, dur, tam: b.length };
  }, chatAna);
  revisar(ogg.txt === 'OggS' && ogg.head === 'OpusHead' && ogg.dur > 1, 'la nota de voz es un OGG/Opus de verdad (lo que pide WhatsApp) y se decodifica: ' + JSON.stringify(ogg));
  revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'eco: Nota de voz'), chatAna, 15000), 'la nota de voz llega a la red');
  /* stickers: el de Beto queda a mano y se manda */
  revisar(await a.evaluate(() => App._S.stickers.some(x => /Beto/.test(x.nombre))), 'el sticker que mandó Beto queda en tus stickers');
  await a.click('#pChat [data-a="stickers"]');
  revisar(await hasta(a, () => document.querySelectorAll('.panel-stickers .ps-st').length > 0), 'el panel de stickers se abre con el de Beto');
  await a.screenshot({ path: OUT + 'p14-stickers.png' });
  await a.click('.panel-stickers .ps-st');
  revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'eco: Sticker de Beto'), chatAna, 15000), 'mandas un sticker y llega a la red');
  /* 0.9.5 · sin botones que te manden a otra app: el sticker sale solo por el chat, en la app que sea (js/stickers.js lo convierte) */
  await a.click('#pChat [data-a="stickers"]');
  await hasta(a, () => document.querySelectorAll('.panel-stickers .ps-st').length > 0);
  revisar(await a.evaluate(() => !document.querySelector('.panel-stickers [data-ps="llevar"]')), 'el panel de stickers ya no te manda a Instagram');
  await a.evaluate(() => { const p = document.querySelector('.panel-stickers'); if (p) p.remove(); });
  /* editar un mensaje tuyo */
  await a.fill('#pChat textarea', 'te respondo mal'); await a.keyboard.press('Enter');
  await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'te respondo mal' && /^\$/.test(m.id)), chatAna, 10000);
  const mal = await a.evaluate(id => App._S.chats[id].mensajes.find(m => m.texto === 'te respondo mal').id, chatAna);
  await opciones(a, mal);
  await a.click('.menu-msj [data-m="editar"]');
  revisar(await a.evaluate(() => /Editando/.test(document.querySelector('#pChat .c-responde').textContent) && document.querySelector('#pChat textarea').value === 'te respondo mal'), 'editar: el texto vuelve a la cajita con «Editando tu mensaje»');
  await a.fill('#pChat textarea', 'te respondo bien'); await a.keyboard.press('Enter');
  revisar(await hasta(a, x => App._S.chats[x[0]].mensajes.some(m => m.id === x[1] && m.texto === 'te respondo bien' && m.editado), [chatAna, mal], 8000), 'el mensaje queda editado');
  /* eliminar para mí */
  await opciones(a, mal);
  await a.click('.menu-msj [data-m="ocultar"]');
  revisar(await hasta(a, x => !document.querySelector(`#pChat .burbuja[data-id="${x}"]`), mal), '«Eliminar para mí» lo saca de tu vista');
  /* visor de fotos: zoom con la rueda y Esc */
  await a.click('#pChat img.m-img:not(.m-sticker)');
  revisar(await hasta(a, () => !!document.querySelector('.vf .vf-img') && document.querySelector('.vf .vf-img').naturalWidth > 0), 'la foto abre el Visualizador de fotos');
  const z0 = await a.evaluate(() => getComputedStyle(document.querySelector('.vf-img')).transform);
  await a.mouse.move(683, 380); await a.mouse.wheel(0, -900); await a.waitForTimeout(250);
  const z1 = await a.evaluate(() => { const m = new DOMMatrix(getComputedStyle(document.querySelector('.vf-img')).transform); return Math.hypot(m.a, m.b); });
  revisar(z1 > 2, 'zoom con la rueda del mouse (escala ' + z1.toFixed(2) + ', antes ' + z0 + ')');
  await a.screenshot({ path: OUT + 'p15-visor-fotos.png' });
  await a.keyboard.press('Escape');
  revisar(await hasta(a, () => !document.querySelector('.vf')), 'Esc cierra el visor');
  /* reproductor de video estilo WMP (con un video hecho en la página) */
  const hayVideo = await a.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 180; const x = c.getContext('2d');
    const rec = new MediaRecorder(c.captureStream(25), { mimeType: 'video/webm' }); const tr = []; rec.ondataavailable = e => tr.push(e.data);
    rec.start(); let i = 0; const t = setInterval(() => { x.fillStyle = `hsl(${i * 12},80%,50%)`; x.fillRect(0, 0, 320, 180); x.fillStyle = '#fff'; x.font = '40px sans-serif'; x.fillText('Aló! ' + i++, 60, 100); }, 40);
    await new Promise(r => setTimeout(r, 1500)); rec.stop(); clearInterval(t); await new Promise(r => { rec.onstop = r; });
    Visor.video({ url: URL.createObjectURL(new Blob(tr, { type: 'video/webm' })), nombre: 'video-de-prueba.webm', mime: 'video/webm' });
    return true;
  });
  revisar(hayVideo && await hasta(a, () => { const v = document.querySelector('.v-wmp video'); return v && v.currentTime > 0.2; }, null, 8000), 'el reproductor de video (estilo Windows Media Player) abre y reproduce');
  await a.screenshot({ path: OUT + 'p16-reproductor.png' });
  await a.click('.v-wmp [data-v="vel"]'); await a.click('.menu [data-i="7"]');
  revisar(await a.evaluate(() => document.querySelector('.v-wmp video').playbackRate === 2), 'cambiar la velocidad del video (2×)');
  await a.evaluate(() => Ventanas.lista().filter(v => /^video:/.test(v.id)).forEach(v => Ventanas.cerrar(v.id)));
  /* info del grupo */
  const grupo = await chatDe(a, 'Grupo de prueba');
  await a.evaluate(id => App.abrirInfoChat(id), grupo);
  revisar(await hasta(a, () => document.querySelectorAll('.v-info .ig-fila').length >= 3 && /Ana Prueba/.test(document.querySelector('.v-info').textContent)), 'la info del grupo muestra los participantes');
  await a.screenshot({ path: OUT + 'p17-info-grupo.png' });
  await a.evaluate(id => Ventanas.cerrar('info:' + id), grupo);
  /* estados de WhatsApp en Estados (y el «visto» le llega al servidor) */
  await a.evaluate(() => document.querySelector('[data-ir="estados"]').click());
  revisar(await hasta(a, () => [...document.querySelectorAll('.est-tile')].some(t => /Ana Prueba/.test(t.textContent)), null, 8000), 'el estado de Ana (WhatsApp) aparece en Estados');
  await a.click('.est-tile[data-c]');
  revisar(await hasta(a, () => { const i = document.querySelector('.visor .h-foto'); return i && i.naturalWidth > 0; }, null, 8000), 'el estado se abre con su foto');
  await a.screenshot({ path: OUT + 'p18-estado-wa.png' });
  await a.keyboard.press('Escape').catch(() => {});
  await a.evaluate(() => { const b = document.querySelector('.visor [data-h="cerrar"]'); if (b) b.click(); });
  /* 0.7.5 · historias «de Instagram»: el puente las trae por la puerta de Aló! (alo/historias) y las fotos pasan por el servidor */
  const nHist = await a.evaluate(() => App.traerHistoriasRedes(true));
  revisar(nHist === 3 && await hasta(a, () => [...document.querySelectorAll('.est-tile')].some(x => /Carla/.test(x.textContent)), null, 10000),
    '0.7.5: las historias de la red llegan a Estados (también de gente con la que no tienes chat): ' + nHist);
  revisar(await a.evaluate(() => { const l = Object.values(App._S.contactos).filter(c => /^Ana/.test(c.nombre || '') && (c.historias || []).some(h => h.deRed)); return l.length === 1 && l[0].historias.filter(h => h.deRed).length === 2 && /Ana Prueba/.test(l[0].nombre); }),
    '0.7.5: las historias de Ana se calzan con su chat (no aparece una Ana repetida)');
  await a.evaluate(() => [...document.querySelectorAll('.est-tile[data-c]')].find(x => /Carla/.test(x.textContent)).click());
  revisar(await hasta(a, () => { const i = document.querySelector('.visor .h-foto'); return i && i.naturalWidth > 0 && /\/_alo\/historias\/medio\?u=/.test(i.src); }, null, 8000), '0.7.5: la historia se abre con su foto (pasando por tu servidor)');
  await a.screenshot({ path: OUT + 'p18b-historia-red.png' });
  await a.evaluate(() => { const b = document.querySelector('.visor [data-h="cerrar"]'); if (b) b.click(); });
  const tokA = await a.evaluate(() => Matrix.sesion().token);
  const ajena = (await fetch(SRV + '_alo/historias/medio?u=' + encodeURIComponent('https://example.com/x.png') + '&access_token=' + encodeURIComponent(tokA))).status;
  revisar(ajena === 400, '0.7.5: el servidor no deja usar las historias para pedir otras direcciones: ' + ajena);
  /* 0.9.14.1 · el PC despertó: el servidor le dice a cada puente que se reconecte ya. Y una foto de perfil de verdad llega entera (se cortaba en 64 KB) */
  const alPuente = async (u, bytes) => { const r = await fetch(SRV + '_alo/puentes/' + u, { method: 'POST', headers: { Authorization: 'Bearer ' + tokA }, body: bytes ? Buffer.alloc(bytes, 7) : '{}' }); return { cod: r.status, d: await r.json().catch(() => ({})) }; };
  const rec0 = (await alPuente('prueba/v3/alo/ajustes', 200000)).d;
  revisar(rec0.bytes === 200000, '0.9.14.1: una foto de perfil de 200 KB le llega entera al puente: ' + rec0.bytes);
  /* «Mi estado» con una foto que pesa como las de verdad: mautrix la cortaba en 64 KB, y las pruebas con fotos chicas no lo veían */
  const est = await a.evaluate(async u => { const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d'), d = x.createImageData(1080, 1920); for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : (Math.imul(i, 2654435761) >>> 24); x.putImageData(d, 0, 0);
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9)), r = await fetch(u, { method: 'POST', headers: { Authorization: 'Bearer ' + Matrix.sesion().token, 'Content-Type': 'image/jpeg' }, body: b }); return { pesa: b.size, cod: r.status, d: await r.json().catch(() => ({})) }; }, SRV + '_alo/puentes/prueba/v3/alo/publicar?ancho=1080&alto=1920');
  revisar(est.pesa > 1e6 && est.cod === 200 && est.d.id === 'mia' + est.pesa, `0.9.14.1: publicar un estado con una foto de ${(est.pesa / 1048576).toFixed(1)} MB llega entero al puente: ${est.cod} ${JSON.stringify(est.d).slice(0, 120)}`);
  const desp = await alPuente('despertar');
  let rec1 = {}; for (let i = 0; i < 40 && !(rec1.conexiones > rec0.conexiones); i++) { await espera(100); rec1 = (await alPuente('prueba/v3/alo/ajustes', 10)).d; }
  revisar(desp.cod === 200 && (desp.d.despertaron || []).includes('prueba') && rec1.conexiones === rec0.conexiones + 1, '0.9.14.1: al despertar el PC, el puente recibe la orden de reconectarse ya: ' + JSON.stringify(desp.d) + ' ' + rec0.conexiones + '→' + rec1.conexiones);
  revisar((await alPuente('prueba/v3/alo/despertar')).cod === 404, '0.9.14.1: y esa orden no se puede mandar desde afuera');
  await a.evaluate(() => document.querySelector('[data-ir="chats"]').click());
  /* eliminar un chat (Carla): sale de la lista */
  await a.click('[data-carpeta-chats="archivados"]');
  a.once('dialog', d => d.accept());
  await a.click(`#items .fila[data-chat="${carla}"]`, { button: 'right' });
  await a.click('.menu-chat [data-accion="eliminar"]');
  revisar(await hasta(a, id => !App._S.chats[id], carla, 8000), 'eliminar el chat de Carla lo saca de Aló!');
  await a.click('[data-carpeta-chats=""]').catch(() => {});
  /* órdenes al bot del puente (lo que usa «Ordenar como en el celu»): le tienen que llegar y contestar */
  const orden = await a.evaluate(async () => {
    const bot = Puentes.deRed('prueba') && Puentes.deRed('prueba').bot, desde = Date.now();
    const sala = await Matrix.ordenPuente(bot, '!prueba help');
    for (let i = 0; i < 30; i++) { await new Promise(r => setTimeout(r, 500)); const d = await Matrix.respuestasPuente(sala, desde); if (d.length) return { sala, d: d.join(' ').slice(0, 120) }; }
    return { sala, d: '' };
  });
  revisar(!!orden.d && !/portal room/i.test(orden.d), 'una orden al bot del puente le llega y contesta en su sala aparte (no en un chat): ' + orden.d.replace(/\s+/g, ' ').slice(0, 80));
  revisar(await a.evaluate(s => !App._S.chats['mx:' + s], orden.sala), 'la sala con el bot no aparece como chat');
  /* Opciones ▸ Buscar actualizaciones ahora (este servidor tiene las actualizaciones apagadas) */
  await a.click('#orbe'); await a.click('.inicio [data-m="opciones"]');
  await a.click('#opBuscarAct');
  revisar(await hasta(a, () => /apagadas|al día|actualiz/i.test(document.querySelector('#opActRes').textContent) && !/Revisando/.test(document.querySelector('#opActRes').textContent), null, 15000), '«Buscar actualizaciones ahora» le pregunta al servidor y muestra lo que respondió: ' + await a.evaluate(() => document.querySelector('#opActRes').textContent));
  await a.screenshot({ path: OUT + 'p19-opciones-act.png' });
  await a.evaluate(() => Ventanas.cerrarTodas());
  /* 0.7.4: los errores se anotan SOLOS en el servidor (errores.jsonl) y el dueño los ve en «Errores y problemas» */
  await a.evaluate(() => App.anotarError('prueba: algo falló a propósito'));
  let anotado = false;
  for (let i = 0; i < 40 && !anotado; i++) { await espera(250); anotado = fs.existsSync(path.join(datos, 'errores.jsonl')) && fs.readFileSync(path.join(datos, 'errores.jsonl'), 'utf8').includes('algo falló a propósito'); }
  revisar(anotado, '0.7.4: un error de la app queda anotado solo en el servidor (errores.jsonl), sin apretar nada');
  const rep = await a.evaluate(() => Matrix.alo('POST', '/_alo/reporte', { titulo: 'prueba', texto: 'prueba del reporte de un amigo' }));
  revisar(rep.guardado && fs.readFileSync(path.join(datos, 'reportes.jsonl'), 'utf8').includes('prueba del reporte'), '0.7.4: «Contar un problema» queda guardado en el servidor (reportes.jsonl)');
  await a.click('#orbe'); await a.click('.inicio [data-m="reporte"]'); await a.waitForSelector('.dr-cab:not(.n-va)', { timeout: 20000 }); await a.screenshot({ path: OUT + 'p20-doctor.png' }); await a.click('#drContar'); /* 0.9.7: el registro se abre desde el doctor */
  revisar(await hasta(a, () => { const r = document.querySelector('.registro'); return !!r && /algo falló a propósito/.test(r.textContent) && /prueba del reporte de un amigo/.test(r.textContent) && !!document.querySelector('#rgCopiar'); }, null, 10000), '0.7.4: el dueño ve el registro (errores solos + lo que le contaron) con «Copiar todo»');
  revisar(await a.evaluate(() => !/(as|hs)_token["'=: ]+[A-Za-z0-9]{8}/.test(document.querySelector('.registro').textContent) && !/github\.com\/.*issues/.test(document.body.innerHTML)), '0.7.4: sin tokens y sin mandar nada a GitHub');
  await a.screenshot({ path: OUT + 'p20-registro.png' });
  await a.evaluate(() => Ventanas.cerrarTodas());
  /* 0.8.1: las llamadas de WhatsApp van en el puente, con la sesión que ya está conectada (el puente de prueba trae el mismo
     código en modo de mentira: contesta solo y devuelve tu voz). OJO: los contactos de verdad ya no traen el número, traen
     un código (@whatsapp_lid-…). Esta prueba usaba un número y por eso no cazó que faltaba el botón de llamar. */
  if (fs.existsSync(path.join(PUENTES, 'alo-llamadas'))) {
    await a.evaluate(() => {
      App.upsertContacto({ id: 'mx:@whatsapp_lid-198765432109876:alo', nombre: 'Juan Pérez', usuario: '@whatsapp_lid-198765432109876:alo', red: 'wa' });
      App.upsertChat({ id: 'mx:!llamada:alo', contacto: 'mx:@whatsapp_lid-198765432109876:alo', red: 'wa', con: 'matrix', tipo: 'dm', mensajes: [{ id: '$ll1', de: 'mx:@whatsapp_lid-198765432109876:alo', t: Date.now(), texto: 'llámame' }] });
    });
    await a.click('#items .fila[data-chat="mx:!llamada:alo"]');
    revisar(await hasta(a, () => !!document.querySelector('#pChat [data-a="llamar"]') && !!document.querySelector('#pChat [data-a="video"]'), null, 4000), '0.8.1: un contacto de WhatsApp como los de hoy (LID, sin número) tiene 📞 y 🎥');
    await a.click('#pChat [data-a="llamar"]');
    revisar(await hasta(a, () => /En llamada/.test((document.querySelector('#llEstado') || {}).textContent || ''), null, 25000), '0.8.1: llamar por WhatsApp DENTRO de Aló!, sin activar nada ni otro QR');
    revisar(await a.evaluate(async () => (await Matrix.alo('GET', '/_alo/llamadas/estado')).llamada.destino) === '198765432109876@lid', '0.8.1: se marca con el código de WhatsApp (…@lid)');
    revisar(await hasta(a, () => { const l = Llamadas.enCurso(); return !!l && l.enviados > 10 && l.recibidos > 10; }, null, 10000), '0.7.4: el audio va y vuelve en tiempo real (micrófono → WhatsApp → parlante)');
    await a.screenshot({ path: OUT + 'p21-llamada.png' });
    await a.click('.ll-mudo');
    revisar(await a.evaluate(() => Llamadas.enCurso().mudo === true), '0.7.4: silenciar el micrófono');
    await a.click('.llamada [data-ll="colgar"]');
    revisar(await hasta(a, () => !document.querySelector('.ventana[data-id="llamada"]') && !Llamadas.enCurso(), null, 8000), '0.7.4: colgar cierra la llamada y suelta el micrófono');
    /* 0.7.6: cerrar la ventana con la X cuelga y suelta el micrófono (antes la llamada seguía sola, con el micrófono abierto) */
    await a.evaluate(() => document.querySelector('.c-cab [data-a="llamar"]').click());
    await hasta(a, () => /En llamada/.test((document.querySelector('#llEstado') || {}).textContent || '') && Llamadas.enCurso(), null, 15000);
    revisar(await hasta(a, () => { const e = document.querySelector('#llYo'); return e && /scaleX\(0?\.\d*[1-9]|scaleX\(1/.test(e.style.transform); }, null, 6000), '0.7.6: el medidor de tu micrófono se mueve de verdad');
    await a.click('.ventana[data-id="llamada"] .cb.cerrar');
    revisar(await hasta(a, async () => { const e = await Matrix.alo('GET', '/_alo/llamadas/estado'); return !Llamadas.enCurso() && (!e.llamada || e.llamada.estado === 'terminada'); }, null, 8000), '0.7.6: cerrar con la X cuelga la llamada y suelta el micrófono');
    await a.waitForTimeout(600);
    /* 0.7.5: videollamada (cámara → H.264 con WebCodecs → «WhatsApp» → de vuelta en pantalla) */
    await a.click('#pChat [data-a="video"]');
    revisar(await hasta(a, () => /En llamada/.test((document.querySelector('#llEstado') || {}).textContent || '') && !!document.querySelector('.llamada.con-video'), null, 15000), '0.7.5: videollamada de WhatsApp dentro de Aló!');
    revisar(await hasta(a, () => { const v = Llamadas.videoEnCurso(); return !!v && v.enviados > 5 && v.recibidos > 3 && !!document.querySelector('.ll-video.viendo'); }, null, 15000), '0.7.5: el video va y vuelve (H.264): se ve en pantalla');
    await a.screenshot({ path: OUT + 'p21b-videollamada.png' });
    await a.click('.llamada [data-ll="camara"]');
    revisar(await a.evaluate(() => Llamadas.videoEnCurso().camara === false), '0.7.5: apagar la cámara');
    await a.click('.llamada [data-ll="colgar"]');
    revisar(await hasta(a, () => !document.querySelector('.ventana[data-id="llamada"]') && !Llamadas.videoEnCurso(), null, 8000), '0.7.5: colgar apaga la cámara');
    /* una que te llega */
    /* 0.9.11: llamada grupal. El grupo es de mentira (su código y su gente), el puente de prueba es el mismo de las llamadas de a dos */
    await a.evaluate(() => {
      const gente = [['11111111111111', 'Beto'], ['22222222222222', 'Cami'], ['33333333333333', 'Dani']].map(([n, x]) => ({ id: '@whatsapp_lid-' + n + ':alo', nombre: x, yo: false, mxc: '' })), info = Matrix.infoChat, canal = Matrix.canalPuente;
      Matrix.infoChat = c => ((c.id || c) === 'mx:!grupal:alo' ? { nombre: 'Pichanga', miembros: [{ id: '@vicente:alo', nombre: 'Yo', yo: true }, ...gente] } : info(c)); Matrix.canalPuente = c => ((c.id || c) === 'mx:!grupal:alo' ? '120363012345678901@g.us' : canal(c));
      App.upsertContacto({ id: 'mx:!grupal:alo', nombre: 'Pichanga', grupo: true, red: 'wa', miembros: {} }); App.upsertChat({ id: 'mx:!grupal:alo', contacto: 'mx:!grupal:alo', red: 'wa', con: 'matrix', tipo: 'grupo', mensajes: [{ id: '$gr1', de: 'mx:@whatsapp_lid-11111111111111:alo', t: Date.now(), texto: '¿jugamos?' }] });
    });
    await a.click('#items .fila[data-chat="mx:!grupal:alo"]'); revisar(await a.locator('.cromo[data-a="video"]:visible').count() === 1 && await a.locator('.cromo[data-a="llamar"]:visible').count() === 1, '0.9.12: un grupo de WhatsApp trae los botones de llamar y de videollamada');
    await a.click('.cromo[data-a="llamar"]:visible'); await a.waitForSelector('.lg-p'); revisar(await a.locator('.lg-p input:checked').count() === 3 && /Llamar a 3/.test(await a.textContent('[data-lg="llamar"]')), '0.9.11: eliges a quiénes les suena (vienen todos, menos tú)');
    await a.click('.lg-p:has-text("Dani")'); await a.screenshot({ path: OUT + 'p21c-elegir-grupo.png' }); await a.click('[data-lg="llamar"]');
    revisar(await hasta(a, () => /En llamada/.test((document.querySelector('#llEstado') || {}).textContent || ''), null, 15000), '0.9.11: llamada grupal de WhatsApp dentro de Aló!');
    revisar(await a.evaluate(async () => { const l = (await Matrix.alo('GET', '/_alo/llamadas/estado')).llamada; return l.grupal && l.grupo === '120363012345678901@g.us' && l.gente.map(x => x.con).join() === 'lid-11111111111111,lid-22222222222222'; }), '0.9.11: les suena solo a los que elegiste');
    revisar(await hasta(a, () => document.querySelectorAll('.ll-p').length === 2 && document.querySelectorAll('.ll-p.entro').length === 1 && /Pichanga/.test(document.querySelector('.ll-nom').textContent) && [...document.querySelectorAll('.ll-p small')].map(x => x.textContent).join() === 'Beto,Cami' && !document.querySelector('.llamada [data-ll="camara"]'), null, 8000), '0.9.11: se ve quién ya entró y a quién le suena, con su nombre'); await a.screenshot({ path: OUT + 'p21d-grupal.png' });
    revisar(await hasta(a, () => { const l = Llamadas.enCurso(); return !!l && l.enviados > 10 && l.recibidos > 10; }, null, 10000), '0.9.11: la voz va y vuelve'); await a.click('.llamada [data-ll="colgar"]'); await hasta(a, () => !document.querySelector('.ventana[data-id="llamada"]'), null, 8000);
    await a.click('.cromo[data-a="video"]:visible'); await a.waitForSelector('.lg-p'); await a.click('.lg-p:has-text("Dani")'); await a.click('[data-lg="llamar"]'); revisar(await hasta(a, () => { const g = document.querySelector('.ll-grilla'); return !!g && g.children.length === 2 && [...g.querySelectorAll('canvas')].every(c => c.width > 100) && [...g.querySelectorAll('b')].map(x => x.textContent).sort().join() === 'Beto,Cami'; }, null, 20000), '0.9.12: videollamada grupal, un cuadro por persona, con su nombre'); await a.waitForTimeout(500); await a.screenshot({ path: OUT + 'p21e-video-grupal.png' }); await a.click('.llamada [data-ll="colgar"]'); revisar(await hasta(a, () => !document.querySelector('.ventana[data-id="llamada"]') && !Llamadas.videoEnCurso(), null, 8000), '0.9.12: colgar apaga la cámara y todos los cuadros');
    await a.evaluate(() => { App.upsertContacto({ id: 'mx:@whatsapp_lid-55511122233344:alo', nombre: 'Cami del Barrio', usuario: '@whatsapp_lid-55511122233344:alo', red: 'wa' }); window.tLl = Date.now(); return Matrix.alo('POST', '/_alo/llamadas/prueba/entrante', { a: 'lid-55511122233344' }); });
    revisar(await hasta(a, () => !!document.querySelector('.llamada [data-ll="contestar"]') && /Cami del Barrio/.test(document.querySelector('.ventana[data-id="llamada"]').textContent), null, 8000), '0.7.4: cuando te llaman, Aló! suena y muestra quién es (con su nombre)');
    revisar(await a.evaluate(() => Date.now() - window.tLl) < 2500, '0.8.1: suena al tiro (antes se preguntaba cada 3 segundos)');
    await a.screenshot({ path: OUT + 'p22-te-llaman.png' });
    await a.click('.llamada [data-ll="contestar"]');
    revisar(await hasta(a, () => /En llamada/.test((document.querySelector('#llEstado') || {}).textContent || '') && Llamadas.enCurso() && Llamadas.enCurso().recibidos > 5, null, 10000), '0.7.4: contestar conecta el audio');
    await a.click('.llamada [data-ll="colgar"]');
    await hasta(a, () => !document.querySelector('.ventana[data-id="llamada"]'), null, 8000);
    /* 0.7.5: Telegram (alo-llamadas en prueba: voz en Opus y video en VP8, de ida y vuelta) */
    await a.evaluate(() => {
      App.upsertContacto({ id: 'mx:@telegram_123456789:alo', nombre: 'Pepa Telegram', usuario: '@telegram_123456789:alo', red: 'tg' });
      App.upsertChat({ id: 'mx:!tg:alo', contacto: 'mx:@telegram_123456789:alo', red: 'tg', con: 'matrix', tipo: 'dm', mensajes: [{ id: '$tg1', de: 'mx:@telegram_123456789:alo', t: Date.now(), texto: 'llámame por Telegram' }] });
    });
    await a.click('#items .fila[data-chat="mx:!tg:alo"]');
    await a.click('#pChat [data-a="video"]');
    revisar(await hasta(a, () => /En llamada/.test((document.querySelector('#llEstado') || {}).textContent || ''), null, 15000), '0.7.5: llamada de TELEGRAM dentro de Aló!');
    revisar(await hasta(a, () => { const l = Llamadas.enCurso(), v = Llamadas.videoEnCurso(); return !!l && l.opus && l.enviados > 10 && l.recibidos > 10 && !!v && v.recibidos > 3; }, null, 15000), '0.7.5: Telegram: la voz (Opus) y el video (VP8) van y vuelven');
    await a.screenshot({ path: OUT + 'p21c-telegram.png' });
    await a.click('.llamada [data-ll="colgar"]');
    revisar(await hasta(a, () => !document.querySelector('.ventana[data-id="llamada"]') && !Llamadas.enCurso(), null, 8000), '0.7.5: colgar la de Telegram');
  } else revisar(false, '0.7.4: falta alo-llamadas (cd llamadas && go build -o bin/alo-llamadas .)');
  /* 0.8.1 · hablarle a alguien de un grupo: un clic en su nombre y se abre (o se crea) el chat con esa persona */
  const conBeto = await chatDe(a, 'Grupo de prueba');
  await a.evaluate(id => window.aloAbrirChat(id), conBeto);
  await a.waitForSelector('#pChat .g-hablar[data-nombre^="Beto"]');
  revisar(await a.evaluate(() => !Object.values(App._S.contactos).some(c => /^Beto/.test(c.nombre) && !c.grupo)), '0.8.1: todavía no hay chat con Beto');
  await a.screenshot({ path: OUT + 'p24-grupo.png' });
  await a.click('#pChat .g-hablar[data-nombre^="Beto"]');
  revisar(await hasta(a, () => { const c = App._S.contactos[(App._S.chats[App._S.actual] || {}).contacto]; return !!c && /^Beto/.test(c.nombre) && !c.grupo; }, null, 15000), '0.8.1: clic en el nombre de Beto en el grupo → se crea y se abre el chat con Beto');
  revisar(await hasta(a, () => /Me hablaste desde el grupo/.test(document.querySelector('#pChat .c-msjs').textContent), null, 8000), '0.8.1: y se puede conversar con él');
  await a.evaluate(id => window.aloAbrirChat(id), conBeto);
  await a.click('#pChat [data-a="perfil"]'); await a.waitForSelector('.v-info .ig-hablar');
  await a.screenshot({ path: OUT + 'p25-participantes.png' });
  await a.click('.v-info .ig-hablar[data-nombre^="Beto"]');
  revisar(await hasta(a, () => { const c = App._S.contactos[(App._S.chats[App._S.actual] || {}).contacto]; return !!c && /^Beto/.test(c.nombre) && !document.querySelector('.v-info'); }, null, 8000), '0.8.1: desde los participantes también (y no crea otro)');
  /* 0.7.5 · llamadas de Instagram: el 📞 de un chat de Instagram abre instagram.com/direct/t/<hilo>/ en la ventana de Aló!
     (en Windows: aloLlamadaInstagram; en la APK: AloAndroid.llamadaInstagram; en un navegador: una ventanita) */
  const chIg = await chatDe(a, 'Ana Prueba');
  const ig = await a.evaluate(async id => {
    const ch = App._S.chats[id], redAntes = ch.red, canal = Matrix.canalPuente;
    ch.red = 'ig'; Matrix.canalPuente = () => '340282366841710300949128123456789';
    window.aloAbrirChat(id);
    await new Promise(r => setTimeout(r, 300));
    const b = document.querySelector('#pChat [data-a="video"]'), titulo = b ? b.title : '';
    let pedido = null, abierta = null;
    window.aloLlamadaInstagram = d => { pedido = JSON.parse(d); return 'ok'; };
    if (b) b.click();
    delete window.aloLlamadaInstagram;
    const abrir = window.open; window.open = (u) => { abierta = u; return {}; };
    const b2 = document.querySelector('#pChat [data-a="llamar"]'); if (b2) b2.click();
    window.open = abrir;
    ch.red = redAntes; Matrix.canalPuente = canal; window.aloAbrirChat(id);
    return { titulo, pedido, abierta };
  }, chIg);
  revisar(/Instagram/.test(ig.titulo) && ig.pedido && ig.pedido.video === true && ig.pedido.url === 'https://www.instagram.com/direct/t/340282366841710300949128123456789/',
    '0.7.5: el 🎥 de un chat de Instagram abre ese chat en la ventana de Instagram de Aló! (y pide video): ' + JSON.stringify(ig.pedido));
  revisar(/^https:\/\/www\.instagram\.com\/direct\/t\/340282366841710300949128123456789\/\?alo_llamar=audio$/.test(ig.abierta || ''), '0.7.5: en un navegador, el 📞 de Instagram abre el chat en una ventanita: ' + ig.abierta);
  const sts = await a.evaluate(() => Matrix.stickersDelServidor());
  revisar(sts.length >= 1 && sts.every(s => /^mxc:\/\//.test(s.mxc)), '0.7.3: el servidor junta los stickers de todos tus chats (' + sts.length + ')');
  await a.evaluate(() => Ventanas.cerrarTodas());
}

(async () => {
  if (!fs.existsSync(path.join(PUENTES, 'puente-prueba'))) { console.log('Falta el puente de prueba: bash scripts/puente-prueba.sh'); process.exit(2); }
  /* el programa de llamadas va junto a los puentes (el servidor lo busca ahí) */
  const llam = path.join(__dirname, '..', 'llamadas', 'bin', 'alo-llamadas');
  if (fs.existsSync(llam)) fs.copyFileSync(llam, path.join(PUENTES, 'alo-llamadas'));
  await encender();
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const errores = [];
  const ctx = await b.newContext({ viewport: { width: 1366, height: 820 }, permissions: ['microphone', 'clipboard-read', 'clipboard-write'], acceptDownloads: true });
  const a = await ctx.newPage();
  a.on('console', m => { if (m.type() === 'error' && !/status of (401|403|404|429|503)|ERR_CONNECTION_REFUSED/.test(m.text())) errores.push(m.text()); });
  a.on('pageerror', e => errores.push('PAGEERROR: ' + e.message));
  try {
    /* cuenta nueva en el servidor */
    await a.goto(APP + '?v=' + Date.now()); await a.waitForTimeout(500);
    await a.click('#lgSrvCambiar'); await a.fill('#lgSrvInput', 'localhost:' + PUERTO); await a.click('#lgSrvForm button[type=submit]');
    await hasta(a, () => document.querySelector('#lgLuz') && document.querySelector('#lgLuz').dataset.luz === 'ok');
    await a.click('#lgModo');
    revisar(await a.isVisible('#lgPistaInv'), 'crear cuenta: se ve la pista de dónde sale el código de invitación');
    await a.fill('#lgNombre', 'vicente'); await a.fill('#lgClave', 'clave-vicente'); await a.fill('#lgClave2', 'clave-vicente');
    await a.check('#lgRecordar'); // que la sesión siga después de recargar
    await a.fill('#lgInvitacion', 'alo puen te22'); // con minúsculas y espacios también vale
    await a.click('.lg-crear');
    revisar(await hasta(a, () => !document.querySelector('#app').hidden, null, 10000), 'crea la cuenta (el código vale aunque venga en minúsculas y con espacios)');

    /* bienvenida: "Conecta tus mensajerías" con las cuatro apps */
    revisar(await hasta(a, () => document.querySelectorAll('.ventana[data-id="mensajerias"] .pt-tarjeta').length >= 4, null, 10000), 'aparece la bienvenida «Conecta tus mensajerías» con WhatsApp, Instagram, Messenger y Telegram');
    revisar(await a.evaluate(() => ['wa', 'ig', 'fb', 'tg'].every(r => document.querySelector('.ventana[data-id="mensajerias"] .pt-tarjeta[data-red="' + r + '"]'))), 'las cuatro tarjetas están (wa, ig, fb, tg)');
    await a.screenshot({ path: OUT + 'p1-bienvenida.png' });
    await a.click('#ptDespues');
    revisar(await hasta(a, () => !!document.querySelector('.fila.conectar-apps')), 'en la lista queda la invitación «Conecta tus mensajerías»');

    /* conectar la red de prueba con el asistente */
    await a.click('[data-conectar-apps]');
    await hasta(a, () => !!document.querySelector('.ventana[data-id="mensajerias"] .pt-tarjeta[data-red="prueba"]'), null, 8000);
    await a.click('.ventana[data-id="mensajerias"] [data-conectar="prueba"]');
    revisar(await hasta(a, () => !!document.querySelector('.ventana[data-id="conectar-prueba"] .pt-form input'), null, 30000), 'el asistente enciende el puente y pide los datos');
    await a.screenshot({ path: OUT + 'p2-asistente.png' });
    await a.evaluate(() => { window.__globos = 0; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('toast')) window.__globos++; }))).observe(document.querySelector('#toasts'), { childList: true }); });
    await a.fill('.ventana[data-id="conectar-prueba"] .pt-form input', 'vicho');
    await a.click('.ventana[data-id="conectar-prueba"] .pt-form button[type=submit]');
    revisar(await hasta(a, () => !!document.querySelector('.ventana[data-id="conectar-prueba"] .pt-listo h3'), null, 15000), 'el asistente dice «¡conectado!»');
    await a.screenshot({ path: OUT + 'p3-conectado.png' });
    await a.click('.ventana[data-id="conectar-prueba"] [data-cerrar]');

    /* llegan los chats */
    revisar(await hasta(a, () => Object.values(App._S.contactos).some(c => c.nombre === 'Ana Prueba') && Object.values(App._S.contactos).some(c => c.nombre === 'Grupo de prueba'), null, 20000), 'llegan los chats: Ana y el grupo');
    revisar(await a.evaluate(() => !Object.values(App._S.contactos).some(c => /pruebabot/.test(c.usuario || '') || /prueba \(Aló!\)|Red de prueba \(Aló!\)/.test(c.nombre || ''))), 'el bot del puente no aparece como chat');
    const chatAna = await a.evaluate(() => Object.values(App._S.chats).find(ch => (App._S.contactos[ch.contacto] || {}).nombre === 'Ana Prueba').id);
    await hasta(a, id => App._S.chats[id].mensajes.some(m => m.media), chatAna, 15000);
    await a.click(`.fila[data-chat="${chatAna}"]`);
    await a.waitForTimeout(600);
    const est = await a.evaluate(id => {
      const ch = App._S.chats[id], b = [...document.querySelectorAll('#pChat .burbuja')].map(x => x.textContent);
      return {
        reac: ch.mensajes.some(m => /Soy Ana/.test(m.texto) && m.reacciones && (m.reacciones['❤️'] || []).length),
        editado: ch.mensajes.some(m => m.editado && /editado/.test(m.texto)),
        borrado: ch.mensajes.some(m => m.borrado),
        celu: ch.mensajes.some(m => m.de === 'yo' && /desde el celu/.test(m.texto)),
        foto: ch.mensajes.some(m => m.media && m.media.tipo === 'imagen'),
        chips: !!document.querySelector('#pChat .reac'),
        editadoVisible: b.some(t => /editado ·/.test(t)),
        borradoVisible: b.some(t => /Se eliminó este mensaje/.test(t)),
        hora: (ch.mensajes.find(m => /Soy Ana/.test(m.texto)) || {}).t
      };
    }, chatAna);
    revisar(est.reac && est.chips, 'la reacción ❤️ de Ana se ve en su mensaje');
    revisar(est.editado && est.editadoVisible, 'el mensaje editado se ve con su texto nuevo y «editado»');
    revisar(est.borrado && est.borradoVisible, 'el mensaje borrado dice «Se eliminó este mensaje»');
    revisar(est.celu, 'lo escrito «desde el celu» aparece como tuyo');
    revisar(est.hora && Date.now() - est.hora > 5 * 60000, 'los mensajes viejos conservan su hora de la red');
    revisar(est.foto, 'llegó la foto de Ana');
    revisar(await hasta(a, () => [...document.querySelectorAll('#pChat img.m-img')].some(i => i.src.startsWith('blob:') && i.naturalWidth === 64), null, 10000), 'la foto se baja (con el token) y se ve');
    await a.screenshot({ path: OUT + 'p4-chat-ana.png' });

    /* responder, reaccionar, mandar foto, borrar */
    await a.fill('#pChat textarea', 'hola Ana desde Aló!'); await a.keyboard.press('Enter');
    revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'eco: hola Ana desde Aló!'), chatAna, 15000), 'lo que mandas llega a la red (Ana contesta el eco)');
    const idAna = await a.evaluate(id => App._S.chats[id].mensajes.find(m => /Soy Ana/.test(m.texto)).id, chatAna);
    await opciones(a, idAna);
    revisar(await a.isVisible('.menu-msj'), 'el menú del mensaje se abre (reacciones y responder)');
    await a.click('.menu-msj [data-r="👍"]');
    revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'vi tu reacción 👍'), chatAna, 15000), 'tu reacción 👍 llega a la red');
    await opciones(a, idAna);
    await a.click('.menu-msj [data-m="responder"]');
    revisar(await a.isVisible('#pChat .c-responde'), 'aparece «Respondiendo a…» arriba del cuadro de texto');
    await a.fill('#pChat textarea', 'te respondo'); await a.keyboard.press('Enter');
    revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'te respondo' && m.responde && /^\$/.test(m.id)), chatAna, 10000), 'la respuesta sale con su cita (m.in_reply_to)');
    revisar(await hasta(a, () => [...document.querySelectorAll('#pChat .burbuja')].some(x => x.querySelector('.m-resp') && /te respondo/.test(x.textContent))), 'la respuesta se ve con la cita encima');
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mP8z8DwnwEIGJmgAiABADgYBALwCfGyAAAAAElFTkSuQmCC', 'base64');
    await a.setInputFiles('#pChat .c-archivo', { name: 'mi-foto.png', mimeType: 'image/png', buffer: png });
    revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'eco: mi-foto.png'), chatAna, 15000), 'mandas una foto: sube al servidor y llega a la red');
    revisar(await a.evaluate(id => App._S.chats[id].mensajes.some(m => m.de === 'yo' && m.media && m.media.tipo === 'imagen' && /^\$/.test(m.id)), chatAna), 'tu foto queda en el chat como enviada');
    const mio = await a.evaluate(id => App._S.chats[id].mensajes.find(m => m.texto === 'hola Ana desde Aló!').id, chatAna);
    a.once('dialog', d => d.accept());
    await a.waitForTimeout(600); /* el mensaje que acaba de llegar termina de acomodarse */
    await opciones(a, mio);
    await a.click('.menu-msj [data-m="borrar"]');
    revisar(await hasta(a, (x) => App._S.chats[x[0]].mensajes.some(m => m.id === x[1] && m.borrado), [chatAna, mio], 10000), 'borras tu mensaje para todos');
    await a.waitForTimeout(400);
    revisar(await a.evaluate(() => [...document.querySelectorAll('#pChat .grupo')].every(g => getComputedStyle(g).opacity === '1')), 'al actualizarse el chat, los mensajes no vuelven a aparecer con animación (sin parpadeo)');
    await a.screenshot({ path: OUT + 'p5-chat-acciones.png' });
    await pruebas07(a, chatAna);
    fs.writeFileSync(OUT + 'historias.json', JSON.stringify(await a.evaluate(() => Object.values(App._S.contactos).filter(c => c.historias && c.historias.length).map(c => ({ id: c.id, nombre: c.nombre, h: c.historias.map(h => ({ id: h.id, foto: !!h.foto, mxc: h.mxc, texto: h.texto })) }))), null, 1));
    fs.writeFileSync(OUT + 'mensajes-ana.json', JSON.stringify(await a.evaluate(id => App._S.chats[id].mensajes.map(m => ({ id: m.id, de: m.de, texto: m.texto, tipo: m.tipo, media: m.media && m.media.tipo, aviso: m.aviso, responde: m.responde })), chatAna), null, 1));
    if (process.env.DEPURAR) console.log('DEPURAR', await a.evaluate(() => {
      const caja = document.querySelector('#pChat .c-msjs'), r = caja.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const cadena = []; let x = el;
      while (x && x !== document.body) { const cs = getComputedStyle(x); cadena.push((x.id ? '#' + x.id : '') + '.' + [...x.classList].join('.') + ' op=' + cs.opacity + ' fil=' + cs.filter + ' bg=' + cs.backgroundColor); x = x.parentElement; }
      return JSON.stringify({ menus: document.querySelectorAll('.menu').length, visor: document.querySelectorAll('.visor-foto,.visor').length, cadena }, null, 1);
    }));

    /* después de recargar: todo sigue igual (lo trae el servidor) */
    await a.reload(); await a.waitForTimeout(1500);
    /* al abrir, cada chat trae solo lo último: «Ver mensajes anteriores» pide lo viejo al servidor (0.7.3) */
    await hasta(a, id => !!App._S.chats[id] && !!document.querySelector(`#items .fila[data-chat="${id}"]`), chatAna, 15000);
    await a.click(`#items .fila[data-chat="${chatAna}"]`);
    const antesViejos = await a.evaluate(id => App._S.chats[id].mensajes.length, chatAna);
    revisar(await hasta(a, () => !!document.querySelector('#pChat [data-anteriores="servidor"]'), null, 8000), '0.7.3: el chat largo muestra «Ver mensajes anteriores»');
    for (let i = 0; i < 6 && await a.isVisible('#pChat [data-anteriores="servidor"]'); i++) { await a.click('#pChat [data-anteriores="servidor"]'); await a.waitForTimeout(700); }
    revisar(await a.evaluate(x => App._S.chats[x[0]].mensajes.length > x[1] && App._S.chats[x[0]].mensajes.some(m => /Soy Ana/.test(m.texto)), [chatAna, antesViejos]), '0.7.3: «Ver mensajes anteriores» trae lo viejo desde el servidor (hasta el primer mensaje de Ana)');
    revisar(await hasta(a, () => Object.values(App._S.chats).some(ch => ch.mensajes.some(m => /editado/.test(m.texto) && m.editado)), null, 15000), 'después de recargar, la edición sigue');
    revisar(await a.evaluate(() => Object.values(App._S.chats).some(ch => ch.mensajes.some(m => m.borrado)) && Object.values(App._S.chats).some(ch => ch.mensajes.some(m => m.reacciones && Object.keys(m.reacciones).length))), 'después de recargar, los borrados y las reacciones siguen');
    revisar(await hasta(a, () => { const ch = Object.values(App._S.chats).find(x => (App._S.contactos[x.contacto] || {}).nombre === 'Ana Prueba'); return ch && ch.fijado; }, null, 10000), 'después de recargar, Ana sigue fijada (lo guarda el servidor)');
    revisar(await a.evaluate(() => { const ch = Object.values(App._S.chats).find(x => (App._S.contactos[x.contacto] || {}).nombre === 'Dani Silenciado'); return ch && ch.silenciado; }), 'después de recargar, Dani sigue silenciado');
    revisar(await a.evaluate(() => Object.values(App._S.chats).some(x => (App._S.contactos[x.contacto] || {}).nombre === 'Ana Prueba' && x.mensajes.some(m => m.texto === 'te respondo bien' && m.editado))), 'después de recargar, tu mensaje editado sigue editado');

    /* Cuentas: la red conectada aparece como conectada */
    await a.click('#orbe'); await a.click('.inicio [data-m="cuentas"]');
    revisar(await hasta(a, () => /Conectado como vicho/.test((document.querySelector('#ctaPuentes') || {}).textContent || ''), null, 10000), 'Cuentas conectadas muestra «Conectado como vicho»');
    revisar(await hasta(a, () => /ALO-PUEN-TE22/.test((document.querySelector('#ctaInvitar') || {}).textContent || ''), null, 6000), 'el dueño del servidor ve el código para invitar amigos');
    await a.screenshot({ path: OUT + 'p6-cuentas.png' });

    /* WhatsApp de verdad (si está el puente): el QR que dibuja la app es el que entrega WhatsApp */
    if (fs.existsSync(path.join(PUENTES, 'mautrix-whatsapp'))) {
      await a.evaluate(() => Puentes.asistente('wa'));
      const qr = await hasta(a, () => !!document.querySelector('.ventana[data-id="conectar-wa"] .pt-qr svg'), null, 60000);
      revisar(qr, 'WhatsApp: el asistente muestra el QR para vincular');
      if (qr) {
        await a.screenshot({ path: OUT + 'p7-whatsapp-qr.png' });
        const el = await a.$('.ventana[data-id="conectar-wa"] .pt-qr svg');
        await el.screenshot({ path: OUT + 'p7-qr-solo.png' });
        fs.writeFileSync(OUT + 'p7-qr-esperado.txt', await a.evaluate(() => document.querySelector('.ventana[data-id="conectar-wa"] .pt-qr svg').getAttribute('aria-label')));
      }
      await a.evaluate(() => Ventanas.cerrar('conectar-wa'));
    } else console.log('(sin mautrix-whatsapp en la carpeta de puentes: se salta el QR de verdad)');

    revisar(errores.length === 0, 'sin errores en la consola' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  } catch (e) {
    revisar(false, 'la prueba se cayó: ' + e.message);
    await a.screenshot({ path: OUT + 'p-error.png' }).catch(() => {});
  }
  await b.close();
  proceso.kill();
  console.log('\n' + (fallas.length ? fallas.length + ' FALLAS' : 'TODO BIEN') + ' · capturas en ' + OUT);
  process.exit(fallas.length ? 1 : 0);
})();
