// Prueba de «que se vea igual en la app que sea» (0.8.1), con el Servidor de Aló! de verdad y dos personas:
//  · un GIF, un sticker con movimiento y una foto llegan a WhatsApp como WebP de 512 y a Instagram como GIF transparente,
//    sin perder el movimiento, los colores ni los tiempos (se abren con otro programa: Pillow);
//  · lo ya convertido no se convierte de nuevo; «crear sticker» con una foto; pegar un GIF con Ctrl+V;
//  · los GIF que llegan como video se mueven solos, y se guardan como sticker;
//  · la ubicación a Instagram: foto del mapa con su aguja + enlace, y en Aló! un solo mapa.
// Uso: bash scripts/empaquetar.sh servidor ; python3 -m http.server 8731 & ; node test/prueba_igual.js
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const OUT = (process.env.SALIDA || os.tmpdir()) + '/', APP = process.env.ALO || 'http://localhost:8731/', FIX = path.join(__dirname, 'stickers');
const BIN = process.env.ALO_SERVIDOR || path.join(__dirname, '..', 'servidor', 'AloServidor');
const PUERTO = 8171, SRV = 'http://localhost:' + PUERTO, datos = fs.mkdtempSync(path.join(os.tmpdir(), 'alo-igual-'));
const fallas = [], errores = [], espera = ms => new Promise(r => setTimeout(r, ms));
const revisar = (ok, que) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + que); if (!ok) fallas.push(que); };
const hasta = (p, fn, arg, ms = 9000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const PNG = fs.readFileSync(path.join(__dirname, '..', 'img', 'iconos', 'alo-96.png'));
/* se mira con Pillow, no con lo mismo que lo hizo */
const mirar = b => { const f = path.join(datos, 'x' + Math.random()); fs.writeFileSync(f, b); return JSON.parse(execFileSync('python3', ['-I', '-c', `
import sys,json
from PIL import Image
im=Image.open(sys.argv[1]); n=getattr(im,'n_frames',1); ms=[]; cx=[]
for i in range(n):
    im.seek(i); im.load(); ms.append(im.info.get('duration',0)); f=im.convert('RGBA'); a=f.getchannel('A').point(lambda v:255 if v>128 else 0); b=a.getbbox(); cx.append(b[0] if b else -1)
im.seek(0); f=im.convert('RGBA'); w,h=f.size; b=f.getchannel('A').getbbox()
rojo=sum(1 for p in f.get_flattened_data() if p[3]>128 and p[0]>190 and p[1]<90 and p[2]<110)
print(json.dumps(dict(formato=im.format,w=w,h=h,n=n,ms=ms,x=cx,esquina=f.getpixel((0,0))[3],rojo=rojo/(w*h))))`, f]).toString()); };

(async () => {
  const mapa = http.createServer((q, r) => { r.setHeader('Content-Type', 'image/png'); r.end(PNG); }).listen(0);
  const srv = spawn(BIN, ['-datos', datos, '-puerto', String(PUERTO), '-sin-actualizar'], { stdio: 'ignore', env: Object.assign({}, process.env, { ALO_MAPA: 'http://127.0.0.1:' + mapa.address().port }) });
  process.on('exit', () => srv.kill());
  for (let i = 0; i < 80; i++) { try { if ((await fetch(SRV + '/_matrix/client/versions')).ok) break; } catch (e) { /* todavía no */ } await espera(100); }
  const inv = JSON.parse(fs.readFileSync(path.join(datos, 'config.json'))).invitacion;
  const api = async (tok, m, ruta, c) => (await fetch(SRV + ruta, { method: m, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: c ? JSON.stringify(c) : undefined })).json();
  const crear = async u => { const c = { username: u, password: 'clave-' + u }, r = await (await fetch(SRV + '/_matrix/client/v3/register', { method: 'POST', body: JSON.stringify(c) })).json();
    return (await fetch(SRV + '/_matrix/client/v3/register', { method: 'POST', body: JSON.stringify(Object.assign(c, { auth: { type: 'm.login.registration_token', token: inv, session: r.session } })) })).json(); };
  const yo = await crear('vicente'), cami = await crear('cami');
  const sala = (await api(cami.access_token, 'POST', '/_matrix/client/v3/createRoom', { is_direct: true, invite: ['@vicente:alo'], preset: 'trusted_private_chat' })).room_id, CHAT = 'mx:' + sala, R = encodeURIComponent(sala);
  const ultimos = async (n = 1) => (await api(cami.access_token, 'GET', `/_matrix/client/v3/rooms/${R}/messages?dir=b&limit=12`)).chunk.filter(e => e.sender === '@vicente:alo' && e.type !== 'm.room.member').slice(0, n);
  const bajar = async mxc => Buffer.from(await (await fetch(SRV + '/_matrix/client/v1/media/download/' + mxc.slice(6), { headers: { Authorization: 'Bearer ' + cami.access_token } })).arrayBuffer());
  const subir = async (f, tipo) => (await (await fetch(SRV + '/_matrix/media/v3/upload', { method: 'POST', headers: { Authorization: 'Bearer ' + cami.access_token, 'Content-Type': tipo }, body: fs.readFileSync(f) })).json()).content_uri;

  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1200, height: 800 } });
  await c.route('**/alo-config.js*', r => r.fulfill({ contentType: 'text/javascript', body: 'window.ALO_CONFIG=' + JSON.stringify({ servidor: SRV }) }));
  const p = await c.newPage(); p.setDefaultTimeout(9000);
  p.on('pageerror', e => errores.push('PAGEERROR: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errores.push(m.text()); });
  await p.goto(APP);
  await p.evaluate(([hs, j]) => { Almacen.escribir('matrix', { hs, usuario: j.user_id, token: j.access_token, dispositivo: j.device_id }); Almacen.escribir('cuenta', { nombre: 'Vicente', usuario: '@vicente:alo', estado: 'en_linea', modo: 'servidor' }); Almacen.escribir('sesion', true); Almacen.escribir('bienvenidaPuentes:@vicente:alo', true); }, [SRV, yo]);
  await p.reload(); await hasta(p, id => Matrix.listo() && App._S.chats[id], CHAT, 12000);
  const como = red => p.evaluate(([id, red]) => { App._S.chats[id].red = red; }, [CHAT, red]); /* el mismo chat, como si fuera de otra app */
  await p.click(`[data-chat="${CHAT}"]`); await p.waitForSelector('.p-chat [data-a=stickers]');
  const mandar = async (red, f) => { await como(red); const antes = (await ultimos())[0]; await p.setInputFiles('.p-chat input[type=file]', path.join(FIX, f)); let e = null; for (let i = 0; i < 80; i++) { [e] = await ultimos(); if (e && (!antes || e.event_id !== antes.event_id)) break; await espera(120); } return e; };

  /* ---------- un GIF, a cada app ---------- */
  let e = await mandar('wa', 'mueve.gif'), m = mirar(await bajar(e.content.url));
  revisar(e.type === 'm.sticker' && e.content.info.mimetype === 'image/webp' && e.content.info.w === 512 && m.formato === 'WEBP' && m.w === 512 && m.h === 512, 'GIF → WhatsApp: sale como sticker, WebP de 512×512');
  revisar(m.n === 6 && m.ms.every(x => x === 120) && m.x[5] > m.x[0] + 100 && m.esquina === 0 && m.rojo > .05, 'GIF → WhatsApp: con su movimiento, su velocidad, su color y el fondo transparente ' + JSON.stringify({ n: m.n, ms: m.ms[0], rojo: +m.rojo.toFixed(2) }));
  revisar(e.content.info.size <= 500 * 1024, 'GIF → WhatsApp: pesa menos de 500 KB (' + Math.round(e.content.info.size / 1024) + ' KB)');
  e = await mandar('ig', 'mueve.gif'); m = mirar(await bajar(e.content.url));
  revisar(e.type === 'm.sticker' && e.content.info.mimetype === 'image/gif' && m.formato === 'GIF' && m.n === 6 && m.ms.every(x => x === 120) && m.x[5] > m.x[0] + 60 && m.esquina === 0 && m.rojo > .05, 'GIF → Instagram: sticker en GIF con fondo transparente y movimiento ' + JSON.stringify({ w: m.w, n: m.n, rojo: +m.rojo.toFixed(2) }));
  revisar(await hasta(p, () => App._S.stickers.length === 1 || App._S.stickers.length === 2), 'queda en «Mis stickers» para reusarlo');

  /* ---------- un sticker que te mandaron (WebP con movimiento, no cuadrado) ---------- */
  const mxc = await subir(path.join(FIX, 'mueve.webp'), 'image/webp');
  await api(cami.access_token, 'PUT', `/_matrix/client/v3/rooms/${R}/send/m.sticker/s1`, { body: 'Bailando', url: mxc, info: { mimetype: 'image/webp', w: 160, h: 120 } });
  await hasta(p, x => App._S.stickers.some(s => s.mxc === x), mxc);
  const desdePanel = async red => { await como(red); const antes = (await ultimos())[0]; await p.click('.p-chat [data-a=stickers]'); await p.waitForSelector('.panel-stickers'); const i = await p.evaluate(x => App._S.stickers.findIndex(s => s.mxc === x), mxc); await p.click(`.panel-stickers [data-st="${i}"]`); let e = null; for (let i = 0; i < 80; i++) { [e] = await ultimos(); if (e.event_id !== antes.event_id) break; await espera(120); } return e; };
  e = await desdePanel('wa'); m = mirar(await bajar(e.content.url));
  revisar(m.formato === 'WEBP' && m.n === 6 && m.w === 512 && m.h === 512 && m.esquina === 0, 'sticker de otra app → WhatsApp: cuadrado de 512 y se sigue moviendo (antes quedaba quieto) ' + JSON.stringify(m));
  e = await desdePanel('ig'); m = mirar(await bajar(e.content.url)); const primera = e.content.url;
  revisar(m.formato === 'GIF' && m.n === 6 && m.esquina === 0, 'sticker de WhatsApp → Instagram: como sticker, no como foto');
  e = await desdePanel('ig');
  revisar(e.content.url === primera, 'lo ya convertido no se convierte ni se sube de nuevo');
  await p.screenshot({ path: OUT + 'g1-stickers.png' });

  /* ---------- crear uno con una foto, y pegar con Ctrl+V ---------- */
  await como('wa'); let antes = (await ultimos())[0];
  await p.click('.p-chat [data-a=stickers]'); await p.setInputFiles('.panel-stickers input[type=file]', path.join(FIX, 'quieto.png')); await p.waitForSelector('.cr canvas'); await espera(500); await p.click('[data-cr=mandar]');
  for (let i = 0; i < 60; i++) { [e] = await ultimos(); if (e.event_id !== antes.event_id) break; await espera(120); }
  m = mirar(await bajar(e.content.url));
  revisar(e.type === 'm.sticker' && m.formato === 'WEBP' && m.n === 1 && m.w === 512 && m.rojo > .05, '«Crear sticker» con una foto: se abre el taller y se manda ' + JSON.stringify([e.type, m]));
  await como('ig'); antes = e;
  await p.evaluate(b64 => { const b = Uint8Array.from(atob(b64), x => x.charCodeAt(0)), d = new DataTransfer(); d.items.add(new File([b], 'pegado.gif', { type: 'image/gif' })); document.querySelector('.p-chat textarea').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, fs.readFileSync(path.join(FIX, 'mueve.gif')).toString('base64'));
  for (let i = 0; i < 60; i++) { [e] = await ultimos(); if (e.event_id !== antes.event_id) break; await espera(120); }
  revisar(e.type === 'm.sticker' && e.content.info.mimetype === 'image/gif', 'pegar un GIF con Ctrl+V: sale como sticker');

  /* ---------- un GIF que llega como video (así los mandan WhatsApp e Instagram) ---------- */
  const web = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 120; c.height = 90; const g = c.getContext('2d'), s = c.captureStream(20), r = new MediaRecorder(s, { mimeType: 'video/webm' }), l = []; r.ondataavailable = e => l.push(e.data); r.start(); for (let i = 0; i < 16; i++) { g.fillStyle = '#fff'; g.fillRect(0, 0, 120, 90); g.fillStyle = '#e02a38'; g.fillRect(i * 6, 20, 40, 50); await new Promise(ok => setTimeout(ok, 50)); } await new Promise(ok => { r.onstop = ok; r.stop(); }); const b = new Uint8Array(await new Blob(l).arrayBuffer()); let t = ''; b.forEach(x => { t += String.fromCharCode(x); }); return btoa(t); });
  fs.writeFileSync(path.join(datos, 'g.webm'), Buffer.from(web, 'base64'));
  const vmxc = await subir(path.join(datos, 'g.webm'), 'video/webm');
  await api(cami.access_token, 'PUT', `/_matrix/client/v3/rooms/${R}/send/m.room.message/v1`, { msgtype: 'm.video', body: 'gif.webm', url: vmxc, info: { mimetype: 'video/webm', w: 120, h: 90, 'fi.mau.gif': true } });
  revisar(await hasta(p, () => { const v = document.querySelector('.m-gif'); return v && !v.paused && v.readyState >= 2 && v.loop && v.muted; }), 'un GIF que te mandan (viene como video) se mueve solo en el chat');
  const n0 = await p.evaluate(() => App._S.stickers.length);
  await p.hover('.burbuja:has(.m-gif)'); await p.click('.burbuja:has(.m-gif) .b-acc'); await p.click('.menu-msj [data-m=sticker]');
  revisar(await hasta(p, n => App._S.stickers.length === n + 1 && App._S.stickers[0].mime === 'image/webp', n0, 15000), 'y se puede guardar como sticker');
  m = mirar(await bajar(await p.evaluate(() => App._S.stickers[0].mxc)));
  revisar(m.formato === 'WEBP' && m.n >= 4 && m.w === 512, 'el GIF guardado conserva el movimiento (' + m.n + ' cuadros)');

  /* ---------- ubicación a Instagram ---------- */
  await como('ig'); await p.click('.p-chat [data-a=lugar]'); await p.waitForSelector('.mp-mandar input'); await p.fill('.mp-mandar input', 'La Moneda'); await p.click('.mp-mandar [type=submit]');
  let dos = []; for (let i = 0; i < 80; i++) { dos = await ultimos(2); if (dos[0].content['cl.alo.oculto']) break; await espera(120); }
  revisar(dos[1].content.msgtype === 'm.image' && dos[1].content.info.w === 720 && dos[1].content['cl.alo.lugar'].nombre === 'La Moneda' && /^📍 La Moneda\nhttps:\/\/maps\.google\.com\/\?q=-33\./.test(dos[0].content.body), 'ubicación → Instagram: la foto del mapa y debajo el enlace');
  fs.writeFileSync(OUT + 'g2-mapa-ig.jpg', await bajar(dos[1].content.url));
  await p.reload(); await hasta(p, id => Matrix.listo() && App._S.chats[id] && App._S.chats[id].mensajes.some(x => x.lugar), CHAT, 12000);
  const l = await p.evaluate(id => App._S.chats[id].mensajes.filter(x => x.lugar || /maps\.google/.test(x.texto || '')).map(x => ({ n: x.lugar && x.lugar.nombre, t: x.texto, m: !!x.media })), CHAT);
  revisar(l.length === 1 && l[0].n === 'La Moneda' && !l[0].t && !l[0].m, 'en Aló! se ve como un solo mapa, no como foto y enlace');

  await b.close(); srv.kill(); mapa.close();
  revisar(!errores.length, 'sin errores de JavaScript' + (errores.length ? ':\n  ' + errores.slice(0, 8).join('\n  ') : ''));
  console.log(fallas.length ? '\n' + fallas.length + ' FALLAS' : '\nTODO BIEN');
  process.exit(fallas.length ? 1 : 0);
})().catch(e => { console.error('SE CAYÓ LA PRUEBA', e); process.exit(2); });
