// ALÓ! · test/prueba_095.js — lo de la 0.9.5: reels que se ven aquí, el mensaje que no llegó, la lista que no se mueve cuando la aprietas,
// el PC que no contesta, el QR único del celu, el fin del Paseo y el video de las llamadas. El servidor es de mentira (page.route).
// Uso: python3 test/estatico.py 8731 &  node test/prueba_095.js
"use strict";
const { chromium } = require('playwright'), os = require('os'), http = require('http');
const APP = process.env.ALO || 'http://localhost:8731/', HS = 'http://localhost:9195', OUT = (process.env.SALIDA || os.tmpdir()) + '/';
const fallas = [], revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); }, espera = ms => new Promise(o => setTimeout(o, ms));
const hasta = async (p, f, a, ms = 8000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true).catch(() => false);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64');
const J = (r, o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(o) });
const t0 = Date.now() - 600000, REEL = 'https://www.instagram.com/reel/CuZT_BJoN7Q/';
let n = 0;
const msj = (sender, content, id) => ({ type: 'm.room.message', sender, event_id: id || '$e' + (++n), origin_server_ts: t0 + n * 1000, content });
function sala(red, nombre, linea) {
  const bot = '@' + red + 'bot:alo', ella = '@' + red + '_1:alo', e = (type, k, content) => ({ type, state_key: k, sender: bot, event_id: '$' + red + type + k, origin_server_ts: t0, content });
  return { state: { events: [e('m.room.create', '', {}), e('m.room.name', '', { name: nombre }), e('m.bridge', 'x', { protocol: { id: red, displayname: red }, channel: { id: red === 'whatsapp' ? '1@s.whatsapp.net' : '1' }, 'com.beeper.room_type.v2': 'dm' }), e('m.room.member', '@v:alo', { membership: 'join' }), e('m.room.member', ella, { membership: 'join', displayname: nombre }), e('m.room.member', bot, { membership: 'join' })] },
    timeline: { events: linea }, ephemeral: { events: [] }, account_data: { events: [] }, summary: { 'm.heroes': [ella] }, unread_notifications: { notification_count: 0 } };
}
const pedidos = [], cola = [];
let vivo = true, reelMal = false;
async function servidor(ctx) {
  let sync = 0;
  await ctx.route('https://www.instagram.com/**', r => r.fulfill({ contentType: 'text/html', body: '<h1>cuadro oficial</h1>' }));
  await ctx.route('https://www.youtube-nocookie.com/**', r => r.fulfill({ contentType: 'text/html', body: '<h1>video</h1>' }));
  await ctx.route(HS + '/**', async r => {
    const u = r.request().url(), m = r.request().method(); if (!vivo) return r.abort(); if (m === 'OPTIONS') return J(r, {});
    if (/\/sync/.test(u)) {
      if (++sync === 1) return J(r, { next_batch: 's1', rooms: { join: {
        '!ig:alo': sala('instagram', 'Cata Insta', [msj('@instagram_1:alo', { msgtype: 'm.image', url: 'mxc://alo/foto', filename: 'x.png', body: 'mira', info: { w: 200, h: 340, mimetype: 'image/png' }, external_url: REEL, 'cl.alo.ig': { tipo: 'xma_clip', url: REEL }, 'com.beeper.unresolved_media': { kind: 'permanent', media_type: 'video', 'fi.mau.instagram.base_part': {} } }, '$reel')]),
        '!wa:alo': sala('whatsapp', 'Pipe Wasap', [msj('@whatsapp_1:alo', { msgtype: 'm.text', body: REEL + '?igsh=1' }, '$enlace')]) } } });
      for (let i = 0; i < 100 && !cola.length; i++) await espera(100);
      return J(r, { next_batch: 's' + sync, rooms: { join: cola.length ? cola.shift() : {} } });
    }
    if (/puentes(\?|$)/.test(u)) return J(r, { puentes: ['instagram:ig', 'whatsapp:wa'].map(x => { const [id, red] = x.split(':'); return { id, red, bot: '@' + id + 'bot:alo', estado: 'listo', cuentas: [{ id: '1', name: 'V', state: { state_event: 'CONNECTED' } }] }; }) });
    if (/alo\/estado/.test(u)) return J(r, { nativa: false });
    if (/resolve_media/.test(u)) { pedidos.push('resolver'); cola.push({ '!ig:alo': { timeline: { events: [msj('@instagram_1:alo', { msgtype: 'm.video', body: '*', 'm.new_content': { msgtype: 'm.video', url: 'mxc://alo/video', body: 'mira', filename: 'v.mp4', info: { w: 720, h: 1280, mimetype: 'video/mp4' } }, 'com.beeper.dont_render_edited': true, 'm.relates_to': { rel_type: 'm.replace', event_id: '$reel' } })] } } }); return J(r, {}); }
    if (/alo\/reel/.test(u)) { pedidos.push('reel ' + new URL(u).searchParams.get('url')); return reelMal ? J(r, { error: 'no' }, 500) : J(r, { mxc: 'mxc://alo/video', mime: 'video/mp4', w: 720, h: 1280, tam: 10, autor: 'alguien' }); }
    if (/media\/(download|thumbnail)/.test(u)) return r.fulfill({ contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: PNG });
    if (/send\/m.room.message/.test(u)) { pedidos.push('mandar'); return J(r, { event_id: '$mio' }); }
    return J(r, {});
  });
}
const entrar = p => p.evaluate(hs => { Almacen.escribir('sesion', true); Almacen.escribir('servidor', hs); Almacen.escribir('matrix', { hs, token: 't', usuario: '@v:alo', dispositivo: 'D' }); Almacen.escribir('cuenta', { nombre: 'Vicente', usuario: '@v:alo', servidor: hs, modo: 'servidor', estado: 'en_linea' }); Almacen.escribir('bienvenidaPuentes:@v:alo', true); const f = Almacen.leer('prefs', {}); f.demo = false; Almacen.escribir('prefs', f); }, HS);

