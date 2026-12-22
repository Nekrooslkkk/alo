#!/usr/bin/env bash
# Prueba los avisos con Aló! cerrado (Avisos.java, la parte de la APK) en el PC, contra el Servidor de Aló! de verdad.
# Uso: bash scripts/empaquetar.sh servidor ; bash test/prueba_avisos.sh
set -euo pipefail
export LC_ALL=C.UTF-8
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; T="$(mktemp -d)"; P=8133; Q=8134
JSON="${JSON_JAR:-$RAIZ/dist/json.jar}"; mkdir -p "$RAIZ/dist" # se baja una vez, y si no baja, se dice
unzip -tq "$JSON" >/dev/null 2>&1 || curl -fsSL --retry 4 --retry-delay 2 -o "$JSON" https://repo1.maven.org/maven2/org/json/json/20240303/json-20240303.jar || { echo "no se pudo bajar org.json (hace falta internet)"; exit 2; }
javac -nowarn -encoding UTF-8 -d "$T/clases" -cp "$JSON" "$RAIZ/android/src/cl/nekrodeinas/alo/Avisos.java" "$RAIZ/test/avisos/PruebaAvisos.java" 2>&1 | grep -v '^Picked up' || true
"$RAIZ/servidor/AloServidor" -datos "$T/datos" -puerto $P -sin-actualizar >/dev/null 2>&1 & S=$!
(cd "$T" && exec python3 -m http.server $Q >/dev/null 2>&1) & W=$!
trap 'kill $S $W 2>/dev/null; rm -rf "$T"' EXIT
H="http://127.0.0.1:$P"
for _ in $(seq 50); do curl -s --noproxy '*' "$H/_matrix/client/versions" >/dev/null && break; sleep .1; done
python3 -I - "$H" "$T/datos/config.json" > "$T/args" <<'PY'
import json, sys, urllib.request, time
H, inv = sys.argv[1], json.load(open(sys.argv[2]))["invitacion"]
ab = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def p(m, r, c=None, t=None):
    q = urllib.request.Request(H + r, method=m, data=json.dumps(c or {}).encode() if m != "GET" else None, headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + t} if t else {})})
    try: return json.load(ab.open(q))
    except urllib.error.HTTPError as e: return json.load(e)
def crear(u):
    c = {"username": u, "password": "clave-" + u}; s = p("POST", "/_matrix/client/v3/register", c)["session"]
    return p("POST", "/_matrix/client/v3/register", {**c, "auth": {"type": "m.login.registration_token", "token": inv, "session": s}})
v, c = crear("vicente"), crear("cami")
s = p("POST", "/_matrix/client/v3/createRoom", {"is_direct": True, "invite": ["@vicente:alo"]}, c["access_token"])["room_id"]
p("POST", "/_matrix/client/v3/join/" + s, {}, v["access_token"])
print(v["access_token"], v["device_id"], c["access_token"], s)
PY
java -cp "$T/clases:$JSON" cl.nekrodeinas.alo.PruebaAvisos $P $Q $(cat "$T/args") 2>&1 | grep -v '^Picked up'
