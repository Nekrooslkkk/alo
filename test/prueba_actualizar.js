// Prueba de la ACTUALIZACIÓN SOLA (como una empresa: se publica una versión y todos se ponen al día solos).
// Arma una "página de descargas" falsa con la versión 9.9.9 de todo (app web, servidor y el puente de prueba)
// y revisa que un Servidor de Aló! encendido:
//   1. baje la app web nueva (revisando su huella) y la sirva sin reiniciar nada,
//   2. baje el puente que le piden (la primera vez que alguien lo enciende) y lo encienda,
//   3. baje el servidor nuevo y se reinicie con él (y la próxima vez parta directo con ese),
//   4. bote cualquier archivo cuya huella no calce (aunque la ficha diga que es más nuevo).
// Uso: bash scripts/empaquetar.sh servidor ; bash scripts/puente-prueba.sh ; node test/prueba_actualizar.js
const { spawn, execFileSync } = require('child_process');
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const RAIZ = path.join(__dirname, '..');
const BIN = process.env.ALO_SERVIDOR || path.join(RAIZ, 'servidor', 'AloServidor');
const PUENTE = path.join(__dirname, 'puente-prueba', 'bin', 'puente-prueba');
const PUERTO = 8097, SRV = 'http://127.0.0.1:' + PUERTO;
const fallas = [];
const revisar = (ok, que) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + que); if (!ok) fallas.push(que); };
const espera = ms => new Promise(r => setTimeout(r, ms));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'alo-actualizar-'));
const desc = path.join(tmp, 'descargas'), datos = path.join(tmp, 'datos');
fs.mkdirSync(path.join(desc, 'puentes'), { recursive: true }); fs.mkdirSync(datos);
const huella = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const ficha = (n, extra = {}) => Object.assign({ archivo: n, bytes: fs.statSync(path.join(desc, n)).size, sha256: huella(path.join(desc, n)) }, extra);
const zip = (destino, dir, ...archivos) => execFileSync('zip', ['-q', '-j', destino, ...archivos.map(a => path.join(dir, a))]);
const plat = (os.platform() === 'win32' ? 'windows' : os.platform()) + '-' + (os.arch() === 'x64' ? 'amd64' : os.arch());

async function estado() { try { return await (await fetch(SRV + '/_alo/estado')).json(); } catch (e) { return null; } }
async function hasta(fn, ms = 30000) { const fin = Date.now() + ms; while (Date.now() < fin) { if (await fn()) return true; await espera(400); } return false; }

