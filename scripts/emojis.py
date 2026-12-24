#!/usr/bin/env python3
# ALÓ! · scripts/emojis.py — arma js/emojis-todos.js: TODOS los emojis que existen (la lista oficial de Unicode), con su nombre y sus palabras en español.
# Uso: python3 scripts/emojis.py emoji-test.txt annotations.json annotationsDerived.json
#   emoji-test.txt          https://unicode.org/Public/emoji/latest/emoji-test.txt          (Unicode License)
#   annotations (es)        https://github.com/unicode-org/cldr-json ▸ cldr-annotations-full y cldr-annotations-derived-full   (Unicode License)
# Las letras para los equipos que no los traen (fuentes/emojis-*.woff2) son Noto Color Emoji, de Google (OFL 1.1).
# Se cortan con scripts/emojis_letra.py desde el archivo completo de @fontsource/noto-color-emoji. (Sus pedazos ya cortados NO sirven: traen los dibujos en SVG, y Chrome no los pinta.)
import json, re, sys, unicodedata
G = {"Smileys & Emotion": ("😀", "Caritas y emociones"), "People & Body": ("👋", "Gente y gestos"), "Animals & Nature": ("🐶", "Animales y naturaleza"), "Food & Drink": ("🍕", "Comida y bebida"),
     "Travel & Places": ("🚌", "Viajes y lugares"), "Activities": ("⚽", "Actividades"), "Objects": ("💡", "Objetos"), "Symbols": ("💟", "Símbolos"), "Flags": ("🇨🇱", "Banderas")}
notas = {}
for f, k in ((sys.argv[2], "annotations"), (sys.argv[3], "annotationsDerived")):
    notas.update(json.load(open(f, encoding="utf-8"))[k]["annotations"])
sin = lambda e: e.replace("\ufe0f", "")
limpio = lambda t: "".join(c for c in unicodedata.normalize("NFD", t.lower()) if not unicodedata.combining(c))
tono = re.compile("[\U0001F3FB-\U0001F3FF]")
grupos, base, g, faltan = {}, {}, "", []
for l in open(sys.argv[1], encoding="utf-8"):
    if l.startswith("# group:"): g = l[9:].strip()
    m = re.match(r"([0-9A-F ]+?)\s*; fully-qualified\s*# (\S+) E([\d.]+) (.*)", l)
    if not m or g == "Component": continue
    e = "".join(chr(int(x, 16)) for x in m[1].split()); v = float(m[3])
    if tono.search(e):
        b = base.get(sin(tono.sub("", e))) or base.get(re.sub("\U0001F469\u200d\U0001F91D\u200d\U0001F468", "\U0001F46B", sin(tono.sub("", e))))
        if not b:  # las parejas con dos tonos se escriben distinto a la de un solo dibujo
            t = sin(tono.sub("", e)); b = base.get({"👩‍🤝‍👩": "👭", "👨‍🤝‍👨": "👬", "🫱‍🫲": "🤝", "🧑‍❤‍💋‍🧑": "💏", "🧑‍❤‍🧑": "💑", "🧑‍🐰‍🧑": "👯", "👨‍🐰‍👨": "👯‍♂", "👩‍🐰‍👩": "👯‍♀", "🧑‍🫯‍🧑": "🤼", "👨‍🫯‍👨": "🤼‍♂", "👩‍🫯‍👩": "🤼‍♀"}.get(t, ""))
        if not b: faltan.append((e, m[4])); continue
        b["v"].append(e); continue
    n = notas.get(e) or notas.get(sin(e)) or {}; nombre = (n.get("tts") or [""])[0]; pal = []
    if not nombre: nombre = m[4]; pal = ["nuevo"]
    vis = set(limpio(nombre).split())
    for p in n.get("default") or []:
        for w in limpio(p).split():
            if len(w) > 2 and w not in vis: vis.add(w); pal.append(w)
    b = {"e": e, "n": nombre, "p": pal[:9], "v": [], "k": v}; base[sin(e)] = b; grupos.setdefault(g, []).append(b)
if faltan: print("sin su base:", len(faltan), faltan[:6])
total = sum(1 + len(b["v"]) for l in grupos.values() for b in l); sinEs = [b["e"] + " " + b["n"] for l in grupos.values() for b in l if b["p"] == ["nuevo"]]
print(total, "emojis;", sum(len(l) for l in grupos.values()), "sin contar los tonos; sin nombre en español:", len(sinEs), sinEs[:25])
sale = ["/* ALÓ! · emojis-todos.js — LO ESCRIBE scripts/emojis.py: no se edita a mano. Todos los emojis de Unicode, con nombre y palabras en español (CLDR). Cada línea:", "   emoji ⇥ nombre ⇥ palabras ⇥ tonos de piel ⇥ versión (solo desde la 14: los equipos viejos no los traen) */", '"use strict";', "const EMOJIS_TODOS = ["]
for g, (d, n) in G.items():
    sale.append(f'["{d}", "{n}", `' + "\n".join("\t".join([b["e"], b["n"], " ".join(b["p"]), " ".join(b["v"]), str(b["k"]) if b["k"] >= 14 else ""]).rstrip("\t") for b in grupos[g]) + "`],")
sale.append("];"); t = "\n".join(sale) + "\n"; assert "`" not in "".join(b["n"] for l in grupos.values() for b in l)
open("js/emojis-todos.js", "w", encoding="utf-8").write(t); print(len(t.encode()) // 1024, "KB")