async function enElPC(b) {
  const ctx = await b.newContext({ viewport: { width: 1240, height: 860 }, serviceWorkers: 'block' }); await servidor(ctx);
  const p = await ctx.newPage(), errores = []; p.on('pageerror', e => errores.push(e.message));
  await p.goto(APP); await entrar(p); await p.reload();
  revisar(await hasta(p, () => typeof App !== 'undefined' && App._S.chats['mx:!ig:alo'] && App._S.chats['mx:!wa:alo'] && document.querySelectorAll('#items [data-chat]').length === 2), 'entran los chats');
  const previas = await p.evaluate(() => [...document.querySelectorAll('#items [data-chat] .f-msj')].map(x => x.innerText.replace(/\s+/g, ' ').trim()));
  revisar(previas.some(x => /Te mandó un reel$/.test(x)) && previas.some(x => /Te mandó un reel de Instagram$/.test(x)), 'la lista dice «te mandó un reel»: ' + JSON.stringify(previas));
  revisar(await p.evaluate(() => !/reels vistos/i.test(document.body.innerText)), 'ya no sale «0 reels vistos»');
  revisar(await hasta(p, () => /Renueva tu Instagram/.test(document.body.innerText)), 'con la sesión antigua de Instagram ofrece renovarla');

  /* el reel de Instagram que venía solo con la foto */
  await p.evaluate(() => window.aloAbrirChat('mx:!ig:alo')); await p.waitForSelector('#pChat [data-ver-aqui]');
  await p.screenshot({ path: OUT + 'reel-chat.png' });
  await p.click('#pChat [data-ver-aqui]');
  revisar(await hasta(p, () => App._S.chats['mx:!ig:alo'].mensajes[0].media.tipo === 'video'), 'al tocarlo se le pide a Instagram y queda como video en el chat');
  revisar(await hasta(p, () => document.querySelector('.v-wmp video')) && pedidos.includes('resolver'), 'y se abre en el Reproductor de Aló!');
  revisar(await p.evaluate(() => !App._S.chats['mx:!ig:alo'].mensajes[0].editado), 'sin decir «editado»');
  await p.evaluate(() => Ventanas.cerrarTodas());

  /* el enlace de un reel que llegó por WhatsApp */
  await p.evaluate(() => window.aloAbrirChat('mx:!wa:alo')); await p.waitForSelector('#pChat .cmp-video');
  revisar(await p.evaluate(() => !/https:/.test(document.querySelector('#pChat .burbuja .txt').innerText)), 'por WhatsApp sale una tarjeta, no el enlace largo');
  await p.click('#pChat .cmp-video'); revisar(await hasta(p, () => document.querySelector('.v-wmp video')) && pedidos.some(x => x.startsWith('reel https://www.instagram.com/reel/CuZT_BJoN7Q/')), 'y el video se ve en el Reproductor');
  await p.evaluate(() => Ventanas.cerrarTodas()); reelMal = true;
  await p.click('#pChat .cmp-video'); revisar(await hasta(p, () => { const i = document.querySelector('.v-ver iframe'); return i && i.src === 'https://www.instagram.com/reel/CuZT_BJoN7Q/embed/'; }), 'si Instagram no lo suelta, sale su cuadro oficial');
  await p.evaluate(() => Ventanas.cerrarTodas());
  const enl = await p.evaluate(() => ['https://youtu.be/dQw4w9WgXcQ?t=43s', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x', 'https://m.youtube.com/shorts/dQw4w9WgXcQ', 'https://www.tiktok.com/@a.b/video/7301234567890123456', 'https://instagram.com/yo/p/Cabcde_123/', 'https://www.instagram.com/stories/a/1/', 'https://youtube.com.malo.cl/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)'].map(x => { const v = VerAqui.leer(x); return v ? v.de + ':' + v.id : null; }));
  revisar(JSON.stringify(enl) === JSON.stringify(['yt:dQw4w9WgXcQ', 'yt:dQw4w9WgXcQ', 'yt:dQw4w9WgXcQ', 'tt:7301234567890123456', 'ig:Cabcde_123', null, null, null]), 'reconoce los enlaces buenos y no los truchos: ' + JSON.stringify(enl));

  /* un mensaje que la otra app no recibió */
  await p.fill('#pChat textarea', 'hola'); await p.press('#pChat textarea', 'Enter'); await hasta(p, () => App._S.chats['mx:!wa:alo'].mensajes.some(m => m.id === '$mio'));
  cola.push({ '!wa:alo': { timeline: { events: [{ type: 'com.beeper.message_send_status', sender: '@whatsappbot:alo', event_id: '$st', origin_server_ts: Date.now(), content: { 'm.relates_to': { rel_type: 'm.reference', event_id: '$mio' }, status: 'FAIL_RETRIABLE', message: 'not connected to WhatsApp' } }] } } });
  revisar(await hasta(p, () => [...document.querySelectorAll('#pChat .m-falla')].some(x => /Mándalo de nuevo/.test(x.innerText) && /WhatsApp no contestó/.test(x.firstElementChild.title))), 'si no le llegó, ESE mensaje trae «Mándalo de nuevo», con el motivo en castellano');
  cola.push({ '!wa:alo': { timeline: { events: [{ type: 'com.beeper.message_send_status', sender: '@whatsappbot:alo', event_id: '$st2', origin_server_ts: Date.now(), content: { 'm.relates_to': { rel_type: 'm.reference', event_id: '$mio' }, status: 'SUCCESS' } }] } } });
  revisar(await hasta(p, () => !/no llegó/.test(document.querySelector('#pChat').innerText)), 'y si después llegó, se borra la marca');

  /* la fila que aprietas no se mueve ni se rehace mientras llegan mensajes */
  const c = await p.evaluate(() => { const f = document.querySelector('#items [data-chat="mx:!ig:alo"]'), r = f.getBoundingClientRect(); window.__f = f; return [r.x + 60, r.y + r.height / 2]; });
  await p.mouse.move(...c); await p.mouse.down();
  for (let i = 0; i < 3; i++) cola.push({ '!wa:alo': { timeline: { events: [msj('@whatsapp_1:alo', { msgtype: 'm.text', body: 'otro ' + i })] } } });
  await hasta(p, () => App._S.chats['mx:!wa:alo'].mensajes.some(m => m.texto === 'otro 2')); await espera(150); await p.mouse.up();
  revisar(await hasta(p, () => App._S.actual === 'mx:!ig:alo', null, 2000), 'el clic abre el chat que apretaste aunque estén llegando mensajes');
  revisar(await p.evaluate(() => window.__f.isConnected), 'y la fila es la misma (no se rehace la lista entera)');

  /* el video de la llamada: sin marco negro y llenando */
  const ll = await p.evaluate(() => {
    const hacer = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#c84'; f(x); return c; };
    const r = o => o && [o.x, o.y, o.w, o.h].map(v => Math.round(v * 100));
    return { marco: r(Llamadas.marcoNegro(hacer(640, 480, x => x.fillRect(160, 0, 320, 480)))), lleno: r(Llamadas.marcoNegro(hacer(640, 480, x => x.fillRect(0, 0, 640, 480)))), oscuro: r(Llamadas.marcoNegro(hacer(640, 480, () => {}))), sombra: r(Llamadas.marcoNegro(hacer(640, 480, x => x.fillRect(0, 0, 400, 480)))) };
  });
  revisar(ll.marco && Math.abs(ll.marco[2] - 48) < 6 && ll.marco[3] === 100 && !ll.lleno && !ll.oscuro && !ll.sombra, 'la cámara que viene con marco negro se recorta, y una pieza oscura no: ' + JSON.stringify(ll));
  revisar(!errores.length, 'sin errores en el PC' + (errores.length ? ': ' + errores[0] : '')); await ctx.close();
}

async function enElCelu(b) {
  /* el QR: alo://entrar#h=…&c=… con un servidor de verdad (chiquito) que recibe la llave */
  const llave = 'AbCdEfGhIjKlMnOpQrStUvWxYz012345'; let recibida = '';
  const s = http.createServer((q, r) => { let t = ''; q.on('data', d => { t += d; }); q.on('end', () => { r.setHeader('access-control-allow-origin', '*'); r.setHeader('access-control-allow-headers', '*'); r.setHeader('content-type', 'application/json'); if (/vincular\/entrar/.test(q.url) && q.method === 'POST') { recibida = JSON.parse(t).codigo; return r.end(JSON.stringify({ user_id: '@v:alo', access_token: 't', device_id: 'D' })); } if (/\/sync/.test(q.url)) return r.end(JSON.stringify({ next_batch: 'a', rooms: {} })); r.end('{}'); }); }).listen(9196);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-G991B) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36' });
  await ctx.addInitScript(l => { window.ALO_CONFIG = { nativo: 'android' }; let x = 'alo://entrar#h=' + encodeURIComponent('http://10.255.255.1:8008,http://localhost:9196') + '&c=' + l; window.AloAndroid = { buscarServidor() { setTimeout(() => window.AloBusquedaFin && window.AloBusquedaFin(1), 50); }, enlacePendiente() { const y = x; x = ''; return y; }, salaPendiente: () => '', version: () => '0.9.4' }; }, llave);
  const p = await ctx.newPage(), errores = []; p.on('pageerror', e => errores.push(e.message)); await p.goto(APP);
  revisar(await hasta(p, () => /¿Entrar al Aló! de tu PC\?/.test(document.body.innerText)), 'celu: el QR del PC abre la app preguntando si entras'); await p.screenshot({ path: OUT + 'celu-qr.png' });
  await p.click('[data-e=entrarQr]'); revisar(await hasta(p, () => typeof Matrix !== 'undefined' && !!Matrix.sesion() && !!document.querySelector('#items')) && recibida === llave, 'y con un toque entra (por la dirección que contesta)');

  /* el fin del Paseo: en el celu quedaba en un panel vacío */
  await p.evaluate(() => { Ventanas.cerrarTodas(); App._S.chats = App._S.chats; App.practica({ id: 'pr', persona: 'pr', con: 'paseo', red: 'alo', nombre: 'Práctica', estado: 'en_linea', mensaje: '', emoji: '📞', fondo: 'f2', historias: [] }, { id: 'pr', contacto: 'pr', red: 'alo', con: 'paseo', mensajes: [] }, { leer() {}, teclear() {}, leido() {} }); window.aloAbrirChat('pr'); });
  const dentro = await hasta(p, () => document.querySelector('.app').classList.contains('en-chat')); await p.evaluate(() => App.quitarChat('pr'));
  revisar(dentro && await p.evaluate(() => !document.querySelector('.app').classList.contains('en-chat') && document.querySelector('#items').getBoundingClientRect().width > 200), 'celu: si el chat que miras desaparece, vuelves a la lista'); revisar(!errores.length, 'sin errores en el celu' + (errores.length ? ': ' + errores[0] : '')); await ctx.close(); s.close();

  /* con el PC apagado */
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), q = await c2.newPage(); await q.goto(APP);
  await q.evaluate(() => { const hs = 'http://10.255.255.1:8008'; Almacen.escribir('sesion', true); Almacen.escribir('matrix', { hs, token: 't', usuario: '@v:alo', dispositivo: 'D' }); Almacen.escribir('cuenta', { nombre: 'V', usuario: '@v:alo', servidor: hs, modo: 'servidor', estado: 'en_linea' }); const f = Almacen.leer('prefs', {}); f.demo = false; Almacen.escribir('prefs', f); });
  const z = Date.now(); await q.reload({ waitUntil: 'commit' }); revisar(await hasta(q, () => /Tu PC no contesta/.test(document.body.innerText), null, 12000), 'con el PC apagado lo dice en ' + Math.round((Date.now() - z) / 100) / 10 + ' s'); await q.screenshot({ path: OUT + 'pc-apagado.png' }); await c2.close();

  /* la página del QR */
  const c3 = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/140 Mobile' }), w = await c3.newPage(), afuera = []; w.on('request', r => { if (!r.url().startsWith(APP) && !r.url().startsWith('data:')) afuera.push(r.url()); });
  await w.goto(APP + 'celu.html#h=' + encodeURIComponent('http://192.168.1.5:8008') + '&c=' + llave); revisar(await w.getAttribute('#abrir', 'href') === 'alo://entrar#h=http%3A%2F%2F192.168.1.5%3A8008&c=' + llave && !afuera.length, 'celu.html arma el enlace y no le manda nada a nadie'); await w.screenshot({ path: OUT + 'celu-html.png' });
  await w.goto(APP + 'aviso.html'); await w.goto(APP + 'celu.html#h=javascript:alert(1)&c=' + llave); revisar(await w.getAttribute('#abrir', 'href') === '#', 'y no acepta direcciones raras'); await c3.close();
}
(async () => { const b = await chromium.launch(); await Promise.all([enElPC(b), enElCelu(b)].map(x => x.catch(e => revisar(false, 'la prueba se cayó: ' + e.message.split('\n')[0])))); await b.close(); console.log(fallas.length ? '\nFALLAS: ' + fallas.length : '\nTODO BIEN'); process.exit(fallas.length ? 1 : 0); })();