(async () => {
  if (!fs.existsSync(PUENTE)) { console.log('Falta el puente de prueba: bash scripts/puente-prueba.sh'); process.exit(2); }
  /* la versión "nueva": app web (un index.html que se reconoce), servidor 9.9.9 y el puente de prueba */
  const app = path.join(tmp, 'app'); fs.mkdirSync(app);
  fs.writeFileSync(path.join(app, 'index.html'), '<!doctype html><title>Aló! 9.9.10</title><p>versión nueva</p>');
  fs.writeFileSync(path.join(app, 'alo-config.js'), '');
  zip(path.join(desc, 'app.zip'), app, 'index.html', 'alo-config.js');
  const srvNuevo = path.join(desc, 'AloServidor-nuevo');
  execFileSync('go', ['build', '-ldflags', '-X main.VERSION=9.9.9', '-o', srvNuevo, '.'], { cwd: path.join(RAIZ, 'servidor'), env: Object.assign({}, process.env, { GOTOOLCHAIN: 'go1.26.12' }) });
  fs.copyFileSync(PUENTE, path.join(tmp, 'puente-prueba')); fs.chmodSync(path.join(tmp, 'puente-prueba'), 0o755);
  zip(path.join(desc, 'puentes', 'puente-prueba.zip'), tmp, 'puente-prueba');
  /* una app "trampa": dice ser 9.9.10 pero su huella no calza → no se puede usar */
  const trampa = { app: ficha('app.zip', { version: '9.9.20', nativo_minimo: '0.6.0', sha256: '0'.repeat(64) }) };
  const buena = {
    /* la app (9.9.10) es más nueva que el servidor (9.9.9): después de reiniciarse, el servidor sirve la bajada */
    version: '9.9.10', app: ficha('app.zip', { version: '9.9.10', nativo_minimo: '0.6.0' }),
    servidor: { version: '9.9.9', archivos: { [plat]: ficha('AloServidor-nuevo') } },
    puentes: { 'puente-prueba': { version: '1.0', archivos: { [plat]: ficha('puentes/puente-prueba.zip') } } }
  };
  let laFicha = trampa;
  const web = http.createServer((q, r) => {
    const ruta = decodeURIComponent(q.url.split('?')[0]);
    if (ruta === '/version.json') { r.setHeader('Content-Type', 'application/json'); return r.end(JSON.stringify(laFicha)); }
    const f = path.join(desc, ruta);
    if (!f.startsWith(desc) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
    fs.createReadStream(f).pipe(r);
  }).listen(0);
  const DESC = 'http://127.0.0.1:' + web.address().port + '/';
  fs.writeFileSync(path.join(datos, 'config.json'), JSON.stringify({ nombre_servidor: 'alo', puerto: PUERTO, invitacion: '' }));
  const env = Object.assign({}, process.env, { ALO_DESCARGAS: DESC, ALO_ACTUALIZAR_ESPERA: '1', ALO_ACTUALIZAR_CADA: '3', ALO_PUENTE_PRUEBA: '1' });
  const proc = spawn(BIN, ['-datos', datos, '-sin-pausa'], { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let salida = ''; proc.stdout.on('data', d => { salida += d; }); proc.stderr.on('data', d => { salida += d; });
  try {
    revisar(await hasta(async () => (await estado()) !== null, 10000), 'el servidor enciende');
    const v0 = (await estado()).version;
    await espera(4000);
    let e = await estado();
    revisar(e.app === v0, 'una app con la huella cambiada NO se instala (sigue la ' + e.app + ')');

    /* se publica la versión buena */
    laFicha = buena;
    /* pedir un puente que el servidor no tiene: lo baja de la ficha y lo enciende */
    const r = await (await fetch(SRV + '/_matrix/client/v3/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'vicente', password: 'clave123', auth: { type: 'm.login.dummy' } }) })).json();
    const tok = r.access_token;
    await fetch(SRV + '/_alo/puentes/prueba/encender', { method: 'POST', headers: { Authorization: 'Bearer ' + tok } });
    revisar(await hasta(async () => { try { const p = await (await fetch(SRV + '/_alo/puentes/prueba', { headers: { Authorization: 'Bearer ' + tok } })).json(); return p.estado === 'listo'; } catch (x) { return false; } }, 40000), 'el puente que faltaba se baja solo (con su huella revisada) y queda encendido');
    revisar(fs.existsSync(path.join(datos, 'puentes', 'bin', 'puente-prueba')) && fs.readFileSync(path.join(datos, 'puentes', 'bin', 'puente-prueba.version'), 'utf8') === '1.0', 'el puente quedó guardado en <datos>/puentes/bin con su versión');

    /* el servidor revisa de nuevo (al reiniciar con la versión nueva también): app 9.9.9 y servidor 9.9.9 */
    revisar(await hasta(async () => { const x = await estado(); return x && x.version === '9.9.9'; }, 60000), 'el servidor baja la versión 9.9.9 y se reinicia solo con ella');
    revisar(await hasta(async () => { const x = await estado(); return x && x.app === '9.9.10'; }, 30000), 'la app web nueva (9.9.10) se sirve sin reinstalar nada');
    const html = await (await fetch(SRV + '/')).text();
    revisar(html.includes('Aló! 9.9.10'), 'lo que sirve el servidor es el index.html de la app nueva');
    const cfg = await (await fetch(SRV + '/alo-config.js')).text();
    revisar(cfg.includes('"9.9.10"'), 'alo-config.js le dice a la app qué versión tiene (para avisar «Aló! se actualizó»)');
    revisar(fs.readFileSync(path.join(datos, 'bin', 'AloServidor.version'), 'utf8') === '9.9.9', 'el servidor nuevo quedó en <datos>/bin para partir con él la próxima vez');
    revisar(await hasta(async () => { try { const p = await (await fetch(SRV + '/_alo/puentes/prueba', { headers: { Authorization: 'Bearer ' + tok } })).json(); return p.estado === 'listo'; } catch (x) { return false; } }, 40000), 'después de reiniciarse, el puente vuelve a encenderse solo');
  } catch (err) {
    revisar(false, 'la prueba se cayó: ' + err.message);
  }
  try { process.kill(-proc.pid, 'SIGTERM'); } catch (e) { /* ya estaba apagado */ }
  await espera(1500);
  try { process.kill(-proc.pid, 'SIGKILL'); } catch (e) { /* listo */ }
  web.close();
  if (fallas.length) console.log('\n--- lo que dijo el servidor ---\n' + salida.slice(-3000));
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('\n' + (fallas.length ? fallas.length + ' FALLAS' : 'TODO BIEN'));
  process.exit(fallas.length ? 1 : 0);
})();
