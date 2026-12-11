#!/usr/bin/env bash
# ALÓ! · scripts/puentes.sh — arma los puentes de mautrix para Windows (64 bits) y los deja comprimidos en
# descargas/puentes/ (el Servidor de Aló! los baja de ahí la primera vez que alguien conecta esa app).
#   mautrix-whatsapp (WhatsApp), mautrix-instagram (Instagram), mautrix-meta (Messenger), mautrix-telegram (Telegram)
# Requisitos: Go 1.26 (se baja solo) y el compilador cruzado MinGW (apt install gcc-mingw-w64-x86-64).
# Si la versión ya está armada, no se vuelve a armar (PUENTES_FORZAR=1 lo fuerza).
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; cd "$RAIZ"
MAUTRIX="${MAUTRIX:-v0.2611.0}"                       # la versión de los puentes (mautrix publica una al mes)
VERSION_PUENTES="$(echo "$MAUTRIX" | sed -E 's/^v0\.([0-9]{2})([0-9]{2}).*/\1.\2/')"   # v0.2611.0 → 26.11
export GOTOOLCHAIN="${GOTOOLCHAIN_PUENTES:-go1.26.12}" GOFLAGS=-mod=mod CGO_ENABLED=1 GOOS=windows GOARCH=amd64
export CC=x86_64-w64-mingw32-gcc CXX=x86_64-w64-mingw32-g++
SAL="$RAIZ/descargas/puentes"; TMP="$RAIZ/dist/puentes"
mkdir -p "$SAL" "$TMP"
command -v "$CC" >/dev/null || { echo "Falta MinGW: apt-get install -y gcc-mingw-w64-x86-64"; exit 1; }
armar() { # módulo paquete programa
  local zip="$SAL/$3-windows-amd64.zip"
  if [ -z "${PUENTES_FORZAR:-}" ] && [ -f "$zip" ] && [ "$(cat "$SAL/$3.version" 2>/dev/null)" = "$VERSION_PUENTES" ]; then
    echo "$3 $VERSION_PUENTES ya está armado"; return
  fi
  local dir; dir="$(GOOS= GOARCH= go mod download -json "go.mau.fi/$1@$MAUTRIX" | python3 -c 'import json,sys;print(json.load(sys.stdin)["Dir"])')"
  echo "armando $3 $VERSION_PUENTES para Windows…"
  (cd "$dir" && go build -trimpath -tags goolm -ldflags "-s -w -X main.Tag=$MAUTRIX" -o "$TMP/$3.exe" "$2")
  rm -f "$zip"; (cd "$TMP" && zip -q -9 "$zip" "$3.exe")
  echo "$VERSION_PUENTES" > "$SAL/$3.version"
  ls -la "$zip"
}
armar mautrix-whatsapp ./cmd/mautrix-whatsapp mautrix-whatsapp
armar mautrix-meta ./cmd/mautrix-instagram mautrix-instagram
armar mautrix-meta ./cmd/mautrix-meta mautrix-meta
armar mautrix-telegram ./cmd/mautrix-telegram mautrix-telegram
