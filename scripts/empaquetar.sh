#!/usr/bin/env bash
# ALÓ! · scripts/empaquetar.sh — arma todo lo instalable desde Linux (lo usa Claude en la nube; también sirve en WSL).
#   bash scripts/empaquetar.sh servidor     → servidor/AloServidor (Linux, para probar) y dist/AloServidor.exe
#   bash scripts/empaquetar.sh escritorio   → dist/Alo.exe (la app para Windows, con WebView2)
#   bash scripts/empaquetar.sh instalador   → descargas/Alo-Instalador.exe (NSIS: app + servidor + avisos)
#   bash scripts/empaquetar.sh apk          → descargas/Alo.apk (Android, firmada)
#   bash scripts/empaquetar.sh puentes      → descargas/puentes/*.zip (WhatsApp, Instagram, Messenger, Telegram para Windows)
#   bash scripts/empaquetar.sh appzip       → descargas/app.zip (la app web, para que todo se actualice solo)
#   bash scripts/empaquetar.sh ficha        → descargas/version.json (versión y huella sha256 de cada pieza)
#   bash scripts/empaquetar.sh todo         → todo lo anterior
# Requisitos: Go, NSIS (makensis), Java 17+, Python 3 con Pillow; el SDK de Android se baja solo la primera vez.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RAIZ"
VERSION="$(sed -n 's/^const VERSION = "\(.*\)";/\1/p' js/util.js)"
# la cáscara (.exe y APK) más vieja que puede usar la app web de esta versión (si cambia la cáscara, se sube)
NATIVO_MINIMO="0.6.0"
export GOTOOLCHAIN="${GOTOOLCHAIN_ALO:-go1.26.12}" # 0.8: el 1.24 ya no recibe parches de seguridad (rutina.sh avisa si sale uno nuevo)
mkdir -p dist descargas

# la app web (lo mismo que publica GitHub Pages), copiada a una carpeta
copiar_app() {
  local dest="$1"
  rm -rf "$dest"; mkdir -p "$dest"
  cp index.html aviso.html alo-config.js manifest.webmanifest sw.js "$dest/"
  cp -r css js img fonts fuentes voz "$dest/"
}

