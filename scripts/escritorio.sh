#!/usr/bin/env bash
# ALÓ! · scripts/escritorio.sh VERSION — compila dist/Alo.exe (la app para Windows) y le pone ícono, nombre y versión.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; cd "$RAIZ"
VERSION="${1:?falta la versión}"
export GOTOOLCHAIN="${GOTOOLCHAIN_ALO:-go1.26.12}" # 0.8: el 1.24 ya no recibe parches de seguridad (rutina.sh avisa si sale uno nuevo)
command -v go-winres >/dev/null || go install github.com/tc-hib/go-winres@v0.3.3
PATH="$PATH:$(go env GOPATH)/bin"
bash scripts/empaquetar.sh app escritorio/web
echo "Aquí va la app web al empaquetar (scripts/empaquetar.sh). No se edita a mano." > escritorio/web/LEEME.txt
V4="$(echo "$VERSION" | awk -F. '{print $1+0"."$2+0"."$3+0"."$4+0}')"
for d in escritorio servidor; do
  sed -i "s/\"[0-9]*\.[0-9]*\.[0-9]*\.[0-9]*\"/\"$V4\"/g; s/\"FileVersion\": \"[^\"]*\"/\"FileVersion\": \"$VERSION\"/; s/\"ProductVersion\": \"[^\"]*\"/\"ProductVersion\": \"$VERSION\"/" $d/winres/winres.json
  (cd $d && go-winres make --in winres/winres.json --out rsrc --arch amd64)
done
(cd escritorio && GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-H windowsgui -s -w -X main.VERSION=$VERSION" -o ../dist/Alo.exe .)
(cd servidor && GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-H windowsgui -s -w -X main.VERSION=$VERSION" -o ../dist/AloServidor.exe .) # sin consola (0.7.4)
echo "listo: dist/Alo.exe y dist/AloServidor.exe ($VERSION)"
