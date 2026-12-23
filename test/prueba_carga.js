// ALÓ! · test/prueba_carga.js — 0.9.5: ¿se puede usar Aló! mientras llegan cientos de chats? Un servidor inventado contesta /sync con N salas y después
// ráfagas de 1.000 mensajes; con el equipo 4 veces más lento se aprietan chats y se mide cuánto demoran en abrir. (La 0.9.4 no alcanzaba ni a partir.)
// Uso: python3 test/estatico.py 8731 &  node test/prueba_carga.js     N=400 CPU=4
const { chromium } = require('playwright');
const N = +(process.env.N || 300), M = +(process.env.M || 30), CPU = +(process.env.CPU || 4);
const MOVIL = !!process.env.MOVIL;
const J = (r, o) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(o) });
const t0 = Date.now() - 86400000 * 3;
const gente = i => '@whatsapp_' + (569000000 + i) + ':alo';
function sala(i, n, desde = 0) {
  const g = i % 4 === 0, ev = (type, content, sender, k, ts) => ({ type, content, sender, event_id: '$' + i + '_' + type + '_' + k, origin_server_ts: ts || t0 + i * 1000, ...(k !== undefined && type !== 'm.room.message' ? { state_key: String(k) } : {}) });
  const est = [ev('m.room.create', {}, '@whatsappbot:alo', ''), ev('m.room.name', { name: (g ? 'Grupo ' : 'Persona ') + i }, '@whatsappbot:alo', ''), ev('m.bridge', { protocol: { id: 'whatsapp', displayname: 'WhatsApp' }, channel: { id: i + (g ? '@g.us' : '@s.whatsapp.net') }, 'com.beeper.room_type.v2': g ? 'group_dm' : 'dm' }, '@whatsappbot:alo', 'x'),
    ev('m.room.member', { membership: 'join', displayname: 'Vicente' }, '@v:alo', '@v:alo'), ev('m.room.member', { membership: 'join', displayname: 'bot' }, '@whatsappbot:alo', '@whatsappbot:alo')];
  for (let k = 0; k < (g ? 40 : 1); k++) est.push(ev('m.room.member', { membership: 'join', displayname: 'Persona ' + (i + k) }, gente(i + k), gente(i + k)));
  const linea = Array.from({ length: n }, (_, k) => ({ type: 'm.room.message', sender: k % 3 ? gente(i) : '@v:alo', event_id: '$m' + i + '_' + (desde + k), origin_server_ts: t0 + i * 60000 + (desde + k) * 1000, content: { msgtype: 'm.text', body: 'mensaje ' + (desde + k) + ' del chat ' + i + ' :) https://ejemplo.cl/' + k } }));
  return { state: { events: desde ? [] : est }, timeline: { events: linea, limited: !desde, prev_batch: 'x' }, ephemeral: { events: [] }, account_data: { events: [] }, unread_notifications: { notification_count: 2 }, summary: g ? {} : { 'm.heroes': [gente(i)] } };
}
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext(MOVIL ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } })).newPage();
  const errores = []; p.on('pageerror', e => errores.push(e.message));
  let n = 0, siguiente = 0;
  await p.route('http://localhost:9191/**', async r => {
    const u = r.request().url(); if (r.request().method() === 'OPTIONS') return J(r, {});
    if (/\/sync/.test(u)) {
      n++;
      if (n === 1) { const j = {}; for (let i = 0; i < N; i++) j['!' + i + ':alo'] = sala(i, M); return J(r, { next_batch: 's1', rooms: { join: j }, account_data: { events: [] }, presence: { events: [] } }); }
      if (n < 40) { await new Promise(o => setTimeout(o, 250)); const j = {}; for (let q = 0; q < 25; q++) { const i = siguiente++ % N; j['!' + i + ':alo'] = sala(i, 40, 1000 * n); } return J(r, { next_batch: 's' + n, rooms: { join: j } }); }
      await new Promise(o => setTimeout(o, 25000)); return J(r, { next_batch: 's' + n });
    }
    if (/puentes$|puentes\?/.test(u)) return J(r, { puentes: [{ id: 'whatsapp', red: 'wa', bot: '@whatsappbot:alo', estado: 'listo', cuentas: [{ id: '1', name: 'V', state: { state_event: 'CONNECTED' } }] }] });
    return J(r, {});
  });
  await p.goto(process.env.ALO || 'http://localhost:8731/');
  await p.evaluate(() => { Almacen.escribir('sesion', true); Almacen.escribir('servidor', 'http://localhost:9191'); Almacen.escribir('matrix', { hs: 'http://localhost:9191', token: 't', usuario: '@v:alo', dispositivo: 'D' }); Almacen.escribir('cuenta', { nombre: 'Vicente', usuario: '@v:alo', servidor: 'http://localhost:9191', estado: 'disponible' }); Almacen.escribir('bienvenidaPuentes:@v:alo', true); Almacen.escribir('paseo', 'visto'); Almacen.escribir('paseoOfrecido', true); });
  const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await p.addInitScript(() => { window.__l = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.__l.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ['longtask'] }); window.__f = []; let a = performance.now(); const g = t => { window.__f.push([Math.round(t), Math.round(t - a)]); a = t; requestAnimationFrame(g); }; requestAnimationFrame(g); });
  await p.reload({ waitUntil: "commit" });
  await p.waitForFunction(() => typeof App !== "undefined" && Object.keys(App._S.chats).length > 100, null, { timeout: 120000 });
  const z0 = await p.evaluate(() => performance.now());
  /* durante la avalancha: apretar cosas y ver cuánto tarda en contestar */
  const toques = [];
  for (let i = 0; i < 12; i++) {
    const r = await p.evaluate(async i => { const f = document.querySelectorAll('#lista .fila[data-chat], .fila[data-chat]')[i % 8]; if (!f) return -1; const a = performance.now(); await new Promise(o => { const m = new MessageChannel(); m.port1.onmessage = () => { f.click(); requestAnimationFrame(() => setTimeout(o, 0)); }; m.port2.postMessage(0); }); const s = Math.round(performance.now() - a); return s; }, i).catch(e => 'x ' + e.message.slice(0, 60));
    toques.push(r); await new Promise(o => setTimeout(o, 600));
  }
  const r = await p.evaluate(z0 => { const l = window.__l, f = window.__f.filter(x => x[0] > z0), d = f.map(x => x[1]).sort((a, b) => a - b); return { antes: l.filter(x => x[0] <= z0).map(x => x[1]).sort((a, b) => b - a).slice(0, 6), durante: l.filter(x => x[0] > z0).map(x => x[1]).sort((a, b) => b - a).slice(0, 12), suma: l.filter(x => x[0] > z0).reduce((n, x) => n + x[1], 0), cuadros: f.length, p95: d[Math.floor(d.length * .95)], chats: Object.keys(App._S.chats).length, hasta: Math.round(z0) }; }, z0);
  console.log(JSON.stringify({ N, M, CPU, toques, ...r, errores: errores.slice(0, 3) }));
  const ord = toques.slice().sort((x, y) => x - y), medio = ord[6], fallas = [], ver = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
  ver(r.chats > N * .9, 'llegaron todos: ' + r.chats); ver(r.hasta < 15000, 'los primeros chats, a los ' + r.hasta + ' ms'); ver(toques.every(x => typeof x === 'number' && x >= 0) && medio < 700, 'cada chat que se aprieta abre mientras cargan (medio: ' + medio + ' ms con el equipo ' + CPU + ' veces más lento)'); ver(r.durante[0] < 900, 'ninguna trabada larga (la peor: ' + r.durante[0] + ' ms)'); ver(!errores.length, 'sin errores');
  await b.close(); process.exit(fallas.length ? 1 : 0);
})().catch(e => { console.log('SE CAYÓ', e.message.slice(0, 300)); process.exit(1); });
