#!/usr/bin/env bash
# ALÓ! · scripts/rutina.sh — lo que se revisa SIEMPRE al empezar una sesión (pedido de Vicente, 21 dic 2026: «siempre que te
# prenda, ya haces ciertas rutinas de revisada, seguridad, etcétera, porque te pido eso constantemente»).
# Se demora menos de un minuto y no cambia nada. Sale con 1 si hay algo que arreglar.
cd "$(dirname "$0")/.." || exit 2
MAL=0; ok() { echo "  ✔ $*"; }; ojo() { echo "  ⚠ $*"; }; mal() { echo "  ✘ $*"; MAL=1; }
T="$(mktemp -d)"

echo "── LOS LEMAS (CLAUDE.md ▸ Lemas) ──"
sed -n '/^## Lemas/,/^## /p' CLAUDE.md | grep '^[0-9]' | sed 's/^/  /'

echo "── ¿QUIÉN ANDA? ──"
git fetch -q origin 2>/dev/null || ojo "sin internet o sin permiso para GitHub: no se vio si hay avances nuevos"
sed -n '/^## En curso/,/^## /p' TRABAJO.md | grep '^|' | tail -n +3 | sed 's/^/  /'
for r in $(git for-each-ref --format='%(refname:short)' refs/remotes/origin | grep -v 'origin$\|HEAD\|origin/main$'); do
  n=$(git rev-list --count origin/main.."$r" 2>/dev/null); [ "${n:-0}" -gt 0 ] && ojo "$r tiene $n commits que no están en main ($(git log -1 --format='%an, %ar' "$r"))"
done
[ -z "$(git status --porcelain)" ] && ok "nada a medio guardar" || ojo "hay $(git status --porcelain | wc -l) archivos sin guardar"

echo "── SEGURIDAD ──"
# llaves y contraseñas que no deben estar en el repo (la llave de prueba de la APK es pública a propósito: SEGURIDAD.md)
git grep -InE '(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk-ant-[A-Za-z0-9-]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY|xox[bp]-[0-9A-Za-z-]{20,})' -- ':!descargas' > "$T/llaves" 2>/dev/null
[ -s "$T/llaves" ] && { mal "parece haber llaves guardadas en:"; cut -d: -f1,2 "$T/llaves" | sed 's/^/      /'; } || ok "sin llaves ni contraseñas en el código"
git ls-files | grep -E '\.(jks|keystore|pem|p12|env)$|config\.json$|registro\.jsonl$' | grep -v '^android/alo-pruebas.jks$' > "$T/arch"
[ -s "$T/arch" ] && { mal "archivos que no deberían estar en GitHub:"; sed 's/^/      /' "$T/arch"; } || ok "sin archivos de datos ni de llaves"
grep -rn 'allow-scripts' js/*.js index.html | grep -v 'sin' > "$T/scr"; [ -s "$T/scr" ] && mal "un iframe con allow-scripts: $(head -1 "$T/scr")" || ok "los correos se muestran sin poder ejecutar nada"
grep -q 'X-Alo-Admin' <(sed -n '/func conCors/,/^}/p' servidor/api.go) && mal "CORS deja pasar la clave de administración" || ok "la clave de administración no cruza desde una página web"
[ "$(git ls-files android/alo-pruebas.jks)" ] && ojo "la APK sigue firmada con la llave de prueba (pública): cambiarla antes de repartirla (SEGURIDAD.md)"
if command -v govulncheck >/dev/null || [ -x "$HOME/go/bin/govulncheck" ]; then
  G="$(command -v govulncheck || echo "$HOME/go/bin/govulncheck")"
  for m in servidor escritorio llamadas; do ( cd $m; [ $m = escritorio ] && export GOOS=windows; GOTOOLCHAIN=go1.26.12 timeout 50 "$G" . > "$T/v-$m" 2>&1; echo $? > "$T/c-$m" ) & done; wait
  for m in servidor escritorio llamadas; do n=$(grep -c '^Vulnerability' "$T/v-$m"); [ "$n" = 0 ] && ok "$m: sin fallas conocidas que lo toquen ($(tail -1 "$T/v-$m" | cut -c1-70))" || { ojo "$m: $n fallas conocidas (go run govulncheck en $m/)"; grep '^Vulnerability\|Fixed in' "$T/v-$m" | sed 's/^/      /' | head -12; }; done
  # los puentes ya armados (dist/ existe solo en la máquina que los armó)
  for x in dist/puentes/*.exe; do [ -f "$x" ] && ( timeout 50 "$G" -mode=binary "$x" 2>/dev/null | grep -c '^Vulnerability' > "$T/p-$(basename "$x")" ) & done; wait
  for x in "$T"/p-*; do [ -f "$x" ] || continue; n=$(cat "$x"); [ "$n" = 0 ] && ok "$(basename "$x" .exe | cut -c3-): sin fallas conocidas" || ojo "$(basename "$x" .exe | cut -c3-): $n fallas conocidas (súbelas en scripts/puentes.sh ▸ AL_DIA)"; done
else ojo "sin govulncheck: go install golang.org/x/vuln/cmd/govulncheck@latest (revisa fallas conocidas en lo que usamos)"; fi

echo "── SALUD ──"
for f in js/*.js sw.js test/*.js; do node --check "$f" 2>/dev/null || mal "no se entiende $f"; done; ok "JavaScript revisado"
F=$(gofmt -l servidor escritorio comun 2>/dev/null); [ -z "$F" ] && ok "Go ordenado" || ojo "falta gofmt: $F"
V=$(sed -n 's/^const VERSION = "\(.*\)";.*/\1/p' js/util.js); M=$(grep -o '?v=[0-9.]*' index.html sw.js | grep -v "?v=$V\$" | sort -u | tr '\n' ' ')
[ -z "$M" ] && ok "versión $V en todos lados" || mal "versión $V, pero hay otras: $M"
if curl -sf -m 15 "https://nekrooslkkk.github.io/alo/descargas/version.json?t=$RANDOM" -o "$T/vivo.json"; then
  python3 - "$T/vivo.json" "$V" <<'PY'
