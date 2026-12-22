// Prueba de «entrar fácil» (0.7.7) de punta a punta, con el Servidor de Aló! de verdad:
//  · el PC: parte con el servidor apagado, se enciende solo, y se entra con un clic (sin contraseña);
//  · contraseña nueva sin acordarse de la vieja;
//  · el celu: encuentra el servidor solo, pide entrar, el PC pregunta con el mismo número, y entra;
//  · el servidor cambia de dirección: el celu lo encuentra de nuevo, y no le entrega la sesión a un impostor.
// Lo que en la vida real hacen Aló!.exe y la APK (ventana.go / Buscador.java) aquí lo hace esta prueba con los mismos datos.
// Uso: bash scripts/empaquetar.sh servidor ; python3 -m http.server 8731 & ; node test/prueba_entrada.js
const { chromium, devices } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const OUT = (process.env.SALIDA || os.tmpdir()) + '/', APP = process.env.ALO || 'http://localhost:8731/';
const BIN = process.env.ALO_SERVIDOR || path.join(__dirname, '..', 'servidor', 'AloServidor');
const PUERTO = 8141, SRV = 'http://localhost:' + PUERTO, datos = fs.mkdtempSync(path.join(os.tmpdir(), 'alo-entrada-'));
const fallas = [], errores = [], espera = ms => new Promise(r => setTimeout(r, ms));
const revisar = (ok, que) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + que); if (!ok) fallas.push(que); };
const hasta = (p, fn, arg, ms = 9000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
let srv = null;
const cfg = () => JSON.parse(fs.readFileSync(path.join(datos, 'config.json'), 'utf8'));
const estado = async () => { try { const r = await fetch(SRV + '/_matrix/client/versions'); const j = await r.json(); return r.ok ? { estado: 'listo' } : { estado: 'encendiendo', avance: j.avance }; } catch (e) { return { estado: srv ? 'encendiendo' : 'apagado' }; } };
const encender = () => { if (!srv) srv = spawn(BIN, ['-datos', datos, '-puerto', String(PUERTO), '-sin-actualizar'], { stdio: 'ignore' }); return true; };
const apagar = async () => { if (srv) { const s = srv; srv = null; s.kill(); await new Promise(r => s.once('exit', r)); } };
const listo = async () => { for (let i = 0; i < 80; i++) { if ((await estado()).estado === 'listo') return; await espera(100); } throw new Error('el servidor no encendió'); };
const admin = async (ruta, c) => { const r = await fetch(SRV + ruta, { method: 'POST', headers: { 'X-Alo-Admin': cfg().admin, 'Content-Type': 'application/json' }, body: JSON.stringify(c) }); return r.json(); };
(async () => {
  /* una cuenta con su contraseña (que «se olvida») y un amigo */
  encender(); await listo();
  const crear = async (u, clave) => { const c = { username: u, password: clave }, r = await (await fetch(SRV + '/_matrix/client/v3/register', { method: 'POST', body: JSON.stringify(c) })).json();
    return (await fetch(SRV + '/_matrix/client/v3/register', { method: 'POST', body: JSON.stringify(Object.assign(c, { auth: { type: 'm.login.registration_token', token: cfg().invitacion, session: r.session } })) })).json(); };
  await crear('vicente', 'laqueolvide'); await crear('cami', 'clavecami'); await apagar();

  const b = await chromium.launch(), hook = (p, q) => { p.on('pageerror', e => errores.push(q + ' PAGEERROR: ' + e.message)); };
  const pagina = async (ctx, conf, q) => { const c = await b.newContext(ctx); await c.route('**/alo-config.js*', r => r.fulfill({ contentType: 'text/javascript', body: 'window.ALO_CONFIG=' + JSON.stringify(conf) })); const p = await c.newPage(); hook(p, q); return p; };

  /* ---------- el PC ---------- */
  const pc = await pagina({ viewport: { width: 1280, height: 800 } }, { nativo: 'windows', servidor: SRV, servidorLocal: true }, 'PC');
  let encendio = 0, permiso = false;
  await pc.exposeFunction('aloServidor', estado);
  await pc.exposeFunction('aloEncenderServidor', () => { encendio++; return encender(); });
  await pc.exposeFunction('aloCuentasPC', () => admin('/_alo/admin/cuentas', {}));
  await pc.exposeFunction('aloEntrarPC', u => admin('/_alo/admin/entrar', { usuario: u }));
  await pc.exposeFunction('aloClaveNueva', (u, c) => admin('/_alo/admin/clave', { usuario: u, clave: c }));
  await pc.exposeFunction('aloRegistros', () => 'registro');
  await pc.exposeFunction('aloTraer', () => {});
  await pc.exposeFunction('aloCeluPuede', () => { pc.evaluate(x => window.AloCeluPuede(x), permiso).catch(() => {}); });
  await pc.exposeFunction('aloDejarCelu', () => { permiso = true; pc.evaluate(() => window.AloCeluListo(true)).catch(() => {}); });
  await pc.goto(APP + '?v=' + Date.now());
  revisar(await hasta(pc, () => /Encendiendo tu servidor/.test((document.querySelector('#lgFacil') || {}).textContent || '')), 'PC: con el servidor apagado dice «Encendiendo», no «no responde»');
  await pc.screenshot({ path: OUT + 'e1-encendiendo.png' });
  revisar(await hasta(pc, () => !!document.querySelector('.le-cuenta'), null, 15000) && encendio >= 1, 'PC: el servidor se prende solo y aparece tu cuenta');
  revisar(await pc.evaluate(() => /vicente/i.test(document.querySelector('.le-cuenta').textContent) && !document.querySelector('#lgClave') && !!document.querySelector('.le-otras .le-cuenta')), 'PC: primero la cuenta del dueño, sin pedir contraseña; las otras, aparte');
  await pc.screenshot({ path: OUT + 'e2-pc.png' });
  await pc.click('.le-cuenta');
  revisar(await hasta(pc, () => !!document.querySelector('#app:not([hidden]) .barra') && Matrix.sesion() && Matrix.sesion().usuario === '@vicente:alo' && Matrix.listo(), null, 12000), 'PC: un clic y estás adentro');
  await pc.reload();
  revisar(await hasta(pc, () => !!document.querySelector('#app:not([hidden]) .barra') && Matrix.listo(), null, 12000), 'PC: la próxima vez entra directo');

  /* ---------- «Conectar mi celu» en el PC ---------- */
  await pc.click('#orbe'); await pc.click('.inicio [data-m="vincular"]');
  revisar(await hasta(pc, () => !!document.querySelector('.le-permiso:not([hidden]) button') && !!document.querySelector('.le-qr svg')), 'PC: avisa que a Windows le falta el permiso, y trae el QR para bajar la APK');
  await pc.screenshot({ path: OUT + 'e3-conectar.png' });
  await pc.click('.le-permiso button');
  revisar(await hasta(pc, () => !!document.querySelector('.le-permiso.ok')), 'PC: se da el permiso con un clic');

  /* ---------- el celu ---------- */
  const celu = async (q, hallados) => {
    const p = await pagina({ ...devices['Pixel 7'] }, { nativo: 'android' }, q);
    await p.exposeFunction('_buscar', hallados);
    await p.addInitScript(() => { window.AloAndroid = { version: () => '0.7.7', buscarServidor: () => { window._buscar().then(l => { l.forEach(x => window.AloEncontrado(x)); window.AloBusquedaFin(1); }); } }; });
    return p;
  };
  const enWifi = async hs => ({ hs, estado: await (await fetch(hs + '/_alo/estado')).json() });
  let red = () => [];
  const c = await celu('celu', async () => { await espera(500); return Promise.all(await red()); });
  await c.goto(APP + '?v=' + Date.now());
  revisar(await hasta(c, () => /Buscando el de tu PC/.test(document.querySelector('#lgFacil').textContent)) && !(await c.$('#lgSrvInput')), 'celu: parte buscando solo, sin pedir ninguna dirección');
  revisar(await hasta(c, () => /No encontré el de tu PC/.test(document.querySelector('#lgFacil').textContent)), 'celu: si no lo encuentra, dice qué revisar');
  await c.screenshot({ path: OUT + 'e4-celu-nada.png' });
  red = () => [enWifi(SRV)];
  await c.click('[data-e="buscar"]');
  revisar(await hasta(c, () => /El Aló! de vicente/i.test((document.querySelector('.le-cuenta') || {}).textContent || '')), 'celu: encuentra «El Aló! de Vicente»');
  await c.screenshot({ path: OUT + 'e5-celu-hallado.png' });
  /* primero dicen que no */
  await c.click('.le-cuenta');
  await hasta(pc, () => !!document.querySelector('.le-pregunta'));
  await pc.click('.le-pregunta [data-r="no"]');
  revisar(await hasta(c, () => /dijeron que no/.test((document.querySelector('.le-error') || {}).textContent || '')), 'si en el PC dices que no, el celu no entra');
  /* y ahora que sí */
  await c.click('.le-cuenta'); await hasta(c, () => !!document.querySelector('.le-numero'));
  const n1 = (await c.textContent('.le-numero')).trim();
  await c.screenshot({ path: OUT + 'e6-celu-numero.png' });
  await hasta(pc, n => (document.querySelector('.le-pregunta .le-numero') || {}).textContent === n, n1);
  const n2 = await pc.evaluate(() => (document.querySelector('.le-pregunta .le-numero') || {}).textContent);
  revisar(n1 === n2 && /^\d\d$/.test(n1), 'el PC pregunta con el mismo número que el celu (' + n1 + ')');
  await pc.screenshot({ path: OUT + 'e7-pc-pregunta.png' });
  await pc.click('.le-pregunta [data-r="si"]');
  revisar(await hasta(c, () => !!document.querySelector('#app:not([hidden]) .barra') && Matrix.sesion() && Matrix.sesion().usuario === '@vicente:alo' && Matrix.listo(), null, 12000), 'celu: adentro, con tu misma cuenta y sin escribir nada');

  /* ---------- el servidor cambia de dirección (y hay un impostor en el WiFi) ---------- */
  const id = (await (await fetch(SRV + '/_alo/estado')).json()).id, tokens = [];
  const impostor = http.createServer((q, r) => { tokens.push(q.headers.authorization || ''); let t = ''; q.on('data', d => { t += d; }).on('end', () => { r.setHeader('Access-Control-Allow-Origin', '*'); r.setHeader('Access-Control-Allow-Headers', '*'); r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(/soy-yo/.test(q.url) ? { firma: 'f'.repeat(64) } : { id, pide_invitacion: true, versions: ['v1.1'] })); }); }).listen(8142);
  await c.evaluate(() => Almacen.escribir('direcciones', { id: 'x', direcciones: [] }));
  red = () => [{ hs: 'http://localhost:8142', estado: { id, pide_invitacion: true } }];
  await c.route(SRV + '/**', r => r.abort());
  await apagar(); encender(); await listo(); /* se corta lo que estaba abierto, como al cambiar de red */
  for (let i = 0; i < 100 && !tokens.length; i++) await espera(300);
  await espera(1500);
  revisar(await c.evaluate(s => Matrix.sesion().hs === s, SRV) && tokens.length > 0 && tokens.every(x => !x), 'impostor: el celu le pregunta, no le cree y no le manda tu sesión (' + tokens.length + ' preguntas)');
  impostor.close();
  red = () => [enWifi('http://127.0.0.1:' + PUERTO)];
  await c.evaluate(p => Almacen.escribir('direcciones', { id: 'x', direcciones: ['http://127.0.0.1:' + p] }), PUERTO);
  revisar(await hasta(c, p => Matrix.sesion().hs === 'http://127.0.0.1:' + p, PUERTO, 40000), 'el servidor cambió de dirección: el celu se pasa solo, sin volver a entrar');

  /* ---------- contraseña nueva sin acordarse de la vieja ---------- */
  await pc.evaluate(() => { Ventanas.cerrarTodas(); }); await pc.click('#orbe'); await pc.click('.inicio [data-m="salir"]').catch(() => {});
  if (!(await hasta(pc, () => !!document.querySelector('.le-cuenta'), null, 4000))) { await pc.evaluate(() => { Almacen.escribir('sesion', false); location.reload(); }); await hasta(pc, () => !!document.querySelector('.le-cuenta'), null, 12000); }
  await pc.click('[data-e="nueva"]'); await pc.fill('#leClave', 'corta'); await pc.click('.le-clave .btn-aero');
  revisar(await hasta(pc, () => /6 caracteres/.test(document.querySelector('.le-error').textContent)), 'contraseña nueva: avisa si es muy corta');
  await pc.fill('#leClave', 'nueva-clave-1'); await pc.screenshot({ path: OUT + 'e8-clave.png' }); await pc.click('.le-clave .btn-aero');
  revisar(await hasta(pc, () => !!document.querySelector('#app:not([hidden]) .barra') && Matrix.listo(), null, 12000), 'contraseña nueva: se guarda y entras');
  const entra = async k => (await fetch(SRV + '/_matrix/client/v3/login', { method: 'POST', body: JSON.stringify({ type: 'm.login.password', identifier: { type: 'm.id.user', user: 'vicente' }, password: k }) })).status;
  revisar(await entra('nueva-clave-1') === 200 && await entra('laqueolvide') === 403, 'contraseña nueva: sirve la nueva y la vieja ya no');
  /* ---------- la app nueva dentro de la ventana vieja (el paso de la 0.7.6 a la 0.7.7) ---------- */
  const v = await pagina({ viewport: { width: 1000, height: 760 } }, { nativo: 'windows' }, 'vieja');
  let reabrio = 0, reviso = 0;
  await v.exposeFunction('aloReiniciar', () => { reabrio++; }); await v.exposeFunction('aloRevisarActualizacion', () => { reviso++; });
  await v.goto(APP + '?v=' + Date.now());
  revisar(await hasta(v, () => /se está actualizando/.test((document.querySelector('.lg-facil') || {}).textContent || '')) && reviso === 1, 'ventana vieja: dice que se está actualizando y apura la bajada');
  await v.evaluate(() => window.AloExeNuevo('0.7.7'));
  await v.click('[data-e="reabrir"]'); await espera(200);
  revisar(reabrio === 1, 'ventana vieja: «Reabrir Aló!» en cuanto está lista');
  revisar(!errores.length, 'sin errores en las páginas' + (errores.length ? ':\n  ' + errores.join('\n  ') : ''));
  await b.close(); await apagar(); fs.rmSync(datos, { recursive: true, force: true });
  console.log(fallas.length ? `\n${fallas.length} falla(s).` : '\nTodo verde.');
  process.exit(fallas.length ? 1 : 0);
})().catch(async e => { console.log('FALLA se cayó la prueba: ' + e.message); await apagar(); process.exit(1); });
