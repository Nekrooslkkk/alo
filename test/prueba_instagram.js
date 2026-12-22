// ALÓ! · test/prueba_instagram.js — 0.7.5: el script que Aló! mete en instagram.com para las llamadas de Instagram
// (escritorio/instagram.go y android/…/LlamadaInstagram.java), probado contra una página falsa de Instagram:
// toca el botón correcto (audio o video) y avisa cuando te llaman. Uso: node test/prueba_instagram.js
const { chromium } = require('playwright');
const fs = require('fs');
const go = fs.readFileSync(require('path').join(__dirname, '..', 'escritorio', 'instagram.go'), 'utf8');
const scriptGo = /const scriptIG = `([\s\S]*?)`/.exec(go)[1];
const java = fs.readFileSync(require('path').join(__dirname, '..', 'android', 'src', 'cl', 'nekrodeinas', 'alo', 'LlamadaInstagram.java'), 'utf8');
const bloque = /static final String SCRIPT = ([\s\S]*?);\n/.exec(java)[1];
const scriptJava = bloque.split(/\n\s*\+\s*/).map(x => JSON.parse(x.trim().replace(/\\\\/g, '\\\\'))).join('');
const PAGINA = `<!doctype html><html><body><header>
  <div role="button" id="aud"><svg aria-label="Llamada de audio"></svg></div>
  <div role="button" id="vid"><svg aria-label="Videollamada"></svg></div></header>
  <script>window.clics=[];document.getElementById('aud').onclick=()=>clics.push('audio');document.getElementById('vid').onclick=()=>clics.push('video');</script></body></html>`;
(async () => {
  const b = await chromium.launch();
  let fallas = 0;
  for (const [nombre, script, modo] of [['Windows', scriptGo, 'init'], ['Android', scriptJava, 'eval']]) {
    for (const cual of ['video', 'audio']) {
      const p = await b.newPage();
      await p.route('https://www.instagram.com/**', r => r.fulfill({ contentType: 'text/html', body: PAGINA }));
      if (modo === 'init') await p.addInitScript(script);
      await p.goto('https://www.instagram.com/direct/t/123/?alo_llamar=' + cual);
      if (modo === 'eval') await p.evaluate(script);
      await p.waitForTimeout(1500);
      const clics = await p.evaluate(() => window.clics);
      const ok = clics.length === 1 && clics[0] === cual;
      if (!ok) fallas++;
      console.log((ok ? 'OK   ' : 'FALLA') + ` ${nombre}: pide ${cual} → toca ${JSON.stringify(clics)}`);
      if (nombre === 'Windows' && cual === 'audio') {
        await p.evaluate(() => { window.sono = 0; window.aloIgSuena = () => window.sono++; const d = document.createElement('div'); d.setAttribute('role', 'dialog'); d.textContent = 'Ana te está llamando…'; document.body.appendChild(d); });
        await p.waitForTimeout(300);
        const sono = await p.evaluate(() => window.sono);
        if (sono !== 1) fallas++;
        console.log((sono === 1 ? 'OK   ' : 'FALLA') + ' Windows: una llamada entrante avisa a Aló! (' + sono + ')');
      }
      await p.close();
    }
  }
  /* 0.9 · entrar con la sesión del puente, la cortina de Aló! y la ventanita de la llamada */
  const revisar = (ok, que) => { if (!ok) fallas++; console.log((ok ? 'OK    ' : 'FALLA ') + que); };
  const c = await b.newContext(), p = await c.newPage(); let conSesion = false;
  await c.addInitScript(scriptGo);
  await c.exposeBinding('aloIgEntrar', async (o, destino) => { await c.addCookies([{ name: 'sessionid', value: 'x', domain: '.instagram.com', path: '/' }]); conSesion = true; setTimeout(() => p.goto(destino || 'https://www.instagram.com/direct/t/9/?alo_llamar=video&alo_nombre=Cami%20Rojas').catch(() => {}), 50); /* Aló!.exe recuerda adónde iba */ });
  await c.route('https://www.instagram.com/**', r => { const u = new URL(r.request().url());
    if (/^\/call/.test(u.pathname)) return r.fulfill({ contentType: 'text/html', body: '<button onclick="window.entro=1"><span>Iniciar llamada</span></button>' });
    if (!conSesion && !/login/.test(u.pathname)) return r.fulfill({ status: 302, headers: { location: 'https://www.instagram.com/accounts/login/?next=x' } });
    return r.fulfill({ contentType: 'text/html', body: /login/.test(u.pathname) ? '<body>Entra a Instagram</body>' : PAGINA }); });
  await p.goto('https://www.instagram.com/direct/t/9/?alo_llamar=video&alo_nombre=Cami%20Rojas');
  await p.waitForFunction(() => /direct/.test(location.pathname) && document.body.innerText.includes('Cami Rojas'), null, { timeout: 6000 }).catch(() => {});
  revisar(/direct\/t\/9/.test(p.url()) && await p.evaluate(() => document.body.innerText.includes('Videollamada por Instagram')), 'si Instagram pide entrar, Aló! entra con tu sesión y vuelve al chat; mientras tanto se ve «Videollamada por Instagram…» con el nombre');
  await p.waitForTimeout(1300);
  revisar(await p.evaluate(() => window.clics && window.clics.length === 1 && window.clics[0] === 'video'), 'y llama solo');
  await p.waitForTimeout(3700);
  revisar(!(await p.evaluate(() => document.body.innerText.includes('Ver la página'))), 'la cortina se va cuando ya está llamando');
  const q = await c.newPage(); await q.goto('https://www.instagram.com/call/?x=1'); await q.waitForTimeout(1200);
  revisar(await q.evaluate(() => window.entro === 1), 'en la ventanita de la llamada, entra sola');
  const v = await c.newPage(); await v.goto('https://www.instagram.com/direct/t/9/?alo_llamar=ver'); await v.waitForTimeout(1200);
  revisar(await v.evaluate(() => !(window.clics || []).length && !document.body.innerText.includes('Llamando')), '«Verlo aquí» muestra el chat sin llamar a nadie');
  await b.close();
  console.log(fallas ? fallas + ' FALLAS' : 'TODO BIEN');
  process.exit(fallas ? 1 : 0);
})();
