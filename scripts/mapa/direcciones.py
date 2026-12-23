#!/usr/bin/env python3
"""ALÓ! · scripts/mapa/direcciones.py — arma con qué se buscan las direcciones en el Mapa de Aló! (carpeta mapa/).

  direcciones.json.gz   las calles (cada una con su comuna, su rango de números y cerca de qué queda) y los lugares con nombre
  numeros/NN.json.gz    los números de las calles de una comuna: la app baja solo los que necesita

  pip install osmium numpy
  python3 scripts/mapa/direcciones.py Santiago.osm.pbf rm.geojson cl.geojson.gz mapa/

Dos fuentes que no dependen una de la otra (donde están las dos, la mitad de las direcciones calza a menos de 9 metros):
  · Direcciones: © Instituto Nacional de Estadísticas (INE, Marco Geoestadístico dic. 2023), CC BY 4.0, distribuidas por AddressForAll y
    OpenAddresses: https://batch.openaddresses.io/api/data?source=cl  (cl/countrywide ▸ source.geojson.gz)
  · Calles, lugares y más números: © colaboradores de OpenStreetMap (ODbL)

Ojo: en Santiago el 0728 y el 728 son casas distintas. El cero de adelante se guarda (número × 2, + 1 si lleva cero)."""
import collections, gzip, json, math, os, re, sys
import numpy as np, osmium

PBF, COMUNAS, INE, SAL = sys.argv[1:5]
KX, KY = 93.0, 111.0  # km por grado aquí
SIN = str.maketrans("áéíóúüñÁÉÍÓÚÜÑ", "aeiouunaeiouun")
# lo mismo que hace js/mapa/direcciones.js ▸ clave(): si cambias una, cambia la otra
TIPO = re.compile(r"^(?:(?:avda?|av|avenida|ave|calle|cll|pasaje|pasajes|psje|pje|psj|pj|camino|cno)\s+)+(?=\S)")
CORTAS = dict(gral="general", pdte="presidente", pres="presidente", sta="santa", sto="santo", dr="doctor", dra="doctora", alm="almirante", almte="almirante", alte="almirante", cap="capitan", cdte="comandante", cmte="comandante", cmdte="comandante", tte="teniente", cnel="coronel", crl="coronel", sgto="sargento", ing="ingeniero", prof="profesor", hno="hermano", hnos="hermanos", mons="monsenor", pdre="padre", fco="francisco", arz="arzobispo", diag="diagonal", gob="gobernador", mcal="mariscal", bdo="bernardo", lib="libertador", ote="oriente", pte="poniente", nte="norte", ntra="nuestra", sra="senora", int="intendente", esc="escritor", pob="poblacion", alc="alcalde", card="cardenal", pto="puerto", sn="san")
PALABRAS = {p: str(i + 1) for i, p in enumerate("uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve treinta".split())}


def norm(t): return re.sub(r"[^a-z0-9]+", " ", t.translate(SIN).lower()).strip()


def clave(t):
    t = TIPO.sub("", norm(t).replace("o higgins", "ohiggins"))
    p = [CORTAS.get(x, PALABRAS.get(x, x)) for x in t.split()]
    p = [str(int(x)) if x.isdigit() else x for x in p if x not in ("de", "del", "y")]
    return " ".join(p) or t


def numero(h):
    """«0728» → 1457 · «728» → 1456 · «728 A» → 1456 · «S/N» → None"""
    m = re.match(r"(\d{1,5})(?:\s*-?\s*[A-Za-z])?\s*(?:$|[,;/-])", h.replace(".", "").strip())
    if not m or not int(m.group(1)): return None
    return int(m.group(1)) * 2 + (m.group(1)[0] == "0")


class Leer(osmium.SimpleHandler):
    def __init__(s):
        super().__init__(); s.vias, s.num, s.lugares = [], [], []

    def lugar(s, t, x, y):
        if "addr:housenumber" in t and "addr:street" in t: s.num.append((t["addr:street"], t["addr:housenumber"], x, y))
        n = t.get("name")
        if not n: return
        for k in ("amenity", "shop", "tourism", "leisure", "office", "railway", "healthcare", "historic", "place"):
            v = t.get(k)
            if v and not (k == "railway" and v not in ("station", "halt")) and not (k == "place" and v not in ("square", "neighbourhood", "suburb", "city", "town", "village", "hamlet", "quarter")) and v not in ("parking", "bench", "tram_stop", "subway_entrance"):
                s.lugares.append((n, k + "/" + v, x, y)); return

    def node(s, n): s.lugar(n.tags, n.location.lon, n.location.lat)

    def way(s, w):
        t = w.tags; h = t.get("highway")
        try:
            if h and h not in ("cycleway", "proposed", "construction", "platform", "bus_stop") and t.get("area") != "yes":
                n = t.get("name") or t.get("ref")
                if n: s.vias.append((n, h, [(x.location.lon, x.location.lat) for x in w.nodes]))
            elif "name" in t or "addr:housenumber" in t:
                p = [(x.location.lon, x.location.lat) for x in w.nodes]
                s.lugar(t, sum(a for a, _ in p) / len(p), sum(b for _, b in p) / len(p))
        except osmium.InvalidLocationError: pass


