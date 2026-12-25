#!/usr/bin/env bash
# Prueba las micros en vivo que pide el celu solo (MicrosRed.java), en el PC. Uso: bash test/prueba_micros_celu.sh      (REAL=1: una pregunta de verdad a red.cl)
set -euo pipefail
export LC_ALL=C.UTF-8
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
JSON="${JSON_JAR:-$RAIZ/dist/json.jar}"; mkdir -p "$RAIZ/dist"
unzip -tq "$JSON" >/dev/null 2>&1 || curl -fsSL --retry 4 --retry-delay 2 -o "$JSON" https://repo1.maven.org/maven2/org/json/json/20240303/json-20240303.jar || { echo "no se pudo bajar org.json (hace falta internet)"; exit 1; }
F="$RAIZ/test/micros/falso"
javac -nowarn -encoding UTF-8 -d "$T" -cp "$JSON" "$RAIZ/android/src/cl/nekrodeinas/alo/MicrosRed.java" "$RAIZ/test/micros/PruebaMicros.java" "$F/android/util/Base64.java" "$F/cl/nekrodeinas/alo/MainActivity.java" 2>&1 | grep -v '^Picked up' || true
java -cp "$T:$JSON" cl.nekrodeinas.alo.PruebaMicros 2>&1 | grep -v '^Picked up'
