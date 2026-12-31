// ALÓ! · test/prueba_senal.js — 0.9.14.1: se corta la señal, y cuando vuelve (o vuelves a la app) Aló! se conecta al tiro. Antes esperaba hasta 30 segundos entre
// intentos, y hasta 50 más si había quedado colgado de una conexión muerta. Un servidor de mentira en otra dirección (no en este equipo).
// Uso: python3 test/estatico.py 8731 &  node test/prueba_senal.js
"use strict";
const { chromium, devices } = require('playwright'), APP = process.env.ALO || 'http://localhost:8731/', HS = 'http://192.168.77.77:8008', fallas = [], errores = [], espera = ms => new Promise(o => setTimeout(o, ms));
const revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
const J = (r, o) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(o) }).catch(() => {});
/* un chat de WhatsApp y un grupo de Instagram a los que el puente no alcanzó a ponerles nombre (le pasa cuando crea varios a la vez) */
const sinNombre = (id, red, tipo, gente) => { const bot = '@' + red + 'bot:alo', e = (type, content, k, s = bot) => ({ type, content, sender: s, state_key: k, event_id: '$' + id + type + k, origin_server_ts: Date.now() - 6e5 });
  return { state: { events: [e('m.room.create', {}, ''), e('io.element.functional_members', { service_members: [bot] }, ''), e('m.bridge', { bridgebot: bot, protocol: { id: red }, channel: { id }, 'com.beeper.room_type.v2': tipo }, 'x'), ...[[bot, red + ' bridge bot (Aló!)'], ['@v:alo', 'V'], ...gente].map(([u, n]) => e('m.room.member', { membership: 'join', displayname: n }, u, u))] },
    timeline: { events: [{ type: 'm.room.message', sender: gente[0][0], event_id: '$m' + id, origin_server_ts: Date.now() - 6e5, content: { msgtype: 'm.text', body: 'hola' } }] }, summary: { 'm.heroes': [bot, ...gente.map(g => g[0])] }, account_data: { events: [] }, ephemeral: { events: [] }, unread_notifications: {} }; };
const SALAS = { '!uno:alo': sinNombre('uno', 'whatsapp', 'dm', [['@whatsapp_1:alo', 'Ana Rojas']]), '!tres:alo': sinNombre('tres', 'instagram', '', [['@ig_1:alo', 'Beto'], ['@ig_2:alo', 'Caro']]), '!solo:alo': sinNombre('solo', 'whatsapp', '', [['@whatsapp_2:alo', 'Dani']]) };
(async () => {
  const b = await chromium.launch(), c = await b.newContext(Object.assign({ serviceWorkers: 'block' }, devices['Pixel 7'])), p = await c.newPage(); p.on('pageerror', e => errores.push(e.message));
  let modo = 'bien', pedidos = []; // bien | cortado | mudo (acepta y no contesta nunca, como una conexión muerta)
  await c.route(HS + '/**', async r => { const u = r.request().url(); if (r.request().method() === 'OPTIONS') return J(r, {}); if (modo === 'cortado') { pedidos.push(Date.now()); return r.abort('internetdisconnected').catch(() => {}); }
    if (/versions/.test(u)) return J(r, { versions: ['v1.11'] });
    if (/\/sync/.test(u)) { pedidos.push(Date.now()); if (modo === 'mudo') return; if (/since=/.test(u)) await espera(1500); return modo === 'bien' ? J(r, { next_batch: 's' + pedidos.length, rooms: /since=/.test(u) ? {} : { join: SALAS } }) : r.abort().catch(() => {}); } return J(r, {}); });
  await p.goto(APP); await p.evaluate(hs => { Almacen.escribir('paseoAvisado', Date.now()); Almacen.escribir('sesion', true); Almacen.escribir('servidor', hs); Almacen.escribir('matrix', { hs, token: 't', usuario: '@v:alo', dispositivo: 'D' }); Almacen.escribir('cuenta', { nombre: 'V', usuario: '@v:alo', servidor: hs, modo: 'servidor', estado: 'en_linea' }); }, HS); await p.reload();
  const conectado = async (ms, desde) => { const z = Date.now(); while (Date.now() - z < ms) { if (modo === 'bien' && pedidos.some(t => t > desde)) return Date.now() - desde; await espera(40); } return 0; };
  revisar(await conectado(15000, Date.now()), 'se conecta');
  await p.waitForFunction(() => Object.keys(App._S.chats).filter(k => k.startsWith('mx:')).length === 3); const nom = await p.evaluate(() => Object.fromEntries(['uno', 'tres', 'solo'].map(k => { const h = App._S.chats['mx:!' + k + ':alo']; return [k, [App._S.contactos[h.contacto].nombre, h.tipo]]; })));
  revisar(nom.uno.join() === 'Ana Rojas,dm' && nom.tres.join() === 'Beto, Caro,grupo' && nom.solo.join() === 'Dani,grupo', 'un chat sin nombre lleva el de su gente, no el del robot del puente: ' + JSON.stringify(nom));
  /* ---------- sin señal un buen rato: los intentos se van espaciando ---------- */
  modo = 'cortado'; pedidos = []; await espera(17000); const n = pedidos.length, ultimos = pedidos.slice(-2);
  revisar(n >= 2 && n <= 40, `sin señal insiste, pero cada vez menos (${n} intentos en 17 s)`);
  modo = 'bien'; let z = Date.now(); await p.evaluate(() => window.dispatchEvent(new Event('online'))); let d = await conectado(12000, z); revisar(d && d < 1500, `vuelve la señal: conectado en ${d} ms`);
  /* ---------- la señal vuelve, pero el WiFi todavía se demora: se insiste seguido ---------- */
  modo = 'cortado'; pedidos = []; await espera(16000); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await espera(2500); modo = 'bien'; z = Date.now(); d = await conectado(12000, z); revisar(d && d < 3500, `volvió a medias y recién 2,5 s después de verdad: conectado en ${d} ms`);
  /* ---------- quedó colgado de una conexión muerta (el celu cambió de red, o el PC durmió) ---------- */
  await espera(1800); modo = 'mudo'; await espera(2500); pedidos = []; await p.evaluate(() => { const r = Date.now; Date.now = () => r() + 60000; }); modo = 'bien'; z = Date.now(); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); d = await conectado(12000, z); revisar(d && d < 3000, `al volver a la app, suelta la conexión muerta: ${d} ms`);
  /* ---------- y si todo anda bien, mirar otra app y volver no corta nada ---------- */
  await p.evaluate(() => { window.__c = 0; const f = AbortController.prototype.abort; AbortController.prototype.abort = function () { window.__c++; return f.apply(this, arguments); }; }); await espera(400); await p.evaluate(() => { for (let i = 0; i < 5; i++) document.dispatchEvent(new Event('visibilitychange')); }); await espera(300); revisar(await p.evaluate(() => window.__c) === 0, 'con la conexión sana, volver a la app no la corta');
  revisar(!errores.length, 'sin errores' + (errores.length ? ': ' + errores[0] : '')); await b.close(); console.log(fallas.length ? '\nFALLAS: ' + fallas.length : '\nTODO BIEN'); process.exit(fallas.length ? 1 : 0);
})().catch(e => { console.log('FALLA se cayó: ' + e.message.split('\n').slice(0, 3).join(' ')); process.exit(1); });