servidor() {
  copiar_app servidor/web
  echo "Aquí va la app web al empaquetar (scripts/empaquetar.sh). No se edita a mano." > servidor/web/LEEME.txt
  (cd servidor && go build -trimpath -ldflags "-s -w -X main.VERSION=$VERSION" -o AloServidor .)
  (cd servidor && GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H=windowsgui -X main.VERSION=$VERSION" -o ../dist/AloServidor.exe .)
  # 0.9: el mismo servidor para correr ADENTRO del celu (Motor.java). ALO_SIN_CELU=1 lo salta
  if [ -z "${ALO_SIN_CELU:-}" ]; then
    . scripts/ndk.sh
    for a in arm64 ${ALO_CELU_PRUEBA:+x86_64}; do
      (cd servidor && para_android $a go build -trimpath -ldflags "-checklinkname=0 -s -w -X main.VERSION=$VERSION" -o "../dist/AloServidor-android-${a/x86_64/amd64}" .)
    done
  fi
  echo "servidor $VERSION listo: servidor/AloServidor (Linux), dist/AloServidor.exe y dist/AloServidor-android-arm64"
}

# la app web comprimida: el servidor, el .exe y la APK la bajan para ponerse al día sin reinstalar
appzip() {
  local tmp; tmp="$(mktemp -d)"
  copiar_app "$tmp/app"
  rm -f descargas/app.zip
  (cd "$tmp/app" && zip -q -9 -r "$RAIZ/descargas/app.zip" .)
  rm -rf "$tmp"
  ls -la descargas/app.zip
}

# descargas/version.json (la "ficha"): qué versión hay de cada pieza, dónde está y su huella (sha256).
# Los servidores, el .exe y la APK la leen cada tanto y se actualizan solos con lo que calce.
ficha() {
  # 0.9.14.2: lo que no cambió se queda como está publicado (con ALO_TODO=1 va todo)
  local cambio; cambio=" $(python3 scripts/nativo.py) "
  # el .exe del servidor (con su ícono) va a descargas/servidor: de ahí se actualizan solos los ya instalados
  if [[ $cambio == *" servidor "* ]] && [ -f dist/AloServidor.exe ]; then mkdir -p descargas/servidor && cp dist/AloServidor.exe descargas/servidor/AloServidor-windows-amd64.exe; fi
  if [[ $cambio == *" servidor "* ]] && [ -f dist/AloServidor-android-arm64 ]; then cp dist/AloServidor-android-arm64 descargas/servidor/; fi
  # Aló!.exe solo: los .exe instalados (0.7.1 o más nuevos) se cambian solos por este, sin instalador
  if [[ $cambio == *" escritorio "* ]] && [ -f dist/Alo.exe ]; then mkdir -p descargas/escritorio && cp dist/Alo.exe descargas/escritorio/Alo-windows-amd64.exe; fi
  python3 - "$VERSION" "$NATIVO_MINIMO" $cambio <<'PY'
import hashlib, json, os, subprocess, sys, datetime
v, minimo, cambio = sys.argv[1], sys.argv[2], sys.argv[3:]
sys.path.insert(0, "scripts")
import nativo as N
def f(n):
    p = os.path.join("descargas", n)
    return {"archivo": n, "bytes": os.path.getsize(p), "sha256": hashlib.sha256(open(p, "rb").read()).hexdigest()}
# ¿en qué versión cambió de verdad cada programa? Si solo cambió la app web, ni el servidor se reinicia, ni la ventana se
# reabre, ni Android pregunta por una APK nueva. Se sabe por la huella de su código (descargas/nativo.json)
nativo = N.publicado()
for que, h in N.huellas().items():
    if nativo.get(que, {}).get("huella") != h: nativo[que] = {"version": v, "huella": h}
json.dump(nativo, open("descargas/nativo.json", "w"), indent=2)
ficha = {"version": v, "fecha": datetime.date.today().isoformat(), "windows": f("Alo-Instalador.exe"), "android": dict(version=v, nativo=nativo["android"]["version"], **f("Alo.apk")),
         "app": dict(version=v, nativo_minimo=minimo, **f("app.zip"))}
if os.path.exists("descargas/servidor/AloServidor-windows-amd64.exe"):
    ficha["servidor"] = {"version": v, "nativo": nativo["servidor"]["version"], "archivos": {"windows-amd64": f("servidor/AloServidor-windows-amd64.exe")}}
    for p in ("android-arm64",):
        if os.path.exists("descargas/servidor/AloServidor-" + p):
            ficha["servidor"]["archivos"][p] = f("servidor/AloServidor-" + p)
if os.path.exists("descargas/escritorio/Alo-windows-amd64.exe"):
    ficha["escritorio"] = {"version": v, "nativo": nativo["escritorio"]["version"], "archivos": {"windows-amd64": f("escritorio/Alo-windows-amd64.exe")}}
puentes = {}
for prog in ("mautrix-whatsapp", "mautrix-instagram", "mautrix-meta", "mautrix-telegram", "alo-llamadas"):
    z = f"puentes/{prog}-windows-amd64.zip"
    if os.path.exists("descargas/" + z):
        puentes[prog] = {"version": open(f"descargas/puentes/{prog}.version").read().strip(), "archivos": {"windows-amd64": f(z)}}
        if os.path.exists(f"descargas/puentes/{prog}-android-arm64.zip"):
            puentes[prog]["archivos"]["android-arm64"] = f(f"puentes/{prog}-android-arm64.zip")
if puentes:
    ficha["puentes"] = puentes
# lo que no cambió: el mismo archivo y la misma línea de la ficha que ya están publicados. Si alguien lo armó de nuevo aquí, se deja el publicado
r = subprocess.run(["git", "show", "HEAD:descargas/version.json"], capture_output=True, text=True); antes = json.loads(r.stdout) if r.returncode == 0 else {}
for clave, que in (("windows", "instalador"), ("android", "android"), ("servidor", "servidor"), ("escritorio", "escritorio")):
    if que in cambio or clave not in antes: continue
    for a in (antes[clave].get("archivos") or {"": antes[clave]}).values():
        if f(a["archivo"])["sha256"] != a["sha256"]: subprocess.run(["git", "checkout", "-q", "HEAD", "--", "descargas/" + a["archivo"]], check=True)
        if f(a["archivo"])["sha256"] != a["sha256"]: sys.exit("no calza lo publicado: " + a["archivo"])
    ficha[clave] = antes[clave]
json.dump(ficha, open("descargas/version.json", "w"), indent=2)
print("descargas/version.json listo. Se sube de nuevo:", ", ".join(["app"] + cambio))
PY
}

case "${1:-todo}" in
  app) copiar_app "${2:?falta la carpeta de destino}" ;;
  servidor) servidor ;;
  escritorio) bash scripts/escritorio.sh "$VERSION" ;;
  instalador) bash scripts/instalador.sh "$VERSION" ;;
  apk) bash scripts/apk.sh "$VERSION" ;;
  puentes) bash scripts/puentes.sh ;;
  appzip) appzip ;;
  ficha) ficha ;;
  todo)
    servidor
    bash scripts/escritorio.sh "$VERSION"
    bash scripts/instalador.sh "$VERSION"
    bash scripts/apk.sh "$VERSION"
    bash scripts/puentes.sh
    appzip
    ficha
    ;;
  *) echo "uso: bash scripts/empaquetar.sh [servidor|escritorio|instalador|apk|puentes|appzip|ficha|todo]"; exit 1 ;;
esac
