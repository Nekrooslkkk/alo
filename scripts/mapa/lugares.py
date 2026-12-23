#!/usr/bin/env python3
"""ALÓ! · scripts/mapa/lugares.py — los lugares del Mapa de Aló!, al día (0.9.9: Vicente encontró un Ekono donde hace años hay un Líder Express).

  pip install osmium duckdb
  python3 scripts/mapa/lugares.py Santiago.osm.pbf carpeta_de_cadenas/ overture.parquet mapa/        →  mapa/lugares-AAMM.json.gz

Ninguna fuente sola sirve: OpenStreetMap guarda lo que alguien anotó una vez (hay miles de 2016), y Overture (Meta, Foursquare) trae los Ekono con un 98 % de
«seguridad». Por eso se cruzan:
  1. la lista de locales que publica la misma cadena manda (AllThePlaces, CC0: https://data.alltheplaces.xyz ▸ output/<cadena>_cl.geojson);
  2. las marcas que ya no existen se sacan, o quedan con su nombre de ahora (MUERTAS, con su fuente);
  3. OpenStreetMap (© colaboradores, ODbL) pone el resto. Lo que cambia seguido, no se toca desde antes de 2019 y nadie más confirma, no se dibuja;
  4. Overture (CDLA-Permissive 2.0) confirma, y agrega lugares SOLO para buscar, avisando que falta confirmarlos.
Cada lugar: [nombre, tipo, comuna, lon·1e5, lat·1e5, año en que se confirmó (0: no se sabe), fuente (0 OSM · 1 la cadena · 2 Overture), ¿se dibuja?, horario, dirección]"""
import collections, gzip, json, math, os, re, subprocess, sys, time
import duckdb, osmium

PBF, CADENAS, OVER, SAL = sys.argv[1:5]
KX, KY = 93.0, 111.0
SIN = str.maketrans("áéíóúüñÁÉÍÓÚÜÑ", "aeiouunaeiouun")
norm = lambda t: re.sub(r"[^a-z0-9]+", " ", t.translate(SIN).lower()).strip()
base = json.load(gzip.open(SAL + "/direcciones.json.gz"))
COM = base["comunas"]

# marca que murió → (cómo se llama ahora | None: se saca, hasta cuándo, fuente)
MUERTAS = {
    r"^ekono\b": (None, "biobiochile.cl 13 oct 2017: Walmart confirma el fin de Ekono"),
    r"^ok ?market\b": (None, "es.wikipedia.org/wiki/OK_Market: sus locales pasaron a Oxxo desde 2022 (los Oxxo se agregan aparte)"),
    r"^punto( copec)?$": ("Pronto Copec", "df.cl: «Adiós a los Punto Copec»"),
    r"^petrobras\b": ("Aramco", "df.cl: Aramco compró Esmax en 2024; la licencia de Petrobras terminó en 2025"),
    r"^(tienda )?spacio ?1\b": ("aStop", "df.cl: las Spacio 1 pasan a aStop"),
    r"^(banco )?corpbanca\b": (None, "se fusionó con Itaú en 2016"), r"^(banco )?bbva\b": (None, "se fusionó con Scotiabank en 2018"),
    r"^(banco )?(santander )?banefe\b": (None, "Santander la cerró"), r"^johnson'?s?$": (None, "Cencosud cerró la cadena en 2020"), r"^blockbuster\b": (None, "cerró"),
}
# cadena con lista propia: archivo → (qué nombres suyos se reemplazan, tipo, radio en km para darlo por el mismo local)
LISTAS = {
    "lider_cl": (r"^(hiper ?)?lider\b|^express de lider\b", "shop/supermarket"), "unimarc_cl": (r"^unimarc\b", "shop/supermarket"), "santa_isabel_cl": (r"^santa isabel$|^supermercado santa isabel\b", "shop/supermarket"),
    "copec_cl": (r"^copec\b", "amenity/fuel"), "starbucks_ar_cl": (r"^starbucks\b", "amenity/cafe"), "papa_johns_cl": (r"^papa john", "amenity/fast_food"), "pizza_hut_cl": (r"^pizza hut\b", "amenity/restaurant"), "bci_cl": (r"^(banco )?bci\b", "amenity/bank"),
}
CAMBIAN = re.compile(r"^(shop|office)/|^amenity/(restaurant|cafe|fast_food|bar|pub|bank|pharmacy|fuel|clinic|dentist|doctors|nightclub|ice_cream|internet_cafe|bureau_de_change|veterinary|car_wash|car_rental|driving_school|language_school)$")
OV = dict(restaurant="amenity/restaurant", casual_eatery="amenity/restaurant", fast_food_restaurant="amenity/fast_food", coffee_shop="amenity/cafe", cafe="amenity/cafe", bar="amenity/bar", bakery="shop/bakery", pharmacy_and_drug_store="amenity/pharmacy",
          grocery_store="shop/supermarket", supermarket="shop/supermarket", convenience_store="shop/convenience", gym="leisure/fitness_centre", hotel="tourism/hotel", bank_or_credit_union="amenity/bank", hospital="amenity/hospital", outpatient_care_facility="amenity/clinic",
          dental_clinic="amenity/dentist", gas_station="amenity/fuel", movie_theater="amenity/cinema", museum="tourism/museum", shopping_mall="shop/mall", hardware_home_and_garden_store="shop/hardware", fashion_and_apparel_store="shop/clothes", book_store="shop/books",
          electronics_store="shop/electronics", pet_store="shop/pet", animal_or_pet_service="amenity/veterinary", personal_or_beauty_service="shop/beauty", college_university="amenity/university", food_and_beverage_store="shop/convenience")


