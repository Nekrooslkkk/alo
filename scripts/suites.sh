#!/usr/bin/env bash
# ALÓ! · scripts/suites.sh — las pruebas de navegador, de a tres, cada una con su registro.
# Uso: bash scripts/suites.sh                → todas        bash scripts/suites.sh ui paseo → solo esas
#      CUANDO=2027-01-01T11:30:00-03:00 bash scripts/suites.sh ui mapa → como si fuera ese día (test/reloj.js)
# Deja en $SALIDAS (o en /tmp/alo-pruebas): resumen.txt, <nombre>.log y las capturas de cada una. Sale con 1 si algo falló.
cd "$(dirname "$0")/.." || exit 2
export SALIDAS="${SALIDAS:-/tmp/alo-pruebas}" NODE_PATH="${NODE_PATH:-$(npm root -g)}"; mkdir -p "$SALIDAS"; : > "$SALIDAS/resumen.txt"
curl -s -o /dev/null http://localhost:8731/ || { (nohup python3 test/estatico.py 8731 > /dev/null 2>&1 &); sleep 1; }
[ -x servidor/AloServidor ] || ALO_SIN_CELU=1 bash scripts/empaquetar.sh servidor > /dev/null || exit 2
una() { local n=$1 i r; mkdir -p "$SALIDAS/$n"; i=$(date +%s); SALIDA="$SALIDAS/$n" timeout 420 node ${CUANDO:+-r ./test/reloj.js} "test/prueba_$n.js" > "$SALIDAS/$n.log" 2>&1; r=$?
  echo "$([ $r = 0 ] && echo ✔ || echo ✘) $n: $(grep -cE '^ *(OK|✓)' "$SALIDAS/$n.log") bien, $(grep -cE '^ *(FALLA |✗)' "$SALIDAS/$n.log") mal, $(( $(date +%s) - i )) s" | tee -a "$SALIDAS/resumen.txt"; }
export -f una
[ $# = 0 ] && set -- servidor puentes ui paseo ventanas ocho reproductor estudio mapa rutas viaje vivo entrada compartido 095 carga tunel igual actualizar publicar instagram nueve motor aviso_pc musica disquera videos unir primero doctor diez emojis arriba memoria rastro pasa mudanza juicio copias observatorio cofre senal feriados
# las que miden velocidad van solas al final: acompañadas, miden a las demás
SOLAS=" carga "; JUNTAS=(); AL_FINAL=(); for n in "$@"; do [[ $SOLAS == *" $n "* ]] && AL_FINAL+=("$n") || JUNTAS+=("$n"); done
[ ${#JUNTAS[@]} = 0 ] || printf '%s\n' "${JUNTAS[@]}" | xargs -P3 -I{} bash -c 'una {}'
for n in "${AL_FINAL[@]}"; do una "$n"; done
! grep -q ✘ "$SALIDAS/resumen.txt"
