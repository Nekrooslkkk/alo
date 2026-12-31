#!/usr/bin/env bash
# ALÓ! · scripts/puentes.sh — arma los puentes de mautrix para Windows (64 bits) y para el celu (0.9: Android de 64 bits) y los deja comprimidos en
# descargas/puentes/ (el Servidor de Aló! los baja de ahí la primera vez que alguien conecta esa app).
#   mautrix-whatsapp (WhatsApp), mautrix-instagram (Instagram), mautrix-meta (Messenger), mautrix-telegram (Telegram)
# Requisitos: Go 1.26 (se baja solo) y el compilador cruzado MinGW (apt install gcc-mingw-w64-x86-64).
# Si la versión ya está armada, no se vuelve a armar (PUENTES_FORZAR=1 lo fuerza).
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; cd "$RAIZ"
# 0.7.3: las versiones de cada puente (WhatsApp e Instagram/Messenger, las de desarrollo del 11 dic 2026: Instagram ya
# muestra el número que hay que tocar en el celu) + los parches de Aló! (scripts/parchar_puentes.py).
# 0.9.5: la 26.12 de los tres (Instagram/Messenger, la de desarrollo del 23 dic: guarda la sesión cuando Instagram la renueva).
# VERSION_PUENTES es la que ve el servidor para saber si hay que actualizar (súbela cuando cambie algo de aquí).
VERSION_PUENTES="${VERSION_PUENTES:-26.12.10}"
# 0.8: si solo cambia uno, se sube solo el suyo (así a la gente no se le reinician los otros)
VERSION_WHATSAPP="${VERSION_WHATSAPP:-26.12.10}"
# 0.8.1: las llamadas de WhatsApp van dentro del puente (motor meowcaller, MIT)
V_MEOWCALLER="v0.0.0-20261208073839-59cb69003f2b"
PION="github.com/pion/datachannel@v1.6.2 github.com/pion/dtls/v3@v3.1.16 github.com/pion/sctp@v1.11.1 github.com/pion/opus@v0.1.0 github.com/pion/logging@v0.2.4 github.com/hajimehoshi/go-mp3@v0.3.4"
V_WHATSAPP="v0.2612.0"
V_META="v0.2612.1-0.20261223023547-fcd011b4fe66"
V_TELEGRAM="v0.2612.0"
AL_DIA="golang.org/x/net@v0.65.0 github.com/andybalholm/brotli@v1.2.7 github.com/klauspost/compress@v1.21.0"
export GOTOOLCHAIN="${GOTOOLCHAIN_PUENTES:-go1.26.12}" GOFLAGS=-mod=mod CGO_ENABLED=1 GOOS=windows GOARCH=amd64 GOEXPERIMENT=jsonv2
export CC=x86_64-w64-mingw32-gcc CXX=x86_64-w64-mingw32-g++
SAL="$RAIZ/descargas/puentes"; TMP="$RAIZ/dist/puentes"
mkdir -p "$SAL" "$TMP/src"
. "$RAIZ/scripts/ndk.sh"
command -v "$CC" >/dev/null || { echo "Falta MinGW: apt-get install -y gcc-mingw-w64-x86-64"; exit 1; }
dir_de() { GOOS= GOARCH= go mod download -json "$1" | python3 -c 'import json,sys;print(json.load(sys.stdin)["Dir"])'; }
armar() { # módulo versión paquete programa [versión de Aló!]
  local VERSION_PUENTES="${5:-$VERSION_PUENTES}"
  local zip="$SAL/$4-windows-amd64.zip"
  local zipa="$SAL/$4-android-arm64.zip"
  if [ -z "${PUENTES_FORZAR:-}" ] && [ -f "$zip" ] && [ -f "$zipa" ] && [ "$(cat "$SAL/$4.version" 2>/dev/null)" = "$VERSION_PUENTES" ]; then
    echo "$4 $VERSION_PUENTES ya está armado"; return
  fi
  echo "armando $4 $VERSION_PUENTES para Windows y Android ($1@$2 + parches de Aló!)…"
  local w="$TMP/src/$4" m="$TMP/src/mautrix-go-$4"
  rm -rf "$w" "$m"; cp -r "$(dir_de "go.mau.fi/$1@$2")" "$w"; chmod -R u+w "$w"
  local vm; vm="$(cd "$w" && GOOS= GOARCH= go list -m -f '{{.Version}}' maunium.net/go/mautrix)"
  cp -r "$(dir_de "maunium.net/go/mautrix@$vm")" "$m"; chmod -R u+w "$m"
  python3 "$RAIZ/scripts/parchar_puentes.py" mautrix-go "$m"
  if [ "$1" = mautrix-whatsapp ]; then python3 "$RAIZ/scripts/parchar_puentes.py" whatsapp "$w" "$(dir_de "github.com/purpshell/meowcaller@$V_MEOWCALLER")"; (cd "$w" && go get $PION); fi
  if [ "$1" = mautrix-meta ]; then python3 "$RAIZ/scripts/parchar_puentes.py" instagram "$w"; fi
  if [ "$1" = mautrix-telegram ]; then python3 "$RAIZ/scripts/parchar_puentes.py" telegram "$w"; fi
  # librerías con fallas conocidas ya corregidas (scripts/rutina.sh avisa cuando sale una nueva): solo las que ese puente usa
  local l; for l in $AL_DIA; do if grep -q "${l%@*} " "$w/go.mod"; then (cd "$w" && go get "$l"); fi; done
  # el SQLite con llave: la base del puente guarda tu sesión (0.9.14.1)
  local q="$TMP/src/go-sqlite3-$4" vq; vq="$(cd "$w" && GOOS= GOARCH= go list -m -f '{{.Version}}' github.com/mattn/go-sqlite3)"
  rm -rf "$q"; cp -r "$(dir_de "github.com/mattn/go-sqlite3@$vq")" "$q"; chmod -R u+w "$q"
  python3 -I "$RAIZ/scripts/puentes-alo/sqlite/con_llave.py" "$q" "$TMP/bajado"
  (cd "$w" && go mod edit -replace "maunium.net/go/mautrix=$m" -replace "github.com/mattn/go-sqlite3=$q" && go build -trimpath -tags goolm -ldflags "-s -w -X main.Tag=$2" -o "$TMP/$4.exe" "$3")
  rm -f "$zip"; (cd "$TMP" && zip -q -9 "$zip" "$4.exe")
  # el del celu: la misma fuente, con el compilador de Android
  local a; for a in arm64 ${ALO_CELU_PRUEBA:+x86_64}; do
    mkdir -p "$TMP/$a"; (cd "$w" && para_android $a go build -trimpath -tags goolm -ldflags "-s -w -X main.Tag=$2" -o "$TMP/$a/$4" "$3")
  done
  rm -f "$zipa"; (cd "$TMP/arm64" && zip -q -9 "$zipa" "$4")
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
  if [ -z "${PUENTES_FORZAR:-}" ] && [ -f "$zip" ] && [ -f "$SAL/alo-llamadas-android-arm64.zip" ] && [ "$(cat "$SAL/alo-llamadas.version" 2>/dev/null)" = "$v" ]; then
    echo "alo-llamadas $v ya está armado"; return
  fi
  echo "armando alo-llamadas $v para Windows (Go puro)…"
  (cd "$RAIZ/llamadas" && CGO_ENABLED=0 GOEXPERIMENT= go build -trimpath -ldflags "-s -w -H=windowsgui -X main.VERSION=$v" -o "$TMP/alo-llamadas.exe" .)
  rm -f "$zip"; (cd "$TMP" && zip -q -9 "$zip" alo-llamadas.exe)
  mkdir -p "$TMP/arm64"; (cd "$RAIZ/llamadas" && GOEXPERIMENT= para_android arm64 go build -trimpath -ldflags "-s -w -checklinkname=0 -X main.VERSION=$v" -o "$TMP/arm64/alo-llamadas" .) # checklinkname: lo pide wlynxg/anet (así lee la red en Android)
  rm -f "$SAL/alo-llamadas-android-arm64.zip"; (cd "$TMP/arm64" && zip -q -9 "$SAL/alo-llamadas-android-arm64.zip" alo-llamadas)
  echo "$v" > "$SAL/alo-llamadas.version"
  ls -la "$zip"
}
armar_llamadas
