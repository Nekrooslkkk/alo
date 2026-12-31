// Prueba de lo nuevo de la 0.8, con el Servidor de Aló! de verdad:
//  · candado: patrón puesto con el mouse, se bloquea, no se lee nada, malo/bueno, el mismo en otro equipo, melodía y PIN;
//    en el PC un clic ya no basta para entrar ni para cambiar la contraseña;
//  · equipos conectados: se ven y se cierran a distancia;
//  · ubicaciones: mandar una (mapa de verdad), recibirla como mapa y entender lo que mandan WhatsApp y los enlaces de Google Maps;
//  · actualizarse sola: con la app abierta y a medio escribir, espera; al terminar se recarga, vuelve al mismo chat y al texto;
//  · la franja «WhatsApp se está reconectando» y el botón para volver a conectar.
// Uso: bash scripts/empaquetar.sh servidor ; python3 -m http.server 8731 & ; node test/prueba_ocho.js
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const OUT = (process.env.SALIDA || os.tmpdir()) + '/', APP = process.env.ALO || 'http://localhost:8731/';
const BIN = process.env.ALO_SERVIDOR || path.join(__dirname, '..', 'servidor', 'AloServidor');
const PUERTO = 8151, SRV = 'http://localhost:' + PUERTO, datos = fs.mkdtempSync(path.join(os.tmpdir(), 'alo-ocho-'));
const fallas = [], errores = [], espera = ms => new Promise(r => setTimeout(r, ms));
const revisar = (ok, que) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + que); if (!ok) fallas.push(que); };
const hasta = (p, fn, arg, ms = 9000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const cfg = () => JSON.parse(fs.readFileSync(path.join(datos, 'config.json'), 'utf8'));
/* un cuadrito de mapa de mentira: no se le pide nada a OpenStreetMap en las pruebas */
const PNG = fs.readFileSync(path.join(__dirname, '..', 'img', 'iconos', 'alo-96.png'));
let cuadritos = 0;

(async () => {
  const mapa = http.createServer((q, r) => { cuadritos++; r.setHeader('Content-Type', 'image/png'); r.end(PNG); }).listen(0);
  const srv = spawn(BIN, ['-datos', datos, '-puerto', String(PUERTO), '-sin-actualizar'], { stdio: 'ignore', env: Object.assign({}, process.env, { ALO_MAPA: 'http://127.0.0.1:' + mapa.address().port }) });
  process.on('exit', () => srv.kill()); /* aunque la prueba se caiga, no queda un servidor suelto */
  for (let i = 0; i < 80; i++) { try { if ((await fetch(SRV + '/_matrix/client/versions')).ok) break; } catch (e) { /* todavía no */ } await espera(100); }
  const admin = async (ruta, c) => (await fetch(SRV + ruta, { method: 'POST', headers: { 'X-Alo-Admin': cfg().admin, 'Content-Type': 'application/json' }, body: JSON.stringify(c) })).json();
  const api = async (tok, m, ruta, c) => (await fetch(SRV + ruta, { method: m, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: c ? JSON.stringify(c) : undefined })).json();
  const crear = async (u, clave) => { const c = { username: u, password: clave }, r = await (await fetch(SRV + '/_matrix/client/v3/register', { method: 'POST', body: JSON.stringify(c) })).json();
    return (await fetch(SRV + '/_matrix/client/v3/register', { method: 'POST', body: JSON.stringify(Object.assign(c, { auth: { type: 'm.login.registration_token', token: cfg().invitacion, session: r.session } })) })).json(); };
  await crear('vicente', 'laclavedeantes');
  const cami = await crear('cami', 'clavecami'), sala = (await api(cami.access_token, 'POST', '/_matrix/client/v3/createRoom', { is_direct: true, invite: ['@vicente:alo'], preset: 'trusted_private_chat' })).room_id;
  const decir = (tipo, c) => api(cami.access_token, 'PUT', `/_matrix/client/v3/rooms/${encodeURIComponent(sala)}/send/${tipo}/t${Math.random()}`, c);
  const CHAT = 'mx:' + sala;

  const b = await chromium.launch();
  const abrir = async (ctx, conf, q, clave) => {
    const c = await b.newContext(ctx);
    await c.route('**/alo-config.js*', r => r.fulfill({ contentType: 'text/javascript', body: 'window.ALO_CONFIG=' + JSON.stringify(conf) }));
    const p = await c.newPage(); p.setDefaultTimeout(8000);
    (global.paginas = global.paginas || []).push(p);
    p.on('pageerror', e => errores.push(q + ' PAGEERROR: ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errores.push(q + ' ' + m.text()); });
    await p.goto(APP);
    if (clave) {
      await p.evaluate(async ([hs, u, k]) => {
        const j = await (await fetch(hs + '/_matrix/client/v3/login', { method: 'POST', body: JSON.stringify({ type: 'm.login.password', identifier: { type: 'm.id.user', user: u }, password: k, initial_device_display_name: 'Prueba ' + u }) })).json();
        Almacen.escribir('servidor', hs); Almacen.escribir('matrix', { hs, usuario: j.user_id, token: j.access_token, dispositivo: j.device_id });
        Almacen.escribir('cuenta', { nombre: 'Vicente', usuario: '@vicente:alo', correo: '', estado: 'en_linea', modo: 'servidor' }); Almacen.escribir('sesion', true);
        Almacen.escribir('bienvenidaPuentes:@vicente:alo', true);
      }, [SRV, 'vicente', clave]);
      await p.reload();
      await hasta(p, () => Matrix.listo() && !document.querySelector('#app').hidden, null, 12000);
    }
    return p;
  };
  const conf = { servidor: SRV }, celu = { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true };
  const uno = await abrir({ viewport: { width: 1280, height: 800 } }, conf, 'uno', 'laclavedeantes');
  revisar(await uno.evaluate(() => Matrix.listo()), 'adentro con una cuenta de verdad');
  await uno.evaluate(() => Ventanas.cerrarTodas());

  /* ---------- candado ---------- */
  const opciones = async p => { await p.click('#orbe'); await p.click('.inicio [data-m="privacidad"]'); await hasta(p, () => !!document.querySelector('#opCandado .cd-tipos')); };
  const patron = async (p, sel, claves) => {
    /* que la ventana termine de abrirse: hasta que acabe su animación y los cubos dejen de moverse (con el PC cargado se demora más) */
    await p.waitForFunction(s => { const v = document.querySelector(s); return v && v.querySelector('.cd-patron') && !v.getAnimations({ subtree: true }).some(a => a.playState === 'running' && a.effect.getComputedTiming().endTime !== Infinity); }, sel, { timeout: 15000 }).catch(() => {});
    for (let i = 0, antes = null, quieto = 0; i < 60 && quieto < 3; i++) { const b = await p.locator(sel + ' .cd-patron').boundingBox().catch(() => null); quieto = b && antes && Math.abs(b.x - antes.x) + Math.abs(b.y - antes.y) + Math.abs(b.width - antes.width) < .5 ? quieto + 1 : 0; antes = b; await espera(80); }
    const c = await p.locator(sel + ' .cd-patron').boundingBox(), xy = n => [c.x + c.width * (((n - 1) % 3) * 100 + 50) / 300, c.y + c.height * (Math.floor((n - 1) / 3) * 100 + 50) / 300];
    await p.mouse.move(...xy(claves[0])); await p.mouse.down();
    for (const n of claves.slice(1)) await p.mouse.move(...xy(n), { steps: 6 });
    await p.mouse.up();
  };
  /* 0.9.14.2 · un equipo lento avisa el movimiento a saltos: por donde pasaste, cuenta igual; y por donde no, no */
  const saltos = await uno.evaluate(async () => {
    const caja = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:fixed;left:60px;top:60px;width:300px;z-index:99999' })), dibuja = async pts => {
      const v = Candado.pedir(caja, 'patron', ''), s = caja.querySelector('.cd-patron'), r = s.getBoundingClientRect(), ev = (q, [x, y]) => s.dispatchEvent(new PointerEvent(q, { bubbles: true, pointerId: 1, clientX: r.left + x * r.width / 300, clientY: r.top + y * r.height / 300 }));
      ev('pointerdown', pts[0]); pts.slice(1).forEach(q => ev('pointermove', q)); ev('pointerup', pts[pts.length - 1]); return (await v).clave;
    }; const l = [await dibuja([[50, 50], [50, 100], [50, 200], [50, 299], [150, 250]]), await dibuja([[50, 50], [150, 250]])]; caja.remove(); return l;
  });
  revisar(saltos[0] === '1478' && saltos[1] === '18', 'el patrón, con el movimiento a saltos: ' + saltos.join(' y '));
  await opciones(uno);
  revisar(await uno.evaluate(() => /no la puede mostrar/.test(document.querySelector('#opCandado').textContent) && document.querySelectorAll('.cd-equipos .cc-fila').length >= 1), 'Privacidad (menú de Aló!): candado, contraseña y equipos');
  await uno.click('[data-poner="patron"]'); await uno.waitForSelector('.cd-ventana .cd-patron');
  await patron(uno, '.cd-ventana', [1, 2, 3]);
  revisar(await hasta(uno, () => /Muy corto/.test((document.querySelector('.cd-ventana .le-error') || {}).textContent || '')), 'un patrón de 3 no vale');
  await espera(1200);
  await patron(uno, '.cd-ventana', [1, 4, 7, 8, 9]); await hasta(uno, () => /Otra vez/.test(document.querySelector('.cd-ventana').textContent));
  await uno.screenshot({ path: OUT + 'o1-patron.png' });
  await patron(uno, '.cd-ventana', [1, 4, 7, 8, 9]);
  revisar(await hasta(uno, () => !document.querySelector('.cd-ventana') && (Candado.local() || {}).tipo === 'patron'), 'patrón puesto (dibujado dos veces)');
  revisar(await uno.evaluate(() => !JSON.stringify(localStorage).includes('14789')), 'el patrón no queda escrito en ninguna parte del equipo');
  await hasta(uno, () => !!document.querySelector('[data-ahora]')); await uno.click('[data-ahora]');
  revisar(await hasta(uno, () => { const a = document.querySelector('#app'); return Candado.puesto() && getComputedStyle(a).visibility === 'hidden'; }), 'bloqueado: los chats no se ven');
  await decir('m.room.message', { msgtype: 'm.text', body: 'mensaje secreto' });
  await espera(900);
  await uno.screenshot({ path: OUT + 'o2-candado.png' });
  await patron(uno, '#candado', [1, 2, 3, 6]);
  revisar(await hasta(uno, () => /No es ese/.test(document.querySelector('#candado .le-error').textContent)), 'uno malo no abre');
  await espera(900);
  await patron(uno, '#candado', [1, 4, 7, 8, 9]);
  revisar(await hasta(uno, () => !Candado.puesto() && !document.querySelector('#candado')), 'el bueno abre');
  await uno.reload();
  revisar(await hasta(uno, () => Candado.puesto()), 'al reabrir Aló! parte con candado');
  await uno.evaluate(() => document.querySelector('#candado .cd-patron').focus());
  for (const k of '14789') await uno.keyboard.press(k);
  await uno.keyboard.press('Enter');
  revisar(await hasta(uno, () => !Candado.puesto()), 'también se puede con el teclado');

  /* 0.9.13 · «desde cada vez que se abre hasta cada 30 días, o tantas horas acumuladas» */
  await hasta(uno, () => Matrix.listo()); await uno.evaluate(() => Ventanas.cerrarTodas()); await opciones(uno);
  revisar(await uno.evaluate(() => { const l = [...document.querySelectorAll('[data-cada] option')].map(x => x.value); return ['m0', 'd30', 'h24'].every(x => l.includes(x)) && document.querySelector('[data-cada]').value === 'm5'; }), 'cada cuánto lo pide: desde cada vez que lo abres hasta 30 días, o por horas de uso');
  await uno.selectOption('[data-cada]', 'd30'); revisar(await uno.evaluate(() => /Te lo pide de nuevo el /.test(document.querySelector('[data-falta]').textContent)), 'y dice cuándo toca: ' + await uno.textContent('[data-falta]')); await espera(500); await uno.screenshot({ path: OUT + 'o2b-privacidad.png' });
  const cambiar = f => uno.evaluate(f), abre = async () => { await uno.waitForSelector('#candado .cd-patron'); await uno.evaluate(() => document.querySelector('#candado .cd-patron').focus()); for (const k of '14789') await uno.keyboard.press(k); await uno.keyboard.press('Enter'); return hasta(uno, () => !Candado.puesto()); };
  await uno.reload(); await hasta(uno, () => Matrix.listo()); await espera(500); revisar(await cambiar(() => !Candado.puesto()), 'cada 30 días: al reabrir no lo pide');
  await cambiar(() => { const x = Almacen.leer('candado', null); x.abierto = Date.now() - 31 * 864e5; Almacen.escribir('candado', x); }); await uno.reload(); revisar(await hasta(uno, () => Candado.puesto()), 'pasaron los 30 días: lo pide'); await abre();
  revisar(await cambiar(() => Date.now() - Candado.local().abierto < 60000), 'y al abrirlo vuelve a contar desde cero');
  await cambiar(() => { const x = Almacen.leer('candado', null); x.cada = 'h2'; x.usado = 36e5; Almacen.escribir('candado', x); }); await uno.reload(); await hasta(uno, () => Matrix.listo()); await espera(400); revisar(await cambiar(() => !Candado.puesto()), 'por horas: con 1 de 2 horas de uso no lo pide');
  await cambiar(() => { const x = Almacen.leer('candado', null); x.usado = 2.01 * 36e5; Almacen.escribir('candado', x); }); await uno.reload(); revisar(await hasta(uno, () => Candado.puesto()), 'juntaste las 2 horas: lo pide'); await abre();
  await cambiar(() => { const x = Almacen.leer('candado', null); x.cada = 'd30'; x.abierto = Date.now() + 3 * 864e5; Almacen.escribir('candado', x); }); await uno.reload(); revisar(await hasta(uno, () => Candado.puesto()), 'atrasarle el reloj al equipo no lo engaña'); await abre();
  await cambiar(() => { const x = Almacen.leer('candado', null); x.cada = ''; x.minutos = 5; Almacen.escribir('candado', x); });

  /* en el PC del servidor: el clic no basta */
  const pc = await abrir({ viewport: { width: 1280, height: 800 } }, { nativo: 'windows', servidor: SRV, servidorLocal: true }, 'PC');
  await pc.exposeFunction('aloServidor', () => ({ estado: 'listo' })); await pc.exposeFunction('aloEncenderServidor', () => true);
  await pc.exposeFunction('aloCuentasPC', () => admin('/_alo/admin/cuentas', {})); await pc.exposeFunction('aloEntrarPC', u => admin('/_alo/admin/entrar', { usuario: u }));
  await pc.exposeFunction('aloEntrarPCCon', (u, k) => admin('/_alo/admin/entrar', { usuario: u, candado: k }));
  await pc.exposeFunction('aloClaveNueva', (u, c) => admin('/_alo/admin/clave', { usuario: u, clave: c })); await pc.exposeFunction('aloClaveNuevaCon', (u, c, k) => admin('/_alo/admin/clave', { usuario: u, clave: c, candado: k }));
  await pc.reload(); await pc.waitForSelector('.le-cuenta', { timeout: 9000 }).catch(async e => { console.log(await pc.evaluate(() => document.querySelector('#login').innerText + JSON.stringify([typeof window.aloServidor, window.ALO_CONFIG])), errores); throw e; });
  revisar(await pc.evaluate(() => /Entrar con tu patrón/.test(document.querySelector('.le-cuenta').textContent)), 'PC: avisa que esa cuenta tiene patrón');
  await pc.click('.le-cuenta'); await pc.waitForSelector('.lg-panel .cd-patron, #lgFacil .cd-patron');
  revisar(await pc.evaluate(() => !Matrix.sesion()), 'PC: con un clic ya no se entra');
  await patron(pc, '.cd-aqui', [3, 6, 9, 8]);
  revisar(await hasta(pc, () => /No es ese/.test(document.querySelector('#lgFacil,.lg-panel').textContent)), 'PC: el patrón malo no entra');
  await pc.screenshot({ path: OUT + 'o3-pc-candado.png' });
  await patron(pc, '.cd-aqui', [1, 4, 7, 8, 9]);
  revisar(await hasta(pc, () => Matrix.sesion() && Matrix.listo() && !document.querySelector('#app').hidden, null, 12000), 'PC: con el patrón, adentro');
  await pc.evaluate(() => { if (Candado.puesto()) Candado.sacar(); Ventanas.cerrarTodas(); });
  await opciones(pc); await pc.click('[data-clave]'); await pc.waitForSelector('[name=nueva]');
  await pc.fill('[name=nueva]', 'laclavenueva'); await pc.fill('[name=otra]', 'laclavenueva'); await pc.click('.cd-ventana [type=submit]'); await pc.waitForSelector('.cd-abrir .cd-patron');
  await patron(pc, '.cd-abrir', [1, 4, 7, 8, 9]);
  revisar(await hasta(pc, () => !document.querySelector('[name=nueva]')), 'PC: contraseña nueva sin saber la vieja, pero con el candado');
  const entra = k => fetch(SRV + '/_matrix/client/v3/login', { method: 'POST', body: JSON.stringify({ type: 'm.login.password', identifier: { type: 'm.id.user', user: 'vicente' }, password: k }) }).then(r => r.status);
  revisar(await entra('laclavenueva') === 200 && await entra('laclavedeantes') === 403, 'la contraseña nueva sirve y la vieja no');
  /* en otro equipo: melodía, y desde ahí se cierran los demás */
  const cel = await abrir(celu, conf, 'celu', 'laclavenueva');
  await cel.evaluate(() => Ventanas.cerrarTodas());
  revisar(await hasta(cel, () => (Candado.local() || {}).tipo === 'patron', null, 9000), 'el celu se entera solo de que tu cuenta tiene candado');
  const tok = await cel.evaluate(() => Matrix.sesion().token);
  revisar((await api(tok, 'POST', '/_alo/candado', { tipo: 'pin', clave: '1234567' })).errcode === 'ALO_CANDADO', 'cambiar el candado pide el de ahora');
  await opciones(cel); await cel.click('[data-poner="melodia"]'); await cel.waitForSelector('.cd-ventana .cd-patron');
  await patron(cel, '.cd-ventana', [1, 4, 7, 8, 9]); await cel.waitForSelector('.cd-ventana .cd-notas', { timeout: 20000 });
  await cel.screenshot({ path: OUT + 'o4-melodia.png' });
  for (let v = 0; v < 2; v++) { for (const n of '13578') await cel.click(`.cd-notas [data-k="${n}"]`); await cel.click('.cd-ventana [data-k="listo"]'); await espera(500); }
  revisar(await hasta(cel, () => (Candado.local() || {}).tipo === 'melodia'), 'candado con una melodía inventada');
  /* 0.9.13 · una contraseña común y corriente */
  await hasta(cel, () => !document.querySelector('.ventana[data-id="candado-poner"]')); await cel.waitForSelector('[data-poner="clave"]'); await cel.click('[data-poner="clave"]'); await cel.waitForSelector('.cd-ventana .cd-notas'); for (const n of '13578') await cel.click(`.cd-notas [data-k="${n}"]`); await cel.click('.cd-ventana [data-k="listo"]');
  await cel.waitForSelector('.cd-ventana .cd-clave input'); await cel.fill('.cd-clave input', 'qwerty'); await cel.click('.cd-clave [type=submit]'); revisar(await hasta(cel, () => /primeros que prueban/.test(document.querySelector('.cd-ventana .le-error').textContent)), '«qwerty» no vale'); await espera(1700);
  await cel.fill('.cd-clave input', 'mi perro Ñoño 7'); await cel.screenshot({ path: OUT + 'o4b-clave.png' }); await cel.click('.cd-clave [type=submit]'); await hasta(cel, () => /Otra vez/.test(document.querySelector('.cd-ventana').textContent)); await cel.fill('.cd-clave input', 'mi perro Ñoño 7'); await cel.click('.cd-clave [type=submit]');
  revisar(await hasta(cel, () => (Candado.local() || {}).tipo === 'clave'), 'candado con una contraseña'); revisar(await cel.evaluate(() => !JSON.stringify(localStorage).includes('Ñoño')), 'y no queda escrita en ninguna parte'); await hasta(cel, () => !document.querySelector('.ventana[data-id="candado-poner"]'));
  await cel.evaluate(() => Candado.poner()); await cel.waitForSelector('#candado .cd-clave input'); await cel.screenshot({ path: OUT + 'o4c-clave.png' }); await cel.fill('#candado input', 'mi perro'); await cel.click('#candado [type=submit]'); revisar(await hasta(cel, () => /No es es/.test(document.querySelector('#candado .le-error').textContent)), 'una mala no abre');
  await cel.fill('#candado input', 'mi perro Ñoño 7'); await cel.click('#candado [type=submit]'); revisar(await hasta(cel, () => !Candado.puesto()), 'la buena abre');
  await cel.waitForSelector('[data-cerrar-todos]'); cel.on('dialog', d => d.accept()); await cel.click('[data-cerrar-todos]');
  revisar(await hasta(uno, () => !document.querySelector('#login').hidden && document.querySelector('#app').hidden, null, 4000), 'cerrar tu cuenta en los demás equipos: el otro queda afuera al tiro');
  await cel.evaluate(() => Ventanas.cerrarTodas());

  /* ---------- ubicaciones ---------- */
  await decir('m.room.message', { msgtype: 'm.location', body: 'Location: Estadio Monumental\nAv. Marathon 5300, Macul\nhttps://maps.google.com/?q=-33.506600,-70.605800', geo_uri: 'geo:-33.506600,-70.605800' });
  await decir('m.room.message', { msgtype: 'm.text', body: '📍 Mi ubicación: https://maps.google.com/?q=-33.4372,-70.6506' });
  await hasta(cel, id => App._S.chats[id] && App._S.chats[id].mensajes.filter(m => m.lugar).length === 2, CHAT);
  const l = await cel.evaluate(id => App._S.chats[id].mensajes.filter(m => m.lugar).map(m => ({ t: m.texto, l: m.lugar })), CHAT);
  revisar(l[0] && l[0].l.nombre === 'Estadio Monumental' && l[0].l.dir === 'Av. Marathon 5300, Macul' && !l[0].t, 'ubicación de WhatsApp: nombre y dirección, sin enlace ni coordenadas crudas');
  await cel.evaluate(id => { const c = App._S.chats[id]; document.querySelector(`[data-chat="${CSS.escape(id)}"]`).click(); return !!c; }, CHAT);
  revisar(await hasta(cel, () => document.querySelectorAll('.m-lugar .mp-lienzo').length === 2), 'se ven como mapa en el chat');
  await espera(500); await cel.screenshot({ path: OUT + 'o5-mapa-chat.png' });
  revisar(cuadritos > 0, 'los cuadritos los pide el servidor (' + cuadritos + ')');
  const antes = cuadritos; await fetch(SRV + '/_alo/mapa/15/9950/19650', { headers: { Authorization: 'Bearer ' + tok } }); const uno1 = cuadritos; await fetch(SRV + '/_alo/mapa/15/9950/19650', { headers: { Authorization: 'Bearer ' + tok } });
  revisar(uno1 - antes <= 1 && cuadritos === uno1, 'lo ya visto queda guardado: no se vuelve a pedir');
  revisar((await fetch(SRV + '/_alo/mapa/15/9950/19650')).status === 401, 'sin cuenta no se pide el mapa');
  await cel.click('.m-lugar'); await cel.waitForSelector('.mp-grande .mp-lienzo'); await espera(400);
  const cen = () => cel.evaluate(() => document.querySelector('.mp-grande .mp-pin').style.transform);
  const p0 = await cen(), caja = await cel.locator('.mp-grande').boundingBox();
  await cel.mouse.move(caja.x + 150, caja.y + 450); await cel.mouse.down(); await cel.mouse.move(caja.x + 90, caja.y + 410, { steps: 5 }); /* abajo: arriba puede haber un aviso */ await cel.mouse.up(); await espera(300);
  revisar(await cen() !== p0, 'el mapa se arrastra');
  await cel.screenshot({ path: OUT + 'o6-mapa.png' });
  await cel.evaluate(() => Ventanas.cerrarTodas());
  await cel.context().grantPermissions(['geolocation']); await cel.context().setGeolocation({ latitude: -33.0472, longitude: -71.6127, accuracy: 12 });
  await cel.click('[data-a=lugar]');
  revisar(await hasta(cel, () => /margen de unos 12 metros/.test((document.querySelector('.mp-mandar .nota') || {}).textContent || '')), 'encuentra dónde estás');
  await cel.fill('.mp-mandar input', 'Valpo'); await cel.screenshot({ path: OUT + 'o7-mandar.png' }); await cel.click('.mp-mandar [type=submit]');
  let mandado = null;
  for (let i = 0; i < 40 && !mandado; i++) { const m = await api(cami.access_token, 'GET', `/_matrix/client/v3/rooms/${encodeURIComponent(sala)}/messages?dir=b&limit=5`); mandado = (m.chunk || []).find(e => e.content.msgtype === 'm.location' && e.sender === '@vicente:alo'); await espera(150); }
  revisar(mandado && mandado.content.geo_uri === 'geo:-33.0472,-71.6127' && mandado.content.body === 'Valpo' && /^mxc:/.test(mandado.content.info.thumbnail_url), 'se manda como ubicación de verdad (la que WhatsApp entiende), con la foto chica del mapa');

  /* ---------- estados de WhatsApp: todos los del día, no solo los últimos 30 ---------- */
  const est = (await api(cami.access_token, 'POST', '/_matrix/client/v3/createRoom', { invite: ['@vicente:alo'], name: 'Estados' })).room_id;
  for (let i = 0; i < 40; i++) { const e = await api(tok, 'POST', `/_matrix/client/v3/join/${encodeURIComponent(est)}`, {}); if (e.room_id) break; await espera(150); }
  await api(tok, 'PUT', `/_matrix/client/v3/user/@vicente:alo/rooms/${encodeURIComponent(est)}/tags/cl.alo.estados`, {});
  for (let i = 1; i <= 75; i++) await api(cami.access_token, 'PUT', `/_matrix/client/v3/rooms/${encodeURIComponent(est)}/send/m.room.message/e${i}`, { msgtype: 'm.text', body: 'estado ' + i });
  await cel.reload();
  revisar(await hasta(cel, () => Math.max(0, ...Object.values(App._S.contactos).map(c => (c.historias || []).filter(h => /^estado /.test(h.texto || '')).length)) === 75, null, 12000), 'Estados: llegan los 75 de hoy (no solo los últimos 30), juntos en una sola persona');
  const partida = await cel.evaluate(() => { const c = Object.values(App._S.contactos).find(x => (x.historias || []).length === 75), quien = '@cami:alo', suelto = 'mxp:' + quien;
    if (!c) return false; const mitad = c.historias.slice(0, 30); c.historias = c.historias.slice(30); App._S.contactos[suelto] = { id: suelto, nombre: 'cami', historias: mitad, con: 'matrix', red: 'wa' };
    App.historiaRecibida({ contacto: c.id, persona: 'mx:' + quien, nombre: 'cami', red: 'wa' }, c.historias[0]); return c.historias.length === 75 && !App._S.contactos[suelto]; });
  revisar(partida, 'Estados: si primero llegó sin chat y después con chat, queda una sola ficha');
  await cel.evaluate(() => Candado.sacar()); await espera(400);
  await cel.evaluate(id => { document.querySelector(`[data-chat="${CSS.escape(id)}"]`).click(); }, CHAT);

  /* ---------- la franja de conexión ---------- */
  let ev = 'TRANSIENT_DISCONNECT';
  await cel.route('**/_alo/puentes', r => r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ dueno: true, puentes: [{ id: 'whatsapp', red: 'wa', nombre: 'WhatsApp', estado: 'listo', bot: '@whatsappbot:alo', prefijo: 'whatsapp_', cuentas: [{ id: '1', state: { state_event: ev } }] }] }) }));
  const mirar = () => cel.evaluate(() => { App.novedadServidor({}, false); });
  await mirar();
  revisar(await hasta(cel, () => { const e = document.querySelector('#conex [data-cx=wa]'); return !!e && !document.querySelector('#conex').hidden && /cx-va|cx-lenta/.test(e.className) && /WhatsApp se está reconectando/.test(e.getAttribute('aria-label')); }), 'si WhatsApp se cae, su ícono lo muestra'); revisar(await cel.evaluate(() => !document.querySelector('#conex').innerText.trim()), 'sin palabras (0.9.12.4)');
  ev = 'BAD_CREDENTIALS'; await mirar();
  revisar(await hasta(cel, () => !!document.querySelector('#conex [data-reconectar="wa"]')), 'si cerró la sesión de verdad: botón a la vista para volver a conectar');
  await cel.evaluate(() => { const c = document.querySelector('[data-a=cerrar-chat],.c-volver,[data-a=volver]'); if (c) c.click(); }); await cel.screenshot({ path: OUT + 'o8-conexion.png' });
  ev = 'CONNECTED'; await mirar();
  revisar(await hasta(cel, () => document.querySelector('#conex').hidden), 'cuando vuelve, la franja se va');

  /* ---------- actualizarse sola ---------- */
  await cel.evaluate(id => { document.querySelector(`[data-chat="${CSS.escape(id)}"]`).click(); }, CHAT);
  const ta = '.p-chat textarea'; await cel.waitForSelector(ta); await cel.click(ta); await cel.keyboard.type('hola cami, te cue');
  await cel.evaluate(() => { window.marca = 1; Actualizar.hay('app', '99.0.0'); });
  await cel.keyboard.type('nto'); await espera(2500);
  revisar(await cel.evaluate(() => window.marca === 1), 'mientras escribes no te interrumpe');
  revisar(await hasta(cel, () => window.marca === undefined && typeof Matrix !== 'undefined' && Matrix.listo(), null, 20000), 'dejas de escribir y se actualiza sola, sin botón');
  revisar(await hasta(cel, () => Candado.puesto()), 'y sigue pidiendo el candado');
  await cel.fill('#candado input', 'mi perro Ñoño 7'); await cel.click('#candado [type=submit]'); await hasta(cel, () => !Candado.puesto());
  revisar(await hasta(cel, id => App._S.actual === id && document.querySelector('.p-chat textarea').value === 'hola cami, te cuento', CHAT), 'vuelve al mismo chat, con lo que estabas escribiendo');
  /* si no puede (música, llamada…): botón grande arriba */
  await cel.evaluate(() => { Reproductor._E.sonando = true; Actualizar.hay('app', '99.0.0'); Actualizar.pendiente().desde = 0; Actualizar.boton(); });
  await hasta(cel, () => !!document.querySelector('#btnActualizar')); await espera(500);
  const bt = await cel.evaluate(() => { const r = (document.querySelector('#btnActualizar') || document.body).getBoundingClientRect(); return { w: r.width, h: r.height, x: r.right }; });
  revisar(bt.w > 80 && bt.h >= 36 && bt.x <= 390.5, 'si estás ocupado, el botón «Actualizar» se ve grande arriba (' + Math.round(bt.w) + '×' + Math.round(bt.h) + ')');
  await cel.screenshot({ path: OUT + 'o9-boton.png' });

  await b.close(); srv.kill(); mapa.close();
  revisar(!errores.length, 'sin errores de JavaScript' + (errores.length ? ':\n  ' + errores.slice(0, 8).join('\n  ') : ''));
  console.log(fallas.length ? '\n' + fallas.length + ' FALLAS' : '\nTODO BIEN');
  process.exit(fallas.length ? 1 : 0);
})().catch(async e => { console.error('SE CAYÓ LA PRUEBA', e); for (const [i, p] of (global.paginas || []).entries()) { console.error(i, await p.evaluate(() => (document.querySelector('.cd-ventana,#candado') || document.body).innerText.slice(0, 300)).catch(() => '')); await p.screenshot({ path: OUT + 'caida-' + i + '.png' }).catch(() => {}); } process.exit(2); });
