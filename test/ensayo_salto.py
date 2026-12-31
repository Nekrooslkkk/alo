#!/usr/bin/env python3
"""ALÓ! · test/ensayo_salto.py — ensayo general de una actualización: el programa de Windows de una versión ANTERIOR, con datos adentro y sus cuatro puentes de verdad, se
   actualiza solo a la publicada, igual que en el PC de alguien. Después tiene que estar todo: la sesión, los mensajes, las fotos, el correo y las bases de los puentes.
   Uso: python3 test/ensayo_salto.py [commit de la versión vieja]      (LANZAR="programa que corre .exe", WINEPATH_CMD="wine winepath"; sin eso, busca wine64)
   CORTES=12 le corta la luz doce veces en pleno cambio; GRANDE=1 le pone 250.000 mensajes y 3.000 fotos (MENSAJES, FOTOS); HASTA=5 segundos entre corte y corte; SEMILLA.
   El 31-12-2026, de la 0.9.12.3 a la 0.9.14.1, con todo eso: ni un mensaje ni una foto de menos. Medio minuto sin GRANDE; con GRANDE, un cuarto de hora.
   No usa cuentas de verdad ni sale a internet: las descargas salen de git, por un servidor local."""
import hashlib, http.server, json, os, shlex, shutil, sqlite3, subprocess, sys, tempfile, threading, time, urllib.error, urllib.parse, urllib.request
RAIZ = os.environ.get('RAIZ') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VIEJO, NUEVO = (sys.argv[1] if len(sys.argv) > 1 else '706ccae'), os.environ.get('NUEVO', 'HEAD')
T = tempfile.mkdtemp(prefix='alo-salto-'); D = T + '/datos'; os.makedirs(D); PUERTO, PD = 8193, 8795; HS = f'http://127.0.0.1:{PUERTO}'
LANZAR = shlex.split(os.environ.get('LANZAR', 'wine64')); ab = urllib.request.build_opener(urllib.request.ProxyHandler({})); fallas = 0; srv = None; t0 = time.time()
APPS = {'whatsapp': 'mautrix-whatsapp', 'instagram': 'mautrix-instagram', 'messenger': 'mautrix-meta', 'telegram': 'mautrix-telegram'}
ruta = lambda p: subprocess.run([*LANZAR, 'winepath', '-w', p], capture_output=True, text=True).stdout.strip() or p

def ok(v, que):
    global fallas
    print(('OK    ' if v else 'FALLA ') + f'[{time.time() - t0:4.0f} s] ' + que, flush=True); fallas += not v

def p(m, u, c=None, t=None, crudo=False, tope=60, tipo='application/json'):
    d = c if isinstance(c, bytes) else json.dumps(c or {}).encode() if m != 'GET' else None
    q = urllib.request.Request(u if u.startswith('http') else HS + u, method=m, data=d, headers={'Content-Type': tipo, **({'Authorization': 'Bearer ' + t} if t else {})})
    try: r = ab.open(q, timeout=tope); b, cod = r.read(), r.status
    except urllib.error.HTTPError as e: b, cod = e.read(), e.code
    return b if crudo else dict(json.loads(b or b'{}'), _c=cod)

def hasta(f, s):
    fin = time.time() + s
    while time.time() < fin:
        try:
            r = f()
            if r: return r
        except (OSError, KeyError, ValueError): pass
        time.sleep(.3)
    return None

# ---------- la página de descargas: primero la vieja, después la nueva ----------
def sacar(commit, dest):
    os.makedirs(dest)
    a = subprocess.Popen(['git', '-C', RAIZ, 'archive', commit, 'descargas'], stdout=subprocess.PIPE); subprocess.run(['tar', '-x', '-C', dest, '--exclude=*android*', '--exclude=*.apk', '--exclude=prueba'], stdin=a.stdout, check=True); a.wait()
sirve = {'cual': T + '/vieja'}; pedidos = []
class Pagina(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, r): return sirve['cual'] + urllib.parse.unquote(urllib.parse.urlparse(r).path)
    def log_message(self, *a): pedidos.append(self.path)

