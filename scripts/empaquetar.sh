#!/usr/bin/env bash
# ALÓ! · scripts/empaquetar.sh — arma todo lo instalable desde Linux (lo usa Claude en la nube; también sirve en WSL).
#   bash scripts/empaquetar.sh servidor     → servidor/AloServidor (Linux, para probar) y dist/AloServidor.exe
#   bash scripts/empaquetar.sh escritorio   → dist/Alo.exe (la app para Windows, con WebView2)
#   bash scripts/empaquetar.sh instalador   → descargas/Alo-Instalador.exe (NSIS: app + servidor + avisos)
#   bash scripts/empaquetar.sh apk          → descargas/Alo.apk (Android, firmada)
#   bash scripts/empaquetar.sh todo         → todo lo anterior
# Requisitos: Go, NSIS (makensis), Java 17+, Python 3 con Pillow; el SDK de Android se baja solo la primera vez.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RAIZ"
VERSION="$(sed -n 's/^const VERSION = "\(.*\)";/\1/p' js/util.js)"
export GOTOOLCHAIN=local
mkdir -p dist descargas

# la app web (lo mismo que publica GitHub Pages), copiada a una carpeta
copiar_app() {
  local dest="$1"
  rm -rf "$dest"; mkdir -p "$dest"
  cp index.html alo-config.js manifest.webmanifest sw.js "$dest/"
  cp -r css js img fonts "$dest/"
}

servidor() {
  copiar_app servidor/web
  echo "Aquí va la app web al empaquetar (scripts/empaquetar.sh). No se edita a mano." > servidor/web/LEEME.txt
  (cd servidor && go build -trimpath -ldflags "-s -w -X main.VERSION=$VERSION" -o AloServidor .)
  (cd servidor && GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -X main.VERSION=$VERSION" -o ../dist/AloServidor.exe .)
  echo "servidor $VERSION listo: servidor/AloServidor (Linux) y dist/AloServidor.exe"
}

# descargas/version.json: qué versión hay para bajar y la huella (sha256) de cada archivo
ficha() {
  python3 - "$VERSION" <<'PY'
import hashlib, json, os, sys, datetime
v = sys.argv[1]
def f(n):
    p = os.path.join("descargas", n)
    return {"archivo": n, "bytes": os.path.getsize(p), "sha256": hashlib.sha256(open(p, "rb").read()).hexdigest()}
json.dump({"version": v, "fecha": datetime.date.today().isoformat(), "windows": f("Alo-Instalador.exe"), "android": f("Alo.apk")},
          open("descargas/version.json", "w"), indent=2)
print("descargas/version.json listo")
PY
}

case "${1:-todo}" in
  app) copiar_app "${2:?falta la carpeta de destino}" ;;
  servidor) servidor ;;
  escritorio) bash scripts/escritorio.sh "$VERSION" ;;
  instalador) bash scripts/instalador.sh "$VERSION" ;;
  apk) bash scripts/apk.sh "$VERSION" ;;
  ficha) ficha ;;
  todo)
    servidor
    bash scripts/escritorio.sh "$VERSION"
    bash scripts/instalador.sh "$VERSION"
    bash scripts/apk.sh "$VERSION"
    ficha
    ;;
  *) echo "uso: bash scripts/empaquetar.sh [servidor|escritorio|instalador|apk|todo]"; exit 1 ;;
esac
