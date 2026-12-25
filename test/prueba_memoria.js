// ALÓ! · test/prueba_memoria.js — 0.9.12.1: el celu abre con tus chats aunque el PC esté apagado, lo que escribes sale cuando vuelve, y al volver todo queda al día.
// El servidor es de mentira y se apaga y se prende. Uso: python3 test/estatico.py 8731 &  node test/prueba_memoria.js
"use strict";
const { chromium, devices } = require('playwright'), os = require('os');
const U = process.env.ALO || 'http://localhost:8731/', HS = 'http://localhost:9197', OUT = (process.env.SALIDA || os.tmpdir()) + '/', errores = [], fallas = [];
const revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
const J = (r, o) => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(o) });
const t0 = Date.now() - 3600000 * 5, YO = '@v:alo';
const sala = (id, quien, nombre, desde, n, x = {}) => { const e = (type, content, s, k) => ({ type, content, sender: s, state_key: k, event_id: '$' + id + type + k, origin_server_ts: t0 }); return { state: { events: [e('m.room.create', {}, YO, ''), e('m.room.member', { membership: 'join', displayname: 'V' }, YO, YO), e('m.room.member', { membership: 'join', displayname: nombre }, quien, quien)] }, summary: { 'm.heroes': [quien] },
  timeline: { limited: true, prev_batch: 'p' + id + desde, events: Array.from({ length: n }, (_, k) => ({ type: 'm.room.message', sender: k % 2 ? YO : quien, event_id: '$' + id + (desde + k), origin_server_ts: t0 + (desde + k) * 1000 + (x.mas || 0), content: { msgtype: 'm.text', body: nombre + ' secreto ' + (desde + k) } })) }, account_data: { events: x.tag ? [{ type: 'm.tag', content: { tags: { [x.tag]: {} } } }] : [] }, unread_notifications: { notification_count: x.sin || 0 }, ephemeral: { events: [] } }; };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errores.push(e.message));
  let vivo = true, vuelta = 1; const mandados = [], piden = [];
  await c.route(HS + '/**', async r => {
    const u = r.request().url(); if (!vivo) return r.abort('connectionrefused'); if (r.request().method() === 'OPTIONS') return J(r, {});
    if (/versions/.test(u)) return J(r, { versions: ['v1.11'] });
    if (/sync/.test(u)) {
      piden.push(u); if (/since=/.test(u)) { await new Promise(k => setTimeout(k, 3000)); return vivo ? J(r, { next_batch: 's9', rooms: {} }).catch(() => {}) : r.abort().catch(() => {}); }
      const g = { events: [{ type: 'm.direct', content: { '@cami:alo': ['!a:alo'], '@feña:alo': ['!b:alo'], '@ex:alo': ['!c:alo'] } }] };
      return J(r, { next_batch: 's1', account_data: g, rooms: { join: vuelta === 1 ? { '!a:alo': sala('a', '@cami:alo', 'Cami', 0, 30, { sin: 2, mas: 9e5 }), '!b:alo': sala('b', '@feña:alo', 'Feña', 0, 30), '!c:alo': sala('c', '@ex:alo', 'Ex', 0, 5) }
        : { '!a:alo': sala('a', '@cami:alo', 'Cami', 10, 30, { mas: 9e5, sin: 1 }), '!b:alo': sala('b', '@feña:alo', 'Feña', 500, 30, { tag: 'm.favourite' }) } } });
    }
    if (/\/send\//.test(u)) { mandados.push([decodeURIComponent(u.split('/').pop()), JSON.parse(r.request().postData()).body]); return J(r, { event_id: '$mandado' + mandados.length }); }
    return J(r, {});
  });
  await p.goto(U); await p.evaluate(hs => { Almacen.escribir('paseoAvisado', Date.now()); Almacen.escribir('paseoVisto', 1); Almacen.escribir('sesion', true); Almacen.escribir('servidor', hs); Almacen.escribir('matrix', { hs, token: 't', usuario: '@v:alo', dispositivo: 'D' }); Almacen.escribir('cuenta', { nombre: 'V', usuario: '@v:alo', servidor: hs, modo: 'servidor', estado: 'en_linea' }); const q = Almacen.leer('prefs', {}) || {}; q.demo = false; Almacen.escribir('prefs', q); }, HS); await p.reload();
  const chats = () => p.evaluate(() => Object.fromEntries(Object.values(App._S.chats).filter(x => x.id.startsWith('mx:')).map(x => [x.id.slice(3, 5), { n: x.mensajes.length, ult: (x.mensajes[x.mensajes.length - 1] || {}).texto, pri: (x.mensajes[0] || {}).texto, sin: x.noLeidos, fijado: !!x.fijado, ids: new Set(x.mensajes.map(m => m.id)).size }])));
  await p.waitForFunction(() => Object.keys(App._S.chats).filter(k => k.startsWith('mx:')).length === 3); revisar((await chats())['!a'].n === 30, 'con el PC prendido llegan los chats');
  const base = () => p.evaluate(() => new Promise(ok => { const r = indexedDB.open('alo-memoria'); r.onsuccess = () => { const d = r.result; if (!d.objectStoreNames.contains('cosas')) { d.close(); return ok([]); } const q = d.transaction('cosas').objectStore('cosas').getAll(); q.onsuccess = async () => { const l = q.result; let sale = ''; const ll = l.find(x => x.k === 'llave'); try { await crypto.subtle.exportKey('raw', ll.llave); sale = 'se puede sacar'; } catch (e) { sale = 'no'; } d.close(); ok(l.map(x => [x.k, x.d ? new TextDecoder('latin1').decode(x.d) : '', x.k === 'llave' ? sale : ''])); }; }; r.onerror = () => ok([]); }));
  let g = []; for (let i = 0; i < 40 && !g.some(x => x[0] === 'general'); i++) { await p.waitForTimeout(400); g = await base(); }
  revisar(['s:!a:alo', 's:!b:alo', 's:!c:alo', 'general', 'llave'].every(k => g.some(x => x[0] === k)), 'quedan guardados en el celu'); revisar(!g.some(x => /secreto|Cami/.test(x[1])) && g.find(x => x[0] === 'llave')[2] === 'no', 'cifrados, y con una llave que no se puede sacar');
  /* el PC se apaga y abres Aló! en la calle */
  vivo = false; await p.reload(); const t = Date.now(); await p.waitForFunction(() => typeof App !== 'undefined' && App._S && Object.keys(App._S.chats).filter(k => k.startsWith('mx:')).length === 3); const ms = Date.now() - t; let q = await chats();
  revisar(q['!a'].n === 25 && q['!a'].ult === 'Cami secreto 29' && q['!a'].sin === 2, 'PC apagado: abre igual, con tus últimos chats (' + ms + ' ms)'); await p.waitForSelector('.fila[data-chat="mx:!a:alo"]'); revisar(/Cami/.test(await p.textContent('.fila[data-chat="mx:!a:alo"]')), 'y se ven en la lista');
  revisar(await p.waitForFunction(() => /Sin tu PC/.test((document.querySelector('#conex') || {}).textContent || ''), null, { timeout: 15000 }).then(() => true, () => false), 'dice que estás viendo lo guardado'); await p.screenshot({ path: OUT + 'memoria-lista.png' });
  await p.click('.fila[data-chat="mx:!a:alo"]'); await p.waitForSelector('#pChat textarea'); await p.fill('#pChat textarea', 'voy llegando'); await p.click('#pChat .orbe-enviar[type=submit]'); revisar(await p.waitForFunction(() => /sale cuando vuelva tu PC/.test(document.querySelector('#pChat').textContent), null, { timeout: 9000 }).then(() => true, () => false), 'lo que escribes queda esperando, y lo dice'); await p.screenshot({ path: OUT + 'memoria-chat.png' });
  await p.reload(); await p.waitForFunction(() => { const x = App._S && App._S.chats['mx:!a:alo']; return x && x.mensajes.some(m => m.texto === 'voy llegando'); }); revisar(true, 'cierras Aló! y lo abres: sigue esperando');
  /* vuelve el PC */
  vivo = true; vuelta = 2; for (let i = 0; i < 100 && !mandados.length; i++) await p.waitForTimeout(400); await p.waitForTimeout(1500); q = await chats();
  revisar(mandados.length === 1 && mandados[0][1] === 'voy llegando', 'vuelve el PC: sale solo, una vez'); revisar(!(await p.evaluate(() => (Almacen.leer('porEnviar', []) || []).length)), 'y la fila queda vacía');
  revisar(q['!a'].n === 25 + 10 + 1 && q['!a'].ids === q['!a'].n && q['!a'].sin === 1, 'el chat se pone al día sin repetir nada (' + q['!a'].n + ')'); revisar(q['!b'].pri === 'Feña secreto 500' && q['!b'].n === 30, 'si pasó mucho, queda lo nuevo, sin un hoyo escondido');
  revisar(!q['!c'], 'el chat que ya no existe se va'); revisar(await p.evaluate(() => { const x = App._S.chats['mx:!b:alo']; return !!(x.fijado || x.fav || JSON.stringify(x).includes('fijad')); }), 'lo que fijaste en otro lado, llega');
  /* cerrar sesión borra lo guardado */
  await p.evaluate(() => Matrix.salir()); await p.waitForTimeout(1200); g = await base(); revisar(!g.length, 'cierras sesión: del celu se borra todo');
  if (errores.length) console.log(errores.slice(0, 5)); console.log(fallas.length || errores.length ? 'FALLAS: ' + (fallas.length + errores.length) : 'TODO BIEN'); await b.close(); process.exit(fallas.length || errores.length ? 1 : 0);
})().catch(e => { console.log('FALLA la prueba se cayó: ' + e.message.split('\n').slice(0, 3).join(' ')); process.exit(1); });
