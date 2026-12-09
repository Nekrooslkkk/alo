// Prueba con Playwright. Uso: (en alo/) python3 -m http.server 8731  y luego  node test/prueba_ui.js
// Variables: ALO (url de la app), SALIDA (carpeta de capturas).
const { chromium, devices } = require('playwright');
const OUT = (process.env.SALIDA || require('os').tmpdir()) + '/';
const URL = (process.env.ALO || 'http://localhost:8731/') + '?v=' + Date.now();
(async () => {
  const b = await chromium.launch();
  const errores = [];
  const hook = p => { p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); }); p.on('pageerror', e => errores.push('PAGEERROR: ' + e.message)); };
  // iPhone UA: la autoprueba debería detectar la fuente que no puede pintar
  let ctx = await b.newContext({ ...devices['iPhone 13'] }); let p = await ctx.newPage(); hook(p);
  await p.goto(URL); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha');
  await p.waitForTimeout(4500);
  console.log('iPhone UA emo-sistema =', await p.evaluate(() => document.documentElement.classList.contains('emo-sistema')));
  await ctx.close();
  // celular con UA de Chrome Android
  ctx = await b.newContext({ ...devices['Pixel 7'] }); p = await ctx.newPage(); hook(p);
  await p.goto(URL); await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '20-pixel-login.png' });
  await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha');
  await p.waitForTimeout(4500);
  console.log('Pixel emo-sistema =', await p.evaluate(() => document.documentElement.classList.contains('emo-sistema')));
  await p.screenshot({ path: OUT + '21-pixel-lista.png' });
  await p.click('[data-chat="d-juanito-wa"]'); await p.waitForTimeout(600);
  await p.screenshot({ path: OUT + '22-pixel-chat.png' });
  await p.click('.p-chat [data-a=atras]'); await p.waitForTimeout(400);
  await p.click('[data-p=estados]'); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + '23-pixel-estados.png' });
  await p.click('.est-item[data-c]'); await p.waitForTimeout(1200);
  await p.screenshot({ path: OUT + '24-pixel-visor.png' });
  await ctx.close();
  // PC: doble clic abre ventana aparte + zumbido
  ctx = await b.newContext({ viewport: { width: 1366, height: 800 } }); p = await ctx.newPage(); hook(p);
  await p.addInitScript(() => localStorage.setItem('alo1_prefs', JSON.stringify({ tema: 'oscuro' })));
  await p.goto(URL); await p.fill('#lgNombre', 'Vicente'); await p.fill('#lgClave', 'clave123'); await p.click('.flecha');
  await p.waitForTimeout(3500);
  await p.click('[data-chat="d-benja"]'); await p.waitForTimeout(150); await p.click('[data-chat="d-benja"]'); await p.waitForTimeout(700);
  console.log('ventana aparte abierta =', await p.evaluate(() => !!document.querySelector('[data-id="chat:d-benja"]')));
  await p.click('[data-id="chat:d-benja"] .c-barra [data-a=zumbido]'); await p.waitForTimeout(250);
  await p.screenshot({ path: OUT + '25-pc-oscuro-ventana.png' });
  await p.click('[data-chat="d-mama"]'); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + '26-pc-oscuro-chat.png' });
  await p.click('#btnCuentas'); await p.waitForTimeout(500);
  await p.screenshot({ path: OUT + '27-pc-cuentas.png' });
  await ctx.close();
  console.log('ERRORES:\n' + (errores.join('\n') || '(ninguno)'));
  await b.close();
})();
