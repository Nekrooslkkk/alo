// Prueba con Playwright. Uso: (en alo/) python3 -m http.server 8731  y luego  node test/prueba_matrix.js
// Variables: ALO (url de la app), SALIDA (carpeta de capturas), MX (servidor Matrix).
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = (process.env.SALIDA || require('os').tmpdir()) + '/';
const URL = (process.env.ALO || 'http://localhost:8731/') + '?v=' + Date.now();
const ST = JSON.parse(fs.readFileSync(__dirname + '/mx_estado.json'));
const B = (process.env.MX || 'http://127.0.0.1:8008') + '/_matrix/client/v3';
const mx = (m, path, tok, body) => fetch(B + path, { method: m, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: body ? JSON.stringify(body) : undefined }).then(r => r.json());
const espera = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const errores = [];
  const ctx = await b.newContext({ viewport: { width: 1366, height: 800 } });
  const p = await ctx.newPage(); p.on('response', r => { if (r.status() >= 400 && !r.url().includes('/.well-known/')) console.log('HTTP', r.status(), r.url()); });
  p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errores.push(m.text()); });
  p.on('pageerror', e => errores.push('PAGEERROR: ' + e.message));
  await p.goto(URL); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha');
  await p.waitForTimeout(3000);
  await p.click('#orbe'); await p.click('.inicio [data-m="cuentas"]'); await p.waitForTimeout(400);
  await p.click('#ctaDemo'); await p.waitForTimeout(200);
  await p.fill('#mxServidor', 'http://localhost:8008');
  await p.fill('#mxUsuario', '@vicente:localhost');
  await p.fill('#mxClave', 'clave-de-prueba-123');
  await p.click('#mxForm button[type=submit]');
  await p.waitForTimeout(4000);
  await p.screenshot({ path: OUT + '30-mx-cuentas.png' });
  const chats = await p.evaluate(() => Object.values(App._S.chats).filter(c => c.id.startsWith('mx:')).map(c => ({ id: c.id, red: c.red, n: (c.mensajes || []).length, ult: (c.mensajes || []).slice(-1)[0] && c.mensajes.slice(-1)[0].texto, noLeidos: c.noLeidos })));
  console.log('CHATS MATRIX:', JSON.stringify(chats, null, 1));
  const contactos = await p.evaluate(() => Object.values(App._S.contactos).filter(c => c.id.startsWith('mx:')).map(c => c.nombre + ' [' + c.red + ']'));
  console.log('CONTACTOS:', contactos.join(', '));
  // cerrar ventana de cuentas y abrir chat de Juanito (WhatsApp por puente)
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const idJ = 'mx:' + ST.s1;
  await p.click(`[data-chat="${idJ}"]`); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '31-mx-chat-juanito.png' });
  // escribiendo… desde Juanito
  await mx('PUT', `/rooms/${encodeURIComponent(ST.s1)}/typing/${encodeURIComponent('@juanito:localhost')}`, ST.tj, { typing: true, timeout: 8000 });
  await p.waitForTimeout(1500);
  console.log('ESCRIBIENDO visible =', await p.evaluate(() => !!document.querySelector('.escribiendo:not([hidden])') && getComputedStyle(document.querySelector('.escribiendo')).display !== 'none'));
  // Vicente responde desde Aló!
  await p.fill('.p-chat textarea', 'Obvio, voy con la pelota 🙌 (y)');
  await p.keyboard.press('Enter'); await p.waitForTimeout(2500);
  const hist = await mx('GET', `/rooms/${encodeURIComponent(ST.s1)}/messages?dir=b&limit=5`, ST.tj);
  console.log('JUANITO VE:', hist.chunk.filter(e => e.type === 'm.room.message').map(e => e.sender + ': ' + e.content.body).join(' | '));
  const pend = await p.evaluate(id => App._S.chats[id].mensajes.filter(m => m.estado === 'pendiente' || m.estado === 'error').length, idJ);
  console.log('mensajes pendientes/error en Aló! =', pend);
  const dups = await p.evaluate(id => { const t = App._S.chats[id].mensajes.map(m => m.texto); return t.length - new Set(t).size; }, idJ);
  console.log('duplicados por eco =', dups);
  // Juanito manda mensaje y zumbido
  await mx('PUT', `/rooms/${encodeURIComponent(ST.s1)}/send/m.room.message/r${Date.now()}`, ST.tj, { msgtype: 'm.text', body: 'Ya po, a las 11 🫡' });
  await p.waitForTimeout(2500);
  console.log('ÚLTIMO EN PANTALLA:', await p.evaluate(() => [...document.querySelectorAll('.p-chat .burbuja')].slice(-1)[0].textContent));
  await mx('PUT', `/rooms/${encodeURIComponent(ST.s1)}/send/m.room.message/z${Date.now()}`, ST.tj, { msgtype: 'm.text', body: '🔔 ¡Zumbido!', 'cl.alo.zumbido': true });
  await p.waitForTimeout(600);
  console.log('TEMBLOR =', await p.evaluate(() => !!document.querySelector('.ventana.temblor, .p-chat.temblor')));
  await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT + '32-mx-chat-vivo.png' });
  // Cami (Matrix puro = red Aló!) escribe con el chat cerrado → toast + no leídos
  await mx('PUT', `/rooms/${encodeURIComponent(ST.s2)}/send/m.room.message/c${Date.now()}`, ST.tc, { msgtype: 'm.text', body: '¿Viste el partido? ⚽🔥' });
  await p.waitForTimeout(2500);
  console.log('TOASTS:', await p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent.replace(/\s+/g, ' ').trim())));
  console.log('NO LEÍDOS Cami =', await p.evaluate(id => App._S.chats[id].noLeidos, 'mx:' + ST.s2));
  await p.screenshot({ path: OUT + '33-mx-toast.png' });
  // recibo de lectura: abrir Cami y revisar el receipt en el servidor
  await p.click(`[data-chat="mx:${ST.s2}"]`); await p.waitForTimeout(2000);
  const ctx2 = await mx('GET', `/rooms/${encodeURIComponent(ST.s2)}/messages?dir=b&limit=1`, ST.tc);
  const ev = ctx2.chunk[0].event_id;
  const sync = await fetch(`${B}/sync?timeout=0`, { headers: { Authorization: 'Bearer ' + ST.tc } }).then(r => r.json());
  const rec = (sync.rooms.join[ST.s2].ephemeral.events || []).find(e => e.type === 'm.receipt');
  console.log('RECIBO DE LECTURA de Vicente =', !!(rec && JSON.stringify(rec.content).includes('@vicente:localhost')));
  // recargar: la sesión debe reanudarse sola con el token
  await p.reload(); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha');
  await p.waitForTimeout(4500);
  console.log('TRAS RECARGAR chats mx =', await p.evaluate(() => Object.keys(App._S.chats).filter(k => k.startsWith('mx:')).length));
  await p.screenshot({ path: OUT + '34-mx-recargado.png' });
  console.log('ERRORES:\n' + (errores.join('\n') || '(ninguno)'));
  await b.close();
})();
