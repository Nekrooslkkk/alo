#!/usr/bin/env bash
# ALÓ! · scripts/puente-prueba.sh — arma el puente de PRUEBA (test/puente-prueba) para test/prueba_puentes.js.
# Usa la misma base que los puentes de verdad (bridgev2 de mautrix), así que necesita Go 1.26 (se baja solo) y gcc.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RAIZ/test/puente-prueba"
export GOTOOLCHAIN="${GOTOOLCHAIN_PUENTES:-go1.26.12}" GOFLAGS=-mod=mod CGO_ENABLED=1
# la misma base parchada que los puentes de verdad (scripts/parchar_puentes.py): así se prueba lo de Aló!
M="$RAIZ/dist/puentes/src/mautrix-go-prueba"; mkdir -p "$(dirname "$M")"; rm -rf "$M"
VM="$(go list -m -f '{{.Version}}' maunium.net/go/mautrix)"
cp -r "$(go mod download -json "maunium.net/go/mautrix@$VM" | python3 -c 'import json,sys;print(json.load(sys.stdin)["Dir"])')" "$M"; chmod -R u+w "$M"
python3 "$RAIZ/scripts/parchar_puentes.py" mautrix-go "$M"
# el SQLite con llave (0.9.14.1), igual que los puentes de verdad
Q="$RAIZ/dist/puentes/src/go-sqlite3-prueba"; rm -rf "$Q"
VQ="$(go list -m -f '{{.Version}}' github.com/mattn/go-sqlite3)"
cp -r "$(go mod download -json "github.com/mattn/go-sqlite3@$VQ" | python3 -c 'import json,sys;print(json.load(sys.stdin)["Dir"])')" "$Q"; chmod -R u+w "$Q"
python3 -I "$RAIZ/scripts/puentes-alo/sqlite/con_llave.py" "$Q" "$RAIZ/dist/puentes/bajado"
if [ -n "${ALO_PROBAR_BASE:-}" ]; then # las pruebas de la base (con llave, sin ella, y la copia para el celu), contra las tablas de mautrix
  (cd "$M" && go mod edit -replace "github.com/mattn/go-sqlite3=$Q" && GOEXPERIMENT=jsonv2 go test -tags goolm -count=1 -run Alo ./bridgev2/matrix) || exit 1
fi
cp go.mod go.mod.orig; cp go.sum go.sum.orig
# las llamadas de WhatsApp de verdad (scripts/puentes-alo/llamadas), aquí en modo de mentira: contestan solas y devuelven tu voz
mkdir -p aloll; cp "$RAIZ/scripts/puentes-alo/llamadas/llamadas.go" aloll/
go get github.com/purpshell/meowcaller@v0.0.0-20261208073839-59cb69003f2b
go mod edit -replace "maunium.net/go/mautrix=$M" -replace "github.com/mattn/go-sqlite3=$Q"
go build -trimpath -tags goolm -ldflags "-s -w" -o bin/puente-prueba . || { mv go.mod.orig go.mod; mv go.sum.orig go.sum; exit 1; }
if [ -n "${ALO_CELU_PRUEBA:-}" ]; then . "$RAIZ/scripts/ndk.sh"; mkdir -p bin/x86_64; para_android x86_64 go build -trimpath -tags goolm -ldflags "-s -w" -o bin/x86_64/puente-prueba . || echo "el del Android simulado no se pudo armar"; fi
mv go.mod.orig go.mod; mv go.sum.orig go.sum
echo "listo: test/puente-prueba/bin/puente-prueba"
