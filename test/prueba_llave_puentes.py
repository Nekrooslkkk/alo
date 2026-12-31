#!/usr/bin/env python3
"""ALÓ! · test/prueba_llave_puentes.py — los puentes de VERDAD (WhatsApp, Instagram, Messenger y Telegram), sin ninguna cuenta conectada: parten, crean su
   base, y al llegar la versión con llave se cifra sola sin perder nada. No le habla a nadie: sin cuenta, ninguno se conecta a su red (0.9.14.1).
   Uso: PUENTES=carpeta-con-los-programas python3 test/prueba_llave_puentes.py        (SERVIDOR=… y LANZAR="wine64" para probar los de Windows)
   PUENTES_ANTES=carpeta: la base la crean esos (los publicados), y después llegan los nuevos. Es lo que le pasa a la gente al actualizarse."""
import json, os, shlex, shutil, sqlite3, subprocess, sys, tempfile, time, urllib.error, urllib.request
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T, HS = tempfile.mkdtemp(prefix='alo-llave-'), 'http://127.0.0.1:8191'
BINS, ANTES = os.environ['PUENTES'], os.environ.get('PUENTES_ANTES') or os.environ['PUENTES']
SERVIDOR, LANZAR = os.environ.get('SERVIDOR', RAIZ + '/servidor/AloServidor'), shlex.split(os.environ.get('LANZAR', ''))
APPS = os.environ.get('APPS', 'whatsapp instagram messenger telegram').split()
RUTA = (lambda p: subprocess.run([*shlex.split(os.environ['WINEPATH_CMD']), '-w', p], capture_output=True, text=True).stdout.strip()) if os.environ.get('WINEPATH_CMD') else (lambda p: p)
ab = urllib.request.build_opener(urllib.request.ProxyHandler({})); fallas = 0; srv = None

def ok(v, que):
    global fallas
    print(('OK    ' if v else 'FALLA ') + que, flush=True); fallas += not v

def p(m, u, c=None, t=None):
    q = urllib.request.Request(HS + u, method=m, data=json.dumps(c or {}).encode() if m != 'GET' else None, headers={'Content-Type': 'application/json', **({'Authorization': 'Bearer ' + t} if t else {})})
    try: r = ab.open(q, timeout=20); b = r.read(); cod = r.status
    except urllib.error.HTTPError as e: b, cod = e.read(), e.code
    return dict(json.loads(b or b'{}'), _c=cod)

def hasta(f, s):
    fin = time.time() + s
    while time.time() < fin:
        try:
            r = f()
            if r: return r
        except (OSError, KeyError, ValueError): pass
        time.sleep(.25)
    return None