def parte(exe, *extra, **env):
    global srv
    a = {**os.environ, 'ALO_DESCARGAS': f'http://127.0.0.1:{PD}/descargas/', 'ALO_SIN_CALMA': '1', 'ALO_ACTUALIZAR_ESPERA': '4', 'ALO_ACTUALIZAR_CADA': '20', **env}
    srv = subprocess.Popen([*LANZAR, exe, '-datos', ruta(D), '-puerto', str(PUERTO), '-sin-pausa', '-esperar-puerto', *extra], stdout=open(T + '/salida.txt', 'a'), stderr=subprocess.STDOUT, env=a)
    return hasta(lambda: p('GET', '/_alo/estado'), 90)
def cerrar(t):
    """se corta la luz: nada alcanza a despedirse"""
    subprocess.run([*LANZAR, '--cortar']) if 'cortar' in open(LANZAR[0], errors='replace').read(400) else srv.kill()
    hasta(lambda: not vivo(), 30); time.sleep(1)
def vivo():
    try: return p('GET', '/_alo/estado', tope=3)['_c'] == 200
    except OSError: return False
R = '/_matrix/client/v3/rooms/'; q = urllib.parse.quote
def crear(u, inv):
    c = {'username': u, 'password': 'clave-' + u}; s = p('POST', '/_matrix/client/v3/register', c)['session']
    return p('POST', '/_matrix/client/v3/register', {**c, 'auth': {'type': 'm.login.registration_token', 'token': inv, 'session': s}})
def textos(t, sala):
    l, de = [], ''
    while True:
        r = p('GET', R + q(sala) + '/messages?dir=b&limit=500' + ('&from=' + q(de) if de else ''), t=t); l += [(e['event_id'], e['sender'], json.dumps(e['content'], sort_keys=True)) for e in r.get('chunk', []) if e['type'] in ('m.room.message', 'm.reaction', 'm.sticker')]
        if not r.get('chunk') or not r.get('end') or r['end'] == de: return l
        de = r['end']
base = lambda a: f'{D}/puentes/{a}/puente.db'
plana = lambda a: open(base(a), 'rb').read(15) == b'SQLite format 3'
estado = lambda a, t: p('GET', '/_alo/puentes/' + a, t=t)
def tablas(a): k = sqlite3.connect(base(a)); r = {n: k.execute(f'SELECT count(*) FROM "{n}"').fetchone()[0] for (n,) in k.execute("SELECT name FROM sqlite_master WHERE type='table'")}; k.close(); return r

