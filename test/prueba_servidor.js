// Prueba de punta a punta del servidor de Aló! con dos personas: Vicente en el PC (la app de GitHub Pages, eligiendo
// el servidor a mano) y Cami en el celu (la app que sirve el propio servidor). Crean cuentas con código de invitación,
// chatean, ven "escribiendo…", el zumbido, el estado y el nombre, y todo sobrevive a reiniciar el servidor.
// Uso: bash scripts/empaquetar.sh servidor ; python3 -m http.server 8731 & ; node test/prueba_servidor.js
// Variables: ALO (app sin servidor fijo, por defecto http://localhost:8731/), ALO_SERVIDOR (binario), SALIDA (capturas).
const { chromium, devices } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const OUT = (process.env.SALIDA || os.tmpdir()) + '/';
const APP = process.env.ALO || 'http://localhost:8731/';
const BIN = process.env.ALO_SERVIDOR || path.join(__dirname, '..', 'servidor', 'AloServidor');
const PUERTO = 8099, SRV = 'http://localhost:' + PUERTO + '/';
const CODIGO = 'ALO-PRUE-BA22';
const fallas = [];
const revisar = (ok, que) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + que); if (!ok) fallas.push(que); };
const espera = ms => new Promise(r => setTimeout(r, ms));
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'alo-srv-'));
fs.writeFileSync(path.join(datos, 'config.json'), JSON.stringify({ nombre_servidor: 'alo', puerto: PUERTO, invitacion: CODIGO }));
let proceso = null;
/* el correo de prueba (IMAP + SMTP con su propio certificado): test/correo-prueba */
const CORREO_BIN = path.join(__dirname, 'correo-prueba', 'bin', 'correo-prueba'), correoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alo-correo-'));
let correoProc = null;
if (fs.existsSync(CORREO_BIN)) correoProc = spawn(CORREO_BIN, [correoDir], { stdio: 'ignore' });
async function encender() {
  proceso = spawn(BIN, ['-datos', datos], { stdio: ['ignore', 'pipe', 'pipe'], env: Object.assign({}, process.env, { ALO_CORREO_CA: path.join(correoDir, 'ca.pem') }) });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(SRV + '_matrix/client/versions')).ok) return; } catch (e) { /* todavía no */ } await espera(100); }
  throw new Error('el servidor no encendió');
}
async function apagar() { if (proceso) { proceso.kill(); await new Promise(r => proceso.once('exit', r)); proceso = null; } }
const hasta = async (p, fn, arg, ms = 8000) => { try { await p.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
/* desde la 0.6, la primera vez sale "Conecta tus mensajerías": se cierra con «Después», como lo haría una persona */
async function cerrarBienvenida(p, quien) {
  const salio = await hasta(p, () => !!document.querySelector('#ptDespues'), null, 6000);
  revisar(salio, quien + ': aparece la bienvenida «Conecta tus mensajerías»');
  if (salio) { await p.click('#ptDespues'); await p.waitForTimeout(300); }
}

(async () => {
  await encender();
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const errores = [];
  const hook = (p, quien) => {
    p.on('console', m => { if (m.type() === 'error' && !/status of (401|403|404|429)|ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET/.test(m.text())) errores.push(quien + ': ' + m.text()); });
    p.on('pageerror', e => errores.push(quien + ' PAGEERROR: ' + e.message));
  };

  /* Vicente, en el PC: la app sin servidor fijo; conecta el servidor a mano y crea su cuenta */
  const ca = await b.newContext({ viewport: { width: 1366, height: 800 } }); const a = await ca.newPage(); hook(a, 'PC');
  await a.goto(APP + '?v=' + Date.now()); await a.waitForTimeout(600);
  revisar((await a.textContent('.lg-servidor')).includes('Sin servidor'), 'PC: sin servidor elegido, la cuenta es local');
  await a.click('#lgSrvCambiar'); await a.fill('#lgSrvInput', 'localhost:' + PUERTO); await a.click('#lgSrvForm button[type=submit]');
  revisar(await hasta(a, () => document.querySelector('#lgLuz') && document.querySelector('#lgLuz').dataset.luz === 'ok'), 'PC: la luz del servidor se pone verde');
  await a.click('#lgModo');
  await a.fill('#lgNombre', 'vicente'); await a.fill('#lgClave', 'clave-vicente'); await a.fill('#lgClave2', 'clave-vicente'); await a.fill('#lgInvitacion', 'ALO-MALO-0000');
  await a.click('.lg-crear'); await a.waitForTimeout(800);
  revisar((await a.textContent('.lg-error')).includes('invitación'), 'PC: con un código de invitación malo no crea la cuenta');
  await a.fill('#lgInvitacion', CODIGO.toLowerCase()); await a.click('.lg-crear');
  revisar(await hasta(a, () => !document.querySelector('#app').hidden && document.querySelector('[data-nuevo-chat]'), null, 10000), 'PC: crea la cuenta, entra y aparece «Nuevo chat»');
  revisar(await a.evaluate(() => App._S.cuenta.modo === 'servidor' && App._S.cuenta.usuario === '@vicente:alo' && !App._S.prefs.demo), 'PC: cuenta del servidor (@vicente:alo), sin chats de muestra');
  await cerrarBienvenida(a, 'PC');
  await a.screenshot({ path: OUT + 's1-pc-entro.png' });

  /* Cami, en el celu: abre la app que sirve el servidor (ya viene conectada) y crea su cuenta */
  const cb = await b.newContext({ ...devices['Pixel 7'] }); const c = await cb.newPage(); hook(c, 'celu');
  await c.goto(SRV + '?v=' + Date.now()); await c.waitForTimeout(600);
  revisar((await c.textContent('.lg-servidor')).includes('localhost:' + PUERTO) && !(await c.$('#lgSrvCambiar')), 'celu: la app del servidor ya viene conectada a él');
  await c.screenshot({ path: OUT + 's2-celu-login.png' });
  await c.click('#lgModo');
  await c.fill('#lgNombre', 'cami'); await c.fill('#lgClave', 'clave-cami'); await c.fill('#lgClave2', 'clave-cami'); await c.fill('#lgInvitacion', CODIGO);
  await c.click('.lg-crear');
  revisar(await hasta(c, () => !document.querySelector('#app').hidden, null, 10000), 'celu: Cami crea su cuenta y entra');
  await cerrarBienvenida(c, 'celu');
  await c.click('#orbe'); await c.click('.inicio [data-est="ocupado"]'); await c.waitForTimeout(300);

  /* Vicente busca a Cami y le escribe */
  await a.click('[data-nuevo-chat]'); await a.waitForSelector('#ncBuscar');
  await a.fill('#ncBuscar', 'cam');
  revisar(await hasta(a, () => !!document.querySelector('.nc-persona[data-u="@cami:alo"]')), 'PC: «Nuevo chat» encuentra a Cami');
  await a.screenshot({ path: OUT + 's3-nuevo-chat.png' });
  await a.click('.nc-persona[data-u="@cami:alo"]');
  revisar(await hasta(a, () => App._S.actual && App._S.actual.startsWith('mx:') && document.querySelector('.p-chat textarea')), 'PC: se abre el chat con Cami');
  await a.fill('.p-chat textarea', 'Hola Cami! (y)'); await a.keyboard.press('Enter');
  revisar(await hasta(c, () => Object.values(App._S.chats).some(ch => ch.con === 'matrix' && ch.mensajes.some(m => m.texto === 'Hola Cami! 👍')), null, 10000), 'celu: le llega el mensaje (y el atajo ya llegó como 👍)');
  revisar(await c.evaluate(() => Object.values(App._S.chats).some(ch => ch.con === 'matrix' && ch.noLeidos > 0)), 'celu: el chat nuevo aparece como no leído');
  await c.screenshot({ path: OUT + 's4-celu-llego.png' });
  await c.click('.fila[data-chat^="mx:"]'); await c.waitForTimeout(500);
  revisar(await c.evaluate(() => [...document.querySelectorAll('.p-chat .burbuja')].some(x => x.textContent.includes('Hola Cami!'))), 'celu: Cami abre el chat y ve el mensaje');
  revisar(await c.evaluate(() => Math.abs(document.querySelector('#pChat').getBoundingClientRect().height - innerHeight) < 2), 'celu: el chat abierto ocupa toda la pantalla');

  /* escribiendo…, respuesta, zumbido */
  await a.type('.p-chat textarea', 'Te cuento');
  revisar(await hasta(c, () => /escribiendo/.test(document.querySelector('.p-chat .escribiendo').textContent), null, 6000), 'celu: ve «Vicente está escribiendo…»');
  await a.fill('.p-chat textarea', '');
  await c.fill('.p-chat textarea', 'Holaa :)'); await c.click('.p-chat .orbe-enviar');
  revisar(await hasta(a, () => [...document.querySelectorAll('.p-chat .burbuja')].some(x => x.textContent.includes('Holaa 🙂'))), 'PC: le llega la respuesta de Cami al tiro');
  await c.click('.p-chat [data-a=zumbido]');
  revisar(await hasta(a, () => !!document.querySelector('#pChat.temblor'), null, 6000), 'PC: el zumbido de Cami hace temblar el chat');
  revisar(await hasta(a, () => Object.values(App._S.contactos).some(x => x.usuario === '@cami:alo' && x.estado === 'ocupado'), null, 6000), 'PC: ve a Cami como Ocupada (el estado viaja por el servidor)');
  await a.screenshot({ path: OUT + 's5-pc-chat.png' });

  /* 0.7.6: personalizar el chat en un equipo se guarda en el servidor (así aparece en los demás) */
  await a.evaluate(() => { const id = App._S.actual; App.accionChat(id, 'personalizar'); });
  await a.waitForSelector('#pzMuestra'); await a.click('[data-fondo="aurora"]'); await a.click('#pzGuardar'); await espera(500);
  revisar(await a.evaluate(async () => { const ch = App._S.chats[App._S.actual], s = Matrix.sesion(); const d = await Matrix.alo('GET', '/_matrix/client/v3/user/' + encodeURIComponent(s.usuario) + '/rooms/' + encodeURIComponent(ch.id.slice(3)) + '/account_data/cl.alo.aspecto'); return d.fondo === 'aurora' && document.querySelector('#pChat').classList.contains('con-fondo'); }), '0.7.6: el fondo del chat queda en tu servidor y te sigue a tus otros equipos');
  /* 0.7.5: llamada Aló! a Aló! (WebRTC; las señales van por el servidor) con video */
  await a.click('.p-chat [data-a="video"]');
  revisar(await hasta(c, () => !!document.querySelector('.llamada [data-ll="contestar"]'), null, 10000), '0.7.5: a Cami le suena la videollamada de Vicente (Aló! a Aló!)');
  await c.click('.llamada [data-ll="contestar"]');
  const conectada = p => hasta(p, () => { const r = Llamadas.rtc(); return !!r && r.pc.connectionState === 'connected' && /En llamada/.test(document.querySelector('#llEstado').textContent); }, null, 20000);
  revisar(await conectada(a) && await conectada(c), '0.7.5: la llamada se conecta en los dos (WebRTC directo)');
  const llegan = p => p.evaluate(async () => { await new Promise(r => setTimeout(r, 1500)); const s = await Llamadas.rtc().pc.getStats(); let au = 0, vi = 0; s.forEach(x => { if (x.type === 'inbound-rtp') { if (x.kind === 'audio') au += x.bytesReceived || 0; else vi += x.bytesReceived || 0; } }); return au > 1000 && vi > 1000; });
  revisar(await llegan(a) && await llegan(c), '0.7.5: llegan la voz y el video de los dos lados');
  await c.screenshot({ path: OUT + 's5b-videollamada-alo.png' });
  await a.click('.llamada [data-ll="colgar"]');
  revisar(await hasta(c, () => !document.querySelector('.ventana[data-id="llamada"]') && !Llamadas.rtc(), null, 10000), '0.7.5: Vicente cuelga y a Cami se le cierra la llamada');

  /* el nombre para mostrar viaja */
  await a.click('#orbe'); await a.click('.inicio [data-m="yo"]'); await a.fill('#miNombre', 'Vicente G.'); await a.waitForTimeout(1200);
  revisar(await hasta(c, () => Object.values(App._S.contactos).some(x => x.usuario === '@vicente:alo' && x.nombre === 'Vicente G.'), null, 8000), 'celu: ve el nombre nuevo de Vicente');
  await a.keyboard.press('Escape');
  await c.screenshot({ path: OUT + 's6-celu-chat.png' });

  /* salir, clave mala, clave buena; y reiniciar el servidor no borra nada */
  await a.click('#orbe'); await a.click('.inicio [data-m="salir"]'); await a.waitForSelector('#lgClave');
  await a.fill('#lgNombre', 'vicente'); await a.fill('#lgClave', 'clave-mala'); await a.click('.flecha'); await a.waitForTimeout(800);
  revisar((await a.textContent('.lg-error')).includes('incorrectos'), 'PC: con la contraseña mala no entra');
  await apagar(); await encender();
  await a.fill('#lgClave', 'clave-vicente'); await a.click('.flecha');
  revisar(await hasta(a, () => !document.querySelector('#app').hidden && Object.values(App._S.chats).some(ch => ch.con === 'matrix' && ch.mensajes.some(m => (m.texto || '').includes('Holaa'))), null, 12000), 'PC: después de reiniciar el servidor entra y sus chats siguen ahí');
  revisar(await c.evaluate(async () => { for (let i = 0; i < 40; i++) { if (/^Conectado/.test((App._S.conectores.matrix || {}).texto || '')) return true; await new Promise(r => setTimeout(r, 250)); } return false; }), 'celu: se reconecta solo cuando el servidor vuelve');

  /* la APK, simulada: la app sale de http://localhost/ (desde 0.7.5, como en Android: sale de adentro de la APK)
     y le habla al servidor por la IP de la red, igual que el celu. */
  const ip = Object.values(os.networkInterfaces()).flat().find(x => x && x.family === 'IPv4' && !x.internal);
  if (ip) {
    const b2 = await chromium.launch();
    const cx = await b2.newContext({ ...devices['Pixel 7'] });
    const RAIZ = path.join(__dirname, '..');
    await cx.route('http://localhost/**', ruta => {
      const u = new URL(ruta.request().url());
      let f = u.pathname === '/' ? '/index.html' : u.pathname;
      if (f === '/alo-config.js') return ruta.fulfill({ contentType: 'text/javascript', body: 'window.ALO_CONFIG=Object.assign(window.ALO_CONFIG||{},{nativo:"android",version:"prueba"});' });
      const archivo = path.join(RAIZ, f);
      if (!archivo.startsWith(RAIZ) || !fs.existsSync(archivo)) return ruta.fulfill({ status: 404, body: 'no' });
      const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
      return ruta.fulfill({ contentType: tipos[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(archivo) });
    });
    /* lo nativo de los avisos (ServicioAvisos.java), anotado para mirar qué le pide la app */
    await cx.addInitScript(() => { window.pedidos = []; window.sala1 = ''; window.AloAndroid = { version: () => '99.0.0', avisos: j => { window.pedidos.push(JSON.parse(j)); }, avisosEstado: () => '{"permiso":true,"bateria":false}', avisosAjustes: q => { window.ajuste = q; }, salaPendiente: () => { const s = window.sala1; window.sala1 = ''; return s; } }; });
    const x = await cx.newPage(); hook(x, 'APK');
    await x.goto('http://localhost/index.html'); await x.waitForTimeout(600);
    revisar(await x.evaluate(() => window.isSecureContext && Llamadas.disponible()), 'APK (0.7.5): la app es un origen seguro: hay micrófono y cámara para llamar desde el celu');
    revisar(!(await x.$('.lg-descargas')), 'APK: no ofrece descargar la app (ya está instalada)');
    await x.click('#lgSrvCambiar'); await x.fill('#lgSrvInput', ip.address + ':' + PUERTO); await x.click('#lgSrvForm button[type=submit]');
    revisar(await hasta(x, () => document.querySelector('#lgLuz').dataset.luz === 'ok'), 'APK: llega al servidor por la IP de la red (' + ip.address + ')');
    await x.click('#lgModo');
    await x.fill('#lgNombre', 'juana'); await x.fill('#lgClave', 'clave-juana'); await x.fill('#lgClave2', 'clave-juana'); await x.fill('#lgInvitacion', CODIGO);
    await x.click('.lg-crear');
    revisar(await hasta(x, () => !document.querySelector('#app').hidden && document.querySelector('[data-nuevo-chat]'), null, 10000), 'APK: crea su cuenta y entra');
    await cerrarBienvenida(x, 'APK');
    await x.click('[data-nuevo-chat]'); await x.fill('#ncBuscar', 'vicente');
    await x.click('.nc-persona[data-u="@vicente:alo"]'); /* a él: la lista parte con todos, y tocar «el primero» a veces era otra persona */
    await hasta(x, () => document.querySelector('.p-chat textarea'));
    await x.fill('.p-chat textarea', 'Hola desde la APK'); await x.click('.p-chat .orbe-enviar');
    revisar(await hasta(a, () => Object.values(App._S.chats).some(ch => ch.mensajes.some(m => m.texto === 'Hola desde la APK')), null, 10000), 'PC: le llega el mensaje que mandó la APK');
    revisar(await x.evaluate(() => typeof window.AloAtras === 'function' && window.AloAtras() === true && !document.querySelector('#app').classList.contains('en-chat')), 'APK: el botón atrás de Android cierra el chat');
    await x.screenshot({ path: OUT + 's7-apk.png' });
    /* 0.8.1 · avisos con Aló! cerrado */
    const av = await x.evaluate(() => window.pedidos[window.pedidos.length - 1]);
    revisar(av && av.si && av.hs === 'http://' + ip.address + ':' + PUERTO && av.token && av.dispositivo && av.oculto === false, '0.8.1: APK: al entrar, el celu queda atento a tu servidor (avisos con la app cerrada)');
    await x.evaluate(() => { window.sala1 = Object.keys(App._S.chats).find(k => /^mx:/.test(k)).slice(3); window.AloAbrirSala(); });
    revisar(await hasta(x, () => document.querySelector('#app').classList.contains('en-chat') && /^mx:/.test(App._S.actual)), '0.8.1: APK: tocar un aviso abre ese chat');
    await x.evaluate(() => window.AloAtras());
    await x.click('#orbe'); await x.click('.inicio [data-m="opciones"]'); await x.waitForSelector('#opAvisosCelu');
    await x.click('#opAvisosFalta [data-av="bateria"]');
    revisar(await x.evaluate(() => window.ajuste === 'bateria'), '0.8.1: APK: si el ahorro de batería los puede cortar, lo dice y te lleva al ajuste');
    await x.locator('#opAvisosCelu').scrollIntoViewIfNeeded(); await x.screenshot({ path: OUT + 's7b-avisos.png' });
    await x.click('#opAvisosCelu');
    revisar(await x.evaluate(() => window.pedidos[window.pedidos.length - 1].si === false && !window.pedidos[window.pedidos.length - 1].token), '0.8.1: APK: se apagan en Opciones, y ahí se olvida tu sesión');
    await x.evaluate(() => Ventanas.cerrarTodas());
    await b2.close();
  } else revisar(false, 'APK: no hay una IP de red para probar');

  /* 0.7.4: entrar en otro equipo (el celu) con un código del PC, sin contraseña, y con los mismos chats */
  await a.click('#orbe'); await a.click('.inicio [data-m="vincular"]');
  revisar(await hasta(a, () => /^\d{3}\d{3}$/.test((document.querySelector('.vc-codigo') || {}).textContent || ''), null, 8000), '0.7.4: «Conectar mi celu» muestra un código de 6 números');
  const codigoPc = await a.evaluate(() => document.querySelector('.vc-codigo').textContent);
  await a.screenshot({ path: OUT + 's8-codigo.png' });
  const b3 = await chromium.launch(), y = await (await b3.newContext({ ...devices['Pixel 7'] })).newPage(); hook(y, 'Celu2');
  await y.goto(APP); await y.waitForTimeout(500);
  await y.click('#lgSrvCambiar'); await y.fill('#lgSrvInput', 'localhost:' + PUERTO); await y.click('#lgSrvForm button[type=submit]');
  await hasta(y, () => document.querySelector('#lgLuz').dataset.luz === 'ok');
  await y.click('#lgCodigoBtn');
  await y.fill('#lgCodigo', '000000'); await y.click('.lg-fila-codigo .flecha');
  revisar(await hasta(y, () => /código no sirve|vencido|venció/i.test(document.querySelector('.lg-error').textContent), null, 6000), '0.7.4: un código malo no entra (y lo dice)');
  await y.fill('#lgCodigo', codigoPc); await y.click('.lg-fila-codigo .flecha');
  revisar(await hasta(y, () => !document.querySelector('#app').hidden, null, 10000), '0.7.4: con el código del PC entra sin contraseña');
  revisar(await y.evaluate(() => /^@vicente:/.test(Matrix.sesion().usuario)), '0.7.4: entra con la MISMA cuenta del PC');
  revisar(await hasta(y, () => Object.values(App._S.chats).some(ch => ch.mensajes.some(m => m.texto === 'Hola desde la APK')), null, 10000), '0.7.4: y ve los mismos chats');
  const reuso = await y.evaluate(async c => { try { await fetch(Matrix.sesion().hs + '/_alo/vincular/entrar', { method: 'POST', body: JSON.stringify({ codigo: c }) }).then(r => { if (!r.ok) throw new Error(r.status); }); return 'entró'; } catch (e) { return 'no'; } }, codigoPc);
  revisar(reuso === 'no', '0.7.4: el código sirve una sola vez');
  await y.screenshot({ path: OUT + 's9-celu-con-codigo.png' });
  await b3.close();

  /* 0.7.4: correo de verdad (IMAP/SMTP): agregar la cuenta, leer, bajar el adjunto y responder */
  if (correoProc && fs.existsSync(path.join(correoDir, 'puertos.json'))) {
    const pc = JSON.parse(fs.readFileSync(path.join(correoDir, 'puertos.json'), 'utf8'));
    await a.evaluate(() => { Ventanas.cerrarTodas(); });
    await a.click('.a-item[data-f="mail"]');
    revisar(await hasta(a, () => !!document.querySelector('[data-correo="cuentas"]'), null, 6000), '0.7.4: el Correo está a mano aunque no haya correos, con «Cuentas de correo»');
    await a.click('[data-correo="cuentas"]');
    await a.fill('#ccCorreo', 'username@localhost'); await a.fill('#ccClave', 'password');
    await a.click('.cc-form details summary');
    await a.fill('#ccImap', 'localhost:' + pc.imap); await a.fill('#ccSmtp', 'localhost:' + pc.smtp); await a.fill('#ccLogin', 'username');
    await a.click('#ccAgregar');
    revisar(await hasta(a, () => Object.values(App._S.chats).some(ch => ch.con === 'correo' && /crónica/.test((ch.mensajes[0] || {}).asunto || '')), null, 20000), '0.7.4: agrega la cuenta y llegan los correos de verdad (asunto con tilde)');
    await a.screenshot({ path: OUT + 's10-cuentas-correo.png' });
    await a.evaluate(() => Ventanas.cerrarTodas());
    const idPauta = await a.evaluate(() => Object.values(App._S.chats).find(ch => ch.con === 'correo' && /crónica/.test(ch.mensajes[0].asunto)).id);
    await a.click(`#items [data-chat="${idPauta}"]`);
    revisar(await hasta(a, () => /se entrega el viernes/.test((document.querySelector('.hm-cuerpo') || {}).textContent || '') && /pauta\.txt/.test(document.querySelector('.hm-adjuntos').textContent), null, 8000), '0.7.4: se lee el correo con su adjunto');
    const [bajada] = await Promise.all([a.waitForEvent('download', { timeout: 10000 }).catch(() => null), a.click('.hm-adjuntos [data-adj]')]);
    revisar(!!bajada && bajada.suggestedFilename() === 'pauta.txt', '0.7.4: el adjunto se baja de verdad');
    await a.screenshot({ path: OUT + 's11-correo.png' });
    await a.click('[data-hm="responder"]');
    await a.waitForSelector('#hmDe');
    await a.fill('#hmTexto', 'Gracias profe, el viernes la mando.');
    await a.click('#hmEnviar');
    let mandado = '';
    for (let i = 0; i < 40 && !/Re:[ _]Pauta/.test(mandado); i++) { await espera(250); try { mandado = fs.readFileSync(path.join(correoDir, 'enviados.txt'), 'utf8'); } catch (e) { /* todavía no */ } }
    revisar(/Re:[ _]Pauta/.test(mandado) && /In-Reply-To: <pauta@uc\.cl>/.test(mandado) && /el viernes la mando/.test(mandado), '0.7.4: la respuesta sale de verdad por SMTP (con In-Reply-To)');
    /* 0.7.6: reenviar manda el adjunto de verdad (antes lo mostraba y no lo mandaba) */
    await a.evaluate(() => Ventanas.cerrarTodas());
    await a.click(`#items [data-chat="${idPauta}"]`); await a.click('[data-hm="reenviar"]'); await a.waitForSelector('#hmDe');
    await a.fill('#hmPara', 'cami@uc.cl'); await a.click('#hmEnviar');
    for (let i = 0; i < 40 && !/cami@uc\.cl/.test(mandado); i++) { await espera(250); mandado = fs.readFileSync(path.join(correoDir, 'enviados.txt'), 'utf8'); }
    const fwd = mandado.slice(mandado.indexOf('cami@uc.cl'));
    revisar(/pauta\.txt/.test(fwd) && fwd.includes(Buffer.from('pauta de prueba').toString('base64').slice(0, 16)), '0.7.6: reenviar un correo manda su adjunto de verdad');
    /* 0.7.6: el correo con su diseño, sin scripts, sin avisarle a nadie que lo abriste */
    const espia = []; a.on('request', q => { if (/espia\.example/.test(q.url())) espia.push(q.url()); });
    const idBol = await a.evaluate(() => Object.values(App._S.chats).find(ch => ch.con === 'correo' && /Boletin/.test(ch.mensajes[0].asunto)).id);
    await a.click(`#items [data-chat="${idBol}"]`);
    revisar(await hasta(a, () => { const f = document.querySelector('.hm-marco'), d = f && f.contentDocument; return d && d.querySelector('#titulo') && f.clientHeight > 150; }, null, 10000), '0.7.6: el correo se ve con su diseño (HTML en su hoja, con el alto justo)');
    revisar(await a.evaluate(() => { const d = document.querySelector('.hm-marco').contentDocument; return d.querySelector('img[src^="data:"]').naturalWidth === 1 && !d.querySelector('script') && !d.querySelector('[onclick]') && !/HACKEADO/.test(document.title); }), '0.7.6: las imágenes de adentro se ven y los scripts del correo no corren');
    revisar(!espia.length && await a.isVisible('.hm-bloq'), '0.7.6: la imagen espía no se pide y Aló! avisa que la bloqueó');
    await a.screenshot({ path: OUT + 's12-correo-diseno.png' });
    await a.route('https://espia.example/**', r => r.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') }));
    await a.click('.hm-barra-marco [data-m="img"]'); await espera(600);
    revisar(espia.length === 1, '0.7.6: «Mostrar imágenes» las pide recién ahí');
    await hasta(a, () => { const d = document.querySelector('.hm-marco').contentDocument; return d && d.readyState === 'complete' && !!d.querySelector('#enlace'); }, null, 8000);
    await a.evaluate(() => { window._fuera = []; window.aloAbrirFuera = u => window._fuera.push(u); document.querySelector('.hm-marco').contentDocument.querySelector('#enlace').click(); });
    revisar(await a.evaluate(() => window._fuera[0] === 'https://biblioteca.example/libros'), '0.7.6: los enlaces del correo se abren afuera, en el navegador');
    await a.evaluate(() => { delete window.aloAbrirFuera; });
    revisar(await a.isVisible('[data-hm="responder-todos"]'), '0.7.6: «A todos» aparece cuando el correo le llegó a más gente');
    await a.click('[data-hm="responder-todos"]'); await a.waitForSelector('#hmPara');
    revisar(await a.evaluate(() => { const p = document.querySelector('#hmPara').value; return /biblio@uc\.cl/.test(p) && /otra@uc\.cl/.test(p) && !/username@localhost/.test(p); }), '0.7.6: «A todos» pone a los demás y no a ti');
    await a.evaluate(() => Ventanas.cerrarTodas());
    await a.click('.a-sub [data-carpeta="spam"]');
    revisar(await hasta(a, () => /Ganaste un auto/.test(document.querySelector('#items').textContent), null, 6000), '0.7.6: Spam muestra lo que hay en tu cuenta (antes salía vacío), desde el árbol');
  } else revisar(false, '0.7.4: falta el correo de prueba (cd test/correo-prueba && go build -o bin/correo-prueba .)');

  revisar(!errores.length, 'sin errores de consola' + (errores.length ? ':\n  ' + errores.join('\n  ') : ''));
  await b.close();
  if (correoProc) correoProc.kill();
  await apagar();
  fs.rmSync(datos, { recursive: true, force: true });
  console.log(fallas.length ? `\n${fallas.length} falla(s).` : '\nTodo verde.');
  process.exit(fallas.length ? 1 : 0);
})().catch(async e => { console.error(e); await apagar(); process.exit(1); });
