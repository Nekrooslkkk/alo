#!/usr/bin/env bash
# ALÓ! · scripts/publicar.sh — arma, revisa, guarda y publica. Uso: bash scripts/publicar.sh 0.9.7 mensaje.txt
# Antes: VERSION subida en todos lados y `bash scripts/suites.sh` en verde. Mientras corre, no toques archivos del repo. No fuerza ni reescribe nada.
# Necesita el SDK y el NDK de Android (ALO_ANDROID_SDK, ALO_ANDROID_NDK; scripts/apk.sh y scripts/ndk.sh dicen de dónde salen).
cd "$(dirname "$0")/.." || exit 2; V="$1"; M="$(realpath "$2")"; RAMA="$(git branch --show-current)"; export PATH="$PATH:$HOME/go/bin" GOTOOLCHAIN=go1.26.12
[ "$(sed -n 's/^const VERSION = "\(.*\)";.*/\1/p' js/util.js)" = "$V" ] && [ -s "$M" ] || { echo "la versión no es $V, o falta el mensaje"; exit 1; }
# 0.9.14.2 · un parche (cuatro números) arma y sube solo lo que cambió; una versión de tres números, todo
case "$V" in *.*.*.*) ;; *) export ALO_TODO=1;; esac; C=" $(python3 scripts/nativo.py) "; P=""; [[ $C == *" servidor "* || $C == *" escritorio "* ]] && P="servidor escritorio"
[[ $C == *" instalador "* ]] && P="servidor escritorio instalador"; [[ $C == *" android "* ]] && P="$P apk"; echo "cambió:${C:- nada}(y la pantalla)"
for x in $P appzip ficha; do bash scripts/empaquetar.sh $x > /tmp/alo-arma.log 2>&1 || { echo "no se armó: $x"; tail -5 /tmp/alo-arma.log; exit 1; }; done
bash test/prueba_micros_celu.sh > /tmp/alo-micros.log 2>&1 || { grep FALLA /tmp/alo-micros.log; echo "las micros del celu fallan: no se publicó"; exit 1; }
bash scripts/rutina.sh > /tmp/alo-rutina.log 2>&1; grep '✘' /tmp/alo-rutina.log && { echo "la rutina encontró algo: no se publicó"; exit 1; }
git add -A && git commit -q -F "$M" && git push -q origin "$RAMA" && git push -q origin HEAD:main || exit 1
for _ in $(seq 1 24); do v=$(curl -s "https://nekrooslkkk.github.io/alo/descargas/version.json?t=$RANDOM" | python3 -I -c "import json,sys;print(json.load(sys.stdin)['version'])" 2>/dev/null); [ "$v" = "$V" ] && break; sleep 8; done; echo "publicado: $v"
python3 -I - <<'P'
import json, hashlib, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
B = 'https://nekrooslkkk.github.io/alo/descargas/'; l = {}
def ver(o):
    if isinstance(o, dict):
        if 'archivo' in o and 'sha256' in o: l[o['archivo']] = o['sha256']
        [ver(v) for v in o.values()]
    elif isinstance(o, list): [ver(v) for v in o]
ver(json.load(open('descargas/version.json')))
def calza(x):  # si se corta internet, se intenta de nuevo: ya está publicado, esto solo revisa
    for i in range(4):
        try: return hashlib.sha256(urllib.request.urlopen(x[0] if x[0].startswith('http') else B + x[0], timeout=60).read()).hexdigest() == x[1]
        except OSError: time.sleep(3 * (i + 1))
    print('no se pudo bajar', x[0]); return False
with ThreadPoolExecutor(4) as e: bien = list(e.map(calza, l.items()))
[print('NO CALZA', a) for a, ok in zip(l, bien) if not ok]
print(sum(bien), 'de', len(l), 'descargas calzan'); raise SystemExit(0 if all(bien) else 1)
P