import json, sys, hashlib, os
v = json.load(open(sys.argv[1])); aqui = json.load(open("descargas/version.json")) if os.path.exists("descargas/version.json") else {}
print("  ✔ publicado: %s (aquí: %s)" % (v["version"], sys.argv[2]) if v["version"] == sys.argv[2] else "  ⚠ publicado: %s, aquí: %s" % (v["version"], sys.argv[2]))
mal = []
def ver(f):
    p = os.path.join("descargas", f.get("archivo", ""))
    if f.get("archivo") and os.path.exists(p) and hashlib.sha256(open(p, "rb").read()).hexdigest() != f.get("sha256"): mal.append(f["archivo"])
def rec(x):
    if isinstance(x, dict):
        if "sha256" in x: ver(x)
        for y in x.values(): rec(y)
rec(aqui)
print("  ✘ huellas que no calzan: " + ", ".join(mal) if mal else "  ✔ las huellas de las descargas calzan")
PY
else ojo "no se pudo mirar el sitio publicado"; fi

echo "── EL MAPA, ¿SIGUE AL DÍA? ──"
python3 -I - <<'PY'
# lo que se vence solo: los pasajes (mapa/precios.json ▸ vale_hasta) y el horario oficial de las micros (0.9.14.2)
import datetime, glob, gzip, json, re, urllib.request
hoy = datetime.date.today().isoformat(); p = json.load(open("mapa/precios.json", encoding="utf-8")); v = p.get("vale_hasta", "")
print(f"  ⚠ los pasajes valían hasta el {v}: mira si cambiaron ({p['fuente']}) y actualiza mapa/precios.json" if v and hoy > v else f"  ✔ pasajes al día (hasta el {v or 'próximo anuncio'})")
feed = json.load(gzip.open(sorted(glob.glob("mapa/red-*.json.gz"))[-1]))["feed"]; mio = (re.findall(r"20\d{6}", feed) or ["0"])[-1]
try:
    q = urllib.request.Request("https://www.dtpm.cl/index.php/gtfs-vigente", headers={"User-Agent": "Mozilla/5.0"}); h = urllib.request.urlopen(q, timeout=20).read().decode("utf-8", "replace")
    n = max(re.findall(r"GTFS_(20\d{6})\.zip", h) or ["0"]); print(f"  ⚠ hay un horario de micros más nuevo (GTFS_{n}.zip; el mapa usa {feed}): scripts/mapa/red.py dice cómo" if n > mio else f"  ✔ horario de micros al día ({feed})")
except OSError as e: print("  ⚠ no se pudo mirar si hay un horario de micros más nuevo:", e)
PY

echo "── LO QUE SIGUE (TRABAJO.md ▸ Próximo) ──"
sed -n '/^## Próximo/,/^## Bitácora/p' TRABAJO.md | grep -E '^[0-9]+[a-z]*\.' | cut -c1-110 | sed 's/^/  /'
rm -r "$T"
bash scripts/nombres.sh 2>&1 | grep -E "✔|✘|⚠|error" | sed "s/^/  /"; [ "${PIPESTATUS[0]}" = 0 ] || MAL=1
[ $MAL = 0 ] && echo "TODO BIEN" || echo "HAY ALGO QUE ARREGLAR (✘)"
exit $MAL
