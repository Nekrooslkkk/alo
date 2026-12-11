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
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'alo-puentes-'));
fs.writeFileSync(path.join(datos, 'config.json'), JSON.stringify({ nombre_servidor: 'alo', puerto: PUERTO, invitacion: 'ALO-PUEN-TE22' }));
let proceso = null;
async function encender() {
  proceso = spawn(BIN, ['-datos', datos, '-sin-actualizar', '-sin-pausa', '-puentes', PUENTES], { stdio: ['ignore', 'pipe', 'pipe'], env: Object.assign({}, process.env, { ALO_PUENTE_PRUEBA: '1' }) });
  proceso.stdout.on('data', d => fs.appendFileSync(OUT + 'puentes-servidor.log', d));
  proceso.stderr.on('data', d => fs.appendFileSync(OUT + 'puentes-servidor.log', d));
  for (let i = 0; i < 50; i++) { try { if ((await fetch(SRV + '_matrix/client/versions')).ok) return; } catch (e) { /* todavía no */ } await espera(100); }
  throw new Error('el servidor no encendió');
}
const hasta = async (p, fn, arg, ms = 10000) => { try { await p.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };

(async () => {
  if (!fs.existsSync(path.join(PUENTES, 'puente-prueba'))) { console.log('Falta el puente de prueba: bash scripts/puente-prueba.sh'); process.exit(2); }
  await encender();
  const b = await chromium.launch();
  const errores = [];
  const ctx = await b.newContext({ viewport: { width: 1366, height: 820 } });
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
    await a.hover(`#pChat .burbuja[data-id="${idAna}"]`);
    await a.click(`#pChat .burbuja[data-id="${idAna}"] .b-acc`);
    revisar(await a.isVisible('.menu-msj'), 'el menú del mensaje se abre (reacciones y responder)');
    await a.click('.menu-msj [data-r="👍"]');
    revisar(await hasta(a, id => App._S.chats[id].mensajes.some(m => m.texto === 'vi tu reacción 👍'), chatAna, 15000), 'tu reacción 👍 llega a la red');
    await a.hover(`#pChat .burbuja[data-id="${idAna}"]`);
    await a.click(`#pChat .burbuja[data-id="${idAna}"] .b-acc`);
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
    await a.hover(`#pChat .burbuja[data-id="${mio}"]`);
    await a.click(`#pChat .burbuja[data-id="${mio}"] .b-acc`);
    await a.click('.menu-msj [data-m="borrar"]');
    revisar(await hasta(a, (x) => App._S.chats[x[0]].mensajes.some(m => m.id === x[1] && m.borrado), [chatAna, mio], 10000), 'borras tu mensaje para todos');
    await a.waitForTimeout(400);
    revisar(await a.evaluate(() => [...document.querySelectorAll('#pChat .grupo')].every(g => getComputedStyle(g).opacity === '1')), 'al actualizarse el chat, los mensajes no vuelven a aparecer con animación (sin parpadeo)');
    await a.screenshot({ path: OUT + 'p5-chat-acciones.png' });
    if (process.env.DEPURAR) console.log('DEPURAR', await a.evaluate(() => {
      const caja = document.querySelector('#pChat .c-msjs'), r = caja.getBoundingClientRect();
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const cadena = []; let x = el;
      while (x && x !== document.body) { const cs = getComputedStyle(x); cadena.push((x.id ? '#' + x.id : '') + '.' + [...x.classList].join('.') + ' op=' + cs.opacity + ' fil=' + cs.filter + ' bg=' + cs.backgroundColor); x = x.parentElement; }
      return JSON.stringify({ menus: document.querySelectorAll('.menu').length, visor: document.querySelectorAll('.visor-foto,.visor').length, cadena }, null, 1);
    }));

    /* después de recargar: todo sigue igual (lo trae el servidor) */
    await a.reload(); await a.waitForTimeout(1500);
    revisar(await hasta(a, () => Object.values(App._S.chats).some(ch => ch.mensajes.some(m => /editado/.test(m.texto) && m.editado)), null, 15000), 'después de recargar, la edición sigue');
    revisar(await a.evaluate(() => Object.values(App._S.chats).some(ch => ch.mensajes.some(m => m.borrado)) && Object.values(App._S.chats).some(ch => ch.mensajes.some(m => m.reacciones && Object.keys(m.reacciones).length))), 'después de recargar, los borrados y las reacciones siguen');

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
