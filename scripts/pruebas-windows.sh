#!/usr/bin/env bash
# ALÓ! · scripts/pruebas-windows.sh — las pruebas del servidor con el programa de Windows de verdad (Wine). Uso: bash scripts/pruebas-windows.sh [expresión]
# Windows no deja renombrar ni borrar archivos abiertos, y guarda la llave del cofre a su manera (DPAPI): en Linux eso no se ve.
# Sin Wine no falla: avisa y sale. (apt-get install -y --no-install-recommends wine64)
cd "$(dirname "$0")/../servidor" || exit 2
QUE="${1:-Cofre|Disco|Vez|Reinicio|Encender|Copia|Repara}"; W="${ALO_WINE:-$HOME/.cache/alo-wine}"; WINE=/usr/lib/wine/wine64
[ -x "$WINE" ] || { echo "– sin Wine: no se probó en Windows"; exit 0; }
mkdir -p "$W/casa"; GOOS=windows GOTOOLCHAIN="${GOTOOLCHAIN:-go1.26.12}" go test -c -o "$W/pruebas.exe" . || exit 1
cd "$W" && env -i PATH=/usr/lib/wine:/usr/bin:/bin HOME="$W/casa" WINEDEBUG=-all WINEPREFIX="$W/casa/pre" timeout 300 "$WINE" pruebas.exe -test.v -test.run "$QUE" > sal.txt 2> err.txt; r=$?
grep -vE '^20[0-9]{2}/' sal.txt | grep -E '^(--- FAIL|panic)|_test\.go:[0-9]+:|TempDir' | grep -v 'para la próxima' | head -30
echo "$([ $r = 0 ] && echo ✔ || echo ✘) Windows: $(grep -c '^--- PASS' sal.txt) bien, $(grep -c '^--- FAIL' sal.txt) mal"; exit $r
