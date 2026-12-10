#!/usr/bin/env bash
# ALÓ! · scripts/instalador.sh VERSION — arma descargas/Alo-Instalador.exe con NSIS (makensis).
# Usa dist/Alo.exe y dist/AloServidor.exe (scripts/escritorio.sh) y las imágenes de instalador/recursos.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; cd "$RAIZ"
VERSION="${1:?falta la versión}"
R=instalador/recursos
[ -f dist/Alo.exe ] && [ -f dist/AloServidor.exe ] || bash scripts/escritorio.sh "$VERSION"
[ -f "$R/costado.png" ] || node scripts/imagenes-instalador.js
# el instalador de WebView2 de Microsoft (se puede redistribuir; si a un PC le falta, el instalador lo usa)
[ -f "$R/MicrosoftEdgeWebview2Setup.exe" ] || curl -sSL -o "$R/MicrosoftEdgeWebview2Setup.exe" "https://go.microsoft.com/fwlink/p/?LinkId=2124703"
# NSIS entiende BMP de 24 bits e íconos .ico
python3 - "$R" <<'PY'
import sys
from PIL import Image
r = sys.argv[1]
for n in ("costado", "cabecera", "aviso-cuidandroga", "aviso-futbolini"):
    Image.open(f"{r}/{n}.png").convert("RGB").save(f"{r}/{n}.bmp")
iconos = [Image.open(f"img/iconos/alo-{t}.png").convert("RGBA") for t in (256, 128, 64, 48, 32, 24, 16)]
iconos[0].save(f"{r}/alo.ico", sizes=[(i.width, i.height) for i in iconos], append_images=iconos[1:])
PY
mkdir -p descargas
(cd instalador && makensis -V2 -INPUTCHARSET UTF8 -DVERSION="$VERSION" alo.nsi)
ls -la descargas/Alo-Instalador.exe
