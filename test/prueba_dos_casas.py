#!/usr/bin/env python3
"""ALÓ! · test/prueba_dos_casas.py — el celu sin PC (0.9): dos servidores de verdad (el «PC» y el «celu») y el puente de prueba.
   Copia todo del PC al celu, revisa que no viaje ninguna sesión, que los chats sigan siendo los mismos al volver a conectar la
   app, y que los chats de Aló! se reflejen en los dos sentidos (también con el PC apagado un rato).
   Uso: bash scripts/empaquetar.sh servidor; bash scripts/puente-prueba.sh; python3 test/prueba_dos_casas.py"""
import json, os, re, shutil, sqlite3, subprocess, sys, tempfile, threading, time, urllib.error, urllib.parse, urllib.request
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = tempfile.mkdtemp(); PC, CELU = 'http://127.0.0.1:8181', 'http://127.0.0.1:8182'
ab = urllib.request.build_opener(urllib.request.ProxyHandler({})); fallas = 0; vivos = {}; cerrar = False

def ok(v, que):
    global fallas
    print(('OK    ' if v else 'FALLA ') + que, flush=True); fallas += not v

def p(m, u, c=None, t=None, crudo=False, h=None, tope=40):
    d = c if isinstance(c, bytes) else json.dumps(c or {}).encode() if m != 'GET' else None
    q = urllib.request.Request(u, method=m, data=d, headers={'Content-Type': 'application/json', **({'Authorization': 'Bearer ' + t} if t else {}), **(h or {})})
    try: r = ab.open(q, timeout=tope); b = r.read()
    except urllib.error.HTTPError as e: r = e; b = e.read()
    return b if crudo else dict(json.loads(b or b'{}'), _c=r.status if hasattr(r, 'status') else r.code)

def hasta(f, s=20):
    fin = time.time() + s
    while time.time() < fin:
        try:
            r = f()
            if r: return r
        except (OSError, KeyError, ValueError): pass
        time.sleep(.2)
    return None

def servidor(n, puerto, extra=(), env=None):
    """lo enciende y lo cuida, como hace la APK: si se cierra con 7, vuelve a partir"""
    def cuidar():
        while not cerrar:
            x = vivos[n] = subprocess.Popen([RAIZ + '/servidor/AloServidor', '-datos', T + '/' + n, '-puerto', str(puerto), '-sin-actualizar', '-puentes', RAIZ + '/test/puente-prueba/bin', *extra],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env={**os.environ, 'ALO_PUENTE_PRUEBA': '1', **(env or {})})
            if x.wait() != 7: return
    threading.Thread(target=cuidar, daemon=True).start()
    return hasta(lambda: p('GET', f'http://127.0.0.1:{puerto}/_alo/estado')['_c'] == 200)

def crear(u):
    inv = json.load(open(T + '/pc/config.json'))['invitacion']; c = {'username': u, 'password': 'clave-' + u}
    s = p('POST', PC + '/_matrix/client/v3/register', c)['session']
    return p('POST', PC + '/_matrix/client/v3/register', {**c, 'auth': {'type': 'm.login.registration_token', 'token': inv, 'session': s}})

R = '/_matrix/client/v3/rooms/'
def salas(hs, t): return p('GET', hs + '/_matrix/client/v3/sync', t=t)['rooms']['join']
def textos(hs, t, sala): return [(e['event_id'], e['sender'], e['content'].get('body')) for e in reversed(p('GET', hs + R + urllib.parse.quote(sala) + '/messages?dir=b&limit=100', t=t)['chunk']) if e['type'] == 'm.room.message']
def mandar(hs, t, sala, texto, txn, **c): return p('PUT', hs + R + urllib.parse.quote(sala) + '/send/m.room.message/' + txn, {'msgtype': 'm.text', 'body': texto, **c}, t)['event_id']
def nombre(j): return next((e['content'].get('name') for e in j['state']['events'] + j['timeline']['events'] if e['type'] == 'm.room.name'), '')
def puenteada(j): return any(e['type'] == 'm.bridge' for e in j['state']['events'] + j['timeline']['events'])