def parte(bins=None, **env):
    global srv
    srv = subprocess.Popen([*LANZAR, SERVIDOR, '-datos', RUTA(T), '-puerto', '8191', '-sin-actualizar', '-sin-pausa', '-puentes', RUTA(bins or BINS)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env={**os.environ, 'ALO_SIN_CALMA': '1', **env})
    return hasta(lambda: p('GET', '/_alo/estado')['_c'] == 200, 60)

def para():
    srv.terminate()
    try: srv.wait(40)
    except subprocess.TimeoutExpired: srv.kill(); srv.wait()
    time.sleep(1)

base = lambda a: f'{T}/puentes/{a}/puente.db'
plana = lambda a: open(base(a), 'rb').read(15) == b'SQLite format 3'
def listos(t, s=150):
    r = {}
    for a in APPS: r[a] = bool(hasta(lambda: p('GET', '/_alo/puentes/' + a, t=t)['estado'] == 'listo', s))
    return r

try:
    json.dump({'nombre_servidor': 'alo', 'puerto': 8191, 'invitacion': 'ALO-PUEN-TE22', 'telegram': {'api_id': 12345, 'api_hash': '0123456789abcdef0123456789abcdef'}}, open(T + '/config.json', 'w'))
    ok(parte(ANTES, ALO_SIN_COFRE='1'), 'el servidor parte')
    c = {'username': 'vicente', 'password': 'clave-larga'}; s = p('POST', '/_matrix/client/v3/register', c)['session']
    t = p('POST', '/_matrix/client/v3/register', {**c, 'auth': {'type': 'm.login.registration_token', 'token': 'ALO-PUEN-TE22', 'session': s}})['access_token']
    for a in APPS: p('POST', f'/_alo/puentes/{a}/encender', {}, t)
    r = listos(t); ok(all(r.values()), f'los puentes de verdad parten: {r}')
    flujos = {a: [f['id'] for f in (p('GET', f'/_alo/puentes/{a}/v3/login/flows', t=t).get('flows') or [])] for a in APPS}; ok(all(flujos.values()), f'y dicen cómo conectarse: {flujos}')
    para()
    ok(all(plana(a) for a in APPS), 'sin cofre, sus bases quedan sin cifrar (como hasta la 0.9.14)')
    # como si llevaran meses: miles de mensajes y contactos
    N, tablas = 5000, {}
    for a in APPS:
        k = sqlite3.connect(base(a)); b = k.execute('SELECT bridge_id FROM "user" LIMIT 1').fetchone(); b = b[0] if b else ''
        k.execute('INSERT INTO portal (bridge_id, id, receiver, mxid, name, topic, avatar_id, avatar_hash, avatar_mxc, name_set, avatar_set, topic_set, in_space, room_type, metadata) VALUES (?, "chat1", "", "!x:alo", "CHAT-PRIVADO", "", "", "", "", 1, 1, 1, 1, "dm", "{}")', (b,))
        k.execute('INSERT INTO ghost (bridge_id, id, name, avatar_id, avatar_hash, avatar_mxc, name_set, avatar_set, contact_info_set, is_bot, identifiers, metadata) VALUES (?, "g1", "CONTACTO-PRIVADO", "", "", "", 1, 1, 1, 0, "[]", "{}")', (b,))
        k.executemany('INSERT INTO message (bridge_id, id, part_id, mxid, room_id, room_receiver, sender_id, sender_mxid, timestamp, edit_count, metadata) VALUES (?, ?, "", ?, "chat1", "", "g1", "", 1, 0, "{}")', [(b, f'm{i}', f'$m{i}') for i in range(N)])
        k.commit(); tablas[a] = len(k.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()); k.close()
    z = time.time(); ok(parte(), 'parte la versión con llave')
    r = listos(t); ok(all(r.values()), f'los puentes vuelven a partir ({time.time() - z:.1f} s): {r}')
    e = p('GET', '/_alo/cofre', t=t); ok(e.get('apps') == {'con': len(APPS), 'sin': 0} and not any(plana(a) for a in APPS), f"las {len(APPS)} bases quedaron con llave ({tablas} tablas): {e.get('apps')}")
    ok(all({f['id'] for f in p('GET', f'/_alo/puentes/{a}/v3/login/flows', t=t)['flows']} == set(flujos[a]) for a in APPS), 'y siguen contestando')
    crudo = {a: b''.join(open(f'{T}/puentes/{a}/{n}', 'rb').read() for n in os.listdir(f'{T}/puentes/{a}') if n.startswith('puente.db') and not n.endswith('.borrar')) for a in APPS}
    ok(not any(x in b for b in crudo.values() for x in (b'PRIVADO', b'CREATE TABLE', b'@vicente:alo')), 'no se lee nada adentro')
    ok(not any(os.path.exists(base(a) + x) for a in APPS for x in ('.antes', '.nueva')), 'no quedan copias sin llave dando vueltas')
    f = p('POST', '/_alo/copia', {}, t); van = {x['id']: x.get('bytes') for x in f.get('puentes') or []}
    ok(f['_c'] == 200 and set(van) == set(APPS) and all(van.values()), f'y se le puede pasar una copia al celu, app por app: {van or f}')
    para(); ok(parte() and all(listos(t).values()), 'la segunda vez también abren')
    logs = b''.join(open(os.path.join(d, n), 'rb').read() for d, _, l in os.walk(T) for n in l if n.endswith(('.log', '.yaml', '.json')))
    ok(b'raw:hex' not in logs and b'ALO_LLAVE' not in logs, 'la llave no quedó escrita en ningún registro')
    para()
except Exception as e:
    ok(False, f'la prueba se cayó: {type(e).__name__} {e}')
finally:
    if srv and srv.poll() is None: srv.kill()
    if fallas:
        for a in APPS:
            for n in ('salida.log', 'puente.log'):
                try: print('--', a, n, subprocess.run(['tail', '-c', '900', f'{T}/puentes/{a}/{n}'], capture_output=True, text=True).stdout)
                except OSError: pass
        print(subprocess.run(['tail', '-25', f'{T}/servidor.log'], capture_output=True, text=True).stdout)
    if not os.environ.get('DEJAR'): shutil.rmtree(T, ignore_errors=True)
    else: print(T)
print('\nTODO BIEN' if not fallas else f'\n{fallas} FALLAS'); sys.exit(fallas > 0)
