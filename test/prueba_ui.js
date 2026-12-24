// Prueba de la interfaz con Playwright (Chromium). Uso: (en la carpeta del repo) python3 -m http.server 8731  y luego  node test/prueba_ui.js
// Variables: ALO (url de la app), SALIDA (carpeta de capturas). Termina con código 1 si algo falla.
const { chromium, devices } = require('playwright');
const OUT = (process.env.SALIDA || require('os').tmpdir()) + '/';
const URL = (process.env.ALO || 'http://localhost:8731/') + '?v=' + Date.now();
const fallas = [];
const revisar = (ok, que) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + que); if (!ok) fallas.push(que); };
const entrar = async p => { /* en un iPhone parte con la guía para dejarla como app (0.9.1) */ if (await p.waitForSelector('#lgNombre, .ip-guia', { timeout: 9000 }).then(x => x.evaluate(e => e.id !== 'lgNombre'))) { await p.click('#lgFacil .le-otras summary'); await p.click('#lgFacil [data-e=clave]'); } await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha'); await p.waitForSelector('#app .fila', { timeout: 9000 }); await p.waitForTimeout(400); };
/* cada acción vive en UN solo lugar: cuenta los botones visibles con ese texto */
const contarBotones = (p, textos) => p.evaluate(ts => {
  const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const botones = [...document.querySelectorAll('button,a')].filter(vis).map(b => b.textContent.replace(/\s+/g, ' ').trim());
  return Object.fromEntries(ts.map(t => [t, botones.filter(x => x === t || x.startsWith(t + ' ')).length]));
}, textos);
(async () => {
  const b = await chromium.launch();
  const errores = [];
  const hook = p => { p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); }); p.on('pageerror', e => errores.push('PAGEERROR: ' + e.message)); };

  /* iPhone: la autoprueba de la fuente de emoji debe caer al emoji del sistema */
  let ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }); let p = await ctx.newPage(); hook(p);
  await ctx.route('**/css/emojis.css*', async r => { const x = await r.fetch(); return r.fulfill({ response: x, body: (await x.text()).replace(/ tech\(color-COLRv1\)/g, ' tech(color-nada)') }); }); /* Safari no entiende esa letra */
  await p.goto(URL); await entrar(p); await p.waitForTimeout(3500);
  revisar(await p.evaluate(() => document.documentElement.classList.contains('emo-sistema')), 'iPhone: emoji del sistema (la fuente web no pinta ahí)'); revisar(await p.evaluate(() => /url/.test(pixelado('🦩')) && !/data-pide/.test(emoHtml('🦩')) && !/data-pide/.test(emoHtml('🇨🇱'))), 'iPhone: y salen en píxeles igual que en el PC');
  await ctx.close();

  /* celular Android: el mismo diseño, a lo WhatsApp */
  ctx = await b.newContext({ ...devices['Pixel 7'] }); p = await ctx.newPage(); hook(p);
  await p.goto(URL); await p.waitForTimeout(900);
  await p.screenshot({ path: OUT + 'm1-login.png' });
  await entrar(p); await p.waitForTimeout(3200);
  revisar(!(await p.evaluate(() => document.documentElement.classList.contains('emo-sistema'))), 'Android: usa Noto Color Emoji');
  revisar(await p.evaluate(() => document.fonts.check('12px "Alo Sans"')), 'Android: carga la letra de respaldo (Alo Sans, parecida a Tahoma)');
  revisar(await p.isVisible('.pestana[data-ir="estados"]'), 'celular: pestañas Chats y Estados abajo');
  revisar(await p.evaluate(() => document.documentElement.classList.contains('fondo-quieto')), 'celular: el fondo se congela mientras la app lo tapa (batería)');
  await p.screenshot({ path: OUT + 'm2-lista.png' });
  await p.click('[data-chat="d-juanito-wa"]'); await p.waitForTimeout(600);
  revisar(await p.isVisible('.p-chat [data-a="atras"]') && !(await p.isVisible('.barra')), 'celular: el chat ocupa la pantalla, con botón Atrás');
  await p.screenshot({ path: OUT + 'm3-chat.png' });
  await p.click('.p-chat [data-a="atras"]'); await p.waitForTimeout(400);
  await p.click('.pestana[data-ir="estados"]'); await p.waitForTimeout(400);
  revisar(await p.$$eval('.est-tile[data-c]', l => l.length) > 0, 'celular: estados en cuadros');
  await p.screenshot({ path: OUT + 'm4-estados.png' });
  await p.click('.est-tile[data-c="d-mama"]'); await p.waitForTimeout(900);
  revisar(await p.isVisible('.visor .h-card'), 'celular: se abre el visor de estados');
  revisar((await p.textContent('.visor .h-por')).includes('WhatsApp'), 'visor: dice por qué app se responde');
  await p.fill('.h-resp input', 'Qué rico (y)'); await p.press('.h-resp input', 'Enter'); await p.waitForTimeout(300);
  revisar(await p.evaluate(() => { const m = App._S.chats['d-mama'].mensajes.slice(-1)[0]; return m.texto === 'Qué rico 👍' && m.cita && m.cita.red === 'wa'; }), 'responder un estado manda el mensaje por la app del estado');
  await p.screenshot({ path: OUT + 'm5-visor.png' });
  await p.keyboard.press('Escape');
  await p.click('#orbe'); await p.waitForTimeout(400);
  revisar(await p.isVisible('.inicio'), 'celular: el orbe abre el menú de Aló!');
  await p.screenshot({ path: OUT + 'm6-menu.png' });
  await ctx.close();

  /* PC, Dark Aero */
  ctx = await b.newContext({ viewport: { width: 1366, height: 800 } }); p = await ctx.newPage(); hook(p);
  await p.goto(URL); await p.waitForTimeout(800);
  revisar(await p.evaluate(() => document.documentElement.dataset.tema === 'oscuro' && !document.documentElement.dataset.fondo), 'PC: por defecto Dark Aero, un solo fondo (sin elegir fondos)');
  revisar(await p.evaluate(() => getComputedStyle(document.body).fontFamily.startsWith('Tahoma')), 'PC: letra de Windows de antes (Tahoma primero)');
  await p.screenshot({ path: OUT + 'p1-login.png' });
  await entrar(p); await p.waitForTimeout(1500);
  const r0 = await p.evaluate(() => { const r = document.querySelector('#app').getBoundingClientRect(); return [r.width, r.height, innerWidth, innerHeight]; });
  revisar(r0[0] === r0[2] && r0[1] === r0[3] && !(await p.$('#tareas')), 'PC: la app ocupa toda la página y no hay barra de tareas');
  await p.screenshot({ path: OUT + 'p2-app.png' });
  /* nada repetido: cada acción en un solo lugar */
  await p.click('#orbe'); await p.waitForTimeout(400);
  const enMenu = await contarBotones(p, ['Mi perfil', 'Reproductor de Aló!', 'Cuentas conectadas', 'Opciones', 'Ayuda', 'Cerrar sesión', 'Nuevo estado']);
  revisar(enMenu['Mi perfil'] === 1 && enMenu['Reproductor de Aló!'] === 1 && enMenu['Cuentas conectadas'] === 1 && enMenu['Opciones'] === 1 && enMenu['Ayuda'] === 1 && enMenu['Cerrar sesión'] === 1 && enMenu['Nuevo estado'] === 0,
    'PC: con el menú abierto cada acción aparece una sola vez ' + JSON.stringify(enMenu));
  await p.screenshot({ path: OUT + 'p3-menu.png' });
  await p.click('.inicio [data-est="ocupado"]'); await p.waitForTimeout(200);
  revisar(await p.evaluate(() => App._S.cuenta.estado === 'ocupado' && !document.querySelector('.inicio')), 'PC: el estado (Ocupado) se cambia en el menú');
  const fuera = await contarBotones(p, ['Mi perfil', 'Reproductor de Aló!', 'Cuentas conectadas', 'Opciones', 'Cerrar sesión']);
  revisar(Object.values(fuera).every(n => n === 0), 'PC: fuera del menú no se repiten esas acciones ' + JSON.stringify(fuera));
  /* fondo: ninguna cinta ni malla queda colgando dentro de la pantalla */
  revisar(await p.evaluate(() => Fondo._CINTAS.every(c => (c.p[0][0] <= -0.1 || c.p[0][0] >= 1.1) && (c.p[3][0] <= -0.1 || c.p[3][0] >= 1.1)) &&
    Fondo._MALLAS.every(m => (m.o[0] <= -0.1 || m.o[0] >= 1.1 || m.o[1] <= -0.05 || m.o[1] >= 1.05) && (m.e[0] <= -0.1 || m.e[0] >= 1.1 || m.e[1] <= -0.05 || m.e[1] >= 1.05))),
    'PC: las cintas y mallas del fondo entran y salen fuera de pantalla (nunca colgando)');
  /* chat */
  await p.click('[data-chat="d-juanito-wa"]'); await p.waitForTimeout(500);
  await p.fill('.p-chat textarea', 'Ya po (y)'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  revisar(await p.evaluate(() => [...document.querySelectorAll('.p-chat .grupo.yo .txt')].some(t => t.textContent.includes('Ya po 👍') && !!t.querySelector('.emo-px i[style*="data:image/png"]'))), 'PC: el atajo (y) se manda como 👍, dibujado en píxeles');
  await p.screenshot({ path: OUT + 'p4-chat.png' });
  await p.click('.p-chat .c-barra [data-a=zumbido]'); await p.waitForTimeout(120);
  revisar(await p.evaluate(() => !!document.querySelector('#pChat.temblor')), 'PC: el zumbido hace temblar el chat');
  /* navegación: árbol, dirección, atrás y adelante */
  await p.click('.a-item[data-f="wa"]'); await p.waitForTimeout(250);
  const soloWa = await p.$$eval('.fila', l => l.length);
  revisar((await p.textContent('#direccion')).includes('WhatsApp') && soloWa > 0, 'PC: el árbol filtra por red y la dirección lo muestra');
  await p.click('[data-nav="-1"]'); await p.waitForTimeout(250);
  revisar(!(await p.textContent('#direccion')).includes('WhatsApp'), 'PC: Atrás vuelve a Todos los chats');
  await p.click('[data-nav="1"]'); await p.waitForTimeout(250);
  revisar((await p.textContent('#direccion')).includes('WhatsApp'), 'PC: Adelante vuelve a WhatsApp');
  /* doble clic: ventana aparte (sin minimizar: no hay barra de tareas), zumbido y Aero Snap */
  await p.click('.a-item[data-f="todo"]');
  await p.dblclick('[data-chat="d-benja"]'); await p.waitForTimeout(600);
  revisar(await p.isVisible('[data-id="chat:d-benja"]') && !(await p.$('[data-id="chat:d-benja"] .cb.min')), 'PC: doble clic abre el chat en una ventana aparte (sin botón minimizar)');
  await p.click('[data-id="chat:d-benja"] .c-barra [data-a=zumbido]'); await p.waitForTimeout(120);
  revisar(await p.evaluate(() => !!document.querySelector('[data-id="chat:d-benja"].temblor')), 'PC: el zumbido hace temblar la ventana');
  await p.waitForTimeout(500);
  const r = await (await p.$('[data-id="chat:d-benja"] .cap-titulo')).boundingBox();
  await p.mouse.move(r.x + 20, r.y + 8); await p.mouse.down(); await p.mouse.move(r.x + 60, r.y + 40, { steps: 4 }); await p.mouse.move(r.x + 60, 1, { steps: 8 });
  revisar(await p.isVisible('.snap-vista'), 'PC: Aero Snap muestra la vista previa');
  await p.mouse.up(); await p.waitForTimeout(350);
  revisar(await p.evaluate(() => document.querySelector('[data-id="chat:d-benja"]').classList.contains('max')), 'PC: Aero Snap al borde de arriba maximiza');
  await p.dblclick('[data-id="chat:d-benja"] .cap-titulo'); await p.waitForTimeout(300);
  revisar(await p.evaluate(() => !document.querySelector('[data-id="chat:d-benja"]').classList.contains('max')), 'PC: doble clic en el título la devuelve a su tamaño');
  await p.click('[data-id="chat:d-benja"] .cb.cerrar'); await p.waitForTimeout(300);
  /* estados: galería, publicar texto en Aló! (sin conectar, las otras no se pueden elegir: 0.9.1) y publicar una foto */
  const publicado = async () => { await p.click('#nePublicar'); await p.waitForSelector('.ev-red.listo', { timeout: 6000 }); await p.waitForSelector('.ev', { state: 'detached', timeout: 6000 }); };
  await p.click('.a-item[data-ir="estados"]'); await p.waitForTimeout(300);
  revisar(await p.evaluate(() => document.querySelector('#app').classList.contains('ver-estados') && document.querySelectorAll('.est-mini').length > 2), 'PC: Estados es una galería de cuadros');
  await p.click('[data-nuevo]'); await p.waitForTimeout(500);
  await p.fill('#neTexto', 'Probando Aló! 0.3');
  await p.click('#neRedes [data-todas]');
  revisar(await p.evaluate(() => ['wa', 'ig', 'tg'].every(r => document.querySelector('#neRedes [data-r="' + r + '"]').disabled)), 'estado: las apps sin conectar no se pueden elegir');
  await p.click('#neRedes [data-r="alo"]'); await publicado();
  revisar(await p.evaluate(() => { const h = App._S.misHistorias.slice(-1)[0]; return !!h && h.texto === 'Probando Aló! 0.3' && h.redes.join() === 'alo'; }), 'estado de texto publicado en Aló!');
  revisar(await p.$$eval('[data-mi] .redes-m .red-ico', l => l.length) === 1, 'tu estado muestra en qué apps se publicó');
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 360; c.height = 640; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, '#ff5a5a'); gr.addColorStop(1, '#1a2a6c'); g.fillStyle = gr; g.fillRect(0, 0, 360, 640); g.fillStyle = '#fff'; g.font = '60px sans-serif'; g.fillText('Aló!', 110, 330); return c.toDataURL('image/png').split(',')[1]; });
  await p.click('[data-nuevo]'); await p.waitForTimeout(500);
  await p.click('.pestanas-v [data-t="foto"]');
  await p.setInputFiles('#neFoto', { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await p.waitForTimeout(500);
  await p.fill('#neLeyenda', 'Mi foto');
  await p.screenshot({ path: OUT + 'p5-nuevo-foto.png' });
  await publicado();
  revisar(await p.evaluate(() => { const h = App._S.misHistorias.slice(-1)[0]; return !!h && /^data:image\/jpeg/.test(h.foto) && h.envio.alo.e === 'listo'; }), 'estado con foto publicado (la foto se achica a JPEG)');
  await p.click('[data-mi]'); await p.waitForTimeout(600);
  revisar(await p.isVisible('.visor .h-card'), 'visor: abre tus estados');
  await p.click('.visor .h-zona.der'); await p.waitForTimeout(500);
  revisar(await p.isVisible('.visor img.h-foto'), 'visor: el estado con foto se ve con la foto');
  await p.screenshot({ path: OUT + 'p6-visor-foto.png' });
  await p.keyboard.press('Escape');
  await p.screenshot({ path: OUT + 'p7-estados.png' });
  /* Correo estilo Hotmail clásico completo */
  await p.click('.a-item[data-f="mail"]'); await p.waitForTimeout(350);
  revisar(await p.isVisible('#correoBarra') && (await p.$$eval('.c-carpeta', l => l.length)) === 6 && (await p.$$eval('.fila-correo', l => l.length)) >= 3, 'PC: Correo muestra 6 carpetas clásicas (Entrada, Destacados, Enviados, Borradores, Spam, Papelera)');
  await p.click('[data-chat="d-taller-mail"]'); await p.waitForTimeout(300);
  revisar(await p.isVisible('.hm-toolbar [data-hm="reenviar"]') && await p.isVisible('.hm-toolbar [data-hm="responder-todos"]') && await p.isVisible('.hm-toolbar [data-hm="imprimir"]'), 'PC: Correo trae barra clásica completa (Responder, A todos, Reenviar, Destacar, Spam, Imprimir)');
  await p.screenshot({ path: OUT + 'p9-correo.png' });
  await p.click('[data-correo="nuevo"]'); await p.waitForTimeout(350);
  await p.fill('#hmPara', 'amigo@ejemplo.cl'); await p.fill('#hmCC', 'copia@ejemplo.cl'); await p.fill('#hmAsunto', 'Prueba Hotmail Aero'); await p.fill('#hmTexto', '**Hola** desde Aló! 0.4.1');
  await p.click('#hmEnviar'); await p.waitForTimeout(400);
  revisar(await p.evaluate(() => App._S.carpetaCorreo === 'enviados' && Object.values(App._S.chats).some(c => c.red === 'mail' && c.carpeta === 'enviados' && c.cc === 'copia@ejemplo.cl')), 'PC: Nuevo correo con CC y formato se envía y queda en Enviados');
  /* Reproductor de Aló!: abrir desde el orbe, crear playlist, corregir Artista desconocido (sin editar reproducciones) */
  await p.click('#orbe'); await p.waitForTimeout(250);
  await p.click('.inicio [data-m="reproductor"]');
  await p.waitForSelector('[data-id="reproductor"] .rep-wm-card', { timeout: 6000 });
  revisar(await p.isVisible('[data-id="reproductor"] .rep-wm-card'), 'PC: Reproductor de Aló! abre con tarjeta estilo WMP11 / WM6.5');
  await p.click('#repNuevaPl'); await p.waitForTimeout(250);
  await p.fill('#repPlNom', 'Noche Dark Aero'); await p.click('#repPlForm button[type="submit"]'); await p.waitForTimeout(300);
  revisar(await p.evaluate(() => Reproductor._E.playlists.some(pl => pl.nombre === 'Noche Dark Aero')), 'Reproductor: crea playlists propias');
  await p.click('[data-rv="dudosos"]'); await p.waitForTimeout(250);
  const antesRep = await p.evaluate(() => Reproductor._E.canciones.find(c => c.id === 'm-demo-2').reproducciones);
  await p.click('[data-ed="m-demo-2"]'); await p.waitForTimeout(250);
  revisar(!(await p.$('#edReps')), 'Reproductor: no permite editar reproducciones manualmente');
  await p.fill('#edArtista', 'Los Prisioneros'); await p.click('#edGuardar'); await p.waitForTimeout(350);
  revisar(await p.evaluate(n => { const x = Reproductor._E.canciones.find(c => c.id === 'm-demo-2'); return x && x.artista === 'Los Prisioneros' && x.reproducciones === n && !x.dudoso; }, antesRep),
    'Reproductor: corrige Artista desconocido manteniendo las reproducciones reales');
  await p.click('[data-rv="todas"]'); await p.waitForTimeout(250);
  await p.screenshot({ path: OUT + 'p10-reproductor.png' });
  await p.click('[data-id="reproductor"] .cb.cerrar'); await p.waitForTimeout(250);
  /* 0.7.6: personalizar un chat (fondo dibujado, color propio, foto) y que el resto no cambie */
  await p.click('.a-item[data-f="todo"]'); await p.click('[data-chat="d-benja"]'); await p.waitForTimeout(700);
  await p.click('.p-chat [data-a="menu"]'); await p.click('[data-accion="personalizar"]'); await p.waitForSelector('#pzMuestra');
  await p.click('[data-fondo="pradera"]'); await p.click('[data-color="verde"]'); await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + 'p11-personalizar.png' });
  revisar(await p.evaluate(() => { const r = document.querySelector('[data-id="personalizar"]').getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth; }), 'PC: las ventanas nuevas nunca se salen de la pantalla');
  await p.click('#pzGuardar'); await p.waitForTimeout(400);
  const conFondo = () => p.evaluate(() => { const c = document.querySelector('#pChat'); return [c.classList.contains('con-fondo'), getComputedStyle(c.querySelector('.c-msjs')).backgroundImage.includes('radial-gradient'), c.style.getPropertyValue('--ac')].join('|'); });
  revisar(await conFondo() === 'true|true|120,226,96', 'Personalizar: el chat toma su fondo y su color');
  await p.screenshot({ path: OUT + 'p12-chat-personalizado.png' });
  await p.click('[data-chat="d-juanito-wa"]'); await p.waitForTimeout(700);
  revisar((await conFondo()).startsWith('false|'), 'Personalizar: los demás chats quedan igual');
  await p.click('.p-chat [data-a="menu"]'); await p.click('[data-accion="personalizar"]'); await p.waitForSelector('#pzMuestra');
  await p.setInputFiles('#pzFoto', { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await p.waitForTimeout(500);
  await p.click('#pzGuardar'); await p.waitForTimeout(400);
  revisar(await p.evaluate(() => /url\("data:image\/jpeg/.test(getComputedStyle(document.querySelector('#pChat .c-msjs')).backgroundImage)), 'Personalizar: una foto tuya de fondo');
  /* Opciones: tema claro y panel de navegación */
  await p.click('#orbe'); await p.click('.inicio [data-m="opciones"]'); await p.waitForTimeout(400);
  await p.click('.tema-m[data-tema="claro"]'); await p.waitForTimeout(800);
  revisar(await p.evaluate(() => document.documentElement.dataset.tema === 'claro'), 'Opciones: el tema claro (Aero Frutiger) se aplica');
  await p.click('#opArbol'); await p.waitForTimeout(200);
  revisar(!(await p.isVisible('#arbol')), 'Opciones: se puede esconder el panel de navegación');
  await p.click('#opArbol');
  await p.keyboard.press('Escape'); await p.click('.a-item[data-f="todo"]'); await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + 'p8-claro.png' });
  await ctx.close();

  /* preferencias de la 0.2 (color de ventana y fondo a elegir): se respeta el tema y se va lo demás */
  ctx = await b.newContext({ viewport: { width: 1280, height: 760 } }); p = await ctx.newPage(); hook(p);
  await p.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('alo1_prefs', JSON.stringify({ v: 2, tema: 'claro', tinte: 'rubi', fondo: 'rubi', intensidad: 80 })); } });
  await p.goto(URL); await entrar(p);
  revisar(await p.evaluate(() => { const q = JSON.parse(localStorage.getItem('alo1_prefs')); return document.documentElement.dataset.tema === 'claro' && q.v === 4 && !('tinte' in q) && !('fondo' in q); }), 'migración 0.2 → actual: guarda el tema y suelta los fondos a elegir');
  await ctx.close();

  /* preferencias de la 0.6.0 (fondo quieto y modo liviano prendido solo): en la 0.6.1 el fondo vuelve a moverse */
  ctx = await b.newContext({ viewport: { width: 1280, height: 760 } }); p = await ctx.newPage(); hook(p);
  await p.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('alo1_prefs', JSON.stringify({ v: 3, tema: 'oscuro', fondoVivo: false, liviano: true, autoLiviano: true, fluidezProbada: true })); } });
  await p.goto(URL); await entrar(p);
  revisar(await p.evaluate(() => { const q = JSON.parse(localStorage.getItem('alo1_prefs')); return q.v === 4 && q.fondoVivo === true && !q.liviano && !document.documentElement.classList.contains('liviano') && !document.documentElement.classList.contains('fondo-quieto'); }), 'migración 0.6.0 → 0.6.1: el fondo vuelve a moverse (sin el modo liviano que se prendía solo)');
  revisar(await p.evaluate(() => Fondo.enHilo()), 'el fondo se dibuja en un hilo aparte (OffscreenCanvas): no le quita fluidez a la app');
  await ctx.close();

  /* preferencias guardadas por la 0.1 (sin "v"): estrenan el Dark Aero */
  ctx = await b.newContext({ viewport: { width: 1280, height: 760 } }); p = await ctx.newPage(); hook(p);
  await p.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('alo1_prefs', JSON.stringify({ tema: 'claro', globos: true })); } });
  await p.goto(URL); await entrar(p);
  revisar(await p.evaluate(() => document.documentElement.dataset.tema === 'oscuro'), 'migración 0.1 → 0.3: estrena el Dark Aero');
  await ctx.close();

  /* pantalla mediana (900px): sin árbol pero con acceso a Estados */
  ctx = await b.newContext({ viewport: { width: 900, height: 760 } }); p = await ctx.newPage(); hook(p);
  await p.goto(URL); await entrar(p);
  revisar(!(await p.isVisible('#arbol')) && (await p.isVisible('.pestana[data-ir="estados"]')), 'pantalla mediana (900px): sin árbol, conserva pestañas Chats y Estados');
  await ctx.close();

  revisar(!errores.length, 'sin errores de consola' + (errores.length ? ':\n  ' + errores.join('\n  ') : ''));
  await b.close();
  console.log(fallas.length ? `\n${fallas.length} falla(s).` : '\nTodo verde.');
  process.exit(fallas.length ? 1 : 0);
})();