try:
    sacar(VIEJO, T + '/vieja'); sacar(NUEVO, T + '/nueva'); fv, fn = (json.load(open(T + f'/{x}/descargas/version.json')) for x in ('vieja', 'nueva'))
    vv, vn = fv['servidor']['version'], fn['servidor']['version']; print(f'de la {vv} a la {vn}', flush=True)
    pag = http.server.ThreadingHTTPServer(('127.0.0.1', PD), Pagina); threading.Thread(target=pag.serve_forever, daemon=True).start()
    exe = T + '/AloServidor.exe'; shutil.copy(T + '/vieja/descargas/servidor/AloServidor-windows-amd64.exe', exe)
    json.dump({'nombre_servidor': 'alo', 'puerto': PUERTO, 'invitacion': 'ALO-SAL-TO22', 'telegram': {'api_id': 12345, 'api_hash': '0123456789abcdef0123456789abcdef'}}, open(D + '/config.json', 'w'))
    e = parte(exe); ok(bool(e) and e.get('version') == vv, f"parte el de antes: {e and e.get('version')}")
    tv, tc = crear('vicente', 'ALO-SAL-TO22')['access_token'], crear('cami', 'ALO-SAL-TO22')['access_token']
    # ---------- lo que la persona tenía ----------
    chat = p('POST', '/_matrix/client/v3/createRoom', {'is_direct': True, 'invite': ['@vicente:alo']}, tc)['room_id']; p('POST', R + q(chat) + '/join', {}, tv)
    for i in range(600): p('PUT', R + q(chat) + f'/send/m.room.message/a{i}', {'msgtype': 'm.text', 'body': f'mensaje número {i} ñandú 😀'}, tc if i % 2 else tv)
    fotos = [os.urandom(n) for n in (900, 70_000, 1_400_000, 9_000_000)]; mxc = [p('POST', '/_matrix/media/v3/upload?filename=f.jpg', f, tv, tipo='image/jpeg')['content_uri'] for f in fotos]
    for i, m in enumerate(mxc): p('PUT', R + q(chat) + f'/send/m.room.message/f{i}', {'msgtype': 'm.image', 'body': 'f.jpg', 'url': m}, tv)
    for a in APPS: p('POST', f'/_alo/puentes/{a}/encender', {}, tv)
    r = {a: bool(hasta(lambda: estado(a, tv).get('estado') == 'listo', 240)) for a in APPS}; ok(all(r.values()), f'sus cuatro puentes bajan y parten: {r}')
    vp = {a: estado(a, tv).get('version') for a in APPS}; antes = textos(tv, chat); ok(len(antes) == 604, f'{len(antes)} mensajes y fotos · puentes {vp}')
    cerrar(tv); ok(all(plana(a) for a in APPS) and os.path.isfile(D + '/registro.jsonl'), 'como estaba su PC: todo sin cifrar todavía')
    for a in APPS:   # meses de uso
        k = sqlite3.connect(base(a)); b = (k.execute('SELECT bridge_id FROM "user" LIMIT 1').fetchone() or [''])[0]
        k.execute('INSERT INTO portal (bridge_id, id, receiver, mxid, name, topic, avatar_id, avatar_hash, avatar_mxc, name_set, avatar_set, topic_set, in_space, room_type, metadata) VALUES (?, "chat1", "", "!x:alo", "Chat", "", "", "", "", 1, 1, 1, 1, "dm", "{}")', (b,))
        k.execute('INSERT INTO ghost (bridge_id, id, name, avatar_id, avatar_hash, avatar_mxc, name_set, avatar_set, contact_info_set, is_bot, identifiers, metadata) VALUES (?, "g1", "Alguien", "", "", "", 1, 1, 1, 0, "[]", "{}")', (b,))
        k.executemany('INSERT INTO message (bridge_id, id, part_id, mxid, room_id, room_receiver, sender_id, sender_mxid, timestamp, edit_count, metadata) VALUES (?, ?, "", ?, "chat1", "", "g1", "", 1, 0, "{}")', [(b, f'm{i}', f'$m{i}') for i in range(40000)]); k.commit(); k.close()
    filas = {a: tablas(a) for a in APPS}
    # GRANDE=1: cientos de miles de mensajes y miles de fotos, como un PC con meses de uso
    muchas, extra = {}, 0
    if os.environ.get('GRANDE'):
        l = open(D + '/registro.jsonl', encoding='utf-8').read().splitlines(); m = next(json.loads(x) for x in reversed(l) if '"m.text"' in x); pos = max(json.loads(x).get('pos', 0) for x in l); extra = int(os.environ.get('MENSAJES', '250000'))
        with open(D + '/registro.jsonl', 'a', encoding='utf-8') as f:
            for i in range(extra):
                pos += 1; m['pos'] = m['e']['pos'] = pos; m['e'].update(event_id=f'$grande{i}', txn=f'g{i}', content={'msgtype': 'm.text', 'body': f'mensaje número {i} de los muchos, con su texto de verdad y un 😀'}); f.write(json.dumps(m, ensure_ascii=False, separators=(',', ':')) + '\n')
        uno = mxc[1].split('/')[-1]; ficha_foto = open(f'{D}/medios/{uno}.json').read(); print('      ficha de una foto:', ficha_foto[:200]); az0 = __import__('random').Random(3)
        for i in range(int(os.environ.get('FOTOS', '3000'))):
            b = az0.randbytes(az0.randrange(2_000, 160_000)); n = f'Grande{i:06d}'; open(f'{D}/medios/{n}', 'wb').write(b); k = json.loads(ficha_foto); [k.__setitem__(q, len(b)) for q in k if q in ('bytes', 'tam', 'largo', 'size')]; k.pop('huella', None); open(f'{D}/medios/{n}.json', 'w').write(json.dumps(k)); muchas[n] = hashlib.sha256(b).digest()
        print(f'      {extra} mensajes y {len(muchas)} fotos más · registro {os.path.getsize(D + "/registro.jsonl") >> 20} MB, fotos {sum(os.path.getsize(f"{D}/medios/{n}") for n in muchas) >> 20} MB', flush=True)
        e = parte(exe, '-sin-actualizar'); hasta(lambda: p('GET', '/_matrix/client/v3/account/whoami', t=tv).get('user_id'), 60); antes = textos(tv, chat); ok(len(antes) == 604 + extra, f'el de antes los lee todos: {len(antes)}'); cerrar(tv)
    todo_igual = lambda: textos(tv, chat) == antes and all(hashlib.sha256(p('GET', f'/_matrix/client/v1/media/download/alo/{n}', t=tv, crudo=True)).digest() == h for n, h in muchas.items())
    # ---------- el PC despierta: parte el de antes, y ve que hay una versión nueva ----------
    e = parte(exe); ok(e.get('version') == vv, 'al otro día parte el de antes…'); sirve['cual'] = T + '/nueva'; z = time.time()
    # CORTES=12: ya bajado el nuevo, se corta la luz en pleno cambio, una y otra vez, y siempre se prende con el programa de siempre (el que abre Windows)
    import random; az = random.Random(int(os.environ.get('SEMILLA', '7'))); quien = lambda: p('GET', '/_alo/estado', tope=3).get('version'); cif = lambda f: open(f, 'rb').read(7)
    if int(os.environ.get('CORTES', '0')): ok(bool(hasta(lambda: quien() == vn, 200)), 'ya está bajado el nuevo: empiezan los cortes')
    for n in range(int(os.environ.get('CORTES', '0'))):
        s = az.uniform(0, float(os.environ.get('HASTA', '5'))); time.sleep(s); cerrar(tv)
        conl = sum(1 for a in APPS if os.path.exists(base(a)) and not plana(a)); fot = sum(1 for x in os.listdir(D + '/medios') if x.startswith('Grande') and x.endswith('.json') and b'"' not in open(f'{D}/medios/{x}', 'rb').read(3)) if muchas else 0
        print(f"      corte {n + 1} a los {s:.1f} s · mensajes {'cifrados' if os.path.isdir(D + '/registro.jsonl') else 'a medio pasar' if [x for x in os.listdir(D) if x.startswith('registro') and x != 'registro.jsonl'] else 'sin pasar'} · {conl} de 4 bases con llave, {sum(os.path.exists(base(a) + q) for a in APPS for q in ('.nueva', '.antes', '.borrar'))} a medio cambiar · fotos {fot} de {len(muchas)}", flush=True)
        srv = subprocess.Popen([*LANZAR, exe, '-datos', ruta(D), '-puerto', str(PUERTO), '-sin-pausa', '-esperar-puerto'], stdout=open(T + '/salida.txt', 'a'), stderr=subprocess.STDOUT, env={**os.environ, 'ALO_DESCARGAS': f'http://127.0.0.1:{PD}/descargas/', 'ALO_SIN_CALMA': '1', 'ALO_ACTUALIZAR_ESPERA': '4', 'ALO_ACTUALIZAR_CADA': '20'})
        ok(quien() == vn if hasta(lambda: quien(), 60) else False, f'      vuelve a partir, y con el nuevo ({quien()})')
    e = hasta(lambda: (lambda x: x if x.get('version') == vn and x['_c'] == 200 else None)(p('GET', '/_alo/estado')), 600); ok(bool(e), f'…y solo, sin tocar nada, queda en la {e and e.get("version")} ({time.time() - z:.0f} s)')
    ok(p('GET', '/_matrix/client/v3/account/whoami', t=tv).get('user_id') == '@vicente:alo', 'la sesión sigue abierta'); ahora = textos(tv, chat); ok(ahora == antes, f'los {len(ahora)} mensajes son los mismos'); ok(todo_igual(), f'y las {len(muchas)} fotos de más, iguales')
    igual = [hashlib.sha256(p('GET', '/_matrix/client/v1/media/download/' + m[6:], t=tv, crudo=True)).digest() == hashlib.sha256(f).digest() for m, f in zip(mxc, fotos)]; ok(all(igual), f'las fotos también, byte por byte: {igual}')
    r = {a: bool(hasta(lambda: (lambda x: x.get('estado') == 'listo' and x.get('version') == fn['puentes'][APPS[a]]['version'])(estado(a, tv)), 400)) for a in APPS}; ok(all(r.values()), f"los puentes se cambian y vuelven: { {a: estado(a, tv).get('version') for a in APPS} }")
    c = hasta(lambda: (lambda x: x if x.get('apps', {}).get('sin') == 0 and x.get('apps', {}).get('con') == 4 else None)(p('GET', '/_alo/cofre', t=tv)), 200) or p('GET', '/_alo/cofre', t=tv); ok(c.get('cifrado') is True and c.get('apps') == {'con': 4, 'sin': 0} and not any(plana(a) for a in APPS), f'y quedó todo con llave: {json.dumps({k: v for k, v in c.items() if k != "_c"}, ensure_ascii=False)[:300]}')
    ok(textos(tv, chat) == antes, 'y se sigue leyendo'); m = p('PUT', R + q(chat) + '/send/m.room.message/zz', {'msgtype': 'm.text', 'body': 'después del salto'}, tc); ok('event_id' in m and len(textos(tv, chat)) == 605 + extra, 'y se puede seguir escribiendo')
    if muchas: x = hasta(lambda: (lambda c: c if c.get('medios', 0) >= 1 else None)(p('GET', '/_alo/cofre', t=tv)), 300); ok(bool(x) and all(hashlib.sha256(p('GET', f'/_matrix/client/v1/media/download/alo/{n}', t=tv, crudo=True)).digest() == h for n, h in muchas.items()), f'y las fotos, ya cifradas, siguen iguales: {x}')
    # ---------- las filas de los puentes, abiertas con su llave por el puente nuevo: se cuentan al apagar ----------
    cerrar(tv); e = parte(D + '/bin/AloServidor.exe', '-sin-actualizar'); ok(bool(e) and e.get('version') == vn, 'apagas y prendes: parte derecho el nuevo')
    r = {a: bool(hasta(lambda: estado(a, tv).get('estado') == 'listo', 200)) for a in APPS}; ok(all(r.values()) and textos(tv, chat)[1:] == antes, f'con todo adentro: {r}')
    crudo = b''.join(open(os.path.join(w, f), 'rb').read() for w, _, l in os.walk(D) for f in l if not f.endswith(('.exe', '.dll', '.viejo')) and '/web/' not in w and '/app' not in w[len(D):]); ok('mensaje número'.encode() not in crudo and b'"$m399' not in crudo, f'en el disco no queda ningún mensaje a la vista ({len(crudo) >> 20} MB revisados)')
    cerrar(tv)
    json.dump({a: filas[a] for a in APPS}, open(T + '/filas.json', 'w'))
except Exception as x:
    import traceback; traceback.print_exc(); fallas += 1
finally:
    if srv and srv.poll() is None: srv.kill()
    if fallas: print('datos en', T); print(open(T + '/salida.txt', errors='replace').read()[-3000:])
    else: shutil.rmtree(T, ignore_errors=True)
print('\nFALLAS: %d' % fallas if fallas else '\nTODO BIEN'); sys.exit(1 if fallas else 0)
