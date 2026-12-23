// ALÓ! · test/prueba_motor.js — «Aló! sin el PC» (0.9) como lo vive la persona en el celu: la APK se simula (AloAndroid), pero los dos
// servidores son de verdad: el del PC (8191) y el que corre adentro del celu (8192, supervisado: si sale con 7, vuelve a partir).
// Uso: ALO_SIN_CELU=1 bash scripts/empaquetar.sh servidor; bash scripts/puente-prueba.sh; python3 test/estatico.py 8731 &  node test/prueba_motor.js
"use strict";
const { chromium, devices } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const R = path.join(__dirname, '..'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'alo-motor-')), OUT = (process.env.SALIDA || os.tmpdir()) + '/', APP = process.env.ALO || 'http://localhost:8731/';
const fallas = [], revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); }, espera = ms => new Promise(o => setTimeout(o, ms));
const vivos = {}; let fin = false;
function servidor(n, puerto, extra = [], env = {}) { const x = vivos[n] = spawn(R + '/servidor/AloServidor', ['-datos', T + '/' + n, '-puerto', String(puerto), '-sin-actualizar', '-puentes', R + '/test/puente-prueba/bin', ...extra], { stdio: 'ignore', env: { ...process.env, ALO_PUENTE_PRUEBA: '1', ...env } }); x.on('exit', c => { delete vivos[n]; if (c === 7 && !fin) servidor(n, puerto, extra, env); }); }
const J = async (m, u, c, t, h) => { const r = await fetch(u, { method: m, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}), ...h }, body: m === 'GET' ? undefined : JSON.stringify(c || {}) }); return r.json().catch(() => ({})); };
const hasta = async (f, s = 20) => { const z = Date.now() + s * 1000; while (Date.now() < z) { try { const r = await f(); if (r) return r; } catch (e) { /* aún no */ } await espera(200); } return null; };
/* espera a que algo se cumpla en la página, aunque se recargue en el medio */
const enPag = (p, f, x, ms) => hasta(() => p.evaluate(f, x), ms / 1000).then(r => !!r);
const PC = 'http://localhost:8191' /* no 127.0.0.1: así la app sabe que ese NO es el servidor de este celu */, CE = 'http://127.0.0.1:8192', llave = n => JSON.parse(fs.readFileSync(T + '/' + n + '/config.json')).admin;
(async () => {
  servidor('pc', 8191); await hasta(async () => (await fetch(PC + '/_alo/estado')).ok);
  const crear = async u => { const inv = JSON.parse(fs.readFileSync(T + '/pc/config.json')).invitacion, c = { username: u, password: 'clave-' + u }, s = (await J('POST', PC + '/_matrix/client/v3/register', c)).session; return J('POST', PC + '/_matrix/client/v3/register', { ...c, auth: { type: 'm.login.registration_token', token: inv, session: s } }); };
  const v = await crear('vicente'), c = await crear('cami'), sala = (await J('POST', PC + '/_matrix/client/v3/createRoom', { is_direct: true, preset: 'trusted_private_chat', invite: ['@vicente:alo'] }, c.access_token)).room_id, S = encodeURIComponent(sala);
  await J('POST', PC + '/_matrix/client/v3/rooms/' + S + '/join', {}, v.access_token); const manda = (hs, t, x) => J('PUT', hs + '/_matrix/client/v3/rooms/' + S + '/send/m.room.message/' + Math.random(), { msgtype: 'm.text', body: x }, t); await manda(PC, c.access_token, 'Hola Vicho, desde el PC');
  const b = await chromium.launch(), errores = [];
  const celu = async (carpeta) => {
    const x = await b.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1.5 }), p = await x.newPage(); p.on('pageerror', e => errores.push(e.message));
    const e = { puede: true, instalado: false, vivo: false, puerto: 8192, bajando: false, hecho: 0, total: 0 };
    await p.exposeFunction('_motor', async (q, a, r, j) => {
      if (q === 'estado') { e.vivo = !!vivos[carpeta]; return JSON.stringify(e); }
      if (q === 'partir') { if (!e.instalado) { e.bajando = true; e.total = 12e6; for (let k = 1; k <= 6; k++) { e.hecho = k * 2e6; await espera(120); } e.bajando = false; e.instalado = true; } if (!vivos[carpeta]) servidor(carpeta, 8192, ['-solo-aqui'], { ALO_SUPERVISADO: '1' }); return ''; }
      return JSON.stringify(await J('POST', CE + '/_alo/admin/' + r, JSON.parse(j), null, { 'X-Alo-Admin': llave(carpeta) }).catch(() => ({ errcode: 'ALO_APAGADO' })));
    });
    await p.addInitScript(() => { let s = '{"puede":true,"puerto":8192}'; const mira = () => window._motor('estado').then(x => { s = x; }).catch(() => {}); setInterval(mira, 100); mira(); window.ALO_CONFIG_PRUEBA = 1;
      window.AloAndroid = { version: () => '0.9.10', motor: () => s, motorPartir: () => { window._motor('partir'); }, motorParar: () => {}, motorPedir: (id, r, j) => { window._motor('pedir', id, r, j).then(x => window.AloMotor(id, x)); }, buscarServidor: () => { setTimeout(() => window.AloBusquedaFin(1), 300); }, avisos: () => {}, avisosEstado: () => '{"permiso":true,"bateria":true}', avisosAjustes: () => {} }; });
    await p.route('**/alo-config.js*', r => r.fulfill({ contentType: 'text/javascript', body: 'window.ALO_CONFIG = { nativo: "android" };' }));
    return p;
  };
  /* 1 · el que ya tiene PC: se lleva todo al bolsillo */
  const p = await celu('celu'); await p.goto(APP + '?v=' + Date.now());
  await p.evaluate(d => { Almacen.escribir('sesion', true); Almacen.escribir('servidor', d.hs); Almacen.escribir('matrix', { hs: d.hs, token: d.t, usuario: d.u, dispositivo: d.d }); Almacen.escribir('cuenta', { nombre: 'vicente', usuario: d.u, servidor: d.hs, modo: 'servidor', estado: 'en_linea', emoji: '😎', fondo: 'f1', mensaje: '', creada: Date.now() }); }, { hs: PC, t: v.access_token, u: v.user_id, d: v.device_id }); await p.reload();
  revisar(await enPag(p, () => !!document.querySelector('#app .fila'), null, 20000), 'el celu entra con el PC, como siempre');
  await p.evaluate(() => Motor.abrir()); await p.waitForSelector('[data-m=ya]'); await p.screenshot({ path: OUT + 'motor1.png' }); await p.click('[data-m=ya]');
  await p.waitForFunction(() => /\d+ %/.test((document.querySelector('.cp-van') || {}).textContent || ''), null, { timeout: 15000 }).then(() => revisar(true, 'se ve cuánto lleva de verdad'), () => revisar(false, 'la barra con avance')); await p.screenshot({ path: OUT + 'motor2.png' });
  revisar(await enPag(p, () => Motor.enUso() && Object.values(App._S.chats).some(c => c.mensajes.some(m => /desde el PC/.test(m.texto))), null, 60000), 'todo quedó en el celu: usa su propio servidor y están los chats'); await p.screenshot({ path: OUT + 'motor3.png' });
  /* 2 · con el PC apagado */
  vivos.pc.kill(); await espera(700); await p.evaluate(s => window.aloAbrirChat('mx:' + s), sala); await p.fill('#pChat textarea', 'Te escribo con el PC apagado'); await p.tap('#pChat .orbe-enviar');
  revisar(await enPag(p, s => App._S.chats['mx:' + s].mensajes.some(m => /PC apagado/.test(m.texto) && /^\$/.test(m.id) && !m.error), sala, 15000), 'con el PC apagado: Aló! sigue y el mensaje queda mandado');
  servidor('pc', 8191); const lee = async () => (await J('GET', PC + '/_matrix/client/v3/rooms/' + S + '/messages?dir=b&limit=20', null, c.access_token)).chunk.some(e => /PC apagado/.test(e.content.body || ''));
  revisar(!!await hasta(lee, 30), 'cuando el PC vuelve, a Cami le llega lo que escribiste'); await manda(PC, c.access_token, 'Recibido, crack'); revisar(await enPag(p, s => App._S.chats['mx:' + s].mensajes.some(m => /crack/.test(m.texto)), sala, 25000), 'y su respuesta te llega al celu');
  await p.reload(); revisar(await enPag(p, () => typeof App !== 'undefined' && App._S && Motor.enUso() && Object.keys(App._S.chats).length, null, 30000), 'al abrir de nuevo, parte directo en el celu'); await p.context().close();
  /* 3 · el que nunca tuvo PC */
  vivos.celu.kill(); await espera(500); const q = await celu('nuevo'); await q.goto(APP + '?v=' + Date.now()); await q.click('[data-e=aqui]'); await q.fill('#mtNombre', 'Rocío Díaz'); await q.screenshot({ path: OUT + 'motor4.png' }); await q.click('.mt-nuevo .flecha');
  revisar(await enPag(q, () => typeof App !== 'undefined' && Matrix.sesion() && /127\.0\.0\.1:8192/.test(Matrix.sesion().hs) && document.querySelector('#app') && !document.querySelector('#app').hidden, null, 40000), 'sin PC: solo el nombre y ya estás adentro'); await espera(900); await q.screenshot({ path: OUT + 'motor5.png' });
  revisar(!errores.length, 'sin errores' + (errores.length ? ': ' + errores.slice(0, 3).join(' | ') : ''));
  await b.close();
})().catch(e => { revisar(false, 'la prueba se cayó: ' + e.message.split('\n')[0]); }).finally(() => { fin = true; Object.values(vivos).forEach(x => x.kill()); fs.rmSync(T, { recursive: true, force: true }); console.log(fallas.length ? '\nFALLAS: ' + fallas.length : '\nTODO BIEN'); process.exit(fallas.length ? 1 : 0); });