L = Leer(); L.apply_file(PBF, locations=True)
print("OpenStreetMap: vías con nombre", len(L.vias), "números", len(L.num), "lugares", len(L.lugares), flush=True)

# ---------- comunas ----------
polis = []
for f in json.load(open(COMUNAS))["features"]:
    g = f["geometry"]; nom = f["properties"].get("Comuna") or f["properties"].get("NOM_COM") or f["properties"].get("name")
    for p in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
        a = np.array(p[0])[:, :2]; polis.append((nom, a, a.min(0), a.max(0)))
nombres_com = sorted({p[0] for p in polis}); idx_com = {n: i for i, n in enumerate(nombres_com)}; com_ine = {norm(n): i for n, i in idx_com.items()}
cache = {}


def comuna(x, y):
    k = (round(x * 1000), round(y * 1000))
    if k not in cache:
        cache[k] = 255
        for n, a, lo, hi in polis:
            if lo[0] <= x <= hi[0] and lo[1] <= y <= hi[1]:
                x1, y1, x2, y2 = a[:-1, 0], a[:-1, 1], a[1:, 0], a[1:, 1]
                if (((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-15) + x1)).sum() % 2: cache[k] = idx_com[n]; break
    return cache[k]


# ---------- juntar: (calle, comuna) → por dónde pasa, sus números y cómo se escribe ----------
class Calle:
    __slots__ = ("nom", "via", "num", "largo")
    def __init__(s): s.nom, s.via, s.num, s.largo = collections.Counter(), [], {}, collections.Counter()


cal = collections.defaultdict(Calle)
GRANDE = {"motorway": 6, "trunk": 5, "primary": 4, "secondary": 3, "tertiary": 2}
grandes = collections.defaultdict(list)  # cuadra de 1 km → calles conocidas, para decir «cerca de»
for n, h, p in L.vias:
    k = clave(n)
    for (x1, y1), (x2, y2) in zip(p, p[1:]):
        m = math.hypot((x2 - x1) * KX, (y2 - y1) * KY); c = cal[(k, comuna(x1, y1))]
        c.nom[n] += m + 1000; c.largo["m"] += m
        for i in range(int(m / .2) + 1): f = i / (int(m / .2) + 1); c.via.append((x1 + (x2 - x1) * f, y1 + (y2 - y1) * f))
    if GRANDE.get(h, 0) > 1 and not re.match(r"^\d|^Ruta|^R-|^G-", n):
        for x, y in p: grandes[(round(x * 100), round(y * 100))].append((x, y, n, k, GRANDE[h]))
acento = collections.defaultdict(collections.Counter)  # «hernan» → «Hernán»: el registro del INE viene sin tildes
for n, _, _ in L.vias:
    for w in re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+", n): acento[norm(w)][w] += 1
CHICAS = {"de", "del", "la", "las", "los", "el", "y", "e"}


def escribir(s):
    """«PJE.HERNAN DOMEYKO» → «Pasaje Hernán Domeyko»"""
    s = re.sub(r"\s+", " ", re.sub(r"\.(?=\S)", ". ", s)).strip(); out = []
    for i, w in enumerate(s.split(" ")):
        b = norm(w); largo = {"av": "Avenida", "avda": "Avenida", "pje": "Pasaje", "psje": "Pasaje"}.get(b) if not i else None
        if largo: out.append(largo); continue
        if CORTAS.get(b): b = CORTAS[b]; w = b
        if b in CHICAS: out.append(b if i else b.capitalize()); continue
        v = acento.get(b); out.append(next((x for x, _ in v.most_common(5) if x[0].isupper()), w.capitalize()) if v else w.capitalize())
    return " ".join(out)


n_ine, donde = 0, collections.defaultdict(list)
for l in gzip.open(INE, "rt", encoding="utf-8"):
    if "METROPOLITANA" not in l: continue
    f = json.loads(l); p = f["properties"]; g = f.get("geometry")
    if not g: continue
    v, s, c = numero(p.get("number") or ""), (p.get("street") or "").strip(), com_ine.get(norm(p.get("city") or ""))
    if v is None or c is None or not norm(s) or re.search(r"SIN NOMBRE|^S/N$", s): continue
    x, y = g["coordinates"][:2]; k = clave(s); o = cal[(k, c)]
    o.nom[s] += 1; o.num.setdefault(v, []).append((x, y)); n_ine += 1; donde[(k, v)].append((x, y))