try:
    servidor('pc', 8181)
    v, c = crear('vicente'), crear('cami'); d = crear('dani'); tv, tc = v['access_token'], c['access_token']
    chat = p('POST', PC + '/_matrix/client/v3/createRoom', {'is_direct': True, 'preset': 'trusted_private_chat', 'invite': ['@vicente:alo']}, tc)['room_id']
    p('POST', PC + R + urllib.parse.quote(chat) + '/join', {}, tv)
    ajeno = p('POST', PC + '/_matrix/client/v3/createRoom', {'is_direct': True, 'invite': ['@dani:alo']}, tc)['room_id']; mandar(PC, tc, ajeno, 'esto es entre cami y dani', 'x1')
    mandar(PC, tc, chat, 'Hola Vicho', 'a1')
    foto = p('POST', PC + '/_matrix/media/v3/upload', b'\x89PNG' + os.urandom(5000), tv, h={'Content-Type': 'image/png'})['content_uri']
    mandar(PC, tv, chat, 'foto.png', 'a2', msgtype='m.image', url=foto)
    P = '/_alo/puentes/prueba'
    def conectar(hs, t, n):
        p('POST', hs + P + '/encender', {}, t)
        assert hasta(lambda: p('GET', hs + P, t=t)['estado'] == 'listo', 40)
        x = p('POST', hs + P + '/v3/login/start/nombre', {}, t)
        return p('POST', hs + P + '/v3/login/step/' + x['login_id'] + '/' + x['step_id'] + '/user_input', {'nombre': n}, t)
    conectar(PC, tv, 'vicho'); conectar(PC, d['access_token'], 'danired')
    def ana(hs, t): return next((k for k, j in salas(hs, t).items() if puenteada(j) and any('Soy Ana' in str(x[2]) for x in textos(hs, t, k))), None)
    sa = hasta(lambda: ana(PC, tv), 30); ok(sa, 'el PC tiene sus chats de Aló! y los de la red de prueba')
    hasta(lambda: ana(PC, d['access_token']), 30); time.sleep(3)

    # ---- la copia
    # la primera vez va sin cifrar (ALO_SIN_COFRE), para poder leer aquí qué viajó. Después parte de nuevo, ya con el cofre
    servidor('celu', 8182, ['-solo-aqui'], {'ALO_SUPERVISADO': '1', 'ALO_SIN_COFRE': '1'})
    adm = {'X-Alo-Admin': json.load(open(T + '/celu/config.json'))['admin']}
    ok(p('POST', CELU + '/_alo/admin/traer', {'hs': PC, 'token': tv})['_c'] != 200, 'nadie le puede ordenar una copia al celu sin la llave de la APK')
    antes = vivos['celu'].pid
    p('POST', CELU + '/_alo/admin/traer', {'hs': PC, 'token': tv, 'dispositivo': v['device_id'], 'direcciones': [PC]}, h=adm)
    fases = []
    def lista():
        a = p('POST', CELU + '/_alo/admin/copia', h=adm)
        if not fases or fases[-1]['fase'] != a['fase']: fases.append(a)
        return a['fase'] in ('lista', 'falla')
    hasta(lista, 60)
    u = fases[-1]; ok(u['fase'] == 'lista' and u['hecho'] == u['total'] > 0, f"el celu se trae todo, y dice cuánto va: {[f['fase'] for f in fases]} {u}")
    ok(hasta(lambda: vivos['celu'].pid != antes and p('GET', CELU + '/_matrix/client/v3/account/whoami', t=tv).get('user_id') == '@vicente:alo', 20), 'parte de nuevo con lo copiado, y la misma sesión sirve en los dos')
    sc, sp = salas(CELU, tv), salas(PC, tv)
    ok(set(sc) == set(sp) and textos(CELU, tv, chat) == textos(PC, tv, chat) and textos(CELU, tv, sa) == textos(PC, tv, sa), f'los mismos {len(sc)} chats con los mismos mensajes')
    reg = open(T + '/celu/registro.jsonl').read()
    ok('entre cami y dani' not in reg and ajeno not in reg, 'no viaja nada de chats ajenos')
    ok(tc not in reg and json.dumps('clave') and all('"clave":""' in l for l in reg.splitlines() if '"k":"usuario"' in l and '@cami:alo' in l and '"u":' in l), 'ni la sesión ni la contraseña de los demás')
    db = T + '/celu/puentes/prueba/puente.db'; hasta(lambda: os.path.exists(db))
    crudo = b''.join(open(x, 'rb').read() for x in [db] if os.path.exists(x))
    k = sqlite3.connect('file:' + db + '?mode=ro', uri=True)
    ok(k.execute('select count(*) from user_login').fetchone()[0] == 0 and k.execute('select count(*) from portal').fetchone()[0] > 0 and not k.execute('pragma foreign_key_check').fetchall(), 'del puente viajan los chats, sin la cuenta conectada')
    ok(b'danired' not in crudo and not k.execute("select 1 from portal where receiver='danired'").fetchall(), 'ni rastro en el archivo de la cuenta de otra persona'); k.close()
    ok(not os.path.exists(T + '/pc/puentes/prueba/copia.db') and not os.listdir(T + '/pc/copias'), 'en el PC no quedan copias tiradas')
    b = p('GET', CELU + '/_matrix/client/v1/media/download/alo/' + foto.split('/')[-1], t=tv, crudo=True)
    ok(b[:4] == b'\x89PNG' and len(b) == 5004, 'las fotos que quedaron en el PC se traen al abrirlas')

    vivos['celu'].terminate(); vivos['celu'].wait(); servidor('celu', 8182, ['-solo-aqui'], {'ALO_SUPERVISADO': '1', 'ALO_SIN_CALMA': '1'})
    ok(hasta(lambda: os.path.exists(T + '/celu/registro.alo') and textos(CELU, tv, chat) == textos(PC, tv, chat), 20) and b'Hola Vicho' not in open(T + '/celu/registro.alo', 'rb').read(), 'lo que llegó del PC queda cifrado también en el celu, y se lee igual')
    hasta(lambda: p('GET', CELU + P, t=tv)['estado'] == 'listo', 40)

    # ---- conectar la app de nuevo en el celu: los mismos chats
    ok(p('GET', CELU + P, t=tv)['cuentas'] in ([], None) , 'en el celu falta conectar la app (su sesión no se copió)')
    n0 = len(salas(CELU, tv)); conectar(CELU, tv, 'vicho')
    mandar(CELU, tv, sa, 'te escribo desde el celu', 'c1')
    ok(hasta(lambda: any('eco: te escribo desde el celu' in str(x[2]) for x in textos(CELU, tv, sa)), 25), 'al conectarla, sigue en EL MISMO chat y contesta')
    ok(len(salas(CELU, tv)) == n0, f'sin chats repetidos ({n0})')
    ok(not any('te escribo desde el celu' in str(x[2]) for x in textos(PC, tv, sa)), 'lo de las otras apps no se cruza: cada equipo tiene su propia conexión')

    # ---- los chats de Aló! se reflejan
    ok(hasta(lambda: (p('GET', CELU + '/_alo/enlace', t=tv)['enlace'] or {}).get('conectado')), 'el celu quedó enlazado con el PC')
    t0 = time.time(); e1 = mandar(PC, tc, chat, '¿Vai a la feria?', 'b1')
    ok(hasta(lambda: any(x[0] == e1 for x in textos(CELU, tv, chat)), 10), f'lo que te escriben allá aparece en el celu ({time.time()-t0:.1f} s), con el mismo identificador')
    t0 = time.time(); e2 = mandar(CELU, tv, chat, 'Voy en la micro', 'b2')
    ok(hasta(lambda: any(x[0] == e2 and x[1] == '@vicente:alo' for x in textos(PC, tc, chat)), 10), f'lo que escribes en el celu les llega ({time.time()-t0:.1f} s)')
    otra = p('POST', CELU + '/_matrix/media/v3/upload', b'\x89PNG' + os.urandom(3000), tv, h={'Content-Type': 'image/png'})['content_uri']
    mandar(CELU, tv, chat, 'otra.png', 'b3', msgtype='m.image', url=otra)
    ok(hasta(lambda: len(p('GET', PC + '/_matrix/client/v1/media/download/alo/' + otra.split('/')[-1], t=tc, crudo=True)) == 3004, 10), 'las fotos mandadas desde el celu también')
    p('PUT', CELU + R + urllib.parse.quote(chat) + '/redact/' + urllib.parse.quote(e2) + '/r1', {}, tv)
    ok(hasta(lambda: any(x[0] == e2 and x[2] is None for x in textos(PC, tc, chat)), 10), 'borrar un mensaje lo borra en los dos lados')
    vivos['pc'].terminate(); vivos['pc'].wait(); time.sleep(1)
    e3 = mandar(CELU, tv, chat, 'escrito con el PC apagado', 'b4')
    ok(any(x[0] == e3 for x in textos(CELU, tv, chat)), 'con el PC apagado el celu sigue andando')
    servidor('pc', 8181)
    ok(hasta(lambda: any(x[0] == e3 for x in textos(PC, tc, chat)), 45), 'y al prender el PC, lo pendiente sale solo')
    ok(len(textos(CELU, tv, chat)) == len({x[0] for x in textos(CELU, tv, chat)}), 'nada repetido')
    r = hasta(lambda: p('POST', CELU + '/_matrix/client/v3/user_directory/search', {'search_term': 'dani'}, tv).get('results'), 15); ok(r and r[0]['user_id'] == '@dani:alo', 'desde el celu encuentras a la gente del servidor')
    nuevo = p('POST', CELU + '/_matrix/client/v3/createRoom', {'is_direct': True, 'preset': 'trusted_private_chat', 'invite': ['@dani:alo']}, tv)['room_id']; e4 = mandar(CELU, tv, nuevo, 'Hola Dani', 'n1')
    ok(hasta(lambda: nuevo in p('GET', PC + '/_matrix/client/v3/sync', t=d['access_token'])['rooms']['invite'], 15), 'y les abres un chat nuevo')
    p('POST', PC + R + urllib.parse.quote(nuevo) + '/join', {}, d['access_token'])
    ok(hasta(lambda: any(x[0] == e4 for x in textos(PC, d['access_token'], nuevo)), 10), 'con el mensaje adentro')
    malo = {'eventos': [{'event_id': '$' + 'A' * 32, 'type': 'm.room.message', 'room_id': ajeno, 'sender': '@vicente:alo', 'origin_server_ts': 1, 'content': {'body': 'colado'}}, {'event_id': '$' + 'B' * 32, 'type': 'm.room.message', 'room_id': chat, 'sender': '@cami:alo', 'origin_server_ts': 1, 'content': {'body': 'yo no lo dije'}}]}
    p('POST', PC + '/_alo/enlace', malo, tv); time.sleep(.5)
    ok(not any(x[2] == 'yo no lo dije' for x in textos(PC, tc, chat)) and not any(x[2] == 'colado' for x in textos(PC, tc, ajeno)), 'por el enlace nadie escribe a nombre de otro ni en chats ajenos')
finally:
    cerrar = True
    for x in vivos.values(): x.terminate()
    if fallas:
        for n in ('pc', 'celu'): print('--', n, subprocess.run(['tail', '-15', f'{T}/{n}/servidor.log'], capture_output=True, text=True).stdout)
    time.sleep(1); shutil.rmtree(T, ignore_errors=True)
print('\nTODO BIEN' if not fallas else f'\n{fallas} FALLAS'); sys.exit(fallas > 0)
