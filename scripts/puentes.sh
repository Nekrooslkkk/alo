#!/usr/bin/env bash
# ALÓ! · scripts/puentes.sh — arma los puentes de mautrix para Windows (64 bits) y los deja comprimidos en
# descargas/puentes/ (el Servidor de Aló! los baja de ahí la primera vez que alguien conecta esa app).
#   mautrix-whatsapp (WhatsApp), mautrix-instagram (Instagram), mautrix-meta (Messenger), mautrix-telegram (Telegram)
# Requisitos: Go 1.26 (se baja solo) y el compilador cruzado MinGW (apt install gcc-mingw-w64-x86-64).
# Si la versión ya está armada, no se vuelve a armar (PUENTES_FORZAR=1 lo fuerza).
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; cd "$RAIZ"
# 0.7.3: las versiones de cada puente (WhatsApp e Instagram/Messenger, las de desarrollo del 11 dic 2026: Instagram ya
# muestra el número que hay que tocar en el celu) + los parches de Aló! (scripts/parchar_puentes.py).
# VERSION_PUENTES es la que ve el servidor para saber si hay que actualizar (súbela cuando cambie algo de aquí).
VERSION_PUENTES="${VERSION_PUENTES:-26.11.3}"
# 0.8: si solo cambia uno, se sube solo el suyo (así a la gente no se le reinician los otros)
VERSION_WHATSAPP="${VERSION_WHATSAPP:-26.12.1}"
V_WHATSAPP="v0.2611.1-0.20261211115026-48fd7c58901d"
V_META="v0.2611.1-0.20261211142633-da2e1c8ec0a3"
V_TELEGRAM="v0.2611.0"
export GOTOOLCHAIN="${GOTOOLCHAIN_PUENTES:-go1.26.12}" GOFLAGS=-mod=mod CGO_ENABLED=1 GOOS=windows GOARCH=amd64 GOEXPERIMENT=jsonv2
export CC=x86_64-w64-mingw32-gcc CXX=x86_64-w64-mingw32-g++
SAL="$RAIZ/descargas/puentes"; TMP="$RAIZ/dist/puentes"
mkdir -p "$SAL" "$TMP/src"
command -v "$CC" >/dev/null || { echo "Falta MinGW: apt-get install -y gcc-mingw-w64-x86-64"; exit 1; }
dir_de() { GOOS= GOARCH= go mod download -json "$1" | python3 -c 'import json,sys;print(json.load(sys.stdin)["Dir"])'; }
armar() { # módulo versión paquete programa [versión de Aló!]
  local VERSION_PUENTES="${5:-$VERSION_PUENTES}"
  local zip="$SAL/$4-windows-amd64.zip"
  if [ -z "${PUENTES_FORZAR:-}" ] && [ -f "$zip" ] && [ "$(cat "$SAL/$4.version" 2>/dev/null)" = "$VERSION_PUENTES" ]; then
    echo "$4 $VERSION_PUENTES ya está armado"; return
  fi
  echo "armando $4 $VERSION_PUENTES para Windows ($1@$2 + parches de Aló!)…"
  local w="$TMP/src/$4" m="$TMP/src/mautrix-go-$4"
  rm -rf "$w" "$m"; cp -r "$(dir_de "go.mau.fi/$1@$2")" "$w"; chmod -R u+w "$w"
  local vm; vm="$(cd "$w" && GOOS= GOARCH= go list -m -f '{{.Version}}' maunium.net/go/mautrix)"
  cp -r "$(dir_de "maunium.net/go/mautrix@$vm")" "$m"; chmod -R u+w "$m"
  python3 "$RAIZ/scripts/parchar_puentes.py" mautrix-go "$m"
  if [ "$1" = mautrix-whatsapp ]; then python3 "$RAIZ/scripts/parchar_puentes.py" whatsapp "$w"; fi
  if [ "$1" = mautrix-meta ]; then python3 "$RAIZ/scripts/parchar_puentes.py" instagram "$w"; fi
  (cd "$w" && go mod edit -replace "maunium.net/go/mautrix=$m" && go build -trimpath -tags goolm -ldflags "-s -w -X main.Tag=$2" -o "$TMP/$4.exe" "$3")
  rm -f "$zip"; (cd "$TMP" && zip -q -9 "$zip" "$4.exe")
  echo "$VERSION_PUENTES" > "$SAL/$4.version"
  ls -la "$zip"
}
armar mautrix-whatsapp "$V_WHATSAPP" ./cmd/mautrix-whatsapp mautrix-whatsapp "$VERSION_WHATSAPP"
armar mautrix-meta "$V_META" ./cmd/mautrix-instagram mautrix-instagram
armar mautrix-meta "$V_META" ./cmd/mautrix-meta mautrix-meta
armar mautrix-telegram "$V_TELEGRAM" ./cmd/mautrix-telegram mautrix-telegram

# 0.7.4 · Aló! llamadas (llamadas/, Go puro con meowcaller): las llamadas de WhatsApp DENTRO de Aló!. El servidor lo
# baja de aquí la primera vez que el dueño activa las llamadas. Su versión es la de llamadas/main.go (VERSION).
armar_llamadas() {
  local v zip="$SAL/alo-llamadas-windows-amd64.zip"
  v="${VERSION_LLAMADAS:-$(sed -n 's/^var VERSION = "\(.*\)"/\1/p' "$RAIZ/llamadas/main.go")}"
  if [ -z "${PUENTES_FORZAR:-}" ] && [ -f "$zip" ] && [ "$(cat "$SAL/alo-llamadas.version" 2>/dev/null)" = "$v" ]; then
    echo "alo-llamadas $v ya está armado"; return
  fi
  echo "armando alo-llamadas $v para Windows (Go puro)…"
  (cd "$RAIZ/llamadas" && CGO_ENABLED=0 GOEXPERIMENT= go build -trimpath -ldflags "-s -w -H=windowsgui -X main.VERSION=$v" -o "$TMP/alo-llamadas.exe" .)
  rm -f "$zip"; (cd "$TMP" && zip -q -9 "$zip" alo-llamadas.exe)
  echo "$v" > "$SAL/alo-llamadas.version"
  ls -la "$zip"
}
armar_llamadas
