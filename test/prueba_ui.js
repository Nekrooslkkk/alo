// Prueba de la interfaz con Playwright (Chromium). Uso: (en la carpeta del repo) python3 -m http.server 8731  y luego  node test/prueba_ui.js
// Variables: ALO (url de la app), SALIDA (carpeta de capturas). Termina con código 1 si algo falla.
const { chromium, devices } = require('playwright');
const OUT = (process.env.SALIDA || require('os').tmpdir()) + '/';
const URL = (process.env.ALO || 'http://localhost:8731/') + '?v=' + Date.now();
const fallas = [];
const revisar = (ok, que) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + que); if (!ok) fallas.push(que); };
const entrar = async p => { await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha'); await p.waitForSelector('.principal .fila', { timeout: 9000 }); await p.waitForTimeout(400); };
(async () => {
  const b = await chromium.launch();
  const errores = [];
  const hook = p => { p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); }); p.on('pageerror', e => errores.push('PAGEERROR: ' + e.message)); };

  /* iPhone: la autoprueba de la fuente de emoji debe caer al emoji del sistema */
  let ctx = await b.newContext({ ...devices['iPhone 13'] }); let p = await ctx.newPage(); hook(p);
  await p.goto(URL); await entrar(p); await p.waitForTimeout(3500);
  revisar(await p.evaluate(() => document.documentElement.classList.contains('emo-sistema')), 'iPhone: emoji del sistema (la fuente web no pinta ahí)');
  await ctx.close();

  /* celular Android: estilo Windows Mobile con softkeys */
  ctx = await b.newContext({ ...devices['Pixel 7'] }); p = await ctx.newPage(); hook(p);
  await p.goto(URL); await p.waitForTimeout(900);
  await p.screenshot({ path: OUT + 'm1-login.png' });
  await entrar(p); await p.waitForTimeout(3200);
  revisar(!(await p.evaluate(() => document.documentElement.classList.contains('emo-sistema'))), 'Android: usa Noto Color Emoji');
  revisar(await p.isVisible('#softkeys [data-sk="estados"]'), 'celular: softkey Estados visible');
  await p.screenshot({ path: OUT + 'm2-lista.png' });
  await p.click('[data-chat="d-juanito-wa"]'); await p.waitForTimeout(600);
  revisar(await p.isVisible('#softkeys [data-sk="atras"]'), 'celular: al abrir un chat el softkey izquierdo es Atrás');
  await p.screenshot({ path: OUT + 'm3-chat.png' });
  await p.click('#softkeys [data-sk="atras"]'); await p.waitForTimeout(400);
  await p.click('#softkeys [data-sk="estados"]'); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + 'm4-estados.png' });
  await p.click('.est-item[data-c]'); await p.waitForTimeout(1200);
  revisar(await p.isVisible('.visor .h-card'), 'celular: se abre el visor de estados');
  await p.screenshot({ path: OUT + 'm5-visor.png' });
  await p.keyboard.press('Escape');
  await p.click('#softkeys [data-sk="inicio"]'); await p.waitForTimeout(300);
  revisar(await p.isVisible('.inicio'), 'celular: el orbe abre el menú Inicio');
  await ctx.close();

  /* PC, Dark Aero */
  ctx = await b.newContext({ viewport: { width: 1366, height: 800 } }); p = await ctx.newPage(); hook(p);
  await p.goto(URL); await p.waitForTimeout(800);
  revisar(await p.evaluate(() => document.documentElement.dataset.tema === 'oscuro' && document.documentElement.dataset.fondo === 'aurora'), 'PC: por defecto Dark Aero con fondo Aurora');
  await p.screenshot({ path: OUT + 'p1-login.png' });
  await entrar(p); await p.waitForTimeout(2500);
  await p.screenshot({ path: OUT + 'p2-principal.png' });
  await p.click('[data-chat="d-juanito-wa"]'); await p.waitForTimeout(500);
  await p.fill('.p-chat textarea', 'Ya po (y)'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  revisar(await p.evaluate(() => [...document.querySelectorAll('.p-chat .grupo.yo .txt')].some(t => t.textContent.includes('Ya po 👍'))), 'PC: el atajo (y) se manda como 👍');
  await p.screenshot({ path: OUT + 'p3-chat.png' });
  /* navegación del Explorador: árbol, dirección, atrás y adelante */
  await p.click('.a-item[data-f="wa"]'); await p.waitForTimeout(250);
  const soloWa = await p.$$eval('.fila', l => l.length);
  revisar((await p.textContent('#direccion')).includes('WhatsApp') && soloWa > 0, 'PC: el árbol filtra por red y la dirección lo muestra');
  await p.click('[data-nav="-1"]'); await p.waitForTimeout(250);
  revisar(!(await p.textContent('#direccion')).includes('WhatsApp'), 'PC: Atrás vuelve a Todos los chats');
  await p.click('[data-nav="1"]'); await p.waitForTimeout(250);
  revisar((await p.textContent('#direccion')).includes('WhatsApp'), 'PC: Adelante vuelve a WhatsApp');
  /* Ver ▸ Panel de navegación */
  await p.click('#mVer'); await p.click('.menu button:has-text("Panel de navegación")'); await p.waitForTimeout(250);
  revisar(!(await p.isVisible('#arbol')), 'PC: Ver ▸ Panel de navegación lo esconde');
  await p.click('#mVer'); await p.click('.menu button:has-text("Panel de navegación")'); await p.waitForTimeout(250);
  /* doble clic: ventana aparte y zumbido */
  await p.click('.a-sec[data-f="todo"]');
  await p.click('[data-chat="d-benja"]'); await p.waitForTimeout(150); await p.click('[data-chat="d-benja"]'); await p.waitForTimeout(600);
  revisar(await p.isVisible('[data-id="chat:d-benja"]'), 'PC: doble clic abre el chat en una ventana aparte');
  await p.click('[data-id="chat:d-benja"] .c-barra [data-a=zumbido]'); await p.waitForTimeout(120);
  revisar(await p.evaluate(() => !!document.querySelector('[data-id="chat:d-benja"].temblor')), 'PC: el zumbido hace temblar la ventana');
  await p.waitForTimeout(500);
  /* Aero Snap: arrastrar el título al borde de arriba maximiza */
  const r = await (await p.$('[data-id="chat:d-benja"] .cap-titulo')).boundingBox();
  await p.mouse.move(r.x + 20, r.y + 8); await p.mouse.down(); await p.mouse.move(r.x + 60, r.y + 40, { steps: 4 }); await p.mouse.move(r.x + 60, 1, { steps: 8 });
  revisar(await p.isVisible('.snap-vista'), 'PC: Aero Snap muestra la vista previa');
  await p.mouse.up(); await p.waitForTimeout(350);
  revisar(await p.evaluate(() => document.querySelector('[data-id="chat:d-benja"]').classList.contains('max')), 'PC: Aero Snap al borde de arriba maximiza');
  await p.screenshot({ path: OUT + 'p4-snap.png' });
  await p.dblclick('[data-id="chat:d-benja"] .cap-titulo'); await p.waitForTimeout(300);
  revisar(await p.evaluate(() => !document.querySelector('[data-id="chat:d-benja"]').classList.contains('max')), 'PC: doble clic en el título la devuelve a su tamaño');
  /* minimizar vuela a la barra y vuelve */
  await p.click('[data-id="chat:d-benja"] .cb.min'); await p.waitForTimeout(450);
  revisar(await p.evaluate(() => document.querySelector('[data-id="chat:d-benja"]').hidden), 'PC: minimizar esconde la ventana');
  await p.click('.t-btn[data-v="chat:d-benja"]'); await p.waitForTimeout(400);
  revisar(!(await p.evaluate(() => document.querySelector('[data-id="chat:d-benja"]').hidden)), 'PC: el botón de la barra la restaura');
  /* menú Inicio y Personalizar */
  await p.click('#orbe'); await p.waitForTimeout(300);
  revisar(await p.isVisible('.inicio'), 'PC: el orbe abre el menú Inicio');
  await p.screenshot({ path: OUT + 'p5-inicio.png' });
  await p.click('.inicio .prog[data-m="opciones"]'); await p.waitForTimeout(500);
  await p.click('.tinte[data-tinte="rubi"]'); await p.click('.fondo-m[data-fondo="rubi"]'); await p.waitForTimeout(1200);
  revisar(await p.evaluate(() => document.documentElement.dataset.tinte === 'rubi' && document.documentElement.dataset.fondo === 'rubi'), 'PC: Personalizar cambia color de ventana y fondo');
  await p.screenshot({ path: OUT + 'p6-rubi.png' });
  await p.click('#btnCuentas'); await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + 'p7-cuentas.png' });
  await ctx.close();

  /* PC, Aero claro con lo guardado (las preferencias de la 0.2 se respetan) */
  ctx = await b.newContext({ viewport: { width: 1366, height: 800 } }); p = await ctx.newPage(); hook(p);
  await p.addInitScript(() => localStorage.setItem('alo1_prefs', JSON.stringify({ v: 2, tema: 'claro', tinte: 'zafiro' })));
  await p.goto(URL); await entrar(p);
  revisar(await p.evaluate(() => document.documentElement.dataset.tema === 'claro' && document.documentElement.dataset.fondo === 'cielo'), 'PC: tema claro guardado con fondo Cielo');
  await p.click('[data-chat="d-mama"]'); await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + 'p8-claro.png' });
  await ctx.close();

  /* preferencias guardadas por la 0.1 (sin "v"): estrenan el Dark Aero */
  ctx = await b.newContext({ viewport: { width: 1280, height: 760 } }); p = await ctx.newPage(); hook(p);
  await p.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('alo1_prefs', JSON.stringify({ tema: 'claro', globos: true })); } });
  await p.goto(URL); await entrar(p);
  revisar(await p.evaluate(() => document.documentElement.dataset.tema === 'oscuro'), 'migración 0.1 → 0.2: estrena el Dark Aero');
  await ctx.close();

  revisar(!errores.length, 'sin errores de consola' + (errores.length ? ':\n  ' + errores.join('\n  ') : ''));
  await b.close();
  console.log(fallas.length ? `\n${fallas.length} falla(s).` : '\nTodo verde.');
  process.exit(fallas.length ? 1 : 0);
})();