class Leer(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.l = []

    def lugar(s, o, x, y):
        t = o.tags; n = t.get("name")
        if not n or t.get("disused") == "yes" or t.get("opening_hours") in ("closed", "off"): return
        for k in ("amenity", "shop", "tourism", "leisure", "office", "railway", "healthcare", "historic", "place"):
            v = t.get(k)
            if v and v not in ("vacant", "disused") and not (k == "railway" and v not in ("station", "halt")) and not (k == "place" and v not in ("square", "neighbourhood", "suburb", "city", "town", "village", "hamlet", "quarter")) and v not in ("parking", "bench", "waste_basket", "parking_space", "parking_entrance"):
                a = o.timestamp.year
                for c in ("check_date", "survey:date", "check_date:opening_hours"):
                    m = re.match(r"(20\d\d)", t.get(c, "")); a = max(a, int(m[1])) if m else a
                d = (t.get("addr:street", "") + " " + t.get("addr:housenumber", "")).strip() if "addr:housenumber" in t else ""
                s.l.append([n.strip(), k + "/" + v, x, y, a, 0, 1, t.get("opening_hours", ""), d]); return

    def node(s, n): s.lugar(n, n.location.lon, n.location.lat)

    def way(s, w):
        try: p = [(a.location.lon, a.location.lat) for a in w.nodes]
        except osmium.InvalidLocationError: return
        if p: s.lugar(w, sum(a for a, _ in p) / len(p), sum(b for _, b in p) / len(p))


class Cerca:  # lo que hay a menos de tantos km
    def __init__(s, l):
        s.g = collections.defaultdict(list)
        for f in l: s.pon(f)
    def pon(s, f): s.g[int(f[2] * KX * 4), int(f[3] * KY * 4)].append(f)
    def de(s, x, y, km):
        a, b, r = int(x * KX * 4), int(y * KY * 4), math.ceil(km * 4)
        return [f for i in range(a - r, a + r + 1) for j in range(b - r, b + r + 1) for f in s.g.get((i, j), ()) if math.hypot((f[2] - x) * KX, (f[3] - y) * KY) < km]


VACIAS = set("de la el los las y del al en restaurant restaurante cafe bar farmacia farmacias supermercado minimarket botilleria panaderia pasteleria banco local tienda sucursal santiago chile spa ltda".split())
claves = lambda n: {p for p in norm(n).split() if p not in VACIAS and len(p) > 2} or set(norm(n).split())
def parecido(a, b): a, b = claves(a), claves(b); return len(a & b) >= max(1, min(len(a), len(b)) * .6)


L = Leer(); L.apply_file(PBF, locations=True); lug = L.l; cuenta = collections.Counter(osm=len(lug))
ov = [[r[0].strip(), OV.get(r[1]), r[2], r[3], r[4], r[5] or "", r[1]] for r in duckdb.sql(f"SELECT names.primary, basic_category, bbox.xmin, bbox.ymin, confidence, addresses[1].freeform FROM '{OVER}' WHERE names.primary IS NOT NULL AND confidence > .55 AND coalesce(operating_status,'open') = 'open'").fetchall()]
cerca_ov = Cerca(ov)

def entera(d, comuna):
    """«V. Mackenna 7196, La Florida» → «Vicuña Mackenna 7196, La Florida»; «Av. Salvador 1824-1848» → «Av. Salvador 1824, Ñuñoa»"""
    for a, b in ((r"\bV\. ?Mackenna", "Vicuña Mackenna"), (r"\bP\. ?de Valdivia", "Pedro de Valdivia"), (r"Lib\. ?Bernardo O.Higgins", "Libertador Bernardo O'Higgins"), (r"(\d+) ?- ?\d+", r"\1"), (r"^(\S+) Av\. ", r"Av. \1 "), (r"N[°º] ?", ""), (r"Gral\b", "General")): d = re.sub(a, b, d)
    return d if norm(comuna) in norm(d) else d.split(",")[0] + ", " + comuna
def por_su_numero(d, comuna, marcas):
    """la misma marca (o la que había antes), en la misma calle y número, en las otras fuentes"""
    m = re.search(r"\b(\d{2,5})\b", d)
    if not m: return None
    calle = [w for w in norm(d.split(m[1])[0]).split() if len(w) > 3 and w not in ("avda", "avenida", "general")]
    for o in ov:
        if re.search(marcas, norm(o[0])) and re.search(r"\b0*%s\b" % m[1], o[5]) and (not calle or calle[-1] in norm(o[5])): return [o[3], o[2]]
    for o in osm_dir:
        if re.search(r"\b0*%s\b" % m[1], o[8]) and calle and norm(o[8]).startswith(" ".join(calle)[:40]) or re.search(marcas, norm(o[0])) and re.search(r"\b0*%s\b" % m[1], o[8]): return [o[3], o[2]]
    return None
osm_dir = [f for f in lug if f[8]]
# 1. las cadenas
for arch, (suyo, tipo) in LISTAS.items():
    d = json.load(open(f"{CADENAS}/{arch}.geojson"))["features"]; l = []; sin = [f for f in d if not f.get("geometry")]
    if sin:
        p = [f["properties"] for f in sin]; en = json.loads(subprocess.run(["node", os.path.dirname(os.path.abspath(__file__)) + "/ubicar.js"], input=json.dumps([entera(q.get("addr:full") or "", q.get("addr:city") or "") for q in p]), capture_output=True, text=True, check=True).stdout)
        for f, u, q in zip(sin, en, p):
            u = u or por_su_numero(entera(q.get("addr:full") or "", ""), q.get("addr:city") or "", r"\blider\b|ekono")
            if u and "etropolitana" in (q.get("addr:state") or ""): f["geometry"] = dict(coordinates=[u[1], u[0]]); cuenta["ubicadas " + arch] += 1
            elif "etropolitana" in (q.get("addr:state") or ""): cuenta["sin ubicar " + arch] += 1; print("  sin ubicar:", q["name"], q.get("addr:full"))
    re_suyo, mios = re.compile(suyo), []
    for f in d:
        g, q = f.get("geometry"), f["properties"]
        if not g: continue
        x, y = g["coordinates"][:2]
        if not (-71.75 < x < -69.75 and -34.35 < y < -32.9): continue
        marca, nom = q.get("brand") or "", q.get("name") or ""
        n = nom.replace("Lider", "Líder") if arch == "lider_cl" else marca
        mios.append([n, tipo, x, y, 2026, 1, 1, q.get("opening_hours") or "", (q.get("addr:street_address") or q.get("addr:full") or "").split(",")[0].replace("#", "").strip()])
    c = Cerca(mios); quedan = []
    for f in lug:
        if re_suyo.search(norm(f[0])) and f[1].split("/")[1] in ("supermarket", "convenience", "fuel", "cafe", "fast_food", "restaurant", "bank", "department_store", "variety_store", "wholesale", "yes"):
            v = sorted(c.de(f[2], f[3], .3), key=lambda m: math.hypot((m[2] - f[2]) * KX, (m[3] - f[3]) * KY))
            if v: v[0][2], v[0][3], v[0][7] = f[2], f[3], v[0][7] or f[7]; cuenta["la cadena confirma"] += 1; continue  # el punto dibujado a mano es más exacto que el de la lista
            if len(mios) > 40 and f[4] < (2020 if arch == "lider_cl" else 2024): cuenta["la cadena ya no lo tiene: " + arch] += 1; continue
        quedan.append(f)
    lug = quedan + mios; cuenta["de su lista: " + arch] = len(mios)

# 2. las muertas
muertas = [(re.compile(k), v[0]) for k, v in MUERTAS.items()]; quedan = []
for f in lug:
    m = next((v for k, v in muertas if k.search(norm(f[0]))), 0)
    if m == 0 or f[5] == 1: quedan.append(f); continue
    if m is None: cuenta["marca muerta, fuera"] += 1; continue
    f = f[:]; f[0] = m; cuenta["marca con su nombre de ahora"] += 1; quedan.append(f)
lug = quedan
c = Cerca([f for f in lug if re.match(r"aramco|astop|pronto", norm(f[0]))]); vistos, quedan = set(), []  # que no queden dos veces la nueva y la que se llamaba distinto
for f in lug:
    if f[0] in ("Aramco", "aStop", "Pronto Copec") and any(g is not f and norm(g[0]).split()[0] == norm(f[0]).split()[0] and id(g) not in vistos and g[4] >= f[4] for g in c.de(f[2], f[3], .09)): vistos.add(id(f)); continue
    quedan.append(f)
lug = quedan

# 3. lo viejo que nadie confirma, no se dibuja
for f in lug:
    if f[5] == 0 and f[4] < 2024 and CAMBIAN.search(f[1]):
        if any(parecido(f[0], g[0]) for g in cerca_ov.de(f[2], f[3], .12)): cuenta["viejo pero confirmado por otra fuente"] += 1
        elif f[4] < 2019: f[6] = 0; cuenta["viejo y sin confirmar: solo al buscar"] += 1

# 4. Overture: los Oxxo (la lista cambia todos los meses) se dibujan; el resto solo se busca
c = Cerca(lug); ya = set()
for n, t, x, y, conf, dir, cat in ov:
    k = norm(n); oxxo = bool(re.match(r"oxxo\b", k))
    if not t or (conf < (.8 if oxxo else .9)) or len(n) > 48 or not k or any(q.search(k) for q, _ in muertas) or any(re.search(s, k) for s, _ in LISTAS.values()) or re.search(r"[^\w\s.,&'’`´°º()|/+!¡¿?:-]", n): continue
    if any(parecido(n, g[0]) for g in c.de(x, y, .16)): continue
    if (k, round(x * 400), round(y * 400)) in ya: continue
    ya.add((k, round(x * 400), round(y * 400))); f = ["OXXO" if oxxo else n, "shop/convenience" if oxxo else t, x, y, 0, 2, 1 if oxxo else 0, "", dir.split(",")[0] if re.search(r"\d", dir) else ""]; lug.append(f); c.pon(f); cuenta["Oxxo agregados" if oxxo else "agregados solo para buscar"] += 1

c, quedan = Cerca([]), []  # el mismo local dos veces (en la lista de la cadena vienen repetidos)
for f in sorted(lug, key=lambda f: (-f[6], f[5] != 1, -f[4])):
    if any(norm(g[0]) == norm(f[0]) and g[1] == f[1] for g in c.de(f[2], f[3], .035)): cuenta["repetidos, fuera"] += 1; continue
    c.pon(f); quedan.append(f)
lug = quedan
# la comuna: la de la calle más cercana
g = collections.defaultdict(list)
for q in base["calles"]: g[q[2] // 1000, q[3] // 1000].append(q)
def comuna(x, y):
    a, b = round(x * 1e5), round(y * 1e5); i, j = a // 1000, b // 1000
    for r in (1, 3, 8):
        v = [q for u in range(i - r, i + r + 1) for w in range(j - r, j + r + 1) for q in g.get((u, w), ())]
        if v: return min(v, key=lambda q: (q[2] - a) ** 2 * .7 + (q[3] - b) ** 2)[1]
    return -1
viejos = {(l[0], l[3], l[4]): l[2] for l in base["lugares"]}; tipos, sal, vistos = [], [], set()
for n, t, x, y, a, fu, dib, h, d in sorted(lug, key=lambda f: (f[5] == 2, -f[4])):
    k = (norm(n), round(x * 1000), round(y * 1000))
    if k in vistos: continue
    vistos.add(k); t in tipos or tipos.append(t); X, Y = round(x * 1e5), round(y * 1e5); q = viejos.get((n, X, Y))
    r = [n, tipos.index(t), comuna(x, y) if q is None else q, X, Y, a, fu, dib, h if len(h) < 120 else "", d]
    while r and r[-1] == "": r.pop()
    sal.append(r)
arch = "lugares-%s.json.gz" % time.strftime("%y%m"); gzip.GzipFile(f"{SAL}/{arch}", "wb", 9, mtime=0).write(json.dumps(dict(v=3, hecho=time.strftime("%Y-%m-%d"), tipos=tipos, lugares=sal), ensure_ascii=False, separators=(",", ":")).encode())
for k, v in cuenta.items(): print(f"  {v:6}  {k}")
print("lugares", len(sal), "· se dibujan", sum(r[7] for r in sal), "· con horario", sum(len(r) > 8 and r[8] != "" for r in sal), "·", os.path.getsize(f"{SAL}/{arch}") // 1024, "KB →", arch)
