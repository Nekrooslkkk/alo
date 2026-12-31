#!/usr/bin/env python3
"""ALÓ! · scripts/nativo.py — ¿qué programas cambiaron de verdad desde lo último publicado? (0.9.14.2)

  python3 scripts/nativo.py      → servidor escritorio instalador android: solo los que cambiaron (con ALO_TODO=1, todos)

Se sabe por la huella de su código (descargas/nativo.json); subir el número de versión no cuenta. Sirve para dos cosas:
  - que en los equipos solo se reinicie lo que cambió (la ficha dice «nativo»: en qué versión cambió cada programa);
  - que publicar no vuelva a subir lo mismo: la pantalla (app.zip) pesa 10 MB, y todo junto, 130. El repo guarda cada versión para siempre, y GitHub pide no pasar de 5 GB
    (https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)."""
import glob, hashlib, json, os, re, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CODIGO = {
    "servidor": ["servidor/*.go", "servidor/go.mod", "comun/*.go"],
    "escritorio": ["escritorio/*.go", "escritorio/go.mod", "comun/*.go"],
    "instalador": ["instalador/alo.nsi", "instalador/recursos/*.cmd", "instalador/recursos/*.html", "instalador/recursos/*.txt", "scripts/instalador.sh", "scripts/imagenes-instalador.js"],
    "android": ["android/src/**/*.java", "android/res/**/*", "android/AndroidManifest.xml", "scripts/apk.sh"],
}


def huellas():
    r = {}
    for que, patrones in CODIGO.items():
        h = hashlib.sha256()
        for a in sorted({a for p in patrones for a in glob.glob(p, root_dir=RAIZ, recursive=True) if os.path.isfile(os.path.join(RAIZ, a)) and not a.endswith("_test.go")}):
            t = re.sub(rb'VERSION = "[0-9.]+"', b"VERSION", open(os.path.join(RAIZ, a), "rb").read())
            h.update(a.encode() + b"\0" + t + b"\0")
        r[que] = h.hexdigest()
    return r


def publicado():
    p = os.path.join(RAIZ, "descargas", "nativo.json")
    return json.load(open(p)) if os.path.exists(p) else {}


def cambiaron():
    antes, ahora = publicado(), huellas()
    r = [q for q in CODIGO if antes.get(q, {}).get("huella") != ahora[q]]
    if "instalador" not in r and {"servidor", "escritorio"} & set(r): r.append("instalador")  # los lleva adentro
    return r


if __name__ == "__main__":
    print(" ".join(CODIGO if os.environ.get("ALO_TODO") == "1" else cambiaron()))
