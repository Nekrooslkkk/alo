#!/usr/bin/env bash
# Prueba el buscador de la APK (Buscador.java) en el PC, contra el Servidor de Aló! de verdad.
# Uso: bash scripts/empaquetar.sh servidor ; bash test/prueba_buscador.sh
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; T="$(mktemp -d)"; P=8131; Q=8132
javac -nowarn -d "$T/clases" "$RAIZ/android/src/cl/nekrodeinas/alo/Buscador.java" "$RAIZ/test/buscador/PruebaBuscador.java" 2>&1 | grep -v '^Picked up' || true
"$RAIZ/servidor/AloServidor" -datos "$T/datos" -puerto $P -sin-actualizar >/dev/null 2>&1 & S=$!
(cd "$T" && exec python3 -m http.server $Q >/dev/null 2>&1) & W=$!
trap 'kill $S $W 2>/dev/null; rm -rf "$T"' EXIT
for _ in $(seq 50); do curl -s --noproxy '*' "http://127.0.0.1:$P/_matrix/client/versions" >/dev/null && break; sleep .1; done
java -cp "$T/clases" cl.nekrodeinas.alo.PruebaBuscador $P $Q 2>&1 | grep -v '^Picked up'
