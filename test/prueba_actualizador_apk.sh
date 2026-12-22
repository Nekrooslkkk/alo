#!/usr/bin/env bash
# Prueba el Actualizador de la APK en el PC (Java + org.json, sin celular). Uso: bash test/prueba_actualizador_apk.sh
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ALO_ANDROID_SDK:-$HOME/.cache/alo-android-sdk}"
JAR="$(ls "$SDK"/pl/*/android.jar | head -1)"
T="$(mktemp -d)"
JSON="${JSON_JAR:-$RAIZ/dist/json.jar}"; mkdir -p "$RAIZ/dist" # se baja una vez, y si no baja, se dice
unzip -tq "$JSON" >/dev/null 2>&1 || curl -fsSL --retry 4 --retry-delay 2 -o "$JSON" https://repo1.maven.org/maven2/org/json/json/20240303/json-20240303.jar || { echo "no se pudo bajar org.json (hace falta internet)"; exit 2; }
javac -nowarn -d "$T/clases" -cp "$JSON:$JAR" "$RAIZ/android/src/cl/nekrodeinas/alo/Actualizador.java" "$RAIZ/test/actualizador-apk/PruebaActualizador.java"
java -cp "$T/clases:$JSON:$JAR" cl.nekrodeinas.alo.PruebaActualizador "$T/app"
rm -rf "$T"
