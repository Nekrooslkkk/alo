#!/usr/bin/env python3
"""ALÓ! · test/prueba_ficha.py — 0.9.14.2: un parche sube solo lo que cambió. Arma un repo de mentira y revisa qué queda en la ficha en cada caso.
   Uso: python3 test/prueba_ficha.py      (medio minuto no: un segundo)"""
import hashlib, json, os, shutil, subprocess, sys, tempfile
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = tempfile.mkdtemp(); fallas = 0
def ok(v, q):
    global fallas
    print(('OK    ' if v else 'FALLA ') + q); fallas += not v
def pon(p, t): os.makedirs(os.path.dirname(f'{T}/{p}') or T, exist_ok=True); open(f'{T}/{p}', 'w').write(t)
def lee(p): return open(f'{T}/{p}').read()
def corre(*a, **env): return subprocess.run(a, cwd=T, capture_output=True, text=True, env={**os.environ, 'GIT_AUTHOR_NAME': 'x', 'GIT_AUTHOR_EMAIL': 'x@x', 'GIT_COMMITTER_NAME': 'x', 'GIT_COMMITTER_EMAIL': 'x@x', **env})
def version(v): pon('js/util.js', f'const VERSION = "{v}";\n'); pon('servidor/main.go', lee('servidor/main.go').rsplit('var VERSION', 1)[0] + f'var VERSION = "{v}"\n'); pon('escritorio/main.go', f'package main\nvar VERSION = "{v}"\n')
def armar(v, que):
    """lo que haría empaquetar.sh con cada pieza (los programas llevan la versión adentro: siempre salen distintos)"""
    pon('descargas/app.zip', 'pantalla ' + v)
    if 'servidor' in que: pon('dist/AloServidor.exe', 'servidor ' + v); pon('dist/AloServidor-android-arm64', 'servidor celu ' + v)
    if 'escritorio' in que: pon('dist/Alo.exe', 'ventana ' + v)
    if 'instalador' in que: pon('descargas/Alo-Instalador.exe', 'instalador ' + v)
    if 'android' in que: pon('descargas/Alo.apk', 'apk ' + v)
def publicar(v, **env):
    version(v); que = corre('python3', 'scripts/nativo.py', **env).stdout.split(); armar(v, que); r = corre('bash', 'scripts/empaquetar.sh', 'ficha', **env)
    if r.returncode: print(r.stdout, r.stderr); return que, {}, []
    f = json.loads(lee('descargas/version.json')); mal = []
    def ver(x):
        if isinstance(x, dict):
            if 'sha256' in x and hashlib.sha256(open(f"{T}/descargas/{x['archivo']}", 'rb').read()).hexdigest() != x['sha256']: mal.append(x['archivo'])
            [ver(y) for y in x.values()]
    ver(f); corre('git', 'add', '-A'); sube = sorted(x for x in corre('git', 'diff', '--cached', '--name-only', 'HEAD').stdout.split() if x.startswith('descargas/') and not x.endswith('.json')); corre('git', 'commit', '-qm', v)
    if mal: print('huellas malas', mal)
    return que, f if not mal else {}, sube
try:
    for s in ('nativo.py', 'empaquetar.sh', 'instalador.sh', 'imagenes-instalador.js', 'apk.sh'): os.makedirs(T + '/scripts', exist_ok=True); shutil.copy(f'{RAIZ}/scripts/{s}', f'{T}/scripts/{s}')
    pon('.gitignore', '/dist/\n__pycache__/\n'); pon('servidor/main.go', 'package main\nvar VERSION = "0"\n'); pon('servidor/go.mod', 'module a\n'); pon('comun/c.go', 'package c\n'); pon('escritorio/go.mod', 'module b\n'); pon('instalador/alo.nsi', 'x'); pon('android/AndroidManifest.xml', '<x/>'); pon('android/src/a/A.java', 'class A{}')
    corre('git', 'init', '-q'); corre('git', 'add', '-A'); corre('git', 'commit', '-qm', 'cero')
    q, f, s = publicar('1.0.0', ALO_TODO='1'); ok(len(s) == 6 and f['servidor']['nativo'] == '1.0.0', f'la primera sube todo: {len(s)} archivos')
    q, f, s = publicar('1.0.0.1'); ok(q == [] and s == ['descargas/app.zip'], f'un parche de pantalla sube solo la pantalla: {s}')
    ok(f and f['version'] == f['app']['version'] == '1.0.0.1' and f['servidor']['version'] == '1.0.0' and f['windows']['sha256'] == hashlib.sha256(b'instalador 1.0.0').hexdigest(), 'la ficha dice la verdad: pantalla nueva, programas de antes')
    pon('dist/AloServidor.exe', 'armado de nuevo sin cambiar nada'); pon('descargas/Alo-Instalador.exe', 'armado de nuevo sin cambiar nada'); q, f, s = publicar('1.0.0.2'); ok(s == ['descargas/app.zip'] and lee('descargas/Alo-Instalador.exe') == 'instalador 1.0.0', 'si alguien los armó de nuevo sin cambiar nada, queda lo publicado')
    pon('servidor/main.go', 'package main\n// algo nuevo\nvar VERSION = "0"\n'); q, f, s = publicar('1.0.0.3'); ok(sorted(q) == ['instalador', 'servidor'] and s == ['descargas/Alo-Instalador.exe', 'descargas/app.zip', 'descargas/servidor/AloServidor-android-arm64', 'descargas/servidor/AloServidor-windows-amd64.exe'], f'cambia el servidor: va él, y el instalador que lo lleva adentro: {q}')
    ok(f and f['servidor']['nativo'] == f['servidor']['version'] == '1.0.0.3' and f['escritorio']['version'] == '1.0.0', 'y la ventana de Windows no se reinicia')
    pon('android/src/a/A.java', 'class A{int b;}'); q, f, s = publicar('1.0.0.4'); ok(q == ['android'] and s == ['descargas/Alo.apk', 'descargas/app.zip'] and f['android']['nativo'] == '1.0.0.4' and f['servidor']['nativo'] == '1.0.0.3', f'cambia la app del celu: va solo ella: {q}')
    pon('comun/c.go', 'package c\n// x\n'); q, f, s = publicar('1.0.0.5'); ok(sorted(q) == ['escritorio', 'instalador', 'servidor'], f'cambia lo que comparten: van los dos: {q}')
    q, f, s = publicar('1.0.1', ALO_TODO='1'); ok(len(s) == 6 and f['servidor']['version'] == '1.0.1' and f['servidor']['nativo'] == '1.0.0.5' and f['android']['nativo'] == '1.0.0.4', 'una versión de tres números sube todo fresco, sin reiniciar a nadie')
finally: shutil.rmtree(T, ignore_errors=True)
print('\nFALLAS: %d' % fallas if fallas else '\nTODO BIEN'); sys.exit(1 if fallas else 0)