print("INE: direcciones de la región", n_ine, flush=True)
n_osm = 0
for s, h, x, y in L.num:
    v = numero(h); k = clave(s)
    if v is None or any(math.hypot((a - x) * KX, (b - y) * KY) < .4 for a, b in donde.get((k, v), ()) or donde.get((k, v ^ 1), ())): continue
    c = cal.get((k, comuna(x, y)))
    if c is not None: c.num.setdefault(v, []).append((x, y)); n_osm += 1
print("OpenStreetMap agrega", n_osm, flush=True)


# ---------- una calle con el mismo nombre en dos barrios de la misma comuna son dos calles ----------
def pedazos(o):
    celdas = collections.defaultdict(list)
    for v, l in o.num.items():
        for x, y in l: celdas[(int(x * 330), int(y * 380))].append((v, x, y))
    for x, y in o.via: celdas[(int(x * 330), int(y * 380))].append((0, x, y))
    faltan = set(celdas)
    while faltan:
        pila, l = [faltan.pop()], []
        while pila:
            a, b = pila.pop(); l += celdas[(a, b)]
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    if (a + i, b + j) in faltan: faltan.remove((a + i, b + j)); pila.append((a + i, b + j))
        yield l


def cerca(x, y, k):
    m, d = "", .9
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for a, b, n, q, w in grandes.get((round(x * 100) + i, round(y * 100) + j), ()):
                e = math.hypot((a - x) * KX, (b - y) * KY) - w * .05
                if q != k and e < d: d, m = e, n
    return m


def cod(v):
    o, v = "", ~(v << 1) if v < 0 else v << 1
    while v >= 0x20: o += chr((0x20 | v & 0x1f) + 63); v >>= 5
    return o + chr(v + 63)


filas, total = [], 0
for (k, c), o in cal.items():
    if c == 255: continue
    l = list(pedazos(o)); osm = [n for n, w in o.nom.most_common() if w >= 1000]
    nom = osm[0] if osm else escribir(o.nom.most_common(1)[0][0])
    for p in l:
        nums = {}
        for v, x, y in p:
            if v: nums.setdefault(v, []).append((x, y))
        mx, my = sum(a[1] for a in p) / len(p), sum(a[2] for a in p) / len(p); _, x, y = min(p, key=lambda q: (q[1] - mx) ** 2 + (q[2] - my) ** 2)
        ancho = math.hypot((max(a[1] for a in p) - min(a[1] for a in p)) * KX, (max(a[2] for a in p) - min(a[2] for a in p)) * KY) * 1000
        e, a, b0, c0 = "", 0, round(x * 1e5), round(y * 1e5)
        for v in sorted(nums):
            q = nums[v]; u, w = sorted(q)[len(q) // 2]; u, w = round(u * 1e5), round(w * 1e5)  # un edificio son muchas puertas en el mismo punto
            e += cod(v - a) + cod(u - b0) + cod(w - c0); a, b0, c0 = v, u, w
        total += len(nums)
        filas.append([nom, c, round(x * 1e5), round(y * 1e5), round(ancho), min(nums) // 2 if nums else 0, max(nums) // 2 if nums else 0, cerca(x, y, k) if len(l) > 1 else "", e])
filas.sort(key=lambda f: -f[4])
os.makedirs(SAL + "/numeros", exist_ok=True)
guardar = lambda f, d: gzip.GzipFile(SAL + "/" + f, "wb", 9, mtime=0).write(json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode())
pesos = [guardar("numeros/%02d.json.gz" % i, [f[8] for f in filas if f[1] == i]) and os.path.getsize(SAL + "/numeros/%02d.json.gz" % i) for i in range(len(nombres_com))]
tipos, vistos, lug = [], set(), []
for n, t, x, y in L.lugares:
    k = (norm(n), round(x * 1000), round(y * 1000))
    if k in vistos: continue
    vistos.add(k)
    if t not in tipos: tipos.append(t)
    lug.append([n, tipos.index(t), comuna(x, y), round(x * 1e5), round(y * 1e5)])
calles = [f[:8] if f[7] else f[:7] for f in filas]
guardar("direcciones.json.gz", dict(v=2, comunas=nombres_com, tipos=tipos, calles=calles, lugares=lug, pesos=pesos))
print("calles", len(calles), "con número", sum(f[6] > 0 for f in filas), "direcciones", total, "· lugares", len(lug), "· bytes", os.path.getsize(SAL + "/direcciones.json.gz"), "+ números", sum(pesos), "la más pesada", max(pesos))
